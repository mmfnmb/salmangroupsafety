// Thinking rounds: Remember It! (a memory game on falling tiles) and Secret Path (find the real tiles among fake ones).
// They register themselves into MODES / MODE_LIST when this module loads (like party3.js).
import { THREE, G, V, PI, rand, pick, clamp, world, fx, sfx, toast } from './core.js';
import { t } from './i18n.js';
import { Level } from './level.js';
import { MODES, MODE_LIST } from './modes.js';

// ----------------------------------------------------------------------- tiles: a base and a lighter cap, one collider each
function tileSet(L, cells, size, h = 1) {
  const n = cells.length, base = new THREE.InstancedMesh(new THREE.BoxGeometry(size, h, size), new THREE.MeshStandardMaterial({ roughness: 0.75 }), n);
  const cap = new THREE.InstancedMesh(new THREE.BoxGeometry(size * 0.9, 0.12, size * 0.9), new THREE.MeshStandardMaterial({ roughness: 0.5 }), n);
  for (const m of [base, cap]) { m.castShadow = true; m.receiveShadow = true; m.frustumCulled = false; L.root.add(m); }
  const o = new THREE.Object3D(), c = new THREE.Color();
  const tiles = cells.map((q, i) => ({ ...q, i, oy: 0, rot: 0, on: true, body: L.box(q.x, q.y - h / 2, q.z, size / 2, h / 2, size / 2) }));
  const set = {
    tiles, base, cap,
    pose(tl) {
      o.position.set(tl.x, tl.y - h / 2 + tl.oy, tl.z); o.rotation.set(tl.rot, 0, tl.rot * 0.6); o.scale.setScalar(1); o.updateMatrix(); base.setMatrixAt(tl.i, o.matrix);
      o.position.y = tl.y - 0.05 + tl.oy; o.updateMatrix(); cap.setMatrixAt(tl.i, o.matrix); base.instanceMatrix.needsUpdate = cap.instanceMatrix.needsUpdate = true;
    },
    paint(tl, hex) { c.setHex(hex); cap.setColorAt(tl.i, c); c.multiplyScalar(0.72); base.setColorAt(tl.i, c); cap.instanceColor.needsUpdate = base.instanceColor.needsUpdate = true; },
    drop(tl) { if (!tl.on) return; tl.on = false; world.removeBody(tl.body); tl.vy = 0; },
    raise(tl) { if (tl.on) return; tl.on = true; world.addBody(tl.body); },
  };
  tiles.forEach((tl) => { set.pose(tl); set.paint(tl, tl.color ?? 0xffffff); });
  return set;
}

// ----------------------------------------------------------------------- the pictures (drawn, so they look the same everywhere)
const SYM = ['star', 'heart', 'moon', 'bolt', 'flower', 'diamond'];
const SYM_COL = { star: '#ffd23f', heart: '#ff4f8b', moon: '#8f7bff', bolt: '#ff8a1a', flower: '#4bd67a', diamond: '#36c8ff' };
const SYM_NAME = () => ({ star: t('the star'), heart: t('the heart'), moon: t('the moon'), bolt: t('the lightning'), flower: t('the flower'), diamond: t('the diamond') });
function drawSym(x, k, S) {
  const c = S / 2, r = S * 0.33; x.save(); x.translate(c, c);
  if (k !== '?') { x.beginPath(); x.arc(0, 0, S * 0.47, 0, PI * 2); x.fillStyle = '#ffffff'; x.fill(); x.beginPath(); x.arc(0, 0, S * 0.43, 0, PI * 2); x.fillStyle = '#2a1a6e'; x.fill(); }
  x.beginPath();
  if (k === 'star') for (let i = 0; i < 10; i++) { const a = -PI / 2 + i * PI / 5, rr = i % 2 ? r * 0.45 : r; x.lineTo(Math.cos(a) * rr, Math.sin(a) * rr); }
  else if (k === 'heart') { x.moveTo(0, r * 0.85); x.bezierCurveTo(-r * 1.25, -r * 0.05, -r * 0.7, -r * 1.05, 0, -r * 0.45); x.bezierCurveTo(r * 0.7, -r * 1.05, r * 1.25, -r * 0.05, 0, r * 0.85); }
  else if (k === 'moon') { x.arc(0, 0, r, PI * 0.25, PI * 1.75, false); x.arc(r * 0.42, -r * 0.1, r * 0.78, PI * 1.6, PI * 0.4, true); }
  else if (k === 'bolt') { const p = [[0.15, -1], [-0.55, 0.1], [-0.05, 0.1], [-0.2, 1], [0.55, -0.15], [0.05, -0.15], [0.25, -1]]; p.forEach(([a, b], i) => (i ? x.lineTo(a * r, b * r) : x.moveTo(a * r, b * r))); }
  else if (k === 'flower') { for (let i = 0; i < 5; i++) { const a = i / 5 * PI * 2 - PI / 2; x.moveTo(Math.cos(a) * r * 0.55 + r * 0.42, Math.sin(a) * r * 0.55); x.arc(Math.cos(a) * r * 0.55, Math.sin(a) * r * 0.55, r * 0.42, 0, PI * 2); } }
  else if (k === 'diamond') { x.moveTo(0, -r); x.lineTo(r * 0.8, -r * 0.25); x.lineTo(0, r); x.lineTo(-r * 0.8, -r * 0.25); }
  else if (k === '?') { x.font = `900 ${S * 0.7}px sans-serif`; x.textAlign = 'center'; x.textBaseline = 'middle'; x.lineWidth = S * 0.07; x.strokeStyle = '#21124a'; x.strokeText('?', 0, S * 0.04); x.fillStyle = '#ffffff'; x.fillText('?', 0, S * 0.04); x.restore(); return; }
  x.closePath(); x.lineJoin = 'round'; x.lineWidth = S * 0.075; x.strokeStyle = '#ffffff'; x.shadowColor = 'rgba(0,0,0,0.35)'; x.shadowBlur = S * 0.05; x.stroke(); x.shadowBlur = 0;
  const g = x.createLinearGradient(0, -r, 0, r); g.addColorStop(0, '#ffffff'); g.addColorStop(0.18, SYM_COL[k]); g.addColorStop(1, SYM_COL[k]); x.fillStyle = g; x.fill('evenodd');
  if (k === 'flower') { x.beginPath(); x.arc(0, 0, r * 0.32, 0, PI * 2); x.fillStyle = '#ffd23f'; x.fill(); x.lineWidth = S * 0.03; x.strokeStyle = '#fff'; x.stroke(); }
  x.restore();
}
const symCache = {};
function symTex(k) {
  if (symCache[k]) return symCache[k];
  const cv = document.createElement('canvas'); cv.width = cv.height = 256; drawSym(cv.getContext('2d'), k, 256);
  const tx = new THREE.CanvasTexture(cv); tx.colorSpace = THREE.SRGBColorSpace; tx.anisotropy = 4;
  return (symCache[k] = { tx, url: cv.toDataURL(), mat: new THREE.MeshBasicMaterial({ map: tx, transparent: true, alphaTest: 0.35, depthWrite: false, toneMapped: false }) });
}

// a small panel at the top of the screen (the picture to find, and the time left)
function hudPanel() {
  const el = document.createElement('div'); el.id = 'memoHud';
  el.style.cssText = 'position:fixed;top:max(64px,9vh);left:50%;transform:translateX(-50%);display:none;align-items:center;gap:10px;padding:6px 16px 6px 8px;border-radius:20px;background:rgba(33,18,74,.72);color:#fff;font:900 20px/1.1 var(--body,sans-serif);z-index:6;pointer-events:none;box-shadow:0 4px 0 rgba(0,0,0,.25)';
  el.innerHTML = '<img alt="" style="width:58px;height:58px"><span></span><b style="min-width:1.4em;text-align:center;font-size:30px;color:#ffd23f"></b>';
  document.body.appendChild(el); return el;
}

// ======================================================================= REMEMBER IT!
// Pictures show on the tiles. Remember them! They hide, a picture is called, and every tile without it drops away.
const N5 = 5, GAP = 3.75, TS = 3.25;
const memory = {
  id: 'memory', name: t('Remember It!'), short: t('Memory'), kind: 'survival', icon: 'star', camDist: 6.4, camPitch: 0.62, noAbilities: true, noDive: true,
  desc: t('Pictures show on the tiles. Remember them! Then a picture is called: stand on a tile with that picture before the other tiles fall'), weapons: t('Push + Grab'),
  // bots only shove while racing to the called picture (otherwise everyone gets knocked off before the game even starts)
  get noPush() { return this.phase !== 'pick'; },
  build() {
    const L = new Level({ killY: -10 }); G.level = L;
    const cells = [], half = (N5 - 1) / 2;
    for (let i = 0; i < N5; i++) for (let j = 0; j < N5; j++) cells.push({ x: (i - half) * GAP, y: 0, z: (j - half) * GAP, color: (i + j) % 2 ? 0xfff3d6 : 0xe6f4ff });
    this.g = tileSet(L, cells, TS, 1.2);
    // a picture on each tile (shown and hidden)
    const pg = new THREE.PlaneGeometry(TS * 0.78, TS * 0.78); pg.rotateX(-PI / 2);
    for (const tl of this.g.tiles) { tl.pic = new THREE.Mesh(pg, symTex('?').mat); tl.pic.position.set(tl.x, 0.03, tl.z); tl.pic.renderOrder = 2; L.root.add(tl.pic); }
    // four big boards round the field show the picture to find
    this.boards = [];
    for (const [x, z, ry] of [[0, -15, 0], [0, 15, PI], [-15, 0, PI / 2], [15, 0, -PI / 2]]) {
      const b = new THREE.Group(); b.position.set(x, 6.2, z); b.rotation.y = ry; L.root.add(b);
      const frame = new THREE.Mesh(new THREE.BoxGeometry(5.6, 5.6, 0.5), new THREE.MeshStandardMaterial({ color: 0x5a3ec8, roughness: 0.5 })); b.add(frame);
      const back = new THREE.Mesh(new THREE.PlaneGeometry(4.8, 4.8), new THREE.MeshBasicMaterial({ color: 0x21124a })); back.position.z = 0.26; b.add(back);
      const pic = new THREE.Mesh(new THREE.PlaneGeometry(4.4, 4.4), symTex('?').mat); pic.position.z = 0.28; b.add(pic); b.userData.pic = pic;
      const post = new THREE.Mesh(new THREE.CylinderGeometry(0.25, 0.3, 6, 10), new THREE.MeshStandardMaterial({ color: 0xffd23f })); post.position.y = -5.8; b.add(post);
      this.boards.push(b);
    }
    L.scenery(60, -60, 34, { towers: [[-40, -18, 3], [44, 12, 3]] });
    document.getElementById('memoHud')?.remove(); this.panel = null; this.turn = 0; this.phase = 'wait'; this.pt = 1.6; this.t = 0; this.want = null;
    this.fly = [[0, 24, 24, 0, 0, 0], [16, 8, 10, 0, 0, 0], [0, 9, 16, 0, 0, 0]];
  },
  spawn(i, n) { const a = (i / n) * PI * 2; return { x: Math.cos(a) * 5.5, y: 0.3, z: Math.sin(a) * 5.5, facing: Math.atan2(-Math.cos(a), -Math.sin(a)) }; },
  showPics(on, only) { for (const tl of this.g.tiles) { tl.pic.visible = on && tl.on && (!only || tl.sym === only); tl.pic.material = symTex(tl.sym || '?').mat; } },
  boardsTo(k) { for (const b of this.boards) b.userData.pic.material = symTex(k).mat; },
  deal() {
    const kinds = SYM.slice().sort(() => Math.random() - 0.5).slice(0, Math.min(6, 2 + this.turn)), tiles = this.g.tiles;
    this.want = pick(kinds); const want = clamp(Math.round(tiles.length / kinds.length * (this.turn > 3 ? 0.7 : 1)), 2, 8);
    const order = tiles.slice().sort(() => Math.random() - 0.5); order.forEach((tl, i) => { tl.sym = i < want ? this.want : pick(kinds.filter((k) => k !== this.want)); });
  },
  setPhase(p, time) { this.phase = p; this.pt = time; },
  update(dt) {
    this.t += dt; this.pt -= dt; const g = this.g, hud = (this.panel ||= hudPanel()), img = hud.querySelector('img'), span = hud.querySelector('span'), num = hud.querySelector('b');
    if (this.phase === 'wait' && this.pt <= 0) { this.deal(); this.showPics(true); this.boardsTo('?'); this.setPhase('show', Math.max(2.8, 5.2 - this.turn * 0.4)); toast(t('Remember the pictures!'), 2); sfx.beep(); hud.style.display = 'none'; }
    else if (this.phase === 'show') {
      for (const tl of g.tiles) tl.pic.scale.setScalar(1 + Math.sin(this.t * 4 + tl.i) * 0.03);
      if (this.pt <= 0) { this.showPics(false); this.setPhase('hide', 1.1); sfx.pan?.(); for (const tl of g.tiles) fx.burst(V(tl.x, 0.4, tl.z), 0xffffff, 3, 2); }
    } else if (this.phase === 'hide' && this.pt <= 0) {
      this.boardsTo(this.want); this.setPhase('pick', Math.max(3, 5.2 - this.turn * 0.3)); sfx.go();
      img.src = symTex(this.want).url; span.textContent = t('Stand on {x}!', { x: SYM_NAME()[this.want] }); hud.style.display = 'flex'; this.lastSec = -1;
      for (const r of G.runners) if (r.ai) { r.ai.memo = null; r.ai.off = null; }
    } else if (this.phase === 'pick') {
      const s = Math.ceil(this.pt); num.textContent = s; if (s !== this.lastSec) { this.lastSec = s; if (s <= 3) sfx.tick(); }
      // the wrong tiles shake for the last second
      for (const tl of g.tiles) if (tl.sym !== this.want) { tl.oy = this.pt < 1 ? Math.sin(G.t * 60 + tl.i) * 0.05 : 0; g.pose(tl); }
      if (this.pt <= 0) {
        for (const tl of g.tiles) if (tl.sym !== this.want) { g.drop(tl); g.paint(tl, 0xff6a6a); } else g.paint(tl, 0x8ff0a8);
        this.showPics(true); for (const tl of g.tiles) if (!tl.on) tl.pic.visible = true;
        sfx.crack(); G.shake = 0.25; hud.style.display = 'none'; this.setPhase('drop', 2.8);
      }
    } else if (this.phase === 'drop') {
      for (const tl of g.tiles) if (!tl.on) { tl.vy -= 26 * dt; tl.oy = Math.max(-16, tl.oy + tl.vy * dt); tl.rot += dt * 0.6; g.pose(tl); tl.pic.position.y = 0.03 + tl.oy; }
      if (this.pt <= 0) {
        this.turn++;
        if (this.turn >= 9) { G.endRound(); this.phase = 'end'; return; }
        for (const tl of g.tiles) { g.raise(tl); tl.oy = tl.on && tl.rot ? -6 : 0; tl.rot = 0; g.paint(tl, tl.color); }
        this.showPics(false); this.boardsTo('?'); this.setPhase('rise', 0.9);
      }
    } else if (this.phase === 'rise') {
      for (const tl of g.tiles) if (tl.oy < 0) { tl.oy = Math.min(0, tl.oy + dt * 9); g.pose(tl); tl.pic.position.y = 0.03 + tl.oy; }
      if (this.pt <= 0) { for (const tl of g.tiles) { tl.oy = 0; g.pose(tl); tl.pic.position.y = 0.03; } this.setPhase('wait', 0.6); }
    }
  },
  onFall(r) { G.eliminate(r); },
  hudInfo() { return { value: G.runners.filter((r) => !r.out).length, label: t('Still in') }; },
  target(r, dt) {
    const p = r.pos, ai = r.ai, tiles = this.g.tiles, here = (tl) => Math.hypot(tl.x - p.x, tl.z - p.z);
    if (this.phase === 'pick') {
      // each bot "remembers" once, a little after the picture is called; better bots remember better
      if (!ai.memo) { ai.memoT = (ai.memoT ?? rand(0.3, 1.4)) - dt; if (ai.memoT > 0) return { x: p.x, z: p.z, stop: true }; ai.memoT = null;
        const good = Math.random() < clamp(0.45 + ai.skill * 0.5 - this.turn * 0.035, 0.3, 0.95), pool = tiles.filter((tl) => (tl.sym === this.want) === good);
        // spread out: a tile already chosen by others counts as further away (one tile holds two players at most)
        const claims = (tl) => G.runners.filter((o) => o !== r && !o.out && o.ai?.memo === tl).length, cost = (tl) => here(tl) + claims(tl) * 4.5 + rand(0, 1.2);
        pool.sort((a, b) => cost(a) - cost(b)); ai.memo = pool[0] || tiles[0]; }
      ai.off ??= [rand(-0.7, 0.7), rand(-0.7, 0.7)];
      return { x: ai.memo.x + ai.off[0], z: ai.memo.z + ai.off[1], near: 0.3, noJump: true };
    }
    if (this.phase === 'drop' || this.phase === 'rise') return { x: p.x, z: p.z, stop: true };
    // otherwise drift slowly between tiles (towards the middle)
    ai.wanderT = (ai.wanderT || 0) - dt;
    if (!ai.wander || ai.wanderT <= 0) { const near = tiles.filter((tl) => tl.on && here(tl) < 6 && Math.max(Math.abs(tl.x), Math.abs(tl.z)) < GAP * 1.5); ai.wander = pick(near.length ? near : tiles); ai.wanderT = rand(1.2, 2.6); }
    return { x: ai.wander.x, z: ai.wander.z, near: 0.6, noJump: true, speed: 0.55 };
  },
  cleanup() { this.panel?.remove(); this.panel = null; },
};

// a glowing paw print (left on the real tiles)
let pawT = null;
function pawTex() {
  if (pawT) return pawT;
  const S = 128, cv = document.createElement('canvas'); cv.width = cv.height = S; const x = cv.getContext('2d');
  const blob = (cx, cy, rx, ry) => { x.beginPath(); x.ellipse(cx, cy, rx, ry, 0, 0, PI * 2); x.fill(); x.stroke(); };
  x.fillStyle = '#ffffff'; x.strokeStyle = '#1f9d55'; x.lineWidth = 7;
  blob(64, 80, 26, 22); blob(30, 50, 11, 14); blob(50, 30, 11, 14); blob(78, 30, 11, 14); blob(98, 50, 11, 14);
  x.globalCompositeOperation = 'destination-over'; x.fillStyle = 'rgba(80,255,150,0.35)'; x.beginPath(); x.arc(64, 60, 60, 0, PI * 2); x.fill();
  pawT = new THREE.CanvasTexture(cv); pawT.colorSpace = THREE.SRGBColorSpace; return pawT;
}

// ======================================================================= SECRET PATH
// A field of tiles to the flag. Only some are real: the fake ones fall when you step on them and stay gone.
// The real ones keep your footprints, so the path shows itself bit by bit.
const COLS = 7, ROWS = 18, PS = 2.7, PG = 3.15, Z0 = -4;
const path = {
  id: 'path', noItems: true, name: t('Secret Path'), short: t('Path'), kind: 'race', icon: 'flag', camDist: 5.4, camPitch: 0.5, noAbilities: true, noDive: true, noLedge: true,
  desc: t('Only some tiles are real. The fake ones fall when you step on them! Find the secret path to the flag. Footprints show the real tiles'), weapons: t('Push + Grab'),
  build() {
    const L = new Level({ killY: -10 }); G.level = L;
    const W = COLS * PG / 2 + 0.6, zEnd = Z0 - ROWS * PG;
    L.floor(-W, W, 10, Z0 - 0.2); L.rails(-W, W, 10, Z0 - 0.2); L.checkpoint(0, 0, 6, W * 2);
    // the secret path: one tile per row, sometimes stepping sideways (with a tile in between, so you can always walk it)
    const real = new Set(); let c = Math.floor(rand(0, COLS));
    for (let r = 0; r < ROWS; r++) { real.add(r + ':' + c); const n = clamp(c + pick([-1, 0, 0, 1]), 0, COLS - 1); if (n !== c) real.add(r + ':' + n); c = n; }
    // a few real dead ends to fool you
    for (let k = 0; k < 9; k++) real.add(Math.floor(rand(1, ROWS - 1)) + ':' + Math.floor(rand(0, COLS)));
    const cells = [];
    for (let r = 0; r < ROWS; r++) for (let q = 0; q < COLS; q++) cells.push({ x: (q - (COLS - 1) / 2) * PG, y: 0, z: Z0 - PG / 2 - r * PG, row: r, col: q, real: real.has(r + ':' + q), color: (r + q) % 2 ? 0x8cc9ff : 0xb6a2ff });
    this.g = tileSet(L, cells, PS, 1); this.grid = {}; for (const tl of this.g.tiles) { tl.foot = 0; this.grid[tl.row + ':' + tl.col] = tl; }
    // footprints: a soft glowing paw on each real tile someone has stood on
    const pm = new THREE.MeshBasicMaterial({ map: pawTex(), transparent: true, depthWrite: false, toneMapped: false }), pg = new THREE.PlaneGeometry(1.7, 1.7); pg.rotateX(-PI / 2);
    for (const tl of this.g.tiles) if (tl.real) { const m = new THREE.Mesh(pg, pm); m.position.set(tl.x, 0.04, tl.z); m.rotation.y = rand(-0.4, 0.4); m.visible = false; m.renderOrder = 2; L.root.add(m); tl.paw = m; }
    L.floor(-W, W, zEnd + 0.2, zEnd - 16); L.rails(-W, W, zEnd + 0.2, zEnd - 16); L.finishGate(zEnd - 9, 0, W * 2);
    L.scenery(20, zEnd - 40, 30);
    this.finishZ = zEnd - 9; this.len = 10 - this.finishZ;
    this.fly = [[0, 26, zEnd - 18, 0, 0, Z0 - 10], [14, 12, Z0 - 22, 0, 0, Z0 - 18], [0, 7, 16, 0, 1, 0]];
  },
  spawn(i) { const row = Math.floor(i / 6), col = i % 6; return { x: -7.5 + col * 3, y: 0, z: 8 - row * 1.8, facing: PI }; },
  tileUnder(r) { const tl = this.g.tiles.find((q) => q.on && Math.abs(q.x - r.pos.x) < PS / 2 + 0.15 && Math.abs(q.z - r.pos.z) < PS / 2 + 0.15); return tl && r.pos.y > -0.6 && r.pos.y < 1.2 ? tl : null; },
  update(dt) {
    const g = this.g;
    for (const r of G.runners) {
      if (r.out || r.finished) continue;
      const tl = r.grounded ? this.tileUnder(r) : null;
      if (tl && !tl.real && !tl.falling) { tl.press = (tl.press || 0) + dt; if (tl.press > 0.28) { tl.falling = true; tl.t = 0; sfx.crack(); } }
      if (tl && tl.real && !tl.foot) { tl.foot = 1; tl.paw.visible = true; g.paint(tl, 0x9df5b4); fx.burst(V(tl.x, 0.5, tl.z), 0x9fffc4, 6, 2); if (r.isPlayer) sfx.coin(); }
      if (!r.finished && r.pos.z < this.finishZ && r.pos.y > -1) G.finish(r);
    }
    for (const tl of g.tiles) {
      if (!tl.falling) continue; tl.t += dt;
      if (tl.on) { tl.oy = Math.sin(tl.t * 70) * 0.06; g.paint(tl, 0xff7a7a); g.pose(tl); if (tl.t > 0.22) g.drop(tl); }
      else if (tl.oy > -18) { tl.vy -= 26 * dt; tl.oy += tl.vy * dt; tl.rot += dt; g.pose(tl); }
    }
  },
  onFall(r) { r.reset(rand(-6, 6), 1, rand(4, 8), PI); if (r.ai) r.ai.step = null; if (r.isPlayer) toast(t('Back to the start! Follow the footprints'), 1.6); },
  progress(r) { return clamp((10 - r.pos.z) / this.len, 0, 1); },
  // the tile a bot counts as "where I am": the one under it, or the closest one when it is crossing a gap
  tileNear(r) {
    const u = this.tileUnder(r); if (u) return u;
    if (r.pos.z > Z0 - 0.2) return null;
    let best = null, bd = PG * 0.8; for (const tl of this.g.tiles) { if (!tl.on) continue; const d = Math.hypot(tl.x - r.pos.x, tl.z - r.pos.z); if (d < bd) { bd = d; best = tl; } }
    return best;
  },
  // the cheapest way to the far side that this bot knows of: tiles with footprints are cheap, untested ones cost more,
  // and fallen ones are walls. Clever bots get a hunch now and then about which untested tile is real.
  plan(r, cur) {
    const ai = r.ai, grid = this.grid, sense = (ai.sense ||= {}), p = r.pos;
    const ok = (tl) => tl && tl.on && !tl.falling;
    const cost = (tl) => (tl.foot ? 1 : 3.2 + (sense[tl.i] ??= tl.real && Math.random() < ai.skill * 0.18 ? -1.2 : rand(0, 2.2)));
    const dist = new Map(), prev = new Map(), open = [];
    if (cur) { dist.set(cur, 0); open.push(cur); }
    else for (let q = 0; q < COLS; q++) { const tl = grid['0:' + q]; if (ok(tl)) { dist.set(tl, cost(tl) + Math.abs(tl.x - p.x) * 0.25); open.push(tl); } }
    let goal = null;
    while (open.length) {
      let bi = 0; for (let k = 1; k < open.length; k++) if (dist.get(open[k]) < dist.get(open[bi])) bi = k;
      const u = open.splice(bi, 1)[0]; if (u.row === ROWS - 1) { goal = u; break; }
      for (const [dr, dc] of [[1, 0], [0, -1], [0, 1], [-1, 0]]) {
        const v = grid[(u.row + dr) + ':' + (u.col + dc)]; if (!ok(v)) continue;
        const nd = dist.get(u) + cost(v) + (dr < 0 ? 0.6 : 0);
        if (!dist.has(v) || nd < dist.get(v)) { dist.set(v, nd); prev.set(v, u); if (!open.includes(v)) open.push(v); }
      }
    }
    if (!goal) return null;
    let st = goal; while (prev.get(st) && prev.get(st) !== cur) st = prev.get(st);
    return st === cur ? null : st;
  },
  target(r, dt) {
    const p = r.pos, ai = r.ai;
    if (p.z < Z0 - ROWS * PG - 0.3) return { x: 0, z: this.finishZ - 4, near: 1 };
    const cur = this.tileNear(r);
    if (cur && cur.row === ROWS - 1 && this.tileUnder(r) === cur) return { x: cur.x * 0.5, z: this.finishZ - 4, near: 1 };
    const ok = (tl) => tl && tl.on && !tl.falling;
    // keep going to the chosen tile while it is still there
    if (!(ai.step && ok(ai.step) && !(this.tileUnder(r) === ai.step && Math.hypot(ai.step.x - p.x, ai.step.z - p.z) < 0.8))) { ai.step = this.plan(r, this.tileUnder(r) || (p.z > Z0 - 0.2 ? null : cur)); ai.waitT = 0; }
    if (!ai.step) return { x: p.x, z: p.z - 2, near: 0.5, noJump: true };
    // don't all pile onto the same untested tile: wait a moment if someone is already testing it
    if (!ai.step.foot && (ai.waitT += dt) < 1.6 && G.runners.some((o) => o !== r && !o.out && this.tileUnder(o) === ai.step)) return { x: p.x, z: p.z, stop: true };
    // an untested tile is scary: stop at the edge for a moment, then step on it slowly
    if (!ai.step.foot) {
      if (ai.hes !== ai.step) { ai.hes = ai.step; ai.hesT = rand(0.35, 1.3) * (1.2 - ai.skill * 0.5); }
      if ((ai.hesT -= dt) > 0 && this.tileUnder(r) && Math.hypot(ai.step.x - p.x, ai.step.z - p.z) < PG * 0.8) return { x: p.x, z: p.z, stop: true };
      return { x: ai.step.x, z: ai.step.z, near: 0.35, noJump: true, speed: 0.5 };
    }
    return { x: ai.step.x, z: ai.step.z, near: 0.35, noJump: true, speed: 0.8 };
  },
};

Object.assign(MODES, { memory, path });
MODE_LIST.push(memory, path);
