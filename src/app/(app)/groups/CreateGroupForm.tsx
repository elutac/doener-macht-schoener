"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Loader2, Plus } from "lucide-react";

export default function CreateGroupForm({ first }: { first: boolean }) {
  const router = useRouter();
  const [name, setName] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function create(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    const res = await fetch("/api/groups", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ name }),
    });
    setBusy(false);
    if (!res.ok) return setError((await res.json().catch(() => ({}))).error ?? "Fehler");
    setName("");
    router.refresh();
  }

  return (
    <form onSubmit={create} className="card space-y-3 p-5">
      <label className="block font-display text-lg font-bold" htmlFor="group-name">
        {first ? "Erste Gruppe erstellen" : "Neue Gruppe"}
      </label>
      <div className="flex gap-2">
        <input id="group-name" value={name} onChange={(e) => setName(e.target.value)} required maxLength={40}
          className="input" placeholder="z. B. Mittagspause" />
        <button type="submit" disabled={busy} className="btn-primary shrink-0">
          {busy ? <Loader2 size={16} className="animate-spin" /> : <Plus size={16} />} Erstellen
        </button>
      </div>
      {error && <p className="rounded-xl bg-red-500/10 px-3 py-2 text-sm text-red-300">{error}</p>}
    </form>
  );
}
