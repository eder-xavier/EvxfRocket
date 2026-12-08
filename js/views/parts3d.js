/**
 * Peças 3D detalhadas — representação próxima da peça real.
 *
 * Cada construtor recebe `T` (o módulo three) e `mk(geometria, cor, opções)`, que cria a
 * malha já com material, seleção e id do componente. As peças são montadas com o eixo do
 * foguete em Y (para cima = coifa) e centradas na origem; quem chama posiciona o grupo.
 * Dimensões em metros (SI), como no resto do modelo.
 */

export const COL = {
  metal: 0xb8bec9, steel: 0x8d94a1, brass: 0xb59a5a, gold: 0xc9a66b, black: 0x15181f, dark: 0x262a33,
  nylon: 0xf3f5f8, nichrome: 0x6f6a64, rubber: 0xb5895a, kraft: 0xa08b6a, prop: 0xe6dcc6,
  clay: 0x8f8a80, red: 0x8e2f3f, wireBlack: 0x1a1d24, white: 0xe9ecf2, ceramic: 0xd8d2c4, glass: 0x2a3550,
};

/** Modelos de peça (campo `variant` dos componentes de massa). */
export const MASS_VARIANTS = [
  { id: '', label: 'Genérico (pela categoria)' },
  { id: 'flightComputer', label: 'Computador de voo (Arduino Nano + BMP280 + MOSFET)' },
  { id: 'arduinoNano', label: 'Arduino Nano' },
  { id: 'bmp280', label: 'Sensor barométrico BMP280' },
  { id: 'altimeter', label: 'Altímetro comercial' },
  { id: 'esp32', label: 'ESP32' },
  { id: 'imu', label: 'IMU MPU6050' },
  { id: 'gps', label: 'Módulo GPS' },
  { id: 'sdLogger', label: 'Gravador microSD' },
  { id: 'lora', label: 'Rádio LoRa 433 MHz' },
  { id: 'mosfet', label: 'Módulo MOSFET (acionador)' },
  { id: 'lipo', label: 'Bateria LiPo 1S' },
  { id: 'bat9v', label: 'Bateria 9 V' },
  { id: 'cell18650', label: 'Célula 18650' },
  { id: 'coinCell', label: 'Pilha CR2032 + suporte' },
  { id: 'switch', label: 'Chave deslizante' },
  { id: 'screwSwitch', label: 'Chave de parafuso' },
  { id: 'burnWire', label: 'Fio de queima (bloco + nicromo)' },
  { id: 'servo', label: 'Servo SG90' },
  { id: 'buzzer', label: 'Buzzer' },
  { id: 'camera', label: 'Câmera tipo chaveiro' },
  { id: 'shockCord', label: 'Cordão de choque (elástico)' },
  { id: 'kevlar', label: 'Cordão de Kevlar' },
  { id: 'eyebolt', label: 'Olhal com porca' },
  { id: 'quickLink', label: 'Elo rápido' },
  { id: 'swivel', label: 'Destorcedor' },
  { id: 'wadding', label: 'Proteção anti-chama' },
  { id: 'nomex', label: 'Manta Nomex' },
  { id: 'ballast', label: 'Lastro (massinha)' },
  { id: 'washers', label: 'Lastro de arruelas' },
  { id: 'egg', label: 'Ovo' },
  { id: 'payloadBox', label: 'Caixa de carga útil' },
];

/** Infere o modelo pelo nome (projetos antigos não têm o campo `variant`). */
export function variantOf(c) {
  if (c.variant) return c.variant;
  const n = (c.name ?? '').toLowerCase();
  const rules = [
    [/arduino.*(bmp|mosfet)|computador de voo/, 'flightComputer'], [/arduino/, 'arduinoNano'], [/bmp280/, 'bmp280'],
    [/esp32/, 'esp32'], [/mpu|imu/, 'imu'], [/gps/, 'gps'], [/lora|rádio|radio/, 'lora'], [/sd/, 'sdLogger'],
    [/altímetro|altimeter|altimètre/, 'altimeter'], [/lipo/, 'lipo'], [/9 ?v/, 'bat9v'], [/18650/, 'cell18650'],
    [/cr2032/, 'coinCell'], [/queima|burn|nicromo|nichrome/, 'burnWire'], [/servo/, 'servo'], [/buzzer/, 'buzzer'],
    [/câmera|camera|caméra/, 'camera'], [/kevlar/, 'kevlar'], [/cordão|shock|cord/, 'shockCord'], [/olhal|eye ?bolt/, 'eyebolt'],
    [/elo|quick/, 'quickLink'], [/destorcedor|swivel/, 'swivel'], [/nomex/, 'nomex'], [/anti-chama|wadding/, 'wadding'],
    [/arruela|washer/, 'washers'], [/ovo|egg|œuf/, 'egg'], [/chave|switch|interrupteur/, 'switch'], [/lastro|ballast|lest/, 'ballast'],
  ];
  return rules.find(([re]) => re.test(n))?.[1] ?? '';
}

/** Peças que recebem fiação até o computador de voo. */
export const WIRED = new Set(['burnWire', 'servo', 'buzzer', 'switch', 'screwSwitch', 'lipo', 'bat9v', 'cell18650', 'gps', 'lora', 'camera']);
export const BRAINS = new Set(['flightComputer', 'arduinoNano', 'esp32', 'altimeter']);

// ------------------------------------------------------------------ utilidades
/** Marca as malhas de um objeto com a chave da subpeça (para a ficha de informação). */
export function P(obj, key) {
  obj.traverse?.((m) => { if (m.isMesh && !m.userData.part) m.userData.part = key; });
  return obj;
}
function box(T, mk, w, h, d, color, x = 0, y = 0, z = 0, opts) {
  const m = mk(new T.BoxGeometry(w, h, d), color, opts);
  m.position.set(x, y, z);
  return m;
}
function cyl(T, mk, rt, rb, h, color, x = 0, y = 0, z = 0, opts, seg = 20) {
  const m = mk(new T.CylinderGeometry(rt, rb, h, seg), color, opts);
  m.position.set(x, y, z);
  return m;
}
/** Haste (cilindro) entre dois pontos. */
export function rod(T, mk, a, b, r, color, opts) {
  const A = new T.Vector3(...a), B = new T.Vector3(...b);
  const len = A.distanceTo(B) || 1e-6;
  const m = mk(new T.CylinderGeometry(r, r, len, 8), color, opts);
  m.position.copy(A).add(B).multiplyScalar(0.5);
  m.quaternion.setFromUnitVectors(new T.Vector3(0, 1, 0), B.sub(A).normalize());
  return m;
}
/** Fio/cabo suave passando pelos pontos. */
export function wire(T, mk, pts, r, color, opts) {
  const curve = new T.CatmullRomCurve3(pts.map((p) => new T.Vector3(...p)));
  return mk(new T.TubeGeometry(curve, Math.max(12, pts.length * 10), r, 6, false), color, opts);
}
/** Hélice ao longo do eixo Y (mola, bobina de nicromo, cordão enrolado). */
function helix(T, mk, R, h, turns, r, color, opts) {
  const pts = [];
  const n = Math.ceil(turns * 24);
  for (let i = 0; i <= n; i++) {
    const a = (i / n) * turns * Math.PI * 2;
    pts.push(new T.Vector3(R * Math.cos(a), -h / 2 + (h * i) / n, R * Math.sin(a)));
  }
  return mk(new T.TubeGeometry(new T.CatmullRomCurve3(pts), n * 2, r, 6, false), color, opts);
}

/** Placa de circuito com fileiras de pinos e componentes. */
function pcb(T, mk, { w, l, color, t = 0.0012, chips = [], headers = true, usb = false }) {
  const g = new T.Group();
  g.add(box(T, mk, w, l, t, color));
  if (headers) {
    for (const sx of [-1, 1]) {
      const x = sx * (w / 2 - 0.0013);
      g.add(box(T, mk, 0.0025, l * 0.86, 0.0025, COL.black, x, 0, -t / 2 - 0.00125));
      g.add(box(T, mk, 0.0007, l * 0.84, 0.0048, COL.gold, x, 0, -t / 2 - 0.0045, { metal: true }));
    }
  }
  if (usb) g.add(box(T, mk, Math.min(0.0075, w * 0.5), 0.006, 0.0028, COL.metal, 0, l / 2 - 0.0028, t / 2 + 0.0014, { metal: true }));
  for (const [cw, cl, ch, cy, cc = COL.black, metal = false] of chips) g.add(box(T, mk, cw, cl, ch, cc, 0, cy, t / 2 + ch / 2, { metal }));
  return g;
}

// ------------------------------------------------------------------ massas
/**
 * Constrói uma massa detalhada. L = comprimento axial, r = raio disponível.
 * Devolve um Group centrado na origem (eixo Y).
 */
export function buildMass(T, c, L, r, mk, { fired = false } = {}) {
  const v = variantOf(c);
  const g = new T.Group();
  const W = (max) => Math.min(r * 1.8, max);
  switch (v) {
    case 'flightComputer': {
      const w = W(0.018);
      g.add(P(pcb(T, mk, { w, l: L, color: c.color, usb: true, chips: [[0.007, 0.007, 0.0012, 0], [0.003, 0.0012, 0.0012, -L * 0.25, COL.metal, true]] }), 'nano'));
      // BMP280 em espaçadores sobre a Nano
      const sub = pcb(T, mk, { w: Math.min(w * 0.75, 0.011), l: Math.min(L * 0.3, 0.014), color: 0x3b3f5c, headers: false, chips: [[0.0025, 0.0025, 0.001, 0, COL.metal, true]] });
      sub.position.set(0, L * 0.2, 0.006);
      g.add(P(sub, 'bmp280'));
      for (const sx of [-1, 1]) g.add(P(cyl(T, mk, 0.0006, 0.0006, 0.005, COL.metal, sx * w * 0.25, L * 0.2, 0.0035, { metal: true }, 8), 'standoff'));
      g.children.at(-1).rotation.x = Math.PI / 2; g.children.at(-2).rotation.x = Math.PI / 2;
      // módulo MOSFET no verso
      const mos = pcb(T, mk, { w: Math.min(w * 0.85, 0.016), l: Math.min(L * 0.32, 0.018), color: 0x1f2b4d, headers: false });
      mos.position.set(0, -L * 0.28, -0.0085);
      g.add(P(mos, 'mosfetBoard'));
      g.add(P(box(T, mk, 0.006, 0.0045, 0.0028, COL.black, 0, -L * 0.28, -0.011), 'mosfetChip'));
      g.add(P(box(T, mk, 0.006, 0.0035, 0.0006, COL.metal, 0, -L * 0.28 + 0.004, -0.0122, { metal: true }), 'mosfetChip'));
      g.add(P(box(T, mk, 0.008, 0.004, 0.005, 0x2a4c9c, 0, -L * 0.28 - 0.0065, -0.0105), 'terminal'));
      break;
    }
    case 'arduinoNano':
      g.add(pcb(T, mk, { w: W(0.018), l: L, color: c.color, usb: true, chips: [[0.007, 0.007, 0.0012, 0], [0.003, 0.0012, 0.0012, -L * 0.25, COL.metal, true]] }));
      break;
    case 'bmp280':
      g.add(pcb(T, mk, { w: W(0.011), l: L, color: c.color, headers: false, chips: [[0.0025, 0.0025, 0.001, L * 0.1, COL.metal, true]] }));
      g.add(box(T, mk, W(0.011) * 0.8, 0.0025, 0.0025, COL.black, 0, -L / 2 + 0.0013, -0.002));
      break;
    case 'altimeter':
      g.add(pcb(T, mk, { w: W(0.016), l: L, color: c.color, headers: false, chips: [[0.004, 0.004, 0.0015, L * 0.15, COL.metal, true], [0.005, 0.005, 0.001, -L * 0.1]] }));
      g.add(box(T, mk, W(0.016) * 0.8, 0.005, 0.006, 0x2a4c9c, 0, -L / 2 + 0.003, 0.004));
      break;
    case 'esp32': {
      const w = W(0.026);
      g.add(pcb(T, mk, { w, l: L, color: c.color, usb: true, chips: [[w * 0.62, L * 0.32, 0.0025, L * 0.12, COL.metal, true]] }));
      // antena impressa em zigue-zague
      for (let i = 0; i < 5; i++) g.add(box(T, mk, w * 0.5, 0.0006, 0.0002, COL.gold, 0, L * 0.34 + i * 0.0012, 0.0008, { metal: true }));
      break;
    }
    case 'imu':
      g.add(pcb(T, mk, { w: W(0.016), l: L, color: c.color, headers: false, chips: [[0.004, 0.004, 0.001, 0]] }));
      break;
    case 'gps': {
      const w = W(0.025);
      g.add(pcb(T, mk, { w, l: L, color: c.color, headers: false, chips: [[w * 0.45, L * 0.35, 0.002, -L * 0.25, COL.metal, true]] }));
      g.add(box(T, mk, w * 0.7, L * 0.45, 0.004, COL.ceramic, 0, L * 0.18, 0.0032));
      g.add(cyl(T, mk, 0.0012, 0.0012, 0.0006, COL.metal, 0, L * 0.18, 0.0055, { metal: true }, 12));
      g.children.at(-1).rotation.x = Math.PI / 2;
      break;
    }
    case 'sdLogger': {
      const w = W(0.02);
      g.add(pcb(T, mk, { w, l: L, color: c.color, headers: false, chips: [[w * 0.7, L * 0.45, 0.002, L * 0.15, COL.metal, true]] }));
      g.add(box(T, mk, w * 0.55, L * 0.4, 0.0008, COL.black, 0, L * 0.25, 0.0026));
      break;
    }
    case 'lora': {
      const w = W(0.017);
      g.add(pcb(T, mk, { w, l: L, color: c.color, headers: false, chips: [[w * 0.8, L * 0.6, 0.002, 0, COL.metal, true]] }));
      const ant = helix(T, mk, 0.0018, L * 0.9, 9, 0.0003, COL.gold, { metal: true });
      ant.position.set(w / 2 + 0.002, L * 0.05, 0);
      g.add(ant);
      break;
    }
    case 'mosfet': {
      const w = W(0.016);
      g.add(pcb(T, mk, { w, l: L, color: c.color, headers: false }));
      g.add(box(T, mk, 0.006, 0.0045, 0.0028, COL.black, 0, L * 0.1, 0.002));
      g.add(box(T, mk, 0.006, 0.0035, 0.0006, COL.metal, 0, L * 0.1 + 0.004, 0.0008, { metal: true }));
      g.add(box(T, mk, w * 0.8, 0.004, 0.005, 0x2a4c9c, 0, -L / 2 + 0.0025, 0.003));
      break;
    }
    case 'lipo': {
      const w = W(0.02);
      g.add(P(box(T, mk, w, L * 0.88, Math.min(r, 0.006), c.color, 0, -L * 0.06, 0, { metal: true, roughness: 0.35 }), 'lipoCell'));
      g.add(P(box(T, mk, w * 0.95, L * 0.1, 0.0012, 0x1f2b4d, 0, L * 0.43, 0), 'protectionBoard')); // placa de proteção
      g.add(P(wire(T, mk, [[-0.0015, L * 0.47, 0], [-0.002, L * 0.55, 0.002], [0.0, L * 0.6, 0.004]], 0.0005, COL.red), 'wire'));
      g.add(P(wire(T, mk, [[0.0015, L * 0.47, 0], [0.002, L * 0.55, 0.002], [0.002, L * 0.6, 0.004]], 0.0005, COL.wireBlack), 'wire'));
      g.add(P(box(T, mk, 0.005, 0.003, 0.0025, COL.white, 0.001, L * 0.61, 0.004), 'jst'));
      break;
    }
    case 'bat9v': {
      const w = W(0.026), d = Math.min(r * 1.2, 0.017);
      g.add(box(T, mk, w, L * 0.94, d, c.color));
      g.add(box(T, mk, w * 1.002, L * 0.35, d * 1.002, COL.dark, 0, -L * 0.15, 0));
      g.add(cyl(T, mk, 0.0028, 0.0028, L * 0.06, COL.metal, -w * 0.25, L * 0.5, 0, { metal: true }, 16));
      g.add(cyl(T, mk, 0.0035, 0.0035, L * 0.06, COL.metal, w * 0.25, L * 0.5, 0, { metal: true }, 6));
      break;
    }
    case 'cell18650': {
      const rr = Math.min(r, 0.009);
      g.add(cyl(T, mk, rr, rr, L * 0.96, c.color, 0, 0, 0, undefined, 28));
      g.add(cyl(T, mk, rr * 0.5, rr * 0.5, L * 0.04, COL.metal, 0, L * 0.5, 0, { metal: true }, 20));
      g.add(cyl(T, mk, rr * 1.001, rr * 1.001, L * 0.04, COL.metal, 0, -L * 0.48, 0, { metal: true }, 28));
      break;
    }
    case 'coinCell': {
      const rr = Math.min(r, 0.012);
      g.add(cyl(T, mk, rr, rr, L * 0.6, COL.black, 0, -L * 0.15, 0, undefined, 28));
      g.add(cyl(T, mk, rr * 0.85, rr * 0.85, L * 0.35, COL.metal, 0, L * 0.25, 0, { metal: true }, 28));
      break;
    }
    case 'switch': {
      g.add(box(T, mk, W(0.012), L, Math.min(r, 0.005), COL.metal, 0, 0, 0, { metal: true }));
      g.add(box(T, mk, 0.003, L * 0.35, 0.004, COL.black, 0, L * 0.12, 0.004));
      for (const sx of [-1, 0, 1]) g.add(box(T, mk, 0.0006, L * 0.3, 0.0006, COL.gold, sx * 0.0025, -L * 0.6, 0, { metal: true }));
      break;
    }
    case 'screwSwitch': {
      g.add(box(T, mk, W(0.014), L, Math.min(r, 0.006), c.color));
      g.add(cyl(T, mk, 0.0018, 0.0018, 0.003, COL.metal, 0, 0, 0.004, { metal: true }, 6));
      g.children.at(-1).rotation.x = Math.PI / 2;
      break;
    }
    case 'burnWire': {
      // bloco de terminais cerâmico, dois postes de latão e a bobina de nicromo entre eles
      const w = W(0.016);
      g.add(P(box(T, mk, w, Math.min(L, 0.006), Math.min(r, 0.006), COL.ceramic, 0, -L * 0.25, 0), 'terminalBlock'));
      for (const sx of [-1, 1]) {
        g.add(P(cyl(T, mk, 0.0013, 0.0013, Math.max(L * 0.6, 0.004), COL.brass, sx * w * 0.35, L * 0.12, 0, { metal: true }, 10), 'brassPost'));
        g.add(P(cyl(T, mk, 0.0022, 0.0022, 0.0012, COL.brass, sx * w * 0.35, L * 0.4, 0, { metal: true }, 6), 'brassPost'));
      }
      const coil = helix(T, mk, 0.0012, w * 0.6, 7, 0.00022, fired ? 0x3a2a26 : COL.nichrome, { metal: true });
      coil.rotation.z = Math.PI / 2;
      coil.position.y = L * 0.25;
      g.add(P(coil, 'nichrome'));
      break;
    }
    case 'servo': {
      const w = W(0.023), d = Math.min(r * 1.2, 0.0122);
      g.add(box(T, mk, d, L, w * 0.52, c.color));
      g.add(box(T, mk, d * 1.0, 0.0025, w, c.color, 0, L * 0.18, 0)); // abas de fixação
      g.add(cyl(T, mk, 0.0028, 0.0028, 0.004, c.color, d / 2 + 0.002, L * 0.25, -w * 0.12, undefined, 16));
      g.children.at(-1).rotation.z = Math.PI / 2;
      g.add(box(T, mk, 0.0012, 0.0035, 0.016, COL.white, d / 2 + 0.0045, L * 0.25, -w * 0.12));
      g.add(wire(T, mk, [[0, -L / 2, 0], [0.001, -L / 2 - 0.004, 0.002], [0.002, -L / 2 - 0.008, 0]], 0.0007, 0x7a5a2b));
      break;
    }
    case 'buzzer': {
      const rr = Math.min(r, 0.006);
      g.add(cyl(T, mk, rr, rr, L, COL.black, 0, 0, 0, undefined, 24));
      g.add(cyl(T, mk, rr * 0.2, rr * 0.2, L * 0.02, COL.dark, 0, L * 0.505, 0, undefined, 12));
      for (const sx of [-1, 1]) g.add(cyl(T, mk, 0.0003, 0.0003, L * 0.6, COL.metal, sx * rr * 0.4, -L * 0.75, 0, { metal: true }, 6));
      break;
    }
    case 'camera': {
      const w = W(0.024), d = Math.min(r * 1.1, 0.012);
      g.add(box(T, mk, w, L, d, c.color));
      g.add(cyl(T, mk, 0.0035, 0.004, 0.004, COL.black, 0, L * 0.3, d / 2 + 0.002, undefined, 20));
      g.children.at(-1).rotation.x = Math.PI / 2;
      g.add(cyl(T, mk, 0.0022, 0.0022, 0.0006, COL.glass, 0, L * 0.3, d / 2 + 0.0042, { metal: true, roughness: 0.1 }, 20));
      g.children.at(-1).rotation.x = Math.PI / 2;
      g.add(box(T, mk, 0.004, 0.002, 0.001, COL.metal, 0, -L * 0.3, d / 2 + 0.0005, { metal: true }));
      break;
    }
    case 'shockCord': case 'kevlar': {
      // cordão enrolado em meadas
      const rr = Math.min(r * 0.8, 0.012);
      const turns = Math.max(3, Math.round(L / 0.004));
      g.add(helix(T, mk, rr, L * 0.9, turns, v === 'kevlar' ? 0.0009 : 0.0016, c.color));
      g.add(helix(T, mk, rr * 0.7, L * 0.8, turns - 1, v === 'kevlar' ? 0.0008 : 0.0014, c.color));
      break;
    }
    case 'eyebolt': {
      const rr = Math.min(r, 0.008);
      g.add(cyl(T, mk, 0.0016, 0.0016, L * 0.6, COL.steel, 0, -L * 0.15, 0, { metal: true }, 12));
      const eye = mk(new T.TorusGeometry(rr * 0.55, 0.0014, 8, 24), COL.steel, { metal: true });
      eye.position.y = L * 0.5 - rr * 0.55;
      g.add(eye);
      g.add(cyl(T, mk, 0.0034, 0.0034, 0.0025, COL.steel, 0, -L * 0.2, 0, { metal: true }, 6));
      g.add(cyl(T, mk, 0.005, 0.005, 0.0008, COL.metal, 0, -L * 0.2 + 0.0017, 0, { metal: true }, 20));
      break;
    }
    case 'quickLink': {
      const link = mk(new T.TorusGeometry(Math.min(r, 0.006), 0.0011, 8, 28), COL.steel, { metal: true });
      link.scale.set(0.55, (L / 2) / Math.min(r, 0.006), 1);
      g.add(link);
      g.add(cyl(T, mk, 0.0019, 0.0019, L * 0.3, COL.metal, Math.min(r, 0.006) * 0.55, 0, 0, { metal: true }, 6));
      break;
    }
    case 'swivel': {
      for (const sy of [-1, 1]) {
        const ring = mk(new T.TorusGeometry(Math.min(r, 0.004), 0.0007, 8, 20), COL.steel, { metal: true });
        ring.position.y = sy * L * 0.33;
        g.add(ring);
      }
      g.add(cyl(T, mk, 0.0018, 0.0018, L * 0.3, COL.brass, 0, 0, 0, { metal: true }, 12));
      break;
    }
    case 'wadding': {
      const m = mk(new T.DodecahedronGeometry(Math.min(r, L / 2) * 0.95, 1), c.color, { flat: true });
      m.scale.set(1, (L / 2) / (Math.min(r, L / 2) * 0.95), 0.85);
      g.add(m);
      break;
    }
    case 'nomex': {
      const s = Math.min(r * 1.7, 0.04);
      g.add(box(T, mk, s, L, s * 0.3, c.color));
      g.add(box(T, mk, s * 1.01, L * 0.08, s * 0.31, COL.dark, 0, L * 0.2, 0));
      break;
    }
    case 'ballast': {
      const m = mk(new T.SphereGeometry(r * 0.95, 24, 14), c.color, { roughness: 0.9 });
      m.scale.set(1, (L / 2) / (r * 0.95), 0.92);
      g.add(m);
      break;
    }
    case 'washers': {
      const n = Math.max(2, Math.round(L / 0.0018));
      const rr = Math.min(r, 0.011);
      for (let i = 0; i < n; i++) {
        const ring = mk(new T.TorusGeometry(rr * 0.7, rr * 0.28, 6, 24), COL.steel, { metal: true });
        ring.rotation.x = Math.PI / 2;
        ring.scale.z = 0.35;
        ring.position.y = -L / 2 + (L * (i + 0.5)) / n;
        g.add(ring);
      }
      g.add(cyl(T, mk, rr * 0.3, rr * 0.3, L * 1.15, COL.steel, 0, 0, 0, { metal: true }, 10));
      break;
    }
    case 'egg': {
      const pts = [];
      for (let i = 0; i <= 24; i++) {
        const tt = i / 24, a = Math.PI * tt;
        const rad = Math.sin(a) * (1 - 0.18 * Math.cos(a)) * Math.min(r, L * 0.38);
        pts.push(new T.Vector2(Math.max(rad, 1e-5), -Math.cos(a) * L / 2));
      }
      g.add(mk(new T.LatheGeometry(pts, 32), c.color));
      break;
    }
    case 'payloadBox': {
      const w = r * 1.4;
      g.add(box(T, mk, w, L, w, c.color));
      g.add(box(T, mk, w * 1.03, L * 0.06, w * 1.03, COL.dark, 0, L * 0.47, 0));
      break;
    }
    default:
      return null; // usa a representação genérica pela categoria
  }
  return P(g, v);
}

// ------------------------------------------------------------------ rotor
/** Contorno da pá no plano (x = corda, y = ao longo da pá, de 0 até −L). */
function bladeShape(T, c, bl, ch) {
  const s = new T.Shape();
  const r0 = Math.min(0.006, bl * 0.08); // a pá começa logo abaixo do pino
  if ((c.bladeShape ?? 'rounded') === 'tapered') {
    s.moveTo(-ch / 2, -r0); s.lineTo(ch / 2, -r0); s.lineTo(ch / 2, -bl); s.lineTo(ch / 2 - ch * 0.55, -bl); s.closePath();
  } else if (c.bladeShape === 'rect') {
    s.moveTo(-ch / 2, -r0); s.lineTo(ch / 2, -r0); s.lineTo(ch / 2, -bl); s.lineTo(-ch / 2, -bl); s.closePath();
  } else {
    s.moveTo(-ch / 2, -r0); s.lineTo(ch / 2, -r0); s.lineTo(ch / 2, -bl + ch * 0.45);
    s.quadraticCurveTo(ch / 2, -bl, 0, -bl); s.quadraticCurveTo(-ch / 2, -bl, -ch / 2, -bl + ch * 0.45); s.closePath();
  }
  return s;
}

/**
 * Rotor de autorrotação completo: base de dobradiça, pino, pá (com nervuras de polionda),
 * elástico de abertura (ou mola de torção), berço das pontas e trava (linha de náilon até o
 * fio de queima, ou pinos do servo). o = { R, inner, hingeY, deployed, burnY }.
 */
export function buildRotor(T, c, o, mk) {
  const { R, inner, hingeY, deployed } = o;
  const g = new T.Group();
  const bl = c.bladeLength, ch = c.bladeChord, t = Math.max(c.bladeThickness, 0.001);
  const n = c.bladeCount;
  const angle = deployed ? (c.deployAngle ?? 85) * Math.PI / 180 : 0.015;
  const pinOff = 0.0035; // eixo do pino afastado da parede
  const hinge = c.hingeType ?? 'printed';
  const spring = c.openingSpring ?? 'elastic';
  const retention = c.retention ?? 'burnWire';
  const retAt = Math.min(1, Math.max(0.3, c.retentionAt ?? 0.85));
  const bladeGeo = new T.ExtrudeGeometry(bladeShape(T, c, bl, ch), { depth: t, bevelEnabled: false, curveSegments: 10 });
  bladeGeo.rotateY(-Math.PI / 2);
  bladeGeo.translate(t, 0, 0);
  const isPolionda = (c.bladeMaterial ?? 'polionda') === 'polionda';
  const dir = [Math.sin(angle), -Math.cos(angle)]; // direção da pá no plano radial
  const nrm = [Math.cos(angle), Math.sin(angle)]; // normal externa da pá

  for (let i = 0; i < n; i++) {
    const holder = new T.Group();
    holder.rotation.y = (i * 2 * Math.PI) / n;
    const pinX = R + pinOff;
    // --- dobradiça
    if (hinge === 'printed') {
      holder.add(P(box(T, mk, 0.004, 0.012, ch * 0.75, 0x434957, R + 0.002, hingeY + 0.002, 0), 'hingeBase')); // base colada no colar
      for (const sz of [-1, 1]) holder.add(P(box(T, mk, 0.006, 0.007, 0.0025, 0x434957, R + 0.004, hingeY, sz * ch * 0.3), 'hingeBase'));
      const pin = cyl(T, mk, 0.0009, 0.0009, ch * 0.75, COL.steel, pinX, hingeY, 0, { metal: true }, 10);
      pin.rotation.x = Math.PI / 2;
      holder.add(P(pin, 'hingePin'));
    } else {
      // dobradiça de fita: tira flexível colada no corpo e na pá
      holder.add(P(box(T, mk, 0.0004, 0.014, ch * 0.9, 0xc3cad8, R + 0.0002, hingeY + 0.004, 0), 'tapeHinge'));
    }
    // --- pá
    const pivot = new T.Group();
    pivot.position.set(pinX, hingeY, 0);
    pivot.rotation.z = angle;
    const blade = P(mk(bladeGeo, c.color), 'blade');
    blade.rotation.y = deployed ? (c.pitch ?? -6) * Math.PI / 180 : 0;
    // reforço da raiz (presa ao pino)
    const leaf = box(T, mk, t * 1.8, Math.min(0.02, bl * 0.14), ch * 0.5, 0x434957, t / 2, -Math.min(0.02, bl * 0.14) / 2, 0);
    blade.add(P(leaf, 'bladeRoot'));
    if (isPolionda) {
      // nervuras (canais) da polionda ao longo da pá
      const ribs = Math.max(3, Math.round(ch / 0.004));
      for (let k = 1; k < ribs; k++) {
        const z = -ch / 2 + (ch * k) / ribs;
        for (const x of [-0.00015, t + 0.00015]) blade.add(P(box(T, mk, 0.0003, bl * 0.8, 0.0005, 0x16317a, x, -bl * 0.52, z), 'flute'));
      }
    }
    pivot.add(blade);
    holder.add(pivot);
    // --- abertura
    if (spring === 'elastic') {
      const hookY = hingeY + Math.min(0.02, Math.max(0.01, (c.hubLength ?? 0.02) * 0.6));
      const s = bl * 0.22;
      const B = [pinX + s * dir[0] + nrm[0] * t, hingeY + s * dir[1] + nrm[1] * t, 0];
      holder.add(P(box(T, mk, 0.003, 0.004, 0.003, 0x434957, R + 0.0015, hookY, 0), 'hook')); // gancho
      holder.add(P(rod(T, mk, [R + 0.003, hookY, 0.0012], [B[0], B[1], 0.0012], 0.0006, COL.rubber), 'elastic'));
      holder.add(P(rod(T, mk, [R + 0.003, hookY, -0.0012], [B[0], B[1], -0.0012], 0.0006, COL.rubber), 'elastic'));
    } else if (spring === 'torsion') {
      const sp = helix(T, mk, 0.0016, ch * 0.4, 6, 0.0003, COL.steel, { metal: true });
      sp.rotation.x = Math.PI / 2;
      sp.position.set(pinX, hingeY, 0);
      holder.add(P(sp, 'torsionSpring'));
    }
    // --- berço das pontas (segura a ponta dobrada contra o corpo)
    if (retention !== 'none') {
      const tipY = hingeY - bl * 0.97;
      holder.add(P(box(T, mk, 0.0035, 0.007, ch * 0.5, 0x434957, R + 0.0017, tipY, 0), 'tipCradle'));
      holder.add(P(box(T, mk, 0.0012, 0.009, ch * 0.5, 0x434957, R + pinOff + t + 0.0012, tipY - 0.001, 0), 'tipCradle'));
    }
    // --- trava por servo: pino atravessando a pá
    if (retention === 'servoPin' && !deployed) {
      const y0 = hingeY - bl * retAt;
      holder.add(P(rod(T, mk, [inner * 0.6, y0, 0], [R + pinOff + t + 0.003, y0, 0], 0.0008, COL.steel, { metal: true }), 'servoPin'));
    }
    g.add(holder);
  }

  // --- trava por fio de queima: laço de linha de náilon envolvendo as pás dobradas
  if (retention === 'burnWire') {
    const loopY = hingeY - bl * retAt;
    const hole = [R * 0.99, loopY - 0.003, 0];
    const bwY = o.burnY ?? loopY - 0.012;
    if (!deployed) {
      const Rl = R + pinOff + t + bl * retAt * Math.sin(angle) + 0.0005;
      const loop = mk(new T.TorusGeometry(Rl, 0.0005, 6, 64), COL.nylon);
      loop.rotation.x = Math.PI / 2;
      loop.position.y = loopY;
      g.add(P(loop, 'nylonLoop'));
      // a linha entra no corpo por um furo e passa pela bobina de nicromo
      g.add(P(wire(T, mk, [[Rl, loopY, 0.0005], [R + 0.001, loopY - 0.002, 0], hole, [inner * 0.6, (loopY + bwY) / 2, 0], [0.0005, bwY + 0.002, 0]], 0.00045, COL.nylon), 'nylonLine'));
      g.add(P(cyl(T, mk, 0.0013, 0.0013, 0.004, COL.dark, R * 0.99, loopY - 0.003, 0, undefined, 10), 'grommet')); // ilhó
      g.children.at(-1).rotation.z = Math.PI / 2;
    } else {
      // pontas cortadas da linha após a queima
      g.add(P(wire(T, mk, [hole, [R + 0.004, loopY - 0.008, 0.002], [R + 0.006, loopY - 0.016, 0.001]], 0.00045, COL.nylon), 'cutLine'));
      g.add(P(wire(T, mk, [[0.0005, bwY + 0.002, 0], [inner * 0.3, bwY + 0.006, 0], [inner * 0.45, bwY + 0.012, 0]], 0.00045, COL.nylon), 'cutLine'));
    }
  }
  return g;
}

// ------------------------------------------------------------------ motor
const CUT0 = Math.PI / 2, CUTL = Math.PI * 1.5; // remove o quadrante voltado para a câmera padrão

/**
 * Sólido de revolução em corte de ¼: superfície torneada + as duas faces do corte preenchidas.
 * prof = contorno fechado [[r, y], …] no plano radial.
 */
function cutSolid(T, mk, prof, color, opts) {
  const g = new T.Group();
  const pts = prof.map(([r, y]) => new T.Vector2(Math.max(r, 0), y));
  g.add(mk(new T.LatheGeometry(pts, 40, CUT0, CUTL), color, opts));
  const shape = new T.Shape(pts.map((p) => new T.Vector2(p.x, p.y)));
  for (const phi of [CUT0, CUT0 + CUTL]) {
    const face = mk(new T.ShapeGeometry(shape), color, { ...opts, roughness: 0.95 });
    face.rotation.y = phi - Math.PI / 2;
    g.add(face);
  }
  return g;
}
const ringProf = (ri, ro, y0, y1) => [[ri, y0], [ro, y0], [ro, y1], [ri, y1]];

/**
 * Motor em corte de ¼: carcaça, tampa, grãos BATES (KNSB) com o núcleo à mostra,
 * bocal convergente-divergente de bentonita e ignitor (skib). Motores comerciais:
 * bocal de argila, propelente, retardo e tampa da carga de ejeção.
 * top = altura do topo do motor.
 */
export function buildMotor(T, motor, item, top, mk) {
  const g = new T.Group();
  const D = item.diameter, Lm = item.length, ro = D / 2;
  const cfg = motor?.config;
  const wall = cfg?.casing?.wallThickness ?? D * 0.08;
  const ri = Math.max(ro - wall, ro * 0.6);
  const base = top - Lm;
  g.add(P(cutSolid(T, mk, ringProf(ri, ro, base, top), COL.kraft, { roughness: 0.85 }), 'motorCasing'));

  if (motor?.kind === 'sugar' && cfg) {
    const gr = cfg.grains, nz = cfg.nozzle;
    const nl = Math.min(nz?.length ?? Lm * 0.16, Lm * 0.3);
    const gap = 0.001;
    const grainsLen = gr.count * gr.length + (gr.count - 1) * gap;
    const scale = Math.min(1, (Lm - nl - 0.004) / grainsLen);
    const bh = Math.max(0.004, Lm - nl - grainsLen * scale);
    const rc = gr.coreDiameter / 2, rg = Math.min(gr.outerDiameter / 2, ri);
    g.add(P(cutSolid(T, mk, ringProf(0, ri, top - bh, top), COL.clay), 'forwardCap')); // tampa de bentonita
    let yy = top - bh;
    for (let i = 0; i < gr.count; i++) {
      const gl = gr.length * scale;
      g.add(P(cutSolid(T, mk, ringProf(rc, rg, yy - gl, yy), COL.prop, { roughness: 0.9 }), 'grain'));
      if (gr.inhibitOuter && rg < ri) g.add(P(cutSolid(T, mk, ringProf(rg, ri, yy - gl, yy), 0x7e8593), 'inhibitor'));
      yy -= gl + gap * scale;
    }
    // bocal C-D: entrada → garganta → saída
    const rt = nz.throatDiameter / 2, re = Math.min(nz.exitDiameter / 2, ri * 0.95);
    const rin = Math.min(rc * 1.3, ri * 0.8);
    g.add(P(cutSolid(T, mk, [[rin, base + nl], [rt, base + nl * 0.55], [re, base], [ri, base], [ri, base + nl]], COL.clay), 'nozzle'));
    // ignitor (skib): cabeça dentro do núcleo e dois fios saindo pelo bocal
    const head = top - bh - gr.length * scale * 0.6;
    g.add(P(cyl(T, mk, rc * 0.45, rc * 0.45, 0.004, COL.red, 0, head, 0, undefined, 10), 'igniter'));
    for (const sx of [-1, 1]) g.add(P(wire(T, mk, [[sx * 0.0005, head, 0], [sx * 0.0006, base + 0.002, 0], [sx * 0.002, base - 0.012, 0.002], [sx * 0.006, base - 0.03, 0]], 0.00035, sx < 0 ? COL.red : COL.wireBlack), 'igniterWire'));
  } else {
    const nl = Lm * 0.12, pl = Lm * 0.5, dl = Lm * 0.18;
    g.add(P(cutSolid(T, mk, [[ro * 0.22, base + nl], [ro * 0.16, base + nl * 0.5], [ro * 0.4, base], [ri, base], [ri, base + nl]], COL.clay), 'clayNozzle'));
    // propelente de queima frontal com pequeno cone no fim
    g.add(P(cutSolid(T, mk, [[0, base + nl + Lm * 0.04], [ro * 0.22, base + nl], [ri, base + nl], [ri, base + nl + pl], [0, base + nl + pl]], 0x3a3f4a, { roughness: 0.9 }), 'propellant'));
    g.add(P(cutSolid(T, mk, ringProf(0, ri, base + nl + pl, base + nl + pl + dl), 0x6b6f78), 'delay'));
    g.add(P(cutSolid(T, mk, ringProf(0, ri, top - 0.002, top), COL.white), 'ejectionCap'));
  }
  return g;
}

// ------------------------------------------------------------------ paraquedas
/** Paraquedas: dobrado (rolo com cordas) ou aberto (velame acima da coifa). */
export function buildParachute(T, c, { packedLen, r, deployed, topY }, mk) {
  const g = new T.Group();
  if (!deployed) {
    const m = mk(new T.CapsuleGeometry(r * 0.85, Math.max(packedLen - 1.7 * r, 0.001), 6, 16), c.color, { roughness: 0.8 });
    g.add(P(m, 'canopy'));
    g.add(P(helix(T, mk, r * 0.88, packedLen * 0.7, 2.5, 0.0004, COL.nylon), 'shroudLine'));
    return g;
  }
  const rc = c.diameter / 2;
  const h = rc * 1.6;
  const canopy = mk(new T.SphereGeometry(rc, 36, 12, 0, Math.PI * 2, 0, Math.PI / 2.6), c.color, { roughness: 0.8 });
  canopy.scale.y = 0.6;
  canopy.position.y = topY + h;
  g.add(P(canopy, 'canopy'));
  const lines = c.lineCount ?? 6;
  const rimY = topY + h + rc * 0.6 * Math.cos(Math.PI / 2.6);
  const rimR = rc * Math.sin(Math.PI / 2.6);
  for (let i = 0; i < lines; i++) {
    const a = (i / lines) * Math.PI * 2;
    g.add(P(rod(T, mk, [rimR * Math.cos(a), rimY, rimR * Math.sin(a)], [0, topY + 0.01, 0], 0.0003, COL.nylon), 'shroudLine'));
  }
  return g;
}

// ------------------------------------------------------------------ motor por fora, retenção e fixações
/** Lathe completo (360°) de um contorno [[r, y], …]. */
function solid(T, mk, prof, color, opts, seg = 32) {
  return mk(new T.LatheGeometry(prof.map(([r, y]) => new T.Vector2(Math.max(r, 0), y)), seg), color, opts);
}
/** Posição radial com a mesma convenção de ângulo das aletas. */
const radial = (r, a, y) => [r * Math.cos(a), y, -r * Math.sin(a)];

/**
 * Motor visto de fora (sem raio-X): carcaça inteira, face e cone do bocal e fios do ignitor.
 * Fica escondido pelo corpo; só o que passa da cauda aparece.
 */
export function buildMotorAft(T, motor, item, top, mk) {
  const g = new T.Group();
  const D = item.diameter, Lm = item.length, ro = D / 2, base = top - Lm;
  const cfg = motor?.config;
  const ri = Math.max(ro - (cfg?.casing?.wallThickness ?? D * 0.08), ro * 0.6);
  g.add(P(cyl(T, mk, ro, ro, Lm, COL.kraft, 0, base + Lm / 2, 0, { roughness: 0.85 }, 32), 'motorCasing'));
  const sugar = motor?.kind === 'sugar' && cfg;
  const nl = sugar ? Math.min(cfg.nozzle.length, Lm * 0.3) : Lm * 0.12;
  const rt = sugar ? cfg.nozzle.throatDiameter / 2 : ro * 0.16;
  const re = sugar ? Math.min(cfg.nozzle.exitDiameter / 2, ri * 0.95) : ro * 0.4;
  // face do bocal (anel) + cone divergente escuro (fuligem)
  g.add(P(solid(T, mk, [[re, base - 0.0002], [ro * 0.995, base - 0.0002], [ro * 0.995, base + 0.0004], [re, base + 0.0004]], COL.clay, { roughness: 0.95 }), sugar ? 'nozzle' : 'clayNozzle'));
  g.add(P(solid(T, mk, [[re, base - 0.0001], [rt, base + nl * 0.55]], 0x2b2f38, { roughness: 1 }), sugar ? 'nozzle' : 'clayNozzle'));
  if (sugar) {
    for (const sx of [-1, 1]) g.add(P(wire(T, mk, [[sx * 0.0004, base + nl * 0.6, 0], [sx * 0.0006, base - 0.001, 0], [sx * 0.002, base - 0.012, 0.002], [sx * 0.006, base - 0.03, 0]], 0.00035, sx < 0 ? COL.red : COL.wireBlack), 'igniterWire'));
  }
  return g;
}

/**
 * Retenção do motor no fim do tubo-motor: gancho, fita, tampa rosqueada ou atrito.
 * tubeEnd = altura da boca do tubo; base = altura do fim do motor.
 */
export function buildRetention(T, kind, { tubeR, tubeEnd, base, top, motorR, exitR }, mk) {
  const g = new T.Group();
  if (kind === 'hook') {
    const len = Math.min(0.045, (tubeEnd - base) + 0.04);
    const x = tubeR + 0.0004;
    g.add(P(box(T, mk, 0.0006, len, 0.004, COL.steel, x, tubeEnd + len / 2 - (tubeEnd - base) - 0.0012, 0, { metal: true }), 'motorHook'));
    g.add(P(box(T, mk, x - motorR * 0.55, 0.0006, 0.004, COL.steel, (x + motorR * 0.55) / 2, base - 0.0012, 0, { metal: true }), 'motorHook'));
    g.add(P(cyl(T, mk, tubeR + 0.0009, tubeR + 0.0009, 0.006, 0x9aa1ad, 0, tubeEnd + len * 0.6, 0, { roughness: 0.7 }, 32), 'tapeBand'));
  } else if (kind === 'tape') {
    const r = Math.max(tubeR, motorR) + 0.0006;
    const y0 = Math.min(base, tubeEnd) - 0.001, y1 = tubeEnd + 0.004;
    g.add(P(cyl(T, mk, r, r, y1 - y0, 0x9aa1ad, 0, (y0 + y1) / 2, 0, { roughness: 0.6 }, 32), 'motorTape'));
  } else if (kind === 'screwCap') {
    const cr = tubeR + 0.0025;
    const capY = Math.min(base, tubeEnd);
    // colar rosqueado colado na boca do tubo (com fios de rosca)
    g.add(P(solid(T, mk, [[tubeR, tubeEnd], [cr - 0.0006, tubeEnd], [cr - 0.0006, tubeEnd + 0.008], [tubeR, tubeEnd + 0.008]], 0x5e6573, { roughness: 0.5 }), 'screwCap'));
    for (let i = 0; i < 4; i++) g.add(P(mk(new T.TorusGeometry(cr - 0.0006, 0.00025, 6, 32).rotateX(Math.PI / 2), 0x7e8593, { metal: true }), 'screwCap'));
    g.children.slice(-4).forEach((m, i) => { m.position.y = tubeEnd + 0.0015 + i * 0.0017; });
    // tampa: anel com furo para o bocal + saia que rosqueia no colar
    g.add(P(solid(T, mk, [[exitR * 1.15, capY - 0.003], [cr + 0.0008, capY - 0.003], [cr + 0.0008, tubeEnd + 0.007], [cr, tubeEnd + 0.007], [cr, capY], [exitR * 1.15, capY]], 0x434957, { roughness: 0.45 }), 'screwCap'));
  } else {
    // atrito: voltas de fita crepe na frente do motor (visível com raio-X)
    g.add(P(cyl(T, mk, motorR + 0.0004, motorR + 0.0004, 0.008, 0xe3d9b8, 0, top - 0.006, 0, { roughness: 0.9 }, 24), 'frictionFit'));
  }
  return g;
}

/**
 * Fixação editável: parafusos/rebites em volta do corpo, barras roscadas, espaçadores,
 * fita de emenda, junta de epóxi, abraçadeiras ou velcro. y = centro axial; R/inner = raios do pai.
 */
export function buildFastener(T, c, { R, inner, y, len }, mk) {
  const g = new T.Group();
  const n = Math.max(1, c.count ?? 1);
  const d = c.size ?? 0.003, L = c.length ?? 0.01;
  const col = new T.Color(c.color || '#8D94A1').getHex();
  const metal = ['steel', 'al6063', 'brass'].includes(c.material);
  const a0 = (c.angle ?? 0) * Math.PI / 180;
  const ang = (i) => a0 + (i * 2 * Math.PI) / n;
  switch (c.kind) {
    case 'screw': case 'rivet': {
      for (let i = 0; i < n; i++) {
        const a = ang(i);
        g.add(P(rod(T, mk, radial(R + 0.0001, a, y), radial(Math.max(R - L, 0.001), a, y), d * 0.42, col, { metal }), c.kind));
        const head = rod(T, mk, radial(R - 0.0001, a, y), radial(R + d * (c.kind === 'rivet' ? 0.35 : 0.45), a, y), d * 0.95, col, { metal });
        g.add(P(head, c.kind));
        if (c.kind === 'screw') { // fenda Phillips
          const tip = radial(R + d * 0.46, a, y);
          g.add(P(box(T, mk, 0.0002, d * 1.1, d * 0.18, 0x2b2f38, ...tip), c.kind));
          g.children.at(-1).rotation.y = a;
        }
        // porca por dentro quando o parafuso atravessa a parede
        if (c.kind === 'screw' && inner > 0 && L > R - inner + d) {
          const rn = Math.max(R - L + d, inner - d * 0.9);
          g.add(P(rod(T, mk, radial(rn + d * 0.8, a, y), radial(rn, a, y), d * 0.9, COL.steel, { metal: true }), 'nut'));
        }
      }
      break;
    }
    case 'threadedRod': case 'standoff': {
      const ro = c.radialOffset > 0 ? Math.min(c.radialOffset, inner - d) : inner * 0.62;
      for (let i = 0; i < n; i++) {
        const [x, , z] = radial(ro, ang(i), 0);
        g.add(P(cyl(T, mk, d / 2, d / 2, L, c.kind === 'standoff' ? 0xb59a5a : col, x, y, z, { metal: true }, c.kind === 'standoff' ? 6 : 10), c.kind));
        if (c.kind === 'threadedRod') for (const s of [-1, 1]) g.add(P(cyl(T, mk, d * 0.9, d * 0.9, d * 0.8, COL.steel, x, y + s * (L / 2 - d * 0.6), z, { metal: true }, 6), 'nut'));
      }
      break;
    }
    case 'tapeBand':
      g.add(P(cyl(T, mk, R + 0.0002 * n, R + 0.0002 * n, d, col, 0, y, 0, { roughness: 0.55 }, 48), 'tapeBand'));
      break;
    case 'epoxyJoint': {
      const tor = mk(new T.TorusGeometry(R, d / 2, 6, 48).rotateX(Math.PI / 2), col, { roughness: 0.3 });
      tor.position.y = y; tor.scale.set(1, 1.4, 1);
      g.add(P(tor, 'epoxyJoint'));
      break;
    }
    case 'zipTie': {
      const ro = c.radialOffset > 0 ? Math.min(c.radialOffset, inner) : inner * 0.8;
      for (let i = 0; i < n; i++) {
        const yy = y + (i - (n - 1) / 2) * Math.max(d * 2, 0.006);
        const tor = mk(new T.TorusGeometry(ro, 0.0006, 4, 32).rotateX(Math.PI / 2), col, { roughness: 0.6 });
        tor.position.y = yy; tor.scale.set(1, 2, 1);
        g.add(P(tor, 'zipTie'), P(box(T, mk, 0.003, 0.003, 0.002, col, ro + 0.0012, yy, 0), 'zipTie'));
      }
      break;
    }
    case 'velcro': {
      for (let i = 0; i < n; i++) {
        const a = ang(i);
        const m = box(T, mk, 0.0025, Math.max(L, 0.004), d, col, ...radial(inner - 0.0013, a, y), { roughness: 1 });
        m.rotation.y = a;
        g.add(P(m, 'velcro'));
      }
      break;
    }
    default: break;
  }
  return g;
}

/** Como uma massa fica presa (centro em 0): trenó, abraçadeiras, velcro, parafusos, cola ou espuma. */
export function buildMount(T, kind, L, r, inner, mk) {
  const g = new T.Group();
  switch (kind) {
    case 'sled': {
      g.add(P(box(T, mk, r * 1.7, L * 1.16, 0.0016, 0xb98c55, 0, 0, -Math.min(r * 0.82, inner * 0.8), { roughness: 0.9 }), 'sledPlate'));
      for (const s of [-1, 1]) {
        const x = s * inner * 0.72;
        g.add(P(cyl(T, mk, 0.0012, 0.0012, L * 1.5, COL.steel, x, 0, -inner * 0.25, { metal: true }, 10), 'threadedRod'));
        for (const e of [-1, 1]) g.add(P(cyl(T, mk, 0.0022, 0.0022, 0.0018, COL.steel, x, e * L * 0.6, -inner * 0.25, { metal: true }, 6), 'nut'));
      }
      break;
    }
    case 'zipTie':
      for (const f of [-0.25, 0.25]) {
        const tor = mk(new T.TorusGeometry(r * 1.05, 0.0006, 4, 32).rotateX(Math.PI / 2), COL.black, { roughness: 0.6 });
        tor.position.y = f * L; tor.scale.set(1, 2, 1);
        g.add(P(tor, 'zipTie'), P(box(T, mk, 0.003, 0.003, 0.002, COL.black, r * 1.05 + 0.0012, f * L, 0), 'zipTie'));
      }
      break;
    case 'velcro':
      g.add(P(box(T, mk, r * 1.2, L * 0.8, 0.002, 0x434957, 0, 0, -r * 1.02, { roughness: 1 }), 'velcro'));
      break;
    case 'screws':
      for (const f of [-0.35, 0.35]) {
        g.add(P(rod(T, mk, [0, f * L, -inner - 0.0005], [0, f * L, -r * 0.2], 0.0013, COL.steel, { metal: true }), 'mountScrews'));
        g.add(P(rod(T, mk, [0, f * L, -inner - 0.0015], [0, f * L, -inner - 0.0002], 0.0027, COL.steel, { metal: true }), 'mountScrews'));
      }
      break;
    case 'glue':
      for (const s of [-1, 1]) {
        const blob = mk(new T.SphereGeometry(r * 0.3, 10, 8), 0xe8dcc0, { transparent: true, opacity: 0.85, roughness: 0.25 });
        blob.position.set(0, s * L * 0.45, -r * 0.8); blob.scale.set(1.4, 0.6, 0.8);
        g.add(P(blob, 'glue'));
      }
      break;
    case 'foam':
      g.add(P(cyl(T, mk, inner * 0.97, inner * 0.97, L * 1.1, 0xe8d7a8, 0, 0, 0, { transparent: true, opacity: 0.35, roughness: 1 }, 24), 'foam'));
      break;
    default: break;
  }
  return g;
}

/** Filetes de epóxi e aba TTW/fenda de uma aleta (no referencial do holder: raiz em x = R). */
export function buildFinRoot(T, c, { R, top }, mk) {
  const g = new T.Group();
  const rc = c.rootChord, t = c.thickness;
  if (c.filletRadius > 0) {
    const fr = c.filletRadius;
    for (const s of [-1, 1]) {
      const m = mk(new T.CylinderGeometry(fr * 0.75, fr * 0.75, rc, 3), 0xd9b77a, { roughness: 0.35 });
      m.position.set(R + fr * 0.25, top - rc / 2, s * (t / 2 + fr * 0.25));
      m.rotation.y = s > 0 ? Math.PI / 6 : -Math.PI / 6;
      g.add(P(m, 'fillet'));
    }
  }
  if (c.attachment === 'ttw' || c.attachment === 'slots') {
    const depth = c.attachment === 'ttw' ? (c.tabDepth || R * 0.45) : Math.max(c.tabDepth || 0, t * 1.5);
    g.add(P(box(T, mk, depth, rc * 0.84, t, new T.Color(c.color).getHex(), R - depth / 2, top - rc / 2, 0), c.attachment === 'ttw' ? 'ttwTab' : 'slotRail'));
  }
  return g;
}
