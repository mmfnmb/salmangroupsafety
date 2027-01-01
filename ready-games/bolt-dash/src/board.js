// Dice Island: a board game with dice for up to 4 players (bots fill the empty seats; on one screen the local
// players take turns). Roll the dice and hop along the path:
//   blue +3 coins · red -3 coins · green = lucky surprise · purple = a trick · the shop sells dice and a warp.
// Pass the crown with 20 coins to buy it; then it flies to another space. When everyone has moved, a mini game
// (one of the real rounds) pays coins by place. After the last turn three bonus crowns are given; most crowns wins.
import { THREE, M, G, V, PI, rand, pick, clamp, damp, fx, sfx, toast, camera, sun, place, save, applyTime } from './core.js';
import { BOARDS, ground } from './boards.js';
import { t } from './i18n.js';
import { Level, finishLevel } from './level.js';
import { MODES } from './modes.js';
import { makeBody } from './chars.js';
import { dress } from './cosmetics.js';

let API = null; // filled in by main.js: rig, playOn, startMini, toMenu, portrait, reward, persist
export function initBoard(api) { API = api; }

const N = 32, A = 20, B = 14.5, CROWN_COST = 20, START_COINS = 10, PRIZE = [10, 6, 3, 1];
const TYPE_COL = { start: 0xffffff, blue: 0x3d8bff, red: 0xff4a5e, lucky: 0x36d67e, trick: 0x9b5cff, shop: 0xffc22e, warp: 0x22d3ee }, LAVA = 0xff6a1a;
// what a space shows on top: blue and red show how many coins (it differs on some boards)
const label = (n, bd) => (n.type === 'blue' ? '+' + (bd?.blue ?? 3) : n.type === 'red' ? '−' + (n.lava ? 5 : bd?.red ?? 3) : null);
const SHOP = [
  { id: 'double', price: 8, name: () => t('Double Dice'), desc: () => t('Roll two dice') },
  { id: 'small', price: 3, name: () => t('Little Dice'), desc: () => t('Rolls only 1, 2 or 3') },
  { id: 'warp', price: 15, name: () => t('Crown Warp'), desc: () => t('Jump right next to the crown') },
  { id: 'trap', price: 5, name: () => t('Coin Trap'), desc: () => t('Set it on your space: whoever stops there gives you 5 coins') },
  { id: 'swap', price: 10, name: () => t('Swap Ticket'), desc: () => t('Swap places with whoever is closest to the crown') },
];
const ITEM_ICON = { double: '🎲🎲', small: '🎲', warp: '🌀', trap: '🪤', swap: '🔄' }, BAG = 3;
// classic buttons: the game's own drawn icons and plain words, no emoji
const IC = (n) => `<svg class="i"><use href="#i-${n}"/></svg>`, COIN = IC('coin'), CROWN = IC('crown'), KEY = '<svg class="i" viewBox="0 0 24 24"><circle cx="7.5" cy="12" r="4.5" fill="none" stroke="currentColor" stroke-width="3"/><path d="M12 12h10M18 12v4M21 12v3" stroke="currentColor" stroke-width="3" stroke-linecap="round"/></svg>';
const BCOL = { dice: '#2bb673', sugar: '#ff5fa8', snow: '#3aa8e0', volcano: '#ff6a3d', space: '#7c5cff', pirate: '#c8892f', carnival: '#a64bff' };
const PLACE = (n) => `<i class="bPl p${n}">${n}</i>`;
// every character has its own die too (you choose: the normal one or yours)
const DICE = [
  { id: 'rocket', name: () => t('Rocket die'), faces: [0, 0, 0, 8, 8, 10] },
  { id: 'steady', name: () => t('Steady die'), faces: [3, 3, 4, 4, 4, 5] },
  { id: 'coin', name: () => t('Coin die'), faces: [1, 1, 2, 2, 3, 3], coins: 2 },
  { id: 'risky', name: () => t('Risky die'), faces: [1, 1, 1, 9, 9, 9] },
  { id: 'even', name: () => t('Even die'), faces: [2, 2, 4, 4, 6, 6] },
  { id: 'lucky', name: () => t('Lucky die'), faces: [1, 2, 3, 4, 5, 6], lucky: true },
];
const dieOf = (part) => { const id = part.equip?.char || part.equip?.skin || 'bolt'; let h = 7; for (const c of id) h = (h * 31 + c.charCodeAt(0)) | 0; return DICE[Math.abs(h) % DICE.length]; };
const dieDesc = (d) => d.faces.join(' ') + (d.coins ? ' · +' + d.coins + '🪙' : d.lucky ? ' · 6 = +5🪙' : '');
// keys (3 on the board) and the treasure chest on the bridge: pass it with 2 keys for a crown
function keyModel() {
  const g = new THREE.Group(), m = new THREE.MeshStandardMaterial({ color: 0xffc93c, metalness: 0.7, roughness: 0.3, emissive: 0x7a5200, emissiveIntensity: 0.3 });
  const ring = new THREE.Mesh(new THREE.TorusGeometry(0.28, 0.08, 8, 20), m); ring.position.y = 0.42; g.add(ring);
  const bar = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.7, 0.11), m); bar.position.y = -0.1; g.add(bar);
  for (const y of [-0.32, -0.16]) { const tth = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.09, 0.1), m); tth.position.set(0.12, y, 0); g.add(tth); }
  g.traverse((o) => { if (o.isMesh) o.castShadow = true; }); return g;
}
function chestModel() {
  const g = new THREE.Group(), wood = new THREE.MeshStandardMaterial({ color: 0xa8643a, roughness: 0.7 }), gold = new THREE.MeshStandardMaterial({ color: 0xffc93c, metalness: 0.7, roughness: 0.3 });
  const box = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.8, 1), wood); box.position.y = 0.4; g.add(box);
  const lid = new THREE.Group(); lid.position.set(0, 0.8, -0.5); g.add(lid); g.userData.lid = lid;
  const top = new THREE.Mesh(new THREE.CylinderGeometry(0.5, 0.5, 1.5, 16, 1, false, 0, PI), wood); top.rotation.z = PI / 2; top.position.z = 0.5; lid.add(top);
  for (const x of [-0.6, 0.6]) { const b = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.82, 1.04), gold); b.position.set(x, 0.4, 0); g.add(b); }
  const lock = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.3, 0.1), gold); lock.position.set(0, 0.62, 0.52); g.add(lock);
  g.traverse((o) => { if (o.isMesh) o.castShadow = true; }); return g;
}
function trapModel() {
  const g = new THREE.Group(), m = new THREE.MeshStandardMaterial({ color: 0x8a8fa8, metalness: 0.6, roughness: 0.4 });
  const base = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.6, 0.1, 18), new THREE.MeshStandardMaterial({ color: 0xff4a5e, roughness: 0.5 })); g.add(base);
  for (let i = 0; i < 8; i++) { const a = (i / 8) * PI * 2, sp = new THREE.Mesh(new THREE.ConeGeometry(0.09, 0.3, 6), m); sp.position.set(Math.cos(a) * 0.42, 0.18, Math.sin(a) * 0.42); g.add(sp); }
  const coin = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.22, 0.06, 16), new THREE.MeshStandardMaterial({ color: 0xffd23f, metalness: 0.5, roughness: 0.3 })); coin.position.y = 0.12; g.add(coin);
  return g;
}
const MINIS = ['fall', 'sumo', 'memory', 'spinbar', 'barrels', 'gifts', 'path', 'chairs', 'bomb', 'tails', 'cannons', 'lava', 'rising', 'sprint', 'arena', 'beat', 'brawl', 'maze', 'treasure', 'hill', 'bigslide', 'paint'];

// ---------------------------------------------------------------- the board: a loop round the island and a bridge across the middle
function buildGraph(bd = BOARDS[0]) {
  // a rounded shape (each board has its own), spaced evenly along its length; space 0 is at the front, the path goes right first
  const pts = [], M_ = 720, sh = bd.shape || { A, B, e: 0.55 };
  for (let i = 0; i <= M_; i++) { const a = PI / 2 - (i / M_) * PI * 2, c = Math.cos(a), s = Math.sin(a), w = sh.w ? sh.w(a) : 1; pts.push(V(sh.A * w * Math.sign(c) * Math.abs(c) ** sh.e, 0, sh.B * w * Math.sign(s) * Math.abs(s) ** sh.e)); }
  const cum = [0]; for (let i = 1; i < pts.length; i++) cum.push(cum[i - 1] + pts[i].distanceTo(pts[i - 1]));
  const L = cum[cum.length - 1], nodes = [];
  for (let k = 0; k < N; k++) { const want = (k / N) * L; let i = 1; while (cum[i] < want) i++; const f = (want - cum[i - 1]) / (cum[i] - cum[i - 1] || 1); const p = pts[i - 1].clone().lerp(pts[i], f); nodes.push({ id: k, x: p.x, z: p.z, next: [(k + 1) % N], prev: [(k + N - 1) % N], type: 'blue' }); }
  const kinds = { 0: 'start', 3: 'lucky', 5: 'red', 6: 'shop', 9: 'trick', 11: 'lucky', 13: 'red', 15: 'trick', 17: 'red', 19: 'lucky', 21: 'red', 22: 'shop', 25: 'trick', 27: 'lucky', 29: 'red' };
  for (const [k, v] of Object.entries(kinds)) nodes[k].type = v;
  for (const [a, b] of bd.warp || []) { nodes[a].type = nodes[b].type = 'warp'; nodes[a].twin = b; nodes[b].twin = a; }
  // the bridge: from the right side straight across to the left side (a short cut with more red spaces)
  const J1 = N / 4, J2 = (3 * N) / 4, a = nodes[J1], b = nodes[J2], bt = ['blue', 'red', 'lucky', 'red', 'blue', 'red'];
  let prev = J1;
  for (let i = 0; i < 6; i++) { const f = (i + 1) / 7, id = nodes.length; nodes.push({ id, x: a.x + (b.x - a.x) * f, z: a.z + (b.z - a.z) * f, next: [], prev: [prev], type: bt[i], bridge: true }); nodes[prev === J1 ? J1 : prev].next.push(id); if (prev !== J1) nodes[prev].next = [id]; prev = id; }
  nodes[prev].next = [J2]; nodes[J2].prev.push(prev);
  return nodes;
}

// steps from a space to the crown, going forward (used by the bots to pick a way)
function dist(nodes, from, to) {
  const seen = new Map([[from, 0]]), q = [from];
  while (q.length) { const c = q.shift(), d = seen.get(c); if (c === to) return d; for (const n of nodes[c].next) if (!seen.has(n)) { seen.set(n, d + 1); q.push(n); } }
  return 99;
}

// ---------------------------------------------------------------- pictures
const texCache = {};
function iconTex(type, lab) {
  const key = type + (lab || ''); if (texCache[key]) return texCache[key];
  const S = 128, cv = document.createElement('canvas'); cv.width = cv.height = S; const x = cv.getContext('2d');
  x.clearRect(0, 0, S, S); x.textAlign = 'center'; x.textBaseline = 'middle';
  const ink = '#ffffff';
  x.fillStyle = ink; x.strokeStyle = 'rgba(33,18,74,.55)'; x.lineWidth = 7;
  const txt = (s, size) => { x.font = `900 ${size}px "Lilita One", sans-serif`; x.strokeText(s, S / 2, S / 2 + 4); x.fillText(s, S / 2, S / 2 + 4); };
  if (type === 'blue') txt(lab || '+3', 64);
  else if (type === 'red') txt(lab || '−3', 64);
  else if (type === 'warp') { x.lineWidth = 9; x.strokeStyle = '#ffffff'; x.beginPath(); for (let a = 0; a < 15; a += 0.12) { const r = 4 + a * 2.6; x.lineTo(64 + Math.cos(a) * r, 64 + Math.sin(a) * r); } x.stroke(); }
  else if (type === 'lucky') txt('?', 86);
  else if (type === 'trick') txt('!', 86);
  else if (type === 'shop') { // a little shopping bag
    x.fillStyle = '#21124a'; x.beginPath(); x.roundRect(34, 50, 60, 52, 10); x.fill(); x.lineWidth = 8; x.strokeStyle = '#21124a'; x.beginPath(); x.arc(64, 50, 16, PI, 0); x.stroke();
    x.fillStyle = '#ffc22e'; x.font = '900 34px "Lilita One", sans-serif'; x.fillText('$', 64, 78);
  } else if (type === 'start') { // a checkered flag square
    for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) { x.fillStyle = (i + j) % 2 ? '#21124a' : '#ffffff'; x.fillRect(32 + i * 16, 32 + j * 16, 16, 16); }
  }
  const tx = new THREE.CanvasTexture(cv); tx.colorSpace = THREE.SRGBColorSpace; texCache[key] = tx; return tx;
}
function pipTex(n) {
  const key = 'die' + n; if (texCache[key]) return texCache[key];
  const S = 128, cv = document.createElement('canvas'); cv.width = cv.height = S; const x = cv.getContext('2d');
  x.fillStyle = '#ffffff'; x.beginPath(); x.roundRect(4, 4, S - 8, S - 8, 22); x.fill(); x.strokeStyle = '#ffd23f'; x.lineWidth = 6; x.stroke();
  const P = { 1: [[2, 2]], 2: [[1, 1], [3, 3]], 3: [[1, 1], [2, 2], [3, 3]], 4: [[1, 1], [3, 1], [1, 3], [3, 3]], 5: [[1, 1], [3, 1], [2, 2], [1, 3], [3, 3]], 6: [[1, 1], [3, 1], [1, 2], [3, 2], [1, 3], [3, 3]] }[n];
  if (P) { x.fillStyle = n === 1 ? '#ff4f9a' : '#21124a'; for (const [i, j] of P) { x.beginPath(); x.arc(i * 32, j * 32, 12, 0, PI * 2); x.fill(); } }
  else { x.fillStyle = '#21124a'; x.font = '900 70px "Lilita One", sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(String(n), 64, 68); }
  const tx = new THREE.CanvasTexture(cv); tx.colorSpace = THREE.SRGBColorSpace; texCache[key] = tx; return tx;
}
function makeDie() {
  const mats = [1, 6, 2, 5, 3, 4].map((n) => new THREE.MeshStandardMaterial({ map: pipTex(n), roughness: 0.35 }));
  const m = new THREE.Mesh(new THREE.BoxGeometry(1.1, 1.1, 1.1), mats); m.castShadow = true; m.userData.mats = mats; return m;
}
function crownModel() {
  if (M['acc/Crown']) { const o = place('acc/Crown', 0, 0, 0, 1, 0); const bb = new THREE.Box3().setFromObject(o), w = Math.max(0.01, bb.max.x - bb.min.x); o.scale.multiplyScalar(1.5 / w); o.traverse((m) => { if (m.isMesh) { m.material = m.material.clone(); m.material.emissive?.set(0x8a5a00); m.material.emissiveIntensity = 0.7; } }); return o; }
  const c = new THREE.Group(), gold = new THREE.MeshStandardMaterial({ color: 0xffc83d, metalness: 0.6, roughness: 0.3, emissive: 0x6a4500 });
  c.add(new THREE.Mesh(new THREE.CylinderGeometry(0.7, 0.64, 0.5, 20, 1, true), gold));
  for (let k = 0; k < 5; k++) { const sp = new THREE.Mesh(new THREE.ConeGeometry(0.16, 0.45, 8), gold), a = (k / 5) * PI * 2; sp.position.set(Math.cos(a) * 0.66, 0.45, Math.sin(a) * 0.66); c.add(sp); }
  return c;
}

// the island the board sits on (also used for the picture in the mode list)
export function buildBoardLevel(nodes, bd = BOARDS[0]) {
  const L = new Level({ killY: -30 }); G.level = L;
  if (bd.builtin) L.floor(-26, 26, 21, -21, 0); else ground(L, bd.ground);
  // spaces: a round coloured stone with a white rim and its picture on top
  const disc = new THREE.CylinderGeometry(1.15, 1.28, 0.36, 28), rimG = new THREE.TorusGeometry(1.16, 0.08, 8, 32), topG = new THREE.CircleGeometry(0.82, 24);
  const rimM = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.4 });
  const stoneM = new THREE.MeshStandardMaterial({ color: 0xf2eadc, roughness: 0.8 }), stoneG = new THREE.CylinderGeometry(0.32, 0.36, 0.14, 12);
  for (const n of nodes) {
    const col = n.lava ? LAVA : TYPE_COL[n.type], m = new THREE.Mesh(disc, new THREE.MeshStandardMaterial({ color: col, roughness: 0.45, emissive: col, emissiveIntensity: n.lava ? 0.45 : n.type === 'warp' ? 0.35 : 0.12 }));
    m.position.set(n.x, 0.18, n.z); m.castShadow = true; m.receiveShadow = true; L.root.add(m);
    const r = new THREE.Mesh(rimG, rimM); r.rotation.x = PI / 2; r.position.set(n.x, 0.36, n.z); L.root.add(r);
    const ic = new THREE.Mesh(topG, new THREE.MeshBasicMaterial({ map: iconTex(n.type, label(n, bd)), transparent: true, depthWrite: false })); ic.rotation.x = -PI / 2; ic.position.set(n.x, 0.375, n.z); L.root.add(ic);
    n.mesh = m; n.ic = ic;
    // little stepping stones to the next space
    for (const nx of n.next) { const o = nodes[nx]; for (const f of [0.36, 0.64]) { const s = new THREE.Mesh(stoneG, stoneM); s.position.set(n.x + (o.x - n.x) * f, 0.07, n.z + (o.z - n.z) * f); s.receiveShadow = true; L.root.add(s); } }
  }
  // the bridge across the middle: wooden planks under its spaces
  const plank = new THREE.MeshStandardMaterial({ color: bd.deck ?? 0xb9814f, roughness: 0.85 });
  const br = nodes.filter((n) => n.bridge), x0 = nodes[N / 4].x, x1 = nodes[(3 * N) / 4].x;
  const deck = new THREE.Mesh(new THREE.BoxGeometry(Math.abs(x1 - x0) - 2.6, 0.12, 1.6), plank); deck.position.set((x0 + x1) / 2, 0.03, br[0].z); deck.receiveShadow = true; L.root.add(deck);
  if (!bd.builtin) { bd.decor(L, nodes, bd); L.scenery(40, -40, 34, { towers: [[-45, -10, 3], [45, 15, 3]] }); return L; }
  // things on the island: a castle behind the bridge, a windmill, trees, candy canes, parasols, presents and balloons
  L.model('k/castle', 0, 0, -8.4, 9, 0);
  L.model('k/windmill', -11, 0, -6.5, 2.6, 0.5); L.model('k/windmill', 11.5, 0, 6.5, 2.4, -2.4);
  // trees only round the edge, small enough not to hide the board
  for (const [x, z] of [[-24, -18], [24, 18], [-24, 18], [24, -18], [-12, -19.5], [12, -19.5], [-24.5, 0], [24.5, -3]]) L.model(Math.random() < 0.4 ? 'Tree_Fruit' : 'Tree', x, 0, z, rand(0.9, 1.1), rand(0, 6));
  for (const [x, z] of [[-8, 6.2], [8.5, -5], [-13, 4], [13, -3.5], [-5, -3.6], [5.5, 3.8]]) place('Bush', x, 0, z, rand(1.1, 1.4), rand(0, 6), L.root);
  for (const [x, z, n] of [[-3.5, 7.5, 'k/candy-cane-red'], [3.5, 7.5, 'k/candy-cane-green'], [-16, -1, 'k/candy-cane-green'], [16, 1, 'k/candy-cane-red']]) L.model(n, x, 0, z, 4, rand(0, 6));
  for (const id of [6, 22]) { const n = nodes[id], o = Math.sign(n.x || 1); L.model('k/detail-parasol-a', n.x + o * 2.2, 0, n.z + Math.sign(n.z || 1) * 1.6, 2.6, rand(0, 6)); }
  for (const [x, z] of [[2.5, 6], [-2, 5.4], [6, 7.5]]) place(Math.random() < 0.5 ? 'k/present-b-round' : 'acc/present-a-cube', x, 0, z, 2, rand(0, 6), L.root);
  for (let i = 0; i < 8; i++) { const b = place('z/Balloon', rand(-22, 22), rand(5, 10), rand(-18, 4), rand(2, 3), rand(0, 6), L.root); const y0 = b.position.y, ph = rand(0, 6); L.updaters.push((dt, tt) => { b.position.y = y0 + Math.sin(tt * 0.8 + ph) * 0.6; }); }
  L.scenery(40, -40, 34, { towers: [[-45, -10, 3], [45, 15, 3]] });
  return L;
}
export const boardThumb = { build() { buildBoardLevel(buildGraph()); }, fly: [[0, 30, 34, 0, 0, 2]] };

// ---------------------------------------------------------------- the game
export const board = { on: false };
let S = null; // the game state while a board game is going on

let lastBd = 0; // the board picked last time (Play again starts on it)
export function startBoard(parts, turns = 6, bi) {
  const pickNow = bi == null && parts.some((p) => p.isPlayer);
  init(parts, turns, bi ?? lastBd); board.on = true; enter();
  if (pickNow) { S.phase = 'pick'; ui(); return; }
  intro();
}
function intro() {
  const bd = S.bd;
  if (bd.builtin) say(t('Welcome to Dice Island!'), t('Roll the dice, collect coins and buy crowns. Pick up 2 keys to open the treasure chest on the bridge. Most crowns wins!'), 3.6);
  else say(t('Welcome to {x}!', { x: t(bd.name) }), t(bd.rule) + ' ' + t('Roll the dice, collect coins and buy crowns. Most crowns wins!'), 4.2);
  S.phase = 'intro'; S.pt = bd.builtin ? 3.4 : 4; ui();
}
function init(parts, turns, bi) {
  const bd = BOARDS[bi] || BOARDS[0]; lastBd = BOARDS.indexOf(bd);
  const nodes = buildGraph(bd);
  S = { bd, bi: lastBd, crownCost: bd.crownSale ? salePrice() : CROWN_COST, lavaN: [], nodes, parts, turns, turn: 1, cur: 0, phase: 'intro', pt: 0, t: 0, msg: null, die: null, dice: [], crown: null,
    pl: parts.map((p, i) => ({ part: p, node: 0, coins: START_COINS, crowns: 0, items: [], wins: 0, earned: 0, lucky: 0, keys: 0, die: dieOf(p), human: !!(p.isPlayer || p.isPlayer2), idx: i })), traps: [],
    camP: V(0, 26, 30), camL: V(0, 0, 0), roll: 0, steps: 0, hop: null, miniList: [...MINIS].sort(() => Math.random() - 0.5) };
  S.chestNode = nodes.filter((n) => n.bridge)[2].id; S.keys = [];
  S.crownNode = pickCrownSpot(); for (let k = 0; k < 3; k++) S.keys.push(pickKeySpot());
  if (bd.lava) erupt(true);
}
const salePrice = () => pick([10, 15, 20, 25, 30]);
// Volcano Isle: last round's lava cools down and 3 new spaces turn to lava
function erupt(quiet) {
  for (const id of S.lavaN) { const n = S.nodes[id]; n.type = 'blue'; n.lava = false; restyle(n); }
  const ok = S.nodes.filter((n) => n.type === 'blue' && !n.bridge && n.id !== S.crownNode && !S.keys.includes(n.id) && !S.pl.some((p) => p.node === n.id));
  S.lavaN = ok.sort(() => Math.random() - 0.5).slice(0, 3).map((n) => n.id);
  for (const id of S.lavaN) { const n = S.nodes[id]; n.type = 'red'; n.lava = true; restyle(n); if (!quiet) fx.burst(V(n.x, 1, n.z), 0xff7a1a, 22, 6); }
  if (!quiet && S.bd.top) { fx.boom(S.bd.top.clone(), 4); sfx.boom(); for (let k = 0; k < 4; k++) fx.burst(S.bd.top.clone().add(V(0, 1, 0)), 0xff7a1a, 26, 9, 1.4); }
}
function restyle(n) {
  if (!n.mesh) return; const c = n.lava ? LAVA : TYPE_COL[n.type], m = n.mesh.material;
  m.color.setHex(c); m.emissive.setHex(c); m.emissiveIntensity = n.lava ? 0.45 : 0.12; n.ic.material.map = iconTex(n.type, label(n, S.bd)); n.ic.material.needsUpdate = true;
}
function pickCrownSpot(not) {
  const ok = S.nodes.filter((n) => n.type === 'blue' && !n.bridge && n.id !== not && !S.keys?.includes(n.id) && !S.pl.some((p) => p.node === n.id) && Math.abs(n.id - (not ?? -99)) > 6);
  return pick(ok.length ? ok : S.nodes.filter((n) => n.type === 'blue')).id;
}
function pickKeySpot() {
  const ok = S.nodes.filter((n) => ['blue', 'red', 'lucky'].includes(n.type) && n.id !== S.crownNode && n.id !== S.chestNode && !S.keys.includes(n.id) && !S.pl.some((p) => p.node === n.id));
  return pick(ok).id;
}
// (re)build the island and the pieces, at the start and after every mini game
function enter() {
  applyTime(S.bd.time || 'fantasy');
  G.level = buildBoardLevel(S.nodes, S.bd); finishLevel(G.level);
  for (const p of S.pl) {
    const e = p.part.equip || {}, bd = makeBody(e), o = bd.model; dress(o, e, { bat: false }); o.scale.multiplyScalar(1.25); G.level.root.add(o);
    p.obj = o; p.rig = API.rig(o, bd.clips); API.playOn(p.rig, 'Idle', 0); p.hopT = 0;
    const s = spotOf(p); o.position.copy(s); o.rotation.y = faceAt(p.node);
  }
  S.crownObj = crownModel(); G.level.root.add(S.crownObj); S.crownBase = 0;
  S.keyObj = S.keys.map(() => { const k = keyModel(); G.level.root.add(k); return k; });
  { const cn = S.nodes[S.chestNode]; S.chestObj = chestModel(); S.chestObj.position.set(cn.x, 0.36, cn.z - 1.7); S.chestObj.rotation.y = 0; G.level.root.add(S.chestObj); }
  for (const tr of S.traps) { tr.obj = trapModel(); const n = S.nodes[tr.node]; tr.obj.position.set(n.x, 0.42, n.z); G.level.root.add(tr.obj); }
  S.dieObj = [makeDie(), makeDie()]; for (const d of S.dieObj) { d.visible = false; G.level.root.add(d); }
  flowState('board'); ui();
}
const flowState = (s) => API.setState(s);
function spotOf(p) {
  const n = S.nodes[p.node], here = S.pl.filter((o) => o.node === p.node), k = here.indexOf(p), c = here.length;
  if (c <= 1) return V(n.x, 0.36, n.z);
  const a = (k / c) * PI * 2 + 0.6; return V(n.x + Math.cos(a) * 0.62, 0.36, n.z + Math.sin(a) * 0.62);
}
function faceAt(id) { const n = S.nodes[id], o = S.nodes[n.next[0]]; return Math.atan2(o.x - n.x, o.z - n.z); }
const cur = () => S.pl[S.cur];
const nm = (p) => (p.part.isPlayer ? t('You') : p.part.name);

// ---------------------------------------------------------------- what happens every frame
board.update = (dt) => {
  if (!S || !G.level) return;
  S.t += dt; S.pt -= dt;
  G.level.update(dt, S.t, false);
  for (const p of S.pl) { p.rig.mixer.update(dt); if (!S.hop || S.hop.p !== p) { const s = spotOf(p); p.obj.position.x = damp(p.obj.position.x, s.x, 10, dt); p.obj.position.z = damp(p.obj.position.z, s.z, 10, dt); p.obj.position.y = damp(p.obj.position.y, s.y, 12, dt); } }
  // the crown floats and spins over its space
  const cn = S.nodes[S.crownNode]; S.crownObj.position.set(cn.x, 2.6 + Math.sin(S.t * 2) * 0.25, cn.z); S.crownObj.rotation.y += dt * 1.4;
  if (Math.random() < dt * 6) fx.burst(V(cn.x + rand(-0.6, 0.6), 2.4, cn.z + rand(-0.6, 0.6)), 0xffd23f, 1, 1.2);
  S.keys.forEach((id, k) => { const n = S.nodes[id], o = S.keyObj[k]; if (o) { o.position.set(n.x, 1.7 + Math.sin(S.t * 2.5 + k) * 0.18, n.z); o.rotation.y += dt * 2; } });
  if (S.chestObj) { const l = S.chestObj.userData.lid; l.rotation.x = damp(l.rotation.x, S.chestOpenT > 0 ? -1.9 : 0, 6, dt); S.chestOpenT = Math.max(0, (S.chestOpenT || 0) - dt); }
  step(dt);
  // the camera: behind and above whoever is moving, a little ahead of them
  const p = cur(), o = p.obj.position, f = p.obj.rotation.y, wide = S.phase === 'pick' || S.phase === 'intro' || S.phase === 'end' || S.phase === 'mini' || S.phase === 'bonus';
  const wantL = wide ? V(0, 0, 0) : V(o.x + Math.sin(f) * 2, 0.8, o.z + Math.cos(f) * 2);
  const wantP = wide ? V(0, 30, 31) : V(o.x - Math.sin(f) * 7.5 + 2, 8.5, o.z - Math.cos(f) * 7.5 + 4);
  if (S.phase === 'pick') { wantP.set(0, 36, 47); wantL.set(0, 0, 17); } // the board and the players up top, clear of the board buttons below
  if (S.camFix) { wantP.copy(S.camFix.p); wantL.copy(S.camFix.l); }
  S.camP.lerp(wantP, 1 - Math.exp(-2.6 * dt)); S.camL.lerp(wantL, 1 - Math.exp(-3.4 * dt));
  camera.position.copy(S.camP); camera.lookAt(S.camL);
  sun.position.set(S.camL.x + 12, 34, S.camL.z + 14); sun.target.position.set(S.camL.x, 0, S.camL.z - 4); sun.target.updateMatrixWorld();
  hudTick();
};

// the turn, one step at a time
function step(dt) {
  const p = cur();
  switch (S.phase) {
    case 'intro': if (S.pt <= 0) beginTurn(); break;
    case 'wait': if (!p.human && S.pt <= 0) botStart(p); break;
    case 'roll': {
      S.rollT += dt; for (const d of S.dice) { d.obj.rotation.x += dt * 11; d.obj.rotation.y += dt * 13; d.obj.position.set(p.obj.position.x + d.ox, 3.9 + Math.sin(S.t * 9) * 0.15, p.obj.position.z + d.oz); }
      if (!p.human && S.rollT > 0.9) stopRoll();
      if (p.human && S.rollT > 4) stopRoll();
      break;
    }
    case 'show': for (const d of S.dice) d.obj.position.y = damp(d.obj.position.y, 3.6, 8, dt); if (S.pt <= 0) { for (const d of S.dice) d.obj.visible = false; S.phase = 'move'; S.pt = 0; } break;
    case 'move': if (S.pt <= 0) nextHop(p); break;
    case 'hop': {
      const h = S.hop; h.k += dt / h.dur; const k = Math.min(1, h.k);
      p.obj.position.set(h.a.x + (h.b.x - h.a.x) * k, 0.36 + Math.sin(k * PI) * 1.1, h.a.z + (h.b.z - h.a.z) * k);
      p.obj.rotation.y = Math.atan2(h.b.x - h.a.x, h.b.z - h.a.z);
      if (k >= 1) { S.hop = null; arrive(p, h.to); }
      break;
    }
    case 'ask': if (!p.human && S.pt <= 0) S.botAnswer(); break;
    case 'msg': if (S.pt <= 0) { const f = S.after; S.after = null; f ? f() : endTurn(); } break;
    case 'mini': if (S.pt <= 0) goMini(); break;
    case 'results': if (S.pt <= 0) afterResults(); break;
    case 'bonus': if (S.pt <= 0) nextBonus(); break;
    default: break;
  }
}

function beginTurn() {
  const p = cur(); S.camFix = null; S.counter = null; S.slid = false;
  S.phase = 'wait'; S.pt = rand(0.9, 1.3);
  if (p.human) { API.playOn(p.rig, 'Wave'); say(p.part.isPlayer ? t('Your turn!') : t('{x}\'s turn!', { x: nm(p) }), null, 1.2); sfx.join(); }
  ui();
}
// a bot's turn: maybe use an item, then roll
function botStart(p) {
  const d = dist(S.nodes, p.node, S.crownNode);
  const has = (id) => p.items.includes(id);
  if (has('warp') && p.coins >= S.crownCost && d > 6) return useItem(p, 'warp');
  if (has('swap')) { const o = closest(p); if (o && d > 8 && dist(S.nodes, o.node, S.crownNode) < 4) return useItem(p, 'swap'); }
  if (has('trap') && !S.traps.some((x) => x.node === p.node) && S.nodes[p.node].type !== 'start') return useItem(p, 'trap');
  if (has('small') && d <= 3) { useItem(p, 'small'); return roll(); }
  if (has('double') && d > 6) { useItem(p, 'double'); return roll(); }
  if (Math.random() < 0.35) p.useDie = 'char';
  roll();
}
// whoever (not you) is closest to the crown
const closest = (p) => S.pl.filter((o) => o !== p).sort((a, b) => dist(S.nodes, a.node, S.crownNode) - dist(S.nodes, b.node, S.crownNode))[0];
function useItem(p, id) {
  const i = p.items.indexOf(id); if (i < 0) return; p.items.splice(i, 1); if (id !== 'trap' && id !== 'swap') p.useDie = id; sfx.pickup();
  if (id === 'warp') { // fly next to the crown
    const before = S.nodes[S.crownNode].prev[0];
    say(t('Crown Warp!'), t('{x} flies next to the crown', { x: nm(p) }), 1.4);
    fx.burst(V(p.obj.position.x, 1.5, p.obj.position.z), 0x9b5cff, 26, 7); p.node = before; p.useDie = null; p.obj.position.copy(spotOf(p)); p.obj.rotation.y = faceAt(p.node);
    fx.burst(V(p.obj.position.x, 1.5, p.obj.position.z), 0x9b5cff, 26, 7);
    S.phase = 'wait'; S.pt = 1.3; if (p.human) ui(); return;
  }
  if (id === 'trap') { // a coin trap on this space
    const tr = { node: p.node, owner: p, obj: trapModel() }; const n = S.nodes[p.node]; tr.obj.position.set(n.x, 0.42, n.z); G.level.root.add(tr.obj); S.traps.push(tr);
    say(t('Coin Trap set!'), p.part.isPlayer ? t('Whoever stops here gives you 5 coins') : t('Whoever stops here gives {x} 5 coins', { x: nm(p) }), 1.4); fx.burst(V(n.x, 1, n.z), 0xff4a5e, 16, 4);
    S.phase = 'wait'; S.pt = 1.3; ui(); return;
  }
  if (id === 'swap') { // change places with whoever is closest to the crown
    const o = closest(p), a = p.node; p.node = o.node; o.node = a;
    for (const q of [p, o]) { fx.burst(V(q.obj.position.x, 1.5, q.obj.position.z), 0x3d8bff, 22, 6); q.obj.position.copy(spotOf(q)); q.obj.rotation.y = faceAt(q.node); }
    sfx.boing(); say(t('Swap Ticket!'), t('{x} and {y} swap places!', { x: nm(p), y: nm(o) }), 1.6);
    S.phase = 'wait'; S.pt = 1.5; ui(); return;
  }
  if (p.human) ui();
}
function roll() {
  const p = cur(), two = p.useDie === 'double', mine = p.useDie === 'char';
  S.dice = (two ? [-0.75, 0.75] : [0]).map((ox, i) => ({ obj: S.dieObj[i], ox, oz: 0 }));
  for (const d of S.dice) { d.obj.visible = true; d.obj.userData.mats.forEach((m, k) => { m.map = pipTex(mine ? p.die.faces[[0, 5, 1, 4, 2, 3][k]] : [1, 6, 2, 5, 3, 4][k]); }); }
  if (mine) say(p.die.name(), dieDesc(p.die), 1.1);
  S.phase = 'roll'; S.rollT = 0; API.playOn(p.rig, 'Jump_Idle'); sfx.click(); ui();
}
function stopRoll() {
  const p = cur(), small = p.useDie === 'small', mine = p.useDie === 'char';
  let total = 0;
  for (const d of S.dice) { const v = mine ? pick(p.die.faces) : small ? 1 + Math.floor(Math.random() * 3) : 1 + Math.floor(Math.random() * 6); total += v; d.obj.userData.mats.forEach((m) => { m.map = pipTex(v); }); d.obj.rotation.set(0.3, 0.6, 0); fx.burst(d.obj.position.clone(), 0xffd23f, 14, 5); }
  p.useDie = null; S.steps = total; S.counter = total; sfx.star(); API.playOn(p.rig, 'Yes');
  let extra = 0; if (mine && p.die.coins) extra = p.die.coins; if (mine && p.die.lucky && total === 6) extra = 5; if (extra) addCoins(p, extra);
  say(String(total), extra ? '+' + extra + ' 🪙' : null, 0.9, true);
  S.phase = 'show'; S.pt = 0.9; ui();
}
// one hop to the next space (asking at a fork)
function nextHop(p) {
  if (S.steps <= 0) return land(p);
  const n = S.nodes[p.node];
  if (n.next.length > 1 && S.fork == null) return askFork(p);
  const to = S.fork ?? n.next[0]; S.fork = null;
  const a = p.obj.position.clone();
  p.node = to; const b = spotOf(p); p.node = n.id; // where it will stand
  S.hop = { p, a, b, to, k: 0, dur: 0.3 }; S.phase = 'hop'; API.playOn(p.rig, 'Jump', 0.05, 1.6); sfx.tick?.();
}
function arrive(p, to) {
  p.node = to;
  S.steps--; S.counter = S.steps;
  API.playOn(p.rig, 'Idle', 0.1);
  fx.dust?.(V(p.obj.position.x, 0.4, p.obj.position.z), 4, 0xffffff, 2);
  const n = S.nodes[p.node];
  const go = () => { S.phase = 'move'; S.pt = 0.1; };
  // a key: take it (another one appears somewhere else)
  { const k = S.keys.indexOf(p.node); if (k >= 0) { p.keys++; S.keys[k] = pickKeySpot(); sfx.pickup(); fx.burst(V(n.x, 1.7, n.z), 0xffd23f, 18, 5); return msg(t('A key!'), p.part.isPlayer ? t('You have {n} keys', { n: p.keys }) : t('{x} has {n} keys', { x: nm(p), n: p.keys }), () => (p.node === S.crownNode ? askCrown(p, go) : go()), 1); } }
  // the treasure chest: 2 keys open it for a crown
  if (p.node === S.chestNode && p.keys >= 2) { p.keys -= 2; p.crowns++; addCoins(p, 5); S.chestOpenT = 2.5; API.playOn(p.rig, 'Cheer'); sfx.win(); fx.confetti(V(n.x, 2.5, n.z - 1.7), 140); return msg(t('Treasure chest!'), p.part.isPlayer ? t('You open it with 2 keys: a crown and 5 coins!') : t('{x} opens it with 2 keys: a crown and 5 coins!', { x: nm(p) }), go, 2); }
  // passing (or landing on) the crown: buy it?
  if (p.node === S.crownNode) return askCrown(p, go);
  // passing a shop
  if (n.type === 'shop' && S.steps > 0) return askShop(p, () => { S.phase = 'move'; S.pt = 0.1; });
  S.phase = 'move'; S.pt = 0.06;
}

function land(p) {
  S.counter = null;
  // somebody's coin trap
  const ti = S.traps.findIndex((x) => x.node === p.node && x.owner !== p);
  if (ti >= 0) { const tr = S.traps[ti]; S.traps.splice(ti, 1); tr.obj?.removeFromParent(); const g = Math.min(5, p.coins); p.coins -= g; tr.owner.coins += g; API.playOn(p.rig, 'HitReact'); sfx.hit(); fx.burst(V(p.obj.position.x, 1.2, p.obj.position.z), 0xff4a5e, 18, 5);
    return msg(t('Coin Trap!'), p.part.isPlayer ? t('You give {n} coins to {y}', { n: g, y: nm(tr.owner) }) : tr.owner.part.isPlayer ? t('{x} gives you {n} coins', { x: nm(p), n: g }) : t('{x} gives {n} coins to {y}', { x: nm(p), n: g, y: nm(tr.owner) }), () => landSpace(p), 1.7); }
  // Snowy Peak: slippery! Half the time you slide one more space
  if (S.bd.slide && !S.slid && Math.random() < 0.5) {
    S.slid = true; const a = p.node; p.node = S.nodes[a].next[0]; API.playOn(p.rig, 'Jump_Idle'); sfx.boing(); fx.dust?.(V(p.obj.position.x, 0.4, p.obj.position.z), 8, 0xffffff, 2);
    return msg(t('Slippery!'), p.part.isPlayer ? t('You slide one more space') : t('{x} slides one more space', { x: nm(p) }), () => land(p), 1.3);
  }
  landSpace(p);
}
function landSpace(p) {
  const n = S.nodes[p.node];
  const done = () => endTurn();
  if (n.type === 'blue' || n.type === 'start') return msg(t('+{n} coins', { n: addCoins(p, S.bd.blue ?? 3) }), null, done, 1.1);
  if (n.type === 'red' && n.lava) { addCoins(p, -5); API.playOn(p.rig, 'HitReact'); fx.burst(V(n.x, 1, n.z), 0xff7a1a, 22, 6); return msg(t('Lava!'), t('-{n} coins', { n: 5 }), done, 1.3); }
  if (n.type === 'red') { addCoins(p, -(S.bd.red ?? 3)); API.playOn(p.rig, 'No'); return msg(t('-{n} coins', { n: S.bd.red ?? 3 }), null, done, 1.1); }
  if (n.type === 'warp') { // Star Station: zap to the twin pad across the board
    fx.burst(V(n.x, 1.5, n.z), 0x22d3ee, 26, 7); p.node = n.twin; p.obj.position.copy(spotOf(p)); p.obj.rotation.y = faceAt(p.node); const o = S.nodes[p.node]; fx.burst(V(o.x, 1.5, o.z), 0x22d3ee, 26, 7); sfx.rocket?.();
    return msg(t('Warp pad!'), p.part.isPlayer ? t('Zap! You warp across the board') : t('Zap! {x} warps across the board', { x: nm(p) }), done, 1.6);
  }
  if (n.type === 'shop') return askShop(p, done);
  if (n.type === 'lucky') { p.lucky++; return lucky(p, done); }
  if (n.type === 'trick') return trick(p, done);
  done();
}
function addCoins(p, n) {
  if (n > 0 && doubleNow()) n *= 2; // Night Carnival: the last two turns
  p.coins = Math.max(0, p.coins + n); if (n > 0) p.earned += n;
  const c = p.obj.position; fx.burst(V(c.x, 2, c.z), n > 0 ? 0xffd23f : 0xff4a5e, 12, 4);
  if (n > 0) sfx.star(); else sfx.hit();
  return n;
}
const doubleNow = () => !!S.bd.lastDouble && S.turn > S.turns - 2;
function lucky(p, done) {
  API.playOn(p.rig, 'Cheer');
  const r = Math.random();
  if (r < 0.3) return msg(t('Lucky space!'), t('+{n} coins', { n: addCoins(p, 8) }), done);
  if (r < 0.55) { if (p.items.length < BAG) { const it = pick(SHOP); p.items.push(it.id); return msg(t('Lucky space!'), t('A free {x}!', { x: it.name() }), done); } return msg(t('Lucky space!'), t('+{n} coins', { n: addCoins(p, 6) }), done); }
  if (r < 0.8) { let g = 3; for (const o of S.pl) g = addCoins(o, 3); return msg(t('Lucky space!'), t('Coin rain! Everyone gets {n} coins', { n: g }), done); }
  S.steps = 3; S.counter = 3; return msg(t('Lucky space!'), t('A rainbow! Hop 3 more spaces'), () => { S.phase = 'move'; S.pt = 0.2; }, 1.5);
}
function trick(p, done) {
  const r = Math.random(), others = S.pl.filter((o) => o !== p);
  if (r < 0.3) { // swap places with someone
    const o = pick(others), a = p.node; p.node = o.node; o.node = a;
    fx.burst(V(p.obj.position.x, 1.5, p.obj.position.z), 0x9b5cff, 22, 6); fx.burst(V(o.obj.position.x, 1.5, o.obj.position.z), 0x9b5cff, 22, 6);
    p.obj.position.copy(spotOf(p)); o.obj.position.copy(spotOf(o)); sfx.boing();
    return msg(t('Trick space!'), t('{x} and {y} swap places!', { x: nm(p), y: nm(o) }), done, 1.8);
  }
  if (r < 0.55) { // the wind blows you back
    let k = 3; while (k-- > 0) p.node = S.nodes[p.node].prev[0];
    sfx.boing(); API.playOn(p.rig, 'HitReact');
    return msg(t('Trick space!'), t('A big wind blows {x} back 3 spaces', { x: nm(p) }), done, 1.8);
  }
  if (r < 0.8) { // share with everyone
    for (const o of others) { const g = Math.min(2, p.coins); p.coins -= g; o.coins += g; }
    sfx.hit(); return msg(t('Trick space!'), t('{x} gives 2 coins to everyone', { x: nm(p) }), done, 1.8);
  }
  // a little teleport somewhere on the island
  p.node = pick(S.nodes.filter((n) => !n.bridge)).id; p.obj.position.copy(spotOf(p)); fx.burst(V(p.obj.position.x, 1.5, p.obj.position.z), 0x9b5cff, 26, 7); sfx.boing();
  return msg(t('Trick space!'), t('Whoosh! {x} is teleported', { x: nm(p) }), done, 1.6);
}
function endTurn() {
  S.camFix = null; S.counter = null; S.cur++;
  if (S.cur >= S.pl.length) { S.cur = 0; S.phase = 'mini'; S.pt = 2; say(t('Mini game time!'), null, 1.9); sfx.win(); ui(); return; }
  beginTurn();
}

// ---------------------------------------------------------------- questions: the fork, the crown, the shop
function askFork(p) {
  const n = S.nodes[p.node], [a, b] = n.next, dA = dist(S.nodes, a, S.crownNode), dB = dist(S.nodes, b, S.crownNode);
  const bridge = S.nodes[b].bridge ? b : a, round = bridge === b ? a : b;
  S.phase = 'ask';
  S.ask = { kind: 'fork', opts: [[round, t('Around the island')], [bridge, t('Over the bridge')]] };
  S.botAnswer = () => { const best = Math.random() < 0.8 ? (dA <= dB ? a : b) : pick([a, b]); answerFork(best); };
  S.pt = 0.8; ui();
}
function answerFork(to) { S.fork = to; S.ask = null; S.phase = 'move'; S.pt = 0.05; sfx.click(); ui(); }
function askCrown(p, then) {
  if (p.coins < S.crownCost) { return msg(t('The crown!'), t('A crown costs {n} coins. Not enough yet!', { n: S.crownCost }), then, 1.5); }
  S.phase = 'ask';
  S.ask = { kind: 'crown', then };
  S.botAnswer = () => answerCrown(true);
  S.pt = 1; ui();
}
function answerCrown(yes) {
  const p = cur(), then = S.ask.then; S.ask = null;
  if (!yes) { S.phase = 'move'; S.pt = 0.1; ui(); return then(); }
  p.coins -= S.crownCost; p.crowns++;
  API.playOn(p.rig, 'Cheer'); sfx.win(); fx.confetti(V(p.obj.position.x, 3, p.obj.position.z), 120);
  const old = S.crownNode; S.crownNode = pickCrownSpot(old);
  msg(t('{x} got a crown!', { x: nm(p) }), t('The crown flies to a new space'), then, 2);
}
function askShop(p, then) {
  const cheap = Math.min(...SHOP.map((s) => s.price));
  if (p.coins < cheap || p.items.length >= BAG) { if (S.nodes[p.node].type === 'shop' && S.steps <= 0) return msg(t('The shop'), p.items.length >= BAG ? t('Your bag is full') : t('Not enough coins'), then, 1.1); return then(); }
  S.phase = 'ask'; S.ask = { kind: 'shop', then };
  S.botAnswer = () => {
    const d = dist(S.nodes, p.node, S.crownNode);
    let buy = null;
    if (p.coins >= 15 + S.crownCost && d > 10 && !p.items.includes('warp')) buy = 'warp';
    else if (p.coins >= 8 + 6 && !p.items.includes('double')) buy = 'double';
    else if (p.coins >= 10 && !p.items.includes('trap') && Math.random() < 0.4) buy = 'trap';
    else if (p.coins >= 16 && !p.items.includes('swap') && Math.random() < 0.3) buy = 'swap';
    else if (p.coins >= 6 && Math.random() < 0.3) buy = 'small';
    answerShop(buy);
  };
  S.pt = 1.1; ui();
}
function answerShop(id) {
  const p = cur(), then = S.ask.then, it = SHOP.find((s) => s.id === id); S.ask = null;
  if (it && p.coins >= it.price && p.items.length < BAG) { p.coins -= it.price; p.items.push(it.id); sfx.pickup(); return msg(t('Bought: {x}', { x: it.name() }), it.desc(), then, 1.3); }
  ui(); then();
}
function msg(a, b, after, sec = 1.6) { say(a, b, sec); S.phase = 'msg'; S.pt = sec; S.after = after; ui(); }

// ---------------------------------------------------------------- mini games
function goMini() {
  let id = null;
  for (let k = 0; k < S.miniList.length; k++) { const c = S.miniList[(S.miniIdx = ((S.miniIdx ?? -1) + 1) % S.miniList.length)]; const md = MODES[c]; if (md && !(md.ready && !md.ready())) { id = c; break; } }
  S.phase = 'playing'; hideUi();
  API.startMini(id || 'sumo');
}
// back from a mini game: ranked list of parts (ties share a place)
board.back = (ranked) => {
  if (!S) return;
  S.results = ranked.map((r) => ({ p: S.pl.find((x) => x.part === r.part), place: r.place })).filter((r) => r.p);
  for (const r of S.results) { const c = (PRIZE[r.place - 1] ?? 1) * (doubleNow() ? 2 : 1); r.p.coins += c; r.p.earned += c; r.c = c; if (r.place === 1) r.p.wins++; }
  enter();
  S.phase = 'results'; S.pt = 3.4; S.camFix = null; ui();
  for (const r of S.results) if (r.place === 1) API.playOn(r.p.rig, 'Cheer');
};
function afterResults() {
  S.results = null;
  if (S.turn >= S.turns) { startBonus(); return; }
  S.turn++; S.cur = 0;
  const q = [];
  if (S.bd.lava) { erupt(false); q.push([t('The volcano erupts!'), t('3 spaces turn to lava')]); }
  if (S.bd.crownSale) { S.crownCost = salePrice(); q.push([t('Crown sale!'), t('A crown costs {n} coins this round', { n: S.crownCost })]); }
  if (S.bd.lastDouble && S.turn === S.turns - 1) q.push([t('Double coins!'), t('Coins count double in the last two turns')]);
  if (S.turn === S.turns) q.push([t('Last turn!'), t('Everything can still change')]);
  const next = () => { const m = q.shift(); if (!m) return beginTurn(); msg(m[0], m[1], next, 1.8); };
  next();
}

// ---------------------------------------------------------------- the end: bonus crowns, then the winner
function startBonus() {
  const best = (f) => { const m = Math.max(...S.pl.map(f)); return m > 0 ? S.pl.filter((p) => f(p) === m) : []; };
  S.bonus = [
    { title: t('Mini game star'), who: best((p) => p.wins) },
    { title: t('Coin collector'), who: best((p) => p.earned) },
    { title: t('Lucky one'), who: best((p) => p.lucky) },
  ].filter((b) => b.who.length);
  S.phase = 'bonus'; S.pt = 1.4; say(t('Bonus crowns!'), null, 1.4); ui();
}
function nextBonus() {
  const b = S.bonus.shift();
  if (!b) return finish();
  for (const p of b.who) { p.crowns++; API.playOn(p.rig, 'Cheer'); fx.confetti(V(p.obj.position.x, 3, p.obj.position.z), 60); }
  sfx.win(); say(b.title, b.who.map(nm).join(' · ') + ' +👑', 2.2); S.pt = 2.4; ui();
}
function finish() {
  const order = [...S.pl].sort((a, b) => b.crowns - a.crowns || b.coins - a.coins);
  S.order = order; S.phase = 'end'; const w = order[0];
  for (const p of S.pl) API.playOn(p.rig, p === w ? 'Cheer' : 'Idle');
  dress(w.obj, { ...(w.part.equip || {}), head: 'h-crown' }, { bat: false });
  fx.confetti(V(w.obj.position.x, 3, w.obj.position.z), 260); sfx.win();
  // move everyone next to each other at the front so the camera sees the winner in the middle
  S.camFix = { p: V(w.obj.position.x, 5, w.obj.position.z + 9), l: V(w.obj.position.x, 1.4, w.obj.position.z) };
  const me = S.pl.find((p) => p.part.isPlayer), myPlace = order.indexOf(me) + 1, won = myPlace === 1;
  const coins = 30 + me.crowns * 25 + (won ? 120 : 0);
  API.reward(coins, won);
  S.endCoins = coins; S.won = won;
  say(S.bd.builtin ? (w.part.isPlayer ? t('You win Dice Island!') : t('{x} wins Dice Island!', { x: nm(w) })) : w.part.isPlayer ? t('You win {x}!', { x: t(S.bd.name) }) : t('{x} wins {y}!', { x: nm(w), y: t(S.bd.name) }), null, 4); ui();
}

// ---------------------------------------------------------------- what's on screen
const CSS = `
#board{position:fixed;inset:0;pointer-events:none;z-index:30;font-family:var(--display);color:var(--ink)}
#board>*{pointer-events:auto}
#board .bTop{position:absolute;top:max(10px,env(safe-area-inset-top,0px));left:0;right:0;margin:0 auto;width:max-content;max-width:calc(100vw - 150px);display:flex;gap:8px;align-items:flex-start;justify-content:center}
#board .bCard>div{min-width:0}#board .bCard span{display:flex;gap:8px;align-items:center}#board .bCard span i{font-style:normal;display:inline-flex;align-items:center;gap:3px}
#board .bCard{background:#fff;border-radius:16px;padding:6px 10px 6px 6px;display:flex;gap:7px;align-items:center;box-shadow:0 4px 0 rgba(33,18,74,.25);min-width:118px;transition:transform .2s}
#board .bCard.on{transform:translateY(4px) scale(1.07);box-shadow:0 0 0 4px var(--sun),0 6px 0 rgba(33,18,74,.25)}
#board .bCard img{width:42px;height:42px;border-radius:12px;background:var(--lav);object-fit:cover}
#board .bCard b{display:block;font-size:15px;line-height:1.05;max-width:92px;overflow:hidden;white-space:nowrap;text-overflow:ellipsis}
#board .bCard span{font-size:17px;font-variant-numeric:tabular-nums;white-space:nowrap}
#board .bCard em{font-style:normal;font-size:13px}
#board .bTurn{position:absolute;top:max(10px,env(safe-area-inset-top,0px));left:max(12px,env(safe-area-inset-left,0px));background:var(--ink);color:#fff;border-radius:14px;padding:6px 12px;font-size:19px;box-shadow:0 4px 0 rgba(0,0,0,.25)}
#board .bExit{position:absolute;top:max(10px,env(safe-area-inset-top,0px));right:max(12px,env(safe-area-inset-right,0px))}
#board .bSay{position:absolute;left:50%;top:30%;transform:translate(-50%,-50%);text-align:center;pointer-events:none;animation:pop .35s ease-out both}
#board .bSay b{display:inline-block;background:var(--sun);color:var(--ink);border-radius:20px;padding:8px 22px;font-size:38px;box-shadow:0 6px 0 var(--sun-d)}
#board .bSay b.big{font-size:84px;padding:2px 34px;background:#fff;box-shadow:0 8px 0 rgba(33,18,74,.3)}
#board .bSay p{margin:10px auto 0;background:rgba(33,18,74,.82);color:#fff;border-radius:14px;padding:6px 14px;font-size:20px;max-width:min(560px,86vw);font-family:var(--body);font-weight:800}
#board .bAct{position:absolute;left:0;right:0;margin-left:auto;margin-right:auto;width:max-content;bottom:max(18px,env(safe-area-inset-bottom,0px));display:flex;gap:10px;flex-wrap:wrap;justify-content:center;align-items:flex-end;max-width:96vw}
#board .bAct .btn{font-size:26px;min-width:150px;white-space:nowrap}#board .bAct .btn small{white-space:normal}
#board .bAct .btn small{display:block;font-size:14px;font-family:var(--body);font-weight:800;opacity:.8}
#board .bAct .btn.go{font-size:34px;padding:12px 34px 14px;background:var(--mint);box-shadow:0 6px 0 var(--mint-d);position:static;width:auto;display:inline-block;animation:none}
#board .bPick{display:flex;gap:8px;flex-wrap:nowrap;overflow-x:auto;width:100%;padding:4px 4px 10px;scrollbar-width:none;scroll-snap-type:x proximity}#board .bPick::-webkit-scrollbar{display:none}
#board .bPick>:first-child{margin-inline-start:auto}#board .bPick>:last-child{margin-inline-end:auto}
#board svg.i{display:inline-block;width:1em;height:1em;vertical-align:-.13em;fill:currentColor}
#board .bPl{display:inline-grid;place-items:center;width:30px;height:30px;border-radius:50%;font-style:normal;font-size:17px;background:#e9e4f7;color:var(--ink)}#board .bPl.p1{background:#ffd23f}#board .bPl.p2{background:#d9dde6}#board .bPl.p3{background:#e8a86a}
#board .bBd{flex:none;scroll-snap-align:center;display:flex;align-items:center;justify-content:center;min-width:112px;padding:9px 16px 10px;border:3px solid var(--bc);border-radius:14px;background:#fff;color:var(--ink);font-family:var(--display);font-size:16px;cursor:pointer;box-shadow:0 5px 0 var(--bc);transition:transform .12s}
#board .bBd b{font-weight:400;white-space:nowrap}#board .bBd.on{background:var(--bc);color:#fff;transform:translateY(-3px);box-shadow:0 0 0 3px #fff,0 7px 0 rgba(33,18,74,.35)}#board .bBd:active{transform:translateY(3px);box-shadow:0 2px 0 var(--bc)}
#board .bRule{width:100%;text-align:center;background:rgba(33,18,74,.82);color:#fff;border-radius:14px;padding:6px 14px;font-family:var(--body);font-weight:800;font-size:17px;max-width:min(620px,92vw);margin:0 auto}
@media (max-width:640px){#board .bBd{min-width:96px;padding:7px 12px 8px;font-size:14px}#board .bRule{font-size:14px}}
@media (max-height:460px) and (min-width:641px){#board .bPick{gap:6px;padding-bottom:8px}#board .bBd{min-width:0;padding:5px 12px 6px;font-size:14px}#board .bRule{font-size:13px;padding:4px 10px}#board .bAct{gap:6px}#board .bAct .btn.go{font-size:24px;padding:8px 24px 10px}}
#board .bCount{position:absolute;left:50%;top:44%;transform:translate(-50%,-50%);font-size:64px;color:#fff;-webkit-text-stroke:5px var(--ink);paint-order:stroke;pointer-events:none}
#board .bRes{position:absolute;left:50%;top:50%;transform:translate(-50%,-50%);background:#fff;border-radius:22px;padding:14px 20px;box-shadow:0 8px 0 rgba(33,18,74,.25);min-width:280px;animation:pop .35s ease-out both}
#board .bRes h3{margin:0 0 8px;font-weight:400;font-size:28px;text-align:center}
#board .bRes div{display:flex;align-items:center;gap:10px;font-size:22px;padding:3px 0}
#board .bRes img{width:38px;height:38px;border-radius:10px;background:var(--lav)}
#board .bRes i{font-style:normal;width:34px;text-align:center}
#board .bRes u{text-decoration:none;margin-inline-start:auto;color:#c98a00}
@media (max-width:640px){#board .bTop{max-width:calc(100vw - 16px);flex-wrap:wrap}#board .bCard{min-width:0;padding:4px 7px 4px 4px}#board .bCard img{width:32px;height:32px}#board .bCard b{font-size:12px;max-width:58px}#board .bCard span{font-size:14px}#board .bTop{gap:4px;top:58px}#board .bAct .btn{min-width:120px;font-size:22px}}
`;
let root = null;
function hideUi() { if (root) root.hidden = true; }
function ensureRoot() {
  if (root) return root;
  const st = document.createElement('style'); st.textContent = CSS; document.head.appendChild(st);
  root = document.createElement('div'); root.id = 'board'; document.body.appendChild(root);
  root.addEventListener('click', (e) => { const b = e.target.closest('[data-a]'); if (!b) return; act(b.dataset.a, b.dataset.v); });
  addEventListener('keydown', (e) => { if (!S || API.getState() !== 'board' || e.repeat) return; if (e.code === 'Space' || e.code === 'Enter') { const b = root.querySelector('[data-key="go"]'); if (b) { e.preventDefault(); act(b.dataset.a, b.dataset.v); } } });
  return root;
}
let sayEl = null;
function say(a, b, sec = 1.6, big = false) {
  ensureRoot(); sayEl?.remove();
  sayEl = document.createElement('div'); sayEl.className = 'bSay'; sayEl.innerHTML = `<b class="${big ? 'big' : ''}"></b>${b ? '<p></p>' : ''}`;
  sayEl.querySelector('b').textContent = a; if (b) sayEl.querySelector('p').textContent = b;
  root.appendChild(sayEl); const el = sayEl; setTimeout(() => { if (sayEl === el) { el.remove(); sayEl = null; } }, sec * 1000);
}
function ui() {
  ensureRoot(); root.hidden = false;
  const p = cur(), mine = p.human && !['intro', 'mini', 'results', 'bonus', 'end', 'playing'].includes(S.phase);
  const cards = S.pl.map((o, i) => `<div class="bCard ${i === S.cur && !['results', 'bonus', 'end', 'mini'].includes(S.phase) ? 'on' : ''}"><img alt="" src="${API.portrait(o.part.equip)}"><div><b>${esc(nm(o))}</b><span><i>${COIN} ${o.coins}</i><i>${CROWN} ${o.crowns}</i></span>${o.items.length || o.keys ? `<em>${o.keys ? KEY + ' ' + o.keys + ' &nbsp;' : ''}${o.items.length ? t('Items: {n}', { n: o.items.length }) : ''}</em>` : ''}</div></div>`).join('');
  let act = '';
  if (mine && S.phase === 'wait') {
    act = `<button class="btn go" data-a="roll" data-key="go">${t('Roll!')}</button><button class="btn" data-a="cdie">${p.die.name()}<small>${dieDesc(p.die)}</small></button>` + p.items.map((id, k) => { const it = SHOP.find((s) => s.id === id); return `<button class="btn alt" data-a="item" data-v="${k}">${it.name()}<small>${it.desc()}</small></button>`; }).join('');
  } else if (mine && S.phase === 'roll') act = `<button class="btn go" data-a="stop" data-key="go">${t('Stop!')}</button>`;
  else if (mine && S.phase === 'ask' && S.ask?.kind === 'fork') act = S.ask.opts.map(([to, label], k) => `<button class="btn ${k ? '' : 'alt'}" data-a="fork" data-v="${to}" ${k === 0 ? 'data-key="go"' : ''}>${label}</button>`).join('');
  else if (mine && S.phase === 'ask' && S.ask?.kind === 'crown') act = `<button class="btn go" data-a="crown" data-v="1" data-key="go">${CROWN} ${t('Buy the crown ({n} coins)', { n: S.crownCost })}</button><button class="btn alt" data-a="crown" data-v="0">${t('Not now')}</button>`;
  else if (mine && S.phase === 'ask' && S.ask?.kind === 'shop') act = SHOP.map((it) => `<button class="btn ${p.coins >= it.price ? '' : 'alt'}" data-a="shop" data-v="${it.id}" ${p.coins >= it.price ? '' : 'disabled'}>${it.name()} · ${it.price} ${COIN}<small>${it.desc()}</small></button>`).join('') + `<button class="btn alt" data-a="shop" data-v="" data-key="go">${t('Leave the shop')}</button>`;
  else if (S.phase === 'pick') act = `<div class="bPick">${BOARDS.map((b, i) => `<button class="bBd ${i === S.bi ? 'on' : ''}" data-a="bd" data-v="${i}" style="--bc:${BCOL[b.id] || '#7c5cff'}"><b>${esc(t(b.name))}</b></button>`).join('')}</div><div class="bRule">${esc(t(S.bd.rule))}</div><button class="btn go" data-a="bdgo" data-key="go">${IC('play')} ${t('Play this board')}</button>`;
  else if (S.phase === 'end') act = `<button class="btn go" data-a="again" data-key="go">${t('Play again')}</button><button class="btn alt" data-a="menu">${t('Menu')}</button>`;
  let res = '';
  if (S.phase === 'results' && S.results) res = `<div class="bRes"><h3>${t('Mini game results')}</h3>${[...S.results].sort((a, b) => a.place - b.place).map((r) => `<div>${PLACE(r.place)}<img alt="" src="${API.portrait(r.p.part.equip)}">${esc(nm(r.p))}<u>+${r.c} ${COIN}</u></div>`).join('')}</div>`;
  if (S.phase === 'end' && S.order) res = `<div class="bRes"><h3>${t('Final results')}</h3>${S.order.map((o, i) => `<div>${PLACE(i + 1)}<img alt="" src="${API.portrait(o.part.equip)}">${esc(nm(o))}<u>${CROWN} ${o.crowns} · ${COIN} ${o.coins}</u></div>`).join('')}<div style="justify-content:center;font-size:18px;color:var(--ink-2)">${t('You earned {n} coins', { n: S.endCoins })}</div></div>`;
  root.innerHTML = `<div class="bTurn">${S.phase === 'pick' ? t('Choose a board') : t('Turn {n} of {m}', { n: S.turn, m: S.turns }) + (S.bd.crownSale ? ` · ${CROWN} ${S.crownCost} ${COIN}` : '') + (doubleNow() ? ` · ${COIN}×2` : '')}</div><button class="iconbtn bExit" data-a="menu" aria-label="${t('Menu')}">✕</button><div class="bTop">${cards}</div>${res}<div class="bAct">${act}</div><div class="bCount" id="bCount"></div>`;
  if (sayEl) root.appendChild(sayEl);
}
function hudTick() { const el = root?.querySelector('#bCount'); if (!el) return; const v = S.counter != null && (S.phase === 'move' || S.phase === 'hop') ? String(S.counter) : ''; if (el.textContent !== v) el.textContent = v; }
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
function act(a, v) {
  if (!S) return; const p = cur(); sfx.click();
  if (a === 'menu') { API.toMenu(); return; }
  if (a === 'bd' && S.phase === 'pick') { const i = +v; if (i === S.bi) return; G.level?.dispose?.(); init(S.parts, S.turns, i); enter(); S.phase = 'pick'; ui(); return; }
  if (a === 'bdgo' && S.phase === 'pick') { intro(); return; }
  if (a === 'again') { const parts = S.parts, turns = S.turns; exitBoard(); API.again(parts, turns); return; }
  if (!p.human) return;
  if (a === 'roll' && S.phase === 'wait') roll();
  else if (a === 'cdie' && S.phase === 'wait') { if (p.useDie && p.useDie !== 'char') p.items.push(p.useDie); p.useDie = 'char'; roll(); }
  else if (a === 'stop' && S.phase === 'roll' && S.rollT > 0.25) stopRoll();
  else if (a === 'item' && S.phase === 'wait') { const id = p.items[+v]; if (id === 'warp' || id === 'trap' || id === 'swap') useItem(p, id); else if (id) { if (p.useDie) p.items.push(p.useDie); useItem(p, id); } }
  else if (a === 'fork' && S.phase === 'ask') answerFork(+v);
  else if (a === 'crown' && S.phase === 'ask') answerCrown(v === '1');
  else if (a === 'shop' && S.phase === 'ask') answerShop(v || null);
}
export function exitBoard() { board.on = false; S = null; if (root) { root.hidden = true; root.innerHTML = ''; } sayEl?.remove(); sayEl = null; }
// for tests
board.state = () => S;
board.landTest = (i) => { S.cur = i; land(S.pl[i]); };
