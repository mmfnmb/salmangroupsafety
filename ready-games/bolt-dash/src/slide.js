// The Big Slide (fantasy survival): a wide floor in front of a giant slide that nobody can climb. Balls, logs, bouncy
// balls and huge balls come rolling down it in waves, faster and faster. Dodge them, jump over the logs, and stay on
// the floor: if you get knocked off the back edge, you are out. The last ones standing when time runs out win.
import { THREE, CANNON, G, V, PI, rand, pick, clamp, fx, sfx, world, matGround, G_STATIC } from './core.js';
import { t } from './i18n.js';
import { Level } from './level.js';
import { MODES, MODE_LIST } from './modes.js';
import { U, fantasyReady, fantasyLoad, slab, railing, kn, knSolid, piece, solid, cloudsAround, seaAt } from './fantasy.js';

const W = 19.2, EDGE = 6.4, SZ0 = -38.4, SZ1 = -108.4, SH = 32, TIME = 90;
const SLOPE = SH / (SZ0 - SZ1), ANG = Math.atan(SLOPE), LS = Math.hypot(SZ0 - SZ1, SH);
const gy = (z) => (z >= SZ0 ? 0 : z <= SZ1 ? SH : (SZ0 - z) * SLOPE); // the height of the ground under z
const COLORS = [0xff5a6e, 0xffd23f, 0x4be37a, 0x6fb0ff, 0xc58cff, 0xff9f40];

// a bright two-colour striped texture for the balls and logs
const stripeTex = {};
function stripes(c) {
  if (stripeTex[c]) return stripeTex[c];
  const cv = document.createElement('canvas'); cv.width = 64; cv.height = 64; const g = cv.getContext('2d');
  g.fillStyle = '#' + c.toString(16).padStart(6, '0'); g.fillRect(0, 0, 64, 64);
  g.fillStyle = '#ffffff'; for (let k = 0; k < 4; k++) g.fillRect(k * 16, 0, 6, 64);
  const tx = new THREE.CanvasTexture(cv); tx.colorSpace = THREE.SRGBColorSpace; tx.wrapS = tx.wrapT = THREE.RepeatWrapping;
  return (stripeTex[c] = tx);
}
// the slide's surface: wide coloured lanes with white lines and arrows pointing down
function slideTex() {
  const cv = document.createElement('canvas'); cv.width = 512; cv.height = 256; const g = cv.getContext('2d');
  const lanes = ['#ff5f86', '#ffc530', '#3ccf72', '#3d9bff', '#a96bff', '#ff8a2a'];
  for (let k = 0; k < 6; k++) { g.fillStyle = lanes[k]; g.fillRect(k * 512 / 6, 0, 512 / 6 + 1, 256); }
  g.fillStyle = 'rgba(255,255,255,0.9)'; for (let k = 1; k < 6; k++) g.fillRect(k * 512 / 6 - 3, 0, 6, 256);
  g.fillStyle = 'rgba(255,255,255,0.55)';
  for (let k = 0; k < 6; k++) { const cx = (k + 0.5) * 512 / 6; g.beginPath(); g.moveTo(cx - 22, 90); g.lineTo(cx + 22, 90); g.lineTo(cx, 150); g.closePath(); g.fill(); }
  const tx = new THREE.CanvasTexture(cv); tx.colorSpace = THREE.SRGBColorSpace; tx.wrapS = tx.wrapT = THREE.RepeatWrapping; tx.repeat.set(1, 7);
  return tx;
}

const slide = {
  id: 'bigslide', name: t('The Big Slide'), short: t('Slide'), kind: 'survival', icon: 'target', fantasy: true,
  desc: t('Things roll down the giant slide at you! Dodge the balls, jump over the logs and stay on the floor'), weapons: t('Push'),
  ready: fantasyReady, preload: () => fantasyLoad(),
  build() {
    const L = new Level({ killY: -8, pickupPool: [{ id: 'push', w: 1 }] }); G.level = L;
    this.things = []; this.time = TIME; this.next = 0.6; this.waveN = 0;
    seaAt(L, -46);
    // the floor: big checkered tiles, padded railings on the sides; the back edge is open
    slab(L, -W, W, EDGE, SZ0, 0, { pick: (i, j) => ((i + j) % 2 ? 'blue' : 'yellow') });
    for (const s of [-1, 1]) railing(L, s * W, EDGE - 0.4, s * W, SZ0, 0, 'red');
    // a band of red-and-white "edge" tiles at the back so you can see where the floor ends
    const warn = []; for (let x = -W + 0.8; x < W; x += 1.6) warn.push({ x, y: 0.02, z: EDGE - 0.5, c: (Math.round(x / 1.6) % 2) ? 0xff4a4a : 0xffffff });
    const wm = new THREE.InstancedMesh(new THREE.BoxGeometry(1.6, 0.06, 1), new THREE.MeshStandardMaterial({ roughness: 0.7 }), warn.length);
    warn.forEach((w, i) => { wm.setMatrixAt(i, new THREE.Matrix4().makeTranslation(w.x, w.y, w.z)); wm.setColorAt(i, new THREE.Color(w.c)); }); L.root.add(wm);

    // the slide: a long tilted board with coloured lanes, nobody can climb it (it pushes you back down)
    const mid = V(0, SH / 2, (SZ0 + SZ1) / 2), th = 1.2;
    const board = new THREE.Mesh(new THREE.BoxGeometry(2 * W, th, LS), [0, 0, 1, 0, 0, 0].map((k) => (k ? new THREE.MeshStandardMaterial({ map: slideTex(), roughness: 0.75 }) : new THREE.MeshStandardMaterial({ color: 0xf2f2f7, roughness: 0.6 }))));
    board.rotation.x = ANG; board.position.copy(mid).add(V(0, -th / 2 * Math.cos(ANG), -th / 2 * Math.sin(ANG))); board.receiveShadow = true; L.root.add(board);
    const b = new CANNON.Body({ type: CANNON.Body.STATIC, mass: 0, material: matGround, collisionFilterGroup: G_STATIC, collisionFilterMask: -1 });
    b.addShape(new CANNON.Box(new CANNON.Vec3(W, th / 2, LS / 2))); b.position.set(board.position.x, board.position.y, board.position.z);
    b.quaternion.setFromEuler(ANG, 0, 0); world.addBody(b); L.bodies.push(b);
    for (let z = SZ0 - 2; z > SZ1; z -= 4) L.zones.push({ type: 'wind', x: 0, y: gy(z) + 1, z, hx: W, hz: 2.05, dir: { x: 0, z: 1 }, speed: 17 });
    // tall walls along both sides of the slide, with coloured stripes
    for (const s of [-1, 1]) {
      const wall = new THREE.Mesh(new THREE.BoxGeometry(1.6, 4, LS), new THREE.MeshStandardMaterial({ map: stripes(s < 0 ? 0xff5a6e : 0x6fb0ff), roughness: 0.6 }));
      wall.material.map = wall.material.map.clone(); wall.material.map.repeat.set(1, 14); wall.material.map.needsUpdate = true;
      wall.rotation.x = ANG; wall.position.set(s * (W + 0.8), mid.y + 1.6 * Math.cos(ANG), mid.z + 1.6 * Math.sin(ANG)); L.root.add(wall);
      const wb = new CANNON.Body({ type: CANNON.Body.STATIC, mass: 0, material: matGround, collisionFilterGroup: G_STATIC, collisionFilterMask: -1 });
      wb.addShape(new CANNON.Box(new CANNON.Vec3(0.8, 2, LS / 2))); wb.position.set(wall.position.x, wall.position.y, wall.position.z); wb.quaternion.setFromEuler(ANG, 0, 0); world.addBody(wb); L.bodies.push(wb);
    }
    // supports under the slide
    for (let z = SZ0 - 10; z > SZ1 + 4; z -= 14) for (const x of [-W + 4, 0, W - 4]) { const h = gy(z) + 46; kn(L, 'cf-support-large', x, -46, z, 0, 1).scale.set(3, h, 3); }
    // the top deck, where the things come out of three big funnels
    slab(L, -W, W, SZ1, SZ1 - 12.8, SH, { pick: (i) => ['red', 'yellow', 'green', 'blue'][i % 4], noBody: false });
    this.mouths = [-12.8, 0, 12.8];
    for (const x of this.mouths) { kn(L, 'mb-funnel', x, SH + 3.4, SZ1 - 5, PI, 9); }
    for (const x of [-W + 1.6, W - 1.6]) { kn(L, 'mg-flag-large-' + (x < 0 ? 'red' : 'blue'), x, SH, SZ1 - 1.6, 0, 8); kn(L, 'mb-banner-high', x < 0 ? -W - 2.4 : W + 2.4, 0, SZ0 + 2, x < 0 ? 0 : PI, 6); }
    // a few push boxes to grab
    for (const [x, z] of [[-11, -14], [11, -14], [0, -28]]) L.pickup(x, 0, z);
    L.pickups.forEach((p) => { p.respawn = 12; });
    cloudsAround(L, { n: 26, near: 34, far: 110, z0: -200, z1: 80, y0: -24, y1: 40 });
    this.fly = [[0, 46, -150, 0, 20, -60], [34, 22, -40, 0, 6, -40], [0, 12, 28, 0, 2, -18]];
    return L;
  },
  // ---- things that roll down the slide
  thing(kind, x, dz = 0) {
    const L = G.level, c = pick(COLORS);
    const o = { kind, x, z: SZ1 - 3 - dz, vy: 0, t: rand(0, 6), off: false };
    if (kind === 'log') {
      o.hw = pick([6.4, 8, 9.6]); o.r = 0.62; o.sp = rand(8.5, 10);
      o.obj = new THREE.Mesh(new THREE.CylinderGeometry(o.r, o.r, o.hw * 2, 18), new THREE.MeshStandardMaterial({ map: stripes(c), roughness: 0.5 }));
      o.obj.material.map = o.obj.material.map.clone(); o.obj.material.map.repeat.set(1, o.hw); o.obj.material.map.needsUpdate = true;
      o.spin = new THREE.Group(); o.obj.rotation.z = PI / 2; o.spin.add(o.obj);
      o.body = L.kin(new CANNON.Box(new CANNON.Vec3(o.hw, o.r, o.r)), x, 0, o.z, 'ball');
    } else {
      o.r = kind === 'big' ? 3.4 : kind === 'bouncy' ? 1.0 : kind === 'rowball' ? 1.3 : 1.15; o.sp = kind === 'big' ? rand(7, 8) : kind === 'bouncy' ? rand(9.5, 11) : kind === 'rowball' ? 9.5 : rand(10.5, 13);
      o.obj = new THREE.Mesh(new THREE.SphereGeometry(o.r, 24, 16), new THREE.MeshStandardMaterial({ map: stripes(c), roughness: 0.4, emissive: kind === 'bouncy' ? c : 0x000000, emissiveIntensity: 0.25 }));
      o.spin = new THREE.Group(); o.spin.add(o.obj);
      o.body = L.kin(new CANNON.Sphere(o.r), x, 0, o.z, 'ball');
    }
    o.obj.castShadow = true; L.root.add(o.spin);
    this.things.push(o); this.place(o, 0);
    return o;
  },
  place(o, dt) {
    const onSlope = o.z < SZ0, spz = o.sp * (onSlope ? 1.45 : 1);
    o.t += dt;
    if (!o.off) {
      o.z += spz * dt;
      if (o.z > EDGE + o.r * 0.6) { o.off = true; o.vy = 0; }
      o.y = gy(o.z) + o.r;
      if (o.kind === 'bouncy') o.y += Math.abs(Math.sin(o.t * 3.2)) * 3.0;
      o.vz = spz; o.vyN = onSlope ? -spz * SLOPE : 0;
    } else { o.vy -= 30 * dt; o.y += o.vy * dt; o.z += o.sp * dt; o.vyN = o.vy; }
    o.spin.position.set(o.x, o.y, o.z);
    o.obj.rotateOnWorldAxis(V(1, 0, 0), (o.sp * dt) / o.r);
    o.body.position.set(o.x, o.y, o.z); o.body.velocity.set(0, o.vyN, (o.vz ?? o.sp) * (o.kind === 'big' ? 1.3 : 0.62));
  },
  kill(o) {
    const L = G.level; o.spin.removeFromParent(); o.obj.geometry.dispose(); o.obj.material.dispose();
    world.removeBody(o.body); const i = L.bodies.indexOf(o.body); if (i >= 0) L.bodies.splice(i, 1);
  },
  // a wave: what comes down gets harder as time goes on
  wave() {
    const el = TIME - this.time, lvl = el / TIME, n = this.waveN++;
    const lane = () => rand(-W + 2.4, W - 2.4);
    const opts = [['singles', 3], ['row', lvl > 0.1 ? 3 : 1], ['logs', 2], ['bouncy', lvl > 0.15 ? 2 : 0], ['big', lvl > 0.3 ? 1.5 : 0], ['zig', lvl > 0.4 ? 1.5 : 0]];
    let tot = opts.reduce((a, o) => a + o[1], 0), r = rand(0, tot), kind = 'singles';
    for (const [k, w] of opts) { if ((r -= w) <= 0) { kind = k; break; } }
    if (n === 0) kind = 'singles';
    if (kind === 'singles') { const k = 2 + (lvl > 0.5 ? 1 : 0); const xs = []; for (let i = 0; i < k; i++) { let x = lane(), g = 0; while (xs.some((y) => Math.abs(y - x) < 4) && g++ < 20) x = lane(); xs.push(x); this.thing('ball', x, rand(0, 3)); } }
    else if (kind === 'row') { const cnt = 12, step = (2 * W - 2.4) / (cnt - 1), gap = Math.floor(rand(0, cnt - 2)), wide = lvl < 0.5 ? 2 : 1; for (let i = 0; i < cnt; i++) if (i < gap || i >= gap + wide) this.thing('rowball', -W + 1.2 + i * step, 0); }
    else if (kind === 'logs') { const lg = this.thing('log', 0); if (lvl < 0.25 || Math.random() < 0.5) lg.x = pick([-1, 1]) * (W - lg.hw - 0.4); else { lg.hw = Math.min(lg.hw, 9.6); lg.x = pick([-1, 1]) * (W - lg.hw - 0.4); this.thing('log', 0, 5).x = -lg.x; } }
    else if (kind === 'bouncy') { for (let i = 0; i < 3; i++) this.thing('bouncy', lane(), i * 2.5); }
    else if (kind === 'big') { this.thing('big', pick([-1, 0, 1]) * rand(6, 12)); if (lvl > 0.6) this.thing('ball', lane(), 4); }
    else if (kind === 'zig') { const s = pick([-1, 1]); for (let i = 0; i < 6; i++) this.thing('ball', s * (-W + 3 + i * 6.4), i * 2.2); }
    // the funnels puff when things come out
    for (const x of this.mouths) fx.burst(V(x, SH + 2, SZ1 - 4), 0xffffff, 6, 4);
    this.next = Math.max(1.3, 3.1 - lvl * 1.95);
  },
  update(dt) {
    this.time -= dt;
    if ((this.next -= dt) <= 0) this.wave();
    this.things = this.things.filter((o) => { this.place(o, dt); if (o.y < -40) { this.kill(o); return false; } return true; });
    if (this.time <= 0) G.endRound();
  },
  spawn(i) { const row = Math.floor(i / 8), col = i % 8; return { x: -14 + col * 4 + (row % 2) * 2, y: 0, z: -16 - row * 3.2 }; },
  onFall(r) { G.eliminate(r); },
  // bots: look at what is coming, step into the clearest lane, and jump over logs at the right moment
  target(r, dt) {
    const p = r.pos, ai = r.ai;
    ai.zHome ??= rand(-26, -12); ai.react = (ai.react ?? 0) - dt;
    if (ai.react <= 0 || ai.goX == null) {
      ai.react = rand(0.12, 0.24) / Math.max(0.5, ai.skill);
      let best = p.x, bc = 1e9;
      for (let c = -W + 1.6; c <= W - 1.6; c += 1.2) {
        let cost = Math.abs(c - p.x) * 0.06 + Math.abs(c) * 0.01;
        for (const o of this.things) {
          if (o.off || o.z > p.z + 1) continue;
          const tt = (p.z - o.z) / (o.sp * (o.z < SZ0 ? 1.45 : 1)); if (tt > 2.6) continue;
          const half = (o.kind === 'log' ? o.hw : o.r) + 0.9;
          if (Math.abs(c - o.x) < half) cost += o.kind === 'log' ? 1.2 : 8 * (1.2 - tt / 2.6) + (o.kind === 'big' ? 6 : 0);
        }
        cost += rand(0, 0.8) * (1 - ai.skill);
        if (cost < bc) { bc = cost; best = c; }
      }
      ai.goX = best;
    }
    let jump = false;
    for (const o of this.things) {
      if (o.off || o.z > p.z) continue;
      const d = p.z - o.z;
      if (o.kind === 'log' && Math.abs(p.x - o.x) < o.hw + 0.7 && d > 1.4 && d < 3.4 && Math.random() < ai.skill + 0.1) jump = true;
    }
    const zt = p.z > -4 ? ai.zHome : ai.zHome;
    return { x: ai.goX, z: zt, near: 0.5, jump: jump && r.grounded, noJump: !jump, noDodge: true };
  },
  cleanup() { for (const o of this.things) this.kill(o); this.things = []; },
};

Object.assign(MODES, { bigslide: slide });
MODE_LIST.push(slide);
