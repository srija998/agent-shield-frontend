// Which environment of the agent under test (dev / qa / uat ...) the user is working in.
// Picked with the switcher at the top right (components/EnvSwitcher.tsx), kept in this
// browser's localStorage, and sent to the backend as the X-AgentShield-Env header on every
// call (see req() in api.ts). The backend keeps each environment's connection, knowledge,
// test cases, flows, call source and runs apart; with no choice stored, no header is sent
// and the backend uses its default environment.

import { getToken } from "./auth";
import { getRuntimeConfig } from "./runtime-config";

export const ENV_HEADER = "X-AgentShield-Env";
const STORAGE_KEY = "agentshield.environment";
// Admins only: which tenant to work in (sent as X-AgentShield-Tenant; none = every tenant).
// A tenant's own token always works in its tenant, whatever is stored here.
export const TENANT_HEADER = "X-AgentShield-Tenant";
const TENANT_KEY = "agentshield.tenant";

// Shown before the backend's own list (GET /environments) has loaded.
export const FALLBACK_ENVIRONMENTS = ["dev", "qa", "uat"];

export function getEnvironment(): string | null {
  try {
    return window.localStorage.getItem(STORAGE_KEY);
  } catch {
    return null; // storage blocked (private mode, etc.): the backend default applies
  }
}

/** Remember the choice and reload, so nothing loaded for the old environment lingers. */
export function switchEnvironment(env: string): void {
  try {
    window.localStorage.setItem(STORAGE_KEY, env);
  } catch {
    /* ignore: the header just won't be sent */
  }
  window.location.reload();
}

export function getTenant(): string | null {
  try {
    return window.localStorage.getItem(TENANT_KEY);
  } catch {
    return null;
  }
}

/** Admins: work in one tenant (its id), or in every tenant (null). Reloads like an
 *  environment switch. */
export function switchTenant(tenantId: string | null): void {
  try {
    if (tenantId) window.localStorage.setItem(TENANT_KEY, tenantId);
    else window.localStorage.removeItem(TENANT_KEY);
  } catch {
    /* ignore */
  }
  window.location.reload();
}

/** "qa" -> "QA", "dev" -> "Dev". */
export function environmentLabel(env: string | null | undefined): string {
  if (!env) return "";
  return env.length <= 3 && env !== "dev" ? env.toUpperCase() : env[0].toUpperCase() + env.slice(1);
}

// Badge colours: dev is safe (green), qa amber, uat and anything else red.
export function environmentTone(env: string | null | undefined): string {
  if (env === "dev") return "border-[#34D399]/40 bg-[#34D399]/10 text-[#34D399]";
  if (env === "qa") return "border-[#FBBF24]/40 bg-[#FBBF24]/10 text-[#FBBF24]";
  return "border-[#F87171]/40 bg-[#F87171]/10 text-[#F87171]";
}

/** The backend's environments and default (GET /environments); null if unreachable. */
export async function fetchEnvironments(): Promise<{ environments: string[]; default: string } | null> {
  const { apiUrl } = getRuntimeConfig();
  if (!apiUrl) return null;
  const token = getToken();
  try {
    const res = await fetch(`${apiUrl}/environments`, {
      headers: token ? { authorization: `Bearer ${token}` } : {},
    });
    return res.ok ? await res.json() : null;
  } catch {
    return null;
  }
}
