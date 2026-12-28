import { useEffect, useRef } from "react";
import { cases } from "../case-engine/workspace.ts";
import { playChime } from "./chime.ts";
import { notify } from "./notifications.tsx";
import { usePreferences } from "./preferences.ts";
import { useLive } from "./use-live.ts";

/** Shows what the open case tells the player, as it happens. Central de casos keeps the list. */
export function CaseNotices() {
  const active = useLive("case-notices", () => cases.active());
  const seen = useRef<{ caseId: string; count: number }>(undefined);

  useEffect(() => {
    if (!active) {
      seen.current = undefined;
      return;
    }
    const { id: caseId, notices } = active;
    const before = seen.current;
    seen.current = { caseId, count: notices.length };
    // Notices from an earlier session, or of a case just reopened, are not news.
    if (before?.caseId !== caseId) return;
    const news = notices.slice(before.count);
    for (const { title, body } of news) notify(title, body);
    if (news.length > 0 && usePreferences.getState().hasSound) playChime();
  }, [active]);

  return null;
}
