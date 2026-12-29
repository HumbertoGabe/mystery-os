import { useEffect, useRef, useState } from "react";
import { angleAt, newLock, PINS, press, type Lock } from "../../services/minigames/lock.ts";
import { Button } from "../../shared/components/controls.tsx";
import { LockIcon, OpenLockIcon } from "../../shared/components/icons.tsx";
import { miss, tick, type GameProps } from "./game.ts";

const CENTER = 100;
const RADIUS = 78;

const pointAt = (degrees: number) => {
  const angle = ((degrees - 90) * Math.PI) / 180;
  const x = CENTER + RADIUS * Math.cos(angle);
  const y = CENTER + RADIUS * Math.sin(angle);
  return `${x.toFixed(2)} ${y.toFixed(2)}`;
};

const zonePath = ({ zoneStart, zoneSize }: Lock) =>
  `M${pointAt(zoneStart)}A${String(RADIUS)} ${String(RADIUS)} 0 0 1 ${pointAt(zoneStart + zoneSize)}`;

export function LockGame({ isWon, onWin }: GameProps) {
  const [lock, setLock] = useState(() => newLock(Math.random, performance.now()));
  const needle = useRef<SVGGElement>(null);

  useEffect(() => {
    if (isWon) return;
    let frame = 0;
    const draw = (now: number) => {
      // A frame may carry a time from just before the press.
      const angle = angleAt(lock, Math.max(now, lock.startedAt));
      needle.current?.setAttribute("transform", `rotate(${angle.toFixed(1)} 100 100)`);
      frame = requestAnimationFrame(draw);
    };
    frame = requestAnimationFrame(draw);
    return () => {
      cancelAnimationFrame(frame);
    };
  }, [lock, isWon]);

  const hit = () => {
    if (isWon) return;
    const next = press(lock, performance.now(), Math.random);
    setLock(next);
    if (next.misses > lock.misses) miss();
    else tick();
    if (next.open === PINS) onWin();
  };

  const Icon = isWon ? OpenLockIcon : LockIcon;
  return (
    <div className="flex flex-col items-center gap-3">
      <div
        onPointerDown={hit}
        className="relative grid size-64 cursor-pointer place-content-center justify-items-center gap-2"
      >
        <svg
          viewBox="0 0 200 200"
          fill="none"
          aria-hidden="true"
          // A new key restarts the shake.
          key={lock.misses}
          className={`absolute inset-0 ${lock.misses > 0 ? "shake" : ""}`}
        >
          <circle cx="100" cy="100" r={RADIUS} stroke="var(--color-elevated)" strokeWidth="18" />
          <circle
            cx="100"
            cy="100"
            r="92"
            stroke="var(--color-border)"
            strokeDasharray="1.5 8.13"
            strokeWidth="5"
          />
          {!isWon && (
            <path data-zone d={zonePath(lock)} stroke="var(--color-accent)" strokeWidth="18" />
          )}
          <g ref={needle}>
            <path
              d="M100 38V8"
              stroke="var(--color-text-primary)"
              strokeWidth="5"
              strokeLinecap="round"
            />
          </g>
        </svg>
        <Icon className={`size-14 ${isWon ? "text-success" : "text-accent"}`} />
        <p
          aria-label={`${String(lock.open)} de ${String(PINS)} pinos abertos`}
          className="flex gap-1.5"
        >
          {Array.from({ length: PINS }, (_, pin) => (
            <span
              key={pin}
              className={`size-3.5 rounded-full border-2 ${pin < lock.open ? "border-success bg-success" : "border-border"}`}
            />
          ))}
        </p>
      </div>
      <Button
        tone="primary"
        autoFocus
        className="w-40"
        // The mouse counts when it goes down, and the keyboard when the key does.
        onPointerDown={hit}
        onKeyDown={(event) => {
          if (event.key !== " " && event.key !== "Enter") return;
          event.preventDefault();
          if (!event.repeat) hit();
        }}
      >
        Travar (Espaço)
      </Button>
    </div>
  );
}
