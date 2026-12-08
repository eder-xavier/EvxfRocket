import { h, clear } from './dom.js';
import { store } from '../core/store.js';
import { bus } from '../core/eventBus.js';
import { COMPONENT_TYPES } from '../model/componentTypes.js';
import { reassignIds } from '../model/factory.js';
import { makeDraggable, registerDropTarget } from './dragDrop.js';
import { planPlacement, commitPlacement } from './placement.js';
import { confirmDialog } from './modal.js';
import { fmt } from '../core/units.js';
import { toast } from './toast.js';
import { t as tr } from '../i18n/i18n.js';

export const ROOT_ID = '__rocket__';

/** Painel da árvore de componentes (lista hierárquica + adicionar). */
export function initComponentTree(container, getAnalysis) {
  const render = () => {
    const p = store.project;
    if (!p) return;
    const masses = new Map((getAnalysis()?.structure ?? []).map((s) => [s.id, s.mass]));
    clear(container);
    const list = h('ul', { class: 'tree', role: 'tree', 'aria-label': 'Componentes do foguete' });
    list.append(item({ id: ROOT_ID, type: 'root', name: p.rocket.name || 'Foguete', color: '#0B1B47' }, { root: true }));
    p.rocket.components.forEach((c, i) => {
      list.append(item(c, { mass: masses.get(c.id), index: i, count: p.rocket.components.length }));
      c.children?.forEach((ch, j) => list.append(item(ch, { child: true, mass: masses.get(ch.id), index: j, count: c.children.length })));
    });
    container.append(
      h('div', { class: 'panel-header' }, h('h3', {}, 'Componentes'), h('span', { class: 'small muted' }, tr('{countAll} itens', { countAll: countAll(p) }))),
      h('div', { class: 'panel-body', style: { padding: '0' } }, list),
      h('p', { class: 'tree-tip' }, 'Arraste itens para reordenar. Para adicionar peças, use o Inventário.'),
    );
  };

  function item(c, { root = false, child = false, mass, index = 0, count = 1 }) {
    const t = COMPONENT_TYPES[c.type];
    const selected = (store.selectedId ?? ROOT_ID) === c.id;
    const li = h('li', {
      class: `tree-item${child ? ' child' : ''}${root ? ' root' : ''}${selected ? ' selected' : ''}`,
      role: 'treeitem', tabindex: selected ? '0' : '-1', 'aria-selected': String(selected), dataset: { id: c.id },
      onkeydown: (e) => onKey(e, c),
    },
    h('span', { class: 'tree-icon', style: { background: c.color ?? '#637083' }, 'aria-hidden': 'true' }, root ? '🚀' : t?.icon ?? '•'),
    h('span', { class: 'tree-name', title: c.name }, c.name || t?.label),
    !root && mass != null ? h('span', { class: 'tree-mass' }, fmt('mass', mass)) : null,
    !root ? h('span', { class: 'tree-actions' },
      h('button', { title: 'Mover para cima', 'aria-label': 'Mover para cima', disabled: index === 0, onclick: (e) => { e.stopPropagation(); store.moveComponent(c.id, -1); } }, '↑'),
      h('button', { title: 'Mover para baixo', 'aria-label': 'Mover para baixo', disabled: index === count - 1, onclick: (e) => { e.stopPropagation(); store.moveComponent(c.id, 1); } }, '↓'),
      h('button', { title: 'Duplicar', 'aria-label': 'Duplicar', onclick: (e) => { e.stopPropagation(); store.duplicateComponent(c.id, reassignIds); } }, '⧉'),
      h('button', { class: 'del', title: 'Excluir (Del)', 'aria-label': 'Excluir', onclick: (e) => { e.stopPropagation(); removeWithConfirm(c); } }, '✕'),
    ) : null);
    if (root) li.addEventListener('click', () => store.select(c.id));
    else makeDraggable(li, {
      payload: () => ({ moveId: c.id }),
      ghost: () => h('div', {}, h('span', { class: 'tree-icon', style: { background: c.color ?? '#5E6573' } }, t?.icon ?? '•'), h('span', {}, c.name)),
      onClick: () => store.select(c.id),
    });
    return li;
  }

  function onKey(e, c) {
    const items = [...container.querySelectorAll('.tree-item')];
    const i = items.findIndex((x) => x.dataset.id === c.id);
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      e.preventDefault();
      const next = items[i + (e.key === 'ArrowDown' ? 1 : -1)];
      if (next) { store.select(next.dataset.id); requestAnimationFrame(() => container.querySelector(`[data-id="${next.dataset.id}"]`)?.focus()); }
    } else if ((e.key === 'Delete' || e.key === 'Backspace') && c.id !== ROOT_ID) {
      e.preventDefault(); removeWithConfirm(c);
    }
  }

  async function removeWithConfirm(c) {
    const n = c.children?.length ?? 0;
    const ok = await confirmDialog({
      title: 'Excluir componente',
      message: n ? tr('Excluir “{name}” e seus {n} componentes internos? Você pode desfazer com Ctrl+Z.', { name: c.name, n }) : tr('Excluir “{name}”? Você pode desfazer com Ctrl+Z.', { name: c.name }),
      confirmLabel: 'Excluir', danger: true,
    });
    if (ok) {
      store.removeComponent(c.id);
      toast(tr('“{name}” excluído.', { name: c.name }), 'info', { action: { label: 'Desfazer', fn: () => store.undo() } });
    }
  }

  // ---- alvo de soltar: peças do inventário e reordenação
  const itemAt = (x, y) => document.elementFromPoint(x, y)?.closest('.tree-item');
  registerDropTarget({
    el: container,
    resolve(payload, x, y) {
      const li = itemAt(x, y);
      const targetId = li && li.dataset.id !== ROOT_ID ? li.dataset.id : null;
      if (payload.moveId) return planMove(payload.moveId, targetId);
      return planPlacement(payload, targetId ? { targetId } : {});
    },
    preview(plan, x, y) {
      container.querySelectorAll('.drop-target, .drop-invalid').forEach((e) => e.classList.remove('drop-target', 'drop-invalid'));
      const li = itemAt(x, y);
      if (li) li.classList.add(plan && !plan.error ? 'drop-target' : 'drop-invalid');
    },
    clear() { container.querySelectorAll('.drop-target, .drop-invalid').forEach((e) => e.classList.remove('drop-target', 'drop-invalid')); },
    commit(plan) {
      if (plan.move) plan.move();
      else { commitPlacement(plan); toast(tr('“{name}” adicionado. {where}.', { name: plan.name, where: plan.label }), 'success', { timeout: 2600 }); }
    },
    reject(plan) { toast(plan.error, 'warn'); },
  });

  /** Mover um item da árvore para junto/dentro de outro. */
  function planMove(id, targetId) {
    if (!targetId || targetId === id) return null;
    const src = store.findComponent(id), dst = store.findComponent(targetId);
    if (!src || !dst) return null;
    const type = COMPONENT_TYPES[src.comp.type];
    if (type.external) {
      const dExt = dst.parent ?? dst.comp;
      return { label: '', move: () => store.mutate((p) => {
        const list = p.rocket.components;
        const from = list.findIndex((c) => c.id === id), to = list.findIndex((c) => c.id === dExt.id);
        const [c] = list.splice(from, 1);
        list.splice(to, 0, c); // descendo: fica depois do alvo; subindo: antes
      }, 'move') };
    }
    const newParent = dst.parent ?? dst.comp;
    if (!type.childOf.includes(newParent.type)) return { error: tr('“{item}” não pode ficar em {where}.', { item: src.comp.name, where: tr(COMPONENT_TYPES[newParent.type].label).toLowerCase() }) };
    return { label: '', move: () => store.mutate(() => {
      const from = store.findComponent(id);
      const [c] = from.list.splice(from.index, 1);
      const parent = store.findComponent(newParent.id).comp;
      const at = dst.parent ? parent.children.findIndex((x) => x.id === targetId) + 1 : parent.children.length;
      parent.children.splice(at, 0, c);
    }, 'move') };
  }

  bus.on('project:loaded', render);
  bus.on('analysis:updated', render);
  bus.on('selection:changed', render);
  return { render, removeSelected: () => { const f = store.findComponent(store.selectedId); if (f) removeWithConfirm(f.comp); } };
}

const countAll = (p) => p.rocket.components.reduce((s, c) => s + 1 + (c.children?.length ?? 0), 0);
