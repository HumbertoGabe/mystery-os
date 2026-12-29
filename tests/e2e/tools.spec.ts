import { expect, test, type Page } from "@playwright/test";
import source from "../../fixtures/smoke-case/source.ts";
import { buildCase } from "../../tools/case-builder/build.ts";
import { turnOffMiniGames } from "./without-minigames.ts";

const appWindow = (page: Page, title: string) =>
  page.getByRole("dialog", { name: title, exact: true });
const item = (page: Page, name: string) => page.getByRole("option", { name, exact: true });
const toast = (page: Page) => page.getByRole("status").filter({ hasText: "Achado salvo" });

async function openApp(page: Page, name: string) {
  await page.getByRole("button", { name: "Menu iniciar" }).click();
  await page.getByRole("menuitem", { name, exact: true }).click();
}

async function start(
  page: Page,
  file: string | { name: string; mimeType: string; buffer: Buffer },
) {
  await page.goto("/");
  await turnOffMiniGames(page);
  await openApp(page, "Central de casos");
  await page.getByLabel("Arquivo do caso").setInputFiles(file);
  await page.getByRole("button", { name: "Iniciar caso" }).click();
  await page.getByRole("button", { name: "Notebook de teste (Notebook)" }).click();
  await item(page, "Documentos").dblclick();
}

async function openWith(page: Page, name: string, application: string) {
  await item(page, name).click({ button: "right" });
  await page.getByRole("menuitem", { name: `Abrir com ${application}` }).click();
}

const fixture = "fixtures/smoke-case/smoke-case.mystery";

test("compares the hash of a file", async ({ page }) => {
  await start(page, fixture);
  await openWith(page, "leia-me.txt", "Calculadora de hash");
  const app = appWindow(page, "leia-me.txt");
  const hash = await app.getByText(/^[0-9a-f]{64}$/).textContent();
  await app.getByLabel("Comparar com").fill(` ${hash?.toUpperCase() ?? ""}`);
  await expect(app.getByText("Igual.")).toBeVisible();
  await app.getByLabel("Comparar com").fill("0".repeat(64));
  await expect(app.getByText("Diferente.")).toBeVisible();
  await app.getByLabel("Comparar com").fill("abc");
  await expect(app.getByText("64 caracteres")).toBeVisible();
  await app.getByRole("button", { name: "Salvar achado" }).click();
  await expect(toast(page)).toBeVisible();
});

test("identifies, searches and marks bytes", async ({ page }) => {
  await start(page, fixture);
  await openWith(page, "imagem.jpg", "Visualizador hexadecimal");
  const app = appWindow(page, "imagem.jpg");
  await expect(app.getByText("Arquivo ZIP (não combina com a extensão)")).toBeVisible();

  await app.getByLabel("O que procurar").fill("segredo");
  await app.getByRole("button", { name: "Próximo" }).click();
  await expect(app.getByRole("status")).toContainText("7 bytes em");
  const first = await app.getByRole("status").textContent();
  // A ZIP lists its files again at the end.
  await app.getByRole("button", { name: "Próximo" }).click();
  await expect(app.getByRole("status")).not.toHaveText(first ?? "");
  await app.getByLabel("Procurar por").selectOption("Bytes");
  await app.getByLabel("O que procurar").fill("50 4");
  await app.getByRole("button", { name: "Próximo" }).click();
  await expect(app.getByRole("status")).toContainText("em pares");

  await app.getByLabel("Posição em hexadecimal").fill("0");
  await app.getByRole("button", { name: "Ir", exact: true }).click();
  await app
    .locator("[data-offset='3']")
    .first()
    .click({ modifiers: ["Shift"] });
  await expect(app.getByRole("status")).toContainText("4 bytes em 00000000");
  await app.getByRole("button", { name: "Salvar achado: bytes marcados" }).click();
  await expect(toast(page)).toBeVisible();

  await app.getByRole("button", { name: "Textos" }).click();
  await app.getByLabel("Filtrar textos").fill("SEGREDO");
  await app
    .getByRole("list")
    .getByRole("button", { name: /^[0-9a-f]{8}$/ })
    .first()
    .click();
  await expect(app.getByRole("status")).toContainText("bytes em");
});

test("chains decoding steps, and keeps the result", async ({ page }) => {
  await start(page, fixture);
  await openWith(page, "leia-me.txt", "Decodificador");
  const app = appWindow(page, "leia-me.txt");
  await expect(app.getByText("Etapa 1, Base64: o texto não é Base64.")).toBeVisible();
  // "Hello", with Caesar 3 and then Base64.
  await app.getByLabel("Entrada").getByRole("textbox").fill("S2hvb3I=");
  await app.getByRole("button", { name: "Adicionar etapa" }).click();
  await app.getByLabel("Etapa 2", { exact: true }).selectOption("César");
  await expect(app.getByText("falta uma chave válida")).toBeVisible();
  await app.getByLabel("Chave da etapa 2").fill("3");
  await expect(app.getByLabel("Resultado").getByText("Hello")).toBeVisible();
  // The text did not come from the file.
  await expect(app.getByRole("button", { name: "Salvar achado" })).toBeDisabled();
  await app.getByRole("button", { name: "Salvar como nota" }).click();
  await expect(page.getByRole("status").filter({ hasText: "Nota salva" })).toBeVisible();

  await app.getByLabel("Entrada").getByRole("textbox").fill("Arquivo");
  await app.getByRole("button", { name: "Remover a etapa 1" }).click();
  await app.getByRole("button", { name: "Salvar achado" }).click();
  await expect(toast(page)).toContainText("leia-me.txt");
  await openApp(page, "Evidências");
  await expect(appWindow(page, "Evidências")).toContainText("César (3)");
});

test("the Terminal agrees with the other tools", async ({ page }) => {
  await start(page, fixture);
  await openWith(page, "foto.jpg", "Calculadora de hash");
  const hash = await appWindow(page, "foto.jpg")
    .getByText(/^[0-9a-f]{64}$/)
    .textContent();

  await openApp(page, "Terminal");
  const terminal = appWindow(page, "Terminal");
  const command = terminal.getByLabel("Comando");
  const log = terminal.getByRole("log");
  await command.fill("cd /Not");
  await command.press("Tab");
  await expect(command).toHaveValue('cd "/Notebook de teste/');
  await command.pressSequentially('Documentos"');
  await command.press("Enter");
  await expect(
    terminal.getByText("/Notebook de teste/Documentos $", { exact: true }),
  ).toBeVisible();
  await command.fill("sha256sum foto.jpg");
  await command.press("Enter");
  await expect(log).toContainText(`${hash ?? ""}  foto.jpg`);
  await command.fill("<img src=x>");
  await command.press("Enter");
  await expect(log).toContainText("Use > uma vez");
  await expect(log.locator("img")).toHaveCount(0);
  await command.press("ArrowUp");
  await command.press("ArrowUp");
  await expect(command).toHaveValue("sha256sum foto.jpg");
  await command.fill("clear");
  await command.press("Enter");
  await expect(log).toBeEmpty();
});

test("scrolls 20 MB of bytes without stopping", async ({ page }) => {
  // Building and importing 20 MB takes a while.
  test.setTimeout(60_000);
  const size = 20 * 1024 * 1024;
  const large = structuredClone(source);
  const bytes = Uint8Array.from({ length: size }, (_, index) => (index * 31 + (index >> 8)) & 255);
  bytes.set(new TextEncoder().encode("FIM-DO-ARQUIVO"), size - 20);
  const folder = large.devices[0]?.volumes[0]?.children.find(({ name }) => name === "Documentos");
  if (!folder || !("children" in folder)) throw new Error("fixture changed");
  folder.children.push({
    id: "f-0900",
    name: "grande.bin",
    createdAt: "2026-03-01T14:00:00Z",
    modifiedAt: "2026-03-01T14:00:00Z",
    content: bytes,
  });
  const packed = await buildCase(large, { kdfIterations: 1 });
  await start(page, {
    name: "grande.mystery",
    mimeType: "application/octet-stream",
    buffer: Buffer.from(packed),
  });
  await openWith(page, "grande.bin", "Visualizador hexadecimal");
  const app = appWindow(page, "grande.bin");
  const grid = app.getByRole("document", { name: "Bytes do arquivo" });
  await expect(grid).toContainText("00000000");

  const slowest = await grid.evaluate(async (element) => {
    const frame = () => new Promise<number>((resolve) => requestAnimationFrame(resolve));
    const gaps: number[] = [];
    let before = await frame();
    for (let step = 0; step < 90; step += 1) {
      element.dispatchEvent(new WheelEvent("wheel", { deltaY: 240, bubbles: true }));
      const now = await frame();
      gaps.push(now - before);
      before = now;
    }
    // Nine of every ten frames are at least this fast.
    return gaps.sort((a, b) => a - b)[80] ?? Infinity;
  });
  console.log(`frame time, 90th percentile: ${slowest.toFixed(1)} ms`);
  expect(slowest).toBeLessThan(50);
  await expect(grid).not.toContainText("00000000");

  await grid.press("End");
  await expect(grid).toContainText("013ffff0");
  // The bar follows, and moves the bytes too.
  const bar = grid.locator("xpath=following-sibling::div");
  await bar.evaluate((element) => {
    element.scrollTop = 0;
  });
  await expect(grid).toContainText("00000000");
  await app.getByLabel("O que procurar").fill("FIM-DO-ARQUIVO");
  await app.getByRole("button", { name: "Próximo" }).click();
  await expect(app.getByRole("status")).toContainText("14 bytes em 013fffec");
});

test("a tool takes any file, passes it on and saves that nothing was found", async ({ page }) => {
  await start(page, fixture);
  await openApp(page, "Metadados");
  const tool = appWindow(page, "Metadados");
  await tool.getByRole("button", { name: "Entendi" }).click();
  await tool.getByLabel("Filtrar arquivos").fill("leia-me");
  await tool.getByRole("button", { name: /leia-me\.txt/ }).click();

  const app = appWindow(page, "leia-me.txt");
  await expect(app.getByText(/em Notebook de teste › Documentos/)).toBeVisible();
  await app.getByRole("button", { name: "Salvar achado: Resultado" }).click();
  await expect(toast(page)).toContainText("Achado salvo");
  // Saving what was found also saves the file.
  await expect(app.getByText("Evidência 1")).toBeVisible();

  await app.getByRole("button", { name: "Outra ferramenta" }).click();
  await expect(page.getByRole("menuitem", { name: "Metadados" })).toHaveCount(0);
  await page.getByRole("menuitem", { name: "Visualizador hexadecimal" }).click();
  const hex = appWindow(page, "leia-me.txt (2)");
  await hex.getByLabel("O que procurar").fill("zebra");
  await hex.getByRole("button", { name: "Próximo" }).click();
  await hex.getByRole("button", { name: "Salvar achado: nada encontrado" }).click();
  await openApp(page, "Evidências");
  await expect(appWindow(page, "Evidências")).toContainText("Procurar “zebra”");

  await page
    .getByRole("navigation", { name: "Barra de tarefas" })
    .getByRole("button", { name: "leia-me.txt", exact: true })
    .click();
  await app.getByRole("button", { name: "Outro arquivo" }).click();
  await expect(appWindow(page, "Metadados").getByLabel("Filtrar arquivos")).toBeVisible();
});
