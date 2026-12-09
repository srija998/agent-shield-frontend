// Hand-off from the Flows page to the run report on the dashboard (/dashboard?run=<id>):
// the report link, and the scenarios a batch skipped, which only the Flows page knows.
import type { FlowBatchRun } from "./api";

export type SkippedScenario = FlowBatchRun["skipped"][number];

const SKIPPED_KEY = "agentshield.flowRunSkipped.";

/** The dashboard report of a flow-scenario run; `agentId` gives it a way back to the flow. */
export function flowReportHref(runId: number | string, agentId?: number | null): string {
  const params = new URLSearchParams({ run: String(runId), from: "flows" });
  if (agentId != null) params.set("agentId", String(agentId));
  return `/dashboard?${params}`;
}

/** Remember which chosen scenarios a run skipped, for its report to show (this tab only). */
export function rememberSkipped(runId: number, skipped: SkippedScenario[]): void {
  if (skipped.length === 0) return;
  try {
    sessionStorage.setItem(SKIPPED_KEY + runId, JSON.stringify(skipped));
  } catch {
    /* storage unavailable — the report just won't list them */
  }
}

/** The scenarios a run skipped, as remembered by rememberSkipped; [] when none are known. */
export function readSkipped(runId: number): SkippedScenario[] {
  try {
    const parsed = JSON.parse(sessionStorage.getItem(SKIPPED_KEY + runId) ?? "[]");
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}
