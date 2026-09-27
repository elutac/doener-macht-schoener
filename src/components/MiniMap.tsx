"use client";

import dynamic from "next/dynamic";
import type { MapShop } from "@/components/MapView";

const MapView = dynamic(() => import("@/components/MapView"), {
  ssr: false,
  loading: () => (
    <div className="flex h-[220px] items-center justify-center bg-doener-card text-sm text-doener-cream/50">
      Karte lädt…
    </div>
  ),
});

export default function MiniMap({ shop }: { shop: MapShop }) {
  return <MapView shops={[shop]} height={220} interactive={false} />;
}
