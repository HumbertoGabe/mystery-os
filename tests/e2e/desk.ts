import type { Page } from "@playwright/test";

/** Takes a tool out of its drawer and leaves it on the desk, as a player would. */
export async function leaveOnDesk(page: Page, drawer: string, title: string): Promise<void> {
  const desk = page.getByRole("group", { name: "Ícones da área de trabalho" });
  await desk.getByRole("button", { name: drawer, exact: true }).click();
  await page.getByRole("button", { name: `Deixar ${title} na mesa` }).click();
  await page.keyboard.press("Escape");
  await desk.getByRole("button", { name: title, exact: true }).waitFor();
}
