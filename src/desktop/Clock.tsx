import { useEffect, useState } from "react";
import { cases } from "../case-engine/workspace.ts";
import { useLive } from "./use-live.ts";

/** During a case it shows the fixed date and time of the case, not the real ones. */
export function Clock() {
  const [now, setNow] = useState(() => new Date());
  const active = useLive("active-case", () => cases.active());

  useEffect(() => {
    const timer = setInterval(() => {
      setNow(new Date());
    }, 1000);
    return () => {
      clearInterval(timer);
    };
  }, []);

  const shown = active ? new Date(active.briefing.startsAt) : now;
  const timeZone = active ? { timeZone: active.briefing.timeZone } : {};
  return (
    <time
      dateTime={shown.toISOString()}
      title={active ? "Data e hora do caso" : undefined}
      className="flex flex-col items-end px-3 text-xs leading-4 tabular-nums"
    >
      <span className="text-base leading-5 font-semibold">
        {shown.toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit", ...timeZone })}
      </span>
      <span className="text-text-secondary">{shown.toLocaleDateString("pt-BR", timeZone)}</span>
    </time>
  );
}
