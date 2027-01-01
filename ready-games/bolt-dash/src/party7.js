// Gift Duos: four small teams (two each in a normal game). Presents drop in the middle: pick one up, carry it
// over your head to your team's basket in your corner. Get bumped, dived on or grabbed and you drop it!
// Gold presents count 3. Most points when the time runs out wins (in the Show the top two teams go through).
import { THREE, G, V, PI, rand, pick, clamp, fx, sfx, toast } from './core.js';
import { t } from './i18n.js';
import { Level } from './level.js';
import { MODES, MODE_LIST } from './modes.js';

const TEAMS = ['red', 'blue', 'green', 'yellow'], COL = { red: 0xff5a6e, blue: 0x4f9dff, green: 0x3fd277, yellow: 0xffcf3a };
const BASE = { red: [-13, 13], blue: [13, -13], green: [13, 13], yellow: [-13, -13] }, BR = 3.4;
const glow = (c, o) => new THREE.MeshBasicMaterial({ color: c, transparent: true, opacity: o, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide });

// a wrapped present: a box with a ribbon cross and a bow on top (gold ones shine)
function present(color, gold) {
  const g = new THREE.Group(), s = gold ? 0.95 : 0.75;
  const box = new THREE.Mesh(new THREE.BoxGeometry(s, s * 0.85, s), new THREE.MeshStandardMaterial({ color: gold ? 0xffc93a : color, roughness: gold ? 0.25 : 0.55, metalness: gold ? 0.55 : 0, emissive: gold ? 0x7a4a00 : 0, emissiveIntensity: 0.5 }));
  box.castShadow = true; g.add(box);
  const rib = new THREE.MeshStandardMaterial({ color: gold ? 0xff4f8a : 0xffffff, roughness: 0.4 });
  for (const [w, d] of [[s + 0.02, 0.16], [0.16, s + 0.02]]) { const r = new THREE.Mesh(new THREE.BoxGeometry(w, s * 0.85 + 0.02, d), rib); g.add(r); }
  for (const a of [0.6, -0.6]) { const b = new THREE.Mesh(new THREE.TorusGeometry(0.13, 0.05, 6, 12), rib); b.position.y = s * 0.43 + 0.08; b.rotation.set(0, a, PI / 2.6 * Math.sign(a)); g.add(b); }
  if (gold) { const h = new THREE.Mesh(new THREE.SphereGeometry(0.85, 14, 10), glow(0xffe27a, 0.2)); g.add(h); }
  return g;
}

const gifts = {
  id: 'gifts', name: t('Gift Duos'), short: t('Gifts'), kind: 'team', team: true, teams: TEAMS, icon: 'star', noLift: true,
  desc: t('Four small teams. Pick up a present in the middle and carry it to your basket. Bump someone and they drop theirs! Gold presents count 3'), weapons: t('Push + Dive + Grab'),
  build() {
    const L = new Level({ killY: -10 }); G.level = L;
    const H = 19; this.H = H;
    L.floor(-H, H, H, -H); L.fence(-H, H, H, H); L.fence(-H, -H, H, -H); L.fence(-H, H, -H, -H); L.fence(H, H, H, -H);
    // the middle: a low round stage with springs around it (gold presents appear up there)
    L.floor(-3, 3, 3, -3, 1.6); L.floor(-3, 3, 3, -3, 0.5, { shadows: false });
    for (const [x, z] of [[0, 5], [0, -5], [5, 0], [-5, 0]]) L.spring(x, z, 0, 15);
    // a couple of slow arms to dodge on the way home, and crates to hide behind
    L.sweeper(-8, 0, 0, 3.6, 0.8); L.sweeper(8, 0, 0, 3.6, -0.8);
    for (const [x, z] of [[0, 11], [0, -11], [11, 0], [-11, 0]]) L.model('k/crate', x, 0, z, 1.6, rand(0, 3));
    for (const [x, z] of [[0, 11], [0, -11], [11, 0], [-11, 0]]) L.box(x, 0.8, z, 0.8, 0.8, 0.8);
    // the four baskets: a glowing team ring on the ground and a big open basket you run into
    this.rings = {};
    for (const tm of TEAMS) {
      const [bx, bz] = BASE[tm], c = COL[tm];
      const ring = new THREE.Mesh(new THREE.RingGeometry(BR - 0.35, BR, 40), glow(c, 0.65)); ring.rotation.x = -PI / 2; ring.position.set(bx, 0.06, bz); L.root.add(ring);
      const pad = new THREE.Mesh(new THREE.CircleGeometry(BR - 0.35, 40), new THREE.MeshStandardMaterial({ color: c, roughness: 0.7, transparent: true, opacity: 0.35 })); pad.rotation.x = -PI / 2; pad.position.set(bx, 0.05, bz); L.root.add(pad);
      const bk = new THREE.Mesh(new THREE.CylinderGeometry(1.5, 1.15, 1.1, 20, 1, true), new THREE.MeshStandardMaterial({ color: c, roughness: 0.6, side: THREE.DoubleSide }));
      bk.position.set(bx - Math.sign(bx) * 1.2, 0.55, bz - Math.sign(bz) * 1.2); bk.castShadow = true; L.root.add(bk);
      const rim = new THREE.Mesh(new THREE.TorusGeometry(1.5, 0.12, 8, 24), new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.4 })); rim.rotation.x = PI / 2; rim.position.set(bk.position.x, 1.1, bk.position.z); L.root.add(rim);
      L.model(tm === 'red' ? 'k/flag-large-red' : tm === 'blue' ? 'k/flag-large-blue' : 'k/flag', bx + Math.sign(bx) * 2.6, 0, bz + Math.sign(bz) * 2.6, 3.4);
      this.rings[tm] = { ring, bk, n: 0, pile: [] };
    }
    L.scenery(56, -56, 34, { towers: [[-45, -10, 3], [45, 15, 3]] });
    this.items = []; this.spawnT = 0; this.goldT = 12; this.time = 90;
    this.score = { red: 0, blue: 0, green: 0, yellow: 0 };
    for (let i = 0; i < 7; i++) this.spawnGift();
    this.fly = [[0, 30, 34, 0, 0, 0], [22, 10, 22, -13, 0, 13], [0, 8, 16, 0, 1, 0]];
  },
  spawnGift(at, gold = false) {
    let x, z, y = 0;
    if (at) ({ x, z } = at); else if (gold) { x = rand(-1.5, 1.5); z = rand(-1.5, 1.5); y = 1.6; } else { const a = rand(0, PI * 2), d = rand(4.2, 9); x = Math.cos(a) * d; z = Math.sin(a) * d; }
    const o = present(pick([0xff5fa2, 0x5bc8ff, 0x9b7bff, 0x4be37a, 0xff8a3d]), gold); o.position.set(x, y + 0.45, z); o.rotation.y = rand(0, 6); G.level.root.add(o);
    const it = { obj: o, x, y, z, val: gold ? 3 : 1, gold, t: 0, by: null, free: 0 };
    this.items.push(it); return it;
  },
  teamOf: (i) => TEAMS[i % 4],
  spawn(i) { const tm = TEAMS[i % 4], k = Math.floor(i / 4), [bx, bz] = BASE[tm]; return { x: bx - Math.sign(bx) * (1 + k * 1.5), y: 0, z: bz - Math.sign(bz) * (2.5 - k), facing: Math.atan2(-bx, -bz) }; },
  onHit(r) { this.drop(r, true); },
  onShot(r) { this.drop(r, true); },
  drop(r, fling) {
    const it = r.gift; if (!it) return;
    r.gift = null; r.carrying = false; it.by = null; it.free = 0.8;
    it.x = clamp(r.pos.x + (fling ? rand(-2.5, 2.5) : 0), -this.H + 1.5, this.H - 1.5); it.z = clamp(r.pos.z + (fling ? rand(-2.5, 2.5) : 0), -this.H + 1.5, this.H - 1.5); it.y = 0;
    if (Math.abs(it.x) < 3 && Math.abs(it.z) < 3) it.y = 1.6;
    it.obj.position.set(it.x, it.y + 0.45, it.z);
    if (r.isPlayer) toast(t('You dropped the present!'), 1.2);
  },
  update(dt) {
    this.time -= dt; this.spawnT -= dt; this.goldT -= dt;
    const loose = this.items.filter((s) => !s.by).length;
    if (this.spawnT < 0 && loose < 7) { this.spawnT = 1.6; this.spawnGift(); }
    if (this.goldT < 0 && !this.items.some((s) => s.gold)) { this.goldT = 16; const g = this.spawnGift(null, true); fx.burst(V(g.x, 2.6, g.z), 0xffd23f, 22, 7); if (Math.hypot(G.player.pos.x, G.player.pos.z) < 30) toast(t('A gold present! It counts 3'), 1.6); }
    for (let i = this.items.length - 1; i >= 0; i--) {
      const s = this.items[i]; s.t += dt; s.free -= dt;
      if (s.by) {
        const r = s.by;
        if (r.out || r.state === 'tumble' || r.lifter) { this.drop(r, true); continue; }
        s.obj.position.set(r.pos.x, r.pos.y + 2.05 + Math.sin(G.t * 8) * 0.05, r.pos.z); s.obj.rotation.y = r.facing;
        // home: drop it in your basket
        const [bx, bz] = BASE[r.team];
        if (Math.hypot(r.pos.x - bx, r.pos.z - bz) < BR && r.pos.y < 1) {
          this.score[r.team] += s.val; r.gift = null; r.carrying = false;
          fx.burst(V(bx, 1.6, bz), COL[r.team], s.gold ? 26 : 14, 6);
          if (r.isPlayer || r.team === G.player?.team) { sfx.star(); if (r.isPlayer) toast(s.gold ? t('+3 for your team!') : t('+1 for your team!'), 1.1); }
          // stack it in the basket so you can see your pile grow
          const B = this.rings[r.team], k = B.pile.length; s.obj.scale.setScalar(0.55); s.obj.position.set(B.bk.position.x + rand(-0.5, 0.5), 0.75 + k * 0.32, B.bk.position.z + rand(-0.5, 0.5)); s.obj.rotation.y = rand(0, 6);
          B.pile.push(s.obj); if (B.pile.length > 9) B.pile.shift().removeFromParent();
          this.items.splice(i, 1);
        }
        continue;
      }
      s.obj.rotation.y += dt * 1.6; s.obj.position.y = s.y + 0.45 + Math.abs(Math.sin(G.t * 3 + s.x)) * 0.12;
      if (s.free > 0) continue;
      for (const r of G.runners) {
        if (r.out || r.gift || r.state === 'tumble' || r.lifter || r.busy) continue;
        if (Math.hypot(r.pos.x - s.x, r.pos.z - s.z) < 1.2 && Math.abs(r.pos.y - s.y) < 1.4) {
          s.by = r; r.gift = s; r.carrying = true; fx.burst(s.obj.position.clone(), 0xffffff, 8, 3); if (r.isPlayer) { sfx.pickup(); toast(t('Take it to your basket!'), 1.2); }
          break;
        }
      }
    }
    if (this.time <= 0) G.endRound();
  },
  onFall(r) { this.drop(r, false); const s = this.spawn(G.runners.indexOf(r)); r.reset(s.x, 0, s.z, s.facing); },
  hud() { return { ...this.score, time: this.time, teams: TEAMS }; },
  // the best team wins; in the Show the top two teams go through (about half the players)
  winners() {
    const order = [...TEAMS].sort((a, b) => this.score[b] - this.score[a] || Math.random() - 0.5);
    return flowShowRounds() > 1 ? order.slice(0, 2) : order[0];
  },
  goalText() { return flowShowRounds() > 1 ? t('The 2 best teams qualify') : t('The winning team qualifies'); },
  resultText() { const o = [...TEAMS].sort((a, b) => this.score[b] - this.score[a]); return o.map((k) => `${t({ red: 'Red', blue: 'Blue', green: 'Green', yellow: 'Yellow' }[k])} ${this.score[k]}`).join(' · '); },
  target(r, dt) {
    const p = r.pos, ai = r.ai;
    if (r.gift) { // carry it home, around the middle stage
      const [bx, bz] = BASE[r.team];
      return { x: bx, z: bz, near: 1, speed: 0.95 };
    }
    // a carrier from another team close by: knock them so they drop it
    let foe = null, fd = 7;
    for (const o of G.runners) { if (o.out || !o.gift || o.team === r.team) continue; const d = Math.hypot(o.pos.x - p.x, o.pos.z - p.z); if (d < fd) { fd = d; foe = o; } }
    if (foe && (fd < 3.5 || Math.random() < 0.6)) return { x: foe.pos.x, z: foe.pos.z, near: 0.2, dive: fd < 2.6 && fd > 1.1, push: fd < 1.7 };
    // else the best loose present (gold is worth the climb); teammates split up
    ai.giftT = (ai.giftT || 0) - dt;
    if (!ai.gift || ai.gift.by || !this.items.includes(ai.gift) || ai.giftT <= 0) {
      let best = null, bs = -1e9;
      for (const s of this.items) {
        if (s.by) continue;
        const mate = G.runners.some((o) => o !== r && o.team === r.team && o.ai?.gift === s);
        const d = Math.hypot(s.x - p.x, s.z - p.z) + (s.y > p.y + 1 ? 4 : 0), sc = s.val * 3 - d - (mate ? 8 : 0);
        if (sc > bs) { bs = sc; best = s; }
      }
      ai.gift = best; ai.giftT = rand(1, 2);
    }
    const s = ai.gift; if (!s) return { x: 0, z: 0, near: 3 };
    if (s.y > p.y + 1) { // up on the stage: use the nearest spring
      const sp = [[0, 5], [0, -5], [5, 0], [-5, 0]].reduce((a, c) => (Math.hypot(c[0] - p.x, c[1] - p.z) < Math.hypot(a[0] - p.x, a[1] - p.z) ? c : a));
      if (Math.hypot(s.x - p.x, s.z - p.z) < 6.5) return { x: sp[0], z: sp[1], near: 0.2 };
    }
    return { x: s.x, z: s.z, near: 0.2 };
  },
  cleanup() { for (const r of G.runners || []) { r.gift = null; r.carrying = false; } },
};
const flowShowRounds = () => G.showRounds ?? 1;
MODES.gifts = gifts; MODE_LIST.push(gifts);
