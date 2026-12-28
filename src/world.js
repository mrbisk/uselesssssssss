// The map: blocks, streets, prison, shops and everything you can pick up. Pure data, no drawing.
import { SHOPS } from './catalog.js';
import { Colliders } from './physics.js';

export const BLOCK = 44, ROAD = 14, PITCH = 58, COLS = 5, ROWS = 4;
export const W = COLS * PITCH + ROAD, D = ROWS * PITCH + ROAD;
export const blockAt = (c, r) => ({ x0: ROAD + c * PITCH, z0: ROAD + r * PITCH, x1: ROAD + c * PITCH + BLOCK, z1: ROAD + r * PITCH + BLOCK });
export const CELL_RECT = { x0: 30, z0: 17, x1: 36, z1: 23.1 };
export const PRISON = { x0: 17, z0: 17, x1: 55, z1: 55 };
export const SPAWN = { x: 33, z: 19.6, yaw: Math.PI };

const PLAN = [
  ['PRISON', ['house', 'corner', 'clothes', 'guns'], ['pharmacy', 'house', 'pub', 'garage'], ['tube', 'house', 'cafe', 'office'], ['pawn', 'house', 'corner', 'hardware']],
  [['house', 'tube', 'house', 'chippy'], ['jeweller', 'office', 'pharmacy', 'house'], 'PARK', ['guns', 'office', 'pub', 'house'], ['house', 'office', 'cafe', 'house']],
  [['hardware', 'house', 'pawn', 'house'], ['office', 'corner', 'house', 'office'], 'BANK', ['office', 'police', 'jeweller', 'office'], ['chippy', 'house', 'house', 'pharmacy']],
  [['garage', 'house', 'office', 'pub'], ['house', 'clothes', 'guns', 'house'], ['office', 'house', 'tube', 'office'], 'SQUARE', ['house', 'corner', 'house', 'office']],
];
const BRICKS = [0xa5573f, 0x8f4a38, 0xb98a5e, 0xc2a27a, 0x7d4437, 0xd8cfbd];

export function rng(seed) {
  return () => { seed = (seed + 0x6d2b79f5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}

export function buildWorld() {
  const rnd = rng(1851), col = new Colliders();
  const w = { boxes: [], col, buildings: [], doors: [], items: [], signs: [], keepers: [], lamps: [], trees: [], stations: [], parked: [], furniture: [], solidDoors: {} };
  const used = {};
  const box = (x0, y0, z0, x1, y1, z1, mat, c, o = {}) => {
    const b = { x0, y0, z0, x1, y1, z1, mat, col: c, ...o };
    if (mat !== 'none') w.boxes.push(b);
    if (o.solid !== false) col.add(b);
    return b;
  };
  const item = (o) => { const it = { id: w.items.length, readyAt: 0, hold: 0, yaw: 0, ...o }; w.items.push(it); return it; };

  // Ground
  box(0, -0.4, 0, W, -0.02, D, 'road', 0x74787f, { solid: false });
  for (let i = 0; i <= COLS; i++) for (let z = 1; z < D; z += 5) {
    const x = i * PITCH + 7, k = z % PITCH; if (k > 15 && k < 56) box(x - 0.08, -0.02, z, x + 0.08, 0.02, z + 2.4, 'plain', 0xe8e8e0, { solid: false });
  }
  for (let j = 0; j <= ROWS; j++) for (let x = 1; x < W; x += 5) {
    const z = j * PITCH + 7, k = x % PITCH; if (k > 15 && k < 56) box(x, -0.02, z - 0.08, x + 2.4, 0.02, z + 0.08, 'plain', 0xe8e8e0, { solid: false });
  }
  for (let c = 0; c < COLS; c++) for (let r = 0; r < ROWS; r++) {
    const b = blockAt(c, r);
    box(b.x0, -0.3, b.z0, b.x1, 0.06, b.z1, 'paving', 0xb4b0a8, { solid: false });
    for (const o of [0.3, 0.55]) { // double yellow lines
      box(b.x0 + 3, -0.02, b.z0 - o - 0.1, b.x1 - 3, 0.02, b.z0 - o, 'plain', 0xe0b400, { solid: false });
      box(b.x0 + 3, -0.02, b.z1 + o, b.x1 - 3, 0.02, b.z1 + o + 0.1, 'plain', 0xe0b400, { solid: false });
    }
    if ((c + r) % 2) for (let k = 0; k < 7; k++) box(b.x0 + 5, -0.02, b.z1 + 0.6 + k * 1.9, b.x0 + 8, 0.02, b.z1 + 1.6 + k * 1.9, 'plain', 0xf0f0ea, { solid: false });
  }
  // Edge of the map: brick railway walls and the river embankment
  box(-0.6, 0, -0.6, 0, 4, D, 'brick', 0x7d5a48); box(W, 0, -0.6, W + 0.6, 4, D, 'brick', 0x7d5a48); box(-0.6, 0, -0.6, W + 0.6, 4, 0, 'brick', 0x7d5a48);
  box(-0.6, 0, D, W + 0.6, 1.1, D + 0.6, 'stone', 0xbdb7aa); box(-0.6, 0, D, W + 0.6, 12, D + 0.6, 'none', 0, { noRay: true });

  function building({ x0, z0, w: bw, d: bd, h, face, type, mat = 'brick', colour }) {
    const shop = SHOPS[type], n = (used[type] = (used[type] ?? -1) + 1), name = shop.names[n % shop.names.length];
    const B = { id: w.buildings.length, type, name, x0, z0, x1: x0 + bw, z1: z0 + bd, h, face, col: shop.col };
    w.buildings.push(B);
    const R = (u0, v0, u1, v1) => face === 's' ? [x0 + u0, z0 + bd - v1, x0 + u1, z0 + bd - v0] : [x0 + bw - u1, z0 + v0, x0 + bw - u0, z0 + v1];
    const P = (u, v) => face === 's' ? { x: x0 + u, z: z0 + bd - v } : { x: x0 + bw - u, z: z0 + v };
    const yaw = face === 's' ? Math.PI : 0; // facing the street
    const lb = (u0, v0, u1, v1, y0, y1, m, c, o) => { const r = R(u0, v0, u1, v1); return box(r[0], y0, r[1], r[2], y1, r[3], m, c, { b: B.id, ...o }); };
    const it = (kind, u, v, y, o = {}) => { const p = P(u, v); return item({ kind, x: p.x, z: p.z, y, b: B.id, yaw, ...o }); };
    const T = 0.3, mid = bw / 2, walls = [0xe9e2d2, 0xd7dfe2, 0xe6d8c3, 0xd9e2d3][B.id % 4];
    // Shell
    lb(0, 0, T, bd, 0, 4, mat, colour); lb(bw - T, 0, bw, bd, 0, 4, mat, colour); lb(T, bd - T, bw - T, bd, 0, 4, mat, colour);
    for (const [a, b] of [[T, mid - 1.2], [mid + 1.2, bw - T]]) {
      const front = shop.label ? shop.col : colour, fm = shop.label ? 'plain' : mat;
      lb(a, 0, b, T, 0, 0.7, fm, front); lb(a, 0, b, T, 2.9, 4, fm, front);
      lb(a, 0, a + 0.7, T, 0.7, 2.9, fm, front); lb(b - 0.7, 0, b, T, 0.7, 2.9, fm, front);
      lb(a + 0.7, 0.1, b - 0.7, 0.2, 0.7, 2.9, 'glass', 0xbfd8e6);
    }
    lb(mid - 1.2, 0, mid + 1.2, T, 2.6, 4, shop.label ? 'plain' : mat, shop.label ? shop.col : colour);
    lb(0, 0, bw, bd, 4, h, mat, colour);
    lb(T, T, bw - T, bd - T, 3.94, 4, 'plain', 0xf5f3ee, { solid: false });
    lb(T, T, bw - T, bd - T, 0, 0.09, type === 'pharmacy' || type === 'chippy' ? 'tile' : 'wood', type === 'pharmacy' ? 0xf2f6f5 : 0xb58a5c, { solid: false });
    lb(T, T, T + 0.03, bd - T, 0, 4, 'plain', walls, { solid: false }); lb(bw - T - 0.03, T, bw - T, bd - T, 0, 4, 'plain', walls, { solid: false }); lb(T, bd - T - 0.03, bw - T, bd - T, 0, 4, 'plain', walls, { solid: false });
    lb(-0.12, -0.12, bw + 0.12, bd + 0.12, 4, 4.25, 'plain', 0xe6dfd0, { solid: false });
    lb(-0.15, -0.15, bw + 0.15, bd + 0.15, h - 0.3, h + 0.25, 'plain', 0xe6dfd0, { solid: false });
    for (const u of [bw * 0.2, bw * 0.75]) lb(u, bd * 0.4, u + 1.2, bd * 0.4 + 0.8, h, h + 1.6, 'brick', 0x7d4437, { solid: false });
    for (let y = 5; y + 2 < h; y += 3) {
      for (let u = 1.4; u + 1.3 < bw; u += 3) { lb(u, -0.05, u + 1.3, 0.02, y, y + 1.8, 'win', 0xffffff, { solid: false }); lb(u, bd - 0.02, u + 1.3, bd + 0.05, y, y + 1.8, 'win', 0xffffff, { solid: false }); }
      for (let v = 1.8; v + 1.3 < bd; v += 3.6) { lb(-0.05, v, 0.02, v + 1.3, y, y + 1.8, 'win', 0xffffff, { solid: false }); lb(bw - 0.02, v, bw + 0.05, v + 1.3, y, y + 1.8, 'win', 0xffffff, { solid: false }); }
    }
    for (const u of [bw * 0.3, bw * 0.7]) lb(u - 0.8, bd * 0.5 - 0.15, u + 0.8, bd * 0.5 + 0.15, 3.86, 3.95, 'glow', 0xfff1d0, { solid: false });
    // Front door: opens by itself for anyone who walks up. Only cars and bullets are stopped while it is shut.
    const c = P(mid, 0.15), dr = R(mid - 1.2, 0.05, mid + 1.2, 0.25);
    w.doors.push({ x: c.x, z: c.z, yaw, open: 0, b: B.id, col: shop.label ? shop.col : [0x9b2226, 0x14213d, 0x1f4d36, 0x111111][B.id % 4],
      box: col.add({ x0: dr[0], z0: dr[1], x1: dr[2], z1: dr[3], y0: 0, y1: 2.6, vehOnly: true }) });
    B.door = P(mid, -1); B.inside = P(mid, 2);
    if (shop.label) { const s = P(mid, -0.03); w.signs.push({ x: s.x, y: 3.42, z: s.z, yaw, w: Math.min(bw - 1, 13), h: 0.95, text: name, sub: shop.label, bg: shop.col }); }

    const shelf = (u0, u1, v0, v1, c1 = 0x8b6b4a) => { lb(u0, v0, u1, v1, 0, 1, 'wood', c1); };
    const stock = (u, v0, v1, side) => { // decorative packets on the upper shelf
      lb(side < 0 ? T : bw - T - 0.45, v0, side < 0 ? T + 0.45 : bw - T, v1, 1.95, 2.02, 'wood', 0x8b6b4a, { solid: false });
      for (let v = v0 + 0.15; v < v1 - 0.3; v += 0.42) { const c2 = [0xd1495b, 0xedae49, 0x00798c, 0x66a182, 0xf4f1de][Math.floor(rnd() * 5)]; lb(u - 0.13, v, u + 0.13, v + 0.28, 2.02, 2.2 + rnd() * 0.25, 'plain', c2, { solid: false }); }
    };
    const table = (u, v, s = 0.6, c1 = 0x6b4a2f) => { lb(u - s, v - s, u + s, v + s, 0.7, 0.8, 'wood', c1); lb(u - 0.08, v - 0.08, u + 0.08, v + 0.08, 0, 0.7, 'plain', 0x333333); };
    const sells = shop.sells;
    if (shop.till) {
      lb(5, 13, 13, 13.9, 0, 1.1, 'wood', 0x9a7450); lb(4.9, 12.9, 13.1, 14, 1.1, 1.16, 'plain', 0xe8e0d0, { solid: false });
      it('till', 9, 13.4, 1.3, { hold: 2.5, amount: shop.till });
      const k = P(9, 15.3); w.keepers.push({ x: k.x, z: k.z, yaw, b: B.id, col: shop.col });
      lb(4, bd - 0.75, 14, bd - T, 0, 2.6, 'wood', 0x8d6a48);
      if (type === 'guns') ['rifle', 'shotgun', 'smg', 'pistol', 'shotgun', 'rifle'].forEach((s, i) => it('decor', 5.4 + (i % 3) * 3.6, bd - 0.85, i < 3 ? 2.2 : 1.6, { item: s }));
      else for (let u = 4.3; u < 13.6; u += 0.5) for (const y of [1.2, 1.9]) lb(u, bd - 0.8, u + 0.3, bd - 0.72, y, y + 0.4, 'plain', [0xd1495b, 0xedae49, 0x00798c, 0xf4f1de][Math.floor(rnd() * 4)], { solid: false });
    }
    if (sells.length && type !== 'tower') {
      shelf(T, 1.2, 3, 12.6); shelf(bw - 1.2, bw - T, 3, 12.6); stock(T + 0.22, 3, 12.6, -1); stock(bw - T - 0.22, 3, 12.6, 1);
      sells.forEach((s, i) => it('product', i % 2 ? bw - 0.75 : 0.75, 3.9 + Math.floor(i / 2) * 1.9, 1.18, { item: s, yaw: yaw + (i % 2 ? 1 : -1) * Math.PI / 2 }));
    }
    if (type === 'pub' || type === 'cafe' || type === 'chippy') for (const [u, v] of [[5, 5], [12.5, 5], [5, 9], [12.5, 9]]) { table(u, v); lb(u - 1.2, v - 0.25, u - 0.8, v + 0.25, 0, 0.48, 'wood', 0x5b3b22); lb(u + 0.8, v - 0.25, u + 1.2, v + 0.25, 0, 0.48, 'wood', 0x5b3b22); }
    if (type === 'guns') { lb(6.5, 5, 11.5, 6.2, 0, 0.95, 'wood', 0x86684a); lb(6.5, 8.6, 11.5, 9.8, 0, 0.95, 'wood', 0x86684a); }
    if (type === 'corner' || type === 'hardware' || type === 'pharmacy') for (const u of [5.2, 11.4]) { lb(u, 5, u + 1.2, 10.5, 0, 1.5, 'plain', 0xdedede); for (let v = 5.2; v < 10.2; v += 0.5) for (const y of [0.5, 1.0]) lb(u - 0.06, v, u + 1.26, v + 0.36, y, y + 0.32, 'plain', type === 'pharmacy' ? [0xffffff, 0x8fd3b6, 0xbfe3f2][Math.floor(rnd() * 3)] : [0xd1495b, 0xedae49, 0x00798c, 0x66a182][Math.floor(rnd() * 4)], { solid: false }); }
    if (type === 'jeweller') for (const [u, v] of [[4, 5], [14, 5], [4, 9.5], [14, 9.5]]) { lb(u - 0.9, v - 0.6, u + 0.9, v + 0.6, 0, 0.95, 'wood', 0x2b2140); lb(u - 0.9, v - 0.6, u + 0.9, v + 0.6, 0.95, 1.35, 'glass', 0xdff3ff, { solid: false }); it('jewel', u, v, 1.05, { hold: 1.5 }); }
    if (type === 'pawn') { it('pawn', 6.4, 13.4, 1.25); for (const u of [3, 15]) { lb(u - 1, 5, u + 1, 10, 0, 0.9, 'wood', 0x5b4a2a); for (let v = 5.4; v < 9.8; v += 1.1) lb(u - 0.4, v, u + 0.4, v + 0.5, 0.9, 1.3, 'plain', [0xc0a060, 0x444444, 0x8a3b2a][Math.floor(rnd() * 3)], { solid: false }); } }
    if (type === 'garage') { lb(1, 4, 2, 11, 0, 1, 'metal', 0x9b2226); lb(1, 4, 1.3, 11, 1, 2.2, 'metal', 0x555b66, { solid: false }); lb(13, 4, 16.4, 9.4, 0, 0.5, 'metal', 0x6b7280); it('garage', 6.2, 13.4, 1.25); B.bay = P(mid, -6.5); }
    if (type === 'clothes') for (const v of [5, 8]) { lb(6, v, 12, v + 0.6, 0, 1.4, 'plain', 0xcfc6b8); for (let u = 6.2; u < 11.8; u += 0.35) lb(u, v - 0.05, u + 0.22, v + 0.65, 0.5, 1.42, 'plain', [0x2b2d42, 0x8d99ae, 0x5b6236, 0x9b2226, 0xe0d5c0][Math.floor(rnd() * 5)], { solid: false }); }
    if (type === 'house' || type === 'office') {
      if (type === 'house') {
        lb(2, 5, 3.1, 8.4, 0, 0.8, 'plain', [0x3d5a80, 0x7a3b3b, 0x4a6b4d][B.id % 3]); lb(1.7, 5, 2.1, 8.4, 0, 1.3, 'plain', 0x44546a, { solid: false }); // sofa
        lb(6.2, 6, 6.6, 7.6, 0.3, 1.3, 'plain', 0x111318); table(4.7, 6.7, 0.45);
        lb(14, 13.8, 17.4, 17.4, 0, 0.55, 'plain', 0xeae3d6); lb(14, 13.8, 16.2, 17.4, 0.5, 0.65, 'plain', [0x5c7c99, 0x9b5c5c, 0x6d8f6a][B.id % 3], { solid: false });
        lb(1, 16.8, 9, 17.6, 0, 1, 'tile', 0xf0f0f0); lb(3, 16.9, 4, 17.6, 1, 1.05, 'plain', 0x222222, { solid: false }); // kitchen
        it('search', 7.6, 17.2, 1.15, { hold: 1.2, look: 'jar' }); it('wardrobe', 16.9, 10.5, 1.2, { hold: 1 }); lb(16.6, 9.6, 17.6, 11.4, 0, 2.2, 'wood', 0x6b4a2f);
        lb(15.7, 4, 17.6, 5, 0, 0.9, 'wood', 0x7a5636); it('search', 16.5, 4.6, 1.05, { hold: 1.2, look: 'jar' });
      } else {
        for (const [u, v] of [[4, 5], [4, 9], [13, 5], [13, 9]]) { lb(u - 1.2, v - 0.5, u + 1.2, v + 0.5, 0.7, 0.8, 'wood', 0xb89b72); lb(u - 1.1, v - 0.4, u - 0.9, v + 0.4, 0, 0.7, 'metal', 0x777777); lb(u + 0.9, v - 0.4, u + 1.1, v + 0.4, 0, 0.7, 'metal', 0x777777); lb(u - 0.4, v - 0.05, u + 0.4, v + 0.05, 0.85, 1.4, 'plain', 0x15181d, { solid: false }); }
        it('search', 4.9, 9, 0.95, { hold: 1.2, look: 'jar' });
        lb(8, 16.6, 9.4, 17.6, 0, 1.1, 'metal', 0x3c434d); it('safe', 8.7, 16.8, 0.8, { hold: 5, look: 'none' });
      }
    }
    if (type === 'tube') {
      for (let u = 3; u < 15; u += 2.4) { lb(u, 7, u + 0.5, 8.6, 0, 1.05, 'metal', 0xb9bec6); }
      lb(5, 16.9, 13, 17.6, 0.8, 2.8, 'plain', 0xf5f5f0, { solid: false }); ['#d1495b', '#1d63b8', '#2f9e44', '#f2b705'].forEach((_, i) => lb(5.4, 16.85, 12.6, 16.9, 1.15 + i * 0.4, 1.23 + i * 0.4, 'plain', [0xd1495b, 0x1d63b8, 0x2f9e44, 0xf2b705][i], { solid: false }));
      it('tube', 9, 16.8, 1.6, { look: 'none' }); w.stations.push(B);
    }
    if (type === 'police') {
      lb(3, 6, 15, 6.9, 0, 1.1, 'wood', 0x5f7fae); lb(1, 12, 10.8, 12.3, 0, 4, 'plain', 0xcfd6de); lb(13.2, 12, 17.7, 12.3, 0, 4, 'plain', 0xcfd6de);
      ['smg', 'rifle', 'vest', 'ammoRifle'].forEach((s, i) => { lb(2 + i * 3.6, 16.7, 4 + i * 3.6, 17.6, 0, 1, 'metal', 0x51606f); it('evidence', 3 + i * 3.6, 17, 1.2, { item: s, hold: 1.5 }); });
      const k = P(7, 8.4); w.keepers.push({ x: k.x, z: k.z, yaw, b: B.id, col: 0x101820, police: true });
    }
    if (type === 'tower') { lb(1.2, bd - 1.4, bw - 1.2, bd - 0.4, 0, 1, 'wood', 0x6f5238); it('product', 3, bd - 0.9, 1.18, { item: 'spray' }); it('product', bw - 3, bd - 0.9, 1.18, { item: 'tea' }); it('search', bw / 2, bd - 0.9, 1.1, { hold: 1.2, look: 'jar' }); }
    if (type === 'bank') {
      for (const u of [8, 14, 24, 30]) { const q = R(u - 0.4, 3.6, u + 0.4, 4.4); box(q[0], 0, q[1], q[2], 3.95, q[3], 'stone', 0xd8d2c4, { b: B.id }); }
      lb(3, 8, 25, 8.9, 0, 1.1, 'wood', 0x8a6642); lb(3, 8.3, 25, 8.4, 1.1, 2.4, 'glass', 0xd6ecf5);
      for (const u of [6, 11, 16, 21]) { const k = P(u + 1.4, 10); if (u !== 16) w.keepers.push({ x: k.x, z: k.z, yaw, b: B.id, col: 0x1b2a41 }); lb(u - 0.6, 10.6, u + 0.6, 11.6, 0, 0.8, 'metal', 0x4a5568); it('cash', u, 11.1, 0.92, { hold: 1.2, amount: 450 }); }
      lb(27.5, 8, 37.7, 8.5, 0, 4, 'metal', 0x6b7280); lb(27.5, 8.5, 28, 11.8, 0, 4, 'metal', 0x6b7280); lb(27.5, 14.2, 28, 17.7, 0, 4, 'metal', 0x6b7280); lb(27.5, 11.8, 28, 14.2, 2.8, 4, 'metal', 0x6b7280);
      const vr = R(27.5, 11.8, 28, 14.2);
      w.solidDoors.vault = { box: col.add({ x0: vr[0], z0: vr[1], x1: vr[2], z1: vr[3], y0: 0, y1: 2.8, off: false }), look: 'vault' };
      it('vault', 27.3, 13, 1.3, { hold: 10, look: 'none' });
      for (const [u, v, k2] of [[30, 10, 'gold'], [33, 10, 'gold'], [36, 10, 'cash'], [36, 13, 'cash'], [36, 16, 'cash'], [31, 16, 'gold']]) { lb(u - 0.7, v - 0.5, u + 0.7, v + 0.5, 0, 0.6, 'metal', 0x39414d); it(k2, u, v, 0.75, { hold: 1.2, amount: 3000, vault: true }); }
      for (const v of [3, 5.6]) { lb(T, v - 0.5, 1, v + 0.5, 0, 2, 'metal', 0x1b2a41); it('atm', 1.05, v, 1.35, { bank: true, look: 'none', yaw: yaw - Math.PI / 2 }); const s = P(1.02, v); w.signs.push({ x: s.x, y: 1.55, z: s.z, yaw: yaw + Math.PI / 2, w: 0.8, h: 0.7, text: 'CASH', sub: 'Sterling & Sons', bg: 0x123c8c }); }
      B.vaultRoom = P(33, 13);
    }
    return B;
  }

  for (let r = 0; r < ROWS; r++) for (let c = 0; c < COLS; c++) {
    const b = blockAt(c, r), plan = PLAN[r][c], x = b.x0 + 3, z = b.z0 + 3;
    const pick = () => ({ h: 7.6 + Math.floor(rnd() * 4) * 3, colour: BRICKS[Math.floor(rnd() * BRICKS.length)] });
    const cls = (t) => (t === 'office' ? { mat: 'stone', h: 16.6 + Math.floor(rnd() * 3) * 3, colour: [0xcfc7b4, 0xbfc5cc][Math.floor(rnd() * 2)] } : {});
    const put = (t, i) => building({ x0: x + (i % 2) * 20, z0: z + (i > 1 ? 20 : 0), w: 18, d: 18, face: i > 1 ? 's' : 'n', type: t, ...pick(), ...cls(t) });
    if (Array.isArray(plan)) plan.forEach(put);
    else if (plan === 'BANK') { put('office', 0); put('cafe', 1); building({ x0: x, z0: z + 20, w: 38, d: 18, h: 13.6, face: 's', type: 'bank', mat: 'stone', colour: 0xd9d2c0 }); }
    else if (plan === 'SQUARE') {
      building({ x0: b.x0 + 17, z0: b.z0 + 12, w: 10, d: 10, h: 40, face: 's', type: 'tower', mat: 'stone', colour: 0xc9ad74 });
      w.clock = { x: b.x0 + 22, z: b.z0 + 17 };
      for (const [px, pz] of [[8, 34], [36, 34]]) { box(b.x0 + px - 3, 0, b.z0 + pz - 3, b.x0 + px + 3, 0.6, b.z0 + pz + 3, 'stone', 0xcac3b2); box(b.x0 + px - 2.6, 0.3, b.z0 + pz - 2.6, b.x0 + px + 2.6, 0.62, b.z0 + pz + 2.6, 'water', 0x4d8fac, { solid: false }); }
      for (const [px, pz] of [[7, 7], [37, 7], [7, 22], [37, 22]]) tree(b.x0 + px, b.z0 + pz);
    } else if (plan === 'PARK') {
      box(b.x0 + 3, -0.2, b.z0 + 3, b.x1 - 3, 0.1, b.z1 - 3, 'grass', 0x5f8f4a, { solid: false });
      box(b.x0 + 20.5, 0, b.z0 + 3, b.x0 + 23.5, 0.12, b.z1 - 3, 'paving', 0xc9bfa6, { solid: false }); box(b.x0 + 3, 0, b.z0 + 20.5, b.x1 - 3, 0.12, b.z0 + 23.5, 'paving', 0xc9bfa6, { solid: false });
      for (let i = 0; i < 14; i++) { const px = 6 + rnd() * 32, pz = 6 + rnd() * 32; if (Math.abs(px - 22) > 3 && Math.abs(pz - 22) > 3) tree(b.x0 + px, b.z0 + pz); }
      for (const [px, pz] of [[18, 19], [26, 19], [18, 25], [26, 25]]) box(b.x0 + px - 0.9, 0, b.z0 + pz - 0.25, b.x0 + px + 0.9, 0.5, b.z0 + pz + 0.25, 'wood', 0x6b4a2f);
    }
    // Street furniture on the kerb, clear of the front doors
    if (plan !== 'PRISON') {
      const f = (type, px, pz) => { const s = { phone: 0.5, post: 0.28, lamp: 0.1, bin: 0.28 }[type], h = { phone: 2.4, post: 1.5, lamp: 5.4, bin: 1 }[type]; w.furniture.push({ type, x: px, z: pz }); col.add({ x0: px - s, x1: px + s, z0: pz - s, z1: pz + s, y0: 0, y1: h, b: -1 }); };
      f('lamp', b.x0 + 0.6, b.z0 + 0.6); f('lamp', b.x1 - 0.6, b.z1 - 0.6); f('lamp', b.x0 + 22, b.z0 + 0.6); f('lamp', b.x0 + 22, b.z1 - 0.6);
      f((c + r) % 2 ? 'phone' : 'post', b.x0 + 19, b.z1 - 0.9); f('bin', b.x0 + 25, b.z0 + 0.8); if ((c * 3 + r) % 4 === 0) f('phone', b.x0 + 24.5, b.z1 - 0.9);
    }
  }
  function tree(x, z) { w.trees.push({ x, z, s: 0.85 + rnd() * 0.5 }); col.add({ x0: x - 0.3, x1: x + 0.3, z0: z - 0.3, z1: z + 0.3, y0: 0, y1: 4 }); }

  // Six cash machines on the street, no more
  for (const [c, r, side, u] of [[1, 0, 's', 22], [4, 0, 's', 22], [0, 1, 's', 22], [3, 1, 'n', 22], [1, 3, 'n', 22], [4, 3, 'n', 22]]) {
    const b = blockAt(c, r), x = b.x0 + u, z = side === 's' ? b.z1 - 3.6 : b.z0 + 3.6, f = side === 's' ? 1 : -1;
    box(x - 0.6, 0, z - 0.4, x + 0.6, 2.2, z + 0.4, 'metal', 0x123c8c);
    item({ kind: 'atm', x, y: 1.35, z: z + f * 0.45, look: 'none', yaw: f > 0 ? Math.PI : 0 });
    w.signs.push({ x, y: 1.6, z: z + f * 0.42, yaw: f > 0 ? Math.PI : 0, w: 1.05, h: 0.9, text: 'CASH', sub: 'Withdraw or break in', bg: 0x0f2f6b });
  }

  prison();
  function prison() {
    const p = PRISON, S = 0xb7b2a6, bars = 0x4a4f57;
    // Outer wall and gate
    box(p.x0, 0, p.z0, p.x0 + 0.6, 6, p.z1, 'brick', 0x8d7a66); box(p.x1 - 0.6, 0, p.z0, p.x1, 6, p.z1, 'brick', 0x8d7a66); box(p.x0, 0, p.z0, p.x1, 6, p.z0 + 0.6, 'brick', 0x8d7a66);
    box(p.x0, 0, p.z1 - 0.6, 34, 6, p.z1, 'brick', 0x8d7a66); box(38, 0, p.z1 - 0.6, p.x1, 6, p.z1, 'brick', 0x8d7a66); box(34, 3.6, p.z1 - 0.6, 38, 6, p.z1, 'brick', 0x8d7a66);
    w.solidDoors.gate = { box: col.add({ x0: 34, x1: 38, z0: p.z1 - 0.5, z1: p.z1 - 0.1, y0: 0, y1: 3.6 }), look: 'gate' };
    item({ kind: 'gate', x: 36, y: 1.4, z: p.z1 - 0.7, hold: 1, look: 'none' });
    w.signs.push({ x: 36, y: 4.7, z: p.z1 + 0.03, yaw: Math.PI, w: 9, h: 1.3, text: 'HMP BLACKGATE', sub: 'Visitors by appointment', bg: 0x2b2d33 });
    for (const [x, z] of [[p.x0, p.z1 - 3.2], [p.x1 - 3.2, p.z1 - 3.2]]) { box(x, 6, z, x + 3.2, 8.4, z + 3.2, 'plain', 0x6b7078); box(x - 0.3, 8.4, z - 0.3, x + 3.5, 8.7, z + 3.5, 'plain', 0x33373d, { solid: false }); }
    // Cell block shell
    box(p.x0 + 0.6, 4, p.z0 + 0.6, p.x1 - 0.6, 7.2, 36, 'brick', 0x8d7a66); box(p.x0 + 0.6, 3.94, p.z0 + 0.6, p.x1 - 0.6, 4, 35.7, 'plain', 0xd9d6cc, { solid: false });
    box(p.x0 + 0.6, 0, p.z0 + 0.6, p.x1 - 0.6, 0.08, 36, 'tile', 0xa9aca8, { solid: false });
    box(p.x0 + 0.6, 0, 35.7, 44, 4, 36, 'brick', 0x8d7a66); box(46.4, 0, 35.7, p.x1 - 0.6, 4, 36, 'brick', 0x8d7a66); box(44, 2.6, 35.7, 46.4, 4, 36, 'brick', 0x8d7a66);
    for (let x = 21; x < 54; x += 6) { box(x - 0.8, 3.86, 26, x + 0.8, 3.95, 26.3, 'glow', 0xf4f8ff, { solid: false }); box(x - 0.4, 3.86, 20, x + 0.4, 3.95, 20.2, 'glow', 0xf4f8ff, { solid: false }); box(x - 0.6, 3.86, 32, x + 0.6, 3.95, 32.2, 'glow', 0xf4f8ff, { solid: false }); }
    // Six cells
    for (let i = 0; i < 6; i++) {
      const x0 = 18 + i * 6, cx = x0 + 3, z = 23;
      if (i) box(x0 - 0.1, 0, p.z0 + 0.6, x0 + 0.1, 4, z, 'plain', S);
      for (const [a, b] of [[i ? x0 : p.x0 + 0.6, cx - 0.8], [cx + 0.8, i < 5 ? x0 + 6 : p.x1 - 0.6]]) {
        box(a, 0, z - 0.06, b, 4, z + 0.06, 'none', 0, { noRay: true });
        for (let x = a + 0.1; x < b; x += 0.24) box(x - 0.025, 0, z - 0.025, x + 0.025, 4, z + 0.025, 'metal', bars, { solid: false });
        for (const y of [1.2, 2.6]) box(a, y, z - 0.04, b, y + 0.08, z + 0.04, 'metal', bars, { solid: false });
      }
      box(cx - 0.8, 2.5, z - 0.06, cx + 0.8, 4, z + 0.06, 'metal', bars);
      box(x0 + 0.35, 0, 17.9, x0 + 1.4, 0.5, 20.1, 'metal', 0x6d737c); box(x0 + 0.35, 0.5, 17.9, x0 + 1.4, 0.64, 20.1, 'plain', 0x8a9bab, { solid: false }); box(x0 + 0.45, 0.64, 17.95, x0 + 1.3, 0.74, 18.4, 'plain', 0xf0f0ea, { solid: false });
      box(x0 + 5, 0, 17.8, x0 + 5.6, 0.45, 18.5, 'plain', 0xe5e8ea);
      if (i !== 2 && i % 2) w.keepers.push({ x: x0 + 4.2, z: 20.6, yaw: Math.PI, b: -1, col: 0xe8731a });
    }
    w.solidDoors.cell = { box: col.add({ x0: 32.2, x1: 33.8, z0: 22.94, z1: 23.06, y0: 0, y1: 2.5, noRay: true }), look: 'bars' };
    item({ kind: 'lockpick', x: 31.2, y: 0.8, z: 20, look: 'lockpick' });
    item({ kind: 'cell', x: 33, y: 1.2, z: 22.9, hold: 1.8, look: 'none' });
    // Guard office and canteen
    for (const [a, b] of [[p.x0 + 0.6, 23], [25.4, 40], [43, p.x1 - 0.6]]) box(a, 0, 29, b, 4, 29.25, 'plain', S);
    for (const [a, b] of [[23, 25.4], [40, 43]]) box(a, 2.6, 29, b, 4, 29.25, 'plain', S);
    box(31, 0, 29.25, 31.25, 4, 35.7, 'plain', S);
    box(19, 0, 32.6, 22, 0.8, 33.8, 'wood', 0x6b4a2f); item({ kind: 'keycard', x: 20.4, y: 0.9, z: 33, look: 'keycard' });
    box(27.6, 0, 34.8, 30.6, 2, 35.6, 'metal', 0x51606f); item({ kind: 'search', x: 29, y: 1.2, z: 34.7, hold: 1, look: 'none', stash: 60 });
    for (const x of [35, 49]) { box(x - 1.8, 0.7, 31.8, x + 1.8, 0.8, 32.8, 'plain', 0xc9ced4); box(x - 0.1, 0, 32.2, x + 0.1, 0.7, 32.4, 'plain', 0x444444); }
    item({ kind: 'gift', x: 49.4, y: 0.95, z: 32.3, item: 'spray', look: 'item' });
    w.signs.push({ x: 24.2, y: 3.2, z: 28.97, yaw: 0, w: 2.2, h: 0.6, text: 'GUARDS', bg: 0x2b2d33 }); w.signs.push({ x: 41.5, y: 3.2, z: 28.97, yaw: 0, w: 2.6, h: 0.6, text: 'CANTEEN / YARD', bg: 0x2b2d33 });
    // Yard
    box(20, 0, 40, 32, 0.02, 40.1, 'plain', 0xf0f0ea, { solid: false }); box(20, 0, 50, 32, 0.02, 50.1, 'plain', 0xf0f0ea, { solid: false }); box(20, 0, 40, 20.1, 0.02, 50, 'plain', 0xf0f0ea, { solid: false }); box(32, 0, 40, 32.1, 0.02, 50, 'plain', 0xf0f0ea, { solid: false });
    for (const z of [40, 44, 48]) box(50, 0, z, 53, 0.5, z + 0.6, 'wood', 0x7a5636);
  }

  // Parked cars along the kerbs, facing the way traffic flows on the left
  const kinds = ['hatch', 'cab', 'saloon', 'van', 'hatch', 'sport', 'moped', 'saloon', 'cab', 'bus'];
  let k = 0;
  for (let r = 0; r < ROWS; r++) for (let c = 0; c < COLS; c++) {
    const b = blockAt(c, r);
    if ((c + r * 2) % 3 === 2 && !(c === 3 && r === 2)) continue;
    const type = c === 3 && r === 2 ? 'police' : kinds[k++ % kinds.length];
    w.parked.push({ type, x: b.x0 + (type === 'bus' ? 34 : 31), z: b.z1 + 1.5 + (type === 'bus' ? 0.3 : 0), yaw: Math.PI / 2 });
  }
  w.parked.push({ type: 'hatch', x: 42, z: 59.6, yaw: Math.PI / 2 });
  return w;
}
