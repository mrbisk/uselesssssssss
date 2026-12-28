// All sound is made on the fly, so there are no audio files to load.
export class Sound {
  start() {
    if (this.c) return this.c.resume(); const A = window.AudioContext || window.webkitAudioContext; if (!A) return;
    const c = this.c = new A(); this.out = c.createGain(); this.out.gain.value = 0.32; this.out.connect(c.destination);
    const b = this.noise = c.createBuffer(1, c.sampleRate, c.sampleRate), d = b.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    this.eng = this.loop('sawtooth', 50, 420); this.sir = this.loop('triangle', 700, 2400); this.hum = c.createBufferSource(); this.hum.buffer = b; this.hum.loop = true; const f = c.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 220; const g = c.createGain(); g.gain.value = 0.05; this.hum.connect(f).connect(g).connect(this.out); this.hum.start();
  }
  loop(type, hz, cut) { const c = this.c, o = c.createOscillator(), f = c.createBiquadFilter(), g = c.createGain(); o.type = type; o.frequency.value = hz; f.type = 'lowpass'; f.frequency.value = cut; g.gain.value = 0; o.connect(f).connect(g).connect(this.out); o.start(); return { o, g }; }
  burst(dur, freq, vol, type = 'lowpass') { const c = this.c, s = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain(), t = c.currentTime; s.buffer = this.noise; f.type = type; f.frequency.setValueAtTime(freq, t); f.frequency.exponentialRampToValueAtTime(Math.max(60, freq * 0.25), t + dur); g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.001, t + dur); s.connect(f).connect(g).connect(this.out); s.start(t, Math.random() * 0.5, dur + 0.05); }
  tone(notes, vol = 0.2, type = 'triangle', len = 0.09) { const c = this.c; notes.forEach((n, i) => { const o = c.createOscillator(), g = c.createGain(), t = c.currentTime + i * len; o.type = type; o.frequency.value = n; g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.001, t + len * 1.6); o.connect(g).connect(this.out); o.start(t); o.stop(t + len * 1.7); }); }
  event(e, p) {
    if (!this.c) return; const near = e.x === undefined ? 1 : Math.max(0, 1 - Math.hypot(e.x - p.x, e.z - p.z) / 60); if (near <= 0) return;
    const w = { pistol: [0.18, 2600, 0.8], smg: [0.12, 3000, 0.55], shotgun: [0.4, 1500, 1.1], rifle: [0.24, 3600, 0.85] };
    switch (e.type) {
      case 'shot': { const [d, f, v] = w[e.w] || w.pistol; this.burst(d, f, v * near); break; }
      case 'hiss': if ((this.hs = (this.hs || 0) + 1) % 3 === 0) this.burst(0.09, 6000, 0.12, 'highpass'); break;
      case 'crash': this.burst(0.35, 900, Math.min(1, e.force * 0.05) * near); break;
      case 'smash': this.burst(0.4, 5000, 0.5, 'highpass'); break;
      case 'thump': this.burst(0.12, 400, 0.8); break; case 'swing': this.burst(0.12, 1400, 0.12, 'bandpass'); break; case 'hurt': this.burst(0.1, 300, 0.5); break;
      case 'door': this.burst(0.1, 500, 0.22 * near); break; case 'empty': this.tone([900], 0.08, 'square', 0.03); break; case 'reload': this.tone([420, 620], 0.1, 'square', 0.07); break;
      case 'pickup': case 'click': this.tone([660, 880], 0.14); break; case 'cash': this.tone([988, 1319, 1568], 0.18); break; case 'unlock': this.tone([330, 440, 660], 0.2); break; case 'heal': this.tone([523, 659, 784], 0.16); break;
      case 'wanted': this.tone([740, 560, 740, 560], 0.16, 'square', 0.13); break; case 'objective': this.tone([523, 659, 784, 1047], 0.2, 'triangle', 0.11); break; case 'busted': case 'dead': this.tone([330, 262, 196, 131], 0.3, 'sawtooth', 0.22); break;
    }
  }
  frame(g, on) {
    if (!this.c) return; const t = this.c.currentTime, v = g.p.veh, set = (a, x) => a.setTargetAtTime(x, t, 0.06);
    set(this.eng.g.gain, on && v && v.hp > 0 ? 0.16 : 0); if (v) set(this.eng.o.frequency, 45 + (Math.abs(v.v) % 11) * 7 + Math.abs(v.v) * 2);
    let d = 999; for (const c of g.vehicles) if (c.siren && c.ai === 'police') d = Math.min(d, Math.hypot(c.x - g.p.x, c.z - g.p.z)); set(this.sir.g.gain, on ? Math.max(0, 1 - d / 110) * 0.1 : 0); this.sir.o.frequency.value = Math.floor(g.t * 2.2) % 2 ? 960 : 720;
  }
}
