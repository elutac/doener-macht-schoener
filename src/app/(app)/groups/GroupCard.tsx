"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { Check, Copy, Link2, LogOut, Pencil, RefreshCw, Trash2, X } from "lucide-react";
import type { GroupInfo } from "@/lib/groups";

const fmt = (d: string) =>
  new Date(d).toLocaleDateString("de-DE", { day: "numeric", month: "long", timeZone: "Europe/Berlin" });

export default function GroupCard({ group, userId }: { group: GroupInfo; userId: string }) {
  const router = useRouter();
  const [origin, setOrigin] = useState("");
  const [name, setName] = useState<string | null>(null); // non-null while renaming
  const [copied, setCopied] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const isOwner = group.ownerId === userId;
  const base = `/api/groups/${group.id}`;

  // Behind the reverse proxy only the browser knows the public address.
  useEffect(() => setOrigin(window.location.origin), []);

  async function call(url: string, method: string, body?: unknown): Promise<boolean> {
    setBusy(true);
    setError(null);
    const res = await fetch(url, {
      method,
      ...(body ? { headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) } : {}),
    });
    setBusy(false);
    if (!res.ok) {
      setError((await res.json().catch(() => ({}))).error ?? "Fehler");
      return false;
    }
    router.refresh();
    return true;
  }

  async function rename(e: React.FormEvent) {
    e.preventDefault();
    if (await call(base, "PATCH", { name })) setName(null);
  }

  async function renewLink() {
    if (group.invite && !confirm("Neuen Link erstellen? Der bisherige funktioniert dann nicht mehr.")) return;
    setCopied(false);
    await call(`${base}/link`, "POST");
  }

  async function copy(url: string) {
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
    } catch {}
  }

  const url = group.invite && `${origin}/join/${group.invite.token}`;
  const leaveText =
    group.members.length === 1
      ? `„${group.name}“ verlassen? Du bist die letzte Person, die Gruppe wird dann gelöscht.`
      : `„${group.name}“ verlassen?`;

  return (
    <section className="card space-y-4 p-5">
      {name === null ? (
        <div className="flex items-center justify-between gap-3">
          <h2 className="min-w-0 break-words font-display text-lg font-bold">{group.name}</h2>
          {isOwner && (
            <button type="button" onClick={() => setName(group.name)} className="btn-ghost h-9 w-9 shrink-0 p-0" aria-label="Gruppe umbenennen" title="Umbenennen">
              <Pencil size={15} />
            </button>
          )}
        </div>
      ) : (
        <form onSubmit={rename} className="flex gap-2">
          <input value={name} onChange={(e) => setName(e.target.value)} required maxLength={40} autoFocus className="input" aria-label="Gruppenname" />
          <button type="submit" disabled={busy} className="btn-primary shrink-0" aria-label="Speichern"><Check size={16} /></button>
          <button type="button" onClick={() => setName(null)} className="btn-ghost shrink-0" aria-label="Abbrechen"><X size={16} /></button>
        </form>
      )}

      <ul className="divide-y divide-line">
        {group.members.map((m) => (
          <li key={m.id} className="flex min-h-11 items-center justify-between gap-3 text-sm">
            <span className="min-w-0 truncate">
              <Link href={`/users/${m.id}`} className="font-medium hover:text-gold">{m.name}</Link>
              {m.id === userId && <span className="text-ink/45"> (du)</span>}
              {m.id === group.ownerId && <span className="text-ink/45"> · verwaltet die Gruppe</span>}
            </span>
            {isOwner && m.id !== userId && (
              <button
                type="button"
                disabled={busy}
                onClick={() =>
                  confirm(`${m.name} aus „${group.name}“ entfernen? Der Einladungslink wird dabei ungültig.`) &&
                  call(`${base}/members/${m.id}`, "DELETE")
                }
                className="btn-ghost h-9 w-9 shrink-0 p-0"
                aria-label={`${m.name} entfernen`}
                title="Entfernen"
              >
                <X size={15} />
              </button>
            )}
          </li>
        ))}
      </ul>

      {url ? (
        <div className="space-y-2">
          <div className="label mb-0">Einladungslink</div>
          <div className="flex gap-2">
            <input readOnly value={url} className="input font-mono text-xs" onFocus={(e) => e.target.select()} aria-label="Einladungslink" />
            <button type="button" onClick={() => copy(url)} className="btn-primary shrink-0" aria-label="Link kopieren" title="Kopieren">
              {copied ? <Check size={16} /> : <Copy size={16} />}
            </button>
            <button type="button" onClick={renewLink} disabled={busy} className="btn shrink-0" aria-label="Neuen Link erstellen" title="Neuen Link erstellen">
              <RefreshCw size={16} />
            </button>
          </div>
          <p className="text-xs text-ink/45">
            Gültig bis {fmt(group.invite!.expiresAt)}, für beliebig viele Leute. Wer noch kein Konto hat, kann sich darüber registrieren.
          </p>
        </div>
      ) : (
        <button type="button" onClick={renewLink} disabled={busy} className="btn">
          <Link2 size={16} /> Einladungslink erstellen
        </button>
      )}

      {error && <p className="rounded-xl bg-red-500/10 px-3 py-2 text-sm text-red-300">{error}</p>}

      <div className="flex flex-wrap gap-2 border-t border-line pt-4">
        <button type="button" disabled={busy} onClick={() => confirm(leaveText) && call(`${base}/members/${userId}`, "DELETE")} className="btn-ghost">
          <LogOut size={15} /> Verlassen
        </button>
        {isOwner && (
          <button
            type="button"
            disabled={busy}
            onClick={() => confirm(`„${group.name}“ für alle löschen? Die Bewertungen bleiben erhalten.`) && call(base, "DELETE")}
            className="btn-ghost hover:text-red-300"
          >
            <Trash2 size={15} /> Löschen
          </button>
        )}
      </div>
    </section>
  );
}
