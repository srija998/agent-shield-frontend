"use client";

import { useState } from "react";
import { Download, Loader2 } from "lucide-react";
import { downloadReportPdf } from "../lib/api";

/** Downloads the run's report as a PDF: the copy kept in object storage, or one built from
 *  the run's results (and then kept) when none was saved. */
export default function ReportPdfButton({ runId }: { runId: number | string }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function download() {
    setBusy(true);
    setError(null);
    try {
      await downloadReportPdf(runId);
    } catch (e) {
      const msg = e instanceof Error ? e.message : String(e);
      setError(
        msg.startsWith("409")
          ? "The report is ready once the run finishes."
          : msg.startsWith("404")
            ? "No report found for this run."
            : `PDF download failed (${msg}).`
      );
    } finally {
      setBusy(false);
    }
  }

  return (
    <span className="inline-flex items-center gap-2">
      <button
        type="button"
        onClick={download}
        disabled={busy}
        className="inline-flex items-center gap-1.5 rounded-md border border-white/15 px-2.5 py-1 text-xs text-[#E5E7EB] transition hover:bg-white/5 disabled:opacity-50"
      >
        {busy ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Download className="h-3.5 w-3.5" strokeWidth={1.5} />}
        Download PDF
      </button>
      {error && <span className="text-[#F87171]">{error}</span>}
    </span>
  );
}
