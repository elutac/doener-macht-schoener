"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { Loader2, Trash2 } from "lucide-react";

export default function ConfirmDeleteButton({
  url,
  confirmText,
  redirectTo,
  label,
  small,
}: {
  url: string;
  confirmText: string;
  redirectTo?: string;
  label?: string;
  small?: boolean;
}) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);

  async function del() {
    if (!confirm(confirmText)) return;
    setBusy(true);
    const res = await fetch(url, { method: "DELETE" });
    setBusy(false);
    if (!res.ok) {
      alert((await res.json().catch(() => ({}))).error ?? "Löschen fehlgeschlagen");
      return;
    }
    if (redirectTo) router.push(redirectTo);
    router.refresh();
  }

  return (
    <button onClick={del} disabled={busy} className={small ? "btn-danger px-2 py-1.5" : "btn-danger"}
      title={label ?? "Löschen"}
      aria-label={label ?? "Löschen"}
    >
      {busy ? <Loader2 size={small ? 14 : 16} className="animate-spin" /> : <Trash2 size={small ? 14 : 16} />}
      {label && <span className="hidden sm:inline">{label}</span>}
    </button>
  );
}
