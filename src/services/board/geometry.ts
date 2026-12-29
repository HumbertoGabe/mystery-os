import {
  freeSpot,
  neighborsOf,
  relationsOf,
  type Board,
  type boundsOf,
  type Card,
} from "./board.ts";

type Point = { x: number; y: number };
type Size = { width: number; height: number };

const sizes: Record<Card["kind"], Size> = {
  person: { width: 11, height: 14 },
  evidence: { width: 11, height: 12 },
  note: { width: 11, height: 9 },
};

/** In rem. The drawing of a card must have this size, because the links end at its edge. */
export const sizeOf = ({ kind }: Pick<Card, "kind">): Size => sizes[kind];

const centerOf = (card: Card): Point => {
  const { width, height } = sizeOf(card);
  return { x: card.x + width / 2, y: card.y + height / 2 };
};

/** Where the way from the center of a card to `target` leaves the card. */
function edgeOf(card: Card, target: Point): Point {
  const center = centerOf(card);
  const { width, height } = sizeOf(card);
  const dx = target.x - center.x;
  const dy = target.y - center.y;
  const reach = Math.max(Math.abs(dx) / (width / 2), Math.abs(dy) / (height / 2));
  return reach <= 1 ? center : { x: center.x + dx / reach, y: center.y + dy / reach };
}

const GAP_BETWEEN_LINKS = 4.5;
/** Room for the label, which must not cover a card that has nothing to do with it. */
const LABEL = { width: 3, height: 1 };
const DETOURS = [0, 6, -6, 9, -9, 12, -12];

/** `control` bends the line, which passes through `middle`. */
export type DrawnLink = { id: string; start: Point; end: Point; control: Point; middle: Point };

export function drawLinks({ cards, links }: Board): DrawnLink[] {
  const cardById = new Map(cards.map((card) => [card.id, card]));
  const pairOf = ({ from, to }: { from: string; to: string }) => [from, to].sort().join(" ");
  const groups = new Map<string, string[]>();
  for (const link of links)
    groups.set(pairOf(link), [...(groups.get(pairOf(link)) ?? []), link.id]);

  return links.flatMap((link) => {
    const from = cardById.get(link.from);
    const to = cardById.get(link.to);
    if (!from || !to) return [];
    const start = edgeOf(from, centerOf(to));
    const end = edgeOf(to, centerOf(from));
    const group = groups.get(pairOf(link)) ?? [];
    // The same side for both directions.
    const side = link.from < link.to ? 1 : -1;
    const shift = (group.indexOf(link.id) - (group.length - 1) / 2) * GAP_BETWEEN_LINKS * side;
    const length = Math.hypot(end.x - start.x, end.y - start.y) || 1;
    const middleAt = (distance: number) => ({
      x: (start.x + end.x) / 2 - ((end.y - start.y) / length) * distance,
      y: (start.y + end.y) / 2 + ((end.x - start.x) / length) * distance,
    });
    const isClear = ({ x, y }: Point) =>
      cards.every((card) => {
        if (card.id === link.from || card.id === link.to) return true;
        const center = centerOf(card);
        const { width, height } = sizeOf(card);
        return (
          Math.abs(x - center.x) > width / 2 + LABEL.width ||
          Math.abs(y - center.y) > height / 2 + LABEL.height
        );
      });
    const middle =
      DETOURS.map((detour) => middleAt(shift + detour)).find(isClear) ?? middleAt(shift);
    const control = {
      x: 2 * middle.x - (start.x + end.x) / 2,
      y: 2 * middle.y - (start.y + end.y) / 2,
    };
    return [{ id: link.id, start, end, control, middle }];
  });
}

/** Linked cards go side by side, starting from the one with the most links. */
export function arrange(board: Board): Board {
  const countOf = (card: Card) => relationsOf(board, card.id).length;
  const waiting = [...board.cards].sort((a, b) => countOf(b) - countOf(a));
  const placed = new Map<string, Card>();
  while (waiting.length > 0) {
    const index = waiting.findIndex((card) =>
      relationsOf(board, card.id).some(({ other }) => placed.has(other.id)),
    );
    const [card] = waiting.splice(Math.max(index, 0), 1);
    if (!card) break;
    const near = [...neighborsOf(board, card.id)].flatMap((id) => placed.get(id) ?? []);
    const anchor = near[0] ?? { x: 0, y: 0 };
    const spot = freeSpot({ ...board, cards: [...placed.values()] }, { x: anchor.x, y: anchor.y });
    placed.set(card.id, { ...card, ...spot });
  }
  return { ...board, cards: board.cards.map((card) => placed.get(card.id) ?? card) };
}

/** `x` and `y` are where the origin of the board is, in pixels. */
export type View = Point & { zoom: number };

const MIN_ZOOM = 0.25;
const MAX_ZOOM = 2;
const MARGIN = 24;

/** `rem` is the size of one, in pixels. */
export function fitView(bounds: ReturnType<typeof boundsOf>, area: Size, rem: number): View {
  if (!bounds) return { x: area.width / 2, y: area.height / 2, zoom: 1 };
  const width = bounds.width * rem;
  const height = bounds.height * rem;
  const fitting = Math.min((area.width - 2 * MARGIN) / width, (area.height - 2 * MARGIN) / height);
  const zoom = Math.max(MIN_ZOOM, Math.min(fitting, 1));
  return {
    x: (area.width - width * zoom) / 2 - bounds.x * rem * zoom,
    y: (area.height - height * zoom) / 2 - bounds.y * rem * zoom,
    zoom,
  };
}

export function zoomAt(view: View, factor: number, point: Point): View {
  const zoom = Math.max(MIN_ZOOM, Math.min(view.zoom * factor, MAX_ZOOM));
  const change = zoom / view.zoom;
  return {
    x: point.x - (point.x - view.x) * change,
    y: point.y - (point.y - view.y) * change,
    zoom,
  };
}
