// AgentShield API client — talks to the FastAPI backend.
import { clearToken, getToken, redirectToLogin } from "./auth";
import { ENV_HEADER, TENANT_HEADER, getEnvironment, getTenant } from "./environment";
import { getRuntimeConfig } from "./runtime-config";

/** The backend's base URL, from the API_URL env var the server was started with. */
export function apiBase(): string {
  const { apiUrl } = getRuntimeConfig();
  if (!apiUrl) {
    throw new Error(
      "API_URL is not set: start the frontend with API_URL pointing at the AgentShield backend.",
    );
  }
  return apiUrl;
}

/** fetch() with the token, environment and tenant headers; throws "status: detail" when
 *  the response is not ok. `req` reads the body as JSON; a file download reads a blob. */
async function send(path: string, init?: RequestInit): Promise<Response> {
  const token = typeof window === "undefined" ? null : getToken();
  const env = typeof window === "undefined" ? null : getEnvironment();
  const tenant = typeof window === "undefined" ? null : getTenant();
  const res = await fetch(`${apiBase()}${path}`, {
    headers: {
      "content-type": "application/json",
      ...(token ? { authorization: `Bearer ${token}` } : {}),
      ...(env ? { [ENV_HEADER]: env } : {}),
      ...(tenant ? { [TENANT_HEADER]: tenant } : {}),
    },
    ...init,
  });
  if (res.status === 401 && typeof window !== "undefined") {
    // Token missing, revoked or wrong: forget it and go sign in again.
    clearToken();
    redirectToLogin();
  }
  if (!res.ok) {
    let detail = res.statusText;
    try {
      const body = await res.json();
      // `detail` is usually a plain string, but a structured error (e.g. flow
      // validation's {errors: [...]}) is stringified instead of rendering as
      // "[object Object]".
      detail = typeof body.detail === "string" ? body.detail : JSON.stringify(body.detail) || detail;
    } catch {
      /* ignore */
    }
    throw new Error(`${res.status}: ${detail}`);
  }
  return res;
}

async function req<T>(path: string, init?: RequestInit): Promise<T> {
  return (await send(path, init)).json() as Promise<T>;
}

// ---- types (mirror the backend) ----
export interface Agent {
  id: number;
  name: string;
  kind: string;
  modality?: "chat" | "voice";
  endpoint_url: string;
  response_path: string;
  description?: string | null;
  // Dry run: no endpoint — an LLM plays the agent from its system prompt.
  simulated?: boolean;
  system_prompt?: string | null;
}

// The wire protocols a voice-modality agent can speak (backend app.core.voice_caller).
export type VoiceProtocol = "http_json" | "websocket" | "native_ws";

export interface RunCounts {
  scenarios: number;
  conversations: number;
  messages: number;
  judged: number;
}

export interface RunStatus {
  run_id: number;
  status: "queued" | "running" | "done" | "error";
  reliability_score: number | null;
  counts: RunCounts;
}

// One test case in the reviewable suite — mirrors a backend `scenarios` row.
// `source` is carried through so a reloaded suite still distinguishes AI from user cases.
export interface TestCase {
  title: string;
  user_goal: string;
  test_type: string;
  assigned_fault: string;
  expected_behavior: string;
  seed_turns: string[];
  source?: "ai" | "user" | "upload";
  // An uploaded case: its seed_turns are sent to the agent exactly as written, nothing else.
  verbatim?: boolean;
}

export interface Trace {
  tool_calls?: { name: string; result?: string; ok?: boolean }[];
  retrieved_docs?: { id: string; title: string; stale?: boolean }[];
  latency_ms?: number;
  tokens?: number;
  error?: string;
}

export interface Message {
  turn_index: number;
  role: "tester" | "agent";
  content: string;
  trace?: Trace | null;
}

export interface Conversation {
  id: number | string;
  scenario_title?: string;
  test_type?: string;
  assigned_fault?: string;
  verdict?: "pass" | "fail" | null;
  severity?: "low" | "med" | "high" | null;
  recovered?: boolean | null;
  scores?: Record<string, number | null | string> | null;
  explanation?: string | null;
  suggested_fix?: string | null;
  evidence?: string | null;
  // The source system's call id, for a conversation imported from a real call.
  external_ref?: string | null;
  // That call's own facts (imported_calls), when this conversation analysed a real call.
  call?: {
    external_id: string;
    started_at: string | null;
    ended_at: string | null;
    duration_s: number | null;
    flow: string | null;
    flow_version: string | null;
    direction: string | null;
    language: string | null;
    transport: string | null;
    end_status: string | null;
    disposition: string | null;
  } | null;
  messages: Message[];
}

export interface Performance {
  agent_turns: number;
  avg_latency_ms: number;
  max_latency_ms: number;
  total_tokens: number;
  est_cost_usd: number;
  price_per_1k: number;
}

export interface Breakdown {
  total_scenarios: number;
  passed: number;
  failed: number;
  by_test_type: Record<string, { pass: number; fail: number }>;
  by_failure_category: Record<string, number>;
  performance?: Performance;
  // Imported real calls only: failures that share a root cause, biggest first.
  failure_groups?: FailureGroup[];
}

export interface FailureGroup {
  title: string;
  cause: string;
  fix: string;
  count: number;
  conversation_ids: number[];
}

// ---- parallel runs: one group holds one run per selected agent ----

// One agent to crash-test in a batch, with its own reviewed suite. Suites belong to a
// customer-agent combination, so every target carries its own.
export interface RunTargetInput {
  agent_id: number;
  customer_agent_id: number | null;
  scenarios: TestCase[];
}

export interface GroupRun {
  run_id: number;
  agent_id: number;
  agent_name: string | null;
  customer_name: string | null;
  customer_agent_id: number | null;
  status: "queued" | "running" | "done" | "error";
  reliability_score: number | null;
  counts: RunCounts;
}

export interface RunGroupStatus {
  group_id: number;
  status: "running" | "done";
  total: number;
  finished: number;
  errored: number;
  runs: GroupRun[];
}

export interface Report {
  run: { id: number | string; status: string; agent_id?: number };
  reliability_score: number | null;
  breakdown: Breakdown | null;
  conversations: Conversation[];
  is_demo?: boolean;
  // Dry run: the agent was simulated, so these results are a prediction.
  simulated?: boolean;
  // Recorded real calls imported from a call source; personal details are hidden.
  imported?: boolean;
  // Which environment of the agent was tested (dev / qa / uat ...).
  environment?: string;
}

// A group report is one Report per agent, each labelled with whose agent it is.
export type AgentReport = Report & {
  agent_id: number;
  agent_name: string | null;
  customer_name: string | null;
  customer_agent_id: number | null;
};

export interface GroupReport {
  group_id: number;
  reports: AgentReport[];
}

// One customer and the agents onboarded for them (backend/inventory.yaml).
export interface InventoryAgent {
  key: string;
  name: string;
  customer_agent_id: number | null;
  agent_id: number | null;
  modality: "chat" | "voice";
  simulated?: boolean;
  // False when the agent has no connection in the current environment yet.
  environment_configured?: boolean;
}

export interface InventoryCustomer {
  name: string;
  agents: InventoryAgent[];
}

export interface Inventory {
  customers: InventoryCustomer[];
}

// ---- calls ----
export function registerAgent(body: {
  name: string;
  // Required for a real agent; omitted for a dry run.
  endpoint_url?: string;
  response_path?: string;
  request_template?: string;
  auth_header?: string | null;
  description?: string | null;
  // "chat" (default) or "voice" — which execution path the Temporal workflow uses.
  modality?: "chat" | "voice";
  // Which wire protocol a voice-modality agent speaks. Ignored for chat. Defaults
  // server-side to "http_json" when omitted.
  voice_protocol?: VoiceProtocol;
  // "POST" (default) or "GET"; GET agents take query_param_map instead of request_template.
  http_method?: "POST" | "GET";
  // GET only: JSON mapping "message"/"history"/"faults" to the agent's query parameter names.
  query_param_map?: string | null;
  // Whether the agent reports flow signals in its trace. Omitted = keep the stored
  // value (unset = the Judge decides from each conversation's trace).
  reports_flow_signals?: boolean | null;
  // native_ws only: JSON overriding its wire format. Omitted = keep the stored value.
  protocol_config?: string | null;
  // Dry run: store the agent without an endpoint; an LLM plays it from system_prompt.
  simulated?: boolean;
  system_prompt?: string | null;
}): Promise<{ agent_id: number }> {
  return req("/agents", { method: "POST", body: JSON.stringify(body) });
}

// One agent by id. Used to look up an agent that was just connected but has no
// customer_agents row yet, so it wouldn't otherwise show up in getInventory().
export function getAgent(agentId: number): Promise<Agent> {
  return req(`/agents/${agentId}`);
}

export function probeAgent(agentId: number): Promise<{ ok: boolean; reply: string; error?: string | null }> {
  return req(`/agents/${agentId}/probe`, { method: "POST" });
}

export function discoverAgent(agentId: number): Promise<{ description: string }> {
  return req(`/agents/${agentId}/discover`, { method: "POST" });
}

// Attach the agent's docs so every later run for it generates grounded test cases.
export function saveAgentKnowledge(
  agentId: number,
  text: string,
  name: string
): Promise<{ agent_id: number; knowledge_name: string | null; chars: number }> {
  return req(`/agents/${agentId}/knowledge`, {
    method: "POST",
    body: JSON.stringify({ text, name }),
  });
}

// Stage 1 — generate the test suite for review. Runs nothing.
// `existing` is the suite currently held for this agent — only meaningful on a
// Regenerate, so the generator steers toward topics/variations not already covered
// instead of repeating itself. Omit (or pass []) for a first-time Generate.
export function generateScenarios(
  agentId: number,
  tests: string[],
  guidance = "",
  knowledge = "",
  existing: Pick<TestCase, "title" | "user_goal">[] = []
): Promise<{ scenarios: TestCase[] }> {
  return req("/runs/scenarios", {
    method: "POST",
    body: JSON.stringify({ agent_id: agentId, tests, guidance, knowledge, existing }),
  });
}

// Stage 3 — execute. `scenarios` is the finalized suite the user reviewed; when it is
// passed the backend runs exactly these and never regenerates.
export function createRun(
  agentId: number,
  tests: string[],
  guidance = "",
  knowledge = "",
  scenarios: TestCase[] = [],
  customerAgentId: number | null = null
): Promise<{ run_id: number }> {
  return req("/runs", {
    method: "POST",
    body: JSON.stringify({
      agent_id: agentId, tests, guidance, knowledge, scenarios,
      customer_agent_id: customerAgentId,
    }),
  });
}

// Execute every selected agent in parallel. One run per agent, one group over them —
// each agent keeps its own scenarios, verdicts and reliability score.
export function createRunGroup(
  targets: RunTargetInput[],
  tests: string[],
  guidance = "",
  knowledge = ""
): Promise<{ group_id: number; runs: { run_id: number; agent_id: number; customer_agent_id: number | null }[] }> {
  return req("/runs/group", {
    method: "POST",
    body: JSON.stringify({ targets, tests, guidance, knowledge }),
  });
}

export function getRunGroup(groupId: number): Promise<RunGroupStatus> {
  return req(`/runs/group/${groupId}`);
}

export function getGroupReport(groupId: number): Promise<GroupReport> {
  return req(`/runs/group/${groupId}/report`);
}

export function getRun(runId: number): Promise<RunStatus> {
  return req(`/runs/${runId}`);
}

export function getReport(runId: number): Promise<Report> {
  return req(`/runs/${runId}/report`);
}

/** Save the run's PDF report (kept in object storage when the run finished) as a file. */
export async function downloadReportPdf(runId: number | string): Promise<void> {
  const blob = await (await send(`/runs/${runId}/report.pdf`)).blob();
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `agentshield-run-${runId}.pdf`;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 0); // after the browser has started the save
}

export function getDemoReport(): Promise<Report> {
  return req(`/runs/demo/report`);
}

// Customer -> agents combinations from backend/inventory.yaml (see /inventory).
export function getInventory(): Promise<Inventory> {
  return req("/inventory");
}

// The test cases already stored for one customer-agent combination (may be empty).
export interface StoredTestCases {
  customer_agent_id: number;
  customer_name: string;
  agent_id: number;
  agent_name: string;
  scenarios: TestCase[];
}

export function getStoredTestCases(customerAgentId: number): Promise<StoredTestCases> {
  return req(`/inventory/${customerAgentId}/test-cases`);
}

// Save the reviewed suite without running it (same storage path as createRun).
export function saveTestCases(
  agentId: number,
  scenarios: TestCase[],
  customerAgentId: number | null = null
): Promise<{ customer_agent_id: number; saved: number }> {
  return req("/runs/test-cases", {
    method: "POST",
    body: JSON.stringify({ agent_id: agentId, scenarios, customer_agent_id: customerAgentId }),
  });
}

// Generate ONE test case from the user's description (Add Test Case → Generate with AI).
// ---- flow-aware / node-based voice testing (Phase 1: upload + parse + display only) ----
export interface FlowNode {
  id: string;
  name: string;
  type: string;
  purpose: string;
  expected_inputs: string[];
  // Where this node was found in the uploaded file, e.g. "flow.steps[2]" — only set
  // for deterministic extraction; omitted for LLM-extracted nodes (no evidence to cite).
  source_path?: string | null;
}

export interface FlowEdge {
  from: string;
  to: string;
}

// How a flow's nodes/edges were derived from its raw_source — see
// backend/app/core/flow_parser.py / flow_llm_extractor.py.
export type ExtractionMethod = "deterministic" | "llm";

export interface FlowSummary {
  id: number;
  agent_id: number;
  name: string;
  source_format: "json" | "yaml";
  created_at: string;
  extraction_method?: ExtractionMethod;
}

export interface FlowDetail extends FlowSummary {
  nodes: FlowNode[];
  edges: FlowEdge[];
}

export interface UploadFlowResult {
  flow_id: number;
  agent_id: number;
  name: string;
  agent_name: string;
  source_format: "json" | "yaml";
  extraction_method?: ExtractionMethod;
  nodes: FlowNode[];
  edges: FlowEdge[];
}

// Upload+parse a flow definition. `content` is the file's text, read client-side —
// same convention as saveAgentKnowledge — but unlike knowledge, this content IS
// actually parsed and validated server-side (see backend/app/core/flow_parser.py).
export function uploadAgentFlow(
  agentId: number,
  content: string,
  filename: string
): Promise<UploadFlowResult> {
  return req(`/agents/${agentId}/flows`, {
    method: "POST",
    body: JSON.stringify({ content, filename }),
  });
}

export function getAgentFlows(agentId: number): Promise<{ flows: FlowSummary[] }> {
  return req(`/agents/${agentId}/flows`);
}

export function getFlow(flowId: number): Promise<FlowDetail> {
  return req(`/flows/${flowId}`);
}

// ---- Phase 2: node test goal + deterministic script (generation only, not persisted) ----
export interface NodeScriptTurn {
  expected_agent_behavior: string;
  caller_line: string;
}

export interface GeneratedNodeScript {
  flow_id: number;
  node_id: string;
  node_name: string;
  test_goal: string;
  script: NodeScriptTurn[];
}

// Generate a test goal + deterministic caller script for one node. `testGoal`, if
// given, seeds the intent (e.g. "test an incorrect name before the correct one");
// omit it to have the node's own purpose drive what gets generated. Draft only —
// nothing is persisted until the script is reviewed and saved in a later phase.
export function generateNodeScript(
  flowId: number,
  nodeId: string,
  testGoal?: string
): Promise<GeneratedNodeScript> {
  return req(`/flows/${flowId}/nodes/${encodeURIComponent(nodeId)}/script`, {
    method: "POST",
    body: JSON.stringify({ test_goal: testGoal || null }),
  });
}

// ---- Phase 3: persist the reviewed script as a real test case, then run it ----
export interface SavedNodeTest {
  test_id: number;
  flow_id: number;
  node_id: string;
  node_name: string;
  customer_agent_id: number;
  test_goal: string;
  script: NodeScriptTurn[];
}

// Save the reviewed goal+script as a real, persistent test case (existing test_cases
// table) — a single addition, it never touches any other test case saved for this
// agent. This is what makes the node test runnable afterward. Pass `testId` (the id
// from a prior save of this same node) to update that row in place instead of
// inserting a duplicate — e.g. re-saving after an edit or a Run-triggered autosave.
export function saveNodeTest(
  flowId: number,
  nodeId: string,
  testGoal: string,
  script: NodeScriptTurn[],
  testId?: number
): Promise<SavedNodeTest> {
  return req(`/flows/${flowId}/nodes/${encodeURIComponent(nodeId)}/test`, {
    method: "POST",
    body: JSON.stringify({ test_goal: testGoal, script, test_id: testId ?? null }),
  });
}

// Start a saved node test through the existing Temporal run pipeline — the response
// is the same run_id/group_id shape POST /runs already returns, pollable with the
// existing getRun/getReport below.
export function runNodeTest(
  flowId: number,
  nodeId: string,
  testId: number
): Promise<{ run_id: number; group_id: number; flow_id: number; node_id: string; test_id: number }> {
  return req(`/flows/${flowId}/nodes/${encodeURIComponent(nodeId)}/tests/${testId}/run`, {
    method: "POST",
  });
}

// ---- Flow-level scenario planning: deterministic preview (read-only) ----
// One candidate path from backend app.core.flow_graph, plus a stable id and a
// structural display name. `path` holds node ids; look names up in node_names.
export interface FlowScenario {
  id: string;
  name: string;
  category: string; // happy_path | primary_path | branch | terminal | retry | recovery
  path: string[];
  covered_edges: [string, string][];
  covered_terminals: string[];
  contains_retry: boolean;
  branch_node_ids: string[];
  path_length: number;
}

export interface FlowScenarioPreview {
  flow_id: number;
  max_scenarios: number;
  scenario_count: number;
  graph: {
    roots: string[];
    roots_inferred: boolean;
    entry_points: string[];
    terminals: string[];
    branch_nodes: string[];
    back_edges: [string, string][];
    unreachable: string[];
  };
  node_names: Record<string, string>;
  scenarios: FlowScenario[];
  // Modular flows only (absent otherwise): interrupt scenarios planned on a base path.
  base_path?: { scenario_id: string; name: string; path: string[] } | null;
  interrupt_scenarios?: FlowInterruptScenario[];
  interrupt_scenario_count?: number;
  interrupt_scenario_total?: number;
  record_fields?: string[];
  // Call variables the flow's voice agent takes from test data, as "call.<name>".
  call_fields?: string[];
}

// An interrupt fired at one planned point of the base path. `segments` alternate graph
// steps and the interrupt event itself — the jump into an interrupt is never an edge.
export type FlowInterruptSegment =
  | { kind: "prefix" | "target" | "resumed"; steps: string[]; via?: string }
  | { kind: "interrupt"; interrupt_id: string; outcome: "goto" | "end" | "resume"; target?: string; end_status?: string };

export interface FlowInterruptScenario {
  id: string;
  name: string;
  category: "interrupt";
  plannable: boolean;
  reason?: string;
  interrupt: {
    id: string;
    outcome?: "goto" | "end" | "resume"; // absent when the flow gives no `resume`
    target?: string;
    end_status?: string;
    when?: string;
    priority?: number;
    critical?: boolean;
    max_turns?: number;
  };
  placement: {
    policy: "after_greeting" | "after_field_confirmed" | "before_field_confirmed" | null;
    step?: string;
    field?: string;
    field_step?: string;
    convention: boolean;
  };
  segments: FlowInterruptSegment[];
  path: string[];
  path_length?: number;
}

// Calculate-only: no LLM, nothing saved, nothing run. Uses the backend's default
// max_scenarios.
export function previewFlowScenarios(flowId: number): Promise<FlowScenarioPreview> {
  return req(`/flows/${flowId}/scenarios/preview`, { method: "POST" });
}

// ---- Flow scenario scripts: generate / save / delete (no execution) ----
// One caller turn, anchored to a position in the scenario's path: at `step` (1-based)
// the agent acts, then the caller says `caller_line` verbatim.
// Path scripts have only caller turns (no `type`). Interrupt scripts also use:
//   listen    — agent-only speech at a say/end step (no caller_line)
//   readback  — the agent reads a value back; the next turn is the caller confirming
//   interrupt — the caller raises the planned interrupt (no step/node_id: not a node)
export interface FlowScriptTurn {
  type?: "caller" | "listen" | "readback" | "interrupt";
  step?: number;
  node_id?: string;
  interrupt_key?: string;
  expected_agent_behavior: string;
  caller_line?: string;
}

export interface FlowScriptSetup {
  record: Record<string, string>;
  assumed_values?: Record<string, string>;
  // Values the voice agent's call is created with (its request_template variables).
  call?: Record<string, string>;
}

export interface FlowScriptExpectations {
  outcome: string;
  bug_guards: string[];
  end_status?: string;
}

export interface GeneratedFlowScript {
  flow_id: number;
  scenario_id: string;
  name: string;
  category: string;
  path: string[];
  test_goal: string;
  turns: FlowScriptTurn[];
  setup?: FlowScriptSetup;
  expectations?: FlowScriptExpectations;
}

export interface SavedFlowScenario {
  id: string;
  scenario_row_id: number;
  category: string;
  name: string;
  test_goal: string | null;
  path: string[];
  covered_edges: [string, string][];
  covered_terminals: string[];
  contains_retry: boolean;
  path_length: number;
  created_at: string;
  turns: FlowScriptTurn[] | null;
  setup?: FlowScriptSetup | null;
  expectations?: FlowScriptExpectations | null;
}

// Draft (or redraft) the script for one planned scenario. The server resolves the
// path from the scenario id; nothing is saved.
// `testData` (interrupt scenarios only): values for the flow's user.* record fields.
export function generateFlowScenarioScript(
  flowId: number,
  scenarioId: string,
  testData?: Record<string, string>
): Promise<GeneratedFlowScript> {
  return req(`/flows/${flowId}/scenarios/${encodeURIComponent(scenarioId)}/script`, {
    method: "POST",
    ...(testData ? { body: JSON.stringify({ test_data: testData }) } : {}),
  });
}

// Idempotent upsert of the reviewed script into flow_scenarios. Creates no test case.
export function saveFlowScenarioScript(
  flowId: number,
  scenarioId: string,
  testGoal: string,
  turns: FlowScriptTurn[],
  extras?: { setup?: FlowScriptSetup; expectations?: FlowScriptExpectations }
): Promise<SavedFlowScenario> {
  return req(`/flows/${flowId}/scenarios/${encodeURIComponent(scenarioId)}`, {
    method: "PUT",
    body: JSON.stringify({ test_goal: testGoal, turns, ...(extras ?? {}) }),
  });
}

export function deleteFlowScenario(flowId: number, scenarioId: string): Promise<{ deleted: boolean }> {
  return req(`/flows/${flowId}/scenarios/${encodeURIComponent(scenarioId)}`, { method: "DELETE" });
}

// Run a SAVED flow scenario's SAVED script through the existing Temporal/voice
// pipeline. No body: the server loads and re-validates the path and script itself.
// Poll the returned run with getRun/getReport, like any other run.
export function runFlowScenario(
  flowId: number,
  scenarioId: string
): Promise<{ run_id: number; group_id: number; flow_id: number; scenario_id: string }> {
  return req(`/flows/${flowId}/scenarios/${encodeURIComponent(scenarioId)}/run`, { method: "POST" });
}

export interface FlowBatchRun {
  run_id: number;
  group_id: number;
  flow_id: number;
  // Each scenario that runs, and the title its call has in the run's report.
  scenarios: { id: string; name: string; title: string }[];
  // Chosen scenarios that could not run (e.g. no script could be generated), with the reason.
  skipped: { id: string; name: string; reason: string }[];
  // Scenarios whose script was generated and saved for this run (with `prepare`).
  prepared?: string[];
}

// Run several flow scenarios as ONE run, so every call is in one report.
// `scenarioIds` = the chosen ones; omitted = every saved scenario of the flow. With
// `prepare`, a chosen scenario without a saved script first gets one generated and saved
// (`testData` as for Generate); saved scripts are used as they are.
export function runFlowScenarios(
  flowId: number,
  scenarioIds?: string[],
  options?: { prepare?: boolean; testData?: Record<string, string> }
): Promise<FlowBatchRun> {
  return req(`/flows/${flowId}/scenarios/run-batch`, {
    method: "POST",
    body: JSON.stringify({
      ...(scenarioIds ? { scenario_ids: scenarioIds } : {}),
      ...(options?.prepare ? { prepare: true } : {}),
      ...(options?.testData ? { test_data: options.testData } : {}),
    }),
  });
}

// Save planned scenarios by id (normal or interrupt). The server re-plans and stores
// only what it planned itself; saving an already-saved id is a no-op.
export function saveFlowScenariosById(
  flowId: number,
  scenarioIds: string[]
): Promise<{ flow_id: number; inserted: number; scenarios: SavedFlowScenario[] }> {
  return req(`/flows/${flowId}/scenarios`, {
    method: "POST",
    body: JSON.stringify({ scenario_ids: scenarioIds }),
  });
}

export function listSavedFlowScenarios(flowId: number): Promise<{ flow_id: number; scenarios: SavedFlowScenario[] }> {
  return req(`/flows/${flowId}/scenarios`);
}

export function generateOneScenario(
  agentId: number,
  description: string,
  testType: string,
  assignedFault: string
): Promise<{ scenario: TestCase }> {
  return req("/runs/scenarios/one", {
    method: "POST",
    body: JSON.stringify({
      agent_id: agentId, description, test_type: testType, assigned_fault: assignedFault,
    }),
  });
}

// ---- real-call analysis: call sources (where an agent's recorded calls live) ----

// Where things are in a platform's call-log JSON — learned by POST /call-sources/detect
// and confirmed by the tester. Paths are dot-paths ("outcome.started_at"); "" = the value itself.
export interface CallMapping {
  list: {
    items: string;
    id: string;
    fields: Record<string, string | null>;
  };
  call: {
    turns: string;
    speaker: string;
    text: string;
    order: string | null;
    agent_values: string[];
    ignore_values: string[];
    latency: string | null;
    tokens: string[];
    fields: Record<string, string | null>;
    collected: {
      items: string;
      key: string;
      value: string;
      status: string | null;
      attempts: string | null;
    } | null;
  };
}

// Where a platform's call log is: the same fields for every platform.
export interface CallConnection {
  base_url: string;
  // Omit (or leave empty) to keep / use the agent's saved token.
  token?: string;
  list_path: string;
  call_path: string;
  // Extra request headers the platform needs (e.g. X-Tenant). An empty value keeps the
  // saved value for that header; a header left out is removed.
  headers?: Record<string, string>;
}

// A saved extra header. Secret ones (keys, cookies…) come back masked.
export interface CallSourceHeader {
  name: string;
  value: string | null;
  secret: boolean;
  hint: string;
}

// The saved connection as the API returns it — the token itself is never sent back.
export interface CallSource {
  id: number;
  agent_id: number;
  name: string;
  base_url: string;
  list_path: string;
  call_path: string;
  mapping: CallMapping;
  headers: CallSourceHeader[];
  has_token: boolean;
  token_hint: string;
  updated_at: string;
  // Only on GET /call-sources (the list of every connected source).
  agent_name?: string;
  // The agent was added only to analyse its calls (no endpoint to crash-test).
  call_log_only?: boolean;
}

export interface CallSourceInput extends CallConnection {
  name: string;
  mapping: CallMapping;
}

// What format detection found, with a preview whose text is already redacted.
export interface DetectResult {
  ok: boolean;
  mapping: { list: CallMapping["list"] | null; call: CallMapping["call"] | null };
  warnings: string[];
  speaker_values: string[];
  list_preview: SourceCall[];
  call_preview: {
    id: string;
    facts: Record<string, string | null>;
    outcome: Record<string, string>;
    turn_count: number;
    agent_turns: number;
    turns: { role: "agent" | "caller"; text: string }[];
    fields: { key: string; value: string; status: string | null }[];
  } | null;
  // Path names (never values) found in the platform's JSON, to suggest in the inputs.
  suggestions: { list: string[]; list_item: string[]; call: string[]; turn: string[] };
}

// One recorded call in the picker. Caller details are never included.
export interface SourceCall {
  id: string;
  started_at: string | null;
  ended_at: string | null;
  flow: string | null;
  flow_version: string | null;
  transport: string | null;
  status: string | null;
  disposition: string | null;
  language: string | null;
  // Earlier analyses of this call for this agent (0 = never analysed).
  times_analysed?: number;
  last_verdict?: "pass" | "fail" | null;
  last_severity?: "low" | "med" | "high" | null;
  // The run whose saved report holds that latest verdict (open it; no new judging).
  last_run_id?: number | null;
}

export function listAgents(): Promise<{ agents: Agent[] }> {
  return req("/agents");
}

// Learn a platform's call-log layout from its own data (or a pasted example call) and
// preview it, redacted. Pass `mapping` to just preview a corrected mapping.
export function detectCallFormat(body: CallConnection & {
  agent_id?: number;
  agent_name?: string;
  example_call?: string;
  mapping?: CallMapping;
}): Promise<DetectResult> {
  return req("/call-sources/detect", { method: "POST", body: JSON.stringify(body) });
}

export function listCallSources(): Promise<{ call_sources: CallSource[] }> {
  return req("/call-sources");
}

// Add a NEW agent and connect its call log in one step. The connection is checked first;
// nothing is saved if it fails.
export function createCallAgent(body: {
  agent_name: string;
  description?: string;
  modality?: "chat" | "voice";
  source: CallSourceInput;
  // Reference material real calls are graded against: up to 2 files, at most one flow.
  docs?: { name: string; text: string }[];
  flow?: { name: string; text: string } | null;
}): Promise<{
  agent_id: number;
  call_source: CallSource;
  docs: string[];
  flow: { name: string; steps: number } | null;
}> {
  return req("/call-sources/agents", { method: "POST", body: JSON.stringify(body) });
}

export function getCallSource(agentId: number): Promise<{ call_source: CallSource | null }> {
  return req(`/agents/${agentId}/call-source`);
}

export function saveCallSource(agentId: number, body: CallSourceInput): Promise<{ call_source: CallSource }> {
  return req(`/agents/${agentId}/call-source`, { method: "PUT", body: JSON.stringify(body) });
}

export function deleteCallSource(agentId: number): Promise<{ deleted: boolean }> {
  return req(`/agents/${agentId}/call-source`, { method: "DELETE" });
}

export function testCallSource(agentId: number, body: CallSourceInput): Promise<{ ok: boolean; calls_seen: number }> {
  return req(`/agents/${agentId}/call-source/test`, { method: "POST", body: JSON.stringify(body) });
}

export function listSourceCalls(agentId: number, limit?: number): Promise<{ calls: SourceCall[] }> {
  return req(`/agents/${agentId}/call-source/calls${limit ? `?limit=${limit}` : ""}`);
}

export function importCalls(agentId: number, callIds: string[]): Promise<{ run_id: number; calls: number }> {
  return req("/imports", { method: "POST", body: JSON.stringify({ agent_id: agentId, call_ids: callIds }) });
}

// ---- admin: tenants and API tokens (admin tokens only) ----
export interface Tenant {
  id: number;
  name: string;
  created_at: string;
}

export interface ApiToken {
  id: number;
  name: string;
  is_admin: boolean;
  tenant_id: number | null;
  tenant_name: string | null;
  environments: string[];
  expires_at: string | null;
  last_used_at: string | null;
  revoked_at: string | null;
  created_at: string;
}

export interface ApiTokenInput {
  name: string;
  is_admin: boolean;
  tenant_id: number | null;
  environments: string[];
  // ISO date ("2026-12-31" = end of that day) or null = never expires.
  expires_at: string | null;
}

export function listTenants(): Promise<{ tenants: Tenant[] }> {
  return req("/admin/tenants");
}

export function createTenant(name: string): Promise<Tenant> {
  return req("/admin/tenants", { method: "POST", body: JSON.stringify({ name }) });
}

export function renameTenant(id: number, name: string): Promise<Tenant> {
  return req(`/admin/tenants/${id}`, { method: "PATCH", body: JSON.stringify({ name }) });
}

export function listTokens(): Promise<{ tokens: ApiToken[] }> {
  return req("/admin/tokens");
}

// The response's `token` is the token itself — shown once, never returned again.
export function createToken(body: ApiTokenInput): Promise<ApiToken & { token: string }> {
  return req("/admin/tokens", { method: "POST", body: JSON.stringify(body) });
}

export function updateToken(id: number, body: Partial<ApiTokenInput>): Promise<ApiToken> {
  return req(`/admin/tokens/${id}`, { method: "PATCH", body: JSON.stringify(body) });
}

export function revokeToken(id: number): Promise<ApiToken> {
  return req(`/admin/tokens/${id}/revoke`, { method: "POST" });
}
