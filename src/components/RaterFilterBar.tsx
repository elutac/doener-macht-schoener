"use client";

import { useEffect, useRef, useState, useTransition } from "react";
import { usePathname, useRouter } from "next/navigation";
import { Check, Users } from "lucide-react";
import { RATER_COOKIE, serializeRaterSelection, type RaterOption } from "@/lib/raterSelection";

function saveSelection(ids: string[] | null) {
  const v = serializeRaterSelection(ids);
  document.cookie = v
    ? `${RATER_COOKIE}=${v}; path=/; max-age=31536000; samesite=lax`
    : `${RATER_COOKIE}=; path=/; max-age=0; samesite=lax`;
}

/** Choose whose ratings feed rankings, scores and statistics on every page. */
export default function RaterFilterBar({ users, selected }: { users: RaterOption[]; selected: string[] | null }) {
  const router = useRouter();
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  const [pending, startTransition] = useTransition();
  const box = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const close = (e: MouseEvent) => !box.current?.contains(e.target as Node) && setOpen(false);
    document.addEventListener("mousedown", close);
    return () => document.removeEventListener("mousedown", close);
  }, [open]);

  // Forms and account pages show no scores, so the filter would only be noise there.
  const hidden = /^\/(account|shops\/new|shops\/discover|shops\/[^/]+\/(edit|rate))/.test(pathname);
  if (users.length < 2 || hidden) return null;

  const isOn = (id: string) => !selected || selected.includes(id);
  const apply = (ids: string[] | null) => {
    const next = ids && ids.length > 0 && ids.length < users.length ? ids : null;
    saveSelection(next);
    startTransition(() => router.refresh());
  };
  const toggle = (id: string) => {
    const current = selected ?? users.map((u) => u.id);
    const next = current.includes(id) ? current.filter((x) => x !== id) : [...current, id];
    if (next.length === 0) return; // at least one person must stay selected
    apply(users.filter((u) => next.includes(u.id)).map((u) => u.id));
  };

  const names = selected ? users.filter((u) => selected.includes(u.id)).map((u) => u.name) : [];
  const label = !selected
    ? "Alle Bewertungen"
    : names.length <= 2
      ? `Nur ${names.join(" & ")}`
      : `${names.length} von ${users.length} Personen`;

  return (
    <div ref={box} className="relative mb-4 flex justify-end sm:mb-6">
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        aria-expanded={open}
        className={`pill flex items-center gap-1.5 ${pending ? "opacity-60" : ""}`}
        data-active={!!selected}
        title="Wessen Bewertungen zählen?"
      >
        <Users size={14} /> {label}
      </button>
      {open && (
        <div className="card absolute right-0 top-full z-[900] mt-2 w-64 p-2 shadow-xl">
          <p className="px-2 pb-2 pt-1 text-xs text-ink/50">Rankings, Scores und Statistik zählen nur diese Bewertungen.</p>
          <button
            type="button"
            onClick={() => apply(null)}
            className="flex w-full items-center justify-between rounded-lg px-2 py-2 text-left text-sm hover:bg-raised"
          >
            Alle Personen {!selected && <Check size={15} className="text-gold" />}
          </button>
          <div className="my-1 border-t border-line" />
          <ul className="max-h-72 overflow-y-auto">
            {users.map((u) => (
              <li key={u.id}>
                <label className="flex cursor-pointer items-center gap-2 rounded-lg px-2 py-2 text-sm hover:bg-raised">
                  <input type="checkbox" className="accent-[#f2a93b]" checked={isOn(u.id)} onChange={() => toggle(u.id)} />
                  <span className="truncate">{u.name}</span>
                </label>
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}
