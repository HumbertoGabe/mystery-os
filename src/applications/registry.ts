import { applicationIds, type Application } from "../desktop/application.ts";
import {
  CaseIcon,
  FolderSearchIcon,
  ImageIcon,
  InfoIcon,
  NoteIcon,
} from "../shared/components/icons.tsx";
import { CaseCenter } from "./cases/CaseCenter.tsx";
import { Explorer } from "./explorer/Explorer.tsx";
import { Notepad } from "./notepad/Notepad.tsx";
import { Properties } from "./properties/Properties.tsx";
import { Viewer, viewerExtensions } from "./viewer/Viewer.tsx";

export const applications: Application[] = [
  {
    id: applicationIds.cases,
    title: "Central de casos",
    icon: CaseIcon,
    component: CaseCenter,
    defaultSize: { width: 860, height: 540 },
    minSize: { width: 560, height: 320 },
    allowsMultiple: false,
    isListed: true,
  },
  {
    id: applicationIds.explorer,
    title: "Explorador de arquivos",
    icon: FolderSearchIcon,
    component: Explorer,
    defaultSize: { width: 860, height: 520 },
    minSize: { width: 560, height: 300 },
    allowsMultiple: true,
    isListed: true,
  },
  {
    id: "viewer",
    title: "Visualizador",
    icon: ImageIcon,
    component: Viewer,
    defaultSize: { width: 720, height: 520 },
    minSize: { width: 360, height: 240 },
    allowsMultiple: true,
    isListed: true,
    opens: viewerExtensions,
  },
  {
    id: "notepad",
    title: "Bloco de notas",
    icon: NoteIcon,
    component: Notepad,
    defaultSize: { width: 560, height: 380 },
    minSize: { width: 320, height: 240 },
    allowsMultiple: true,
    isListed: true,
    opens: ["txt"],
  },
  {
    id: applicationIds.properties,
    title: "Propriedades",
    icon: InfoIcon,
    component: Properties,
    defaultSize: { width: 400, height: 380 },
    minSize: { width: 300, height: 240 },
    allowsMultiple: true,
    isListed: false,
  },
];
