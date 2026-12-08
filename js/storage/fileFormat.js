import { normalizeProject } from '../model/migrate.js';
import { t as tr } from '../i18n/i18n.js';

/**
 * Formatos de arquivo de projeto:
 *  - .rocket.js  → `export default {...};`
 *  - .rocket.ts  → `const project = {...}; export default project;`
 *  - .json       → JSON puro
 * A importação NUNCA executa o código: extrai o objeto literal e usa JSON.parse.
 */
const header = (p) => `// Evxf Rocket IDE — projeto "${p.name.replace(/[\r\n]/g, ' ')}"\n// Exportado em ${new Date().toLocaleString('pt-BR')}. Para carregar: Projetos → Importar (arquivo ou colar texto).\n`;

export function serializeProject(project, kind = 'js') {
  const json = JSON.stringify(project, null, 2);
  if (kind === 'json') return json;
  if (kind === 'ts') return `${header(project)}const project = ${json} as const;\n\nexport default project;\n`;
  return `${header(project)}export default ${json};\n`;
}

export function fileNameFor(project, kind = 'js') {
  const slug = project.name.normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-zA-Z0-9]+/g, '-').replace(/^-|-$/g, '').toLowerCase() || 'foguete';
  return kind === 'json' ? `${slug}.json` : `${slug}.rocket.${kind}`;
}

/** Converte texto (JS/TS/JSON) em projeto validado. */
export function parseProjectText(text) {
  const src = String(text ?? '').trim();
  if (!src) throw new Error('Nenhum conteúdo para importar.');
  const start = src.indexOf('{');
  const end = src.lastIndexOf('}');
  if (start < 0 || end <= start) throw new Error('Não encontrei um objeto { ... } no texto.');
  let obj;
  try {
    obj = JSON.parse(src.slice(start, end + 1));
  } catch (err) {
    throw new Error(tr('O objeto do projeto não é JSON válido ({message}). Exporte novamente pelo Evxf Rocket IDE.', { message: err.message }));
  }
  return normalizeProject(obj);
}

/** Dispara o download de um texto como arquivo. */
export function downloadText(filename, text, mime = 'text/plain') {
  const blob = new Blob([text], { type: `${mime};charset=utf-8` });
  const url = URL.createObjectURL(blob);
  const a = Object.assign(document.createElement('a'), { href: url, download: filename });
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
