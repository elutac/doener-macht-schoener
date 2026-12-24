import Link from "next/link";
import { ArrowRight, Building2, LogIn, MessageSquare, Plus, Star, Store } from "lucide-react";
import { prisma } from "@/lib/db";
import { LIVE, LIVE_RATING } from "@/lib/softDelete";
import { getCurrentUser } from "@/lib/auth";
import { getShopAggregates } from "@/lib/shops";
import { getRaterFilter } from "@/lib/raterFilter";
import { ratingWhere } from "@/lib/raterSelection";
import { cityStats, rankGroups, rankShops } from "@/lib/stats";
import { average, formatScore, kindLabel } from "@/lib/scoring";
import { userColor } from "@/lib/chartTheme";
import { ratingsHint } from "@/lib/raters";
import ShopCard from "@/components/ShopCard";
import { GroupRanking } from "@/components/Rankings";
import { Medal, ScoreBadge, SectionTitle, StatTile } from "@/components/ui";
import WhereToday from "./WhereToday";

export const dynamic = "force-dynamic";

function greeting() {
  const h = Number(new Intl.DateTimeFormat("de-DE", { hour: "numeric", timeZone: "Europe/Berlin" }).format(new Date()));
  if (h < 11) return "Guten Morgen";
  if (h < 17) return "Mahlzeit";
  return "Guten Abend";
}

function relativeDate(d: Date) {
  const days = Math.floor((Date.now() - d.getTime()) / 86400000);
  if (days <= 0) return "heute";
  if (days === 1) return "gestern";
  if (days < 7) return `vor ${days} Tagen`;
  if (days < 30) return `vor ${Math.floor(days / 7)} Wo.`;
  return d.toLocaleDateString("de-DE", { day: "numeric", month: "short", year: "2-digit" });
}

export default async function HomePage() {
  const user = await getCurrentUser();
  const raters = await getRaterFilter();
  const [shops, recent, users, cityCount] = await Promise.all([
    getShopAggregates(undefined, raters.ids),
    prisma.rating.findMany({
      where: { ...LIVE_RATING, ...ratingWhere(raters.ids) },
      take: 8,
      orderBy: { createdAt: "desc" },
      include: { user: { select: { name: true } }, shop: { select: { id: true, name: true, city: { select: { name: true } } } } },
    }),
    prisma.user.findMany({ orderBy: { createdAt: "asc" }, select: { id: true, name: true, _count: { select: { ratings: { where: LIVE_RATING } } } } }),
    prisma.city.count({ where: LIVE }),
  ]);
  const raterNames = users.map((u) => u.name);

  if (shops.length === 0 && !user) {
    return (
      <div className="mx-auto max-w-xl py-10 text-center">
        <div className="text-6xl">🥙</div>
        <h1 className="page-title mt-4">Döner macht schöner</h1>
        <p className="mt-3 text-ink/60">Hier entstehen bald die ehrlichsten Döner-Bewertungen der Stadt.</p>
        <Link href="/login" className="btn mt-8"><LogIn size={16} /> Anmelden</Link>
      </div>
    );
  }

  if (shops.length === 0) {
    return (
      <div className="mx-auto max-w-2xl py-8 text-center">
        <div className="text-6xl">🥙</div>
        <h1 className="page-title mt-4">{greeting()}, {user?.name}!</h1>
        <p className="mt-3 text-ink/60">Willkommen bei <span className="text-gold">Döner macht schöner</span>. So geht&apos;s los:</p>
        <ol className="mt-8 grid gap-3 text-left sm:grid-cols-3">
          {[
            ["🏙️", "Städte entstehen automatisch", "Stadt & Stadtteil werden beim Übernehmen erkannt."],
            user?.isAdmin
              ? ["📍", "Läden finden", "Automatisch aus OpenStreetMap – rund um dich oder in einer Stadt."]
              : ["📍", "Läden anlegen", "Adresse suchen oder den eigenen Standort nehmen."],
            ["⭐", "Bewerten", "5 Kategorien, normal oder veggie, mit Fotos."],
          ].map(([e, t, d]) => (
            <li key={t} className="card p-4">
              <div className="text-2xl">{e}</div>
              <div className="mt-2 font-semibold">{t}</div>
              <div className="mt-1 text-xs text-ink/50">{d}</div>
            </li>
          ))}
        </ol>
        <div className="mt-8 flex flex-wrap justify-center gap-2">
          {user?.isAdmin && (
            <Link href="/shops/discover" className="btn-primary px-6 py-3 text-base">🏙️ Dönerläden einer Stadt finden</Link>
          )}
          <Link href="/shops/new" className="btn px-6 py-3 text-base"><Plus size={18} /> Manuell anlegen</Link>
        </div>
      </div>
    );
  }

  const top = rankShops(shops).slice(0, 5);
  const cities = rankGroups(cityStats(shops)).slice(0, 5);
  const unrated = shops.filter((s) => s.ratingCount === 0).slice(0, 3);
  const totalRatings = shops.reduce((a, s) => a + s.ratingCount, 0);
  const avg = average(shops.map((s) => s.overall).filter((v): v is number => v !== null));
  const openCount = shops.filter((s) => s.ratingCount === 0).length;
  const mine = users.find((u) => u.name === user?.name)?._count.ratings ?? 0;

  return (
    <div className="space-y-10">
      {user ? (
        <header className="animate-fade-up">
          <div className="eyebrow">
            {new Date().toLocaleDateString("de-DE", { weekday: "long", day: "numeric", month: "long", timeZone: "Europe/Berlin" })}
          </div>
          <h1 className="page-title mt-1">{greeting()}, {user.name} 👋</h1>
          <p className="mt-1.5 text-ink/55">
            Du hast {mine} Döner bewertet.{" "}
            {openCount === 0
              ? "Alle Läden sind bewertet – Zeit für neue!"
              : openCount === 1
                ? "1 Laden wartet noch auf euch."
                : `${openCount} Läden warten noch auf euch.`}
          </p>
        </header>
      ) : (
        <header className="card relative animate-fade-up overflow-hidden p-6 sm:p-10">
          <div className="pointer-events-none absolute -right-8 -top-10 text-[10rem] leading-none opacity-10 sm:text-[14rem]">🥙</div>
          <div className="eyebrow">Der Döner-Guide</div>
          <h1 className="page-title mt-2 max-w-xl">Wo gibt&apos;s den besten Döner?</h1>
          <p className="mt-3 max-w-lg text-ink/60">
            {shops.length} Läden in {cityCount} {cityCount === 1 ? "Stadt" : "Städten"}, {totalRatings} ehrliche Bewertungen –
            in Geschmack, Preis-Leistung, Service, Ambiente und Lage, wobei Geschmack am meisten zählt. Fleisch 🥩 und Veggie 🥬.
          </p>
          <div className="mt-6 flex flex-wrap gap-2">
            <Link href="/rankings" className="btn-primary">🏆 Zum Ranking</Link>
            <Link href="/map" className="btn">Karte ansehen</Link>
          </div>
        </header>
      )}

      <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
        <StatTile label="Läden" value={shops.length} icon={<Store size={15} />} hint={`${shops.length - shops.filter((s) => s.ratingCount === 0).length} bewertet`} />
        <StatTile label="Bewertungen" value={totalRatings} icon={<MessageSquare size={15} />} hint={ratingsHint(users.filter((u) => !raters.ids || raters.ids.includes(u.id)).map((u) => ({ name: u.name, count: u._count.ratings })))} />
        <StatTile label="Städte" value={cityCount} icon={<Building2 size={15} />} hint={cities[0] ? `Spitze: ${cities[0].name}` : undefined} />
        <StatTile label="Ø Score" value={formatScore(avg, 2)} icon={<Star size={15} />} hint="über alle Läden" />
      </div>

      <div className="grid items-start gap-6 lg:grid-cols-[1.4fr_1fr]">
        <section>
          <SectionTitle action={<Link href="/rankings" className="flex items-center gap-1 text-sm text-gold/80 hover:text-gold">Alle <ArrowRight size={14} /></Link>}>
            Top 5 insgesamt
          </SectionTitle>
          <ol className="card divide-y divide-line overflow-hidden">
            {top.map((s, i) => (
              <li key={s.id}>
                <Link href={`/shops/${s.id}`} className="flex items-center gap-3 px-4 py-3 transition hover:bg-raised/60">
                  <Medal rank={i + 1} />
                  <div className="min-w-0 flex-1">
                    <div className="truncate font-semibold">{s.name}</div>
                    <div className="truncate text-xs text-ink/45">{s.districtName ? `${s.districtName}, ` : ""}{s.cityName}</div>
                  </div>
                  <ScoreBadge score={s.score} size="sm" />
                </Link>
              </li>
            ))}
            {top.length === 0 && <li className="p-6 text-center text-sm text-ink/45">Noch nichts bewertet.</li>}
          </ol>
        </section>
        <WhereToday
          options={shops.map((s) => ({
            id: s.id, name: s.name, address: s.address, score: s.overall, citySlug: s.citySlug, cityName: s.cityName,
            lat: s.lat, lng: s.lng,
            boroughSlug: s.boroughSlug, boroughName: s.boroughName,
            districtSlug: s.districtSlug, districtName: s.districtName,
            place: s.districtName ? `${s.districtName}, ${s.cityName}` : s.cityName,
          }))}
        />
      </div>

      <div className="grid gap-6 lg:grid-cols-[1fr_1.4fr]">
        <section>
          <SectionTitle action={<Link href="/rankings?scope=cities" className="flex items-center gap-1 text-sm text-gold/80 hover:text-gold">Ranking <ArrowRight size={14} /></Link>}>
            Städte
          </SectionTitle>
          <GroupRanking groups={cities} />
        </section>
        <section>
          <SectionTitle>Zuletzt bewertet</SectionTitle>
          <ul className="card divide-y divide-line overflow-hidden">
            {recent.map((r) => (
              <li key={r.id} className="flex items-start transition hover:bg-raised/60">
                <Link
                  href={`/users/${r.userId}`}
                  className="shrink-0 py-3 pl-4 pr-3"
                  aria-label={`Profil von ${r.user.name}`}
                  title={`Profil von ${r.user.name}`}
                >
                  <span
                    className="mt-0.5 flex h-8 w-8 items-center justify-center rounded-full text-xs font-bold text-night"
                    style={{ background: userColor(r.user.name, raterNames) }}
                  >
                    {r.user.name.slice(0, 1)}
                  </span>
                </Link>
                <Link href={`/shops/${r.shop.id}`} className="flex min-w-0 flex-1 items-start gap-3 py-3 pr-4">
                  <div className="min-w-0 flex-1">
                    <div className="truncate text-sm">
                      <span className="font-semibold">{r.user.name}</span>
                      <span className="text-ink/50"> hat </span>
                      <span className="font-semibold">{r.shop.name}</span>
                      <span className="text-ink/50"> bewertet</span>
                    </div>
                    <div className="truncate text-xs text-ink/45">
                      {kindLabel(r.kind)} · {r.shop.city.name} · {relativeDate(r.visitedAt)}
                    </div>
                    {r.comment && <div className="mt-1 line-clamp-1 text-xs italic text-ink/60">„{r.comment}“</div>}
                  </div>
                  <ScoreBadge score={r.overall} size="sm" emoji={false} />
                </Link>
              </li>
            ))}
            {recent.length === 0 && <li className="p-6 text-center text-sm text-ink/45">Noch keine Aktivität.</li>}
          </ul>
        </section>
      </div>

      {unrated.length > 0 && (
        <section>
          <SectionTitle action={<Link href="/shops" className="flex items-center gap-1 text-sm text-gold/80 hover:text-gold">Alle Läden <ArrowRight size={14} /></Link>}>
            Noch nicht probiert
          </SectionTitle>
          <div className="grid gap-3 sm:grid-cols-2 sm:gap-4 lg:grid-cols-3">
            {unrated.map((s) => <ShopCard key={s.id} shop={s} />)}
          </div>
        </section>
      )}
    </div>
  );
}
