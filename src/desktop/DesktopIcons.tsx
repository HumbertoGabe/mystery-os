import type { ComponentType, MouseEvent, ReactNode } from "react";
import { vfs } from "../services/vfs/workspace.ts";
import type { IconProps } from "../shared/components/icons.tsx";
import { WORKSTATION } from "../storage/database.ts";
import { Badge } from "./Badge.tsx";
import { totalNews, type AppBadge, type Badges } from "./badges.ts";
import type { Application } from "./application.ts";
import { openContextMenu } from "./ContextMenu.tsx";
import { drawerIconProps, togglePin } from "./DrawerPanel.tsx";
import { arrangeDesk, type Drawer, type DrawerId } from "./drawers.ts";
import { openEntry, openMenuItems, propertiesMenuItem, trashEntry, typeOf } from "./entries.tsx";
import type { MenuItem } from "./Menu.tsx";
import { useOpening } from "./opening.ts";
import { usePreferences } from "./preferences.ts";
import { arrangeShelves, SHELF_MARGIN } from "./shelves.ts";
import { useDesktop } from "./store.ts";
import { useListedApplications } from "./use-listed.ts";
import { useLive } from "./use-live.ts";

type DesktopIconProps = {
  title: string;
  art: ReactNode;
  badge?: AppBadge | undefined;
  onOpen: () => void;
  menu: () => MenuItem[];
  /** Only for a drawer. */
  drawer?: { id: DrawerId; isOpen: boolean };
};

const artStyle = "size-18 transition-transform group-hover:-translate-y-1 motion-reduce:transition-none";
const drawn = (Icon: ComponentType<IconProps>) => <Icon className={artStyle} />;

/** A drawer left ajar, with some of its tools showing. */
function DrawerArt({ apps }: { apps: Application[] }) {
  return (
    <span aria-hidden="true" className={`relative block ${artStyle}`}>
      <span className="absolute inset-x-1.5 top-2 flex justify-center -space-x-1.5">
        {apps.slice(0, 3).map(({ id, icon: Icon }) => (
          <Icon key={id} className="size-8" />
        ))}
      </span>
      <span className="absolute inset-x-0 bottom-0 grid h-10 place-content-center rounded-md border-2 border-shelf-edge bg-shelf">
        <span className="h-3 w-7 rounded-full border-2 border-frame bg-shelf-edge" />
      </span>
    </span>
  );
}

function DesktopIcon({ title, art, badge, onOpen, menu, drawer }: DesktopIconProps) {
  const opening = useOpening();
  return (
    <button
      type="button"
      title={title}
      aria-description={badge?.description}
      {...(drawer && { ...drawerIconProps(drawer.id), "aria-expanded": drawer.isOpen })}
      {...opening(onOpen)}
      onContextMenu={(event: MouseEvent) => {
        openContextMenu(event, menu());
      }}
      className="group pointer-events-auto relative flex min-h-0 flex-col items-center gap-4 self-start text-center text-sm leading-4 font-medium outline-none"
    >
      {art}
      {badge && <Badge badge={badge} className="absolute top-0 right-3 ring-3 ring-room" />}
      <span className="line-clamp-2 max-w-full rounded px-1 wrap-anywhere group-[.is-wide]/shelves:bg-room/85 group-focus:bg-selected group-focus-visible:outline-2 group-focus-visible:outline-accent">
        {title}
      </span>
    </button>
  );
}

type DesktopIconsProps = {
  badges: Badges;
  openDrawer: DrawerId | null;
  onToggleDrawer: (id: DrawerId) => void;
};

const newsIn = (badges: Badges, { apps }: Drawer<Application>) =>
  totalNews(Object.fromEntries(apps.map(({ id }) => [id, badges[id]])));

/** What every case needs, the drawers, what the player pinned, and the files of the desktop folder. */
export function DesktopIcons({ badges, openDrawer, onToggleDrawer }: DesktopIconsProps) {
  const listed = useListedApplications();
  const height = useDesktop((state) => state.area.height);
  const scale = usePreferences((state) => state.scale) / 100;
  const pinnedApps = usePreferences((state) => state.pinnedApps);
  const { core, drawers, pinned } = arrangeDesk(listed, pinnedApps);
  const { open } = useDesktop.getState();
  const files = useLive("desktop", () => vfs.list(WORKSTATION.desktopId));
  const entries = (files?.ok ? files.value : []).filter(({ isHidden }) => !isHidden);
  const { columns, lines, lineHeight } = arrangeShelves(
    core.length + drawers.length + pinned.length + entries.length,
    height,
    scale,
  );
  const appIcon = ({ id, title, icon }: Application, more: MenuItem[] = []) => {
    const openApp = () => {
      open(id);
    };
    return (
      <DesktopIcon
        key={id}
        title={title}
        art={drawn(icon)}
        badge={badges[id]}
        onOpen={openApp}
        menu={() => [{ label: "Abrir", onSelect: openApp }, ...more]}
      />
    );
  };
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
      {core.map((application) => appIcon(application))}
      {drawers.map((drawer) => {
        const { id, title, apps } = drawer;
        const toggle = () => {
          onToggleDrawer(id);
        };
        return (
          <DesktopIcon
            key={`drawer:${id}`}
            title={title}
            art={<DrawerArt apps={apps} />}
            badge={newsIn(badges, drawer)}
            drawer={{ id, isOpen: id === openDrawer }}
            onOpen={toggle}
            menu={() => [{ label: "Abrir gaveta", onSelect: toggle }]}
          />
        );
      })}
      {pinned.map((application) =>
        appIcon(application, [
          {
            label: "Tirar da mesa",
            onSelect: () => {
              togglePin(application.id);
            },
          },
        ]),
      )}
      {entries.map((entry) => (
        <DesktopIcon
          key={entry.id}
          title={entry.name}
          art={drawn(typeOf(entry).icon)}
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
