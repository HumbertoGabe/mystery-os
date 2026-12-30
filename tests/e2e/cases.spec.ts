import { readFileSync } from "node:fs";
import { expect, test, type Page } from "@playwright/test";

const fixture = "fixtures/smoke-case/smoke-case.mystery";
const appWindow = (page: Page, title: string) =>
  page.getByRole("dialog", { name: title, exact: true });
const item = (page: Page, name: string) => page.getByRole("option", { name, exact: true });

test.beforeEach(async ({ page }) => {
  await page.goto("/");
  await page
    .getByRole("group", { name: "Ícones da área de trabalho" })
    .getByRole("button", { name: "Central de casos" })
    .dblclick();
});

test("imports, starts and explores the fixture", async ({ page }) => {
  await page.getByLabel("Arquivo do caso").setInputFiles(fixture);
  await expect(page.getByRole("heading", { name: "Caso de teste" })).toBeVisible();
  await expect(page.getByText("Pessoa Um")).toBeHidden();

  await page.getByRole("button", { name: "Iniciar caso" }).click();
  // Next to the briefing, not pushed below the fold.
  await expect(page.getByText("Pessoa Um")).toBeInViewport();
  const clock = page.getByRole("navigation", { name: "Barra de tarefas" }).getByRole("time");
  await expect(clock).toHaveText("09:3010/03/2026");

  await page.getByRole("button", { name: "Notebook de teste (Notebook)" }).click();
  const explorer = appWindow(page, "Notebook de teste");
  await expect(explorer.getByText("Somente leitura")).toBeVisible();
  await expect(explorer.getByRole("button", { name: "Nova pasta" })).toBeDisabled();
  await expect(page.getByRole("option")).toHaveCount(1);
  await explorer.getByRole("button", { name: "Mostrar itens ocultos" }).click();
  // 03:15 UTC, shown in the device's own time zone (UTC-4).
  await expect(item(page, ".oculto.txt")).toContainText("28/02/2026, 23:15");

  await item(page, "Documentos").dblclick();
  await item(page, "leia-me.txt").click({ button: "right" });
  await expect(page.getByRole("menuitem", { name: "Renomear" })).toHaveCount(0);
  await page.getByRole("menuitem", { name: "Copiar para a estação de trabalho" }).click();
  await expect(page.getByRole("status")).toContainText("na pasta do caso");

  await item(page, "leia-me.txt").dblclick();
  const text = page.getByRole("textbox", { name: "Texto" });
  await expect(text).toHaveValue("Arquivo de texto de teste.\n");
  await expect(text).not.toBeEditable();
});

test("the case survives a reload and resetting clears it", async ({ page }) => {
  await page.getByLabel("Arquivo do caso").setInputFiles(fixture);
  await page.getByRole("button", { name: "Iniciar caso" }).click();
  await expect(page.getByText("Aberto agora")).toBeVisible();
  await page.reload();
  await expect(page.getByText("Aberto agora")).toBeVisible();

  await page.getByRole("button", { name: "Reiniciar" }).click();
  await page.getByRole("alertdialog").getByRole("button", { name: "Reiniciar" }).click();
  await expect(page.getByRole("button", { name: "Iniciar caso" })).toBeVisible();
  await expect(page.getByText("Novo", { exact: true })).toBeVisible();
});

test("explains why a file cannot be imported", async ({ page }) => {
  const input = page.getByLabel("Arquivo do caso");
  const status = page.getByRole("status");
  const bytes = readFileSync(fixture);
  await input.setInputFiles({
    name: "cortado.mystery",
    mimeType: "application/octet-stream",
    buffer: bytes.subarray(0, 900),
  });
  await expect(status).toContainText("Este arquivo não é um caso");
  await expect(page.getByText("Nenhum caso instalado")).toBeVisible();

  await input.setInputFiles(fixture);
  await expect(page.getByRole("heading", { name: "Caso de teste" })).toBeVisible();
  await input.setInputFiles(fixture);
  await expect(status).toContainText("Caso já instalado");
});

test("installs what is in the case folder, once, and explains what it cannot", async ({ page }) => {
  let files = [{ name: "teste.mystery", stamp: "1" }];
  let reads = 0;
  await page.route("**/casos/", (route) => route.fulfill({ json: files }));
  await page.route("**/casos/*.mystery", (route) => {
    reads += 1;
    const isGood = route.request().url().includes("teste");
    return route.fulfill({ body: isGood ? readFileSync(fixture) : Buffer.from("nada") });
  });
  await page.reload();
  await expect(page.getByRole("status")).toContainText("Caso de teste");
  await expect(page.getByRole("button", { name: "Iniciar caso" })).toBeVisible();

  // A file added while the game is open, seen when the player comes back.
  files = [...files, { name: "ruim.mystery", stamp: "1" }];
  await page.evaluate(() => window.dispatchEvent(new Event("focus")));
  await expect(page.getByRole("status")).toContainText("ruim.mystery");
  expect(reads).toBe(2);

  await page.getByRole("button", { name: "Iniciar caso" }).click();
  await page.reload();
  await expect(page.getByRole("status")).toContainText("ruim.mystery");
  await expect(page.getByText("Aberto agora")).toBeVisible();
  expect(reads).toBe(3);
});

test("a deleted case stays away while its file is in the folder, and can be imported", async ({
  page,
}) => {
  let files = [{ name: "teste.mystery", stamp: "1" }];
  await page.route("**/casos/", (route) => route.fulfill({ json: files }));
  await page.route("**/casos/*.mystery", (route) =>
    route.fulfill({ body: readFileSync(fixture) }),
  );
  const lookAtFolder = async () => {
    const answered = page.waitForResponse("**/casos/");
    await page.evaluate(() => window.dispatchEvent(new Event("focus")));
    await answered;
  };
  await page.reload();
  await page.getByRole("button", { name: "Iniciar caso" }).click();
  await expect(page.getByText("Aberto agora")).toBeVisible();

  const dialog = page.getByRole("alertdialog", { name: "Confirmar exclusão" });
  await page.getByRole("button", { name: "Apagar" }).click();
  await expect(dialog).toContainText("Os laudos entregues ficam");
  await dialog.getByRole("button", { name: "Cancelar" }).click();
  await expect(page.getByText("Aberto agora")).toBeVisible();

  await page.getByRole("button", { name: "Apagar" }).click();
  await dialog.getByRole("button", { name: "Apagar" }).click();
  const empty = page.getByText("Nenhum caso instalado");
  await expect(empty).toBeVisible();
  await lookAtFolder();
  await page.reload();
  await lookAtFolder();
  await expect(empty).toBeVisible();

  await page.getByLabel("Arquivo do caso").setInputFiles(fixture);
  await expect(page.getByRole("button", { name: "Iniciar caso" })).toBeVisible();
  await page.getByRole("button", { name: "Apagar" }).click();
  await dialog.getByRole("button", { name: "Apagar" }).click();
  await expect(empty).toBeVisible();

  // A new version of the file is a new case to install.
  files = [{ name: "teste.mystery", stamp: "2" }];
  await lookAtFolder();
  await expect(page.getByRole("button", { name: "Iniciar caso" })).toBeVisible();
});
