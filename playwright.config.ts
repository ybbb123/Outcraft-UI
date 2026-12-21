import { defineConfig, devices } from "@playwright/test";

const port = Number(process.env.PORT ?? 4280);
export default defineConfig({
  testDir: "e2e",
  timeout: 30_000,
  fullyParallel: true,
  reporter: [["list"]],
  use: { baseURL: `http://localhost:${port}`, trace: "retain-on-failure" },
  projects: [{ name: "chromium", use: { ...devices["Desktop Chrome"] } }],
  webServer: {
    command: process.env.CI ? `npx serve dist -l ${port}` : `npm run dev -w @outcraft/web -- -p ${port}`,
    port,
    reuseExistingServer: true,
    timeout: 120_000,
  },
});
