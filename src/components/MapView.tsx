"use client";

import "leaflet/dist/leaflet.css";
import { useEffect } from "react";
import { MapContainer, TileLayer, Marker, Popup, useMap } from "react-leaflet";
import L from "leaflet";
import Link from "next/link";
import { scoreColor, scoreEmoji } from "@/lib/scoring";

export interface MapShop {
  id: string;
  name: string;
  lat: number;
  lng: number;
  overall: number | null;
  city: string | null;
  firstPhoto: string | null;
}

function emojiIcon(score: number | null) {
  const color = scoreColor(score);
  return L.divIcon({
    className: "doener-marker",
    html: `<div style="
      background:${color};
      width:32px;height:32px;border-radius:50% 50% 50% 0;
      transform:rotate(-45deg);
      display:flex;align-items:center;justify-content:center;
      box-shadow:0 2px 6px rgba(0,0,0,.5);border:2px solid #f5ead6;">
      <span style="transform:rotate(45deg);font-size:15px;">${scoreEmoji(score)}</span>
    </div>`,
    iconSize: [32, 32],
    iconAnchor: [16, 32],
    popupAnchor: [0, -32],
  });
}

function FitBounds({ shops }: { shops: MapShop[] }) {
  const map = useMap();
  useEffect(() => {
    if (shops.length === 0) return;
    if (shops.length === 1) {
      map.setView([shops[0].lat, shops[0].lng], 15);
      return;
    }
    const bounds = L.latLngBounds(shops.map((s) => [s.lat, s.lng]));
    map.fitBounds(bounds, { padding: [40, 40] });
  }, [shops, map]);
  return null;
}

export default function MapView({
  shops,
  height = 500,
  interactive = true,
}: {
  shops: MapShop[];
  height?: number;
  interactive?: boolean;
}) {
  const center: [number, number] =
    shops.length > 0 ? [shops[0].lat, shops[0].lng] : [52.52, 13.405]; // Berlin fallback

  return (
    <MapContainer
      center={center}
      zoom={13}
      style={{ height, width: "100%" }}
      scrollWheelZoom={interactive}
      dragging={interactive}
      zoomControl={interactive}
    >
      <TileLayer
        attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
        url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
      />
      <FitBounds shops={shops} />
      {shops.map((s) => (
        <Marker key={s.id} position={[s.lat, s.lng]} icon={emojiIcon(s.overall)}>
          <Popup>
            <div style={{ minWidth: 160 }}>
              {s.firstPhoto && (
                <img
                  src={`/uploads/${s.firstPhoto}`}
                  alt={s.name}
                  style={{
                    width: "100%",
                    height: 90,
                    objectFit: "cover",
                    borderRadius: 6,
                    marginBottom: 6,
                  }}
                />
              )}
              <strong>{s.name}</strong>
              <div style={{ fontSize: 12, color: "#555" }}>{s.city}</div>
              <div style={{ margin: "4px 0" }}>
                {s.overall !== null ? `${s.overall.toFixed(1)} ⭐` : "Noch keine Bewertung"}
              </div>
              <Link href={`/shops/${s.id}`} style={{ color: "#b5471f", fontSize: 13 }}>
                Details →
              </Link>
            </div>
          </Popup>
        </Marker>
      ))}
    </MapContainer>
  );
}
