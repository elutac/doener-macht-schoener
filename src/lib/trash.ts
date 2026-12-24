import "server-only";
import { prisma } from "@/lib/db";
import type { SessionUser } from "@/lib/auth";
import { LIVE } from "@/lib/softDelete";

export type TrashType = "shop" | "rating" | "photo";

/** Who may see and restore deleted shops: the admins, who are also the only ones to delete them. */
export function canRestoreShops(user: SessionUser | null): boolean {
  return user?.isAdmin ?? false;
}

interface PhotoState {
  deletedAt: Date | null;
  shop: { deletedAt: Date | null };
  rating: { deletedAt: Date | null; userId: string } | null;
}

export function isPhotoDeleted(p: PhotoState): boolean {
  return Boolean(p.deletedAt || p.shop.deletedAt || p.rating?.deletedAt);
}

/** Rating photos belong to the rating's author, shop photos to everyone logged in. */
export function canRestorePhoto(user: SessionUser | null, p: PhotoState): boolean {
  if (!user) return false;
  if (p.shop.deletedAt) return canRestoreShops(user);
  return !p.rating || p.rating.userId === user.id;
}

/** Everything the user may restore. Contents of a deleted shop or rating come back with it and aren't listed. */
export async function getTrash(user: SessionUser) {
  const deleted = { deletedAt: { not: null } };
  const newestFirst = { deletedAt: "desc" as const };
  const [shops, ratings, photos] = await Promise.all([
    canRestoreShops(user)
      ? prisma.shop.findMany({
          where: deleted,
          orderBy: newestFirst,
          select: {
            id: true,
            name: true,
            address: true,
            deletedAt: true,
            city: { select: { name: true } },
            _count: { select: { ratings: { where: LIVE } } },
          },
        })
      : [],
    prisma.rating.findMany({
      where: { ...deleted, userId: user.id, shop: LIVE },
      orderBy: newestFirst,
      select: { id: true, kind: true, overall: true, deletedAt: true, shop: { select: { id: true, name: true } } },
    }),
    prisma.photo.findMany({
      where: { ...deleted, shop: LIVE, OR: [{ ratingId: null }, { rating: { ...LIVE, userId: user.id } }] },
      orderBy: newestFirst,
      select: { id: true, filename: true, deletedAt: true, shop: { select: { id: true, name: true } } },
    }),
  ]);
  return { shops, ratings, photos };
}

type RestoreResult = { ok: true } | { ok: false; status: number; error: string };

const notFound: RestoreResult = { ok: false, status: 404, error: "Nicht im Papierkorb gefunden" };

/** Brings a shop back with its ratings and photos, and its city if that was deleted meanwhile. */
export async function restoreShop(id: string): Promise<RestoreResult> {
  const shop = await prisma.shop.findUnique({ where: { id }, select: { cityId: true, deletedAt: true } });
  if (!shop?.deletedAt) return notFound;
  await prisma.$transaction([
    prisma.city.update({ where: { id: shop.cityId }, data: { deletedAt: null } }),
    prisma.shop.update({ where: { id }, data: { deletedAt: null } }),
  ]);
  return { ok: true };
}

async function restoreRating(id: string, user: SessionUser): Promise<RestoreResult> {
  const rating = await prisma.rating.findUnique({ where: { id } });
  if (!rating?.deletedAt || rating.userId !== user.id) return notFound;
  const { shopId, userId, kind } = rating;
  const newer = await prisma.rating.findUnique({
    where: { shopId_userId_kind_trashKey: { shopId, userId, kind, trashKey: "" } },
  });
  if (newer) {
    return {
      ok: false,
      status: 409,
      error: "Du hast den Laden inzwischen neu bewertet. Lösch erst die neue Bewertung, dann lässt sich diese wiederherstellen.",
    };
  }
  await prisma.rating.update({ where: { id }, data: { deletedAt: null, trashKey: "" } });
  return { ok: true };
}

async function restorePhoto(id: string, user: SessionUser): Promise<RestoreResult> {
  const photo = await prisma.photo.findUnique({ where: { id }, include: { shop: true, rating: true } });
  if (!photo?.deletedAt || !canRestorePhoto(user, photo)) return notFound;
  await prisma.photo.update({ where: { id }, data: { deletedAt: null } });
  return { ok: true };
}

export async function restore(type: TrashType, id: string, user: SessionUser): Promise<RestoreResult> {
  if (type === "shop") return canRestoreShops(user) ? restoreShop(id) : notFound;
  return type === "rating" ? restoreRating(id, user) : restorePhoto(id, user);
}
