import { expect, test, type Page } from "@playwright/test";

const fixture = "fixtures/smoke-case/smoke-case.mystery";

const appWindow = (page: Page, title: string) =>
  page.getByRole("dialog", { name: title, exact: true });

async function openApp(page: Page, name: string) {
  await page.getByRole("button", { name: "Menu iniciar" }).click();
  await page.getByRole("menuitem", { name, exact: true }).click();
}

test.beforeEach(async ({ page }) => {
  await page.goto("/");
  await openApp(page, "Central de casos");
  await page.getByLabel("Arquivo do caso").setInputFiles(fixture);
  await page.getByRole("button", { name: "Iniciar caso" }).click();
});

test("shows on the map where a photo was taken", async ({ page }) => {
  await page.getByRole("button", { name: "Notebook de teste (Notebook)" }).click();
  await page.getByRole("option", { name: "Documentos", exact: true }).dblclick();
  await page.getByRole("option", { name: "foto.jpg", exact: true }).click({ button: "right" });
  await page.getByRole("menuitem", { name: "Abrir com Metadados" }).click();
  await appWindow(page, "foto.jpg").getByRole("button", { name: "Ver no mapa" }).click();
  await expect(appWindow(page, "Mapa").getByText("-3.10000, -60.02500").first()).toBeVisible();
});

test("marks, renames, measures and keeps the marks", async ({ page }) => {
  await openApp(page, "Mapa");
  const map = appWindow(page, "Mapa");
  await map.getByRole("button", { name: "Entendi" }).click();
  const search = map.getByLabel("Lugar ou coordenadas");
  await search.fill("10, 10");
  await search.press("Enter");
  await expect(map.getByText("Fica fora deste mapa.")).toBeVisible();
  await search.fill("estacao");
  await search.press("Enter");
  await map.getByRole("button", { name: "Marcar aqui" }).click();
  const mark = map.getByLabel("Nome da marca");
  await expect(mark).toHaveValue("Estação de teste");
  await mark.fill("Encontro");
  await mark.press("Enter");

  const drawing = map.getByRole("img", { name: "Mapa: Área de teste" });
  await map.getByRole("button", { name: "Medir" }).click();
  await drawing.click({ position: { x: 200, y: 200 } });
  await drawing.click({ position: { x: 400, y: 200 } });
  await expect(map.getByText(/^Caminho: \d/)).toBeVisible();
  await expect(map.getByText("De bicicleta")).toBeVisible();
  await map.getByRole("button", { name: "Marcar", exact: true }).click();
  await drawing.click({ position: { x: 300, y: 260 } });
  await expect(mark).toHaveCount(2);
  await page.reload();
  await expect(mark.first()).toHaveValue("Encontro");
  await map.getByRole("button", { name: "Tirar marca: Encontro" }).click();
  await expect(mark).toHaveCount(1);
});
