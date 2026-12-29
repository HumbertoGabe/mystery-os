import { spawnSync } from "node:child_process";
import { expect, test } from "@playwright/test";

test("opens the workstation without browser errors", async ({ page }) => {
  const problems: string[] = [];
  page.on("pageerror", (error) => problems.push(error.message));
  page.on("console", (message) => {
    if (message.type() === "error") problems.push(message.text());
  });

  await page.goto("/");

  await expect(page).toHaveTitle("Mystery OS");
  await expect(page.getByRole("button", { name: "Menu iniciar" })).toBeVisible();
  await expect(page.locator("html")).toHaveAttribute("lang", "pt-BR");
  await expect(page.locator("body")).toHaveCSS("background-color", "rgb(28, 47, 48)");
  await expect
    .poll(() =>
      page.evaluate(() =>
        [...document.fonts].some(
          (font) => font.family.includes("Figtree Variable") && font.status === "loaded",
        ),
      ),
    )
    .toBe(true);
  expect(problems).toEqual([]);
});

// Starting a program takes long while the other tests run.
test.describe.configure({ timeout: 70_000 });

// Playwright already holds both ports here, so a second start must fail.
test("refuses to start on a taken port", ({ baseURL }, testInfo) => {
  const script = testInfo.project.name;
  const port = new URL(baseURL ?? "").port;

  const result = spawnSync(`npm run ${script}`, { shell: true, encoding: "utf8", timeout: 60_000 });

  expect(result.status).toBe(1);
  expect(result.stderr).toContain(`A porta ${port} já está em uso`);
});

// Bypassing Vite's own process lock leaves strictPort as the only protection,
// which is the situation when an unrelated program holds the port.
test("Vite itself never moves to another port", ({ baseURL }, testInfo) => {
  const command = testInfo.project.name === "dev" ? "npx vite --bypass-lock" : "npx vite preview --bypass-lock";
  const port = new URL(baseURL ?? "").port;

  const result = spawnSync(command, { shell: true, encoding: "utf8", timeout: 60_000 });

  expect(result.status).toBe(1);
  expect(result.stderr).toContain(`Port ${port} is already in use`);
});
