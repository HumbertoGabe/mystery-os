import { describe, expect, it } from "vitest";
import { decodeText, decodeUtf8, formatSize } from "./text.ts";

describe("text", () => {
  it("decodes UTF-8 and falls back to the old Windows encoding", () => {
    const latin = Uint8Array.of(0x61, 0xe7, 0xe3, 0x6f);
    expect(decodeUtf8(new TextEncoder().encode("ação"))).toBe("ação");
    expect(decodeUtf8(latin)).toBeNull();
    expect(decodeText(latin)).toBe("ação");
  });

  it.each([
    [0, "0 B"],
    [1023, "1.023 B"],
    [1536, "1,5 KB"],
    [5 * 1024 * 1024, "5 MB"],
  ])("formats %d bytes", (size, expected) => {
    expect(formatSize(size)).toBe(expected);
  });
});
