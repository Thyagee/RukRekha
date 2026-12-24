import { defineConfig, devices } from "@playwright/test";

const chain = process.env.E2E_CHAIN === "1";
// Uses the Chrome that is already installed when PLAYWRIGHT_CHANNEL=chrome.
const channel = process.env.PLAYWRIGHT_CHANNEL;

/** Two copies of the built site: one with sample data, one with accounts. */
export default defineConfig({
  testDir: "tests/e2e",
  timeout: 60_000,
  expect: { timeout: 10_000 },
  fullyParallel: true,
  workers: 3,
  forbidOnly: Boolean(process.env.CI),
  reporter: process.env.CI ? [["list"], ["html", { open: "never" }]] : "list",
  use: { ...devices["Desktop Chrome"], channel, trace: "retain-on-failure" },
  projects: [
    { name: "sample", testMatch: "sample.spec.ts", use: { baseURL: "http://localhost:3200" } },
    { name: "accounts", testMatch: "accounts.spec.ts", use: { baseURL: "http://localhost:3201" } },
  ],
  webServer: [
    { command: "npx next start -p 3200", url: "http://localhost:3200/api/health", env: { DATA_BACKEND: "sample", SITE_URL: "http://localhost:3200" } },
    {
      command: "node --conditions=react-server --import tsx tests/e2e/seed.ts && npx next start -p 3201",
      url: "http://localhost:3201/api/health",
      env: {
        DATA_BACKEND: "local",
        LOCAL_DATA_DIR: "test-results/data",
        SITE_URL: "http://localhost:3201",
        SESSION_SECRET: "test-only-session-secret-0123456789abcdef",
        SENSOR_SECRET: "test-only-sensor-secret-0123456789abcdef",
        CARDANO_NETWORK: "devnet",
        // A throwaway wallet for the private devnet. Never fund it anywhere else.
        VERIFIER_MNEMONIC: chain ? "test ".repeat(23) + "sauce" : "",
      },
    },
  ],
});
