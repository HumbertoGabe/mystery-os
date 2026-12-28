import { describe, expect, it } from "vitest";
import { applications } from "../applications/registry.ts";
import { findAssociation } from "./associations.ts";

describe("findAssociation", () => {
  it.each([
    ["nota.txt", "notepad"],
    ["FOTO.JPG", "viewer"],
    ["extrato.2026.csv", "viewer"],
    ["leia.md", "viewer"],
    ["sem extensao", undefined],
    [".oculto", undefined],
    ["arquivo.xyz", undefined],
  ])("opens %s with %s", (name, expected) => {
    expect(findAssociation(applications, name)?.id).toBe(expected);
  });

  it("has a single default application per extension", () => {
    const extensions = applications.flatMap((application) => application.opens ?? []);
    expect(new Set(extensions).size).toBe(extensions.length);
  });
});
