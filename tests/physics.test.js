import { test } from 'node:test';
import assert from 'node:assert/strict';
import { noseRadius, revolutionProps, finCentroid } from '../js/model/geometry.js';
import { atmosphere } from '../js/physics/atmosphere.js';
import { impulseClass, parseEng, toEng, curveStats } from '../js/physics/thrustCurve.js';
import { equilibriumPressure, burnRate, thrustCoefficient, exitMach, simulateSugarMotor } from '../js/physics/solidMotor.js';
import { getPropellant } from '../js/data/propellants.js';
import { simulateWaterRocket } from '../js/physics/waterRocket.js';
import { createProject, defaultPropulsion } from '../js/model/factory.js';
import { analyzeRocket } from '../js/physics/analysis.js';
import { simulateFlight } from '../js/physics/flightSim.js';
import { ESTES_MOTORS } from '../js/data/motorsEstes.js';

const close = (a, b, tol, msg) => assert.ok(Math.abs(a - b) <= tol, `${msg ?? ''} esperado ${b} ± ${tol}, obtido ${a}`);

test('volume de um cone pela integração numérica', () => {
  const L = 0.1, R = 0.02;
  const p = revolutionProps((x) => noseRadius('conical', x, L, R), L, 200);
  close(p.volume, (Math.PI * R * R * L) / 3, 1e-8, 'volume');
  close(p.volumeCentroid, 0.75 * L, 1e-4, 'centroide');
});

test('ogiva tangente é contínua na base', () => {
  close(noseRadius('ogive', 0.1 - 1e-9, 0.1, 0.02), 0.02, 1e-6);
});

test('centroide de aleta retangular fica no meio', () => {
  const c = finCentroid({ planform: 'trapezoidal', rootChord: 0.06, tipChord: 0.06, span: 0.04, sweep: 0 });
  close(c.x, 0.03, 1e-9); close(c.y, 0.02, 1e-9);
});

test('atmosfera ISA ao nível do mar', () => {
  const a = atmosphere(0, { temperature: 15 });
  close(a.rho, 1.225, 0.002); close(a.a, 340.3, 0.5);
});

test('classe de impulso NAR', () => {
  assert.equal(impulseClass(2.5), 'A');
  assert.equal(impulseClass(8.8), 'C');
  assert.equal(impulseClass(16.8), 'D');
  assert.equal(impulseClass(34), 'E');
});

test('motores Estes: impulso da curva confere com o nominal', () => {
  const c6 = ESTES_MOTORS.find((m) => m.id === 'estes-c6-5');
  close(curveStats(c6.curve).totalImpulse, 8.8, 0.6, 'C6');
  const d12 = ESTES_MOTORS.find((m) => m.id === 'estes-d12-5');
  close(curveStats(d12.curve).totalImpulse, 16.8, 0.05, 'D12');
});

test('parser .eng ida e volta', () => {
  const txt = toEng({ name: 'T1', diameter: 0.018, length: 0.07, delays: [3, 5], propMass: 0.01, totalMass: 0.02, curve: [[0, 0], [0.1, 10], [0.5, 5], [0.6, 0]] });
  const [m] = parseEng(txt);
  assert.equal(m.designation, 'T1');
  close(m.diameter, 0.018, 1e-9);
  assert.deepEqual(m.delays, [3, 5]);
  assert.equal(m.curve.length, 4);
});

test('Mach de saída e Cf isentrópicos', () => {
  close(exitMach(1, 1.2), 1, 1e-9);
  close(exitMach(4, 1.2), 2.6, 0.15, 'ε=4');
  const cf = thrustCoefficient(2e6, 101325, 4, 1.2);
  assert.ok(cf > 1.3 && cf < 1.7, `Cf ${cf}`);
});

test('pressão de equilíbrio KNSU segue Pc = (Kn·ρ·a·c*)^(1/(1−n))', () => {
  const prop = getPropellant('KNSU');
  const rho = 1800, cs = 900, Kn = 200;
  const P = equilibriumPressure(prop, Kn, rho, cs);
  // consistência: Pc = Kn · ρ · r(Pc) · c*
  close(P, Kn * rho * burnRate(prop, P) * cs, P * 1e-6);
});

test('motor KNSB padrão: impulso, pressão e Isp plausíveis', () => {
  const r = simulateSugarMotor(defaultPropulsion().sugar);
  assert.ok(r.totalImpulse > 20 && r.totalImpulse < 45, `I=${r.totalImpulse}`);
  assert.ok(r.isp > 80 && r.isp < 140, `Isp=${r.isp}`);
  assert.ok(r.maxPressure > 0.8e6 && r.maxPressure < 4e6, `Pc=${r.maxPressure}`);
  assert.equal(r.cls, 'E');
});

test('invólucro de PVC gera erro de segurança', () => {
  const cfg = defaultPropulsion().sugar;
  cfg.casing.material = 'pvc';
  const r = simulateSugarMotor(cfg);
  assert.ok(r.warnings.some((w) => w.level === 'error' && /PVC/.test(w.msg)));
});

test('foguete de água: impulso coerente com energia do ar', () => {
  const r = simulateWaterRocket({ bottleVolume: 0.002, waterVolume: 0.0007, pressure: 5e5, nozzleDiameter: 0.0217, dischargeCoef: 0.92 });
  assert.ok(r.totalImpulse > 10 && r.totalImpulse < 40, `I=${r.totalImpulse}`);
  assert.ok(r.burnTime < 0.5);
});

test('projeto padrão é estável e voa', () => {
  const p = createProject();
  const an = analyzeRocket(p);
  assert.ok(an.stabilityLiftoff > 1, `margem ${an.stabilityLiftoff}`);
  const r = simulateFlight(p);
  assert.ok(r.landed);
  assert.ok(r.summary.apogee > 150 && r.summary.apogee < 500, `apogeu ${r.summary.apogee}`);
  assert.ok(r.events.some((e) => e.type === 'deploy'));
});

test('sem vento e ângulo 0 o voo é vertical', () => {
  const p = createProject();
  const r = simulateFlight(p, { windSpeed: 0, launchAngle: 0 });
  close(r.summary.landingRange, 0, 0.5, 'alcance');
});

test('energia: sem arrasto o apogeu não excede o balístico', () => {
  const p = createProject();
  p.rocket.cdMultiplier = 1e-6;
  const r = simulateFlight(p, { windSpeed: 0, launchAngle: 0 });
  const vb = r.events.find((e) => e.type === 'burnout');
  const hMax = vb.z + (vb.v * vb.v) / (2 * 9.80665);
  assert.ok(r.summary.apogee <= hMax * 1.01, `${r.summary.apogee} <= ${hMax}`);
});
