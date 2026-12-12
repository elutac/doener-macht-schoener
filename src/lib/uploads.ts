import { unlink } from "fs/promises";
import path from "path";

/**
 * Photos live on the data volume, never under /public: Next.js production only
 * serves files that existed in /public at build time, and anything placed there
 * would bypass the photo route (and its access checks) entirely.
 *
 * Docker sets UPLOAD_DIR=/data/uploads (same volume as the SQLite DB).
 * Local dev falls back to ./uploads (gitignored).
 */
export const UPLOAD_DIR = process.env.UPLOAD_DIR || path.join(process.cwd(), "uploads");

/** Only plain generated filenames are ever served (no path traversal). */
export function isSafeFilename(name: string): boolean {
  return /^[a-zA-Z0-9-]+\.(jpe?g|png|webp|gif|heic|avif)$/.test(name);
}

export const MIME: Record<string, string> = {
  jpg: "image/jpeg",
  jpeg: "image/jpeg",
  png: "image/png",
  webp: "image/webp",
  gif: "image/gif",
  heic: "image/heic",
  avif: "image/avif",
};

/**
 * Detect the image type from the file's magic bytes. The browser-declared MIME
 * type is attacker-controlled, so the stored extension (and thus the served
 * Content-Type) is derived from the actual content instead.
 * Returns the extension to store, or null if the bytes aren't a supported image.
 */
export function sniffImageExt(buf: Uint8Array): string | null {
  const ascii = (start: number, end: number) =>
    String.fromCharCode(...buf.subarray(start, end));

  if (buf.length >= 3 && buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) return "jpg";
  if (
    buf.length >= 8 &&
    buf[0] === 0x89 && ascii(1, 4) === "PNG" &&
    buf[4] === 0x0d && buf[5] === 0x0a && buf[6] === 0x1a && buf[7] === 0x0a
  ) return "png";
  if (buf.length >= 6 && (ascii(0, 6) === "GIF87a" || ascii(0, 6) === "GIF89a")) return "gif";
  if (buf.length >= 12 && ascii(0, 4) === "RIFF" && ascii(8, 12) === "WEBP") return "webp";
  // ISO-BMFF: [size]["ftyp"][major brand]
  if (buf.length >= 12 && ascii(4, 8) === "ftyp") {
    const brand = ascii(8, 12);
    if (brand === "avif" || brand === "avis") return "avif";
    if (["heic", "heix", "heim", "heis", "hevc", "hevx", "mif1", "msf1"].includes(brand)) return "heic";
  }
  return null;
}

/**
 * Best-effort removal of uploaded image files. Call after the DB rows are
 * gone; a missing file is not an error.
 */
export async function removeUploads(filenames: string[]): Promise<void> {
  await Promise.all(
    filenames
      .filter(isSafeFilename)
      .map((f) => unlink(path.join(UPLOAD_DIR, f)).catch(() => {}))
  );
}
