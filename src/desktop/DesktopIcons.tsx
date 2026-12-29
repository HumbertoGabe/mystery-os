import type { ComponentType, MouseEvent } from "react";
import { vfs } from "../services/vfs/workspace.ts";
import type { IconProps } from "../shared/components/icons.tsx";
import { WORKSTATION } from "../storage/database.ts";
import { useBadges, type AppBadge } from "./badges.ts";
import { openContextMenu } from "./ContextMenu.tsx";
import { openEntry, openMenuItems, propertiesMenuItem, trashEntry, typeOf } from "./entries.tsx";
import type { MenuItem } from "./Menu.tsx";
import { usePreferences } from "./preferences.ts";
import { arrangeShelves, SHELF_MARGIN } from "./shelves.ts";
import { useDesktop } from "./store.ts";
import { useLive } from "./use-live.ts";

type DesktopIconProps = {
  title: string;
  icon: ComponentType<IconProps>;
  badge?: AppBadge | undefined;
  onOpen: () => void;
  menu: () => MenuItem[];
};

function DesktopIcon({ title, icon: Icon, badge, onOpen, menu }: DesktopIconProps) {
  return (
    <button
      type="button"
      title={title}
      aria-description={badge?.description}
      onDoubleClick={onOpen}
      onClick={(event) => {
        // Zero clicks means the keyboard or a screen reader activated it.
        if (event.detail === 0) onOpen();
      }}
      onContextMenu={(event: MouseEvent) => {
        openContextMenu(event, menu());
      }}
      className="group pointer-events-auto relative flex min-h-0 flex-col items-center gap-4 self-start text-center text-sm leading-4 font-medium outline-none"
    >
      <Icon className="size-18 transition-transform group-hover:-translate-y-1 motion-reduce:transition-none" />
      {badge && (
        <span
          aria-hidden="true"
          className={`absolute top-0 right-3 min-w-6 rounded-full px-1.5 text-xs leading-6 font-bold ring-3 ring-room ${
            badge.isNews ? "bg-stamp text-white" : "bg-bar-active text-bar-active-text"
          }`}
        >
          {Math.min(badge.count, 99)}
        </span>
      )}
      <span className="line-clamp-2 max-w-full rounded px-1 wrap-anywhere group-[.is-wide]/shelves:bg-room/85 group-focus:bg-selected group-focus-visible:outline-2 group-focus-visible:outline-accent">
        {title}
      </span>
    </button>
  );
}

/** Applications first, then what is in the workstation's desktop folder. */
export function DesktopIcons() {
  const applications = useDesktop((state) => state.applications);
  const height = useDesktop((state) => state.area.height);
  const scale = usePreferences((state) => state.scale) / 100;
  const { open } = useDesktop.getState();
  const badges = useBadges();
  const files = useLive("desktop", () => vfs.list(WORKSTATION.desktopId));
  const listed = applications.filter(({ isListed }) => isListed);
  const entries = (files?.ok ? files.value : []).filter(({ isHidden }) => !isHidden);
  const { columns, lines, lineHeight } = arrangeShelves(
    listed.length + entries.length,
    height,
    scale,
  );
  return (
    <div
      role="group"
      aria-label="Ícones da área de trabalho"
      style={{
        top: SHELF_MARGIN,
        gridTemplateColumns: `repeat(${String(columns)}, 7rem)`,
        gridAutoRows: lineHeight,
      }}
      className={`group/shelves pointer-events-none absolute left-4 grid ${columns > 3 ? "is-wide" : ""}`}
    >
      {Array.from({ length: lines }, (_, line) => (
        <span
          key={line}
          aria-hidden="true"
          style={{ top: `calc(${String(line * lineHeight)}px + 4.5rem)` }}
          className="absolute inset-x-0 h-3 rounded-xs border-b-4 border-shelf-edge bg-shelf shadow-md shadow-black/30"
        />
      ))}
      {listed.map(({ id, title, icon }) => {
        const openApp = () => {
          open(id);
        };
        return (
          <DesktopIcon
            key={id}
            title={title}
            icon={icon}
            badge={badges[id]}
            onOpen={openApp}
            menu={() => [{ label: "Abrir", onSelect: openApp }]}
          />
        );
      })}
      {entries.map((entry) => (
        <DesktopIcon
          key={entry.id}
          title={entry.name}
          icon={typeOf(entry).icon}
          onOpen={() => {
            openEntry(entry);
          }}
          menu={() => [
            ...openMenuItems(entry),
            { label: "Mover para a lixeira", onSelect: () => void trashEntry(entry.id) },
            propertiesMenuItem(entry),
          ]}
        />
      ))}
    </div>
  );
}
