import { splitStoredId } from "../case-engine/ids.ts";
import { cases, guidance, investigation } from "../case-engine/workspace.ts";
import { useLive } from "../desktop/use-live.ts";
import type { VirtualEntry } from "../services/vfs/types.ts";
import { EvidenceIcon, SeenIcon } from "../shared/components/icons.tsx";

/** Evidence numbers of the open case, by item. A copy counts as the item it came from. */
export type Collected = {
  /** Opened or examined, in any tool. */
  isExamined: (entry: VirtualEntry) => boolean;
  ofItem: (itemId: string) => number | undefined;
  ofEntry: (entry: VirtualEntry) => number | undefined;
};

async function load() {
  const active = await cases.active();
  const items = active ? await investigation.list(active.id) : [];
  return {
    caseId: active?.id,
    examined: new Set(active ? await guidance.examined(active.id) : []),
    numbers: new Map(items.map(({ source, number }) => [source.itemId, number])),
  };
}

export function useCollected(): Collected {
  const data = useLive("collected", load);
  const itemOf = (entry: VirtualEntry) => {
    const origin = entry.kind === "file" ? entry.origin?.itemId : undefined;
    const item = splitStoredId(origin ?? entry.id);
    return item && item.caseId === data?.caseId ? item.itemId : undefined;
  };
  return {
    isExamined: (entry) => data?.examined.has(itemOf(entry) ?? "") ?? false,
    ofItem: (itemId) => data?.numbers.get(itemId),
    ofEntry: (entry) => data?.numbers.get(itemOf(entry) ?? ""),
  };
}

/** On what the player already opened, so that a long folder shows what is left. */
export const SeenMark = () => (
  <span title="Você já abriu" className="shrink-0 text-text-secondary">
    <SeenIcon className="size-4" />
    <span className="sr-only">Já aberto</span>
  </span>
);

export function EvidenceChip({ number }: { number: number | undefined }) {
  if (number === undefined) return null;
  return (
    <span className="chip">
      <EvidenceIcon className="size-3.5" />
      Evidência {number}
    </span>
  );
}
