import { cases } from "../../case-engine/workspace.ts";
import { reportStorageFailure } from "../../desktop/report-error.ts";

/** The player is looking at a device of the open case, through any of its volumes. */
export function markDeviceSeen(rootId: string): void {
  const mark = async () => {
    const active = await cases.active();
    const device = active?.devices.find(({ rootIds }) => rootIds.includes(rootId));
    if (active && device?.isNew) await cases.markSeen(active.id, [device.id]);
  };
  mark().catch(reportStorageFailure);
}
