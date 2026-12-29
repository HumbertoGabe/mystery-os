import { expect, test, type Page } from "@playwright/test";

const fixture = "fixtures/smoke-case/smoke-case.mystery";

async function openApp(page: Page, name: string) {
  await page.getByRole("button", { name: "Menu iniciar" }).click();
  await page.getByRole("menuitem", { name, exact: true }).click();
}

test("goes through a recording, corrects its clock and saves a frame", async ({ page }) => {
  await page.goto("/");
  await openApp(page, "Central de casos");
  await page.getByLabel("Arquivo do caso").setInputFiles(fixture);
  await page.getByRole("button", { name: "Iniciar caso" }).click();
  await page.getByRole("button", { name: "Notebook de teste (Notebook)" }).click();
  await page.getByRole("option", { name: "Documentos", exact: true }).dblclick();
  await page.getByRole("option", { name: "portao.cam", exact: true }).dblclick();

  const viewer = page.getByRole("dialog", { name: "portao.cam" });
  await viewer.getByRole("button", { name: "Entendi" }).click();
  await expect(viewer.getByText("01/03/2026 22:14:03")).toBeVisible();
  await viewer.getByRole("slider", { name: "Quadro" }).fill("3");
  await expect(viewer.getByText("quadro 4 de 5, 17 min 27 s depois")).toBeVisible();
  await viewer.getByLabel(/Corrigir o relógio/).fill("-7");
  await expect(viewer.getByText("01/03/2026 22:24:40")).toBeVisible();
  await viewer.getByRole("button", { name: "Salvar recorte" }).click();
  await expect(page.getByText("Recorte salvo")).toBeVisible();

  await viewer.getByRole("button", { name: "Reproduzir" }).click();
  await expect(viewer.getByText("quadro 5 de 5")).toBeVisible();
  await expect(viewer.getByRole("button", { name: "Reproduzir" })).toBeVisible();
});
