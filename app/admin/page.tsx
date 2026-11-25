"use client";

// Admin: tenants and access tokens (admin tokens only — the backend refuses everyone else).
// A token works only for its tenant and the environments it lists; an admin token can do
// everything, including this page. A new token is shown once, right after it is created.
import Link from "next/link";
import { useEffect, useState } from "react";
import { ArrowLeft, Building2, Check, Copy, KeyRound, Loader2, Pencil, Plus, ShieldCheck, ShieldOff } from "lucide-react";

import {
  createTenant,
  createToken,
  listTenants,
  listTokens,
  renameTenant,
  revokeToken,
  updateToken,
  type ApiToken,
  type ApiTokenInput,
  type Tenant,
} from "../lib/api";
import { FALLBACK_ENVIRONMENTS, environmentLabel, environmentTone, fetchEnvironments } from "../lib/environment";

const INPUT =
  "w-full rounded-lg border border-white/12 bg-white/4 px-3 py-2 text-sm text-[#F8FAFC] placeholder:text-[#6B7280] focus:border-white/30 focus:outline-none";
const BUTTON =
  "inline-flex items-center justify-center gap-2 rounded-full border border-white/20 bg-white/4 px-4 py-2 text-sm font-medium text-[#F8FAFC] transition hover:bg-white/12 disabled:cursor-not-allowed disabled:opacity-40";
const GHOST = "inline-flex items-center gap-1.5 text-sm text-[#9CA3AF] transition hover:text-[#F8FAFC]";

const message = (e: unknown) => (e instanceof Error ? e.message : String(e));
const when = (iso: string | null) => (iso ? new Date(iso).toLocaleString() : "never");

function expiryBadge(t: ApiToken): { text: string; tone: string } | null {
  if (t.revoked_at) return { text: "revoked", tone: "border-white/20 bg-white/4 text-[#9CA3AF]" };
  if (!t.expires_at) return null;
  const days = Math.ceil((new Date(t.expires_at).getTime() - Date.now()) / 86_400_000);
  if (days <= 0) return { text: "expired", tone: "border-[#F87171]/40 bg-[#F87171]/10 text-[#F87171]" };
  return {
    text: `expires in ${days} day${days === 1 ? "" : "s"}`,
    tone: "border-[#34D399]/40 bg-[#34D399]/10 text-[#34D399]",
  };
}

export default function AdminPage() {
  const [tab, setTab] = useState<"tokens" | "tenants">("tokens");
  const [tokens, setTokens] = useState<ApiToken[]>([]);
  const [tenants, setTenants] = useState<Tenant[]>([]);
  const [environments, setEnvironments] = useState<string[]>(FALLBACK_ENVIRONMENTS);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [forbidden, setForbidden] = useState(false);
  // The token form: null = closed, "new", or the token being edited.
  const [editing, setEditing] = useState<ApiToken | "new" | null>(null);
  const [created, setCreated] = useState<{ name: string; token: string } | null>(null);
  // The Copy button shows a tick for a moment after the token reached the clipboard.
  const [copied, setCopied] = useState(false);

  const copyToken = async (token: string) => {
    try {
      await navigator.clipboard.writeText(token);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      setError("Couldn't copy automatically — select the token and copy it.");
    }
  };

  const load = async () => {
    try {
      const [tk, tn] = await Promise.all([listTokens(), listTenants()]);
      setTokens(tk.tokens);
      setTenants(tn.tenants);
    } catch (e) {
      if (message(e).startsWith("403")) setForbidden(true);
      else setError(message(e));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
    fetchEnvironments().then((r) => r && setEnvironments(r.environments));
  }, []);

  const revoke = async (t: ApiToken) => {
    if (!window.confirm(`Revoke "${t.name}"? It stops working right away. This can't be undone.`)) return;
    try {
      await revokeToken(t.id);
      await load();
    } catch (e) {
      setError(message(e));
    }
  };

  return (
    <main className="relative min-h-screen overflow-hidden bg-[#0B0B0F]">
      <header className="sticky top-0 z-50 border-b border-white/12 bg-[#0B0B0F]/70 backdrop-blur-md">
        <div className="mx-auto flex max-w-7xl items-center justify-between px-6 py-4">
          <Link href="/" className="flex items-center gap-2">
            <div className="flex h-9 w-9 items-center justify-center rounded-lg border border-white/20 bg-white/4 text-slate-200">
              <ShieldCheck className="h-5 w-5" strokeWidth={1.5} />
            </div>
            <span className="font-logo text-lg font-extrabold tracking-tight text-[#F8FAFC]">AgentShield</span>
          </Link>
          <Link
            href="/"
            className="flex items-center gap-2 rounded-full border border-white/12 bg-white/2 px-5 py-2.5 text-sm font-medium text-[#F8FAFC] backdrop-blur-md transition-all duration-300 hover:border-white/[0.16] hover:bg-white/4"
          >
            <ArrowLeft className="h-4 w-4" strokeWidth={1.5} />
            <span className="hidden sm:inline">Back</span>
          </Link>
        </div>
      </header>

      <section className="relative mx-auto max-w-4xl px-6 pb-24 pt-12">
        <h1 className="font-heading text-2xl font-medium tracking-tight text-[#F8FAFC]">Admin</h1>

        {forbidden ? (
          <p className="mt-6 rounded-lg border border-white/12 bg-white/2 px-4 py-3 text-sm text-[#9CA3AF]">
            Only an admin token can open this page.
          </p>
        ) : (
          <>
            <nav className="mt-6 flex gap-2" role="tablist">
              {(["tokens", "tenants"] as const).map((t) => (
                <button
                  key={t}
                  role="tab"
                  aria-selected={tab === t}
                  onClick={() => setTab(t)}
                  className={`rounded-lg px-3 py-1.5 text-sm transition ${
                    tab === t ? "border border-[#A78BFA]/40 bg-[#A78BFA]/15 text-[#F8FAFC]" : "text-[#9CA3AF] hover:text-[#F8FAFC]"
                  }`}
                >
                  {t === "tokens" ? "Access tokens" : "Tenants"}
                </button>
              ))}
            </nav>

            {error && (
              <div className="mt-6 rounded-lg border border-[#F87171]/40 bg-[#F87171]/10 px-4 py-3 text-sm text-[#F87171]">
                {error}
              </div>
            )}

            {created && (
              <div className="mt-6 rounded-xl border border-[#34D399]/40 bg-[#34D399]/10 p-4">
                <p className="text-sm font-medium text-[#F8FAFC]">Token for {created.name} — copy it now</p>
                <p className="mt-1 text-xs text-[#9CA3AF]">It is shown only this once. Give it to the person; they paste it on the sign-in page.</p>
                <div className="mt-3 flex items-center gap-2">
                  <code className="flex-1 overflow-x-auto rounded-lg border border-white/12 bg-black/30 px-3 py-2 text-xs text-[#F8FAFC]">
                    {created.token}
                  </code>
                  <button
                    className={copied ? BUTTON.replace("text-[#F8FAFC]", "text-[#34D399]").replace("border-white/20", "border-[#34D399]/60") : BUTTON}
                    onClick={() => copyToken(created.token)}
                    aria-live="polite"
                  >
                    {copied ? (
                      <><Check className="h-4 w-4" strokeWidth={2} /> Copied</>
                    ) : (
                      <><Copy className="h-4 w-4" strokeWidth={1.5} /> Copy</>
                    )}
                  </button>
                  <button className={GHOST} onClick={() => setCreated(null)}>Done</button>
                </div>
              </div>
            )}

            {loading ? (
              <Loader2 className="mx-auto mt-12 h-5 w-5 animate-spin text-[#9CA3AF]" strokeWidth={1.5} />
            ) : tab === "tokens" ? (
              <TokensTab tokens={tokens} onNew={() => setEditing("new")} onEdit={setEditing} onRevoke={revoke} />
            ) : (
              <TenantsTab tenants={tenants} onChanged={load} onError={setError} />
            )}
          </>
        )}
      </section>

      {editing && (
        <TokenForm
          token={editing === "new" ? null : editing}
          tenants={tenants}
          environments={environments}
          onClose={() => setEditing(null)}
          onSaved={async (newToken) => {
            setEditing(null);
            if (newToken) {
              setCopied(false);
              setCreated(newToken);
            }
            await load();
          }}
        />
      )}
    </main>
  );
}

function TokensTab({
  tokens, onNew, onEdit, onRevoke,
}: {
  tokens: ApiToken[];
  onNew: () => void;
  onEdit: (t: ApiToken) => void;
  onRevoke: (t: ApiToken) => void;
}) {
  return (
    <div className="mt-6">
      <div className="flex items-start justify-between gap-4">
        <p className="text-sm text-[#9CA3AF]">
          A token works only for its tenant and the environments it lists. Admin tokens can do everything,
          including this page.
        </p>
        <button className={`${BUTTON} shrink-0 whitespace-nowrap`} onClick={onNew}>
          <Plus className="h-4 w-4" strokeWidth={1.75} /> New token
        </button>
      </div>
      <ul className="mt-4 space-y-3">
        {tokens.length === 0 && <li className="text-sm text-[#9CA3AF]">No tokens yet.</li>}
        {tokens.map((t) => {
          const badge = expiryBadge(t);
          return (
            <li key={t.id} className={`rounded-xl border border-white/12 bg-white/2 p-4 ${t.revoked_at ? "opacity-60" : ""}`}>
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <KeyRound className="h-4 w-4 text-[#9CA3AF]" strokeWidth={1.5} />
                    <span className="font-medium text-[#F8FAFC]">{t.name}</span>
                    {t.is_admin ? (
                      <span className="rounded-full border border-[#A78BFA]/40 bg-[#A78BFA]/10 px-2 py-0.5 text-[10px] font-semibold text-[#C4B5FD]">Admin</span>
                    ) : (
                      <span className="rounded-md border border-white/12 bg-white/4 px-2 py-0.5 font-mono text-[11px] text-[#E5E7EB]">{t.tenant_name}</span>
                    )}
                    {!t.is_admin && t.environments.map((env) => (
                      <span key={env} className={`rounded-full border px-2 py-0.5 text-[10px] font-semibold ${environmentTone(env)}`}>
                        {environmentLabel(env)}
                      </span>
                    ))}
                    {badge && <span className={`rounded-full border px-2 py-0.5 text-[10px] font-semibold ${badge.tone}`}>{badge.text}</span>}
                  </div>
                  <p className="mt-2 text-xs text-[#6B7280]">
                    made {when(t.created_at)} · last used {when(t.last_used_at)}
                  </p>
                </div>
                {!t.revoked_at && (
                  <div className="flex items-center gap-4">
                    <button className={GHOST} onClick={() => onEdit(t)}>
                      <Pencil className="h-3.5 w-3.5" strokeWidth={1.5} /> Edit
                    </button>
                    <button className={GHOST} onClick={() => onRevoke(t)}>
                      <ShieldOff className="h-3.5 w-3.5" strokeWidth={1.5} /> Revoke
                    </button>
                  </div>
                )}
              </div>
            </li>
          );
        })}
      </ul>
    </div>
  );
}

function TokenForm({
  token, tenants, environments, onClose, onSaved,
}: {
  token: ApiToken | null;
  tenants: Tenant[];
  environments: string[];
  onClose: () => void;
  onSaved: (created: { name: string; token: string } | null) => void;
}) {
  const [name, setName] = useState(token?.name ?? "");
  const [isAdmin, setIsAdmin] = useState(token?.is_admin ?? false);
  const [tenantId, setTenantId] = useState<number | null>(token?.tenant_id ?? tenants[0]?.id ?? null);
  const [envs, setEnvs] = useState<string[]>(token?.environments ?? []);
  const [expires, setExpires] = useState(token?.expires_at?.slice(0, 10) ?? "");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const toggleEnv = (env: string) =>
    setEnvs((prev) => (prev.includes(env) ? prev.filter((e) => e !== env) : [...prev, env]));
  const ready = name.trim() && (isAdmin || (tenantId !== null && envs.length > 0));

  const save = async () => {
    setSaving(true);
    setError(null);
    const body: ApiTokenInput = {
      name: name.trim(), is_admin: isAdmin, tenant_id: isAdmin ? null : tenantId,
      environments: isAdmin ? [] : envs, expires_at: expires || null,
    };
    try {
      if (token) {
        await updateToken(token.id, body);
        onSaved(null);
      } else {
        const made = await createToken(body);
        onSaved({ name: made.name, token: made.token });
      }
    } catch (e) {
      setError(message(e));
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-[60] flex items-center justify-center bg-[#0B0B0F]/80 p-6 backdrop-blur-sm" onClick={onClose}>
      <div
        className="w-full max-w-md rounded-xl border border-white/12 bg-[#16131C] p-6 shadow-[0_12px_40px_rgba(0,0,0,0.5)]"
        onClick={(e) => e.stopPropagation()}
        role="dialog"
        aria-label={token ? "Edit token" : "New token"}
      >
        <h2 className="font-heading text-lg text-[#F8FAFC]">{token ? "Edit token" : "New token"}</h2>

        <label className="mt-4 block text-xs text-[#9CA3AF]">Name (who it is for)</label>
        <input className={`${INPUT} mt-1`} value={name} onChange={(e) => setName(e.target.value)} placeholder="e.g. Asha" />

        <div className="mt-4 flex gap-2">
          {[false, true].map((admin) => (
            <button
              key={String(admin)}
              onClick={() => setIsAdmin(admin)}
              className={`flex-1 rounded-lg border px-3 py-2 text-sm ${
                isAdmin === admin ? "border-[#A78BFA]/50 bg-[#A78BFA]/15 text-[#F8FAFC]" : "border-white/12 text-[#9CA3AF]"
              }`}
            >
              {admin ? "Admin" : "Tenant token"}
            </button>
          ))}
        </div>

        {isAdmin ? (
          <p className="mt-3 text-xs text-[#9CA3AF]">Same rights as you: every tenant, every environment, and this page.</p>
        ) : (
          <>
            <label className="mt-4 block text-xs text-[#9CA3AF]">Tenant</label>
            <select
              className={`${INPUT} mt-1`}
              value={tenantId ?? ""}
              onChange={(e) => setTenantId(e.target.value ? Number(e.target.value) : null)}
            >
              {tenants.map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}
            </select>
            <label className="mt-4 block text-xs text-[#9CA3AF]">Environments it can test in</label>
            <div className="mt-1 flex gap-2">
              {environments.map((env) => (
                <button
                  key={env}
                  onClick={() => toggleEnv(env)}
                  aria-pressed={envs.includes(env)}
                  className={`inline-flex items-center gap-1 rounded-full border px-3 py-1 text-xs font-semibold ${
                    envs.includes(env) ? environmentTone(env) : "border-white/12 text-[#6B7280]"
                  }`}
                >
                  {envs.includes(env) && <Check className="h-3 w-3" strokeWidth={2.5} />}
                  {environmentLabel(env)}
                </button>
              ))}
            </div>
          </>
        )}

        <label className="mt-4 block text-xs text-[#9CA3AF]">Expires on (empty = never)</label>
        <input type="date" className={`${INPUT} mt-1`} value={expires} onChange={(e) => setExpires(e.target.value)} />

        {error && <p className="mt-4 text-sm text-[#F87171]">{error}</p>}

        <div className="mt-6 flex justify-end gap-3">
          <button className={GHOST} onClick={onClose}>Cancel</button>
          <button className={BUTTON} disabled={!ready || saving} onClick={save}>
            {saving && <Loader2 className="h-4 w-4 animate-spin" strokeWidth={1.5} />}
            {token ? "Save" : "Create token"}
          </button>
        </div>
      </div>
    </div>
  );
}

function TenantsTab({
  tenants, onChanged, onError,
}: {
  tenants: Tenant[];
  onChanged: () => Promise<void>;
  onError: (message: string) => void;
}) {
  const [name, setName] = useState("");
  const [renaming, setRenaming] = useState<{ id: number; name: string } | null>(null);

  const run = async (action: () => Promise<unknown>) => {
    try {
      await action();
      await onChanged();
    } catch (e) {
      onError(message(e));
    }
  };

  return (
    <div className="mt-6">
      <p className="text-sm text-[#9CA3AF]">
        Each tenant only ever sees its own agents, test cases and reports. &ldquo;default&rdquo; holds everything
        from before tenants.
      </p>
      <div className="mt-4 flex gap-2">
        <input className={INPUT} value={name} onChange={(e) => setName(e.target.value)} placeholder="New tenant name, e.g. client_a" />
        <button
          className={BUTTON}
          disabled={!name.trim()}
          onClick={() => run(async () => { await createTenant(name.trim()); setName(""); })}
        >
          <Plus className="h-4 w-4" strokeWidth={1.75} /> Add
        </button>
      </div>
      <ul className="mt-4 space-y-2">
        {tenants.map((t) => (
          <li key={t.id} className="flex items-center justify-between gap-3 rounded-xl border border-white/12 bg-white/2 px-4 py-3">
            {renaming?.id === t.id ? (
              <div className="flex flex-1 gap-2">
                <input className={INPUT} value={renaming.name} onChange={(e) => setRenaming({ id: t.id, name: e.target.value })} />
                <button
                  className={BUTTON}
                  disabled={!renaming.name.trim()}
                  onClick={() => run(async () => { await renameTenant(t.id, renaming.name.trim()); setRenaming(null); })}
                >
                  Save
                </button>
                <button className={GHOST} onClick={() => setRenaming(null)}>Cancel</button>
              </div>
            ) : (
              <>
                <span className="flex items-center gap-2 text-sm text-[#F8FAFC]">
                  <Building2 className="h-4 w-4 text-[#9CA3AF]" strokeWidth={1.5} />
                  {t.name}
                  <span className="text-xs text-[#6B7280]">added {when(t.created_at)}</span>
                </span>
                <button className={GHOST} onClick={() => setRenaming({ id: t.id, name: t.name })}>
                  <Pencil className="h-3.5 w-3.5" strokeWidth={1.5} /> Rename
                </button>
              </>
            )}
          </li>
        ))}
      </ul>
    </div>
  );
}
