// Four more party modes: Flying Chairs, Treasure Island, Moving Maze and Capture the Flag.
// They register themselves into MODES / MODE_LIST when this module loads (like party.js).
import { THREE, CANNON, G, V, PI, rand, pick, clamp, world, place, fx, sfx, toast, G_STATIC, G_RUNNER, G_BALL, G_PROJ, matGround } from './core.js';
import { t } from './i18n.js';
import { Level } from './level.js';
import { MODES, MODE_LIST } from './modes.js';
import { tileGrid } from './party.js';

const PAD_COLS = [0xff5a6e, 0xffb02e, 0xffd23f, 0x4be37a, 0x3d8bff, 0xa78bfa, 0xff7ac0, 0x5ce1e6];
const tintObj = (o, hex) => o.traverse((m) => { if (m.isMesh) { m.material = m.material.clone(); m.material.color.set(hex); } });

// ======================================================================= FLYING CHAIRS (musical chairs)
// Run around while the music plays. When it stops, floating chairs light up: one fewer than the players left.
// A few seconds later the whole floor drops, and everyone without a chair falls.
const chairs = {
  id: 'chairs', name: t('Flying Chairs'), short: t('Chairs'), kind: 'survival', icon: 'hex',
  desc: t('Run while the music plays. When it stops, jump on a chair! Then the floor drops and everyone without a chair falls'), weapons: t('Push + Grab'),
  build() {
    const L = new Level({ killY: -12 }); G.level = L;
    const cells = [], N = 10;
    for (let x = -N; x <= N; x++) for (let z = -N; z <= N; z++) if (Math.hypot(x, z) < N + 0.4) cells.push({ x: x * 2, z: z * 2, color: (x + z) & 1 ? 0xffe9a8 : 0xbfe8ff });
    this.g = tileGrid(L, 'Cube_Grass_Single', cells, 1, 0);
    // the chairs: floating hexagon pads on two rings
    this.pads = [];
    const slots = []; for (let k = 0; k < 10; k++) { const a = (k / 10) * PI * 2; slots.push([Math.cos(a) * 11, Math.sin(a) * 11]); }
    for (let k = 0; k < 6; k++) { const a = (k / 6) * PI * 2 + 0.5; slots.push([Math.cos(a) * 5, Math.sin(a) * 5]); }
    slots.forEach(([x, z], k) => {
      const o = place('k/block-snow-low-hexagon', x, -0.9, z, 2.1, 0, L.root); tintObj(o, PAD_COLS[k % PAD_COLS.length]); o.visible = false;
      const b = new CANNON.Body({ type: CANNON.Body.STATIC, material: matGround, collisionFilterGroup: G_STATIC, collisionFilterMask: G_RUNNER | G_BALL | G_PROJ });
      b.addShape(new CANNON.Cylinder(1.32, 1.32, 1.05, 6)); b.position.set(x, -0.42, z);
      this.pads.push({ x, z, obj: o, body: b, on: false, who: 0 });
    });
    for (let k = 0; k < 14; k++) { const a = rand(0, PI * 2), d = rand(25, 40); L.model(pick(['Rock_1', 'Rock_2']), Math.cos(a) * d, -9, Math.sin(a) * d, rand(1.5, 3), rand(0, 6)); }
    L.scenery(70, -70, 40, { towers: [[-42, -20, 3], [46, 10, 3.4]] });
    this.phase = 'music'; this.pt = 4; this.t = 0; this.round = 0;
    this.fly = [[0, 30, 26, 0, -2, 0], [22, 10, 6, 0, 0, 0], [0, 9, 17, 0, 1, 0]];
  },
  spawn(i, n) { const a = (i / n) * PI * 2; return { x: Math.cos(a) * 14, y: 0.3, z: Math.sin(a) * 14, facing: Math.atan2(-Math.cos(a), -Math.sin(a)) }; },
  setPads(count) {
    for (const p of this.pads) { if (p.on) { world.removeBody(p.body); p.on = false; } p.obj.visible = false; p.who = 0; }
    const order = [...this.pads].sort(() => Math.random() - 0.5);
    for (const p of order.slice(0, count)) { p.on = true; p.obj.visible = true; world.addBody(p.body); fx.burst(V(p.x, 0.5, p.z), 0xffffff, 8, 4); }
    this.active = order.slice(0, count);
  },
  update(dt) {
    this.t += dt; this.pt -= dt;
    const alive = G.runners.filter((r) => !r.out).length;
    if (this.t > 200) { G.endRound(); return; }
    if (this.phase === 'music') {
      if (this.pt <= 0) { this.phase = 'stop'; this.pt = 3.4; this.round++; this.setPads(Math.max(1, alive - 1)); toast(t('The music stopped! Find a chair!'), 2.2); sfx.beep(); this.tick = 3; }
    } else if (this.phase === 'stop') {
      if (this.pt < this.tick) { this.tick--; sfx.tick(); }
      if (this.pt <= 0) {
        this.phase = 'drop'; this.pt = 3; sfx.crack();
        for (const tl of this.g.tiles) { tl.state = 2; tl.fallT = rand(0, 0.5); }
      }
    } else if (this.phase === 'drop') {
      for (const tl of this.g.tiles) {
        if (tl.state === 2) { tl.fallT -= dt; this.g.tint(tl, new THREE.Color(0xff5050)); this.g.set(tl, tl.y + Math.sin(G.t * 60) * 0.04); if (tl.fallT <= 0) { tl.state = 3; tl.dropV = 0; tl.dropY = tl.y; world.removeBody(tl.body); } }
        else if (tl.state === 3) { tl.dropV -= 24 * dt; tl.dropY += tl.dropV * dt; this.g.set(tl, tl.dropY); }
      }
      if (this.pt <= 0) {
        // the floor comes back, the chairs go away, and the music starts again
        for (const tl of this.g.tiles) { tl.state = 0; world.addBody(tl.body); this.g.set(tl, tl.y); this.g.tint(tl, tl.color); }
        for (const p of this.pads) { if (p.on) { world.removeBody(p.body); p.on = false; } p.obj.visible = false; }
        this.active = []; this.phase = 'music'; this.pt = rand(4.5, 8) - Math.min(2.5, this.round * 0.35); sfx.beep();
        toast(t('Music! Keep moving'), 1.6);
      }
    }
  },
  onFall(r) { G.eliminate(r); },
  hudInfo() { return { value: G.runners.filter((r) => !r.out).length, label: this.phase === 'music' ? t('Left · music is playing') : t('Left · find a chair!') }; },
  target(r, dt) {
    const p = r.pos, ai = r.ai; ai.wanderT = (ai.wanderT || 0) - dt;
    if (this.phase === 'stop' || this.phase === 'drop') {
      if (!ai.pad || !ai.pad.on || ai.padRound !== this.round) {
        const free = (this.active || []).map((q) => ({ q, d: Math.hypot(q.x - p.x, q.z - p.z) + q.who * 4 + rand(0, 3) })).sort((a, b) => a.d - b.d)[0];
        ai.pad = free ? free.q : null; ai.padRound = this.round; if (ai.pad) ai.pad.who++;
      }
      if (ai.pad) return { x: ai.pad.x, z: ai.pad.z, near: 0.25 };
      return { x: p.x, z: p.z, stop: true };
    }
    if (ai.wanderT <= 0 || !ai.wander) { const a = rand(0, PI * 2), d = rand(3, 13); ai.wander = { x: Math.cos(a) * d, z: Math.sin(a) * d }; ai.wanderT = rand(1, 2.2); }
    return { x: ai.wander.x, z: ai.wander.z, near: 0.8, avoidHoles: true };
  },
};

// ======================================================================= TREASURE ISLAND
// Chests pop up all over a sunny island. The first to open 5 chests finishes. A spinning arm in the middle keeps things lively.
const TREASURE_GOAL = 5;
const treasure = {
  id: 'treasure', name: t('Treasure Island'), short: t('Treasure'), kind: 'race', icon: 'crown',
  desc: t('Chests pop up all over the island. Open 5 chests before the others! Watch out for the spinning arm'), weapons: t('Push + Freeze'),
  build() {
    const L = new Level({ killY: -9, pickupPool: [{ id: 'push', w: 1 }, { id: 'freeze', w: 1 }] }); G.level = L;
    const H = 22; this.H = H;
    L.floor(-H, H, H, -H); L.fence(-H, H, H, H); L.fence(-H, -H, H, -H); L.fence(-H, H, -H, -H); L.fence(H, H, H, -H);
    L.sweeper(0, 0, 0, 7.5, 1.0);
    for (const [x, z] of [[-13, -13], [13, 13], [-13, 13], [13, -13]]) { L.model('Cube_Crate', x, 0.5, z, 1.3); L.box(x, 0.6, z, 0.7, 0.6, 0.7); L.model('k/detail-parasol-a', x + 2.5, 0, z, 2.2, rand(0, 6)); }
    for (const [x, z] of [[0, 14], [0, -14], [14, 0], [-14, 0]]) L.spring(x, z, 0, 18);
    for (let k = 0; k < 6; k++) { const a = (k / 6) * PI * 2; L.pickup(Math.cos(a) * 9, 0, Math.sin(a) * 9); }
    L.scenery(60, -60, 34, { towers: [[-42, -10, 3], [44, 15, 3]] });
    this.chests = []; this.spawnT = 0;
    for (let k = 0; k < 9; k++) this.spawnChest();
    this.fly = [[0, 34, 30, 0, 0, 0], [24, 11, 2, 0, 1, 0], [0, 10, 24, 0, 0, 2]];
  },
  spawnChest() {
    const H = this.H; let x, z, tries = 0;
    do { x = rand(-H + 3, H - 3); z = rand(-H + 3, H - 3); tries++; } while ((Math.hypot(x, z) < 3 || this.chests.some((c) => Math.hypot(c.x - x, c.z - z) < 4)) && tries < 20);
    const o = place('k/crate-strong', x, 0, z, 1.5, rand(0, 6), G.level.root);
    const gem = place('k/jewel', x, 2.1, z, 1.6, 0, G.level.root);
    this.chests.push({ obj: o, gem, x, z, t: 0 });
  },
  spawn(i, n) { const a = (i / n) * PI * 2 + 0.4; return { x: Math.cos(a) * 17, y: 0, z: Math.sin(a) * 17, facing: Math.atan2(-Math.cos(a), -Math.sin(a)) }; },
  update(dt) {
    this.spawnT -= dt;
    if (this.spawnT <= 0 && this.chests.length < 10) { this.spawnT = 1.4; this.spawnChest(); }
    for (let i = this.chests.length - 1; i >= 0; i--) {
      const c = this.chests[i]; c.t += dt; c.gem.rotation.y += dt * 3; c.gem.position.y = 2.1 + Math.sin(G.t * 3 + c.x) * 0.2;
      for (const r of G.runners) {
        if (r.out || r.finished || r.busy) continue;
        if (Math.hypot(r.pos.x - c.x, r.pos.z - c.z) < 1.5 && Math.abs(r.pos.y - 0) < 1.8) {
          r.chests = (r.chests || 0) + 1; fx.burst(V(c.x, 1.2, c.z), 0xffd23f, 16, 6); fx.confetti?.(V(c.x, 1.5, c.z), 18);
          if (r.isPlayer) { sfx.coin(); toast(t('Chest {n} of {m}!', { n: r.chests, m: TREASURE_GOAL }), 1.2); } else if (Math.hypot(G.player.pos.x - c.x, G.player.pos.z - c.z) < 12) sfx.star();
          c.obj.removeFromParent(); c.gem.removeFromParent(); this.chests.splice(i, 1);
          if (r.chests >= TREASURE_GOAL) G.finish(r);
          break;
        }
      }
    }
  },
  onFall(r) { r.reset(rand(-8, 8), 2, rand(-8, 8), rand(0, 6)); },
  target(r, dt) {
    const p = r.pos, ai = r.ai; ai.wanderT = (ai.wanderT || 0) - dt;
    if (!ai.chest || !this.chests.includes(ai.chest) || ai.wanderT <= 0) {
      let best = null, bd = 1e9; for (const c of this.chests) { const d = Math.hypot(c.x - p.x, c.z - p.z) + rand(0, 6) + (Math.hypot(c.x, c.z) < 9 ? 5 : 0); if (d < bd) { bd = d; best = c; } }
      ai.chest = best; ai.wanderT = rand(2, 4);
    }
    if (!ai.chest) return { x: 0, z: 10 };
    return { x: ai.chest.x, z: ai.chest.z, near: 0.5 };
  },
  progress(r) { return clamp((r.chests || 0) / TREASURE_GOAL, 0, 1); },
};

// ======================================================================= MOVING MAZE
// Three floors, each one higher and harder than the one before, joined by ramps.
// 1 (on the ground): rows of walls slide left and right; slip through the gaps. Then double rows sliding opposite ways.
// 2 (up the first ramp): long walls that slide wide, a zig-zag, and walls that pop up out of the floor and sink again.
// 3 (up the second ramp): the same, faster and narrower. The finish line is at the top.
const MZ = { W1: 12, W2: 11, W3: 10, R0: -84, R1: -96, R2: -204, R3: -216, Y2: 3, Y3: 6, FZ: -282 };
const mazeY = (z) => (z > MZ.R0 ? 0 : z > MZ.R1 ? MZ.Y2 * (MZ.R0 - z) / (MZ.R0 - MZ.R1) : z > MZ.R2 ? MZ.Y2 : z > MZ.R3 ? MZ.Y2 + (MZ.Y3 - MZ.Y2) * (MZ.R2 - z) / (MZ.R2 - MZ.R3) : MZ.Y3);
// a padded wall: candy stripes, a soft white top
const wallTex = {};
function stripeTex(hex) {
  if (wallTex[hex]) return wallTex[hex];
  const c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d'), col = new THREE.Color(hex);
  g.fillStyle = '#' + col.getHexString(); g.fillRect(0, 0, 64, 64);
  g.fillStyle = '#' + col.clone().lerp(new THREE.Color(0xffffff), 0.35).getHexString();
  for (let k = -64; k < 128; k += 32) { g.beginPath(); g.moveTo(k, 0); g.lineTo(k + 16, 0); g.lineTo(k + 16 - 64, 64); g.lineTo(k - 64, 64); g.closePath(); g.fill(); }
  const tx = new THREE.CanvasTexture(c); tx.colorSpace = THREE.SRGBColorSpace; tx.wrapS = tx.wrapT = THREE.RepeatWrapping; tx.anisotropy = 4;
  return (wallTex[hex] = tx);
}
const capMat = new THREE.MeshStandardMaterial({ color: 0xfff6ea, roughness: 0.5 });
const POP_AMP = 1.35;   // a pop-up wall goes from just under the floor to 2.6 m above it
const maze = {
  id: 'maze', name: t('Moving Maze'), short: t('Maze'), kind: 'race', icon: 'flag',
  desc: t('Walls slide left and right and pop up from the floor. Wait for a gap, slip through, and climb to the finish line'), weapons: t('Freeze + Push'),
  build() {
    const L = new Level({ killY: -12, pickupPool: [{ id: 'freeze', w: 1 }, { id: 'push', w: 1 }] }); G.level = L;
    const { W1, W2, W3, Y2, Y3, FZ } = MZ;
    // a striped ramp, with invisible walls along its sides
    const ramp = (z0, z1, y0, y1, W) => {
      const len = z0 - z1, ang = Math.atan2(y1 - y0, len), rl = Math.hypot(len, y1 - y0) / 2, zc = (z0 + z1) / 2, yc = (y0 + y1) / 2;
      const b = L.box(0, yc - 0.5 * Math.cos(ang), zc, W, 0.5, rl + 0.05); b.quaternion.setFromEuler(ang, 0, 0);
      const tx = stripeTex(0xffb02e).clone(); tx.repeat.set(8, 4); tx.needsUpdate = true;
      const m = new THREE.Mesh(new THREE.BoxGeometry(W * 2, 1, rl * 2 + 0.1), new THREE.MeshStandardMaterial({ map: tx, roughness: 0.7 }));
      m.position.copy(b.position); m.quaternion.copy(b.quaternion); m.receiveShadow = true; L.root.add(m);
      for (const sd of [-1, 1]) L.box(sd * (W + 0.3), yc + 0.6, zc, 0.3, (y1 - y0) / 2 + 1.6, len / 2);
    };
    L.floor(-W1, W1, 14, MZ.R0); L.rails(-W1, W1, 14, MZ.R0);
    ramp(MZ.R0, MZ.R1, 0, Y2, W1);
    L.floor(-W2, W2, MZ.R1, MZ.R2, Y2); L.rails(-W2, W2, MZ.R1, MZ.R2, Y2);
    ramp(MZ.R2, MZ.R3, Y2, Y3, W2);
    L.floor(-W3, W3, MZ.R3, FZ - 16, Y3); L.rails(-W3, W3, MZ.R3, FZ - 16, Y3);
    this.rows = [];
    // a row of walls at z on a floor at height y, W wide. Each wall slides (amp, sp, ph) or, with pop, goes up and down.
    const row = (z, y, W, segs) => {
      const r = { z, y, W, segs: [] }, ri = this.rows.length;
      for (const sg of segs) {
        const hw = sg.hw, grp = new THREE.Group(), col = PAD_COLS[(ri * 3 + r.segs.length) % PAD_COLS.length];
        const tx = stripeTex(col).clone(); tx.repeat.set(hw / 1.3, 1); tx.needsUpdate = true;
        const mesh = new THREE.Mesh(new THREE.BoxGeometry(hw * 2, 2.6, 1.0), new THREE.MeshStandardMaterial({ map: tx, roughness: 0.55 }));
        mesh.position.y = 0.35; mesh.castShadow = true; mesh.receiveShadow = true; grp.add(mesh);
        const cap = new THREE.Mesh(new THREE.BoxGeometry(hw * 2 + 0.16, 0.3, 1.16), capMat); cap.position.y = 0.35 + 1.38; cap.castShadow = true; grp.add(cap);
        L.root.add(grp);
        // (the level moves a 'y' mover's body to m.y - 0.35 + offset)
        const mid = sg.pop ? y - 0.05 : y + 1.3, amp = sg.pop ? POP_AMP : sg.amp;
        const body = L.kin(new CANNON.Box(new CANNON.Vec3(hw, 1.3, 0.5)), sg.x, sg.pop ? mid + Math.sin(sg.ph) * amp : mid, z, 'mover');
        const m = { obj: grp, body, x: sg.x, y: sg.pop ? mid + 0.35 : mid, z, hw, pop: !!sg.pop, floorY: y, axis: sg.pop ? 'y' : 'x', amp, sp: sg.sp, ph: sg.ph };
        L.movers.push(m); r.segs.push(m);
      }
      this.rows.push(r);
    };
    // The sliding walls in a row all move at the same speed, a little out of step, so the gaps between them open and
    // close but the walls never run into each other or out through the fences.
    // floor 1: rows of three walls, then double rows sliding opposite ways
    [-10, -22, -34, -46].forEach((z, ri) => row(z, 0, W1, [-7.6, 0, 7.6].map((x, k) => ({ x, hw: 3.0, amp: 1.4, ph: ri * 1.3 + k * 1.4, sp: (0.9 + ri * 0.12) * (ri % 2 ? -1 : 1) }))));
    [[-58, 0], [-72, 1.7]].forEach(([z, ph]) => {
      row(z, 0, W1, [-7.6, 0, 7.6].map((x, k) => ({ x, hw: 2.8, amp: 1.6, ph: ph + k * 1.2, sp: 1.3 })));
      row(z - 3.6, 0, W1, [-7.6, 0, 7.6].map((x, k) => ({ x, hw: 2.8, amp: 1.6, ph: ph + 1.5 + k * 1.2, sp: -1.3 })));
    });
    const pops = (z, y, W, sp, ph0) => { const hw = W / 4; row(z, y, W, [-3, -1, 1, 3].map((k, i) => ({ x: k * hw, hw, pop: true, sp, ph: ph0 + [0, 2, 1, 3][i] * PI / 2 }))); };
    // floor 2: one long wall sliding wide (only one side is open at a time), a zig-zag, pop-up walls
    row(-108, Y2, W2, [{ x: 0, hw: 7.5, amp: 3.5, ph: 0, sp: 0.9 }]);
    row(-122, Y2, W2, [{ x: 0, hw: 7.5, amp: 3.5, ph: 1, sp: -1.0 }]);
    row(-136, Y2, W2, [{ x: 0, hw: 6.5, amp: 4.5, ph: 0, sp: 1.1 }]); row(-139.6, Y2, W2, [{ x: 0, hw: 6.5, amp: 4.5, ph: PI, sp: 1.1 }]);
    pops(-152, Y2, W2, 1.2, 0);
    [-164, -176].forEach((z, ri) => row(z, Y2, W2, [-7, 0, 7].map((x, k) => ({ x, hw: 2.6, amp: 1.4, ph: ri * 0.8 + k * 1.4, sp: 1.6 * (ri % 2 ? -1 : 1) }))));
    pops(-190, Y2, W2, 1.35, 1);
    // floor 3: faster and narrower
    pops(-228, Y3, W3, 1.5, 0.4);
    row(-240, Y3, W3, [-6.6, 0, 6.6].map((x, k) => ({ x, hw: 2.4, amp: 1.0, ph: k * 1.6, sp: 1.8 })));
    pops(-252, Y3, W3, 1.7, 2);
    row(-264, Y3, W3, [{ x: 0, hw: 6, amp: 4, ph: 0.5, sp: 1.6 }]); row(-267.6, Y3, W3, [{ x: 0, hw: 6, amp: 4, ph: 0.5 + PI, sp: 1.6 }]);
    for (const x of [-5, 0, 5]) L.speedPad(x, -274, Y3, 0, -1);
    L.pickup(0, 0, 4); L.pickup(0, 0, -40); L.pickup(0, Y2, -146); L.pickup(0, Y2, -184); L.pickup(0, Y3, -234);
    for (let z = 6; z > -80; z -= 5) L.coin(Math.sin(z * 0.4) * 5, 1, z);
    for (let z = -100; z > -276; z -= 5) if (z > -200 || z < -220) L.coin(Math.sin(z * 0.3) * 6, mazeY(z) + 1, z);
    L.finishGate(FZ, Y3, 20);
    this.finishZ = FZ;
    L.scenery(30, -320, 32, { towers: [[-40, -60, 3], [44, -20, 3], [-42, -180, 3.4], [46, -250, 3.4]] });
    this.fly = [[0, 40, -320, 0, 6, -260], [24, 22, -150, 0, 3, -170], [-18, 14, -60, 0, 0, -80], [0, 9, 20, 0, 1, 4]];
  },
  spawn(i) { const row = Math.floor(i / 5), col = i % 5; return { x: -6 + col * 3, y: 0, z: 10 - row * 2.2, facing: PI }; },
  update() {
    for (const r of G.runners) {
      if (r.out || r.finished) continue;
      if (r.grounded && (r.bestZ == null || r.pos.z < r.bestZ)) r.bestZ = r.pos.z;
      if (r.pos.z < this.finishZ && r.pos.y > MZ.Y3 - 2) G.finish(r);
    }
  },
  onFall(r) { const z = (r.bestZ ?? 10) + 3; r.reset(rand(-4, 4), mazeY(z) + 2, z, PI); },
  segX(m) { return m.x + Math.sin(G.t * m.sp + m.ph) * m.amp; },
  // how high a pop-up wall's top is over its floor, now or a little later
  popTop(m, dt = 0) { return 1.25 + Math.sin((G.t + dt) * m.sp + m.ph) * m.amp; },
  target(r) {
    const p = r.pos, ai = r.ai;
    // the next row still ahead of us
    const row = this.rows.find((rw) => rw.z < p.z - 0.4);
    if (!row) return { x: 0, z: this.finishZ - 8, near: 1 };
    const W = row.W, gaps = [];
    if (row.segs[0].pop) {
      // a pop-up wall that is down (and stays down while we run through) is a way through
      for (const m of row.segs) if (this.popTop(m) < 0.5 && this.popTop(m, 0.45) < 0.8) gaps.push([m.x - m.hw + 0.3, m.x + m.hw - 0.3]);
    } else {
      const segs = row.segs.map((m) => [this.segX(m), m.hw]).sort((a, b) => a[0] - b[0]);
      let lo = -W + 0.6;
      for (const [x, hw] of segs) { gaps.push([lo, x - hw]); lo = x + hw; }
      gaps.push([lo, W - 0.6]);
    }
    let best = null, bs = 1e9;
    for (const [a, b] of gaps) { if (b - a < 2.3) continue; const c = (a + b) / 2, s = Math.abs(c - p.x) + (ai.skill < 0.85 ? rand(0, 2) : 0); if (s < bs) { bs = s; best = c; } }
    if (best == null) return p.z > row.z + 3.6 ? { x: p.x, z: row.z + 3.2, near: 0.5 } : { x: p.x, z: p.z, stop: true };
    const dz = p.z - row.z;
    if (dz < 2.5 || Math.abs(best - p.x) < 1.0) return { x: best, z: row.z - 4, near: 0.4 };
    return { x: best, z: Math.max(row.z + 2.6, p.z - 2), near: 0.6 };
  },
  progress(r) { return clamp((12 - r.pos.z) / (12 - this.finishZ), 0, 1); },
};

// ======================================================================= CAPTURE THE FLAG
// Two teams. Grab the other team's flag and run it back to your own base. Get hit and you drop it.
const flag = {
  id: 'flag', name: t('Capture the Flag'), short: t('Flags'), kind: 'team', team: true, icon: 'flag',
  desc: t('Steal the other team\'s flag and bring it home. Get hit and you drop it. Most captures in 100 seconds wins'), weapons: t('Push + Freeze'),
  build() {
    const L = new Level({ killY: -12, pickupPool: [{ id: 'push', w: 1 }, { id: 'freeze', w: 1 }] }); G.level = L;
    const HX = 16, HZ = 30; this.HZ = HZ;
    L.floor(-HX, HX, HZ, -HZ); L.fence(-HX, HZ, HX, HZ); L.fence(-HX, -HZ, HX, -HZ); L.fence(-HX, HZ, -HX, -HZ); L.fence(HX, HZ, HX, -HZ);
    // team bases: a coloured pad in front of each goal
    const padRed = L.model('k/block-snow-low-hexagon', 0, -0.4, HZ - 6, 5.5); tintObj(padRed, 0xff5a6e);
    const padBlue = L.model('k/block-snow-low-hexagon', 0, -0.4, -HZ + 6, 5.5); tintObj(padBlue, 0x4a8cff);
    // banner towers stand inside the arena at the corners of each base (and are solid)
    const tower = (name, x0, z0, ry) => { const o = L.model(name, 0, 0, 0, 3.4, ry); const bb = new THREE.Box3().setFromObject(o), c = bb.getCenter(new THREE.Vector3()); o.position.x += x0 - c.x; o.position.z += z0 - c.z; L.solidFor(o); return o; };
    for (const sx of [-1, 1]) { tower('k/bannerTowerRed', sx * 9.5, HZ - 9, PI); tower('k/bannerTowerGreen', sx * 9.5, -HZ + 9, 0); }
    // cover and fun in the middle
    for (const [x, z] of [[-8, 6], [8, -6], [-8, -6], [8, 6]]) { L.model('Cube_Crate', x, 0.5, z, 1.4); L.box(x, 0.6, z, 0.75, 0.6, 0.75); }
    L.sweeper(0, 0, 0, 5.2, 0.9);
    for (const [x, z] of [[-12, 0], [12, 0]]) L.bouncer(x, z, 0, -Math.sign(x) * 7, 0, 15);
    for (const [x, z] of [[0, 14], [0, -14]]) L.pickup(x, 0, z);
    L.scenery(46, -46, 30, { towers: [[-38, -10, 3], [38, 15, 3]] });
    this.home = { red: { x: 0, z: HZ - 6 }, blue: { x: 0, z: -HZ + 6 } };
    // glowing base zones on the floor
    for (const k of ['red', 'blue']) {
      const col = k === 'red' ? 0xff5a6e : 0x4a8cff, h = this.home[k];
      const disc = new THREE.Mesh(new THREE.CircleGeometry(4.3, 40), new THREE.MeshBasicMaterial({ color: col, transparent: true, opacity: 0.28, depthWrite: false })); disc.rotation.x = -PI / 2; disc.position.set(h.x, 0.07, h.z);
      const ring = new THREE.Mesh(new THREE.RingGeometry(3.9, 4.4, 48), new THREE.MeshBasicMaterial({ color: col, transparent: true, opacity: 0.85, depthWrite: false, side: THREE.DoubleSide })); ring.rotation.x = -PI / 2; ring.position.set(h.x, 0.08, h.z);
      L.root.add(disc, ring); L.updaters.push((dt, tt) => { ring.scale.setScalar(1 + Math.sin(tt * 3 + (k === 'red' ? 0 : 2)) * 0.03); });
    }
    this.score = { red: 0, blue: 0 }; this.time = 100;
    // each team's flag (the one a team defends): red's flag sits in red's base
    this.flags = {};
    for (const k of ['red', 'blue']) {
      const grp = new THREE.Group(); L.root.add(grp);
      const o = place(k === 'red' ? 'k/flag-large-red' : 'k/flag-large-blue', 0, 0, 0, 6.2, 0, grp);
      // a tall beam of light so everybody can see where each flag is
      const beam = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.55, 18, 14, 1, true), new THREE.MeshBasicMaterial({ color: k === 'red' ? 0xff5a6e : 0x4a8cff, transparent: true, opacity: 0.3, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide })); beam.position.y = 9; grp.add(beam);
      grp.position.set(this.home[k].x, 0, this.home[k].z);
      this.flags[k] = { obj: grp, team: k, state: 'home', x: this.home[k].x, z: this.home[k].z, y: 0, carrier: null, idle: 0 };
    }
    this.fly = [[0, 36, 38, 0, 0, 0], [26, 11, 0, 0, 1, 0], [0, 10, 36, 0, 0, 14]];
  },
  teamOf(i) { return i % 2 ? 'blue' : 'red'; },
  spawn(i, n) { const team = i % 2 ? 'blue' : 'red', k = Math.floor(i / 2); return { x: -7 + k * 3.5, y: 0, z: team === 'red' ? this.HZ - 3 : -this.HZ + 3, facing: team === 'red' ? PI : 0 }; },
  enemy(k) { return k === 'red' ? 'blue' : 'red'; },
  drop(r) {
    const f = r.carrying; if (!f) return; r.carrying = null; f.carrier = null; f.state = 'dropped'; f.x = r.pos.x; f.z = r.pos.z; f.y = Math.max(0, r.pos.y); f.idle = 0;
    if (r.isPlayer) toast(t('You dropped the flag!'), 1.4);
  },
  returnFlag(f) { f.state = 'home'; f.carrier = null; f.x = this.home[f.team].x; f.z = this.home[f.team].z; f.y = 0; f.idle = 0; sfx.beep(); },
  onHit(r) { this.drop(r); },
  onShot(r) { this.drop(r); },
  onFall(r) { this.drop(r); const h = this.home[r.team]; r.reset(h.x + rand(-6, 6), 0, h.z + (r.team === 'red' ? -4 : 4), r.team === 'red' ? PI : 0); },
  update(dt) {
    this.time -= dt;
    for (const k of ['red', 'blue']) {
      const f = this.flags[k];
      if (f.state === 'carried') { const c = f.carrier; if (!c || c.out) { f.state = 'dropped'; if (c) c.carrying = null; f.carrier = null; } else { f.obj.position.set(c.pos.x, c.pos.y + 1.1, c.pos.z); f.obj.rotation.y += dt * 4; continue; } }
      f.obj.position.set(f.x, f.y + (f.state === 'home' ? 0 : 0.1), f.z); f.obj.rotation.y = f.state === 'dropped' ? G.t * 2 : 0;
      if (f.state === 'dropped') { f.idle += dt; if (f.idle > 9) this.returnFlag(f); }
      for (const r of G.runners) {
        if (r.out || r.busy) continue;
        const d = Math.hypot(r.pos.x - f.x, r.pos.z - f.z); if (d > 1.7 || Math.abs(r.pos.y - f.y) > 2) continue;
        if (r.team !== f.team) {
          if (f.state !== 'carried' && !r.carrying) { f.state = 'carried'; f.carrier = r; r.carrying = f; sfx.star(); if (r.isPlayer) toast(t('You have the flag! Run home!'), 1.8); else if (r.team !== G.player.team) toast(t('They took your flag!'), 1.4); break; }
        } else if (f.state === 'dropped') { this.returnFlag(f); break; } // a teammate brings our flag back
      }
    }
    // scoring: carry the enemy flag into your own base
    for (const r of G.runners) {
      if (!r.carrying || r.out) continue;
      const h = this.home[r.team];
      if (Math.hypot(r.pos.x - h.x, r.pos.z - h.z) < 4.2) {
        const f = r.carrying; r.carrying = null; this.returnFlag(f); this.score[r.team]++; r.caps = (r.caps || 0) + 1;
        fx.confetti(V(h.x, 2, h.z), 80); fx.burst(V(h.x, 1.5, h.z), r.team === 'red' ? 0xff5a6e : 0x4a8cff, 22, 7); sfx.win();
        toast(r.isPlayer ? t('You captured the flag!') : t('{x} team scored!', { x: r.team === 'red' ? t('Red') : t('Blue') }), 1.8);
      }
    }
    if (this.time <= 0 || this.score.red >= 3 || this.score.blue >= 3) G.endRound();
  },
  target(r, dt) {
    const p = r.pos, ai = r.ai, me = r.team, foe = this.enemy(me);
    if (r.carrying) return { x: this.home[me].x, z: this.home[me].z, near: 1.2 };
    const mine = this.flags[me], theirs = this.flags[foe];
    // some bots stay near home as defenders; they chase whoever carries our flag
    if (ai.role == null) ai.role = Math.random() < 0.3 ? 'guard' : 'attack';
    if (mine.state === 'carried' && mine.carrier) return { x: mine.carrier.pos.x, z: mine.carrier.pos.z, near: 1.0 };
    if (mine.state === 'dropped') return { x: mine.x, z: mine.z, near: 0.6 };
    if (ai.role === 'guard') { ai.wanderT = (ai.wanderT || 0) - dt; if (ai.wanderT <= 0) { ai.g = { x: this.home[me].x + rand(-7, 7), z: this.home[me].z + (me === 'red' ? -rand(2, 8) : rand(2, 8)) }; ai.wanderT = rand(2, 4); } if (ai.g) return { x: ai.g.x, z: ai.g.z, near: 0.8 }; }
    return { x: theirs.state === 'carried' ? this.home[foe].x : theirs.x, z: theirs.state === 'carried' ? this.home[foe].z : theirs.z, near: 0.6 };
  },
  flagInfo() { const f = (k) => { const x = this.flags[k]; return { state: x.state, by: x.carrier ? (x.carrier.isPlayer ? t('You') : x.carrier.isPlayer2 ? t('Player 2') : x.carrier.name) : '' }; }; return { red: f('red'), blue: f('blue') }; },
  hud() { return { red: this.score.red, blue: this.score.blue, time: this.time }; },
  winners() { return this.score.red === this.score.blue ? (Math.random() < 0.5 ? 'red' : 'blue') : this.score.red > this.score.blue ? 'red' : 'blue'; },
};

Object.assign(MODES, { chairs, treasure, maze, flag });
MODE_LIST.push(chairs, treasure, maze, flag);
