import { describe, expect, it } from "vitest";
import { googleMapsSearchText, googleMapsUrl } from "@/lib/googleMaps";

const query = (url: string) => new URL(url).searchParams.get("query");

describe("googleMapsUrl", () => {
  it("searches by name and address", () => {
    const url = googleMapsUrl({ name: "Mustafa's Gemüse Kebap", address: "Mehringdamm 32, 10961 Berlin", lat: 52.49, lng: 13.38 });
    expect(url.startsWith("https://www.google.com/maps/search/?api=1&query=")).toBe(true);
    expect(query(url)).toBe("Mustafa's Gemüse Kebap, Mehringdamm 32, 10961 Berlin");
  });

  it("encodes special characters so the query survives intact", () => {
    const url = googleMapsUrl({ name: "Döner & Co #1", address: "Hauptstr. 1", lat: 0, lng: 0 });
    expect(url).not.toContain(" ");
    expect(url).not.toContain("#");
    expect(query(url)).toBe("Döner & Co #1, Hauptstr. 1");
  });

  it("does not repeat the name when the address already contains it", () => {
    expect(query(googleMapsUrl({ name: "Imren", address: "Imren, Boddinstr. 56, Berlin", lat: 0, lng: 0 }))).toBe(
      "Imren, Boddinstr. 56, Berlin"
    );
  });

  it("falls back to name and coordinates without an address", () => {
    expect(query(googleMapsUrl({ name: "Imbiss", address: "  ", lat: 52.5, lng: 13.4 }))).toBe("Imbiss 52.5,13.4");
    expect(query(googleMapsUrl({ name: "Imbiss", lat: 52.5, lng: 13.4 }))).toBe("Imbiss 52.5,13.4");
  });
});

describe("googleMapsSearchText", () => {
  it("joins name and address, or uses the name alone", () => {
    expect(googleMapsSearchText({ name: " Imren ", address: "Boddinstr. 56, Berlin" })).toBe("Imren, Boddinstr. 56, Berlin");
    expect(googleMapsSearchText({ name: "Imren", address: " " })).toBe("Imren");
  });
});
