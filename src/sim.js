// The whole game without any drawing: step(dt, input) moves the world on, `events` tells the screen and speakers what happened.
import { buildWorld, W, D, COLS, ROWS, PITCH, ROAD, BLOCK, CELL_RECT, PRISON, SPAWN, blockAt, rng } from './world.js';
import { WEAPONS, SLOTS, ITEMS, MEDS, VEHICLES, SPRAY_COLOURS } from './catalog.js';
import { rayBox } from './physics.js';
import { Nav } from './nav.js';

export const EYE = 1.65, PR = 0.34, MAX_PAINT = 3500, GOAL = 100000;
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const turnTo = (a, b, k) => { let d = (b - a) % (Math.PI * 2); if (d > Math.PI) d -= Math.PI * 2; if (d < -Math.PI) d += Math.PI * 2; return a + clamp(d, -k, k); };
const yawOf = (dx, dz) => Math.atan2(-dx, -dz);
const inRect = (x, z, r, m = 0) => x > r.x0 - m && x < r.x1 + m && z > r.z0 - m && z < r.z1 + m;
const money = (n) => '£' + Math.round(n).toLocaleString('en-GB');
const node = (i, j) => ({ x: i * PITCH + ROAD / 2, z: j * PITCH + ROAD / 2 });
export { money, inRect };

export const OBJECTIVES = [
  ['Find the lockpick under your bunk', (g) => g.flags.lockpick],
  ['Pick the lock on your cell door', (g) => g.flags.cell],
  ['Take the keycard from the guards\' office, on the left', (g) => g.flags.keycard],
  ['Go through the canteen to the yard and open the main gate', (g) => g.flags.gate],
  ['Lose the jumpsuit: take clothes from a townhouse wardrobe or a tailor', (g) => g.p.outfit !== 'jumpsuit'],
  ['Get a weapon from a gun shop', (g) => ['pistol', 'smg', 'shotgun', 'rifle'].some((k) => g.p.weapons[k])],
  ['Leave your mark: spray 3 walls or streets', (g) => g.stats.tags >= 3],
  ['Buy or steal a vault drill from a hardware shop', (g) => g.p.tools.drill || g.flags.vault],
  ['Rob the vault at Sterling & Sons Bank', (g) => g.flags.vaultLoot],
  ['Bank ' + money(GOAL) + ' at a cash machine and own London', (g) => g.p.bank >= GOAL],
];

export class Game {
  constructor(save = null, seed = 7) {
    this.world = buildWorld(); this.col = this.world.col; this.nav = new Nav(W, D, this.col);
    this.rnd = rng(seed); this.t = 0; this.events = []; this.paint = []; this.menu = null; this.nid = 1;
    this.flags = {}; this.stats = { tags: 0, dabs: 0 }; this.goal = 0;
    this.wanted = 0; this.unseen = 0; this.sincePolice = 0; this.arrest = 0; this.sinceHurt = 99; this.fieldT = 0;
    this.p = {
      x: SPAWN.x, y: 0, z: SPAWN.z, vy: 0, vx: 0, vz: 0, yaw: SPAWN.yaw, pitch: 0, hp: 100, armour: 0, stamina: 100, boost: 0, cash: 0, bank: 0,
      weapons: { fists: { mag: 0 } }, ammo: { '9mm': 0, shells: 0, rifle: 0 }, paint: 0, colour: 0, slot: 'fists', cool: 0, reload: 0, swing: 0,
      tools: {}, meds: { bandage: 0, painkillers: 0, kit: 0 }, loot: { gold: 0, jewels: 0 }, outfit: 'jumpsuit', veh: null, hold: 0, target: null, moving: 0,
    };
    this.npcs = []; this.vehicles = []; this.junction = new Map();
    for (const k of this.world.keepers) this.npc('keeper', k.x, k.z, { yaw: k.yaw, col: k.col, b: k.b, police: k.police, home: k });
    this.guards();
    let n = 0;
    for (let r = 0; r < ROWS; r++) for (let c = 0; c < COLS; c++) if (c || r) for (let i = 0; i < 2; i++) this.ped(c, r, n++);
    for (const v of this.world.parked) this.vehicle(v.type, v.x, v.z, v.yaw);
    const mix = ['cab', 'hatch', 'bus', 'saloon', 'van', 'cab', 'hatch', 'moped', 'saloon', 'cab', 'bus', 'sport'];
    mix.forEach((type, i) => this.traffic(type, i));
    if (save) this.load(save);
  }
  emit(type, o = {}) { this.events.push({ type, ...o }); }
  say(text, tone = '') { this.emit('toast', { text, tone }); }

  npc(role, x, z, o = {}) {
    const n = { id: this.nid++, role, x, z, y: 0, yaw: 0, hp: 100, speed: 0, down: 0, skin: Math.floor(this.rnd() * 5), look: Math.floor(this.rnd() * 6), col: 0x555555, cool: 0, alert: 0, ...o };
    this.npcs.push(n); return n;
  }
  guards() {
    this.npcs = this.npcs.filter((n) => n.role !== 'guard');
    this.npc('guard', 48, 26, { a: { x: 50, z: 26 }, b2: { x: 37, z: 26 }, to: 1, col: 0x1c2733 });
    this.npc('guard', 26, 46, { a: { x: 47, z: 48 }, b2: { x: 24, z: 48 }, to: 1, col: 0x1c2733 });
  }
  ped(c, r, i) {
    const b = blockAt(c, r), m = 1.7, L = BLOCK - 2 * m;
    const n = this.npc(i % 9 === 4 ? 'cop' : 'ped', 0, 0, { loop: { x: b.x0 + m, z: b.z0 + m, L }, s: this.rnd() * L * 4, dir: this.rnd() < 0.5 ? 1 : -1, pace: 1.2 + this.rnd() * 0.5, col: [0x264653, 0x8a5a44, 0x6d597a, 0x355070, 0x7f5539, 0xb56576, 0x606c38, 0x343a40][i % 8] });
    n.beat = n.role === 'cop'; this.onLoop(n);
  }
  onLoop(n) {
    const { x, z, L } = n.loop; n.s = ((n.s % (4 * L)) + 4 * L) % (4 * L);
    const k = Math.floor(n.s / L), u = n.s - k * L;
    n.x = [x + u, x + L, x + L - u, x][k]; n.z = [z, z + u, z + L, z + L - u][k];
    const d = [[1, 0], [0, 1], [-1, 0], [0, -1]][k]; n.yaw = turnTo(n.yaw, yawOf(d[0] * n.dir, d[1] * n.dir), 0.15);
  }

  // ---------- vehicles ----------
  vehicle(type, x, z, yaw, o = {}) {
    const s = VEHICLES[type], v = { id: this.nid++, type, s, x, z, yaw, vx: 0, vz: 0, v: 0, steer: 0, hp: s.hp, col: s.cols[Math.floor(this.rnd() * s.cols.length)], ai: null, bump: 0, siren: false, ...o };
    this.vehicles.push(v); return v;
  }
  lane(a, b) { // left-hand lane from junction a to junction b
    const A = node(...a), B = node(...b), dx = Math.sign(B.x - A.x), dz = Math.sign(B.z - A.z), lx = dz * 3.1, lz = -dx * 3.1;
    return [{ x: A.x + dx * 8 + lx, z: A.z + dz * 8 + lz }, { x: B.x - dx * 8 + lx, z: B.z - dz * 8 + lz }];
  }
  neighbours([i, j], not) { return [[1, 0], [-1, 0], [0, 1], [0, -1]].map(([a, b]) => [i + a, j + b]).filter(([a, b]) => a >= 0 && b >= 0 && a <= COLS && b <= ROWS && !(not && a === not[0] && b === not[1])); }
  traffic(type, i) {
    const a = [i % (COLS + 1), (i * 2 + 1) % (ROWS + 1)], n = this.neighbours(a), b = n[i % n.length], [p, q] = this.lane(a, b), k = 0.2 + (i % 4) * 0.2;
    const v = this.vehicle(type, p.x + (q.x - p.x) * k, p.z + (q.z - p.z) * k, yawOf(q.x - p.x, q.z - p.z), { ai: 'traffic', from: a, to: b, path: [q], wait: 0 });
    v.driver = { col: 0x355070, skin: i % 5 };
  }
  driveTraffic(v, dt) {
    if (!v.path.length) {
      const o = this.neighbours(v.to, v.from), nx = o[Math.floor(this.rnd() * o.length)];
      v.path = this.lane(v.to, nx); v.from = v.to; v.to = nx;
    }
    const t = v.path[0], dx = t.x - v.x, dz = t.z - v.z, d = Math.hypot(dx, dz);
    if (d < 0.7) { v.path.shift(); return; }
    const fx = dx / d, fz = dz / d, half = v.s.len / 2;
    let limit = v.path.length === 1 && d > 12 ? Math.min(11, v.s.max * 0.5) : 5;
    const ahead = (x, z, r) => { const ax = x - v.x, az = z - v.z, f = ax * fx + az * fz, s = Math.abs(ax * fz - az * fx); return f > 0 && f < half + 7 + r && s < v.s.wid / 2 + 0.7 + (r > 1 ? 0.5 : 0) ? f - half - r : Infinity; };
    let gap = Infinity;
    if (!this.p.veh) gap = Math.min(gap, ahead(this.p.x, this.p.z, 0.4));
    for (const o of this.vehicles) if (o !== v && !(o.ai === 'traffic' && Math.cos(o.yaw - v.yaw) < 0.5)) gap = Math.min(gap, ahead(o.x, o.z, o.s.len / 2));
    if (gap < 6) { limit = v.wait > 5 ? 2.5 : gap < 2.2 ? 0 : 2.5; v.wait += dt; if (v.wait > 9) v.wait = 0; } else v.wait = 0;
    // One car in a junction at a time, so crossing traffic never drives through itself
    const key = (n) => n[0] * 10 + n[1];
    if (v.path.length === 1) {
      const f = node(...v.from); if (this.junction.get(key(v.from)) === v && Math.hypot(v.x - f.x, v.z - f.z) > 12) this.junction.delete(key(v.from));
      if (d < 4) { const o = this.junction.get(key(v.to)), m = node(...v.to); if (o && o !== v && o.ai === 'traffic' && Math.hypot(o.x - m.x, o.z - m.z) < 15) limit = 0; else this.junction.set(key(v.to), v); }
    }
    v.v += clamp(limit - v.v, -14 * dt, 5 * dt);
    const st = Math.min(d, v.v * dt); v.x += fx * st; v.z += fz * st; v.vx = fx * v.v; v.vz = fz * v.v;
    if (v.v > 0.2) v.yaw = turnTo(v.yaw, yawOf(fx, fz), 2.6 * dt);
  }
  drive(v, gas, steer, brake, dt) {
    const s = v.s, fx = -Math.sin(v.yaw), fz = -Math.cos(v.yaw), dead = v.hp <= 0;
    let f = v.vx * fx + v.vz * fz, lx = v.vx - fx * f, lz = v.vz - fz * f;
    if (dead) gas = 0;
    if (gas) f += (gas * f < 0 ? 22 : gas > 0 ? s.acc * (1 - Math.max(0, f) / s.max) * 1.35 : s.acc * 0.7) * gas * dt;
    else f -= Math.sign(f) * Math.min(Math.abs(f), 3.2 * dt);
    if (brake) f -= Math.sign(f) * Math.min(Math.abs(f), 12 * dt);
    f = clamp(f, -7, s.max);
    v.steer += (steer - v.steer) * Math.min(1, 9 * dt);
    v.yaw -= v.steer * s.turn * clamp(f / 7, -1, 1) * (1 - Math.min(0.45, Math.abs(f) / 80)) * (brake ? 1.35 : 1) * dt;
    const grip = Math.exp(-(brake ? 2.2 : 8) * dt); lx *= grip; lz *= grip;
    v.vx = fx * f + lx; v.vz = fz * f + lz; v.v = f; v.x += v.vx * dt; v.z += v.vz * dt;
    this.wallsFor(v);
  }
  circles(v) {
    const r = v.s.wid / 2, n = Math.max(2, Math.ceil(v.s.len / v.s.wid)), out = [], span = v.s.len / 2 - r;
    for (let i = 0; i < n; i++) { const o = -span + (2 * span * i) / (n - 1); out.push({ x: v.x - Math.sin(v.yaw) * o, z: v.z - Math.cos(v.yaw) * o, r, o }); }
    return out;
  }
  wallsFor(v) {
    for (const c of this.circles(v)) {
      const q = { x: c.x, z: c.z }, h = this.col.push(q, c.r, 0, v.s.hgt, true);
      if (!h.x && !h.z) continue;
      v.x += h.x; v.z += h.z;
      const l = Math.hypot(h.x, h.z), nx = h.x / l, nz = h.z / l, into = -(v.vx * nx + v.vz * nz);
      if (into > 0) { v.vx += nx * into * 1.15; v.vz += nz * into * 1.15; this.smash(v, into); }
      const side = -Math.cos(v.yaw) * nx + Math.sin(v.yaw) * nz; v.yaw += clamp(side * c.o * 0.012, -0.03, 0.03);
      v.v = -(v.vx * Math.sin(v.yaw) + v.vz * Math.cos(v.yaw));
    }
    v.x = clamp(v.x, 1, W - 1); v.z = clamp(v.z, 1, D - 1);
  }
  smash(v, speed) {
    if (speed < 5 || v.bump > this.t) return;
    v.bump = this.t + 0.35; v.hp -= speed * 1.4; this.emit('crash', { x: v.x, z: v.z, force: speed });
    if (v === this.p.veh) { if (speed > 14) this.hurt((speed - 12) * 1.2); if (v.hp <= 0) this.say('Engine\'s gone. Find another motor.', 'bad'); }
  }
  carsCollide() {
    const vs = this.vehicles;
    for (let i = 0; i < vs.length; i++) for (let j = i + 1; j < vs.length; j++) {
      const a = vs[i], b = vs[j], R = (a.s.len + b.s.len) / 2;
      if ((a.x - b.x) ** 2 + (a.z - b.z) ** 2 > R * R || (a.ai === 'traffic' && b.ai === 'traffic')) continue;
      for (const p of this.circles(a)) for (const q of this.circles(b)) {
        const dx = p.x - q.x, dz = p.z - q.z, d = Math.hypot(dx, dz) || 0.01, o = p.r + q.r - d;
        if (o <= 0) continue;
        const nx = dx / d, nz = dz / d, ma = a.s.hp, mb = b.s.hp, wa = mb / (ma + mb), wb = 1 - wa, rel = (b.vx - a.vx) * nx + (b.vz - a.vz) * nz;
        a.x += nx * o * wa; a.z += nz * o * wa; b.x -= nx * o * wb; b.z -= nz * o * wb;
        if (rel > 0) { a.vx += nx * rel * wa * 1.1; a.vz += nz * rel * wa * 1.1; b.vx -= nx * rel * wb * 1.1; b.vz -= nz * rel * wb * 1.1; this.smash(a, rel * 0.8); this.smash(b, rel * 0.8); if (b.ai === 'traffic') b.v = 0; if (a.ai === 'traffic') a.v = 0; }
      }
      this.wallsFor(a); this.wallsFor(b);
    }
  }
  pushFromCars(p, r) {
    for (const v of this.vehicles) {
      if (v === p.veh || (v.x - p.x) ** 2 + (v.z - p.z) ** 2 > 49) continue;
      const s = Math.sin(v.yaw), c = Math.cos(v.yaw), dx = p.x - v.x, dz = p.z - v.z, lx = dx * c - dz * s, lz = dx * s + dz * c;
      const hw = v.s.wid / 2 + r, hl = v.s.len / 2 + r;
      if (Math.abs(lx) >= hw || Math.abs(lz) >= hl) continue;
      const ox = hw - Math.abs(lx), oz = hl - Math.abs(lz), nx = ox < oz ? lx + Math.sign(lx || 1) * ox : lx, nz = ox < oz ? lz : lz + Math.sign(lz || 1) * oz;
      p.x = v.x + nx * c + nz * s; p.z = v.z - nx * s + nz * c;
      if (p === this.p && Math.abs(v.v) > 5) this.hurt(Math.abs(v.v) * 1.5 * 0.2);
    }
  }
  nearestVehicle(max = 3.4) {
    let best = null, bd = max;
    for (const v of this.vehicles) { const d = Math.min(...this.circles(v).map((c) => Math.hypot(c.x - this.p.x, c.z - this.p.z) - c.r)); if (d < bd && v.hp > 0) { bd = d; best = v; } }
    return best && this.col.sees(this.p.x, 1.3, this.p.z, best.x, 1.3, best.z, 1) ? best : null;
  }
  enterExit() {
    const p = this.p;
    if (p.veh) {
      const v = p.veh;
      if (Math.abs(v.v) > 9) return this.say('Slow down first');
      for (const [side, along] of [[1, 0], [-1, 0], [1, 1.5], [-1, 1.5], [0, v.s.len / 2 + 0.8], [0, -v.s.len / 2 - 0.8]]) {
        const o = side * (v.s.wid / 2 + 0.6), q = { x: v.x + Math.cos(v.yaw) * o - Math.sin(v.yaw) * along, z: v.z - Math.sin(v.yaw) * o - Math.cos(v.yaw) * along };
        const h = this.col.push({ ...q }, PR, 0, 1.8);
        if (Math.hypot(h.x, h.z) > 0.05) continue;
        p.x = q.x; p.z = q.z; p.y = 0; p.veh = null; v.vx = v.vz = v.v = 0; p.yaw = v.yaw; p.pitch = 0; this.emit('look', { yaw: p.yaw, pitch: 0 }); this.emit('door', { x: v.x, z: v.z }); return;
      }
      return this.say('No room to get out here');
    }
    const v = this.nearestVehicle(); if (!v) return;
    if (v.ai) {
      const d = this.npc('ped', v.x + Math.cos(v.yaw) * (v.s.wid / 2 + 0.6), v.z - Math.sin(v.yaw) * (v.s.wid / 2 + 0.6), { col: 0x355070, flee: 12, temp: 30 });
      this.col.push(d, 0.3, 0, 1.8); this.crime(v.type === 'police' ? 3 : 1, 'Car theft');
    } else if (v.type === 'police') this.crime(2, 'Nicked a police car');
    v.ai = null; v.occ = 0; v.driver = null; p.veh = v; p.x = v.x; p.z = v.z; p.y = 0; p.hold = 0; this.menu = null;
    this.emit('door', { x: v.x, z: v.z }); this.say(v.s.name);
  }

  // ---------- crime and police ----------
  crime(level, why) {
    const before = this.wanted; this.wanted = Math.min(5, Math.max(this.wanted, level)); this.unseen = 0;
    if (this.wanted > before) { this.say(why + ': the police are after you', 'bad'); this.emit('wanted'); }
  }
  escalate() { if (this.wanted < 5) { this.wanted++; this.emit('wanted'); } this.unseen = 0; }
  hurt(n) {
    const p = this.p; if (p.dead) return;
    const a = Math.min(p.armour, n * 0.7); p.armour -= a; p.hp -= n - a; this.sinceHurt = 0; this.emit('hurt');
    if (p.hp <= 0) this.lose('dead');
  }
  lose(how) {
    const p = this.p, lost = p.cash; p.cash = 0; p.loot = { gold: 0, jewels: 0 }; p.veh = null; p.vx = p.vz = p.vy = 0; p.y = 0; p.hold = 0; this.menu = null; this.wanted = 0; this.arrest = 0; p.hp = 100;
    this.npcs = this.npcs.filter((n) => n.role !== 'cop' || n.beat); for (const n of this.npcs) { n.chase = 0; n.alert = 0; }
    this.vehicles = this.vehicles.filter((v) => v.ai !== 'police');
    if (how === 'busted') {
      p.armour = 0; p.outfit = 'jumpsuit'; p.tools = {}; p.x = SPAWN.x; p.z = SPAWN.z; p.yaw = SPAWN.yaw;
      for (const k of ['lockpick', 'cell', 'keycard', 'gate']) this.flags[k] = false;
      for (const it of this.world.items) if (it.kind === 'lockpick' || it.kind === 'keycard') it.readyAt = 0;
      this.lock('cell', true); this.lock('gate', true); this.guards(); this.goal = 0;
    } else { const b = this.world.buildings.find((q) => q.type === 'pharmacy'); p.x = b.door.x; p.z = b.door.z; p.yaw = b.face === 's' ? Math.PI : 0; }
    p.pitch = 0; this.emit('look', { yaw: p.yaw, pitch: 0 }); this.emit(how, { lost });
  }
  lock(name, on) { const d = this.world.solidDoors[name]; d.box.off = !on; const b = d.box; this.nav.refresh(b.x0, b.z0, b.x1, b.z1); this.fieldT = 0; }
  playerPos() { return this.p; }
  copSees(n, range) {
    const p = this.p, d = Math.hypot(n.x - p.x, n.z - p.z);
    return d < range && this.col.sees(n.x, 1.6, n.z, p.x, p.y + 1.3, p.z, 0.3);
  }
  police(dt) {
    const p = this.p; let seen = false;
    this.fieldT -= dt;
    const chasing = this.wanted > 0;
    if (chasing && this.fieldT <= 0) { this.field = this.nav.field(p.x, p.z); this.fieldT = 0.35; }
    let grabbing = false;
    for (const n of this.npcs) {
      if ((n.role !== 'cop' && n.role !== 'guard') || n.down) continue;
      const d = Math.hypot(n.x - p.x, n.z - p.z), see = d < 45 && this.copSees(n, 42);
      if (chasing && see) seen = true;
      const prisonOnly = n.role === 'guard';
      if (!chasing) {
        n.chase = 0;
        const front = -Math.sin(n.yaw) * (p.x - n.x) - Math.cos(n.yaw) * (p.z - n.z) > d * 0.35;
        const suspicious = prisonOnly ? inRect(p.x, p.z, PRISON) && !inRect(p.x, p.z, CELL_RECT) && d < 13 : p.outfit === 'jumpsuit' && !p.veh && d < 11 && !inRect(p.x, p.z, PRISON);
        n.alert = clamp(n.alert + (suspicious && see && front ? dt : -dt), 0, 2);
        if (n.alert > 1.1) this.crime(1, prisonOnly ? 'A guard spotted you out of your cell' : 'An officer spotted the jumpsuit');
        continue;
      }
      if (prisonOnly && !inRect(p.x, p.z, PRISON, 2)) { n.chase = 0; continue; }
      if (n.beat && d > 60) { n.chase = 0; continue; }
      n.chase = 1;
      const armed = this.wanted >= 3 && !prisonOnly;
      if (armed && see && d < 26 && d > 2) {
        n.yaw = turnTo(n.yaw, yawOf(p.x - n.x, p.z - n.z), 6 * dt); n.cool -= dt;
        if (n.cool <= 0) { n.cool = 0.75 + this.rnd() * 0.5; const hit = this.rnd() < clamp(0.75 - d / 40 - (p.moving > 5 ? 0.2 : 0), 0.12, 0.8); this.emit('shot', { from: n, x: n.x, y: 1.45, z: n.z, tx: p.x + (hit ? 0 : this.rnd() - 0.5), ty: p.y + 1.2, tz: p.z + (hit ? 0 : this.rnd() - 0.5), w: 'smg', enemy: true }); if (hit) { if (p.veh) p.veh.hp -= 5; this.hurt(p.veh ? 3 : 7); } }
      }
      const stopAt = armed && see ? 9 : 0.95;
      if (d > stopAt) {
        const go = d < 3 && see ? p : this.field && this.field.next(n.x, n.z);
        if (go) this.walk(n, go.x, go.z, prisonOnly ? 4.9 : 5.6, dt); else n.speed = 0;
      } else n.speed = 0;
      if (d < (p.veh ? 3.2 : 1.7) && (!p.veh || Math.abs(p.veh.v) < 2.5) && see) grabbing = true;
    }
    this.arrest = grabbing ? this.arrest + dt : Math.max(0, this.arrest - dt * 2);
    if (this.arrest > 1.4) return this.lose('busted');
    if (!chasing) { this.tidyPolice(); return; }
    this.unseen = seen ? 0 : this.unseen + dt;
    if (this.unseen > 11) { this.wanted--; this.unseen = 4; if (!this.wanted) { this.say('You lost them', 'good'); this.unseen = 0; } }
    // Reinforcements drive in, unless you are still inside the prison walls
    if (inRect(p.x, p.z, PRISON)) return;
    this.sincePolice -= dt;
    const cars = this.vehicles.filter((v) => v.ai === 'police').length, feet = this.npcs.filter((n) => n.role === 'cop' && !n.beat).length;
    if (this.sincePolice <= 0 && cars < [0, 1, 1, 2, 2, 3][this.wanted] && feet < [0, 2, 3, 5, 6, 8][this.wanted]) { this.sincePolice = 5; this.policeCar(); }
    this.tidyPolice();
  }
  tidyPolice() {
    const p = this.p, far = (o, d) => Math.hypot(o.x - p.x, o.z - p.z) > d;
    this.npcs = this.npcs.filter((n) => !(n.role === 'cop' && !n.beat && far(n, this.wanted ? 60 : 32)));
    this.vehicles = this.vehicles.filter((v) => v === p.veh || !((v.ai === 'police' && far(v, this.wanted ? 170 : 45)) || (v.left && far(v, 70))));
    if (!this.wanted) for (const v of this.vehicles) if (v.ai === 'police') { v.siren = false; }
  }
  policeCar() {
    const p = this.p, spots = [];
    for (let i = 0; i <= COLS; i++) for (let j = 0; j <= ROWS; j++) { const n = node(i, j), d = Math.hypot(n.x - p.x, n.z - p.z); if (d > 50 && !this.vehicles.some((v) => Math.hypot(v.x - n.x, v.z - n.z) < 8)) spots.push({ i, j, d, ...n }); }
    spots.sort((a, b) => a.d - b.d); const s = spots[Math.floor(this.rnd() * Math.min(3, spots.length))]; if (!s) return;
    this.vehicle('police', s.x, s.z, yawOf(p.x - s.x, p.z - s.z), { ai: 'police', occ: 2, siren: true, stuck: 0, back: 0 });
  }
  drivePolice(v, dt) {
    const p = this.p, d = Math.hypot(p.x - v.x, p.z - v.z);
    if (!this.wanted) { this.drive(v, 0, 0, true, dt); return; }
    const slow = !p.veh || Math.abs(p.veh.v) < 4;
    if (v.occ && slow && (d < 17 || (d < 34 && v.stuck > 2))) {
      this.drive(v, 0, 0, true, dt);
      if (Math.abs(v.v) < 1.5) {
        for (let k = 0; k < v.occ; k++) { const s = k ? -1 : 1, n = this.npc('cop', v.x + Math.cos(v.yaw) * s * 1.6, v.z - Math.sin(v.yaw) * s * 1.6, { col: 0x101820, chase: 1 }); this.col.push(n, 0.3, 0, 1.8); }
        v.occ = 0; v.ai = null; v.left = true;
      }
      return;
    }
    let tx = p.x, tz = p.z;
    if (d > 30 || !this.col.sees(v.x, 1.2, v.z, p.x, 1.2, p.z, 1)) { // go junction to junction along the streets
      const ci = clamp(Math.round((v.x - 7) / PITCH), 0, COLS), cj = clamp(Math.round((v.z - 7) / PITCH), 0, ROWS);
      if (!v.goal || Math.hypot(v.goal.x - v.x, v.goal.z - v.z) < 9) {
        const cost = (i, j) => { const n = node(i, j); return Math.hypot(n.x - p.x, n.z - p.z); };
        const o = this.neighbours([ci, cj], v.last).sort((a, b) => cost(...a) - cost(...b)); v.last = [ci, cj]; v.goal = o[0] ? node(...o[0]) : node(ci, cj);
      }
      tx = v.goal.x; tz = v.goal.z;
    } else { v.goal = null; v.last = null; }
    let da = (yawOf(tx - v.x, tz - v.z) - v.yaw) % (Math.PI * 2); if (da > Math.PI) da -= Math.PI * 2; if (da < -Math.PI) da += Math.PI * 2;
    if (v.back > 0) { v.back -= dt; this.drive(v, -1, da > 0 ? 1 : -1, false, dt); return; }
    v.stuck = Math.abs(v.v) < 1.2 ? v.stuck + dt : 0; if (v.stuck > 1.6) { v.back = 1.1; if (v.stuck < 2) v.stuck = 1.9; v.goal = null; v.last = null; }
    const want = Math.abs(da) > 0.7 ? 7 : 24; this.drive(v, v.v < want ? 1 : -0.4, clamp(-da * 2, -1, 1), false, dt);
  }
  walk(n, x, z, speed, dt) {
    const dx = x - n.x, dz = z - n.z, d = Math.hypot(dx, dz); if (d < 0.05) { n.speed = 0; return true; }
    const s = Math.min(d, speed * dt); n.x += (dx / d) * s; n.z += (dz / d) * s; n.yaw = turnTo(n.yaw, yawOf(dx, dz), 9 * dt); n.speed = speed;
    this.col.push(n, 0.3, 0, 1.8); this.pushFromCars(n, 0.3); return d < 0.4;
  }
  hitNpc(n, dmg, melee) {
    if (n.down) return;
    n.hp -= dmg; this.emit('hitmark', { x: n.x, z: n.z });
    if (n.role === 'cop' || n.role === 'guard') { this.crime(n.role === 'guard' ? 1 : 3, 'Assaulting an officer'); } else this.crime(melee ? 1 : 2, 'Assault');
    if (n.role === 'keeper') n.scared = 20; else if (n.role === 'ped') n.flee = 14;
    if (n.hp <= 0) { n.down = 25; n.speed = 0; this.emit('down', { x: n.x, z: n.z }); if (n.role === 'cop') this.escalate(); if (n.role === 'ped') { const c = 5 + Math.floor(this.rnd() * 60); this.p.cash += c; this.say('+' + money(c), 'good'); } }
  }
  people(dt) {
    const p = this.p;
    for (const n of this.npcs) {
      if (n.down) { n.down -= dt; if (n.down <= 0) { n.down = 0; n.hp = 100; } continue; }
      if (n.scared > 0) n.scared -= dt;
      if (n.role === 'keeper') { n.speed = 0; if (Math.hypot(p.x - n.x, p.z - n.z) < 9) n.yaw = turnTo(n.yaw, yawOf(p.x - n.x, p.z - n.z), 4 * dt); continue; }
      if (n.chase) continue;
      if (n.role === 'guard') { const t = n.to ? n.b2 : n.a; if (this.walk(n, t.x, t.z, 1.5, dt)) n.to = n.to ? 0 : 1; continue; }
      if (n.loop) {
        const run = n.flee > 0; if (run) n.flee -= dt;
        // Walk back to the pavement loop after a chase before carrying on
        if (n.off) { const q = { ...n }; this.onLoop(q); if (!this.off(n, q, dt)) continue; n.off = false; }
        const block = !run && !p.veh && Math.hypot(p.x - n.x, p.z - n.z) < 0.9;
        n.speed = block ? 0 : run ? 4.6 : n.pace; n.s += n.speed * n.dir * dt; this.onLoop(n);
      } else if (n.temp !== undefined) { n.temp -= dt; const dx = n.x - p.x, dz = n.z - p.z, d = Math.hypot(dx, dz) || 1; this.walk(n, n.x + (dx / d) * 3, n.z + (dz / d) * 3, 4, dt); n.x = clamp(n.x, 0.5, W - 0.5); n.z = clamp(n.z, 0.5, D - 0.5); }
      else n.speed = 0;
    }
    for (const n of this.npcs) if (n.chase && n.loop) n.off = true;
    this.npcs = this.npcs.filter((n) => !(n.temp <= 0 && Math.hypot(n.x - p.x, n.z - p.z) > 25));
    // Being hit by a car
    for (const v of this.vehicles) {
      const sp = Math.abs(v.v); if (sp < 4 || v.ai === 'traffic') continue;
      for (const n of this.npcs) {
        if (n.down || n.role === 'keeper' || (n.x - v.x) ** 2 + (n.z - v.z) ** 2 > 36) continue;
        if (this.circles(v).some((c) => (c.x - n.x) ** 2 + (c.z - n.z) ** 2 < (c.r + 0.35) ** 2)) { if (v === p.veh) this.hitNpc(n, sp * 9, true); else n.flee = 5; }
      }
    }
  }
  off(n, q, dt) { const d = Math.hypot(q.x - n.x, q.z - n.z); if (d > 40) { n.x = q.x; n.z = q.z; return true; } if (d < 0.6) return true; const f = (n.fieldT ?? 0) <= this.t ? ((n.fieldT = this.t + 1.5), (n.field = this.nav.field(q.x, q.z, 45))) : n.field; const g = f && f.next(n.x, n.z); if (!g) { n.x = q.x; n.z = q.z; return true; } this.walk(n, g.x, g.z, 2.2, dt); return false; }

  // ---------- weapons and paint ----------
  aim() { const { yaw, pitch } = this.p, c = Math.cos(pitch); return { x: -Math.sin(yaw) * c, y: Math.sin(pitch), z: -Math.cos(yaw) * c }; }
  select(k) { const p = this.p; if (k !== 'spray' ? p.weapons[k] : p.paint > 0) { if (p.slot !== k) { p.slot = k; p.reload = 0; p.cool = 0.15; this.emit('switch'); } } }
  cycle(dir) { const own = SLOTS.filter((k) => (k === 'spray' ? this.p.paint > 0 : this.p.weapons[k])); this.select(own[(own.indexOf(this.p.slot) + dir + own.length) % own.length]); }
  reload() { const p = this.p, w = WEAPONS[p.slot]; if (!w.ammo || p.reload > 0 || p.weapons[p.slot].mag >= w.mag || !p.ammo[w.ammo]) return; p.reload = w.reload; this.emit('reload'); }
  fire(dt, first) {
    const p = this.p, w = WEAPONS[p.slot]; if (p.cool > 0 || p.reload > 0) return;
    const e = { x: p.x, y: p.y + EYE, z: p.z }, a = this.aim();
    if (p.slot === 'spray') return this.sprayAt(e, a, first);
    if (!w.auto && !first) return;
    p.cool = w.rate;
    if (w.melee) {
      p.swing = 0.3; this.emit('swing');
      let best = null, bd = w.range;
      for (const n of this.npcs) { const dx = n.x - p.x, dz = n.z - p.z, d = Math.hypot(dx, dz); if (!n.down && d < bd && (dx * a.x + dz * a.z) / (d || 1) > 0.6 && this.col.sees(e.x, 1.3, e.z, n.x, 1.3, n.z, 0.3)) { bd = d; best = n; } }
      if (best) { this.hitNpc(best, w.dmg, true); this.emit('thump'); } return;
    }
    const s = p.weapons[p.slot];
    if (!s.mag) { this.emit('empty'); this.reload(); if (!p.ammo[w.ammo] && first) this.say('Out of ammo. Any gun shop sells more.'); return; }
    s.mag--; let end = null;
    for (let k = 0; k < (w.pellets || 1); k++) {
      const g = () => (this.rnd() + this.rnd() - 1) * w.spread * 1.6, dx = a.x + g(), dy = a.y + g(), dz = a.z + g(), l = Math.hypot(dx, dy, dz), D3 = [dx / l, dy / l, dz / l];
      const hit = this.col.ray(e.x, e.y, e.z, ...D3, w.range); let t = hit.t, who = null;
      for (const n of this.npcs) { if (n.down || Math.hypot(n.x - p.x, n.z - p.z) > w.range) continue; const h = rayBox(e.x, e.y, e.z, ...D3, { x0: n.x - 0.32, x1: n.x + 0.32, y0: 0, y1: 1.82, z0: n.z - 0.32, z1: n.z + 0.32 }); if (h && h.t < t) { t = h.t; who = n; } }
      let car = null;
      for (const v of this.vehicles) { const c = Math.cos(v.yaw), sn = Math.sin(v.yaw), ox = e.x - v.x, oz = e.z - v.z; const h = rayBox(ox * c - oz * sn, e.y, ox * sn + oz * c, D3[0] * c - D3[2] * sn, D3[1], D3[0] * sn + D3[2] * c, { x0: -v.s.wid / 2, x1: v.s.wid / 2, y0: 0.2, y1: v.s.hgt, z0: -v.s.len / 2, z1: v.s.len / 2 }); if (h && h.t < t) { t = h.t; who = null; car = v; } }
      end = { tx: e.x + D3[0] * t, ty: e.y + D3[1] * t, tz: e.z + D3[2] * t };
      if (who) this.hitNpc(who, w.dmg * (end.ty > 1.5 ? 2 : 1), false); else if (car) car.hp -= w.dmg * 0.4;
      if (t < w.range) this.emit('impact', { ...end, soft: !!who });
    }
    this.emit('shot', { ...e, ...end, w: p.slot });
    for (const n of this.npcs) if (Math.hypot(n.x - p.x, n.z - p.z) < 28) { if (n.role === 'ped') n.flee = 10; if (n.role === 'keeper') n.scared = 12; }
    if (this.npcs.some((n) => !n.down && (n.role === 'ped' || n.role === 'cop' || n.role === 'guard' || n.role === 'keeper') && Math.hypot(n.x - p.x, n.z - p.z) < 28)) this.crime(2, 'Shots fired');
    if (!s.mag) this.reload();
  }
  sprayAt(e, a) {
    const p = this.p; if (p.paint <= 0) { this.say('Empty can. Corner and hardware shops sell more.'); p.slot = 'fists'; return; }
    p.cool = 0.025; p.paint--; const h = this.col.ray(e.x, e.y, e.z, a.x, a.y, a.z, 4.2); this.emit('hiss'); if (!h.hit) return;
    const j = () => (this.rnd() - 0.5) * 0.06, d = { x: e.x + a.x * h.t + h.nx * 0.03 + (h.nx ? 0 : j()), y: e.y + a.y * h.t + h.ny * 0.09 + (h.ny ? 0 : j()), z: e.z + a.z * h.t + h.nz * 0.03 + (h.nz ? 0 : j()), nx: h.nx, ny: h.ny, nz: h.nz, c: p.colour, s: 0.11 + this.rnd() * 0.05 + h.t * 0.02 };
    this.addPaint(d); this.stats.dabs++;
    // A tag is one good burst at a spot away from your last one
    const L = this.lastTag; if (!L || Math.hypot(L.x - d.x, L.y - d.y, L.z - d.z) > 3) this.lastTag = { x: d.x, y: d.y, z: d.z, n: 1 }; else if (++L.n === 30) { this.stats.tags++; this.say('Tag ' + this.stats.tags + ' sprayed', 'good'); }
    if (!inRect(p.x, p.z, PRISON) && this.stats.dabs % 20 === 0 && this.npcs.some((n) => n.role === 'cop' && !n.down && this.copSees(n, 22))) this.crime(1, 'Graffiti');
  }
  addPaint(d) { if (this.paint.length >= MAX_PAINT) this.paint.shift(); this.paint.push(d); this.emit('paint', { d }); }
  heal() {
    const p = this.p; if (p.hp >= 100) return this.say('You\'re in good nick already');
    const need = 100 - p.hp, own = Object.keys(MEDS).filter((k) => p.meds[k] > 0); if (!own.length) return this.say('No medical supplies. Try a pharmacy.');
    const k = own.find((m) => MEDS[m] >= need) || own[own.length - 1]; p.meds[k]--; p.hp = Math.min(100, p.hp + MEDS[k]); this.emit('heal'); this.say(ITEMS[k].name + ' used', 'good');
  }

  // ---------- things you can use ----------
  give(k) {
    const p = this.p, i = ITEMS[k];
    if (i.weapon) { const had = p.weapons[i.weapon], w = WEAPONS[i.weapon]; if (!had) p.weapons[i.weapon] = { mag: w.mag || 0 }; else if (w.ammo) p.ammo[w.ammo] += w.mag; this.select(i.weapon); }
    if (i.ammo) p.ammo[i.ammo[0]] += i.ammo[1];
    if (i.armour) p.armour = Math.max(p.armour, i.armour);
    if (i.med) p.meds[i.med]++;
    if (i.food) p.hp = Math.min(100, p.hp + i.food);
    if (i.boost) p.boost = i.boost;
    if (i.tool) p.tools[i.tool] = true;
    if (i.paint) { p.paint += i.paint; }
    if (i.outfit) p.outfit = i.outfit;
    this.emit('pickup');
  }
  prompt(it) { // what the screen offers for this thing, or null when there is nothing to do
    const p = this.p, i = it.item && ITEMS[it.item];
    if (it.readyAt > this.t) return null;
    switch (it.kind) {
      case 'lockpick': return { text: 'Take the lockpick' };
      case 'keycard': return { text: 'Take the keycard' };
      case 'cell': return this.flags.cell ? null : this.flags.lockpick ? { text: 'Pick the lock', hold: it.hold } : { text: 'Locked. There must be something under the bunk', no: true };
      case 'gate': return this.flags.gate ? null : this.flags.keycard ? { text: 'Open the main gate', hold: it.hold } : { text: 'Needs a keycard from the guards\' office', no: true };
      case 'gift': return { text: 'Take ' + i.name.toLowerCase() };
      case 'product': return p.cash >= i.price ? { text: `Buy ${i.name}, ${money(i.price)}` } : { text: `${i.name}, ${money(i.price)}. Not enough cash: hold to steal`, hold: 1.4, steal: true };
      case 'evidence': return { text: 'Take ' + i.name + ' from the evidence room', hold: it.hold };
      case 'till': return { text: 'Empty the till', hold: it.hold };
      case 'cash': return { text: 'Grab the cash', hold: it.hold };
      case 'gold': return { text: 'Grab the gold bars', hold: it.hold };
      case 'jewel': return { text: 'Smash the case', hold: it.hold };
      case 'search': return { text: 'Search', hold: it.hold };
      case 'wardrobe': return { text: 'Borrow some clothes', hold: it.hold };
      case 'safe': return p.tools.crowbar || p.tools.drill ? { text: 'Crack the safe', hold: it.hold } : { text: 'Safe. Needs a crowbar', no: true };
      case 'vault': return this.flags.vault ? null : p.tools.drill ? { text: 'Drill the vault', hold: it.hold } : { text: 'Vault. Needs a drill from a hardware shop', no: true };
      case 'atm': return { text: 'Use the cash machine' };
      case 'tube': return { text: 'Take the Tube' };
      case 'garage': return { text: 'Talk to the mechanic' };
      case 'pawn': return { text: 'Sell your loot' };
    }
    return null;
  }
  use(it, q) {
    const p = this.p, i = it.item && ITEMS[it.item], b = this.world.buildings[it.b], later = (s) => { it.readyAt = this.t + s; };
    const take = (n, s) => { p.cash += n; later(s); this.say('+' + money(n), 'good'); this.emit('cash'); };
    const scare = () => { for (const n of this.npcs) if (n.role === 'keeper' && n.b === it.b) n.scared = 25; };
    switch (it.kind) {
      case 'lockpick': case 'keycard': this.flags[it.kind] = true; it.readyAt = Infinity; this.emit('pickup'); this.say(it.kind === 'keycard' ? 'Keycard taken' : 'Lockpick taken', 'good'); break;
      case 'cell': case 'gate': this.flags[it.kind] = true; this.lock(it.kind, false); this.emit('unlock'); if (it.kind === 'gate') { this.say('You\'re out. Welcome to London.', 'good'); this.crime(1, 'Prison break'); } break;
      case 'gift': this.give(it.item); it.readyAt = Infinity; this.say(i.name + ' taken. Press 7 to use it', 'good'); break;
      case 'product':
        if (q.steal) { this.give(it.item); later(20); scare(); this.crime(1, 'Shoplifting'); this.say('Stole ' + i.name); } else { p.cash -= i.price; this.give(it.item); this.say(i.name + ' bought', 'good'); }
        break;
      case 'evidence': this.give(it.item); later(300); scare(); this.crime(3, 'Raiding the police station'); break;
      case 'till': take(it.amount + Math.floor(this.rnd() * 80), 240); scare(); this.crime(2, 'Robbing ' + b.name); break;
      case 'cash': take(it.amount, 300); if (it.vault) this.flags.vaultLoot = true; scare(); this.crime(it.vault ? 4 : 3, 'Robbing the bank'); break;
      case 'gold': p.loot.gold += 4; later(300); this.flags.vaultLoot = true; this.say('4 gold bars. A pawnbroker will buy them', 'good'); this.emit('cash'); this.crime(4, 'Robbing the bank'); break;
      case 'jewel': p.loot.jewels += 3; later(240); scare(); this.emit('smash'); this.say('Jewels taken. A pawnbroker will buy them', 'good'); this.crime(2, 'Robbing ' + b.name); break;
      case 'search': { const n = it.stash || 15 + Math.floor(this.rnd() * 90); if (it.b !== undefined && this.rnd() < 0.3) this.give('bandage'); take(n, 240); break; }
      case 'wardrobe': p.outfit = ['tracksuit', 'parka', 'suit'][it.id % 3]; later(60); this.emit('pickup'); this.say('New clothes. Nobody will look twice', 'good'); break;
      case 'safe': take(700 + Math.floor(this.rnd() * 900), 300); this.crime(1, 'Safe cracking'); break;
      case 'vault': this.flags.vault = true; this.lock('vault', false); this.emit('unlock'); this.say('The vault is open', 'good'); this.crime(4, 'Bank job'); break;
      case 'atm': this.openMenu(it, 'atm'); break;
      case 'tube': this.openMenu(it, 'tube'); break;
      case 'garage': this.openMenu(it, 'garage'); break;
      case 'pawn': {
        const n = p.loot.gold * 1500 + p.loot.jewels * 400; if (!n) this.say('Bring me gold or jewels'); else { p.loot = { gold: 0, jewels: 0 }; p.cash += n; this.say('Sold for ' + money(n), 'good'); this.emit('cash'); }
      }
    }
  }
  openMenu(it, kind) {
    const p = this.p, close = () => { this.menu = null; }, m = { kind, x: p.x, z: p.z, title: '', options: [] }, add = (label, act) => m.options.push({ label, act });
    if (kind === 'atm') {
      m.title = 'Cash machine. In the bank: ' + money(p.bank);
      add('Deposit all, ' + money(p.cash), () => { p.bank += p.cash; if (p.cash) this.emit('cash'); p.cash = 0; close(); this.say('In the bank: ' + money(p.bank), 'good'); });
      for (const n of [100, 1000]) add('Withdraw ' + money(n), () => { const k = Math.min(n, p.bank); p.bank -= k; p.cash += k; close(); this.say(k ? '+' + money(k) : 'Nothing in the bank'); });
      add(p.tools.crowbar || p.tools.drill ? 'Break it open' : 'Break it open (needs a crowbar)', () => { if (!p.tools.crowbar && !p.tools.drill) return this.say('A hardware shop sells crowbars'); close(); const n = 600 + Math.floor(this.rnd() * 700); p.cash += n; it.readyAt = this.t + 300; this.emit('smash'); this.say('+' + money(n), 'good'); this.crime(2, 'Breaking a cash machine'); });
    } else if (kind === 'tube') {
      const here = this.world.buildings[it.b]; m.title = here.name + ' station. Ride free, buskers permitting';
      for (const s of this.world.stations) if (s !== here) add('Travel to ' + s.name, () => { if (this.wanted) { close(); return this.say('Not with the police on you', 'bad'); } close(); p.x = s.inside.x; p.z = s.inside.z; p.yaw = s.face === 's' ? Math.PI : 0; p.vx = p.vz = 0; this.emit('look', { yaw: p.yaw, pitch: 0 }); this.emit('travel', { name: s.name }); });
    } else {
      m.title = this.world.buildings[it.b].name;
      const bay = this.world.buildings[it.b].bay, car = this.vehicles.filter((v) => !v.ai && Math.hypot(v.x - bay.x, v.z - bay.z) < 16).sort((a, b) => Math.hypot(a.x - bay.x, a.z - bay.z) - Math.hypot(b.x - bay.x, b.z - bay.z))[0];
      const pay = (n, f) => () => { if (!car) return this.say('Park a car outside first'); if (p.cash < n) return this.say('You need ' + money(n)); p.cash -= n; close(); f(); };
      add('Repair the car outside, £100', pay(100, () => { car.hp = car.s.hp; this.say(car.s.name + ' fixed', 'good'); this.emit('unlock'); }));
      add('Respray it and lose the police, £250', pay(250, () => { car.col = [0x9b2226, 0x3d5a80, 0x2a6f4e, 0x5a189a, 0xffb703][Math.floor(this.rnd() * 5)]; car.repaint = (car.repaint || 0) + 1; this.wanted = 0; this.unseen = 0; this.say('Fresh paint, clean slate', 'good'); this.emit('hiss'); }));
    }
    add('Leave', close); this.menu = m; this.emit('menu');
  }
  choose(k) { const o = this.menu?.options[k]; if (o) { o.act(); this.emit('click'); } }
  findTarget() {
    const p = this.p, a = this.aim(), ey = p.y + EYE; let best = null, bs = 0.55;
    for (const it of this.world.items) {
      const dx = it.x - p.x, dz = it.z - p.z, f = Math.hypot(dx, dz); if (f > 2.5) continue;
      const dy = it.y - ey, d = Math.hypot(f, dy), dot = (dx * a.x + dy * a.y + dz * a.z) / (d || 1), s = dot - f * 0.08;
      if (s <= bs || !this.prompt(it) || !this.col.sees(p.x, ey, p.z, it.x, it.y, it.z, 0.75)) continue;
      bs = s; best = it;
    }
    return best;
  }

  // ---------- main step ----------
  step(dt, input) {
    const p = this.p; this.t += dt; this.sinceHurt += dt;
    p.yaw = input.yaw ?? p.yaw; p.pitch = input.pitch ?? p.pitch;
    for (const a of input.actions || []) {
      if (a.startsWith('slot:')) { const n = +a.slice(5); if (this.menu) this.choose(n - 1); else if (!p.veh) this.select(SLOTS[n - 1]); }
      else if (a === 'vehicle') this.enterExit(); else if (a === 'reload') this.reload(); else if (a === 'heal') this.heal(); else if (a === 'next') this.cycle(1); else if (a === 'prev') this.cycle(-1);
      else if (a === 'colour') { p.colour = (p.colour + 1) % SPRAY_COLOURS.length; if (p.paint > 0 && !p.veh) this.select('spray'); }
    }
    p.cool -= dt; p.swing = Math.max(0, p.swing - dt); p.boost = Math.max(0, p.boost - dt);
    if (p.reload > 0) { p.reload -= dt; if (p.reload <= 0) { const w = WEAPONS[p.slot], s = p.weapons[p.slot], n = Math.min(w.mag - s.mag, p.ammo[w.ammo]); s.mag += n; p.ammo[w.ammo] -= n; } }
    if (p.veh) {
      p.target = null; this.drive(p.veh, clamp(input.mz || 0, -1, 1), clamp(input.mx || 0, -1, 1), input.jump, dt); p.x = p.veh.x; p.z = p.veh.z; p.moving = Math.abs(p.veh.v);
    } else {
      let mx = input.mx || 0, mz = input.mz || 0; const l = Math.hypot(mx, mz); if (l > 1) { mx /= l; mz /= l; }
      const run = input.sprint && mz > 0.1 && p.stamina > 1, sp = (run ? 7.2 : 4.3) * (p.boost ? 1.25 : 1), s = Math.sin(p.yaw), c = Math.cos(p.yaw);
      if (run && l && !p.boost) p.stamina = Math.max(0, p.stamina - 9 * dt); else p.stamina = Math.min(100, p.stamina + 14 * dt);
      const k = Math.min(1, 12 * dt); p.vx += ((mx * c - mz * s) * sp - p.vx) * k; p.vz += ((-mx * s - mz * c) * sp - p.vz) * k;
      p.x += p.vx * dt; p.z += p.vz * dt; this.col.push(p, PR, p.y, 1.8); this.pushFromCars(p, PR); this.col.push(p, PR, p.y, 1.8);
      p.x = clamp(p.x, 0.4, W - 0.4); p.z = clamp(p.z, 0.4, D - 0.4); p.moving = Math.hypot(p.vx, p.vz);
      const g = this.col.ground(p.x, p.z, p.y); if (input.jump && p.y <= g + 0.01 && p.vy <= 0) p.vy = 5; p.vy -= 14 * dt; p.y += p.vy * dt; if (p.y <= g) { p.y = g; p.vy = 0; }
      if (this.menu && Math.hypot(p.x - this.menu.x, p.z - this.menu.z) > 1.2) this.menu = null;
      const t = this.findTarget(); if (t !== p.target) { p.target = t; p.hold = 0; }
      const q = t && !this.menu ? this.prompt(t) : null;
      if (q && !q.no && input.use) { if (!q.hold) { if (!this.usedKey) this.use(t, q); } else if (!this.usedKey || p.hold > 0) { p.hold += dt; if (p.hold >= q.hold) { p.hold = 0; this.usedKey = true; this.use(t, q); } } } else p.hold = 0;
      if (!input.use) this.usedKey = false; else if (!p.hold) this.usedKey = true;
      if (input.fire && !this.menu) this.fire(dt, !this.wasFiring);
    }
    this.wasFiring = !!input.fire;
    if (this.sinceHurt > 9 && p.hp < 50) p.hp = Math.min(50, p.hp + 3 * dt);
    for (const v of this.vehicles) { if (v === p.veh) continue; if (v.ai === 'traffic') this.driveTraffic(v, dt); else if (v.ai === 'police') this.drivePolice(v, dt); else if (Math.abs(v.vx) + Math.abs(v.vz) > 0.02) this.drive(v, 0, 0, true, dt); }
    this.carsCollide(); if (p.veh) { p.x = p.veh.x; p.z = p.veh.z; }
    this.people(dt); this.police(dt);
    for (const d of this.world.doors) {
      let near = Math.hypot(d.x - p.x, d.z - p.z) < 3.2 && !p.veh;
      if (!near && Math.hypot(d.x - p.x, d.z - p.z) < 60) near = this.npcs.some((n) => n.chase && Math.abs(n.x - d.x) < 2.5 && Math.abs(n.z - d.z) < 2.5);
      const was = d.open; d.open = clamp(d.open + (near ? dt * 5 : -dt * 2.5), 0, 1); if (!was && d.open) this.emit('door', { x: d.x, z: d.z }); d.box.noRay = d.open > 0.35;
    }
    while (this.goal < OBJECTIVES.length && OBJECTIVES[this.goal][1](this)) { this.goal++; this.emit('objective', { done: this.goal }); }
  }

  save() {
    const p = this.p, q = {}; for (const k of ['hp', 'armour', 'cash', 'bank', 'weapons', 'ammo', 'paint', 'colour', 'tools', 'meds', 'loot', 'outfit']) q[k] = p[k];
    const r = (n) => Math.round(n * 1000) / 1000;
    return { v: 1, p: q, flags: { ...this.flags }, stats: { ...this.stats }, free: !inRect(p.x, p.z, PRISON), x: r(p.x), z: r(p.z), yaw: r(p.yaw), wanted: this.wanted, marks: this.paint.map((d) => [r(d.x), r(d.y), r(d.z), d.nx, d.ny, d.nz, d.c, r(d.s)]) };
  }
  load(s) {
    if (!s || s.v !== 1) return;
    Object.assign(this.p, JSON.parse(JSON.stringify(s.p))); this.p.hp = Math.max(20, this.p.hp); Object.assign(this.stats, s.stats);
    this.paint = (s.marks || []).map(([x, y, z, nx, ny, nz, c, k]) => ({ x, y, z, nx, ny, nz, c, s: k }));
    this.flags = { ...s.flags };
    for (const it of this.world.items) if (this.flags[it.kind] && (it.kind === 'lockpick' || it.kind === 'keycard')) it.readyAt = Infinity;
    for (const k of ['cell', 'gate', 'vault']) if (this.flags[k]) this.lock(k, false);
    const q = this.nav.freeNear(s.x, s.z, 40); if (q) { this.p.x = (q[0] + 0.5) / 2; this.p.z = (q[1] + 0.5) / 2; } this.p.yaw = s.yaw;
  }
}
