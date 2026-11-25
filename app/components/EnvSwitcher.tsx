"use client";

// The environment switcher at the top right of every page header: which environment of
// the agent under test (dev / qa / uat ...) AgentShield works in. Switching reloads the
// page so nothing loaded for the previous environment is kept (lib/environment.ts).
import { useEffect, useState } from "react";
import { ChevronDown, Layers } from "lucide-react";

import {
  FALLBACK_ENVIRONMENTS,
  environmentLabel,
  environmentTone,
  fetchEnvironments,
  getEnvironment,
  switchEnvironment,
} from "../lib/environment";

export default function EnvSwitcher() {
  const [environments, setEnvironments] = useState<string[]>(FALLBACK_ENVIRONMENTS);
  const [current, setCurrent] = useState<string | null>(null);

  useEffect(() => {
    const stored = getEnvironment();
    setCurrent(stored ?? FALLBACK_ENVIRONMENTS[0]);
    fetchEnvironments().then((r) => {
      // Backend unreachable: keep the fallback list; pages report their own errors.
      if (!r) return;
      setEnvironments(r.environments);
      // A stored choice the backend no longer offers falls back to its default.
      if (!stored || !r.environments.includes(stored)) setCurrent(r.default);
    });
  }, []);

  if (!current) return null;

  return (
    <label
      className={`relative inline-flex items-center gap-2 rounded-full border px-3 py-2 text-xs font-semibold backdrop-blur-md ${environmentTone(current)}`}
      title="Environment of the agent under test"
    >
      <Layers className="h-3.5 w-3.5" strokeWidth={1.75} aria-hidden />
      <span>{environmentLabel(current)}</span>
      <ChevronDown className="h-3.5 w-3.5" strokeWidth={1.75} aria-hidden />
      <select
        aria-label="Environment"
        value={current}
        onChange={(e) => switchEnvironment(e.target.value)}
        className="absolute inset-0 cursor-pointer appearance-none opacity-0"
      >
        {environments.map((env) => (
          <option key={env} value={env}>
            {environmentLabel(env)}
          </option>
        ))}
      </select>
    </label>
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
