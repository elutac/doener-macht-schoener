import { describe, expect, it } from "vitest";
import { searchShops } from "@/lib/shopSearch";

const shops = [
  { name: "Rüya Döner", address: "Hauptstraße 1", place: "Neustadt, Dresden" },
  { name: "Imren Grill", address: "Karl-Marx-Str. 2", place: "Neukölln, Berlin" },
];
const names = (q: string) => searchShops(shops, q).map((s) => s.name);

describe("searchShops", () => {
  it("returns everything for an empty query", () => {
    expect(names("  ")).toHaveLength(2);
  });
  it("needs every word, across name and place", () => {
    expect(names("döner dresden")).toEqual(["Rüya Döner"]);
    expect(names("döner berlin")).toEqual([]);
  });
  it("ignores case and umlaut dots", () => {
    expect(names("RUYA")).toEqual(["Rüya Döner"]);
    expect(names("hauptstrasse")).toEqual(["Rüya Döner"]);
    expect(names("neukolln")).toEqual(["Imren Grill"]);
  });
});
