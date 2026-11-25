"use client";

// Pieces shared by the two "Analyze real calls" pages: /analyze (a new agent) and
// /analyze/existing (an agent AgentShield already has). Not a route — no page.tsx here.

import Link from "next/link";
import EnvSwitcher from "../components/EnvSwitcher";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useMemo, useState, type ReactNode } from "react";
import {
  AlertTriangle,
  ArrowLeft,
  CheckCircle2,
  ChevronDown,
  ExternalLink,
  Loader2,
  Plus,
  X,
  Lock,
  PhoneCall,
  RefreshCw,
  ScanSearch,
  ShieldCheck,
} from "lucide-react";
import {
  detectCallFormat,
  importCalls,
  listSourceCalls,
  type CallMapping,
  type CallSourceHeader,
  type DetectResult,
  type SourceCall,
} from "../lib/api";

export const CARD = "rounded-xl border border-white/12 bg-white/2 p-6 backdrop-blur-md";
export const INPUT =
  "w-full rounded-lg border border-white/12 bg-white/4 px-3 py-2 text-sm text-[#F8FAFC] placeholder:text-slate-500 focus:border-white/30 focus:outline-none";
export const BTN =
  "inline-flex items-center gap-2 rounded-full border border-white/12 bg-white/4 px-4 py-2 text-sm font-medium text-[#F8FAFC] transition-all hover:border-white/25 hover:bg-white/8 disabled:cursor-not-allowed disabled:opacity-40";
export const BTN_PRIMARY =
  "inline-flex items-center gap-2 rounded-full bg-[#F8FAFC] px-5 py-2.5 text-sm font-medium text-[#0B0B0F] transition-all hover:bg-white disabled:cursor-not-allowed disabled:opacity-40";

export const errorText = (e: unknown) => (e instanceof Error ? e.message : String(e));

/** Page shell: header with logo, an optional extra action, and Back. */
export function AnalyzeShell({
  title,
  subtitle,
  action,
  children,
}: {
  title: string;
  subtitle: string;
  action?: ReactNode;
  children: ReactNode;
}) {
  return (
    <main className="relative min-h-screen overflow-hidden bg-[#0B0B0F]">
      <header className="sticky top-0 z-50 border-b border-white/12 bg-[#0B0B0F]/70 backdrop-blur-md">
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-3 px-6 py-4">
          <Link href="/" className="flex items-center gap-2">
            <div className="flex h-9 w-9 items-center justify-center rounded-lg border border-white/20 bg-white/4 text-slate-200">
              <ShieldCheck className="h-5 w-5" strokeWidth={1.5} />
            </div>
            <span className="font-logo text-lg font-extrabold tracking-tight text-[#F8FAFC]">AgentShield</span>
          </Link>
          <div className="flex items-center gap-2">
            <EnvSwitcher />
            {action}
            <Link
              href="/"
              className="flex items-center gap-2 rounded-full border border-white/12 bg-white/2 px-5 py-2.5 text-sm font-medium text-[#F8FAFC] backdrop-blur-md transition-all duration-300 hover:border-white/[0.16] hover:bg-white/4"
            >
              <ArrowLeft className="h-4 w-4" strokeWidth={1.5} />
              <span className="hidden sm:inline">Back</span>
            </Link>
          </div>
        </div>
      </header>

      <section className="relative mx-auto max-w-5xl px-6 pb-24 pt-12">
        <div className="flex items-center gap-3">
          <div className="flex h-11 w-11 items-center justify-center rounded-lg border border-white/20 bg-white/4 text-slate-200">
            <PhoneCall className="h-5 w-5" strokeWidth={1.5} />
          </div>
          <h1 className="font-heading text-2xl font-medium tracking-tight text-[#F8FAFC]">{title}</h1>
        </div>
        <p className="mt-3 max-w-2xl text-sm leading-relaxed text-[#9CA3AF]">{subtitle}</p>
        <p className="mt-2 flex items-center gap-2 text-xs text-[#9CA3AF]">
          <Lock className="h-3.5 w-3.5" strokeWidth={1.5} />
          Personal details (names, dates of birth, phone numbers, IDs) are hidden on this server before anything is
          analysed or saved.
        </p>
        {children}
      </section>
    </main>
  );
}

/** Header link styled like Back, used for the "other" analyze page. */
export function HeaderLink({ href, children }: { href: string; children: ReactNode }) {
  return (
    <Link
      href={href}
      className="flex items-center gap-2 rounded-full border border-white/20 bg-white/6 px-5 py-2.5 text-sm font-medium text-[#F8FAFC] backdrop-blur-md transition-all duration-300 hover:border-white/35 hover:bg-white/10"
    >
      {children}
    </Link>
  );
}

export function Banner({ kind, children }: { kind: "error" | "ok"; children: ReactNode }) {
  const tone =
    kind === "error"
      ? "border-[#F87171]/30 bg-[#F87171]/10 text-[#F87171]"
      : "border-[#34D399]/30 bg-[#34D399]/10 text-[#34D399]";
  return <div className={`mt-6 rounded-lg border px-4 py-2 text-sm ${tone}`}>{children}</div>;
}

// One extra header row. `saved`: a value is already stored (a secret one shows masked).
export type HeaderRow = { name: string; value: string; saved?: boolean; secret?: boolean; hint?: string };

export type SourceForm = {
  name: string;
  base_url: string;
  token: string;
  list_path: string;
  call_path: string;
  headers: HeaderRow[];
};

export const EMPTY_SOURCE_FORM: SourceForm = { name: "", base_url: "", token: "", list_path: "", call_path: "", headers: [] };

/** Saved headers as editable rows: plain values shown, secret ones left empty (= keep). */
export const headerRows = (headers: CallSourceHeader[] | undefined): HeaderRow[] =>
  (headers ?? []).map((h) => ({ name: h.name, value: h.value ?? "", saved: true, secret: h.secret, hint: h.hint }));

/** The rows as the API expects them. An empty value keeps that header's saved value. */
export const headersPayload = (rows: HeaderRow[]): Record<string, string> =>
  Object.fromEntries(rows.filter((r) => r.name.trim()).map((r) => [r.name.trim(), r.value.trim()]));

function HeaderFields({ rows, setRows }: { rows: HeaderRow[]; setRows: (r: HeaderRow[]) => void }) {
  const update = (i: number, patch: Partial<HeaderRow>) => setRows(rows.map((r, j) => (j === i ? { ...r, ...patch } : r)));
  return (
    <div className="md:col-span-2">
      <span className="text-xs text-[#9CA3AF]">Extra headers (optional)</span>
      <p className="text-xs text-slate-500">
        Only if the platform needs more than the token — e.g. <code className="text-slate-300">X-Tenant</code> for which client,
        or an <code className="text-slate-300">X-API-Key</code>. Copy them from the request headers in your browser&apos;s DevTools.
      </p>
      <div className="mt-2 space-y-2">
        {rows.map((r, i) => (
          <div key={i} className="grid grid-cols-[minmax(0,2fr)_minmax(0,3fr)_auto] items-center gap-2">
            <input
              aria-label="Header name"
              name={`header-name-${i}`}
              autoComplete="off"
              data-1p-ignore
              data-lpignore="true"
              className={`${INPUT} font-mono`}
              placeholder="Header name, e.g. X-Tenant"
              value={r.name}
              onChange={(e) => update(i, { name: e.target.value })}
            />
            <input
              aria-label={`Value of ${r.name || "header"}`}
              name={`header-value-${i}`}
              type={r.secret ? "password" : "text"}
              autoComplete="off"
              data-1p-ignore
              data-lpignore="true"
              className={`${INPUT} font-mono`}
              placeholder={r.saved && r.secret ? `•••• saved${r.hint ? ` …${r.hint}` : ""} (leave empty to keep)` : "Value, e.g. acme-clinic"}
              value={r.value}
              onChange={(e) => update(i, { value: e.target.value })}
            />
            <button type="button" aria-label={`Remove ${r.name || "header"}`} onClick={() => setRows(rows.filter((_, j) => j !== i))} className="rounded-full p-2 text-slate-400 hover:bg-white/10 hover:text-[#F8FAFC]">
              <X className="h-4 w-4" />
            </button>
          </div>
        ))}
      </div>
      {rows.length < 10 && (
        <button type="button" onClick={() => setRows([...rows, { name: "", value: "" }])} className="mt-2 flex items-center gap-1 text-xs text-[#9CA3AF] hover:text-[#F8FAFC]">
          <Plus className="h-3.5 w-3.5" /> Add header
        </button>
      )}
    </div>
  );
}

/** Where the platform's call log is: the same fields for every platform. */
export function SourceFields({
  form,
  setForm,
  hasSavedToken,
}: {
  form: SourceForm;
  setForm: (f: SourceForm) => void;
  hasSavedToken?: boolean;
}) {
  return (
    <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
      <div className="md:col-span-2">
        <label htmlFor="cs-url" className="text-xs text-[#9CA3AF]">Base URL of the platform&apos;s API</label>
        <input id="cs-url" className={`${INPUT} mt-1`} placeholder="https://api.your-voice-platform.com" value={form.base_url} onChange={(e) => setForm({ ...form, base_url: e.target.value })} />
      </div>
      <div>
        <label htmlFor="cs-list" className="text-xs text-[#9CA3AF]">Path of the call list</label>
        <input id="cs-list" className={`${INPUT} mt-1 font-mono`} placeholder="/v1/calls?limit={limit}" value={form.list_path} onChange={(e) => setForm({ ...form, list_path: e.target.value })} />
      </div>
      <div>
        <label htmlFor="cs-call" className="text-xs text-[#9CA3AF]">Path of one call</label>
        <input id="cs-call" className={`${INPUT} mt-1 font-mono`} placeholder="/v1/calls/{id}" value={form.call_path} onChange={(e) => setForm({ ...form, call_path: e.target.value })} />
      </div>
      <p className="-mt-1 text-xs text-slate-500 md:col-span-2">
        AgentShield fills in <code className="text-slate-300">{"{id}"}</code> with each call&apos;s id and{" "}
        <code className="text-slate-300">{"{limit}"}</code> with how many calls to list.
      </p>
      <div className="md:col-span-2">
        <label htmlFor="cs-token" className="text-xs text-[#9CA3AF]">
          API token {hasSavedToken && "(leave empty to keep the saved one)"}
        </label>
        <input
          id="cs-token"
          type="password"
          autoComplete="off"
          className={`${INPUT} mt-1`}
          placeholder={hasSavedToken ? "••••••••  saved" : "Paste the Bearer token"}
          value={form.token}
          onChange={(e) => setForm({ ...form, token: e.target.value })}
        />
        <p className="mt-1 text-xs text-slate-500">Stored on the AgentShield server for this agent and never shown again.</p>
      </div>
      <HeaderFields rows={form.headers} setRows={(headers) => setForm({ ...form, headers })} />
      <div className="md:col-span-2">
        <label htmlFor="cs-name" className="text-xs text-[#9CA3AF]">Connection name (optional)</label>
        <input id="cs-name" className={`${INPUT} mt-1`} placeholder="e.g. Production call log" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />
      </div>
    </div>
  );
}

const connectionReady = (form: SourceForm, hasSavedToken?: boolean) =>
  !!form.base_url.trim() && !!form.list_path.trim() && !!form.call_path.trim() && (!!form.token.trim() || !!hasSavedToken);

/** One editable mapping path, with the platform's own path names as suggestions. */
function PathInput({
  id,
  label,
  value,
  onChange,
  suggestions,
  hint,
}: {
  id: string;
  label: string;
  value: string;
  onChange: (v: string) => void;
  suggestions: string[];
  hint?: string;
}) {
  return (
    <div>
      <label htmlFor={id} className="text-xs text-[#9CA3AF]">{label}</label>
      <input id={id} list={`${id}-list`} className={`${INPUT} mt-1 font-mono`} value={value} placeholder={hint} onChange={(e) => onChange(e.target.value)} />
      <datalist id={`${id}-list`}>
        {suggestions.map((p) => <option key={p} value={p} />)}
      </datalist>
    </div>
  );
}

/**
 * Learn the platform's call format from its own data, let the tester correct it, and show
 * a (redacted) preview. Reports the confirmed mapping to the parent — null until the
 * preview shows a readable conversation with an agent in it.
 */
export function FormatSetup({
  form,
  hasSavedToken,
  agentId,
  agentName,
  initialMapping,
  onMapping,
}: {
  form: SourceForm;
  hasSavedToken?: boolean;
  agentId?: number;
  agentName?: string;
  initialMapping?: CallMapping | null;
  onMapping: (mapping: CallMapping | null) => void;
}) {
  const [result, setResult] = useState<DetectResult | null>(null);
  const [mapping, setMapping] = useState<CallMapping | null>(initialMapping ?? null);
  const [example, setExample] = useState("");
  const [showExample, setShowExample] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  // Edits since the last preview: the tester must re-check before the mapping counts.
  const [dirty, setDirty] = useState(false);

  // Connection details changed -> whatever was detected no longer applies.
  const connKey = `${form.base_url}|${form.list_path}|${form.call_path}|${JSON.stringify(headersPayload(form.headers))}`;
  const [lastConn, setLastConn] = useState(connKey);
  useEffect(() => {
    if (connKey !== lastConn && !initialMapping) {
      setLastConn(connKey);
      setResult(null);
      setMapping(null);
      onMapping(null);
    }
  }, [connKey, lastConn, initialMapping, onMapping]);

  const run = async (withMapping: CallMapping | null) => {
    setBusy(true);
    setError(null);
    try {
      const r = await detectCallFormat({
        base_url: form.base_url.trim(),
        token: form.token.trim() || undefined,
        list_path: form.list_path.trim(),
        call_path: form.call_path.trim(),
        headers: headersPayload(form.headers),
        agent_id: agentId,
        agent_name: agentName,
        example_call: showExample && example.trim() ? example : undefined,
        mapping: withMapping ?? undefined,
      });
      setResult(r);
      const m = r.mapping.list && r.mapping.call ? (r.mapping as CallMapping) : null;
      setMapping(m);
      setDirty(false);
      onMapping(r.ok ? m : null);
      if (!r.ok && !withMapping) setShowExample(true);
    } catch (e) {
      setError(errorText(e));
      onMapping(null);
    } finally {
      setBusy(false);
    }
  };

  const edit = (next: CallMapping) => {
    setMapping(next);
    setDirty(true);
    onMapping(null);
  };
  const setList = (k: "items" | "id", v: string) => mapping && edit({ ...mapping, list: { ...mapping.list, [k]: v } });
  const setCall = (k: "turns" | "speaker" | "text", v: string) => mapping && edit({ ...mapping, call: { ...mapping.call, [k]: v } });
  const setSpeaker = (value: string, role: "agent" | "caller" | "skip") => {
    if (!mapping) return;
    const agent = mapping.call.agent_values.filter((v) => v !== value);
    const ignore = mapping.call.ignore_values.filter((v) => v !== value);
    if (role === "agent") agent.push(value);
    if (role === "skip") ignore.push(value);
    edit({ ...mapping, call: { ...mapping.call, agent_values: agent, ignore_values: ignore } });
  };

  const ready = connectionReady(form, hasSavedToken);
  const speakerValues = Array.from(new Set([
    ...(result?.speaker_values ?? []),
    ...(mapping?.call.agent_values ?? []),
    ...(mapping?.call.ignore_values ?? []),
  ]));
  const confirmed = !!result?.ok && !dirty;

  return (
    <div className="mt-4 rounded-lg border border-white/10 bg-white/2 p-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="text-sm font-medium text-[#F8FAFC]">Call format</p>
          <p className="text-xs text-slate-500">
            AgentShield reads one of the platform&apos;s calls and works out where the conversation is. Nothing is saved yet.
          </p>
        </div>
        <button className={BTN} onClick={() => run(null)} disabled={!ready || busy}>
          {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <ScanSearch className="h-4 w-4" strokeWidth={1.5} />}
          {result || initialMapping ? "Detect again" : "Detect call format"}
        </button>
      </div>

      {error && <Banner kind="error">{error}</Banner>}
      {!!result?.warnings.length && (
        <div className="mt-3 space-y-1">
          {result.warnings.map((w) => (
            <p key={w} className="flex items-center gap-2 text-xs text-[#FBBF24]"><AlertTriangle className="h-3.5 w-3.5 shrink-0" />{w}</p>
          ))}
        </div>
      )}

      {mapping && (result || initialMapping) && (
        <>
          <p className="mt-4 text-xs font-medium text-[#9CA3AF]">What AgentShield found — correct anything that&apos;s wrong</p>
          <div className="mt-2 grid grid-cols-1 gap-3 md:grid-cols-2">
            <PathInput id="m-items" label="Calls in the list response" value={mapping.list.items} hint="(top level)" onChange={(v) => setList("items", v)} suggestions={result?.suggestions.list ?? []} />
            <PathInput id="m-id" label="Call id in each list item" value={mapping.list.id} onChange={(v) => setList("id", v)} suggestions={result?.suggestions.list_item ?? []} />
            <PathInput id="m-turns" label="Conversation turns in one call" value={mapping.call.turns} hint="(top level)" onChange={(v) => setCall("turns", v)} suggestions={result?.suggestions.call ?? []} />
            <PathInput id="m-speaker" label="Speaker in each turn" value={mapping.call.speaker} onChange={(v) => setCall("speaker", v)} suggestions={result?.suggestions.turn ?? []} />
            <PathInput id="m-text" label="Spoken text in each turn" value={mapping.call.text} onChange={(v) => setCall("text", v)} suggestions={result?.suggestions.turn ?? []} />
          </div>

          {speakerValues.length > 0 && (
            <div className="mt-4">
              <p className="text-xs text-[#9CA3AF]">Who is who</p>
              <div className="mt-2 flex flex-wrap gap-3">
                {speakerValues.map((v) => {
                  const role = mapping.call.agent_values.includes(v) ? "agent" : mapping.call.ignore_values.includes(v) ? "skip" : "caller";
                  return (
                    <div key={v} className="flex items-center gap-2 rounded-lg border border-white/10 px-2 py-1">
                      <code className="text-xs text-slate-300">{v}</code>
                      <div className="flex overflow-hidden rounded-full border border-white/12 text-xs" role="group" aria-label={`Speaker ${v}`}>
                        {(["agent", "caller", "skip"] as const).map((r) => (
                          <button key={r} type="button" onClick={() => setSpeaker(v, r)} className={`px-2.5 py-0.5 ${role === r ? "bg-white/15 text-[#F8FAFC]" : "text-[#9CA3AF] hover:text-[#F8FAFC]"}`}>
                            {r === "agent" ? "Agent" : r === "caller" ? "Caller" : "Skip"}
                          </button>
                        ))}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {dirty && (
            <div className="mt-4">
              <button className={BTN} onClick={() => run(mapping)} disabled={!ready || busy}>
                {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <RefreshCw className="h-4 w-4" strokeWidth={1.5} />}
                Check again with these settings
              </button>
            </div>
          )}
        </>
      )}

      {result?.call_preview && !dirty && (
        <div className="mt-4 rounded-lg border border-white/10 bg-black/20 p-3">
          <p className="flex items-center gap-2 text-xs text-[#9CA3AF]">
            {confirmed ? <CheckCircle2 className="h-3.5 w-3.5 text-[#34D399]" /> : <AlertTriangle className="h-3.5 w-3.5 text-[#FBBF24]" />}
            Preview of call {result.call_preview.id.slice(0, 12)} · {result.call_preview.turn_count} turns
            ({result.call_preview.agent_turns} by the agent) · personal details already hidden
          </p>
          <div className="mt-2 space-y-1">
            {result.call_preview.turns.map((t, i) => (
              <p key={i} className="text-sm">
                <span className={`mr-2 text-xs font-medium ${t.role === "agent" ? "text-[#38BDF8]" : "text-[#E5E7EB]"}`}>{t.role === "agent" ? "Agent" : "Caller"}</span>
                <span className="text-[#9CA3AF]">{t.text}</span>
              </p>
            ))}
          </div>
          {result.list_preview.length > 0 && (
            <p className="mt-2 text-xs text-slate-500">Call list: found {result.list_preview.length} recent call{result.list_preview.length === 1 ? "" : "s"} (e.g. {result.list_preview[0].id.slice(0, 12)}).</p>
          )}
        </div>
      )}

      <button type="button" onClick={() => setShowExample((v) => !v)} className="mt-4 flex items-center gap-1 text-xs text-[#9CA3AF] hover:text-[#F8FAFC]">
        <ChevronDown className={`h-3.5 w-3.5 transition-transform ${showExample ? "rotate-180" : ""}`} />
        Format not detected? Paste an example call (optional)
      </button>
      {showExample && (
        <div className="mt-2">
          <textarea
            rows={5}
            className={`${INPUT} font-mono text-xs`}
            placeholder='One call as JSON, e.g. {"messages": [{"role": "assistant", "content": "Hi…"}, …]} — use fake names'
            value={example}
            onChange={(e) => setExample(e.target.value)}
          />
          <p className="mt-1 text-xs text-slate-500">Only used to learn the format, never saved. Click Detect call format after pasting.</p>
        </div>
      )}
    </div>
  );
}

// Pasted call ids: anything separated by whitespace or commas.
function parseIds(text: string): string[] {
  return text.split(/[\s,]+/).map((s) => s.trim()).filter(Boolean);
}

function when(iso: string | null): string {
  if (!iso) return "—";
  const d = new Date(iso);
  return Number.isNaN(d.getTime()) ? iso : d.toLocaleString();
}

function duration(start: string | null, end: string | null): string {
  if (!start || !end) return "";
  const s = (new Date(end).getTime() - new Date(start).getTime()) / 1000;
  if (!Number.isFinite(s) || s < 0) return "";
  return `${Math.floor(s / 60)}m ${Math.round(s % 60)}s`;
}

/** "never", or the latest verdict and how many times this call has been analysed. A
 * finished verdict links to its saved report — reading it again costs no new judging. */
function History_({ call }: { call: SourceCall }) {
  if (!call.times_analysed) return <span className="text-xs text-slate-500">never</span>;
  const tone =
    call.last_verdict === "fail"
      ? "bg-[#F87171]/15 text-[#F87171]"
      : call.last_verdict === "pass"
        ? "bg-[#34D399]/15 text-[#34D399]"
        : "bg-white/10 text-slate-300";
  const label = (
    <>
      {call.last_verdict ?? "pending"}
      {call.times_analysed > 1 ? ` · ${call.times_analysed}×` : ""}
    </>
  );
  if (!call.last_run_id) {
    return <span className={`rounded-full px-2 py-0.5 text-xs font-medium ${tone}`}>{label}</span>;
  }
  return (
    <Link
      href={`/dashboard?run=${call.last_run_id}`}
      onClick={(e) => e.stopPropagation()}
      title="Open the saved report (no new analysis)"
      className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-xs font-medium underline-offset-2 hover:underline ${tone}`}
    >
      {label}
      <ExternalLink className="h-3 w-3" strokeWidth={2} />
    </Link>
  );
}

/** Recent calls from the agent's call source, pick some (or paste ids), Analyze. */
export function CallPicker({ agentId, step = 3 }: { agentId: number; step?: number }) {
  const router = useRouter();
  const [calls, setCalls] = useState<SourceCall[]>([]);
  const [selected, setSelected] = useState<string[]>([]);
  const [pasted, setPasted] = useState("");
  const [busy, setBusy] = useState<null | "calls" | "import">(null);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setBusy("calls");
    setError(null);
    try {
      const { calls: list } = await listSourceCalls(agentId);
      setCalls(list);
    } catch (e) {
      setCalls([]);
      setError(errorText(e));
    } finally {
      setBusy(null);
    }
  }, [agentId]);

  useEffect(() => {
    setSelected([]);
    setPasted("");
    load();
  }, [load]);

  const chosen = useMemo(() => Array.from(new Set([...selected, ...parseIds(pasted)])), [selected, pasted]);
  const toggle = (id: string) =>
    setSelected((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));
  const allSelected = calls.length > 0 && calls.every((c) => selected.includes(c.id));

  const analyze = async () => {
    if (!chosen.length) return;
    setBusy("import");
    setError(null);
    try {
      const { run_id } = await importCalls(agentId, chosen);
      router.push(`/dashboard?run=${run_id}`);
    } catch (e) {
      setError(errorText(e));
      setBusy(null);
    }
  };

  return (
    <div className={`${CARD} mt-4`}>
      <div className="flex items-center justify-between gap-3">
        <p className="text-xs font-medium text-[#9CA3AF]">{step} · Pick calls to analyse</p>
        <button className={BTN} onClick={load} disabled={!!busy}>
          <RefreshCw className={`h-4 w-4 ${busy === "calls" ? "animate-spin" : ""}`} strokeWidth={1.5} /> Refresh
        </button>
      </div>
      {error && <Banner kind="error">{error}</Banner>}

      {busy === "calls" && !calls.length ? (
        <div className="mt-4 flex items-center gap-2 text-sm text-[#9CA3AF]"><Loader2 className="h-4 w-4 animate-spin" /> Loading recent calls…</div>
      ) : calls.length ? (
        <div className="mt-4 overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="text-xs text-[#9CA3AF]">
              <tr className="border-b border-white/10">
                <th className="py-2 pr-3">
                  <input type="checkbox" aria-label="Select all calls" checked={allSelected} onChange={() => setSelected(allSelected ? [] : calls.map((c) => c.id))} />
                </th>
                <th className="py-2 pr-3 font-medium">Started</th>
                <th className="py-2 pr-3 font-medium">Flow</th>
                <th className="py-2 pr-3 font-medium">Status</th>
                <th className="py-2 pr-3 font-medium">Transport</th>
                <th className="py-2 pr-3 font-medium">Analysed before</th>
                <th className="py-2 font-medium">Call id</th>
              </tr>
            </thead>
            <tbody>
              {calls.map((c) => (
                <tr
                  key={c.id}
                  onClick={() => toggle(c.id)}
                  className={`cursor-pointer border-b border-white/5 text-[#E5E7EB] hover:bg-white/4 ${selected.includes(c.id) ? "bg-white/6" : ""}`}
                >
                  <td className="py-2 pr-3">
                    <input type="checkbox" aria-label={`Select call ${c.id}`} checked={selected.includes(c.id)} onChange={() => toggle(c.id)} onClick={(e) => e.stopPropagation()} />
                  </td>
                  <td className="whitespace-nowrap py-2 pr-3">
                    {when(c.started_at)}
                    <span className="ml-2 text-xs text-slate-500">{duration(c.started_at, c.ended_at)}</span>
                  </td>
                  <td className="py-2 pr-3">{c.flow ?? "—"}{c.flow_version ? <span className="text-slate-500"> v{c.flow_version}</span> : null}</td>
                  <td className="py-2 pr-3">{c.disposition || c.status || "—"}</td>
                  <td className="py-2 pr-3">{c.transport ?? "—"}</td>
                  <td className="py-2 pr-3"><History_ call={c} /></td>
                  <td className="py-2 font-mono text-xs text-slate-400">{c.id.slice(0, 8)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <p className="mt-4 text-sm text-[#9CA3AF]">No calls listed. Refresh, or paste call ids below.</p>
      )}

      <div className="mt-5">
        <label htmlFor="paste-ids" className="text-xs text-[#9CA3AF]">Or paste call ids (one per line or comma-separated)</label>
        <textarea id="paste-ids" rows={2} className={`${INPUT} mt-1 font-mono`} value={pasted} onChange={(e) => setPasted(e.target.value)} />
      </div>

      <div className="mt-5 flex flex-wrap items-center gap-4">
        <button className={BTN_PRIMARY} onClick={analyze} disabled={!chosen.length || !!busy}>
          {busy === "import" ? <Loader2 className="h-4 w-4 animate-spin" /> : <ShieldCheck className="h-4 w-4" />}
          {busy === "import"
            ? "Fetching & hiding personal details…"
            : chosen.length
              ? `Analyze ${chosen.length} call${chosen.length === 1 ? "" : "s"}`
              : "Analyze calls"}
        </button>
        <span className="text-xs text-[#9CA3AF]">{chosen.length} selected</span>
      </div>
      {calls.some((c) => c.last_run_id && chosen.includes(c.id)) && (
        <p className="mt-3 text-xs text-[#9CA3AF]">
          Some selected calls were analysed before — Analyze judges them again. To just read
          the earlier result, click its badge under &ldquo;Analysed before&rdquo;.
        </p>
      )}
    </div>
  );
}
