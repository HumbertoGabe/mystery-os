import { expect, test, type Page } from "@playwright/test";
import { turnOffMiniGames } from "./without-minigames.ts";

const appWindow = (page: Page, title: string) =>
  page.getByRole("dialog", { name: title, exact: true });
const item = (page: Page, name: string) => page.getByRole("option", { name, exact: true });

async function openApp(page: Page, name: string) {
  await page.getByRole("button", { name: "Menu iniciar" }).click();
  await page.getByRole("menuitem", { name, exact: true }).click();
}

test.beforeEach(async ({ page }) => {
  await page.goto("/");
  await turnOffMiniGames(page);
  await openApp(page, "Central de casos");
  await page.getByLabel("Arquivo do caso").setInputFiles("fixtures/smoke-case/smoke-case.mystery");
  await page.getByRole("button", { name: "Iniciar caso" }).click();
  await expect(page.getByRole("button", { name: "Pasta do caso" })).toBeVisible();
});

test("reads a mailbox: folders, threads, search, attachment and evidence", async ({ page }) => {
  await openApp(page, "E-mail");
  const mail = appWindow(page, "E-mail");
  const list = mail.getByRole("list", { name: "E-mails" });
  await list.getByRole("button", { name: /Planilha de teste/ }).click();
  const reader = mail.getByRole("region", { name: "Conversa" });
  await expect(reader).toContainText("Pessoa Um <um@teste.example>");
  // 18:30 UTC, in the time zone of the device.
  await expect(reader).toContainText("01/03/2026, 14:30");

  await reader.getByRole("button", { name: "Enviados (1)" }).click();
  await expect(reader).toContainText("pedido é 7788");
  await reader.getByRole("button", { name: "Salvar como evidência" }).click();
  await expect(page.getByRole("status")).toContainText("Evidência 1 salva");

  await mail.getByRole("searchbox").fill("SEGUE a tabela");
  await expect(list.getByRole("button")).toHaveCount(1);
  await list.getByRole("button").click();
  await reader.getByRole("button", { name: /tabela\.csv/ }).click();
  await expect(appWindow(page, "tabela.csv").getByRole("table")).toContainText("10,50");
  await appWindow(page, "tabela.csv").getByRole("button", { name: "Fechar" }).click();

  await mail.getByRole("searchbox").fill("inexistente");
  await expect(mail.getByText("Nada encontrado.")).toBeVisible();
  await openApp(page, "Evidências");
  await expect(appWindow(page, "Evidências")).toContainText("Re: Planilha de teste");
});

test("reads a conversation: dates, picture, search and evidence", async ({ page }) => {
  await openApp(page, "Mensagens");
  const messages = appWindow(page, "Mensagens");
  await messages.getByRole("list", { name: "Conversas" }).getByRole("button").click();
  const chat = messages.getByRole("region", { name: "Conversa: Pessoa Um" });
  // Two days in UTC-4, though both are 28/02 in UTC.
  await expect(chat.getByText("27/02/2026")).toBeVisible();
  await expect(chat.getByText("28/02/2026")).toBeVisible();
  await expect(chat.locator("img")).toBeVisible();

  await messages.getByRole("searchbox").fill("portao");
  await messages.getByRole("button", { name: /^Pessoa Dois: Encontro/ }).click();
  await expect(chat.getByText("Encontro às 15h no portão azul.")).toBeInViewport();
  await chat
    .getByRole("listitem")
    .filter({ hasText: "portão azul" })
    .getByRole("button", { name: "Salvar como evidência" })
    .click();
  await expect(page.getByRole("status")).toContainText("Evidência 1 salva");

  await chat.getByRole("button", { name: /foto\.jpg/ }).click();
  await expect(appWindow(page, "foto.jpg").getByRole("img", { name: "foto.jpg" })).toBeVisible();
});

test("an attachment opens with the program chosen in its menu", async ({ page }) => {
  await openApp(page, "Mensagens");
  const messages = appWindow(page, "Mensagens");
  await messages.getByRole("list", { name: "Conversas" }).getByRole("button").click();
  await messages.getByRole("button", { name: /foto\.jpg/ }).click({ button: "right" });
  await page.getByRole("menuitem", { name: "Abrir com Metadados" }).click();
  await expect(appWindow(page, "foto.jpg")).toContainText("2026:02:27 22:41:09");
});

test("the investigator receives mail during the case", async ({ page }) => {
  await openApp(page, "E-mail");
  const mail = appWindow(page, "E-mail");
  const inbox = mail.getByRole("button", { name: /Minha caixa de entrada/ });
  await inbox.click();
  await expect(mail.getByText("Nenhum e-mail aqui.")).toBeVisible();
  await mail.getByRole("button", { name: "Minimizar" }).click();

  await page.getByRole("button", { name: "Notebook de teste (Notebook)" }).click();
  await item(page, "Documentos").dblclick();
  await item(page, "imagem.jpg").click({ button: "right" });
  await page.getByRole("menuitem", { name: "Extrair para a pasta do caso" }).click();
  await item(page, "interno").dblclick();
  await item(page, "segredo.cofre").dblclick();
  const vault = appWindow(page, "segredo.cofre");
  await vault.getByLabel("Senha", { exact: true }).fill("aguia 7");
  await vault.getByRole("button", { name: "Abrir arquivo" }).click();
  await expect(page.getByRole("status")).toContainText("Novo e-mail para você");

  await openApp(page, "E-mail");
  await expect(inbox).toContainText("1");
  await mail.getByRole("button", { name: /Pen drive encontrado/ }).click();
  await expect(inbox).not.toContainText("1");
  const reader = mail.getByRole("region", { name: "Conversa" });
  await expect(reader.getByRole("button", { name: "Salvar como evidência" })).toHaveCount(0);
  await reader.getByRole("button", { name: /etiqueta\.txt/ }).click();
  await expect(appWindow(page, "etiqueta.txt").getByRole("textbox")).toHaveValue(/PD-55/);
});
