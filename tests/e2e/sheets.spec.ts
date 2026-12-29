import { expect, test, type Page } from "@playwright/test";

const fixture = "fixtures/smoke-case/smoke-case.mystery";

const appWindow = (page: Page, title: string) =>
  page.getByRole("dialog", { name: title, exact: true });

async function openApp(page: Page, name: string) {
  await page.getByRole("button", { name: "Menu iniciar" }).click();
  await page.getByRole("menuitem", { name, exact: true }).click();
}

test("sheets are confirmed only together, and stay so", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("button", { name: "Menu iniciar" }).click();
  await expect(page.getByRole("menuitem", { name: "Evidências" })).toBeVisible();
  // Nothing to identify without a case.
  await expect(page.getByRole("menuitem", { name: "Fichas" })).toHaveCount(0);
  await page.keyboard.press("Escape");

  await openApp(page, "Central de casos");
  await page.getByLabel("Arquivo do caso").setInputFiles(fixture);
  await page.getByRole("button", { name: "Iniciar caso" }).click();
  await openApp(page, "Fichas");
  const sheets = appWindow(page, "Fichas");
  await sheets.getByRole("button", { name: "Entendi" }).click();
  await expect(sheets.getByRole("img", { name: "Trecho de foto.jpg" })).toBeVisible();

  const fill = async (title: string, name: string, role: string) => {
    const sheet = sheets.getByRole("article", { name: title });
    await sheet.getByLabel("Nome").selectOption(name);
    await sheet.getByLabel("Papel no teste").selectOption(role);
  };
  await fill("Quem estava com a câmera?", "Pessoa Um", "Tirou a foto");
  await fill("Quem respondeu ao e-mail?", "Pessoa Dois", "Recebeu a tabela");
  await fill("Quem falta?", "Pessoa Três", "Recebeu a tabela");
  await expect(sheets.getByRole("status")).toHaveText("0 fichas confirmadas");
  await fill("Quem falta?", "Pessoa Três", "Não aparece");
  await expect(sheets.getByRole("status")).toHaveText("3 fichas confirmadas");
  await expect(page.getByText("As três fichas estão certas.").first()).toBeVisible();
  await expect(sheets.getByRole("combobox")).toHaveCount(0);

  await page.reload();
  await expect(sheets.getByText("Confirmada", { exact: true })).toHaveCount(3);
});
