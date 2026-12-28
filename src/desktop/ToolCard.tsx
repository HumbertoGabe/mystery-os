import { Button } from "../shared/components/controls.tsx";
import type { ToolHelp } from "./application.ts";

/** Teaches a tool. It must never refer to the open case. */
export function ToolCard({ help, onClose }: { help: ToolHelp; onClose: () => void }) {
  return (
    <aside
      aria-label="Como usar"
      className="flex shrink-0 items-start gap-4 border-b border-border bg-elevated px-4 py-3 text-sm leading-5"
    >
      <div className="min-w-0 flex-1">
        <p>{help.does}</p>
        <p className="mt-1 text-text-secondary">{help.when}</p>
        <p className="mt-1 text-text-secondary">
          <span className="text-accent">Exemplo:</span> {help.example}
        </p>
      </div>
      <Button onClick={onClose}>Entendi</Button>
    </aside>
  );
}
