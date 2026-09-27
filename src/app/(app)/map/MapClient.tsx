"use client";

import dynamic from "next/dynamic";
import { useMemo, useState } from "react";
import type { MapShop } from "@/components/MapView";

const MapView = dynamic(() => import("@/components/MapView"), {
  ssr: false,
  loading: () => (
    <div className="flex h-[500px] items-center justify-center rounded-xl border border-doener-border bg-doener-card text-doener-cream/50">
      Karte lädt…
    </div>
  ),
});

type KindFilter = "all" | "normal" | "veggie";

export default function MapClient({
  allShops,
  normalShops,
  veggieShops,
}: {
  allShops: MapShop[];
  normalShops: MapShop[];
  veggieShops: MapShop[];
}) {
  const [kind, setKind] = useState<KindFilter>("all");
  const [minScore, setMinScore] = useState(0);

  const shops = useMemo(() => {
    const base =
      kind === "normal" ? normalShops : kind === "veggie" ? veggieShops : allShops;
    return base.filter((s) => (s.overall ?? 0) >= minScore);
  }, [kind, minScore, allShops, normalShops, veggieShops]);

  return (
    <div>
      <div className="mb-4 flex flex-wrap items-center gap-3">
        <div className="flex rounded-lg border border-doener-border p-0.5">
          {(["all", "normal", "veggie"] as KindFilter[]).map((k) => (
            <button
              key={k}
              onClick={() => setKind(k)}
              className={`rounded-md px-3 py-1 text-sm ${
                kind === k ? "bg-doener-card text-doener-cream" : "text-doener-cream/60"
              }`}
            >
              {k === "all" ? "Alle" : k === "normal" ? "Normal 🥩" : "Veggie 🥬"}
            </button>
          ))}
        </div>
        <label className="flex items-center gap-2 text-sm text-doener-cream/70">
          Min. {minScore.toFixed(1)} ⭐
          <input
            type="range"
            min={0}
            max={5}
            step={0.5}
            value={minScore}
            onChange={(e) => setMinScore(parseFloat(e.target.value))}
            className="accent-doener-gold"
          />
        </label>
        <span className="text-sm text-doener-cream/50">{shops.length} Läden</span>
      </div>
      <MapView shops={shops} height={560} />
    </div>
  );
}
