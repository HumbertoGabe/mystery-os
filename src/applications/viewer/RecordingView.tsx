import { useEffect, useEffectEvent, useState } from "react";
import {
  correctTime,
  secondsBetween,
  showTime,
  type Recording,
} from "../../services/forensics/recording.ts";
import { Button, IconButton, inputStyle } from "../../shared/components/controls.tsx";
import { BackIcon, ForwardIcon } from "../../shared/components/icons.tsx";
import { ImageView } from "./ImageView.tsx";

const FRAME_MS = 900;
const speeds = [1, 2, 4, 8];

type RecordingViewProps = {
  recording: Recording;
  /** How many minutes the clock of the camera is wrong, as the player wrote it. */
  minutes: string;
  onMinutes: (minutes: string) => void;
  onCrop: (image: string, note: string) => void;
};

function showGap(seconds: number): string {
  if (seconds < 120) return `${String(seconds)} s`;
  return `${String(Math.floor(seconds / 60))} min ${String(seconds % 60)} s`;
}

export function RecordingView({ recording, minutes, onMinutes, onCrop }: RecordingViewProps) {
  const { camera, frames } = recording;
  const [position, setPosition] = useState(0);
  const [speed, setSpeed] = useState<number | null>(null);
  const last = frames.length - 1;
  const frame = frames[position] ?? frames[0];
  const isPlaying = speed !== null;

  const advance = useEffectEvent(() => {
    if (position >= last) setSpeed(null);
    else setPosition(position + 1);
  });
  useEffect(() => {
    if (speed === null) return;
    const timer = setInterval(() => {
      advance();
    }, FRAME_MS / speed);
    return () => {
      clearInterval(timer);
    };
  }, [speed]);

  if (!frame) return null;
  const go = (next: number) => {
    setSpeed(null);
    setPosition(Math.max(0, Math.min(next, last)));
  };
  const offset = Number(minutes.replace(",", "."));
  const seconds = Number.isFinite(offset) ? Math.round(offset * 60) : 0;
  const corrected = seconds === 0 ? null : showTime(correctTime(frame.at, seconds));
  const previous = frames[position - 1];
  const place = `quadro ${String(position + 1)} de ${String(frames.length)}`;
  return (
    <div className="flex h-full flex-col">
      <header className="flex flex-wrap items-center gap-x-5 gap-y-1 border-b border-border px-3 py-2 text-sm">
        <h3 className="font-serif text-base font-bold wrap-anywhere">{camera}</h3>
        <p className="font-mono tabular-nums select-text">{showTime(frame.at)}</p>
        {corrected !== null && (
          <p className="text-text-secondary">
            Hora corrigida: <span className="font-mono tabular-nums select-text">{corrected}</span>
          </p>
        )}
        <label className="ml-auto flex items-center gap-2 text-xs text-text-secondary">
          Corrigir o relógio em
          <input
            inputMode="decimal"
            placeholder="0"
            value={minutes}
            onChange={({ target }) => {
              onMinutes(target.value);
            }}
            className={`${inputStyle} w-16`}
          />
          min
        </label>
      </header>
      <div className="min-h-0 flex-1">
        <ImageView
          bytes={frame.bytes}
          name={frame.file}
          onCrop={(image) => {
            onCrop(
              image,
              `${showTime(frame.at)}${corrected === null ? "" : `, corrigido ${corrected}`}`,
            );
          }}
        />
      </div>
      <div
        role="group"
        aria-label="Gravação"
        className="flex flex-wrap items-center gap-2 border-t border-border p-2 text-xs"
      >
        <IconButton
          label="Quadro anterior"
          disabled={position === 0}
          onClick={() => {
            go(position - 1);
          }}
        >
          <BackIcon />
        </IconButton>
        <Button
          onClick={() => {
            if (isPlaying) {
              setSpeed(null);
              return;
            }
            if (position === last) setPosition(0);
            setSpeed(1);
          }}
        >
          {isPlaying ? "Pausar" : "Reproduzir"}
        </Button>
        <IconButton
          label="Próximo quadro"
          disabled={position === last}
          onClick={() => {
            go(position + 1);
          }}
        >
          <ForwardIcon />
        </IconButton>
        {isPlaying && (
          <Button
            aria-label="Velocidade"
            onClick={() => {
              setSpeed(speeds[(speeds.indexOf(speed) + 1) % speeds.length] ?? 1);
            }}
          >
            {speed}×
          </Button>
        )}
        <input
          type="range"
          aria-label="Quadro"
          aria-valuetext={`${place}, ${showTime(frame.at)}`}
          min={0}
          max={last}
          value={position}
          onChange={({ target }) => {
            go(Number(target.value));
          }}
          className="min-w-32 flex-1 accent-accent"
        />
        <span className="text-text-secondary tabular-nums">
          {place}
          {previous && `, ${showGap(secondsBetween(previous.at, frame.at))} depois`}
        </span>
      </div>
    </div>
  );
}
