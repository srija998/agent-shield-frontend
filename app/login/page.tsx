"use client";

import { useState } from "react";
import { ArrowRight, Eye, EyeOff, ShieldCheck } from "lucide-react";

import { checkToken, safeNextPath, setToken } from "../lib/auth";

type Method = "token";

export default function LoginPage() {
  const [method, setMethod] = useState<Method>("token");
  const [token, setTokenValue] = useState("");
  const [show, setShow] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    const value = token.trim();
    if (!value) {
      setError("Paste your access token.");
      return;
    }
    setBusy(true);
    setError(null);
    const status = await checkToken(value);
    setBusy(false);
    if (status.state === "unauthorized") {
      setError("That token isn't valid. Check it, or ask DevOps for a new one.");
      return;
    }
    if (status.state === "unreachable") {
      setError(`Can't reach the AgentShield API (${status.message}).`);
      return;
    }
    setToken(value);
    const next = new URLSearchParams(window.location.search).get("next");
    window.location.assign(safeNextPath(next));
  }

  return (
    <main className="flex min-h-screen flex-col items-center justify-center px-4 py-12">
      <div className="mb-8 flex items-center gap-2.5">
        <div className="flex h-10 w-10 items-center justify-center rounded-lg border border-white/20 bg-white/4 text-slate-200">
          <ShieldCheck className="h-5 w-5" strokeWidth={1.5} />
        </div>
        <h1 className="font-logo text-3xl font-extrabold tracking-tight text-[#E5E7EB]">AgentShield</h1>
      </div>

      <form
        onSubmit={onSubmit}
        noValidate
        className="w-full max-w-sm rounded-2xl border border-white/10 bg-[#16131C]/90 p-6 shadow-[0_20px_60px_rgba(0,0,0,0.45)] backdrop-blur-md"
      >
        <label htmlFor="auth-method" className="mb-2 block text-xs font-medium uppercase tracking-[0.14em] text-[#9CA3AF]">
          Method
        </label>
        <select
          id="auth-method"
          value={method}
          onChange={(e) => setMethod(e.target.value as Method)}
          className="mb-6 w-full rounded-lg border border-white/8 bg-[#0B0B0F] px-3 py-2.5 text-sm text-[#F8FAFC] outline-none focus:border-[#A78BFA]/60"
        >
          <option value="token">Token</option>
        </select>

        <label htmlFor="auth-token" className="mb-2 block text-xs font-medium uppercase tracking-[0.14em] text-[#9CA3AF]">
          Token
        </label>
        <div className="relative mb-2">
          <input
            id="auth-token"
            type={show ? "text" : "password"}
            value={token}
            onChange={(e) => setTokenValue(e.target.value)}
            placeholder="Paste your access token"
            autoComplete="off"
            spellCheck={false}
            autoFocus
            aria-invalid={error ? true : undefined}
            aria-describedby={error ? "auth-error" : undefined}
            className="w-full rounded-lg border border-[#A78BFA]/40 bg-[#0B0B0F] py-2.5 pl-3 pr-10 font-mono text-sm text-[#F8FAFC] outline-none placeholder:text-[#6B7280] focus:border-[#A78BFA] focus:ring-2 focus:ring-[#A78BFA]/25"
          />
          <button
            type="button"
            onClick={() => setShow((s) => !s)}
            aria-label={show ? "Hide token" : "Show token"}
            className="absolute inset-y-0 right-0 flex w-10 items-center justify-center text-[#9CA3AF] hover:text-[#F8FAFC]"
          >
            {show ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
          </button>
        </div>

        <p id="auth-error" role="alert" className="min-h-5 text-xs text-[#F87171]">
          {error}
        </p>

        <button
          type="submit"
          disabled={busy}
          className="mt-3 inline-flex w-full items-center justify-center gap-2 rounded-lg bg-gradient-to-b from-[#C084FC] to-[#9F6BE8] py-2.5 text-sm font-semibold text-[#1A1023] shadow-[0_8px_24px_rgba(168,85,247,0.35)] transition hover:brightness-110 disabled:cursor-wait disabled:opacity-70"
        >
          {busy ? "Checking…" : "Sign in"}
          {!busy && <ArrowRight className="h-4 w-4" />}
        </button>
      </form>

      <p className="mt-6 max-w-sm text-center text-xs text-[#6B7280]">
        Don&apos;t have a token? Ask your DevOps team to create one for you.
      </p>
    </main>
  );
}
