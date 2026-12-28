import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import { parseInline, parseMarkdown } from "./markdown.ts";

describe("parseMarkdown", () => {
  it("reads the supported blocks", () => {
    const source = [
      "# Título",
      "",
      "linha um",
      "linha dois",
      "",
      "- a",
      "- b",
      "",
      "1. um",
      "2. dois",
      "",
      "> citação",
      "",
      "```",
      "# código",
      "```",
      "---",
    ].join("\r\n");
    expect(parseMarkdown(source)).toEqual([
      { type: "heading", level: 1, text: "Título" },
      { type: "paragraph", text: "linha um\nlinha dois" },
      { type: "list", isOrdered: false, items: ["a", "b"] },
      { type: "list", isOrdered: true, items: ["um", "dois"] },
      { type: "quote", text: "citação" },
      { type: "code", text: "# código" },
      { type: "rule" },
    ]);
  });

  it("keeps HTML as plain text", () => {
    expect(parseMarkdown("<b>x</b>")).toEqual([{ type: "paragraph", text: "<b>x</b>" }]);
  });

  it("never loses a word, whatever the text", async () => {
    const word = fc.constantFrom("um", "dois", "#", "-", "1.", ">", "```", "---", "\n", "\n\n", " ");
    await fc.assert(
      fc.property(fc.array(word), (parts) => {
        const source = parts.join(" ");
        const words = (text: string) => text.match(/um|dois/g)?.length ?? 0;
        expect(words(JSON.stringify(parseMarkdown(source)))).toBe(words(source));
      }),
    );
  });
});

describe("parseInline", () => {
  it("reads emphasis, strong and code", () => {
    expect(parseInline("a **b** *c* `*d*` 2 * 3")).toEqual([
      { style: "plain", text: "a " },
      { style: "strong", text: "b" },
      { style: "plain", text: " " },
      { style: "emphasis", text: "c" },
      { style: "plain", text: " " },
      { style: "code", text: "*d*" },
      { style: "plain", text: " 2 * 3" },
    ]);
  });
});
