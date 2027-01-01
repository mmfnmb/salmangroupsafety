// The sky round the classic maps, in the same style as the fantasy maps: every big floor gets a lump of earth and
// rock hanging under it (so the map looks like an island floating in the sky, not a thin plate), little floating
// islands all round with trees, flowers, castles and windmills, a sea of clouds far below, and party balloons.
// Uses the Kenney pieces (CC0) when they have loaded; Level.scenery falls back to the old trees and towers if not.
import { THREE, M, PI, rand, pick, place, save } from './core.js';

export const skylandReady = () => !!(M['kn/pf-tree'] && M['kn/mg-castle']);

// a lump of earth: a rounded square on top (it fits under square floors) that turns round, lumpy and rocky lower down
// (pal: the colours from the top down: grass, earth, deep earth, rock; the story worlds pass their own)
const rockGeos = {}; let grassGeo = null;
const n2 = (a, k) => Math.sin(a * 5 + k * 7.3) * 0.5 + Math.sin(a * 11 - k * 3.1) * 0.3 + Math.sin(a * 3 + k * 13) * 0.2;
export function rockCone(pal = [0x6a8f3e, 0x9a6238, 0x7a4c2e, 0x77736f]) {
  const key = pal.join(','); if (rockGeos[key]) return rockGeos[key];
  const g = new THREE.CylinderGeometry(1, 1, 1, 18, 7, false); g.translate(0, -0.5, 0);
  const pos = g.attributes.position, cols = [], cGrass = new THREE.Color(pal[0]), cDirt = new THREE.Color(pal[1]), cDeep = new THREE.Color(pal[2]), cRock = new THREE.Color(pal[3]), tmp = new THREE.Color();
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i), y = pos.getY(i), z = pos.getZ(i), k = Math.min(1, Math.max(0, -y)), r0 = Math.hypot(x, z);
    if (r0 > 1e-4) {
      const a = Math.atan2(z, x), sq = 1 / Math.max(Math.abs(Math.cos(a)), Math.abs(Math.sin(a)));
      const round = Math.min(1, k / 0.3), shape = sq * (1 - round) + round * 1.02;
      const R = shape * Math.max(0.06, 1 - 0.94 * Math.pow(k, 0.85)) * (1 + (k > 0.05 ? 0.13 * n2(a, k) : 0));
      pos.setXYZ(i, Math.cos(a) * R * (r0 > 0.5 ? 1 : 0), y + (k > 0.05 && k < 0.98 ? 0.04 * n2(a * 2, k) : 0), Math.sin(a) * R * (r0 > 0.5 ? 1 : 0));
    }
    if (k < 0.05) tmp.copy(cGrass); else if (k < 0.45) tmp.copy(cDirt).lerp(cDeep, (k - 0.05) / 0.4); else tmp.copy(cDeep).lerp(cRock, Math.min(1, (k - 0.45) / 0.3));
    cols.push(tmp.r, tmp.g, tmp.b);
  }
  g.setAttribute('color', new THREE.Float32BufferAttribute(cols, 3)); g.computeVertexNormals();
  return (rockGeos[key] = g);
}
// the grassy top of a little island: a fat disc, green on top with an earth rim
function grassTop() {
  if (grassGeo) return grassGeo;
  const g = new THREE.CylinderGeometry(1, 0.97, 1, 20, 1, false); g.translate(0, -0.5, 0);
  const pos = g.attributes.position, cols = [], top = new THREE.Color(0x7ccf55), side = new THREE.Color(0x9a6238);
  for (let i = 0; i < pos.count; i++) { const c = pos.getY(i) > -0.01 ? top : side; cols.push(c.r, c.g, c.b); }
  g.setAttribute('color', new THREE.Float32BufferAttribute(cols, 3)); g.computeVertexNormals();
  return (grassGeo = g);
}
const mats = {};
const mat = (k) => (mats[k] ||= new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.95, metalness: 0, flatShading: k === 'rock' }));

function instMesh(L, geo, material, list, shadows) {
  if (!list.length) return;
  const m = new THREE.InstancedMesh(geo, material, list.length), o = new THREE.Object3D();
  list.forEach((t, i) => { o.position.set(t.x, t.y, t.z); o.rotation.set(0, t.ry || 0, 0); o.scale.set(t.sx, t.sy, t.sz); o.updateMatrix(); m.setMatrixAt(i, o.matrix); });
  m.instanceMatrix.needsUpdate = true; m.castShadow = false; m.receiveShadow = shadows; m.userData.static = true; L.root.add(m);
}

// the floors of the map: the flat static boxes big enough to stand a crowd on
export function floorsOf(L) {
  const out = [];
  for (const b of L.bodies) {
    if (b.type !== 2 /* STATIC */ || b.shapes.length !== 1 || b.shapes[0].type !== 4 /* BOX */) continue;
    const q = b.quaternion; if (Math.abs(q.x) > 0.01 || Math.abs(q.z) > 0.01 || Math.abs(q.y) > 0.01) continue;
    const h = b.shapes[0].halfExtents, p = b.position;
    if (h.x < 3 || h.z < 3 || h.y > 2.6 || p.y + h.y < -6 || p.y + h.y > 40) continue;
    out.push({ x: p.x, z: p.z, hx: h.x, hz: h.z, bottom: p.y - h.y, top: p.y + h.y });
  }
  // a floor that sits right on top of a bigger one doesn't need its own
  const over = (f, g) => Math.abs(f.x - g.x) < f.hx + g.hx - 0.5 && Math.abs(f.z - g.z) < f.hz + g.hz - 0.5;
  return out.filter((f) => !out.some((g) => g !== f && over(f, g) && g.top < f.bottom + 0.3 && g.top > f.bottom - 30)).slice(0, 48);
}

export function skyland(L, z0, z1, spread = 30, opts = {}) {
  const lite = save.quality === 'low';   // weak phones: fewer islands and clouds
  const rocks = [], tops = [], trees = { 'kn/pf-tree': [], 'kn/pf-tree-pine': [], 'kn/cf-tree': [], 'kn/cf-tree-large': [] }, flowers = { 'kn/pf-flowers': [], 'kn/pf-mushrooms': [], 'kn/pf-flowers-tall': [], 'kn/pf-grass': [] };
  // 1. earth and rock under every floor
  const fl = floorsOf(L), near = (x, z, pad) => fl.some((f) => Math.abs(x - f.x) < f.hx + pad && Math.abs(z - f.z) < f.hz + pad);
  for (const f of fl) {
    const h = Math.min(26, Math.max(5, Math.max(f.hx, f.hz) * 0.55));
    rocks.push({ x: f.x, y: f.bottom + 0.02, z: f.z, sx: f.hx * 0.995, sy: h, sz: f.hz * 0.995 });
  }
  // 2. little islands on both sides, and a few big ones with a castle or a windmill
  const zA = Math.max(z0, z1) + 40, zB = Math.min(z0, z1) - 40, isl = [];
  for (let z = zA; z > zB; z -= rand(16, 24)) for (const sd of [-1, 1]) {
    if (Math.random() < (lite ? 0.55 : 0.15)) continue;
    isl.push({ x: sd * rand(spread + 10, spread + 46), y: rand(-16, 6), z: z + rand(-6, 6), r: rand(3.5, 8) });
  }
  const bigs = opts.towers || [[-50, (z0 + z1) / 2, 3], [55, Math.min(z0, z1) + 20, 3.4], [-40, Math.min(z0, z1) - 20, 3.6]];
  for (const [x, z] of bigs) isl.push({ x: x + Math.sign(x || 1) * 8, y: rand(-10, -4), z, r: rand(11, 14), big: true });
  // (a map that is not round x = 0, like the looping race: move islands off the track, and keep the ones near it low)
  for (const s of isl) {
    const sd = Math.sign(s.x) || 1;
    for (let k = 0; k < 6 && near(s.x, s.z, s.r + 4); k++) s.x += sd * 14;
    if (near(s.x, s.z, s.r + 4)) s.skip = true; else if (near(s.x, s.z, s.r + 22)) s.y = Math.min(s.y, -9);
  }
  for (let k = isl.length - 1; k >= 0; k--) if (isl[k].skip) isl.splice(k, 1);
  const pickBig = [['kn/mg-castle', 11], ['kn/mg-windmill', 8], ['kn/mg-castle', 11], ['kn/mg-structure-windmill', 7]];
  isl.forEach((s, i) => {
    tops.push({ x: s.x, y: s.y, z: s.z, sx: s.r, sy: 0.9, sz: s.r, ry: rand(0, 6) });
    rocks.push({ x: s.x, y: s.y - 0.85, z: s.z, sx: s.r * 0.98, sy: s.r * rand(1.1, 1.7), sz: s.r * 0.98, ry: rand(0, 6) });
    if (s.big) {
      const [name, sc] = pickBig[i % pickBig.length];
      if (M[name]) place(name, s.x, s.y, s.z, sc, Math.atan2(-s.x, 0) + rand(-0.4, 0.4), L.root);
      for (let k = 0; k < 4; k++) { const a = rand(0, PI * 2), d = s.r * rand(0.6, 0.85); trees[pick(['kn/pf-tree', 'kn/cf-tree-large', 'kn/pf-tree-pine'])].push({ x: s.x + Math.cos(a) * d, y: s.y, z: s.z + Math.sin(a) * d, s: rand(2.4, 3.2), ry: rand(0, 6) }); }
    } else {
      const nT = s.r > 6 ? 3 : s.r > 4.5 ? 2 : 1;
      for (let k = 0; k < nT; k++) { const a = rand(0, PI * 2), d = k ? s.r * rand(0.3, 0.6) : rand(0, s.r * 0.25); trees[pick(Object.keys(trees))].push({ x: s.x + Math.cos(a) * d, y: s.y, z: s.z + Math.sin(a) * d, s: rand(2.0, 3.0), ry: rand(0, 6) }); }
    }
    for (let k = 0; k < (s.big ? 7 : 3); k++) { const a = rand(0, PI * 2), d = s.r * rand(0.2, 0.85); flowers[pick(Object.keys(flowers))].push({ x: s.x + Math.cos(a) * d, y: s.y, z: s.z + Math.sin(a) * d, s: rand(1.4, 2.2), ry: rand(0, 6) }); }
  });
  instMesh(L, rockCone(), mat('rock'), rocks, false);
  instMesh(L, grassTop(), mat('grass'), tops, true);
  for (const n in trees) if (trees[n].length && M[n]) L.inst(n, trees[n], false);
  for (const n in flowers) if (flowers[n].length && M[n]) L.inst(n, flowers[n], false);
  // 3. clouds: some up high (as before), and a sea of them far below
  const up = [], low = [];
  for (let i = 0; i < 24; i++) up.push({ x: rand(-120, 120), y: rand(16, 36), z: rand(Math.min(z0, z1) - 60, Math.max(z0, z1) + 50), s: rand(3, 7), ry: rand(0, 6) });
  for (let i = 0; i < (lite ? 12 : 34); i++) low.push({ x: pick([-1, 1]) * rand(0, 150), y: rand(-46, -28), z: rand(Math.min(z0, z1) - 90, Math.max(z0, z1) + 80), s: rand(5, 10), ry: rand(0, 6) });
  ['Cloud_1', 'Cloud_2', 'Cloud_3'].forEach((n, k) => { if (M[n]) L.inst(n, [...up, ...low].filter((_, i) => i % 3 === k), false); });
  // 4. party balloons bobbing in the air round the map
  balloons(L, z0, z1, spread, lite ? 10 : 22, near);
}

const BCOL = [0xff4d4d, 0xff9a3d, 0xffd93d, 0x5fd35f, 0x4db8ff, 0x7a6bff, 0xc86bff];
let bGeo = null, sGeo = null, bMat = null, sMat = null;
export function balloons(L, z0, z1, spread = 30, n = 22, near = () => false) {
  bGeo ||= new THREE.SphereGeometry(1, 16, 12); sGeo ||= new THREE.CylinderGeometry(0.03, 0.03, 3.5, 4);
  bMat ||= new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.3, metalness: 0.05 }); sMat ||= new THREE.MeshBasicMaterial({ color: 0xffffff });
  const bm = new THREE.InstancedMesh(bGeo, bMat, n), sm = new THREE.InstancedMesh(sGeo, sMat, n), c = new THREE.Color(), list = [];
  for (let k = 0; k < n; k++) {
    bm.setColorAt(k, c.setHex(BCOL[k % BCOL.length]));
    const b = { x: pick([-1, 1]) * rand(spread + 2, spread + 34), y: rand(2, 22), z: rand(Math.min(z0, z1) - 20, Math.max(z0, z1) + 20), ph: rand(0, 6) };
    for (let j = 0; j < 6 && near(b.x, b.z, 4); j++) b.x += Math.sign(b.x) * 10;   // never right over the track
    list.push(b);
  }
  bm.frustumCulled = sm.frustumCulled = false; L.root.add(bm, sm);
  const o = new THREE.Object3D(), put = (tt) => {
    list.forEach((b, k) => {
      const rz = Math.sin(tt * 0.7 + b.ph) * 0.12, y = b.y + Math.sin(tt * 0.8 + b.ph) * 1.2;
      o.position.set(b.x, y, b.z); o.rotation.set(0, 0, rz); o.scale.set(1.3, 1.6, 1.3); o.updateMatrix(); bm.setMatrixAt(k, o.matrix);
      o.position.set(b.x + Math.sin(rz) * 3.4, y - Math.cos(rz) * 3.4, b.z); o.scale.set(1, 1, 1); o.updateMatrix(); sm.setMatrixAt(k, o.matrix);
    });
    bm.instanceMatrix.needsUpdate = sm.instanceMatrix.needsUpdate = true;
  };
  put(0); L.updaters.push((dt, tt) => put(tt));
}
