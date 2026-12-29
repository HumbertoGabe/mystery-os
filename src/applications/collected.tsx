import { splitStoredId } from "../case-engine/ids.ts";
import { cases, investigation } from "../case-engine/workspace.ts";
import { useLive } from "../desktop/use-live.ts";
import type { VirtualEntry } from "../services/vfs/types.ts";
import { EvidenceIcon } from "../shared/components/icons.tsx";

/** Evidence numbers of the open case, by item. A copy counts as the item it came from. */
export type Collected = {
  ofItem: (itemId: string) => number | undefined;
  ofEntry: (entry: VirtualEntry) => number | undefined;
};

async function load() {
  const active = await cases.active();
  const items = active ? await investigation.list(active.id) : [];
  return {
    caseId: active?.id,
    numbers: new Map(items.map(({ source, number }) => [source.itemId, number])),
  };
}

export function useCollected(): Collected {
  const data = useLive("collected", load);
  return {
    ofItem: (itemId) => data?.numbers.get(itemId),
    ofEntry: (entry) => {
      const origin = entry.kind === "file" ? entry.origin?.itemId : undefined;
      const item = splitStoredId(origin ?? entry.id);
      return item && item.caseId === data?.caseId ? data.numbers.get(item.itemId) : undefined;
    },
  };
}

export function EvidenceChip({ number }: { number: number | undefined }) {
  if (number === undefined) return null;
  return (
    <span className="chip">
      <EvidenceIcon className="size-3.5" />
      Evidência {number}
    </span>
  );
}
