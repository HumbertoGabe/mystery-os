import { expect, test, type Page } from "@playwright/test";

const fixture = "fixtures/smoke-case/smoke-case.mystery";

const appWindow = (page: Page, title: string) =>
  page.getByRole("dialog", { name: title, exact: true });
const item = (page: Page, name: string) => page.getByRole("option", { name, exact: true });

async function openApp(page: Page, name: string) {
  await page.getByRole("button", { name: "Menu iniciar" }).click();
  await page.getByRole("menuitem", { name, exact: true }).click();
}

test.beforeEach(async ({ page }) => {
  await page.goto("/");
  await openApp(page, "Central de casos");
  await page.getByLabel("Arquivo do caso").setInputFiles(fixture);
  await page.getByRole("button", { name: "Iniciar caso" }).click();
});

test("draws a sound, transcribes it and saves the drawing", async ({ page }) => {
  await page.getByRole("button", { name: "Notebook de teste (Notebook)" }).click();
  await item(page, "Documentos").dblclick();
  await item(page, "recado.wav").dblclick();
  const viewer = appWindow(page, "recado.wav");
  await viewer.getByRole("button", { name: "Entendi" }).click();
  await expect(viewer.getByRole("img", { name: /Espectrograma/ })).toBeVisible();
  await expect(viewer.getByText("0:00,0 / 0:03,0")).toBeVisible();
  await expect(viewer.getByRole("button", { name: "Até 4 kHz" })).toBeVisible();
  await viewer.getByRole("button", { name: "Transcrição" }).click();
  await expect(viewer.getByText(/Quatro toques de telefone/)).toBeVisible();
  await viewer.getByRole("slider", { name: "Posição" }).fill("1.5");
  await expect(viewer.getByText("0:01,5 / 0:03,0")).toBeVisible();
  await viewer.getByRole("button", { name: "Ao contrário" }).click();
  await viewer.getByRole("button", { name: "Salvar recorte" }).click();
  await expect(page.getByText("Recorte salvo")).toBeVisible();
});

test("compares two texts and two files that are not", async ({ page }) => {
  await page.getByRole("button", { name: "Notebook de teste (Notebook)" }).click();
  await item(page, "Documentos").dblclick();
  const compare = async (name: string) => {
    await item(page, name).click({ button: "right" });
    await page.getByRole("menuitem", { name: "Abrir com Comparador" }).click();
  };
  await compare("leia-me.txt");
  const app = appWindow(page, "Comparador");
  await app.getByRole("button", { name: "Entendi" }).click();
  await expect(app.getByText("Falta o outro arquivo.")).toBeVisible();
  await app.getByRole("button", { name: "Minimizar" }).click();
  await compare("guia.md");
  await expect(app.getByRole("status")).toContainText("linhas diferentes");
  await app.getByRole("button", { name: "Salvar achado" }).click();
  await expect(page.getByText("Achado salvo")).toBeVisible();
});

test("shows the whole header of an e-mail", async ({ page }) => {
  await openApp(page, "E-mail");
  const mail = appWindow(page, "E-mail");
  await mail.getByRole("button", { name: /Notebook de teste/ }).click();
  await mail.getByRole("button", { name: "Entrada", exact: true }).click();
  await mail.getByRole("button", { name: /Planilha de teste/ }).first().click();
  await mail.getByRole("button", { name: "Cabeçalho completo" }).click();
  await expect(mail.getByText("<outro@diferente.example>")).toBeVisible();
});
