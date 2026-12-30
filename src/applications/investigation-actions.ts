import { openEntry } from "../desktop/entries.tsx";
import { investigation } from "../case-engine/workspace.ts";
import { applicationIds } from "../desktop/application.ts";
import { earn } from "../desktop/minigames/earn.ts";
import { notify } from "../desktop/notifications.tsx";
import { playEffect } from "../desktop/sound/effects.ts";
import { useDesktop } from "../desktop/store.ts";
import { logError } from "../services/diagnostics/errors.ts";
import type {
  Collected,
  InvestigationErrorCode,
  InvestigationResult,
} from "../services/evidence/investigation.ts";
import type { Finding } from "../services/evidence/types.ts";
import { extractZip } from "../services/forensics/archives.ts";
import type { VirtualEntry } from "../services/vfs/types.ts";
import { vfs } from "../services/vfs/workspace.ts";
import { investigationErrorMessages } from "../shared/errors.ts";

export function reportInvestigationError({ code }: { code: InvestigationErrorCode }): void {
  logError(code);
  const { title, body } = investigationErrorMessages[code];
  notify(title, body);
}

async function settle<T>(result: InvestigationResult<T>): Promise<T | null> {
  const settled = await result;
  if (settled.ok) return settled.value;
  reportInvestigationError(settled.error);
  return null;
}

const nameOf = ({ evidence }: Collected) => `Evidência ${String(evidence.number)}`;
const warning = "A cópia foi alterada, então o original foi salvo.";

const showing = ({ evidence }: Collected) => ({
  onOpen: () => {
    useDesktop.getState().showIn(applicationIds.evidence, { evidenceId: evidence.id });
  },
});

function announce(collected: Collected | null): void {
  if (!collected) return;
  const { evidence, isNew, isModified } = collected;
  if (isNew) playEffect("stamp");
  notify(
    isNew ? `${nameOf(collected)} salva` : `Já é a ${nameOf(collected).toLowerCase()}`,
    isModified ? warning : evidence.title,
    { isStamp: isNew, ...showing(collected) },
  );
}

export async function saveEvidence(fileId: string): Promise<void> {
  announce(await settle(investigation.collect(fileId)));
}

export async function saveMessage(caseId: string, itemId: string): Promise<void> {
  announce(await settle(investigation.collectMessage(caseId, itemId)));
}

function announceFinding(collected: Collected | null): void {
  if (!collected) return;
  playEffect("stamp");
  notify("Achado salvo", `${nameOf(collected)}: ${collected.evidence.title}`, showing(collected));
}

export async function saveFinding(fileId: string, finding: Finding): Promise<void> {
  announceFinding(await settle(investigation.addFinding(fileId, finding)));
}

export async function saveCrop(fileId: string, image: string, note?: string): Promise<void> {
  const collected = await settle(investigation.addCrop(fileId, image, note));
  if (!collected) return;
  playEffect("shutter");
  notify("Recorte salvo", `${nameOf(collected)}: ${collected.evidence.title}`, showing(collected));
}

/** On something already collected, such as a message. */
export async function saveFindingTo(evidenceId: string, finding: Finding): Promise<void> {
  announceFinding(await settle(investigation.addFindingTo(evidenceId, finding)));
}

export async function extractArchive(file: VirtualEntry): Promise<void> {
  const bytes = await vfs.read(file.id);
  // Nothing to earn in a file that will only give an error.
  const canExtract = bytes.ok && extractZip(bytes.value).ok;
  if (canExtract && !(await earn("extract", bytes.value))) return;
  const directory = await settle(investigation.extract(file.id));
  if (!directory) return;
  useDesktop.getState().open(applicationIds.explorer, {
    title: directory.name,
    params: { directoryId: directory.id },
  });
}


export async function recoverFile(caseId: string, itemId: string, order: number[]): Promise<void> {
  const file = await settle(investigation.recover(caseId, itemId, order));
  if (!file) return;
  notify("Arquivo recuperado", `${file.name} está na pasta do caso.`, {
    onOpen: () => {
      openEntry(file);
    },
  });
}
