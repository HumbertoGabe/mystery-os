import { useCallback, useRef, useState } from "react";
import { ContextMenu, openContextMenu } from "./ContextMenu.tsx";
import { Menu } from "./Menu.tsx";
import { Notifications } from "./notifications.tsx";
import { isAnyWindowVisible, TASKBAR_HEIGHT, useDesktop } from "./store.ts";
import { Taskbar } from "./Taskbar.tsx";
import { Wallpaper } from "./Wallpaper.tsx";
import { Window } from "./Window.tsx";

function DesktopIcons() {
  const applications = useDesktop((state) => state.applications);
  const { open } = useDesktop.getState();
  return (
    <div
      role="group"
      aria-label="Ícones da área de trabalho"
      className="absolute top-4 left-4 flex flex-col gap-2"
    >
      {applications.map(({ id, title, icon: Icon }) => (
        <button
          key={id}
          type="button"
          onDoubleClick={() => {
            open(id);
          }}
          onClick={(event) => {
            // Zero clicks means the keyboard or a screen reader activated it.
            if (event.detail === 0) open(id);
          }}
          onContextMenu={(event) => {
            openContextMenu(event, [
              {
                label: "Abrir",
                onSelect: () => {
                  open(id);
                },
              },
            ]);
          }}
          className="flex w-24 flex-col items-center gap-2 rounded-md px-1 py-2 text-center text-xs hover:bg-elevated/60 focus:bg-elevated"
        >
          <Icon className="size-9 text-accent" />
          {title}
        </button>
      ))}
    </div>
  );
}

function Windows() {
  const windows = useDesktop((state) => state.windows);
  const applications = useDesktop((state) => state.applications);
  // Rendered in opening order and layered with z-index: moving a DOM node would drop its focus.
  return Object.values(windows).map((window) => {
    const application = applications.find(({ id }) => id === window.appId);
    return application && <Window key={window.id} window={window} application={application} />;
  });
}

export function Desktop() {
  const [isStartOpen, setIsStartOpen] = useState(false);
  const startRef = useRef<HTMLButtonElement>(null);
  const applications = useDesktop((state) => state.applications);
  const { open, unfocus, minimizeAll } = useDesktop.getState();

  const closeStart = useCallback(() => {
    setIsStartOpen(false);
  }, []);

  return (
    <div
      onContextMenu={(event) => {
        openContextMenu(event, [
          {
            label: "Abrir menu iniciar",
            onSelect: () => {
              setIsStartOpen(true);
            },
          },
          {
            label: "Minimizar todas as janelas",
            isDisabled: !isAnyWindowVisible(useDesktop.getState()),
            onSelect: minimizeAll,
          },
        ]);
      }}
      className="fixed inset-0 overflow-clip select-none"
    >
      <main
        aria-label="Área de trabalho"
        style={{ bottom: TASKBAR_HEIGHT }}
        className="absolute inset-x-0 top-0"
      >
        <div className="absolute inset-0" onPointerDown={unfocus}>
          <Wallpaper />
          <DesktopIcons />
        </div>
        {/* Keeps window layers below the taskbar, menus and notifications. */}
        <div className="absolute isolate">
          <Windows />
        </div>
      </main>
      <Taskbar
        startRef={startRef}
        isStartOpen={isStartOpen}
        onToggleStart={() => {
          setIsStartOpen((current) => !current);
        }}
      />
      <div style={{ bottom: TASKBAR_HEIGHT }} className="pointer-events-none absolute inset-x-0 top-0">
        <Notifications />
        {isStartOpen && (
          <div className="pointer-events-auto absolute bottom-2 left-2 w-72">
            <Menu
              label="Menu iniciar"
              triggerRef={startRef}
              onClose={closeStart}
              items={applications.map(({ id, title, icon }) => ({
                label: title,
                icon,
                onSelect: () => {
                  open(id);
                },
              }))}
            />
          </div>
        )}
        <div className="pointer-events-auto">
          <ContextMenu />
        </div>
      </div>
    </div>
  );
}
