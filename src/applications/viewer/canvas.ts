import type { Region } from "./region.ts";

const MAX_CROP = 1600;

function contextOf(width: number, height: number): CanvasRenderingContext2D {
  const canvas = document.createElement("canvas");
  canvas.width = Math.max(1, Math.round(width));
  canvas.height = Math.max(1, Math.round(height));
  const context = canvas.getContext("2d");
  if (!context) throw new Error("No canvas");
  // JPEG has no transparency: without this, it would turn black.
  context.fillStyle = "#fff";
  context.fillRect(0, 0, canvas.width, canvas.height);
  return context;
}

/** Turned clockwise, by quarters. */
export async function turnImage(url: string, turns: number): Promise<Blob> {
  const image = new Image();
  image.src = url;
  await image.decode();
  const { naturalWidth: width, naturalHeight: height } = image;
  const context = turns % 2 === 1 ? contextOf(height, width) : contextOf(width, height);
  context.translate(context.canvas.width / 2, context.canvas.height / 2);
  context.rotate((turns * Math.PI) / 2);
  context.drawImage(image, -width / 2, -height / 2, width, height);
  return new Promise((resolve, reject) => {
    context.canvas.toBlob(
      (blob) => {
        if (blob) resolve(blob);
        else reject(new Error("Image too large"));
      },
      "image/jpeg",
      0.95,
    );
  });
}

/** What the player sees, as an address that fits in a record. */
export function cropImage(
  image: HTMLImageElement | HTMLCanvasElement,
  region: Region,
  filter: string,
): string {
  const { x, y, width, height } = region;
  const scale = Math.min(1, MAX_CROP / Math.max(width, height));
  const context = contextOf(width * scale, height * scale);
  context.filter = filter;
  context.drawImage(image, x, y, width, height, 0, 0, context.canvas.width, context.canvas.height);
  return context.canvas.toDataURL("image/jpeg", 0.9);
}
