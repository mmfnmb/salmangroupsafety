// Hats, glasses, wings, tails... made from simple shapes and bound to Bolt's own bones (head, back or hips),
// so they sit exactly on him and move with every step. Everything here is our own design.
// Builders work in Bolt's body space turned so that y is up and z is the front (units: 1/1000 of the mesh).
// Landmarks: top of the head (0, 29.5, 0) (its horns are separate), head side x 9.3 at y 21, front 7.5, back 7.4;
// eyes (±5.4, 22.7, 7.0); ears start at (±5.5, 27.4, -0.3); back of the body z -4.4 at y 12; hips back (0, 6.5, -4.0).
import { THREE, BD } from './core.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { t } from './i18n.js';
import { suitMesh } from './suits.js';
import { BEARD_A, BEARD_W, BEARD_IDX } from './beard-data.js';

const V3 = (x, y, z) => new THREE.Vector3(x, y, z);
const place = (g, p = [0, 0, 0], r = [0, 0, 0], s = [1, 1, 1]) => g.applyMatrix4(new THREE.Matrix4().compose(V3(...p), new THREE.Quaternion().setFromEuler(new THREE.Euler(...r)), V3(...(Array.isArray(s) ? s : [s, s, s]))));
const cyl = (rt, rb, h, seg = 20) => new THREE.CylinderGeometry(rt, rb, h, seg);
const sph = (r, ws = 16, hs = 12, ts = 0, tl = Math.PI) => new THREE.SphereGeometry(r, ws, hs, 0, Math.PI * 2, ts, tl);
const tor = (R, r, arc = Math.PI * 2, ts = 32) => new THREE.TorusGeometry(R, r, 8, ts, arc);
const box = (w, h, d) => new THREE.BoxGeometry(w, h, d);
const cone = (r, h, seg = 16, hs = 1) => new THREE.ConeGeometry(r, h, seg, hs);
// a rod from a to b
function seg(a, b, r, s = 8) { const A = V3(...a), B = V3(...b), d = B.clone().sub(A), g = cyl(r, r, d.length(), s); g.applyMatrix4(new THREE.Matrix4().compose(A.clone().add(B).multiplyScalar(0.5), new THREE.Quaternion().setFromUnitVectors(V3(0, 1, 0), d.normalize()), V3(1, 1, 1))); return g; }
function ext(pts, depth, bevel = 0.25) { const sh = new THREE.Shape(pts.map(([x, y]) => new THREE.Vector2(x, y))); const g = new THREE.ExtrudeGeometry(sh, { depth, bevelEnabled: bevel > 0, bevelThickness: bevel, bevelSize: bevel, bevelSegments: 2, curveSegments: 10 }); g.translate(0, 0, -depth / 2); return g; }
function heartPts(s) { const p = []; for (let i = 0; i < 40; i++) { const a = (i / 40) * Math.PI * 2; p.push([s * 16 * Math.sin(a) ** 3 / 17, s * (13 * Math.cos(a) - 5 * Math.cos(2 * a) - 2 * Math.cos(3 * a) - Math.cos(4 * a)) / 17]); } return p; }
function starPts(R, r, n = 5) { const p = []; for (let i = 0; i < n * 2; i++) { const a = (i / (n * 2)) * Math.PI * 2 + Math.PI / 2, q = i % 2 ? r : R; p.push([Math.cos(a) * q, Math.sin(a) * q]); } return p; }
// mirror a piece to the other side (x -> -x), keeping its faces the right way round
function mirror(g) { g = (g.index ? g.toNonIndexed() : g.clone()); g.scale(-1, 1, 1); const p = g.attributes.position, n = g.attributes.normal; for (let i = 0; i < p.count; i += 3) for (const a of [p, n]) if (a) { for (let k = 0; k < a.itemSize; k++) { const t1 = a.array[(i + 1) * a.itemSize + k]; a.array[(i + 1) * a.itemSize + k] = a.array[(i + 2) * a.itemSize + k]; a.array[(i + 2) * a.itemSize + k] = t1; } } return g; }
// bend a piece: every point moves by f(x, y, z) -> [dx, dy, dz]
function bend(g, f) { const p = g.attributes.position; for (let i = 0; i < p.count; i++) { const d = f(p.getX(i), p.getY(i), p.getZ(i)); p.setXYZ(i, p.getX(i) + d[0], p.getY(i) + d[1], p.getZ(i) + d[2]); } g.computeVertexNormals(); return g; }
const both = (g, c, o) => [P(g, c, o), P(mirror(g), c, o)];
// a part: geometry + colour (or a colour function of the position) + glow + shine (metal)
function P(geo, color, o = {}) { return { geo, color, glow: o.glow || 0, shine: o.shine || 0 }; }
// the real beard (cut from a CC0 model and wrapped onto Bolt's face, see beard-data.js).
// Both sides of every triangle are kept, so it looks solid from below and from the sides.
function beardGeo(data) {
  const b64 = (s) => Uint8Array.from(atob(s), (c) => c.charCodeAt(0)).buffer;
  const P = new Int16Array(b64(data)), I = new Uint16Array(b64(BEARD_IDX)), pos = [];
  const at = (k) => [P[k * 3] / 100, P[k * 3 + 1] / 100, P[k * 3 + 2] / 100];
  for (let i = 0; i < I.length; i += 3) { const a = at(I[i]), b = at(I[i + 1]), c = at(I[i + 2]); pos.push(...a, ...b, ...c, ...a, ...c, ...b); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.computeVertexNormals(); return g;
}
const CAP = (theta = 1.02, sx = 10.1, sy = 9.3, sz = 9.0) => place(sph(1, 28, 14, 0, theta), [0, 21.2, 0.4], [0, 0, 0], [sx, sy, sz]);

const HEAD = 'Head', BACK = 'Torso', HIPS = 'Hips';
const G = (id, slot, name, price, bone, build, o = {}) => ({ id, slot, name, price, gear: true, bone, build, ...o });
export const GEAR = [
  // ---- hats (the head without its horns: top at y 29.5, centre about (0, 21.85, 0), half-width 9.3)
  G('g-tophat', 'head', t('Top Hat'), 160, HEAD, () => [P(place(cyl(5.4, 5.4, 0.5, 28), [0, 29.6, 0.3]), 0x16161e), P(place(cyl(3.35, 3.55, 6.2, 24), [0, 32.9, 0.3]), 0x16161e), P(place(cyl(3.6, 3.62, 1.2, 24), [0, 30.5, 0.3]), 0xd8261c)]),
  G('g-cowboy', 'head', t('Cowboy Hat'), 180, HEAD, () => [
    P(bend(place(cyl(12.8, 12.8, 0.6, 36), [0, 25.6, 0.4], [0, 0, 0], [1, 1, 0.84]), (x) => [0, (x * x) / 48, 0]), 0x9a5a2a),
    P(place(cyl(7.0, 9.2, 6.2, 28), [0, 28.8, 0.4], [0, 0, 0], [1, 1, 0.86]), 0x9a5a2a), P(place(cyl(9.0, 9.3, 1.1, 28), [0, 26.4, 0.4], [0, 0, 0], [1, 1, 0.87]), 0x3a2010)], { noEars: true }),
  G('g-khelm', 'head', t('Knight Helm'), 260, HEAD, () => { const out = [P(bend(place(new THREE.BoxGeometry(1.2, 1.5, 9.4, 1, 1, 12), [0, 30.2, 0.3]), (x, y, z) => [0, -((z - 0.3) ** 2) / 12, 0]), 0xffc83a, { shine: 0.9 })];
    [[-0.6, 31.3], [-1.6, 31.05], [-2.5, 30.7], [-3.8, 29.9], [-4.9, 28.8]].forEach(([z, y], k, A) => { const n = A[Math.min(k + 1, A.length - 1)], pr = A[Math.max(k - 1, 0)], a = Math.atan2(pr[1] - n[1], pr[0] - n[0]);
      out.push(P(place(sph(1, 12, 8), [0, y + 0.5, z], [-a, 0, 0], [1.0 - k * 0.08, 1.0, 1.9]), k % 2 ? 0xd8202a : 0xff3a3a)); });
    return out; }, { noEars: true, cap: { kind: 'helmet', pat: 'stripe', c: [0xd4dae4, 0xffc83a, 0], trim: 0xffc83a, metal: 0.6, rough: 0.34, scale: 0.6 } }),
  G('g-cap', 'head', t('Baseball Cap'), 90, HEAD, () => [P(place(cyl(5.8, 5.8, 0.5, 24), [0, 25.9, 10.5], [0.16, 0, 0], [1, 1, 0.72]), 0x1d6fe8), P(place(sph(0.8), [0, 30.2, 0.2]), 0xffffff), P(place(box(5.6, 2.4, 0.3), [0, 27.5, 7.55], [-0.45, 0, 0]), 0xffffff)], { noEars: true, cap: { cut: 25.7, pat: 'solid', c: [0x1d6fe8, 0, 0] } }),
  G('g-propeller', 'head', t('Propeller Cap'), 150, HEAD, () => [P(place(cyl(0.35, 0.35, 2.4, 8), [0, 31.1, 0.2]), 0x333333), P(place(sph(0.7), [0, 32.4, 0.2]), 0xffd23f, { shine: 1 }), P(place(box(9, 0.3, 1.4), [0, 32.4, 0.2], [0, 0.4, 0.12]), 0xe8303a), P(place(box(9, 0.3, 1.4), [0, 32.4, 0.2], [0, 0.4 + Math.PI / 2, -0.12]), 0x1d6fe8)], { noEars: true, spin: true, cap: { cut: 25.7, pat: 'quarters', c: [0xe8303a, 0xffd23f, 0x1d6fe8, 0x2ec45a] } }),
  G('g-chef', 'head', t('Chef Hat'), 120, HEAD, () => { const out = [P(place(cyl(3.3, 3.3, 2.8, 24), [0, 30.4, 0]), 0xffffff)]; for (let k = 0; k < 6; k++) { const a = (k / 6) * Math.PI * 2; out.push(P(place(sph(1.75), [Math.cos(a) * 2.1, 32.6, Math.sin(a) * 2.1]), 0xffffff)); } out.push(P(place(sph(2.4), [0, 33.4, 0]), 0xffffff)); return out; }),
  G('g-halo', 'head', t('Halo'), 300, HEAD, () => [P(place(tor(4.0, 0.5, Math.PI * 2, 40), [0, 34.3, -0.6], [Math.PI / 2 - 0.12, 0, 0]), 0xffe27a, { glow: 1.4 })]),
  G('g-viking', 'head', t('Viking Helmet'), 220, HEAD, () => {
    const horn = bend(place(cone(1.45, 7.5, 14, 8), [0, 3.75, 0]), (x, y) => [((y / 7.5) ** 2) * 3.2, 0, 0]);
    place(horn, [8.0, 26.4, 0.2], [0, 0, -0.6]);
    return [...both(horn, 0xfff1dc), P(place(box(1.4, 2.6, 0.5), [0, 25.0, 8.2], [-0.12, 0, 0]), 0xb7bfcc, { shine: 0.8 })]; }, { noEars: true, cap: { cut: 25.4, pat: 'solid', c: [0x9aa4b4, 0, 0], trim: 0x9a7a3a, metal: 0.8, rough: 0.3 } }),
  G('g-unicorn', 'head', t('Unicorn Horn'), 260, HEAD, () => [P(place(cone(1.25, 7.5, 16, 10), [0, 31.6, 4.4], [0.5, 0, 0]), (x, y, z) => (Math.sin(y * 2.6 + Math.atan2(x, z - 4.4)) > 0 ? 0xffd6f2 : 0xb8e8ff), { glow: 0.25 })]),
  G('g-flowers', 'head', t('Flower Crown'), 140, HEAD, () => {
    const out = [P(place(tor(7.4, 0.32, Math.PI * 2, 40), [0, 27.2, 1.2], [Math.PI / 2 - 0.08, 0, 0], [1, 0.8, 1]), 0x3fa04a)];
    const cols = [0xff6fae, 0xffffff, 0xb07cff, 0xffd23f];
    [-0.6, -0.2, 0.2, 0.6, Math.PI - 0.45, Math.PI, Math.PI + 0.45].forEach((a, i) => { const x = Math.sin(a) * 7.45, z = Math.cos(a) * 5.95 + 1.2, y = 27.2 + Math.cos(a) * 0.45; out.push(P(place(sph(0.65), [x, y + 0.4, z]), 0xffd23f));
      for (let k = 0; k < 5; k++) { const b = (k / 5) * Math.PI * 2; out.push(P(place(sph(0.72, 8, 6), [x + Math.cos(b) * 0.95, y + 0.4 + Math.sin(b) * 0.95, z], [0, a, 0], [1, 1, 0.5]), cols[i % 4])); } });
    return out; }),
  G('g-phones', 'head', t('Headphones'), 200, HEAD, () => { const cup = place(cyl(3.0, 3.0, 1.9, 20), [10.0, 20.6, 0], [0, 0, Math.PI / 2]); const pad = place(cyl(2.6, 2.6, 0.9, 20), [9.35, 20.6, 0], [0, 0, Math.PI / 2]);
    return [P(place(tor(10.6, 0.75, Math.PI, 32), [0, 20.6, 0]), 0x1a1a24), ...both(cup, 0x3fd6c8), ...both(pad, 0x1a1a24)]; }, { noEars: true }),
  G('g-boppers', 'head', t('Antenna Boppers'), 110, HEAD, () => [...both(seg([2.0, 28.8, 0.5], [3.6, 35.5, 0.8], 0.22), 0x1a1a24), ...both(place(sph(1.15), [3.7, 36.0, 0.8]), 0xff5fb8, { glow: 0.6 })]),
  G('g-pirate', 'head', t('Pirate Hat'), 200, HEAD, () => [P(bend(place(ext(starPts(13, 9.6, 3), 0.6, 0.35), [0, 27.4, 1.0], [Math.PI / 2 - 0.08, 0, 0]), (x, y, z) => [0, Math.max(0, x * x + (z - 1) * (z - 1) - 49) / 32, 0]), 0x1a1a1a), P(place(sph(1.15), [0, 28.9, 8.5]), 0xffffff), ...both(seg([0.8, 28.0, 8.5], [2.2, 27.5, 8.2], 0.3), 0xffffff)], { noEars: true, cap: { cut: 27.0, pat: 'solid', c: [0x1a1a1a, 0, 0] } }),
  G('g-grad', 'head', t('Graduation Cap'), 160, HEAD, () => [P(place(box(13.5, 0.6, 13.5), [0, 30.4, 0.2], [0, Math.PI / 4, 0]), 0x1a1a24), P(seg([0, 30.9, 0.2], [6.3, 30.9, 0.2], 0.2), 0xffd23f), P(seg([6.3, 30.9, 0.2], [6.3, 26.0, 0.2], 0.22), 0xffd23f), P(place(cyl(0.55, 0.75, 1.8), [6.3, 25.2, 0.2]), 0xffd23f)], { noEars: true, cap: { cut: 26.0, pat: 'solid', c: [0x1a1a24, 0, 0] } }),
  G('g-beret', 'head', t('Beret'), 110, HEAD, () => [P(place(sph(8.8, 24, 10), [0.8, 28.4, 0.2], [0, 0, 0.2], [1, 0.33, 0.95]), 0xd8261c), P(place(cyl(0.3, 0.45, 1.2), [1.3, 31.3, 0.2], [0, 0, 0.2]), 0x8a1010)], { noEars: true }),
  G('g-bow', 'head', t('Big Bow'), 90, HEAD, () => [P(place(sph(1), [-1.8, 28.8, 5.2], [0, 0, 0.35], [2.6, 1.9, 1.0]), 0xff4f9a), P(place(sph(1), [-6.6, 27.2, 5.2], [0, 0, 0.35], [2.6, 1.9, 1.0]), 0xff4f9a), P(place(sph(1.15), [-4.2, 28.0, 5.7]), 0xff7ab8)]),
  G('g-devil', 'head', t('Little Horns'), 100, HEAD, () => both(place(cone(1.0, 3.6, 12), [2.9, 30.4, 1.6], [0.25, 0, -0.35]), 0xe8202a, { glow: 0.15 })),
  G('g-santa', 'head', t('Winter Hat'), 150, HEAD, () => [P(bend(place(cone(8.7, 11, 24, 10), [0, 31.5, 0.4], [0, 0, 0], [1, 1, 0.9]), (x, y) => { const k = Math.max(0, (y - 26) / 11); return [0, -k * k * 2.2, -k * k * 6.5]; }), 0xd8261c), P(place(tor(8.8, 1.35, Math.PI * 2, 32), [0, 26.2, 0.4], [Math.PI / 2, 0, 0], [1, 0.88, 1]), 0xffffff), P(place(sph(1.7), [0, 34.6, -6.6]), 0xffffff)], { noEars: true }),
  G('g-shroom', 'head', t('Mushroom Hat'), 190, HEAD, () => { const out = [P(place(sph(11.4, 28, 12, 0, Math.PI / 2), [0, 25.0, 0.3], [0, 0, 0], [1, 0.62, 0.92]), 0xe8303a)];
    [[0, 7.0, 0], [5.8, 3.9, 5.0], [-6.4, 3.5, 3.8], [6.8, 3.2, -4.2], [-4.8, 4.6, -5.8], [0.6, 4.4, 7.8], [-9.0, 2.2, -1.2], [9.3, 2.2, 0.4]].forEach(([x, y, z]) => out.push(P(place(sph(1.35, 10, 8), [x, 25.0 + y, z + 0.3], [0, 0, 0], [1, 0.45, 1]), 0xffffff)));
    return out; }, { noEars: true }),
  // ---- glasses and face bits
  G('g-round', 'face', t('Round Glasses'), 80, HEAD, () => [...both(place(tor(2.35, 0.32, Math.PI * 2, 28), [5.4, 22.7, 8.0], [0, 0, 0], [1, 1.2, 1]), 0x1a1a24), P(seg([-3.1, 23.6, 8.4], [3.1, 23.6, 8.4], 0.28), 0x1a1a24), ...both(seg([7.7, 23.4, 7.3], [9.6, 23.6, -0.6], 0.26), 0x1a1a24)]),
  G('g-hearts', 'face', t('Heart Glasses'), 120, HEAD, () => { const h = place(ext(heartPts(2.9), 0.5, 0.2), [5.4, 22.4, 8.1]); return [...both(h, 0xff3f7f, { glow: 0.2 }), P(seg([-3.1, 23.6, 8.4], [3.1, 23.6, 8.4], 0.28), 0xff3f7f), ...both(seg([7.9, 23.4, 7.3], [9.6, 23.6, -0.6], 0.26), 0xff3f7f)]; }),
  G('g-stars', 'face', t('Star Glasses'), 140, HEAD, () => { const s = place(ext(starPts(3.2, 1.5), 0.5, 0.2), [5.4, 22.7, 8.1]); return [...both(s, 0xffd23f, { shine: 0.9, glow: 0.15 }), P(seg([-3.1, 23.6, 8.4], [3.1, 23.6, 8.4], 0.28), 0xffd23f, { shine: 0.9 }), ...both(seg([7.9, 23.4, 7.3], [9.6, 23.6, -0.6], 0.26), 0xffd23f, { shine: 0.9 })]; }),
  G('g-goggles', 'face', t('Ski Goggles'), 160, HEAD, () => [P(bend(place(new THREE.BoxGeometry(13.6, 3.6, 1.0, 16, 1, 1), [0, 27.7, 7.6], [-0.42, 0, 0]), (x) => [0, 0, -(x * x) / 22]), 0xff8a1f, { glow: 0.35, shine: 0.4 }), P(bend(place(new THREE.BoxGeometry(14.4, 4.3, 0.7, 16, 1, 1), [0, 27.7, 7.1], [-0.42, 0, 0]), (x) => [0, 0, -(x * x) / 22]), 0x1a1a24), P(place(tor(7.5, 0.42, Math.PI, 32), [0, 27.6, 1.0], [-Math.PI / 2, 0, 0], [1, 0.8, 1]), 0x1a1a24)]),
  G('g-monocle', 'face', t('Monocle'), 110, HEAD, () => [P(place(tor(2.4, 0.3, Math.PI * 2, 28), [5.4, 22.7, 8.0], [0, 0, 0], [1, 1.15, 1]), 0xffd23f, { shine: 1 }), P(seg([7.6, 21.0, 7.6], [8.6, 16.5, 6.4], 0.12), 0xffd23f, { shine: 1 })]),
  G('g-stache', 'face', t('Mustache'), 70, HEAD, () => [...both(place(sph(1, 12, 8), [2.2, 18.9, 8.15], [0, 0, -0.32], [2.5, 0.95, 0.9]), 0x4a2a16), ...both(place(sph(0.85, 10, 8), [4.4, 19.6, 7.75]), 0x4a2a16)]),
  G('g-beard', 'face', t('Viking Beard'), 180, HEAD, () => [P(beardGeo(BEARD_A), (x, y) => (Math.sin(x * 2.3 + y * 0.4) > 0.55 ? 0xb8501a : y < 14.5 ? 0xe07a2a : 0xd8641c))]),
  G('g-beardw', 'face', t('White Beard'), 200, HEAD, () => [P(beardGeo(BEARD_W), (x, y) => (Math.sin(x * 2.3 + y * 0.4) > 0.55 ? 0xcfd6e0 : 0xf4f6fa))]),
  G('g-nose', 'face', t('Clown Nose'), 60, HEAD, () => [P(place(sph(1.6, 16, 12), [0, 20.6, 8.6]), 0xe8202a, { shine: 0.2, glow: 0.1 })]),
  // ---- on the back
  G('g-angel', 'back', t('Angel Wings'), 400, BACK, () => { const out = []; [[0, 0], [1, 0.42], [2, 0.84]].forEach(([k, a]) => { const g = place(sph(1, 14, 10), [3.6 + k * 1.6, 15.2 - k * 1.6, -5.3 - k * 0.5], [0.35, -0.25, -0.75 + a], [1.9, 5.6, 0.55]); out.push(...both(g, 0xffffff, { glow: 0.18 })); }); return out; }),
  G('g-butterfly', 'back', t('Butterfly Wings'), 320, BACK, () => {
    const up = (x, y) => { const e = ((Math.abs(x) - 5.0) / 4.6) ** 2 + ((y - 14.8) / 3.9) ** 2; return e > 0.62 ? 0x1a1a24 : ((Math.abs(x) - 6.6) / 0.9) ** 2 + ((y - 16.4) / 0.9) ** 2 < 1 ? 0xffffff : e < 0.2 ? 0xffc23a : 0xff7a1f; };
    const lo = (x, y) => { const e = ((Math.abs(x) - 3.6) / 3.2) ** 2 + ((y - 10.8) / 2.6) ** 2; return e > 0.6 ? 0x1a1a24 : e < 0.25 ? 0xffd23f : 0xff9a1f; };
    return [...both(place(sph(1, 20, 12), [5.0, 14.8, -5.6], [0.25, -0.35, -0.35], [4.6, 3.9, 0.16]), up), ...both(place(sph(1, 20, 12), [3.6, 10.8, -5.2], [0.25, -0.35, 0.45], [3.2, 2.6, 0.16]), lo)]; }),
  G('g-fairy', 'back', t('Fairy Wings'), 360, BACK, () => [...both(place(sph(1, 16, 10), [4.6, 15.6, -5.5], [0.3, -0.35, -0.55], [2.6, 5.0, 0.25]), 0x9fe8ff, { glow: 0.9 }), ...both(place(sph(1, 16, 10), [3.6, 10.6, -5.2], [0.3, -0.35, 0.7], [1.8, 3.2, 0.25]), 0xd6b8ff, { glow: 0.9 })]),
  G('g-bat', 'back', t('Bat Wings'), 300, BACK, () => { const sh = place(ext([[0, 0], [3, 3.6], [7.5, 5.2], [10.2, 3.4], [9.2, 1.2], [7.6, 1.8], [6.6, -0.6], [4.8, 0.6], [3.6, -1.6], [2.2, -0.4]], 0.35, 0.15), [1.8, 13.4, -5.0], [0.25, -0.4, -0.3]); return both(sh, 0x5a2a8a, { glow: 0.12 }); }),
  G('g-jet', 'back', t('Jetpack'), 450, BACK, () => { const out = []; for (const s of [1, -1]) { out.push(P(place(cyl(1.75, 1.75, 6.4, 18), [s * 1.95, 12.6, -6.4]), 0xc8d0dc, { shine: 0.8 }), P(place(cone(1.75, 2.0, 18), [s * 1.95, 16.8, -6.4]), 0xe8303a), P(place(cyl(0.95, 1.25, 1.1, 14), [s * 1.95, 8.9, -6.4]), 0x333840, { shine: 0.5 }), P(place(cone(0.9, 2.6, 12), [s * 1.95, 7.1, -6.4], [Math.PI, 0, 0]), 0xffb03a, { glow: 1.6 })); } out.push(P(place(box(2.4, 5, 1.8), [0, 12.6, -5.2]), 0x4a5260, { shine: 0.4 })); return out; }, { fx: 'jet' }),
  G('g-foxtail', 'back', t('Fox Tail'), 220, HIPS, () => { const out = []; for (let i = 0; i < 8; i++) { const u = i / 7, y = 6.2 + 7 * u ** 1.4, z = -4.2 - 5.4 * Math.sin(u * 1.6), r = 1.1 + 1.9 * Math.sin(Math.PI * Math.min(1, u * 0.9 + 0.12)); out.push(P(place(sph(r, 12, 10), [0, y, z]), u > 0.82 ? 0xffffff : 0xff7a1f)); } return out; }),
  G('g-spikes', 'back', t('Dino Spikes'), 200, BACK, () => { const out = []; [[12.2, -4.5, 1.55], [9.7, -4.7, 1.9], [7.2, -4.5, 1.75], [4.9, -4.0, 1.35]].forEach(([y, z, s], i) => out.push(P(place(cone(1.05 * s, 2.6 * s, 4), [0, y, z - 0.9 * s], [-1.35, Math.PI / 4, 0], [1, 1, 0.55]), i % 2 ? 0xffb03a : 0xffd23f))); return out; }),
  G('g-shell', 'back', t('Turtle Shell'), 260, BACK, () => [P(place(sph(1, 20, 12, 0, Math.PI / 2), [0, 8.4, -4.1], [-Math.PI / 2, 0, 0], [6.7, 3.4, 4.3]), (x, y) => { const q = Math.round(x / 2.6), w = Math.round((y - 8.4 + (q % 2) * 1.3) / 2.6); return (Math.hypot(x - q * 2.6, y - 8.4 - w * 2.6 + (q % 2) * 1.3) > 1.15) ? 0x2a6a2a : 0x5aaa3a; }), P(place(tor(6.7, 0.5, Math.PI * 2, 32), [0, 8.4, -4.2], [0, 0, 0], [1, 0.64, 1]), 0xc8a24a)]),
  G('g-balloon', 'back', t('Balloon'), 90, BACK, () => [P(seg([1.4, 14.5, -4.6], [4.2, 33, -9.4], 0.08), 0xeeeeee), P(place(sph(3.2, 18, 14), [4.4, 36.2, -9.9], [0, 0, 0], [1, 1.16, 1]), 0xff3f6a, { shine: 0.25, glow: 0.12 }), P(place(cone(0.6, 0.9, 8), [4.25, 32.6, -9.5], [Math.PI, 0, 0]), 0xff3f6a)], { bob: true }),
  G('g-vshield', 'back', t('Viking Shield'), 240, BACK, () => [P(place(cyl(7.2, 7.2, 0.9, 32), [0, 12.0, -6.0], [Math.PI / 2, 0, 0]), (x, y) => (Math.atan2(x, y - 12.0) % (Math.PI / 2) + Math.PI / 2) % (Math.PI / 2) < Math.PI / 4 ? 0xd8261c : 0xf4ead0),
    P(place(tor(7.2, 0.45, Math.PI * 2, 36), [0, 12.0, -6.0]), 0x8a6a3a, { shine: 0.5 }), P(place(sph(1.6, 14, 10, 0, Math.PI / 2), [0, 12.0, -6.4], [-Math.PI / 2, 0, 0]), 0xe0a83a, { shine: 0.9 })]),
  G('g-sword', 'back', t('Hero Sword'), 280, BACK, () => { const r = [0, 0, 0.62]; return [P(place(box(1.5, 12.5, 0.4), [-1.6, 17.8, -5.4], r), 0xdfe6f2, { shine: 0.95 }), P(place(box(5.2, 0.8, 0.9), [1.6, 13.0, -5.4], r), 0xffd23f, { shine: 0.9 }), P(place(cyl(0.45, 0.45, 3.4, 10), [3.0, 10.9, -5.4], r), 0x5a3a20), P(place(sph(0.8), [4.0, 9.5, -5.4]), 0xffd23f, { shine: 0.9 })]; }),
];

// back things are drawn bigger than the body so they show around Bolt's big head: [size, around this point]
const GROW = { 'g-angel': [1.9, [0, 13.2, -4.6], [0, 0, -0.4], 0.35], 'g-butterfly': [1.8, [0, 13.0, -4.6], [0, 0, -0.3], 0.25], 'g-fairy': [1.9, [0, 13.0, -4.6], [0, 0, -0.3], 0.25],
  'g-bat': [1.75, [0, 13.4, -4.6], [0, 0, 0], 0.15], 'g-jet': [1.25, [0, 12.5, -4.6], [0, -1, -0.8]], 'g-vshield': [1, [0, 12.0, -6.0], [0, -1.6, -1.4], 0.22],
  'g-foxtail': [1.45, [0, 6.2, -4.0]], 'g-sword': [1.3, [0, 13.0, -4.8]] };
// ---------------------------------------------------------------- one mesh per item, bound to one bone
const geoCache = new Map();
BD.gearCache = geoCache; BD.GROW = GROW;
const TO_REST = new THREE.Matrix4().makeRotationX(Math.PI / 2).premultiply(new THREE.Matrix4().makeScale(0.001, 0.001, 0.001));
function gearGeo(it, boneIdx) {
  const key = it.id + ':' + boneIdx; if (geoCache.has(key)) return geoCache.get(key);
  const parts = it.build(it), list = [];
  const tmp = new THREE.Color();
  for (const p of parts) {
    let g = p.geo.index ? p.geo.toNonIndexed() : p.geo; for (const k of Object.keys(g.attributes)) if (k !== 'position' && k !== 'normal') g.deleteAttribute(k);
    if (!g.attributes.normal) g.computeVertexNormals();
    const n = g.attributes.position.count, col = new Float32Array(n * 3), gl = new Float32Array(n), sh = new Float32Array(n), pos = g.attributes.position;
    for (let i = 0; i < n; i++) { tmp.setHex(typeof p.color === 'function' ? p.color(pos.getX(i), pos.getY(i), pos.getZ(i)) : p.color); col[i * 3] = tmp.r; col[i * 3 + 1] = tmp.g; col[i * 3 + 2] = tmp.b; gl[i] = p.glow; sh[i] = p.shine; }
    g.setAttribute('color', new THREE.BufferAttribute(col, 3)); g.setAttribute('glow', new THREE.BufferAttribute(gl, 1)); g.setAttribute('shine', new THREE.BufferAttribute(sh, 1));
    list.push(g);
  }
  const g = mergeGeometries(list);
  // grow around a point, lean back (so the top of wings clears the big head), then shift
  const gr = it.grow || GROW[it.id]; if (gr) { const [k, c, o = [0, 0, 0], lean = 0] = gr; g.translate(-c[0], -c[1], -c[2]); g.scale(k, k, k); if (lean) g.rotateX(-lean); g.translate(c[0] + o[0], c[1] + o[1], c[2] + o[2]); }
  g.applyMatrix4(TO_REST);
  const n = g.attributes.position.count, si = new Uint16Array(n * 4), sw = new Float32Array(n * 4);
  for (let i = 0; i < n; i++) { si[i * 4] = boneIdx; sw[i * 4] = 1; }
  g.setAttribute('skinIndex', new THREE.BufferAttribute(si, 4)); g.setAttribute('skinWeight', new THREE.BufferAttribute(sw, 4));
  g.computeBoundingBox(); g.computeBoundingSphere();
  geoCache.set(key, g); return g;
}
let MAT = null;
function gearMat() {
  if (MAT) return MAT;
  MAT = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.55, metalness: 0.04 });
  MAT.onBeforeCompile = (sh) => {
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute float glow; attribute float shine; varying float vGlow; varying float vShine;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvGlow = glow; vShine = shine;');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vGlow; varying float vShine;')
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor = mix(roughnessFactor, 0.2, vShine);')
      .replace('#include <metalnessmap_fragment>', '#include <metalnessmap_fragment>\nmetalnessFactor = mix(metalnessFactor, 1.0, vShine);')
      .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance += diffuseColor.rgb * vGlow;');
  };
  MAT.customProgramCacheKey = () => 'gear1';
  return MAT;
}
export function gearMesh(model, it, cleanHead) {
  let ref = null; model.traverse((o) => { if (!ref && o.isSkinnedMesh && o.name === 'Body_2') ref = o; });
  if (!ref) return null;
  const bi = ref.skeleton.bones.findIndex((b) => b.name === it.bone); if (bi < 0) return null;
  const sm = new THREE.SkinnedMesh(gearGeo(it, bi), gearMat()); sm.name = 'Gear_' + it.slot;
  sm.castShadow = true; sm.frustumCulled = ref.frustumCulled;
  ref.parent.add(sm); sm.position.copy(ref.position); sm.quaternion.copy(ref.quaternion); sm.scale.copy(ref.scale);
  sm.bind(ref.skeleton, ref.bindMatrix);
  if (it.cap) { const c = suitMesh(model, { id: it.id + '#cap', slot: 'head', kind: 'beanie', suit: true, ...it.cap }, cleanHead); if (c) { c.removeFromParent(); sm.add(c); c.position.set(0, 0, 0); c.quaternion.identity(); c.scale.set(1, 1, 1); } }
  return sm;
}
