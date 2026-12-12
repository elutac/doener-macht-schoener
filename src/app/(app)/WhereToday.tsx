"use client";

import { useState } from "react";
import Link from "next/link";
import { Dices, MapPin } from "lucide-react";
import { formatScore } from "@/lib/scoring";

interface Option { id: string; name: string; place: string; score: number | null; citySlug: string; cityName: string }

/** Picks a random shop, weighted toward good scores (unrated shops get a fair chance). */
export default function WhereToday({ options }: { options: Option[] }) {
  const [city, setCity] = useState("");
  const [pick, setPick] = useState<Option | null>(null);
  const [rolling, setRolling] = useState(false);
  const cities = [...new Map(options.map((o) => [o.citySlug, o.cityName])).entries()];

  function roll() {
    const pool = options.filter((o) => !city || o.citySlug === city);
    if (!pool.length) return;
    const weights = pool.map((o) => (o.score === null ? 3 : Math.max(0.2, o.score - 1.5) ** 2));
    const total = weights.reduce((a, b) => a + b, 0);
    setRolling(true);
    let n = 0;
    const iv = setInterval(() => {
      setPick(pool[Math.floor(Math.random() * pool.length)]);
      if (++n > 10) {
        clearInterval(iv);
        let r = Math.random() * total;
        const chosen = pool.find((_, i) => (r -= weights[i]) <= 0) ?? pool[pool.length - 1];
        setPick(chosen);
        setRolling(false);
      }
    }, 70);
  }

  return (
    <div className="card relative overflow-hidden p-5">
      <div className="pointer-events-none absolute -right-6 -top-6 text-8xl opacity-[0.07]">🎲</div>
      <div className="eyebrow">Hunger?</div>
      <h2 className="mt-1 font-display text-xl font-semibold">Wohin heute?</h2>
      <div className="mt-4 min-h-[60px]">
        {pick ? (
          <Link href={`/shops/${pick.id}`} className={`block rounded-xl bg-raised p-3 transition ${rolling ? "opacity-60" : "hover:ring-1 hover:ring-gold/40"}`}>
            <div className="flex items-center justify-between gap-3">
              <span className="truncate font-display text-lg font-semibold">{pick.name}</span>
              <span className="font-bold text-gold">{formatScore(pick.score)}</span>
            </div>
            <div className="flex items-center gap-1 text-xs text-ink/50"><MapPin size={11} />{pick.place}</div>
          </Link>
        ) : (
          <p className="text-sm text-ink/50">Lass den Zufall entscheiden – gute Läden kommen öfter dran.</p>
        )}
      </div>
      <div className="mt-4 flex gap-2">
        {cities.length > 1 && (
          <select value={city} onChange={(e) => setCity(e.target.value)} className="input w-auto py-2" aria-label="Stadt">
            <option value="">Überall</option>
            {cities.map(([s, n]) => <option key={s} value={s}>{n}</option>)}
          </select>
        )}
        <button onClick={roll} disabled={rolling || !options.length} className="btn-primary flex-1">
          <Dices size={16} /> {pick ? "Nochmal" : "Würfeln"}
        </button>
      </div>
    </div>
  );
}
