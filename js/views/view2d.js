import { finOutline } from '../model/geometry.js';
import { innerRadiusOf } from '../model/rocketModel.js';
import { NOSE_SHAPES } from '../model/geometry.js';
import { t as tr } from '../i18n/i18n.js';
import { createPartInfo, MOTOR_ID } from '../ui/partInfoCard.js';
import { variantOf } from './parts3d.js';

const NS = 'http://www.w3.org/2000/svg';
const svgEl = (tag, attrs = {}, ...kids) => {
  const el = document.createElementNS(NS, tag);
  for (const [k, v] of Object.entries(attrs)) if (v != null) el.setAttribute(k, v);
  kids.flat().forEach((k) => k && el.append(k));
  return el;
};
const MM = 1000; // desenho em milímetros
const DEG = Math.PI / 180;
const C = { stroke: '#0B1B47', steel: '#8D94A1', nylon: '#F3F5F8', kraft: '#C9A66B', kraftDark: '#7A5A2B', clay: '#B9A88E', prop: '#E8E0CC', epoxy: '#D9B77A', tape: '#A3A9B5', red: '#B3423A', black: '#1C1F26', wood: '#B98C55' };

const store = {
  get(k, d) { try { const v = localStorage.getItem(k); return v == null ? d : JSON.parse(v); } catch { return d; } },
  set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch { /* modo privado */ } },
};
const norm360 = (a) => ((Math.round(a) % 360) + 360) % 360;

/**
 * Vista 2D (perfil lateral) em SVG: contorno externo, componentes internos, motor em corte,
 * fixações, marcadores de CG/CP, cotas e vista traseira.
 * - Clique seleciona; com raio-X, também abre a ficha da peça/material.
 * - Giro em torno do eixo (rolagem): botões ⟲/⟳, arrastar o fundo ou a vista traseira.
 * - Orientação horizontal (ponta à esquerda) ou vertical (ponta para cima).
 */
export class View2D {
  constructor(container, { onSelect, onDragPart }) {
    this.container = container;
    this.onSelect = onSelect;
    this.onDragPart = onDragPart;
    this.roll = store.get('evxf.view2d.roll', 0);
    this.vertical = store.get('evxf.view2d.vertical', false);
    this.svg = svgEl('svg', { role: 'img', 'aria-label': tr('Perfil do foguete') });
    this.badge = Object.assign(document.createElement('div'), { className: 'view-badge', textContent: tr('Vista lateral 2D') });
    this.hint = Object.assign(document.createElement('div'), { className: 'view-hint', textContent: tr('Clique numa peça · arraste o fundo para girar') });
    this.tools = this.buildTools();
    container.append(this.svg, this.badge, this.tools, this.hint);
    this.info = createPartInfo(container, () => this.state?.analysis, () => !!this.state?.xray);

    this.svg.addEventListener('click', (e) => {
      if (this.suppressClick) { this.suppressClick = false; return; }
      const hit = this.hitAt(e.target);
      if (!hit) { this.info.unpin(); return; }
      if (this.state?.xray) this.info.pin(hit);
      if (hit.id !== MOTOR_ID) this.onSelect(hit.id);
    });
    this.svg.addEventListener('pointermove', (e) => {
      if (e.buttons || e.pointerType === 'touch') { this.info.hide(); return; }
      this.info.hover(this.hitAt(e.target), e.clientX, e.clientY);
    });
    this.svg.addEventListener('pointerleave', () => this.info.hide());
    this.svg.addEventListener('pointerdown', (e) => {
      if (e.button !== 0) return;
      this.info.hide();
      const g = e.target.closest('[data-id]');
      if (!g) { this.startRollDrag(e); return; }
      // Arrastar uma peça interna selecionada muda sua posição.
      if (g.dataset.id !== this.state?.selectedId || !this.onDragPart) return;
      const x0 = this.axialAt(e.clientX, e.clientY);
      let started = false;
      const move = (ev) => {
        const x = this.axialAt(ev.clientX, ev.clientY);
        if (x == null || x0 == null) return;
        if (!started && Math.hypot(ev.clientX - e.clientX, ev.clientY - e.clientY) < 4) return;
        if (!started) { started = this.onDragPart(g.dataset.id, 0, 'start'); if (!started) { up(); return; } this.svg.setPointerCapture(e.pointerId); }
        this.onDragPart(g.dataset.id, x - x0, 'move');
      };
      const up = () => { this.svg.removeEventListener('pointermove', move); this.svg.removeEventListener('pointerup', up); this.svg.removeEventListener('pointercancel', up); if (started) { this.suppressClick = true; this.onDragPart(g.dataset.id, 0, 'end'); } };
      this.svg.addEventListener('pointermove', move);
      this.svg.addEventListener('pointerup', up);
      this.svg.addEventListener('pointercancel', up);
    });
    this.state = null;
    new ResizeObserver(() => this.state && this.render(this.state)).observe(container);
  }

  hitAt(target) {
    const g = target?.closest?.('[data-id]');
    if (!g) return null;
    const sub = target.closest('[data-part]');
    return { id: g.dataset.id, part: sub && g.contains(sub) ? sub.dataset.part : null };
  }

  buildTools() {
    const btn = (label, title, fn) => Object.assign(document.createElement('button'), { type: 'button', className: 'v2d-btn', textContent: label, title, ariaLabel: title, onclick: fn });
    this.rollOut = Object.assign(document.createElement('button'), { type: 'button', className: 'v2d-btn v2d-roll', title: tr('Ângulo de rolagem — clique para voltar a 0°'), onclick: () => this.setRoll(0) });
    this.orientBtn = btn('', '', () => { this.vertical = !this.vertical; store.set('evxf.view2d.vertical', this.vertical); this.rerender(); });
    const box = document.createElement('div');
    box.className = 'v2d-tools';
    box.setAttribute('role', 'toolbar');
    box.setAttribute('aria-label', tr('Girar a vista 2D'));
    box.append(btn('⟲', tr('Girar −15° em torno do eixo'), () => this.setRoll(this.roll - 15)), this.rollOut, btn('⟳', tr('Girar +15° em torno do eixo'), () => this.setRoll(this.roll + 15)), this.orientBtn);
    this.updateTools();
    return box;
  }

  updateTools() {
    this.rollOut.textContent = `${norm360(this.roll)}°`;
    this.orientBtn.textContent = this.vertical ? '⇄' : '⇅';
    this.orientBtn.title = this.vertical ? tr('Deitar o foguete (horizontal)') : tr('Pôr o foguete de pé (vertical)');
    this.orientBtn.setAttribute('aria-label', this.orientBtn.title);
  }

  setRoll(deg) {
    this.roll = norm360(deg);
    store.set('evxf.view2d.roll', this.roll);
    this.rerender();
  }

  rerender() { this.updateTools(); if (this.state) this.render(this.state); }

  /** Arrastar o fundo (ou a vista traseira) gira o foguete em torno do próprio eixo. */
  startRollDrag(e, rear = null) {
    const r0 = this.roll;
    const c = rear?.getBoundingClientRect();
    const a0 = c ? Math.atan2(e.clientY - (c.top + c.height / 2), e.clientX - (c.left + c.width / 2)) : 0;
    let moved = false;
    const move = (ev) => {
      if (!moved && Math.hypot(ev.clientX - e.clientX, ev.clientY - e.clientY) < 4) return;
      if (!moved) { moved = true; (rear ?? this.svg).setPointerCapture?.(e.pointerId); }
      const d = c ? (Math.atan2(ev.clientY - (c.top + c.height / 2), ev.clientX - (c.left + c.width / 2)) - a0) / DEG : (ev.clientX - e.clientX) * 0.6;
      this.roll = norm360(r0 + d);
      this.rerender();
    };
    const up = () => {
      window.removeEventListener('pointermove', move); window.removeEventListener('pointerup', up); window.removeEventListener('pointercancel', up);
      if (moved) { store.set('evxf.view2d.roll', this.roll); this.suppressClick = !rear; }
    };
    window.addEventListener('pointermove', move);
    window.addEventListener('pointerup', up);
    window.addEventListener('pointercancel', up);
  }

  /** Posição axial (m, a partir da ponta) sob um ponto da tela. */
  axialAt(clientX, clientY) {
    const ctm = (this.content ?? this.svg).getScreenCTM();
    if (!ctm || !this.state?.analysis) return null;
    return new DOMPoint(clientX, clientY).matrixTransform(ctm.inverse()).x / MM;
  }

  render(state) {
    this.state = state;
    const { analysis: an, selectedId, xray = true, deployed = false } = state;
    const svg = this.svg;
    while (svg.firstChild) svg.firstChild.remove();
    if (!an || !an.layout.external.length) return;
    const roll = this.roll;
    const vert = this.vertical;
    const L = an.layout.totalLength * MM;
    const Rmax = (an.dRef / 2) * MM;
    const finMax = Math.max(0, ...an.layout.parts.filter((p) => p.comp.type === 'fins').map((p) => p.comp.span * MM));
    const rotorMax = deployed ? Math.max(0, ...an.layout.parts.filter((p) => p.comp.type === 'rotor').map((p) => p.comp.bladeLength * MM)) : 0;
    const halfH = Rmax + Math.max(finMax, rotorMax) + Rmax * 0.4;
    const pad = Math.max(L * 0.05, 12);
    const motorOut = an.motorItem ? Math.max(0, (an.motorItem.x + an.motorItem.length) * MM - L) : 0;
    const vbX = -pad, vbY = -halfH - pad, vbW = L + motorOut + pad * 2 + (finMax > 0 ? finMax * 0.5 : 0), vbH = 2 * halfH + pad * 2.6;
    // vertical: conteúdo girado 90° (ponta para cima); a caixa de visão troca largura/altura
    if (vert) svg.setAttribute('viewBox', `${-(vbY + vbH) - pad * 0.4} ${vbX - pad * 0.7} ${vbH + pad * 0.4} ${vbW + pad * 0.7}`);
    else svg.setAttribute('viewBox', `${vbX} ${vbY} ${vbW} ${vbH}`);
    svg.setAttribute('preserveAspectRatio', 'xMidYMid meet');
    const [bw, bh] = vert ? [vbH + pad * 0.4, vbW + pad * 0.7] : [vbW, vbH];
    const pxPerUnit = Math.min(this.container.clientWidth / bw, this.container.clientHeight / bh) || 1;
    const fs = 11 / pxPerUnit;
    const sw = 1 / pxPerUnit;

    const defs = svgEl('defs', {},
      svgEl('pattern', { id: 'hatch', width: 6 / pxPerUnit, height: 6 / pxPerUnit, patternUnits: 'userSpaceOnUse', patternTransform: 'rotate(45)' },
        svgEl('line', { x1: 0, y1: 0, x2: 0, y2: 6 / pxPerUnit, stroke: C.kraftDark, 'stroke-width': 2 / pxPerUnit })),
      svgEl('linearGradient', { id: 'shine', x1: 0, y1: 0, x2: 0, y2: 1 },
        svgEl('stop', { offset: '0', 'stop-color': '#000', 'stop-opacity': 0.12 }),
        svgEl('stop', { offset: '0.22', 'stop-color': '#fff', 'stop-opacity': 0.28 }),
        svgEl('stop', { offset: '0.5', 'stop-color': '#fff', 'stop-opacity': 0 }),
        svgEl('stop', { offset: '1', 'stop-color': '#000', 'stop-opacity': 0.22 })),
      svgEl('pattern', { id: 'dots', width: 3 / pxPerUnit, height: 3 / pxPerUnit, patternUnits: 'userSpaceOnUse' },
        svgEl('circle', { cx: 1.5 / pxPerUnit, cy: 1.5 / pxPerUnit, r: 0.6 / pxPerUnit, fill: '#5E6573' })));
    svg.append(defs);
    const root = svgEl('g', { transform: vert ? 'rotate(90)' : null });
    this.content = root;
    svg.append(root);
    const add = (...els) => root.append(...els);
    // textos ficam sempre na horizontal, mesmo com o foguete de pé
    const text = (attrs, str) => svgEl('text', { ...attrs, transform: vert ? `rotate(-90 ${attrs.x} ${attrs.y})` : null }, str);

    const sel = (id) => (id === selectedId ? ' selected' : '');
    const stroke = C.stroke;
    const bodyOpacity = xray ? 0.28 : 0.95;
    const parts = an.layout.parts;
    const radiusAt = (p) => (p.parentExt ? p.parentExt.rFn(Math.min(p.parentExt.length, Math.max(0, p.x - p.parentExt.x))) * MM : Rmax);
    const innerAt = (p) => (p.parentExt ? innerRadiusOf(p.parentExt, Math.max(0, p.x - p.parentExt.x)) * MM : Rmax);
    const part = (key, ...kids) => svgEl('g', { 'data-part': key }, ...kids);

    // ---- aletas (atrás do corpo; as da frente são redesenhadas depois)
    const finsBack = svgEl('g'), finsFront = svgEl('g');
    for (const p of parts.filter((q) => q.comp.type === 'fins')) {
      const c = p.comp;
      const R = radiusAt(p);
      const gb = svgEl('g', { class: `part${sel(c.id)}`, 'data-id': c.id });
      const gf = svgEl('g', { class: `part${sel(c.id)}`, 'data-id': c.id });
      for (let i = 0; i < c.count; i++) {
        const ang = ((c.rotation ?? 0) + (i * 360) / c.count + roll) * DEG;
        const proj = Math.cos(ang);
        if (Math.abs(proj) < 0.06) continue;
        const behind = Math.sin(ang) < -0.1;
        const pts = finOutline(c).map(([fx, fy]) => `${(p.x * MM + fx * MM).toFixed(2)},${(-(R + fy * MM) * proj).toFixed(2)}`);
        const g = behind ? gb : gf;
        g.append(svgEl('polygon', { points: pts.join(' '), fill: c.color, 'fill-opacity': behind ? 0.45 : 0.95, stroke, 'stroke-width': sw }));
        // filete de epóxi na raiz
        if (c.filletRadius > 0 && !behind) {
          const fr = c.filletRadius * MM;
          g.append(part('fillet', svgEl('rect', { x: p.x * MM, y: Math.min(-R * proj, -(R + fr) * proj), width: c.rootChord * MM, height: fr * Math.abs(proj), fill: C.epoxy, 'fill-opacity': 0.85 })));
        }
        // aba que atravessa a parede (TTW) ou entra na fenda — visível com raio-X
        if (xray && (c.attachment === 'ttw' || c.attachment === 'slots')) {
          const depth = c.attachment === 'ttw' ? ((c.tabDepth || 0) * MM || R * 0.45) : Math.max((c.tabDepth || 0) * MM, (c.thickness || 0.002) * 1.5 * MM);
          const ri = Math.max(R - depth, R * 0.2);
          g.append(part(c.attachment === 'ttw' ? 'ttwTab' : 'slotRail', svgEl('rect', { x: p.x * MM + c.rootChord * MM * 0.08, y: Math.min(-R * proj, -ri * proj), width: c.rootChord * MM * 0.84, height: (R - ri) * Math.abs(proj), fill: c.color, 'fill-opacity': 0.75, stroke, 'stroke-width': sw * 0.5, 'stroke-dasharray': `${2 * sw} ${1.5 * sw}` })));
        }
      }
      finsBack.append(gb); finsFront.append(gf);
    }
    add(finsBack);

    // ---- guias de lançamento: ângulo próprio + rolagem
    const lugs = (front) => {
      const out = svgEl('g');
      for (const p of parts.filter((q) => q.comp.type === 'launchLug')) {
        const c = p.comp;
        const R = radiusAt(p);
        const a = ((c.rotation ?? 0) + 60 + roll) * DEG;
        const isFront = Math.sin(a) >= -0.1;
        if (isFront !== front) continue;
        const rr = R + (c.diameter * MM) / 2;
        const cy = -rr * Math.cos(a), hh = c.diameter * MM * Math.max(0.35, Math.abs(Math.sin(a)) * 0.5 + 0.5);
        out.append(svgEl('g', { class: `part${sel(c.id)}`, 'data-id': c.id },
          svgEl('rect', { x: p.x * MM, y: cy - hh / 2, width: p.length * MM, height: hh, rx: hh * 0.3, fill: c.color, 'fill-opacity': front ? 1 : 0.45, stroke, 'stroke-width': sw * 0.6 }),
          svgEl('title', {}, c.name)));
      }
      return out;
    };
    add(lugs(false));

    // ---- contorno externo
    for (const e of an.layout.external) {
      const c = e.comp;
      const n = c.type === 'body' ? 2 : 40;
      const top = [], bot = [];
      for (let i = 0; i <= n; i++) {
        const xl = (e.length * i) / n;
        const r = e.rFn(xl) * MM;
        top.push(`${((e.x + xl) * MM).toFixed(2)},${(-r).toFixed(2)}`);
        bot.push(`${((e.x + xl) * MM).toFixed(2)},${r.toFixed(2)}`);
      }
      const d = `M${top.join(' L')} L${bot.reverse().join(' L')} Z`;
      const g = svgEl('g', { class: `part${sel(c.id)}`, 'data-id': c.id },
        svgEl('path', { d, fill: c.color, 'fill-opacity': bodyOpacity, stroke, 'stroke-width': sw * 1.2 }));
      // brilho cilíndrico (dá volume ao perfil)
      if (!xray) {
        const r0 = e.rFn(e.length / 2) * MM;
        if (r0 > 0) g.append(svgEl('path', { d, fill: 'url(#shine)', 'pointer-events': 'none' }));
      }
      add(g);
      if (xray && c.type === 'nose' && c.shoulderLength > 0) {
        const r = (c.diameter / 2 - c.wallThickness) * MM;
        add(svgEl('rect', { class: 'internal', x: (e.x + e.length) * MM, y: -r, width: c.shoulderLength * MM, height: 2 * r, fill: 'none', stroke: c.color === '#F3F5F8' ? '#637083' : c.color, 'stroke-width': sw, 'pointer-events': 'none' }));
      }
    }
    add(finsFront, lugs(true));

    // ---- rotor (pás), com rolagem
    for (const p of parts.filter((q) => q.comp.type === 'rotor')) {
      const c = p.comp;
      const R = radiusAt(p);
      const g = svgEl('g', { class: `part${sel(c.id)}`, 'data-id': c.id });
      const xh = p.x * MM;
      const bl = c.bladeLength * MM, t = Math.max(c.bladeThickness * MM, 1.2);
      for (let i = 0; i < c.bladeCount; i++) {
        const ang = ((i * 360) / c.bladeCount + roll) * DEG;
        const proj = Math.cos(ang);
        if (Math.abs(proj) < 0.06 && !deployed) continue;
        const op = Math.sin(ang) < -0.1 ? 0.5 : 1;
        if (deployed) {
          const a = (c.deployAngle ?? 85) * DEG;
          const ex = xh + bl * Math.cos(a), ey = R + bl * Math.sin(a);
          g.append(part('blade', svgEl('line', { x1: xh, y1: -R * proj, x2: ex, y2: -ey * proj, stroke: c.color, 'stroke-opacity': op, 'stroke-width': Math.max(c.bladeChord * MM * 0.25 * Math.abs(Math.sin(ang)) + 2 * sw, 2 * sw), 'stroke-linecap': 'round' })));
        } else {
          const y0 = proj > 0 ? -(R + t) : R;
          g.append(part('blade', svgEl('rect', { x: xh, y: y0 * Math.abs(proj), width: bl, height: t, fill: c.color, 'fill-opacity': op, stroke, 'stroke-width': sw * 0.7 })));
        }
        // dobradiça (pino) de cada pá
        if (Math.abs(proj) > 0.2) {
          const pinR = Math.max(1.6 * sw, 1.4);
          g.append(part(c.hingeType === 'tape' ? 'tapeHinge' : 'hingePin', svgEl('circle', { cx: xh, cy: -(R + t * 0.5) * proj, r: pinR, fill: c.hingeType === 'tape' ? C.tape : C.steel, 'fill-opacity': op, stroke, 'stroke-width': sw * 0.5 })));
        }
      }
      // trava: laço de náilon (fio de queima) ou pinos de servo envolvendo as pás dobradas
      if (!deployed && (c.retention ?? 'burnWire') !== 'none') {
        const xl = xh + bl * Math.min(1, Math.max(0.3, c.retentionAt ?? 0.85));
        const key = c.retention === 'servoPin' ? 'servoPin' : 'nylonLoop';
        g.append(part(key,
          svgEl('line', { x1: xl, y1: -(R + t + 1.5 * sw), x2: xl, y2: R + t + 1.5 * sw, stroke: key === 'servoPin' ? C.steel : C.nylon, 'stroke-width': sw * 1.6, 'stroke-dasharray': key === 'servoPin' ? `${3 * sw} ${2 * sw}` : null }),
          svgEl('line', { x1: xl, y1: -(R + t + 1.5 * sw), x2: xl, y2: R + t + 1.5 * sw, stroke, 'stroke-width': sw * 0.4 })));
      }
      g.append(svgEl('title', {}, c.name));
      add(g);
    }

    // ---- fixações externas (parafusos, rebites, fitas, juntas) — sempre visíveis
    for (const p of parts.filter((q) => q.comp.type === 'fastener')) {
      const g = this.drawFastener(p, radiusAt(p), innerAt(p), { roll, xray, sw, sel, part });
      if (g) add(g);
    }

    // ---- internos
    if (xray) {
      for (const p of parts) {
        const c = p.comp;
        if (!p.parent || c.type === 'fastener') continue;
        const x = p.x * MM, len = p.length * MM;
        const g = svgEl('g', { class: `part${sel(c.id)}`, 'data-id': c.id });
        const inner = innerAt(p);
        switch (c.type) {
          case 'innerTube': {
            const r = (c.diameter / 2) * MM, w = Math.max((c.wallThickness ?? 0.0008) * MM, sw);
            g.append(svgEl('rect', { class: 'internal', x, y: -r, width: len, height: 2 * r, fill: c.color, 'fill-opacity': 0.14, stroke: c.color, 'stroke-width': sw * 1.2 }));
            for (const s of [-1, 1]) g.append(svgEl('rect', { x, y: s < 0 ? -r : r - w, width: len, height: w, fill: c.color, 'fill-opacity': 0.7 }));
            break;
          }
          case 'ring': {
            const ro = c.outerDiameter > 0 ? (c.outerDiameter / 2) * MM : inner;
            const ri = (c.innerDiameter / 2) * MM;
            g.append(svgEl('rect', { x, y: -ro, width: Math.max(len, sw * 2), height: ro - ri, fill: c.color, stroke, 'stroke-width': sw * 0.6 }));
            g.append(svgEl('rect', { x, y: ri, width: Math.max(len, sw * 2), height: ro - ri, fill: c.color, stroke, 'stroke-width': sw * 0.6 }));
            break;
          }
          case 'mass': {
            const r = Math.min((c.diameter / 2) * MM, inner);
            this.drawMount(g, c, x, len, r, inner, { sw, part });
            g.append(svgEl('rect', { x, y: -r, width: len, height: 2 * r, rx: r * 0.25, fill: c.color, 'fill-opacity': 0.8, stroke, 'stroke-width': sw * 0.6 }));
            this.drawMassDetail(g, c, x, len, r, { sw, part });
            break;
          }
          case 'parachute': case 'streamer': {
            const r = inner * 0.8;
            g.append(svgEl('rect', { x, y: -r, width: len, height: 2 * r, rx: r * 0.5, fill: c.color, 'fill-opacity': 0.7, stroke, 'stroke-width': sw * 0.6 }));
            break;
          }
          case 'rotor': {
            g.append(svgEl('rect', { class: 'internal', x, y: -inner, width: len, height: 2 * inner, fill: c.color, 'fill-opacity': 0.12, stroke: c.color, 'stroke-width': sw }));
            break;
          }
          default: break;
        }
        if (g.childNodes.length) { g.append(svgEl('title', {}, c.name)); add(g); }
      }
      if (an.motor?.kind === 'water') {
        const water = an.layout.external.find((e) => e.comp.type === 'body' && Math.abs(e.x + e.length / 2 - an.propX) < e.length);
        if (water) {
          const r = innerRadiusOf(water, water.length / 2) * MM;
          const colLen = Math.min(2 * (water.x + water.length - an.propX) * MM, water.length * MM);
          add(svgEl('rect', { x: (water.x + water.length) * MM - colLen, y: -r, width: colLen, height: 2 * r, fill: '#2A4C9C', 'fill-opacity': 0.35, 'pointer-events': 'none' }));
        }
      }
    }
    // ---- motor: em corte com raio-X; sem raio-X só a parte que fica para fora (bocal, ignitor)
    if (an.motorItem) add(this.drawMotor(an, { xray, sw, part, L, sel }));

    // ---- marcadores CG / CP
    const mr = Math.max(Rmax * 0.32, 5 / pxPerUnit);
    const cgX = an.liftoff.cg * MM, cpX = an.cp * MM;
    const cg = svgEl('g', { 'aria-label': tr('Centro de gravidade'), 'pointer-events': 'none' },
      svgEl('circle', { cx: cgX, cy: 0, r: mr, fill: '#fff', stroke: '#16317A', 'stroke-width': sw * 1.5 }),
      svgEl('path', { d: `M${cgX},0 L${cgX},${-mr} A${mr},${mr} 0 0 1 ${cgX + mr},0 Z M${cgX},0 L${cgX},${mr} A${mr},${mr} 0 0 1 ${cgX - mr},0 Z`, fill: '#16317A' }));
    const cp = svgEl('g', { 'aria-label': tr('Centro de pressão'), 'pointer-events': 'none' },
      svgEl('circle', { cx: cpX, cy: 0, r: mr, fill: '#fff', stroke: '#7E8593', 'stroke-width': sw * 1.5 }),
      svgEl('circle', { cx: cpX, cy: 0, r: mr * 0.35, fill: '#7E8593' }));
    add(cg, cp);
    const labelY = -halfH + fs * 0.6;
    const close = Math.abs(cgX - cpX) < fs * (vert ? 1.6 : 6);
    if (vert) {
      add(text({ x: cgX, y: labelY, 'text-anchor': 'start', 'dominant-baseline': 'middle', fill: '#16317A', class: 'marker-label', 'font-size': fs, dy: close ? -fs * 0.6 : 0 }, `CG ${cgX.toFixed(0)} mm`));
      add(text({ x: cpX, y: labelY, 'text-anchor': 'start', 'dominant-baseline': 'middle', fill: '#7E8593', class: 'marker-label', 'font-size': fs, dy: close ? fs * 0.6 : 0 }, `CP ${cpX.toFixed(0)} mm`));
    } else {
      add(text({ x: cgX, y: labelY, 'text-anchor': close ? 'end' : 'middle', fill: '#16317A', class: 'marker-label', 'font-size': fs }, `CG ${cgX.toFixed(0)} mm`));
      add(text({ x: cpX + (close ? fs * 0.6 : 0), y: labelY, 'text-anchor': close ? 'start' : 'middle', fill: '#7E8593', class: 'marker-label', 'font-size': fs }, `CP ${cpX.toFixed(0)} mm`));
    }
    add(svgEl('line', { x1: cgX, y1: labelY + fs * 0.4, x2: cgX, y2: -mr, stroke: '#16317A', 'stroke-width': sw, 'stroke-dasharray': `${3 * sw} ${2 * sw}` }));
    add(svgEl('line', { x1: cpX, y1: labelY + fs * 0.4, x2: cpX, y2: -mr, stroke: '#7E8593', 'stroke-width': sw, 'stroke-dasharray': `${3 * sw} ${2 * sw}` }));

    // ---- cotas
    const dimY = halfH + pad * 0.6;
    const dimLabel = tr('{L} mm · Ø {D} mm · margem {m} cal', { L: L.toFixed(0), D: (Rmax * 2).toFixed(1), m: an.stability.toFixed(2) }) + (an.stabilityBasis === 'burnout' ? tr(' (sem água)') : '');
    add(svgEl('g', {},
      svgEl('line', { class: 'dim', x1: 0, y1: dimY, x2: L, y2: dimY, 'stroke-width': sw }),
      svgEl('line', { class: 'dim', x1: 0, y1: dimY - fs * 0.5, x2: 0, y2: dimY + fs * 0.5, 'stroke-width': sw }),
      svgEl('line', { class: 'dim', x1: L, y1: dimY - fs * 0.5, x2: L, y2: dimY + fs * 0.5, 'stroke-width': sw }),
      vert
        ? text({ class: 'dim-text', x: -fs * 1.1, y: dimY, 'text-anchor': 'start', 'font-size': fs }, dimLabel)
        : text({ class: 'dim-text', x: L / 2, y: dimY - fs * 0.4, 'text-anchor': 'middle', 'font-size': fs }, dimLabel)));

    this.renderRear(an, deployed);
    // ficha aberta: atualiza ou fecha se a peça sumiu / raio-X desligado
    this.info.refresh((h) => xray && (h.id === MOTOR_ID ? !!an.motorItem : parts.some((q) => q.comp.id === h.id)));
    const nose = an.layout.external.find((e) => e.comp.type === 'nose');
    this.svg.setAttribute('aria-label', tr('Perfil do foguete: {L} mm de comprimento, coifa {shape}, margem de estabilidade {m} calibres.', { L: L.toFixed(0), shape: tr(NOSE_SHAPES.find((s) => s.id === nose?.comp.shape)?.name ?? '—'), m: an.stability.toFixed(2) }));
  }

  /** Motor em corte (raio-X) + retenção no fim do tubo-motor; sem raio-X, só o que fica exposto. */
  drawMotor(an, { xray, sw, part, L }) {
    const m = an.motorItem, motor = an.motor;
    const x0 = m.x * MM, len = m.length * MM, ro = (m.diameter / 2) * MM, xe = x0 + len;
    const g = svgEl('g', { class: 'part', 'data-id': MOTOR_ID, 'aria-label': tr('Motor: {name}', { name: motor.name }) });
    const cfg = motor.config;
    const wall = Math.max((cfg?.casing?.wallThickness ?? m.diameter * 0.08) * MM, sw);
    const ri = Math.max(ro - wall, ro * 0.6);
    const mount = an.layout.parts.find((p) => p.comp.type === 'innerTube' && p.comp.isMotorMount);
    const tubeEnd = mount ? (mount.x + mount.length) * MM : xe;
    const tubeR = mount ? (mount.comp.diameter / 2) * MM : ro;
    const exposedFrom = xray ? x0 : Math.min(L, tubeEnd);

    if (xray) {
      // invólucro (corte: paredes + interior)
      g.append(part('motorCasing',
        svgEl('rect', { x: x0, y: -ro, width: len, height: wall, fill: 'url(#hatch)', stroke: C.kraftDark, 'stroke-width': sw * 0.6 }),
        svgEl('rect', { x: x0, y: ro - wall, width: len, height: wall, fill: 'url(#hatch)', stroke: C.kraftDark, 'stroke-width': sw * 0.6 }),
        svgEl('rect', { x: x0, y: -ro, width: len, height: 2 * ro, fill: C.kraft, 'fill-opacity': 0.18, stroke: C.kraftDark, 'stroke-width': sw })));
      if (motor.kind === 'sugar' && cfg) {
        const gr = cfg.grains, nz = cfg.nozzle;
        const nl = Math.min((nz?.length ?? m.length * 0.16) * MM, len * 0.3);
        const gap = 1;
        const grainsLen = gr.count * gr.length * MM + (gr.count - 1) * gap;
        const scale = Math.min(1, (len - nl - 4) / grainsLen);
        const bh = Math.max(4, len - nl - grainsLen * scale);
        const rc = (gr.coreDiameter / 2) * MM, rg = Math.min((gr.outerDiameter / 2) * MM, ri);
        g.append(part('forwardCap', svgEl('rect', { x: x0, y: -ri, width: bh, height: 2 * ri, fill: C.clay, stroke: C.kraftDark, 'stroke-width': sw * 0.5 })));
        let xx = x0 + bh;
        for (let i = 0; i < gr.count; i++) {
          const gl = gr.length * MM * scale;
          for (const s of [-1, 1]) {
            g.append(part('grain', svgEl('rect', { x: xx, y: s < 0 ? -rg : rc, width: gl, height: rg - rc, fill: C.prop, stroke: '#8a7f66', 'stroke-width': sw * 0.5 })));
            if (gr.inhibitOuter && rg < ri) g.append(part('inhibitor', svgEl('rect', { x: xx, y: s < 0 ? -ri : rg, width: gl, height: ri - rg, fill: '#7E8593' })));
          }
          xx += gl + gap * scale;
        }
        this.drawNozzle(g, xe - nl, nl, ri, (nz.throatDiameter / 2) * MM, Math.min((nz.exitDiameter / 2) * MM, ri * 0.95), Math.min(rc * 1.3, ri * 0.8), 'nozzle', { sw, part });
        // ignitor: cabeça no núcleo, fios saindo pelo bocal
        const head = x0 + bh + gr.length * MM * scale * 0.6;
        g.append(part('igniter', svgEl('rect', { x: head - 2, y: -rc * 0.45, width: 4, height: rc * 0.9, rx: rc * 0.3, fill: C.red })));
      } else {
        const nl = len * 0.12, pl = len * 0.5, dl = len * 0.18;
        this.drawNozzle(g, xe - nl, nl, ri, ro * 0.16, ro * 0.4, ro * 0.22, 'clayNozzle', { sw, part });
        g.append(part('propellant', svgEl('rect', { x: xe - nl - pl, y: -ri, width: pl, height: 2 * ri, fill: '#3a3f4a' })));
        g.append(part('delay', svgEl('rect', { x: xe - nl - pl - dl, y: -ri, width: dl, height: 2 * ri, fill: '#6b6f78' })));
        g.append(part('ejectionCap', svgEl('rect', { x: x0, y: -ri, width: Math.max(2, len * 0.02), height: 2 * ri, fill: '#fff', stroke: C.kraftDark, 'stroke-width': sw * 0.5 })));
      }
    } else if (xe > exposedFrom + 0.5) {
      // parte do motor que aparece para fora da cauda
      g.append(part('motorCasing', svgEl('rect', { x: exposedFrom, y: -ro, width: xe - exposedFrom, height: 2 * ro, fill: C.kraft, stroke: C.kraftDark, 'stroke-width': sw })));
    }
    // face traseira do bocal: sempre visível
    const exitR = motor.kind === 'sugar' && cfg ? Math.min((cfg.nozzle.exitDiameter / 2) * MM, ri * 0.95) : ro * 0.4;
    g.append(part(motor.kind === 'sugar' ? 'nozzle' : 'clayNozzle', svgEl('rect', { x: xe - Math.max(1, sw * 2), y: -ri, width: Math.max(1, sw * 2), height: 2 * ri, fill: C.clay, stroke: C.kraftDark, 'stroke-width': sw * 0.5 }),
      svgEl('rect', { x: xe - Math.max(1, sw * 2), y: -exitR, width: Math.max(1, sw * 2), height: 2 * exitR, fill: '#2b2f38' })));
    // fios do ignitor saindo do bocal (só motores com ignição elétrica)
    if (motor.kind === 'sugar') {
      for (const [s, col] of [[-1, C.red], [1, C.black]]) {
        g.append(part('igniterWire', svgEl('path', { d: `M${xray ? xe - len * 0.4 : xe} ${s * 0.4} L${xe} ${s * 0.5} Q${xe + 8} ${s * 3} ${xe + 18} ${s * 6}`, fill: 'none', stroke: col, 'stroke-width': Math.max(sw * 1.2, 0.5) })));
      }
    }
    // retenção do motor no fim do tubo-motor
    const ret = mount?.comp.motorRetention ?? 'friction';
    const showRet = xray || tubeEnd >= L - 3;
    if (mount && showRet) {
      if (ret === 'hook') {
        const hx = tubeEnd - Math.min(mount.length * MM * 0.55, 45);
        g.append(part('motorHook', svgEl('path', { d: `M${hx} ${-tubeR - 0.6} L${tubeEnd + 1} ${-tubeR - 0.6} L${xe + 1.2} ${-tubeR - 0.6} L${xe + 1.2} ${-ri * 0.7}`, fill: 'none', stroke: C.steel, 'stroke-width': Math.max(1.2, sw * 2), 'stroke-linejoin': 'round' }),
          svgEl('rect', { x: hx + 4, y: -tubeR - 1.4, width: 6, height: 1.6, fill: C.tape })));
      } else if (ret === 'tape') {
        g.append(part('motorTape', svgEl('rect', { x: tubeEnd - 3, y: -Math.max(tubeR, ro) - 0.8, width: Math.max(xe - tubeEnd, 0) + 6, height: 2 * (Math.max(tubeR, ro) + 0.8), rx: 1, fill: C.tape, 'fill-opacity': 0.75, stroke: '#7E8593', 'stroke-width': sw * 0.5 })));
      } else if (ret === 'screwCap') {
        const cr = tubeR + 2.5;
        g.append(part('screwCap',
          svgEl('rect', { x: tubeEnd - 8, y: -cr + 0.8, width: 8, height: 2 * (cr - 0.8), fill: '#5E6573', 'fill-opacity': 0.9 }),
          svgEl('rect', { x: Math.max(tubeEnd, xe) - 1, y: -cr, width: 5, height: 2 * cr, rx: 1, fill: '#434957', stroke: C.stroke, 'stroke-width': sw * 0.5 }),
          svgEl('rect', { x: Math.max(tubeEnd, xe) - 1, y: -exitR * 1.15, width: 5, height: 2 * exitR * 1.15, fill: '#1C1F26' })));
        for (let i = 0; i < 4; i++) g.lastChild.append(svgEl('line', { x1: tubeEnd - 7 + i * 2, y1: -cr + 0.8, x2: tubeEnd - 7 + i * 2, y2: cr - 0.8, stroke: '#A3A9B5', 'stroke-width': sw * 0.5 }));
      } else if (xray) {
        // atrito: camadas de fita crepe na frente do motor
        g.append(part('frictionFit', svgEl('rect', { x: x0 + len * 0.05, y: -ro - 0.5, width: Math.min(10, len * 0.12), height: 2 * ro + 1, fill: '#E3D9B8', 'fill-opacity': 0.8 })));
      }
    }
    g.append(svgEl('title', {}, tr('Motor: {name}', { name: motor.name })));
    return g;
  }

  drawNozzle(g, x, nl, ri, rt, re, rin, key, { sw, part }) {
    // perfil C-D (entrada → garganta → saída) em corte, as duas metades
    for (const s of [-1, 1]) {
      const pts = [[x, rin], [x + nl * 0.45, rt], [x + nl, re], [x + nl, ri], [x, ri]].map(([px, py]) => `${px.toFixed(2)},${(s * py).toFixed(2)}`);
      g.append(part(key, svgEl('polygon', { points: pts.join(' '), fill: C.clay, stroke: '#8a7f66', 'stroke-width': sw * 0.5 })));
    }
  }

  /** Detalhes desenhados por cima da massa (placas, conectores) conforme o modelo. */
  drawMassDetail(g, c, x, len, r, { sw, part }) {
    const v = variantOf(c);
    if (v === 'burnWire') {
      g.append(part('nichrome', svgEl('path', { d: `M${x + len * 0.2} 0 q${len * 0.075} ${-r * 0.5} ${len * 0.15} 0 t${len * 0.15} 0 t${len * 0.15} 0 t${len * 0.15} 0`, fill: 'none', stroke: '#C3CAD8', 'stroke-width': Math.max(sw * 1.4, 0.4) })));
    } else if (v === 'flightComputer' || v === 'arduinoNano' || v === 'esp32') {
      g.append(part('nano', svgEl('rect', { x: x + len * 0.1, y: -r * 0.55, width: len * 0.55, height: r * 0.5, fill: '#16317A', stroke: C.stroke, 'stroke-width': sw * 0.4 })));
    } else if (v === 'lipo') {
      g.append(part('jst', svgEl('rect', { x: x + len - 2, y: -1.5, width: 4, height: 3, fill: '#fff', stroke: C.stroke, 'stroke-width': sw * 0.4 })));
    }
  }

  /** Como a massa fica presa: trenó, abraçadeiras, velcro, parafusos, cola ou espuma. */
  drawMount(g, c, x, len, r, inner, { sw, part }) {
    const m = c.mount ?? 'none';
    if (m === 'sled') {
      const px = x - len * 0.08, pl = len * 1.16;
      g.append(part('sledPlate', svgEl('rect', { x: px, y: r, width: pl, height: Math.max(1.6, sw * 2), fill: C.wood, stroke: C.stroke, 'stroke-width': sw * 0.4 })));
      for (const s of [-1, 1]) g.append(part('threadedRod', svgEl('line', { x1: px - 6, y1: s * inner * 0.7, x2: px + pl + 6, y2: s * inner * 0.7, stroke: C.steel, 'stroke-width': Math.max(1, sw * 1.6), 'stroke-opacity': 0.8 })));
    } else if (m === 'zipTie') {
      for (const f of [0.25, 0.75]) g.append(part('zipTie', svgEl('rect', { x: x + len * f - 1, y: -r - 0.7, width: 2, height: 2 * r + 1.4, rx: 0.6, fill: '#1C1F26', 'fill-opacity': 0.85 })));
    } else if (m === 'velcro') {
      g.append(part('velcro', svgEl('rect', { x: x + len * 0.1, y: r, width: len * 0.8, height: Math.max(1.5, sw * 2), fill: 'url(#dots)', stroke: '#434957', 'stroke-width': sw * 0.4 })));
    } else if (m === 'screws') {
      for (const f of [0.15, 0.85]) {
        g.append(part('mountScrews', svgEl('line', { x1: x + len * f, y1: -inner, x2: x + len * f, y2: inner * 0.2, stroke: C.steel, 'stroke-width': Math.max(1, sw * 1.6) }),
          svgEl('rect', { x: x + len * f - 1.6, y: -inner - 1, width: 3.2, height: 1.2, fill: C.steel })));
      }
    } else if (m === 'glue') {
      for (const s of [x - 1.5, x + len]) g.append(part('glue', svgEl('rect', { x: s, y: r * 0.3, width: 1.5, height: r * 0.7, fill: C.epoxy })));
    } else if (m === 'foam') {
      g.append(part('foam', svgEl('rect', { x: x - 3, y: -inner, width: len + 6, height: 2 * inner, rx: 2, fill: '#E8D7A8', 'fill-opacity': 0.45, stroke: '#C9B98A', 'stroke-width': sw * 0.5 })));
    }
  }

  /** Fixação editável (parafuso, rebite, barra roscada, espaçador, fita, junta de epóxi, abraçadeira, velcro). */
  drawFastener(p, R, inner, { roll, xray, sw, sel, part }) {
    const c = p.comp;
    const g = svgEl('g', { class: `part${sel(c.id)}`, 'data-id': c.id });
    const x = p.x * MM, size = Math.max((c.size ?? 0.003) * MM, 0.5), len = (c.length ?? 0.01) * MM;
    const count = Math.max(1, c.count ?? 1);
    const kind = c.kind ?? 'screw';
    const col = c.color || C.steel;
    for (let i = 0; i < count; i++) {
      const a = ((c.angle ?? 0) + (i * 360) / count + roll) * DEG;
      const proj = Math.cos(a), front = Math.sin(a) >= -0.1;
      if (kind === 'screw' || kind === 'rivet') {
        if (xray) g.append(svgEl('line', { x1: x + size, y1: -R * proj, x2: x + size, y2: -(R - Math.min(len, R)) * proj, stroke: col, 'stroke-width': size * 0.55, 'stroke-opacity': front ? 0.9 : 0.4 }));
        if (!front && !xray) continue;
        const hr = size * (kind === 'rivet' ? 0.9 : 1);
        g.append(svgEl('ellipse', { cx: x + size, cy: -(R + 0.3) * proj, rx: hr, ry: Math.max(hr * Math.abs(Math.sin(a)), hr * 0.35), fill: col, 'fill-opacity': front ? 1 : 0.4, stroke: C.stroke, 'stroke-width': sw * 0.5 }));
        if (kind === 'screw' && front && Math.abs(Math.sin(a)) > 0.5) g.append(svgEl('path', { d: `M${x + size - hr * 0.6} ${-(R + 0.3) * proj} h${hr * 1.2} M${x + size} ${-(R + 0.3) * proj - hr * 0.6 * Math.abs(Math.sin(a))} v${hr * 1.2 * Math.abs(Math.sin(a))}`, stroke: '#434957', 'stroke-width': sw * 0.7 }));
      } else if (kind === 'threadedRod' || kind === 'standoff') {
        if (!xray) continue;
        const ro = Math.min((c.radialOffset ?? 0.006) * MM, inner - size / 2);
        const y = -ro * proj;
        g.append(svgEl('rect', { x, y: y - size / 2, width: len, height: size, fill: kind === 'standoff' ? '#C9A66B' : col, 'fill-opacity': front ? 0.95 : 0.45, stroke: C.stroke, 'stroke-width': sw * 0.3 }));
        if (kind === 'threadedRod') for (const nx of [x - size * 0.6, x + len - size * 0.6]) g.append(part('nut', svgEl('rect', { x: nx, y: y - size, width: size * 1.2, height: size * 2, fill: C.steel, stroke: C.stroke, 'stroke-width': sw * 0.4 })));
      }
      if (kind !== 'screw' && kind !== 'rivet' && kind !== 'threadedRod' && kind !== 'standoff') break; // padrões radiais só para parafusos/rebites/barras
    }
    if (kind === 'tapeBand') {
      g.append(svgEl('rect', { x, y: -R - 0.25, width: Math.max(size, len), height: 2 * R + 0.5, fill: col, 'fill-opacity': 0.8, stroke: '#7E8593', 'stroke-width': sw * 0.4 }));
    } else if (kind === 'epoxyJoint') {
      const w = Math.max(size, 1);
      for (const s of [-1, 1]) g.append(svgEl('path', { d: `M${x} ${s * R} q${w / 2} ${s * w * 0.6} ${w} 0 z`, fill: col || C.epoxy, stroke: '#8a6f3e', 'stroke-width': sw * 0.4 }));
      if (xray) g.append(svgEl('rect', { x, y: -inner, width: w, height: 2 * inner, fill: col || C.epoxy, 'fill-opacity': 0.35 }));
    } else if (kind === 'zipTie') {
      if (xray) { const ro = Math.min((c.radialOffset ?? 0) * MM || inner * 0.8, inner); g.append(svgEl('rect', { x, y: -ro, width: Math.max(size, 1.5), height: 2 * ro, rx: 0.6, fill: col, 'fill-opacity': 0.9 })); }
    } else if (kind === 'velcro') {
      if (xray) g.append(svgEl('rect', { x, y: inner - 1.6, width: Math.max(len, 4), height: 1.6, fill: 'url(#dots)', stroke: '#434957', 'stroke-width': sw * 0.4 }));
    }
    if (!g.childNodes.length) return null;
    g.append(svgEl('title', {}, c.name));
    return g;
  }

  /** Pequena vista traseira (disposição angular); arraste-a para girar o foguete. */
  renderRear(an, deployed) {
    let inset = this.container.querySelector('.rear-inset');
    if (!inset) {
      inset = document.createElement('div');
      inset.className = 'rear-inset';
      inset.title = tr('Vista traseira — arraste para girar');
      inset.addEventListener('pointerdown', (e) => { if (e.button === 0) { e.preventDefault(); this.startRollDrag(e, inset); } });
      this.container.append(inset);
    }
    const roll = this.roll;
    const R = (an.dRef / 2) * MM;
    const fins = an.layout.parts.filter((p) => p.comp.type === 'fins');
    const rotor = an.layout.parts.find((p) => p.comp.type === 'rotor');
    const span = Math.max(R * 0.5, ...fins.map((p) => p.comp.span * MM), deployed && rotor ? rotor.comp.bladeLength * MM : 0);
    const S = R + span;
    const s = svgEl('svg', { viewBox: `${-S * 1.1} ${-S * 1.1} ${S * 2.2} ${S * 2.2}`, width: '100%', height: '100%' });
    const pol = (deg, r) => [r * Math.cos(deg * DEG - Math.PI / 2), r * Math.sin(deg * DEG - Math.PI / 2)];
    if (deployed && rotor) {
      const c = rotor.comp;
      for (let i = 0; i < c.bladeCount; i++) {
        const [x2, y2] = pol((i * 360) / c.bladeCount + roll + 23, R + c.bladeLength * MM);
        s.append(svgEl('line', { x1: 0, y1: 0, x2, y2, stroke: c.color, 'stroke-width': c.bladeChord * MM, 'stroke-opacity': 0.5 }));
      }
    }
    for (const p of fins) {
      const c = p.comp;
      for (let i = 0; i < c.count; i++) {
        const d = (c.rotation ?? 0) + (i * 360) / c.count + roll;
        const [x1, y1] = pol(d, R), [x2, y2] = pol(d, R + c.span * MM);
        s.append(svgEl('line', { x1, y1, x2, y2, stroke: c.color, 'stroke-width': Math.max(c.thickness * MM, S * 0.03) }));
      }
    }
    for (const p of an.layout.parts.filter((q) => q.comp.type === 'launchLug')) {
      const [cx, cy] = pol((p.comp.rotation ?? 0) + 60 + roll, R + (p.comp.diameter * MM) / 2);
      s.append(svgEl('circle', { cx, cy, r: (p.comp.diameter * MM) / 2, fill: p.comp.color, stroke: '#0B1B47', 'stroke-width': S * 0.012 }));
    }
    s.append(svgEl('circle', { cx: 0, cy: 0, r: R, fill: '#16317A', 'fill-opacity': 0.85, stroke: '#0B1B47', 'stroke-width': S * 0.02 }));
    if (an.motorItem) s.append(svgEl('circle', { cx: 0, cy: 0, r: (an.motorItem.diameter / 2) * MM, fill: C.kraft, stroke: C.kraftDark, 'stroke-width': S * 0.015 }));
    // marcador do lado que está de frente para quem olha a vista lateral
    const [mx, my] = pol(90, S * 1.02);
    s.append(svgEl('circle', { cx: mx, cy: my, r: S * 0.05, fill: '#7E8593' }));
    inset.replaceChildren(s);
  }
}
