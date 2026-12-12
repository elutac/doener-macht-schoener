import { describe, expect, it } from "vitest";
import { CHART, chartUserColors, MAX_CHART_RATERS, USER_COLORS, userColor } from "@/lib/chartTheme";
import { ratingsHint, topRaters } from "@/lib/raters";

describe("userColor", () => {
  it("gives every rater up to the palette size a distinct color", () => {
    const names = Array.from({ length: USER_COLORS.length }, (_, i) => `Person ${i + 1}`);
    const colors = names.map((n) => userColor(n, names));
    expect(new Set(colors).size).toBe(USER_COLORS.length);
    expect(colors).not.toContain(CHART.muted);
  });

  it("keeps existing colors when a new user joins (creation order, not alphabetical)", () => {
    const before = ["Sam", "Mia"];
    const after = [...before, "Aaron"];
    expect(userColor("Sam", after)).toBe(userColor("Sam", before));
    expect(userColor("Mia", after)).toBe(userColor("Mia", before));
  });

  it("falls back to the muted color beyond the palette or for unknown names", () => {
    const names = Array.from({ length: USER_COLORS.length + 1 }, (_, i) => `P${i}`);
    expect(userColor(names[names.length - 1], names)).toBe(CHART.muted);
    expect(userColor("Unbekannt", names)).toBe(CHART.muted);
  });
});

describe("topRaters", () => {
  const counts: Record<string, number> = { A: 2, B: 5, C: 0, D: 5, E: 1 };
  const countOf = (n: string) => counts[n] ?? 0;

  it("handles any number of raters, sorted by activity with stable ties", () => {
    expect(topRaters(["A", "B", "C", "D", "E"], countOf, 10)).toEqual(["B", "D", "A", "E"]);
  });

  it("caps the list for charts", () => {
    expect(topRaters(["A", "B", "C", "D", "E"], countOf, 2)).toEqual(["B", "D"]);
    const many = Array.from({ length: 12 }, (_, i) => `U${i}`);
    expect(topRaters(many, () => 1, MAX_CHART_RATERS)).toHaveLength(MAX_CHART_RATERS);
  });

  it("works with a single rater", () => {
    expect(topRaters(["Solo"], () => 3, MAX_CHART_RATERS)).toEqual(["Solo"]);
  });
});

describe("ratingsHint", () => {
  it("lists everyone when there are few raters", () => {
    expect(ratingsHint([{ name: "Sam", count: 3 }, { name: "Mia", count: 7 }])).toBe("Mia 7 · Sam 3");
  });

  it("summarises the rest when there are many raters", () => {
    const raters = ["A", "B", "C", "D", "E"].map((name, i) => ({ name, count: 10 - i }));
    expect(ratingsHint(raters)).toBe("A 10 · B 9 · C 8 · +2 weitere");
    expect(ratingsHint(raters.slice(0, 4))).toBe("A 10 · B 9 · C 8 · +1 weitere Person");
  });

  it("returns nothing without ratings", () => {
    expect(ratingsHint([{ name: "Neu", count: 0 }])).toBeUndefined();
  });
});

describe("chartUserColors", () => {
  const all = Array.from({ length: 9 }, (_, i) => `P${i}`);

  it("keeps each rater's own palette color", () => {
    const m = chartUserColors(["P2", "P0"], all);
    expect(m.get("P0")).toBe(USER_COLORS[0]);
    expect(m.get("P2")).toBe(USER_COLORS[2]);
  });

  it("gives raters beyond the palette distinct free slots, never gray", () => {
    const chart = ["P8", "P7", "P0", "P1", "P2", "P3", "P4"];
    const m = chartUserColors(chart, all);
    const colors = chart.map((n) => m.get(n));
    expect(new Set(colors).size).toBe(chart.length);
    expect(colors).not.toContain(CHART.muted);
    expect(m.get("P0")).toBe(USER_COLORS[0]);
  });
});
