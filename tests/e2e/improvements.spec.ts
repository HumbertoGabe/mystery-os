import { expect, test, type Page } from "@playwright/test";

const fixture = "fixtures/smoke-case/smoke-case.mystery";
const appWindow = (page: Page, title: string) =>
  page.getByRole("dialog", { name: title, exact: true });
const item = (page: Page, name: string) => page.getByRole("option", { name, exact: true });

async function openApp(page: Page, name: string) {
  await page.getByRole("button", { name: "Menu iniciar" }).click();
  await page.getByRole("menuitem", { name, exact: true }).click();
}

async function startCase(page: Page) {
  await page.goto("/");
  await openApp(page, "Central de casos");
  await page.getByLabel("Arquivo do caso").setInputFiles(fixture);
  await page.getByRole("button", { name: "Iniciar caso" }).click();
  await page.getByRole("button", { name: "Notebook de teste (Notebook)" }).click();
  await appWindow(page, "Central de casos").getByRole("button", { name: "Fechar" }).click();
  await item(page, "Documentos").dblclick();
  await expect(item(page, "leia-me.txt")).toBeVisible();
}

async function search(page: Page, text: string) {
  const app = appWindow(page, "Busca");
  await app.getByRole("searchbox").fill(text);
  await app.getByRole("searchbox").press("Enter");
}

test("one search finds files, e-mails and conversations, and opens each at its place", async ({
  page,
}) => {
  // The longest walk of all, which is slow with other browsers open.
  test.setTimeout(30_000);
  await startCase(page);
  await openApp(page, "Busca");
  const app = appWindow(page, "Busca");
  await search(page, "oculto");
  await expect(app.getByText("Nada encontrado para “oculto”.")).toBeVisible();

  await search(page, "teste");
  const status = app.getByRole("status");
  const before = (await status.textContent()) ?? "";
  await app.getByRole("combobox", { name: "Pessoa" }).selectOption("Pessoa Um");
  await app.getByRole("combobox", { name: "Tipo" }).selectOption("E-mails");
  await expect(status).not.toHaveText(before);
  await app.getByLabel("De", { exact: true }).fill("2030-01-01");
  await expect(app.getByText("Há filtros ligados.")).toBeVisible();
  await app.getByRole("button", { name: "Limpar filtros" }).click();
  await expect(status).toHaveText(before);

  await search(page, "arquivo de texto");
  await app.getByRole("button", { name: /leia-me\.txt/ }).click();
  await expect(appWindow(page, "leia-me.txt").getByRole("textbox")).toHaveValue(/Arquivo de texto/);
  await appWindow(page, "leia-me.txt").getByRole("button", { name: "Fechar" }).click();

  await search(page, "7788");
  await app.getByRole("button", { name: /7788/ }).click();
  const mail = appWindow(page, "E-mail");
  await expect(mail.getByRole("region", { name: "Conversa" })).toContainText("7788");
  await mail.getByRole("button", { name: "Fechar" }).click();

  // A window that is already open must go to the result too.
  await openApp(page, "Mensagens");
  await openApp(page, "Busca");
  await search(page, "portao azul");
  await app.getByRole("button", { name: /portão azul/ }).click();
  await expect(
    appWindow(page, "Mensagens").getByRole("region", { name: "Conversa: Pessoa Um" }),
  ).toContainText("portão azul");
});

test("a photo turns, gets light, and a crop of it reaches the report", async ({ page }) => {
  await startCase(page);
  await item(page, "foto.jpg").dblclick();
  const viewer = appWindow(page, "foto.jpg");
  const image = viewer.getByRole("img", { name: "foto.jpg" });
  const size = viewer.getByText(/^\d+ × \d+$/);
  const [width, height] = ((await size.textContent()) ?? "").split(" × ");
  await viewer.getByRole("button", { name: "Girar" }).click();
  await expect(size).toHaveText(`${height ?? ""} × ${width ?? ""}`);

  await viewer.getByRole("button", { name: "Luz" }).click();
  await viewer.getByLabel("Brilho").fill("200");
  await expect(image).toHaveCSS("filter", "brightness(2) contrast(1)");
  await viewer.getByRole("button", { name: "Aumentar zoom" }).click();
  await viewer.getByRole("button", { name: "Salvar recorte" }).click();
  await expect(page.getByRole("status")).toContainText("Recorte salvo");
  await viewer.getByRole("button", { name: "Fechar" }).click();

  await openApp(page, "Evidências");
  const crops = appWindow(page, "Evidências").getByRole("region", { name: "Recortes" });
  await crops.getByLabel("Legenda do recorte").fill("O canto da foto");
  await expect(crops.getByRole("img", { name: "O canto da foto" })).toBeVisible();
  await appWindow(page, "Evidências").getByRole("button", { name: "Fechar" }).click();

  await openApp(page, "Laudo pericial");
  const report = appWindow(page, "Laudo pericial");
  const question = report.getByRole("group", { name: /Quando a foto/ });
  await question.getByText(/Evidências anexadas/).click();
  await question.getByRole("checkbox", { name: "1. foto.jpg" }).check();
  await report.getByRole("button", { name: "Entregar laudo" }).click();
  const dialog = page.getByRole("alertdialog");
  await dialog.getByRole("button", { name: "Entregar" }).click();
  // Once after the failed delivery, and once more to confirm.
  await dialog.getByRole("button", { name: "Desistir e ver a resolução" }).click();
  await dialog
    .filter({ hasText: "Desistir e encerrar o caso?" })
    .getByRole("button", { name: "Desistir e ver a resolução" })
    .click();
  const printed = report.getByRole("img", { name: "O canto da foto" });
  await expect(printed).toBeVisible();
  expect(await printed.evaluate((node) => (node as HTMLImageElement).naturalWidth)).toBeGreaterThan(0);
});

test("evidence filters by tag, and keeps notes at hand", async ({ page }) => {
  await startCase(page);
  for (const name of ["leia-me.txt", "tabela.csv"]) {
    await item(page, name).click({ button: "right" });
    await page.getByRole("menuitem", { name: "Salvar como evidência" }).click();
  }
  await openApp(page, "Evidências");
  const app = appWindow(page, "Evidências");
  const list = app.getByRole("list", { name: "Lista de evidências" });
  await app.getByRole("button", { name: "2. tabela.csv" }).click();
  await app.getByLabel(/Etiquetas/).fill("dinheiro");
  await app.getByLabel("Filtrar por etiqueta").selectOption("dinheiro");
  await expect(list.getByRole("button")).toHaveCount(1);
  await app.getByLabel("Filtrar por etiqueta").selectOption("Todas as etiquetas");
  await expect(list.getByRole("button")).toHaveCount(2);

  await app.getByRole("button", { name: "Nova nota" }).click();
  const note = appWindow(page, "Nota da evidência 2.txt");
  await note.getByRole("textbox").fill("Conferir o valor");
  await expect(note.getByText("Salvo", { exact: true })).toBeVisible();
  await note.getByRole("button", { name: "Fechar" }).click();
  const notes = app.getByRole("region", { name: "Notas" });
  await notes.getByRole("button", { name: "Nota da evidência 2.txt", exact: true }).click();
  await expect(note.getByRole("textbox")).toHaveValue("Conferir o valor");
  await note.getByRole("button", { name: "Fechar" }).click();

  await app.getByRole("button", { name: "1. leia-me.txt" }).click();
  await notes.getByLabel("Ligar uma nota que já existe").selectOption("Nota da evidência 2.txt");
  await expect(notes.getByRole("button", { name: "Nota da evidência 2.txt", exact: true })).toBeVisible();
  await notes.getByRole("button", { name: /Desligar nota/ }).click();
  await expect(notes.getByRole("button", { name: /Desligar nota/ })).toHaveCount(0);
});

/** As saved, which is what the next visit reads. */
const reminderDate = (page: Page) =>
  page.evaluate(
    () =>
      new Promise<string>((resolve, reject) => {
        const opening = indexedDB.open("mystery-os");
        opening.onerror = () => {
          reject(new Error("no database"));
        };
        opening.onsuccess = () => {
          const db = opening.result;
          const reading = db.transaction("settings").objectStore("settings").get("preferences");
          reading.onsuccess = () => {
            db.close();
            const { value = "{}" } = (reading.result ?? {}) as { value?: string };
            const { lastReminderAt } = JSON.parse(value) as { lastReminderAt?: string | null };
            resolve(lastReminderAt ?? "");
          };
        };
      }),
  );

test("reminds of the backup after a week, once", async ({ page }) => {
  await page.clock.install({ time: new Date("2026-05-01T12:00:00") });
  await startCase(page);
  await page.reload();
  const reminder = page.getByText("Faça um backup");
  await expect(page.getByRole("button", { name: "Menu iniciar" })).toBeVisible();
  await expect(reminder).toHaveCount(0);
  // The count starts after the desktop shows up, and leaving before that would lose it.
  await expect.poll(() => reminderDate(page)).toContain("2026-05-01");

  await page.clock.setSystemTime(new Date("2026-05-10T12:00:00"));
  await page.reload();
  await expect(reminder).toBeVisible();
  await expect.poll(() => reminderDate(page)).toContain("2026-05-10");
  await page.reload();
  await expect(page.getByRole("button", { name: "Menu iniciar" })).toBeVisible();
  await openApp(page, "Configurações");
  await expect(page.getByText("Nenhum backup feito até agora.")).toBeVisible();
  await expect(reminder).toHaveCount(0);
});
