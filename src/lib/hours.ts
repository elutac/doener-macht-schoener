const DAYS: Record<string, string> = { Mo: "Mo", Tu: "Di", We: "Mi", Th: "Do", Fr: "Fr", Sa: "Sa", Su: "So", PH: "Feiertag" };

/** Make OSM opening_hours a bit more readable in German (best effort). */
export function prettyOpeningHours(raw: string): string[] {
  if (raw.trim() === "24/7") return ["Rund um die Uhr"];
  return raw
    .split(";")
    .map((part) =>
      part
        .trim()
        .replace(/\b(Mo|Tu|We|Th|Fr|Sa|Su|PH)\b/g, (d) => DAYS[d] ?? d)
        .replace(/\boff\b|\bclosed\b/gi, "geschlossen")
        .replace(/-/g, "–")
        .replace(/,/g, ", ")
    )
    .filter(Boolean);
}
