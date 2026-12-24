"use client";

import { useMemo, useState } from "react";
import { usePathname, useRouter } from "next/navigation";
import { LayoutGrid, List, Loader2, LocateFixed, Search, X } from "lucide-react";
import { distanceKm, formatDistance, getPosition, type LatLng } from "@/lib/geo";
import Link from "next/link";
import type { ShopAggregate } from "@/lib/shops";
import { formatEuro, formatScore, scoreFor, type KindFilter } from "@/lib/scoring";
import ShopCard from "@/components/ShopCard";
import { EmptyState, KindChips, ScoreBadge } from "@/components/ui";

type SortKey = "score" | "near" | "name" | "ratings" | "price" | "recent" | "visited";

export default function ShopBrowser({
  shops,
  initialCity = "",
  initialDistrict = "",
  canEdit,
  canDiscover,
}: {
  canEdit: boolean;
  /** "Läden finden" is for admins only. */
  canDiscover: boolean;
  shops: ShopAggregate[];
  initialCity?: string;
  initialDistrict?: string;
}) {
  const router = useRouter();
  const pathname = usePathname();
  const [query, setQuery] = useState("");
  const [city, setCity] = useState(initialCity);
  const [district, setDistrict] = useState(initialDistrict);
  const [kind, setKind] = useState<KindFilter>("all");
  const [sort, setSort] = useState<SortKey>("score");
  const [onlyUnrated, setOnlyUnrated] = useState(false);
  const [view, setView] = useState<"grid" | "list">("grid");
  const [pos, setPos] = useState<LatLng | null>(null);
  const [locating, setLocating] = useState(false);
  const [geoError, setGeoError] = useState<string | null>(null);

  async function sortByDistance() {
    setLocating(true);
    setGeoError(null);
    try {
      setPos(await getPosition());
      setSort("near");
    } catch (e) {
      setGeoError((e as Error).message);
    }
    setLocating(false);
  }
  const dist = (s: ShopAggregate) => (pos ? distanceKm(pos, s) : undefined);

  const cities = useMemo(() => {
    const m = new Map<string, string>();
    shops.forEach((s) => m.set(s.citySlug, s.cityName));
    return [...m.entries()].sort((a, b) => a[1].localeCompare(b[1]));
  }, [shops]);

  const districts = useMemo(() => {
    const m = new Map<string, string>();
    shops.filter((s) => s.citySlug === city && s.districtSlug).forEach((s) => m.set(s.districtSlug!, s.districtName!));
    return [...m.entries()].sort((a, b) => a[1].localeCompare(b[1]));
  }, [shops, city]);

  function syncUrl(c: string, d: string) {
    const p = new URLSearchParams();
    if (c) p.set("city", c);
    if (d) p.set("district", d);
    router.replace(`${pathname}${p.size ? `?${p}` : ""}`, { scroll: false });
  }

  const filtered = useMemo(() => {
    let list = shops;
    if (query.trim()) {
      const q = query.toLowerCase();
      list = list.filter((s) =>
        [s.name, s.cityName, s.districtName ?? "", s.address, s.notes ?? ""].some((f) => f.toLowerCase().includes(q))
      );
    }
    if (city) list = list.filter((s) => s.citySlug === city);
    if (district) list = list.filter((s) => s.districtSlug === district);
    if (onlyUnrated) list = list.filter((s) => s.ratingCount === 0);
    else if (kind !== "all") list = list.filter((s) => scoreFor(s, kind) !== null);

    return [...list].sort((a, b) => {
      switch (sort) {
        case "name": return a.name.localeCompare(b.name);
        case "ratings": return b.ratingCount - a.ratingCount;
        case "price": return (a.avgPrice ?? Infinity) - (b.avgPrice ?? Infinity);
        case "recent": return b.createdAt.localeCompare(a.createdAt);
        case "visited": return (b.lastVisit ?? "").localeCompare(a.lastVisit ?? "");
        case "near": return pos ? distanceKm(pos, a) - distanceKm(pos, b) : 0;
        default: return (scoreFor(b, kind) ?? -1) - (scoreFor(a, kind) ?? -1);
      }
    });
  }, [shops, query, city, district, kind, sort, onlyUnrated, pos]);

  const activeFilters = !!(query || city || district || kind !== "all" || onlyUnrated);

  if (shops.length === 0) {
    return (
      <EmptyState
        title="Noch keine Läden"
        text="Leg euren ersten Lieblingsdöner an – oder den, über den ihr euch schon immer streiten wolltet."
        action={
          canEdit && (
            <div className="flex flex-wrap justify-center gap-2">
              {canDiscover && <Link href="/shops/discover" className="btn-primary">Dönerläden einer Stadt finden</Link>}
              <Link href="/shops/new" className={canDiscover ? "btn" : "btn-primary"}>Manuell anlegen</Link>
            </div>
          )
        }
      />
    );
  }

  return (
    <div>
      <div className="card mb-5 space-y-3 p-3 sm:p-4">
        <div className="relative">
          <Search size={16} className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-ink/35" />
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Name, Stadt, Stadtteil, Notiz…"
            className="input pl-10"
          />
        </div>
        <div className="scroll-row items-center">
          <button
            onClick={sortByDistance}
            className="pill"
            data-active={sort === "near"}
            disabled={locating}
          >
            {locating ? <Loader2 size={14} className="animate-spin" /> : <LocateFixed size={14} />} In der Nähe
          </button>
          <select
            value={city}
            onChange={(e) => { setCity(e.target.value); setDistrict(""); syncUrl(e.target.value, ""); }}
            className="input w-auto shrink-0 py-2"
            aria-label="Stadt"
          >
            <option value="">Alle Städte</option>
            {cities.map(([slug, name]) => <option key={slug} value={slug}>{name}</option>)}
          </select>
          {city && districts.length > 0 && (
            <select
              value={district}
              onChange={(e) => { setDistrict(e.target.value); syncUrl(city, e.target.value); }}
              className="input w-auto shrink-0 py-2"
              aria-label="Stadtteil"
            >
              <option value="">Alle Stadtteile</option>
              {districts.map(([slug, name]) => <option key={slug} value={slug}>{name}</option>)}
            </select>
          )}
          <div className="segmented">
            {(["all", "normal", "veggie"] as KindFilter[]).map((k) => (
              <button key={k} data-active={kind === k && !onlyUnrated} onClick={() => { setKind(k); setOnlyUnrated(false); }}>
                {k === "all" ? "Alle" : k === "normal" ? "🥩" : "🥬"}
              </button>
            ))}
            <button data-active={onlyUnrated} onClick={() => setOnlyUnrated((v) => !v)} title="Noch nicht bewertet">
              Offen
            </button>
          </div>
          <select
            value={sort}
            onChange={(e) => (e.target.value === "near" ? sortByDistance() : setSort(e.target.value as SortKey))}
            className="input w-auto shrink-0 py-2"
            aria-label="Sortierung"
          >
            <option value="score">Beste zuerst</option>
            <option value="near">Nächste zuerst</option>
            <option value="visited">Zuletzt besucht</option>
            <option value="recent">Neu hinzugefügt</option>
            <option value="ratings">Meiste Bewertungen</option>
            <option value="price">Günstigste zuerst</option>
            <option value="name">Name A–Z</option>
          </select>
          <div className="ml-auto flex shrink-0 items-center gap-2">
            {activeFilters && (
              <button
                onClick={() => { setQuery(""); setCity(""); setDistrict(""); setKind("all"); setOnlyUnrated(false); syncUrl("", ""); }}
                className="btn-ghost py-1.5 text-xs"
              >
                <X size={14} /> Zurücksetzen
              </button>
            )}
            <div className="segmented">
              <button data-active={view === "grid"} onClick={() => setView("grid")} aria-label="Kacheln"><LayoutGrid size={15} /></button>
              <button data-active={view === "list"} onClick={() => setView("list")} aria-label="Liste"><List size={15} /></button>
            </div>
          </div>
        </div>
      </div>

      {geoError && <p className="mb-3 rounded-xl bg-red-500/10 px-3 py-2 text-sm text-red-300">{geoError}</p>}
      <p className="mb-3 text-sm text-ink/45">
        {filtered.length} von {shops.length} Läden{sort === "near" && pos && " · nach Entfernung"}
      </p>

      {filtered.length === 0 ? (
        <EmptyState emoji="🔍" title="Nichts gefunden" text="Probier andere Filter." />
      ) : view === "grid" ? (
        <div className="grid gap-3 sm:grid-cols-2 sm:gap-4 lg:grid-cols-3">
          {filtered.map((s) => <ShopCard key={s.id} shop={s} kind={kind} distance={sort === "near" ? dist(s) : undefined} />)}
        </div>
      ) : (
        <div className="card divide-y divide-line overflow-hidden">
          {filtered.map((s) => (
            <Link key={s.id} href={`/shops/${s.id}`} className="flex items-center gap-4 px-4 py-3 transition hover:bg-raised/60">
              <div className="min-w-0 flex-1">
                <div className="truncate font-semibold">{s.name}</div>
                <div className="truncate text-xs text-ink/45">
                  {sort === "near" && pos && <span className="font-semibold text-gold">{formatDistance(distanceKm(pos, s))} · </span>}
                  {s.districtName ? `${s.districtName}, ${s.cityName}` : s.cityName} · {s.ratingCount} Bew.
                  {s.avgPrice !== null && ` · ${formatEuro(s.avgPrice)}`}
                </div>
              </div>
              <div className="hidden gap-1.5 sm:flex">
                <KindChips normal={s.overallNormal} veggie={s.overallVeggie} />
              </div>
              <ScoreBadge score={scoreFor(s, kind)} size="sm" />
              <span className="sr-only">{formatScore(scoreFor(s, kind))}</span>
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}
