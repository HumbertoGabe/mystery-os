import { useState } from "react";
import {
  heightAt,
  isTuned,
  LIMITS,
  newWave,
  signal,
  type Wave,
} from "../../services/minigames/wave.ts";
import { tick, type GameProps } from "./game.ts";

const WIDTH = 480;
const HEIGHT = 180;
const BARS = 10;

function pathOf(wave: Wave): string {
  const points: string[] = [];
  for (let x = 0; x <= WIDTH; x += 3) {
    const y = HEIGHT / 2 - heightAt(wave, x / WIDTH) * (HEIGHT / 2 - 14);
    points.push(`${String(x)} ${y.toFixed(1)}`);
  }
  return `M${points.join("L")}`;
}

const controls: { name: keyof Wave; label: string }[] = [
  { name: "waves", label: "Ondas" },
  { name: "height", label: "Altura" },
  { name: "shift", label: "Posição" },
];

export function WavesGame({ isWon, onWin }: GameProps) {
  const [{ target, start }] = useState(() => newWave(Math.random));
  const [wave, setWave] = useState(start);
  const strength = isWon ? 100 : signal(target, wave);

  return (
    <div className="flex flex-col gap-4">
      <svg
        viewBox={`0 0 ${String(WIDTH)} ${String(HEIGHT)}`}
        fill="none"
        aria-hidden="true"
        className="w-full rounded-lg border border-border bg-surface"
      >
        <path
          d={`M0 ${String(HEIGHT / 2)}H${String(WIDTH)}M120 0V${String(HEIGHT)}M240 0V${String(HEIGHT)}M360 0V${String(HEIGHT)}`}
          stroke="var(--color-border)"
          strokeOpacity="0.5"
        />
        <path
          d={pathOf(target)}
          stroke="var(--color-text-secondary)"
          strokeWidth="3"
          strokeDasharray="7 7"
        />
        <path
          d={pathOf(isWon ? target : wave)}
          stroke={isWon ? "var(--color-success)" : "var(--color-accent)"}
          strokeWidth="4"
          strokeLinejoin="round"
          className="drop-shadow-[0_0_0.3rem_var(--color-accent)]"
        />
      </svg>
      <div className="flex items-center gap-3">
        <span className="w-16 text-text-secondary">Sinal</span>
        <span aria-hidden="true" className="flex flex-1 gap-1">
          {Array.from({ length: BARS }, (_, bar) => (
            <span
              key={bar}
              className={`h-3 flex-1 rounded-sm ${bar < Math.floor(strength / BARS) ? "bg-success" : "bg-elevated"}`}
            />
          ))}
        </span>
        <span data-signal className="w-11 text-right tabular-nums">
          {strength}%
        </span>
      </div>
      {controls.map(({ name, label }, index) => (
        <label key={name} className="flex items-center gap-3">
          <span className="w-16 text-text-secondary">{label}</span>
          <input
            type="range"
            autoFocus={index === 0}
            min={LIMITS[name].min}
            max={LIMITS[name].max}
            value={wave[name]}
            disabled={isWon}
            onChange={(event) => {
              tick();
              const next = { ...wave, [name]: Number(event.target.value) };
              setWave(next);
              if (isTuned(target, next)) onWin();
            }}
            className="h-6 flex-1 cursor-pointer accent-accent"
          />
        </label>
      ))}
    </div>
  );
}
