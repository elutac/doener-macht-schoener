import "server-only";
import { prisma } from "@/lib/db";
import { cleanName, slugify } from "@/lib/slug";

/** Find a city by (case-insensitive) slug or create it. */
export async function findOrCreateCity(
  rawName: string,
  coords?: { lat?: number | null; lng?: number | null }
) {
  const name = cleanName(rawName);
  if (!name) throw new Error("Stadtname fehlt");
  const slug = slugify(name);
  const existing = await prisma.city.findUnique({ where: { slug } });
  if (existing) {
    if (existing.lat === null && coords?.lat != null && coords?.lng != null) {
      return prisma.city.update({
        where: { id: existing.id },
        data: { lat: coords.lat, lng: coords.lng },
      });
    }
    return existing;
  }
  return prisma.city.create({
    data: { name, slug, lat: coords?.lat ?? null, lng: coords?.lng ?? null },
  });
}

/** Find a district within a city by slug or create it. */
export async function findOrCreateDistrict(cityId: string, rawName: string) {
  const name = cleanName(rawName);
  if (!name) return null;
  const slug = slugify(name);
  return prisma.district.upsert({
    where: { cityId_slug: { cityId, slug } },
    update: {},
    create: { cityId, name, slug },
  });
}

/**
 * Resolve the city/district for a shop from either ids or free-text names.
 * Names win over ids so the form can create new places on the fly.
 */
export async function resolvePlace(input: {
  cityId?: unknown;
  cityName?: unknown;
  districtId?: unknown;
  districtName?: unknown;
  lat?: number;
  lng?: number;
}): Promise<{ cityId: string; districtId: string | null }> {
  let cityId: string | null = null;
  if (typeof input.cityName === "string" && input.cityName.trim()) {
    cityId = (await findOrCreateCity(input.cityName)).id;
  } else if (typeof input.cityId === "string" && input.cityId) {
    const c = await prisma.city.findUnique({ where: { id: input.cityId } });
    cityId = c?.id ?? null;
  }
  if (!cityId) throw new Error("Bitte eine Stadt angeben");

  let districtId: string | null = null;
  if (typeof input.districtName === "string" && input.districtName.trim()) {
    districtId = (await findOrCreateDistrict(cityId, input.districtName))?.id ?? null;
  } else if (typeof input.districtId === "string" && input.districtId) {
    const d = await prisma.district.findUnique({ where: { id: input.districtId } });
    districtId = d && d.cityId === cityId ? d.id : null;
  }
  return { cityId, districtId };
}
