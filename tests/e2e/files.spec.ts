import { expect, test, type Page } from "@playwright/test";

const desktopIcon = (page: Page, title: string) =>
  page.getByRole("group", { name: "Ícones da área de trabalho" }).getByRole("button", { name: title });
const appWindow = (page: Page, title: string) =>
  page.getByRole("dialog", { name: title, exact: true });
const item = (page: Page, name: string) => page.getByRole("option", { name, exact: true });
/** One click opens, so this is how to only choose. */
const select = (page: Page, name: string) =>
  item(page, name).click({ modifiers: ["Control"] });
const textbox = (page: Page) => page.getByRole("textbox", { name: "Texto" });

/** From the start menu, since a window may cover the desktop icon. */
async function openNotepad(page: Page) {
  await page.getByRole("button", { name: "Menu iniciar" }).click();
  await page.getByRole("menuitem", { name: "Bloco de notas" }).click();
}

async function writeNote(page: Page, text: string, name: string) {
  await openNotepad(page);
  await page.getByRole("button", { name: "Nova anotação" }).click();
  await expect(page.getByText("Será salva em Documentos")).toBeVisible();
  await textbox(page).fill(text);
  await expect(appWindow(page, "Anotação.txt").getByText("Salvo", { exact: true })).toBeVisible();
  await appWindow(page, "Anotação.txt").getByRole("button", { name: "Fechar" }).click();
  await openDocuments(page);
  await rename(page, "Anotação.txt", name);
}

async function openDocuments(page: Page) {
  if ((await appWindow(page, "Documentos").count()) > 0) return;
  await page.getByRole("button", { name: "Menu iniciar" }).click();
  await page.getByRole("menuitem", { name: "Explorador de arquivos" }).click();
  await page
    .getByRole("navigation", { name: "Locais" })
    .getByRole("button", { name: "Documentos" })
    .click();
  await expect(appWindow(page, "Documentos")).toBeVisible();
}

async function rename(page: Page, from: string, to: string) {
  await select(page, from);
  await page.keyboard.press("F2");
  await page.getByRole("textbox", { name: "Novo nome" }).fill(to);
  await page.keyboard.press("Enter");
  await expect(item(page, to)).toBeVisible();
}

async function choose(page: Page, name: string, action: string) {
  await item(page, name).click({ button: "right" });
  await page.getByRole("menuitem", { name: action, exact: true }).click();
}

test.beforeEach(async ({ page }) => {
  await page.goto("/");
});

test("a note saves itself and survives closing and reloading", async ({ page }) => {
  await openNotepad(page);
  await textbox(page).fill("primeira linha\nação");
  await expect(appWindow(page, "Anotação.txt")).toBeVisible();
  await textbox(page).pressSequentially(" e mais");
  // Closing right after typing must not lose the last words.
  await appWindow(page, "Anotação.txt").getByRole("button", { name: "Fechar" }).click();

  await page.reload();
  await openDocuments(page);
  await expect(page.getByRole("option")).toHaveCount(1);
  await item(page, "Anotação.txt").dblclick();
  await expect(textbox(page)).toHaveValue("primeira linha\nação e mais");
});

test("typing quickly into a new note creates a single file", async ({ page }) => {
  await openNotepad(page);
  await textbox(page).pressSequentially("um texto digitado sem pressa nenhuma", { delay: 50 });
  await expect(page.getByText("Salvo", { exact: true })).toBeVisible();
  await expect(textbox(page)).toHaveValue("um texto digitado sem pressa nenhuma");
  await expect(textbox(page)).toBeFocused();
  await openDocuments(page);
  await expect(page.getByRole("option")).toHaveCount(1);
});

test("folders can be created, renamed, opened and left", async ({ page }) => {
  await openDocuments(page);
  const window = appWindow(page, "Documentos");
  await window.getByRole("button", { name: "Nova pasta" }).click();
  await page.getByRole("textbox", { name: "Novo nome" }).fill("Pistas");
  await page.keyboard.press("Enter");
  await expect(item(page, "Pistas")).toBeVisible();

  await item(page, "Pistas").dblclick();
  await expect(appWindow(page, "Pistas")).toBeVisible();
  await expect(page.getByText("0 itens")).toBeVisible();
  await page.getByRole("button", { name: "Voltar" }).click();
  await expect(appWindow(page, "Documentos")).toBeVisible();
  await page.getByRole("button", { name: "Avançar" }).click();
  await page.getByRole("button", { name: "Pasta acima" }).click();
  await expect(item(page, "Pistas")).toBeVisible();
});

test("refuses an invalid or repeated name with an explanation", async ({ page }) => {
  await writeNote(page, "a", "a.txt");
  await writeNote(page, "b", "b.txt");
  await select(page, "b.txt");
  await page.keyboard.press("F2");
  await page.getByRole("textbox", { name: "Novo nome" }).fill("a.txt");
  await page.keyboard.press("Enter");
  await expect(page.getByRole("status")).toContainText("Nome já usado");
  await expect(item(page, "b.txt")).toBeVisible();
});

test("copies, moves, trashes, restores and deletes", async ({ page }) => {
  await writeNote(page, "conteúdo", "a.txt");
  await select(page, "a.txt");
  await page.keyboard.press("Control+c");
  await page.keyboard.press("Control+v");
  await expect(item(page, "a (2).txt")).toBeVisible();

  await choose(page, "a (2).txt", "Recortar");
  await page.getByRole("button", { name: "Área de trabalho", exact: true }).click();
  await expect(appWindow(page, "Área de trabalho")).toBeVisible();
  await page.getByRole("listbox", { name: "Itens" }).click({ button: "right" });
  await page.getByRole("menuitem", { name: "Colar" }).click();
  await expect(item(page, "a (2).txt")).toBeVisible();
  await expect(desktopIcon(page, "a (2).txt")).toBeVisible();

  await select(page, "a (2).txt");
  await page.keyboard.press("Delete");
  await expect(item(page, "a (2).txt")).toBeHidden();
  await page.getByRole("button", { name: "Lixeira" }).click();
  await choose(page, "a (2).txt", "Restaurar");
  await expect(page.getByText("Lixeira vazia")).toBeVisible();
  await expect(desktopIcon(page, "a (2).txt")).toBeVisible();

  await page.getByRole("button", { name: "Documentos", exact: true }).click();
  await choose(page, "a.txt", "Mover para a lixeira");
  await page.getByRole("button", { name: "Lixeira" }).click();
  await page.getByRole("button", { name: "Esvaziar lixeira" }).click();
  await page.getByRole("alertdialog").getByRole("button", { name: "Cancelar" }).click();
  await expect(item(page, "a.txt")).toBeVisible();
  await page.getByRole("button", { name: "Esvaziar lixeira" }).click();
  await page.getByRole("alertdialog").getByRole("button", { name: "Excluir" }).click();
  await expect(page.getByText("Lixeira vazia")).toBeVisible();
});

test("files open in the application of their type", async ({ page }) => {
  await writeNote(page, "nome;valor\nb;10\na;9", "dados.csv");
  await item(page, "dados.csv").dblclick();
  const table = appWindow(page, "dados.csv");
  await expect(table.getByRole("row")).toHaveText(["nomevalor", "b10", "a9"]);
  await table.getByRole("button", { name: "valor" }).click();
  await expect(table.getByRole("row")).toHaveText(["nomevalor ↑", "a9", "b10"]);
  await table.getByRole("button", { name: "Fechar" }).click();

  await rename(page, "dados.csv", "leia.md");
  await choose(page, "leia.md", "Ler e editar o texto Abrir com Bloco de notas");
  await textbox(page).fill("# Título\n\n**forte** <img src=x onerror=alert(1)>");
  await expect(page.getByText("Salvo", { exact: true })).toBeVisible();
  await appWindow(page, "leia.md").getByRole("button", { name: "Fechar" }).click();
  await item(page, "leia.md").dblclick();
  const markdown = appWindow(page, "leia.md").getByRole("article");
  await expect(markdown.getByRole("heading", { name: "Título" })).toBeVisible();
  await expect(markdown).toContainText("<img src=x onerror=alert(1)>");
  await expect(markdown.getByRole("img")).toHaveCount(0);
  await appWindow(page, "leia.md").getByRole("button", { name: "Fechar" }).click();

  await rename(page, "leia.md", "foto.png");
  await item(page, "foto.png").dblclick();
  await expect(appWindow(page, "foto.png")).toContainText("não corresponder à extensão");
  await appWindow(page, "foto.png").getByRole("button", { name: "Fechar" }).click();

  await rename(page, "foto.png", "foto.xyz");
  await item(page, "foto.xyz").dblclick();
  await expect(page.getByRole("status")).toContainText("Nenhum aplicativo abre");
});

test("images zoom", async ({ page }) => {
  await writeNote(
    page,
    '<svg xmlns="http://www.w3.org/2000/svg" width="200" height="100"><rect width="200" height="100" fill="red"/></svg>',
    "plano.svg",
  );
  await item(page, "plano.svg").dblclick();
  const window = appWindow(page, "plano.svg");
  const image = window.getByRole("img", { name: "plano.svg" });
  await expect(window.getByText("200 × 100")).toBeVisible();
  await window.getByRole("button", { name: "Aumentar zoom" }).click();
  await expect(image).toHaveCSS("width", "300px");
  await window.getByRole("button", { name: "100%" }).click();
  await expect(image).toHaveCSS("width", "200px");
});

test("search, sorting, views and properties", async ({ page }) => {
  await writeNote(page, "texto longo", "b.txt");
  await writeNote(page, "x", "Relatório.txt");
  const options = page.getByRole("option");
  await expect(options).toHaveText([/^b\.txt/, /^Relatório\.txt/]);
  await page.getByRole("button", { name: "Tamanho" }).click();
  await expect(options).toHaveText([/^Relatório\.txt/, /^b\.txt/]);

  await page.getByRole("searchbox").fill("relatorio");
  await expect(options).toHaveCount(1);
  await expect(options).toContainText("/Documentos");
  await page.getByRole("searchbox").fill("");

  await page.getByRole("button", { name: "Ver em grade" }).click();
  await expect(options).toHaveCount(2);
  await page.reload();
  await expect(page.getByRole("button", { name: "Ver em lista" })).toBeVisible();

  await choose(page, "b.txt", "Propriedades");
  const properties = appWindow(page, "Propriedades de b.txt");
  await expect(properties).toContainText("11 B (11 bytes)");
  await expect(properties).toContainText("Estação de trabalho/Documentos");
});

test("a window explains when its file no longer exists", async ({ page }) => {
  await writeNote(page, "original", "a.txt");
  await item(page, "a.txt").dblclick();
  await expect(textbox(page)).toHaveValue("original");
  await page
    .getByRole("navigation", { name: "Barra de tarefas" })
    .getByRole("button", { name: "Documentos" })
    .click();
  await select(page, "a.txt");
  await page.keyboard.press("Delete");
  await page.getByRole("button", { name: "Lixeira" }).click();
  await page.getByRole("button", { name: "Esvaziar lixeira" }).click();
  await page.getByRole("alertdialog").getByRole("button", { name: "Excluir" }).click();
  await expect(page.getByText("Este arquivo não existe mais.")).toBeVisible();
});

test("a tall image fits the window, and zoom reveals details by wheel and drag", async ({ page }) => {
  await writeNote(
    page,
    '<svg xmlns="http://www.w3.org/2000/svg" width="900" height="3000"><rect width="900" height="3000" fill="red"/></svg>',
    "alta.svg",
  );
  await item(page, "alta.svg").dblclick();
  const image = appWindow(page, "alta.svg").getByRole("img", { name: "alta.svg" });
  await expect(image).toBeInViewport({ ratio: 1 });

  const before = await image.boundingBox();
  if (!before) throw new Error("no image");
  const center = [before.x + before.width / 2, before.y + before.height / 2] as const;
  await page.mouse.move(...center);
  for (let step = 0; step < 6; step += 1) await page.mouse.wheel(0, -100);
  await expect.poll(async () => (await image.boundingBox())?.height).toBeGreaterThan(before.height * 3);

  const zoomed = await image.boundingBox();
  await page.mouse.down();
  await page.mouse.move(center[0], center[1] - 80);
  await page.mouse.up();
  await expect.poll(async () => (await image.boundingBox())?.y).toBeCloseTo((zoomed?.y ?? 0) - 80, 0);

  await appWindow(page, "alta.svg").getByRole("button", { name: "Ajustar" }).click();
  await expect(image).toBeInViewport({ ratio: 1 });
});
