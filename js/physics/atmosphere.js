/**
 * Atmosfera padrão internacional (troposfera), com temperatura no local ajustável.
 * @param {number} h altitude acima do local de lançamento (m)
 * @param {{siteAltitude?:number, temperature?:number}} site temperatura do local em °C
 */
export const R_AIR = 287.058;
export const GAMMA_AIR = 1.4;
export const G0 = 9.80665;

export function atmosphere(h, site = {}) {
  const hs = Math.max(0, (site.siteAltitude ?? 0) + Math.max(0, h));
  const tSite = 273.15 + (site.temperature ?? 15);
  const T = Math.max(180, tSite - 0.0065 * Math.max(0, h));
  const p = 101325 * Math.pow(1 - (0.0065 * hs) / 288.15, 5.25588);
  const rho = p / (R_AIR * T);
  const a = Math.sqrt(GAMMA_AIR * R_AIR * T);
  const mu = (1.458e-6 * T ** 1.5) / (T + 110.4);
  return { T, p, rho, a, mu, nu: mu / rho };
}

/** Gravidade com a altitude. */
export const gravity = (h) => G0 * (6371000 / (6371000 + h)) ** 2;
