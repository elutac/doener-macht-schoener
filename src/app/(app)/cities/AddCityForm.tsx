"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Loader2, Plus } from "lucide-react";
import { slugify } from "@/lib/slug";

export default function AddCityForm() {
  const router = useRouter();
  const [name, setName] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!name.trim()) return;
    setBusy(true);
    setError(null);
    // Look up the city centre so its map works before the first shop exists.
    let lat: number | undefined;
    let lng: number | undefined;
    try {
      const r = await fetch(`/api/geocode?q=${encodeURIComponent(name)}`);
      const first = (await r.json()).results?.[0];
      if (first) ({ lat, lng } = first);
    } catch {}
    const res = await fetch("/api/cities", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ name, lat, lng }),
    });
    const data = await res.json().catch(() => ({}));
    setBusy(false);
    if (res.status === 409 && data.city) return router.push(`/cities/${data.city.slug}`);
    if (!res.ok) return setError(data.error ?? "Fehler");
    router.push(`/cities/${data.city.slug ?? slugify(name)}`);
    router.refresh();
  }

  return (
    <form onSubmit={submit} className="card flex flex-col gap-3 p-4 sm:flex-row sm:items-center">
      <div className="flex-1">
        <input
          value={name}
          onChange={(e) => setName(e.target.value)}
          placeholder="Neue Stadt, z. B. Hamburg"
          className="input"
          aria-label="Stadtname"
        />
        {error && <p className="mt-1 text-xs text-red-300">{error}</p>}
      </div>
      <button type="submit" disabled={busy || !name.trim()} className="btn-primary">
        {busy ? <Loader2 size={16} className="animate-spin" /> : <Plus size={16} />} Stadt hinzufügen
      </button>
    </form>
  );
}
