import { revolutionProps, finArea } from '../model/geometry.js';
import { getMaterial, FINISHES } from '../data/materials.js';

/**
 * Modelo de arrasto por componentes (subsônico), inspirado no método do OpenRocket (S. Niskanen, 2009):
 * atrito superficial + pressão da coifa + arrasto de base + bordas das aletas + protuberâncias.
 * Retorna uma função cd(mach, reynolds, thrusting) referida a Aref.
 */
export function buildDragModel(project, layout, motorDiameter = 0) {
  const rocket = project.rocket;
  const dRef = layout.maxDiameter;
  const Aref = (Math.PI / 4) * dRef * dRef;
  const L = Math.max(layout.totalLength, 0.01);
  const finish = FINISHES.find((f) => f.id === rocket.finish);

  let bodyWet = 0, roughSum = 0, roughW = 0;
  let nosePressure = 0;
  for (const e of layout.external) {
    const props = revolutionProps(e.rFn, e.length, 60);
    bodyWet += props.area;
    const mat = getMaterial(e.comp.material);
    const rough = finish?.roughness ?? mat.roughness;
    roughSum += rough * props.area; roughW += props.area;
    if (e.comp.type === 'nose' && e.comp.shape === 'conical') {
      const phi = Math.atan(e.r2 / e.length);
      nosePressure += 0.8 * Math.sin(phi) ** 2 * ((Math.PI * e.r2 * e.r2) / Aref);
    }
  }
  const last = layout.external[layout.external.length - 1];
  const baseArea = last ? Math.PI * last.r2 * last.r2 : 0;
  const motorArea = (Math.PI / 4) * motorDiameter * motorDiameter;

  let finWet = 0, finLE = 0, finTE = 0, protrusion = 0;
  for (const p of layout.parts) {
    const c = p.comp;
    if (c.type === 'fins') {
      const area = finArea(c);
      const meanChord = area / Math.max(c.span, 1e-4);
      finWet += 2 * c.count * area * (1 + (2 * c.thickness) / Math.max(meanChord, 1e-4));
      const front = c.count * c.thickness * c.span;
      const le = { square: 0.85, rounded: 0.12, airfoil: 0.02 }[c.profile] ?? 0.12;
      const te = { square: 1, rounded: 0.5, airfoil: 0 }[c.profile] ?? 0.5;
      finLE += (le * front) / Aref;
      finTE += (te * front) / Aref;
      const mat = getMaterial(c.material);
      roughSum += (finish?.roughness ?? mat.roughness) * area; roughW += area;
    } else if (c.type === 'launchLug') {
      protrusion += (1.2 * (Math.PI / 4) * (c.diameter ** 2 - c.innerDiameter ** 2) + 0.4 * (Math.PI / 4) * c.diameter ** 2 * 0.3) / Aref;
    } else if (c.type === 'rotor') {
      // pás dobradas sobre o corpo durante a subida
      finWet += c.bladeCount * c.bladeLength * c.bladeChord;
      protrusion += (0.9 * c.bladeCount * c.bladeThickness * c.bladeChord) / Aref;
    }
  }
  const roughness = roughW > 0 ? roughSum / roughW : 20e-6;
  const fB = L / dRef;
  const mult = rocket.cdMultiplier ?? 1;

  /** @param {number} M Mach  @param {number} Re Reynolds pelo comprimento  @param {boolean} thrusting */
  function cd(M, Re, thrusting) {
    let Cf;
    if (Re < 1e4) Cf = 1.48e-2;
    else {
      const turb = 1 / (1.5 * Math.log(Re) - 5.6) ** 2;
      const rough = 0.032 * Math.pow(roughness / L, 0.2);
      Cf = Math.max(turb, rough);
    }
    Cf *= 1 - 0.1 * Math.min(M, 0.9) ** 2;
    const friction = (Cf * ((1 + 1 / (2 * fB)) * bodyWet + finWet)) / Aref;
    const baseCd = 0.12 + 0.13 * M * M;
    const effBase = thrusting ? Math.max(0, baseArea - motorArea) : baseArea;
    const base = (baseCd * effBase) / Aref;
    const fins = finLE * (1 + (M * M) / 4) + finTE * baseCd;
    return mult * (friction + nosePressure + base + fins + protrusion);
  }
  return { cd, Aref, dRef, roughness, parts: { bodyWet, finWet, baseArea, nosePressure, finLE, finTE, protrusion } };
}
