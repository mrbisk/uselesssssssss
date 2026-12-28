// Axis-aligned boxes in a spatial hash. The city drawn on screen and the city you bump into are the same list.
const CELL = 8, OFF = 64;
const key = (i, j) => (i + OFF) * 4096 + (j + OFF);

export class Colliders {
  constructor() { this.map = new Map(); this.stamp = 0; }
  add(b) {
    for (let i = Math.floor(b.x0 / CELL); i <= Math.floor(b.x1 / CELL); i++)
      for (let j = Math.floor(b.z0 / CELL); j <= Math.floor(b.z1 / CELL); j++) {
        const k = key(i, j);
        if (!this.map.has(k)) this.map.set(k, []);
        this.map.get(k).push(b);
      }
    return b;
  }
  near(x0, z0, x1, z1, fn) {
    const s = ++this.stamp;
    for (let i = Math.floor(x0 / CELL); i <= Math.floor(x1 / CELL); i++)
      for (let j = Math.floor(z0 / CELL); j <= Math.floor(z1 / CELL); j++) {
        const list = this.map.get(key(i, j));
        if (list) for (const b of list) if (b._s !== s) { b._s = s; if (!b.off) fn(b); }
      }
  }
  // Pushes a circle out of walls. Returns the summed push so callers can kill speed into the wall.
  push(p, r, y, h, vehicle = false) {
    let px = 0, pz = 0;
    for (let pass = 0; pass < 3; pass++) {
      let hit = false;
      this.near(p.x - r, p.z - r, p.x + r, p.z + r, (b) => {
        if (b.vehOnly && !vehicle) return;
        if (b.y1 <= y + 0.34 || b.y0 >= y + h) return;
        const cx = Math.max(b.x0, Math.min(p.x, b.x1)), cz = Math.max(b.z0, Math.min(p.z, b.z1));
        let dx = p.x - cx, dz = p.z - cz;
        const d2 = dx * dx + dz * dz;
        if (d2 >= r * r) return;
        let mx = 0, mz = 0;
        if (d2 > 1e-9) { const d = Math.sqrt(d2), k = (r - d) / d; mx = dx * k; mz = dz * k; }
        else {
          const l = p.x - b.x0 + r, ri = b.x1 - p.x + r, n = p.z - b.z0 + r, s = b.z1 - p.z + r, m = Math.min(l, ri, n, s);
          if (m === l) mx = -l; else if (m === ri) mx = ri; else if (m === n) mz = -n; else mz = s;
        }
        p.x += mx; p.z += mz; px += mx; pz += mz; hit = true;
      });
      if (!hit) break;
    }
    return { x: px, z: pz };
  }
  ground(x, z, y) {
    let g = 0;
    this.near(x, z, x, z, (b) => {
      if (!b.vehOnly && x >= b.x0 && x <= b.x1 && z >= b.z0 && z <= b.z1 && b.y1 <= y + 0.35 && b.y1 > g) g = b.y1;
    });
    return g;
  }
  ray(ox, oy, oz, dx, dy, dz, max) {
    let best = { t: max, hit: false, nx: 0, ny: 0, nz: 0 };
    if (dy < -1e-6) { const t = -oy / dy; if (t >= 0 && t < best.t) best = { t, hit: true, nx: 0, ny: 1, nz: 0 }; }
    const s = ++this.stamp;
    let i = Math.floor(ox / CELL), j = Math.floor(oz / CELL);
    const si = dx > 0 ? 1 : -1, sj = dz > 0 ? 1 : -1;
    const ti = Math.abs(dx) < 1e-9 ? Infinity : CELL / Math.abs(dx), tj = Math.abs(dz) < 1e-9 ? Infinity : CELL / Math.abs(dz);
    let ni = ti === Infinity ? Infinity : ((dx > 0 ? (i + 1) * CELL : i * CELL) - ox) / dx;
    let nj = tj === Infinity ? Infinity : ((dz > 0 ? (j + 1) * CELL : j * CELL) - oz) / dz;
    for (let t = 0, n = 0; t <= best.t && n < 200; n++) {
      const list = this.map.get(key(i, j));
      if (list) for (const b of list) {
        if (b._s === s || b.off || b.noRay) continue;
        b._s = s;
        const h = rayBox(ox, oy, oz, dx, dy, dz, b);
        if (h && h.t < best.t) best = h;
      }
      if (ni < nj) { t = ni; ni += ti; i += si; } else { t = nj; nj += tj; j += sj; }
    }
    return best;
  }
  sees(ax, ay, az, bx, by, bz, slack = 0) {
    const dx = bx - ax, dy = by - ay, dz = bz - az, d = Math.hypot(dx, dy, dz);
    if (d <= slack + 0.01) return true;
    return !this.ray(ax, ay, az, dx / d, dy / d, dz / d, d - slack).hit;
  }
}

export function rayBox(ox, oy, oz, dx, dy, dz, b) {
  let t0 = 0, t1 = Infinity, ax = -1, sg = 0;
  const o = [ox, oy, oz], d = [dx, dy, dz], lo = [b.x0, b.y0, b.z0], hi = [b.x1, b.y1, b.z1];
  for (let a = 0; a < 3; a++) {
    if (Math.abs(d[a]) < 1e-9) { if (o[a] < lo[a] || o[a] > hi[a]) return null; continue; }
    let n = (lo[a] - o[a]) / d[a], f = (hi[a] - o[a]) / d[a], s = -1;
    if (n > f) { [n, f] = [f, n]; s = 1; }
    if (n > t0) { t0 = n; ax = a; sg = s; }
    if (f < t1) t1 = f;
    if (t0 > t1) return null;
  }
  if (ax < 0) return null;
  return { t: t0, hit: true, nx: ax === 0 ? sg : 0, ny: ax === 1 ? sg : 0, nz: ax === 2 ? sg : 0, box: b };
}
