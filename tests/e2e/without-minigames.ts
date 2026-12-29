import type { Page } from "@playwright/test";

/** For tests about something else. Call with the page open. */
export async function turnOffMiniGames(page: Page): Promise<void> {
  await page.getByRole("button", { name: "Menu iniciar" }).click();
  await page.getByRole("menuitem", { name: "Configurações", exact: true }).click();
  const settings = page.getByRole("dialog", { name: "Configurações", exact: true });
  await settings.getByLabel("Mini jogos ao extrair e decodificar").uncheck();
  await settings.getByRole("button", { name: "Fechar" }).click();
}
