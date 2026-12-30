import { expect, test, type Page } from "@playwright/test";
import source from "../../fixtures/smoke-case/source.ts";
import { buildCase } from "../../tools/case-builder/build.ts";

const appWindow = (page: Page, title: string) =>
  page.getByRole("dialog", { name: title, exact: true });
const item = (page: Page, name: string) => page.getByRole("option", { name, exact: true });
const text = (page: Page) => page.getByRole("textbox", { name: "Texto" });

async function openApp(page: Page, name: string) {
  await page.getByRole("button", { name: "Menu iniciar" }).click();
  await page.getByRole("menuitem", { name, exact: true }).click();
}

const chooseCase = (page: Page, title: RegExp) =>
  page.getByRole("navigation", { name: "Casos" }).getByRole("button", { name: title }).click();

/** With the first one open. */
async function installTwo(page: Page) {
  const second = structuredClone(source);
  second.manifest = { ...second.manifest, id: "second-case", title: "Segundo caso" };
  const buffer = Buffer.from(await buildCase(second, { kdfIterations: 1 }));
  await page.goto("/");
  await openApp(page, "Central de casos");
  const input = page.getByLabel("Arquivo do caso");
  await input.setInputFiles({ name: "b.mystery", mimeType: "", buffer });
  await expect(page.getByRole("article", { name: "Segundo caso" })).toBeVisible();
  await input.setInputFiles("fixtures/smoke-case/smoke-case.mystery");
  await expect(page.getByRole("article", { name: "Caso de teste" })).toBeVisible();
  await page.getByRole("button", { name: "Iniciar caso" }).click();
}

test("each case keeps its windows, notes and folder", async ({ page }) => {
  await installTwo(page);
  await openApp(page, "Bloco de notas");
  // Changing the case right after typing must not lose it.
  await text(page).fill("Placa do primeiro");
  await openApp(page, "Central de casos");
  await chooseCase(page, /Segundo caso/);
  await page.getByRole("button", { name: "Iniciar caso" }).click();
  await expect(page.getByRole("dialog")).toHaveCount(1);

  await openApp(page, "Bloco de notas");
  await expect(text(page)).toHaveValue("");
  await expect(page.getByText("Placa do primeiro")).toHaveCount(0);
  await openApp(page, "Explorador de arquivos");
  await page.getByRole("button", { name: "Casos", exact: true }).click();
  await expect(page.getByRole("option")).toHaveCount(1);
  await expect(item(page, "Segundo caso")).toBeVisible();
  await openApp(page, "Busca");
  await page.getByRole("dialog", { name: "Busca" }).getByRole("searchbox").fill("placa do prim");
  await page.keyboard.press("Enter");
  await expect(appWindow(page, "Busca")).not.toContainText("Anotação.txt");

  await openApp(page, "Central de casos");
  await chooseCase(page, /Caso de teste/);
  await page.getByRole("button", { name: "Abrir caso" }).click();
  await expect(page.getByRole("dialog")).toHaveCount(2);
  await expect(text(page)).toHaveValue("Placa do primeiro");
  await openApp(page, "Explorador de arquivos");
  await page
    .getByRole("navigation", { name: "Locais" })
    .getByRole("button", { name: "Pasta do caso", exact: true })
    .click();
  await expect(item(page, "Anotação.txt")).toBeVisible();
});

test("resetting a case closes its windows and says that its notes go away", async ({ page }) => {
  await installTwo(page);
  await openApp(page, "Bloco de notas");
  await text(page).fill("vai embora");
  await openApp(page, "Central de casos");
  await page.getByRole("button", { name: "Reiniciar" }).click();
  await expect(page.getByRole("alertdialog")).toContainText("anotações feitas neste caso");
  await page.getByRole("alertdialog").getByRole("button", { name: "Reiniciar" }).click();
  await expect(page.getByRole("button", { name: "Iniciar caso" })).toBeVisible();
  await expect(page.getByRole("dialog")).toHaveCount(1);
  await openApp(page, "Bloco de notas");
  await expect(text(page)).toHaveValue("");
  await expect(page.getByText("vai embora")).toHaveCount(0);
});

test("the notepad returns to the last note, and lists the others", async ({ page }) => {
  await installTwo(page);
  await openApp(page, "Bloco de notas");
  await text(page).fill("Primeira nota\nresto");
  const list = page.getByRole("region", { name: "Deste caso" });
  await expect(list.getByRole("button", { name: /^Primeira nota/ })).toBeVisible();

  // Again from the menu, with the window open and then closed: the same note.
  await openApp(page, "Bloco de notas");
  await expect(text(page)).toHaveCount(1);
  await appWindow(page, "Anotação.txt").getByRole("button", { name: "Fechar" }).click();
  await openApp(page, "Bloco de notas");
  await expect(text(page)).toHaveValue("Primeira nota\nresto");

  // Leaving a note right after typing saves it, and the next one gets its own file.
  await text(page).pressSequentially("!");
  await page.getByRole("button", { name: "Nova anotação" }).click();
  await expect(text(page)).toHaveValue("");
  await expect(text(page)).toBeFocused();
  await page.keyboard.type("Segunda nota");
  await expect(list.getByRole("listitem")).toHaveCount(2);
  await expect(list.getByRole("listitem").first()).toContainText("Segunda nota");
  await list.getByRole("button", { name: /^!?Primeira nota/ }).click();
  await expect(text(page)).toHaveValue(/^!?Primeira nota\nresto!?$/);
  await list.getByRole("button", { name: /^Segunda nota/ }).click();
  await expect(text(page)).toHaveValue("Segunda nota");
});
