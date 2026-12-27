import { describe, expect, it } from "vitest";
import { starsAt } from "../starDrag";

describe("starsAt", () => {
  it("maps each tenth of the row to a half star", () => {
    const values = Array.from({ length: 10 }, (_, i) => starsAt(i * 10 + 5, 100));
    expect(values).toEqual([0.5, 1, 1.5, 2, 2.5, 3, 3.5, 4, 4.5, 5]);
  });

  it("stays within 0.5 and 5 when the finger slides past the ends", () => {
    expect(starsAt(-40, 100)).toBe(0.5);
    expect(starsAt(0, 100)).toBe(0.5);
    expect(starsAt(100, 100)).toBe(5);
    expect(starsAt(300, 100)).toBe(5);
  });
});
