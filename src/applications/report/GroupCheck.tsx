import { useState } from "react";
import type { VisibleGroup } from "../../case-engine/report-types.ts";
import { reports } from "../../case-engine/workspace.ts";
import { reportStorageFailure } from "../../desktop/report-error.ts";
import { Button } from "../../shared/components/controls.tsx";

type GroupCheckProps = {
  caseId: string;
  group: VisibleGroup;
  /** Of its questions, from the smallest. */
  numbers: number[];
};

const explanations: Record<VisibleGroup["state"], string> = {
  incomplete: "Responda a todos e anexe ao menos uma evidência em cada um para conferir.",
  ready: "O jogo diz só se o conjunto inteiro se sustenta. Se não, você precisará de algo novo.",
  unchanged:
    "O conjunto não se sustenta. Para conferir de novo, mude uma resposta e anexe uma evidência que ainda não usou aqui.",
  confirmed: "O conjunto se sustenta.",
};

/** Sits after the last question of the group. */
export function GroupCheck({ caseId, group, numbers }: GroupCheckProps) {
  const [isBusy, setIsBusy] = useState(false);
  const name = `Quesitos ${numbers.slice(0, -1).join(", ")} e ${String(numbers.at(-1))}`;
  return (
    <section
      aria-label={`${name}, em conjunto`}
      className="my-4 flex items-center gap-4 rounded-sm border-2 border-dashed border-border px-4 py-3"
    >
      <div className="min-w-0 flex-1">
        <p className="font-semibold">{name}, em conjunto</p>
        <p role="status" className={group.state === "confirmed" ? "text-success" : "text-text-secondary"}>
          {explanations[group.state]}
        </p>
      </div>
      {group.state !== "confirmed" && (
        <Button
          disabled={group.state !== "ready" || isBusy}
          onClick={() => {
            setIsBusy(true);
            reports
              .checkGroup(caseId, group.id)
              .catch(reportStorageFailure)
              .finally(() => {
                setIsBusy(false);
              });
          }}
        >
          {isBusy ? "Conferindo…" : "Conferir juntos"}
        </Button>
      )}
    </section>
  );
}
