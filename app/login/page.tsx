"use client";

import { useState } from "react";
import { motion } from "framer-motion";
import { ArrowRight, Eye, EyeOff, ShieldCheck } from "lucide-react";

import { checkToken, safeNextPath, setToken } from "../lib/auth";

type Method = "token";

// Same floating, blurred shapes as the home page, so sign-in feels like the same app.
const shapes = [
  { size: 200, top: "-4%", left: "-4%", color: "#7C5CFF", radius: "42% 58% 70% 30% / 45% 45% 55% 55%", rotate: 12, duration: 20, delay: 0 },
  { size: 110, top: "12%", left: "80%", color: "#2DD4BF", radius: "63% 37% 30% 70% / 50% 45% 55% 50%", rotate: -10, duration: 16, delay: 1 },
  { size: 230, top: "58%", left: "72%", color: "#F472B6", radius: "37% 63% 56% 44% / 49% 56% 44% 51%", rotate: 18, duration: 24, delay: 2 },
  { size: 90, top: "70%", left: "10%", color: "#FBBF24", radius: "73% 27% 45% 55% / 39% 49% 51% 61%", rotate: -16, duration: 14, delay: 0.5 },
  { size: 70, top: "22%", left: "24%", color: "#60A5FA", radius: "48% 52% 62% 38% / 40% 62% 38% 60%", rotate: 8, duration: 12, delay: 1.5 },
  { size: 150, top: "86%", left: "44%", color: "#7C5CFF", radius: "58% 42% 40% 60% / 55% 40% 60% 45%", rotate: -12, duration: 18, delay: 1 },
];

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
    <main className="relative flex min-h-screen flex-col items-center justify-center overflow-hidden bg-[#0B0B0F] px-4 py-12">
      {shapes.map((shape, index) => (
        <motion.div
          key={index}
          aria-hidden
          className="pointer-events-none absolute"
          style={{
            width: shape.size,
            height: shape.size,
            top: shape.top,
            left: shape.left,
            borderRadius: shape.radius,
            background: `radial-gradient(circle at 30% 28%, ${shape.color}66, ${shape.color}22 40%, rgba(10,10,14,0.35) 75%)`,
            border: `1px solid ${shape.color}40`,
            boxShadow:
              "inset -10px -10px 26px rgba(0,0,0,0.4), inset 6px 6px 14px rgba(255,255,255,0.05), 0 16px 40px rgba(0,0,0,0.3)",
            filter: "blur(6px)",
          }}
          initial={{ rotate: shape.rotate }}
          animate={{ y: [0, -18, 0], x: [0, 12, 0], rotate: [shape.rotate, shape.rotate + 14, shape.rotate] }}
          transition={{ duration: shape.duration, repeat: Infinity, ease: "easeInOut", delay: shape.delay }}
        />
      ))}

      <div className="relative z-10 flex w-full flex-col items-center">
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
          Access is by token only. No valid token, no way in.
        </p>
      </div>
    </main>
  );
}
