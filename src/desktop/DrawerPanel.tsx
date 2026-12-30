import { useCallback, useEffect, useRef, useState } from "react";
import { PinIcon } from "../shared/components/icons.tsx";
import type { Application } from "./application.ts";
import { Badge } from "./Badge.tsx";
import type { Badges } from "./badges.ts";
import type { Drawer, DrawerId } from "./drawers.ts";
import { setPreferences, usePreferences } from "./preferences.ts";
import { useDesktop } from "./store.ts";
import { useDismiss } from "./use-dismiss.ts";

export function togglePin(appId: string): void {
  const { pinnedApps } = usePreferences.getState();
  setPreferences({
    pinnedApps: pinnedApps.includes(appId)
      ? pinnedApps.filter((id) => id !== appId)
      : [...pinnedApps, appId],
  });
}

type DrawerPanelProps = {
  drawer: Drawer<Application>;
  badges: Badges;
  onClose: () => void;
};

/** An open drawer: each tool with what it is for. */
export function DrawerPanel({ drawer, badges, onClose }: DrawerPanelProps) {
  const { id: drawerId, title: drawerTitle, apps } = drawer;
  const ref = useRef<HTMLElement>(null);
  const [previousFocus] = useState(() => document.activeElement);
  const pinnedApps = usePreferences((state) => state.pinnedApps);
  const isTrigger = useCallback((target: Element) => isDrawerIcon(target, drawerId), [drawerId]);
  useDismiss(ref, onClose, isTrigger);

  useEffect(() => {
    ref.current?.querySelector("button")?.focus();
  }, []);

  return (
    <section
      ref={ref}
      aria-label={`Gaveta ${drawerTitle}`}
      onKeyDown={(event) => {
        if (event.key !== "Escape") return;
        if (previousFocus instanceof HTMLElement) previousFocus.focus({ preventScroll: true });
        onClose();
      }}
      onContextMenu={(event) => {
        event.preventDefault();
        event.stopPropagation();
      }}
      className="menu max-h-full overflow-auto rounded-xl border-2 border-frame bg-surface p-3 shadow-2xl shadow-black/50"
    >
      <h2 className="px-2 pb-1.5 font-serif text-lg font-bold">{drawerTitle}</h2>
      <ul className={`grid gap-1 ${apps.length > 5 ? "grid-cols-2" : ""}`}>
        {apps.map(({ id, title, purpose, icon: Icon }) => {
          const badge = badges[id]?.isNews ? badges[id] : undefined;
          const isPinned = pinnedApps.includes(id);
          const pinLabel = isPinned ? `Tirar ${title} da mesa` : `Deixar ${title} na mesa`;
          return (
            <li key={id} className="flex items-center rounded-lg hover:bg-elevated">
              <button
                type="button"
                aria-label={title}
                aria-description={badge ? `${purpose}. ${badge.description}` : purpose}
                onClick={() => {
                  onClose();
                  useDesktop.getState().open(id);
                }}
                className="flex min-w-0 flex-1 items-center gap-3 rounded-lg px-2 py-1.5 text-left text-sm"
              >
                <Icon className="size-10 shrink-0" />
                <span className="min-w-0 flex-1">
                  <span className="block font-semibold">{title}</span>
                  <span className="block leading-4 text-text-secondary">{purpose}</span>
                </span>
                {badge && <Badge badge={badge} />}
              </button>
              <button
                type="button"
                aria-label={pinLabel}
                title={pinLabel}
                aria-pressed={isPinned}
                onClick={() => {
                  togglePin(id);
                }}
                className="mr-1 grid size-9 shrink-0 place-content-center rounded-lg text-text-secondary hover:text-text-primary aria-pressed:text-accent"
              >
                <PinIcon className={`size-5 ${isPinned ? "fill-current" : ""}`} />
              </button>
            </li>
          );
        })}
      </ul>
    </section>
  );
}

/** Marks the icon that opens the drawer, which is in another layer. */
export const drawerIconProps = (id: DrawerId) => ({ "data-drawer": id });
const isDrawerIcon = (target: Element, id: DrawerId) =>
  target.closest(`[data-drawer="${id}"]`) !== null;
