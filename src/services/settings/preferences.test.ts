import { expect, it } from "vitest";
import { defaultPreferences, parsePreferences } from "./preferences.ts";

it("keeps silent a game that had its sound turned off before there were volumes", () => {
  expect(parsePreferences('{"hasSound":false}').isMuted).toBe(true);
  expect(parsePreferences('{"hasSound":true}').isMuted).toBe(false);
  expect(parsePreferences('{"hasSound":false,"isMuted":false}').isMuted).toBe(false);
});

it("falls back field by field, and never fails", () => {
  expect(parsePreferences('{"musicVolume":300,"effectsVolume":15}')).toEqual({
    ...defaultPreferences,
    effectsVolume: 15,
  });
  for (const text of [undefined, "null", "{", "[]"]) {
    expect(parsePreferences(text)).toEqual(defaultPreferences);
  }
});
