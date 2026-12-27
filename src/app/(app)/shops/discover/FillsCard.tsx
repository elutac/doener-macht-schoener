"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Loader2, Undo2 } from "lucide-react";

/** Shows what was added to existing shops from Overture Maps, with a way back. */
export default function FillsCard({ addresses, phones }: { addresses: number; phones: number }) {
  const router = useRouter();
  const [asking, setAsking] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(false);
  if (addresses + phones === 0) return null;

  async function undo() {
    setBusy(true);
    setError(false);
    const res = await fetch("/api/discover/fills", { method: "DELETE" }).catch(() => null);
    setBusy(false);
    setAsking(false);
    if (res?.ok) router.refresh();
    else setError(true);
  }

  return (
    <div className="card mt-4 flex flex-wrap items-center justify-between gap-3 p-4 text-sm">
      <p className="text-ink/60">
        Automatisch aus Overture Maps ergänzt: {addresses} {addresses === 1 ? "Hausnummer" : "Hausnummern"} und {phones}{" "}
        {phones === 1 ? "Telefonnummer" : "Telefonnummern"}.
        {error && <span className="text-red-300"> Zurücknehmen hat nicht geklappt.</span>}
      </p>
      {asking ? (
        <div className="flex gap-2">
          <button onClick={undo} disabled={busy} className="btn-primary">
            {busy && <Loader2 size={16} className="animate-spin" />} Ja, alle zurücknehmen
          </button>
          <button onClick={() => setAsking(false)} disabled={busy} className="btn-ghost">Abbrechen</button>
        </div>
      ) : (
        <button onClick={() => setAsking(true)} className="btn-ghost">
          <Undo2 size={16} /> Zurücknehmen
        </button>
      )}
    </div>
  );
}
