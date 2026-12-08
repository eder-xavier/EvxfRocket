import { getLocale } from '../i18n/i18n.js';

/**
 * Unidades de exibição. Internamente tudo é SI.
 * Cada "kind" define a unidade mostrada, o fator (SI -> exibição) e casas decimais.
 */
export const UNITS = {
  length: { unit: 'mm', factor: 1000, digits: 1 },
  lengthCm: { unit: 'cm', factor: 100, digits: 1 },
  lengthM: { unit: 'm', factor: 1, digits: 2 },
  mass: { unit: 'g', factor: 1000, digits: 1 },
  massKg: { unit: 'kg', factor: 1, digits: 3 },
  angle: { unit: '°', factor: 1, digits: 1 },
  pressure: { unit: 'bar', factor: 1e-5, digits: 2 },
  pressureMPa: { unit: 'MPa', factor: 1e-6, digits: 2 },
  velocity: { unit: 'm/s', factor: 1, digits: 1 },
  time: { unit: 's', factor: 1, digits: 2 },
  force: { unit: 'N', factor: 1, digits: 1 },
  impulse: { unit: 'N·s', factor: 1, digits: 2 },
  volume: { unit: 'L', factor: 1000, digits: 2 },
  temperature: { unit: '°C', factor: 1, digits: 1 },
  density: { unit: 'kg/m³', factor: 1, digits: 0 },
  ratio: { unit: '', factor: 1, digits: 3 },
  percent: { unit: '%', factor: 100, digits: 0 },
  none: { unit: '', factor: 1, digits: 2 },
  integer: { unit: '', factor: 1, digits: 0 },
};

export const toDisplay = (kind, v) => (v == null || Number.isNaN(v) ? v : v * (UNITS[kind]?.factor ?? 1));
export const fromDisplay = (kind, v) => (v == null || Number.isNaN(v) ? v : v / (UNITS[kind]?.factor ?? 1));
export const unitLabel = (kind) => UNITS[kind]?.unit ?? '';

/** Formata valor SI como texto com unidade, em pt-BR. */
export function fmt(kind, v, digits) {
  if (v == null || !Number.isFinite(v)) return '—';
  const u = UNITS[kind] ?? UNITS.none;
  const d = digits ?? u.digits;
  const s = (v * u.factor).toLocaleString(getLocale(), { minimumFractionDigits: d, maximumFractionDigits: d });
  return u.unit ? `${s} ${u.unit}` : s;
}
