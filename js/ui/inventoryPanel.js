import { h, clear } from './dom.js';
import { CATEGORIES, CATALOG, itemIcon } from '../data/catalog.js';
import { COMPONENT_TYPES } from '../model/componentTypes.js';
import { makeDraggable } from './dragDrop.js';
import { planPlacement, commitPlacement } from './placement.js';
import { store } from '../core/store.js';
import { toast } from './toast.js';
import { fmt } from '../core/units.js';
import { t } from '../i18n/i18n.js';

/**
 * Inventário de peças por categoria.
 * Arraste um cartão para a vista 2D, 3D ou para a árvore — ou clique/Enter para adicionar
 * na posição sugerida (perto do item selecionado).
 */
export function initInventory(container) {
  let query = '';
  let cat = localStorage.getItem('evxf:invCat') ?? 'all';

  const fromSvg = (markup) => { const d = document.createElement('span'); d.className = 'inv-icon'; d.innerHTML = markup; return d; };

  function add(item) {
    const plan = planPlacement(item);
    if (plan.error) { toast(plan.error, 'warn'); return; }
    commitPlacement(plan);
    toast(t('“{name}” adicionado. {where}.', { name: plan.name, where: plan.label }), 'success', { timeout: 2600, action: { label: t('Desfazer'), fn: () => store.undo() } });
  }

  function card(item) {
    const preview = item.make({ D: 0.03, inner: 0.028, parentLength: 0.1 });
    const meta = item.type === 'mass' ? fmt('mass', preview.mass) : t(COMPONENT_TYPES[item.type].label);
    const el = h('button', {
      class: 'inv-card', type: 'button', 'data-tip': t(item.desc),
      'aria-label': t('{name}: arraste para o foguete ou pressione Enter para adicionar', { name: t(item.name) }),
    }, fromSvg(itemIcon(item.icon)), h('span', { class: 'inv-name' }, t(item.name)), h('span', { class: 'inv-meta' }, meta));
    makeDraggable(el, {
      payload: () => item,
      ghost: () => h('div', {}, fromSvg(itemIcon(item.icon)), h('span', {}, t(item.name))),
      onClick: () => add(item),
    });
    return el;
  }

  const list = h('div', { class: 'inv-list' });
  const renderList = () => {
    clear(list);
    const q = query.trim().toLowerCase();
    let shown = 0;
    for (const c of CATEGORIES) {
      if (cat !== 'all' && cat !== c.id) continue;
      const items = CATALOG.filter((i) => i.cat === c.id && (!q || `${t(i.name)} ${t(i.desc)} ${i.name}`.toLowerCase().includes(q)));
      if (!items.length) continue;
      shown += items.length;
      list.append(h('section', { class: 'inv-section', 'aria-label': t(c.label) },
        h('h4', { class: 'inv-cat', 'data-tip': t(c.hint) }, t(c.label), h('span', { class: 'inv-count' }, String(items.length))),
        h('div', { class: 'inv-grid' }, items.map(card))));
    }
    if (!shown) list.append(h('p', { class: 'small muted', style: { padding: '12px' } }, t('Nenhuma peça encontrada.')));
  };

  const chips = h('div', { class: 'inv-filters', role: 'radiogroup', 'aria-label': t('Categorias') },
    [{ id: 'all', label: 'Todas' }, ...CATEGORIES].map((c) => h('button', {
      type: 'button', role: 'radio', class: 'inv-filter', 'aria-checked': String(cat === c.id), dataset: { cat: c.id },
      onclick: () => {
        cat = c.id; localStorage.setItem('evxf:invCat', cat);
        chips.querySelectorAll('.inv-filter').forEach((b) => b.setAttribute('aria-checked', String(b.dataset.cat === cat)));
        renderList();
      },
    }, t(c.label))));

  clear(container).append(
    h('div', { class: 'inv-head' },
      h('input', { class: 'input inv-search', type: 'search', placeholder: t('Buscar peça…'), 'aria-label': t('Buscar peça'), oninput: (e) => { query = e.target.value; renderList(); } }),
      chips,
      h('p', { class: 'inv-tip' }, t('Arraste para a vista 2D/3D ou para a montagem. Clique para adicionar perto do item selecionado.'))),
    list);
  renderList();
}
