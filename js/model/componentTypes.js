import { MATERIALS, SURFACE_MATERIALS, materialsFor } from '../data/materials.js';
import { PET_BOTTLES } from '../data/petBottles.js';
import { NOSE_SHAPES } from './geometry.js';
import { MASS_VARIANTS } from '../views/parts3d.js';

/**
 * Catálogo de tipos de componente.
 * - external: faz parte do perfil externo (pilha nariz→cauda)
 * - childOf: tipos de pais aceitos (para componentes internos/anexados)
 * - fields: metadados para o editor de propriedades (gerado automaticamente)
 *   kind = unidade (ver core/units.js), type = number|select|color|checkbox|text
 *   group = seção do formulário; advanced = recolhido por padrão
 *   show(c) = visibilidade condicional; help = dica contextual
 */

const matOptions = (use) => () => materialsFor(use).map((m) => ({ value: m.id, label: m.name, group: m.category }));
const surfOptions = () => SURFACE_MATERIALS.map((m) => ({ value: m.id, label: m.name }));
const deployFields = [
  { key: 'deployEvent', label: 'Abrir em', type: 'select', group: 'Acionamento', options: () => [
    { value: 'apogee', label: 'Apogeu (altímetro/eletrônica)' },
    { value: 'ejection', label: 'Carga de ejeção do motor' },
    { value: 'altitude', label: 'Altitude na descida' },
    { value: 'timer', label: 'Tempo após decolagem' },
  ], help: 'Motores de açúcar caseiros normalmente não têm carga de ejeção: use eletrônica (apogeu/timer).' },
  { key: 'deployDelay', label: 'Atraso', kind: 'time', type: 'number', min: 0, step: 0.1, group: 'Acionamento', show: (c) => c.deployEvent !== 'timer' && c.deployEvent !== 'altitude' },
  { key: 'deployTime', label: 'Tempo', kind: 'time', type: 'number', min: 0, step: 0.1, group: 'Acionamento', show: (c) => c.deployEvent === 'timer' },
  { key: 'deployAltitude', label: 'Altitude', kind: 'lengthM', type: 'number', min: 0, step: 1, group: 'Acionamento', show: (c) => c.deployEvent === 'altitude' },
];
const placement = [
  { key: 'anchor', label: 'Referência', type: 'select', group: 'Posição', options: () => [
    { value: 'top', label: 'Topo do componente pai' }, { value: 'bottom', label: 'Base do componente pai' },
  ] },
  { key: 'position', label: 'Deslocamento', kind: 'length', type: 'number', step: 1, group: 'Posição', help: 'Distância a partir da referência escolhida.' },
];
const common = [
  { key: 'name', label: 'Nome', type: 'text', group: 'Geral' },
  { key: 'color', label: 'Cor', type: 'color', group: 'Aparência' },
];
const massOverride = { key: 'massOverride', label: 'Massa medida (sobrepõe cálculo)', kind: 'mass', type: 'number', min: 0, step: 0.1, nullable: true, group: 'Massa', help: 'Deixe vazio para calcular pela geometria e material. Pese a peça real para maior precisão.' };

export const COMPONENT_TYPES = {
  nose: {
    label: 'Coifa', icon: '▲', external: true,
    fields: [
      ...common,
      { key: 'shape', label: 'Formato', type: 'select', group: 'Forma', options: () => NOSE_SHAPES.map((s) => ({ value: s.id, label: s.name })) },
      { key: 'shapeParam', label: 'Expoente', kind: 'none', type: 'number', min: 0.1, max: 1, step: 0.05, group: 'Forma', show: (c) => c.shape === 'power' },
      { key: 'length', label: 'Comprimento', kind: 'length', type: 'number', min: 1, step: 1, group: 'Forma' },
      { key: 'diameter', label: 'Diâmetro da base', kind: 'length', type: 'number', min: 1, step: 0.5, group: 'Forma' },
      { key: 'wallThickness', label: 'Espessura da parede', kind: 'length', type: 'number', min: 0.1, step: 0.1, group: 'Construção' },
      { key: 'fill', label: 'Preenchimento interno', kind: 'percent', type: 'number', min: 0, max: 100, step: 5, group: 'Construção', help: 'Infill de impressão 3D (0 % = oca).' },
      { key: 'material', label: 'Material', type: 'select', group: 'Construção', options: matOptions('nose') },
      { key: 'shoulderLength', label: 'Comprimento do ombro', kind: 'length', type: 'number', min: 0, step: 1, group: 'Construção', advanced: true, help: 'Encaixe que entra no tubo seguinte.' },
      massOverride,
    ],
  },
  body: {
    label: 'Corpo (tubo)', icon: '▮', external: true,
    fields: [
      ...common,
      { key: 'bottle', label: 'Garrafa PET (preset)', type: 'select', group: 'Forma', options: () => [{ value: '', label: '— nenhum (tubo comum) —' }, ...PET_BOTTLES.map((b) => ({ value: b.id, label: b.name }))], help: 'Preenche diâmetro, parede e material com valores típicos. Meça sua garrafa!' },
      { key: 'length', label: 'Comprimento', kind: 'length', type: 'number', min: 1, step: 1, group: 'Forma' },
      { key: 'diameter', label: 'Diâmetro externo', kind: 'length', type: 'number', min: 1, step: 0.5, group: 'Forma' },
      { key: 'wallThickness', label: 'Espessura da parede', kind: 'length', type: 'number', min: 0.05, step: 0.05, group: 'Construção' },
      { key: 'material', label: 'Material', type: 'select', group: 'Construção', options: matOptions('body') },
      massOverride,
    ],
  },
  transition: {
    label: 'Transição', icon: '⏢', external: true,
    fields: [
      ...common,
      { key: 'length', label: 'Comprimento', kind: 'length', type: 'number', min: 1, step: 1, group: 'Forma' },
      { key: 'foreDiameter', label: 'Diâmetro dianteiro', kind: 'length', type: 'number', min: 0, step: 0.5, group: 'Forma' },
      { key: 'aftDiameter', label: 'Diâmetro traseiro', kind: 'length', type: 'number', min: 0, step: 0.5, group: 'Forma' },
      { key: 'wallThickness', label: 'Espessura da parede', kind: 'length', type: 'number', min: 0.1, step: 0.1, group: 'Construção' },
      { key: 'material', label: 'Material', type: 'select', group: 'Construção', options: matOptions('transition') },
      massOverride,
    ],
  },
  fins: {
    label: 'Aletas', icon: '◣', childOf: ['body', 'transition'],
    fields: [
      ...common,
      { key: 'count', label: 'Quantidade', kind: 'integer', type: 'number', min: 1, max: 8, step: 1, group: 'Forma' },
      { key: 'planform', label: 'Formato', type: 'select', group: 'Forma', options: () => [
        { value: 'trapezoidal', label: 'Trapezoidal / delta' }, { value: 'elliptical', label: 'Elíptica' },
      ] },
      { key: 'rootChord', label: 'Corda da raiz', kind: 'length', type: 'number', min: 1, step: 1, group: 'Forma' },
      { key: 'tipChord', label: 'Corda da ponta', kind: 'length', type: 'number', min: 0, step: 1, group: 'Forma', show: (c) => c.planform !== 'elliptical' },
      { key: 'span', label: 'Altura (envergadura)', kind: 'length', type: 'number', min: 1, step: 1, group: 'Forma' },
      { key: 'sweep', label: 'Enflechamento do bordo de ataque', kind: 'length', type: 'number', step: 1, group: 'Forma', show: (c) => c.planform !== 'elliptical', help: 'Distância axial entre o bordo de ataque na raiz e na ponta.' },
      { key: 'thickness', label: 'Espessura', kind: 'length', type: 'number', min: 0.2, step: 0.1, group: 'Construção' },
      { key: 'profile', label: 'Perfil da borda', type: 'select', group: 'Construção', options: () => [
        { value: 'square', label: 'Reto (sem lixar)' }, { value: 'rounded', label: 'Arredondado' }, { value: 'airfoil', label: 'Aerofólio' },
      ] },
      { key: 'material', label: 'Material', type: 'select', group: 'Construção', options: matOptions('fins') },
      { key: 'attachment', label: 'Fixação no corpo', type: 'select', group: 'Fixação', options: () => [
        { value: 'surface', label: 'Colada na superfície' }, { value: 'slots', label: 'Encaixada em fendas (fin can impresso)' }, { value: 'ttw', label: 'Através da parede (TTW) até o tubo-motor' },
      ], help: 'TTW: a aleta tem uma aba que atravessa o corpo e é colada no tubo-motor — a fixação mais forte.' },
      { key: 'tabDepth', label: 'Profundidade da aba', kind: 'length', type: 'number', min: 0, step: 0.5, group: 'Fixação', show: (c) => c.attachment === 'ttw' || c.attachment === 'slots', help: 'Quanto a aleta entra no corpo. Na TTW, a massa da aba é somada.' },
      { key: 'filletRadius', label: 'Filete de cola (raio)', kind: 'length', type: 'number', min: 0, step: 0.5, group: 'Fixação', help: 'Cordão de epóxi nos dois lados da raiz. A massa do epóxi é somada.' },
      { key: 'rotation', label: 'Rotação angular', kind: 'angle', type: 'number', step: 5, group: 'Posição', advanced: true },
      ...placement,
      massOverride,
    ],
  },
  innerTube: {
    label: 'Tubo interno / tubo-motor', icon: '▯', childOf: ['body', 'nose', 'transition'],
    fields: [
      ...common,
      { key: 'isMotorMount', label: 'É o suporte do motor', type: 'checkbox', group: 'Geral' },
      { key: 'motorRetention', label: 'Retenção do motor', type: 'select', group: 'Geral', show: (c) => c.isMotorMount, options: () => [
        { value: 'friction', label: 'Atrito (fita crepe no motor)' }, { value: 'hook', label: 'Gancho metálico' },
        { value: 'tape', label: 'Fita envolvendo motor e tubo' }, { value: 'screwCap', label: 'Tampa rosqueada (retentor)' },
      ], help: 'Impede que o motor seja ejetado para trás. Só aparece no desenho; a massa não é somada (use uma Fixação se quiser contá-la).' },
      { key: 'length', label: 'Comprimento', kind: 'length', type: 'number', min: 1, step: 1, group: 'Forma' },
      { key: 'diameter', label: 'Diâmetro externo', kind: 'length', type: 'number', min: 1, step: 0.5, group: 'Forma' },
      { key: 'wallThickness', label: 'Espessura da parede', kind: 'length', type: 'number', min: 0.1, step: 0.1, group: 'Construção' },
      { key: 'material', label: 'Material', type: 'select', group: 'Construção', options: matOptions('tube') },
      ...placement,
      massOverride,
    ],
  },
  ring: {
    label: 'Anel de centragem / antepara', icon: '◎', childOf: ['body', 'nose', 'transition'],
    fields: [
      ...common,
      { key: 'outerDiameter', label: 'Diâmetro externo (0 = automático)', kind: 'length', type: 'number', min: 0, step: 0.5, group: 'Forma' },
      { key: 'innerDiameter', label: 'Diâmetro interno (0 = antepara)', kind: 'length', type: 'number', min: 0, step: 0.5, group: 'Forma' },
      { key: 'thickness', label: 'Espessura', kind: 'length', type: 'number', min: 0.5, step: 0.5, group: 'Forma' },
      { key: 'material', label: 'Material', type: 'select', group: 'Construção', options: matOptions('ring') },
      ...placement,
      massOverride,
    ],
  },
  mass: {
    label: 'Massa (eletrônica, lastro…)', icon: '■', childOf: ['body', 'nose', 'transition'],
    fields: [
      ...common,
      { key: 'category', label: 'Tipo', type: 'select', group: 'Geral', options: () => [
        { value: 'electronics', label: 'Eletrônica / altímetro' }, { value: 'battery', label: 'Bateria' },
        { value: 'ballast', label: 'Lastro' }, { value: 'payload', label: 'Carga útil' }, { value: 'mechanism', label: 'Mecanismo' }, { value: 'other', label: 'Outro' },
      ] },
      { key: 'variant', label: 'Modelo 3D', type: 'select', group: 'Geral', options: () => MASS_VARIANTS.map((v) => ({ value: v.id, label: v.label })), help: 'Define a forma real da peça na vista 3D (placa, bateria, servo, olhal…). Não altera a massa.' },
      { key: 'mount', label: 'Fixação', type: 'select', group: 'Geral', options: () => [
        { value: 'none', label: 'Solta / não mostrar' }, { value: 'sled', label: 'Trenó (placa + barras roscadas)' }, { value: 'zipTie', label: 'Abraçadeiras' },
        { value: 'velcro', label: 'Velcro' }, { value: 'screws', label: 'Parafusos na parede' }, { value: 'glue', label: 'Cola quente / epóxi' }, { value: 'foam', label: 'Espuma (encaixe)' },
      ], help: 'Como a peça fica presa dentro do corpo. Aparece no raio-X; a massa já está incluída no valor da peça.' },
      { key: 'mass', label: 'Massa', kind: 'mass', type: 'number', min: 0, step: 0.5, group: 'Massa' },
      { key: 'length', label: 'Comprimento', kind: 'length', type: 'number', min: 1, step: 1, group: 'Forma' },
      { key: 'diameter', label: 'Diâmetro', kind: 'length', type: 'number', min: 1, step: 1, group: 'Forma' },
      ...placement,
    ],
  },
  parachute: {
    label: 'Paraquedas', icon: '☂', childOf: ['body', 'nose'], recovery: true,
    fields: [
      ...common,
      { key: 'diameter', label: 'Diâmetro do velame', kind: 'length', type: 'number', min: 10, step: 10, group: 'Forma' },
      { key: 'cd', label: 'Coef. de arrasto (Cd)', kind: 'none', type: 'number', min: 0.2, max: 2.5, step: 0.05, group: 'Forma', help: 'Plano/hexagonal ≈ 0,75; cúpula ≈ 1,3–1,5.' },
      { key: 'surfaceMaterial', label: 'Tecido', type: 'select', group: 'Construção', options: surfOptions },
      { key: 'lineCount', label: 'Nº de cordas', kind: 'integer', type: 'number', min: 3, step: 1, group: 'Construção' },
      { key: 'packedLength', label: 'Comprimento dobrado', kind: 'length', type: 'number', min: 5, step: 1, group: 'Construção', advanced: true },
      ...deployFields,
      ...placement,
      massOverride,
    ],
  },
  streamer: {
    label: 'Fita (streamer)', icon: '〰', childOf: ['body', 'nose'], recovery: true,
    fields: [
      ...common,
      { key: 'stripLength', label: 'Comprimento da fita', kind: 'length', type: 'number', min: 50, step: 10, group: 'Forma' },
      { key: 'stripWidth', label: 'Largura da fita', kind: 'length', type: 'number', min: 5, step: 5, group: 'Forma' },
      { key: 'surfaceMaterial', label: 'Material', type: 'select', group: 'Construção', options: surfOptions },
      { key: 'packedLength', label: 'Comprimento dobrado', kind: 'length', type: 'number', min: 5, step: 1, group: 'Construção', advanced: true },
      ...deployFields,
      ...placement,
      massOverride,
    ],
  },
  rotor: {
    label: 'Rotor de autorrotação', icon: '✢', childOf: ['body', 'nose', 'transition'], recovery: true,
    fields: [
      ...common,
      { key: 'bladeCount', label: 'Nº de pás', kind: 'integer', type: 'number', min: 2, max: 6, step: 1, group: 'Pás' },
      { key: 'bladeLength', label: 'Comprimento da pá', kind: 'length', type: 'number', min: 20, step: 5, group: 'Pás', help: 'Pás articuladas no cubo, dobradas ao longo do corpo na subida.' },
      { key: 'bladeChord', label: 'Corda da pá', kind: 'length', type: 'number', min: 5, step: 1, group: 'Pás' },
      { key: 'bladeThickness', label: 'Espessura da pá', kind: 'length', type: 'number', min: 0.3, step: 0.1, group: 'Pás' },
      { key: 'bladeMaterial', label: 'Material das pás', type: 'select', group: 'Pás', options: matOptions('rotor') },
      { key: 'bladeShape', label: 'Formato da pá', type: 'select', group: 'Pás', options: () => [
        { value: 'rounded', label: 'Ponta arredondada' }, { value: 'rect', label: 'Retangular' }, { value: 'tapered', label: 'Afilada' },
      ] },
      { key: 'pitch', label: 'Passo (ângulo) das pás', kind: 'angle', type: 'number', min: -20, max: 20, step: 0.5, group: 'Pás', help: 'Passo negativo pequeno (≈ −4° a −8°) favorece a autorrotação.' },
      { key: 'deployAngle', label: 'Ângulo de abertura', kind: 'angle', type: 'number', min: 45, max: 110, step: 1, group: 'Pás', help: '90° = pás horizontais. Um leve diedro (≈ 80–85°) dá estabilidade.' },
      { key: 'hubLength', label: 'Comprimento do cubo', kind: 'length', type: 'number', min: 5, step: 1, group: 'Cubo' },
      { key: 'hingeType', label: 'Dobradiça', type: 'select', group: 'Mecanismo', options: () => [
        { value: 'printed', label: 'Impressa com pino de aço' }, { value: 'tape', label: 'Fita (dobradiça viva)' },
      ], help: 'Cada pá gira num pino preso a uma base colada no colar do rotor.' },
      { key: 'openingSpring', label: 'Abertura', type: 'select', group: 'Mecanismo', options: () => [
        { value: 'elastic', label: 'Elástico (gancho acima da dobradiça)' }, { value: 'torsion', label: 'Mola de torção no pino' }, { value: 'none', label: 'Só pelo vento' },
      ], help: 'O que empurra as pás para fora quando a trava solta.' },
      { key: 'retention', label: 'Trava na subida', type: 'select', group: 'Mecanismo', options: () => [
        { value: 'burnWire', label: 'Laço de náilon + fio de queima' }, { value: 'servoPin', label: 'Pinos puxados por servo' }, { value: 'none', label: 'Sem trava' },
      ], help: 'O laço de linha prende as pás dobradas; no apogeu o nicromo aquece e corta a linha.' },
      { key: 'retentionAt', label: 'Posição do laço (fração da pá)', kind: 'none', type: 'number', min: 0.3, max: 1, step: 0.05, group: 'Mecanismo', show: (c) => c.retention !== 'none' },
      { key: 'mechanismMass', label: 'Massa do mecanismo (dobradiças, elásticos, trava)', kind: 'mass', type: 'number', min: 0, step: 0.5, group: 'Mecanismo' },
      { key: 'cdDescent', label: 'Cd efetivo do disco', kind: 'none', type: 'number', min: 0.5, max: 2, step: 0.05, group: 'Desempenho', help: 'Coeficiente de arrasto referido à área do disco do rotor. Autorrotação típica: 1,0–1,4.' },
      ...deployFields,
      ...placement,
      massOverride,
    ],
  },
  fastener: {
    label: 'Fixação (parafusos, fitas, colas)', icon: '⊕', childOf: ['body', 'nose', 'transition'],
    fields: [
      ...common,
      { key: 'kind', label: 'Tipo', type: 'select', group: 'Geral', options: () => [
        { value: 'screw', label: 'Parafusos' }, { value: 'rivet', label: 'Rebites' }, { value: 'threadedRod', label: 'Barra roscada + porcas' },
        { value: 'standoff', label: 'Espaçadores (standoffs)' }, { value: 'tapeBand', label: 'Fita em volta (emenda)' }, { value: 'epoxyJoint', label: 'Junta de epóxi' },
        { value: 'zipTie', label: 'Abraçadeiras' }, { value: 'velcro', label: 'Velcro' },
      ] },
      { key: 'count', label: 'Quantidade', kind: 'integer', type: 'number', min: 1, max: 24, step: 1, group: 'Forma', help: 'Parafusos, rebites e barras são distribuídos em volta do corpo. Na fita, é o nº de voltas.' },
      { key: 'size', label: 'Diâmetro / largura', kind: 'length', type: 'number', min: 0.5, step: 0.5, group: 'Forma', help: 'Parafuso M3 = 3 mm. Para fita, junta ou abraçadeira, é a largura.' },
      { key: 'length', label: 'Comprimento', kind: 'length', type: 'number', min: 1, step: 1, group: 'Forma', show: (c) => !['tapeBand', 'epoxyJoint', 'zipTie'].includes(c.kind) },
      { key: 'radialOffset', label: 'Distância do eixo', kind: 'length', type: 'number', min: 0, step: 0.5, group: 'Forma', show: (c) => ['threadedRod', 'standoff', 'zipTie'].includes(c.kind), help: '0 = automático.' },
      { key: 'angle', label: 'Ângulo do primeiro', kind: 'angle', type: 'number', step: 5, group: 'Forma' },
      { key: 'material', label: 'Material', type: 'select', group: 'Construção', options: matOptions('fastener') },
      { key: 'includedInMass', label: 'Somar a massa ao foguete', type: 'checkbox', group: 'Massa', help: 'Desmarque se a massa já está em outra peça (por exemplo, numa massa medida).' },
      ...placement,
      massOverride,
    ],
  },
  launchLug: {
    label: 'Guia de lançamento', icon: '═', childOf: ['body'],
    fields: [
      ...common,
      { key: 'length', label: 'Comprimento', kind: 'length', type: 'number', min: 5, step: 1, group: 'Forma' },
      { key: 'diameter', label: 'Diâmetro externo', kind: 'length', type: 'number', min: 2, step: 0.5, group: 'Forma' },
      { key: 'innerDiameter', label: 'Diâmetro interno', kind: 'length', type: 'number', min: 1, step: 0.5, group: 'Forma' },
      { key: 'material', label: 'Material', type: 'select', group: 'Construção', options: matOptions('lug') },
      { key: 'rotation', label: 'Rotação angular', kind: 'angle', type: 'number', step: 5, group: 'Posição', advanced: true },
      ...placement,
      massOverride,
    ],
  },
};

export const EXTERNAL_TYPES = Object.entries(COMPONENT_TYPES).filter(([, t]) => t.external).map(([k]) => k);
export const CHILD_TYPES = Object.entries(COMPONENT_TYPES).filter(([, t]) => t.childOf).map(([k]) => k);
export const isRecovery = (type) => !!COMPONENT_TYPES[type]?.recovery;
export { MATERIALS };
