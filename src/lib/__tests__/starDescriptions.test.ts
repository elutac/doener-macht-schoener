import { describe, expect, it } from "vitest";
import { CATEGORIES } from "@/lib/scoring";
import { STAR_DESCRIPTIONS, STAR_STEPS, starDescription } from "@/lib/starDescriptions";

describe("star descriptions", () => {
  it("has a non-empty text for every half star of every category", () => {
    for (const c of CATEGORIES) {
      const texts = STAR_DESCRIPTIONS[c.key];
      expect(Object.keys(texts).map(Number).sort((a, b) => a - b)).toEqual([...STAR_STEPS]);
      for (const step of STAR_STEPS) expect(texts[step].trim().length).toBeGreaterThan(0);
    }
  });

  it("uses a distinct text for each level within a category", () => {
    for (const c of CATEGORIES) {
      const texts = Object.values(STAR_DESCRIPTIONS[c.key]);
      expect(new Set(texts).size).toBe(texts.length);
    }
  });

  it("covers exactly the rating categories", () => {
    expect(Object.keys(STAR_DESCRIPTIONS).sort()).toEqual(CATEGORIES.map((c) => c.key).sort());
  });

  it("looks up a value and returns null for unrated or odd values", () => {
    expect(starDescription("geschmack", 2.5)).toBe("Durchschnitt, solider Standard-Döner");
    expect(starDescription("lage", 5)).toBe("Ideal, besser geht's nicht");
    expect(starDescription("service", 0)).toBeNull();
    expect(starDescription("ambiente", 2.25)).toBeNull();
  });
});
