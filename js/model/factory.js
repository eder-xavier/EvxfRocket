import { uid } from '../core/ids.js';
import { COMPONENT_TYPES } from './componentTypes.js';
import { t } from '../i18n/i18n.js';

export const FORMAT = 'evxfrocket';
export const FORMAT_VERSION = 1;

export const DEFAULTS = {
  nose: { name: 'Coifa', shape: 'ogive', shapeParam: 0.5, length: 0.1, diameter: 0.025, wallThickness: 0.0012, fill: 0, shoulderLength: 0.02, material: 'petg', color: '#E8ECF2' },
  body: { name: 'Corpo', bottle: '', length: 0.3, diameter: 0.025, wallThickness: 0.0008, material: 'kraft-tube', color: '#16317A' },
  transition: { name: 'Transição', length: 0.03, foreDiameter: 0.025, aftDiameter: 0.02, wallThickness: 0.0012, material: 'petg', color: '#C9D1DC' },
  fins: { name: 'Aletas', count: 3, planform: 'trapezoidal', rootChord: 0.06, tipChord: 0.03, span: 0.04, sweep: 0.03, thickness: 0.003, profile: 'rounded', material: 'balsa', attachment: 'surface', filletRadius: 0, tabDepth: 0, rotation: 0, anchor: 'bottom', position: 0, color: '#0B1B47' },
  innerTube: { name: 'Tubo-motor', isMotorMount: true, length: 0.07, diameter: 0.0195, wallThickness: 0.0006, material: 'kraft-tube', motorRetention: 'friction', anchor: 'bottom', position: 0, color: '#A08B6A' },
  ring: { name: 'Anel de centragem', outerDiameter: 0, innerDiameter: 0.0195, thickness: 0.003, material: 'plywood', anchor: 'bottom', position: 0.005, color: '#B3A58C' },
  mass: { name: 'Massa', variant: '', mount: 'none', category: 'electronics', mass: 0.01, length: 0.03, diameter: 0.015, anchor: 'top', position: 0.01, color: '#434957' },
  parachute: { name: 'Paraquedas', diameter: 0.3, cd: 0.8, surfaceMaterial: 'ripstop', lineCount: 6, packedLength: 0.04, deployEvent: 'ejection', deployDelay: 0, deployTime: 5, deployAltitude: 50, anchor: 'top', position: 0.02, color: '#2A4C9C' },
  streamer: { name: 'Fita', stripLength: 0.8, stripWidth: 0.05, surfaceMaterial: 'mylar', packedLength: 0.03, deployEvent: 'ejection', deployDelay: 0, deployTime: 5, deployAltitude: 50, anchor: 'top', position: 0.02, color: '#A3A9B5' },
  rotor: { name: 'Rotor', bladeCount: 3, bladeLength: 0.15, bladeChord: 0.035, bladeThickness: 0.002, bladeMaterial: 'polionda', pitch: -6, deployAngle: 85, hubLength: 0.02, bladeShape: 'rounded', hingeType: 'printed', openingSpring: 'elastic', retention: 'burnWire', retentionAt: 0.85, mechanismMass: 0.006, cdDescent: 1.2, deployEvent: 'apogee', deployDelay: 0.5, deployTime: 5, deployAltitude: 50, anchor: 'top', position: 0, color: '#2A4C9C' },
  fastener: { name: 'Parafusos', kind: 'screw', count: 3, size: 0.003, length: 0.008, angle: 0, radialOffset: 0, material: 'steel', includedInMass: true, anchor: 'top', position: 0.01, color: '#8D94A1' },
  launchLug: { name: 'Guia', length: 0.035, diameter: 0.005, innerDiameter: 0.0039, material: 'kraft-tube', rotation: 0, anchor: 'bottom', position: 0.05, color: '#9AA5B4' },
};

/** Cria um componente do tipo indicado com valores padrão (SI). */
export function createComponent(type, overrides = {}) {
  if (!COMPONENT_TYPES[type]) throw new Error(t('Tipo de componente desconhecido: {type}', { type }));
  const comp = { id: uid(type.slice(0, 3)), type, massOverride: null, ...structuredClone(DEFAULTS[type]), ...overrides };
  if (COMPONENT_TYPES[type].external) comp.children ??= [];
  return comp;
}

/** Renova ids de um componente copiado (e filhos). */
export function reassignIds(comp) {
  comp.id = uid(comp.type.slice(0, 3));
  comp.children?.forEach(reassignIds);
  return comp;
}

export function defaultPropulsion() {
  return {
    type: 'commercial',
    overhang: 0.005,
    commercial: { motorId: 'estes-c6-5', delay: 5 },
    sugar: {
      propellant: 'KNSB',
      densityRatio: 0.95,
      grains: { count: 2, outerDiameter: 0.021, coreDiameter: 0.008, length: 0.032, inhibitOuter: true, inhibitEnds: false },
      casing: { material: 'kraft-tube', innerDiameter: 0.022, wallThickness: 0.0025, length: 0.1 },
      nozzle: { type: 'cd', throatDiameter: 0.0052, exitDiameter: 0.011, length: 0.016, material: 'bentonite', efficiency: 0.85 },
      bulkhead: { length: 0.012, material: 'bentonite' },
      combustionEfficiency: 0.95,
      igniter: 'skib',
      delayCharge: { enabled: false, delay: 4 },
    },
    water: { bottleVolume: 0.002, waterVolume: 0.0007, pressure: 6e5, nozzleDiameter: 0.0217, dischargeCoef: 0.92, bodyId: null },
  };
}

export function defaultSimulation() {
  return {
    launcherId: 'rod-3mm', railLength: 0.9, launchAngle: 5, windSpeed: 2, windDirection: 'headwind',
    siteAltitude: 0, temperature: 25, dt: 0.005, maxTime: 600,
  };
}

/** Projeto novo e mínimo (foguete Estes 18 mm genérico). */
export function createProject(name = 'Novo foguete') {
  const now = new Date().toISOString();
  const nose = createComponent('nose', { length: 0.07, diameter: 0.0248, material: 'pla', color: '#F3F5F8' });
  const body = createComponent('body', { length: 0.3, diameter: 0.0248, wallThickness: 0.0005, children: [] });
  body.children.push(
    createComponent('parachute', { diameter: 0.3, position: 0.03 }),
    createComponent('innerTube'),
    createComponent('ring', { position: 0.005 }),
    createComponent('ring', { position: 0.055 }),
    createComponent('fins'),
    createComponent('launchLug'),
  );
  return {
    format: FORMAT, version: FORMAT_VERSION,
    id: uid('prj'), name, description: '', createdAt: now, updatedAt: now,
    rocket: { name, finish: 'material', cdMultiplier: 1, components: [nose, body] },
    propulsion: defaultPropulsion(),
    simulation: defaultSimulation(),
    notes: '',
  };
}
