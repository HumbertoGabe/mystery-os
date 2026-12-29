import { useState } from "react";
import {
  isAligned,
  isInPlace,
  newRings,
  RINGS,
  spin,
  STEPS,
  STRANDS,
} from "../../services/minigames/rings.ts";
import { IconButton } from "../../shared/components/controls.tsx";
import { tick, type GameProps } from "./game.ts";

const CORE = 30;
const WIDTH = 32;
const names = ["Disco de dentro", "Disco do meio", "Disco de fora"];

const pointAt = (radius: number, step: number) => {
  const angle = (step / STEPS) * 2 * Math.PI - Math.PI / 2;
  return `${(radius * Math.cos(angle)).toFixed(2)} ${(radius * Math.sin(angle)).toFixed(2)}`;
};

const CURVE_POINTS = 12;

/** Turns little by little around the center, so that lines never cross each other. */
function strandPath(inner: number, outer: number, from: number, to: number): string {
  const points = Array.from({ length: CURVE_POINTS + 1 }, (_, index) => {
    const part = index / CURVE_POINTS;
    // Slow at both ends, where the lines of two discs meet.
    const eased = part * part * (3 - 2 * part);
    return pointAt(inner + (outer - inner) * part, from + (to - from) * eased);
  });
  return `M${points.join("L")}`;
}

export function RingsGame({ isWon, onWin }: GameProps) {
  const [{ turns: first, twists }] = useState(() => newRings(Math.random));
  const [turns, setTurns] = useState(first);

  const move = (ring: number, direction: 1 | -1) => {
    if (isWon) return;
    tick();
    const next = spin(turns, ring, direction);
    setTurns(next);
    if (isAligned(next)) onWin();
  };

  const line = isWon ? "var(--color-success)" : "var(--color-accent)";
  return (
    <div className="flex items-center justify-center gap-4">
      <svg viewBox="-130 -130 260 260" fill="none" aria-hidden="true" className="size-68 shrink-0">
        {Array.from({ length: RINGS }, (_, index) => RINGS - 1 - index).map((ring) => {
          const inner = CORE + ring * WIDTH;
          const outer = inner + WIDTH;
          // Where the lines are when they come from the discs inside.
          const offset = twists.slice(0, ring).reduce((sum, twist) => sum + twist, 0);
          const twist = twists[ring] ?? 0;
          return (
            <g
              key={ring}
              onClick={() => {
                move(ring, 1);
              }}
              style={{ rotate: `${String(((turns[ring] ?? 0) * 360) / STEPS)}deg` }}
              className="turning cursor-pointer hover:brightness-125"
            >
              <circle
                r={outer - 1}
                fill={ring % 2 === 0 ? "var(--color-elevated)" : "var(--color-title)"}
                stroke="var(--color-border)"
                strokeWidth="1.5"
              />
              {STRANDS.map((strand) => (
                <path
                  key={strand}
                  d={strandPath(inner, outer - 1, strand + offset, strand + offset + twist)}
                  stroke={line}
                  strokeWidth="6"
                />
              ))}
            </g>
          );
        })}
        <circle
          r={CORE}
          fill="var(--color-background)"
          stroke="var(--color-border)"
          strokeWidth="1.5"
        />
        {STRANDS.map((strand) => (
          <path
            key={strand}
            d={`M0 0L${pointAt(CORE, strand)}`}
            stroke={line}
            strokeWidth="6"
            strokeLinecap="round"
          />
        ))}
      </svg>
      <ul className="flex flex-col-reverse gap-2">
        {names.map((name, ring) => (
          <li
            key={name}
            className="flex items-center gap-1 rounded-lg border border-border bg-surface py-1 pr-1 pl-3"
          >
            <span className="w-27">
              {name}
              <span className="sr-only">
                {isInPlace(turns[ring] ?? 0) ? ", no lugar" : ", fora do lugar"}
              </span>
            </span>
            <IconButton
              label={`${name}: girar para a esquerda`}
              onClick={() => {
                move(ring, -1);
              }}
            >
              <span aria-hidden="true" className="text-lg leading-none">
                ↺
              </span>
            </IconButton>
            <IconButton
              label={`${name}: girar para a direita`}
              onClick={() => {
                move(ring, 1);
              }}
            >
              <span aria-hidden="true" className="text-lg leading-none">
                ↻
              </span>
            </IconButton>
          </li>
        ))}
      </ul>
    </div>
  );
}
