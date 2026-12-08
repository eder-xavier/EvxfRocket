import { getPropellant } from '../data/propellants.js';
import { getMaterial } from '../data/materials.js';
import { circleArea } from '../core/mathUtils.js';
import { G0 } from './atmosphere.js';
import { impulseClass } from './thrustCurve.js';
import { t as tr } from '../i18n/i18n.js';

/**
 * Balística interna simplificada de motor sólido "candy" com grãos BATES.
 * Hipóteses: pressão em equilíbrio quase-estacionário (Kn), sem queima erosiva,
 * sem erosão da garganta, escoamento isentrópico com k bifásico, eficiência de bocal fixa.
 * Referência: R. Nakka — "Solid Rocket Motor Theory" (nakka-rocketry.net/th_intro.html).
 */

/** Taxa de queima r (m/s) para pressão P (Pa). Usa a faixa correspondente da lei a·P^n. */
export function burnRate(prop, P) {
  const pm = Math.max(P, 1) / 1e6;
  const seg = prop.burnRate.find((s) => pm >= s.pMin && pm < s.pMax)
    ?? (pm < prop.burnRate[0].pMin ? prop.burnRate[0] : prop.burnRate[prop.burnRate.length - 1]);
  return (seg.a * Math.pow(pm, seg.n)) / 1000;
}

/**
 * Pressão de câmara de equilíbrio para um dado Kn.
 * Pc = (Kn·ρ·a·c*)^(1/(1−n)), resolvido por faixa de pressão (unidades: a em mm/s/MPa^n).
 */
export function equilibriumPressure(prop, Kn, rho, cStar) {
  let best = null;
  for (const s of prop.burnRate) {
    const base = (Kn * rho * cStar * s.a) / 1e9;
    if (base <= 0) continue;
    const pm = Math.pow(base, 1 / (1 - s.n));
    if (pm >= s.pMin && pm < s.pMax) return pm * 1e6;
    const dist = pm < s.pMin ? s.pMin - pm : pm - s.pMax;
    if (!best || dist < best.dist) best = { dist, pm };
  }
  return (best?.pm ?? 0) * 1e6;
}

/** Mach de saída supersônico para uma razão de áreas ε (Newton). */
export function exitMach(eps, k) {
  if (eps <= 1.0001) return 1;
  const areaRatio = (M) => (1 / M) * Math.pow((2 / (k + 1)) * (1 + ((k - 1) / 2) * M * M), (k + 1) / (2 * (k - 1)));
  // bissecção no ramo supersônico (área cresce monotonicamente com M > 1)
  let lo = 1, hi = 2;
  while (areaRatio(hi) < eps && hi < 50) hi *= 2;
  for (let i = 0; i < 60; i++) {
    const mid = (lo + hi) / 2;
    if (areaRatio(mid) < eps) lo = mid; else hi = mid;
  }
  return (lo + hi) / 2;
}

/** Coeficiente de empuxo ideal Cf para Pc, Pa, ε. */
export function thrustCoefficient(Pc, Pa, eps, k) {
  const Me = exitMach(eps, k);
  const pr = Math.pow(1 + ((k - 1) / 2) * Me * Me, -k / (k - 1)); // Pe/Pc
  const term = ((2 * k * k) / (k - 1)) * Math.pow(2 / (k + 1), (k + 1) / (k - 1)) * (1 - Math.pow(pr, (k - 1) / k));
  return Math.sqrt(Math.max(0, term)) + (pr - Pa / Pc) * eps;
}

/** Área de queima dos grãos BATES após regressão x. */
function grainState(g, x) {
  const d = g.coreDiameter + 2 * x;
  const D = g.inhibitOuter ? g.outerDiameter : g.outerDiameter - 2 * x;
  const L = g.inhibitEnds ? g.length : g.length - 2 * x;
  if (d >= D || L <= 0) return { Ab: 0, d, D, L, done: true };
  const core = Math.PI * d * L;
  const ends = g.inhibitEnds ? 0 : 2 * (Math.PI / 4) * (D * D - d * d);
  const outer = g.inhibitOuter ? 0 : Math.PI * D * L;
  return { Ab: g.count * (core + ends + outer), d, D, L, done: false };
}

/**
 * Simula o motor de açúcar.
 * @param {any} cfg configuração (project.propulsion.sugar)
 * @param {{pa?:number, dt?:number}} [opts]
 */
export function simulateSugarMotor(cfg, opts = {}) {
  const pa = opts.pa ?? 101325;
  const dt = opts.dt ?? 0.001;
  const prop = getPropellant(cfg.propellant);
  const rho = prop.densityIdeal * (cfg.densityRatio ?? prop.densityRatio);
  const cStar = prop.cStar * (cfg.combustionEfficiency ?? 0.95);
  const k = prop.k2ph;
  const g = cfg.grains;
  const nz = cfg.nozzle;
  const At = circleArea(nz.throatDiameter);
  const exitD = nz.type === 'drilled' ? nz.throatDiameter : Math.max(nz.exitDiameter, nz.throatDiameter);
  const eps = circleArea(exitD) / At;
  const etaN = nz.efficiency ?? 0.85;

  const warnings = [];
  const grainVol = g.count * circleArea(g.outerDiameter) * g.length - g.count * circleArea(g.coreDiameter) * g.length;
  const propMass = grainVol * rho;

  const curve = [[0, 0]], pressure = [[0, pa]], knCurve = [];
  let t = 0, x = 0, maxP = 0, kn0 = 0, knMax = 0, knMin = Infinity;
  const maxSteps = 200000;
  for (let i = 0; i < maxSteps; i++) {
    const s = grainState(g, x);
    if (s.done || s.Ab <= 0) break;
    const Kn = s.Ab / At;
    if (i === 0) kn0 = Kn;
    knMax = Math.max(knMax, Kn); knMin = Math.min(knMin, Kn);
    let Pc = equilibriumPressure(prop, Kn, rho, cStar);
    if (Pc < pa * 1.05) Pc = pa * 1.05;
    const r = burnRate(prop, Pc);
    const Cf = Math.max(0, thrustCoefficient(Pc, pa, eps, k));
    const F = Math.max(0, Cf * Pc * At * etaN);
    t += dt;
    x += r * dt;
    curve.push([+t.toFixed(4), F]);
    pressure.push([+t.toFixed(4), Pc]);
    knCurve.push([+t.toFixed(4), Kn]);
    maxP = Math.max(maxP, Pc);
  }
  // decaimento (tail-off) simples: queda linear em ~6 % do tempo de queima
  const tail = Math.max(0.02, t * 0.06);
  const lastF = curve[curve.length - 1][1];
  for (let j = 1; j <= 5; j++) {
    curve.push([+(t + (tail * j) / 5).toFixed(4), lastF * (1 - j / 5)]);
    pressure.push([+(t + (tail * j) / 5).toFixed(4), pa + (pressure[pressure.length - 1][1] - pa) * (1 - j / 5)]);
  }

  let I = 0;
  for (let i = 1; i < curve.length; i++) I += 0.5 * (curve[i][1] + curve[i - 1][1]) * (curve[i][0] - curve[i - 1][0]);
  const burnTime = curve[curve.length - 1][0];
  const isp = propMass > 0 ? I / (propMass * G0) : 0;

  // ---- Estrutura: invólucro (parede fina) e massas
  const cas = cfg.casing;
  const casMat = getMaterial(cas.material);
  const ri = cas.innerDiameter / 2;
  const hoop = (maxP - pa) * ri / cas.wallThickness;
  const safety = hoop > 0 ? (casMat.tensile * 1e6) / hoop : Infinity;
  const od = cas.innerDiameter + 2 * cas.wallThickness;
  const casingMass = (Math.PI / 4) * (od * od - cas.innerDiameter ** 2) * cas.length * casMat.density;
  const nozMat = getMaterial(nz.material);
  const nozzleMass = Math.max(0, circleArea(cas.innerDiameter) * nz.length - (circleArea(nz.throatDiameter) + circleArea(exitD)) / 2 * nz.length) * nozMat.density;
  const bh = cfg.bulkhead;
  const bulkheadMass = circleArea(cas.innerDiameter) * (bh?.length ?? 0) * getMaterial(bh?.material ?? 'bentonite').density;
  const hardware = casingMass + nozzleMass + bulkheadMass + 0.001; // +1 g ignitor/fixação
  const totalMass = hardware + propMass;

  // ---- Verificações de projeto (prevenção de erros — heurística 5)
  const portArea = circleArea(g.coreDiameter);
  const portThroat = portArea / At;
  const grainStack = g.count * g.length;
  const freeLen = cas.length - nz.length - (bh?.length ?? 0);
  if (g.outerDiameter > cas.innerDiameter + 1e-6) warnings.push({ level: 'error', msg: 'O grão é maior que o diâmetro interno do invólucro.' });
  if (grainStack > freeLen + 1e-6) warnings.push({ level: 'error', msg: tr('Os grãos ({grainStack} mm) não cabem no espaço livre do invólucro ({freeLen} mm).', { grainStack: (grainStack * 1000).toFixed(0), freeLen: (freeLen * 1000).toFixed(0) }) });
  if (nz.throatDiameter >= g.coreDiameter) warnings.push({ level: 'warn', msg: 'Garganta maior ou igual ao núcleo: Kn baixo, pressão e empuxo fracos.' });
  if (portThroat < 2) warnings.push({ level: 'warn', msg: tr('Razão porta/garganta {portThroat} < 2: risco de queima erosiva e pico de pressão. Aumente o núcleo.', { portThroat: portThroat.toFixed(2) }) });
  if (maxP < 0.35e6) warnings.push({ level: 'warn', msg: 'Pressão máxima muito baixa (< 3,5 bar): risco de "chuffing" (queima intermitente). Reduza a garganta.' });
  if (safety < 2) warnings.push({ level: 'error', msg: tr('Fator de segurança do invólucro {safety} < 2: risco de ruptura. Use parede mais grossa, material mais resistente ou reduza o Kn.', { safety: safety.toFixed(2) }) });
  else if (safety < 3) warnings.push({ level: 'warn', msg: tr('Fator de segurança do invólucro {safety}: aceitável apenas com teste estático remoto.', { safety: safety.toFixed(2) }) });
  if (cas.material === 'pvc') warnings.push({ level: 'error', msg: 'PVC como invólucro é desaconselhado: é frágil, estilhaça em fragmentos e amolece ~60 °C. Prefira tubo de papelão kraft ou alumínio.' });
  if (cas.material === 'pla' || cas.material === 'petg') warnings.push({ level: 'error', msg: 'Plástico impresso amolece com o calor da combustão: não use como invólucro.' });

  return {
    kind: 'sugar',
    propellant: prop,
    curve, pressure, kn: knCurve,
    totalImpulse: I, burnTime, peakThrust: Math.max(...curve.map((p) => p[1])), avgThrust: burnTime ? I / burnTime : 0,
    isp, maxPressure: maxP, kn0, knMin: Number.isFinite(knMin) ? knMin : 0, knMax, eps, portThroat,
    propMass, hardwareMass: hardware, totalMass, casingMass, nozzleMass, bulkheadMass,
    diameter: od, length: cas.length,
    hoopStress: hoop, safetyFactor: safety,
    cls: impulseClass(I), designation: `${impulseClass(I)}${Math.round(burnTime ? I / burnTime : 0)}`,
    warnings,
  };
}
