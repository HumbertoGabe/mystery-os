import type { ComponentType } from "react";
import { cases } from "../../case-engine/workspace.ts";
import { useLive } from "../../desktop/use-live.ts";
import { NewMark } from "../../shared/components/controls.tsx";
import {
  CaseIcon,
  ComputerIcon,
  FolderIcon,
  TrashIcon,
  type IconProps,
} from "../../shared/components/icons.tsx";
import { groupByKind } from "../../shared/device-kinds.ts";
import { WORKSTATION } from "../../storage/database.ts";
import { TRASH_ID, TRASH_NAME } from "./locations.ts";

type Place = { id: string; name: string; icon: ComponentType<IconProps>; isNew?: boolean };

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
      {places.map(({ id, name, icon: Icon, isNew = false }) => (
        <li key={id}>
          <button
            type="button"
            aria-current={id === currentId}
            onClick={() => {
              onGo(id);
            }}
            className="row flex h-9 w-full items-center gap-2 px-2.5 text-left text-sm aria-[current=true]:font-semibold"
          >
            <Icon className="size-4 shrink-0 text-text-secondary" />
            <span className="min-w-0 flex-1 truncate">{name}</span>
            {isNew && <NewMark>Novo</NewMark>}
          </button>
        </li>
      ))}
    </ul>
  );
}

export function Sidebar(props: SidebarProps) {
  const active = useLive("sidebar", () => cases.active());
  const devices = active?.devices ?? [];
  const places = active
    ? [{ id: active.folderId, name: "Pasta do caso", icon: CaseIcon }, ...workstationPlaces]
    : workstationPlaces;
  return (
    <nav aria-label="Locais" className="w-48 shrink-0 overflow-auto border-r border-border p-2">
      <Places places={places} {...props} />
      {groupByKind(devices, ({ kind }) => kind).map(({ kind, group, icon, items }) => (
        <section key={kind} aria-label={group}>
          <h3 className="mt-4 mb-1 px-2 text-xs text-text-secondary">{group}</h3>
          <Places
            places={items.flatMap(({ name, rootIds, isNew }) =>
              rootIds.map((id) => ({ id, name, icon, isNew })),
            )}
            {...props}
          />
        </section>
      ))}
    </nav>
  );
}
