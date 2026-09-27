"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import type { GeocodeResult } from "@/lib/geocode";

export default function NewShopPage() {
  const router = useRouter();
  const [name, setName] = useState("");
  const [addressQuery, setAddressQuery] = useState("");
  const [results, setResults] = useState<GeocodeResult[]>([]);
  const [selected, setSelected] = useState<GeocodeResult | null>(null);
  const [notes, setNotes] = useState("");
  const [searching, setSearching] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function search() {
    if (addressQuery.trim().length < 3) return;
    setSearching(true);
    setError(null);
    try {
      const res = await fetch(`/api/geocode?q=${encodeURIComponent(addressQuery)}`);
      const data = await res.json();
      setResults(data.results ?? []);
      if ((data.results ?? []).length === 0) setError("Keine Treffer gefunden.");
    } catch {
      setError("Suche fehlgeschlagen.");
    } finally {
      setSearching(false);
    }
  }

  async function save(e: React.FormEvent) {
    e.preventDefault();
    if (!selected) {
      setError("Bitte zuerst eine Adresse auswählen.");
      return;
    }
    setSaving(true);
    setError(null);
    const res = await fetch("/api/shops", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        name,
        address: selected.displayName,
        city: selected.city,
        lat: selected.lat,
        lng: selected.lng,
        notes,
      }),
    });
    setSaving(false);
    if (!res.ok) {
      const data = await res.json().catch(() => ({}));
      setError(data.error ?? "Speichern fehlgeschlagen");
      return;
    }
    const { shop } = await res.json();
    router.push(`/shops/${shop.id}`);
    router.refresh();
  }

  return (
    <div className="mx-auto max-w-xl">
      <h1 className="mb-6 text-2xl font-bold text-doener-cream">Neuer Laden</h1>
      <form onSubmit={save} className="space-y-5">
        <div>
          <label className="mb-1 block text-sm text-doener-cream/70">Name</label>
          <input
            value={name}
            onChange={(e) => setName(e.target.value)}
            required
            placeholder="z. B. Imren Grill"
            className="w-full rounded-md border border-doener-border bg-doener-card px-3 py-2 text-doener-cream outline-none focus:border-doener-gold"
          />
        </div>

        <div>
          <label className="mb-1 block text-sm text-doener-cream/70">
            Adresse suchen
          </label>
          <div className="flex gap-2">
            <input
              value={addressQuery}
              onChange={(e) => setAddressQuery(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter") {
                  e.preventDefault();
                  search();
                }
              }}
              placeholder="Straße, Stadt…"
              className="flex-1 rounded-md border border-doener-border bg-doener-card px-3 py-2 text-doener-cream outline-none focus:border-doener-gold"
            />
            <button
              type="button"
              onClick={search}
              disabled={searching}
              className="rounded-md border border-doener-border px-4 text-doener-cream hover:bg-doener-card disabled:opacity-50"
            >
              {searching ? "…" : "Suchen"}
            </button>
          </div>

          {results.length > 0 && (
            <ul className="mt-2 space-y-1">
              {results.map((r, i) => (
                <li key={i}>
                  <button
                    type="button"
                    onClick={() => {
                      setSelected(r);
                      setResults([]);
                      setAddressQuery(r.displayName);
                    }}
                    className="w-full rounded-md border border-doener-border bg-doener-card px-3 py-2 text-left text-sm text-doener-cream/80 hover:border-doener-gold/50"
                  >
                    {r.displayName}
                  </button>
                </li>
              ))}
            </ul>
          )}

          {selected && (
            <p className="mt-2 text-xs text-doener-veggie">
              ✓ {selected.displayName} ({selected.lat.toFixed(4)},{" "}
              {selected.lng.toFixed(4)})
            </p>
          )}
        </div>

        <div>
          <label className="mb-1 block text-sm text-doener-cream/70">
            Notizen (optional)
          </label>
          <textarea
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            rows={3}
            className="w-full rounded-md border border-doener-border bg-doener-card px-3 py-2 text-doener-cream outline-none focus:border-doener-gold"
          />
        </div>

        {error && <p className="text-sm text-red-400">{error}</p>}

        <button
          type="submit"
          disabled={saving}
          className="rounded-md bg-doener-gold px-5 py-2 font-semibold text-doener-bg hover:opacity-90 disabled:opacity-50"
        >
          {saving ? "Speichern…" : "Laden speichern"}
        </button>
      </form>
    </div>
  );
}
