// Tangled Pipes (fantasy race, no rush): five floating islands in a row. At the front of each island there is a row
// of pipe mouths, and the pipes all climb up and get tangled together over the gap. Only one of them goes on to the
// next island; the others drop you into a soft ball pit below, where a spring throws you back up to try again.
// Follow the pipes with your eyes and pick the right one! The pipes are tangled differently in every game.
import { THREE, G, V, PI, rand, pick, clamp, fx, sfx, toast } from './core.js';
import { t } from './i18n.js';
import { Level } from './level.js';
import { MODES, MODE_LIST } from './modes.js';
import { U, fantasyReady, fantasyLoad, railing, arch, star, kn, knSolid, solid, springPad, curvePipe, rideTick, rideCleanup, cloudsAround, seaAt, isLocal, grassIsland, flowerBed } from './fantasy.js';

const W = 16, GAP = 28.8, DEPTH = 25.6, PIT = -10;
const NS = [3, 4, 5, 5, 6]; // pipes per stage
const COLS = ['red', 'yellow', 'blue', 'green', 0xa96bff, 0xff8a2a];
const shuffle = (a) => { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };

const pipenet = {
  id: 'pipenet', name: t('Tangled Pipes'), short: t('Race'), kind: 'race', icon: 'flag', fantasy: true,
  desc: t('Lots of tangled pipes and only one goes on. Follow them with your eyes and pick the right one!'), weapons: t('Freeze + Push'),
  ready: fantasyReady, preload: () => fantasyLoad(), raceTime: 300,
  build() {
    const L = new Level({ killY: -24, pickupPool: [{ id: 'freeze', w: 1 }, { id: 'push', w: 1 }] }); G.level = L;
    this.tubes = []; this.hoops = []; this.slides = []; this.pads = []; this.rt = 0; this.stages = []; this.plats = [];
    seaAt(L, -48);
    // the islands: z0 is the back edge, z1 the front edge
    let z = 12.8;
    for (let k = 0; k <= NS.length; k++) {
      const d = k === NS.length ? 38.4 : DEPTH, P = { z0: z, z1: z - d };
      this.plats.push(P); z -= d + GAP;
      grassIsland(L, -W, W, P.z0, P.z1, 0, 2);
      flowerBed(L, -W + 1, W - 1, P.z0 - 1, P.z1 + 4, 0, 7);
      for (const [x, zz] of [[-W + 2.4, P.z0 - 2.4], [W - 2.4, P.z0 - 2.4]]) knSolid(L, pick(['pf-tree', 'pf-tree-pine']), x, 0, zz, rand(0, 6), 2.3);
      for (const s of [-1, 1]) railing(L, s * W, P.z0, s * W, P.z1, 0, ['red', 'yellow', 'green', 'blue'][k % 4]);
      railing(L, -W, P.z0, W, P.z0, 0, ['red', 'yellow', 'green', 'blue'][k % 4]);
      L.checkpoint(0, 0, P.z0 - 4, 26);
      if (k > 0 && k < NS.length) for (const x of [-8, 8]) star(L, x, 1.1, P.z0 - 9);
    }
    // the pipes of each stage
    const ballList = [];
    NS.forEach((N, k) => this.buildStage(L, k, N, ballList));
    // the soft balls in the pits
    const bm = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(0.62, 1), new THREE.MeshStandardMaterial({ roughness: 0.45 }), ballList.length);
    const pal = [0xff5a6e, 0xffd23f, 0x4be37a, 0x6fb0ff, 0xc58cff, 0xff9f40, 0xffffff], m4 = new THREE.Matrix4(), col = new THREE.Color();
    ballList.forEach((b, i) => { m4.makeTranslation(b.x, b.y, b.z); bm.setMatrixAt(i, m4); bm.setColorAt(i, col.set(pick(pal))); });
    bm.receiveShadow = true; L.root.add(bm);
    // the finish island
    const F = this.plats[NS.length];
    arch(L, 'signage_finish_wide', 0, 0, F.z0 - 9.6, U);
    knSolid(L, 'mg-castle', 0, 0, F.z1 + 10, 0, 13);
    railing(L, -W, F.z1, W, F.z1, 0, 'red');
    for (const x of [-W + 1.6, W - 1.6]) solid(L, 'flag_C_' + (x < 0 ? 'red' : 'yellow'), x, 0, F.z0 - 4, x < 0 ? 0 : PI);
    this.finishZ = F.z0 - 9.6; L.finishZ = this.finishZ; this.len = 12.8 - this.finishZ;
    cloudsAround(L, { n: 30, near: 40, far: 120, z0: F.z1 - 60, z1: 70, y0: -30, y1: 40 });
    this.fly = [[0, 46, F.z1 - 50, 0, 8, F.z1 + 20], [46, 30, -150, 0, 10, -150], [0, 16, 34, 0, 8, -20]];
    return L;
  },
  buildStage(L, k, N, ballList) {
    const P = this.plats[k], Q = this.plats[k + 1], zf = P.z1, zn = Q.z0;
    const xm = [...Array(N)].map((_, i) => -W + (i + 0.5) * 2 * W / N), band = [...Array(N)].map((_, j) => (N > 1 ? -12 + j * 24 / (N - 1) : 0));
    const lv = shuffle([...Array(N).keys()]), p1 = shuffle([...Array(N).keys()]), p2 = shuffle([...Array(N).keys()]);
    const right = Math.floor(rand(0, N)), xe = rand(-8, 8);
    const cols = k >= 3 ? shuffle([...COLS.slice(0, N - 1), COLS[0]]) : shuffle(COLS.slice(0, N));
    const dives = { '-1': [-19, -22.5, -26], 1: [-19, -22.5, -26] };
    const st = { k, N, right, pipes: [], pads: [] };
    for (let i = 0; i < N; i++) {
      const y = 6 + lv[i] * 3.2, x = xm[i];
      const pts = [V(x, 1.6, zf + 1.0), V(x, 1.8, zf - 0.6), V(x, 3.6, zf - 2.2), V(x, y - 1.2, zf - 4.2 - lv[i] * 0.5), V(x, y, zf - 6.5 - lv[i] * 0.5), V(band[p1[i]], y, zf - 12), V(band[p2[i]], y, zf - 18)];
      if (i === right) pts.push(V(xe, y, zf - 23), V(xe, y * 0.55 + 1, zn + 4), V(xe, 1.7, zn - 0.5), V(xe, 1.6, zn - 2.5));
      else { const s = band[p2[i]] < 0 ? -1 : 1, zd = zf + (dives[s].shift() ?? -26); pts.push(V(s * 20, y, zd), V(s * 21.6, y - 4, zd - 0.6), V(s * 22, -1, zd - 0.8), V(s * 22, -3.4, zd - 0.8)); }
      const net = curvePipe(L, this, cols[i], pts, { noBody: true, speed: 21, push: V(0, 0, -4) });
      if (i === right) L.box(xe, 1.6, zn - 1.2, 1.5, 1.5, 1.4);
      // a red cross over the mouth, shown to you once you know that pipe is a wrong one
      const X = new THREE.Group(), xm2 = new THREE.MeshStandardMaterial({ color: 0xff3b3b, emissive: 0xff3b3b, emissiveIntensity: 0.5 });
      for (const a of [PI / 4, -PI / 4]) { const bar = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.45, 0.3), xm2); bar.rotation.z = a; X.add(bar); }
      X.position.set(x, 4.4, zf + 1.2); X.visible = false; L.root.add(X);
      net.onExit = (r) => {
        if (i === right) { if (isLocal(r)) { toast(t('Right pipe!')); sfx.coin?.(); } return; }
        if (r.ai) { (r.ai.bad[k] ||= new Set()).add(i); r.ai.pick[k] = null; }
        if (isLocal(r)) { toast(t('Wrong pipe! Try another one')); X.visible = true; }
      };
      st.pipes.push({ net, x, i });
    }
    // the front rail with gaps only where the pipe mouths are
    const edges = [-W, ...xm.flatMap((x) => [x - 1.6, x + 1.6]), W];
    for (let e = 0; e < edges.length; e += 2) if (edges[e + 1] - edges[e] > 0.3) railing(L, edges[e], zf + 0.4, edges[e + 1], zf + 0.4, 0, 'blue');
    // the ball pit under the gap, with walls round it and two springs back up
    const zc = (zf + zn) / 2, hz = (zf - zn) / 2 - 0.8;
    L.box(0, PIT - 1, zc, 25.6, 1, hz);
    const floor = new THREE.Mesh(new THREE.BoxGeometry(51.2, 2, hz * 2), new THREE.MeshStandardMaterial({ color: 0xbfe6ff, roughness: 0.8 })); floor.position.set(0, PIT - 1, zc); L.root.add(floor);
    for (const s of [-1, 1]) { railing(L, s * 25.6, zf - 0.8, s * 25.6, zn + 0.8, PIT, 'yellow'); L.box(s * 25.6, PIT + 2.5, zc, 0.3, 2.5, hz); }
    for (const zz of [zf - 0.8, zn + 0.8]) { railing(L, -25.6, zz, 25.6, zz, PIT, 'yellow'); L.box(0, PIT + 2.5, zz, 25.6, 2.5, 0.3); }
    for (let x = -24.6; x <= 24.6; x += 1.25) for (let zz = zf - 1.6; zz > zn + 1.6; zz -= 1.25) { if (Math.abs(x) < 9 && Math.abs(zz - zc) < 3.2) continue; ballList.push({ x: x + rand(-0.2, 0.2), y: PIT + rand(-0.15, 0.2), z: zz + rand(-0.2, 0.2) }); }
    for (const x of [-6, 6]) st.pads.push(springPad(L, x, zc, PIT, 30, x < 0 ? 'red' : 'blue', { x: x * 0.6, y: 0, z: zf + 8 }));
    this.stages.push(st);
  },
  platAt(z) { for (let k = 0; k < this.plats.length; k++) { const P = this.plats[k]; if (z <= P.z0 + 4 && z >= P.z1 - GAP / 2) return k; } return this.plats.length - 1; },
  spawn(i) { const row = Math.floor(i / 8), col = i % 8; return { x: -14 + col * 4 + (row % 2) * 2, y: 0, z: 9 - row * 2.6 }; },
  onFall(r) {
    const L = G.level; let cp = L.checkpoints[0];
    for (const c of L.checkpoints) if (r.bestZ != null && r.bestZ < c.z + 1) cp = c;
    fx.burst(V(r.pos.x, r.pos.y, r.pos.z), 0xffffff, 12, 5);
    r.reset(cp.x + rand(-6, 6), 3, cp.z + rand(-1, 1)); if (r.ai) r.ai.pick = {};
    if (r.isPlayer) toast(t('Checkpoint'));
  },
  // bots: walk up to a pipe they have not tried yet (the good ones sometimes follow it with their eyes and pick the
  // right one), remember the wrong ones, and in the ball pit walk to the nearest spring
  target(r, dt) {
    const p = r.pos, ai = r.ai; ai.bad ||= {}; ai.pick ||= {};
    if (p.y < PIT + 4) {
      // the pit I am in: the gap after island k
      let st = this.stages[0]; for (const q of this.stages) if (p.z <= this.plats[q.k].z1 + 1) st = q;
      let best = st.pads[0], bd = 1e9; for (const lo of st.pads) { const d = Math.hypot(lo.x - p.x, lo.z - p.z); if (d < bd) { bd = d; best = lo; } }
      return { x: best.x, z: best.z, near: 0.1, noJump: true };
    }
    const k = this.platAt(p.z);
    if (k >= this.stages.length) return { x: 0, z: this.finishZ - 8, noJump: true };
    const st = this.stages[k], bad = (ai.bad[k] ||= new Set());
    let i = ai.pick[k];
    if (i == null || bad.has(i)) {
      const cands = st.pipes.map((q) => q.i).filter((j) => !bad.has(j));
      i = cands.includes(st.right) && Math.random() < 0.12 + 0.3 * ai.skill ? st.right : pick(cands.length ? cands : [st.right]);
      ai.pick[k] = i; ai.wait = rand(0.3, 1.6) * (1.3 - ai.skill);
    }
    if ((ai.wait -= dt) > 0) return { x: p.x, z: p.z, stop: true };
    const m = st.pipes[i].net.mouth;
    if (Math.abs(p.x - m.x) > 0.8 || p.z < m.z + 0.2) return { x: m.x, z: m.z + 3.4, near: 0.3, noJump: true };
    return { x: m.x, z: m.z - 1.5, near: 0.1, noJump: true };
  },
  update(dt) {
    for (const r of G.runners) {
      if (r.out) continue;
      if (r.grounded && r.pos.y > -3 && (r.bestZ == null || r.pos.z < r.bestZ - 0.01)) r.bestZ = r.pos.z;
      if (!r.finished && r.pos.z < this.finishZ && r.pos.y > -2) G.finish(r);
    }
    rideTick(this, dt);
  },
  progress(r) { return clamp((12.8 - r.pos.z) / this.len, 0, 1); },
  cleanup() { rideCleanup(); },
};

Object.assign(MODES, { pipenet });
MODE_LIST.push(pipenet);
