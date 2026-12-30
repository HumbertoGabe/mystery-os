import { expect, it } from "vitest";
import { findByTyping } from "./typeahead.ts";

const labels = ["Central de casos", "Evidências", "E-mail", "Calculadora de hash", "Mapa"];

it("finds the start of a name before the middle, without accents or case", () => {
  expect(findByTyping(labels, "e")).toBe(1);
  expect(findByTyping(labels, "e-")).toBe(2);
  expect(findByTyping(labels, "EVIDE")).toBe(1);
  expect(findByTyping(labels, "hash")).toBe(3);
  expect(findByTyping(labels, "ma")).toBe(4);
  expect(findByTyping(labels, "xyz")).toBe(-1);
  expect(findByTyping(labels, " ")).toBe(-1);
});
