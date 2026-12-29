import type { ToolId } from "../../case-engine/schemas.ts";

export type Finding = { tool: ToolId; label: string; value: string };

/** What the viewer showed. The image is a data address, so it goes along in backups and reports. */
export type Crop = { label: string; image: string };

export type EvidenceItem = {
  id: string;
  caseId: string;
  number: number;
  /** IDs without the case, as rules and accepted evidence use them. */
  source: {
    kind: "file" | "mail" | "message" | "statement" | "page" | "record";
    itemId: string;
    /** A device or, for what is not on one, the ID of who said it. */
    deviceId: string;
  };
  sha256?: string;
  title: string;
  description: string;
  tags: string[];
  findings: Finding[];
  crops?: Crop[];
  /** Notes of the player. The files may be gone. */
  noteIds?: string[];
  sequence: number;
  investigationMs: number;
};

export type CustodyAction =
  | "collected"
  | "hashed"
  | "copied"
  | "extracted"
  | "decrypted"
  | "recovered"
  | "analyzed"
  | "reported";

/**
 * What the player did to an item, whether or not it is evidence. The custody log of a piece of
 * evidence is the part of this log about its item, so earlier actions join it by themselves.
 */
export type LoggedAction = {
  caseId: string;
  itemId: string;
  action: CustodyAction;
  tool?: ToolId;
  sequence: number;
  investigationMs: number;
};

/** A file extracted or decrypted from another. Kept even if the player deletes the file. */
export type DerivedItem = {
  caseId: string;
  itemId: string;
  parentItemId: string;
  method: "extract" | "decrypt";
  innerPath: string;
  name: string;
};

export type ChainLink = { itemId: string; name: string; method?: DerivedItem["method"] };
export type CustodyLine = LoggedAction & { itemName: string };
export type Custody = { deviceName: string; chain: ChainLink[]; log: CustodyLine[] };

export type KnownPassword = { caseId: string; text: string };
