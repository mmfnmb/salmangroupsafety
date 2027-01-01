// The building kit shared by the fantasy maps: KayKit Platformer pieces (free tier, CC0) and Kenney pieces
// (Platformer, Marble, Coaster and Minigolf kits, CC0), plus the things these maps have in common:
// pipes you ride through (you can see yourself inside), water slides you sit and slide down, magic pads that
// send you to their twin, springs aimed at a landing spot, and a route map the bots use to find their way.
import { THREE, CANNON, M, G, V, PI, rand, pick, clamp, damp, camera, place, sfx, fx, puffs, sea, world, matGround, G_STATIC, G_RUNNER, G_BALL, G_PROJ } from './core.js';
import { loadKK, loadKN } from './story.js';

export const U = 1.6; // metres per KayKit unit
export const kkReady = () => !!M['kk/platform_4x4x1_blue'];
export const knReady = () => !!M['kn/pf-block-grass'];
export const fantasyReady = () => kkReady() && knReady();
export const fantasyLoad = () => Promise.all([loadKK(), loadKN()]);
export const Y = new THREE.Vector3(0, 1, 0);
const MASK = G_RUNNER | G_BALL | G_PROJ;
export const isLocal = (r) => !!(r && (r.isPlayer || r.isPlayer2) && !r.isRemote);

// ---------------------------------------------------------------- building helpers
export function bbox(o) { o.updateMatrixWorld(true); return new THREE.Box3().setFromObject(o); }
export function piece(L, name, x, y, z, ry = 0, s = U) {
  const o = place('kk/' + name, x, y, z, s, ry, L.root); o.userData.static = true; return o;
}
// a piece with a box collider that matches what you see
export function solid(L, name, x, y, z, ry = 0, s = U) {
  const o = piece(L, name, x, y, z, ry, s); boxFor(L, o); return o;
}
export function boxFor(L, o, k = 1) {
  const bb = bbox(o), c = bb.getCenter(V()), sz = bb.getSize(V());
  return L.box(c.x, c.y, c.z, Math.max(0.1, sz.x / 2 * k), sz.y / 2 * k, Math.max(0.1, sz.z / 2 * k));
}
// a Kenney piece ('pf-block-grass', 'cf-support-large', 'mg-windmill', ...)
export function kn(L, name, x, y, z, ry = 0, s = 3.2) {
  const o = place('kn/' + name, x, y, z, s, ry, L.root); o.userData.static = true; return o;
}
export function knSolid(L, name, x, y, z, ry = 0, s = 3.2) { const o = kn(L, name, x, y, z, ry, s); boxFor(L, o); return o; }
// a floor of square tiles (size 4 or 6 units) whose top is at height `top`; one collider for the lot
export function slab(L, x0, x1, z0, z1, top, opts = {}) {
  const n = opts.n || 4, T = n * U, cols = opts.colors || ['blue'], tall = opts.tall || 1, lists = {};
  const nx = Math.round(Math.abs(x1 - x0) / T), nz = Math.round(Math.abs(z1 - z0) / T), xa = Math.min(x0, x1), za = Math.max(z0, z1);
  for (let i = 0; i < nx; i++) for (let j = 0; j < nz; j++) {
    const c = typeof opts.pick === 'function' ? opts.pick(i, j) : cols[(i + j) % cols.length];
    if (!c) continue;
    (lists[c] ||= []).push({ x: xa + (i + 0.5) * T, y: top - tall * U, z: za - (j + 0.5) * T, s: U });
  }
  for (const c in lists) L.inst(`kk/platform_${n}x${n}x${tall}_${c}`, lists[c]);
  if (opts.noBody) return null;
  return L.box(xa + nx * T / 2, top - tall * U / 2, za - nz * T / 2, nx * T / 2, tall * U / 2, nz * T / 2);
}
// a ramp: a slope piece (w x d x h units) that rises towards -z (before turning it by ry), front edge at the given height
// the slope pieces have a 1-unit-high lip at the front, so we sink them a little so the ramp starts flush with the floor
export function ramp(L, w, d, h, color, x, frontY, z, ry = 0) {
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
  if (lip > 0) L.box(x, oy + lip * U / 2, z, ...hb(w * U / 2, lip * U / 2, d * U / 2));
  const k = rot(0, 0, -d * U / 4), yLo = oy + lip * U, yHi = oy + (lip + h) / 2 * U;
  L.box(x + k.x, (yLo + yHi) / 2, z + k.z, ...hb(w * U / 2, (yHi - yLo) / 2, d * U / 4));
}
// an island of Kenney's big grass blocks (one 6.4 m tile each); the lower layers get smaller, so it looks like a lump
// of earth floating in the sky, with rocks hanging underneath. One collider box for the top.
const GB = 6.4, GKS = 3.2 * 6.4 / 6.66;
export function grassIsland(L, x0, x1, z0, z1, top, rows = 3) {
  const nx = Math.round((x1 - x0) / GB), nz = Math.round((z0 - z1) / GB), list = [];
  for (let layer = 0; layer < rows; layer++) {
    for (let i = layer; i < nx - layer; i++) for (let j = layer; j < nz - layer; j++) list.push({ x: x0 + (i + 0.5) * GB, y: top - (layer + 1) * GKS, z: z0 - (j + 0.5) * GB, s: GKS, ry: ((i * 7 + j * 3) % 4) * PI / 2 });
    if (nx - 2 * (layer + 1) <= 0 || nz - 2 * (layer + 1) <= 0) break;
  }
  L.inst('kn/pf-block-grass-large', list);
  const b = L.box((x0 + x1) / 2, top - 1.5, (z0 + z1) / 2, (x1 - x0) / 2, 1.5, (z0 - z1) / 2);
  for (let n = 0; n < 3; n++) kn(L, 'pf-rocks', rand(x0 + 4, x1 - 4), top - rows * 3.1 - 1.6, rand(z1 + 4, z0 - 4), rand(0, 6), 3).rotation.x = PI;
  return b;
}
// flowers, tall grass and mushrooms scattered over an area (decoration only)
export function flowerBed(L, x0, x1, z0, z1, y, n) {
  const list = { 'kn/pf-flowers': [], 'kn/pf-flowers-tall': [], 'kn/pf-grass': [], 'kn/pf-mushrooms': [] };
  for (let k = 0; k < n * 2; k++) { const nm = pick(Object.keys(list)); list[nm].push({ x: rand(x0, x1), y, z: rand(z1, z0), s: rand(1.4, 2.1), ry: rand(0, 6) }); }
  for (const nm in list) if (list[nm].length && M[nm]) L.inst(nm, list[nm], false);
}
// padded railings along a line (x0,z0)-(x1,z1); they are solid walls about 1.9 m high
export function railing(L, x0, z0, x1, z1, y, color = 'blue', kind = 'padded') {
  const len = Math.hypot(x1 - x0, z1 - z0), n = Math.max(1, Math.round(len / (2 * U))), ry = Math.atan2(-(z1 - z0), x1 - x0);
  // the model sits on the back edge of its 2x2 tile; move it back onto the line
  const off = V(0, 0, 0.8 * U).applyAxisAngle(Y, ry), list = [];
  for (let i = 0; i < n; i++) { const k = (i + 0.5) / n; list.push({ x: x0 + (x1 - x0) * k + off.x, y, z: z0 + (z1 - z0) * k + off.z, ry, s: U, sx: U * len / n / (2 * U) }); }
  L.inst(`kk/railing_straight_${kind}_` + color, list);
  L.box((x0 + x1) / 2, y + 0.95, (z0 + z1) / 2, Math.abs(x1 - x0) / 2 + 0.25, 0.95, Math.abs(z1 - z0) / 2 + 0.25);
}
export function star(L, x, y, z, color = 'yellow') {
  const o = piece(L, 'star_' + color, x, y, z, 0, U * 0.75); L.coins.push({ obj: o, taken: false, base: y, x, z }); return o;
}
export function diamond(L, x, y, z) {
  const o = piece(L, 'diamond_' + pick(['blue', 'red', 'green', 'yellow']), x, y, z, 0, U * 0.7); L.coins.push({ obj: o, taken: false, base: y, x, z }); return o;
}
// an arch over the track: only its two posts are solid
export function arch(L, name, x, y, z, s, ry = 0) {
  const o = piece(L, name, x, y, z, ry, s), bb = bbox(o), sz = bb.getSize(V()), c = bb.getCenter(V()), alongX = sz.x >= sz.z, w = (alongX ? sz.x : sz.z) / 2 - 0.45;
  for (const k of [-1, 1]) L.box(c.x + (alongX ? k * w : 0), c.y, c.z + (alongX ? 0 : k * w), alongX ? 0.45 : sz.x / 2, sz.y / 2, alongX ? sz.z / 2 : 0.45);
  return o;
}
// a spring pad sunk into the floor: walk onto it and it throws you up. With `to` it is aimed: it throws you in an arc
// that lands on that spot (you can't steer until the top of the jump)
export function springPad(L, x, z, y, vy = 21, color = 'red', to = null) {
  const o = piece(L, 'spring_pad_' + color, x, y - 1.0, z);
  const lo = { x, z, y, r: 1.25, vy, t: 0, usedAt: -9, onUse() { lo.t = 0.35; lo.usedAt = G.t ?? 0; } };
  if (to) {
    const dy = to.y - y, disc = vy * vy - 60 * dy, tt = (vy + Math.sqrt(Math.max(1, disc))) / 30;
    lo.fx = (to.x - x) / tt; lo.fz = (to.z - z) / tt; lo.lock = Math.max(vy / 30 + 0.1, tt * 0.9); lo.to = to; // hold the aim for (almost) the whole flight
  }
  L.launchers.push(lo);
  L.updaters.push((dt) => { lo.t = Math.max(0, lo.t - dt); o.scale.y = U * (1 + Math.sin(lo.t * 18) * lo.t * 1.4); });
  return lo;
}
// a hoop: jump through the ring for a burst of speed
export function hoop(L, mode, x, y, z, color = 'yellow', dir = { x: 0, z: -1 }) {
  const ry = Math.atan2(dir.x, dir.z) + PI, o = piece(L, 'hoop_' + color, x, y, z, ry); const bb = bbox(o), h = bb.max.y - y;
  L.box(x, y + h * 0.15, z, 0.3, h * 0.15, 0.3); // the little stand
  (mode.hoops ||= []).push({ o, x, y: y + h * 0.64, z, r: h * 0.29, dir });
}
export function cloudsAround(L, opts = {}) {
  const n = opts.n ?? 20, clouds = [];
  for (let i = 0; i < n; i++) clouds.push({ x: (opts.cx ?? 0) + pick([-1, 1]) * rand(opts.near ?? 45, opts.far ?? 130), y: rand(opts.y0 ?? 30, opts.y1 ?? 55), z: rand(opts.z0 ?? -300, opts.z1 ?? 60), s: rand(3, 6), ry: rand(0, 6) });
  ['Cloud_1', 'Cloud_2', 'Cloud_3'].forEach((n2, k) => {
    if (M[n2]) L.inst(n2, clouds.filter((_, i) => i % 3 === k), false);
  });
}
// the sea comes up (or down) to this height for the level; it goes back when the level is thrown away
export function seaAt(L, y) {
  const seaY = sea.position.y; sea.position.y = y; const prev = L.onDispose;
  L.onDispose = () => { sea.position.y = seaY; prev?.(); };
}

// ---------------------------------------------------------------- pipes you ride through
// Pipes are chained from pieces (straight, 90 bend, 180 bend, end ring). `cmds` walks from the
// entry mouth: ['S', n] straight n units, ['B', dir] a 90 bend to dir, ['U', dir] a 180 bend whose top goes towards dir.
export const DIRS = { up: V(0, 1, 0), down: V(0, -1, 0), '+x': V(1, 0, 0), '-x': V(-1, 0, 0), '+z': V(0, 0, 1), '-z': V(0, 0, -1) };
export function orient(o, yAxis, zAxis) {
  const x = new THREE.Vector3().crossVectors(yAxis, zAxis), m = new THREE.Matrix4().makeBasis(x, yAxis, zAxis);
  o.quaternion.setFromRotationMatrix(m);
}
const anyPerp = (d) => (Math.abs(d.y) > 0.5 ? V(0, 0, 1) : V(0, 1, 0));
// each pipe gets its own copy of the material, so the one you are riding in can turn see-through
function ownMats(o, list) { o.traverse((m) => { if (m.isMesh) { m.material = m.material.clone(); list.push(m.material); } }); }
export function tube(L, mode, color, mouth, outDir, cmds, opts = {}) {
  const pts = [], parts = [], mats = [], col = (o) => { if (opts.noBody) return; const bb = bbox(o), c = bb.getCenter(V()), sz = bb.getSize(V()); L.box(c.x, c.y, c.z, sz.x / 2 * 0.96, sz.y / 2 * 0.96, sz.z / 2 * 0.96); };
  const put = (name, at, yAx, zAx) => { const o = piece(L, name, at.x, at.y, at.z); orient(o, yAx, zAx); o.userData.base = U; parts.push(o); ownMats(o, mats); col(o); return o; };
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
  const net = { mouth, out: O0, pts, len, exit: M1, exitDir: D.clone(), parts, mats, push: opts.push || V(0, 0, -5), speed: opts.speed || 22, cd: 0, local: 0, op: 1, onExit: opts.onExit, tag: opts.tag };
  if (!opts.deco) (mode.tubes ||= []).push(net);
  return net;
}
// a pipe along any smooth path (for tangled pipe networks): a glossy tube with KayKit end rings at both ends
export function curvePipe(L, mode, color, pts, opts = {}) {
  const hex = { red: 0xe8413c, yellow: 0xf6c431, blue: 0x3d8ee8, green: 0x45c25a }[color] ?? color;
  const curve = new THREE.CatmullRomCurve3(pts, false, 'centripetal', 0.5), len = curve.getLength(), seg = Math.max(24, Math.round(len * 2));
  const mat = new THREE.MeshStandardMaterial({ color: hex, roughness: 0.32, metalness: 0.05 });
  const mesh = new THREE.Mesh(new THREE.TubeGeometry(curve, seg, opts.r ?? 1.45, 18, false), mat); mesh.castShadow = true; mesh.receiveShadow = true; L.root.add(mesh);
  // white bands every few metres, so you can follow a pipe with your eyes
  const band = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.4 }), bandG = new THREE.TorusGeometry((opts.r ?? 1.45) + 0.04, 0.12, 6, 20);
  for (let s = 4; s < len - 3; s += 6) { const u = s / len, p = curve.getPointAt(u), tg = curve.getTangentAt(u), b = new THREE.Mesh(bandG, band); b.position.copy(p); b.quaternion.setFromUnitVectors(V(0, 0, 1), tg); L.root.add(b); }
  const ends = [];
  for (const [u, sgn] of [[0, -1], [1, 1]]) {
    const p = curve.getPointAt(u), tg = curve.getTangentAt(u).multiplyScalar(sgn), o = piece(L, 'pipe_end_' + (typeof color === 'string' ? color : 'blue'), p.x, p.y, p.z);
    orient(o, tg, anyPerp(tg)); o.position.addScaledVector(tg, -U * 0.98); ends.push(o);
  }
  const mats = [mat, band]; ends.forEach((o) => ownMats(o, mats));
  // colliders: small boxes along the tube, so you can stand on pipes and bump into them
  if (!opts.noBody) for (let s = 2.5; s < len - 2.5; s += 2.2) { const p = curve.getPointAt(s / len); L.box(p.x, p.y, p.z, 1.0, 1.0, 1.0); }
  const N = Math.ceil(len / 0.8), ptsS = [];
  const m0 = curve.getPointAt(0), t0 = curve.getTangentAt(0);
  ptsS.push({ p: m0.clone().addScaledVector(t0, -0.6), part: mesh, s: 0 });
  for (let i = 0; i <= N; i++) ptsS.push({ p: curve.getPointAt(i / N), part: mesh });
  for (let i = 1; i < ptsS.length; i++) ptsS[i].s = ptsS[i - 1].s + ptsS[i].p.distanceTo(ptsS[i - 1].p);
  const tEnd = curve.getTangentAt(1), mouthY = m0.y;
  const net = { mouth: V(m0.x, mouthY, m0.z), out: t0.clone().negate(), pts: ptsS, len: ptsS[ptsS.length - 1].s, exit: curve.getPointAt(1), exitDir: tEnd.clone(), parts: [mesh, ...ends], mats, push: opts.push || V(0, 0, -5), speed: opts.speed || 20, cd: 0, local: 0, op: 1, onExit: opts.onExit, tag: opts.tag, curve, noBulge: true };
  if (!opts.deco) (mode.tubes ||= []).push(net);
  return net;
}
export function startRide(mode, r, net) {
  r.ride = { net, s: 0 }; r.body.collisionResponse = false; r.input.jump = r.input.dive = false;
  r.play('Jump_Idle', 0.1);
  if (isLocal(r)) net.local++;
  fx.burst(net.mouth.clone(), 0xffffff, 12, 5); if (isLocal(r)) sfx.boing();
  r.rideFn = (dt) => rideStep(mode, r, dt);
}
function rideStep(mode, r, dt) {
  const st = r.ride, net = st.net; st.s += net.speed * dt;
  if (st.s >= net.len) { endRide(r, net); return false; }
  let i = st.i || 1; while (i < net.pts.length - 1 && net.pts[i].s < st.s) i++; st.i = i;
  const a = net.pts[i - 1], b = net.pts[i], f = clamp((st.s - a.s) / Math.max(1e-6, b.s - a.s), 0, 1);
  const p = a.p.clone().lerp(b.p, f), dir = b.p.clone().sub(a.p).normalize();
  r.body.position.set(p.x, p.y - 0.7, p.z); r.body.velocity.set(dir.x * net.speed, dir.y * net.speed, dir.z * net.speed);
  if (Math.abs(dir.x) + Math.abs(dir.z) > 0.3) r.facing = Math.atan2(dir.x, dir.z);
  if (!net.noBulge) b.part.userData.bulge = 1; // the pipe the Bolt is in swells a little as it passes
  if (Math.random() < dt * 20) puffs.emit({ pos: V(p.x + rand(-0.5, 0.5), p.y + rand(-0.5, 0.5), p.z + rand(-0.5, 0.5)), vel: V(0, 0.5, 0), life: 0.35, size: 0.16, color: 0xffffff });
  return true;
}
export function endRide(r, net) {
  r.ride = null; r.rideFn = null; r.body.collisionResponse = true; r.root.visible = !r.out;
  if (isLocal(r)) net.local = Math.max(0, net.local - 1);
  const d = net.exitDir, M1 = net.exit;
  if (d.y > 0.5) { r.body.position.set(M1.x, M1.y + 0.4, M1.z); r.body.velocity.set(net.push.x, 15, net.push.z); }
  else if (d.y < -0.5) { r.body.position.set(M1.x, M1.y - 1.6, M1.z); r.body.velocity.set(net.push.x * 0.5, -4, net.push.z * 0.5); }
  else { const h = Math.hypot(d.x, d.z) || 1; r.body.position.set(M1.x + d.x / h * 1.4, M1.y - U + 0.15, M1.z + d.z / h * 1.4); r.body.velocity.set(d.x / h * 13, 5.5, d.z / h * 13); r.facing = Math.atan2(d.x, d.z); }
  r.grounded = false; r.coyote = 0; r.state = 'run'; r.stateT = 0; r.squash = 1.5; r.launchT = 0.45; r.play('Jump', 0.05);
  fx.burst(M1.clone(), 0xffe27a, 18, 7); if (isLocal(r)) sfx.boing();
  if (r.ai) { r.ai.plan = null; r.ai.nav = null; }
  net.onExit?.(r);
}
// walk into a pipe mouth / slide start, jump through hoops; the pipe you ride in turns see-through and swells
export function rideTick(mode, dt) {
  const t = (mode.rt = (mode.rt || 0) + dt);
  for (const r of G.runners) {
    if (r.out || r.ride || r.busy || r.isRemote || r.finished) continue;
    if (r.rideCd > t) continue;
    for (const net of mode.tubes || []) {
      const m = net.mouth, o = net.out, dx = r.pos.x - m.x, dz = r.pos.z - m.z;
      if (o.y > 0.5) { if (Math.hypot(dx, dz) < 1.4 && r.pos.y > m.y - 0.4 && r.pos.y < m.y + 1.6 && r.body.velocity.y < 3) { startRide(mode, r, net); break; } continue; }
      const h = Math.hypot(o.x, o.z) || 1, ox = o.x / h, oz = o.z / h, along = dx * ox + dz * oz, side = Math.abs(dx * oz - dz * ox);
      if (along > -0.4 && along < 1.5 && side < 1.35 && r.pos.y > m.y - U - 0.5 && r.pos.y < m.y + 0.4) { startRide(mode, r, net); break; }
    }
    if (r.ride) continue;
    for (const sl of mode.slides || []) {
      const s = sl.start; if (Math.hypot(r.pos.x - s.x, r.pos.z - s.z) < sl.catchR && Math.abs(r.pos.y - s.y) < 1.6 && r.body.velocity.y < 4) { startSlide(mode, r, sl); break; }
    }
    for (const hp of mode.hoops || []) {
      if (r.hoopCd > t) continue;
      const along = (r.pos.x - hp.x) * hp.dir.x + (r.pos.z - hp.z) * hp.dir.z, sx = (r.pos.x - hp.x) * hp.dir.z - (r.pos.z - hp.z) * hp.dir.x;
      if (Math.abs(along) < 0.9 && Math.hypot(sx, r.pos.y + 0.9 - hp.y) < hp.r) {
        r.hoopCd = t + 1.5; r.boostT = 1.6; r.boostDir = { x: hp.dir.x, z: hp.dir.z }; fx.burst(V(hp.x, hp.y, hp.z), 0xffe27a, 20, 6); if (isLocal(r)) sfx.star?.();
      }
    }
  }
  for (const net of mode.tubes || []) {
    if (!net.noBulge) for (const o of net.parts) { const b = o.userData.bulge || 0; if (b > 0.001) { o.userData.bulge = b * Math.exp(-10 * dt); o.scale.setScalar(U * (1 + 0.1 * o.userData.bulge)); } }
    const want = net.local > 0 ? 0.45 : 1; if (Math.abs(net.op - want) < 0.005) continue;
    net.op += (want - net.op) * Math.min(1, dt * 9); if (Math.abs(net.op - want) < 0.01) net.op = want;
    for (const m of net.mats) { m.transparent = net.op < 0.999; m.opacity = net.op; m.depthWrite = net.op >= 0.999; }
  }
  for (const sl of mode.slides || []) sl.water && (sl.water.map.offset.y -= dt * 1.6);
  for (const pd of mode.pads || []) { pd.sym.rotation.y += dt * 2; pd.sym.position.y = pd.y + 1.3 + Math.sin(t * 3 + pd.x) * 0.15; pd.glow.material.opacity = 0.55 + Math.sin(t * 4 + pd.z) * 0.2; }
  padTick(mode);
}
export function rideCleanup() {
  for (const r of G.runners || []) { if (r.ride) { r.ride = null; r.rideFn = null; r.body.collisionResponse = true; r.root.visible = !r.out; } if (r.model) standUp(r); }
}

// ---------------------------------------------------------------- water slides
// a smooth blue channel along a path; step in at the top and you sit and slide down it, steering left and right
// (the faster you go round a bend, the higher up the wall you climb), and you fly off the end
let waterTex = null;
function waterTexture() {
  if (waterTex) return waterTex;
  const cv = document.createElement('canvas'); cv.width = 64; cv.height = 256; const c = cv.getContext('2d');
  c.fillStyle = '#5cc8ff'; c.fillRect(0, 0, 64, 256);
  for (let i = 0; i < 9; i++) { c.fillStyle = `rgba(255,255,255,${0.25 + 0.3 * Math.random()})`; c.fillRect(rand(2, 50), rand(0, 256), rand(4, 12), rand(18, 60)); }
  waterTex = new THREE.CanvasTexture(cv); waterTex.wrapS = waterTex.wrapT = THREE.RepeatWrapping; waterTex.colorSpace = THREE.SRGBColorSpace; return waterTex;
}
export function waterSlide(L, mode, pts, opts = {}) {
  const R = opts.r ?? 2.2, curve = new THREE.CatmullRomCurve3(pts, false, 'centripetal', 0.5), len = curve.getLength(), N = Math.max(40, Math.round(len * 1.5));
  const prof = 15, a0 = PI * 1.08, a1 = PI * 1.92, pos = [], uv = [], idx = [], wpos = [], wuv = [], widx = [];
  const frames = [];
  for (let i = 0; i <= N; i++) {
    const u = i / N, p = curve.getPointAt(u), tg = curve.getTangentAt(u);
    let side = new THREE.Vector3().crossVectors(tg, Y); if (side.lengthSq() < 1e-4) side.set(1, 0, 0); side.normalize();
    const up = new THREE.Vector3().crossVectors(side, tg).normalize(), c = p.clone().addScaledVector(up, R);
    frames.push({ p, tg, side, up, c });
    for (let k = 0; k <= prof; k++) {
      const a = a0 + (a1 - a0) * (k / prof), q = c.clone().addScaledVector(side, Math.cos(a) * R).addScaledVector(up, Math.sin(a) * R);
      pos.push(q.x, q.y, q.z); uv.push(k / prof, u * len / 6);
      if (k >= 3 && k <= prof - 3) { const w = q.clone().addScaledVector(up, 0.06); wpos.push(w.x, w.y, w.z); wuv.push((k - 3) / (prof - 6), u * len / 8); }
    }
  }
  const row = prof + 1, wrow = prof - 5;
  for (let i = 0; i < N; i++) {
    for (let k = 0; k < prof; k++) { const a = i * row + k, b = a + row; idx.push(a, b, a + 1, b, b + 1, a + 1); }
    for (let k = 0; k < wrow - 1; k++) { const a = i * wrow + k, b = a + wrow; widx.push(a, b, a + 1, b, b + 1, a + 1); }
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals();
  const shell = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ color: opts.color ?? 0x3f7ee8, roughness: 0.35, side: THREE.DoubleSide })); shell.castShadow = true; shell.receiveShadow = true; L.root.add(shell);
  const wg = new THREE.BufferGeometry(); wg.setAttribute('position', new THREE.Float32BufferAttribute(wpos, 3)); wg.setAttribute('uv', new THREE.Float32BufferAttribute(wuv, 2)); wg.setIndex(widx); wg.computeVertexNormals();
  const tex = waterTexture().clone(); tex.needsUpdate = true; tex.repeat.set(1, 1);
  const water = new THREE.MeshStandardMaterial({ map: tex, transparent: true, opacity: 0.85, roughness: 0.1, depthWrite: false, emissive: 0x1c5a88, emissiveIntensity: 0.25 });
  L.root.add(new THREE.Mesh(wg, water));
  // white rims along both edges
  const rimMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.5 });
  for (const a of [a0, a1]) {
    const rp = frames.filter((_, i) => i % 2 === 0 || i === N).map((f) => f.c.clone().addScaledVector(f.side, Math.cos(a) * R).addScaledVector(f.up, Math.sin(a) * R));
    const rm = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(rp), Math.round(N / 1.5), 0.2, 6, false), rimMat); rm.castShadow = true; L.root.add(rm);
  }
  // Kenney supports under it, down to the ground (or into the sea)
  if (opts.supports !== false) for (let s = 6; s < len - 4; s += opts.supEvery ?? 9) {
    const p = curve.getPointAt(s / len), base = opts.groundY ?? -6, h = p.y - base - 0.2; if (h < 1.5) continue;
    kn(L, 'cf-support-large', p.x, base, p.z, 0, 1).scale.set(3, h, 3);
  }
  const sl = { curve, len, frames, R, start: frames[0].p.clone(), catchR: opts.catchR ?? R * 0.9, speed0: opts.speed0 ?? 12, max: opts.max ?? 30, water, end: frames[N].p.clone(), endDir: frames[N].tg.clone(), exitBoost: opts.exitBoost ?? 0.7, onExit: opts.onExit };
  (mode.slides ||= []).push(sl);
  return sl;
}
// how far the middle of the body sits above the water when lying on your back (Bolt's size)
const SLIDE_BACK = 0.34;
function standUp(r) { r.armsUp = 0; if (r.slidePose) { r.slidePose = null; r.model.position.set(0, 0, 0); r.model.rotation.set(-1.2, r.facing, 0); } }
function startSlide(mode, r, sl) {
  r.ride = { slide: sl, s: 0.5, v: Math.max(sl.speed0, Math.hypot(r.body.velocity.x, r.body.velocity.z)), th: 0, w: 0 };
  r.body.collisionResponse = false; r.input.jump = r.input.dive = false;
  // lying on your back on the water, feet first, arms up over your head (the body is turned to lie on the
  // slide surface every frame, see slidePose in runner.sync)
  r.play('Idle', 0.12); r.armsUp = 0.01; r.slideT = 0;
  fx.burst(sl.start.clone().add(V(0, 0.4, 0)), 0xbfe9ff, 14, 5); if (isLocal(r)) sfx.boing();
  r.rideFn = (dt) => slideStep(r, dt);
}
function slideStep(r, dt) {
  const st = r.ride, sl = st.slide;
  const u = clamp(st.s / sl.len, 0, 1), i = Math.min(sl.frames.length - 2, Math.floor(u * (sl.frames.length - 1))), f = sl.frames[i], f2 = sl.frames[i + 1];
  const tg = f.tg, slope = -tg.y; // going down: tangent points downward
  st.v = clamp(st.v + (30 * slope * 0.85 - 0.6) * dt, 8, sl.max); st.s += st.v * dt;
  // steering: your stick (or the bot's wish) along the side of the slide; bends push you up the outer wall
  const side = f.side, steer = clamp((r.input.x || 0) * side.x + (r.input.z || 0) * side.z, -1, 1);
  const bend = f2.tg.clone().sub(tg).dot(side) / Math.max(0.05, (sl.len / (sl.frames.length - 1))), cf = -bend * st.v * st.v * 0.05;
  st.w += (steer * 5 + cf - st.th * 4 - st.w * 2.2) * dt; st.th = clamp(st.th + st.w * dt, -1.05, 1.05); if (Math.abs(st.th) >= 1.05) st.w *= -0.3;
  if (st.s >= sl.len) { endSlide(r, sl, st); return false; }
  const k = (u * (sl.frames.length - 1)) - i, p = f.p.clone().lerp(f2.p, k), c = f.c.clone().lerp(f2.c, k);
  const q = c.clone().addScaledVector(side, Math.sin(st.th) * sl.R).addScaledVector(f.up, -Math.cos(st.th) * sl.R);
  r.body.position.set(q.x, q.y, q.z); r.body.velocity.set(tg.x * st.v, tg.y * st.v, tg.z * st.v);
  r.facing = Math.atan2(tg.x, tg.z); void p;
  // the Bolt enjoys it: arms go up and wave, the body leans with the slide wall, faster = more spray
  r.slideT += dt; const sp = st.v / sl.max, near = camera.position.distanceToSquared(r.body.position) < 30 * 30;
  r.armsUp = damp(r.armsUp, 2.7 + Math.sin(r.slideT * 9) * 0.2, 6, dt);
  const nrm = c.clone().sub(q).normalize(), yA = tg.clone().negate(), xA = new THREE.Vector3().crossVectors(yA, nrm);
  const ps = r.slidePose ||= { q: new THREE.Quaternion(), off: V(), m: new THREE.Matrix4() };
  ps.q.setFromRotationMatrix(ps.m.makeBasis(xA, yA, nrm)); ps.off.copy(nrm).multiplyScalar(SLIDE_BACK * (r.base / 0.42));
  if (near) {
    const n = Math.random() < dt * (18 + 40 * sp) ? 2 : 0;
    for (let k = 0; k < n; k++) { const sd = k ? 1 : -1, s2 = sd * (0.5 + rand(0, 0.3)); puffs.emit({ pos: V(q.x + side.x * s2, q.y + 0.15, q.z + side.z * s2), vel: V(side.x * sd * rand(1.5, 3.5) - tg.x * 2, rand(2, 4) * (0.6 + sp), side.z * sd * rand(1.5, 3.5) - tg.z * 2), life: 0.45, size: rand(0.14, 0.26), drag: 1.5, g: 14, color: pick([0xbfe9ff, 0xffffff, 0x8fd6ff]) }); }
    if (Math.abs(st.th) > 0.55 && Math.random() < dt * 20) puffs.emit({ pos: V(q.x, q.y + 0.3, q.z), vel: V(-side.x * Math.sign(st.th) * 3, 3, -side.z * Math.sign(st.th) * 3), life: 0.5, size: 0.3, drag: 1, g: 10, color: 0xffffff });
  }
  return true;
}
function endSlide(r, sl, st) {
  r.ride = null; r.rideFn = null; r.body.collisionResponse = true; standUp(r);
  const d = sl.endDir, h = Math.hypot(d.x, d.z) || 1, sp = st.v * sl.exitBoost;
  if (camera.position.distanceToSquared(r.body.position) < 40 * 40) for (let k = 0; k < 22; k++) { const a = rand(0, PI * 2), u = rand(2, 6); puffs.emit({ pos: V(sl.end.x, sl.end.y + 0.3, sl.end.z), vel: V(Math.cos(a) * u, rand(3, 7), Math.sin(a) * u), life: 0.7, size: rand(0.18, 0.34), drag: 1.2, g: 16, color: pick([0xbfe9ff, 0xffffff, 0x8fd6ff]) }); }
  r.body.position.set(sl.end.x, sl.end.y + 0.3, sl.end.z); r.body.velocity.set(d.x / h * sp, 6, d.z / h * sp);
  r.grounded = false; r.coyote = 0; r.state = 'run'; r.stateT = 0; r.squash = 1.4; r.launchT = 0.5; r.play('Jump', 0.05); r.rideCd = (r.rideCd || 0);
  fx.burst(sl.end.clone(), 0xbfe9ff, 20, 7); if (isLocal(r)) sfx.boing();
  if (r.ai) { r.ai.plan = null; r.ai.nav = null; }
  sl.onExit?.(r);
}

// ---------------------------------------------------------------- magic pads: step on one, pop out of its twin
const SYMBOLS = { star: ['star_yellow', 0xffd23f], heart: ['heart_red', 0xff4f6a], diamond: ['diamond_blue', 0x4fb6ff], power: ['power_green', 0x5fe08a] };
export function padPair(L, mode, a, b, sym = 'star', opts = {}) {
  const [model, col] = SYMBOLS[sym] || SYMBOLS.star, list = (mode.pads ||= []), mk = (p) => {
    const glow = new THREE.Mesh(new THREE.CircleGeometry(1.25, 28), new THREE.MeshBasicMaterial({ color: col, transparent: true, opacity: 0.6, depthWrite: false, blending: THREE.AdditiveBlending }));
    glow.rotation.x = -PI / 2; glow.position.set(p.x, p.y + 0.05, p.z); L.root.add(glow);
    const ring = new THREE.Mesh(new THREE.TorusGeometry(1.3, 0.14, 8, 28), new THREE.MeshStandardMaterial({ color: col, emissive: col, emissiveIntensity: 0.6, roughness: 0.4 }));
    ring.rotation.x = -PI / 2; ring.position.set(p.x, p.y + 0.08, p.z); L.root.add(ring);
    const s = piece(L, model, p.x, p.y + 1.3, p.z, 0, U * 0.8);
    return { x: p.x, y: p.y, z: p.z, out: p.out || null, glow, sym: s, sym2: sym };
  };
  const A = mk(a), B = mk(b); A.to = B; B.to = A; if (opts.oneWay) B.to = null;
  list.push(A, B); return [A, B];
}
function padTick(mode) {
  const t = mode.rt;
  for (const pd of mode.pads || []) {
    if (!pd.to) continue;
    for (const r of G.runners) {
      if (r.out || r.ride || r.isRemote || r.finished || (r.padCd || 0) > t) continue;
      if (Math.hypot(r.pos.x - pd.x, r.pos.z - pd.z) < 1.05 && Math.abs(r.pos.y - pd.y) < 1.2) {
        const to = pd.to, o = to.out || { x: 0, z: -1 };
        fx.burst(V(r.pos.x, r.pos.y + 1, r.pos.z), 0xffffff, 16, 6);
        r.body.position.set(to.x + o.x * 1.9, to.y + 0.4, to.z + o.z * 1.9); r.body.velocity.set(o.x * 5, 4, o.z * 5); r.facing = Math.atan2(o.x, o.z);
        r.padCd = t + 1.6; r.grounded = false; if (r.ai) { r.ai.plan = null; r.ai.nav = null; }
        fx.burst(V(to.x, to.y + 1, to.z), 0xffffff, 22, 7); if (isLocal(r)) { sfx.boing(); G.faceCam?.(r.facing); }
      }
    }
  }
}

// ---------------------------------------------------------------- the bots' route map
// nodes are spots on the map; links say how to get from one to the next: walk (or jump a gap), a spring, a pipe, a pad.
// A bot finds the cheapest way to the goal (each bot sees the costs a little differently, so they don't all go the same
// way), follows it, and thinks again when it ends up somewhere else (fell, came out of a pipe, got pushed).
export class Nav {
  constructor() { this.n = []; this.out = []; this.goal = new Set(); }
  node(x, y, z, o = {}) { this.n.push({ x, y, z, ...o }); this.out.push([]); return this.n.length - 1; }
  link(a, b, type = 'walk', extra = {}) { const A = this.n[a], B = this.n[b]; this.out[a].push({ to: b, type, cost: extra.cost ?? Math.hypot(A.x - B.x, A.y - B.y, A.z - B.z) * (type === 'walk' ? 1 : 0.6), ...extra }); }
  link2(a, b, type = 'walk', extra = {}) { this.link(a, b, type, extra); this.link(b, a, type, extra); }
  nearest(p, maxDy = 2.2) {
    let best = -1, bd = 1e9;
    for (let i = 0; i < this.n.length; i++) { const q = this.n[i], dy = Math.abs(q.y - p.y); if (dy > maxDy) continue; const d = Math.hypot(q.x - p.x, q.z - p.z) + dy * 2; if (d < bd) { bd = d; best = i; } }
    return best;
  }
  path(from, noise = 0, avoid = null) {
    const N = this.n.length, dist = new Float64Array(N).fill(Infinity), prev = new Int32Array(N).fill(-1), pe = new Array(N), done = new Uint8Array(N);
    dist[from] = 0;
    for (;;) {
      let u = -1, bd = Infinity; for (let i = 0; i < N; i++) if (!done[i] && dist[i] < bd) { bd = dist[i]; u = i; }
      if (u < 0) return null; if (this.goal.has(u)) { const out = []; let k = u; while (k !== from) { out.unshift({ node: k, edge: pe[k] }); k = prev[k]; } return out; }
      done[u] = 1;
      for (const e of this.out[u]) {
        if (avoid?.has(e)) continue;
        const c = e.cost * (1 + (noise ? noise * hash(u * 131 + e.to * 7 + (noise * 1000 | 0)) : 0));
        if (dist[u] + c < dist[e.to]) { dist[e.to] = dist[u] + c; prev[e.to] = u; pe[e.to] = e; }
      }
    }
  }
  // what a bot should do right now; `r.ai.nav` keeps its plan
  steer(r, dt, opts = {}) {
    const ai = r.ai, p = r.pos;
    let st = ai.nav;
    // think again when the plan runs out or gets old, but never in mid-air (from up there the nearest spot can be the wrong one)
    if (!st || st.k >= st.path.length || (st.t <= 0 && (r.grounded || st.t < -1.5))) {
      const from = opts.from ? opts.from(p) : this.nearest(p); if (from < 0) return { x: p.x, z: p.z - 4 };
      const seed = ai.navSeed ??= rand(0, 1);
      const path = this.path(from, (opts.noise ?? 0.4) * (1.2 - ai.skill) + seed * 0.05, ai.avoid);
      if (!path || !path.length) return { x: p.x + rand(-3, 3), z: p.z - 3 };
      st = ai.nav = { path, k: 0, t: opts.replan ?? 5, from };
    }
    st.t -= dt;
    const step = st.path[st.k], q0 = this.n[step.node], e = step.edge, q = q0.dyn ? { ...q0, ...q0.dyn() } : q0, d = Math.hypot(q.x - p.x, q.z - p.z);
    const level = Math.abs(q.y - p.y) < (e.type === 'walk' ? 1.4 : 2.5);
    // reached it (or, for a 'pass' spot, already gone past it in the race direction)
    const passed = q.pass && p.z < q.z - 0.5 && p.y > q.y - 1.5 && r.grounded;
    if (e.type !== 'pipe' && e.type !== 'pad' && ((level && d < (q.r ?? 1.3)) || passed)) { st.k++; if (st.k >= st.path.length) ai.nav = null; return this.steer(r, 0, opts); }
    // when the next spot is a spring or a pipe mouth, walk straight onto it
    if (e.type === 'spring') {
      const lo = e.lo, dd = lo ? Math.hypot(lo.x - p.x, lo.z - p.z) : 0, R = lo?.r ?? 1.25;
      // wait your turn: don't step on while someone else is on it or has only just gone up (you'd crash into them in the air)
      if (lo && dd > R + 0.15 && dd < R + 2.15 && p.y < lo.y + 1 && ((G.t ?? 0) - lo.usedAt < (lo.gap ?? 0.8) || G.runners.some((o) => o !== r && !o.out && Math.hypot(o.pos.x - lo.x, o.pos.z - lo.z) < R + 0.15 && Math.abs(o.pos.y - lo.y) < 1.6))) return { x: p.x, z: p.z, stop: true };
      if (lo && dd > 0.4 && p.y < lo.y + 1) return { x: lo.x, z: lo.z, near: 0.2, noJump: true };
    }
    if (e.type === 'pipe' && e.net) { const m = e.net.mouth, o = e.net.out; const h = Math.hypot(o.x, o.z) || 1; return { x: m.x - o.x / h * 0.6, z: m.z - o.z / h * 0.6, near: 0.05, noJump: true, push: true }; }
    if (e.type === 'pad' && e.pad) return { x: e.pad.x, z: e.pad.z, near: 0.1, noJump: true };
    if (e.type === 'slide' && e.sl) return { x: e.sl.start.x, z: e.sl.start.z, near: 0.1, noJump: true };
    // fell below the plan: think again soon
    if (r.grounded && q.y - p.y > (e.jumpNow || e.jump ? 2.6 : 1.7)) st.t = Math.min(st.t, 0.3);
    if (r.state === 'tumble') st.t = Math.min(st.t, 0.2);
    // jumpNow: jump once this close to the next spot (jd, default 2.2), going at a fraction sp of full speed (for stairs)
    // (close to a hop, slow down so the jump lands in the middle of the next step, not past it: a hop takes ~0.7 s)
    const sp = e.jumpNow && d < (e.jd ?? 2.2) + 1 ? clamp(d / 7.5, 0.28, e.sp ?? 1) : e.sp;
    return { x: q.x, z: q.z, near: 0.3, noJump: e.type === 'walk' && !e.jump && !opts.jumpy, jump: !!e.jumpNow && d < (e.jd ?? 2.2) && q.y > p.y - 0.5, speed: sp };
  }
}
const hash = (n) => { const s = Math.sin(n * 12.9898) * 43758.5453; return s - Math.floor(s); };

// common race plumbing: finish when crossing `finishZ` above `finishY`; respawn at the furthest checkpoint reached
export function raceFinishTick(mode) {
  for (const r of G.runners) {
    if (r.out) continue;
    if (r.grounded && !r.ride && (r.bestZ == null || r.pos.z < r.bestZ - 0.01)) { r.bestZ = r.pos.z; r.bestY = r.pos.y; }
    if (!r.finished && !r.ride && mode.isFinish(r)) G.finish(r);
  }
}
export function respawnAtCheckpoint(r, seaY = null) {
  const L = G.level; let cp = L.checkpoints[0];
  for (const c of L.checkpoints) if (c.reached?.has(r) || (r.bestZ != null && r.bestZ < c.z + 1 && r.bestY != null && r.bestY > c.y - 1.5)) cp = c;
  if (seaY != null) fx.burst(V(r.pos.x, seaY + 0.6, r.pos.z), 0x9fe8ff, 16, 6);
  const w = Math.min(4, (cp.w ?? 14) / 3);
  r.reset(cp.x + rand(-w, w), cp.y + 3, cp.z); if (r.ai) { r.ai.plan = null; r.ai.nav = null; }
  fx.dust(V(r.pos.x, cp.y + 0.2, r.pos.z), 10, 0xffffff, 3);
  return cp;
}
