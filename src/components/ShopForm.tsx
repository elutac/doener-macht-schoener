"use client";

import dynamic from "next/dynamic";
import { useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { Crosshair, Loader2, MapPin, RefreshCw, Search } from "lucide-react";
import MapsLinkImport from "@/components/MapsLinkImport";
import type { GeocodeResult } from "@/lib/geocode";
import type { ShopFromLink } from "@/lib/shopFromLink";
import { slugify } from "@/lib/slug";

const MapView = dynamic(() => import("@/components/MapView"), {
  ssr: false,
  loading: () => <div className="h-[280px] animate-pulse rounded-2xl bg-raised" />,
});

export interface CityOption {
  id: string;
  name: string;
  lat: number | null;
  lng: number | null;
  districts: Array<{ id: string; name: string }>;
}

export interface ShopFormValues {
  id?: string;
  name: string;
  address: string;
  lat: number | null;
  lng: number | null;
  cityName: string;
  districtName: string;
  notes: string;
  website?: string;
  phone?: string;
  openingHours?: string;
}

export default function ShopForm({
  cities,
  initial,
  rateNext = false,
}: {
  cities: CityOption[];
  initial: ShopFormValues;
  /** Coming from "Neue Bewertung": go straight to the rating form after saving. */
  rateNext?: boolean;
}) {
  const router = useRouter();
  const editing = !!initial.id;
  const [v, setV] = useState<ShopFormValues>(initial);
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<GeocodeResult[]>([]);
  const [searching, setSearching] = useState(false);
  const [locating, setLocating] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [moved, setMoved] = useState(false);
  const debounce = useRef<ReturnType<typeof setTimeout> | null>(null);
  // Render the map once: inline under the address on phones, in the side column on desktop.
  const [isDesktop, setIsDesktop] = useState(false);
  useEffect(() => {
    const mq = window.matchMedia("(min-width: 1024px)");
    const update = () => setIsDesktop(mq.matches);
    update();
    mq.addEventListener("change", update);
    return () => mq.removeEventListener("change", update);
  }, []);

  const set = <K extends keyof ShopFormValues>(k: K, val: ShopFormValues[K]) =>
    setV((p) => ({ ...p, [k]: val }));

  const city = useMemo(
    () => cities.find((c) => slugify(c.name) === slugify(v.cityName || "-")),
    [cities, v.cityName]
  );

  // Live address suggestions (debounced, Nominatim allows ~1 req/s).
  useEffect(() => {
    if (debounce.current) clearTimeout(debounce.current);
    if (query.trim().length < 4) {
      setResults([]);
      return;
    }
    debounce.current = setTimeout(() => runSearch(query), 700);
    return () => {
      if (debounce.current) clearTimeout(debounce.current);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [query]);

  async function runSearch(q: string) {
    setSearching(true);
    setError(null);
    try {
      // Bias the search toward the chosen city if the query doesn't mention one.
      const biased = city && !q.toLowerCase().includes(city.name.toLowerCase()) ? `${q}, ${city.name}` : q;
      const res = await fetch(`/api/geocode?q=${encodeURIComponent(biased)}`);
      const data = await res.json();
      let list: GeocodeResult[] = data.results ?? [];
      if (list.length === 0 && biased !== q) {
        const res2 = await fetch(`/api/geocode?q=${encodeURIComponent(q)}`);
        list = (await res2.json()).results ?? [];
      }
      setResults(list);
      if (list.length === 0) setError("Keine Treffer – versuch's mit Straße + Stadt oder setz den Pin auf der Karte.");
    } catch {
      setError("Adresssuche fehlgeschlagen.");
    } finally {
      setSearching(false);
    }
  }

  function applyGeocode(r: GeocodeResult, keepCoords = false) {
    setV((p) => ({
      ...p,
      address: r.shortAddress,
      lat: keepCoords ? p.lat : r.lat,
      lng: keepCoords ? p.lng : r.lng,
      cityName: r.city ?? p.cityName,
      districtName: r.district ?? (r.city && slugify(r.city) !== slugify(p.cityName) ? "" : p.districtName),
    }));
    setResults([]);
    setQuery("");
    setMoved(false);
  }

  /** Takes over what the link gave us; fields it doesn't know keep their value. */
  function applyLink(p: ShopFromLink) {
    setV((old) => ({
      ...old,
      name: p.name ?? old.name,
      address: p.address ?? old.address,
      // A new address without a position must not keep the pin of the previous one.
      lat: p.lat ?? (p.address ? null : old.lat),
      lng: p.lng ?? (p.address ? null : old.lng),
      cityName: p.cityName ?? old.cityName,
      districtName: p.cityName ? p.districtName ?? "" : old.districtName,
      website: p.website ?? old.website,
      phone: p.phone ?? old.phone,
      openingHours: p.openingHours ?? old.openingHours,
    }));
    setResults([]);
    setQuery("");
    setMoved(false);
    setError(null);
  }

  async function reverse(lat: number, lng: number) {
    const res = await fetch(`/api/geocode/reverse?lat=${lat}&lng=${lng}`);
    const data = await res.json();
    if (data.result) applyGeocode(data.result, true);
  }

  function locate() {
    if (!navigator.geolocation) return setError("Standort wird nicht unterstützt.");
    setLocating(true);
    navigator.geolocation.getCurrentPosition(
      async (pos) => {
        const { latitude: lat, longitude: lng } = pos.coords;
        setV((p) => ({ ...p, lat, lng }));
        await reverse(lat, lng).catch(() => {});
        setLocating(false);
      },
      () => {
        setLocating(false);
        setError("Standort konnte nicht ermittelt werden.");
      },
      { enableHighAccuracy: true, timeout: 10000 }
    );
  }

  function startOnMap() {
    const c = city?.lat != null && city.lng != null ? [city.lat, city.lng] : [51.1657, 10.4515];
    setV((p) => ({ ...p, lat: c[0], lng: c[1] }));
    setMoved(true);
  }

  async function save(e: React.FormEvent) {
    e.preventDefault();
    if (v.lat === null || v.lng === null) return setError("Bitte eine Position wählen.");
    if (!v.cityName.trim()) return setError("Bitte eine Stadt angeben.");
    setSaving(true);
    setError(null);
    const res = await fetch(editing ? `/api/shops/${v.id}` : "/api/shops", {
      method: editing ? "PATCH" : "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        name: v.name,
        address: v.address || `${v.lat.toFixed(5)}, ${v.lng.toFixed(5)}`,
        lat: v.lat,
        lng: v.lng,
        cityName: v.cityName,
        districtName: v.districtName,
        notes: v.notes,
        website: v.website,
        phone: v.phone,
        openingHours: v.openingHours,
      }),
    });
    if (!res.ok) {
      const data = await res.json().catch(() => ({}));
      setError(data.error ?? "Speichern fehlgeschlagen");
      setSaving(false);
      return;
    }
    const { shop } = await res.json();
    router.push(`/shops/${shop.id}${rateNext ? "#bewerten" : ""}`);
    router.refresh();
  }

  const hasPos = v.lat !== null && v.lng !== null;

  const mapBlock = (mapHeight: number) => (
        <div className="space-y-2">
          <div className="card overflow-hidden">
            {hasPos ? (
              <MapView
                height={mapHeight}
                picker={{
                  lat: v.lat!,
                  lng: v.lng!,
                  onChange: (lat, lng) => {
                    setV((p) => ({ ...p, lat, lng }));
                    setMoved(true);
                  },
                }}
              />
            ) : (
              <div className="flex h-[380px] flex-col items-center justify-center gap-2 p-6 text-center text-ink/45">
                <MapPin size={32} className="text-gold/60" />
                <p className="text-sm">Such eine Adresse oder nutz deinen Standort –<br />dann kannst du den Pin genau platzieren.</p>
              </div>
            )}
          </div>
          {hasPos && (
            <div className="flex flex-wrap items-center justify-between gap-2 px-1 text-xs text-ink/45">
              <span>Pin ziehen oder auf die Karte tippen, um die Position zu korrigieren.</span>
              {moved && (
                <button
                  type="button"
                  onClick={() => reverse(v.lat!, v.lng!)}
                  className="inline-flex items-center gap-1 text-gold/80 hover:text-gold"
                >
                  <RefreshCw size={12} /> Adresse vom Pin übernehmen
                </button>
              )}
            </div>
          )}
        </div>
  );

  return (
    <form onSubmit={save} className="grid gap-6 lg:grid-cols-[1fr_1.1fr] lg:items-start">
      <div className="card space-y-5 p-5 sm:p-6">
        {!editing && <MapsLinkImport onImport={applyLink} />}

        <div>
          <label className="label" htmlFor="name">Name</label>
          <input
            id="name"
            value={v.name}
            onChange={(e) => set("name", e.target.value)}
            required
            autoFocus={!editing}
            placeholder="z. B. Imren Grill"
            className="input text-base"
          />
        </div>

        <div className="relative">
          <label className="label" htmlFor="addr">Adresse suchen</label>
          <div className="flex gap-2">
            <div className="relative flex-1">
              <Search size={16} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-ink/35" />
              <input
                id="addr"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter") {
                    e.preventDefault();
                    runSearch(query);
                  }
                }}
                placeholder={city ? `Straße in ${city.name}…` : "Straße, Stadt…"}
                className="input pl-9"
                autoComplete="off"
              />
              {searching && (
                <Loader2 size={16} className="absolute right-3 top-1/2 -translate-y-1/2 animate-spin text-ink/40" />
              )}
            </div>
            <button type="button" onClick={locate} className="btn" title="Mein Standort" disabled={locating}>
              {locating ? <Loader2 size={16} className="animate-spin" /> : <Crosshair size={16} />}
              Hier
            </button>
          </div>

          {results.length > 0 && (
            <ul className="absolute z-20 mt-2 w-full overflow-hidden rounded-xl border border-line bg-raised shadow-card">
              {results.map((r, i) => (
                <li key={i}>
                  <button
                    type="button"
                    onClick={() => applyGeocode(r)}
                    className="flex w-full items-start gap-2 px-3.5 py-2.5 text-left text-sm hover:bg-card"
                  >
                    <MapPin size={15} className="mt-0.5 shrink-0 text-gold" />
                    <span>
                      <span className="block text-ink">{r.shortAddress}</span>
                      <span className="block truncate text-xs text-ink/40">{r.displayName}</span>
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          )}
          {!hasPos && (
            <button type="button" onClick={startOnMap} className="mt-2 text-xs text-gold/80 hover:text-gold">
              …oder Pin manuell auf der Karte setzen
            </button>
          )}
        </div>

        {!isDesktop && hasPos && mapBlock(260)}

        {(hasPos || v.address) && (
          <div>
            <label className="label" htmlFor="address">Adresse (Anzeige)</label>
            <input
              id="address"
              value={v.address}
              onChange={(e) => set("address", e.target.value)}
              className="input"
              placeholder="Straße 1, 12345 Stadt"
            />
          </div>
        )}

        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label className="label" htmlFor="city">Stadt</label>
            <input
              id="city"
              list="city-options"
              value={v.cityName}
              onChange={(e) => set("cityName", e.target.value)}
              required
              placeholder="Berlin"
              className="input"
              autoComplete="off"
            />
            <datalist id="city-options">
              {cities.map((c) => <option key={c.id} value={c.name} />)}
            </datalist>
            {v.cityName.trim() && !city && (
              <p className="mt-1 text-xs text-gold/80">✨ Neue Stadt wird angelegt</p>
            )}
          </div>
          <div>
            <label className="label" htmlFor="district">Stadtteil <span className="normal-case text-ink/30">(optional)</span></label>
            <input
              id="district"
              list="district-options"
              value={v.districtName}
              onChange={(e) => set("districtName", e.target.value)}
              placeholder="Kreuzberg"
              className="input"
              autoComplete="off"
            />
            <datalist id="district-options">
              {city?.districts.map((d) => <option key={d.id} value={d.name} />)}
            </datalist>
            {v.districtName.trim() &&
              city &&
              !city.districts.some((d) => slugify(d.name) === slugify(v.districtName)) && (
                <p className="mt-1 text-xs text-gold/80">✨ Neuer Stadtteil wird angelegt</p>
              )}
          </div>
        </div>

        <div>
          <label className="label" htmlFor="notes">Notizen <span className="normal-case text-ink/30">(optional)</span></label>
          <textarea
            id="notes"
            value={v.notes}
            onChange={(e) => set("notes", e.target.value)}
            rows={3}
            placeholder="Öffnungszeiten, Spezialitäten, Barzahlung…"
            className="input"
          />
        </div>

        <details className="group rounded-xl border border-line" open={!!(v.website || v.phone || v.openingHours)}>
          <summary className="cursor-pointer select-none px-3.5 py-2.5 text-sm text-ink/60">Öffnungszeiten, Telefon, Website</summary>
          <div className="space-y-3 px-3.5 pb-3.5">
            <input value={v.openingHours ?? ""} onChange={(e) => set("openingHours", e.target.value)} placeholder="Mo–So 10:00–23:00" className="input" aria-label="Öffnungszeiten" />
            <input value={v.phone ?? ""} onChange={(e) => set("phone", e.target.value)} placeholder="Telefon" inputMode="tel" className="input" aria-label="Telefon" />
            <input value={v.website ?? ""} onChange={(e) => set("website", e.target.value)} placeholder="https://…" inputMode="url" className="input" aria-label="Website" />
          </div>
        </details>

        {error && <p className="rounded-xl bg-red-500/10 px-3 py-2 text-sm text-red-300">{error}</p>}

        <div className="flex gap-2">
          <button type="submit" disabled={saving || !hasPos} className="btn-primary flex-1 py-2.5">
            {saving && <Loader2 size={16} className="animate-spin" />}
            {editing ? "Änderungen speichern" : rateNext ? "Anlegen und bewerten" : "Laden anlegen"}
          </button>
          <button type="button" onClick={() => router.back()} className="btn">Abbrechen</button>
        </div>
      </div>

      {isDesktop && mapBlock(380)}
    </form>
  );
}
