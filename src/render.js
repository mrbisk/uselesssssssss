import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { W, D, PITCH } from './world.js';
import { ITEMS, OUTFITS, SPRAY_COLOURS } from './catalog.js';
import { EYE, MAX_PAINT } from './sim.js';
import { Kit, mesh, MATTE, PAINTED, label, hex, person, animatePerson, car, itemGeo, hand } from './models.js';

function tex(size, draw, rep = true) { const c = document.createElement('canvas'); c.width = c.height = size; draw(c.getContext('2d'), size); const t = new THREE.CanvasTexture(c); if (rep) t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t; }
const noise = (x, s, n, lo, hi, a, r = 2) => { for (let i = 0; i < n; i++) { const v = lo + Math.random() * (hi - lo) | 0; x.fillStyle = `rgba(${v},${v},${v},${a})`; x.fillRect(Math.random() * s, Math.random() * s, r, r); } };
function materials() {
  const std = (o) => new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.88, ...o });
  return {
    brick: std({ map: tex(256, (x, s) => { x.fillStyle = '#cfc6bb'; x.fillRect(0, 0, s, s); const h = s / 16; for (let r = 0; r < 16; r++) for (let c = -1; c < 5; c++) { const v = 205 + Math.random() * 50 | 0; x.fillStyle = `rgb(${v},${v - 6},${v - 10})`; x.fillRect(c * s / 4 + (r % 2) * s / 8 + 1.5, r * h + 1.5, s / 4 - 3, h - 3); } noise(x, s, 900, 120, 255, 0.12); }) }),
    stone: std({ map: tex(256, (x, s) => { x.fillStyle = '#f4f2ee'; x.fillRect(0, 0, s, s); noise(x, s, 3500, 150, 255, 0.16); x.strokeStyle = 'rgba(90,85,75,.35)'; x.lineWidth = 2; for (let r = 0; r < 4; r++) { x.strokeRect(-2, r * s / 4, s + 4, s / 4); for (let c = 0; c < 2; c++) x.strokeRect(c * s / 2 + (r % 2) * s / 4, r * s / 4, s / 2, s / 4); } }) }),
    road: std({ map: tex(256, (x, s) => { x.fillStyle = '#d6d6d6'; x.fillRect(0, 0, s, s); noise(x, s, 9000, 120, 255, 0.25); }), roughness: 0.75 }),
    paving: std({ map: tex(256, (x, s) => { x.fillStyle = '#eee'; x.fillRect(0, 0, s, s); noise(x, s, 3000, 150, 255, 0.2); x.strokeStyle = 'rgba(70,70,70,.45)'; x.lineWidth = 2; for (let i = 0; i < 4; i++) for (let j = 0; j < 3; j++) x.strokeRect(i * s / 4, j * s / 3 + 0, s / 4, s / 3); }) }),
    grass: std({ map: tex(256, (x, s) => { x.fillStyle = '#ddd'; x.fillRect(0, 0, s, s); noise(x, s, 12000, 120, 255, 0.3); }) }),
    wood: std({ map: tex(256, (x, s) => { x.fillStyle = '#eee'; x.fillRect(0, 0, s, s); for (let i = 0; i < 8; i++) { x.fillStyle = `rgba(80,50,20,${0.05 + Math.random() * 0.12})`; x.fillRect(0, i * s / 8, s, s / 8 - 1.5); for (let k = 0; k < 14; k++) { x.fillStyle = 'rgba(60,35,10,.1)'; x.fillRect(Math.random() * s, i * s / 8 + Math.random() * s / 8, 60 + Math.random() * 90, 1); } } }), roughness: 0.6 }),
    tile: std({ map: tex(128, (x, s) => { x.fillStyle = '#fff'; x.fillRect(0, 0, s, s); x.strokeStyle = 'rgba(90,100,110,.4)'; x.lineWidth = 2; for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) x.strokeRect(i * s / 4, j * s / 4, s / 4, s / 4); }), roughness: 0.35 }),
    plain: std({}), metal: std({ roughness: 0.42, metalness: 0.45 }), glassy: std({ roughness: 0.12, metalness: 0.2 }), water: std({ roughness: 0.08, metalness: 0.3 }),
    glow: new THREE.MeshBasicMaterial({ vertexColors: true }),
    glass: new THREE.MeshStandardMaterial({ vertexColors: true, transparent: true, opacity: 0.2, roughness: 0.05, metalness: 0.4, depthWrite: false }),
    win: std({ map: tex(128, (x, s) => { x.fillStyle = '#f3efe6'; x.fillRect(0, 0, s, s); const g = x.createLinearGradient(0, 0, s, s); g.addColorStop(0, '#5a7488'); g.addColorStop(0.5, '#2b3a47'); g.addColorStop(1, '#1c2730'); x.fillStyle = g; x.fillRect(10, 9, s - 20, s - 18); x.fillStyle = '#f3efe6'; x.fillRect(s / 2 - 3, 9, 6, s - 18); x.fillRect(10, s / 2 - 3, s - 20, 7); }, false), roughness: 0.25, metalness: 0.1 }),
  };
}

// Turns the world's box list into a few big meshes per block
function cityMeshes(boxes, mats) {
  const groups = new Map(), c = new THREE.Color();
  for (const b of boxes) {
    const flat = b.x1 - b.x0 > 100 || b.z1 - b.z0 > 100, k = b.mat + (flat ? 'x' : `${Math.floor((b.x0 + b.x1) / 2 / PITCH)},${Math.floor((b.z0 + b.z1) / 2 / PITCH)}`);
    if (!groups.has(k)) groups.set(k, { mat: b.mat, p: [], n: [], u: [], c: [], flat }); const g = groups.get(k), { x0, x1, y0, y1, z0, z1 } = b; c.setHex(b.col);
    const tile = b.mat === 'win' ? 0 : b.mat === 'wood' ? 1.6 : 2.2;
    const face = (v, n, us) => { for (const i of [0, 1, 2, 0, 2, 3]) { g.p.push(...v[i]); g.n.push(...n); g.c.push(c.r, c.g, c.b); const q = us[i]; g.u.push(tile ? q[0] / tile : [0, 1, 1, 0][i], tile ? q[1] / tile : [0, 0, 1, 1][i]); } };
    face([[x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1]], [0, 0, 1], [[x0, y0], [x1, y0], [x1, y1], [x0, y1]]);
    face([[x1, y0, z0], [x0, y0, z0], [x0, y1, z0], [x1, y1, z0]], [0, 0, -1], [[x1, y0], [x0, y0], [x0, y1], [x1, y1]]);
    face([[x1, y0, z1], [x1, y0, z0], [x1, y1, z0], [x1, y1, z1]], [1, 0, 0], [[z1, y0], [z0, y0], [z0, y1], [z1, y1]]);
    face([[x0, y0, z0], [x0, y0, z1], [x0, y1, z1], [x0, y1, z0]], [-1, 0, 0], [[z0, y0], [z1, y0], [z1, y1], [z0, y1]]);
    face([[x0, y1, z1], [x1, y1, z1], [x1, y1, z0], [x0, y1, z0]], [0, 1, 0], [[x0, z1], [x1, z1], [x1, z0], [x0, z0]]);
    if (y0 > 0.15) face([[x0, y0, z0], [x1, y0, z0], [x1, y0, z1], [x0, y0, z1]], [0, -1, 0], [[x0, z0], [x1, z0], [x1, z1], [x0, z1]]);
  }
  const out = [];
  for (const g of groups.values()) { const q = new THREE.BufferGeometry(); q.setAttribute('position', new THREE.Float32BufferAttribute(g.p, 3)); q.setAttribute('normal', new THREE.Float32BufferAttribute(g.n, 3)); q.setAttribute('uv', new THREE.Float32BufferAttribute(g.u, 2)); q.setAttribute('color', new THREE.Float32BufferAttribute(g.c, 3)); const m = new THREE.Mesh(q, mats[g.mat]); m.castShadow = !['glass', 'glow', 'road', 'paving', 'grass', 'win'].includes(g.mat); m.receiveShadow = g.mat !== 'glow'; m.matrixAutoUpdate = false; if (g.mat === 'glass') m.renderOrder = 3; out.push(m); }
  return out;
}

export class View {
  constructor(canvas, game) {
    this.r = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' }); this.r.shadowMap.enabled = true; this.r.shadowMap.type = THREE.PCFSoftShadowMap; this.r.toneMapping = THREE.ACESFilmicToneMapping; this.r.toneMappingExposure = 1.08;
    this.ratio = Math.min(devicePixelRatio || 1, 1.75);
    this.scene = new THREE.Scene(); this.cam = new THREE.PerspectiveCamera(74, 1, 0.06, 700); this.cam.rotation.order = 'YXZ'; this.scene.add(this.cam);
    const HAZE = 0xc9d3da; this.scene.fog = new THREE.Fog(HAZE, 70, 380); this.scene.background = new THREE.Color(HAZE);
    this.scene.add(new THREE.HemisphereLight(0xe6eef6, 0xb9b0a2, 1.95)); this.sun = new THREE.DirectionalLight(0xffe2b8, 2.5); this.sun.castShadow = true; this.sun.shadow.mapSize.set(2048, 2048); const sc = this.sun.shadow.camera; sc.left = sc.bottom = -52; sc.right = sc.top = 52; sc.near = 1; sc.far = 220; this.sun.shadow.bias = -0.0004; this.sun.shadow.normalBias = 0.05; this.scene.add(this.sun, this.sun.target);
    this.mats = materials(); this.sky(); this.shake = 0; this.recoil = 0; this.look = 0; this.kick = 0; this.camYaw = null;
    this.set(game); this.resize(); addEventListener('resize', () => this.resize());
  }
  resize() { const w = innerWidth, h = innerHeight; this.r.setPixelRatio(this.ratio); this.r.setSize(w, h, false); this.cam.aspect = w / h; this.cam.updateProjectionMatrix(); }
  sky() {
    const t = tex(1024, (x, s) => { const g = x.createLinearGradient(0, 0, 0, s); g.addColorStop(0, '#5f8fb8'); g.addColorStop(0.32, '#a9c3d6'); g.addColorStop(0.5, '#ead9c2'); g.addColorStop(0.53, '#c9d3da'); g.addColorStop(1, '#c9d3da'); x.fillStyle = g; x.fillRect(0, 0, s, s); for (let i = 0; i < 70; i++) { const cx = Math.random() * s, cy = s * (0.1 + Math.random() * 0.33), r = 30 + Math.random() * 90; for (let k = 0; k < 9; k++) { const X = cx + (Math.random() - 0.5) * r * 2.4, Y = cy + (Math.random() - 0.5) * r * 0.3, R = r * (0.25 + Math.random() * 0.35), q = x.createRadialGradient(X, Y, 0, X, Y, R); q.addColorStop(0, 'rgba(255,250,242,.2)'); q.addColorStop(1, 'rgba(255,250,242,0)'); x.fillStyle = q; x.fillRect(X - R, Y - R, R * 2, R * 2); } } }, false);
    this.dome = new THREE.Mesh(new THREE.SphereGeometry(560, 32, 20), new THREE.MeshBasicMaterial({ map: t, side: THREE.BackSide, fog: false, depthWrite: false, toneMapped: false })); this.dome.renderOrder = -5; this.scene.add(this.dome);
  }
  set(game) {
    if (this.root) { this.root.traverse((o) => { if (o.geometry && o.parent === this.root) o.geometry.dispose(); }); this.scene.remove(this.root); }
    this.g = game; this.root = new THREE.Group(); this.scene.add(this.root); this.people = new Map(); this.cars = new Map(); this.itemMeshes = []; this.fx = []; const w = game.world, R = this.root;
    for (const m of cityMeshes(w.boxes, this.mats)) R.add(m);
    for (const s of w.signs) { const m = new THREE.Mesh(new THREE.PlaneGeometry(s.w, s.h), new THREE.MeshStandardMaterial({ roughness: 0.6, emissiveIntensity: 0.35, emissive: 0xffffff, map: label(s.sub ? [[s.text, 0.5, 0.36], [s.sub, 0.24, 0.78]] : [[s.text, 0.6, 0.53]], { w: Math.min(1024, Math.round(128 * s.w / s.h)), h: 128, bg: hex(s.bg), fg: '#fff6e0', border: s.w > 3 ? '#d9b65c' : null }) })); m.material.emissiveMap = m.material.map; m.position.set(s.x, s.y, s.z); m.rotation.y = s.yaw + Math.PI; R.add(m); }
    // Front doors
    const lg = new Kit().box(1.18, 2.56, 0.07, 0, 1.3, 0, 0xffffff).geo(); this.doors = w.doors.map((d) => { const g = new THREE.Group(), mt = new THREE.MeshStandardMaterial({ color: d.col, roughness: 0.4 }), trim = new THREE.MeshStandardMaterial({ color: 0xd9b65c, roughness: 0.3, metalness: 0.6 }), pane = new THREE.MeshStandardMaterial({ color: 0x9fb8c4, roughness: 0.1 }); const L = [-1, 1].map((q) => { const p = new THREE.Group(), m = new THREE.Mesh(lg, mt); m.position.x = -q * 0.59; m.castShadow = true; const h = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.3, 0.14), trim); h.position.set(-q * 1.05, 1.15, 0); const o = new THREE.Mesh(new THREE.BoxGeometry(0.7, 0.8, 0.08), pane); o.position.set(-q * 0.59, 1.9, 0); p.add(m, h, o); p.position.x = q * 1.2; g.add(p); return p; }); g.position.set(d.x, 0, d.z); g.rotation.y = d.yaw + Math.PI; R.add(g); return { d, L, was: -1 }; });
    // Prison doors and the vault
    this.locks = Object.entries(w.solidDoors).map(([name, d]) => { const b = d.box, k = new Kit(), x = b.x1 - b.x0, z = b.z1 - b.z0, h = b.y1; if (name === 'vault') { k.box(0.4, h, z, 0, h / 2, 0, 0x7b838e).cyl(1, 1, 0.5, 0, 1.4, 0, 0xa9b1bb, 0, 0, Math.PI / 2, 28).cyl(0.12, 0.12, 0.7, 0, 1.4, 0, 0x33383f, 0, 0, Math.PI / 2); for (let i = 0; i < 3; i++) k.box(0.06, 0.9, 0.07, -0.33, 1.4, 0, 0xe0e4e8, i * Math.PI / 3).box(0.06, 0.9, 0.07, 0.33, 1.4, 0, 0xe0e4e8, i * Math.PI / 3); } else { for (let q = -x / 2; q <= x / 2 + 0.01; q += name === 'gate' ? 0.4 : 0.2) k.box(0.05, h, 0.05, q, h / 2, 0, 0x3a3f46); for (const y of [0.15, h * 0.42, h - 0.1]) k.box(x, 0.12, 0.07, 0, y, 0, 0x3a3f46); if (name === 'cell') k.box(0.22, 0.26, 0.12, x / 2 - 0.2, 1.15, 0, 0xc9a227); else k.box(x, 1.2, 0.05, 0, 0.75, 0, 0x4d5660); } const g = new THREE.Group(), m = mesh(k.geo(), PAINTED); g.add(m); const hinge = name === 'vault' ? z / 2 : 0; m.position.z = hinge; g.position.set((b.x0 + b.x1) / 2, 0, (b.z0 + b.z1) / 2 - hinge); R.add(g); return { name, b, g, a: b.off ? 1 : 0, x: g.position.x, w: x }; });
    // Stock, loot and price tags
    const tags = {};
    for (const it of w.items) {
      const i = it.item && ITEMS[it.item], look = it.look && it.look !== 'item' ? it.look : i ? i.look : it.kind === 'pawn' || it.kind === 'garage' ? 'counter' : it.kind === 'wardrobe' ? 'clothes' : it.kind, geo = look !== 'none' && itemGeo(look, i?.col ?? (it.kind === 'wardrobe' ? 0x3a6ea5 : undefined)); if (!geo) continue;
      const m = mesh(geo, PAINTED, false); m.position.set(it.x, it.y, it.z); m.rotation.y = it.yaw; R.add(m); this.itemMeshes.push({ it, m });
      if (it.kind === 'product') { tags[it.item] ??= new THREE.MeshBasicMaterial({ map: label([[i.name, 0.36, 0.3], ['£' + i.price, 0.48, 0.72]], { w: 256, h: 96, bg: '#fffbe8', fg: '#1a1a1a', border: '#c1121f' }) }); const t = new THREE.Mesh(new THREE.PlaneGeometry(0.44, 0.165), tags[it.item]); t.position.set(it.x + Math.sin(it.yaw) * 0.47, 0.88, it.z + Math.cos(it.yaw) * 0.47); t.rotation.y = it.yaw; R.add(t); }
    }
    this.street(w, R); this.beyond(w, R);
    // Spray paint
    const splat = tex(64, (x, s) => { const g = x.createRadialGradient(s / 2, s / 2, 2, s / 2, s / 2, s / 2); g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(0.55, 'rgba(255,255,255,.95)'); g.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = g; x.fillRect(0, 0, s, s); }, false);
    this.paint = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshStandardMaterial({ map: splat, transparent: true, depthWrite: false, roughness: 0.7, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }), MAX_PAINT); this.paint.frustumCulled = false; this.paint.count = 0; this.paint.renderOrder = 2; this.paintN = 0; R.add(this.paint); for (const d of game.paint) this.addPaint(d);
    this.flash = new THREE.PointLight(0xffc36b, 0, 14); this.scene.remove(this.flash); R.add(this.flash); this.handKey = ''; this.camYaw = null;
  }
  street(w, R) {
    const inst = (geo, mat, list, f) => { if (!list.length) return; const m = new THREE.InstancedMesh(geo, mat, list.length), o = new THREE.Object3D(); list.forEach((q, i) => { o.position.set(q.x, 0, q.z); o.rotation.y = 0; o.scale.setScalar(1); if (f) f(o, q, i); o.updateMatrix(); m.setMatrixAt(i, o.matrix); }); m.castShadow = m.receiveShadow = true; m.frustumCulled = false; R.add(m); };
    const F = (t) => w.furniture.filter((q) => q.type === t), red = 0xc1121f;
    const ph = new Kit().box(1, 0.2, 1, 0, 0.1, 0, red).box(1, 0.35, 1, 0, 2.32, 0, red).box(0.8, 0.12, 0.8, 0, 2.54, 0, red).box(0.84, 0.14, 1.01, 0, 2.3, 0, 0xfdf6e3).box(0.92, 1.95, 0.92, 0, 1.2, 0, 0x9fb8c4); for (const a of [-0.45, 0.45]) for (const b of [-0.45, 0.45]) k4(ph, a, b); function k4(k, a, b) { k.box(0.1, 2.2, 0.1, a, 1.2, b, red); } for (let y = 0.5; y < 2.2; y += 0.32) ph.box(0.96, 0.04, 0.96, 0, y, 0, red);
    inst(ph.geo(), PAINTED, F('phone')); inst(new Kit().cyl(0.27, 0.27, 1.25, 0, 0.7, 0, red).cyl(0.3, 0.3, 0.1, 0, 1.36, 0, red).ball(0.28, 0, 1.38, 0, red, 0.45).cyl(0.29, 0.29, 0.14, 0, 0.07, 0, 0x111111).box(0.3, 0.05, 0.06, 0, 1.12, 0.25, 0x111111).box(0.2, 0.26, 0.04, 0, 0.8, 0.26, 0xf5f0e0).geo(), PAINTED, F('post'));
    inst(new Kit().cyl(0.045, 0.07, 4.8, 0, 2.4, 0, 0x1d2126).cyl(0.13, 0.16, 0.5, 0, 0.25, 0, 0x1d2126).box(0.34, 0.45, 0.34, 0, 5.05, 0, 0xffe9b8).box(0.42, 0.08, 0.42, 0, 5.3, 0, 0x1d2126).box(0.5, 0.05, 0.05, 0, 4.4, 0, 0x1d2126).geo(), PAINTED, F('lamp')); inst(new Kit().cyl(0.27, 0.25, 0.95, 0, 0.48, 0, 0x22262b).cyl(0.29, 0.29, 0.06, 0, 0.95, 0, 0xd9b65c).geo(), PAINTED, F('bin'));
    const tr = new Kit().cyl(0.16, 0.3, 3.4, 0, 1.7, 0, 0x7a6a58); for (const [x, y, z, r, c] of [[0, 4.8, 0, 1.7, 0x55803f], [1, 4.2, 0.5, 1.2, 0x64914a], [-1, 4.3, -0.4, 1.3, 0x4b7338], [0.2, 5.8, 0.5, 1.2, 0x6d9c52], [-0.4, 4.1, 1, 1.1, 0x5b8745]]) tr.add(new THREE.IcosahedronGeometry(r, 1), c, x, y, z); inst(tr.geo(), MATTE, w.trees, (o, q, i) => { o.scale.setScalar(q.s); o.rotation.y = i * 1.7; });
  }
  beyond(w, R) { // the river, the big wheel, the bridge and the hazy skyline: scenery you can see but not reach
    const river = new THREE.Mesh(new THREE.PlaneGeometry(900, 130), new THREE.MeshStandardMaterial({ color: 0x5b7480, roughness: 0.18, metalness: 0.35 })); river.rotation.x = -Math.PI / 2; river.position.set(W / 2, -1.4, D + 65.6); R.add(river);
    const land = new THREE.Mesh(new THREE.PlaneGeometry(1100, 900), new THREE.MeshStandardMaterial({ color: 0x8b8f8c, roughness: 1 })); land.rotation.x = -Math.PI / 2; land.position.set(W / 2, -1.8, D / 2); R.add(land);
    const k = new Kit(); let s = 5; const rnd = () => (s = (s * 16807) % 2147483647) / 2147483647, cols = [0x8f979e, 0xa39a8f, 0x7f8b95, 0xb0a698]; for (let i = 0; i < 130; i++) { const side = i % 4, h = 10 + rnd() ** 3 * 75, a = 14 + rnd() * 16, off = 26 + rnd() * 90, x = side < 2 ? rnd() * (W + 200) - 100 : side === 2 ? -off : W + off, z = side === 0 ? -off : side === 1 ? D + 140 + rnd() * 60 : rnd() * (D + 100) - 50; k.box(a, h, a, x, h / 2 - 1.8, z, cols[i % 4]); } R.add(new THREE.Mesh(k.geo(), MATTE));
    const b = new Kit(), bx = 181, st = 0xcfc4ab, bl = 0x4a90b8; for (const z of [D + 42, D + 88]) { b.box(12, 34, 9, bx, 13, z, st); for (const a of [-5, 5]) for (const c of [-3.6, 3.6]) b.box(2, 38, 2, bx + a, 15, z + c, 0xe0d6be).add(new THREE.ConeGeometry(1.7, 5, 4), 0x5d6b73, bx + a, 36.5, z + c, 0, Math.PI / 4); b.add(new THREE.ConeGeometry(6, 9, 4), 0x5d6b73, bx, 34.5, z, 0, Math.PI / 4); } b.box(9, 1, 132, bx, 3, D + 66, bl).box(6, 1.4, 38, bx, 24, D + 65, bl); for (const a of [-4, 4]) { b.box(0.5, 0.7, 44, bx + a, 14, D + 21, bl, 0.62).box(0.5, 0.7, 44, bx + a, 14, D + 109, bl, -0.62); } R.add(mesh(b.geo(), MATTE, false));
    const wh = new Kit(); wh.add(new THREE.TorusGeometry(27, 0.4, 8, 64), 0xf4f6f8).add(new THREE.TorusGeometry(25, 0.18, 6, 64), 0xf4f6f8).cyl(1.2, 1.2, 4, 0, 0, 0, 0xdde2e6, Math.PI / 2); for (let i = 0; i < 24; i++) { const a = i * Math.PI / 12; wh.cyl(0.05, 0.05, 27, Math.cos(a) * 13.5, Math.sin(a) * 13.5, 0, 0xdde2e6, 0, 0, a - Math.PI / 2, 4).ball(1.1, Math.cos(a) * 28.4, Math.sin(a) * 28.4, 0, 0x9fc3d8, 1.3); } this.wheel = new THREE.Mesh(wh.geo(), PAINTED); this.wheel.position.set(70, 31, D + 34); R.add(this.wheel); R.add(new THREE.Mesh(new Kit().cyl(0.6, 0.9, 40, 60, 14, D + 38, 0xe8ecef, 0, 0, -0.42).cyl(0.6, 0.9, 40, 80, 14, D + 38, 0xe8ecef, 0, 0, 0.42).geo(), PAINTED));
    // Clock faces and spire
    const { x, z } = w.clock, face = tex(256, (c, q) => { c.fillStyle = '#c9ad74'; c.fillRect(0, 0, q, q); c.beginPath(); c.arc(q / 2, q / 2, q * 0.46, 0, 7); c.fillStyle = '#fbf5e2'; c.fill(); c.lineWidth = 8; c.strokeStyle = '#1b2a41'; c.stroke(); c.lineCap = 'round'; for (let i = 0; i < 12; i++) { c.save(); c.translate(q / 2, q / 2); c.rotate(i * Math.PI / 6); c.lineWidth = i % 3 ? 4 : 9; c.beginPath(); c.moveTo(0, -q * 0.41); c.lineTo(0, -q * 0.34); c.stroke(); c.restore(); } c.lineWidth = 10; c.beginPath(); c.moveTo(q / 2, q / 2); c.lineTo(q * 0.68, q * 0.34); c.stroke(); c.lineWidth = 7; c.beginPath(); c.moveTo(q / 2, q / 2); c.lineTo(q / 2, q * 0.14); c.stroke(); }, false), fm = new THREE.MeshBasicMaterial({ map: face });
    for (let i = 0; i < 4; i++) { const a = i * Math.PI / 2, m = new THREE.Mesh(new THREE.PlaneGeometry(6.4, 6.4), fm); m.position.set(x + Math.sin(a) * 5.2, 35, z + Math.cos(a) * 5.2); m.rotation.y = a; R.add(m); } R.add(mesh(new Kit().add(new THREE.ConeGeometry(7.2, 13, 4), 0x4d5b57, x, 46.7, z, 0, Math.PI / 4).cyl(0.15, 0.15, 5, x, 55, z, 0xd9b65c).geo()));
  }
  addPaint(d) { const o = this.tmp ??= new THREE.Object3D(); o.position.set(d.x, d.y, d.z); o.rotation.set(d.ny > 0 ? -Math.PI / 2 : d.ny < 0 ? Math.PI / 2 : 0, d.nx ? d.nx * Math.PI / 2 : d.nz < 0 ? Math.PI : 0, 0); o.scale.setScalar(d.s * 2); o.updateMatrix(); const i = this.paintN++ % MAX_PAINT; this.paint.setMatrixAt(i, o.matrix); this.paint.setColorAt(i, new THREE.Color(SPRAY_COLOURS[d.c])); this.paint.count = Math.min(MAX_PAINT, this.paintN); this.paint.instanceMatrix.needsUpdate = true; this.paint.instanceColor.needsUpdate = true; }
  puff(x, y, z, col, n, sp, life, size = 0.06) { if (this.fx.length > 160) return; const g = (this.puffGeo ??= new THREE.BoxGeometry(1, 1, 1)); for (let i = 0; i < n; i++) { const m = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ color: col, transparent: true })); m.position.set(x, y, z); m.scale.setScalar(size); this.root.add(m); this.fx.push({ m, v: [(Math.random() - 0.5) * sp, Math.random() * sp * 0.7, (Math.random() - 0.5) * sp], t: life, life }); } }
  event(e) {
    if (e.type === 'paint') this.addPaint(e.d);
    if (e.type === 'shot') { const q = new THREE.Vector3(e.x, e.y, e.z), t = new THREE.Vector3(e.tx, e.ty, e.tz); if (!e.enemy) { q.set(0.2, -0.16, -0.7).applyMatrix4(this.cam.matrixWorld); this.kick = e.w === 'shotgun' ? 0.09 : 0.035; this.recoil = 1; } this.flash.position.copy(q); this.flash.intensity = 30; const m = new THREE.Mesh(new THREE.BufferGeometry().setFromPoints([q, t]), null); const l = new THREE.Line(m.geometry, new THREE.LineBasicMaterial({ color: 0xffe3a1, transparent: true, opacity: 0.7 })); this.root.add(l); this.fx.push({ m: l, v: [0, 0, 0], t: 0.07, life: 0.07, own: true }); this.puff(q.x, q.y, q.z, 0xffd27a, 2, 1, 0.06, 0.05); }
    if (e.type === 'impact') this.puff(e.tx, e.ty, e.tz, e.soft ? 0xdddddd : 0xcbbfae, 5, 3, 0.35);
    if (e.type === 'crash') { this.puff(e.x, 0.8, e.z, 0xffcf70, 8, 6, 0.45, 0.07); if (this.g.p.veh) this.shake = Math.min(0.5, e.force * 0.02); } if (e.type === 'hurt') this.shake = 0.12; if (e.type === 'swing') this.recoil = -1; if (e.type === 'look') this.camYaw = null;
  }
  frame(dt, look) {
    const g = this.g, p = g.p, t = g.t, cam = this.cam;
    // People
    const seen = new Set();
    for (const n of g.npcs) { const d2 = (n.x - p.x) ** 2 + (n.z - p.z) ** 2; if (d2 > 9025) continue; seen.add(n.id); let m = this.people.get(n.id); if (!m) { m = person(n); this.people.set(n.id, m); this.root.add(m); } m.position.set(n.x, 0.06, n.z); m.rotation.y = n.yaw; const want = n.down ? 1 : 0; m.fall = (m.fall || 0) + (want - (m.fall || 0)) * Math.min(1, dt * 9); m.rotation.x = m.fall * 1.5; if (d2 < 3600) animatePerson(m, n, t, n.role === 'cop' && n.chase && g.wanted >= 3); }
    for (const [id, m] of this.people) if (!seen.has(id)) { this.root.remove(m); this.people.delete(id); }
    // Vehicles
    seen.clear();
    for (const v of g.vehicles) { seen.add(v.id); let m = this.cars.get(v.id); if (m && m.paint !== (v.repaint || 0)) { this.root.remove(m); m = null; } if (!m) { m = car(v); m.paint = v.repaint || 0; this.cars.set(v.id, m); this.root.add(m); } m.position.set(v.x, 0, v.z); m.rotation.y = v.yaw; m.rotation.z = v.type === 'moped' ? -v.steer * Math.min(0.35, Math.abs(v.v) * 0.03) : v.steer * Math.min(0.04, Math.abs(v.v) * 0.002); m.roll = (m.roll || 0) + v.v * dt * 3; for (const w of m.wheels) { w.spin.rotation.x = -m.roll; if (w.front) w.rotation.y = -v.steer * 0.45; } m.driver.visible = !!v.ai && !(v.ai === 'police' && !v.occ) || v === p.veh; if (m.blues) { const on = v.siren && (v.ai === 'police' || v.left), k = Math.floor(t * 7) % 2; m.blues.forEach((b, i) => b.material.color.setHex(on && k === i ? 0x8fc7ff : 0x123a9c)); } if (v.hp < v.s.hp * 0.3 && Math.random() < dt * 9) this.puff(v.x - Math.sin(v.yaw) * v.s.len * 0.4, 1, v.z - Math.cos(v.yaw) * v.s.len * 0.4, 0x55585c, 1, 1.2, 1.2, 0.25); }
    for (const [id, m] of this.cars) if (!seen.has(id)) { this.root.remove(m); this.cars.delete(id); }
    for (const { it, m } of this.itemMeshes) { m.visible = it.readyAt <= t; if (m.visible && (it.kind === 'lockpick' || it.kind === 'keycard')) m.position.y = it.y + 0.05 + Math.sin(t * 3) * 0.03; const near = p.target === it; m.scale.setScalar(near ? 1.12 : 1); }
    for (const q of this.doors) if (q.was !== q.d.open) { q.was = q.d.open; const a = q.d.open * 1.45; q.L[0].rotation.y = a; q.L[1].rotation.y = -a; }
    for (const q of this.locks) { q.a += ((q.b.off ? 1 : 0) - q.a) * Math.min(1, dt * 3); if (q.name === 'vault') q.g.rotation.y = q.a * 1.7 * Math.sign(1); else q.g.position.x = q.x - q.a * (q.w + 0.05); }
    this.wheel.rotation.z = t * 0.02;
    for (const f of this.fx) { f.t -= dt; f.m.position.x += f.v[0] * dt; f.m.position.y += f.v[1] * dt; f.m.position.z += f.v[2] * dt; f.v[1] -= f.own ? 0 : 3 * dt; f.m.material.opacity = Math.max(0, f.t / f.life); if (f.t <= 0) { this.root.remove(f.m); f.m.material.dispose(); if (f.own) f.m.geometry.dispose(); } } this.fx = this.fx.filter((f) => f.t > 0); this.flash.intensity *= Math.exp(-dt * 30);
    // Camera
    this.shake *= Math.exp(-dt * 6); this.kick *= Math.exp(-dt * 12); const sh = () => (Math.random() - 0.5) * this.shake;
    if (p.veh) {
      const v = p.veh, big = v.type === 'bus' ? 13 : v.type === 'van' ? 8 : 6.6, h = v.s.hgt + 0.7; if (this.camYaw === null) this.camYaw = v.yaw; let d = (v.yaw - this.camYaw) % (Math.PI * 2); if (d > Math.PI) d -= Math.PI * 2; if (d < -Math.PI) d += Math.PI * 2; this.camYaw += d * Math.min(1, dt * 5);
      const yaw = this.camYaw + look.orbit, pit = Math.max(-0.1, Math.min(1.1, 0.2 + look.tilt)), dx = Math.sin(yaw) * Math.cos(pit), dy = Math.sin(pit), dz = Math.cos(yaw) * Math.cos(pit), hit = g.col.ray(v.x, h, v.z, dx, dy, dz, big + 0.4), r = Math.max(1.5, hit.t - 0.4); cam.position.set(v.x + dx * r + sh(), h + dy * r + sh(), v.z + dz * r); cam.lookAt(v.x, h - 0.1, v.z); cam.fov = 70 + Math.min(14, Math.abs(v.v) * 0.4);
    } else { this.bob = (this.bob || 0) + p.moving * dt * 1.9; const b = Math.min(1, p.moving / 6) * 0.035; cam.position.set(p.x + sh() * 0.3, p.y + EYE + Math.abs(Math.sin(this.bob)) * b, p.z + sh() * 0.3); cam.rotation.set(p.pitch + this.kick, p.yaw, 0); cam.fov = 74; }
    cam.updateProjectionMatrix();
    const key = p.slot + p.outfit + p.colour; if (key !== this.handKey) { this.handKey = key; if (this.hand) { cam.remove(this.hand); this.hand.geometry.dispose(); } this.hand = new THREE.Mesh(hand(p.slot, OUTFITS[p.outfit], SPRAY_COLOURS[p.colour]), PAINTED); cam.add(this.hand); }
    this.recoil *= Math.exp(-dt * 10); const sw = p.swing > 0 ? Math.sin((p.swing / 0.3) * Math.PI) : 0; this.hand.visible = !p.veh; this.hand.position.set(0.25 - sw * 0.1 + Math.sin(this.bob || 0) * 0.008, -0.27 + (p.reload > 0 ? -0.12 : 0) + Math.abs(Math.cos(this.bob || 0)) * 0.008, -0.62 - sw * 0.3 + Math.max(0, this.recoil) * 0.07); this.hand.rotation.set((p.reload > 0 ? -0.6 : 0) + Math.max(0, this.recoil) * 0.12 - sw * 0.8, 0, 0);
    const S = 4, sx = Math.round(p.x / S) * S, sz = Math.round(p.z / S) * S; this.sun.target.position.set(sx, 0, sz); this.sun.position.set(sx - 55, 78, sz + 62); this.dome.position.copy(cam.position); this.r.render(this.scene, cam);
  }
}
