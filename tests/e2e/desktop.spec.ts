import { expect, test, type Locator, type Page } from "@playwright/test";
import { leaveOnDesk } from "./desk.ts";

const TEXT_APP = "Bloco de notas";
const WINDOW_APP = "Explorador de arquivos";
/** The Explorer names its window after the folder it shows. */
const WINDOW_TITLE = "Estação de trabalho";

const taskbar = (page: Page) => page.getByRole("navigation", { name: "Barra de tarefas" });
const taskbarItem = (page: Page, title: string) =>
  taskbar(page).getByRole("button", { name: title, exact: true });
const desktopIcon = (page: Page, title: string) =>
  page.getByRole("group", { name: "Ícones da área de trabalho" }).getByRole("button", { name: title });
const appWindow = (page: Page, title: string) =>
  page.getByRole("dialog", { name: title, exact: true });
const titleBar = (window: Locator, title: string) => window.getByRole("heading", { name: title });

async function boxOf(locator: Locator) {
  const box = await locator.boundingBox();
  if (!box) throw new Error("element is not visible");
  return box;
}

async function drag(page: Page, from: { x: number; y: number }, to: { x: number; y: number }) {
  await page.mouse.move(from.x, from.y);
  await page.mouse.down();
  await page.mouse.move(to.x, to.y, { steps: 5 });
  await page.mouse.up();
}

async function dragWindow(page: Page, title: string, to: { x: number; y: number }) {
  const bar = await boxOf(titleBar(appWindow(page, title), title));
  await drag(page, { x: bar.x + 20, y: bar.y + bar.height / 2 }, to);
}

async function usableArea(page: Page) {
  const bar = await boxOf(taskbar(page));
  return { width: bar.width, height: bar.y };
}

async function expectTitleBarInside(page: Page, title: string) {
  const area = await usableArea(page);
  const box = await boxOf(appWindow(page, title));
  expect(box.x).toBeGreaterThanOrEqual(0);
  expect(box.y).toBeGreaterThanOrEqual(0);
  expect(box.x + box.width).toBeLessThanOrEqual(area.width);
  expect(box.y + 36).toBeLessThanOrEqual(area.height);
}

test.beforeEach(async ({ page }) => {
  await page.goto("/");
  await leaveOnDesk(page, "Escritório", TEXT_APP);
  await leaveOnDesk(page, "Escritório", WINDOW_APP);
});

test("opens applications from the desktop, the start menu and the keyboard", async ({ page }) => {
  await desktopIcon(page, TEXT_APP).click();
  await expect(appWindow(page, TEXT_APP)).toBeVisible();

  await page.getByRole("button", { name: "Menu iniciar" }).click();
  await page.getByRole("menuitem", { name: WINDOW_APP }).click();
  await expect(appWindow(page, WINDOW_TITLE)).toBeVisible();
  await expect(page.getByRole("menu")).toBeHidden();

  await desktopIcon(page, WINDOW_APP).press("Enter");
  await expect(appWindow(page, `${WINDOW_TITLE} (2)`)).toBeVisible();
});

test("start menu works with the keyboard and closes outside", async ({ page }) => {
  const start = page.getByRole("button", { name: "Menu iniciar" });
  const field = page.getByRole("searchbox", { name: "O que você quer fazer?" });
  await start.press("Enter");
  await expect(field).toBeFocused();
  await page.keyboard.press("ArrowDown");
  await expect(page.getByRole("menuitem", { name: "Central de casos" })).toBeFocused();
  await page.keyboard.press("End");
  await expect(page.getByRole("menuitem", { name: "Configurações" })).toBeFocused();
  await page.keyboard.press("Home");
  await page.keyboard.press("ArrowUp");
  await expect(field).toBeFocused();
  await page.keyboard.press("Escape");
  await expect(page.getByRole("menu")).toBeHidden();
  await expect(start).toBeFocused();

  await start.click();
  await expect(page.getByRole("menu")).toBeVisible();
  await start.click();
  await expect(page.getByRole("menu")).toBeHidden();

  await start.click();
  await taskbar(page).getByRole("time").click();
  await expect(page.getByRole("menu")).toBeHidden();
});

test("allows several windows only where the application does", async ({ page }) => {
  await desktopIcon(page, "Central de casos").dblclick();
  await desktopIcon(page, "Central de casos").dblclick();
  await expect(page.getByRole("dialog")).toHaveCount(1);
  // By the keyboard, since a window may cover the icon.
  await desktopIcon(page, WINDOW_APP).press("Enter");
  await desktopIcon(page, WINDOW_APP).press("Enter");
  await expect(page.getByRole("dialog")).toHaveCount(3);
});

test("clicking a window brings it to the front", async ({ page }) => {
  await desktopIcon(page, TEXT_APP).dblclick();
  await desktopIcon(page, WINDOW_APP).dblclick();
  const back = appWindow(page, TEXT_APP);
  await expect(taskbarItem(page, WINDOW_TITLE)).toHaveAttribute("aria-current", "true");

  const box = await boxOf(back);
  await page.mouse.click(box.x + 200, box.y + 12);

  await expect(taskbarItem(page, TEXT_APP)).toHaveAttribute("aria-current", "true");
  const front = await boxOf(appWindow(page, WINDOW_TITLE));
  const isOnTop = await back.evaluate(
    (element, point) => element.contains(document.elementFromPoint(point.x, point.y)),
    { x: front.x + 60, y: front.y + 60 },
  );
  expect(isOnTop).toBe(true);
});

test("the title bar never leaves the usable area", async ({ page }) => {
  await desktopIcon(page, TEXT_APP).dblclick();
  const viewport = page.viewportSize();
  if (!viewport) throw new Error("missing viewport");
  for (const target of [
    { x: 0, y: 0 },
    { x: viewport.width - 1, y: 0 },
    { x: 0, y: viewport.height - 1 },
    { x: viewport.width - 1, y: viewport.height - 1 },
  ]) {
    await dragWindow(page, TEXT_APP, target);
    await expectTitleBarInside(page, TEXT_APP);
  }

  await page.setViewportSize({ width: 900, height: 560 });
  await expect.poll(async () => (await usableArea(page)).width).toBe(900);
  await expectTitleBarInside(page, TEXT_APP);
});

test("the taskbar stays above windows", async ({ page }) => {
  await desktopIcon(page, TEXT_APP).dblclick();
  const area = await usableArea(page);
  await dragWindow(page, TEXT_APP, { x: 400, y: area.height + 20 });
  const box = await boxOf(appWindow(page, TEXT_APP));
  expect(box.y + box.height).toBeGreaterThan(area.height);
  const covers = await taskbar(page).evaluate(
    (bar, point) => bar.contains(document.elementFromPoint(point.x, point.y)),
    { x: box.x + box.width / 2, y: area.height + 10 },
  );
  expect(covers).toBe(true);
});

test("resizes from edges and stops at the minimum size", async ({ page }) => {
  await desktopIcon(page, TEXT_APP).dblclick();
  const window = appWindow(page, TEXT_APP);
  const before = await boxOf(window);

  const corner = { x: before.x + before.width - 2, y: before.y + before.height - 2 };
  await drag(page, corner, { x: corner.x + 60, y: corner.y + 40 });
  expect(await boxOf(window)).toEqual({
    ...before,
    width: before.width + 60,
    height: before.height + 40,
  });

  await drag(page, { x: before.x + 1, y: before.y + 150 }, { x: 1200, y: before.y + 150 });
  const smallest = await boxOf(window);
  expect(smallest.width).toBe(480);
  expect(smallest.x + smallest.width).toBe(before.x + before.width + 60);
});

test("maximizes to the taskbar and restores the exact bounds", async ({ page }) => {
  await desktopIcon(page, TEXT_APP).dblclick();
  await dragWindow(page, TEXT_APP, { x: 333, y: 111 });
  const window = appWindow(page, TEXT_APP);
  const before = await boxOf(window);
  const area = await usableArea(page);
  const full = { x: 0, y: 0, ...area };

  await window.getByRole("button", { name: "Maximizar" }).click();
  expect(await boxOf(window)).toEqual(full);

  await window.getByRole("button", { name: "Minimizar" }).click();
  await expect(window).toBeHidden();
  await taskbarItem(page, TEXT_APP).click();
  expect(await boxOf(window)).toEqual(full);

  await window.getByRole("button", { name: "Restaurar" }).click();
  expect(await boxOf(window)).toEqual(before);

  await titleBar(window, TEXT_APP).dblclick();
  expect(await boxOf(window)).toEqual(full);
  await titleBar(window, TEXT_APP).dblclick();
  expect(await boxOf(window)).toEqual(before);
});

test("two windows share the screen, by dragging or by the button", async ({ page }) => {
  await desktopIcon(page, TEXT_APP).dblclick();
  await desktopIcon(page, WINDOW_APP).dblclick();
  const text = appWindow(page, TEXT_APP);
  const files = appWindow(page, WINDOW_TITLE);
  const before = await boxOf(text);
  const area = await usableArea(page);

  const bar = await boxOf(titleBar(text, TEXT_APP));
  await page.mouse.move(bar.x + 20, bar.y + 10);
  await page.mouse.down();
  await page.mouse.move(1, 300, { steps: 5 });
  await expect(page.getByTestId("snap-preview")).toBeVisible();
  await page.mouse.up();
  await expect(page.getByTestId("snap-preview")).toHaveCount(0);
  expect(await boxOf(text)).toEqual({ x: 0, y: 0, width: area.width / 2, height: area.height });

  await files.getByRole("button", { name: "Dividir a tela" }).click();
  await page.getByRole("menuitem", { name: "Metade direita" }).click();
  expect(await boxOf(files)).toEqual({
    x: area.width / 2,
    y: 0,
    width: area.width / 2,
    height: area.height,
  });

  // The line between them moves both.
  await drag(page, { x: area.width / 2 - 1, y: 300 }, { x: area.width / 2 - 41, y: 300 });
  expect((await boxOf(text)).width).toBe(area.width / 2 - 40);
  expect((await boxOf(files)).x).toBe(area.width / 2 - 40);
  await page.reload();
  expect((await boxOf(files)).x).toBe(area.width / 2 - 40);

  // Dragging it away brings back the size it had.
  await dragWindow(page, TEXT_APP, { x: 500, y: 200 });
  const loose = await boxOf(text);
  expect(loose.width).toBe(before.width);
  expect(loose.height).toBe(before.height);
});

test("animations never hold the player back, and leave nothing behind", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await desktopIcon(page, TEXT_APP).dblclick();
  const window = appWindow(page, TEXT_APP);
  const full = await usableArea(page);
  const place = await window.evaluate((element) => {
    const { left, top } = (element as HTMLElement).style;
    return { left, top };
  });

  // Dragging has no transition: the window is under the pointer at once.
  const bar = await boxOf(titleBar(window, TEXT_APP));
  await page.mouse.move(bar.x + 20, bar.y + 10);
  await page.mouse.down();
  await page.mouse.move(bar.x + 120, bar.y + 60, { steps: 3 });
  const dragged = await boxOf(window);
  await page.mouse.up();
  expect(Math.round(dragged.x)).toBe(Number.parseInt(place.left) + 100);

  await window.getByRole("button", { name: "Maximizar" }).click();
  await expect.poll(() => boxOf(window)).toEqual({ x: 0, y: 0, ...full });
  await window.getByRole("button", { name: "Minimizar" }).click();
  await expect(window).toBeHidden();
  await taskbarItem(page, TEXT_APP).click();
  await window.getByRole("button", { name: "Fechar" }).click();
  // What is left of it is only a picture, which is not a window and cannot be clicked.
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await desktopIcon(page, TEXT_APP).dblclick();
  await expect(page.getByRole("dialog")).toHaveCount(1);
  await expect(page.locator(".leaving")).toHaveCount(0);
});

test("clicking the active taskbar item minimizes it", async ({ page }) => {
  await desktopIcon(page, TEXT_APP).dblclick();
  await desktopIcon(page, WINDOW_APP).dblclick();

  await taskbarItem(page, TEXT_APP).click();
  await expect(taskbarItem(page, TEXT_APP)).toHaveAttribute("aria-current", "true");
  await taskbarItem(page, TEXT_APP).click();
  await expect(appWindow(page, TEXT_APP)).toBeHidden();
  await expect(taskbarItem(page, WINDOW_TITLE)).toHaveAttribute("aria-current", "true");

  await appWindow(page, WINDOW_TITLE).getByRole("button", { name: "Fechar" }).click();
  await expect(taskbarItem(page, WINDOW_TITLE)).toBeHidden();
});

test("windows, positions and unsaved text survive a reload", async ({ page }) => {
  await desktopIcon(page, WINDOW_APP).dblclick();
  await appWindow(page, WINDOW_TITLE).getByRole("button", { name: "Maximizar" }).click();
  await appWindow(page, WINDOW_TITLE).getByRole("button", { name: "Minimizar" }).click();
  await desktopIcon(page, TEXT_APP).dblclick();
  await dragWindow(page, TEXT_APP, { x: 300, y: 200 });
  const before = await boxOf(appWindow(page, TEXT_APP));
  const text = page.getByRole("textbox", { name: "Texto" });
  await text.fill("Anotação não salva\nlinha 2");

  await page.reload();

  await expect(text).toHaveValue("Anotação não salva\nlinha 2");
  expect(await boxOf(page.getByRole("dialog").filter({ has: text }))).toEqual(before);
  await expect(appWindow(page, WINDOW_TITLE)).toBeHidden();
  await taskbarItem(page, WINDOW_TITLE).click();
  await expect(
    appWindow(page, WINDOW_TITLE).getByRole("button", { name: "Restaurar" }),
  ).toBeVisible();
});

test("the right mouse button opens the system menu", async ({ page }) => {
  await desktopIcon(page, TEXT_APP).click({ button: "right" });
  await page.getByRole("menuitem", { name: "Abrir" }).click();
  const window = appWindow(page, TEXT_APP);
  await expect(window).toBeVisible();

  await titleBar(window, TEXT_APP).click({ button: "right" });
  await page.getByRole("menuitem", { name: "Maximizar" }).click();
  expect(await boxOf(window)).toEqual({ x: 0, y: 0, ...(await usableArea(page)) });

  await taskbarItem(page, TEXT_APP).click({ button: "right" });
  await page.getByRole("menuitem", { name: "Minimizar", exact: true }).click();
  await expect(window).toBeHidden();

  await page.mouse.click(700, 500, { button: "right" });
  await expect(page.getByRole("menuitem", { name: "Minimizar todas as janelas" })).toBeDisabled();
  await page.keyboard.press("Escape");

  await taskbarItem(page, TEXT_APP).click({ button: "right" });
  await page.getByRole("menuitem", { name: "Fechar" }).click();
  await expect(page.getByRole("dialog")).toHaveCount(0);
});

test("the context menu stays on screen at the corner", async ({ page }) => {
  const area = await usableArea(page);
  await page.mouse.click(area.width - 2, area.height - 2, { button: "right" });
  const menu = await boxOf(page.getByRole("menu"));
  expect(menu.x + menu.width).toBeLessThanOrEqual(area.width);
  expect(menu.y + menu.height).toBeLessThanOrEqual(area.height);
});

test("notifications appear, can be dismissed and leave on their own", async ({ page }) => {
  await page.clock.install();
  await page.reload();
  const setFailure = (isFailing: boolean) =>
    page.evaluate((fails) => {
      Storage.prototype.setItem = () => {
        if (fails) throw new DOMException("full", "QuotaExceededError");
      };
    }, isFailing);
  const toasts = page.getByRole("status").getByRole("listitem");

  await setFailure(true);
  await desktopIcon(page, WINDOW_APP).dblclick();
  await expect(toasts).toHaveCount(1);
  await toasts.getByRole("button", { name: "Dispensar notificação" }).click();
  await expect(toasts).toHaveCount(0);

  await setFailure(false);
  await desktopIcon(page, WINDOW_APP).dblclick();
  await page.clock.runFor(1000);
  await setFailure(true);
  await desktopIcon(page, WINDOW_APP).dblclick();
  await expect(toasts).toHaveCount(1);
  await page.mouse.move(5, 5);
  await page.clock.runFor(10_000);
  await expect(toasts).toHaveCount(0);
});

test("the clock shows and updates the time", async ({ page }) => {
  await page.clock.install({ time: new Date(2026, 11, 28, 9, 59, 30) });
  await page.reload();
  const clock = taskbar(page).getByRole("time");
  await expect(clock).toContainText("09:59");
  await expect(clock).toContainText("28/12/2026");
  await page.clock.runFor(31_000);
  await expect(clock).toContainText("10:00");
});

test("warns when the session cannot be saved", async ({ page }) => {
  await page.evaluate(() => {
    Storage.prototype.setItem = () => {
      throw new DOMException("full", "QuotaExceededError");
    };
  });
  await desktopIcon(page, TEXT_APP).dblclick();
  await expect(page.getByRole("status")).toContainText("Não foi possível salvar");
});

test("editable text keeps the browser menu, with copy and paste", async ({ page }) => {
  await desktopIcon(page, TEXT_APP).dblclick();
  const wasPrevented = (locator: Locator) =>
    locator.evaluate(
      (element) =>
        !element.dispatchEvent(new MouseEvent("contextmenu", { bubbles: true, cancelable: true })),
    );
  expect(await wasPrevented(page.getByRole("textbox", { name: "Texto" }))).toBe(false);
  expect(await wasPrevented(taskbar(page))).toBe(true);
});
