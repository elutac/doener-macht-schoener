"use client";

import { useState } from "react";
import Link from "next/link";
import { Dices, MapPin } from "lucide-react";
import { formatScore } from "@/lib/scoring";
import { cityChoices, districtChoices, filterPool, pickWeighted, type DiceOption } from "@/lib/dice";

/** Picks a random shop, weighted toward good scores (unrated shops get a fair chance). */
export default function WhereToday({ options }: { options: DiceOption[] }) {
  const [city, setCity] = useState("");
  const [district, setDistrict] = useState("");
  const [pick, setPick] = useState<DiceOption | null>(null);
  const [rolling, setRolling] = useState(false);
  const cities = cityChoices(options);
  // With only one city there is nothing to choose, but its districts can still narrow the roll.
  const activeCity = cities.length === 1 ? cities[0].slug : city;
  const districts = districtChoices(options, activeCity);
  const pool = filterPool(options, { city: activeCity, district });

  function changeCity(slug: string) {
    setCity(slug);
    setDistrict("");
    setPick(null);
  }

  function changeDistrict(slug: string) {
    setDistrict(slug);
    setPick(null);
  }

  function roll() {
    if (!pool.length) return;
    setRolling(true);
    let n = 0;
    const iv = setInterval(() => {
      setPick(pool[Math.floor(Math.random() * pool.length)]);
      if (++n > 10) {
        clearInterval(iv);
        setPick(pickWeighted(pool));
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
      {(cities.length > 1 || districts.length > 0) && (
        <div className="mt-4 flex flex-wrap gap-2">
          {cities.length > 1 && (
            <select value={city} onChange={(e) => changeCity(e.target.value)} disabled={rolling} className="input min-w-0 flex-1 py-2" aria-label="Stadt">
              <option value="">Alle Städte</option>
              {cities.map((c) => <option key={c.slug} value={c.slug}>{c.name}</option>)}
            </select>
          )}
          {districts.length > 0 && (
            <select value={district} onChange={(e) => changeDistrict(e.target.value)} disabled={rolling} className="input min-w-0 flex-1 py-2" aria-label="Stadtteil">
              <option value="">Alle Stadtteile</option>
              {districts.map((d) => <option key={d.slug} value={d.slug}>{d.name}</option>)}
            </select>
          )}
        </div>
      )}
      <div className="mt-2 flex items-center gap-3">
        <button onClick={roll} disabled={rolling || !pool.length} className="btn-primary flex-1">
          <Dices size={16} /> {pick ? "Nochmal" : "Würfeln"}
        </button>
        <span className="shrink-0 text-xs text-ink/45">{pool.length === 1 ? "1 Laden" : `${pool.length} Läden`} im Topf</span>
      </div>
    </div>
  );
}
