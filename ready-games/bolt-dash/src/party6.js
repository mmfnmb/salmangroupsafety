// Three classic rounds with our own names and maps: Tail Thief, Spinner Jump and Barrel Ride.
// They register themselves into MODES / MODE_LIST when this module loads (like party3.js).
import { THREE, CANNON, G, V, PI, rand, pick, clamp, world, fx, sfx, toast, matGround, G_STATIC, G_RUNNER } from './core.js';
import { t } from './i18n.js';
import { Level } from './level.js';
import { MODES, MODE_LIST } from './modes.js';
import { tileGrid } from './party.js';

const glowMat = (c, o = 0.35) => new THREE.MeshBasicMaterial({ color: c, transparent: true, opacity: o, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide });
const angDiff = (a, b) => Math.atan2(Math.sin(a - b), Math.cos(a - b));

// ======================================================================= TAIL THIEF
// Some players start with a fluffy tail. Grab someone who has one to take it! When the time runs out,
// only the players holding a tail go through.
const TAIL_COLS = [[0xff8a3d, 0xffd2a8], [0xff5fa2, 0xffd0e6], [0x8f7bff, 0xe2dbff], [0x3fd0ff, 0xd6f6ff]];
function makeTail() {
  const g = new THREE.Group(), [c1, c2] = pick(TAIL_COLS);
  const m1 = new THREE.MeshStandardMaterial({ color: c1, roughness: 0.85 }), m2 = new THREE.MeshStandardMaterial({ color: c2, roughness: 0.9 });
  // a chain of puffs that gets fatter and lighter towards the tip
  const parts = [[0, 0, 0, 0.16, m1], [0, 0.08, -0.2, 0.21, m1], [0, 0.2, -0.42, 0.26, m1], [0, 0.36, -0.6, 0.27, m2]];
  for (const [x, y, z, r, m] of parts) { const s = new THREE.Mesh(new THREE.IcosahedronGeometry(r, 1), m); s.position.set(x, y, z); s.castShadow = true; g.add(s); }
  const glow = new THREE.Mesh(new THREE.SphereGeometry(0.42, 12, 8), glowMat(c1, 0.22)); glow.position.set(0, 0.3, -0.48); g.add(glow);
  g.scale.setScalar(1.45); g.userData.glow = glow; return g;
}
const tails = {
  id: 'tails', name: t('Tail Thief'), short: t('Tails'), kind: 'survival', icon: 'star', noLift: true,
  desc: t('Some players have a fluffy tail. Grab them to steal it! When the time is up, only players with a tail go through'), weapons: t('Grab to steal'),
  build() {
    const L = new Level({ killY: -10 }); G.level = L;
    const H = 18; L.floor(-H, H, H, -H); L.fence(-H, H, H, H); L.fence(-H, -H, H, -H); L.fence(-H, H, -H, -H); L.fence(H, H, H, -H);
    // a play park: a big hill in the middle with ramps, crates to hide behind, springs and two sweepers
    const cells = []; for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) cells.push({ x: a * 2, y: 1, z: b * 2, s: 1 });
    L.inst('Cube_Bricks', cells); L.box(0, 1, 0, 3, 1, 3);
    for (const [x, z] of [[-4.6, 0], [4.6, 0], [0, 4.6], [0, -4.6]]) L.spring(x, z, 0, 15);
    for (const [x, z] of [[-10, -10], [10, 10], [-10, 10], [10, -10], [-13, 0], [13, 0], [0, 13], [0, -13]]) { L.model('Cube_Crate', x, 0.5, z, 1.3); L.box(x, 0.6, z, 0.7, 0.6, 0.7); }
    L.sweeper(-10, 0, 0, 3.4, 0.9); L.sweeper(10, 0, 0, 3.4, -0.9);
    L.scenery(56, -56, 32, { towers: [[-40, -14, 3], [42, 12, 3]] });
    this.H = H; this.t = 0; this.T = 70; this.started = false; this.lastSec = -1;
    this.fly = [[0, 30, 28, 0, 0, 0], [16, 9, 8, 0, 1, 0], [0, 9, 15, 0, 1, 0]];
  },
  spawn(i, n) { const a = (i / n) * PI * 2 + 0.2; return { x: Math.cos(a) * 14, y: 0, z: Math.sin(a) * 14, facing: Math.atan2(-Math.cos(a), -Math.sin(a)) }; },
  give(r, on) {
    r.tail = on;
    if (on && !r.tailObj) { r.tailObj = makeTail(); G.level.root.add(r.tailObj); }
    if (r.tailObj) r.tailObj.visible = on;
  },
  start() {
    // as many tails as there are places to go through (in the Show), else half the players
    const live = G.runners.filter((r) => !r.out), n = clamp(G.roundQ ?? Math.ceil(live.length / 2), 1, live.length - 1);
    const order = live.slice().sort(() => Math.random() - 0.5);
    order.forEach((r, i) => this.give(r, i < n));
    if (G.player) toast(G.player.tail ? t('You have a tail! Run, keep it safe!') : t('Grab someone with a tail to steal it!'), 2.6);
    this.started = true;
  },
  update(dt) {
    if (!this.started) this.start();
    this.t += dt;
    for (const r of G.runners) {
      r.tailSafe = Math.max(0, (r.tailSafe || 0) - dt);
      if (r.out) { if (r.tailObj) r.tailObj.visible = false; continue; }
      // steal: grab a tail holder, or dive into them
      if (!r.tail) {
        let o = r.grabbed && r.grabbed.tail ? r.grabbed : null;
        if (!o && r.state === 'dive') o = G.runners.find((q) => q !== r && q.tail && !q.out && Math.hypot(q.pos.x - r.pos.x, q.pos.z - r.pos.z) < 1.25 && Math.abs(q.pos.y - r.pos.y) < 1.2);
        if (o && !(o.tailSafe > 0)) {
          this.give(o, false); this.give(r, true); r.tailSafe = 1.6; o.stun?.(0.45);
          fx.burst(V(r.pos.x, r.pos.y + 1, r.pos.z), 0xffd23f, 18, 6); sfx.star();
          if (r.isPlayer) toast(t('Got it! Now keep it!'), 1.6); else if (o.isPlayer) toast(t('Your tail got stolen! Take one back!'), 1.8);
          r.grabbed = null; if (r.hands) r.hands.l = r.hands.r = null;
        }
      }
      // the tail sits on the back and wags
      const tl = r.tailObj; if (!tl || !r.tail) continue;
      const f = r.model.rotation.y, wag = Math.sin(G.t * 9 + r.pos.x) * 0.35;
      tl.position.set(r.pos.x - Math.sin(f) * 0.38, r.pos.y + 0.62, r.pos.z - Math.cos(f) * 0.38); tl.rotation.set(0, f + wag, 0);
      tl.userData.glow.material.opacity = r.tailSafe > 0 ? 0.25 + Math.sin(G.t * 30) * 0.15 : 0.22;
    }
    const left = Math.ceil(this.T - this.t);
    if (left !== this.lastSec) { this.lastSec = left; if (left <= 5 && left > 0) sfx.tick(); }
    if (this.t >= this.T) {
      G.endRound();
      for (const r of G.runners) if (!r.tail && !r.out) G.eliminate(r);
    }
  },
  survivors() { return G.runners.filter((r) => r.tail && !r.out); },
  onFall(r) { r.reset(rand(-6, 6), 1, rand(-6, 6), 0); },
  hudInfo() { return { value: Math.max(0, Math.ceil(this.T - this.t)), label: G.player?.tail ? t('You have a tail! Keep it!') : t('Steal a tail!') }; },
  target(r, dt) {
    const p = r.pos, ai = r.ai, H = this.H - 2;
    ai.gT = Math.max(0, (ai.gT || 0) - dt);
    if (!r.tail) {
      // chase the closest tail you can take; grab when close
      let best = null, bd = 1e9;
      for (const o of G.runners) { if (o === r || o.out || !o.tail || o.tailSafe > 0) continue; const d = Math.hypot(o.pos.x - p.x, o.pos.z - p.z) + (o.isPlayer ? -1 : 0); if (d < bd) { bd = d; best = o; } }
      if (!best) return { x: p.x, z: p.z, stop: true };
      if (bd < 1.5 && ai.gT <= 0 && Math.random() < dt * 6 * ai.skill) { r.input.grab = true; ai.gT = 0.9; ai.grabT = 0.7; }
      const lead = Math.min(1, bd / 6), v = best.body.velocity;
      return { x: best.pos.x + v.x * lead * 0.3, z: best.pos.z + v.z * lead * 0.3, near: 0.2, dive: bd < 2.4 && bd > 1.1 && Math.random() < ai.skill * 0.4 };
    }
    // a tail: run away from the closest thief, curving along the walls instead of into them
    let th = null, td = 1e9;
    for (const o of G.runners) { if (o === r || o.out || o.tail) continue; const d = Math.hypot(o.pos.x - p.x, o.pos.z - p.z); if (d < td) { td = d; th = o; } }
    if (!th || td > 9) { ai.wob = (ai.wob || rand(0, 6)) + dt * 0.5; return { x: Math.cos(ai.wob) * 8, z: Math.sin(ai.wob) * 8, near: 1 }; }
    let ax = p.x - th.pos.x, az = p.z - th.pos.z; const l = Math.hypot(ax, az) || 1; ax /= l; az /= l;
    let tx = p.x + ax * 5, tz = p.z + az * 5;
    if (Math.abs(tx) > H || Math.abs(tz) > H) { const sd = (ai.side ??= Math.random() < 0.5 ? 1 : -1); tx = p.x - az * 5 * sd; tz = p.z + ax * 5 * sd; }
    return { x: clamp(tx, -H, H), z: clamp(tz, -H, H), near: 0.3 };
  },
  cleanup() { for (const r of G.runners) { r.tail = false; r.tailObj = null; } },
};

// ======================================================================= SPINNER JUMP
// A round island with two spinning bars: jump the low one, but don't jump into the high one!
// The bars speed up, and slices of the island fall away. The last ones standing win.
const spinbar = {
  id: 'spinbar', name: t('Spinner Jump'), short: t('Spinner'), kind: 'survival', icon: 'hex', noAbilities: true, noHop: true, noDive: true, noPush: true,
  desc: t('Jump over the low spinning bar, but stay down when the high one comes! They get faster and the island breaks apart'), weapons: t('Push + Grab'),
  build() {
    const L = new Level({ killY: -12 }); G.level = L;
    const cells = [], N = 12;
    for (let x = -N; x <= N; x++) for (let z = -N; z <= N; z++) { const d = Math.hypot(x, z); if (d < N + 0.3 && d > 1.4) cells.push({ x, z, color: [0xffe0a3, 0xffc6d9, 0xc8f0ff, 0xd8ffc2][Math.floor((Math.atan2(z, x) + PI) / (PI / 4)) % 4] }); }
    this.g = tileGrid(L, 'Cube_Grass_Single', cells, 0.5, 0);
    for (const tl of this.g.tiles) { tl.d = Math.hypot(tl.x, tl.z); tl.sec = Math.floor((Math.atan2(tl.z, tl.x) + PI) / (PI / 4)) % 8; }
    // the low bar (a normal sweeper) and a high bar on the same pillar, turning the other way
    L.sweeper(0, 0, 0, N + 0.4, 1.0); this.low = L.sweepers[L.sweepers.length - 1]; Object.assign(this.low.body.userData, { kb: 4.6, kbUp: 5.5, noRide: true });
    // the bars knock you (a hop and a tumble) but don't carry you along: they pass through, so nobody gets dragged off the edge
    this.low.body.collisionResponse = false;
    const arm = new THREE.Group(); arm.position.set(0, 2.05, 0); L.root.add(arm);
    const mat = new THREE.MeshStandardMaterial({ color: 0x7a5cff, roughness: 0.35, emissive: 0x2a1080, emissiveIntensity: 0.5 });
    const bar = new THREE.Mesh(new THREE.BoxGeometry((N + 0.4) * 2, 0.6, 0.6), mat); bar.castShadow = true; arm.add(bar);
    for (const s of [-1, 1]) { const cap = new THREE.Mesh(new THREE.SphereGeometry(0.55, 14, 10), new THREE.MeshStandardMaterial({ color: 0xffd23f, roughness: 0.4 })); cap.position.x = s * (N + 0.4); arm.add(cap); }
    const hb = L.kin(new CANNON.Box(new CANNON.Vec3(N + 0.4, 0.3, 0.3)), 0, 2.05, 0, 'sweeper', { w: -0.7, cx: 0, cz: 0, kb: 4.2, kbUp: 3, noRide: true });
    hb.collisionResponse = false; hb.angularVelocity.set(0, -0.7, 0); this.high = { arm, body: hb, w: -0.7 };
    // a ring of lights at the edge
    const ring = new THREE.Mesh(new THREE.TorusGeometry(N + 0.6, 0.12, 8, 80), new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: 0xff7ab8, emissiveIntensity: 0.8 })); ring.rotation.x = -PI / 2; ring.position.y = 0.05; L.root.add(ring); this.ring = ring;
    for (let k = 0; k < 14; k++) { const a = rand(0, PI * 2), d = rand(24, 40); L.model(pick(['Rock_1', 'Rock_2']), Math.cos(a) * d, -10, Math.sin(a) * d, rand(1.5, 3), rand(0, 6)); }
    L.scenery(60, -60, 38, { towers: [[-44, -18, 3], [46, 12, 3]] });
    // still until the round starts (the countdown would sweep everyone off)
    this.setSpeed(this.low, 0); this.setSpeed(this.high, 0);
    this.t = 0; this.nextT = 22; this.gone = new Set(); this.warnSec = -1;
    this.fly = [[0, 26, 24, 0, 0, 0], [16, 8, 8, 0, 1, 0], [0, 9, 14, 0, 1, 0]];
  },
  spawn(i, n) { const a = (i / n) * PI * 2 + 0.2; return { x: Math.cos(a) * 7.5, y: 0.3, z: Math.sin(a) * 7.5, facing: Math.atan2(-Math.cos(a), -Math.sin(a)) }; },
  setSpeed(sw, w) { sw.w = w; sw.body.angularVelocity.y = w; sw.body.userData.w = w; },
  update(dt) {
    this.t += dt; this.nextT -= dt;
    // the bars speed up every few seconds
    const k = Math.min(1, this.t / 90), ease = Math.min(1, this.t / 3);
    this.setSpeed(this.low, (1.0 + k * 1.35) * ease); this.setSpeed(this.high, -(0.7 + k * 0.9) * ease);
    const q = this.high.body.quaternion; this.high.arm.quaternion.set(q.x, q.y, q.z, q.w);
    // a slice of the island falls: it shakes red first
    const live = [...Array(8).keys()].filter((s) => !this.gone.has(s));
    if (this.nextT < 2.4 && this.next == null && live.length > 2) { this.next = pick(live); toast(t('A piece is falling!'), 1.6); sfx.crack(); }
    for (const tl of this.g.tiles) {
      if (tl.state === 0 && tl.sec === this.next && tl.d > 3.2 && this.nextT < 2.4) { this.g.tint(tl, new THREE.Color(0xff5050)); this.g.set(tl, tl.y + Math.sin(G.t * 50 + tl.d) * 0.05); }
      if (tl.state === 3) { tl.dropV -= 24 * dt; tl.dropY += tl.dropV * dt; this.g.set(tl, tl.dropY); if (tl.dropY < -40) tl.state = 4; }
    }
    if (this.nextT <= 0) {
      if (this.next != null) { for (const tl of this.g.tiles) if (tl.state === 0 && tl.sec === this.next && tl.d > 3.2) { tl.state = 3; tl.dropV = -(tl.d % 1) * 2; tl.dropY = tl.y; world.removeBody(tl.body); } this.gone.add(this.next); G.shake = 0.3; }
      this.next = null; this.nextT = Math.max(9, 16 - this.gone.size);
    }
    if (this.t > 150) G.endRound();
  },
  onFall(r) { G.eliminate(r); },
  hudInfo() { return { value: G.runners.filter((r) => !r.out).length, label: t('Left · jump the low bar!') }; },
  // how long until a bar's arm passes over this spot (it has two ends, so it comes by twice a turn)
  eta(sw, p) {
    const e = new CANNON.Vec3(); sw.body.quaternion.toEuler(e);
    const me = Math.atan2(-p.z, p.x), w = sw.w;
    let best = 1e9; for (const off of [0, PI]) { let da = angDiff(me, e.y + off); if (w < 0) da = -da; if (da < 0) da += PI * 2; best = Math.min(best, da / Math.abs(w)); }
    return best;
  },
  target(r, dt) {
    const p = r.pos, ai = r.ai;
    // don't jump just before the high bar comes over (the generic hop logic would): hold still and stay low
    // jump the low bar about a third of a second before it comes (a jump is in the air for ~0.8 s and
    // reaches 2.5 m, so it would hit the high bar if that one comes by while you are up)
    const hi = this.eta(this.high, p), lo = this.eta(this.low, p);
    ai.jT = Math.max(0, (ai.jT || 0) - dt);
    if (r.grounded && ai.jT <= 0 && lo < (ai.lead ??= rand(0.26, 0.4)) && lo > 0.12) {
      const safe = hi > lo + 0.55 || hi < lo - 0.2;
      if (safe || Math.random() < 0.35) { ai.jT = 0.5; if (Math.random() < 0.8 + ai.skill * 0.18) return { x: p.x, z: p.z, stop: true, jump: true }; ai.jT = 0.9; }
    }
    if (hi < 0.45 && lo > 0.35) return { x: p.x, z: p.z, stop: true };
    // stand on a slice that is not about to fall, in the middle of the ring
    if (ai.spot == null || this.gone.has(ai.spot) || ai.spot === this.next || (ai.spotT -= dt) <= 0) {
      const ok = [...Array(8).keys()].filter((s) => !this.gone.has(s) && s !== this.next); ai.spot = ok.length ? pick(ok) : 0; ai.spotT = rand(5, 10); ai.rad = rand(4, 8);
    }
    const a = (ai.spot + 0.5) * (PI / 4) - PI, d = Math.hypot(p.x, p.z), mine = Math.floor((Math.atan2(p.z, p.x) + PI) / (PI / 4)) % 8;
    // to get to another slice, go round through the middle (the slices in between may be gone)
    if (mine !== ai.spot && d > 3.4 && Math.abs(angDiff(Math.atan2(p.z, p.x), a)) > PI / 5) return { x: p.x / d * 2.4, z: p.z / d * 2.4, near: 0.6, noJump: true, speed: 0.7 };
    return { x: Math.cos(a) * ai.rad, z: Math.sin(a) * ai.rad, near: 1.2, noJump: true, speed: 0.6 };
  },
};

// ======================================================================= BARREL RIDE
// Three giant barrels in a row, rolling. Keep walking to stay on top! Walls with a gap and bumpers roll
// over the top towards you. Fall off and you're out.
const BR = 5.2, SEC = 9, NSEC = 3;
function stripeTex(c1, c2) {
  const cv = document.createElement('canvas'); cv.width = 256; cv.height = 64; const x = cv.getContext('2d');
  x.fillStyle = c1; x.fillRect(0, 0, 256, 64); x.fillStyle = c2; for (let i = 0; i < 8; i++) x.fillRect(i * 32, 0, 16, 64);
  x.fillStyle = 'rgba(255,255,255,0.5)'; x.fillRect(0, 0, 256, 4); x.fillRect(0, 60, 256, 4);
  const tx = new THREE.CanvasTexture(cv); tx.colorSpace = THREE.SRGBColorSpace; tx.wrapS = tx.wrapT = THREE.RepeatWrapping; tx.repeat.set(2, 1); return tx;
}
const barrels = {
  id: 'barrels', name: t('Barrel Ride'), short: t('Barrels'), kind: 'survival', icon: 'hex', camDist: 6, camPitch: 0.42,
  desc: t('Stay on top of the rolling barrels! Walls with a gap and bumpers roll over the top towards you. Fall off and you are out'), weapons: t('Push + Grab'),
  build() {
    const L = new Level({ killY: -7 }); G.level = L;
    const cols = [['#ff7ab8', '#ffd0e6'], ['#5bc8ff', '#d6f6ff'], ['#ffd23f', '#fff3c2']];
    this.secs = [];
    for (let s = 0; s < NSEC; s++) {
      const x0 = (s - (NSEC - 1) / 2) * SEC, dir = s % 2 ? -1 : 1;
      // what you see: a striped barrel that really turns; what you stand on: a still cylinder plus a conveyor on top
      const grp = new THREE.Group(); grp.position.set(x0, 0, 0); L.root.add(grp);
      const geo = new THREE.CylinderGeometry(BR, BR, SEC - 0.15, 48, 1, false); geo.rotateZ(PI / 2);
      const mesh = new THREE.Mesh(geo, [new THREE.MeshStandardMaterial({ map: stripeTex(...cols[s]), roughness: 0.6 }), new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.5 }), new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.5 })]);
      mesh.receiveShadow = true; mesh.castShadow = true; grp.add(mesh);
      const b = new CANNON.Body({ type: CANNON.Body.STATIC, material: matGround, collisionFilterGroup: G_STATIC, collisionFilterMask: G_RUNNER });
      b.addShape(new CANNON.Cylinder(BR, BR, SEC - 0.15, 28)); b.quaternion.setFromEuler(0, 0, PI / 2); b.position.set(x0, 0, 0); world.addBody(b); L.bodies.push(b);
      L.box(x0, BR - 0.15, 0, SEC / 2 - 0.08, 0.15, 0.85); // a flat strip along the very top, so you can stand still up there
      const zone = { type: 'conveyor', x: x0, y: BR, z: 0, hx: SEC / 2, hz: BR * 0.8, dir: { x: 0, z: dir }, speed: 0 }; // (it starts rolling with the round) L.zones.push(zone);
      // the things that roll over the top: walls with one gap, and round bumpers
      const obs = [];
      for (let k = 0; k < 3; k++) {
        const ph = (k / 3) * PI * 2 + s * 0.9;
        if (k === 1) { const o = this.bumpers(L, grp, x0); o.ph = ph; obs.push(o); } else { const o = this.wall(L, grp, x0); o.ph = ph; obs.push(o); }
      }
      this.secs.push({ x0, dir, mesh, zone, obs, ang: 0 });
    }
    // water far below, and the end caps of the row
    L.scenery(50, -50, 34, { towers: [[-40, -16, 3], [42, 14, 3]] });
    this.t = 0; this.w = 2.2 / BR;
    this.fly = [[0, 16, 26, 0, 3, 0], [20, 10, 10, 0, 4, 0], [0, 10, 14, 0, 4, 0]];
  },
  // a wall across a barrel with one gap; the gap moves to a new place every time it comes round
  wall(L, grp, x0) {
    const n = 6, w = SEC / n, pieces = [], mat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.5 }), cap = new THREE.MeshStandardMaterial({ color: 0xff5a6e, roughness: 0.4 });
    for (let i = 0; i < n; i++) {
      const m = new THREE.Group(); const box = new THREE.Mesh(new THREE.BoxGeometry(w - 0.1, 1.1, 0.5), mat); box.position.y = 0.55; box.castShadow = true; m.add(box);
      const top = new THREE.Mesh(new THREE.BoxGeometry(w - 0.05, 0.18, 0.6), cap); top.position.y = 1.15; m.add(top); grp.add(m);
      const body = L.kin(new CANNON.Box(new CANNON.Vec3(w / 2 - 0.05, 0.55, 0.25)), x0, 0, 0, 'mover');
      pieces.push({ m, body, lx: -SEC / 2 + w * (i + 0.5) });
    }
    const o = { kind: 'wall', pieces, gap: 0, h: 1.1 }; o.newGap = () => { o.gap = Math.floor(rand(0, n)); pieces.forEach((pc, i) => { pc.off = i === o.gap; pc.m.visible = !pc.off; pc.body.collisionResponse = !pc.off; }); }; o.newGap(); return o;
  },
  // round bumpers that knock you back
  bumpers(L, grp, x0) {
    const pieces = [], mat = new THREE.MeshStandardMaterial({ color: 0x8f7bff, roughness: 0.3, emissive: 0x3a1aa0, emissiveIntensity: 0.4 });
    for (const lx of [-2.8, 0.4, 3.2]) {
      const m = new THREE.Group(); const c = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.65, 0.9, 16), mat); c.position.y = 0.45; c.castShadow = true; m.add(c);
      const ring = new THREE.Mesh(new THREE.TorusGeometry(0.62, 0.1, 8, 20), new THREE.MeshStandardMaterial({ color: 0xffd23f })); ring.rotation.x = PI / 2; ring.position.y = 0.85; m.add(ring); grp.add(m);
      const body = L.kin(new CANNON.Cylinder(0.6, 0.6, 0.9, 12), x0 + lx, 0, 0, 'spike'); pieces.push({ m, body, lx, cyl: true });
    }
    return { kind: 'bump', pieces, h: 0.9, newGap() { for (const pc of pieces) pc.lx = clamp(pc.lx + rand(-1.4, 1.4), -SEC / 2 + 0.8, SEC / 2 - 0.8); } };
  },
  spawn(i, n) { const s = i % NSEC, k = Math.floor(i / NSEC); return { x: (s - (NSEC - 1) / 2) * SEC + (k % 3 - 1) * 2.4, y: BR + 0.3, z: 0, facing: s % 2 ? 0 : PI }; },
  update(dt) {
    this.t += dt;
    const sp = (2.2 + Math.min(1, this.t / 80) * 2.0) * Math.min(1, this.t / 2.5), w = sp / BR, q = new THREE.Quaternion(), e = new THREE.Euler();
    for (const s of this.secs) {
      s.zone.speed = sp;
      const da = w * dt * s.dir; s.ang += da; s.mesh.rotation.x = s.ang;
      for (const o of s.obs) {
        const prev = o.ph; o.ph += da;
        // each time a thing passes underneath (out of sight), it changes: a new gap, bumpers move
        if (Math.floor((prev + PI) / (PI * 2)) !== Math.floor((o.ph + PI) / (PI * 2))) o.newGap();
        const y = Math.cos(o.ph) * BR, z = Math.sin(o.ph) * BR; e.set(o.ph, 0, 0); q.setFromEuler(e);
        for (const pc of o.pieces) {
          pc.m.position.set(pc.lx, y, z); pc.m.quaternion.copy(q);
          const up = V(0, Math.cos(o.ph), Math.sin(o.ph)), c = o.h / 2;
          pc.body.position.set(s.x0 + pc.lx, y + up.y * c, z + up.z * c);
          pc.body.quaternion.set(q.x, q.y, q.z, q.w);
          // how fast this part moves, so a push from it feels right
          pc.body.velocity.set(0, -Math.sin(o.ph) * BR * w * s.dir, Math.cos(o.ph) * BR * w * s.dir);
        }
      }
    }
    if (this.t > 120) G.endRound();
  },
  onFall(r) { G.eliminate(r); },
  hudInfo() { return { value: G.runners.filter((r) => !r.out).length, label: t('Left · stay on top!') }; },
  target(r, dt) {
    const p = r.pos, ai = r.ai;
    const s = this.secs.reduce((b, c) => (Math.abs(c.x0 - p.x) < Math.abs(b.x0 - p.x) ? c : b), this.secs[0]);
    ai.lx ??= rand(-2.5, 2.5);
    let tx = s.x0 + ai.lx, tz = -s.dir * 0.6, jump = false;
    // a wall or bumper coming over the top: go to the gap, or jump the bumpers
    for (const o of s.obs) {
      const ahead = angDiff(0, o.ph) * s.dir; // >0: still coming towards the top
      if (ahead < -0.15 || ahead > 0.9) continue;
      if (o.kind === 'wall') { const gx = s.x0 + o.pieces[o.gap].lx; if (Math.random() < ai.skill + 0.2) tx = gx; }
      else { const near = o.pieces.some((pc) => Math.abs(s.x0 + pc.lx - p.x) < 1.1); if (near && ahead < 0.32 && r.grounded && Math.random() < ai.skill) jump = true; }
    }
    if (Math.abs(tx - p.x) < 0.5 && Math.random() < dt * 0.3) ai.lx = rand(-2.8, 2.8);
    return { x: clamp(tx, s.x0 - SEC / 2 + 0.9, s.x0 + SEC / 2 - 0.9), z: tz, near: 0.25, noJump: true, jump };
  },
};

Object.assign(MODES, { tails, spinbar, barrels });
MODE_LIST.push(tails, spinbar, barrels);
