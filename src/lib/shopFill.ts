import type { Prisma } from "@prisma/client";
import { prisma } from "@/lib/db";
import { findGaps, loadOverture } from "@/lib/overture";
import { LIVE } from "@/lib/softDelete";

/**
 * Adds missing house and phone numbers from Overture Maps. Every added value is recorded
 * in ShopFill, and a field is only ever filled once: what somebody removed or undid stays so.
 * Returns the number of added values.
 */
export async function fillShops(where: Prisma.ShopWhereInput): Promise<number> {
  const [shops, places] = await Promise.all([
    prisma.shop.findMany({
      where: { ...where, ...LIVE },
      select: {
        id: true, name: true, address: true, phone: true, lat: true, lng: true,
        city: { select: { name: true } },
        fills: { select: { field: true } },
      },
    }),
    loadOverture(),
  ]);

  let added = 0;
  for (const shop of shops) {
    for (const gap of findGaps(shop, places, shop.city.name)) {
      if (shop.fills.some((f) => f.field === gap.field)) continue;
      const oldValue = shop[gap.field];
      added += await prisma.$transaction(async (tx) => {
        // Only if nobody edited the shop in the meantime.
        const { count } = await tx.shop.updateMany({
          where: { id: shop.id, [gap.field]: oldValue },
          data: { [gap.field]: gap.value },
        });
        if (count) {
          await tx.shopFill.create({
            data: { shopId: shop.id, field: gap.field, oldValue, newValue: gap.value, source: gap.source },
          });
        }
        return count;
      });
    }
  }
  return added;
}

export const fillAllShops = () => fillShops({});

/** Puts the old values back, except where somebody has changed the value since. */
export async function undoFills(): Promise<number> {
  const fills = await prisma.shopFill.findMany({ where: { undoneAt: null } });
  let undone = 0;
  for (const f of fills) {
    const [{ count }] = await prisma.$transaction([
      prisma.shop.updateMany({ where: { id: f.shopId, [f.field]: f.newValue }, data: { [f.field]: f.oldValue } }),
      prisma.shopFill.update({ where: { id: f.id }, data: { undoneAt: new Date() } }),
    ]);
    undone += count;
  }
  return undone;
}

export async function countFills(): Promise<{ addresses: number; phones: number }> {
  const count = (field: string) => prisma.shopFill.count({ where: { field, undoneAt: null, shop: LIVE } });
  const [addresses, phones] = await Promise.all([count("address"), count("phone")]);
  return { addresses, phones };
}
