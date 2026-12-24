"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Check, Loader2, MapPinned, Pencil, Plus, Trash2, X } from "lucide-react";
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

/** Inline rename + delete (admins only) for a city or district. */
export function RenameDelete({
  kind,
  id,
  name,
  renameBase,
  afterDelete,
  deleteHint,
  canDelete,
}: {
  kind: "cities" | "districts";
  id: string;
  name: string;
  /** Path prefix; the new slug is appended after a rename. */
  renameBase: string;
  afterDelete: string;
  deleteHint: string;
  canDelete: boolean;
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
      {canDelete && (
        <button onClick={del} disabled={busy} className="btn-danger" title="Löschen"><Trash2 size={15} /></button>
      )}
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

/** Looks up the Stadtbezirk of every listed district via OpenStreetMap, one at a time (Nominatim allows 1 req/s). */
export function DetectBoroughs({ districts }: { districts: { id: string; name: string }[] }) {
  const router = useRouter();
  const [done, setDone] = useState<number | null>(null);
  const [found, setFound] = useState(0);
  // The list shrinks after the refresh at the end, so the run keeps its own total.
  const [total, setTotal] = useState(0);

  async function run() {
    const list = districts;
    setTotal(list.length);
    setDone(0);
    setFound(0);
    for (let i = 0; i < list.length; i++) {
      const data = await call(`/api/districts/${list[i].id}/borough`, "POST", { detect: true }).catch(() => null);
      if (data?.borough) setFound((n) => n + 1);
      setDone(i + 1);
    }
    router.refresh();
  }

  if (done === null && !districts.length) return null;
  const running = done !== null && done < total;
  return (
    <div className="flex flex-wrap items-center gap-2 text-xs text-ink/50">
      {(running || districts.length > 0) && (
        <button onClick={run} disabled={running} className="btn py-1.5 text-xs">
          {running ? <Loader2 size={13} className="animate-spin" /> : <MapPinned size={13} />} Stadtbezirke ermitteln
        </button>
      )}
      {done === null ? (
        <span>{districts.length} Stadtteile ohne Stadtbezirk</span>
      ) : running ? (
        <span>{done}/{total} geprüft · {found} zugeordnet</span>
      ) : (
        <span>
          Fertig: {found} von {total} zugeordnet
          {total - found > 0 && ` · ${total - found} ohne Stadtbezirk (auf der Stadtteil-Seite von Hand setzen)`}
        </span>
      )}
    </div>
  );
}

/** Shows and edits the Stadtbezirk a district belongs to. */
export function BoroughField({ districtId, borough }: { districtId: string; borough: string | null }) {
  const router = useRouter();
  const [editing, setEditing] = useState(false);
  const [value, setValue] = useState(borough ?? "");
  const [busy, setBusy] = useState(false);

  async function save() {
    setBusy(true);
    try {
      await call(`/api/districts/${districtId}/borough`, "POST", { name: value });
      setEditing(false);
      router.refresh();
    } catch (e) {
      alert((e as Error).message);
    }
    setBusy(false);
  }

  if (editing) {
    return (
      <div className="flex items-center gap-2">
        <input value={value} onChange={(e) => setValue(e.target.value)} placeholder="Stadtbezirk (leer = keiner)" className="input w-56 py-1.5 text-sm" autoFocus
          onKeyDown={(e) => { if (e.key === "Enter") save(); if (e.key === "Escape") setEditing(false); }} />
        <button onClick={save} disabled={busy} className="btn py-1.5" aria-label="Speichern">
          {busy ? <Loader2 size={14} className="animate-spin" /> : <Check size={14} />}
        </button>
        <button onClick={() => setEditing(false)} className="btn-ghost py-1.5" aria-label="Abbrechen"><X size={14} /></button>
      </div>
    );
  }
  return (
    <button onClick={() => setEditing(true)} className="chip hover:text-gold" title="Stadtbezirk ändern">
      Stadtbezirk: {borough ?? "–"} <Pencil size={11} />
    </button>
  );
}
