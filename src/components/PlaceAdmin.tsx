"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Check, Loader2, Pencil, Plus, Trash2, X } from "lucide-react";
import Link from "next/link";

async function call(url: string, method: string, body?: unknown) {
  const res = await fetch(url, {
    method,
    headers: body ? { "Content-Type": "application/json" } : undefined,
    body: body ? JSON.stringify(body) : undefined,
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error ?? "Fehler");
  return data;
}

/** Inline rename + delete for a city or district. */
export function RenameDelete({
  kind,
  id,
  name,
  renameBase,
  afterDelete,
  deleteHint,
}: {
  kind: "cities" | "districts";
  id: string;
  name: string;
  /** Path prefix; the new slug is appended after a rename. */
  renameBase: string;
  afterDelete: string;
  deleteHint: string;
}) {
  const router = useRouter();
  const [editing, setEditing] = useState(false);
  const [value, setValue] = useState(name);
  const [busy, setBusy] = useState(false);

  async function rename() {
    setBusy(true);
    try {
      const data = await call(`/api/${kind}/${id}`, "PATCH", { name: value });
      setEditing(false);
      router.replace(`${renameBase}${(data.city ?? data.district).slug}`);
      router.refresh();
    } catch (e) {
      alert((e as Error).message);
    }
    setBusy(false);
  }

  async function del() {
    if (!confirm(deleteHint)) return;
    setBusy(true);
    try {
      await call(`/api/${kind}/${id}`, "DELETE");
      router.push(afterDelete);
      router.refresh();
    } catch (e) {
      alert((e as Error).message);
      setBusy(false);
    }
  }

  if (editing) {
    return (
      <div className="flex items-center gap-2">
        <input value={value} onChange={(e) => setValue(e.target.value)} className="input w-48 py-2" autoFocus
          onKeyDown={(e) => { if (e.key === "Enter") rename(); if (e.key === "Escape") setEditing(false); }} />
        <button onClick={rename} disabled={busy} className="btn" aria-label="Speichern">
          {busy ? <Loader2 size={15} className="animate-spin" /> : <Check size={15} />}
        </button>
        <button onClick={() => setEditing(false)} className="btn-ghost" aria-label="Abbrechen"><X size={15} /></button>
      </div>
    );
  }
  return (
    <>
      <button onClick={() => setEditing(true)} className="btn" title="Umbenennen"><Pencil size={15} /></button>
      <button onClick={del} disabled={busy} className="btn-danger" title="Löschen"><Trash2 size={15} /></button>
    </>
  );
}

/** Add a district to a city. */
export function AddDistrict({ cityId, citySlug }: { cityId: string; citySlug: string }) {
  const router = useRouter();
  const [name, setName] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      await call(`/api/cities/${cityId}/districts`, "POST", { name });
      setName("");
      router.refresh();
    } catch (err) {
      setError((err as Error).message);
    }
    setBusy(false);
  }

  return (
    <form onSubmit={submit} className="flex flex-col gap-1">
      <div className="flex gap-2">
        <input value={name} onChange={(e) => setName(e.target.value)} placeholder="Stadtteil hinzufügen…" className="input py-2" aria-label="Stadtteil" />
        <button type="submit" disabled={busy || !name.trim()} className="btn" aria-label="Hinzufügen">
          {busy ? <Loader2 size={15} className="animate-spin" /> : <Plus size={15} />}
        </button>
      </div>
      {error && <p className="text-xs text-red-300">{error}</p>}
      <p className="text-[11px] text-ink/35">
        Tipp: Stadtteile werden beim <Link href={`/shops/new?city=${citySlug}`} className="text-gold/70 hover:text-gold">Anlegen eines Ladens</Link> automatisch erkannt.
      </p>
    </form>
  );
}
