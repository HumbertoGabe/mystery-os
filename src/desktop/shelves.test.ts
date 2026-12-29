import { expect, it } from "vitest";
import { arrangeShelves } from "./shelves.ts";

it("uses three columns while they fit", () => {
  expect(arrangeShelves(16, 842, 1)).toEqual({ columns: 3, lines: 6, lineHeight: 135 });
});

it("adds columns on a low screen, and with a larger interface", () => {
  expect(arrangeShelves(16, 662, 1)).toEqual({ columns: 4, lines: 4, lineHeight: 158 });
  expect(arrangeShelves(20, 662, 1.25)).toEqual({ columns: 5, lines: 4, lineHeight: 158 });
});

it.each([
  [0, 600, 1],
  [40, 662, 1.25],
  [20, 100, 1],
])("fits %i items in %i pixels at %f", (count, height, scale) => {
  const { columns, lines } = arrangeShelves(count, height, scale);
  expect(columns * lines).toBeGreaterThanOrEqual(count);
  expect(lines).toBeGreaterThanOrEqual(1);
});
