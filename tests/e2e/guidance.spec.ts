import { readFile } from "node:fs/promises";
import { expect, test, type Download, type Page } from "@playwright/test";
import { turnOffMiniGames } from "./without-minigames.ts";

const fixture = "fixtures/smoke-case/smoke-case.mystery";
const appWindow = (page: Page, title: string) =>
  page.getByRole("dialog", { name: title, exact: true });
const item = (page: Page, name: string) => page.getByRole("option", { name, exact: true });

async function openApp(page: Page, name: string) {
  await page.getByRole("button", { name: "Menu iniciar" }).click();
  await page.getByRole("menuitem", { name, exact: true }).click();
}

const closeApp = (page: Page, title: string) =>
  appWindow(page, title).getByRole("button", { name: "Fechar" }).click();

async function installCase(page: Page) {
  await openApp(page, "Central de casos");
  await page.getByLabel("Arquivo do caso").setInputFiles(fixture);
}

async function startCase(page: Page) {
  await page.goto("/");
  await turnOffMiniGames(page);
  await installCase(page);
  await page.getByRole("button", { name: "Iniciar caso" }).click();
  await page.getByRole("button", { name: "Notebook de teste (Notebook)" }).click();
  await closeApp(page, "Central de casos");
  await item(page, "Documentos").dblclick();
  await expect(item(page, "leia-me.txt")).toBeVisible();
}

const report = (page: Page) => appWindow(page, "Laudo pericial");
const question = (page: Page, text: RegExp) => report(page).getByRole("group", { name: text });
const settings = (page: Page) => appWindow(page, "Configurações");

async function setDifficulty(page: Page, name: RegExp) {
  await openApp(page, "Configurações");
  await settings(page).getByRole("radio", { name }).check();
  await closeApp(page, "Configurações");
}

async function submit(page: Page) {
  await report(page).getByRole("button", { name: "Entregar laudo" }).click();
  await page.getByRole("alertdialog").getByRole("button", { name: "Entregar" }).click();
}

/** The first delivery only closes the case when everything is proven. */
async function giveUp(page: Page) {
  await submit(page);
  const failed = page.getByRole("alertdialog", { name: "Laudo não confirmado" });
  await failed.getByRole("button", { name: "Desistir e ver a resolução" }).click();
  await page
    .getByRole("alertdialog", { name: "Desistir do caso" })
    .getByRole("button", { name: "Desistir e ver a resolução" })
    .click();
}

const download = async (page: Page, button: string): Promise<Download> => {
  const [file] = await Promise.all([
    page.waitForEvent("download"),
    page.getByRole("button", { name: button, exact: true }).click(),
  ]);
  return file;
};

test("hints go from vague to the answer, and stop at what the player already found", async ({
  page,
}) => {
  await startCase(page);
  await openApp(page, "Laudo pericial");
  const first = question(page, /Qual opção/);
  await first.getByRole("button", { name: "Pedir uma dica" }).click();
  await expect(first.getByText("Olhe a pasta Documentos.")).toBeVisible();
  await first.getByRole("button", { name: "Pedir outra dica" }).click();
  await expect(first.getByText("Abra leia-me.txt.")).toBeVisible();

  await first.getByRole("button", { name: "Pedir outra dica" }).click();
  await page.getByRole("alertdialog").getByRole("button", { name: "Cancelar" }).click();
  await expect(first.getByText("É a opção B.")).toHaveCount(0);

  await closeApp(page, "Laudo pericial");
  await item(page, "leia-me.txt").dblclick();
  await openApp(page, "Laudo pericial");
  await expect(first.getByText(/Não há dica nova/)).toBeVisible();
  await expect(first.getByText("Abra leia-me.txt.")).toBeVisible();

  await giveUp(page);
  await expect(report(page).getByText(/Dicas usadas: 2 \(modo Normal\)/)).toBeVisible();
});

test("a hidden question appears once its condition is met", async ({ page }) => {
  await startCase(page);
  await openApp(page, "Laudo pericial");
  await expect(question(page, /Quando a foto/)).toBeVisible();
  await expect(question(page, /etiqueta do pen drive/)).toHaveCount(0);
  await closeApp(page, "Laudo pericial");

  await item(page, "imagem.jpg").click({ button: "right" });
  await page.getByRole("menuitem", { name: "Extrair para a pasta do caso" }).click();
  await item(page, "interno").dblclick();
  await item(page, "segredo.cofre").dblclick();
  const vault = appWindow(page, "segredo.cofre");
  await vault.getByLabel("Senha", { exact: true }).fill("aguia 7");
  await vault.getByRole("button", { name: "Abrir arquivo" }).click();
  await expect(vault.getByText("codigo.txt foi salvo")).toBeVisible();
  await openApp(page, "Laudo pericial");
  await expect(question(page, /etiqueta do pen drive/)).toBeVisible();
});

test("the difficulty changes hints and what a failed report says", async ({ page }) => {
  await startCase(page);
  await setDifficulty(page, /Realista/);
  await openApp(page, "Laudo pericial");
  await expect(question(page, /Qual opção/)).toBeVisible();
  await expect(report(page).getByRole("button", { name: /dica/ })).toHaveCount(0);

  await setDifficulty(page, /Relaxado/);
  await expect(report(page).getByRole("button", { name: /dica/ }).first()).toBeVisible();
  await submit(page);
  const notConfirmed = page.getByRole("alertdialog", { name: "Laudo não confirmado" });
  await expect(notConfirmed).toContainText("3 quesitos não se confirmam.");
  await notConfirmed.getByRole("button", { name: "Tentar de novo" }).click();
  await setDifficulty(page, /Normal/);
  await submit(page);
  await expect(notConfirmed).toContainText("Alguma coisa neste laudo não se confirma");
});

test("a backup brings everything back in a clean browser", async ({ page, browser }) => {
  // Two browsers, which start slowly while other tests run.
  test.setTimeout(40_000);
  await startCase(page);
  await item(page, "leia-me.txt").click({ button: "right" });
  await page.getByRole("menuitem", { name: "Salvar como evidência" }).click();
  await expect(page.getByRole("status")).toContainText("Evidência 1 salva");
  await openApp(page, "Laudo pericial");
  await question(page, /Qual opção/).getByRole("radio", { name: "Opção B" }).check();
  await closeApp(page, "Laudo pericial");
  await openApp(page, "Bloco de notas");
  // Typed just before the backup: it must not wait for the automatic save.
  await page.getByRole("dialog").getByRole("textbox").last().fill("Anotação de última hora");
  await openApp(page, "Configurações");
  const file = await download(page, "Fazer backup");
  expect(file.suggestedFilename()).toMatch(/^mystery-os-\d{4}-\d\d-\d\d\.mystery-backup$/);
  const buffer = await readFile(await file.path());

  const context = await browser.newContext({ locale: "pt-BR", reducedMotion: "reduce" });
  const other = await context.newPage();
  await other.goto(page.url());
  await openApp(other, "Configurações");
  const restore = async (content: Buffer) => {
    await other
      .getByLabel("Arquivo de backup")
      .setInputFiles({ name: "a.mystery-backup", mimeType: "", buffer: content });
  };
  await restore(Buffer.from("nada"));
  await expect(other.getByText("Este arquivo não é um backup")).toBeVisible();
  await restore(buffer);
  await Promise.all([
    other.waitForEvent("load"),
    other.getByRole("alertdialog").getByRole("button", { name: "Restaurar" }).click(),
  ]);
  await openApp(other, "Evidências");
  await expect(other.getByRole("button", { name: "1. leia-me.txt" })).toBeVisible();
  await closeApp(other, "Evidências");
  await openApp(other, "Laudo pericial");
  await expect(
    question(other, /Qual opção/).getByRole("radio", { name: "Opção B" }),
  ).toBeChecked();
  await closeApp(other, "Laudo pericial");
  await openApp(other, "Terminal");
  const terminal = appWindow(other, "Terminal");
  await terminal.getByRole("textbox").fill('grep "última hora" "/Estação de trabalho"');
  await terminal.getByRole("textbox").press("Enter");
  await expect(terminal.getByText(/Anotação de última hora/)).toBeVisible();
  await context.close();
});

test("settings stay after reloading", async ({ page }) => {
  await page.goto("/");
  await turnOffMiniGames(page);
  await openApp(page, "Configurações");
  await settings(page).getByRole("radio", { name: "Rosa" }).check();
  await settings(page).getByRole("radio", { name: "125%" }).check();
  await settings(page).getByRole("radio", { name: "Liso" }).check();
  await page.reload();
  await expect(settings(page).getByRole("radio", { name: "Rosa" })).toBeChecked();
  await expect(settings(page).getByRole("radio", { name: "Liso" })).toBeChecked();
  await expect(page.locator("html")).toHaveCSS("font-size", "20px");
  const accent = () =>
    page.evaluate(() => getComputedStyle(document.documentElement).getPropertyValue("--color-accent"));
  expect(await accent()).toBe("#edabb4");
});

test("each tool explains itself once, and again when asked", async ({ page }) => {
  await page.goto("/");
  await turnOffMiniGames(page);
  await openApp(page, "Terminal");
  const card = page.getByRole("complementary", { name: "Como usar" });
  await card.getByRole("button", { name: "Entendi" }).click();
  await expect(card).toHaveCount(0);
  await page.reload();
  await expect(appWindow(page, "Terminal")).toBeVisible();
  await expect(card).toHaveCount(0);
  await appWindow(page, "Terminal").getByRole("button", { name: "Como usar" }).click();
  await expect(card).toBeVisible();
});

test("windows and the start menu work from the keyboard", async ({ page }) => {
  await page.goto("/");
  await turnOffMiniGames(page);
  await expect(page.getByRole("button", { name: "Menu iniciar" })).toBeVisible();
  await page.keyboard.press("Control+Space");
  await expect(page.getByRole("searchbox", { name: "O que você quer fazer?" })).toBeFocused();
  await page.keyboard.press("Escape");
  await openApp(page, "Terminal");
  await openApp(page, "Configurações");
  // The first six are the ones that are always there.
  await page.keyboard.press("Alt+Digit8");
  await expect(settings(page)).toBeHidden();
  await page.keyboard.press("Alt+Digit8");
  await expect(settings(page)).toBeVisible();
  await page.keyboard.press("Alt+Digit7");
  await expect(appWindow(page, "Terminal").getByRole("textbox")).toBeVisible();
  const taskbar = page.getByRole("navigation", { name: "Barra de tarefas" });
  await expect(taskbar.getByRole("button", { name: "Terminal" })).toHaveAttribute(
    "aria-current",
    "true",
  );
});

test("a window that fails does not take the desktop down, and the diagnostics say so", async ({
  page,
}) => {
  await startCase(page);
  await page.evaluate(() => {
    const { storage } = navigator;
    Object.defineProperty(storage, "persisted", {
      configurable: true,
      value: () => {
        throw new TypeError("segredo do caso");
      },
    });
  });
  await openApp(page, "Configurações");
  await expect(settings(page).getByRole("alert")).toContainText("parou de funcionar");
  await expect(item(page, "leia-me.txt")).toBeVisible();
  await page.evaluate(() => {
    Reflect.deleteProperty(navigator.storage, "persisted");
  });
  await settings(page).getByRole("button", { name: "Abrir de novo" }).click();
  const file = await download(page, "Exportar diagnóstico");
  const text = await readFile(await file.path(), "utf8");
  expect(text).toContain("APP_CRASH");
  expect(text).toContain("smoke-case");
  for (const secret of ["segredo", "leia-me", "Caso de teste"]) expect(text).not.toContain(secret);
});
