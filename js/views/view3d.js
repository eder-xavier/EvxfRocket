import { finOutline } from '../model/geometry.js';
import { innerRadiusOf } from '../model/rocketModel.js';
import { t } from '../i18n/i18n.js';
import { h, clear } from '../ui/dom.js';
import { buildMass, buildRotor, buildMotor, buildMotorAft, buildRetention, buildFastener, buildMount, buildFinRoot, buildParachute, variantOf, wire, WIRED, BRAINS, COL } from './parts3d.js';
import { createPartInfo, MOTOR_ID } from '../ui/partInfoCard.js';
import { textureFor } from './textures3d.js';

/**
 * Vista 3D com Three.js (carregado sob demanda pelo importmap).
 * - Foguete de pé (eixo Y), coifa para cima.
 * - Renderização sob demanda: só redesenha quando a câmera ou o modelo mudam (desempenho/bateria).
 * - Modo raio-X: casca transparente revela componentes internos.
 * - Rotor aberto gira em animação.
 */
export class View3D {
  constructor(container, { onSelect }) {
    this.container = container;
    globalThis.__evxfView3d = this; // inspeção/depuração no console
    this.onSelect = onSelect;
    this.ready = false;
    this.pending = null;
    this.badge = Object.assign(document.createElement('div'), { className: 'view-badge', textContent: t('Vista 3D') });
    this.hint = Object.assign(document.createElement('div'), { className: 'view-hint', textContent: t('Arraste para girar · roda para zoom · clique mostra a peça · duplo clique aproxima') });
    container.append(this.badge, this.hint);
    this.info = createPartInfo(container, () => this.lastAn, () => !!this.lastXray);
    this.loadingEl = Object.assign(document.createElement('div'), { className: 'view-fallback', textContent: '' });
    container.append(this.loadingEl);
    this.start();
  }

  start() {
    this.loadingEl.textContent = t('Carregando motor 3D…');
    this.init().catch((err) => {
      console.error(err);
      const webgl = /webgl|context/i.test(String(err?.message));
      clear(this.loadingEl);
      this.loadingEl.append(
        h('strong', {}, webgl ? t('O navegador não conseguiu criar um contexto WebGL.') : t('Não foi possível carregar o motor 3D (Three.js).')),
        h('span', {}, webgl ? t('Ative a aceleração de hardware do navegador ou tente outro navegador.') : t('Abra o app por um servidor (GitHub Pages ou npm run serve), não pelo arquivo local.')),
        h('code', {}, String(err?.message ?? err).slice(0, 160)),
        h('button', { class: 'btn btn-sm btn-primary', onclick: () => this.start() }, t('Tentar novamente')),
        h('span', { class: 'muted' }, t('A vista 2D e as simulações continuam funcionando.')));
    });
  }

  async init() {
    const THREE = await import('three');
    const { OrbitControls } = await import('three/addons/controls/OrbitControls.js');
    this.THREE = THREE;
    const w = this.container.clientWidth || 400, hgt = this.container.clientHeight || 300;
    const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'low-power' });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.setSize(w, hgt);
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.container.prepend(renderer.domElement);
    renderer.domElement.setAttribute('tabindex', '0');
    renderer.domElement.setAttribute('aria-label', t('Modelo 3D interativo do foguete'));
    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(35, w / hgt, 0.001, 100);
    scene.add(new THREE.HemisphereLight(0xdfe8ff, 0x1a2744, 1.1));
    const key = new THREE.DirectionalLight(0xffffff, 1.6);
    key.position.set(2, 3, 2);
    scene.add(key);
    const rim = new THREE.DirectionalLight(0xc3cad8, 0.8);
    rim.position.set(-2, 1, -2);
    scene.add(rim);
    const grid = new THREE.GridHelper(2, 20, 0x2a4c9c, 0x102663);
    grid.material.transparent = true;
    grid.material.opacity = 0.35;
    scene.add(grid);
    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = true;
    controls.addEventListener('change', () => this.requestRender());
    this.renderer = renderer; this.scene = scene; this.camera = camera; this.controls = controls; this.grid = grid;
    this.group = new THREE.Group();
    scene.add(this.group);
    this.raycaster = new THREE.Raycaster();
    this.loadingEl.remove();
    this.ready = true;

    new ResizeObserver(() => this.resize()).observe(this.container);
    let down = null;
    renderer.domElement.addEventListener('pointerdown', (e) => { down = [e.clientX, e.clientY]; this.info.hide(); });
    renderer.domElement.addEventListener('pointerup', (e) => {
      if (!down || Math.hypot(e.clientX - down[0], e.clientY - down[1]) > 4) return;
      down = null;
      const hit = this.pick(e.clientX, e.clientY);
      if (!hit) { this.info.unpin(); return; }
      // com raio-X, o clique abre a ficha da peça/material (inclusive subpeças internas)
      if (this.lastXray) this.info.pin(hit);
      if (hit.id !== MOTOR_ID) this.onSelect(hit.id);
    });
    // passar o mouse: dica com nome, subpeça e material
    let hoverRaf = 0, lastMove = null;
    renderer.domElement.addEventListener('pointermove', (e) => {
      if (e.buttons || e.pointerType === 'touch') { this.info.hide(); return; }
      lastMove = e;
      if (hoverRaf) return;
      hoverRaf = requestAnimationFrame(() => {
        hoverRaf = 0;
        const hit = this.pick(lastMove.clientX, lastMove.clientY);
        renderer.domElement.style.cursor = hit ? 'pointer' : '';
        this.info.hover(hit, lastMove.clientX, lastMove.clientY);
      });
    });
    renderer.domElement.addEventListener('pointerleave', () => { this.info.hide(); renderer.domElement.style.cursor = ''; });
    // duplo clique: aproxima a câmera da peça (ver dobradiças, fio de queima, placas…)
    renderer.domElement.addEventListener('dblclick', (e) => {
      const hit = this.pick(e.clientX, e.clientY);
      if (hit) this.focusOn(hit.id);
    });
    if (this.pending) { this.render(this.pending); this.fit(); }
  }

  /**
   * Peça sob o cursor: { id, part }. Com raio-X, as cascas externas transparentes
   * são ignoradas quando há algo dentro delas (eletrônica, motor, rotor…).
   */
  pick(clientX, clientY) {
    if (!this.ready) return null;
    const THREE = this.THREE;
    const r = this.renderer.domElement.getBoundingClientRect();
    const ndc = new THREE.Vector2(((clientX - r.left) / r.width) * 2 - 1, -((clientY - r.top) / r.height) * 2 + 1);
    this.raycaster.setFromCamera(ndc, this.camera);
    const hits = this.raycaster.intersectObjects(this.group.children, true).filter((i) => i.object.userData.id && i.object.visible);
    const hit = (this.lastXray && hits.find((i) => !i.object.userData.shell)) || hits[0];
    return hit ? { id: hit.object.userData.id, part: hit.object.userData.part ?? null } : null;
  }

  /** Posição axial (m, da ponta) sob um ponto da tela: peça atingida ou plano vertical do eixo. */
  axialAt(clientX, clientY) {
    if (!this.ready || !this.lastLength) return null;
    const THREE = this.THREE;
    const r = this.renderer.domElement.getBoundingClientRect();
    const ndc = new THREE.Vector2(((clientX - r.left) / r.width) * 2 - 1, -((clientY - r.top) / r.height) * 2 + 1);
    this.raycaster.setFromCamera(ndc, this.camera);
    const hit = this.raycaster.intersectObjects(this.group.children, true).find((i) => i.object.visible);
    let yv = hit?.point.y;
    if (yv == null) {
      const n = this.camera.getWorldDirection(new THREE.Vector3()).setY(0);
      if (n.lengthSq() < 1e-8) return null;
      const plane = new THREE.Plane().setFromNormalAndCoplanarPoint(n.normalize(), new THREE.Vector3(0, 0, 0));
      const p = this.raycaster.ray.intersectPlane(plane, new THREE.Vector3());
      if (!p) return null;
      yv = p.y;
    }
    return this.lastLength - yv;
  }

  resize() {
    if (!this.ready) return;
    const w = this.container.clientWidth, h = this.container.clientHeight;
    if (!w || !h) return;
    this.renderer.setSize(w, h);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.requestRender();
  }

  requestRender() {
    if (this._raf || !this.ready) return;
    this._raf = requestAnimationFrame(() => {
      this._raf = null;
      const moving = this.controls.update();
      this.renderer.render(this.scene, this.camera);
      if (moving || this.spinning) this.requestRender();
    });
  }

  fit() {
    if (!this.ready || !this.lastLength) return;
    const L = this.lastLength;
    // distância para caber o foguete inteiro (vertical) com margem, considerando a proporção da vista
    const half = Math.tan((this.camera.fov * Math.PI) / 360);
    const dist = Math.max((L * 0.62) / half, (L * 0.62) / (half * this.camera.aspect));
    const dir = new this.THREE.Vector3(1.25, 0.55, 1.6).normalize();
    this.camera.position.set(dir.x * dist, L / 2 + dir.y * dist, dir.z * dist);
    this.controls.target.set(0, L / 2, 0);
    this.camera.near = L / 200; this.camera.far = L * 50;
    this.camera.updateProjectionMatrix();
    this.controls.update();
    this.requestRender();
  }

  /** Enquadra uma peça (todas as malhas com o id) mantendo a direção atual da câmera. */
  focusOn(id) {
    if (!this.ready) return false;
    const THREE = this.THREE;
    const bb = new THREE.Box3();
    this.group.traverse((o) => { if (o.isMesh && o.userData.id === id) bb.expandByObject(o); });
    if (bb.isEmpty()) return false;
    const center = bb.getCenter(new THREE.Vector3());
    const size = Math.max(bb.getSize(new THREE.Vector3()).length(), 0.01);
    const half = Math.tan((this.camera.fov * Math.PI) / 360);
    const dist = (size * 0.75) / half;
    const dir = this.camera.position.clone().sub(this.controls.target).normalize();
    this.controls.target.copy(center);
    this.camera.position.copy(center).addScaledVector(dir, dist);
    this.camera.near = Math.max(dist / 500, 1e-4);
    this.camera.updateProjectionMatrix();
    this.controls.update();
    this.requestRender();
    return true;
  }

  /** Representação 3D por categoria: placa (eletrônica), cilindro (bateria/lastro), caixa (carga). */
  addMass(c, p, r, y, mat, tag) {
    const THREE = this.THREE;
    const g = new THREE.Group();
    const cy = y(p.x + p.length / 2);
    const L = p.length;
    switch (c.category) {
      case 'electronics': {
        const board = tag(new THREE.Mesh(new THREE.BoxGeometry(r * 1.7, L, Math.max(r * 0.12, 0.0012)), mat(c.color, c.id)), c.id);
        const chip = tag(new THREE.Mesh(new THREE.BoxGeometry(r * 0.7, L * 0.3, r * 0.25), mat(0x171b26, c.id)), c.id);
        chip.position.set(0, L * 0.1, r * 0.18);
        const pins = tag(new THREE.Mesh(new THREE.BoxGeometry(r * 1.5, L * 0.08, r * 0.2), mat(0xc3cad8, c.id)), c.id);
        pins.position.set(0, -L * 0.42, r * 0.12);
        g.add(board, chip, pins);
        break;
      }
      case 'battery': {
        const cell = tag(new THREE.Mesh(new THREE.BoxGeometry(r * 1.5, L, r * 0.7), mat(c.color, c.id)), c.id);
        const lead = tag(new THREE.Mesh(new THREE.BoxGeometry(r * 0.5, L * 0.12, r * 0.3), mat(0xc3cad8, c.id)), c.id);
        lead.position.y = L * 0.56;
        g.add(cell, lead);
        break;
      }
      case 'ballast':
        g.add(tag(new THREE.Mesh(new THREE.CylinderGeometry(r, r * 0.9, L, 24), mat(c.color, c.id)), c.id));
        break;
      case 'mechanism':
        g.add(tag(new THREE.Mesh(new THREE.TorusGeometry(r * 0.7, Math.max(r * 0.12, 0.0008), 8, 24), mat(c.color, c.id)), c.id));
        g.children[0].rotation.x = Math.PI / 2;
        break;
      default:
        g.add(tag(new THREE.Mesh(new THREE.BoxGeometry(r * 1.4, L, r * 1.4), mat(c.color, c.id)), c.id));
    }
    g.position.y = cy;
    this.group.add(g);
  }

  render(state) {
    if (!this.ready) { this.pending = state; return; }
    const { analysis: an, selectedId, xray = true, deployed = false } = state;
    const THREE = this.THREE;
    this.lastAn = an; this.lastXray = xray;
    // limpa geometria anterior (evita vazamento de memória na GPU)
    this.group.traverse((o) => { o.geometry?.dispose(); if (o.material) [].concat(o.material).forEach((m) => { m.map?.dispose(); m.dispose(); }); });
    this.group.clear();
    if (!an || !an.layout.external.length) { this.requestRender(); return; }
    const L = an.layout.totalLength;
    const firstRender = !this.lastLength || Math.abs(this.lastLength - L) / L > 0.35;
    this.lastLength = L;
    this.grid.scale.setScalar(Math.max(L, 0.2) * 1.5);
    const y = (x) => L - x; // x (da ponta) → altura
    const mat = (color, id, opts = {}) => {
      const selected = id && id === selectedId;
      const tex = opts.tex, surf = tex?.surface ?? {};
      const metal = opts.metal || surf.metal;
      return new THREE.MeshStandardMaterial({
        color, roughness: opts.roughness ?? surf.roughness ?? (metal ? 0.32 : 0.55), metalness: metal ? 0.75 : 0.08, side: THREE.DoubleSide,
        flatShading: !!opts.flat,
        map: tex?.map ?? null, bumpMap: tex?.map ?? null, bumpScale: tex ? 1.2 : 1,
        transparent: !!opts.transparent, opacity: opts.opacity ?? 1, depthWrite: !opts.transparent,
        emissive: selected ? 0x8796bf : 0x000000, emissiveIntensity: selected ? 0.45 : 0,
      });
    };
    /** Textura real do material (linhas de impressão, kraft, madeira, polionda…). */
    const tx = (matId, size, uvMeters = false) => textureFor(THREE, matId, { size, uvMeters });
    const tag = (mesh, id) => { mesh.userData.id = id; return mesh; };
    const mkFor = (id) => (geo, color, opts) => tag(new THREE.Mesh(geo, mat(color, id, opts)), id);
    const shell = { transparent: xray, opacity: xray ? 0.28 : 1 };

    // ---- externos (torneados)
    for (const e of an.layout.external) {
      const c = e.comp;
      const n = c.type === 'body' ? 2 : 48;
      const pts = [];
      for (let i = 0; i <= n; i++) {
        const xl = (e.length * i) / n;
        pts.push(new THREE.Vector2(Math.max(e.rFn(xl), 1e-5), y(e.x + xl)));
      }
      const geo = new THREE.LatheGeometry(pts, 48);
      const rMid = e.rFn(e.length / 2);
      const m = tag(new THREE.Mesh(geo, mat(c.color, c.id, { ...shell, tex: tx(c.material, [2 * Math.PI * Math.max(rMid, 0.005), e.length]) })), c.id);
      m.userData.shell = true;
      this.group.add(m);
    }

    const masses = [];
    for (const p of an.layout.parts) {
      const c = p.comp;
      if (!p.parent) continue;
      const R = p.parentExt.rFn(Math.min(p.parentExt.length, Math.max(0, p.x - p.parentExt.x)));
      const inner = innerRadiusOf(p.parentExt, Math.max(0, p.x - p.parentExt.x));
      switch (c.type) {
        case 'fins': {
          const outline = finOutline(c);
          const shape = new THREE.Shape(outline.map(([fx, fy]) => new THREE.Vector2(fy, -fx)));
          const geo = new THREE.ExtrudeGeometry(shape, { depth: c.thickness, bevelEnabled: false });
          geo.translate(0, 0, -c.thickness / 2);
          for (let i = 0; i < c.count; i++) {
            const m = tag(new THREE.Mesh(geo, mat(c.color, c.id, { tex: tx(c.material, null, true) })), c.id);
            const a = ((c.rotation ?? 0) + (i * 360) / c.count) * Math.PI / 180;
            const holder = new THREE.Group();
            m.position.set(R, y(p.x), 0);
            holder.add(m);
            // filetes de epóxi e aba (TTW / fenda do fin can)
            if (c.filletRadius > 0 || c.attachment === 'ttw' || c.attachment === 'slots') holder.add(buildFinRoot(THREE, c, { R, top: y(p.x) }, mkFor(c.id)));
            holder.rotation.y = a;
            this.group.add(holder);
          }
          break;
        }
        case 'launchLug': {
          const geo = new THREE.CylinderGeometry(c.diameter / 2, c.diameter / 2, c.length, 16, 1, true);
          const m = tag(new THREE.Mesh(geo, mat(c.color, c.id)), c.id);
          const a = ((c.rotation ?? 0) + 180 / 3) * Math.PI / 180;
          m.position.set((R + c.diameter / 2) * Math.cos(a), y(p.x + p.length / 2), (R + c.diameter / 2) * Math.sin(a));
          this.group.add(m);
          break;
        }
        case 'rotor': {
          const burn = an.layout.parts.find((q) => q.comp.type === 'mass' && variantOf(q.comp) === 'burnWire');
          const rotorGroup = buildRotor(THREE, c, { R, inner, hingeY: y(p.x), deployed, burnY: burn ? y(burn.x + burn.length / 2) : undefined }, mkFor(c.id));
          this.group.add(rotorGroup);
          if (deployed) this.rotorGroup = rotorGroup;
          if (xray) {
            const hub = tag(new THREE.Mesh(new THREE.CylinderGeometry(inner, inner, c.hubLength, 24, 1, true), mat(c.color, c.id, { transparent: true, opacity: 0.25 })), c.id);
            hub.position.y = y(p.x + p.length / 2);
            hub.userData.shell = true;
            this.group.add(hub);
          }
          break;
        }
        case 'fastener': {
          // parafusos, rebites, fitas e juntas aparecem por fora; o resto só com raio-X
          if (!xray && !['screw', 'rivet', 'tapeBand', 'epoxyJoint'].includes(c.kind)) break;
          this.group.add(buildFastener(THREE, c, { R, inner, y: y(p.x + p.length / 2), len: p.length }, mkFor(c.id)));
          break;
        }
        case 'parachute': {
          if (!xray && !deployed) break;
          const ch = buildParachute(THREE, c, { packedLen: p.length, r: inner * 0.8, deployed, topY: y(0) }, mkFor(c.id));
          if (!deployed) ch.position.y = y(p.x + p.length / 2);
          this.group.add(ch);
          break;
        }
        default:
          if (!xray) break;
          if (c.type === 'innerTube') {
            const m = tag(new THREE.Mesh(new THREE.CylinderGeometry(c.diameter / 2, c.diameter / 2, c.length, 32, 1, true), mat(c.color, c.id, { transparent: true, opacity: c.isMotorMount ? 0.3 : 0.45, tex: tx(c.material, [Math.PI * c.diameter, c.length]) })), c.id);
            m.position.y = y(p.x + p.length / 2);
            m.userData.shell = true; // translúcido: o clique prefere o que está dentro (motor)
            this.group.add(m);
          } else if (c.type === 'ring') {
            const ro = c.outerDiameter > 0 ? c.outerDiameter / 2 : inner;
            const shape = new THREE.Shape().absarc(0, 0, ro, 0, Math.PI * 2);
            if (c.innerDiameter > 0) shape.holes.push(new THREE.Path().absarc(0, 0, c.innerDiameter / 2, 0, Math.PI * 2, true));
            const geo = new THREE.ExtrudeGeometry(shape, { depth: c.thickness, bevelEnabled: false, curveSegments: 32 });
            geo.rotateX(Math.PI / 2);
            const m = tag(new THREE.Mesh(geo, mat(c.color, c.id, { tex: tx(c.material, null, true) })), c.id);
            m.position.y = y(p.x);
            this.group.add(m);
          } else if (c.type === 'mass') {
            const r = Math.min(c.diameter / 2, inner);
            const det = buildMass(THREE, c, p.length, r, mkFor(c.id), { fired: deployed });
            if (det) { det.position.y = y(p.x + p.length / 2); this.group.add(det); masses.push({ p, v: variantOf(c), inner }); }
            else this.addMass(c, p, r, y, mat, tag);
            if (c.mount && c.mount !== 'none') {
              const mount = buildMount(THREE, c.mount, p.length, r, inner, mkFor(c.id));
              mount.position.y = y(p.x + p.length / 2);
              this.group.add(mount);
            }
          } else if (c.type === 'streamer') {
            const r = inner * 0.8;
            const geo = new THREE.CylinderGeometry(r, r, p.length, 20);
            const m = tag(new THREE.Mesh(geo, mat(c.color, c.id)), c.id);
            m.position.y = y(p.x + p.length / 2);
            this.group.add(m);
          }
      }
    }
    // ---- motor: em corte com raio-X; por fora, a carcaça, o bocal e os fios do ignitor que saem da cauda
    if (an.motorItem) {
      const mi = an.motorItem, top = y(mi.x), base = top - mi.length;
      this.group.add((xray ? buildMotor : buildMotorAft)(THREE, an.motor, mi, top, mkFor(MOTOR_ID)));
      const mount = an.layout.parts.find((q) => q.comp.type === 'innerTube' && q.comp.isMotorMount);
      if (mount) {
        const kind = mount.comp.motorRetention ?? 'friction';
        const tubeEnd = y(mount.x + mount.length);
        // sem raio-X só o que fica exposto na cauda
        if (xray || tubeEnd <= y(L) + 0.003) {
          const cfg = an.motor?.config;
          const exitR = an.motor?.kind === 'sugar' && cfg ? cfg.nozzle.exitDiameter / 2 : mi.diameter * 0.2;
          if (kind !== 'friction' || xray) this.group.add(buildRetention(THREE, kind, { tubeR: mount.comp.diameter / 2, tubeEnd, base, top, motorR: mi.diameter / 2, exitR }, mkFor(mount.comp.id)));
        }
      }
    }
    // ---- fiação: atuadores, sensores e baterias até o computador de voo
    if (xray) {
      const brain = masses.find((m) => BRAINS.has(m.v));
      if (brain) {
        const by = y(brain.p.x + brain.p.length / 2);
        for (const m of masses) {
          if (m === brain || !WIRED.has(m.v)) continue;
          const my = y(m.p.x + m.p.length / 2);
          const wr = Math.min(m.inner, brain.inner) * 0.82;
          const ang = (masses.indexOf(m) * 0.9) % (Math.PI * 2);
          const cx = Math.cos(ang) * wr, cz = Math.sin(ang) * wr;
          for (const [dz, col] of [[0.0008, COL.red], [-0.0008, COL.wireBlack]]) {
            this.group.add(wire(THREE, (geo, color) => new THREE.Mesh(geo, mat(color, null)),
              [[0.002, my, dz], [cx * 0.7, my + Math.sign(by - my) * 0.004, cz * 0.7 + dz], [cx, (my + by) / 2, cz + dz], [cx * 0.7, by - Math.sign(by - my) * 0.006, cz * 0.7 + dz], [0.002, by - brain.p.length * 0.3 * Math.sign(by - my), dz]], 0.00045, col));
          }
        }
      }
    }
    // ---- CG / CP
    const markR = an.dRef * 0.16;
    const cg = new THREE.Mesh(new THREE.SphereGeometry(markR, 16, 12), new THREE.MeshBasicMaterial({ color: 0x8796bf, depthTest: false, transparent: true }));
    cg.position.y = y(an.liftoff.cg); cg.renderOrder = 10;
    const cp = new THREE.Mesh(new THREE.SphereGeometry(markR, 16, 12), new THREE.MeshBasicMaterial({ color: 0xa3a9b5, depthTest: false, transparent: true }));
    cp.position.y = y(an.cp); cp.renderOrder = 10;
    this.group.add(cg, cp);

    this.spinning = deployed && !!this.rotorGroup;
    if (!deployed) this.rotorGroup = null;
    if (this.spinning) this.animateSpin();
    // ficha aberta: atualiza com os novos valores (ou fecha se a peça sumiu)
    this.info.refresh((h) => xray && (h.id === MOTOR_ID ? !!an.motorItem : an.layout.parts.some((q) => q.comp.id === h.id)));
    if (firstRender) this.fit(); else this.requestRender();
  }

  animateSpin() {
    const step = () => {
      if (!this.spinning || !this.rotorGroup) return;
      this.rotorGroup.rotation.y += 0.05;
      this.renderer.render(this.scene, this.camera);
      if (document.hidden) { setTimeout(step, 500); return; }
      requestAnimationFrame(step);
    };
    if (!this._spinStarted) { this._spinStarted = true; requestAnimationFrame(() => { this._spinStarted = false; step(); }); }
  }
}
