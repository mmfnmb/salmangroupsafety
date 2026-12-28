// Cloud Islands (fantasy race): grassy islands floating high in the sky. Bounce across on springy clouds, hop over
// clouds that float up and down, dodge the windmill's spinning arms, take the big springs (or the stairs) up a cliff,
// ride the sliding platforms, and reach the castle. Fall and you land back on the last island you reached.
import { THREE, CANNON, M, G, V, PI, rand, pick, clamp, fx, sfx, toast, place, puffs } from './core.js';
import { t } from './i18n.js';
import { Level } from './level.js';
import { MODES, MODE_LIST } from './modes.js';
import { U, fantasyReady, fantasyLoad, piece, solid, slab, arch, star, kn, knSolid, springPad, hoop, rideTick, rideCleanup, Nav, cloudsAround, seaAt, isLocal } from './fantasy.js';

const B = 6.4, KS = 3.2 * 6.4 / 6.66; // Kenney's big grass block, sized to one 6.4 m tile
// the clouds you play on are bright white with a soft glow (blue = springy, yellow = floats up and down), so they stand out
function whiten(o, glow, k) { o.traverse((m) => { if (m.isMesh) { m.material = m.material.clone(); m.material.color?.set(0xffffff); if (m.material.emissive) { m.material.emissive.set(glow); m.material.emissiveIntensity = k; } m.material.roughness = 0.9; m.material.metalness = 0; } }); }
const SEA = -60;

const clouds = {
  id: 'clouds', name: t('Cloud Islands'), short: t('Race'), kind: 'race', icon: 'flag', fantasy: true,
  desc: t('Islands in the sky! Bounce on the clouds, dodge the windmill, take the big springs and reach the castle'), weapons: t('Freeze + Push'),
  ready: fantasyReady, preload: () => fantasyLoad(),
  build() {
    const L = new Level({ killY: -16, pickupPool: [{ id: 'freeze', w: 1 }, { id: 'push', w: 1 }] }); G.level = L;
    this.tubes = []; this.hoops = []; this.slides = []; this.pads = []; this.rt = 0; this.cl = [];
    seaAt(L, SEA);
    const nav = new Nav(); this.nav = nav;
    const N = (x, y, z, o) => nav.node(x, y, z, o), W2 = (a, b, o) => nav.link(a, b, 'walk', o);
    const lanes = (y, z, xs = [-6.4, 0, 6.4], o) => xs.map((x) => N(x, y, z, o));
    const join = (A, Bs, o) => { for (const a of A) for (const b of Bs) if (Math.abs(nav.n[a].x - nav.n[b].x) < 9) W2(a, b, o); };

    // ===== 1. the start island
    this.island(L, -16, 16, 16, -16, 0);
    arch(L, 'arch_wide_red', 0, 0, -9.6, U * 1.6);
    for (const [x, z] of [[-10, 12], [10, 12], [-10.5, -2], [10.5, -2]]) knSolid(L, pick(['pf-tree', 'pf-tree-pine']), x, 0, z, rand(0, 6), 2.6);
    this.flowers(L, -12, 12, 15, -15, 0, 8);
    L.checkpoint(0, 0, 8, 18);
    let prev = lanes(0, -14.5, [-5, 5]);
    const s0 = lanes(0, 6); join(s0, prev);

    // ===== 2. springy clouds over the first gap (two lines of three)
    for (const x of [-5, 5]) {
      let last = prev[x < 0 ? 0 : 1];
      for (const [k, z] of [-20.5, -31, -41.5].entries()) {
        this.bounceCloud(L, x + (k === 1 ? (x < 0 ? -1 : 1) : 0), -1, z);
        const n = N(x, -1, z, { r: 2.6, pass: true }); W2(last, n, { jump: true }); last = n;
      }
      this['land' + (x < 0 ? 'L' : 'R')] = last;
    }

    // ===== 3. the windmill island: spinning arms to jump over
    this.island(L, -16, 16, -48, -86.4, 0);
    knSolid(L, 'mg-windmill', -9.6, 0, -82, PI / 2, 9);
    L.sweeper(-3.2, -62, 0, 6, 1.25); L.sweeper(4.8, -75, 0, 6, -1.35);
    for (const [x, z] of [[9.5, -52], [10.4, -83], [-10, -51]]) knSolid(L, pick(['pf-tree', 'pf-tree-pine']), x, 0, z, rand(0, 6), 2.4);
    this.flowers(L, -12, 12, -49, -85, 0, 7);
    for (const [x, z] of [[0, -55], [-6, -70], [6, -66], [0, -80]]) star(L, x, 1.1, z);
    L.checkpoint(0, 0, -53, 18);
    const w1 = lanes(0, -53), w2 = lanes(0, -69, [-8, 0, 8]), w3 = lanes(0, -84.6, [-4, 4]);
    for (const a of w1) { W2(this.landL, a); W2(this.landR, a); }
    join(w1, w2); join(w2, w3);

    // ===== 4. clouds that float up and down: hop from one to the next
    const bob = [[-2.6, -91.6, 0], [2.6, -98.4, 1.6], [-2.6, -105.2, 3.2], [2.6, -112, 4.8]];
    let lastB = w3;
    for (const [x, z, ph] of bob) { const c = this.floatCloud(L, x, 0, z, ph); const n = N(x, 0, z, { r: 2.2, pass: true, dyn: () => ({ y: c.top }) }); for (const a of lastB) W2(a, n, { jump: true }); lastB = [n]; }

    // ===== 5. the hoop island, and a cliff: big springs or the stairs on the right
    this.island(L, -16, 16, -118.4, -150.4, 0);
    hoop(L, this, -5, 0, -126, 'red'); hoop(L, this, 5, 0, -126, 'blue'); hoop(L, this, 0, 0, -134, 'yellow');
    for (const z of [-122, -130, -138]) star(L, 0, 1.1, z);
    L.checkpoint(0, 0, -122, 18);
    const TOP = 4 * U;
    const sp = [-6.4, -1.6].map((x) => springPad(L, x, -144, 0, 23, 'yellow', { x, y: TOP, z: -159 }));
    for (let k = 0; k < 4; k++) { const z = -139.2 - k * 2 * U, h = (k + 1) * U; piece(L, `platform_4x2x4_${k % 2 ? 'yellow' : 'red'}`, 8, h - 4 * U, z); L.box(8, h - 2 * U, z, 2 * U, 2 * U, U); }
    const h1 = lanes(0, -124, [-5, 0, 5]), h2 = lanes(0, -140, [-6.4, -1.6]);
    for (const a of lastB) for (const b of h1) W2(a, b, { jump: true });
    join(h1, h2);
    // the top of the cliff
    this.island(L, -16, 16, -150.4, -182.4, TOP, 2);
    const c1 = lanes(TOP, -158, [-6.4, -1.6, 4.8]);
    h2.forEach((a, k) => nav.link(a, c1[k], 'spring', { lo: sp[k], cost: 6 }));
    const st0 = N(8, 0, -134), st1 = N(8, TOP, -151); W2(h1[2], st0); W2(st0, st1, { jump: true }); W2(st1, c1[2]);
    L.checkpoint(0, TOP, -158, 18);

    // ===== 6. on the cliff top: swinging hammers
    L.pendulum(-4.8, -167, TOP, 'z/Obstacle_Hammer', { ph: 0 }); L.pendulum(4.8, -170, TOP, 'z/Obstacle_Hammer', { ph: PI });
    for (const [x, z] of [[-10.5, -153], [10.5, -180], [-10, -180]]) knSolid(L, pick(['pf-tree', 'pf-tree-pine']), x, TOP, z, rand(0, 6), 2.4);
    this.flowers(L, -12, 12, -151, -181, TOP, 6);
    const c2 = lanes(TOP, -180.6, [-4.8, 4.8]); join(c1, c2);

    // ===== 7. sliding platforms over the last gap
    let lastS = c2;
    for (const [k, z] of [-188.8, -198.4, -208].entries()) {
      const row = [];
      for (const s of [-1, 1]) {
        const m = this.slider(L, `platform_4x4x1_${pick(['blue', 'yellow', 'green', 'red'])}`, s * 4.8, TOP, z, k % 2 ? -1 : 1);
        row.push(N(s * 4.8, TOP, z, { r: 2.4, pass: true, dyn: () => ({ x: m.cx }) }));
      }
      for (const a of lastS) for (const b of row) W2(a, b, { jump: true });
      lastS = row;
    }

    // ===== 8. the seesaw island: two planks that tip under your weight, over a gap
    this.island(L, -16, 16, -214.4, -233.6, TOP, 2);
    for (const x of [-5.6, 5.6]) L.seesaw(x, -241.6, TOP, 'z', 14.8);
    this.island(L, -16, 16, -249.6, -268.8, TOP, 2);
    for (const [x, z] of [[-13, -217], [13, -231], [-13, -266], [13, -253]]) knSolid(L, pick(['pf-tree', 'pf-tree-pine']), x, TOP, z, rand(0, 6), 2.2);
    this.flowers(L, -15, 15, -215, -233, TOP, 5); this.flowers(L, -15, 15, -250, -268, TOP, 5);
    for (const z of [-222, -258]) star(L, 0, TOP + 1.1, z);
    L.checkpoint(0, TOP, -219, 18); L.checkpoint(0, TOP, -253, 18);
    const e0 = lanes(TOP, -218, [-5.6, 5.6]), e1 = lanes(TOP, -232, [-5.6, 5.6]);
    for (const a of lastS) for (const b of e0) W2(a, b, { jump: true });
    join(e0, e1);
    const ss = [-5.6, 5.6].map((x) => N(x, TOP, -241.6, { r: 2, pass: true })), e2 = lanes(TOP, -252, [-5.6, 5.6]), e3 = lanes(TOP, -267, [-6, 0, 6]);
    e1.forEach((a, k) => { W2(a, ss[k], { jump: true }); W2(ss[k], e2[k], { jump: true }); });
    join(e2, e3);
    // ===== 9. springy clouds again, three lines of three, up to the castle
    const land = [];
    for (const x of [-6, 0, 6]) {
      let last = e3[[-6, 0, 6].indexOf(x)];
      for (const z of [-273.5, -284, -294.5]) { this.bounceCloud(L, x, TOP - 1, z); const n = N(x, TOP - 1, z, { r: 2.6, pass: true }); W2(last, n, { jump: true }); last = n; }
      land.push(last);
    }
    // ===== 10. the castle island and the finish
    this.island(L, -16, 16, -300.8, -339.2, TOP, 3);
    arch(L, 'signage_finish_wide', 0, TOP, -313.6, U);
    knSolid(L, 'mg-castle', 0, TOP, -330, 0, 14);
    for (const x of [-14.6, 14.6]) for (const z of [-304, -336]) solid(L, 'flag_C_' + (z < -320 ? 'red' : 'yellow'), x, TOP, z, x < 0 ? 0 : PI);
    this.flowers(L, -15, 15, -301, -324, TOP, 8);
    L.checkpoint(0, TOP, -305, 18);
    const fin = N(0, TOP, -318, { r: 3 }); nav.goal.add(fin);
    const f0 = lanes(TOP, -306, [-6, 0, 6]);
    for (const a of land) for (const b of f0) W2(a, b);
    join(f0, [fin]);

    this.finishZ = -313.6; this.finishY = TOP - 1.5; L.finishZ = this.finishZ; this.len = 16 + 313.6;
    cloudsAround(L, { n: 30, near: 38, far: 120, z0: -380, z1: 60, y0: -30, y1: 30 });
    cloudsAround(L, { n: 18, near: 0, far: 60, z0: -360, z1: 40, y0: -42, y1: -24 });
    this.fly = [[0, 44, -372, 0, 8, -320], [36, 26, -250, 0, 6, -250], [-38, 22, -150, 0, 4, -140], [30, 16, -70, 0, 0, -60], [0, 9, 26, 0, 1, 8]];
    return L;
  },
  // an island of big grass blocks; the lower layers get smaller, so it looks like a lump of earth floating in the sky
  island(L, x0, x1, z0, z1, top, rows = 3) {
    const nx = Math.round((x1 - x0) / B), nz = Math.round((z0 - z1) / B), list = [];
    for (let layer = 0; layer < rows; layer++) {
      for (let i = layer; i < nx - layer; i++) for (let j = layer; j < nz - layer; j++) list.push({ x: x0 + (i + 0.5) * B, y: top - (layer + 1) * 3.2 * KS / 3.2, z: z0 - (j + 0.5) * B, s: KS, ry: ((i * 7 + j * 3) % 4) * PI / 2 });
      if (nx - 2 * (layer + 1) <= 0 || nz - 2 * (layer + 1) <= 0) break;
    }
    L.inst('kn/pf-block-grass-large', list);
    L.box((x0 + x1) / 2, top - 1.5, (z0 + z1) / 2, (x1 - x0) / 2, 1.5, (z0 - z1) / 2);
    // rocks hanging under the island
    for (let n = 0; n < 3; n++) kn(L, 'pf-rocks', rand(x0 + 4, x1 - 4), top - rows * 3.1 - 1.6, rand(z1 + 4, z0 - 4), rand(0, 6), 3).rotation.x = PI;
  },
  flowers(L, x0, x1, z0, z1, y, n) {
    const list = { 'kn/pf-flowers': [], 'kn/pf-flowers-tall': [], 'kn/pf-grass': [], 'kn/pf-mushrooms': [] };
    for (let k = 0; k < n * 2; k++) { const nm = pick(Object.keys(list)); list[nm].push({ x: rand(x0, x1), y, z: rand(z1, z0), s: rand(1.4, 2.1), ry: rand(0, 6) }); }
    for (const nm in list) if (list[nm].length && M[nm]) L.inst(nm, list[nm], false);
  },
  // a springy cloud: land on it and it throws you forward to the next one
  bounceCloud(L, x, top, z) {
    const s = 1.7, o = place('Cloud_2', x, top - 2.0 * s, z, s, rand(-0.3, 0.3), L.root); whiten(o, 0x9fd8ff, 0.45);
    L.box(x, top - 0.45, z, 2.8, 0.45, 2.2);
    // a glowing pink ring on top says "this one bounces"
    const ring = new THREE.Mesh(new THREE.TorusGeometry(1.5, 0.16, 8, 32), new THREE.MeshStandardMaterial({ color: 0xff5fa2, emissive: 0xff5fa2, emissiveIntensity: 0.8, roughness: 0.4 }));
    ring.rotation.x = -PI / 2; ring.position.set(x, top + 0.12, z); L.root.add(ring);
    L.updaters.push((dt, tt) => { ring.scale.setScalar(1 + Math.sin(tt * 4 + z) * 0.08); });
    const lo = { x, z, y: top, r: 2.8, vy: 16.5, fx: 0, fz: -10, lock: 0.55, t: 0, onUse() { lo.t = 0.4; fx.burst(V(x, top + 0.3, z), 0xffffff, 12, 5); } };
    L.launchers.push(lo);
    L.updaters.push((dt) => { lo.t = Math.max(0, lo.t - dt); const k = lo.t * Math.sin(lo.t * 20); o.scale.set(s * (1 + k * 0.4), s * (1 - k * 0.5), s * (1 + k * 0.4)); });
  },
  // a cloud you can stand on that floats up and down
  floatCloud(L, x, top, z, ph) {
    const s = 1.3, o = place('Cloud_2', x, top - 2.0 * s, z, s, rand(0, 6), L.root), amp = 1.0, sp = 1.3; whiten(o, 0xffe9a8, 0.35);
    const body = L.kin(new CANNON.Box(new CANNON.Vec3(2.2, 0.45, 1.75)), x, top - 0.45, z, 'mover');
    const c = { top };
    L.updaters.push((dt, tt) => { const off = Math.sin(tt * sp + ph) * amp, v = Math.cos(tt * sp + ph) * amp * sp; body.position.y = top - 0.45 + off; body.velocity.set(0, v, 0); o.position.y = top - 2.0 * s + off; c.top = top + off; });
    return c;
  },
  slider(L, name, x, top, z, dir) {
    const o = piece(L, name, x, top - U, z);
    const body = L.kin(new CANNON.Box(new CANNON.Vec3(2 * U, U / 2, 2 * U)), x, top - U / 2, z, 'mover');
    const m = { cx: x }, ph = dir > 0 ? 0 : PI;
    L.updaters.push((dt, tt) => { const off = Math.sin(tt * 1.05 + ph) * 3.6, v = Math.cos(tt * 1.05 + ph) * 3.6 * 1.05; body.position.x = x + off; body.velocity.set(v, 0, 0); o.position.x = x + off; m.cx = x + off; });
    return m;
  },
  spawn(i) { const row = Math.floor(i / 6), col = i % 6; return { x: -9 + col * 3.6 + (row % 2) * 1.8, y: 0, z: 12 - row * 2.4 }; },
  onFall(r) {
    const L = G.level; let cp = L.checkpoints[0];
    for (const c of L.checkpoints) if (r.bestZ != null && r.bestZ < c.z + 1 && r.bestY != null && r.bestY > c.y - 1.5) cp = c;
    fx.burst(V(r.pos.x, r.pos.y, r.pos.z), 0xffffff, 12, 5);
    r.reset(cp.x + rand(-5, 5), cp.y + 3, cp.z + rand(-1, 1)); if (r.ai) { r.ai.plan = null; r.ai.nav = null; }
    fx.dust(V(r.pos.x, cp.y + 0.2, r.pos.z), 10, 0xffffff, 3);
    if (r.isPlayer) toast(t('Checkpoint'));
  },
  target(r, dt) { return this.nav.steer(r, dt, { noise: 0.5, replan: 3 }); },
  update(dt) {
    for (const r of G.runners) {
      if (r.out) continue;
      if (r.grounded && (r.bestZ == null || r.pos.z < r.bestZ - 0.01)) { r.bestZ = r.pos.z; r.bestY = r.pos.y; }
      if (!r.finished && r.pos.z < this.finishZ && r.pos.y > this.finishY) G.finish(r);
    }
    rideTick(this, dt);
  },
  progress(r) { return clamp((16 - r.pos.z) / this.len, 0, 1); },
  cleanup() { rideCleanup(); },
};

Object.assign(MODES, { clouds });
MODE_LIST.push(clouds);
