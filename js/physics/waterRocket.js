import { circleArea } from '../core/mathUtils.js';
import { impulseClass } from './thrustCurve.js';

/**
 * Foguete de água / ar comprimido (garrafa PET).
 * Fase 1 (água): expansão adiabática do ar, Bernoulli no bocal: F = 2·Cd·An·(P − Pa).
 * Fase 2 (ar): descarga de ar estrangulada enquanto P > ~1,9·Pa.
 * Hipótese: curva calculada com o foguete parado (ignora a aceleração no escoamento da água).
 * Referência: Nakka / "Water rocket physics" (aircommandrockets.com) e NASA Glenn.
 */
export function simulateWaterRocket(cfg, opts = {}) {
  const pa = opts.pa ?? 101325;
  const dt = opts.dt ?? 0.0005;
  const gamma = 1.4, R = 287.058, rhoW = 998;
  const V = cfg.bottleVolume;
  const Vw0 = Math.min(cfg.waterVolume, V * 0.95);
  const An = circleArea(cfg.nozzleDiameter);
  const Cd = cfg.dischargeCoef ?? 0.92;
  const P0 = cfg.pressure + pa; // pressão manométrica → absoluta
  const Va0 = V - Vw0;
  const T0 = 293;
  const warnings = [];

  const curve = [[0, 0]];
  let t = 0, Vw = Vw0, P = P0;
  // fase da água
  while (Vw > 0 && P > pa) {
    const Va = V - Vw;
    P = P0 * Math.pow(Va0 / Va, gamma);
    if (P <= pa) break;
    const ve = Math.sqrt((2 * (P - pa)) / rhoW);
    const mdot = rhoW * Cd * An * ve;
    const F = 2 * Cd * An * (P - pa);
    Vw -= (mdot / rhoW) * dt;
    t += dt;
    curve.push([+t.toFixed(5), F]);
  }
  const waterTime = t;
  // fase do ar (estrangulada)
  let T = T0 * Math.pow(P / P0, (gamma - 1) / gamma);
  let mAir = (P * V) / (R * T);
  const crit = Math.pow(2 / (gamma + 1), gamma / (gamma - 1));
  while (P > pa / crit && t < 10) {
    const mdot = Cd * An * P * Math.sqrt(gamma / (R * T)) * Math.pow(2 / (gamma + 1), (gamma + 1) / (2 * (gamma - 1)));
    const pt = P * crit;
    const Tt = T * (2 / (gamma + 1));
    const vt = Math.sqrt(gamma * R * Tt);
    const F = mdot * vt + (pt - pa) * An;
    const m2 = mAir - mdot * dt;
    P = P * Math.pow(m2 / mAir, gamma);
    T = T * Math.pow(m2 / mAir, gamma - 1);
    mAir = m2;
    t += dt;
    curve.push([+t.toFixed(5), Math.max(0, F)]);
  }
  curve.push([+(t + dt).toFixed(5), 0]);
  // reduz a resolução para a curva ficar leve
  const step = Math.max(1, Math.floor(curve.length / 400));
  const slim = curve.filter((_, i) => i % step === 0 || i === curve.length - 1);

  let I = 0;
  for (let i = 1; i < curve.length; i++) I += 0.5 * (curve[i][1] + curve[i - 1][1]) * (curve[i][0] - curve[i - 1][0]);
  const airMass0 = (P0 * Va0) / (R * T0);
  const propMass = Vw0 * rhoW + airMass0;
  if (cfg.pressure > 7e5) warnings.push({ level: 'warn', msg: 'Pressão acima de 7 bar: garrafas PET comuns estouram entre ~8 e 12 bar. Faça teste hidrostático e use proteção.' });
  if (Vw0 / V > 0.5) warnings.push({ level: 'info', msg: 'Volume de água acima de 50 %: o ótimo costuma ficar entre 30 % e 40 %.' });

  return {
    kind: 'water', curve: slim, totalImpulse: I, burnTime: t, waterTime,
    peakThrust: Math.max(...slim.map((p) => p[1])), avgThrust: t ? I / t : 0,
    propMass, hardwareMass: 0, totalMass: propMass, waterMass: Vw0 * rhoW,
    diameter: cfg.nozzleDiameter, length: 0, cls: impulseClass(I),
    designation: `${impulseClass(I)}${Math.round(t ? I / t : 0)}`, warnings,
  };
}
