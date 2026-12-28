// A player made of code: walks, aims and presses keys through the same step() the real game uses.
import { Game, EYE } from '../src/sim.js';
export const DT = 1 / 60;
export function newGame(save) { return new Game(save); }
export function idle(g, secs, input = {}) { for (let i = 0; i < secs * 60; i++) g.step(DT, input); }
export function lookAt(g, x, y, z) { const p = g.p, dx = x - p.x, dz = z - p.z; return { yaw: Math.atan2(-dx, -dz), pitch: Math.atan2(y - (p.y + EYE), Math.hypot(dx, dz)) }; }
export function walkTo(g, x, z, { near = 0.6, secs = 120, sprint = true, each } = {}) {
  let f = g.nav.field(x, z, 700);
  for (let i = 0; i < secs * 60; i++) {
    const d = Math.hypot(g.p.x - x, g.p.z - z); if (d < near) return true;
    const n = d < 1.2 && g.col.sees(g.p.x, 0.6, g.p.z, x, 0.6, z) ? { x, z } : f && f.next(g.p.x, g.p.z, 2); if (!n) return false;
    const a = lookAt(g, n.x, EYE, n.z); g.step(DT, { mz: 1, sprint, yaw: a.yaw, pitch: 0 }); if (each) each(g);
  }
  return false;
}
// Walks to a thing in the world and holds the use key on it, as a player would.
export function useItem(g, it, hold = 12) {
  let best = null;
  for (let r = 0.9; r <= 2.2 && !best; r += 0.25) for (let a = 0; a < 16; a++) {
    const x = it.x + Math.cos(a * Math.PI / 8) * r, z = it.z + Math.sin(a * Math.PI / 8) * r;
    if (g.nav.free(Math.floor(x / 0.5), Math.floor(z / 0.5)) && g.col.sees(x, EYE, z, it.x, it.y, it.z, 0.75) && g.nav.field(x, z, 700)?.next(g.p.x, g.p.z)) { best = { x, z }; break; }
  }
  if (!best || !walkTo(g, best.x, best.z, { near: 0.35 })) return false;
  const done = g.uses; let used = false; const orig = g.use; g.use = function (t, q) { if (t === it) used = true; return orig.call(this, t, q); };
  for (let i = 0; i < hold * 60 && !used; i++) { const a = lookAt(g, it.x, it.y, it.z); g.step(DT, { ...a, use: i > 2 }); }
  g.use = orig; g.step(DT, {}); return used;
}
export const kind = (g, k) => g.world.items.filter((i) => i.kind === k);
export function escape(g) { return useItem(g, kind(g, 'lockpick')[0]) && useItem(g, kind(g, 'cell')[0]) && useItem(g, kind(g, 'keycard')[0]) && useItem(g, kind(g, 'gate')[0]); }
