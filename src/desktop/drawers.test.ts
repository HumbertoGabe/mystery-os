import { expect, it } from "vitest";
import { arrangeDesk } from "./drawers.ts";

const app = (id: string) => ({ id });
const listed = ["cases", "devices", "report", "search", "metadata", "vault", "notepad"].map(app);
const ids = (apps: { id: string }[]) => apps.map(({ id }) => id);

it("leaves on the desk only what every case needs, and the rest in drawers", () => {
  const { core, pinned, drawers } = arrangeDesk(listed, []);
  expect(ids(core)).toEqual(["cases", "devices", "report"]);
  expect(pinned).toEqual([]);
  expect(drawers.map(({ id, apps }) => [id, ids(apps)])).toEqual([
    ["research", ["search"]],
    ["files", ["metadata", "vault"]],
    ["office", ["notepad"]],
  ]);
});

it("puts a pinned tool on the desk and keeps it in its drawer", () => {
  const { pinned, drawers } = arrangeDesk(listed, ["vault", "cases", "gone"]);
  expect(ids(pinned)).toEqual(["vault"]);
  expect(ids(drawers[1]?.apps ?? [])).toContain("vault");
});

it("never loses an application that no drawer knows", () => {
  expect(ids(arrangeDesk([app("brand-new")], []).core)).toEqual(["brand-new"]);
});
