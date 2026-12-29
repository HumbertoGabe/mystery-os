import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import {
  addCard,
  addLink,
  boundsOf,
  CARD_SIZE,
  contradictionsOf,
  emptyBoard,
  freeSpot,
  moveCard,
  neighborsOf,
  prune,
  relationsOf,
  removeCard,
  removeLink,
  updateCard,
  updateLink,
  type Board,
  type Card,
} from "./board.ts";

const person = (id: string, x = 0, y = 0): Card => ({
  id,
  x,
  y,
  kind: "person",
  name: id,
  role: "",
  notes: "",
  mark: "none",
});
const evidence = (id: string): Card => ({
  id,
  x: 0,
  y: 0,
  kind: "evidence",
  evidenceId: `e-${id}`,
});
const three = [person("a"), person("b"), evidence("c")].reduce(addCard, emptyBoard);

describe("cards and links", () => {
  it("says who a person is linked to, in the direction it was drawn", () => {
    let board = addLink(three, { id: "1", from: "a", to: "b" });
    board = updateLink(board, "1", { label: "irmão de" });
    expect(relationsOf(board, "a")).toMatchObject([{ other: { id: "b" }, isFrom: true }]);
    expect(relationsOf(board, "b")).toMatchObject([
      { link: { label: "irmão de" }, other: { id: "a" }, isFrom: false },
    ]);
    expect([...neighborsOf(board, "b")]).toEqual(["b", "a"]);
    expect(relationsOf(removeLink(board, "1"), "a")).toEqual([]);
  });

  it("never links a card to itself or to nothing", () => {
    expect(addLink(three, { id: "1", from: "a", to: "a" })).toBe(three);
    expect(addLink(three, { id: "1", from: "a", to: "gone" })).toBe(three);
  });

  it("a card takes its links along, and leaves the timeline", () => {
    const linked: Board = {
      ...addLink(addLink(three, { id: "1", from: "a", to: "b" }), { id: "2", from: "c", to: "b" }),
      events: [{ id: "t", date: "2026-03-01", timeZone: "UTC", text: "x", cardIds: ["a", "b"] }],
    };
    const board = removeCard(linked, "a");
    expect(board.cards.map(({ id }) => id)).toEqual(["b", "c"]);
    expect(board.links.map(({ id }) => id)).toEqual(["2"]);
    expect(board.events[0]?.cardIds).toEqual(["b"]);
  });

  it("changes only the card that was asked", () => {
    const board = updateCard(moveCard(three, "a", 5, 6), "a", { role: "porteiro" });
    expect(board.cards[0]).toMatchObject({ x: 5, y: 6, role: "porteiro", name: "a" });
    expect(board.cards.slice(1)).toEqual(three.cards.slice(1));
  });

  it("any sequence of changes keeps every link between two cards that exist", async () => {
    const ids = fc.constantFrom("a", "b", "c", "d");
    const change = fc.oneof(
      ids.map((id) => (board: Board) => addCard(board, person(id))),
      ids.map((id) => (board: Board) => removeCard(board, id)),
      fc.tuple(ids, ids, fc.uuid()).map(
        ([from, to, id]) =>
          (board: Board) =>
            addLink(board, { id, from, to }),
      ),
    );
    await fc.assert(
      fc.property(fc.array(change, { maxLength: 40 }), (changes) => {
        const board = changes.reduce((now, apply) => apply(now), emptyBoard);
        const cards = new Set(board.cards.map(({ id }) => id));
        expect(cards.size).toBe(board.cards.length);
        for (const { from, to } of board.links) {
          expect(from).not.toBe(to);
          expect(cards.has(from) && cards.has(to)).toBe(true);
        }
      }),
    );
  });
});

describe("contradictions", () => {
  it("are pairs of evidence, whatever the direction", () => {
    let board = [evidence("a"), evidence("b"), person("p")].reduce(addCard, emptyBoard);
    board = addLink(board, { id: "1", from: "b", to: "a" });
    expect(contradictionsOf(board)).toEqual([]);
    board = updateLink(board, "1", { kind: "contradiction" });
    board = addLink(board, { id: "2", from: "p", to: "a" });
    board = updateLink(board, "2", { kind: "contradiction" });
    expect(contradictionsOf(board)).toEqual([["e-b", "e-a"]]);
  });
});

it("forgets the evidence that the player removed", () => {
  let board = addCard(addCard(emptyBoard, evidence("a")), person("p"));
  board = addLink(addCard(board, person("q")), { id: "1", from: "p", to: "q" });
  board = addLink(board, { id: "2", from: "a", to: "q" });
  board = updateLink(board, "1", { evidenceId: "e-a" });
  board = updateCard(board, "p", { photo: { evidenceId: "e-a" } });
  expect(prune(board, new Set(["e-a"]))).toEqual(board);
  const pruned = prune(board, new Set());
  expect(pruned.cards).toEqual([person("p"), person("q")]);
  expect(pruned.links).toMatchObject([{ id: "1" }]);
  expect(JSON.stringify(pruned)).not.toContain("e-a");
});

describe("places", () => {
  it("never puts a new card over another", async () => {
    await fc.assert(
      fc.property(fc.integer({ min: 1, max: 30 }), fc.integer(), fc.integer(), (count, x, y) => {
        const near = { x: x % 100, y: y % 100 };
        let board = emptyBoard;
        for (let index = 0; index < count; index += 1) {
          const spot = freeSpot(board, near);
          for (const card of board.cards) {
            const isApart =
              Math.abs(card.x - spot.x) >= CARD_SIZE.width ||
              Math.abs(card.y - spot.y) >= CARD_SIZE.height;
            expect(isApart).toBe(true);
          }
          board = addCard(board, person(String(index), spot.x, spot.y));
        }
      }),
    );
  });

  it("knows how much room the cards take", () => {
    expect(boundsOf(emptyBoard)).toBeNull();
    const board = [person("a", -4, 2), person("b", 10, 20)].reduce(addCard, emptyBoard);
    expect(boundsOf(board)).toEqual({
      x: -4,
      y: 2,
      width: 14 + CARD_SIZE.width,
      height: 18 + CARD_SIZE.height,
    });
  });
});
