import { between, shuffled, type Random } from "./random.ts";

export const COLUMNS = 5;
export const ROWS = 4;
const SHORTEST = 7;
const LONGEST = 12;

const UP = 1;
const RIGHT = 2;
const DOWN = 4;
const LEFT = 8;
const directions = [
  { side: UP, column: 0, row: -1, facing: DOWN },
  { side: RIGHT, column: 1, row: 0, facing: LEFT },
  { side: DOWN, column: 0, row: 1, facing: UP },
  { side: LEFT, column: -1, row: 0, facing: RIGHT },
];
const names: [number, string][] = [
  [UP, "cima"],
  [RIGHT, "direita"],
  [DOWN, "baixo"],
  [LEFT, "esquerda"],
];
/** Straight, corner and three ways. */
const shapes = [UP | DOWN, UP | RIGHT, UP | RIGHT, UP | RIGHT | DOWN];

/** Pieces row by row. Each is the sum of the sides it reaches. */
export type Wires = {
  pieces: number[];
  /** The cable comes in on the left of this row, and leaves on the right of the other. */
  startRow: number;
  endRow: number;
};

/** A quarter turn, clockwise. */
export const turned = (sides: number) => ((sides << 1) | (sides >> 3)) & 15;

export const sidesOf = (sides: number) =>
  names.filter(([side]) => (sides & side) !== 0).map(([, name]) => name);

export const turn = (board: Wires, index: number): Wires => ({
  ...board,
  pieces: board.pieces.map((sides, at) => (at === index ? turned(sides) : sides)),
});

function neighbor(index: number, { column, row }: { column: number; row: number }): number | null {
  const toColumn = (index % COLUMNS) + column;
  const toRow = Math.floor(index / COLUMNS) + row;
  const isOutside = toColumn < 0 || toColumn >= COLUMNS || toRow < 0 || toRow >= ROWS;
  return isOutside ? null : toRow * COLUMNS + toColumn;
}

/** The pieces that the cable reaches. */
export function poweredBy({ pieces, startRow }: Wires): Set<number> {
  const first = startRow * COLUMNS;
  const reached = new Set<number>();
  const waiting = ((pieces[first] ?? 0) & LEFT) === 0 ? [] : [first];
  for (let index = waiting.pop(); index !== undefined; index = waiting.pop()) {
    reached.add(index);
    for (const direction of directions) {
      const next = neighbor(index, direction);
      if (next === null || reached.has(next)) continue;
      const isOpen = ((pieces[index] ?? 0) & direction.side) !== 0;
      if (isOpen && ((pieces[next] ?? 0) & direction.facing) !== 0) waiting.push(next);
    }
  }
  return reached;
}

export function isLinked(board: Wires): boolean {
  const last = board.endRow * COLUMNS + COLUMNS - 1;
  return ((board.pieces[last] ?? 0) & RIGHT) !== 0 && poweredBy(board).has(last);
}

/** A walk that never crosses itself, or null if it is too short. */
function findRoute(random: Random, start: number, end: number): number[] | null {
  const route: number[] = [];
  const visit = (index: number): boolean => {
    route.push(index);
    if (index === end) {
      if (route.length >= SHORTEST) return true;
    } else if (route.length < LONGEST) {
      for (const direction of shuffled(random, directions)) {
        const next = neighbor(index, direction);
        if (next !== null && !route.includes(next) && visit(next)) return true;
      }
    }
    route.pop();
    return false;
  };
  return visit(start) ? route : null;
}

/** `route` has the pieces of one solution, as they must end. */
export function newWires(random: Random): {
  board: Wires;
  route: { index: number; sides: number }[];
} {
  for (;;) {
    const startRow = between(random, 0, ROWS - 1);
    const endRow = between(random, 0, ROWS - 1);
    const path = findRoute(random, startRow * COLUMNS, endRow * COLUMNS + COLUMNS - 1);
    if (!path) continue;
    const route = path.map((index, at) => {
      const towards = (other: number | undefined, edge: number) =>
        directions.find((one) => other !== undefined && neighbor(index, one) === other)?.side ??
        edge;
      return { index, sides: towards(path[at - 1], LEFT) | towards(path[at + 1], RIGHT) };
    });
    const pieces = Array.from(
      { length: COLUMNS * ROWS },
      () => shapes[between(random, 0, shapes.length - 1)] ?? UP,
    );
    for (const { index, sides } of route) pieces[index] = sides;
    const mixed = pieces.map((sides) => {
      let result = sides;
      for (let turns = between(random, 0, 3); turns > 0; turns -= 1) result = turned(result);
      return result;
    });
    const board = { pieces: mixed, startRow, endRow };
    if (!isLinked(board)) return { board, route };
  }
}
