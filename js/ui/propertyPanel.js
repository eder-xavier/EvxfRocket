import { h, clear } from './dom.js';
import { store } from '../core/store.js';
import { bus } from '../core/eventBus.js';
import { COMPONENT_TYPES } from '../model/componentTypes.js';
import { buildForm } from './formFields.js';
import { getBottle } from '../data/petBottles.js';
import { getMaterial, FINISHES } from '../data/materials.js';
import { fmt } from '../core/units.js';
import { ROOT_ID } from './componentTree.js';
import { t as tr } from '../i18n/i18n.js';

const ROCKET_FIELDS = [
  { key: 'name', label: 'Nome do foguete', type: 'text', group: 'Geral' },
  { key: 'finish', label: 'Acabamento superficial', type: 'select', group: 'Aerodinâmica', options: () => FINISHES.map((f) => ({ value: f.id, label: f.name })), help: 'Afeta o arrasto de atrito. "Do material" usa a rugosidade típica de cada material.' },
  { key: 'cdMultiplier', label: 'Fator de correção do Cd', kind: 'none', type: 'number', min: 0.5, max: 3, step: 0.05, group: 'Aerodinâmica', help: 'Multiplica o arrasto calculado. Use > 1 para cobrir imperfeições (colas, emendas, fitas). Calibre com voos reais.' },
];

/** Painel de propriedades do componente selecionado. */
export function initPropertyPanel(container, getAnalysis) {
  let lastRenderedId = null;

  const render = () => {
    const p = store.project;
    if (!p) return;
    clear(container);
    const id = store.selectedId ?? ROOT_ID;
    lastRenderedId = id;
    if (id === ROOT_ID) return renderRocket(p);
    const found = store.findComponent(id);
    if (!found) {
      container.append(h('div', { class: 'empty' }, h('span', { class: 'big' }, '☝'), 'Selecione um componente na árvore ou clique no desenho.'));
      return;
    }
    const c = found.comp;
    const t = COMPONENT_TYPES[c.type];
    const an = getAnalysis();
    const m = an?.structure.find((s) => s.id === c.id);
    const mat = c.material ? getMaterial(c.material) : c.bladeMaterial ? getMaterial(c.bladeMaterial) : null;
    container.append(
      h('div', { class: 'panel-header' },
        h('div', {}, h('div', { class: 'small muted' }, tr(t.label)), h('h3', { style: { textTransform: 'none', letterSpacing: '0', color: 'var(--gray-900)', fontSize: 'var(--fs-lg)' } }, c.name))),
      h('div', { class: 'panel-body' },
        m ? h('div', { class: 'metric-grid', style: { gridTemplateColumns: '1fr 1fr', marginBottom: '6px' } },
          h('div', { class: 'metric' }, h('div', { class: 'label' }, c.massOverride != null ? 'Massa (medida)' : 'Massa (calculada)'), h('div', { class: 'value', style: { fontSize: 'var(--fs-lg)' } }, fmt('mass', m.mass))),
          h('div', { class: 'metric' }, h('div', { class: 'label' }, 'CG desde a ponta'), h('div', { class: 'value', style: { fontSize: 'var(--fs-lg)' } }, fmt('length', m.cg, 0)))) : null,
        mat?.notes ? h('div', { class: 'alert alert-info', style: { marginBottom: '4px' } }, h('span', { class: 'alert-icon' }, 'i'), h('span', {}, `${tr(mat.name)}: ${tr(mat.notes)}`)) : null,
        buildForm(c, t.fields, (key, value) => onChange(c, key, value)),
      ),
    );
  };

  function onChange(c, key, value) {
    if (c.type === 'body' && key === 'bottle') {
      const b = getBottle(value);
      store.updateComponent(c.id, b ? { bottle: value, diameter: b.diameter, wallThickness: b.wall, material: 'pet-bottle', length: Math.min(c.length, b.straightLength) || b.straightLength } : { bottle: '' });
      render();
      return;
    }
    store.updateComponent(c.id, { [key]: value });
    // campos que mudam a visibilidade de outros (selects/checkbox) exigem redesenho do formulário
    const field = COMPONENT_TYPES[c.type].fields.find((f) => f.key === key);
    if (field && (field.type === 'select' || field.type === 'checkbox')) render();
    if (key === 'name') bus.emit('tree:refresh');
  }

  function renderRocket(p) {
    const an = getAnalysis();
    container.append(
      h('div', { class: 'panel-header' }, h('div', {}, h('div', { class: 'small muted' }, 'Foguete completo'), h('h3', { style: { textTransform: 'none', letterSpacing: '0', color: 'var(--gray-900)', fontSize: 'var(--fs-lg)' } }, p.rocket.name))),
      h('div', { class: 'panel-body' },
        an ? h('div', { class: 'metric-grid', style: { gridTemplateColumns: '1fr 1fr', marginBottom: '8px' } },
          metric('Comprimento', fmt('length', an.layout.totalLength, 0)),
          metric('Diâmetro ref.', fmt('length', an.dRef, 1)),
          metric('Massa vazia', fmt('mass', an.dry.mass)),
          metric('Massa c/ propelente', fmt('mass', an.liftoff.mass))) : null,
        buildForm(p.rocket, ROCKET_FIELDS, (key, value) => {
          store.mutate((proj) => { proj.rocket[key] = value; if (key === 'name') proj.name = value; }, 'rocket', `rocket:${key}`);
          if (key === 'name') document.getElementById('project-name').value = value;
        }),
        h('fieldset', { class: 'form-group' }, h('legend', {}, 'Descrição e anotações'),
          h('textarea', { class: 'input', style: { fontFamily: 'var(--font)', minHeight: '90px' }, placeholder: 'Objetivo, materiais, ideias, resultados de voos reais…', value: p.description ?? '',
            oninput: (e) => store.mutate((proj) => { proj.description = e.target.value; }, 'meta', 'description') })),
        h('p', { class: 'small muted' }, 'Dica: clique em uma peça no desenho 2D/3D para editá-la. Use ↑/↓ na árvore para navegar e Del para excluir.'),
      ),
    );
  }

  const metric = (label, value) => h('div', { class: 'metric' }, h('div', { class: 'label' }, label), h('div', { class: 'value', style: { fontSize: 'var(--fs-lg)' } }, value));

  bus.on('selection:changed', render);
  bus.on('project:loaded', render);
  bus.on('project:changed', ({ reason }) => { if (reason === 'undo' || reason === 'redo' || reason === 'move' || reason === 'add' || reason === 'remove') render(); });
  return { render, get currentId() { return lastRenderedId; } };
}
