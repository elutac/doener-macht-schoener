/**
 * Only allow redirects to paths of this app. Checking for a leading "/" is not
 * enough: browsers also read "/\evil.com" and "/<tab>/evil.com" as another host.
 */
export function safeRedirectPath(from: string | null | undefined): string {
  if (!from || !from.startsWith("/")) return "/";
  const base = "http://internal.invalid";
  try {
    const url = new URL(from, base);
    // "/.//evil.com" stays on the base host but normalises to the path "//evil.com".
    if (url.origin !== base || url.pathname.startsWith("//")) return "/";
    return url.pathname + url.search + url.hash;
  } catch {
    return "/";
  }
}
