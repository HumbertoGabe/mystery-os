import type { ApplicationProps } from "../../desktop/application.ts";
import { notify } from "../../desktop/notifications.tsx";
import { useDesktop } from "../../desktop/store.ts";

/** Temporary window for M1: unsaved text and notifications. */
export function TextTest({ windowId }: ApplicationProps) {
  const text = useDesktop((state) => state.drafts[windowId] ?? "");
  const { setDraft } = useDesktop.getState();
  return (
    <div className="flex h-full flex-col gap-3 p-4 text-sm">
      <label htmlFor={`text-${windowId}`} className="text-text-secondary">
        Texto
      </label>
      <textarea
        id={`text-${windowId}`}
        value={text}
        onChange={(event) => {
          setDraft(windowId, event.target.value);
        }}
        className="min-h-0 flex-1 resize-none rounded border border-border bg-background p-3 leading-6 select-text"
      />
      <button
        type="button"
        onClick={() => {
          notify("Notificação de teste", "Este aviso some sozinho em alguns segundos.");
        }}
        className="self-start rounded bg-accent px-3 py-1.5 font-medium text-background hover:bg-accent/85"
      >
        Enviar notificação
      </button>
    </div>
  );
}
