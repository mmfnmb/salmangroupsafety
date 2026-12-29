// The boards of Dice Island: each has its own shape, its own look and one special rule.
//   Dice Island (the first one: the treasure chest on the bridge) · Sugar Hills (bigger coins, both ways) ·
//   Snowy Peak (slippery: you may slide one more space) · Volcano Isle (lava spaces move every round) ·
//   Star Station (warp pads zap you across) · Pirate Cove (the crown's price changes every round) ·
//   Night Carnival (coins count double in the last two turns).
import { THREE, M, V, PI, rand, pick, fx, place } from './core.js';

const mat = (color, o = {}) => new THREE.MeshStandardMaterial({ color, roughness: 0.6, ...o });
function mesh(L, geo, m, x, y, z, ry = 0) { const o = new THREE.Mesh(geo, m); o.position.set(x, y, z); o.rotation.y = ry; o.castShadow = true; o.receiveShadow = true; L.root.add(o); return o; }
const has = (n) => !!M[n];
function model(L, n, x, y, z, s, ry) { if (!has(n)) return null; return place(n, x, y, z, s, ry ?? rand(0, 6), L.root); }

// ---- the ground: a big round island with a picture on top
function groundTex(kind, c, c2) {
  const cv = document.createElement('canvas'); cv.width = cv.height = 512; const x = cv.getContext('2d');
  x.fillStyle = c; x.fillRect(0, 0, 512, 512); x.fillStyle = c2;
  if (kind === 'sprinkles') { const cols = ['#ff5fa2', '#5fd3ff', '#ffe066', '#8dff7a', '#ffffff', '#b98aff']; for (let i = 0; i < 520; i++) { x.save(); x.fillStyle = cols[i % cols.length]; x.translate((i * 97) % 512, (i * 173) % 512); x.rotate(i); x.fillRect(-7, -2, 14, 4); x.restore(); } }
  else if (kind === 'snow') for (let i = 0; i < 900; i++) { x.globalAlpha = 0.35 + (i % 5) * 0.1; x.fillRect((i * 89) % 512, (i * 151) % 512, 3, 3); }
  else if (kind === 'rock') { x.strokeStyle = '#ff7a1a'; x.lineWidth = 3; x.globalAlpha = 0.55; for (let i = 0; i < 26; i++) { x.beginPath(); let px = (i * 131) % 512, py = (i * 211) % 512; x.moveTo(px, py); for (let k = 0; k < 5; k++) { px += rand(-30, 30); py += rand(-30, 30); x.lineTo(px, py); } x.stroke(); } x.globalAlpha = 0.25; for (let i = 0; i < 400; i++) x.fillRect((i * 61) % 512, (i * 113) % 512, 6, 6); }
  else if (kind === 'grid') { x.strokeStyle = c2; x.lineWidth = 3; x.globalAlpha = 0.6; for (let i = 0; i <= 512; i += 64) { x.beginPath(); x.moveTo(i, 0); x.lineTo(i, 512); x.stroke(); x.beginPath(); x.moveTo(0, i); x.lineTo(512, i); x.stroke(); } x.globalAlpha = 1; x.fillStyle = '#ffffff'; for (let i = 0; i < 90; i++) x.fillRect((i * 149) % 512, (i * 263) % 512, 2, 2); }
  else if (kind === 'sand') for (let i = 0; i < 1100; i++) { x.globalAlpha = 0.3; x.fillRect((i * 71) % 512, (i * 167) % 512, 4, 4); }
  else if (kind === 'checks') { x.globalAlpha = 0.35; for (let i = 0; i < 8; i++) for (let j = 0; j < 8; j++) if ((i + j) % 2) x.fillRect(i * 64, j * 64, 64, 64); }
  x.globalAlpha = 1;
  const tx = new THREE.CanvasTexture(cv); tx.wrapS = tx.wrapT = THREE.RepeatWrapping; tx.repeat.set(4, 4); tx.colorSpace = THREE.SRGBColorSpace; tx.anisotropy = 4; return tx;
}
export function ground(L, g) {
  const top = new THREE.MeshStandardMaterial({ map: groundTex(g.kind, g.c, g.c2), roughness: 0.9 }), side = mat(g.side, { roughness: 1 });
  const m = mesh(L, new THREE.CylinderGeometry(g.r || 31, (g.r || 31) - 2, 3, 72), [side, top, side], 0, -1.5, 0); m.castShadow = false;
  L.box(0, -1, 0, 26, 1, 22);
}

// ---- little things to build the scenery from
function cone(L, x, z, r, h, c, y = 0, o) { return mesh(L, new THREE.ConeGeometry(r, h, 18), mat(c, o), x, y + h / 2, z); }
function ball(L, x, y, z, r, c, o) { return mesh(L, new THREE.SphereGeometry(r, 22, 16), mat(c, o), x, y, z); }
function cyl(L, x, y, z, r, h, c, o) { return mesh(L, new THREE.CylinderGeometry(r, r, h, 18), mat(c, o), x, y, z); }
function lollipop(L, x, z, s, c) {
  cyl(L, x, 2.2 * s, z, 0.12 * s, 4.4 * s, 0xffffff);
  const cv = document.createElement('canvas'); cv.width = cv.height = 128; const g = cv.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, 128, 128); g.strokeStyle = c; g.lineWidth = 12; g.beginPath(); for (let a = 0; a < 26; a += 0.1) { const r = a * 2.4; g.lineTo(64 + Math.cos(a) * r, 64 + Math.sin(a) * r); } g.stroke();
  const tx = new THREE.CanvasTexture(cv); tx.colorSpace = THREE.SRGBColorSpace;
  const d = mesh(L, new THREE.CylinderGeometry(1.3 * s, 1.3 * s, 0.35 * s, 32), [mat(c), new THREE.MeshStandardMaterial({ map: tx, roughness: 0.4 }), new THREE.MeshStandardMaterial({ map: tx, roughness: 0.4 })], x, 4.6 * s, z);
  d.rotation.x = PI / 2; d.rotation.z = rand(-0.3, 0.3); d.rotation.y = rand(0, 6); return d;
}
function pine(L, x, z, s, snow) {
  cyl(L, x, 0.5 * s, z, 0.25 * s, 1 * s, 0x7a4a2a);
  for (let k = 0; k < 3; k++) { cone(L, x, z, (1.5 - k * 0.38) * s, 1.5 * s, 0x2f8f4e, (0.8 + k * 0.9) * s); if (snow) cone(L, x, z, (0.75 - k * 0.19) * s, 0.75 * s, 0xffffff, (1.55 + k * 0.9) * s); }
}
function snowman(L, x, z, s, ry) {
  const W = 0xffffff; ball(L, x, 0.75 * s, z, 0.8 * s, W); ball(L, x, 1.85 * s, z, 0.58 * s, W); const h = ball(L, x, 2.7 * s, z, 0.42 * s, W);
  const f = { x: Math.sin(ry), z: Math.cos(ry) };
  const nose = mesh(L, new THREE.ConeGeometry(0.09 * s, 0.45 * s, 10), mat(0xff8a1a), x + f.x * 0.5 * s, 2.7 * s, z + f.z * 0.5 * s); nose.rotation.set(PI / 2, 0, 0); nose.lookAt(x + f.x * 3, 2.7 * s, z + f.z * 3); nose.rotateX(PI / 2);
  for (const sd of [-1, 1]) ball(L, x + f.x * 0.36 * s + f.z * sd * 0.15 * s, 2.83 * s, z + f.z * 0.36 * s - f.x * sd * 0.15 * s, 0.06 * s, 0x222233);
  cyl(L, x, 3.15 * s, z, 0.32 * s, 0.42 * s, 0x2a2440); cyl(L, x, 2.96 * s, z, 0.5 * s, 0.06 * s, 0x2a2440); return h;
}
function palm(L, x, z, s) {
  const lean = rand(0, PI * 2), lx = Math.cos(lean), lz = Math.sin(lean); let px = x, pz = z, py = 0;
  for (let k = 0; k < 6; k++) { const seg = cyl(L, px, py + 0.4 * s, pz, (0.26 - k * 0.025) * s, 0.85 * s, 0xa8763f); seg.rotation.z = lx * 0.05 * k; seg.rotation.x = -lz * 0.05 * k; px += lx * 0.12 * k * s * 0.3; pz += lz * 0.12 * k * s * 0.3; py += 0.8 * s; }
  for (let k = 0; k < 7; k++) { const a = (k / 7) * PI * 2, lf = mesh(L, new THREE.BoxGeometry(2.6 * s, 0.08 * s, 0.55 * s), mat(0x3fbf5a), px + Math.cos(a) * 1.1 * s, py + 0.1 * s, pz + Math.sin(a) * 1.1 * s); lf.rotation.y = -a; lf.rotation.z = -0.35; }
  for (let k = 0; k < 3; k++) ball(L, px + rand(-0.3, 0.3) * s, py - 0.25 * s, pz + rand(-0.3, 0.3) * s, 0.2 * s, 0x7a5a2a);
}
function rocket(L, x, z, s) {
  cyl(L, x, 2 * s, z, 0.7 * s, 4 * s, 0xf4f6ff, { metalness: 0.3 }); cone(L, x, z, 0.7 * s, 1.6 * s, 0xff4a5e, 4 * s);
  ball(L, x, 2.9 * s, z + 0.62 * s, 0.28 * s, 0x5fd3ff, { emissive: 0x2a8aff, emissiveIntensity: 0.6 });
  for (let k = 0; k < 3; k++) { const a = (k / 3) * PI * 2, f = mesh(L, new THREE.BoxGeometry(0.12 * s, 1.3 * s, 1 * s), mat(0xff4a5e), x + Math.sin(a) * 0.75 * s, 0.65 * s, z + Math.cos(a) * 0.75 * s); f.rotation.y = a; }
}
function planet(L, x, y, z, r, c, ring) {
  const p = ball(L, x, y, z, r, c, { emissive: c, emissiveIntensity: 0.25 }); p.castShadow = false;
  if (ring) { const t = mesh(L, new THREE.TorusGeometry(r * 1.6, r * 0.12, 8, 40), mat(ring, { emissive: ring, emissiveIntensity: 0.3 }), x, y, z); t.rotation.x = PI / 2.4; t.castShadow = false; }
  return p;
}
function ship(L, x, z, ry) {
  const g = new THREE.Group(); g.position.set(x, 0, z); g.rotation.y = ry; L.root.add(g);
  const add = (geo, c, px, py, pz) => { const o = new THREE.Mesh(geo, mat(c)); o.position.set(px, py, pz); o.castShadow = true; g.add(o); return o; };
  add(new THREE.BoxGeometry(3.2, 1.6, 9), 0x8a5530, 0, 0.6, 0); add(new THREE.BoxGeometry(3.4, 0.3, 9.2), 0x5e3a20, 0, 1.45, 0); add(new THREE.BoxGeometry(3.2, 1.2, 2.2), 0x8a5530, 0, 2, -3.2);
  const bow = add(new THREE.ConeGeometry(1.6, 3, 4), 0x8a5530, 0, 0.75, 5.6); bow.rotation.set(PI / 2, PI / 4, 0); bow.scale.set(1, 1, 0.55);
  add(new THREE.CylinderGeometry(0.16, 0.2, 8, 10), 0x5e3a20, 0, 5.2, 0.5);
  const sail = add(new THREE.BoxGeometry(4, 3.2, 0.1), 0xfff7e6, 0, 5.4, 0.7); sail.scale.z = 1;
  const flag = add(new THREE.BoxGeometry(1.4, 0.8, 0.05), 0x21124a, 0.7, 8.8, 0.5); flag.castShadow = false;
  const st = add(new THREE.OctahedronGeometry(0.22), 0xffd23f, 0.7, 8.8, 0.54); st.castShadow = false;
  for (const sx of [-1, 1]) for (const zz of [-1.5, 0.8, 3]) { const c = add(new THREE.CylinderGeometry(0.22, 0.22, 0.4, 10), 0x222233, sx * 1.62, 0.9, zz); c.rotation.z = PI / 2; }
  L.updaters.push((dt, tt) => { g.rotation.z = Math.sin(tt * 0.9) * 0.04; g.position.y = Math.sin(tt * 1.1) * 0.12 - 0.2; });
  return g;
}
function ferris(L, x, z, ry) {
  const g = new THREE.Group(); g.position.set(x, 0, z); g.rotation.y = ry; L.root.add(g);
  const leg = mat(0xd9d4ff, { metalness: 0.3 });
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) { const l = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.2, 8.4, 8), leg); l.position.set(sx * 1.8, 3.9, sz * 0.9); l.rotation.z = -sx * 0.22; l.castShadow = true; g.add(l); }
  const wheel = new THREE.Group(); wheel.position.set(0, 7.6, 0); g.add(wheel);
  const ringM = mat(0xff5fa2, { emissive: 0xff5fa2, emissiveIntensity: 0.5 });
  for (const zz of [-0.7, 0.7]) { const r = new THREE.Mesh(new THREE.TorusGeometry(5, 0.14, 8, 48), ringM); r.position.z = zz; wheel.add(r); }
  const cols = [0xff4a5e, 0xffd23f, 0x5fd3ff, 0x8dff7a, 0xb98aff, 0xff8a1a, 0x3d8bff, 0xff5fa2], cars = [];
  for (let k = 0; k < 8; k++) {
    const a = (k / 8) * PI * 2, sp = new THREE.Mesh(new THREE.BoxGeometry(0.12, 10, 0.12), leg); sp.rotation.z = a; wheel.add(sp);
    const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.22, 10, 8), new THREE.MeshBasicMaterial({ color: 0xfff3a0 })); bulb.position.set(Math.cos(a) * 5, Math.sin(a) * 5, 0.8); wheel.add(bulb);
    const car = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.9, 1.1), mat(cols[k])); car.castShadow = true; g.add(car); cars.push([car, a]);
  }
  L.updaters.push((dt, tt) => { const w = tt * 0.25; wheel.rotation.z = w; for (const [c, a] of cars) c.position.set(Math.cos(a + w) * 5, 7.6 + Math.sin(a + w) * 5 - 0.7, 0); });
}
function carousel(L, x, z) {
  const g = new THREE.Group(); g.position.set(x, 0, z); L.root.add(g);
  const base = new THREE.Mesh(new THREE.CylinderGeometry(3.2, 3.4, 0.5, 32), mat(0xffd23f)); base.position.y = 0.25; base.castShadow = true; g.add(base);
  const cv = document.createElement('canvas'); cv.width = 256; cv.height = 32; const c2 = cv.getContext('2d'); for (let i = 0; i < 16; i++) { c2.fillStyle = i % 2 ? '#ff4a5e' : '#ffffff'; c2.fillRect(i * 16, 0, 16, 32); }
  const tx = new THREE.CanvasTexture(cv); tx.colorSpace = THREE.SRGBColorSpace;
  const roof = new THREE.Mesh(new THREE.ConeGeometry(3.7, 2, 32, 1, true), new THREE.MeshStandardMaterial({ map: tx, side: THREE.DoubleSide })); roof.position.y = 4.4; roof.castShadow = true; g.add(roof);
  const spin = new THREE.Group(); g.add(spin); const cols = [0xff5fa2, 0x5fd3ff, 0x8dff7a, 0xb98aff, 0xff8a1a, 0xffffff];
  for (let k = 0; k < 6; k++) {
    const a = (k / 6) * PI * 2, pole = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 3.4, 8), mat(0xffe9a0, { metalness: 0.5 })); pole.position.set(Math.cos(a) * 2.4, 2.1, Math.sin(a) * 2.4); spin.add(pole);
    const horse = new THREE.Mesh(new THREE.CapsuleGeometry(0.3, 0.7, 4, 10), mat(cols[k])); horse.rotation.z = PI / 2; horse.position.set(Math.cos(a) * 2.4, 1.5, Math.sin(a) * 2.4); horse.rotation.y = -a; horse.castShadow = true; spin.add(horse);
  }
  const mid = new THREE.Mesh(new THREE.CylinderGeometry(0.5, 0.5, 3.8, 16), mat(0xff4a5e)); mid.position.y = 2.3; g.add(mid);
  L.updaters.push((dt, tt) => { spin.rotation.y = tt * 0.6; spin.children.forEach((o, i) => { if (o.geometry.type === 'CapsuleGeometry') o.position.y = 1.5 + Math.sin(tt * 2 + i) * 0.3; }); });
}
function lantern(L, x, z, c) {
  cyl(L, x, 1.6, z, 0.07, 3.2, 0x3a3150);
  const b = mesh(L, new THREE.SphereGeometry(0.36, 14, 10), new THREE.MeshStandardMaterial({ color: c, emissive: c, emissiveIntensity: 1.2 }), x, 3.35, z); b.castShadow = false;
}
function volcano(L, x, z) {
  const c = mesh(L, new THREE.CylinderGeometry(2.4, 9.5, 9, 40, 1), mat(0x6b4a3a, { roughness: 1 }), x, 4.5, z); c.castShadow = false;
  const lava = mesh(L, new THREE.CylinderGeometry(2.1, 2.1, 0.3, 32), new THREE.MeshStandardMaterial({ color: 0xff7a1a, emissive: 0xff5a00, emissiveIntensity: 1.4 }), x, 9.05, z); lava.castShadow = false;
  for (let k = 0; k < 6; k++) { const a = (k / 6) * PI * 2 + 0.4, s = mesh(L, new THREE.BoxGeometry(0.6, 6, 0.3), new THREE.MeshStandardMaterial({ color: 0xff7a1a, emissive: 0xff5a00, emissiveIntensity: 1 }), x + Math.cos(a) * 4.6, 5.4, z + Math.sin(a) * 4.6); s.lookAt(x, 5.4, z); s.rotateX(-0.42); s.castShadow = false; }
  const puffs = []; for (let k = 0; k < 7; k++) { const p = ball(L, x, 10, z, 1, 0x8a8494, { transparent: true, opacity: 0.6 }); p.castShadow = false; puffs.push([p, k / 7]); }
  L.updaters.push((dt, tt) => { lava.material.emissiveIntensity = 1.2 + Math.sin(tt * 3) * 0.4; for (const [p, o] of puffs) { const f = (tt * 0.18 + o) % 1; p.position.set(x + Math.sin(f * 6 + o * 9) * 1.5, 9.6 + f * 9, z); p.scale.setScalar(0.8 + f * 2.2); p.material.opacity = 0.65 * (1 - f); } });
  return V(x, 9.6, z);
}
function lavaPool(L, x, z, r) {
  const p = mesh(L, new THREE.CylinderGeometry(r, r, 0.08, 28), new THREE.MeshStandardMaterial({ color: 0xff7a1a, emissive: 0xff4a00, emissiveIntensity: 1.2 }), x, 0.03, z); p.castShadow = false;
  L.updaters.push((dt, tt) => { p.material.emissiveIntensity = 1 + Math.sin(tt * 2.4 + x) * 0.35; if (Math.random() < dt * 0.8) fx.burst(V(x + rand(-r, r) * 0.6, 0.2, z + rand(-r, r) * 0.6), 0xff9a2a, 3, 2, 0.6); });
}
function water(L) {
  const w = new THREE.Mesh(new THREE.RingGeometry(26, 120, 64), new THREE.MeshStandardMaterial({ color: 0x1590d8, roughness: 0.35, emissive: 0x0a4a80, emissiveIntensity: 0.35 }));
  w.rotation.x = -PI / 2; w.position.y = -0.35; L.root.add(w);
  L.updaters.push((dt, tt) => { w.position.y = -0.35 + Math.sin(tt * 0.8) * 0.05; });
}
// the edge of the island: something every few metres round it
function ring(n, r, f) { for (let k = 0; k < n; k++) { const a = (k / n) * PI * 2 + 0.2; f(Math.cos(a) * r, Math.sin(a) * r * 0.82, a, k); } }

export const BOARDS = [
  { id: 'dice', icon: '🏝️', name: 'Dice Island', rule: 'Pick up 2 keys to open the treasure chest on the bridge', time: 'fantasy', shape: { A: 20, B: 14.5, e: 0.55 }, builtin: true },
  {
    id: 'sugar', icon: '🍭', name: 'Sugar Hills', rule: 'Sweet spaces: blue gives 5 coins, red takes 5', time: 'sunset', shape: { A: 20, B: 14, e: 0.8, w: (a) => 1 + 0.07 * Math.cos(4 * a) },
    blue: 5, red: 5, deck: 0xff9cc6,
    ground: { kind: 'sprinkles', c: '#ffc7de', c2: '#ffffff', side: 0xb07a4a },
    decor(L) {
      for (const [x, z, c] of [[-9, -6, '#ff4a8a'], [9, -6.5, '#3d8bff'], [-15, 5, '#8f5bff'], [15, 4, '#ff8a1a'], [0, -9.5, '#2ecc71']]) lollipop(L, x, z, 1.2, c);
      for (const [x, z, n, s] of [[-4, -4.5, 'acc/ice-cream', 5], [4.5, 4.5, 'acc/cupcake', 5], [-5, 4.6, 'acc/donut-sprinkles', 6], [5.5, -4, 'acc/cupcake', 4.5]]) model(L, n, x, 0, z, s);
      for (const [x, z, n] of [[-3, 7.5, 'k/candy-cane-red'], [3, 7.5, 'k/candy-cane-green'], [-17, -2, 'k/candy-cane-green'], [17, 1, 'k/candy-cane-red']]) L.model(n, x, 0, z, 4, rand(0, 6));
      ring(16, 26, (x, z, a, k) => { if (k % 2) lollipop(L, x, z, 1.5, pick(['#ff4a8a', '#3d8bff', '#ffd23f', '#8f5bff'])); else model(L, pick(['acc/present-a-cube', 'k/present-b-round']), x, 0, z, 3); });
    },
  },
  {
    id: 'snow', icon: '❄️', name: 'Snowy Peak', rule: 'Slippery! When you stop you may slide one more space', time: 'morning', shape: { A: 20, B: 14.5, e: 1.25 },
    slide: true, deck: 0xbfe6ff,
    ground: { kind: 'snow', c: '#f4f9ff', c2: '#9fd0ff', side: 0x8fb5d8 },
    decor(L) {
      cone(L, 0, -9.5, 7, 9, 0xe8f2ff); cone(L, 0, -9.5, 3.2, 4.1, 0xffffff, 4.9); cone(L, -6, -10, 4.5, 6, 0xdde9f7); cone(L, 6.5, -10.5, 4, 5.4, 0xdde9f7);
      for (const [x, z, r] of [[-4.5, 4.2, 0.6], [4.8, 4.5, -0.5], [-12, -4, 0.9], [12.5, -3.5, -0.9]]) snowman(L, x, z, 1, r);
      for (const [x, z] of [[-8, 6], [8.5, -5.5], [-14, 3], [14, 3], [-5, -4], [5.5, -4.5]]) pine(L, x, z, 1.1, true);
      for (const [x, z] of [[-2, 5.5], [2.5, 5.8], [9, 6.5]]) model(L, 'k/q_Crystal2', x, 0, z, 2.2);
      ring(18, 26, (x, z) => pine(L, x, z, rand(1.4, 2), true));
    },
  },
  {
    id: 'volcano', icon: '🌋', name: 'Volcano Isle', rule: 'The volcano erupts every round: 3 spaces turn to lava (−5 coins)', time: 'sunset', shape: { A: 20, B: 14.5, e: 0.9, w: (a) => 1 + 0.08 * Math.sin(3 * a) },
    lava: true, deck: 0x6f6a74,
    ground: { kind: 'rock', c: '#5b4436', c2: '#3c2b22', side: 0x3c2b22 },
    decor(L, nodes, bd) {
      bd.top = volcano(L, 0, -9.5);
      for (const [x, z, r] of [[-9, 5.5, 1.6], [9.5, -5, 1.3], [-14, -3.5, 1.2], [13.5, 4.5, 1.5]]) lavaPool(L, x, z, r);
      for (const [x, z] of [[-4.5, 4.5], [5, 4.2], [-5.5, -3.8], [6, -3.5], [-12, 5], [12, -5]]) model(L, Math.random() < 0.5 ? 'Rock_1' : 'Rock_2', x, 0, z, rand(1.4, 2));
      model(L, 'k/pet-Cactoro', -3, 0, 6, 2.6, 0.4); model(L, 'k/pet-Cactoro', 3.5, 0, 6.5, 2.2, -0.5);
      ring(16, 26, (x, z) => model(L, Math.random() < 0.5 ? 'Rock_1' : 'Rock_2', x, 0, z, rand(2.4, 3.6)));
    },
  },
  {
    id: 'space', icon: '🚀', name: 'Star Station', rule: 'Warp pads: stop on one and you zap to its twin across the board', time: 'night', shape: { A: 19, B: 14, e: 0.85, w: (a) => 1 + 0.12 * Math.cos(5 * a - 2.5 * PI) },
    warp: [[4, 20], [12, 28]], deck: 0x5f6b9a,
    ground: { kind: 'grid', c: '#1d2350', c2: '#5fd3ff', side: 0x2a2f5a },
    decor(L) {
      for (const [x, z, s] of [[-8.5, -7, 1.3], [8.5, -7, 1.1], [0, -10, 1.6]]) rocket(L, x, z, s);
      planet(L, -26, 18, -30, 6, 0xff8a5f, 0xffd8a0); planet(L, 30, 22, -26, 4, 0x8f5bff, null); planet(L, 4, 26, -40, 3, 0x5fd3ff, 0xbfefff);
      for (const [x, z] of [[-4.5, 4.5], [5, 4.5], [-5, -4], [5.5, -4], [-13, 3.5], [13, -3]]) { const p = cyl(L, x, 1.2, z, 0.35, 2.4, 0x5fd3ff, { emissive: 0x2a9fff, emissiveIntensity: 0.9 }); p.castShadow = false; }
      for (const [x, z] of [[-2.5, 6.5], [2.5, 6.8]]) model(L, 'k/star', x, 1.2, z, 3);
      ring(20, 26, (x, z, a, k) => { if (k % 2) model(L, 'k/q_Crystal2', x, 0, z, 3); else { const c = cyl(L, x, 0.9, z, 0.5, 1.8, 0x9aa3c5, { metalness: 0.6, roughness: 0.3 }); ball(L, x, 2.1, z, 0.35, 0xff5fa2, { emissive: 0xff5fa2, emissiveIntensity: 1 }); c.castShadow = true; } });
    },
  },
  {
    id: 'pirate', icon: '⚓', name: 'Pirate Cove', rule: 'Crown sale! The crown costs something different every round (10 to 30 coins)', time: 'day', shape: { A: 20, B: 13.5, e: 0.75 },
    crownSale: true, deck: 0xa8763f,
    ground: { kind: 'sand', c: '#f5dca0', c2: '#d9b874', side: 0xc9a060, r: 27 },
    decor(L) {
      water(L); ship(L, 0, -31, PI / 2 + 0.25).scale.setScalar(1.5);
      for (let k = 0; k < 14; k++) { const a = (k / 14) * PI * 2, f = mesh(L, new THREE.TorusGeometry(1.2, 0.08, 6, 24), new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.6 }), Math.cos(a) * 28.5, -0.25, Math.sin(a) * 28.5 * 0.9); f.rotation.x = PI / 2; f.scale.set(1.8, 1, 1); f.castShadow = false; }
      for (const [x, z] of [[-9, 6], [9.5, -5.5], [-14, -3], [14, 3.5], [-5, -4.5], [5.5, 4.5]]) palm(L, x, z, 1);
      for (const [x, z] of [[-3, 6.5], [3, 6]]) { model(L, 'k/crate', x, 0, z, 1.8); }
      model(L, 'k/coin-gold', 0, 0.5, 6.4, 3, 0); model(L, 'k/crate', -7, 0, -9.5, 2.2); model(L, 'k/coin-gold', -7, 2.3, -9.5, 2.4, 0); model(L, 'k/detail-parasol-b', 7, 0, -9, 2.6);
      ring(14, 24.5, (x, z, a, k) => (k % 2 ? palm(L, x, z, 1.3) : model(L, pick(['k/crate', 'k/detail-parasol-a']), x, 0, z, 2.2)));
    },
  },
  {
    id: 'carnival', icon: '🎡', name: 'Night Carnival', rule: 'Coins count double in the last two turns!', time: 'night', shape: { A: 20, B: 14.5, e: 0.65, w: (a) => 1 + 0.06 * Math.cos(2 * a) },
    lastDouble: true, deck: 0x8f5bff,
    ground: { kind: 'checks', c: '#6b4bb8', c2: '#2a1d5a', side: 0x3a2a6a },
    decor(L) {
      ferris(L, 0, -11, 0); carousel(L, -11, -5.5);
      for (const [x, z] of [[11, -5], [-12, 5.5], [12, 5]]) L.model(pick(['k/bannerTowerRed', 'k/bannerTowerGreen']), x, 0, z, 2.4, rand(0, 6));
      for (const [x, z, n, s] of [[-4.5, 4.5, 'k/corn-dog', 3], [5, 4.5, 'acc/ice-cream', 4.5], [5, -4, 'k/trophy', 3]]) model(L, n, x, 0, z, s);
      for (const [x, z, c] of [[-2.5, 6.8, 0xffd23f], [2.5, 6.8, 0xff5fa2], [-7.5, -1, 0x5fd3ff], [7.5, 1, 0x8dff7a]]) lantern(L, x, z, c);
      for (let i = 0; i < 10; i++) { const b = place('z/Balloon', rand(-22, 22), rand(6, 11), rand(-18, 6), rand(2, 3), rand(0, 6), L.root); const y0 = b.position.y, ph = rand(0, 6); L.updaters.push((dt, tt) => { b.position.y = y0 + Math.sin(tt * 0.8 + ph) * 0.6; }); }
      ring(22, 26, (x, z, a, k) => lantern(L, x, z, [0xffd23f, 0xff5fa2, 0x5fd3ff, 0x8dff7a][k % 4]));
    },
  },
];
