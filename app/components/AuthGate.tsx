"use client";

// Wraps every page (app/layout.tsx). On first load it asks the backend whether the stored
// API token is accepted; if not, it sends the user to /login. When the backend runs with
// auth off, everyone gets straight in. The backend still checks the token on every call —
// this only decides which screen to show.
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { LogOut } from "lucide-react";

import { checkToken, clearToken, getToken, redirectToLogin } from "../lib/auth";

type GateState = "checking" | "open" | "signed-in";

export default function AuthGate({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const onLogin = pathname === "/login";
  const [state, setState] = useState<GateState>("checking");

  useEffect(() => {
    if (onLogin) return;
    let cancelled = false;
    checkToken(getToken()).then((status) => {
      if (cancelled) return;
      if (status.state === "unauthorized") {
        clearToken();
        redirectToLogin();
      } else if (status.state === "ok" && status.authEnabled) {
        setState("signed-in");
      } else {
        // Auth off, or backend unreachable: show the page; it reports its own API errors.
        setState("open");
      }
    });
    return () => {
      cancelled = true;
    };
  }, [onLogin]);

  if (onLogin) return <>{children}</>;
  if (state === "checking") {
    return (
      <div className="flex min-h-screen items-center justify-center text-sm text-[#9CA3AF]" role="status">
        Checking access…
      </div>
    );
  }

  return (
    <>
      {children}
      {state === "signed-in" && (
        <button
          type="button"
          onClick={() => {
            clearToken();
            window.location.assign("/login");
          }}
          className="fixed bottom-4 right-4 z-50 inline-flex items-center gap-1.5 rounded-lg border border-white/12 bg-[#0B0B0F]/80 px-3 py-1.5 text-xs text-[#9CA3AF] backdrop-blur-md transition hover:border-white/25 hover:text-[#F8FAFC]"
        >
          <LogOut className="h-3.5 w-3.5" strokeWidth={1.75} />
          Sign out
        </button>
      )}
    </>
  );
}
