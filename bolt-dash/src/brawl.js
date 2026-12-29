// Knock-Off Party: everyone against everyone on a floating island. Knock the others off to score: whoever hit
// them last gets the point (2 with the Golden Blaster). First to the goal wins, or the most points when the time
// is up. You come straight back after a fall. Rules you choose (save.brawl): the goal, the Golden Blaster,
// powers that stay with you (fire, ice, boom, ghost), shield bubbles and weapon crates (blasters, boomerangs).
import { THREE, G, M, V, PI, rand, pick, fx, puffs, sfx, toast, save } from './core.js';
import { t } from './i18n.js';
import { Level } from './level.js';
import { MODES, MODE_LIST } from './modes.js';
import { giveWeapon, dropWeapon } from './weapons.js';
import { ghostLook } from './items.js';

export const brawlRules = () => ({ goal: 10, gold: true, powers: true, shields: true, weapons: true, ...(save.brawl || {}) });
const R = 12.5; // island radius
const POW = {
  fire: { col: 0xff7a3d, name: () => t('Fire fists! Your pushes hit much harder') },
  ice: { col: 0x8fe6ff, name: () => t('Ice fists! Your pushes freeze them') },
  boom: { col: 0xb070ff, name: () => t('Boom fists! Your pushes go boom') },
  ghost: { col: 0xeaf0ff, name: () => t('Ghost! You are hard to see and the bots lose you') },
};
const std = (c, o = {}) => new THREE.MeshStandardMaterial({ color: c, roughness: 0.5, ...o });
const live = () => G.runners.filter((r) => !r.out);

let boardEl = null;
function board(on, rows, goal) {
  if (!boardEl) { boardEl = document.createElement('div'); boardEl.id = 'brawlBoard'; boardEl.innerHTML = `<style>#brawlBoard{position:fixed;top:calc(env(safe-area-inset-top,0px) + 10px);left:50%;transform:translateX(-50%);z-index:6;display:flex;align-items:center;gap:5px;pointer-events:none;font-family:var(--body);max-width:60vw;flex-wrap:wrap;justify-content:center}
#brawlBoard .rows{display:contents}#brawlBoard .bb{display:flex;align-items:center;gap:5px;background:rgba(33,18,74,.75);color:#fff;border-radius:999px;padding:2px 10px;font-weight:800;font-size:12px;white-space:nowrap}
#brawlBoard .bb.me{background:#ffd23f;color:#21124a}#brawlBoard .bb b{font-size:14px}#brawlBoard .gl{background:#ff4a8a;color:#fff;border-radius:999px;padding:2px 10px;font-size:12px;font-weight:900;white-space:nowrap}
body.photo #brawlBoard{display:none}</style><div class="gl"></div><div class="rows"></div>`; document.body.appendChild(boardEl); }
  boardEl.hidden = !on; if (!on) return;
  boardEl.querySelector('.gl').textContent = t('First to {n} wins', { n: goal });
  const h = rows.map((r) => `<div class="bb${r.isPlayer ? ' me' : ''}">${r.name}<b>${r.pts || 0}</b></div>`).join('');
  const el = boardEl.querySelector('.rows'); if (el._h !== h) { el._h = h; el.innerHTML = h; }
}

const brawl = {
  id: 'brawl', name: t('Knock-Off Party'), short: t('Knock-off'), kind: 'survival', icon: 'target', camDist: 7.4, camPitch: 0.48,
  desc: t('Everyone against everyone! Push, shoot and throw the others off the island. Whoever knocked them off gets a point. First to the goal wins. Choose the rules yourself!'),
  get weapons() { const R2 = brawlRules(); return [R2.weapons && t('Boomerang + Blasters'), R2.gold && t('Golden Blaster'), R2.powers && t('Powers'), R2.shields && t('Shields')].filter(Boolean).join(' · ') || t('Just pushes'); },
  starsFor(r, won) { if (!won) return 0; const best = Math.max(...G.runners.filter((o) => o !== r).map((o) => o.pts || 0), 0); return (r.pts || 0) >= best + 3 ? 3 : (r.pts || 0) > best ? 2 : 1; },
  build() {
    const rules = this.rules = brawlRules();
    const L = new Level({ killY: -9, pickupPool: rules.weapons ? [{ id: 'push', w: 3 }, { id: 'boomerang', w: 4 }, { id: 'rapid', w: 1 }] : [] }); G.level = L;
    // the island: 2 m grass blocks in a circle, bricks on the edge ring
    const cells = [], edge = [];
    for (let x = -R + 1; x < R; x += 2) for (let z = -R + 1; z < R; z += 2) { const d = Math.hypot(x, z); if (d < R) (d > R - 2.2 ? edge : cells).push({ x, y: -1, z }); }
    L.inst('Cube_Grass_Single', cells); L.inst('Cube_Bricks', edge);
    for (const c of [...cells, ...edge]) L.box(c.x, -1, c.z, 1, 1, 1);
    // the golden blaster's pedestal in the middle
    const ped = new THREE.Mesh(new THREE.CylinderGeometry(1.5, 1.7, 0.5, 28), std(0xffe9a8, { metalness: 0.2 })); ped.position.set(0, 0.25, 0); ped.castShadow = ped.receiveShadow = true; L.root.add(ped);
    const trim = new THREE.Mesh(new THREE.TorusGeometry(1.6, 0.08, 6, 28), std(0xffc93c, { metalness: 0.6, roughness: 0.3 })); trim.rotation.x = -PI / 2; trim.position.set(0, 0.5, 0); L.root.add(trim);
    L.box(0, 0.25, 0, 1.1, 0.25, 1.1);
    // springs, and a few short walls to hide behind
    for (let k = 0; k < 4; k++) { const a = k * PI / 2 + PI / 4; L.spring(Math.cos(a) * 8.2, Math.sin(a) * 8.2, 0, 19); }
    for (let k = 0; k < 4; k++) { const a = k * PI / 2; const x = Math.cos(a) * 5.2, z = Math.sin(a) * 5.2; L.model('k/crate-strong', x, 0, z, 1.6, a); L.box(x, 0.8, z, 0.8, 0.8, 0.8); }
    // weapon crates, power orbs and shield bubbles
    if (rules.weapons) { for (let k = 0; k < 4; k++) { const a = k * PI / 2 + 0.6; L.pickup(Math.cos(a) * 9.5, 0, Math.sin(a) * 9.5); } L.pickups.forEach((p) => { p.respawn = 7; }); }
    this.orbs = [];
    const orb = (x, z, kind) => { const g = new THREE.Group(); g.position.set(x, 1.1, z); L.root.add(g);
      const col = kind === 'shield' ? 0x5bc8ff : 0xffffff, m = new THREE.Mesh(new THREE.IcosahedronGeometry(0.42, 1), std(col, { emissive: col, emissiveIntensity: 0.5, roughness: 0.2 })); g.add(m);
      const ring = new THREE.Mesh(new THREE.TorusGeometry(0.7, 0.05, 6, 24), new THREE.MeshBasicMaterial({ color: col, transparent: true, opacity: 0.6 })); ring.rotation.x = PI / 2; g.add(ring);
      this.orbs.push({ g, m, ring, x, z, kind, on: true, t: 0, pow: null }); };
    if (rules.powers) for (let k = 0; k < 3; k++) { const a = k * PI * 2 / 3 + 0.2; orb(Math.cos(a) * 3.2, Math.sin(a) * 3.2, 'power'); }
    if (rules.shields) for (const a of [PI * 0.25, PI * 1.25]) orb(Math.cos(a) * 10.4, Math.sin(a) * 10.4, 'shield');
    this.orbs.forEach((o) => this.rollOrb(o));
    L.scenery(40, -40, 30);
    this.time = 180; this.t = 0; this.goldT = 14; this.goldOn = null; this.ended = false; this.endT = 0;
    this.fly = [[0, 24, 24, 0, 0, 0], [16, 5, 6, 0, 1, 0], [0, 7, 15, 0, 1, 0]];
  },
  rollOrb(o) { if (o.kind !== 'power') return; o.pow = pick(['fire', 'fire', 'fire', 'ice', 'ice', 'ice', 'boom', 'boom', 'ghost']); const c = POW[o.pow].col; o.m.material.color.setHex(c); o.m.material.emissive.setHex(c); o.ring.material.color.setHex(c); },
  spawn(i, n) { const a = (i / n) * PI * 2; return { x: Math.cos(a) * 7, y: 0, z: Math.sin(a) * 7, facing: Math.atan2(-Math.cos(a), -Math.sin(a)) }; },
  goalText() { return t('Knock the others off! First to {n} points wins', { n: this.rules.goal }); },
  resultText() { const w = this.leaders()[0]; return w ? t('{p} won with {n} knock-offs!', { p: w.name, n: w.pts || 0 }) : ''; },
  hudInfo() { const me = G.player; return { value: me?.pts || 0, label: t('Your points · {s}s left', { s: Math.max(0, Math.ceil(this.time)) }) }; },
  leaders() { const top = Math.max(0, ...G.runners.map((r) => r.pts || 0)); return top > 0 ? G.runners.filter((r) => (r.pts || 0) === top) : []; },
  survivors() { return this.leaders(); },
  // who hit you last (within 5 s) gets the point when you fall
  hitBy(r, by, gold) { if (!by || by === r) return; r.lastBy = by; r.lastT = G.t; r.lastGold = !!gold; },
  onPushHit(r, o, a) {
    this.hitBy(o, r);
    const p = r.bp; if (!p) return;
    const v = o.body.velocity;
    if (p === 'fire') { v.x *= 1.45; v.z *= 1.45; v.y = Math.max(v.y, 6); fx.burst(V(o.pos.x, o.pos.y + 1, o.pos.z), 0xff7a3d, 18, 6); sfx.boom(); }
    else if (p === 'ice') { o.freeze(1.2); fx.burst(V(o.pos.x, o.pos.y + 1, o.pos.z), 0x8fe6ff, 16, 4); }
    else if (p === 'boom') { const c = V(o.pos.x + Math.sin(a) * 0.5, o.pos.y + 0.5, o.pos.z + Math.cos(a) * 0.5); fx.boom(c, 1.1); sfx.boom();
      for (const q of live()) { if (q === r) continue; const dx = q.pos.x - c.x, dz = q.pos.z - c.z, d = Math.hypot(dx, dz); if (d > 2.6 || d < 0.01) continue; q.knock({ x: (dx / d) * 9, y: 6, z: (dz / d) * 9 }); this.hitBy(q, r); } }
    else if (p === 'ghost') { v.x *= 1.15; v.z *= 1.15; }
  },
  onShot(r, by, id) { this.hitBy(r, by, id === 'gold'); },
  onFall(r) {
    const by = r.lastBy && G.t - r.lastT < 5 && !by_out(r.lastBy) ? r.lastBy : null;
    if (by && !this.ended) {
      const n = r.lastGold ? 2 : 1; by.pts = (by.pts || 0) + n;
      fx.confetti(V(by.pos.x, by.pos.y + 2, by.pos.z), by.isPlayer ? 40 : 10);
      if (by.isPlayer) { toast(`+${n} ${t('Knock-off!')} (${r.name})`, 1.4); sfx.coin(); }
      if (r.isPlayer) toast(t('{p} knocked you off!', { p: by.name }), 1.4);
      if (by.pts >= this.rules.goal) { this.ended = true; this.endT = 1.6; toast(t('{p} reached {n} points!', { p: by.name, n: this.rules.goal }), 2.4); sfx.win(); fx.confetti(V(by.pos.x, by.pos.y + 2, by.pos.z), 160); }
    } else if (r.isPlayer) toast(t('Oops! Back you go'), 1);
    r.lastBy = null;
    if (r.weapon) { const g = r.weapon.id === 'gold'; dropWeapon(r); if (g) { this.goldOn = null; this.goldT = 8; } }
    r.shieldN = 0;
    // back in from the sky, somewhere with nobody close
    let best = null, bs = -1; for (let k = 0; k < 8; k++) { const a = rand(0, PI * 2), d = rand(2.5, 8.5), x = Math.cos(a) * d, z = Math.sin(a) * d; const s = Math.min(...live().filter((q) => q !== r).map((q) => Math.hypot(q.pos.x - x, q.pos.z - z)), 99); if (s > bs) { bs = s; best = { x, z, a }; } }
    r.reset(best.x, 7, best.z, best.a + PI); r.ghostT = 1.6;
  },
  update(dt) {
    this.t += dt; if (!this.ended) this.time -= dt;
    const al = live();
    // orbs: power (stays with you to the end) or shield (a bubble that blocks 3 hits)
    for (const o of this.orbs) {
      if (!o.on) { o.t -= dt; if (o.t <= 0) { o.on = true; o.g.visible = true; this.rollOrb(o); } continue; }
      o.m.rotation.y += dt * 2; o.m.rotation.x += dt; o.g.position.y = 1.1 + Math.sin(this.t * 3 + o.x) * 0.15; o.ring.rotation.z += dt;
      for (const r of al) { if (Math.hypot(r.pos.x - o.x, r.pos.z - o.z) > 1.1 || r.pos.y > 2.2) continue;
        if (o.kind === 'shield') { if (r.shieldN > 0) continue; r.shieldN = 3; if (r.isPlayer) { toast(t('Shield! It blocks 3 hits'), 1.6); sfx.pickup(); } }
        else { if (r.bp === o.pow) continue; if (r.bp === 'ghost') ghostLook(r, false); r.bp = o.pow; if (o.pow === 'ghost') ghostLook(r, true); if (r.isPlayer) { toast(POW[o.pow].name(), 2); sfx.pickup(); } }
        o.on = false; o.t = o.kind === 'shield' ? 12 : 9; o.g.visible = false; fx.burst(V(o.x, 1.1, o.z), o.kind === 'shield' ? 0x5bc8ff : POW[o.pow].col, 16, 5); break; }
    }
    // the bubbles and the power sparkles
    for (const r of G.runners) {
      if (r.shieldN > 0 && !r.out) { if (!r.bubble) { r.bubble = new THREE.Mesh(new THREE.SphereGeometry(1.05, 20, 14), new THREE.MeshBasicMaterial({ color: 0x5bc8ff, transparent: true, opacity: 0.22, depthWrite: false, blending: THREE.AdditiveBlending })); G.level.root.add(r.bubble); }
        r.bubble.visible = true; r.bubble.position.set(r.pos.x, r.pos.y + 0.85, r.pos.z); r.bubble.material.opacity = 0.12 + r.shieldN * 0.05 + Math.sin(this.t * 6) * 0.03; }
      else if (r.bubble) r.bubble.visible = false;
      if (r.bp && r.bp !== 'ghost' && !r.out && Math.random() < dt * 10) puffs.emit({ pos: V(r.pos.x + Math.sin(r.facing) * 0.5 + rand(-0.2, 0.2), r.pos.y + 0.9, r.pos.z + Math.cos(r.facing) * 0.5 + rand(-0.2, 0.2)), vel: V(0, 1, 0), life: 0.45, size: 0.14, drag: 1, color: POW[r.bp].col });
    }
    // the Golden Blaster: shows up on the pedestal now and then (only one at a time)
    if (this.rules.gold && !this.ended) {
      const held = G.runners.some((r) => r.weapon?.id === 'gold');
      if (!held && !this.goldOn) { this.goldT -= dt; if (this.goldT <= 0) { const g = new THREE.Group(); g.position.set(0, 1.4, 0); G.level.root.add(g); const m = M_gold(); g.add(m); this.goldOn = g; toast(t('The Golden Blaster is in the middle!'), 2); sfx.star(); fx.confetti(V(0, 2, 0), 40); } }
      if (this.goldOn) { this.goldOn.rotation.y += dt * 2.5; this.goldOn.position.y = 1.5 + Math.sin(this.t * 3) * 0.15; if (Math.random() < dt * 12) puffs.emit({ pos: V(rand(-0.6, 0.6), 1.2, rand(-0.6, 0.6)), vel: V(0, 1.4, 0), life: 0.6, size: 0.12, drag: 1, color: 0xffd23f });
        for (const r of al) if (!r.weapon && !(r.ghostT > 0) && Math.hypot(r.pos.x, r.pos.z) < 1.4 && r.pos.y < 2.2) { giveWeapon(r, 'gold'); this.goldOn.removeFromParent(); this.goldOn = null; this.goldT = 22; if (!r.isPlayer) toast(t('{p} has the Golden Blaster!', { p: r.name }), 1.6); break; } }
      if (held) this.goldT = 22;
    }
    board(true, [...G.runners].sort((a, b) => (b.pts || 0) - (a.pts || 0)).slice(0, 4), this.rules.goal);
    if (this.ended) { this.endT -= dt; if (this.endT <= 0 && !this.over) { this.over = true; G.endRound(); } return; }
    if (this.time <= 0 && !this.over) { this.ended = true; this.over = true; G.endRound(); }
    // bots don't walk off by themselves
    for (const r of al) { if (r.isPlayer || r.isPlayer2 || r.isRemote || !r.grounded || r.state !== 'run') continue; const d = Math.hypot(r.pos.x, r.pos.z); if (d < R - 1.6) continue; const v = r.body.velocity, ux = r.pos.x / d, uz = r.pos.z / d, out = v.x * ux + v.z * uz; if (out > 0) { v.x -= ux * out; v.z -= uz * out; } }
  },
  // ---- bots: grab the gold, orbs and crates close by, then go push someone near the edge from the inside
  target(r, dt) {
    if (this.ended) return null;
    const p = r.pos, ai = r.ai;
    if (this.goldOn && !r.weapon && Math.hypot(p.x, p.z) < 9) return { x: 0, z: 0, near: 0.2, avoidHoles: true };
    const foes = live().filter((o) => o !== r && !(o.ghostT > 0) && !(o.bp === 'ghost' && Math.random() < 0.7 && Math.hypot(o.pos.x - p.x, o.pos.z - p.z) > 3));
    if (r.weapon) { const f = foes.sort((a, b) => Math.hypot(a.pos.x - p.x, a.pos.z - p.z) - Math.hypot(b.pos.x - p.x, b.pos.z - p.z))[0]; if (f) return { x: f.pos.x, z: f.pos.z, near: r.weapon.id === 'boomerang' ? 6 : 5, avoidHoles: true }; }
    const near = (x, z) => Math.hypot(x - p.x, z - p.z) < 6.5;
    const orb = this.orbs.find((o) => o.on && near(o.x, o.z) && (o.kind === 'shield' ? !(r.shieldN > 0) : !r.bp));
    if (orb) return { x: orb.x, z: orb.z, near: 0.2, avoidHoles: true };
    const box = !r.weapon && G.level.pickups.find((k) => k.on && near(k.x, k.z)); if (box) return { x: box.x, z: box.z, near: 0.2, avoidHoles: true };
    // someone to push: close to me and close to the edge is best; come at them from the middle side
    ai.foeT = (ai.foeT || 0) - dt; if (!ai.foe || ai.foe.out || ai.foeT <= 0) { ai.foeT = rand(2, 4); ai.foe = foes.sort((a, b) => (Math.hypot(a.pos.x - p.x, a.pos.z - p.z) - Math.hypot(a.pos.x, a.pos.z) * 1.2) - (Math.hypot(b.pos.x - p.x, b.pos.z - p.z) - Math.hypot(b.pos.x, b.pos.z) * 1.2))[0]; }
    const f = ai.foe; if (!f) return { x: rand(-4, 4), z: rand(-4, 4), avoidHoles: true };
    const fd = Math.max(0.5, Math.hypot(f.pos.x, f.pos.z)), ux = f.pos.x / fd, uz = f.pos.z / fd, d = Math.hypot(f.pos.x - p.x, f.pos.z - p.z);
    return d > 2.4 ? { x: f.pos.x - ux * 1.6, z: f.pos.z - uz * 1.6, near: 0.4, avoidHoles: true } : { x: f.pos.x, z: f.pos.z, near: 0.6, avoidHoles: true };
  },
  cleanup() {
    board(false);
    for (const r of G.runners || []) { if (r.bp === 'ghost') ghostLook(r, false); r.bp = null; r.shieldN = 0; r.bubble?.removeFromParent(); r.bubble = null; r.pts = 0; r.lastBy = null; }
  },
};
const by_out = (r) => !r || !G.runners.includes(r);
// the golden blaster on its pedestal (a gold copy of the push blaster)
const GOLD = new THREE.MeshStandardMaterial({ color: 0xffc93c, metalness: 0.85, roughness: 0.25, emissive: 0x7a5200, emissiveIntensity: 0.35 });
export const goldMat = () => GOLD;
function M_gold() {
  const src = M['k/blaster-a'] ? M['k/blaster-a'].scene.clone() : new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.3, 1), GOLD);
  src.traverse((o) => { if (o.isMesh) o.material = GOLD; }); const g = new THREE.Group(); const b = new THREE.Box3().setFromObject(src), s = 1.2 / Math.max(0.01, b.getSize(V()).length()); src.scale.multiplyScalar(s); g.add(src); return g;
}
MODES.brawl = brawl; MODE_LIST.push(brawl);
