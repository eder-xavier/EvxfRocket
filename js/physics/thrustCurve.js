import { integrateTable } from '../core/mathUtils.js';

const CLASSES = ['1/4A', '1/2A', 'A', 'B', 'C', 'D', 'E', 'F', 'G', 'H', 'I', 'J', 'K'];

/** Classe NAR/TRA a partir do impulso total (N·s). */
export function impulseClass(I) {
  if (!(I > 0)) return '—';
  if (I <= 0.625) return '1/4A';
  if (I <= 1.25) return '1/2A';
  const idx = Math.ceil(Math.log2(I / 1.25)) + 1; // A: 1,26–2,5
  return CLASSES[Math.min(CLASSES.length - 1, Math.max(2, idx))];
}

/** Estatísticas de uma curva [[t,F],...]. */
export function curveStats(curve) {
  const totalImpulse = integrateTable(curve);
  const burnTime = curve.length ? curve[curve.length - 1][0] : 0;
  const peak = Math.max(0, ...curve.map((p) => p[1]));
  const avg = burnTime > 0 ? totalImpulse / burnTime : 0;
  return { totalImpulse, burnTime, peak, avg, cls: impulseClass(totalImpulse), designation: `${impulseClass(totalImpulse)}${Math.round(avg)}` };
}

/**
 * Lê um arquivo RASP (.eng) — formato usado pelo ThrustCurve.org / OpenRocket.
 * Cabeçalho: nome Ø(mm) comprimento(mm) atrasos massaProp(kg) massaTotal(kg) fabricante
 * @returns {import('../data/motorsEstes.js').MotorSpec[]}
 */
export function parseEng(text) {
  const motors = [];
  let cur = null;
  for (const raw of text.split(/\r?\n/)) {
    const line = raw.trim();
    if (!line || line.startsWith(';')) continue;
    const tok = line.split(/\s+/);
    if (/^[A-Za-z]/.test(tok[0]) && tok.length >= 7) {
      if (cur) motors.push(cur);
      const [name, d, l, delays, prop, total, ...mfr] = tok;
      cur = {
        id: `custom-${name.toLowerCase().replace(/[^a-z0-9]+/g, '-')}-${Date.now().toString(36)}`,
        manufacturer: mfr.join(' '), designation: name, label: name,
        diameter: parseFloat(d) / 1000, length: parseFloat(l) / 1000,
        delays: delays.split('-').map(Number).filter((n) => Number.isFinite(n)),
        propMass: parseFloat(prop), totalMass: parseFloat(total),
        curve: [[0, 0]], custom: true, approximate: false, notes: 'Importado de arquivo .eng',
      };
    } else if (cur && tok.length >= 2) {
      const t = parseFloat(tok[0]), f = parseFloat(tok[1]);
      if (Number.isFinite(t) && Number.isFinite(f)) cur.curve.push([t, f]);
    }
  }
  if (cur) motors.push(cur);
  const valid = motors.filter((m) => m.curve.length > 2 && m.diameter > 0 && m.totalMass > 0);
  if (!valid.length) throw new Error('Nenhum motor válido encontrado no arquivo .eng.');
  return valid;
}

/** Exporta uma curva para texto .eng (útil para levar motores de açúcar ao OpenRocket). */
export function toEng({ name, diameter, length, delays = [0], propMass, totalMass, manufacturer = 'EvxfRocketIDE', curve }) {
  const head = `${name.replace(/\s+/g, '_')} ${(diameter * 1000).toFixed(0)} ${(length * 1000).toFixed(0)} ${delays.join('-') || '0'} ${propMass.toFixed(4)} ${totalMass.toFixed(4)} ${manufacturer.replace(/\s+/g, '_')}`;
  const pts = curve.filter((p, i) => i > 0).map(([t, f]) => `   ${t.toFixed(3)} ${f.toFixed(3)}`);
  return `; Gerado pelo Evxf Rocket IDE\n${head}\n${pts.join('\n')}\n;\n`;
}
