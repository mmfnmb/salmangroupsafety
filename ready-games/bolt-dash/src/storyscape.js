// The world round each story chapter. Every island gets earth and rock hanging under it (so the chapter floats in
// the sky like the fantasy maps), and each world gets its own look all around it:
//   1 the playground: a sea of clouds and little floating islands with trees
//   2 the forest: a sea of treetops far below and giant trees on floating rocks
//   3 ice land: a frozen sea with icebergs and big snowy mountains
//   4 the castle: castles on floating rocks over the clouds
//   5 pirate island: a turquoise ocean with pirate ships sailing round
//   6 the space station: no ground at all, floating asteroids and big planets
//   7 the dark country: a sea of glowing lava with black spikes
// Everything is made here from simple shapes (or from models the game already has), drawn in a few instanced
// batches. Weak phones ("Light" graphics) get fewer of everything.
import { THREE, M, G, V, PI, rand, pick, save, sea, puffs, confetti } from './core.js';
import { rockCone, floorsOf } from './skyland.js';

const TH = {
  1: { pal: [0x6a8f3e, 0x9a6238, 0x7a4c2e, 0x77736f], below: 'clouds', far: 'islands' },
  2: { pal: [0x3f7a2a, 0x6e4a2a, 0x523520, 0x55504a], below: 'canopy', far: 'giants' },
  3: { pal: [0xf2f8ff, 0xb4cdea, 0x7d9cc6, 0x56688c], below: 'ice', far: 'mountains' },
  4: { pal: [0x5f8a3a, 0x8f8272, 0x6a6058, 0x4d4a48], below: 'clouds', far: 'castles' },
  5: { pal: [0xf2d89a, 0xd9ae6a, 0x9a6238, 0x6a5848], below: 'ocean', far: 'ships' },
  6: { pal: [0xb4bccc, 0x7a8398, 0x50546c, 0x36364e], below: 'void', far: 'planets' },
  7: { pal: [0x2a1a20, 0x3a1616, 0x2a0c0c, 0x1a0c0c], below: 'lava', far: 'spikes' },
};
const n3 = (a, b, k) => Math.sin(a * 3.1 + k * 1.7) * 0.5 + Math.sin(a * 7.3 - b * 2.1 + k) * 0.3 + Math.sin(b * 5.2 + a * 1.3 + k * 2.9) * 0.2;
const mats = {};
const vmat = (k, extra = {}) => (mats[k] ||= new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.92, metalness: 0, flatShading: true, ...extra }));

// one batch of a shape: list of { x, y, z, sx, sy, sz, ry, c (colour) }
function batch(g, geo, mat, list) {
  if (!list.length) return null;
  const m = new THREE.InstancedMesh(geo, mat, list.length), o = new THREE.Object3D(), c = new THREE.Color();
  list.forEach((t, i) => { o.position.set(t.x, t.y, t.z); o.rotation.set(t.rx || 0, t.ry || 0, t.rz || 0); o.scale.set(t.sx, t.sy ?? t.sx, t.sz ?? t.sx); o.updateMatrix(); m.setMatrixAt(i, o.matrix); if (t.c != null) m.setColorAt(i, c.setHex(t.c)); });
  m.instanceMatrix.needsUpdate = true; if (m.instanceColor) m.instanceColor.needsUpdate = true;
  m.castShadow = false; m.receiveShadow = false; m.computeBoundingSphere(); g.add(m); return m;
}
// many copies of a model the game has: list of { x, y, z, s, ry }
function models(g, name, list) {
  const src = M[name]?.scene; if (!src || !list.length) return;
  src.updateMatrixWorld(true); const o = new THREE.Object3D();
  src.traverse((n) => {
    if (!n.isMesh) return;
    const im = new THREE.InstancedMesh(n.geometry, n.material, list.length);
    list.forEach((t, i) => { o.position.set(t.x, t.y, t.z); o.rotation.set(0, t.ry || 0, 0); o.scale.setScalar(t.s); o.updateMatrix(); im.setMatrixAt(i, o.matrix.clone().multiply(n.matrixWorld)); });
    im.castShadow = false; im.receiveShadow = false; im.computeBoundingSphere(); g.add(im);
  });
}
// a mountain / iceberg / spike: a lumpy cone standing on y = 0, coloured from the bottom up
const peakGeos = {};
function peak(key, cols, lump = 0.16, seg = 12) {
  if (peakGeos[key]) return peakGeos[key];
  const g = new THREE.ConeGeometry(1, 1, seg, 6, false); g.translate(0, 0.5, 0);
  const pos = g.attributes.position, cs = [], tmp = new THREE.Color(), C = cols.map((h) => new THREE.Color(h));
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i), y = pos.getY(i), z = pos.getZ(i), r = Math.hypot(x, z), a = Math.atan2(z, x);
    if (r > 1e-4 && y < 0.98) { const f = 1 + lump * n3(a, y * 4, seg); pos.setXYZ(i, x * f, y + (y > 0.02 ? lump * 0.4 * n3(a * 2, y, 3) : 0), z * f); }
    const k = Math.min(0.999, Math.max(0, y)) * (C.length - 1), j = Math.floor(k);
    tmp.copy(C[j]).lerp(C[Math.min(C.length - 1, j + 1)], k - j); cs.push(tmp.r, tmp.g, tmp.b);
  }
  g.setAttribute('color', new THREE.Float32BufferAttribute(cs, 3)); g.computeVertexNormals();
  return (peakGeos[key] = g);
}
// the flat top of a little floating island
const topGeos = {};
function islandTop(hex) {
  if (topGeos[hex]) return topGeos[hex];
  const g = new THREE.CylinderGeometry(1, 0.97, 1, 18, 1, false); g.translate(0, -0.5, 0);
  const pos = g.attributes.position, cs = [], top = new THREE.Color(hex), side = new THREE.Color(hex).multiplyScalar(0.6);
  for (let i = 0; i < pos.count; i++) { const c = pos.getY(i) > -0.01 ? top : side; cs.push(c.r, c.g, c.b); }
  g.setAttribute('color', new THREE.Float32BufferAttribute(cs, 3)); g.computeVertexNormals();
  return (topGeos[hex] = g);
}
// a canvas texture drawn once (lava, waves)
function canvasTex(draw, size = 256) {
  const cv = document.createElement('canvas'); cv.width = cv.height = size; draw(cv.getContext('2d'), size);
  const t = new THREE.CanvasTexture(cv); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace; return t;
}
let lavaTex = null, iceTex = null;
const ice = () => (iceTex ||= canvasTex((x, S) => {
  x.fillStyle = '#8cc4ea'; x.fillRect(0, 0, S, S);
  for (let i = 0; i < 40; i++) { const r = rand(14, 46), px = rand(0, S), py = rand(0, S); for (const [ox, oy] of [[0, 0], [S, 0], [-S, 0], [0, S], [0, -S]]) { const gr = x.createRadialGradient(px + ox, py + oy, 0, px + ox, py + oy, r); gr.addColorStop(0, i % 2 ? 'rgba(220,244,255,0.55)' : 'rgba(90,150,210,0.45)'); gr.addColorStop(1, 'rgba(140,196,234,0)'); x.fillStyle = gr; x.fillRect(px + ox - r, py + oy - r, r * 2, r * 2); } }
  x.strokeStyle = 'rgba(255,255,255,0.75)'; x.lineWidth = 1.6;
  for (let i = 0; i < 22; i++) { x.beginPath(); let px = rand(0, S), py = rand(0, S); x.moveTo(px, py); for (let k = 0; k < 5; k++) { px += rand(-26, 26); py += rand(-26, 26); x.lineTo(px, py); } x.stroke(); }
}));
const lava = () => (lavaTex ||= canvasTex((x, S) => {
  x.fillStyle = '#ff5a14'; x.fillRect(0, 0, S, S);
  for (let i = 0; i < 70; i++) { const r = rand(8, 30), px = rand(0, S), py = rand(0, S); for (const [ox, oy] of [[0, 0], [S, 0], [-S, 0], [0, S], [0, -S]]) { const gr = x.createRadialGradient(px + ox, py + oy, 0, px + ox, py + oy, r); gr.addColorStop(0, i % 3 ? '#ffd23f' : '#fff2a0'); gr.addColorStop(1, 'rgba(255,90,20,0)'); x.fillStyle = gr; x.fillRect(px + ox - r, py + oy - r, r * 2, r * 2); } }
  // soft dark crust drifting on it
  for (let i = 0; i < 18; i++) { const r = rand(10, 26), px = rand(0, S), py = rand(0, S); const gr = x.createRadialGradient(px, py, 0, px, py, r); gr.addColorStop(0, 'rgba(70,14,8,0.55)'); gr.addColorStop(1, 'rgba(70,14,8,0)'); x.fillStyle = gr; x.fillRect(px - r, py - r, r * 2, r * 2); }
}));

// a little pirate ship, made of a few boxes: a group so it can bob and roll on the waves
function ship(sail) {
  const g = new THREE.Group(), wood = new THREE.MeshStandardMaterial({ color: 0x8a5230, roughness: 0.8 }), dark = new THREE.MeshStandardMaterial({ color: 0x5a3218, roughness: 0.85 });
  const hullG = new THREE.BoxGeometry(4, 2.2, 12, 1, 1, 4), p = hullG.attributes.position;
  for (let i = 0; i < p.count; i++) { const z = p.getZ(i), y = p.getY(i), k = Math.abs(z) / 6; p.setX(i, p.getX(i) * (1 - Math.pow(k, 3) * 0.75) * (y < 0 ? 0.72 : 1)); if (z > 4) p.setY(i, y + (z - 4) * 0.25); }
  hullG.computeVertexNormals();
  const hull = new THREE.Mesh(hullG, wood); hull.position.y = 1.1; g.add(hull);
  const deck = new THREE.Mesh(new THREE.BoxGeometry(3.4, 0.3, 9), dark); deck.position.y = 2.3; g.add(deck);
  const cabin = new THREE.Mesh(new THREE.BoxGeometry(3.2, 1.6, 2.6), wood); cabin.position.set(0, 3.1, -4.2); g.add(cabin);
  const mastM = new THREE.MeshStandardMaterial({ color: 0x6a4024 }), sailM = new THREE.MeshStandardMaterial({ color: sail, roughness: 0.9, side: THREE.DoubleSide });
  for (const [z, h] of [[1.6, 9], [-1.8, 7]]) {
    const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.2, h, 6), mastM); mast.position.set(0, 2.4 + h / 2, z); g.add(mast);
    const sg = new THREE.PlaneGeometry(4.2, h * 0.55, 4, 1), sp = sg.attributes.position; for (let i = 0; i < sp.count; i++) sp.setZ(i, Math.cos(sp.getX(i) / 2.1 * PI / 2) * 0.8); sg.computeVertexNormals();
    const s = new THREE.Mesh(sg, sailM); s.position.set(0, 2.4 + h * 0.58, z + 0.25); g.add(s);
  }
  const flag = new THREE.Mesh(new THREE.PlaneGeometry(1.6, 1), new THREE.MeshStandardMaterial({ color: 0x1a1a22, side: THREE.DoubleSide })); flag.position.set(0, 12, 2.4); flag.rotation.y = PI / 2; g.add(flag);
  g.traverse((o) => { if (o.isMesh) { o.castShadow = false; o.receiveShadow = false; } });
  return g;
}
// a planet: a ball with soft bands of colour, maybe a ring
function planet(cols, ring) {
  const g = new THREE.Group(), geo = new THREE.SphereGeometry(1, 40, 24), p = geo.attributes.position, cs = [], tmp = new THREE.Color(), C = cols.map((h) => new THREE.Color(h));
  for (let i = 0; i < p.count; i++) { const y = p.getY(i), k = (Math.sin(y * 7 + Math.sin(p.getX(i) * 3) * 0.6) * 0.5 + 0.5) * (C.length - 1), j = Math.floor(k); tmp.copy(C[j]).lerp(C[Math.min(C.length - 1, j + 1)], k - j); cs.push(tmp.r, tmp.g, tmp.b); }
  geo.setAttribute('color', new THREE.Float32BufferAttribute(cs, 3));
  g.add(new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.85, emissive: new THREE.Color(cols[0]), emissiveIntensity: 0.18, fog: false })));
  if (ring) { const r = new THREE.Mesh(new THREE.RingGeometry(1.4, 2.2, 64), new THREE.MeshStandardMaterial({ color: ring, roughness: 0.9, side: THREE.DoubleSide, transparent: true, opacity: 0.75, emissive: new THREE.Color(ring), emissiveIntensity: 0.2, fog: false })); r.rotation.x = -PI / 2 + 0.35; g.add(r); }
  return g;
}

export function storyscape(L, n) {
  const th = TH[n] || TH[1], lite = save.quality === 'low', q = (a, b) => (lite ? b : a);
  const g = new THREE.Group(); g.userData.noVis = true; L.root.add(g);
  const fl = floorsOf(L);
  // how far the chapter reaches (the far scenery stays outside it)
  let R = 60; for (const f of fl) R = Math.max(R, Math.hypot(f.x, f.z) + Math.max(f.hx, f.hz));
  const cx = fl.length ? fl.reduce((s, f) => s + f.x, 0) / fl.length : 0, cz = fl.length ? fl.reduce((s, f) => s + f.z, 0) / fl.length : 0;
  const near = (x, z, pad) => fl.some((f) => Math.abs(x - f.x) < f.hx + pad && Math.abs(z - f.z) < f.hz + pad);
  const ring = (r0, r1) => { const a = rand(0, PI * 2), d = rand(r0, r1); return [cx + Math.cos(a) * d, cz + Math.sin(a) * d, a]; };

  // 1. earth and rock under every island, in the world's own colours
  const rocks = fl.map((f) => ({ x: f.x, y: f.bottom + 0.02, z: f.z, sx: f.hx * 0.995, sy: Math.min(26, Math.max(5, Math.max(f.hx, f.hz) * 0.55)), sz: f.hz * 0.995 }));
  batch(g, rockCone(th.pal), vmat('rock'), rocks);

  // 2. what is far below
  const sea0 = { c: sea.material.color.getHex(), v: sea.visible };
  const prev = L.onDispose; L.onDispose = () => { prev?.(); sea.material.color.setHex(sea0.c); sea.visible = sea0.v; };
  const upd = [];
  if (th.below === 'clouds') {
    sea.visible = false;
    const low = []; for (let i = 0; i < q(46, 18); i++) { const [x, z] = ring(0, R + 110); low.push({ x, y: rand(-66, -44), z, s: rand(2.6, 5), ry: rand(0, 6) }); }
    ['Cloud_1', 'Cloud_2', 'Cloud_3'].forEach((nm, k) => models(g, nm, low.filter((_, i) => i % 3 === k)));
  } else if (th.below === 'canopy') {
    sea.visible = false;
    const tops = [], cols = [0x1f4a22, 0x2a5a28, 0x346a2c, 0x1a3f1e, 0x3f7a30, 0x4a6a24];
    for (let i = 0; i < q(170, 70); i++) { const [x, z] = ring(0, R + 130); const w = rand(6, 11); tops.push({ x, y: rand(-58, -46), z, sx: w, sy: w * rand(0.8, 1.2), sz: w * rand(0.85, 1.15), ry: rand(0, 6), c: pick(cols) }); }
    batch(g, new THREE.IcosahedronGeometry(1, 1), new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 1, flatShading: true }), tops);
  } else if (th.below === 'ice') {
    sea.visible = false;
    const tx = ice(); tx.repeat.set(16, 16);
    const im = new THREE.Mesh(new THREE.CircleGeometry(R + 320, 48), new THREE.MeshStandardMaterial({ map: tx, color: 0xb8dcf4, roughness: 0.2, metalness: 0.05, emissive: 0x0e2a4a, emissiveIntensity: 0.3 }));
    im.rotation.x = -PI / 2; im.position.set(cx, -40, cz); g.add(im);
    const bergs = []; for (let i = 0; i < q(46, 20); i++) { const [x, z] = ring(10, R + 160); const w = rand(4, 13); bergs.push({ x, y: -41, z, sx: w, sy: w * rand(0.9, 1.8), sz: w * rand(0.7, 1.1), ry: rand(0, 6) }); }
    batch(g, peak('berg', [0x9fd2f0, 0xe4f4ff, 0xffffff], 0.22, 7), vmat('berg', { roughness: 0.4 }), bergs);
  } else if (th.below === 'ocean') {
    sea.material.color.setHex(0x22b8c8);
  } else if (th.below === 'void') {
    sea.visible = false;
    const ast = [], cols = [0x6a6478, 0x857a8f, 0x5a5468, 0x9a8aa0];
    for (let i = 0; i < q(90, 36); i++) { let x, z, k = 0; do { [x, z] = ring(20, R + 170); } while (near(x, z, 14) && k++ < 8); const s = rand(1.5, 7); ast.push({ x, y: rand(-60, 40), z, sx: s, sy: s * rand(0.6, 1), sz: s * rand(0.7, 1.1), rx: rand(0, 6), ry: rand(0, 6), c: pick(cols), w: rand(-0.3, 0.3), ph: rand(0, 6) }); }
    const am = batch(g, new THREE.DodecahedronGeometry(1, 0), new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.95, flatShading: true }), ast);
    if (am) { const o = new THREE.Object3D(); upd.push((dt, tt) => { ast.forEach((t, i) => { o.position.set(t.x, t.y + Math.sin(tt * 0.3 + t.ph) * 1.5, t.z); o.rotation.set(t.rx + tt * t.w, t.ry + tt * t.w * 0.7, 0); o.scale.set(t.sx, t.sy, t.sz); o.updateMatrix(); am.setMatrixAt(i, o.matrix); }); am.instanceMatrix.needsUpdate = true; }); }
  } else if (th.below === 'lava') {
    sea.visible = false;
    const tex = lava(); tex.repeat.set(10, 10);
    const lm = new THREE.Mesh(new THREE.CircleGeometry(R + 320, 48), new THREE.MeshBasicMaterial({ map: tex, color: 0xffffff }));
    lm.rotation.x = -PI / 2; lm.position.set(cx, -38, cz); g.add(lm);
    upd.push((dt) => { tex.offset.x += dt * 0.004; tex.offset.y += dt * 0.0025; });
  }

  // 3. far around the chapter
  if (th.far === 'islands' || th.far === 'giants' || th.far === 'castles') {
    const isl = [], tr = { Tree: [], Tree_Fruit: [], 'kn/pf-tree': [], 'kn/cf-tree-large': [], 'kn/pf-tree-pine': [] }, cas = [], cas2 = [];
    const nI = th.far === 'islands' ? q(18, 9) : q(10, 6);
    for (let i = 0; i < nI; i++) {
      let x, z, k = 0; do { [x, z] = ring(48, R + 60); } while (near(x, z, 22) && k++ < 10);
      const inside = Math.hypot(x - cx, z - cz) < R - 10, r = th.far === 'islands' ? rand(4, 9) : rand(9, 14), y = inside ? rand(-34, -20) : rand(-16, 4);
      isl.push({ x, y, z, r });
      if (th.far === 'giants') { const nm = M['kn/cf-tree-large'] ? 'kn/cf-tree-large' : 'Tree'; tr[nm].push({ x, y, z, s: (nm === 'Tree' ? 3.2 : 9) * rand(1, 1.5), ry: rand(0, 6) }); }
      else if (th.far === 'castles') { (i % 2 && M['kn/mg-castle'] ? cas2 : cas).push({ x, y, z, s: i % 2 && M['kn/mg-castle'] ? 9 : 5.5, ry: Math.atan2(cx - x, cz - z) }); }
      const nt = th.far === 'giants' ? 2 : th.far === 'castles' ? 2 : r > 6 ? 3 : 2;
      for (let j = 0; j < nt; j++) { const a = rand(0, PI * 2), d = r * rand(0.3, 0.75), nm = pick(M['kn/pf-tree'] ? ['kn/pf-tree', 'kn/pf-tree-pine', 'Tree', 'Tree_Fruit'] : ['Tree', 'Tree_Fruit']); tr[nm].push({ x: x + Math.cos(a) * d, y, z: z + Math.sin(a) * d, s: nm.startsWith('kn/') ? rand(2.4, 3.4) : rand(0.9, 1.3), ry: rand(0, 6) }); }
    }
    batch(g, islandTop(th.pal[0]), vmat('top'), isl.map((s) => ({ x: s.x, y: s.y, z: s.z, sx: s.r, sy: 0.9, sz: s.r, ry: rand(0, 6) })));
    batch(g, rockCone(th.pal), vmat('rock'), isl.map((s) => ({ x: s.x, y: s.y - 0.85, z: s.z, sx: s.r * 0.98, sy: s.r * rand(1.1, 1.7), sz: s.r * 0.98, ry: rand(0, 6) })));
    for (const nm in tr) models(g, nm, tr[nm]);
    models(g, 'k/castle', cas); models(g, 'kn/mg-castle', cas2);
  } else if (th.far === 'mountains') {
    const mt = []; for (let i = 0; i < q(18, 10); i++) { const [x, z] = ring(R + 10, R + 90), w = rand(30, 60); mt.push({ x, y: -41, z, sx: w, sy: w * rand(1.3, 2.2), sz: w * rand(0.8, 1.1), ry: rand(0, 6) }); }
    batch(g, peak('mount', [0x4e5f80, 0x6f86aa, 0xdbe9fb, 0xffffff, 0xffffff], 0.14, 14), vmat('mount'), mt);
  } else if (th.far === 'ships') {
    const nS = q(6, 3), ships = [];
    for (let i = 0; i < nS; i++) { const s = ship(pick([0xfff6e4, 0xf2e2c4, 0xffe0e0])), r = i % 2 ? rand(55, R - 20) : R + rand(0, 30), a = (i / nS) * PI * 2 + rand(-0.3, 0.3); s.scale.setScalar(rand(1.3, 1.8)); g.add(s); ships.push({ o: s, r, a, w: rand(0.008, 0.016) * (i % 2 ? 1 : -1), ph: rand(0, 6) }); }
    upd.push((dt, tt) => { for (const s of ships) { s.a += s.w * dt; const x = cx + Math.cos(s.a) * s.r, z = cz + Math.sin(s.a) * s.r; s.o.position.set(x, -40.6 + Math.sin(tt * 1.1 + s.ph) * 0.5, z); s.o.rotation.set(Math.sin(tt * 0.9 + s.ph) * 0.05, -s.a + (s.w > 0 ? PI : 0), Math.sin(tt * 1.3 + s.ph) * 0.07); } });
    // and a few sandy islands with fruit trees, low on the water
    const isl = [], tr = []; for (let i = 0; i < q(8, 4); i++) { let x, z, k = 0; do { [x, z] = ring(45, R + 60); } while (near(x, z, 20) && k++ < 8); const r = rand(5, 10); isl.push({ x, y: -38.5, z, sx: r, sy: 0.9, sz: r, ry: rand(0, 6) }); tr.push({ x, y: -38.5, z, s: rand(1, 1.4), ry: rand(0, 6) }); }
    batch(g, islandTop(0xf2d89a), vmat('top'), isl); models(g, 'Tree_Fruit', tr);
  } else if (th.far === 'planets') {
    const P = [[[0x6a3fd1, 0xb07cff, 0xe0c4ff], 0xd6c4ff, 42], [[0xff8a3d, 0xffc38a, 0xd2602a], null, 26], [[0x2a8ab0, 0x5fd3b0, 0x3a6ad0], null, 20], [[0xff7ab8, 0xffc6d9], null, 9]];
    // (the big one with a ring is ahead of you as you start, to the north)
    const A = [-PI / 2 + 0.3, -PI / 2 - 0.95, PI / 2 - 0.4, 0.25];
    P.forEach(([cols, rg, rad], i) => { const p = planet(cols, rg), a = A[i], d = 380 + i * 40; p.position.set(cx + Math.cos(a) * d, [70, 110, 60, 40][i], cz + Math.sin(a) * d); p.scale.setScalar(rad); p.rotation.z = rand(-0.3, 0.3); g.add(p); upd.push((dt) => { p.rotation.y += dt * 0.02; }); });
  } else if (th.far === 'spikes') {
    const sp = []; for (let i = 0; i < q(36, 16); i++) { let x, z, k = 0; do { [x, z] = ring(R * 0.5, R + 140); } while (near(x, z, 16) && k++ < 8); const w = rand(4, 11); sp.push({ x, y: -39, z, sx: w, sy: w * rand(3.5, 7), sz: w, ry: rand(0, 6) }); }
    batch(g, peak('spike', [0x120608, 0x1e0a0e, 0x2a0c10, 0x8a1020, 0xff3030], 0.2, 7), vmat('spike', { emissive: 0x2a0000, emissiveIntensity: 1 }), sp);
  }
  // 4. something always moving in the air round you
  ambient(g, n, upd, { cx, cz, R, lite });
  if (upd.length) L.updaters.push((dt, tt) => { for (const f of upd) f(dt, tt); });
  return g;
}

// falling leaves (forest), rising embers (dark country), drifting sparkles (playground), paper lanterns floating up
// (castle), seagulls circling (pirate island), shooting stars (space). Ice land already has its snow.
function ambient(g, n, upd, { cx, cz, R, lite }) {
  const me = () => G.player?.pos, rate = lite ? 0.45 : 1;
  const around = (p, r, y0, y1) => V(p.x + rand(-r, r), p.y + rand(y0, y1), p.z + rand(-r, r));
  if (n === 2) upd.push((dt) => { const p = me(); if (!p) return; if (Math.random() < dt * 9 * rate) confetti.emit({ pos: around(p, 16, 5, 11), vel: V(rand(-1.2, 1.2), -rand(0.7, 1.3), rand(-1.2, 1.2)), life: 7, size: rand(0.7, 1.1), drag: 0.25, color: pick([0x7fc04a, 0x5fa040, 0xe0a040, 0xd06a30, 0xb4d050]), spin: rand(1, 3) }); });
  else if (n === 7) upd.push((dt) => { const p = me(); if (!p) return; if (Math.random() < dt * 20 * rate) puffs.emit({ pos: around(p, 20, -8, 1), vel: V(rand(-0.4, 0.4), rand(1.6, 3.2), rand(-0.4, 0.4)), life: rand(3, 5), size: rand(0.09, 0.18), drag: 0.1, color: pick([0xff8a3d, 0xffd23f, 0xff4a20]), shrink: true }); });
  else if (n === 1) upd.push((dt) => { const p = me(); if (!p) return; if (Math.random() < dt * 7 * rate) puffs.emit({ pos: around(p, 14, 0, 8), vel: V(rand(-0.3, 0.3), rand(0.3, 0.8), rand(-0.3, 0.3)), life: 4, size: rand(0.08, 0.14), drag: 0.1, color: pick([0xffd23f, 0xff7ab8, 0x7fe0ff, 0xb07cff]), shrink: true }); });
  else if (n === 4) { // paper lanterns: soft glowing boxes rising slowly all round, starting again at the bottom
    const N = lite ? 24 : 54, L0 = [], geo = new THREE.BoxGeometry(0.9, 1.2, 0.9), mat = new THREE.MeshBasicMaterial({ color: 0xffb04a });
    for (let i = 0; i < N; i++) { const a = rand(0, PI * 2), d = rand(30, R + 40); L0.push({ x: cx + Math.cos(a) * d, z: cz + Math.sin(a) * d, y0: rand(-30, 40), sp: rand(0.8, 1.6), ph: rand(0, 6) }); }
    const im = new THREE.InstancedMesh(geo, mat, N), c = new THREE.Color(); L0.forEach((l, i) => im.setColorAt(i, c.setHex(pick([0xffb04a, 0xffd27a, 0xff8a6a])))); im.frustumCulled = false; g.add(im);
    const o = new THREE.Object3D(); upd.push((dt, tt) => { L0.forEach((l, i) => { const y = -30 + ((l.y0 + 30 + tt * l.sp) % 80); o.position.set(l.x + Math.sin(tt * 0.4 + l.ph) * 1.5, y, l.z + Math.cos(tt * 0.3 + l.ph) * 1.5); o.rotation.y = tt * 0.3 + l.ph; o.updateMatrix(); im.setMatrixAt(i, o.matrix); }); im.instanceMatrix.needsUpdate = true; });
  } else if (n === 5) { // seagulls: two thin wings that flap, circling high up
    const N = lite ? 6 : 14, B = [], wing = new THREE.BoxGeometry(1.6, 0.08, 0.5); wing.translate(0.8, 0, 0);
    const im = new THREE.InstancedMesh(wing, new THREE.MeshStandardMaterial({ color: 0xf4f4f8, roughness: 0.8 }), N * 2); im.frustumCulled = false; g.add(im);
    for (let i = 0; i < N; i++) B.push({ r: rand(25, R), a: rand(0, PI * 2), y: rand(14, 34), w: rand(0.12, 0.22) * (i % 2 ? 1 : -1), ph: rand(0, 6) });
    const o = new THREE.Object3D(); upd.push((dt, tt) => { B.forEach((b, i) => { b.a += b.w * dt; const x = cx + Math.cos(b.a) * b.r, z = cz + Math.sin(b.a) * b.r, fl = Math.sin(tt * 7 + b.ph) * 0.55, hd = -b.a + (b.w > 0 ? 0 : PI);
      for (const [k, sd] of [[0, 1], [1, -1]]) { o.position.set(x, b.y + Math.sin(tt + b.ph) * 1.2, z); o.rotation.set(0, hd, sd * fl); o.scale.set(sd, 1, 1); o.updateMatrix(); im.setMatrixAt(i * 2 + k, o.matrix); } }); im.instanceMatrix.needsUpdate = true; });
  } else if (n === 6) { // shooting stars: a bright streak across the sky now and then
    const pool = []; for (let i = 0; i < 3; i++) { const m = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.4, 16), new THREE.MeshBasicMaterial({ color: 0xcfe0ff, transparent: true, opacity: 0, fog: false, depthWrite: false })); m.visible = false; g.add(m); pool.push({ m, t: 99, v: V() }); }
    let next = 1; upd.push((dt) => { next -= dt; if (next <= 0) { next = rand(1.2, 3); const s = pool.find((x) => x.t > 1.2); if (s) { const a = rand(0, PI * 2), d = rand(120, 260); s.m.position.set(cx + Math.cos(a) * d, rand(70, 150), cz + Math.sin(a) * d); s.v.set(rand(-1, 1), rand(-0.35, -0.15), rand(-1, 1)).normalize().multiplyScalar(130); s.m.lookAt(s.m.position.clone().add(s.v)); s.t = 0; s.m.visible = true; } }
      for (const s of pool) { if (s.t > 1.2) continue; s.t += dt; s.m.position.addScaledVector(s.v, dt); s.m.material.opacity = Math.sin(Math.min(1, s.t / 1.2) * PI) * 0.9; if (s.t > 1.2) s.m.visible = false; } });
  }
}
