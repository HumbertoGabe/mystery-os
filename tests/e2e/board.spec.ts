import { expect, test, type Page } from "@playwright/test";

const appWindow = (page: Page, title: string) =>
  page.getByRole("dialog", { name: title, exact: true });
const item = (page: Page, name: string) => page.getByRole("option", { name, exact: true });
const card = (page: Page, name: string) =>
  appWindow(page, "Quadro").getByRole("button", { name, exact: true });

async function openApp(page: Page, name: string) {
  await page.getByRole("button", { name: "Menu iniciar" }).click();
  await page.getByRole("menuitem", { name, exact: true }).click();
}

async function start(page: Page, files: string[] = []) {
  await page.goto("/");
  await openApp(page, "Central de casos");
  await page.getByLabel("Arquivo do caso").setInputFiles("fixtures/smoke-case/smoke-case.mystery");
  await page.getByRole("button", { name: "Iniciar caso" }).click();
  await page.getByRole("button", { name: "Notebook de teste (Notebook)" }).click();
  await appWindow(page, "Central de casos").getByRole("button", { name: "Fechar" }).click();
  await item(page, "Documentos").dblclick();
  for (const file of files) {
    await item(page, file).click({ button: "right" });
    await page.getByRole("menuitem", { name: "Salvar como evidência" }).click();
    await expect(page.getByText("registrada na cadeia de custódia").last()).toBeVisible();
  }
  await openApp(page, "Quadro");
  await appWindow(page, "Quadro").getByRole("button", { name: "Entendi" }).click();
}

async function pull(page: Page, from: string, to: string) {
  const pin = page
    .locator("[data-card]")
    .filter({ has: page.getByRole("button", { name: from, exact: true }) })
    .locator("[data-pin]");
  const start = await pin.boundingBox();
  const end = await card(page, to).boundingBox();
  if (!start || !end) throw new Error("no place");
  await page.mouse.move(start.x + start.width / 2, start.y + start.height / 2);
  await page.mouse.down();
  await page.mouse.move(end.x + end.width / 2, end.y + end.height / 2, { steps: 4 });
  await page.mouse.up();
}

test("people, what they do and how they relate stay on the board", async ({ page }) => {
  await start(page);
  const board = appWindow(page, "Quadro");
  await board.getByRole("button", { name: "Colocar as pessoas do caso" }).click();
  await pull(page, "Pessoa: Pessoa Um", "Pessoa: Pessoa Dois");
  await board.getByRole("button", { name: "Trabalho" }).click();
  await board.getByRole("checkbox", { name: "Só em um sentido" }).check();
  await expect(card(page, "Ligação: Pessoa Um → Pessoa Dois: Trabalho")).toBeVisible();

  await board.getByRole("button", { name: "+ Pessoa" }).click();
  await expect(page.getByRole("menuitem")).toHaveText(["Outra pessoa…"]);
  await page.getByRole("menuitem", { name: "Outra pessoa…" }).click();
  await board.getByRole("textbox", { name: "Nome" }).fill("Vizinha");
  await board.getByRole("textbox", { name: "O que faz" }).fill("Cuida das plantas");
  await board.getByRole("combobox", { name: "Sua opinião sobre ela" }).selectOption("Testemunha");
  // Without the mouse, the thread comes from the sheet.
  await board.getByRole("combobox", { name: "Ligar a outro cartão" }).selectOption("Pessoa Um");
  await board.getByRole("textbox", { name: "Relação" }).fill("Viu na rua");
  await board.getByRole("radio", { name: "Só desconfio" }).check();

  await page.reload();
  await expect(card(page, "Ligação: Vizinha ↔ Pessoa Um: Viu na rua")).toBeVisible();
  await expect(card(page, "Ligação: Pessoa Um → Pessoa Dois: Trabalho")).toBeVisible();
  await expect(card(page, "Pessoa: Vizinha")).toContainText("Cuida das plantas");
  await expect(card(page, "Pessoa: Vizinha")).toContainText("Testemunha");
});

test("cards move by mouse and keyboard, and what is removed comes back", async ({ page }) => {
  await start(page);
  const board = appWindow(page, "Quadro");
  await board.getByRole("button", { name: "Colocar as pessoas do caso" }).click();
  await pull(page, "Pessoa: Pessoa Um", "Pessoa: Pessoa Dois");
  const one = card(page, "Pessoa: Pessoa Um");
  const before = await one.boundingBox();
  if (!before) throw new Error("no place");
  await page.mouse.move(before.x + 40, before.y + 80);
  await page.mouse.down();
  await page.mouse.move(before.x + 100, before.y + 110, { steps: 4 });
  await page.mouse.up();
  await expect.poll(async () => (await one.boundingBox())?.x).toBeCloseTo(before.x + 60, 0);

  await one.focus();
  await page.keyboard.press("ArrowRight");
  await expect.poll(async () => (await one.boundingBox())?.x ?? 0).toBeGreaterThan(before.x + 65);
  await page.keyboard.press("Delete");
  await expect(one).toBeHidden();
  await expect(board.getByRole("button", { name: /^Ligação/ })).toBeHidden();
  await board.getByRole("button", { name: "Desfazer" }).click();
  await expect(one).toBeVisible();
  await expect(board.getByRole("button", { name: /^Ligação/ })).toBeVisible();
});

test("the case answers to two pieces of evidence that do not fit", async ({ page }) => {
  await start(page, ["leia-me.txt", "foto.jpg"]);
  const board = appWindow(page, "Quadro");
  await openApp(page, "Evidências");
  await appWindow(page, "Evidências").getByRole("button", { name: "Ver no quadro" }).click();
  await expect(card(page, "Evidência: 1. leia-me.txt")).toHaveAttribute("aria-pressed", "true");
  await board.getByRole("button", { name: "+ Evidência" }).click();
  await page.getByRole("menuitem", { name: "2. foto.jpg" }).click();
  await board
    .getByRole("combobox", { name: "Ligar a outro cartão" })
    .selectOption("1. leia-me.txt");
  await expect(page.getByText("Contradição de teste")).toBeHidden();
  await board.getByRole("radio", { name: "Não combinam" }).check();
  await expect(page.getByText("Contradição de teste")).toBeVisible();
});

test("the timeline puts clocks of different zones in order", async ({ page }) => {
  await start(page, ["foto.jpg"]);
  const board = appWindow(page, "Quadro");
  await board.getByRole("button", { name: "Colocar as pessoas do caso" }).click();
  await board.getByRole("button", { name: "Linha do tempo" }).click();
  const add = async (text: string, time: string, clock: string) => {
    await board.getByRole("button", { name: "Novo acontecimento" }).click();
    await board.getByLabel("O que aconteceu").fill(text);
    await board.getByLabel("Dia").fill("2026-03-01");
    await board.getByLabel("Hora, se souber").fill(time);
    await board.getByLabel("De qual relógio é essa hora").selectOption(clock);
  };
  await add("Foto tirada", "14:00", "America/Manaus");
  await board.getByRole("checkbox", { name: "Pessoa Um" }).check();
  await board.getByLabel("De onde você tirou").selectOption("1. foto.jpg");
  await board.getByRole("button", { name: "Salvar" }).click();
  // Later on the clock, but half an hour before.
  await add("Porta aberta", "14:30", "America/Sao_Paulo");
  await board.getByRole("button", { name: "Salvar" }).click();

  const events = board.getByRole("list", { name: "Acontecimentos" }).getByRole("article");
  await expect(events).toHaveCount(2);
  await expect(events.first()).toContainText("Porta aberta");
  await expect(events.last()).toContainText("Em São Paulo: 01/03/2026, 15:00");
  await expect(board.getByText("30 min depois")).toBeVisible();
  await board.getByRole("combobox", { name: "Mostrar de quem" }).selectOption("Só de Pessoa Um");
  await expect(events).toHaveCount(1);
  await events.getByRole("button", { name: "Evidência 1" }).click();
  await expect(appWindow(page, "Evidências")).toBeVisible();
});

test("the board is free after a wrong report, and says why it is not after the end", async ({
  page,
}) => {
  await start(page);
  const board = appWindow(page, "Quadro");
  const notice = board.getByText("Caso encerrado");
  const addPerson = board.getByRole("button", { name: "+ Pessoa" });
  await openApp(page, "Laudo pericial");
  await appWindow(page, "Laudo pericial").getByRole("button", { name: "Entregar laudo" }).click();
  await page.getByRole("alertdialog").getByRole("button", { name: "Entregar" }).click();
  const failed = page.getByRole("alertdialog", { name: "Laudo não confirmado" });
  await expect(failed).toBeVisible();
  await expect(addPerson).toBeAttached();
  await expect(notice).toHaveCount(0);

  await failed.getByRole("button", { name: "Desistir e ver a resolução" }).click();
  await page
    .getByRole("alertdialog", { name: "Desistir do caso" })
    .getByRole("button", { name: "Desistir e ver a resolução" })
    .click();
  await openApp(page, "Quadro");
  await expect(notice).toBeVisible();
  await expect(addPerson).toHaveCount(0);
  await board.getByRole("button", { name: "Linha do tempo" }).click();
  await expect(notice).toBeVisible();
});
