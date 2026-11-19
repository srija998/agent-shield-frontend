import type { Page, Route } from "@playwright/test";

import { MOCK_API_URL } from "../playwright.config";

export const INVENTORY = {
  customers: [
    {
      name: "Customer 1",
      agents: [
        { key: "banking_bot", name: "NorthBank Support", customer_agent_id: 11, agent_id: 3, modality: "chat" },
        { key: "voice_bot", name: "Voice Desk", customer_agent_id: 12, agent_id: 4, modality: "voice" },
      ],
    },
    {
      name: "Customer 2",
      agents: [
        { key: "insurance_bot", name: "SafeGuard Claims", customer_agent_id: 21, agent_id: 6, modality: "chat" },
      ],
    },
  ],
};

/** Answer the frontend's backend calls without a backend: /inventory gets the fixture,
 *  anything else an empty 200 (enough for pages to render). Returns the paths requested. */
export async function mockBackend(page: Page, inventory: object = INVENTORY): Promise<string[]> {
  const requested: string[] = [];
  await page.route(`${MOCK_API_URL}/**`, async (route: Route) => {
    const { pathname } = new URL(route.request().url());
    requested.push(`${route.request().method()} ${pathname}`);
    const body = pathname === "/inventory" ? inventory : {};
    await route.fulfill({
      status: 200,
      contentType: "application/json",
      headers: { "access-control-allow-origin": "*" },
      body: JSON.stringify(body),
    });
  });
  return requested;
}

/** Make the backend unreachable. */
export async function backendDown(page: Page): Promise<void> {
  await page.route(`${MOCK_API_URL}/**`, (route) => route.abort("connectionrefused"));
}
