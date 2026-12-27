import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { setupTempDatabase } from "@/test/sqlite";

vi.mock("server-only", () => ({}));
import { parseRaterSelection, ratingWhere, serializeRaterSelection } from "@/lib/raterSelection";

const cleanup = setupTempDatabase();
const { prisma } = await import("@/lib/db");
const { getShopAggregates } = await import("@/lib/shops");

const groups = [
  {
    id: "g1",
    name: "Büro",
    members: [
      { id: "u1", name: "Alex" },
      { id: "u2", name: "Sam" },
      { id: "u3", name: "Mia" },
    ],
  },
  { id: "g2", name: "Solo", members: [{ id: "u1", name: "Alex" }] },
];

describe("parseRaterSelection", () => {
  it("means everyone without a cookie or for a group the viewer is not in", () => {
    expect(parseRaterSelection(undefined, groups)).toBeNull();
    expect(parseRaterSelection("", groups)).toBeNull();
    expect(parseRaterSelection("fremd", groups)).toBeNull();
    expect(parseRaterSelection("g1", [])).toBeNull();
  });

  it("ignores cookies from the old per-person filter", () => {
    expect(parseRaterSelection("u1,u2", groups)).toBeNull();
    expect(parseRaterSelection("u1", groups)).toBeNull();
  });

  it("selects the whole group or some of its members, never outsiders", () => {
    expect(parseRaterSelection("g1", groups)).toEqual({ groupId: "g1", ids: ["u1", "u2", "u3"] });
    expect(parseRaterSelection("g1:u3,u1,ghost,u1", groups)).toEqual({ groupId: "g1", ids: ["u1", "u3"] });
    expect(parseRaterSelection("g1:ghost", groups)).toEqual({ groupId: "g1", ids: ["u1", "u2", "u3"] });
  });

  it("round-trips, storing members only for a partial selection", () => {
    const value = serializeRaterSelection(groups[0], ["u1", "u2"]);
    expect(parseRaterSelection(value, groups)?.ids).toEqual(["u1", "u2"]);
    expect(serializeRaterSelection(groups[0])).toBe("g1");
    expect(serializeRaterSelection(groups[0], ["u1", "u2", "u3"])).toBe("g1");
  });

  it("builds a Prisma filter only when a group is selected", () => {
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

  it("counts a person who rated meat and veggie only once", async () => {
    const extra = await prisma.rating.create({ data: { shopId, userId: a, kind: "veggie", ...scores(2), priceEuro: 7 } });
    const [s] = await getShopAggregates(undefined, [a, c]);
    // Alex: (5 + 2) / 2 = 3.5, Mia: 1. Per rating it would be 2.67.
    expect(s).toMatchObject({ ratingCount: 3, raterCount: 2, overall: 2.25, overallNormal: 3, overallVeggie: 2, avgPrice: 7 });
    expect(s.categories.geschmack).toBe(2.25);
    await prisma.rating.delete({ where: { id: extra.id } });
  });

  it("keeps shops the selection has not rated, as unrated", async () => {
    const other = await prisma.user.create({ data: { name: "Neu", email: "neu@example.com", passwordHash: "x" } });
    const [s] = await getShopAggregates(undefined, [other.id]);
    expect(s.ratingCount).toBe(0);
    expect(s.overall).toBeNull();
  });
});
