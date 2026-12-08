import { COMPONENT_TYPES } from './componentTypes.js';
import { DEFAULTS, FORMAT, FORMAT_VERSION, defaultPropulsion, defaultSimulation } from './factory.js';
import { uid } from '../core/ids.js';
import { t } from '../i18n/i18n.js';

const isObj = (o) => o && typeof o === 'object' && !Array.isArray(o);
function fill(target, defaults) {
  for (const [k, v] of Object.entries(defaults)) {
    if (target[k] === undefined) target[k] = structuredClone(v);
    else if (isObj(v) && isObj(target[k])) fill(target[k], v);
  }
  return target;
}

/**
 * Valida e normaliza um projeto (de arquivo ou localStorage).
 * Preenche campos ausentes com padrões e migra versões antigas.
 * @throws {Error} com mensagem amigável se o conteúdo não for um projeto.
 */
/** Cores padrão da v0.1 (saturadas) → paleta monocromática atual. Só troca valores idênticos aos antigos padrões. */
const OLD_DEFAULT_COLORS = {
  '#2BB673': '#434957', '#F2C14E': '#7E8593', '#E4572E': '#8E2F3F', '#8FB8FF': '#C3CAD8', '#F25F5C': '#2A4C9C',
  '#FFB400': '#A3A9B5', '#3B7BF6': '#2A4C9C', '#1E4FA8': '#16317A', '#0B1D3A': '#0B1B47', '#C9A66B': '#B3A58C', '#B08D57': '#A08B6A',
};

export function normalizeProject(input) {
  if (!isObj(input)) throw new Error('O conteúdo não é um objeto de projeto.');
  if (input.format && input.format !== FORMAT) throw new Error(t('Formato "{format}" não reconhecido (esperado "{FORMAT}").', { format: input.format, FORMAT }));
  if (!isObj(input.rocket) || !Array.isArray(input.rocket.components)) throw new Error('Projeto sem "rocket.components".');
  if ((input.version ?? 1) > FORMAT_VERSION) throw new Error(t('Arquivo de versão {version}, mais nova que a suportada ({FORMAT_VERSION}). Atualize o Evxf Rocket IDE.', { version: input.version, FORMAT_VERSION }));

  const p = structuredClone(input);
  p.format = FORMAT;
  p.version = FORMAT_VERSION;
  p.id ||= uid('prj');
  p.name ||= p.rocket.name || 'Projeto importado';
  p.createdAt ||= new Date().toISOString();
  p.updatedAt ||= p.createdAt;
  p.description ??= '';
  p.notes ??= '';
  fill(p.rocket, { name: p.name, finish: 'material', cdMultiplier: 1 });
  p.propulsion = fill(p.propulsion ?? {}, defaultPropulsion());
  p.simulation = fill(p.simulation ?? {}, defaultSimulation());

  const seen = new Set();
  const fixComp = (c, isChild) => {
    if (!COMPONENT_TYPES[c.type]) throw new Error(t('Tipo de componente desconhecido: "{type}".', { type: c.type }));
    if (isChild && !COMPONENT_TYPES[c.type].childOf) throw new Error(t('"{type}" não pode ser componente interno.', { type: c.type }));
    if (!isChild && !COMPONENT_TYPES[c.type].external) throw new Error(t('"{type}" precisa estar dentro de um corpo.', { type: c.type }));
    fill(c, { massOverride: null, ...DEFAULTS[c.type] });
    if (!c.id || seen.has(c.id)) c.id = uid(c.type.slice(0, 3));
    seen.add(c.id);
    if (typeof c.color === 'string' && OLD_DEFAULT_COLORS[c.color.toUpperCase()]) c.color = OLD_DEFAULT_COLORS[c.color.toUpperCase()];
    if (COMPONENT_TYPES[c.type].external) {
      c.children ??= [];
      c.children.forEach((ch) => fixComp(ch, true));
    }
  };
  p.rocket.components.forEach((c) => fixComp(c, false));
  return p;
}
