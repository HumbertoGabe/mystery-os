import type { ComponentType } from "react";
import { investigation } from "../case-engine/workspace.ts";
import { extensionOf } from "../services/vfs/names.ts";
import type { VirtualEntry } from "../services/vfs/types.ts";
import { vfs } from "../services/vfs/workspace.ts";
import type { IconProps } from "../shared/components/icons.tsx";
import {
  BlankPageObject,
  CameraObject,
  CassetteObject,
  FolderObject,
  PackageObject,
  PageObject,
  PictureObject,
  SafeObject,
  TableObject,
} from "../shared/components/objects.tsx";
import { errorMessages } from "../shared/errors.ts";
import { applicationIds } from "./application.ts";
import { findAssociation } from "./associations.ts";
import type { MenuItem } from "./Menu.tsx";
import { notify } from "./notifications.tsx";
import { reportStorageFailure, reportVfsError } from "./report-error.ts";
import { useDesktop } from "./store.ts";

type FileType = { label: string; icon: ComponentType<IconProps> };

const image: FileType = { label: "Imagem", icon: PictureObject };
const fileTypes: Partial<Record<string, FileType>> = {
  txt: { label: "Texto", icon: PageObject },
  md: { label: "Markdown", icon: PageObject },
  log: { label: "Registro", icon: PageObject },
  cofre: { label: "Arquivo protegido", icon: SafeObject },
  zip: { label: "Arquivo ZIP", icon: PackageObject },
  csv: { label: "Tabela", icon: TableObject },
  tsv: { label: "Tabela", icon: TableObject },
  png: image,
  jpg: image,
  jpeg: image,
  gif: image,
  webp: image,
  bmp: image,
  svg: image,
  wav: { label: "Áudio", icon: CassetteObject },
  mp3: { label: "Áudio", icon: CassetteObject },
  cam: { label: "Gravação de câmera", icon: CameraObject },
};

/** Judged by the name alone, as a desktop would. The bytes may tell another story. */
export function typeOf(entry: VirtualEntry): FileType {
  if (entry.kind === "directory") return { label: "Pasta", icon: FolderObject };
  return typeOfName(entry.name);
}

export function typeOfName(name: string): FileType {
  const extension = extensionOf(name);
  const label = extension === "" ? "Arquivo" : `Arquivo ${extension.toUpperCase()}`;
  return fileTypes[extension] ?? { label, icon: BlankPageObject };
}

/** Other applications examine the file without showing its content. */
const readers: string[] = [applicationIds.viewer, applicationIds.notepad];

function openWith(appId: string, entry: VirtualEntry): void {
  if (appId === applicationIds.compare) {
    // It has room for two, so the next file joins the one that is there.
    const { windows, showIn } = useDesktop.getState();
    const { a, b } = Object.values(windows).find((one) => one.appId === appId)?.params ?? {};
    const isWaiting = (a === undefined) !== (b === undefined);
    showIn(appId, isWaiting ? { a: a ?? b ?? "", b: entry.id } : { a: entry.id });
    return;
  }
  if (readers.includes(appId)) investigation.opened(entry.id).catch(reportStorageFailure);
  useDesktop.getState().open(appId, { title: entry.name, params: { fileId: entry.id } });
}

export function openEntry(entry: VirtualEntry): void {
  const { applications, open } = useDesktop.getState();
  if (entry.kind === "directory") {
    open(applicationIds.explorer, { title: entry.name, params: { directoryId: entry.id } });
    return;
  }
  const application = findAssociation(applications, entry.name);
  if (application) openWith(application.id, entry);
  else notify(errorMessages.noAssociation.title, errorMessages.noAssociation.body);
}

export function openMenuItems(entry: VirtualEntry): MenuItem[] {
  const items: MenuItem[] = [
    {
      label: "Abrir",
      onSelect: () => {
        openEntry(entry);
      },
    },
  ];
  if (entry.kind === "directory") return items;
  const openers = useDesktop.getState().applications.filter(({ opens }) => opens);
  return [
    ...items,
    ...openers.map(({ id, title }) => ({
      label: `Abrir com ${title}`,
      onSelect: () => {
        openWith(id, entry);
      },
    })),
  ];
}

export function propertiesMenuItem(entry: VirtualEntry): MenuItem {
  return {
    label: "Propriedades",
    onSelect: () => {
      useDesktop.getState().open(applicationIds.properties, {
        title: `Propriedades de ${entry.name}`,
        params: { entryId: entry.id },
      });
    },
  };
}

/** False when it could not, which the player is told. */
export async function trashEntry(entryId: string): Promise<boolean> {
  const result = await vfs.trash(entryId);
  if (!result.ok) reportVfsError(result.error);
  return result.ok;
}
