import { bus } from './eventBus.js';
import { deepClone } from './mathUtils.js';

const HISTORY_LIMIT = 100;

/**
 * Store central do projeto aberto.
 * - Mantém o projeto (objeto JSON puro, valores SI)
 * - Desfazer/refazer por snapshots
 * - Emite eventos no bus
 */
export class Store {
  constructor() {
    this.project = null;
    this.selectedId = null;
    this.undoStack = [];
    this.redoStack = [];
    this._coalesceKey = null;
    this._coalesceTimer = null;
  }

  load(project) {
    this.project = project;
    this.undoStack = [];
    this.redoStack = [];
    this.selectedId = project?.rocket?.components?.[0]?.id ?? null;
    bus.emit('project:loaded', project);
    bus.emit('selection:changed', this.selectedId);
    bus.emit('history:changed', this.historyState());
  }

  historyState() {
    return { canUndo: this.undoStack.length > 0, canRedo: this.redoStack.length > 0 };
  }

  /**
   * Aplica uma mutação com registro de histórico.
   * @param {(p:any)=>void} mutator função que altera o projeto in-place
   * @param {string} reason
   * @param {string} [coalesceKey] mutações seguidas com a mesma chave (ex.: digitação num campo) viram um único passo de desfazer
   */
  mutate(mutator, reason = 'edit', coalesceKey = null) {
    if (!this.project) return;
    const sameBurst = coalesceKey && coalesceKey === this._coalesceKey;
    if (!sameBurst) {
      this.undoStack.push(JSON.stringify(this.project));
      if (this.undoStack.length > HISTORY_LIMIT) this.undoStack.shift();
      this.redoStack = [];
    }
    this._coalesceKey = coalesceKey;
    clearTimeout(this._coalesceTimer);
    this._coalesceTimer = setTimeout(() => { this._coalesceKey = null; }, 800);

    mutator(this.project);
    this.project.updatedAt = new Date().toISOString();
    bus.emit('project:changed', { reason });
    bus.emit('history:changed', this.historyState());
  }

  undo() {
    if (!this.undoStack.length) return;
    this.redoStack.push(JSON.stringify(this.project));
    this.project = JSON.parse(this.undoStack.pop());
    this._coalesceKey = null;
    this._fixSelection();
    bus.emit('project:changed', { reason: 'undo' });
    bus.emit('history:changed', this.historyState());
  }

  redo() {
    if (!this.redoStack.length) return;
    this.undoStack.push(JSON.stringify(this.project));
    this.project = JSON.parse(this.redoStack.pop());
    this._coalesceKey = null;
    this._fixSelection();
    bus.emit('project:changed', { reason: 'redo' });
    bus.emit('history:changed', this.historyState());
  }

  _fixSelection() {
    if (this.selectedId && this.selectedId !== '__rocket__' && !this.findComponent(this.selectedId)) this.select(this.project.rocket.components[0]?.id ?? null);
  }

  select(id) {
    this.selectedId = id;
    bus.emit('selection:changed', id);
  }

  /** Procura componente por id em toda a árvore. Retorna {comp, parent, list, index}. */
  findComponent(id, project = this.project) {
    const walk = (list, parent) => {
      for (let i = 0; i < list.length; i++) {
        const c = list[i];
        if (c.id === id) return { comp: c, parent, list, index: i };
        if (c.children) {
          const r = walk(c.children, c);
          if (r) return r;
        }
      }
      return null;
    };
    return project ? walk(project.rocket.components, null) : null;
  }

  updateComponent(id, patch, coalesceKey) {
    this.mutate(() => {
      const found = this.findComponent(id);
      if (found) Object.assign(found.comp, patch);
    }, 'component', coalesceKey ?? `${id}:${Object.keys(patch).join(',')}`);
  }

  addComponent(comp, parentId = null, index = null) {
    this.mutate((p) => {
      const list = parentId ? this.findComponent(parentId)?.comp.children : p.rocket.components;
      if (!list) return;
      if (index == null || index > list.length) list.push(comp); else list.splice(index, 0, comp);
    }, 'add');
    this.select(comp.id);
  }

  removeComponent(id) {
    const found = this.findComponent(id);
    if (!found) return;
    this.mutate(() => { found.list.splice(found.index, 1); }, 'remove');
    const next = found.list[found.index] ?? found.list[found.index - 1] ?? found.parent;
    this.select(next?.id ?? this.project.rocket.components[0]?.id ?? null);
  }

  moveComponent(id, delta) {
    const found = this.findComponent(id);
    if (!found) return;
    const j = found.index + delta;
    if (j < 0 || j >= found.list.length) return;
    this.mutate(() => {
      const [c] = found.list.splice(found.index, 1);
      found.list.splice(j, 0, c);
    }, 'move');
  }

  duplicateComponent(id, makeCopy) {
    const found = this.findComponent(id);
    if (!found) return;
    const copy = makeCopy(deepClone(found.comp));
    this.mutate(() => { found.list.splice(found.index + 1, 0, copy); }, 'duplicate');
    this.select(copy.id);
  }

  /** Atualiza um caminho no projeto (ex.: 'simulation.windSpeed'). */
  setPath(path, value, coalesceKey) {
    this.mutate((p) => {
      const keys = path.split('.');
      let o = p;
      for (let i = 0; i < keys.length - 1; i++) o = o[keys[i]] ??= {};
      o[keys[keys.length - 1]] = value;
    }, 'path', coalesceKey ?? path);
  }

  getPath(path) {
    return path.split('.').reduce((o, k) => (o == null ? o : o[k]), this.project);
  }
}

export const store = new Store();
