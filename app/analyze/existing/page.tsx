"use client";

// Analyze real calls — EXISTING agent: pick an agent AgentShield already has, use (or
// connect / update) its call log, pick calls, analyse. New agents start on /analyze.

import { useCallback, useEffect, useMemo, useState } from "react";
import { Check, KeyRound, Loader2, PlugZap, Plus, Trash2 } from "lucide-react";
import {
  deleteCallSource,
  listAgents,
  listCallSources,
  saveCallSource,
  testCallSource,
  type Agent,
  type CallMapping,
  type CallSource,
} from "../../lib/api";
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
  headerRows,
  headersPayload,
  INPUT,
  SourceFields,
  errorText,
  type SourceForm,
} from "../_shared";

const CALL_LOG_KIND = "call_log";

export default function AnalyzeExistingAgent() {
  const [agents, setAgents] = useState<Agent[]>([]);
  const [sources, setSources] = useState<CallSource[]>([]);
  const [agentId, setAgentId] = useState<number | null>(null);
  const [editing, setEditing] = useState(false);
  const [form, setForm] = useState<SourceForm>(EMPTY_SOURCE_FORM);
  // The confirmed call format: the saved one, or a newly detected / corrected one.
  const [mapping, setMapping] = useState<CallMapping | null>(null);
  const onMapping = useCallback((m: CallMapping | null) => setMapping(m), []);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState<null | "test" | "save" | "remove">(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    Promise.all([listAgents(), listCallSources()])
      .then(([a, s]) => {
        setAgents(a.agents);
        setSources(s.call_sources);
        const q = Number(new URLSearchParams(window.location.search).get("agent"));
        if (q && a.agents.some((x) => x.id === q)) setAgentId(q);
        else if (s.call_sources.length) setAgentId(s.call_sources[0].agent_id);
      })
      .catch((e) => setError(errorText(e)))
      .finally(() => setLoading(false));
  }, []);

  const sourceByAgent = useMemo(() => new Map(sources.map((s) => [s.agent_id, s])), [sources]);
  const source = agentId !== null ? sourceByAgent.get(agentId) ?? null : null;
  const agent = agents.find((a) => a.id === agentId) ?? null;
  // Agents with a connected call log first; agents added only for call analysis never
  // appear without one (there is nothing else to do with them).
  const connected = agents.filter((a) => sourceByAgent.has(a.id));
  const others = agents.filter((a) => !sourceByAgent.has(a.id) && a.kind !== CALL_LOG_KIND);

  // Switching agent resets the form to that agent's saved connection (or a blank one).
  useEffect(() => {
    setNotice(null);
    setError(null);
    setEditing(agentId !== null && !source);
    setForm({
      name: source?.name ?? "",
      base_url: source?.base_url ?? "",
      token: "",
      list_path: source?.list_path ?? "",
      call_path: source?.call_path ?? "",
      headers: headerRows(source?.headers),
    });
    setMapping(source?.mapping ?? null);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [agentId, source?.id]);

  const input = () => ({
    name: form.name.trim(),
    base_url: form.base_url.trim(),
    token: form.token.trim() || undefined,
    list_path: form.list_path.trim(),
    call_path: form.call_path.trim(),
    headers: headersPayload(form.headers),
    mapping: mapping!,
  });
  const canSubmit =
    !!form.base_url.trim() && !!form.list_path.trim() && !!form.call_path.trim() &&
    (!!form.token.trim() || !!source?.has_token) && !!mapping;

  const test = async () => {
    if (agentId === null) return;
    setBusy("test");
    setError(null);
    setNotice(null);
    try {
      const r = await testCallSource(agentId, input());
      setNotice(`Connected — the source answered with ${r.calls_seen} recent call${r.calls_seen === 1 ? "" : "s"}.`);
    } catch (e) {
      setError(errorText(e));
    } finally {
      setBusy(null);
    }
  };

  const save = async () => {
    if (agentId === null) return;
    setBusy("save");
    setError(null);
    setNotice(null);
    try {
      const { call_source } = await saveCallSource(agentId, input());
      setSources((prev) => [call_source, ...prev.filter((s) => s.agent_id !== agentId)]);
      setEditing(false);
    } catch (e) {
      setError(errorText(e));
    } finally {
      setBusy(null);
    }
  };

  const remove = async () => {
    if (agentId === null || !source) return;
    if (!window.confirm(`Remove the call log "${source.name}" from this agent? The saved token is deleted.`)) return;
    setBusy("remove");
    setError(null);
    try {
      await deleteCallSource(agentId);
      setSources((prev) => prev.filter((s) => s.agent_id !== agentId));
      if (agent?.kind === CALL_LOG_KIND) setAgentId(null);
    } catch (e) {
      setError(errorText(e));
    } finally {
      setBusy(null);
    }
  };

  return (
    <AnalyzeShell
      title="Analyze an existing agent's calls"
      subtitle="Pick an agent AgentShield already knows, then analyse its recorded calls. Agents with a connected call log are listed first."
      action={
        <HeaderLink href="/analyze">
          <Plus className="h-4 w-4" strokeWidth={1.5} />
          Analyze a new agent
        </HeaderLink>
      }
    >
      {error && <Banner kind="error">{error}</Banner>}
      {notice && <Banner kind="ok">{notice}</Banner>}

      <div className={`${CARD} mt-6`}>
        <label htmlFor="agent" className="text-xs font-medium text-[#9CA3AF]">1 · Agent</label>
        {loading ? (
          <div className="mt-3 flex items-center gap-2 text-sm text-[#9CA3AF]"><Loader2 className="h-4 w-4 animate-spin" /> Loading agents…</div>
        ) : (
          <select id="agent" className={`${INPUT} mt-2`} value={agentId ?? ""} onChange={(e) => setAgentId(e.target.value ? Number(e.target.value) : null)}>
            <option value="">Choose an agent…</option>
            {connected.length > 0 && (
              <optgroup label="Call log connected">
                {connected.map((a) => (
                  <option key={a.id} value={a.id}>{a.name} — {sourceByAgent.get(a.id)?.name}</option>
                ))}
              </optgroup>
            )}
            {others.length > 0 && (
              <optgroup label="Other agents (connect a call log first)">
                {others.map((a) => (
                  <option key={a.id} value={a.id}>{a.name}{a.modality === "voice" ? " (voice)" : ""}</option>
                ))}
              </optgroup>
            )}
          </select>
        )}
        {!loading && !connected.length && (
          <p className="mt-2 text-xs text-slate-500">No agent has a call log connected yet — use Analyze a new agent, or pick an agent below and connect one.</p>
        )}
      </div>

      {agent && (
        <div className={`${CARD} mt-4`}>
          <p className="text-xs font-medium text-[#9CA3AF]">2 · Call log — where {agent.name}&apos;s recorded calls live</p>

          {source && !editing ? (
            <div className="mt-3 flex flex-wrap items-center justify-between gap-4">
              <div className="text-sm text-[#F8FAFC]">
                <div className="flex items-center gap-2 font-medium"><PlugZap className="h-4 w-4 text-[#34D399]" strokeWidth={1.5} />{source.name}</div>
                <div className="mt-1 text-xs text-[#9CA3AF]">
                  {source.base_url}{source.list_path} · {source.has_token ? `token saved${source.token_hint ? ` · ends …${source.token_hint}` : ""}` : "no token"}
                </div>
              </div>
              <div className="flex gap-2">
                <button className={BTN} onClick={() => setEditing(true)}>
                  <KeyRound className="h-4 w-4" strokeWidth={1.5} /> Edit / update token
                </button>
                <button className={BTN} onClick={remove} disabled={busy === "remove"}>
                  <Trash2 className="h-4 w-4" strokeWidth={1.5} /> Remove
                </button>
              </div>
            </div>
          ) : (
            <div className="mt-3">
              <SourceFields form={form} setForm={setForm} hasSavedToken={source?.has_token} />
              <FormatSetup
                key={`${agentId}:${source?.updated_at ?? "new"}`}
                form={form}
                hasSavedToken={source?.has_token}
                agentId={agentId ?? undefined}
                agentName={agent.name}
                initialMapping={source?.mapping ?? null}
                onMapping={onMapping}
              />
              <div className="mt-4 flex flex-wrap gap-2">
                <button className={BTN} onClick={test} disabled={!canSubmit || !!busy}>
                  {busy === "test" ? <Loader2 className="h-4 w-4 animate-spin" /> : <PlugZap className="h-4 w-4" strokeWidth={1.5} />}
                  Test connection
                </button>
                <button className={BTN_PRIMARY} onClick={save} disabled={!canSubmit || !!busy}>
                  {busy === "save" ? <Loader2 className="h-4 w-4 animate-spin" /> : <Check className="h-4 w-4" />}
                  Save &amp; load calls
                </button>
                {source && (
                  <button className={BTN} onClick={() => setEditing(false)} disabled={!!busy}>Cancel</button>
                )}
              </div>
            </div>
          )}
        </div>
      )}

      {agent && source && !editing && <CallPicker key={`${agent.id}:${source.updated_at}`} agentId={agent.id} />}
    </AnalyzeShell>
  );
}
