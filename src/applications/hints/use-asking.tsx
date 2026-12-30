import { useState, type ReactNode } from "react";
import type { HintLevel } from "../../case-engine/hints.ts";
import { hints } from "../../case-engine/workspace.ts";
import { reportStorageFailure } from "../../desktop/report-error.ts";
import { ConfirmDialog } from "../../shared/components/ConfirmDialog.tsx";

type Asking = {
  ask: (questionId: string, level: HintLevel | null) => void;
  /** Goes inside the window, which must be positioned. */
  dialog: ReactNode;
};

/** Gives the next hint of a question, after a confirmation when it is the answer. */
export function useAsking(caseId: string): Asking {
  const [confirmingId, setConfirmingId] = useState<string | null>(null);
  const take = (questionId: string) => {
    hints.take(caseId, questionId).catch(reportStorageFailure);
  };
  return {
    ask: (questionId, level) => {
      if (level === 3) setConfirmingId(questionId);
      else take(questionId);
    },
    dialog: confirmingId !== null && (
      <ConfirmDialog
        label="Confirmar dica"
        text="A próxima dica entrega a resposta deste ponto."
        detail="As duas primeiras continuam aqui, se você quiser tentar mais um pouco."
        action="Quero a resposta"
        onConfirm={() => {
          take(confirmingId);
        }}
        onClose={() => {
          setConfirmingId(null);
        }}
      />
    ),
  };
}
