import en from './en.js';
import fr from './fr.js';

/**
 * Internacionalização estilo gettext: a chave é o próprio texto em português.
 * Traduções ausentes caem no português (nunca quebra a interface).
 * Parâmetros: t('Margem {m} cal', { m: '1,2' }).
 */
export const LANGS = [
  { id: 'pt', label: 'Português', short: 'PT', locale: 'pt-BR' },
  { id: 'en', label: 'English', short: 'EN', locale: 'en-US' },
  { id: 'fr', label: 'Français', short: 'FR', locale: 'fr-FR' },
];
const DICTS = { pt: {}, en, fr };
const KEY = 'evxf:lang';

function detect() {
  const nav = (globalThis.navigator?.language ?? 'pt').slice(0, 2).toLowerCase();
  return DICTS[nav] ? nav : 'pt';
}
let lang = (() => {
  try {
    // ?lang=en na URL escolhe o idioma (útil para compartilhar links) e fica salvo
    const q = new URLSearchParams(globalThis.location?.search ?? '').get('lang');
    if (q && DICTS[q]) { globalThis.localStorage?.setItem(KEY, q); return q; }
  } catch { /* ignore */ }
  try { const v = globalThis.localStorage?.getItem(KEY); if (v && DICTS[v]) return v; } catch { /* sem storage (Node) */ }
  return globalThis.localStorage ? detect() : 'pt';
})();

export const getLang = () => lang;
export const getLocale = () => LANGS.find((l) => l.id === lang)?.locale ?? 'pt-BR';

/** Troca o idioma (persistido). A UI recarrega para reconstruir todos os textos. */
export function setLang(id) {
  if (!DICTS[id]) return;
  lang = id;
  try { localStorage.setItem(KEY, id); } catch { /* ignore */ }
}

/** Traduz um texto (chave em português) com interpolação de {parâmetros}. */
export function t(text, params) {
  if (text == null) return '';
  let out = text;
  if (lang !== 'pt') {
    const d = DICTS[lang];
    if (d[text] != null) out = d[text];
    else {
      // chaves são guardadas sem espaços nas bordas; preserva os espaços originais
      const core = text.trim();
      if (core !== text && d[core] != null) out = text.slice(0, text.indexOf(core)) + d[core] + text.slice(text.indexOf(core) + core.length);
    }
  }
  if (params) out = out.replace(/\{(\w+)\}/g, (m, k) => (params[k] ?? m));
  return out;
}

/** Usado em testes/ferramentas: dicionário de um idioma. */
export const dictionary = (id) => DICTS[id];
