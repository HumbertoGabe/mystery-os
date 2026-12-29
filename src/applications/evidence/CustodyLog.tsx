import { formatInvestigationTime } from "../../services/clock/investigation-clock.ts";
import type { CustodyAction, CustodyLine } from "../../services/evidence/types.ts";
import type { ToolId } from "../../case-engine/schemas.ts";

const actionLabels: Record<CustodyAction, string> = {
  collected: "Coletado como evidência",
  hashed: "Hash SHA-256 calculado",
  copied: "Copiado para a estação de trabalho",
  extracted: "Extraído do arquivo de origem",
  decrypted: "Aberto com senha",
  recovered: "Recuperado depois de apagado",
  analyzed: "Analisado",
  reported: "Anexado ao laudo",
};

export const toolLabels: Record<ToolId, string> = {
  hash: "Calculadora de hash",
  hex: "Visualizador hexadecimal",
  signature: "Assinatura",
  strings: "Textos do arquivo",
  metadata: "Metadados",
  decoder: "Decodificador",
  compare: "Comparador",
};

export function CustodyLog({ log }: { log: CustodyLine[] }) {
  return (
    <ol className="flex flex-col gap-1 text-xs">
      {log.map(({ sequence, action, tool, itemName, investigationMs }) => (
        <li key={sequence} className="flex gap-3">
          <span className="w-7 shrink-0 text-right text-text-secondary tabular-nums">
            {sequence}
          </span>
          <span className="shrink-0 font-mono text-text-secondary">
            {formatInvestigationTime(investigationMs)}
          </span>
          <span className="wrap-anywhere">
            {actionLabels[action]}
            {tool && ` com ${toolLabels[tool]}`}: {itemName}
          </span>
        </li>
      ))}
    </ol>
  );
}
