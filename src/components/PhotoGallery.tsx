"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { Check, ChevronLeft, ChevronRight, ImagePlus, Loader2, Pencil, Trash2, X } from "lucide-react";
import { photoUrl } from "@/lib/photos";

export interface GalleryPhoto {
  id: string;
  filename: string;
  caption: string | null;
  by: string | null;
  date: string;
  /** Whether the current user may edit the caption / delete this photo. */
  canEdit: boolean;
}

export default function PhotoGallery({
  shopId,
  photos,
  canUpload,
}: {
  shopId: string;
  photos: GalleryPhoto[];
  canUpload: boolean;
}) {
  const router = useRouter();
  const [open, setOpen] = useState<number | null>(null);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const touchX = useRef<number | null>(null);
  const [editing, setEditing] = useState(false);
  const [captionDraft, setCaptionDraft] = useState("");
  const [busy, setBusy] = useState(false);
  const [lightboxError, setLightboxError] = useState<string | null>(null);

  // Leave caption-edit mode whenever another photo is shown or the box closes.
  useEffect(() => {
    setEditing(false);
    setLightboxError(null);
  }, [open]);

  // Keep the index valid after a photo disappears (e.g. deleted).
  useEffect(() => {
    if (open !== null && open >= photos.length) setOpen(photos.length ? photos.length - 1 : null);
  }, [open, photos.length]);

  const step = useCallback(
    (d: number) => setOpen((i) => (i === null ? null : (i + d + photos.length) % photos.length)),
    [photos.length]
  );

  useEffect(() => {
    if (open === null || editing) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(null);
      if (e.key === "ArrowRight") step(1);
      if (e.key === "ArrowLeft") step(-1);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, step, editing]);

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
    if (!confirm("Foto löschen? Im Papierkorb (unter Konto) kannst du es wiederherstellen.")) return;
    setBusy(true);
    const res = await fetch(`/api/photos/${id}`, { method: "DELETE" });
    setBusy(false);
    if (!res.ok) {
      setLightboxError((await res.json().catch(() => ({}))).error ?? "Löschen fehlgeschlagen");
      return;
    }
    setOpen(null);
    router.refresh();
  }

  async function saveCaption(id: string) {
    setBusy(true);
    const res = await fetch(`/api/photos/${id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ caption: captionDraft }),
    });
    setBusy(false);
    if (!res.ok) {
      setLightboxError((await res.json().catch(() => ({}))).error ?? "Speichern fehlgeschlagen");
      return;
    }
    setEditing(false);
    router.refresh();
  }

  const current = open !== null ? photos[open] : null;

  return (
    <div className="card p-5">
      <div className="mb-3 flex items-center justify-between">
        <h3 className="font-display text-lg font-semibold">
          Fotos <span className="text-sm font-normal text-ink/40">{photos.length}</span>
        </h3>
        {canUpload && <label className="btn cursor-pointer py-1.5 text-xs">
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
              {current.canEdit && !editing && (
                <>
                  <button
                    onClick={() => {
                      setCaptionDraft(current.caption ?? "");
                      setEditing(true);
                    }}
                    className="btn"
                    aria-label="Bildunterschrift bearbeiten"
                    title="Bildunterschrift bearbeiten"
                  >
                    <Pencil size={16} />
                  </button>
                  <button
                    onClick={() => remove(current.id)}
                    disabled={busy}
                    className="btn-danger"
                    aria-label="Löschen"
                    title="Foto löschen"
                  >
                    {busy ? <Loader2 size={16} className="animate-spin" /> : <Trash2 size={16} />}
                  </button>
                </>
              )}
              <button onClick={() => setOpen(null)} className="btn" aria-label="Schließen">
                <X size={16} />
              </button>
            </div>
          </div>
          {(editing || current.caption || lightboxError) && (
            <div
              className="absolute bottom-[max(1rem,env(safe-area-inset-bottom))] left-4 right-4 mx-auto max-w-xl text-center"
              onClick={(e) => e.stopPropagation()}
            >
              {lightboxError && <p className="mb-2 text-sm text-red-300">{lightboxError}</p>}
              {editing ? (
                <form
                  className="flex gap-2"
                  onSubmit={(e) => {
                    e.preventDefault();
                    saveCaption(current.id);
                  }}
                >
                  <input
                    autoFocus
                    value={captionDraft}
                    maxLength={200}
                    onChange={(e) => setCaptionDraft(e.target.value)}
                    onKeyDown={(e) => e.key === "Escape" && setEditing(false)}
                    placeholder="Bildunterschrift…"
                    className="input"
                  />
                  <button type="submit" disabled={busy} className="btn-primary" aria-label="Speichern">
                    {busy ? <Loader2 size={16} className="animate-spin" /> : <Check size={16} />}
                  </button>
                  <button type="button" onClick={() => setEditing(false)} className="btn" aria-label="Abbrechen">
                    <X size={16} />
                  </button>
                </form>
              ) : (
                current.caption && <p className="text-sm text-ink/80">{current.caption}</p>
              )}
            </div>
          )}
          {photos.length > 1 && !editing && (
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
