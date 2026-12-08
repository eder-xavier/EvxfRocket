/**
 * Banco de materiais.
 * density: kg/m³ (para chapas corrugadas/espumas é a densidade EFETIVA do painel)
 * tensile: resistência à tração aproximada (MPa) à temperatura ambiente
 * maxTemp: temperatura aproximada de amolecimento/uso contínuo (°C)
 * roughness: rugosidade superficial equivalente (m), usada no arrasto de atrito
 * uses: onde o material costuma ser aplicado (filtra listas na UI)
 * Valores típicos de literatura/fabricantes; variam com lote, impressão e umidade.
 */
export const MATERIALS = [
  // ---- Filamentos de impressão 3D (peças impressas: densidade do plástico; use parede/preenchimento)
  { id: 'pla', name: 'PLA (impressão 3D)', category: 'Filamento 3D', density: 1240, tensile: 50, maxTemp: 55, roughness: 60e-6, uses: ['nose', 'body', 'fins', 'ring', 'tube', 'transition', 'lug', 'rotor', 'fastener'], notes: 'Fácil de imprimir; amolece ~55 °C — evite perto do motor e sol forte no carro.' },
  { id: 'petg', name: 'PETG (impressão 3D)', category: 'Filamento 3D', density: 1270, tensile: 50, maxTemp: 75, roughness: 60e-6, uses: ['nose', 'body', 'fins', 'ring', 'tube', 'transition', 'lug', 'rotor', 'fastener'], notes: 'Mais tenaz e resistente ao calor que o PLA. Boa escolha geral.' },
  { id: 'abs', name: 'ABS (impressão 3D)', category: 'Filamento 3D', density: 1040, tensile: 40, maxTemp: 95, roughness: 60e-6, uses: ['nose', 'body', 'fins', 'ring', 'tube', 'transition', 'lug', 'rotor'], notes: 'Resiste ao calor; empena na impressão sem câmara fechada.' },
  { id: 'asa', name: 'ASA (impressão 3D)', category: 'Filamento 3D', density: 1070, tensile: 45, maxTemp: 95, roughness: 60e-6, uses: ['nose', 'body', 'fins', 'ring', 'tube', 'transition', 'lug'], notes: 'Semelhante ao ABS, resistente a UV.' },
  { id: 'nylon', name: 'Nylon PA (impressão 3D)', category: 'Filamento 3D', density: 1140, tensile: 60, maxTemp: 120, roughness: 60e-6, uses: ['nose', 'body', 'fins', 'ring', 'tube', 'transition', 'fastener'], notes: 'Muito tenaz; absorve umidade.' },
  { id: 'tpu', name: 'TPU flexível (impressão 3D)', category: 'Filamento 3D', density: 1210, tensile: 35, maxTemp: 80, roughness: 80e-6, uses: ['nose', 'ring'], notes: 'Flexível: bom para pontas de coifa que absorvem impacto.' },

  // ---- Plásticos comuns
  { id: 'pet-bottle', name: 'PET (garrafa)', category: 'Plástico', density: 1380, tensile: 100, maxTemp: 70, roughness: 2e-6, uses: ['body', 'nose', 'transition', 'fins'], notes: 'PET biorientado da garrafa: liso e resistente; deforma com calor (>70 °C).' },
  { id: 'pvc', name: 'PVC rígido (cano)', category: 'Plástico', density: 1400, tensile: 48, maxTemp: 60, roughness: 5e-6, uses: ['body', 'tube', 'casing', 'ring', 'lug'], notes: 'ATENÇÃO como invólucro de motor: frágil, estilhaça em fragmentos cortantes e perde resistência acima de ~60 °C.' },
  { id: 'pp', name: 'Polipropileno (PP)', category: 'Plástico', density: 900, tensile: 30, maxTemp: 100, roughness: 5e-6, uses: ['fins', 'ring', 'rotor'], notes: '' },
  { id: 'polionda', name: 'Polionda (PP corrugado 2–3 mm)', category: 'Plástico', density: 170, tensile: 8, maxTemp: 100, roughness: 10e-6, uses: ['fins', 'rotor'], notes: 'Vendido em papelarias; leve, impermeável e fácil de cortar. Densidade efetiva da chapa.' },
  { id: 'hips', name: 'Poliestireno (PS/HIPS chapa)', category: 'Plástico', density: 1050, tensile: 25, maxTemp: 80, roughness: 5e-6, uses: ['fins', 'ring', 'rotor'], notes: '' },
  { id: 'acrylic', name: 'Acrílico (PMMA)', category: 'Plástico', density: 1180, tensile: 70, maxTemp: 85, roughness: 1e-6, uses: ['fins', 'ring'], notes: '' },

  // ---- Madeiras
  { id: 'balsa', name: 'Balsa', category: 'Madeira', density: 160, tensile: 12, maxTemp: 150, roughness: 60e-6, uses: ['fins', 'nose', 'ring', 'rotor'], notes: 'Clássica para aletas; selar com cola/verniz. Lixe o bordo de ataque arredondado.' },
  { id: 'basswood', name: 'Tília / pinho leve', category: 'Madeira', density: 450, tensile: 40, maxTemp: 150, roughness: 60e-6, uses: ['fins', 'nose', 'ring'], notes: '' },
  { id: 'plywood', name: 'Compensado 3 mm', category: 'Madeira', density: 630, tensile: 30, maxTemp: 150, roughness: 60e-6, uses: ['fins', 'ring'], notes: 'Muito robusto para aletas e anéis de centragem.' },
  { id: 'mdf', name: 'MDF', category: 'Madeira', density: 750, tensile: 15, maxTemp: 150, roughness: 100e-6, uses: ['ring', 'fins'], notes: 'Pesado; bom para anéis/bulkheads.' },

  // ---- Papel
  { id: 'kraft-tube', name: 'Tubo de papelão kraft espiralado', category: 'Papel', density: 800, tensile: 20, maxTemp: 150, roughness: 60e-6, uses: ['body', 'tube', 'casing', 'ring'], notes: 'Tubo de motor clássico: falha rasgando, sem estilhaços. Resistência varia muito com o fabricante.' },
  { id: 'cardstock', name: 'Papel cartão / cartolina', category: 'Papel', density: 700, tensile: 15, maxTemp: 150, roughness: 60e-6, uses: ['body', 'fins', 'ring', 'transition', 'nose'], notes: '' },
  { id: 'cardboard', name: 'Papelão (caixa)', category: 'Papel', density: 150, tensile: 3, maxTemp: 150, roughness: 150e-6, uses: ['fins', 'ring'], notes: 'Densidade efetiva do papelão ondulado.' },

  // ---- Espumas
  { id: 'xps', name: 'Depron / XPS', category: 'Espuma', density: 40, tensile: 0.5, maxTemp: 75, roughness: 60e-6, uses: ['fins', 'nose', 'rotor'], notes: '' },
  { id: 'eps', name: 'Isopor (EPS)', category: 'Espuma', density: 20, tensile: 0.2, maxTemp: 75, roughness: 200e-6, uses: ['nose'], notes: '' },
  { id: 'eva', name: 'EVA', category: 'Espuma', density: 120, tensile: 2, maxTemp: 70, roughness: 100e-6, uses: ['nose', 'fins'], notes: 'Bom para pontas de coifa macias.' },

  // ---- Compósitos e metais
  { id: 'g10', name: 'Fibra de vidro (G10/FR4)', category: 'Compósito', density: 1850, tensile: 300, maxTemp: 140, roughness: 5e-6, uses: ['fins', 'body', 'tube', 'casing', 'ring'], notes: '' },
  { id: 'cf', name: 'Fibra de carbono', category: 'Compósito', density: 1600, tensile: 600, maxTemp: 120, roughness: 5e-6, uses: ['fins', 'body', 'tube', 'rotor'], notes: '' },
  { id: 'al6063', name: 'Alumínio 6063 (tubo comercial)', category: 'Metal', density: 2700, tensile: 150, maxTemp: 200, roughness: 2e-6, uses: ['body', 'tube', 'casing', 'ring', 'fastener'], notes: 'Tubos de serralheria; falha dúctil (abaulamento), preferível a PVC para invólucros.' },
  { id: 'steel', name: 'Aço carbono', category: 'Metal', density: 7850, tensile: 350, maxTemp: 400, roughness: 5e-6, uses: ['casing', 'ring', 'fastener'], notes: '' },

  { id: 'brass', name: 'Latão', category: 'Metal', density: 8500, tensile: 300, maxTemp: 400, roughness: 2e-6, uses: ['fastener', 'ring'], notes: 'Pinos, bornes e insertos roscados; não enferruja.' },

  // ---- Fitas e fixadores flexíveis (espessura considerada no cálculo de massa)
  { id: 'tape-masking', name: 'Fita crepe', category: 'Fita', density: 900, tensile: 5, maxTemp: 90, roughness: 60e-6, uses: ['fastener'], notes: 'Ajuste do motor por atrito e emendas leves; perde aderência com umidade.' },
  { id: 'tape-pvc', name: 'Fita isolante (PVC)', category: 'Fita', density: 1300, tensile: 15, maxTemp: 80, roughness: 10e-6, uses: ['fastener'], notes: 'Estica e veda; boa para emendas de garrafa e para prender o motor.' },
  { id: 'tape-alu', name: 'Fita de alumínio', category: 'Fita', density: 1800, tensile: 40, maxTemp: 120, roughness: 5e-6, uses: ['fastener'], notes: 'Reflete calor; útil perto do bocal.' },
  { id: 'tape-kapton', name: 'Fita Kapton (poliimida)', category: 'Fita', density: 1420, tensile: 70, maxTemp: 260, roughness: 5e-6, uses: ['fastener'], notes: 'Resiste ao calor do fio de queima e do motor.' },
  { id: 'velcro', name: 'Velcro (gancho e laço)', category: 'Fita', density: 200, tensile: 5, maxTemp: 80, roughness: 200e-6, uses: ['fastener'], notes: 'Permite tirar a bateria/eletrônica; use com abraçadeira para não soltar no impacto.' },

  // ---- Cerâmicos / moldáveis (bocais e tampões)
  { id: 'bentonite', name: 'Argila bentonita prensada', category: 'Moldável', density: 1600, tensile: 2, maxTemp: 1000, roughness: 200e-6, uses: ['nozzle', 'bulkhead'], notes: 'Bocal/tampão clássico de motores de papel (areia sanitária de bentonita moída).' },
  { id: 'plaster', name: 'Gesso', category: 'Moldável', density: 1200, tensile: 1, maxTemp: 800, roughness: 200e-6, uses: ['nozzle', 'bulkhead'], notes: 'Racha com choque térmico; inferior à bentonita.' },
  { id: 'epoxy', name: 'Epóxi', category: 'Moldável', density: 1150, tensile: 50, maxTemp: 80, roughness: 10e-6, uses: ['bulkhead', 'ring', 'fastener'], notes: '' },
];

/** Materiais de superfície para recuperação (areal: kg/m²). */
export const SURFACE_MATERIALS = [
  { id: 'ripstop', name: 'Nylon ripstop', areal: 0.045, notes: 'Padrão para paraquedas.' },
  { id: 'plastic-bag', name: 'Sacola plástica (PEBD)', areal: 0.025, notes: 'Barato; rasga com facilidade.' },
  { id: 'tnt', name: 'TNT (não-tecido)', areal: 0.04, notes: '' },
  { id: 'mylar', name: 'Mylar (manta térmica)', areal: 0.02, notes: 'Ótimo para fitas (streamers): brilhante, fácil de achar.' },
  { id: 'crepe', name: 'Papel crepom', areal: 0.03, notes: 'Fitas para foguetes pequenos.' },
];

const byId = new Map(MATERIALS.map((m) => [m.id, m]));
const surfById = new Map(SURFACE_MATERIALS.map((m) => [m.id, m]));

/** @returns {typeof MATERIALS[number]} */
export function getMaterial(id) {
  return byId.get(id) ?? byId.get('petg');
}
export function getSurfaceMaterial(id) {
  return surfById.get(id) ?? surfById.get('ripstop');
}
export function materialsFor(use) {
  return MATERIALS.filter((m) => m.uses.includes(use));
}

/** Acabamentos superficiais (sobrepõem a rugosidade do material se definidos). */
export const FINISHES = [
  { id: 'material', name: 'Do material', roughness: null },
  { id: 'polished', name: 'Polido', roughness: 2e-6 },
  { id: 'smooth-paint', name: 'Pintura lisa', roughness: 20e-6 },
  { id: 'regular-paint', name: 'Pintura comum', roughness: 60e-6 },
  { id: 'unfinished', name: 'Sem acabamento', roughness: 150e-6 },
  { id: 'rough', name: 'Áspero', roughness: 500e-6 },
];
