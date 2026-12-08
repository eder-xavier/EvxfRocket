import { $, $$, h, debounce, rafThrottle } from './dom.js';
import { store } from '../core/store.js';
import { bus } from '../core/eventBus.js';
import { analyzeRocket } from '../physics/analysis.js';
import { saveProject } from '../storage/projectStorage.js';
import { initDesignTab } from './designTab.js';
import { initPropulsionTab } from './propulsionTab.js';
import { initSimulationTab } from './simulationTab.js';
import { initProjectsTab, exportDialog, importDialog } from './projectsTab.js';
import { initStatusBar } from './statusBar.js';
import { initTooltips } from './tooltip.js';
import { openHelp } from './help.js';
import { toast } from './toast.js';
import { t as tr, getLocale, getLang, setLang, LANGS } from '../i18n/i18n.js';

/** Orquestra a aplicação: análise contínua, abas, cabeçalho, autosave e atalhos. */
export function initApp() {
  let analysis = null;
  const getAnalysis = () => analysis;

  // ---- análise ao vivo (agrupada por frame: muitas edições seguidas = 1 cálculo)
  const recompute = rafThrottle(() => {
    if (!store.project) return;
    try { analysis = analyzeRocket(store.project); } catch (err) { console.error(err); toast(tr('Erro de cálculo: {message}', { message: err.message }), 'error'); return; }
    bus.emit('analysis:updated', analysis);
  });
  bus.on('project:loaded', recompute);
  bus.on('project:changed', recompute);

  initTooltips();
  const design = initDesignTab(getAnalysis);
  const propulsion = initPropulsionTab($('#tab-propulsion'), getAnalysis);
  const simulation = initSimulationTab($('#tab-simulation'));
  initStatusBar($('#status-bar'), getAnalysis);

  const openProject = (p) => {
    flushSave();
    store.load(p);
    selectTab('design');
  };
  const projects = initProjectsTab($('#tab-projects'), { openProject });

  // ---- abas
  const tabs = $$('.tab');
  function selectTab(name) {
    tabs.forEach((t) => {
      const on = t.dataset.tab === name;
      t.setAttribute('aria-selected', String(on));
      t.tabIndex = on ? 0 : -1;
      document.getElementById(`tab-${t.dataset.tab}`).hidden = !on;
    });
    localStorage.setItem('evxf:tab', name);
    if (name === 'design') requestAnimationFrame(design.renderViews);
    if (name === 'propulsion') requestAnimationFrame(propulsion.chartResize);
    if (name === 'simulation') { requestAnimationFrame(simulation.redraw); if (!simulation.hasResult()) simulation.run(); }
    if (name === 'projects') projects.render();
  }
  tabs.forEach((t) => {
    t.addEventListener('click', () => selectTab(t.dataset.tab));
    t.addEventListener('keydown', (e) => {
      if (e.key !== 'ArrowRight' && e.key !== 'ArrowLeft') return;
      const i = tabs.indexOf(t) + (e.key === 'ArrowRight' ? 1 : -1);
      const next = tabs[(i + tabs.length) % tabs.length];
      next.focus(); selectTab(next.dataset.tab);
    });
  });

  // ---- cabeçalho
  const nameInput = $('#project-name');
  const saveState = $('#save-state');
  nameInput.addEventListener('input', () => store.mutate((p) => { p.name = nameInput.value || 'Sem nome'; p.rocket.name = p.name; }, 'meta', 'project-name'));
  nameInput.addEventListener('keydown', (e) => { if (e.key === 'Enter') nameInput.blur(); });
  bus.on('project:loaded', (p) => { nameInput.value = p.name; document.title = `${p.name} — Evxf Rocket IDE`; setSaved(true); });
  bus.on('project:changed', ({ reason }) => {
    if (reason === 'undo' || reason === 'redo') nameInput.value = store.project.name;
    document.title = `${store.project.name} — Evxf Rocket IDE`;
  });

  $('#btn-undo').addEventListener('click', () => store.undo());
  $('#btn-redo').addEventListener('click', () => store.redo());
  bus.on('history:changed', ({ canUndo, canRedo }) => { $('#btn-undo').disabled = !canUndo; $('#btn-redo').disabled = !canRedo; });
  $('#btn-save').addEventListener('click', () => { flushSave(); toast('Projeto salvo neste navegador.', 'success', { timeout: 2000 }); });
  $('#btn-export').addEventListener('click', () => exportDialog(store.project));
  $('#btn-import').addEventListener('click', () => importDialog(openProject));
  $('#btn-help').addEventListener('click', openHelp);

  // ---- idioma: troca e recarrega (todos os textos são reconstruídos; o projeto já está salvo)
  const langSel = $('#lang-select');
  langSel.append(...LANGS.map((l) => h('option', { value: l.id, selected: l.id === getLang() ? '' : null }, `${l.short} · ${l.label}`)));
  langSel.value = getLang();
  langSel.addEventListener('change', () => { flushSave(); setLang(langSel.value); location.reload(); });

  // ---- autosave (heurística 3: o usuário nunca perde trabalho)
  function setSaved(saved) {
    saveState.classList.toggle('dirty', !saved);
    saveState.textContent = saved ? tr('✓ Salvo {time}', { time: new Date().toLocaleTimeString(getLocale(), { hour: '2-digit', minute: '2-digit' }) }) : tr('● Alterações não salvas…');
  }
  const doSave = () => {
    if (!store.project) return;
    try { saveProject(store.project); setSaved(true); bus.emit('saved'); } catch (err) { toast(err.message, 'error', { timeout: 8000 }); }
  };
  const autosave = debounce(doSave, 800);
  function flushSave() { if (store.project) autosave.flush(); }
  bus.on('project:changed', () => { setSaved(false); autosave(); });
  window.addEventListener('beforeunload', () => flushSave());
  document.addEventListener('visibilitychange', () => { if (document.hidden) flushSave(); });

  // ---- atalhos (heurística 7: aceleradores para usuários experientes)
  document.addEventListener('keydown', (e) => {
    const mod = e.ctrlKey || e.metaKey;
    const inField = /^(INPUT|TEXTAREA|SELECT)$/.test(document.activeElement?.tagName);
    if (document.querySelector('.modal-backdrop') && e.key !== 'F1') return;
    if (mod && e.key.toLowerCase() === 's') { e.preventDefault(); flushSave(); toast('Projeto salvo.', 'success', { timeout: 1500 }); }
    else if (mod && !e.shiftKey && e.key.toLowerCase() === 'z' && !inField) { e.preventDefault(); store.undo(); }
    else if (mod && (e.key.toLowerCase() === 'y' || (e.shiftKey && e.key.toLowerCase() === 'z')) && !inField) { e.preventDefault(); store.redo(); }
    else if (mod && e.key === 'Enter') { e.preventDefault(); selectTab('simulation'); simulation.run(); }
    else if (e.altKey && /^[1-4]$/.test(e.key)) { e.preventDefault(); selectTab(['design', 'propulsion', 'simulation', 'projects'][Number(e.key) - 1]); }
    else if (e.key === 'F1') { e.preventDefault(); openHelp(); }
  });

  return { selectTab, openProject, getAnalysis, initialTab: localStorage.getItem('evxf:tab') ?? 'design' };
}
