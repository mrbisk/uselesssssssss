// Every mesh in the game is built here from simple shapes, so there are no downloaded or borrowed assets.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

const C = new THREE.Color();
export class Kit {
  constructor() { this.parts = []; }
  add(g, col, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) {
    g = g.index ? g.toNonIndexed() : g; for (const k of Object.keys(g.attributes)) if (k !== 'position' && k !== 'normal') g.deleteAttribute(k);
    if (rx) g.rotateX(rx); if (ry) g.rotateY(ry); if (rz) g.rotateZ(rz); g.translate(x, y, z);
    C.setHex(col); const n = g.attributes.position.count, a = new Float32Array(n * 3); for (let i = 0; i < n; i++) { a[i * 3] = C.r; a[i * 3 + 1] = C.g; a[i * 3 + 2] = C.b; }
    g.setAttribute('color', new THREE.BufferAttribute(a, 3)); this.parts.push(g); return this;
  }
  box(w, h, d, x, y, z, col, rx, ry, rz) { return this.add(new THREE.BoxGeometry(w, h, d), col, x, y, z, rx, ry, rz); }
  cyl(r0, r1, h, x, y, z, col, rx, ry, rz, n = 12) { return this.add(new THREE.CylinderGeometry(r0, r1, h, n), col, x, y, z, rx, ry, rz); }
  ball(r, x, y, z, col, sy = 1) { const g = new THREE.SphereGeometry(r, 12, 9); g.scale(1, sy, 1); return this.add(g, col, x, y, z); }
  prism(pts, wid, col, y = 0, bevel = 0.06) { // side profile, front of the car to the right
    const s = new THREE.Shape(pts.map(([a, b]) => new THREE.Vector2(a, b))), g = new THREE.ExtrudeGeometry(s, { depth: wid - bevel * 2, bevelEnabled: bevel > 0, bevelSize: bevel, bevelThickness: bevel, bevelSegments: 2 });
    g.translate(0, 0, -(wid - bevel * 2) / 2); g.rotateY(Math.PI / 2); return this.add(g, col, 0, y, 0);
  }
  geo() { return mergeGeometries(this.parts); }
}
export const PAINTED = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.42, metalness: 0.15 });
export const MATTE = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.85 });
export const mesh = (g, m = MATTE, shadow = true) => { const o = new THREE.Mesh(g, m); o.castShadow = shadow; o.receiveShadow = true; return o; };

export function label(lines, { w = 512, h = 128, bg = '#111', fg = '#fff', border = null, font = '"Gill Sans","Gill Sans MT",Calibri,sans-serif' } = {}) {
  const c = document.createElement('canvas'); c.width = w; c.height = h; const x = c.getContext('2d'); x.fillStyle = bg; x.fillRect(0, 0, w, h);
  if (border) { x.strokeStyle = border; x.lineWidth = h * 0.05; x.strokeRect(h * 0.06, h * 0.06, w - h * 0.12, h - h * 0.12); }
  x.fillStyle = fg; x.textAlign = 'center'; x.textBaseline = 'middle';
  lines.forEach(([t, size, y]) => { let s = size * h; x.font = `bold ${s}px ${font}`; const m = x.measureText(t).width; if (m > w * 0.9) { s *= (w * 0.9) / m; x.font = `bold ${s}px ${font}`; } x.fillText(t, w / 2, y * h); });
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t;
}
export const hex = (n) => '#' + n.toString(16).padStart(6, '0');

const SKIN = [0xf1c9a5, 0xd9a074, 0x9c6644, 0x6b4226, 0xe8b996], HAIR = [0x2b1d14, 0x5a3825, 0xb08850, 0x111111, 0x8c8c8c, 0x7a2e1a];
const geoCache = new Map();
const cached = (k, f) => { if (!geoCache.has(k)) geoCache.set(k, f()); return geoCache.get(k); };
export function person(n) {
  const g = new THREE.Group(), cop = n.role === 'cop' || n.police, guard = n.role === 'guard', skin = SKIN[n.skin % 5], hair = HAIR[n.look % 6], top = cop || guard ? 0x141c28 : n.col, legs = n.col === 0xe8731a ? 0xe8731a : cop || guard ? 0x10151d : [0x23303f, 0x3b3a36, 0x4a5a6a][n.look % 3];
  const body = cached(`b${n.role}${cop}${skin}${hair}${top}${n.look}`, () => {
    const k = new Kit(); k.box(0.46, 0.58, 0.26, 0, 1.15, 0, top).box(0.4, 0.12, 0.25, 0, 0.84, 0, legs).cyl(0.07, 0.08, 0.1, 0, 1.47, 0, skin).ball(0.15, 0, 1.64, 0, skin, 1.15);
    k.box(0.03, 0.03, 0.02, -0.055, 1.66, -0.145, 0x111111).box(0.03, 0.03, 0.02, 0.055, 1.66, -0.145, 0x111111).box(0.03, 0.05, 0.04, 0, 1.62, -0.16, skin);
    if (cop) { k.box(0.48, 0.42, 0.28, 0, 1.2, 0, 0xd9ed3a).box(0.485, 0.06, 0.285, 0, 1.12, 0, 0xe8edf0).cyl(0.15, 0.19, 0.2, 0, 1.86, 0, 0x0c1220).ball(0.15, 0, 1.94, 0, 0x0c1220, 0.8).cyl(0.23, 0.23, 0.02, 0, 1.76, 0, 0x0c1220).box(0.07, 0.08, 0.02, 0, 1.86, -0.17, 0xd9dde2); }
    else if (guard) k.cyl(0.19, 0.17, 0.08, 0, 1.8, 0, 0x0c1220).box(0.26, 0.02, 0.12, 0, 1.77, -0.18, 0x0c1220).box(0.08, 0.08, 0.02, -0.12, 1.3, -0.135, 0xc9a227);
    else if (n.look === 3) k.cyl(0.17, 0.18, 0.07, 0, 1.78, 0.01, 0x55606b).box(0.22, 0.02, 0.1, 0, 1.755, -0.17, 0x55606b);
    else { k.ball(0.16, 0, 1.7, 0.025, hair, 0.95); if (n.look % 2) k.box(0.3, 0.26, 0.08, 0, 1.55, 0.13, hair); }
    if (n.role === 'ped' && n.look === 1) k.box(0.32, 0.4, 0.16, 0, 1.18, 0.2, 0x7a3b2e);
    return k.geo();
  });
  const limb = (key, w, l, c1, c2) => cached(`${key}${w}${l}${c1}${c2}`, () => new Kit().box(w, l * 0.82, w, 0, -l * 0.41, 0, c1).box(w * 0.95, l * 0.18, w * (key === 'leg' ? 1.7 : 0.95), 0, -l * 0.91, key === 'leg' ? -w * 0.35 : 0, c2).geo());
  g.add(mesh(body)); g.limbs = [];
  for (const [x, y, k, w, l, c1, c2] of [[-0.29, 1.4, 'arm', 0.12, 0.62, top, skin], [0.29, 1.4, 'arm', 0.12, 0.62, top, skin], [-0.12, 0.82, 'leg', 0.16, 0.82, legs, 0x16181c], [0.12, 0.82, 'leg', 0.16, 0.82, legs, 0x16181c]]) { const m = mesh(limb(k, w, l, c1, c2)); m.position.set(x, y, 0); g.add(m); g.limbs.push(m); }
  return g;
}
export function animatePerson(g, n, t, armed) {
  const s = Math.min(1, n.speed / 3), a = Math.sin(t * (5 + n.speed * 1.4) + n.id) * 0.75 * s, L = g.limbs;
  L[2].rotation.x = a; L[3].rotation.x = -a; L[0].rotation.x = -a; L[1].rotation.x = a; L[0].rotation.z = L[1].rotation.z = 0;
  if (n.scared > 0 && n.role === 'keeper') { L[0].rotation.x = L[1].rotation.x = 2.9; L[0].rotation.z = -0.25; L[1].rotation.z = 0.25; }
  if (armed) { L[0].rotation.x = 1.35; L[1].rotation.x = 1.45; }
}

const PLATES = ['LDN 26R', 'BL51 OKE', 'T3 ACUP', 'GR33 NWH', 'CH1 PPY', 'BU55 LDN', 'R4 INY', 'QU3 UED'];
let plateTex = null;
const wheel = () => cached('wheel', () => new Kit().cyl(0.33, 0.33, 0.22, 0, 0, 0, 0x15161a, 0, 0, Math.PI / 2, 16).cyl(0.2, 0.2, 0.24, 0, 0, 0, 0xb8bcc2, 0, 0, Math.PI / 2, 10).cyl(0.06, 0.06, 0.26, 0, 0, 0, 0x555555, 0, 0, Math.PI / 2, 6).geo());
export function car(v) {
  const g = new THREE.Group(), s = v.s, L = s.len / 2, w = s.wid, k = new Kit(), col = v.col, glass = 0x1a242d, dark = 0x17191d; let wheels = [[-L * 0.62, 1], [L * 0.6, 1]], wr = 1;
  const lights = (y, fx, rx, hw = w / 2 - 0.25) => { for (const q of [-1, 1]) { k.ball(0.13, q * hw, y, -fx, 0xfff7dd, 0.8); k.box(0.24, 0.13, 0.06, q * hw, y + 0.02, rx, 0xc1121f); } };
  if (v.type === 'cab') {
    k.prism([[-L + 0.1, 0.32], [L - 0.1, 0.32], [L - 0.05, 0.78], [L - 0.25, 0.98], [0.95, 1.05], [-L + 0.25, 1.05], [-L + 0.05, 0.8]], w, col);
    k.prism([[-L + 0.35, 1.05], [0.95, 1.05], [0.5, 1.66], [-L + 0.75, 1.68]], w - 0.16, glass); k.prism([[-L + 0.55, 1.62], [0.62, 1.62], [0.45, 1.78], [-L + 0.8, 1.8]], w - 0.14, col, 0, 0.05);
    for (const z of [-0.55, 0.45]) k.box(w - 0.08, 0.62, 0.09, 0, 1.35, z, col); k.box(0.62, 0.17, 0.22, 0, 1.9, -0.25, 0xffb020); k.box(0.8, 0.42, 0.06, 0, 0.72, -L + 0.02, 0xc4c8cc); for (let i = -3; i < 4; i++) k.box(0.03, 0.38, 0.03, i * 0.1, 0.72, -L - 0.02, 0x55595e); lights(0.76, L - 0.02, L - 0.03);
  } else if (v.type === 'bus') {
    k.box(w, 4, s.len - 0.1, 0, 2.3, 0, col); k.box(w + 0.02, 0.85, s.len - 1, 0, 1.85, 0, glass); k.box(w + 0.02, 0.8, s.len - 1, 0, 3.4, 0, glass); k.box(w - 0.3, 1.25, 0.05, 0, 1.75, -L + 0.03, glass); k.box(w - 0.3, 0.9, 0.05, 0, 3.4, -L + 0.03, glass); k.box(w - 0.3, 0.8, 0.05, 0, 3.4, L - 0.03, glass);
    for (let z = -L + 1.5; z < L - 1; z += 1.5) k.box(w + 0.04, 3, 0.1, 0, 2.6, z, col); k.box(w + 0.03, 0.1, s.len - 0.08, 0, 2.62, 0, 0xf2e8cf); k.box(0.04, 2, 1.1, -w / 2 - 0.01, 1.4, -L + 1.2, 0x2a3440); k.box(w - 0.1, 0.12, s.len - 0.3, 0, 4.32, 0, 0xe9e4d8);
    for (const [t, z, r] of [[label([['11  LONDON RUN', 0.6, 0.52]], { w: 512, h: 96, bg: '#111', fg: '#ffd60a' }), -L - 0.005, Math.PI], [label([['MIND THE COPS', 0.6, 0.52]], { w: 512, h: 96, bg: '#0f2f6b' }), L + 0.005, 0]]) { const m = new THREE.Mesh(new THREE.PlaneGeometry(1.8, 0.34), new THREE.MeshBasicMaterial({ map: t })); m.position.set(0, 2.62, z); m.rotation.y = r; g.add(m); }
    lights(0.75, L - 0.05, L - 0.03); wheels = [[-L * 0.66, 1], [L * 0.5, 1]]; wr = 1.45;
  } else if (v.type === 'van') {
    k.prism([[-L + 0.05, 0.35], [L - 0.05, 0.35], [L, 0.85], [L - 0.3, 1.12], [1.35, 1.25], [0.95, 2.2], [-L + 0.05, 2.25]], w, col); k.prism([[0.95, 1.25], [1.5, 1.25], [1.12, 2.05], [0.95, 2.05]], w + 0.02, glass, 0, 0.01); k.box(w - 0.3, 0.8, 0.05, 0, 1.68, -1.3, glass, 0.42); k.box(w + 0.01, 0.12, s.len - 0.4, 0, 0.6, 0, dark); k.box(0.03, 1.5, 0.03, 0, 1.4, L - 0.02, 0x999999); lights(0.85, L - 0.04, L - 0.03);
  } else if (v.type === 'moped') {
    k.box(0.3, 0.12, 0.9, 0, 0.4, 0.05, col).box(0.3, 0.4, 0.7, 0, 0.62, 0.5, col).box(0.28, 0.1, 0.65, 0, 0.85, 0.4, 0x1a1a1a).box(0.36, 0.65, 0.08, 0, 0.7, -0.5, col, -0.2).cyl(0.03, 0.03, 0.7, 0, 1.05, -0.5, 0x333333, 0, 0, Math.PI / 2).box(0.5, 0.46, 0.46, 0, 1.12, 0.82, 0x14213d).ball(0.1, 0, 0.92, -0.58, 0xfff7dd); wheels = [[-0.66, 0], [0.62, 0]]; wr = 0.85;
  } else {
    const sport = v.type === 'sport', hatch = v.type === 'hatch', h = s.hgt, m = sport ? 0.72 : 0.86, tail = hatch ? -L + 0.12 : -L + 0.75;
    k.prism([[-L + 0.08, 0.3], [L - 0.12, 0.3], [L - 0.04, 0.55], [L - 0.2, m - 0.12], [0.85, m], [-L + 0.15, m + 0.02], [-L + 0.03, 0.6]], w, col);
    k.prism([[tail, m], [0.95, m], [0.25, h - 0.06], [tail + (hatch ? 0.25 : 0.75), h - 0.06]], w - 0.2, glass); k.prism([[tail + 0.35, h - 0.1], [0.3, h - 0.1], [0.15, h], [tail + (hatch ? 0.4 : 0.85), h]], w - 0.2, col, 0, 0.04);
    k.box(w - 0.14, h - m - 0.05, 0.08, 0, (h + m) / 2 - 0.02, -0.02 + (hatch ? 0.15 : 0.1), col); k.box(w - 0.5, 0.16, 0.05, 0, 0.5, -L + 0.03, dark); lights(m - 0.22, L - 0.12, L - 0.04);
    for (const q of [-1, 1]) k.box(0.16, 0.12, 0.1, q * (w / 2 + 0.05), m + 0.08, -0.55, col);
    if (sport) k.box(w - 0.2, 0.05, 0.3, 0, m + 0.2, L - 0.25, col).box(0.05, 0.2, 0.1, -0.6, m + 0.1, L - 0.25, dark).box(0.05, 0.2, 0.1, 0.6, m + 0.1, L - 0.25, dark);
    if (v.type === 'police') { for (const q of [-1, 1]) for (let i = 0; i < 8; i++) for (let j = 0; j < 2; j++) k.box(0.02, 0.19, 0.46, q * (w / 2 + 0.005), 0.46 + j * 0.19, -1.72 + i * 0.47, (i + j) % 2 ? 0x123c8c : 0xd9ed3a); k.box(1.2, 0.05, 0.3, 0, h + 0.03, 0.2, dark); }
  }
  k.box(w - 0.1, 0.16, s.len - 0.5, 0, 0.3, 0, dark); g.add(mesh(k.geo(), PAINTED));
  g.wheels = [];
  for (const [z, two] of wheels) for (const q of two ? [-1, 1] : [0]) { const p = new THREE.Group(), m = mesh(wheel()); m.scale.setScalar(wr); p.add(m); p.position.set(q * (w / 2 - 0.1), 0.33 * wr, z); p.front = z < 0; p.spin = m; g.add(p); g.wheels.push(p); }
  // White plate on the front, yellow on the back
  if (!plateTex) plateTex = PLATES.map((t) => ['#f7f7f2', '#ffd60a'].map((bg) => new THREE.MeshBasicMaterial({ map: label([[t, 0.7, 0.54]], { w: 256, h: 56, bg, fg: '#111' }) })));
  const pl = plateTex[v.id % PLATES.length]; if (v.type !== 'moped') for (const [i, z, r] of [[0, -L - 0.035, Math.PI], [1, L + 0.03, 0]]) { const m = new THREE.Mesh(new THREE.PlaneGeometry(0.52, 0.12), pl[i]); m.position.set(0, 0.42, z); m.rotation.y = r; g.add(m); }
  if (v.type === 'police') { g.blues = [-0.35, 0.35].map((x) => { const m = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.12, 0.24), new THREE.MeshBasicMaterial({ color: 0x1d4ed8 })); m.position.set(x, s.hgt + 0.11, 0.2); g.add(m); return m; }); }
  const d = new Kit().ball(0.14, 0, 0.62, 0, SKIN[v.id % 5], 1.1).box(0.42, 0.5, 0.24, 0, 0.22, 0, 0x2f3e50).geo(); g.driver = mesh(d); g.driver.position.set(v.type === 'moped' ? 0 : 0.4, v.type === 'bus' ? 1.2 : v.type === 'moped' ? 0.92 : v.type === 'van' ? 1.05 : s.hgt - 0.95, v.type === 'bus' ? -L + 0.9 : v.type === 'van' ? -0.6 : v.type === 'moped' ? 0.25 : 0); g.add(g.driver);
  return g;
}

export function gun(k, kind) {
  const m = 0x24272c, wd = 0x6b4226;
  if (kind === 'pistol') k.box(0.035, 0.05, 0.2, 0, 0.03, -0.05, m).box(0.032, 0.11, 0.045, 0, -0.04, 0.03, 0x15171a, 0.2).box(0.01, 0.02, 0.03, 0, -0.01, -0.03, m);
  if (kind === 'smg') k.box(0.045, 0.075, 0.34, 0, 0.03, -0.08, m).cyl(0.014, 0.014, 0.14, 0, 0.035, -0.31, 0x111111, Math.PI / 2).box(0.03, 0.18, 0.045, 0, -0.08, -0.12, 0x15171a).box(0.034, 0.1, 0.045, 0, -0.05, 0.06, 0x15171a, 0.2).box(0.03, 0.05, 0.16, 0, 0.02, 0.17, m);
  if (kind === 'shotgun') k.cyl(0.016, 0.016, 0.62, -0.017, 0.045, -0.3, 0x2f3237, Math.PI / 2).cyl(0.016, 0.016, 0.62, 0.017, 0.045, -0.3, 0x2f3237, Math.PI / 2).box(0.05, 0.05, 0.24, 0, 0.01, -0.22, wd).box(0.045, 0.08, 0.14, 0, 0.02, 0.03, 0x8a8f96).box(0.042, 0.09, 0.26, 0, -0.03, 0.2, wd, -0.2);
  if (kind === 'rifle') k.box(0.05, 0.08, 0.4, 0, 0.03, -0.06, 0x2d3a2f).cyl(0.012, 0.012, 0.36, 0, 0.04, -0.42, 0x111111, Math.PI / 2).box(0.035, 0.17, 0.06, 0, -0.07, -0.1, 0x15171a, -0.2).box(0.034, 0.1, 0.045, 0, -0.05, 0.08, 0x15171a, 0.2).box(0.045, 0.09, 0.2, 0, 0.0, 0.23, 0x2d3a2f).cyl(0.022, 0.022, 0.15, 0, 0.1, -0.06, 0x111111, Math.PI / 2);
  return k;
}
export function itemGeo(look, col = 0xffffff) {
  return cached('i' + look + col, () => {
    const k = new Kit(), red = 0xd62828;
    switch (look) {
      case 'pistol': case 'smg': case 'shotgun': case 'rifle': gun(k, look); { const g = k.geo(); g.rotateY(Math.PI / 2); g.scale(1.25, 1.25, 1.25); g.translate(0, 0.05, 0); return g; }
      case 'ammo': k.box(0.24, 0.14, 0.16, 0, 0, 0, col).box(0.245, 0.04, 0.165, 0, 0.02, 0, 0xf1e9d2); break;
      case 'vest': k.box(0.4, 0.44, 0.14, 0, 0.12, 0, col).box(0.1, 0.12, 0.13, -0.13, 0.38, 0, col).box(0.1, 0.12, 0.13, 0.13, 0.38, 0, col).box(0.3, 0.07, 0.16, 0, 0.18, 0, 0x5a636e); break;
      case 'med': k.cyl(0.07, 0.07, 0.12, -0.08, 0, 0, col).cyl(0.07, 0.07, 0.12, 0.09, 0, 0, col).box(0.05, 0.015, 0.03, 0.09, 0.065, 0, red); break;
      case 'bottle': k.cyl(0.055, 0.055, 0.15, 0, 0, 0, col).cyl(0.045, 0.045, 0.05, 0, 0.1, 0, 0xffffff).cyl(0.057, 0.057, 0.06, 0, 0, 0, 0xffffff); break;
      case 'kit': k.box(0.34, 0.24, 0.14, 0, 0.04, 0, 0xffffff).box(0.16, 0.05, 0.15, 0, 0.04, 0, 0x1b9e5a).box(0.05, 0.16, 0.15, 0, 0.04, 0, 0x1b9e5a).box(0.12, 0.03, 0.04, 0, 0.18, 0, 0x777777); break;
      case 'bat': k.box(0.1, 0.05, 0.5, 0, 0, 0, 0xe0c08a, 0, Math.PI / 2).cyl(0.02, 0.02, 0.26, 0.37, 0, 0, 0x222222, 0, 0, Math.PI / 2); break;
      case 'crowbar': k.cyl(0.016, 0.016, 0.55, 0, 0, 0, red, 0, 0, Math.PI / 2).box(0.03, 0.1, 0.03, 0.27, 0.04, 0, red); break;
      case 'drill': k.box(0.24, 0.12, 0.1, 0, 0.08, 0, 0xf2a900).box(0.07, 0.18, 0.08, 0.06, -0.02, 0, 0x222222).cyl(0.02, 0.008, 0.22, -0.22, 0.08, 0, 0x9aa0a6, 0, 0, Math.PI / 2); break;
      case 'spray': k.cyl(0.045, 0.045, 0.18, 0, 0.02, 0, col).cyl(0.03, 0.045, 0.03, 0, 0.125, 0, 0xcccccc).cyl(0.015, 0.015, 0.03, 0, 0.155, 0, 0xffffff); break;
      case 'food': k.box(0.22, 0.09, 0.15, 0, -0.03, 0, 0xf4efe4).box(0.18, 0.06, 0.12, 0, 0.03, 0, col); break;
      case 'cup': k.cyl(0.055, 0.045, 0.14, 0, 0, 0, col).cyl(0.05, 0.05, 0.01, 0, 0.072, 0, 0x7a4b2a); break;
      case 'clothes': k.box(0.34, 0.08, 0.26, 0, -0.02, 0, col).box(0.32, 0.07, 0.25, 0, 0.05, 0, col).box(0.1, 0.02, 0.1, 0, 0.09, -0.05, 0xf2f2f2); break;
      case 'till': k.box(0.42, 0.18, 0.36, 0, 0, 0, 0x23272e).box(0.34, 0.2, 0.05, 0, 0.18, 0.08, 0x3b4350, -0.3).box(0.28, 0.12, 0.052, 0, 0.19, 0.075, 0x9ad9c0, -0.3); break;
      case 'cash': for (let i = 0; i < 8; i++) k.box(0.2, 0.07, 0.11, (i % 4) * 0.23 - 0.34, ((i / 4) | 0) * 0.075 - 0.08, 0, 0xb08bd1).box(0.05, 0.072, 0.112, (i % 4) * 0.23 - 0.34, ((i / 4) | 0) * 0.075 - 0.08, 0, 0xffffff); break;
      case 'gold': for (let i = 0; i < 6; i++) k.box(0.3, 0.09, 0.14, (i % 3) * 0.33 - 0.33, ((i / 3) | 0) * 0.095 - 0.08, 0, 0xffc93c); break;
      case 'jewel': for (let i = 0; i < 5; i++) k.add(new THREE.OctahedronGeometry(0.07), [0x4cc9f0, 0xf72585, 0x80ed99, 0xffd60a, 0xffffff][i], i * 0.24 - 0.48, 0, (i % 2) * 0.14 - 0.07); k.box(1.4, 0.03, 0.8, 0, -0.08, 0, 0x5a189a); break;
      case 'jar': k.box(0.3, 0.16, 0.2, 0, 0, 0, 0x9c6b3f).box(0.31, 0.03, 0.21, 0, 0.08, 0, 0xd9a566); break;
      case 'keycard': k.box(0.2, 0.012, 0.13, 0, 0, 0, 0xf4f4f4).box(0.2, 0.014, 0.04, 0, 0, -0.03, 0x1d63b8); break;
      case 'lockpick': k.box(0.24, 0.02, 0.02, 0, 0, 0, 0xe0e4e8).box(0.02, 0.02, 0.05, -0.11, 0, 0.02, 0xe0e4e8).box(0.08, 0.03, 0.04, 0.12, 0, 0, 0xffb703); break;
      case 'counter': k.box(0.3, 0.02, 0.2, 0, 0, 0, 0xf2e8cf); break;
    }
    return k.parts.length ? k.geo() : null;
  });
}
export function hand(slot, sleeve, paintCol) { // what you hold in first person
  const k = new Kit(), arm = (x, z = 0.18, y = -0.02) => k.cyl(0.048, 0.062, 0.42, x, y - 0.045, z + 0.12, sleeve, Math.PI / 2 + 0.12).cyl(0.036, 0.04, 0.08, x, y - 0.015, z - 0.08, 0xe0ac82, Math.PI / 2).add(new THREE.SphereGeometry(0.052, 12, 9), 0xe0ac82, x, y, z - 0.14);
  if (slot === 'fists') { arm(0); arm(-0.5); } else arm(0);
  if (slot === 'bat') k.box(0.1, 0.55, 0.05, 0, 0.42, 0.06, 0xe0c08a, -0.25).cyl(0.02, 0.02, 0.28, 0, 0.05, 0.1, 0x222222, -0.25);
  if (slot === 'spray') k.cyl(0.036, 0.036, 0.17, 0, 0.08, 0.07, paintCol).cyl(0.02, 0.034, 0.03, 0, 0.18, 0.07, 0xdddddd).cyl(0.012, 0.012, 0.025, 0, 0.205, 0.07, 0xffffff);
  const g = k.geo(); if (!['pistol', 'smg', 'shotgun', 'rifle'].includes(slot)) return g;
  const q = gun(new Kit(), slot).geo(); q.translate(0, 0.06, 0.03); return mergeGeometries([g, q]);
}
