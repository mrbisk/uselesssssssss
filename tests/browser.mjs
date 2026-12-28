// Opens the built game in a real browser and plays it with the keyboard. Screenshots go to $SHOTS when set.
import { chromium } from 'playwright';
import assert from 'node:assert/strict';
import { pathToFileURL } from 'node:url';
const shots = process.env.SHOTS, b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const pg = await b.newPage({ viewport: { width: 1280, height: 720 } }), errors = []; pg.on('pageerror', (e) => errors.push(String(e))); pg.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
pg.setDefaultTimeout(60000); const shot = async (n) => { if (shots) await pg.screenshot({ path: `${shots}/${n}.png`, timeout: 60000 }); };
const g = (f, a) => pg.evaluate(`(${f})(window.londonRun.game, ${JSON.stringify(a ?? null)})`), until = (f) => pg.waitForFunction(`(${f})(window.londonRun.game)`, null, { timeout: 60000 });
const place = (x, z, yaw, pitch = 0) => pg.evaluate(([x, z, yaw, pitch]) => { const { game, look } = window.londonRun; Object.assign(game.p, { x, z, y: 0, vx: 0, vz: 0 }); look.yaw = yaw; look.pitch = pitch; }, [x, z, yaw, pitch]);
const beat = (ms = 700) => pg.waitForTimeout(ms);
await pg.goto(pathToFileURL('dist/index.html').href); await beat(1500); await shot('01-title');
await pg.click('#new'); await until((g) => g.t > 0.3); await shot('02-cell');
// Break out with real key presses
await place(32.1, 20.4, 1.2, -0.7); await until((g) => g.p.target?.kind === 'lockpick'); await pg.keyboard.press('KeyE', { delay: 250 }); await until((g) => g.flags.lockpick);
await place(33, 22, Math.PI, -0.25); await until((g) => g.p.target?.kind === 'cell'); await pg.keyboard.down('KeyE'); await until((g) => g.flags.cell); await pg.keyboard.up('KeyE'); await shot('03-cell-open');
const z0 = await g((g) => g.p.z); await pg.keyboard.down('KeyW'); await until((g) => g.p.z > 24.5); await pg.keyboard.up('KeyW'); assert.ok(z0 < 23); await shot('04-corridor');
await g((g) => { g.npcs = g.npcs.filter((n) => n.role !== 'guard'); g.crime = () => {}; g.flags.keycard = true; }); await place(36, 53.5, Math.PI); await until((g) => g.p.target?.kind === 'gate'); await pg.keyboard.down('KeyE'); await until((g) => g.flags.gate); await pg.keyboard.up('KeyE'); await beat(900); await place(36, 47, Math.PI); await beat(); await shot('05-gate');
await place(36, 66, -2.2, 0.12); await beat(); await shot('06-street');
// Look round the shops
const inside = async (type, name, n = 0) => { const p = await g((g, [t, n]) => { const b = g.world.buildings.filter((q) => q.type === t)[n]; const f = b.face === 's'; return { x: b.door.x, z: b.door.z, ix: b.inside.x, iz: b.inside.z, yaw: f ? 0 : Math.PI, f, out: b.door.z + (f ? 9 : -9) }; }, [type, n]); await place(p.x, p.out, p.yaw, 0.12); await beat(); await shot(name + '-front'); await place(p.ix, p.iz, p.yaw, -0.08); await beat(); await shot(name); return p; };
for (const [i, t] of ['guns', 'pharmacy', 'bank', 'corner', 'pub', 'house'].entries()) await inside(t, `1${i}-${t}`);
await g((g) => { g.p.cash = 5000; }); const it = await g((g) => { const i = g.world.items.find((q) => q.item === 'rifle' && q.kind === 'product'), b = g.world.buildings[i.b], s = Math.sign((b.x0 + b.x1) / 2 - i.x); return { x: i.x + s * 1.25, z: i.z, yaw: s > 0 ? Math.PI / 2 : -Math.PI / 2 }; });
await place(it.x, it.z, it.yaw, -0.36); await until((g) => g.p.target?.item === 'rifle'); await beat(); await shot('20-buy'); await pg.keyboard.press('KeyE', { delay: 250 }); await until((g) => g.p.weapons.rifle && g.p.cash === 3200);
// Vault, spray paint, driving
await g((g) => { g.flags.vault = true; g.lock('vault', false); }); const v = await g((g) => g.world.buildings.find((q) => q.type === 'bank').vaultRoom); await place(v.x, v.z + 1, 0.2, -0.3); await beat(1500); await shot('21-vault');
await g((g) => { g.give('spray'); }); await place(100, 14.6, Math.PI, 0); await pg.keyboard.press('Digit7', { delay: 120 }); await until((g) => g.p.slot === 'spray'); await pg.mouse.move(640, 360); await pg.mouse.down(); for (let i = 0; i < 26; i++) { await pg.evaluate((i) => { window.londonRun.look.yaw = Math.PI + 0.42 - i * 0.034; window.londonRun.look.pitch = 0.08 + Math.sin(i * 0.75) * 0.22; }, i); await beat(70); } await pg.mouse.up(); assert.ok((await g((g) => g.paint.length)) > 30); await shot('22-spray');
for (const [i, t] of ['cab', 'bus', 'police', 'sport'].entries()) { await g((g, t) => { g.p.veh = null; g.npcs = g.npcs.filter((n) => n.role !== 'cop'); g.vehicles = g.vehicles.filter((q) => Math.abs(q.z - 123) > 8); g.vehicle(t, 140, 120, Math.PI / 2, { siren: t === 'police', left: false }); }, t); await place(140, t === 'bus' ? 122.6 : 122.2, 0); await beat(500); await pg.keyboard.press('KeyF', { delay: 120 }); await until((g) => !!g.p.veh); await pg.keyboard.down('KeyW'); await until((g) => g.p.veh.v > 6); await shot(`3${i}-${t}`); await pg.keyboard.up('KeyW'); await pg.keyboard.down('Space'); await until((g) => Math.abs(g.p.veh.v) < 1); await pg.keyboard.up('Space'); await pg.keyboard.press('KeyF', { delay: 120 }); await until((g) => !g.p.veh); }
await place(240, 195, 0.7, 0.2); await beat(); await shot('40-square'); await place(150, 236, 3.6, 0.15); await beat(); await shot('41-river');
await pg.keyboard.press('KeyM', { delay: 120 }); await beat(); await shot('42-map'); await pg.keyboard.press('KeyM');
// Pause, reload and carry on from the save
await pg.evaluate(() => document.dispatchEvent(new KeyboardEvent('keydown', { code: 'Escape', bubbles: true }))); await pg.evaluate(() => document.exitPointerLock()); await pg.waitForSelector('#start', { state: 'visible' }); const cash = await g((g) => g.p.cash);
await pg.reload(); await pg.click('#cont'); await until((g) => g.t > 0.1); assert.equal(await g((g) => g.p.cash), cash); assert.ok(await g((g) => g.p.weapons.rifle && g.paint.length > 30));
// Phone: stick, look and use button
const ph = await b.newContext({ viewport: { width: 844, height: 390 }, hasTouch: true, isMobile: true }), m = await ph.newPage(); m.setDefaultTimeout(60000); m.on('pageerror', (e) => errors.push('phone ' + e)); await m.goto(pathToFileURL('dist/index.html').href); await m.tap('#new'); const mg = (f) => m.waitForFunction(`(${f})(window.londonRun.game)`, null, { timeout: 60000 });
await mg((g) => g.t > 0.1); const cdp = await ph.newCDPSession(m), touch = (type, x, y) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: type === 'touchEnd' ? [] : [{ x, y }] });
await touch('touchStart', 91, 299); await touch('touchMove', 91, 245); await mg((g) => g.p.z > 21); await touch('touchEnd'); const yaw = await m.evaluate(() => window.londonRun.look.yaw); await touch('touchStart', 450, 200); await touch('touchMove', 520, 200); await touch('touchEnd'); assert.ok((await m.evaluate(() => window.londonRun.look.yaw)) < yaw);
await m.evaluate(() => { const { game, look } = window.londonRun; game.p.x = 32.1; game.p.z = 20.4; look.yaw = 1.2; look.pitch = -0.7; }); await mg((g) => g.p.target?.kind === 'lockpick'); const u = await m.locator('[data-h=use]').boundingBox(); await touch('touchStart', u.x + 20, u.y + 20); await mg((g) => g.flags.lockpick); await touch('touchEnd'); if (shots) await m.screenshot({ path: `${shots}/50-phone.png` });
assert.deepEqual(errors, []); console.log('browser playthrough passed'); await b.close();
