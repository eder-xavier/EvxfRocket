import { h } from './dom.js';
import { UNITS, toDisplay, fromDisplay, unitLabel } from '../core/units.js';
import { t } from '../i18n/i18n.js';

let fieldSeq = 0;

/**
 * Gera um formulário a partir de metadados de campos (ver model/componentTypes.js).
 * @param {object} obj objeto com os valores (SI)
 * @param {Array} fields metadados
 * @param {(key:string, value:any)=>void} onChange chamado com valor em SI
 * @param {{groupOrder?:string[]}} [opts]
 */
export function buildForm(obj, fields, onChange, opts = {}) {
  const visible = fields.filter((f) => !f.show || f.show(obj));
  const groups = new Map();
  for (const f of visible) {
    const g = f.group ?? 'Geral';
    if (!groups.has(g)) groups.set(g, { basic: [], advanced: [] });
    groups.get(g)[f.advanced ? 'advanced' : 'basic'].push(f);
  }
  const order = opts.groupOrder ?? [...groups.keys()];
  const wrap = h('div', { class: 'form' });
  for (const g of order) {
    const grp = groups.get(g);
    if (!grp) continue;
    const fs = h('fieldset', { class: 'form-group' }, h('legend', {}, g), grp.basic.map((f) => fieldRow(obj, f, onChange)));
    if (grp.advanced.length) {
      fs.append(h('details', { class: 'advanced' }, h('summary', {}, 'Avançado'), grp.advanced.map((f) => fieldRow(obj, f, onChange))));
    }
    wrap.append(fs);
  }
  return wrap;
}

/** Cria uma linha de campo (rótulo + controle + erro). */
export function fieldRow(obj, f, onChange) {
  const id = `fld-${++fieldSeq}`;
  const label = h('label', { for: id }, f.label, f.help ? h('span', { class: 'help', tabindex: '0', 'data-tip': f.help, 'aria-label': t('Ajuda: {help}', { help: f.help }) }, '?') : null);
  const err = h('div', { class: 'field-error', 'aria-live': 'polite' });
  const control = makeControl(id, obj[f.key], f, (v) => onChange(f.key, v), err);
  const row = h('div', { class: `field${f.stack ? ' stack' : ''}` }, label, control, err);
  return row;
}

function makeControl(id, value, f, commit, errEl) {
  switch (f.type) {
    case 'select': {
      const opts = typeof f.options === 'function' ? f.options() : f.options;
      const sel = h('select', { id, class: 'input', onchange: (e) => commit(parseSelect(e.target.value, opts)) });
      const groups = new Map();
      for (const o of opts) {
        const node = h('option', { value: String(o.value) }, o.label);
        if (String(o.value) === String(value ?? '')) node.selected = true;
        if (o.group) {
          if (!groups.has(o.group)) { const og = h('optgroup', { label: o.group }); groups.set(o.group, og); sel.append(og); }
          groups.get(o.group).append(node);
        } else sel.append(node);
      }
      return sel;
    }
    case 'checkbox':
      return h('label', { class: 'toggle' }, h('input', { id, type: 'checkbox', checked: !!value, onchange: (e) => commit(e.target.checked) }), h('span', {}, value ? 'Sim' : 'Não'));
    case 'color':
      return h('input', { id, type: 'color', class: 'input', value: value ?? '#16317A', oninput: (e) => commit(e.target.value) });
    case 'text':
      return h('input', { id, type: 'text', class: 'input', value: value ?? '', maxlength: 120, oninput: (e) => commit(e.target.value) });
    case 'range': {
      const out = h('span', { class: 'mono small', style: { minWidth: '48px', textAlign: 'right' } }, fmtNum(toDisplay(f.kind, value), f.kind));
      const input = h('input', {
        id, type: 'range', min: f.min, max: f.max, step: f.step ?? 1, value: toDisplay(f.kind, value),
        oninput: (e) => { out.textContent = fmtNum(Number(e.target.value), f.kind); commit(fromDisplay(f.kind, Number(e.target.value))); },
      });
      return h('div', { class: 'range-row' }, input, out, h('span', { class: 'small muted' }, unitLabel(f.kind)));
    }
    case 'number':
    default: {
      const u = unitLabel(f.kind);
      const shown = value == null ? '' : fmtNum(toDisplay(f.kind, value), f.kind);
      const input = h('input', {
        id, type: 'number', class: `input${u ? ' has-unit' : ''}`, value: shown, step: f.step ?? 'any',
        min: f.min, max: f.max, inputmode: 'decimal',
        oninput: (e) => {
          const raw = e.target.value;
          if (raw === '' && f.nullable) { e.target.classList.remove('invalid'); errEl.textContent = ''; commit(null); return; }
          const n = Number(raw);
          const problem = raw === '' ? 'Informe um valor.'
            : !Number.isFinite(n) ? 'Número inválido.'
              : f.min != null && n < f.min ? t('Mínimo: {min} {u}', { min: f.min, u })
                : f.max != null && n > f.max ? t('Máximo: {max} {u}', { max: f.max, u }) : '';
          e.target.classList.toggle('invalid', !!problem);
          e.target.setAttribute('aria-invalid', problem ? 'true' : 'false');
          errEl.textContent = problem;
          if (!problem) commit(f.kind === 'integer' ? Math.round(n) : fromDisplay(f.kind, n));
        },
        onblur: (e) => { if (e.target.classList.contains('invalid')) { e.target.value = shown; e.target.classList.remove('invalid'); errEl.textContent = ''; } },
      });
      if (f.nullable) input.placeholder = 'auto';
      return h('div', { class: 'input-wrap' }, input, u ? h('span', { class: 'unit' }, u) : null);
    }
  }
}

function parseSelect(v, opts) {
  const o = opts.find((x) => String(x.value) === v);
  return o ? o.value : v;
}

function fmtNum(v, kind) {
  if (v == null || !Number.isFinite(v)) return '';
  const d = Math.max(UNITS[kind]?.digits ?? 2, 0) + 1;
  return String(Number(v.toFixed(d)));
}
