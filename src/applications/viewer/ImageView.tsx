import { useEffect, useRef, useState } from "react";
import { Button, Message } from "../../shared/components/controls.tsx";
import { errorMessages } from "../../shared/errors.ts";

const MIN_ZOOM = 0.1;
const MAX_ZOOM = 16;

type ImageViewProps = { bytes: Uint8Array; name: string };

export function ImageView({ bytes, name }: ImageViewProps) {
  const ref = useRef<HTMLImageElement>(null);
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

  const changeZoom = (factor: number) => {
    const shown = zoom ?? (ref.current && natural ? ref.current.width / natural.width : 1);
    setZoom(Math.max(MIN_ZOOM, Math.min(shown * factor, MAX_ZOOM)));
  };

  if (hasFailed) return <Message>{errorMessages.imageUnreadable}</Message>;
  return (
    <div className="flex h-full flex-col">
      <div className="grid min-h-0 flex-1 overflow-auto bg-background">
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
        {natural && (
          <span className="ml-auto pr-2 text-text-secondary tabular-nums">
            {natural.width} × {natural.height}
          </span>
        )}
      </footer>
    </div>
  );
}
