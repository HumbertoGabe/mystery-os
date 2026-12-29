import { cases } from "../case-engine/workspace.ts";
import { formatInvestigationTime } from "../services/clock/investigation-clock.ts";
import { useLive } from "./use-live.ts";

/** Pinned to the wall: which case is open, and for how long the player has investigated it. */
export function CaseCard() {
  const active = useLive("case-card", () => cases.active());
  if (!active) return null;
  return (
    <section
      aria-label="Caso aberto"
      className="paper pointer-events-none absolute top-8 right-7 w-48 rotate-2 rounded-sm px-4 pt-7 pb-4 text-center text-sm shadow-xl shadow-black/40"
    >
      <span
        aria-hidden="true"
        className="absolute top-2 left-1/2 size-4 -translate-x-1/2 rounded-full bg-stamp shadow-sm shadow-black/50"
      />
      <h2 className="font-serif text-lg leading-6 font-bold wrap-anywhere">{active.title}</h2>
      <p className="mt-1 text-text-secondary">
        {active.status === "closed" ? "Caso encerrado" : "Tempo de investigação"}
      </p>
      <p className="font-mono font-semibold">{formatInvestigationTime(active.investigationMs)}</p>
    </section>
  );
}
