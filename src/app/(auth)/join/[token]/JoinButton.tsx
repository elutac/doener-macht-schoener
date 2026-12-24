"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Loader2 } from "lucide-react";

export default function JoinButton({ token, userName }: { token: string; userName: string }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function join() {
    setBusy(true);
    setError(null);
    const res = await fetch("/api/groups/join", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ token }),
    });
    if (!res.ok) {
      setError((await res.json().catch(() => ({}))).error ?? "Beitreten fehlgeschlagen");
      setBusy(false);
      return;
    }
    router.replace("/groups");
    router.refresh();
  }

  return (
    <div className="card space-y-4 p-6 text-center">
      <p className="text-sm text-ink/60">Du bist als {userName} angemeldet.</p>
      {error && <p className="rounded-xl bg-red-500/10 px-3 py-2 text-sm text-red-300">{error}</p>}
      <button type="button" onClick={join} disabled={busy} className="btn-primary w-full py-2.5">
        {busy && <Loader2 size={16} className="animate-spin" />} Gruppe beitreten
      </button>
    </div>
  );
}
