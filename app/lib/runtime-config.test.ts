import { describe, expect, it, vi } from "vitest";

import { getRuntimeConfig, readServerConfig, runtimeConfigScript } from "./runtime-config";

describe("readServerConfig", () => {
  it("reads every setting from the environment", () => {
    vi.stubEnv("API_URL", "https://api.example.com");
    vi.stubEnv("DEFAULT_AGENT_URL", "http://bot:8003/chat");
    vi.stubEnv("DEFAULT_AGENT_NAME", "NorthBank Support");

    expect(readServerConfig()).toEqual({
      apiUrl: "https://api.example.com",
      defaultAgentUrl: "http://bot:8003/chat",
      defaultAgentName: "NorthBank Support",
    });
  });

  it("drops trailing slashes from API_URL so paths join cleanly", () => {
    vi.stubEnv("API_URL", "https://api.example.com//");
    expect(readServerConfig().apiUrl).toBe("https://api.example.com");
  });

  it("is empty — not a hardcoded localhost — when nothing is set", () => {
    vi.stubEnv("API_URL", undefined as unknown as string);
    vi.stubEnv("DEFAULT_AGENT_URL", undefined as unknown as string);
    vi.stubEnv("DEFAULT_AGENT_NAME", undefined as unknown as string);
    expect(readServerConfig()).toEqual({ apiUrl: "", defaultAgentUrl: "", defaultAgentName: "" });
  });
});

describe("getRuntimeConfig in the browser", () => {
  it("returns what the layout injected", () => {
    window.__AGENTSHIELD_CONFIG__ = {
      apiUrl: "https://api.example.com",
      defaultAgentUrl: "",
      defaultAgentName: "",
    };
    expect(getRuntimeConfig().apiUrl).toBe("https://api.example.com");
  });

  it("returns an empty config when nothing was injected", () => {
    expect(getRuntimeConfig()).toEqual({ apiUrl: "", defaultAgentUrl: "", defaultAgentName: "" });
  });
});

describe("runtimeConfigScript", () => {
  it("produces a script that sets window.__AGENTSHIELD_CONFIG__", () => {
    const config = { apiUrl: "https://api.example.com", defaultAgentUrl: "", defaultAgentName: "x" };
    const script = runtimeConfigScript(config);

    new Function(script)();
    expect(window.__AGENTSHIELD_CONFIG__).toEqual(config);
  });

  it("escapes < so a value can never close the <script> tag", () => {
    const script = runtimeConfigScript({
      apiUrl: "",
      defaultAgentUrl: "",
      defaultAgentName: "</script><script>alert(1)</script>",
    });
    expect(script).not.toContain("</script>");

    new Function(script)();
    expect(window.__AGENTSHIELD_CONFIG__?.defaultAgentName).toBe(
      "</script><script>alert(1)</script>",
    );
  });
});
