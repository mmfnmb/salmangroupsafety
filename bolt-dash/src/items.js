// Power boxes for the races: touch a spinning box and you get a power right away.
// Rocket (a big push forward), Spring shoes (three super jumps), Jelly bomb (thrown at the closest one ahead),
// Ghost (others pass through you and can't grab or push you) and Balloon (you float down slowly).
import { THREE, G, V, PI, rand, pick, fx, puffs, sfx, toast } from './core.js';
import { t } from './i18n.js';
import { groundAt } from './runner.js';

export const POWERS = {
  rocket: { name: () => t('Rocket!'), color: 0xff7a3d },
  spring: { name: () => t('Spring shoes! 3 super jumps'), color: 0x4be37a },
  jelly: { name: () => t('Jelly bomb!'), color: 0xff5fa2 },
  ghost: { name: () => t('Ghost! Nobody can push you'), color: 0xc9d6ff },
  balloon: { name: () => t('Balloon! Float down slowly'), color: 0x5bc8ff },
};
const KEYS = Object.keys(POWERS);

// a glowing box with a "?" on every side (drawn, so it looks the same everywhere)
let boxGeo = null, boxMat = null, ringMat = null;
function boxParts() {
  if (boxGeo) return;
  const S = 128, cv = document.createElement('canvas'); cv.width = cv.height = S; const x = cv.getContext('2d');
  const g = x.createLinearGradient(0, 0, S, S); g.addColorStop(0, '#ff5fa2'); g.addColorStop(0.5, '#ffd23f'); g.addColorStop(1, '#5bc8ff');
  x.fillStyle = g; x.fillRect(0, 0, S, S); x.strokeStyle = '#ffffff'; x.lineWidth = 10; x.strokeRect(5, 5, S - 10, S - 10);
  x.font = '900 92px sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.lineWidth = 8; x.strokeStyle = '#21124a'; x.strokeText('?', S / 2, S / 2 + 4); x.fillStyle = '#ffffff'; x.fillText('?', S / 2, S / 2 + 4);
  const tx = new THREE.CanvasTexture(cv); tx.colorSpace = THREE.SRGBColorSpace;
  boxGeo = new THREE.BoxGeometry(1, 1, 1); boxMat = new THREE.MeshStandardMaterial({ map: tx, emissive: 0xffffff, emissiveMap: tx, emissiveIntensity: 0.22, roughness: 0.5 });
  ringMat = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.5, depthWrite: false, blending: THREE.AdditiveBlending });
}

// put a few boxes across the course at each checkpoint, only where there is ground under them
export function placePowerBoxes(L, md) {
  boxParts(); L.powers = [];
  // where: every checkpoint after the start (a row across the course); loop races list their own checkpoints with a facing
  const spots = L.checkpoints.slice(1).map((c) => ({ x: c.x, y: c.y, z: c.z, w: c.w, ax: 1, az: 0 }));
  for (const c of md?.cps || []) if (!c.line) spots.push({ x: c.x, y: 0, z: c.z, w: 10, ax: Math.cos(c.f), az: -Math.sin(c.f) });
  for (const c of spots) {
    const n = c.w > 9 ? 3 : 2;
    for (let i = 0; i < n; i++) {
      const o = n === 3 ? (i - 1) * c.w * 0.28 : (i - 0.5) * c.w * 0.35, x = c.x + c.ax * o, z = c.z + c.az * o, g = groundAt(x, c.y + 2, z, 5); if (!g) continue;
      const y = g.hitPointWorld.y + 1.25, grp = new THREE.Group(); grp.position.set(x, y, z); L.root.add(grp);
      const box = new THREE.Mesh(boxGeo, boxMat); box.scale.setScalar(1.05); box.castShadow = true; grp.add(box);
      const ring = new THREE.Mesh(new THREE.TorusGeometry(0.95, 0.06, 8, 32), ringMat); ring.rotation.x = PI / 2; grp.add(ring);
      L.powers.push({ grp, box, ring, x, y, z, on: true, t: 0, ph: rand(0, 6) });
    }
  }
}

export function updatePowers(dt) {
  const L = G.level; if (!L?.powers) { tickRunners(dt); return; }
  for (const b of L.powers) {
    if (!b.on) { b.t -= dt; if (b.t <= 0) { b.on = true; b.grp.visible = true; b.grp.scale.setScalar(0.01); } continue; }
    b.ph += dt; b.box.rotation.set(0.35, b.ph * 1.6, 0.2); b.grp.position.y = b.y + Math.sin(b.ph * 2.2) * 0.18;
    const sc = b.grp.scale.x; if (sc < 1) b.grp.scale.setScalar(Math.min(1, sc + dt * 4));
    b.ring.scale.setScalar(1 + Math.sin(b.ph * 4) * 0.08);
    for (const r of G.runners) {
      if (r.out || r.finished || r.power || r.isRemote) continue;
      if (Math.hypot(r.pos.x - b.x, r.pos.z - b.z) < 1.25 && r.pos.y > b.y - 2.4 && r.pos.y < b.y + 0.8) { b.on = false; b.t = 7; b.grp.visible = false; fx.burst(V(b.x, b.y, b.z), 0xffd23f, 16, 6); givePower(r, (r.isPlayer && globalThis.__boltdash?.__forcePow) || pick(KEYS)); break; }
    }
  }
  tickRunners(dt);
}

function givePower(r, id) {
  const P = POWERS[id], f = V(Math.sin(r.facing), 0, Math.cos(r.facing));
  r.power = { id, t: 0 };
  if (r.isPlayer) { toast(P.name(), 1.8); sfx.pickup(); }
  if (id === 'rocket') { r.boostT = 1.7; r.boostDir = { x: f.x, z: f.z }; r.power.t = 1.7; const v = r.body.velocity; v.y = Math.max(v.y, 4); if (r.isPlayer) sfx.boing(); }
  else if (id === 'spring') { r.springJumps = 3; r.power.t = 12; }
  else if (id === 'ghost') { r.ghostT = 5; r.power.t = 5; ghostLook(r); r.body.collisionFilterMask &= ~2; } // (2 = other runners)
  else if (id === 'balloon') { r.floatT = 7; r.power.t = 7; r.balloon = balloonFor(r); }
  else if (id === 'jelly') { throwJelly(r); r.power = null; }
}

// the closest player ahead of you gets a wobbly pink jelly: slow and sticky for a moment
function throwJelly(r) {
  const p = r.pos, f = V(Math.sin(r.facing), 0, Math.cos(r.facing));
  let best = null, bd = 20;
  for (const o of G.runners) {
    if (o === r || o.out || o.finished || o.ghostT > 0) continue;
    const d = V(o.pos.x - p.x, 0, o.pos.z - p.z), l = d.length(); if (l > bd || l < 0.8) continue;
    if (d.normalize().dot(f) < 0.3) continue; best = o; bd = l;
  }
  const from = V(p.x, p.y + 1.6, p.z), to = best ? V(best.pos.x, best.pos.y + 1, best.pos.z) : V(p.x + f.x * 9, p.y + 0.5, p.z + f.z * 9);
  const blob = new THREE.Mesh(new THREE.IcosahedronGeometry(0.42, 1), new THREE.MeshStandardMaterial({ color: 0xff5fa2, roughness: 0.15, transparent: true, opacity: 0.85, emissive: 0x80104a, emissiveIntensity: 0.4 }));
  blob.position.copy(from); G.level.root.add(blob);
  const fl = { t: 0, dur: 0.55, from, to, blob, best };
  (G.level.jellies ||= []).push(fl);
  if (r.isPlayer) sfx.swing();
}

// see-through and pale, so everyone can tell nobody can touch you
let ghostMat = null;
export function ghostLook(r, on = true) {
  ghostMat ||= new THREE.MeshStandardMaterial({ color: 0xeaf2ff, emissive: 0x8899dd, emissiveIntensity: 0.35, roughness: 0.3, transparent: true, opacity: 0.45, depthWrite: false });
  r.model.traverse((o) => {
    if (!o.isMesh) return;
    if (on && !o.userData.ghostOrig) { o.userData.ghostOrig = o.material; o.material = Array.isArray(o.material) ? o.material.map(() => ghostMat) : ghostMat; }
    else if (!on && o.userData.ghostOrig) { o.material = o.userData.ghostOrig; o.userData.ghostOrig = null; }
  });
}

function balloonFor(r) {
  const g = new THREE.Group();
  const ball = new THREE.Mesh(new THREE.SphereGeometry(0.55, 16, 12), new THREE.MeshStandardMaterial({ color: pick([0xff5a6e, 0x5bc8ff, 0xffd23f, 0x4be37a]), roughness: 0.25 })); ball.scale.y = 1.15; ball.position.y = 1.4; g.add(ball);
  const str = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.015, 1.2, 4), new THREE.MeshBasicMaterial({ color: 0xffffff })); str.position.y = 0.6; g.add(str);
  G.level.root.add(g); return g;
}

// powers that last: count them down, and the flying jelly
function tickRunners(dt) {
  const L = G.level;
  for (const r of G.runners || []) {
    if (r.ghostT > 0) { r.ghostT -= dt; if (Math.random() < dt * 14) puffs.emit({ pos: V(r.pos.x + rand(-0.4, 0.4), r.pos.y + rand(0.2, 1.4), r.pos.z + rand(-0.4, 0.4)), vel: V(0, 0.6, 0), life: 0.5, size: 0.12, drag: 1, color: 0xeaf0ff }); if (r.ghostT <= 0 || r.out) { r.ghostT = 0; ghostLook(r, false); r.body.collisionFilterMask |= 2; } }
    if (r.floatT > 0) {
      r.floatT -= dt; const v = r.body.velocity; if (v.y < -2.4) v.y = -2.4;
      if (r.balloon) { r.balloon.position.set(r.pos.x, r.pos.y + 1.3, r.pos.z); r.balloon.rotation.z = Math.sin(G.t * 3) * 0.15; }
      if (r.floatT <= 0 || r.out) { r.floatT = 0; r.balloon?.removeFromParent(); r.balloon = null; if (!r.out) fx.burst(V(r.pos.x, r.pos.y + 2.7, r.pos.z), 0xffffff, 8, 4); }
    }
    if (r.power) { r.power.t -= dt; if (r.power.t <= 0) { r.power = null; r.springJumps = 0; } }
    if (r.boostT > 0 && r.power?.id === 'rocket' && Math.random() < dt * 30) puffs.emit({ pos: V(r.pos.x - Math.sin(r.facing) * 0.4, r.pos.y + 0.7, r.pos.z - Math.cos(r.facing) * 0.4), vel: V(-Math.sin(r.facing) * 3 + rand(-0.5, 0.5), rand(-0.3, 0.6), -Math.cos(r.facing) * 3), life: 0.35, size: 0.22, drag: 2, color: pick([0xff7a3d, 0xffd23f, 0xffffff]) });
  }
  if (!L?.jellies) return;
  for (let i = L.jellies.length - 1; i >= 0; i--) {
    const j = L.jellies[i]; j.t += dt; const k = Math.min(1, j.t / j.dur);
    if (j.best && !j.best.out) j.to.set(j.best.pos.x, j.best.pos.y + 1, j.best.pos.z);
    j.blob.position.set(j.from.x + (j.to.x - j.from.x) * k, j.from.y + (j.to.y - j.from.y) * k + Math.sin(k * PI) * 2, j.from.z + (j.to.z - j.from.z) * k);
    j.blob.scale.set(1 + Math.sin(j.t * 30) * 0.12, 1 - Math.sin(j.t * 30) * 0.1, 1);
    if (k >= 1) {
      j.blob.removeFromParent(); L.jellies.splice(i, 1);
      fx.burst(j.to, 0xff5fa2, 18, 5);
      for (const o of G.runners) if (!o.out && !o.finished && !(o.ghostT > 0) && o.pos.distanceTo(V(j.to.x, j.to.y - 1, j.to.z)) < 1.9) { o.slow(2.2); o.stun?.(0.7); const v = o.body.velocity; v.x *= 0.2; v.z *= 0.2; if (o.isPlayer) { toast(t('Jelly! You are all sticky'), 1.4); sfx.hit(); } }
    }
  }
}
