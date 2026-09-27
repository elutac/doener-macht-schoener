import { notFound } from "next/navigation";
import { prisma } from "@/lib/db";
import { getCurrentUser } from "@/lib/auth";
import { aggregateShop } from "@/lib/shops";
import { CATEGORIES, kindLabel, scoreColor, scoreEmoji } from "@/lib/scoring";
import StarRating from "@/components/StarRating";
import RatingForm from "@/components/RatingForm";
import RadarPanel from "@/components/charts/RadarPanel";
import MiniMap from "@/components/MiniMap";
import DeleteShopButton from "./DeleteShopButton";

export const dynamic = "force-dynamic";

export default async function ShopDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const user = await getCurrentUser();

  const shop = await prisma.shop.findUnique({
    where: { id },
    include: {
      ratings: { include: { user: true, photos: true }, orderBy: { visitedAt: "desc" } },
      photos: { orderBy: { createdAt: "desc" } },
    },
  });
  if (!shop) notFound();

  const agg = aggregateShop(shop as never);

  // Per-kind category averages for the radar.
  const catAvg = (kind: string) => {
    const rs = shop.ratings.filter((r) => r.kind === kind);
    const out: Record<string, number | null> = {};
    for (const c of CATEGORIES) {
      out[c.key] =
        rs.length === 0
          ? null
          : Math.round(
              (rs.reduce((a, r) => a + (r[c.key as keyof typeof r] as number), 0) /
                rs.length) *
                100
            ) / 100;
    }
    return out;
  };

  // The current user's existing rating (for the form to pre-fill / edit).
  const myRating = user
    ? shop.ratings.find((r) => r.userId === user.id)
    : undefined;

  return (
    <div className="space-y-6">
      <div className="flex items-start justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-doener-cream">{shop.name}</h1>
          <p className="text-sm text-doener-cream/50">{shop.address}</p>
          {shop.notes && (
            <p className="mt-2 text-sm text-doener-cream/70">{shop.notes}</p>
          )}
        </div>
        <div className="flex items-center gap-3">
          <span
            className="rounded-xl px-3 py-2 text-lg font-bold"
            style={{
              color: scoreColor(agg.overall),
              background: `${scoreColor(agg.overall)}1a`,
            }}
          >
            {agg.overall !== null ? agg.overall.toFixed(1) : "—"} {scoreEmoji(agg.overall)}
          </span>
          <DeleteShopButton shopId={shop.id} />
        </div>
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <div className="space-y-6">
          {/* Existing ratings */}
          <div className="space-y-3">
            {shop.ratings.length === 0 && (
              <p className="rounded-xl border border-dashed border-doener-border p-6 text-center text-sm text-doener-cream/50">
                Noch keine Bewertungen — sei der Erste!
              </p>
            )}
            {shop.ratings.map((r) => (
              <div
                key={r.id}
                className="rounded-xl border border-doener-border bg-doener-card p-4"
              >
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <span className="font-semibold text-doener-cream">
                      {r.user.name}
                    </span>
                    <span
                      className={`rounded px-2 py-0.5 text-xs ${
                        r.kind === "veggie"
                          ? "bg-doener-veggie/20 text-doener-veggie"
                          : "bg-doener-meat/20 text-doener-meat"
                      }`}
                    >
                      {kindLabel(r.kind)}
                    </span>
                  </div>
                  <span className="font-bold text-doener-gold">
                    {r.overall.toFixed(1)}
                  </span>
                </div>
                <div className="mt-3 grid grid-cols-2 gap-x-6 gap-y-1 text-sm">
                  {CATEGORIES.map((c) => (
                    <div key={c.key} className="flex justify-between">
                      <span className="text-doener-cream/60">{c.label}</span>
                      <StarRating
                        value={r[c.key as keyof typeof r] as number}
                        readOnly
                        size={13}
                      />
                    </div>
                  ))}
                </div>
                {r.priceEuro !== null && (
                  <p className="mt-2 text-xs text-doener-cream/50">
                    Preis: {r.priceEuro.toFixed(2)} €
                  </p>
                )}
                {r.comment && (
                  <p className="mt-2 text-sm italic text-doener-cream/70">
                    „{r.comment}"
                  </p>
                )}
              </div>
            ))}
          </div>

          {(agg.overallNormal !== null || agg.overallVeggie !== null) && (
            <RadarPanel
              normal={catAvg("normal")}
              veggie={catAvg("veggie")}
              hasNormal={agg.overallNormal !== null}
              hasVeggie={agg.overallVeggie !== null}
            />
          )}
        </div>

        <div className="space-y-6">
          <RatingForm
            shopId={shop.id}
            existing={
              myRating
                ? {
                    kind: myRating.kind,
                    ambiente: myRating.ambiente,
                    freundlichkeit: myRating.freundlichkeit,
                    lage: myRating.lage,
                    preisLeistung: myRating.preisLeistung,
                    geschmack: myRating.geschmack,
                    priceEuro: myRating.priceEuro,
                    comment: myRating.comment,
                    visitedAt: myRating.visitedAt.toISOString(),
                  }
                : undefined
            }
          />

          {shop.photos.length > 0 && (
            <div className="rounded-xl border border-doener-border bg-doener-card p-4">
              <h3 className="mb-3 font-semibold text-doener-cream">
                Fotos ({shop.photos.length})
              </h3>
              <div className="grid grid-cols-3 gap-2">
                {shop.photos.map((p) => (
                  <a
                    key={p.id}
                    href={`/uploads/${p.filename}`}
                    target="_blank"
                    rel="noreferrer"
                  >
                    <img
                      src={`/uploads/${p.filename}`}
                      alt={p.caption ?? shop.name}
                      className="h-24 w-full rounded-lg object-cover"
                    />
                  </a>
                ))}
              </div>
            </div>
          )}

          <div className="overflow-hidden rounded-xl border border-doener-border">
            <MiniMap
              shop={{
                id: shop.id,
                name: shop.name,
                lat: shop.lat,
                lng: shop.lng,
                overall: agg.overall,
                city: shop.city,
                firstPhoto: agg.firstPhoto,
              }}
            />
          </div>
        </div>
      </div>
    </div>
  );
}
