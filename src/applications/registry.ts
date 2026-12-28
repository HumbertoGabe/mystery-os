import { applicationIds, type Application } from "../desktop/application.ts";
import {
  CaseIcon,
  ChatIcon,
  EvidenceIcon,
  FolderSearchIcon,
  ImageIcon,
  InfoIcon,
  LockIcon,
  MailIcon,
  MetadataIcon,
  NoteIcon,
  ReportIcon,
} from "../shared/components/icons.tsx";
import { CaseCenter } from "./cases/CaseCenter.tsx";
import { Evidence } from "./evidence/Evidence.tsx";
import { Explorer } from "./explorer/Explorer.tsx";
import { MailApp } from "./mail/MailApp.tsx";
import { MessagesApp } from "./messages/MessagesApp.tsx";
import { Metadata } from "./metadata/Metadata.tsx";
import { Notepad } from "./notepad/Notepad.tsx";
import { Properties } from "./properties/Properties.tsx";
import { Report } from "./report/Report.tsx";
import { Vault } from "./vault/Vault.tsx";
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
    id: "mail",
    title: "E-mail",
    icon: MailIcon,
    component: MailApp,
    defaultSize: { width: 960, height: 560 },
    minSize: { width: 720, height: 320 },
    allowsMultiple: false,
    isListed: true,
  },
  {
    id: "messages",
    title: "Mensagens",
    icon: ChatIcon,
    component: MessagesApp,
    defaultSize: { width: 780, height: 560 },
    minSize: { width: 560, height: 320 },
    allowsMultiple: false,
    isListed: true,
  },
  {
    id: "evidence",
    title: "Evidências",
    icon: EvidenceIcon,
    component: Evidence,
    defaultSize: { width: 780, height: 540 },
    minSize: { width: 520, height: 320 },
    allowsMultiple: false,
    isListed: true,
  },
  {
    id: "metadata",
    title: "Metadados",
    icon: MetadataIcon,
    component: Metadata,
    defaultSize: { width: 680, height: 500 },
    minSize: { width: 480, height: 280 },
    allowsMultiple: true,
    isListed: true,
    opens: [],
  },
  {
    id: "vault",
    title: "Cofre",
    icon: LockIcon,
    component: Vault,
    defaultSize: { width: 680, height: 400 },
    minSize: { width: 520, height: 300 },
    allowsMultiple: true,
    isListed: true,
    opens: ["cofre"],
  },
  {
    id: applicationIds.report,
    title: "Laudo pericial",
    icon: ReportIcon,
    component: Report,
    defaultSize: { width: 820, height: 580 },
    minSize: { width: 560, height: 360 },
    allowsMultiple: false,
    isListed: true,
  },
  {
    id: applicationIds.viewer,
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
    id: applicationIds.notepad,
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
