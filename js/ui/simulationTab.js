import { h, clear, alertsList } from './dom.js';
import { store } from '../core/store.js';
import { bus } from '../core/eventBus.js';
import { buildForm } from './formFields.js';
import { LineChart } from './chart.js';
import { LAUNCHERS, getLauncher } from '../data/launchers.js';
import { simulateFlight, sweepLaunchAngle } from '../physics/flightSim.js';
import { fmt } from '../core/units.js';
import { toast } from './toast.js';
import { t } from '../i18n/i18n.js';

const FIELDS = [
  { key: 'launcherId', label: 'Base de lançamento', type: 'select', group: 'Base', options: () => LAUNCHERS.map((l) => ({ value: l.id, label: l.name })) },
  { key: 'railLength', label: 'Comprimento da guia', kind: 'lengthM', type: 'number', min: 0.2, max: 10, step: 0.1, group: 'Base', help: 'Haste/trilho efetivo. Quanto mais longo, maior a velocidade na saída.' },
  { key: 'launchAngle', label: 'Ângulo em relação à vertical', kind: 'angle', type: 'range', min: 0, max: 45, step: 1, group: 'Base', help: 'Inclinação da base. Regulamentos de clubes costumam limitar a ≤ 20–30°.' },
  { key: 'windSpeed', label: 'Velocidade do vento', kind: 'velocity', type: 'number', min: 0, max: 20, step: 0.5, group: 'Condições', help: 'Vento médio. Evite lançar com vento > 8 m/s.' },
  { key: 'windDirection', label: 'Direção do vento', type: 'select', group: 'Condições', options: () => [
    { value: 'headwind', label: 'Contra o lançamento (recomendado)' }, { value: 'tailwind', label: 'A favor do lançamento' },
  ], help: 'Inclinar a base contra o vento compensa o cata-vento do foguete.' },
  { key: 'temperature', label: 'Temperatura', kind: 'temperature', type: 'number', min: -20, max: 50, step: 1, group: 'Condições' },
  { key: 'siteAltitude', label: 'Altitude do local', kind: 'lengthM', type: 'number', min: 0, max: 5000, step: 10, group: 'Condições' },
  { key: 'dt', label: 'Passo de integração', kind: 'time', type: 'number', min: 0.001, max: 0.02, step: 0.001, group: 'Condições', advanced: true },
];

const CHARTS = [
  { id: 'alt', label: 'Altitude e velocidade' },
  { id: 'traj', label: 'Trajetória' },
  { id: 'acc', label: 'Aceleração e empuxo' },
  { id: 'aero', label: 'Mach, Cd e massa' },
];

export function initSimulationTab(root) {
  const left = h('div', { class: 'panel sim-config' });
  const right = h('div', { class: 'sim-results' });
  root.append(left, right);
  let result = null, stale = true, chartId = 'alt', chart = null, sweep = null;
  const chartCard = h('div', { class: 'card' });

  const renderLeft = () => {
    const p = store.project;
    if (!p) return;
    clear(left).append(
      h('div', { class: 'panel-header' }, h('h3', {}, 'Lançamento')),
      h('div', { class: 'panel-body' },
        buildForm(p.simulation, FIELDS, (k, v) => {
          if (k === 'launcherId') {
            const l = getLauncher(v);
            store.mutate((pr) => { pr.simulation.launcherId = v; if (v !== 'custom') pr.simulation.railLength = l.length; }, 'sim');
            renderLeft();
          } else store.setPath(`simulation.${k}`, v);
        }),
        h('p', { class: 'small muted' }, getLauncher(p.simulation.launcherId).guide ? t('Guia necessária: {guide}.', { guide: t(getLauncher(p.simulation.launcherId).guide) }) : ''),
      ),
      h('div', { class: 'run-bar' },
        h('button', { class: 'btn btn-primary btn-lg btn-block', id: 'btn-run-sim', onclick: run }, '▶ Simular voo ', h('span', { class: 'kbd' }, 'Ctrl+Enter')),
        h('button', { class: 'btn btn-block', style: { marginTop: '6px' }, onclick: runSweep, title: 'Simula vários ângulos para estimar o alcance' }, 'Comparar ângulos (0–30°)')),
    );
  };

  function run() {
    const btn = document.getElementById('btn-run-sim');
    if (btn) { btn.disabled = true; btn.replaceChildren(h('span', { class: 'spinner' }), ' Simulando…'); }
    setTimeout(() => {
      try {
        const t0 = performance.now();
        result = simulateFlight(store.project);
        result.elapsed = performance.now() - t0;
        stale = false;
        sweep = null;
        bus.emit('simulation:done', result);
      } catch (err) {
        console.error(err);
        toast(t('Falha na simulação: {message}', { message: err.message }), 'error');
      }
      renderLeft();
      renderRight();
    }, 30);
  }

  function runSweep() {
    toast('Simulando 7 ângulos…', 'info', { timeout: 1500 });
    setTimeout(() => {
      try { sweep = sweepLaunchAngle(store.project); renderRight(); } catch (err) { toast(err.message, 'error'); }
    }, 30);
  }

  function renderRight() {
    clear(right);
    if (!result) {
      right.append(h('div', { class: 'card empty' }, h('span', { class: 'big' }, '🚀'),
        h('p', {}, 'Configure o lançamento e clique em ', h('strong', {}, 'Simular voo'), '.'),
        h('p', { class: 'small' }, 'A simulação usa o foguete da aba Projeto e o motor da aba Propulsão.')));
      return;
    }
    const s = result.summary;
    if (stale) right.append(h('div', { class: 'alert alert-info' }, h('span', { class: 'alert-icon' }, 'i'), h('span', {}, 'O projeto mudou desde a última simulação. '), h('button', { class: 'btn btn-sm btn-primary', onclick: run }, 'Simular novamente')));
    const stabCls = s.stability >= 1 ? 'good' : s.stability >= 0.5 ? 'warn' : 'bad';
    const railCls = s.railExitVelocity >= 15 ? 'good' : s.railExitVelocity >= 10 ? 'warn' : 'bad';
    const m = (label, value, sub, cls = '') => h('div', { class: `metric ${cls}` }, h('div', { class: 'label' }, label), h('div', { class: 'value' }, value), sub ? h('div', { class: 'sub' }, sub) : null);
    right.append(h('div', { class: 'metric-grid' },
      m('Apogeu', fmt('lengthM', s.apogee, 0).replace(' m', ' m'), t('em {apogeeTime}', { apogeeTime: fmt('time', s.apogeeTime, 1) }), 'hero'),
      m('Alcance no pouso', fmt('lengthM', s.landingDistance, 0), s.landingRange < 0 ? 'derivou contra o lançamento (vento)' : 'na direção do lançamento'),
      m('Velocidade máx.', fmt('velocity', s.maxVelocity), `Mach ${s.maxMach.toFixed(2)} · ${(s.maxVelocity * 3.6).toFixed(0)} km/h`),
      m('Aceleração máx.', `${(s.maxAcceleration / 9.80665).toFixed(1)} g`, fmt('velocity', s.maxAcceleration).replace('m/s', 'm/s²')),
      m('Saída da base', fmt('velocity', s.railExitVelocity), 'recomendado ≥ 15 m/s', railCls),
      m('Estabilidade', t('{stability} cal', { stability: s.stability.toFixed(2) }), result.analysis.stabilityBasis === 'burnout' ? 'sem água' : 'na decolagem', stabCls),
      m('Descida', fmt('velocity', s.descentRate), s.deployVelocity != null ? t('abertura a {v} m/s, {z} m', { v: s.deployVelocity.toFixed(1), z: s.deployAltitude.toFixed(0) }) : t('sem abertura'), s.descentRate <= 6 ? 'good' : s.descentRate <= 9 ? 'warn' : 'bad'),
      m('Tempo de voo', fmt('time', s.flightTime, 1), t('massa {liftoffMass}', { liftoffMass: fmt('mass', s.liftoffMass, 0) })),
    ));
    if (result.motor.kind === 'commercial' && result.motor.ejectionDelay != null) {
      const diff = result.motor.ejectionDelay - s.optimalDelay;
      right.append(h('div', { class: `alert ${Math.abs(diff) <= 1 ? 'alert-success' : 'alert-warn'}` }, h('span', { class: 'alert-icon' }, Math.abs(diff) <= 1 ? '✓' : '!'),
        h('span', {}, t(diff > 0 ? 'Retardo ideal ≈ {opt} s; selecionado {sel} s (abre depois do apogeu em {d} s).' : 'Retardo ideal ≈ {opt} s; selecionado {sel} s (abre antes do apogeu em {d} s).', { opt: s.optimalDelay.toFixed(1), sel: result.motor.ejectionDelay, d: Math.abs(diff).toFixed(1) }))));
    }

    // gráficos
    right.append(chartCard);
    if (!chart) {
      chartCard.append(h('div', { class: 'segmented chart-tabs', role: 'tablist', 'aria-label': 'Gráficos' },
        CHARTS.map((c) => h('button', { role: 'tab', dataset: { chart: c.id }, 'aria-selected': String(c.id === chartId), class: c.id === chartId ? 'active' : '', onclick: () => { chartId = c.id; drawChart(); } }, c.label))));
      chart = new LineChart(chartCard, { height: 300 });
    }
    drawChart();

    const evColors = { ignition: '#A3A9B5', liftoff: '#16317A', railExit: '#2A4C9C', burnout: '#5E6573', apogee: '#0B1B47', deploy: '#2A4C9C', landing: '#4A5566', fail: '#8E2F3F' };
    right.append(h('div', { class: 'card' }, h('h3', {}, 'Eventos do voo'),
      h('ul', { class: 'events-list' }, result.events.map((e) => h('li', {},
        h('span', { class: 'dot', style: { background: evColors[e.type] ?? '#8792A2' } }),
        h('span', { class: 't' }, `${e.t.toFixed(2)} s`),
        h('span', {}, e.label, e.z != null && e.type !== 'landing' ? h('span', { class: 'muted' }, ` — ${e.z.toFixed(0)} m${e.v != null ? `, ${e.v.toFixed(1)} m/s` : ''}`) : null)))),
      h('p', { class: 'small muted', style: { marginTop: '6px' } }, t('Calculado em {elapsed} ms · {samples} pontos · modelo 3 GL (ponto-massa, RK4).', { elapsed: result.elapsed.toFixed(0), samples: result.samples.length }))));

    right.append(h('div', { class: 'card' }, h('h3', {}, 'Avisos'), alertsList(result.warnings, { empty: 'Nenhum problema detectado neste voo.' })));

    if (sweep) {
      const best = sweep.reduce((a, b) => (Math.abs(b.range) < Math.abs(a.range) ? b : a));
      right.append(h('div', { class: 'card' }, h('h3', {}, 'Comparação de ângulos'),
        h('table', { class: 'table' },
          h('thead', {}, h('tr', {}, h('th', {}, 'Ângulo'), h('th', { class: 'num' }, 'Apogeu'), h('th', { class: 'num' }, 'Distância no apogeu'), h('th', { class: 'num' }, 'Alcance no pouso'))),
          h('tbody', {}, sweep.map((r) => h('tr', {}, h('td', {}, `${r.angle}°${r === best ? ' ★' : ''}`), h('td', { class: 'num' }, `${r.apogee.toFixed(0)} m`), h('td', { class: 'num' }, `${r.apogeeRange.toFixed(0)} m`), h('td', { class: 'num' }, `${r.range.toFixed(0)} m`))))),
        h('p', { class: 'small muted' }, '★ ângulo que pousa mais perto da base com o vento atual. Alcance negativo = pouso a barlavento (contra o lançamento).')));
    }
  }

  function drawChart() {
    if (!result || !chart) return;
    chartCard.querySelectorAll('[data-chart]').forEach((b) => { b.classList.toggle('active', b.dataset.chart === chartId); b.setAttribute('aria-selected', String(b.dataset.chart === chartId)); });
    const S = result.samples;
    const markers = result.events.filter((e) => ['burnout', 'apogee', 'deploy'].includes(e.type)).map((e) => ({ x: e.t, label: e.type === 'burnout' ? 'queima' : e.type === 'apogee' ? 'apogeu' : 'abertura', color: e.type === 'apogee' ? '#0B1B47' : e.type === 'deploy' ? '#2A4C9C' : '#5E6573' }));
    const pick = (f) => S.map((p) => [p.t, f(p)]);
    if (chartId === 'alt') chart.setData({ xLabel: 'Tempo (s)', yLabel: 'Altitude (m)', y2Label: 'Velocidade (m/s)', markers,
      series: [{ name: 'Altitude (m)', color: '#16317A', points: pick((p) => p.z) }, { name: 'Velocidade vertical (m/s)', color: '#7E8593', axis: 'right', points: pick((p) => p.vz) }, { name: 'Velocidade total (m/s)', color: '#A3A9B5', axis: 'right', dash: [4, 3], points: pick((p) => p.v) }] });
    else if (chartId === 'traj') chart.setData({ xLabel: 'Distância horizontal (m)', yLabel: 'Altitude (m)', equalAspect: true, ariaLabel: 'Trajetória do foguete',
      series: [{ name: 'Altitude (m)', color: '#16317A', points: S.map((p) => [p.x, p.z]) }] });
    else if (chartId === 'acc') {
      const tEnd = Math.min(S[S.length - 1].t, result.motor.burnTime * 2 + 1);
      const sub = S.filter((p) => p.t <= tEnd);
      chart.setData({ xLabel: 'Tempo (s)', yLabel: 'Aceleração (g)', y2Label: 'Força (N)', markers: markers.filter((mk) => mk.x <= tEnd),
        series: [{ name: 'Aceleração (g)', color: '#16317A', points: sub.map((p) => [p.t, p.a / 9.80665]) }, { name: 'Empuxo (N)', color: '#A3A9B5', axis: 'right', points: sub.map((p) => [p.t, p.thrust]) }, { name: 'Arrasto (N)', color: '#7E8593', axis: 'right', dash: [4, 3], points: sub.map((p) => [p.t, p.drag]) }] });
    } else chart.setData({ xLabel: 'Tempo (s)', yLabel: 'Mach / Cd', y2Label: 'Massa (g)', markers,
      series: [{ name: 'Mach', color: '#16317A', points: pick((p) => p.mach) }, { name: 'Cd', color: '#7E8593', points: pick((p) => p.cd) }, { name: 'Massa (g)', color: '#0B1B47', axis: 'right', points: pick((p) => p.mass * 1000) }] });
  }

  bus.on('project:loaded', () => { result = null; sweep = null; renderLeft(); renderRight(); });
  bus.on('project:changed', ({ reason }) => {
    if (reason === 'undo' || reason === 'redo') renderLeft();
    if (result && !stale) { stale = true; renderRight(); }
  });
  return { run, renderLeft, renderRight, hasResult: () => !!result, redraw: () => chart?.draw() };
}
