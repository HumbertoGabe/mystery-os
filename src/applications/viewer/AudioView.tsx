import { useEffect, useMemo, useRef, useState } from "react";
import { listenToEvidence } from "../../desktop/sound/mixer.ts";
import { peaks, spectrogram, toWav, type Spectrogram } from "../../services/forensics/spectrum.ts";
import { Button, Message } from "../../shared/components/controls.tsx";
import { SpilledCupObject } from "../../shared/components/objects.tsx";
import { errorMessages } from "../../shared/errors.ts";

const COLUMNS = 1100;
const BARS = 220;
const DEFAULT_RATE = 44_100;
const speeds = [0.5, 0.75, 1, 1.5];

type Sound = { samples: Float32Array; rate: number };

/** At its own rate, so that the drawing has no empty part above the sound. */
async function decode(bytes: Uint8Array): Promise<Sound> {
  const isWav = bytes.length > 28 && String.fromCharCode(...bytes.subarray(0, 4)) === "RIFF";
  const stated = isWav ? new DataView(bytes.slice().buffer).getUint32(24, true) : DEFAULT_RATE;
  const rate = stated >= 8000 && stated <= 96_000 ? stated : DEFAULT_RATE;
  const buffer = await new OfflineAudioContext(1, 1, rate).decodeAudioData(bytes.slice().buffer);
  const samples = new Float32Array(buffer.length);
  for (let channel = 0; channel < buffer.numberOfChannels; channel += 1) {
    buffer.getChannelData(channel).forEach((sample, index) => {
      samples[index] = (samples[index] ?? 0) + sample / buffer.numberOfChannels;
    });
  }
  return { samples, rate };
}

const stops = [
  [22, 36, 38],
  [47, 93, 84],
  [224, 169, 79],
  [255, 244, 214],
];

function colorOf(value: number): number[] {
  // The weakest sounds are only noise in the drawing.
  const place = Math.max(0, (value - 0.25) / 0.75) * (stops.length - 1);
  const index = Math.min(Math.floor(place), stops.length - 2);
  const [low = [], high = []] = [stops[index], stops[index + 1]];
  return low.map((part, at) => part + ((high[at] ?? 0) - part) * (place - index));
}

function draw(canvas: HTMLCanvasElement, { columns, rows, values }: Spectrogram, share: number) {
  const shown = Math.round(rows * share);
  canvas.width = columns;
  canvas.height = shown;
  const context = canvas.getContext("2d");
  if (!context) return;
  const image = context.createImageData(columns, shown);
  for (let column = 0; column < columns; column += 1) {
    for (let row = 0; row < shown; row += 1) {
      const at = ((shown - 1 - row) * columns + column) * 4;
      const [red = 0, green = 0, blue = 0] = colorOf(values[column * rows + row] ?? 0);
      image.data.set([red, green, blue, 255], at);
    }
  }
  context.putImageData(image, 0, 0);
}

const clock = (seconds: number) => {
  const whole = Math.floor(seconds);
  const tenths = Math.floor((seconds - whole) * 10);
  return `${String(Math.floor(whole / 60))}:${String(whole % 60).padStart(2, "0")},${String(tenths)}`;
};
const kilohertz = (hertz: number) =>
  `${(hertz / 1000).toLocaleString("pt-BR", { maximumFractionDigits: 1 })} kHz`;

type PlayerProps = {
  sound: Sound;
  transcript: string | null;
  onCrop: (image: string, note: string) => void;
};

function Player({ sound, transcript, onCrop }: PlayerProps) {
  const audioRef = useRef<HTMLAudioElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [isPlaying, setIsPlaying] = useState(false);
  const [time, setTime] = useState(0);
  const [speed, setSpeed] = useState(1);
  const [isReversed, setIsReversed] = useState(false);
  const [share, setShare] = useState(1);
  const [showsText, setShowsText] = useState(false);
  const { rate } = sound;
  const samples = useMemo(
    () => (isReversed ? sound.samples.slice().reverse() : sound.samples),
    [sound, isReversed],
  );
  const picture = useMemo(() => spectrogram(samples, COLUMNS), [samples]);
  const wave = useMemo(() => peaks(samples, BARS), [samples]);
  const duration = samples.length / rate;
  const highest = (rate / 2) * share;

  useEffect(() => {
    const audio = audioRef.current;
    if (!audio) return;
    const url = URL.createObjectURL(
      new Blob([toWav(samples, rate).slice()], { type: "audio/wav" }),
    );
    audio.src = url;
    return () => {
      audio.pause();
      URL.revokeObjectURL(url);
    };
  }, [samples, rate]);

  useEffect(() => {
    if (canvasRef.current) draw(canvasRef.current, picture, share);
  }, [picture, share]);

  useEffect(() => {
    if (audioRef.current) audioRef.current.playbackRate = speed;
  }, [speed, samples]);

  useEffect(() => (isPlaying ? listenToEvidence() : undefined), [isPlaying]);

  useEffect(() => {
    if (!isPlaying) return;
    let request = 0;
    const follow = () => {
      setTime(audioRef.current?.currentTime ?? 0);
      request = requestAnimationFrame(follow);
    };
    request = requestAnimationFrame(follow);
    return () => {
      cancelAnimationFrame(request);
    };
  }, [isPlaying]);

  const seek = (next: number) => {
    if (audioRef.current) audioRef.current.currentTime = next;
    setTime(next);
  };
  const progress = duration === 0 ? 0 : Math.min(1, time / duration);
  return (
    <div className="flex h-full flex-col">
      <audio
        ref={audioRef}
        onPlay={() => {
          setIsPlaying(true);
        }}
        onPause={() => {
          setIsPlaying(false);
        }}
        onEnded={() => {
          setIsPlaying(false);
        }}
      />
      <div className="relative flex min-h-0 flex-1 flex-col bg-[#162426]">
        <div
          className="relative min-h-0 flex-1 cursor-pointer"
          onClick={({ clientX, currentTarget }) => {
            const { left, width } = currentTarget.getBoundingClientRect();
            seek(((clientX - left) / width) * duration);
          }}
        >
          <canvas
            ref={canvasRef}
            role="img"
            aria-label="Espectrograma: frequências do som ao longo do tempo"
            className="absolute inset-0 size-full"
          />
          {[1, 0.75, 0.5, 0.25].map((height) => (
            <span
              key={height}
              className="pointer-events-none absolute left-0 border-t border-white/25 pr-1 pl-1.5 text-[0.6875rem] text-white/80 tabular-nums"
              style={{ top: `${String((1 - height) * 100)}%` }}
            >
              {kilohertz(highest * height)}
            </span>
          ))}
        </div>
        <svg
          viewBox={`0 0 ${String(BARS)} 40`}
          preserveAspectRatio="none"
          aria-hidden="true"
          className="h-14 w-full shrink-0 border-t border-white/15"
        >
          {wave.map((height, index) => (
            <rect
              key={index}
              x={index + 0.15}
              y={20 - height * 19}
              width={0.7}
              height={Math.max(0.6, height * 38)}
              fill={index / BARS < progress ? "#e0a94f" : "#7fa58f"}
            />
          ))}
        </svg>
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-y-0 w-0.5 bg-white/90"
          style={{ left: `${String(progress * 100)}%` }}
        />
      </div>
      {showsText && transcript !== null && (
        <section
          aria-label="Transcrição"
          className="max-h-44 overflow-auto border-t border-border px-4 py-3 text-sm leading-6 whitespace-pre-wrap select-text"
        >
          {transcript}
        </section>
      )}
      <footer className="flex flex-wrap items-center gap-2 border-t border-border p-2 text-xs">
        <Button
          onClick={() => {
            const audio = audioRef.current;
            if (!audio) return;
            if (isPlaying) audio.pause();
            else {
              // Refused only without a sound device. Everything else in the window still works.
              audio.play().catch(() => {
                setIsPlaying(false);
              });
            }
          }}
        >
          {isPlaying ? "Pausar" : "Tocar"}
        </Button>
        <input
          type="range"
          aria-label="Posição"
          aria-valuetext={clock(time)}
          min={0}
          max={duration}
          step={0.05}
          value={Math.min(time, duration)}
          onChange={({ target }) => {
            seek(Number(target.value));
          }}
          className="min-w-24 flex-1 accent-accent"
        />
        <span className="text-text-secondary tabular-nums">
          {clock(time)} / {clock(duration)}
        </span>
        <Button
          aria-label="Velocidade"
          onClick={() => {
            setSpeed(speeds[(speeds.indexOf(speed) + 1) % speeds.length] ?? 1);
          }}
        >
          {speed.toLocaleString("pt-BR")}×
        </Button>
        <Button
          aria-pressed={isReversed}
          onClick={() => {
            setIsReversed(!isReversed);
            setTime(0);
          }}
        >
          Ao contrário
        </Button>
        <Button
          title="Mostra só as frequências mais baixas, mais de perto"
          onClick={() => {
            setShare(share <= 0.25 ? 1 : share / 2);
          }}
        >
          Até {kilohertz(highest)}
        </Button>
        {transcript !== null && (
          <Button
            aria-pressed={showsText}
            onClick={() => {
              setShowsText(!showsText);
            }}
          >
            Transcrição
          </Button>
        )}
        <Button
          title="Salva na evidência o desenho das frequências"
          onClick={() => {
            const image = canvasRef.current?.toDataURL("image/jpeg", 0.9);
            if (image) onCrop(image, `espectrograma${isReversed ? ", ao contrário" : ""}`);
          }}
        >
          Salvar recorte
        </Button>
      </footer>
    </div>
  );
}

type AudioViewProps = {
  bytes: Uint8Array;
  transcript: string | null;
  onCrop: (image: string, note: string) => void;
};

export function AudioView({ bytes, transcript, onCrop }: AudioViewProps) {
  // The bytes are read again whenever something in the case changes, and stay the same.
  const [content] = useState(bytes);
  const [sound, setSound] = useState<Sound | "failed">();
  useEffect(() => {
    let isCurrent = true;
    decode(content)
      .catch(() => "failed" as const)
      .then((decoded) => {
        if (isCurrent) setSound(decoded);
      })
      .catch(() => undefined);
    return () => {
      isCurrent = false;
    };
  }, [content]);
  if (sound === undefined) return null;
  if (sound === "failed") {
    return <Message art={SpilledCupObject}>{errorMessages.audioUnreadable}</Message>;
  }
  return <Player {...{ sound, transcript, onCrop }} />;
}
