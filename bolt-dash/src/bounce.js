// Bounce Arena (fantasy race): islands and platforms floating high in the sunset sky, and the only way from one to the
// next is to bounce: big springs, bouncy mushrooms, and at the end a giant rainbow spring that throws you through a
// ring in the sky to the finish. On the way: a pinball table full of bumpers, spinning arms and swinging hammers.
// Fall off and you land back on the last island you reached.
import { THREE, CANNON, G, V, PI, rand, pick, clamp, fx, sfx, toast, world, matGround, G_STATIC } from './core.js';
import { t } from './i18n.js';
import { Level } from './level.js';
import { MODES, MODE_LIST } from './modes.js';
import { U, fantasyReady, fantasyLoad, piece, slab, arch, star, kn, knSolid, Nav, cloudsAround, seaAt, isLocal, grassIsland, flowerBed, railing, respawnAtCheckpoint } from './fantasy.js';

const SEA = -60, Y1 = 6, Y4 = 18, Y5 = [24, 30], Y6 = 34, YF = 44;

function canvasTex(w, h, draw) {
  const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h);
  const tx = new THREE.CanvasTexture(c); tx.colorSpace = THREE.SRGBColorSpace; tx.anisotropy = 4; return tx;
}
// a mushroom cap: a colour with big soft white spots
const capTex = (col) => canvasTex(256, 128, (g, w, h) => {
  g.fillStyle = col; g.fillRect(0, 0, w, h);
  g.fillStyle = '#fff8ee';
  for (let k = 0; k < 14; k++) { const x = (k * 53) % w, y = 14 + ((k * 37) % (h - 40)), r = 9 + (k % 3) * 4; g.beginPath(); g.ellipse(x, y, r, r * 0.8, 0, 0, PI * 2); g.fill(); if (x < r) { g.beginPath(); g.ellipse(x + w, y, r, r * 0.8, 0, 0, PI * 2); g.fill(); } }
});
// a bumper's side: white with two coloured bands and little lights
const bumpTex = (col) => canvasTex(256, 64, (g, w, h) => {
  g.fillStyle = '#ffffff'; g.fillRect(0, 0, w, h);
  g.fillStyle = col; g.fillRect(0, 6, w, 16); g.fillRect(0, h - 22, w, 16);
  g.fillStyle = '#ffe14d'; for (let x = 8; x < w; x += 32) { g.beginPath(); g.arc(x, h / 2, 5, 0, PI * 2); g.fill(); }
});
const RAINBOW = [0xff4d4d, 0xff9a3d, 0xffd93d, 0x5fd35f, 0x4db8ff, 0x7a6bff, 0xc86bff];

const bounce = {
  id: 'bounce', name: t('Bounce Arena'), short: t('Race'), kind: 'race', icon: 'flag', fantasy: true, noDive: true,
  desc: t('Floating islands in the sky, and only the big springs take you from one to the next! Bounce off the bumpers, hop up the mushrooms and fly to the finish'),
  weapons: t('Freeze + Push'),
  ready: fantasyReady, preload: () => fantasyLoad(),
  build() {
    const L = new Level({ killY: -30, pickupPool: [{ id: 'freeze', w: 1 }, { id: 'push', w: 1 }] }); G.level = L;
    this.rt = 0; this.bumpers = [];
    seaAt(L, SEA);
    const nav = new Nav(); this.nav = nav;
    const N = (x, y, z, o) => nav.node(x, y, z, o), W2 = (a, b, o) => nav.link(a, b, 'walk', o);
    const lanes = (y, z, xs, o) => xs.map((x) => N(x, y, z, o));
    const join = (A, Bs, maxDx = 9) => { for (const a of A) for (const b of Bs) if (Math.abs(nav.n[a].x - nav.n[b].x) < maxDx) W2(a, b); };
    const springTo = (from, lo, to) => nav.link(from, to, 'spring', { lo, cost: 6 });
    const tree = (x, y, z, s = 2.4) => knSolid(L, pick(['pf-tree', 'pf-tree-pine']), x, y, z, rand(0, 6), s);
    const bcol = () => pick(['#ff4d6d', '#4d9bff', '#3fc96b', '#ff9a3d', '#b46bff']);

    // ===== 1. the start island: four big springs at the front
    grassIsland(L, -16, 16, 16, -16, 0);
    for (const [k, x] of [-13, -6.4, 0, 6.4, 13].entries()) piece(L, 'flag_A_' + ['red', 'yellow', 'green', 'blue', 'red'][k], x, 0, -14.5, 0);
    for (const [x, z] of [[-12.5, 12.5], [12.5, 12.5], [-13, -4], [13, -4]]) tree(x, 0, z, 2.6);
    flowerBed(L, -14, 14, 15, -15, 0, 9);
    L.checkpoint(0, 0, 8, 18);
    const xs1 = [-9.6, -3.2, 3.2, 9.6], cols4 = ['red', 'yellow', 'green', 'blue'];
    const s0 = lanes(0, 1, xs1), s1 = lanes(0, -7, xs1); join(s0, s1, 7);
    const p1 = lanes(Y1, -46, [-9, -3, 3, 9]);
    xs1.forEach((x, k) => { const lo = this.bigSpring(L, x, -11.5, 0, 25, cols4[k], { x: x * 0.94, y: Y1, z: -46 }, 1.4); springTo(s1[k], lo, p1[k]); });

    // ===== 2. the pinball table: bumpers that bounce you away, two of them sliding (padded rails down both sides)
    const T0 = -38.4, T1 = -105.6;
    slab(L, -14.4, 14.4, T0, T1, Y1, { n: 6, colors: ['blue', 'yellow'], tall: 2 });
    for (const sd of [-1, 1]) railing(L, sd * 14.4, T0 - 1.6, sd * 14.4, T1, Y1, sd < 0 ? 'red' : 'green');
    for (const [x, z] of [[-7.2, -54], [0, -54], [7.2, -54], [-10.8, -63], [-3.6, -63], [3.6, -63], [10.8, -63], [-7.2, -72], [0, -72], [7.2, -72], [-9.6, -96], [0, -96], [9.6, -96]]) this.bumper(L, x, Y1, z, 1.5, bcol());
    this.bumper(L, -5.4, Y1, -84, 1.5, '#ff4d6d', { amp: 5, sp: 1.1, ph: 0 }); this.bumper(L, 5.4, Y1, -84, 1.5, '#4d9bff', { amp: 5, sp: 1.1, ph: PI });
    this.underRocks(L, 0, Y1 - 3.2, -72, 12, 28, 8);
    for (const z of [-58.5, -67.5, -90]) star(L, 0, Y1 + 1.1, z);
    L.checkpoint(0, Y1, -45, 22); L.checkpoint(0, Y1, -78, 22);
    const pa = lanes(Y1, -54, [-11.5, -3.6, 3.6, 11.5]), pb = lanes(Y1, -63, [-7.2, 0, 7.2]), pc = lanes(Y1, -72, [-11.5, -3.6, 3.6, 11.5]);
    const pdd = lanes(Y1, -84, [-12, 0, 12]), pe = lanes(Y1, -96, [-4.8, 4.8, -12.5, 12.5]), pf = lanes(Y1, -100.5, [-6, 0, 6]);
    join(p1, pa, 7); join(pa, pb, 8.5); join(pb, pc, 8.5); join(pc, pdd, 9); join(pdd, pe, 8); join(pe, pf, 8);

    // ===== 3. bouncy mushrooms: each one throws you up onto the next, up to the next island
    const ML = [-6, 0, 6], capCols = ['#ff4d4d', '#ff7ab8', '#ff9a3d'], S4a = -131.2, p4 = lanes(Y4, -137, ML);
    ML.forEach((x, k) => {
      const hops = [[T1 - 0.2, Y1], [T1 - 7, Y1 + 3.2], [T1 - 13.8, Y1 + 6.4], [T1 - 20.6, Y1 + 9.6]];
      let first = null;
      hops.forEach(([z, top], h) => {
        const nx = hops[h + 1], to = nx ? { x, y: nx[1], z: nx[0] } : { x, y: Y4, z: -137 };
        const lo = this.mushroom(L, x, top, z, 2.3, capCols[(k + h) % 3], to, h ? 5 + h * 1.6 : 4); first ||= lo;
      });
      springTo(pf[k], first, p4[k]);
    });

    // ===== 4. the spinning-arm island: three arms to hop over, then pick a spring (three ways up)
    const S4b = -182.4;
    grassIsland(L, -16, 16, S4a, S4b, Y4);
    L.sweeper(-4.5, -147, Y4, 6.4, 1.15); L.sweeper(4.5, -159, Y4, 6.4, -1.25); L.sweeper(-4.5, -171, Y4, 6.4, 1.35);
    for (const [x, z] of [[-13, -134], [13, -135], [13, -165], [-13, -179], [13, -179]]) tree(x, Y4, z, 2.3);
    flowerBed(L, -14, 14, S4a - 1, S4b + 1, Y4, 8);
    for (const z of [-141, -153, -165]) star(L, 0, Y4 + 1.1, z);
    L.checkpoint(0, Y4, -136, 18);
    const q1 = lanes(Y4, -153, [-11, 0, 11]), q15 = lanes(Y4, -165, [-11, 0, 11]), q2 = lanes(Y4, -176, [-11, 0, 11]);
    join(p4, q1, 12); join(q1, q15, 12); join(q15, q2, 6);

    // ===== 5. floating platforms, one spring each: three lines of two, side by side
    const LX = [-12, 0, 12], pcol = ['red', 'yellow', 'blue'], P1 = -199, P2 = -221, S6a = -236.8, S6b = -288;
    const r1 = LX.map((x) => N(x, Y5[0], P1 + 2.4, { r: 1.8 })), r2 = LX.map((x) => N(x, Y5[1], P2 + 2.4, { r: 1.8 }));
    const p6 = lanes(Y6, -245, [-11, 0, 11]);
    LX.forEach((x, k) => {
      const lo0 = this.bigSpring(L, x, -179.2, Y4, 22, pcol[k], { x, y: Y5[0], z: P1 + 2.4 }, 0.6); springTo(q2[k], lo0, r1[k]);
      this.floatPlat(L, x, Y5[0], P1, pcol[(k + 1) % 3]);
      const lo1 = this.bigSpring(L, x, P1 - 2.2, Y5[0], 22, pcol[(k + 2) % 3], { x, y: Y5[1], z: P2 + 2.4 }, 0.6); springTo(r1[k], lo1, r2[k]);
      this.floatPlat(L, x, Y5[1], P2, pcol[k]);
      const lo2 = this.bigSpring(L, x, P2 - 2.2, Y5[1], 22, pcol[(k + 1) % 3], { x: x * 0.92, y: Y6, z: -245 }, 1.2); springTo(r2[k], lo2, p6[k]);
    });
    L.checkpoint(0, Y5[0], P1 + 2, 12); L.checkpoint(0, Y5[1], P2 + 2, 12);

    // ===== 6. the hammer island: three big hammers swing across
    grassIsland(L, -16, 16, S6a, S6b, Y6);
    L.pendulum(-4.8, -256, Y6, 'z/Obstacle_Hammer', { ph: 0 }); L.pendulum(4.8, -267, Y6, 'z/Obstacle_Hammer', { ph: PI }); L.pendulum(-2.4, -278, Y6, 'z/Obstacle_Hammer', { ph: PI / 2 });
    for (const [x, z] of [[-13, -240], [13, -240], [-13.2, -262], [13.2, -272]]) tree(x, Y6, z, 2.3);
    flowerBed(L, -14, 14, S6a - 1, S6b + 1, Y6, 8);
    for (const z of [-250, -261, -272]) star(L, 0, Y6 + 1.1, z);
    L.checkpoint(0, Y6, -244, 18);
    const h1 = lanes(Y6, -261, [-9, 0, 9]), h15 = lanes(Y6, -272, [-9, 0, 9]), h2 = lanes(Y6, -283.5, [-7, 0, 7]);
    join(p6, h1, 12); join(h1, h15, 10); join(h15, h2, 10);

    // ===== 7. the trampoline park: rows of trampolines over the gap; each one bounces you on to the next
    const TX = [-7, 0, 7], TZ = [-291.4, -298, -304.6, -311.2, -317.8], S8a = -320, S8b = -364.8;
    const p8 = lanes(Y6, -326.4, [-7, 0, 7]);
    TX.forEach((x, k) => {
      let last = h2[k];
      TZ.forEach((z, j) => { this.trampoline(L, x, Y6, z, RAINBOW[(k * 2 + j) % RAINBOW.length]); const n = N(x, Y6, z, { r: 1.7 }); W2(last, n); last = n; });
      W2(last, p8[k]);
    });
    L.checkpoint(0, Y6, -286, 18);

    // ===== 8. the big-cross island: a spinning cross in the middle, bumpers round it; then the springs to the finish
    grassIsland(L, -16, 16, S8a, S8b, Y6);
    L.sweeper(0, -342, Y6, 7, 0.9, { cross: true });
    for (const [x, z] of [[-9.4, -335], [9.4, -335], [-9.4, -349], [9.4, -349]]) this.bumper(L, x, Y6, z, 1.4, bcol());
    for (const [x, z] of [[-13.5, -323], [13.5, -323], [-13.5, -362], [13.5, -362]]) tree(x, Y6, z, 2.2);
    flowerBed(L, -14, 14, S8a - 1, S8b + 1, Y6, 7);
    L.checkpoint(0, Y6, -326, 18);
    const u1 = lanes(Y6, -333, [-13, 0, 13]), u2 = lanes(Y6, -342, [-13, -3.4, 3.4, 13]), u3 = lanes(Y6, -351, [-13, 0, 13]), u4 = lanes(Y6, -356, [-7, 0, 7]);
    join(p8, u1, 9); join(u1, u2, 6); join(u2, u3, 6); join(u3, u4, 10);

    // ===== 9. the giant rainbow spring (and two big ones beside it): up through the ring in the sky to the finish island
    const GZ = -360.5, LZ = -413, fin0 = lanes(YF, LZ, [-6, 0, 6]);
    const g0 = this.giantSpring(L, 0, GZ, Y6, 32, { x: 0, y: YF, z: LZ }); springTo(u4[1], g0, fin0[1]);
    for (const sd of [-1, 1]) { const lo = this.bigSpring(L, sd * 8, GZ + 1, Y6, 30, sd < 0 ? 'red' : 'blue', { x: sd * 6, y: YF, z: LZ }, 1.2); springTo(u4[sd < 0 ? 0 : 2], lo, fin0[sd < 0 ? 0 : 2]); }
    { const tt = (32 + Math.sqrt(32 * 32 - 60 * (YF - Y6))) / 30, vz = (LZ - GZ) / tt, ta = 32 / 30, ry = Y6 + 32 * ta - 15 * ta * ta;
      this.skyRing(L, 0, ry + 1.0, GZ + vz * ta); }

    // ===== 10. the finish island: castle, flags, finish arch
    const FZ = -421, F0 = -404.8, F1 = -443.2;
    grassIsland(L, -16, 16, F0, F1, YF, 3);
    arch(L, 'signage_finish_wide', 0, YF, FZ, U);
    knSolid(L, 'mg-castle', 0, YF, FZ - 14.5, 0, 12);
    for (const x of [-14.4, 14.4]) for (const z of [F0 - 3, F1 + 3]) piece(L, 'flag_C_' + (z < FZ ? 'red' : 'yellow'), x, YF, z, x < 0 ? 0 : PI);
    flowerBed(L, -15, 15, F0 - 1, FZ - 1, YF, 8);
    L.checkpoint(0, YF, LZ, 18);
    const fin = N(0, YF, FZ - 3.5, { r: 3 }); nav.goal.add(fin);
    join(fin0, [fin], 12);

    this.finishZ = FZ; this.finishY = YF - 1.5; L.finishZ = this.finishZ; this.len = 16 - FZ;
    cloudsAround(L, { n: 36, near: 34, far: 110, z0: -480, z1: 60, y0: -10, y1: 60 });
    cloudsAround(L, { n: 22, near: 0, far: 60, z0: -460, z1: 40, y0: -40, y1: -22 });
    this.balloons(L, FZ);
    this.fly = [[0, 70, -480, 0, YF, -420], [40, 54, -350, 0, Y6, -330], [-40, 46, -260, 0, Y6, -265], [-36, 40, -205, 0, Y5[0], -205], [34, 26, -120, 0, Y1 + 4, -110], [30, 18, -60, 0, Y1, -70], [0, 12, 30, 0, 2, 0]];
    return L;
  },

  // a big spring pad (1.7x the normal one) aimed at a landing spot; `jit` moves the landing spot about a little all the
  // time, so people who go up one after another don't land on each other's heads
  bigSpring(L, x, z, y, vy, color, to, jit = 1) {
    const k = 1.7, o = piece(L, 'spring_pad_' + color, x, y - 1.0 * k, z, 0, U * k);
    const lo = { x, z, y, r: 2.0, vy, t: 0, usedAt: -9, aimSelf: true, to, jx: 0, jz: 0, onUse() { lo.t = 0.4; lo.usedAt = G.t ?? 0; } };
    const tt = (vy + Math.sqrt(Math.max(1, vy * vy - 60 * (to.y - y)))) / 30; lo.fx = (to.x - x) / tt; lo.fz = (to.z - z) / tt; lo.lock = Math.max(vy / 30 + 0.1, tt * 0.9);
    const ph = rand(0, 6);
    L.launchers.push(lo);
    // a glowing ring round it
    const col = { red: 0xff4d6d, yellow: 0xffd23f, green: 0x3fc96b, blue: 0x4d9bff }[color] ?? 0xffffff;
    const ring = new THREE.Mesh(new THREE.TorusGeometry(2.15, 0.16, 8, 36), new THREE.MeshStandardMaterial({ color: col, emissive: col, emissiveIntensity: 0.9, roughness: 0.4 }));
    ring.rotation.x = -PI / 2; ring.position.set(x, y + 0.06, z); L.root.add(ring);
    L.updaters.push((dt, tt2) => {
      lo.t = Math.max(0, lo.t - dt); o.scale.y = U * k * (1 + Math.sin(lo.t * 18) * lo.t * 1.4);
      ring.scale.setScalar(1 + Math.sin(tt2 * 4 + ph) * 0.06);
      lo.jx = Math.sin(tt2 * 1.3 + ph) * jit; lo.jz = Math.sin(tt2 * 1.9 + ph * 2) * jit * 0.7;
    });
    return lo;
  },
  // the giant rainbow spring: a fat coil of rainbow rings under a big white plate
  giantSpring(L, x, z, y, vy, to) {
    const g = new THREE.Group(); g.position.set(x, y, z); L.root.add(g);
    const coil = new THREE.Group(); g.add(coil);
    RAINBOW.forEach((c, i) => { const m = new THREE.Mesh(new THREE.TorusGeometry(2.1, 0.2, 10, 32), new THREE.MeshStandardMaterial({ color: c, roughness: 0.35, metalness: 0.1 })); m.rotation.x = -PI / 2; m.position.y = 0.3 + i * 0.13; m.castShadow = true; coil.add(m); });
    const plate = new THREE.Mesh(new THREE.CylinderGeometry(2.7, 2.7, 0.4, 36), new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.5 }));
    const top = new THREE.Mesh(new THREE.CircleGeometry(2.2, 36), new THREE.MeshStandardMaterial({ color: 0xff5fa2, emissive: 0xff5fa2, emissiveIntensity: 0.6, roughness: 0.4 }));
    top.rotation.x = -PI / 2; top.position.y = 0.21; plate.add(top); plate.position.y = 1.25; plate.castShadow = true; g.add(plate);
    const base = new THREE.Mesh(new THREE.CylinderGeometry(2.9, 3.1, 0.3, 36), new THREE.MeshStandardMaterial({ color: 0x7a6bff, roughness: 0.6 })); base.position.y = 0.15; g.add(base);
    // (nothing solid: it catches you as soon as you step onto the edge of the plate, and a solid core would stop you
    // dead in the air as you go up over it)
    const lo = { x, z, y: y + 0.3, r: 2.9, vy, t: 0, usedAt: -9, gap: 0.5, aimSelf: true, to, jx: 0, jz: 0, onUse() { lo.t = 0.5; lo.usedAt = G.t ?? 0; fx.burst(V(x, y + 1.8, z), 0xffffff, 26, 9); } };
    const tt = (vy + Math.sqrt(Math.max(1, vy * vy - 60 * (to.y - y)))) / 30; lo.lock = tt * 0.92;
    L.launchers.push(lo);
    L.updaters.push((dt, t2) => {
      lo.t = Math.max(0, lo.t - dt); const s = 1 - Math.sin(lo.t * 16) * lo.t * 0.9;
      coil.scale.y = s; plate.position.y = 1.25 * s; top.material.emissiveIntensity = 0.5 + Math.sin(t2 * 5) * 0.3;
      lo.jx = Math.sin(t2 * 1.4) * 0.9; lo.jz = Math.sin(t2 * 2.1) * 0.6;
    });
    return lo;
  },
  // a round pinball bumper: touch it and it throws you away from it
  bumper(L, x, y, z, R, col, slide = null) {
    const g = new THREE.Group(); g.position.set(x, y, z); L.root.add(g);
    const side = new THREE.Mesh(new THREE.CylinderGeometry(R, R * 1.08, 1.5, 32, 1, true), new THREE.MeshStandardMaterial({ map: bumpTex(col), roughness: 0.45 }));
    side.position.y = 0.75; side.castShadow = true; g.add(side);
    const cap = new THREE.Mesh(new THREE.SphereGeometry(R, 32, 10, 0, PI * 2, 0, PI / 2), new THREE.MeshStandardMaterial({ color: col, emissive: col, emissiveIntensity: 0.35, roughness: 0.35 }));
    cap.scale.y = 0.35; cap.position.y = 1.5; cap.castShadow = true; g.add(cap);
    const ring = new THREE.Mesh(new THREE.TorusGeometry(R * 1.02, 0.13, 8, 32), new THREE.MeshStandardMaterial({ color: 0xffe14d, emissive: 0xffd23f, emissiveIntensity: 0.8 }));
    ring.rotation.x = -PI / 2; ring.position.y = 1.5; g.add(ring);
    const bm = { x, y, z, R, g, ring, t: 0 }; this.bumpers.push(bm);
    if (slide) { // this one slides from side to side
      const body = L.kin(new CANNON.Cylinder(R, R, 1.9, 16), x, y + 0.95, z, 'mover');
      L.updaters.push((dt, tt) => { const off = Math.sin(tt * slide.sp + slide.ph) * slide.amp; bm.x = x + off; g.position.x = bm.x; body.position.x = bm.x; body.velocity.set(Math.cos(tt * slide.sp + slide.ph) * slide.amp * slide.sp, 0, 0); });
    } else {
      const b = new CANNON.Body({ type: CANNON.Body.STATIC, mass: 0, material: matGround, collisionFilterGroup: G_STATIC, collisionFilterMask: -1 });
      b.addShape(new CANNON.Cylinder(R, R, 1.9, 16)); b.position.set(x, y + 0.95, z); world.addBody(b); L.bodies.push(b);
    }
    L.updaters.push((dt) => { bm.t = Math.max(0, bm.t - dt); const s = 1 + Math.sin(bm.t * 30) * bm.t * 0.8; g.scale.set(s, 1, s); ring.material.emissiveIntensity = 0.8 + bm.t * 6; });
  },
  // a bouncy mushroom: a spotty cap on a long stem, with a lump of rock at the bottom; it throws you at `to`
  mushroom(L, x, top, z, r, col, to, stem) {
    const g = new THREE.Group(); g.position.set(x, top, z); L.root.add(g);
    const cap = new THREE.Mesh(new THREE.SphereGeometry(r, 32, 12, 0, PI * 2, 0, PI / 2), new THREE.MeshStandardMaterial({ map: capTex(col), roughness: 0.6 }));
    cap.scale.y = 0.42; cap.position.y = -0.8; cap.castShadow = true; g.add(cap);
    const under = new THREE.Mesh(new THREE.CircleGeometry(r, 32), new THREE.MeshStandardMaterial({ color: 0xffe9c8, roughness: 0.9 }));
    under.rotation.x = PI / 2; under.position.y = -0.8; g.add(under);
    const st = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.75, stem, 14), new THREE.MeshStandardMaterial({ color: 0xfff1dc, roughness: 0.85 }));
    st.position.y = -0.8 - stem / 2; st.castShadow = true; g.add(st);
    kn(L, 'pf-rocks', x, top - 0.8 - stem - 0.6, z, rand(0, 6), 2.2).rotation.x = PI;
    const b = new CANNON.Body({ type: CANNON.Body.STATIC, mass: 0, material: matGround, collisionFilterGroup: G_STATIC, collisionFilterMask: -1 });
    b.addShape(new CANNON.Cylinder(r * 0.9, r * 0.9, 0.5, 16)); b.position.set(x, top - 0.25, z); world.addBody(b); L.bodies.push(b);
    const vy = 16.5, lo = { x, z, y: top, r: r * 0.95, vy, t: 0, usedAt: -9, gap: 0.45, aimSelf: true, to, onUse() { lo.t = 0.4; lo.usedAt = G.t ?? 0; if (G.player && Math.hypot(G.player.pos.x - x, G.player.pos.z - z) < 3) sfx.boing(); } };
    const tt = (vy + Math.sqrt(Math.max(1, vy * vy - 60 * (to.y - top)))) / 30; lo.lock = tt * 0.88;
    L.launchers.push(lo);
    L.updaters.push((dt) => { lo.t = Math.max(0, lo.t - dt); const k = Math.sin(lo.t * 22) * lo.t; cap.scale.set(1 + k * 0.35, 0.42 * (1 - k * 0.9), 1 + k * 0.35); });
    return lo;
  },
  // a trampoline: a round stretchy mat in a coloured frame, on legs over a lump of rock; it bounces you on forwards
  trampoline(L, x, top, z, col) {
    const g = new THREE.Group(); g.position.set(x, top, z); L.root.add(g); const R = 2.3;
    const frame = new THREE.Mesh(new THREE.TorusGeometry(R, 0.24, 10, 40), new THREE.MeshStandardMaterial({ color: col, roughness: 0.4 }));
    frame.rotation.x = -PI / 2; frame.position.y = -0.1; frame.castShadow = true; g.add(frame);
    const mat = new THREE.Mesh(new THREE.CircleGeometry(R - 0.1, 40), new THREE.MeshStandardMaterial({ map: this.matTex ||= canvasTex(128, 128, (c, w, h) => {
      c.fillStyle = '#2b2f6b'; c.fillRect(0, 0, w, h); c.strokeStyle = '#ffffff'; c.lineWidth = 5; c.beginPath(); c.arc(64, 64, 40, 0, PI * 2); c.stroke();
      c.fillStyle = '#ffd23f'; c.beginPath(); for (let i = 0; i < 10; i++) { const a = -PI / 2 + i * PI / 5, rr = i % 2 ? 9 : 22; c.lineTo(64 + Math.cos(a) * rr, 64 + Math.sin(a) * rr); } c.fill();
    }), roughness: 0.7 }));
    mat.rotation.x = -PI / 2; mat.position.y = -0.14; g.add(mat);
    const skirt = new THREE.Mesh(new THREE.CylinderGeometry(R, R * 0.9, 0.7, 40, 1, true), new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.6, side: THREE.DoubleSide }));
    skirt.position.y = -0.45; g.add(skirt);
    for (let k = 0; k < 4; k++) { const a = k * PI / 2 + PI / 4, leg = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.12, 2.4, 6), new THREE.MeshStandardMaterial({ color: col, roughness: 0.5 })); leg.position.set(Math.cos(a) * (R - 0.4), -1.6, Math.sin(a) * (R - 0.4)); g.add(leg); }
    kn(L, 'pf-rocks', x, top - 3.4, z, rand(0, 6), 2.0).rotation.x = PI;
    const b = new CANNON.Body({ type: CANNON.Body.STATIC, mass: 0, material: matGround, collisionFilterGroup: G_STATIC, collisionFilterMask: -1 });
    b.addShape(new CANNON.Cylinder(R, R, 0.4, 16)); b.position.set(x, top - 0.2, z); world.addBody(b); L.bodies.push(b);
    const lo = { x, z, y: top, r: R - 0.15, vy: 14, fx: 0, fz: -7.1, lock: 0.45, t: 0, onUse() { lo.t = 0.4; if (G.player && Math.hypot(G.player.pos.x - x, G.player.pos.z - z) < 3) sfx.boing(); } };
    L.launchers.push(lo);
    L.updaters.push((dt) => { lo.t = Math.max(0, lo.t - dt); const k = Math.sin(lo.t * 20) * lo.t; mat.position.y = -0.14 - k * 0.6; frame.scale.setScalar(1 + k * 0.08); });
  },
  // a small floating platform (6x6 KayKit tile) with rocks hanging under it
  floatPlat(L, x, top, z, color) {
    piece(L, `platform_6x6x2_${color}`, x, top - 2 * U, z);
    L.box(x, top - U, z, 3 * U, U, 3 * U);
    kn(L, 'pf-rocks', x + rand(-1, 1), top - 2 * U - 1.4, z + rand(-1, 1), rand(0, 6), 3).rotation.x = PI;
  },
  underRocks(L, cx, y, cz, hx, hz, n) { for (let k = 0; k < n; k++) kn(L, 'pf-rocks', cx + rand(-hx, hx), y - 1.2, cz + rand(-hz, hz), rand(0, 6), rand(2.6, 3.6)).rotation.x = PI; },
  // a big rainbow ring floating in the sky
  skyRing(L, x, y, z) {
    const g = new THREE.Group(); g.position.set(x, y, z); L.root.add(g);
    RAINBOW.forEach((c, i) => { const m = new THREE.Mesh(new THREE.TorusGeometry(5.2 - i * 0.32, 0.17, 8, 56), new THREE.MeshStandardMaterial({ color: c, emissive: c, emissiveIntensity: 0.55, roughness: 0.4 })); g.add(m); });
    L.updaters.push((dt, tt) => { g.rotation.z = Math.sin(tt * 0.6) * 0.15; g.scale.setScalar(1 + Math.sin(tt * 2.2) * 0.03); });
  },
  // party balloons floating round the arena (decoration)
  balloons(L, end) {
    const geo = new THREE.SphereGeometry(1, 16, 12), mats = RAINBOW.map((c) => new THREE.MeshStandardMaterial({ color: c, roughness: 0.3, metalness: 0.05 }));
    const list = [];
    for (let k = 0; k < 34; k++) {
      const z = rand(end - 20, 10), x = pick([-1, 1]) * rand(22, 40), y = rand(-4, 20) + (z / end) * YF;
      const m = new THREE.Mesh(geo, mats[k % mats.length]); m.scale.set(1.3, 1.6, 1.3); m.position.set(x, y, z); L.root.add(m);
      const str = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 3.5, 4), new THREE.MeshBasicMaterial({ color: 0xffffff })); str.position.y = -3.4; m.add(str);
      list.push({ m, y, ph: rand(0, 6) });
    }
    L.updaters.push((dt, tt) => { for (const b of list) { b.m.position.y = b.y + Math.sin(tt * 0.8 + b.ph) * 1.2; b.m.rotation.z = Math.sin(tt * 0.7 + b.ph) * 0.12; } });
  },
  spawn(i) { const row = Math.floor(i / 6), col = i % 6; return { x: -9 + col * 3.6 + (row % 2) * 1.8, y: 0, z: 13 - row * 2.4 }; },
  onFall(r) {
    respawnAtCheckpoint(r);
    if (r.isPlayer) toast(t('Checkpoint'));
  },
  target(r, dt) { return this.nav.steer(r, dt, { noise: 0.5, replan: 3 }); },
  update(dt) {
    this.rt += dt;
    for (const r of G.runners) {
      if (r.out) continue;
      if (r.grounded && (r.bestZ == null || r.pos.z < r.bestZ - 0.01)) { r.bestZ = r.pos.z; r.bestY = r.pos.y; }
      if (!r.finished && r.pos.z < this.finishZ && r.pos.y > this.finishY) G.finish(r);
      if (r.isRemote) continue; // (someone playing on another device falls and bounces on their own screen)
      if (!r.finished && r.pos.y < (r.bestY ?? 0) - 12) { this.onFall(r); continue; }
      // bumpers: bounce away from them
      if (r.finished || (r.bumpCd ?? 0) > this.rt) continue;
      for (const bm of this.bumpers) {
        const dx = r.pos.x - bm.x, dz = r.pos.z - bm.z, d = Math.hypot(dx, dz);
        if (d > bm.R + 0.72 || r.pos.y > bm.y + 2.0 || r.pos.y < bm.y - 0.5) continue;
        const v = r.body.velocity, nx = dx / (d || 1), nz = dz / (d || 1);
        v.x = nx * 12.5; v.z = nz * 12.5; v.y = Math.max(v.y, 5.5); r.grounded = false; r.launchT = 0.32; r.bumpCd = this.rt + 0.35;
        bm.t = 0.3; fx.burst(V(bm.x + nx * bm.R, bm.y + 1.0, bm.z + nz * bm.R), 0xffe14d, 10, 5);
        if (isLocal(r)) { sfx.boing(); G.shake = Math.max(G.shake || 0, 0.2); }
        if (r.ai?.nav) r.ai.nav.t = Math.min(r.ai.nav.t, 0.25);
        break;
      }
    }
  },
  progress(r) { return clamp((16 - r.pos.z) / this.len, 0, 1); },
};

Object.assign(MODES, { bounce });
MODE_LIST.push(bounce);
