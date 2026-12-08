import { integrateTable } from '../core/mathUtils.js';

/**
 * Motores comerciais Estes (pólvora negra).
 * Valores de impulso/tempo/massa são aproximações de dados públicos (catálogo Estes / ThrustCurve.org).
 * Curvas: a do C6 segue o perfil medido clássico; as demais usam o perfil típico de pólvora negra
 * (pico inicial + patamar) escalado para o impulso total e o tempo de queima informados.
 * Para máxima fidelidade importe o .eng oficial em https://www.thrustcurve.org (aba Propulsão → Importar .eng).
 */

// Perfil adimensional (t/tb, F/Fref) típico de motores Estes de pólvora negra
const BP_SHAPE = [
  [0, 0], [0.02, 0.15], [0.06, 0.55], [0.1, 1.0], [0.12, 0.85], [0.16, 0.5], [0.22, 0.36],
  [0.35, 0.31], [0.55, 0.3], [0.8, 0.3], [0.95, 0.3], [0.98, 0.18], [1.0, 0],
];
// Perfil de motores "T" (mini, 13 mm) e de pico curto
const SHORT_SHAPE = [[0, 0], [0.05, 0.4], [0.2, 1.0], [0.35, 0.8], [0.6, 0.55], [0.85, 0.45], [0.95, 0.25], [1, 0]];

function scaled(shape, totalImpulse, burnTime) {
  const base = shape.map(([t, f]) => [t * burnTime, f]);
  const k = totalImpulse / integrateTable(base);
  return base.map(([t, f]) => [+(t).toFixed(4), +(f * k).toFixed(3)]);
}

// Curva C6 (perfil clássico medido, ~8,8 N·s)
const C6_CURVE = [
  [0, 0], [0.031, 0.946], [0.092, 4.826], [0.139, 9.936], [0.192, 14.09], [0.209, 11.446], [0.231, 7.381],
  [0.248, 6.151], [0.292, 5.489], [0.37, 4.921], [0.475, 4.448], [0.671, 4.258], [0.702, 4.542], [0.723, 4.164],
  [0.85, 4.448], [1.063, 4.353], [1.211, 4.353], [1.242, 4.069], [1.303, 4.258], [1.468, 4.353], [1.656, 4.448],
  [1.821, 4.448], [1.834, 2.933], [1.847, 1.325], [1.86, 0],
];

/** @typedef {{id:string, manufacturer:string, designation:string, diameter:number, length:number, totalMass:number, propMass:number, delays:number[], curve:number[][], notes?:string, approximate?:boolean}} MotorSpec */

const raw = [
  // designação, Ø mm, comp mm, massa total g, propelente g, impulso N·s, queima s, atrasos, forma
  ['1/2A3-4T', 13, 45, 5.7, 2.0, 1.25, 0.36, [2, 4], SHORT_SHAPE],
  ['A3-4T', 13, 45, 7.6, 3.3, 2.5, 0.86, [4], SHORT_SHAPE],
  ['A10-3T', 13, 45, 7.8, 3.8, 2.5, 0.26, [3], SHORT_SHAPE],
  ['1/2A6-2', 18, 70, 15.0, 1.6, 1.25, 0.2, [2], BP_SHAPE],
  ['A8-3', 18, 70, 16.2, 3.1, 2.3, 0.73, [3, 5], BP_SHAPE],
  ['B4-4', 18, 70, 19.6, 6.0, 4.3, 1.2, [2, 4, 6], BP_SHAPE],
  ['B6-4', 18, 70, 19.3, 6.2, 4.3, 0.86, [0, 2, 4, 6], BP_SHAPE],
  ['C6-5', 18, 70, 24.1, 12.3, 8.8, 1.86, [0, 3, 5, 7], null],
  ['C5-3', 18, 70, 22.7, 11.4, 8.8, 1.6, [3], BP_SHAPE],
  ['D12-5', 24, 70, 44.0, 21.1, 16.8, 1.65, [0, 3, 5, 7], BP_SHAPE],
  ['E12-4', 24, 95, 58.0, 35.8, 27.9, 2.4, [0, 4, 6, 8], BP_SHAPE],
  ['E9-6', 24, 95, 57.0, 35.8, 28.5, 3.1, [4, 6, 8], BP_SHAPE],
  ['E16-4', 29, 114, 82.0, 40.0, 38.0, 2.1, [4, 6, 8], BP_SHAPE],
];

/** @type {MotorSpec[]} */
export const ESTES_MOTORS = raw.map(([designation, dmm, lmm, mg, pg, I, tb, delays, shape]) => ({
  id: `estes-${designation.toLowerCase().replace(/[^a-z0-9]+/g, '-')}`,
  manufacturer: 'Estes',
  designation: designation.replace(/-\d+T?$/, (s) => (s.endsWith('T') ? 'T' : '')),
  label: designation,
  diameter: dmm / 1000,
  length: lmm / 1000,
  totalMass: mg / 1000,
  propMass: pg / 1000,
  delays,
  curve: shape ? scaled(shape, I, tb) : C6_CURVE,
  approximate: shape !== null,
  notes: shape ? 'Curva aproximada (perfil típico escalado ao impulso nominal medido).' : 'Curva medida clássica.',
}));
