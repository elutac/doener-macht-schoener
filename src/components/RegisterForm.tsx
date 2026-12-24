"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Loader2 } from "lucide-react";

/** Sign-up through an invite link. `endpoint` redeems the token and logs the new user in. */
export default function RegisterForm({
  token,
  endpoint,
  redirectTo = "/",
  submitLabel = "Konto anlegen",
}: {
  token: string;
  endpoint: string;
  redirectTo?: string;
  submitLabel?: string;
}) {
  const router = useRouter();
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [repeat, setRepeat] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    if (password !== repeat) return setError("Die Passwörter stimmen nicht überein");
    setLoading(true);
    const res = await fetch(endpoint, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ token, name, email, password }),
    });
    if (!res.ok) {
      const data = await res.json().catch(() => ({}));
      setError(data.error ?? "Registrierung fehlgeschlagen");
      setLoading(false);
      return;
    }
    router.replace(redirectTo);
    router.refresh();
  }

  return (
    <form onSubmit={submit} className="card space-y-4 p-6">
      <div>
        <label className="label" htmlFor="name">Name</label>
        <input id="name" value={name} onChange={(e) => setName(e.target.value)} required autoFocus maxLength={40}
          autoComplete="nickname" className="input" placeholder="So sehen dich die anderen" />
      </div>
      <div>
        <label className="label" htmlFor="email">E-Mail</label>
        <input id="email" type="email" value={email} onChange={(e) => setEmail(e.target.value)} required
          autoComplete="username" className="input" placeholder="name@beispiel.de" />
      </div>
      <div>
        <label className="label" htmlFor="pw">Passwort</label>
        <input id="pw" type="password" value={password} onChange={(e) => setPassword(e.target.value)} required
          minLength={8} autoComplete="new-password" className="input" placeholder="mind. 8 Zeichen" />
      </div>
      <div>
        <label className="label" htmlFor="pw2">Passwort wiederholen</label>
        <input id="pw2" type="password" value={repeat} onChange={(e) => setRepeat(e.target.value)} required
          minLength={8} autoComplete="new-password" className="input" />
      </div>
      {error && <p className="rounded-xl bg-red-500/10 px-3 py-2 text-sm text-red-300">{error}</p>}
      <button type="submit" disabled={loading} className="btn-primary w-full py-2.5">
        {loading && <Loader2 size={16} className="animate-spin" />} {submitLabel}
      </button>
    </form>
  );
}
