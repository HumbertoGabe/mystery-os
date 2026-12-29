import { expect, test, type Locator, type Page } from "@playwright/test";
import source from "../../fixtures/smoke-case/source.ts";
import { buildCase } from "../../tools/case-builder/build.ts";

const appWindow = (page: Page, title: string) =>
  page.getByRole("dialog", { name: title, exact: true });
const item = (page: Page, name: string) => page.getByRole("option", { name, exact: true });

async function openApp(page: Page, name: string) {
  await page.getByRole("button", { name: "Menu iniciar" }).click();
  await page.getByRole("menuitem", { name, exact: true }).click();
}

type CaseFile = string | { name: string; mimeType: string; buffer: Buffer };

async function start(page: Page, file: CaseFile = "fixtures/smoke-case/smoke-case.mystery") {
  await page.goto("/");
  await openApp(page, "Central de casos");
  await page.getByLabel("Arquivo do caso").setInputFiles(file);
  await page.getByRole("button", { name: "Iniciar caso" }).click();
  await page.getByRole("button", { name: "Notebook de teste (Notebook)" }).click();
  await appWindow(page, "Central de casos").getByRole("button", { name: "Fechar" }).click();
  await item(page, "Documentos").dblclick();
}

async function extract(page: Page, name: string) {
  await item(page, name).click({ button: "right" });
  await page.getByRole("menuitem", { name: "Extrair para a pasta do caso" }).click();
}

const COLUMNS = 5;
const ROWS = 4;
const turned = (sides: number) => ((sides << 1) | (sides >> 3)) & 15;

/** Finds a way from the light to the folder by turning pieces, as the player would. */
async function solveWires(game: Locator) {
  const pieces = game.getByRole("group", { name: "Peças do cabo" }).getByRole("button");
  const sides = await pieces.evaluateAll((all) =>
    all.map((one) => Number(one.getAttribute("data-sides"))),
  );
  const steps = [
    { side: 1, by: -COLUMNS, facing: 4 },
    { side: 2, by: 1, facing: 8 },
    { side: 4, by: COLUMNS, facing: 1 },
    { side: 8, by: -1, facing: 2 },
  ];
  const walk = (index: number, from: number, last: number, seen: number[]): number[][] | null => {
    let shape = sides[index] ?? 0;
    for (let turns = 0; turns < 4; turns += 1, shape = turned(shape)) {
      if ((shape & from) === 0) continue;
      if (index === last && (shape & 2) !== 0) return [[index, turns]];
      for (const { side, by, facing } of steps) {
        const next = index + by;
        const wraps =
          Math.abs(by) === 1 && Math.floor(next / COLUMNS) !== Math.floor(index / COLUMNS);
        const isOutside = next < 0 || next >= COLUMNS * ROWS || wraps;
        if ((shape & side) === 0 || side === from || isOutside || seen.includes(next)) continue;
        const rest = walk(next, facing, last, [...seen, next]);
        if (rest) return [[index, turns], ...rest];
      }
    }
    return null;
  };
  const rowOf = async (end: "first" | "last") => {
    const picture = game.locator("[data-row]")[end]();
    return Number(await picture.getAttribute("data-row"));
  };
  const first = (await rowOf("first")) * COLUMNS;
  const last = (await rowOf("last")) * COLUMNS + COLUMNS - 1;
  const route = walk(first, 8, last, [first]);
  if (!route) throw new Error("no way");
  for (const [index = 0, turns = 0] of route) {
    for (let turn = 0; turn < turns; turn += 1) {
      if (await game.getByText("Conectado!").isVisible()) return;
      await pieces.nth(index).click();
    }
  }
}

async function solveWave(game: Locator) {
  const strength = async () => parseInt((await game.locator("[data-signal]").textContent()) ?? "0");
  for (const name of ["Ondas", "Altura", "Posição"]) {
    const control = game.getByLabel(name);
    const min = Number(await control.getAttribute("min"));
    const max = Number(await control.getAttribute("max"));
    let best = { value: min, strength: -1 };
    for (let value = min; value <= max; value += 1) {
      await control.fill(String(value));
      if (await game.getByText("Sinal limpo!").isVisible()) return;
      const now = await strength();
      if (now > best.strength) best = { value, strength: now };
    }
    await control.fill(String(best.value));
  }
}

async function solveRings(game: Locator) {
  for (const name of ["Disco de dentro", "Disco do meio", "Disco de fora"]) {
    const right = game.getByRole("button", { name: `${name}: girar para a direita` });
    const row = game.getByRole("listitem").filter({ hasText: name });
    for (let step = 0; step < 10; step += 1) {
      if (!(await row.textContent())?.includes("fora do lugar")) break;
      await right.click();
    }
  }
}

test("extracting asks for a game once, and giving up extracts nothing", async ({ page }) => {
  // Two openings of the game and a reload take most of the usual limit when all tests run together.
  test.setTimeout(30_000);
  await start(page);
  await extract(page, "leia-me.txt");
  await expect(page.getByRole("status")).toContainText("Não há nada para extrair");

  await extract(page, "imagem.jpg");
  const game = appWindow(page, "Ligue o cabo");
  await expect(game).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(game).toHaveCount(0);
  await expect(item(page, "imagem.jpg")).toBeVisible();

  await extract(page, "imagem.jpg");
  await solveWires(game);
  await expect(game.getByText("Conectado!")).toBeVisible();
  await expect(item(page, "leia.txt")).toBeVisible();
  await expect(game).toHaveCount(0);

  // Even after a reload, the same content does not ask again.
  await page.reload();
  await openApp(page, "Terminal");
  const terminal = appWindow(page, "Terminal");
  await terminal.getByLabel("Comando").fill('unzip "/Notebook de teste/Documentos/imagem.jpg"');
  await terminal.getByLabel("Comando").press("Enter");
  await expect(terminal.getByRole("log")).toContainText("Extraído em");
});

test("the Terminal asks for the same game", async ({ page }) => {
  await start(page);
  await openApp(page, "Terminal");
  const terminal = appWindow(page, "Terminal");
  await terminal.getByLabel("Comando").fill('unzip "/Notebook de teste/Documentos/imagem.jpg"');
  await terminal.getByLabel("Comando").press("Enter");
  await appWindow(page, "Ligue o cabo").getByRole("button", { name: "Agora não" }).click();
  await expect(terminal.getByRole("log")).toContainText("Cancelado.");
});

test("decoding asks for one game for each text, and they take turns", async ({ page }) => {
  // Tuning tries every position of three controls, one by one, which is slow with other browsers.
  test.setTimeout(40_000);
  await start(page);
  await openApp(page, "Decodificador");
  const app = appWindow(page, "Decodificador");
  const input = app.getByLabel("Texto digitado");
  await input.fill("T2zDoSwgbXVuZG8=");
  await expect(app.getByText("ainda está embaralhado")).toBeVisible();
  await expect(app.getByText("Olá, mundo")).toHaveCount(0);
  await app.getByRole("button", { name: "Decifrar" }).click();
  await solveWave(appWindow(page, "Sintonize o sinal"));
  await expect(app.getByText("Olá, mundo")).toBeVisible();

  // Trying other steps, or a piece of the same text, is free.
  await input.fill("T2zDoSwg");
  await expect(app.getByLabel("Resultado")).toContainText("Olá,");
  await app.getByLabel("Etapa 1", { exact: true }).selectOption("César");
  await app.getByLabel("Chave da etapa 1").fill("3");
  await expect(app.getByRole("button", { name: "Decifrar" })).toHaveCount(0);

  await input.fill("Krod");
  await app.getByRole("button", { name: "Decifrar" }).click();
  await solveRings(appWindow(page, "Alinhe os discos"));
  await expect(app.getByLabel("Resultado").getByText("Hola")).toBeVisible();
});

test("the player may skip a game after a while", async ({ page }) => {
  await page.clock.install();
  await start(page);
  await extract(page, "imagem.jpg");
  const game = appWindow(page, "Ligue o cabo");
  const skip = game.getByRole("button", { name: "Pular este" });
  await expect(game).toBeVisible();
  await expect(skip).toHaveCount(0);
  await page.clock.fastForward(26_000);
  await skip.click();
  await expect(item(page, "leia.txt")).toBeVisible();
});

test.describe("with motion", () => {
  test.use({ contextOptions: { reducedMotion: "no-preference" } });

  test("the second archive brings the lock", async ({ page }) => {
    test.setTimeout(40_000);
    const two = structuredClone(source);
    const folder = two.devices[0]?.volumes[0]?.children.find(({ name }) => name === "Documentos");
    if (!folder || !("children" in folder)) throw new Error("fixture changed");
    folder.children.push({
      id: "f-0901",
      name: "outro.zip",
      content: { zip: { "dentro.txt": "ok" } },
    });
    const buffer = Buffer.from(await buildCase(two, { kdfIterations: 1 }));
    await start(page, { name: "dois.mystery", mimeType: "", buffer });
    await extract(page, "imagem.jpg");
    await solveWires(appWindow(page, "Ligue o cabo"));
    await expect(item(page, "leia.txt")).toBeVisible();
    await appWindow(page, "imagem").getByRole("button", { name: "Fechar" }).click();
    await extract(page, "outro.zip");
    const game = appWindow(page, "Abra a trava");
    await expect(game).toBeVisible();
    await game.evaluate(async (element) => {
      const frame = () => new Promise((resolve) => requestAnimationFrame(resolve));
      const angleOf = (x: number, y: number) =>
        ((Math.atan2(y - 100, x - 100) * 180) / Math.PI + 450) % 360;
      for (let count = 0; count < 1500; count += 1) {
        await frame();
        const zone = element.querySelector("[data-zone]")?.getAttribute("d");
        if (!zone) return;
        const numbers = (zone.match(/-?[\d.]+/g) ?? []).map(Number);
        const [x = 0, y = 0] = numbers;
        const from = angleOf(x, y);
        const size = (angleOf(numbers.at(-2) ?? 0, numbers.at(-1) ?? 0) - from + 360) % 360;
        const turn = element.querySelector("svg g")?.getAttribute("transform") ?? "";
        const past = (parseFloat(turn.slice("rotate(".length)) - from + 360) % 360;
        if (Math.abs(past - size / 2) > size / 5) continue;
        const button = [...element.querySelectorAll("button")].find((one) =>
          one.textContent.startsWith("Travar"),
        );
        button?.dispatchEvent(new KeyboardEvent("keydown", { key: " ", bubbles: true }));
        await frame();
      }
    });
    await expect(item(page, "dentro.txt")).toBeVisible();
  });
});

test("a note can be deleted from the list, and comes back from the trash", async ({ page }) => {
  await page.goto("/");
  await openApp(page, "Bloco de notas");
  const text = page.getByRole("textbox", { name: "Texto" });
  const list = page.getByRole("region", { name: "Anotações" });
  await text.fill("Velha");
  await expect(list.getByRole("button", { name: /^Velha/ })).toBeVisible();
  await page.getByRole("button", { name: "Nova anotação" }).click();
  await expect(text).toHaveValue("");
  await text.fill("Nova");
  await expect(list.getByRole("button", { name: /^Nova/ })).toBeVisible();

  // The open one, right after typing: the other takes its place.
  await text.fill("Nova e mudada");
  await list.getByRole("button", { name: /^Apagar a anotação Nova/ }).click();
  await expect(text).toHaveValue("Velha");
  await expect(list.getByRole("button", { name: /^Nova/ })).toHaveCount(0);

  // The last one leaves a blank page.
  await list.getByRole("button", { name: "Apagar a anotação Velha" }).click();
  await expect(text).toHaveValue("");
  await expect(list).toHaveCount(0);

  await page.getByRole("status").getByRole("button", { name: "Abrir" }).last().click();
  await expect(page.getByRole("option")).toHaveCount(2);
});
