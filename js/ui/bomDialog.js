import { h } from './dom.js';
import { openModal } from './modal.js';
import { toast } from './toast.js';
import { buildBOM, bomToCSV, bomToText } from '../model/bom.js';
import { downloadText } from '../storage/fileFormat.js';
import { t, getLocale } from '../i18n/i18n.js';

const fmtQty = (q) => new Intl.NumberFormat(getLocale(), { maximumFractionDigits: 1 }).format(q);
const keyOf = (l) => `${l.group}|${l.name}|${l.spec}`;

/**
 * Lista de materiais do projeto atual, agrupada, com caixas para marcar o que já foi comprado
 * (guardadas no navegador, por projeto), e exportação: copiar, CSV (planilha) e imprimir.
 */
export function openBOMDialog(project, analysis) {
  if (!analysis?.layout?.parts?.length) { toast(t('Adicione componentes ao foguete para gerar a lista.'), 'info'); return; }
  const lines = buildBOM(project, analysis);
  const storeKey = `evxf.bom.${project.id}`;
  let done;
  try { done = new Set(JSON.parse(localStorage.getItem(storeKey) ?? '[]')); } catch { done = new Set(); }
  const save = () => { try { localStorage.setItem(storeKey, JSON.stringify([...done])); } catch { /* sem espaço/privado */ } };
  const counter = h('span', { class: 'muted small' });
  const updateCounter = () => { counter.textContent = t('{n} de {total} itens marcados', { n: lines.filter((l) => done.has(keyOf(l))).length, total: lines.length }); };

  const groups = [...new Set(lines.map((l) => l.group))];
  const table = h('table', { class: 'bom-table' },
    h('thead', {}, h('tr', {},
      h('th', { scope: 'col', class: 'bom-check' }, h('span', { class: 'sr-only' }, t('Comprado'))),
      h('th', { scope: 'col', class: 'num' }, t('Qtd.')),
      h('th', { scope: 'col' }, t('Item')),
      h('th', { scope: 'col' }, t('Especificação')),
      h('th', { scope: 'col' }, t('Usado em')))),
    groups.map((g) => h('tbody', {},
      h('tr', { class: 'bom-group' }, h('th', { colspan: 5, scope: 'colgroup' }, g)),
      lines.filter((l) => l.group === g).map((l) => {
        const k = keyOf(l);
        const row = h('tr', { class: done.has(k) ? 'is-done' : '' });
        const box = h('input', { type: 'checkbox', checked: done.has(k), 'aria-label': t('Marcar "{name}" como comprado', { name: l.name }),
          onchange: (e) => { if (e.target.checked) done.add(k); else done.delete(k); row.classList.toggle('is-done', e.target.checked); save(); updateCounter(); } });
        row.append(
          h('td', { class: 'bom-check' }, box),
          h('td', { class: 'num' }, `${fmtQty(l.qty)} ${l.unit}`),
          h('td', {}, l.name),
          h('td', { class: 'muted' }, l.spec),
          h('td', { class: 'muted small' }, l.from));
        return row;
      }))));
  updateCounter();

  const title = t('Lista de materiais — {name}', { name: project.name });
  const body = h('div', { class: 'bom' },
    h('p', { class: 'small muted' }, t('Tudo o que é preciso para construir o foguete modelado, calculado a partir das peças, materiais e do motor. Matéria-prima inclui margem de perda; ferramentas e tinta não estão incluídas. Marque o que já comprou.')),
    h('div', { class: 'row bom-summary' },
      h('strong', {}, t('{n} itens', { n: lines.length })),
      h('span', { class: 'muted small' }, t('Massa estimada na decolagem: {m} g', { m: fmtQty(analysis.liftoff.mass * 1000) })),
      h('span', { class: 'spacer' }), counter),
    h('div', { class: 'bom-scroll' }, table));

  const slug = (project.name || 'foguete').normalize('NFD').replace(/[^\w]+/g, '-').replace(/^-|-$/g, '').toLowerCase();
  openModal({
    title, body, wide: true,
    actions: [
      { label: t('Copiar lista'), onClick: async () => {
        try { await navigator.clipboard.writeText(bomToText(lines, title)); toast(t('Lista copiada para a área de transferência.'), 'success'); }
        catch { toast(t('Não foi possível copiar (permissão do navegador).'), 'error'); }
        return true;
      } },
      { label: t('Baixar planilha (.csv)'), onClick: () => { downloadText(`${slug}-materiais.csv`, '﻿' + bomToCSV(lines), 'text/csv'); return true; } },
      { label: t('Imprimir'), class: 'btn-primary', onClick: () => { printBOM(title, table); return true; } },
    ],
  });
}

function printBOM(title, table) {
  const frame = h('iframe', { title: 'print', style: { position: 'fixed', width: '0', height: '0', border: '0', right: '0', bottom: '0' } });
  document.body.append(frame);
  const doc = frame.contentDocument;
  doc.open();
  doc.write(`<!DOCTYPE html><html><head><meta charset="utf-8"><title>${title.replace(/</g, '&lt;')}</title><style>
    body{font:11pt Helvetica,Arial,sans-serif;color:#171B26;margin:16mm}
    h1{font-size:15pt;margin:0 0 8px} table{width:100%;border-collapse:collapse}
    th,td{text-align:left;padding:4px 6px;border-bottom:1px solid #E3E5EA;vertical-align:top}
    .bom-group th{background:#EFF1F6;color:#102663;font-size:10pt;text-transform:uppercase;letter-spacing:.05em}
    .num{white-space:nowrap;text-align:right} .muted{color:#5E6573} .small{font-size:9pt} .sr-only{display:none}
  </style></head><body><h1></h1></body></html>`);
  doc.close();
  doc.querySelector('h1').textContent = title;
  const copy = table.cloneNode(true);
  copy.querySelectorAll('input').forEach((i) => { const s = doc.createElement('span'); s.textContent = i.checked ? '☑' : '☐'; i.replaceWith(s); });
  doc.body.append(doc.importNode(copy, true));
  setTimeout(() => { frame.contentWindow.focus(); frame.contentWindow.print(); setTimeout(() => frame.remove(), 1000); }, 50);
}
