"use client";

// A pill with a small menu under it, for the page headers: the environment switcher and
// (admins only) the tenant picker. Closes on a click outside or Escape.
import { useEffect, useRef, useState } from "react";
import { Check, ChevronDown } from "lucide-react";

export type PickerOption = { value: string; label: string; dot?: string };

export default function HeaderPicker({
  name,
  title,
  icon,
  tone,
  options,
  value,
  onSelect,
}: {
  name: string; // what is picked, e.g. "Environment" (for screen readers)
  title: string;
  icon: React.ReactNode;
  tone: string; // pill colour classes
  options: PickerOption[];
  value: string;
  onSelect: (value: string) => void;
}) {
  const [open, setOpen] = useState(false);
  const box = useRef<HTMLDivElement>(null);
  const current = options.find((o) => o.value === value);

  useEffect(() => {
    if (!open) return;
    const onClick = (e: MouseEvent) => {
      if (box.current && !box.current.contains(e.target as Node)) setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    document.addEventListener("mousedown", onClick);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onClick);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  return (
    <div ref={box} className="relative shrink-0">
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-label={`${name}: ${current?.label ?? value}`}
        title={title}
        className={`inline-flex max-w-[11rem] items-center gap-1.5 whitespace-nowrap rounded-full border px-3 py-1.5 text-xs font-semibold backdrop-blur-md transition hover:brightness-125 ${tone}`}
      >
        <span className="hidden shrink-0 sm:block" aria-hidden>{icon}</span>
        <span className="truncate">{current?.label ?? value}</span>
        <ChevronDown className={`h-3.5 w-3.5 shrink-0 transition ${open ? "rotate-180" : ""}`} strokeWidth={1.75} aria-hidden />
      </button>
      {open && (
        <ul
          role="listbox"
          aria-label={name}
          className="absolute right-0 top-full z-[70] mt-2 max-h-80 min-w-[9rem] overflow-y-auto rounded-xl border border-white/12 bg-[#16131C] p-1 shadow-[0_12px_32px_rgba(0,0,0,0.5)]"
        >
          {options.map((o) => (
            <li key={o.value}>
              <button
                type="button"
                role="option"
                aria-selected={o.value === value}
                onClick={() => {
                  setOpen(false);
                  if (o.value !== value) onSelect(o.value);
                }}
                className="flex w-full items-center justify-between gap-3 whitespace-nowrap rounded-lg px-3 py-2 text-left text-sm text-[#E5E7EB] hover:bg-white/8"
              >
                <span className="flex items-center gap-2">
                  {o.dot && <span className={`h-2 w-2 rounded-full ${o.dot}`} aria-hidden />}
                  {o.label}
                </span>
                {o.value === value && <Check className="h-3.5 w-3.5 text-[#F8FAFC]" strokeWidth={2} />}
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
