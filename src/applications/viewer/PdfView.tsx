import { useEffect, useRef, useState } from "react";
import { openPdf, type OpenPdf } from "../../services/forensics/pdf.ts";
import { Button, Message } from "../../shared/components/controls.tsx";
import { SpilledCupObject } from "../../shared/components/objects.tsx";
import { errorMessages } from "../../shared/errors.ts";
import { cropImage } from "./canvas.ts";
import { visibleRegion } from "./region.ts";

const MIN_ZOOM = 0.25;
const MAX_ZOOM = 5;
const STEP = 1.25;
/** Around the page. */
const MARGIN = 32;

type PageProps = {
  pdf: OpenPdf;
  number: number;
  /** Null fits the width of the window. */
  zoom: number | null;
  areaWidth: number;
  onScale: (scale: number) => void;
  onFail: () => void;
};

/** The drawing of the page, with its text on top, invisible, so that it can be selected and read aloud. */
function Page({ pdf, number, zoom, areaWidth, onScale, onFail }: PageProps) {
  const holderRef = useRef<HTMLDivElement>(null);
  const report = useRef({ onScale, onFail });
  useEffect(() => {
    report.current = { onScale, onFail };
  });

  useEffect(() => {
    const holder = holderRef.current;
    if (!holder) return;
    let stop: () => void = () => undefined;
    let isGone = false;
    const draw = async () => {
      const page = await pdf.document.getPage(number);
      const natural = page.getViewport({ scale: 1 });
      const fitting = Math.min(2, Math.max(MIN_ZOOM, (areaWidth - MARGIN) / natural.width));
      const scale = zoom ?? fitting;
      const viewport = page.getViewport({ scale });
      const canvas = document.createElement("canvas");
      const density = Math.max(1, window.devicePixelRatio);
      canvas.width = Math.floor(viewport.width * density);
      canvas.height = Math.floor(viewport.height * density);
      canvas.className = "block size-full";
      const text = document.createElement("div");
      text.className = "pdf-text";
      const drawing = page.render({ canvas, viewport, transform: [density, 0, 0, density, 0, 0] });
      const layer = new pdf.library.TextLayer({
        textContentSource: page.streamTextContent(),
        container: text,
        viewport,
      });
      stop = () => {
        drawing.cancel();
        layer.cancel();
      };
      if (isGone) stop();
      await Promise.all([drawing.promise, layer.render()]);
      if (isGone) return;
      // Only now, so that the page before stays on screen until this one is ready.
      holder.style.width = `${String(viewport.width)}px`;
      holder.style.height = `${String(viewport.height)}px`;
      holder.style.setProperty("--total-scale-factor", String(scale));
      holder.replaceChildren(canvas, text);
      holder.dataset.page = String(number);
      report.current.onScale(scale);
    };
    draw().catch(() => {
      if (!isGone) report.current.onFail();
    });
    return () => {
      isGone = true;
      stop();
    };
  }, [pdf, number, zoom, areaWidth]);

  return (
    <div
      ref={holderRef}
      role="document"
      aria-label={`Página ${String(number)}`}
      className="relative m-auto shrink-0 bg-white shadow-xl shadow-black/60"
    />
  );
}

type PdfViewProps = {
  bytes: Uint8Array;
  /** Gets the part of the page that is on screen. */
  onCrop: (image: string, note: string) => void;
};

export function PdfView({ bytes, onCrop }: PdfViewProps) {
  // The bytes are read again whenever something in the case changes, and stay the same.
  const [content] = useState(bytes);
  const [pdf, setPdf] = useState<OpenPdf | "failed">();
  const [number, setNumber] = useState(1);
  const [zoom, setZoom] = useState<number | null>(null);
  const [scale, setScale] = useState(1);
  const [areaWidth, setAreaWidth] = useState(0);
  const areaRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    let isGone = false;
    let opened: OpenPdf | null = null;
    void openPdf(content)
      .catch(() => null)
      .then((result) => {
        opened = result;
        if (isGone) result?.close();
        else setPdf(result ?? "failed");
      });
    return () => {
      isGone = true;
      opened?.close();
    };
  }, [content]);

  useEffect(() => {
    const area = areaRef.current;
    if (!area) return;
    const observer = new ResizeObserver(() => {
      setAreaWidth(area.clientWidth);
    });
    observer.observe(area);
    return () => {
      observer.disconnect();
    };
  }, []);

  if (pdf === "failed") {
    return <Message art={SpilledCupObject}>{errorMessages.pdfUnreadable}</Message>;
  }
  const count = pdf?.document.numPages ?? 0;
  const goTo = (next: number) => {
    if (next < 1 || next > count) return;
    setNumber(next);
    areaRef.current?.scrollTo({ top: 0 });
  };
  const changeZoom = (factor: number) => {
    setZoom(Math.min(MAX_ZOOM, Math.max(MIN_ZOOM, scale * factor)));
  };
  const crop = () => {
    const area = areaRef.current;
    const canvas = area?.querySelector("canvas");
    if (!area || !canvas) return;
    const { left, top } = area.getBoundingClientRect();
    const view = { left, top, width: area.clientWidth, height: area.clientHeight };
    const region = visibleRegion(canvas.getBoundingClientRect(), view, canvas);
    if (region) onCrop(cropImage(canvas, region, "none"), `página ${String(number)}`);
  };

  return (
    <div className="flex h-full flex-col">
      <div
        ref={areaRef}
        tabIndex={0}
        role="region"
        aria-label="Documento"
        onKeyDown={(event) => {
          if (event.key === "PageDown" || event.key === "ArrowRight") goTo(number + 1);
          else if (event.key === "PageUp" || event.key === "ArrowLeft") goTo(number - 1);
          else return;
          event.preventDefault();
        }}
        // The space of the scroll bar is kept: without it, fitting the page could come and go.
        className="flex min-h-0 flex-1 overflow-auto bg-[#1a2928] p-4 [scrollbar-gutter:stable]"
      >
        {pdf && areaWidth > 0 && (
          <Page
            pdf={pdf}
            number={number}
            zoom={zoom}
            areaWidth={areaWidth}
            onScale={setScale}
            onFail={() => {
              setPdf("failed");
            }}
          />
        )}
      </div>
      <footer className="flex flex-wrap items-center gap-2 border-t border-border p-2 text-xs">
        <Button
          disabled={number <= 1}
          onClick={() => {
            goTo(number - 1);
          }}
        >
          Anterior
        </Button>
        <span role="status" className="min-w-24 text-center text-text-secondary tabular-nums">
          {count > 0 && `Página ${String(number)} de ${String(count)}`}
        </span>
        <Button
          disabled={number >= count}
          onClick={() => {
            goTo(number + 1);
          }}
        >
          Próxima
        </Button>
        <Button
          aria-label="Diminuir zoom"
          onClick={() => {
            changeZoom(1 / STEP);
          }}
        >
          −
        </Button>
        <Button
          aria-label="Aumentar zoom"
          onClick={() => {
            changeZoom(STEP);
          }}
        >
          +
        </Button>
        <Button
          onClick={() => {
            setZoom(null);
          }}
        >
          Ajustar
        </Button>
        <Button title="Salva na evidência o que está na tela" disabled={!pdf} onClick={crop}>
          Salvar recorte
        </Button>
        <span className="ml-auto pr-2 text-text-secondary tabular-nums">
          {Math.round(scale * 100)}%
        </span>
      </footer>
    </div>
  );
}
