import type { VirtualEntry, Volume, VfsError } from "../../services/vfs/types.ts";
import { vfs } from "../../services/vfs/workspace.ts";

export const TRASH_ID = "trash";
export const TRASH_NAME = "Lixeira";

export type Location =
  | { status: "missing"; error: VfsError }
  | {
      status: "ready";
      name: string;
      /** Null in the trash, which belongs to no volume. */
      volume: Volume | null;
      trail: { id: string; name: string }[];
      entries: VirtualEntry[];
    };

export const isTrash = (location: Location) =>
  location.status === "ready" && location.volume === null;

export async function loadLocation(id: string): Promise<Location> {
  if (id === TRASH_ID) {
    const items = await vfs.listTrash();
    if (!items.ok) return { status: "missing", error: items.error };
    return {
      status: "ready",
      name: TRASH_NAME,
      volume: null,
      trail: [{ id, name: TRASH_NAME }],
      entries: items.value.map(({ entry }) => entry),
    };
  }

  const directory = await vfs.get(id);
  if (!directory.ok) return { status: "missing", error: directory.error };
  const above = await vfs.ancestors(id);
  if (!above.ok) return { status: "missing", error: above.error };
  const entries = await vfs.list(id);
  if (!entries.ok) return { status: "missing", error: entries.error };
  const volumes = await vfs.volumes();
  if (!volumes.ok) return { status: "missing", error: volumes.error };

  const volume = volumes.value.find((candidate) => candidate.id === directory.value.volumeId);
  const chain = [...above.value, directory.value];
  // A folder that went to the trash is no longer reachable from its volume.
  if (!volume || chain[0]?.id !== volume.rootId) {
    return { status: "missing", error: { code: "NOT_FOUND", entryId: id } };
  }
  const trail = chain.map((entry) => ({ id: entry.id, name: entry.name || volume.name }));
  const name = trail.at(-1)?.name ?? volume.name;
  return { status: "ready", name, volume, trail, entries: entries.value };
}
