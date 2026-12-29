import { useEffect, useState, type ComponentType, type ReactNode } from "react";
import type { TraceTable } from "../../case-engine/tables.ts";
import { investigation } from "../../case-engine/workspace.ts";
import { applicationIds } from "../../desktop/application.ts";
import { openEntry } from "../../desktop/entries.tsx";
import { reportStorageFailure } from "../../desktop/report-error.ts";
import { useDesktop } from "../../desktop/store.ts";
import { useLive } from "../../desktop/use-live.ts";
import { extensionOf } from "../../services/vfs/names.ts";
import type { VirtualFile } from "../../services/vfs/types.ts";
import { IconButton, NewDot } from "../../shared/components/controls.tsx";
import {
  BackIcon,
  ChatIcon,
  EvidenceIcon,
  FolderIcon,
  HandsetIcon,
  HistoryIcon,
  ImageIcon,
  MailIcon,
  NoteIcon,
  PersonIcon,
  type IconProps,
} from "../../shared/components/icons.tsx";
import { formatDateTime } from "../../shared/text.ts";
import { EvidenceChip, useCollected } from "../collected.tsx";
import { saveMessage } from "../investigation-actions.ts";
import { ChatView } from "../messages/MessagesApp.tsx";
import { useImageUrl } from "../use-image.ts";
import { imageExtensions } from "../viewer/extensions.ts";
import { AboutDevice, showGb } from "./AboutDevice.tsx";
import { AppIcon, DeviceScreen } from "./DeviceScreen.tsx";
import { loadFiles, type OwnedDevice } from "./load.ts";

const rowStyle = "row flex w-full items-center gap-2.5 px-3 py-2 text-left text-sm";

const Empty = ({ children }: { children: string }) => (
  <p className="p-6 text-center text-sm text-text-secondary">{children}</p>
);

/** Rows that the phone keeps, each one a possible evidence. */
function Rows({ caseId, table }: { caseId: string; table: TraceTable }) {
  const { app, columns, rows, timeZone } = table;
  const collected = useCollected();
  useEffect(() => {
    const ids = rows.map(({ id }) => id);
    investigation.openedMessages(caseId, ids).catch(reportStorageFailure);
    // The rows of a table never change while its case is open.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [caseId, table.id]);
  const isCalls = app === "calls";
  const shown = isCalls
    ? rows.toSorted((a, b) => (b.cells[0] ?? "").localeCompare(a.cells[0] ?? ""))
    : rows.toSorted((a, b) => (a.cells[0] ?? "").localeCompare(b.cells[0] ?? "", "pt-BR"));
  return (
    <ul className="divide-y divide-border">
      {shown.map(({ id, cells }) => {
        const [first = "", second = "", ...rest] = cells;
        const title = isCalls ? second : first;
        const details = isCalls
          ? [...rest.filter((cell) => cell !== "").slice(0, 2), formatDateTime(first, timeZone)]
          : cells.slice(1).filter((cell) => cell !== "");
        return (
          <li key={id} className="group flex items-center gap-2 px-3 py-2 text-sm">
            <div className="min-w-0 flex-1 select-text">
              <p className="font-semibold wrap-anywhere">{title}</p>
              {details.map((detail, index) => (
                <p key={index} className="text-xs text-text-secondary wrap-anywhere">
                  {detail}
                </p>
              ))}
              {isCalls &&
                rest.slice(2).map((cell, index) => (
                  <p key={index} className="text-xs text-text-secondary">
                    {columns[index + 4]?.label}: {cell}
                  </p>
                ))}
            </div>
            <EvidenceChip number={collected.ofItem(id)} />
            <IconButton
              label={`Salvar ${title} como evidência`}
              onClick={() => void saveMessage(caseId, id)}
            >
              <EvidenceIcon />
            </IconButton>
          </li>
        );
      })}
    </ul>
  );
}

function Thumbnail({ file }: { file: VirtualFile }) {
  const [isBroken, setIsBroken] = useState(false);
  const url = useImageUrl(file.id, file.name);
  return (
    <button
      type="button"
      aria-label={file.name}
      title={file.name}
      onClick={() => {
        openEntry(file);
      }}
      className="grid aspect-square place-content-center overflow-hidden bg-elevated focus-visible:-outline-offset-2"
    >
      {url !== undefined && !isBroken ? (
        <img
          src={url}
          alt=""
          onError={() => {
            setIsBroken(true);
          }}
          className="size-full object-cover"
        />
      ) : (
        <ImageIcon className="size-6 text-text-secondary" />
      )}
    </button>
  );
}

type App = {
  /** The owner may have installed one with the name of another. */
  key?: string;
  name: string;
  icon?: ComponentType<IconProps>;
  /** Shown inside the phone. */
  screen?: () => ReactNode;
  /** Opens a window of the workstation instead. */
  leave?: () => void;
};

/** A phone as its owner left it. Everything opens inside it, except files and e-mails. */
export function PhonePage({ device }: { device: OwnedDevice }) {
  const { id, caseId, name, profile, timeZone, rootIds, mailbox, chats, traces } = device;
  const files = useLive(`phone-files:${rootIds.join(" ")}`, () => loadFiles(rootIds)) ?? [];
  const [appKey, setAppKey] = useState<string>();
  const [chatId, setChatId] = useState<string>();
  const { open, showIn } = useDesktop.getState();
  const isPicture = (file: VirtualFile) => imageExtensions.includes(extensionOf(file.name));
  const isNote = (file: VirtualFile) => ["txt", "md"].includes(extensionOf(file.name));
  const chat = chats.find((one) => one.id === chatId);
  const tablesOf = (app: TraceTable["app"]) => traces.filter((table) => table.app === app);

  const rowsOf = (app: TraceTable["app"], empty: string) => () => {
    const list = tablesOf(app);
    if (list.length === 0) return <Empty>{empty}</Empty>;
    return list.map((table) => <Rows key={table.id} caseId={caseId} table={table} />);
  };
  // The same ones on every phone, with or without content, so that none of them says anything.
  const apps: App[] = [
    { name: "Ligações", icon: HandsetIcon, screen: rowsOf("calls", "Nenhuma ligação.") },
    {
      name: "Mensagens",
      icon: ChatIcon,
      screen: () => {
        if (chat) return <ChatView key={chat.id} caseId={caseId} chat={chat} isInPhone />;
        if (chats.length === 0) return <Empty>Nenhuma conversa.</Empty>;
        return (
          <ul>
            {chats.map(({ id: one, title, messages }) => {
              const last = messages.at(-1);
              return (
                <li key={one}>
                  <button
                    type="button"
                    className={rowStyle}
                    onClick={() => {
                      setChatId(one);
                    }}
                  >
                    <span className="min-w-0 flex-1">
                      <span className="block truncate font-semibold">{title}</span>
                      <span className="block truncate text-xs text-text-secondary">
                        {last && (last.text || "anexo")}
                      </span>
                    </span>
                    {messages.some(({ isNew }) => isNew) && <NewDot />}
                  </button>
                </li>
              );
            })}
          </ul>
        );
      },
    },
    { name: "Contatos", icon: PersonIcon, screen: rowsOf("contacts", "Nenhum contato.") },
    {
      name: "Galeria",
      icon: ImageIcon,
      screen: () => {
        const pictures = files.filter(isPicture);
        if (pictures.length === 0) return <Empty>Nenhuma foto.</Empty>;
        return (
          <div className="grid grid-cols-3 gap-0.5">
            {pictures.map((file) => (
              <Thumbnail key={file.id} file={file} />
            ))}
          </div>
        );
      },
    },
    {
      name: "Notas",
      icon: NoteIcon,
      screen: () => {
        const notes = files.filter(isNote);
        if (notes.length === 0) return <Empty>Nenhuma nota.</Empty>;
        return (
          <ul>
            {notes.map((file) => (
              <li key={file.id}>
                <button
                  type="button"
                  className={rowStyle}
                  onClick={() => {
                    openEntry(file);
                  }}
                >
                  <NoteIcon className="size-5 shrink-0" />
                  <span className="min-w-0 flex-1">
                    <span className="block truncate font-semibold">{file.name}</span>
                    <span className="text-xs text-text-secondary">
                      {formatDateTime(file.modifiedAt, timeZone)}
                    </span>
                  </span>
                </button>
              </li>
            ))}
          </ul>
        );
      },
    },
    {
      name: "E-mail",
      icon: MailIcon,
      ...(mailbox
        ? {
            leave: () => {
              showIn(applicationIds.mail, { mailbox: id });
            },
          }
        : { screen: () => <Empty>Nenhuma conta neste aparelho.</Empty> }),
    },
    {
      name: "Histórico",
      icon: HistoryIcon,
      screen: () => {
        const list = tablesOf(undefined);
        if (list.length === 0) return <Empty>Nenhum registro.</Empty>;
        return (
          <ul>
            {list.map((table) => (
              <li key={table.id}>
                <button
                  type="button"
                  className={rowStyle}
                  onClick={() => {
                    showIn(applicationIds.traces, { table: table.id });
                  }}
                >
                  <span className="min-w-0">
                    <span className="block font-semibold">{table.title}</span>
                    <span className="block text-xs text-text-secondary">{table.description}</span>
                  </span>
                </button>
              </li>
            ))}
          </ul>
        );
      },
    },
    {
      name: "Arquivos",
      icon: FolderIcon,
      leave: () => {
        for (const directoryId of rootIds) {
          open(applicationIds.explorer, { title: name, params: { directoryId } });
        }
      },
    },
    ...(profile?.apps ?? []).map(({ name: own, about, gb, lastUsedAt }, index) => ({
      key: `own-${String(index)}`,
      name: own,
      screen: () => (
        <div className="space-y-2 p-4 text-sm">
          <p>{about}</p>
          <p className="text-text-secondary">
            Ocupa {showGb(gb)}.{" "}
            {lastUsedAt === undefined
              ? "Sem registro de uso."
              : `Último uso: ${formatDateTime(lastUsedAt, timeZone)}.`}
          </p>
        </div>
      ),
    })),
  ];
  const app = apps.find(({ key, name: label }) => (key ?? label) === appKey);
  const title = (app?.screen && chat?.title) ?? app?.name;

  return (
    <div className="flex min-h-0 flex-1 flex-wrap justify-center gap-5 overflow-auto p-4">
      <section
        aria-label={`Tela de ${name}`}
        className="flex h-full max-h-160 min-h-96 w-80 shrink-0 flex-col rounded-[2.250rem] border border-white/15 bg-[#11191a] p-2.5 shadow-xl shadow-black/40"
      >
        <DeviceScreen
          device={device}
          className="flex min-h-0 flex-1 flex-col rounded-[1.625rem]"
        >
          {app?.screen ? (
            <div key={appKey} className="arrive flex min-h-0 flex-1 flex-col bg-background">
              <header className="flex items-center gap-1 border-b border-border bg-elevated px-2 pt-3 pb-2">
                <IconButton
                  label={chat ? "Voltar às conversas" : "Voltar à tela inicial"}
                  onClick={() => {
                    if (chat) setChatId(undefined);
                    else setAppKey(undefined);
                  }}
                >
                  <BackIcon />
                </IconButton>
                <h4 className="min-w-0 flex-1 truncate font-serif text-base font-bold">{title}</h4>
              </header>
              <div className="flex min-h-0 flex-1 flex-col overflow-auto">{app.screen()}</div>
            </div>
          ) : (
            <ul
              aria-label="Aplicativos"
              className="grid flex-1 auto-rows-min grid-cols-[repeat(3,1fr)] justify-items-center gap-y-3 overflow-auto px-3 py-6"
            >
              {apps.map(({ key, name: label, icon, leave }) => (
                <li key={key ?? label}>
                  <AppIcon
                    name={label}
                    {...(icon && { icon })}
                    onOpen={() => {
                      if (leave) leave();
                      else setAppKey(key ?? label);
                    }}
                  />
                </li>
              ))}
            </ul>
          )}
        </DeviceScreen>
      </section>
      {profile && (
        <div className="min-w-64 flex-1">
          <AboutDevice profile={profile} timeZone={timeZone} />
        </div>
      )}
    </div>
  );
}
