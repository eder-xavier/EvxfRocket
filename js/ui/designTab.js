import { $, $$, h, alertsList, clear } from './dom.js';
import { store } from '../core/store.js';
import { bus } from '../core/eventBus.js';
import { View2D } from '../views/view2d.js';
import { View3D } from '../views/view3d.js';
import { initComponentTree, ROOT_ID } from './componentTree.js';
import { initPropertyPanel } from './propertyPanel.js';
import { initInventory } from './inventoryPanel.js';
import { registerDropTarget } from './dragDrop.js';
import { planPlacement, commitPlacement } from './placement.js';
import { toast } from './toast.js';
import { t } from '../i18n/i18n.js';
import { openBOMDialog } from './bomDialog.js';

/** Aba "Projeto": árvore + vistas 2D/3D + propriedades. */
export function initDesignTab(getAnalysis) {
  const viewArea = $('#view-area');
  const opts = { xray: $('#opt-xray').checked, deployed: $('#opt-deployed').checked, mode: localStorage.getItem('evxf:viewMode') ?? 'split' };
  const select = (id) => store.select(id);
  let dragStart = null;
  const onDragPart = (id, dx, phase) => {
    const f = store.findComponent(id);
    if (!f?.parent || f.comp.position == null || (f.comp.type === 'innerTube' && f.comp.isMotorMount)) return false;
    if (phase === 'start') { dragStart = f.comp.position; document.body.classList.add('is-dragging-part'); return true; }
    if (phase === 'end') { dragStart = null; document.body.classList.remove('is-dragging-part'); return true; }
    const pos = dragStart + (f.comp.anchor === 'bottom' ? -dx : dx);
    const lim = (f.parent.length ?? 0.1);
    store.updateComponent(id, { position: Math.round(Math.max(-lim, Math.min(lim, pos)) * 2000) / 2000 }, `drag:${id}`);
    return true;
  };
  const v2 = new View2D($('#view2d'), { onSelect: select, onDragPart });
  let v3 = null; // criado sob demanda (só carrega Three.js quando a vista 3D aparece)
  const ensure3D = () => { if (!v3 && opts.mode !== '2d') v3 = new View3D($('#view3d'), { onSelect: select }); return v3; };

  // ---- painel esquerdo: Inventário | Montagem
  const left = clear($('#tree-panel'));
  const invHost = h('div', { class: 'left-pane', id: 'inventory-pane' });
  const treeHost = h('div', { class: 'left-pane', id: 'assembly-pane' });
  const leftTabs = h('div', { class: 'segmented left-tabs', role: 'tablist', 'aria-label': t('Painel lateral') },
    [['inventory', 'Inventário'], ['assembly', 'Montagem']].map(([id, label]) => h('button', {
      role: 'tab', type: 'button', dataset: { pane: id }, 'aria-controls': `${id}-pane`, onclick: () => setPane(id),
    }, t(label))));
  left.append(h('div', { class: 'left-head' }, leftTabs), invHost, treeHost);
  const setPane = (id) => {
    localStorage.setItem('evxf:leftPane', id);
    invHost.hidden = id !== 'inventory'; treeHost.hidden = id !== 'assembly';
    leftTabs.querySelectorAll('[data-pane]').forEach((b) => b.setAttribute('aria-selected', String(b.dataset.pane === id)));
  };
  setPane(localStorage.getItem('evxf:leftPane') ?? 'inventory');
  initInventory(invHost);
  const tree = initComponentTree(treeHost, getAnalysis);
  initPropertyPanel($('#props-panel'), getAnalysis);

  const state = () => ({ analysis: getAnalysis(), selectedId: store.selectedId, xray: opts.xray, deployed: opts.deployed });
  const renderViews = () => {
    const s = state();
    if (opts.mode !== '3d') v2.render(s);
    if (opts.mode !== '2d') ensure3D()?.render(s);
    const strip = clear($('#warnings-strip'));
    const an = s.analysis;
    if (an) {
      const list = an.warnings.filter((w) => w.level !== 'info').slice(0, 4);
      const node = alertsList(list);
      if (node) strip.append(node);
    }
  };

  const setMode = (mode) => {
    opts.mode = mode;
    localStorage.setItem('evxf:viewMode', mode);
    viewArea.className = `view-area view-${mode}`;
    $$('.segmented [data-view]').forEach((b) => b.setAttribute('aria-checked', String(b.dataset.view === mode)));
    renderViews();
    if (mode !== '2d') requestAnimationFrame(() => v3?.resize());
  };
  $$('.segmented [data-view]').forEach((b) => b.addEventListener('click', () => setMode(b.dataset.view)));
  $('#opt-xray').addEventListener('change', (e) => { opts.xray = e.target.checked; renderViews(); });
  $('#opt-deployed').addEventListener('change', (e) => { opts.deployed = e.target.checked; renderViews(); });
  $('#btn-fit').addEventListener('click', () => { v3?.fit(); renderViews(); });
  $('#btn-bom').addEventListener('click', () => openBOMDialog(store.project, getAnalysis()));

  // ---- soltar peças nas vistas 2D e 3D (posição axial sob o ponteiro)
  const viewTarget = (el, axialAt) => {
    const marker = h('div', { class: 'drop-marker', hidden: true }, h('span', { class: 'drop-label' }));
    el.append(marker);
    return {
      el,
      resolve(payload, x, y) {
        if (payload.moveId) return null;
        const ax = axialAt(x, y);
        return planPlacement(payload, ax != null ? { x: ax } : {});
      },
      preview(plan, x) {
        const r = el.getBoundingClientRect();
        marker.hidden = false;
        marker.style.left = `${x - r.left}px`;
        marker.classList.toggle('invalid', !plan || !!plan.error);
        marker.firstChild.textContent = plan ? (plan.error ?? plan.label) : t('Solte sobre o foguete');
      },
      clear() { marker.hidden = true; },
      commit(plan) { commitPlacement(plan); toast(t('“{name}” adicionado. {where}.', { name: plan.name, where: plan.label }), 'success', { timeout: 2600, action: { label: t('Desfazer'), fn: () => store.undo() } }); },
      reject(plan) { toast(plan.error, 'warn'); },
    };
  };
  registerDropTarget(viewTarget($('#view2d'), (x, y) => v2.axialAt(x, y)));
  registerDropTarget(viewTarget($('#view3d'), (x, y) => v3?.axialAt(x, y) ?? null));

  bus.on('analysis:updated', renderViews);
  bus.on('selection:changed', renderViews);
  bus.on('tree:refresh', () => tree.render());
  setMode(opts.mode);

  return { renderViews, removeSelected: () => { if (store.selectedId && store.selectedId !== ROOT_ID) tree.removeSelected(); } };
}
