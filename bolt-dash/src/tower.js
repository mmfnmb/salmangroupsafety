// The Sea Tower (fantasy race): a giant red-and-white lighthouse on a little island, and the sea is rising! Run up the
// big spiral ramps (jump over the balls rolling down), cross the round decks (watch the spinning arms), hop up the
// stairs or take the springs, ride the lift or the wobbly steps, then the last ramp to the lamp at the very top.
// Fall in the water and you are out.
import { THREE, CANNON, G, V, PI, rand, pick, clamp, fx, sfx, toast, sea, world, matGround, G_STATIC } from './core.js';
import { t } from './i18n.js';
import { Level } from './level.js';
import { MODES, MODE_LIST } from './modes.js';
import { U, fantasyReady, fantasyLoad, piece, kn, knSolid, springPad, Nav, cloudsAround, flowerBed } from './fantasy.js';

// (the spinning arms on the decks reach to ARM; the path round the edge, at RR, is just out of their reach)
const RL = 5, RD = 13, RS = 16.4, TOP = 64, DECKS = [16, 32, 48], SEA0 = -2.6, ARM = 9.2, RR = 11;
const polar = (r, a, y = 0) => V(Math.cos(a) * r, y, Math.sin(a) * r);
// the sea: a short grace, then it rises faster and faster: over the island at ~40 s, deck 1 at ~85 s, deck 2 at
// ~120 s, deck 3 at ~145 s and nearly the top at ~160 s
const seaAtT = (tt) => { const k = Math.max(0, tt - 8); return SEA0 + 0.05 * k + 0.0024 * k * k; };

function canvasTex(w, h, draw, rx = 1, ry = 1) {
  const cv = document.createElement('canvas'); cv.width = w; cv.height = h; draw(cv.getContext('2d'), w, h);
  const tx = new THREE.CanvasTexture(cv); tx.colorSpace = THREE.SRGBColorSpace; tx.wrapS = tx.wrapT = THREE.RepeatWrapping; tx.repeat.set(rx, ry); tx.anisotropy = 4; return tx;
}
// a round deck top: coloured wedges with a white ring at the edge
function deckTex(a, b) {
  return canvasTex(512, 512, (g, w) => {
    for (let k = 0; k < 16; k++) { g.fillStyle = k % 2 ? a : b; g.beginPath(); g.moveTo(w / 2, w / 2); g.arc(w / 2, w / 2, w / 2, (k / 16) * PI * 2, ((k + 1) / 16) * PI * 2); g.closePath(); g.fill(); }
    g.strokeStyle = '#ffffff'; g.lineWidth = 18; g.beginPath(); g.arc(w / 2, w / 2, w / 2 - 12, 0, PI * 2); g.stroke();
  });
}
function staticBox(L, x, y, z, hx, hy, hz, ry = 0) {
  const b = new CANNON.Body({ type: CANNON.Body.STATIC, mass: 0, material: matGround, collisionFilterGroup: G_STATIC, collisionFilterMask: -1 });
  b.addShape(new CANNON.Box(new CANNON.Vec3(hx, hy, hz))); b.position.set(x, y, z); b.quaternion.setFromEuler(0, ry, 0); world.addBody(b); L.bodies.push(b); return b;
}
function staticCyl(L, x, y, z, r, h) {
  const b = new CANNON.Body({ type: CANNON.Body.STATIC, mass: 0, material: matGround, collisionFilterGroup: G_STATIC, collisionFilterMask: -1 });
  b.addShape(new CANNON.Cylinder(r, r, h, 24)); b.position.set(x, y, z); world.addBody(b); L.bodies.push(b); return b;
}

// a strip of faces swept along a spiral: `prof` is a list of [radius, height] points across it, `at(k)` gives the
// angle, height and distance along the spiral for k = 0..1
function sweepGeo(n, at, prof, vScale) {
  const pos = [], uvs = [], idx = []; let base = 0;
  for (let j = 0; j < prof.length - 1; j++) {
    const A = prof[j], B = prof[j + 1];
    for (let i = 0; i <= n; i++) {
      const s = at(i / n), c = Math.cos(s.a), sn = Math.sin(s.a), v = s.len / vScale;
      pos.push(c * A[0], s.y + A[1], sn * A[0], c * B[0], s.y + B[1], sn * B[0]); uvs.push(0, v, 1, v);
      if (i < n) { const q = base + i * 2; idx.push(q, q + 1, q + 2, q + 1, q + 3, q + 2); }
    }
    base += (n + 1) * 2;
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2)); g.setIndex(idx); g.computeVertexNormals(); return g;
}
// the ramp's top: bright bands across it with white edges, like a fairground helter-skelter
const bandTex = (cols) => canvasTex(256, 256, (g, w, h) => {
  cols.forEach((c, k) => { g.fillStyle = c; g.fillRect(0, (k * h) / cols.length, w, h / cols.length + 1); });
  g.fillStyle = '#ffffff'; g.fillRect(0, 0, 14, h); g.fillRect(w - 14, 0, 14, h);
  g.fillStyle = 'rgba(255,255,255,0.55)'; for (let k = 0; k < cols.length; k++) { const y = ((k + 0.5) * h) / cols.length; g.beginPath(); g.moveTo(w / 2 - 34, y + 14); g.lineTo(w / 2, y - 14); g.lineTo(w / 2 + 34, y + 14); g.lineTo(w / 2 + 20, y + 14); g.lineTo(w / 2, y - 1); g.lineTo(w / 2 - 20, y + 14); g.closePath(); g.fill(); }
});
const candyTex = (c) => canvasTex(64, 64, (g, w, h) => { g.fillStyle = c; g.fillRect(0, 0, w, h); g.fillStyle = '#ffffff'; g.fillRect(0, 0, w, h / 2); });
const ballTex = (c) => canvasTex(64, 64, (g, w, h) => { g.fillStyle = c; g.fillRect(0, 0, w, h); g.fillStyle = '#ffffff'; for (let k = 0; k < 4; k++) g.fillRect(k * 16, 0, 6, h); });
const BALL_COLS = ['#ff5a6e', '#ffd23f', '#4be37a', '#6fb0ff', '#c58cff', '#ff9f40'];

const tower = {
  id: 'seatower', name: t('Sea Tower'), short: t('Race'), kind: 'race', icon: 'crown', fantasy: true,
  desc: t('The sea is rising! Climb the giant lighthouse to the lamp at the top before the water catches you'), weapons: t('Freeze'),
  ready: fantasyReady, preload: () => fantasyLoad(), raceTime: 200, camDist: 6.6, noPush: true, noAbilities: true, noDive: true, // (no shoves or powers: up here they'd just throw people into the sea)
  build() {
    const L = new Level({ killY: SEA0, pickupPool: [{ id: 'freeze', w: 1 }] }); G.level = L;
    this.tt = 0; this.seaY = SEA0; this.tiles = []; this.lifts = []; this.balls = []; this.dodge = this.balls; this.warned = 0;
    const nav = new Nav(); this.nav = nav;
    const N = (x, y, z, o) => nav.node(x, y, z, o);
    this.seaBase = sea.position.y; const prevD = L.onDispose; L.onDispose = () => { sea.position.y = this.seaBase; prevD?.(); };
    sea.position.y = SEA0;

    // ---- the island at the bottom
    const grass = canvasTex(256, 256, (g, w) => { g.fillStyle = '#7fdc6a'; g.fillRect(0, 0, w, w); for (let k = 0; k < 160; k++) { g.fillStyle = Math.random() < 0.5 ? '#92e87a' : '#6cc95c'; g.fillRect(rand(0, w), rand(0, w), 6, 6); } }, 6, 6);
    const sand = canvasTex(64, 64, (g, w) => { g.fillStyle = '#ffe2a6'; g.fillRect(0, 0, w, w); for (let k = 0; k < 40; k++) { g.fillStyle = '#f4d08a'; g.fillRect(rand(0, w), rand(0, w), 3, 3); } }, 8, 1);
    const isl = new THREE.Mesh(new THREE.CylinderGeometry(26, 21, 7, 48), [new THREE.MeshStandardMaterial({ map: sand, roughness: 0.9 }), new THREE.MeshStandardMaterial({ map: grass, roughness: 0.85 }), new THREE.MeshStandardMaterial({ color: 0xc9a26a })]);
    isl.position.y = -3.5; isl.receiveShadow = true; L.root.add(isl); staticCyl(L, 0, -3.5, 0, 26, 7);
    for (let k = 0; k < 9; k++) { const a = -PI / 2 + (k - 4) * 0.3; const p = polar(rand(21.5, 24), a); knSolid(L, pick(['pf-tree', 'pf-tree-pine', 'cf-tree']), p.x, 0, p.z, rand(0, 6), 2.4); }
    flowerBed(L, -20, 20, 20, -20, 0, 14);
    for (let k = 0; k < 6; k++) { const p = polar(rand(23, 25.5), rand(0, PI * 2)); kn(L, 'pf-rocks', p.x, -0.4, p.z, rand(0, 6), 2.6); }

    // ---- the lighthouse: red and white stripes, a glowing lamp room and a spinning beam on top
    const stripes = canvasTex(64, 256, (g, w, h) => { g.fillStyle = '#ffffff'; g.fillRect(0, 0, w, h); g.fillStyle = '#ff4b5c'; g.fillRect(0, 0, w, h / 2); }, 1, TOP / 8);
    const lh = new THREE.Mesh(new THREE.CylinderGeometry(RL * 0.92, RL, TOP, 32, 1, false), new THREE.MeshStandardMaterial({ map: stripes, roughness: 0.6 }));
    lh.position.y = TOP / 2; lh.castShadow = lh.receiveShadow = true; L.root.add(lh); staticCyl(L, 0, TOP / 2, 0, RL, TOP);
    // little windows going up
    const win = new THREE.MeshStandardMaterial({ color: 0x3a4a7a, emissive: 0xffd37a, emissiveIntensity: 0.25, roughness: 0.3 });
    for (let y = 6; y < TOP - 4; y += 7) { const a = y * 0.9; const p = polar(RL * 0.95, a, y); const w = new THREE.Mesh(new THREE.BoxGeometry(0.4, 1.6, 1.1), win); w.position.copy(p); w.rotation.y = -a; L.root.add(w); }
    const lamp = new THREE.Mesh(new THREE.CylinderGeometry(3.4, 3.4, 4, 24), new THREE.MeshStandardMaterial({ color: 0xfff3b0, emissive: 0xffd45a, emissiveIntensity: 1.1, roughness: 0.2, transparent: true, opacity: 0.9 }));
    lamp.position.y = TOP + 2; L.root.add(lamp); staticCyl(L, 0, TOP + 2, 0, 3.4, 4);
    const dome = new THREE.Mesh(new THREE.ConeGeometry(4.2, 3.4, 24), new THREE.MeshStandardMaterial({ color: 0xff4b5c, roughness: 0.5 })); dome.position.y = TOP + 5.7; L.root.add(dome);
    const ball = new THREE.Mesh(new THREE.SphereGeometry(0.6, 16, 12), new THREE.MeshStandardMaterial({ color: 0xffd23f, metalness: 0.3, roughness: 0.3 })); ball.position.y = TOP + 7.6; L.root.add(ball);
    const beam = new THREE.Group(); beam.position.y = TOP + 2;
    for (const s of [-1, 1]) { const c = new THREE.Mesh(new THREE.ConeGeometry(4, 40, 24, 1, true), new THREE.MeshBasicMaterial({ color: 0xfff2a0, transparent: true, opacity: 0.16, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide })); c.rotation.z = s * PI / 2; c.position.x = s * 20; beam.add(c); }
    L.root.add(beam); L.updaters.push((dt) => { beam.rotation.y += dt * 0.9; });

    // ---- the round decks
    const cols = [['#ffd23f', '#ff9f40'], ['#6fd3ff', '#3d8ee8'], ['#ff8fc8', '#b07cff'], ['#7be38a', '#ffe066']];
    [...DECKS, TOP].forEach((y, k) => {
      const d = new THREE.Mesh(new THREE.CylinderGeometry(RD, RD - 0.6, 1.6, 48), [new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.6 }), new THREE.MeshStandardMaterial({ map: deckTex(...cols[k]), roughness: 0.65 }), new THREE.MeshStandardMaterial({ color: 0xe8e8f2 })]);
      d.position.y = y - 0.8; d.receiveShadow = d.castShadow = true; L.root.add(d); staticCyl(L, 0, y - 0.8, 0, RD, 1.6);
      // struts under the deck
      for (let a = 0; a < PI * 2; a += PI / 4) { const p = polar(RL + 3, a, y - 3); const s = new THREE.Mesh(new THREE.BoxGeometry(0.6, 4.4, 0.6), new THREE.MeshStandardMaterial({ color: 0xffffff })); s.position.copy(p); s.rotation.z = Math.cos(a) * 0.7; s.rotation.x = -Math.sin(a) * 0.7; L.root.add(s); }
      L.checkpoint(0, y, 0, 20);
    });

    // ---- stairs round the outside: square steps, each one a hop up from the last
    const stepCols = ['red', 'yellow', 'green', 'blue'];
    const helix = (y0, y1, a0, dir, o = {}) => {
      const r = o.r ?? RS, chord = o.chord ?? 3.7, n = Math.ceil((y1 - y0) / (o.dy ?? 1.1)), dy = (y1 - y0) / n, da = 2 * Math.asin(chord / (2 * r)) * dir, ids = [];
      for (let k = 1; k <= n; k++) {
        // wide steps (6.4 m out from the tower, 3.2 m along the stair); the narrow stair at the top has square ones
        const a = a0 + da * k, y = y0 + dy * k, p = polar(r, a, y), name = o.narrow ? `platform_${k % 5 === 0 ? 'arrow_' : ''}2x2x1_${stepCols[k % 4]}` : `platform_4x2x1_${stepCols[k % 4]}`;
        const hx = o.narrow ? 1.6 : 3.2, hz = 1.6;
        if (o.wobbly && k % 2 === 0 && k < n) this.tile(L, name, p, -a, hx, hz);
        else { piece(L, name, p.x, y - U, p.z, -a + (k % 5 === 0 && o.narrow ? (dir > 0 ? PI : 0) : 0)); staticBox(L, p.x, y - 0.8, p.z, hx, 0.8, hz, -a); }
        ids.push(N(p.x, y, p.z, { r: 1.3 }));
      }
      for (let k = 1; k < ids.length; k++) nav.link(ids[k - 1], ids[k], 'walk', { jumpNow: true, jd: 3.1, sp: 0.55 });
      return { ids, a0, da, a1: a0 + da * n, hw: o.narrow ? 1.6 : 3.2 };
    };
    // a smooth spiral ramp (a helter-skelter) from y0 to y1, with candy-striped walls along both sides
    this.ramps = [];
    const spiral = (y0, y1, a0, dir, o = {}) => {
      const rIn = o.rIn ?? 13.3, rOut = o.rOut ?? 19.3, rm = (rIn + rOut) / 2, slope = o.slope ?? 0.3, th = 0.6, cb = o.curb ?? 1.5;
      const len = Math.hypot((y1 - y0) / slope, y1 - y0), span = ((y1 - y0) / slope / rm) * dir, n = Math.max(8, Math.ceil(Math.abs(span) / 0.08));
      const at = (k) => ({ a: a0 + span * k, y: y0 + (y1 - y0) * k, len: len * k });
      const top = new THREE.Mesh(sweepGeo(n, at, [[rIn + 0.45, 0.02], [rOut - 0.45, 0.02]], 15), new THREE.MeshStandardMaterial({ map: bandTex(o.cols ?? ['#ff5f86', '#ffc530', '#3ccf72', '#3d9bff', '#a96bff']), roughness: 0.7, side: THREE.DoubleSide }));
      const under = new THREE.Mesh(sweepGeo(n, at, [[rOut, 0], [rOut, -th], [rIn, -th], [rIn, 0.02]], 4), new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.6, side: THREE.DoubleSide }));
      const wallMat = new THREE.MeshStandardMaterial({ map: candyTex(o.wall ?? '#ff4b5c'), roughness: 0.55, side: THREE.DoubleSide }); wallMat.map.repeat.set(1, 1);
      const wall = new THREE.Mesh(sweepGeo(n, at, [[rOut - 0.45, 0], [rOut - 0.45, cb], [rOut, cb], [rOut, 0]], 2.4), wallMat);
      // the inside wall has gaps where you step on from a deck and off onto the next one
      const gap = 0.34 / Math.abs(span), kIn0 = o.ground ? 0 : gap, kIn1 = 1 - gap, atIn = (u) => at(kIn0 + (kIn1 - kIn0) * u);
      const wallIn = new THREE.Mesh(sweepGeo(Math.ceil(n * (kIn1 - kIn0)), atIn, [[rIn + 0.45, 0], [rIn + 0.45, cb], [rIn, cb], [rIn, 0]], 2.4), wallMat);
      for (const m of [top, under, wall, wallIn]) { m.castShadow = m.receiveShadow = true; L.root.add(m); }
      // colliders: short tilted boxes along it, each with a piece of the wall
      const X = V(), T = V(), Y = V(), mtx = new THREE.Matrix4(), q = new THREE.Quaternion();
      for (let i = 0; i < n; i++) {
        const s0 = at(i / n), s1 = at((i + 1) / n), am = (s0.a + s1.a) / 2, ym = (s0.y + s1.y) / 2, da = s1.a - s0.a, dy = s1.y - s0.y;
        X.set(Math.cos(am), 0, Math.sin(am)).multiplyScalar(dir); T.set(-Math.sin(am) * rm * da, dy, Math.cos(am) * rm * da); const hz = T.length() / 2 * 1.08; T.normalize(); Y.crossVectors(T, X).normalize();
        mtx.makeBasis(X, Y, T); q.setFromRotationMatrix(mtx);
        const c = polar(rm, am, ym).addScaledVector(Y, -th / 2), hx = (rOut - rIn) / 2;
        const b = new CANNON.Body({ type: CANNON.Body.STATIC, mass: 0, material: matGround, collisionFilterGroup: G_STATIC, collisionFilterMask: -1 });
        b.addShape(new CANNON.Box(new CANNON.Vec3(hx, th / 2, hz)));
        const km = (i + 0.5) / n, inner = km > kIn0 && km < kIn1;
        for (const sd of inner ? [1, -1] : [dir]) b.addShape(new CANNON.Box(new CANNON.Vec3(0.24, 1.3, hz)), new CANNON.Vec3(sd * (hx - 0.24), th / 2 + 1.3, 0)); // (a little taller than it looks)
        b.position.set(c.x, c.y, c.z); b.quaternion.set(q.x, q.y, q.z, q.w); world.addBody(b); L.bodies.push(b);
      }
      // walls across the ends, so nobody runs off the top (or off the bottom when it starts on a deck)
      for (const k of o.ground ? [1] : [0, 1]) {
        const s2 = at(k), a = s2.a + (k ? 1 : -1) * dir * 0.012, c = polar(rm, a, s2.y + 0.6), hx = (rOut - rIn) / 2;
        const cap = new THREE.Mesh(new THREE.BoxGeometry(hx * 2, 1.2, 0.5), wallMat); cap.position.copy(c); cap.rotation.y = -a; cap.castShadow = true; L.root.add(cap);
        staticBox(L, c.x, c.y + 0.3, c.z, hx, 0.9, 0.25, -a);
      }
      // the way up for the bots: spots along the middle
      const m = Math.max(3, Math.round(Math.abs(span) / 0.3)), ids = [];
      for (let k = 0; k <= m; k++) { const s2 = at(k / m), p = polar(rm, s2.a, s2.y); ids.push(N(p.x, p.y, p.z, { r: 1.6 })); }
      for (let k = 1; k < ids.length; k++) nav.link(ids[k - 1], ids[k]);
      const rp = { at, rIn, rOut, rm, len, a0, a1: a0 + span, dir, ids, next: rand(3, 6), balls: o.balls ?? 1 }; this.ramps.push(rp); return rp;
    };
    // nodes round each deck (and round the island), joined in a ring
    const ring = (y, r, n = 12) => { const ids = []; for (let k = 0; k < n; k++) { const p = polar(r, (k / n) * PI * 2, y); ids.push(N(p.x, y, p.z, { r: 1.8 })); } for (let k = 0; k < n; k++) nav.link2(ids[k], ids[(k + 1) % n]); return ids; };
    const near = (ids, a) => ids.reduce((b, i) => { const q = nav.n[i], d = Math.abs(Math.atan2(Math.sin(Math.atan2(q.z, q.x) - a), Math.cos(Math.atan2(q.z, q.x) - a))); return d < b.d ? { i, d } : b; }, { i: ids[0], d: 9 }).i;
    const R0 = ring(0, 21.6, 16), R1 = ring(DECKS[0], RR), R2 = ring(DECKS[1], RR), R3 = ring(DECKS[2], RR), RT = ring(TOP, RR);
    const opens = []; // [deck height, angle] where the rail round a deck has a gap
    // a padded rail from p0 to p1 (with a collider a bit taller than it looks)
    const railLists = {};
    const rail = (p0, p1, y, col) => {
      const len = Math.hypot(p1.x - p0.x, p1.z - p0.z), ry = Math.atan2(-(p1.z - p0.z), p1.x - p0.x), m = V((p0.x + p1.x) / 2, y, (p0.z + p1.z) / 2), off = V(0, 0, 0.8 * U).applyAxisAngle(V(0, 1, 0), ry);
      (railLists[col] ||= []).push({ x: m.x + off.x, y, z: m.z + off.z, ry, s: U, sx: len / 2 });
      staticBox(L, m.x, y + 1.5, m.z, len / 2 + 0.1, 1.5, 0.25, ry);
    };
    // where a straight hop from p to q crosses a deck's rail
    const crossAng = (p, q) => { for (let f = 0; f <= 1; f += 0.01) { const x = p.x + (q.x - p.x) * f, z = p.z + (q.z - p.z) * f; if (Math.hypot(x, z) < RD - 0.5) return Math.atan2(z, x); } return Math.atan2(q.z, q.x); };
    const join = (from, h, to) => {
      // from the island: walk to where 'step 0' would be and hop onto the first step; from a deck: hop out from its edge
      const pre = from === R0 ? N(...polar(RS, h.a0, 0).toArray(), { r: 1.0 }) : N(...polar(RD - 1.4, h.a0 + h.da, nav.n[h.ids[0]].y - 1.1).toArray(), { r: 0.8 });
      if (from !== R0) opens.push([nav.n[pre].y, h.a0 + h.da]); opens.push([nav.n[h.ids.at(-1)].y, h.a1]);
      nav.link(near(from, h.a0), pre); nav.link(pre, h.ids[0], 'walk', { jumpNow: true, jd: from === R0 ? 3.1 : 3.4, sp: 0.5 });
      // at the top: hop across from the last step to the deck
      const e = nav.n[h.ids.at(-1)], b = polar(RD - 2.4, h.a1, e.y), post = N(b.x, b.y, b.z, { r: 2 });
      nav.link(h.ids.at(-1), post, 'walk', { jumpNow: true, jd: RS - h.hw - (RD - 2.4) + 0.4, sp: 0.7 }); nav.link(post, near(to, h.a1));
    };

    // ramps: walk on at the bottom, off at the top through a gap in the deck's rail
    const joinRamp = (from, rp, to, y0, y1) => {
      const pre = from === R0 ? N(...polar(rp.rm, rp.a0 - rp.dir * 0.2, 0).toArray(), { r: 1.4 }) : N(...polar(RD - 1.6, rp.a0 + rp.dir * 0.12, y0).toArray(), { r: 1.2 });
      if (from !== R0) opens.push([y0, rp.a0 + rp.dir * 0.12]);
      nav.link(near(from, rp.a0), pre); nav.link(pre, rp.ids[0]);
      const b = polar(RD - 2.4, rp.a1 - rp.dir * 0.12, y1), post = N(b.x, b.y, b.z, { r: 2 }); opens.push([y1, rp.a1 - rp.dir * 0.12]);
      nav.link(rp.ids.at(-1), post); nav.link(post, near(to, rp.a1));
    };
    // 1. from the island to the first deck: two big spiral ramps (watch out for the balls rolling down)
    joinRamp(R0, spiral(0, DECKS[0], 0, 1, { ground: true }), R1, 0, DECKS[0]);
    joinRamp(R0, spiral(0, DECKS[0], PI, 1, { ground: true, cols: ['#3d9bff', '#6fd3ff', '#ffffff', '#ffd23f', '#3ccf72'], wall: '#3d8ee8' }), R1, 0, DECKS[0]);
    L.sweeper(0, 0, DECKS[0], ARM, 0.85);
    // 2. to the second deck: a long stair, or the springs (deck -> cloud -> cloud -> next deck)
    join(R1, helix(DECKS[0], DECKS[1], PI * 1.1, 1), R2);
    {
      // (the first spring is on a little platform just outside deck 1, away from its spinning arm)
      const a = [1.3, 1.95, 2.6, 3.2], ys = [DECKS[0], 21.6, 26.8, DECKS[1]], spots = a.map((ai, k) => polar(k === 0 ? 16.0 : k === 3 ? RR : 18.4, ai, ys[k]));
      for (const k of [0, 1, 2]) { const s = spots[k]; piece(L, `platform_4x4x1_${['red', 'yellow', 'blue'][k]}`, s.x, s.y - U, s.z, -a[k]); staticBox(L, s.x, s.y - 0.8, s.z, 3.2, 0.8, 3.2, -a[k]); }
      { const c = spots[0], u = V(Math.cos(a[0]), 0, Math.sin(a[0])), tg = V(-u.z, 0, u.x), P = (i, j) => c.clone().addScaledVector(u, i * 3.2).addScaledVector(tg, j * 3.2);
        rail(P(1, -1), P(1, 1), DECKS[0], 'red'); rail(P(-1, -1), P(1, -1), DECKS[0], 'red'); opens.push([DECKS[0], a[0]]); }
      let prev = near(R1, a[0]); { const w = N(...polar(RD - 1.8, a[0], DECKS[0]).toArray(), { r: 1.2 }); nav.link(prev, w); prev = w; }
      for (let k = 0; k < 3; k++) {
        const s = spots[k], to = spots[k + 1], from = k === 0 ? s : s.clone().lerp(V(0, s.y, 0), 0.1);
        if (k === 2) opens.push([DECKS[1], crossAng(s, to)]);
        const lo = springPad(L, from.x, from.z, from.y, 22.5, ['red', 'yellow', 'green'][k], { x: to.x, y: to.y, z: to.z });
        const there = k === 2 ? near(R2, a[3]) : N(to.x, to.y, to.z, { r: 2 });
        const at = N(from.x, from.y, from.z, { r: 0.8 }); nav.link(prev, at);
        nav.link(at, there, 'spring', { lo, cost: 5 }); prev = there;
      }
    }
    L.sweeper(0, 0, DECKS[1], ARM, -0.95);
    // 3. to the third deck: wobbly steps that drop when you stand on them (they come back), or the lift
    join(R2, helix(DECKS[1], DECKS[2], -PI / 2, -1, { wobbly: true }), R3);
    this.lift(L, polar(RD + 3.6, 4.9), DECKS[1], DECKS[2]); opens.push([DECKS[1], 4.9], [DECKS[2], 4.9], [DECKS[1], 3.2]);
    L.sweeper(0, 0, DECKS[2], ARM, 1.15);
    // 4. to the top: a narrower ramp with more balls coming down
    joinRamp(R3, spiral(DECKS[2], TOP, PI, 1, { rOut: 18.3, cols: ['#ff8fc8', '#b07cff', '#ffffff', '#ffd23f', '#ff5f86'], wall: '#b07cff', balls: 1.1 }), RT, DECKS[2], TOP);
    for (const i of RT) nav.goal.add(i);
    // padded rails round the decks (so a spinning arm knocks you over but not off), with gaps for the stairs and the lift
    const railCol = ['yellow', 'blue', 'red', 'green'];
    [...DECKS, TOP].forEach((y, k) => {
      const n = 48, rr = RD - 0.5;
      for (let i = 0; i < n; i++) {
        const a0 = (i / n) * PI * 2, a1 = ((i + 1) / n) * PI * 2, am = (a0 + a1) / 2;
        if (opens.some(([oy, oa]) => Math.abs(oy - y) < 0.6 && Math.abs(Math.atan2(Math.sin(am - oa), Math.cos(am - oa))) < 0.17)) continue;
        rail(polar(rr, a0, y), polar(rr, a1, y), y, railCol[k]);
      }
    });
    for (const col in railLists) L.inst('kk/railing_straight_padded_' + col, railLists[col]);
    // the top: flags round the edge
    for (let k = 0; k < 6; k++) { const p = polar(RD - 1.2, (k / 6) * PI * 2 + 0.3, TOP); piece(L, 'flag_C_' + pick(['red', 'yellow', 'green', 'blue']), p.x, TOP, p.z, -(k / 6) * PI * 2); }
    for (const y of DECKS) for (let k = 0; k < 2; k++) { const p = polar(8, rand(0, PI * 2), y); L.pickup(p.x, y, p.z); }
    L.pickups.forEach((p) => { p.respawn = 14; });

    cloudsAround(L, { n: 30, near: 40, far: 130, z0: -130, z1: 130, y0: 10, y1: 80 });
    this.fly = [[0, 84, 60, 0, 50, 0], [46, 40, 0, 0, 30, 0], [0, 10, 46, 0, 8, 0]];
    return L;
  },
  // a big striped ball that rolls down a ramp from the top
  ball(rp) {
    const L = G.level, r = 1.0, c = pick(BALL_COLS);
    const o = new THREE.Mesh(new THREE.SphereGeometry(r, 20, 14), new THREE.MeshStandardMaterial({ map: ballTex(c), roughness: 0.4 })); o.castShadow = true; L.root.add(o);
    const b = { rp, r, o, k: 1, sp: rand(7, 9.5), lane: rand(rp.rIn + 1.5, rp.rOut - 1.5), v: V(), body: L.kin(new CANNON.Sphere(r), 0, -50, 0, 'ball') };
    const s = rp.at(1); o.position.copy(polar(b.lane, s.a, s.y + r)); this.balls.push(b);
  },
  // a step that wobbles, drops away a moment after you land on it, and floats back up later
  tile(L, name, p, ry, hx, hz) {
    const o = piece(L, name, p.x, p.y - U, p.z, ry);
    const body = L.kin(new CANNON.Box(new CANNON.Vec3(hx, 0.8, hz)), p.x, p.y - 0.8, p.z, 'mover'); body.quaternion.setFromEuler(0, ry, 0);
    this.tiles.push({ o, body, p, t: 0, st: 'up', hx, hz, c: Math.cos(ry), s: Math.sin(ry) });
  },
  // a lift that goes up and down beside a deck
  lift(L, p, y0, y1) {
    const o = piece(L, 'platform_4x4x1_green', p.x, y0 - U, p.z);
    const body = L.kin(new CANNON.Box(new CANNON.Vec3(3.2, 0.8, 3.2)), p.x, y0 - 0.8, p.z, 'mover');
    const lf = { o, body, p, y0, y1, t: 0, y: y0 };
    L.updaters.push((dt, tt) => {
      // 3 s waiting at the bottom, 6 s up, 3 s at the top, 6 s down
      const c = tt % 18, k = c < 3 ? 0 : c < 9 ? (c - 3) / 6 : c < 12 ? 1 : 1 - (c - 12) / 6, s = k * k * (3 - 2 * k);
      const y = y0 + (y1 - y0) * s, v = (y - lf.y) / Math.max(dt, 1e-4); lf.y = y;
      body.position.y = y - 0.8; body.velocity.set(0, v, 0); o.position.y = y - U;
    });
    this.lifts.push(lf);
  },
  // a curved line on the island's south side, everyone facing the lighthouse
  spawn(i) { const row = Math.floor(i / 8), col = i % 8, a = PI / 2 + (col - 3.5) * 0.15 + (row % 2) * 0.075, p = polar(22.4 + row * 2, a); return { x: p.x, y: 0, z: p.z, facing: Math.atan2(-p.x, -p.z) }; },
  onFall(r) {
    // in the water: out. (Stuck somewhere dry: back onto the highest deck below you that is still above the sea.)
    if (r.pos.y < this.seaY + 0.6) { fx.burst(V(r.pos.x, this.seaY + 0.3, r.pos.z), 0x9fe6ff, 18, 6); G.eliminate(r); return; }
    const ys = [0, ...DECKS].filter((y) => y <= r.pos.y + 0.5 && y > this.seaY + 1.5), y = ys.length ? Math.max(...ys) : null;
    if (y == null) { G.eliminate(r); return; }
    const p = polar(y ? RR : 21.6, rand(0, PI * 2), y); r.reset(p.x, y + 2, p.z); if (r.ai) r.ai.nav = null;
  },
  target(r, dt) {
    const tg = this.nav.steer(r, dt, { noise: 0.5, replan: 2.5 }); if (!tg) return tg;
    tg.noDodge = true; // (sidestepping on a ramp just takes you into the wall)
    // a ball rolling down at me: hop over it when it's a few steps away
    if (r.grounded && !tg.stop) for (const b of this.balls) {
      const rx = r.pos.x - b.o.position.x, rz = r.pos.z - b.o.position.z, sp = Math.hypot(b.v.x, b.v.z) || 1;
      if (Math.abs(b.o.position.y - b.r - r.pos.y) > 2.2) continue;
      const along = (rx * b.v.x + rz * b.v.z) / sp, perp = Math.abs(rx * b.v.z - rz * b.v.x) / sp;
      if (perp < 1.7 && along > 2.6 && along < 5.2) { if (r.ai.ballJ !== b) { r.ai.ballJ = b; r.ai.ballOk = Math.random() < 0.35 + r.ai.skill * 0.6; } if (r.ai.ballOk) tg.jump = true; break; }
    }
    return tg;
  },
  update(dt) {
    this.tt += dt;
    this.seaY = Math.min(TOP - 3, seaAtT(this.tt)); sea.position.y = this.seaY; G.level.killY = this.seaY + 0.25;
    if (this.tt > 4 && !this.warned) { this.warned = 1; toast(t('The sea is rising! Climb!')); }
    for (const tl of this.tiles) {
      if (tl.st === 'up') {
        for (const r of G.runners) { if (r.out || !r.grounded || Math.abs(r.pos.y - tl.p.y) > 0.5) continue; const dx = r.pos.x - tl.p.x, dz = r.pos.z - tl.p.z, lx = dx * tl.c - dz * tl.s, lz = dx * tl.s + dz * tl.c; if (Math.abs(lx) < tl.hx + 0.3 && Math.abs(lz) < tl.hz + 0.3) { tl.st = 'shake'; tl.t = 0; break; } }
      } else tl.t += dt;
      if (tl.st === 'shake') { tl.o.position.x = tl.p.x + Math.sin(tl.t * 60) * 0.08; if (tl.t > 0.7) { tl.st = 'down'; tl.t = 0; } }
      else if (tl.st === 'down') { const y = tl.p.y - tl.t * tl.t * 9; tl.body.position.y = y - 0.8; tl.o.position.y = y - U; tl.o.position.x = tl.p.x; if (tl.t > 1.2) { tl.o.visible = false; tl.body.collisionResponse = false; } if (tl.t > 3.4) { tl.st = 'up'; tl.t = 0; tl.o.visible = true; tl.body.collisionResponse = true; tl.body.position.y = tl.p.y - 0.8; tl.o.position.y = tl.p.y - U; fx.burst(V(tl.p.x, tl.p.y + 0.3, tl.p.z), 0xffffff, 8, 3); } }
    }
    // balls rolling down the ramps
    if (this.tt > 6) for (const rp of this.ramps) { rp.next -= dt * rp.balls; if (rp.next <= 0) { rp.next = rand(3.2, 5.5); this.ball(rp); } }
    for (const b of this.balls) {
      b.k -= (b.sp / b.rp.len) * dt; const s = b.rp.at(Math.max(0, b.k)), p = polar(b.lane, s.a, s.y + b.r);
      b.v.copy(p).sub(b.o.position).divideScalar(Math.max(dt, 1e-4)); b.o.position.copy(p); b.o.rotateOnWorldAxis(V(-Math.sin(s.a), 0, Math.cos(s.a)).normalize(), -(b.sp * dt) / b.r * b.rp.dir);
      // (what the ball hits gets knocked down the ramp and a little towards the tower, so it stays inside the walls)
      const kn = V(b.v.x, 0, b.v.z).normalize().multiplyScalar(0.85).addScaledVector(V(-p.x, 0, -p.z).normalize(), 0.4).normalize().multiplyScalar(7);
      b.body.position.set(p.x, p.y, p.z); b.body.velocity.set(kn.x, b.v.y, kn.z);
      if (b.k <= 0) { fx.burst(p, 0xffffff, 10, 4); b.dead = true; }
    }
    if (this.balls.some((b) => b.dead)) { for (const b of this.balls) if (b.dead) { b.o.removeFromParent(); b.o.geometry.dispose(); b.o.material.dispose(); world.removeBody(b.body); const i = G.level.bodies.indexOf(b.body); if (i >= 0) G.level.bodies.splice(i, 1); } this.balls = this.balls.filter((b) => !b.dead); this.dodge = this.balls; }
    for (const r of G.runners) if (!r.out && !r.finished && r.pos.y > TOP - 0.6 && Math.hypot(r.pos.x, r.pos.z) < RD - 0.4) G.finish(r); // (on the top deck itself, not still on the ramp)
  },
  progress(r) { return clamp(r.pos.y / TOP, 0, 1); },
};

Object.assign(MODES, { seatower: tower });
MODE_LIST.push(tower);
