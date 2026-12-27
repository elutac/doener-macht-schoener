"use client";

import { useEffect, useRef, useState } from "react";
import { ImageIcon, Loader2 } from "lucide-react";
import { loadGooglePlaces, showPlaceImage, type ImagePlace } from "@/lib/googlePlaceImage";

const STORAGE_KEY = "google-bilder";

/**
 * Loading the picture tells Google the visitor's IP address, so nothing is
 * requested before they ask for it. The choice is remembered on the device.
 */
export default function GooglePlaceImage({ apiKey, name, address, lat, lng }: ImagePlace & { apiKey: string }) {
  const [allowed, setAllowed] = useState(false);
  const [state, setState] = useState<"loading" | "shown" | "none">("loading");
  const host = useRef<HTMLDivElement>(null);

  useEffect(() => {
    try { setAllowed(localStorage.getItem(STORAGE_KEY) === "1"); } catch { /* ignore */ }
  }, []);

  useEffect(() => {
    const el = host.current;
    if (!allowed || !el) return;
    let active = true;
    setState("loading");
    const done = (found: boolean) => active && setState(found ? "shown" : "none");
    loadGooglePlaces(apiKey).then(
      () => active && showPlaceImage(el, { name, address, lat, lng }, done),
      () => done(false)
    );
    return () => {
      active = false;
      el.replaceChildren();
    };
  }, [allowed, apiKey, name, address, lat, lng]);

  function choose(on: boolean) {
    setAllowed(on);
    try {
      if (on) localStorage.setItem(STORAGE_KEY, "1");
      else localStorage.removeItem(STORAGE_KEY);
    } catch { /* ignore */ }
  }

  if (!allowed) {
    return (
      <div>
        <button
          onClick={() => choose(true)}
          className="flex aspect-[3/2] w-full flex-col items-center justify-center gap-3 rounded-xl border border-line bg-[radial-gradient(circle_at_30%_20%,#2a241b,#1a1713)] text-sm font-medium text-ink/70 transition hover:border-gold/50 hover:text-gold"
        >
          <span className="text-5xl" aria-hidden>🥙</span>
          <span className="flex items-center gap-2">
            <ImageIcon size={15} /> Bild laden
          </span>
        </button>
        <p className="mt-2 text-[11px] leading-snug text-ink/40">
          Kommt direkt von Google, Google sieht dabei deine IP-Adresse. Gilt auf diesem Gerät für alle Läden.{" "}
          <a href="https://policies.google.com/privacy?hl=de" target="_blank" rel="noreferrer" className="underline hover:text-gold">
            Datenschutz
          </a>
        </p>
      </div>
    );
  }

  return (
    <div>
      {state === "loading" && (
        <div className="flex aspect-[3/2] w-full items-center justify-center rounded-xl bg-raised">
          <Loader2 size={20} className="animate-spin text-ink/40" aria-label="Lädt" />
        </div>
      )}
      {state === "none" && (
        <p className="rounded-xl border border-dashed border-line px-3 py-6 text-center text-xs text-ink/45">
          Google zeigt für diesen Laden gerade kein Bild.
        </p>
      )}
      {/* Google's component brings its own attribution, which must stay visible. */}
      <div ref={host} className={state === "shown" ? "overflow-hidden rounded-xl border border-line" : "h-0 overflow-hidden"} />
      <button onClick={() => choose(false)} className="mt-1.5 text-[11px] text-ink/35 hover:text-gold">
        Google-Bilder nicht mehr laden
      </button>
    </div>
  );
}
