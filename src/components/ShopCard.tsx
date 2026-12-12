import Link from "next/link";
import { Camera, MapPin, MessageSquare } from "lucide-react";
import type { ShopAggregate } from "@/lib/shops";
import { formatEuro, scoreLabel, type KindFilter, scoreFor } from "@/lib/scoring";
import { photoUrl } from "@/lib/photos";
import { KindChips, ScoreBadge } from "@/components/ui";
import { formatDistance } from "@/lib/geo";

export default function ShopCard({
  shop,
  kind = "all",
  rank,
  distance,
}: {
  shop: ShopAggregate;
  kind?: KindFilter;
  rank?: number;
  distance?: number;
}) {
  const score = scoreFor(shop, kind);
  return (
    <Link
      href={`/shops/${shop.id}`}
      className="card card-hover group flex overflow-hidden sm:flex-col"
    >
      <div className="relative w-24 shrink-0 overflow-hidden bg-raised sm:h-32 sm:w-full">
        {shop.firstPhoto ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={photoUrl(shop.firstPhoto)}
            alt=""
            loading="lazy"
            className="absolute inset-0 h-full w-full object-cover transition duration-500 group-hover:scale-105"
          />
        ) : (
          <div className="absolute inset-0 flex items-center justify-center bg-[radial-gradient(circle_at_30%_20%,#2a241b,#1a1713)] text-3xl opacity-80 sm:text-5xl">
            🥙
          </div>
        )}
        <div className="absolute inset-0 hidden bg-gradient-to-t from-card via-card/20 to-transparent sm:block" />
        {rank !== undefined && (
          <span className="absolute left-2 top-2 rounded-lg bg-night/80 px-2 py-0.5 font-display text-sm font-bold text-gold backdrop-blur sm:left-3 sm:top-3">
            #{rank}
          </span>
        )}
        <div className="absolute right-3 top-3 hidden sm:block">
          <ScoreBadge score={score} />
        </div>
      </div>
      <div className="flex min-w-0 flex-1 flex-col p-3 sm:p-4 sm:pt-1">
        <div className="flex items-start justify-between gap-2">
          <h3 className="truncate font-display text-base font-semibold text-ink group-hover:text-gold sm:text-lg">
            {shop.name}
          </h3>
          <span className="sm:hidden"><ScoreBadge score={score} size="sm" /></span>
        </div>
        <p className="flex items-center gap-1 truncate text-xs text-ink/50">
          <MapPin size={12} className="shrink-0" />
          <span className="truncate">{shop.districtName ? `${shop.districtName}, ${shop.cityName}` : shop.cityName}</span>
          {distance !== undefined && <span className="ml-auto shrink-0 font-semibold text-gold">{formatDistance(distance)}</span>}
        </p>
        <p className="mt-0.5 hidden text-xs text-ink/40 sm:block">{scoreLabel(score)}</p>
        <div className="mt-auto flex flex-wrap items-center gap-1.5 pt-2 sm:pt-3">
          <KindChips normal={shop.overallNormal} veggie={shop.overallVeggie} />
          {shop.avgPrice !== null && <span className="chip">{formatEuro(shop.avgPrice)}</span>}
          <span className="chip">
            <MessageSquare size={11} /> {shop.ratingCount}
          </span>
          {shop.photoCount > 0 && (
            <span className="chip hidden sm:inline-flex">
              <Camera size={11} /> {shop.photoCount}
            </span>
          )}
        </div>
      </div>
    </Link>
  );
}
