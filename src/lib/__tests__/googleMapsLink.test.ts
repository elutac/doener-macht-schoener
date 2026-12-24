import { describe, expect, it } from "vitest";
import { googleMapsUrl } from "@/lib/googleMaps";
import { findMapsUrl, parseMapsUrl, toMapsUrl } from "@/lib/googleMapsLink";

const parse = (s: string) => parseMapsUrl(findMapsUrl(s)!);

describe("findMapsUrl", () => {
  it("finds the link inside a share text", () => {
    expect(findMapsUrl("Imren Grill\nhttps://maps.app.goo.gl/AbC123?g_st=ic")?.href).toBe("https://maps.app.goo.gl/AbC123?g_st=ic");
    expect(findMapsUrl("maps.app.goo.gl/AbC123")?.href).toBe("https://maps.app.goo.gl/AbC123");
    expect(findMapsUrl("(siehe https://maps.app.goo.gl/AbC123).")?.href).toBe("https://maps.app.goo.gl/AbC123");
  });

  it.each([
    "Imren Grill",
    "https://example.com/maps/place/X",
    "https://google.com.evil.example/maps/place/X",
    "https://maps.app.goo.gl.evil.example/x",
    "https://maps.app.goo.gl@evil.example/x",
    "https://maps.app.goo.gl:8443/x",
    "https://goo.gl/other",
    "https://www.google.com/url?q=http://localhost/",
    "http://127.0.0.1/maps/",
  ])("rejects %s", (s) => expect(findMapsUrl(s)).toBeNull());

  it("looks through the consent page, but only to Google Maps", () => {
    const consent = (to: string) => toMapsUrl(`https://consent.google.com/ml?continue=${encodeURIComponent(to)}`);
    expect(consent("https://www.google.com/maps/place/Imren")?.pathname).toBe("/maps/place/Imren");
    expect(consent("https://evil.example/maps/")).toBeNull();
  });
});

describe("parseMapsUrl", () => {
  it("prefers the pin over the map centre", () => {
    expect(
      parse("https://www.google.de/maps/place/Mustafa's+Gem%C3%BCse+Kebap/@52.49,13.38,17z/data=!4m6!3m5!1s0x0:0x1!8m2!3d52.4938!4d13.3878!16s%2Fg%2F1")
    ).toEqual({ name: "Mustafa's Gemüse Kebap", lat: 52.4938, lng: 13.3878 });
  });

  it("marks a position taken from the map view as approximate", () => {
    expect(parse("https://www.google.com/maps/place/Imren/@52.49,13.38,17z")).toEqual({
      name: "Imren", lat: 52.49, lng: 13.38, approximate: true,
    });
  });

  it("splits name and address from app links", () => {
    expect(parse("https://maps.google.com/?q=Imren+Grill,+Boppstra%C3%9Fe+10,+10967+Berlin,+Deutschland&ftid=0x0:0x1")).toEqual({
      name: "Imren Grill", address: "Boppstraße 10, 10967 Berlin",
    });
    expect(parse("https://maps.google.com/?q=D%C3%B6ner,+Pizza+%26+Co,+Hauptstr.+1,+01099+Dresden")).toEqual({
      name: "Döner, Pizza & Co", address: "Hauptstr. 1, 01099 Dresden",
    });
  });

  it("does not take an address or coordinates for a name", () => {
    expect(parse("https://maps.google.com/?q=Mehringdamm+32,+10961+Berlin")).toEqual({ address: "Mehringdamm 32, 10961 Berlin" });
    expect(parse("https://maps.google.com/?q=52.5,13.4")).toEqual({ lat: 52.5, lng: 13.4 });
    expect(parse("https://www.google.com/maps/place/52%C2%B029'33.0%22N+13%C2%B023'16.0%22E/@52.4,13.3,17z")).toEqual({
      lat: 52.4, lng: 13.3, approximate: true,
    });
  });

  it("reads the links this app creates", () => {
    const url = googleMapsUrl({ name: "Imren", address: "Boppstr. 10, 10967 Berlin", lat: 0, lng: 0 });
    expect(parse(url)).toEqual({ name: "Imren", address: "Boppstr. 10, 10967 Berlin" });
  });

  it("ignores impossible positions and survives broken encoding", () => {
    expect(parse("https://www.google.com/maps/place/100%+D%C3%B6ner/@952.4,13.3,17z")).toEqual({ name: "100% D%C3%B6ner" });
  });
});
