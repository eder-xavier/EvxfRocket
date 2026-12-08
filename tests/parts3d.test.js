import test from 'node:test';
import assert from 'node:assert/strict';
import { MASS_VARIANTS, variantOf } from '../js/views/parts3d.js';
import { CATALOG } from '../js/data/catalog.js';
import { createEvxf01 } from '../js/examples/evxf01.js';

const known = new Set(MASS_VARIANTS.map((v) => v.id));
const ctx = { D: 0.066, inner: 0.065, parentLength: 0.1 };

test('toda massa do inventário tem um modelo 3D conhecido', () => {
  for (const item of CATALOG.filter((i) => i.type === 'mass')) {
    const comp = item.make(ctx);
    assert.ok(comp.variant && known.has(comp.variant), `${item.id}: modelo "${comp.variant}"`);
  }
});

test('projetos antigos sem "variant" têm o modelo inferido pelo nome', () => {
  assert.equal(variantOf({ name: 'Altímetro: Arduino Nano + BMP280 + MOSFET' }), 'flightComputer');
  assert.equal(variantOf({ name: 'Trava por fio de queima (nicromo + linha)' }), 'burnWire');
  assert.equal(variantOf({ name: 'Bateria LiPo 1S 300 mAh + chave' }), 'lipo');
  assert.equal(variantOf({ name: 'Peça qualquer' }), '');
});

test('o Evxf-01 descreve o mecanismo completo do rotor', () => {
  const p = createEvxf01();
  const all = [];
  const walk = (cs) => cs.forEach((c) => { all.push(c); walk(c.children ?? []); });
  walk(p.rocket.components);
  const rotor = all.find((c) => c.type === 'rotor');
  assert.equal(rotor.retention, 'burnWire');
  assert.equal(rotor.hingeType, 'printed');
  assert.equal(rotor.openingSpring, 'elastic');
  assert.ok(all.some((c) => c.variant === 'burnWire'));
  assert.ok(all.some((c) => c.variant === 'flightComputer'));
});
