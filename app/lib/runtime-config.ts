// Runtime configuration — read from environment variables when the server STARTS, not
// baked in at build time, so the same image runs in every environment (Kubernetes,
// Docker, local).
//
//   API_URL             — the AgentShield backend, as the BROWSER reaches it (required)
//   DEFAULT_AGENT_URL   — optional: prefill the Connect form's endpoint field
//   DEFAULT_AGENT_NAME  — optional: prefill the Connect form's agent-name field
//
// The root layout (app/layout.tsx) reads these on the server and hands them to the browser
// as window.__AGENTSHIELD_CONFIG__. `npm run dev` gets local values from .env.development.

export type RuntimeConfig = {
  apiUrl: string;
  defaultAgentUrl: string;
  defaultAgentName: string;
};

declare global {
  interface Window {
    __AGENTSHIELD_CONFIG__?: RuntimeConfig;
  }
}

/** Server side only: build the config from process.env. */
export function readServerConfig(): RuntimeConfig {
  return {
    apiUrl: (process.env.API_URL ?? "").replace(/\/+$/, ""),
    defaultAgentUrl: process.env.DEFAULT_AGENT_URL ?? "",
    defaultAgentName: process.env.DEFAULT_AGENT_NAME ?? "",
  };
}

/** The config, on the server (from env) or in the browser (as injected by the layout). */
export function getRuntimeConfig(): RuntimeConfig {
  if (typeof window === "undefined") return readServerConfig();
  return (
    window.__AGENTSHIELD_CONFIG__ ?? { apiUrl: "", defaultAgentUrl: "", defaultAgentName: "" }
  );
}

/** The <script> body that publishes the config to the browser. `<` is escaped so a value
 *  can never close the script tag. */
export function runtimeConfigScript(config: RuntimeConfig): string {
  return `window.__AGENTSHIELD_CONFIG__=${JSON.stringify(config).replace(/</g, "\\u003c")};`;
}
