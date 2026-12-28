import { extensionOf } from "../services/vfs/names.ts";

/** The default application for a file, chosen only by its extension. */
export function findAssociation<T extends { opens?: readonly string[] }>(
  applications: readonly T[],
  fileName: string,
): T | undefined {
  const extension = extensionOf(fileName);
  return applications.find((application) => application.opens?.includes(extension));
}
