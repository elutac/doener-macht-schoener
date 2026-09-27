import { prisma } from "@/lib/db";
import { getShopAggregates } from "@/lib/shops";
import { CATEGORIES, average } from "@/lib/scoring";
import DashboardCharts from "./DashboardCharts";

export const dynamic = "force-dynamic";

export default async function DashboardPage() {
  const shops = await getShopAggregates();
  const ratings = await prisma.rating.findMany({ include: { user: true } });

  const rated = shops.filter((s) => s.overall !== null);
  const totalRatings = ratings.length;
  const avgOverall = average(rated.map((s) => s.overall as number));

  const best = [...rated].sort((a, b) => (b.overall ?? 0) - (a.overall ?? 0))[0];

  // Cheapest shop that is still "good" (overall >= 4)
  const goodWithPrice = rated.filter(
    (s) => (s.overall ?? 0) >= 4 && s.avgPrice !== null
  );
  const bestValue =
    [...goodWithPrice].sort((a, b) => (a.avgPrice ?? 0) - (b.avgPrice ?? 0))[0] ?? null;

  // Per-category averages, overall + split by kind
  const catFor = (kindPredicate: (kind: string) => boolean) =>
    CATEGORIES.map((c) => {
      const vals = ratings
        .filter((r) => kindPredicate(r.kind))
        .map((r) => r[c.key as keyof typeof r] as number);
      return { category: c.label, value: average(vals) ?? 0 };
    });

  const radarAll = CATEGORIES.map((c) => ({
    category: c.label,
    normal: average(
      ratings.filter((r) => r.kind === "normal").map((r) => r[c.key as keyof typeof r] as number)
    ) ?? 0,
    veggie: average(
      ratings.filter((r) => r.kind === "veggie").map((r) => r[c.key as keyof typeof r] as number)
    ) ?? 0,
  }));

  // Elias vs Johanna per category
  const userNames = [...new Set(ratings.map((r) => r.user.name))];
  const userRadar = CATEGORIES.map((c) => {
    const row: Record<string, number | string> = { category: c.label };
    for (const name of userNames) {
      row[name] =
        average(
          ratings
            .filter((r) => r.user.name === name)
            .map((r) => r[c.key as keyof typeof r] as number)
        ) ?? 0;
    }
    return row;
  });

  // Bar chart: shops ranked by overall
  const ranking = [...rated]
    .sort((a, b) => (b.overall ?? 0) - (a.overall ?? 0))
    .map((s) => ({ name: s.name, overall: s.overall as number }));

  // Scatter: price vs overall (value-for-money)
  const scatter = rated
    .filter((s) => s.avgPrice !== null)
    .map((s) => ({ name: s.name, price: s.avgPrice as number, overall: s.overall as number }));

  // Timeline: ratings over time
  const timeline = ratings
    .slice()
    .sort((a, b) => a.visitedAt.getTime() - b.visitedAt.getTime())
    .map((r) => ({
      date: r.visitedAt.toISOString().slice(0, 10),
      overall: r.overall,
    }));

  // Leaderboards
  const leaderboard = (key: string, label: string) => ({
    label,
    entries: [...rated]
      .map((s) => ({ name: s.name, value: s.categories[key] }))
      .filter((e) => e.value !== null)
      .sort((a, b) => (b.value ?? 0) - (a.value ?? 0))
      .slice(0, 3),
  });

  const leaderboards = [
    {
      label: "Bester Normal 🥩",
      entries: [...rated]
        .filter((s) => s.overallNormal !== null)
        .map((s) => ({ name: s.name, value: s.overallNormal }))
        .sort((a, b) => (b.value ?? 0) - (a.value ?? 0))
        .slice(0, 3),
    },
    {
      label: "Bester Veggie 🥬",
      entries: [...rated]
        .filter((s) => s.overallVeggie !== null)
        .map((s) => ({ name: s.name, value: s.overallVeggie }))
        .sort((a, b) => (b.value ?? 0) - (a.value ?? 0))
        .slice(0, 3),
    },
    leaderboard("freundlichkeit", "Freundlichste 😊"),
    leaderboard("ambiente", "Bestes Ambiente 🛋"),
    leaderboard("preisLeistung", "Bestes Preis-Leistung 💰"),
    leaderboard("geschmack", "Bester Geschmack 😋"),
  ];

  return (
    <div className="space-y-8">
      <h1 className="text-2xl font-bold text-doener-cream">Dashboard</h1>

      {/* KPI tiles */}
      <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
        <Kpi label="Läden" value={shops.length.toString()} />
        <Kpi label="Bewertungen" value={totalRatings.toString()} />
        <Kpi
          label="Ø Gesamt"
          value={avgOverall !== null ? avgOverall.toFixed(2) : "—"}
        />
        <Kpi label="Bester Laden" value={best?.name ?? "—"} small />
      </div>

      {bestValue && (
        <div className="rounded-xl border border-doener-gold/30 bg-doener-gold/10 p-4">
          <span className="text-sm text-doener-cream/70">
            🏆 Bestes Preis-Leistungs-Verhältnis:{" "}
            <strong className="text-doener-gold">{bestValue.name}</strong> —{" "}
            {bestValue.overall?.toFixed(1)} ⭐ für {bestValue.avgPrice?.toFixed(2)} €
          </span>
        </div>
      )}

      <DashboardCharts
        radarAll={radarAll}
        userRadar={userRadar}
        userNames={userNames}
        ranking={ranking}
        scatter={scatter}
        timeline={timeline}
      />

      {/* Leaderboards */}
      <div>
        <h2 className="mb-3 text-lg font-semibold text-doener-cream">Bestenlisten</h2>
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {leaderboards.map((lb) => (
            <div
              key={lb.label}
              className="rounded-xl border border-doener-border bg-doener-card p-4"
            >
              <h3 className="mb-2 text-sm font-semibold text-doener-cream/80">
                {lb.label}
              </h3>
              {lb.entries.length === 0 ? (
                <p className="text-xs text-doener-cream/40">Keine Daten</p>
              ) : (
                <ol className="space-y-1">
                  {lb.entries.map((e, i) => (
                    <li
                      key={e.name}
                      className="flex justify-between text-sm text-doener-cream/80"
                    >
                      <span>
                        {["🥇", "🥈", "🥉"][i]} {e.name}
                      </span>
                      <span className="font-semibold text-doener-gold">
                        {e.value?.toFixed(1)}
                      </span>
                    </li>
                  ))}
                </ol>
              )}
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

function Kpi({
  label,
  value,
  small,
}: {
  label: string;
  value: string;
  small?: boolean;
}) {
  return (
    <div className="rounded-xl border border-doener-border bg-doener-card p-4">
      <div className="text-xs uppercase tracking-wide text-doener-cream/40">
        {label}
      </div>
      <div
        className={`mt-1 font-bold text-doener-cream ${
          small ? "truncate text-base" : "text-2xl"
        }`}
      >
        {value}
      </div>
    </div>
  );
}
