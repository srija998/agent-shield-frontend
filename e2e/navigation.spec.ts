import { expect, test } from "@playwright/test";

import { MOCK_API_URL } from "../playwright.config";
import { backendDown, mockBackend } from "./fixtures";

// These run against the self-started frontend with a mocked backend (see
// playwright.config.ts). Skipped when testing an external frontend via PLAYWRIGHT_BASE_URL,
// since that one points at a real backend the mocks can't intercept.
test.skip(!!process.env.PLAYWRIGHT_BASE_URL, "mocked specs need the self-started frontend");

test("the browser gets the backend URL from runtime config, not the build", async ({ page }) => {
  await page.goto("/");
  const config = await page.evaluate(() => window.__AGENTSHIELD_CONFIG__);
  expect(config?.apiUrl).toBe(MOCK_API_URL);
});

test("landing → chat → existing agent → run sends the selection to the dashboard", async ({ page }) => {
  const requested = await mockBackend(page);

  await page.goto("/");
  await page.getByRole("link", { name: /Start Testing/ }).first().click();
  await expect(page).toHaveURL(/\/test$/);

  await page.getByRole("link", { name: /Test Chat Agent/ }).click();
  await expect(page).toHaveURL(/\/start\?modality=chat/);

  await page.getByRole("link", { name: /Choose an existing agent/ }).click();
  await expect(page).toHaveURL(/\/existing-agent\?modality=chat/);

  // Only chat agents are listed.
  await expect(page.getByText("NorthBank Support")).toBeVisible();
  await expect(page.getByText("SafeGuard Claims")).toBeVisible();
  await expect(page.getByText("Voice Desk")).toHaveCount(0);
  expect(requested).toContain("GET /inventory");

  await page.getByText("NorthBank Support").click();
  await page.getByRole("button", { name: /Run Selected Agents/ }).click();

  await expect(page).toHaveURL(/\/dashboard\?/);
  const url = new URL(page.url());
  expect(url.searchParams.get("ca")).toBe("11");
  expect(url.searchParams.get("modality")).toBe("chat");
});

test("voice agents are listed on the voice path", async ({ page }) => {
  await mockBackend(page);
  await page.goto("/existing-agent?modality=voice");

  await expect(page.getByText("Voice Desk")).toBeVisible();
  await expect(page.getByText("NorthBank Support")).toHaveCount(0);
});

test("an unreachable backend shows an error instead of an empty list", async ({ page }) => {
  await backendDown(page);
  await page.goto("/existing-agent?modality=chat");

  await expect(page.getByText(/Failed to fetch|NetworkError|Load failed/i)).toBeVisible();
});

test("the Connect form is prefilled only from DEFAULT_AGENT_URL / DEFAULT_AGENT_NAME", async ({ page }) => {
  await mockBackend(page);
  await page.goto("/dashboard?modality=chat");

  await expect(page.getByPlaceholder("https://api.example.com/v1/agent")).toHaveValue(
    "http://agent.e2e.test/chat",
  );
  await expect(page.getByPlaceholder("e.g. Travel Booking Agent")).toHaveValue("E2E Agent");
});
