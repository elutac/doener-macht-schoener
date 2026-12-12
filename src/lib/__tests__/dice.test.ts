import { describe, expect, it } from "vitest";
import {
  boroughChoices,
  cityChoices,
  diceWeight,
  districtChoices,
  filterPool,
  pickWeighted,
  type AreaFilter,
  type DiceOption,
} from "@/lib/dice";

const cap = (s: string | null) => (s ? s[0].toUpperCase() + s.slice(1) : null);

function shop(
  id: string,
  citySlug: string,
  boroughSlug: string | null,
  districtSlug: string | null,
  pos: { lat: number; lng: number } = { lat: 0, lng: 0 },
  score: number | null = 4
): DiceOption {
  return {
    id, name: id, address: "", place: citySlug, score, ...pos,
    citySlug, cityName: cap(citySlug)!,
    boroughSlug, boroughName: cap(boroughSlug),
    districtSlug, districtName: cap(districtSlug),
  };
}

// Dresden: Stadtbezirk Neustadt (Äußere + Innere Neustadt), Altstadt (Seevorstadt).
const shops = [
  shop("a", "dresden", "neustadt", "aeussere"),
  shop("b", "dresden", "neustadt", "innere"),
  shop("c", "dresden", "altstadt", "seevorstadt"),
  shop("d", "dresden", null, "loschwitz"),
  shop("e", "dresden", null, null),
  shop("f", "leipzig", "mitte", "zentrum"),
  shop("g", "dresden", "neustadt", "aeussere"),
];

const area = (p: Partial<AreaFilter>): AreaFilter => ({ mode: "area", city: "", borough: "", district: "", ...p });
const ids = (p: Partial<AreaFilter>) => filterPool(shops, area(p)).map((s) => s.id);

describe("choices", () => {
  it("lists each city once with its shop count, sorted", () => {
    expect(cityChoices(shops)).toEqual([
      { slug: "dresden", name: "Dresden", count: 6 },
      { slug: "leipzig", name: "Leipzig", count: 1 },
    ]);
  });

  it("lists the Stadtbezirke of a city that have shops", () => {
    expect(boroughChoices(shops, "dresden").map((b) => b.slug)).toEqual(["altstadt", "neustadt"]);
    expect(boroughChoices(shops, "dresden").find((b) => b.slug === "neustadt")?.count).toBe(3);
    expect(boroughChoices(shops, "")).toEqual([]);
  });

  it("lists the Stadtteile of a city, optionally within one Stadtbezirk", () => {
    expect(districtChoices(shops, "dresden").map((d) => d.slug)).toEqual(["aeussere", "innere", "loschwitz", "seevorstadt"]);
    expect(districtChoices(shops, "dresden", "neustadt").map((d) => d.slug)).toEqual(["aeussere", "innere"]);
    expect(districtChoices(shops, "")).toEqual([]);
  });
});

describe("filterPool by area", () => {
  it("returns everything without a city", () => {
    expect(ids({})).toEqual(["a", "b", "c", "d", "e", "f", "g"]);
  });

  it("ignores lower levels when no city is set", () => {
    expect(ids({ borough: "neustadt", district: "innere" })).toHaveLength(7);
  });

  it("narrows to a city", () => {
    expect(ids({ city: "dresden" })).toEqual(["a", "b", "c", "d", "e", "g"]);
  });

  it("narrows to a Stadtbezirk", () => {
    expect(ids({ city: "dresden", borough: "neustadt" })).toEqual(["a", "b", "g"]);
  });

  it("narrows to a Stadtteil, with or without Stadtbezirk", () => {
    expect(ids({ city: "dresden", district: "aeussere" })).toEqual(["a", "g"]);
    expect(ids({ city: "dresden", borough: "neustadt", district: "aeussere" })).toEqual(["a", "g"]);
  });

  it("returns nothing when Stadtteil and Stadtbezirk don't match", () => {
    expect(ids({ city: "dresden", borough: "altstadt", district: "aeussere" })).toEqual([]);
  });
});

describe("filterPool by radius", () => {
  // ~0.0090° latitude ≈ 1 km.
  const center = { lat: 51.06, lng: 13.75 };
  const near = [
    shop("here", "dresden", null, null, { lat: 51.06, lng: 13.75 }),
    shop("700m", "dresden", null, null, { lat: 51.0663, lng: 13.75 }),
    shop("1.5km", "dresden", null, null, { lat: 51.0735, lng: 13.75 }),
    shop("far", "leipzig", null, null, { lat: 51.34, lng: 12.37 }),
  ];
  const within = (radiusKm: number) => filterPool(near, { mode: "near", center, radiusKm }).map((s) => s.id);

  it("keeps only shops inside the radius", () => {
    expect(within(0.5)).toEqual(["here"]);
    expect(within(1)).toEqual(["here", "700m"]);
    expect(within(2)).toEqual(["here", "700m", "1.5km"]);
  });
});

describe("pickWeighted", () => {
  it("returns null for an empty pool", () => {
    expect(pickWeighted([])).toBeNull();
  });

  it("only picks from the given pool", () => {
    const pool = filterPool(shops, area({ city: "dresden", borough: "neustadt" }));
    for (let i = 0; i < 50; i++) expect(["a", "b", "g"]).toContain(pickWeighted(pool)!.id);
  });

  it("maps the random number onto cumulative weights", () => {
    const pool = [shop("low", "x", null, null, undefined, 2), shop("high", "x", null, null, undefined, 5)];
    const wLow = diceWeight(2);
    const total = wLow + diceWeight(5);
    expect(pickWeighted(pool, () => 0)!.id).toBe("low");
    expect(pickWeighted(pool, () => (wLow / total) * 0.99)!.id).toBe("low");
    expect(pickWeighted(pool, () => (wLow / total) * 1.01)!.id).toBe("high");
    expect(pickWeighted(pool, () => 0.999999)!.id).toBe("high");
  });

  it("favours better scores", () => {
    expect(diceWeight(5)).toBeGreaterThan(diceWeight(3));
    expect(diceWeight(1)).toBeGreaterThan(0);
    expect(diceWeight(null)).toBe(3);
  });
});
