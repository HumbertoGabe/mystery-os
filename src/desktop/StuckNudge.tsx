import { useEffect, useRef } from "react";
import { followPace, type PaceState } from "../case-engine/guidance.ts";
import { cases, guidance } from "../case-engine/workspace.ts";
import { applicationIds } from "./application.ts";
import { notify } from "./notifications.tsx";
import { useDesktop } from "./store.ts";
import { useLive } from "./use-live.ts";

async function load() {
  const active = await cases.active();
  return active && (await guidance.pace(active.id));
}

/** Offers a hint, once, to a player who has found nothing new for a while. It says nothing about the case. */
export function StuckNudge() {
  const pace = useLive("pace", load);
  const state = useRef<PaceState>(undefined);
  useEffect(() => {
    if (!pace) return;
    state.current = followPace(state.current, pace);
    if (!state.current.isStalled) return;
    notify("Travou em alguma coisa?", "Uma dica pode mostrar para onde olhar.", {
      onOpen: () => {
        useDesktop.getState().open(applicationIds.hints);
      },
    });
  }, [pace]);
  return null;
}
