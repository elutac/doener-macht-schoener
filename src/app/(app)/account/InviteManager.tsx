"use client";

import { useCallback, useEffect, useState } from "react";
import { Check, Copy, Link2, Loader2, Trash2, UserPlus } from "lucide-react";

interface OpenInvite {
  id: string;
  createdAt: string;
  expiresAt: string;
  createdBy: { name: string };
}

const fmt = (d: string) =>
  new Date(d).toLocaleDateString("de-DE", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });

export default function InviteManager() {
  const [invites, setInvites] = useState<OpenInvite[]>([]);
  const [fresh, setFresh] = useState<{ url: string; expiresAt: string } | null>(null);
  const [copied, setCopied] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    const res = await fetch("/api/invites");
    if (res.ok) setInvites((await res.json()).invites);
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  async function create() {
    setBusy(true);
    setError(null);
    setCopied(false);
    const res = await fetch("/api/invites", { method: "POST" });
    const data = await res.json().catch(() => ({}));
    setBusy(false);
    if (!res.ok) return setError(data.error ?? "Fehler");
    setFresh({ url: window.location.origin + data.invite.path, expiresAt: data.invite.expiresAt });
    load();
  }

  async function revoke(id: string) {
    await fetch(`/api/invites/${id}`, { method: "DELETE" });
    load();
  }

  async function copy(url: string) {
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
    } catch {}
  }

  return (
    <section className="card space-y-4 p-5">
      <div>
        <h2 className="flex items-center gap-2 font-display text-lg font-bold">
          <UserPlus size={18} className="text-gold" /> Jemanden einladen
        </h2>
        <p className="mt-1 text-sm text-ink/55">
          Ein Einladungslink funktioniert genau einmal und läuft nach 7 Tagen ab. Wer ihn öffnet, legt
          Name, E-Mail und Passwort selbst fest.
        </p>
      </div>

      {fresh && (
        <div className="space-y-2 rounded-xl border border-gold/30 bg-gold-soft p-3">
          <p className="text-xs text-ink/60">
            Jetzt kopieren und verschicken. Der Link wird nur dieses eine Mal angezeigt.
          </p>
          <div className="flex gap-2">
            <input readOnly value={fresh.url} className="input font-mono text-xs" onFocus={(e) => e.target.select()} aria-label="Einladungslink" />
            <button type="button" onClick={() => copy(fresh.url)} className="btn shrink-0" aria-label="Link kopieren">
              {copied ? <Check size={16} /> : <Copy size={16} />}
            </button>
          </div>
        </div>
      )}

      {error && <p className="rounded-xl bg-red-500/10 px-3 py-2 text-sm text-red-300">{error}</p>}

      <button type="button" onClick={create} disabled={busy} className="btn-primary">
        {busy ? <Loader2 size={16} className="animate-spin" /> : <Link2 size={16} />} Einladungslink erstellen
      </button>

      {invites.length > 0 && (
        <div className="border-t border-line pt-4">
          <h3 className="mb-2 text-sm font-semibold text-ink/70">Offene Einladungen</h3>
          <ul className="space-y-2">
            {invites.map((i) => (
              <li key={i.id} className="flex items-center justify-between gap-3 text-sm">
                <span className="text-ink/60">
                  von {i.createdBy.name} · gültig bis {fmt(i.expiresAt)}
                </span>
                <button type="button" onClick={() => revoke(i.id)} className="btn-ghost h-8 w-8 p-0" aria-label="Einladung widerrufen" title="Widerrufen">
                  <Trash2 size={15} />
                </button>
              </li>
            ))}
          </ul>
        </div>
      )}
    </section>
  );
}
