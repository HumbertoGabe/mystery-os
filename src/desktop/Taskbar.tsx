import { DeskIcon, MutedIcon, SearchIcon, SpeakerIcon } from "../shared/components/icons.tsx";
import { BrandObject, LanternObject } from "../shared/components/objects.tsx";
import { applicationIds } from "./application.ts";
import { Badge } from "./Badge.tsx";
import type { AppBadge, Badges } from "./badges.ts";
import { Clock } from "./Clock.tsx";
import { openContextMenu } from "./ContextMenu.tsx";
import { useHasStamp } from "./notifications.tsx";
import { setPreferences, usePreferences } from "./preferences.ts";
import { isAnyWindowVisible, TASKBAR_HEIGHT, useDesktop } from "./store.ts";
import { PINNED, taskbarSlots } from "./taskbar-order.ts";
import { windowMenu } from "./window-menu.ts";

type TaskbarProps = {
  isStartOpen: boolean;
  onToggleStart: () => void;
  badges: Badges;
  /** Everything new together. */
  news: AppBadge | undefined;
};

export function Taskbar({ isStartOpen, onToggleStart, badges, news }: TaskbarProps) {
  const windows = useDesktop((state) => state.windows);
  const focusedId = useDesktop((state) => state.focusedId);
  const applications = useDesktop((state) => state.applications);
  const hasStamp = useHasStamp();
  const isMuted = usePreferences((state) => state.isMuted);
  const isDeskHidden = useDesktop(isAnyWindowVisible);
  const { open, focus, minimize, minimizeAll } = useDesktop.getState();
  const slots = taskbarSlots(Object.values(windows));
  const newsOf = (appId: string) => (badges[appId]?.isNews ? badges[appId] : undefined);

  return (
    <nav
      aria-label="Barra de tarefas"
      style={{ height: TASKBAR_HEIGHT }}
      className="absolute inset-x-0 bottom-0 flex items-center gap-2 border-t border-border bg-bar px-2"
    >
      <button
        type="button"
        data-opens-start
        aria-label="Menu iniciar"
        title="Menu iniciar"
        aria-description={news?.description}
        aria-haspopup="menu"
        aria-expanded={isStartOpen}
        onClick={onToggleStart}
        className={`relative grid size-11 shrink-0 place-content-center rounded-xl hover:bg-elevated ${
          isStartOpen ? "bg-elevated" : ""
        }`}
      >
        <BrandObject className="size-8" />
        {news && <Badge badge={news} className="absolute -top-1 -right-1.5 ring-2 ring-bar" />}
      </button>
      <button
        type="button"
        data-opens-start
        aria-label="Achar ferramenta"
        title="Achar ferramenta"
        aria-haspopup="menu"
        aria-expanded={isStartOpen}
        onClick={onToggleStart}
        className="flex h-11 shrink-0 items-center gap-2 rounded-xl px-3 text-sm font-medium hover:bg-elevated"
      >
        <SearchIcon className="size-5" />
        <span className="max-2xl:hidden">Achar ferramenta</span>
      </button>
      <button
        type="button"
        aria-label="Mostrar a mesa"
        title="Mostrar a mesa"
        disabled={!isDeskHidden}
        onClick={minimizeAll}
        className="grid size-11 shrink-0 place-content-center rounded-xl enabled:hover:bg-elevated disabled:opacity-35"
      >
        <DeskIcon className="size-6" />
      </button>
      <ul aria-label="Acesso rápido" className="flex shrink-0 gap-0.5">
        {slots.slice(0, PINNED.length).map(({ appId, windowId }) => {
          const application = applications.find(({ id }) => id === appId);
          if (!application) return null;
          const { title, icon: Icon } = application;
          const window = windowId === undefined ? undefined : windows[windowId];
          const isActive = window !== undefined && windowId === focusedId;
          const badge = newsOf(appId);
          return (
            <li key={appId}>
              <button
                type="button"
                aria-label={title}
                title={title}
                aria-current={isActive}
                aria-description={badge?.description}
                onClick={() => {
                  if (isActive) minimize(window.id);
                  else open(appId);
                }}
                onContextMenu={(event) => {
                  const openItem = {
                    label: "Abrir",
                    onSelect: () => {
                      open(appId);
                    },
                  };
                  openContextMenu(event, window ? windowMenu(window) : [openItem]);
                }}
                className={`relative grid size-11 place-content-center rounded-xl ${
                  isActive ? "bg-bar-active" : "hover:bg-elevated"
                } ${hasStamp && appId === applicationIds.evidence ? "pulse ring-2 ring-accent" : ""}`}
              >
                <Icon className="size-8" />
                {window && !isActive && (
                  <span
                    aria-hidden="true"
                    className="absolute inset-x-3.5 bottom-0.5 h-0.75 rounded-full bg-accent"
                  />
                )}
                {badge && (
                  <Badge badge={badge} className="absolute -top-1 -right-0.5 ring-2 ring-bar" />
                )}
              </button>
            </li>
          );
        })}
      </ul>
      <span aria-hidden="true" className="h-7 w-px shrink-0 bg-border" />
      <ul aria-label="Janelas abertas" className="flex min-w-0 flex-1 gap-2">
        {slots.slice(PINNED.length).map(({ appId, windowId = "" }) => {
          const window = windows[windowId];
          if (!window) return null;
          const isActive = windowId === focusedId;
          const badge = newsOf(appId);
          const Icon = applications.find(({ id }) => id === appId)?.icon;
          return (
            <li key={windowId} className="arrive max-w-52 min-w-0 flex-1">
              <button
                type="button"
                title={window.title}
                aria-current={isActive}
                aria-description={badge?.description}
                onClick={() => {
                  if (isActive) minimize(windowId);
                  else focus(windowId);
                }}
                onContextMenu={(event) => {
                  openContextMenu(event, windowMenu(window));
                }}
                className={`flex h-11 w-full items-center gap-2.5 rounded-xl px-3 text-sm ${
                  isActive
                    ? "bg-bar-active font-semibold text-bar-active-text"
                    : "bg-title text-text-primary hover:bg-elevated"
                }`}
              >
                {Icon && <Icon className="size-6 shrink-0" />}
                <span className="min-w-0 flex-1 truncate text-left">{window.title}</span>
                {badge && <Badge badge={badge} />}
              </button>
            </li>
          );
        })}
      </ul>
      <button
        type="button"
        title="Pedir uma dica"
        onClick={() => {
          open(applicationIds.hints);
        }}
        className="flex h-11 shrink-0 items-center gap-2 rounded-xl px-3 text-sm font-medium hover:bg-elevated"
      >
        <LanternObject className="size-7" />
        Preso?
      </button>
      <button
        type="button"
        aria-label={isMuted ? "Ligar o som" : "Desligar o som"}
        title={isMuted ? "Ligar o som" : "Desligar o som"}
        onClick={() => {
          setPreferences({ isMuted: !isMuted });
        }}
        className="grid size-11 shrink-0 place-content-center rounded-xl hover:bg-elevated"
      >
        {isMuted ? <MutedIcon className="size-5" /> : <SpeakerIcon className="size-5" />}
      </button>
      <Clock />
    </nav>
  );
}
