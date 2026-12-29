import { defineConfig, devices } from "@playwright/test";

// Both servers run on the real fixed ports, so close the game before testing.
// Edge ships with Windows, which avoids a separate browser download.
const browser = { ...devices["Desktop Edge"], channel: "msedge", locale: "pt-BR" };

const devUrl = "http://localhost:5190";
const playUrl = "http://localhost:4190";

// The servers inherit it: a test must never open the cases of the player.
process.env.MYSTERY_CASES_FOLDER = "node_modules/.tmp/casos";

export default defineConfig({
  testDir: "tests/e2e",
  forbidOnly: true,
  timeout: 15_000,
  reporter: "list",
  use: {
    trace: "retain-on-failure",
    screenshot: "only-on-failure",
    // Drawing the moving room is slow in many browsers at once, without a graphics card.
    contextOptions: { reducedMotion: "reduce" },
  },
  projects: [
    // startup.spec.ts uses the project name as the npm script to run.
    { name: "dev", testMatch: "startup.spec.ts", use: { ...browser, baseURL: devUrl } },
    { name: "play", testMatch: "startup.spec.ts", use: { ...browser, baseURL: playUrl } },
    {
      name: "1280x720",
      testIgnore: "startup.spec.ts",
      use: { ...browser, baseURL: playUrl, viewport: { width: 1280, height: 720 } },
    },
    {
      name: "1920x1080",
      testIgnore: "startup.spec.ts",
      use: { ...browser, baseURL: playUrl, viewport: { width: 1920, height: 1080 } },
    },
  ],
  webServer: [
    { command: "npm run dev", url: devUrl, reuseExistingServer: false },
    { command: "npm run play", url: playUrl, reuseExistingServer: false },
  ],
});
