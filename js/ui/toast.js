import { h } from './dom.js';

/** Notificação temporária. type: info | success | warn | error */
export function toast(msg, type = 'info', { timeout = 3800, action } = {}) {
  const root = document.getElementById('toast-root');
  const el = h('div', { class: `toast ${type}`, role: type === 'error' ? 'alert' : 'status' },
    h('span', {}, msg),
    action ? h('button', { onclick: () => { action.fn(); el.remove(); } }, action.label) : null,
    h('button', { 'aria-label': 'Fechar', onclick: () => el.remove() }, '×'));
  root.append(el);
  if (timeout) setTimeout(() => el.remove(), timeout);
  return el;
}
