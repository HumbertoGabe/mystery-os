import type { RefObject } from "react";
import { BrandObject } from "../shared/components/objects.tsx";
import { Clock } from "./Clock.tsx";
import { openContextMenu } from "./ContextMenu.tsx";
import { useHasStamp } from "./notifications.tsx";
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
  const hasStamp = useHasStamp();
  const { focus, minimize } = useDesktop.getState();

  return (
    <nav
      aria-label="Barra de tarefas"
      style={{ height: TASKBAR_HEIGHT }}
      className="absolute inset-x-0 bottom-0 flex items-center gap-2 border-t border-border bg-bar px-2"
    >
      <button
        ref={startRef}
        type="button"
        aria-label="Menu iniciar"
        title="Menu iniciar"
        aria-haspopup="menu"
        aria-expanded={isStartOpen}
        onClick={onToggleStart}
        className={`grid size-11 shrink-0 place-content-center rounded-xl hover:bg-elevated ${
          isStartOpen ? "bg-elevated" : ""
        }`}
      >
        <BrandObject className="size-8" />
      </button>
      <ul className="flex min-w-0 flex-1 gap-2">
        {Object.values(windows).map((window) => {
          const isActive = window.id === focusedId;
          const Icon = applications.find(({ id }) => id === window.appId)?.icon;
          return (
            <li key={window.id} className="max-w-52 min-w-0 flex-1">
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
                className={`flex h-11 w-full items-center gap-2.5 rounded-xl px-3 text-sm ${
                  isActive
                    ? "bg-bar-active font-semibold text-bar-active-text"
                    : "bg-title text-text-primary hover:bg-elevated"
                } ${hasStamp && window.appId === "evidence" ? "pulse ring-2 ring-accent" : ""}`}
              >
                {Icon && <Icon className="size-6 shrink-0" />}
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
