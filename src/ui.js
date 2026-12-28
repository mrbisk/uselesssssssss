import { W, D, ROAD, COLS, ROWS, blockAt, PRISON } from './world.js';
import { WEAPONS, SPRAY_COLOURS, SHOPS } from './catalog.js';
import { OBJECTIVES, money } from './sim.js';
import { hex } from './models.js';

const $ = (s) => document.querySelector(s);
const MARK = { guns: ['G', '#3d7a58'], pharmacy: ['+', '#1f9d5b'], bank: ['£', '#d4a017'], police: ['P', '#2f6fd0'], tube: ['T', '#d7263d'], garage: ['M', '#6b7280'], pawn: ['$', '#a67c00'], hardware: ['H', '#b5651d'], clothes: ['C', '#7b5ea7'], corner: ['S', '#a63a50'], jeweller: ['J', '#4cc9f0'] };
const S = 5; // map pixels per metre
export class Ui {
  constructor() { this.map = $('#map').getContext('2d'); this.big = $('#bigmap canvas').getContext('2d'); this.last = {}; }
  set(g) {
    this.g = g; const c = this.base = document.createElement('canvas'); c.width = W * S; c.height = D * S; const x = c.getContext('2d'), rect = (r, f) => { x.fillStyle = f; x.fillRect(r.x0 * S, r.z0 * S, (r.x1 - r.x0) * S, (r.z1 - r.z0) * S); };
    x.fillStyle = '#4c5665'; x.fillRect(0, 0, c.width, c.height); for (let i = 0; i < COLS; i++) for (let j = 0; j < ROWS; j++) rect(blockAt(i, j), i === 2 && j === 1 ? '#5f8f4a' : '#aab2bb');
    rect(PRISON, '#8d7a66'); rect({ x0: 17.6, z0: 36, x1: 54.4, z1: 54.4 }, '#b8a88f'); for (const b of g.world.buildings) rect(b, MARK[b.type] ? '#66707e' : '#7f8995');
    this.marks = g.world.buildings.filter((b) => MARK[b.type]).map((b) => ({ x: (b.x0 + b.x1) / 2, z: (b.z0 + b.z1) / 2, m: MARK[b.type] })); this.atms = g.world.items.filter((i) => i.kind === 'atm' && !i.bank); this.last = {};
  }
  text(id, v) { if (this.last[id] !== v) { this.last[id] = v; $(id).innerHTML = v; } }
  toast(t, tone) { const d = document.createElement('div'); d.textContent = t; d.className = tone || ''; const T = $('#toasts'); T.append(d); while (T.children.length > 4) T.firstChild.remove(); setTimeout(() => d.remove(), 3400); }
  banner(h, p) { const b = $('#big'); b.children[0].textContent = h; b.children[1].textContent = p; b.style.opacity = 1; clearTimeout(this.bt); this.bt = setTimeout(() => (b.style.opacity = 0), 2300); }
  event(e) {
    if (e.type === 'toast') this.toast(e.text, e.tone); if (e.type === 'hurt') { $('#red').style.opacity = 0.7; } if (e.type === 'hitmark') { $('#cross').classList.add('hit'); clearTimeout(this.ht); this.ht = setTimeout(() => $('#cross').classList.remove('hit'), 90); }
    if (e.type === 'busted') this.banner('Nicked', `Back to HMP Blackgate. ${e.lost ? money(e.lost) + ' confiscated. ' : ''}Money in the bank is safe.`); if (e.type === 'dead') this.banner('Knocked out', `You came round outside a pharmacy${e.lost ? ', ' + money(e.lost) + ' lighter' : ''}.`); if (e.type === 'travel') this.banner(e.name, 'Mind the gap'); if (e.type === 'objective' && e.done === OBJECTIVES.length) this.banner('You own London', 'Every job done. The city is still yours to roam.'); else if (e.type === 'objective') this.toast('Done: ' + OBJECTIVES[e.done - 1][0], 'good');
  }
  frame(g, dt, touch) {
    const p = g.p, o = OBJECTIVES[g.goal]; this.text('#goaln', o ? `Job ${g.goal + 1} of ${OBJECTIVES.length}` : 'Free roam'); this.text('#goal', o ? o[0] : 'London is yours');
    this.text('#stars', [1, 2, 3, 4, 5].map((i) => (i <= g.wanted ? '<b>★</b>' : '★')).join('')); $('#stars').className = g.wanted ? 'on' : ''; this.text('#cash', money(p.cash)); this.text('#bank', 'Bank ' + money(p.bank));
    for (const [k, v] of [['#hp', p.hp], ['#ar', p.armour], ['#st', p.boost ? 100 : p.stamina]]) $(k).firstChild.style.transform = `scaleX(${Math.max(0, Math.round(v)) / 100})`; $('#ar').hidden = p.armour < 1;
    const w = WEAPONS[p.slot], v = p.veh; this.text('#wn', v ? v.s.name : p.slot === 'spray' ? `${w.name} <span style="color:${hex(SPRAY_COLOURS[p.colour])};-webkit-text-stroke:1px #fff8">●</span>` : w.name); this.text('#am', v ? Math.round(Math.abs(v.v) * 2.237) + ' mph' : p.slot === 'spray' ? p.paint : w.ammo ? (p.reload > 0 ? 'Reloading' : `${p.weapons[p.slot].mag} / ${p.ammo[w.ammo]}`) : '');
    const n = p.meds.bandage + p.meds.painkillers + p.meds.kit, kit = [n && `Medical x${n}`, p.tools.crowbar && 'Crowbar', p.tools.drill && 'Vault drill', p.loot.gold && `Gold x${p.loot.gold}`, p.loot.jewels && `Jewels x${p.loot.jewels}`].filter(Boolean); this.text('#kit', v ? `Engine ${Math.max(0, Math.round((v.hp / v.s.hp) * 100))}%` : kit.join('<br>'));
    const t = p.target, q = t && !g.menu && !v ? g.prompt(t) : null, car = !q && !v && !g.menu && (this.ct = (this.ct || 0) + dt) > 0 ? g.nearestVehicle() : null; $('#prompt').hidden = !q && !car; if (q) this.text('#ptext', `${q.no ? '' : `<kbd>${touch ? 'USE' : 'E'}</kbd>`}${q.hold && !q.steal ? 'Hold: ' : ''}${q.text}`); else if (car) this.text('#ptext', `<kbd>${touch ? 'CAR' : 'F'}</kbd>${car.ai ? 'Steal' : 'Drive'} the ${car.s.name}`); $('#ring').hidden = !q?.hold; if (q?.hold) $('#ring').firstChild.style.width = Math.min(100, (p.hold / q.hold) * 100) + '%';
    $('#cross').hidden = !!v; $('#red').style.opacity = Math.max(p.hp < 30 ? 0.35 : 0, +$('#red').style.opacity - dt * 1.5);
    const mk = g.menu ? g.menu.title + g.menu.options.map((a) => a.label).join() : ''; if (mk !== this.last.menu) { this.last.menu = mk; const M = $('#menu'); M.hidden = !g.menu; M.replaceChildren(); if (g.menu) { const h = document.createElement('h2'); h.textContent = g.menu.title; M.append(h); g.menu.options.forEach((a, i) => { const b = document.createElement('button'), n2 = document.createElement('b'); n2.textContent = i + 1; b.append(n2, a.label); b.onclick = () => g.choose(i); M.append(b); }); } }
    this.mini(g); if (!$('#bigmap').hidden) this.full(g);
  }
  dots(x, g, k, r) {
    const dot = (o, c, s) => { x.fillStyle = c; x.beginPath(); x.arc(o.x * k, o.z * k, s, 0, 7); x.fill(); };
    for (const v of g.vehicles) if (v !== g.p.veh) dot(v, v.ai === 'police' ? '#6db3ff' : v.ai ? '#ffffff66' : '#fff', r * 0.55); for (const n of g.npcs) if ((n.role === 'cop' || n.role === 'guard') && !n.down) dot(n, n.chase ? '#ff5d5d' : '#6db3ff', r * 0.6);
  }
  mini(g) {
    const x = this.map, p = g.p, z = p.veh ? 2.1 : 3.4, yaw = p.veh ? p.veh.yaw : p.yaw; x.setTransform(1, 0, 0, 1, 0, 0); x.fillStyle = '#5b7480'; x.fillRect(0, 0, 352, 352); x.translate(176, 176); x.rotate(yaw); x.translate(-p.x * z, -p.z * z); x.drawImage(this.base, 0, 0, W * z, D * z); this.dots(x, g, z, 9);
    const icon = (ox, oz, t, c) => { const dx = (ox - p.x) * z, dz = (oz - p.z) * z, d = Math.hypot(dx, dz); if (d > 190) return; x.save(); x.translate(ox * z, oz * z); x.rotate(-yaw); x.fillStyle = c; x.beginPath(); x.arc(0, 0, 15, 0, 7); x.fill(); x.fillStyle = '#fff'; x.font = 'bold 20px sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(t, 0, 1); x.restore(); };
    for (const m of this.marks) icon(m.x, m.z, ...m.m); for (const a of this.atms) icon(a.x, a.z, '£', '#0f2f6b'); x.setTransform(1, 0, 0, 1, 176, 176); x.fillStyle = '#fff'; x.strokeStyle = '#0d1420'; x.lineWidth = 3; x.beginPath(); x.moveTo(0, -15); x.lineTo(10, 11); x.lineTo(0, 5); x.lineTo(-10, 11); x.closePath(); x.stroke(); x.fill();
  }
  full(g) {
    const x = this.big; x.setTransform(1, 0, 0, 1, 0, 0); x.drawImage(this.base, 0, 0, W * S, D * S); x.textAlign = 'center'; x.textBaseline = 'middle'; x.font = 'bold 24px "Gill Sans",sans-serif'; x.fillStyle = '#fff'; x.fillText('HMP Blackgate', 36 * S, 45 * S);
    for (const b of g.world.buildings) { if (!SHOPS[b.type].label) continue; const cx = (b.x0 + b.x1) / 2 * S, cz = (b.z0 + b.z1) / 2 * S, m = MARK[b.type] || ['', '#59616e']; x.fillStyle = m[1]; x.fillRect(b.x0 * S + 3, b.z0 * S + 3, (b.x1 - b.x0) * S - 6, (b.z1 - b.z0) * S - 6); x.fillStyle = '#fff'; x.font = 'bold 15px "Gill Sans",sans-serif'; x.fillText(SHOPS[b.type].label, cx, cz, 82); }
    x.font = 'bold 16px sans-serif'; for (const a of this.atms) { x.fillStyle = '#0f2f6b'; x.fillRect(a.x * S - 22, a.z * S - 12, 44, 24); x.fillStyle = '#ffd60a'; x.fillText('ATM', a.x * S, a.z * S + 1); } this.dots(x, g, S, 9); x.save(); x.translate(g.p.x * S, g.p.z * S); x.rotate(-(g.p.veh ? g.p.veh.yaw : g.p.yaw)); x.fillStyle = '#d7263d'; x.strokeStyle = '#fff'; x.lineWidth = 4; x.beginPath(); x.moveTo(0, -20); x.lineTo(13, 14); x.lineTo(0, 7); x.lineTo(-13, 14); x.closePath(); x.stroke(); x.fill(); x.restore();
  }
}
