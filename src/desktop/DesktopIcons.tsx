import type { ComponentType, MouseEvent } from "react";
import { vfs } from "../services/vfs/workspace.ts";
import type { IconProps } from "../shared/components/icons.tsx";
import { WORKSTATION } from "../storage/database.ts";
import { openContextMenu } from "./ContextMenu.tsx";
import {
  openEntry,
  openMenuItems,
  propertiesMenuItem,
  trashEntry,
  typeOf,
} from "./entries.tsx";
import type { MenuItem } from "./Menu.tsx";
import { useDesktop } from "./store.ts";
import { useLive } from "./use-live.ts";

type DesktopIconProps = {
  title: string;
  icon: ComponentType<IconProps>;
  onOpen: () => void;
  menu: () => MenuItem[];
};

function DesktopIcon({ title, icon: Icon, onOpen, menu }: DesktopIconProps) {
  return (
    <button
      type="button"
      title={title}
      onDoubleClick={onOpen}
      onClick={(event) => {
        // Zero clicks means the keyboard or a screen reader activated it.
        if (event.detail === 0) onOpen();
      }}
      onContextMenu={(event: MouseEvent) => {
        openContextMenu(event, menu());
      }}
      className="pointer-events-auto flex w-24 flex-col items-center gap-2 rounded-md px-1 py-2 text-center text-xs hover:bg-elevated/60 focus:bg-elevated"
    >
      <Icon className="size-9 text-accent" />
      <span className="line-clamp-2 w-full wrap-anywhere">{title}</span>
    </button>
  );
}

/** Applications first, then what is in the workstation's desktop folder. */
export function DesktopIcons() {
  const applications = useDesktop((state) => state.applications);
  const { open } = useDesktop.getState();
  const files = useLive("desktop", () => vfs.list(WORKSTATION.desktopId));
  return (
    <div
      role="group"
      aria-label="Ícones da área de trabalho"
      className="pointer-events-none absolute inset-4 flex flex-col flex-wrap content-start gap-2"
    >
      {applications
        .filter(({ isListed }) => isListed)
        .map(({ id, title, icon }) => (
          <DesktopIcon
            key={id}
            title={title}
            icon={icon}
            onOpen={() => {
              open(id);
            }}
            menu={() => [
              {
                label: "Abrir",
                onSelect: () => {
                  open(id);
                },
              },
            ]}
          />
        ))}
      {(files?.ok ? files.value : [])
        .filter(({ isHidden }) => !isHidden)
        .map((entry) => (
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
