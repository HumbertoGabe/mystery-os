import { extensionOf } from "../../services/vfs/names.ts";
import type { VirtualEntry } from "../../services/vfs/types.ts";

export type SortKey = "name" | "modified" | "type" | "size";

const collator = new Intl.Collator("pt-BR", { numeric: true, sensitivity: "base" });
const sizeOf = (entry: VirtualEntry) => (entry.kind === "file" ? entry.size : 0);

const comparisons: Record<SortKey, (a: VirtualEntry, b: VirtualEntry) => number> = {
  name: (a, b) => collator.compare(a.name, b.name),
  modified: (a, b) => a.modifiedAt.localeCompare(b.modifiedAt),
  type: (a, b) => collator.compare(extensionOf(a.name), extensionOf(b.name)),
  size: (a, b) => sizeOf(a) - sizeOf(b),
};

/** Folders always come first, and equal items fall back to the name. */
export function sortEntries(
  entries: readonly VirtualEntry[],
  key: SortKey,
  isDescending: boolean,
): VirtualEntry[] {
  const direction = isDescending ? -1 : 1;
  return [...entries].sort((a, b) => {
    if (a.kind !== b.kind) return a.kind === "directory" ? -1 : 1;
    return comparisons[key](a, b) * direction || comparisons.name(a, b);
  });
}
