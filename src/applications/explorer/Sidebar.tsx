import type { ComponentType } from "react";
import { useLive } from "../../desktop/use-live.ts";
import { vfs } from "../../services/vfs/workspace.ts";
import {
  ComputerIcon,
  DeviceIcon,
  FolderIcon,
  TrashIcon,
  type IconProps,
} from "../../shared/components/icons.tsx";
import { WORKSTATION } from "../../storage/database.ts";
import { TRASH_ID, TRASH_NAME } from "./locations.ts";

type Place = { id: string; name: string; icon: ComponentType<IconProps> };

const workstationPlaces: Place[] = [
  { id: WORKSTATION.rootId, name: "Estação de trabalho", icon: ComputerIcon },
  { id: WORKSTATION.desktopId, name: "Área de trabalho", icon: FolderIcon },
  { id: WORKSTATION.documentsId, name: "Documentos", icon: FolderIcon },
  { id: WORKSTATION.casesId, name: "Casos", icon: FolderIcon },
  { id: TRASH_ID, name: TRASH_NAME, icon: TrashIcon },
];

type SidebarProps = { currentId: string; onGo: (id: string) => void };

function Places({ places, currentId, onGo }: SidebarProps & { places: Place[] }) {
  return (
    <ul>
      {places.map(({ id, name, icon: Icon }) => (
        <li key={id}>
          <button
            type="button"
            aria-current={id === currentId}
            onClick={() => {
              onGo(id);
            }}
            className="flex h-8 w-full items-center gap-2 rounded px-2 text-left text-sm hover:bg-elevated aria-[current=true]:bg-elevated"
          >
            <Icon className="size-4 shrink-0 text-text-secondary" />
            <span className="truncate">{name}</span>
          </button>
        </li>
      ))}
    </ul>
  );
}

export function Sidebar(props: SidebarProps) {
  const volumes = useLive("volumes", () => vfs.volumes());
  const devices = (volumes?.ok ? volumes.value : [])
    .filter(({ id }) => id !== WORKSTATION.volumeId)
    .map(({ rootId, name }) => ({ id: rootId, name, icon: DeviceIcon }));
  return (
    <nav aria-label="Locais" className="w-48 shrink-0 overflow-auto border-r border-border p-2">
      <Places places={workstationPlaces} {...props} />
      {devices.length > 0 && (
        <>
          <h3 className="mt-4 mb-1 px-2 text-xs text-text-secondary">Dispositivos</h3>
          <Places places={devices} {...props} />
        </>
      )}
    </nav>
  );
}
