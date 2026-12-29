import { expect, test, type Page } from "@playwright/test";

const fixture = "fixtures/smoke-case/smoke-case.mystery";

const appWindow = (page: Page, title: string) =>
  page.getByRole("dialog", { name: title, exact: true });

async function openApp(page: Page, name: string) {
  await page.getByRole("button", { name: "Menu iniciar" }).click();
  await page.getByRole("menuitem", { name, exact: true }).click();
}

test("a request is granted only with evidence that justifies it", async ({ page }) => {
  await page.goto("/");
  await openApp(page, "Central de casos");
  await page.getByLabel("Arquivo do caso").setInputFiles(fixture);
  await page.getByRole("button", { name: "Iniciar caso" }).click();

  await openApp(page, "E-mail");
  const mail = appWindow(page, "E-mail");
  await mail.getByRole("button", { name: "Enviados" }).click();
  await mail.getByRole("button", { name: /Re: Planilha de teste/ }).click();
  const save = mail.getByRole("button", { name: "Salvar como evidência" });
  await save.click();
  await expect(mail.getByText("Evidência 1")).toBeVisible();
  await mail.getByRole("button", { name: "Entrada (1)" }).click();
  await expect(mail.getByText("Segue a tabela.")).toBeVisible();
  await save.click();
  await expect(mail.getByText("Evidência 2")).toBeVisible();
  await mail.getByRole("button", { name: "Fechar", exact: true }).click();

  await openApp(page, "Pedidos");
  const requests = appWindow(page, "Pedidos");
  await requests.getByRole("button", { name: "Entendi" }).click();
  const send = requests.getByRole("button", { name: "Enviar pedido" });
  await expect(send).toBeDisabled();
  const wrong = requests.getByRole("checkbox", { name: /Evidência \d\s*Planilha de teste/ });
  await wrong.check();
  await send.click();
  await expect(requests.getByText("Negado", { exact: true }).last()).toBeVisible();
  await wrong.check();
  await send.click();
  await expect(requests.getByRole("status")).toContainText("já foram negadas");
  await requests.getByRole("checkbox", { name: /Re: Planilha de teste/ }).check();
  await send.click();
  await expect(requests.getByText("O pedido foi aceito.")).toBeVisible();
  await expect(page.getByText("O registro chegou.").first()).toBeVisible();
  await expect(send).toHaveCount(0);
});
