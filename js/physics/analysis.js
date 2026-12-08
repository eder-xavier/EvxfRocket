import { layoutRocket, structureMasses, combine, innerRadiusOf } from '../model/rocketModel.js';
import { resolvePropulsion } from './propulsion.js';
import { computeCP } from './barrowman.js';
import { buildDragModel } from './drag.js';
import { recoveryCdA, terminalVelocity } from './recovery.js';
import { isRecovery } from '../model/componentTypes.js';
import { t } from '../i18n/i18n.js';

/**
 * Análise estática completa do foguete: massas, CG, CP, estabilidade, motor e recuperação.
 * É chamada a cada edição (barra de status), então deve ser rápida (< ~5 ms).
 */
export function analyzeRocket(project) {
  const warnings = [];
  const layout = layoutRocket(project.rocket);
  let motor;
  try {
    motor = resolvePropulsion(project);
  } catch (err) {
    motor = null;
    warnings.push({ level: 'error', msg: t('Erro no motor: {message}', { message: err.message }) });
  }
  const structure = structureMasses(layout);

  // ---- Posição do motor / propelente
  const mountPart = layout.parts.find((p) => p.comp.type === 'innerTube' && p.comp.isMotorMount);
  const lastExt = layout.external[layout.external.length - 1];
  let motorItem = null, propX = 0;
  if (motor && motor.kind !== 'water') {
    const aft = mountPart ? mountPart.x + mountPart.length + (project.propulsion.overhang ?? 0) : layout.totalLength;
    const x = aft - motor.length;
    propX = x + motor.length / 2;
    motorItem = { x, length: motor.length, diameter: motor.diameter, cg: propX };
    if (mountPart) {
      const id = mountPart.comp.diameter - 2 * mountPart.comp.wallThickness;
      if (motor.diameter > id + 0.0003) warnings.push({ level: 'error', msg: t('O motor (Ø {diameter} mm) não cabe no tubo-motor (Ø int. {id} mm).', { diameter: (motor.diameter * 1000).toFixed(1), id: (id * 1000).toFixed(1) }) });
      else if (motor.diameter < id - 0.0015) warnings.push({ level: 'info', msg: t('Motor {diameter} mm em tubo de {id} mm: use um adaptador/fita para centralizar.', { diameter: (motor.diameter * 1000).toFixed(1), id: (id * 1000).toFixed(1) }) });
      if (motor.length > mountPart.length + (project.propulsion.overhang ?? 0) + 0.002) warnings.push({ level: 'warn', msg: 'O motor é mais longo que o tubo-motor + saliência: ajuste a saliência ou o tubo.' });
    } else {
      warnings.push({ level: 'warn', msg: 'Nenhum tubo interno marcado como "suporte do motor". O motor foi posicionado na cauda.' });
    }
  } else if (motor && motor.kind === 'water') {
    const bodyExt = layout.external.find((e) => e.comp.id === project.propulsion.water.bodyId)
      ?? [...layout.external].reverse().find((e) => e.comp.type === 'body') ?? lastExt;
    if (bodyExt) {
      const rIn = innerRadiusOf(bodyExt, bodyExt.length / 2);
      const colLen = project.propulsion.water.waterVolume / (Math.PI * rIn * rIn || 1);
      propX = bodyExt.x + bodyExt.length - Math.min(colLen, bodyExt.length) / 2;
    }
  }

  const structureTotal = combine(structure);
  const hardware = motor && motor.kind !== 'water' ? { mass: motor.hardwareMass, cg: propX } : { mass: 0, cg: 0 };
  const propItem = motor ? { mass: motor.propMass, cg: propX } : { mass: 0, cg: 0 };
  const dry = combine([structureTotal, hardware]);
  const liftoff = combine([dry, propItem]);

  const aero = computeCP(layout);
  const dRef = aero.dRef;
  const margin = (cg) => (aero.cp - cg) / dRef;
  const stabilityLiftoff = margin(liftoff.cg);
  const stabilityBurnout = margin(dry.cg);
  // Foguete de água: a água sai em ~0,1 s com o foguete ainda na base; o que importa é a margem sem água.
  const stabilityBasis = motor?.kind === 'water' ? 'burnout' : 'liftoff';
  const stability = stabilityBasis === 'burnout' ? stabilityBurnout : stabilityLiftoff;

  // ---- Recuperação
  const recovery = layout.parts.filter((p) => isRecovery(p.comp.type)).map((p) => {
    const parentD = p.parentExt ? 2 * p.parentExt.rFn(Math.min(p.parentExt.length, Math.max(0, p.x - p.parentExt.x))) : dRef;
    const CdA = recoveryCdA(p.comp, parentD);
    return { id: p.comp.id, name: p.comp.name, type: p.comp.type, comp: p.comp, CdA, descentRate: terminalVelocity(dry.mass, CdA) };
  });

  const drag = buildDragModel(project, layout, motor?.diameter ?? 0);

  // ---- Avisos de projeto
  if (!layout.external.length) warnings.push({ level: 'error', msg: 'O foguete não tem componentes externos.' });
  if (aero.cnAlpha > 0) {
    const when = stabilityBasis === 'burnout' ? t(' (sem água)') : '';
    if (stability < 0) warnings.push({ level: 'error', msg: t('Instável{when}: margem {stability} cal. Aumente as aletas, mova-as para trás ou adicione massa na coifa.', { when, stability: stability.toFixed(2) }) });
    else if (stability < 1) warnings.push({ level: 'warn', msg: t('Margem de estabilidade baixa{when} ({stability} cal < 1). Recomenda-se 1–2 cal.', { when, stability: stability.toFixed(2) }) });
    else if (stability > 3.5) warnings.push({ level: 'info', msg: t('Margem alta ({stability} cal): foguete superestável tende a "cata-ventar" com vento.', { stability: stability.toFixed(2) }) });
    if (stabilityBasis === 'burnout' && stabilityLiftoff < 0) warnings.push({ level: 'info', msg: t('Com água a margem é {stabilityLiftoff} cal; aceitável porque a água é expelida em frações de segundo, ainda na base.', { stabilityLiftoff: stabilityLiftoff.toFixed(2) }) });
  }
  if (motor && liftoff.mass > 0) {
    const tw = motor.avgThrust / (liftoff.mass * 9.80665);
    if (tw < 3) warnings.push({ level: 'error', msg: t('Empuxo/peso médio {tw} < 3: o foguete mal sai da base. Use motor mais forte ou reduza a massa.', { tw: tw.toFixed(1) }) });
    else if (tw < 5) warnings.push({ level: 'warn', msg: t('Empuxo/peso médio {tw}: recomenda-se ≥ 5.', { tw: tw.toFixed(1) }) });
  }
  if (!recovery.length) warnings.push({ level: 'warn', msg: 'Sem sistema de recuperação (paraquedas, fita ou rotor).' });
  for (const r of recovery) {
    if (r.comp.deployEvent === 'ejection' && motor && motor.ejectionDelay == null)
      warnings.push({ level: 'error', msg: t('"{name}" abre pela carga de ejeção, mas o motor selecionado não tem ejeção. Use apogeu/timer (eletrônica).', { name: r.name }) });
    if (r.descentRate > 8) warnings.push({ level: 'warn', msg: t('"{name}": descida estimada {descentRate} m/s (> 8 m/s). Aumente a área.', { name: r.name, descentRate: r.descentRate.toFixed(1) }) });
  }
  if (motor) warnings.push(...motor.warnings);

  return {
    layout, motor, motorItem, structure, structureTotal, dry, liftoff, propX,
    cp: aero.cp, cnAlpha: aero.cnAlpha, cpTerms: aero.terms, dRef, Aref: aero.Aref,
    stabilityLiftoff, stabilityBurnout, stability, stabilityBasis, recovery, drag, warnings,
  };
}
