"use client";

import Link from "next/link";
import { useEffect, useRef, useState, useTransition } from "react";
import { usePathname, useRouter } from "next/navigation";
import { Check, Settings2, UserPlus, Users } from "lucide-react";
import { RATER_COOKIE, serializeRaterSelection, type RaterGroup, type RaterSelection } from "@/lib/raterSelection";

function saveSelection(value: string | null) {
  document.cookie = value
    ? `${RATER_COOKIE}=${value}; path=/; max-age=31536000; samesite=lax`
    : `${RATER_COOKIE}=; path=/; max-age=0; samesite=lax`;
}

/** Narrow rankings, scores and statistics on every page down to one of the viewer's groups. */
export default function RaterFilterBar({ groups, selection }: { groups: RaterGroup[]; selection: RaterSelection | null }) {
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

  // Forms and account pages show no scores, and a profile always shows that one person.
  if (/^\/(account|groups|users|ratings\/new|shops\/new|shops\/discover|shops\/[^/]+\/(edit|rate))/.test(pathname)) return null;

  const active = groups.find((g) => g.id === selection?.groupId);
  const apply = (value: string | null) => {
    saveSelection(value);
    startTransition(() => router.refresh());
  };
  const toggle = (group: RaterGroup, id: string) => {
    const current = selection!.ids;
    const next = group.members.map((m) => m.id).filter((x) => (x === id ? !current.includes(x) : current.includes(x)));
    if (next.length === 0) return; // at least one person must stay selected
    apply(serializeRaterSelection(group, next));
  };

  const partial = active && selection!.ids.length < active.members.length;
  const option = "flex w-full items-center justify-between gap-2 rounded-lg px-2 py-2 text-left text-sm hover:bg-raised";

  return (
    <div ref={box} className="relative mb-4 flex justify-end sm:mb-6">
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        aria-expanded={open}
        className={`pill max-w-full ${pending ? "opacity-60" : ""}`}
        data-active={!!active}
        title="Wessen Bewertungen zählen?"
      >
        <Users size={14} className="shrink-0" />
        <span className="truncate">{active?.name ?? "Alle Bewertungen"}</span>
        {partial && <span className="shrink-0">· {selection!.ids.length} von {active.members.length}</span>}
      </button>
      {open && (
        <div className="card absolute right-0 top-full z-[900] mt-2 w-72 max-w-full p-2 shadow-xl">
          <p className="px-2 pb-2 pt-1 text-xs text-ink/50">
            {groups.length
              ? "Rankings, Scores und Statistik zählen nur diese Bewertungen."
              : "Mit einer Gruppe siehst du nur die Bewertungen deiner Leute."}
          </p>
          {groups.length > 0 && (
            <>
              <button type="button" onClick={() => apply(null)} aria-pressed={!active} className={option}>
                Alle Bewertungen {!active && <Check size={15} className="shrink-0 text-gold" />}
              </button>
              <div className="my-1 border-t border-line" />
              <ul className="max-h-72 overflow-y-auto">
                {groups.map((g) => (
                  <li key={g.id}>
                    <button
                      type="button"
                      onClick={() => apply(serializeRaterSelection(g))}
                      aria-pressed={g === active}
                      className={option}
                    >
                      <span className="truncate">{g.name}</span>
                      {g === active ? (
                        <Check size={15} className="shrink-0 text-gold" />
                      ) : (
                        <span className="shrink-0 text-xs text-ink/40">{g.members.length}</span>
                      )}
                    </button>
                    {g === active && g.members.length > 1 && (
                      <ul className="mb-1 ml-3 border-l border-line pl-1">
                        {g.members.map((m) => (
                          <li key={m.id}>
                            <label className="flex cursor-pointer items-center gap-2 rounded-lg px-2 py-1.5 text-sm text-ink/80 hover:bg-raised">
                              <input
                                type="checkbox"
                                className="accent-[#f2a93b]"
                                checked={selection!.ids.includes(m.id)}
                                onChange={() => toggle(g, m.id)}
                              />
                              <span className="truncate">{m.name}</span>
                            </label>
                          </li>
                        ))}
                      </ul>
                    )}
                  </li>
                ))}
              </ul>
              <div className="my-1 border-t border-line" />
            </>
          )}
          <Link
            href="/groups"
            onClick={() => setOpen(false)}
            className="flex items-center gap-2 rounded-lg px-2 py-2 text-sm text-gold/90 hover:bg-raised"
          >
            {groups.length ? <Settings2 size={15} /> : <UserPlus size={15} />}
            {groups.length ? "Gruppen verwalten" : "Gruppe erstellen"}
          </Link>
        </div>
      )}
    </div>
  );
}
