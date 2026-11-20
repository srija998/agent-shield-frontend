"use client";

// Analyze real calls — NEW agent: name the agent, connect its call log, pick calls, analyse.
// Agents AgentShield already has live on /analyze/existing (top-right button).

import { useCallback, useRef, useState } from "react";
import {
  BookOpen,
  Bot,
  Check,
  FileText,
  History,
  Loader2,
  Mic,
  MessageSquare,
  PlugZap,
  Plus,
  Upload,
  Workflow,
  X,
} from "lucide-react";
import { createCallAgent, type CallMapping, type CallSource } from "../lib/api";
import {
  AnalyzeShell,
  Banner,
  BTN,
  BTN_PRIMARY,
  CARD,
  CallPicker,
  EMPTY_SOURCE_FORM,
  FormatSetup,
  HeaderLink,
  headersPayload,
  INPUT,
  SourceFields,
  errorText,
  type SourceForm,
} from "./_shared";

// Up to 2 reference files in all (docs and flow together), at most one of them a flow.
const MAX_FILES = 2;
const MAX_FILE_BYTES = 1_000_000;

type RefFile = { name: string; text: string; kind: "doc" | "flow" };

// A best first guess, which the user can switch: YAML is a flow; JSON is a flow when it
// looks like one (has steps / nodes); anything else is a doc.
function guessKind(name: string, text: string): "doc" | "flow" {
  const lower = name.toLowerCase();
  if (lower.endsWith(".yaml") || lower.endsWith(".yml")) return "flow";
  if (lower.endsWith(".json") && /"(nodes|steps|states|flow)"\s*:/.test(text)) return "flow";
  return "doc";
}

export default function AnalyzeNewAgent() {
  const [agentName, setAgentName] = useState("");
  const [description, setDescription] = useState("");
  const [modality, setModality] = useState<"voice" | "chat">("voice");
  const [form, setForm] = useState<SourceForm>(EMPTY_SOURCE_FORM);
  // The confirmed call format — set once detection shows a readable conversation.
  const [mapping, setMapping] = useState<CallMapping | null>(null);
  const onMapping = useCallback((m: CallMapping | null) => setMapping(m), []);
  // Remounts the format step when starting over.
  const [formatKey, setFormatKey] = useState(0);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [files, setFiles] = useState<RefFile[]>([]);
  const fileInput = useRef<HTMLInputElement>(null);
  const [created, setCreated] = useState<{
    agentId: number;
    name: string;
    source: CallSource;
    docs: string[];
    flow: { name: string; steps: number } | null;
  } | null>(null);

  const canConnect = !!agentName.trim() && !!form.base_url.trim() && !!form.token.trim() && !!mapping;

  const addFiles = async (list: FileList | null) => {
    if (!list?.length) return;
    setError(null);
    const room = MAX_FILES - files.length;
    const picked = Array.from(list).slice(0, room);
    if (list.length > room) setError(`You can add at most ${MAX_FILES} files — only the first ${room} were added.`);
    const added: RefFile[] = [];
    for (const f of picked) {
      if (f.size > MAX_FILE_BYTES) {
        setError(`${f.name} is larger than 1 MB — upload a smaller file.`);
        continue;
      }
      const text = await f.text();
      if (!text.trim()) {
        setError(`${f.name} is empty.`);
        continue;
      }
      added.push({ name: f.name, text, kind: guessKind(f.name, text) });
    }
    setFiles((prev) => {
      // At most one flow: a newly added flow wins, any earlier one becomes a doc.
      const next = [...prev, ...added];
      const lastFlow = next.map((x) => x.kind).lastIndexOf("flow");
      return next.map((x, i) => (x.kind === "flow" && i !== lastFlow ? { ...x, kind: "doc" } : x));
    });
    if (fileInput.current) fileInput.current.value = "";
  };

  const setKind = (i: number, kind: "doc" | "flow") =>
    setFiles((prev) => prev.map((f, j) => (j === i ? { ...f, kind } : kind === "flow" && f.kind === "flow" ? { ...f, kind: "doc" } : f)));

  const connect = async () => {
    setBusy(true);
    setError(null);
    try {
      const res = await createCallAgent({
        agent_name: agentName.trim(),
        description: description.trim(),
        modality,
        source: {
          name: form.name.trim(),
          base_url: form.base_url.trim(),
          token: form.token.trim(),
          list_path: form.list_path.trim(),
          call_path: form.call_path.trim(),
          headers: headersPayload(form.headers),
          mapping: mapping!,
        },
        docs: files.filter((f) => f.kind === "doc").map(({ name, text }) => ({ name, text })),
        flow: files.find((f) => f.kind === "flow") ?? null,
      });
      setCreated({
        agentId: res.agent_id,
        name: agentName.trim(),
        source: res.call_source,
        docs: res.docs,
        flow: res.flow,
      });
      setForm((f) => ({ ...f, token: "" }));
    } catch (e) {
      setError(errorText(e));
    } finally {
      setBusy(false);
    }
  };

  const startOver = () => {
    setCreated(null);
    setAgentName("");
    setDescription("");
    setFiles([]);
    setForm(EMPTY_SOURCE_FORM);
    setMapping(null);
    setFormatKey((k) => k + 1);
    setError(null);
  };

  return (
    <AnalyzeShell
      title="Analyze a new agent's calls"
      subtitle="Add an agent by connecting the call log where its recorded calls live. AgentShield judges each call, explains every failure with a suggested fix, and groups repeated problems."
      action={
        <HeaderLink href="/analyze/existing">
          <History className="h-4 w-4" strokeWidth={1.5} />
          Existing agents&apos; calls
        </HeaderLink>
      }
    >
      {error && <Banner kind="error">{error}</Banner>}

      {!created ? (
        <>
          <div className={`${CARD} mt-6`}>
            <p className="text-xs font-medium text-[#9CA3AF]">1 · About the agent</p>
            <div className="mt-3 grid grid-cols-1 gap-3 md:grid-cols-2">
              <div>
                <label htmlFor="agent-name" className="text-xs text-[#9CA3AF]">Agent name</label>
                <input id="agent-name" className={`${INPUT} mt-1`} placeholder="e.g. Clinic Scheduler" value={agentName} onChange={(e) => setAgentName(e.target.value)} />
              </div>
              <div>
                <span className="text-xs text-[#9CA3AF]">Type</span>
                <div className="mt-1 flex gap-2">
                  {(["voice", "chat"] as const).map((m) => (
                    <button
                      key={m}
                      type="button"
                      onClick={() => setModality(m)}
                      className={`flex flex-1 items-center justify-center gap-2 rounded-lg border px-3 py-2 text-sm transition-all ${
                        modality === m ? "border-white/40 bg-white/12 text-[#F8FAFC]" : "border-white/12 bg-white/2 text-[#9CA3AF] hover:border-white/25"
                      }`}
                    >
                      {m === "voice" ? <Mic className="h-4 w-4" strokeWidth={1.5} /> : <MessageSquare className="h-4 w-4" strokeWidth={1.5} />}
                      {m === "voice" ? "Voice agent" : "Chat agent"}
                    </button>
                  ))}
                </div>
              </div>
              <div className="md:col-span-2">
                <label htmlFor="agent-desc" className="text-xs text-[#9CA3AF]">What the agent does (recommended)</label>
                <textarea
                  id="agent-desc"
                  rows={3}
                  className={`${INPUT} mt-1`}
                  placeholder="e.g. Calls customers to reschedule appointments. Must verify name and date of birth before sharing any details."
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                />
                <p className="mt-1 text-xs text-slate-500">Each call is judged against this — the more specific, the better the verdicts.</p>
              </div>
            </div>
          </div>

          <div className={`${CARD} mt-4`}>
            <p className="mb-3 text-xs font-medium text-[#9CA3AF]">2 · Where its recorded calls live</p>
            <SourceFields form={form} setForm={setForm} />
            <FormatSetup key={formatKey} form={form} agentName={agentName} onMapping={onMapping} />
          </div>

          <div className={`${CARD} mt-4`}>
            <div className="flex items-center gap-2">
              <BookOpen className="h-4 w-4 text-slate-300" strokeWidth={1.5} />
              <p className="text-xs font-medium text-[#9CA3AF]">3 · Agent docs &amp; flow (optional, up to {MAX_FILES} files)</p>
            </div>
            <p className="mt-2 text-xs text-slate-500">
              Each call is graded against these: facts the agent states are checked against the <b>docs</b>, and the
              steps it must follow (and fields it must collect) against the <b>flow</b>. At most one flow.
            </p>

            {files.length > 0 && (
              <div className="mt-3 space-y-2">
                {files.map((f, i) => (
                  <div key={`${f.name}-${i}`} className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-white/10 bg-white/2 px-3 py-2">
                    <div className="flex min-w-0 items-center gap-2 text-sm text-[#F8FAFC]">
                      {f.kind === "flow" ? <Workflow className="h-4 w-4 shrink-0 text-[#38BDF8]" strokeWidth={1.5} /> : <FileText className="h-4 w-4 shrink-0 text-slate-300" strokeWidth={1.5} />}
                      <span className="truncate">{f.name}</span>
                      <span className="shrink-0 text-xs text-slate-500">{Math.ceil(f.text.length / 1000)}k chars</span>
                    </div>
                    <div className="flex items-center gap-2">
                      <div className="flex overflow-hidden rounded-full border border-white/12 text-xs" role="group" aria-label={`What ${f.name} is`}>
                        {(["doc", "flow"] as const).map((k) => (
                          <button
                            key={k}
                            type="button"
                            onClick={() => setKind(i, k)}
                            className={`px-3 py-1 ${f.kind === k ? "bg-white/15 text-[#F8FAFC]" : "text-[#9CA3AF] hover:text-[#F8FAFC]"}`}
                          >
                            {k === "doc" ? "Doc" : "Flow"}
                          </button>
                        ))}
                      </div>
                      <button type="button" aria-label={`Remove ${f.name}`} onClick={() => setFiles((prev) => prev.filter((_, j) => j !== i))} className="rounded-full p-1 text-slate-400 hover:bg-white/10 hover:text-[#F8FAFC]">
                        <X className="h-4 w-4" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}

            {files.length < MAX_FILES && (
              <label className="mt-3 flex cursor-pointer items-center justify-center gap-2 rounded-lg border border-dashed border-white/20 bg-white/2 px-4 py-4 text-sm text-[#9CA3AF] transition-all hover:border-white/35 hover:text-[#F8FAFC]">
                <Upload className="h-4 w-4" strokeWidth={1.5} />
                {files.length === 0 ? "Upload docs or a flow (.md, .txt, .json, .yaml)" : `Add another file (${MAX_FILES - files.length} more)`}
                <input
                  ref={fileInput}
                  type="file"
                  multiple
                  accept=".md,.txt,.text,.csv,.json,.yaml,.yml"
                  className="hidden"
                  onChange={(e) => addFiles(e.target.files)}
                />
              </label>
            )}
          </div>

          <div className="mt-5">
            <button className={BTN_PRIMARY} onClick={connect} disabled={!canConnect || busy}>
              {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <PlugZap className="h-4 w-4" />}
              {busy ? "Checking the connection…" : "Connect & load calls"}
            </button>
            <p className="mt-2 text-xs text-slate-500">
              {mapping
                ? "The connection (and the flow, if any) is checked first — nothing is saved if either fails."
                : "Detect the call format in step 2 first."}
            </p>
          </div>
        </>
      ) : (
        <>
          <div className={`${CARD} mt-6 flex flex-wrap items-center justify-between gap-4`}>
            <div className="text-sm text-[#F8FAFC]">
              <div className="flex items-center gap-2 font-medium">
                <Check className="h-4 w-4 text-[#34D399]" /> <Bot className="h-4 w-4" strokeWidth={1.5} /> {created.name} added
              </div>
              <div className="mt-1 text-xs text-[#9CA3AF]">
                {created.source.base_url}{created.source.list_path} · token saved
                {created.source.token_hint ? ` · ends …${created.source.token_hint}` : ""}. Find it later under Existing agents&apos; calls.
              </div>
              <div className="mt-1 text-xs text-[#9CA3AF]">
                {created.docs.length || created.flow
                  ? `Graded against: ${[
                      ...created.docs.map((d) => `doc ${d}`),
                      ...(created.flow ? [`flow ${created.flow.name} (${created.flow.steps} steps)`] : []),
                    ].join(" · ")}`
                  : "No docs or flow — calls are graded against the description only."}
              </div>
            </div>
            <button className={BTN} onClick={startOver}>
              <Plus className="h-4 w-4" strokeWidth={1.5} /> Add another agent
            </button>
          </div>
          <CallPicker agentId={created.agentId} />
        </>
      )}
    </AnalyzeShell>
  );
}
