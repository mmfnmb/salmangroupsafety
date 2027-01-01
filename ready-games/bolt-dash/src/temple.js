// Button Temple (co-op puzzles): three rooms, each shut by a gate that opens for good once all its buttons are
// pressed at the same time. Room 1: two crate buttons (carry the crates onto them). Room 2: two crate buttons and
// a foot button, but only one crate in the room: someone stands on the foot button and someone fetches a crate
// back from room 1. Room 3: a heavy block that only moves when two or more push it together, onto the big
// button. Then everyone to the trophy before the time runs out.
import { THREE, CANNON, G, V, PI, rand, clamp, fx, sfx, toast } from './core.js';
import { t } from './i18n.js';
import { Level } from './level.js';
import { MODES, MODE_LIST } from './modes.js';

const std = (c, o = {}) => new THREE.MeshStandardMaterial({ color: c, roughness: 0.55, ...o });
const live = () => G.runners.filter((r) => !r.out);
const HW = 8; // half width of the rooms
const WALLS = [-14, -36, -58, -80]; // a wall with a gate at each of these z
const END = -94, LAST = WALLS.length; // the trophy room is the last one
const ROOMS = [10, ...WALLS].map((z0, i) => ({ z0, z1: WALLS[i] ?? END }));
const roomOf = (z) => { let k = 0; while (k < WALLS.length && z <= WALLS[k]) k++; return k; };
const COLS = [[0xff4a6e, '#ff4a6e', '▲'], [0x3d8bff, '#3d8bff', '●'], [0xffd23f, '#ffd23f', '■'], [0x36e0a8, '#36e0a8', '★']];

const temple = {
  id: 'temple', name: t('Button Temple'), short: t('Co-op'), kind: 'survival', coop: true, icon: 'star', camDist: 7.2, camPitch: 0.55,
  noItems: true, noLift: true, noAbilities: true, noPush: true, noDive: true,
  desc: t('Work together! Carry crates onto the buttons to open each gate. The heavy block needs two of you pushing at once. Everyone to the trophy!'),
  weapons: t('Co-op · Crates and buttons'),
  starsFor(r, won) { return !won ? 0 : this.time > 90 ? 3 : this.time > 40 ? 2 : 1; },
  build() {
    const L = new Level({ killY: -10 }); G.level = L; this.L = L;
    L.floor(-HW, HW, 10, END, 0, { model: 'Cube_Bricks' });
    L.fence(-HW, 10, -HW, END); L.fence(HW, 10, HW, END); L.fence(-HW, 10, HW, 10); L.fence(-HW, END, HW, END);
    const wallM = std(0xd9cdfa), trimM = std(0x8a6ad8), colM = std(0xf3ecff);
    // columns along the sides
    for (let z = 6; z > END + 2; z -= 8) for (const sx of [-1, 1]) { const c = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.55, 4.4, 14), colM); c.position.set(sx * (HW + 1.2), 2.2, z); c.castShadow = true; L.root.add(c); const cap = new THREE.Mesh(new THREE.BoxGeometry(1.3, 0.35, 1.3), trimM); cap.position.set(sx * (HW + 1.2), 4.5, z); L.root.add(cap); }
    // the walls with their gates (a gate is a moving block: it sinks into the floor when the room is solved)
    this.gates = WALLS.map((z, k) => {
      for (const s of [-1, 1]) { const w = HW - 1.8, cx = s * (1.8 + w / 2);
        const m = new THREE.Mesh(new THREE.BoxGeometry(w, 3.2, 1), wallM); m.position.set(cx, 1.6, z); m.castShadow = m.receiveShadow = true; L.root.add(m);
        const tr = new THREE.Mesh(new THREE.BoxGeometry(w + 0.2, 0.35, 1.2), trimM); tr.position.set(cx, 3.3, z); L.root.add(tr);
        L.box(cx, 1.6, z, w / 2, 1.6, 0.5); }
      const arch = new THREE.Mesh(new THREE.BoxGeometry(3.8, 0.6, 1.3), trimM); arch.position.set(0, 3.5, z); L.root.add(arch);
      const g = new THREE.Group(); g.position.set(0, 1.5, z); L.root.add(g);
      const door = new THREE.Mesh(new THREE.BoxGeometry(3.6, 3, 0.7), std(0xff8a3d)); door.castShadow = true; g.add(door);
      for (let i = 0; i < 3; i++) { const st = new THREE.Mesh(new THREE.BoxGeometry(3.62, 0.3, 0.72), std(0xffd23f)); st.position.y = -1 + i; g.add(st); }
      const body = L.kin(new CANNON.Box(new CANNON.Vec3(1.8, 1.5, 0.35)), 0, 1.5, z, 'mover');
      return { z, k, g, body, lamps: [], open: false, y: 1.5 };
    });
    // buttons: 'crate' ones need a crate on them, 'foot' ones someone standing on them, 'block' the heavy block
    const mk = (x, z, type, r = 1.05) => { const c = new THREE.Mesh(new THREE.CylinderGeometry(r, r * 1.08, 0.18, 30), std(0xff4a6e, { emissive: 0xff4a6e, emissiveIntensity: 0.2 })); c.position.set(x, 0.09, z); c.receiveShadow = true; L.root.add(c);
      const ring = new THREE.Mesh(new THREE.TorusGeometry(r + 0.12, 0.07, 6, 30), std(0xffffff)); ring.rotation.x = -PI / 2; ring.position.set(x, 0.12, z); L.root.add(ring);
      const ic = new THREE.Mesh(new THREE.PlaneGeometry(r * 1.5, r * 1.5), new THREE.MeshBasicMaterial({ map: iconTex(type === 'color' ? 'c' + Math.round((x + 5.4) / 3.6) : type), transparent: true, depthWrite: false })); ic.rotation.x = -PI / 2; ic.position.set(x, 0.2, z); ic.renderOrder = 2; L.root.add(ic);
      return { x, z, r, type, mesh: c, icon: ic, on: false, crate: null, heavy: false, k: roomOf(z) }; };
    this.plates = [
      [mk(-4.2, -9, 'crate'), mk(4.2, -9, 'crate')],
      [mk(-5, -31, 'crate'), mk(0, -24, 'foot'), mk(5, -31, 'crate')],
      [mk(-4, -54, 'block', 1.6), mk(4, -54, 'block', 1.6)],
      [0, 1, 2, 3].map((i) => Object.assign(mk(-5.4 + i * 3.6, -70, 'color'), { col: i, lit: false })),
    ];
    // the colour room: step on the buttons in the order shown on the wall (a wrong one starts it again)
    this.seq = [0, 1, 2, 3].sort(() => Math.random() - 0.5); this.step = 0;
    { const c = document.createElement('canvas'); c.width = 512; c.height = 160; const g = c.getContext('2d');
      g.fillStyle = '#3a2d6b'; g.beginPath(); g.roundRect(4, 4, 504, 152, 30); g.fill(); g.lineWidth = 8; g.strokeStyle = '#ffd23f'; g.stroke();
      this.seq.forEach((ci, i) => { const x = 74 + i * 121; g.fillStyle = COLS[ci][1]; g.beginPath(); g.arc(x, 80, 44, 0, PI * 2); g.fill(); g.lineWidth = 6; g.strokeStyle = '#fff'; g.stroke();
        g.fillStyle = '#fff'; g.font = 'bold 40px system-ui, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(COLS[ci][2], x, 82);
        if (i < 3) { g.fillStyle = '#fff'; g.beginPath(); g.moveTo(x + 50, 70); g.lineTo(x + 66, 80); g.lineTo(x + 50, 90); g.fill(); } });
      const tx = new THREE.CanvasTexture(c); tx.colorSpace = THREE.SRGBColorSpace;
      const sign = new THREE.Mesh(new THREE.PlaneGeometry(6.4, 2), new THREE.MeshBasicMaterial({ map: tx, toneMapped: false })); sign.position.set(0, 5.1, WALLS[3] + 0.7); L.root.add(sign);
      const post = new THREE.Mesh(new THREE.BoxGeometry(6.8, 2.4, 0.3), std(0x8a6ad8)); post.position.set(0, 5.1, WALLS[3] + 0.5); L.root.add(post); }
    // a lamp over each gate for each of its buttons
    this.gates.forEach((g, k) => { const n = this.plates[k].length; for (let i = 0; i < n; i++) { const l = new THREE.Mesh(new THREE.SphereGeometry(0.22, 12, 8), new THREE.MeshStandardMaterial({ color: 0x553355, emissive: 0x000000 })); l.position.set((i - (n - 1) / 2) * 0.7, 4.15, g.z + 0.66); L.root.add(l); g.lamps.push(l); } });
    // light crates you carry: two in the first room, only one in the second (bring one back from the first!)
    this.crates = [[-6.3, 8], [6.3, 8], [-6.3, -17]].map(([x, z]) => { const o = L.model('k/crate', x, 0, z, 1.1, rand(0, 3)); return { obj: o, x, z, by: null, plate: null, free: 0 }; });
    // a few low blocks in the first rooms to walk around
    for (const [x, z] of [[-2.5, 1], [2.5, 1], [0, -19.5], [-3.2, -27], [3.2, -27], [-5.2, 6.2], [-4.2, 6.2], [5.2, 6.2], [4.2, 6.2], [-4.5, -15.5]]) { L.model('Cube_Bricks', x, 0, z, 1); L.box(x, 0.5, z, 0.5, 0.5, 0.5); }
    // two heavy blocks, one in each lane (each moves only along its lane, when 2+ push it together)
    this.heavies = [-4, 4].map((x, i) => {
      const hb = new THREE.Group(); hb.position.set(x, 1.1, -41); L.root.add(hb);
      const hm = new THREE.Mesh(new THREE.BoxGeometry(2.2, 2.2, 2.2), std(i ? 0x7bb8a8 : 0x8a7bb8, { roughness: 0.8 })); hm.castShadow = hm.receiveShadow = true; hb.add(hm);
      for (const b of [1.11, -1.11]) { const f = new THREE.Mesh(new THREE.PlaneGeometry(1.4, 1.4), new THREE.MeshBasicMaterial({ map: iconTex('block'), transparent: true })); f.position.set(0, 0, b); if (b < 0) f.rotation.y = PI; hb.add(f); }
      return { g: hb, x, z: -41, body: L.kin(new CANNON.Box(new CANNON.Vec3(1.1, 1.1, 1.1)), x, 1.1, -41, 'mover'), wob: 0, plate: this.plates[2][i] };
    });
    this.hintT = 0;
    // a low wall between the lanes, so each block keeps to its own
    { const m = new THREE.Mesh(new THREE.BoxGeometry(0.6, 0.9, 12), trimM); m.position.set(0, 0.45, -47); m.castShadow = true; L.root.add(m); L.box(0, 0.45, -47, 0.3, 0.45, 6); }
    // the trophy at the end
    this.trophy = L.model('k/trophy', 0, 0, END + 6, 3);
    this.goal = new THREE.Mesh(new THREE.RingGeometry(3.6, 4.1, 40), new THREE.MeshBasicMaterial({ color: 0x36e0a8, transparent: true, opacity: 0.7, side: THREE.DoubleSide, depthWrite: false })); this.goal.rotation.x = -PI / 2; this.goal.position.set(0, 0.06, END + 7); L.root.add(this.goal);
    L.scenery(20, END - 20, 30);
    this.time = 150; this.t = 0; this.won = false; this.lost = false; this.endT = 0; this.solved = 0; this.over = false; this.roomT = 0; this.hinted = {};
    this.fly = [[0, 30, 18, 0, 0, -36], [-6, 8, -84, 0, 1, -66], [0, 7, 17, 0, 1, 0]];
  },
  spawn(i) { const a = i % 4, b = Math.floor(i / 4); return { x: -4.5 + a * 3, y: 0, z: 5 - b * 2, facing: PI }; },
  goalText() { return t('Open all four gates and get everyone to the trophy'); },
  resultText() { return this.won ? t('Temple solved with {s}s left!', { s: Math.ceil(this.time) }) : t('The time ran out'); },
  hudInfo() { return { value: Math.max(0, Math.ceil(this.time)), label: t('Seconds left · gates open: {n} of {m}', { n: this.solved, m: WALLS.length }) }; },
  survivors() { return this.won ? [...G.runners] : []; },
  work() { return this.gates.findIndex((g) => !g.open); }, // the room the team is working on (-1: all open)
  putDown(r) {
    const c = r.crate; if (!c) return; r.crate = null; r.carrying = false; c.by = null; c.free = 0.5;
    const fx_ = Math.sin(r.facing), fz = Math.cos(r.facing); let x = r.pos.x + fx_ * 1.3, z = r.pos.z + fz * 1.3;
    // close to a free crate button: it goes right on it
    const pl = this.plates.flat().find((p) => p.type === 'crate' && !p.crate && Math.hypot(p.x - x, p.z - z) < 1.7);
    if (pl) { x = pl.x; z = pl.z; pl.crate = c; c.plate = pl; sfx.pickup(); fx.burst(V(x, 0.5, z), 0x36e0a8, 10, 3); } else sfx.land();
    x = clamp(x, -HW + 0.8, HW - 0.8); const rm = ROOMS[roomOf(r.pos.z)]; z = clamp(z, rm.z1 + 0.9, rm.z0 - 0.9);
    c.x = x; c.z = z; c.obj.position.set(x, 0, z);
  },
  onAnyPush(r) { if (r.crate) this.putDown(r); },
  onHit(r) { if (r.crate) this.putDown(r); },
  update(dt) {
    this.t += dt; if (!this.won && !this.lost) this.time -= dt;
    const al = live();
    // crates: carried over your head, or picked up by walking into them
    for (const c of this.crates) {
      c.free -= dt;
      if (c.by) { const r = c.by; if (r.out || r.state === 'tumble') { this.putDown(r); continue; } c.obj.position.set(r.pos.x, r.pos.y + 1.75, r.pos.z); c.obj.rotation.y = r.facing; continue; }
      if (c.free > 0) continue;
      for (const r of al) { if (r.carrying || r.crate || r.state !== 'run') continue; if (Math.hypot(r.pos.x - c.x, r.pos.z - c.z) < 1.05 && r.pos.y < 1.2) {
        if (r.ai && !r.isPlayer && !r.isPlayer2 && r.ai.crate !== c) continue; // (bots only take the crate they came for)
        if (c.plate && !this.gates[c.plate.k]?.open) continue; // (on a button of a shut gate: it stays there)
        if (c.plate) { c.plate.crate = null; c.plate = null; }
        c.by = r; r.crate = c; r.carrying = true; if (r.isPlayer) { sfx.pickup(); toast(t('Put it on a button: push to drop it'), 1.4); } break; } }
    }
    // the heavy blocks: each moves along its lane when two or more push it from the same side
    this.hintT -= dt;
    for (const h of this.heavies) { const bp = h.plate; let back = 0, front = 0, me = false;
      for (const r of al) { const dx = r.pos.x - h.x, dz = r.pos.z - h.z; if (Math.abs(dx) > 1.5 || Math.abs(dz) > 1.9 || Math.abs(dz) < 0.9 || r.pos.y > 1.5) continue;
        const iz = r.input?.z ?? 0, wantIn = dz > 0 ? iz < -0.4 : iz > 0.4; if (!wantIn) continue; if (dz > 0) back++; else front++; if (r.isPlayer) me = true; }
      const n = Math.max(back, front), dir = back >= front ? -1 : 1;
      if (n >= 2 && !bp.heavy) { h.z = clamp(h.z + dir * dt * (1.05 + (n - 2) * 0.25), -55.6, -38.8); if (Math.random() < dt * 8) fx.burst(V(h.x + rand(-1, 1), 0.15, h.z - dir * 1.15), 0xd8c8a8, 3, 2); }
      else if (n === 1) { h.wob += dt * 30; if (me && this.hintT <= 0) { this.hintT = 4; toast(t('Too heavy! Push it with a friend'), 1.6); } }
      h.g.position.set(h.x + (n === 1 ? Math.sin(h.wob) * 0.03 : 0), 1.1, h.z); h.body.position.set(h.x, 1.1, h.z); h.body.velocity.set(0, 0, 0);
      if (!bp.heavy && Math.abs(h.z - bp.z) < 0.6) { bp.heavy = true; h.z = bp.z; sfx.star(); fx.confetti(V(h.x, 3, bp.z), 60); } }
    // buttons
    this.plates.forEach((ps, k) => {
      const g = this.gates[k];
      ps.forEach((p, i) => {
        const occ = al.some((r) => Math.hypot(r.pos.x - p.x, r.pos.z - p.z) < p.r + 0.15 && r.pos.y < 1);
        if (p.type === 'color') { // a new step on it: the right one lights up, a wrong one puts them all out
          if (occ && !p.occ && !g.open && !p.lit) { if (this.seq[this.step] === p.col) { p.lit = true; this.step++; sfx.coin(); fx.burst(V(p.x, 0.6, p.z), COLS[p.col][0], 14, 4); }
            else { this.step = 0; for (const q of ps) q.lit = false; sfx.lose(); fx.burst(V(p.x, 0.6, p.z), 0x553355, 14, 4); if (G.player && Math.hypot(G.player.pos.x - p.x, G.player.pos.z - p.z) < 3) toast(t('Wrong order! Start again, look at the wall'), 1.8); } }
          p.occ = occ; p.on = p.lit;
        } else p.on = p.type === 'crate' ? !!p.crate : p.type === 'block' ? p.heavy : occ;
        p.mesh.position.y = p.on ? 0.03 : 0.09; p.icon.position.y = p.on ? 0.14 : 0.2; if (p.type === 'color') { p.mesh.material.color.setHex(COLS[p.col][0]); p.mesh.material.emissive.setHex(COLS[p.col][0]); p.mesh.material.emissiveIntensity = p.on || g.open ? 1.1 : 0.12; } else { p.mesh.material.color.setHex(p.on ? 0x36e0a8 : 0xff4a6e); p.mesh.material.emissive.setHex(p.on ? 0x36e0a8 : 0xff4a6e); }
        const l = g.lamps[i]; if (l) { const lit = p.on || g.open; l.material.emissive.setHex(lit ? 0x36e0a8 : 0x000000); l.material.color.setHex(lit ? 0x36e0a8 : 0x553355); }
      });
      if (!g.open && ps.every((p) => p.on)) { g.open = true; this.solved++; this.roomT = 0; sfx.win(); fx.confetti(V(0, 4, g.z), 120); toast(t('The gate is open!'), 1.6); }
      if (g.open && g.y > -1.6) { g.y = Math.max(-1.6, g.y - dt * 2.2); g.g.position.y = g.y; g.body.position.y = g.y; }
    });
    // little hints for you when the team is stuck in a room
    this.roomT += dt; const w = this.work(), P = G.player;
    if (P && !P.out && w >= 0 && roomOf(P.pos.z) === w && !this.hinted[w] && this.roomT > (w === 0 ? 7 : 9)) { this.hinted[w] = true;
      toast([t('Pick up a crate and put it on a crate button'), t('Only one crate here: bring one back from the first room! Someone stands on the foot button'), t('Push each heavy block onto its big button, two of you together'), t('Step on the colour buttons in the order on the wall')][w], 3.5); }
    this.goal.material.opacity = 0.5 + Math.sin(this.t * 4) * 0.25; if (this.trophy) this.trophy.rotation.y += dt;
    // the end: most of you at the trophy (so one stuck friend doesn't spoil it), or the time runs out
    if (!this.won && !this.lost) {
      const at = al.filter((r) => r.pos.z < END + 11).length;
      if (w < 0 && at >= Math.max(1, Math.ceil(al.length * 0.7)) && (!P || P.out || P.pos.z < END + 11)) { this.won = true; this.endT = 2; sfx.win(); fx.confetti(V(0, 5, END + 7), 220); toast(t('You solved the temple together!'), 2.5); }
      else if (this.time <= 0) { this.lost = true; this.endT = 2; toast(t('The time ran out'), 2); }
    }
    if ((this.won || this.lost) && (this.endT -= dt) <= 0 && !this.over) { this.over = true; G.endRound(); }
  },
  onFall(r) { if (r.crate) this.putDown(r); r.reset(0, 2, Math.min(6, ROOMS[roomOf(r.pos.z)].z0 - 3), PI); },
  // ---- bots
  // walks to (x, z), going through the gates when it's in another room
  route(r, x, z, o = {}) {
    const p = r.pos, k = roomOf(p.z), kt = roomOf(z);
    if (kt === k) return { x, z, noDodge: true, ...o };
    const wz = kt > k ? WALLS[k] : WALLS[k - 1], dir = kt > k ? -1 : 1;
    return Math.abs(p.x) > 1.2 ? { x: 0, z: wz - dir * 2, near: 0.4, noDodge: true } : { x: 0, z: wz + dir * 2.5, near: 0.3, noDodge: true, push: true };
  },
  claimed(o, me, kind) { return G.runners.some((q) => q !== me && !q.out && q.ai && q.ai[kind] === o); },
  target(r, dt) {
    if (this.won || this.lost) return null;
    const p = r.pos, ai = r.ai, w = this.work();
    if (ai.crate && (ai.crate.by && ai.crate.by !== r)) ai.crate = null;
    if (w < 0) { ai.crate = ai.stand = ai.plate = null; if (r.crate) this.putDown(r); return this.route(r, Math.sin(r.i * 1.7) * 2.5, END + 7 + Math.cos(r.i * 1.7) * 1.5, { near: 0.4 }); }
    const ps = this.plates[w];
    // a new room: everyone takes a few seconds to look around and work out what to do
    if (this.roomT < 1.2 + (r.i % 5) * 0.9) { if (r.crate || roomOf(p.z) === w) return null; return this.route(r, Math.sin(r.i * 2.3) * 4, ROOMS[w].z0 - 3); }
    if (w === 3) { // the colour room: one bot steps on them in order (going round the others), the rest wait at the back
      ai.crate = ai.stand = null; if (r.crate) this.putDown(r);
      const me = G.runners.filter((q) => !q.out && q.ai && !q.isPlayer && !q.isPlayer2).sort((a, b) => a.i - b.i)[0] === r;
      if (!me) return this.route(r, -5 + (r.i % 6) * 2, ROOMS[3].z0 - 3.2 - (r.i % 2) * 1.2, { near: 0.5 });
      const q = ps.find((q) => q.col === this.seq[this.step]); if (!q) return null;
      if (roomOf(p.z) !== 3) return this.route(r, q.x, q.z);
      return Math.abs(p.x - q.x) > 0.7 ? { x: q.x, z: q.z + 3.6, near: 0.3, noDodge: true } : { x: q.x, z: q.z, near: 0.2, noDodge: true };
    }
    // carrying a crate: to a free crate button of the room being worked on
    if (r.crate) {
      ai.stand = null; const free = ps.filter((q) => q.type === 'crate' && !q.crate);
      const q = free.filter((q) => !this.claimed(q, r, 'plate')).concat(free).sort((a, b) => Math.hypot(a.x - p.x, a.z - p.z) - Math.hypot(b.x - p.x, b.z - p.z))[0];
      if (!q) { ai.plate = null; if (roomOf(p.z) === w) this.putDown(r); return this.route(r, 0, WALLS[w] + 3); }
      ai.plate = q;
      if (roomOf(p.z) === w && Math.hypot(q.x - p.x, q.z - p.z) < 1.6) { r.facing = Math.atan2(q.x - p.x, q.z - p.z); this.putDown(r); ai.crate = ai.plate = null; return null; }
      return this.route(r, q.x, q.z, { near: 0.3 });
    }
    ai.plate = null;
    if (w === 2) { // the heavy block: get behind it and push it toward the big button
      ai.crate = ai.stand = null;
      // my block: the one for my number, unless it's done (or has more pushers than the other)
      const hs = this.heavies.filter((h) => !h.plate.heavy), mine = hs.find((h) => h === this.heavies[r.i % 2]) || hs[0]; if (!mine) return null; const h = mine;
      if (roomOf(p.z) < 2) return this.route(r, h.x, h.z + 1.6);
      if (p.z < h.z + 1.0 || Math.abs(p.x - h.x) > 1.4) return { x: clamp(h.x + (p.x >= h.x ? 2.2 : -2.2) * (p.z < h.z + 1.3 ? 1 : 0.3), -HW + 0.9, HW - 0.9), z: h.z + 2.4, near: 0.4, noDodge: true };
      return { x: h.x + ((Math.floor(r.i / 2) % 3) - 1) * 0.6, z: h.z - 3, near: 0.1, noDodge: true, push: true, noJump: true };
    }
    // a crate for a crate button that nobody is bringing yet (loose, or on a button of a room that's already open)
    const need = ps.filter((q) => q.type === 'crate' && !q.crate).length - G.runners.filter((q) => q.crate && !q.out).length - G.runners.filter((q) => q !== r && q.ai?.crate && !q.out).length;
    if (ai.crate && !ai.crate.by) return this.route(r, ai.crate.x, ai.crate.z, { near: 0.05 });
    if (need > 0) {
      const cs = this.crates.filter((c) => !c.by && roomOf(c.z) <= w && (!c.plate || this.gates[c.plate.k].open) && !this.claimed(c, r, 'crate'));
      const c = cs.sort((a, b) => Math.hypot(a.x - p.x, a.z - p.z) + Math.abs(roomOf(a.z) - roomOf(p.z)) * 12 - Math.hypot(b.x - p.x, b.z - p.z) - Math.abs(roomOf(b.z) - roomOf(p.z)) * 12)[0];
      if (c) { ai.stand = null; ai.crate = c; return this.route(r, c.x, c.z, { near: 0.05 }); }
    }
    ai.crate = null;
    // a foot button nobody is standing on
    const f = ps.find((q) => q.type === 'foot' && (ai.stand === q || !this.claimed(q, r, 'stand')));
    if (f) { ai.stand = f; return this.route(r, f.x, f.z, { near: 0.15 }); }
    ai.stand = null;
    return this.route(r, Math.sin(r.i * 2.3) * 4.5, WALLS[w] + 3.5 + Math.cos(r.i * 1.3) * 1.5, { near: 0.6 });
  },
  cleanup() { for (const r of G.runners || []) { r.crate = null; r.carrying = false; if (r.ai) { r.ai.crate = r.ai.plate = r.ai.stand = null; } } },
};
// the pictures on the buttons: a crate, two footprints, or the heavy block (×2 = two of you)
const _ic = {};
function iconTex(type) {
  if (_ic[type]) return _ic[type];
  const c = document.createElement('canvas'); c.width = c.height = 128; const g = c.getContext('2d'); g.lineJoin = 'round';
  if (type[0] === 'c' && type.length === 2) { // a colour button: its shape, for colour-blind friends too
    g.fillStyle = '#fff'; g.font = 'bold 76px system-ui, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(COLS[+type[1]][2], 64, 68);
  } else if (type === 'crate') {
    g.fillStyle = '#c98a4a'; g.strokeStyle = '#6b3f1a'; g.lineWidth = 7; g.fillRect(30, 30, 68, 68); g.strokeRect(30, 30, 68, 68);
    g.beginPath(); g.moveTo(30, 30); g.lineTo(98, 98); g.moveTo(98, 30); g.lineTo(30, 98); g.stroke();
  } else if (type === 'foot') {
    g.fillStyle = '#fff'; g.strokeStyle = '#3a2d6b'; g.lineWidth = 5;
    for (const [x, y, a] of [[46, 70, -0.2], [82, 56, 0.2]]) { g.save(); g.translate(x, y); g.rotate(a); g.beginPath(); g.ellipse(0, 0, 13, 22, 0, 0, PI * 2); g.fill(); g.stroke();
      for (let i = 0; i < 4; i++) { g.beginPath(); g.arc(-9 + i * 6, -28 + Math.abs(i - 1.5) * 2, 3.6, 0, PI * 2); g.fill(); g.stroke(); } g.restore(); }
  } else {
    g.fillStyle = 'rgba(255,255,255,.92)'; g.beginPath(); g.moveTo(64, 12); g.lineTo(112, 58); g.lineTo(82, 58); g.lineTo(82, 116); g.lineTo(46, 116); g.lineTo(46, 58); g.lineTo(16, 58); g.closePath(); g.fill();
    g.font = 'bold 36px system-ui, sans-serif'; g.textAlign = 'center'; g.fillStyle = '#3a2d6b'; g.fillText('×2', 64, 100);
  }
  const t2 = new THREE.CanvasTexture(c); t2.colorSpace = THREE.SRGBColorSpace; return (_ic[type] = t2);
}
MODES.temple = temple; MODE_LIST.push(temple);
