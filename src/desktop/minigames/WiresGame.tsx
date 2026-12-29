import { useState } from "react";
import {
  COLUMNS,
  isLinked,
  newWires,
  poweredBy,
  sidesOf,
  turn,
} from "../../services/minigames/wires.ts";
import { FolderObject, PackageObject } from "../../shared/components/objects.tsx";
import { tick, type GameProps } from "./game.ts";

/** From the middle of the piece to each side, in the order of the bits: up, right, down, left. */
const arms = ["M50 50V0", "M50 50H100", "M50 50V100", "M50 50H0"];

export function WiresGame({ isWon, onWin }: GameProps) {
  const [{ board: first }] = useState(() => newWires(Math.random));
  const [board, setBoard] = useState(first);
  /** Only grows, so that each piece always turns the same way. */
  const [turns, setTurns] = useState<number[]>(() => first.pieces.map(() => 0));
  const powered = poweredBy(board);

  const press = (index: number) => {
    if (isWon) return;
    tick();
    const next = turn(board, index);
    setBoard(next);
    setTurns(turns.map((count, at) => (at === index ? count + 1 : count)));
    if (isLinked(next)) onWin();
  };

  const end = (row: number, isLit: boolean, side: "left" | "right") => (
    <div data-row={row} className="relative w-14 shrink-0">
      <div
        className="absolute flex h-1/4 w-full items-center"
        style={{ top: `${String(row * 25)}%` }}
      >
        {side === "left" ? <PackageObject className="size-11" /> : null}
        <span
          className={`h-1.5 flex-1 ${isLit ? "bg-accent shadow-[0_0_0.5rem] shadow-accent" : "bg-border"}`}
        />
        {side === "right" ? <FolderObject className="size-11" /> : null}
      </div>
    </div>
  );

  return (
    <div className="mx-auto flex w-fit">
      {end(board.startRow, true, "left")}
      <div
        role="group"
        aria-label="Peças do cabo"
        className="grid overflow-hidden rounded-lg border border-border"
        style={{ gridTemplateColumns: `repeat(${String(COLUMNS)}, 4.25rem)` }}
      >
        {first.pieces.map((drawn, index) => {
          const sides = board.pieces[index] ?? 0;
          const isLit = powered.has(index);
          const row = Math.floor(index / COLUMNS) + 1;
          return (
            <button
              key={index}
              type="button"
              data-sides={sides}
              aria-label={`Linha ${String(row)}, coluna ${String((index % COLUMNS) + 1)}: ${sidesOf(sides).join(" e ")}${isLit ? ", com luz" : ""}`}
              onClick={() => {
                press(index);
              }}
              className="size-17 border border-border/40 bg-surface hover:bg-elevated focus-visible:z-10"
            >
              <svg
                viewBox="0 0 100 100"
                aria-hidden="true"
                style={{ rotate: `${String((turns[index] ?? 0) * 90)}deg` }}
                className={`turning size-full ${isLit ? "text-accent drop-shadow-[0_0_0.3rem_var(--color-accent)]" : "text-text-secondary/55"}`}
              >
                {arms.map(
                  (path, bit) =>
                    (drawn & (1 << bit)) !== 0 && (
                      <path
                        key={path}
                        d={path}
                        stroke="currentColor"
                        strokeWidth={isLit ? 14 : 11}
                      />
                    ),
                )}
                <circle cx="50" cy="50" r={isLit ? 11 : 9} fill="currentColor" />
              </svg>
            </button>
          );
        })}
      </div>
      {end(board.endRow, isLinked(board), "right")}
    </div>
  );
}
