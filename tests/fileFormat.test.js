import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createProject } from '../js/model/factory.js';
import { normalizeProject } from '../js/model/migrate.js';
import { createEvxf01 } from '../js/examples/evxf01.js';

// fileFormat.js usa Blob/document só no download; o parser é puro, então importamos e testamos.
const { serializeProject, parseProjectText } = await import('../js/storage/fileFormat.js');

test('exportar e importar .rocket.js preserva o projeto', () => {
  const p = createEvxf01();
  for (const kind of ['js', 'ts', 'json']) {
    const back = parseProjectText(serializeProject(p, kind));
    assert.deepEqual(back.rocket, p.rocket, kind);
    assert.deepEqual(back.propulsion, p.propulsion, kind);
  }
});

test('importação não executa código', () => {
  globalThis.__pwned = false;
  assert.throws(() => parseProjectText('globalThis.__pwned = true; export default {"rocket": 1}'));
  assert.equal(globalThis.__pwned, false);
});

test('normalização preenche campos ausentes', () => {
  const p = createProject();
  delete p.simulation;
  delete p.rocket.components[1].children[0].cd;
  const n = normalizeProject(p);
  assert.ok(n.simulation.railLength > 0);
  assert.equal(n.rocket.components[1].children[0].cd, 0.8);
});

test('rejeita tipo desconhecido com mensagem clara', () => {
  const p = createProject();
  p.rocket.components[0].type = 'wing';
  assert.throws(() => normalizeProject(p), /desconhecido/);
});
