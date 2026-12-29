import { chromium, type Page } from "@playwright/test";
import { toBase64 } from "../../src/services/crypto/bytes.ts";

/**
 * - `photo`: taken with a phone. Uneven light, soft focus, grain.
 * - `scan`: a document on a scanner. Paper fibres, a little crooked.
 * - `camera`: a frame of a security camera. Few pixels, no color, lines, compression.
 * - `screen`: a screenshot. Nothing is added.
 */
export type Finish = "photo" | "scan" | "camera" | "screen";

export type RenderOptions = {
  /** Body of the page, with its own <style>. Pictures go in as `dataUrl`. */
  html: string;
  width: number;
  height: number;
  finish: Finish;
  /** The same seed gives the same grain. */
  seed?: number;
};

export const dataUrl = (bytes: Uint8Array, type: "image/jpeg" | "image/png") =>
  `data:${type};base64,${toBase64(bytes)}`;

type Task = { source: string; finish: Finish; seed: number; width: number; height: number };

/** Runs inside the browser, so it cannot use anything from outside. */
async function applyFinish({ source, finish, seed, width, height }: Task): Promise<string> {
  const image = new Image();
  image.src = source;
  await image.decode();

  const newCanvas = (w: number, h: number) => {
    const canvas = document.createElement("canvas");
    canvas.width = w;
    canvas.height = h;
    const context = canvas.getContext("2d", { willReadFrequently: true });
    if (!context) throw new Error("no canvas");
    return { canvas, context };
  };
  let state = seed;
  const random = () => {
    state = (state + 0x6d2b79f5) | 0;
    let mixed = Math.imul(state ^ (state >>> 15), 1 | state);
    mixed = (mixed + Math.imul(mixed ^ (mixed >>> 7), 61 | mixed)) ^ mixed;
    return ((mixed ^ (mixed >>> 14)) >>> 0) / 4294967296;
  };
  /** Gray noise as large as the picture. A larger `size` gives stains instead of grain. */
  const noise = (size: number) => {
    const small = newCanvas(Math.ceil(width / size) + 1, Math.ceil(height / size) + 1);
    const pixels = small.context.createImageData(small.canvas.width, small.canvas.height);
    for (let index = 0; index < pixels.data.length; index += 4) {
      const value = 128 + (random() + random() + random() - 1.5) * 85;
      pixels.data.set([value, value, value, 255], index);
    }
    small.context.putImageData(pixels, 0, 0);
    return small.canvas;
  };

  const { canvas, context } = newCanvas(width, height);
  const cover = (mode: GlobalCompositeOperation, alpha: number, size: number) => {
    context.globalCompositeOperation = mode;
    context.globalAlpha = alpha;
    const layer = noise(size);
    context.drawImage(layer, 0, 0, layer.width * size, layer.height * size);
    context.globalCompositeOperation = "source-over";
    context.globalAlpha = 1;
  };
  const shade = (x: number, y: number, inner: number, outer: number, dark: string) => {
    const reach = Math.hypot(width, height);
    const gradient = context.createRadialGradient(x, y, reach * inner, x, y, reach * outer);
    gradient.addColorStop(0, "rgba(255,255,255,0)");
    gradient.addColorStop(1, dark);
    context.fillStyle = gradient;
    context.fillRect(0, 0, width, height);
  };

  if (finish === "photo") {
    context.filter = "blur(0.7px) contrast(1.06) saturate(0.88) sepia(0.08)";
    context.drawImage(image, 0, 0, width, height);
    context.filter = "none";
    cover("soft-light", 0.35, 260);
    shade(width * 0.38, height * 0.3, 0.15, 0.85, "rgba(18,12,8,0.6)");
    cover("overlay", 0.2, 1);
    cover("overlay", 0.12, 3);
  } else if (finish === "scan") {
    context.fillStyle = "#dedbd3";
    context.fillRect(0, 0, width, height);
    context.translate(width / 2, height / 2);
    context.rotate((random() - 0.5) * 0.022);
    context.shadowColor = "rgba(0,0,0,0.45)";
    context.shadowBlur = width * 0.012;
    context.filter = "blur(0.35px) contrast(0.95)";
    context.drawImage(image, -width * 0.488, -height * 0.488, width * 0.976, height * 0.976);
    context.filter = "none";
    context.setTransform(1, 0, 0, 1, 0, 0);
    context.shadowColor = "transparent";
    context.globalCompositeOperation = "multiply";
    context.fillStyle = "#f6f0e2";
    context.fillRect(0, 0, width, height);
    context.globalCompositeOperation = "source-over";
    cover("multiply", 0.1, 180);
    cover("overlay", 0.16, 1);
    cover("overlay", 0.1, 4);
  } else {
    const scale = finish === "camera" ? Math.min(1, 520 / width) : 1;
    const small = newCanvas(Math.round(width * scale), Math.round(height * scale));
    if (finish === "camera") {
      small.context.filter = "grayscale(1) brightness(0.85) contrast(1.08) blur(0.4px)";
    }
    small.context.drawImage(image, 0, 0, small.canvas.width, small.canvas.height);
    context.drawImage(small.canvas, 0, 0, width, height);
    if (finish === "camera") {
      cover("overlay", 0.38, 2);
      context.fillStyle = "rgba(0,0,0,0.16)";
      for (let y = 0; y < height; y += 4) context.fillRect(0, y, width, 2);
      shade(width / 2, height / 2, 0.2, 0.62, "rgba(0,0,0,0.75)");
    }
  }
  return canvas.toDataURL(
    "image/jpeg",
    { photo: 0.86, scan: 0.88, camera: 0.6, screen: 0.95 }[finish],
  );
}

/** Uses the Edge that Windows has. */
export async function withPage<T>(
  size: { width: number; height: number },
  use: (page: Page) => Promise<T>,
): Promise<T> {
  const browser = await chromium.launch({ channel: "msedge" });
  try {
    const page = await browser.newPage({ viewport: size });
    // Nothing about a case may leave the computer.
    await page.route(/^(https?|wss?):/, (route) => route.abort());
    return await use(page);
  } finally {
    await browser.close();
  }
}

export async function showHtml(page: Page, html: string): Promise<void> {
  await page.setContent(`<!doctype html><meta charset="utf-8"><style>body{margin:0}</style>${html}`);
  await page.evaluate(() => document.fonts.ready);
}

/** A JPEG without metadata: add it with `withMetadata`. */
export async function renderImage(options: RenderOptions): Promise<Uint8Array> {
  const { html, width, height, finish, seed = 1 } = options;
  return withPage({ width, height }, async (page) => {
    await showHtml(page, html);
    const [needsWidth, needsHeight] = await page.evaluate(() => {
      const { scrollWidth, scrollHeight } = document.documentElement;
      return [scrollWidth, scrollHeight] as const;
    });
    if (needsWidth > width || needsHeight > height) {
      throw new Error(
        `The page would be cut: it needs ${String(needsWidth)} × ${String(needsHeight)}`,
      );
    }
    const shot = dataUrl(new Uint8Array(await page.screenshot()), "image/png");
    // The content is discarded first, so its styles cannot reach the canvas.
    await page.setContent("");
    const result = await page.evaluate(applyFinish, { source: shot, finish, seed, width, height });
    return new Uint8Array(Buffer.from(result.slice(result.indexOf(",") + 1), "base64"));
  });
}
