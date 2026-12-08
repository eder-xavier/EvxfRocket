import { createProject, createComponent } from '../model/factory.js';
import { createEvxf01 } from './evxf01.js';

/** Foguete de água com garrafa PET 2 L (corpo invertido, gargalo como bocal). */
function createWaterRocket() {
  const p = createProject('Foguete de água PET 2 L');
  const D = 0.104;
  const nose = createComponent('nose', { name: 'Coifa (topo de garrafa PET)', shape: 'elliptical', length: 0.12, diameter: D, wallThickness: 0.0004, material: 'pet-bottle', shoulderLength: 0.03, color: '#2A4C9C' });
  nose.children.push(createComponent('mass', { name: 'Massa de nariz (massinha)', category: 'ballast', mass: 0.1, length: 0.025, diameter: 0.045, anchor: 'top', position: 0.05, color: '#7E8593' }));
  const payload = createComponent('body', { name: 'Compartimento do paraquedas (PET)', bottle: 'pet-2000', length: 0.12, diameter: D, wallThickness: 0.00035, material: 'pet-bottle', color: '#C3CAD8' });
  payload.children.push(createComponent('parachute', { name: 'Paraquedas (sacola plástica)', diameter: 0.6, cd: 0.8, surfaceMaterial: 'plastic-bag', deployEvent: 'apogee', deployDelay: 0, position: 0.01, color: '#2A4C9C' }));
  const tank = createComponent('body', { name: 'Garrafa pressurizada 2 L', bottle: 'pet-2000', length: 0.3, diameter: D, wallThickness: 0.00035, material: 'pet-bottle', color: '#2A4C9C' });
  tank.children.push(createComponent('fins', { name: 'Aletas (polionda)', count: 4, rootChord: 0.16, tipChord: 0.08, span: 0.11, sweep: 0.1, thickness: 0.003, material: 'polionda', profile: 'square', color: '#0B1B47' }));
  const transition = createComponent('transition', { name: 'Ombro + gargalo da garrafa', length: 0.07, foreDiameter: D, aftDiameter: 0.028, wallThickness: 0.0006, material: 'pet-bottle', color: '#2A4C9C' });
  p.rocket.components = [nose, payload, tank, transition];
  p.rocket.cdMultiplier = 1.1;
  p.propulsion.type = 'water';
  p.propulsion.water = { bottleVolume: 0.002, waterVolume: 0.0007, pressure: 5e5, nozzleDiameter: 0.0217, dischargeCoef: 0.92, bodyId: tank.id };
  p.simulation = { ...p.simulation, launcherId: 'tube-pvc', railLength: 1.0, launchAngle: 10, windSpeed: 2 };
  p.description = 'Foguete de água clássico de feira de ciências: garrafa PET 2 L invertida, 700 mL de água a 5 bar, paraquedas de sacola acionado no apogeu (mecanismo de abertura por gravidade/timer).';
  return p;
}

function createClassic() {
  const p = createProject('Mini foguete 18 mm (Estes C6)');
  p.description = 'Mini foguete clássico de tubo de papelão 25 mm, coifa impressa em PLA, 3 aletas de balsa e motor Estes C6-5 com paraquedas de 30 cm.';
  return p;
}

export const EXAMPLES = [
  { id: 'evxf01', name: 'Evxf-01 — PET + KNSB + rotor', description: 'Projeto de referência: 2 garrafas PET 600 mL, motor caseiro KNSB e rotor de autorrotação.', create: () => createEvxf01('knsb') },
  { id: 'evxf01t', name: 'Evxf-01T — teste com Estes E12', description: 'Mesmo foguete com motor comercial, para validar o rotor antes do motor caseiro.', create: () => createEvxf01('estes') },
  { id: 'classic', name: 'Mini foguete 18 mm (C6)', description: 'Foguete simples de papelão com motor Estes C6-5 e paraquedas.', create: createClassic },
  { id: 'water', name: 'Foguete de água PET 2 L', description: 'Propulsão por água e ar comprimido (bomba de bicicleta).', create: createWaterRocket },
];
