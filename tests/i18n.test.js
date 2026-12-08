import { test } from 'node:test';
import assert from 'node:assert/strict';
import { extract } from '../tools/i18n-extract.mjs';
import en from '../js/i18n/en.js';
import fr from '../js/i18n/fr.js';

// Só exige tradução para textos que são claramente português (acentos ou palavras comuns).
const PT = /[ãâáàçéêíóôõúü]|\b(de|do|da|dos|das|e|o|a|os|as|para|com|no|na|em|um|uma|por|sem|ao)\b/i;
const keys = [...extract().keys()].filter((k) => PT.test(k));

for (const [name, dict] of Object.entries({ en, fr })) {
  test(`dicionário ${name} cobre todos os textos da interface`, () => {
    const missing = keys.filter((k) => !(k in dict) && !(k.trim() in dict));
    assert.deepEqual(missing, [], `faltam ${missing.length} traduções em ${name}`);
  });
  test(`dicionário ${name} preserva os {parâmetros}`, () => {
    for (const [k, v] of Object.entries(dict)) {
      const ps = (s) => (s.match(/\{\w+\}/g) ?? []).sort().join(',');
      assert.equal(ps(v), ps(k), `parâmetros diferentes em "${k}"`);
    }
  });
}
