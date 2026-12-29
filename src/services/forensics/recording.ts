import { z } from "zod";
import { decodeUtf8 } from "../../shared/text.ts";
import { extractZip } from "./archives.ts";

/** Inside the archive, the file that says what the others are. */
export const RECORDING_INDEX = "gravacao.json";

const localTime = z.string().regex(/^\d{4}-\d{2}-\d{2} \d{2}:\d{2}:\d{2}$/);

const indexSchema = z.object({
  camera: z.string().min(1),
  /** `at` is what the clock of the camera said, right or wrong, so it has no time zone. */
  frames: z.array(z.object({ file: z.string().min(1), at: localTime })).min(1).max(1000),
});

export type RecordingIndex = z.infer<typeof indexSchema>;
export type Frame = { file: string; at: string; bytes: Uint8Array };
export type Recording = { camera: string; frames: Frame[] };

/** What a security camera kept: still frames with their times. Null for anything else. */
export function readRecording(bytes: Uint8Array): Recording | null {
  const archive = extractZip(bytes);
  if (!archive.ok) return null;
  const files = new Map(archive.value.map(({ path, bytes: inner }) => [path, inner]));
  let raw: unknown;
  try {
    raw = JSON.parse(decodeUtf8(files.get(RECORDING_INDEX) ?? new Uint8Array()) ?? "");
  } catch {
    return null;
  }
  const index = indexSchema.safeParse(raw);
  if (!index.success) return null;
  const frames = index.data.frames.flatMap(({ file, at }) => {
    const image = files.get(file);
    return image ? [{ file, at, bytes: image }] : [];
  });
  return frames.length > 0 ? { camera: index.data.camera, frames } : null;
}

const toUtc = (at: string) => Date.parse(`${at.replace(" ", "T")}Z`);

/** The time of the camera with a correction, written in the same way. */
export function correctTime(at: string, seconds: number): string {
  const time = toUtc(at);
  if (Number.isNaN(time)) return at;
  return new Date(time + seconds * 1000).toISOString().slice(0, 19).replace("T", " ");
}

/** Seconds that the camera did not record before this frame. */
export const secondsBetween = (one: string, other: string): number =>
  Math.round((toUtc(other) - toUtc(one)) / 1000);

/** "2026-03-01 22:14:03" as "01/03/2026 22:14:03". */
export const showTime = (at: string): string =>
  at.replace(/^(\d{4})-(\d{2})-(\d{2})/, "$3/$2/$1");
