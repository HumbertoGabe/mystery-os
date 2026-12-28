import { describe, expect, it } from "vitest";
import type { VirtualEntry } from "../../services/vfs/types.ts";
import { sortEntries } from "./sorting.ts";

const base = { volumeId: "v", parentId: "p", createdAt: "", isHidden: false };
const entries: VirtualEntry[] = [
  { ...base, id: "1", name: "b 10.txt", kind: "file", size: 5, blobId: "", modifiedAt: "2026-01-02" },
  { ...base, id: "2", name: "B 2.txt", kind: "file", size: 9, blobId: "", modifiedAt: "2026-01-01" },
  { ...base, id: "3", name: "água.csv", kind: "file", size: 1, blobId: "", modifiedAt: "2026-01-03" },
  { ...base, id: "4", name: "zebra", kind: "directory", modifiedAt: "2026-01-04" },
];
const order = (key: Parameters<typeof sortEntries>[1], isDescending: boolean) =>
  sortEntries(entries, key, isDescending)
    .map(({ id }) => id)
    .join("");

describe("sortEntries", () => {
  it.each([
    ["name", false, "4321"],
    ["name", true, "4123"],
    ["size", false, "4312"],
    ["modified", true, "4312"],
    ["type", false, "4321"],
  ] as const)("sorts by %s, descending: %s, with folders first", (key, isDescending, expected) => {
    expect(order(key, isDescending)).toBe(expected);
  });
});
