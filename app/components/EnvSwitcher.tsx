"use client";

// The environment switcher at the top right of every page header: which environment of
// the agent under test (dev / qa / uat ...) AgentShield works in. Switching reloads the
// page so nothing loaded for the previous environment is kept (lib/environment.ts).
import { useEffect, useRef, useState } from "react";
import { Check, ChevronDown, Layers } from "lucide-react";

import {
  FALLBACK_ENVIRONMENTS,
  environmentLabel,
  environmentTone,
  fetchEnvironments,
  getEnvironment,
  switchEnvironment,
} from "../lib/environment";

const DOT: Record<string, string> = { dev: "bg-[#34D399]", qa: "bg-[#FBBF24]" };

export default function EnvSwitcher() {
  const [environments, setEnvironments] = useState<string[]>(FALLBACK_ENVIRONMENTS);
  const [current, setCurrent] = useState<string | null>(null);
  const [open, setOpen] = useState(false);
  const box = useRef<HTMLDivElement>(null);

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

  // Close on a click outside or Escape.
  useEffect(() => {
    if (!open) return;
    const onClick = (e: MouseEvent) => {
      if (box.current && !box.current.contains(e.target as Node)) setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    document.addEventListener("mousedown", onClick);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onClick);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  if (!current) return null;

  return (
    <div ref={box} className="relative shrink-0">
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-label={`Environment: ${environmentLabel(current)}`}
        title="Environment of the agent under test"
        className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded-full border px-3 py-1.5 text-xs font-semibold backdrop-blur-md transition hover:brightness-125 ${environmentTone(current)}`}
      >
        <Layers className="hidden h-3.5 w-3.5 shrink-0 sm:block" strokeWidth={1.75} aria-hidden />
        {environmentLabel(current)}
        <ChevronDown className={`h-3.5 w-3.5 shrink-0 transition ${open ? "rotate-180" : ""}`} strokeWidth={1.75} aria-hidden />
      </button>
      {open && (
        <ul
          role="listbox"
          aria-label="Environment"
          className="absolute right-0 top-full z-[70] mt-2 min-w-[9rem] overflow-hidden rounded-xl border border-white/12 bg-[#16131C] p-1 shadow-[0_12px_32px_rgba(0,0,0,0.5)]"
        >
          {environments.map((env) => (
            <li key={env}>
              <button
                type="button"
                role="option"
                aria-selected={env === current}
                onClick={() => {
                  setOpen(false);
                  if (env !== current) switchEnvironment(env);
                }}
                className="flex w-full items-center justify-between gap-3 rounded-lg px-3 py-2 text-left text-sm text-[#E5E7EB] hover:bg-white/8"
              >
                <span className="flex items-center gap-2">
                  <span className={`h-2 w-2 rounded-full ${DOT[env] ?? "bg-[#F87171]"}`} aria-hidden />
                  {environmentLabel(env)}
                </span>
                {env === current && <Check className="h-3.5 w-3.5 text-[#F8FAFC]" strokeWidth={2} />}
              </button>
            </li>
          ))}
        </ul>
      )}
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
