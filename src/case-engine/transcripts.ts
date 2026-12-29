import type { VirtualFile } from "../services/vfs/types.ts";
import type { MysteryDatabase } from "../storage/database.ts";
import { splitStoredId } from "./ids.ts";

export interface Transcripts {
  /** What is heard in a file of a case. Null for the files of the player and for changed copies. */
  of(file: VirtualFile): Promise<string | null>;
}

export const createTranscripts = (db: MysteryDatabase): Transcripts => ({
  of: async ({ id, origin, blobId }) => {
    const found = splitStoredId(origin?.itemId ?? id);
    if (!found || (origin && origin.initialBlobId !== blobId)) return null;
    const content = (await db.cases.get(found.caseId))?.content;
    return content?.transcripts?.find(({ itemId }) => itemId === found.itemId)?.text ?? null;
  },
});
