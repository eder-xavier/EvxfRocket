import { h, clear, debounce, alertsList } from './dom.js';
import { store } from '../core/store.js';
import { bus } from '../core/eventBus.js';
import { buildForm } from './formFields.js';
import { LineChart } from './chart.js';
import { allMotors, getMotor, setCustomMotors, getCustomMotors } from '../data/motorRegistry.js';
import { PROPELLANT_LIST, getPropellant } from '../data/propellants.js';
import { materialsFor } from '../data/materials.js';
import { resolvePropulsion } from '../physics/propulsion.js';
import { parseEng, toEng } from '../physics/thrustCurve.js';
import { saveCustomMotors } from '../storage/projectStorage.js';
import { downloadText } from '../storage/fileFormat.js';
import { fmt } from '../core/units.js';
import { toast } from './toast.js';
import { openModal } from './modal.js';
import { t as tr } from '../i18n/i18n.js';

const matOpts = (use) => () => materialsFor(use).map((m) => ({ value: m.id, label: m.name, group: m.category }));

const SUGAR = {
  base: [
    { key: 'propellant', label: 'Propelente', type: 'select', group: 'Propelente', options: () => PROPELLANT_LIST.map((p) => ({ value: p.id, label: p.name })) },
    { key: 'densityRatio', label: 'Densidade relativa do grão', kind: 'percent', type: 'number', min: 70, max: 100, step: 1, group: 'Propelente', help: 'Densidade real / ideal. Grãos fundidos bem feitos: 93–97 %. Prensados: 85–92 %.' },
    { key: 'combustionEfficiency', label: 'Eficiência de combustão (c*)', kind: 'percent', type: 'number', min: 70, max: 100, step: 1, group: 'Propelente', advanced: true },
    { key: 'igniter', label: 'Ignição', type: 'select', group: 'Ignição', options: () => [
      { value: 'skib', label: 'Skib / ignitor elétrico (nicromo + pasta)' }, { value: 'ematch', label: 'E-match comercial' }, { value: 'fuse', label: 'Pavio (não recomendado)' },
    ], help: 'Ignição elétrica à distância (≥ 10 m) com chave de segurança é a prática recomendada.' },
  ],
  grains: [
    { key: 'count', label: 'Nº de grãos', kind: 'integer', type: 'number', min: 1, max: 8, step: 1, group: 'Grãos BATES' },
    { key: 'outerDiameter', label: 'Diâmetro externo', kind: 'length', type: 'number', min: 5, step: 0.5, group: 'Grãos BATES' },
    { key: 'coreDiameter', label: 'Diâmetro do núcleo', kind: 'length', type: 'number', min: 0, step: 0.5, group: 'Grãos BATES' },
    { key: 'length', label: 'Comprimento de cada grão', kind: 'length', type: 'number', min: 5, step: 1, group: 'Grãos BATES', help: 'Para queima neutra em BATES: L ≈ (3·D + d)/2.' },
    { key: 'inhibitOuter', label: 'Superfície externa inibida', type: 'checkbox', group: 'Grãos BATES' },
    { key: 'inhibitEnds', label: 'Faces inibidas', type: 'checkbox', group: 'Grãos BATES', advanced: true },
  ],
  casing: [
    { key: 'material', label: 'Material do invólucro', type: 'select', group: 'Invólucro', options: matOpts('casing') },
    { key: 'innerDiameter', label: 'Diâmetro interno', kind: 'length', type: 'number', min: 5, step: 0.5, group: 'Invólucro' },
    { key: 'wallThickness', label: 'Espessura da parede', kind: 'length', type: 'number', min: 0.3, step: 0.1, group: 'Invólucro' },
    { key: 'length', label: 'Comprimento total', kind: 'length', type: 'number', min: 10, step: 1, group: 'Invólucro' },
  ],
  nozzle: [
    { key: 'type', label: 'Tipo de bocal', type: 'select', group: 'Bocal', options: () => [
      { value: 'cd', label: 'Convergente-divergente (De Laval)' }, { value: 'drilled', label: 'Furo simples (tampa furada)' },
    ], help: 'O furo simples é menos eficiente (só convergente). O divergente aumenta o empuxo ~10–25 %.' },
    { key: 'throatDiameter', label: 'Diâmetro da garganta', kind: 'length', type: 'number', min: 1, step: 0.1, group: 'Bocal' },
    { key: 'exitDiameter', label: 'Diâmetro de saída', kind: 'length', type: 'number', min: 1, step: 0.1, group: 'Bocal', show: (n) => n.type !== 'drilled' },
    { key: 'length', label: 'Comprimento do bocal', kind: 'length', type: 'number', min: 1, step: 1, group: 'Bocal' },
    { key: 'material', label: 'Material', type: 'select', group: 'Bocal', options: () => [...materialsFor('nozzle'), ...materialsFor('casing')].map((m) => ({ value: m.id, label: m.name })) },
    { key: 'efficiency', label: 'Eficiência do bocal', kind: 'percent', type: 'number', min: 50, max: 100, step: 1, group: 'Bocal', advanced: true },
  ],
  bulkhead: [
    { key: 'length', label: 'Espessura do tampão', kind: 'length', type: 'number', min: 0, step: 1, group: 'Tampão (antepara)' },
    { key: 'material', label: 'Material', type: 'select', group: 'Tampão (antepara)', options: () => [...materialsFor('bulkhead'), ...materialsFor('casing')].map((m) => ({ value: m.id, label: m.name })) },
  ],
  delay: [
    { key: 'enabled', label: 'Grão de retardo + carga de ejeção', type: 'checkbox', group: 'Retardo / ejeção', help: 'Motores caseiros normalmente não têm. Para o rotor/paraquedas, prefira eletrônica (altímetro).' },
    { key: 'delay', label: 'Retardo', kind: 'time', type: 'number', min: 0, step: 0.5, group: 'Retardo / ejeção', show: (d) => d.enabled },
  ],
};

const WATER = [
  { key: 'bottleVolume', label: 'Volume da garrafa', kind: 'volume', type: 'number', min: 0.1, step: 0.1, group: 'Garrafa' },
  { key: 'waterVolume', label: 'Volume de água', kind: 'volume', type: 'number', min: 0, step: 0.05, group: 'Garrafa', help: 'Ótimo típico: 30–40 % do volume da garrafa.' },
  { key: 'pressure', label: 'Pressão (manométrica)', kind: 'pressure', type: 'number', min: 0.5, max: 12, step: 0.5, group: 'Garrafa', help: 'Não exceda ~7 bar sem teste hidrostático da garrafa.' },
  { key: 'nozzleDiameter', label: 'Diâmetro do bocal', kind: 'length', type: 'number', min: 2, step: 0.5, group: 'Bocal', help: 'Gargalo PCO 1881 livre ≈ 21,7 mm. Bocais menores = empuxo menor e mais longo.' },
  { key: 'dischargeCoef', label: 'Coef. de descarga', kind: 'none', type: 'number', min: 0.5, max: 1, step: 0.01, group: 'Bocal', advanced: true },
];

export function initPropulsionTab(root, getAnalysis) {
  const left = h('div', { class: 'panel' });
  const right = h('div', { class: 'sim-results' });
  root.append(left, right);

  const chartCard = h('div', { class: 'card' });
  let chart = null;

  const renderLeft = () => {
    const p = store.project;
    if (!p) return;
    const pr = p.propulsion;
    clear(left);
    const types = [['commercial', 'Comercial'], ['sugar', 'Açúcar (KN)'], ['water', 'Água / ar']];
    left.append(
      h('div', { class: 'panel-header' }, h('h3', {}, 'Motor')),
      h('div', { class: 'panel-body' },
        h('div', { class: 'segmented', role: 'radiogroup', 'aria-label': 'Tipo de propulsão', style: { width: '100%', marginBottom: '8px' } },
          types.map(([v, l]) => h('button', { role: 'radio', 'aria-checked': String(pr.type === v), style: { flex: '1' }, onclick: () => { store.setPath('propulsion.type', v); renderLeft(); } }, l))),
        pr.type === 'commercial' ? commercialForm(pr) : pr.type === 'sugar' ? sugarForm(pr) : waterForm(pr),
        pr.type !== 'water' ? buildForm(pr, [{ key: 'overhang', label: 'Saliência do motor', kind: 'length', type: 'number', step: 1, group: 'Montagem', help: 'Quanto o motor fica para fora do tubo-motor (traseira).' }], (k, v) => store.setPath(`propulsion.${k}`, v)) : null,
      ),
    );
  };

  function commercialForm(pr) {
    const motors = allMotors();
    const spec = getMotor(pr.commercial.motorId);
    const fields = [
      { key: 'motorId', label: 'Motor', type: 'select', group: 'Motor comercial', options: () => motors.map((m) => ({ value: m.id, label: `${m.label} — Ø${(m.diameter * 1000).toFixed(0)} mm`, group: m.custom ? 'Importados (.eng)' : `${m.manufacturer} ${(m.diameter * 1000).toFixed(0)} mm` })) },
      { key: 'delay', label: 'Retardo da ejeção', type: 'select', group: 'Motor comercial', options: () => (spec.delays.length ? spec.delays : [0]).map((d) => ({ value: d, label: d === 0 ? '0 (sem ejeção / booster)' : `${d} s` })), help: 'Tempo entre o fim da queima e a carga de ejeção. A simulação sugere o ideal.' },
    ];
    return h('div', {},
      buildForm(pr.commercial, fields, (k, v) => {
        if (k === 'motorId') {
          const s = getMotor(v);
          store.mutate((p) => { p.propulsion.commercial.motorId = v; p.propulsion.commercial.delay = s.delays.includes(p.propulsion.commercial.delay) ? p.propulsion.commercial.delay : (s.delays[Math.floor(s.delays.length / 2)] ?? 0); }, 'motor');
          renderLeft();
        } else store.setPath(`propulsion.commercial.${k}`, Number(v));
      }),
      h('p', { class: 'small muted' }, spec.notes ?? ''),
      h('div', { class: 'row' },
        h('button', { class: 'btn btn-sm', onclick: importEng }, 'Importar .eng (ThrustCurve.org)'),
        getCustomMotors().length ? h('button', { class: 'btn btn-sm btn-ghost', onclick: manageCustom }, tr('Gerenciar importados ({getCustomMotors})', { getCustomMotors: getCustomMotors().length })) : null),
    );
  }

  function sugarForm(pr) {
    const s = pr.sugar;
    const at = (path) => (k, v) => { store.setPath(`propulsion.sugar.${path}${path ? '.' : ''}${k}`, v); if (['propellant', 'type', 'enabled', 'material', 'inhibitOuter', 'inhibitEnds'].includes(k)) renderLeft(); };
    return h('div', {},
      buildForm(s, SUGAR.base, at('')),
      buildForm(s.grains, SUGAR.grains, at('grains')),
      buildForm(s.casing, SUGAR.casing, at('casing')),
      buildForm(s.nozzle, SUGAR.nozzle, at('nozzle')),
      buildForm(s.bulkhead, SUGAR.bulkhead, at('bulkhead')),
      buildForm(s.delayCharge, SUGAR.delay, at('delayCharge')),
      h('div', { class: 'alert alert-warn', style: { marginTop: '8px' } }, h('span', { class: 'alert-icon' }, '!'),
        h('span', {}, 'Motores caseiros envolvem risco real de explosão e queimaduras e podem exigir autorização legal (no Brasil o KNO₃ é produto controlado). Leia docs/09-seguranca.md antes de construir.')),
    );
  }

  function waterForm(pr) {
    const bodies = store.project.rocket.components.filter((c) => c.type === 'body');
    return h('div', {},
      buildForm(pr.water, [...WATER, { key: 'bodyId', label: 'Corpo pressurizado', type: 'select', group: 'Garrafa', options: () => [{ value: '', label: 'Último corpo (automático)' }, ...bodies.map((b) => ({ value: b.id, label: b.name }))] }],
        (k, v) => store.setPath(`propulsion.water.${k}`, v === '' ? null : v)),
    );
  }

  const renderRight = () => {
    const p = store.project;
    if (!p) return;
    let m;
    try { m = resolvePropulsion(p); } catch (err) { clear(right).append(h('div', { class: 'alert alert-error' }, err.message)); return; }
    const an = getAnalysis();
    const tw = an ? m.avgThrust / (an.liftoff.mass * 9.80665) : 0;
    clear(right);
    const d = m.details;
    const metrics = [
      ['Designação', m.designation, m.name, 'hero'],
      ['Impulso total', fmt('impulse', m.totalImpulse), tr('classe {designation}', { designation: m.designation.replace(/\d+$/, '') })],
      ['Tempo de queima', fmt('time', m.burnTime)],
      ['Empuxo máximo', fmt('force', m.peakThrust)],
      ['Empuxo médio', fmt('force', m.avgThrust), tr('empuxo/peso {tw}', { tw: tw.toFixed(1) }), tw >= 5 ? 'good' : tw >= 3 ? 'warn' : 'bad'],
      ['Massa do motor', fmt('mass', m.totalMass), tr('propelente {propMass}', { propMass: fmt('mass', m.propMass) })],
    ];
    if (m.kind === 'sugar') {
      metrics.push(
        ['Isp entregue', `${d.isp.toFixed(0)} s`],
        ['Pressão máx.', fmt('pressureMPa', d.maxPressure), `${(d.maxPressure / 1e5).toFixed(1)} bar`],
        ['Kn (inicial / máx.)', `${d.kn0.toFixed(0)} / ${d.knMax.toFixed(0)}`, `ε = ${d.eps.toFixed(2)}`],
        ['Fator de segurança', Number.isFinite(d.safetyFactor) ? d.safetyFactor.toFixed(2) : '∞', tr('tensão {e6} MPa', { e6: (d.hoopStress / 1e6).toFixed(1) }), d.safetyFactor >= 3 ? 'good' : d.safetyFactor >= 2 ? 'warn' : 'bad'],
      );
    }
    if (m.kind === 'water') metrics.push(['Massa de água', fmt('mass', d.waterMass)], ['Fase de água', fmt('time', d.waterTime)]);
    right.append(h('div', { class: 'metric-grid' }, metrics.map(([l, v, sub, cls]) => h('div', { class: `metric ${cls ?? ''}` }, h('div', { class: 'label' }, l), h('div', { class: 'value' }, v), sub ? h('div', { class: 'sub' }, sub) : null))));

    right.append(chartCard);
    if (!chart) {
      chartCard.append(h('div', { class: 'row', style: { marginBottom: '6px' } }, h('h3', {}, 'Curva de empuxo'), h('span', { class: 'spacer' }),
        h('button', { class: 'btn btn-sm', title: 'Exportar curva para OpenRocket/RockSim', onclick: exportEng }, 'Exportar .eng')));
      chart = new LineChart(chartCard, { height: 280 });
    }
    const series = [{ name: 'Empuxo (N)', color: '#16317A', points: m.curve }];
    if (m.kind === 'sugar') series.push({ name: 'Pressão (bar)', color: '#7E8593', axis: 'right', dash: [5, 4], points: d.pressure.map(([t, P]) => [t, P / 1e5]) });
    chart.setData({ series, xLabel: 'Tempo (s)', yLabel: 'Empuxo (N)', y2Label: m.kind === 'sugar' ? 'Pressão (bar)' : null, ariaLabel: tr('Curva de empuxo do motor {designation}', { designation: m.designation }) });

    right.append(h('div', { class: 'card' }, h('h3', {}, 'Verificações'), alertsList(m.warnings, { empty: 'Nenhum problema encontrado no motor.' })));
    if (m.kind === 'sugar') right.append(recipeCard(p.propulsion.sugar, d));
  };

  function recipeCard(cfg, d) {
    const prop = getPropellant(cfg.propellant);
    const total = d.propMass * 1.15; // +15 % de perdas
    return h('div', { class: 'card' },
      h('h3', {}, tr('Formulação — {id}', { id: prop.id })),
      h('p', { class: 'small muted' }, prop.notes),
      h('div', { class: 'recipe' },
        h('div', {}, h('strong', {}, tr('Massa nos grãos: {propMass}', { propMass: fmt('mass', d.propMass) })), tr(' · preparar ≈ {total} (+15 % de perdas)', { total: fmt('mass', total, 0) })),
        h('ul', {}, prop.composition.map((c) => h('li', {}, `${tr(c.name)}: ${c.pct} % → ${fmt('mass', (total * c.pct) / 100, 1)}`))),
        h('div', { class: 'small' }, tr('Temperatura de fusão/moldagem: {castTemp}.', { castTemp: tr(prop.castTemp) })),
        h('div', { class: 'small muted' }, 'Aditivo opcional citado na literatura: ~1 % de óxido de ferro (Fe₂O₃) como catalisador, acelera a queima — exige recalibrar a lei de queima (não modelado).')),
      h('p', { class: 'small muted', style: { marginTop: '6px' } }, 'Fonte das propriedades: R. Nakka, Experimental Rocketry Web Site. Valores reais variam com pureza, umidade e preparo: faça testes estáticos.'));
  }

  function exportEng() {
    const p = store.project;
    const m = resolvePropulsion(p);
    const text = toEng({ name: m.kind === 'commercial' ? m.details.designation : `${m.designation}-EVXF`, diameter: m.diameter || 0.02, length: m.length || 0.07, delays: [m.ejectionDelay ?? 0], propMass: m.propMass, totalMass: m.totalMass, curve: m.curve });
    downloadText(`${m.designation}.eng`, text);
    toast('Curva exportada no formato RASP (.eng).', 'success');
  }

  function importEng() {
    const input = h('input', { type: 'file', accept: '.eng,.txt', class: 'hidden' });
    input.addEventListener('change', async () => {
      const file = input.files?.[0];
      if (!file) return;
      try {
        const list = parseEng(await file.text());
        const all = [...getCustomMotors(), ...list];
        setCustomMotors(all);
        saveCustomMotors(all);
        store.mutate((p) => { p.propulsion.type = 'commercial'; p.propulsion.commercial.motorId = list[0].id; p.propulsion.commercial.delay = list[0].delays[0] ?? 0; }, 'motor');
        toast(tr('{list} motor(es) importado(s): {label}.', { list: list.length, label: list.map((m) => m.label).join(', ') }), 'success');
        renderLeft();
      } catch (err) { toast(err.message, 'error'); }
    });
    document.body.append(input);
    input.click();
    input.remove();
  }

  function manageCustom() {
    const body = h('div', {});
    const draw = () => {
      clear(body).append(getCustomMotors().length
        ? h('table', { class: 'table' }, h('tbody', {}, getCustomMotors().map((m) => h('tr', {}, h('td', {}, m.label), h('td', {}, m.manufacturer), h('td', { class: 'num' },
          h('button', { class: 'btn btn-sm btn-ghost', onclick: () => { const l = getCustomMotors().filter((x) => x.id !== m.id); setCustomMotors(l); saveCustomMotors(l); draw(); renderLeft(); } }, 'Remover'))))))
        : h('div', { class: 'empty' }, 'Nenhum motor importado.'));
    };
    draw();
    openModal({ title: 'Motores importados', body, actions: [{ label: 'Fechar', class: 'btn-primary' }] });
  }

  const debRight = debounce(renderRight, 120);
  bus.on('project:loaded', renderLeft);
  bus.on('project:changed', ({ reason }) => { if (reason === 'undo' || reason === 'redo') renderLeft(); });
  bus.on('analysis:updated', () => { if (!root.hidden) debRight(); else dirtyRight = true; });
  let dirtyRight = true;
  return { render: () => { renderLeft(); renderRight(); }, chartResize: () => { if (dirtyRight) { dirtyRight = false; renderRight(); } else chart?.draw(); } };
}
