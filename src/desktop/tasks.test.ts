import { expect, it } from "vitest";
import { kindOfName, orderByTask, taskOf } from "./tasks.ts";

const tools = ["compare", "metadata", "vault", "hash", "hex", "decoder", "viewer", "notepad"].map(
  (id) => ({ id }),
);
const names = ["a.jpg", "a.wav", "a.cam", "a.pdf", "a.csv", "a.txt", "a.cofre", "a.zip", "a.qq", "a"];

it("offers every tool for every file, each with its own words", () => {
  for (const name of names) {
    const ordered = orderByTask(tools, name);
    expect(ordered).toHaveLength(tools.length);
    expect(new Set(ordered.map(({ id }) => taskOf(id, name))).size).toBe(tools.length);
  }
});

it("starts with what usually helps for the kind of file", () => {
  const first = (name: string) => orderByTask(tools, name)[0]?.id;
  expect(first("foto.JPG")).toBe("viewer");
  expect(first("x.cofre")).toBe("vault");
  expect(first("sem-tipo")).toBe("hex");
});

it("judges by the name alone, so that a disguise is not given away", () => {
  expect(kindOfName("imagem.jpg")).toBe("image");
  expect(taskOf("metadata", "imagem.jpg")).toBe(taskOf("metadata", "outra.png"));
});
