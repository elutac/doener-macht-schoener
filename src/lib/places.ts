import "server-only";
import { prisma } from "@/lib/db";
import { LIVE } from "@/lib/softDelete";
import { cleanName, slugify } from "@/lib/slug";
import { reverseGeocode } from "@/lib/geocode";

/** Find a city by (case-insensitive) slug or create it. A deleted city comes back with its districts. */
export async function findOrCreateCity(
  rawName: string,
  coords?: { lat?: number | null; lng?: number | null }
) {
  const name = cleanName(rawName);
  if (!name) throw new Error("Stadtname fehlt");
  const slug = slugify(name);
  const existing = await prisma.city.findUnique({ where: { slug } });
  if (existing) {
    const locate = existing.lat === null && coords?.lat != null && coords?.lng != null;
    if (!locate && !existing.deletedAt) return existing;
    return prisma.city.update({
      where: { id: existing.id },
      data: { deletedAt: null, ...(locate ? { lat: coords.lat, lng: coords.lng } : {}) },
    });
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
    const c = await prisma.city.findUnique({ where: { id: input.cityId, ...LIVE } });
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
  // New districts learn their Stadtbezirk from the shop's position (best effort).
  if (districtId && typeof input.lat === "number" && typeof input.lng === "number") {
    await detectDistrictBorough(districtId, { lat: input.lat, lng: input.lng }).catch(() => null);
  }
  return { cityId, districtId };
}

/** Find a Stadtbezirk within a city by slug or create it. */
export async function findOrCreateBorough(cityId: string, rawName: string) {
  const name = cleanName(rawName);
  if (!name) return null;
  const slug = slugify(name);
  return prisma.borough.upsert({
    where: { cityId_slug: { cityId, slug } },
    update: {},
    create: { cityId, name, slug },
  });
}

/** Put a district into a Stadtbezirk (by name). An empty name removes it from its Stadtbezirk. */
export async function setDistrictBorough(districtId: string, boroughName: string) {
  const district = await prisma.district.findUnique({ where: { id: districtId } });
  if (!district) return null;
  const borough = boroughName.trim() ? await findOrCreateBorough(district.cityId, boroughName) : null;
  return prisma.district.update({
    where: { id: districtId },
    data: { boroughId: borough?.id ?? null },
    include: { borough: true },
  });
}

/**
 * Look up the Stadtbezirk of a district via reverse geocoding one of its shops
 * (or the given position) and store it. Leaves districts that already have one alone.
 * Returns the district's Stadtbezirk name, or null if none could be found.
 */
export async function detectDistrictBorough(
  districtId: string,
  at?: { lat: number; lng: number }
): Promise<string | null> {
  const district = await prisma.district.findUnique({ where: { id: districtId }, include: { borough: true } });
  if (!district) return null;
  if (district.borough) return district.borough.name;
  const pos = at ?? (await prisma.shop.findFirst({ where: { districtId }, select: { lat: true, lng: true } }));
  if (!pos) return null;
  const rev = await reverseGeocode(pos.lat, pos.lng).catch(() => null);
  if (!rev?.borough || slugify(rev.borough) === district.slug) return null;
  await setDistrictBorough(districtId, rev.borough);
  return rev.borough;
}
