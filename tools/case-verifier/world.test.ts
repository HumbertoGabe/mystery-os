import { expect, it } from "vitest";
import source from "../../fixtures/smoke-case/source.ts";
import { buildCase } from "../case-builder/build.ts";
import type { CaseSource } from "../case-builder/source.ts";
import { verifyCase } from "./verify.ts";
import { givesPassword, hasWrongWeekday } from "./world.ts";

async function failuresOf(edit: (copy: CaseSource) => void): Promise<string[]> {
  const copy = structuredClone(source);
  edit(copy);
  return (await verifyCase(copy, await buildCase(copy, { kdfIterations: 1 }))).failures;
}

const calls = (copy: CaseSource) => copy.tables?.find(({ app }) => app === "calls");

it.each<[string, (copy: CaseSource) => void]>([
  [
    "rw-0301 is from after the case starts",
    (copy) => {
      const cells = calls(copy)?.rows[0]?.cells;
      if (cells) cells[0] = "2027-01-01T00:00:00Z";
    },
  ],
  [
    "rw-0302 does not show the caller as the contacts of the phone would",
    (copy) => {
      const cells = calls(copy)?.rows[1]?.cells;
      if (cells) cells[1] = "11 5550 0133";
    },
  ],
  [
    "rw-0301 does not show the caller as the contacts of the phone would",
    (copy) => {
      const cells = calls(copy)?.rows[0]?.cells;
      if (cells) cells[1] = "Pessoa Nove";
    },
  ],
  [
    "only some devices have a profile, so they stand out",
    (copy) => {
      for (const device of copy.devices) if (device.kind === "phone") delete device.profile;
    },
  ],
  [
    "dev-0003 has more than one owner in its conversations",
    (copy) => {
      for (const { id, profile } of copy.devices) {
        if (id === "dev-0003" && profile) profile.owner = "Pessoa Nove";
      }
    },
  ],
  [
    "dev-0003 has an application used after the case starts",
    (copy) => {
      for (const { id, profile } of copy.devices) {
        const app = profile?.apps[0];
        if (id === "dev-0003" && app) app.lastUsedAt = "2027-01-01T00:00:00Z";
      }
    },
  ],
])("refuses a world where %s", async (problem, edit) => {
  expect(await failuresOf(edit)).toEqual([problem]);
});

it("refuses a case where most things are clues", async () => {
  const failures = await failuresOf((copy) => {
    const [question] = copy.questions;
    const rows = (copy.tables ?? []).filter(({ deviceId }) => deviceId).flatMap(({ rows }) => rows);
    const messages = copy.conversations.flatMap((one) => one.messages);
    question?.acceptedEvidence.push(...[...rows, ...messages].map(({ id }) => id));
  });
  expect(failures.some((failure) => failure.startsWith("too few everyday things"))).toBe(true);
});

it("knows which weekday a written date was", () => {
  expect(hasWrongWeekday("Domingo, 01/03/2026, no portão")).toBe(false);
  expect(hasWrongWeekday("na segunda-feira, dia 2/3/2026")).toBe(false);
  expect(hasWrongWeekday("Terça-feira 01/03/2026")).toBe(true);
  expect(hasWrongWeekday("segunda eu volto, 01/03/2026")).toBe(false);
});

it("tells a password that is given from one that is deduced", () => {
  expect(givesPassword("Minha SENHA: águia 7", "Águia 7")).toBe(true);
  expect(givesPassword("Oi, Águia 7!\nEsqueci a senha", "Águia 7")).toBe(false);
});
