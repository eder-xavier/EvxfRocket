/**
 * Evxf Rocket IDE — ponto de entrada.
 * Ordem: motores do usuário → UI → projeto (último aberto, ou o exemplo Evxf-01 na primeira visita).
 */
import { store } from './core/store.js';
import { setCustomMotors } from './data/motorRegistry.js';
import { loadCustomMotors, lastProjectId, loadProject, listProjects, saveProject } from './storage/projectStorage.js';
import { initApp } from './ui/app.js';
import { EXAMPLES } from './examples/index.js';
import { toast } from './ui/toast.js';
import { installDomTranslator } from './i18n/domTranslate.js';
import { t } from './i18n/i18n.js';

function boot() {
  installDomTranslator();
  setCustomMotors(loadCustomMotors());
  const app = initApp();

  let project = null;
  try {
    const id = lastProjectId() ?? listProjects()[0]?.id;
    project = id ? loadProject(id) : null;
  } catch (err) {
    console.error(err);
    toast(t('Não foi possível abrir o último projeto: {message}', { message: err.message }), 'error');
  }
  const firstVisit = !project;
  if (!project) {
    project = EXAMPLES[0].create();
    saveProject(project);
  }
  store.load(project);
  app.selectTab(app.initialTab);
  if (firstVisit) toast('Bem-vindo! Abrimos o projeto de exemplo Evxf-01. Pressione F1 para ajuda.', 'info', { timeout: 7000 });
}

boot();
