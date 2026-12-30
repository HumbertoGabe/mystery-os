import { expect, test, type Page } from "@playwright/test";
import { leaveOnDesk } from "./desk.ts";

const appWindow = (page: Page, title: string) =>
  page.getByRole("dialog", { name: title, exact: true });
const item = (page: Page, name: string) => page.getByRole("option", { name, exact: true });
const desk = (page: Page) => page.getByRole("group", { name: "Ícones da área de trabalho" });
const card = (page: Page) => page.getByRole("region", { name: "Caso aberto" });
const steps = (page: Page) => card(page).getByRole("region", { name: "Primeiros passos" });
const showDesk = (page: Page) => page.getByRole("button", { name: "Mostrar a mesa" }).click();
const find = (page: Page) => page.getByRole("button", { name: "Achar ferramenta" }).click();

async function openApp(page: Page, name: string) {
  await page.getByRole("button", { name: "Menu iniciar" }).click();
  await page.getByRole("menuitem", { name, exact: true }).click();
}

async function startCase(page: Page) {
  await page.goto("/");
  await openApp(page, "Central de casos");
  await page.getByLabel("Arquivo do caso").setInputFiles("fixtures/smoke-case/smoke-case.mystery");
  await page.getByRole("button", { name: "Iniciar caso" }).click();
  await expect(page.getByRole("button", { name: "Pasta do caso" })).toBeVisible();
}

test("the desk has few things, and the drawers have the rest", async ({ page }) => {
  await page.goto("/");
  await expect(desk(page).getByRole("button", { name: "Terminal" })).toHaveCount(0);
  const drawer = desk(page).getByRole("button", { name: "Examinar arquivos" });
  const panel = page.getByRole("region", { name: "Gaveta Examinar arquivos" });
  await drawer.click();
  await expect(panel).toContainText("Abrir arquivos com senha");
  await expect(panel.getByRole("button").first()).toBeFocused();
  await page.keyboard.press("Escape");
  await expect(panel).toHaveCount(0);
  await expect(drawer).toBeFocused();
  await drawer.press("Enter");
  await expect(panel).toBeVisible();
  await drawer.click();
  await expect(panel).toHaveCount(0);

  await drawer.press("Enter");
  await panel.getByRole("button", { name: "Cofre", exact: true }).click();
  await expect(panel).toHaveCount(0);
  await expect(appWindow(page, "Cofre")).toBeVisible();
});

test("a tool left on the desk stays there until it is taken away", async ({ page }) => {
  await page.goto("/");
  await leaveOnDesk(page, "Examinar arquivos", "Metadados");
  await page.reload();
  const icon = desk(page).getByRole("button", { name: "Metadados" });
  await icon.click({ button: "right" });
  await page.getByRole("menuitem", { name: "Tirar da mesa" }).click();
  await expect(icon).toHaveCount(0);
});

test("a tool is found by what the player wants to do", async ({ page }) => {
  await startCase(page);
  await find(page);
  await page.keyboard.type("arquivo com senha");
  await expect(page.getByRole("menuitem").first()).toHaveAccessibleName("Cofre");
  // Going down the list and typing again goes on with the search.
  await page.keyboard.press("ArrowDown");
  await page.keyboard.press("Backspace");
  await expect(page.getByRole("searchbox", { name: "O que você quer fazer?" })).toHaveValue(
    "arquivo com senh",
  );
  await page.keyboard.press("Enter");
  await expect(appWindow(page, "Cofre")).toBeVisible();
});

test("what is not a tool is searched in the case", async ({ page }) => {
  await startCase(page);
  for (const text of ["zebra", "pessoa um"]) {
    await find(page);
    await page.keyboard.type(text);
    await page.getByRole("menuitem", { name: `Procurar “${text}” no caso` }).click();
    await expect(appWindow(page, "Busca").getByLabel("O que procurar")).toHaveValue(text);
  }
});

test("the first steps are ticked as they are done, and then leave", async ({ page }) => {
  await startCase(page);
  const step = (name: RegExp) => steps(page).getByRole("button", { name });
  await expect(step(/resumo/)).toHaveAccessibleDescription("Feito");
  await expect(step(/dispositivo/)).toHaveAccessibleDescription("A fazer");

  await page.getByRole("button", { name: "Notebook de teste (Notebook)" }).click();
  await item(page, "Documentos").click();
  await item(page, "leia-me.txt").click();
  await expect(step(/dispositivo/)).toHaveAccessibleDescription("Feito");
  await appWindow(page, "leia-me.txt").getByRole("button", { name: "Fechar" }).click();
  await item(page, "leia-me.txt").click({ button: "right" });
  await page.getByRole("menuitem", { name: "Salvar como evidência" }).click();
  await expect(step(/evidência/)).toHaveAccessibleDescription("Feito");

  await showDesk(page);
  const questions = card(page).getByRole("region", { name: "O que descobrir" });
  const first = questions.getByRole("button").first();
  await expect(first).toContainText("Sem resposta");
  await first.click();
  const report = appWindow(page, "Laudo pericial");
  await report.getByRole("radio").first().check();
  // Any answer: the wall does not know which one is right.
  await expect(first).toContainText("Falta prova");
  await expect(steps(page)).toHaveCount(0);
});

test("the wall says what could be done now, one idea at a time", async ({ page }) => {
  await startCase(page);
  await showDesk(page);
  await card(page).getByRole("button", { name: "O que faço agora?" }).click();
  await expect(card(page)).toContainText("Ainda há o que abrir em Notebook de teste");
  await card(page).getByRole("button", { name: "Abrir o dispositivo" }).click();
  const devices = appWindow(page, "Dispositivos");
  await expect(devices.getByRole("heading", { name: "Notebook de teste" })).toBeVisible();

  await openApp(page, "Mensagens");
  await appWindow(page, "Mensagens").getByRole("button", { name: /Pessoa Um/ }).first().click();
  await showDesk(page);
  await card(page).getByRole("button", { name: "O que faço agora?" }).click();
  await expect(card(page)).toContainText("Você ainda não salvou evidências");
  await card(page).getByRole("button", { name: "Outra ideia" }).click();
  await expect(card(page)).toContainText("Nem tudo lá importa");
});

test("the realistic mode keeps the questions and leaves the ideas out", async ({ page }) => {
  await startCase(page);
  await openApp(page, "Configurações");
  const settings = appWindow(page, "Configurações");
  await settings.getByRole("radio", { name: /Realista/ }).check();
  await expect(card(page).getByRole("region", { name: "O que descobrir" })).toBeVisible();
  await expect(card(page).getByRole("button", { name: "O que faço agora?" })).toHaveCount(0);
  await settings.getByLabel("Primeiros passos no começo de cada caso").uncheck();
  await expect(steps(page)).toHaveCount(0);
});

test("the menu of a file says what each tool does", async ({ page }) => {
  await startCase(page);
  await page.getByRole("button", { name: "Notebook de teste (Notebook)" }).click();
  await item(page, "Documentos").click();
  await item(page, "foto.jpg").click({ button: "right" });
  await page
    .getByRole("menuitem", { name: "Procurar data, lugar e aparelho Abrir com Metadados" })
    .click();
  await expect(page.getByLabel("Arquivo examinado")).toBeVisible();
});

test("everything fits at the largest interface", async ({ page }) => {
  await startCase(page);
  await openApp(page, "Configurações");
  await page.getByRole("radio", { name: "125%" }).check();
  await showDesk(page);
  await expect(card(page)).toBeInViewport({ ratio: 1 });
  await expect(card(page).getByRole("button", { name: "O que faço agora?" })).toBeInViewport({
    ratio: 1,
  });
  await desk(page).getByRole("button", { name: "Examinar arquivos" }).click();
  await expect(page.getByRole("region", { name: /Gaveta/ })).toBeInViewport({ ratio: 1 });
  await page.keyboard.press("Escape");
  await find(page);
  await expect(page.getByRole("searchbox", { name: "O que você quer fazer?" })).toBeInViewport();
});
