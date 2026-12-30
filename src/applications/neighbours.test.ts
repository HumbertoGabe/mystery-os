import { expect, it } from "vitest";
import type { VirtualEntry } from "../services/vfs/types.ts";
import { neighboursOf } from "./neighbours.ts";

const entry = (name: string, changes: Partial<VirtualEntry> = {}) =>
  ({ id: name, name, kind: "file", isHidden: false, size: 1, ...changes }) as VirtualEntry;

const folder = [
  entry("foto 10.jpg"),
  entry("foto 2.jpg"),
  entry("a.zip"),
  entry("Pasta", { kind: "directory" }),
  entry("foto 3.jpg", { isHidden: true }),
  entry("nota.txt"),
];

it("goes through the files of the folder in the order of the Explorer", () => {
  expect(neighboursOf(folder, "foto 10.jpg", [])).toMatchObject({
    previous: { name: "foto 2.jpg" },
    next: { name: "nota.txt" },
    place: 3,
    count: 4,
  });
  expect(neighboursOf(folder, "a.zip", []).previous).toBeUndefined();
  expect(neighboursOf(folder, "nota.txt", []).next).toBeUndefined();
});

it("skips what the tool does not open", () => {
  expect(neighboursOf(folder, "foto 2.jpg", ["jpg", "txt"])).toMatchObject({ place: 1, count: 3 });
});

it("gives nothing hidden away, but goes on from a hidden file that was found", () => {
  expect(neighboursOf(folder, "foto 2.jpg", ["jpg"]).next).toMatchObject({ name: "foto 10.jpg" });
  expect(neighboursOf(folder, "foto 3.jpg", ["jpg"])).toMatchObject({
    previous: { name: "foto 2.jpg" },
    next: { name: "foto 10.jpg" },
  });
});
