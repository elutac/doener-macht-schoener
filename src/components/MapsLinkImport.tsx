"use client";

import { useRef, useState } from "react";
import { Link2, Loader2 } from "lucide-react";
import { findMapsUrl } from "@/lib/googleMapsLink";
import type { ShopFromLink } from "@/lib/shopFromLink";

/** Paste a Google Maps link to prefill the shop form. */
export default function MapsLinkImport({ onImport }: { onImport: (place: ShopFromLink) => void }) {
  const [link, setLink] = useState("");
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState<{ text: string; error: boolean } | null>(null);
  const busy = useRef(false);

  async function load(text: string) {
    if (busy.current || !text.trim()) return;
    busy.current = true;
    setLoading(true);
    setMessage(null);
    try {
      const res = await fetch("/api/shops/from-link", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ link: text }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error);
      const place = data.place as ShopFromLink;
      onImport(place);
      setMessage({ text: summary(place), error: false });
    } catch (e) {
      const text = e instanceof Error && !(e instanceof TypeError) && !(e instanceof SyntaxError) ? e.message : "";
      setMessage({ text: text || "Der Link konnte nicht gelesen werden.", error: true });
    } finally {
      busy.current = false;
      setLoading(false);
    }
  }

  return (
    <div className="rounded-xl border border-gold/30 bg-gold/5 p-3.5">
      <label className="label" htmlFor="maps-link">Google-Maps-Link einfügen</label>
      <div className="flex gap-2">
        <div className="relative min-w-0 flex-1">
          <Link2 size={16} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-ink/35" />
          <input
            id="maps-link"
            value={link}
            onChange={(e) => setLink(e.target.value)}
            onPaste={(e) => {
              const text = e.clipboardData.getData("text");
              const url = findMapsUrl(text);
              if (!url) return;
              e.preventDefault();
              setLink(url.href);
              load(url.href);
            }}
            onKeyDown={(e) => {
              if (e.key === "Enter") {
                e.preventDefault();
                load(link);
              }
            }}
            placeholder="https://maps.app.goo.gl/…"
            inputMode="url"
            autoComplete="off"
            className="input pl-9"
          />
        </div>
        <button type="button" onClick={() => load(link)} disabled={loading || !link.trim()} className="btn">
          {loading && <Loader2 size={16} className="animate-spin" />}
          Ausfüllen
        </button>
      </div>
      <p role="status" className={`mt-2 text-xs ${message?.error ? "text-red-300" : "text-ink/50"}`}>
        {message?.text ?? "In Google Maps beim Laden auf „Teilen“ tippen und den Link hier einfügen."}
      </p>
    </div>
  );
}

function summary(p: ShopFromLink): string {
  if (p.lat === undefined) return "Die Position war nicht zu finden. Such bitte die Adresse oder setz den Pin.";
  if (p.approximate) return "Ausgefüllt, aber die Position ist nur ungefähr. Prüf bitte den Pin.";
  const missing = [!p.name && "Name", !p.cityName && "Stadt"].filter(Boolean);
  if (missing.length) return `Ausgefüllt. Es fehlt noch: ${missing.join(", ")}.`;
  return "Ausgefüllt. Kurz prüfen, dann speichern.";
}
