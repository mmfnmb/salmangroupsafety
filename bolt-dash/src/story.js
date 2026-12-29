// Story mode: "Bolt and the Lightning Crystal". A chapter is one big open world you explore, with missions you
// pick yourself (some needed for the boss gate, some just for fun), monsters taken over by the darkness, their
// spirits, and a boss at the end. Worlds start dark (black and red) and get their colours back as you clean them.
// Chapter 1: the Cubes Playground (with Mira's lessons). Chapter 2: the Forest (the real king, Bolt Zero).
// Models: KayKit Platformer Pack, FREE tier only (Kay Lousberg, CC0) and Quaternius Ultimate Monsters (CC0),
// both in separate packs (world/*.pack.txt) that load only when you start the story.
import { THREE, CANNON, M, G, V, PI, rand, pick, clamp, damp, $, scene, sfx, fx, toast, save, persist, place, instanced, puffs, confetti, hemi, sun, applyTime, TIMES, world, matGround, G_STATIC, G_RUNNER, G_BALL, G_PROJ, SkeletonUtils, camera } from './core.js';
import { storyscape } from './storyscape.js';
import { floorSlab, floorBridge } from './floorskin.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { LANG } from './i18n.js';
import { Level } from './level.js';
import { MODES, MODE_LIST } from './modes.js';
import { dress } from './cosmetics.js';
import { feel } from './vfx.js';

// text in Arabic for Arabic players, English for everyone else (the story is long: it lives here, not in the lang files)
export const S = (en, ar) => (LANG === 'ar' ? ar : en);

// ---------------------------------------------------------------- packs
const gl = new GLTFLoader();
let packsP = null;
async function readPack(name) {
  const b64 = (await (await fetch(`./world/${name}.pack.txt`)).text()).trim(); let buf;
  try { buf = await (await fetch('data:application/octet-stream;base64,' + b64)).arrayBuffer(); } catch { const bin = atob(b64), u8 = new Uint8Array(bin.length); for (let i = 0; i < bin.length; i++) u8[i] = bin.charCodeAt(i); buf = u8.buffer; }
  const len = new DataView(buf).getUint32(0, true), idx = JSON.parse(new TextDecoder().decode(new Uint8Array(buf, 4, len)));
  return { buf, base: 4 + len, idx };
}
const parse = (p, n) => new Promise((res) => { const e = p.idx[n]; if (!e) return res(null); gl.parse(p.buf.slice(p.base + e[0], p.base + e[0] + e[1]), '', res, () => res(null)); });
const monP = {};
const breath = () => new Promise((r) => setTimeout(r, 0));
export async function loadStoryPacks(ch, onProgress) {
  await loadKK((f) => onProgress?.(f * 0.75));
  monP[ch] ||= (async () => {
    const mon = await readPack('story-mon-' + ch);
    for (const n of Object.keys(mon.idx)) { if (M['mon/' + n]) continue; const g = await parse(mon, n); if (g) { g.scene.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.frustumCulled = false; } }); M['mon/' + n] = g; } await breath(); }
  })().catch((e) => { monP[ch] = null; throw e; });
  await monP[ch]; onProgress?.(1);
}
export function loadKK(onProgress) {
  if (packsP) return packsP;
  packsP = (async () => {
    const kk = await readPack('kaykit-platformer');
    onProgress?.(0.3);
    // one shared texture for every KayKit piece (it was taken out of each model to keep the pack small)
    const e = kk.idx.__tex, blob = new Blob([kk.buf.slice(kk.base + e[0], kk.base + e[0] + e[1])], { type: 'image/png' });
    const bmp = await createImageBitmap(blob, { imageOrientation: 'none' });
    const tex = new THREE.Texture(bmp); tex.flipY = false; tex.colorSpace = THREE.SRGBColorSpace; tex.needsUpdate = true;
    const names = Object.keys(kk.idx).filter((n) => n !== '__tex');
    for (let i = 0; i < names.length; i += 24) {
      await Promise.all(names.slice(i, i + 24).map(async (n) => {
        const g = await parse(kk, n); if (!g) return;
        g.scene.traverse((o) => { if (o.isMesh) { o.material.map = tex; o.material.roughness = 0.88; o.material.metalness = 0; o.material.needsUpdate = true; o.castShadow = true; o.receiveShadow = true; } });
        M['kk/' + n] = g;
      }));
      onProgress?.(0.3 + 0.7 * Math.min(1, (i + 24) / names.length)); await breath();
    }
    onProgress?.(1);
  })().catch((e) => { packsP = null; throw e; });
  return packsP;
}

// the Kenney pieces for the fantasy maps (grass blocks, trees, water slides, marble runs, minigolf bits; all CC0):
// one colour-map picture per kit, taken out of the models to keep the pack small; names are 'kn/<kit>-<model>'
let knP = null;
export function loadKN() {
  if (knP) return knP;
  knP = (async () => {
    const kn = await readPack('kenney-fantasy'), tex = {};
    for (const k of Object.keys(kn.idx).filter((n) => n.startsWith('__tex_'))) {
      const e = kn.idx[k], bmp = await createImageBitmap(new Blob([kn.buf.slice(kn.base + e[0], kn.base + e[0] + e[1])], { type: 'image/png' }), { imageOrientation: 'none' });
      const t = new THREE.Texture(bmp); t.flipY = false; t.colorSpace = THREE.SRGBColorSpace; t.needsUpdate = true; tex[k.slice(6)] = t;
    }
    const names = Object.keys(kn.idx).filter((n) => !n.startsWith('__tex_'));
    for (let i = 0; i < names.length; i += 24) {
      await Promise.all(names.slice(i, i + 24).map(async (n) => {
        const g = await parse(kn, n); if (!g) return;
        g.scene.traverse((o) => { if (o.isMesh) { const m = o.material; m.map = tex[m.userData?.kit || n.split('-')[0]] || null; m.roughness = 0.8; m.metalness = 0; m.needsUpdate = true; o.castShadow = true; o.receiveShadow = true; } });
        M['kn/' + n] = g;
      }));
      await breath();
    }
  })().catch((e) => { knP = null; throw e; });
  return knP;
}

// the story sky: always a cinematic night, purple fading into black, full of stars
TIMES.storyNight = { ...TIMES.night, neb: 0.75, top: 0x07020e, mid: 0x1a0832, hor: 0x52206e, low: 0x12062a, fog: 0x1c0c30, fn: 60, ff: 250, hs: 0xd6c4ff, hg: 0x3a2856, hi: 1.3, sc: 0xe2d6ff, si: 1.9, rc: 0xff70c8, ri: 0.9, ex: 1.12, stars: 3.4, aur: 1.4, glow: 0.3, dir: [-0.35, 0.75, 0.5] };
// ---------------------------------------------------------------- save
const st = () => (save.story ||= { ch: 1, tut: false, done: {}, pieces: 0, spirits: {}, zero: false, cleared: [] });

// ---------------------------------------------------------------- darkness: worlds start black and red
// every region gets its own copy of the (shared) KayKit material, so cleaning one region recolours only that region
const DARK = new THREE.Color(0x0b0710), EMI = new THREE.Color(0x3a0410);
function regionMats(L, id) {
  L.regions ||= {}; return (L.regions[id] ||= { id, d: 1, want: 1, mats: new Map(), goo: [], list: [], total: 0, left: 0 });
}
const GOO_T = { value: 0 };
function gooShader(c, reg) {
  reg.gU ||= { c: { value: new THREE.Vector2(0, 0) }, r: { value: 1e5 }, e: { value: 0 } };
  c.onBeforeCompile = (sh) => {
    sh.uniforms.gC = reg.gU.c; sh.uniforms.gR = reg.gU.r; sh.uniforms.gE = reg.gU.e; sh.uniforms.gT = GOO_T;
    sh.vertexShader = 'varying vec3 vGW;\n' + sh.vertexShader.replace('#include <project_vertex>', `#include <project_vertex>
      { vec4 wp = vec4(transformed, 1.0);
        #ifdef USE_INSTANCING
          wp = instanceMatrix * wp;
        #endif
        vGW = (modelMatrix * wp).xyz; }`);
    // one cheap noise for the edge; the liquid's look is worked out once and used for colour, shine and glow
    sh.fragmentShader = 'varying vec3 vGW; uniform vec2 gC; uniform float gR; uniform float gE; uniform float gT;\nfloat gIn = 0.0, gRim = 0.0, gVein = 0.0;\n' + sh.fragmentShader
      .replace('#include <map_fragment>', `#include <map_fragment>
        if (gR > 0.0) { float wob = sin(vGW.x * 0.35 + gT * 1.3) + sin(vGW.z * 0.41 - gT * 1.1); float d = distance(vGW.xz, gC) + wob * 0.8;
          gIn = 1.0 - smoothstep(gR - 0.9, gR + 0.9, d);
          if (gIn > 0.0) { gVein = smoothstep(0.86, 1.0, sin(vGW.x * 1.7 + wob * 1.2) * sin(vGW.z * 1.5 - gT * 0.6)); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.025, 0.012, 0.035), gIn * 0.96); }
          gRim = smoothstep(gR - 1.6, gR - 0.2, d) * (1.0 - smoothstep(gR - 0.2, gR + 0.8, d)) * step(gR, 9000.0); }`)
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\n roughnessFactor = mix(roughnessFactor, 0.55, gIn);')
      .replace('#include <metalnessmap_fragment>', '#include <metalnessmap_fragment>\n metalnessFactor = mix(metalnessFactor, 0.0, gIn);')
      .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n totalEmissiveRadiance += vec3(0.9, 0.04, 0.12) * (gVein * gIn * 0.7 + gRim * 1.6);');
  };
  c.customProgramCacheKey = () => 'goo2';
}
function darkMat(reg, m) {
  if (!m) return m; let c = reg.mats.get(m.uuid);
  if (!c) { c = m.clone(); c.userData.orig = m.color.clone(); { const h = {}; c.userData.orig.getHSL(h); c.userData.orig.setHSL(h.h, Math.min(1, h.s * 1.25 + 0.05), Math.min(0.85, h.l * 1.08)); } c.userData.origE = (m.emissive || new THREE.Color(0)).clone(); gooShader(c, reg); reg.mats.set(m.uuid, c); tint(c, reg.d); }
  return c;
}
function tint(c) { c.color.copy(c.userData.orig); if (c.emissive) c.emissive.copy(c.userData.origE); } // the darkness itself is drawn by gooShader
function darken(reg, obj) { (reg.objs ||= []).push(obj); obj.traverse((o) => { if (o.isMesh) o.material = Array.isArray(o.material) ? o.material.map((m) => darkMat(reg, m)) : darkMat(reg, o.material); }); return obj; }

// a creature taken over by the darkness: black body, glowing red eyes (eye whites in the monster atlas turn red)
function possessedMat(m) {
  const c = m.clone(); c.userData.poss = { value: 1 };
  c.onBeforeCompile = (s) => {
    s.uniforms.uPoss = c.userData.poss;
    s.fragmentShader = 'uniform float uPoss;\nfloat vEye=0.;\n' + s.fragmentShader
      .replace('#include <map_fragment>', `#include <map_fragment>
        { vec3 t=diffuseColor.rgb; float l=dot(t,vec3(.299,.587,.114));
          vEye=1.0-step(0.045,distance(t,vec3(0.275,0.287,0.352)));
          vec3 dk=mix(mix(vec3(0.02,0.015,0.03),vec3(0.11,0.07,0.16),smoothstep(0.,0.7,l)),vec3(1.0,0.06,0.04),vEye);
          diffuseColor.rgb=mix(t,dk,uPoss); }`)
      .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n totalEmissiveRadiance+=vec3(2.6,0.12,0.06)*vEye*uPoss;');
  };
  return c;
}
function possess(obj) { const mats = []; obj.traverse((o) => { if (o.isMesh) { const orig = o.material; o.material = possessedMat(orig); o.material.userData.mesh = o; o.material.userData.orig = orig; mats.push(o.material); } }); return mats; }
// the darkness leaves: put the creature's own colours back
function unpossess(mats) { for (const m of mats) if (m.userData.mesh) m.userData.mesh.material = m.userData.orig; }

// ---------------------------------------------------------------- little helpers
const KS = () => st()._ks || 1.6; // metres per KayKit unit
function bbox(o) { o.updateMatrixWorld(true); return new THREE.Box3().setFromObject(o); }
function talkUI() {
  let el = $('stTalk');
  if (!el) {
    el = document.createElement('div'); el.id = 'stTalk'; el.className = 'stTalk'; el.hidden = true;
    el.innerHTML = '<b></b><p></p><button class="btn" id="stTalkNext">▶</button>'; document.body.appendChild(el);
    el.addEventListener('pointerdown', (e) => { e.stopPropagation(); story.talkSkip = true; });
  }
  return el;
}
function trackUI() {
  let el = $('stTrack');
  if (!el) { el = document.createElement('div'); el.id = 'stTrack'; el.className = 'stTrack'; el.hidden = true; document.body.appendChild(el); el.addEventListener('pointerdown', (e) => { e.stopPropagation(); story.openBoard(); }); }
  return el;
}

// how hard this chapter is: 0 in chapter 1 ... 1 in chapter 7 (monsters get a bit stronger every chapter)
const DIFF = () => clamp(((story.chapter || 1) - 1) / 6, 0, 1);
// a runner hit by a monster: a little hurt animation, stars and a shake (never real damage)
function ouch(r, dir, force) {
  r.knock(V(dir.x * force, 4 + force * 0.25, dir.z * force), false); r.stun?.(0.22 + DIFF() * 0.25);
  r.play?.('HitReact', 0.05, 1.3); fx.burst(V(r.pos.x, r.pos.y + 1.6, r.pos.z), 0xffe066, 10, 4); fx.burst(V(r.pos.x, r.pos.y + 1, r.pos.z), 0xff4466, 6, 3);
  sfx.hit?.(); if (r.isPlayer) G.shake = Math.max(G.shake, 0.3);
}
// solid things that are not physics bodies (monsters, bosses, people): push runners out of them
function pushOut(x, y, z, R, h = 1.4) {
  for (const r of G.runners) {
    if (r.out) continue; const dx = r.pos.x - x, dz = r.pos.z - z, d = Math.hypot(dx, dz), lim = R + 0.42;
    if (d >= lim || Math.abs(r.pos.y + 0.8 - (y + h * 0.5)) > h * 0.5 + 0.9 || d < 1e-4) continue;
    const nx = dx / d, nz = dz / d, k = lim - d; r.body.position.x += nx * k; r.body.position.z += nz * k;
    const v = r.body.velocity, vin = v.x * nx + v.z * nz; if (vin < 0) { v.x -= vin * nx; v.z -= vin * nz; }
  }
}
// ---------------------------------------------------------------- monsters taken over by the darkness (they hop)
const BLOBS = ['k/pet-GreenBlob', 'k/pet-PinkBlob', 'k/pet-Mushnub', 'k/pet-Cactoro', 'k/pet-Cat', 'k/pet-Dog', 'k/pet-Chicken', 'k/pet-Birb'];
class DarkBlob {
  constructor(L, kind, x, y, z, opts = {}) {
    this.id = story.nid++; this.kind = kind; this.hp = opts.hp ?? (1 + Math.round(DIFF() * 3)); this.atkCd = rand(0.6, 1.4); this.lungeT = 0; this.home = V(x, y, z); this.y0 = y; this.vy = 0; this.hopT = rand(0.3, 1.2); this.dead = false; this.hitT = 0; this.region = opts.region;
    this.L = L; if (this.region) { const rg = regionMats(L, this.region); rg.total++; rg.left++; }
    this.s = opts.s ?? 0.9; this.o = place(kind, x, y, z, this.s, rand(0, PI * 2), L.root); this.mats = possess(this.o); this.r = opts.r ?? 0.8;
    this.aura = new THREE.Mesh(new THREE.RingGeometry(0.55, 0.85, 24), new THREE.MeshBasicMaterial({ color: 0xff2244, transparent: true, opacity: 0.45, depthWrite: false, side: THREE.DoubleSide }));
    this.aura.rotation.x = -PI / 2; L.root.add(this.aura);
  }
  get pos() { return this.o.position; }
  hurt(n, dir) {
    if (this.dead || this.hitT > 0) return; this.hp -= n; this.hitT = 0.15;
    // knocked back: it flies away from the hit, flashes white and squashes, then waits a moment before hopping again
    const kb = 7 + n * 2.5; this.kv = { x: (dir?.x || 0) * kb, z: (dir?.z || 0) * kb }; this.vy = dir ? 5.5 : 2; this.hopT = Math.max(this.hopT, 0.45); this.lungeT = 0;
    this.flashT = 0.09; for (const m of this.mats) m.emissive?.setHex?.(0xffffff);
    if (dir) this.o.scale.set(this.s * 0.75, this.s * 1.3, this.s * 0.75); else this.o.scale.set(this.s * 1.45, this.s * 0.5, this.s * 1.45);
    const hp = V(this.pos.x, this.pos.y + 0.7, this.pos.z); fx.burst(hp, 0x220011, 8, 4); sfx.bat(); feel.hit(hp, Math.min(1, 0.3 + n * 0.25 + (this.hp <= 0 ? 0.3 : 0)), true);
    if (this.hp <= 0) this.die();
  }
  die() {
    this.dead = true; this.aura.removeFromParent(); this.beam?.removeFromParent(); this.beam = null; story.send('b', { i: this.id });
    // the darkness leaves in a black puff, then the happy spirit floats out
    for (let k = 0; k < 18; k++) puffs.emit({ pos: V(this.pos.x, this.pos.y + 0.5, this.pos.z), vel: V(rand(-3, 3), rand(2, 6), rand(-3, 3)), life: 0.9, size: 0.3, drag: 2, color: pick([0x111111, 0x2a0a18, 0xff2244]) });
    fx.burst(V(this.pos.x, this.pos.y + 0.6, this.pos.z), 0xffd23f, 16, 6); sfx.pop?.(); sfx.coin();
    this.o.removeFromParent();
    story.spawnSpirit(this.kind, this.pos.x, this.pos.y + 0.6, this.pos.z); story.lastKill = this.pos.clone(); story.combo(this.pos); story.evilDown(this.region);
    for (const r of story.locals()) r.gain?.(0.2);
  }
  update(dt) {
    if (this.dead) return false;
    if (!story.near(this.pos, 55)) return true; // far away: it waits, still as a statue
    if (this.frozenT > 0) { this.frozenT -= dt; this.o.traverse((m) => { if (m.isMesh && m.material.userData.poss) m.material.emissive?.setHex?.(this.frozenT > 0 ? 0x2a6cff : 0); }); return true; }
    this.hitT -= dt; this.hopT -= dt;
    if (this.kv) { this.pos.x += this.kv.x * dt; this.pos.z += this.kv.z * dt; const f = Math.exp(-7 * dt); this.kv.x *= f; this.kv.z *= f; if (Math.abs(this.kv.x) + Math.abs(this.kv.z) < 0.25) this.kv = null; }
    if (this.flashT > 0) { this.flashT -= dt; if (this.flashT <= 0) for (const m of this.mats) m.emissive?.setHex?.(0); }
    let best = null, bd = 13;
    for (const r of G.runners) { if (r.out) continue; const d = Math.hypot(r.pos.x - this.pos.x, r.pos.z - this.pos.z); if (d < bd && Math.abs(r.pos.y - this.pos.y) < 4) { bd = d; best = r; } }
    // hop: towards you when you are close, around home otherwise
    if (this.hopT <= 0 && this.pos.y <= this.y0 + 0.01) {
      this.hopT = best ? rand(0.55, 0.95) - DIFF() * 0.3 : rand(1, 2.2); this.vy = best ? 6.5 : 4.5;
      const tx = best ? best.pos.x : this.home.x + rand(-3, 3), tz = best ? best.pos.z : this.home.z + rand(-3, 3);
      const dx = tx - this.pos.x, dz = tz - this.pos.z, d = Math.hypot(dx, dz) || 1; this.dir = { x: dx / d, z: dz / d }; this.o.rotation.y = Math.atan2(dx, dz);
    }
    if (this.pos.y > this.y0 || this.vy > 0) {
      this.vy -= 20 * dt; this.pos.y = Math.max(this.y0, this.pos.y + this.vy * dt);
      if (this.dir) { const sp = (best ? 3.4 + DIFF() * 2.4 : 2) * dt; this.pos.x += this.dir.x * sp; this.pos.z += this.dir.z * sp; }
      if (this.pos.y <= this.y0) { this.vy = 0; this.o.scale.set(this.s * 1.25, this.s * 0.7, this.s * 1.25); }
    }
    // keep near home so they don't wander off the island
    const hx = this.pos.x - this.home.x, hz = this.pos.z - this.home.z, hd = Math.hypot(hx, hz); if (hd > 9) { this.pos.x = this.home.x + hx / hd * 9; this.pos.z = this.home.z + hz / hd * 9; }
    this.o.scale.x = damp(this.o.scale.x, this.s, 10, dt); this.o.scale.y = damp(this.o.scale.y, this.s, 10, dt); this.o.scale.z = damp(this.o.scale.z, this.s, 10, dt);
    this.aura.position.set(this.pos.x, this.y0 + 0.05, this.pos.z); this.aura.material.opacity = 0.3 + Math.sin(G.t * 6) * 0.15;
    // the attack: a quick lunge at you, glowing red
    this.atkCd -= dt;
    if (best && this.atkCd <= 0 && this.lungeT <= 0 && Math.hypot(best.pos.x - this.pos.x, best.pos.z - this.pos.z) < 3.2) { this.lungeT = 0.28; this.atkCd = rand(2.2, 3.2) - DIFF() * 1.2; const dx = best.pos.x - this.pos.x, dz = best.pos.z - this.pos.z, d = Math.hypot(dx, dz) || 1; this.dir = { x: dx / d, z: dz / d }; this.o.rotation.y = Math.atan2(dx, dz); this.vy = Math.max(this.vy, 3.5); for (const m of this.mats) m.emissive?.setHex?.(0x661020); }
    if (this.lungeT > 0 && best && Math.hypot(best.pos.x - this.pos.x, best.pos.z - this.pos.z) < this.r + 0.55) { /* it reached you: the hit below */ }
    else if (this.lungeT > 0) { this.lungeT -= dt; this.pos.x += this.dir.x * 11 * dt; this.pos.z += this.dir.z * 11 * dt; if (this.lungeT <= 0) for (const m of this.mats) m.emissive?.setHex?.(0); }
    // landing on top of it is a stomp; diving into it hits it; its lunge pushes you back
    for (const r of G.runners) {
      if (r.out) continue; const dx = r.pos.x - this.pos.x, dz = r.pos.z - this.pos.z, d = Math.hypot(dx, dz), dy = r.pos.y - this.pos.y;
      if (d < this.r + 0.45 && dy > 0.6 && dy < 1.7 && r.body.velocity.y < -2 && !(r.stunT > 0) && this.lungeT <= 0) { this.hurt(2, null); r.body.velocity.y = 11; sfx.boing?.(); continue; }
      if (d < this.r + 0.5 && Math.abs(dy) < 1.2 && this.hitT <= 0 && r.state !== 'tumble') {
        if (r.state === 'dive') { this.hurt(1, { x: -dx / (d || 1), z: -dz / (d || 1) }); continue; }
        if (this.lungeT > 0 || Math.random() < dt * 2 * DIFF()) { ouch(r, { x: dx / (d || 1), z: dz / (d || 1) }, 6 + DIFF() * 6); this.hitT = 0.7; this.lungeT = 0; for (const m of this.mats) m.emissive?.setHex?.(0); }
      }
    }
    // it is solid: you can't walk through it
    pushOut(this.pos.x, this.pos.y, this.pos.z, this.r * 0.85, 1.3);
    for (const o of story.blobs) { if (o === this || o.dead) continue; const ax = this.pos.x - o.pos.x, az = this.pos.z - o.pos.z, ad = Math.hypot(ax, az); if (ad < 1.5 && ad > 1e-3) { this.pos.x += ax / ad * (1.5 - ad) * 0.5; this.pos.z += az / ad * (1.5 - ad) * 0.5; } }
    return true;
  }
}

// ---------------------------------------------------------------- the story mode itself
export const story = {
  id: 'story', name: S('Story', 'القصة'), short: S('Story', 'القصة'), kind: 'world', icon: 'flag', hidden: true, noAbilities: true,
  desc: S('Bolt and the Lightning Crystal', 'بولت وبلّورة البرق'), weapons: S('Your fists', 'إيدك'),
  chapter: 1, get camDist() { const b = this.boss, p = G.player; return b && !b.dead && p && b.pos.distanceTo(p.pos) < 26 ? 7.5 : 4.4; }, stormSkin: 'skin-zero', stormTime: 15,
  get stormName() { return S('BOLT ZERO!', 'بولت زيرو!'); },
  get zeroOK() { return !!st().zero; },
  locals() { return (G.locals || []).filter((r) => r && !r.out); },
  build() {
    const L = new Level({ killY: -14 }); G.level = L; this.L = L;
    applyTime('storyNight');
    this.nid = 0; this.doneHere = new Set(); this.t = 0; this.blobs = []; this.spirits = []; this.followers = []; this.crystals = []; this.pipes = []; this.switches = []; this.flags = []; this.triggers = [];
    this.talkQ = []; this.talkT = 0; this.talking = null; this.cam = null; this.missionId = null; this.over = false; this.boss = null; this.ui = { last: '' };
    // metres per KayKit unit, measured from the 1x1x1 block
    const b = bbox(M['kk/platform_1x1x1_blue'].scene).getSize(V()); st()._ks = 1.6 / b.x; this.u = 1.6;
    this.dark = 1; // how dark the whole world still is (0..1)
    const ch = CHAPTERS[this.chapter] || CHAPTERS[1]; this.ch = ch; this.skin = null; this.bridgeSkin = null; this.cfg = null; ch.build.call(this, L);
    storyscape(L, CHAPTERS[this.chapter] ? this.chapter : 1); // the world's own look far around it (and rock under every island)
    this.arrow = place('Arrow', 0, -50, 0, 1.05, 0, L.root); { const g = new THREE.Group(); const beam = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.9, 40, 14, 1, true), new THREE.MeshBasicMaterial({ color: 0xffd23f, transparent: true, opacity: 0.18, depthWrite: false, side: THREE.DoubleSide })); beam.position.y = 20;
      const ring = new THREE.Mesh(new THREE.RingGeometry(1.4, 1.75, 6), new THREE.MeshBasicMaterial({ color: 0xffe066, transparent: true, opacity: 0.8, depthWrite: false, side: THREE.DoubleSide })); ring.rotation.x = -PI / 2; ring.position.y = 0.12;
      g.add(beam, ring); g.visible = false; L.root.add(g); this.goalB = g; }
    this.arrow.traverse((o) => { if (o.isMesh) { o.material = o.material.clone(); o.material.emissive = new THREE.Color(0xffd23f); o.material.emissiveIntensity = 0.85; o.material.color = new THREE.Color(0xffe066); o.material.transparent = true; o.material.opacity = 0.95; o.renderOrder = 5; o.castShadow = false; } });
    this.fly = [[0, 30, 40, 0, 0, -20]];
    talkUI(); trackUI().hidden = false; this.refreshTrack();
    G.camShot = null;
    this.batchStatic(); this.gooInit(); this.coinBuild(); this.streamInit();
  },
  gooSet(reg, i) {
    const g = reg.goo[i], m = new THREE.Matrix4().compose(V(g.x, g.y, g.z), new THREE.Quaternion().setFromEuler(new THREE.Euler(-PI / 2, 0, 0)), V(g.r * g.s + 1e-4, g.r * g.s + 1e-4, 1));
    reg.gooIM[0].setMatrixAt(i, m); m.elements[14] += 0; const m2 = m.clone(); m2.elements[13] += 0.01; reg.gooIM[1].setMatrixAt(i, m2);
  },
  gooBuild() {
    const disc = new THREE.CircleGeometry(1, 20), ring = new THREE.RingGeometry(0.92, 1, 24);
    for (const reg of Object.values(this.L.regions || {})) {
      if (!reg.goo.length) continue;
      reg.gooIM = [new THREE.InstancedMesh(disc, new THREE.MeshBasicMaterial({ color: 0x14040c, transparent: true, opacity: 0.85, depthWrite: false }), reg.goo.length), new THREE.InstancedMesh(ring, new THREE.MeshBasicMaterial({ color: 0xff1840, transparent: true, opacity: 0.6, depthWrite: false }), reg.goo.length)];
      reg.goo.forEach((g, i) => this.gooSet(reg, i)); for (const m of reg.gooIM) { m.computeBoundingSphere(); m.renderOrder = 1; this.L.root.add(m); }
    }
  },
  // coins: one drawing for all of them; the real coins stay (hidden) so picking them up works as before
  coinBuild() {
    const L = this.L; if (!L.coins.length) return; const src = M.Coin.scene; src.updateMatrixWorld(true); this.coinIM = [];
    src.traverse((n) => { if (!n.isMesh) return; const im = new THREE.InstancedMesh(n.geometry, n.material, L.coins.length); im.userData.local = n.matrixWorld.clone(); im.castShadow = true; this.coinIM.push(im); L.root.add(im); });
    for (const c of L.coins) { c.obj.visible = false; c.obj.userData.noVis = true; }
    this.coinT = 0; this.coinUpdate(0);
  },
  coinUpdate(dt) {
    if (!this.coinIM) return; this.coinT += dt; const q = new THREE.Quaternion().setFromEuler(new THREE.Euler(0, this.coinT * 2.4, 0)), m = new THREE.Matrix4();
    this.L.coins.forEach((c, i) => { const s = c.taken ? 1e-4 : 0.45; m.compose(V(c.x, c.base + Math.sin(this.coinT * 2 + i) * 0.15, c.z), q, V(s, s, s)); for (const im of this.coinIM) im.setMatrixAt(i, m.clone().multiply(im.userData.local)); });
    for (const im of this.coinIM) { im.instanceMatrix.needsUpdate = true; if (dt === 0) im.computeBoundingSphere(); }
  },
  // everything that never moves is drawn in batches: one draw per model per part of the world, not one per piece
  batchStatic() {
    const L = this.L, cells = new Map(), CELL = 90, rm = [], p = V();
    for (const o of [...L.root.children]) {
      if (!o.userData.static) continue; o.updateMatrixWorld(true);
      let ok = true; o.traverse((m) => { if (m.isSkinnedMesh || (m.isMesh && Array.isArray(m.material))) ok = false; }); if (!ok) continue;
      o.traverse((m) => { if (!m.isMesh) return; p.setFromMatrixPosition(m.matrixWorld); const key = Math.floor(p.x / CELL) + ',' + Math.floor(p.z / CELL) + '|' + m.geometry.uuid + '|' + m.material.uuid; let e = cells.get(key); if (!e) cells.set(key, (e = { g: m.geometry, mat: m.material, list: [] })); e.list.push(m.matrixWorld.clone()); });
      rm.push(o);
    }
    for (const o of rm) o.removeFromParent();
    for (const e of cells.values()) { const im = new THREE.InstancedMesh(e.g, e.mat, e.list.length); e.list.forEach((mx, i) => im.setMatrixAt(i, mx)); im.castShadow = true; im.receiveShadow = true; im.computeBoundingSphere(); L.root.add(im); }
    this.batched = { pieces: rm.length, draws: cells.size };
  },
  // far away = only scenery (no physics, no moving monsters); come close and it becomes real
  streamInit() {
    const L = this.L, keep = new Set([this.arrow, this.goalB, this.mira, this.tribal, this.azmoun]);
    this.vis = []; this.phys = []; const sph = new THREE.Sphere(), bx = new THREE.Box3();
    for (const o of L.root.children) {
      if (keep.has(o) || o.userData.noVis) continue; let c = null, r = 0;
      const ims = []; o.traverse((m) => { if (m.isInstancedMesh) ims.push(m); });
      if (ims.length) { for (const m of ims) { if (!m.boundingSphere) m.computeBoundingSphere(); const b = m.boundingSphere; if (!c) { c = b.center.clone(); r = b.radius; } else r = Math.max(r, c.distanceTo(b.center) + b.radius); } }
      else { bx.setFromObject(o); if (bx.isEmpty()) continue; bx.getBoundingSphere(sph); c = sph.center.clone(); r = sph.radius; }
      this.vis.push({ o, c, r });
    }
    for (const b of L.bodies) { const sh = b.shapes[0], h = sh?.halfExtents; this.phys.push({ b, r: h ? Math.hypot(h.x, h.y, h.z) : (sh?.radius || 4) + 2, on: true }); }
    this.visT = 0; this.stream(true);
  },
  stream(force) {
    const me = this.locals(); if (!me.length || !this.phys) return;
    const near = (x, y, z, r, lim) => me.some((p) => Math.hypot(p.pos.x - x, p.pos.y - y, p.pos.z - z) - r < lim);
    for (const e of this.phys) { const p = e.b.position, on = near(p.x, p.y, p.z, e.r, e.on ? 80 : 65); if (on !== e.on) { e.on = on; if (on) world.addBody(e.b); else world.removeBody(e.b); } }
    this.visT -= 1; if (this.visT > 0 && !force) return; this.visT = 12;
    for (const e of this.vis) e.o.visible = near(e.c.x, e.c.y, e.c.z, e.r, 210);
  },
  near(pos, lim = 60) { return this.locals().some((p) => Math.abs(p.pos.x - pos.x) < lim && Math.abs(p.pos.z - pos.z) < lim); },
  cleanup() { for (const e of this.phys || []) if (!e.on) { world.addBody(e.b); e.on = true; } this.phys = null; this.vis = null; G.camShot = null; const a = $('stTalk'); if (a) a.hidden = true; const b = $('stTrack'); if (b) b.hidden = true; const c = $('stDone'); if (c) c.remove(); },
  spawn(i) { const s = this.ch.spawn.call(this); return { x: s.x + (i % 2 ? 1.6 : -1.6) * (i ? 1 : 0), y: s.y + 0.5, z: s.z + Math.floor(i / 2) * 1.6, facing: s.facing ?? PI }; },
  hudInfo() { const sp = Object.values(st().spirits).reduce((a, b) => a + b, 0); return { value: '🔷 ' + st().pieces + '/7', label: '✨ ' + sp }; },

  // ---------------- building blocks (all solid)
  // a KayKit piece with a box collider that matches what you see
  kk(name, x, y, z, ry = 0, opts = {}) {
    const L = this.L, full = 'kk/' + name; if (!M[full]) { console.warn('missing', full); return null; }
    const o = place(full, x, y, z, KS() * (opts.s || 1), ry, L.root); o.userData.static = !opts.dyn;
    if (opts.region) darken(regionMats(L, opts.region), o);
    if (opts.solid !== false) {
      const bb = bbox(o), sz = bb.getSize(V()), c = bb.getCenter(V());
      if (sz.y > 0.05) o.userData.body = L.box(c.x, c.y, c.z, Math.max(0.1, sz.x / 2), sz.y / 2, Math.max(0.1, sz.z / 2));
    }
    return o;
  },
  // an island of floor tiles (instanced, one collider); its top is at height y
  island(x0, z0, nx, nz, y, opts = {}) {
    const L = this.L, T = 6 * this.u, list = [[], []];
    for (let i = 0; i < nx; i++) for (let j = 0; j < nz; j++) list[(i + j) % 2].push({ x: x0 + (i + 0.5) * T, y: y - this.u, z: z0 + (j + 0.5) * T, s: KS() });
    const cols = opts.colors || ['blue', 'yellow'], reg = opts.region ? regionMats(L, opts.region) : null, skin = opts.skin !== undefined ? opts.skin : this.skin;
    if (skin) { // the world's own ground (grass, snow, stones, sand, planks, metal)
      const m = floorSlab(skin, x0, z0, nx * T, nz * T, y, this.u, T); L.root.add(m);
      if (reg) { m.material = m.material.map((x) => darkMat(reg, x)); (reg.objs ||= []).push(m); }
    } else cols.forEach((c, k) => { if (!list[k].length) return; const { group, meshes } = instanced('kk/platform_6x6x1_' + c, list[k], L.root); if (reg) { for (const m of meshes) m.material = darkMat(reg, m.material); (reg.objs ||= []).push(group); } });
    L.box(x0 + nx * T / 2, y - this.u / 2, z0 + nz * T / 2, nx * T / 2, this.u / 2, nz * T / 2);
    if (reg) for (let k = 0; k < Math.ceil(nx * nz / 3); k++) this.goo(reg, x0 + rand(0.1, 0.9) * nx * T, y + 0.04, z0 + rand(0.1, 0.9) * nz * T, rand(1.6, 3.4));
    return { x0, z0, x1: x0 + nx * T, z1: z0 + nz * T, y };
  },
  // a straight bridge of wooden planks between two points at height y
  bridge(xa, za, xb, zb, y, opts = {}) {
    const L = this.L, len = Math.hypot(xb - xa, zb - za), a = Math.atan2(xb - xa, zb - za), step = 6 * this.u * 0.98, n = Math.max(1, Math.round(len / step));
    const list = []; for (let i = 0; i < n; i++) { const k = (i + 0.5) / n; list.push({ x: xa + (xb - xa) * k, y: y - this.u * 0.5, z: za + (zb - za) * k, ry: a + PI / 2, s: KS() }); } // the plank's long side runs along the bridge // the planks are half a unit thick: their top is exactly where you walk
    const reg = opts.region ? regionMats(L, opts.region) : null, bs = !opts.model && this.bridgeSkin;
    if (bs) { const m = floorBridge(bs, xa, za, xb, zb, y, (opts.w || 2) * this.u * 1.1, this.u * 0.5, 6 * this.u); L.root.add(m); if (reg) { m.material = m.material.map((x) => darkMat(reg, x)); (reg.objs ||= []).push(m); } }
    else { const { group, meshes } = instanced(opts.model || 'kk/floor_wood_2x6', list, L.root); if (reg) { for (const m of meshes) m.material = darkMat(reg, m.material); (reg.objs ||= []).push(group); } }
    const w = (opts.w || 2) * this.u / 2, b = L.box((xa + xb) / 2, y - this.u * 0.15, (za + zb) / 2, w, this.u * 0.15, len / 2, { ry: a });
    return b;
  },
  goo(reg, x, y, z, r) {
    reg.goo.push({ x, y, z, r, s: 1, ph: rand(0, 6) });
  },
  // a dark crystal: break it (punch, push, dive, energy ball) to push the darkness back
  crystal(x, y, z, region, hp = 3) {
    const L = this.L, o = place('kk/diamond_red', x, y + 1.2, z, KS() * 2.4, 0, L.root);
    o.traverse((m) => { if (m.isMesh) { m.material = m.material.clone(); m.material.color.set(0x1a0612); m.material.emissive = new THREE.Color(0xff1030); m.material.emissiveIntensity = 0.55; } });
    const beam = new THREE.Mesh(new THREE.CylinderGeometry(0.35, 0.6, 26, 10, 1, true), new THREE.MeshBasicMaterial({ color: 0xff2040, transparent: true, opacity: 0.2, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide })); beam.position.set(x, y + 13, z); L.root.add(beam);
    const c = { id: this.nid++, o, beam, x, y, z, hp, max: hp, region, dead: false }; this.crystals.push(c); if (region) { const rg = regionMats(this.L, region); rg.total += 2; rg.left += 2; } return c;
  },
  hitCrystal(c, n = 1) {
    if (c.dead) return; this.send('c', { i: c.id, n }); c.hp -= n; c.o.scale.multiplyScalar(0.92); fx.burst(V(c.x, c.y + 1.3, c.z), 0xff2a4a, 10, 5); sfx.bat(); G.shake = 0.25;
    if (c.hp > 0) return;
    c.dead = true; c.o.removeFromParent(); c.beam?.removeFromParent(); sfx.win(); fx.confetti(V(c.x, c.y + 1.5, c.z), 60);
    for (let k = 0; k < 26; k++) puffs.emit({ pos: V(c.x, c.y + 1.2, c.z), vel: V(rand(-5, 5), rand(3, 8), rand(-5, 5)), life: 1, size: 0.35, drag: 2, color: pick([0x111111, 0x2a0a18, 0xff2244]) });
    // nearby goo dries up
    const reg = this.L.regions?.[c.region]; if (reg) for (const g of reg.goo) if (Math.hypot(g.x - c.x, g.z - c.z) < 14) g.gone = true;
    this.lastKill = V(c.x, c.y, c.z); this.evilDown(c.region, 2); this.onCrystal?.(c);
  },
  // an arch you can run through, but its two posts are solid
  arch(name, x, y, z, ry = 0, region) {
    const o = this.kk(name, x, y, z, ry, { solid: false, region }); const sz = bbox(o).getSize(V());
    const w = Math.max(sz.x, sz.z) / 2 - 0.3, cx = Math.cos(ry), cz = -Math.sin(ry);
    for (const k of [-1, 1]) this.L.box(x + cx * w * k, y + sz.y / 2, z + cz * w * k, 0.28, sz.y / 2, 0.28, { ry });
    return o;
  },
  hoopSolid(o, ry) {
    const bb = bbox(o), sz = bb.getSize(V()), c = bb.getCenter(V()), R = sz.y / 2, rx = Math.cos(ry), rz = -Math.sin(ry), L = this.L;
    L.box(c.x, c.y + R - 0.18, c.z, R * 0.75, 0.18, 0.18, { ry }); L.box(c.x, c.y - R + 0.18, c.z, R * 0.75, 0.18, 0.18, { ry });
    for (const k of [-1, 1]) L.box(c.x + rx * (R - 0.18) * k, c.y, c.z + rz * (R - 0.18) * k, 0.18, R * 0.75, 0.18, { ry });
  },
  // warp pipes: stand on top of one and you pop out of its partner
  pipe(x, y, z, color, id, to, region) {
    const o = this.kk('pipe_end_' + color, x, y, z, 0, { region }); const bb = bbox(o);
    const p = { o, x, y: bb.max.y, z, id, to, color, cd: 0 }; this.pipes.push(p); return p;
  },
  // a floor switch you stand on
  switchAt(x, y, z, id, region) { const o = this.kk('button_base_red', x, y, z, 0, { solid: false, region, dyn: true }); { const bb = bbox(o), c = bb.getCenter(V()), sz = bb.getSize(V()); this.L.box(c.x, bb.min.y + 0.1, c.z, sz.x / 2, 0.1, sz.z / 2); } const s = { o, x, y, z, id, on: false }; this.switches.push(s); return s; },
  flag(x, y, z, color = 'blue') { const o = this.kk('flag_A_' + color, x, y, z, 0, { solid: false }); { const h = bbox(o).getSize(V()).y; this.L.box(x, y + h / 2, z, 0.12, h / 2, 0.12); } const f = { o, x, y, z, on: false }; this.flags.push(f); return f; },
  // the bright spirit that comes out of a freed monster
  spawnSpirit(kind, x, y, z) {
    const o = place(kind, x, y, z, 0.3, 0, this.L.root);
    const halo = new THREE.Mesh(new THREE.TorusGeometry(0.5, 0.05, 6, 24), new THREE.MeshBasicMaterial({ color: 0xfff3b0, transparent: true, opacity: 0.8 })); halo.rotation.x = PI / 2; halo.position.y = 0.9; o.add(halo);
    o.traverse((m) => { if (m.isMesh && m !== halo) { m.material = m.material.clone(); m.material.emissive = new THREE.Color(0xfff0c0); m.material.emissiveIntensity = 0.12; } });
    this.spirits.push({ id: this.nid++, o, kind, y0: y, t: 0, taken: false });
  },
  // the region of the closest dark thing near you, and how many are left in it
  darkHere() {
    const p = G.player?.pos; if (!p) return 0; let best = null, bd = 45;
    for (const b of this.blobs) if (!b.dead && b.region) { const d = Math.hypot(b.pos.x - p.x, b.pos.z - p.z); if (d < bd) { bd = d; best = b.region; } }
    for (const c of this.crystals) if (!c.dead && c.region) { const d = Math.hypot(c.x - p.x, c.z - p.z); if (d < bd) { bd = d; best = c.region; } }
    if (!best) return 0; return this.blobs.filter((b) => !b.dead && b.region === best).length + this.crystals.filter((c) => !c.dead && c.region === best).length;
  },
  lastBeams() {
    for (const reg of Object.values(this.L.regions || {})) {
      if (!reg.total || !reg.left || reg.left >= reg.total || reg.left > Math.max(2, Math.round(reg.total * 0.35))) continue; const alive = this.blobs.filter((b) => !b.dead && b.region === reg.id); if (this.crystals.some((c) => !c.dead && c.region === reg.id)) continue;
      for (const b of alive) if (!b.beam) { b.beam = new THREE.Mesh(new THREE.CylinderGeometry(0.25, 0.45, 22, 8, 1, true), new THREE.MeshBasicMaterial({ color: 0xc040ff, transparent: true, opacity: 0.25, depthWrite: false, side: THREE.DoubleSide })); this.L.root.add(b.beam); }
    }
    for (const b of this.blobs) if (b.beam) { if (b.dead) { b.beam.removeFromParent(); b.beam = null; } else b.beam.position.set(b.pos.x, b.pos.y + 11.5, b.pos.z); }
  },
  // the closest one to you (the arrow points at it)
  closest(list, ok) { const p = G.player?.pos; let best = null, bd = 1e9; for (const x of list) { if (!ok(x)) continue; const q = x.pos || x, d = p ? Math.hypot(q.x - p.x, q.z - p.z) : 0; if (d < bd) { bd = d; best = x; } } return best || undefined; },
  combo(p) {
    if (this.fromNet) return; this.comboN = (this.comboT > 0 ? this.comboN : 0) + 1; this.comboT = 4;
    if (this.comboN >= 2) { const bonus = this.comboN * 5; save.coins += bonus; persist(); toast(S('Combo x', 'كومبو x') + this.comboN + '!  +' + bonus + ' 🪙', 1.3); fx.burst(V(p.x, p.y + 2, p.z), pick([0xff7ac0, 0xffd23f, 0x7ae8ff]), 16 + this.comboN * 4, 6); if (this.comboN >= 4) G.banner?.(S('MAGIC COMBO!', 'كومبو سحري!'), true); }
  },
  // ---------------- online: the same world for everyone in the room
  send(k, d) { if (this.netSend && !this.fromNet) this.netSend(k, d); },
  applyNet(d) {
    if (!d || !this.L) return; this.fromNet = true;
    try {
      const k = d.k;
      if (k === 'b') { const b = this.blobs.find((x) => x.id === d.i); if (b && !b.dead) b.die(); }
      else if (k === 'c') { const c = this.crystals.find((x) => x.id === d.i); if (c && !c.dead) this.hitCrystal(c, d.n | 0 || 1); }
      else if (k === 'm') { const id = String(d.id); if (id === 'boss' && !this.isDoneHere('boss')) { if (this.piece) this.piece.visible = false; st().pieces = Math.max(st().pieces, this.chapter); persist(); this.complete('boss'); this.later(1.5, () => this.chapterDone()); }
        else { if (this.boss && this.boss.opts?.region === id && !this.boss.dead) { this.boss.o.removeFromParent(); this.boss = null; } this.complete(id); } }
      else if (k === 'h') { const b = this.boss; if (b && !b.dead) { b.hp -= d.n | 0 || 1; fx.burst(V(b.pos.x, b.pos.y + 2, b.pos.z), 0x220011, 10, 5); if (b.hp <= 0) b.defeat(); } }
      else if (k === 'l') { const sp = this.spirits.find((x) => x.id === d.i); if (sp && !sp.taken) { sp.taken = true; sp.o.visible = false; this.onSpirit?.(sp); } }
      else if (k === 's') { const sw = this.switches.find((x) => x.id === d.i); if (sw && !sw.on) { sw.on = true; sw.o.position.y -= 0.15; sfx.win(); this.onSwitch?.(sw); } }
      else if (k === 'sc' && this.chapter === 2) tribalScene.call(this);
    } finally { this.fromNet = false; }
  },
  isDoneHere(id) { return !!this.doneHere?.has(id); },
  // ---------------- talking
  say(lines) { for (const l of lines) this.talkQ.push(l); },
  talkUpdate(dt) {
    const el = talkUI();
    if (!$('ov').hidden) { el.hidden = true; return; } if (this.talking) el.hidden = false;
    if (!this.talking && this.talkQ.length) { this.talking = this.talkQ.shift(); this.talkT = Math.max(2.6, this.talking[1].length * 0.065); el.querySelector('b').textContent = this.talking[0]; el.querySelector('p').textContent = this.talking[1]; el.hidden = false; el.classList.remove('in'); void el.offsetWidth; el.classList.add('in'); sfx.click(); this.talkSkip = false; }
    if (!this.talking) { el.hidden = true; return; }
    this.talkT -= dt; if (this.talkSkip) { this.talkSkip = false; this.talkT = 0; }
    if (this.talkT <= 0) { const f = this.talking[2]; this.talking = null; if (!this.talkQ.length) el.hidden = true; f?.(); }
  },
  // ---------------- missions
  mission(id) { return this.ch.missions.find((m) => m.id === id); },
  isDone(id) { return this.online ? !!this.doneHere?.has(id) : !!st().done[this.chapter + ':' + id]; },
  advice(id) {
    if (this.chapter !== 1 || !this.mira) { const nm = this.ch.missions.find((x) => x.main && !this.isDone(x.id)); if (nm) this.say([[MIRA() + ' 📻', S('Well done! Next you could try: ', 'برافو! الجاية ممكن تجرّب: ') + nm.name]]); return; }
    const nextMain = this.ch.missions.find((x) => x.main && !this.isDone(x.id));
    const say = { dark: S('The field can breathe again! Look how the colours come back.', 'الحقل رجع يتنفس! شوف الألوان بترجع إزاي.'), pipes: S('Pipe Valley is awake! You are a real pipe rider.', 'وادي الأنابيب صحي! إنت سوّاق أنابيب حقيقي.'), tower: S('You reached the top! I could see you from here.', 'وصلت للقمة! كنت شايفاك من هنا.'), sky: S('The sky island is free! The clouds are smiling.', 'الجزيرة الطايرة اتحررت! السحاب بيضحك.'), maze: S('You found all the lost spirits. They are so happy!', 'لقيت كل الأرواح التايهة. فرحانين قوي!'), hoops: S('What a flight!', 'إيه الطيران ده!'), park: S('You crossed the spinners! Brave Bolt.', 'عدّيت الدوّارات! بولت الشجاع.'), spirits: S('Your spirit friends love you.', 'أصحابك الأرواح بيحبوك.') }[id];
    const tip = nextMain ? S('Next you could try: ', 'الجاية ممكن تجرّب: ') + nextMain.name : S('All main missions are done! The arena gate in the north-east is open.', 'كل المهمات الأساسية خلصت! بوابة الساحة في الشمال الشرقي اتفتحت.');
    this.say([[MIRA(), (say ? say + ' ' : '') + tip]]);
  },
  complete(id) {
    const key = this.chapter + ':' + id; if (st().done[key] && !this.online) return; if (this.doneHere?.has(id)) return; (this.doneHere ||= new Set()).add(id); st().done[key] = 1; persist(); this.send('m', { id });
    const m = this.mission(id); if (!m) return;
    sfx.win(); G.banner?.(S('Mission complete!', 'المهمة خلصت!'), true); fx.confetti(V(G.player.pos.x, G.player.pos.y + 2, G.player.pos.z), 120);
    if (m.reward) { save.coins += m.reward; persist(); setTimeout(() => toast('+' + m.reward + ' 🪙', 2), 900); }
    let wait = false; if (m.region) { const rg = this.L.regions?.[m.region]; if (rg && !rg.left) this.cleanse(m.region); else if (rg) { wait = true; (this.waitAdv ||= {})[m.region] = id; } }
    if (this.missionId === id) this.missionId = null;
    m.onDone?.call(this);
    if (wait) { const n = this.L.regions[m.region].left, k = this.blobs.filter((b) => !b.dead && b.region === m.region).length; this.say([[this.chapter === 1 && this.mira ? MIRA() : MIRA() + ' 📻', S('Almost! {n} monsters are still dark here. Free them all and the colours come back!', 'قرّبت! لسه فيه {n} وحوش مظلمة هنا. حرّرهم كلهم والألوان هترجع!').replace('{n}', Math.max(1, k || n))]]); }
    else this.advice(id);
    this.refreshTrack();
    // the boss gate opens when every main mission is done
    if (this.ch.missions.filter((x) => x.main).every((x) => this.isDone(x.id))) this.ch.openBoss?.call(this);
  },
  evilDown(region, n = 1) {
    const reg = region && this.L.regions?.[region]; if (!reg || !reg.total) return; reg.left = Math.max(0, reg.left - n);
    if (reg.left && reg.left <= 3 && !this.fromNet) toast(S('Monsters left here: ', 'الوحوش الباقية هنا: ') + reg.left, 1.4);
    if (!reg.left) { this.cleanse(region, this.lastKill); if (this.waitAdv?.[region] && !this.fromNet) { const id = this.waitAdv[region]; delete this.waitAdv[region]; this.later(4.4, () => this.advice(id)); } const m = this.ch.missions.find((x) => x.region === region && x.clearAll); if (m) this.complete(m.id); }
    // the goo near freed things dries up too
  },
  darkSum() { const regs = Object.values(this.L.regions); this.darkWant = regs.reduce((a, r) => a + (r.R ? Math.min(1, r.gU.r.value / r.R) : r.want), 0) / regs.length; },
  // the liquid darkness pulls back, shrinking into a drop where the last monster was, then pops
  cleanse(region, at) {
    const reg = this.L.regions?.[region]; if (!reg || reg.want === 0) return; reg.want = 0; for (const g of reg.goo) g.gone = true;
    if (!reg.R) { if (reg.gU) reg.gU.r.value = 0; this.darkSum(); return; }
    const to = at ? new THREE.Vector2(at.x, at.z) : reg.c0.clone(); reg.clean = { t: 0, dur: 4.2, from: reg.c0.clone(), to };
    sfx.win();
  },
  // where each region's darkness sits (a circle that covers everything in it)
  gooInit() {
    for (const reg of Object.values(this.L.regions || {})) {
      if (!reg.gU) continue; const bx = new THREE.Box3(); for (const o of reg.objs || []) { o.updateMatrixWorld(true); const ims = []; o.traverse((m) => { if (m.isInstancedMesh) ims.push(m); }); if (ims.length) for (const m of ims) { if (!m.boundingSphere) m.computeBoundingSphere(); const b = m.boundingSphere; bx.expandByPoint(V(b.center.x - b.radius, 0, b.center.z - b.radius)); bx.expandByPoint(V(b.center.x + b.radius, 0, b.center.z + b.radius)); } else bx.expandByObject(o); }
      for (const g of reg.goo) bx.expandByPoint(V(g.x, 0, g.z));
      if (bx.isEmpty()) continue; const c = bx.getCenter(V()), sz = bx.getSize(V());
      reg.c0 = new THREE.Vector2(c.x, c.z); reg.R = Math.hypot(sz.x, sz.z) / 2 + 4; reg.gU.c.value.copy(reg.c0); reg.gU.r.value = reg.want === 0 ? 0 : reg.R;
    }
  },
  openBoard() {
    if (!this.ch) return; sfx.click();
    const rows = this.ch.missions.filter((m) => !m.hidden || this.isDone(m.id) || m.show?.call(this)).map((m) => {
      const done = this.isDone(m.id), tr = this.missionId === m.id;
      return `<div class="stMis ${done ? 'done' : ''} ${m.main ? 'main' : ''}"><div><b>${m.main ? '⭐ ' : ''}${m.name}</b><span>${m.desc}</span><em>${done ? S('Done', 'خلصت') : m.prog ? m.prog.call(this) : ''}</em></div>${done ? '✅' : `<button class="btn ${tr ? 'on' : ''}" data-m="${m.id}">${tr ? S('Following', 'متتبّعة') : S('Follow', 'تتبّع')}</button>`}</div>`;
    }).join('');
    $('ovTitle').textContent = S('Missions: pick what you like', 'المهمات: اختار اللي على مزاجك');
    $('ovBody').innerHTML = `<p class="stHint">${S('⭐ main missions open the boss gate. The others are for fun and rewards.', '⭐ المهمات الأساسية بتفتح بوابة الزعيم. الباقي للمتعة والجوايز.')}</p>${rows}`;
    $('ovBody').querySelectorAll('[data-m]').forEach((b) => b.addEventListener('click', () => { this.missionId = b.dataset.m; sfx.click(); $('ov').hidden = true; this.refreshTrack(); toast(S('Follow the yellow arrow', 'اتبع السهم الأصفر'), 2); }));
    $('ov').hidden = false;
  },
  refreshTrack() {
    const el = trackUI(); if (!this.ch || this.under) return;
    let m = this.missionId && this.mission(this.missionId);
    const left = this.ch.missions.filter((x) => x.main && !this.isDone(x.id)).length;
    const far = this.goalD != null && this.goalD > 4 ? ' · ' + Math.round(this.goalD) + S(' m', ' م') : '';
    if (this.chapter === 1 && this.tut < 99) { const tip = LESSON_TIPS[Math.min(this.tut, 10)]; const html = `<b>👉 ${tip}</b><span>${S('Lesson', 'الدرس')} ${Math.min(this.tut, 10) + 1} / 11 · ${S('follow the yellow arrow', 'امشي ورا السهم الأصفر')}${far}</span>`; if (html !== this.ui.last) { this.ui.last = html; el.innerHTML = html + '<i>📜</i>'; } return; }
    const auto = !m && this.chapter === 7 && (this.ch.missions.find((x) => x.main && !this.isDone(x.id)) || this.mission('boss'));
    const dk = this.darkHere(); const dark = dk ? ' · 🖤 ' + S('dark things here: ', 'حاجات مظلمة هنا: ') + dk : '';
    if (!m && !auto) { const html = `<b>${this.ch.title}</b><span>${left ? S('Free play! Do what you like · 📜 {n} main missions', 'لعب حر! اعمل اللي يعجبك · 📜 {n} مهمات أساسية').replace('{n}', left) : S('The boss gate is open!', 'بوابة الزعيم مفتوحة!')}${dark}</span>`; if (html !== this.ui.last) { this.ui.last = html; el.innerHTML = html + '<i>📜</i>'; } return; }
    if (auto) { const html = `<b>👉 ${auto.name}</b><span>${auto.prog ? auto.prog.call(this) : auto.desc}${far} · ${S('📜 tap to pick another', '📜 اضغط تختار غيرها')}</span>`; if (html !== this.ui.last) { this.ui.last = html; el.innerHTML = html + '<i>📜</i>'; } return; }
    const html = m ? `<b>👉 ${m.name}</b><span>${m.prog ? m.prog.call(this) : m.desc}${far}${dark}</span>` : `<b>${this.ch.title}</b><span>${left ? S('{n} main missions left · tap to choose', 'فاضل {n} مهمات أساسية · اضغط تختار').replace('{n}', left) : S('The boss gate is open!', 'بوابة الزعيم اتفتحت!')}</span>`;
    if (html !== this.ui.last) { this.ui.last = html; el.innerHTML = html + '<i>📜</i>'; }
  },
  // ---------------- input from the runners
  onFire(r) {
    if (r.busy) return;
    if (r.storm > 0 && this.zeroOK) return this.energyBall(r);
    if (!r.slam && r.state !== 'tumble' && r.body.velocity.y < 7 && r.pos.y > (r.lastGroundY ?? 99) + 0.9) { // in the air: SLAM down
      r.slam = true; const v = r.body.velocity; v.y = -24; v.x *= 0.3; v.z *= 0.3; r.play('JumpChop', 0.05, 1.7); sfx.swing(); this.moveTip(); return;
    }
    r.hitN = this.t - (r.hitT ?? -9) < 0.8 ? (r.hitN || 0) + 1 : 1; r.hitT = this.t;
    if (r.hitN >= 3) { r.hitN = 0; r.swingT = 0.32; r.play('Spin', 0.05, 1.6); sfx.swing(); this.spinHit(r, 2.9, 2, false); this.moveTip(); }
    else if (r.hitN === 2) { r.swingT = 0.32; r.play('Kick', 0.05, 1.7); sfx.swing(); this.meleeHit(r, 2.7, 1); }
    else { r.swing(); this.meleeHit(r, 2.0, 1); }
  },
  // a hit all around you (the spin attack and the slam's shockwave)
  spinHit(r, R, n, slam) {
    const p = r.pos; if (this.hasGift('sword')) { R += 0.6; n += 1; }
    for (const b of this.blobs) { if (b.dead) continue; const dx = b.pos.x - p.x, dz = b.pos.z - p.z, d = Math.hypot(dx, dz); if (d < R && Math.abs(b.pos.y - p.y) < 2.4) { b.hurt(n * (r.storm > 0 ? 2 : 1), { x: dx / (d || 1), z: dz / (d || 1) }); if (this.hasGift('ice') && !b.dead) b.frozenT = 5; } }
    for (const c of this.crystals) if (!c.dead && Math.hypot(c.x - p.x, c.z - p.z) < R + 0.8 && Math.abs(c.y - p.y) < 2.6) this.hitCrystal(c, slam ? 2 : 1);
    if (this.boss && !this.boss.dead && Math.hypot(this.boss.pos.x - p.x, this.boss.pos.z - p.z) < R + 1.6) this.boss.hurt(1, { x: 0, z: 0 });
    for (let k = 0; k < 18; k++) { const a = (k / 18) * PI * 2; puffs.emit({ pos: V(p.x + Math.cos(a) * 0.6, p.y + (slam ? 0.2 : 0.9), p.z + Math.sin(a) * 0.6), vel: V(Math.cos(a) * R * 2.4, slam ? 1.5 : 0.4, Math.sin(a) * R * 2.4), life: 0.4, size: 0.3, drag: 3, color: slam ? 0xffd23f : 0x9fe8ff }); }
    if (slam) { G.shake = 0.45; feel.buzz(30); sfx.boom?.(); fx.burst(V(p.x, p.y + 0.3, p.z), 0xffd23f, 16, 6); }
  },
  moveTip() { if (this.tipShown) return; this.tipShown = true; },
  moveHelp() { if (st().movesTip >= 2) return; st().movesTip = (st().movesTip || 0) + 1; persist(); toast(S('New moves! Hit 3 times fast = SPIN ATTACK · Jump, then hit = GROUND SLAM', 'حركات جديدة! اضرب 3 مرات بسرعة = ضربة لفّة · اقفز وبعدين اضرب = ضربة أرضية'), 5); },
  onPush(r) { this.meleeHit(r, 2.2, 1); },
  meleeHit(r, reach, n) {
    const f = { x: Math.sin(r.facing), z: Math.cos(r.facing) };
    const front = (p, rr) => { const dx = p.x - r.pos.x, dz = p.z - r.pos.z, d = Math.hypot(dx, dz); return d < rr && (dx * f.x + dz * f.z) / (d || 1) > 0.2 && Math.abs(p.y - r.pos.y) < 2.2; };
    if (this.hasGift('sword')) { reach += 1; n += 1; }
    for (const b of this.blobs) if (!b.dead && front(b.pos, reach)) { b.hurt(n * (r.storm > 0 ? 2 : 1), f); if (this.hasGift('ice') && !b.dead) b.frozenT = 5; }
    for (const c of this.crystals) if (!c.dead && front(V(c.x, c.y, c.z), reach + 1)) this.hitCrystal(c, r.storm > 0 ? 2 : 1);
    if (this.boss && !this.boss.dead && front(this.boss.pos, reach + 1.6)) this.boss.hurt(n, f);
  },
  // Bolt Zero shoots balls of purple lightning
  energyBall(r) {
    r.play('Punch', 0.05, 2.2); sfx.swing();
    const f = V(Math.sin(r.facing), 0, Math.cos(r.facing)), m = new THREE.Mesh(new THREE.SphereGeometry(0.32, 12, 10), new THREE.MeshBasicMaterial({ color: 0xc58cff }));
    m.position.set(r.pos.x + f.x * 0.8, r.pos.y + 1.0, r.pos.z + f.z * 0.8); this.L.root.add(m);
    (this.balls ||= []).push({ m, v: f.multiplyScalar(24), life: 1.1 });
  },
  ballsUpdate(dt) {
    for (const b of this.balls || []) {
      b.life -= dt; b.m.position.addScaledVector(b.v, dt); if (Math.random() < 0.6) puffs.emit({ pos: b.m.position.clone(), vel: V(rand(-1, 1), rand(-1, 1), rand(-1, 1)), life: 0.25, size: 0.12, color: pick([0xc58cff, 0xffffff, 0x8f5bff]) });
      const p = b.m.position;
      for (const o of this.blobs) if (!o.dead && p.distanceTo(V(o.pos.x, o.pos.y + 0.5, o.pos.z)) < 1.1) { o.hurt(2, { x: b.v.x / 24, z: b.v.z / 24 }); b.life = 0; }
      for (const c of this.crystals) if (!c.dead && Math.hypot(p.x - c.x, p.z - c.z) < 1.4 && Math.abs(p.y - c.y - 1.2) < 1.6) { this.hitCrystal(c, 2); b.life = 0; }
      if (this.boss && !this.boss.dead && p.distanceTo(V(this.boss.pos.x, this.boss.pos.y + 1.5, this.boss.pos.z)) < 2.2) { this.boss.hurt(1, { x: b.v.x / 24, z: b.v.z / 24 }); b.life = 0; }
      if (b.life <= 0) { b.m.removeFromParent(); fx.burst(p.clone(), 0xc58cff, 8, 4); }
    }
    if (this.balls) this.balls = this.balls.filter((b) => b.life > 0);
  },
  onFall(r) {
    const c = this.cp || this.ch.spawn.call(this);
    r.reset(c.x + rand(-1, 1), c.y + 1.2, c.z + rand(-1, 1), c.facing ?? PI); r.body.velocity.set(0, 0, 0); this.stream(true);
    fx.burst(V(c.x, c.y + 1, c.z), 0x9fd8ff, 14, 5); sfx.boing?.();
  },
  target(r) { return { x: r.pos.x, z: r.pos.z, stop: true }; },

  // timers that run on game time (they wait while the game is paused)
  later(sec, fn) { (this.timers ||= []).push({ t: sec, fn }); },
  update(dt) {
    this.t += dt; this.stream(); this.coinUpdate(dt);
    if (this.timers?.length) { for (const tm of this.timers) tm.t -= dt; const due = this.timers.filter((tm) => tm.t <= 0); this.timers = this.timers.filter((tm) => tm.t > 0); for (const tm of due) tm.fn.call(this); }
    this.talkUpdate(dt); this.ballsUpdate(dt);
    { const me = G.player, v = me?.body.velocity; if (me && !me.out && v && Math.hypot(v.x, v.z) > 5.5 && Math.random() < dt * 22) puffs.emit({ pos: V(me.pos.x + rand(-0.3, 0.3), me.pos.y + rand(0.1, 0.6), me.pos.z + rand(-0.3, 0.3)), vel: V(rand(-0.4, 0.4), rand(0.6, 1.6), rand(-0.4, 0.4)), life: 0.9, size: 0.16, color: pick([0xff7ac0, 0xffd23f, 0x7ae8ff, 0xa78bfa, 0x8dffb0]) }); }
    if (this.comboT > 0) { this.comboT -= dt; if (this.comboT <= 0) this.comboN = 0; }
    this.lastBeams();
    for (const r of this.locals()) if (r.grounded && Math.abs(r.body.velocity.y) < 1) r.lastGroundY = r.pos.y;
    // landing from a ground slam: a shockwave all around
    for (const r of this.locals()) if (r.slam) { if (r.out) r.slam = false; else if (r.grounded) { r.slam = false; this.spinHit(r, 3.6, 2, true); } }
    // darkness fades as regions get cleaned
    const regs = Object.values(this.L.regions || {});
    GOO_T.value += dt;
    for (const reg of regs) { const k = reg.clean; if (!k || !reg.gU) continue; k.t += dt; const f = Math.min(1, k.t / k.dur), e = f * f * (3 - 2 * f);
      reg.gU.r.value = Math.max(0, reg.R * Math.pow(1 - e, 1.35)); reg.gU.c.value.lerpVectors(k.from, k.to, Math.min(1, e * 1.4));
      if (Math.random() < dt * 30 * (1 - f)) { const a = rand(0, PI * 2), rr = reg.gU.r.value; puffs.emit({ pos: V(reg.gU.c.value.x + Math.cos(a) * rr, 0.4, reg.gU.c.value.y + Math.sin(a) * rr), vel: V(0, rand(1, 3), 0), life: 0.8, size: 0.22, color: pick([0x111111, 0xff2244, 0x2a0a18]) }); }
      if (f >= 1) { reg.clean = null; reg.gU.r.value = 0; const p = V(k.to.x, 1, k.to.y);
        for (let q = 0; q < 70; q++) { const a = rand(0, PI * 2), rr = Math.sqrt(Math.random()) * reg.R * 0.8; puffs.emit({ pos: V(reg.c0.x + Math.cos(a) * rr, rand(0.3, 2), reg.c0.y + Math.sin(a) * rr), vel: V(0, rand(1.5, 4), 0), life: rand(1.2, 2.2), size: rand(0.18, 0.32), color: pick([0xff7ac0, 0xffd23f, 0x7ae8ff, 0xa78bfa, 0x8dffb0, 0xffffff]) }); } fx.burst(p, 0x111111, 30, 7); fx.burst(p, 0xffe066, 40, 9); fx.confetti(p, 90); sfx.boom?.(); } }
    this.darkSum();
    for (const reg of regs) { if (!reg.gooIM) continue; let ch = false; reg.gooIM[1].material.opacity = 0.35 + Math.sin(this.t * 3 + reg.goo.length) * 0.25;
      reg.goo.forEach((g, i) => { if (g.gone && g.s > 0) { g.s = Math.max(0, g.s - dt * 0.8); this.gooSet(reg, i); ch = true; } });
      if (ch) for (const m of reg.gooIM) m.instanceMatrix.needsUpdate = true; }
    this.dark = damp(this.dark, this.darkWant ?? 1, 0.8, dt);
    const d = this.dark * (this.ch.darkAmt ?? 0.75);
    scene.fog.color.setRGB(0.11 - d * 0.06, 0.05 - d * 0.03, 0.19 - d * 0.09); hemi.intensity = 1.25 - d * 0.35; sun.intensity = 2.0 - d * 0.6;
    if (Math.random() < dt * 10 * d && G.player) { const p = G.player.pos, a = rand(0, PI * 2), rr = rand(8, 20); puffs.emit({ pos: V(p.x + Math.cos(a) * rr, p.y + rand(0, 7), p.z + Math.sin(a) * rr), vel: V(rand(-0.3, 0.3), rand(0.4, 1), rand(-0.3, 0.3)), life: 2.5, size: 0.1, drag: 0.5, color: pick([0x2a0a18, 0x7a0a22, 0x110011]) }); }

    // sparkles over clean places (the world is magic again)
    if (G.player && Math.random() < dt * 14 * (1 - this.dark)) { const p = G.player.pos, a = rand(0, PI * 2), rr = rand(4, 16); puffs.emit({ pos: V(p.x + Math.cos(a) * rr, p.y + rand(0.5, 5), p.z + Math.sin(a) * rr), vel: V(0, rand(0.3, 0.9), 0), life: 2.2, size: 0.09, drag: 0.4, color: pick([0xffe066, 0x7af0ff, 0xff7ab8, 0xb48cff, 0x7dff9a]) }); }
    this.blobs = this.blobs.filter((b) => b.update(dt));
    for (const c of this.crystals) if (!c.dead && this.near(c, 70)) { pushOut(c.x, c.y, c.z, 1.15, 2.8); c.o.rotation.y += dt * 1.2; c.o.position.y = c.y + 1.2 + Math.sin(this.t * 2 + c.x) * 0.2; if (Math.random() < dt * 6) puffs.emit({ pos: V(c.x + rand(-0.6, 0.6), c.y + 0.6, c.z + rand(-0.6, 0.6)), vel: V(0, rand(1, 2.5), 0), life: 1, size: 0.18, color: pick([0x220011, 0xff2244]) }); }
    // spirits float, and follow the one who freed them
    const me = this.locals();
    for (const s of this.spirits) {
      s.t += dt;
      if (!s.taken) {
        s.o.position.y = s.y0 + 0.8 + Math.sin(s.t * 2.4) * 0.3; s.o.rotation.y += dt * 1.5;
        for (const r of me) if (Math.hypot(r.pos.x - s.o.position.x, r.pos.z - s.o.position.z) < 1.8 && Math.abs(r.pos.y + 1 - s.o.position.y) < 2) {
          s.taken = r; if (s.lost) this.send('l', { i: s.id }); const sp = st().spirits; const k = s.kind.replace('k/pet-', ''); sp[k] = (sp[k] || 0) + 1; persist(); sfx.coin(); fx.burst(s.o.position.clone(), 0xfff3b0, 14, 5);
          toast(S('Spirit freed! It will follow you', 'روح اتحررت! هتمشي وراك'), 1.6); this.followers.push(s); if (this.followers.length > 3) { const old = this.followers.shift(); old.o.removeFromParent(); }
          this.onSpirit?.(s); break;
        }
      } else {
        const i = this.followers.indexOf(s), r = s.taken; if (i < 0) continue;
        const a = r.facing + (i % 2 ? -1 : 1) * (1.2 + i * 0.25), want = V(r.pos.x + Math.sin(a) * 1.6, r.pos.y + 0.6 + Math.sin(s.t * 3 + i) * 0.12, r.pos.z + Math.cos(a) * 1.6);
        s.o.position.lerp(want, 1 - Math.exp(-4 * dt)); s.o.rotation.y = r.facing;
      }
    }
    // warp pipes
    for (const r of me) r.warpCd = (r.warpCd || 0) - dt;
    for (const p of this.pipes) {
      p.cd -= dt; if (p.cd > 0 || !p.to) continue;
      for (const r of me) if ((r.warpCd || 0) <= 0 && Math.hypot(r.pos.x - p.x, r.pos.z - p.z) < 1.3 && r.pos.y > p.y - 0.4 && r.pos.y < p.y + 1.5 && r.body.velocity.y < 2) {
        const q = this.pipes.find((o) => o.id === p.to); if (!q) break;
        p.cd = 0.4; r.warpCd = 2.5; sfx.boing?.(); fx.burst(V(p.x, p.y + 0.5, p.z), 0x2ec45a, 14, 5);
        r.reset(q.x, q.y + 1.2, q.z, r.facing); this.stream(true); r.body.velocity.set(Math.sin(r.facing) * 7, 11, Math.cos(r.facing) * 7); r.grounded = false;
        fx.burst(V(q.x, q.y + 0.8, q.z), 0x2ec45a, 18, 6); this.onPipe?.(p, q, r); break;
      }
    }
    // switches and flags
    for (const s of this.switches) if (!s.on) for (const r of me) if (Math.hypot(r.pos.x - s.x, r.pos.z - s.z) < 1.2 && Math.abs(r.pos.y - s.y) < 1.2) {
      s.on = true; this.send('s', { i: s.id }); s.o.position.y -= 0.15; s.o.traverse((m) => { if (m.isMesh) { m.material = m.material.clone(); m.material.emissive = new THREE.Color(0x2ee66a); m.material.emissiveIntensity = 0.8; } }); sfx.win(); fx.confetti(V(s.x, s.y + 1, s.z), 40); this.onSwitch?.(s); break;
    }
    for (const f of this.flags) if (!f.on) for (const r of me) if (Math.hypot(r.pos.x - f.x, r.pos.z - f.z) < 2.2 && Math.abs(r.pos.y - f.y) < 2) { f.on = true; this.cp = { x: f.x, y: f.y, z: f.z }; toast(S('Checkpoint! You come back here if you fall', 'نقطة حفظ! لو وقعت هترجع هنا'), 1.8); sfx.coin(); fx.burst(V(f.x, f.y + 2, f.z), 0x6fb0ff, 20, 6); this.onFlag?.(f); break; }
    // area triggers
    for (const tr of this.triggers) if (!tr.done) for (const r of me) if (Math.hypot(r.pos.x - tr.x, r.pos.z - tr.z) < tr.r && (tr.y == null || Math.abs(r.pos.y - tr.y) < (tr.h || 3))) { tr.done = !tr.repeat; tr.fn.call(this, r); break; }
    // the tracking arrow over your head points at what you are doing
    const p = G.player; const guided = (this.chapter === 1 && this.tut < 99) || this.chapter === 7; const tgt = p && (this.missionId ? this.mission(this.missionId)?.where?.call(this) : guided ? this.ch.hint?.call(this) : null);
    if (p && tgt) {
      const ang = Math.atan2(tgt.x - p.pos.x, tgt.z - p.pos.z), push = 2.8 + Math.sin(this.t * 5) * 0.3;
      this.arrow.visible = true; this.arrow.position.set(p.pos.x + Math.sin(ang) * push, p.pos.y + 0.22, p.pos.z + Math.cos(ang) * push);
      this.arrow.rotation.set(0, ang - PI / 2, 0);
      // a golden beam of light stands on the place you are going to, so you can see it from far away
      const ty = tgt.y ?? p.pos.y, d = Math.hypot(tgt.x - p.pos.x, tgt.z - p.pos.z); this.goalD = d;
      this.goalB.visible = d > 3.5; this.goalB.position.set(tgt.x, ty, tgt.z); this.goalB.children[1].rotation.z += dt * 1.5; this.goalB.children[0].material.opacity = 0.16 + Math.sin(this.t * 3) * 0.05;
      { const el = goalUI(), f = camera.getWorldDirection(V()); const fl = Math.hypot(f.x, f.z) || 1, fx_ = f.x / fl, fz = f.z / fl, dx = tgt.x - p.pos.x, dz = tgt.z - p.pos.z;
        const ax = dx * -fz + dz * fx_, az = dx * fx_ + dz * fz, deg = Math.atan2(ax, az) * 180 / PI; el.hidden = !!(this.under || G.camShot || !$('ov').hidden) || d < 3;
        el.firstChild.style.transform = 'rotate(' + deg.toFixed(1) + 'deg)'; const txt = Math.round(d) + S(' m', ' م'); if (el.lastChild.textContent !== txt) el.lastChild.textContent = txt; }
    } else { this.arrow.visible = false; this.goalB.visible = false; this.goalD = null; goalUI().hidden = true; }
    if (Math.floor(this.t * 4) !== Math.floor((this.t - dt) * 4)) this.refreshTrack();
    this.ch.update?.call(this, dt);
    if (this.boss) this.boss.update(dt);
    for (const o of [this.mira, this.tribal, this.azmoun, ...(this.friends || [])]) if (o?.parent && o.visible !== false) pushOut(o.position.x, o.position.y, o.position.z, o === this.mira || this.friends?.includes(o) ? 0.45 : 1.4, 2);
  },
  // ---------------- chapter end
  chapterDone() {
    if (this.over) return; this.over = true; const s = st();
    if (!s.cleared.includes(this.chapter)) s.cleared.push(this.chapter); s.ch = Math.max(s.ch, this.chapter + 1); persist();
    const el = document.createElement('div'); el.id = 'stDone'; el.className = 'stDone';
    const last = this.chapter >= 7;
    el.innerHTML = `<div class="card"><h2>${last ? S('THE END!', 'النهاية!') : S('Chapter complete!', 'الفصل خلص!')}</h2>${last ? `<p>${S('The Lightning Crystal is whole again. Bolt, his friends and his ship are free. But... a tiny bit of darkness flew away. (Part 2?)', 'بلّورة البرق رجعت كاملة. بولت وأصحابه وسفينته اتحرروا. بس... حتة صغيرة من الظلام هربت. (الجزء التاني؟)')}</p>` : ''}<p>${this.ch.title}</p><div class="pc">🔷 ${s.pieces} / 7</div><button class="btn primary" id="stNext">${S('Next chapter', 'الفصل اللي بعده')}</button><button class="btn" id="stStay">${S('Keep exploring', 'كمّل استكشاف')}</button><button class="btn" id="stMenu">${S('Menu', 'القايمة')}</button></div>`;
    document.body.appendChild(el); sfx.win();
    el.querySelector('#stStay').onclick = () => { sfx.click(); el.remove(); this.over = false; };
    el.querySelector('#stMenu').onclick = () => { sfx.click(); el.remove(); G.toMenu?.(); };
    el.querySelector('#stNext').onclick = () => { sfx.click(); el.remove(); if (this.online) G.afterOnline?.(); else G.enterStory?.(Math.min(this.chapter + 1, 7)); };
    if (this.online) el.querySelector('#stNext').textContent = S('Back to the room', 'ارجع للروم');
  },
  look(target, secs = 2.4) { const p = G.player; if (!p || !target) return; const t = V(target.x, (target.y || 0) + 1.5, target.z), dir = V(p.pos.x - t.x, 0, p.pos.z - t.z).normalize(); this.shot(V(p.pos.x + dir.x * 4.5, p.pos.y + 3.2, p.pos.z + dir.z * 4.5), t); this.later(secs, () => { if (!this.scene) this.shot(null); }); },
  // camera shots for little scenes: G.camShot is read by the play camera
  shot(pos, look) { G.camShot = pos ? { pos, look } : null; },
};

// ---------------------------------------------------------------- the boss: a big frog taken over by the darkness
class FrogBoss {
  constructor(m, x, y, z, opts = {}) {
    this.opts = opts; const mdl = opts.model === 'shadow' ? M.Character : M['mon/' + (opts.model || 'Frog')];
    this.m = m; this.o = SkeletonUtils.clone(mdl.scene); this.o.scale.setScalar(opts.s || 1.9); this.o.position.set(x, y, z); m.L.root.add(this.o);
    if (opts.model === 'shadow') { dress(this.o, { skin: 'skin-shadow' }); this.o.traverse((m) => { if (m.isMesh && /Eye/i.test(m.material?.name || '')) { m.material = m.material.clone(); m.material.color.set(0xff1020); m.material.emissive = new THREE.Color(0xff1020); m.material.emissiveIntensity = 3; } }); this.mats = []; }
    else this.mats = possess(this.o);
    this.mixer = new THREE.AnimationMixer(this.o); this.anims = mdl.animations;
    this.hp = opts.hp || Math.round(5 + DIFF() * 3); this.max = this.hp; this.state = 'wait'; this.t = 0; this.y0 = y; this.home = V(x, y, z); this.dead = false; this.vy = 0; this.hits = 0; this.spawned = false;
    this.play('Idle');
    this.ring = new THREE.Mesh(new THREE.RingGeometry(0.9, 1.0, 40), new THREE.MeshBasicMaterial({ color: 0xff2244, transparent: true, opacity: 0, depthWrite: false, side: THREE.DoubleSide })); this.ring.rotation.x = -PI / 2; m.L.root.add(this.ring);
    this.stars = new THREE.Group(); for (let k = 0; k < 3; k++) { const s = place('kk/star_yellow', Math.cos(k * 2.1) * 0.9, 0, Math.sin(k * 2.1) * 0.9, KS() * 0.8, 0, this.stars); s.userData.k = k; } this.stars.visible = false; m.L.root.add(this.stars);
  }
  get pos() { return this.o.position; }
  play(n, once) { const c = this.anims.find((a) => a.name === n || a.name.endsWith('|' + n)); if (!c) return; const a = this.mixer.clipAction(c); if (this.cur === a && !once) return; if (once) { a.reset(); a.setLoop(THREE.LoopOnce, 1); a.clampWhenFinished = true; } a.reset().play(); if (this.cur && this.cur !== a) this.cur.fadeOut(0.15); a.fadeIn(0.15); this.cur = a; }
  hurt(n, dir) {
    if (this.dead || this.state !== 'dizzy' || this.hitCd > 0) { if (!this.dead && this.state !== 'dizzy') { toast(S('Wait until it is dizzy!', 'استنى لما يدوخ!'), 1.2); } return; }
    this.hitCd = 0.45; this.hp -= n; this.hits++; story.send('h', { n }); this.play('HitReact', true); fx.burst(V(this.pos.x, this.pos.y + 2, this.pos.z), 0x220011, 14, 6); sfx.bat(); feel.hit(V(this.pos.x, this.pos.y + 2, this.pos.z), 1, true); G.shake = Math.max(G.shake, 0.4);
    G.banner?.(Math.max(0, this.hp) + ' / ' + this.max, true);
    if (this.hp <= 0) return this.defeat();
    if (this.hp <= this.max / 2 && !this.spawned) { this.spawned = true; for (let k = 0; k < 3; k++) this.m.blobs.push(new DarkBlob(this.m.L, this.opts.minion || pick(BLOBS), this.home.x + rand(-8, 8), this.y0, this.home.z + rand(-8, 8), { region: this.opts.region || 'arena' })); toast(S('It called its little ones!', 'نادى على الصغيرين!'), 1.8); }
    if (this.hits >= 2) { this.hits = 0; this.state = 'wait'; this.t = 0.2; this.stars.visible = false; }
  }
  defeat() {
    this.dead = true; this.state = 'free'; this.t = 0; this.stars.visible = false; sfx.win(); G.shake = 0.8;
    for (let k = 0; k < 60; k++) puffs.emit({ pos: V(this.pos.x + rand(-1.5, 1.5), this.pos.y + rand(1, 3.5), this.pos.z + rand(-1.5, 1.5)), vel: V(rand(-4, 4), rand(3, 9), rand(-4, 4)), life: 1.6, size: 0.45, drag: 1.5, color: pick([0x111111, 0x2a0a18, 0xff2244]) });
    (this.opts.onDown || this.m.bossDown)?.call(this.m, this);
  }
  update(dt) {
    this.mixer.update(dt); this.t += dt; this.hitCd = (this.hitCd || 0) - dt;
    if (this.dead && this.state !== 'free') { this.state = 'free'; this.t = 0; }
    const ps = this.m.locals(); const tgt = ps.reduce((b, r) => (!b || r.pos.distanceTo(this.pos) < b.pos.distanceTo(this.pos) ? r : b), null);
    if (this.state === 'free') { if (this.t > 1.1 && !this.clean) { this.clean = true; unpossess(this.mats); fx.burst(V(this.pos.x, this.pos.y + 2.5, this.pos.z), 0xfff3b0, 40, 8); sfx.win(); } if (this.t > 0.3 && !this.waved) { this.waved = true; this.play('Wave'); } return; }
    if (this.state === 'sleep') return;
    if (this.state !== 'leap' && this.state !== 'free') pushOut(this.pos.x, this.pos.y, this.pos.z, 0.95 * (this.opts.s || 1.9), 3.5);
    if (this.state === 'wait') { if (tgt) this.o.rotation.y = Math.atan2(tgt.pos.x - this.pos.x, tgt.pos.z - this.pos.z); if (tgt && this.t > 0.6 && this.t < 0.7 && tgt.pos.distanceTo(this.pos) < 4) { this.play('Punch', true); ouch(tgt, V(tgt.pos.x - this.pos.x, 0, tgt.pos.z - this.pos.z).normalize(), 9 + DIFF() * 5); } if (this.t > 1.8 - DIFF() * 0.8 && tgt) { this.state = 'leap'; this.t = 0; this.play('Jump', true); this.from = this.pos.clone(); const dd = V(tgt.pos.x - this.pos.x, 0, tgt.pos.z - this.pos.z), L0 = dd.length(); this.to = V(this.pos.x + dd.x * Math.max(0, (L0 - 4.5) / (L0 || 1)), this.y0, this.pos.z + dd.z * Math.max(0, (L0 - 4.5) / (L0 || 1))); const d = this.to.clone().sub(this.home); if (d.length() > 16) this.to = this.home.clone().add(d.setLength(16)); } return; }
    if (this.state === 'leap') {
      const k = Math.min(1, this.t / 1.3); this.pos.lerpVectors(this.from, this.to, k); this.pos.y = this.y0 + Math.sin(k * PI) * 9;
      if (k >= 1) {
        this.state = 'dizzy'; this.t = 0; this.play('Jump_Land', true); G.shake = 1; sfx.boom?.();
        this.ring.position.set(this.pos.x, this.y0 + 0.08, this.pos.z); this.ring.scale.setScalar(1); this.ring.material.opacity = 0.9; this.ringT = 0;
        for (const r of ps) { const dx = r.pos.x - this.pos.x, dz = r.pos.z - this.pos.z, d = Math.hypot(dx, dz), f = 10 + DIFF() * 5; if (d < 6 + DIFF() * 2 && r.grounded) { r.knock(V(dx / (d || 1) * f, 7, dz / (d || 1) * f)); r.play?.('HitReact', 0.05); } }
        fx.dust(V(this.pos.x, this.y0 + 0.1, this.pos.z), 22, 0x553344, 6);
        setTimeout(() => { if (this.state === 'dizzy') { this.play('Idle'); this.stars.visible = true; } }, 500);
      }
      return;
    }
    if (this.state === 'dizzy') {
      this.stars.position.set(this.pos.x, this.pos.y + 4.2, this.pos.z); this.stars.rotation.y += dt * 4;
      if (this.t > 4.4 - DIFF() * 1.6) { this.state = 'wait'; this.t = 0; this.stars.visible = false; this.hits = 0; }
    }
    if (this.ring.material.opacity > 0) { this.ringT += dt; this.ring.scale.setScalar(1 + this.ringT * 14); this.ring.material.opacity = Math.max(0, 0.9 - this.ringT * 1.6); }
  }
}

// ---------------------------------------------------------------- chapter 1: the Cubes Playground
const MIRA = () => S('Mira', 'ميرا');
const CHAPTERS = {
  1: {
    title: S('Chapter 1: The Cubes Playground', 'الفصل 1: ملعب المكعبات'), darkAmt: 0.8,
    spawn() { const T = 6 * 1.6; return st().tut || story.online ? { x: 0, y: 0, z: -20.65 * T + 2 * T, facing: PI } : { x: 0, y: 0, z: 4, facing: PI }; },
    missions: [
      { id: 'dark', main: true, region: 'field', reward: 150, name: S('Clean the Dark Field', 'نضّف الحقل المظلم'), desc: S('Break the 5 dark crystals in the west field.', 'اكسر بلّورات الظلام الخمسة في الحقل اللي في الغرب.'),
        prog() { const n = this.crystals.filter((c) => c.region === 'field' && c.dead).length; return S('Crystals: ', 'البلّورات: ') + n + ' / 5'; },
        where() { const c = this.closest(this.crystals, (x) => x.region === 'field' && !x.dead); return c || { x: -96, z: -120 }; } },
      { id: 'pipes', main: true, region: 'pipes', reward: 150, name: S('Wake up Pipe Valley', 'صحّي وادي الأنابيب'), desc: S('Use the green pipes and press the 3 red switches on the hills.', 'استخدم الأنابيب الخضرا ودوس على الزراير الحمرا التلاتة اللي على التلال.'),
        prog() { return S('Switches: ', 'الزراير: ') + this.switches.filter((s) => s.id.startsWith('pv') && s.on).length + ' / 3'; },
        where() { const s = this.switches.find((x) => x.id.startsWith('pv') && !x.on); if (!s) return null; const near = this.pipes.find((p) => p.region === 'pipes' && p.to === s.pipe); return Math.hypot(G.player.pos.x - s.x, G.player.pos.z - s.z) < 30 || !near ? s : near; } },
      { id: 'tower', main: true, region: 'tower', reward: 200, name: S('Top of the Block Tower', 'قمة برج المكعبات'), desc: S('Climb the tower in the north and grab the gold star at the top.', 'اطلع البرج اللي في الشمال وخد النجمة الدهبي اللي فوق.'),
        where() { return this.towerTop; } },
      { id: 'sky', main: true, clearAll: true, region: 'sky', reward: 200, name: S('The Sky Island', 'الجزيرة الطايرة'), desc: S('Hop up the floating blocks (north-west) and free the island in the sky.', 'اطلع على المكعبات الطايرة (شمال غرب) وحرّر الجزيرة اللي في السما.'),
        prog() { const r = this.L.regions.sky; return S('Darkness left: ', 'الظلام الباقي: ') + (r ? r.left : 0); }, where() { const b = this.closest(this.blobs, (x) => x.region === 'sky' && !x.dead) || this.closest(this.crystals, (x) => x.region === 'sky' && !x.dead); return b ? (b.pos || b) : this.skyPath; } },
      { id: 'maze', main: true, region: 'maze', reward: 200, name: S('Lost in the Block Maze', 'تايهين في متاهة المكعبات'), desc: S('Find the 3 lost little spirits in the maze (south-west).', 'لاقي الأرواح الصغيرة التلاتة التايهة في المتاهة (جنوب غرب).'),
        prog() { return S('Found: ', 'لقيت: ') + (this.lostFound || 0) + ' / 3'; }, where() { return this.mazeDoor; } },
      { id: 'hoops', reward: 150, name: S('Hoop Bay race', 'سباق خليج الحلقات'), desc: S('Fly through all 8 hoops in 80 seconds (south-east). The clock starts at the first hoop.', 'عدّي من الحلقات التمانية في 80 ثانية (جنوب شرق). الوقت بيبدأ من أول حلقة.'),
        prog() { return this.hoopT != null ? S('Hoops: ', 'الحلقات: ') + this.hoopN + ' / 8 · ' + Math.max(0, Math.ceil(80 - this.hoopT)) + 's' : S('Go to the first hoop', 'روح لأول حلقة'); }, where() { const h = this.hoops?.[this.hoopN || 0]; return h || null; } },
      { id: 'park', reward: 120, name: S('Spinner Park dash', 'تحدّي حديقة الدوّارات'), desc: S('Cross the spinning park in the east to the finish arch.', 'عدّي الحديقة اللي بتلف في الشرق لحد قوس النهاية.'),
        where() { const T = this.T; return { x: 18.5 * T, z: this.hz - 6.2 * T }; } },
      { id: 'spirits', reward: 100, name: S('Spirit friends', 'أصحاب الأرواح'), desc: S('Free 8 spirits from monsters.', 'حرّر 8 أرواح من الوحوش.'),
        prog() { return S('Spirits: ', 'الأرواح: ') + Math.min(8, this.freed || 0) + ' / 8'; }, where() { const b = this.closest(this.blobs, (x) => !x.dead); return b ? b.pos : null; } },
      { id: 'boss', hidden: true, show() { return this.bossOpen; }, name: S('The dark frog', 'الضفدع المظلم'), desc: S('Free the giant frog in the arena (north-east).', 'حرّر الضفدع العملاق في الساحة (شمال شرق).'), where() { return this.bossHome; } },
    ],
    build(L) {
      const u = this.u, T = 6 * u; this.T = T;
      // ---- Mira's lessons (south, a bright safe path); every piece touches the next ----
      this.island(-T, -T, 2, 2, 0, { colors: ['blue', 'green'] });          // A start      z [-T, T]
      this.island(-T, -3 * T, 2, 2, 0, { colors: ['green', 'blue'] });      // B walk       z [-3T, -T]
      this.island(-T, -5.15 * T, 2, 2, 1.5, { colors: ['yellow', 'blue'] }); // C jump + dive (a small gap first)
      this.island(-T, -7.15 * T, 2, 2, 1.5, { colors: ['blue', 'green'] }); // D crystal, monster, springs
      this.island(-T, -10.15 * T, 2, 3, 9, { colors: ['yellow', 'blue'] }); // E high ledge: pipes, flag, stars
      this.island(-T, -13.15 * T, 2, 3, 9, { colors: ['blue', 'yellow'] }); // F Mira's test
      this.mira = place('Character', 3, 0, -2, 0.46, PI * 0.8, L.root); dress(this.mira, { skin: 'skin-candy', head: 'h-queen' }); this.miraMix = new THREE.AnimationMixer(this.mira);
      const clip = M.Character.animations.find((a) => /Idle/.test(a.name)); if (clip) this.miraMix.clipAction(clip).play();
      // where Mira waits for each lesson (and where you come back if you fall)
      this.stations = [V(0, 0, 0), V(0, 0, -2 * T), V(0, 1.5, -3.6 * T), V(0, 1.5, -4.6 * T), V(0, 1.5, -5.7 * T), V(0, 1.5, -6.3 * T), V(0, 1.5, -6.6 * T), V(0, 9, -7.7 * T), V(0, 9, -9.3 * T), V(0, 9, -10.6 * T), V(0, 9, -12.6 * T)];
      // a high bar to dive under (it looks like you slide under it)
      this.kk('pillar_1x1x1', -T + 1, 1.5, -4.3 * T); this.kk('pillar_1x1x1', T - 1, 1.5, -4.3 * T);
      { const bar = this.kk('barrier_4x1x1_yellow', 0, 1.5 + 1.15, -4.3 * T, 0, { solid: false }); const bb = bbox(bar).getSize(V()); bar.scale.x *= (2 * T - 2) / bb.x; bar.scale.y *= 0.35; }
      // springs up to the high ledge
      L.spring(-4, -6.9 * T, 1.5, 24); L.spring(4, -6.9 * T, 1.5, 24);
      // two pipes with a wall between them: the pipe is the only way through
      this.pipe(-5, 9, -7.8 * T, 'green', 'tA', 'tB'); this.pipe(5, 9, -9.0 * T, 'green', 'tB', 'tA');
      { const w = this.kk('barrier_4x1x2_red', 0, 9, -8.4 * T, 0, { solid: false }); const bb = bbox(w), sz = bb.getSize(V()); w.scale.x *= 2 * T / sz.x; const b2 = bbox(w), c = b2.getCenter(V()), s2 = b2.getSize(V()); L.box(c.x, c.y, c.z, s2.x / 2, s2.y / 2, s2.z / 2); }
      this.flag(-6, 9, -9.4 * T, 'blue');
      for (let k = 0; k < 5; k++) L.coin(-4 + k * 2, 10, -9.8 * T);
      // the test: a spinner and a hammer, then the arch and the gate into the world
      L.sweeper(0, -11 * T, 9, 8, 1.4); L.pendulum(0, -12 * T, 9, 'z/Obstacle_Hammer');
      this.arch('arch_wide_yellow', 0, 9, -12.85 * T, 0); this.kk('signage_finish_wide', 0, 9, -12.9 * T, 0, { solid: false });
      { this.gate = this.kk('barrier_4x1x4_red', 0, 9, -13.05 * T, 0, { solid: false, dyn: true }); const bb = bbox(this.gate).getSize(V()); this.gate.scale.x *= 2 * T / bb.x; const b2 = bbox(this.gate), c = b2.getCenter(V()), s2 = b2.getSize(V()); this.gate.userData.body = L.box(c.x, c.y, c.z, s2.x / 2, s2.y / 2, s2.z / 2); }
      // steps down to the hub
      for (let k = 0; k < 4; k++) this.island(-T * 0.5, -(14.15 + k) * T, 1, 1, 9 - (k + 1) * 2.2, { colors: ['green', 'blue'] });
      // ---- the open world (dark) ----
      const hz = -20.65 * T; this.hz = hz;
      this.island(-3.5 * T, hz - 3.5 * T, 7, 7, 0, { region: 'hub' });
      // west: the Dark Field
      this.island(-13 * T, hz - 3 * T, 6, 6, 0, { region: 'field', colors: ['green', 'blue'] });
      this.bridge(-3.5 * T, hz, -7 * T, hz, 0, { region: 'field' });
      [[-11.5, -1.8], [-9, 1.6], [-8.5, -2.2], [-12, 2], [-10.2, 0]].forEach(([x, z]) => this.crystal(x * T, 0, hz + z * T, 'field'));
      for (let k = 0; k < 7; k++) this.blobs.push(new DarkBlob(L, pick(BLOBS), -10 * T + rand(-2.5, 2.5) * T, 0, hz + rand(-2.5, 2.5) * T, { region: 'field' }));
      this.flag(-7.6 * T, 0, hz + 0.4 * T, 'green');
      // east: Pipe Valley (three hills over the water: only the pipes take you up)
      const px = 7 * T;
      this.island(px - T, hz - T, 2, 2, 0, { region: 'pipes' });
      this.bridge(3.5 * T, hz, px - T, hz, 0, { region: 'pipes' });
      [[px + 3 * T, hz - 3 * T, 8], [px + 5.5 * T, hz + 1.5 * T, 13], [px + 2 * T, hz + 4 * T, 18]].forEach(([x, z, y], i) => {
        this.island(x - T, z - T, 2, 2, y, { region: 'pipes', colors: ['green', 'yellow'] });
        for (let k = 0; k < 3; k++) this.kk('pillar_2x2x8', x + (k - 1) * 4, y - 14.5, z, 0, { region: 'pipes' });
        const s = this.switchAt(x + 3, y, z + 3, 'pv' + i, 'pipes'); s.pipe = 'h' + i;
        this.pipe(x - 3, y, z - 3, 'green', 'h' + i, 'b' + i, 'pipes').region = 'pipes';
        this.pipe(px - 0.6 * T + i * 4, 0, hz + 0.6 * T, 'green', 'b' + i, 'h' + i, 'pipes').region = 'pipes';
        this.blobs.push(new DarkBlob(L, pick(BLOBS), x, y, z, { region: 'pipes' }));
      });
      // north: the Block Tower (a spiral of blocks around a centre, then the top)
      const tz = hz - 9 * T; this.bridge(0, hz - 3.5 * T, 0, tz + 1.5 * T, 0, { region: 'tower' });
      this.island(-1.5 * T, tz - 1.5 * T, 3, 3, 0, { region: 'tower', colors: ['yellow', 'blue'] });
      this.kk('pillar_2x2x8', 0, 0, tz, 0, { region: 'tower' }); this.kk('pillar_2x2x8', 0, 12.8, tz, 0, { region: 'tower' });
      let last = null;
      for (let i = 0; i < 15; i++) {
        const a = i * 0.72, x = Math.cos(a) * 9, z = tz + Math.sin(a) * 9, y = 1.9 * (i + 1);
        this.kk(i % 2 ? 'platform_4x4x1_yellow' : 'platform_4x4x1_blue', x, y - u, z, -a, { region: 'tower' });
        if (i % 3 === 1) L.coin(x, y + 1.2, z);
        last = { x, y, z, a };
      }
      { const ox = Math.cos(last.a + 0.72) * 9, oz = tz + Math.sin(last.a + 0.72) * 9, y = last.y + 1.9;
        this.island(ox - 0.5 * T, oz - 0.5 * T, 1, 1, y, { region: 'tower', colors: ['green', 'yellow'] }); this.towerTop = { x: ox, y, z: oz };
        this.topStar = place('kk/star_yellow', ox, y + 1.6, oz, KS() * 3, 0, L.root);
        this.triggers.push({ x: ox, z: oz, y, r: 2.6, fn() { if (this.isDone('tower')) return; this.topStar.visible = false; fx.confetti(V(ox, y + 2, oz), 160); this.complete('tower'); } }); }
      this.flag(6, 0, tz + 1.2 * T, 'yellow');
      // far east: Spinner Park (a side challenge)
      const sx = 18.5 * T, sz = hz - 2.5 * T;
      this.bridge(px + T, hz - 0.5 * T, sx - 1.5 * T, sz + 2.5 * T, 0, { region: 'park' });
      this.island(sx - 1.5 * T, sz - 4 * T, 3, 7, 0, { region: 'park', colors: ['blue', 'yellow'] });
      L.sweeper(sx, sz + 1.5 * T, 0, 9, 1.3); L.sweeper(sx, sz - 0.5 * T, 0, 9, -1.6); L.pendulum(sx, sz - 1.8 * T, 0, 'z/Obstacle_Hammer');
      L.roller(sx, sz + 0.5 * T, 0, 'x', 14, 2.2); L.sweeper(sx, sz - 2.9 * T, 0, 9, 2);
      this.arch('arch_wide_green', sx, 0, sz - 3.7 * T, 0, 'park'); this.kk('signage_finish_wide', sx, 0, sz - 3.75 * T, 0, { solid: false });
      this.triggers.push({ x: sx, z: sz - 3.7 * T, r: 5, fn() { this.complete('park'); } });
      this.flag(sx - 6, 0, sz + 2.6 * T, 'red');
      // north-east: the boss arena (locked)
      const ax = 8 * T, az = hz - 8 * T;
      this.bridge(3.5 * T, hz - 3.5 * T, 5 * T, hz - 5 * T, 0, { region: 'arena' });
      this.island(ax - 3 * T, az - 3 * T, 6, 6, 0, { region: 'arena', colors: ['blue', 'blue'] });
      { this.bossGate = this.kk('barrier_4x1x4_red', 5.1 * T, 0, hz - 5.1 * T, PI / 4, { solid: false, dyn: true }); this.bossGate.userData.body = L.box(5.1 * T, 3, hz - 5.1 * T, 4, 3, 0.6, { ry: PI / 4 }); }
      this.arch('arch_tall_red', 5.1 * T, 0, hz - 5.1 * T, PI / 4, 'arena');
      this.bossHome = { x: ax, y: 0, z: az };
      // north-west: the Sky Path, floating blocks with springs up to an island in the sky
      { let x = -4.6 * T, z = hz - 4.6 * T, y = 1.6; this.skyPath = { x, z };
        for (let i = 0; i < 9; i++) {
          this.island(x - 0.5 * T, z - 0.5 * T, 1, 1, y, { region: 'sky', colors: [i % 2 ? 'yellow' : 'blue', 'blue'] });
          if (i % 3 === 2) L.spring(x + 2, z - 2, y, 22); if (i % 2) L.coin(x, y + 1.4, z);
          x -= 0.78 * T; z -= 0.62 * T; y += 1.7;
        }
        const ix = x - 1.2 * T, iz = z - 1.2 * T, iy = y + 7; L.spring(x + 0.9 * T, z + 0.75 * T, y - 1.7, 30);
        this.island(ix - 1.5 * T, iz - 1.5 * T, 3, 3, iy, { region: 'sky', colors: ['green', 'blue'] });
        this.crystal(ix - 6, iy, iz - 6, 'sky'); this.crystal(ix + 7, iy, iz + 5, 'sky');
        for (let k = 0; k < 5; k++) this.blobs.push(new DarkBlob(L, pick(BLOBS), ix + rand(-10, 10), iy, iz + rand(-10, 10), { region: 'sky' }));
        this.flag(ix + 10, iy, iz - 10, 'yellow'); this.kk('signage_arrow_stand_yellow', ix - 10, iy, iz + 10, PI / 4, { region: 'sky' });
        this.skyIsle = { x: ix, y: iy, z: iz }; }
      // south-west: the Block Maze, with 3 lost spirits
      { const mx = -13 * T, mz = hz + 4 * T, C = T; this.bridge(-10.5 * T, hz + 3 * T, -10.5 * T, mz, 0, { region: 'maze' });
        this.island(mx, mz, 6, 6, 0, { region: 'maze', colors: ['blue', 'green'] }); this.mazeDoor = { x: -10.5 * T, z: mz + 0.5 * T };
        // walls along cell edges: [cx, cz, 'h'|'v'] on a 6 x 6 grid, an opening at the north (top) side
        const W = [[0, 0, 'h'], [1, 0, 'h'], [3, 0, 'h'], [4, 0, 'h'], [5, 0, 'h'], [0, 6, 'h'], [1, 6, 'h'], [2, 6, 'h'], [3, 6, 'h'], [4, 6, 'h'], [5, 6, 'h'],
          [0, 0, 'v'], [0, 1, 'v'], [0, 2, 'v'], [0, 3, 'v'], [0, 4, 'v'], [0, 5, 'v'], [6, 0, 'v'], [6, 1, 'v'], [6, 2, 'v'], [6, 3, 'v'], [6, 4, 'v'], [6, 5, 'v'],
          [1, 1, 'h'], [2, 1, 'h'], [4, 1, 'h'], [2, 1, 'v'], [3, 2, 'v'], [1, 2, 'h'], [4, 2, 'h'], [5, 2, 'v'], [1, 3, 'v'], [2, 3, 'h'], [3, 3, 'h'], [4, 3, 'v'],
          [0, 4, 'h'], [2, 4, 'v'], [3, 4, 'h'], [5, 4, 'h'], [1, 5, 'h'], [3, 5, 'v'], [4, 5, 'h'], [5, 5, 'v']];
        for (const [cx, cz, d] of W) {
          const x = mx + cx * C + (d === 'h' ? C / 2 : 0), z = mz + cz * C + (d === 'v' ? C / 2 : 0);
          const o = this.kk(cx % 2 ? 'barrier_4x1x4_red' : 'barrier_4x1x4_yellow', x, 0, z, d === 'v' ? PI / 2 : 0, { solid: false, region: 'maze' });
          const sz = bbox(o).getSize(V()); o.scale.x *= C / Math.max(sz.x, sz.z) * 1.02;
          const h = sz.y; L.box(x, h / 2, z, d === 'h' ? C / 2 : 0.5, h / 2, d === 'h' ? 0.5 : C / 2);
        }
        this.lost = [[0.5, 5.5], [5.5, 5.5], [3.5, 1.5]].map(([cx, cz], i) => { const x = mx + cx * C, z = mz + cz * C; this.spawnSpirit(BLOBS[(i + 3) % BLOBS.length], x, 0.6, z); const sp = this.spirits[this.spirits.length - 1]; sp.lost = true; sp.o.scale.setScalar(0.5); return sp; });
        for (let k = 0; k < 6; k++) this.blobs.push(new DarkBlob(L, pick(BLOBS), mx + (0.5 + Math.floor(rand(0, 6))) * C, 0, mz + (0.5 + Math.floor(rand(1, 6))) * C, { region: 'maze' }));
        this.kk('signage_arrows_left', -10 * T - 4, 0, mz - 1, 0, { region: 'maze' }); }
      // south-east: Hoop Bay, islands over the water and 8 hoops to fly through
      { const bx = 5 * T, bz = hz + 4.5 * T; this.bridge(3.5 * T, hz + 2.5 * T, bx, bz, 0, { region: 'bay' });
        const isl = [[bx, bz, 0], [bx + 2.4 * T, bz + 1.2 * T, 0], [bx + 4.8 * T, bz + 0.2 * T, 3], [bx + 7 * T, bz + 1.8 * T, 6], [bx + 8.6 * T, bz + 4.2 * T, 3], [bx + 6.4 * T, bz + 5.8 * T, 0]];
        isl.forEach(([x, z, y], i) => { this.island(x - 0.5 * T, z - 0.5 * T, 1, 1, y, { region: 'bay', colors: [i % 2 ? 'yellow' : 'green', 'blue'] }); L.spring(x, z, y, 23); });
        this.hoops = []; for (let i = 0; i < isl.length - 1; i++) for (const k of [0.33, 0.7]) { if (this.hoops.length >= 8) break; const [x0, z0, y0] = isl[i], [x1, z1, y1] = isl[i + 1]; const x = x0 + (x1 - x0) * k, z = z0 + (z1 - z0) * k, y = Math.max(y0, y1) + 6; const ry = Math.atan2(x1 - x0, z1 - z0), o = place('kk/hoop_blue', x, y - 1.5, z, KS() * 2.2, ry, L.root); this.hoopSolid(o, ry + PI / 2); this.hoops.push({ o, x, y, z }); }
        this.hoopN = 0; this.hoopT = null;
        for (let k = 0; k < 3; k++) this.blobs.push(new DarkBlob(L, pick(BLOBS), bx + rand(-3, 3), 0, bz + rand(-3, 3), { region: 'bay' })); }
      // stars and decoration on the hub
      for (let k = 0; k < 24; k++) L.coin(rand(-3, 3) * T, 1, hz + rand(-3, 3) * T);
      for (const [x, z, c] of [[-3, -3, 'red'], [3, -3, 'blue'], [-3, 3, 'green'], [3, 3, 'yellow']]) { const f = this.kk('flag_C_' + c, x * T, 0, hz + z * T, 0, { solid: false, region: 'hub' }); const h = bbox(f).getSize(V()).y; L.box(x * T, h / 2, hz + z * T, 0.14, h / 2, 0.14); }
      for (let k = 0; k < 6; k++) this.kk(pick(['cone', 'barrier_2x1x1_yellow', 'platform_decorative_1x1x1_red']), rand(-2.5, 2.5) * T, 0, hz + rand(-2.5, 2.5) * T, rand(0, PI), { region: 'hub' });
      for (let k = 0; k < 4; k++) this.blobs.push(new DarkBlob(L, pick(BLOBS), rand(-2.5, 2.5) * T, 0, hz + rand(-2.5, 2.5) * T, { region: 'hub' }));
      this.flag(T * 1.2, 0, hz + 3 * T, 'blue');
      this.onCrystal = (c) => { if (c.region === 'field' && this.crystals.filter((x) => x.region === 'field').every((x) => x.dead)) this.complete('dark'); };
      this.onSwitch = (s) => { if (s.id.startsWith('pv') && this.switches.filter((x) => x.id.startsWith('pv')).every((x) => x.on)) this.complete('pipes'); };
      this.onSpirit = (sp) => {
        if (sp.lost) { this.lostFound = (this.lostFound || 0) + 1; toast(S('A lost spirit found its way!', 'روح تايهة لقت طريقها!'), 1.8); if (this.lostFound >= 3) this.complete('maze'); return; }
        this.freed = (this.freed || 0) + 1; if (this.freed >= 8) this.complete('spirits');
      };
      this.miraHub = V(7, 0, hz + 1.5 * T);
      this.cp = null; this.tut = st().tut || this.online ? 99 : 0; this.tutT = 0;
      if (st().tut || this.online) { this.gate.visible = false; this.gate.userData.body.collisionResponse = false; this.gate.userData.body.position.y = -60; }
      this.chapterIntro();
    },
    openBoss() {
      if (this.bossOpen) return; this.bossOpen = true; const g = this.bossGate; g.visible = false; g.userData.body.collisionResponse = false; g.userData.body.position.y = -50;
      this.cleanse('hub'); this.missionId = 'boss'; this.refreshTrack();
      toast(S('The arena gate is open! Free the giant frog', 'بوابة الساحة اتفتحت! حرّر الضفدع العملاق'), 3.5); sfx.win();
      const h = this.bossHome; this.boss = new FrogBoss(this, h.x, h.y, h.z); this.boss.state = 'sleep';
      this.triggers.push({ x: h.x, z: h.z, r: 22, fn() { this.say([[S('Frog', 'الضفدع'), S('Grrrooak!! (it is full of darkness)', 'جرررووك!! (مليان ظلام)')], [MIRA(), S('Dodge its big jump, then hit it while it is dizzy!', 'اتفادى نطّته الكبيرة، وبعدين اضربه وهو دايخ!')]]); this.boss.state = 'wait'; this.boss.t = 0; } });
    },
    hint() { if (this.tut < 99) return this.stations[Math.min(this.tut, 10)]; const m = this.ch.missions.find((x) => x.main && !this.isDone(x.id)) || (this.bossOpen && !this.isDone('boss') && this.mission('boss')); return m?.where?.call(this) || null; },
    update(dt) {
      this.miraMix?.update(dt);
      if (this.tut < 99) tutorialStep.call(this, dt);
      else if (this.mira && this.miraHub) { const m = this.mira.position, h = this.miraHub; if (m.distanceTo(h) > 40) m.copy(h); m.x = damp(m.x, h.x, 1.5, dt); m.z = damp(m.z, h.z, 1.5, dt); m.y = damp(m.y, 0, 3, dt); const p = G.player; if (p) this.mira.rotation.y = Math.atan2(p.pos.x - m.x, p.pos.z - m.z); }
      // the hoop race
      if (this.hoops && !this.isDone('hoops')) {
        const h = this.hoops[this.hoopN]; h.o.rotation.z = Math.sin(this.t * 3) * 0.08;
        if (this.hoopT != null) { this.hoopT += dt; if (this.hoopT > 80) { this.hoopT = null; this.hoopN = 0; toast(S('Too slow! Start again at the first hoop', 'اتأخرت! ابدأ تاني من أول حلقة'), 2.5); for (const o of this.hoops) o.o.visible = true; } }
        if (this.locals().some((r) => r.pos.distanceTo(V(h.x, h.y, h.z)) < 2.6)) { if (this.hoopT == null) this.hoopT = 0; h.o.visible = false; sfx.coin(); fx.burst(V(h.x, h.y, h.z), 0x6fb0ff, 16, 6); this.hoopN++; if (this.hoopN >= 8) { this.hoopT = null; this.complete('hoops'); } }
      }
    },
  },
};

function goalUI() {
  let el = document.getElementById('stGoal'); if (el) return el;
  el = document.createElement('div'); el.id = 'stGoal'; el.hidden = true;
  el.innerHTML = '<svg viewBox="0 0 64 64" width="58" height="58"><path d="M32 4 L56 34 H41 V60 H23 V34 H8 Z" fill="#ffd23f" stroke="#7a3d00" stroke-width="4" stroke-linejoin="round"/></svg><b></b>';
  document.body.appendChild(el); return el;
}
// what to do right now in each lesson (shown in the box at the top, under Mira's words)
const LESSON_TIPS = [S('Listen to Mira', 'اسمع ميرا'), S('Run forward to Mira (WASD or the stick)', 'اجري لقدّام لحد ميرا (WASD أو العصاية)'), S('JUMP up onto the next block', 'اقفز على المكعب اللي جاي'), S('DIVE under the yellow bar', 'اغطس تحت العارضة الصفرا'),
  S('HIT the dark crystal until it breaks', 'اضرب بلّورة الظلام لحد ما تتكسر'), S('Free the little monster: hit it or jump on its head', 'حرّر الوحش الصغير: اضربه أو انط على راسه'), S('Touch its spirit (the little glowing friend)', 'المس روحه (الصاحب الصغير اللي بينوّر)'),
  S('Jump on the RED spring to fly up', 'انط على السوستة الحمرا عشان تطير لفوق'), S('Stand on the GREEN pipe', 'اقف على الأنبوب الأخضر'), S('Reach the blue flag (checkpoint)', 'وصّل للعلم الأزرق (نقطة الحفظ)'), S('Get past the spinner and the hammer to the arch', 'عدّي من الدوّارة والمطرقة لحد القوس')];
// Mira's lessons: one small thing at a time; you cannot skip them, but they are quick
function tutorialStep(dt) {
  const p = G.player; if (!p) return; const T = this.T;
  this.tutT += dt;
  const step = this.tut, me = this.locals(), at = (z) => me.some((r) => r.pos.z < z);
  const next = (lines) => { this.tut++; this.tutT = 0; this.talkQ.length = 0; if (this.talking && this.tut > 2) this.talkT = Math.min(this.talkT, 0.6); const s = this.stations[Math.min(this.tut, 10)]; this.cp = { x: s.x, y: s.y, z: s.z + 2 }; if (lines) this.say(lines); sfx.coin(); };
  // Mira walks ahead to each lesson and faces you
  const mp = this.stations[Math.min(step, 10)]; this.mira.position.x = damp(this.mira.position.x, mp.x + 4, 2, dt); this.mira.position.z = damp(this.mira.position.z, mp.z - 1, 2, dt); this.mira.position.y = damp(this.mira.position.y, mp.y, 4, dt); this.mira.rotation.y = Math.atan2(p.pos.x - this.mira.position.x, p.pos.z - this.mira.position.z);
  if (step === 0 && this.tutT > 0.6) next([[MIRA(), S('Bolt! You are awake! Your ship broke and the darkness took the worlds.', 'بولت! إنت صحيت! سفينتك اتكسرت والظلام سيطر على العوالم.')], [MIRA(), S('I am Mira, I look after this playground. I will teach you, then we save it together.', 'أنا ميرا، بحرس الملعب ده. هعلّمك، وبعدين ننقذه سوا.')], [MIRA(), S('First: walk to me. Use the stick (or W A S D).', 'الأول: امشي لحد عندي. استخدم العصاية (أو W A S D).')]]);
  else if (step === 1 && at(-1.6 * T)) next([[MIRA(), S('Nice! Now JUMP up onto the next block.', 'حلو! دلوقتي اقفز على المكعب اللي جاي.')]]);
  else if (step === 2 && me.some((r) => r.pos.z < -3.2 * T && r.pos.y > 1.2)) next([[MIRA(), S('Great jump! Now DIVE under the yellow bar (dive button, or Shift).', 'قفزة جامدة! دلوقتي اغطس تحت العارضة الصفرا (زرار الغطس أو Shift).')]]);
  else if (step === 3 && me.some((r) => r.state === 'dive' && r.pos.z < -3.8 * T) && at(-4.4 * T)) { next([[MIRA(), S('That is a dark crystal. Hit it until it breaks!', 'دي بلّورة ظلام. اضربها لحد ما تتكسر!')]]); this.tutCrystal = this.crystal(0, 1.5, -5.6 * T, null, 2); this.look(this.tutCrystal); }
  else if (step === 3 && this.tutT > 9 && at(-4.4 * T)) { this.tutT = 0; toast(S('Press dive while running!', 'دوس غطس وإنت بتجري!'), 2); }
  else if (step === 4 && this.tutCrystal?.dead) { next([[MIRA(), S('Look! A little monster full of darkness. Hit it, or jump on its head, to free it.', 'بص! وحش صغير مليان ظلام. اضربه، أو انط على راسه، عشان تحرّره.')]]); this.tutBlob = new DarkBlob(this.L, 'k/pet-GreenBlob', 0, 1.5, -6.2 * T, { hp: 1 }); this.blobs.push(this.tutBlob); this.look(this.tutBlob.pos); }
  else if (step === 5 && this.tutBlob?.dead) next([[MIRA(), S('Its spirit is free! Touch it and it will follow you.', 'روحه اتحررت! المسها وهتمشي وراك.')]]);
  else if (step === 6 && this.followers.length) next([[MIRA(), S('Now jump on a red spring and fly up to the high ledge!', 'دلوقتي انط على السوستة الحمرا وطير للحافة العالية!')]]);
  else if (step === 7 && me.some((r) => r.pos.y > 8)) next([[MIRA(), S('A wall! Stand on the green pipe: it takes you to the other one.', 'حيطة! اقف على الأنبوب الأخضر: هيوديك للأنبوب التاني.')]]);
  else if (step === 8 && at(-8.7 * T)) next([[MIRA(), S('The blue flag is a checkpoint: if you fall, you come back there. Grab the stars too!', 'العلم الأزرق نقطة حفظ: لو وقعت هترجع عنده. وخد النجوم كمان!')]]);
  else if (step === 9 && at(-10.2 * T)) next([[MIRA(), S('Last test: get past the spinner and the hammer to the arch!', 'آخر اختبار: عدّي من الدوّارة والمطرقة لحد القوس!')]]);
  else if (step === 10 && at(-12.6 * T)) {
    this.tut = 99; st().tut = true; persist(); sfx.win(); fx.confetti(V(p.pos.x, p.pos.y + 2, p.pos.z), 200); this.cp = null;
    const g = this.gate; g.visible = false; g.userData.body.collisionResponse = false; g.userData.body.position.y = -60;
    this.say([[MIRA(), S('You did it! You are ready.', 'عملتها! إنت جاهز.')], [MIRA(), S('Down there the world is dark. Pick any mission you like (tap the 📜 box). The ⭐ ones open the boss gate.', 'تحت العالم مظلم. اختار أي مهمة على مزاجك (اضغط على مربع 📜). اللي عليها ⭐ بتفتح بوابة الزعيم.')], [MIRA(), S('Every place you clean gets its colours back. Good luck, Bolt!', 'كل مكان تنضّفه بيرجع لونه. بالتوفيق يا بولت!')]]);
    G.banner?.(S('Lessons done!', 'خلّصت التعليم!'), true);
    this.later(9, () => this.moveHelp());
  }
}
story.chapterIntro = function () {
  if (st().tut || this.chapter > 1) this.later(4, () => this.moveHelp());
  if (this.chapter === 1 && st().tut) this.say([[MIRA(), S('Welcome back! Free play: go anywhere, free any monster first. Missions are in the 📜 box.', 'أهلًا تاني! لعب حر: روح أي مكان وحرّر أي وحش الأول. المهمات في مربع 📜.')]]);
};
story.bossDown = function (b) {
  this.later(1.8, () => {
    this.cleanse('arena'); for (const r of Object.keys(this.L.regions)) this.cleanse(r);
    this.talkQ.length = 0; this.talking = null; // the big moment goes first
    this.say([[S('Frog', 'الضفدع'), S('Ribbit... thank you! The darkness made me do it.', 'كرررك... شكرًا! الظلام هو اللي خلاني أعمل كده.')], [S('Frog', 'الضفدع'), S('Here, I found this shiny piece. It must be yours.', 'خد، لقيت الحتة اللامعة دي. أكيد بتاعتك.')]]);
    this.later(2.5, () => this.dropPiece(b.pos));
  });
};
story.dropPiece = function (pos) {
  const g = new THREE.Mesh(new THREE.TetrahedronGeometry(0.9, 0), new THREE.MeshStandardMaterial({ color: 0x5ab8ff, emissive: 0x2a7cff, emissiveIntensity: 1.4, roughness: 0.1, metalness: 0.2, transparent: true, opacity: 0.92 }));
  g.position.set(pos.x + 3, pos.y + 2, pos.z); this.L.root.add(g); this.piece = g;
  this.triggers.push({ x: g.position.x, z: g.position.z, r: 2.6, fn() { g.visible = false; st().pieces = Math.max(st().pieces, this.chapter); if (this.chapter >= 7) { const s = st(); for (const id of ['skin-zero']) if (!save.owned.includes(id)) save.owned.push(id); } persist(); sfx.win(); fx.confetti(g.position.clone(), 220); G.banner?.(S('Crystal piece!', 'قطعة من البلّورة!'), true); this.complete('boss'); this.later(1.5, () => this.chapterDone()); } });
  toast(S('Grab the crystal piece!', 'خد قطعة البلّورة!'), 2.5);
};

// ---------------------------------------------------------------- chapter 2: the Forest
const TRIBAL = () => S('Tribal', 'تريبال'), DK = () => S('Dark King', 'ملك الظلام');
// a tree that is solid: you bump into its trunk
// a world can paint its leaves (snow on the trees and bushes of Ice Land)
const leafMats = new Map();
function leafPaint(o, hex) {
  const h = {};
  o.traverse((m) => { if (!m.isMesh || !m.material?.color) return; m.material.color.getHSL(h); if (h.h < 0.17 || h.h > 0.47 || h.s < 0.2) return;
    const key = m.material.uuid + hex; if (!leafMats.has(key)) { const c = m.material.clone(); c.color.setHex(hex).offsetHSL(0, 0, (h.l - 0.4) * 0.25); leafMats.set(key, c); } m.material = leafMats.get(key); });
}
story.tree = function (name, x, y, z, s, region) {
  const o = place(name, x, y, z, s, rand(0, PI * 2), this.L.root); o.userData.static = true; if (this.cfg?.leaf) leafPaint(o, this.cfg.leaf); if (region) darken(regionMats(this.L, region), o);
  const sz = bbox(o).getSize(V()), k = /Tree/.test(name) ? 0.13 : 0.4; this.L.box(x, y + sz.y * (k > 0.2 ? 0.45 : 0.3), z, Math.max(0.45, sz.x * k), sz.y * (k > 0.2 ? 0.45 : 0.3), Math.max(0.45, sz.z * k));
  if (k < 0.2) this.L.box(x, y + sz.y * 0.74, z, sz.x * 0.36, sz.y * 0.24, sz.z * 0.36); // the leaves: you can stand on top of a tree
  return o;
};
story.forestRing = function (cx, cz, w, d, y, n, region) {
  for (let k = 0; k < n; k++) {
    const side = k % 4, f = rand(0.05, 0.95), x = side < 2 ? cx - w / 2 + f * w : cx + (side === 2 ? -1 : 1) * (w / 2 - rand(1, 4)), z = side < 2 ? cz + (side ? 1 : -1) * (d / 2 - rand(1, 4)) : cz - d / 2 + f * d;
    this.tree(pick(['Tree', 'Tree', 'Tree_Fruit', 'Bush', 'Rock_1', 'Rock_2']), x, y, z, rand(0.7, 1.2), region);
  }
};
CHAPTERS[2] = {
  title: S('Chapter 2: The Forest', 'الفصل 2: الغابة'), darkAmt: 0.85,
  spawn() { return { x: 0, y: 0, z: 18, facing: PI }; },
  missions: [
    { id: 'grove', main: true, region: 'grove', reward: 150, name: S('Wake the Old Grove', 'صحّي الغابة القديمة'), desc: S('Break the 4 dark crystals among the trees.', 'اكسر بلّورات الظلام الأربعة وسط الشجر.'),
      prog() { return S('Crystals: ', 'البلّورات: ') + this.crystals.filter((c) => c.region === 'grove' && c.dead).length + ' / 4'; }, where() { return this.closest(this.crystals, (c) => c.region === 'grove' && !c.dead); } },
    { id: 'river', main: true, region: 'river', reward: 180, name: S('Cross the Dark River', 'اعبر النهر المظلم'), desc: S('Ride the moving logs over the river and grab the star on the waterfall cliff.', 'اركب الجذوع اللي بتتحرك فوق النهر وخد النجمة اللي فوق جرف الشلال.'), where() { return this.cliffStar; } },
    { id: 'village', main: true, region: 'village', reward: 180, name: S('The Lost Villagers', 'أهل القرية التايهين'), desc: S('Find the 5 lost spirits of the tree village (west).', 'لاقي الأرواح الخمسة التايهة بتاعة قرية الشجر (غرب).'),
      prog() { return S('Found: ', 'لقيت: ') + (this.lostFound || 0) + ' / 5'; }, where() { const l = this.lost?.find((x) => !x.taken); return l ? l.o.position : null; } },
    { id: 'mush', main: true, region: 'mush', reward: 220, name: S('The Mushroom Brute', 'وحش الفطر'), desc: S('In the mushroom valley (east), free the giant mushroom monster.', 'في وادي الفطر (شرق)، حرّر وحش الفطر العملاق.'), where() { return this.mushHome; } },
    { id: 'fruit', reward: 120, name: S('Forest treats', 'خيرات الغابة'), desc: S('Collect 30 stars in the forest.', 'اجمع 30 نجمة في الغابة.'), prog() { return '⭐ ' + Math.min(30, this.L.coins.filter((c) => c.taken).length) + ' / 30'; }, where() { const c = this.L.coins.find((x) => !x.taken); return c || null; } },
    { id: 'spirits', reward: 120, name: S('Spirit friends', 'أصحاب الأرواح'), desc: S('Free 10 spirits from monsters.', 'حرّر 10 أرواح من الوحوش.'), prog() { return S('Spirits: ', 'الأرواح: ') + Math.min(10, this.freed || 0) + ' / 10'; }, where() { const b = this.closest(this.blobs, (x) => !x.dead); return b ? b.pos : null; } },
    { id: 'boss', hidden: true, show() { return this.bossOpen; }, name: S('The heart of the forest', 'قلب الغابة'), desc: S('The forest king waits for you in the north.', 'ملك الغابة مستنيك في الشمال.'), where() { return this.throne; } },
  ],
  build(L) {
    const T = 6 * this.u; this.T = T; this.skin = 'grass';
    // the old grove (start)
    this.island(-3 * T, -3 * T, 6, 6, 0, { region: 'grove', colors: ['green', 'green'] });
    this.island(-T, 3 * T, 2, 1, 0, { colors: ['green', 'yellow'] }); // where you arrive (clean)
    this.forestRing(0, 0, 6 * T, 6 * T, 0, 34, 'grove');
    for (let k = 0; k < 10; k++) this.tree(pick(['Tree', 'Tree_Fruit', 'Bush']), rand(-2.2, 2.2) * T, 0, rand(-2.2, 2.2) * T, rand(0.6, 1), 'grove');
    [[-1.8, -1.6], [1.9, -1.2], [-1.5, 1.8], [1.6, 1.9]].forEach(([x, z]) => this.crystal(x * T, 0, z * T, 'grove'));
    for (let k = 0; k < 6; k++) this.blobs.push(new DarkBlob(L, pick(['k/pet-Mushnub', 'k/pet-Cactoro', 'k/pet-GreenBlob']), rand(-2.4, 2.4) * T, 0, rand(-2.4, 2.4) * T, { region: 'grove' }));
    for (let k = 0; k < 10; k++) L.coin(rand(-2.5, 2.5) * T, 1, rand(-2.5, 2.5) * T);
    this.flag(-2 * T, 0, 2.6 * T, 'green');
    // the dark river (north): a log bridge, moving logs, then the river bank with the waterfall cliff
    this.bridge(-1.5 * T, -3 * T, -1.5 * T, -4.2 * T, 0, { region: 'river' });
    for (let k = 0; k < 3; k++) L.mover(-1.5 * T + (k % 2 ? 4 : -4), 0.3, -(4.8 + k * 0.75) * T, { axis: 'x', amp: 6, sp: 0.7 + k * 0.15 });
    this.island(-3 * T, -11 * T, 6, 4, 0, { region: 'river', colors: ['green', 'blue'] });
    this.forestRing(0, -9 * T, 6 * T, 4 * T, 0, 18, 'river');
    for (let k = 0; k < 5; k++) this.blobs.push(new DarkBlob(L, pick(['k/pet-Fish', 'k/pet-Mushnub', 'k/pet-Birb']), rand(-2.4, 2.4) * T, 0, -(8 + rand(-1.4, 1.4)) * T, { region: 'river' }));
    // the waterfall cliff: steps up with springs
    { const cx = 2 * T, cz = -9.5 * T; for (let i = 0; i < 6; i++) this.kk(i % 2 ? 'platform_4x4x1_green' : 'platform_4x4x1_blue', cx + (i % 2 ? 4 : -4), 1.9 * (i + 1) - this.u, cz - i * 2.2, 0, { region: 'river' });
      L.spring(cx - 4, cz + 3, 0, 20); this.island(cx - 0.5 * T, cz - 2.2 * T, 1, 1, 13.4, { region: 'river', colors: ['blue', 'green'] });
      this.cliffStar = { x: cx, y: 13.4, z: cz - 1.7 * T }; this.cliffStarO = place('kk/star_yellow', cx, 15, cz - 1.7 * T, KS() * 3, 0, L.root);
      this.triggers.push({ x: cx, z: cz - 1.7 * T, y: 13.4, r: 2.8, fn() { this.cliffStarO.visible = false; fx.confetti(V(cx, 15, cz - 1.7 * T), 140); this.complete('river'); } }); }
    this.flag(-2.4 * T, 0, -7.4 * T, 'blue');
    // the tree village (west), with 5 lost spirits
    { const vx = -10 * T; this.bridge(-3 * T, 0, -4 * T, 0, 0, { region: 'village' }); this.island(vx, -3 * T, 6, 6, 0, { region: 'village', colors: ['green', 'yellow'] });
      this.forestRing(vx + 3 * T, 0, 6 * T, 6 * T, 0, 24, 'village');
      for (const [hx, hz, n] of [[-1.5, -1.5, 'structure_A'], [1.6, -1.2, 'structure_B'], [-1.2, 1.7, 'structure_C'], [1.5, 1.6, 'structure_A']]) this.kk(n, vx + 3 * T + hx * T, 0, hz * T, rand(0, PI), { region: 'village' });
      this.lost = [[-2.3, -2.4], [2.5, -2.1], [0.2, 0.1], [-2.4, 2.4], [2.4, 2.5]].map(([x, z], i) => { this.spawnSpirit(BLOBS[(i + 2) % BLOBS.length], vx + 3 * T + x * T, 0.6, z * T); const sp = this.spirits[this.spirits.length - 1]; sp.lost = true; sp.o.scale.setScalar(0.5); return sp; });
      for (let k = 0; k < 5; k++) this.blobs.push(new DarkBlob(L, pick(BLOBS), vx + 3 * T + rand(-2.4, 2.4) * T, 0, rand(-2.4, 2.4) * T, { region: 'village' }));
      for (let k = 0; k < 10; k++) L.coin(vx + 3 * T + rand(-2.5, 2.5) * T, 1, rand(-2.5, 2.5) * T); }
    // the mushroom valley (east), home of the Mushroom Brute
    { const mx = 4 * T; this.bridge(3 * T, 0, mx, 0, 0, { region: 'mush' }); this.island(mx, -4 * T, 7, 8, 0, { region: 'mush', colors: ['green', 'blue'] });
      this.forestRing(mx + 3.5 * T, 0, 7 * T, 8 * T, 0, 22, 'mush');
      for (let k = 0; k < 7; k++) this.blobs.push(new DarkBlob(L, 'k/pet-Mushnub', mx + rand(0.6, 6.4) * T, 0, rand(-3.4, 3.4) * T, { region: 'mush' }));
      this.mushHome = { x: mx + 3.5 * T, y: 0, z: 0 }; this.mushBoss = null;
      for (let k = 0; k < 10; k++) L.coin(mx + rand(0.5, 6.5) * T, 1, rand(-3.5, 3.5) * T);
      this.triggers.push({ x: mx + 3.5 * T, z: 0, r: 20, fn() { if (this.isDone('mush')) return; const h = this.mushHome; this.boss = new FrogBoss(this, h.x, 0, h.z, { model: 'MushroomKing', hp: 6, s: 1.8, minion: 'k/pet-Mushnub', region: 'mush', onDown(b) { this.later(1.6, () => { this.say([[S('Mushroom Brute', 'وحش الفطر'), S('My head... it feels light again. Thank you, little one!', 'راسي... رجعت خفيفة تاني. شكرًا يا صغير!')]]); this.complete('mush'); this.boss = null; }); } });
        this.say([[S('Mushroom Brute', 'وحش الفطر'), S('BOOOM! Nobody passes my valley!', 'بووووم! محدش يعدّي من الوادي بتاعي!')], [MIRA() + ' 📻', S('Same trick as the frog: dodge the jump, hit it while it is dizzy!', 'نفس حيلة الضفدع: اتفادى النطّة واضربه وهو دايخ!')]]); } }); }
    // the heart of the forest (far north): the king's throne, locked until the main missions are done
    { const tz = -15 * T; this.bridge(0, -11 * T, 0, tz + 2.5 * T, 0, { region: 'heart' }); this.island(-2.5 * T, tz - 2.5 * T, 5, 5, 0, { region: 'heart', colors: ['green', 'yellow'] });
      this.forestRing(0, tz, 5 * T, 5 * T, 0, 20, 'heart');
      this.throne = { x: 0, y: 0, z: tz - 1.2 * T };
      this.kk('platform_4x4x2_green', 0, 0, tz - 1.6 * T, 0, { region: 'heart' }); this.kk('pillar_2x2x4', -6, 0, tz - 1.6 * T, 0, { region: 'heart' }); this.kk('pillar_2x2x4', 6, 0, tz - 1.6 * T, 0, { region: 'heart' });
      this.tribal = SkeletonUtils.clone(M['mon/Tribal'].scene); this.tribal.scale.setScalar(1.25); this.tribal.position.set(0, 3.2, tz - 1.6 * T); this.tribal.rotation.y = 0; L.root.add(this.tribal);
      this.tribalMix = new THREE.AnimationMixer(this.tribal); this.tribalPlay = (n, once) => { const c = M['mon/Tribal'].animations.find((a) => a.name === n); if (!c) return; this.tribalMix.stopAllAction(); const a = this.tribalMix.clipAction(c); if (once) { a.setLoop(THREE.LoopOnce, 1); a.clampWhenFinished = true; } a.reset().play(); }; this.tribalPlay('Idle');
      { this.bossGate = this.kk('barrier_4x1x4_red', 0, 0, tz + 2.4 * T, 0, { solid: false, dyn: true }); const bb = bbox(this.bossGate).getSize(V()); this.bossGate.scale.x *= 3 * T / bb.x; this.bossGate.userData.body = L.box(0, 3, tz + 2.4 * T, 1.5 * T, 3, 0.6); }
      this.arch('arch_tall_green', 0, 0, tz + 2.5 * T, 0, 'heart'); }
    this.onCrystal = (c) => { if (c.region === 'grove' && this.crystals.filter((x) => x.region === 'grove').every((x) => x.dead)) this.complete('grove'); };
    this.onSpirit = (sp) => { if (sp.lost) { this.lostFound = (this.lostFound || 0) + 1; toast(S('A villager found!', 'لقيت واحد من أهل القرية!'), 1.6); if (this.lostFound >= 5) this.complete('village'); return; } this.freed = (this.freed || 0) + 1; if (this.freed >= 10) this.complete('spirits'); };
    this.cp = null;
    this.say([[MIRA() + ' 📻', S('Bolt, can you hear me? This is the Forest. The darkness made all the trees sick.', 'بولت، سامعني؟ دي الغابة. الظلام عيّا كل الشجر.')], [MIRA() + ' 📻', S('Clean it and find its king. They say he lives in the heart of the forest, up north. Pick a mission from 📜!', 'نضّفها ولاقي ملكها. بيقولوا ساكن في قلب الغابة في الشمال. اختار مهمة من 📜!')]]);
  },
  openBoss() {
    if (this.bossOpen) return; this.bossOpen = true; const g = this.bossGate; g.visible = false; g.userData.body.collisionResponse = false; g.userData.body.position.y = -60;
    this.missionId = 'boss'; this.refreshTrack(); toast(S('The path to the heart of the forest is open!', 'الطريق لقلب الغابة اتفتح!'), 3); sfx.win();
    const th = this.throne; this.triggers.push({ x: th.x, z: th.z + 1.2 * this.T, r: 10, fn() { tribalScene.call(this); } });
  },
  hint() { const m = this.ch.missions.find((x) => x.main && !this.isDone(x.id)) || (this.bossOpen && !this.isDone('boss') && this.mission('boss')); return m?.where?.call(this) || null; },
  update(dt) { this.tribalMix?.update(dt); if (this.scene) this.scene.update.call(this, dt); if (!this.isDone('fruit') && this.L.coins.filter((c) => c.taken).length >= 30) this.complete('fruit'); },
};
// the big moment: the only real king, the Dark King, and Bolt's first transformation
function tribalScene() {
  if (this.scene) return; this.send('sc', {}); const T = this.T, th = this.throne, p = G.player, tb = this.tribal;
  for (const r of this.locals()) { r.body.velocity.set(0, 0, 0); }
  this.talkQ.length = 0; this.talking = null; $('cine') && ($('cine').hidden = false);
  this.shot(V(th.x + 9, 7, th.z + 13), V(th.x, 4, th.z));
  this.say([[TRIBAL(), S('So you are Bolt... I knew you would come.', 'إنت بولت... كنت عارف إنك هتيجي.')], [TRIBAL(), S('Listen well: the other kings you meet... they are not what they seem.', 'اسمعني كويس: الملوك التانيين اللي هتقابلهم... مش زي ما هيبانوا.')], [TRIBAL(), S('I am the only one who... ugh! The dark magic inside me...', 'أنا الوحيد اللي... آه! السحر الشرير اللي جوايا...')]]);
  const sc = { t: 0, step: 0 }; this.scene = sc;
  sc.update = function (dt) {
    sc.t += dt; const P = G.player?.pos || V();
    for (const r of this.locals()) { r.input.x = r.input.z = 0; }
    if (sc.step === 0 && sc.t > 9) { sc.step = 1; this.tribalPlay('HitReact', true); G.shake = 0.6; for (let k = 0; k < 40; k++) puffs.emit({ pos: V(tb.position.x + rand(-1, 1), tb.position.y + rand(1, 3), tb.position.z + rand(-1, 1)), vel: V(rand(-2, 2), rand(1, 4), rand(-2, 2)), life: 1.4, size: 0.4, drag: 1, color: pick([0x111111, 0x2a0a18, 0xff2244]) }); }
    if (sc.step === 1 && sc.t > 11) { sc.step = 2; this.tribalPlay('Death', true); sfx.lose?.();
      // the Dark King: a cloud of shadow with red eyes
      const g = new THREE.Group(); for (let k = 0; k < 9; k++) { const m = new THREE.Mesh(new THREE.SphereGeometry(rand(1.2, 2.2), 12, 10), new THREE.MeshStandardMaterial({ color: 0x07040c, emissive: 0x1a0420, roughness: 1 })); m.position.set(rand(-2.5, 2.5), rand(-1.2, 1.2), rand(-1, 1)); g.add(m); }
      for (const ex of [-0.9, 0.9]) { const e = new THREE.Mesh(new THREE.SphereGeometry(0.32, 12, 10), new THREE.MeshBasicMaterial({ color: 0xff1020 })); e.position.set(ex, 0.4, 2.1); g.add(e); }
      g.position.set(th.x, 13, th.z - 4); this.L.root.add(g); sc.dk = g; G.shake = 0.8;
      this.say([[DK(), S('Ha ha ha... the little delivery boy. You brought my darkness all the way here!', 'ها ها ها... صبي التوصيل الصغير. إنت اللي جبت الظلام بتاعي لحد هنا!')], [DK(), S('That king talked too much. And you... are next!', 'الملك ده اتكلم كتير. وإنت... الدور عليك!')]]);
      this.shot(V(P.x + 6, P.y + 5, P.z + 10), V(th.x, 8, th.z)); }
    if (sc.dk) { sc.dk.rotation.y = Math.sin(sc.t) * 0.3; sc.dk.position.y = 13 + Math.sin(sc.t * 1.6) * 0.5; if (Math.random() < 0.5) puffs.emit({ pos: sc.dk.position.clone().add(V(rand(-3, 3), rand(-2, 2), rand(-2, 2))), vel: V(rand(-1, 1), rand(-1, 0.5), rand(-1, 1)), life: 1.2, size: 0.5, drag: 1, color: pick([0x07040c, 0x2a0a18]) }); }
    // the dark beam, and the king's spirit jumping in front of Bolt
    if (sc.step === 2 && sc.t > 19) { sc.step = 3;
      const ghost = SkeletonUtils.clone(M['mon/Tribal'].scene); ghost.traverse((o) => { if (o.isMesh) o.material = new THREE.MeshBasicMaterial({ color: 0xbfe8ff, transparent: true, opacity: 0.7, blending: THREE.AdditiveBlending, depthWrite: false }); });
      ghost.scale.setScalar(1.0); ghost.position.copy(tb.position); this.L.root.add(ghost); sc.ghost = ghost; }
    if (sc.step >= 3 && sc.ghost && sc.step < 5) { const want = V(P.x + (sc.dk.position.x - P.x) * 0.2, P.y + 1, P.z + (sc.dk.position.z - P.z) * 0.2); sc.ghost.position.lerp(want, 1 - Math.exp(-3 * dt)); }
    if (sc.step === 3 && sc.t > 20.2) { sc.step = 4;
      const from = sc.dk.position.clone(), to = sc.ghost.position.clone(), len = from.distanceTo(to);
      const beam = new THREE.Mesh(new THREE.CylinderGeometry(0.35, 0.35, len, 10, 1, true), new THREE.MeshBasicMaterial({ color: 0xff1838, transparent: true, opacity: 0.9, blending: THREE.AdditiveBlending, depthWrite: false }));
      beam.position.copy(from).lerp(to, 0.5); beam.quaternion.setFromUnitVectors(V(0, 1, 0), to.clone().sub(from).normalize()); this.L.root.add(beam); sc.beam = beam; G.shake = 1; sfx.boom?.(); }
    if (sc.step === 4 && sc.t > 21.4) { sc.step = 5; sc.beam.removeFromParent(); fx.burst(sc.ghost.position.clone(), 0xbfe8ff, 80, 12); fx.confetti(sc.ghost.position.clone(), 120); sc.ghost.removeFromParent(); sc.ghost = null; G.shake = 1.2; sfx.win();
      this.say([[TRIBAL() + ' ✨', S('Bolt... the forest... is yours now. Be strong...', 'بولت... الغابة... أمانة معاك. خليك قوي...')]]); }
    // Bolt Zero!
    if (sc.step === 5 && sc.t > 25) { sc.step = 6; st().zero = true; persist();
      this.shot(V(P.x + 3.2, P.y + 2, P.z + 4.5), V(P.x, P.y + 1.2, P.z));
      for (const r of this.locals()) { r.anger = 1; r.tryStorm(); fx.burst(V(r.pos.x, r.pos.y + 1, r.pos.z), 0xc58cff, 90, 14); }
      for (let k = 0; k < 120; k++) puffs.emit({ pos: V(P.x, P.y + 1, P.z), vel: V(rand(-9, 9), rand(2, 12), rand(-9, 9)), life: 1.2, size: 0.18, drag: 1.2, color: pick([0xc58cff, 0xffffff, 0x8f5bff]) });
      G.shake = 1.4; this.say([[S('Bolt', 'بولت'), S('...No. I will not let you hurt anyone else!', '...لأ. مش هسيبك تأذي حد تاني!')], [DK(), S('What?! That light... Grrr. We will meet again, little courier!', 'إيه؟! النور ده... جرررر. هنتقابل تاني يا موصّل يا صغير!')]]); }
    if (sc.step === 6 && sc.dk) { sc.dk.position.y += dt * (sc.t > 30 ? 9 : 0); sc.dk.scale.multiplyScalar(sc.t > 30 ? 1 - dt * 0.8 : 1); }
    if (sc.step === 6 && sc.t > 33) { sc.step = 7; sc.dk.removeFromParent(); sc.dk = null; this.shot(null); $('cine') && ($('cine').hidden = true);
      for (const r of Object.keys(this.L.regions)) this.cleanse(r); fx.confetti(V(P.x, P.y + 3, P.z), 200);
      G.banner?.(S('You are BOLT ZERO now!', 'إنت بقيت بولت زيرو!'), true);
      this.say([[MIRA() + ' 📻', S('Bolt! The whole forest is green again! And you... you are purple and full of lightning!', 'بولت! الغابة كلها رجعت خضرا! وإنت... بقيت بنفسجي ومليان كهربا!')], [MIRA() + ' 📻', S('Press the lightning button (or T) to become Bolt Zero for a short time. Hit to shoot energy balls!', 'دوس زرار الكهربا (أو T) عشان تبقى بولت زيرو لوقت قصير. اضرب عشان تطلق كرات طاقة!')]]);
      this.dropPiece(V(th.x - 3, 0, th.z + 6)); this.scene = null; }
  };
}

// ---------------------------------------------------------------- chapters 3 to 6: themed open worlds built from one plan
// gifts from the kings (they all look kind... but only the forest king was real)
story.playerSpeed = function () { const s = st(); let k = 1; if (this.dizzyT > 0) k *= 0.98; if (this.giftsFaded) k *= 1 - 0.03 * (s.gifts?.length || 0); return k; };
const GIFT = { ice: S('Frost fists: your hits freeze monsters', 'قبضة التلج: ضرباتك بتجمّد الوحوش'), sword: S('Toy sword: longer, stronger hits', 'سيف اللعب: ضربات أطول وأقوى'), ship: S('Flying ship: it can take you to space', 'السفينة الطايرة: بتوصلك للفضاء'), suit: S('Space suit: you can breathe in the Dark Country', 'لبس الفضاء: تقدر تتنفس في دولة الظلام') };
story.hasGift = (g) => !st().giftsGone && (st().gifts || []).includes(g);
function themed(cfg) {
  return {
    title: cfg.title, darkAmt: 0.85,
    spawn() { return { x: 0, y: 0, z: 3 * 9.6, facing: PI }; },
    missions: cfg.missions,
    build(L) {
      const T = 6 * this.u; this.T = T; this.cfg = cfg; const C = cfg.colors; this.skin = cfg.floor || null; this.bridgeSkin = cfg.bridge || null;
      if (cfg.sky) { TIMES['sky' + cfg.n] = { ...TIMES.storyNight, ...cfg.sky }; applyTime('sky' + cfg.n); }
      this.island(-3.5 * T, -3.5 * T, 7, 7, 0, { region: 'hub', colors: C });
      this.island(-T, 3.5 * T, 2, 1, 0, { colors: C });
      this.ring(0, 0, 7 * T, 7 * T, 0, 26, 'hub');
      this.places = {};
      cfg.regions.forEach((rg) => {
        const a = rg.a, R = rg.r * T, cx = Math.sin(a) * R, cz = -Math.cos(a) * R, nw = rg.w || 6, nd = rg.d || 6, w = nw * T, d = nd * T, y = rg.y || 0;
        this.island(cx - w / 2, cz - d / 2, nw, nd, y, { region: rg.id, colors: rg.colors || C, skin: rg.floor });
        const hx = Math.sin(a) * 3.5 * T, hz = -Math.cos(a) * 3.5 * T, ex = cx - Math.sin(a) * Math.min(w, d) / 2, ez = cz + Math.cos(a) * Math.min(w, d) / 2;
        this.bridge(hx, hz, ex, ez, Math.min(y, 0), { region: rg.id });
        // cracking ice: pieces of this bridge sink for a moment when you step on them
        if (rg.crack) for (let k = 1; k < 4; k++) { const f = k / 4; L.mover(hx + (ex - hx) * f, y - 0.2, hz + (ez - hz) * f, { axis: 'y', amp: 0.9, sp: 1.3 + k * 0.2 }); }
        const P = this.places[rg.id] = { x: cx, y, z: cz, w, d };
        this.ring(cx, cz, w, d, y, rg.decor ?? 24, rg.id);
        if (rg.crystals) for (let k = 0; k < rg.crystals; k++) { const aa = k / rg.crystals * PI * 2; this.crystal(cx + Math.cos(aa) * w * 0.3, y, cz + Math.sin(aa) * d * 0.3, rg.id); }
        if (rg.blobs) for (let k = 0; k < rg.blobs; k++) this.blobs.push(new DarkBlob(L, pick(cfg.blobs || BLOBS), cx + rand(-0.38, 0.38) * w, y, cz + rand(-0.38, 0.38) * d, { region: rg.id }));
        if (rg.lost) { P.lost = []; for (let k = 0; k < rg.lost; k++) { this.spawnSpirit(pick(BLOBS), cx + rand(-0.4, 0.4) * w, y + 0.6, cz + rand(-0.4, 0.4) * d); const sp = this.spirits[this.spirits.length - 1]; sp.lost = rg.id; sp.o.scale.setScalar(0.5); P.lost.push(sp); } }
        if (rg.tower) { let last; for (let k = 0; k < rg.tower; k++) { const aa = k * 0.72, x = cx + Math.cos(aa) * 8, z = cz + Math.sin(aa) * 8, yy = y + 1.9 * (k + 1); this.kk('platform_4x4x1_' + C[k % 2], x, yy - this.u, z, -aa, { region: rg.id }); if (k % 5 === 4) L.coin(x, yy + 1.2, z); last = { x, y: yy, z, aa }; }
          this.kk('pillar_2x2x8', cx, y, cz, 0, { region: rg.id }); this.kk('pillar_2x2x8', cx, y + 12.8, cz, 0, { region: rg.id });
          const ox = cx + Math.cos(last.aa + 0.72) * 8, oz = cz + Math.sin(last.aa + 0.72) * 8, ty = last.y + 1.9; this.island(ox - 0.5 * T, oz - 0.5 * T, 1, 1, ty, { region: rg.id, colors: C });
          P.star = { x: ox, y: ty, z: oz }; P.starO = place('kk/star_yellow', ox, ty + 1.6, oz, KS() * 3, 0, L.root);
          this.triggers.push({ x: ox, z: oz, y: ty, r: 2.6, fn() { P.starO.visible = false; fx.confetti(V(ox, ty + 2, oz), 140); this.complete(rg.id); } }); }
        if (rg.hoops) { P.hoops = []; for (let k = 0; k < rg.hoops; k++) { const aa = k / rg.hoops * PI * 2, x = cx + Math.cos(aa) * w * 0.33, z = cz + Math.sin(aa) * d * 0.33, hy = y + 3 + (k % 3) * 2; const o = place('kk/hoop_' + C[0], x, hy - 1.5, z, KS() * 2.2, aa + PI / 2, L.root); this.hoopSolid(o, aa + PI); P.hoops.push({ o, x, y: hy, z }); if (k % 2 === 0) L.spring(x - Math.sin(aa) * 6, z + Math.cos(aa) * 6, y, 22); } P.hoopN = 0; }
        if (rg.mini) { const M0 = rg.mini; this.triggers.push({ x: cx, z: cz, r: 18, fn() { if (this.isDone(rg.id) || this.boss) return; this.boss = new FrogBoss(this, cx, y, cz, { model: M0.model, hp: M0.hp || 6, s: M0.s || 1.8, region: rg.id, onDown() { this.later(1.6, () => { this.say([[M0.name, M0.thanks]]); this.complete(rg.id); this.boss = null; }); } }); this.say(M0.lines); } }); }
        rg.extra?.call(this, L, P, rg);
        for (let k = 0; k < 7; k++) L.coin(cx + rand(-0.4, 0.4) * w, y + 1, cz + rand(-0.4, 0.4) * d);
        this.flag(cx + w * 0.38, y, cz + d * 0.38, C[0]);
      });
      // the boss arena (north), locked
      const az = -cfg.bossR * T; this.bridge(0, -3.5 * T, 0, az + 3 * T, 0, { region: 'arena' });
      this.island(-3.5 * T, az - 3.5 * T, 7, 7, 0, { region: 'arena', colors: C }); this.ring(0, az, 7 * T, 7 * T, 0, 26, 'arena');
      cfg.arena?.call(this, L, 0, az);
      { this.bossGate = this.kk('barrier_4x1x4_red', 0, 0, az + 3.6 * T, 0, { solid: false, dyn: true }); const bb = bbox(this.bossGate).getSize(V()); this.bossGate.scale.x *= 2 * T / bb.x; this.bossGate.userData.body = L.box(0, 3, az + 3.6 * T, T, 3, 0.6); }
      this.arch('arch_tall_' + C[0], 0, 0, az + 3.65 * T, 0, 'arena');
      this.bossHome = { x: 0, y: 0, z: az };
      for (let k = 0; k < 5; k++) this.blobs.push(new DarkBlob(L, pick(cfg.blobs || BLOBS), rand(-2.5, 2.5) * T, 0, rand(-2.5, 2.5) * T, { region: 'hub' }));
      for (let k = 0; k < 12; k++) L.coin(rand(-3, 3) * T, 1, rand(-3, 3) * T);
      this.onCrystal = (c) => { const rg = cfg.regions.find((r) => r.id === c.region); if (rg?.crystals && this.crystals.filter((x) => x.region === c.region).every((x) => x.dead)) this.complete(c.region); };
      this.onSpirit = (sp) => { if (sp.lost) { const P = this.places[sp.lost]; P.found = (P.found || 0) + 1; toast(S('Found one!', 'لقيت واحد!'), 1.4); if (P.found >= P.lost.length) this.complete(sp.lost); return; } this.freed = (this.freed || 0) + 1; if (this.freed >= 10) this.complete('spirits'); };
      cfg.build?.call(this, L);
      this.say(cfg.intro);
    },
    openBoss() {
      if (this.bossOpen) return; this.bossOpen = true; const g = this.bossGate; g.visible = false; g.userData.body.collisionResponse = false; g.userData.body.position.y = -60;
      this.missionId = 'boss'; this.refreshTrack(); toast(S('The boss gate is open!', 'بوابة الزعيم اتفتحت!'), 3); sfx.win();
      const h = this.bossHome, B = cfg.boss;
      this.triggers.push({ x: h.x, z: h.z, r: 24, fn() {
        if (this.boss) return; this.boss = new FrogBoss(this, h.x, 0, h.z, { model: B.model, hp: B.hp || 8, s: B.s || 1.9, onDown: B.onDown }); this.boss.state = 'sleep';
        // a little scene: the king shows up
        this.talkQ.length = 0; this.talking = null; this.shot(V(h.x + 9, 6, h.z + 12), V(h.x, 3, h.z)); fx.burst(V(h.x, 3, h.z), 0x220011, 60, 10); G.shake = 0.8;
        this.say(B.lines); this.later(5, () => { this.shot(null); this.boss.state = 'wait'; this.boss.t = 0; });
      } });
    },
    hint() { const m = this.ch.missions.find((x) => x.main && !this.isDone(x.id)) || (this.bossOpen && !this.isDone('boss') && this.mission('boss')); return m?.where?.call(this) || null; },
    update(dt) {
      for (const [id, P] of Object.entries(this.places || {})) if (P.hoops && !this.isDone(id)) { const h = P.hoops[P.hoopN]; if (this.locals().some((r) => r.pos.distanceTo(V(h.x, h.y, h.z)) < 2.6)) { h.o.visible = false; sfx.coin(); fx.burst(V(h.x, h.y, h.z), 0x6fb0ff, 16, 6); P.hoopN++; if (P.hoopN >= P.hoops.length) this.complete(id); } }
      cfg.update?.call(this, dt);
    },
  };
}
// a ring of the world's own trees, rocks and props around a place (all solid)
story.ring = function (cx, cz, w, d, y, n, region) {
  const list = this.cfg?.props || ['Tree', 'Tree_Fruit', 'Bush', 'Rock_1', 'Rock_2'];
  for (let k = 0; k < n; k++) {
    const side = k % 4, f = rand(0.05, 0.95), x = side < 2 ? cx - w / 2 + f * w : cx + (side === 2 ? -1 : 1) * (w / 2 - rand(1, 4)), z = side < 2 ? cz + (side ? 1 : -1) * (d / 2 - rand(1, 4)) : cz - d / 2 + f * d;
    const name = pick(list);
    if (name.startsWith('kk/')) this.kk(name.slice(3), x, y, z, rand(0, PI * 2), { region }); else if (name.startsWith('k/')) { const n0 = this.L.bodies.length, o = this.L.model(name, x, y, z, rand(2.2, 3.2), rand(0, PI * 2)); if (this.L.bodies.length === n0) this.L.solidFor(o); o.userData.static = true; if (region) darken(regionMats(this.L, region), o); } else this.tree(name, x, y, z, rand(0.7, 1.2), region);
  }
};
// a region mission in the plan: what it asks, where it points
const RM = (id, kind, name, desc, extra = {}) => ({ id, main: !extra.side, region: id, reward: extra.reward || 180, name, desc, ...(kind === 'crystals' ? { prog() { return S('Crystals: ', 'البلّورات: ') + this.crystals.filter((c) => c.region === id && c.dead).length + ' / ' + this.crystals.filter((c) => c.region === id).length; }, where() { return this.closest(this.crystals, (c) => c.region === id && !c.dead); } }
  : kind === 'lost' ? { prog() { const P = this.places[id]; return S('Found: ', 'لقيت: ') + (P.found || 0) + ' / ' + P.lost.length; }, where() { const P = this.places[id]; const l = P.lost.find((x) => !x.taken); return l ? l.o.position : P; } }
  : kind === 'star' ? { where() { return this.places[id].star; } }
  : kind === 'mini' ? { where() { return this.places[id]; } }
  : kind === 'hoops' ? { prog() { const P = this.places[id]; return S('Hoops: ', 'الحلقات: ') + P.hoopN + ' / ' + P.hoops.length; }, where() { const P = this.places[id]; return P.hoops[P.hoopN] || P; } }
  : kind === 'clear' ? { clearAll: true, prog() { const r = this.L.regions[id]; return S('Darkness left: ', 'الظلام الباقي: ') + (r ? r.left : 0); }, where() { const b = this.closest(this.blobs, (x) => x.region === id && !x.dead); return b ? b.pos : this.places[id]; } } : {}) });
const SPIRITS10 = { id: 'spirits', reward: 120, name: S('Spirit friends', 'أصحاب الأرواح'), desc: S('Free 10 spirits from monsters.', 'حرّر 10 أرواح من الوحوش.'), prog() { return S('Spirits: ', 'الأرواح: ') + Math.min(10, this.freed || 0) + ' / 10'; }, where() { const b = this.closest(this.blobs, (x) => !x.dead); return b ? b.pos : null; } };
const BOSSM = (name, desc) => ({ id: 'boss', hidden: true, show() { return this.bossOpen; }, name, desc, where() { return this.bossHome; } });
// the fake kings: they say thank you and give a gift (but it is a trick of the Dark King)
function fakeKing(name, gift, thanks) {
  return function (b) {
    this.later(1.6, () => {
      for (const r of Object.keys(this.L.regions)) this.cleanse(r);
      this.talkQ.length = 0; this.talking = null;
      this.say([[name, thanks], [name, S('Take this gift: ', 'خد الهدية دي: ') + GIFT[gift]]]);
      const s = st(); s.gifts ||= []; if (!s.gifts.includes(gift)) s.gifts.push(gift); persist();
      this.later(3, () => { G.banner?.(S('New power!', 'قوة جديدة!'), true); sfx.win(); this.dropPiece(b.pos); });
    });
  };
}
const MINI = (model, name, lines, thanks, hp = 6) => ({ model, name, lines, thanks, hp });
// Ice Land
CHAPTERS[3] = themed({
  n: 3, title: S('Chapter 3: Ice Land', 'الفصل 3: أرض الجليد'), colors: ['blue', 'blue'], floor: 'snow', bridge: 'ice', leaf: 0xeaf4fc, bossR: 15, blobs: ['k/pet-Birb', 'k/pet-Pigeon', 'k/pet-Dog', 'k/pet-GreenBlob'],
  sky: { top: 0x020a1a, mid: 0x0a2a4a, hor: 0x2a8ab0, low: 0x082040, fog: 0x0c2a40, rc: 0x7af0ff, aur: 2.4 }, props: ['Tree', 'Tree', 'Rock_1', 'Rock_2', 'Bush', 'k/block-snow-low-hexagon'],
  regions: [{ id: 'caves', a: -1.0, r: 13, crystals: 5, blobs: 6 }, { id: 'peak', a: 1.0, r: 13, tower: 18, blobs: 3 }, { id: 'lake', a: 1.95, r: 13, lost: 4, blobs: 4, crack: true, floor: 'ice' }, { id: 'den', a: -1.95, r: 13, blobs: 3, mini: MINI('Bunny', S('Snow Bunny', 'أرنب التلج'), [[S('Snow Bunny', 'أرنب التلج'), S('Hop hop! My snow, my rules!', 'هوب هوب! تلجي، قواعدي!')]], S('Hop... I feel warm again. Thank you!', 'هوب... حاسس بالدفا تاني. شكرًا!')) },
    { id: 'village', a: 2.75, r: 13, blobs: 8 }, { id: 'slide', a: -2.75, r: 13, hoops: 8, blobs: 2, floor: 'ice' }],
  missions: [RM('caves', 'crystals', S('The frozen caves', 'الكهوف المتجمدة'), S('Break the dark crystals in the caves.', 'اكسر بلّورات الظلام في الكهوف.')),
    RM('peak', 'star', S('Snow Peak', 'قمة التلج'), S('Climb the icy blocks to the star.', 'اطلع المكعبات المتلّجة لحد النجمة.')),
    RM('lake', 'lost', S('Lost on the lake', 'تايهين على البحيرة'), S('The lake is slippery and the bridge cracks! Find the 4 lost spirits.', 'البحيرة بتزحلق والكوبري بيتكسر! لاقي الأرواح الأربعة التايهة.')),
    RM('den', 'mini', S('The Snow Bunny', 'أرنب التلج'), S('Free the giant bunny in its den.', 'حرّر الأرنب العملاق في وكره.')),
    RM('village', 'clear', S('The frozen village', 'القرية المتجمدة'), S('Free every monster in the village.', 'حرّر كل الوحوش في القرية.')),
    RM('slide', 'hoops', S('Snowball slide', 'زحليقة كورة التلج'), S('Slide and fly through all the hoops.', 'اتزحلق وعدّي من كل الحلقات.'), { side: true, reward: 150 }), SPIRITS10,
    BOSSM(S('The Yeti King', 'ملك اليتي'), S('Free the Yeti in the north.', 'حرّر اليتي في الشمال.'))],
  intro: [[MIRA() + ' 📻', S('Brrr! Ice Land. The ice is slippery and the darkness froze everything.', 'بررر! أرض الجليد. الجليد بيزحلق والظلام جمّد كل حاجة.')], [MIRA() + ' 📻', S('Remember what the forest king said... be careful with the other kings.', 'افتكر ملك الغابة قال إيه... خلي بالك من الملوك التانيين.')]],
  update(dt) {
    if (Math.random() < dt * 34 && G.player) { const p = G.player.pos; puffs.emit({ pos: V(p.x + rand(-18, 18), p.y + rand(6, 13), p.z + rand(-18, 18)), vel: V(rand(-0.5, 0.5), -rand(1, 2), rand(-0.5, 0.5)), life: 4, size: 0.12, drag: 0.2, color: 0xffffff }); }
    for (const r of this.locals()) for (const id of ['lake', 'slide']) { const P = this.places[id]; if (Math.abs(r.pos.x - P.x) < P.w / 2 && Math.abs(r.pos.z - P.z) < P.d / 2 && r.grounded) r.slipT = Math.max(r.slipT || 0, 0.3); }
  },
  boss: { model: 'Yeti', hp: 8, s: 2, lines: [[S('Yeti King', 'ملك اليتي'), S('ROAAAR! Who dares climb my mountain?', 'رووووار! مين اللي يجرؤ يطلع جبلي؟')]], onDown: fakeKing(S('Yeti King', 'ملك اليتي'), 'ice', S('Oh... thank you, little hero. The darkness is gone from my heart.', 'آه... شكرًا يا بطل يا صغير. الظلام خرج من قلبي.')) },
});
// The Castle
CHAPTERS[4] = themed({
  n: 4, title: S('Chapter 4: The Castle', 'الفصل 4: القلعة'), colors: ['red', 'yellow'], floor: 'stone', bossR: 15, blobs: ['k/pet-Cat', 'k/pet-Dog', 'k/pet-Cactoro', 'k/pet-PinkBlob'],
  sky: { top: 0x12030e, mid: 0x3a0a30, hor: 0xb04a6a, low: 0x2a0820, fog: 0x2a0a22, rc: 0xffc04a, aur: 1.8 }, props: ['k/bannerTowerRed', 'k/bannerTowerGreen', 'Rock_1', 'Tree', 'kk/pillar_2x2x4', 'kk/barrier_2x1x2_red'],
  regions: [{ id: 'walls', a: -1.0, r: 13, crystals: 5, blobs: 6 }, { id: 'keep', a: 1.0, r: 13, tower: 20, blobs: 3 }, { id: 'yard', a: 1.95, r: 13, blobs: 9, floor: 'grass', extra(L, P) { for (let k = 0; k < 3; k++) L.cannon(P.x - P.w / 2 + 4, P.z - P.d / 3 + k * P.d / 3, P.y, 1, 0, 2.6, k * 0.8, 15); } },
    { id: 'dungeon', a: -1.95, r: 13, blobs: 3, mini: MINI('Ninja', S('Shadow Knight', 'فارس الظل'), [[S('Shadow Knight', 'فارس الظل'), S('...You shall not pass.', '...مش هتعدّي.')]], S('...I was lost in the dark. Thank you.', '...كنت تايه في الظلام. شكرًا.')) },
    { id: 'gate', a: 2.75, r: 13, lost: 4, blobs: 3, extra(L, P) { for (let k = 0; k < 3; k++) L.mover(P.x + (k - 1) * 9, P.y + 2, P.z, { axis: 'y', amp: 2.2, sp: 0.8 + k * 0.2 }); } }, { id: 'moat', a: -2.75, r: 13, hoops: 8, blobs: 2 }],
  missions: [RM('walls', 'crystals', S('Dark walls', 'الأسوار المظلمة'), S('Break the dark crystals on the walls.', 'اكسر بلّورات الظلام على الأسوار.')),
    RM('keep', 'star', S('The high keep', 'البرج العالي'), S('Climb the keep to the star at the top.', 'اطلع البرج لحد النجمة اللي فوق.')),
    RM('yard', 'clear', S('The cannon yard', 'ساحة المدافع'), S('Dodge the soft cannon balls and free every monster.', 'اتفادى كور المدافع الطرية وحرّر كل الوحوش.')),
    RM('dungeon', 'mini', S('The Shadow Knight', 'فارس الظل'), S('Free the knight in the dungeon.', 'حرّر الفارس في السجن.')),
    RM('gate', 'lost', S('The moving gate', 'البوابة المتحركة'), S('The drawbridges go up and down! Find the 4 lost spirits.', 'الكباري بتطلع وتنزل! لاقي الأرواح الأربعة التايهة.')),
    RM('moat', 'hoops', S('Moat jumper', 'نطّاط الخندق'), S('Jump through all the hoops over the moat.', 'انط من كل الحلقات فوق الخندق.'), { side: true, reward: 150 }), SPIRITS10,
    BOSSM(S('The Orc King', 'ملك الأورك'), S('Free the Orc in the throne yard (north).', 'حرّر الأورك في ساحة العرش (شمال).'))],
  intro: [[MIRA() + ' 📻', S('A huge castle! Banners, towers, cannons... and a lot of darkness.', 'قلعة ضخمة! رايات وأبراج ومدافع... وظلام كتير.')]],
  arena(L, x, z) { this.L.model('k/castle', x, 0, z - 40, 10); },
  boss: { model: 'Orc', hp: 9, s: 2, lines: [[S('Orc King', 'ملك الأورك'), S('Hrrm! A tiny knight! Show me what you can do!', 'هررم! فارس صغنن! وريني هتعمل إيه!')]], onDown: fakeKing(S('Orc King', 'ملك الأورك'), 'sword', S('Ha... you are strong for a little one. Thank you.', 'ها... إنت قوي بالنسبة لواحد صغير. شكرًا.')) },
});
// Pirate Island
CHAPTERS[5] = themed({
  n: 5, title: S('Chapter 5: Pirate Island', 'الفصل 5: جزيرة القراصنة'), colors: ['yellow', 'green'], floor: 'sand', bossR: 15, blobs: ['k/pet-Fish', 'k/pet-Glub', 'k/pet-Chicken', 'k/pet-Birb'],
  sky: { top: 0x020e12, mid: 0x063a40, hor: 0x2ab0a0, low: 0x082a2a, fog: 0x0a2a2a, rc: 0xffd27a, aur: 1.6 }, props: ['Tree_Fruit', 'Tree_Fruit', 'Bush', 'Rock_1', 'kk/floor_wood_2x2', 'k/crate'],
  regions: [{ id: 'docks', a: -1.0, r: 13, crystals: 5, blobs: 5, floor: 'deck' }, { id: 'mast', a: 1.0, r: 13, tower: 18, blobs: 3 }, { id: 'cove', a: 1.95, r: 13, lost: 5, blobs: 4 },
    { id: 'ship', a: -1.95, r: 13, blobs: 3, floor: 'deck', mini: MINI('Monkroose', S('Monkey Mate', 'القرد البحّار'), [[S('Monkey Mate', 'القرد البحّار'), S('Ooh ooh! Captain says nobody comes aboard!', 'أوو أوو! القبطان قال محدش يطلع السفينة!')]], S('Ooh... thank you! Bananas for everyone!', 'أوو... شكرًا! موز للكل!')),
      extra(L, P) { for (let k = 0; k < 4; k++) this.kk('pillar_1x1x8', P.x + (k - 1.5) * 8, P.y, P.z, 0, { region: 'ship' }); for (let k = 0; k < 4; k++) { const f = this.kk('flag_C_yellow', P.x + (k - 1.5) * 8, P.y + 12, P.z, 0, { solid: false, region: 'ship' }); f.scale.multiplyScalar(2.2); } for (let k = 0; k < 2; k++) L.cannon(P.x - P.w / 2 + 3, P.z + (k ? 8 : -8), P.y, 1, 0, 3, k, 14); } },
    { id: 'beach', a: 2.75, r: 13, blobs: 8 }, { id: 'reef', a: -2.75, r: 13, hoops: 8, blobs: 2 }],
  missions: [RM('docks', 'crystals', S('The dark docks', 'الميناء المظلم'), S('Break the dark crystals on the docks.', 'اكسر بلّورات الظلام في الميناء.')),
    RM('mast', 'star', S('Up the big mast', 'فوق الصاري الكبير'), S('Climb to the crow\'s nest and grab the star.', 'اطلع لحد عش المراقبة وخد النجمة.')),
    RM('cove', 'lost', S('The hidden cove', 'الخليج المستخبي'), S('Find the 5 lost spirits in the cove.', 'لاقي الأرواح الخمسة التايهة في الخليج.')),
    RM('ship', 'mini', S('The Monkey Mate', 'القرد البحّار'), S('Free the monkey on the big ship.', 'حرّر القرد اللي على السفينة الكبيرة.')),
    RM('beach', 'clear', S('Sunny beach', 'الشط المشمس'), S('Free every monster on the beach.', 'حرّر كل الوحوش على الشط.')),
    RM('reef', 'hoops', S('Wave jumper', 'نطّاط الموج'), S('Jump through every hoop over the reef.', 'انط من كل الحلقات فوق الشعاب.'), { side: true, reward: 150 }), SPIRITS10,
    BOSSM(S('Captain Fin', 'القبطان زعنفة'), S('Free the captain (north).', 'حرّر القبطان (شمال).'))],
  intro: [[MIRA() + ' 📻', S('Ahoy! Pirate Island. Watch out for the waves: the floors go up and down!', 'أهلًا! جزيرة القراصنة. خلي بالك من الموج: الأرض بتطلع وتنزل!')]],
  build(L) { const T = this.T; for (let k = 0; k < 10; k++) { const a = k / 10 * PI * 2; L.mover(Math.sin(a) * 8.5 * T, 0.2, -Math.cos(a) * 8.5 * T, { axis: 'y', amp: 1.4, sp: 0.9 + k * 0.07 }); } },
  boss: { model: 'Fish', hp: 9, s: 2, lines: [[S('Captain Fin', 'القبطان زعنفة'), S('Arrr! No one boards my ship without a fight!', 'أررر! محدش يطلع سفينتي من غير خناقة!')]], onDown: fakeKing(S('Captain Fin', 'القبطان زعنفة'), 'ship', S('Arrr... thank ye, matey. Ye freed old Fin.', 'أررر... شكرًا يا صاحبي. إنت حرّرت زعنفة العجوز.')) },
});
// Space Station
CHAPTERS[6] = themed({
  n: 6, title: S('Chapter 6: Space Station', 'الفصل 6: محطة الفضاء'), colors: ['blue', 'yellow'], floor: 'metal', bridge: 'metal', bossR: 15, blobs: ['k/pet-Glub', 'k/pet-Armabee', 'k/pet-GreenBlob', 'k/pet-PinkBlob'],
  sky: { top: 0x000005, mid: 0x0a0630, hor: 0x5a2aa0, low: 0x050220, fog: 0x080420, rc: 0x7ab0ff, aur: 3, stars: 5 }, props: ['kk/pillar_2x2x8', 'kk/pillar_1x1x4', 'kk/structure_A', 'kk/barrier_2x1x2_blue', 'Rock_2'],
  regions: [{ id: 'labs', a: -1.0, r: 13, crystals: 5, blobs: 6 }, { id: 'antenna', a: 1.0, r: 13, tower: 20, blobs: 3 }, { id: 'pods', a: 1.95, r: 13, lost: 5, blobs: 4 },
    { id: 'reactor', a: -1.95, r: 13, blobs: 3, mini: MINI('Dino', S('Space Dino', 'ديناصور الفضاء'), [[S('Space Dino', 'ديناصور الفضاء'), S('RAWR! The reactor is mine!', 'رااور! المفاعل بتاعي!')]], S('Rawr... thanks, tiny astronaut!', 'رااور... شكرًا يا رائد الفضاء الصغير!')) },
    { id: 'bridge', a: 2.75, r: 13, blobs: 8, extra(L, P) { for (let k = 0; k < 4; k++) L.laserBar(P.x, P.z - P.d / 3 + k * P.d / 4.5, P.y, P.w * 0.8, k % 2 === 1); } }, { id: 'rings', a: -2.75, r: 13, hoops: 8, blobs: 2 }],
  missions: [RM('labs', 'crystals', S('Dark labs', 'المعامل المظلمة'), S('Break the dark crystals in the labs.', 'اكسر بلّورات الظلام في المعامل.')),
    RM('antenna', 'star', S('The big antenna', 'الهوائي الكبير'), S('Float up the antenna. Jumps are long in space!', 'اطلع على الهوائي. القفز طويل في الفضاء!')),
    RM('pods', 'lost', S('Lost in the pods', 'تايهين في الكبسولات'), S('Find the 5 lost spirits in the sleep pods.', 'لاقي الأرواح الخمسة التايهة في كبسولات النوم.')),
    RM('reactor', 'mini', S('The Space Dino', 'ديناصور الفضاء'), S('Free the dino in the reactor room.', 'حرّر الديناصور في غرفة المفاعل.')),
    RM('bridge', 'clear', S('The laser bridge', 'كوبري الليزر'), S('Jump the lasers and free every monster on the bridge.', 'نط فوق الليزر وحرّر كل الوحوش على الكوبري.')),
    RM('rings', 'hoops', S('Star rings', 'حلقات النجوم'), S('Fly through every ring.', 'طير من كل الحلقات.'), { side: true, reward: 150 }), SPIRITS10,
    BOSSM(S('The Alien King', 'ملك الفضائيين'), S('Free the alien in the control room (north).', 'حرّر الفضائي في غرفة التحكم (شمال).'))],
  intro: [[MIRA() + ' 📻', S('You flew the ship to space! Jumps are longer here: the gravity is low.', 'طيّرت السفينة للفضاء! القفز هنا أطول: الجاذبية خفيفة.')], [MIRA() + ' 📻', S('The green pipes on the hub take you around the station.', 'الأنابيب الخضرا اللي في الساحة بتلفّك في المحطة.')]],
  build(L) {
    this.oldG = world.gravity.y; world.gravity.y = -16;
    // air tubes from the hub to every region
    Object.entries(this.places).forEach(([id, P], i) => { const a = this.cfg.regions[i].a; this.pipe(Math.sin(a) * 2.6 * this.T, 0, -Math.cos(a) * 2.6 * this.T, 'green', 'hub' + id, 'to' + id); this.pipe(P.x + 6, P.y, P.z + 6, 'green', 'to' + id, 'hub' + id); });
  },
  boss: { model: 'Alien', hp: 10, s: 2, lines: [[S('Alien King', 'ملك الفضائيين'), S('Bleep bloop! Intruder! Intruder!', 'بليب بلوب! دخيل! دخيل!')]], onDown: fakeKing(S('Alien King', 'ملك الفضائيين'), 'suit', S('Bloop... thank you, Earth friend.', 'بلوب... شكرًا يا صاحبي الأرضي.')) },
});
{ const c = story.cleanup; story.cleanup = function () { if (this.cfg && CHAPTERS[6].missions === this.ch?.missions && this.oldG) world.gravity.y = this.oldG; c.call(this); }; }

// ---------------------------------------------------------------- chapter 7: the Dark Country (the end)
const FRIENDS = () => [[S('Spark', 'سبارك'), { skin: 'skin-shadow', head: 'h-knight' }], [S('Nona', 'نونا'), { skin: 'skin-candy' }], [S('Bomba', 'بومبا'), { skin: 'skin-orange' }]];
function choice(title, text, a, b, onA, onB) {
  $('ovTitle').textContent = title; $('ovBody').innerHTML = `<p class="stHint">${text}</p><div style="display:grid;gap:10px"><button class="btn primary" id="chA">${a}</button><button class="btn" id="chB">${b}</button></div>`;
  $('ovClose').hidden = true; $('ov').hidden = false;
  $('chA').onclick = () => { sfx.click(); $('ov').hidden = true; $('ovClose').hidden = false; onA(); }; $('chB').onclick = () => { sfx.click(); $('ov').hidden = true; $('ovClose').hidden = false; onB(); };
}
CHAPTERS[7] = {
  title: S('Chapter 7: The Dark Country', 'الفصل 7: دولة الظلام'), darkAmt: 1,
  spawn() { return { x: 0, y: 0, z: 0.8 * 9.6, facing: PI }; },
  missions: [
    { id: 'road', main: true, onDone() { if (this.phase === 'road') this.startAbyss(); }, name: S('The Dark Road', 'طريق الظلام'), desc: S('Get through the hardest road of all to the Dark King\'s abyss.', 'عدّي أصعب طريق لحد هاوية ملك الظلام.'), where() { return this.roadEnd; } },
    { id: 'abyss', main: true, onDone() { if (this.fromNet && this.phase !== 'final') { this.pushed = true; this.shot(null); startFinal.call(this); } }, name: S('The Edge of the Abyss', 'حافة الهاوية'), desc: S('You cannot beat him alone. Knock him down, then run to the beacon to call your friends!', 'مش هتقدر عليه لوحدك. وقّعه، وبعدين اجري على المنارة تنادي أصحابك!'), where() { return this.phase === 'abyss' && this.dkBoss?.state === 'dizzy' ? this.beacon : this.abyssC; } },
    { id: 'boss', hidden: true, show() { return this.phase === 'final'; }, name: S('The Dark King', 'ملك الظلام'), desc: S('End it. Get the last crystal piece.', 'خلّصها. خد آخر قطعة من البلّورة.'), where() { return this.abyssC; } },
  ],
  build(L) {
    const T = 6 * this.u; this.T = T; this.phase = 'road'; st().giftsGone = false; this.skin = 'volcanic';
    // the dark road: north, long and hard
    this.island(-T, -T, 2, 3, 0, { region: 'road', colors: ['red', 'red'] });
    let z = -T; const seg = [];
    for (let i = 0; i < 6; i++) { const z0 = z - 3 * T; this.island(-T, z0, 2, 3, i % 2 ? 1.5 : 0, { region: 'road', colors: ['red', 'blue'] }); seg.push({ z: z0 + 1.5 * T, y: i % 2 ? 1.5 : 0 }); z = z0 - (i % 2 ? 0.25 * T : 0.12 * T); }
    seg.forEach((g, i) => {
      if (i % 3 === 0) L.sweeper(0, g.z, g.y, 8, 1.6 + i * 0.1); else if (i % 3 === 1) L.pendulum(0, g.z, g.y, 'z/Obstacle_Hammer'); else L.roller(0, g.z, g.y, 'x', 14, 2.6);
      this.crystal(i % 2 ? -6 : 6, g.y, g.z + 6, 'road', 2); this.blobs.push(new DarkBlob(L, pick(BLOBS), rand(-6, 6), g.y, g.z - 5, { region: 'road' }));
      if (i % 2) this.flag(-7, g.y, g.z + 8, 'red');
    });
    this.roadEnd = { x: 0, y: 0, z: z - 1 * T };
    this.triggers.push({ x: 0, z: z - 0.5 * T, r: 8, fn() { if (this.phase !== 'road') return; this.complete('road'); } });
    // the abyss: a ring of floor around a black hole that has no bottom (or so they say)
    const ac = { x: 0, y: 0, z: z - 5 * T }; this.abyssC = ac; this.bridge(0, z, 0, ac.z + 3.5 * T, 0, { region: 'abyss' });
    for (let i = -3; i < 3; i++) for (let j = -3; j < 3; j++) { const cx = (i + 0.5) * T, cz = (j + 0.5) * T; if (Math.hypot(cx, cz) < 1.5 * T) continue; this.island(ac.x + i * T, ac.z + j * T, 1, 1, 0, { region: 'abyss', colors: ['red', 'red'] }); }
    { const hole = new THREE.Mesh(new THREE.CircleGeometry(1.45 * T, 40), new THREE.MeshBasicMaterial({ color: 0x000000 })); hole.rotation.x = -PI / 2; hole.position.set(ac.x, -2, ac.z); L.root.add(hole); }
    this.beacon = { x: ac.x + 2.4 * T, y: 0, z: ac.z + 2.2 * T }; this.kk('pillar_2x2x4', this.beacon.x, 0, this.beacon.z - 2.5, 0); this.beaconO = this.kk('button_base_blue', this.beacon.x, 0, this.beacon.z, 0, { solid: false });
    this.beaconLight = new THREE.Mesh(new THREE.CylinderGeometry(0.5, 0.5, 30, 12, 1, true), new THREE.MeshBasicMaterial({ color: 0x6fb0ff, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide })); this.beaconLight.position.set(this.beacon.x, 15, this.beacon.z); L.root.add(this.beaconLight);
    // the underworld, far below
    const uy = -70; this.uw = { x: ac.x, y: uy, z: ac.z };
    this.island(ac.x - 4 * T, ac.z - 4 * T, 8, 8, uy, { region: 'under', colors: ['blue', 'blue'], skin: null });
    for (let k = 0; k < 16; k++) { const o = place('Character', ac.x + rand(-3.5, 3.5) * T, uy, ac.z + rand(-3.5, 3.5) * T, 0.42, rand(0, PI * 2), L.root); dress(o, { skin: 'mon-skel' }); o.rotation.x = -PI / 2; o.position.y = uy + 0.3; }
    this.azmoun = SkeletonUtils.clone(M['mon/Orc_Skull'].scene); this.azmoun.scale.setScalar(2.1); this.azmoun.position.set(ac.x, uy + 1.6, ac.z - 3 * T); L.root.add(this.azmoun);
    this.kk('platform_4x4x1_blue', ac.x, uy, ac.z - 3 * T, 0); this.azMix = new THREE.AnimationMixer(this.azmoun); { const c = M['mon/Orc_Skull'].animations.find((a) => a.name === 'Idle'); if (c) this.azMix.clipAction(c).play(); }
    // the climb out (if you refuse the challenge): springs and blocks all the way up
    this.climb = []; for (let k = 0; k < 26; k++) { const a = k * 0.6, x = ac.x + Math.cos(a) * 9, zz = ac.z + 2 * T + Math.sin(a) * 9, y = uy + 2.7 * (k + 1); this.kk(k % 2 ? 'platform_4x4x1_blue' : 'platform_4x4x1_yellow', x, y - this.u, zz, -a, { region: 'under' }); if (k % 4 === 3) L.spring(x, zz, y, 21); this.climb.push({ x, y, z: zz }); }
    this.say([[MIRA() + ' 📻', S('The Dark Country... Bolt, this is it. The Dark King has the biggest crystal piece.', 'دولة الظلام... بولت، دي النهاية. ملك الظلام معاه أكبر قطعة من البلّورة.')], [MIRA() + ' 📻', S('Your space suit lets you breathe here. Go!', 'لبس الفضاء بيخليك تتنفس هنا. يلا!')]]);
    this.dizzyT = 0; this.cp = null; st().giftsFaded = false;
  },
  hint() { return (this.ch.missions.find((x) => x.main && !this.isDone(x.id)) || this.mission('boss'))?.where?.call(this) || null; },
  update(dt) {
    this.azMix?.update(dt); this.dizzyT = Math.max(0, (this.dizzyT || 0) - dt);
    if (this.dizzyT > 0 && Math.floor(this.dizzyT) % 30 === 0 && Math.floor(this.dizzyT + dt) !== Math.floor(this.dizzyT)) toast(S('Abyss dizziness: ', 'دوار الهاوية: ') + Math.ceil(this.dizzyT) + 's (-2%)', 2);
    if (this.phase === 'abyss') abyssUpdate.call(this, dt);
    if (this.phase === 'under') underUpdate.call(this, dt);
    if (this.phase === 'final') finalUpdate.call(this, dt);
  },
};
story.startAbyss = function () {
  this.phase = 'abyss'; this.called = !!this.online; this.abyssT = 0; this.delay = 0; st().giftsFaded = true;
  this.say([[S('Bolt', 'بولت'), S('My gifts... they feel weaker?', 'هداياي... حاسس إنها بتضعف؟')], [DK(), S('Welcome, little courier. This is my abyss. Nobody comes back from it!', 'أهلًا يا موصّل يا صغير. دي هاويتي. محدش بيرجع منها!')], [MIRA() + ' 📻', S('You can\'t win alone! When he falls down dizzy, run to the blue beacon and call your friends!', 'مش هتقدر لوحدك! لما يقع دايخ، اجري على المنارة الزرقا ونادي أصحابك!')]]);
  const c = this.abyssC; this.dkBoss = new FrogBoss(this, c.x, 0, c.z - 2.2 * this.T, { model: 'Demon', hp: 999, s: 2.3 }); this.boss = this.dkBoss; this.boss.state = 'wait';
  this.cp = { x: c.x, y: 0, z: c.z + 2.8 * this.T };
};
function abyssUpdate(dt) {
  this.abyssT += dt; const b = this.dkBoss, c = this.abyssC;
  // every hit while he is dizzy holds him back a little longer
  if (b.hits !== this.lastHits) { this.lastHits = b.hits; this.delay += 2; }
  b.hp = 999;
  // the beacon: stand on it for 3 seconds while he is down
  const on = this.locals().find((r) => Math.hypot(r.pos.x - this.beacon.x, r.pos.z - this.beacon.z) < 1.6);
  if (!this.called) { if (on && b.state === 'dizzy') { this.beaconT = (this.beaconT || 0) + dt; this.beaconLight.material.opacity = this.beaconT / 3 * 0.7; if (this.beaconT >= 3) { this.called = true; sfx.win(); toast(S('Your friends heard you! Hold on!', 'أصحابك سمعوك! استحمل!'), 3); } } else if (this.beaconT) { this.beaconT = Math.max(0, this.beaconT - dt * 0.5); this.beaconLight.material.opacity = this.beaconT / 3 * 0.7; } }
  else this.beaconLight.material.opacity = 0.7;
  // whatever you do, he wins in the end and pushes you to the edge
  if (this.abyssT > 50 + this.delay && !this.pushed) {
    this.pushed = true; b.state = 'sleep'; this.talkQ.length = 0; this.talking = null; const p = G.player;
    this.say([[DK(), S('Enough! Into the abyss with you!', 'كفاية! انزل الهاوية!')]]); G.shake = 1.2;
    for (const r of this.locals()) { r.reset(c.x + 1.3 * this.T, 0.5, c.z, -PI / 2); r.body.velocity.set(-8, 6, 0); }
    this.shot(V(c.x + 2.2 * this.T, 6, c.z + 6), V(c.x + 0.8 * this.T, -1, c.z));
    this.later(1.1, () => {
      if (this.called) { // a hand catches yours
        for (const r of this.locals()) { r.reset(c.x + 1.55 * this.T, 0.6, c.z, PI / 2); r.body.velocity.set(0, 0, 0); }
        this.friends = FRIENDS().map(([n, eq], i) => { const o = place('Character', c.x + 1.75 * this.T + i * 1.4, 0, c.z + (i - 1) * 1.6, 0.44, -PI / 2, this.L.root); dress(o, eq); o.userData.name = n; return o; });
        this.say([[S('Spark', 'سبارك'), S('Got you, Bolt! We are here!', 'مسكتك يا بولت! إحنا هنا!')], [S('Nona', 'نونا'), S('Together we can do it!', 'مع بعض نقدر!')], [S('Bomba', 'بومبا'), S('Let\'s show him!', 'يلا نوريه!')]]);
        this.later(5, () => { this.shot(null); this.complete('abyss'); startFinal.call(this); });
      } else { // nobody comes
        this.say([[S('Bolt', 'بولت'), S('Nooooo...!', 'لاااااا...!')]]);
        for (const r of this.locals()) { r.reset(c.x, -10, c.z, PI); r.body.velocity.set(0, -5, 0); }
        this.later(2.2, () => this.enterUnder());
      }
    });
  }
}
story.onFall = (function (orig) { return function (r) { if (this.chapter === 7 && this.phase === 'under') { const u = this.uw; r.reset(u.x, u.y + 1.5, u.z + 2 * this.T, PI); r.body.velocity.set(0, 0, 0); return; } if (this.chapter === 7 && this.phase === 'abyss' && this.pushed && !this.called) return; orig.call(this, r); }; })(story.onFall);
story.enterUnder = function () {
  this.phase = 'under'; this.shot(null); const u = this.uw; G.level.killY = u.y - 14;
  for (const r of this.locals()) { r.reset(u.x, u.y + 2, u.z + 2 * this.T, PI); r.body.velocity.set(0, 0, 0); }
  this.cp = { x: u.x, y: u.y, z: u.z + 2 * this.T }; this.underT = 0;
  this.say([[S('Bolt', 'بولت'), S('I... I landed? The "endless" abyss has a floor!', 'أنا... وقعت على أرض؟ الهاوية "اللانهائية" ليها أرض!')], [S('Bolt', 'بولت'), S('So many skeletons... everyone he threw here. My magic saved me.', 'هياكل كتير... كل اللي رماهم هنا. السحر بتاعي هو اللي حماني.')], [S('King Azmoun', 'الملك عظمون'), S('Heh heh. A living one! I am Azmoun, king of the deep. I can take you up... if you beat me at a game!', 'هه هه. واحد عايش! أنا عظمون، ملك القاع. أقدر أطلّعك فوق... لو كسبتني في لعبة!'), () => this.azChoice()]]);
};
story.azChoice = function () {
  choice(S('King Azmoun\'s deal', 'عرض الملك عظمون'), S('Grab 10 stars before Azmoun does. Win: he takes you up. Lose: he takes ALL your magic. Or refuse and climb out by yourself (hard!).', 'اجمع 10 نجوم قبل عظمون. لو كسبت: يطلّعك فوق. لو خسرت: ياخد كل قوتك السحرية. أو ارفض واطلع بنفسك (صعب!).'),
    S('Accept the game', 'أقبل اللعبة'), S('Refuse: I will climb', 'أرفض: هطلع بنفسي'),
    () => { this.under = { mode: 'game', mine: 0, his: 0, t: 0, stars: [] }; const u = this.uw; for (let k = 0; k < 19; k++) { const o = place('kk/star_yellow', u.x + rand(-3.2, 3.2) * this.T, u.y + 1.2, u.z + rand(-3.2, 3.2) * this.T, KS() * 1.6, 0, this.L.root); this.under.stars.push(o); } toast(S('GO! 10 stars!', 'يلا! 10 نجوم!'), 2); },
    () => { this.under = { mode: 'climb', t: 0 }; this.say([[S('King Azmoun', 'الملك عظمون'), S('Brave! Jump up the blocks and the springs. Two minutes, or you start again.', 'شجاع! انط على المكعبات والسوست. دقيقتين، أو تبدأ من الأول.')]]); });
};
function underUpdate(dt) {
  const U = this.under; if (!U) return; U.t += dt; const u = this.uw;
  const escape = () => { this.under = null; this.phase = 'abyss2'; this.dizzyT = 240; G.level.killY = -14;
    const c = this.abyssC; for (const r of this.locals()) { r.reset(c.x, 1, c.z + 2.6 * this.T, PI); r.body.velocity.set(0, 0, 0); }
    this.say([[S('Bolt', 'بولت'), S('I made it out! My head is spinning...', 'طلعت! راسي بتلف...')], [MIRA() + ' 📻', S('Abyss dizziness! You are 2% weaker for 4 minutes. Now finish him!', 'دوار الهاوية! إنت أضعف 2% لمدة 4 دقايق. يلا خلّص عليه!')]]);
    this.complete('abyss'); startFinal.call(this); };
  if (U.mode === 'game') {
    for (const o of U.stars) if (o.visible && this.locals().some((r) => Math.hypot(r.pos.x - o.position.x, r.pos.z - o.position.z) < 1.8)) { o.visible = false; U.mine++; sfx.coin(); }
    if (U.t > 3 && Math.floor(U.t / 3.6) !== Math.floor((U.t - dt) / 3.6)) { const o = U.stars.find((x) => x.visible); if (o) { o.visible = false; U.his++; fx.burst(o.position.clone(), 0x9a9080, 10, 4); } }
    this.ui.last = ''; trackUI().innerHTML = `<b>${S('Stars', 'النجوم')}</b><span>${S('You', 'إنت')}: ${U.mine} · ${S('Azmoun', 'عظمون')}: ${U.his}</span><i>⭐</i>`;
    if (U.mine >= 10) { this.say([[S('King Azmoun', 'الملك عظمون'), S('You won! A deal is a deal. Up you go!', 'كسبت! الوعد وعد. اطلع فوق!')]]); escape(); }
    else if (U.his >= 10) { this.under = null; this.say([[S('King Azmoun', 'الملك عظمون'), S('I win! Your magic is mine now...', 'أنا كسبت! قوتك السحرية بقت بتاعتي...')]]);
      const p = G.player; p?.play?.('Death', 0.1); this.shot(V(p.pos.x + 3, p.pos.y + 2, p.pos.z + 3), V(p.pos.x, p.pos.y + 0.6, p.pos.z));
      G.banner?.(S('No magic left...', 'مفيش سحر خلاص...'), false);
      this.later(5, () => { this.shot(null); for (const o of U.stars) o.removeFromParent(); this.phase = 'abyss'; this.pushed = false; this.abyssT = 0; this.delay = 0; this.called = false; this.beaconT = 0; G.level.killY = -14; const c = this.abyssC; for (const r of this.locals()) { r.reset(c.x, 1, c.z + 2.8 * this.T, PI); r.play?.('Idle'); } this.dkBoss.state = 'wait'; this.dkBoss.t = 0; toast(S('Back to the checkpoint. Try again!', 'رجعت لنقطة الحفظ. جرّب تاني!'), 3); }); }
  } else if (U.mode === 'climb') {
    trackUI().innerHTML = `<b>${S('Climb!', 'اطلع!')}</b><span>${Math.max(0, Math.ceil(120 - U.t))}s</span><i>⏱️</i>`; this.ui.last = '';
    if (this.locals().some((r) => r.pos.y > -2)) escape();
    else if (U.t > 120) { U.t = 0; for (const r of this.locals()) { r.reset(u.x, u.y + 2, u.z + 2 * this.T, PI); } toast(S('Too slow! Start the climb again', 'اتأخرت! ابدأ الطلوع من الأول'), 2.5); }
  }
}
// the final battle: he becomes every king you met, then shows his real face
function startFinal() {
  this.phase = 'final'; const c = this.abyssC; this.dkBoss?.o.removeFromParent(); this.boss = null; this.finalI = 0;
  this.kings = [['Yeti', S('Yeti King', 'ملك اليتي')], ['Orc', S('Orc King', 'ملك الأورك')], ['Fish', S('Captain Fin', 'القبطان زعنفة')], ['Alien', S('Alien King', 'ملك الفضائيين')]];
  this.say([[DK(), S('You think you can beat me? Then meet... some old friends!', 'فاكر إنك هتغلبني؟ يبقى قابل... شوية أصحاب قدام!')]]);
  this.later(2.5, () => nextKing.call(this));
}
function nextKing() {
  const c = this.abyssC;
  if (this.finalI < this.kings.length) {
    const [m, n] = this.kings[this.finalI++]; this.boss = new FrogBoss(this, c.x, 0, c.z - 2 * this.T, { model: m, hp: 3, s: 2, onDown: () => { fx.burst(V(this.boss.pos.x, 3, this.boss.pos.z), 0x111111, 50, 9); this.boss.o.removeFromParent(); this.later(1.2, () => nextKing.call(this)); } });
    fx.burst(V(c.x, 3, c.z - 2 * this.T), 0x220011, 60, 10); G.shake = 0.8; this.say([[n + ' ⚫', S('Remember me, little hero?', 'فاكرني يا بطل يا صغير؟')]]); return;
  }
  // the real face: a giant shadow of Bolt
  this.talkQ.length = 0; this.talking = null;
  this.boss = new FrogBoss(this, c.x, 0, c.z - 2 * this.T, { model: 'shadow', hp: 10, s: 1.25, onDown: () => this.theEnd() }); this.boss.state = 'sleep';
  const crown = place('acc/Crown', 0, 0, 0, 1, 0, this.boss.o); crown.traverse((m) => { if (m.isMesh) { m.material = m.material.clone(); m.material.color.set(0x111111); m.material.emissive = new THREE.Color(0x550010); } }); crown.position.set(0, 3.3, 0);
  this.shot(V(c.x + 7, 6, c.z + 2), V(c.x, 3, c.z - 2 * this.T));
  const s = st(); const n = (s.gifts || []).length;
  this.say([[DK(), S('Surprised? This is my real face.', 'اتفاجئت؟ ده وشي الحقيقي.')], [DK(), S('The Yeti, the Orc, the Captain, the Alien... they were all ME. I only changed my colours!', 'اليتي، والأورك، والقبطان، والفضائي... كلهم كانوا أنا. أنا بس غيّرت ألواني!')],
    [DK(), S('And their gifts? Mine too. Watch them disappear... and take your strength with them!', 'وهداياهم؟ بتاعتي برضه. اتفرج عليها وهي بتختفي... وبتاخد قوتك معاها!'), () => { st().giftsGone = true; persist(); G.banner?.(S('The gifts are gone!', 'الهدايا اختفت!'), false); toast(S('You are ', 'إنت أضعف ') + 3 * n + S('% weaker', '%'), 3); }],
    [S('Bolt', 'بولت'), S('But Tribal was real. His light is still in me!', 'بس تريبال كان حقيقي. نوره لسه جوايا!'), () => { this.shot(null); this.boss.state = 'wait'; this.boss.t = 0; for (const r of this.locals()) { r.anger = 1; } toast(S('Bolt Zero still works! Press the lightning (T)!', 'بولت زيرو لسه شغال! دوس الكهربا (T)!'), 3); }]]);
}
function finalUpdate(dt) { if (this.friends) for (const [i, o] of this.friends.entries()) { const p = G.player; if (!p) break; const a = (i - 1) * 1.1 + p.facing + PI, w = V(p.pos.x + Math.sin(a) * 2.6, p.pos.y, p.pos.z + Math.cos(a) * 2.6); o.position.lerp(w, 1 - Math.exp(-3 * dt)); o.rotation.y = p.facing; } }
story.theEnd = function () {
  this.later(1.5, () => {
    for (const r of Object.keys(this.L.regions)) this.cleanse(r); applyTime('day');
    this.talkQ.length = 0; this.talking = null;
    this.say([[DK(), S('No... my darkness... it is all leaving...', 'لأ... الظلام بتاعي... كله بيخرج...')], [MIRA() + ' 📻', S('Bolt!! You did it! The sky is blue again!', 'بولت!! عملتها! السما رجعت زرقا!')],
      [S('Director Burhan', 'المدير برهان'), S('Bolt... I am so sorry. He threatened me with the abyss. Can you forgive me?', 'بولت... أنا آسف جدًا. هددني بالهاوية. تقدر تسامحني؟')], [S('Bolt', 'بولت'), S('Of course. You were scared too. Let\'s fix the ship together!', 'أكيد. إنت كنت خايف برضه. يلا نصلّح السفينة مع بعض!')],
      [TRIBAL() + ' ✨', S('(up in the sky, the forest king smiles)', '(فوق في السما، ملك الغابة بيبتسم)')]]);
    this.later(9, () => { this.dropPiece(V(this.abyssC.x + 2.2 * this.T - 3, 0, this.abyssC.z)); });
  });
};

MODES.story = story; MODE_LIST.push(story);
export const STORY_CHAPTERS = [
  { n: 1, name: S('The Cubes Playground', 'ملعب المكعبات'), icon: '🧊' }, { n: 2, name: S('The Forest', 'الغابة'), icon: '🌲' }, { n: 3, name: S('Ice Land', 'أرض الجليد'), icon: '❄️' },
  { n: 4, name: S('The Castle', 'القلعة'), icon: '🏰' }, { n: 5, name: S('Pirate Island', 'جزيرة القراصنة'), icon: '🏴‍☠️' }, { n: 6, name: S('Space Station', 'محطة الفضاء'), icon: '🚀' }, { n: 7, name: S('The Dark Country', 'دولة الظلام'), icon: '🌑' },
];
export const storyState = st;
export const storyHas = (n) => !!CHAPTERS[n];
