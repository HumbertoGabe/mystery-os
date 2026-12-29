import { cases } from "../case-engine/workspace.ts";
import type { Application } from "./application.ts";
import { useDesktop } from "./store.ts";
import { useLive } from "./use-live.ts";

/** What icons and menus offer: applications for something that the open case has, and the rest. */
export function useListedApplications(): Application[] {
  const applications = useDesktop((state) => state.applications);
  const features = useLive("features", async () => (await cases.active())?.features ?? []) ?? [];
  return applications.filter(
    ({ isListed, needs }) => isListed && (needs === undefined || features.includes(needs)),
  );
}
