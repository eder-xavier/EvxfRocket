import { store } from '../core/store.js';
import { COMPONENT_TYPES } from '../model/componentTypes.js';
import { createComponent } from '../model/factory.js';
import { layoutRocket, childLength } from '../model/rocketModel.js';
import { clamp } from '../core/mathUtils.js';
import { t } from '../i18n/i18n.js';

/**
 * Decide ONDE uma peça do inventário entra no foguete.
 * Usado pelo clique (posição automática) e pelo arrastar e soltar (posição sob o ponteiro).
 *
 * planPlacement(item, hint) → { comp, parentId, index, label } | { error }
 *   hint.x        posição axial (m, a partir da ponta) sob o ponteiro — vistas 2D/3D
 *   hint.targetId componente sob o ponteiro — árvore
 */
const diameterOf = (c) => c?.diameter ?? c?.foreDiameter ?? c?.aftDiameter ?? 0.025;

function context(ext) {
  const D = diameterOf(ext);
  return { D, inner: D - 2 * (ext?.wallThickness ?? 0.001), parentLength: ext?.length ?? 0.1 };
}

function selectedExternalIndex(comps) {
  const f = store.selectedId ? store.findComponent(store.selectedId) : null;
  if (!f) return -1;
  const ext = f.parent ?? f.comp;
  return comps.indexOf(ext);
}

export function planPlacement(item, hint = {}) {
  const p = store.project;
  const type = COMPONENT_TYPES[item.type];
  const comps = p.rocket.components;
  const lay = layoutRocket(p.rocket);
  const name = t(item.name);

  // ---------- peças externas (entram na sequência coifa → corpo → cauda)
  if (type.external) {
    let index;
    if (hint.x != null && lay.external.length) {
      const i = lay.external.findIndex((e) => hint.x < e.x + e.length);
      if (i < 0) index = comps.length;
      else { const e = lay.external[i]; index = hint.x < e.x + e.length / 2 ? i : i + 1; }
    } else if (hint.targetId) {
      const f = store.findComponent(hint.targetId);
      index = f ? comps.indexOf(f.parent ?? f.comp) + 1 : comps.length;
    } else if (item.type === 'nose') index = 0;
    else { const s = selectedExternalIndex(comps); index = s >= 0 ? s + 1 : comps.length; }
    const ref = comps[Math.min(index, comps.length - 1)] ?? comps[index - 1];
    const ctx = context(ref);
    const made = item.make(ctx);
    const comp = createComponent(item.type, { ...made, name: t(made.name ?? item.name) });
    const before = comps[index]?.name;
    return { comp, parentId: null, index, label: before ? t('Inserir antes de “{name}”', { name: before }) : t('Inserir no fim do foguete'), name };
  }

  // ---------- peças internas: precisam de um pai que as aceite
  const accepts = (c) => type.childOf.includes(c.type);
  let ext = null;
  if (hint.targetId) {
    const f = store.findComponent(hint.targetId);
    if (f) ext = f.parent ?? f.comp;
  } else if (hint.x != null) {
    ext = lay.external.find((e) => hint.x >= e.x && hint.x <= e.x + e.length)?.comp
      ?? (hint.x < 0 ? lay.external[0]?.comp : lay.external[lay.external.length - 1]?.comp);
  } else {
    const s = selectedExternalIndex(comps);
    if (s >= 0) ext = comps[s];
  }
  if (!ext || !accepts(ext)) {
    if (hint.x != null || hint.targetId) {
      const where = ext ? t(COMPONENT_TYPES[ext.type].label).toLowerCase() : t('aqui');
      return { error: t('“{item}” não pode ficar em {where}.', { item: name, where }) };
    }
    // automático: aletas/guias/tubo-motor → último corpo; recuperação/eletrônica → primeiro corpo (ou coifa)
    const tailFirst = ['fins', 'launchLug', 'innerTube'].includes(item.type);
    const order = tailFirst ? [...comps].reverse() : comps.filter((c) => c.type !== 'nose').concat(comps.filter((c) => c.type === 'nose'));
    ext = order.find(accepts);
    if (!ext) return { error: t('Adicione primeiro um corpo para receber “{item}”.', { item: name }) };
  }

  const ctx = context(ext);
  const over = item.make(ctx);
  const comp = createComponent(item.type, { ...over, name: t(over.name ?? item.name) });
  const extLay = lay.external.find((e) => e.comp.id === ext.id);
  if (hint.x != null && extLay && !(item.type === 'innerTube' && comp.isMotorMount)) {
    const len = childLength(comp);
    const local = hint.x - extLay.x;
    if (item.type === 'fins') {
      comp.anchor = 'bottom';
      comp.position = clamp(extLay.length - local - comp.rootChord / 2, Math.min(0, extLay.length - comp.rootChord), Math.max(0, extLay.length - comp.rootChord));
      if (comp.position < 0.004) comp.position = 0;
    } else {
      comp.anchor = 'top';
      comp.position = clamp(local - len / 2, 0, Math.max(0, extLay.length - len));
    }
  }
  if (typeof comp.position === 'number') comp.position = Math.round(comp.position * 2000) / 2000; // 0,5 mm
  return { comp, parentId: ext.id, index: null, label: t('Dentro de “{name}”', { name: ext.name }), name };
}

/** Aplica um plano (adiciona e seleciona). */
export function commitPlacement(plan) {
  store.addComponent(plan.comp, plan.parentId, plan.index);
  return plan.comp;
}
