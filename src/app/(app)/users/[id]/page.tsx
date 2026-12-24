import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { prisma } from "@/lib/db";
import { LIVE_RATING } from "@/lib/softDelete";
import { average, CATEGORIES, formatEuro, formatScore, kindLabel, type CategoryKey } from "@/lib/scoring";
import { CategoryBars, EmptyState, PageHeader, ScoreBadge, SectionTitle, StatTile } from "@/components/ui";

export const dynamic = "force-dynamic";

type Params = { params: Promise<{ id: string }> };

export async function generateMetadata({ params }: Params): Promise<Metadata> {
  const { id } = await params;
  const user = await prisma.user.findUnique({ where: { id }, select: { name: true } });
  return { title: user?.name ?? "Profil" };
}

/** Public profile. Only the name and the ratings, which are public anyway; never the email or groups. */
export default async function ProfilePage({ params }: Params) {
  const { id } = await params;
  const user = await prisma.user.findUnique({
    where: { id },
    select: {
      name: true,
      createdAt: true,
      ratings: {
        where: LIVE_RATING,
        orderBy: { visitedAt: "desc" },
        include: { shop: { select: { name: true, city: { select: { name: true } } } } },
      },
    },
  });
  if (!user) notFound();

  const { ratings } = user;
  const prices = ratings.map((r) => r.priceEuro).filter((p): p is number => p !== null);
  const categories = Object.fromEntries(
    CATEGORIES.map((c) => [c.key, average(ratings.map((r) => r[c.key]).filter((v): v is number => v !== null))])
  ) as Record<CategoryKey, number | null>;

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <PageHeader
        eyebrow="Profil"
        title={user.name}
        subtitle={`Dabei seit ${user.createdAt.toLocaleDateString("de-DE", { month: "long", year: "numeric", timeZone: "Europe/Berlin" })}`}
      />
      {ratings.length === 0 ? (
        <EmptyState title="Noch keine Bewertungen" text={`${user.name} hat noch keinen Döner bewertet.`} />
      ) : (
        <>
          <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
            <StatTile label="Bewertungen" value={ratings.length} />
            <StatTile label="Läden" value={new Set(ratings.map((r) => r.shopId)).size} />
            <StatTile label="Ø Gesamt" value={formatScore(average(ratings.map((r) => r.overall)), 2)} />
            <StatTile label="Ø Preis" value={formatEuro(average(prices))} />
          </div>
          <section className="card p-5 sm:p-6">
            <SectionTitle>So bewertet {user.name}</SectionTitle>
            <CategoryBars values={categories} />
          </section>
          <section>
            <SectionTitle>Bewertungen</SectionTitle>
            <ul className="card divide-y divide-line overflow-hidden">
              {ratings.map((r) => (
                <li key={r.id}>
                  <Link href={`/shops/${r.shopId}`} className="flex items-start gap-3 px-4 py-3 transition hover:bg-raised/60">
                    <div className="min-w-0 flex-1">
                      <div className="truncate text-sm font-semibold">{r.shop.name}</div>
                      <div className="truncate text-xs text-ink/45">
                        {kindLabel(r.kind)} · {r.shop.city.name} ·{" "}
                        {r.visitedAt.toLocaleDateString("de-DE", { day: "numeric", month: "short", year: "numeric" })}
                      </div>
                      {r.comment && <div className="mt-1 line-clamp-2 text-xs italic text-ink/60">„{r.comment}“</div>}
                    </div>
                    <ScoreBadge score={r.overall} size="sm" emoji={false} />
                  </Link>
                </li>
              ))}
            </ul>
          </section>
        </>
      )}
    </div>
  );
}
