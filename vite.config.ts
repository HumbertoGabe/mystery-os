import tailwindcss from "@tailwindcss/vite";
import react from "@vitejs/plugin-react";
import { fileURLToPath } from "node:url";
import { defineConfig } from "vitest/config";
import { caseFolder } from "./tools/case-folder.ts";

// The tests point to an empty folder, away from the cases of the player.
const casesPath =
  process.env.MYSTERY_CASES_FOLDER ?? fileURLToPath(new URL("casos", import.meta.url));

// Browser saves belong to one exact address, port included (blueprint 9.4).
// Changing a host or port here makes the game open with an empty workstation.
export default defineConfig({
  plugins: [react(), tailwindcss(), caseFolder(casesPath)],
  server: { host: "localhost", port: 5190, strictPort: true },
  preview: { host: "localhost", port: 4190, strictPort: true },
  test: { include: ["src/**/*.test.ts", "tools/**/*.test.ts"] },
});
