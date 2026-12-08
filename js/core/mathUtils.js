/** Utilitários matemáticos puros. */
export const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
export const lerp = (a, b, t) => a + (b - a) * t;
export const deg2rad = (d) => (d * Math.PI) / 180;
export const rad2deg = (r) => (r * 180) / Math.PI;
export const circleArea = (d) => (Math.PI * d * d) / 4;

/** Interpola linearmente numa tabela [[x,y],...] ordenada por x. Fora do domínio retorna 0 (por padrão). */
export function interpTable(table, x, outside = 0) {
  if (!table.length || x < table[0][0] || x > table[table.length - 1][0]) return outside;
  let lo = 0, hi = table.length - 1;
  while (hi - lo > 1) {
    const mid = (lo + hi) >> 1;
    if (table[mid][0] <= x) lo = mid; else hi = mid;
  }
  const [x0, y0] = table[lo], [x1, y1] = table[hi];
  return x1 === x0 ? y0 : y0 + ((y1 - y0) * (x - x0)) / (x1 - x0);
}

/** Integral trapezoidal de uma tabela [[x,y],...]. */
export function integrateTable(table) {
  let s = 0;
  for (let i = 1; i < table.length; i++) s += 0.5 * (table[i][1] + table[i - 1][1]) * (table[i][0] - table[i - 1][0]);
  return s;
}

/** Integral cumulativa (retorna array do mesmo tamanho). */
export function cumulativeIntegral(table) {
  const out = [0];
  for (let i = 1; i < table.length; i++) out.push(out[i - 1] + 0.5 * (table[i][1] + table[i - 1][1]) * (table[i][0] - table[i - 1][0]));
  return out;
}

export const deepClone = (o) => (typeof structuredClone === 'function' ? structuredClone(o) : JSON.parse(JSON.stringify(o)));

export function round(v, digits = 2) {
  const f = 10 ** digits;
  return Math.round(v * f) / f;
}
