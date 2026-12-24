import { NextRequest } from "next/server";
import { beforeEach, describe, expect, it, vi } from "vitest";

const { prisma, getCurrentUser, resolvePlace, findOrCreateCity } = vi.hoisted(() => ({
  prisma: {
    shop: { findUnique: vi.fn(), create: vi.fn(), update: vi.fn() },
    rating: { upsert: vi.fn() },
    city: { findUnique: vi.fn() },
  },
  getCurrentUser: vi.fn(),
  resolvePlace: vi.fn(),
  findOrCreateCity: vi.fn(),
}));

vi.mock("@/lib/db", () => ({ prisma }));
vi.mock("@/lib/auth", () => ({ getCurrentUser }));
vi.mock("@/lib/places", () => ({ resolvePlace, findOrCreateCity }));
vi.mock("@/lib/shops", () => ({ getShopAggregates: vi.fn() }));
vi.mock("@/lib/uploads", () => ({ UPLOAD_DIR: "/tmp/uploads" }));

import { POST as postRating } from "@/app/api/ratings/route";
import { POST as postShop } from "@/app/api/shops/route";
import { PATCH as patchShop } from "@/app/api/shops/[id]/route";
import { POST as postCity } from "@/app/api/cities/route";

const user = { id: "u1", name: "Alex", email: "e@example.com", role: "admin" };

function req(body: unknown, method = "POST") {
  return new NextRequest("http://localhost/api/test", {
    method,
    body: typeof body === "string" ? body : JSON.stringify(body),
    headers: { "content-type": "application/json" },
  });
}

beforeEach(() => {
  vi.resetAllMocks();
  getCurrentUser.mockResolvedValue(user);
  prisma.shop.findUnique.mockResolvedValue({ id: "s1" });
  prisma.rating.upsert.mockImplementation(async ({ create }) => ({ id: "r1", ...create }));
  prisma.shop.create.mockImplementation(async ({ data }) => ({ id: "s1", ...data }));
  prisma.shop.update.mockImplementation(async ({ data }) => ({ id: "s1", ...data }));
  resolvePlace.mockResolvedValue({ cityId: "c1", districtId: null });
});

describe("POST /api/ratings", () => {
  const valid = {
    shopId: "s1",
    kind: "normal",
    geschmack: 5,
    preisLeistung: 4.5,
    service: 4,
    ambiente: 3.5,
    lage: 3,
    priceEuro: 7.5,
    comment: "  lecker  ",
  };

  it("rejects guests", async () => {
    getCurrentUser.mockResolvedValue(null);
    const res = await postRating(req(valid));
    expect(res.status).toBe(401);
    expect(prisma.rating.upsert).not.toHaveBeenCalled();
  });

  it("stores a valid rating with computed overall", async () => {
    const res = await postRating(req(valid));
    expect(res.status).toBe(201);
    const { rating } = await res.json();
    expect(rating).toMatchObject({ shopId: "s1", userId: "u1", kind: "normal", overall: 4.4, priceEuro: 7.5, comment: "lecker" });
    expect(prisma.rating.upsert).toHaveBeenCalledWith(
      expect.objectContaining({ where: { shopId_userId_kind_trashKey: { shopId: "s1", userId: "u1", kind: "normal", trashKey: "" } } })
    );
  });

  it("still accepts the old key freundlichkeit for service", async () => {
    const { service, ...rest } = valid;
    const res = await postRating(req({ ...rest, freundlichkeit: service }));
    expect(res.status).toBe(201);
    const { rating } = await res.json();
    expect(rating).toMatchObject({ service: 4, overall: 4.4 });
  });

  it("treats an invalid JSON body as empty", async () => {
    const res = await postRating(req("{not json"));
    expect(res.status).toBe(400);
  });

  it.each([
    ["missing shopId", { shopId: undefined }],
    ["numeric shopId", { shopId: 1 }],
    ["unknown kind", { kind: "vegan" }],
    ["missing kind", { kind: undefined }],
  ])("rejects %s", async (_name, patch) => {
    const res = await postRating(req({ ...valid, ...patch }));
    expect(res.status).toBe(400);
    expect((await res.json()).error).toMatch(/shopId/);
  });

  it.each([
    ["below range", 0],
    ["above range", 5.5],
    ["not a half step", 3.3],
    ["string", "4"],
    ["missing", undefined],
  ])("rejects a category score %s", async (_name, value) => {
    const res = await postRating(req({ ...valid, lage: value }));
    expect(res.status).toBe(400);
    expect((await res.json()).error).toBe("Ungültige Bewertung für lage");
  });

  it("accepts the boundary scores 0.5 and 5", async () => {
    const res = await postRating(req({ ...valid, lage: 0.5, geschmack: 5 }));
    expect(res.status).toBe(201);
  });

  it("returns 404 for an unknown shop", async () => {
    prisma.shop.findUnique.mockResolvedValue(null);
    const res = await postRating(req(valid));
    expect(res.status).toBe(404);
  });

  it.each([-1, 101, "7"])("rejects price %s", async (priceEuro) => {
    const res = await postRating(req({ ...valid, priceEuro }));
    expect(res.status).toBe(400);
    expect((await res.json()).error).toBe("Ungültiger Preis");
  });

  it("allows a missing price and comment", async () => {
    const res = await postRating(req({ ...valid, priceEuro: null, comment: "   " }));
    expect(res.status).toBe(201);
    const { rating } = await res.json();
    expect(rating.priceEuro).toBeNull();
    expect(rating.comment).toBeNull();
  });

  it("rejects an invalid visit date", async () => {
    const res = await postRating(req({ ...valid, visitedAt: "not a date" }));
    expect(res.status).toBe(400);
    expect((await res.json()).error).toBe("Ungültiges Datum");
  });
});

describe("POST /api/shops and PATCH /api/shops/[id]", () => {
  const valid = { name: " Imbiss ", address: " Hauptstr. 1 ", lat: 52.5, lng: 13.4, cityName: "Berlin", website: "  " };
  const patch = (body: unknown) => patchShop(req(body, "PATCH"), { params: Promise.resolve({ id: "s1" }) });

  it("rejects guests", async () => {
    getCurrentUser.mockResolvedValue(null);
    expect((await postShop(req(valid))).status).toBe(401);
    expect((await patch(valid)).status).toBe(401);
  });

  it.each([
    ["missing name", { name: undefined }],
    ["blank name", { name: "   " }],
    ["blank address", { address: "" }],
    ["string lat", { lat: "52.5" }],
    ["missing lng", { lng: undefined }],
  ])("rejects %s", async (_name, change) => {
    for (const res of [await postShop(req({ ...valid, ...change })), await patch({ ...valid, ...change })]) {
      expect(res.status).toBe(400);
      expect((await res.json()).error).toBe("Name, Adresse und Position erforderlich");
    }
    expect(prisma.shop.create).not.toHaveBeenCalled();
    expect(prisma.shop.update).not.toHaveBeenCalled();
  });

  it("returns 400 when the place cannot be resolved", async () => {
    resolvePlace.mockRejectedValue(new Error("Bitte eine Stadt angeben"));
    const res = await postShop(req(valid));
    expect(res.status).toBe(400);
    expect((await res.json()).error).toBe("Bitte eine Stadt angeben");
  });

  it("creates a shop with trimmed fields", async () => {
    const res = await postShop(req(valid));
    expect(res.status).toBe(201);
    const { shop } = await res.json();
    expect(shop).toMatchObject({ name: "Imbiss", address: "Hauptstr. 1", website: null, cityId: "c1", districtId: null });
  });

  it("updates a shop", async () => {
    const res = await patch({ ...valid, phone: " 030 123 " });
    expect(res.status).toBe(200);
    expect((await res.json()).shop).toMatchObject({ name: "Imbiss", phone: "030 123" });
    expect(prisma.shop.update).toHaveBeenCalledWith(expect.objectContaining({ where: { id: "s1" } }));
  });
});

describe("POST /api/cities", () => {
  it("rejects guests", async () => {
    getCurrentUser.mockResolvedValue(null);
    expect((await postCity(req({ name: "Berlin" }))).status).toBe(401);
  });

  it.each([undefined, "", "   ", 42])("rejects name %s", async (name) => {
    const res = await postCity(req({ name }));
    expect(res.status).toBe(400);
    expect(findOrCreateCity).not.toHaveBeenCalled();
  });

  it("returns 409 for an existing city", async () => {
    prisma.city.findUnique.mockResolvedValue({ id: "c1", name: "München", slug: "muenchen" });
    const res = await postCity(req({ name: "münchen" }));
    expect(res.status).toBe(409);
    expect(prisma.city.findUnique).toHaveBeenCalledWith({ where: { slug: "muenchen" } });
  });

  it("creates a city and ignores non-numeric coordinates", async () => {
    prisma.city.findUnique.mockResolvedValue(null);
    findOrCreateCity.mockResolvedValue({ id: "c2", name: "Köln" });
    const res = await postCity(req({ name: "Köln", lat: "50.9", lng: 6.96 }));
    expect(res.status).toBe(201);
    expect(findOrCreateCity).toHaveBeenCalledWith("Köln", { lat: null, lng: 6.96 });
  });
});
