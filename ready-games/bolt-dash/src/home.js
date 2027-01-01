// My Home: a room that is all yours. Pick furniture from the catalogue (it's all free), carry it in front of you,
// turn it and put it down. Small things go on top of tables and shelves, and anything can be picked up and moved
// again. Change the wallpaper and the floor, bounce on your own trampoline, and throw a party for your friends.
// Everything stays on this device (save.home).
import { THREE, CANNON, G, V, PI, rand, pick, fx, sfx, toast, place, world, save, persist, G_STATIC } from './core.js';
import { t } from './i18n.js';
import { Level } from './level.js';
import { MODES } from './modes.js';

const FS = 1.9, BS = 0.75, HX = 7, HZ = 6, WH = 3, DOOR = 1.15; // furniture scale, trampoline scale, room half sizes, wall height, half the door
const K = (n) => (n === 'Bouncer' ? 'Bouncer' : 'w/furniture-kit/' + n);
const CATALOG = [
  ['🛋️', 'Living room', [['loungeSofa', 'Sofa'], ['loungeSofaLong', 'Long sofa'], ['loungeSofaCorner', 'Corner sofa'], ['loungeDesignSofa', 'Fancy sofa'], ['loungeChair', 'Armchair'], ['loungeChairRelax', 'Comfy chair'],
    ['tableCoffee', 'Coffee table'], ['tableCoffeeGlass', 'Glass table'], ['cabinetTelevision', 'TV stand'], ['televisionModern', 'Big TV'], ['televisionVintage', 'Old TV'], ['bookcaseOpen', 'Bookshelf'],
    ['bookcaseClosedWide', 'Cupboard'], ['books', 'Books'], ['speaker', 'Speaker'], ['radio', 'Radio'], ['lampRoundFloor', 'Floor lamp'], ['lampRoundTable', 'Table lamp'], ['pottedPlant', 'Big plant'],
    ['plantSmall1', 'Small plant'], ['plantSmall2', 'Flower pot'], ['rugRound', 'Round rug'], ['rugRectangle', 'Big rug'], ['rugSquare', 'Square rug'], ['pillow', 'Pillow'], ['pillowBlue', 'Blue pillow'],
    ['bear', 'Teddy bear'], ['sideTable', 'Side table'], ['coatRackStanding', 'Coat stand']]],
  ['🛏️', 'Bedroom', [['bedSingle', 'Bed'], ['bedDouble', 'Big bed'], ['bedBunk', 'Bunk bed'], ['cabinetBedDrawer', 'Bedside drawers'], ['desk', 'Desk'], ['chairDesk', 'Desk chair'], ['computerScreen', 'Computer'], ['laptop', 'Laptop']]],
  ['🍳', 'Kitchen', [['kitchenFridge', 'Fridge'], ['kitchenStove', 'Cooker'], ['kitchenSink', 'Kitchen sink'], ['kitchenCabinet', 'Kitchen counter'], ['kitchenBar', 'Kitchen bar'], ['stoolBar', 'Bar stool'],
    ['kitchenMicrowave', 'Microwave'], ['toaster', 'Toaster'], ['kitchenCoffeeMachine', 'Coffee machine'], ['kitchenBlender', 'Blender'], ['table', 'Table'], ['tableRound', 'Round table'], ['tableCloth', 'Table with cloth'],
    ['chair', 'Chair'], ['chairCushion', 'Soft chair']]],
  ['🛁', 'Bathroom', [['bathtub', 'Bathtub'], ['shower', 'Shower'], ['toilet', 'Toilet'], ['bathroomSink', 'Washbasin'], ['washer', 'Washing machine']]],
  ['🎈', 'Fun', [['Bouncer', 'Trampoline'], ['cardboardBoxOpen', 'Box'], ['bench', 'Bench'], ['trashcan', 'Bin']]],
];
const ITEM = {}; for (const [ic, cat, list] of CATALOG) for (const [n, en] of list) ITEM[n] = { n, en, ic, cat };
export const HOME_MODELS = Object.keys(ITEM).filter((n) => n !== 'Bouncer').map((n) => 'furniture-kit/' + n);
const WALLS = [
  { en: 'Cream stripes', c: '#ffe9b8', c2: '#ffdc8f', p: 'stripes' }, { en: 'Mint dots', c: '#c9f5df', c2: '#98e6c0', p: 'dots' },
  { en: 'Sky stars', c: '#cfe6ff', c2: '#ffffff', p: 'stars' }, { en: 'Pink hearts', c: '#ffd6e8', c2: '#ff9cc6', p: 'hearts' },
  { en: 'Lilac stripes', c: '#e4d6ff', c2: '#cdb6ff', p: 'stripes' }, { en: 'Lemon', c: '#fff4a3', c2: '#fff4a3', p: 'plain' },
  { en: 'Peach checks', c: '#ffdcc7', c2: '#ffc6a3', p: 'checks' }, { en: 'Night sky', c: '#2b2f6b', c2: '#ffe066', p: 'stars' },
];
const FLOORS = [
  { en: 'Light wood', c: '#e3b77a', c2: '#c9965a', p: 'planks' }, { en: 'Dark wood', c: '#9a6338', c2: '#7b4a26', p: 'planks' },
  { en: 'Blue tiles', c: '#bfe3ff', c2: '#ffffff', p: 'tiles' }, { en: 'Pink tiles', c: '#ffc9df', c2: '#ffffff', p: 'tiles' },
  { en: 'Chess floor', c: '#f4f4f4', c2: '#3a3a4a', p: 'checks' }, { en: 'Green carpet', c: '#8fd18a', c2: '#7cc277', p: 'carpet' },
];
// the first time: a few things so the room isn't empty (all of them can be moved or taken away)
const START = [['rugRectangle', -3.2, -3.4, 0], ['cabinetTelevision', -3.2, -5.45, 0], ['televisionModern', -3.2, -5.45, 0], ['loungeSofa', -3.2, -1.4, PI], ['bedSingle', 4.9, -4.3, 0],
  ['bear', 4.9, -4.6, 0], ['pottedPlant', 6.35, 5.3, 0], ['lampRoundFloor', -6.35, -5.35, 0], ['bookcaseOpen', 1.2, -5.55, 0], ['Bouncer', 4.6, 2.6, 0]];

// ---- pictures for the walls and the floor, drawn on a little canvas and repeated
function star(x, cx, cy, r) { x.beginPath(); for (let i = 0; i < 10; i++) { const a = -PI / 2 + i * PI / 5, rr = i % 2 ? r * 0.45 : r; x.lineTo(cx + Math.cos(a) * rr, cy + Math.sin(a) * rr); } x.closePath(); x.fill(); }
function heart(x, cx, cy, r) { x.beginPath(); x.moveTo(cx, cy + r * 0.9); x.bezierCurveTo(cx - r * 1.4, cy - r * 0.2, cx - r * 0.6, cy - r * 1.2, cx, cy - r * 0.45); x.bezierCurveTo(cx + r * 0.6, cy - r * 1.2, cx + r * 1.4, cy - r * 0.2, cx, cy + r * 0.9); x.fill(); }
function patternTex(o) {
  const cv = document.createElement('canvas'); cv.width = cv.height = 256; const x = cv.getContext('2d');
  x.fillStyle = o.c; x.fillRect(0, 0, 256, 256); x.fillStyle = o.c2; x.strokeStyle = o.c2;
  if (o.p === 'stripes') for (let i = 0; i < 256; i += 64) x.fillRect(i, 0, 26, 256);
  else if (o.p === 'dots') for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) { x.beginPath(); x.arc(32 + i * 64, 32 + j * 64, 9, 0, PI * 2); x.fill(); }
  else if (o.p === 'stars') for (const [a, b, r] of [[48, 52, 16], [176, 40, 10], [120, 140, 13], [212, 190, 16], [40, 200, 9]]) star(x, a, b, r);
  else if (o.p === 'hearts') for (let i = 0; i < 2; i++) for (let j = 0; j < 2; j++) heart(x, 64 + i * 128 + (j ? 0 : 0), 64 + j * 128, 22);
  else if (o.p === 'checks') { x.fillRect(0, 0, 128, 128); x.fillRect(128, 128, 128, 128); }
  else if (o.p === 'planks') { for (let j = 0; j < 8; j++) { x.fillStyle = j % 2 ? o.c : o.c2; x.globalAlpha = 0.35 + (j * 37 % 5) * 0.08; x.fillRect(0, j * 32, 256, 32); x.globalAlpha = 1; x.fillStyle = o.c2; x.fillRect(0, j * 32, 256, 2); const off = (j * 97) % 256; x.fillRect(off, j * 32, 3, 32); x.fillRect((off + 128) % 256, j * 32, 3, 32); } }
  else if (o.p === 'tiles') { x.fillRect(0, 0, 256, 5); x.fillRect(0, 128, 256, 5); x.fillRect(0, 0, 5, 256); x.fillRect(128, 0, 5, 256); }
  else if (o.p === 'carpet') for (let i = 0; i < 700; i++) { x.globalAlpha = 0.5; x.fillRect((i * 73) % 256, (i * 151) % 256, 3, 3); }
  x.globalAlpha = 1;
  const tx = new THREE.CanvasTexture(cv); tx.wrapS = tx.wrapT = THREE.RepeatWrapping; tx.colorSpace = THREE.SRGBColorSpace; tx.anisotropy = 4; return tx;
}
function skyTex() {
  const cv = document.createElement('canvas'); cv.width = 64; cv.height = 64; const x = cv.getContext('2d'), g = x.createLinearGradient(0, 0, 0, 64);
  g.addColorStop(0, '#5fb4ff'); g.addColorStop(1, '#d9f1ff'); x.fillStyle = g; x.fillRect(0, 0, 64, 64);
  x.fillStyle = 'rgba(255,255,255,.95)'; for (const [a, b, r] of [[18, 30, 7], [27, 27, 9], [36, 31, 6], [48, 46, 5], [55, 44, 6]]) { x.beginPath(); x.arc(a, b, r, 0, PI * 2); x.fill(); }
  const tx = new THREE.CanvasTexture(cv); tx.colorSpace = THREE.SRGBColorSpace; return tx;
}

// ---- the size of each piece (measured once), so it can stand centred, turn, and stack
const INFO = {};
function info(n) {
  if (INFO[n]) return INFO[n];
  const tmp = new THREE.Group(), o = place(K(n), 0, 0, 0, n === 'Bouncer' ? BS : FS, 0, tmp); tmp.updateMatrixWorld(true);
  const bb = new THREE.Box3().setFromObject(o), c = bb.getCenter(V()), s = bb.getSize(V());
  return (INFO[n] = { off: V(-c.x, -bb.min.y, -c.z), s, small: Math.max(s.x, s.z) < 1.3 && s.y < 1.7 });
}
// the furniture's colours are a little deeper in the sunny room, like in the catalogue (each colour is shared by every copy)
const SOFT = new Map();
function model(n) {
  const I = info(n), g = new THREE.Group(), o = place(K(n), I.off.x, I.off.y, I.off.z, n === 'Bouncer' ? BS : FS, 0, g);
  if (n !== 'Bouncer') o.traverse((m) => { if (!m.isMesh || !m.material?.color) return; let s = SOFT.get(m.material); if (!s) { s = m.material.clone(); const h = s.color.getHSL({}); s.color.setHSL(h.h, Math.min(1, h.s * 1.2), h.l * (h.l > 0.8 ? 0.88 : 0.76)); SOFT.set(m.material, s); } m.material = s; });
  return g;
}
const ext = (n, r) => { const s = info(n).s, c = Math.abs(Math.cos(r)), si = Math.abs(Math.sin(r)); return { x: (c * s.x + si * s.z) / 2, z: (si * s.x + c * s.z) / 2 }; };
const ray = new CANNON.RaycastResult();
// the height to stand a piece on at x, z: the floor, or the top of whatever is there
function support(x, z, ignore) {
  const was = ignore ? ignore.collisionFilterGroup : 0; if (ignore) ignore.collisionFilterGroup = 0;
  ray.reset(); world.raycastClosest(new CANNON.Vec3(x, 6, z), new CANNON.Vec3(x, -0.5, z), { collisionFilterMask: G_STATIC, skipBackfaces: true }, ray);
  if (ignore) ignore.collisionFilterGroup = was;
  return ray.hasHit ? Math.max(0, ray.hitPointWorld.y) : 0;
}

let uiEl = null;
function ui() {
  if (uiEl) return uiEl;
  uiEl = document.createElement('div'); uiEl.id = 'homeUi'; document.body.appendChild(uiEl);
  uiEl.addEventListener('pointerdown', (e) => e.stopPropagation());
  uiEl.addEventListener('click', (e) => { const b = e.target.closest('[data-h]'); if (b) { e.stopPropagation(); home.act(b.dataset.h); } });
  return uiEl;
}

const home = {
  id: 'home', name: t('My Home'), short: t('My Home'), kind: 'world', icon: 'flag', hidden: true, time: 'day',
  noItems: true, noAbilities: true, noPush: true, noCombos: true, noLift: true,
  desc: t('Decorate your own home and invite friends round'), weapons: '—',
  camDist: 4.6,
  ui: null, // set by main: { panel(title, items, onPick), close() }
  build() {
    const L = new Level({ killY: -10 }); G.level = L; this.L = L; this.t = 0; this.held = null; this.near = null; this.partyT = 0; this.items = []; this.uiKey = '';
    if (!save.home || !Array.isArray(save.home.items)) save.home = { wall: 0, floor: 0, items: null };
    // in a room, a friend sees the host's home (a copy: nothing they do changes it or their own home)
    const D = this.netLayout ? JSON.parse(JSON.stringify(this.netLayout)) : save.home; this.D = D; this.guest = !!this.netLayout; this.netLayout = null;
    // the garden round the house, with a hedge and trees, and an invisible fence far out
    const grass = new THREE.Mesh(new THREE.CircleGeometry(26, 48), new THREE.MeshStandardMaterial({ color: 0x8fd16a, roughness: 1 })); grass.rotation.x = -PI / 2; grass.position.y = -0.03; grass.receiveShadow = true; L.root.add(grass);
    L.box(0, -1, 0, 26, 1, 26);
    for (let k = 0; k < 28; k++) { const a = (k / 28) * PI * 2; L.model(k % 4 ? 'Bush' : 'Tree', Math.cos(a) * 17, 0, Math.sin(a) * 17, k % 4 ? 1.4 : 1.1, rand(0, 6)); }
    for (const [x, z, hx, hz] of [[0, -18.5, 19, 0.5], [0, 18.5, 19, 0.5], [-18.5, 0, 0.5, 19], [18.5, 0, 0.5, 19]]) L.box(x, 3, z, hx, 3, hz, { mask: 2 });
    // the floor and the walls (the front wall is low, with a door, so you can see in from outside)
    this.floorMat = new THREE.MeshStandardMaterial({ roughness: 0.8 });
    const fl = new THREE.Mesh(new THREE.PlaneGeometry(HX * 2, HZ * 2), this.floorMat); fl.rotation.x = -PI / 2; fl.position.y = 0.005; fl.receiveShadow = true; L.root.add(fl);
    this.wallMats = []; const white = new THREE.MeshStandardMaterial({ color: 0xf7f3ee, roughness: 0.9 }), trim = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.6 });
    const wall = (cx, cz, len, h, ry) => {
      const m = new THREE.MeshStandardMaterial({ roughness: 0.9 }); m.userData.rep = [len / 2.4, h / 2.4]; this.wallMats.push(m);
      const mesh = new THREE.Mesh(new THREE.BoxGeometry(len, h, 0.3), [white, white, white, white, m, white]); mesh.position.set(cx, h / 2, cz); mesh.rotation.y = ry; mesh.castShadow = true; mesh.receiveShadow = true; L.root.add(mesh);
      const sk = new THREE.Mesh(new THREE.BoxGeometry(len, 0.16, 0.06), trim); sk.position.set(0, -h / 2 + 0.08, 0.18); mesh.add(sk); // the skirting board
      L.box(cx, h / 2, cz, Math.abs(Math.cos(ry)) * len / 2 + Math.abs(Math.sin(ry)) * 0.15, h / 2, Math.abs(Math.sin(ry)) * len / 2 + Math.abs(Math.cos(ry)) * 0.15);
    };
    wall(0, -HZ - 0.15, HX * 2 + 0.6, WH, 0); wall(-HX - 0.15, 0, HZ * 2, WH, PI / 2); wall(HX + 0.15, 0, HZ * 2, WH, -PI / 2);
    const fw = HX + 0.3 - DOOR; wall(-DOOR - fw / 2, HZ + 0.15, fw, 1.1, PI); wall(DOOR + fw / 2, HZ + 0.15, fw, 1.1, PI);
    const wood = new THREE.MeshStandardMaterial({ color: 0xb07a4a, roughness: 0.7 });
    for (const sx of [-1, 1]) { const p = new THREE.Mesh(new THREE.BoxGeometry(0.22, 2.4, 0.4), wood); p.position.set(sx * (DOOR + 0.11), 1.2, HZ + 0.15); p.castShadow = true; L.root.add(p); L.box(sx * (DOOR + 0.11), 1.2, HZ + 0.15, 0.11, 1.2, 0.2); }
    const beam = new THREE.Mesh(new THREE.BoxGeometry(DOOR * 2 + 0.44, 0.22, 0.4), wood); beam.position.set(0, 2.4, HZ + 0.15); L.root.add(beam); L.box(0, 2.4, HZ + 0.15, DOOR + 0.22, 0.11, 0.2); // (solid, so the camera stops in front of it instead of sitting just behind it with the beam filling the screen)
    // windows with a sky in them
    const sky = new THREE.MeshBasicMaterial({ map: skyTex() });
    const win = (x, y, z, ry) => {
      const g = new THREE.Group(); g.position.set(x, y, z); g.rotation.y = ry; L.root.add(g);
      const gl = new THREE.Mesh(new THREE.PlaneGeometry(1.8, 1.2), sky); gl.position.z = 0.01; g.add(gl);
      for (const [w, h, px, py] of [[2, 0.12, 0, 0.64], [2, 0.12, 0, -0.64], [0.12, 1.4, 0.94, 0], [0.12, 1.4, -0.94, 0], [0.08, 1.2, 0, 0], [1.8, 0.08, 0, 0]]) { const f = new THREE.Mesh(new THREE.BoxGeometry(w, h, 0.08), trim); f.position.set(px, py, 0.04); g.add(f); }
    };
    win(-3.6, 1.75, -HZ, 0); win(3.6, 1.75, -HZ, 0); win(-HX, 1.75, 0, PI / 2); win(HX, 1.75, 0, -PI / 2);
    // a warm lamp, and three coloured lights for parties
    const lamp = new THREE.PointLight(0xfff0d0, 0.6, 20); lamp.position.set(0, 2.8, 0); L.root.add(lamp);
    this.disco = [0xff4a8a, 0x4ab0ff, 0xffd23f].map((c, i) => { const l = new THREE.PointLight(c, 0, 14); l.position.set(Math.cos(i * 2.1) * 3, 2.6, Math.sin(i * 2.1) * 3); L.root.add(l); return l; });
    this.paint();
    if (!D.items) { D.items = []; for (const [n, x, z, r] of START) D.items.push({ n, x, z, r, y: null }); }
    for (const it of D.items) { if (!ITEM[it.n]) continue; this.add(it); }
    D.items = this.items.map((e) => e.it); if (!this.guest) persist();
    if (!this.guest) this.tip = setTimeout(() => toast(t('Tap Furniture, pick something, then put it where you like!'), 3.5), 900);
  },
  paint() {
    const w = WALLS[this.D.wall % WALLS.length], f = FLOORS[this.D.floor % FLOORS.length];
    const wt = patternTex(w); for (const m of this.wallMats) { m.map?.dispose(); m.map = wt.clone(); m.map.needsUpdate = true; m.map.repeat.set(...m.userData.rep); m.needsUpdate = true; }
    this.floorMat.map?.dispose(); this.floorMat.map = patternTex(f); this.floorMat.map.repeat.set(HX / 1.6, HZ / 1.6); this.floorMat.needsUpdate = true;
  },
  // put a piece in the room (its height is worked out if it isn't known yet)
  add(it) {
    const I = info(it.n); if (it.y == null) it.y = I.small ? support(it.x, it.z) : 0;
    const g = model(it.n); g.position.set(it.x, it.y, it.z); g.rotation.y = it.r; this.L.root.add(g);
    let b = null; if (I.s.y > 0.12) b = this.L.box(it.x, it.y + I.s.y / 2, it.z, I.s.x / 2 * 0.92, I.s.y / 2, I.s.z / 2 * 0.92, { ry: it.r });
    const e = { it, g, b, lo: null };
    if (it.n === 'Bouncer') { e.lo = { x: it.x, z: it.z, y: it.y + I.s.y, r: Math.min(I.s.x, I.s.z) * 0.42, vy: 15, fx: 0, fz: 0, lock: 0.25, onUse: () => { e.sq = 0.35; sfx.boing?.(); } }; this.L.launchers.push(e.lo); }
    this.items.push(e); return e;
  },
  remove(e) {
    e.g.removeFromParent(); if (e.b) { world.removeBody(e.b); const i = this.L.bodies.indexOf(e.b); if (i >= 0) this.L.bodies.splice(i, 1); }
    if (e.lo) { const i = this.L.launchers.indexOf(e.lo); if (i >= 0) this.L.launchers.splice(i, 1); }
    this.items.splice(this.items.indexOf(e), 1);
    // things that were standing on it come down
    for (const o of [...this.items].sort((a, b) => a.it.y - b.it.y)) {
      if (o.it.y < 0.05) continue; const y = info(o.it.n).small ? support(o.it.x, o.it.z, o.b) : 0; if (Math.abs(y - o.it.y) < 0.02) continue;
      o.it.y = y; o.g.position.y = y; if (o.b) o.b.position.y = y + info(o.it.n).s.y / 2; if (o.lo) o.lo.y = y + info(o.it.n).s.y;
    }
  },
  save() { this.D.items = this.items.map((e) => e.it); persist(); },
  // ---- carrying a piece: it floats in front of you until you put it down
  hold(n, r) {
    this.drop(); const p = G.player; if (!p) return;
    const g = model(n); g.traverse((m) => { if (m.isMesh) { m.material = m.material.clone(); m.material.transparent = true; m.material.opacity = 0.62; m.material.depthWrite = false; m.castShadow = false; } }); this.L.root.add(g);
    const ring = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ color: 0x6dff8a, transparent: true, opacity: 0.35, depthWrite: false })); ring.rotation.x = -PI / 2; this.L.root.add(ring);
    const q = PI / 2; this.held = { n, r: r ?? Math.round((p.facing + PI) / q) * q, g, ring, x: p.pos.x, z: p.pos.z, y: 0 }; sfx.pickup?.(); this.refresh();
  },
  drop() { const h = this.held; if (!h) return; h.g.removeFromParent(); h.ring.removeFromParent(); h.ring.geometry.dispose(); this.held = null; this.refresh(); },
  pose(dt) {
    const h = this.held, p = G.player; if (!h || !p) return;
    const I = info(h.n), e = ext(h.n, h.r), f = { x: Math.sin(p.facing), z: Math.cos(p.facing) }, d = 0.9 + Math.max(e.x, e.z);
    const sn = (v) => Math.round(v * 4) / 4;
    const x = Math.max(-HX + 0.1 + e.x, Math.min(HX - 0.1 - e.x, sn(p.pos.x + f.x * d))), z = Math.max(-HZ + 0.1 + e.z, Math.min(HZ - 0.1 - e.z, sn(p.pos.z + f.z * d)));
    const y = I.small ? support(x, z) : 0, k = 1 - Math.exp(-14 * dt); h.x += (x - h.x) * k; h.z += (z - h.z) * k; h.y += (y - h.y) * k; h.tx = x; h.tz = z; h.ty = y;
    h.g.position.set(h.x, h.y + 0.12 + Math.sin(this.t * 5) * 0.05, h.z); h.g.rotation.y += Math.atan2(Math.sin(h.r - h.g.rotation.y), Math.cos(h.r - h.g.rotation.y)) * k;
    h.ring.position.set(h.x, h.y + 0.03, h.z); h.ring.rotation.z = h.r; h.ring.scale.set(I.s.x, I.s.z, 1);
  },
  put() {
    const h = this.held; if (!h) return; const it = { n: h.n, x: h.tx ?? h.x, z: h.tz ?? h.z, r: h.r, y: h.ty ?? 0 };
    if (this.items.length >= 120) return toast(t('Your home is full! Take something away first'), 2);
    const n = h.n; this.drop(); this.add(it); this.save();
    fx.dust(V(it.x, it.y + 0.1, it.z), 10, 0xffffff, 1.2); sfx.land?.(); sfx.coin?.();
    if (!this.D.placed) { this.D.placed = 1; toast(t('Nice! Stand next to it and tap ✋ Move it to move it again'), 3); }
    return n;
  },
  pickNear() {
    const e = this.near; if (!e) return; const { n, r } = e.it; this.remove(e); this.near = null; this.save(); this.hold(n, r);
  },
  act(id) {
    sfx.click?.();
    if (this.guest && id !== 'party') return; // a friend's home: look round and party, but the furniture is theirs
    if (id === 'use') { if (this.held) this.put(); else if (this.near) this.pickNear(); else this.act('furn'); return; }
    if (id === 'furn') {
      const list = CATALOG.flatMap(([ic, cat, l]) => l.map(([n, en]) => ({ id: n, name: t(en), sub: ic + ' ' + t(cat), price: 0, model: K(n) })));
      this.ui?.panel(t('Furniture'), list, (n) => { this.ui.close(); this.hold(n); });
      return;
    }
    if (id === 'games') { if (this.morph) return; this.drop(); this.ui?.games?.(); return; }
    if (id === 'put') return this.put();
    if (id === 'rotL' || id === 'rotR') { if (this.held) { this.held.r += (id === 'rotL' ? 1 : -1) * PI / 4; sfx.tick?.(); } return; }
    if (id === 'bin') { this.drop(); toast(t('Taken away'), 1.2); return; }
    if (id === 'move') return this.pickNear();
    if (id === 'wall') { this.D.wall = (this.D.wall + 1) % WALLS.length; this.paint(); persist(); toast('🎨 ' + t(WALLS[this.D.wall].en), 1.4); return; }
    if (id === 'floor') { this.D.floor = (this.D.floor + 1) % FLOORS.length; this.paint(); persist(); toast('🟫 ' + t(FLOORS[this.D.floor].en), 1.4); return; }
    if (id === 'party') {
      this.partyT = 12; sfx.win?.(); fx.confetti(V(0, 3, 0), 160); toast(t('Party time! 🎉'), 2);
      this.beatT = 0; this.beatK = 0; for (const r of G.runners) setTimeout(() => r.emote?.('dance'), 300 + Math.random() * 500);
    }
  },
  refresh() {
    const h = !!this.held, n = !!this.near, key = (h ? 'h' : 'n') + (n ? 1 : 0); if (key === this.uiKey) return; this.uiKey = key;
    const B = (id, ic, label, cls = '', kb = '') => `<button data-h="${id}" class="${cls}"${kb ? ` title="${kb}"` : ''}><b>${ic}</b><span>${label}</span></button>`;
    ui().innerHTML = h
      ? B('rotL', '⟲', t('Turn')) + B('put', '✅', t('Put here'), 'hGo', 'E') + B('rotR', '⟳', t('Turn'), '', 'R') + B('bin', '🗑', t('Take away'))
      : this.guest ? B('party', '🎉', t('Party')) : B('games', '<svg class="i"><use href="#i-play"/></svg>', t('Games'), 'hGame') + B('furn', '🛋️', t('Furniture'), 'hGo', 'E') + (n ? B('move', '✋', t('Move it'), 'hMv', 'E') : '') + B('wall', '🎨', t('Walls')) + B('floor', '🟫', t('Floor')) + B('party', '🎉', t('Party'));
    ui().hidden = false;
  },
  spawn(i) { if (i === 0) return { x: 0, y: 0.5, z: 1.4, facing: PI }; const a = i * 2.2; return { x: Math.cos(a) * 3.5, y: 0.5, z: 1 + Math.sin(a) * 2.5, facing: rand(0, 6) }; },
  goalText() { return t('Decorate your home! Open the furniture and put things where you like'); },
  hudInfo() { return { value: '🏠', label: this.roomCode ? t('Room code: {c}', { c: this.roomCode }) : t('{n} things', { n: this.items.length }) }; },
  onFall(r) { const s = this.spawn(r.isPlayer ? 0 : 1); r.reset(s.x, 1, s.z, s.facing); },
  target(r, dt) {
    const ai = r.ai; ai.homeT = (ai.homeT ?? rand(1, 4)) - dt;
    if (this.partyT > 0) { if (!r.emo && Math.random() < dt * 0.8) r.emote(pick(['dance', 'dance', 'spin'])); return { x: r.pos.x, z: r.pos.z, stop: true }; }
    if (!ai.spot || ai.homeT < 0) { ai.spot = { x: rand(-HX + 1, HX - 1), z: rand(-HZ + 1, HZ - 1) }; ai.homeT = rand(5, 10); ai.emoDone = false; }
    if (Math.hypot(ai.spot.x - r.pos.x, ai.spot.z - r.pos.z) < 1) { if (!ai.emoDone && Math.random() < dt * 0.5) { ai.emoDone = true; r.emote(pick(['wave', 'dance', 'yes'])); } return { x: r.pos.x, z: r.pos.z, stop: true }; }
    return { x: ai.spot.x, z: ai.spot.z, near: 0.9, noJump: true, speed: 0.5 };
  },
  // the house turns into the game: the furniture spins up into the air and shrinks away, then the game starts
  transform(done) {
    if (this.morph) return; this.drop(); this.morph = { t: 0, done, fired: false }; if (uiEl) uiEl.hidden = true;
    sfx.win?.(); fx.confetti(V(0, 3, 0), 200); for (const r of G.runners) setTimeout(() => r.emote?.('cheer'), 100 + Math.random() * 300);
  },
  update(dt) {
    this.t += dt; const p = G.player;
    if (this.morph) {
      const m = this.morph; m.t += dt; const k = Math.min(1, m.t / 1.3), e2 = k * k;
      this.items.forEach((e, i) => { e.g.position.y = e.it.y + e2 * (4 + (i % 3)); e.g.rotation.y = e.it.r + e2 * (8 + i % 4); e.g.scale.setScalar(Math.max(0.001, 1 - k * 0.95)); });
      this.disco.forEach((l, i) => { const a = this.t * 5 + i * 2.1; l.intensity = 3 * k; l.position.set(Math.cos(a) * 3, 2.4, Math.sin(a) * 3); });
      if (Math.random() < dt * 6) fx.confetti(V(rand(-4, 4), 3, rand(-3, 3)), 30);
      if (m.t > 1.4 && !m.fired) { m.fired = true; m.done?.(); }
      return;
    }
    this.pose(dt);
    // the piece you are next to (to move it again) glows a little
    let best = null;
    if (!this.held && p && !p.out) {
      const fx_ = p.pos.x + Math.sin(p.facing) * 1.1, fz = p.pos.z + Math.cos(p.facing) * 1.1; let bd = 1.5;
      for (const e of this.items) { const d = Math.hypot(e.it.x - fx_, e.it.z - fz) - Math.max(ext(e.it.n, e.it.r).x, ext(e.it.n, e.it.r).z) * 0.6; if (d < bd && e.it.y < p.pos.y + 1.6) { bd = d; best = e; } }
    }
    if (best !== this.near) { if (this.near) this.near.g.scale.setScalar(1); this.near = best; }
    if (best) best.g.scale.setScalar(1 + 0.035 * (1 + Math.sin(this.t * 7)));
    for (const e of this.items) if (e.sq > 0) { e.sq -= dt; e.g.scale.y = 1 - Math.sin(e.sq * 18) * e.sq * 0.8; }
    // a party: coloured lights spin round, confetti now and then
    if (this.partyT > 0) {
      this.partyT -= dt; const on = this.partyT > 0;
      this.disco.forEach((l, i) => { const a = this.t * 2 + i * 2.1; l.intensity = on ? 2.4 : 0; l.position.set(Math.cos(a) * 4, 2.5, Math.sin(a) * 3.5); });
      if (on && Math.random() < dt * 1.2) fx.confetti(V(rand(-4, 4), 3.2, rand(-3, 3)), 40);
      if (on && (this.beatT -= dt) <= 0) { this.beatT += 0.5; sfx.drum?.(this.beatK++ % 2 ? 'snare' : 'kick'); sfx.drum?.('hat', 0.25); }
    }
    this.refresh();
  },
  cleanup() { this.morph = null; this.roomCode = null; clearTimeout(this.tip); this.drop(); if (uiEl) uiEl.hidden = true; this.items = []; this.near = null; this.uiKey = ''; },
};
MODES.home = home;
export { home };
