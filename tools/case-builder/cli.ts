import { writeFile } from "node:fs/promises";
import { resolve } from "node:path";
import { pathToFileURL } from "node:url";
import { buildCase } from "./build.ts";
import type { CaseSource } from "./source.ts";

// Usage: node tools/case-builder/cli.ts <folder with source.ts> <output.mystery>
// Prints counts only: the output must stay free of spoilers.
const [folder, output] = process.argv.slice(2);
if (folder === undefined || output === undefined) {
  console.error("Usage: node tools/case-builder/cli.ts <case folder> <output.mystery>");
  process.exitCode = 1;
} else {
  const url = pathToFileURL(resolve(folder, "source.ts")).href;
  const { default: source } = (await import(url)) as { default: CaseSource };
  const bytes = await buildCase(source);
  await writeFile(output, bytes);
  console.log(`Built ${source.manifest.id}: ${String(bytes.length)} bytes`);
}
