/**
 * Geometria de corpos de revolução (coifas, transições, tubos).
 * Todas as funções usam SI e x medido a partir da ponta (frente) do componente.
 */

export const NOSE_SHAPES = [
  { id: 'ogive', name: 'Ogiva tangente' },
  { id: 'conical', name: 'Cônica' },
  { id: 'parabolic', name: 'Parabólica' },
  { id: 'elliptical', name: 'Elíptica' },
  { id: 'power', name: 'Série de potência' },
  { id: 'haack', name: 'Von Kármán (Haack)' },
];

/**
 * Raio de uma coifa em x (0 = ponta, L = base).
 * @param {string} shape @param {number} x @param {number} L @param {number} R @param {number} [param]
 */
export function noseRadius(shape, x, L, R, param = 0.5) {
  if (x <= 0) return 0;
  if (x >= L) return R;
  const u = x / L;
  switch (shape) {
    case 'conical': return R * u;
    case 'parabolic': return R * (2 * u - u * u);
    case 'elliptical': return R * Math.sqrt(1 - (1 - u) * (1 - u));
    case 'power': return R * Math.pow(u, Math.max(0.1, Math.min(1, param)));
    case 'haack': {
      const th = Math.acos(1 - 2 * u);
      return (R / Math.sqrt(Math.PI)) * Math.sqrt(th - Math.sin(2 * th) / 2);
    }
    case 'ogive':
    default: {
      const rho = (R * R + L * L) / (2 * R);
      return Math.sqrt(Math.max(0, rho * rho - (L - x) * (L - x))) + R - rho;
    }
  }
}

/**
 * Integra propriedades de um sólido de revolução de perfil r(x), 0..L.
 * Retorna volume, área lateral (molhada), centroide do volume e da superfície.
 */
export function revolutionProps(rFn, L, n = 120) {
  let volume = 0, vMoment = 0, area = 0, aMoment = 0;
  const dx = L / n;
  let rPrev = rFn(0);
  for (let i = 1; i <= n; i++) {
    const x0 = (i - 1) * dx, x1 = i * dx;
    const r1 = rFn(x1);
    const xm = (x0 + x1) / 2;
    // tronco de cone
    const dV = (Math.PI * dx * (rPrev * rPrev + rPrev * r1 + r1 * r1)) / 3;
    const slant = Math.hypot(dx, r1 - rPrev);
    const dA = Math.PI * (rPrev + r1) * slant;
    volume += dV; vMoment += dV * xm;
    area += dA; aMoment += dA * xm;
    rPrev = r1;
  }
  return {
    volume,
    area,
    volumeCentroid: volume > 0 ? vMoment / volume : L / 2,
    areaCentroid: area > 0 ? aMoment / area : L / 2,
  };
}

/**
 * Massa e CG de uma casca de revolução com espessura t (aproximação de casca fina,
 * mas limitada ao sólido se t ≥ raio). fill = fração de preenchimento interno (0..1) para peças impressas.
 */
export function shellMass(rFn, L, t, density, fill = 0) {
  const outer = revolutionProps(rFn, L);
  const inner = revolutionProps((x) => Math.max(0, rFn(x) - t), L);
  const shellVol = Math.max(0, outer.volume - inner.volume);
  const infillVol = inner.volume * fill;
  const mass = (shellVol + infillVol) * density;
  const cg = mass > 0
    ? ((outer.volume * outer.volumeCentroid - inner.volume * inner.volumeCentroid) + infillVol * inner.volumeCentroid) / (shellVol + infillVol)
    : L / 2;
  return { mass, cg, outer };
}

/** Raio de uma transição cônica (x desde a extremidade dianteira). */
export const transitionRadius = (x, L, r1, r2) => r1 + ((r2 - r1) * Math.min(Math.max(x, 0), L)) / L;

/** Área de uma aleta (planta). */
export function finArea(f) {
  if (f.planform === 'elliptical') return (Math.PI / 4) * f.rootChord * f.span;
  return 0.5 * (f.rootChord + f.tipChord) * f.span;
}

/** Contorno 2D da aleta: pontos [x(ao longo do corpo, a partir do bordo de ataque da raiz), y(altura)] */
export function finOutline(f, n = 24) {
  if (f.planform === 'elliptical') {
    const pts = [];
    for (let i = 0; i <= n; i++) {
      const a = Math.PI - (i / n) * Math.PI; // de trás para frente pela parte de cima
      pts.push([f.rootChord / 2 + (f.rootChord / 2) * Math.cos(a), f.span * Math.sin(a)]);
    }
    return pts.reverse();
  }
  return [[0, 0], [f.sweep, f.span], [f.sweep + f.tipChord, f.span], [f.rootChord, 0]];
}

/** Centroide da área da aleta (x a partir do bordo de ataque da raiz, y a partir da raiz). */
export function finCentroid(f) {
  if (f.planform === 'elliptical') return { x: f.rootChord / 2, y: (4 * f.span) / (3 * Math.PI) };
  const { rootChord: cr, tipChord: ct, span: s, sweep: xs } = f;
  const A = 0.5 * (cr + ct) * s;
  if (A <= 0) return { x: cr / 2, y: 0 };
  const y = (s * (cr + 2 * ct)) / (3 * (cr + ct));
  // x do centroide: integra a corda média ao longo da envergadura
  const x = (cr * cr + cr * ct + ct * ct + xs * (cr + 2 * ct)) / (3 * (cr + ct));
  return { x, y };
}
