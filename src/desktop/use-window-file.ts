import { useEffect } from "react";
import type { VirtualFile } from "../services/vfs/types.ts";
import { vfs } from "../services/vfs/workspace.ts";
import { useDesktop } from "./store.ts";
import { useLive } from "./use-live.ts";

export type WindowFile =
  | { status: "none" }
  | { status: "loading" }
  | { status: "missing" }
  | { status: "ready"; file: VirtualFile; bytes: Uint8Array; isReadOnly: boolean; timeZone?: string };

async function load(fileId: string): Promise<WindowFile> {
  const entry = await vfs.get(fileId);
  const bytes = await vfs.read(fileId);
  const volumes = await vfs.volumes();
  if (!entry.ok || !bytes.ok || !volumes.ok || entry.value.kind !== "file") {
    return { status: "missing" };
  }
  const file = entry.value;
  const volume = volumes.value.find(({ id }) => id === file.volumeId);
  return {
    status: "ready",
    file,
    bytes: bytes.value,
    isReadOnly: volume?.access !== "read-write",
    ...(volume?.timeZone !== undefined && { timeZone: volume.timeZone }),
  };
}

/** The file a window shows, kept current. The window title follows the file name. */
export function useWindowFile(windowId: string): WindowFile {
  const fileId = useDesktop((state) => state.windows[windowId]?.params?.fileId);
  const setDetails = useDesktop((state) => state.setDetails);
  const result = useLive<WindowFile>(fileId ?? "", () =>
    fileId === undefined ? Promise.resolve({ status: "none" }) : load(fileId),
  );

  const name = result?.status === "ready" ? result.file.name : undefined;
  useEffect(() => {
    if (name !== undefined) setDetails(windowId, { title: name });
  }, [name, setDetails, windowId]);

  return result ?? { status: fileId === undefined ? "none" : "loading" };
}
