"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { ChevronDown, Loader2 } from "lucide-react";
import {
  EMPTY_ORDER,
  FILLINGS,
  isEmptyOrder,
  orderSummary,
  SAUCES,
  SPICE_LEVELS,
  TOPPINGS,
  YAPRAK,
  type Option,
  type Order,
} from "@/lib/order";
import type { Kind } from "@/lib/scoring";

export interface OrderPresetInfo {
  shopId: string | null;
  kind: Kind;
  order: Order;
}

function sameOrder(a: Order, b: Order) {
  const norm = (o: Order) => JSON.stringify([o.filling, [...o.toppings].sort(), [...o.sauces].sort(), o.spice, o.note]);
  return norm(a) === norm(b);
}

/**
 * Collapsible, optional "Was war drauf?" section of the rating form, with
 * buttons to apply or save the user's Standardbestellung.
 */
export default function OrderFields({
  shopId,
  kind,
  value,
  onChange,
  preset,
  hasShopPreset,
}: {
  shopId: string;
  kind: Kind;
  value: Order;
  onChange: (o: Order) => void;
  /** Default order that applies here (shop override or general), if any. */
  preset: OrderPresetInfo | null;
  hasShopPreset: boolean;
}) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [scope, setScope] = useState<"all" | "shop">(hasShopPreset ? "shop" : "all");
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);

  const empty = isEmptyOrder(value);
  const summary = empty ? null : orderSummary(value, kind);
  const matchesPreset = preset != null && sameOrder(preset.order, value);

  const toggle = (field: "toppings" | "sauces", key: string) => {
    const list = value[field];
    const next = list.includes(key) ? list.filter((k) => k !== key) : [...list, key];
    const canonical = (field === "toppings" ? TOPPINGS : SAUCES).map((o) => o.key).filter((k) => next.includes(k));
    onChange({ ...value, [field]: canonical });
  };

  async function savePreset() {
    setBusy(true);
    setMsg(null);
    const res = await fetch("/api/order-presets", {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ kind, shopId: scope === "shop" ? shopId : null, order: value }),
    });
    setBusy(false);
    if (!res.ok) return setMsg((await res.json().catch(() => ({}))).error ?? "Speichern fehlgeschlagen");
    setMsg(scope === "shop" ? "Als Standard für diesen Laden gespeichert ✓" : "Als Standardbestellung gespeichert ✓");
    router.refresh();
  }

  async function removeShopPreset() {
    setBusy(true);
    setMsg(null);
    const res = await fetch("/api/order-presets", {
      method: "DELETE",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ kind, shopId }),
    });
    setBusy(false);
    if (!res.ok) return setMsg((await res.json().catch(() => ({}))).error ?? "Löschen fehlgeschlagen");
    setScope("all");
    setMsg("Laden-Standard entfernt, ab jetzt gilt deine allgemeine Standardbestellung.");
    router.refresh();
  }

  const pills = (opts: readonly Option[], active: (k: string) => boolean, onClick: (k: string) => void) => (
    <div className="flex flex-wrap gap-1.5">
      {opts.map((o) => (
        <button
          key={o.key}
          type="button"
          className="pill !py-1 !text-xs"
          data-active={active(o.key)}
          aria-pressed={active(o.key)}
          onClick={() => onClick(o.key)}
        >
          {o.label}
        </button>
      ))}
    </div>
  );

  return (
    <div className="rounded-2xl border border-line bg-night/30">
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        aria-expanded={open}
        aria-controls="order-fields"
        className="flex w-full items-center justify-between gap-3 px-4 py-3 text-left"
      >
        <span className="min-w-0">
          <span className="block text-sm font-medium text-ink/85">
            🥙 Was war drauf? <span className="font-normal text-ink/40">(optional)</span>
          </span>
          <span className="block truncate text-xs text-ink/50">
            {summary ?? "Füllung, Salat, Soßen, Schärfe"}
            {summary && matchesPreset && <span className="text-gold/70"> · Standardbestellung</span>}
          </span>
        </span>
        <ChevronDown size={18} className={`shrink-0 text-ink/40 transition-transform ${open ? "rotate-180" : ""}`} />
      </button>

      {open && (
        <div id="order-fields" className="space-y-4 border-t border-line px-4 pb-4 pt-3">
          <div>
            <span className="label">{kind === "veggie" ? "Veggie-Füllung" : "Fleisch"}</span>
            {pills(
              FILLINGS[kind],
              (k) => value.filling === k,
              (k) => onChange({ ...value, filling: value.filling === k ? null : k })
            )}
            {kind === "normal" && (
              <div className="mt-2 flex flex-wrap items-center gap-2">
                <span className="text-xs text-ink/50">Art:</span>
                <div className="segmented">
                  {[
                    { yaprak: false, label: "Dönerfleisch (Spieß)" },
                    { yaprak: true, label: YAPRAK.label },
                  ].map((o) => {
                    const active = value.toppings.includes(YAPRAK.key) === o.yaprak;
                    return (
                      <button
                        key={o.label}
                        type="button"
                        data-active={active}
                        aria-pressed={active}
                        onClick={() => active || toggle("toppings", YAPRAK.key)}
                        className="!px-2.5 !text-xs"
                      >
                        {o.label}
                      </button>
                    );
                  })}
                </div>
              </div>
            )}
          </div>
          <div>
            <span className="label">Salat &amp; Gemüse</span>
            {pills(
              TOPPINGS.filter((t) => t.key !== YAPRAK.key),
              (k) => value.toppings.includes(k),
              (k) => toggle("toppings", k)
            )}
          </div>
          <div>
            <span className="label">Soßen</span>
            {pills(SAUCES, (k) => value.sauces.includes(k), (k) => toggle("sauces", k))}
          </div>
          <div>
            <span className="label">Schärfe</span>
            <div className="segmented flex-wrap">
              {SPICE_LEVELS.map((l, i) => (
                <button
                  key={l}
                  type="button"
                  data-active={value.spice === i}
                  aria-pressed={value.spice === i}
                  title={l}
                  onClick={() => onChange({ ...value, spice: value.spice === i ? null : i })}
                  className="!px-2.5 !text-xs"
                >
                  {i === 0 ? "🚫🌶️" : "🌶️".repeat(i)}
                  <span className="ml-1 hidden sm:inline">{l}</span>
                </button>
              ))}
            </div>
          </div>
          <div>
            <label className="label" htmlFor="order-note">Sonderwünsche</label>
            <input
              id="order-note"
              value={value.note ?? ""}
              maxLength={200}
              onChange={(e) => onChange({ ...value, note: e.target.value || null })}
              placeholder="extra Käse, Brot getoastet…"
              className="input"
            />
          </div>

          <div className="space-y-2 border-t border-line pt-3">
            <div className="flex flex-wrap items-center gap-2">
              {preset && !matchesPreset && (
                <button type="button" className="btn !px-3 !py-1.5 !text-xs" onClick={() => onChange(preset.order)}>
                  Standardbestellung einsetzen
                </button>
              )}
              {!empty && (
                <button type="button" className="btn-ghost !px-2 !py-1.5 !text-xs" onClick={() => onChange(EMPTY_ORDER)}>
                  Leeren
                </button>
              )}
            </div>
            {!empty && (
              <div className="flex flex-wrap items-center gap-2">
                <select
                  value={scope}
                  onChange={(e) => setScope(e.target.value as "all" | "shop")}
                  className="input !w-auto !py-1.5 !text-xs"
                  aria-label="Gilt für"
                >
                  <option value="all">für alle Läden</option>
                  <option value="shop">nur für diesen Laden</option>
                </select>
                <button
                  type="button"
                  onClick={savePreset}
                  disabled={busy}
                  className="btn !px-3 !py-1.5 !text-xs"
                >
                  {busy && <Loader2 size={12} className="animate-spin" />}
                  Als Standard speichern
                </button>
              </div>
            )}
            {hasShopPreset && (
              <button type="button" onClick={removeShopPreset} disabled={busy} className="btn-ghost !px-0 !py-0 !text-xs">
                Laden-Standard entfernen
              </button>
            )}
            {msg && <p className="text-xs text-ink/60">{msg}</p>}
            <p className="text-[11px] leading-snug text-ink/40">
              Deine Standardbestellung füllt neue {kind === "veggie" ? "Veggie-" : "Fleisch-"}Bewertungen automatisch aus.
            </p>
          </div>
        </div>
      )}
    </div>
  );
}
