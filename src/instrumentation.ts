import { PLACEHOLDER_SECRET } from "@/lib/authSecret";

/** Runs once when the server starts. */
export async function register() {
  if (process.env.NODE_ENV !== "production" || process.env.NEXT_RUNTIME === "edge") return;
  // Only warns: refusing to sign would lock everybody out.
  if (!process.env.AUTH_SECRET || process.env.AUTH_SECRET === PLACEHOLDER_SECRET) {
    console.warn("[security] AUTH_SECRET is missing or still the example value. Generate one with: openssl rand -base64 32");
  } else {
    console.log("[security] AUTH_SECRET check ok");
  }
  if (process.env.NEXT_RUNTIME === "nodejs") {
    const { fillAllShops } = await import("@/lib/shopFill");
    // In the background: the app must start even if this fails.
    fillAllShops()
      .then((n) => console.log(`[overture] ${n} missing values added`))
      .catch((e) => console.error("[overture] adding missing values failed", e));
  }
}
