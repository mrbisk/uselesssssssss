import { Game } from './sim.js';
import { View } from './render.js';
import { Ui } from './ui.js';
import { Sound } from './audio.js';

const $ = (s) => document.querySelector(s), KEY = 'london-run-save', canvas = $('#view');
const store = { get: () => { try { return JSON.parse(localStorage.getItem(KEY)); } catch { return null; } }, set: (v) => { try { localStorage.setItem(KEY, JSON.stringify(v)); } catch { /* private browsing: play without saving */ } } };
let game, view, on = false, played = false; const ui = new Ui(), sound = new Sound();
const keys = new Set(), look = { yaw: 0, pitch: 0, orbit: 0, tilt: 0, still: 0 }, touch = { mx: 0, mz: 0, held: {} }; let actions = [], mouse = false, isTouch = matchMedia('(pointer: coarse)').matches;

function boot(save) { game = new Game(save); look.yaw = game.p.yaw; look.pitch = 0; look.orbit = look.tilt = 0; if (view) view.set(game); else view = new View(canvas, game); ui.set(game); }
function lock() { if (isTouch || !canvas.requestPointerLock) return; try { canvas.requestPointerLock()?.catch?.(() => {}); } catch { /* drag to look still works */ } }
function play() { on = played = true; sound.start(); $('#start').hidden = true; $('#play').hidden = false; $('#touch').classList.toggle('on', isTouch); document.body.classList.toggle('touching', isTouch); canvas.focus(); lock(); last = performance.now(); }
function pause() { if (!on) return; on = false; keys.clear(); mouse = false; touch.held = {}; touch.mx = touch.mz = 0; store.set(game.save()); $('#start').hidden = false; $('#lead').textContent = 'Paused. Your game is saved in this browser.'; $('#cont').hidden = false; $('#cont').textContent = 'Resume'; $('#touch').classList.remove('on'); if (document.pointerLockElement) document.exitPointerLock(); }
$('#new').onclick = () => { boot(null); play(); };
$('#cont').onclick = () => { if (!played) boot(store.get()); play(); };

const MAPK = { Digit1: 'slot:1', Digit2: 'slot:2', Digit3: 'slot:3', Digit4: 'slot:4', Digit5: 'slot:5', Digit6: 'slot:6', Digit7: 'slot:7', KeyF: 'vehicle', KeyR: 'reload', KeyH: 'heal', KeyC: 'colour', KeyQ: 'next' };
const toggleMap = () => { $('#bigmap').hidden = !$('#bigmap').hidden; };
addEventListener('keydown', (e) => { if (!on) return; if (['Space', 'Tab', 'ArrowUp', 'ArrowDown'].includes(e.code)) e.preventDefault(); if (e.repeat) return; keys.add(e.code); if (MAPK[e.code]) actions.push(MAPK[e.code]); if (e.code === 'KeyM') toggleMap(); if (e.code === 'Escape' && !document.pointerLockElement) pause(); });
addEventListener('keyup', (e) => keys.delete(e.code)); addEventListener('blur', () => { keys.clear(); mouse = false; });
document.addEventListener('pointerlockchange', () => { if (!document.pointerLockElement) pause(); });
document.addEventListener('visibilitychange', () => { if (document.hidden) pause(); });
canvas.addEventListener('contextmenu', (e) => e.preventDefault());
const turn = (dx, dy, k) => { if (game.p.veh) { look.orbit -= dx * k; look.tilt = Math.max(-0.3, Math.min(0.8, look.tilt + dy * k)); look.still = 0; } else { look.yaw -= dx * k; look.pitch = Math.max(-1.5, Math.min(1.5, look.pitch - dy * k)); } };
canvas.addEventListener('mousedown', (e) => { if (!on || isTouch) return; if (!document.pointerLockElement) lock(); if (e.button === 0) mouse = true; }); addEventListener('mouseup', () => (mouse = false));
addEventListener('mousemove', (e) => { if (on && !isTouch && (document.pointerLockElement || mouse)) turn(Math.max(-120, Math.min(120, e.movementX)), Math.max(-120, Math.min(120, e.movementY)), 0.0021); });
addEventListener('wheel', (e) => on && actions.push(e.deltaY > 0 ? 'next' : 'prev'), { passive: true });

// Touch: left stick to move, drag anywhere else to look
const fingers = new Map(), stick = $('#stick'), nub = $('#nub');
$('#touch').addEventListener('pointerdown', (e) => { const b = e.target.closest('button'); e.preventDefault(); if (b) { if (b.dataset.a === 'map') toggleMap(); else if (b.dataset.a) actions.push(b.dataset.a); else { touch.held[b.dataset.h] = true; fingers.set(e.pointerId, { hold: b.dataset.h }); } } else fingers.set(e.pointerId, { stick: e.clientX < innerWidth * 0.4, x: e.clientX, y: e.clientY }); try { e.target.setPointerCapture(e.pointerId); } catch { /* finger already gone */ } });
$('#touch').addEventListener('pointermove', (e) => { const f = fingers.get(e.pointerId); if (!f || f.hold) return; if (f.stick) { const r = stick.getBoundingClientRect(); let x = (e.clientX - r.x - 65) / 50, y = (e.clientY - r.y - 65) / 50; const l = Math.hypot(x, y); if (l > 1) { x /= l; y /= l; } touch.mx = x; touch.mz = -y; nub.style.transform = `translate(${x * 39}px,${y * 39}px)`; } else { turn(e.clientX - f.x, e.clientY - f.y, 0.0055); f.x = e.clientX; f.y = e.clientY; } });
for (const t of ['pointerup', 'pointercancel']) $('#touch').addEventListener(t, (e) => { const f = fingers.get(e.pointerId); fingers.delete(e.pointerId); if (f?.hold) touch.held[f.hold] = false; if (f?.stick) { touch.mx = touch.mz = 0; nub.style.transform = ''; } });
$('#bigmap').addEventListener('pointerdown', toggleMap);

const STEP = 1 / 60; let last = performance.now(), acc = 0, saveT = 0, slow = 0;
function input() { const k = (...c) => c.some((q) => keys.has(q)), i = { mx: (k('KeyD', 'ArrowRight') ? 1 : 0) - (k('KeyA', 'ArrowLeft') ? 1 : 0) + touch.mx, mz: (k('KeyW', 'ArrowUp') ? 1 : 0) - (k('KeyS', 'ArrowDown') ? 1 : 0) + touch.mz, sprint: k('ShiftLeft', 'ShiftRight') || !!touch.held.run, jump: k('Space') || !!touch.held.jump, use: k('KeyE') || !!touch.held.use, fire: mouse || !!touch.held.fire, yaw: look.yaw, pitch: look.pitch, actions }; actions = []; return i; }
function events() { for (const e of game.events) { if (e.type === 'look') { look.yaw = e.yaw; look.pitch = e.pitch; look.orbit = look.tilt = 0; } view.event(e); ui.event(e); sound.event(e, game.p); } game.events.length = 0; }
function loop(now) {
  requestAnimationFrame(loop); const raw = (now - last) / 1000, dt = Math.min(0.2, Math.max(0, raw)); last = now;
  if (on) {
    acc += dt; while (acc >= STEP) { acc -= STEP; game.step(STEP, input()); events(); }
    if (game.p.veh && (look.still += dt) > 1.2) { look.orbit *= Math.exp(-dt * 3); look.tilt *= Math.exp(-dt * 3); }
    ui.frame(game, dt, isTouch); if ((saveT += dt) > 10) { saveT = 0; store.set(game.save()); }
    if (raw > 0.028) slow += 1; else slow = Math.max(0, slow - 2); if (slow > 90 && view.ratio > 0.8) { slow = 0; view.ratio = Math.max(0.75, view.ratio * 0.8); view.resize(); } // keep it smooth on slower machines
    view.frame(dt, look);
  } else if (!played) { const a = now / 26000; view.frame(dt, look); view.cam.position.set(150 + Math.cos(a) * 105, 42, 125 + Math.sin(a) * 95); view.cam.lookAt(160, 14, 130); view.cam.fov = 58; view.cam.updateProjectionMatrix(); view.hand.visible = false; view.sun.target.position.set(150, 0, 130); view.sun.position.set(95, 78, 192); view.dome.position.copy(view.cam.position); view.r.render(view.scene, view.cam); }
  sound.frame(game, on);
}
try { boot(null); if (store.get()) $('#cont').hidden = false; requestAnimationFrame(loop); } catch (e) { $('#lead').textContent = 'This browser could not start 3D graphics. Try an up-to-date Chrome, Edge, Firefox or Safari.'; console.error(e); }
window.londonRun = { get game() { return game; }, look };
