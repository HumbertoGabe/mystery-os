import * as fc from "fast-check";
import { expect, it } from "vitest";
import {
  lengthOf,
  parseCoordinates,
  showCoordinates,
  showDistance,
  showDuration,
  toCoordinates,
  toPoint,
} from "./geo.ts";

const corner = { north: -3.09, west: -60.035 };

it("goes from coordinates to the map and back", async () => {
  await fc.assert(
    fc.property(fc.double({ min: 0, max: 5000, noNaN: true }), fc.double({ min: 0, max: 5000, noNaN: true }), (x, y) => {
      const point = toPoint(corner, toCoordinates(corner, { x, y }));
      expect(point.x).toBeCloseTo(x, 3);
      expect(point.y).toBeCloseTo(y, 3);
    }),
  );
  // South and east are down and right.
  const point = toPoint(corner, { latitude: -3.1, longitude: -60.025 });
  expect(Math.round(point.y)).toBe(1113);
  expect(Math.round(point.x)).toBe(1112);
});

it("reads coordinates as people paste them", () => {
  const expected = { latitude: -3.1, longitude: -60.025 };
  for (const text of ["-3.1, -60.025", "-3.1 -60.025", " -3.1;-60.025 ", "-3.10000°, -60.02500°"]) {
    expect(parseCoordinates(text)).toEqual(expected);
  }
  for (const text of ["", "Praça", "-3.1", "-95, 10", "10, 190", "1,2,3"]) {
    expect(parseCoordinates(text)).toBeNull();
  }
  expect(showCoordinates(expected)).toBe("-3.10000, -60.02500");
});

it("measures a path", () => {
  expect(lengthOf([])).toBe(0);
  expect(lengthOf([{ x: 1, y: 1 }])).toBe(0);
  expect(lengthOf([{ x: 0, y: 0 }, { x: 300, y: 400 }, { x: 300, y: 1400 }])).toBe(1500);
  expect(showDistance(1500)).toBe("1,5 km");
  expect(showDistance(999.4)).toBe("999 m");
  expect(showDuration(1500, 5)).toBe("18 min");
  expect(showDuration(6000, 5)).toBe("1 h 12 min");
  expect(showDuration(3, 30)).toBe("1 min");
});
