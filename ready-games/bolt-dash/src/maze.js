// The Big Maze (fantasy race): a maze of KayKit walls; the first ones out win. Some dead ends are not dead:
// a pipe there carries you over the walls to somewhere else, or a magic symbol sends you to its twin.
// A trail of stars shows the way for those who look for it. Every round the maze is new.
import { G, V, PI, rand, pick, clamp, fx, sfx, toast } from './core.js';
import { t } from './i18n.js';
import { Level } from './level.js';
import { MODES, MODE_LIST } from './modes.js';
import { U, fantasyReady, fantasyLoad, piece, solid, slab, railing, star, arch, kn, knSolid, curvePipe, padPair, rideTick, rideCleanup, Nav, cloudsAround } from './fantasy.js';

const C = 4 * U, NX = 13, NZ = 18, X0 = -NX * C / 2, TOPZ = -NZ * C, WALL_H = 2 * U;
const cx = (i) => X0 + (i + 0.5) * C, cz = (j) => -(j + 0.5) * C;
const BAND = [...Array(NZ)].map((_, j) => (j < 6 ? 'blue' : j < 12 ? 'green' : 'red')), GATES = [1, 6, 11];
// directions: 0 north (-z), 1 east (+x), 2 south (+z), 3 west (-x)
const DI = [0, 1, 0, -1], DJ = [1, 0, -1, 0], DX = [0, 1, 0, -1], DZ = [-1, 0, 1, 0];

function bfs(mz, from) {
  const dist = new Int32Array(NX * NZ).fill(-1), q = [from]; dist[from] = 0;
  for (let h = 0; h < q.length; h++) { const k = q[h], i = k % NX, j = Math.floor(k / NX); for (let d = 0; d < 4; d++) { const a = i + DI[d], b = j + DJ[d]; if (mz.inside(a, b) && mz.isOpen(i, j, d) && dist[b * NX + a] < 0) { dist[b * NX + a] = dist[k] + 1; q.push(b * NX + a); } } }
  return dist;
}
function makeMaze() {
  // hw[j][i]: wall on the line z = -j*C over column i (j = 0 south edge .. NZ north edge)
  // vw[i][j]: wall on the line x = X0 + i*C over row j (i = 0 west edge .. NX east edge)
  const hw = [...Array(NZ + 1)].map(() => Array(NX).fill(true)), vw = [...Array(NX + 1)].map(() => Array(NZ).fill(true));
  const isOpen = (i, j, d) => (d === 0 ? !hw[j + 1][i] : d === 2 ? !hw[j][i] : d === 1 ? !vw[i + 1][j] : !vw[i][j]);
  const setOpen = (i, j, d) => { if (d === 0) hw[j + 1][i] = false; else if (d === 2) hw[j][i] = false; else if (d === 1) vw[i + 1][j] = false; else vw[i][j] = false; };
  const inside = (i, j) => i >= 0 && i < NX && j >= 0 && j < NZ;
  // a spanning tree by depth-first carving (long winding corridors)
  const seen = new Uint8Array(NX * NZ), stack = [[Math.floor(rand(0, NX)), 0]]; seen[stack[0][1] * NX + stack[0][0]] = 1;
  while (stack.length) {
    const [i, j] = stack[stack.length - 1], opts = [];
    for (let d = 0; d < 4; d++) { const a = i + DI[d], b = j + DJ[d]; if (inside(a, b) && !seen[b * NX + a]) opts.push(d); }
    if (!opts.length) { stack.pop(); continue; }
    const d = pick(opts), a = i + DI[d], b = j + DJ[d]; setOpen(i, j, d); seen[b * NX + a] = 1; stack.push([a, b]);
  }
  const deg = (i, j) => { let n = 0; for (let d = 0; d < 4; d++) if (inside(i + DI[d], j + DJ[d]) && isOpen(i, j, d)) n++; return n; };
  const openDir = (i, j) => { for (let d = 0; d < 4; d++) if (inside(i + DI[d], j + DJ[d]) && isOpen(i, j, d)) return d; return -1; };
  return { hw, vw, isOpen, setOpen, inside, deg, openDir };
}

const maze = {
  id: 'bigmaze', name: t('The Big Maze'), short: t('Race'), kind: 'race', icon: 'flag', fantasy: true,
  desc: t('Find the way out first! Dead ends hide pipes and magic symbols that take you somewhere else'), weapons: t('Freeze + Push'),
  camDist: 6.2, camPitch: 0.74, camOver: WALL_H + 0.9, raceTime: 260,
  ready: fantasyReady, preload: () => fantasyLoad(),
  build() {
    const L = new Level({ killY: -12, pickupPool: [{ id: 'freeze', w: 1 }, { id: 'push', w: 1 }] }); G.level = L;
    this.tubes = []; this.hoops = []; this.slides = []; this.pads = []; this.rt = 0;
    // make a few mazes and keep the one whose way out is the longest walk
    let best = null;
    for (let c = 0; c < 8; c++) {
      const mz = makeMaze();
      for (const i of GATES) mz.hw[0][i] = false;
      const ex = Math.floor(rand(2, NX - 2)); mz.hw[NZ][ex] = false;
      // a few extra openings make loops, so there is more than one way (dead ends stay dead ends)
      let loops = 0;
      for (let n = 0; n < 400 && loops < 7; n++) {
        const i = Math.floor(rand(0, NX)), j = Math.floor(rand(1, NZ - 1)), d = pick([0, 1]), a2 = i + DI[d], b2 = j + DJ[d];
        if (!mz.inside(a2, b2) || mz.isOpen(i, j, d) || mz.deg(i, j) < 2 || mz.deg(a2, b2) < 2) continue;
        mz.setOpen(i, j, d); loops++;
      }
      const dist = bfs(mz, (NZ - 1) * NX + ex), score = Math.min(...GATES.map((i) => dist[i]));
      if (!best || score > best.score) best = { mz, ex, dist, score };
    }
    const { mz, ex, dist } = best; this.mz = mz; this.ex = ex; this.dist = dist; this.maxD = Math.max(...dist) + 2;
    // dead ends (not in the first or last row) get the pipes and the magic symbols; each one saves only part of the walk
    const dead = [];
    for (let j = 1; j < NZ - 1; j++) for (let i = 0; i < NX; i++) if (mz.deg(i, j) === 1) dead.push({ i, j, d: mz.openDir(i, j), D: dist[j * NX + i] });
    const used = new Set(), key = (c) => c.j * NX + c.i, near = (c) => [...used].some((k) => Math.abs((k % NX) - c.i) + Math.abs(Math.floor(k / NX) - c.j) < 3);
    const pairUp = (g0, g1) => {
      for (const A of dead.filter((c) => !used.has(key(c)) && !near(c)).sort(() => Math.random() - 0.5)) {
        const Bs = dead.filter((c) => c !== A && !used.has(key(c)) && !near(c) && A.D - c.D >= g0 && A.D - c.D <= g1 && Math.abs(c.i - A.i) + Math.abs(c.j - A.j) > 4);
        if (Bs.length) { const B = pick(Bs); used.add(key(A)); used.add(key(B)); return [A, B]; }
      }
      return null;
    };
    const pipePairs = [pairUp(6, 16), pairUp(5, 14), pairUp(-18, -6), pairUp(4, 12)].filter(Boolean), padPairs = [pairUp(3, 10), pairUp(3, 9), pairUp(-4, 4), pairUp(2, 8)].filter(Boolean);
    this.round = rand(0, 1e9);
    this.buildWorld(L, mz, ex);
    this.buildNav(mz, ex, pipePairs, padPairs, L);
    // the trail of stars along the shortest way from the middle entrance
    const path = this.walkPath(mz, GATES[1], ex);
    path.forEach((k, n) => { if (n % 3 === 1) star(L, cx(k % NX), 1.1, cz(Math.floor(k / NX))); });
    // power-up boxes in some corridor cells
    const free = []; for (let j = 2; j < NZ - 1; j++) for (let i = 0; i < NX; i++) if (!used.has(j * NX + i) && mz.deg(i, j) >= 2) free.push([i, j]);
    for (let n = 0; n < 5 && free.length; n++) { const [i, j] = free.splice(Math.floor(rand(0, free.length)), 1)[0]; L.pickup(cx(i), 0, cz(j)); }
    L.checkpoint(0, 0, 8, 30);
    this.finishZ = TOPZ - 1.4; L.finishZ = this.finishZ;
    this.fly = [[cx(ex), 64, TOPZ - 46, 0, 0, TOPZ / 2], [-52, 44, TOPZ / 2, 0, 0, TOPZ / 2 + 6], [0, 20, 34, 0, 1, 0]];
    return L;
  },
  buildWorld(L, mz, ex) {
    const W = NX * C / 2;
    // the floor of the maze: big tiles, a different colour every few rows
    slab(L, -W, W, 0, TOPZ, 0, { n: 4, pick: (i, j) => ((i + j) % 2 ? 'yellow' : j < 4 ? 'blue' : j < 8 ? 'green' : 'red') });
    // walls: a post at every corner, a wall between posts
    const walls = {}, posts = [], add = (col, o) => (walls[col] ||= []).push(o);
    for (let j = 0; j <= NZ; j++) for (let i = 0; i < NX; i++) if (mz.hw[j][i]) add(BAND[Math.min(j, NZ - 1)], { x: cx(i), y: 0, z: -j * C, s: U });
    for (let i = 0; i <= NX; i++) for (let j = 0; j < NZ; j++) if (mz.vw[i][j]) add(BAND[j], { x: X0 + i * C, y: 0, z: cz(j), ry: PI / 2, s: U });
    for (const col in walls) L.inst(`kk/barrier_3x1x2_${col}`, walls[col]);
    for (let j = 0; j <= NZ; j++) for (let i = 0; i <= NX; i++) posts.push({ x: X0 + i * C, y: 0, z: -j * C, s: U });
    L.inst('kk/barrier_1x1x2_yellow', posts);
    // colliders: one long box for each straight run of walls (posts included)
    const H = WALL_H / 2;
    for (let j = 0; j <= NZ; j++) {
      let i = 0;
      while (i < NX) { if (!mz.hw[j][i]) { i++; continue; } let e = i; while (e + 1 < NX && mz.hw[j][e + 1]) e++; L.box((X0 + i * C + X0 + (e + 1) * C) / 2, H, -j * C, (e + 1 - i) * C / 2 + 0.8, H, 0.8); i = e + 1; }
    }
    for (let i = 0; i <= NX; i++) {
      let j = 0;
      while (j < NZ) { if (!mz.vw[i][j]) { j++; continue; } let e = j; while (e + 1 < NZ && mz.vw[i][e + 1]) e++; L.box(X0 + i * C, H, -(j * C + (e + 1) * C) / 2, 0.8, H, (e + 1 - j) * C / 2 + 0.8); j = e + 1; }
    }
    // posts standing alone (no wall on either line through them)
    for (let j = 0; j <= NZ; j++) for (let i = 0; i <= NX; i++) {
      const h = (i > 0 && mz.hw[j][i - 1]) || (i < NX && mz.hw[j][i]), v = (j > 0 && mz.vw[i][j - 1]) || (j < NZ && mz.vw[i][j]);
      if (!h && !v) L.box(X0 + i * C, H, -j * C, 0.8, H, 0.8);
    }
    // the start plaza in front of the maze, with flags at the three ways in
    slab(L, -W, W, 19.2, 0, 0, { n: 4, pick: (i, j) => ((i + j) % 2 ? 'blue' : 'yellow') });
    railing(L, -W, 19.2, W, 19.2, 0); railing(L, -W, 19.2, -W, 0, 0); railing(L, W, 0, W, 19.2, 0);
    for (const i of GATES) for (const s of [-1, 1]) piece(L, 'flag_B_' + pick(['red', 'yellow', 'green']), cx(i) + s * 3.2, WALL_H, 0, s < 0 ? PI / 2 : -PI / 2);
    // the garden behind the way out: the finish arch, flags, flowers and a castle
    slab(L, -W, W, TOPZ, TOPZ - 25.6, 0, { n: 4, pick: (i, j) => ((i + j) % 2 ? 'green' : 'yellow') });
    railing(L, -W, TOPZ - 25.6, W, TOPZ - 25.6, 0); railing(L, -W, TOPZ, -W, TOPZ - 25.6, 0); railing(L, W, TOPZ - 25.6, W, TOPZ, 0);
    arch(L, 'signage_finish_wide', cx(ex), 0, TOPZ - 2.6, U * 0.62);
    knSolid(L, 'mg-castle', cx(ex), 0, TOPZ - 18.5, 0, 12);
    for (let n = 0; n < 10; n++) kn(L, pick(['pf-flowers', 'pf-flowers-tall', 'pf-mushrooms']), rand(-W + 2, W - 2), 0, rand(TOPZ - 8, TOPZ - 24), rand(0, 6), 1.8);
    // trees and hedges all round the outside, clouds above
    const ground = (x0, x1, z0, z1) => slab(L, x0, x1, z0, z1, 0, { n: 4, colors: ['green'], noBody: true });
    ground(-W - 12.8, -W, 19.2, TOPZ - 25.6); ground(W, W + 12.8, 19.2, TOPZ - 25.6);
    for (let z = 14; z > TOPZ - 24; z -= rand(7, 11)) for (const s of [-1, 1]) kn(L, pick(['pf-tree', 'pf-tree-pine', 'pf-tree']), s * (W + rand(4, 10)), 0, z, rand(0, 6), rand(2.6, 3.6));
    cloudsAround(L, { n: 22, near: 50, far: 120, z0: TOPZ - 80, z1: 60, y0: 34, y1: 60 });
    this.W = W;
  },
  // pipes and symbols in the dead ends, and the map the bots use to find their way
  buildNav(mz, ex, pipePairs, padPairs, L) {
    const nav = new Nav(); this.nav = nav;
    for (let j = 0; j < NZ; j++) for (let i = 0; i < NX; i++) nav.node(cx(i), 0, cz(j), { r: 1.8 });
    const P0 = NX * NZ; for (let i = 0; i < NX; i++) nav.node(cx(i), 0, 4.2, { r: 1.8 });
    const OUT = nav.node(cx(ex), 0, TOPZ - 4.5, { r: 2 }); nav.goal.add(OUT); this.OUT = OUT;
    for (let j = 0; j < NZ; j++) for (let i = 0; i < NX; i++) {
      if (i + 1 < NX && mz.isOpen(i, j, 1)) nav.link2(j * NX + i, j * NX + i + 1);
      if (j + 1 < NZ && mz.isOpen(i, j, 0)) nav.link2(j * NX + i, (j + 1) * NX + i);
    }
    for (let i = 0; i < NX; i++) { if (i + 1 < NX) nav.link2(P0 + i, P0 + i + 1); if (!mz.hw[0][i]) nav.link2(P0 + i, i); }
    nav.link((NZ - 1) * NX + ex, OUT);
    this.shortcuts = [];
    // the pipes: in through the mouth at the back of a dead end, up over the walls, and out at the back of another one
    const cols = ['red', 'yellow', 'green'];
    pipePairs.forEach(([A, B], n) => {
      const a = V(cx(A.i), 0, cz(A.j)), b = V(cx(B.i), 0, cz(B.j)), oa = V(DX[A.d], 0, DZ[A.d]), ob = V(DX[B.d], 0, DZ[B.d]), hi = 7.6 + n * 1.5;
      const at = (c, o, k, y) => c.clone().addScaledVector(o, k).setY(y);
      const ta = at(a, oa, -3.4, hi), tb = at(b, ob, -3.4, hi), mid = ta.clone().lerp(tb, 0.5).setY(hi + 2 + Math.min(4, ta.distanceTo(tb) / 12));
      const pts = [at(a, oa, 1.0, 1.6), at(a, oa, -0.6, 1.8), at(a, oa, -1.9, 3.8), at(a, oa, -2.7, 6.2), ta, mid, tb, at(b, ob, -2.7, 6.2), at(b, ob, -1.9, 3.8), at(b, ob, -0.6, 1.8), at(b, ob, 1.0, 1.6)];
      const net = curvePipe(L, this, cols[n % 3], pts, { noBody: true, speed: 22 });
      // you can't walk round behind a pipe, or into the end it comes out of
      for (const [c, o] of [[a, oa], [b, ob]]) { const m = c.clone().addScaledVector(o, -0.9); L.box(m.x, WALL_H / 2, m.z, Math.abs(o.x) > 0.5 ? 1.5 : 1.55, WALL_H / 2, Math.abs(o.x) > 0.5 ? 1.55 : 1.5); }
      nav.link(A.j * NX + A.i, B.j * NX + B.i, 'pipe', { net, cost: net.len * 0.5 + 3 }); this.shortcuts.push(nav.out[A.j * NX + A.i].at(-1));
    });
    // the magic symbols: two of each, step on one and you pop out of the other
    const syms = ['star', 'heart', 'diamond'];
    padPairs.forEach(([A, B], n) => {
      const pa = { x: cx(A.i), y: 0, z: cz(A.j), out: { x: DX[A.d], z: DZ[A.d] } }, pb = { x: cx(B.i), y: 0, z: cz(B.j), out: { x: DX[B.d], z: DZ[B.d] } };
      const [PA, PB] = padPair(L, this, pa, pb, syms[n % 3]);
      nav.link(A.j * NX + A.i, B.j * NX + B.i, 'pad', { pad: PA, cost: 4 }); nav.link(B.j * NX + B.i, A.j * NX + A.i, 'pad', { pad: PB, cost: 4 });
      this.shortcuts.push(nav.out[A.j * NX + A.i].at(-1), nav.out[B.j * NX + B.i].at(-1));
    });
  },
  walkPath(mz, i0, ex) {
    const N = NX * NZ, prev = new Int32Array(N).fill(-2), q = [i0]; prev[i0] = -1;
    while (q.length) { const k = q.shift(), i = k % NX, j = Math.floor(k / NX); for (let d = 0; d < 4; d++) { const a = i + DI[d], b = j + DJ[d], kb = b * NX + a; if (mz.inside(a, b) && mz.isOpen(i, j, d) && prev[kb] === -2) { prev[kb] = k; q.push(kb); } } }
    const out = []; for (let k = (NZ - 1) * NX + ex; k >= 0; k = prev[k]) out.unshift(k); return out;
  },
  cellAt(p) { const i = Math.floor((p.x - X0) / C), j = Math.floor(-p.z / C); return i >= 0 && i < NX && j >= 0 && j < NZ ? j * NX + i : -1; },
  nodeAt(p) {
    if (p.z < TOPZ) return this.OUT;
    const k = this.cellAt(p); if (k >= 0) return k;
    return NX * NZ + clamp(Math.floor((p.x - X0) / C), 0, NX - 1);
  },
  spawn(i) { const row = Math.floor(i / 8), col = i % 8; return { x: -17.5 + col * 5 + (row % 2) * 2.5, y: 0, z: 9 + row * 2.6 }; },
  onFall(r) {
    // fell somehow, or a bot got stuck: back to the middle of the cell it was in
    const k = this.cellAt(r.pos), x = k >= 0 ? cx(k % NX) : clamp(r.pos.x, -20, 20), z = k >= 0 ? cz(Math.floor(k / NX)) : 8;
    r.reset(x + rand(-1, 1), 0.6, z + rand(-1, 1)); if (r.ai) { r.ai.nav = null; r.ai.wander = null; }
    fx.dust(V(r.pos.x, 0.2, r.pos.z), 10, 0xffffff, 3);
  },
  target(r, dt) {
    const ai = r.ai, p = r.pos;
    if (ai.mzRound !== this.round) { ai.mzRound = this.round; ai.avoid = new Set(this.shortcuts.filter(() => Math.random() > 0.15 + 0.4 * ai.skill)); ai.wander = null; ai.nav = null; ai.lastCell = -1; }
    // weaker bots sometimes take a wrong turn at a crossing and have a look down there first
    if (ai.wander) {
      const w = ai.wander; w.t -= dt;
      if (w.t > 0 && Math.hypot(w.x - p.x, w.z - p.z) > 1.4) return { x: w.x, z: w.z, near: 0.3, noJump: true };
      ai.wander = null; ai.nav = null;
    }
    const k = this.cellAt(p);
    if (k >= 0 && k !== ai.lastCell) {
      const prevCell = ai.lastCell; ai.lastCell = k; const i = k % NX, j = Math.floor(k / NX), mz = this.mz;
      if (mz.deg(i, j) >= 3 && Math.random() < 0.32 * (1 - ai.skill)) {
        const opts = []; for (let d = 0; d < 4; d++) { const a = i + DI[d], b = j + DJ[d], kb = b * NX + a; if (mz.inside(a, b) && mz.isOpen(i, j, d) && kb !== prevCell) opts.push(kb); }
        if (opts.length) { const kb = pick(opts); ai.wander = { x: cx(kb % NX), z: cz(Math.floor(kb / NX)), t: 3 }; return { x: ai.wander.x, z: ai.wander.z, near: 0.3, noJump: true }; }
      }
    }
    const tg = this.nav.steer(r, dt, { from: (q) => this.nodeAt(q), noise: 0.6, replan: 4 });
    tg.noJump = tg.noJump ?? true; return tg;
  },
  update(dt) {
    for (const r of G.runners) {
      if (r.out) continue;
      if (!r.finished && !r.ride && r.pos.z < this.finishZ && r.pos.z > TOPZ - 26) G.finish(r);
      // nobody walks on top of the walls (from someone's head, say): back down into the maze
      if (!r.ride && r.grounded && r.pos.y > WALL_H - 0.7 && r.pos.z < 0 && r.pos.z > TOPZ && Math.abs(r.pos.x) < this.W) {
        fx.burst(V(r.pos.x, r.pos.y + 0.6, r.pos.z), 0xffffff, 10, 4); this.onFall(r); if (r.isPlayer) sfx.boing();
      }
    }
    rideTick(this, dt);
  },
  progress(r) {
    if (r.pos.z < TOPZ) return 1;
    const k = this.cellAt(r.pos); if (k < 0) return clamp(0.04 - r.pos.z * 0.001, 0, 0.05);
    const d = this.dist[k]; return d < 0 ? 0.05 : clamp(1 - (d + 1) / this.maxD, 0.05, 0.99);
  },
  cleanup() { rideCleanup(); },
};

Object.assign(MODES, { bigmaze: maze });
MODE_LIST.push(maze);
