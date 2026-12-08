import { getMotor } from '../data/motorRegistry.js';
import { interpTable, cumulativeIntegral } from '../core/mathUtils.js';
import { curveStats } from './thrustCurve.js';
import { simulateSugarMotor } from './solidMotor.js';
import { simulateWaterRocket } from './waterRocket.js';
import { t as tr } from '../i18n/i18n.js';

const cache = new Map();

/**
 * Converte a configuração de propulsão do projeto num modelo único de motor:
 * { kind, name, designation, curve, totalImpulse, burnTime, propMass, totalMass, hardwareMass,
 *   diameter, length, ejectionDelay|null, thrustAt(t), propRemaining(t), warnings, details }
 */
export function resolvePropulsion(project) {
  const p = project.propulsion;
  const key = JSON.stringify([p.type, p[p.type]]);
  if (cache.has(key)) return cache.get(key);
  let m;
  if (p.type === 'sugar') {
    const r = simulateSugarMotor(p.sugar);
    m = {
      kind: 'sugar', name: tr('Motor {id} caseiro', { id: r.propellant.id }), designation: r.designation,
      curve: r.curve, totalImpulse: r.totalImpulse, burnTime: r.burnTime, peakThrust: r.peakThrust, avgThrust: r.avgThrust,
      propMass: r.propMass, totalMass: r.totalMass, hardwareMass: r.hardwareMass,
      diameter: r.diameter, length: r.length,
      ejectionDelay: p.sugar.delayCharge?.enabled ? p.sugar.delayCharge.delay : null,
      warnings: r.warnings, details: r, config: p.sugar,
    };
  } else if (p.type === 'water') {
    const r = simulateWaterRocket(p.water);
    m = {
      kind: 'water', name: 'Água + ar comprimido', designation: r.designation,
      curve: r.curve, totalImpulse: r.totalImpulse, burnTime: r.burnTime, peakThrust: r.peakThrust, avgThrust: r.avgThrust,
      propMass: r.propMass, totalMass: r.totalMass, hardwareMass: 0,
      diameter: 0, length: 0, ejectionDelay: null, warnings: r.warnings, details: r,
    };
  } else {
    const spec = getMotor(p.commercial.motorId);
    const s = curveStats(spec.curve);
    const delay = p.commercial.delay ?? spec.delays[0] ?? 0;
    m = {
      kind: 'commercial', name: `${spec.manufacturer} ${spec.label}`, designation: s.designation,
      curve: spec.curve, totalImpulse: s.totalImpulse, burnTime: s.burnTime, peakThrust: s.peak, avgThrust: s.avg,
      propMass: spec.propMass, totalMass: spec.totalMass, hardwareMass: spec.totalMass - spec.propMass,
      diameter: spec.diameter, length: spec.length,
      ejectionDelay: delay > 0 ? delay : null,
      warnings: spec.approximate ? [{ level: 'info', msg: 'Curva de empuxo aproximada. Importe o .eng do ThrustCurve.org para maior precisão.' }] : [],
      details: spec,
    };
  }
  const cum = cumulativeIntegral(m.curve);
  const I = cum[cum.length - 1] || 1;
  const cumTable = m.curve.map((pt, i) => [pt[0], cum[i]]);
  m.thrustAt = (t) => interpTable(m.curve, t, 0);
  /** Massa de propelente restante (consumo proporcional ao impulso entregue). */
  m.propRemaining = (t) => (t >= m.burnTime ? 0 : m.propMass * (1 - interpTable(cumTable, t, t <= 0 ? 0 : I) / I));
  if (cache.size > 50) cache.clear();
  cache.set(key, m);
  return m;
}
