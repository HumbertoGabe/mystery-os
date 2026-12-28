import tailwindcss from "@tailwindcss/vite";
import react from "@vitejs/plugin-react";
import { defineConfig } from "vitest/config";

// Browser saves belong to one exact address, port included (blueprint 9.4).
// Changing a host or port here makes the game open with an empty workstation.
export default defineConfig({
  plugins: [react(), tailwindcss()],
  server: { host: "localhost", port: 5190, strictPort: true },
  preview: { host: "localhost", port: 4190, strictPort: true },
  test: { include: ["src/**/*.test.ts", "tools/**/*.test.ts"] },
});
