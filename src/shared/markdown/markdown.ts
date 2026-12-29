// A small, safe subset of Markdown. The result is data, never HTML.

export type Block =
  | { type: "heading"; level: number; text: string }
  | { type: "paragraph" | "quote" | "code"; text: string }
  | { type: "list"; isOrdered: boolean; items: string[] }
  | { type: "rule" };

export type Inline = { style: "plain" | "strong" | "emphasis" | "code"; text: string };

const HEADING = /^(#{1,6})\s+(.*)$/;
const RULE = /^(?:-{3,}|\*{3,})\s*$/;
const BULLET = /^\s*[-*]\s+(.*)$/;
const NUMBERED = /^\s*\d+[.)]\s+(.*)$/;
const QUOTE = /^>\s?(.*)$/;
const FENCE = /^```/;

export function parseMarkdown(source: string): Block[] {
  const lines = source.split(/\r?\n/);
  const blocks: Block[] = [];
  let index = 0;

  const takeWhile = (pattern: RegExp): string[] => {
    const taken: string[] = [];
    for (; index < lines.length; index += 1) {
      const match = pattern.exec(lines[index] ?? "");
      if (!match) break;
      taken.push(match[1] ?? "");
    }
    return taken;
  };

  while (index < lines.length) {
    const line = lines[index] ?? "";
    const heading = HEADING.exec(line);
    if (line.trim() === "") index += 1;
    else if (FENCE.test(line)) {
      // Text beside the fence stays visible: the viewer must never hide content.
      const code = [line.slice(3).trim()].filter((info) => info !== "");
      for (index += 1; index < lines.length && !FENCE.test(lines[index] ?? ""); index += 1) {
        code.push(lines[index] ?? "");
      }
      const closing = (lines[index] ?? "").slice(3).trim();
      index += 1;
      blocks.push({ type: "code", text: code.join("\n") });
      if (closing !== "") blocks.push({ type: "paragraph", text: closing });
    } else if (RULE.test(line)) {
      blocks.push({ type: "rule" });
      index += 1;
    } else if (heading) {
      blocks.push({ type: "heading", level: heading[1]?.length ?? 1, text: heading[2] ?? "" });
      index += 1;
    } else if (BULLET.test(line)) {
      blocks.push({ type: "list", isOrdered: false, items: takeWhile(BULLET) });
    } else if (NUMBERED.test(line)) {
      blocks.push({ type: "list", isOrdered: true, items: takeWhile(NUMBERED) });
    } else if (QUOTE.test(line)) {
      blocks.push({ type: "quote", text: takeWhile(QUOTE).join("\n") });
    } else {
      const text = [line];
      const isPlain = (next: string) =>
        next.trim() !== "" &&
        ![HEADING, RULE, BULLET, NUMBERED, QUOTE, FENCE].some((pattern) => pattern.test(next));
      for (index += 1; index < lines.length && isPlain(lines[index] ?? ""); index += 1) {
        text.push(lines[index] ?? "");
      }
      blocks.push({ type: "paragraph", text: text.join("\n") });
    }
  }
  return blocks;
}

const LINK = /\[([^\]]+)\]\(([^)\s]+)\)/;

/** Only the pages of a case have links. In any other text they stay as written. */
export function parseLinks(text: string): (string | { text: string; address: string })[] {
  const parts: (string | { text: string; address: string })[] = [];
  let rest = text;
  for (;;) {
    const found = LINK.exec(rest);
    if (!found) break;
    if (found.index > 0) parts.push(rest.slice(0, found.index));
    parts.push({ text: found[1] ?? "", address: found[2] ?? "" });
    rest = rest.slice(found.index + found[0].length);
  }
  if (rest !== "") parts.push(rest);
  return parts;
}

export function parseInline(text: string): Inline[] {
  return text
    .split(/(`[^`]+`|\*\*[^*\s](?:[^*]*[^*\s])?\*\*|\*[^*\s](?:[^*]*[^*\s])?\*)/)
    .filter((part) => part !== "")
    .map((part): Inline => {
      const last = part.at(-1);
      if (part.length > 2 && part.startsWith("`") && last === "`") {
        return { style: "code", text: part.slice(1, -1) };
      }
      if (part.length > 4 && part.startsWith("**") && part.endsWith("**")) {
        return { style: "strong", text: part.slice(2, -2) };
      }
      if (part.length > 2 && part.startsWith("*") && last === "*") {
        return { style: "emphasis", text: part.slice(1, -1) };
      }
      return { style: "plain", text: part };
    });
}
