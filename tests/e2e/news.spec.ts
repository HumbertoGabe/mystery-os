import { expect, test, type Page } from "@playwright/test";
import { turnOffMiniGames } from "./without-minigames.ts";

const appWindow = (page: Page, title: string) =>
  page.getByRole("dialog", { name: title, exact: true });
const item = (page: Page, name: string) => page.getByRole("option", { name, exact: true });
const icon = (page: Page, name: string) =>
  page
    .getByRole("group", { name: "Ícones da área de trabalho" })
    .getByRole("button", { name, exact: true });
const notice = (page: Page, title: string) =>
  page.getByRole("status").getByRole("listitem").filter({ hasText: title });

async function openApp(page: Page, name: string) {
  await page.getByRole("button", { name: "Menu iniciar" }).click();
  await page.getByRole("menuitem", { name, exact: true }).click();
}

/** Until the protected file, which brings a device, a question and an e-mail. */
async function openSecret(page: Page) {
  await page.goto("/");
  await turnOffMiniGames(page);
  await openApp(page, "Central de casos");
  await page.getByLabel("Arquivo do caso").setInputFiles("fixtures/smoke-case/smoke-case.mystery");
  await page.getByRole("button", { name: "Iniciar caso" }).click();
  await page.getByRole("button", { name: "Notebook de teste (Notebook)" }).click();
  await appWindow(page, "Central de casos").getByRole("button", { name: "Fechar" }).click();
  await item(page, "Documentos").dblclick();
  await item(page, "imagem.jpg").click({ button: "right" });
  await page.getByRole("menuitem", { name: "Extrair para a pasta do caso" }).click();
  await item(page, "interno").dblclick();
  await item(page, "segredo.cofre").dblclick();
  const vault = appWindow(page, "segredo.cofre");
  await vault.getByLabel("Senha", { exact: true }).fill("aguia 7");
  await vault.getByRole("button", { name: "Abrir arquivo" }).click();
  await expect(notice(page, "Novo dispositivo")).toBeVisible();
  await vault.getByRole("button", { name: "Fechar" }).click();
}

test("each notice opens what it is about", async ({ page }) => {
  await openSecret(page);
  await expect(page.getByRole("button", { name: "Menu iniciar" })).toHaveAccessibleDescription(
    /\d novidades/,
  );
  await expect(icon(page, "Dispositivos")).toHaveAccessibleDescription("1 dispositivo novo");
  await expect(icon(page, "Laudo pericial")).toHaveAccessibleDescription("1 quesito novo");

  // The whole notice can be clicked, not only its text.
  await notice(page, "Novo dispositivo").click({ position: { x: 20, y: 12 } });
  await expect(notice(page, "Novo dispositivo")).toHaveCount(0);
  const devices = appWindow(page, "Dispositivos");
  await expect(devices.getByRole("heading", { name: "Pen drive de teste" })).toBeVisible();
  await expect(icon(page, "Dispositivos")).not.toHaveAccessibleDescription(/\d/);

  await notice(page, "Novo quesito").getByRole("button", { name: "Abrir" }).click();
  const question = appWindow(page, "Laudo pericial").getByRole("group", {
    name: /etiqueta do pen drive/,
  });
  await expect(question).toBeInViewport();
  await expect(question.getByText("Novo", { exact: true })).toBeVisible();
  await expect(icon(page, "Laudo pericial")).not.toHaveAccessibleDescription(/\d/);

  await notice(page, "Novo e-mail").getByRole("button", { name: "Abrir" }).click();
  await expect(
    appWindow(page, "E-mail").getByRole("heading", { name: "Pen drive encontrado" }),
  ).toBeVisible();
});

test("the list of news in the case center opens the same things", async ({ page }) => {
  await openSecret(page);
  await page.reload();
  await openApp(page, "Central de casos");
  await appWindow(page, "Central de casos")
    .getByRole("region", { name: "Novidades" })
    .getByRole("button", { name: /Novo e-mail/ })
    .click();
  await expect(
    appWindow(page, "E-mail").getByRole("heading", { name: "Pen drive encontrado" }),
  ).toBeVisible();
});

test("the stamp of an evidence opens it", async ({ page }) => {
  await openSecret(page);
  await item(page, "codigo.txt").click({ button: "right" });
  await page.getByRole("menuitem", { name: "Salvar como evidência" }).click();
  await notice(page, "Evidência 1 salva").getByRole("button", { name: "Abrir" }).click();
  await expect(
    appWindow(page, "Evidências").getByRole("article", { name: "Evidência 1" }),
  ).toContainText("codigo.txt");
});

test("devices are kept apart, and each one shows only what it has", async ({ page }) => {
  await openSecret(page);
  await openApp(page, "Dispositivos");
  const devices = appWindow(page, "Dispositivos");
  await expect(devices.getByRole("region")).toHaveCount(2);
  const drives = devices.getByRole("region", { name: "Pen drives" });
  await expect(drives.getByText("Novo", { exact: true })).toBeVisible();

  await devices
    .getByRole("region", { name: "Notebooks" })
    .getByRole("button", { name: /Notebook de teste/ })
    .click();
  await expect(devices.getByRole("region", { name: "Conversas" })).toContainText("Pessoa Um");
  await devices.getByRole("region", { name: "E-mails" }).getByText("Enviados").click();
  await expect(
    appWindow(page, "E-mail").getByRole("button", { name: "Enviados", exact: true }),
  ).toHaveAttribute("aria-current", "true");

  await openApp(page, "Dispositivos");
  await devices.getByRole("button", { name: "Dispositivos", exact: true }).click();
  await drives.getByRole("button", { name: /Pen drive de teste/ }).click();
  await expect(devices.getByRole("region")).toHaveCount(1);
  await devices.getByRole("button", { name: "etiqueta.txt" }).click();
  await expect(appWindow(page, "etiqueta.txt")).toBeVisible();
  await expect(notice(page, "Celular de teste")).toBeVisible();
});

test("the same conversation can be read from both devices", async ({ page }) => {
  await openSecret(page);
  await openApp(page, "Mensagens");
  const messages = appWindow(page, "Mensagens");
  const list = messages.getByRole("list", { name: "Conversas" });
  await expect(list.getByText("Novo para você")).toHaveCount(1);
  await list.getByRole("button", { name: /Pessoa Um/ }).click();
  await expect(list.getByText("Novo para você")).toHaveCount(0);
  // Nothing says that there is another side before its device arrives.
  await expect(messages.getByRole("button", { name: "Lado a lado" })).toHaveCount(0);

  await notice(page, "Novo dispositivo").getByRole("button", { name: "Abrir" }).click();
  await appWindow(page, "Dispositivos").getByRole("button", { name: "etiqueta.txt" }).click();
  await openApp(page, "Mensagens");
  await expect(messages.getByRole("heading", { name: "Celulares" })).toBeVisible();
  await messages.getByRole("button", { name: "Ver no outro: Celular de teste" }).click();
  await expect(messages.getByText("Extraída de: Celular de teste")).toBeVisible();

  await messages.getByRole("button", { name: "Lado a lado" }).click();
  await expect(messages.getByText("Extraída de: Celular de teste")).toBeInViewport();
  await expect(messages.getByText("Extraída de: Notebook de teste")).toBeInViewport();
  await messages.getByRole("button", { name: "Voltar para a lista" }).click();
  await expect(list).toBeVisible();
});


test("a phone opens as its owner left it", async ({ page }) => {
  await openSecret(page);
  await notice(page, "Novo dispositivo").getByRole("button", { name: "Abrir" }).click();
  const devices = appWindow(page, "Dispositivos");
  await devices.getByRole("button", { name: "etiqueta.txt" }).click();
  await appWindow(page, "etiqueta.txt").getByRole("button", { name: "Fechar" }).click();
  await devices.getByRole("button", { name: "Dispositivos", exact: true }).click();
  await devices.getByRole("button", { name: /Celular de teste/ }).click();
  await expect(devices.getByRole("region", { name: "Sobre o aparelho" })).toContainText("Pessoa Um");

  const phone = devices.getByRole("region", { name: "Tela de Celular de teste" });
  const back = phone.getByRole("button", { name: "Voltar à tela inicial" });
  await phone.getByRole("button", { name: "Ligações" }).click();
  await expect(phone.getByRole("listitem").first()).toContainText("(11) 5550-0199");
  await phone.getByRole("button", { name: "Salvar (11) 5550-0199 como evidência" }).click();
  await expect(notice(page, "Evidência 1 salva")).toBeVisible();
  await back.click();
  await phone.getByRole("button", { name: "Contatos" }).click();
  await expect(phone.getByText("(92) 5550-0102")).toBeVisible();
  await back.click();
  await phone.getByRole("button", { name: "Mensagens" }).click();
  await phone.getByRole("button", { name: /Pessoa Dois/ }).click();
  await expect(phone.getByText("Esta mensagem só existe no celular.")).toBeVisible();
  await phone.getByRole("button", { name: "Voltar às conversas" }).click();
  await back.click();
  await phone.getByRole("button", { name: "Receitas" }).click();
  await expect(phone.getByText("Guarda receitas de bolo.")).toBeVisible();
  await back.click();
  await phone.getByRole("button", { name: "Galeria" }).click();
  await phone.getByRole("button", { name: "quadro.svg" }).click();
  await expect(appWindow(page, "quadro.svg")).toBeVisible();
});
