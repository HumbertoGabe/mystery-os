import { useEffect, useEffectEvent, useLayoutEffect, useRef, useState } from "react";
import { Button, Message } from "../../shared/components/controls.tsx";
import { SpilledCupObject } from "../../shared/components/objects.tsx";
import { errorMessages } from "../../shared/errors.ts";

import { cropImage, turnImage } from "./canvas.ts";
import { visibleRegion } from "./region.ts";

const MIN_ZOOM = 0.1;
const MAX_ZOOM = 16;
const WHEEL_STEP = 1.25;

const plainLight = { brightness: 100, contrast: 100 };

type ImageViewProps = {
  bytes: Uint8Array;
  name: string;
  /** Gets what is on screen, with the light the player chose. */
  onCrop: (image: string) => void;
};

export function ImageView({ bytes, name, onCrop }: ImageViewProps) {
  const ref = useRef<HTMLImageElement>(null);
  const areaRef = useRef<HTMLDivElement>(null);
  /** The part of the image that must stay under a point of the window after the next zoom. */
  const anchor = useRef<{ x: number; y: number; clientX: number; clientY: number }>(undefined);
  const [natural, setNatural] = useState<{ width: number; height: number }>();
  const [hasFailed, setHasFailed] = useState(false);
  /** Null fits the image to the window. */
  const [zoom, setZoom] = useState<number | null>(null);
  const [turns, setTurns] = useState(0);
  const [light, setLight] = useState(plainLight);
  const [showsLight, setShowsLight] = useState(false);
  const filter = `brightness(${String(light.brightness)}%) contrast(${String(light.contrast)}%)`;

  useEffect(() => {
    const image = ref.current;
    if (!image) return;
    // Inside an image element, even an SVG cannot run scripts or load other files.
    const type = name.toLowerCase().endsWith(".svg") ? "image/svg+xml" : "";
    const urls = [URL.createObjectURL(new Blob([bytes.slice()], { type }))];
    const [original = ""] = urls;
    let isGone = false;
    if (turns === 0) image.src = original;
    else {
      turnImage(original, turns)
        .then((turned) => {
          if (isGone) return;
          const url = URL.createObjectURL(turned);
          urls.push(url);
          image.src = url;
        })
        .catch(() => {
          if (!isGone) setHasFailed(true);
        });
    }
    return () => {
      isGone = true;
      urls.forEach((url) => {
        URL.revokeObjectURL(url);
      });
    };
  }, [bytes, name, turns]);

  const crop = () => {
    const image = ref.current;
    const area = areaRef.current;
    if (!image || !area || !natural) return;
    const { left, top } = area.getBoundingClientRect();
    // Without the scroll bars, which are not part of the picture.
    const view = { left, top, width: area.clientWidth, height: area.clientHeight };
    const region = visibleRegion(image.getBoundingClientRect(), view, natural);
    if (region) onCrop(cropImage(image, region, filter));
  };

  const changeZoom = (factor: number, point?: { clientX: number; clientY: number }) => {
    const image = ref.current;
    const area = areaRef.current;
    if (!image || !area || !natural) return;
    const box = image.getBoundingClientRect();
    const view = area.getBoundingClientRect();
    const { clientX, clientY } = point ?? {
      clientX: view.left + view.width / 2,
      clientY: view.top + view.height / 2,
    };
    anchor.current = {
      x: (clientX - box.left) / box.width,
      y: (clientY - box.top) / box.height,
      clientX,
      clientY,
    };
    const shown = zoom ?? box.width / natural.width;
    // A large photo can fit the window below the minimum. The first step must not enlarge it.
    const least = Math.min(MIN_ZOOM, shown);
    setZoom(Math.max(least, Math.min(shown * factor, MAX_ZOOM)));
  };

  useLayoutEffect(() => {
    const point = anchor.current;
    anchor.current = undefined;
    if (!point || !ref.current || !areaRef.current) return;
    const box = ref.current.getBoundingClientRect();
    areaRef.current.scrollBy(
      box.left + point.x * box.width - point.clientX,
      box.top + point.y * box.height - point.clientY,
    );
  }, [zoom]);

  const handleWheel = useEffectEvent((event: WheelEvent) => {
    event.preventDefault();
    if (event.deltaY !== 0) changeZoom(event.deltaY < 0 ? WHEEL_STEP : 1 / WHEEL_STEP, event);
  });
  useEffect(() => {
    // React listens to the wheel passively, which would not let the page keep still.
    const area = areaRef.current;
    const listener = (event: WheelEvent) => {
      handleWheel(event);
    };
    area?.addEventListener("wheel", listener, { passive: false });
    return () => area?.removeEventListener("wheel", listener);
  }, []);

  if (hasFailed) return <Message art={SpilledCupObject}>{errorMessages.imageUnreadable}</Message>;
  return (
    <div className="flex h-full flex-col">
      <div
        ref={areaRef}
        // The row takes the height of the window: a tall image would stretch an automatic one.
        className={`grid min-h-0 flex-1 grid-cols-[minmax(0,1fr)] grid-rows-[minmax(0,1fr)] overflow-auto bg-[#1a2928] p-4 ${zoom === null ? "" : "cursor-grab active:cursor-grabbing"}`}
        onPointerDown={(event) => {
          // Outside the image there may be a scrollbar, which needs the pointer.
          if (event.button === 0 && event.target === ref.current) {
            event.currentTarget.setPointerCapture(event.pointerId);
          }
        }}
        onPointerMove={(event) => {
          if (event.currentTarget.hasPointerCapture(event.pointerId)) {
            event.currentTarget.scrollBy(-event.movementX, -event.movementY);
          }
        }}
      >
        <img
          ref={ref}
          alt={name}
          draggable={false}
          onLoad={(event) => {
            const { naturalWidth, naturalHeight } = event.currentTarget;
            setNatural({ width: naturalWidth, height: naturalHeight });
          }}
          onError={() => {
            setHasFailed(true);
          }}
          style={{ filter, ...(zoom !== null && natural && { width: natural.width * zoom }) }}
          className={`m-auto shadow-xl shadow-black/60 ${zoom === null ? "max-h-full max-w-full" : "max-w-none"}`}
        />
      </div>
      {showsLight && (
        <div
          role="group"
          aria-label="Luz"
          className="flex flex-wrap items-center gap-4 border-t border-border px-3 py-2 text-xs"
        >
          {(["brightness", "contrast"] as const).map((kind) => (
            <label key={kind} className="flex items-center gap-2 text-text-secondary">
              {kind === "brightness" ? "Brilho" : "Contraste"}
              <input
                type="range"
                min={20}
                max={400}
                step={10}
                value={light[kind]}
                onChange={(event) => {
                  setLight({ ...light, [kind]: Number(event.target.value) });
                }}
                className="w-32 accent-accent"
              />
              <span className="w-10 text-text-primary tabular-nums">{light[kind]}%</span>
            </label>
          ))}
          <Button
            onClick={() => {
              setLight(plainLight);
            }}
          >
            Luz original
          </Button>
        </div>
      )}
      <footer className="flex flex-wrap items-center gap-2 border-t border-border p-2 text-xs">
        <Button
          aria-label="Diminuir zoom"
          onClick={() => {
            changeZoom(1 / 1.5);
          }}
        >
          −
        </Button>
        <Button
          aria-label="Aumentar zoom"
          onClick={() => {
            changeZoom(1.5);
          }}
        >
          +
        </Button>
        <Button
          onClick={() => {
            setZoom(1);
          }}
        >
          100%
        </Button>
        <Button
          onClick={() => {
            setZoom(null);
          }}
        >
          Ajustar
        </Button>
        <Button
          onClick={() => {
            setZoom(null);
            setTurns((turns + 1) % 4);
          }}
        >
          Girar
        </Button>
        <Button
          aria-pressed={showsLight}
          onClick={() => {
            setShowsLight(!showsLight);
          }}
        >
          Luz
        </Button>
        <Button title="Salva na evidência o que está na tela" onClick={crop}>
          Salvar recorte
        </Button>
        {natural && (
          <span className="ml-auto pr-2 text-text-secondary tabular-nums">
            {natural.width} × {natural.height}
          </span>
        )}
      </footer>
    </div>
  );
}
