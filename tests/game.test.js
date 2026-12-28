import test from 'node:test';
import assert from 'node:assert/strict';
import { newGame, idle, walkTo, useItem, kind, escape, lookAt, DT } from './bot.js';
import { ITEMS, SHOPS, VEHICLES, WEAPONS } from '../src/catalog.js';
import { inRect } from '../src/sim.js';
import { PRISON, CELL_RECT, W, D } from '../src/world.js';

const calm = (g) => { const f = g.crime; g.crime = () => {}; g.npcs = g.npcs.filter((n) => n.role !== 'guard'); return f; };
const free = () => { const g = newGame(); calm(g); for (const k of ['cell', 'gate']) { g.flags[k] = true; g.lock(k, false); } g.vehicles = []; return g; };

test('you start locked in a prison cell', () => {
  const g = newGame(); assert.ok(inRect(g.p.x, g.p.z, CELL_RECT)); assert.equal(g.p.outfit, 'jumpsuit');
  idle(g, 8, { mz: 1, sprint: true, yaw: Math.PI }); assert.ok(inRect(g.p.x, g.p.z, CELL_RECT), 'the cell door holds'); assert.equal(g.wanted, 0);
});
test('a player can break out: lockpick, cell, keycard, gate, street', () => {
  const g = newGame(); assert.ok(escape(g)); assert.ok(walkTo(g, 36, 60)); assert.ok(!inRect(g.p.x, g.p.z, PRISON)); assert.equal(g.goal, 4); assert.ok(g.wanted >= 1);
});
test('every building can be walked into from the street', () => {
  const g = free(); assert.ok(walkTo(g, 36, 60)); const f = [];
  for (const b of g.world.buildings) { const field = g.nav.field(b.inside.x, b.inside.z, 700); if (!field?.next(g.p.x, g.p.z)) f.push(b.name + ' ' + b.id); }
  assert.deepEqual(f, []); assert.ok(g.world.buildings.length >= 60);
  for (const type of Object.keys(SHOPS)) { const b = g.world.buildings.find((q) => q.type === type); assert.ok(b, type); assert.ok(walkTo(g, b.inside.x, b.inside.z), 'walk into ' + type); assert.ok(inRect(g.p.x, g.p.z, b)); }
});
test('shops stock the right things', () => {
  const g = newGame(), sold = (t) => new Set(g.world.items.filter((i) => i.kind === 'product' && g.world.buildings[i.b].type === t).map((i) => i.item));
  for (const k of ['pistol', 'smg', 'shotgun', 'rifle', 'ammo9', 'ammoShell', 'ammoRifle', 'vest', 'plate']) assert.ok(sold('guns').has(k), k);
  for (const k of ['bandage', 'painkillers', 'kit', 'adrenaline']) assert.ok(sold('pharmacy').has(k), k);
  for (const [t, s] of Object.entries(SHOPS)) for (const k of s.sells) { assert.ok(ITEMS[k], k); assert.ok(sold(t).has(k), t + ' ' + k); }
});
test('everything on every shelf can be reached and bought', () => {
  const g = free(); g.p.cash = 1e6;
  const seen = new Set();
  for (const it of kind(g, 'product')) { const t = g.world.buildings[it.b].type, k = t + ':' + it.item; if (seen.has(k)) continue; seen.add(k); const c = g.p.cash; assert.ok(useItem(g, it), 'reach ' + k); assert.equal(c - g.p.cash, ITEMS[it.item].price, k); }
  assert.ok(g.p.weapons.rifle && g.p.tools.drill && g.p.meds.kit && g.p.armour === 100);
});
test('exactly six street cash machines, plus two inside the bank, and all work', () => {
  const g = free(), a = kind(g, 'atm'); assert.equal(a.filter((i) => !i.bank).length, 6); assert.equal(a.filter((i) => i.bank).length, 2);
  for (const it of a) { g.p.cash = 100; const b = g.p.bank; assert.ok(useItem(g, it), 'atm ' + it.id); g.step(DT, { actions: ['slot:1'] }); assert.equal(g.p.bank, b + 100); assert.equal(g.menu, null); }
});
test('the bank vault needs the drill, then pays out', () => {
  const g = free(), v = kind(g, 'vault')[0], gold = kind(g, 'gold')[0];
  assert.equal(g.prompt(v).no, true); assert.equal(g.nav.field(gold.x, gold.z + 1.2, 700)?.next(g.p.x, g.p.z), null, 'vault is sealed');
  g.p.tools.drill = true; assert.ok(useItem(g, v, 14)); for (const it of [...kind(g, 'gold'), ...kind(g, 'cash')]) assert.ok(useItem(g, it), it.kind);
  assert.equal(g.p.cash, 3 * 3000 + 4 * 450); assert.equal(g.p.loot.gold, 12); assert.ok(g.flags.vaultLoot);
  g.p.cash = 0; assert.ok(useItem(g, kind(g, 'pawn')[0])); assert.equal(g.p.cash, 18000);
});
test('tills, safes, homes, wardrobes, jewels, evidence and the Tube all work', () => {
  const g = free(); g.p.tools.crowbar = true; for (const k of ['till', 'safe', 'search', 'wardrobe', 'jewel', 'evidence', 'garage']) assert.ok(useItem(g, kind(g, k).at(-1)), k);
  g.menu = null; assert.ok(useItem(g, kind(g, 'tube')[0])); const x = g.p.x; g.step(DT, { actions: ['slot:1'] }); assert.ok(Math.abs(g.p.x - x) + 1 > 1 && g.world.stations.some((s) => s.name !== 'Marlow Road' && inRect(g.p.x, g.p.z, s)));
});
test('no cash means you can steal, and that brings the police', () => {
  const g = free(); delete g.crime; g.p.outfit = 'suit'; const it = kind(g, 'product').find((i) => i.item === 'pistol'); assert.ok(useItem(g, it)); assert.ok(g.p.weapons.pistol); assert.ok(g.wanted >= 1);
});
test('every vehicle drives, steers, stops at walls and lets you out', () => {
  for (const type of Object.keys(VEHICLES)) {
    const g = free(); g.npcs = []; g.p.x = 65 + VEHICLES[type].wid / 2 + 0.8; g.p.z = 68; const v = g.vehicle(type, 65, 68, 0); g.step(DT, { actions: ['vehicle'] }); assert.equal(g.p.veh, v, type);
    const z = v.z; idle(g, 2, { mz: 1 }); assert.ok(z - v.z > 5, type + ' moves forward'); const yaw = v.yaw; idle(g, 0.5, { mz: 1, mx: 1 }); assert.ok(v.yaw < yaw, type + ' steers right');
    idle(g, 12, { mz: 1 }); for (const c of g.circles(v)) { const q = { x: c.x, z: c.z }, h = g.col.push(q, c.r * 0.8, 0, 1.5, true); assert.ok(Math.hypot(h.x, h.z) < 0.35, type + ' not inside a wall'); }
    idle(g, 3, { jump: true }); g.step(DT, { actions: ['vehicle'] }); assert.equal(g.p.veh, null, type + ' exit');
  }
});
test('spray paint sticks to walls and the street, and survives a save', () => {
  const g = free(); g.p.x = 100; g.p.z = 14.8; g.p.paint = 500; g.step(DT, { actions: ['slot:7'] }); idle(g, 1.5, { fire: true, yaw: Math.PI, pitch: 0 }); assert.ok(g.paint.length > 20); assert.ok(g.paint.every((d) => d.nz === -1)); assert.equal(g.stats.tags, 1);
  const n = g.paint.length; g.step(DT, { actions: ['colour'] }); idle(g, 1, { fire: true, yaw: 0, pitch: -1 }); assert.ok(g.paint.slice(n + 2).every((d) => d.ny === 1 && d.c === 1));
  g.p.cash = 77; const h = newGame(JSON.parse(JSON.stringify(g.save()))); assert.equal(h.paint.length, g.paint.length); assert.equal(h.p.cash, 77);
});
test('guns shoot, reload and run dry', () => {
  const g = free(); g.p.x = 60; g.p.z = 65; for (const k of ['pistol', 'smg', 'shotgun', 'rifle']) { g.give(k); const w = WEAPONS[k]; g.p.ammo[w.ammo] = w.mag; g.select(k); idle(g, 0.3); for (let i = 0; i < 60 * 30; i++) g.step(DT, { yaw: 0, pitch: 0.3, fire: w.auto || i % 60 < 5 }); assert.equal(g.p.weapons[k].mag + g.p.ammo[w.ammo], 0, k); }
});
test('health kits heal and armour soaks damage', () => {
  const g = free(); g.give('kit'); g.give('vest'); g.hurt(60); assert.ok(g.p.hp > 60 && g.p.armour < 50); g.hurt(40); g.step(DT, { actions: ['heal'] }); assert.equal(g.p.hp, 100); assert.equal(g.p.meds.kit, 0);
});
test('police arrive, find you indoors and arrest you back to the cell', () => {
  const g = newGame(); for (const k of ['cell', 'gate']) { g.flags[k] = true; g.lock(k, false); } const b = g.world.buildings.find((q) => q.type === 'pub'); g.p.x = b.inside.x; g.p.z = b.inside.z; g.p.cash = 500; g.p.bank = 900; g.p.outfit = 'suit';
  let busted = false; for (let i = 0; i < 60 * 90 && !busted; i++) { if (g.wanted < 2) g.crime(2, 'test'); g.unseen = 0; g.step(DT, {}); busted = g.events.some((e) => e.type === 'busted'); g.events.length = 0; }
  assert.ok(busted); assert.ok(inRect(g.p.x, g.p.z, CELL_RECT)); assert.equal(g.p.cash, 0); assert.equal(g.p.bank, 900); assert.ok(escape(g), 'and you can break out again');
});
test('the police give up when you stay hidden', () => { const g = free(); delete g.crime; g.npcs = []; g.wanted = 1; g.policeCar = () => {}; g.p.x = 150; g.p.z = 65; idle(g, 13); assert.equal(g.wanted, 0); });
test('ten minutes of city life stays sane', () => {
  const g = newGame(), start = new Map(g.vehicles.filter((v) => v.ai).map((v) => [v, 0])); let last = new Map([...start.keys()].map((v) => [v, [v.x, v.z]]));
  for (let i = 0; i < 60 * 600; i++) { g.step(DT, {}); if (i % 60 === 0) for (const [v, [x, z]] of last) { start.set(v, start.get(v) + Math.hypot(v.x - x, v.z - z)); last.set(v, [v.x, v.z]); } g.events.length = 0; }
  for (const o of [...g.npcs, ...g.vehicles]) assert.ok(Number.isFinite(o.x + o.z + o.yaw) && o.x > -1 && o.x < W + 1 && o.z > -1 && o.z < D + 1);
  for (const [v, d] of start) assert.ok(d > 300, `${v.type} travelled ${d | 0} m`);
});
