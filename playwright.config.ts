import { defineConfig, devices } from "@playwright/test";

// Use the installed stable Chrome only when explicitly requested. Normal runs
// continue to use Playwright's managed Chromium channel.
const browserLaunchOptions = process.env.PLAYWRIGHT_CHROME_EXECUTABLE_PATH
  ? { executablePath: process.env.PLAYWRIGHT_CHROME_EXECUTABLE_PATH }
  : process.env.PLAYWRIGHT_USE_SYSTEM_CHROME === "1"
    ? { channel: "chrome" as const }
    : {};
const e2ePort = process.env.PLAYWRIGHT_PORT ?? "3100";
const baseURL = `http://127.0.0.1:${e2ePort}`;

export default defineConfig({
  testDir: "./tests/e2e",
  outputDir: process.env.PLAYWRIGHT_OUTPUT_DIR ?? "test-results",
  workers: 1,
  timeout: 30_000,
  globalTimeout: 600_000,
  expect: { timeout: 5_000 },
  forbidOnly: Boolean(process.env.CI),
  retries: process.env.CI ? 2 : 0,
  reporter: "list",
  use: {
    baseURL,
    trace: "retain-on-failure",
    launchOptions: { ...browserLaunchOptions, timeout: 60_000 },
  },
  projects: [
    { name: "local-auth-setup", testMatch: /auth\.setup\.ts/ },
    {
      name: "desktop-chromium",
      dependencies: ["local-auth-setup"],
      use: { ...devices["Desktop Chrome"], storageState: ".local/e2e-auth-state.json" },
    },
    { name: "mobile-chromium", testMatch: ["branch-selection.spec.ts", "mission13-customer-experience.spec.ts", "mission08-staff.spec.ts", "mission09-governance.spec.ts", "mission10-reporting.spec.ts", "mission11-product-information.spec.ts", "mission12-visual-studio.spec.ts"], dependencies: ["local-auth-setup"], use: { ...devices["Pixel 7"], storageState: ".local/e2e-auth-state.json" } },
  ],
  webServer: {
    command: `node scripts/start-e2e-server.mjs --hostname 127.0.0.1 --port ${e2ePort}`,
    url: baseURL,
    // Reuse is opt-in so a verification run can target a separately started,
    // explicitly isolated local server without ever trusting an unknown one.
    reuseExistingServer: process.env.PLAYWRIGHT_REUSE_SERVER === "1",
    timeout: 45_000,
  },
});
