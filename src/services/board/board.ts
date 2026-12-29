/** Suspicion of the player, never something that the case says. */
export type Mark = "none" | "suspect" | "victim" | "witness" | "cleared";

/** Places are in rem, so that the board grows with the interface. */
type Place = { id: string; x: number; y: number };

export type PersonCard = Place & {
  kind: "person";
  name: string;
  role: string;
  notes: string;
  mark: Mark;
  /** One of the people of the case. Missing for people that the player added. */
  personId?: string;
  /** Evidence with a picture. `crop` counts from 0 and is missing for the whole picture. */
  photo?: { evidenceId: string; crop?: number };
};
export type EvidenceCard = Place & { kind: "evidence"; evidenceId: string };
export type NoteCard = Place & { kind: "note"; text: string };
export type Card = PersonCard | EvidenceCard | NoteCard;

export type LinkKind = "known" | "suspected" | "contradiction";
export type Link = {
  id: string;
  from: string;
  to: string;
  label: string;
  kind: LinkKind;
  /** The relation goes one way, such as "deve dinheiro a". */
  isDirected: boolean;
  /** What proves it. */
  evidenceId?: string;
};

export type TimelineEvent = {
  id: string;
  /** As the clock of `timeZone` showed it. */
  date: string;
  time?: string;
  timeZone: string;
  text: string;
  /** People of the board who took part. */
  cardIds: string[];
  evidenceId?: string;
};

export type Board = { cards: Card[]; links: Link[]; events: TimelineEvent[] };

export const emptyBoard: Board = { cards: [], links: [], events: [] };

/** Room for one card and the space around it. */
export const CARD_SIZE = { width: 18, height: 18 };

type Changes<T> = T extends unknown ? Partial<Omit<T, "id" | "kind">> : never;

export const cardOf = (board: Board, id: string) => board.cards.find((card) => card.id === id);

export const addCard = (board: Board, card: Card): Board =>
  cardOf(board, card.id) ? board : { ...board, cards: [...board.cards, card] };

export const updateCard = (board: Board, id: string, changes: Changes<Card>): Board => ({
  ...board,
  cards: board.cards.map((card) => (card.id === id ? { ...card, ...changes } : card)),
});

export const moveCard = (board: Board, id: string, x: number, y: number) =>
  updateCard(board, id, { x, y });

export const removeCard = (board: Board, id: string): Board => ({
  cards: board.cards.filter((card) => card.id !== id),
  links: board.links.filter(({ from, to }) => from !== id && to !== id),
  events: board.events.map((event) => ({
    ...event,
    cardIds: event.cardIds.filter((cardId) => cardId !== id),
  })),
});

/** The same two cards may have several links, since people relate in more than one way. */
export function addLink(board: Board, { id, from, to }: Pick<Link, "id" | "from" | "to">): Board {
  if (from === to || !cardOf(board, from) || !cardOf(board, to)) return board;
  const link: Link = { id, from, to, label: "", kind: "known", isDirected: false };
  return { ...board, links: [...board.links, link] };
}

export const updateLink = (
  board: Board,
  id: string,
  changes: Partial<Omit<Link, "id">>,
): Board => ({
  ...board,
  links: board.links.map((link) => (link.id === id ? { ...link, ...changes } : link)),
});

export const removeLink = (board: Board, id: string): Board => ({
  ...board,
  links: board.links.filter((link) => link.id !== id),
});

export type Relation = { link: Link; other: Card; isFrom: boolean };

export function relationsOf(board: Board, cardId: string): Relation[] {
  return board.links.flatMap((link) => {
    if (link.from !== cardId && link.to !== cardId) return [];
    const isFrom = link.from === cardId;
    const other = cardOf(board, isFrom ? link.to : link.from);
    return other ? [{ link, other, isFrom }] : [];
  });
}

/** The card and the ones linked to it. */
export const neighborsOf = (board: Board, cardId: string) =>
  new Set([cardId, ...relationsOf(board, cardId).map(({ other }) => other.id)]);

/** Pairs of evidence that the player said do not fit together. */
export function contradictionsOf(board: Board): [string, string][] {
  return board.links.flatMap(({ from, to, kind }): [string, string][] => {
    const a = cardOf(board, from);
    const b = cardOf(board, to);
    return kind === "contradiction" && a?.kind === "evidence" && b?.kind === "evidence"
      ? [[a.evidenceId, b.evidenceId]]
      : [];
  });
}

/** Without what refers to evidence that the player removed. */
export function prune(board: Board, evidenceIds: ReadonlySet<string>): Board {
  const isGone = (id: string | undefined) => id !== undefined && !evidenceIds.has(id);
  const kept = board.cards
    .filter((card) => card.kind === "evidence" && isGone(card.evidenceId))
    .reduce((now, { id }) => removeCard(now, id), board);
  return {
    cards: kept.cards.map((card) => {
      if (card.kind !== "person" || !isGone(card.photo?.evidenceId)) return card;
      return without(card, "photo");
    }),
    links: kept.links.map((link) => (isGone(link.evidenceId) ? without(link, "evidenceId") : link)),
    events: kept.events.map((event) =>
      isGone(event.evidenceId) ? without(event, "evidenceId") : event,
    ),
  };
}

/** Without an optional field. */
export const without = <T extends object>(one: T, field: keyof T & string): T =>
  Object.fromEntries(Object.entries(one).filter(([name]) => name !== field)) as T;

/** The free place closest to `near`, going around it. */
export function freeSpot(
  { cards }: Board,
  near: { x: number; y: number },
): { x: number; y: number } {
  const { width, height } = CARD_SIZE;
  const isFree = (x: number, y: number) =>
    cards.every((card) => Math.abs(card.x - x) >= width || Math.abs(card.y - y) >= height);
  for (let ring = 0; ; ring += 1) {
    const steps = Array.from({ length: 2 * ring + 1 }, (_, index) => index - ring);
    const around = steps
      .flatMap((row) => steps.map((column) => ({ row, column })))
      .filter(({ row, column }) => Math.max(Math.abs(row), Math.abs(column)) === ring)
      .sort((a, b) => Math.hypot(a.row, a.column) - Math.hypot(b.row, b.column));
    for (const { row, column } of around) {
      const x = near.x + column * width;
      const y = near.y + row * height;
      if (isFree(x, y)) return { x, y };
    }
  }
}

export function boundsOf({ cards }: Board) {
  if (cards.length === 0) return null;
  const x = Math.min(...cards.map((card) => card.x));
  const y = Math.min(...cards.map((card) => card.y));
  return {
    x,
    y,
    width: Math.max(...cards.map((card) => card.x)) - x + CARD_SIZE.width,
    height: Math.max(...cards.map((card) => card.y)) - y + CARD_SIZE.height,
  };
}
