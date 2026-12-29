import { expect, it } from "vitest";
import source from "../../fixtures/smoke-case/source.ts";
import { buildCase } from "./build.ts";
import type { CaseSource } from "./source.ts";

const build = (change: (copy: CaseSource) => void) => {
  const copy = structuredClone(source);
  change(copy);
  return buildCase(copy, { kdfIterations: 1 });
};

it("refuses a wallpaper of another device", async () => {
  const broken = build((copy) => {
    const profile = copy.devices[0]?.profile;
    if (profile) profile.wallpaper = "f-0201";
  });
  await expect(broken).rejects.toThrow("dev-0001 has a wallpaper that is not on it");
});

it("refuses calls without a time, and calls that are on no device", async () => {
  const change = (work: (table: NonNullable<CaseSource["tables"]>[number]) => void) =>
    build((copy) => {
      const table = copy.tables?.find(({ app }) => app === "calls");
      if (table) work(table);
    });
  const message = "tb-0004 is not for calls";
  await expect(change((table) => void table.columns.reverse())).rejects.toThrow(message);
  await expect(change((table) => delete table.deviceId)).rejects.toThrow(message);
});
