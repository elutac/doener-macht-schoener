import { describe, expect, it } from "vitest";
import { toResult } from "@/lib/geocode";

const item = (address: Record<string, string>) => ({ display_name: "x", lat: "51", lon: "13", address });

describe("toResult Stadtbezirk", () => {
  it("takes city_district as Stadtbezirk above the suburb", () => {
    const r = toResult(item({ suburb: "Äußere Neustadt", city_district: "Neustadt", city: "Dresden" }));
    expect(r.district).toBe("Äußere Neustadt");
    expect(r.borough).toBe("Neustadt");
  });

  it("uses borough (Berlin/Hamburg style) as Stadtbezirk", () => {
    const r = toResult(item({ suburb: "Kreuzberg", borough: "Friedrichshain-Kreuzberg", city: "Berlin" }));
    expect(r.district).toBe("Kreuzberg");
    expect(r.borough).toBe("Friedrichshain-Kreuzberg");
  });

  it("has no Stadtbezirk when the district already is the city_district", () => {
    const r = toResult(item({ city_district: "Mitte", city: "Leipzig" }));
    expect(r.district).toBe("Mitte");
    expect(r.borough).toBeUndefined();
  });
});
