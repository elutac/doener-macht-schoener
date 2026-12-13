import Link from "next/link";
import type { GroupStat } from "@/lib/stats";
import type { ShopAggregate } from "@/lib/shops";
import { formatEuro, formatScore, type KindFilter } from "@/lib/scoring";
import { KindChips, Medal, ScoreBadge } from "@/components/ui";

export function KindTabs({
  kind,
  hrefFor,
}: {
  kind: KindFilter;
  hrefFor: (k: KindFilter) => string;
}) {
  return (
    <div className="segmented grid grid-cols-3 sm:inline-flex">
      {(["all", "normal", "veggie"] as KindFilter[]).map((k) => (
        <Link key={k} href={hrefFor(k)} data-active={kind === k} scroll={false}>
          {k === "all" ? "Gesamt" : k === "normal" ? "🥩 Fleisch" : "🥬 Veggie"}
        </Link>
      ))}
    </div>
  );
}

/** Podium for the top 3 + list for the rest. */
export function ShopRanking({
  shops,
  showCity = true,
  limit,
}: {
  shops: Array<ShopAggregate & { score: number }>;
  showCity?: boolean;
  limit?: number;
}) {
  const list = limit ? shops.slice(0, limit) : shops;
  if (list.length === 0) {
    return <p className="rounded-2xl border border-dashed border-line p-8 text-center text-sm text-ink/45">Noch keine bewerteten Läden.</p>;
  }
  const place = (s: ShopAggregate) =>
    showCity ? (s.districtName ? `${s.districtName}, ${s.cityName}` : s.cityName) : s.districtName ?? "";

  const podium = list.slice(0, 3);
  const rest = list.slice(3);
  const order = podium.length === 3 ? [podium[1], podium[0], podium[2]] : podium;

  return (
    <div className="space-y-4">
      <div className={`grid gap-3 ${podium.length === 3 ? "sm:grid-cols-3 sm:items-end" : podium.length === 2 ? "sm:grid-cols-2" : ""}`}>
        {order.map((s) => {
          const rank = list.indexOf(s) + 1;
          return (
            <Link
              key={s.id}
              href={`/shops/${s.id}`}
              className={`card card-hover flex items-center gap-4 p-4 sm:flex-col sm:gap-0 sm:p-5 sm:text-center ${rank === 1 ? "border-gold/40 bg-gradient-to-b from-gold/10 to-card sm:pb-8 sm:pt-7" : ""} ${podium.length === 3 && rank === 1 ? "order-first sm:order-none" : ""} ${podium.length === 3 && rank === 2 ? "order-2 sm:order-none" : ""} ${podium.length === 3 && rank === 3 ? "order-3 sm:order-none" : ""}`}
            >
              <span className={rank === 1 ? "text-3xl sm:text-4xl" : "text-2xl sm:text-3xl"}>{["🥇", "🥈", "🥉"][rank - 1]}</span>
              <span className="min-w-0 flex-1 sm:flex-none">
                <span className="block truncate font-display text-lg font-semibold leading-tight sm:mt-2 sm:line-clamp-2 sm:whitespace-normal">{s.name}</span>
                <span className="mt-0.5 block truncate text-xs text-ink/45">{place(s)}<span className="sm:hidden"> · {s.ratingCount} Bew.</span></span>
              </span>
              <span className="sm:mt-3"><ScoreBadge score={s.score} size={rank === 1 ? "lg" : "md"} /></span>
              <span className="mt-2 hidden text-[11px] text-ink/40 sm:block">{s.ratingCount} Bewertungen</span>
            </Link>
          );
        })}
      </div>
      {rest.length > 0 && (
        <ol className="card divide-y divide-line overflow-hidden">
          {rest.map((s, i) => (
            <li key={s.id}>
              <Link href={`/shops/${s.id}`} className="flex items-center gap-3 px-4 py-3 transition hover:bg-raised/60">
                <Medal rank={i + 4} />
                <div className="min-w-0 flex-1">
                  <div className="truncate font-medium">{s.name}</div>
                  <div className="truncate text-xs text-ink/45">
                    {place(s)}{place(s) && " · "}{s.ratingCount} Bew.{s.avgPrice !== null && ` · ${formatEuro(s.avgPrice)}`}
                  </div>
                </div>
                <div className="hidden gap-1.5 md:flex">
                  <KindChips normal={s.overallNormal} veggie={s.overallVeggie} />
                </div>
                <ScoreBadge score={s.score} size="sm" emoji={false} />
              </Link>
            </li>
          ))}
        </ol>
      )}
    </div>
  );
}

/** Ranked table of cities or districts. */
export function GroupRanking({ groups, unit = "Läden" }: { groups: GroupStat[]; unit?: string }) {
  if (groups.length === 0) {
    return <p className="rounded-2xl border border-dashed border-line p-8 text-center text-sm text-ink/45">Noch keine Daten.</p>;
  }
  return (
    <ol className="card divide-y divide-line overflow-hidden">
      {groups.map((g, i) => (
        <li key={g.key}>
          <Link href={g.href} className="flex items-center gap-3 px-4 py-3.5 transition hover:bg-raised/60">
            {g.score !== null ? <Medal rank={i + 1} /> : <span className="w-7 text-center text-ink/30">–</span>}
            <div className="min-w-0 flex-1">
              <div className="truncate font-semibold">
                {g.name}
                {g.subtitle && <span className="ml-1.5 text-xs font-normal text-ink/40">{g.subtitle}</span>}
              </div>
              <div className="truncate text-xs text-ink/45">
                {g.ratedCount}/{g.shopCount} {unit} bewertet
                {g.best && <> · Top: <span className="text-ink/70">{g.best.name}</span> ({formatScore(g.best.score)})</>}
              </div>
            </div>
            <div className="hidden w-28 sm:block">
              <div className="h-1.5 overflow-hidden rounded-full bg-night">
                <div className="h-full rounded-full bg-gold" style={{ width: `${((g.score ?? 0) / 5) * 100}%` }} />
              </div>
            </div>
            <ScoreBadge score={g.score} size="sm" emoji={false} />
          </Link>
        </li>
      ))}
    </ol>
  );
}
