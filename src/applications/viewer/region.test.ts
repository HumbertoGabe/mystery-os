import { expect, it } from "vitest";
import { visibleRegion } from "./region.ts";

const view = { left: 100, top: 50, width: 400, height: 300 };
const natural = { width: 2000, height: 1000 };

it("is the whole image when it fits", () => {
  const image = { left: 200, top: 100, width: 200, height: 100 };
  expect(visibleRegion(image, view, natural)).toEqual({ x: 0, y: 0, width: 2000, height: 1000 });
});

it("is the part under the window when zoomed", () => {
  const image = { left: -900, top: -450, width: 4000, height: 2000 };
  expect(visibleRegion(image, view, natural)).toEqual({ x: 500, y: 250, width: 200, height: 150 });
});

it("is nothing when the image is out of sight", () => {
  expect(visibleRegion({ left: 600, top: 60, width: 50, height: 50 }, view, natural)).toBeNull();
});
