import { useLayoutEffect, useRef, useState } from "react";
import { wantsMotion } from "../../desktop/leave.ts";
import type { Board, Card } from "../../services/board/board.ts";

const DURATION_MS = 380;
/** In rem. Shorter ways, such as one step of the keyboard, need no animation. */
const LEAST_WAY = 1.5;

type Places = ReadonlyMap<string, { x: number; y: number }>;

const placesOf = (cards: Card[]): Places => new Map(cards.map(({ id, x, y }) => [id, { x, y }]));
const slowDown = (part: number) => 1 - (1 - part) ** 3;

/**
 * The board on its way when many cards change place at once, so that threads and labels travel with
 * them. `skipNext` is for a card that the hand has already taken there.
 */
export function useGliding(board: Board): { shown: Board; skipNext: () => void } {
  const [between, setBetween] = useState<Places | null>(null);
  const last = useRef<Places>(new Map());
  const isSkipping = useRef(false);

  useLayoutEffect(() => {
    const from = last.current;
    const skips = isSkipping.current;
    last.current = placesOf(board.cards);
    isSkipping.current = false;
    const isFar = board.cards.some(({ id, x, y }) => {
      const start = from.get(id);
      return start && Math.hypot(x - start.x, y - start.y) > LEAST_WAY;
    });
    if (!isFar || skips || !wantsMotion()) return;

    const startedAt = performance.now();
    let frame = 0;
    const step = () => {
      const part = Math.min((performance.now() - startedAt) / DURATION_MS, 1);
      if (part === 1) {
        setBetween(null);
        return;
      }
      setBetween(
        new Map(
          board.cards.map(({ id, x, y }) => {
            const start = from.get(id) ?? { x, y };
            const done = slowDown(part);
            return [id, { x: start.x + (x - start.x) * done, y: start.y + (y - start.y) * done }];
          }),
        ),
      );
      frame = requestAnimationFrame(step);
    };
    // Before the first paint, which would show the end of the way.
    step();
    return () => {
      cancelAnimationFrame(frame);
      setBetween(null);
    };
  }, [board.cards]);

  return {
    shown: between
      ? { ...board, cards: board.cards.map((card) => ({ ...card, ...between.get(card.id) })) }
      : board,
    skipNext: () => {
      isSkipping.current = true;
    },
  };
}
