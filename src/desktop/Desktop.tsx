import { useCallback, useEffect, useRef, useState } from "react";
import { totalNews, useBadges } from "./badges.ts";
import { CaseCard } from "./CaseCard.tsx";
import { CaseNotices } from "./CaseNotices.tsx";
import { ContextMenu, openContextMenu } from "./ContextMenu.tsx";
import { DesktopIcons } from "./DesktopIcons.tsx";
import { Menu } from "./Menu.tsx";
import { MiniGameDialog } from "./minigames/MiniGameDialog.tsx";
import { Notifications } from "./notifications.tsx";
import { guardSecondClicks } from "./opening.ts";
import { listenToShortcuts } from "./shortcuts.ts";
import { StuckNudge } from "./StuckNudge.tsx";
import { SnapPreview } from "./SnapPreview.tsx";
import { isAnyWindowVisible, TASKBAR_HEIGHT, useDesktop } from "./store.ts";
import { RoomSound } from "./sound/RoomSound.tsx";
import { useListedApplications } from "./use-listed.ts";
import { Taskbar } from "./Taskbar.tsx";
import { Dimmer, Wallpaper } from "./Wallpaper.tsx";
import { Window } from "./Window.tsx";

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
  const listed = useListedApplications();
  const { open, unfocus, minimizeAll } = useDesktop.getState();
  const badges = useBadges();

  useEffect(guardSecondClicks, []);

  const closeStart = useCallback(() => {
    setIsStartOpen(false);
  }, []);

  useEffect(
    () =>
      listenToShortcuts(() => {
        setIsStartOpen((current) => !current);
      }),
    [],
  );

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
          <DesktopIcons badges={badges} />
          <CaseCard />
          <Dimmer />
        </div>
        {/* Keeps window layers below the taskbar, menus and notifications. */}
        <div className="pointer-events-none absolute inset-0 isolate *:pointer-events-auto">
          <Windows />
          <SnapPreview />
        </div>
      </main>
      <Taskbar
        startRef={startRef}
        isStartOpen={isStartOpen}
        badges={badges}
        news={totalNews(badges)}
        onToggleStart={() => {
          setIsStartOpen((current) => !current);
        }}
      />
      <div
        style={{ bottom: TASKBAR_HEIGHT }}
        className="pointer-events-none absolute inset-x-0 top-0"
      >
        <CaseNotices />
        <StuckNudge />
        <Notifications />
        {isStartOpen && (
          <div className="pointer-events-auto absolute bottom-3 left-3 w-132 max-w-[calc(100vw-1.5rem)]">
            <Menu
              label="Menu iniciar"
              columns={2}
              triggerRef={startRef}
              onClose={closeStart}
              items={listed.map(({ id, title, icon }) => ({
                  label: title,
                  icon,
                  badge: badges[id]?.isNews ? badges[id] : undefined,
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
      <MiniGameDialog />
      <RoomSound />
    </div>
  );
}
