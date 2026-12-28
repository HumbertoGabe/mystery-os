import { useEffect, useRef, useState, type KeyboardEvent, type PointerEvent } from "react";
import { formatByte, formatOffset, printable, ROW_BYTES } from "../../services/forensics/hex.ts";

/** `end` is included. */
export type ByteRange = { start: number; end: number };

const ROW_HEIGHT = 20;
/** Browsers cannot draw taller elements, so in large files each pixel of the bar is several rows. */
const MAX_BAR_HEIGHT = 5_000_000;

type HexGridProps = {
  bytes: Uint8Array;
  topRow: number;
  onTopRow: (row: number) => void;
  selection: ByteRange | null;
  onSelect: (selection: ByteRange) => void;
};

/** Draws only the visible rows. The bar on the right is a separate element that follows them. */
export function HexGrid({ bytes, topRow, onTopRow, selection, onSelect }: HexGridProps) {
  const view = useRef<HTMLDivElement>(null);
  const bar = useRef<HTMLDivElement>(null);
  const [visibleRows, setVisibleRows] = useState(20);

  const rowCount = Math.ceil(bytes.length / ROW_BYTES);
  const lastTop = Math.max(0, rowCount - visibleRows);
  const top = Math.min(topRow, lastTop);
  const barHeight = Math.min(rowCount * ROW_HEIGHT, MAX_BAR_HEIGHT);

  const moveTo = (row: number) => {
    onTopRow(Math.max(0, Math.min(lastTop, Math.round(row))));
  };

  useEffect(() => {
    const element = view.current;
    if (!element) return;
    const observer = new ResizeObserver(() => {
      setVisibleRows(Math.max(1, Math.floor(element.clientHeight / ROW_HEIGHT)));
    });
    observer.observe(element);
    return () => {
      observer.disconnect();
    };
  }, []);

  const range = () => {
    const element = bar.current;
    return element ? element.scrollHeight - element.clientHeight : 0;
  };
  useEffect(() => {
    const element = bar.current;
    if (!element) return;
    const wanted = lastTop === 0 ? 0 : (top / lastTop) * range();
    // Moving it by less than a pixel would fight with the player's own scrolling.
    if (Math.abs(element.scrollTop - wanted) > 1) element.scrollTop = wanted;
  }, [top, lastTop]);

  const onKeyDown = (event: KeyboardEvent) => {
    const targets: Partial<Record<string, number>> = {
      ArrowDown: top + 1,
      ArrowUp: top - 1,
      PageDown: top + visibleRows,
      PageUp: top - visibleRows,
      Home: 0,
      End: lastTop,
    };
    const target = targets[event.key];
    if (target === undefined) return;
    event.preventDefault();
    moveTo(target);
  };

  const onPointerDown = (event: PointerEvent) => {
    const offset = (event.target as HTMLElement).dataset.offset;
    if (offset === undefined || event.button !== 0) return;
    const at = Number(offset);
    const from = event.shiftKey && selection ? selection.start : at;
    onSelect({ start: Math.min(from, at), end: Math.max(from, at) });
  };

  const isSelected = (offset: number) =>
    selection !== null && offset >= selection.start && offset <= selection.end;
  const cellStyle = (offset: number) => (isSelected(offset) ? "bg-accent text-background" : "");

  return (
    <div className="flex h-full">
      <div
        ref={view}
        role="document"
        aria-label="Bytes do arquivo"
        tabIndex={0}
        onKeyDown={onKeyDown}
        onPointerDown={onPointerDown}
        onWheel={({ deltaY, deltaMode }) => {
          const rows = deltaMode === 0 ? deltaY / ROW_HEIGHT : deltaY;
          moveTo(top + (Math.abs(rows) < 1 ? Math.sign(rows) : rows));
        }}
        className="min-w-0 flex-1 overflow-hidden px-4 font-mono text-[0.8125rem] whitespace-pre"
      >
        {Array.from({ length: Math.min(visibleRows, rowCount - top) }, (_, index) => {
          const start = (top + index) * ROW_BYTES;
          const row = Array.from(bytes.subarray(start, start + ROW_BYTES));
          return (
            <div key={start} className="flex gap-6" style={{ height: ROW_HEIGHT }}>
              <span className="text-text-secondary">{formatOffset(start)}</span>
              <span className="w-[49ch] shrink-0">
                {row.map((byte, column) => (
                  <span
                    key={column}
                    data-offset={start + column}
                    className={`${cellStyle(start + column)} ${column === 7 ? "mr-[2ch]" : "mr-[1ch]"} ${byte === 0 ? "opacity-50" : ""}`}
                  >
                    {formatByte(byte)}
                  </span>
                ))}
              </span>
              <span>
                {row.map((byte, column) => (
                  <span
                    key={column}
                    data-offset={start + column}
                    className={cellStyle(start + column)}
                  >
                    {printable(byte)}
                  </span>
                ))}
              </span>
            </div>
          );
        })}
      </div>
      <div
        ref={bar}
        aria-hidden
        onScroll={({ currentTarget }) => {
          const wanted = lastTop === 0 ? 0 : (top / lastTop) * range();
          if (Math.abs(currentTarget.scrollTop - wanted) <= 1) return;
          moveTo((currentTarget.scrollTop / range()) * lastTop);
        }}
        className="w-4 shrink-0 overflow-x-hidden overflow-y-scroll"
      >
        <div style={{ height: barHeight }} />
      </div>
    </div>
  );
}
