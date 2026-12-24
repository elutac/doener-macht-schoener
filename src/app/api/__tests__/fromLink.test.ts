import { NextRequest } from "next/server";
import { beforeEach, describe, expect, it, vi } from "vitest";

const { getCurrentUser, geocode, reverseGeocode, findPlaceDetails } = vi.hoisted(() => ({
  getCurrentUser: vi.fn(),
  geocode: vi.fn(),
  reverseGeocode: vi.fn(),
  findPlaceDetails: vi.fn(),
}));
vi.mock("server-only", () => ({}));
vi.mock("@/lib/auth", () => ({ getCurrentUser }));
vi.mock("@/lib/geocode", () => ({ geocode, reverseGeocode, findPlaceDetails }));

import { POST } from "@/app/api/shops/from-link/route";

const fetchMock = vi.fn();
vi.stubGlobal("fetch", fetchMock);

const post = (link: unknown) =>
  POST(new NextRequest("http://localhost/api/shops/from-link", { method: "POST", body: JSON.stringify({ link }) }));
const redirect = (to: string) => new Response(null, { status: 302, headers: { location: to } });
const area = { shortAddress: "Boppstraße 10, 10967 Berlin", lat: 52.49, lng: 13.42, city: "Berlin", district: "Kreuzberg" };

let n = 0;
beforeEach(() => {
  vi.resetAllMocks();
  getCurrentUser.mockResolvedValue({ id: `u${n++}` });
  geocode.mockResolvedValue([area]);
  reverseGeocode.mockResolvedValue(area);
  findPlaceDetails.mockResolvedValue({ phone: "030 1", openingHours: "Mo-Su 10:00-23:00" });
});

describe("POST /api/shops/from-link", () => {
  it("needs a login and a link", async () => {
    expect((await post("")).status).toBe(400);
    getCurrentUser.mockResolvedValue(null);
    expect((await post("https://maps.app.goo.gl/x")).status).toBe(401);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("expands a short link and fills the form values", async () => {
    fetchMock.mockResolvedValue(redirect("https://maps.google.com/?q=Imren+Grill,+Boppstra%C3%9Fe+10,+10967+Berlin&ftid=0x0:0x1"));
    const res = await post("Imren https://maps.app.goo.gl/x");
    expect(res.status).toBe(200);
    expect((await res.json()).place).toEqual({
      name: "Imren Grill", address: "Boppstraße 10, 10967 Berlin", lat: 52.49, lng: 13.42,
      cityName: "Berlin", districtName: "Kreuzberg", phone: "030 1", openingHours: "Mo-Su 10:00-23:00",
    });
    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(fetchMock.mock.calls[0][1]).toMatchObject({ redirect: "manual" });
  });

  it("keeps the pin of a full link and never requests it", async () => {
    const { place } = await (await post("https://www.google.com/maps/place/Imren/data=!3d52.1!4d13.1")).json();
    expect(place).toMatchObject({ name: "Imren", lat: 52.1, lng: 13.1, cityName: "Berlin" });
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it.each(["http://169.254.169.254/latest", "https://evil.example/", "//localhost/maps/"])(
    "does not follow a redirect to %s",
    async (to) => {
      fetchMock.mockResolvedValue(redirect(to));
      expect((await post("https://maps.app.goo.gl/x")).status).toBe(422);
      expect(fetchMock).toHaveBeenCalledTimes(1);
    }
  );

  it("stops redirect loops", async () => {
    fetchMock.mockImplementation(async () => redirect("https://maps.app.goo.gl/x"));
    expect((await post("https://maps.app.goo.gl/x")).status).toBe(422);
    expect(fetchMock).toHaveBeenCalledTimes(4);
  });

  it("still returns the link's own data when OpenStreetMap is down", async () => {
    for (const f of [geocode, reverseGeocode, findPlaceDetails]) f.mockRejectedValue(new Error("down"));
    const { place } = await (await post("https://maps.google.com/?q=Imren,+Boppstr.+10,+10967+Berlin")).json();
    expect(place).toEqual({ name: "Imren", address: "Boppstr. 10, 10967 Berlin" });
  });

  it("limits how many links one person can read", async () => {
    getCurrentUser.mockResolvedValue({ id: "busy" });
    for (let i = 0; i < 20; i++) await post("nope");
    expect((await post("nope")).status).toBe(429);
  });
});
