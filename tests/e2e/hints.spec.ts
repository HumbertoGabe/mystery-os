import { expect, test, type Page } from "@playwright/test";

const appWindow = (page: Page, title: string) =>
  page.getByRole("dialog", { name: title, exact: true });
const hintsWindow = (page: Page) => appWindow(page, "Dicas");
const askForHelp = (page: Page) => page.getByRole("button", { name: "Preso?" }).click();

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
  await appWindow(page, "Central de casos").getByRole("button", { name: "Fechar" }).click();
}

test("a lost player gets a direction with one click, and never the answer by it", async ({
  page,
}) => {
  await startCase(page);
  await askForHelp(page);
  const direction = hintsWindow(page).getByRole("button", { name: "Me dê uma direção" });
  await direction.click();
  await expect(hintsWindow(page).getByText("Olhe a pasta Documentos.")).toBeVisible();

  // Until only answers are left, and those are asked for one by one.
  await expect(async () => {
    if (await direction.isVisible()) await direction.click({ timeout: 500 });
    await expect(direction).toHaveCount(0, { timeout: 100 });
  }).toPass();
  await expect(hintsWindow(page).getByText("É a opção B.")).toHaveCount(0);
  await expect(page.getByRole("alertdialog")).toHaveCount(0);

  await hintsWindow(page).getByRole("button", { name: "Pedir outra dica" }).first().click();
  await page.getByRole("alertdialog").getByRole("button", { name: "Quero a resposta" }).click();
  await expect(hintsWindow(page).getByText("É a opção B.")).toBeVisible();
  // The report shows the same ones.
  await openApp(page, "Laudo pericial");
  await expect(appWindow(page, "Laudo pericial").getByText("É a opção B.")).toBeVisible();
});

test("it counts what was not opened, and lists show what was", async ({ page }) => {
  await startCase(page);
  await askForHelp(page);
  const left = hintsWindow(page).getByRole("region", { name: "Ainda não aberto" });
  await expect(left).toContainText("Notebook de teste");
  const before = await left.getByRole("listitem").textContent();
  await left.getByRole("button", { name: "Abrir Notebook de teste" }).click();
  await expect(appWindow(page, "Dispositivos")).toBeVisible();

  await openApp(page, "Visualizador");
  await appWindow(page, "Visualizador").getByText("leia-me.txt").first().click();
  await expect(page.getByLabel("Arquivo examinado")).toBeVisible();
  await expect(left.getByRole("listitem")).not.toHaveText(before ?? "");
});

test("the realistic mode has no hints, and says how to get them", async ({ page }) => {
  await startCase(page);
  await openApp(page, "Configurações");
  await appWindow(page, "Configurações").getByRole("radio", { name: /Realista/ }).check();
  await askForHelp(page);
  await expect(hintsWindow(page).getByText("O modo Realista não tem dicas")).toBeVisible();
  await expect(hintsWindow(page).getByRole("button", { name: /dica|direção/ })).toHaveCount(0);
});

test("without a case there is nothing to ask", async ({ page }) => {
  await page.goto("/");
  await askForHelp(page);
  await expect(hintsWindow(page).getByText("Abra um caso para pedir dicas.")).toBeVisible();
});

test("help is offered, once, to someone who finds nothing new for a while", async ({ page }) => {
  // A quarter of an hour goes by in it.
  test.setTimeout(40_000);
  await page.clock.install();
  await startCase(page);
  const offer = page.getByRole("status").getByText("Travou em alguma coisa?");
  const investigate = async (minutes: number) => {
    // The time only counts while the player does something.
    for (let minute = 0; minute < minutes; minute++) {
      await page.mouse.move(300 + (minute % 2) * 40, 300);
      await page.clock.fastForward(60_000);
    }
  };
  await investigate(5);
  await expect(offer).toHaveCount(0);
  await expect(async () => {
    // In small steps, since a notice leaves the screen after some seconds.
    await page.mouse.move(300 + Math.random() * 40, 300);
    await page.clock.fastForward(20_000);
    await expect(offer).toBeVisible({ timeout: 300 });
  }).toPass({ intervals: [1] });
  await page.getByRole("status").getByRole("button", { name: "Abrir" }).click();
  await expect(hintsWindow(page)).toBeVisible();
  await investigate(12);
  await expect(offer).toHaveCount(0);
});
