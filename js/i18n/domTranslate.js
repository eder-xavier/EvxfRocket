import { getLang, getLocale, dictionary } from './i18n.js';

/**
 * Tradutor do DOM: traduz automaticamente textos e atributos cujo conteúdo é
 * exatamente uma chave do dicionário (texto em português).
 *
 * Por que assim? A maior parte da interface é montada com textos literais (h('button', {}, 'Salvar')).
 * Em vez de espalhar t() por centenas de linhas, um MutationObserver traduz cada nó assim que
 * ele entra no documento — antes da pintura (microtarefa), então não há "piscar" de português.
 * Textos com números interpolados usam t('… {x} …', { x }) explicitamente no código.
 *
 * Custo: uma busca em Map por nó de texto inserido; em português o observador nem é instalado.
 */
const ATTRS = ['title', 'aria-label', 'placeholder', 'data-tip', 'label', 'alt'];
const SKIP_TAGS = new Set(['SCRIPT', 'STYLE', 'CODE', 'PRE', 'TEXTAREA', 'INPUT']);

let map = null;

function lookup(raw) {
  if (!raw) return null;
  const s = raw.trim();
  if (!s || s.length > 600) return null;
  const v = map.get(s) ?? map.get(s.replace(/\s+/g, ' '));
  if (v == null || v === s) return null;
  // Preserva espaços nas bordas (ex.: ' · ').
  const lead = raw.match(/^\s*/)[0], trail = raw.match(/\s*$/)[0];
  return lead + v + trail;
}

function skip(el) {
  for (let e = el; e; e = e.parentElement) {
    if (SKIP_TAGS.has(e.tagName) || e.isContentEditable || e.hasAttribute?.('data-no-i18n')) return true;
  }
  return false;
}

function translateText(node) {
  if (node.parentElement && skip(node.parentElement)) return;
  const v = lookup(node.nodeValue);
  if (v != null) node.nodeValue = v;
}

function translateAttrs(el) {
  if (el.hasAttribute('data-no-i18n')) return;
  for (const a of ATTRS) {
    if (!el.hasAttribute(a)) continue;
    const v = lookup(el.getAttribute(a));
    if (v != null) el.setAttribute(a, v);
  }
}

export function translateTree(root) {
  if (!map) return;
  if (root.nodeType === Node.TEXT_NODE) { translateText(root); return; }
  if (root.nodeType !== Node.ELEMENT_NODE && root.nodeType !== Node.DOCUMENT_NODE) return;
  if (root.nodeType === Node.ELEMENT_NODE) { if (skip(root)) return; translateAttrs(root); }
  const walker = document.createTreeWalker(root, NodeFilter.SHOW_ELEMENT | NodeFilter.SHOW_TEXT);
  for (let n = walker.nextNode(); n; n = walker.nextNode()) {
    if (n.nodeType === Node.TEXT_NODE) translateText(n);
    else translateAttrs(n);
  }
}

/** Instala o tradutor (apenas fora do português). */
export function installDomTranslator() {
  document.documentElement.lang = getLocale();
  if (getLang() === 'pt') return;
  const dict = dictionary(getLang());
  map = new Map(Object.entries(dict).map(([k, v]) => [k.trim(), String(v).trim()]));
  translateTree(document.body);
  document.title = lookup(document.title) ?? document.title;
  const meta = document.querySelector('meta[name="description"]');
  if (meta) meta.content = lookup(meta.content) ?? meta.content;
  new MutationObserver((records) => {
    for (const r of records) {
      if (r.type === 'childList') r.addedNodes.forEach((n) => translateTree(n));
      else if (r.type === 'characterData') translateText(r.target);
      else if (r.type === 'attributes' && ATTRS.includes(r.attributeName)) translateAttrs(r.target);
    }
  }).observe(document.body, { childList: true, subtree: true, characterData: true, attributes: true, attributeFilter: ATTRS });
}
