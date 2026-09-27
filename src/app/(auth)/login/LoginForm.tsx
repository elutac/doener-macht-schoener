"use client";

import { useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";

export default function LoginForm() {
  const router = useRouter();
  const params = useSearchParams();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setLoading(true);
    const res = await fetch("/api/auth/login", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email, password }),
    });
    setLoading(false);
    if (!res.ok) {
      const data = await res.json().catch(() => ({}));
      setError(data.error ?? "Anmeldung fehlgeschlagen");
      return;
    }
    router.push(params.get("from") ?? "/");
    router.refresh();
  }

  return (
    <form
      onSubmit={submit}
      className="space-y-4 rounded-xl border border-doener-border bg-doener-card p-6"
    >
      <div>
        <label className="mb-1 block text-sm text-doener-cream/70">E-Mail</label>
        <input
          type="email"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          required
          autoFocus
          className="w-full rounded-md border border-doener-border bg-doener-bg px-3 py-2 text-doener-cream outline-none focus:border-doener-gold"
          placeholder="elias@doener.local"
        />
      </div>
      <div>
        <label className="mb-1 block text-sm text-doener-cream/70">Passwort</label>
        <input
          type="password"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          required
          className="w-full rounded-md border border-doener-border bg-doener-bg px-3 py-2 text-doener-cream outline-none focus:border-doener-gold"
          placeholder="••••••••"
        />
      </div>
      {error && <p className="text-sm text-red-400">{error}</p>}
      <button
        type="submit"
        disabled={loading}
        className="w-full rounded-md bg-doener-gold py-2 font-semibold text-doener-bg transition-opacity hover:opacity-90 disabled:opacity-50"
      >
        {loading ? "Anmelden…" : "Anmelden"}
      </button>
    </form>
  );
}
