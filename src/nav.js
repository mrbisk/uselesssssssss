// Half-metre walkability grid plus a flow field, so officers walk round walls and through doors.
export const CS = 0.5;
const INF = 1e9, PAD = 0.38;
export class Nav {
  constructor(w, d, col) {
    this.nx = Math.ceil(w / CS); this.nz = Math.ceil(d / CS); this.col = col;
    this.grid = new Uint8Array(this.nx * this.nz);
    this.refresh(0, 0, w, d);
  }
  refresh(x0, z0, x1, z1) {
    const i0 = Math.max(0, Math.floor((x0 - 1) / CS)), i1 = Math.min(this.nx - 1, Math.floor((x1 + 1) / CS));
    const j0 = Math.max(0, Math.floor((z0 - 1) / CS)), j1 = Math.min(this.nz - 1, Math.floor((z1 + 1) / CS));
    for (let j = j0; j <= j1; j++) this.grid.fill(0, j * this.nx + i0, j * this.nx + i1 + 1);
    this.col.near(x0 - 2, z0 - 2, x1 + 2, z1 + 2, (b) => {
      if (b.vehOnly || b.y0 >= 1.7 || b.y1 <= 0.34) return;
      const a0 = Math.max(i0, Math.ceil((b.x0 - PAD) / CS - 0.5)), a1 = Math.min(i1, Math.floor((b.x1 + PAD) / CS - 0.5));
      const c0 = Math.max(j0, Math.ceil((b.z0 - PAD) / CS - 0.5)), c1 = Math.min(j1, Math.floor((b.z1 + PAD) / CS - 0.5));
      for (let j = c0; j <= c1; j++) for (let i = a0; i <= a1; i++) this.grid[j * this.nx + i] = 1;
    });
  }
  free(i, j) { return i >= 0 && j >= 0 && i < this.nx && j < this.nz && !this.grid[j * this.nx + i]; }
  freeNear(x, z, max = 8) {
    const ci = Math.floor(x / CS), cj = Math.floor(z / CS);
    let best = null, bd = INF;
    for (let r = 0; r <= max; r++) {
      for (let j = cj - r; j <= cj + r; j++) for (let i = ci - r; i <= ci + r; i++) {
        if (Math.max(Math.abs(i - ci), Math.abs(j - cj)) !== r || !this.free(i, j)) continue;
        const d = ((i + 0.5) * CS - x) ** 2 + ((j + 0.5) * CS - z) ** 2;
        if (d < bd) { bd = d; best = [i, j]; }
      }
      if (best) return best;
    }
    return null;
  }
  field(x, z, radius = 46) {
    const g = this.freeNear(x, z);
    if (!g) return null;
    const R = Math.ceil(radius / CS);
    const i0 = Math.max(0, g[0] - R), j0 = Math.max(0, g[1] - R), i1 = Math.min(this.nx - 1, g[0] + R), j1 = Math.min(this.nz - 1, g[1] + R);
    const w = i1 - i0 + 1, h = j1 - j0 + 1, dist = new Int32Array(w * h).fill(-1), q = new Int32Array(w * h);
    let a = 0, b = 0;
    const s = (g[1] - j0) * w + g[0] - i0;
    dist[s] = 0; q[b++] = s;
    while (a < b) {
      const k = q[a++], i = k % w, j = (k / w) | 0, d = dist[k] + 1;
      if (i > 0) { const n = k - 1; if (dist[n] < 0 && this.free(i0 + i - 1, j0 + j)) { dist[n] = d; q[b++] = n; } }
      if (i < w - 1) { const n = k + 1; if (dist[n] < 0 && this.free(i0 + i + 1, j0 + j)) { dist[n] = d; q[b++] = n; } }
      if (j > 0) { const n = k - w; if (dist[n] < 0 && this.free(i0 + i, j0 + j - 1)) { dist[n] = d; q[b++] = n; } }
      if (j < h - 1) { const n = k + w; if (dist[n] < 0 && this.free(i0 + i, j0 + j + 1)) { dist[n] = d; q[b++] = n; } }
    }
    const at = (i, j) => (i < i0 || j < j0 || i > i1 || j > j1 ? -1 : dist[(j - j0) * w + i - i0]);
    return {
      // Point a few cells along the shortest way to the goal, or null when there is no way.
      next: (px, pz, steps = 3) => {
        let c = this.freeNear(px, pz, 4);
        if (!c || at(c[0], c[1]) < 0) return null;
        let [i, j] = c;
        for (let n = 0; n < steps; n++) {
          let bi = i, bj = j, bd = at(i, j);
          for (let dj = -1; dj <= 1; dj++) for (let di = -1; di <= 1; di++) {
            if (di && dj && (at(i + di, j) < 0 || at(i, j + dj) < 0)) continue;
            const d = at(i + di, j + dj);
            if (d >= 0 && d < bd) { bd = d; bi = i + di; bj = j + dj; }
          }
          if (bi === i && bj === j) break;
          i = bi; j = bj;
        }
        return { x: (i + 0.5) * CS, z: (j + 0.5) * CS, d: at(c[0], c[1]) * CS };
      },
    };
  }
}
