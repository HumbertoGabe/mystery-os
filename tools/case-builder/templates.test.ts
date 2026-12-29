import { describe, expect, it } from "vitest";
import { handwritten, receipt, statement } from "./templates.ts";

const pages = {
  receipt: receipt({
    shop: "Loja <b>",
    lines: ["Rua de teste, 1"],
    items: [{ name: "Item & A", price: "10,00" }],
    total: "10,00",
    footer: ["Obrigado"],
  }),
  statement: statement({
    sender: "Loja <b>",
    title: "Item & A",
    details: [["Número", "1"]],
    columns: ["Data", "Valor"],
    rows: [["01/03/2026", "10,00"]],
  }),
  handwritten: handwritten({ text: "Loja <b>\nItem & A" }),
};

describe("templates", () => {
  it.each(Object.entries(pages))("%s shows the text as it was written", (_, page) => {
    expect(page.html).toContain("Loja &lt;b&gt;");
    expect(page.html).toContain("Item &amp; A");
    // Details must stay sharp when the player zooms.
    expect(Math.max(page.width, page.height)).toBeGreaterThanOrEqual(2000);
  });
});
