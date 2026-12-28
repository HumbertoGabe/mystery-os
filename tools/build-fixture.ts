import { writeFile } from "node:fs/promises";
import source from "../fixtures/smoke-case/source.ts";
import { buildCase, type RandomBytes } from "./case-builder/build.ts";

/** Predictable on purpose, so the same source gives the same file. Never use it for real cases. */
function predictableBytes(): RandomBytes {
  let state = 1;
  return (length) =>
    Uint8Array.from({ length }, () => {
      state = (state * 48271) % 2147483647;
      return state & 0xff;
    });
}

export const buildFixture = () =>
  buildCase(source, { random: predictableBytes(), kdfIterations: 1000 });

if (import.meta.main) {
  await writeFile(
    new URL("../fixtures/smoke-case/smoke-case.mystery", import.meta.url),
    await buildFixture(),
  );
}
