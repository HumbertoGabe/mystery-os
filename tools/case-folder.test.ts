import { mkdir, mkdtemp, rm, writeFile } from "node:fs/promises";
import { createServer, type Server } from "node:http";
import { request } from "node:http";
import type { AddressInfo } from "node:net";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, beforeEach, expect, it } from "vitest";
import { serveCases } from "./case-folder.ts";

let root = "";
let folder = "";
let server: Server;

beforeEach(async () => {
  root = await mkdtemp(join(tmpdir(), "casos-"));
  folder = join(root, "casos");
  const handle = serveCases(folder);
  server = createServer((incoming, response) => {
    handle(incoming, response, () => {
      response.statusCode = 418;
      response.end();
    });
  });
  await new Promise<void>((resolve) => server.listen(0, "localhost", resolve));
});

afterEach(async () => {
  await new Promise((resolve) => server.close(resolve));
  await rm(root, { recursive: true, force: true });
});

/** `fetch` would tidy up the path before sending it. */
function get(path: string, method = "GET"): Promise<{ status: number; body: Buffer }> {
  const { port } = server.address() as AddressInfo;
  return new Promise((resolve, reject) => {
    request({ host: "localhost", port, path, method, agent: false }, (response) => {
      const parts: Buffer[] = [];
      response.on("data", (part: Buffer) => parts.push(part));
      response.on("end", () => {
        resolve({ status: response.statusCode ?? 0, body: Buffer.concat(parts) });
      });
    })
      .on("error", reject)
      .end();
  });
}

const list = async () => JSON.parse((await get("/casos/")).body.toString()) as { name: string }[];

it("lists only cases, and sees new ones without a restart", async () => {
  expect(await list()).toEqual([]);
  await mkdir(join(folder, "pasta.mystery"), { recursive: true });
  await writeFile(join(folder, "notas.txt"), "x");
  await writeFile(join(folder, "Meu caso é #1.mystery"), "abc");
  expect(await list()).toEqual([
    { name: "Meu caso é #1.mystery", stamp: expect.stringMatching(/^3-\d+$/) as string },
  ]);
});

it("gives the bytes of a listed file", async () => {
  await mkdir(folder);
  await writeFile(join(folder, "Meu caso é #1.mystery"), "abc");
  const found = await get(`/casos/${encodeURIComponent("Meu caso é #1.mystery")}`);
  expect(found.status).toBe(200);
  expect(found.body.toString()).toBe("abc");
});

it("never leaves the folder", async () => {
  await mkdir(folder);
  await writeFile(join(root, "fora.mystery"), "secret");
  await writeFile(join(folder, "notas.txt"), "secret");
  for (const path of [
    "/casos/../fora.mystery",
    "/casos/..%2Ffora.mystery",
    "/casos/..%5Cfora.mystery",
    "/casos/notas.txt",
    "/casos/nada.mystery",
    "/casos/%E0%A4%A",
  ]) {
    expect((await get(path)).status).toBe(404);
  }
});

it("leaves everything else to the game", async () => {
  expect((await get("/")).status).toBe(418);
  expect((await get("/casosx")).status).toBe(418);
  expect((await get("/casos/", "POST")).status).toBe(418);
});
