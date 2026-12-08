import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fastenerMass, fastenerLength } from '../js/model/rocketModel.js';
import { createComponent } from '../js/model/factory.js';
import { COMPONENT_TYPES } from '../js/model/componentTypes.js';
import { CATALOG } from '../js/data/catalog.js';
import { getMaterial } from '../js/data/materials.js';
import { PART_INFO, TYPE_INFO, SUBPART_MATERIAL } from '../js/data/partInfo.js';
import { MASS_VARIANTS } from '../js/views/parts3d.js';
import { createEvxf01 } from '../js/examples/evxf01.js';
import { analyzeRocket } from '../js/physics/analysis.js';
import { buildBOM, bomToCSV } from '../js/model/bom.js';

test('parafusos de aço: massa ≈ haste × 1,35 e nada se não somar', () => {
  const c = createComponent('fastener', { kind: 'screw', count: 3, size: 0.003, length: 0.008, material: 'steel' });
  const expected = 3 * (Math.PI / 4) * 0.003 ** 2 * 0.008 * 7850 * 1.35;
  assert.ok(Math.abs(fastenerMass(c, 0.033, 0.0318) - expected) < 1e-9);
  assert.ok(expected > 0.001 && expected < 0.0025, 'três M3 × 8 pesam ≈ 2 g');
  assert.equal(fastenerMass({ ...c, includedInMass: false }, 0.033, 0.0318), 0);
  assert.equal(fastenerLength(c), 0.006);
});

test('fita de emenda: 0,15 mm por volta em volta do corpo', () => {
  const c = createComponent('fastener', { kind: 'tapeBand', count: 2, size: 0.03, material: 'tape-pvc' });
  const m = fastenerMass(c, 0.033, 0.0327);
  assert.ok(Math.abs(m - 2 * 2 * Math.PI * 0.033 * 0.03 * 0.00015 * 1300) < 1e-9);
});

test('todos os tipos de fixação têm massa positiva e materiais válidos', () => {
  const kinds = COMPONENT_TYPES.fastener.fields.find((f) => f.key === 'kind').options().map((o) => o.value);
  for (const kind of kinds) {
    const c = createComponent('fastener', { kind, length: 0.02, size: 0.004 });
    assert.ok(fastenerMass(c, 0.033, 0.032) > 0, kind);
  }
  for (const item of CATALOG.filter((i) => i.type === 'fastener')) {
    const o = item.make({ D: 0.066, inner: 0.065 });
    assert.ok(getMaterial(o.material).id === o.material, `${item.id}: material ${o.material}`);
  }
});

test('Evxf-01 mantém massa e estabilidade com as fixações detalhadas', () => {
  const an = analyzeRocket(createEvxf01());
  assert.ok(Math.abs(an.liftoff.mass - 0.2546) < 0.002, `massa ${an.liftoff.mass}`);
  assert.ok(Math.abs(an.stability - 1.23) < 0.02, `estabilidade ${an.stability}`);
  const all = JSON.stringify(createEvxf01().rocket.components);
  for (const s of ['"fastener"', '"motorRetention":"tape"', '"attachment":"slots"', '"mount":"sled"']) assert.ok(all.includes(s), s);
});

test('lista de materiais do Evxf-01: garrafas, propelente, eletrônica e fixações', () => {
  const p = createEvxf01();
  const lines = buildBOM(p, analyzeRocket(p));
  const find = (re) => lines.find((l) => re.test(l.name));
  assert.equal(find(/^Garrafa PET 600/)?.qty, 2);
  assert.ok(find(/KNO₃/)?.qty > 20 && find(/KNO₃/).unit === 'g');
  assert.ok(find(/Sorbitol/)?.qty > 10);
  assert.equal(find(/^Arduino Nano$/)?.qty, 1);
  assert.equal(find(/^Parafuso M3 × 6 mm$/)?.qty, 3);
  assert.equal(find(/^Pá do rotor$/)?.qty, 3);
  assert.ok(find(/^Filamento PETG/)?.qty > 50);
  for (const l of lines) assert.ok(l.qty > 0 && l.unit && l.group, JSON.stringify(l));
  const csv = bomToCSV(lines);
  assert.equal(csv.split('\r\n').length, lines.length + 1);
});

test('lista de materiais da versão Estes inclui o motor comercial', () => {
  const p = createEvxf01('estes');
  const lines = buildBOM(p, analyzeRocket(p));
  assert.ok(lines.some((l) => /^Motor Estes E12/.test(l.name)));
  assert.ok(!lines.some((l) => /KNO₃/.test(l.name)));
});

test('fichas de informação cobrem todas as subpeças desenhadas', () => {
  const src = ['js/views/parts3d.js', 'js/views/view2d.js'].map((f) => readFileSync(new URL(`../${f}`, import.meta.url), 'utf8')).join('\n');
  const keys = new Set([...src.matchAll(/(?:P\([^;]*?, |part\()'(\w+)'/g)].map((m) => m[1]));
  assert.ok(keys.size > 40, `poucas chaves encontradas: ${keys.size}`);
  for (const k of keys) assert.ok(PART_INFO[k], `sem ficha para a subpeça "${k}"`);
  for (const v of MASS_VARIANTS.filter((m) => m.id)) assert.ok(PART_INFO[v.id], `sem ficha para o modelo "${v.id}"`);
  for (const type of Object.keys(COMPONENT_TYPES)) assert.ok(TYPE_INFO[type], `sem descrição para o tipo "${type}"`);
  for (const [k, m] of Object.entries(SUBPART_MATERIAL)) assert.equal(getMaterial(m).id, m, `material de ${k}`);
});
