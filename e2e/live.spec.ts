import { expect, test } from "@playwright/test";

// Against a REAL backend: run with E2E_LIVE=1, usually together with PLAYWRIGHT_BASE_URL
// pointing at a running frontend (e.g. the Docker one):
//
//   E2E_LIVE=1 PLAYWRIGHT_BASE_URL=http://localhost:3100 npm run test:e2e
//
// Read-only: it lists agents and opens pages, never starts a run (which would cost LLM calls).

test("@live the frontend loads agents from the real backend", async ({ page }) => {
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));

  await page.goto("/existing-agent?modality=chat");

  const rows = page.getByRole("checkbox");
  await expect(rows.first()).toBeVisible({ timeout: 15_000 });
  expect(await rows.count()).toBeGreaterThan(0);
  expect(errors).toEqual([]);
});

test("@live the backend the frontend points at is ready", async ({ page, request }) => {
  await page.goto("/");
  const apiUrl = await page.evaluate(() => window.__AGENTSHIELD_CONFIG__?.apiUrl);
  expect(apiUrl, "API_URL must be set on the frontend").toBeTruthy();

  const ready = await request.get(`${apiUrl}/ready`);
  expect(ready.status()).toBe(200);
  expect((await ready.json()).ok).toBe(true);
});
