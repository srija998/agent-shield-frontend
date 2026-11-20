import { afterEach, describe, expect, it, vi } from "vitest";

import { getInventory } from "./api";
import { checkToken, clearToken, getToken, safeNextPath, setToken } from "./auth";

function setApiUrl(apiUrl: string) {
  window.__AGENTSHIELD_CONFIG__ = { apiUrl, defaultAgentUrl: "", defaultAgentName: "" };
}

function mockFetch(status: number, body: unknown) {
  const fetchMock = vi.fn().mockResolvedValue(
    new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json" } }),
  );
  vi.stubGlobal("fetch", fetchMock);
  return fetchMock;
}

afterEach(() => clearToken());

describe("token storage", () => {
  it("stores, reads and clears the token", () => {
    expect(getToken()).toBeNull();
    setToken("ash_abc");
    expect(getToken()).toBe("ash_abc");
    clearToken();
    expect(getToken()).toBeNull();
  });
});

describe("checkToken", () => {
  it("sends the token as a Bearer header and reports the name", async () => {
    setApiUrl("https://api.example.com");
    const fetchMock = mockFetch(200, { name: "alice", auth_enabled: true });

    await expect(checkToken("ash_abc")).resolves.toEqual({ state: "ok", name: "alice", authEnabled: true });
    expect(fetchMock).toHaveBeenCalledWith("https://api.example.com/auth/me", {
      headers: { authorization: "Bearer ash_abc" },
    });
  });

  it("reports a rejected token", async () => {
    setApiUrl("https://api.example.com");
    mockFetch(401, { detail: "Missing or invalid API token" });
    await expect(checkToken("bad")).resolves.toEqual({ state: "unauthorized" });
  });

  it("reports an unreachable backend", async () => {
    setApiUrl("https://api.example.com");
    vi.stubGlobal("fetch", vi.fn().mockRejectedValue(new TypeError("Failed to fetch")));
    await expect(checkToken("x")).resolves.toEqual({ state: "unreachable", message: "Failed to fetch" });
  });
});

describe("API calls", () => {
  it("attach the stored token", async () => {
    setApiUrl("https://api.example.com");
    setToken("ash_abc");
    const fetchMock = mockFetch(200, { customers: [] });

    await getInventory();
    expect(fetchMock).toHaveBeenCalledWith(
      "https://api.example.com/inventory",
      expect.objectContaining({
        headers: { "content-type": "application/json", authorization: "Bearer ash_abc" },
      }),
    );
  });

  it("forget the token and go to /login on 401", async () => {
    setApiUrl("https://api.example.com");
    setToken("revoked");
    mockFetch(401, { detail: "Missing or invalid API token" });
    const assign = vi.fn();
    vi.spyOn(window, "location", "get").mockReturnValue({
      ...window.location,
      pathname: "/dashboard",
      search: "?modality=voice",
      assign,
    });

    await expect(getInventory()).rejects.toThrow("401");
    expect(getToken()).toBeNull();
    expect(assign).toHaveBeenCalledWith("/login?next=%2Fdashboard%3Fmodality%3Dvoice");
  });
});

describe("safeNextPath", () => {
  it.each([
    [null, "/"],
    ["/dashboard?x=1", "/dashboard?x=1"],
    ["https://evil.example", "/"],
    ["//evil.example", "/"],
    ["/\\evil.example", "/"],
    ["/login", "/"],
  ])("%s -> %s", (input, expected) => {
    expect(safeNextPath(input)).toBe(expected);
  });
});
