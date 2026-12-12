import { describe, expect, it } from "vitest";
import {
  CATEGORIES,
  average,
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
  freundlichkeit: 3,
  ambiente: 3,
  lage: 3,
  ...v,
});

describe("computeOverall", () => {
  it("averages all five categories", () => {
    expect(CATEGORIES).toHaveLength(5);
    expect(computeOverall(scores())).toBe(3);
    expect(computeOverall(scores({ geschmack: 5, lage: 1 }))).toBe(3);
  });

  it("rounds to two decimals", () => {
    // (5 + 4.5 + 4 + 3.5 + 0.5) / 5 = 3.5
    expect(computeOverall({ geschmack: 5, preisLeistung: 4.5, freundlichkeit: 4, ambiente: 3.5, lage: 0.5 })).toBe(3.5);
    // (5 + 5 + 5 + 5 + 4.5) / 5 = 4.9
    expect(computeOverall(scores({ geschmack: 5, preisLeistung: 5, freundlichkeit: 5, ambiente: 5, lage: 4.5 }))).toBe(4.9);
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
    expect(kindLabel("normal")).toBe("Normal 🥩");
    expect(kindLabel("anything")).toBe("Normal 🥩");
  });
});
