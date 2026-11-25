"use client";

// The pickers at the top right of every page header: which environment of the agent
// under test (dev / qa / uat ...) AgentShield works in — only those the token may use —
// and, for admins, which tenant (or every tenant). Switching reloads the page so nothing
// loaded for the previous choice is kept (lib/environment.ts).
import { useEffect, useState } from "react";
import { Building2, Layers } from "lucide-react";

import HeaderPicker from "./HeaderPicker";
import { listTenants, type Tenant } from "../lib/api";
import { checkToken, getToken } from "../lib/auth";
import {
  FALLBACK_ENVIRONMENTS,
  environmentLabel,
  environmentTone,
  fetchEnvironments,
  getEnvironment,
  getTenant,
  switchEnvironment,
  switchTenant,
} from "../lib/environment";

const DOT: Record<string, string> = { dev: "bg-[#34D399]", qa: "bg-[#FBBF24]" };
const ALL_TENANTS = "";

export default function EnvSwitcher() {
  const [environments, setEnvironments] = useState<string[]>(FALLBACK_ENVIRONMENTS);
  const [current, setCurrent] = useState<string | null>(null);
  // Admins only: the tenants to pick from (null = not an admin, no tenant picker).
  const [tenants, setTenants] = useState<Tenant[] | null>(null);
  const [tenant, setTenant] = useState<string>(ALL_TENANTS);

  useEffect(() => {
    const stored = getEnvironment();
    setCurrent(stored ?? FALLBACK_ENVIRONMENTS[0]);
    setTenant(getTenant() ?? ALL_TENANTS);
    fetchEnvironments().then((r) => {
      // Backend unreachable: keep the fallback list; pages report their own errors.
      if (!r) return;
      setEnvironments(r.environments);
      // A stored choice the token may not use (or the backend no longer offers) falls back.
      if (r.default && (!stored || !r.environments.includes(stored))) setCurrent(r.default);
    });
    checkToken(getToken()).then(async (status) => {
      if (status.state !== "ok" || !status.isAdmin) return;
      try {
        setTenants((await listTenants()).tenants);
      } catch {
        /* no tenant picker if the list can't be read */
      }
    });
  }, []);

  if (!current) return null;

  return (
    <div className="flex shrink-0 items-center gap-2">
      {tenants && (
        <HeaderPicker
          name="Tenant"
          title="Tenant (admins only)"
          icon={<Building2 className="h-3.5 w-3.5" strokeWidth={1.75} />}
          tone="border-[#A78BFA]/40 bg-[#A78BFA]/10 text-[#C4B5FD]"
          options={[
            { value: ALL_TENANTS, label: "All tenants" },
            ...tenants.map((t) => ({ value: String(t.id), label: t.name })),
          ]}
          value={tenant}
          onSelect={(v) => switchTenant(v || null)}
        />
      )}
      <HeaderPicker
        name="Environment"
        title="Environment of the agent under test"
        icon={<Layers className="h-3.5 w-3.5" strokeWidth={1.75} />}
        tone={environmentTone(current)}
        options={environments.map((env) => ({
          value: env,
          label: environmentLabel(env),
          dot: DOT[env] ?? "bg-[#F87171]",
        }))}
        value={current}
        onSelect={switchEnvironment}
      />
    </div>
  );
}

/** A small read-only badge naming an environment (reports, run lists). */
export function EnvBadge({ env }: { env?: string | null }) {
  if (!env) return null;
  return (
    <span className={`inline-flex items-center rounded-full border px-2 py-0.5 text-[10px] font-semibold ${environmentTone(env)}`}>
      {environmentLabel(env)}
    </span>
  );
}
