import { NextRequest } from "next/server";
import { mkdtempSync, rmSync, writeFileSync, existsSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterAll, beforeEach, describe, expect, it, vi } from "vitest";
import { setupTempDatabase } from "@/test/sqlite";

type U = { id: string; name: string; email: string; role: string; isAdmin: boolean };
const { currentUser } = vi.hoisted(() => ({ currentUser: { value: null as null | U } }));

vi.mock("server-only", () => ({}));
vi.mock("@/lib/auth", () => ({
  getCurrentUser: async () => currentUser.value,
  // The real check is covered in admin.test.ts.
  requireAdmin: async () =>
    currentUser.value?.isAdmin ? { user: currentUser.value } : { error: new Response(null, { status: 403 }) },
}));

const uploads = mkdtempSync(join(tmpdir(), "doener-trash-"));
process.env.UPLOAD_DIR = uploads;
const cleanup = setupTempDatabase();
const { prisma } = await import("@/lib/db");
const { getShopAggregates } = await import("@/lib/shops");
const { getTrash } = await import("@/lib/trash");
const { GET: getShop, PATCH: patchShop, DELETE: deleteShop } = await import("@/app/api/shops/[id]/route");
const { POST: postRating } = await import("@/app/api/ratings/route");
const { DELETE: deleteRating } = await import("@/app/api/ratings/[id]/route");
const { DELETE: deletePhoto } = await import("@/app/api/photos/[id]/route");
const { GET: getFile } = await import("@/app/api/photos/file/[name]/route");
const { GET: getCities, POST: postCity } = await import("@/app/api/cities/route");
const { DELETE: deleteCity } = await import("@/app/api/cities/[id]/route");
const { POST: importShop } = await import("@/app/api/discover/import/route");
const { POST: restoreRoute } = await import("@/app/api/trash/restore/route");

const req = (body: unknown = {}, method = "POST") =>
  new NextRequest("http://localhost/api/test", { method, body: JSON.stringify(body) });
const ctx = (id: string) => ({ params: Promise.resolve({ id }) });
const restore = (type: string, id: string) => restoreRoute(req({ type, id }));
const file = async (name: string) => (await getFile(req(), { params: Promise.resolve({ name }) })).status;
const scores = { geschmack: 5, preisLeistung: 4, service: 4, ambiente: 3, lage: 3 };

let alex: U, sam: U;
let cityId = "", shopId = "", ratingId = "";

beforeEach(async () => {
  await prisma.shop.deleteMany();
  await prisma.city.deleteMany();
  await prisma.user.deleteMany();
  alex = await prisma.user.create({ data: { name: "Alex", email: "a@x", passwordHash: "x", isAdmin: true } });
  sam = await prisma.user.create({ data: { name: "Sam", email: "s@x", passwordHash: "x" } });
  currentUser.value = alex;
  cityId = (await prisma.city.create({ data: { name: "Teststadt", slug: "teststadt" } })).id;
  shopId = (
    await prisma.shop.create({ data: { name: "Test", address: "Str. 1", lat: 0, lng: 0, cityId, osmId: "node/1" } })
  ).id;
  ratingId = (await (await postRating(req({ shopId, kind: "normal", ...scores }))).json()).rating.id;
  await prisma.photo.create({ data: { id: "p-rating", filename: "rating.png", shopId, ratingId } });
  await prisma.photo.create({ data: { id: "p-shop", filename: "shop.png", shopId } });
  for (const f of ["rating.png", "shop.png"]) writeFileSync(join(uploads, f), "x");
});

afterAll(async () => {
  await prisma.$disconnect();
  cleanup();
  rmSync(uploads, { recursive: true, force: true });
});

describe("deleting a shop", () => {
  it("hides it everywhere and brings everything back on restore", async () => {
    expect((await deleteShop(req(), ctx(shopId))).status).toBe(200);
    expect(await getShopAggregates()).toEqual([]);
    expect((await getShop(req(), ctx(shopId))).status).toBe(404);
    expect((await patchShop(req({ name: "Neu" }, "PATCH"), ctx(shopId))).status).toBe(404);
    expect((await postRating(req({ shopId, kind: "veggie", ...scores }))).status).toBe(404);
    expect((await deleteRating(req(), ctx(ratingId))).status).toBe(404);
    expect((await deleteShop(req(), ctx(shopId))).status).toBe(404);

    const trash = await getTrash(alex);
    expect(trash.shops).toMatchObject([{ id: shopId, _count: { ratings: 1 } }]);
    expect(trash.ratings).toEqual([]);

    expect((await restore("shop", shopId)).status).toBe(200);
    expect(await getShopAggregates()).toMatchObject([{ id: shopId, ratingCount: 1, photoCount: 2 }]);
    expect(existsSync(join(uploads, "shop.png"))).toBe(true);
  });

  it("can only be seen and undone by admins", async () => {
    await deleteShop(req(), ctx(shopId));
    expect((await getTrash(sam)).shops).toEqual([]);
    currentUser.value = sam;
    expect((await restore("shop", shopId)).status).toBe(404);
    expect((await importShop(req({ osmId: "node/1", name: "Test", lat: 0, lng: 0 }))).status).toBe(403);
    expect(await getShopAggregates()).toEqual([]);
  });

  it("does not bring back a rating that was deleted before", async () => {
    await deleteRating(req(), ctx(ratingId));
    await deleteShop(req(), ctx(shopId));
    await restore("shop", shopId);
    expect(await getShopAggregates()).toMatchObject([{ ratingCount: 0, photoCount: 1 }]);
  });

  it("is undone by importing the same place again", async () => {
    await deleteShop(req(), ctx(shopId));
    const res = await importShop(req({ osmId: "node/1", name: "Test", lat: 0, lng: 0 }));
    expect(await res.json()).toMatchObject({ restored: true, shop: { id: shopId, deletedAt: null } });
    expect(await getShopAggregates()).toMatchObject([{ ratingCount: 1 }]);
  });
});

describe("deleting a rating", () => {
  it("hides it with its photos and restores both", async () => {
    await deleteRating(req(), ctx(ratingId));
    expect(await getShopAggregates()).toMatchObject([{ ratingCount: 0, overall: null, photoCount: 1 }]);
    const { shop } = await (await getShop(req(), ctx(shopId))).json();
    expect(shop.ratings).toEqual([]);
    expect(shop.photos).toHaveLength(1);
    expect((await restore("rating", ratingId)).status).toBe(200);
    expect(await getShopAggregates()).toMatchObject([{ ratingCount: 1, photoCount: 2 }]);
  });

  it("allows rating again, keeps the old one and refuses to restore it on top", async () => {
    await deleteRating(req(), ctx(ratingId));
    const { rating } = await (await postRating(req({ shopId, kind: "normal", ...scores, geschmack: 1 }))).json();
    expect(rating.id).not.toBe(ratingId);
    expect((await restore("rating", ratingId)).status).toBe(409);
    await deleteRating(req(), ctx(rating.id));
    expect((await restore("rating", ratingId)).status).toBe(200);
    expect(await getShopAggregates()).toMatchObject([{ ratingCount: 1, categories: { geschmack: 5 } }]);
  });

  it("is only visible to and restorable by its author", async () => {
    await deleteRating(req(), ctx(ratingId));
    expect((await getTrash(sam)).ratings).toEqual([]);
    currentUser.value = sam;
    expect((await restore("rating", ratingId)).status).toBe(404);
    currentUser.value = null;
    expect((await restore("rating", ratingId)).status).toBe(401);
  });
});

describe("deleting a photo", () => {
  it("hides the file from everyone who can't restore it", async () => {
    expect(await file("rating.png")).toBe(200);
    await deletePhoto(req(), ctx("p-rating"));
    expect((await getTrash(alex)).photos).toHaveLength(1);
    expect((await getTrash(sam)).photos).toEqual([]);
    expect(await file("rating.png")).toBe(200);
    currentUser.value = sam;
    expect(await file("rating.png")).toBe(404);
    expect((await restore("photo", "p-rating")).status).toBe(404);
    currentUser.value = null;
    expect(await file("rating.png")).toBe(404);
    expect(await file("shop.png")).toBe(200);
    currentUser.value = alex;
    expect((await restore("photo", "p-rating")).status).toBe(200);
    expect(await getShopAggregates()).toMatchObject([{ photoCount: 2 }]);
  });
});

describe("deleting a city", () => {
  const names = async () => (await (await getCities()).json()).cities.map((c: { name: string }) => c.name);

  it("works while deleted shops point to it and is undone by restoring one", async () => {
    expect((await deleteCity(req(), ctx(cityId))).status).toBe(409);
    await deleteShop(req(), ctx(shopId));
    expect((await deleteCity(req(), ctx(cityId))).status).toBe(200);
    expect(await names()).toEqual([]);
    await restore("shop", shopId);
    expect(await names()).toEqual(["Teststadt"]);
  });

  it("is undone by adding it again", async () => {
    await deleteShop(req(), ctx(shopId));
    await deleteCity(req(), ctx(cityId));
    const res = await postCity(req({ name: "Teststadt" }));
    expect(res.status).toBe(201);
    expect((await res.json()).city.id).toBe(cityId);
    expect(await names()).toEqual(["Teststadt"]);
  });
});
