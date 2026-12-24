/** Shared by middleware (edge) and route handlers, so no Node-only imports here. */

/** Value shipped in .env.example. It is public, so anyone could sign sessions with it. */
const PLACEHOLDER = "change-me-please-openssl-rand-base64-32";

export function authSecret(): Uint8Array {
  const s = process.env.AUTH_SECRET;
  if (!s) throw new Error("AUTH_SECRET is not set");
  if (s === PLACEHOLDER && process.env.NODE_ENV === "production") {
    throw new Error("AUTH_SECRET is still the example value. Generate one with: openssl rand -base64 32");
  }
  return new TextEncoder().encode(s);
}
