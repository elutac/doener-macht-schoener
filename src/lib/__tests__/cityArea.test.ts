import { describe, expect, it } from "vitest";
import { pickCityArea, type NominatimPlace } from "@/lib/cityArea";

const dresden: NominatimPlace = {
  osm_type: "relation",
  osm_id: 191645,
  lat: "51.0493286",
  lon: "13.7381437",
  name: "Dresden",
  display_name: "Dresden, Sachsen, Deutschland",
  category: "boundary",
  type: "administrative",
  addresstype: "city",
};

describe("pickCityArea", () => {
  it("turns a city relation into an Overpass area", () => {
    expect(pickCityArea([dresden])).toEqual({
      areaId: 3_600_191_645,
      name: "Dresden",
      displayName: "Dresden, Sachsen, Deutschland",
      lat: 51.0493286,
      lng: 13.7381437,
    });
  });

  it("skips nodes, streets and shops and prefers boundaries", () => {
    const node: NominatimPlace = { ...dresden, osm_type: "node", osm_id: 1, category: "place" };
    const street: NominatimPlace = { ...dresden, osm_id: 2, category: "highway", type: "residential", addresstype: "road" };
    const placeRelation: NominatimPlace = { ...dresden, osm_id: 3, category: "place", type: "city" };
    expect(pickCityArea([node, street, placeRelation, dresden])?.areaId).toBe(3_600_191_645);
    expect(pickCityArea([node, street, placeRelation])?.areaId).toBe(3_600_000_003);
  });

  it("accepts districts", () => {
    const neustadt: NominatimPlace = { ...dresden, osm_id: 10, name: "Neustadt", addresstype: "city_district" };
    expect(pickCityArea([neustadt])?.name).toBe("Neustadt");
  });

  it("returns null when nothing is an area", () => {
    expect(pickCityArea([{ ...dresden, osm_type: "way" }])).toBeNull();
    expect(pickCityArea([])).toBeNull();
  });
});
