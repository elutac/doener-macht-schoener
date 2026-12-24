/** URL-safe slug with German transliteration ("Schöneberg" → "schoeneberg"). */
export function slugify(input: string): string {
  return input
    .trim()
    .toLowerCase()
    .replace(/ä/g, "ae")
    .replace(/ö/g, "oe")
    .replace(/ü/g, "ue")
    .replace(/ß/g, "ss")
    .normalize("NFKD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "") || "ort";
}

/** Normalise user-typed place names: trim + collapse whitespace, at most 80 characters. */
export function cleanName(input: string): string {
  return input.trim().replace(/\s+/g, " ").slice(0, 80);
}
