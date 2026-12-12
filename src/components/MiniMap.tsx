"use client";

import dynamic from "next/dynamic";
import type { MapShop } from "@/components/MapView";

const MapView = dynamic(() => import("@/components/MapView"), {
  ssr: false,
  loading: () => <div className="h-full min-h-[200px] animate-pulse bg-raised" />,
});

export default function MiniMap({
  shops,
  highlightId,
  height = 220,
  interactive = false,
}: {
  shops: MapShop[];
  highlightId?: string;
  height?: number;
  interactive?: boolean;
}) {
  return (
    <MapView shops={shops} highlightId={highlightId} height={height} interactive={interactive} />
  );
}
