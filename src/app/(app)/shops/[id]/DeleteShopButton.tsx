"use client";

import { useRouter } from "next/navigation";

export default function DeleteShopButton({ shopId }: { shopId: string }) {
  const router = useRouter();

  async function del() {
    if (!confirm("Diesen Laden und alle Bewertungen löschen?")) return;
    const res = await fetch(`/api/shops/${shopId}`, { method: "DELETE" });
    if (res.ok) {
      router.push("/");
      router.refresh();
    }
  }

  return (
    <button
      onClick={del}
      title="Laden löschen"
      className="rounded-lg border border-doener-border px-3 py-2 text-sm text-doener-cream/50 hover:border-red-500/50 hover:text-red-400"
    >
      🗑
    </button>
  );
}
