// Story mode: "Bolt and the Lightning Crystal". A chapter is one big open world you explore, with missions you
// pick yourself (some needed for the boss gate, some just for fun), monsters taken over by the darkness, their
// spirits, and a boss at the end. Worlds start dark (black and red) and get their colours back as you clean them.
// Chapter 1: the Cubes Playground (with Mira's lessons). Chapter 2: the Forest (the real king, Bolt Zero).
// Models: KayKit Platformer Pack, FREE tier only (Kay Lousberg, CC0) and Quaternius Ultimate Monsters (CC0),
// both in separate packs (world/*.pack.txt) that load only when you start the story.
import { THREE, CANNON, M, G, V, PI, rand, pick, clamp, damp, $, scene, sfx, fx, toast, save, persist, place, instanced, puffs, confetti, hemi, sun, applyTime, TIMES, world, matGround, G_STATIC, G_RUNNER, G_BALL, G_PROJ, SkeletonUtils } from './core.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { LANG } from './i18n.js';
import { Level } from './level.js';
import { MODES, MODE_LIST } from './modes.js';
import { dress } from './cosmetics.js';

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
export function loadStoryPacks(onProgress) {
  if (packsP) return packsP;
  packsP = (async () => {
    const [kk, mon] = await Promise.all([readPack('kaykit-platformer'), readPack('story-mon')]);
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
      onProgress?.(0.3 + 0.5 * Math.min(1, (i + 24) / names.length));
    }
    for (const n of Object.keys(mon.idx)) { const g = await parse(mon, n); if (g) { g.scene.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.frustumCulled = false; } }); M['mon/' + n] = g; } }
    onProgress?.(1);
  })().catch((e) => { packsP = null; throw e; });
  return packsP;
}

// the story sky: always a cinematic night, purple fading into black, full of stars
TIMES.storyNight = { ...TIMES.night, top: 0x07020e, mid: 0x1a0832, hor: 0x52206e, low: 0x12062a, fog: 0x1c0c30, fn: 70, ff: 340, hs: 0xc6b0ff, hg: 0x2a1842, hi: 1.05, sc: 0xd8c8ff, si: 1.8, rc: 0xff70c8, ri: 1.1, ex: 1.08, stars: 3.4, aur: 1.4, glow: 0.3, dir: [-0.35, 0.75, 0.5] };
// ---------------------------------------------------------------- save
const st = () => (save.story ||= { ch: 1, tut: false, done: {}, pieces: 0, spirits: {}, zero: false, cleared: [] });

// ---------------------------------------------------------------- darkness: worlds start black and red
// every region gets its own copy of the (shared) KayKit material, so cleaning one region recolours only that region
const DARK = new THREE.Color(0x0b0710), EMI = new THREE.Color(0x3a0410);
function regionMats(L, id) {
  L.regions ||= {}; return (L.regions[id] ||= { id, d: 1, want: 1, mats: new Map(), goo: [], list: [], total: 0, left: 0 });
}
function darkMat(reg, m) {
  if (!m) return m; let c = reg.mats.get(m.uuid);
  if (!c) { c = m.clone(); c.userData.orig = m.color.clone(); c.userData.origE = (m.emissive || new THREE.Color(0)).clone(); reg.mats.set(m.uuid, c); tint(c, reg.d); }
  return c;
}
function tint(c, d) {
  c.color.copy(c.userData.orig).lerp(DARK, d * 0.94);
  if (c.emissive) c.emissive.copy(c.userData.origE).lerp(EMI, d * 0.6);
}
function darken(reg, obj) { obj.traverse((o) => { if (o.isMesh) o.material = Array.isArray(o.material) ? o.material.map((m) => darkMat(reg, m)) : darkMat(reg, o.material); }); return obj; }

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

// ---------------------------------------------------------------- monsters taken over by the darkness (they hop)
const BLOBS = ['k/pet-GreenBlob', 'k/pet-PinkBlob', 'k/pet-Mushnub', 'k/pet-Cactoro', 'k/pet-Cat', 'k/pet-Dog', 'k/pet-Chicken', 'k/pet-Birb'];
class DarkBlob {
  constructor(L, kind, x, y, z, opts = {}) {
    this.kind = kind; this.hp = opts.hp ?? 2; this.home = V(x, y, z); this.y0 = y; this.vy = 0; this.hopT = rand(0.3, 1.2); this.dead = false; this.hitT = 0; this.region = opts.region;
    this.L = L; if (this.region) { const rg = regionMats(L, this.region); rg.total++; rg.left++; }
    this.s = opts.s ?? 0.9; this.o = place(kind, x, y, z, this.s, rand(0, PI * 2), L.root); this.mats = possess(this.o); this.r = opts.r ?? 0.8;
    this.aura = new THREE.Mesh(new THREE.RingGeometry(0.55, 0.85, 24), new THREE.MeshBasicMaterial({ color: 0xff2244, transparent: true, opacity: 0.45, depthWrite: false, side: THREE.DoubleSide }));
    this.aura.rotation.x = -PI / 2; L.root.add(this.aura);
  }
  get pos() { return this.o.position; }
  hurt(n, dir) {
    if (this.dead || this.hitT > 0) return; this.hp -= n; this.hitT = 0.35;
    this.pos.x += (dir?.x || 0) * 1.2; this.pos.z += (dir?.z || 0) * 1.2; this.vy = 5;
    fx.burst(V(this.pos.x, this.pos.y + 0.6, this.pos.z), 0x220011, 8, 4); sfx.bat();
    if (this.hp <= 0) this.die();
  }
  die() {
    this.dead = true; this.aura.removeFromParent();
    // the darkness leaves in a black puff, then the happy spirit floats out
    for (let k = 0; k < 18; k++) puffs.emit({ pos: V(this.pos.x, this.pos.y + 0.5, this.pos.z), vel: V(rand(-3, 3), rand(2, 6), rand(-3, 3)), life: 0.9, size: 0.3, drag: 2, color: pick([0x111111, 0x2a0a18, 0xff2244]) });
    fx.burst(V(this.pos.x, this.pos.y + 0.6, this.pos.z), 0xffd23f, 16, 6); sfx.pop?.(); sfx.coin();
    this.o.removeFromParent();
    story.spawnSpirit(this.kind, this.pos.x, this.pos.y + 0.6, this.pos.z); story.evilDown(this.region);
    for (const r of story.locals()) r.gain?.(0.2);
  }
  update(dt) {
    if (this.dead) return false;
    this.hitT -= dt; this.hopT -= dt;
    let best = null, bd = 13;
    for (const r of G.runners) { if (r.out) continue; const d = Math.hypot(r.pos.x - this.pos.x, r.pos.z - this.pos.z); if (d < bd && Math.abs(r.pos.y - this.pos.y) < 4) { bd = d; best = r; } }
    // hop: towards you when you are close, around home otherwise
    if (this.hopT <= 0 && this.pos.y <= this.y0 + 0.01) {
      this.hopT = best ? rand(0.5, 0.9) : rand(1, 2.2); this.vy = best ? 6.5 : 4.5;
      const tx = best ? best.pos.x : this.home.x + rand(-3, 3), tz = best ? best.pos.z : this.home.z + rand(-3, 3);
      const dx = tx - this.pos.x, dz = tz - this.pos.z, d = Math.hypot(dx, dz) || 1; this.dir = { x: dx / d, z: dz / d }; this.o.rotation.y = Math.atan2(dx, dz);
    }
    if (this.pos.y > this.y0 || this.vy > 0) {
      this.vy -= 20 * dt; this.pos.y = Math.max(this.y0, this.pos.y + this.vy * dt);
      if (this.dir) { const sp = (best ? 4.2 : 2) * dt; this.pos.x += this.dir.x * sp; this.pos.z += this.dir.z * sp; }
      if (this.pos.y <= this.y0) { this.vy = 0; this.o.scale.set(this.s * 1.25, this.s * 0.7, this.s * 1.25); }
    }
    // keep near home so they don't wander off the island
    const hx = this.pos.x - this.home.x, hz = this.pos.z - this.home.z, hd = Math.hypot(hx, hz); if (hd > 9) { this.pos.x = this.home.x + hx / hd * 9; this.pos.z = this.home.z + hz / hd * 9; }
    this.o.scale.x = damp(this.o.scale.x, this.s, 10, dt); this.o.scale.y = damp(this.o.scale.y, this.s, 10, dt); this.o.scale.z = damp(this.o.scale.z, this.s, 10, dt);
    this.aura.position.set(this.pos.x, this.y0 + 0.05, this.pos.z); this.aura.material.opacity = 0.3 + Math.sin(G.t * 6) * 0.15;
    // touching it knocks you back (it never hurts you for real); landing on top of it is a stomp
    for (const r of G.runners) {
      if (r.out) continue; const dx = r.pos.x - this.pos.x, dz = r.pos.z - this.pos.z, d = Math.hypot(dx, dz), dy = r.pos.y - this.pos.y;
      if (d < this.r + 0.35 && dy > 0.45 && dy < 1.6 && r.body.velocity.y < 0) { this.hurt(2, null); r.body.velocity.y = 11; sfx.boing?.(); continue; }
      if (d < this.r + 0.4 && Math.abs(dy) < 1.1 && this.hitT <= 0 && r.state !== 'tumble') {
        if (r.state === 'dive') { this.hurt(1, { x: -dx / (d || 1), z: -dz / (d || 1) }); continue; }
        r.knock(V(dx / (d || 1) * 9, 5, dz / (d || 1) * 9), false); r.stun?.(0.25); this.hitT = 0.6;
      }
    }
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
    this.t = 0; this.blobs = []; this.spirits = []; this.followers = []; this.crystals = []; this.pipes = []; this.switches = []; this.flags = []; this.triggers = [];
    this.talkQ = []; this.talkT = 0; this.talking = null; this.cam = null; this.missionId = null; this.over = false; this.boss = null; this.ui = { last: '' };
    // metres per KayKit unit, measured from the 1x1x1 block
    const b = bbox(M['kk/platform_1x1x1_blue'].scene).getSize(V()); st()._ks = 1.6 / b.x; this.u = 1.6;
    this.dark = 1; // how dark the whole world still is (0..1)
    const ch = CHAPTERS[this.chapter] || CHAPTERS[1]; this.ch = ch; ch.build.call(this, L);
    this.arrow = place('Arrow', 0, -50, 0, 0.55, 0, L.root); this.arrow.traverse((o) => { if (o.isMesh) { o.material = o.material.clone(); o.material.emissive = new THREE.Color(0xffd23f); o.material.emissiveIntensity = 0.6; } });
    this.fly = [[0, 30, 40, 0, 0, -20]];
    talkUI(); trackUI().hidden = false; this.refreshTrack();
    G.camShot = null;
  },
  cleanup() { G.camShot = null; const a = $('stTalk'); if (a) a.hidden = true; const b = $('stTrack'); if (b) b.hidden = true; const c = $('stDone'); if (c) c.remove(); },
  spawn(i) { const s = this.ch.spawn.call(this); return { x: s.x + (i % 2 ? 1.6 : -1.6) * (i ? 1 : 0), y: s.y + 0.5, z: s.z + Math.floor(i / 2) * 1.6, facing: s.facing ?? PI }; },
  hudInfo() { const sp = Object.values(st().spirits).reduce((a, b) => a + b, 0); return { value: '🔷 ' + st().pieces + '/7', label: '✨ ' + sp }; },

  // ---------------- building blocks (all solid)
  // a KayKit piece with a box collider that matches what you see
  kk(name, x, y, z, ry = 0, opts = {}) {
    const L = this.L, full = 'kk/' + name; if (!M[full]) { console.warn('missing', full); return null; }
    const o = place(full, x, y, z, KS() * (opts.s || 1), ry, L.root);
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
    const cols = opts.colors || ['blue', 'yellow'], reg = opts.region ? regionMats(L, opts.region) : null;
    cols.forEach((c, k) => { if (!list[k].length) return; const { meshes } = instanced('kk/platform_6x6x1_' + c, list[k], L.root); if (reg) for (const m of meshes) m.material = darkMat(reg, m.material); });
    L.box(x0 + nx * T / 2, y - this.u / 2, z0 + nz * T / 2, nx * T / 2, this.u / 2, nz * T / 2);
    if (reg) for (let k = 0; k < Math.ceil(nx * nz / 3); k++) this.goo(reg, x0 + rand(0.1, 0.9) * nx * T, y + 0.04, z0 + rand(0.1, 0.9) * nz * T, rand(1.6, 3.4));
    return { x0, z0, x1: x0 + nx * T, z1: z0 + nz * T, y };
  },
  // a straight bridge of wooden planks between two points at height y
  bridge(xa, za, xb, zb, y, opts = {}) {
    const L = this.L, len = Math.hypot(xb - xa, zb - za), a = Math.atan2(xb - xa, zb - za), step = 6 * this.u * 0.98, n = Math.max(1, Math.round(len / step));
    const list = []; for (let i = 0; i < n; i++) { const k = (i + 0.5) / n; list.push({ x: xa + (xb - xa) * k, y: y - this.u * 0.25, z: za + (zb - za) * k, ry: a, s: KS() }); }
    const reg = opts.region ? regionMats(L, opts.region) : null;
    const { meshes } = instanced(opts.model || 'kk/floor_wood_2x6', list, L.root); if (reg) for (const m of meshes) m.material = darkMat(reg, m.material);
    const w = (opts.w || 2) * this.u / 2, b = L.box((xa + xb) / 2, y - this.u * 0.15, (za + zb) / 2, w, this.u * 0.15, len / 2, { ry: a });
    return b;
  },
  goo(reg, x, y, z, r) {
    const m = new THREE.Mesh(new THREE.CircleGeometry(r, 20), new THREE.MeshBasicMaterial({ color: 0x14040c, transparent: true, opacity: 0.85, depthWrite: false }));
    m.rotation.x = -PI / 2; m.position.set(x, y, z); this.L.root.add(m);
    const rim = new THREE.Mesh(new THREE.RingGeometry(r * 0.92, r, 24), new THREE.MeshBasicMaterial({ color: 0xff1840, transparent: true, opacity: 0.6, depthWrite: false })); rim.rotation.x = -PI / 2; rim.position.set(x, y + 0.01, z); this.L.root.add(rim);
    reg.goo.push({ m, rim, r, ph: rand(0, 6) });
  },
  // a dark crystal: break it (punch, push, dive, energy ball) to push the darkness back
  crystal(x, y, z, region, hp = 3) {
    const L = this.L, o = place('kk/diamond_red', x, y + 1.2, z, KS() * 2.4, 0, L.root);
    o.traverse((m) => { if (m.isMesh) { m.material = m.material.clone(); m.material.color.set(0x1a0612); m.material.emissive = new THREE.Color(0xff1030); m.material.emissiveIntensity = 0.55; } });
    const c = { o, x, y, z, hp, max: hp, region, dead: false }; this.crystals.push(c); if (region) { const rg = regionMats(this.L, region); rg.total += 2; rg.left += 2; } return c;
  },
  hitCrystal(c, n = 1) {
    if (c.dead) return; c.hp -= n; c.o.scale.multiplyScalar(0.92); fx.burst(V(c.x, c.y + 1.3, c.z), 0xff2a4a, 10, 5); sfx.bat(); G.shake = 0.25;
    if (c.hp > 0) return;
    c.dead = true; c.o.removeFromParent(); sfx.win(); fx.confetti(V(c.x, c.y + 1.5, c.z), 60);
    for (let k = 0; k < 26; k++) puffs.emit({ pos: V(c.x, c.y + 1.2, c.z), vel: V(rand(-5, 5), rand(3, 8), rand(-5, 5)), life: 1, size: 0.35, drag: 2, color: pick([0x111111, 0x2a0a18, 0xff2244]) });
    // nearby goo dries up
    const reg = this.L.regions?.[c.region]; if (reg) for (const g of reg.goo) if (Math.hypot(g.m.position.x - c.x, g.m.position.z - c.z) < 14) g.gone = true;
    this.evilDown(c.region, 2); this.onCrystal?.(c);
  },
  // an arch you can run through, but its two posts are solid
  arch(name, x, y, z, ry = 0, region) {
    const o = this.kk(name, x, y, z, ry, { solid: false, region }); const sz = bbox(o).getSize(V());
    const w = Math.max(sz.x, sz.z) / 2 - 0.3, cx = Math.cos(ry), cz = -Math.sin(ry);
    for (const k of [-1, 1]) this.L.box(x + cx * w * k, y + sz.y / 2, z + cz * w * k, 0.28, sz.y / 2, 0.28, { ry });
    return o;
  },
  // warp pipes: stand on top of one and you pop out of its partner
  pipe(x, y, z, color, id, to, region) {
    const o = this.kk('pipe_end_' + color, x, y, z, 0, { region }); const bb = bbox(o);
    const p = { o, x, y: bb.max.y, z, id, to, color, cd: 0 }; this.pipes.push(p); return p;
  },
  // a floor switch you stand on
  switchAt(x, y, z, id, region) { const o = this.kk('button_base_red', x, y, z, 0, { solid: false, region }); const s = { o, x, y, z, id, on: false }; this.switches.push(s); return s; },
  flag(x, y, z, color = 'blue') { const o = this.kk('flag_A_' + color, x, y, z, 0, { solid: false }); { const h = bbox(o).getSize(V()).y; this.L.box(x, y + h / 2, z, 0.12, h / 2, 0.12); } const f = { o, x, y, z, on: false }; this.flags.push(f); return f; },
  // the bright spirit that comes out of a freed monster
  spawnSpirit(kind, x, y, z) {
    const o = place(kind, x, y, z, 0.3, 0, this.L.root);
    const halo = new THREE.Mesh(new THREE.TorusGeometry(0.5, 0.05, 6, 24), new THREE.MeshBasicMaterial({ color: 0xfff3b0, transparent: true, opacity: 0.8 })); halo.rotation.x = PI / 2; halo.position.y = 0.9; o.add(halo);
    o.traverse((m) => { if (m.isMesh && m !== halo) { m.material = m.material.clone(); m.material.emissive = new THREE.Color(0xfff0c0); m.material.emissiveIntensity = 0.12; } });
    this.spirits.push({ o, kind, y0: y, t: 0, taken: false });
  },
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
  isDone(id) { return !!st().done[this.chapter + ':' + id]; },
  advice(id) {
    if (this.chapter !== 1 || !this.mira) { const nm = this.ch.missions.find((x) => x.main && !this.isDone(x.id)); if (nm) this.say([[MIRA() + ' 📻', S('Well done! Next you could try: ', 'برافو! الجاية ممكن تجرّب: ') + nm.name]]); return; }
    const nextMain = this.ch.missions.find((x) => x.main && !this.isDone(x.id));
    const say = { dark: S('The field can breathe again! Look how the colours come back.', 'الحقل رجع يتنفس! شوف الألوان بترجع إزاي.'), pipes: S('Pipe Valley is awake! You are a real pipe rider.', 'وادي الأنابيب صحي! إنت سوّاق أنابيب حقيقي.'), tower: S('You reached the top! I could see you from here.', 'وصلت للقمة! كنت شايفاك من هنا.'), sky: S('The sky island is free! The clouds are smiling.', 'الجزيرة الطايرة اتحررت! السحاب بيضحك.'), maze: S('You found all the lost spirits. They are so happy!', 'لقيت كل الأرواح التايهة. فرحانين قوي!'), hoops: S('What a flight!', 'إيه الطيران ده!'), park: S('You crossed the spinners! Brave Bolt.', 'عدّيت الدوّارات! بولت الشجاع.'), spirits: S('Your spirit friends love you.', 'أصحابك الأرواح بيحبوك.') }[id];
    const tip = nextMain ? S('Next you could try: ', 'الجاية ممكن تجرّب: ') + nextMain.name : S('All main missions are done! The arena gate in the north-east is open.', 'كل المهمات الأساسية خلصت! بوابة الساحة في الشمال الشرقي اتفتحت.');
    this.say([[MIRA(), (say ? say + ' ' : '') + tip]]);
  },
  complete(id) {
    const key = this.chapter + ':' + id; if (st().done[key]) return; st().done[key] = 1; persist();
    const m = this.mission(id); if (!m) return;
    sfx.win(); G.banner?.(S('Mission complete!', 'المهمة خلصت!'), true); fx.confetti(V(G.player.pos.x, G.player.pos.y + 2, G.player.pos.z), 120);
    if (m.reward) { save.coins += m.reward; persist(); setTimeout(() => toast('+' + m.reward + ' 🪙', 2), 900); }
    if (m.region) this.cleanse(m.region);
    if (this.missionId === id) this.missionId = null;
    m.onDone?.call(this); this.advice(id);
    this.refreshTrack();
    // the boss gate opens when every main mission is done
    if (this.ch.missions.filter((x) => x.main).every((x) => this.isDone(x.id))) this.ch.openBoss?.call(this);
  },
  evilDown(region, n = 1) {
    const reg = region && this.L.regions?.[region]; if (!reg || !reg.total) return; reg.left = Math.max(0, reg.left - n);
    reg.want = Math.min(reg.want, 0.15 + 0.85 * reg.left / reg.total); this.darkSum();
    if (!reg.left) { const m = this.ch.missions.find((x) => x.region === region && x.clearAll); if (m) this.complete(m.id); }
    // the goo near freed things dries up too
  },
  darkSum() { const regs = Object.values(this.L.regions); this.darkWant = regs.reduce((a, r) => a + r.want, 0) / regs.length; },
  cleanse(region) {
    const reg = this.L.regions?.[region]; if (!reg) return; reg.want = 0; for (const g of reg.goo) g.gone = true;
    this.darkSum();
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
    const el = trackUI(); if (!this.ch) return;
    const m = this.missionId && this.mission(this.missionId);
    const left = this.ch.missions.filter((x) => x.main && !this.isDone(x.id)).length;
    const html = m ? `<b>${m.name}</b><span>${m.prog ? m.prog.call(this) : m.desc}</span>` : `<b>${this.ch.title}</b><span>${left ? S('{n} main missions left · tap to choose', 'فاضل {n} مهمات أساسية · اضغط تختار').replace('{n}', left) : S('The boss gate is open!', 'بوابة الزعيم اتفتحت!')}</span>`;
    if (html !== this.ui.last) { this.ui.last = html; el.innerHTML = html + '<i>📜</i>'; }
  },
  // ---------------- input from the runners
  onFire(r) {
    if (r.busy) return;
    if (r.storm > 0 && this.zeroOK) return this.energyBall(r);
    r.swing(); this.meleeHit(r, 2.0, 1);
  },
  onPush(r) { this.meleeHit(r, 2.2, 1); },
  meleeHit(r, reach, n) {
    const f = { x: Math.sin(r.facing), z: Math.cos(r.facing) };
    const front = (p, rr) => { const dx = p.x - r.pos.x, dz = p.z - r.pos.z, d = Math.hypot(dx, dz); return d < rr && (dx * f.x + dz * f.z) / (d || 1) > 0.2 && Math.abs(p.y - r.pos.y) < 2.2; };
    for (const b of this.blobs) if (!b.dead && front(b.pos, reach)) b.hurt(n * (r.storm > 0 ? 2 : 1), f);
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
    r.reset(c.x + rand(-1, 1), c.y + 1.2, c.z + rand(-1, 1), c.facing ?? PI); r.body.velocity.set(0, 0, 0);
    fx.burst(V(c.x, c.y + 1, c.z), 0x9fd8ff, 14, 5); sfx.boing?.();
  },
  target(r) { return { x: r.pos.x, z: r.pos.z, stop: true }; },

  // timers that run on game time (they wait while the game is paused)
  later(sec, fn) { (this.timers ||= []).push({ t: sec, fn }); },
  update(dt) {
    this.t += dt;
    if (this.timers?.length) { for (const tm of this.timers) tm.t -= dt; const due = this.timers.filter((tm) => tm.t <= 0); this.timers = this.timers.filter((tm) => tm.t > 0); for (const tm of due) tm.fn.call(this); }
    this.talkUpdate(dt); this.ballsUpdate(dt);
    // darkness fades as regions get cleaned
    const regs = Object.values(this.L.regions || {});
    for (const reg of regs) if (Math.abs(reg.d - reg.want) > 0.002) { reg.d = damp(reg.d, reg.want, 1.2, dt); for (const c of reg.mats.values()) tint(c, reg.d); }
    for (const reg of regs) for (const g of reg.goo) { if (g.gone) { const s = Math.max(0.001, g.m.scale.x - dt * 0.8); g.m.scale.setScalar(s); g.rim.scale.setScalar(s); if (s < 0.01) { g.m.visible = g.rim.visible = false; } } else { g.rim.material.opacity = 0.35 + Math.sin(this.t * 3 + g.ph) * 0.25; } }
    this.dark = damp(this.dark, this.darkWant ?? 1, 0.8, dt);
    const d = this.dark * (this.ch.darkAmt ?? 0.75);
    scene.fog.color.setRGB(0.11 - d * 0.06, 0.05 - d * 0.03, 0.19 - d * 0.09); hemi.intensity = 1.25 - d * 0.35; sun.intensity = 2.0 - d * 0.6;
    if (Math.random() < dt * 10 * d && G.player) { const p = G.player.pos, a = rand(0, PI * 2), rr = rand(8, 20); puffs.emit({ pos: V(p.x + Math.cos(a) * rr, p.y + rand(0, 7), p.z + Math.sin(a) * rr), vel: V(rand(-0.3, 0.3), rand(0.4, 1), rand(-0.3, 0.3)), life: 2.5, size: 0.1, drag: 0.5, color: pick([0x2a0a18, 0x7a0a22, 0x110011]) }); }

    this.blobs = this.blobs.filter((b) => b.update(dt));
    for (const c of this.crystals) if (!c.dead) { c.o.rotation.y += dt * 1.2; c.o.position.y = c.y + 1.2 + Math.sin(this.t * 2 + c.x) * 0.2; if (Math.random() < dt * 6) puffs.emit({ pos: V(c.x + rand(-0.6, 0.6), c.y + 0.6, c.z + rand(-0.6, 0.6)), vel: V(0, rand(1, 2.5), 0), life: 1, size: 0.18, color: pick([0x220011, 0xff2244]) }); }
    // spirits float, and follow the one who freed them
    const me = this.locals();
    for (const s of this.spirits) {
      s.t += dt;
      if (!s.taken) {
        s.o.position.y = s.y0 + 0.8 + Math.sin(s.t * 2.4) * 0.3; s.o.rotation.y += dt * 1.5;
        for (const r of me) if (Math.hypot(r.pos.x - s.o.position.x, r.pos.z - s.o.position.z) < 1.8 && Math.abs(r.pos.y + 1 - s.o.position.y) < 2) {
          s.taken = r; const sp = st().spirits; const k = s.kind.replace('k/pet-', ''); sp[k] = (sp[k] || 0) + 1; persist(); sfx.coin(); fx.burst(s.o.position.clone(), 0xfff3b0, 14, 5);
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
        r.reset(q.x, q.y + 1.2, q.z, r.facing); r.body.velocity.set(Math.sin(r.facing) * 7, 11, Math.cos(r.facing) * 7); r.grounded = false;
        fx.burst(V(q.x, q.y + 0.8, q.z), 0x2ec45a, 18, 6); this.onPipe?.(p, q, r); break;
      }
    }
    // switches and flags
    for (const s of this.switches) if (!s.on) for (const r of me) if (Math.hypot(r.pos.x - s.x, r.pos.z - s.z) < 1.2 && Math.abs(r.pos.y - s.y) < 1.2) {
      s.on = true; s.o.position.y -= 0.15; s.o.traverse((m) => { if (m.isMesh) { m.material = m.material.clone(); m.material.emissive = new THREE.Color(0x2ee66a); m.material.emissiveIntensity = 0.8; } }); sfx.win(); fx.confetti(V(s.x, s.y + 1, s.z), 40); this.onSwitch?.(s); break;
    }
    for (const f of this.flags) if (!f.on) for (const r of me) if (Math.hypot(r.pos.x - f.x, r.pos.z - f.z) < 2.2 && Math.abs(r.pos.y - f.y) < 2) { f.on = true; this.cp = { x: f.x, y: f.y, z: f.z }; for (const o of this.flags) if (o !== f) o.on = o.on; toast(S('Checkpoint! You come back here if you fall', 'نقطة حفظ! لو وقعت هترجع هنا'), 1.8); sfx.coin(); fx.burst(V(f.x, f.y + 2, f.z), 0x6fb0ff, 20, 6); this.onFlag?.(f); break; }
    // area triggers
    for (const tr of this.triggers) if (!tr.done) for (const r of me) if (Math.hypot(r.pos.x - tr.x, r.pos.z - tr.z) < tr.r && (tr.y == null || Math.abs(r.pos.y - tr.y) < (tr.h || 3))) { tr.done = !tr.repeat; tr.fn.call(this, r); break; }
    // the tracking arrow over your head points at what you are doing
    const p = G.player; const tgt = p && (this.missionId ? this.mission(this.missionId)?.where?.call(this) : this.ch.hint?.call(this));
    if (p && tgt) {
      this.arrow.visible = true; this.arrow.position.set(p.pos.x, p.pos.y + 2.9, p.pos.z);
      this.arrow.rotation.set(0, Math.atan2(tgt.x - p.pos.x, tgt.z - p.pos.z) + PI / 2, 0); this.arrow.position.y += Math.sin(this.t * 4) * 0.1;
    } else this.arrow.visible = false;
    if (Math.floor(this.t * 4) !== Math.floor((this.t - dt) * 4)) this.refreshTrack();
    this.ch.update?.call(this, dt);
    if (this.boss) this.boss.update(dt);
  },
  // ---------------- chapter end
  chapterDone() {
    if (this.over) return; this.over = true; const s = st();
    if (!s.cleared.includes(this.chapter)) s.cleared.push(this.chapter); s.ch = Math.max(s.ch, this.chapter + 1); persist();
    const el = document.createElement('div'); el.id = 'stDone'; el.className = 'stDone';
    el.innerHTML = `<div class="card"><h2>${S('Chapter complete!', 'الفصل خلص!')}</h2><p>${this.ch.title}</p><div class="pc">🔷 ${s.pieces} / 7</div><button class="btn primary" id="stNext">${S('Next chapter', 'الفصل اللي بعده')}</button><button class="btn" id="stStay">${S('Keep exploring', 'كمّل استكشاف')}</button><button class="btn" id="stMenu">${S('Menu', 'القايمة')}</button></div>`;
    document.body.appendChild(el); sfx.win();
    el.querySelector('#stStay').onclick = () => { sfx.click(); el.remove(); this.over = false; };
    el.querySelector('#stMenu').onclick = () => { sfx.click(); el.remove(); G.toMenu?.(); };
    el.querySelector('#stNext').onclick = () => { sfx.click(); el.remove(); G.enterStory?.(Math.min(this.chapter + 1, 7)); };
  },
  // camera shots for little scenes: G.camShot is read by the play camera
  shot(pos, look) { G.camShot = pos ? { pos, look } : null; },
};

// ---------------------------------------------------------------- the boss: a big frog taken over by the darkness
class FrogBoss {
  constructor(m, x, y, z, opts = {}) {
    this.opts = opts; const mdl = M['mon/' + (opts.model || 'Frog')];
    this.m = m; this.o = SkeletonUtils.clone(mdl.scene); this.o.scale.setScalar(opts.s || 1.9); this.o.position.set(x, y, z); m.L.root.add(this.o);
    this.mats = possess(this.o); this.mixer = new THREE.AnimationMixer(this.o); this.anims = mdl.animations;
    this.hp = opts.hp || 6; this.max = this.hp; this.state = 'wait'; this.t = 0; this.y0 = y; this.home = V(x, y, z); this.dead = false; this.vy = 0; this.hits = 0; this.spawned = false;
    this.play('Idle');
    this.ring = new THREE.Mesh(new THREE.RingGeometry(0.9, 1.0, 40), new THREE.MeshBasicMaterial({ color: 0xff2244, transparent: true, opacity: 0, depthWrite: false, side: THREE.DoubleSide })); this.ring.rotation.x = -PI / 2; m.L.root.add(this.ring);
    this.stars = new THREE.Group(); for (let k = 0; k < 3; k++) { const s = place('kk/star_yellow', Math.cos(k * 2.1) * 0.9, 0, Math.sin(k * 2.1) * 0.9, KS() * 0.8, 0, this.stars); s.userData.k = k; } this.stars.visible = false; m.L.root.add(this.stars);
  }
  get pos() { return this.o.position; }
  play(n, once) { const c = this.anims.find((a) => a.name === n); if (!c) return; const a = this.mixer.clipAction(c); if (this.cur === a && !once) return; if (once) { a.reset(); a.setLoop(THREE.LoopOnce, 1); a.clampWhenFinished = true; } a.reset().play(); if (this.cur && this.cur !== a) this.cur.fadeOut(0.15); a.fadeIn(0.15); this.cur = a; }
  hurt(n, dir) {
    if (this.dead || this.state !== 'dizzy' || this.hitCd > 0) { if (!this.dead && this.state !== 'dizzy') { toast(S('Wait until it is dizzy!', 'استنى لما يدوخ!'), 1.2); } return; }
    this.hitCd = 0.45; this.hp -= n; this.hits++; this.play('HitReact', true); fx.burst(V(this.pos.x, this.pos.y + 2, this.pos.z), 0x220011, 14, 6); sfx.bat(); G.shake = 0.4;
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
    if (this.state === 'wait') { if (tgt) this.o.rotation.y = Math.atan2(tgt.pos.x - this.pos.x, tgt.pos.z - this.pos.z); if (this.t > 1.4 && tgt) { this.state = 'leap'; this.t = 0; this.play('Jump', true); this.from = this.pos.clone(); const dd = V(tgt.pos.x - this.pos.x, 0, tgt.pos.z - this.pos.z), L0 = dd.length(); this.to = V(this.pos.x + dd.x * Math.max(0, (L0 - 4.5) / (L0 || 1)), this.y0, this.pos.z + dd.z * Math.max(0, (L0 - 4.5) / (L0 || 1))); const d = this.to.clone().sub(this.home); if (d.length() > 16) this.to = this.home.clone().add(d.setLength(16)); } return; }
    if (this.state === 'leap') {
      const k = Math.min(1, this.t / 1.3); this.pos.lerpVectors(this.from, this.to, k); this.pos.y = this.y0 + Math.sin(k * PI) * 9;
      if (k >= 1) {
        this.state = 'dizzy'; this.t = 0; this.play('Jump_Land', true); G.shake = 1; sfx.boom?.();
        this.ring.position.set(this.pos.x, this.y0 + 0.08, this.pos.z); this.ring.scale.setScalar(1); this.ring.material.opacity = 0.9; this.ringT = 0;
        for (const r of ps) { const dx = r.pos.x - this.pos.x, dz = r.pos.z - this.pos.z, d = Math.hypot(dx, dz); if (d < 7 && r.grounded) r.knock(V(dx / (d || 1) * 12, 7, dz / (d || 1) * 12)); }
        fx.dust(V(this.pos.x, this.y0 + 0.1, this.pos.z), 22, 0x553344, 6);
        setTimeout(() => { if (this.state === 'dizzy') { this.play('Idle'); this.stars.visible = true; } }, 500);
      }
      return;
    }
    if (this.state === 'dizzy') {
      this.stars.position.set(this.pos.x, this.pos.y + 4.2, this.pos.z); this.stars.rotation.y += dt * 4;
      if (this.t > 3.6) { this.state = 'wait'; this.t = 0; this.stars.visible = false; this.hits = 0; }
    }
    if (this.ring.material.opacity > 0) { this.ringT += dt; this.ring.scale.setScalar(1 + this.ringT * 14); this.ring.material.opacity = Math.max(0, 0.9 - this.ringT * 1.6); }
  }
}

// ---------------------------------------------------------------- chapter 1: the Cubes Playground
const MIRA = () => S('Mira', 'ميرا');
const CHAPTERS = {
  1: {
    title: S('Chapter 1: The Cubes Playground', 'الفصل 1: ملعب المكعبات'), darkAmt: 0.8,
    spawn() { const T = 6 * 1.6; return st().tut ? { x: 0, y: 0, z: -20.65 * T + 2 * T, facing: PI } : { x: 0, y: 0, z: 4, facing: PI }; },
    missions: [
      { id: 'dark', main: true, region: 'field', reward: 150, name: S('Clean the Dark Field', 'نضّف الحقل المظلم'), desc: S('Break the 5 dark crystals in the west field.', 'اكسر بلّورات الظلام الخمسة في الحقل اللي في الغرب.'),
        prog() { const n = this.crystals.filter((c) => c.region === 'field' && c.dead).length; return S('Crystals: ', 'البلّورات: ') + n + ' / 5'; },
        where() { const c = this.crystals.find((x) => x.region === 'field' && !x.dead); return c || { x: -96, z: -120 }; } },
      { id: 'pipes', main: true, region: 'pipes', reward: 150, name: S('Wake up Pipe Valley', 'صحّي وادي الأنابيب'), desc: S('Use the green pipes and press the 3 red switches on the hills.', 'استخدم الأنابيب الخضرا ودوس على الزراير الحمرا التلاتة اللي على التلال.'),
        prog() { return S('Switches: ', 'الزراير: ') + this.switches.filter((s) => s.id.startsWith('pv') && s.on).length + ' / 3'; },
        where() { const s = this.switches.find((x) => x.id.startsWith('pv') && !x.on); if (!s) return null; const near = this.pipes.find((p) => p.region === 'pipes' && p.to === s.pipe); return Math.hypot(G.player.pos.x - s.x, G.player.pos.z - s.z) < 30 || !near ? s : near; } },
      { id: 'tower', main: true, region: 'tower', reward: 200, name: S('Top of the Block Tower', 'قمة برج المكعبات'), desc: S('Climb the tower in the north and grab the gold star at the top.', 'اطلع البرج اللي في الشمال وخد النجمة الدهبي اللي فوق.'),
        where() { return this.towerTop; } },
      { id: 'sky', main: true, clearAll: true, region: 'sky', reward: 200, name: S('The Sky Island', 'الجزيرة الطايرة'), desc: S('Hop up the floating blocks (north-west) and free the island in the sky.', 'اطلع على المكعبات الطايرة (شمال غرب) وحرّر الجزيرة اللي في السما.'),
        prog() { const r = this.L.regions.sky; return S('Darkness left: ', 'الظلام الباقي: ') + (r ? r.left : 0); }, where() { const b = this.blobs.find((x) => x.region === 'sky' && !x.dead) || this.crystals.find((x) => x.region === 'sky' && !x.dead); return b ? (b.pos || b) : this.skyPath; } },
      { id: 'maze', main: true, region: 'maze', reward: 200, name: S('Lost in the Block Maze', 'تايهين في متاهة المكعبات'), desc: S('Find the 3 lost little spirits in the maze (south-west).', 'لاقي الأرواح الصغيرة التلاتة التايهة في المتاهة (جنوب غرب).'),
        prog() { return S('Found: ', 'لقيت: ') + (this.lostFound || 0) + ' / 3'; }, where() { return this.mazeDoor; } },
      { id: 'hoops', reward: 150, name: S('Hoop Bay race', 'سباق خليج الحلقات'), desc: S('Fly through all 8 hoops in 80 seconds (south-east). The clock starts at the first hoop.', 'عدّي من الحلقات التمانية في 80 ثانية (جنوب شرق). الوقت بيبدأ من أول حلقة.'),
        prog() { return this.hoopT != null ? S('Hoops: ', 'الحلقات: ') + this.hoopN + ' / 8 · ' + Math.max(0, Math.ceil(80 - this.hoopT)) + 's' : S('Go to the first hoop', 'روح لأول حلقة'); }, where() { const h = this.hoops?.[this.hoopN || 0]; return h || null; } },
      { id: 'park', reward: 120, name: S('Spinner Park dash', 'تحدّي حديقة الدوّارات'), desc: S('Cross the spinning park in the east to the finish arch.', 'عدّي الحديقة اللي بتلف في الشرق لحد قوس النهاية.'),
        where() { const T = this.T; return { x: 18.5 * T, z: this.hz - 6.2 * T }; } },
      { id: 'spirits', reward: 100, name: S('Spirit friends', 'أصحاب الأرواح'), desc: S('Free 8 spirits from monsters.', 'حرّر 8 أرواح من الوحوش.'),
        prog() { return S('Spirits: ', 'الأرواح: ') + Math.min(8, this.freed || 0) + ' / 8'; }, where() { const b = this.blobs.find((x) => !x.dead); return b ? b.pos : null; } },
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
      this.kk('pillar_1x1x2', -T + 1, 1.5, -4.3 * T); this.kk('pillar_1x1x2', T - 1, 1.5, -4.3 * T);
      { const bar = this.kk('barrier_4x1x1_yellow', 0, 1.5 + 2.3, -4.3 * T, 0, { solid: false }); const bb = bbox(bar).getSize(V()); bar.scale.x *= (2 * T - 2) / bb.x; }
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
      { this.gate = this.kk('barrier_4x1x4_red', 0, 9, -13.05 * T, 0, { solid: false }); const bb = bbox(this.gate).getSize(V()); this.gate.scale.x *= 2 * T / bb.x; const b2 = bbox(this.gate), c = b2.getCenter(V()), s2 = b2.getSize(V()); this.gate.userData.body = L.box(c.x, c.y, c.z, s2.x / 2, s2.y / 2, s2.z / 2); }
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
      { this.bossGate = this.kk('barrier_4x1x4_red', 5.1 * T, 0, hz - 5.1 * T, PI / 4, { solid: false }); this.bossGate.userData.body = L.box(5.1 * T, 3, hz - 5.1 * T, 4, 3, 0.6, { ry: PI / 4 }); }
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
        this.hoops = []; for (let i = 0; i < isl.length - 1; i++) for (const k of [0.33, 0.7]) { if (this.hoops.length >= 8) break; const [x0, z0, y0] = isl[i], [x1, z1, y1] = isl[i + 1]; const x = x0 + (x1 - x0) * k, z = z0 + (z1 - z0) * k, y = Math.max(y0, y1) + 6; const o = place('kk/hoop_blue', x, y - 1.5, z, KS() * 2.2, Math.atan2(x1 - x0, z1 - z0), L.root); this.hoops.push({ o, x, y, z }); }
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
      this.cp = null; this.tut = st().tut ? 99 : 0; this.tutT = 0;
      if (st().tut) { this.gate.visible = false; this.gate.userData.body.collisionResponse = false; this.gate.userData.body.position.y = -60; }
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
  else if (step === 3 && me.some((r) => r.state === 'dive' && r.pos.z < -3.8 * T) && at(-4.4 * T)) { next([[MIRA(), S('That is a dark crystal. Hit it until it breaks!', 'دي بلّورة ظلام. اضربها لحد ما تتكسر!')]]); this.tutCrystal = this.crystal(0, 1.5, -5.6 * T, null, 2); }
  else if (step === 3 && this.tutT > 9 && at(-4.4 * T)) { this.tutT = 0; toast(S('Press dive while running!', 'دوس غطس وإنت بتجري!'), 2); }
  else if (step === 4 && this.tutCrystal?.dead) { next([[MIRA(), S('Look! A little monster full of darkness. Hit it, or jump on its head, to free it.', 'بص! وحش صغير مليان ظلام. اضربه، أو انط على راسه، عشان تحرّره.')]]); this.tutBlob = new DarkBlob(this.L, 'k/pet-GreenBlob', 0, 1.5, -6.2 * T, { hp: 1 }); this.blobs.push(this.tutBlob); }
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
  }
}
story.chapterIntro = function () {
  if (this.chapter === 1 && st().tut) this.say([[MIRA(), S('Welcome back! Pick a mission from the 📜 box.', 'أهلًا تاني! اختار مهمة من مربع 📜.')]]);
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
  this.triggers.push({ x: g.position.x, z: g.position.z, r: 2.6, fn() { g.visible = false; st().pieces = Math.max(st().pieces, this.chapter); persist(); sfx.win(); fx.confetti(g.position.clone(), 220); G.banner?.(S('Crystal piece!', 'قطعة من البلّورة!'), true); this.complete('boss'); this.later(1.5, () => this.chapterDone()); } });
  toast(S('Grab the crystal piece!', 'خد قطعة البلّورة!'), 2.5);
};

// ---------------------------------------------------------------- chapter 2: the Forest
const TRIBAL = () => S('Tribal', 'تريبال'), DK = () => S('Dark King', 'ملك الظلام');
// a tree that is solid: you bump into its trunk
story.tree = function (name, x, y, z, s, region) {
  const o = place(name, x, y, z, s, rand(0, PI * 2), this.L.root); if (region) darken(regionMats(this.L, region), o);
  const sz = bbox(o).getSize(V()); this.L.box(x, y + sz.y * 0.3, z, Math.max(0.35, sz.x * 0.09), sz.y * 0.3, Math.max(0.35, sz.z * 0.09)); return o;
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
      prog() { return S('Crystals: ', 'البلّورات: ') + this.crystals.filter((c) => c.region === 'grove' && c.dead).length + ' / 4'; }, where() { return this.crystals.find((c) => c.region === 'grove' && !c.dead); } },
    { id: 'river', main: true, region: 'river', reward: 180, name: S('Cross the Dark River', 'اعبر النهر المظلم'), desc: S('Ride the moving logs over the river and grab the star on the waterfall cliff.', 'اركب الجذوع اللي بتتحرك فوق النهر وخد النجمة اللي فوق جرف الشلال.'), where() { return this.cliffStar; } },
    { id: 'village', main: true, region: 'village', reward: 180, name: S('The Lost Villagers', 'أهل القرية التايهين'), desc: S('Find the 5 lost spirits of the tree village (west).', 'لاقي الأرواح الخمسة التايهة بتاعة قرية الشجر (غرب).'),
      prog() { return S('Found: ', 'لقيت: ') + (this.lostFound || 0) + ' / 5'; }, where() { const l = this.lost?.find((x) => !x.taken); return l ? l.o.position : null; } },
    { id: 'mush', main: true, region: 'mush', reward: 220, name: S('The Mushroom Brute', 'وحش الفطر'), desc: S('In the mushroom valley (east), free the giant mushroom monster.', 'في وادي الفطر (شرق)، حرّر وحش الفطر العملاق.'), where() { return this.mushHome; } },
    { id: 'fruit', reward: 120, name: S('Forest treats', 'خيرات الغابة'), desc: S('Collect 30 stars in the forest.', 'اجمع 30 نجمة في الغابة.'), prog() { return '⭐ ' + Math.min(30, this.L.coins.filter((c) => c.taken).length) + ' / 30'; }, where() { const c = this.L.coins.find((x) => !x.taken); return c || null; } },
    { id: 'spirits', reward: 120, name: S('Spirit friends', 'أصحاب الأرواح'), desc: S('Free 10 spirits from monsters.', 'حرّر 10 أرواح من الوحوش.'), prog() { return S('Spirits: ', 'الأرواح: ') + Math.min(10, this.freed || 0) + ' / 10'; }, where() { const b = this.blobs.find((x) => !x.dead); return b ? b.pos : null; } },
    { id: 'boss', hidden: true, show() { return this.bossOpen; }, name: S('The heart of the forest', 'قلب الغابة'), desc: S('The forest king waits for you in the north.', 'ملك الغابة مستنيك في الشمال.'), where() { return this.throne; } },
  ],
  build(L) {
    const T = 6 * this.u; this.T = T;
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
      { this.bossGate = this.kk('barrier_4x1x4_red', 0, 0, tz + 2.4 * T, 0, { solid: false }); const bb = bbox(this.bossGate).getSize(V()); this.bossGate.scale.x *= 3 * T / bb.x; this.bossGate.userData.body = L.box(0, 3, tz + 2.4 * T, 1.5 * T, 3, 0.6); }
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
  if (this.scene) return; const T = this.T, th = this.throne, p = G.player, tb = this.tribal;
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

MODES.story = story; MODE_LIST.push(story);
export const STORY_CHAPTERS = [
  { n: 1, name: S('The Cubes Playground', 'ملعب المكعبات'), icon: '🧊' }, { n: 2, name: S('The Forest', 'الغابة'), icon: '🌲' }, { n: 3, name: S('Ice Land', 'أرض الجليد'), icon: '❄️' },
  { n: 4, name: S('The Castle', 'القلعة'), icon: '🏰' }, { n: 5, name: S('Pirate Island', 'جزيرة القراصنة'), icon: '🏴‍☠️' }, { n: 6, name: S('Space Station', 'محطة الفضاء'), icon: '🚀' }, { n: 7, name: S('The Dark Country', 'دولة الظلام'), icon: '🌑' },
];
export const storyState = st;
export const storyHas = (n) => !!CHAPTERS[n];
