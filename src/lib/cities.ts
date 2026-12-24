import "server-only";
import { prisma } from "@/lib/db";
import { LIVE } from "@/lib/softDelete";
import type { CityOption } from "@/components/ShopForm";

export async function getCityOptions(): Promise<CityOption[]> {
  const cities = await prisma.city.findMany({
    where: LIVE,
    orderBy: { name: "asc" },
    include: { districts: { orderBy: { name: "asc" }, select: { id: true, name: true } } },
  });
  return cities.map((c) => ({ id: c.id, name: c.name, lat: c.lat, lng: c.lng, districts: c.districts }));
}
