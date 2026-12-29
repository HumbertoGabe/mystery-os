import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import {
  addCard,
  addLink,
  boundsOf,
  CARD_SIZE,
  emptyBoard,
  type Board,
  type Card,
} from "./board.ts";
import { arrange, drawLinks, fitView, sizeOf, zoomAt } from "./geometry.ts";

const note = (id: string, x = 0, y = 0): Card => ({ id, x, y, kind: "note", text: "" });
const boardOf = (cards: Card[], pairs: [string, string][]): Board =>
  pairs.reduce(
    (board, [from, to], index) => addLink(board, { id: String(index), from, to }),
    cards.reduce(addCard, emptyBoard),
  );

describe("links", () => {
  it("are drawn between the edges of the cards, with the label in the middle", () => {
    const { width, height } = sizeOf(note("a"));
    const [line] = drawLinks(boardOf([note("a"), note("b", 30)], [["a", "b"]]));
    expect(line?.start).toEqual({ x: width, y: height / 2 });
    expect(line?.end).toEqual({ x: 30, y: height / 2 });
    expect(line?.middle.x).toBeCloseTo((width + 30) / 2);
  });

  it("do not hide each other when the same cards have more than one", () => {
    const lines = drawLinks(
      boardOf(
        [note("a"), note("b", 30, 4)],
        [
          ["a", "b"],
          ["b", "a"],
          ["a", "b"],
        ],
      ),
    );
    for (const [index, one] of lines.entries()) {
      for (const other of lines.slice(index + 1)) {
        const { x, y } = one.middle;
        expect(Math.hypot(x - other.middle.x, y - other.middle.y)).toBeGreaterThan(1.5);
      }
    }
  });

  it("go around a card that is in the way", () => {
    const [line] = drawLinks(boardOf([note("a"), note("c", 18), note("b", 36)], [["a", "b"]]));
    const { width, height } = sizeOf(note("c"));
    const { x = 0, y = 0 } = line?.middle ?? {};
    expect(x > 18 && x < 18 + width && y > 0 && y < height).toBe(false);
  });

  it("have a place even when the cards are one over the other", async () => {
    const place = fc.integer({ min: -40, max: 40 });
    await fc.assert(
      fc.property(place, place, (x, y) => {
        const [line] = drawLinks(boardOf([note("a"), note("b", x, y)], [["a", "b"]]));
        for (const { x: left, y: top } of line ? [line.start, line.middle, line.end] : []) {
          expect(Number.isFinite(left) && Number.isFinite(top)).toBe(true);
        }
      }),
    );
  });
});

describe("arrange", () => {
  it("puts every card in its own place, and keeps the links", async () => {
    const cards = fc.integer({ min: 0, max: 20 });
    await fc.assert(
      fc.property(cards, fc.array(fc.tuple(cards, cards), { maxLength: 30 }), (count, pairs) => {
        const board = boardOf(
          Array.from({ length: count }, (_, index) => note(String(index))),
          pairs.map(([a, b]) => [String(a), String(b)]),
        );
        const { cards: placed, links } = arrange(board);
        expect(links).toEqual(board.links);
        expect(placed.map(({ id }) => id)).toEqual(board.cards.map(({ id }) => id));
        for (const [index, one] of placed.entries()) {
          for (const other of placed.slice(index + 1)) {
            const isApart =
              Math.abs(one.x - other.x) >= CARD_SIZE.width ||
              Math.abs(one.y - other.y) >= CARD_SIZE.height;
            expect(isApart).toBe(true);
          }
        }
      }),
    );
  });

  it("puts linked cards side by side", () => {
    const board = arrange(
      boardOf(
        ["a", "b", "c", "d", "e"].map((id) => note(id)),
        [["a", "e"]],
      ),
    );
    const at = (id: string) => board.cards.find((card) => card.id === id) ?? { x: 99, y: 99 };
    expect(Math.abs(at("a").x - at("e").x)).toBeLessThanOrEqual(CARD_SIZE.width);
    expect(Math.abs(at("a").y - at("e").y)).toBeLessThanOrEqual(CARD_SIZE.height);
  });
});

describe("view", () => {
  it("shows the whole board, and never enlarges it", () => {
    const bounds = boundsOf(boardOf([note("a", -50, -20), note("b", 50, 60)], []));
    const view = fitView(bounds, { width: 800, height: 600 }, 16);
    for (const [x, y] of [
      [-50, -20],
      [50 + 11, 60 + 9],
    ] as const) {
      const left = view.x + x * 16 * view.zoom;
      const top = view.y + y * 16 * view.zoom;
      expect(left).toBeGreaterThanOrEqual(0);
      expect(left).toBeLessThanOrEqual(800);
      expect(top).toBeGreaterThanOrEqual(0);
      expect(top).toBeLessThanOrEqual(600);
    }
    expect(fitView(null, { width: 800, height: 600 }, 16).zoom).toBe(1);
  });

  it("keeps what is under the pointer while the zoom changes", () => {
    const view = { x: 12, y: -30, zoom: 1 };
    const next = zoomAt(view, 1.25, { x: 200, y: 100 });
    expect((200 - next.x) / next.zoom).toBeCloseTo(200 - 12);
    expect((100 - next.y) / next.zoom).toBeCloseTo(100 + 30);
    expect(zoomAt(view, 1000, { x: 0, y: 0 }).zoom).toBe(2);
  });
});
