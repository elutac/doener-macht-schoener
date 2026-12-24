/** Shared by middleware (edge) and route handlers, so no Node-only imports here. */

/** Value shipped in .env.example. It is public and must not be used in production. */
export const PLACEHOLDER_SECRET = "change-me-please-openssl-rand-base64-32";

export function authSecret(): Uint8Array {
  const s = process.env.AUTH_SECRET;
  if (!s) throw new Error("AUTH_SECRET is not set");
  return new TextEncoder().encode(s);
}
