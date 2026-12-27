/**
 * Half-star value (0.5 to 5) for a pointer `x` pixels from the left edge of a
 * row of five stars that is `width` pixels wide. Positions beyond either end
 * count as the first half star or all five.
 */
export function starsAt(x: number, width: number): number {
  const halves = Math.floor((x / width) * 10) + 1;
  return Math.min(10, Math.max(1, halves)) / 2;
}
