"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import type { ShopAggregate } from "@/lib/shops";
import { scoreColor, scoreEmoji } from "@/lib/scoring";
import StarRating from "@/components/StarRating";

type SortKey = "overall" | "name" | "ratings" | "price";
type KindFilter = "all" | "normal" | "veggie";

export default function ShopList({ shops }: { shops: ShopAggregate[] }) {
  const [sort, setSort] = useState<SortKey>("overall");
  const [kind, setKind] = useState<KindFilter>("all");
  const [query, setQuery] = useState("");

  const filtered = useMemo(() => {
    let list = shops;
    if (query.trim()) {
      const q = query.toLowerCase();
      list = list.filter(
        (s) =>
          s.name.toLowerCase().includes(q) ||
          (s.city ?? "").toLowerCase().includes(q) ||
          s.address.toLowerCase().includes(q)
      );
    }
    if (kind !== "all") {
      list = list.filter((s) =>
        kind === "normal" ? s.overallNormal !== null : s.overallVeggie !== null
      );
    }
    const scoreOf = (s: ShopAggregate) =>
      kind === "normal" ? s.overallNormal : kind === "veggie" ? s.overallVeggie : s.overall;

    return [...list].sort((a, b) => {
      switch (sort) {
        case "name":
          return a.name.localeCompare(b.name);
        case "ratings":
          return b.ratingCount - a.ratingCount;
        case "price":
          return (a.avgPrice ?? Infinity) - (b.avgPrice ?? Infinity);
        default:
          return (scoreOf(b) ?? -1) - (scoreOf(a) ?? -1);
      }
    });
  }, [shops, sort, kind, query]);

  if (shops.length === 0) {
    return (
      <div className="rounded-xl border border-dashed border-doener-border p-12 text-center">
        <div className="text-4xl">🥙</div>
        <p className="mt-3 text-doener-cream/60">Noch keine Läden.</p>
        <Link
          href="/shops/new"
          className="mt-4 inline-block rounded-md bg-doener-gold px-4 py-2 font-semibold text-doener-bg"
        >
          Ersten Laden hinzufügen
        </Link>
      </div>
    );
  }

  return (
    <div>
      <div className="mb-4 flex flex-wrap items-center gap-3">
        <input
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Suchen…"
          className="flex-1 rounded-md border border-doener-border bg-doener-card px-3 py-2 text-sm text-doener-cream outline-none focus:border-doener-gold"
        />
        <select
          value={kind}
          onChange={(e) => setKind(e.target.value as KindFilter)}
          className="rounded-md border border-doener-border bg-doener-card px-3 py-2 text-sm text-doener-cream"
        >
          <option value="all">Alle Arten</option>
          <option value="normal">Normal 🥩</option>
          <option value="veggie">Veggie 🥬</option>
        </select>
        <select
          value={sort}
          onChange={(e) => setSort(e.target.value as SortKey)}
          className="rounded-md border border-doener-border bg-doener-card px-3 py-2 text-sm text-doener-cream"
        >
          <option value="overall">Beste zuerst</option>
          <option value="name">Name (A-Z)</option>
          <option value="ratings">Meiste Bewertungen</option>
          <option value="price">Günstigste zuerst</option>
        </select>
      </div>

      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {filtered.map((s) => (
          <Link
            key={s.id}
            href={`/shops/${s.id}`}
            className="group rounded-xl border border-doener-border bg-doener-card p-4 transition-colors hover:border-doener-gold/50"
          >
            <div className="flex items-start justify-between gap-2">
              <div className="min-w-0">
                <h3 className="truncate font-semibold text-doener-cream group-hover:text-doener-gold">
                  {s.name}
                </h3>
                <p className="truncate text-xs text-doener-cream/50">
                  {s.city ?? s.address}
                </p>
              </div>
              <span
                className="shrink-0 rounded-lg px-2 py-1 text-sm font-bold"
                style={{
                  color: scoreColor(s.overall),
                  background: `${scoreColor(s.overall)}1a`,
                }}
              >
                {s.overall !== null ? s.overall.toFixed(1) : "—"} {scoreEmoji(s.overall)}
              </span>
            </div>

            <div className="mt-3 flex items-center gap-2">
              <StarRating value={s.overall ?? 0} readOnly size={16} />
            </div>

            <div className="mt-3 flex flex-wrap gap-2 text-xs">
              {s.overallNormal !== null && (
                <span className="rounded bg-doener-meat/20 px-2 py-0.5 text-doener-meat">
                  🥩 {s.overallNormal.toFixed(1)}
                </span>
              )}
              {s.overallVeggie !== null && (
                <span className="rounded bg-doener-veggie/20 px-2 py-0.5 text-doener-veggie">
                  🥬 {s.overallVeggie.toFixed(1)}
                </span>
              )}
              {s.avgPrice !== null && (
                <span className="rounded bg-doener-border px-2 py-0.5 text-doener-cream/60">
                  {s.avgPrice.toFixed(2)} €
                </span>
              )}
              <span className="rounded bg-doener-border px-2 py-0.5 text-doener-cream/60">
                {s.ratingCount} {s.ratingCount === 1 ? "Bew." : "Bew."}
              </span>
            </div>
          </Link>
        ))}
      </div>
    </div>
  );
}
