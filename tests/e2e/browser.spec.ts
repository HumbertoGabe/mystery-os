import { expect, test, type Page } from "@playwright/test";

const fixture = "fixtures/smoke-case/smoke-case.mystery";

const appWindow = (page: Page, title: string) =>
  page.getByRole("dialog", { name: title, exact: true });

async function openApp(page: Page, name: string) {
  await page.getByRole("button", { name: "Menu iniciar" }).click();
  await page.getByRole("menuitem", { name, exact: true }).click();
}

test("searches, follows links, goes back and saves a page", async ({ page }) => {
  const outside: string[] = [];
  page.on("request", (request) => {
    if (request.url().includes(".example")) outside.push(request.url());
  });
  await page.goto("/");
  await openApp(page, "Central de casos");
  await page.getByLabel("Arquivo do caso").setInputFiles(fixture);
  await page.getByRole("button", { name: "Iniciar caso" }).click();
  await openApp(page, "Navegador");
  const browser = appWindow(page, "Navegador");
  await browser.getByRole("button", { name: "Entendi" }).click();

  const bar = browser.getByRole("textbox", { name: "Endereço ou busca" });
  await bar.fill("reservada");
  await bar.press("Enter");
  await expect(browser.getByRole("status")).toContainText("Nada encontrado");
  await bar.fill("testar navegador");
  await bar.press("Enter");
  await browser.getByRole("button", { name: /Páginas de teste/ }).click();
  await browser.getByRole("link", { name: "portão azul" }).click();
  await expect(browser.getByText("O portão azul abre às")).toBeVisible();
  await expect(bar).toHaveValue("paginas.example/portao");
  await browser.getByRole("button", { name: "Salvar como evidência" }).click();
  await expect(browser.getByText("Evidência 1")).toBeVisible();

  await browser.getByRole("link", { name: "Página que não existe" }).click();
  await expect(browser.getByText("Página não encontrada")).toBeVisible();
  await browser.getByRole("button", { name: "Voltar", exact: true }).click();
  await expect(browser.getByText("O portão azul abre às")).toBeVisible();

  await bar.fill("https://paginas.example/reservada/");
  await bar.press("Enter");
  await expect(browser.getByText("Esta página não aparece na busca.")).toBeVisible();
  await browser.getByRole("button", { name: "Visitadas" }).click();
  await expect(
    browser.getByRole("region", { name: "Páginas visitadas" }).getByRole("listitem"),
  ).toHaveCount(3);
  expect(outside).toEqual([]);
});
