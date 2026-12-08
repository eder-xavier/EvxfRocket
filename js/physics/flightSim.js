import { atmosphere, gravity } from './atmosphere.js';
import { analyzeRocket } from './analysis.js';
import { deg2rad } from '../core/mathUtils.js';
import { t as tr } from '../i18n/i18n.js';

/**
 * Simulação de voo 2D (plano vertical alcance × altitude), modelo de ponto-massa com RK4.
 * - Fase no trilho: movimento restrito à direção da base.
 * - Voo livre: o eixo do foguete acompanha o vento relativo (cata-vento ideal, válido para foguetes estáveis).
 * - Recuperação: soma Cd·A do dispositivo aberto (abertura linear em OPEN_TIME).
 */
const OPEN_TIME = 0.4;

export function simulateFlight(project, overrides = {}) {
  const sim = { ...project.simulation, ...overrides };
  const an = analyzeRocket(project);
  const motor = an.motor;
  if (!motor) throw new Error('Configure um motor antes de simular.');
  const site = { siteAltitude: sim.siteAltitude, temperature: sim.temperature };
  const theta = deg2rad(sim.launchAngle);
  const railDir = [Math.sin(theta), Math.cos(theta)];
  const windX = (sim.windDirection === 'tailwind' ? 1 : -1) * (sim.windSpeed ?? 0);
  const railLength = sim.railLength;
  const dtPowered = Math.min(sim.dt ?? 0.005, 0.005);
  const dtCoast = 0.01;
  const maxTime = sim.maxTime ?? 600;
  const L = an.layout.totalLength;

  const recov = an.recovery.map((r) => ({ ...r, deployedAt: null }));
  const deployTimeFor = (r, ctx) => {
    const c = r.comp;
    switch (c.deployEvent) {
      case 'ejection': return motor.ejectionDelay != null ? motor.burnTime + motor.ejectionDelay : null;
      case 'timer': return ctx.t >= c.deployTime ? ctx.t : null;
      case 'altitude': return ctx.apogeeTime != null && ctx.z <= c.deployAltitude ? ctx.t : null;
      case 'apogee':
      default: return ctx.apogeeTime != null ? ctx.apogeeTime + (c.deployDelay ?? 0) : null;
    }
  };

  const massAt = (t) => an.dry.mass + motor.propRemaining(t);
  const recoveryCdA = (t) => recov.reduce((s, r) => (r.deployedAt != null && t >= r.deployedAt ? s + r.CdA * Math.min(1, (t - r.deployedAt) / OPEN_TIME) : s), 0);

  let onRail = true;
  let lastDir = railDir.slice();
  let anyDeployed = false;

  /** Derivadas do estado [x, z, vx, vz] */
  function deriv(t, s) {
    const [x, z, vx, vz] = s;
    const atm = atmosphere(z, site);
    const m = massAt(t);
    const T = motor.thrustAt(t);
    const g = gravity(z);
    if (onRail) {
      const v = vx * railDir[0] + vz * railDir[1];
      const M = Math.abs(v) / atm.a;
      const cd = an.drag.cd(M, (Math.abs(v) * L) / atm.nu, T > 0);
      const D = 0.5 * atm.rho * v * v * cd * an.Aref;
      let a = (T - D) / m - g * railDir[1];
      if (v <= 0 && a < 0) a = 0; // ainda preso na base
      return { d: [vx, vz, a * railDir[0], a * railDir[1]], T, D, cd, M, m, a };
    }
    const vrx = vx - windX, vrz = vz;
    const vr = Math.hypot(vrx, vrz);
    let dir = lastDir;
    if (vr > 0.5) dir = [vrx / vr, vrz / vr];
    const M = vr / atm.a;
    const cd = an.drag.cd(M, (vr * L) / atm.nu, T > 0);
    const CdA = cd * an.Aref + recoveryCdA(t);
    const D = 0.5 * atm.rho * vr * vr * CdA;
    const thrustDir = anyDeployed ? [0, 0] : dir;
    const ax = (T * thrustDir[0] - (vr > 1e-9 ? D * (vrx / vr) : 0)) / m;
    const az = (T * thrustDir[1] - (vr > 1e-9 ? D * (vrz / vr) : 0)) / m - g;
    return { d: [vx, vz, ax, az], T, D, cd, M, m, a: Math.hypot(ax, az + g) };
  }

  const add = (s, k, h) => s.map((v, i) => v + k[i] * h);
  let t = 0;
  let s = [0, 0, 0, 0];
  const samples = [];
  const events = [];
  const ctx = { t: 0, z: 0, apogeeTime: null };
  let railExit = null, burnoutLogged = false, maxV = 0, maxMach = 0, maxAcc = 0, apogee = 0, apogeeT = 0, apogeeX = 0;
  let liftoffT = null, landed = false, prevVz = 0;
  let sampleCounter = 0;

  events.push({ t: 0, type: 'ignition', label: 'Ignição' });
  while (t < maxTime) {
    const dt = t < motor.burnTime + 0.2 || onRail ? dtPowered : dtCoast;
    const k1 = deriv(t, s);
    const k2 = deriv(t + dt / 2, add(s, k1.d, dt / 2));
    const k3 = deriv(t + dt / 2, add(s, k2.d, dt / 2));
    const k4 = deriv(t + dt, add(s, k3.d, dt));
    const ns = s.map((v, i) => v + (dt / 6) * (k1.d[i] + 2 * k2.d[i] + 2 * k3.d[i] + k4.d[i]));
    t += dt;
    s = ns;
    const [x, z, vx, vz] = s;
    const v = Math.hypot(vx, vz);
    if (liftoffT == null && v > 0.01) { liftoffT = t; events.push({ t, type: 'liftoff', label: 'Decolagem' }); }
    if (onRail) {
      const dist = x * railDir[0] + z * railDir[1];
      if (dist >= railLength) {
        onRail = false;
        railExit = { t, v };
        events.push({ t, type: 'railExit', label: tr('Saída da base ({v} m/s)', { v: v.toFixed(1) }), z, v });
      } else if (liftoffT == null && t > motor.burnTime) {
        events.push({ t, type: 'fail', label: 'Não decolou: empuxo insuficiente' });
        break;
      }
    } else {
      const vrx = vx - windX;
      const vr = Math.hypot(vrx, vz);
      if (vr > 0.5) lastDir = [vrx / vr, vz / vr];
    }
    if (!burnoutLogged && t >= motor.burnTime) {
      burnoutLogged = true;
      events.push({ t, type: 'burnout', label: 'Fim da queima', z, v });
    }
    if (z > apogee) { apogee = z; apogeeT = t; apogeeX = x; }
    if (ctx.apogeeTime == null && liftoffT != null && !onRail && prevVz > 0 && vz <= 0) {
      ctx.apogeeTime = t;
      events.push({ t, type: 'apogee', label: 'Apogeu', z, v });
    }
    prevVz = vz;
    ctx.t = t; ctx.z = z;
    for (const r of recov) {
      if (r.deployedAt != null) continue;
      const when = deployTimeFor(r, ctx);
      if (when != null && t >= when) {
        r.deployedAt = t;
        anyDeployed = true;
        events.push({ t, type: 'deploy', label: tr('Abertura: {name}', { name: tr(r.name) }), z, v, id: r.id });
        if (onRail) onRail = false;
      }
    }
    const k = deriv(t, s);
    maxV = Math.max(maxV, v);
    maxMach = Math.max(maxMach, k.M);
    maxAcc = Math.max(maxAcc, k.a);
    // amostragem: densa na propulsão, mais esparsa depois (desempenho dos gráficos)
    sampleCounter++;
    if (t < motor.burnTime + 0.3 || sampleCounter % 3 === 0) {
      samples.push({ t, x, z, vx, vz, v, a: k.a, mach: k.M, thrust: k.T, drag: k.D, mass: k.m, cd: k.cd });
    }
    if (liftoffT != null && z < 0 && t > 0.1) {
      landed = true;
      events.push({ t, type: 'landing', label: 'Pouso', z: 0, v });
      break;
    }
  }

  const last = samples[samples.length - 1] ?? { t: 0, x: 0, v: 0 };
  const deployEvents = events.filter((e) => e.type === 'deploy');
  const optimalDelay = Math.max(0, apogeeT - motor.burnTime);
  const warnings = [...an.warnings];
  if (railExit && railExit.v < 10) warnings.push({ level: 'error', msg: tr('Velocidade na saída da base {v} m/s (< 10 m/s): voo instável com vento. Use base mais longa ou motor mais forte.', { v: railExit.v.toFixed(1) }) });
  else if (railExit && railExit.v < 15) warnings.push({ level: 'warn', msg: tr('Velocidade na saída da base {v} m/s: recomenda-se ≥ 15 m/s.', { v: railExit.v.toFixed(1) }) });
  for (const r of recov) {
    if (r.deployedAt == null) warnings.push({ level: 'error', msg: tr('"{name}" não abriu durante o voo (verifique o acionamento).', { name: r.name }) });
  }
  const dep = deployEvents[0];
  if (dep && dep.v > 25) warnings.push({ level: 'warn', msg: tr('Abertura a {v} m/s: alto risco de dano. Ajuste o atraso para mais perto do apogeu (ideal ≈ {optimalDelay} s após a queima).', { v: dep.v.toFixed(1), optimalDelay: optimalDelay.toFixed(1) }) });
  if (an.stability < 0.5) warnings.push({ level: 'warn', msg: 'Com margem de estabilidade tão baixa o modelo de ponto-massa não é confiável: o foguete real pode girar descontrolado.' });

  // velocidade de descida: média nos últimos 2 s
  const tail = samples.filter((p) => p.t > last.t - 2);
  const descentRate = tail.length ? tail.reduce((sum, p) => sum + Math.abs(p.vz), 0) / tail.length : 0;

  return {
    analysis: an, motor, samples, events, landed,
    summary: {
      apogee, apogeeTime: apogeeT, apogeeRange: apogeeX,
      maxVelocity: maxV, maxMach, maxAcceleration: maxAcc,
      railExitVelocity: railExit?.v ?? 0,
      burnoutAltitude: events.find((e) => e.type === 'burnout')?.z ?? 0,
      flightTime: last.t, landingRange: last.x, landingDistance: Math.abs(last.x),
      descentRate, deployVelocity: dep?.v ?? null, deployAltitude: dep?.z ?? null,
      optimalDelay, liftoffMass: an.liftoff.mass, stability: an.stability,
    },
    warnings,
  };
}

/** Varre ângulos de lançamento (graus) e retorna apogeu e alcance para cada um. */
export function sweepLaunchAngle(project, angles = [0, 5, 10, 15, 20, 25, 30]) {
  return angles.map((a) => {
    const r = simulateFlight(project, { launchAngle: a });
    return { angle: a, apogee: r.summary.apogee, range: r.summary.landingRange, apogeeRange: r.summary.apogeeRange };
  });
}
