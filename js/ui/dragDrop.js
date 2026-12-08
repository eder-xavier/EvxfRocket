/**
 * Arrastar e soltar baseado em Pointer Events (mouse, caneta e toque).
 *
 * - Mouse/caneta: o arrasto começa após 5 px de movimento (clique simples continua sendo clique).
 * - Toque: pressione e segure ~300 ms (assim a lista continua rolando normalmente).
 * - Esc cancela. Alvos registrados decidem se aceitam e mostram a pré-visualização.
 *
 * Alvo: { el, resolve(payload, x, y) → plan|null, preview(plan, x, y), clear() , commit(plan) }
 */
const targets = new Set();
let session = null;

export function registerDropTarget(target) {
  targets.add(target);
  return () => targets.delete(target);
}

function targetAt(x, y) {
  const el = document.elementFromPoint(x, y);
  if (!el) return null;
  for (const t of targets) if (t.el.contains(el)) return t;
  return null;
}

/**
 * Torna `el` arrastável.
 * @param {HTMLElement} el
 * @param {{payload:()=>any, ghost:()=>HTMLElement, onClick?:()=>void}} opts
 */
export function makeDraggable(el, { payload, ghost, onClick }) {
  el.addEventListener('pointerdown', (e) => {
    if (e.button !== 0) return;
    const start = { x: e.clientX, y: e.clientY };
    const touch = e.pointerType === 'touch';
    let active = false;
    let timer = null;

    const begin = (x, y) => {
      active = true;
      session = { payload: payload(), ghost: ghost(), target: null, plan: null };
      session.ghost.classList.add('drag-ghost');
      document.body.append(session.ghost);
      document.body.classList.add('is-dragging');

      move(x, y);
    };
    const move = (x, y) => {
      if (!session) return;
      session.ghost.style.transform = `translate(${x + 12}px, ${y + 12}px)`;
      const t = targetAt(x, y);
      if (session.target && session.target !== t) session.target.clear();
      session.target = t;
      session.plan = t ? t.resolve(session.payload, x, y) : null;
      session.ghost.classList.toggle('invalid', !!t && (!session.plan || !!session.plan.error));
      if (t) t.preview(session.plan, x, y);
    };
    const end = (commit) => {
      clearTimeout(timer);
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
      window.removeEventListener('pointercancel', onCancel);
      window.removeEventListener('keydown', onKey, true);
      if (!session) return;
      const { target, plan, ghost: g } = session;
      target?.clear();
      g.remove();
      document.body.classList.remove('is-dragging');
      session = null;
      if (commit && target && plan && !plan.error) target.commit(plan);
      else if (commit && target && plan?.error) target.reject?.(plan);
    };
    const onMove = (ev) => {
      if (active) { ev.preventDefault(); move(ev.clientX, ev.clientY); return; }
      const d = Math.hypot(ev.clientX - start.x, ev.clientY - start.y);
      if (touch) { if (d > 8) end(false); } // rolagem: desiste
      else if (d > 5) begin(ev.clientX, ev.clientY);
    };
    const onUp = (ev) => {
      if (active) end(true);
      else { end(false); if (!touch || ev.timeStamp - e.timeStamp < 300) onClick?.(); }
    };
    const onCancel = () => end(false);
    const onKey = (ev) => { if (ev.key === 'Escape' && active) { ev.stopPropagation(); end(false); } };

    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
    window.addEventListener('pointercancel', onCancel);
    window.addEventListener('keydown', onKey, true);
    if (touch) timer = setTimeout(() => begin(start.x, start.y), 300);
  });
  // impede a rolagem da página enquanto arrasta no toque
  el.addEventListener('touchmove', (ev) => { if (session) ev.preventDefault(); }, { passive: false });
  // teclado: Enter/Espaço = clique (adiciona na posição automática)
  el.addEventListener('keydown', (ev) => { if (ev.key === 'Enter' || ev.key === ' ') { ev.preventDefault(); onClick?.(); } });
}

export const isDragging = () => !!session;
