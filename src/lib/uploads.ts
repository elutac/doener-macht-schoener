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
