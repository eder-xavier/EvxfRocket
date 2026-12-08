import { finOutline } from '../model/geometry.js';
import { innerRadiusOf } from '../model/rocketModel.js';
import { NOSE_SHAPES } from '../model/geometry.js';
import { t as tr } from '../i18n/i18n.js';

const NS = 'http://www.w3.org/2000/svg';
const svgEl = (tag, attrs = {}, ...kids) => {
  const el = document.createElementNS(NS, tag);
  for (const [k, v] of Object.entries(attrs)) if (v != null) el.setAttribute(k, v);
  kids.flat().forEach((k) => k && el.append(k));
  return el;
};
const MM = 1000; // desenho em milímetros

/**
 * Vista 2D (perfil lateral) em SVG: contorno externo, componentes internos, motor,
 * marcadores de CG/CP, cotas e vista traseira. Clique seleciona componentes.
 */
export class View2D {
  constructor(container, { onSelect, onDragPart }) {
    this.container = container;
    this.onSelect = onSelect;
    this.onDragPart = onDragPart;
    this.svg = svgEl('svg', { role: 'img', 'aria-label': tr('Perfil do foguete') });
    this.badge = Object.assign(document.createElement('div'), { className: 'view-badge', textContent: 'Vista lateral 2D' });
    this.hint = Object.assign(document.createElement('div'), { className: 'view-hint', textContent: 'Clique numa peça para editar' });
    container.append(this.svg, this.badge, this.hint);
    this.svg.addEventListener('click', (e) => {
      const g = e.target.closest('[data-id]');
      if (g) this.onSelect(g.dataset.id);
    });
    // Arrastar horizontalmente uma peça interna selecionada muda sua posição.
    this.svg.addEventListener('pointerdown', (e) => {
      const g = e.target.closest('[data-id]');
      if (!g || e.button !== 0 || g.dataset.id !== this.state?.selectedId || !this.onDragPart) return;
      const x0 = this.axialAt(e.clientX, e.clientY);
      let started = false;
      const move = (ev) => {
        const x = this.axialAt(ev.clientX, ev.clientY);
        if (x == null || x0 == null) return;
        if (!started && Math.abs(ev.clientX - e.clientX) < 4) return;
        if (!started) { started = this.onDragPart(g.dataset.id, 0, 'start'); if (!started) { up(); return; } this.svg.setPointerCapture(e.pointerId); }
        this.onDragPart(g.dataset.id, x - x0, 'move');
      };
      const up = () => { this.svg.removeEventListener('pointermove', move); this.svg.removeEventListener('pointerup', up); this.svg.removeEventListener('pointercancel', up); if (started) this.onDragPart(g.dataset.id, 0, 'end'); };
      this.svg.addEventListener('pointermove', move);
      this.svg.addEventListener('pointerup', up);
      this.svg.addEventListener('pointercancel', up);
    });
    this.state = null;
    new ResizeObserver(() => this.state && this.render(this.state)).observe(container);
  }

  /** Posição axial (m, a partir da ponta) sob um ponto da tela. */
  axialAt(clientX, clientY) {
    const ctm = this.svg.getScreenCTM();
    if (!ctm || !this.state?.analysis) return null;
    return new DOMPoint(clientX, clientY).matrixTransform(ctm.inverse()).x / MM;
  }

  render(state) {
    this.state = state;
    const { analysis: an, selectedId, xray = true, deployed = false } = state;
    const svg = this.svg;
    while (svg.firstChild) svg.firstChild.remove();
    if (!an || !an.layout.external.length) return;
    const L = an.layout.totalLength * MM;
    const Rmax = (an.dRef / 2) * MM;
    const finMax = Math.max(0, ...an.layout.parts.filter((p) => p.comp.type === 'fins').map((p) => p.comp.span * MM));
    const rotorMax = deployed ? Math.max(0, ...an.layout.parts.filter((p) => p.comp.type === 'rotor').map((p) => p.comp.bladeLength * MM)) : 0;
    const halfH = Rmax + Math.max(finMax, rotorMax) + Rmax * 0.4;
    const pad = Math.max(L * 0.05, 12);
    const vbX = -pad, vbY = -halfH - pad, vbW = L + pad * 2 + (finMax > 0 ? finMax * 0.5 : 0), vbH = 2 * halfH + pad * 2.6;
    svg.setAttribute('viewBox', `${vbX} ${vbY} ${vbW} ${vbH}`);
    svg.setAttribute('preserveAspectRatio', 'xMidYMid meet');
    const pxPerUnit = Math.min(this.container.clientWidth / vbW, this.container.clientHeight / vbH) || 1;
    const fs = 11 / pxPerUnit;
    const sw = 1 / pxPerUnit;

    const defs = svgEl('defs', {},
      svgEl('pattern', { id: 'hatch', width: 6 / pxPerUnit, height: 6 / pxPerUnit, patternUnits: 'userSpaceOnUse', patternTransform: 'rotate(45)' },
        svgEl('line', { x1: 0, y1: 0, x2: 0, y2: 6 / pxPerUnit, stroke: '#7A5A2B', 'stroke-width': 2 / pxPerUnit })));
    svg.append(defs);

    const sel = (id) => (id === selectedId ? ' selected' : '');
    const stroke = '#0B1B47';
    const bodyOpacity = xray ? 0.28 : 0.95;
    const parts = an.layout.parts;

    // ---- aletas (atrás do corpo)
    const finsGroup = svgEl('g');
    for (const p of parts.filter((q) => q.comp.type === 'fins')) {
      const c = p.comp;
      const R = p.parentExt.rFn(Math.min(p.parentExt.length, Math.max(0, p.x - p.parentExt.x))) * MM;
      const g = svgEl('g', { class: `part${sel(c.id)}`, 'data-id': c.id });
      for (let i = 0; i < c.count; i++) {
        const ang = ((c.rotation ?? 0) + (i * 360) / c.count) * Math.PI / 180;
        const proj = Math.cos(ang);
        if (Math.abs(proj) < 0.06) continue;
        const pts = finOutline(c).map(([fx, fy]) => `${(p.x * MM + fx * MM).toFixed(2)},${(-(R + fy * MM) * proj).toFixed(2)}`);
        const behind = Math.sin(ang) < -0.1;
        g.append(svgEl('polygon', { points: pts.join(' '), fill: c.color, 'fill-opacity': behind ? 0.45 : 0.95, stroke, 'stroke-width': sw }));
      }
      finsGroup.append(g);
    }
    svg.append(finsGroup);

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
        svgEl('path', { d, fill: c.color, 'fill-opacity': bodyOpacity, stroke, 'stroke-width': sw * 1.2 }),
        svgEl('title', {}, tr('{name} — clique para editar', { name: c.name })));
      svg.append(g);
      if (xray && c.type === 'nose' && c.shoulderLength > 0) {
        const r = (c.diameter / 2 - c.wallThickness) * MM;
        svg.append(svgEl('rect', { class: 'internal', x: (e.x + e.length) * MM, y: -r, width: c.shoulderLength * MM, height: 2 * r, fill: 'none', stroke: c.color === '#F3F5F8' ? '#637083' : c.color, 'stroke-width': sw }));
      }
    }

    // ---- rotor (pás)
    for (const p of parts.filter((q) => q.comp.type === 'rotor')) {
      const c = p.comp;
      const R = (p.parentExt ? p.parentExt.rFn(Math.max(0, p.x - p.parentExt.x)) : an.dRef / 2) * MM;
      const g = svgEl('g', { class: `part${sel(c.id)}`, 'data-id': c.id });
      const xh = p.x * MM;
      const bl = c.bladeLength * MM, t = Math.max(c.bladeThickness * MM, 1.2);
      for (let i = 0; i < c.bladeCount; i++) {
        const ang = (i * 360) / c.bladeCount * Math.PI / 180;
        const proj = Math.cos(ang);
        if (Math.abs(proj) < 0.06 && !deployed) continue;
        if (deployed) {
          const a = (c.deployAngle ?? 85) * Math.PI / 180;
          const ex = xh + bl * Math.cos(a), ey = R + bl * Math.sin(a);
          g.append(svgEl('line', { x1: xh, y1: -R * proj, x2: ex, y2: -ey * proj, stroke: c.color, 'stroke-width': Math.max(c.bladeChord * MM * 0.25 * Math.abs(Math.sin(ang)) + 2 * sw, 2 * sw), 'stroke-linecap': 'round' }));
        } else {
          const y0 = proj > 0 ? -(R + t) : R;
          g.append(svgEl('rect', { x: xh, y: y0 * Math.abs(proj), width: bl, height: t, fill: c.color, stroke, 'stroke-width': sw * 0.7 }));
        }
      }
      // dobradiças (pino) e trava: laço de náilon envolvendo as pás dobradas
      const pinR = Math.max(1.6 * sw, 1.4);
      for (const s of [-1, 1]) g.append(svgEl('circle', { cx: xh, cy: s * (R + t * 0.5), r: pinR, fill: '#8D94A1', stroke, 'stroke-width': sw * 0.5 }));
      if (!deployed && (c.retention ?? 'burnWire') !== 'none') {
        const xl = xh + bl * Math.min(1, Math.max(0.3, c.retentionAt ?? 0.85));
        g.append(svgEl('line', { x1: xl, y1: -(R + t + 1.5 * sw), x2: xl, y2: R + t + 1.5 * sw, stroke: c.retention === 'servoPin' ? '#8D94A1' : '#F3F5F8', 'stroke-width': sw * 1.4, 'stroke-dasharray': c.retention === 'servoPin' ? `${3 * sw} ${2 * sw}` : null }));
        g.append(svgEl('line', { x1: xl, y1: -(R + t + 1.5 * sw), x2: xl, y2: R + t + 1.5 * sw, stroke, 'stroke-width': sw * 0.4 }));
      }
      svg.append(g);
    }

    // ---- internos
    if (xray) {
      for (const p of parts) {
        const c = p.comp;
        if (!p.parent) continue;
        const x = p.x * MM, len = p.length * MM;
        const g = svgEl('g', { class: `part${sel(c.id)}`, 'data-id': c.id });
        const inner = p.parentExt ? innerRadiusOf(p.parentExt, Math.max(0, p.x - p.parentExt.x)) * MM : Rmax;
        switch (c.type) {
          case 'innerTube': {
            const r = (c.diameter / 2) * MM;
            g.append(svgEl('rect', { class: 'internal', x, y: -r, width: len, height: 2 * r, fill: c.color, 'fill-opacity': 0.25, stroke: c.color, 'stroke-width': sw * 1.2 }));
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
            g.append(svgEl('rect', { x, y: -r, width: len, height: 2 * r, rx: r * 0.25, fill: c.color, 'fill-opacity': 0.8, stroke, 'stroke-width': sw * 0.6 }));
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
        if (g.childNodes.length) { g.append(svgEl('title', {}, c.name)); svg.append(g); }
      }
      // motor
      if (an.motorItem) {
        const m = an.motorItem;
        const r = (m.diameter / 2) * MM;
        svg.append(svgEl('g', { 'aria-label': 'Motor' },
          svgEl('rect', { x: m.x * MM, y: -r, width: m.length * MM, height: 2 * r, fill: 'url(#hatch)', stroke: '#7A5A2B', 'stroke-width': sw * 1.2 }),
          svgEl('rect', { x: m.x * MM, y: -r, width: m.length * MM, height: 2 * r, fill: '#C9A66B', 'fill-opacity': 0.35 }),
          svgEl('title', {}, tr('Motor: {name}', { name: an.motor.name }))));
      } else if (an.motor?.kind === 'water') {
        const water = an.layout.external.find((e) => e.comp.type === 'body' && Math.abs(e.x + e.length / 2 - an.propX) < e.length);
        if (water) {
          const r = innerRadiusOf(water, water.length / 2) * MM;
          const colLen = Math.min(2 * (water.x + water.length - an.propX) * MM, water.length * MM);
          svg.append(svgEl('rect', { x: (water.x + water.length) * MM - colLen, y: -r, width: colLen, height: 2 * r, fill: '#2A4C9C', 'fill-opacity': 0.35 }));
        }
      }
    }

    // ---- guias de lançamento (sobre o corpo)
    for (const p of parts.filter((q) => q.comp.type === 'launchLug')) {
      const c = p.comp;
      const R = p.parentExt.rFn(0) * MM;
      svg.append(svgEl('g', { class: `part${sel(c.id)}`, 'data-id': c.id },
        svgEl('rect', { x: p.x * MM, y: -R - c.diameter * MM, width: p.length * MM, height: c.diameter * MM, fill: c.color, stroke, 'stroke-width': sw * 0.6 })));
    }

    // ---- marcadores CG / CP
    const mr = Math.max(Rmax * 0.32, 5 / pxPerUnit);
    const cgX = an.liftoff.cg * MM, cpX = an.cp * MM;
    const cg = svgEl('g', { 'aria-label': 'Centro de gravidade' },
      svgEl('circle', { cx: cgX, cy: 0, r: mr, fill: '#fff', stroke: '#16317A', 'stroke-width': sw * 1.5 }),
      svgEl('path', { d: `M${cgX},0 L${cgX},${-mr} A${mr},${mr} 0 0 1 ${cgX + mr},0 Z M${cgX},0 L${cgX},${mr} A${mr},${mr} 0 0 1 ${cgX - mr},0 Z`, fill: '#16317A' }),
      svgEl('title', {}, 'CG — centro de gravidade (com propelente)'));
    const cp = svgEl('g', { 'aria-label': 'Centro de pressão' },
      svgEl('circle', { cx: cpX, cy: 0, r: mr, fill: '#fff', stroke: '#7E8593', 'stroke-width': sw * 1.5 }),
      svgEl('circle', { cx: cpX, cy: 0, r: mr * 0.35, fill: '#7E8593' }),
      svgEl('title', {}, 'CP — centro de pressão (Barrowman)'));
    svg.append(cg, cp);
    const labelY = -halfH + fs * 0.6;
    const close = Math.abs(cgX - cpX) < fs * 6;
    svg.append(svgEl('text', { x: cgX, y: labelY, 'text-anchor': close ? 'end' : 'middle', fill: '#16317A', class: 'marker-label', 'font-size': fs }, `CG ${cgX.toFixed(0)} mm`));
    svg.append(svgEl('text', { x: cpX + (close ? fs * 0.6 : 0), y: labelY, 'text-anchor': close ? 'start' : 'middle', fill: '#7E8593', class: 'marker-label', 'font-size': fs }, `CP ${cpX.toFixed(0)} mm`));
    svg.append(svgEl('line', { x1: cgX, y1: labelY + fs * 0.4, x2: cgX, y2: -mr, stroke: '#16317A', 'stroke-width': sw, 'stroke-dasharray': `${3 * sw} ${2 * sw}` }));
    svg.append(svgEl('line', { x1: cpX, y1: labelY + fs * 0.4, x2: cpX, y2: -mr, stroke: '#7E8593', 'stroke-width': sw, 'stroke-dasharray': `${3 * sw} ${2 * sw}` }));

    // ---- cotas
    const dimY = halfH + pad * 0.6;
    svg.append(svgEl('g', {},
      svgEl('line', { class: 'dim', x1: 0, y1: dimY, x2: L, y2: dimY, 'stroke-width': sw }),
      svgEl('line', { class: 'dim', x1: 0, y1: dimY - fs * 0.5, x2: 0, y2: dimY + fs * 0.5, 'stroke-width': sw }),
      svgEl('line', { class: 'dim', x1: L, y1: dimY - fs * 0.5, x2: L, y2: dimY + fs * 0.5, 'stroke-width': sw }),
      svgEl('text', { class: 'dim-text', x: L / 2, y: dimY - fs * 0.4, 'text-anchor': 'middle', 'font-size': fs }, tr('{L} mm · Ø {D} mm · margem {m} cal', { L: L.toFixed(0), D: (Rmax * 2).toFixed(1), m: an.stability.toFixed(2) }) + (an.stabilityBasis === 'burnout' ? tr(' (sem água)') : ''))));

    this.renderRear(an, deployed, pxPerUnit);
    const nose = an.layout.external.find((e) => e.comp.type === 'nose');
    this.svg.setAttribute('aria-label', tr('Perfil do foguete: {L} mm de comprimento, coifa {shape}, margem de estabilidade {m} calibres.', { L: L.toFixed(0), shape: tr(NOSE_SHAPES.find((s) => s.id === nose?.comp.shape)?.name ?? '—'), m: an.stability.toFixed(2) }));
  }

  /** Pequena vista traseira (disposição angular das aletas). */
  renderRear(an, deployed) {
    let inset = this.container.querySelector('.rear-inset');
    if (!inset) {
      inset = document.createElement('div');
      inset.className = 'rear-inset';
      Object.assign(inset.style, { position: 'absolute', right: '8px', top: '8px', width: '96px', height: '96px', background: 'rgba(255,255,255,0.9)', border: '1px solid #E4E8EE', borderRadius: '10px', padding: '4px' });
      inset.title = 'Vista traseira';
      this.container.append(inset);
    }
    const R = (an.dRef / 2) * MM;
    const fins = an.layout.parts.filter((p) => p.comp.type === 'fins');
    const rotor = an.layout.parts.find((p) => p.comp.type === 'rotor');
    const span = Math.max(R * 0.5, ...fins.map((p) => p.comp.span * MM), deployed && rotor ? rotor.comp.bladeLength * MM : 0);
    const S = R + span;
    const s = svgEl('svg', { viewBox: `${-S * 1.1} ${-S * 1.1} ${S * 2.2} ${S * 2.2}`, width: '100%', height: '100%' });
    if (deployed && rotor) {
      const c = rotor.comp;
      for (let i = 0; i < c.bladeCount; i++) {
        const a = (i * 2 * Math.PI) / c.bladeCount - Math.PI / 2 + 0.4;
        s.append(svgEl('line', { x1: 0, y1: 0, x2: (R + c.bladeLength * MM) * Math.cos(a), y2: (R + c.bladeLength * MM) * Math.sin(a), stroke: c.color, 'stroke-width': c.bladeChord * MM, 'stroke-opacity': 0.5 }));
      }
    }
    for (const p of fins) {
      const c = p.comp;
      for (let i = 0; i < c.count; i++) {
        const a = ((c.rotation ?? 0) + (i * 360) / c.count) * Math.PI / 180 - Math.PI / 2;
        s.append(svgEl('line', { x1: R * Math.cos(a), y1: R * Math.sin(a), x2: (R + c.span * MM) * Math.cos(a), y2: (R + c.span * MM) * Math.sin(a), stroke: c.color, 'stroke-width': Math.max(c.thickness * MM, S * 0.03) }));
      }
    }
    s.append(svgEl('circle', { cx: 0, cy: 0, r: R, fill: '#16317A', 'fill-opacity': 0.85, stroke: '#0B1B47', 'stroke-width': S * 0.02 }));
    if (an.motorItem) s.append(svgEl('circle', { cx: 0, cy: 0, r: (an.motorItem.diameter / 2) * MM, fill: '#C9A66B', stroke: '#7A5A2B', 'stroke-width': S * 0.015 }));
    inset.replaceChildren(s);
  }
}
