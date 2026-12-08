// Extrai textos traduzíveis (chaves em português) do código-fonte.
// Uso: node tools/i18n-extract.mjs            → lista todas as chaves
//      node tools/i18n-extract.mjs --missing en → lista as que faltam no dicionário "en"
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join, relative } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = fileURLToPath(new URL('..', import.meta.url));
const SKIP_DIRS = new Set(['i18n']);
const norm = (p) => p.split('\\').join('/');

function walk(dir, out = []) {
  for (const f of readdirSync(dir)) {
    const p = join(dir, f);
    if (statSync(p).isDirectory()) { if (!SKIP_DIRS.has(f)) walk(p, out); }
    else if (p.endsWith('.js')) out.push(p);
  }
  return out;
}

const PT_WORD = /[ãâáàçéêíóôõúü]|\b(de|do|da|dos|das|e|o|a|os|as|para|com|no|na|em|um|uma|por|sem|ao)\b/i;

/** Heurística: é texto para humanos (não id, classe CSS, unidade, cor, caminho…)? */
export function looksHuman(s) {
  if (s.length < 2 || s.length > 600) return false;
  if (!/\p{L}/u.test(s)) return false;
  if (/^(https?:|data:|\.\/|\.\.\/|#|\.|<)/.test(s)) return false;
  if (/\[[\w-]+[\]=]|:not\(|^\[/.test(s)) return false;                // seletores CSS
  if (/^[\d/]*[A-G]\d+-\d+T?$/.test(s)) return false;               // designações de motor (C6-5)
  if (/^[a-z0-9]+([-_:.\/][a-z0-9]+)*$/.test(s)) return false;          // ids, classes, chaves
  if (/^[a-z]+([A-Z][a-z0-9]*)+$/.test(s)) return false;                // camelCase
  if (/^[A-Z0-9_]+$/.test(s) && s.length > 3) return false;            // CONSTANTES
  if (/^[\w-]+(\s+[\w-]+)+$/.test(s) && /^[a-z]/.test(s) && !PT_WORD.test(s)) return false; // listas de classes
  if (/^([ML]\s?-?[\d.]|translate\(|rotate\(|rgba?\(|var\(|url\()/.test(s)) return false; // caminhos SVG, CSS
  if (/^\d/.test(s) && !/\s\p{L}{3,}/u.test(s)) return false;
  if (/[{};]\s*$/.test(s) && /:/.test(s) && !PT_WORD.test(s)) return false; // CSS
  return true;
}

/**
 * Mini analisador léxico de JS: devolve os literais de texto (aspas simples/duplas e
 * templates SEM ${…}), ignorando comentários e expressões regulares.
 */
export function stringLiterals(src) {
  const out = [];
  let i = 0, prev = '';
  const n = src.length;
  const regexCan = () => /[(,=:[!&|?{};+\-*%<>~^]$|^$|\breturn$|\btypeof$/.test(prev);
  while (i < n) {
    const c = src[i];
    if (c === '/' && src[i + 1] === '/') { while (i < n && src[i] !== '\n') i++; continue; }
    if (c === '/' && src[i + 1] === '*') { i = src.indexOf('*/', i + 2); i = i < 0 ? n : i + 2; continue; }
    if (c === "'" || c === '"') {
      let j = i + 1, buf = '';
      while (j < n && src[j] !== c && src[j] !== '\n') { if (src[j] === BS) { buf += src[j] + src[j + 1]; j += 2; } else buf += src[j++]; }
      out.push(buf); i = j + 1; prev = 'x'; continue;
    }
    if (c === '`') {
      let j = i + 1, buf = '', hasExpr = false;
      while (j < n && src[j] !== '`') {
        if (src[j] === BS) { buf += src[j] + src[j + 1]; j += 2; continue; }
        if (src[j] === '$' && src[j + 1] === '{') {
          hasExpr = true; let depth = 1; j += 2;
          while (j < n && depth) { // pula a expressão (strings internas incluídas)
            const d = src[j];
            if (d === '{') depth++; else if (d === '}') depth--;
            else if (d === "'" || d === '"' || d === '`') { const q = d; j++; while (j < n && src[j] !== q) { if (src[j] === BS) j++; j++; } }
            j++;
          }
          continue;
        }
        buf += src[j++];
      }
      if (!hasExpr) out.push(buf);
      i = j + 1; prev = 'x'; continue;
    }
    if (c === '/' && regexCan()) {
      let j = i + 1, cls = false;
      while (j < n && (cls || src[j] !== '/') && src[j] !== '\n') { if (src[j] === BS) j++; else if (src[j] === '[') cls = true; else if (src[j] === ']') cls = false; j++; }
      i = j + 1; while (/[a-z]/.test(src[i] ?? '')) i++; prev = 'x'; continue;
    }
    if (!/\s/.test(c)) prev = /[\w$]/.test(c) ? (prev + c).slice(-8) : c;
    i++;
  }
  return out;
}
const BS = String.fromCharCode(92); // barra invertida
const unescape = (s) => s.replace(/\\(['"`\\])/g, '$1').replace(/\\n/g, '\n');

/** Arquivos cujo conteúdo é exibido ao usuário. */
const DATA_ONLY = ['js/core/', 'js/storage/projectStorage.js', 'js/main.js'];

export function extract() {
  const keys = new Map();
  for (const f of walk(join(ROOT, 'js'))) {
    const rel = norm(relative(ROOT, f));
    if (DATA_ONLY.some((d) => rel.startsWith(d))) continue;
    const src = readFileSync(f, 'utf8').split('\n').filter((l) => !/^\s*(import\s|export\s+\*)/.test(l)).join('\n');
    for (const raw of stringLiterals(src)) {
      const s = unescape(raw);
      if (looksHuman(s) && !keys.has(s)) keys.set(s, rel);
    }
  }
  const html = readFileSync(join(ROOT, 'index.html'), 'utf8').replace(/<script[\s\S]*?<\/script>|<style[\s\S]*?<\/style>/g, '');
  for (const m of html.matchAll(/>([^<>]*\p{L}[^<>]*)</gu)) {
    const s = m[1].trim().replace(/\s+/g, ' ');
    if (s && looksHuman(s) && !keys.has(s)) keys.set(s, 'index.html');
  }
  for (const m of html.matchAll(/\s(?:title|aria-label|placeholder|content)="([^"]*\p{L}[^"]*)"/gu)) {
    if (looksHuman(m[1]) && !keys.has(m[1])) keys.set(m[1], 'index.html');
  }
  return keys;
}

const isMain = process.argv[1] && norm(process.argv[1]).endsWith('tools/i18n-extract.mjs');
if (isMain) {
  const keys = extract();
  const i = process.argv.indexOf('--missing');
  if (i > 0) {
    const lang = process.argv[i + 1];
    const dict = (await import(`../js/i18n/${lang}.js`)).default;
    const missing = [...keys.keys()].filter((k) => !(k in dict));
    if (process.argv.includes('--json')) console.log(JSON.stringify(missing, null, 1));
    else for (const k of missing) console.log(`${keys.get(k)}\t${JSON.stringify(k)}`);
    console.error(`${missing.length} faltando de ${keys.size}`);
  } else {
    for (const [k, f] of keys) console.log(`${f}\t${JSON.stringify(k)}`);
    console.error(`${keys.size} chaves`);
  }
}
