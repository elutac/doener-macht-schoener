import { afterAll, beforeEach, expect, it, vi } from "vitest";
import { setupTempDatabase } from "@/test/sqlite";

const place = { id: "o1", name: "Efes Kebap", lat: 51, lng: 14, street: "Hauptstraße", houseNumber: "7", phone: "+49355123456" };
vi.mock("@/lib/overture", async (original) => ({
  ...(await original<typeof import("@/lib/overture")>()),
  loadOverture: async () => [place],
}));

const cleanup = setupTempDatabase();
const { prisma } = await import("@/lib/db");
const { countFills, fillAllShops, undoFills } = await import("@/lib/shopFill");
const shop = () => prisma.shop.findUniqueOrThrow({ where: { id: "s" } });

beforeEach(async () => {
  await prisma.shop.deleteMany();
  await prisma.city.upsert({ where: { id: "c" }, update: {}, create: { id: "c", name: "Cottbus", slug: "cottbus" } });
  await prisma.shop.create({
    data: { id: "s", name: "Efes Döner", address: "Hauptstraße, 03046 Cottbus", lat: 51, lng: 14, cityId: "c" },
  });
});
afterAll(async () => {
  await prisma.$disconnect();
  cleanup();
});

it("fills, records, undoes and does not fill again", async () => {
  expect(await fillAllShops()).toBe(2);
  expect(await shop()).toMatchObject({ address: "Hauptstraße 7, 03046 Cottbus", phone: "+49355123456" });
  expect(await countFills()).toEqual({ addresses: 1, phones: 1 });
  expect(await fillAllShops()).toBe(0);

  expect(await undoFills()).toBe(2);
  expect(await shop()).toMatchObject({ address: "Hauptstraße, 03046 Cottbus", phone: null });
  expect(await fillAllShops()).toBe(0);
});

it("keeps later edits when undoing, and removed values stay removed", async () => {
  await fillAllShops();
  await prisma.shop.update({ where: { id: "s" }, data: { address: "Neue Str. 1, 03046 Cottbus", phone: null } });
  expect(await fillAllShops()).toBe(0);
  expect(await undoFills()).toBe(0);
  expect((await shop()).address).toBe("Neue Str. 1, 03046 Cottbus");
});

it("leaves deleted shops alone", async () => {
  await prisma.shop.update({ where: { id: "s" }, data: { deletedAt: new Date() } });
  expect(await fillAllShops()).toBe(0);
});
