import { expect, it } from "vitest";
import { parseLinks } from "./markdown.ts";

it("splits links from the text around them", () => {
  expect(parseLinks("Veja [a **ponte**](x.example/a) e [b](c).")).toEqual([
    "Veja ",
    { text: "a **ponte**", address: "x.example/a" },
    " e ",
    { text: "b", address: "c" },
    ".",
  ]);
  expect(parseLinks("sem [link] (aqui)")).toEqual(["sem [link] (aqui)"]);
  expect(parseLinks("")).toEqual([]);
});
