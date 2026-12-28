export type ParsedLine =
  | { ok: true; words: string[]; output?: string }
  | { ok: false; error: string };

export type Token = { text: string; start: number; isRedirect: boolean; isOpen: boolean };

/** Words separated by spaces. Quotes keep spaces, and a backslash keeps the next character. */
export function tokenize(line: string): Token[] {
  const tokens: Token[] = [];
  let current: Token | null = null;
  let quote = "";
  for (let index = 0; index < line.length; index += 1) {
    const char = line.charAt(index);
    if (quote === "" && /\s/.test(char)) {
      current = null;
      continue;
    }
    if (quote === "" && char === ">") {
      tokens.push({ text: ">", start: index, isRedirect: true, isOpen: false });
      current = null;
      continue;
    }
    if (!current) {
      current = { text: "", start: index, isRedirect: false, isOpen: false };
      tokens.push(current);
    }
    if (quote !== "") {
      if (char === quote) quote = "";
      else current.text += char;
    } else if (char === '"' || char === "'") quote = char;
    else if (char === "\\" && index + 1 < line.length) {
      index += 1;
      current.text += line.charAt(index);
    } else current.text += char;
    current.isOpen = quote !== "";
  }
  return tokens;
}

export function parseLine(line: string): ParsedLine {
  const tokens = tokenize(line);
  if (tokens.some(({ isOpen }) => isOpen)) return { ok: false, error: "Faltou fechar as aspas." };
  const at = tokens.findIndex(({ isRedirect }) => isRedirect);
  if (at === -1) return { ok: true, words: tokens.map(({ text }) => text) };
  const [target, ...extra] = tokens.slice(at + 1);
  if (!target || target.isRedirect || extra.length > 0 || at === 0) {
    return { ok: false, error: "Use > uma vez, no fim, com o nome do arquivo de saída." };
  }
  return { ok: true, words: tokens.slice(0, at).map(({ text }) => text), output: target.text };
}

/** Written so that `parseLine` reads the same word back. */
export function quote(word: string): string {
  if (!/[\s"'\\>]/.test(word) && word !== "") return word;
  return `"${word.replaceAll('"', `"'"'"`)}"`;
}
