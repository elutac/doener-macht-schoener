"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { ChevronLeft, ChevronRight, ImagePlus, Loader2, Trash2, X } from "lucide-react";
import { photoUrl } from "@/lib/photos";

export interface GalleryPhoto {
  id: string;
  filename: string;
  caption: string | null;
  by: string | null;
  date: string;
}

export default function PhotoGallery({
  shopId,
  photos,
  canEdit,
}: {
  shopId: string;
  photos: GalleryPhoto[];
  canEdit: boolean;
}) {
  const router = useRouter();
  const [open, setOpen] = useState<number | null>(null);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const touchX = useRef<number | null>(null);

  const step = useCallback(
    (d: number) => setOpen((i) => (i === null ? null : (i + d + photos.length) % photos.length)),
    [photos.length]
  );

  useEffect(() => {
    if (open === null) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(null);
      if (e.key === "ArrowRight") step(1);
      if (e.key === "ArrowLeft") step(-1);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, step]);

  async function upload(list: FileList | null) {
    if (!list?.length) return;
    setUploading(true);
    setError(null);
    const fd = new FormData();
    Array.from(list).forEach((f) => fd.append("file", f));
    fd.append("shopId", shopId);
    const res = await fetch("/api/photos", { method: "POST", body: fd });
    if (!res.ok) setError((await res.json().catch(() => ({}))).error ?? "Upload fehlgeschlagen");
    setUploading(false);
    router.refresh();
  }

  async function remove(id: string) {
    if (!confirm("Foto löschen?")) return;
    await fetch(`/api/photos/${id}`, { method: "DELETE" });
    setOpen(null);
    router.refresh();
  }

  const current = open !== null ? photos[open] : null;

  return (
    <div className="card p-5">
      <div className="mb-3 flex items-center justify-between">
        <h3 className="font-display text-lg font-semibold">
          Fotos <span className="text-sm font-normal text-ink/40">{photos.length}</span>
        </h3>
        {canEdit && <label className="btn cursor-pointer py-1.5 text-xs">
          {uploading ? <Loader2 size={14} className="animate-spin" /> : <ImagePlus size={14} />}
          Hochladen
          <input type="file" accept="image/*" multiple className="hidden" onChange={(e) => upload(e.target.files)} />
        </label>}
      </div>
      {error && <p className="mb-2 text-sm text-red-300">{error}</p>}
      {photos.length === 0 ? (
        <p className="rounded-xl border border-dashed border-line py-8 text-center text-sm text-ink/40">
          Noch keine Fotos 📷
        </p>
      ) : (
        <div className="grid grid-cols-3 gap-2">
          {photos.map((p, i) => (
            <button
              key={p.id}
              onClick={() => setOpen(i)}
              className={`group relative overflow-hidden rounded-xl ${i === 0 && photos.length > 3 ? "col-span-2 row-span-2" : ""}`}
            >
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={photoUrl(p.filename)}
                alt={p.caption ?? ""}
                loading="lazy"
                className="aspect-square h-full w-full object-cover transition duration-300 group-hover:scale-105"
              />
            </button>
          ))}
        </div>
      )}

      {current && (
        <div
          className="fixed inset-0 z-[2000] flex items-center justify-center bg-black/90 p-4 backdrop-blur"
          onClick={() => setOpen(null)}
          onTouchStart={(e) => (touchX.current = e.touches[0].clientX)}
          onTouchEnd={(e) => {
            if (touchX.current === null) return;
            const dx = e.changedTouches[0].clientX - touchX.current;
            touchX.current = null;
            if (Math.abs(dx) > 50) step(dx < 0 ? 1 : -1);
          }}
        >
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={photoUrl(current.filename)}
            alt={current.caption ?? ""}
            className="max-h-[85vh] max-w-full rounded-2xl object-contain"
            onClick={(e) => e.stopPropagation()}
          />
          <div className="absolute left-4 right-4 top-[max(1rem,env(safe-area-inset-top))] flex items-center justify-between text-sm text-ink/70">
            <span>
              {open! + 1} / {photos.length}
              {current.by && ` · ${current.by}`} · {new Date(current.date).toLocaleDateString("de-DE")}
            </span>
            <div className="flex gap-2" onClick={(e) => e.stopPropagation()}>
              {canEdit && (
                <button onClick={() => remove(current.id)} className="btn-danger" aria-label="Löschen">
                  <Trash2 size={16} />
                </button>
              )}
              <button onClick={() => setOpen(null)} className="btn" aria-label="Schließen">
                <X size={16} />
              </button>
            </div>
          </div>
          {photos.length > 1 && (
            <>
              <button
                onClick={(e) => { e.stopPropagation(); step(-1); }}
                className="absolute left-3 top-1/2 hidden -translate-y-1/2 rounded-full bg-night/70 p-2 sm:block"
                aria-label="Zurück"
              >
                <ChevronLeft />
              </button>
              <button
                onClick={(e) => { e.stopPropagation(); step(1); }}
                className="absolute right-3 top-1/2 hidden -translate-y-1/2 rounded-full bg-night/70 p-2 sm:block"
                aria-label="Weiter"
              >
                <ChevronRight />
              </button>
            </>
          )}
        </div>
      )}
    </div>
  );
}
