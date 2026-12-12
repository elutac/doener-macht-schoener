import type { CategoryKey } from "@/lib/scoring";

/** The ten half-star steps a category can be rated with, low to high. */
export const STAR_STEPS = [0.5, 1, 1.5, 2, 2.5, 3, 3.5, 4, 4.5, 5] as const;

export type StarStep = (typeof STAR_STEPS)[number];

/**
 * What each half-star means per category. 2,5 is always "average, nothing
 * special"; every half star above or below is noticeably better or worse.
 * Shown in the (i) info popover and live under the stars in the rating form.
 */
export const STAR_DESCRIPTIONS: Record<CategoryKey, Record<StarStep, string>> = {
  geschmack: {
    0.5: "Ungenießbar, nicht aufgegessen",
    1: "Sehr schlecht, nur aus Hunger gegessen",
    1.5: "Schlecht, mehrere klare Mängel",
    2: "Unterdurchschnittlich, fad oder trocken",
    2.5: "Durchschnitt, solider Standard-Döner",
    3: "Gut, schmeckt rund",
    3.5: "Sehr gut, eine Sache sticht heraus",
    4: "Hervorragend, dafür fahr ich extra hin",
    4.5: "Herausragend, fast perfekt",
    5: "Der beste Döner, die Referenz",
  },
  preisLeistung: {
    0.5: "Abzocke",
    1: "Viel zu teuer für das Gebotene",
    1.5: "Deutlich zu teuer",
    2: "Etwas zu teuer",
    2.5: "Fairer Preis für eine normale Portion",
    3: "Gutes Verhältnis",
    3.5: "Sehr gut, große Portion oder hohe Qualität",
    4: "Richtig viel Döner fürs Geld",
    4.5: "Fast zu günstig für die Qualität",
    5: "Unschlagbar",
  },
  service: {
    0.5: "Unfreundlich und ewig gewartet",
    1: "Unfreundlich oder über 20 Minuten Wartezeit",
    1.5: "Unhöflich, lange Wartezeit",
    2: "Kurz angebunden, spürbare Wartezeit",
    2.5: "Höflich, etwa 5 bis 10 Minuten",
    3: "Freundlich und zügig",
    3.5: "Sehr freundlich, kaum Wartezeit",
    4: "Herzlich und schnell",
    4.5: "Man fühlt sich wie Stammkunde",
    5: "Perfekt: herzlich, sofort dran",
  },
  ambiente: {
    0.5: "Unhygienisch, man will sofort raus",
    1: "Schmuddelig und ungemütlich",
    1.5: "Sehr einfach, nicht richtig sauber",
    2: "Ungemütlich, aber sauber",
    2.5: "Typischer Imbiss, sauber und funktional",
    3: "Ordentlich, mit ein paar Sitzplätzen",
    3.5: "Gemütlich, man bleibt gern",
    4: "Schön eingerichtet und sehr sauber",
    4.5: "Besonderer Laden mit Charakter",
    5: "Top-Atmosphäre, perfekt zum Sitzen",
  },
  lage: {
    0.5: "Kaum erreichbar",
    1: "Sehr umständlich zu erreichen",
    1.5: "Weit ab vom Schuss",
    2: "Nur mit Umweg erreichbar",
    2.5: "Normal erreichbar",
    3: "Gut erreichbar, Haltestelle in der Nähe",
    3.5: "Sehr zentral",
    4: "Perfekt gelegen, Haltestelle vor der Tür",
    4.5: "Top-Lage, auch zum draußen Sitzen",
    5: "Ideal, besser geht's nicht",
  },
};

/** Description for a category at a given star value, or null if unrated / not a half step. */
export function starDescription(category: CategoryKey, value: number): string | null {
  return (STAR_DESCRIPTIONS[category] as Record<number, string>)[value] ?? null;
}
