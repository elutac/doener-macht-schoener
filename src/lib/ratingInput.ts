import { parseConsumption, ratedCategories, type Consumption } from "@/lib/consumption";
import { computeOverall, type MaybeScores, type StoredScores } from "@/lib/scoring";

const MAX_COMMENT = 5000;

export interface RatingFields extends StoredScores {
  overall: number;
  priceEuro: number | null;
  comment: string | null;
  visitedAt: Date;
  /** Only set when the request sent it, so an edit from an older tab keeps the stored value. */
  consumption?: Consumption | null;
}

/**
 * Validates the editable fields of a rating (scores, price, comment, visit
 * date, vor Ort/Mitnahme/Lieferung). Shared by create (POST /api/ratings) and edit (PATCH /api/ratings/:id).
 * Categories that don't apply to the way of eating are stored as null and
 * don't count. `stored` is the rating's current consumption, used when an
 * edit doesn't send one.
 */
export function parseRatingFields(
  body: Record<string, unknown>,
  stored: string | null = null
): { ok: true; data: RatingFields } | { ok: false; error: string } {
  const { ambiente, lage, preisLeistung, geschmack, priceEuro, comment, visitedAt } = body;
  // "freundlichkeit" is the old name of "service"; still accepted from tabs opened before the rename.
  const service = body.service ?? body.freundlichkeit;
  const consumption = parseConsumption(body.consumption);
  if (!consumption.ok) {
    return { ok: false, error: "Ungültige Angabe für Vor Ort / Mitnahme / Lieferung" };
  }
  const sent = "consumption" in body;
  const rated = ratedCategories(sent ? consumption.value : stored);
  const input: Record<string, unknown> = { ambiente, service, lage, preisLeistung, geschmack };
  const scores = {} as MaybeScores;
  for (const [k, v] of Object.entries(input) as [keyof MaybeScores, unknown][]) {
    if (!rated.includes(k)) {
      scores[k] = null;
      continue;
    }
    if (typeof v !== "number" || v < 0.5 || v > 5 || (v * 2) % 1 !== 0) {
      return { ok: false, error: `Ungültige Bewertung für ${k}` };
    }
    scores[k] = v;
  }
  if (priceEuro != null && (typeof priceEuro !== "number" || priceEuro < 0 || priceEuro > 100)) {
    return { ok: false, error: "Ungültiger Preis" };
  }
  if (typeof comment === "string" && comment.length > MAX_COMMENT) {
    return { ok: false, error: `Kommentar darf höchstens ${MAX_COMMENT} Zeichen haben` };
  }
  const visited = visitedAt ? new Date(String(visitedAt)) : new Date();
  if (Number.isNaN(visited.getTime())) {
    return { ok: false, error: "Ungültiges Datum" };
  }
  return {
    ok: true,
    data: {
      // Only optional categories can be skipped (SKIPPED_CATEGORIES is typed that way).
      ...(scores as StoredScores),
      overall: computeOverall(scores),
      priceEuro: typeof priceEuro === "number" ? priceEuro : null,
      comment: typeof comment === "string" && comment.trim() ? comment.trim() : null,
      visitedAt: visited,
      ...(sent ? { consumption: consumption.value } : {}),
    },
  };
}
