// Core: renderer, scene, audio, storage, assets, particles, physics world.
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import * as SkeletonUtils from 'three/addons/utils/SkeletonUtils.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import * as CANNON from 'cannon-es';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';

export { THREE, CANNON, SkeletonUtils };
export const $ = (id) => document.getElementById(id);
export const rand = (a, b) => a + Math.random() * (b - a);
export const pick = (a) => a[Math.floor(Math.random() * a.length)];
export const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
export const damp = (a, b, k, dt) => a + (b - a) * (1 - Math.exp(-k * dt));
export const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
export const PI = Math.PI;
export const IS_TOUCH = matchMedia('(pointer: coarse)').matches || 'ontouchstart' in window;
// page language and direction are set by i18n.translateDom()

// shared mutable game state
export const G = { mode: 'loading', level: null, runners: [], player: null, shake: 0, t: 0, paused: false, aim: V(0, 0, -1) };

// ---------------------------------------------------------------- storage
export const store = {
  get(k, d) { try { const v = localStorage.getItem('boltdash.' + k); return v == null ? d : JSON.parse(v); } catch { return d; } },
  set(k, v) { try { localStorage.setItem('boltdash.' + k, JSON.stringify(v)); } catch { /* storage blocked */ } },
};
export const save = {
  coins: store.get('coins', 0), wins: store.get('wins', 0), muted: store.get('muted', false),
  owned: store.get('owned', ['skin-blue', 'bat-golf']), equip: store.get('equip', { skin: 'skin-blue', bat: 'bat-golf' }),
  xp: store.get('xp', 0), gift: store.get('gift', false), daily: store.get('daily', null), maps: store.get('maps', null),
  name: store.get('name', 'Bolt'), buzz: store.get('buzz', true), comboTip: store.get('comboTip', 0), paintV: store.get('paintV', {}), home: store.get('home', null), paintOff: store.get('paintOff', false), powers: store.get('powers', true), botLevel: store.get('botLevel', 'normal'), warmup: store.get('warmup', true), weapons: store.get('weapons', true), title: store.get('title', 'rookie'), squad: store.get('squad', 1), rp: store.get('rp', 0), vote: store.get('vote', true), cb: store.get('cb', 'off'), mstars: store.get('mstars', {}), brawl: store.get('brawl', null), victory: store.get('victory', 'dance'), diceWin: store.get('diceWin', false), liftHints: store.get('liftHints', 0), stats: store.get('stats', { games: 0, rounds: 0, qual: 0, crowns: 0, earned: 0 }),
  season: store.get('season', []), dailyRew: store.get('dailyRew', { day: '', streak: 0 }), sens: store.get('sens', 1), card: store.get('card', { pac: 50, sho: 50, pas: 50, ctl: 50 }), shadows: store.get('shadows', true), quality: store.get('quality', null), fpsCap: store.get('fpsCap', 0), music: store.get('music', true), voices: store.get('voices', true), tod: store.get('tod', 'day'), story: store.get('story', null), climbHints: store.get('climbHints', 0),
};
if (!save.owned.includes('bat-golf')) save.owned.push('bat-golf');
if (!save.equip.bat) save.equip.bat = 'bat-golf';
export const persist = () => { for (const k of ['voices', 'home', 'paintV', 'paintOff', 'comboTip', 'coins', 'wins', 'owned', 'equip', 'xp', 'gift', 'daily', 'maps', 'muted', 'name', 'stats', 'season', 'dailyRew', 'sens', 'shadows', 'quality', 'fpsCap', 'tod', 'music', 'card', 'buzz', 'powers', 'liftHints', 'botLevel', 'warmup', 'weapons', 'title', 'victory', 'diceWin', 'squad', 'rp', 'vote', 'cb', 'mstars', 'brawl', 'story', 'climbHints']) store.set(k, save[k]); };
// colour-blind help: a colour filter over the game picture (the filters are in index.html)
export const cbFilter = () => (save.cb && save.cb !== 'off' ? `url(#cb-${save.cb})` : '');
export function applyCB() { canvas.style.filter = cbFilter(); }

// ---------------------------------------------------------------- audio (synth)
export const sfx = (() => {
  let ctx = null, master = null;
  const ensure = () => {
    if (!ctx) { try { ctx = new (window.AudioContext || window.webkitAudioContext)(); master = ctx.createGain(); master.gain.value = 0.5; master.connect(ctx.destination); } catch { return false; } }
    if (ctx.state === 'suspended' && !document.hidden) ctx.resume();
    return true;
  };
  // the music and sounds go quiet while the game is in the background (another tab, or the phone's home screen)
  document.addEventListener('visibilitychange', () => { if (!ctx) return; try { if (document.hidden) ctx.suspend(); else ctx.resume(); } catch { /* old browsers */ } });
  const tone = (f0, f1, dur, type = 'sine', vol = 0.3, delay = 0) => {
    if (save.muted || !ensure()) return;
    const t = ctx.currentTime + delay, o = ctx.createOscillator(), g = ctx.createGain();
    o.type = type; o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + dur);
    g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    o.connect(g); g.connect(master); o.start(t); o.stop(t + dur + 0.02);
  };
  const noise = (dur, vol = 0.3, freq = 800, delay = 0) => {
    if (save.muted || !ensure()) return;
    const t = ctx.currentTime + delay, n = Math.floor(ctx.sampleRate * dur), buf = ctx.createBuffer(1, n, ctx.sampleRate), d = buf.getChannelData(0);
    for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / n);
    const s = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain();
    f.type = 'lowpass'; f.frequency.value = freq; g.gain.value = vol;
    s.buffer = buf; s.connect(f); f.connect(g); g.connect(master); s.start(t);
  };
  // ---- music: a tiny step sequencer (16th notes). 'menu' is calm, 'play' is quick and bouncy. All synthesised, no files.
  const ROOTS = [0, 9, 5, 7], PENTA = [0, 2, 4, 7, 9, 12, 14, 16];
  const hz = (semi) => 261.63 * Math.pow(2, semi / 12);
  let want = null, mus = null;
  const stopMusic = () => { if (mus) { clearInterval(mus.id); mus = null; } };
  const startMusic = () => {
    stopMusic(); if (!want || save.muted || save.music === false || !ensure()) return;
    const kind = want, bpm = kind === 'play' ? 134 : 84, sixteenth = 60 / bpm / 4; mus = { kind, step: 0, next: ctx.currentTime + 0.1 };
    const play = (s) => {
      const bar = Math.floor(s / 16) % 4, k = s % 16, root = ROOTS[bar], t0 = mus.next - ctx.currentTime;
      if (kind === 'play') {
        if (k % 4 === 0) tone(150, 48, 0.16, 'sine', 0.2, t0);                                  // kick
        if (k % 4 === 2) noise(0.05, 0.05, 7000, t0);                                           // hat
        if (k % 2 === 0) tone(hz(root - 24), hz(root - 24), sixteenth * 1.7, 'square', 0.05, t0); // bass
        if (k % 4 === 0 || (k % 2 === 0 && Math.random() < 0.55)) { const n = PENTA[Math.floor(Math.random() * PENTA.length)]; tone(hz(root + n), hz(root + n), sixteenth * 1.8, 'triangle', 0.07, t0); }
      } else {
        if (k === 0) tone(hz(root - 24), hz(root - 24), sixteenth * 12, 'sine', 0.1, t0);
        if (k % 2 === 0) { const arp = [0, 4, 7, 12][(k / 2) % 4]; tone(hz(root + arp), hz(root + arp), sixteenth * 3, 'triangle', 0.05, t0); }
        if (k === 8) tone(hz(root + 16), hz(root + 16), sixteenth * 5, 'sine', 0.04, t0);
      }
    };
    mus.id = setInterval(() => {
      if (!mus) return;
      if (mus.next < ctx.currentTime - 0.3) mus.next = ctx.currentTime + 0.05; // the tab was asleep: catch up
      while (mus.next < ctx.currentTime + 0.25) { play(mus.step++); mus.next += sixteenth; }
    }, 60);
  };
  const origEnsure = ensure;
  return {
    unlock: () => { const ok = origEnsure(); if (ok && want && !mus) startMusic(); return ok; },
    // sfx.music('menu') | sfx.music('play') | sfx.music(null): starts at once if sound is unlocked, otherwise on the first tap
    music: (kind) => { if (kind === want && mus) return; want = kind; if (!kind) stopMusic(); else if (ctx && ctx.state !== 'suspended') startMusic(); },
    musicRefresh: () => { if (save.muted || save.music === false) stopMusic(); else if (want && !mus) startMusic(); },
    // for the music game (it plays its own beat): drums and notes, with an optional delay in seconds
    drum: (k, d = 0) => { if (k === 'kick') tone(150, 45, 0.18, 'sine', 0.34, d); else if (k === 'snare') { noise(0.14, 0.2, 3400, d); tone(230, 150, 0.08, 'triangle', 0.08, d); } else if (k === 'hat') noise(0.035, 0.06, 9000, d); else if (k === 'clap') noise(0.1, 0.22, 2000, d); },
    synth: (semi, dur = 0.2, type = 'triangle', vol = 0.08, d = 0) => tone(hz(semi), hz(semi), dur, type, vol, d),
    step: () => noise(0.035, 0.06, 1100),
    jump: () => tone(320, 640, 0.14, 'square', 0.12),
    // a cartoon voice for your runner: a buzzy tone shaped into a vowel ('hup', 'whoa', 'oof', 'yay', 'hehe'), all made here, no recordings
    voice: (kind, pitch = 1) => {
      if (save.muted || save.voices === false || !ensure()) return;
      const V = { hup: { f: [330, 470], d: 0.13, v: [320, 900], vol: 0.2 }, oof: { f: [260, 150], d: 0.18, v: [380, 820], vol: 0.24 }, whoa: { f: [520, 190], d: 0.7, v: [560, 900], vol: 0.2, vib: 9 }, yay: { f: [360, 640], d: 0.42, v: [780, 1250], vol: 0.2, vib: 6 }, hehe: { f: [480, 520], d: 0.09, v: [300, 2300], vol: 0.16, n: 4 } }[kind];
      if (!V) return;
      for (let k = 0; k < (V.n || 1); k++) {
        const t0 = ctx.currentTime + k * 0.13, o = ctx.createOscillator(), g = ctx.createGain(), mix = ctx.createGain(); mix.gain.value = 1;
        o.type = 'sawtooth'; o.frequency.setValueAtTime(V.f[0] * pitch, t0); o.frequency.exponentialRampToValueAtTime(V.f[1] * pitch, t0 + V.d);
        if (V.vib) { const l = ctx.createOscillator(), lg = ctx.createGain(); l.frequency.value = V.vib; lg.gain.value = V.f[0] * pitch * 0.05; l.connect(lg); lg.connect(o.frequency); l.start(t0); l.stop(t0 + V.d + 0.05); }
        g.gain.setValueAtTime(0.0001, t0); g.gain.exponentialRampToValueAtTime(V.vol, t0 + 0.02); g.gain.setValueAtTime(V.vol, t0 + V.d * 0.6); g.gain.exponentialRampToValueAtTime(0.0008, t0 + V.d);
        for (const [fq, q, a] of [[V.v[0], 7, 1], [V.v[1], 9, 0.55]]) { const f = ctx.createBiquadFilter(), fg = ctx.createGain(); f.type = 'bandpass'; f.frequency.value = fq; f.Q.value = q; fg.gain.value = a * 2.6; o.connect(f); f.connect(fg); fg.connect(g); }
        g.connect(master); o.start(t0); o.stop(t0 + V.d + 0.05);
      }
    },
    land: () => noise(0.08, 0.25, 500),
    boing: () => { tone(180, 900, 0.35, 'sine', 0.35); tone(360, 1400, 0.25, 'triangle', 0.12, 0.03); },
    coin: () => { tone(988, 988, 0.08, 'triangle', 0.2); tone(1319, 1319, 0.22, 'triangle', 0.2, 0.08); },
    star: () => { tone(1175, 1175, 0.08, 'triangle', 0.2); tone(1568, 1568, 0.08, 'triangle', 0.2, 0.07); tone(2093, 2093, 0.2, 'triangle', 0.18, 0.14); },
    hit: () => { noise(0.25, 0.45, 1200); tone(160, 50, 0.3, 'sawtooth', 0.18); },
    dive: () => noise(0.18, 0.2, 2500),
    beep: () => tone(660, 660, 0.15, 'square', 0.15),
    go: () => tone(990, 990, 0.35, 'square', 0.18),
    boom: () => { noise(0.45, 0.55, 600); tone(90, 40, 0.45, 'sine', 0.4); },
    shoot: () => { tone(900, 300, 0.12, 'square', 0.12); noise(0.06, 0.15, 3000); },
    rocket: () => { noise(0.35, 0.3, 1500); tone(200, 500, 0.3, 'sawtooth', 0.08); },
    freeze: () => { tone(1800, 2400, 0.25, 'sine', 0.15); tone(2600, 3200, 0.2, 'triangle', 0.08, 0.05); },
    pickup: () => { tone(523, 1046, 0.18, 'square', 0.1); tone(784, 1568, 0.2, 'triangle', 0.12, 0.08); },
    crack: () => noise(0.12, 0.35, 900),
    fall: () => tone(400, 120, 0.4, 'triangle', 0.15),
    pan: () => { tone(1400, 1350, 0.6, 'triangle', 0.25); tone(2100, 2050, 0.5, 'sine', 0.12); },
    swing: () => noise(0.12, 0.2, 4000),
    bat: () => { tone(300, 120, 0.12, 'square', 0.2); noise(0.1, 0.3, 2500); },
    goal: () => [523, 659, 784, 1047, 1319].forEach((f, i) => tone(f, f, 0.25, 'square', 0.14, i * 0.09)),
    join: () => tone(700 + Math.random() * 300, 1100, 0.1, 'triangle', 0.12),
    win: () => [523, 659, 784, 1047].forEach((f, i) => tone(f, f, 0.25, 'triangle', 0.22, i * 0.12)),
    lose: () => [392, 330, 262].forEach((f, i) => tone(f, f * 0.98, 0.3, 'triangle', 0.2, i * 0.18)),
    click: () => tone(700, 500, 0.06, 'triangle', 0.15),
    tick: () => tone(1200, 1200, 0.04, 'square', 0.06),
  };
})();

// ---------------------------------------------------------------- renderer / scene
// quality presets: low (no post effects), med, high
export const QUALITY = { low: { pr: 1, shadow: 0, bloom: false, extras: false }, med: { pr: 1.75, shadow: 1024, bloom: true, extras: true }, high: { pr: 2, shadow: 2048, bloom: true, extras: true } };
if (!save.quality) save.quality = IS_TOUCH ? 'med' : 'high';
export const canvas = $('c');
applyCB();
export const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.2;
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;

export const scene = new THREE.Scene();
scene.fog = new THREE.Fog(0xbfe6ff, 150, 420);
export const camera = new THREE.PerspectiveCamera(62, 1, 0.1, 900);
// reflections for shiny materials (gold, crystal, metal)
{ const pm = new THREE.PMREMGenerator(renderer); scene.environment = pm.fromScene(new RoomEnvironment(), 0.04).texture; scene.environmentIntensity = 0.3; }

// dreamy sky: gradient, drifting aurora ribbons, twinkling stars and a soft sun halo
export const skyU = { time: { value: 0 }, sunDir: { value: new THREE.Vector3(0.35, 0.55, -0.75).normalize() },
  uTop: { value: new THREE.Color(0.22, 0.33, 0.95) }, uMid: { value: new THREE.Color(0.45, 0.80, 1.0) }, uHor: { value: new THREE.Color(0.95, 0.92, 1.0) }, uLow: { value: new THREE.Color(0.55, 0.80, 1.0) },
  uStars: { value: 1 }, uAur: { value: 1 }, uSunGlow: { value: 1 }, uNeb: { value: 0 }, uBow: { value: 0.3 } };
export const sky = (() => {
  const m = new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, fog: false, uniforms: skyU,
    vertexShader: 'varying vec3 vP; void main(){ vP = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }',
    fragmentShader: `uniform float time; uniform vec3 sunDir; uniform vec3 uTop, uMid, uHor, uLow; uniform float uStars, uAur, uSunGlow, uNeb, uBow; varying vec3 vP;
      float h21(vec2 p){ p = fract(p*vec2(123.34,456.21)); p += dot(p,p+45.32); return fract(p.x*p.y); }
      void main(){
        float h = vP.y;
        vec3 top = uTop, mid = uMid, hor = uHor, low = uLow;
        vec3 c = h > 0.0 ? mix(mix(hor, mid, smoothstep(0.0,0.18,h)), top, smoothstep(0.18,0.85,h)) : mix(hor, low, smoothstep(0.0,-0.35,h));
        // aurora ribbons
        float a = sin(vP.x*3.0 + time*0.15 + sin(vP.z*2.0+time*0.1)*1.5) * 0.5 + 0.5;
        float band = smoothstep(0.25,0.55,h) * (1.0 - smoothstep(0.55,0.9,h));
        c += band * a * mix(vec3(0.25,1.0,0.75), vec3(0.85,0.45,1.0), sin(vP.z*2.5+time*0.2)*0.5+0.5) * 0.35 * uAur;
        // stars
        vec2 g = floor(vec2(atan(vP.z, vP.x)*90.0, h*90.0)); float st = step(0.985, h21(g)) * smoothstep(0.35,0.9,h);
        c += st * uStars * (0.6 + 0.4*sin(time*3.0 + h21(g+3.1)*40.0)) * vec3(1.0,0.95,0.85);
        // a fantasy nebula: soft pink, purple and teal clouds of light (strong at night)
        if (uNeb > 0.01 && h > 0.05) { vec3 q = vP * 3.0; float nb = sin(q.x * 1.3 + sin(q.y * 2.1) * 1.7) * sin(q.z * 1.1 + q.x * 0.9) + sin(q.y * 3.3 - q.z * 1.9 + time * 0.015) * 0.5;
          nb = smoothstep(0.15, 1.2, nb) * smoothstep(0.05, 0.4, h); c += nb * uNeb * mix(vec3(0.95, 0.35, 0.85), vec3(0.3, 0.75, 1.0), sin(q.x + q.z * 0.7) * 0.5 + 0.5) * 0.32; }
        // big twinkling magic stars
        if (uStars > 0.3 && h > 0.2) { vec2 g2 = floor(vec2(atan(vP.z, vP.x) * 28.0, h * 28.0)); float rnd = h21(g2 + 7.7);
          if (rnd > 0.992) { vec2 cc = fract(vec2(atan(vP.z, vP.x) * 28.0, h * 28.0)) - 0.5; float sp = max(0.0, 1.0 - length(cc) * 2.6) + (max(0.0, 1.0 - abs(cc.x) * 22.0) * max(0.0, 1.0 - abs(cc.y) * 3.0) + max(0.0, 1.0 - abs(cc.y) * 22.0) * max(0.0, 1.0 - abs(cc.x) * 3.0)) * 0.6;
            c += sp * uStars * 0.5 * (0.5 + 0.5 * sin(time * 2.0 + rnd * 300.0)) * vec3(0.95, 0.85, 1.0); } }
        // a soft fantasy rainbow across the day sky, opposite the sun
        if (uBow > 0.01 && h > -0.02) { float rd = dot(normalize(vP), normalize(vec3(-sunDir.x, 0.0, -sunDir.z))); float bw = (rd - 0.62) / 0.07;
          if (bw > 0.0 && bw < 1.0) { vec3 bow = clamp(vec3(abs(bw * 6.0 - 3.0) - 1.0, 2.0 - abs(bw * 6.0 - 2.0), 2.0 - abs(bw * 6.0 - 4.0)), 0.0, 1.0); c += bow * smoothstep(-0.02, 0.12, h) * uBow * 0.55; } }
        // sun halo
        float sd = max(dot(normalize(vP), sunDir), 0.0);
        c += vec3(1.0,0.85,0.6) * (pow(sd, 400.0)*4.0 + pow(sd, 18.0)*0.45) * uSunGlow;
        gl_FragColor = vec4(c, 1.0);
      }`,
  });
  const s = new THREE.Mesh(new THREE.SphereGeometry(800, 48, 24), m); s.renderOrder = -1; s.frustumCulled = false; scene.add(s); return s;
})();
export const meteors = (() => {
  const g = new THREE.Group(), geo = new THREE.PlaneGeometry(1, 1); geo.translate(-0.5, 0, 0);
  const cols = new Float32Array(geo.attributes.position.count * 3); for (let i = 0; i < geo.attributes.position.count; i++) { const k = geo.attributes.position.getX(i) > -0.5 ? 1 : 0.0; cols.set([k, k, k], i * 3); } geo.setAttribute('color', new THREE.BufferAttribute(cols, 3));
  for (let i = 0; i < 3; i++) { const m = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ color: 0xffeaff, vertexColors: true, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, fog: false, side: THREE.DoubleSide })); m.frustumCulled = false; m.renderOrder = -1; m.userData = { t: 2 + i * 3.1, dur: 0.9 }; g.add(m); }
  g.userData.step = (dt, camPos) => {
    g.position.copy(camPos); const on = skyU.uStars.value;
    for (const m of g.children) { const u = m.userData; u.t -= dt;
      if (u.t <= 0) { const a = Math.random() * Math.PI * 2, e = 0.45 + Math.random() * 0.45, r = 560; u.p = new THREE.Vector3(Math.cos(a) * Math.cos(e) * r, Math.sin(e) * r, Math.sin(a) * Math.cos(e) * r); u.d = new THREE.Vector3(-Math.sin(a), -0.4, Math.cos(a)).normalize(); u.t = 4 + Math.random() * 5; u.age = 0; }
      u.age = (u.age ?? 9) + dt; const k = u.age / u.dur; m.visible = on > 0.3 && k < 1;
      if (m.visible) { const pos = u.p.clone().addScaledVector(u.d, k * 160); m.position.copy(pos); const zx = pos.clone().multiplyScalar(-1).normalize(); zx.addScaledVector(u.d, -zx.dot(u.d)).normalize(); const yx = new THREE.Vector3().crossVectors(zx, u.d); m.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(u.d, yx, zx)); m.scale.set(70, 1.4, 1); m.material.opacity = Math.sin(k * Math.PI) * Math.min(1, on / 2) * 0.9; } }
  };
  scene.add(g); return g;
})();
export const hemi = new THREE.HemisphereLight(0xfffaf0, 0xa8e6a0, 1.35);
scene.add(hemi);
export const sun = new THREE.DirectionalLight(0xfff0dc, 2.6);
sun.castShadow = true;
Object.assign(sun.shadow.camera, { left: -34, right: 34, top: 34, bottom: -34, near: 1, far: 150 });
sun.shadow.bias = -0.0005; sun.shadow.normalBias = 0.03;
scene.add(sun, sun.target);
// soft rim light from behind gives characters a glowing outline
export const rim = new THREE.DirectionalLight(0xffd8ec, 0.7); rim.position.set(-10, 8, -14); scene.add(rim);

// shimmering sea with rolling waves
export const seaU = { time: { value: 0 } };
export const sea = (() => {
  const g = new THREE.PlaneGeometry(1600, 1600, 160, 160);
  const m = new THREE.MeshStandardMaterial({ color: 0x6fd6ff, roughness: 0.18, metalness: 0.15, transparent: true, opacity: 0.96 });
  m.onBeforeCompile = (sh) => {
    sh.uniforms.time = seaU.time;
    sh.vertexShader = 'uniform float time;\n' + sh.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
      float w = sin(position.x*0.045 + time*0.9)*0.9 + sin(position.y*0.06 + time*1.3)*0.6 + sin((position.x+position.y)*0.11 + time*2.1)*0.25;
      transformed.z += w;`);
    sh.fragmentShader = 'uniform float time;\n' + sh.fragmentShader.replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
      float sp = sin(vViewPosition.x*0.9 + time*2.0) * sin(vViewPosition.y*1.1 - time*1.7);
      totalEmissiveRadiance += vec3(0.6,0.9,1.0) * smoothstep(0.93, 1.0, sp) * 0.6;`);
  };
  const s = new THREE.Mesh(g, m); s.rotation.x = -PI / 2; s.position.y = -40; s.receiveShadow = false; scene.add(s); return s;
})();

// floating glow motes around the camera
export const motes = (() => {
  const n = 220, g = new THREE.BufferGeometry(), pos = new Float32Array(n * 3), ph = new Float32Array(n);
  for (let i = 0; i < n; i++) { pos[i * 3] = rand(-40, 40); pos[i * 3 + 1] = rand(-4, 22); pos[i * 3 + 2] = rand(-40, 40); ph[i] = rand(0, 100); }
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('ph', new THREE.BufferAttribute(ph, 1));
  const m = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { time: seaU.time, center: { value: new THREE.Vector3() } },
    vertexShader: `uniform float time; uniform vec3 center; attribute float ph; varying float vA;
      void main(){ vec3 p = position; p.y += sin(time*0.6+ph)*1.2; p.x += sin(time*0.3+ph*2.0)*1.5;
        p = center + mod(p - center + 40.0, 80.0) - 40.0;
        vec4 mv = modelViewMatrix * vec4(p,1.0); gl_PointSize = min(9.0, (14.0 + 10.0*sin(time*2.0+ph)) * (30.0 / -mv.z)); vA = (0.5+0.5*sin(time*1.7+ph*3.0)) * smoothstep(3.0, 9.0, -mv.z);
        gl_Position = projectionMatrix * mv; }`,
    fragmentShader: `varying float vA; void main(){ float d = length(gl_PointCoord-0.5); float a = smoothstep(0.5,0.0,d); gl_FragColor = vec4(mix(mix(vec3(1.0,0.85,0.45), vec3(0.75,0.6,1.0), vA), vec3(0.5,1.0,0.9), smoothstep(0.6,1.0,sin(vA*9.0)*0.5+0.5)), a*0.7*vA); }`,
  });
  const p = new THREE.Points(g, m); p.frustumCulled = false; scene.add(p); return p;
})();

// post effects: bloom and a colour grade (saturation, warmth, vignette)
// the effects draw into a multisampled picture (4x anti-aliasing), so edges stay smooth with the glow on
// (without it every edge was jagged and the game looked pixelated); half-float keeps the glow's colours clean
const composerRT = new THREE.WebGLRenderTarget(innerWidth, innerHeight, { type: THREE.HalfFloatType, samples: 4 });
export const composer = new EffectComposer(renderer, composerRT);
composer.addPass(new RenderPass(scene, camera));
export const bloom = new UnrealBloomPass(new THREE.Vector2(256, 256), 0.3, 0.35, 1.0);
composer.addPass(bloom);
const grade = new ShaderPass({
  uniforms: { tDiffuse: { value: null }, sat: { value: 1.22 }, vig: { value: 0.26 } },
  vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }',
  fragmentShader: `uniform sampler2D tDiffuse; uniform float sat; uniform float vig; varying vec2 vUv;
    void main(){ vec4 c = texture2D(tDiffuse, vUv); float l = dot(c.rgb, vec3(0.299,0.587,0.114));
      c.rgb = mix(vec3(l), c.rgb, sat); c.rgb *= vec3(1.04, 1.0, 0.97);
      float d = distance(vUv, vec2(0.5)); c.rgb *= 1.0 - vig * smoothstep(0.35, 0.85, d);
      gl_FragColor = c; }`,
});
composer.addPass(grade);
composer.addPass(new OutputPass());
// ---------------------------------------------------------------- times of day
// each preset sets the sky, fog, sun / sky / rim lights and exposure. 'dawn' (night -> morning) and 'dusk' (day -> night)
// blend slowly from one preset to another while the match runs.
const C = (h) => new THREE.Color(h);
const P = (o) => o;
export const TIMES = {
  day:       P({ top: 0x819bf9, mid: 0xb3e7ff, hor: 0xf9f6ff, low: 0xc4e7ff, fog: 0xbfe6ff, fn: 150, ff: 420, hs: 0xfffaf0, hg: 0xa8e6a0, hi: 1.35, sc: 0xfff0dc, si: 2.6, rc: 0xffd8ec, ri: 0.7, ex: 1.2, stars: 1, aur: 1, glow: 1, dir: [0.35, 0.55, -0.75] }),
  morning:   P({ top: 0x4c8ff0, mid: 0x9fd6ff, hor: 0xffe3c4, low: 0xcdeaff, fog: 0xd6ecff, fn: 120, ff: 380, hs: 0xfff0dc, hg: 0xb9e3a6, hi: 1.25, sc: 0xffe0b0, si: 2.3, rc: 0xffd2bd, ri: 0.6, ex: 1.15, stars: 0.1, aur: 0.15, glow: 1.4, dir: [0.8, 0.3, -0.5] }),
  noon:      P({ top: 0x1f63ff, mid: 0x5fbaff, hor: 0xe6f4ff, low: 0x93d6ff, fog: 0xc2e8ff, fn: 170, ff: 460, hs: 0xffffff, hg: 0xa6e29a, hi: 1.5, sc: 0xfffbf0, si: 3.1, rc: 0xe8f0ff, ri: 0.5, ex: 1.25, stars: 0, aur: 0, glow: 0.8, dir: [0.1, 0.98, -0.1] }),
  asr:       P({ top: 0x4a6fe0, mid: 0x8fc6f0, hor: 0xffe2b0, low: 0xb6dcf5, fog: 0xe7e2cf, fn: 130, ff: 400, hs: 0xffeed2, hg: 0xb0d79a, hi: 1.25, sc: 0xffd28a, si: 2.5, rc: 0xffc8a0, ri: 0.65, ex: 1.18, stars: 0, aur: 0.1, glow: 1.3, dir: [-0.6, 0.45, -0.6] }),
  sunset:    P({ top: 0x3a2a8a, mid: 0xc4578c, hor: 0xffa24a, low: 0xe9876a, fog: 0xf0a77c, fn: 90, ff: 340, hs: 0xffc190, hg: 0x8a9a7a, hi: 1.05, sc: 0xff8a3a, si: 2.2, rc: 0xff6fa0, ri: 0.9, ex: 1.1, stars: 0.35, aur: 0.5, glow: 2.2, dir: [-0.85, 0.12, -0.5] }),
  night:     P({ top: 0x050a28, mid: 0x0d1a52, hor: 0x2c3a86, low: 0x0a1238, fog: 0x0e1a44, fn: 60, ff: 300, hs: 0x6f86d8, hg: 0x1a2a4a, hi: 0.75, sc: 0xaac4ff, si: 1.0, rc: 0x8a6bff, ri: 0.9, ex: 1.0, stars: 3.0, aur: 1.6, glow: 0.35, dir: [-0.4, 0.7, 0.55] }),
};
// the fantasy maps' sky: the sunset colours, a little brighter, with the sun behind you and a big rainbow ahead
TIMES.fantasy = { ...TIMES.sunset, hi: 1.2, si: 2.45, ex: 1.14, fn: 120, ff: 420, bow: 0.85, stars: 0.3, glow: 2.0, dir: [0.42, 0.2, 0.88] };
for (const [k, b] of [['day', 0.5], ['morning', 0.45], ['noon', 0.35], ['asr', 0.5]]) TIMES[k].bow = b;
TIMES.dawn = { from: 'night', to: 'morning', secs: 70 };
TIMES.dusk = { from: 'noon', to: 'night', secs: 70 };
export const TIME_IDS = ['day', 'morning', 'noon', 'asr', 'sunset', 'night', 'dawn', 'dusk'];
const tmpC = new THREE.Color();
let tod = { id: 'day', p: 1, a: null, b: null, secs: 1 };
function lerpHex(out, ha, hb, k) { return out.copy(C(ha)).lerp(C(hb), k); }
function setPreset(A, B, k) {
  const m = (x, y) => x + (y - x) * k;
  lerpHex(skyU.uTop.value, A.top, B.top, k); lerpHex(skyU.uMid.value, A.mid, B.mid, k); lerpHex(skyU.uHor.value, A.hor, B.hor, k); lerpHex(skyU.uLow.value, A.low, B.low, k);
  skyU.uStars.value = m(A.stars, B.stars); skyU.uAur.value = m(A.aur, B.aur); skyU.uSunGlow.value = m(A.glow, B.glow);
  skyU.uNeb.value = m(A.neb ?? Math.min(1, A.stars / 3), B.neb ?? Math.min(1, B.stars / 3)); skyU.uBow.value = m(A.bow ?? (A.stars < 0.5 ? 0.3 : 0), B.bow ?? (B.stars < 0.5 ? 0.3 : 0));
  skyU.sunDir.value.set(m(A.dir[0], B.dir[0]), m(A.dir[1], B.dir[1]), m(A.dir[2], B.dir[2])).normalize();
  lerpHex(scene.fog.color, A.fog, B.fog, k); scene.fog.near = m(A.fn, B.fn); scene.fog.far = m(A.ff, B.ff);
  lerpHex(hemi.color, A.hs, B.hs, k); lerpHex(hemi.groundColor, A.hg, B.hg, k); hemi.intensity = m(A.hi, B.hi);
  lerpHex(sun.color, A.sc, B.sc, k); sun.intensity = m(A.si, B.si);
  lerpHex(rim.color, A.rc, B.rc, k); rim.intensity = m(A.ri, B.ri);
  renderer.toneMappingExposure = m(A.ex, B.ex);
}
// applyTime('night'), applyTime('random') ... returns the preset id it ended up using
export function applyTime(id) {
  if (id === 'random' || !TIMES[id]) id = id === 'random' ? TIME_IDS[Math.floor(Math.random() * TIME_IDS.length)] : 'day';
  const T = TIMES[id];
  if (T.from) { tod = { id, p: 0, a: TIMES[T.from], b: TIMES[T.to], secs: T.secs }; setPreset(tod.a, tod.b, 0); }
  else { tod = { id, p: 1, a: T, b: T, secs: 1 }; setPreset(T, T, 1); }
  return id;
}
export const currentTime = () => tod.id;
// each round gets a random time of day. The ordinary ones are fixed for the whole round; dawn and dusk (which slowly change) are rare.
export function randomTime() {
  const r = Math.random();
  if (r < 0.04) return 'dawn'; if (r < 0.08) return 'dusk';
  return ['day', 'day', 'morning', 'noon', 'asr', 'sunset', 'fantasy', 'fantasy', 'night'][Math.floor(Math.random() * 9)];
}
function stepTime(dt) { if (tod.p < 1 && !G.paused) { tod.p = Math.min(1, tod.p + dt / tod.secs); setPreset(tod.a, tod.b, tod.p * tod.p * (3 - 2 * tod.p)); } }

const AR = { t: performance.now(), n: 0, slow: 0, fast: 0, pr: 0, noBloom: false, last: 0, spikes: 0, spikeMs: 0 };
export function applyQuality() {
  const q = QUALITY[save.quality] || QUALITY.med;
  renderer.setPixelRatio(Math.min(devicePixelRatio, q.pr)); AR.pr = 0; AR.noBloom = false; AR.noPost = false; AR.slow = AR.fast = 0;
  renderer.shadowMap.enabled = q.shadow > 0; sun.castShadow = q.shadow > 0;
  if (q.shadow) { sun.shadow.mapSize.set(q.shadow, q.shadow); sun.shadow.map?.dispose(); sun.shadow.map = null; }
  motes.visible = q.extras;
  resize();
}
// shared with the extra files that load later (world/gfx.js, world/life.js): they get three.js and the scene from here
export const BD = (window.__BD = { THREE, hooks: [], sfx });
// split screen: the same scene drawn twice (left | right on a computer, top / bottom on a phone), without the post effects
export const camera2 = new THREE.PerspectiveCamera(62, 1, 0.1, 900), camera3 = new THREE.PerspectiveCamera(62, 1, 0.1, 900), camera4 = new THREE.PerspectiveCamera(62, 1, 0.1, 900);
// where each player's picture goes (GL origin is bottom-left): 2 players: side by side / stacked; 3: two on top, one wide below; 4: a grid
export function viewRects(n, w, h) {
  const vertical = w < h, hw = Math.floor(w / 2), hh = Math.floor(h / 2);
  if (n <= 2) return vertical ? [{ x: 0, y: h - hh, w, h: hh }, { x: 0, y: 0, w, h: hh }] : [{ x: 0, y: 0, w: hw, h }, { x: hw, y: 0, w: hw, h }];
  const top = h - hh, r = [{ x: 0, y: hh, w: hw, h: top }, { x: hw, y: hh, w: hw, h: top }];
  return n === 3 ? [...r, { x: 0, y: 0, w, h: hh }] : [...r, { x: 0, y: 0, w: hw, h: hh }, { x: hw, y: 0, w: hw, h: hh }];
}
export function renderSplit(dt = 0, n = 2) {
  stepTime(dt); skyU.time.value += dt; seaU.time.value += dt * (G.paused ? 0 : 1);
  for (const h of BD.hooks) h(dt);
  const w = innerWidth, h = innerHeight, vertical = w < h, rects = viewRects(n, w, h);
  renderer.setScissorTest(true);
  [camera, camera2, camera3, camera4].slice(0, n).forEach((cam, i) => {
    const { x, y, w: vw, h: vh } = rects[i];
    cam.aspect = vw / vh; cam.fov = vertical && n <= 2 ? 74 : vw / vh < 1 ? 74 : 62; cam.updateProjectionMatrix();
    sky.position.copy(cam.position); motes.material.uniforms.center.value.copy(cam.position);
    sea.position.x = Math.round(cam.position.x / 50) * 50; sea.position.z = Math.round(cam.position.z / 50) * 50;
    renderer.setViewport(x, y, vw, vh); renderer.setScissor(x, y, vw, vh); renderer.render(scene, cam);
  });
  renderer.setScissorTest(false); renderer.setViewport(0, 0, w, h);
  camera.aspect = w / h; camera.fov = vertical ? 74 : 62; camera.updateProjectionMatrix();
}
export const autoResState = AR;
// keeps the game smooth on slow devices: first the glow effect is turned off, then the picture is drawn a little smaller,
// but never so small that it looks blocky (at least one pixel per screen pixel, more on sharp phone screens). Seconds
// with a long stall in them (a model pack being unpacked, the tab coming back) are not counted. It goes back up when
// the device keeps up again, but slowly, and if going up made it slow again it stays down for a minute (no flicker).
export function autoResReset() { AR.t = performance.now(); AR.n = 0; AR.slow = 0; AR.fast = 0; AR.spikes = 0; AR.spikeMs = 0; AR.last = 0; }
function autoRes() {
  if (AR.off) return; const now = performance.now(), fd = AR.last ? now - AR.last : 0; AR.last = now; AR.n++;
  if (fd > 160) { AR.spikes = (AR.spikes || 0) + 1; AR.spikeMs = (AR.spikeMs || 0) + fd; }
  if (now - AR.t < 1000) return;
  // a couple of long stalls among normal frames (loading, building shaders) are left out of the count; a device that is
  // slow on every frame is still seen as slow
  const few = AR.spikes && AR.spikes <= 2 && AR.n >= 12, span = now - AR.t - (few ? AR.spikeMs : 0), fps = (AR.n - (few ? AR.spikes : 0)) * 1000 / Math.max(1, span);
  AR.t = now; AR.n = 0; AR.spikes = 0; AR.spikeMs = 0; if (document.hidden) return;
  const q = QUALITY[save.quality] || QUALITY.med, max = Math.min(devicePixelRatio, q.pr), floor = Math.min(max, Math.max(1, Math.min(1.5, devicePixelRatio * 0.6)));
  const want = save.fpsCap ? save.fpsCap * 0.8 : 42;
  if (!AR.pr) AR.pr = renderer.getPixelRatio();
  if (fps < want) { AR.slow++; AR.fast = 0; } else if (fps > want + 8) { AR.fast++; AR.slow = 0; } else { AR.slow = 0; AR.fast = 0; }
  if (AR.slow >= 3) {
    AR.slow = 0; if (now - (AR.upT || 0) < 12000) AR.hold = now + 60000; AR.downT = now;
    if (!AR.noBloom && q.bloom) AR.noBloom = true; else if (AR.pr > floor + 0.01) { AR.pr = Math.max(floor, AR.pr - 0.25); renderer.setPixelRatio(AR.pr); resize(); } else AR.noPost = true;
  } else if (AR.fast >= 4 && now > (AR.hold || 0) && now - (AR.downT || 0) > 8000) {
    AR.fast = 0; AR.upT = now;
    if (AR.noPost) AR.noPost = false; else if (AR.pr < max - 0.01) { AR.pr = Math.min(max, AR.pr + 0.25); renderer.setPixelRatio(AR.pr); resize(); } else if (AR.noBloom) AR.noBloom = false;
  }
}
export function renderScene(dt = 0) {
  stepTime(dt); skyU.time.value += dt; seaU.time.value += dt * (G.paused ? 0 : 1); meteors.userData.step(dt, camera.position); autoRes();
  sky.position.copy(camera.position); motes.material.uniforms.center.value.copy(camera.position);
  sea.position.x = Math.round(camera.position.x / 50) * 50; sea.position.z = Math.round(camera.position.z / 50) * 50;
  for (const h of BD.hooks) h(dt); // the extra quality files (world/gfx.js, world/life.js) hook in here
  // with the glow switched off to save time, the colour grade still runs (otherwise the colours go pale)
  if ((QUALITY[save.quality] || QUALITY.med).bloom && !AR.noPost) { bloom.enabled = !AR.noBloom; composer.render(); } else renderer.render(scene, camera);
}

export function resize() {
  const w = innerWidth, h = innerHeight;
  renderer.setSize(w, h, false); composer.setPixelRatio(renderer.getPixelRatio()); composer.setSize(w, h);
  bloom.resolution.set(w * 0.5, h * 0.5);
  camera.aspect = w / h; camera.fov = w < h ? 74 : 62; camera.updateProjectionMatrix();
}
addEventListener('resize', resize);
applyQuality();
applyTime('day');

// ---------------------------------------------------------------- assets
const Q = ['Character', 'Bouncer', 'Hazard_Saw', 'Hazard_Cylinder', 'SpikyBall', 'Cannon', 'Cannonball', 'Goal_Flag', 'Coin', 'Star',
  'Cube_Grass_Single', 'Cube_Bricks', 'Cube_Crate', 'Cube_Question', 'Cloud_1', 'Cloud_2', 'Cloud_3', 'Tree', 'Tree_Fruit', 'Bush', 'Rock_1', 'Rock_2',
  'RockPlatforms_Medium', 'Arrow', 'Tower', 'Plant_Large', 'Fence_Middle', 'Hazard_SpikeTrap'];
const A = ['kk-Knight_Helmet', 'kk-Barbarian_Hat', 'kk-Mage_Hat', 'kk-Barbarian_Cape', 'kk-Knight_Cape', 'kk-Mage_Cape', 'kk-Rogue_Cape', 'Crown', 'Crown2', 'ice-cream', 'cupcake', 'donut-sprinkles', 'present-a-cube', 'aid-glasses', 'aid-sunglasses', 'Armor_Leather', 'Armor_Metal',
  'Armor_Golden', 'Armor_Black', 'StarBadge', 'Backpack', 'Bag', 'Shield_Round', 'Shield_Heater'];
const K = ['fence-straight', 'fence-low-straight', 'fence-rope', 'conveyor-belt', 'spring', 'saw', 'spike-block', 'spike-block-wide', 'platform', 'platform-ramp',
  'door-rotate', 'block-moving', 'block-moving-large', 'crate', 'crate-strong', 'crate-item', 'flag', 'block-grass-low-hexagon', 'block-snow-low-hexagon', 'star',
  'jewel', 'coin-gold', 'trap-spikes', 'indicator-special-arrow', 'shape-slope', 'wall', 'rocketlauncher', 'rocketlauncherModern', 'ammo_rocket', 'grenade',
  'blaster-a', 'blaster-d', 'blaster-h', 'blaster-l', 'blaster-o', 'blaster-r', 'grenade-a', 'bullet-foam-tip', 'ball-green', 'ball-red', 'ball-blue', 'club-red', 'club-blue',
  'flag-large-red', 'flag-large-blue', 'structure-gate-wide', 'windmill', 'castle', 'bump', 'ramp-large', 'trophy', 'banner', 'bannerTowerRed', 'bannerTowerGreen',
  'flagCheckers', 'banner-red', 'banner-green', 'frying-pan', 'loaf-baguette', 'rollingPin', 'fish', 'corn-dog', 'cooking-spatula', 'candy-cane-red',
  'candy-cane-green', 'present-b-round', 'tool-hammer', 'tool-paddle', 'item-banana', 'q_Club', 'q_Hammer_Double_Golden', 'q_Bone', 'q_Crystal2', 'q_Gem_Pink', 'q_Star_Outline'];
const Z = ['Launchpad', 'Seesaw_Base', 'Seesaw_Plank', 'Obstacle_Hammer', 'Fan', 'Fan_Blade', 'Spinning_Walls', 'Obstacle_Pole_Large', 'Obstacle_Pole_Center', 'Obstacle_Pole_Small',
  'Pillow', 'Wrecking_Ball', 'Barrier_01', 'Football', 'Ring_Hoop', 'Spawn_Red', 'Spawn_Blue', 'Spike_Ball', 'Balloon', 'Torus', 'Step_Large'];
export const MODEL_NAMES = [...Q, ...A.map((n) => 'acc/' + n), ...K.map((n) => 'k/' + n), 'k/detail-parasol-a', 'k/soccer-field', 'k/bomb', 'k/pet-Dog', 'k/pet-Cat', 'k/pet-Chicken', 'k/pet-Birb', 'k/pet-Pigeon', 'k/pet-Cactoro', 'k/pet-Mushnub', 'k/pet-PinkBlob', 'k/pet-GreenBlob', 'k/pet-Fish', 'k/pet-Glub', 'k/pet-Armabee', 'k/pet-Alpaking', 'k/x-hm-b', 'k/x-pumpkin', 'k/x-cleaver', 'k/x-chainsaw', 'k/gy-grave', 'k/gy-gravestone-cross', 'k/gy-crypt', 'k/gy-coffin', 'k/gy-iron-fence', 'k/gy-lantern-candle', 'k/gy-fence-gate', 'k/gy-altar-stone', ...Z.map((n) => 'z/' + n)];
export const M = {};
// a still model made of very many little parts (the wrecking ball's chain has 538) becomes one part per material:
// it looks the same and costs a few draws instead of hundreds
function flatten(g) {
  if (g.animations?.length) return; const sc = g.scene; let n = 0, bad = false;
  sc.traverse((o) => { if (o.isMesh) { n++; if (o.isSkinnedMesh || Array.isArray(o.material)) bad = true; } });
  if (bad || n <= 40) return;
  sc.updateMatrixWorld(true); const inv = sc.matrixWorld.clone().invert(), by = new Map();
  // (the models store packed, squeezed numbers: unpack them to plain floats first, or moving them would break them)
  const plain = (src) => { const gg = new THREE.BufferGeometry(); for (const [k, a] of Object.entries(src.attributes)) { const n = a.count, s = a.itemSize, out = new Float32Array(n * s); for (let i = 0; i < n; i++) for (let c = 0; c < s; c++) out[i * s + c] = a.getComponent ? a.getComponent(i, c) : [a.getX(i), a.getY(i), a.getZ(i), a.getW(i)][c]; gg.setAttribute(k, new THREE.BufferAttribute(out, s)); } if (src.index) gg.setIndex(src.index.clone()); return gg; };
  sc.traverse((o) => { if (!o.isMesh) return; const gg = plain(o.geometry).applyMatrix4(inv.clone().multiply(o.matrixWorld)); let e = by.get(o.material); if (!e) by.set(o.material, (e = [])); e.push(gg.index ? gg.toNonIndexed() : gg); });
  const out = [];
  for (const [mat, list] of by) {
    const keys = Object.keys(list[0].attributes).filter((k) => list.every((x) => x.attributes[k]));
    for (const x of list) for (const k of Object.keys(x.attributes)) if (!keys.includes(k)) x.deleteAttribute(k);
    const merged = mergeGeometries(list); if (!merged) return; merged.computeBoundingSphere(); out.push(new THREE.Mesh(merged, mat));
  }
  sc.clear();
  for (const m of out) sc.add(m);
}
export async function loadAssets(onProgress) {
  const loader = new GLTFLoader();
  let done = 0;
  // clouds are soft and matte white (not shiny like metal at sunset or at night)
  const soft = (n, o) => { if (n.startsWith('Cloud_') && o.material) { o.material.color?.set(0xffffff); o.material.metalness = 0; o.material.roughness = 1; if (o.material.emissive) { o.material.emissive.set(0xdfe8f5); o.material.emissiveIntensity = 0.3; } } };
  const finish = (n, g) => { flatten(g); g.scene.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; soft(n, o); } }); M[n] = g; done++; onProgress(done / MODEL_NAMES.length); };
  const bundleUrl = document.querySelector('meta[name="bolt-bundle"]')?.content;
  if (window.__BD_MODELS || bundleUrl) {
    const bundle = window.__BD_MODELS || await (await fetch(bundleUrl)).json();
    await Promise.all(MODEL_NAMES.map((n) => {
      if (!bundle[n]) return Promise.reject(new Error('missing model ' + n));
      const bin = Uint8Array.from(atob(bundle[n]), (c) => c.charCodeAt(0)).buffer;
      return new Promise((res, rej) => loader.parse(bin, './', (g) => { finish(n, g); res(); }, rej));
    }));
    return;
  }
  await Promise.all(MODEL_NAMES.map((n) => new Promise((res, rej) => loader.load(`./models/${n}.glb`, (g) => { finish(n, g); res(); }, undefined, rej))));
}
// free what the graphics card holds for a model you are throwing away: every skinned copy has its own bone texture,
// and painted copies have their own geometry (materials and shared geometry are left alone)
export function freeModel(root) { root?.traverse((o) => { if (o.isSkinnedMesh) o.skeleton?.dispose(); if (o.userData?.pvOwn) { o.geometry?.dispose(); o.userData.pvOwn = false; } }); }
export function clone(name) { return M[name].animations.length ? SkeletonUtils.clone(M[name].scene) : M[name].scene.clone(); }
export function place(name, x, y, z, s = 1, ry = 0, parent = scene) {
  const o = clone(name); o.position.set(x, y, z);
  if (Array.isArray(s)) o.scale.set(...s); else o.scale.setScalar(s);
  o.rotation.y = ry; parent.add(o); return o;
}
// many copies of one model in a few draw calls; returns { group, meshes }
export function instanced(name, transforms, parent = scene, shadows = true) {
  const src = M[name].scene; src.updateMatrixWorld(true);
  const tmp = new THREE.Matrix4(), q = new THREE.Quaternion(), group = new THREE.Group(), meshes = [];
  src.traverse((node) => {
    if (!node.isMesh) return;
    const im = new THREE.InstancedMesh(node.geometry, node.material, Math.max(1, transforms.length));
    im.castShadow = shadows; im.receiveShadow = true; im.userData.local = node.matrixWorld.clone();
    transforms.forEach((t, i) => {
      q.setFromEuler(new THREE.Euler(t.rx || 0, t.ry || 0, t.rz || 0));
      tmp.compose(new THREE.Vector3(t.x, t.y, t.z), q, new THREE.Vector3(t.sx ?? t.s ?? 1, t.sy ?? t.s ?? 1, t.sz ?? t.s ?? 1));
      im.setMatrixAt(i, tmp.clone().multiply(node.matrixWorld));
    });
    if (!transforms.length) im.count = 0;
    im.computeBoundingSphere(); group.add(im); meshes.push(im);
  });
  parent.add(group); return { group, meshes };
}

// ---------------------------------------------------------------- particles
export class Particles {
  constructor(geo, max, opts = {}) {
    this.mesh = new THREE.InstancedMesh(geo, new THREE.MeshStandardMaterial({ roughness: 0.6, ...opts }), max);
    this.mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.mesh.frustumCulled = false; this.mesh.count = 0;
    this.p = []; this.max = max; this.m = new THREE.Matrix4(); this.q = new THREE.Quaternion(); this.e = new THREE.Euler(); this.c = new THREE.Color(); this.s = new THREE.Vector3();
    this.mesh.setColorAt(0, this.c.set(0xffffff));
    scene.add(this.mesh);
  }
  emit(o) { if (this.p.length >= this.max) this.p.shift(); this.p.push({ life: o.life, t: 0, pos: o.pos.clone(), vel: o.vel.clone(), size: o.size, g: o.g ?? 0, drag: o.drag ?? 0, color: o.color, spin: o.spin ?? 0, rot: new THREE.Vector3(rand(0, 6), rand(0, 6), rand(0, 6)), shrink: o.shrink ?? true }); }
  update(dt) {
    const keep = [];
    for (const p of this.p) {
      p.t += dt; if (p.t >= p.life) continue;
      p.vel.y -= p.g * dt; p.vel.multiplyScalar(1 - p.drag * dt); p.pos.addScaledVector(p.vel, dt);
      p.rot.addScalar(p.spin * dt); keep.push(p);
    }
    this.p = keep;
    this.p.forEach((p, i) => {
      const k = p.t / p.life, s = p.shrink ? p.size * (1 - k * k) : p.size;
      this.q.setFromEuler(this.e.set(p.rot.x, p.rot.y, p.rot.z));
      this.m.compose(p.pos, this.q, this.s.set(s, s, s));
      this.mesh.setMatrixAt(i, this.m); this.mesh.setColorAt(i, this.c.set(p.color));
    });
    this.mesh.count = this.p.length;
    this.mesh.instanceMatrix.needsUpdate = true;
    if (this.mesh.instanceColor) this.mesh.instanceColor.needsUpdate = true;
  }
  clear() { this.p = []; this.mesh.count = 0; }
}
export const puffs = new Particles(new THREE.IcosahedronGeometry(0.5, 0), 500, { flatShading: true });
export const confetti = new Particles(new THREE.PlaneGeometry(0.35, 0.2), 500, { side: THREE.DoubleSide, roughness: 0.4 });
export const fx = {
  dust(pos, n = 6, color = 0xf3ecdf, power = 2) {
    for (let i = 0; i < n; i++) { const a = rand(0, PI * 2); puffs.emit({ pos: pos.clone().add(V(Math.cos(a) * 0.3, 0.15, Math.sin(a) * 0.3)), vel: V(Math.cos(a) * power, rand(0.6, 1.8), Math.sin(a) * power), life: rand(0.3, 0.5), size: rand(0.14, 0.26), drag: 3, color }); }
  },
  burst(pos, color, n = 14, power = 6, size = 1) {
    for (let i = 0; i < n; i++) puffs.emit({ pos: pos.clone(), vel: V(rand(-1, 1), rand(0.2, 1.2), rand(-1, 1)).normalize().multiplyScalar(rand(power * 0.5, power)), life: rand(0.4, 0.7), size: rand(0.15, 0.3) * size, g: 12, drag: 1, color });
  },
  boom(pos, r = 2) {
    for (let i = 0; i < 26; i++) puffs.emit({ pos: pos.clone(), vel: V(rand(-1, 1), rand(-0.2, 1), rand(-1, 1)).normalize().multiplyScalar(rand(3, 9) * r / 2), life: rand(0.35, 0.8), size: rand(0.3, 0.6), drag: 2.5, color: [0xffd23f, 0xff7a2f, 0xff4f2f, 0xfff1c4][i % 4] });
    for (let i = 0; i < 10; i++) puffs.emit({ pos: pos.clone(), vel: V(rand(-2, 2), rand(1, 3), rand(-2, 2)), life: rand(0.8, 1.3), size: rand(0.4, 0.7), drag: 1.5, color: 0x9a9aa8 });
  },
  confetti(pos, n = 140) {
    const cols = [0xff4f9a, 0xffd23f, 0x36e0a8, 0x5fcfff, 0xa070ff, 0xffffff];
    for (let i = 0; i < n; i++) confetti.emit({ pos: pos.clone().add(V(rand(-3, 3), rand(0, 2), rand(-1, 1))), vel: V(rand(-6, 6), rand(8, 16), rand(-6, 6)), life: rand(2, 3.5), size: 1, g: 9, drag: 1.4, spin: rand(4, 10), color: cols[i % cols.length], shrink: false });
  },
};

// ---------------------------------------------------------------- physics world
export const world = new CANNON.World({ gravity: new CANNON.Vec3(0, -30, 0) });
world.broadphase = new CANNON.SAPBroadphase(world);
world.allowSleep = false;
world.solver.iterations = 10;
export const G_STATIC = 1, G_RUNNER = 2, G_HAZARD = 4, G_BALL = 8, G_PROJ = 16;
export const matGround = new CANNON.Material('ground'), matRunner = new CANNON.Material('runner'), matBall = new CANNON.Material('ball');
world.addContactMaterial(new CANNON.ContactMaterial(matGround, matRunner, { friction: 0.0, restitution: 0 }));
world.addContactMaterial(new CANNON.ContactMaterial(matRunner, matRunner, { friction: 0.0, restitution: 0.05 }));
world.addContactMaterial(new CANNON.ContactMaterial(matBall, matGround, { friction: 0.2, restitution: 0.45 }));
world.addContactMaterial(new CANNON.ContactMaterial(matBall, matRunner, { friction: 0.1, restitution: 0.4 }));
world.defaultContactMaterial.friction = 0.1;
// add a pose offset to a bone without it piling up frame after frame (animations don't always reset every bone)
export function boneOffset(b, axis, off) {
  if (!b) return; const u = b.userData, k = 'o' + axis, cur = b.rotation[axis];
  const base = u[k + 'last'] !== undefined && Math.abs(cur - u[k + 'last']) < 1e-6 ? cur - (u[k] || 0) : cur;
  b.rotation[axis] = base + off; u[k] = off; u[k + 'last'] = b.rotation[axis];
}
export function addBox(x, y, z, hx, hy, hz, opts = {}) {
  const b = new CANNON.Body({ type: opts.type ?? CANNON.Body.STATIC, mass: 0, material: matGround, collisionFilterGroup: opts.group ?? G_STATIC, collisionFilterMask: opts.mask ?? (G_RUNNER | G_BALL | G_PROJ) });
  b.addShape(new CANNON.Box(new CANNON.Vec3(hx, hy, hz)));
  b.position.set(x, y, z); if (opts.ry) b.quaternion.setFromEuler(0, opts.ry, 0);
  world.addBody(b); return b;
}
export const toast = (() => {
  let t = 0, el = null;
  const f = (msg, dur = 1.8) => { el = el || $('toast'); el.textContent = msg; el.hidden = false; t = dur; };
  f.update = (dt) => { if (t > 0) { t -= dt; if (t <= 0) el.hidden = true; } };
  return f;
})();

Object.assign(BD, { autoRes: AR, scene, camera, renderer, sun, hemi, rim, sky, sea, motes, composer, bloom, G, M, save, QUALITY, sfx, fog: scene.fog });
// load the extra quality files once (only when a game or the open world starts, so the menu stays light)
export function loadExtras() {
  if (BD.extras) return; BD.extras = true;
  for (const f of ['gfx', 'life']) { const s = document.createElement('script'); s.src = `./world/${f}.js`; s.async = true; document.head.appendChild(s); }
}
