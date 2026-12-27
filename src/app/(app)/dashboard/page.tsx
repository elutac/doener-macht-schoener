import type { Metadata } from "next";
import Link from "next/link";
import { prisma } from "@/lib/db";
import { LIVE_RATING } from "@/lib/softDelete";
import { getShopAggregates } from "@/lib/shops";
import { getRaterFilter } from "@/lib/raterFilter";
import { ratingWhere } from "@/lib/raterSelection";
import { cityStats, rankGroups, rankShops } from "@/lib/stats";
import { average, averagePerVoter, CATEGORIES, formatEuro, formatScore, type CategoryKey } from "@/lib/scoring";
import { CHART, chartUserColors, MAX_CHART_RATERS, userColor } from "@/lib/chartTheme";
import { topRaters } from "@/lib/raters";
import { consumptionBreakdown } from "@/lib/consumption";
import { EmptyState, PageHeader, SectionTitle, StatTile } from "@/components/ui";
import DashboardCharts from "./DashboardCharts";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Statistik" };

export default async function DashboardPage({ searchParams }: { searchParams: Promise<{ city?: string }> }) {
  const { city: citySlug } = await searchParams;
  const raters = await getRaterFilter();
  const users = raters.users;
  const [allShops, allRatings] = await Promise.all([
    getShopAggregates(undefined, raters.ids),
    prisma.rating.findMany({ where: { ...LIVE_RATING, ...ratingWhere(raters.ids) }, include: { user: { select: { name: true } }, shop: { select: { id: true, name: true, city: { select: { slug: true } } } } } }),
  ]);
  const cityList = [...new Map(allShops.map((s) => [s.citySlug, s.cityName])).entries()].sort((a, b) => a[1].localeCompare(b[1]));
  const shops = citySlug ? allShops.filter((s) => s.citySlug === citySlug) : allShops;
  const ratings = citySlug ? allRatings.filter((r) => r.shop.city.slug === citySlug) : allRatings;
  const raterNames = users.map((u) => u.name);
  const cityName = cityList.find(([s]) => s === citySlug)?.[1];

  const filterBar = cityList.length > 1 && (
    <div className="scroll-row">
      <Link href="/dashboard" className="pill" data-active={!citySlug}>Alle Städte</Link>
      {cityList.map(([s, n]) => (
        <Link key={s} href={`/dashboard?city=${s}`} className="pill" data-active={citySlug === s}>{n}</Link>
      ))}
    </div>
  );

  if (ratings.length === 0) {
    return (
      <div className="space-y-6">
        <PageHeader eyebrow="Zahlen, bitte" title="Statistik" />
        {filterBar}
        <EmptyState emoji="📊" title="Noch keine Bewertungen" text="Sobald ihr bewertet, gibt's hier Diagramme und Bestenlisten." />
      </div>
    );
  }

  const ranked = rankShops(shops);
  const prices = ratings.map((r) => r.priceEuro).filter((p): p is number => p !== null);
  const bestValue = ranked
    .filter((s) => s.score >= 3.5 && s.avgPrice !== null)
    .sort((a, b) => b.score / b.avgPrice! - a.score / a.avgPrice!)[0];

  // One vote per person and shop, like the shop scores.
  const perVisitor = (r: (typeof ratings)[number]) => `${r.shopId}:${r.userId}`;
  const catAvg = (pred: (r: (typeof ratings)[number]) => boolean) => {
    const rs = ratings.filter(pred);
    return Object.fromEntries(CATEGORIES.map((c) => [c.key, averagePerVoter(rs, perVisitor, (r) => r[c.key])]));
  };
  const kindSeries = [
    ratings.some((r) => r.kind === "normal") && { key: "normal", name: "Fleisch 🥩", color: CHART.normal, values: catAvg((r) => r.kind === "normal") },
    ratings.some((r) => r.kind === "veggie") && { key: "veggie", name: "Veggie 🥬", color: CHART.veggie, values: catAvg((r) => r.kind === "veggie") },
  ].filter(Boolean) as Array<{ key: string; name: string; color: string; values: Record<string, number | null> }>;
  const activeRaters = raterNames.filter((n) => ratings.some((r) => r.user.name === n));
  const chartRaters = topRaters(activeRaters, (n) => ratings.filter((r) => r.user.name === n).length, MAX_CHART_RATERS);
  const chartColors = chartUserColors(chartRaters, raterNames);
  const userSeries = chartRaters.map((n) => ({ key: n, name: n, color: chartColors.get(n)!, values: catAvg((r) => r.user.name === n) }));

  const cityBars = rankGroups(cityStats(allShops))
    .filter((g) => g.score !== null)
    .map((g) => ({ name: g.name, score: g.score!, shops: g.ratedCount }));

  const scatter = ranked
    .filter((s) => s.avgPrice !== null)
    .map((s) => ({ name: s.name, price: s.avgPrice!, overall: s.score }));

  const monthKeys = [...new Set(ratings.map((r) => r.visitedAt.toISOString().slice(0, 7)))].sort();
  const monthly: Array<{ month: string; count: number }> = [];
  if (monthKeys.length) {
    // Fill gaps so the time axis is continuous.
    const [y0, m0] = monthKeys[0].split("-").map(Number);
    const [y1, m1] = monthKeys[monthKeys.length - 1].split("-").map(Number);
    for (let y = y0, m = m0; y < y1 || (y === y1 && m <= m1); m === 12 ? (y++, (m = 1)) : m++) {
      const key = `${y}-${String(m).padStart(2, "0")}`;
      monthly.push({
        month: new Date(y, m - 1).toLocaleDateString("de-DE", { month: "short", year: "2-digit" }),
        count: ratings.filter((r) => r.visitedAt.toISOString().startsWith(key)).length,
      });
    }
  }

  // Where the raters disagree most (same shop + kind rated by 2+ people: highest vs. lowest).
  const pairs = new Map<string, typeof ratings>();
  for (const r of ratings) {
    const k = `${r.shop.id}:${r.kind}`;
    pairs.set(k, [...(pairs.get(k) ?? []), r]);
  }
  const disagreements = [...pairs.values()]
    .filter((rs) => rs.length >= 2)
    .map((rs) => {
      const sorted = [...rs].sort((a, b) => b.overall - a.overall);
      return { shop: rs[0].shop, kind: rs[0].kind, hi: sorted[0], lo: sorted[sorted.length - 1], diff: sorted[0].overall - sorted[sorted.length - 1].overall };
    })
    .sort((a, b) => b.diff - a.diff);
  const agreement = disagreements.length
    ? Math.max(0, 100 - (disagreements.reduce((a, d) => a + d.diff, 0) / disagreements.length / 4) * 100)
    : null;

  const perUser = activeRaters.map((n) => {
    const rs = ratings.filter((r) => r.user.name === n);
    return { id: rs[0].userId, name: n, count: rs.length, avg: average(rs.map((r) => r.overall)), veggie: rs.filter((r) => r.kind === "veggie").length };
  });

  const eaten = consumptionBreakdown(ratings);
  const eatenStated = ratings.length - eaten.unset;

  const board = (label: string, key?: CategoryKey, kind?: "normal" | "veggie") => ({
    label,
    entries: (key ? rankShops(shops, "all", key) : rankShops(shops, kind)).slice(0, 3),
  });
  const boards = [
    board("Bester Fleisch 🥩", undefined, "normal"),
    board("Bester Veggie 🥬", undefined, "veggie"),
    ...CATEGORIES.map((c) => board(`${c.emoji} ${c.label}`, c.key)),
  ];

  return (
    <div className="space-y-8">
      <PageHeader eyebrow="Zahlen, bitte" title={cityName ? `Statistik · ${cityName}` : "Statistik"} subtitle="Alles, was man über eure Döner-Gewohnheiten wissen muss." />
      {filterBar}

      <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
        <StatTile label="Bewertungen" value={ratings.length} hint={`${shops.length} Läden`} />
        <StatTile label="Ø Gesamt" value={formatScore(averagePerVoter(ratings, perVisitor, (r) => r.overall), 2)} hint="eine Stimme pro Person und Laden" />
        <StatTile label="Ø Preis" value={formatEuro(averagePerVoter(ratings, perVisitor, (r) => r.priceEuro))} hint={prices.length ? `${formatEuro(Math.min(...prices))} – ${formatEuro(Math.max(...prices))}` : undefined} />
        <StatTile
          label="Einigkeit"
          value={agreement === null ? "–" : `${Math.round(agreement)} %`}
          hint={agreement === null ? "noch keine gemeinsamen Läden" : `${disagreements.length} gemeinsam bewertet`}
        />
      </div>

      {bestValue && (
        <Link href={`/shops/${bestValue.id}`} className="card card-hover flex items-center gap-4 border-gold/30 bg-gradient-to-r from-gold/10 to-card p-5">
          <span className="text-3xl">💎</span>
          <div className="min-w-0">
            <div className="eyebrow">Bestes Preis-Leistungs-Verhältnis</div>
            <div className="truncate font-display text-xl font-semibold">{bestValue.name}</div>
            <div className="text-sm text-ink/55">{formatScore(bestValue.score)} ⭐ für {formatEuro(bestValue.avgPrice)} · {bestValue.cityName}</div>
          </div>
        </Link>
      )}

      <DashboardCharts
        categories={[...CATEGORIES]}
        kindSeries={kindSeries}
        userSeries={userSeries}
        userSeriesLimited={activeRaters.length > chartRaters.length}
        cityBars={citySlug ? [] : cityBars}
        scatter={scatter}
        monthly={monthly}
      />

      {eatenStated > 0 && (
        <section>
          <SectionTitle>Vor Ort, Mitnahme, Lieferung</SectionTitle>
          <div className="grid grid-cols-3 gap-3">
            {eaten.stats.map((c) => (
              <div key={c.key} className="card p-4">
                <div className="text-sm text-ink/60">
                  <span className="mr-1">{c.emoji}</span>
                  {c.label}
                </div>
                <div className="mt-1 font-display text-2xl font-bold tabular-nums text-gold">{formatScore(c.avgOverall, 2)}</div>
                <div className="text-xs text-ink/50">
                  {c.count} {c.count === 1 ? "Bewertung" : "Bewertungen"}
                  {c.avgPrice !== null && <> · Ø {formatEuro(c.avgPrice)}</>}
                </div>
              </div>
            ))}
          </div>
          {eaten.unset > 0 && (
            <p className="mt-2 text-xs text-ink/40">
              {eaten.unset} {eaten.unset === 1 ? "Bewertung" : "Bewertungen"} ohne Angabe
            </p>
          )}
        </section>
      )}

      <div className="grid gap-6 lg:grid-cols-2">
        <section>
          <SectionTitle>Bewerter</SectionTitle>
          <div className="grid gap-3 sm:grid-cols-2">
            {perUser.map((u) => (
              <Link key={u.id} href={`/users/${u.id}`} className="card card-hover flex items-center gap-4 p-4">
                <span className="flex h-12 w-12 items-center justify-center rounded-full text-lg font-bold text-night" style={{ background: userColor(u.name, raterNames) }}>
                  {u.name.slice(0, 1)}
                </span>
                <div>
                  <div className="font-semibold">{u.name}</div>
                  <div className="text-xs text-ink/50">{u.count} Bewertungen · {u.veggie} veggie</div>
                  <div className="text-xs text-ink/50">vergibt im Schnitt <span className="font-semibold text-gold">{formatScore(u.avg, 2)}</span></div>
                </div>
              </Link>
            ))}
          </div>
        </section>
        <section>
          <SectionTitle>Größte Meinungsverschiedenheiten</SectionTitle>
          {disagreements.length === 0 ? (
            <p className="rounded-2xl border border-dashed border-line p-6 text-center text-sm text-ink/45">Bewertet denselben Laden, um euch zu vergleichen.</p>
          ) : (
            <ul className="card divide-y divide-line overflow-hidden">
              {disagreements.slice(0, 5).map((d) => (
                <li key={`${d.shop.id}${d.kind}`}>
                  <Link href={`/shops/${d.shop.id}`} className="flex items-center gap-3 px-4 py-3 hover:bg-raised/60">
                    <div className="min-w-0 flex-1">
                      <div className="truncate font-medium">{d.shop.name} <span className="text-xs">{d.kind === "veggie" ? "🥬" : "🥩"}</span></div>
                      <div className="text-xs text-ink/50">
                        {d.hi.user.name} {formatScore(d.hi.overall)} · {d.lo.user.name} {formatScore(d.lo.overall)}
                      </div>
                    </div>
                    <span className={`chip ${d.diff >= 1 ? "!text-meat" : ""}`}>Δ {formatScore(d.diff)}</span>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>

      <section>
        <SectionTitle>Bestenlisten</SectionTitle>
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {boards.map((b) => (
            <div key={b.label} className="card p-4">
              <h3 className="mb-2 text-sm font-semibold text-ink/80">{b.label}</h3>
              {b.entries.length === 0 ? (
                <p className="text-xs text-ink/40">Keine Daten</p>
              ) : (
                <ol className="space-y-1.5">
                  {b.entries.map((e, i) => (
                    <li key={e.id} className="flex items-center justify-between gap-2 text-sm">
                      <Link href={`/shops/${e.id}`} className="truncate text-ink/80 hover:text-gold">{["🥇", "🥈", "🥉"][i]} {e.name}</Link>
                      <span className="font-semibold tabular-nums text-gold">{formatScore(e.score)}</span>
                    </li>
                  ))}
                </ol>
              )}
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
