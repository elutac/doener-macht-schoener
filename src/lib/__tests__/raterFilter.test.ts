import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { setupTempDatabase } from "@/test/sqlite";

vi.mock("server-only", () => ({}));
import { parseRaterSelection, ratingWhere, serializeRaterSelection } from "@/lib/raterSelection";

const cleanup = setupTempDatabase();
const { prisma } = await import("@/lib/db");
const { getShopAggregates } = await import("@/lib/shops");

const users = [
  { id: "u1", name: "Alex" },
  { id: "u2", name: "Sam" },
  { id: "u3", name: "Mia" },
];

describe("parseRaterSelection", () => {
  it("treats a missing, empty or complete selection as everyone", () => {
    expect(parseRaterSelection(undefined, users)).toBeNull();
    expect(parseRaterSelection("", users)).toBeNull();
    expect(parseRaterSelection("u1,u2,u3", users)).toBeNull();
  });

  it("keeps known ids in account order and drops unknown or duplicate ones", () => {
    expect(parseRaterSelection("u3,u1,ghost,u1", users)).toEqual(["u1", "u3"]);
    expect(parseRaterSelection("ghost", users)).toBeNull();
  });

  it("round-trips through the cookie value", () => {
    expect(parseRaterSelection(serializeRaterSelection(["u1", "u2"]), users)).toEqual(["u1", "u2"]);
    expect(serializeRaterSelection(null)).toBe("");
  });

  it("builds a Prisma filter only when someone is deselected", () => {
    expect(ratingWhere(null)).toBeUndefined();
    expect(ratingWhere(["u1"])).toEqual({ userId: { in: ["u1"] } });
  });
});

describe("getShopAggregates with a rater selection", () => {
  let a: string, b: string, c: string, shopId: string;
  const scores = (v: number) => ({ geschmack: v, preisLeistung: v, service: v, ambiente: v, lage: v, overall: v });

  beforeAll(async () => {
    [a, b, c] = await Promise.all(
      ["Alex", "Sam", "Mia"].map(async (name) => (await prisma.user.create({ data: { name, email: `${name}@example.com`, passwordHash: "x" } })).id)
    );
    const city = await prisma.city.create({ data: { name: "Teststadt", slug: "teststadt", lat: 0, lng: 0 } });
    shopId = (await prisma.shop.create({ data: { name: "Testdöner", address: "Weg 1", lat: 0, lng: 0, cityId: city.id } })).id;
    await prisma.rating.createMany({
      data: [
        { shopId, userId: a, kind: "normal", ...scores(5) },
        { shopId, userId: b, kind: "normal", ...scores(4) },
        { shopId, userId: c, kind: "normal", ...scores(1) },
      ],
    });
  });

  afterAll(async () => {
    await prisma.$disconnect();
    cleanup();
  });

  it("counts everyone without a selection", async () => {
    const [s] = await getShopAggregates();
    expect(s.ratingCount).toBe(3);
    expect(s.overall).toBeCloseTo(10 / 3);
  });

  it("only counts the selected people's ratings", async () => {
    const [s] = await getShopAggregates(undefined, [a, b]);
    expect(s.id).toBe(shopId);
    expect(s.ratingCount).toBe(2);
    expect(s.overall).toBe(4.5);
    expect(Object.keys(s.byUser).sort()).toEqual(["Alex", "Sam"]);
  });

  it("keeps shops the selection has not rated, as unrated", async () => {
    const other = await prisma.user.create({ data: { name: "Neu", email: "neu@example.com", passwordHash: "x" } });
    const [s] = await getShopAggregates(undefined, [other.id]);
    expect(s.ratingCount).toBe(0);
    expect(s.overall).toBeNull();
  });
});
