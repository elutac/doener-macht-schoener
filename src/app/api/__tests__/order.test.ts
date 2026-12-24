import { NextRequest } from "next/server";
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { setupTempDatabase } from "@/test/sqlite";

const { currentUser } = vi.hoisted(() => ({
  currentUser: { value: null as null | { id: string; name: string; email: string; role: string; isAdmin: boolean } },
}));

vi.mock("server-only", () => ({}));
vi.mock("@/lib/auth", () => ({ getCurrentUser: async () => currentUser.value }));
vi.mock("@/lib/uploads", () => ({ removeUploads: vi.fn() }));

const cleanup = setupTempDatabase();
const { prisma } = await import("@/lib/db");
const { POST: postRating } = await import("@/app/api/ratings/route");
const { PATCH: patchRating } = await import("@/app/api/ratings/[id]/route");
const { PUT: putPreset, DELETE: deletePreset } = await import("@/app/api/order-presets/route");

function req(body: unknown, method = "POST") {
  return new NextRequest("http://localhost/api/test", {
    method,
    body: JSON.stringify(body),
    headers: { "content-type": "application/json" },
  });
}

const scores = { geschmack: 5, preisLeistung: 4, service: 4, ambiente: 3, lage: 3 };
const order = { filling: "halloumi", toppings: ["salat", "tomate"], sauces: ["kraeuter"], spice: 1, note: null };
let shopId = "";

beforeAll(async () => {
  const u = await prisma.user.create({ data: { name: "Alex", email: "a@x", passwordHash: "x" } });
  currentUser.value = { id: u.id, name: u.name, email: u.email, role: u.role, isAdmin: u.isAdmin };
  const city = await prisma.city.create({ data: { name: "Teststadt", slug: "teststadt" } });
  shopId = (await prisma.shop.create({ data: { name: "Test", address: "Str. 1", lat: 0, lng: 0, cityId: city.id } })).id;
});

beforeEach(async () => {
  await prisma.rating.deleteMany();
  await prisma.orderPreset.deleteMany();
});

afterAll(async () => {
  await prisma.$disconnect();
  cleanup();
});

describe("ratings with an order", () => {
  it("stores the order with a new rating", async () => {
    const res = await postRating(req({ shopId, kind: "veggie", ...scores, order }));
    expect(res.status).toBe(201);
    const r = await prisma.rating.findFirstOrThrow();
    expect(r).toMatchObject({ orderFilling: "halloumi", orderToppings: "salat,tomate", orderSauces: "kraeuter", orderSpice: 1 });
  });

  it("works without an order", async () => {
    const res = await postRating(req({ shopId, kind: "normal", ...scores }));
    expect(res.status).toBe(201);
    expect((await prisma.rating.findFirstOrThrow()).orderFilling).toBeNull();
  });

  it("rejects a filling that does not fit the kind", async () => {
    const res = await postRating(req({ shopId, kind: "normal", ...scores, order }));
    expect(res.status).toBe(400);
    expect(await res.json()).toEqual({ error: "Ungültige Füllung" });
  });

  it("keeps the order on edits without an order key and clears it with order: null", async () => {
    const { rating } = await (await postRating(req({ shopId, kind: "veggie", ...scores, order }))).json();
    const ctx = { params: Promise.resolve({ id: rating.id }) };
    await patchRating(req({ ...scores, geschmack: 4 }, "PATCH"), ctx);
    expect((await prisma.rating.findUniqueOrThrow({ where: { id: rating.id } })).orderFilling).toBe("halloumi");
    await patchRating(req({ ...scores, order: null }, "PATCH"), ctx);
    expect((await prisma.rating.findUniqueOrThrow({ where: { id: rating.id } })).orderFilling).toBeNull();
  });
});

describe("PUT/DELETE /api/order-presets", () => {
  it("rejects guests", async () => {
    const saved = currentUser.value;
    currentUser.value = null;
    expect((await putPreset(req({ kind: "veggie", order }, "PUT"))).status).toBe(401);
    currentUser.value = saved;
  });

  it("keeps exactly one general preset per kind", async () => {
    expect((await putPreset(req({ kind: "veggie", shopId: null, order }, "PUT"))).status).toBe(200);
    await putPreset(req({ kind: "veggie", shopId: null, order: { ...order, filling: "falafel" } }, "PUT"));
    const all = await prisma.orderPreset.findMany();
    expect(all).toHaveLength(1);
    expect(all[0]).toMatchObject({ shopId: null, kind: "veggie", orderFilling: "falafel" });
  });

  it("stores a shop override next to the general preset and deletes it again", async () => {
    await putPreset(req({ kind: "veggie", order }, "PUT"));
    await putPreset(req({ kind: "veggie", shopId, order: { ...order, filling: "gemuese" } }, "PUT"));
    expect(await prisma.orderPreset.count()).toBe(2);
    await deletePreset(req({ kind: "veggie", shopId }, "DELETE"));
    const left = await prisma.orderPreset.findMany();
    expect(left).toHaveLength(1);
    expect(left[0].shopId).toBeNull();
  });

  it("removes the preset when saved empty", async () => {
    await putPreset(req({ kind: "normal", order: { ...order, filling: "kalb" } }, "PUT"));
    await putPreset(req({ kind: "normal", order: null }, "PUT"));
    expect(await prisma.orderPreset.count()).toBe(0);
  });

  it("validates kind, shop and order", async () => {
    expect((await putPreset(req({ kind: "vegan", order }, "PUT"))).status).toBe(400);
    expect((await putPreset(req({ kind: "veggie", shopId: "nope", order }, "PUT"))).status).toBe(404);
    expect((await putPreset(req({ kind: "normal", order }, "PUT"))).status).toBe(400);
  });
});
