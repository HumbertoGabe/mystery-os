import { useEffect, useState } from "react";
import { extensionOf } from "../services/vfs/names.ts";
import { vfs } from "../services/vfs/workspace.ts";
import { imageExtensions } from "./viewer/extensions.ts";

/**
 * An address for a picture of the file system. Nothing until it loads, or if its name is not of a
 * picture. Whoever shows it must cope with bytes that are not an image.
 */
export function useImageUrl(fileId: string, name: string): string | undefined {
  const [url, setUrl] = useState<string>();
  useEffect(() => {
    if (!imageExtensions.includes(extensionOf(name))) return;
    let created: string | undefined;
    let isGone = false;
    const load = async () => {
      const bytes = await vfs.read(fileId);
      if (!bytes.ok || isGone) return;
      // Inside an image element, even an SVG cannot run scripts or load other files.
      const type = extensionOf(name) === "svg" ? "image/svg+xml" : "";
      created = URL.createObjectURL(new Blob([bytes.value.slice()], { type }));
      setUrl(created);
    };
    // Everything works without the picture, so a failure needs no message.
    load().catch(() => undefined);
    return () => {
      isGone = true;
      setUrl(undefined);
      if (created !== undefined) URL.revokeObjectURL(created);
    };
  }, [fileId, name]);
  return url;
}
