import { useEffect, useState, type KeyboardEvent, type MouseEvent } from "react";
import type { ApplicationProps } from "../../desktop/application.ts";
import { isEditable, openContextMenu } from "../../desktop/ContextMenu.tsx";
import {
  openEntry,
  openMenuItems,
  propertiesMenuItem,
  trashEntry,
} from "../../desktop/entries.tsx";
import type { MenuItem } from "../../desktop/Menu.tsx";
import { useDesktop } from "../../desktop/store.ts";
import { useLive } from "../../desktop/use-live.ts";
import type { VirtualEntry } from "../../services/vfs/types.ts";
import { vfs } from "../../services/vfs/workspace.ts";
import { Button, IconButton, Message } from "../../shared/components/controls.tsx";
import {
  BackIcon,
  ForwardIcon,
  GridIcon,
  HiddenIcon,
  ListIcon,
  NewFolderIcon,
  TrashIcon,
  UpIcon,
} from "../../shared/components/icons.tsx";
import { vfsErrorMessages } from "../../shared/errors.ts";
import { WORKSTATION } from "../../storage/database.ts";
import {
  copyToWorkstation,
  createFolder,
  deleteForever,
  paste,
  putOnClipboard,
  renameEntry,
  restoreEntry,
  useClipboard,
} from "./actions.ts";
import { EntryList } from "./EntryList.tsx";
import { isTrash, loadLocation, TRASH_ID } from "./locations.ts";
import { Sidebar } from "./Sidebar.tsx";
import { sortEntries, type SortKey } from "./sorting.ts";

async function searchVolume(volumeId: string, text: string) {
  const found = await vfs.search([volumeId], text);
  if (!found.ok) return { entries: [], places: {} };
  const places: Record<string, string> = {};
  for (const { id } of found.value) {
    const above = await vfs.ancestors(id);
    if (above.ok) places[id] = `/${above.value.slice(1).map(({ name }) => name).join("/")}`;
  }
  return { entries: found.value, places };
}

type Confirmation = { text: string; entryIds: string[] };

function ConfirmDeletion(props: { confirmation: Confirmation; onClose: () => void }) {
  const { confirmation, onClose } = props;
  return (
    <div
      role="alertdialog"
      aria-label="Confirmar exclusão"
      onKeyDown={(event) => {
        event.stopPropagation();
        if (event.key === "Escape") onClose();
      }}
      className="absolute inset-0 grid place-content-center bg-background/70"
    >
      <div className="w-80 rounded-md border border-border bg-elevated p-4 text-sm shadow-xl">
        <p>{confirmation.text}</p>
        <p className="mt-1 text-text-secondary">Não dá para desfazer.</p>
        <div className="mt-4 flex justify-end gap-2">
          <Button autoFocus onClick={onClose}>
            Cancelar
          </Button>
          <Button
            tone="danger"
            onClick={() => {
              void deleteForever(confirmation.entryIds);
              onClose();
            }}
          >
            Excluir
          </Button>
        </div>
      </div>
    </div>
  );
}

export function Explorer({ windowId }: ApplicationProps) {
  const params = useDesktop((state) => state.windows[windowId]?.params);
  const setDetails = useDesktop((state) => state.setDetails);
  const clipboard = useClipboard((state) => state.content);
  const [past, setPast] = useState<string[]>([]);
  const [future, setFuture] = useState<string[]>([]);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [renamingId, setRenamingId] = useState<string | null>(null);
  const [searchText, setSearchText] = useState("");
  const [confirmation, setConfirmation] = useState<Confirmation | null>(null);

  const directoryId = params?.directoryId ?? WORKSTATION.rootId;
  const isGrid = params?.view === "grid";
  const showsHidden = params?.hidden === "yes";
  const sort = {
    key: (params?.sort ?? "name") as SortKey,
    isDescending: params?.order === "desc",
  };
  const setParams = (changes: Record<string, string>) => {
    setDetails(windowId, { params: { ...params, ...changes } });
  };

  const location = useLive(directoryId, () => loadLocation(directoryId));
  const isReady = location?.status === "ready";
  const volume = isReady ? location.volume : null;
  const isInTrash = location !== undefined && isTrash(location);
  const isWritable = volume?.access === "read-write";
  const isSearching = searchText.trim() !== "" && volume !== null;
  const results = useLive(`search:${volume?.id ?? ""}:${searchText}`, () =>
    isSearching ? searchVolume(volume.id, searchText) : Promise.resolve(null),
  );

  const name = isReady ? location.name : undefined;
  useEffect(() => {
    if (name !== undefined) setDetails(windowId, { title: name });
  }, [name, setDetails, windowId]);

  const show = (id: string) => {
    setSelectedId(null);
    setRenamingId(null);
    setSearchText("");
    setParams({ directoryId: id });
  };
  const go = (id: string) => {
    if (id === directoryId && !isSearching) return;
    setPast([...past, directoryId]);
    setFuture([]);
    show(id);
  };
  const goBack = () => {
    const previous = past.at(-1);
    if (previous === undefined) return;
    setPast(past.slice(0, -1));
    setFuture([directoryId, ...future]);
    show(previous);
  };
  const goForward = () => {
    const [next, ...rest] = future;
    if (next === undefined) return;
    setPast([...past, directoryId]);
    setFuture(rest);
    show(next);
  };
  const parent = isReady ? location.trail.at(-2) : undefined;

  const listed = isSearching ? (results?.entries ?? []) : isReady ? location.entries : [];
  const entries = sortEntries(
    listed.filter((entry) => showsHidden || !entry.isHidden),
    sort.key,
    sort.isDescending,
  );
  const hiddenCount = listed.length - entries.length;
  const selected = entries.find(({ id }) => id === selectedId);

  const open = (entry: VirtualEntry) => {
    if (isInTrash) return;
    if (entry.kind === "directory") go(entry.id);
    else openEntry(entry);
  };
  const addFolder = async () => {
    const created = await createFolder(directoryId);
    if (!created) return;
    setSelectedId(created.id);
    setRenamingId(created.id);
  };
  const pasteHere = async () => {
    const pasted = await paste(directoryId);
    if (pasted) setSelectedId(pasted.id);
  };
  const askToDelete = (targets: VirtualEntry[]) => {
    const [only] = targets;
    if (!only) return;
    setConfirmation({
      text:
        targets.length === 1
          ? `Excluir ${only.name} para sempre?`
          : `Excluir ${String(targets.length)} itens para sempre?`,
      entryIds: targets.map(({ id }) => id),
    });
  };

  const entryMenu = (entry: VirtualEntry): MenuItem[] => {
    if (isInTrash) {
      return [
        { label: "Restaurar", onSelect: () => void restoreEntry(entry.id) },
        {
          label: "Excluir para sempre",
          onSelect: () => {
            askToDelete([entry]);
          },
        },
        propertiesMenuItem(entry),
      ];
    }
    const openItems = openMenuItems(entry);
    if (entry.kind === "directory") {
      openItems[0] = {
        label: "Abrir",
        onSelect: () => {
          go(entry.id);
        },
      };
      openItems.push({
        label: "Abrir em nova janela",
        onSelect: () => {
          openEntry(entry);
        },
      });
    }
    const copyItem: MenuItem = {
      label: "Copiar",
      onSelect: () => {
        putOnClipboard("copy", entry.id);
      },
    };
    if (!isWritable) {
      return [
        ...openItems,
        copyItem,
        {
          label: "Copiar para a estação de trabalho",
          onSelect: () => void copyToWorkstation(entry.id),
        },
        propertiesMenuItem(entry),
      ];
    }
    return [
      ...openItems,
      copyItem,
      {
        label: "Recortar",
        onSelect: () => {
          putOnClipboard("cut", entry.id);
        },
      },
      {
        label: "Renomear",
        onSelect: () => {
          setRenamingId(entry.id);
        },
      },
      { label: "Mover para a lixeira", onSelect: () => void trashEntry(entry.id) },
      propertiesMenuItem(entry),
    ];
  };

  const backgroundMenu = (): MenuItem[] => {
    if (isInTrash) {
      return [
        {
          label: "Esvaziar lixeira",
          isDisabled: listed.length === 0,
          onSelect: () => {
            askToDelete(listed);
          },
        },
      ];
    }
    const canChange = isWritable && !isSearching;
    return [
      { label: "Nova pasta", isDisabled: !canChange, onSelect: () => void addFolder() },
      {
        label: "Colar",
        isDisabled: !canChange || clipboard === null,
        onSelect: () => void pasteHere(),
      },
    ];
  };

  const openMenu = (event: MouseEvent, entry: VirtualEntry | null) => {
    openContextMenu(event, entry ? entryMenu(entry) : backgroundMenu());
  };

  const handleKeyDown = (event: KeyboardEvent) => {
    if (isEditable(event.target)) return;
    const key = event.ctrlKey ? `Ctrl+${event.key.toLowerCase()}` : event.key;
    const shortcuts: Partial<Record<string, () => void>> = {
      Backspace: () => {
        if (parent && !isSearching) go(parent.id);
      },
      "Ctrl+v": () => {
        if (isWritable && !isSearching) void pasteHere();
      },
      ...(selected && {
        Delete: () => {
          if (isInTrash) askToDelete([selected]);
          else void trashEntry(selected.id);
        },
        "Ctrl+c": () => {
          if (!isInTrash) putOnClipboard("copy", selected.id);
        },
        "Ctrl+x": () => {
          if (isWritable) putOnClipboard("cut", selected.id);
        },
        F2: () => {
          if (isWritable) setRenamingId(selected.id);
        },
      }),
    };
    // Enter on a toolbar button must press that button, not open the selection.
    const isOnItem = (event.target as Element).closest("[role=option]") !== null;
    if (selected && isOnItem) {
      shortcuts.Enter = () => {
        open(selected);
      };
    }
    const action = shortcuts[key];
    if (!action) return;
    event.preventDefault();
    action();
  };

  const summary = `${entries.length === 1 ? "1 item" : `${String(entries.length)} itens`}${
    hiddenCount > 0 ? ` (${String(hiddenCount)} oculto${hiddenCount > 1 ? "s" : ""})` : ""
  }`;

  return (
    <div className="relative flex h-full flex-col" onKeyDown={handleKeyDown}>
      <div className="flex items-center gap-1 border-b border-border p-1.5">
        <IconButton label="Voltar" disabled={past.length === 0} onClick={goBack}>
          <BackIcon />
        </IconButton>
        <IconButton label="Avançar" disabled={future.length === 0} onClick={goForward}>
          <ForwardIcon />
        </IconButton>
        <IconButton
          label="Pasta acima"
          disabled={!parent}
          onClick={() => {
            if (parent) go(parent.id);
          }}
        >
          <UpIcon />
        </IconButton>
        <ol aria-label="Caminho" className="flex min-w-0 flex-1 items-center text-sm">
          {isReady &&
            location.trail.map(({ id, name: part }, index) => (
              <li key={id} className="flex min-w-0 items-center">
                {index > 0 && <span className="text-text-secondary">/</span>}
                <button
                  type="button"
                  onClick={() => {
                    go(id);
                  }}
                  className="truncate rounded px-1.5 py-1 hover:bg-elevated"
                >
                  {part}
                </button>
              </li>
            ))}
        </ol>
        {!isInTrash && (
          <input
            type="search"
            aria-label="Pesquisar por nome"
            placeholder={volume ? `Pesquisar em ${volume.name}` : "Pesquisar"}
            value={searchText}
            onChange={(event) => {
              setSelectedId(null);
              setSearchText(event.target.value);
            }}
            className="h-8 w-44 min-w-24 shrink rounded border border-border bg-background px-2 text-sm select-text"
          />
        )}
        {isInTrash ? (
          <IconButton
            label="Esvaziar lixeira"
            disabled={listed.length === 0}
            onClick={() => {
              askToDelete(listed);
            }}
          >
            <TrashIcon />
          </IconButton>
        ) : (
          <IconButton
            label="Nova pasta"
            disabled={!isWritable || isSearching}
            onClick={() => void addFolder()}
          >
            <NewFolderIcon />
          </IconButton>
        )}
        <IconButton
          label="Mostrar itens ocultos"
          aria-pressed={showsHidden}
          onClick={() => {
            setParams({ hidden: showsHidden ? "no" : "yes" });
          }}
        >
          <HiddenIcon />
        </IconButton>
        <IconButton
          label={isGrid ? "Ver em lista" : "Ver em grade"}
          onClick={() => {
            setParams({ view: isGrid ? "list" : "grid" });
          }}
        >
          {isGrid ? <ListIcon /> : <GridIcon />}
        </IconButton>
      </div>
      <div className="flex min-h-0 flex-1">
        <Sidebar currentId={directoryId} onGo={go} />
        {location?.status === "missing" ? (
          <div className="flex-1">
            <Message>
              <p>{vfsErrorMessages[location.error.code].body}</p>
              <Button
                onClick={() => {
                  go(WORKSTATION.rootId);
                }}
              >
                Ir para a estação de trabalho
              </Button>
            </Message>
          </div>
        ) : (
          <EntryList
            entries={entries}
            isGrid={isGrid}
            sort={sort}
            selectedId={selected ? selectedId : null}
            renamingId={renamingId}
            places={isSearching ? results?.places : undefined}
            onSort={(key) => {
              const isDescending = sort.key === key && !sort.isDescending;
              setParams({ sort: key, order: isDescending ? "desc" : "asc" });
            }}
            onSelect={setSelectedId}
            onOpen={open}
            onMenu={openMenu}
            onRename={(entry, newName) => {
              setRenamingId(null);
              if (newName !== null) void renameEntry(entry, newName);
            }}
          />
        )}
      </div>
      <footer className="flex justify-between border-t border-border px-3 py-1 text-xs text-text-secondary">
        <span>{directoryId === TRASH_ID && entries.length === 0 ? "Lixeira vazia" : summary}</span>
        {volume?.access === "read" && <span>Somente leitura</span>}
      </footer>
      {confirmation && (
        <ConfirmDeletion
          confirmation={confirmation}
          onClose={() => {
            setConfirmation(null);
          }}
        />
      )}
    </div>
  );
}
