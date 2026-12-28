import { useEffect, useEffectEvent, useLayoutEffect, useRef, useState } from "react";
import { Button, Message } from "../../shared/components/controls.tsx";
import { errorMessages } from "../../shared/errors.ts";

const MIN_ZOOM = 0.1;
const MAX_ZOOM = 16;
const WHEEL_STEP = 1.25;

type ImageViewProps = { bytes: Uint8Array; name: string };

export function ImageView({ bytes, name }: ImageViewProps) {
  const ref = useRef<HTMLImageElement>(null);
  const areaRef = useRef<HTMLDivElement>(null);
  /** The part of the image that must stay under a point of the window after the next zoom. */
  const anchor = useRef<{ x: number; y: number; clientX: number; clientY: number }>(undefined);
  const [natural, setNatural] = useState<{ width: number; height: number }>();
  const [hasFailed, setHasFailed] = useState(false);
  /** Null fits the image to the window. */
  const [zoom, setZoom] = useState<number | null>(null);

  useEffect(() => {
    const image = ref.current;
    if (!image) return;
    // Inside an image element, even an SVG cannot run scripts or load other files.
    const type = name.toLowerCase().endsWith(".svg") ? "image/svg+xml" : "";
    const url = URL.createObjectURL(new Blob([bytes.slice()], { type }));
    image.src = url;
    return () => {
      URL.revokeObjectURL(url);
    };
  }, [bytes, name]);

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

  if (hasFailed) return <Message>{errorMessages.imageUnreadable}</Message>;
  return (
    <div className="flex h-full flex-col">
      <div
        ref={areaRef}
        // The row takes the height of the window: a tall image would stretch an automatic one.
        className={`grid min-h-0 flex-1 grid-cols-[minmax(0,1fr)] grid-rows-[minmax(0,1fr)] overflow-auto bg-background ${zoom === null ? "" : "cursor-grab active:cursor-grabbing"}`}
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
          style={zoom !== null && natural ? { width: natural.width * zoom } : undefined}
          className={`m-auto ${zoom === null ? "max-h-full max-w-full" : "max-w-none"}`}
        />
      </div>
      <footer className="flex items-center gap-2 border-t border-border p-2 text-xs">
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
        <span className="text-text-secondary">Roda do mouse: zoom. Arraste para mover.</span>
        {natural && (
          <span className="ml-auto pr-2 text-text-secondary tabular-nums">
            {natural.width} × {natural.height}
          </span>
        )}
      </footer>
    </div>
  );
}
