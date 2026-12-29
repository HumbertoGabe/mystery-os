import { RECORDING_INDEX, type RecordingIndex } from "../../src/services/forensics/recording.ts";
import type { SourceContent } from "./source.ts";

type SourceFrame = {
  /** What the clock of the camera shows, as "2026-03-01 22:14:03". */
  at: string;
  image: Uint8Array | string;
  /** Defaults to "jpg". */
  extension?: "jpg" | "png" | "webp" | "svg";
};

/** The content of a `.cam` file, which opens in the viewer. */
export function recording(camera: string, source: SourceFrame[]): SourceContent {
  const zip: Record<string, SourceContent> = {};
  const frames: RecordingIndex["frames"] = source.map(({ at, image, extension = "jpg" }, index) => {
    const file = `quadro-${String(index + 1).padStart(4, "0")}.${extension}`;
    zip[file] = image;
    return { file, at };
  });
  zip[RECORDING_INDEX] = JSON.stringify({ camera, frames }, null, 2);
  return { zip };
}
