import { expect, test, type Page } from "@playwright/test";
import { leaveOnDesk } from "./desk.ts";

const appWindow = (page: Page, title: string) =>
  page.getByRole("dialog", { name: title, exact: true });
const item = (page: Page, name: string) => page.getByRole("option", { name, exact: true });
const icon = (page: Page, name: string) =>
  page
    .getByRole("group", { name: "Ícones da área de trabalho" })
    .getByRole("button", { name, exact: true });
const quick = (page: Page, name: string) =>
  page.getByRole("list", { name: "Acesso rápido" }).getByRole("button", { name, exact: true });

async function startCase(page: Page) {
  await page.goto("/");
  await icon(page, "Central de casos").click();
  await page.getByLabel("Arquivo do caso").setInputFiles("fixtures/smoke-case/smoke-case.mystery");
  await page.getByRole("button", { name: "Iniciar caso" }).click();
  await page.getByRole("button", { name: "Notebook de teste (Notebook)" }).click();
  await appWindow(page, "Central de casos").getByRole("button", { name: "Fechar" }).click();
}

test("one click opens icons, folders and files, and Ctrl only selects", async ({ page }) => {
  await startCase(page);
  await item(page, "Documentos").click();
  await item(page, "leia-me.txt").click({ modifiers: ["Control"] });
  await expect(item(page, "leia-me.txt")).toHaveAttribute("aria-selected", "true");
  await expect(page.getByRole("dialog")).toHaveCount(1);
  await item(page, "leia-me.txt").click();
  await expect(appWindow(page, "leia-me.txt")).toBeVisible();
});

test("a double click out of habit opens only one thing", async ({ page }) => {
  await page.goto("/");
  await leaveOnDesk(page, "Escritório", "Explorador de arquivos");
  await icon(page, "Explorador de arquivos").dblclick();
  await expect(page.getByRole("dialog")).toHaveCount(1);
  await expect(
    page.getByRole("list", { name: "Janelas abertas" }).getByRole("button"),
  ).toHaveAttribute("aria-current", "true");
  await item(page, "Casos").dblclick();
  await expect(appWindow(page, "Casos")).toBeVisible();
  await expect(page.getByRole("dialog")).toHaveCount(1);
});

test("the player may go back to double clicks", async ({ page }) => {
  await page.goto("/");
  await leaveOnDesk(page, "Escritório", "Configurações");
  await leaveOnDesk(page, "Examinar arquivos", "Terminal");
  await icon(page, "Configurações").click();
  await page.getByRole("radio", { name: "Dois cliques" }).check();
  await icon(page, "Terminal").click();
  await expect(page.getByRole("dialog")).toHaveCount(1);
  await icon(page, "Terminal").dblclick();
  await expect(appWindow(page, "Terminal")).toBeVisible();
});

test("the applications of every moment are always one click away", async ({ page }) => {
  await startCase(page);
  await appWindow(page, "Notebook de teste").getByRole("button", { name: "Maximizar" }).click();
  await quick(page, "E-mail").click();
  await expect(appWindow(page, "E-mail")).toBeVisible();
  await expect(quick(page, "E-mail")).toHaveAttribute("aria-current", "true");
  await quick(page, "E-mail").click();
  await expect(appWindow(page, "E-mail")).toBeHidden();

  await page.keyboard.press("Alt+Digit6");
  await expect(appWindow(page, "Laudo pericial")).toBeVisible();
});

test("typing in the start menu finds an application", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("button", { name: "Menu iniciar" }).click();
  await page.keyboard.type("hash");
  await expect(page.getByRole("menuitem").first()).toHaveAccessibleName("Calculadora de hash");
  await page.keyboard.press("Enter");
  await expect(appWindow(page, "Calculadora de hash")).toBeVisible();
});

test("a tool goes through the files of a folder in the same window", async ({ page }) => {
  await startCase(page);
  await item(page, "Documentos").click();
  await item(page, "leia-me.txt").click({ button: "right" });
  await page.getByRole("menuitem", { name: "Abrir com Metadados" }).click();
  const around = page.getByRole("group", { name: "Arquivos desta pasta" });
  const place = await around.textContent();
  await around.getByRole("button", { name: /Voltar para/ }).click();
  await expect(around).not.toHaveText(place ?? "");
  await expect(appWindow(page, "leia-me.txt")).toHaveCount(0);
  await expect(page.getByRole("dialog")).toHaveCount(2);
  await around.getByRole("button", { name: /Ir para/ }).click();
  await expect(appWindow(page, "leia-me.txt")).toBeVisible();
});

test("dragging a window does not draw the others again", async ({ page }) => {
  await startCase(page);
  for (const name of ["Dispositivos", "E-mail", "Quadro", "Laudo pericial"]) {
    await quick(page, name).click();
    await expect(appWindow(page, name)).toBeVisible();
  }
  const window = appWindow(page, "Laudo pericial");
  // Any node that changes inside a window counts. The frame itself is what should move.
  await page.evaluate(() => {
    const seen = { changes: 0 };
    Object.assign(globalThis, { seen });
    new MutationObserver((records) => {
      seen.changes += records.filter(
        ({ target }) => !(target as Element).matches(".window, html"),
      ).length;
    }).observe(document.querySelector("main") ?? document, {
      attributes: true,
      childList: true,
      subtree: true,
    });
  });
  const bar = await window.getByRole("heading", { name: "Laudo pericial" }).first().boundingBox();
  if (!bar) throw new Error("no title");
  await page.mouse.move(bar.x + 20, bar.y + 10);
  await page.mouse.down();
  await page.mouse.move(bar.x - 60, bar.y + 60, { steps: 20 });
  await page.mouse.up();
  const { changes } = await page.evaluate(
    () => (globalThis as unknown as { seen: { changes: number } }).seen,
  );
  expect(changes).toBeLessThan(5);
});

test("the keyboard works right after a double click", async ({ page }) => {
  await page.goto("/");
  await leaveOnDesk(page, "Escritório", "Explorador de arquivos");
  await leaveOnDesk(page, "Examinar arquivos", "Terminal");
  await icon(page, "Explorador de arquivos").dblclick();
  await expect(page.getByRole("dialog")).toHaveCount(1);
  await icon(page, "Terminal").press("Enter");
  await expect(appWindow(page, "Terminal")).toBeVisible();
});
