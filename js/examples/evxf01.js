import { createComponent, defaultPropulsion, defaultSimulation, FORMAT, FORMAT_VERSION } from '../model/factory.js';
import { uid } from '../core/ids.js';

/**
 * Evxf-01 — Foguete de garrafa PET 600 mL, motor KNSB caseiro, recuperação por rotor de autorrotação.
 * Detalhes de projeto e construção: docs/08-projeto-evxf01-pet-rotor.md
 */
export function createEvxf01(variant = 'knsb') {
  const now = new Date().toISOString();
  const D = 0.066; // Ø da garrafa PET 600 mL (meça a sua)

  const nose = createComponent('nose', {
    name: 'Coifa ogival (PETG)', shape: 'ogive', length: 0.15, diameter: D, wallThickness: 0.0012, fill: 0,
    shoulderLength: 0.02, material: 'petg', color: '#F3F5F8',
  });
  nose.children.push(
    createComponent('mass', { name: 'Altímetro: Arduino Nano + BMP280 + MOSFET', variant: 'flightComputer', mount: 'sled', category: 'electronics', mass: 0.016, length: 0.045, diameter: 0.022, anchor: 'bottom', position: 0.01, color: '#434957' }),
    createComponent('mass', { name: 'Bateria LiPo 1S 300 mAh + chave', variant: 'lipo', mount: 'zipTie', category: 'battery', mass: 0.011, length: 0.03, diameter: 0.02, anchor: 'bottom', position: -0.012, color: '#7E8593' }),
  );

  const collar = createComponent('body', {
    name: 'Colar do rotor (PETG)', length: 0.03, diameter: D, wallThickness: 0.0016, material: 'petg', color: '#0B1B47',
  });
  collar.children.push(
    createComponent('rotor', {
      name: 'Rotor de autorrotação (3 pás)', bladeCount: 3, bladeLength: 0.18, bladeChord: 0.04, bladeThickness: 0.002,
      bladeMaterial: 'polionda', pitch: -6, deployAngle: 85, hubLength: 0.03, bladeShape: 'rounded', hingeType: 'printed', openingSpring: 'elastic', retention: 'burnWire', retentionAt: 0.85, mechanismMass: 0.009, cdDescent: 1.2,
      deployEvent: 'apogee', deployDelay: 0.5, anchor: 'top', position: 0, color: '#2A4C9C',
    }),
    // fixações: massa já embutida nas massas medidas das peças (não altera os 255 g do projeto)
    createComponent('fastener', { name: 'Parafusos M3 coifa ↔ colar', kind: 'screw', count: 3, size: 0.003, length: 0.006, angle: 30, material: 'steel', includedInMass: false, anchor: 'top', position: 0.004, color: '#8D94A1' }),
    createComponent('mass', { name: 'Trava por fio de queima (nicromo + linha)', variant: 'burnWire', mount: 'screws', category: 'mechanism', mass: 0.003, length: 0.01, diameter: 0.02, anchor: 'top', position: 0.01, color: '#8E2F3F' }),
  );

  const bottle = createComponent('body', {
    name: 'Corpo: 2 garrafas PET 600 mL emendadas', bottle: 'pet-600', length: 0.26, diameter: D, wallThickness: 0.0003,
    material: 'pet-bottle', color: '#C3CAD8',
  });
  bottle.children.push(
    createComponent('fastener', { name: 'Fita isolante na emenda das garrafas', kind: 'tapeBand', count: 2, size: 0.03, material: 'tape-pvc', includedInMass: false, anchor: 'top', position: 0.115, color: '#262A33' }),
    createComponent('innerTube', { name: 'Luva de emenda (PETG)', isMotorMount: false, length: 0.04, diameter: D - 0.0007, wallThickness: 0.001, material: 'petg', anchor: 'top', position: 0.11, color: '#C9D1DC' }),
  );

  const tail = createComponent('body', {
    name: 'Cauda / fin-can (PETG)', length: 0.095, diameter: D, wallThickness: 0.0012, material: 'petg', color: '#16317A',
  });
  const mountOD = variant === 'estes' ? 0.0258 : 0.0310;
  const mountWall = variant === 'estes' ? 0.0009 : 0.00125;
  tail.children.push(
    createComponent('fastener', { name: 'Junta de epóxi garrafa ↔ fin-can', kind: 'epoxyJoint', size: 0.004, material: 'epoxy', includedInMass: false, anchor: 'top', position: 0, color: '#D9B77A' }),
    createComponent('innerTube', { name: 'Tubo-motor (papelão kraft)', isMotorMount: true, motorRetention: 'tape', length: 0.1, diameter: mountOD, wallThickness: mountWall, material: 'kraft-tube', anchor: 'bottom', position: 0, color: '#A08B6A' }),
    createComponent('ring', { name: 'Anel de centragem traseiro (compensado 3 mm)', outerDiameter: 0, innerDiameter: mountOD, thickness: 0.003, material: 'plywood', anchor: 'bottom', position: 0.002, color: '#C9D1DC' }),
    createComponent('ring', { name: 'Anel de centragem dianteiro (compensado 3 mm)', outerDiameter: 0, innerDiameter: mountOD, thickness: 0.003, material: 'plywood', anchor: 'bottom', position: 0.085, color: '#C9D1DC' }),
    createComponent('fins', { name: 'Aletas (polionda 3 mm)', count: 3, planform: 'trapezoidal', rootChord: 0.1, tipChord: 0.055, span: 0.08, sweep: 0.1, thickness: 0.003, profile: 'square', material: 'polionda', attachment: 'slots', tabDepth: 0.003, anchor: 'bottom', position: 0, color: '#0B1B47' }),
    createComponent('launchLug', { name: 'Guia de lançamento (canudo rígido)', length: 0.05, diameter: 0.0065, innerDiameter: 0.0056, material: 'pp', anchor: 'bottom', position: 0.02, color: '#9AA5B4' }),
  );

  const propulsion = defaultPropulsion();
  propulsion.overhang = 0.005;
  if (variant === 'estes') {
    propulsion.type = 'commercial';
    propulsion.commercial = { motorId: 'estes-e12-4', delay: 4 };
  } else {
    propulsion.type = 'sugar';
    // parede de 3 mm: fator de segurança > 3 com Kn ≈ 130–145 (Pc máx ≈ 1,7 MPa)
    propulsion.sugar.casing = { material: 'kraft-tube', innerDiameter: 0.022, wallThickness: 0.003, length: 0.1 };
  }

  const simulation = { ...defaultSimulation(), launcherId: 'rod-5mm', railLength: 1.2, launchAngle: 5, windSpeed: 3, windDirection: 'headwind', temperature: 28 };
  const name = variant === 'estes' ? 'Evxf-01T (teste com Estes E12)' : 'Evxf-01 — PET + KNSB + rotor';
  return {
    format: FORMAT, version: FORMAT_VERSION, id: uid('prj'), name,
    description: variant === 'estes'
      ? 'Versão de validação do Evxf-01 com motor comercial Estes E12-4 (24 mm) para testar o rotor antes do motor caseiro.'
      : 'Foguete com corpo de garrafa PET 600 mL, motor caseiro KNSB (65/35) em tubo de papelão kraft e rotor de autorrotação acionado por altímetro no apogeu.',
    createdAt: now, updatedAt: now,
    rocket: { name, finish: 'material', cdMultiplier: 1.1, components: [nose, collar, bottle, tail] },
    propulsion, simulation,
    notes: 'Veja docs/08-projeto-evxf01-pet-rotor.md para materiais, construção e segurança.',
  };
}
