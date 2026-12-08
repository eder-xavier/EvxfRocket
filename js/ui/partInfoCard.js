import { h } from './dom.js';
import { t, getLocale } from '../i18n/i18n.js';
import { COMPONENT_TYPES } from '../model/componentTypes.js';
import { getMaterial, getSurfaceMaterial } from '../data/materials.js';
import { TYPE_INFO, PART_INFO, SUBPART_MATERIAL } from '../data/partInfo.js';
import { variantOf } from '../views/parts3d.js';

export const MOTOR_ID = '__motor__';

const fmt = (v, d = 0) => new Intl.NumberFormat(getLocale(), { maximumFractionDigits: d, minimumFractionDigits: d }).format(v);

/**
 * Monta a ficha de uma peça: { title, kind, part, desc, rows: [[rótulo, valor]], note }.
 * hit = { id, part } (part = chave da subpeça desenhada, opcional).
 */
export function describe(hit, an) {
  if (!hit || !an) return null;
  const sub = hit.part && PART_INFO[hit.part];
  if (hit.id === MOTOR_ID) {
    const m = an.motor, it = an.motorItem;
    if (!m) return null;
    const rows = [
      [t('Designação'), m.designation ?? '—'],
      [t('Impulso total'), `${fmt(m.totalImpulse, 1)} N·s`],
      [t('Tempo de queima'), `${fmt(m.burnTime, 2)} s`],
      [t('Empuxo médio'), `${fmt(m.avgThrust, 1)} N`],
      [t('Massa'), `${fmt(m.totalMass * 1000, 1)} g`],
    ];
    if (it) rows.push([t('Dimensões'), `Ø ${fmt(it.diameter * 1000, 1)} × ${fmt(it.length * 1000)} mm`]);
    return { title: m.name, kind: t('Motor'), part: sub ? t(sub[0]) : null, desc: t(sub ? sub[1] : TYPE_INFO.motor), rows, note: materialNote(hit.part && SUBPART_MATERIAL[hit.part]) };
  }
  const p = an.layout.parts.find((q) => q.comp.id === hit.id);
  if (!p) return null;
  const c = p.comp;
  const type = COMPONENT_TYPES[c.type];
  const v = c.type === 'mass' ? variantOf(c) : c.type === 'fastener' ? c.kind : '';
  const whole = v && PART_INFO[v];
  const info = sub ?? whole;
  const rows = [];
  // material: subpeça conhecida > pás do rotor > material do componente
  let matId = hit.part && SUBPART_MATERIAL[hit.part];
  if (!matId && hit.part === 'blade') matId = c.bladeMaterial;
  if (!matId && !sub) matId = c.material;
  if (matId) {
    const mat = getMaterial(matId);
    rows.push([t('Material'), t(mat.name)]);
    if (mat.density) rows.push([t('Densidade'), `${fmt(mat.density / 1000, 2)} g/cm³`]);
    if (mat.maxTemp) rows.push([t('Temperatura máx.'), `${fmt(mat.maxTemp)} °C`]);
  } else if (c.surfaceMaterial && !sub) {
    rows.push([t('Material'), t(getSurfaceMaterial(c.surfaceMaterial).name)]);
  }
  const mass = an.structure?.find((s) => s.id === c.id)?.mass;
  if (mass != null && !sub) rows.push([t('Massa'), `${fmt(mass * 1000, 1)} g`]);
  rows.push([t('Posição'), t('{a}–{b} mm da ponta', { a: fmt(p.x * 1000), b: fmt((p.x + p.length) * 1000) })]);
  const dia = c.diameter ?? c.outerDiameter ?? c.foreDiameter;
  if (!sub && dia) rows.push([t('Diâmetro'), `${fmt(dia * 1000, 1)} mm`]);
  return {
    title: c.name,
    kind: t(type?.label ?? c.type),
    part: sub ? t(sub[0]) : whole ? t(whole[0]) : null,
    desc: t(info ? info[1] : TYPE_INFO[c.type] ?? ''),
    rows,
    note: matId ? materialNote(matId) : '',
  };
}

function materialNote(matId) {
  if (!matId) return '';
  const n = getMaterial(matId)?.notes;
  return n ? t(n) : '';
}

/**
 * Dica ao passar o mouse e ficha fixa ao clicar, dentro de uma vista (2D ou 3D).
 */
export function createPartInfo(container, getAnalysis, xray = () => true) {
  const tip = h('div', { class: 'part-tip', role: 'tooltip', hidden: true });
  document.body.append(tip);
  const card = h('aside', { class: 'part-card', hidden: true, 'aria-live': 'polite' });
  container.append(card);
  let lastKey = '';
  let pinned = null;
  return {
    get pinned() { return pinned; },
    /** Redesenha a ficha aberta (valores novos) ou fecha se a peça não existe mais. */
    refresh(exists) {
      if (!pinned) return;
      if (!exists(pinned)) { pinned = null; card.hidden = true; } else this.pin(pinned);
    },
    hover(hit, x, y) {
      const d = hit && describe(hit, getAnalysis());
      if (!d) { tip.hidden = true; lastKey = ''; return; }
      const key = `${hit.id}|${hit.part ?? ''}`;
      if (key !== lastKey) {
        lastKey = key;
        const mat = d.rows.find((r) => r[0] === t('Material'));
        tip.replaceChildren(...[
          h('strong', {}, d.part ?? d.title),
          h('span', {}, d.part ? `${d.title} · ${d.kind}` : d.kind),
          mat ? h('span', { class: 'muted' }, mat[1]) : null,
          h('span', { class: 'part-tip-hint' }, xray() ? t('Clique para ver detalhes') : t('Ligue o raio‑X e clique para ver detalhes'))].filter(Boolean));
      }
      tip.hidden = false;
      const r = tip.getBoundingClientRect();
      tip.style.left = `${Math.min(x + 14, innerWidth - r.width - 8)}px`;
      tip.style.top = `${Math.min(y + 16, innerHeight - r.height - 8)}px`;
    },
    pin(hit) {
      const d = hit && describe(hit, getAnalysis());
      if (!d) { pinned = null; card.hidden = true; return; }
      pinned = hit;
      tip.hidden = true;
      card.replaceChildren(...[
        h('button', { class: 'part-card-close', type: 'button', 'aria-label': t('Fechar'), onclick: () => { pinned = null; card.hidden = true; } }, '×'),
        h('div', { class: 'part-card-kind' }, d.part ? `${d.kind} · ${d.title}` : d.kind),
        h('h3', {}, d.part ?? d.title),
        h('p', {}, d.desc),
        h('dl', {}, d.rows.flatMap(([k, v]) => [h('dt', {}, k), h('dd', {}, v)])),
        d.note ? h('p', { class: 'part-card-note' }, d.note) : null].filter(Boolean));
      card.hidden = false;
    },
    unpin() { pinned = null; card.hidden = true; },
    hide() { tip.hidden = true; lastKey = ''; },
  };
}
