/** Bases de lançamento comuns. length em m; railType afeta dica de guia necessária. */
export const LAUNCHERS = [
  { id: 'rod-3mm', name: 'Haste 3 mm (1/8") — 0,9 m', length: 0.9, guide: 'Guia (launch lug) Ø int. 3,5–4 mm', notes: 'Base de iniciante (estilo Porta-Pad), foguetes até ~150 g.' },
  { id: 'rod-5mm', name: 'Haste 5 mm (3/16") — 1,2 m', length: 1.2, guide: 'Guia Ø int. 5,5 mm', notes: 'Foguetes médios até ~500 g.' },
  { id: 'rod-6mm', name: 'Haste 6 mm (1/4") — 1,5 m', length: 1.5, guide: 'Guia Ø int. 6,5 mm', notes: '' },
  { id: 'rail-1010', name: 'Trilho 1010 — 1,5 m', length: 1.5, guide: 'Botões de trilho 1010', notes: 'Trilho de alumínio estrutural 10×10.' },
  { id: 'rail-1515', name: 'Trilho 1515 — 2 m', length: 2.0, guide: 'Botões de trilho 1515', notes: '' },
  { id: 'tube-pvc', name: 'Tubo lançador (PVC) — 1 m', length: 1.0, guide: 'Sem guia: o corpo desliza no tubo', notes: 'Comum em foguetes de garrafa PET/água.' },
  { id: 'custom', name: 'Personalizada', length: 1.0, guide: '', notes: 'Defina o comprimento manualmente.' },
];
export const getLauncher = (id) => LAUNCHERS.find((l) => l.id === id) ?? LAUNCHERS[0];
