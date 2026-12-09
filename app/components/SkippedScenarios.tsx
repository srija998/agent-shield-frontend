import type { SkippedScenario } from "../lib/flowRuns";

/** The flow scenarios a run was asked for but could not run, each with the reason. */
export default function SkippedScenarios({ skipped }: { skipped: SkippedScenario[] }) {
  if (skipped.length === 0) return null;
  return (
    <div className="mt-3 rounded-lg border border-amber-400/30 bg-amber-400/10 px-3 py-2 text-xs text-amber-200">
      <p className="font-medium">Not run ({skipped.length})</p>
      <ul className="mt-1 space-y-0.5">
        {skipped.map((s) => (
          <li key={s.id}>
            <span className="text-[#F8FAFC]">{s.name}</span> — {s.reason}
          </li>
        ))}
      </ul>
    </div>
  );
}
