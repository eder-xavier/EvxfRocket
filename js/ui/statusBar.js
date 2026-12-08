import { h, clear, alertsList } from './dom.js';
import { bus } from '../core/eventBus.js';
import { fmt } from '../core/units.js';
import { openModal } from './modal.js';
import { t } from '../i18n/i18n.js';

/** Barra de status: resumo ao vivo (heurística 1 — visibilidade do estado do sistema). */
export function initStatusBar(el, getAnalysis) {
  const render = () => {
    const an = getAnalysis();
    clear(el);
    if (!an) return;
    const st = an.stability;
    const stCls = st >= 1 ? 'good' : st >= 0.5 ? 'warn' : 'bad';
    const tw = an.motor ? an.motor.avgThrust / (an.liftoff.mass * 9.80665) : 0;
    const item = (k, v, cls = '', tip = '') => h('span', { class: `stat ${cls}`, 'data-tip': tip || null }, h('span', { class: 'k' }, k), h('span', { class: 'v' }, v));
    const sep = () => h('span', { class: 'stat-sep', 'aria-hidden': 'true' });
    const errors = an.warnings.filter((w) => w.level === 'error').length;
    const warns = an.warnings.filter((w) => w.level === 'warn').length;
    el.append(
      item('Massa', fmt('mass', an.liftoff.mass, 0), '', 'Massa na decolagem (com propelente)'),
      sep(),
      item('CG', fmt('length', an.liftoff.cg, 0), '', 'Centro de gravidade medido a partir da ponta da coifa'),
      item('CP', fmt('length', an.cp, 0), '', 'Centro de pressão (Barrowman)'),
      item('Estabilidade', `${st.toFixed(2)} cal`, stCls, an.stabilityBasis === 'burnout' ? 'Margem sem água (após a fase de propulsão). Ideal: 1 a 2 calibres.' : 'Margem estática = (CP − CG) / diâmetro. Ideal: 1 a 2 calibres.'),
      sep(),
      item('Comprimento', fmt('length', an.layout.totalLength, 0)),
      item('Ø', fmt('length', an.dRef, 1)),
      sep(),
      item('Motor', an.motor ? an.motor.designation : '—', '', an.motor?.name),
      item('Empuxo/peso', tw ? tw.toFixed(1) : '—', tw >= 5 ? 'good' : tw >= 3 ? 'warn' : 'bad', 'Empuxo médio ÷ peso. Recomendado ≥ 5.'),
      h('button', {
        class: `stat-btn${errors ? ' has-error' : warns ? ' has-warn' : ''}`,
        onclick: () => openModal({ title: 'Verificações do projeto', body: alertsList(an.warnings, { empty: 'Tudo certo! Nenhum problema encontrado.' }), actions: [{ label: 'Fechar', class: 'btn-primary' }] }),
        title: 'Ver todas as verificações',
      }, errors ? t('✕ {errors} erro(s)', { errors }) : warns ? t('! {warns} aviso(s)', { warns }) : '✓ Sem problemas'),
    );
  };
  bus.on('analysis:updated', render);
  return { render };
}
