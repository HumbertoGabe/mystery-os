import { defineConfig, devices } from "@playwright/test";

// Both servers run on the real fixed ports, so close the game before testing.
// Edge ships with Windows, which avoids a separate browser download.
const browser = { ...devices["Desktop Edge"], channel: "msedge", locale: "pt-BR" };

export default defineConfig({
  testDir: "tests/e2e",
  forbidOnly: true,
  reporter: "list",
  use: { trace: "retain-on-failure" },
  projects: [
    { name: "dev", use: { ...browser, baseURL: "http://localhost:5190" } },
    { name: "play", use: { ...browser, baseURL: "http://localhost:4190" } },
  ],
  webServer: [
    { command: "npm run dev", url: "http://localhost:5190", reuseExistingServer: false },
    { command: "npm run play", url: "http://localhost:4190", reuseExistingServer: false },
  ],
});
