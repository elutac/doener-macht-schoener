"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { Dices, ExternalLink, Loader2, LocateFixed, Map as MapIcon, MapPin } from "lucide-react";
import { formatScore } from "@/lib/scoring";
import { googleMapsUrl } from "@/lib/googleMaps";
import { distanceKm, formatDistance, getPosition, type LatLng } from "@/lib/geo";
import {
  RADIUS_STEPS_KM,
  boroughChoices,
  cityChoices,
  districtChoices,
  filterPool,
  pickWeighted,
  type Choice,
  type DiceFilter,
  type DiceOption,
} from "@/lib/dice";

const STORAGE_KEY = "wohin-heute-filter";

interface Saved {
  mode: "area" | "near";
  city: string;
  borough: string;
  district: string;
  radiusKm: number;
}

const DEFAULTS: Saved = { mode: "area", city: "", borough: "", district: "", radiusKm: 1 };

const radiusLabel = (km: number) => (km < 1 ? `${km * 1000} m` : `${km} km`);

function AreaSelect({
  label, all, value, choices, onChange, disabled, wide,
}: {
  label: string; all: string; value: string; choices: Choice[]; onChange: (v: string) => void; disabled?: boolean; wide?: boolean;
}) {
  return (
    <label className={`flex min-w-0 flex-col gap-1 ${wide ? "sm:col-span-2" : ""}`}>
      <span className="text-[11px] font-medium uppercase tracking-wider text-ink/40">{label}</span>
      <select value={value} onChange={(e) => onChange(e.target.value)} disabled={disabled} className="input truncate py-2">
        <option value="">{all}</option>
        {choices.map((c) => <option key={c.slug} value={c.slug}>{c.name} ({c.count})</option>)}
      </select>
    </label>
  );
}

/** Picks a random shop, weighted toward good scores, from an area (Stadt › Stadtbezirk › Stadtteil) or a radius around you. */
export default function WhereToday({ options }: { options: DiceOption[] }) {
  const [f, setF] = useState<Saved>(DEFAULTS);
  const [center, setCenter] = useState<LatLng | null>(null);
  const [locating, setLocating] = useState(false);
  const [locError, setLocError] = useState<string | null>(null);
  const [pick, setPick] = useState<DiceOption | null>(null);
  const [rolling, setRolling] = useState(false);

  const cities = useMemo(() => cityChoices(options), [options]);
  // With a single city there is nothing to choose, so it is preselected (but still shown).
  const city = cities.length === 1 ? cities[0].slug : cities.some((c) => c.slug === f.city) ? f.city : "";
  const boroughs = boroughChoices(options, city);
  const borough = boroughs.some((b) => b.slug === f.borough) ? f.borough : "";
  const districts = districtChoices(options, city, borough);
  const district = districts.some((d) => d.slug === f.district) ? f.district : "";

  const filter: DiceFilter | null =
    f.mode === "near"
      ? center ? { mode: "near", center, radiusKm: f.radiusKm } : null
      : { mode: "area", city, borough, district };
  const pool = filter ? filterPool(options, filter) : [];

  // Restore the last filter (client only, so server and client render the same first).
  useEffect(() => {
    try {
      const saved = JSON.parse(localStorage.getItem(STORAGE_KEY) ?? "null");
      if (saved && typeof saved === "object") setF({ ...DEFAULTS, ...saved });
    } catch { /* ignore */ }
  }, []);

  function update(patch: Partial<Saved>) {
    const next = { ...f, ...patch };
    setF(next);
    setPick(null);
    try { localStorage.setItem(STORAGE_KEY, JSON.stringify(next)); } catch { /* ignore */ }
  }

  async function locate() {
    setLocating(true);
    setLocError(null);
    try {
      setCenter(await getPosition());
    } catch (e) {
      setLocError((e as Error).message);
    }
    setLocating(false);
  }

  // Asking for the position needs the near mode to be visible, including after a reload.
  useEffect(() => {
    if (f.mode === "near" && !center && !locating && !locError) locate();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [f.mode]);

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

  const shopCount = pool.length === 1 ? "1 Laden" : `${pool.length} Läden`;
  let hint = "Lass den Zufall entscheiden – gute Läden kommen öfter dran.";
  if (f.mode === "near" && locating) hint = "Standort wird ermittelt …";
  else if (f.mode === "near" && locError) hint = locError;
  else if (filter && !pool.length) {
    hint = f.mode === "near" ? `Kein Laden im Umkreis von ${radiusLabel(f.radiusKm)}. Größerer Radius?` : "Hier gibt es noch keine Läden.";
  }

  return (
    <div className="card relative flex flex-col overflow-hidden p-5">
      <div className="pointer-events-none absolute -right-6 -top-6 text-8xl opacity-[0.07]">🎲</div>

      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <div className="eyebrow">Hunger?</div>
          <h2 className="mt-1 font-display text-xl font-semibold">Wohin heute?</h2>
        </div>
        <div className="segmented relative" role="tablist" aria-label="Eingrenzen nach">
          <button role="tab" aria-selected={f.mode === "area"} data-active={f.mode === "area"} onClick={() => update({ mode: "area" })} disabled={rolling}>
            <MapIcon size={14} className="mr-1.5" /> Gebiet
          </button>
          <button role="tab" aria-selected={f.mode === "near"} data-active={f.mode === "near"} onClick={() => update({ mode: "near" })} disabled={rolling}>
            <LocateFixed size={14} className="mr-1.5" /> In der Nähe
          </button>
        </div>
      </div>

      <div className="mt-4">
        {f.mode === "area" ? (
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
            <AreaSelect label="Stadt" all="Alle Städte" value={city} choices={cities} disabled={rolling || cities.length < 2}
              wide={!boroughs.length && !districts.length}
              onChange={(v) => update({ city: v, borough: "", district: "" })} />
            {boroughs.length > 0 && (
              <AreaSelect label="Stadtbezirk" all="Alle Bezirke" value={borough} choices={boroughs} disabled={rolling}
                onChange={(v) => update({ borough: v, district: "" })} />
            )}
            {districts.length > 0 && (
              <AreaSelect label="Stadtteil" all="Alle Stadtteile" value={district} choices={districts} disabled={rolling}
                wide={boroughs.length > 0}
                onChange={(v) => update({ district: v })} />
            )}
          </div>
        ) : (
          <div className="flex flex-col gap-1">
            <span className="text-[11px] font-medium uppercase tracking-wider text-ink/40">Umkreis</span>
            <div className="flex flex-wrap items-center gap-2">
              {RADIUS_STEPS_KM.map((km) => (
                <button key={km} onClick={() => update({ radiusKm: km })} disabled={rolling}
                  className={`pill ${f.radiusKm === km ? "border-gold/60 bg-gold-soft text-gold" : ""}`}>
                  {radiusLabel(km)}
                </button>
              ))}
              <button onClick={locate} disabled={locating || rolling} className="btn-ghost ml-auto px-2 text-xs" title="Standort neu ermitteln">
                {locating ? <Loader2 size={14} className="animate-spin" /> : <LocateFixed size={14} />} Standort
              </button>
            </div>
          </div>
        )}
      </div>

      <div className="mt-4 min-h-[68px]">
        {pick ? (
          <Link href={`/shops/${pick.id}`} className={`block rounded-xl bg-raised p-3 transition ${rolling ? "opacity-60" : "ring-1 ring-gold/30 hover:ring-gold/60"}`}>
            <div className="flex items-center justify-between gap-3">
              <span className="truncate font-display text-lg font-semibold">{pick.name}</span>
              <span className="font-bold text-gold">{formatScore(pick.score)}</span>
            </div>
            <div className="flex items-center gap-1 text-xs text-ink/50">
              <MapPin size={11} />{pick.place}
              {center && <span className="ml-auto">{formatDistance(distanceKm(center, pick))} entfernt</span>}
            </div>
          </Link>
        ) : (
          <div className="flex min-h-[68px] items-center rounded-xl border border-dashed border-line px-3 text-sm text-ink/50">{hint}</div>
        )}
        {pick && (
          <a href={googleMapsUrl(pick)} target="_blank" rel="noreferrer"
            className={`mt-1.5 flex w-fit items-center gap-1 ml-auto text-xs text-ink/50 hover:text-gold ${rolling ? "invisible" : ""}`}>
            <ExternalLink size={11} /> In Google Maps öffnen
          </a>
        )}
      </div>

      <button onClick={roll} disabled={rolling || !pool.length} className="btn-primary mt-3 w-full py-2.5">
        <Dices size={16} /> {pick ? "Nochmal" : "Würfeln"}
        {filter && <span className="font-normal opacity-60">· {shopCount}</span>}
      </button>
    </div>
  );
}
