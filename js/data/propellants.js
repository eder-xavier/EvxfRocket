/**
 * Propelentes "candy" (nitrato de potássio + açúcar), razão O/F 65/35 em massa.
 * Fonte principal: Richard Nakka, Experimental Rocketry Web Site (nakka-rocketry.net):
 *   - Propriedades teóricas (PROPEP) e c* — páginas succhem/dexchem/sorbchem
 *   - Leis de queima r = a·P^n (r em mm/s, P em MPa), por faixa de pressão — bntest.html / burnrate.html
 * Os valores reais dependem de pureza, granulometria, umidade e método de preparo (fundido x prensado).
 */
export const PROPELLANTS = {
  KNSB: {
    id: 'KNSB',
    name: 'KNSB — Nitrato de potássio / Sorbitol (65/35)',
    composition: [{ name: 'Nitrato de potássio (KNO₃)', pct: 65 }, { name: 'Sorbitol (C₆H₁₄O₆)', pct: 35 }],
    densityIdeal: 1841, densityRatio: 0.95,
    cStar: 889, T0: 1600, molarMass: 39.9, k: 1.137, k2ph: 1.042,
    burnRate: [
      { pMin: 0.101, pMax: 0.807, a: 10.708, n: 0.625 },
      { pMin: 0.807, pMax: 1.503, a: 8.763, n: -0.314 },
      { pMin: 1.503, pMax: 3.792, a: 7.852, n: -0.013 },
      { pMin: 3.792, pMax: 7.033, a: 3.907, n: 0.535 },
      { pMin: 7.033, pMax: 10.67, a: 9.653, n: 0.064 },
    ],
    castTemp: '≈ 95–110 °C (funde sem caramelizar)',
    notes: 'Recomendado para iniciantes: funde a temperatura mais baixa e tem janela de trabalho maior, menos higroscópico que o KNSU. Grãos fundidos ficam um pouco plásticos.',
  },
  KNDX: {
    id: 'KNDX',
    name: 'KNDX — Nitrato de potássio / Dextrose (65/35)',
    composition: [{ name: 'Nitrato de potássio (KNO₃)', pct: 65 }, { name: 'Dextrose anidra', pct: 35 }],
    densityIdeal: 1879, densityRatio: 0.99,
    cStar: 891, T0: 1710, molarMass: 42.39, k: 1.131, k2ph: 1.043,
    burnRate: [
      { pMin: 0.103, pMax: 0.779, a: 8.875, n: 0.619 },
      { pMin: 0.779, pMax: 2.572, a: 7.553, n: -0.009 },
      { pMin: 2.572, pMax: 5.93, a: 3.841, n: 0.688 },
      { pMin: 5.93, pMax: 8.502, a: 17.2, n: -0.148 },
      { pMin: 8.502, pMax: 11.2, a: 4.775, n: 0.442 },
    ],
    castTemp: '≈ 135–145 °C (risco de caramelização)',
    notes: 'Mais energético que o KNSB, porém mais difícil de fundir e higroscópico.',
  },
  KNSU: {
    id: 'KNSU',
    name: 'KNSU — Nitrato de potássio / Sacarose (65/35)',
    composition: [{ name: 'Nitrato de potássio (KNO₃)', pct: 65 }, { name: 'Sacarose (açúcar refinado)', pct: 35 }],
    densityIdeal: 1889, densityRatio: 0.953,
    cStar: 918, T0: 1720, molarMass: 42.02, k: 1.133, k2ph: 1.044,
    burnRate: [{ pMin: 0, pMax: 100, a: 8.26, n: 0.319 }],
    castTemp: '≈ 185 °C — caramelização rápida; preferir sorbitol',
    notes: 'O "rocket candy" clássico. Ingredientes fáceis, mas a fusão é delicada e os grãos são frágeis e higroscópicos.',
  },
};

export const PROPELLANT_LIST = Object.values(PROPELLANTS);
export const getPropellant = (id) => PROPELLANTS[id] ?? PROPELLANTS.KNSB;
