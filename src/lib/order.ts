/**
 * What was on the döner: filling, toppings, sauces and spiciness. Optional on
 * every rating, and users can keep a "Standardbestellung" (default order) that
 * prefills new ratings – one for all shops plus optional per-shop overrides.
 *
 * Stored as plain columns: filling as a key, toppings/sauces as comma-separated
 * keys, spice as 0–3. Unknown keys are rejected so the stored data stays clean.
 */
import type { Kind } from "@/lib/scoring";

export interface Option {
  key: string;
  label: string;
}

/** Fillings per kind. "veggie" stays the kind; the filling refines it. */
export const FILLINGS: Record<Kind, readonly Option[]> = {
  normal: [
    { key: "kalb", label: "Kalb/Rind" },
    { key: "haehnchen", label: "Hähnchen" },
    { key: "lamm", label: "Lamm" },
    { key: "gemischt", label: "Gemischt" },
    { key: "sonstiges", label: "Sonstiges" },
  ],
  veggie: [
    { key: "halloumi", label: "Halloumi" },
    { key: "falafel", label: "Falafel" },
    { key: "gemuese", label: "Nur Gemüse" },
    { key: "vegan", label: "Vegane Alternative (Soja/Seitan)" },
    { key: "sonstiges", label: "Sonstiges" },
  ],
};

/**
 * Meat cut for Fleisch-Döner, stored with the toppings: unset = normales
 * Dönerfleisch (Spieß), "yaprak" = Yaprak-Steakfleisch. Only valid for kind "normal".
 */
export const YAPRAK: Option = { key: "yaprak", label: "Yaprak (Steakfleisch)" };

export const TOPPINGS: readonly Option[] = [
  YAPRAK,
  { key: "salat", label: "Salat" },
  { key: "tomate", label: "Tomate" },
  { key: "gurke", label: "Gurke" },
  { key: "zwiebeln", label: "Zwiebeln" },
  { key: "rotkohl", label: "Rotkohl" },
  { key: "weisskohl", label: "Weißkohl" },
  { key: "mais", label: "Mais" },
  { key: "peperoni", label: "Peperoni" },
  { key: "schafskaese", label: "Schafskäse" },
];

export const SAUCES: readonly Option[] = [
  { key: "knoblauch", label: "Knoblauch" },
  { key: "kraeuter", label: "Kräuter" },
  { key: "joghurt", label: "Joghurt" },
  { key: "scharf", label: "Scharfe Soße" },
  { key: "cocktail", label: "Cocktail" },
  { key: "curry", label: "Curry" },
  { key: "tahini", label: "Tahini/Sesam" },
  { key: "hummus", label: "Hummus" },
];

export const SPICE_LEVELS: readonly string[] = ["Nicht scharf", "Leicht scharf", "Mittel", "Richtig scharf"];

export interface Order {
  filling: string | null;
  toppings: string[];
  sauces: string[];
  /** 0–3, null = not specified. */
  spice: number | null;
  note: string | null;
}

/** Shape of the order columns on Rating and OrderPreset. */
export interface OrderColumns {
  orderFilling: string | null;
  orderToppings: string | null;
  orderSauces: string | null;
  orderSpice: number | null;
  orderNote: string | null;
}

export const EMPTY_ORDER: Order = { filling: null, toppings: [], sauces: [], spice: null, note: null };

export function isEmptyOrder(o: Order): boolean {
  return !o.filling && !o.toppings.length && !o.sauces.length && o.spice === null && !o.note;
}

const NOTE_MAX = 200;

/**
 * Validates an order sent by the rating form. Returns null for "no order"
 * (missing, null or everything empty).
 */
export function parseOrder(
  raw: unknown,
  kind: Kind
): { ok: true; order: Order | null } | { ok: false; error: string } {
  if (raw == null) return { ok: true, order: null };
  if (typeof raw !== "object" || Array.isArray(raw)) return { ok: false, error: "Ungültige Bestellung" };
  const { filling, toppings = [], sauces = [], spice = null, note = null } = raw as Record<string, unknown>;

  if (filling != null && filling !== "" && !FILLINGS[kind].some((f) => f.key === filling)) {
    return { ok: false, error: "Ungültige Füllung" };
  }
  const list = (v: unknown, allowed: readonly Option[]) =>
    Array.isArray(v) && v.every((x) => typeof x === "string" && allowed.some((o) => o.key === x))
      ? allowed.filter((o) => v.includes(o.key)).map((o) => o.key) // dedupe + canonical order
      : null;
  const t = list(toppings, TOPPINGS);
  if (!t || (kind === "veggie" && t.includes(YAPRAK.key))) return { ok: false, error: "Ungültige Zutaten" };
  const s = list(sauces, SAUCES);
  if (!s) return { ok: false, error: "Ungültige Soßen" };
  if (spice !== null && (typeof spice !== "number" || !Number.isInteger(spice) || spice < 0 || spice >= SPICE_LEVELS.length)) {
    return { ok: false, error: "Ungültige Schärfe" };
  }
  if (note !== null && typeof note !== "string") return { ok: false, error: "Ungültige Notiz" };
  const n = typeof note === "string" && note.trim() ? note.trim().slice(0, NOTE_MAX) : null;

  const order: Order = { filling: (filling as string) || null, toppings: t, sauces: s, spice: spice as number | null, note: n };
  return { ok: true, order: isEmptyOrder(order) ? null : order };
}

export function orderToColumns(o: Order | null): OrderColumns {
  return {
    orderFilling: o?.filling ?? null,
    orderToppings: o ? o.toppings.join(",") : null,
    orderSauces: o ? o.sauces.join(",") : null,
    orderSpice: o?.spice ?? null,
    orderNote: o?.note ?? null,
  };
}

/** Reads the stored columns back; null if no order was recorded. */
export function orderFromColumns(c: OrderColumns): Order | null {
  const split = (v: string | null) => (v ? v.split(",").filter(Boolean) : []);
  const order: Order = {
    filling: c.orderFilling,
    toppings: split(c.orderToppings),
    sauces: split(c.orderSauces),
    spice: c.orderSpice,
    note: c.orderNote,
  };
  // An order recorded with every topping deselected is still an order.
  return isEmptyOrder(order) && c.orderToppings === null ? null : order;
}

const labelOf = (opts: readonly Option[], key: string) => opts.find((o) => o.key === key)?.label ?? key;

/** Short human summary, e.g. "Hähnchen · Salat, Tomate, ohne Zwiebeln · Knoblauch · 🌶️ Mittel". */
export function orderSummary(o: Order, kind: Kind): string {
  const parts: string[] = [];
  const yaprak = o.toppings.includes(YAPRAK.key);
  if (o.filling || yaprak) {
    const filling = o.filling ? labelOf(FILLINGS[kind], o.filling) : null;
    parts.push(filling && yaprak ? `${filling} (Yaprak)` : (filling ?? YAPRAK.label));
  }
  const veg = o.toppings.filter((t) => t !== YAPRAK.key);
  if (veg.length) {
    const without = !veg.includes("zwiebeln") ? ", ohne Zwiebeln" : "";
    parts.push(veg.map((t) => labelOf(TOPPINGS, t)).join(", ") + without);
  }
  if (o.sauces.length) parts.push(o.sauces.map((s) => labelOf(SAUCES, s)).join(", "));
  if (o.spice !== null) parts.push(`🌶️ ${SPICE_LEVELS[o.spice]}`);
  if (o.note) parts.push(o.note);
  return parts.join(" · ");
}

export interface PresetLike {
  shopId: string | null;
  kind: string;
}

/** The default order for a shop and kind: a shop-specific one wins over the general one. */
export function pickPreset<T extends PresetLike>(presets: T[], shopId: string, kind: Kind): T | null {
  return (
    presets.find((p) => p.kind === kind && p.shopId === shopId) ??
    presets.find((p) => p.kind === kind && p.shopId === null) ??
    null
  );
}

/**
 * Order columns to write for a rating request. A body without an "order" key
 * (e.g. a tab opened before this feature) leaves the stored order untouched.
 */
export function orderUpdateFromBody(
  body: Record<string, unknown>,
  kind: Kind
): { ok: true; data: Partial<OrderColumns> } | { ok: false; error: string } {
  if (!body || typeof body !== "object" || !("order" in body)) return { ok: true, data: {} };
  const parsed = parseOrder(body.order, kind);
  if (!parsed.ok) return parsed;
  return { ok: true, data: orderToColumns(parsed.order) };
}
