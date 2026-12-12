/**
 * Public URL for an uploaded photo. Served through a route handler because
 * Next.js (standalone) only serves files that existed in /public at build time.
 */
export function photoUrl(filename: string): string {
  return `/api/photos/file/${encodeURIComponent(filename)}`;
}
