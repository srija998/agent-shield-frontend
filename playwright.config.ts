import { defineConfig, devices } from "@playwright/test";

// End-to-end browser tests (`npm run test:e2e`). Everything is env-driven:
//
//   (default)                    starts its own `next dev` on E2E_PORT (3101) with a fake
//                                backend URL; the specs intercept those API calls, so no
//                                backend is needed.
//   PLAYWRIGHT_BASE_URL=<url>    test an already-running frontend instead (e.g. Docker on
//                                http://localhost:3100) — no server is started.
//   E2E_LIVE=1                   also run the specs tagged @live, which talk to the real
//                                backend that frontend points at.
const port = Number(process.env.E2E_PORT ?? 3101);
const externalBaseURL = process.env.PLAYWRIGHT_BASE_URL;

// The backend URL the self-started frontend is given. Nothing listens there: the mocked
// specs intercept every request to it (see e2e/fixtures.ts).
export const MOCK_API_URL = "http://api.e2e.test";

export default defineConfig({
  testDir: "./e2e",
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 2 : 0,
  reporter: process.env.CI ? [["list"], ["html", { open: "never" }]] : "list",
  grepInvert: process.env.E2E_LIVE ? undefined : /@live/,
  use: {
    baseURL: externalBaseURL ?? `http://localhost:${port}`,
    trace: "on-first-retry",
    screenshot: "only-on-failure",
  },
  projects: [{ name: "chromium", use: { ...devices["Desktop Chrome"] } }],
  webServer: externalBaseURL
    ? undefined
    : {
        command: `npx next dev -p ${port}`,
        url: `http://localhost:${port}`,
        reuseExistingServer: !process.env.CI,
        timeout: 120_000,
        env: {
          API_URL: MOCK_API_URL,
          DEFAULT_AGENT_URL: "http://agent.e2e.test/chat",
          DEFAULT_AGENT_NAME: "E2E Agent",
        },
      },
});
