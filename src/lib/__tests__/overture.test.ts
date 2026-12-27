import { describe, expect, it } from "vitest";
import { insideBoundary } from "@/lib/cityArea";
import { coreName, findGaps, loadOverture, newPlaces, type OverturePlace } from "@/lib/overture";

const place = (p: Partial<OverturePlace> = {}): OverturePlace => ({
  id: "a", name: "Golt'z Kebap Haus", lat: 51.73, lng: 14.33, street: "Madlower Chaussee", houseNumber: "4", phone: "+49355123456", ...p,
});
const shop = { name: "Goltz Kebab", address: "Madlower Chaussee, 03048 Cottbus", phone: null, lat: 51.7301, lng: 14.33 };

describe("coreName", () => {
  it("keeps only what is distinctive", () => {
    expect(coreName("Golt'z Kebab „Cottbus“", "Cottbus")).toBe("goltz");
    expect(coreName("Döner Kebap Haus")).toBe("");
    expect(coreName("Yıldız Döner")).toBe("yildiz");
  });
});

describe("findGaps", () => {
  it("adds house and phone number of a clear match", () => {
    expect(findGaps(shop, [place()])).toEqual([
      { field: "address", value: "Madlower Chaussee 4, 03048 Cottbus", source: "a" },
      { field: "phone", value: "+49355123456", source: "a" },
    ]);
  });
  it("treats Str. and Straße as the same street but keeps ours", () => {
    const s = { ...shop, address: "Berliner Str., 03048 Cottbus", phone: "1" };
    expect(findGaps(s, [place({ street: "Berliner Straße" })])[0].value).toBe("Berliner Str. 4, 03048 Cottbus");
  });
  it("never replaces what is there", () => {
    expect(findGaps({ ...shop, address: "Madlower Chaussee 9, 03048 Cottbus", phone: "0355 1" }, [place()])).toEqual([]);
    expect(findGaps({ ...shop, phone: "1" }, [place({ street: "Andere Straße" })])).toEqual([]);
  });
  it("adds nothing for generic names, distant places or contradictions", () => {
    expect(findGaps({ ...shop, name: "Döner" }, [place({ name: "Döner" })])).toEqual([]);
    expect(findGaps(shop, [place({ lat: 51.74 })])).toEqual([]);
    expect(findGaps(shop, [place(), place({ id: "b", houseNumber: "5", phone: "+49355999999" })])).toEqual([]);
  });
});

describe("newPlaces", () => {
  it("drops known places and duplicates", () => {
    const far = place({ id: "new", name: "Ali Döner", lat: 51.75 });
    const list = [place(), far, { ...far, id: "again", lat: 51.7512 }];
    expect(newPlaces(list, [shop]).map((p) => p.id)).toEqual(["new"]);
  });
});

it("reads the data file", async () => {
  const all = await loadOverture();
  expect(all.length).toBeGreaterThan(10_000);
  expect(all.every((p) => p.id && p.name && p.lat && p.lng)).toBe(true);
});

it("knows what lies inside a boundary, holes excluded", () => {
  const ring = (a: number, b: number) => [[a, a], [b, a], [b, b], [a, b], [a, a]];
  const boundary = { type: "MultiPolygon" as const, coordinates: [[ring(0, 10), ring(4, 6)]] };
  expect(insideBoundary(boundary, 2, 2)).toBe(true);
  expect(insideBoundary(boundary, 5, 5)).toBe(false);
  expect(insideBoundary(boundary, 11, 2)).toBe(false);
});
