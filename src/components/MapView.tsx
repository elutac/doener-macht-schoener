"use client";

import "maplibre-gl/dist/maplibre-gl.css";
import * as maplibregl from "maplibre-gl";
import { useEffect, useRef } from "react";
import { useRouter } from "next/navigation";
import { formatScore, scoreColor, scoreEmoji } from "@/lib/scoring";
import { photoUrl } from "@/lib/photos";
import { getMapStyle } from "@/lib/mapStyle";

export interface MapShop {
  id: string;
  name: string;
  lat: number;
  lng: number;
  overall: number | null;
  subtitle: string | null;
  firstPhoto: string | null;
  /** Custom pin look instead of score colour/emoji (e.g. discovery results). */
  pin?: { color: string; emoji: string; note: string };
  /** Popup link target; null = no link. Defaults to the shop page. */
  href?: string | null;
}

function pinKey(s: MapShop) {
  return s.pin ? `${s.pin.color}${s.pin.emoji}` : `score:${s.overall}`;
}

const GERMANY: [number, number] = [10.4515, 51.1657];

// Served from /public (copied there by scripts/copy-maplibre-worker.mjs).
maplibregl.setWorkerUrl("/maplibre-gl-worker.mjs");

const LOCALE = {
  "CooperativeGesturesHandler.WindowsHelpText": "Strg + Scrollen zum Zoomen",
  "CooperativeGesturesHandler.MacHelpText": "⌘ + Scrollen zum Zoomen",
  "CooperativeGesturesHandler.MobileHelpText": "Mit zwei Fingern bewegen",
  "GeolocateControl.FindMyLocation": "Mein Standort",
  "GeolocateControl.LocationNotAvailable": "Standort nicht verfügbar",
  "NavigationControl.ZoomIn": "Hineinzoomen",
  "NavigationControl.ZoomOut": "Herauszoomen",
};

/** Pin element; the outer node is positioned by MapLibre, the inner one is styled. */
function pinElement(score: number | null, kind: "shop" | "picker" = "shop") {
  const root = document.createElement("div");
  root.className = "dm-pin-root";
  const pin = document.createElement("div");
  pin.className = `dm-pin${kind === "picker" ? " dm-pin--picker" : ""}`;
  const label = document.createElement("span");
  pin.appendChild(label);
  root.appendChild(pin);
  setPin(root, score, kind);
  return root;
}

function setPin(
  root: HTMLElement,
  score: number | null,
  kind: "shop" | "picker" = "shop",
  custom?: MapShop["pin"]
) {
  const pin = root.firstElementChild as HTMLElement;
  pin.style.background = kind === "picker" ? "#f2a93b" : custom?.color ?? scoreColor(score);
  (pin.firstElementChild as HTMLElement).textContent =
    kind === "picker" ? "🥙" : custom?.emoji ?? scoreEmoji(score);
}

function popupNode(s: MapShop, go: (href: string) => void) {
  const href = s.href === undefined ? `/shops/${s.id}` : s.href;
  const el = document.createElement(href ? "a" : "div");
  el.className = "dm-popup";
  if (href) {
    (el as HTMLAnchorElement).href = href;
    el.addEventListener("click", (e) => {
      e.preventDefault();
      go(href);
    });
  }
  if (s.firstPhoto) {
    const img = document.createElement("img");
    img.src = photoUrl(s.firstPhoto);
    img.alt = "";
    el.appendChild(img);
  }
  const row = document.createElement("div");
  row.className = "dm-popup-row";
  const name = document.createElement("strong");
  name.textContent = s.name;
  const score = document.createElement("strong");
  score.textContent = s.pin ? s.pin.note : formatScore(s.overall);
  score.style.color = s.pin ? s.pin.color : scoreColor(s.overall);
  row.append(name, score);
  el.appendChild(row);
  if (s.subtitle) {
    const sub = document.createElement("div");
    sub.className = "dm-popup-sub";
    sub.textContent = s.subtitle;
    el.appendChild(sub);
  }
  if (href) {
    const more = document.createElement("div");
    more.className = "dm-popup-more";
    more.textContent = "Details →";
    el.appendChild(more);
  }
  return el;
}

export default function MapView({
  shops = [],
  height = 500,
  interactive = true,
  cooperative = true,
  highlightId,
  picker,
  fallbackCenter,
}: {
  shops?: MapShop[];
  height?: number | string;
  interactive?: boolean;
  /** Embedded maps: one finger scrolls the page, two fingers move the map. */
  cooperative?: boolean;
  highlightId?: string;
  /** Location picker mode: draggable pin, tap/click the map to move it. */
  picker?: { lat: number; lng: number; onChange: (lat: number, lng: number) => void };
  fallbackCenter?: [number, number]; // [lat, lng]
}) {
  const router = useRouter();
  const container = useRef<HTMLDivElement>(null);
  const mapRef = useRef<maplibregl.Map | null>(null);
  const markers = useRef(new Map<string, { marker: maplibregl.Marker; key: string; popup?: maplibregl.Popup }>());
  const pickerMarker = useRef<maplibregl.Marker | null>(null);
  const pickerCb = useRef(picker?.onChange);
  const lastPicked = useRef<string | null>(null);
  pickerCb.current = picker?.onChange;

  // Create the map once.
  useEffect(() => {
    if (!container.current) return;
    let disposed = false;
    const start: [number, number] = picker
      ? [picker.lng, picker.lat]
      : shops[0]
        ? [shops[0].lng, shops[0].lat]
        : fallbackCenter
          ? [fallbackCenter[1], fallbackCenter[0]]
          : GERMANY;

    getMapStyle().then((style) => {
      if (disposed || !container.current) return;
      const map = new maplibregl.Map({
        container: container.current,
        style,
        center: start,
        zoom: picker ? 16.5 : shops.length || fallbackCenter ? 13 : 5,
        interactive,
        cooperativeGestures: interactive && cooperative,
        attributionControl: { compact: true },
        dragRotate: false,
        pitchWithRotate: false,
        touchPitch: false,
        locale: LOCALE,
        fadeDuration: 150,
      });
      map.touchZoomRotate.disableRotation();
      if (interactive) {
        map.addControl(new maplibregl.NavigationControl({ showCompass: false }), "top-left");
        if (!picker) {
          map.addControl(
            new maplibregl.GeolocateControl({
              positionOptions: { enableHighAccuracy: true },
              fitBoundsOptions: { maxZoom: 15 },
            }),
            "top-right"
          );
        }
      }
      if (picker) {
        map.on("click", (e) => {
          pickerMarker.current?.setLngLat(e.lngLat);
          lastPicked.current = `${e.lngLat.lat},${e.lngLat.lng}`;
          pickerCb.current?.(e.lngLat.lat, e.lngLat.lng);
        });
      }
      // Start with the attribution collapsed to the (i) button.
      map.once("load", () =>
        container.current
          ?.querySelector(".maplibregl-ctrl-attrib")
          ?.classList.remove("maplibregl-compact-show")
      );
      mapRef.current = map;
      syncRef.current();
    });

    const ro = new ResizeObserver(() => mapRef.current?.resize());
    ro.observe(container.current);
    return () => {
      disposed = true;
      ro.disconnect();
      mapRef.current?.remove();
      mapRef.current = null;
      markers.current.clear();
      pickerMarker.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Keep markers, picker and viewport in sync with props.
  const pointsKey = picker ? "" : shops.map((s) => s.id).join("|");
  const fittedKey = useRef<string | null>(null);
  const syncRef = useRef<() => void>(() => {});
  syncRef.current = () => {
    const map = mapRef.current;
    if (!map) return;

    if (picker) {
      const key = `${picker.lat},${picker.lng}`;
      if (!pickerMarker.current) {
        pickerMarker.current = new maplibregl.Marker({ element: pinElement(null, "picker"), anchor: "bottom", draggable: true })
          .setLngLat([picker.lng, picker.lat])
          .addTo(map);
        pickerMarker.current.on("dragend", () => {
          const ll = pickerMarker.current!.getLngLat();
          lastPicked.current = `${ll.lat},${ll.lng}`;
          pickerCb.current?.(ll.lat, ll.lng);
        });
      } else if (lastPicked.current !== key) {
        // Changed from outside (address search / GPS) → move there.
        pickerMarker.current.setLngLat([picker.lng, picker.lat]);
        map.easeTo({ center: [picker.lng, picker.lat], zoom: Math.max(map.getZoom(), 16.5), duration: 600 });
      }
      lastPicked.current = key;
      return;
    }

    const seen = new Set<string>();
    for (const s of shops) {
      seen.add(s.id);
      const existing = markers.current.get(s.id);
      if (existing) {
        const key = pinKey(s);
        if (existing.key !== key) {
          setPin(existing.marker.getElement(), s.overall, "shop", s.pin);
          existing.popup?.setDOMContent(popupNode(s, (href) => router.push(href)));
          existing.key = key;
        }
        existing.marker.setLngLat([s.lng, s.lat]);
      } else {
        const el = pinElement(s.overall);
        setPin(el, s.overall, "shop", s.pin);
        const marker = new maplibregl.Marker({ element: el, anchor: "bottom" }).setLngLat([s.lng, s.lat]);
        let popup: maplibregl.Popup | undefined;
        if (interactive) {
          popup = new maplibregl.Popup({ offset: 36, closeButton: false, maxWidth: "240px" }).setDOMContent(
            popupNode(s, (href) => router.push(href))
          );
          marker.setPopup(popup);
        } else {
          el.style.cursor = "default";
        }
        marker.addTo(map);
        markers.current.set(s.id, { marker, key: pinKey(s), popup });
      }
      const el = markers.current.get(s.id)!.marker.getElement();
      const hl = s.id === highlightId;
      el.classList.toggle("is-highlight", hl);
      el.style.zIndex = hl ? "1000" : String(Math.round((s.overall ?? 0) * 100));
    }
    for (const [id, m] of markers.current) {
      if (!seen.has(id)) {
        m.marker.remove();
        markers.current.delete(id);
      }
    }

    // Re-fit only when the set of shops changes (not on hover highlight).
    if (fittedKey.current !== pointsKey && shops.length) {
      const first = fittedKey.current === null;
      fittedKey.current = pointsKey;
      if (shops.length === 1) {
        map.jumpTo({ center: [shops[0].lng, shops[0].lat], zoom: 15 });
      } else {
        const b = new maplibregl.LngLatBounds();
        shops.forEach((s) => b.extend([s.lng, s.lat]));
        map.fitBounds(b, { padding: { top: 64, bottom: 40, left: 60, right: 60 }, maxZoom: 15, duration: first ? 0 : 500 });
      }
    }
  };

  useEffect(() => {
    if (mapRef.current) syncRef.current();
  });

  return (
    <div
      ref={container}
      className="dm-map"
      style={{ height, width: "100%" }}
      aria-label="Karte"
      role="region"
    />
  );
}
