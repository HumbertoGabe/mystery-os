import { useEffect, useRef, useState, type KeyboardEvent, type MouseEvent } from "react";
import { typeOf } from "../../desktop/entries.tsx";
import { useOpening } from "../../desktop/opening.ts";
import type { VirtualEntry } from "../../services/vfs/types.ts";
import { formatDateTime, formatSize } from "../../shared/text.ts";
import { EvidenceChip, SeenMark, useCollected } from "../collected.tsx";
import type { SortKey } from "./sorting.ts";

const COLUMNS = "grid grid-cols-[minmax(8rem,1fr)_9rem_7rem_5rem] items-center gap-3";
const headers: { key: SortKey; label: string }[] = [
  { key: "name", label: "Nome" },
  { key: "modified", label: "Modificado" },
  { key: "type", label: "Tipo" },
  { key: "size", label: "Tamanho" },
];

function RenameField({
  entry,
  onDone,
}: {
  entry: VirtualEntry;
  onDone: (name: string | null) => void;
}) {
  const [name, setName] = useState(entry.name);
  const ref = useRef<HTMLInputElement>(null);
  const isDone = useRef(false);

  useEffect(() => {
    const dot = entry.kind === "file" ? entry.name.lastIndexOf(".") : -1;
    ref.current?.focus();
    ref.current?.setSelectionRange(0, dot > 0 ? dot : entry.name.length);
  }, [entry.kind, entry.name]);

  const finish = (result: string | null) => {
    if (isDone.current) return;
    isDone.current = true;
    onDone(result);
  };

  return (
    <input
      ref={ref}
      aria-label="Novo nome"
      value={name}
      onChange={(event) => {
        setName(event.target.value);
      }}
      onBlur={() => {
        finish(name);
      }}
      onKeyDown={(event) => {
        event.stopPropagation();
        if (event.key === "Enter") finish(name);
        if (event.key === "Escape") finish(null);
      }}
      onDoubleClick={(event) => {
        event.stopPropagation();
      }}
      className="w-full min-w-0 rounded-md border border-accent bg-background px-1 text-sm select-text"
    />
  );
}

type EntryListProps = {
  entries: VirtualEntry[];
  isGrid: boolean;
  sort: { key: SortKey; isDescending: boolean };
  selectedId: string | null;
  renamingId: string | null;
  /** Where each search result is, by entry ID. */
  places?: Partial<Record<string, string>> | undefined;
  timeZone?: string | undefined;
  onSort: (key: SortKey) => void;
  onSelect: (id: string | null) => void;
  onOpen: (entry: VirtualEntry) => void;
  onMenu: (event: MouseEvent, entry: VirtualEntry | null) => void;
  onRename: (entry: VirtualEntry, name: string | null) => void;
};

export function EntryList(props: EntryListProps) {
  const { entries, isGrid, sort, selectedId, renamingId, places, timeZone } = props;
  const { onSort, onSelect, onOpen, onMenu, onRename } = props;
  const collected = useCollected();
  const opening = useOpening();
  const ref = useRef<HTMLDivElement>(null);

  const moveSelection = (event: KeyboardEvent) => {
    const options = [...(ref.current?.querySelectorAll<HTMLElement>("[role=option]") ?? [])];
    const current = options.findIndex((option) => option.dataset.id === selectedId);
    // In the grid, one line holds as many items as share the first one's top edge.
    const perLine = isGrid
      ? options.filter((option) => option.offsetTop === options[0]?.offsetTop).length
      : 1;
    const steps: Partial<Record<string, number>> = {
      ArrowDown: current + perLine,
      ArrowUp: current - perLine,
      ...(isGrid && { ArrowRight: current + 1, ArrowLeft: current - 1 }),
      Home: 0,
      End: options.length - 1,
    };
    const target = steps[event.key];
    if (target === undefined || options.length === 0) return;
    event.preventDefault();
    const next = options[current === -1 ? 0 : Math.max(0, Math.min(target, options.length - 1))];
    onSelect(next?.dataset.id ?? null);
    next?.focus();
  };

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      {!isGrid && (
        <div className={`${COLUMNS} border-b border-border px-3 text-xs text-text-secondary`}>
          {headers.map(({ key, label }) => (
            <button
              key={key}
              type="button"
              onClick={() => {
                onSort(key);
              }}
              className="py-1.5 text-left hover:text-text-primary"
            >
              {label}
              {sort.key === key && (
                <span aria-hidden="true">{sort.isDescending ? " ↓" : " ↑"}</span>
              )}
            </button>
          ))}
        </div>
      )}
      <div
        ref={ref}
        role="listbox"
        aria-label="Itens"
        tabIndex={selectedId === null ? 0 : -1}
        onKeyDown={moveSelection}
        onClick={(event) => {
          if (event.target === event.currentTarget) onSelect(null);
        }}
        onContextMenu={(event) => {
          if (event.target === event.currentTarget) onMenu(event, null);
        }}
        className={`cascade min-h-0 flex-1 overflow-auto p-1 outline-none ${
          isGrid ? "grid auto-rows-min grid-cols-[repeat(auto-fill,7rem)] gap-1" : ""
        }`}
      >
        {entries.map((entry) => {
          const { label, icon: Icon } = typeOf(entry);
          const isSelected = entry.id === selectedId;
          const place = places?.[entry.id];
          const name =
            entry.id === renamingId ? (
              <RenameField
                entry={entry}
                onDone={(result) => {
                  onRename(entry, result);
                }}
              />
            ) : (
              <span
                className={
                  isGrid ? "line-clamp-2 w-full text-xs wrap-anywhere" : "truncate font-medium"
                }
                title={entry.name}
              >
                {entry.name}
              </span>
            );
          return (
            <div
              key={entry.id}
              role="option"
              aria-selected={isSelected}
              aria-label={entry.name}
              data-id={entry.id}
              tabIndex={isSelected ? 0 : -1}
              {...opening(
                () => {
                  if (entry.id !== renamingId) onOpen(entry);
                },
                () => {
                  onSelect(entry.id);
                },
              )}
              onContextMenu={(event) => {
                onSelect(entry.id);
                onMenu(event, entry);
              }}
              className={`row text-sm outline-none ${
                isGrid
                  ? "flex flex-col items-center gap-1.5 p-2 text-center"
                  : `${COLUMNS} h-10 px-2`
              } ${entry.isHidden ? "opacity-60" : ""}`}
            >
              {isGrid ? (
                <>
                  <Icon className="size-12 shrink-0" />
                  {name}
                  {collected.isExamined(entry) && <SeenMark />}
                  <EvidenceChip number={collected.ofEntry(entry)} />
                </>
              ) : (
                <>
                  <span className="flex min-w-0 items-center gap-2">
                    <Icon className="size-7 shrink-0" />
                    {name}
                    {collected.isExamined(entry) && <SeenMark />}
                    <EvidenceChip number={collected.ofEntry(entry)} />
                    {place && <span className="truncate text-xs text-text-secondary">{place}</span>}
                  </span>
                  <span className="text-text-secondary tabular-nums">
                    {formatDateTime(entry.modifiedAt, timeZone)}
                  </span>
                  <span className="truncate text-text-secondary">{label}</span>
                  <span className="text-right text-text-secondary tabular-nums">
                    {entry.kind === "file" ? formatSize(entry.size) : ""}
                  </span>
                </>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}
