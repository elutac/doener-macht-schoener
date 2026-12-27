import { describe, expect, it } from "vitest";
import {
  CATEGORIES,
  average,
  averagePerVoter,
  computeOverall,
  formatEuro,
  formatScore,
  kindLabel,
  scoreColor,
  scoreEmoji,
  scoreFor,
  scoreLabel,
  type CategoryScores,
} from "@/lib/scoring";

const scores = (v: Partial<CategoryScores> = {}): CategoryScores => ({
  geschmack: 3,
  preisLeistung: 3,
  service: 3,
  ambiente: 3,
  lage: 3,
  ...v,
});

describe("computeOverall", () => {
  it("weights Geschmack 40 %, Preis-Leistung 30 %, the rest 10 % each", () => {
    expect(CATEGORIES.map((c) => [c.key, c.weight])).toEqual([
      ["geschmack", 0.4],
      ["preisLeistung", 0.3],
      ["service", 0.1],
      ["ambiente", 0.1],
      ["lage", 0.1],
    ]);
    expect(CATEGORIES.reduce((a, c) => a + c.weight, 0)).toBeCloseTo(1);
    expect(computeOverall(scores())).toBe(3);
  });

  it("lets taste count more than value, and both more than the rest", () => {
    const tasty = computeOverall(scores({ geschmack: 5 }));
    const cheap = computeOverall(scores({ preisLeistung: 5 }));
    const pretty = computeOverall(scores({ ambiente: 5 }));
    expect(tasty).toBe(3.8);
    expect(cheap).toBe(3.6);
    expect(pretty).toBe(3.2);
    // A pretty shop with a mediocre döner no longer beats a plain one with a great döner.
    expect(computeOverall(scores({ geschmack: 2, service: 5, ambiente: 5, lage: 5 }))).toBeLessThan(
      computeOverall(scores({ geschmack: 5, service: 2, ambiente: 2, lage: 2 }))
    );
  });

  it("rounds to two decimals without float noise", () => {
    // 2 + 1.35 + 0.4 + 0.35 + 0.05 = 4.15
    expect(computeOverall({ geschmack: 5, preisLeistung: 4.5, service: 4, ambiente: 3.5, lage: 0.5 })).toBe(4.15);
    expect(computeOverall({ geschmack: 0.5, preisLeistung: 0.5, service: 0.5, ambiente: 0.5, lage: 0.5 })).toBe(0.5);
    expect(computeOverall(scores({ geschmack: 5, preisLeistung: 5, service: 5, ambiente: 5, lage: 4.5 }))).toBe(4.95);
  });
});

describe("averagePerVoter", () => {
  const avg = (items: Array<[string, number | null]>) => averagePerVoter(items, (i) => i[0], (i) => i[1]);

  it("gives each person one vote, however often they rated", () => {
    const spam = Array.from({ length: 97_000 }, (): [string, number] => ["pascal", 5]);
    expect(avg([...spam, ["elias", 2]])).toBe(3.5);
    expect(avg([["pascal", 5], ["pascal", 2], ["elias", 1]])).toBe(2.25);
  });

  it("skips nulls and people with only nulls", () => {
    expect(avg([["a", 4], ["a", null], ["b", null]])).toBe(4);
    expect(avg([["a", null]])).toBeNull();
    expect(avg([])).toBeNull();
  });
});

describe("average", () => {
  it("returns null for an empty list", () => {
    expect(average([])).toBeNull();
  });

  it("returns the rounded mean", () => {
    expect(average([4])).toBe(4);
    expect(average([1, 2])).toBe(1.5);
    expect(average([1, 1, 2])).toBe(1.33);
    expect(average([2, 2, 1])).toBe(1.67);
  });
});

describe("score thresholds", () => {
  it.each([
    [null, "🥙", "Noch nicht bewertet", "#7a7266"],
    [5, "🌟", "Legendär", "#3fbf6a"],
    [4.5, "🌟", "Legendär", "#3fbf6a"],
    [4.49, "😋", "Hervorragend", "#9ccc3d"],
    [4, "😋", "Hervorragend", "#9ccc3d"],
    [3.5, "😋", "Richtig gut", "#9ccc3d"],
    [3.49, "🙂", "Solide", "#f0a63a"],
    [2.5, "🙂", "Solide", "#f0a63a"],
    [2.49, "😐", "Naja", "#ef7a35"],
    [1.5, "😐", "Naja", "#ef7a35"],
    [1.49, "🤢", "Lieber nicht", "#e5484d"],
    [0.5, "🤢", "Lieber nicht", "#e5484d"],
  ])("score %s → %s / %s / %s", (score, emoji, label, color) => {
    expect(scoreEmoji(score)).toBe(emoji);
    expect(scoreLabel(score)).toBe(label);
    expect(scoreColor(score)).toBe(color);
  });
});

describe("scoreFor", () => {
  const shop = { overall: 3, overallNormal: 4, overallVeggie: null };

  it("picks the score for the kind filter", () => {
    expect(scoreFor(shop, "all")).toBe(3);
    expect(scoreFor(shop, "normal")).toBe(4);
    expect(scoreFor(shop, "veggie")).toBeNull();
  });
});

describe("formatting", () => {
  it("formats scores German-style", () => {
    expect(formatScore(null)).toBe("–");
    expect(formatScore(4.25)).toBe("4,3");
    expect(formatScore(4.25, 2)).toBe("4,25");
    expect(formatScore(3)).toBe("3,0");
  });

  it("formats euro amounts", () => {
    expect(formatEuro(null)).toBe("–");
    expect(formatEuro(7.5)).toBe("7,50 €");
    expect(formatEuro(0)).toBe("0,00 €");
  });

  it("labels kinds", () => {
    expect(kindLabel("veggie")).toBe("Veggie 🥬");
    expect(kindLabel("normal")).toBe("Fleisch 🥩");
    expect(kindLabel("anything")).toBe("Fleisch 🥩");
  });
});

describe("computeOverall with unrated categories", () => {
  it("leaves null categories out and rescales the rest", () => {
    // Ambiente 1 star would pull the score down; unrated it simply doesn't count.
    expect(computeOverall({ ...scores({ geschmack: 5, preisLeistung: 4 }), ambiente: null })).toBe(
      Math.round(((5 * 0.4 + 4 * 0.3 + 3 * 0.1 + 3 * 0.1) / 0.9) * 100) / 100
    );
    expect(computeOverall({ ...scores(), ambiente: null, service: null })).toBe(3);
    expect(computeOverall({ geschmack: 5, preisLeistung: 4, lage: 3, ambiente: null, service: null })).toBe(4.38);
  });

  it("refuses to score nothing", () => {
    expect(() => computeOverall({ geschmack: null, preisLeistung: null, lage: null, ambiente: null, service: null })).toThrow();
  });
});
