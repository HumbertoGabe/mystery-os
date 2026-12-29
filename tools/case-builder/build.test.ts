import { readFile } from "node:fs/promises";
import { zipSync, unzipSync } from "fflate";
import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import source from "../../fixtures/smoke-case/source.ts";
import { packageLimits, readPackage, writePackage } from "../../src/case-engine/package.ts";
import type { CasePackage } from "../../src/case-engine/schemas.ts";
import { buildFixture } from "../build-fixture.ts";
import { buildCase } from "./build.ts";

const fixtureUrl = new URL("../../fixtures/smoke-case/smoke-case.mystery", import.meta.url);
const fixture = new Uint8Array(await readFile(fixtureUrl));

async function open(): Promise<CasePackage> {
  const result = await readPackage(fixture);
  if (!result.ok) throw new Error(result.error.detail);
  return result.value;
}

async function rejection(bytes: Uint8Array): Promise<string> {
  const result = await readPackage(bytes);
  return result.ok ? "accepted" : `${result.error.code} ${result.error.detail}`;
}

/** Repacks the fixture after changing it, as a faulty builder would. */
async function rebuilt(change: (value: CasePackage) => void): Promise<string> {
  const value = structuredClone(await open());
  change(value);
  return rejection(await writePackage(value));
}

const fileEntry = (value: CasePackage, id: string) => {
  const entry = value.content.entries.find((candidate) => candidate.id === id);
  if (!entry) throw new Error(id);
  return entry;
};

describe("fixture", () => {
  it("is up to date with its source (npm run build:fixture)", async () => {
    expect(Buffer.from(await buildFixture()).equals(fixture)).toBe(true);
  });

  it("contains what the source declares", async () => {
    const { manifest, content, blobs } = await open();
    expect(manifest).toMatchObject({ id: "smoke-case", title: source.manifest.title });
    expect(content.devices.map(({ id }) => id)).toEqual(["dev-0001", "dev-0002", "dev-0003"]);
    const entry = fileEntry({ manifest, content, blobs }, "f-0002");
    const bytes = entry.kind === "file" ? blobs.get(entry.blobId) : undefined;
    expect(new TextDecoder().decode(bytes)).toBe("Arquivo de texto de teste.\n");
  });
});

describe("builder", () => {
  it("never repeats a key", async () => {
    const [a, b] = await Promise.all([buildCase(source), buildCase(source)]);
    const manifests = [a, b].map((bytes) =>
      new TextDecoder().decode(unzipSync(bytes)["manifest.json"]),
    );
    expect(manifests[0]).not.toBe(manifests[1]);
  });

  it("refuses a source with a broken reference", async () => {
    const broken = { ...source, people: [...source.people, ...source.people] };
    await expect(buildCase(broken)).rejects.toThrow("repeated id p-0001");
  });
});

describe("invalid packages", () => {
  it("rejects anything that is not a package", async () => {
    expect(await rejection(new Uint8Array())).toBe("NOT_A_PACKAGE zip");
    expect(await rejection(new TextEncoder().encode("não é um zip"))).toBe("NOT_A_PACKAGE zip");
    expect(await rejection(zipSync({}))).toBe("NOT_A_PACKAGE manifest.json");
    expect(await rejection(zipSync({ "outro.txt": new Uint8Array() }))).toBe(
      "INVALID_CONTENT zip entry",
    );
  });

  it("rejects every truncation", async () => {
    await fc.assert(
      fc.property(fc.nat(fixture.length - 1), async (length) => {
        expect(await rejection(fixture.slice(0, length))).not.toBe("accepted");
      }),
    );
  });

  it("never throws or accepts different content when bytes change", async () => {
    const { content } = await open();
    await fc.assert(
      fc.property(
        fc.array(fc.tuple(fc.nat(fixture.length - 1), fc.nat(255)), { minLength: 1, maxLength: 4 }),
        async (changes) => {
          const damaged = fixture.slice();
          for (const [index, byte] of changes) damaged[index] = byte;
          const result = await readPackage(damaged);
          if (result.ok) expect(result.value.content).toEqual(content);
        },
      ),
      { numRuns: 300 },
    );
  });

  it("rejects packages over the limits before reading them", async () => {
    expect(await rejection(new Uint8Array(packageLimits.packedBytes + 1))).toBe("TOO_LARGE packed");
    // Zeros compress to almost nothing: small on disk, huge once open.
    expect(
      await rebuilt((value) => {
        const bytes = new Uint8Array(packageLimits.unpackedBytes);
        value.blobs.set("b-9999", bytes);
      }),
    ).toBe("TOO_LARGE unpacked");
  }, 30_000);

  it("explains a newer format", async () => {
    const outer = unzipSync(fixture);
    const manifest = new TextEncoder().encode('{"formatVersion":2}');
    expect(await rejection(zipSync({ ...outer, "manifest.json": manifest }))).toBe(
      "NEWER_FORMAT 2",
    );
  });

  it.each<[string, (value: CasePackage) => void, string]>([
    [
      "unknown fields",
      (value) => Object.assign(value.content.briefing, { extra: 1 }),
      "briefing.json:",
    ],
    ["a missing file's bytes", (value) => { value.blobs.clear(); }, "f-0002 has no bytes"],
    [
      "a wrong size",
      (value) => Object.assign(fileEntry(value, "f-0002"), { size: 1 }),
      "f-0002 has the wrong size",
    ],
    [
      "a missing parent",
      (value) => Object.assign(fileEntry(value, "f-0002"), { parentId: "f-9999" }),
      "f-0002 has an invalid parent",
    ],
    [
      "a folder inside itself",
      (value) => Object.assign(fileEntry(value, "f-0001"), { parentId: "f-0001" }),
      "f-0001 is inside itself",
    ],
    [
      "a repeated name",
      (value) => Object.assign(fileEntry(value, "f-0002"), { name: "guia.md" }),
      "f-0004 repeats a name",
    ],
    [
      "an unsafe name",
      (value) => Object.assign(fileEntry(value, "f-0002"), { name: "../x" }),
      "f-0002 has an invalid name",
    ],
    [
      "a missing device in a rule",
      (value) =>
        value.content.rules.push({
          id: "r-1",
          when: { type: "opened", targetId: "f-0002" },
          then: [{ type: "addDevice", deviceId: "dev-9" }],
        }),
      "r-1 refers to missing dev-9",
    ],
    [
      "a missing target inside a nested condition",
      (value) =>
        value.content.rules.push({
          id: "r-1",
          when: { type: "all", of: [{ type: "any", of: [{ type: "opened", targetId: "x" }] }] },
          then: [{ type: "setFlag", name: "a", value: true }],
        }),
      "r-1 refers to missing x",
    ],
    [
      "a shared conversation with one side",
      (value) => {
        value.content.conversations.pop();
      },
      "s-0001 has a single conversation",
    ],
    [
      "a shared conversation twice on a device",
      (value) =>
        value.content.conversations.push({
          id: "c-9",
          deviceId: "dev-0001",
          sharedId: "s-0001",
          title: "",
          participants: [],
          messages: [],
        }),
      "s-0001 repeats a device",
    ],
    [
      "an unknown time zone",
      (value) => Object.assign(value.content.briefing, { timeZone: "Lua/Base" }),
      "briefing.json:timeZone",
    ],
  ])("rejects %s", async (_name, change, detail) => {
    expect(await rebuilt(change)).toBe(`INVALID_CONTENT ${detail}`);
  });
});
