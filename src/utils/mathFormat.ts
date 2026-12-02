/**
 * Mathematical formatting helpers for exact fractions, decimals, and clean Unicode notation.
 */

export function formatFraction(x: number): string {
  if (Math.abs(x) < 1e-9) return '0';
  for (let q = 1; q <= 360; q++) {
    const p = Math.round(x * q);
    if (Math.abs(x - p / q) < 1e-9) {
      return q === 1 ? String(p) : `${p}/${q}`;
    }
  }
  return String(Number(x.toFixed(4)));
}

export function formatSignedTerm(x: number): string {
  return x < 0 ? `− ${formatFraction(-x)}` : `+ ${formatFraction(x)}`;
}

export function formatInfinite(x: number): string {
  if (x === Infinity) return '∞';
  if (x === -Infinity) return '−∞';
  if (!Number.isFinite(x)) return '∞';
  const clean = Math.abs(x) < 1e-10 ? 0 : x;
  return String(Number(clean.toFixed(6)));
}
