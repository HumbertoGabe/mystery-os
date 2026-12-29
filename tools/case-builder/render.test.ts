import { describe, expect, it } from "vitest";
import { readMetadata } from "../../src/services/forensics/metadata.ts";
import { withMetadata } from "./exif.ts";
import { renderImage, type Finish } from "./render.ts";

const base = { html: "<h1>Amostra</h1>", width: 320, height: 240 };

describe("renderImage", { timeout: 30_000 }, () => {
  it.each<Finish>(["photo", "scan", "camera", "screen"])(
    "makes a %s that is always the same",
    async (finish) => {
      const [first, second] = await Promise.all([
        renderImage({ ...base, finish }),
        renderImage({ ...base, finish }),
      ]);
      expect([...first.slice(0, 3)]).toEqual([0xff, 0xd8, 0xff]);
      expect(first).toEqual(second);
    },
  );

  it("refuses a page that would be cut", async () => {
    const html = "<div style='height:300px'></div>";
    await expect(renderImage({ ...base, html, finish: "scan" })).rejects.toThrow("needs 320 × 300");
  });

  it("accepts metadata afterwards", async () => {
    const image = withMetadata(await renderImage({ ...base, finish: "photo" }), {
      model: "Modelo 1",
    });
    expect(await readMetadata(image)).toContainEqual(
      expect.objectContaining({ value: "Modelo 1" }),
    );
  });
});
