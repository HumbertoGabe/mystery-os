import { mkdir, readdir, readFile, writeFile } from "node:fs/promises";
import { dirname, join, relative, resolve, sep } from "node:path";
import { pathToFileURL } from "node:url";
import { formatSummary, verifyCase } from "../case-verifier/verify.ts";
import { packAuthorFiles, unpackAuthorFiles, type AuthorFiles } from "./archive.ts";
import { buildCase } from "./build.ts";
import type { CaseSource } from "./source.ts";

// The output stays free of spoilers: counts and IDs only.
const USAGE = `Usage:
  node tools/case-builder/cli.ts build <case folder> <output.mystery> [playthrough result]
  node tools/case-builder/cli.ts archive <author folder> <output.mystery-author>
  node tools/case-builder/cli.ts restore <input.mystery-author> <empty folder>`;

async function build(folder: string, output: string, playthrough?: string): Promise<void> {
  const url = pathToFileURL(resolve(folder, "source.ts")).href;
  const { default: source } = (await import(url)) as { default: CaseSource };
  const packed = await buildCase(source);
  const result = await verifyCase(source, packed);
  console.log(formatSummary(result, playthrough));
  for (const warning of result.warnings) console.log(`warning: ${warning}`);
  for (const failure of result.failures) console.error(`failure: ${failure}`);
  if (result.failures.length > 0) {
    console.error("Nothing was written.");
    process.exitCode = 1;
    return;
  }
  await writeFile(output, packed);
}

async function archive(folder: string, output: string): Promise<void> {
  const files: AuthorFiles = {};
  for (const entry of await readdir(folder, { recursive: true, withFileTypes: true })) {
    // Earlier deliveries would make each archive contain the previous ones.
    if (!entry.isFile() || /\.mystery(-author)?$/.test(entry.name)) continue;
    const path = join(entry.parentPath, entry.name);
    files[relative(folder, path).split(sep).join("/")] = new Uint8Array(await readFile(path));
  }
  await writeFile(output, await packAuthorFiles(files));
  console.log(`Archived ${String(Object.keys(files).length)} files`);
}

async function restore(input: string, folder: string): Promise<void> {
  await mkdir(folder, { recursive: true });
  if ((await readdir(folder)).length > 0) throw new Error("The folder is not empty");
  const files = await unpackAuthorFiles(new Uint8Array(await readFile(input)));
  for (const [path, bytes] of Object.entries(files)) {
    const target = join(folder, path);
    await mkdir(dirname(target), { recursive: true });
    await writeFile(target, bytes);
  }
  console.log(`Restored ${String(Object.keys(files).length)} files`);
}

const [command, from, to, extra] = process.argv.slice(2);
const isKnown = command === "build" || command === "archive" || command === "restore";
if (!isKnown || from === undefined || to === undefined) {
  console.error(USAGE);
  process.exitCode = 1;
} else if (command === "build") {
  await build(from, to, extra);
} else {
  await (command === "archive" ? archive(from, to) : restore(from, to));
}
