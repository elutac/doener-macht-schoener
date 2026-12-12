import { computeOverall, type CategoryScores } from "@/lib/scoring";

export interface RatingFields extends CategoryScores {
  overall: number;
  priceEuro: number | null;
  comment: string | null;
  visitedAt: Date;
}

/**
 * Validates the editable fields of a rating (scores, price, comment, visit
 * date). Shared by create (POST /api/ratings) and edit (PATCH /api/ratings/:id).
 */
export function parseRatingFields(
  body: Record<string, unknown>
): { ok: true; data: RatingFields } | { ok: false; error: string } {
  const { ambiente, lage, preisLeistung, geschmack, priceEuro, comment, visitedAt } = body;
  // "freundlichkeit" is the old name of "service"; still accepted from tabs opened before the rename.
  const service = body.service ?? body.freundlichkeit;
  const scores = { ambiente, service, lage, preisLeistung, geschmack };
  for (const [k, v] of Object.entries(scores)) {
    if (typeof v !== "number" || v < 0.5 || v > 5 || (v * 2) % 1 !== 0) {
      return { ok: false, error: `Ungültige Bewertung für ${k}` };
    }
  }
  if (priceEuro != null && (typeof priceEuro !== "number" || priceEuro < 0 || priceEuro > 100)) {
    return { ok: false, error: "Ungültiger Preis" };
  }
  const visited = visitedAt ? new Date(String(visitedAt)) : new Date();
  if (Number.isNaN(visited.getTime())) {
    return { ok: false, error: "Ungültiges Datum" };
  }
  const valid = scores as CategoryScores;
  return {
    ok: true,
    data: {
      ...valid,
      overall: computeOverall(valid),
      priceEuro: typeof priceEuro === "number" ? priceEuro : null,
      comment: typeof comment === "string" && comment.trim() ? comment.trim() : null,
      visitedAt: visited,
    },
  };
}
