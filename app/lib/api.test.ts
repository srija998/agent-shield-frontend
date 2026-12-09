import { describe, expect, it, vi } from "vitest";

import { apiBase, getInventory, probeAgent, runFlowScenarios } from "./api";

function setApiUrl(apiUrl: string) {
  window.__AGENTSHIELD_CONFIG__ = { apiUrl, defaultAgentUrl: "", defaultAgentName: "" };
}

function mockFetch(status: number, body: unknown) {
  const fetchMock = vi.fn().mockResolvedValue(
    new Response(JSON.stringify(body), {
      status,
      statusText: status === 200 ? "OK" : "Error",
      headers: { "content-type": "application/json" },
    }),
  );
  vi.stubGlobal("fetch", fetchMock);
  return fetchMock;
}

describe("apiBase", () => {
  it("uses the runtime API_URL", () => {
    setApiUrl("https://api.example.com");
    expect(apiBase()).toBe("https://api.example.com");
  });

  it("fails loudly instead of guessing a URL when API_URL isn't set", () => {
    expect(() => apiBase()).toThrow(/API_URL is not set/);
  });
});

describe("requests", () => {
  it("calls the configured backend and returns the JSON body", async () => {
    setApiUrl("https://api.example.com");
    const fetchMock = mockFetch(200, { customers: [] });

    await expect(getInventory()).resolves.toEqual({ customers: [] });
    expect(fetchMock).toHaveBeenCalledWith(
      "https://api.example.com/inventory",
      expect.objectContaining({ headers: { "content-type": "application/json" } }),
    );
  });

  it("sends the chosen environment and tenant as headers", async () => {
    setApiUrl("https://api.example.com");
    window.localStorage.setItem("agentshield.environment", "qa");
    window.localStorage.setItem("agentshield.tenant", "3");
    const fetchMock = mockFetch(200, { customers: [] });

    await getInventory();
    expect(fetchMock.mock.calls[0][1].headers).toMatchObject({
      "X-AgentShield-Env": "qa",
      "X-AgentShield-Tenant": "3",
    });
    window.localStorage.removeItem("agentshield.environment");
    window.localStorage.removeItem("agentshield.tenant");
  });

  it("sends the method it was given", async () => {
    setApiUrl("https://api.example.com");
    const fetchMock = mockFetch(200, { ok: true, reply: "hi" });

    await probeAgent(7);
    expect(fetchMock).toHaveBeenCalledWith(
      "https://api.example.com/agents/7/probe",
      expect.objectContaining({ method: "POST" }),
    );
  });

  it("surfaces the backend's error detail with the status code", async () => {
    setApiUrl("https://api.example.com");
    mockFetch(503, { detail: "Temporal is not reachable" });

    await expect(getInventory()).rejects.toThrow("503: Temporal is not reachable");
  });

  it("stringifies a structured error detail instead of [object Object]", async () => {
    setApiUrl("https://api.example.com");
    mockFetch(422, { detail: { errors: ["bad flow"] } });

    await expect(getInventory()).rejects.toThrow('422: {"errors":["bad flow"]}');
  });
});

describe("runFlowScenarios", () => {
  it("sends the selected scenario ids", async () => {
    setApiUrl("https://api.example.com");
    const fetchMock = mockFetch(200, { run_id: 9, group_id: 1, flow_id: 3, scenarios: [], skipped: [] });

    await runFlowScenarios(3, ["a", "b"]);
    expect(fetchMock).toHaveBeenCalledWith(
      "https://api.example.com/flows/3/scenarios/run-batch",
      expect.objectContaining({ method: "POST", body: JSON.stringify({ scenario_ids: ["a", "b"] }) }),
    );
  });

  it("asks the server to prepare missing scripts, with the test data", async () => {
    setApiUrl("https://api.example.com");
    const fetchMock = mockFetch(200, { run_id: 9, group_id: 1, flow_id: 3, scenarios: [], skipped: [], prepared: [] });

    await runFlowScenarios(3, ["a"], { prepare: true, testData: { "user.first_name": "Daniel" } });
    expect(fetchMock).toHaveBeenCalledWith(
      "https://api.example.com/flows/3/scenarios/run-batch",
      expect.objectContaining({
        body: JSON.stringify({ scenario_ids: ["a"], prepare: true, test_data: { "user.first_name": "Daniel" } }),
      }),
    );
  });

  it("sends no ids to run every saved scenario", async () => {
    setApiUrl("https://api.example.com");
    const fetchMock = mockFetch(200, { run_id: 9, group_id: 1, flow_id: 3, scenarios: [], skipped: [] });

    await runFlowScenarios(3);
    expect(fetchMock).toHaveBeenCalledWith(
      "https://api.example.com/flows/3/scenarios/run-batch",
      expect.objectContaining({ method: "POST", body: "{}" }),
    );
  });
});
