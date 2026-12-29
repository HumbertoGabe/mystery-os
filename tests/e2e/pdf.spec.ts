import { expect, test, type Page } from "@playwright/test";

const fixture = "fixtures/smoke-case/smoke-case.mystery";

const appWindow = (page: Page, title: string) =>
  page.getByRole("dialog", { name: title, exact: true });
const item = (page: Page, name: string) => page.getByRole("option", { name, exact: true });

async function openApp(page: Page, name: string) {
  await page.getByRole("button", { name: "Menu iniciar" }).click();
  await page.getByRole("menuitem", { name, exact: true }).click();
}

test.beforeEach(async ({ page }) => {
  await page.goto("/");
  await openApp(page, "Central de casos");
  await page.getByLabel("Arquivo do caso").setInputFiles(fixture);
  await page.getByRole("button", { name: "Iniciar caso" }).click();
  await page.getByRole("button", { name: "Notebook de teste (Notebook)" }).click();
  await item(page, "Documentos").dblclick();
});

test("shows a PDF page by page, with text to select, and saves what is on screen", async ({ page }) => {
  await item(page, "relatorio.pdf").dblclick();
  const viewer = appWindow(page, "relatorio.pdf");
  await viewer.getByRole("button", { name: "Entendi" }).click();
  await expect(viewer.getByText("Página 1 de 2")).toBeVisible();
  await expect(viewer.getByRole("button", { name: "Anterior" })).toBeDisabled();
  const first = viewer.getByRole("document", { name: "Página 1" });

  // The text sits over its own drawing: about the width that the page gives to it.
  const line = first.getByText("Documento de teste");
  const [text, sheet] = [await line.boundingBox(), await first.boundingBox()];
  if (!text || !sheet) throw new Error("not drawn");
  expect((text.x - sheet.x) / sheet.width).toBeCloseTo(40 / 420, 1);
  expect(text.width / sheet.width).toBeGreaterThan(0.3);
  expect(text.width / sheet.width).toBeLessThan(0.45);
  await first.getByText("Codigo coberto").click({ clickCount: 3 });
  expect(await page.evaluate(() => getSelection()?.toString().trim())).toBe("Codigo coberto: KX-31");

  await viewer.getByRole("button", { name: "Aumentar zoom" }).click();
  await expect.poll(async () => (await first.boundingBox())?.width).toBeGreaterThan(sheet.width * 1.2);
  await viewer.getByRole("button", { name: "Ajustar" }).click();
  await expect
    .poll(async () => Math.round((await first.boundingBox())?.width ?? 0))
    .toBe(Math.round(sheet.width));

  await viewer.getByRole("region", { name: "Documento" }).press("PageDown");
  await expect(viewer.getByText("Página 2 de 2")).toBeVisible();
  await expect(viewer.getByText("Segunda pagina de teste")).toBeVisible();
  await expect(viewer.getByRole("button", { name: "Próxima" })).toBeDisabled();
  await viewer.getByRole("button", { name: "Salvar recorte" }).click();
  await expect(page.getByText("Recorte salvo")).toBeVisible();
});

test("finds a PDF by its text, and reads its metadata", async ({ page }) => {
  await openApp(page, "Busca");
  const search = appWindow(page, "Busca");
  await search.getByRole("searchbox").fill("segunda pagina");
  await search.getByRole("searchbox").press("Enter");
  await expect(search.getByRole("button", { name: /relatorio\.pdf/ })).toBeVisible();
  await search.getByRole("button", { name: "Fechar" }).click();

  await item(page, "relatorio.pdf").click({ button: "right" });
  await page.getByRole("menuitem", { name: "Abrir com Metadados" }).click();
  const label = page.getByRole("article", { name: "Etiqueta" });
  await expect(label.getByText("Escritor 3")).toBeVisible();
  await expect(label.getByText("2026-02-26 10:15:00 -04:00")).toBeVisible();
});

test("compares the texts of a PDF and of its copy", async ({ page }) => {
  for (const name of ["relatorio.pdf", "leia-me.txt"]) {
    await item(page, name).click({ button: "right" });
    await page.getByRole("menuitem", { name: "Abrir com Comparador" }).click();
    const app = appWindow(page, "Comparador");
    if (name === "relatorio.pdf") {
      await app.getByRole("button", { name: "Entendi" }).click();
      await app.getByRole("button", { name: "Minimizar" }).click();
    } else {
      await expect(app.getByText("Codigo coberto", { exact: false })).toBeVisible();
      await expect(app.getByText(/linhas diferentes/)).toBeVisible();
    }
  }
});

test("says so when a file is not the PDF that its name promises", async ({ page }) => {
  await openApp(page, "Terminal");
  const terminal = appWindow(page, "Terminal");
  const input = terminal.getByRole("textbox");
  await input.fill('cp "/Notebook de teste/Documentos/leia-me.txt" "/Estação de trabalho/Documentos/falso.pdf"');
  await input.press("Enter");
  await terminal.getByRole("button", { name: "Fechar" }).click();
  await openApp(page, "Busca");
  await appWindow(page, "Busca").getByRole("searchbox").fill("falso");
  await appWindow(page, "Busca").getByRole("searchbox").press("Enter");
  await appWindow(page, "Busca").getByRole("button", { name: /falso\.pdf/ }).click();
  await expect(page.getByText("Não foi possível mostrar como PDF")).toBeVisible();
});
