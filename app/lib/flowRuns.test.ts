import { beforeEach, describe, expect, it } from "vitest";

import { flowReportHref, readSkipped, rememberSkipped } from "./flowRuns";

describe("flowReportHref", () => {
  it("links the run's dashboard report back to the flow's agent", () => {
    expect(flowReportHref(301, 134)).toBe("/dashboard?run=301&from=flows&agentId=134");
    expect(flowReportHref(301)).toBe("/dashboard?run=301&from=flows");
  });
});

describe("skipped scenarios", () => {
  beforeEach(() => sessionStorage.clear());

  it("are remembered per run", () => {
    const skipped = [{ id: "a", name: "Branch Scenario", reason: "no saved script" }];
    rememberSkipped(301, skipped);
    expect(readSkipped(301)).toEqual(skipped);
    expect(readSkipped(302)).toEqual([]);
  });

  it("stores nothing when none were skipped, and survives bad data", () => {
    rememberSkipped(301, []);
    expect(sessionStorage.length).toBe(0);
    sessionStorage.setItem("agentshield.flowRunSkipped.5", "{not json");
    expect(readSkipped(5)).toEqual([]);
  });
});
