import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import { localTime } from "./local-time.ts";

describe("localTime", () => {
  it("turns the time on a clock into the time of the package", () => {
    expect(localTime("2026-03-01 14:30", "America/Manaus")).toBe("2026-03-01T18:30:00Z");
    expect(localTime("2026-03-01 22:30:09", "America/Sao_Paulo")).toBe("2026-03-02T01:30:09Z");
    expect(localTime("2026-07-01 14:30", "Europe/Lisbon")).toBe("2026-07-01T13:30:00Z");
  });

  it("refuses times that no clock showed, or that it showed twice", () => {
    expect(() => localTime("2026-03-08 02:30", "America/New_York")).toThrow("never happened");
    expect(() => localTime("2026-11-01 01:30", "America/New_York")).toThrow("happened twice");
    expect(() => localTime("2026-02-30 10:00", "America/Manaus")).toThrow("Not a time");
    expect(() => localTime("30/03/2026", "America/Manaus")).toThrow("Not a time");
  });

  it("is what a clock of that zone shows", async () => {
    const zones = ["America/Sao_Paulo", "Asia/Kolkata", "America/New_York", "Pacific/Auckland"];
    const from = Date.UTC(1990, 0, 1) / 1000;
    const to = Date.UTC(2035, 0, 1) / 1000;
    await fc.assert(
      fc.property(fc.integer({ min: from, max: to }), fc.constantFrom(...zones), (second, zone) => {
        const date = new Date(second * 1000);
        const wall = date.toLocaleString("sv-SE", { timeZone: zone });
        let result: string;
        try {
          result = localTime(wall, zone);
        } catch (error) {
          expect(String(error)).toContain("happened twice");
          return;
        }
        expect(Date.parse(result)).toBe(date.getTime());
      }),
    );
  });
});
