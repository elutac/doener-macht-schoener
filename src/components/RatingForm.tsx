"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import StarRating from "@/components/StarRating";
import { CATEGORIES, computeOverall, KINDS } from "@/lib/scoring";

interface ExistingRating {
  kind: string;
  ambiente: number;
  freundlichkeit: number;
  lage: number;
  preisLeistung: number;
  geschmack: number;
  priceEuro: number | null;
  comment: string | null;
  visitedAt: string;
}

export default function RatingForm({
  shopId,
  existing,
}: {
  shopId: string;
  existing?: ExistingRating;
}) {
  const router = useRouter();
  const [kind, setKind] = useState<string>(existing?.kind ?? "normal");
  const [scores, setScores] = useState<Record<string, number>>({
    ambiente: existing?.ambiente ?? 0,
    freundlichkeit: existing?.freundlichkeit ?? 0,
    lage: existing?.lage ?? 0,
    preisLeistung: existing?.preisLeistung ?? 0,
    geschmack: existing?.geschmack ?? 0,
  });
  const [price, setPrice] = useState(existing?.priceEuro?.toString() ?? "");
  const [comment, setComment] = useState(existing?.comment ?? "");
  const [visitedAt, setVisitedAt] = useState(
    (existing?.visitedAt ?? new Date().toISOString()).slice(0, 10)
  );
  const [file, setFile] = useState<File | null>(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const overall = computeOverall(scores as never);
  const complete = Object.values(scores).every((v) => v > 0);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!complete) {
      setError("Bitte alle Kategorien bewerten.");
      return;
    }
    setSaving(true);
    setError(null);

    const res = await fetch("/api/ratings", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        shopId,
        kind,
        ...scores,
        priceEuro: price ? parseFloat(price) : undefined,
        comment,
        visitedAt: new Date(visitedAt).toISOString(),
      }),
    });

    if (!res.ok) {
      const data = await res.json().catch(() => ({}));
      setError(data.error ?? "Speichern fehlgeschlagen");
      setSaving(false);
      return;
    }

    const { rating } = await res.json();

    if (file) {
      const fd = new FormData();
      fd.append("file", file);
      fd.append("shopId", shopId);
      fd.append("ratingId", rating.id);
      await fetch("/api/photos", { method: "POST", body: fd });
    }

    setSaving(false);
    router.refresh();
  }

  return (
    <form
      onSubmit={submit}
      className="space-y-5 rounded-xl border border-doener-border bg-doener-card p-5"
    >
      <div className="flex items-center justify-between">
        <h3 className="font-semibold text-doener-cream">
          {existing ? "Bewertung bearbeiten" : "Bewerten"}
        </h3>
        <div className="flex rounded-lg border border-doener-border p-0.5">
          {KINDS.map((k) => (
            <button
              key={k}
              type="button"
              onClick={() => setKind(k)}
              className={`rounded-md px-3 py-1 text-sm ${
                kind === k
                  ? k === "veggie"
                    ? "bg-doener-veggie text-doener-bg"
                    : "bg-doener-meat text-doener-cream"
                  : "text-doener-cream/60"
              }`}
            >
              {k === "veggie" ? "Veggie 🥬" : "Normal 🥩"}
            </button>
          ))}
        </div>
      </div>

      <div className="space-y-3">
        {CATEGORIES.map((c) => (
          <div key={c.key} className="flex items-center justify-between">
            <span className="text-sm text-doener-cream/80">{c.label}</span>
            <div className="flex items-center gap-3">
              <StarRating
                value={scores[c.key]}
                onChange={(v) => setScores((s) => ({ ...s, [c.key]: v }))}
              />
              <span className="w-8 text-right text-sm text-doener-cream/50">
                {scores[c.key] > 0 ? scores[c.key].toFixed(1) : "—"}
              </span>
            </div>
          </div>
        ))}
      </div>

      <div className="flex items-center justify-between rounded-lg bg-doener-bg px-4 py-3">
        <span className="text-sm text-doener-cream/70">Gesamt</span>
        <span className="text-xl font-bold text-doener-gold">
          {complete ? overall.toFixed(2) : "—"}
        </span>
      </div>

      <div className="grid grid-cols-2 gap-3">
        <div>
          <label className="mb-1 block text-xs text-doener-cream/60">
            Preis (€)
          </label>
          <input
            type="number"
            step="0.10"
            value={price}
            onChange={(e) => setPrice(e.target.value)}
            placeholder="7.50"
            className="w-full rounded-md border border-doener-border bg-doener-bg px-3 py-2 text-sm text-doener-cream outline-none focus:border-doener-gold"
          />
        </div>
        <div>
          <label className="mb-1 block text-xs text-doener-cream/60">
            Besucht am
          </label>
          <input
            type="date"
            value={visitedAt}
            onChange={(e) => setVisitedAt(e.target.value)}
            className="w-full rounded-md border border-doener-border bg-doener-bg px-3 py-2 text-sm text-doener-cream outline-none focus:border-doener-gold"
          />
        </div>
      </div>

      <div>
        <label className="mb-1 block text-xs text-doener-cream/60">
          Kommentar
        </label>
        <textarea
          value={comment}
          onChange={(e) => setComment(e.target.value)}
          rows={2}
          className="w-full rounded-md border border-doener-border bg-doener-bg px-3 py-2 text-sm text-doener-cream outline-none focus:border-doener-gold"
        />
      </div>

      <div>
        <label className="mb-1 block text-xs text-doener-cream/60">
          Foto (optional)
        </label>
        <input
          type="file"
          accept="image/*"
          onChange={(e) => setFile(e.target.files?.[0] ?? null)}
          className="w-full text-sm text-doener-cream/70 file:mr-3 file:rounded-md file:border-0 file:bg-doener-border file:px-3 file:py-1.5 file:text-doener-cream"
        />
      </div>

      {error && <p className="text-sm text-red-400">{error}</p>}

      <button
        type="submit"
        disabled={saving}
        className="w-full rounded-md bg-doener-gold py-2 font-semibold text-doener-bg hover:opacity-90 disabled:opacity-50"
      >
        {saving ? "Speichern…" : existing ? "Aktualisieren" : "Bewertung speichern"}
      </button>
    </form>
  );
}
