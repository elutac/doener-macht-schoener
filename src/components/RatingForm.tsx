"use client";

import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { ImagePlus, Loader2, Trash2, X } from "lucide-react";
import OrderFields, { type OrderPresetInfo } from "@/components/OrderFields";
import StarInfo from "@/components/StarInfo";
import StarRating from "@/components/StarRating";
import { photoUrl } from "@/lib/photos";
import {
  CATEGORIES,
  computeOverall,
  effectiveWeights,
  formatScore,
  KINDS,
  scoreColor,
  scoreLabel,
  type CategoryKey,
  type CategoryScores,
  type Kind,
  type MaybeScores,
  type StoredScores,
} from "@/lib/scoring";
import { EMPTY_ORDER, isEmptyOrder, pickPreset, type Order } from "@/lib/order";
import { starDescription } from "@/lib/starDescriptions";
import { CONSUMPTIONS, ratedCategories, SKIPPED_CATEGORIES, type Consumption } from "@/lib/consumption";

export interface ExistingRating extends StoredScores {
  id: string;
  priceEuro: number | null;
  comment: string | null;
  visitedAt: string;
  consumption: Consumption | null;
  order: Order | null;
  photos: { id: string; filename: string }[];
}

/** Fired by the "Bearbeiten" button on a rating card to open it in this form. */
export const EDIT_RATING_EVENT = "edit-rating";

const EMPTY: CategoryScores = { geschmack: 0, preisLeistung: 0, service: 0, ambiente: 0, lage: 0 };

function today() {
  const d = new Date();
  return new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 10);
}

export default function RatingForm({
  shopId,
  existing,
  defaultKind = "normal",
  presets = [],
}: {
  shopId: string;
  existing: Partial<Record<Kind, ExistingRating>>;
  defaultKind?: Kind;
  /** The user's Standardbestellungen (general + this shop's overrides). */
  presets?: OrderPresetInfo[];
}) {
  const router = useRouter();
  const [kind, setKind] = useState<Kind>(defaultKind);
  const current = existing[kind];
  const [scores, setScores] = useState<CategoryScores>(EMPTY);
  const [price, setPrice] = useState("");
  const [comment, setComment] = useState("");
  const [order, setOrder] = useState<Order>(EMPTY_ORDER);
  const preset = pickPreset(presets, shopId, kind);
  const [visitedAt, setVisitedAt] = useState(today());
  const [consumption, setConsumption] = useState<Consumption | null>(null);
  const [files, setFiles] = useState<File[]>([]);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);
  const [removingPhoto, setRemovingPhoto] = useState<string | null>(null);
  // Star value under the pointer per category, to preview its description.
  const [hovered, setHovered] = useState<Partial<Record<CategoryKey, number>>>({});

  // "Bearbeiten" on one of the user's rating cards → switch to that kind.
  useEffect(() => {
    const onEdit = (e: Event) => {
      const k = (e as CustomEvent<Kind>).detail;
      if (KINDS.includes(k)) setKind(k);
    };
    window.addEventListener(EDIT_RATING_EVENT, onEdit);
    return () => window.removeEventListener(EDIT_RATING_EVENT, onEdit);
  }, []);

  // Load the user's rating for the selected kind (or reset for a fresh one).
  useEffect(() => {
    const r = existing[kind];
    setScores(
      r
        ? { geschmack: r.geschmack ?? 0, preisLeistung: r.preisLeistung ?? 0, service: r.service ?? 0, ambiente: r.ambiente ?? 0, lage: r.lage ?? 0 }
        : EMPTY
    );
    setPrice(r?.priceEuro != null ? String(r.priceEuro) : "");
    setComment(r?.comment ?? "");
    // New ratings start from the Standardbestellung; existing ones keep theirs.
    setOrder(r ? (r.order ?? EMPTY_ORDER) : (pickPreset(presets, shopId, kind)?.order ?? EMPTY_ORDER));
    setVisitedAt(r ? r.visitedAt.slice(0, 10) : today());
    setConsumption(r?.consumption ?? null);
    setFiles([]);
    setError(null);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [kind, existing[kind]?.id]);

  // Categories you can't judge for Mitnahme/Lieferung are hidden and don't count.
  const rated = ratedCategories(consumption);
  const shownCategories = CATEGORIES.filter((c) => rated.includes(c.key));
  const weights = effectiveWeights(rated);
  const skippedLabels = consumption
    ? CATEGORIES.filter((c) => (SKIPPED_CATEGORIES[consumption] as readonly string[]).includes(c.key)).map((c) => c.label)
    : [];
  const ratedScores = Object.fromEntries(
    CATEGORIES.map((c) => [c.key, rated.includes(c.key) ? scores[c.key] : null])
  ) as MaybeScores;
  const complete = shownCategories.every((c) => scores[c.key] > 0);
  const overall = complete ? computeOverall(ratedScores) : null;
  const previews = useMemo(() => files.map((f) => URL.createObjectURL(f)), [files]);
  useEffect(() => () => previews.forEach((u) => URL.revokeObjectURL(u)), [previews]);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!complete) return setError(`Bitte alle ${shownCategories.length === 5 ? "fünf" : shownCategories.length === 4 ? "vier" : "drei"} Kategorien bewerten.`);
    const parsedPrice = price.trim() ? parseFloat(price.replace(",", ".")) : null;
    if (parsedPrice !== null && (Number.isNaN(parsedPrice) || parsedPrice < 0)) {
      return setError("Preis ist ungültig.");
    }
    setSaving(true);
    setError(null);

    const res = await fetch(current ? `/api/ratings/${current.id}` : "/api/ratings", {
      method: current ? "PATCH" : "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        shopId,
        kind,
        ...ratedScores,
        priceEuro: parsedPrice,
        comment,
        consumption,
        order: isEmptyOrder(order) ? null : order,
        visitedAt: new Date(`${visitedAt}T12:00:00`).toISOString(),
      }),
    });
    if (!res.ok) {
      const data = await res.json().catch(() => ({}));
      setError(data.error ?? "Speichern fehlgeschlagen");
      setSaving(false);
      return;
    }
    const { rating } = await res.json();

    if (files.length) {
      const fd = new FormData();
      files.forEach((f) => fd.append("file", f));
      fd.append("shopId", shopId);
      fd.append("ratingId", rating.id);
      const up = await fetch("/api/photos", { method: "POST", body: fd });
      if (!up.ok) {
        const data = await up.json().catch(() => ({}));
        setError(`Bewertung gespeichert, aber Foto-Upload fehlgeschlagen: ${data.error ?? up.status}`);
      }
    }

    setFiles([]);
    setSaving(false);
    setSaved(true);
    setTimeout(() => setSaved(false), 2500);
    router.refresh();
  }

  async function remove() {
    if (!current) return;
    const withPhotos = current.photos.length
      ? ` ${current.photos.length === 1 ? "Das zugehörige Foto wird" : `Die ${current.photos.length} zugehörigen Fotos werden`} auch gelöscht.`
      : "";
    if (!confirm(`Deine ${kind === "veggie" ? "Veggie" : "Fleisch"}-Bewertung löschen?${withPhotos} Im Papierkorb (unter Konto) kannst du sie wiederherstellen.`)) return;
    setSaving(true);
    setError(null);
    const res = await fetch(`/api/ratings/${current.id}`, { method: "DELETE" });
    setSaving(false);
    if (!res.ok) setError((await res.json().catch(() => ({}))).error ?? "Löschen fehlgeschlagen");
    router.refresh();
  }

  async function removePhoto(id: string) {
    if (!confirm("Foto löschen? Im Papierkorb (unter Konto) kannst du es wiederherstellen.")) return;
    setRemovingPhoto(id);
    setError(null);
    const res = await fetch(`/api/photos/${id}`, { method: "DELETE" });
    setRemovingPhoto(null);
    if (!res.ok) setError((await res.json().catch(() => ({}))).error ?? "Löschen fehlgeschlagen");
    router.refresh();
  }

  return (
    <form onSubmit={submit} id="bewerten" className="card scroll-mt-24 space-y-5 p-5 sm:p-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h3 className="font-display text-lg font-semibold">
          {current ? "Deine Bewertung" : "Jetzt bewerten"}
        </h3>
        <div className="segmented">
          {KINDS.map((k) => (
            <button
              key={k}
              type="button"
              data-active={kind === k}
              onClick={() => setKind(k)}
              className={kind === k ? (k === "veggie" ? "!text-veg" : "!text-meat") : ""}
            >
              {k === "veggie" ? "🥬 Veggie" : "🥩 Fleisch"}
              {existing[k] && <span className="ml-1 text-[10px] opacity-60">✓</span>}
            </button>
          ))}
        </div>
      </div>

      <div>
        <span className="label" id="consumption-label">
          Gegessen <span className="normal-case tracking-normal text-ink/35">(optional)</span>
        </span>
        <div className="segmented flex w-full sm:inline-flex sm:w-auto" role="radiogroup" aria-labelledby="consumption-label">
          {CONSUMPTIONS.map((c) => (
            <button
              key={c.key}
              type="button"
              role="radio"
              aria-checked={consumption === c.key}
              data-active={consumption === c.key}
              // Tapping the selected option again clears it.
              onClick={() => setConsumption((v) => (v === c.key ? null : c.key))}
              className="flex-1 sm:flex-none"
            >
              <span className="mr-1">{c.emoji}</span>
              {c.label}
            </button>
          ))}
        </div>
        {skippedLabels.length > 0 && (
          <p className="mt-1.5 text-[12px] leading-tight text-ink/45">
            {skippedLabels.join(" und ")} {skippedLabels.length === 1 ? "entfällt" : "entfallen"} und{" "}
            {skippedLabels.length === 1 ? "zählt" : "zählen"} nicht zur Gesamtnote.
          </p>
        )}
      </div>

      <div className="space-y-1">
        {shownCategories.map((c) => {
          const shown = hovered[c.key] ?? scores[c.key];
          const description = starDescription(c.key, shown);
          return (
            // select-none: a long press on the stars must not highlight the text next to them.
            <div key={c.key} className="relative -mx-2 select-none rounded-xl px-2 py-2 hover:bg-raised/60">
              <div className="flex items-center justify-between gap-2">
                <span className="min-w-0 text-sm text-ink/80">
                  <span className="whitespace-nowrap">
                    <span className="mr-1.5">{c.emoji}</span>
                    {c.label}
                    <span className="ml-1.5">
                      <StarInfo category={c.key} label={c.label} value={scores[c.key]} />
                    </span>
                  </span>{" "}
                  <span className="inline-block whitespace-nowrap pl-6 text-[11px] tabular-nums text-ink/40 sm:ml-0.5 sm:pl-0">
                    {Math.round((weights[c.key] ?? 0) * 100)} %
                  </span>
                  {c.hint && <span className="block pl-6 text-[11px] leading-tight text-ink/45">{c.hint}</span>}
                </span>
                <div className="flex shrink-0 items-center gap-2">
                  <StarRating
                    value={scores[c.key]}
                    onChange={(val) => setScores((s) => ({ ...s, [c.key]: val }))}
                    onHoverChange={(val) =>
                      setHovered((h) => {
                        const next = { ...h };
                        if (val === null) delete next[c.key];
                        else next[c.key] = val;
                        return next;
                      })
                    }
                    size={24}
                    label={c.label}
                  />
                  <span className="w-7 text-right text-sm font-semibold tabular-nums text-ink/60">
                    {shown > 0 ? formatScore(shown) : "–"}
                  </span>
                </div>
              </div>
              {description && (
                <p
                  className={`mt-0.5 pl-6 text-[12px] leading-tight transition-colors ${
                    hovered[c.key] != null ? "text-gold/80" : "text-ink/55"
                  }`}
                >
                  {description}
                </p>
              )}
            </div>
          );
        })}
      </div>

      <div
        className="flex items-center justify-between rounded-2xl px-4 py-3 transition-colors"
        style={{ background: `${scoreColor(overall)}14`, boxShadow: `inset 0 0 0 1px ${scoreColor(overall)}33` }}
      >
        <div>
          <div className="text-xs uppercase tracking-wider text-ink/50">Gesamt</div>
          <div className="text-sm text-ink/70">{overall === null ? "Alle Kategorien ausfüllen" : scoreLabel(overall)}</div>
        </div>
        <span className="font-display text-3xl font-bold tabular-nums" style={{ color: scoreColor(overall) }}>
          {overall === null ? "–" : formatScore(overall, 2)}
        </span>
      </div>

      <OrderFields
        key={kind}
        shopId={shopId}
        kind={kind}
        value={order}
        onChange={setOrder}
        preset={preset}
        hasShopPreset={presets.some((p) => p.kind === kind && p.shopId === shopId)}
      />

      <div className="grid grid-cols-2 gap-3">
        <div>
          <label className="label" htmlFor="price">Preis (€)</label>
          <input
            id="price"
            inputMode="decimal"
            value={price}
            onChange={(e) => setPrice(e.target.value)}
            placeholder="7,50"
            className="input"
          />
        </div>
        <div>
          <label className="label" htmlFor="visited">Besucht am</label>
          <input
            id="visited"
            type="date"
            value={visitedAt}
            max={today()}
            onChange={(e) => setVisitedAt(e.target.value)}
            className="input"
          />
        </div>
      </div>

      <div>
        <label className="label" htmlFor="comment">Kommentar</label>
        <textarea
          id="comment"
          value={comment}
          onChange={(e) => setComment(e.target.value)}
          rows={2}
          placeholder="Soße top, Brot etwas trocken…"
          className="input"
        />
      </div>

      <div>
        <span className="label">Fotos</span>
        <div className="flex flex-wrap gap-2">
          {current?.photos.map((p) => (
            <div key={p.id} className="relative h-16 w-16 overflow-hidden rounded-xl">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={photoUrl(p.filename)} alt="" className="h-full w-full object-cover" />
              <button
                type="button"
                onClick={() => removePhoto(p.id)}
                disabled={removingPhoto === p.id}
                className="absolute right-0.5 top-0.5 rounded-full bg-night/80 p-0.5 text-red-300"
                aria-label="Gespeichertes Foto löschen"
                title="Foto löschen"
              >
                {removingPhoto === p.id ? <Loader2 size={12} className="animate-spin" /> : <Trash2 size={12} />}
              </button>
            </div>
          ))}
          {previews.map((src, i) => (
            <div key={src} className="relative h-16 w-16 overflow-hidden rounded-xl">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={src} alt="" className="h-full w-full object-cover" />
              <button
                type="button"
                onClick={() => setFiles((f) => f.filter((_, j) => j !== i))}
                className="absolute right-0.5 top-0.5 rounded-full bg-night/80 p-0.5"
                aria-label="Foto entfernen"
              >
                <X size={12} />
              </button>
            </div>
          ))}
          <label className="flex h-16 w-16 cursor-pointer flex-col items-center justify-center gap-0.5 rounded-xl border border-dashed border-line text-ink/40 transition hover:border-gold/50 hover:text-gold">
            <ImagePlus size={18} />
            <span className="text-[10px]">Hinzufügen</span>
            <input
              type="file"
              accept="image/*"
              multiple
              className="hidden"
              onChange={(e) => {
                const list = Array.from(e.target.files ?? []);
                setFiles((f) => [...f, ...list].slice(0, 8));
                e.target.value = "";
              }}
            />
          </label>
        </div>
      </div>

      {error && <p className="rounded-xl bg-red-500/10 px-3 py-2 text-sm text-red-300">{error}</p>}

      <div className="flex gap-2">
        <button type="submit" disabled={saving} className="btn-primary flex-1 py-2.5">
          {saving && <Loader2 size={16} className="animate-spin" />}
          {saved ? "Gespeichert ✓" : current ? "Bewertung aktualisieren" : "Bewertung speichern"}
        </button>
        {current && (
          <button type="button" onClick={remove} disabled={saving} className="btn-danger" title="Bewertung löschen">
            <Trash2 size={16} />
          </button>
        )}
      </div>
    </form>
  );
}
