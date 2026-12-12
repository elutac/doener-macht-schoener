"use client";

import dynamic from "next/dynamic";
import Link from "next/link";
import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { Building2, Check, CheckCircle2, Clock, Globe, Loader2, LocateFixed, Search } from "lucide-react";
import { formatDistance, getPosition, type LatLng } from "@/lib/geo";

const MapView = dynamic(() => import("@/components/MapView"), {
  ssr: false,
  loading: () => <div className="h-[300px] animate-pulse bg-raised" />,
});

interface Result {
  osmId: string;
  name: string;
  lat: number;
  lng: number;
  street?: string;
  houseNumber?: string;
  postcode?: string;
  city?: string;
  suburb?: string;
  website?: string;
  phone?: string;
  openingHours?: string;
  cuisine?: string;
  isDoner: boolean;
  distance: number;
  existingShopId: string | null;
}

const RADII = [500, 1000, 2000, 5000];

export default function DiscoverClient({ cities }: { cities: Array<{ name: string; lat: number | null; lng: number | null }> }) {
  const router = useRouter();
  const [mode, setMode] = useState<"city" | "near">("city");
  const [center, setCenter] = useState<(LatLng & { label: string; city?: boolean }) | null>(null);
  const [place, setPlace] = useState("");
  const [radius, setRadius] = useState(1000);
  const [results, setResults] = useState<Result[] | null>(null);
  const [onlyDoner, setOnlyDoner] = useState(true);
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [busy, setBusy] = useState<null | "locate" | "search">(null);
  const [error, setError] = useState<string | null>(null);
  const [progress, setProgress] = useState<{ done: number; total: number; failed: string[] } | null>(null);
  const [imported, setImported] = useState<Record<string, string>>({});
  const [hover, setHover] = useState<string | undefined>();

  async function search(c: LatLng & { label: string }, r = radius) {
    await runSearch(`/api/discover?lat=${c.lat}&lng=${c.lng}&radius=${r}`, { lat: c.lat, lng: c.lng, label: c.label });
  }

  async function searchCity(e?: React.FormEvent) {
    e?.preventDefault();
    const q = place.trim();
    if (!q) return;
    await runSearch(`/api/discover?city=${encodeURIComponent(q)}`, null, q);
  }

  async function runSearch(url: string, c: (LatLng & { label: string }) | null, cityLabel?: string) {
    setCenter(c ?? (cityLabel ? { lat: 0, lng: 0, label: cityLabel, city: true } : null));
    setBusy("search");
    setError(null);
    setResults(null);
    try {
      const res = await fetch(url);
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? "Suche fehlgeschlagen");
      const list: Result[] = data.results;
      if (data.area) setCenter({ lat: data.area.lat, lng: data.area.lng, label: data.area.name, city: true });
      setResults(list);
      // Preselect clear döner places that aren't in the app yet.
      setSelected(new Set(list.filter((x) => x.isDoner && !x.existingShopId).map((x) => x.osmId)));
    } catch (e) {
      setError((e as Error).message);
    }
    setBusy(null);
  }

  async function useMyLocation() {
    setBusy("locate");
    setError(null);
    try {
      const p = await getPosition();
      await search({ ...p, label: "deinem Standort" });
    } catch (e) {
      setError((e as Error).message);
      setBusy(null);
    }
  }

  async function searchPlace(e?: React.FormEvent) {
    e?.preventDefault();
    const q = place.trim();
    if (!q) return;
    const known = cities.find((c) => c.name.toLowerCase() === q.toLowerCase() && c.lat !== null);
    if (known) return search({ lat: known.lat!, lng: known.lng!, label: known.name });
    setBusy("search");
    setError(null);
    const res = await fetch(`/api/geocode?q=${encodeURIComponent(q)}`);
    const first = (await res.json()).results?.[0];
    if (!first) {
      setError("Ort nicht gefunden.");
      setBusy(null);
      return;
    }
    await search({ lat: first.lat, lng: first.lng, label: q });
  }

  const visible = useMemo(
    () => (results ?? []).filter((r) => !onlyDoner || r.isDoner || r.existingShopId),
    [results, onlyDoner]
  );
  const importable = visible.filter((r) => !r.existingShopId && !imported[r.osmId]);
  const chosen = importable.filter((r) => selected.has(r.osmId));

  function toggle(id: string) {
    setSelected((s) => {
      const n = new Set(s);
      if (n.has(id)) n.delete(id);
      else n.add(id);
      return n;
    });
  }

  async function importSelected() {
    const list = chosen;
    if (!list.length) return;
    setProgress({ done: 0, total: list.length, failed: [] });
    for (const r of list) {
      const res = await fetch("/api/discover/import", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(r),
      });
      const data = await res.json().catch(() => ({}));
      if (res.ok || res.status === 409) {
        setImported((m) => ({ ...m, [r.osmId]: data.shop?.id }));
      }
      setProgress((p) => p && {
        ...p,
        done: p.done + 1,
        failed: res.ok || res.status === 409 ? p.failed : [...p.failed, r.name],
      });
    }
    setSelected(new Set());
    router.refresh();
  }

  const address = (r: Result) =>
    [[r.street, r.houseNumber].filter(Boolean).join(" "), r.suburb].filter(Boolean).join(", ") || r.city || "";

  return (
    <div className={`space-y-4 ${chosen.length > 0 || progress ? "pb-20" : ""}`}>
      <div className="card space-y-3 p-4">
        <div className="segmented grid grid-cols-2 sm:inline-flex">
          <button data-active={mode === "city"} onClick={() => setMode("city")}>
            <Building2 size={15} /> Ganze Stadt
          </button>
          <button data-active={mode === "near"} onClick={() => setMode("near")}>
            <LocateFixed size={15} /> Umkreis
          </button>
        </div>
        {mode === "city" ? (
          <form onSubmit={searchCity} className="flex gap-2">
            <div className="relative flex-1">
              <Search size={16} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-ink/35" />
              <input
                value={place}
                onChange={(e) => setPlace(e.target.value)}
                list="discover-cities"
                placeholder="Stadt oder Stadtteil, z. B. Dresden"
                className="input pl-9"
                aria-label="Stadt"
              />
            </div>
            <button type="submit" disabled={!!busy || !place.trim()} className="btn-primary">
              {busy === "search" ? <Loader2 size={16} className="animate-spin" /> : <Search size={16} />}
              Alle finden
            </button>
          </form>
        ) : (
          <>
            <button onClick={useMyLocation} disabled={!!busy} className="btn-primary w-full py-3 text-base sm:w-auto sm:text-sm">
              {busy === "locate" ? <Loader2 size={18} className="animate-spin" /> : <LocateFixed size={18} />}
              In meiner Nähe suchen
            </button>
            <form onSubmit={searchPlace} className="flex gap-2">
              <div className="relative flex-1">
                <Search size={16} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-ink/35" />
                <input
                  value={place}
                  onChange={(e) => setPlace(e.target.value)}
                  list="discover-cities"
                  placeholder="…oder Stadt / Stadtteil / Adresse"
                  className="input pl-9"
                  aria-label="Ort"
                />
              </div>
              <button type="submit" disabled={!!busy || !place.trim()} className="btn">Suchen</button>
            </form>
            <div className="flex items-center gap-3">
              <span className="text-xs font-medium uppercase tracking-wider text-ink/45">Umkreis</span>
              <div className="segmented grid flex-1 grid-cols-4 sm:inline-flex sm:flex-none">
                {RADII.map((r) => (
                  <button
                    key={r}
                    data-active={radius === r}
                    onClick={() => {
                      setRadius(r);
                      if (center) search(center, r);
                    }}
                  >
                    {r < 1000 ? `${r} m` : `${r / 1000} km`}
                  </button>
                ))}
              </div>
            </div>
          </>
        )}
        <datalist id="discover-cities">
          {cities.map((c) => <option key={c.name} value={c.name} />)}
        </datalist>
      </div>

      {error && <p className="rounded-xl bg-red-500/10 px-3 py-2 text-sm text-red-300">{error}</p>}

      {busy === "search" && (
        <div className="card flex items-center gap-3 p-5 text-sm text-ink/60">
          <Loader2 size={18} className="animate-spin text-gold" />
          Suche Dönerläden{center ? ` ${center.city ? "in" : "um"} ${center.label}` : ""}… (OpenStreetMap kann {center?.city ? "bei großen Städten bis zu einer Minute" : "ein paar Sekunden"} brauchen)
        </div>
      )}

      {results && center && (
        <>
          <div className="card overflow-hidden">
            <MapView
              height={300}
              highlightId={hover}
              shops={visible.map((r) => ({
                id: r.osmId,
                name: r.name,
                lat: r.lat,
                lng: r.lng,
                overall: null,
                subtitle: address(r),
                firstPhoto: null,
                href: r.existingShopId ?? imported[r.osmId] ? `/shops/${r.existingShopId ?? imported[r.osmId]}` : null,
                pin:
                  r.existingShopId || imported[r.osmId]
                    ? { color: "#5cbf72", emoji: "✓", note: "in der App" }
                    : selected.has(r.osmId)
                      ? { color: "#f2a93b", emoji: "🥙", note: "ausgewählt" }
                      : { color: "#7a7266", emoji: "🥙", note: "nicht ausgewählt" },
              }))}
            />
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="text-sm text-ink/55">
              {visible.length} Treffer {center.city ? "in" : "um"} {center.label}
              {results.length !== visible.length && ` (+${results.length - visible.length} türkisch/orientalisch)`}
            </p>
            <div className="flex gap-2">
              <button className="pill" data-active={onlyDoner} onClick={() => setOnlyDoner((v) => !v)}>
                {onlyDoner && <Check size={14} />} Nur Döner & Kebab
              </button>
              {importable.length > 0 && (
                <button
                  className="pill"
                  onClick={() =>
                    setSelected(chosen.length === importable.length ? new Set() : new Set(importable.map((r) => r.osmId)))
                  }
                >
                  {chosen.length === importable.length ? "Keine" : "Alle"} auswählen
                </button>
              )}
            </div>
          </div>

          {visible.length === 0 ? (
            <p className="rounded-2xl border border-dashed border-line p-8 text-center text-sm text-ink/50">
              {center.city ? "Nichts gefunden. Stimmt der Ortsname?" : "Nichts gefunden. Größeren Umkreis probieren?"}
            </p>
          ) : (
            <ul className="card divide-y divide-line overflow-hidden">
              {visible.map((r) => {
                const shopId = r.existingShopId ?? imported[r.osmId];
                const isChosen = selected.has(r.osmId);
                return (
                  <li key={r.osmId} onMouseEnter={() => setHover(r.osmId)} onMouseLeave={() => setHover(undefined)}>
                    {shopId ? (
                      <Link href={`/shops/${shopId}`} className="flex items-center gap-3 px-4 py-3 opacity-70 hover:opacity-100">
                        <CheckCircle2 size={22} className="shrink-0 text-veg" />
                        <div className="min-w-0 flex-1">
                          <div className="truncate font-medium">{r.name}</div>
                          <div className="truncate text-xs text-ink/45">{imported[r.osmId] ? "Gerade übernommen" : "Schon in der App"} · {address(r)}</div>
                        </div>
                        {!center.city && <span className="shrink-0 text-xs text-ink/45">{formatDistance(r.distance)}</span>}
                      </Link>
                    ) : (
                      <button onClick={() => toggle(r.osmId)} className="flex w-full items-center gap-3 px-4 py-3 text-left transition hover:bg-raised/60">
                        <span
                          className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-lg border transition ${
                            isChosen ? "border-gold bg-gold text-night" : "border-line bg-night"
                          }`}
                        >
                          {isChosen && <Check size={15} strokeWidth={3} />}
                        </span>
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center gap-2">
                            <span className="truncate font-medium">{r.name}</span>
                            {!r.isDoner && <span className="chip shrink-0">{r.cuisine?.split(";")[0] ?? "türkisch"}</span>}
                          </div>
                          <div className="truncate text-xs text-ink/45">{address(r) || "Adresse wird ermittelt"}</div>
                          {(r.openingHours || r.website) && (
                            <div className="mt-0.5 flex gap-3 text-[11px] text-ink/35">
                              {r.openingHours && <span className="flex items-center gap-1"><Clock size={10} /> Öffnungszeiten</span>}
                              {r.website && <span className="flex items-center gap-1"><Globe size={10} /> Website</span>}
                            </div>
                          )}
                        </div>
                        {!center.city && <span className="shrink-0 text-xs text-ink/45">{formatDistance(r.distance)}</span>}
                      </button>
                    )}
                  </li>
                );
              })}
            </ul>
          )}

          <p className="text-center text-[11px] text-ink/35">
            Daten © OpenStreetMap-Mitwirkende (ODbL). Fehlt ein Laden? <Link href="/shops/new" className="text-gold/70 hover:text-gold">Manuell anlegen</Link>
          </p>
        </>
      )}

      {/* Sticky action bar (sits above the phone tab bar) */}
      {(chosen.length > 0 || progress) && (
        <div className="fixed inset-x-0 bottom-[calc(4.75rem+env(safe-area-inset-bottom))] z-[999] px-4 lg:bottom-6">
          <div className="card mx-auto flex max-w-xl items-center gap-3 border-gold/30 p-3 shadow-glow">
            {progress && progress.done < progress.total ? (
              <>
                <Loader2 size={18} className="shrink-0 animate-spin text-gold" />
                <div className="flex-1">
                  <div className="text-sm">Übernehme {progress.done + 1} von {progress.total}…</div>
                  <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-night">
                    <div className="h-full rounded-full bg-gold transition-all" style={{ width: `${(progress.done / progress.total) * 100}%` }} />
                  </div>
                </div>
              </>
            ) : progress ? (
              <>
                <CheckCircle2 size={20} className="shrink-0 text-veg" />
                <div className="flex-1 text-sm">
                  {progress.total - progress.failed.length} Läden übernommen
                  {progress.failed.length > 0 && <span className="text-red-300"> · {progress.failed.length} fehlgeschlagen</span>}
                </div>
                {chosen.length > 0 ? (
                  <button onClick={importSelected} className="btn-primary shrink-0">{chosen.length} übernehmen</button>
                ) : (
                  <>
                    <Link href="/shops" className="btn-primary shrink-0">Zu den Läden</Link>
                    <button onClick={() => setProgress(null)} className="btn-ghost shrink-0 px-2" aria-label="Schließen">✕</button>
                  </>
                )}
              </>
            ) : (
              <>
                <div className="flex-1 text-sm">
                  <span className="font-semibold">{chosen.length}</span> {chosen.length === 1 ? "Laden" : "Läden"} ausgewählt
                </div>
                <button onClick={importSelected} className="btn-primary shrink-0">Übernehmen</button>
              </>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
