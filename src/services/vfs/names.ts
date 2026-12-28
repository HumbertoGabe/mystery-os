const MAX_LENGTH = 255;

/** The stored form of a name, or null if it cannot be used. */
export function normalizeName(name: string): string | null {
  const normalized = name.normalize("NFC").trim();
  if (normalized === "" || normalized === "." || normalized === "..") return null;
  // eslint-disable-next-line no-control-regex -- control characters are exactly what is refused
  if (normalized.length > MAX_LENGTH || /[/\u0000-\u001f\u007f]/.test(normalized)) return null;
  return normalized;
}

export function splitExtension(name: string): { base: string; extension: string } {
  const dot = name.lastIndexOf(".");
  if (dot <= 0) return { base: name, extension: "" };
  return { base: name.slice(0, dot), extension: name.slice(dot) };
}

/** Lowercase, without the dot. Empty when there is none. */
export function extensionOf(name: string): string {
  return splitExtension(name).extension.slice(1).toLowerCase();
}

/** The name itself or, if taken, "name (2).txt", "name (3).txt" and so on. */
export function freeName(name: string, taken: ReadonlySet<string>): string {
  if (!taken.has(name)) return name;
  const { base, extension } = splitExtension(name);
  let number = 2;
  while (taken.has(`${base} (${String(number)})${extension}`)) number += 1;
  return `${base} (${String(number)})${extension}`;
}

/** For comparisons that ignore case and accents. */
export function foldText(text: string): string {
  return text.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase();
}
