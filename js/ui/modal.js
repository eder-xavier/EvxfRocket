import { h } from './dom.js';

/**
 * Abre um modal acessível (foco preso, Esc fecha).
 * @returns {{close:()=>void, el:HTMLElement}}
 */
export function openModal({ title, body, actions = [], wide = false, onClose }) {
  const root = document.getElementById('modal-root');
  const prevFocus = document.activeElement;
  const close = () => {
    backdrop.remove();
    document.removeEventListener('keydown', onKey, true);
    prevFocus?.focus?.();
    onClose?.();
  };
  const onKey = (e) => {
    if (e.key === 'Escape') { e.stopPropagation(); close(); }
    if (e.key === 'Tab') {
      const f = [...modal.querySelectorAll('button, input, select, textarea, a[href], [tabindex]:not([tabindex="-1"])')].filter((x) => !x.disabled);
      if (!f.length) return;
      if (e.shiftKey && document.activeElement === f[0]) { e.preventDefault(); f[f.length - 1].focus(); }
      else if (!e.shiftKey && document.activeElement === f[f.length - 1]) { e.preventDefault(); f[0].focus(); }
    }
  };
  const titleId = `modal-title-${Date.now()}`;
  const modal = h('div', { class: `modal${wide ? ' wide' : ''}`, role: 'dialog', 'aria-modal': 'true', 'aria-labelledby': titleId },
    h('div', { class: 'modal-header' }, h('h3', { id: titleId }, title),
      h('button', { class: 'btn btn-ghost icon-btn', 'aria-label': 'Fechar', onclick: close }, '×')),
    h('div', { class: 'modal-body' }, body),
    actions.length ? h('div', { class: 'modal-footer' }, actions.map((a) =>
      h('button', { class: `btn ${a.class ?? ''}`, onclick: async () => { const keep = await a.onClick?.(); if (keep !== true) close(); } }, a.label))) : null);
  const backdrop = h('div', { class: 'modal-backdrop', onmousedown: (e) => { if (e.target === backdrop) close(); } }, modal);
  root.append(backdrop);
  document.addEventListener('keydown', onKey, true);
  requestAnimationFrame(() => (modal.querySelector('[autofocus], input, textarea, select, .modal-footer .btn-primary, .modal-footer .btn-danger') ?? modal.querySelector('button'))?.focus());
  return { close, el: modal };
}

/** Confirmação (prevenção de erros). Resolve true/false. */
export function confirmDialog({ title, message, confirmLabel = 'Confirmar', danger = false }) {
  return new Promise((resolve) => {
    let done = false;
    const finish = (v) => { if (!done) { done = true; resolve(v); } };
    openModal({
      title, body: h('p', {}, message),
      actions: [
        { label: 'Cancelar', onClick: () => finish(false) },
        { label: confirmLabel, class: danger ? 'btn-danger' : 'btn-primary', onClick: () => finish(true) },
      ],
      onClose: () => finish(false),
    });
  });
}

/** Menu suspenso ancorado a um elemento. items: [{label, sub, onClick}] */
export function openMenu(anchor, items) {
  document.querySelectorAll('.menu').forEach((m) => m.remove());
  const r = anchor.getBoundingClientRect();
  const menu = h('div', { class: 'menu', role: 'menu' }, items.map((it) =>
    h('button', { role: 'menuitem', onclick: () => { menu.remove(); it.onClick(); } },
      it.icon ? h('span', {}, it.icon) : null, h('span', {}, it.label, it.sub ? h('span', { class: 'menu-sub' }, it.sub) : null))));
  document.body.append(menu);
  const w = menu.offsetWidth;
  menu.style.left = `${Math.max(8, Math.min(window.innerWidth - w - 8, r.left))}px`;
  const top = r.bottom + 4;
  menu.style.top = `${top + menu.offsetHeight > window.innerHeight ? r.top - menu.offsetHeight - 4 : top}px`;
  menu.querySelector('button')?.focus();
  const off = (e) => { if (!menu.contains(e.target)) { menu.remove(); document.removeEventListener('mousedown', off, true); document.removeEventListener('keydown', esc, true); } };
  const esc = (e) => {
    if (e.key === 'Escape') { menu.remove(); anchor.focus(); }
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      e.preventDefault();
      const bs = [...menu.querySelectorAll('button')];
      const i = bs.indexOf(document.activeElement);
      bs[(i + (e.key === 'ArrowDown' ? 1 : -1) + bs.length) % bs.length].focus();
    }
  };
  setTimeout(() => { document.addEventListener('mousedown', off, true); document.addEventListener('keydown', esc, true); });
  return menu;
}
