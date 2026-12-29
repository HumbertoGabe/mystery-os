import { expect, test, type Page } from "@playwright/test";

const fixture = "fixtures/smoke-case/smoke-case.mystery";
const appWindow = (page: Page, title: string) =>
  page.getByRole("dialog", { name: title, exact: true });
const item = (page: Page, name: string) => page.getByRole("option", { name, exact: true });
const icon = (page: Page, name: string) =>
  page
    .getByRole("group", { name: "Ícones da área de trabalho" })
    .getByRole("button", { name, exact: true });

async function openApp(page: Page, name: string) {
  await page.getByRole("button", { name: "Menu iniciar" }).click();
  await page.getByRole("menuitem", { name, exact: true }).click();
}

async function startCase(page: Page) {
  await page.goto("/");
  await openApp(page, "Central de casos");
  await page.getByLabel("Arquivo do caso").setInputFiles(fixture);
  await page.getByRole("button", { name: "Iniciar caso" }).click();
}

async function openDocuments(page: Page) {
  await page.getByRole("button", { name: "Notebook de teste (Notebook)" }).click();
  await appWindow(page, "Central de casos").getByRole("button", { name: "Fechar" }).click();
  await item(page, "Documentos").dblclick();
}

async function save(page: Page, name: string) {
  await item(page, name).click({ button: "right" });
  await page.getByRole("menuitem", { name: "Salvar como evidência", exact: true }).click();
}

test("the room counts what is new and shows the open case", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByRole("region", { name: "Caso aberto" })).toHaveCount(0);
  await startCase(page);
  const card = page.getByRole("region", { name: "Caso aberto" });
  await expect(card).toContainText("Caso de teste");
  await expect(card).toContainText(/T\+\d\d:\d\d:\d\d/);

  await expect(icon(page, "Mensagens")).toHaveAccessibleDescription("1 conversa com novidade");
  await expect(icon(page, "Evidências")).not.toHaveAccessibleDescription(/\d/);
  await openApp(page, "Mensagens");
  await appWindow(page, "Mensagens")
    .getByRole("button", { name: /Pessoa Um/ })
    .first()
    .click();
  await expect(icon(page, "Mensagens")).not.toHaveAccessibleDescription(/\d/);
});

test("a new case does not show which devices it has", async ({ page }) => {
  await page.goto("/");
  await openApp(page, "Central de casos");
  await page.getByLabel("Arquivo do caso").setInputFiles(fixture);
  const folder = page.getByRole("navigation", { name: "Casos" }).getByRole("listitem");
  await expect(folder).toContainText("Novo");
  await expect(folder.getByTitle("Notebook")).toHaveCount(0);
  await page.getByRole("button", { name: "Iniciar caso" }).click();
  await expect(folder.getByTitle("Notebook")).toBeVisible();
});

test("saved items are marked where they were found, and the stamp says so", async ({ page }) => {
  await startCase(page);
  await openDocuments(page);
  await save(page, "leia-me.txt");
  await expect(page.getByRole("status")).toContainText("registrada na cadeia de custódia");
  await expect(item(page, "leia-me.txt")).toContainText("Evidência 1");
  await expect(item(page, "foto.jpg")).not.toContainText("Evidência");
  await expect(icon(page, "Evidências")).toHaveAccessibleDescription("1 evidência");
  // Saving it again is not a new piece of evidence, so there is no stamp.
  await page.getByRole("button", { name: "Dispensar notificação" }).click();
  await save(page, "leia-me.txt");
  await expect(page.getByRole("status")).toContainText("leia-me.txt");
  await expect(page.getByRole("status")).not.toContainText("cadeia de custódia");
});

test("the morning stays after reloading, and the technical tools stay dark", async ({ page }) => {
  await page.goto("/");
  await openApp(page, "Configurações");
  await page.getByRole("radio", { name: /Manhã/ }).check();
  await expect(page.locator("body")).toHaveCSS("background-color", "rgb(180, 194, 176)");
  await page.reload();
  await expect(page.locator("body")).toHaveCSS("background-color", "rgb(180, 194, 176)");
  await openApp(page, "Terminal");
  await expect(appWindow(page, "Terminal").locator(".tech")).toHaveCSS(
    "background-color",
    "rgb(28, 42, 43)",
  );
});

test("the room rests while a window is open, and for who asked for less motion", async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await page.goto("/");
  const running = () =>
    page.evaluate(
      () =>
        document
          .getAnimations()
          .filter((one) => one instanceof CSSAnimation && one.animationName === "breathe").length,
    );
  await expect.poll(running).toBe(1);
  await openApp(page, "Terminal");
  await expect.poll(running).toBe(0);
  await appWindow(page, "Terminal").getByRole("button", { name: "Fechar" }).click();
  await expect.poll(running).toBe(1);
  await page.emulateMedia({ reducedMotion: "reduce" });
  await expect.poll(running).toBe(0);
});

test("the shelves and the menus fit at the largest interface", async ({ page }) => {
  await page.goto("/");
  await openApp(page, "Configurações");
  await page.getByRole("radio", { name: "125%" }).check();
  await appWindow(page, "Configurações").getByRole("button", { name: "Fechar" }).click();
  const icons = page.getByRole("group", { name: "Ícones da área de trabalho" }).getByRole("button");
  const taskbar = await page.getByRole("navigation", { name: "Barra de tarefas" }).boundingBox();
  for (const one of await icons.all()) {
    const box = await one.boundingBox();
    expect((box?.y ?? Infinity) + (box?.height ?? 0)).toBeLessThanOrEqual(taskbar?.y ?? 0);
  }

  await openApp(page, "Central de casos");
  await page.getByLabel("Arquivo do caso").setInputFiles(fixture);
  await page.getByRole("button", { name: "Iniciar caso" }).click();
  await page.getByRole("button", { name: "Notebook de teste (Notebook)" }).click();
  await item(page, "Documentos").dblclick();
  await item(page, "foto.jpg").click({ button: "right" });
  await expect(page.getByRole("menuitem", { name: "Propriedades" })).toBeInViewport({ ratio: 1 });
});
