/** Without accents or capitals. */
export const simplify = (text: string) =>
  text
    .normalize("NFD")
    .replace(/\p{M}/gu, "")
    .toLowerCase();

/** The item meant by the letters typed: by its start, or by the start of another word. -1 for none. */
export function findByTyping(labels: string[], typed: string): number {
  const wanted = simplify(typed);
  if (wanted.trim() === "") return -1;
  const names = labels.map(simplify);
  const byStart = names.findIndex((name) => name.startsWith(wanted));
  return byStart === -1 ? names.findIndex((name) => name.includes(` ${wanted}`)) : byStart;
}
