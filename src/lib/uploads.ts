import { unlink } from "fs/promises";
import path from "path";

export const UPLOAD_DIR = path.join(process.cwd(), "public", "uploads");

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
