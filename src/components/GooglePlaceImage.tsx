"use client";

import { useEffect, useRef, useState } from "react";
import { ImageIcon, Loader2 } from "lucide-react";
import { createPlaceImage, loadGooglePlaces, type ImagePlace } from "@/lib/googlePlaceImage";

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
      () => active && el.replaceChildren(createPlaceImage({ name, address, lat, lng }, done)),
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

  return (
    <div className="card p-5">
      <div className="mb-3 flex items-center justify-between gap-3">
        <h3 className="font-display text-lg font-semibold">Bild von Google Maps</h3>
        {allowed && (
          <button onClick={() => choose(false)} className="text-xs text-ink/45 hover:text-gold">
            Nicht mehr laden
          </button>
        )}
      </div>
      {!allowed ? (
        <>
          <button onClick={() => choose(true)} className="btn w-full justify-center">
            <ImageIcon size={15} /> Bild laden
          </button>
          <p className="mt-2 text-xs text-ink/45">
            Das Bild kommt direkt von Google. Google sieht dabei deine IP-Adresse. Deine Wahl gilt auf diesem Gerät für alle Läden.{" "}
            <a href="https://policies.google.com/privacy?hl=de" target="_blank" rel="noreferrer" className="underline hover:text-gold">
              Datenschutz bei Google
            </a>
          </p>
        </>
      ) : (
        <>
          {state === "loading" && <Loader2 size={18} className="mx-auto my-6 animate-spin text-ink/40" aria-label="Lädt" />}
          {state === "none" && <p className="py-4 text-center text-sm text-ink/45">Google zeigt für diesen Laden gerade kein Bild.</p>}
          {/* Google's component brings its own attribution, which must stay visible. */}
          <div ref={host} className={state === "none" ? "hidden" : "overflow-hidden rounded-xl"} style={{ colorScheme: "dark" }} />
        </>
      )}
    </div>
  );
}
