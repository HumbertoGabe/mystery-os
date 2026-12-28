import type { RefObject } from "react";
import { BrandIcon } from "../shared/components/icons.tsx";
import { Clock } from "./Clock.tsx";
import { openContextMenu } from "./ContextMenu.tsx";
import { TASKBAR_HEIGHT, useDesktop } from "./store.ts";
import { windowMenu } from "./window-menu.ts";

type TaskbarProps = {
  startRef: RefObject<HTMLButtonElement | null>;
  isStartOpen: boolean;
  onToggleStart: () => void;
};

export function Taskbar({ startRef, isStartOpen, onToggleStart }: TaskbarProps) {
  const windows = useDesktop((state) => state.windows);
  const focusedId = useDesktop((state) => state.focusedId);
  const applications = useDesktop((state) => state.applications);
  const { focus, minimize } = useDesktop.getState();

  return (
    <nav
      aria-label="Barra de tarefas"
      style={{ height: TASKBAR_HEIGHT }}
      className="absolute inset-x-0 bottom-0 flex items-center gap-2 bg-surface px-2 shadow-[0_-1px_0_var(--color-border)]"
    >
      <button
        ref={startRef}
        type="button"
        aria-label="Menu iniciar"
        title="Menu iniciar"
        aria-haspopup="menu"
        aria-expanded={isStartOpen}
        onClick={onToggleStart}
        className={`grid size-9 shrink-0 place-content-center rounded-md text-accent hover:bg-elevated ${
          isStartOpen ? "bg-elevated" : ""
        }`}
      >
        <BrandIcon className="size-6" />
      </button>
      <ul className="flex min-w-0 flex-1 gap-1">
        {Object.values(windows).map((window) => {
          const isActive = window.id === focusedId;
          const Icon = applications.find(({ id }) => id === window.appId)?.icon;
          return (
            <li key={window.id} className="max-w-48 min-w-0 flex-1">
              <button
                type="button"
                title={window.title}
                aria-current={isActive}
                onClick={() => {
                  if (isActive) minimize(window.id);
                  else focus(window.id);
                }}
                onContextMenu={(event) => {
                  openContextMenu(event, windowMenu(window));
                }}
                className={`flex h-9 w-full items-center gap-2 rounded-md px-3 text-sm hover:bg-elevated ${
                  isActive
                    ? "bg-elevated shadow-[inset_0_-2px_0_var(--color-accent)]"
                    : "text-text-secondary"
                }`}
              >
                {Icon && <Icon className="size-4 shrink-0" />}
                <span className="truncate">{window.title}</span>
              </button>
            </li>
          );
        })}
      </ul>
      <Clock />
    </nav>
  );
}
