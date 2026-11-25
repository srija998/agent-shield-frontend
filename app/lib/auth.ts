// API-token sign-in. DevOps creates a token on the backend (scripts/create_api_token.py)
// and gives it to the user, who pastes it on /login. The token is kept in this browser's
// localStorage and sent to the backend as `Authorization: Bearer <token>` on every call
// (see req() in api.ts). The backend is what actually enforces it.
import { getRuntimeConfig } from "./runtime-config";

const STORAGE_KEY = "agentshield.apiToken";

export function getToken(): string | null {
  try {
    return window.localStorage.getItem(STORAGE_KEY);
  } catch {
    return null; // storage blocked (private mode, etc.)
  }
}

export function setToken(token: string): void {
  try {
    window.localStorage.setItem(STORAGE_KEY, token);
  } catch {
    /* ignore: the user will just be asked again next load */
  }
}

export function clearToken(): void {
  try {
    window.localStorage.removeItem(STORAGE_KEY);
  } catch {
    /* ignore */
  }
}

export type AuthStatus =
  | {
      state: "ok";
      name: string;
      authEnabled: boolean;
      // Who the token is: an admin (every tenant and environment, can manage tokens) or a
      // tenant's token limited to `environments`.
      isAdmin?: boolean;
      tenantName?: string | null;
      environments?: string[];
    }
  | { state: "unauthorized" }
  | { state: "unreachable"; message: string };

/** Ask the backend whether `token` (or no token) is accepted. */
export async function checkToken(token: string | null): Promise<AuthStatus> {
  let res: Response;
  try {
    res = await fetch(`${getRuntimeConfig().apiUrl}/auth/me`, {
      headers: token ? { authorization: `Bearer ${token}` } : {},
    });
  } catch (e) {
    return { state: "unreachable", message: e instanceof Error ? e.message : String(e) };
  }
  if (res.status === 401) return { state: "unauthorized" };
  if (!res.ok) return { state: "unreachable", message: `${res.status}: ${res.statusText}` };
  const body = (await res.json()) as {
    name: string;
    auth_enabled: boolean;
    is_admin?: boolean;
    tenant_name?: string | null;
    environments?: string[];
  };
  return {
    state: "ok",
    name: body.name,
    authEnabled: body.auth_enabled,
    isAdmin: body.is_admin,
    tenantName: body.tenant_name,
    environments: body.environments,
  };
}

/** Only same-site paths are allowed as the post-sign-in destination. */
export function safeNextPath(next: string | null | undefined): string {
  if (!next || !next.startsWith("/") || next.startsWith("//") || next.startsWith("/\\")) return "/";
  if (next.startsWith("/login")) return "/";
  return next;
}

/** Send the user to /login, remembering where they were. */
export function redirectToLogin(): void {
  const here = window.location.pathname + window.location.search;
  if (window.location.pathname === "/login") return;
  window.location.assign(`/login?next=${encodeURIComponent(here)}`);
}
