import { mkdir, readdir, readFile, stat } from "node:fs/promises";
import type { IncomingMessage, ServerResponse } from "node:http";
import { join } from "node:path";
import type { Plugin } from "vite";

const PREFIX = "/casos/";

async function listCases(folder: string): Promise<{ name: string; stamp: string }[]> {
  const found = await readdir(folder, { withFileTypes: true }).catch(() => []);
  const files = found.filter((one) => one.isFile() && one.name.toLowerCase().endsWith(".mystery"));
  return Promise.all(
    files.map(async ({ name }) => {
      const { size, mtimeMs } = await stat(join(folder, name));
      return { name, stamp: `${String(size)}-${String(Math.floor(mtimeMs))}` };
    }),
  );
}

async function answer(folder: string, encoded: string, response: ServerResponse): Promise<void> {
  response.setHeader("Cache-Control", "no-store");
  const cases = await listCases(folder);
  if (encoded === "") {
    response.setHeader("Content-Type", "application/json");
    response.end(JSON.stringify(cases));
    return;
  }
  const name = decodeURIComponent(encoded);
  // Only names from the listing, so no path can leave the folder.
  if (!cases.some((one) => one.name === name)) throw new Error("not listed");
  const bytes = await readFile(join(folder, name));
  response.setHeader("Content-Type", "application/octet-stream");
  response.end(bytes);
}

/** Lets the page read the case files of one folder, and nothing else. Reading only. */
export function serveCases(folder: string) {
  return (request: IncomingMessage, response: ServerResponse, next: () => void): void => {
    const path = (request.url ?? "").split("?")[0] ?? "";
    if (request.method !== "GET" || !path.startsWith(PREFIX)) {
      next();
      return;
    }
    answer(folder, path.slice(PREFIX.length), response).catch(() => {
      response.statusCode = 404;
      response.end();
    });
  };
}

export function caseFolder(folder: string): Plugin {
  const start = async (middlewares: { use: (handler: ReturnType<typeof serveCases>) => unknown }) => {
    await mkdir(folder, { recursive: true });
    middlewares.use(serveCases(folder));
  };
  return {
    name: "case-folder",
    configureServer: ({ middlewares }) => start(middlewares),
    configurePreviewServer: ({ middlewares }) => start(middlewares),
  };
}
