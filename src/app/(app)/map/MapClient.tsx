"use client";

import dynamic from "next/dynamic";
import Link from "next/link";
import { useMemo, useState } from "react";
import type { ShopAggregate } from "@/lib/shops";
import { formatScore, scoreColor, scoreFor, type KindFilter } from "@/lib/scoring";

const MapView = dynamic(() => import("@/components/MapView"), {
  ssr: false,
  loading: () => <div className="h-full min-h-[420px] animate-pulse bg-raised" />,
});

export default function MapClient({ shops, initialCity }: { shops: ShopAggregate[]; initialCity?: string }) {
  const [kind, setKind] = useState<KindFilter>("all");
  const [minScore, setMinScore] = useState(0);
  const [city, setCity] = useState(initialCity ?? "");
  const [hover, setHover] = useState<string | undefined>();

  const cities = useMemo(
    () => [...new Map(shops.map((s) => [s.citySlug, s.cityName])).entries()].sort((a, b) => a[1].localeCompare(b[1])),
    [shops]
  );

  const visible = useMemo(
    () =>
      shops
        .filter((s) => !city || s.citySlug === city)
        .filter((s) => (kind === "all" ? true : scoreFor(s, kind) !== null))
        .filter((s) => minScore === 0 || (scoreFor(s, kind) ?? 0) >= minScore)
        .sort((a, b) => (scoreFor(b, kind) ?? -1) - (scoreFor(a, kind) ?? -1)),
    [shops, city, kind, minScore]
  );

  const mapShops = useMemo(
    () =>
      visible.map((s) => ({
        id: s.id, name: s.name, lat: s.lat, lng: s.lng,
        overall: scoreFor(s, kind),
        subtitle: s.districtName ? `${s.districtName}, ${s.cityName}` : s.cityName,
        firstPhoto: s.firstPhoto,
      })),
    [visible, kind]
  );

  return (
    <div className="space-y-4">
      <div className="card space-y-3 p-3 sm:flex sm:flex-wrap sm:items-center sm:gap-3 sm:space-y-0">
        <div className="flex gap-2">
          {cities.length > 1 && (
            <select value={city} onChange={(e) => setCity(e.target.value)} className="input min-w-0 flex-1 py-2 sm:w-auto sm:flex-none" aria-label="Stadt">
              <option value="">Alle Städte</option>
              {cities.map(([s, n]) => <option key={s} value={s}>{n}</option>)}
            </select>
          )}
          <div className="segmented shrink-0">
            {(["all", "normal", "veggie"] as KindFilter[]).map((k) => (
              <button key={k} data-active={kind === k} onClick={() => setKind(k)} aria-label={k === "all" ? "Alle" : k === "normal" ? "Fleisch" : "Veggie"}>
                {k === "all" ? "Alle" : (
                  <>
                    <span>{k === "normal" ? "🥩" : "🥬"}</span>
                    <span className="ml-1 hidden sm:inline">{k === "normal" ? "Fleisch" : "Veggie"}</span>
                  </>
                )}
              </button>
            ))}
          </div>
        </div>
        <div className="flex items-center gap-3 text-sm text-ink/70 sm:flex-1">
          <label className="flex flex-1 items-center gap-3 sm:flex-none">
            <span className="w-16 shrink-0">ab {minScore === 0 ? "0" : formatScore(minScore)} ⭐</span>
            <input type="range" min={0} max={5} step={0.5} value={minScore}
              onChange={(e) => setMinScore(parseFloat(e.target.value))} className="h-6 w-full min-w-0 accent-[#f2a93b] sm:w-36" />
          </label>
          <span className="ml-auto shrink-0 text-ink/45">{visible.length} Läden</span>
        </div>
      </div>

      <div className="grid gap-4 lg:grid-cols-[1fr_300px]">
        <div className="card overflow-hidden">
          <MapView shops={mapShops} height="min(62svh, 640px)" highlightId={hover} cooperative={false} />
        </div>
        <ul className="card divide-y divide-line lg:max-h-[min(62svh,640px)] lg:overflow-y-auto">
          {visible.map((s) => {
            const sc = scoreFor(s, kind);
            return (
              <li key={s.id} onMouseEnter={() => setHover(s.id)} onMouseLeave={() => setHover(undefined)}>
                <Link href={`/shops/${s.id}`} className="flex items-center gap-3 px-4 py-2.5 transition hover:bg-raised/60">
                  <span className="h-2.5 w-2.5 shrink-0 rounded-full" style={{ background: scoreColor(sc) }} />
                  <div className="min-w-0 flex-1">
                    <div className="truncate text-sm font-medium">{s.name}</div>
                    <div className="truncate text-xs text-ink/45">{s.districtName ?? s.cityName}</div>
                  </div>
                  <span className="text-sm font-semibold tabular-nums text-ink/80">{formatScore(sc)}</span>
                </Link>
              </li>
            );
          })}
          {visible.length === 0 && <li className="p-6 text-center text-sm text-ink/45">Keine Läden mit diesen Filtern.</li>}
        </ul>
      </div>
    </div>
  );
}
