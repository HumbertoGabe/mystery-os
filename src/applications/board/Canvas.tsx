import {
  useEffect,
  useEffectEvent,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type KeyboardEvent,
  type ReactNode,
} from "react";
import { usePointerDrag } from "../../desktop/use-pointer-drag.ts";
import {
  boundsOf,
  moveCard,
  neighborsOf,
  type Board,
  type Card,
  type Link,
  type LinkKind,
} from "../../services/board/board.ts";
import {
  drawLinks,
  fitView,
  sizeOf,
  zoomAt,
  type DrawnLink,
} from "../../services/board/geometry.ts";
import { Button, IconButton } from "../../shared/components/controls.tsx";
import { MaximizeIcon } from "../../shared/components/icons.tsx";
import { BoardCard } from "./BoardCard.tsx";
import { useGliding } from "./use-gliding.ts";
import { useView } from "./use-view.ts";
import { describeLink, labelOf, type EvidenceById } from "./labels.ts";

const WHEEL_STEP = 1.12;
const BUTTON_STEP = 1.25;

const remInPixels = () => parseFloat(getComputedStyle(document.documentElement).fontSize);

const threads: Record<LinkKind, { color: string; dash?: string; width: number }> = {
  known: { color: "#c4525c", width: 0.2 },
  suspected: { color: "#e3b566", dash: "0.7 0.45", width: 0.2 },
  contradiction: { color: "#f0e3cf", dash: "0.12 0.4", width: 0.32 },
};

/** A link with evidence hangs from a stronger thread. */
const PROVEN = 1.9;

/** Says again with a sign what the color of the thread says. */
const signs: Record<LinkKind, string> = { known: "", suspected: "? ", contradiction: "≠ " };

function Thread({ line, link, isDimmed }: { line: DrawnLink; link: Link; isDimmed: boolean }) {
  const { start, end, control } = line;
  const { color, dash, width } = threads[link.kind];
  const angle = (Math.atan2(end.y - control.y, end.x - control.x) * 180) / Math.PI;
  return (
    <g className={`transition-opacity duration-200 ${isDimmed ? "opacity-25" : ""}`}>
      <path
        d={`M${String(start.x)} ${String(start.y)}Q${String(control.x)} ${String(control.y)} ${String(end.x)} ${String(end.y)}`}
        fill="none"
        stroke={color}
        strokeWidth={link.evidenceId === undefined ? width : width * PROVEN}
        strokeLinecap="round"
        strokeDasharray={dash}
        className={dash === undefined ? "thread" : "arrive-slowly"}
        // As if it were one long, so that the drawing of the thread needs no measure.
        pathLength={dash === undefined ? 1 : undefined}
      />
      {link.isDirected && (
        <path
          d="M0 0-1.1-.55v1.1z"
          fill={color}
          transform={`translate(${String(end.x)} ${String(end.y)}) rotate(${String(angle)})`}
        />
      )}
    </g>
  );
}

export type Selection = { cardId?: string | undefined; linkId?: string | undefined };

type CanvasProps = {
  board: Board;
  evidence: EvidenceById;
  selection: Selection;
  isReadOnly: boolean;
  /** Changes when many cards moved, to show the whole board again. */
  arrangement: number;
  onSelect: (selection: Selection) => void;
  onOpen: (card: Card) => void;
  onMove: (id: string, x: number, y: number, tag?: string) => void;
  onLink: (from: string, to: string) => void;
  onRemove: (id: string) => void;
  /** The player took it out, unlike a card that goes away because the window closes. */
  isRemoved: (id: string) => boolean;
  children?: ReactNode;
};

export function Canvas(props: CanvasProps) {
  const { evidence, selection, isReadOnly, arrangement, onSelect } = props;
  const areaRef = useRef<HTMLDivElement>(null);
  const { worldRef, viewRef, zoom, show } = useView();
  const { shown, skipNext } = useGliding(props.board);
  const [moving, setMoving] = useState<{ id: string; x: number; y: number } | null>(null);
  const [pulling, setPulling] = useState<{
    from: string;
    to: string | undefined;
    x: number;
    y: number;
  } | null>(null);
  const board = moving ? moveCard(shown, moving.id, moving.x, moving.y) : shown;

  const fit = (motion: "none" | "glide") => {
    const area = areaRef.current;
    if (!area) return;
    const { clientWidth: width, clientHeight: height } = area;
    show(fitView(boundsOf(props.board), { width, height }, remInPixels()), motion);
  };
  const zoomBy = (factor: number, point?: { clientX: number; clientY: number }) => {
    const box = areaRef.current?.getBoundingClientRect();
    if (!box) return;
    const target = point
      ? { x: point.clientX - box.left, y: point.clientY - box.top }
      : { x: box.width / 2, y: box.height / 2 };
    show(zoomAt(viewRef.current, factor, target), point ? "quick" : "glide");
  };

  const showAll = useEffectEvent(fit);
  const hasShown = useRef(false);
  useLayoutEffect(() => {
    showAll(hasShown.current ? "glide" : "none");
    hasShown.current = true;
  }, [arrangement]);

  /** A card chosen elsewhere, or that has just arrived, may be out of sight. */
  const reveal = useEffectEvent((id: string) => {
    const area = areaRef.current;
    const card = props.board.cards.find((one) => one.id === id);
    if (!area || !card) return;
    const view = viewRef.current;
    const rem = remInPixels() * view.zoom;
    const { width, height } = sizeOf(card);
    const left = view.x + card.x * rem;
    const top = view.y + card.y * rem;
    const isSeen =
      left >= 0 &&
      top >= 0 &&
      left + width * rem <= area.clientWidth &&
      top + height * rem <= area.clientHeight;
    if (isSeen) return;
    show(
      {
        ...view,
        x: area.clientWidth / 2 - (card.x + width / 2) * rem,
        y: area.clientHeight / 2 - (card.y + height / 2) * rem,
      },
      "glide",
    );
  });
  const isChosenThere = props.board.cards.some(({ id }) => id === selection.cardId);
  useLayoutEffect(() => {
    if (selection.cardId !== undefined && isChosenThere) reveal(selection.cardId);
  }, [selection.cardId, isChosenThere]);

  const handleWheel = useEffectEvent((event: WheelEvent) => {
    event.preventDefault();
    if (event.deltaY !== 0) zoomBy(event.deltaY < 0 ? WHEEL_STEP : 1 / WHEEL_STEP, event);
  });
  useEffect(() => {
    // React listens to the wheel passively, which would not let the page keep still.
    const area = areaRef.current;
    const listener = (event: WheelEvent) => {
      handleWheel(event);
    };
    area?.addEventListener("wheel", listener, { passive: false });
    return () => area?.removeEventListener("wheel", listener);
  }, []);

  const pan = usePointerDrag((event) => {
    if ((event.target as Element).closest("[data-card], button")) return null;
    const start = viewRef.current;
    let hasMoved = false;
    return {
      onMove: ({ x, y }) => {
        hasMoved ||= Math.hypot(x, y) > 3;
        show({ ...start, x: start.x + x, y: start.y + y });
      },
      onDrop: () => {
        if (!hasMoved) onSelect({});
      },
    };
  });

  const cardDrag = usePointerDrag((event) => {
    const id = (event.target as Element).closest<HTMLElement>("[data-card]")?.dataset.card;
    const card = props.board.cards.find((one) => one.id === id);
    if (!card || isReadOnly) return null;
    const rem = remInPixels() * viewRef.current.zoom;
    let place: { x: number; y: number } | undefined;
    return {
      onMove: ({ x, y }) => {
        // A click with an unsteady hand is still a click.
        if (!place && Math.hypot(x, y) < 4) return;
        place = { x: card.x + x / rem, y: card.y + y / rem };
        setMoving({ id: card.id, ...place });
      },
      onDrop: () => {
        if (!place) return;
        skipNext();
        props.onMove(card.id, place.x, place.y);
      },
      onEnd: () => {
        setMoving(null);
      },
    };
  });

  const pinDrag = usePointerDrag((event) => {
    const from = (event.currentTarget as HTMLElement).dataset.pin;
    const box = areaRef.current?.getBoundingClientRect();
    if (from === undefined || !box) return null;
    const view = viewRef.current;
    const rem = remInPixels() * view.zoom;
    let to: string | undefined;
    return {
      onMove: (_delta, pointer) => {
        const under = document.elementFromPoint(pointer.x, pointer.y);
        const over = under?.closest<HTMLElement>("[data-card]")?.dataset.card;
        to = over === from ? undefined : over;
        setPulling({
          from,
          to,
          x: (pointer.x - box.left - view.x) / rem,
          y: (pointer.y - box.top - view.y) / rem,
        });
      },
      onDrop: () => {
        if (to !== undefined) props.onLink(from, to);
      },
      onEnd: () => {
        setPulling(null);
      },
    };
  });

  const steps: Record<string, [number, number]> = {
    ArrowLeft: [-1, 0],
    ArrowRight: [1, 0],
    ArrowUp: [0, -1],
    ArrowDown: [0, 1],
  };
  const handleKey = (event: KeyboardEvent, card: Card) => {
    if (isReadOnly) return;
    const step = steps[event.key];
    if (step) {
      event.preventDefault();
      props.onMove(card.id, card.x + step[0], card.y + step[1], `move ${card.id}`);
    } else if (event.key === "Delete") {
      event.preventDefault();
      props.onRemove(card.id);
    }
  };

  const chosenLink = board.links.find(({ id }) => id === selection.linkId);
  const near = chosenLink
    ? new Set([chosenLink.from, chosenLink.to])
    : selection.cardId !== undefined && neighborsOf(board, selection.cardId).size > 1
      ? neighborsOf(board, selection.cardId)
      : null;
  const isLinkDimmed = ({ id, from, to }: Link) =>
    chosenLink
      ? id !== chosenLink.id
      : near !== null && from !== selection.cardId && to !== selection.cardId;
  const drawn = useMemo(() => drawLinks(board), [board]);
  const lines = drawn.flatMap((line) => {
    const link = board.links.find(({ id }) => id === line.id);
    return link ? [{ line, link }] : [];
  });
  const source = pulling && board.cards.find(({ id }) => id === pulling.from);

  return (
    <div className="relative min-w-0 flex-1">
      <div
        ref={areaRef}
        role="group"
        aria-label="Quadro"
        {...pan}
        className="cork absolute inset-0 cursor-move touch-none overflow-hidden"
      >
        <div ref={worldRef} className="world absolute top-0 left-0 origin-top-left">
          <svg
            viewBox="0 0 1 1"
            aria-hidden="true"
            className="pointer-events-none absolute size-[1rem] overflow-visible"
          >
            {lines.map(({ line, link }) => (
              <Thread key={link.id} line={line} link={link} isDimmed={isLinkDimmed(link)} />
            ))}
          </svg>
          {board.cards.map((card, index) => (
            <BoardCard
              key={card.id}
              card={card}
              evidence={evidence}
              isSelected={card.id === selection.cardId}
              isDimmed={near !== null && !near.has(card.id)}
              isLifted={card.id === moving?.id}
              isTarget={card.id === pulling?.to}
              order={index}
              isGone={() => props.isRemoved(card.id)}
              isReadOnly={isReadOnly}
              drag={cardDrag}
              pinDrag={pinDrag}
              onSelect={() => {
                onSelect({ cardId: card.id });
              }}
              onOpen={() => {
                props.onOpen(card);
              }}
              onKeyDown={(event) => {
                handleKey(event, card);
              }}
            />
          ))}
          {lines.map(({ line, link }) => (
            <button
              key={`${link.id} ${link.kind}`}
              type="button"
              aria-label={`Ligação: ${describeLink(link, board, evidence)}: ${labelOf(link)}`}
              aria-pressed={link.id === selection.linkId}
              onClick={() => {
                onSelect({ linkId: link.id });
              }}
              style={{ left: `${String(line.middle.x)}rem`, top: `${String(line.middle.y)}rem` }}
              className={`label absolute z-1 max-w-44 -translate-1/2 truncate rounded-sm bg-[#f0ead8] px-2.5 py-0.5 text-sm leading-5 font-semibold text-[#2b3230] shadow-md shadow-black/40 transition-opacity hover:bg-white aria-pressed:outline-3 aria-pressed:outline-accent ${link.label.trim() === "" && link.kind !== "contradiction" ? "italic" : ""} ${isLinkDimmed(link) ? "opacity-35" : ""}`}
            >
              {signs[link.kind]}
              {labelOf(link)}
            </button>
          ))}
          {pulling && source && (
            <svg
              viewBox="0 0 1 1"
              aria-hidden="true"
              className="pointer-events-none absolute z-3 size-[1rem] overflow-visible"
            >
              <path
                d={`M${String(source.x + sizeOf(source).width / 2)} ${String(source.y)}L${String(pulling.x)} ${String(pulling.y)}`}
                stroke="#c4525c"
                strokeWidth="0.22"
                strokeLinecap="round"
              />
            </svg>
          )}
        </div>
      </div>
      {props.children}
      <div className="absolute bottom-3 left-3 flex items-center gap-1 rounded-xl border border-border bg-surface p-1 text-sm shadow-lg shadow-black/30">
        <Button
          aria-label="Afastar"
          className="border-0"
          onClick={() => {
            zoomBy(1 / BUTTON_STEP);
          }}
        >
          −
        </Button>
        <span className="w-11 text-center tabular-nums">{Math.round(zoom * 100)}%</span>
        <Button
          aria-label="Aproximar"
          className="border-0"
          onClick={() => {
            zoomBy(BUTTON_STEP);
          }}
        >
          +
        </Button>
        <IconButton
          label="Ver o quadro todo"
          onClick={() => {
            fit("glide");
          }}
        >
          <MaximizeIcon />
        </IconButton>
      </div>
    </div>
  );
}
