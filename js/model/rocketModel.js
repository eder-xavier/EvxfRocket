import { getMaterial, getSurfaceMaterial } from '../data/materials.js';
import { noseRadius, shellMass, transitionRadius, finArea, finCentroid } from './geometry.js';

/**
 * Layout do foguete: posições absolutas (x a partir da ponta da coifa, metros).
 * Retorna peças externas (perfil) e todas as peças (inclui internas) com x/comprimento.
 */
export function layoutRocket(rocket) {
  const external = [];
  const parts = [];
  let x = 0;
  for (const comp of rocket.components) {
    const length = comp.length ?? 0;
    const ext = { comp, x, length, ...profileOf(comp) };
    external.push(ext);
    parts.push({ comp, parent: null, x, length, depth: 0 });
    for (const child of comp.children ?? []) {
      const cl = childLength(child);
      const cx = child.anchor === 'bottom' ? x + length - (child.position ?? 0) - cl : x + (child.position ?? 0);
      parts.push({ comp: child, parent: comp, x: cx, length: cl, depth: 1, parentExt: ext });
    }
    x += length;
  }
  const totalLength = x;
  const maxDiameter = Math.max(0.001, ...external.map((e) => 2 * Math.max(e.r1, e.r2)));
  /** Raio externo em x absoluto. */
  const radiusAt = (xa) => {
    for (const e of external) if (xa >= e.x && xa <= e.x + e.length) return e.rFn(xa - e.x);
    return 0;
  };
  return { external, parts, totalLength, maxDiameter, radiusAt };
}

function profileOf(c) {
  switch (c.type) {
    case 'nose': {
      const R = c.diameter / 2;
      return { r1: 0, r2: R, rFn: (x) => noseRadius(c.shape, x, c.length, R, c.shapeParam) };
    }
    case 'transition': {
      const r1 = c.foreDiameter / 2, r2 = c.aftDiameter / 2;
      return { r1, r2, rFn: (x) => transitionRadius(x, c.length, r1, r2) };
    }
    case 'body':
    default: {
      const R = (c.diameter ?? 0) / 2;
      return { r1: R, r2: R, rFn: () => R };
    }
  }
}

export function childLength(c) {
  switch (c.type) {
    case 'fins': return c.rootChord;
    case 'ring': return c.thickness;
    case 'parachute': case 'streamer': return c.packedLength;
    case 'rotor': return c.hubLength;
    case 'fastener': return fastenerLength(c);
    default: return c.length ?? 0;
  }
}

/** Raio interno do componente pai em x local (para anéis automáticos, desenho). */
export function innerRadiusOf(parentExt, xLocal) {
  const c = parentExt.comp;
  const r = parentExt.rFn(Math.min(Math.max(xLocal, 0), parentExt.length));
  return Math.max(0, r - (c.wallThickness ?? 0));
}

/** Comprimento axial ocupado por uma fixação (parafuso/rebite: a cabeça; fita/junta: a largura). */
export function fastenerLength(c) {
  switch (c.kind) {
    case 'screw': case 'rivet': return 2 * (c.size ?? 0.003);
    case 'tapeBand': case 'epoxyJoint': case 'zipTie': return c.size ?? 0.005;
    default: return c.length ?? 0.01;
  }
}

/**
 * Massa de uma fixação (kg). R = raio externo do pai no local; inner = raio interno.
 * Parafusos/rebites: haste + cabeça (×1,35); barras roscadas: + 2 porcas; fitas: 0,15 mm por volta;
 * junta de epóxi: filete triangular em volta; abraçadeiras: fita 2,5 × 1 mm; velcro: ≈ 2,5 mm de espessura.
 */
export function fastenerMass(c, R, inner) {
  if (c.includedInMass === false) return 0;
  const rho = getMaterial(c.material).density;
  const n = Math.max(1, c.count ?? 1);
  const d = c.size ?? 0.003, L = c.length ?? 0.01;
  const rod = (Math.PI / 4) * d * d;
  switch (c.kind) {
    case 'screw': return n * rod * L * rho * 1.35;
    case 'rivet': return n * rod * L * rho * 1.2;
    case 'threadedRod': return n * (rod * L + 2 * 1.37 * d ** 3) * rho;
    case 'standoff': return n * 0.866 * d * d * L * 0.6 * rho;
    case 'tapeBand': return n * 2 * Math.PI * R * d * 0.00015 * rho;
    case 'epoxyJoint': return 2 * Math.PI * R * (d * d) / 2 * rho;
    case 'zipTie': return n * (2 * Math.PI * Math.max(c.radialOffset || inner * 0.8, 0.002) + 0.03) * 0.0025 * 0.001 * rho;
    case 'velcro': return n * L * d * 0.0025 * rho;
    default: return 0;
  }
}

const tubeMass = (D, t, L, rho) => (Math.PI / 4) * (D * D - Math.max(0, D - 2 * t) ** 2) * L * rho;

/**
 * Massa e CG (x absoluto) de um componente posicionado.
 * @returns {{mass:number, cg:number}}
 */
export function componentMass(part) {
  const c = part.comp;
  let mass = 0, cgLocal = part.length / 2;
  switch (c.type) {
    case 'nose': {
      const m = getMaterial(c.material);
      const R = c.diameter / 2;
      const s = shellMass((x) => noseRadius(c.shape, x, c.length, R, c.shapeParam), c.length, c.wallThickness, m.density, c.fill ?? 0);
      const sl = c.shoulderLength ?? 0;
      const sm = sl > 0 ? tubeMass(c.diameter - 2 * c.wallThickness, c.wallThickness, sl, m.density) : 0;
      mass = s.mass + sm;
      cgLocal = mass > 0 ? (s.mass * s.cg + sm * (c.length + sl / 2)) / mass : c.length / 2;
      break;
    }
    case 'body':
      mass = tubeMass(c.diameter, c.wallThickness, c.length, getMaterial(c.material).density);
      break;
    case 'transition': {
      const r1 = c.foreDiameter / 2, r2 = c.aftDiameter / 2;
      const s = shellMass((x) => transitionRadius(x, c.length, r1, r2), c.length, c.wallThickness, getMaterial(c.material).density);
      // shellMass inclui as "tampas"? Não: integra apenas a casca lateral de revolução.
      mass = s.mass; cgLocal = s.cg;
      break;
    }
    case 'fins': {
      mass = c.count * finArea(c) * c.thickness * getMaterial(c.material).density;
      cgLocal = finCentroid(c).x;
      // aba que atravessa a parede (TTW) até o tubo-motor
      if (c.attachment === 'ttw' && c.tabDepth > 0) mass += c.count * c.rootChord * 0.84 * c.tabDepth * c.thickness * getMaterial(c.material).density;
      // filetes de epóxi dos dois lados da raiz: seção r²(1 − π/4)
      if (c.filletRadius > 0) mass += c.count * 2 * c.rootChord * c.filletRadius ** 2 * (1 - Math.PI / 4) * getMaterial('epoxy').density;
      break;
    }
    case 'fastener': {
      const xl = Math.max(0, part.x - part.parentExt.x);
      mass = fastenerMass(c, part.parentExt.rFn(Math.min(part.parentExt.length, xl)), innerRadiusOf(part.parentExt, xl));
      break;
    }
    case 'innerTube':
    case 'launchLug':
      mass = c.type === 'launchLug'
        ? (Math.PI / 4) * (c.diameter ** 2 - c.innerDiameter ** 2) * c.length * getMaterial(c.material).density
        : tubeMass(c.diameter, c.wallThickness, c.length, getMaterial(c.material).density);
      break;
    case 'ring': {
      const od = c.outerDiameter > 0 ? c.outerDiameter : 2 * innerRadiusOf(part.parentExt, part.x - part.parentExt.x);
      mass = (Math.PI / 4) * Math.max(0, od * od - c.innerDiameter ** 2) * c.thickness * getMaterial(c.material).density;
      break;
    }
    case 'mass':
      mass = c.mass;
      break;
    case 'parachute': {
      const canopy = (Math.PI / 4) * c.diameter ** 2 * getSurfaceMaterial(c.surfaceMaterial).areal;
      const lines = c.lineCount * c.diameter * 1.2 * 0.0006; // ~0,6 g/m por corda
      mass = canopy + lines;
      break;
    }
    case 'streamer':
      mass = c.stripLength * c.stripWidth * getSurfaceMaterial(c.surfaceMaterial).areal;
      break;
    case 'rotor': {
      const blades = c.bladeCount * c.bladeLength * c.bladeChord * c.bladeThickness * getMaterial(c.bladeMaterial).density;
      mass = blades + c.mechanismMass;
      // pás dobradas para trás a partir da articulação (topo do cubo)
      cgLocal = mass > 0 ? (blades * (c.bladeLength / 2) + c.mechanismMass * (c.hubLength / 2)) / mass : 0;
      break;
    }
    default:
      mass = 0;
  }
  if (c.massOverride != null && c.massOverride >= 0 && c.type !== 'mass') mass = c.massOverride;
  return { mass, cg: part.x + cgLocal };
}

/** Lista de massas de todos os componentes do foguete (sem motor). */
export function structureMasses(layout) {
  return layout.parts.map((p) => ({ id: p.comp.id, name: p.comp.name, type: p.comp.type, ...componentMass(p) }));
}

/** Combina itens {mass, cg} em total e CG. */
export function combine(items) {
  const mass = items.reduce((s, i) => s + i.mass, 0);
  const cg = mass > 0 ? items.reduce((s, i) => s + i.mass * i.cg, 0) / mass : 0;
  return { mass, cg };
}
