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

test("the archive shows records only for a narrow search", async ({ page }) => {
  await openApp(page, "Arquivo policial");
  const archive = appWindow(page, "Arquivo policial");
  await archive.getByRole("button", { name: "Entendi" }).click();
  await archive.getByLabel("Placa").fill("tst");
  await archive.getByRole("button", { name: "Consultar" }).click();
  await expect(archive.getByRole("status")).toContainText("24 registros. Preencha mais");
  await archive.getByLabel("Cor").fill("prata");
  await archive.getByLabel("Placa").fill("12");
  await archive.getByLabel("Responsável").fill("pessoa tres");
  await archive.getByLabel("Placa").fill("");
  await archive.getByRole("button", { name: "Consultar" }).click();
  await expect(archive.getByRole("status")).toHaveText("1 registro");
  await expect(archive.getByRole("definition").filter({ hasText: "TST-1259" })).toBeVisible();
  await archive.getByRole("button", { name: "Salvar como evidência" }).click();
  await expect(archive.getByText("Evidência 1")).toBeVisible();
});

test("records of a device: order, filter, and a page in the browser", async ({ page }) => {
  await openApp(page, "Vestígios");
  const traces = appWindow(page, "Vestígios");
  await traces.getByRole("button", { name: "Entendi" }).click();
  const rows = traces.getByRole("table").getByRole("row");
  // 14:10 UTC, in the time zone of the device.
  await expect(rows.nth(1)).toContainText("01/03/2026, 10:10");
  await traces.getByRole("button", { name: "Quando" }).click();
  await traces.getByRole("button", { name: /Quando/ }).click();
  await expect(rows.nth(1)).toContainText("10:12");
  await traces.getByRole("searchbox").fill("digitou");
  await expect(rows).toHaveCount(2);
  await rows.nth(1).getByRole("button", { name: "Salvar como evidência" }).click();
  await expect(rows.nth(1)).toContainText("Evidência 1");
  await rows.nth(1).getByRole("link").click();
  await expect(appWindow(page, "Navegador").getByText("Bem-vindo")).toBeVisible();
});
