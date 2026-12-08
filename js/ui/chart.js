import { t } from '../i18n/i18n.js';
/**
 * Gráfico de linhas leve em <canvas> (sem dependências).
 * Suporta várias séries, eixo Y secundário, marcadores verticais (eventos) e dica ao passar o mouse.
 */
export class LineChart {
  constructor(container, { height = 260 } = {}) {
    this.container = container;
    this.wrap = document.createElement('div');
    this.wrap.className = 'chart';
    this.wrap.style.height = `${height}px`;
    this.canvas = document.createElement('canvas');
    this.tip = document.createElement('div');
    this.tip.className = 'chart-tip';
    this.wrap.append(this.canvas, this.tip);
    container.append(this.wrap);
    this.data = null;
    this.ro = new ResizeObserver(() => this.draw());
    this.ro.observe(this.wrap);
    this.canvas.addEventListener('mousemove', (e) => this.hover(e));
    this.canvas.addEventListener('mouseleave', () => { this.tip.style.display = 'none'; this.hoverX = null; this.draw(); });
    this.canvas.setAttribute('role', 'img');
  }

  /**
   * @param {{series:{name:string,color:string,points:number[][],axis?:'left'|'right',dash?:number[]}[],
   *   xLabel:string, yLabel:string, y2Label?:string, markers?:{x:number,label:string,color?:string}[], equalAspect?:boolean, ariaLabel?:string}} data
   */
  setData(data) {
    // Rótulos traduzidos aqui: o canvas não passa pelo tradutor do DOM.
    data = { ...data, xLabel: t(data.xLabel), yLabel: t(data.yLabel), y2Label: data.y2Label ? t(data.y2Label) : data.y2Label,
      series: data.series.map((s) => ({ ...s, name: t(s.name) })), markers: data.markers?.map((mk) => ({ ...mk, label: t(mk.label) })) };
    this.data = data;
    this.canvas.setAttribute('aria-label', data.ariaLabel ?? t('{yLabel} por {xLabel}', { yLabel: data.yLabel, xLabel: data.xLabel }));
    this.draw();
  }

  bounds(series) {
    let xmin = Infinity, xmax = -Infinity, ymin = Infinity, ymax = -Infinity;
    for (const s of series) for (const [x, y] of s.points) {
      if (x < xmin) xmin = x; if (x > xmax) xmax = x;
      if (y < ymin) ymin = y; if (y > ymax) ymax = y;
    }
    if (!Number.isFinite(xmin)) return null;
    if (ymin > 0) ymin = 0;
    if (ymax === ymin) ymax = ymin + 1;
    if (xmax === xmin) xmax = xmin + 1;
    return { xmin, xmax, ymin, ymax: ymax + (ymax - ymin) * 0.06 };
  }

  draw() {
    const d = this.data;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const W = this.wrap.clientWidth, H = this.wrap.clientHeight;
    if (!W || !H) return;
    this.canvas.width = W * dpr; this.canvas.height = H * dpr;
    const ctx = this.canvas.getContext('2d');
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, W, H);
    if (!d) return;
    const left = d.series.filter((s) => s.axis !== 'right');
    const right = d.series.filter((s) => s.axis === 'right');
    const b = this.bounds(left.length ? left : d.series);
    if (!b) return;
    const b2 = right.length ? this.bounds(right) : null;
    const allX = this.bounds(d.series);
    b.xmin = allX.xmin; b.xmax = allX.xmax;
    const m = { l: 56, r: b2 ? 56 : 16, t: 14, b: 38 };
    const pw = W - m.l - m.r, ph = H - m.t - m.b;
    if (d.equalAspect) {
      const sx = pw / (b.xmax - b.xmin), sy = ph / (b.ymax - b.ymin);
      if (sx < sy) b.ymax = b.ymin + ph / sx; else { const span = pw / sy; const c = (b.xmin + b.xmax) / 2; b.xmin = c - span / 2; b.xmax = c + span / 2; }
    }
    const X = (x) => m.l + ((x - b.xmin) / (b.xmax - b.xmin)) * pw;
    const Y = (y) => m.t + ph - ((y - b.ymin) / (b.ymax - b.ymin)) * ph;
    const Y2 = b2 ? (y) => m.t + ph - ((y - b2.ymin) / (b2.ymax - b2.ymin)) * ph : null;
    this.geom = { X, Y, b, m, pw, ph };

    ctx.font = '11px "Helvetica Neue", Helvetica, Arial, sans-serif';
    ctx.strokeStyle = '#E4E8EE'; ctx.fillStyle = '#637083'; ctx.lineWidth = 1;
    // grade e rótulos
    const ticks = (lo, hi, n) => { const step = niceStep((hi - lo) / n); const out = []; for (let v = Math.ceil(lo / step) * step; v <= hi + 1e-9; v += step) out.push(+v.toFixed(10)); return out; };
    ctx.textAlign = 'right'; ctx.textBaseline = 'middle';
    for (const v of ticks(b.ymin, b.ymax, 5)) { ctx.beginPath(); ctx.moveTo(m.l, Y(v)); ctx.lineTo(m.l + pw, Y(v)); ctx.stroke(); ctx.fillText(fmtTick(v), m.l - 6, Y(v)); }
    if (b2) { ctx.textAlign = 'left'; for (const v of ticks(b2.ymin, b2.ymax, 5)) ctx.fillText(fmtTick(v), m.l + pw + 6, Y2(v)); }
    ctx.textAlign = 'center'; ctx.textBaseline = 'top';
    for (const v of ticks(b.xmin, b.xmax, Math.max(3, Math.floor(pw / 80)))) { ctx.beginPath(); ctx.moveTo(X(v), m.t); ctx.lineTo(X(v), m.t + ph); ctx.stroke(); ctx.fillText(fmtTick(v), X(v), m.t + ph + 6); }
    ctx.fillStyle = '#4A5566'; ctx.font = '600 11px "Helvetica Neue", Helvetica, Arial, sans-serif';
    ctx.fillText(d.xLabel, m.l + pw / 2, H - 14);
    ctx.save(); ctx.translate(14, m.t + ph / 2); ctx.rotate(-Math.PI / 2); ctx.fillText(d.yLabel, 0, -6); ctx.restore();
    if (b2 && d.y2Label) { ctx.save(); ctx.translate(W - 10, m.t + ph / 2); ctx.rotate(Math.PI / 2); ctx.fillText(d.y2Label, 0, -6); ctx.restore(); }
    // eixo zero
    if (b.ymin < 0) { ctx.strokeStyle = '#A7B1BF'; ctx.beginPath(); ctx.moveTo(m.l, Y(0)); ctx.lineTo(m.l + pw, Y(0)); ctx.stroke(); }
    // marcadores
    (d.markers ?? []).forEach((mk, mi) => {
      if (mk.x < b.xmin || mk.x > b.xmax) return;
      ctx.strokeStyle = mk.color ?? '#8792A2'; ctx.setLineDash([4, 4]);
      ctx.beginPath(); ctx.moveTo(X(mk.x), m.t); ctx.lineTo(X(mk.x), m.t + ph); ctx.stroke(); ctx.setLineDash([]);
      ctx.fillStyle = mk.color ?? '#637083'; ctx.textAlign = 'left'; ctx.textBaseline = 'top'; ctx.font = '10px "Helvetica Neue", Helvetica, Arial, sans-serif';
      ctx.fillText(mk.label, X(mk.x) + 3, m.t + 2 + (mi % 3) * 12);
    });
    // séries
    ctx.save(); ctx.beginPath(); ctx.rect(m.l, m.t, pw, ph); ctx.clip();
    for (const s of d.series) {
      const yf = s.axis === 'right' && Y2 ? Y2 : Y;
      ctx.strokeStyle = s.color; ctx.lineWidth = 2; ctx.setLineDash(s.dash ?? []);
      ctx.beginPath();
      s.points.forEach(([x, y], i) => (i ? ctx.lineTo(X(x), yf(y)) : ctx.moveTo(X(x), yf(y))));
      ctx.stroke();
    }
    ctx.restore(); ctx.setLineDash([]);
    // hover
    if (this.hoverX != null) {
      ctx.strokeStyle = '#0B1B47'; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(this.hoverX, m.t); ctx.lineTo(this.hoverX, m.t + ph); ctx.stroke();
    }
  }

  hover(e) {
    if (!this.data || !this.geom) return;
    const r = this.canvas.getBoundingClientRect();
    const px = e.clientX - r.left;
    const { b, m, pw } = this.geom;
    if (px < m.l || px > m.l + pw) { this.tip.style.display = 'none'; return; }
    const x = b.xmin + ((px - m.l) / pw) * (b.xmax - b.xmin);
    this.hoverX = px;
    const lines = [`<b>${this.data.xLabel}: ${fmtTick(x)}</b>`];
    for (const s of this.data.series) {
      const pt = nearest(s.points, x);
      if (pt) lines.push(`<span style="color:${s.color}">●</span> ${s.name}: ${fmtTick(pt[1])}`);
    }
    this.tip.innerHTML = lines.join('<br>');
    this.tip.style.display = 'block';
    const tw = this.tip.offsetWidth;
    this.tip.style.left = `${Math.min(px + 12, r.width - tw - 4)}px`;
    this.tip.style.top = '10px';
    this.draw();
  }
}

function nearest(points, x) {
  if (!points.length) return null;
  let lo = 0, hi = points.length - 1;
  while (hi - lo > 1) { const mid = (lo + hi) >> 1; if (points[mid][0] <= x) lo = mid; else hi = mid; }
  return Math.abs(points[lo][0] - x) < Math.abs(points[hi][0] - x) ? points[lo] : points[hi];
}
function niceStep(raw) {
  const p = 10 ** Math.floor(Math.log10(Math.abs(raw) || 1));
  const f = raw / p;
  return (f < 1.5 ? 1 : f < 3 ? 2 : f < 7 ? 5 : 10) * p;
}
function fmtTick(v) {
  const a = Math.abs(v);
  const d = a >= 100 ? 0 : a >= 10 ? 1 : a >= 1 ? 2 : 3;
  return v.toLocaleString('pt-BR', { maximumFractionDigits: d });
}
