import { expect, test, type Page } from "@playwright/test";

const fixture = "fixtures/smoke-case/smoke-case.mystery";

async function openApp(page: Page, name: string) {
  await page.getByRole("button", { name: "Menu iniciar" }).click();
  await page.getByRole("menuitem", { name, exact: true }).click();
}

test("puts the pieces of a deleted file in order and opens it", async ({ page }) => {
  await page.goto("/");
  await openApp(page, "Central de casos");
  await page.getByLabel("Arquivo do caso").setInputFiles(fixture);
  await page.getByRole("button", { name: "Iniciar caso" }).click();
  await openApp(page, "Recuperador");
  const recovery = page.getByRole("dialog", { name: "Recuperador", exact: true });
  await recovery.getByRole("button", { name: "Entendi" }).click();
  const file = recovery.getByRole("listitem", { name: "sequência.txt" });
  await expect(file).toContainText("Em 3 pedaços, fora de ordem.");

  await file.getByRole("button", { name: "Juntar e recuperar" }).click();
  await expect(page.getByText("Os pedaços não se encaixam")).toBeVisible();
  // The end of the file was found first.
  await file.getByRole("button", { name: "Descer pedaço 1" }).click();
  await file.getByRole("button", { name: "Descer pedaço 2" }).click();
  await file.getByRole("button", { name: "Juntar e recuperar" }).click();
  await expect(file).toContainText("Já recuperado na pasta do caso.");
  await page.getByRole("button", { name: "Abrir", exact: true }).last().click();
  await expect(
    page.getByRole("dialog", { name: "sequência.txt" }).getByRole("textbox"),
  ).toHaveValue("A primeira parte termina no meio de uma palavra, e a segunda termina aqui: código TUCANO.");

  const partial = recovery.getByRole("listitem", { name: "incompleto.txt" });
  await expect(partial).toContainText("Parte foi gravada por cima");
});
