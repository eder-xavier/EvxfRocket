import { getMaterial, getSurfaceMaterial } from '../data/materials.js';
import { getBottle } from '../data/petBottles.js';
import { getPropellant } from '../data/propellants.js';
import { MASS_VARIANTS, variantOf, WIRED, BRAINS } from '../views/parts3d.js';
import { innerRadiusOf } from './rocketModel.js';
import { NOSE_SHAPES } from './geometry.js';
import { t } from '../i18n/i18n.js';

/**
 * Lista de materiais (BOM) para construir o foguete modelado.
 * Cada linha: { group, name, qty, unit, spec, from }.
 * - group: seção da lista; unit: 'un' | 'g' | 'cm' | 'm' | 'cm²' | 'mL'
 * - spec: medidas/observação; from: peça(s) do projeto que usam o item
 * Linhas iguais (mesmo grupo, nome, unidade e especificação) são somadas.
 * As quantidades de matéria-prima incluem margem de perda (impressão +10 %, chapas +20 %, fitas +10 %).
 */
export const BOM_GROUPS = ['Estrutura', 'Aletas e aerodinâmica', 'Recuperação', 'Eletrônica e mecanismos', 'Propulsão', 'Fixações', 'Matéria-prima e consumíveis'];

const mm = (v, d = 0) => (v * 1000).toFixed(d).replace('.', ',');
const tubeName = (mat) => (/^tubo/i.test(mat.name) ? t(mat.name) : t('Tubo de {mat}', { mat: t(mat.name) }));
const isPrinted = (id) => getMaterial(id).category === 'Filamento 3D';
const isSheet = (id) => ['Plástico', 'Madeira', 'Papel', 'Espuma', 'Compósito'].includes(getMaterial(id).category) && !['kraft-tube', 'pet-bottle', 'pvc'].includes(id);

/** Itens que compõem cada modelo de peça (variante de massa). */
const VARIANT_ITEMS = {
  flightComputer: [['Arduino Nano', 1], ['Sensor barométrico BMP280', 1], ['Módulo MOSFET (acionador)', 1], ['Borne de parafuso 2 vias', 2], ['Espaçador M2 (standoff)', 4]],
  burnWire: [['Fio de nicromo Ø 0,2 mm', 6, 'cm'], ['Borne de parafuso 2 vias', 1], ['Linha de náilon 0,4 mm (pesca)', 0.6, 'm']],
  lipo: [['Bateria LiPo 1S', 1], ['Conector JST-PH 2 pinos (par)', 1]],
  bat9v: [['Bateria 9 V', 1], ['Clipe de bateria 9 V', 1]],
  cell18650: [['Célula 18650', 1], ['Suporte para 18650', 1]],
  coinCell: [['Pilha CR2032', 1], ['Suporte CR2032', 1]],
  servo: [['Servo SG90', 1], ['Arame de aço Ø 1 mm (pinos)', 10, 'cm']],
  screwSwitch: [['Chave de parafuso (bornes + parafuso M3)', 1]],
};

export function buildBOM(project, an) {
  const lines = new Map();
  const add = (group, name, qty, unit = 'un', spec = '', from = '') => {
    if (!(qty > 0)) return;
    const key = [group, name, unit, spec].join('|');
    const l = lines.get(key);
    if (l) { l.qty += qty; if (from && !l.from.includes(from)) l.from.push(from); }
    else lines.set(key, { group, name, qty, unit, spec, from: from ? [from] : [] });
  };
  const RAW = 'Matéria-prima e consumíveis';
  const structMass = (id) => an?.structure?.find((s) => s.id === id)?.mass ?? 0;
  /** Matéria-prima de uma peça: filamento em gramas ou chapa em cm². */
  const raw = (matId, massKg, areaM2, thick, from) => {
    const m = getMaterial(matId);
    if (isPrinted(matId)) add(RAW, t('Filamento {name}', { name: t(m.name) }), massKg * 1000 * 1.1, 'g', t('inclui 10 % de perda'), from);
    else if (areaM2 > 0 && isSheet(matId)) add(RAW, t('Chapa de {name}', { name: t(m.name) }), areaM2 * 1e4 * 1.2, 'cm²', t('espessura {t} mm', { t: mm(thick, 1) }), from);
    else if (massKg > 0 && m.category === 'Moldável') add(RAW, t(m.name), massKg * 1000 * 1.2, 'g', '', from);
  };
  const epoxy = (kg, from) => add(RAW, t('Epóxi (resina + endurecedor)'), kg * 1000 * 1.3, 'g', t('inclui 30 % de perda na mistura'), from);

  const parts = an?.layout?.parts ?? [];
  const electronics = [];
  for (const p of parts) {
    const c = p.comp, name = c.name;
    const mat = c.material && getMaterial(c.material);
    switch (c.type) {
      case 'nose':
        add('Estrutura', name, 1, 'un', t('{shape}, Ø {d} × {l} mm, {mat}', { shape: t(NOSE_SHAPES.find((s) => s.id === c.shape)?.name ?? c.shape), d: mm(c.diameter, 1), l: mm(c.length), mat: t(mat.name) }), name);
        raw(c.material, structMass(c.id), 0, 0, name);
        break;
      case 'body': {
        const b = c.bottle && getBottle(c.bottle);
        if (b) {
          add('Estrutura', t('Garrafa {name}', { name: t(b.name) }), Math.max(1, Math.ceil(c.length / b.straightLength - 0.05)), 'un', t('trecho reto de {l} mm por garrafa', { l: mm(b.straightLength) }), name);
        } else if (isPrinted(c.material)) {
          add('Estrutura', name, 1, 'un', t('Ø {d} × {l} mm, parede {w} mm, {mat}', { d: mm(c.diameter, 1), l: mm(c.length), w: mm(c.wallThickness, 1), mat: t(mat.name) }), name);
          raw(c.material, structMass(c.id), 0, 0, name);
        } else {
          add('Estrutura', tubeName(mat), c.length * 100 * 1.05, 'cm', t('Ø {d} mm, parede {w} mm', { d: mm(c.diameter, 1), w: mm(c.wallThickness, 1) }), name);
        }
        break;
      }
      case 'transition':
        add('Estrutura', name, 1, 'un', t('Ø {a} → {b} mm × {l} mm, {mat}', { a: mm(c.foreDiameter, 1), b: mm(c.aftDiameter, 1), l: mm(c.length), mat: t(mat.name) }), name);
        raw(c.material, structMass(c.id), 0, 0, name);
        break;
      case 'innerTube':
        if (isPrinted(c.material)) { add('Estrutura', name, 1, 'un', t('Ø {d} × {l} mm', { d: mm(c.diameter, 1), l: mm(c.length) }), name); raw(c.material, structMass(c.id), 0, 0, name); }
        else add('Estrutura', tubeName(mat), c.length * 100 * 1.05, 'cm', t('Ø {d} mm, parede {w} mm', { d: mm(c.diameter, 1), w: mm(c.wallThickness, 1) }), name);
        break;
      case 'ring': {
        const od = c.outerDiameter > 0 ? c.outerDiameter : 2 * innerRadiusOf(p.parentExt, p.x - p.parentExt.x);
        add('Estrutura', name, 1, 'un', t('Ø ext {o} / Ø int {i} × {t} mm, {mat}', { o: mm(od, 1), i: mm(c.innerDiameter, 1), t: mm(c.thickness, 1), mat: t(mat.name) }), name);
        raw(c.material, structMass(c.id), od * od, c.thickness, name);
        break;
      }
      case 'fins': {
        const w = Math.max(c.rootChord, (c.sweep ?? 0) + (c.tipChord ?? 0));
        add('Aletas e aerodinâmica', name, c.count, 'un', t('raiz {r} · ponta {p} · altura {s} · esp. {e} mm, {mat}', { r: mm(c.rootChord), p: mm(c.tipChord ?? 0), s: mm(c.span), e: mm(c.thickness, 1), mat: t(mat.name) }), name);
        raw(c.material, structMass(c.id), c.count * w * (c.span + (c.attachment === 'ttw' ? c.tabDepth ?? 0 : 0)), c.thickness, name);
        if (c.filletRadius > 0) epoxy(c.count * 2 * c.rootChord * c.filletRadius ** 2 * (1 - Math.PI / 4) * 1150, name);
        else epoxy(c.count * c.rootChord * c.thickness * 0.001 * 1150 * 3, name); // cola da raiz
        break;
      }
      case 'launchLug':
        add('Aletas e aerodinâmica', t('Guia de lançamento ({mat})', { mat: t(mat.name) }), c.length * 100, 'cm', t('Ø ext {o} / Ø int {i} mm', { o: mm(c.diameter, 1), i: mm(c.innerDiameter, 1) }), name);
        break;
      case 'parachute': {
        const s = getSurfaceMaterial(c.surfaceMaterial);
        add('Recuperação', name, 1, 'un', t('Ø {d} mm, {n} cordas', { d: mm(c.diameter), n: c.lineCount }), name);
        add(RAW, t(s.name), c.diameter ** 2 * 1.1 * 1e4, 'cm²', t('corte hexagonal/octogonal + margem'), name);
        add(RAW, t('Linha de náilon para cordas'), c.lineCount * c.diameter * 1.2 * 1.15, 'm', '', name);
        add('Recuperação', t('Destorcedor (giratório) de pesca'), 1, 'un', '', name);
        break;
      }
      case 'streamer': {
        const s = getSurfaceMaterial(c.surfaceMaterial);
        add('Recuperação', name, 1, 'un', t('{l} × {w} mm', { l: mm(c.stripLength), w: mm(c.stripWidth) }), name);
        add(RAW, t(s.name), c.stripLength * c.stripWidth * 1e4 * 1.05, 'cm²', '', name);
        break;
      }
      case 'rotor': {
        const bm = getMaterial(c.bladeMaterial);
        add('Recuperação', t('Pá do rotor'), c.bladeCount, 'un', t('{l} × {c} × {e} mm, {mat}', { l: mm(c.bladeLength), c: mm(c.bladeChord), e: mm(c.bladeThickness, 1), mat: t(bm.name) }), name);
        raw(c.bladeMaterial, c.bladeCount * c.bladeLength * c.bladeChord * c.bladeThickness * bm.density, c.bladeCount * c.bladeLength * c.bladeChord, c.bladeThickness, name);
        if (c.hingeType === 'tape') add(RAW, t('Fita de reforço (dobradiça viva)'), c.bladeCount * c.bladeChord * 2 * 1.1, 'm', '', name);
        else {
          add('Recuperação', t('Base de dobradiça impressa'), c.bladeCount, 'un', '', name);
          add('Recuperação', t('Pino de aço Ø 2 mm (dobradiça)'), c.bladeCount, 'un', t('comprimento ≈ {l} mm', { l: mm(c.bladeChord * 0.6 + 0.006) }), name);
          add(RAW, t('Filamento {name}', { name: t('PETG (impressão 3D)') }), c.bladeCount * 3 * 1.1, 'g', t('bases das dobradiças'), name);
        }
        if (c.openingSpring === 'elastic') add('Recuperação', t('Elástico de borracha (abertura)'), c.bladeCount, 'un', '', name);
        else if (c.openingSpring === 'torsion') add('Recuperação', t('Mola de torção'), c.bladeCount, 'un', t('fio Ø 0,5 mm'), name);
        if (c.retention === 'burnWire') add(RAW, t('Linha de náilon 0,4 mm (pesca)'), 0.6, 'm', t('laço da trava'), name);
        else if (c.retention === 'servoPin') add('Eletrônica e mecanismos', t('Servo SG90'), 1, 'un', t('puxa os pinos da trava'), name);
        break;
      }
      case 'mass': {
        const v = variantOf(c);
        const items = VARIANT_ITEMS[v];
        if (items) for (const [n, q, u = 'un'] of items) add('Eletrônica e mecanismos', t(n), q, u, '', name);
        else if (v) add('Eletrônica e mecanismos', t(MASS_VARIANTS.find((m) => m.id === v)?.label ?? name), 1, 'un', '', name);
        else add(c.category === 'ballast' ? RAW : 'Eletrônica e mecanismos', name, c.category === 'ballast' ? c.mass * 1000 : 1, c.category === 'ballast' ? 'g' : 'un', c.category === 'ballast' ? t('lastro (chumbo, massa de modelar, areia)') : '', name);
        if (WIRED.has(v) || BRAINS.has(v)) electronics.push({ p, v });
        mountItems(c, p, add, name);
        break;
      }
      case 'fastener':
        fastenerItems(c, p, add, epoxy, name);
        break;
      default: break;
    }
  }

  // fiação entre atuadores/sensores/baterias e o computador de voo (vermelho + preto, +30 %)
  const brain = electronics.find((e) => BRAINS.has(e.v));
  if (brain) {
    const cx = (q) => q.p.x + q.p.length / 2;
    const len = electronics.filter((e) => e !== brain && WIRED.has(e.v)).reduce((s, e) => s + Math.abs(cx(e) - cx(brain)) + 0.05, 0);
    if (len > 0) add(RAW, t('Fio flexível 26 AWG (vermelho e preto)'), len * 2 * 1.3, 'm', '', t('Fiação'));
    add(RAW, t('Estanho para solda'), 5, 'g', '', t('Fiação'));
    add(RAW, t('Termorretrátil 2–3 mm'), 20, 'cm', '', t('Fiação'));
  }

  propulsionItems(project, an, add, RAW);

  const order = (g) => BOM_GROUPS.indexOf(g);
  return [...lines.values()]
    .sort((a, b) => order(a.group) - order(b.group))
    .map((l) => ({ ...l, group: t(l.group), qty: roundQty(l.qty, l.unit), from: l.from.join(', ') }));
}

function roundQty(q, unit) {
  if (unit === 'un') return Math.ceil(q - 1e-9);
  if (unit === 'm') return Math.ceil(q * 10) / 10;
  if (unit === 'g' || unit === 'mL') return q < 10 ? Math.ceil(q * 2) / 2 : Math.ceil(q);
  return Math.ceil(q);
}

function mountItems(c, p, add, from) {
  const L = p.length;
  switch (c.mount) {
    case 'sled':
      add('Fixações', t('Placa de trenó (compensado 3 mm)'), 1, 'un', t('{l} × {w} mm', { l: mm(L * 1.16), w: mm(c.diameter * 0.85) }), from);
      add('Fixações', t('Barra roscada M3'), 2 * (L + 0.03) * 100, 'cm', '', from);
      add('Fixações', t('Porca M3'), 4, 'un', '', from);
      break;
    case 'zipTie': add('Fixações', t('Abraçadeira de náilon 2,5 mm'), 2, 'un', '', from); break;
    case 'velcro': add('Fixações', t('Velcro adesivo 20 mm'), L * 0.8 * 100, 'cm', '', from); break;
    case 'screws':
      add('Fixações', t('Parafuso M2 × 8 mm'), 2, 'un', '', from);
      add('Fixações', t('Porca M2'), 2, 'un', '', from);
      break;
    case 'glue': add('Matéria-prima e consumíveis', t('Cola quente (bastão)'), 1, 'un', '', from); break;
    case 'foam': add('Matéria-prima e consumíveis', t('Espuma de embalagem'), (L + 0.01) * 100, 'cm', '', from); break;
    default: break;
  }
}

function fastenerItems(c, p, add, epoxy, from) {
  const n = Math.max(1, c.count ?? 1), d = c.size ?? 0.003, L = c.length ?? 0.01;
  const R = p.parentExt.rFn(Math.min(p.parentExt.length, Math.max(0, p.x - p.parentExt.x)));
  const m = t(getMaterial(c.material).name);
  const M = mm(d, d < 0.0025 ? 1 : 0);
  switch (c.kind) {
    case 'screw':
      add('Fixações', t('Parafuso M{d} × {l} mm', { d: M, l: mm(L) }), n, 'un', m, from);
      add('Fixações', t('Porca M{d}', { d: M }), n, 'un', '', from);
      break;
    case 'rivet': add('Fixações', t('Rebite Ø {d} × {l} mm', { d: M, l: mm(L) }), n, 'un', m, from); break;
    case 'threadedRod':
      add('Fixações', t('Barra roscada M{d}', { d: M }), n * L * 100, 'cm', m, from);
      add('Fixações', t('Porca M{d}', { d: M }), 2 * n, 'un', '', from);
      break;
    case 'standoff': add('Fixações', t('Espaçador M{d} × {l} mm', { d: M, l: mm(L) }), n, 'un', m, from); break;
    case 'tapeBand': add('Matéria-prima e consumíveis', t('{mat} {w} mm', { mat: m, w: mm(d) }), n * 2 * Math.PI * R * 1.1, 'm', t('{n} volta(s)', { n }), from); break;
    case 'epoxyJoint': epoxy(2 * Math.PI * R * (d * d) / 2 * 1150, from); break;
    case 'zipTie': add('Fixações', t('Abraçadeira de náilon {w} mm', { w: mm(d, 1) }), n, 'un', '', from); break;
    case 'velcro': add('Fixações', t('Velcro adesivo {w} mm', { w: mm(d) }), n * L * 100, 'cm', '', from); break;
    default: break;
  }
}

function propulsionItems(project, an, add, RAW) {
  const P = 'Propulsão';
  const m = an?.motor;
  const pr = project.propulsion;
  if (!m) return;
  if (m.kind === 'commercial') {
    add(P, t('Motor {name}', { name: m.name }), 1, 'un', t('Ø {d} × {l} mm', { d: mm(m.diameter), l: mm(m.length) }), t('Propulsão'));
    add(P, t('Ignitor elétrico (acompanha o motor)'), 1, 'un', '', t('Propulsão'));
    if (m.ejectionDelay != null) add('Recuperação', t('Algodão antichamas / manta Nomex'), 1, 'un', t('protege a recuperação da carga de ejeção'), t('Propulsão'));
  } else if (m.kind === 'sugar') {
    const cfg = pr.sugar, d = m.details;
    const prop = getPropellant(cfg.propellant);
    const total = d.propMass * 1.15;
    for (const c of prop.composition) add(P, t(c.name), (total * c.pct) / 100 * 1000, 'g', t('{pct} % — inclui 15 % de perdas', { pct: c.pct }), m.designation);
    add(P, t('Tubo do motor ({mat})', { mat: t(getMaterial(cfg.casing.material).name) }), cfg.casing.length * 100 * 1.05, 'cm', t('Ø int {i} mm, parede {w} mm', { i: mm(cfg.casing.innerDiameter, 1), w: mm(cfg.casing.wallThickness, 1) }), m.designation);
    add(P, t(getMaterial(cfg.nozzle.material ?? 'bentonite').name), ((d.nozzleMass ?? 0) + (d.bulkheadMass ?? 0)) * 1000 * 1.3, 'g', t('bocal (garganta Ø {t} mm) + tampão', { t: mm(cfg.nozzle.throatDiameter, 1) }), m.designation);
    if (cfg.grains.inhibitOuter) add(P, t('Papel kraft (inibidor dos grãos)'), cfg.grains.count * Math.PI * cfg.grains.outerDiameter * cfg.grains.length * 1e4 * 1.3, 'cm²', '', m.designation);
    add(P, t('Ignitor ({type})', { type: t(cfg.igniter ?? 'skib') }), 1, 'un', t('nicromo + pasta pirotécnica'), m.designation);
    if (cfg.delayCharge?.enabled) add(P, t('Carga de retardo + ejeção'), 1, 'un', t('{s} s', { s: cfg.delayCharge.delay }), m.designation);
  } else if (m.kind === 'water') {
    const w = pr.water;
    add(P, t('Água'), w.waterVolume * 1e6, 'mL', '', t('Propulsão'));
    add(P, t('Bomba de ar com manômetro'), 1, 'un', t('até {p} bar', { p: (w.pressure / 1e5).toFixed(1).replace('.', ',') }), t('Propulsão'));
    add(P, t('Base de lançamento com trava de bocal'), 1, 'un', '', t('Propulsão'));
  }
  // retenção do motor
  const mount = an.layout.parts.find((q) => q.comp.type === 'innerTube' && q.comp.isMotorMount);
  const ret = mount?.comp.motorRetention ?? 'friction';
  const from = mount?.comp.name ?? t('Propulsão');
  if (m.kind === 'water') return;
  if (ret === 'friction') add(RAW, t('Fita crepe (ajuste do motor por atrito)'), 0.5, 'm', '', from);
  else if (ret === 'hook') { add('Fixações', t('Gancho retentor (arame de aço Ø 1 mm)'), 1, 'un', '', from); add(RAW, t('Fita isolante (PVC)'), 0.3, 'm', '', from); }
  else if (ret === 'tape') add(RAW, t('Fita isolante (PVC)'), Math.PI * (mount.comp.diameter) * 3 * 1.2, 'm', t('3 voltas em motor + tubo'), from);
  else if (ret === 'screwCap') add('Fixações', t('Retentor rosqueado (colar + tampa) Ø {d} mm', { d: mm(mount.comp.diameter, 1) }), 1, 'un', t('impresso ou alumínio'), from);
}

/** Texto CSV (separador ;) para planilhas. */
export function bomToCSV(lines) {
  const esc = (v) => `"${String(v).replace(/"/g, '""')}"`;
  const head = [t('Grupo'), t('Item'), t('Qtd.'), t('Unidade'), t('Especificação'), t('Usado em')];
  return [head, ...lines.map((l) => [l.group, l.name, String(l.qty).replace('.', ','), l.unit, l.spec, l.from])].map((r) => r.map(esc).join(';')).join('\r\n');
}

/** Texto simples (para copiar e colar). */
export function bomToText(lines, title) {
  const out = [title, ''];
  let g = null;
  for (const l of lines) {
    if (l.group !== g) { g = l.group; out.push('', `## ${g}`); }
    out.push(`- [ ] ${String(l.qty).replace('.', ',')} ${l.unit} — ${l.name}${l.spec ? ` (${l.spec})` : ''}`);
  }
  return out.join('\n');
}
