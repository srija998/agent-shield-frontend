"use client";

// Wraps every page (app/layout.tsx). On first load it asks the backend whether the stored
// API token is accepted; if not, it sends the user to /login. When the backend runs with
// auth off, everyone gets straight in. The backend still checks the token on every call —
// this only decides which screen to show.
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { LogOut, Settings } from "lucide-react";

import { checkToken, clearToken, getToken, redirectToLogin } from "../lib/auth";

type GateState = "checking" | "open" | "signed-in";

export default function AuthGate({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const onLogin = pathname === "/login";
  const [state, setState] = useState<GateState>("checking");
  // Admins (and everyone when auth is off) get a link to the Admin page.
  const [isAdmin, setIsAdmin] = useState(false);

  useEffect(() => {
    if (onLogin) return;
    let cancelled = false;
    checkToken(getToken()).then((status) => {
      if (cancelled) return;
      if (status.state === "ok") setIsAdmin(!!status.isAdmin);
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

  const pill =
    "inline-flex items-center gap-2 rounded-full border border-white/20 bg-[#16131C]/90 px-4 py-2 text-sm font-medium text-[#E5E7EB] shadow-[0_8px_24px_rgba(0,0,0,0.45)] backdrop-blur-md transition hover:border-[#A78BFA]/60 hover:text-white";

  return (
    <>
      {children}
      <div className="fixed bottom-5 right-5 z-50 flex items-center gap-2">
      {isAdmin && pathname !== "/admin" && (
        <Link href="/admin" className={pill}>
          <Settings className="h-4 w-4" strokeWidth={1.75} />
          Admin
        </Link>
      )}
      {state === "signed-in" && (
        <button
          type="button"
          onClick={() => {
            clearToken();
            window.location.assign("/login");
          }}
          className={pill}
        >
          <LogOut className="h-4 w-4" strokeWidth={1.75} />
          Sign out
        </button>
      )}
      </div>
    </>
  );
}
