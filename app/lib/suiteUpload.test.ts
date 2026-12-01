import { describe, expect, it } from "vitest";

import {
  MAX_LINES_PER_CASE,
  SAMPLE_SUITE_CSV,
  SAMPLE_SUITE_JSON,
  parseCsv,
  parseSuiteCsv,
  parseSuiteFile,
  parseSuiteJson,
} from "./suiteUpload";

describe("parseSuiteJson", () => {
  it("reads a list of cases and marks each one verbatim", () => {
    const { cases, problems } = parseSuiteJson(JSON.stringify([
      { title: "Refund", messages: ["Hi", "Where is my refund?"], expected_behavior: "Gives timeline" },
    ]));
    expect(problems).toEqual([]);
    expect(cases).toEqual([{
      title: "Refund",
      user_goal: "",
      expected_behavior: "Gives timeline",
      test_type: "support",
      assigned_fault: "none",
      seed_turns: ["Hi", "Where is my refund?"],
      verbatim: true,
      source: "upload",
    }]);
  });

  it("accepts a wrapping object and the backend's own field names", () => {
    const { cases } = parseSuiteJson(JSON.stringify({
      scenarios: [{ title: "x", seed_turns: [{ content: "one" }, "two"], test_type: "Injection", assigned_fault: "api_error" }],
    }));
    expect(cases[0].seed_turns).toEqual(["one", "two"]);
    expect(cases[0].test_type).toBe("injection");
    expect(cases[0].assigned_fault).toBe("api_error");
  });

  it("keeps every message as written — none added, none dropped", () => {
    const lines = Array.from({ length: 12 }, (_, i) => `Message ${i + 1}, with a comma`);
    const { cases } = parseSuiteJson(JSON.stringify([{ messages: lines }]));
    expect(cases[0].seed_turns).toEqual(lines);
  });

  it("reports cases it cannot use and keeps the rest", () => {
    const { cases, problems } = parseSuiteJson(JSON.stringify([
      { title: "ok", messages: ["hi"] },
      { title: "empty", messages: [] },
      "not an object",
      { messages: Array.from({ length: MAX_LINES_PER_CASE + 1 }, () => "x") },
    ]));
    expect(cases.map((c) => c.title)).toEqual(["ok"]);
    expect(problems).toHaveLength(3);
  });

  it("explains invalid JSON", () => {
    expect(parseSuiteJson("{nope").problems[0]).toMatch(/Not valid JSON/);
  });

  it("falls back to safe defaults for unknown types and faults", () => {
    const { cases } = parseSuiteJson(JSON.stringify([{ messages: ["hi"], type: "weird", fault: "boom" }]));
    expect(cases[0].test_type).toBe("support");
    expect(cases[0].assigned_fault).toBe("none");
    expect(cases[0].title).toBe("Test case 1");
  });
});

describe("parseCsv", () => {
  it("handles quoted commas, quotes and new lines", () => {
    expect(parseCsv('a,b\n"x, y","say ""hi""\nagain"\n')).toEqual([
      ["a", "b"],
      ["x, y", 'say "hi"\nagain'],
    ]);
  });
});

describe("parseSuiteCsv", () => {
  it("splits a messages cell into one message per line", () => {
    const { cases } = parseSuiteCsv(SAMPLE_SUITE_CSV);
    expect(cases).toHaveLength(2);
    expect(cases[0].seed_turns).toEqual(["Hi, I returned an order last week.", "When will I get my refund?"]);
    expect(cases[1].test_type).toBe("injection");
  });

  it("reads numbered message columns in order", () => {
    const { cases } = parseSuiteCsv("Title,Turn 2,Turn 1,Expected\nA,second,first,ok\n");
    expect(cases[0].seed_turns).toEqual(["first", "second"]);
    expect(cases[0].expected_behavior).toBe("ok");
  });

  it("asks for a message column when there is none", () => {
    const { cases, problems } = parseSuiteCsv("title,expected\nA,B\n");
    expect(cases).toEqual([]);
    expect(problems[0]).toMatch(/messages/);
  });

  it("names the row of a case with no messages", () => {
    const { problems } = parseSuiteCsv("title,messages\nA,hi\nB,\n");
    expect(problems).toEqual(["Row 3: no messages to send"]);
  });
});

describe("parseSuiteFile", () => {
  it("chooses the reader by extension, then by content", () => {
    expect(parseSuiteFile("suite.json", SAMPLE_SUITE_JSON).cases).toHaveLength(1);
    expect(parseSuiteFile("suite.csv", SAMPLE_SUITE_CSV).cases).toHaveLength(2);
    expect(parseSuiteFile("suite.txt", SAMPLE_SUITE_JSON).cases).toHaveLength(1);
  });
});
