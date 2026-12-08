import { h, clear } from './dom.js';
import { store } from '../core/store.js';
import { bus } from '../core/eventBus.js';
import { listProjects, loadProject, deleteProject, saveProject, storageUsage } from '../storage/projectStorage.js';
import { parseProjectText, serializeProject, fileNameFor, downloadText } from '../storage/fileFormat.js';
import { createProject } from '../model/factory.js';
import { layoutRocket } from '../model/rocketModel.js';
import { EXAMPLES } from '../examples/index.js';
import { confirmDialog, openModal } from './modal.js';
import { toast } from './toast.js';
import { uid } from '../core/ids.js';
import { t, getLocale } from '../i18n/i18n.js';

/** Silhueta SVG mini do foguete (miniatura dos cartões). */
function thumbnail(project) {
  try {
    const lay = layoutRocket(project.rocket);
    const L = lay.totalLength, R = lay.maxDiameter / 2;
    const fins = lay.parts.filter((p) => p.comp.type === 'fins');
    const span = Math.max(0, ...fins.map((f) => f.comp.span));
    const H = (R + span) * 1.2;
    const NS = 'http://www.w3.org/2000/svg';
    const svg = document.createElementNS(NS, 'svg');
    svg.setAttribute('viewBox', `${-L * 0.03} ${-H} ${L * 1.06} ${2 * H}`);
    svg.setAttribute('preserveAspectRatio', 'xMidYMid meet');
    svg.setAttribute('aria-hidden', 'true');
    let d = '';
    for (const f of fins) {
      const c = f.comp, x = f.x;
      const tip = c.planform === 'elliptical' ? [[x + c.rootChord / 2, R + c.span]] : [[x + c.sweep, R + c.span], [x + c.sweep + c.tipChord, R + c.span]];
      d += `M${x},${-R} ${tip.map(([a, b]) => `L${a},${-b}`).join(' ')} L${x + c.rootChord},${-R} Z M${x},${R} ${tip.map(([a, b]) => `L${a},${b}`).join(' ')} L${x + c.rootChord},${R} Z `;
    }
    const top = [], bot = [];
    for (const e of lay.external) for (let i = 0; i <= 16; i++) { const xl = (e.length * i) / 16; top.push(`${e.x + xl},${-e.rFn(xl)}`); bot.push(`${e.x + xl},${e.rFn(xl)}`); }
    d += `M${top.join(' L')} L${bot.reverse().join(' L')} Z`;
    const path = document.createElementNS(NS, 'path');
    path.setAttribute('d', d);
    path.setAttribute('fill', '#E4E8F0');
    svg.append(path);
    return svg;
  } catch { return h('span', {}, '🚀'); }
}

export function initProjectsTab(root, { openProject }) {
  const render = () => {
    clear(root);
    const list = listProjects();
    const current = store.project?.id;
    root.append(
      h('div', { class: 'projects-head' },
        h('div', {}, h('h2', {}, 'Meus projetos'), h('p', { class: 'muted small' }, 'Os projetos ficam salvos neste navegador. Exporte arquivos para fazer backup ou compartilhar.')),
        h('div', { class: 'row' },
          h('button', { class: 'btn btn-primary', onclick: newProject }, '+ Novo projeto'),
          h('button', { class: 'btn', onclick: () => importDialog(openProject) }, 'Importar…'))),
      list.length
        ? h('div', { class: 'project-grid' }, list.map((meta) => card(meta, meta.id === current)))
        : h('div', { class: 'card empty' }, h('span', { class: 'big' }, '📁'), 'Nenhum projeto salvo ainda. Crie um novo ou comece por um exemplo abaixo.'),
      h('div', { class: 'section-title' }, 'Exemplos para começar'),
      h('div', { class: 'project-grid' }, EXAMPLES.map((ex) => {
        const proj = ex.create();
        return h('div', { class: 'card project-card' },
          h('div', { class: 'thumb' }, thumbnail(proj)),
          h('h4', {}, ex.name), h('p', { class: 'small muted' }, ex.description),
          h('div', { class: 'actions' }, h('button', { class: 'btn btn-sm btn-primary', onclick: () => { const p = ex.create(); saveProject(p); openProject(p); toast(t('Exemplo “{name}” criado nos seus projetos.', { name: p.name }), 'success'); } }, 'Usar este exemplo')));
      })),
      h('p', { class: 'small muted', style: { marginTop: '16px' } }, t('Armazenamento usado: {storageUsage} KB (limite típico do navegador ≈ 5 MB).', { storageUsage: (storageUsage() / 1024).toFixed(1) })),
    );
  };

  function card(meta, isCurrent) {
    const proj = isCurrent ? store.project : loadProject(meta.id);
    if (!proj) return null;
    return h('div', { class: `card project-card${isCurrent ? ' current' : ''}` },
      h('div', { class: 'thumb' }, thumbnail(proj)),
      h('div', { class: 'row' }, h('h4', { style: { flex: '1', minWidth: '0', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }, title: proj.name }, proj.name), isCurrent ? h('span', { class: 'badge current' }, 'aberto') : null),
      proj.description ? h('p', { class: 'small muted', style: { margin: 0, display: '-webkit-box', WebkitLineClamp: '2', WebkitBoxOrient: 'vertical', overflow: 'hidden' } }, proj.description) : null,
      h('div', { class: 'meta' }, t('Atualizado {date} · {kind}', { date: new Date(proj.updatedAt).toLocaleString(getLocale()), kind: t({ commercial: 'motor comercial', sugar: 'motor de açúcar', water: 'água' }[proj.propulsion.type]) })),
      h('div', { class: 'actions' },
        !isCurrent ? h('button', { class: 'btn btn-sm btn-primary', onclick: () => openProject(proj) }, 'Abrir') : null,
        h('button', { class: 'btn btn-sm', onclick: () => { const c = structuredClone(proj); c.id = uid('prj'); c.name = t('{name} (cópia)', { name: proj.name }); c.createdAt = c.updatedAt = new Date().toISOString(); saveProject(c); render(); toast('Projeto duplicado.', 'success'); } }, 'Duplicar'),
        h('button', { class: 'btn btn-sm', onclick: () => exportDialog(proj) }, 'Exportar'),
        h('button', { class: 'btn btn-sm btn-ghost', style: { color: 'var(--danger)' }, onclick: async () => {
          if (await confirmDialog({ title: 'Excluir projeto', message: t('Excluir “{name}” deste navegador? Esta ação não pode ser desfeita — exporte antes se quiser guardar.', { name: proj.name }), confirmLabel: 'Excluir', danger: true })) {
            deleteProject(proj.id);
            if (isCurrent) { const next = listProjects()[0]; openProject(next ? loadProject(next.id) : createProject()); }
            render();
            toast('Projeto excluído.', 'info');
          }
        } }, 'Excluir')));
  }

  function newProject() {
    const p = createProject(t('Novo foguete {listProjects}', { listProjects: listProjects().length + 1 }));
    saveProject(p);
    openProject(p);
    toast('Projeto criado. Comece editando a coifa e o corpo.', 'success');
  }

  bus.on('project:loaded', render);
  bus.on('saved', () => { if (!root.hidden) render(); });
  return { render };
}

/** Diálogo de exportação (escolha de formato). */
export function exportDialog(project) {
  const kinds = [
    { k: 'js', label: 'JavaScript (.rocket.js)', sub: 'export default {...} — recomendado' },
    { k: 'ts', label: 'TypeScript (.rocket.ts)', sub: 'const project = {...}; export default project' },
    { k: 'json', label: 'JSON (.json)', sub: 'Dados puros' },
  ];
  const body = h('div', {},
    h('p', { class: 'small muted' }, 'O arquivo guarda todos os parâmetros. Para carregar depois: Projetos → Importar (arquivo ou colando o texto).'),
    h('div', { style: { display: 'grid', gap: '8px' } }, kinds.map(({ k, label, sub }) =>
      h('button', { class: 'btn', style: { justifyContent: 'flex-start', padding: '12px' }, onclick: () => { downloadText(fileNameFor(project, k), serializeProject(project, k)); toast(t('Arquivo {k} baixado.', { k: fileNameFor(project, k) }), 'success'); modal.close(); } },
        h('span', { style: { textAlign: 'left' } }, h('strong', {}, label), h('br'), h('span', { class: 'small muted' }, sub))))),
    h('div', { class: 'row', style: { marginTop: '10px' } },
      h('button', { class: 'btn btn-sm btn-ghost', onclick: async () => { try { await navigator.clipboard.writeText(serializeProject(project, 'js')); toast('Projeto copiado para a área de transferência.', 'success'); } catch { toast('Não foi possível copiar (permissão do navegador).', 'error'); } } }, 'Copiar como texto')));
  const modal = openModal({ title: t('Exportar “{name}”', { name: project.name }), body });
}

/** Diálogo de importação: arquivo (com arrastar e soltar) ou texto colado. */
export function importDialog(openProject) {
  const textarea = h('textarea', { class: 'input', placeholder: 'Cole aqui o conteúdo de um .rocket.js, .rocket.ts ou .json…', 'aria-label': 'Texto do projeto' });
  const fileInput = h('input', { type: 'file', accept: '.js,.ts,.json,.txt', class: 'hidden' });
  const status = h('div', { 'aria-live': 'polite' });
  const drop = h('div', { class: 'dropzone', tabindex: '0', role: 'button', onclick: () => fileInput.click(), onkeydown: (e) => { if (e.key === 'Enter' || e.key === ' ') fileInput.click(); } },
    h('strong', {}, 'Arraste um arquivo aqui'), ' ou clique para escolher', h('div', { class: 'small' }, '.rocket.js · .rocket.ts · .json'));
  drop.addEventListener('dragover', (e) => { e.preventDefault(); drop.classList.add('over'); });
  drop.addEventListener('dragleave', () => drop.classList.remove('over'));
  drop.addEventListener('drop', async (e) => { e.preventDefault(); drop.classList.remove('over'); const f = e.dataTransfer.files?.[0]; if (f) textarea.value = await f.text(); tryParse(); });
  fileInput.addEventListener('change', async () => { const f = fileInput.files?.[0]; if (f) { textarea.value = await f.text(); tryParse(); } });
  let parsed = null;
  const tryParse = () => {
    clear(status);
    parsed = null;
    if (!textarea.value.trim()) return;
    try {
      parsed = parseProjectText(textarea.value);
      status.append(h('div', { class: 'alert alert-success' }, h('span', { class: 'alert-icon' }, '✓'), h('span', {}, t('Projeto válido: “{name}” ({components} componentes externos).', { name: parsed.name, components: parsed.rocket.components.length }))));
    } catch (err) {
      status.append(h('div', { class: 'alert alert-error' }, h('span', { class: 'alert-icon' }, '✕'), h('span', {}, err.message)));
    }
  };
  textarea.addEventListener('input', tryParse);
  openModal({
    title: 'Importar projeto', wide: true,
    body: h('div', { style: { display: 'grid', gap: '10px' } }, drop, fileInput, textarea, status,
      h('p', { class: 'small muted' }, 'Segurança: o arquivo não é executado — apenas os dados do objeto são lidos.')),
    actions: [
      { label: 'Cancelar' },
      { label: 'Importar e abrir', class: 'btn-primary', onClick: () => {
        tryParse();
        if (!parsed) { toast('Corrija o conteúdo antes de importar.', 'error'); return true; }
        if (listProjects().some((p) => p.id === parsed.id)) { parsed.id = uid('prj'); parsed.name = t('{name} (importado)', { name: parsed.name }); }
        saveProject(parsed);
        openProject(parsed);
        toast(t('“{name}” importado.', { name: parsed.name }), 'success');
        return false;
      } },
    ],
  });
}
