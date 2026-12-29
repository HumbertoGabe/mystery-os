import { expect, test, type Page } from "@playwright/test";

const fixture = "fixtures/smoke-case/smoke-case.mystery";

const appWindow = (page: Page, title: string) =>
  page.getByRole("dialog", { name: title, exact: true });

async function openApp(page: Page, name: string) {
  await page.getByRole("button", { name: "Menu iniciar" }).click();
  await page.getByRole("menuitem", { name, exact: true }).click();
}

test("a person changes the story for the right proof, and leaves for wrong ones", async ({
  page,
}) => {
  test.slow();
  await page.goto("/");
  await openApp(page, "Central de casos");
  await page.getByLabel("Arquivo do caso").setInputFiles(fixture);
  await page.getByRole("button", { name: "Iniciar caso" }).click();

  await openApp(page, "Mensagens");
  const chats = appWindow(page, "Mensagens");
  await chats.getByRole("button", { name: /Pessoa Um/ }).first().click();
  await chats.getByRole("button", { name: "Salvar como evidência" }).first().click();
  await expect(chats.getByText("Evidência 1")).toBeVisible();
  await chats.getByRole("button", { name: "Fechar", exact: true }).click();

  await openApp(page, "Interrogatório");
  const room = appWindow(page, "Interrogatório");
  await room.getByRole("button", { name: "Entendi" }).click();
  await room.getByRole("button", { name: "Você recebeu a tabela?" }).click();
  await expect(room.getByText("Não recebi tabela nenhuma.")).toBeVisible();

  // The statements are evidence too, and make two more wrong proofs.
  const saves = room.getByRole("button", { name: "Salvar como evidência" });
  await saves.nth(0).click();
  await expect(room.getByText("Evidência 2")).toBeVisible();
  await saves.nth(1).click();
  await expect(room.getByText("Evidência 3")).toBeVisible();

  const show = async (evidence: RegExp) => {
    await room.getByRole("button", { name: /Mostrar evidência sobre: Não recebi/ }).click();
    await room.getByRole("button", { name: evidence }).click();
  };
  await show(/Evidência 1/);
  await expect(room.getByRole("status")).toContainText("mais 2 provas");
  await show(/Evidência 1/);
  await expect(room.getByRole("status")).toContainText("Você já mostrou isso");
  await show(/Evidência 2/);
  await show(/Evidência 3/);
  await expect(room.getByRole("status")).toContainText("foi embora");
  await expect(room.getByText("Já respondi o bastante por hoje.")).toBeVisible();

  await openApp(page, "E-mail");
  const mail = appWindow(page, "E-mail");
  await mail.getByRole("button", { name: "Enviados" }).click();
  await mail.getByRole("button", { name: /Re: Planilha de teste/ }).click();
  await mail
    .getByRole("article")
    .filter({ hasText: "O número do pedido" })
    .getByRole("button", { name: "Salvar como evidência" })
    .click();
  await expect(mail.getByText("Evidência 4")).toBeVisible();
  await mail.getByRole("button", { name: "Fechar", exact: true }).click();

  await room.getByRole("button", { name: "Chamar de novo" }).click();
  await show(/Evidência 4/);
  await expect(room.getByText("Está bem, eu recebi.")).toBeVisible();
  await room.getByRole("button", { name: "Qual era o número do pedido?" }).click();
  await page.reload();
  await expect(room.getByText("Era o 7788.")).toBeVisible();
});
