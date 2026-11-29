// Engine sounds: real recordings of each car (see SOUNDS and credits.html).
// If a recording can't load, a synthesized engine matching the car's layout plays instead.
(() => {
  "use strict";
  const PREF = "scholarship-garage:sound";

  // order = the engine's main firing pulses per crank turn (cylinders / 2 for a four-stroke)
  // rasp  = extra uneven pulses (odd-fire or cross-plane burble), 0–1
  // bright = how high the exhaust note reaches, 0–1
  const PROFILES = {
    "ferrari-458":        { label: "4.5 L flat-plane V8, 9,000 rpm", cyl: 8, idle: 1100, redline: 9000, rasp: .15, bright: 1.0, grit: .35, turbos: 0, pops: .6, depth: .5 },
    "lamborghini-huracan":{ label: "5.2 L V10, 8,500 rpm",          cyl: 10, idle: 1000, redline: 8500, rasp: .55, bright: .9, grit: .55, turbos: 0, pops: 1, depth: .6 },
    "porsche-930":        { label: "3.3 L turbo flat-six, 6,800 rpm", cyl: 6, idle: 900, redline: 6800, rasp: .45, bright: .45, grit: .5, turbos: 1, pops: .3, depth: .7 },
    "pagani-huayra":      { label: "6.0 L twin-turbo V12, 6,000 rpm", cyl: 12, idle: 850, redline: 6200, rasp: .05, bright: .65, grit: .25, turbos: 2, pops: .5, depth: .8 },
    "bugatti-chiron":     { label: "8.0 L quad-turbo W16, 6,700 rpm", cyl: 16, idle: 800, redline: 6700, rasp: .2, bright: .4, grit: .3, turbos: 4, pops: .2, depth: 1 },
    "koenigsegg-jesko":   { label: "5.0 L twin-turbo V8, 8,500 rpm", cyl: 8, idle: 1050, redline: 8500, rasp: .2, bright: .85, grit: .45, turbos: 2, pops: .8, depth: .65 },
    "ferrari-f40":        { label: "2.9 L twin-turbo V8, 7,750 rpm", cyl: 8, idle: 1000, redline: 7750, rasp: .25, bright: .7, grit: .6, turbos: 2, pops: .7, depth: .55 },
  };

  // Real recordings (short clips cut from these freely licensed files).
  const SOUNDS = {
    "ferrari-458": { file: "sounds/ferrari-458.mp3", what: "Ferrari 458 Italia leaving the start line, Goodwood Festival of Speed 2010", author: "Edvvc", license: "CC BY-SA 3.0", source: "https://commons.wikimedia.org/wiki/File:Ferrari_458_Italia.ogg" },
    "lamborghini-huracan": { file: "sounds/lamborghini-huracan.mp3", what: "Lamborghini Huracán EVO Spyder start-up", author: "JaimeLopes", license: "CC0", source: "https://freesound.org/people/JaimeLopes/sounds/564373/" },
    "porsche-930": { file: "sounds/porsche-930.mp3", what: "Porsche 911 revving (flat-six)", author: "jerry.berumen", license: "CC BY 4.0", source: "https://freesound.org/people/jerry.berumen/sounds/772802/" },
    "pagani-huayra": { file: "sounds/pagani-huayra.mp3", what: "Pagani Huayra accelerating", author: "TvdL Films (YouTube)", license: "CC BY 3.0", source: "https://commons.wikimedia.org/wiki/File:Pagani_Huayra_-_engine_and_exhaust_sound_(YouTube_FbglaI_pVV8).opus" },
    "bugatti-chiron": { file: "sounds/bugatti-chiron.mp3", what: "Bugatti Chiron engine and exhaust", author: "aTOz (YouTube)", license: "CC BY 3.0", source: "https://commons.wikimedia.org/wiki/File:Bugatti_Chiron_-_engine_and_exhaust_sound_(YouTube_BtBU0O3j_ZE).opus" },
    "koenigsegg-jesko": { file: "sounds/koenigsegg-jesko.mp3", what: "Koenigsegg Agera leaving the start line, Goodwood 2010 (no free Jesko recording exists)", author: "Edvvc", license: "CC BY-SA 3.0", source: "https://commons.wikimedia.org/wiki/File:Koenigsegg_Agera.ogg" },
    "ferrari-f40": { file: "sounds/ferrari-f40.mp3", what: "Ferrari F40 engine and exhaust", author: "Car Trends (YouTube)", license: "CC BY 3.0", source: "https://commons.wikimedia.org/wiki/File:Ferrari_F40_-_engine_and_exhaust_sound_(YouTube_yfF5gtwxBzY).opus" },
  };
  const buffers = new Map();
  let playing = null;
  function loadClip(id) {
    const snd = SOUNDS[id]; if (!snd) return Promise.reject();
    if (buffers.has(id)) return buffers.get(id);
    const ac = audio(); if (!ac) return Promise.reject();
    const p = fetch(snd.file).then(r => { if (!r.ok) throw 0; return r.arrayBuffer(); })
      .then(ab => new Promise((res, rej) => ac.decodeAudioData(ab, res, rej)));
    buffers.set(id, p); p.catch(() => buffers.delete(id));
    return p;
  }
  // play the real recording; maxSec limits a short preview
  async function playClip(id, maxSec) {
    if (!enabled) return true;
    const ac = audio(); if (!ac || !SOUNDS[id]) return false;
    let buf; try { buf = await loadClip(id); } catch { return false; }
    if (playing) { try { playing.g.gain.setTargetAtTime(0, ac.currentTime, 0.05); playing.s.stop(ac.currentTime + 0.3); } catch {} }
    const s = ac.createBufferSource(); s.buffer = buf;
    const g = ac.createGain(); s.connect(g); g.connect(master);
    const t = ac.currentTime + 0.01, len = Math.min(buf.duration, maxSec || buf.duration);
    g.gain.setValueAtTime(1, t);
    if (len < buf.duration) { g.gain.setValueAtTime(1, t + len - 0.4); g.gain.linearRampToValueAtTime(0, t + len); }
    s.start(t, 0, len);
    playing = { s, g };
    return true;
  }

  let ctx = null, master = null, noiseBuf = null;
  let enabled = true;
  try { enabled = localStorage.getItem(PREF) !== "off"; } catch {}

  function audio() {
    if (!ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return null;
      ctx = new AC();
      master = ctx.createDynamicsCompressor();
      master.threshold.value = -10; master.ratio.value = 3;
      const out = ctx.createGain(); out.gain.value = .8;
      master.connect(out); out.connect(ctx.destination);
      noiseBuf = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
      const d = noiseBuf.getChannelData(0);
      for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    }
    if (ctx.state === "suspended") ctx.resume();
    return ctx;
  }

  // seeded random so each car always sounds the same
  function rng(seed) { let s = seed; return () => (s = (s * 16807) % 2147483647) / 2147483647; }

  // harmonic recipe: fundamental = one full engine cycle (two crank turns)
  function waveFor(p, id) {
    const N = 64, re = new Float32Array(N + 1), im = new Float32Array(N + 1);
    const r = rng([...id].reduce((a, c) => a + c.charCodeAt(0) * 31, 7));
    const fire = p.cyl;                           // firing pulses per cycle
    for (let n = 1; n <= N; n++) {
      let a = 0.04 * Math.pow(n, -0.6) * (0.5 + r()) * (0.4 + p.grit);   // combustion roughness
      if (n % fire === 0) a += 1.0 * Math.pow(n / fire, -0.55 + p.bright * 0.25);                   // main firing note
      if (n % (fire / 2) === 0 && n % fire !== 0) a += 0.35 * p.rasp * Math.pow(n / fire, -0.4);    // uneven pulses
      if (p.rasp > .3 && n % (fire / 2) !== 0 && (n * 2) % fire === 0) a += 0.2 * p.rasp;            // V10-style rasp
      if (n <= 2) a += 0.25 * p.depth;            // low rumble
      const ph = r() * Math.PI * 2;
      re[n] = a * Math.cos(ph); im[n] = a * Math.sin(ph);
    }
    return ctx.createPeriodicWave(re, im, { disableNormalization: false });
  }

  const hz = rpm => rpm / 120;   // engine-cycle frequency

  // rpm plan: list of [time from now (s), rpm, throttle 0–1]
  function play(id, plan) {
    if (!enabled) return;
    const p = PROFILES[id] || PROFILES["ferrari-458"];
    const ac = audio(); if (!ac) return;
    const t0 = ac.currentTime + 0.02;
    const end = t0 + plan[plan.length - 1][0];

    const wave = waveFor(p, id);
    const osc = ac.createOscillator(); osc.setPeriodicWave(wave);
    const osc2 = ac.createOscillator(); osc2.setPeriodicWave(wave); osc2.detune.value = 7;   // second bank of cylinders

    // tiny cycle-to-cycle wobble
    const wob = ac.createOscillator(), wobG = ac.createGain();
    wob.frequency.value = 5.3; wobG.gain.value = 0.25 + p.grit * 0.6;
    wob.connect(wobG); wobG.connect(osc.frequency); wobG.connect(osc2.frequency);

    const shaper = ac.createWaveShaper();
    const k = 2 + p.grit * 18, curve = new Float32Array(1024);
    for (let i = 0; i < 1024; i++) { const x = i / 512 - 1; curve[i] = (1 + k) * x / (1 + k * Math.abs(x)); }
    shaper.curve = curve; shaper.oversample = "2x";

    const lp = ac.createBiquadFilter(); lp.type = "lowpass"; lp.Q.value = 1.2 + p.bright;
    const body = ac.createBiquadFilter(); body.type = "peaking"; body.frequency.value = 110 + 60 * (1 - p.depth); body.gain.value = 5 * p.depth; body.Q.value = .8;
    const g = ac.createGain(); g.gain.value = 0;

    // exhaust / intake breath
    const nz = ac.createBufferSource(); nz.buffer = noiseBuf; nz.loop = true;
    const nbp = ac.createBiquadFilter(); nbp.type = "bandpass"; nbp.Q.value = .9;
    const ng = ac.createGain(); ng.gain.value = 0;

    osc.connect(shaper); osc2.connect(shaper);
    shaper.connect(body); body.connect(lp); lp.connect(g); g.connect(master);
    nz.connect(nbp); nbp.connect(ng); ng.connect(master);

    // turbo whistle + boost whoosh
    let tw, twg, tn, tnf, tng;
    if (p.turbos) {
      tw = ac.createOscillator(); tw.type = "sine"; twg = ac.createGain(); twg.gain.value = 0;
      tw.connect(twg); twg.connect(master);
      tn = ac.createBufferSource(); tn.buffer = noiseBuf; tn.loop = true;
      tnf = ac.createBiquadFilter(); tnf.type = "bandpass"; tnf.Q.value = 6; tng = ac.createGain(); tng.gain.value = 0;
      tn.connect(tnf); tnf.connect(tng); tng.connect(master);
    }

    // schedule the rpm plan
    let prevT = 0;
    const startRpm = plan[0][1];
    [osc, osc2].forEach(o => o.frequency.setValueAtTime(hz(startRpm), t0));
    lp.frequency.setValueAtTime(400, t0);
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.exponentialRampToValueAtTime(0.5, t0 + 0.06);
    let boost = 0, lastThrottle = 0, lastRpm = startRpm;
    for (const [dt, rpm, thr] of plan) {
      const t = t0 + dt;
      const f = hz(rpm);
      const ramp = dt - prevT > 0.25 ? "exponentialRampToValueAtTime" : "linearRampToValueAtTime";
      [osc, osc2].forEach(o => o.frequency[ramp](f, t));
      const load = rpm / p.redline;
      lp.frequency.linearRampToValueAtTime(350 + (900 + 5200 * p.bright) * load * (0.45 + 0.55 * thr), t);
      g.gain.linearRampToValueAtTime(0.18 + 0.32 * thr + 0.12 * load, t);
      nbp.frequency.linearRampToValueAtTime(300 + 2200 * load, t);
      ng.gain.linearRampToValueAtTime(0.02 + 0.07 * thr * load * (0.5 + p.grit), t);
      if (p.turbos) {
        boost = thr > .5 && load > .35 ? Math.min(1, load * 1.3) : 0;
        tw.frequency.linearRampToValueAtTime(1800 + 5200 * load, t);
        twg.gain.linearRampToValueAtTime(0.012 * boost * (0.6 + p.turbos * 0.25), t);
        tnf.frequency.linearRampToValueAtTime(900 + 2600 * load, t);
        tng.gain.linearRampToValueAtTime(0.05 * boost * (0.5 + p.turbos * 0.2), t);
        // lift off at high rpm: blow-off valve "pssh"
        if (lastThrottle > .6 && thr < .3 && lastRpm / p.redline > .5) blowOff(t, p);
      }
      // overrun pops & crackles when lifting off
      if (lastThrottle > .6 && thr < .3 && p.pops > 0) crackle(t, p, 0.55);
      lastThrottle = thr; lastRpm = rpm; prevT = dt;
    }
    g.gain.setTargetAtTime(0.0001, end, 0.12);
    ng.gain.setTargetAtTime(0, end, 0.1);
    const stopAt = end + 0.8;
    [osc, osc2, wob, nz].forEach(n => { n.start(t0); n.stop(stopAt); });
    if (p.turbos) { twg.gain.setTargetAtTime(0, end, .1); tng.gain.setTargetAtTime(0, end, .1); tw.start(t0); tw.stop(stopAt); tn.start(t0); tn.stop(stopAt); }
  }

  function burst(t, dur, freq, q, vol, type = "bandpass") {
    const s = ctx.createBufferSource(); s.buffer = noiseBuf;
    const f = ctx.createBiquadFilter(); f.type = type; f.frequency.value = freq; f.Q.value = q;
    const g = ctx.createGain(); g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + 0.004); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    s.connect(f); f.connect(g); g.connect(master);
    s.start(t, Math.random()); s.stop(t + dur + 0.05);
  }
  function crackle(t, p, len) {
    const r = Math.random;
    const n = Math.round(3 + 9 * p.pops);
    for (let i = 0; i < n; i++) burst(t + 0.05 + r() * len, 0.03 + r() * 0.05, 300 + r() * 900, 1.5, 0.25 + 0.4 * r());
  }
  function blowOff(t, p) {
    const s = ctx.createBufferSource(); s.buffer = noiseBuf;
    const f = ctx.createBiquadFilter(); f.type = "highpass"; f.frequency.setValueAtTime(2500, t); f.frequency.exponentialRampToValueAtTime(900, t + .35);
    const g = ctx.createGain(); g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.09 + 0.02 * p.turbos, t + 0.02); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.4);
    s.connect(f); f.connect(g); g.connect(master); s.start(t, Math.random()); s.stop(t + .5);
  }

  /* ---------- public: the two moments the site uses ---------- */
  async function blip(id) {
    if (await playClip(id, 3.2)) return;
    synthBlip(id);
  }
  async function launch(id) {
    if (await playClip(id)) return;
    synthLaunch(id);
  }
  function synthBlip(id) {          // car appears in the showroom: start up and a quick rev
    const p = PROFILES[id] || PROFILES["ferrari-458"];
    const r = p.redline, i = p.idle;
    play(id, [[0, i * 1.6, .3], [0.35, i, .1], [0.6, i * 1.05, .1], [0.95, r * 0.62, 1], [1.25, i * 1.3, 0], [1.75, i, .05]]);
  }
  function synthLaunch(id) {   // engine start: rev, then full-throttle pull off the screen
    const p = PROFILES[id] || PROFILES["ferrari-458"];
    const r = p.redline, i = p.idle;
    play(id, [[0, i, .1], [0.25, r * 0.55, 1], [0.45, i * 2.2, .2], [0.65, r * 0.4, .9], [1.0, r * 0.75, 1], [1.45, r * 0.97, 1], [1.6, r * 0.7, 1], [2.1, r * 0.92, 1], [2.4, r * 0.6, .2], [2.7, r * 0.35, 0]]);
  }

  function setEnabled(on) {
    enabled = on;
    try { localStorage.setItem(PREF, on ? "on" : "off"); } catch {}
    document.querySelectorAll("[data-sound-toggle]").forEach(b => {
      b.setAttribute("aria-pressed", String(on));
      b.title = on ? "Sound on (click to mute)" : "Sound off (click to unmute)";
      b.querySelector(".snd-ico").textContent = on ? "🔊" : "🔇";
    });
    if (!on && ctx) ctx.suspend(); else if (on && ctx) ctx.resume();
  }

  window.EngineAudio = {
    PROFILES, SOUNDS, blip, launch, preload: id => { if (enabled) loadClip(id).catch(() => {}); },
    isOn: () => enabled,
    toggle: () => setEnabled(!enabled),
  };

  document.addEventListener("click", e => { if (e.target.closest("[data-sound-toggle]")) setEnabled(!enabled); });
  document.addEventListener("DOMContentLoaded", () => setEnabled(enabled));
  if (document.readyState !== "loading") setEnabled(enabled);
})();
