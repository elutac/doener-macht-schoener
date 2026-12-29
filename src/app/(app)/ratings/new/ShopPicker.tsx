"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { ChevronRight, Loader2, LocateFixed, Plus, Search } from "lucide-react";
import { distanceKm, formatDistance, getPosition, type LatLng } from "@/lib/geo";
import { searchShops } from "@/lib/shopSearch";

export interface PickableShop {
  id: string;
  name: string;
  address: string;
  lat: number;
  lng: number;
  place: string;
  ratedByMe: boolean;
}

const MAX_SHOWN = 30;

/** First step of "Neue Bewertung": pick the shop, then rate it on its page. */
export default function ShopPicker({ shops }: { shops: PickableShop[] }) {
  const [query, setQuery] = useState("");
  const [pos, setPos] = useState<LatLng | null>(null);
  const [locating, setLocating] = useState(false);
  const [geoError, setGeoError] = useState<string | null>(null);

  const locate = useCallback(async () => {
    setLocating(true);
    setGeoError(null);
    try {
      setPos(await getPosition());
    } catch (e) {
      setGeoError((e as Error).message);
    }
    setLocating(false);
  }, []);

  // Nearest first right away, but only if that doesn't trigger a permission prompt.
  useEffect(() => {
    navigator.permissions
      ?.query({ name: "geolocation" })
      .then((p) => {
        if (p.state === "granted") return locate();
      })
      .catch(() => {});
  }, [locate]);

  const found = useMemo(() => {
    const list = searchShops(shops, query);
    return pos ? [...list].sort((a, b) => distanceKm(pos, a) - distanceKm(pos, b)) : list;
  }, [shops, query, pos]);

  return (
    <div className="space-y-4">
      <div className="flex gap-2">
        <div className="relative flex-1">
          <Search size={16} className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-ink/35" />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Laden suchen…"
            aria-label="Laden suchen"
            autoComplete="off"
            className="input pl-10 text-base"
          />
        </div>
        <button type="button" onClick={locate} disabled={locating} className={`btn shrink-0 ${pos ? "text-gold" : ""}`}>
          {locating ? <Loader2 size={16} className="animate-spin" /> : <LocateFixed size={16} />} In der Nähe
        </button>
      </div>
      {geoError && <p className="rounded-xl bg-red-500/10 px-3 py-2 text-sm text-red-300">{geoError}</p>}

      {found.length > 0 ? (
        <ul className="card divide-y divide-line overflow-hidden">
          {found.slice(0, MAX_SHOWN).map((s) => (
            <li key={s.id}>
              <Link href={`/shops/${s.id}#bewerten`} className="flex items-center gap-3 px-4 py-3 transition hover:bg-raised/60">
                <div className="min-w-0 flex-1">
                  <div className="truncate font-semibold">{s.name}</div>
                  <div className="truncate text-xs text-ink/45">
                    {pos && <span className="font-semibold text-gold">{formatDistance(distanceKm(pos, s))} · </span>}
                    {s.place} · {s.address}
                  </div>
                </div>
                {s.ratedByMe && <span className="chip shrink-0">Bewertet</span>}
                <ChevronRight size={16} className="shrink-0 text-ink/35" />
              </Link>
            </li>
          ))}
        </ul>
      ) : (
        <p className="rounded-2xl border border-dashed border-line p-8 text-center text-sm text-ink/50">
          {shops.length === 0 ? "Noch keine Läden angelegt." : "Kein Laden gefunden."}
        </p>
      )}
      {found.length > MAX_SHOWN && (
        <p className="text-center text-xs text-ink/45">
          {MAX_SHOWN} von {found.length} Läden. Such nach dem Namen, um weitere zu sehen.
        </p>
      )}

      <Link href="/shops/new?for=rating" className="btn w-full py-3">
        <Plus size={16} /> Laden fehlt? Neu anlegen
      </Link>
    </div>
  );
}
