import { describe, expect, it } from "vitest";
import { cityChoices, diceWeight, districtChoices, filterPool, pickWeighted, type DiceOption } from "@/lib/dice";

function shop(id: string, citySlug: string, districtSlug: string | null, score: number | null = 4): DiceOption {
  const cityName = citySlug[0].toUpperCase() + citySlug.slice(1);
  const districtName = districtSlug ? districtSlug[0].toUpperCase() + districtSlug.slice(1) : null;
  return { id, name: id, place: cityName, score, citySlug, cityName, districtSlug, districtName };
}

const shops = [
  shop("a", "berlin", "kreuzberg"),
  shop("b", "berlin", "neukoelln"),
  shop("c", "berlin", null),
  shop("d", "hamburg", "altona"),
  shop("e", "berlin", "kreuzberg"),
];

describe("cityChoices", () => {
  it("lists each city once, sorted", () => {
    expect(cityChoices(shops)).toEqual([
      { slug: "berlin", name: "Berlin" },
      { slug: "hamburg", name: "Hamburg" },
    ]);
  });
});

describe("districtChoices", () => {
  it("lists only districts of the chosen city that have shops", () => {
    expect(districtChoices(shops, "berlin")).toEqual([
      { slug: "kreuzberg", name: "Kreuzberg" },
      { slug: "neukoelln", name: "Neukoelln" },
    ]);
    expect(districtChoices(shops, "hamburg")).toEqual([{ slug: "altona", name: "Altona" }]);
  });

  it("is empty without a city", () => {
    expect(districtChoices(shops, "")).toEqual([]);
  });
});

describe("filterPool", () => {
  const ids = (f: { city: string; district: string }) => filterPool(shops, f).map((s) => s.id);

  it("returns everything without a filter", () => {
    expect(ids({ city: "", district: "" })).toEqual(["a", "b", "c", "d", "e"]);
  });

  it("narrows to a city", () => {
    expect(ids({ city: "berlin", district: "" })).toEqual(["a", "b", "c", "e"]);
  });

  it("narrows to a district within the city", () => {
    expect(ids({ city: "berlin", district: "kreuzberg" })).toEqual(["a", "e"]);
  });

  it("ignores a district when no city is set", () => {
    expect(ids({ city: "", district: "kreuzberg" })).toEqual(["a", "b", "c", "d", "e"]);
  });

  it("returns nothing for a district of another city", () => {
    expect(ids({ city: "hamburg", district: "kreuzberg" })).toEqual([]);
  });
});

describe("pickWeighted", () => {
  it("returns null for an empty pool", () => {
    expect(pickWeighted([])).toBeNull();
  });

  it("only picks from the given pool", () => {
    const pool = filterPool(shops, { city: "berlin", district: "kreuzberg" });
    for (let i = 0; i < 50; i++) expect(["a", "e"]).toContain(pickWeighted(pool)!.id);
  });

  it("maps the random number onto cumulative weights", () => {
    const pool = [shop("low", "x", null, 2), shop("high", "x", null, 5)];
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
