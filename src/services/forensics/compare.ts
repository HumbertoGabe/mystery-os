export type Part = { text: string; isChanged: boolean };
/** A line on each side. Null where the other file has a line that this one does not. */
export type DiffRow = { left: Part[] | null; right: Part[] | null; isChanged: boolean };

const MAX_CELLS = 4_000_000;

/** Pairs of what both have, in order. Null when it is too much to compare. */
function common(one: string[], other: string[]): [number, number][] | null {
  let start = 0;
  while (start < one.length && start < other.length && one[start] === other[start]) start += 1;
  let end = 0;
  while (
    end < one.length - start &&
    end < other.length - start &&
    one[one.length - 1 - end] === other[other.length - 1 - end]
  ) {
    end += 1;
  }
  const rows = one.length - start - end;
  const columns = other.length - start - end;
  if (rows * columns > MAX_CELLS) return null;
  const width = columns + 1;
  const table = new Uint32Array((rows + 1) * width);
  const at = (row: number, column: number) => table[row * width + column] ?? 0;
  for (let row = rows - 1; row >= 0; row -= 1) {
    for (let column = columns - 1; column >= 0; column -= 1) {
      table[row * width + column] =
        one[start + row] === other[start + column]
          ? at(row + 1, column + 1) + 1
          : Math.max(at(row + 1, column), at(row, column + 1));
    }
  }
  const pairs: [number, number][] = Array.from({ length: start }, (_, index) => [index, index]);
  let [row, column] = [0, 0];
  while (row < rows && column < columns) {
    if (one[start + row] === other[start + column]) {
      pairs.push([start + row, start + column]);
      row += 1;
      column += 1;
    } else if (at(row + 1, column) >= at(row, column + 1)) row += 1;
    else column += 1;
  }
  for (let index = end; index > 0; index -= 1) pairs.push([one.length - index, other.length - index]);
  return pairs;
}

const wordsOf = (line: string) => line.match(/\s+|[\p{L}\p{N}]+|[^\s\p{L}\p{N}]/gu) ?? [];

function markWords(left: string, right: string): [Part[], Part[]] {
  const [one, other] = [wordsOf(left), wordsOf(right)];
  const pairs = common(one, other) ?? [];
  const mark = (words: string[], same: Set<number>) =>
    words.reduce<Part[]>((parts, text, index) => {
      const isChanged = !same.has(index);
      const last = parts.at(-1);
      if (last?.isChanged === isChanged) last.text += text;
      else parts.push({ text, isChanged });
      return parts;
    }, []);
  return [
    mark(one, new Set(pairs.map(([index]) => index))),
    mark(other, new Set(pairs.map(([, index]) => index))),
  ];
}

const linesOf = (text: string) => text.replace(/\r\n?/g, "\n").split("\n");

/** Lines side by side, with the words that changed. Null when the texts are too different and long. */
export function compareTexts(one: string, other: string): DiffRow[] | null {
  const [left, right] = [linesOf(one), linesOf(other)];
  const pairs = common(left, right);
  if (!pairs) return null;
  const rows: DiffRow[] = [];
  let [l, r] = [0, 0];
  for (const [nextL, nextR] of [...pairs, [left.length, right.length] as const]) {
    // Between two equal lines, the first changed ones of each side are taken as the same line.
    while (l < nextL || r < nextR) {
      const [a, b] = [l < nextL ? left[l] : undefined, r < nextR ? right[r] : undefined];
      const [partsA, partsB] = a !== undefined && b !== undefined ? markWords(a, b) : [];
      rows.push({
        left: a === undefined ? null : (partsA ?? [{ text: a, isChanged: true }]),
        right: b === undefined ? null : (partsB ?? [{ text: b, isChanged: true }]),
        isChanged: true,
      });
      if (a !== undefined) l += 1;
      if (b !== undefined) r += 1;
    }
    const same = left[nextL];
    if (nextL < left.length && same !== undefined) {
      const parts = [{ text: same, isChanged: false }];
      rows.push({ left: parts, right: parts, isChanged: false });
    }
    l = nextL + 1;
    r = nextR + 1;
  }
  return rows;
}

/** Where the bytes stop being equal. Null when they never do. */
export function firstDifference(one: Uint8Array, other: Uint8Array): number | null {
  const shortest = Math.min(one.length, other.length);
  for (let at = 0; at < shortest; at += 1) if (one[at] !== other[at]) return at;
  return one.length === other.length ? null : shortest;
}
