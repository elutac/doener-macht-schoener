"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { Loader2, RotateCcw } from "lucide-react";
import type { TrashType } from "@/lib/trash";

export default function RestoreButton({ type, id }: { type: TrashType; id: string }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function restore() {
    setBusy(true);
    setError(null);
    const res = await fetch("/api/trash/restore", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ type, id }),
    }).catch(() => null);
    setBusy(false);
    if (!res?.ok) {
      setError((await res?.json().catch(() => null))?.error ?? "Wiederherstellen fehlgeschlagen");
      return;
    }
    router.refresh();
  }

  return (
    <div className="flex max-w-[50%] shrink-0 flex-col items-end gap-1">
      <button type="button" onClick={restore} disabled={busy} className="btn">
        {busy ? <Loader2 size={15} className="animate-spin" /> : <RotateCcw size={15} />} Wiederherstellen
      </button>
      {error && <p role="alert" className="text-right text-xs text-red-300">{error}</p>}
    </div>
  );
}
