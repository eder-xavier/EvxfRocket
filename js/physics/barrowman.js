import { revolutionProps } from '../model/geometry.js';

/**
 * Centro de pressão pelo método de Barrowman (subsônico, ângulo de ataque pequeno).
 * Corpos de revolução (coifa/transições): CNα = 2(A₂−A₁)/Aref, Xcp = x + (L·A₂ − V)/(A₂ − A₁).
 * Aletas: CNα = K·4N(s/d)² / (1 + √(1 + (2Lf/(Cr+Ct))²)), K = 1 + R/(s+R).
 * Referência: J. Barrowman, "The Practical Calculation of the Aerodynamic Characteristics of Slender Finned Vehicles" (1967).
 */
const MULTI_FIN = { 5: 0.948, 6: 0.913, 7: 0.854, 8: 0.81 };

export function finTerms(f, R, dRef, xLE) {
  const N = f.count;
  const s = f.span;
  let cr = f.rootChord, ct = f.tipChord, xs = f.sweep;
  if (f.planform === 'elliptical') { ct = 0; xs = cr / 2; }
  const midSweep = xs + ct / 2 - cr / 2;
  const Lf = Math.sqrt(s * s + midSweep * midSweep);
  const K = 1 + R / (s + R);
  const nFactor = N <= 4 ? 1 : (MULTI_FIN[N] ?? 0.8);
  const cn = (K * nFactor * 4 * N * (s / dRef) ** 2) / (1 + Math.sqrt(1 + ((2 * Lf) / (cr + ct)) ** 2));
  const xcpLocal = f.planform === 'elliptical'
    ? 0.288 * cr
    : (xs / 3) * ((cr + 2 * ct) / (cr + ct)) + (1 / 6) * ((cr + ct) - (cr * ct) / (cr + ct));
  return { cn: N >= 1 ? cn : 0, xcp: xLE + xcpLocal };
}

/** @param {ReturnType<import('../model/rocketModel.js').layoutRocket>} layout */
export function computeCP(layout) {
  const dRef = layout.maxDiameter;
  const Aref = (Math.PI / 4) * dRef * dRef;
  const terms = [];
  for (const e of layout.external) {
    const A1 = Math.PI * e.r1 * e.r1, A2 = Math.PI * e.r2 * e.r2;
    if (Math.abs(A2 - A1) < 1e-12 || e.length <= 0) continue;
    const V = revolutionProps(e.rFn, e.length, 80).volume;
    terms.push({ id: e.comp.id, name: e.comp.name, cn: (2 * (A2 - A1)) / Aref, xcp: e.x + (e.length * A2 - V) / (A2 - A1) });
  }
  for (const p of layout.parts) {
    if (p.comp.type !== 'fins' || !p.parentExt) continue;
    const R = p.parentExt.rFn(Math.max(0, Math.min(p.parentExt.length, p.x - p.parentExt.x + p.length / 2)));
    const t = finTerms(p.comp, R, dRef, p.x);
    terms.push({ id: p.comp.id, name: p.comp.name, ...t });
  }
  const cnTotal = terms.reduce((s, t) => s + t.cn, 0);
  const cp = cnTotal > 0 ? terms.reduce((s, t) => s + t.cn * t.xcp, 0) / cnTotal : 0;
  return { cp, cnAlpha: cnTotal, terms, dRef, Aref };
}
