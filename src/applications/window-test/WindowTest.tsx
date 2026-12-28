import type { ApplicationProps } from "../../desktop/application.ts";
import { useDesktop } from "../../desktop/store.ts";

/** Temporary window for M1: several windows and live bounds. */
export function WindowTest({ windowId }: ApplicationProps) {
  const bounds = useDesktop((state) => state.windows[windowId]?.bounds);
  const { open } = useDesktop.getState();
  if (!bounds) return null;
  return (
    <div className="flex h-full flex-col items-start gap-4 p-4 text-sm">
      <dl className="grid grid-cols-[auto_auto] gap-x-6 gap-y-1 tabular-nums">
        <dt className="text-text-secondary">Posição</dt>
        <dd>
          {Math.round(bounds.x)}, {Math.round(bounds.y)}
        </dd>
        <dt className="text-text-secondary">Tamanho</dt>
        <dd>
          {Math.round(bounds.width)} × {Math.round(bounds.height)}
        </dd>
      </dl>
      <button
        type="button"
        onClick={() => {
          open("window-test");
        }}
        className="rounded bg-accent px-3 py-1.5 font-medium text-background hover:bg-accent/85"
      >
        Abrir outra janela
      </button>
    </div>
  );
}
