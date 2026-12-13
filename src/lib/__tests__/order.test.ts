import { describe, expect, it } from "vitest";
import {
  EMPTY_ORDER,
  orderFromColumns,
  orderSummary,
  orderToColumns,
  orderUpdateFromBody,
  parseOrder,
  pickPreset,
} from "@/lib/order";

describe("parseOrder", () => {
  it("treats a missing or empty order as no order", () => {
    expect(parseOrder(undefined, "normal")).toEqual({ ok: true, order: null });
    expect(parseOrder(null, "normal")).toEqual({ ok: true, order: null });
    expect(parseOrder(EMPTY_ORDER, "normal")).toEqual({ ok: true, order: null });
  });

  it("accepts a full order and normalises lists and note", () => {
    const r = parseOrder(
      { filling: "haehnchen", toppings: ["tomate", "salat", "tomate"], sauces: ["scharf", "knoblauch"], spice: 2, note: "  extra Käse " },
      "normal"
    );
    expect(r).toEqual({
      ok: true,
      order: { filling: "haehnchen", toppings: ["salat", "tomate"], sauces: ["knoblauch", "scharf"], spice: 2, note: "extra Käse" },
    });
  });

  it("only allows fillings of the rating's kind", () => {
    expect(parseOrder({ filling: "halloumi" }, "veggie").ok).toBe(true);
    expect(parseOrder({ filling: "falafel" }, "veggie").ok).toBe(true);
    expect(parseOrder({ filling: "gemuese" }, "veggie").ok).toBe(true);
    expect(parseOrder({ filling: "halloumi" }, "normal")).toEqual({ ok: false, error: "Ungültige Füllung" });
    expect(parseOrder({ filling: "kalb" }, "veggie")).toEqual({ ok: false, error: "Ungültige Füllung" });
  });

  it("rejects unknown toppings, sauces and spice levels", () => {
    expect(parseOrder({ toppings: ["ananas"] }, "normal").ok).toBe(false);
    expect(parseOrder({ toppings: "salat" }, "normal").ok).toBe(false);
    expect(parseOrder({ sauces: ["ketchup"] }, "normal").ok).toBe(false);
    expect(parseOrder({ spice: 4 }, "normal").ok).toBe(false);
    expect(parseOrder({ spice: 1.5 }, "normal").ok).toBe(false);
    expect(parseOrder({ note: 3 }, "normal").ok).toBe(false);
    expect(parseOrder("Döner", "normal").ok).toBe(false);
  });

  it("caps the note length", () => {
    const r = parseOrder({ note: "x".repeat(500) }, "normal");
    expect(r.ok && r.order?.note).toHaveLength(200);
  });
});

describe("order columns", () => {
  it("round-trips through the database columns", () => {
    const o = { filling: "falafel", toppings: ["salat", "rotkohl"], sauces: ["hummus"], spice: 0, note: null };
    expect(orderToColumns(o)).toEqual({
      orderFilling: "falafel",
      orderToppings: "salat,rotkohl",
      orderSauces: "hummus",
      orderSpice: 0,
      orderNote: null,
    });
    expect(orderFromColumns(orderToColumns(o))).toEqual(o);
  });

  it("returns null for ratings without an order (all existing ratings)", () => {
    expect(orderFromColumns(orderToColumns(null))).toBeNull();
  });
});

describe("orderUpdateFromBody", () => {
  it("leaves the stored order alone when the body has no order key", () => {
    expect(orderUpdateFromBody({ geschmack: 5 }, "normal")).toEqual({ ok: true, data: {} });
  });
  it("clears the order when order is null", () => {
    expect(orderUpdateFromBody({ order: null }, "normal")).toEqual({ ok: true, data: orderToColumns(null) });
  });
  it("passes validation errors through", () => {
    expect(orderUpdateFromBody({ order: { filling: "lamm" } }, "veggie")).toEqual({ ok: false, error: "Ungültige Füllung" });
  });
});

describe("orderSummary", () => {
  it("lists filling, toppings, sauces and spice and mentions missing onions", () => {
    expect(
      orderSummary({ filling: "haehnchen", toppings: ["salat", "tomate"], sauces: ["knoblauch"], spice: 2, note: null }, "normal")
    ).toBe("Hähnchen · Salat, Tomate, ohne Zwiebeln · Knoblauch · 🌶️ Mittel");
    expect(orderSummary({ ...EMPTY_ORDER, filling: "gemuese", toppings: ["zwiebeln"] }, "veggie")).toBe("Nur Gemüse · Zwiebeln");
  });
});

describe("Yaprak", () => {
  it("is allowed for Fleisch only", () => {
    const r = parseOrder({ filling: "kalb", toppings: ["salat", "yaprak"] }, "normal");
    expect(r).toEqual({ ok: true, order: { ...EMPTY_ORDER, filling: "kalb", toppings: ["yaprak", "salat"] } });
    expect(parseOrder({ toppings: ["yaprak"] }, "veggie")).toEqual({ ok: false, error: "Ungültige Zutaten" });
  });

  it("shows up next to the filling in the summary, not among the vegetables", () => {
    expect(orderSummary({ ...EMPTY_ORDER, filling: "kalb", toppings: ["yaprak", "salat"] }, "normal")).toBe(
      "Kalb/Rind (Yaprak) · Salat, ohne Zwiebeln"
    );
    expect(orderSummary({ ...EMPTY_ORDER, toppings: ["yaprak"] }, "normal")).toBe("Yaprak (Steakfleisch)");
  });
});

describe("pickPreset", () => {
  const presets = [
    { shopId: null, kind: "normal", id: "general" },
    { shopId: "s1", kind: "normal", id: "shop" },
    { shopId: null, kind: "veggie", id: "veg" },
  ];
  it("prefers the shop override, then the general default of the same kind", () => {
    expect(pickPreset(presets, "s1", "normal")?.id).toBe("shop");
    expect(pickPreset(presets, "s2", "normal")?.id).toBe("general");
    expect(pickPreset(presets, "s1", "veggie")?.id).toBe("veg");
    expect(pickPreset([], "s1", "veggie")).toBeNull();
  });
});
