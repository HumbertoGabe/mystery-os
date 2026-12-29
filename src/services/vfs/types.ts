export type Volume = {
  id: string;
  name: string;
  access: "read" | "read-write";
  rootId: string;
  /** Devices are only shown while their case is open and the player has received them. */
  isMounted: boolean;
  /** Set on evidence devices. */
  caseId?: string;
  timeZone?: string;
};

type EntryBase = {
  id: string;
  volumeId: string;
  /** Null for the root of a volume and for the top item of something in the trash. */
  parentId: string | null;
  name: string;
  createdAt: string;
  modifiedAt: string;
  accessedAt?: string;
  isHidden: boolean;
};

export type VirtualDirectory = EntryBase & { kind: "directory" };

export type FileOrigin = {
  itemId: string;
  method: "copy" | "extract" | "decrypt" | "recover";
  parentItemId?: string;
  innerPath?: string;
  initialBlobId: string;
};

export type VirtualFile = EntryBase & {
  kind: "file";
  size: number;
  blobId: string;
  origin?: FileOrigin;
};

export type VirtualEntry = VirtualDirectory | VirtualFile;

export type StoredBlob = { id: string; bytes: Uint8Array };

export type TrashRecord = { entryId: string; originalParentId: string; deletedAt: string };

export type VfsErrorCode =
  | "NOT_FOUND"
  | "NAME_CONFLICT"
  | "INVALID_NAME"
  | "WRONG_KIND"
  | "INVALID_MOVE"
  | "READ_ONLY"
  | "QUOTA_EXCEEDED";

export type VfsError = { code: VfsErrorCode; entryId?: string };
export type VfsResult<T> = Promise<Result<T, VfsError>>;
export type Result<T, E> = { ok: true; value: T } | { ok: false; error: E };
