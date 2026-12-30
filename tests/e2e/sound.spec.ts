import { expect, test, type Page } from "@playwright/test";

const appWindow = (page: Page, title: string) =>
  page.getByRole("dialog", { name: title, exact: true });

async function openApp(page: Page, name: string) {
  await page.getByRole("button", { name: "Menu iniciar" }).click();
  await page.getByRole("menuitem", { name, exact: true }).click();
}

/** Counts what the game asks the browser to play: the loops of the room and the notes. */
async function listen(page: Page) {
  await page.addInitScript(() => {
    const heard = { loops: 0, notes: 0 };
    Object.assign(window, { heard });
    window.AudioContext = class extends AudioContext {
      override createBufferSource() {
        const source = super.createBufferSource();
        const start = source.start.bind(source);
        const stop = source.stop.bind(source);
        source.start = (...times) => {
          if (source.loop) heard.loops += 1;
          start(...times);
        };
        source.stop = (...times) => {
          if (source.loop) heard.loops -= 1;
          stop(...times);
        };
        return source;
      }
      override createOscillator() {
        heard.notes += 1;
        return super.createOscillator();
      }
    };
  });
  const read = (name: "loops" | "notes") =>
    page.evaluate(
      (key) => (window as unknown as { heard: Record<string, number> }).heard[key],
      name,
    );
  return { loops: () => read("loops"), notes: () => read("notes") };
}

test("the room is heard only during a case, and can be silenced", async ({ page }) => {
  const heard = await listen(page);
  await page.goto("/");
  await openApp(page, "Central de casos");
  expect(await heard.loops()).toBe(0);
  await page.getByLabel("Arquivo do caso").setInputFiles("fixtures/smoke-case/smoke-case.mystery");
  await page.getByRole("button", { name: "Iniciar caso" }).click();
  // Two layers, and the music of the opening.
  await expect.poll(heard.loops).toBe(2);
  await expect.poll(heard.notes).toBeGreaterThan(20);

  await page.getByRole("button", { name: "Desligar o som" }).click();
  await expect.poll(heard.loops).toBe(0);
  await page.reload();
  await page.getByRole("button", { name: "Ligar o som" }).click();
  await expect.poll(heard.loops).toBe(2);
});

test("the soundtrack goes on during a case, and can be turned off alone", async ({ page }) => {
  const heard = await listen(page);
  await page.goto("/");
  await openApp(page, "Configurações");
  const track = page.getByLabel("Trilha sonora durante a investigação");
  await expect(track).toBeChecked();
  await track.uncheck();
  await openApp(page, "Central de casos");
  await page.getByLabel("Arquivo do caso").setInputFiles("fixtures/smoke-case/smoke-case.mystery");
  await page.getByRole("button", { name: "Iniciar caso" }).click();
  await expect.poll(heard.loops).toBe(2);
  await openApp(page, "Configurações");
  const quiet = (await heard.notes()) ?? 0;
  await track.check();
  await expect.poll(heard.notes).toBeGreaterThan(quiet + 20);
  await expect.poll(heard.loops).toBe(2);
});

test("windows and buttons make a sound", async ({ page }) => {
  const heard = await listen(page);
  await page.goto("/");
  await page.getByRole("button", { name: "Menu iniciar" }).click();
  const before = (await heard.notes()) ?? 0;
  await page.getByRole("menuitem", { name: "Terminal" }).click();
  await expect.poll(heard.notes).toBeGreaterThan(before);
});

test("each sound has its own volume, and they are kept", async ({ page }) => {
  await page.goto("/");
  await openApp(page, "Configurações");
  const sound = appWindow(page, "Configurações").getByRole("region", { name: "Som" });
  await sound.getByRole("slider", { name: "Ambiente" }).fill("20");
  await sound.getByRole("slider", { name: "Efeitos" }).fill("0");
  await sound.getByLabel("Sem som").check();
  await expect(sound.getByRole("button", { name: "Ouvir música" })).toBeDisabled();
  await expect(page.getByRole("button", { name: "Ligar o som" })).toBeVisible();

  await page.reload();
  await openApp(page, "Configurações");
  await expect(sound.getByRole("slider", { name: "Ambiente" })).toHaveValue("20");
  await expect(sound.getByRole("slider", { name: "Efeitos" })).toHaveValue("0");
  await expect(sound.getByRole("slider", { name: "Música" })).toHaveValue("65");
  await expect(sound.getByLabel("Sem som")).toBeChecked();
});
