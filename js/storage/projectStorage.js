import { normalizeProject } from '../model/migrate.js';

/**
 * Persistência local (localStorage). Cada navegador/perfil tem seus próprios projetos.
 * Chaves: evxf:index (lista resumida), evxf:project:<id>, evxf:last (último aberto), evxf:motors (motores .eng).
 */
const INDEX = 'evxf:index';
const KEY = (id) => `evxf:project:${id}`;

const read = (k, fallback) => {
  try { const v = localStorage.getItem(k); return v ? JSON.parse(v) : fallback; } catch { return fallback; }
};
const write = (k, v) => {
  try { localStorage.setItem(k, JSON.stringify(v)); return true; } catch (err) {
    console.error('localStorage', err);
    throw new Error('Não foi possível salvar no navegador (armazenamento cheio ou bloqueado). Exporte o projeto como arquivo.');
  }
};

export const listProjects = () => read(INDEX, []).sort((a, b) => (b.updatedAt ?? '').localeCompare(a.updatedAt ?? ''));

export function saveProject(project) {
  write(KEY(project.id), project);
  const idx = read(INDEX, []).filter((p) => p.id !== project.id);
  idx.push({ id: project.id, name: project.name, updatedAt: project.updatedAt, motor: project.propulsion?.type, description: project.description ?? '' });
  write(INDEX, idx);
  localStorage.setItem('evxf:last', project.id);
}

export function loadProject(id) {
  const raw = read(KEY(id), null);
  return raw ? normalizeProject(raw) : null;
}

export function deleteProject(id) {
  localStorage.removeItem(KEY(id));
  write(INDEX, read(INDEX, []).filter((p) => p.id !== id));
  if (localStorage.getItem('evxf:last') === id) localStorage.removeItem('evxf:last');
}

export const lastProjectId = () => localStorage.getItem('evxf:last');

export const loadCustomMotors = () => read('evxf:motors', []);
export const saveCustomMotors = (list) => write('evxf:motors', list);

/** Uso aproximado do armazenamento (bytes). */
export function storageUsage() {
  let n = 0;
  for (let i = 0; i < localStorage.length; i++) {
    const k = localStorage.key(i);
    if (k?.startsWith('evxf:')) n += (localStorage.getItem(k)?.length ?? 0) * 2;
  }
  return n;
}
