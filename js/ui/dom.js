/**
 * h('div', {class:'x', onclick: fn, dataset:{id}}, child1, 'texto', ...)
 * Atributos começando com "on" viram listeners. Valores null/false são ignorados.
 */
export function h(tag, attrs = {}, ...children) {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs ?? {})) {
    if (v == null || v === false) continue;
    if (k === 'class') el.className = v;
    else if (k === 'dataset') Object.assign(el.dataset, v);
    else if (k === 'style' && typeof v === 'object') Object.assign(el.style, v);
    else if (k.startsWith('on') && typeof v === 'function') el.addEventListener(k.slice(2).toLowerCase(), v);
    else if (k === 'html') el.innerHTML = v;
    else if (v === true) el.setAttribute(k, '');
    else if (k in el && typeof v !== 'string') el[k] = v;
    else el.setAttribute(k, v);
  }
  append(el, children);
  return el;
}
function append(el, children) {
  for (const c of children.flat(Infinity)) {
    if (c == null || c === false) continue;
    el.append(c instanceof Node ? c : document.createTextNode(String(c)));
  }
}
export const clear = (el) => { while (el.firstChild) el.firstChild.remove(); return el; };
export const $ = (sel, root = document) => root.querySelector(sel);
export const $$ = (sel, root = document) => [...root.querySelectorAll(sel)];

/** Debounce simples. */
export function debounce(fn, ms = 150) {
  let t;
  const d = (...args) => { clearTimeout(t); t = setTimeout(() => fn(...args), ms); };
  d.flush = (...args) => { clearTimeout(t); fn(...args); };
  return d;
}

/** Agenda no próximo frame, colapsando chamadas repetidas (desempenho). */
export function rafThrottle(fn) {
  let queued = false, lastArgs;
  return (...args) => {
    lastArgs = args;
    if (queued) return;
    queued = true;
    requestAnimationFrame(() => { queued = false; fn(...lastArgs); });
  };
}

export const escapeHtml = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

/** Renderiza lista de avisos [{level,msg}] como alertas. */
export function alertsList(warnings, { empty = null } = {}) {
  const icons = { error: '✕', warn: '!', info: 'i', success: '✓' };
  if (!warnings?.length) return empty ? h('div', { class: 'alert alert-success' }, h('span', { class: 'alert-icon' }, '✓'), h('span', {}, empty)) : null;
  const order = { error: 0, warn: 1, info: 2 };
  return h('div', {}, [...warnings].sort((a, b) => order[a.level] - order[b.level]).map((w) =>
    h('div', { class: `alert alert-${w.level}`, role: w.level === 'error' ? 'alert' : null },
      h('span', { class: 'alert-icon', 'aria-hidden': 'true' }, icons[w.level] ?? 'i'), h('span', {}, w.msg))));
}
