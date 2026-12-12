"use client";

import { useState } from "react";
import { KeyRound, Loader2 } from "lucide-react";

export default function PasswordForm() {
  const [current, setCurrent] = useState("");
  const [next, setNext] = useState("");
  const [repeat, setRepeat] = useState("");
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setMsg(null);
    if (next !== repeat) return setMsg({ ok: false, text: "Die neuen Passwörter stimmen nicht überein" });
    setBusy(true);
    const res = await fetch("/api/auth/password", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ currentPassword: current, newPassword: next }),
    });
    const data = await res.json().catch(() => ({}));
    setBusy(false);
    if (!res.ok) return setMsg({ ok: false, text: data.error ?? "Fehler" });
    setCurrent("");
    setNext("");
    setRepeat("");
    setMsg({ ok: true, text: "Passwort geändert" });
  }

  return (
    <form onSubmit={submit} className="card space-y-4 p-5">
      <h2 className="flex items-center gap-2 font-display text-lg font-bold">
        <KeyRound size={18} className="text-gold" /> Passwort ändern
      </h2>
      <div>
        <label className="label" htmlFor="pw-current">Aktuelles Passwort</label>
        <input id="pw-current" type="password" value={current} onChange={(e) => setCurrent(e.target.value)}
          required autoComplete="current-password" className="input" />
      </div>
      <div>
        <label className="label" htmlFor="pw-new">Neues Passwort</label>
        <input id="pw-new" type="password" value={next} onChange={(e) => setNext(e.target.value)}
          required minLength={8} autoComplete="new-password" className="input" placeholder="mind. 8 Zeichen" />
      </div>
      <div>
        <label className="label" htmlFor="pw-repeat">Neues Passwort wiederholen</label>
        <input id="pw-repeat" type="password" value={repeat} onChange={(e) => setRepeat(e.target.value)}
          required minLength={8} autoComplete="new-password" className="input" />
      </div>
      {msg && (
        <p className={`rounded-xl px-3 py-2 text-sm ${msg.ok ? "bg-emerald-500/10 text-emerald-300" : "bg-red-500/10 text-red-300"}`}>
          {msg.text}
        </p>
      )}
      <button type="submit" disabled={busy} className="btn-primary">
        {busy && <Loader2 size={16} className="animate-spin" />} Speichern
      </button>
    </form>
  );
}
