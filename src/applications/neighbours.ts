import { extensionOf } from "../services/vfs/names.ts";
import type { VirtualEntry, VirtualFile } from "../services/vfs/types.ts";
import { sortEntries } from "./explorer/sorting.ts";

export type Neighbours = {
  previous?: VirtualFile | undefined;
  next?: VirtualFile | undefined;
  /** From 1. */
  place: number;
  count: number;
};

/**
 * The files around one, as the Explorer lists them by name. An empty `extensions` means any.
 * Hidden files are never offered, which would give them away.
 */
export function neighboursOf(
  entries: VirtualEntry[],
  fileId: string,
  extensions: readonly string[],
): Neighbours {
  const files = sortEntries(entries, "name", false).filter(
    (entry): entry is VirtualFile =>
      entry.kind === "file" &&
      (entry.id === fileId ||
        (!entry.isHidden &&
          (extensions.length === 0 || extensions.includes(extensionOf(entry.name))))),
  );
  const index = files.findIndex(({ id }) => id === fileId);
  return { previous: files[index - 1], next: files[index + 1], place: index + 1, count: files.length };
}
