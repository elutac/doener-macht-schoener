"use client";

import { useEffect, useId, useRef, useState } from "react";
import { Info } from "lucide-react";
import type { CategoryKey } from "@/lib/scoring";
import { formatScore } from "@/lib/scoring";
import { STAR_DESCRIPTIONS, STAR_STEPS } from "@/lib/starDescriptions";

/**
 * (i) button next to a rating category. Tap or click toggles a popover with
 * what every half star means; tapping outside or Escape closes it, so it
 * works the same on touch screens as with a mouse. The popover is placed
 * against the nearest positioned ancestor (the category row), so it never
 * runs off a narrow phone screen.
 */
export default function StarInfo({
  category,
  label,
  value = 0,
}: {
  category: CategoryKey;
  label: string;
  value?: number;
}) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLSpanElement>(null);
  const popId = useId();

  useEffect(() => {
    if (!open) return;
    const onDown = (e: PointerEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    document.addEventListener("pointerdown", onDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("pointerdown", onDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  const texts = STAR_DESCRIPTIONS[category];

  return (
    <span ref={ref} className="inline-flex align-middle">
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        aria-expanded={open}
        aria-controls={popId}
        aria-label={`Was die Sterne bei ${label} bedeuten`}
        className={`-m-1.5 ml-0 rounded-full p-1.5 transition hover:text-gold ${open ? "text-gold" : "text-ink/40"}`}
      >
        <Info size={14} />
      </button>
      {open && (
        <div
          id={popId}
          role="dialog"
          aria-label={`${label}: Bedeutung der Sterne`}
          className="absolute inset-x-0 top-full z-30 -mt-1 sm:right-auto sm:w-80 animate-fade-up rounded-xl border border-line bg-raised p-3 text-left shadow-card"
        >
          <div className="mb-2 text-xs font-semibold uppercase tracking-wider text-ink/50">{label}</div>
          <ul className="space-y-0.5 whitespace-normal">
            {[...STAR_STEPS].reverse().map((step) => {
              const active = step === value;
              return (
                <li
                  key={step}
                  className={`flex gap-2 rounded-md px-1.5 py-0.5 text-[13px] leading-snug ${
                    active ? "bg-gold-soft text-gold" : step === 2.5 ? "text-ink/90" : "text-ink/70"
                  }`}
                >
                  <span className="w-7 shrink-0 text-right font-semibold tabular-nums">{formatScore(step)}</span>
                  <span>{texts[step]}</span>
                </li>
              );
            })}
          </ul>
        </div>
      )}
    </span>
  );
}
