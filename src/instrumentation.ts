import { PLACEHOLDER_SECRET } from "@/lib/authSecret";

/** Runs once when the server starts. Only warns: refusing to sign would lock everybody out. */
export function register() {
  if (process.env.NODE_ENV !== "production" || process.env.NEXT_RUNTIME === "edge") return;
  if (!process.env.AUTH_SECRET || process.env.AUTH_SECRET === PLACEHOLDER_SECRET) {
    console.warn("[security] AUTH_SECRET is missing or still the example value. Generate one with: openssl rand -base64 32");
  } else {
    console.log("[security] AUTH_SECRET check ok");
  }
}
