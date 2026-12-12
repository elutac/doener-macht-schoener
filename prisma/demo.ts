/**
 * Demo data for local testing: fictional shops in Berlin, Hamburg and Leipzig
 * with ratings from every existing user. Run with `npm run seed:demo`.
 * Refuses to run if shops already exist (never touches real data).
 */
import { PrismaClient } from "@prisma/client";
import { computeOverall, type CategoryKey, type MaybeScores, type StoredScores } from "../src/lib/scoring";
import { ratedCategories } from "../src/lib/consumption";

const prisma = new PrismaClient();

const slug = (s: string) =>
  s.toLowerCase().replace(/ä/g, "ae").replace(/ö/g, "oe").replace(/ü/g, "ue").replace(/ß/g, "ss").replace(/[^a-z0-9]+/g, "-");

const DATA: Record<string, { lat: number; lng: number; shops: Array<[string, string, string, number, number, number]> }> = {
  // [name, district, street, lat, lng, quality 1..5]
  Berlin: {
    lat: 52.52, lng: 13.405,
    shops: [
      ["Sultan Grill", "Kreuzberg", "Mehringdamm 40", 52.4934, 13.3878, 4.6],
      ["Anatolia Kebap", "Kreuzberg", "Oranienstraße 18", 52.5005, 13.4192, 3.9],
      ["Mangal Ocakbaşı", "Neukölln", "Sonnenallee 62", 52.4847, 13.4369, 4.3],
      ["Yaprak Döner", "Neukölln", "Karl-Marx-Straße 101", 52.4791, 13.4386, 3.2],
      ["Bosporus Imbiss", "Friedrichshain", "Warschauer Straße 33", 52.5076, 13.4498, 3.6],
      ["Gemüse Garten", "Friedrichshain", "Simon-Dach-Straße 12", 52.5106, 13.4573, 4.1],
      ["Kebab Palast", "Mitte", "Torstraße 140", 52.5291, 13.4011, 2.6],
      ["Antep Sofrası", "Schöneberg", "Hauptstraße 9", 52.4893, 13.3536, 3.8],
    ],
  },
  Hamburg: {
    lat: 53.5511, lng: 9.9937,
    shops: [
      ["Hafen Döner", "St. Pauli", "Reeperbahn 70", 53.5497, 9.9604, 3.4],
      ["Elbe Kebap", "Altona", "Große Bergstraße 160", 53.5508, 9.9353, 4.0],
      ["Schanzen Grill", "Sternschanze", "Schulterblatt 58", 53.5629, 9.9622, 4.4],
    ],
  },
  Leipzig: {
    lat: 51.3397, lng: 12.3731,
    shops: [
      ["Connewitzer Spieß", "Connewitz", "Wolfgang-Heinze-Straße 20", 51.3062, 12.3776, 3.7],
      ["Karli Kebab", "Südvorstadt", "Karl-Liebknecht-Straße 95", 51.3218, 12.3741, 4.2],
      ["Neuer Laden (offen)", "Südvorstadt", "Kochstraße 30", 51.3245, 12.3712, 0],
    ],
  },
};

const COMMENTS = [
  "Soße war der Hammer, Brot schön knusprig.",
  "Fleisch etwas trocken, aber riesige Portion.",
  "Bester Veggie-Döner, den ich je hatte!",
  "Netter Typ an der Theke, gab Ayran aufs Haus.",
  "Ganz okay, nichts Besonderes.",
  "Würde ich jederzeit wieder holen.",
  "Zu viel Kraut, zu wenig Soße.",
  null,
  null,
];

// Small deterministic PRNG so the demo looks the same every time.
let seed = 42;
const rnd = () => ((seed = (seed * 16807) % 2147483647) - 1) / 2147483646;
const clampHalf = (v: number) => Math.min(5, Math.max(1, Math.round(v * 2) / 2));

async function main() {
  if ((await prisma.shop.count()) > 0) {
    console.log("Es gibt schon Läden – Demo-Daten werden nicht angelegt.");
    return;
  }
  const users = await prisma.user.findMany();
  if (users.length === 0) throw new Error("Erst einen Nutzer anlegen: npm run users -- create --name … --email …");

  for (const [cityName, c] of Object.entries(DATA)) {
    const city = await prisma.city.upsert({
      where: { slug: slug(cityName) },
      update: {},
      create: { name: cityName, slug: slug(cityName), lat: c.lat, lng: c.lng },
    });
    for (const [name, districtName, street, lat, lng, q] of c.shops) {
      const district = await prisma.district.upsert({
        where: { cityId_slug: { cityId: city.id, slug: slug(districtName) } },
        update: {},
        create: { cityId: city.id, name: districtName, slug: slug(districtName) },
      });
      const shop = await prisma.shop.create({
        data: { name, address: `${street}, ${cityName}`, lat, lng, cityId: city.id, districtId: district.id },
      });
      if (q === 0) continue;
      for (const u of users) {
        const kinds = u.role.includes("veggie") ? ["veggie"] : rnd() > 0.6 ? ["normal", "veggie"] : ["normal"];
        for (const kind of kinds) {
          const bias = (u.role.includes("veggie") ? -0.2 : 0.1) + (rnd() - 0.5);
          const s = {
            geschmack: clampHalf(q + bias + (rnd() - 0.5)),
            preisLeistung: clampHalf(q + bias + (rnd() - 0.4) * 1.5),
            service: clampHalf(q + (rnd() - 0.5) * 2),
            ambiente: clampHalf(q - 0.6 + (rnd() - 0.5) * 2),
            lage: clampHalf(3.5 + (rnd() - 0.5) * 2.5),
          };
          const visitedAt = new Date(Date.now() - Math.floor(rnd() * 240) * 86400000);
          const consumption = (["vor_ort", "mitnahme", "lieferung", null] as const)[visitedAt.getDate() % 4];
          const rated = ratedCategories(consumption);
          const stored = Object.fromEntries(Object.entries(s).map(([k, v]) => [k, rated.includes(k as CategoryKey) ? v : null])) as MaybeScores as StoredScores;
          const overall = computeOverall(stored);
          await prisma.rating.create({
            data: {
              shopId: shop.id, userId: u.id, kind, ...stored, overall, consumption,
              priceEuro: Math.round((kind === "veggie" ? 6 : 6.5) + rnd() * 3) + (rnd() > 0.5 ? 0.5 : 0),
              comment: COMMENTS[Math.floor(rnd() * COMMENTS.length)],
              visitedAt, createdAt: visitedAt,
            },
          });
        }
      }
    }
  }
  console.log("Demo-Daten angelegt: 3 Städte, 14 Läden, Bewertungen von", users.map((u) => u.name).join(", "));
}

main()
  .then(() => prisma.$disconnect())
  .catch(async (e) => {
    console.error(e);
    await prisma.$disconnect();
    process.exit(1);
  });
