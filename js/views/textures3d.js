/**
 * Texturas procedurais (canvas, em tons de cinza) por família de material.
 * São multiplicadas pela cor do componente e também usadas como relevo (bumpMap),
 * dando o aspecto real: linhas de camada da impressão 3D, espiral do tubo kraft,
 * veios da madeira, canais do polionda, trama da fibra, metal escovado, grão da argila.
 * Geradas uma vez por família (cache) e clonadas por peça para ajustar a repetição.
 */
const FAMILY = {
  pla: 'print', petg: 'print', abs: 'print', asa: 'print', nylon: 'print', tpu: 'print',
  'kraft-tube': 'kraft', cardstock: 'paper', cardboard: 'paper',
  balsa: 'wood', basswood: 'wood', plywood: 'ply', mdf: 'paper',
  polionda: 'flute', pp: 'plastic', hips: 'plastic', acrylic: 'gloss', pvc: 'plastic', 'pet-bottle': 'gloss',
  xps: 'foam', eps: 'foam', eva: 'foam',
  g10: 'weave', cf: 'weave',
  al6063: 'brushed', steel: 'brushed', brass: 'brushed',
  bentonite: 'clay', plaster: 'clay', epoxy: 'gloss',
};
/** Tamanho real (m) de um ladrilho da textura, por família. */
const TILE = { print: 0.012, kraft: 0.05, paper: 0.03, wood: 0.06, ply: 0.06, flute: 0.025, plastic: 0.04, foam: 0.02, weave: 0.012, brushed: 0.03, clay: 0.015 };
/** Acabamento físico por família (rugosidade/metalicidade). */
export const SURFACE = {
  print: { roughness: 0.62 }, kraft: { roughness: 0.88 }, paper: { roughness: 0.9 }, wood: { roughness: 0.8 }, ply: { roughness: 0.78 },
  flute: { roughness: 0.55 }, plastic: { roughness: 0.45 }, gloss: { roughness: 0.16 }, foam: { roughness: 0.95 },
  weave: { roughness: 0.35 }, brushed: { roughness: 0.3, metal: true }, clay: { roughness: 0.97 },
};

const N = 128;
const cache = new Map();

function noise(ctx, amount, alpha = 1) {
  const img = ctx.getImageData(0, 0, N, N);
  for (let i = 0; i < img.data.length; i += 4) {
    const n = (Math.random() - 0.5) * amount;
    for (let k = 0; k < 3; k++) img.data[i + k] = Math.max(0, Math.min(255, img.data[i + k] + n * alpha));
  }
  ctx.putImageData(img, 0, 0);
}

function draw(family) {
  const cv = document.createElement('canvas');
  cv.width = cv.height = N;
  const g = cv.getContext('2d');
  g.fillStyle = '#f2f2f2';
  g.fillRect(0, 0, N, N);
  const line = (x1, y1, x2, y2, c, w = 1) => { g.strokeStyle = c; g.lineWidth = w; g.beginPath(); g.moveTo(x1, y1); g.lineTo(x2, y2); g.stroke(); };
  switch (family) {
    case 'print': // linhas de camada (0,2–0,3 mm) com leve variação
      for (let y = 0; y < N; y += 4) { line(0, y + 0.5, N, y + 0.5, `rgb(${205 + Math.random() * 15 | 0},${205 + Math.random() * 15 | 0},${210 + Math.random() * 15 | 0})`, 1.4); }
      noise(g, 10);
      break;
    case 'kraft': // fibras + emenda espiral
      g.fillStyle = '#ece6dc'; g.fillRect(0, 0, N, N);
      noise(g, 34);
      for (let k = -1; k <= 1; k++) { line(k * N, N, k * N + N, 0, 'rgba(120,100,70,0.55)', 2); line(k * N + 3, N, k * N + N + 3, 0, 'rgba(255,255,255,0.5)', 1); }
      break;
    case 'paper':
      noise(g, 30);
      for (let i = 0; i < 60; i++) { const x = Math.random() * N, y = Math.random() * N; line(x, y, x + Math.random() * 8 - 4, y + Math.random() * 8 - 4, 'rgba(110,100,90,0.18)'); }
      break;
    case 'wood': case 'ply': // veios ondulados ao longo do comprimento
      g.fillStyle = family === 'ply' ? '#efe6d8' : '#f3ece0'; g.fillRect(0, 0, N, N);
      for (let i = 0; i < 18; i++) {
        const x0 = Math.random() * N, a = 2 + Math.random() * 4, f = 0.02 + Math.random() * 0.04;
        g.strokeStyle = `rgba(120,90,55,${0.12 + Math.random() * 0.22})`; g.lineWidth = 0.6 + Math.random() * 1.6;
        g.beginPath();
        for (let y = 0; y <= N; y += 4) g.lineTo(x0 + Math.sin(y * f + i) * a, y);
        g.stroke();
      }
      noise(g, 12);
      break;
    case 'flute': // polionda: canais paralelos
      for (let x = 0; x < N; x += 16) { line(x + 1, 0, x + 1, N, 'rgba(0,0,0,0.16)', 2); line(x + 4, 0, x + 4, N, 'rgba(255,255,255,0.55)', 2); }
      noise(g, 6);
      break;
    case 'plastic': noise(g, 8); break;
    case 'gloss': noise(g, 3); break;
    case 'foam': // células da espuma
      for (let i = 0; i < 260; i++) { g.fillStyle = `rgba(0,0,0,${Math.random() * 0.08})`; g.beginPath(); g.arc(Math.random() * N, Math.random() * N, 1 + Math.random() * 4, 0, Math.PI * 2); g.fill(); }
      noise(g, 14);
      break;
    case 'weave': // tecido 2×2
      for (let y = 0; y < N; y += 16) for (let x = 0; x < N; x += 16) {
        const odd = ((x + y) / 16) % 2;
        const grd = odd ? g.createLinearGradient(x, y, x + 16, y) : g.createLinearGradient(x, y, x, y + 16);
        grd.addColorStop(0, '#9a9a9a'); grd.addColorStop(0.5, '#f4f4f4'); grd.addColorStop(1, '#9a9a9a');
        g.fillStyle = grd; g.fillRect(x, y, 16, 16);
      }
      break;
    case 'brushed': // metal escovado
      for (let y = 0; y < N; y++) line(0, y + 0.5, N, y + 0.5, `rgba(${Math.random() > 0.5 ? '255,255,255' : '0,0,0'},${Math.random() * 0.12})`);
      break;
    case 'clay': noise(g, 60); break;
    default: break;
  }
  return cv;
}

/**
 * Textura para o material: { map, family, surface } ou null.
 * size = [largura, altura] reais (m) cobertas pelas coordenadas UV 0–1 da malha.
 * uvMeters = true quando a geometria usa UV em metros (ExtrudeGeometry).
 */
export function textureFor(T, materialId, { size = [0.1, 0.1], uvMeters = false } = {}) {
  const family = FAMILY[materialId];
  if (!family || typeof document === 'undefined') return null;
  let base = cache.get(family);
  if (!base) {
    base = new T.CanvasTexture(draw(family));
    base.wrapS = base.wrapT = T.RepeatWrapping;
    base.colorSpace = T.SRGBColorSpace;
    base.anisotropy = 4;
    cache.set(family, base);
  }
  const tile = TILE[family] ?? 0.03;
  const map = base.clone();
  map.needsUpdate = true;
  if (uvMeters) map.repeat.set(1 / tile, 1 / tile);
  else map.repeat.set(Math.max(1, Math.round(size[0] / tile)), Math.max(1, size[1] / tile));
  return { map, family, surface: SURFACE[family] ?? {} };
}
