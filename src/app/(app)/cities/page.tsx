import type { Metadata } from "next";
import Link from "next/link";
import { MapPin, Store } from "lucide-react";
import { prisma } from "@/lib/db";
import { LIVE } from "@/lib/softDelete";
import { getCurrentUser } from "@/lib/auth";
import { getShopAggregates } from "@/lib/shops";
import { getRaterFilter } from "@/lib/raterFilter";
import { cityStats, rankGroups } from "@/lib/stats";
import { formatScore, scoreLabel } from "@/lib/scoring";
import { EmptyState, KindChips, PageHeader, ScoreRing } from "@/components/ui";
import AddCityForm from "./AddCityForm";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Städte" };

export default async function CitiesPage() {
  const user = await getCurrentUser();
  const raters = await getRaterFilter();
  const [cities, shops] = await Promise.all([
    prisma.city.findMany({ where: LIVE, include: { _count: { select: { districts: true } } }, orderBy: { name: "asc" } }),
    getShopAggregates(undefined, raters.ids),
  ]);
  const stats = new Map(cityStats(shops).map((g) => [g.key, g]));
  // Ranked cities first, then empty ones alphabetically.
  const ranked = rankGroups([...stats.values()]);
  const ordered = [
    ...ranked.map((g) => cities.find((c) => c.slug === g.key)!).filter(Boolean),
    ...cities.filter((c) => !stats.has(c.slug)),
  ];

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Döner-Atlas"
        title="Städte"
        subtitle="Wo gibt's den besten Döner? Jede Stadt mit Stadtteilen und eigenem Ranking."
      />
      {user && <AddCityForm />}
      {ordered.length === 0 ? (
        <EmptyState emoji="🏙️" title="Noch keine Städte" text={user ? "Füg oben eine Stadt hinzu – oder leg direkt einen Laden an, die Stadt wird automatisch erstellt." : undefined} />
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {ordered.map((c) => {
            const g = stats.get(c.slug);
            const rank = g && g.score !== null ? ranked.indexOf(g) + 1 : null;
            return (
              <Link key={c.id} href={`/cities/${c.slug}`} className="card card-hover group flex flex-col p-5">
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    {rank && <div className="eyebrow mb-1">#{rank} der Städte</div>}
                    <h2 className="truncate font-display text-2xl font-bold group-hover:text-gold">{c.name}</h2>
                    <p className="text-sm text-ink/50">{scoreLabel(g?.score ?? null)}</p>
                  </div>
                  <ScoreRing score={g?.score ?? null} size={72} />
                </div>
                <div className="mb-4 mt-4 flex flex-wrap gap-1.5">
                  <span className="chip"><Store size={11} /> {g?.shopCount ?? 0} Läden</span>
                  <span className="chip"><MapPin size={11} /> {c._count.districts} Stadtteile</span>
                  {g && <KindChips normal={g.scoreNormal} veggie={g.scoreVeggie} />}
                </div>
                {g?.best && (
                  <p className="mt-auto border-t border-line pt-3 text-sm text-ink/60">
                    🏆 <span className="text-ink/85">{g.best.name}</span> · {formatScore(g.best.score)}
                  </p>
                )}
              </Link>
            );
          })}
        </div>
      )}
    </div>
  );
}
