// Pipe Peaks: a race built only from KayKit Platformer Pack pieces (free tier, CC0):
// blue platforms and ramps, pillars standing in the sea, a wooden scaffold bridge, springs, hoops,
// and big pipes you ride through (run into the mouth, whoosh along the pipe, pop out the other end).
// It registers itself into MODES / MODE_LIST when this module loads (like party.js .. party3.js).
import { THREE, CANNON, M, G, V, PI, rand, pick, clamp, place, sfx, fx, puffs, toast, sea, world, matGround, matBall, G_STATIC, G_RUNNER, G_HAZARD, G_BALL, G_PROJ } from './core.js';
import { t } from './i18n.js';
import { Level } from './level.js';
import { MODES, MODE_LIST } from './modes.js';
import { loadKK } from './story.js';

const U = 1.6; // metres per KayKit unit
const kkReady = () => !!M['kk/platform_4x4x1_blue'];
const Y = new THREE.Vector3(0, 1, 0);
const MASK = G_RUNNER | G_BALL | G_PROJ;

// ---------------------------------------------------------------- building helpers
function bbox(o) { o.updateMatrixWorld(true); return new THREE.Box3().setFromObject(o); }
function piece(L, name, x, y, z, ry = 0, s = U) {
  const o = place('kk/' + name, x, y, z, s, ry, L.root); o.userData.static = true; return o;
}
// a piece with a box collider that matches what you see
function solid(L, name, x, y, z, ry = 0, s = U) {
  const o = piece(L, name, x, y, z, ry, s), bb = bbox(o), c = bb.getCenter(V()), sz = bb.getSize(V());
  L.box(c.x, c.y, c.z, Math.max(0.1, sz.x / 2), sz.y / 2, Math.max(0.1, sz.z / 2));
  return o;
}
// a floor of square tiles (size 4 or 6 units) whose top is at height `top`; one collider for the lot
function slab(L, x0, x1, z0, z1, top, opts = {}) {
  const n = opts.n || 4, T = n * U, cols = opts.colors || ['blue'], tall = opts.tall || 1, lists = {};
  const nx = Math.round(Math.abs(x1 - x0) / T), nz = Math.round(Math.abs(z1 - z0) / T), xa = Math.min(x0, x1), za = Math.max(z0, z1);
  for (let i = 0; i < nx; i++) for (let j = 0; j < nz; j++) {
    const c = typeof opts.pick === 'function' ? opts.pick(i, j) : cols[(i + j) % cols.length];
    (lists[c] ||= []).push({ x: xa + (i + 0.5) * T, y: top - tall * U, z: za - (j + 0.5) * T, s: U });
  }
  for (const c in lists) L.inst(`kk/platform_${n}x${n}x${tall}_${c}`, lists[c]);
  return L.box(xa + nx * T / 2, top - tall * U / 2, za - nz * T / 2, nx * T / 2, tall * U / 2, nz * T / 2);
}
// a ramp: a slope piece (w x d x h units) that rises towards -z (before turning it by ry), front edge at the given height
// the slope pieces have a 1-unit-high lip at the front, so we sink them a little so the ramp starts flush with the floor
function ramp(L, w, d, h, color, x, frontY, z, ry = 0) {
  const lip = h - d / 2, oy = frontY - lip * U;
  piece(L, `platform_slope_${w}x${d}x${h}_${color}`, x, oy, z, ry);
  const a = Math.atan(0.5), q = new THREE.Quaternion().setFromEuler(new THREE.Euler(a, ry, 0, 'YXZ'));
  const rot = (lx, ly, lz) => V(lx, ly, lz).applyAxisAngle(Y, ry);
  // the sloped top: a thick box tilted to match the surface
  const hy = 1.4, n = V(0, Math.cos(a), Math.sin(a)), mid = V(0, oy + (lip + h) / 2 * U, 0);
  const cLocal = mid.clone().addScaledVector(n, -hy), c = rot(cLocal.x, cLocal.y, cLocal.z);
  const b = new CANNON.Body({ type: CANNON.Body.STATIC, mass: 0, material: matGround, collisionFilterGroup: G_STATIC, collisionFilterMask: MASK });
  b.addShape(new CANNON.Box(new CANNON.Vec3(w * U / 2, hy, (d * U / 2) / Math.cos(a))));
  b.position.set(x + c.x, c.y, z + c.z); b.quaternion.set(q.x, q.y, q.z, q.w); world.addBody(b); L.bodies.push(b);
  // the solid base under the front lip, and a core under the back half (all of it is below the slope)
  const sw = Math.abs(Math.sin(ry)) > 0.5, hb = (hx, hy2, hz) => (sw ? [hz, hy2, hx] : [hx, hy2, hz]);
  L.box(x, oy + lip * U / 2, z, ...hb(w * U / 2, lip * U / 2, d * U / 2));
  const k = rot(0, 0, -d * U / 4), yLo = oy + lip * U, yHi = oy + (lip + h) / 2 * U;
  L.box(x + k.x, (yLo + yHi) / 2, z + k.z, ...hb(w * U / 2, (yHi - yLo) / 2, d * U / 4));
}
// padded railings along a line (x0,z0)-(x1,z1); they are solid walls about 1.9 m high
function railing(L, x0, z0, x1, z1, y, color = 'blue') {
  const len = Math.hypot(x1 - x0, z1 - z0), n = Math.max(1, Math.round(len / (2 * U))), ry = Math.atan2(-(z1 - z0), x1 - x0);
  // the model sits on the back edge of its 2x2 tile; move it back onto the line
  const off = V(0, 0, 0.8 * U).applyAxisAngle(Y, ry), list = [];
  for (let i = 0; i < n; i++) { const k = (i + 0.5) / n; list.push({ x: x0 + (x1 - x0) * k + off.x, y, z: z0 + (z1 - z0) * k + off.z, ry, s: U, sx: U * len / n / (2 * U) }); }
  L.inst('kk/railing_straight_padded_' + color, list);
  L.box((x0 + x1) / 2, y + 0.95, (z0 + z1) / 2, Math.abs(x1 - x0) / 2 + 0.25, 0.95, Math.abs(z1 - z0) / 2 + 0.25);
}
function star(L, x, y, z, color = 'yellow') {
  const o = piece(L, 'star_' + color, x, y, z, 0, U * 0.75); L.coins.push({ obj: o, taken: false, base: y, x, z }); return o;
}
function diamond(L, x, y, z) {
  const o = piece(L, 'diamond_' + pick(['blue', 'red', 'green', 'yellow']), x, y, z, 0, U * 0.7); L.coins.push({ obj: o, taken: false, base: y, x, z }); return o;
}
// an arch over the track: only its two posts are solid
function arch(L, name, x, y, z, s, ry = 0) {
  const o = piece(L, name, x, y, z, ry, s), bb = bbox(o), sz = bb.getSize(V()), c = bb.getCenter(V()), alongX = sz.x >= sz.z, w = (alongX ? sz.x : sz.z) / 2 - 0.45;
  for (const k of [-1, 1]) L.box(c.x + (alongX ? k * w : 0), c.y, c.z + (alongX ? 0 : k * w), alongX ? 0.45 : sz.x / 2, sz.y / 2, alongX ? sz.z / 2 : 0.45);
  return o;
}
// a spring pad sunk into the floor: walk onto it and it throws you up (and forward)
function springPad(L, x, z, y, vy = 21, color = 'red') {
  const o = piece(L, 'spring_pad_' + color, x, y - 1.0, z);
  const lo = { x, z, y, r: 1.25, vy, t: 0, onUse() { lo.t = 0.35; } };
  L.launchers.push(lo);
  L.updaters.push((dt) => { lo.t = Math.max(0, lo.t - dt); o.scale.y = U * (1 + Math.sin(lo.t * 18) * lo.t * 1.4); });
  return lo;
}
// a hoop: jump through the ring for a burst of speed
function hoop(L, mode, x, y, z, color = 'yellow') {
  const o = piece(L, 'hoop_' + color, x, y, z); const bb = bbox(o), h = bb.max.y - y;
  L.box(x, y + h * 0.15, z, 0.3, h * 0.15, 0.3); // the little stand
  mode.hoops.push({ o, x, y: y + h * 0.64, z, r: h * 0.29 });
}

// ---------------------------------------------------------------- pipes you ride through
// Pipes are chained from pieces (straight, 90 bend, 180 bend, end ring). `cmds` walks from the
// entry mouth: ['S', n] straight n units, ['B', dir] a 90 bend to dir, ['U', dir] a 180 bend whose top goes towards dir.
const DIRS = { up: V(0, 1, 0), down: V(0, -1, 0), '+x': V(1, 0, 0), '-x': V(-1, 0, 0), '+z': V(0, 0, 1), '-z': V(0, 0, -1) };
function orient(o, yAxis, zAxis) {
  const x = new THREE.Vector3().crossVectors(yAxis, zAxis), m = new THREE.Matrix4().makeBasis(x, yAxis, zAxis);
  o.quaternion.setFromRotationMatrix(m);
}
const anyPerp = (d) => (Math.abs(d.y) > 0.5 ? V(0, 0, 1) : V(0, 1, 0));
function tube(L, mode, color, mouth, outDir, cmds, opts = {}) {
  const pts = [], parts = [], col = (o) => { const bb = bbox(o), c = bb.getCenter(V()), sz = bb.getSize(V()); L.box(c.x, c.y, c.z, sz.x / 2 * 0.96, sz.y / 2 * 0.96, sz.z / 2 * 0.96); };
  const put = (name, at, yAx, zAx) => { const o = piece(L, name, at.x, at.y, at.z); orient(o, yAx, zAx); o.userData.base = U; parts.push(o); col(o); return o; };
  const O0 = DIRS[outDir].clone(); let D = O0.clone().negate(), P = mouth.clone().addScaledVector(D, U);
  // the entry ring points out of the mouth
  put('pipe_end_' + color, P, O0, anyPerp(O0));
  pts.push({ p: mouth.clone().addScaledVector(O0, 0.6), part: parts[0] }, { p: P.clone(), part: parts[0] });
  for (const [k, arg] of cmds) {
    if (k === 'S') {
      for (let i = 0; i < arg; i += 2) {
        const o = put('pipe_straight_' + (opts.variant || 'A') + '_' + color, P, D, anyPerp(D));
        P = P.clone().addScaledVector(D, 2 * U); pts.push({ p: P.clone(), part: o });
      }
    } else {
      const N = DIRS[arg], o = put((k === 'B' ? 'pipe_90_' : 'pipe_180_') + (opts.variant || 'A') + '_' + color, P, D, N);
      const C = P.clone().addScaledVector(N, 2 * U), steps = k === 'B' ? 8 : 16, sweep = k === 'B' ? PI / 2 : PI;
      for (let i = 1; i <= steps; i++) { const f = (i / steps) * sweep; pts.push({ p: C.clone().addScaledVector(N, -2 * U * Math.cos(f)).addScaledVector(D, 2 * U * Math.sin(f)), part: o }); }
      P = pts[pts.length - 1].p.clone(); D = k === 'B' ? N.clone() : D.clone().negate();
    }
  }
  // the exit ring
  const e = put('pipe_end_' + color, P, D, anyPerp(D)), M1 = P.clone().addScaledVector(D, U);
  pts.push({ p: M1, part: e });
  let len = 0; for (let i = 1; i < pts.length; i++) { len += pts[i].p.distanceTo(pts[i - 1].p); pts[i].s = len; } pts[0].s = 0;
  const net = { mouth, out: O0, pts, len, exit: M1, exitDir: D.clone(), parts, push: opts.push || V(0, 0, -5), speed: opts.speed || 22, cd: 0 };
  mode.tubes.push(net);
  return net;
}
function startRide(mode, r, net) {
  r.ride = { net, s: 0 }; r.body.collisionResponse = false; r.root.visible = false; r.input.jump = r.input.dive = false;
  fx.burst(net.mouth.clone(), 0xffffff, 12, 5); if (r.isPlayer || r.isPlayer2) { sfx.boing(); }
  r.rideFn = (dt) => rideStep(mode, r, dt);
}
function rideStep(mode, r, dt) {
  const st = r.ride, net = st.net; st.s += net.speed * dt;
  if (st.s >= net.len) { endRide(r, net); return false; }
  let i = 1; while (i < net.pts.length - 1 && net.pts[i].s < st.s) i++;
  const a = net.pts[i - 1], b = net.pts[i], f = clamp((st.s - a.s) / Math.max(1e-6, b.s - a.s), 0, 1);
  const p = a.p.clone().lerp(b.p, f), dir = b.p.clone().sub(a.p).normalize();
  r.body.position.set(p.x, p.y - 0.9, p.z); r.body.velocity.set(dir.x * net.speed, dir.y * net.speed, dir.z * net.speed);
  if (Math.abs(dir.x) + Math.abs(dir.z) > 0.3) r.facing = Math.atan2(dir.x, dir.z);
  b.part.userData.bulge = 1; // the pipe the Bolt is in swells a little as it passes
  if (Math.random() < dt * 20) puffs.emit({ pos: V(p.x + rand(-0.5, 0.5), p.y + rand(-0.5, 0.5), p.z + rand(-0.5, 0.5)), vel: V(0, 0.5, 0), life: 0.35, size: 0.16, color: 0xffffff });
  return true;
}
function endRide(r, net) {
  r.ride = null; r.rideFn = null; r.body.collisionResponse = true; r.root.visible = true;
  const d = net.exitDir, M1 = net.exit;
  if (d.y > 0.5) { r.body.position.set(M1.x, M1.y + 0.4, M1.z); r.body.velocity.set(net.push.x, 15, net.push.z); }
  else { r.body.position.set(M1.x + d.x * 1.4, M1.y - U + 0.15, M1.z + d.z * 1.4); r.body.velocity.set(d.x * 13, 5.5, d.z * 13); r.facing = Math.atan2(d.x, d.z); }
  r.grounded = false; r.coyote = 0; r.state = 'run'; r.stateT = 0; r.squash = 1.5; r.launchT = 0.45; r.play('Jump', 0.05);
  fx.burst(M1.clone(), 0xffe27a, 18, 7); if (r.isPlayer || r.isPlayer2) sfx.boing();
  if (r.ai) r.ai.plan = null;
}

// ---------------------------------------------------------------- the race
const P_SEA = -5;
const pipes = {
  id: 'pipes', name: t('Pipe Peaks'), short: t('Race'), kind: 'race', icon: 'flag',
  desc: t('Ramps, pillars over the sea, a high wooden bridge and big pipes you ride through'), weapons: t('Freeze + Push'),
  ready: kkReady, preload: () => loadKK(),
  build() {
    const L = new Level({ killY: P_SEA + 1.6, pickupPool: [{ id: 'freeze', w: 1 }, { id: 'push', w: 1 }] }); G.level = L;
    this.tubes = []; this.hoops = []; this.stones = []; this.ballT = 3; this.t = 0;
    // the sea comes right up under the course; it goes back down when the level is thrown away
    const seaY = sea.position.y; sea.position.y = P_SEA; L.onDispose = () => { sea.position.y = seaY; };
    const T4 = 4 * U, T6 = 6 * U, W = 9.6;

    // ===== 1. the start plaza
    slab(L, -W, W, 16, -16, 0, { tall: 4, colors: ['blue', 'yellow'] });
    // what the hill stands on (down into the sea)
    slab(L, -W, W, -16, -51.2, -U, { tall: 4, colors: ['blue'] });
    for (const x of [-6.4, 0, 6.4]) piece(L, 'platform_arrow_4x4x1_blue', x, -U, -19.2, PI);
    L.box(0, -U / 2, -19.2, W, U / 2, T4 / 2);
    for (const x of [-6.4, 0, 6.4]) L.zones.push({ type: 'speed', x, y: 0, z: -19.2, hx: T4 / 2, hz: T4 / 2, dir: { x: 0, z: -1 } });
    railing(L, -W, 16, W, 16, 0); railing(L, -W, 16, -W, -16, 0); railing(L, W, -16, W, 16, 0);
    arch(L, 'arch_wide_red', 0, 0, -5, U * 2);
    for (const x of [-W + 0.6, W - 0.6]) { solid(L, 'flag_C_yellow', x, 0, 14.6, x < 0 ? 0 : PI); }
    for (let z = 2; z > -14; z -= 3.2) star(L, Math.sin(z * 0.4) * 4, 1.1, z);
    L.checkpoint(0, 0, 8);

    // ===== 2. Step Hill: stairs (left), a ramp with rolling balls (middle), a spring (right) up to the plateau
    slab(L, 3.2, W, -22.4, -32, 0, { colors: ['blue'] }); slab(L, -W, -3.2, -22.4, -32, 0, { colors: ['blue'] });
    ramp(L, 4, 6, 4, 'blue', 0, 0, -27.2);
    piece(L, 'platform_4x2x1_yellow', -6.4, 0, -24); L.box(-6.4, U / 2, -24, T4 / 2, U / 2, U);
    piece(L, 'platform_4x2x2_red', -6.4, 0, -27.2); L.box(-6.4, U, -27.2, T4 / 2, U, U);
    piece(L, 'platform_4x2x4_yellow', -6.4, -U, -30.4); L.box(-6.4, U, -30.4, T4 / 2, 2 * U, U);
    springPad(L, 6.4, -26, 0, 20.5);
    // the plateau: tall blocks, grey sides and coloured tops
    slab(L, -W, W, -32, -51.2, 3 * U, { tall: 4, pick: (i, j) => (i === 1 ? 'yellow' : j === 1 ? 'green' : 'blue') });
    arch(L, 'arch_tall_red', 0, 3 * U, -41.6, U);
    for (const x of [-W + 0.5, W - 0.5]) solid(L, 'flag_A_green', x, 3 * U, -50.6, x < 0 ? 0 : PI);
    for (const x of [-6.4, 6.4]) star(L, x, 3 * U + 1.1, -40);
    L.checkpoint(0, 3 * U, -36);
    this.ballSpot = V(0, 3 * U + 1.4, -33.6);

    // ===== 3. pillar hop over the sea (the second row slides from side to side)
    const top = 3 * U, rows = [[-57.6, [-8, 0, 8]], [-67.2, [-4.8, 4.8]], [-76.8, [-8, 0, 8]], [-86.4, [-4.8, 4.8]]], cols = ['yellow', 'green', 'red', 'blue'];
    rows.forEach(([z, xs], ri) => xs.forEach((x, k) => {
      const c = cols[(ri + k) % 4], moving = ri === 1;
      if (!moving) { piece(L, `platform_4x4x1_${c}`, x, top - U, z); L.box(x, top - U / 2, z, T4 / 2, U / 2, T4 / 2); piece(L, 'pillar_2x2x8', x, top - U - 8 * U, z); }
      else this.slider(L, `platform_4x4x1_${c}`, x, top, z, k ? -1 : 1);
      this.stones.push({ x, z, y: top, moving: moving ? this.lastSlider : null });
      if ((ri + k) % 2 === 0) star(L, x, top + 1.2, z);
    }));
    L.checkpoint(0, top, -57.6, 3);

    // ===== 4. three islands in the sea; two crossings between them
    const isl = (z0, z1) => slab(L, -W, W, z0, z1, 0, { n: 6, tall: 4, colors: ['green'] });
    isl(-92.8, -112); isl(-124.8, -144); isl(-156.8, -176);
    L.checkpoint(0, 0, -97); L.checkpoint(0, 0, -129); L.checkpoint(0, 0, -161);
    // crossing 1, left: a red pipe that goes up, over in a U, down and along the sea
    tube(L, this, 'red', V(-6.4, U, -104), '+z', [['B', 'up'], ['S', 2], ['U', '-z'], ['S', 2], ['B', '-z'], ['S', 4]]);
    for (const z of [-116.8, -121.6]) solid(L, 'pillar_2x2x8', -6.4, -8 * U, z);
    // crossing 1, middle: stepping stones on thin pillars
    for (const z of [-115.6, -121.2]) { piece(L, 'platform_2x2x1_yellow', 0, -U, z); L.box(0, -U / 2, z, U, U / 2, U); piece(L, 'pillar_1x1x8', 0, -U - 8 * U, z); }
    // right: a spring up to the high wooden bridge, which runs all the way to the first floor of the tower
    springPad(L, 4.8, -95.6, 0, 22);
    this.bridge(L, 4.8, -99.2, -176, 4 * U);
    // crossing 2, left: ferry platforms that slide over the gap
    this.ferries = [];
    for (const [x, ph] of [[-7.2, 0], [-2.2, PI]]) this.ferry(L, `platform_4x4x1_${ph ? 'yellow' : 'red'}`, x, 0, -150.4, ph);
    // crossing 2, middle: a yellow pipe; right: under the bridge there is only sea
    tube(L, this, 'yellow', V(1.6, U, -136), '+z', [['S', 2], ['B', 'up'], ['S', 2], ['U', '-z'], ['S', 2], ['B', '-z'], ['S', 2]]);
    for (const z of [-152, -155.2]) solid(L, 'pillar_2x2x8', 1.6, -8 * U, z);
    // hoops on island 2
    hoop(L, this, -4.6, 0, -130, 'red'); hoop(L, this, -4.6, 0, -139, 'blue');
    for (const z of [-128, -134, -141]) star(L, -1.4, 1.1, z, 'yellow');

    // ===== 5. the tower: floor 1 at 6.4 m, the top at 12.8 m with the finish
    const F1 = 4 * U, F2 = 8 * U;
    slab(L, -W, W, -176, -185.6, F1 - 4 * U, { n: 6, tall: 4, colors: ['blue'] });
    slab(L, -W, W, -176, -185.6, F1, { n: 6, tall: 4, colors: ['red', 'blue'] });
    for (const yy of [F1 - 4 * U, F1, F2]) slab(L, -W, W, -185.6, -214.4, yy, { n: 6, tall: 4, pick: (i, j) => (yy === F2 ? ((i + j) % 2 ? 'yellow' : 'blue') : (i + j) % 2 ? 'blue' : 'red') });
    // left: a ramp up to floor 1, then a spring to the top
    ramp(L, 6, 2, 2, 'blue', -4.8, 0, -164.8); ramp(L, 6, 6, 4, 'blue', -4.8, U, -171.2);
    springPad(L, -4.8, -180.8, F1, 22.5, 'yellow');
    // right: stairs from floor 1 to the top
    for (let k = 0; k < 3; k++) { const z = -177.6 - k * 2 * U, h = F1 + (k + 1) * U; piece(L, `platform_4x2x4_${k % 2 ? 'yellow' : 'red'}`, 3.2, h - 4 * U, z); L.box(3.2, h - U, z, T4 / 2, U, U); }
    // far right: the yellow elevator pipe from the island straight to the top
    tube(L, this, 'yellow', V(8, U, -163.2), '+z', [['S', 4], ['B', 'up'], ['S', 4], ['B', '-z'], ['S', 4]], { variant: 'B' });
    // the finish on top
    railing(L, -W, -214.4, W, -214.4, F2); railing(L, -W, -185.6, -W, -214.4, F2); railing(L, W, -214.4, W, -185.6, F2);
    arch(L, 'signage_finish_wide', 0, F2, -204.8, U);
    for (const x of [-W + 0.6, W - 0.6]) for (const z of [-187, -213]) solid(L, 'flag_C_' + (z < -200 ? 'red' : 'yellow'), x, F2, z, x < 0 ? 0 : PI);
    L.checkpoint(-4.8, F1, -181, 6); L.checkpoint(0, F2, -190);
    this.finishZ = -204.8; this.finishY = F2 - 1.5; L.finishZ = this.finishZ;
    // the twin tower next door, all for show: stacked blocks with pipes running up and down its sides
    this.twin(L, -30, -196);
    this.scenery(L);

    this.len = 16 + 204.8;
    this.routes();
    this.fly = [[0, 34, -232, 0, 8, -196], [26, 22, -150, 0, 0, -130], [-22, 18, -84, 0, 3, -70], [16, 14, -40, 0, 3, -30], [0, 7, 22, 0, 1, 6]];
  },
  // a platform that slides from side to side, the pillar under it slides too
  slider(L, name, x, top, z, dir) {
    const o = piece(L, name, x, top - U, z), pil = piece(L, 'pillar_2x2x8', x, top - U - 8 * U, z);
    const body = L.kin(new CANNON.Box(new CANNON.Vec3(2 * U, U / 2, 2 * U)), x, top - U / 2, z, 'mover');
    const m = { o, pil, body, x, ph: dir > 0 ? 0 : PI }; this.lastSlider = m;
    L.updaters.push((dt, tt) => { const off = Math.sin(tt * 1.1 + m.ph) * 3.2, v = Math.cos(tt * 1.1 + m.ph) * 3.2 * 1.1; body.position.x = x + off; body.velocity.set(v, 0, 0); o.position.x = pil.position.x = x + off; m.cx = x + off; });
  },
  // a platform that ferries runners across a gap along z
  ferry(L, name, x, top, z, ph) {
    const o = piece(L, name, x, top - U, z);
    const body = L.kin(new CANNON.Box(new CANNON.Vec3(2 * U * 0.78, U / 2, 2 * U)), x, top - U / 2, z, 'mover');
    o.scale.x = U * 0.78;
    this.ferries.push({ x, z, body });
    L.updaters.push((dt, tt) => { const off = Math.sin(tt * 0.9 + ph) * 3.6, v = Math.cos(tt * 0.9 + ph) * 3.6 * 0.9; body.position.z = z + off; body.velocity.set(0, 0, v); o.position.z = z + off; });
  },
  // the high wooden bridge: planks on scaffolds (over the islands) and pillars (over the sea)
  bridge(L, x, z0, z1, deckTop) {
    const plank = 6 * U, n = Math.round((z0 - z1) / plank), list = [];
    for (let i = 0; i < n; i++) list.push({ x, y: deckTop - 0.5 * U, z: z0 - (i + 0.5) * plank, ry: PI / 2, s: U });
    L.inst('kk/floor_wood_2x6', list);
    L.box(x, deckTop - 0.25 * U, (z0 + z1) / 2, U, 0.25 * U, (z0 - z1) / 2);
    for (let i = 0; i <= n; i++) {
      const z = z0 - i * plank - (i === n ? -1.2 : 0), overIsland = (z < -92.8 && z > -112) || (z < -124.8 && z > -144) || (z < -156.8 && z > -176);
      if (overIsland) { for (let k = 0; k < 2; k++) solid(L, 'structure_C', x, -0.5 * U + k * 2 * U, z); }
      else solid(L, 'pillar_1x1x8', x, deckTop - 0.5 * U - 8 * U, z);
      if (i < n) diamond(L, x, deckTop + 1.1, z - plank / 2);
    }
    for (let i = 1; i < n; i += 2) piece(L, 'bracing_large_red', x + U * 1.05, deckTop - 1.4 * U, z0 - i * plank, PI / 2);
  },
  twin(L, x, z) {
    const cs = ['red', 'blue', 'yellow', 'green'];
    for (let k = 0; k < 4; k++) solid(L, `platform_6x6x4_${cs[k]}`, x, P_SEA - 2 + k * 4 * U, z);
    const topY = P_SEA - 2 + 16 * U;
    solid(L, 'flag_C_red', x - 3, topY, z + 3); solid(L, 'flag_C_blue', x + 3, topY, z - 3);
    // pipes for show running up and down the sides
    const deco = (color, mouth, out, cmds) => { const net = tube(L, this, color, mouth, out, cmds); this.tubes.pop(); return net; };
    deco('red', V(x + 6.4, topY + U, z - 2), 'up', [['S', 6], ['B', '+x'], ['S', 2], ['B', 'down'], ['S', 12]]);
    deco('yellow', V(x - 2, topY + U, z + 6.4), 'up', [['S', 4], ['B', '+z'], ['S', 2], ['B', 'down'], ['S', 8]]);
  },
  scenery(L) {
    // little islands and towers out in the sea, and clouds
    const out = [[-40, -20], [42, -60], [-46, -120], [44, -170], [-36, -240], [30, 20], [-34, 30], [48, -110]];
    for (const [x, z] of out) {
      const h = Math.floor(rand(1, 4)), c = pick(['green', 'blue', 'yellow', 'red']);
      for (let k = 0; k < h; k++) piece(L, `platform_6x6x4_${k === h - 1 ? c : 'blue'}`, x, P_SEA - 3 + k * 4 * U, z, rand(0, 6));
      if (Math.random() < 0.6) piece(L, 'flag_C_' + pick(['red', 'yellow', 'green']), x, P_SEA - 3 + h * 4 * U, z, rand(0, 6));
    }
    const clouds = []; for (let i = 0; i < 20; i++) clouds.push({ x: pick([-1, 1]) * rand(45, 130), y: rand(30, 55), z: rand(-300, 60), s: rand(3, 6), ry: rand(0, 6) });
    ['Cloud_1', 'Cloud_2', 'Cloud_3'].forEach((n, k) => { if (M[n]) L.inst(n, clouds.filter((_, i) => i % 3 === k), false); });
  },

  // ---- where the bots go: each part of the course has a few ways through
  routes() {
    const F1 = 4 * U, F2 = 8 * U, st = this.stones, H = 3 * U;
    const near = (z, x) => { const row = st.filter((s) => s.z === z); return row.reduce((a, c) => (Math.abs((c.moving?.cx ?? c.x) - x) < Math.abs((a.moving?.cx ?? a.x) - x) ? c : a)); };
    this.near = near;
    // each part of the course: where it starts and ends (z), and a few ways through it; `y` is the height you start at,
    // `until` is the last z where that way is still ahead of you
    this.secs = [
      { z0: 99, z1: -22.4, alts: [-6.4, 0, 6.4].map((x) => ({ y: 0, pts: [[x, 0, -23]] })) },
      { z0: -22.4, z1: -32, alts: [
        { y: 0, until: -24, pts: [[-6.4, 1.6, -24.5], [-6.4, 3.2, -27.6], [-6.4, H, -30.6], [-6.4, H, -34]] },
        { y: 0, until: -30, pts: [[0, 0, -23], [0, 2.4, -27.2], [0, H, -34]] },
        { y: 0, until: -26.5, pts: [[6.4, 0, -24], [6.4, 0, -26, { spring: true }], [6.4, H, -36]] }] },
      { z0: -32, z1: -50, alts: [{ y: H, pts: [[0, H, -50.5]] }] },
      { z0: -50, z1: -91, alts: [{ y: H, hop: [-57.6, -67.2, -76.8, -86.4] }] },
      { z0: -91, z1: -112, alts: [
        { y: 0, until: -103, pts: [[-6.4, 0, -100], [-6.4, 0, -103.4, { pipe: true }]] },
        { y: 0, until: -112, pts: [[0, 0, -111.5], [0, 0, -115.6], [0, 0, -121.2], [0, 0, -126]] },
        { y: 0, until: -95, pts: [[4.8, 0, -94.4], [4.8, 0, -95.6, { spring: true }], [4.8, F1, -104]] }] },
      { z0: -97, z1: -176.5, alts: [{ y: F1, pts: [[4.8, F1, -120], [4.8, F1, -150], [4.8, F1, -175], [3.2, F1, -177.4]] }] },
      { z0: -124.8, z1: -144.3, alts: [
        { y: 0, ferry: 0 }, { y: 0, ferry: 1 },
        { y: 0, until: -135, pts: [[1.6, 0, -133], [1.6, 0, -135.4, { pipe: true }]] }] },
      { z0: -144.3, z1: -156.8, alts: [{ y: 0, ferry: -1 }] },
      { z0: -156.8, z1: -176, alts: [
        { y: 0, until: -170, pts: [[-4.8, 0, -162], [-4.8, 3.2, -169], [-4.8, F1, -177.5], [-4.8, F1, -180.8, { spring: true }], [-4.8, F2, -188]] },
        { y: 0, until: -162.6, pts: [[8, 0, -160], [8, 0, -162.8, { pipe: true }]] }] },
      { z0: -176, z1: -185.6, alts: [
        { y: F1, pts: [[3.2, F1, -176.8], [3.2, F1 + U, -178.6], [3.2, F1 + 2 * U, -181.6], [3.2, F1 + 3 * U, -184.6], [3.2, F2, -187.5]] },
        { y: F1, pts: [[-4.8, F1, -180.8, { spring: true }], [-4.8, F2, -188]] }] },
      { z0: -185.6, z1: -260, alts: [{ y: F2, pts: [[0, F2, -209]] }] },
    ];
  },
  plan(r) {
    const p = r.pos, ai = r.ai;
    let best = null;
    for (const sec of this.secs) {
      if (!(p.z <= sec.z0 + 0.5 && p.z > sec.z1)) continue;
      const fit = sec.alts.filter((a) => Math.abs(a.y - p.y) < 2.2), ahead = fit.filter((a) => a.until == null || p.z > a.until);
      if (fit.length) { best = { sec, alt: pick(ahead.length ? ahead : fit) }; break; }
    }
    if (!best) { ai.plan = { pts: [[p.x, p.y, p.z - 8]], k: 0, t: 1 }; return; }
    const alt = best.alt;
    if (alt.ferry != null) { ai.plan = { ferry: alt.ferry >= 0 ? alt.ferry : this.closestFerry(p.x), k: 0, pts: [] }; return; }
    const pts = alt.hop ? alt.hop.filter((z) => z < p.z - 1).map((z) => ({ hop: z })).concat([[clamp(p.x, -6, 6), 0, -95]]) : alt.pts.map((q) => q.slice());
    ai.plan = { pts, k: 0, t: 0 };
  },
  closestFerry(x) { return this.ferries.reduce((bi, f, i) => (Math.abs(f.x - x) < Math.abs(this.ferries[bi].x - x) ? i : bi), 0); },
  // ride a ferry: wait at the edge, step on when it touches, ride, step off at the far side
  ferryTarget(r, i) {
    const p = r.pos, F = this.ferries[i], fz = F.body.position.z;
    if (p.z > -144.2) return fz + 3.2 > -144.5 ? { x: F.x, z: fz, noJump: true } : { x: F.x, z: -142.6, near: 0.6, noJump: true };
    if (p.z > -156.8) { if (p.y < -0.6) { r.ai.plan = null; return { x: p.x, z: p.z - 3 }; } return fz - 3.2 < -156.4 ? { x: F.x, z: -160, noJump: true } : { x: F.x, z: fz, near: 0.7, noJump: true }; }
    r.ai.plan = null; return { x: p.x, z: p.z - 4 };
  },
  target(r, dt) {
    const p = r.pos, ai = r.ai;
    if (!ai.plan || (ai.plan.t && (ai.plan.t -= dt) <= 0)) this.plan(r);
    const pl = ai.plan;
    if (pl.ferry != null) return this.ferryTarget(r, pl.ferry);
    let q = pl.pts[pl.k];
    if (!q) { ai.plan = null; return { x: p.x, z: p.z - 6 }; }
    let x, y, z, flag = {};
    if (q.hop) { const s = this.near(q.hop, p.x); x = s.moving?.cx ?? s.x; y = s.y; z = q.hop; } else { [x, y, z] = q; flag = q[3] || {}; }
    const d = Math.hypot(x - p.x, z - p.z), level = Math.abs(y - p.y) < 2.4;
    // reached this point (or ran past it): on to the next one
    if (!flag.pipe && level && (d < 1.8 || p.z < z - 1.2)) { pl.k++; if (pl.k >= pl.pts.length) ai.plan = null; return { x, z: z - 3, noJump: !!flag.spring }; }
    // fell below where we meant to be: think again
    if (y - p.y > 2.6 && r.grounded && !this.launcherNear(p)) { ai.plan = null; return { x: p.x, z: p.z - 4 }; }
    return { x, z, near: flag.pipe ? 0.05 : 0.4, noJump: !!flag.spring || !!flag.pipe, push: !!flag.pipe, speed: q.hop ? 0.92 : 1 };
  },
  launcherNear(p) { return G.level.launchers.some((lo) => Math.hypot(lo.x - p.x, lo.z - p.z) < 4); },
  spawn(i) { const row = Math.floor(i / 5), col = i % 5; return { x: -6 + col * 3 + (row % 2) * 1.5, y: 0, z: 11 - row * 2.2 }; },
  onFall(r) {
    const L = G.level; let cp = L.checkpoints[0];
    for (const c of L.checkpoints) if (r.bestZ != null && r.bestZ < c.z + 1 && r.bestY != null && r.bestY > c.y - 1.5) cp = c;
    fx.burst(V(r.pos.x, P_SEA + 0.6, r.pos.z), 0x9fe8ff, 16, 6);
    const w = Math.min(4, (cp.w ?? 14) / 3);
    r.reset(cp.x + rand(-w, w), cp.y + 3, cp.z); if (r.ai) r.ai.plan = null;
    fx.dust(V(r.pos.x, cp.y + 0.2, r.pos.z), 10, 0xffffff, 3);
    if (r.isPlayer) toast(t('Checkpoint'));
  },
  update(dt) {
    this.t += dt; const L = G.level;
    for (const r of G.runners) {
      if (r.out) continue;
      if (r.grounded && !r.ride && (r.bestZ == null || r.pos.z < r.bestZ - 0.01)) { r.bestZ = r.pos.z; r.bestY = r.pos.y; }
      if (!r.finished && r.pos.z < this.finishZ && r.pos.y > this.finishY && !r.ride) G.finish(r);
      if (r.ride || r.busy || r.isRemote) continue;
      // walk into a pipe mouth
      for (const net of this.tubes) {
        const m = net.mouth, o = net.out, dx = r.pos.x - m.x, dz = r.pos.z - m.z;
        if (o.y > 0.5) { if (Math.hypot(dx, dz) < 1.4 && r.pos.y > m.y - 0.4 && r.pos.y < m.y + 1.6 && r.body.velocity.y < 3) { startRide(this, r, net); break; } continue; }
        const along = dx * o.x + dz * o.z, side = Math.abs(dx * o.z - dz * o.x);
        if (along > -0.4 && along < 1.5 && side < 1.35 && r.pos.y > m.y - U - 0.5 && r.pos.y < m.y + 0.4) { startRide(this, r, net); break; }
      }
      // jump through a hoop for a burst of speed
      for (const h of this.hoops) {
        if (r.hoopCd > this.t) continue;
        if (Math.abs(r.pos.z - h.z) < 0.9 && Math.hypot(r.pos.x - h.x, r.pos.y + 0.9 - h.y) < h.r) {
          r.hoopCd = this.t + 1.5; r.boostT = 1.6; r.boostDir = { x: 0, z: -1 }; fx.burst(V(h.x, h.y, h.z), 0xffe27a, 20, 6); if (r.isPlayer) sfx.star?.();
        }
      }
    }
    // the swelling pipes go back to their size
    for (const net of this.tubes) for (const o of net.parts) { const b = o.userData.bulge || 0; if (b > 0.001) { o.userData.bulge = b * Math.exp(-10 * dt); o.scale.setScalar(U * (1 + 0.1 * o.userData.bulge)); } }
    // big balls roll down the middle ramp now and then
    this.ballT -= dt;
    if (this.ballT <= 0 && L) { this.ballT = rand(2.2, 3.2); this.rollBall(L); }
  },
  rollBall(L) {
    const r = 0.7 * U, o = place('kk/ball_' + pick(['red', 'blue', 'yellow', 'green']), 0, 0, 0, 0.7 * U, 0, L.root);
    const body = new CANNON.Body({ mass: 8, material: matBall, collisionFilterGroup: G_BALL, collisionFilterMask: G_STATIC | G_RUNNER | G_HAZARD | G_BALL, linearDamping: 0.08, angularDamping: 0.1 });
    body.addShape(new CANNON.Sphere(r)); body.userData = { kind: 'ball' };
    const s = this.ballSpot; body.position.set(s.x + rand(-1.6, 1.6), s.y + 0.2, s.z); body.velocity.set(0, 0, 3.5);
    world.addBody(body); L.balls.push({ obj: o, body, life: 6 });
  },
  progress(r) { return clamp((16 - r.pos.z) / this.len, 0, 1); },
  cleanup() { for (const r of G.runners || []) if (r.ride) { r.ride = null; r.rideFn = null; r.body.collisionResponse = true; r.root.visible = !r.out; } },
};

Object.assign(MODES, { pipes });
MODE_LIST.push(pipes);
export { kkReady };
