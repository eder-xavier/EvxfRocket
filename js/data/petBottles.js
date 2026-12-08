/**
 * Garrafas PET comuns no Brasil (medidas típicas; variam com a marca — meça a sua!).
 * diameter: Ø externo do trecho cilíndrico; straightLength: comprimento útil cilíndrico;
 * wall: espessura média da parede no cilindro; mass: massa da garrafa vazia sem tampa.
 * Gargalo padrão PCO 1881 (refrigerante): rosca Ø ~27,4 mm, furo interno ~21,7 mm.
 */
export const PET_BOTTLES = [
  { id: 'pet-500', name: 'PET 500 mL (água)', volume: 0.0005, diameter: 0.064, straightLength: 0.11, totalLength: 0.205, wall: 0.00025, mass: 0.014 },
  { id: 'pet-600', name: 'PET 600 mL (refrigerante)', volume: 0.0006, diameter: 0.066, straightLength: 0.13, totalLength: 0.225, wall: 0.0003, mass: 0.021 },
  { id: 'pet-1500', name: 'PET 1,5 L', volume: 0.0015, diameter: 0.088, straightLength: 0.19, totalLength: 0.305, wall: 0.00032, mass: 0.035 },
  { id: 'pet-2000', name: 'PET 2 L (refrigerante)', volume: 0.002, diameter: 0.104, straightLength: 0.2, totalLength: 0.325, wall: 0.00035, mass: 0.046 },
  { id: 'pet-2500', name: 'PET 2,5 L', volume: 0.0025, diameter: 0.11, straightLength: 0.23, totalLength: 0.345, wall: 0.00035, mass: 0.054 },
];
export const NECK_PCO1881 = { threadOD: 0.0274, boreID: 0.0217 };
export const getBottle = (id) => PET_BOTTLES.find((b) => b.id === id);
