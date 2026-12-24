/** Validation of the shop form fields. Shared by create (POST /api/shops) and edit (PATCH /api/shops/:id). */

const LIMITS = {
  name: ["Name", 120],
  address: ["Adresse", 300],
  notes: ["Notizen", 5000],
  website: ["Website", 500],
  phone: ["Telefon", 100],
  openingHours: ["Öffnungszeiten", 500],
} as const;

export interface ShopFields {
  name: string;
  address: string;
  lat: number;
  lng: number;
  notes: string | null;
  website: string | null;
  phone: string | null;
  openingHours: string | null;
}

/** Real coordinates only: the map throws on anything else, for every visitor. */
export function validPosition(lat: unknown, lng: unknown): boolean {
  return typeof lat === "number" && typeof lng === "number" && Math.abs(lat) <= 90 && Math.abs(lng) <= 180;
}

export function parseShopFields(
  raw: unknown
): { ok: true; data: ShopFields } | { ok: false; error: string } {
  const body = (raw && typeof raw === "object" ? raw : {}) as Record<string, unknown>;
  const text = (key: keyof typeof LIMITS) => {
    const v = body[key];
    return typeof v === "string" && v.trim() ? v.trim() : null;
  };
  const name = text("name");
  const address = text("address");
  if (!name || !address || !validPosition(body.lat, body.lng)) {
    return { ok: false, error: "Name, Adresse und Position erforderlich" };
  }
  for (const key of Object.keys(LIMITS) as (keyof typeof LIMITS)[]) {
    const [label, max] = LIMITS[key];
    if ((text(key)?.length ?? 0) > max) {
      return { ok: false, error: `${label} darf höchstens ${max} Zeichen haben` };
    }
  }
  return {
    ok: true,
    data: {
      name,
      address,
      lat: body.lat as number,
      lng: body.lng as number,
      notes: text("notes"),
      website: text("website"),
      phone: text("phone"),
      openingHours: text("openingHours"),
    },
  };
}
