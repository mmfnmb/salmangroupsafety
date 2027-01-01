// Three more party modes: Crown Hill, Hide & Seek, Sumo Ring.
// They register themselves into MODES / MODE_LIST when this module loads (like party.js and party2.js).
import { THREE, G, V, PI, rand, pick, clamp, world, place, fx, sfx, toast, M, canvas, camera } from './core.js';
import { t } from './i18n.js';
import { Level } from './level.js';
import { MODES, MODE_LIST } from './modes.js';
import { tileGrid } from './party.js';
import { dress } from './cosmetics.js';

const glowMat = (c, o = 0.35) => new THREE.MeshBasicMaterial({ color: c, transparent: true, opacity: o, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide });
const sizeOf = (o) => new THREE.Box3().setFromObject(o).getSize(new THREE.Vector3());
// place a model so that it is h metres tall
function placeH(name, x, y, z, h, ry, parent) { const o = place(name, x, y, z, 1, ry, parent); const s = sizeOf(o); o.scale.setScalar(h / Math.max(0.01, s.y)); return o; }

// ======================================================================= CROWN HILL
// A golden circle drifts around the arena. Stand inside it to fill your crown; with others inside it fills slower.
// Push them out! The first to fill the crown finishes.
const HILL_GOAL = 16;
const HILL_SPOTS = [[0, 0, 0], [-11, -11, 0], [11, 11, 0], [-11, 11, 0], [11, -11, 0], [0, -14, 0], [0, 14, 0], [-12, 0, 2], [12, 0, 2]];
const hill = {
  id: 'hill', name: t('Crown Hill'), short: t('Crown'), kind: 'race', icon: 'crown',
  desc: t('Stand in the golden circle to fill your crown. The circle moves! Push the others out. The first to fill the crown wins'), weapons: t('Push + Grab'),
  build() {
    const L = new Level({ killY: -10, pickupPool: [{ id: 'push', w: 2 }, { id: 'freeze', w: 1 }] }); G.level = L;
    const H = 20; L.floor(-H, H, H, -H); L.fence(-H, H, H, H); L.fence(-H, -H, H, -H); L.fence(-H, H, -H, -H); L.fence(H, H, H, -H);
    // two brick hills with springs to get up
    for (const sx of [-12, 12]) {
      const cells = []; for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) cells.push({ x: sx + a * 2, y: 1, z: b * 2, s: 1 });
      L.inst('Cube_Bricks', cells); L.box(sx, 1, 0, 3, 1, 3);
      L.spring(sx - Math.sign(sx) * 4.5, 0, 0, 15);
    }
    for (const [x, z] of [[-6, -6], [6, 6], [-6, 6], [6, -6]]) { L.model('Cube_Crate', x, 0.5, z, 1.3); L.box(x, 0.6, z, 0.7, 0.6, 0.7); }
    for (const [x, z] of [[0, 8], [0, -8]]) L.pickup(x, 0, z);
    L.sweeper(0, -14, 0, 4.5, 0.8);
    L.scenery(56, -56, 32, { towers: [[-40, -12, 3], [42, 14, 3]] });
    // the golden circle
    this.R = 3.2; const g = new THREE.Group(); L.root.add(g); this.zone = g;
    const wall = new THREE.Mesh(new THREE.CylinderGeometry(this.R, this.R, 3.2, 40, 1, true), glowMat(0xffd23f, 0.28)); wall.position.y = 1.6; g.add(wall);
    const disc = new THREE.Mesh(new THREE.CircleGeometry(this.R, 40), glowMat(0xffe27a, 0.35)); disc.rotation.x = -PI / 2; disc.position.y = 0.06; g.add(disc);
    const ring = new THREE.Mesh(new THREE.RingGeometry(this.R - 0.25, this.R, 48), glowMat(0xffffff, 0.9)); ring.rotation.x = -PI / 2; ring.position.y = 0.08; g.add(ring);
    this.crown = place(M['Crown'] ? 'Crown' : 'Star', 0, 3.6, 0, M['Crown'] ? 2.4 : 1.4, 0, g); this.ring = ring; this.wall = wall;
    this.plan = []; for (let k = 0, last = 0; k < 40; k++) { let s; do { s = (Math.random() * HILL_SPOTS.length) | 0; } while (s === last); last = s; this.plan.push([s, rand(9, 13)]); } this.step = 0;
    this.spot = 0; this.from = V(0, 0, 0); this.to = V(0, 0, 0); this.moveT = 1; this.nextT = 11; this.t = 0; g.position.set(0, 0, 0);
    this.fly = [[0, 30, 28, 0, 0, 0], [18, 9, 6, 0, 1, 0], [0, 9, 14, 0, 1, 0]];
  },
  spawn(i, n) { const a = (i / n) * PI * 2 + 0.3; return { x: Math.cos(a) * 15, y: 0, z: Math.sin(a) * 15, facing: Math.atan2(-Math.cos(a), -Math.sin(a)) }; },
  update(dt) {
    this.t += dt; this.nextT -= dt;
    if (this.nextT <= 0) {
      const [k, wait] = this.plan[this.step++ % this.plan.length];
      this.spot = k; this.from.copy(this.zone.position); this.to.set(HILL_SPOTS[k][0], HILL_SPOTS[k][2], HILL_SPOTS[k][1]); this.moveT = 0; this.nextT = wait;
      toast(t('The crown moved!'), 1.4); sfx.beep();
    }
    if (this.moveT < 1) { this.moveT = Math.min(1, this.moveT + dt / 1.6); const e = this.moveT * this.moveT * (3 - 2 * this.moveT); this.zone.position.lerpVectors(this.from, this.to, e); this.zone.position.y = this.from.y + (this.to.y - this.from.y) * e + Math.sin(e * PI) * 2.5; }
    const z = this.zone.position; this.crown.rotation.y += dt * 2; this.crown.position.y = 3.6 + Math.sin(this.t * 3) * 0.25;
    this.ring.scale.setScalar(1 + Math.sin(this.t * 5) * 0.03);
    if (this.moveT < 1) return;
    const inside = G.runners.filter((r) => !r.out && !r.finished && Math.hypot(r.pos.x - z.x, r.pos.z - z.z) < this.R && r.pos.y > z.y - 0.6 && r.pos.y < z.y + 2.6);
    this.wall.material.color.set(inside.length > 1 ? 0xff7a3d : 0xffd23f);
    const rate = inside.length > 1 ? 0.5 : 1;
    for (const r of inside) {
      if (r.isRemote) continue; // online: their own page counts their crown
      const before = r.crown || 0; r.crown = before + dt * rate;
      if (Math.random() < dt * 8) fx.burst(V(r.pos.x, r.pos.y + 2, r.pos.z), 0xffd23f, 2, 2);
      if ((r.isPlayer || r.isPlayer2) && Math.floor(before) !== Math.floor(r.crown)) sfx.coin();
      if (r.isPlayer && Math.floor(before / 4) !== Math.floor(r.crown / 4) && r.crown < HILL_GOAL) toast(t('Crown {n}%', { n: Math.round(r.crown / HILL_GOAL * 100) }), 1);
      if (r.crown >= HILL_GOAL) { fx.confetti?.(V(r.pos.x, r.pos.y + 2, r.pos.z), 80); G.finish(r); }
    }
  },
  onFall(r) { r.reset(rand(-6, 6), 2, rand(-6, 6), rand(0, 6)); },
  target(r, dt) {
    const z = this.moveT < 1 ? this.to : this.zone.position, ai = r.ai; ai.jit ||= { x: rand(-1.6, 1.6), z: rand(-1.6, 1.6) };
    if (Math.random() < dt * 0.4) ai.jit = { x: rand(-1.6, 1.6), z: rand(-1.6, 1.6) };
    // the brick hills: go to the spring first
    if (z.y > 1 && r.pos.y < 1) { const sx = Math.sign(z.x) * 12; return { x: sx - Math.sign(sx) * 4.5, z: 0, near: 0.4 }; }
    return { x: z.x + ai.jit.x, z: z.z + ai.jit.z, near: 0.6 };
  },
  progress(r) { return clamp((r.crown || 0) / HILL_GOAL, 0, 1); },
};

// ======================================================================= HIDE & SEEK
// 2 seekers with cartoon hammers, everyone else hides. Stand still and you turn into a bush, a rock, a crate...
// Seekers bonk props with the hammer (push button). Bonk a real prop and you get dizzy. 3 and a half minutes.
const HIDE_TIME = 210, HIDE_COUNT = 20;
const PROPS = [['Bush', 1.3, '🌿', t('a bush')], ['Rock_1', 1.2, '🪨', t('a rock')], ['Rock_2', 1.1, '🪨', t('a rock')], ['Plant_Large', 1.7, '🌱', t('a plant')], ['Cube_Crate', 1.2, '📦', t('a crate')]];
const hide = {
  id: 'hide', noLift: true, name: t('Hide & Seek'), short: t('Hide'), kind: 'survival', icon: 'target', noPush: true,
  desc: t('Hiders: tap a bush, a rock or a crate to turn into it (or just stand still)! Seekers: bonk props with the hammer (push button) to find them. A real prop makes you dizzy'), weapons: t('Cartoon hammer'),
  build() {
    const L = new Level({ killY: -10 }); G.level = L;
    const H = 30; this.H = H; L.floor(-H, H, H, -H); L.fence(-H, H, H, H); L.fence(-H, -H, H, -H); L.fence(-H, H, -H, -H); L.fence(H, H, H, -H);
    // a garden full of things to hide next to
    this.props = []; const used = [];
    const free = (x, z, d) => Math.hypot(x, z) > 5 && used.every(([a, b]) => Math.hypot(a - x, b - z) > d);
    for (let k = 0, tries = 0; k < 80 && tries < 900; tries++) {
      const x = rand(-H + 2, H - 2), z = rand(-H + 2, H - 2); if (!free(x, z, 2.2)) continue; used.push([x, z]);
      const [name, h] = PROPS[k % PROPS.length], o = placeH(name, x, 0, z, h * rand(0.9, 1.1), rand(0, 6), L.root), s = sizeOf(o);
      L.box(x, s.y * 0.45, z, Math.max(0.35, s.x * 0.36), s.y * 0.45, Math.max(0.35, s.z * 0.36)); this.props.push({ x, z, name, o, h: s.y }); k++;
    }
    for (let k = 0, tries = 0; k < 14 && tries < 300; tries++) { const x = rand(-H + 4, H - 4), z = rand(-H + 4, H - 4); if (!free(x, z, 5)) continue; used.push([x, z]); L.model(pick(['Tree', 'Tree_Fruit']), x, 0, z, rand(1.4, 1.9), rand(0, 6)); k++; }
    // low brick walls make corners to hide in
    for (const [x, z, alongX] of [[-14, -8, 1], [14, 8, 1], [-8, 14, 0], [8, -14, 0], [-20, 18, 1], [20, -18, 1]]) {
      const cells = []; for (let a = -2; a <= 2; a++) cells.push({ x: x + (alongX ? a * 2 : 0), y: 1, z: z + (alongX ? 0 : a * 2), s: 1 }); L.inst('Cube_Bricks', cells);
      L.box(x, 1, z, alongX ? 5 : 1, 1, alongX ? 1 : 5);
    }
    // the seekers' corner in the middle: a ring of flags
    for (let k = 0; k < 8; k++) { const a = (k / 8) * PI * 2; place('k/flag', Math.cos(a) * 3.2, 0, Math.sin(a) * 3.2, 1.4, -a, L.root); }
    L.scenery(70, -70, 40, { towers: [[-48, -12, 3], [50, 14, 3]] });
    this.t = 0; this.phase = 'hide'; this.left = 0; this.started = false; this.fake = new Map();
    this.fly = [[0, 38, 34, 0, 0, 0], [24, 12, 10, 0, 1, 0], [0, 10, 18, 0, 1, 0]];
  },
  spawn(i, n) { const a = (i / n) * PI * 2; return { x: Math.cos(a) * 2.5, y: 0, z: Math.sin(a) * 2.5, facing: a }; },
  setup() {
    this.started = true; const rs = G.runners.filter((r) => !r.out); let seekers = [];
    // the player is a seeker one round in four
    const me = G.player, locals = rs.filter((r) => r.isPlayer || r.isPlayer2);
    if (Math.random() < 0.25) seekers.push(me); for (const r of [...rs].sort(() => Math.random() - 0.5)) { if (seekers.length >= 2) break; if (!seekers.includes(r) && !locals.includes(r)) seekers.push(r); }
    while (seekers.length < 2 && rs.length > 2) { const r = rs.find((x) => !seekers.includes(x)); if (!r) break; seekers.push(r); }
    for (const r of rs) {
      r.seeker = seekers.includes(r); r.hider = !r.seeker;
      if (r.seeker) { dress(r.model, { ...r.equip, bat: 'bat-hammer' }, { bat: true }); r.cageX = r.pos.x; r.cageZ = r.pos.z; }
      else { const [name, h, emo, nm] = pick(PROPS); r.prop = { name, h, emo, nm }; r.still = 0; r.disg = false; }
    }
    if (me?.seeker) { toast(t('You are a SEEKER! Wait, then bonk props with the hammer (push button)'), 4); this.eyes(true); }
    else if (me) toast(t('Tap any bush, rock, plant or crate to turn into it! Or stand still to become {p}', { p: me.prop.emo + ' ' + me.prop.nm }), 5);
    // tap (or click) a prop to turn into that very thing
    if (!this.tapOn) {
      this.tapOn = true; const ray = new THREE.Raycaster(), ndc = new THREE.Vector2(); let down = null;
      this.onDown = (e) => { down = { x: e.clientX, y: e.clientY, t: performance.now() }; };
      this.onUp = (e) => {
        if (!down || performance.now() - down.t > 450 || Math.hypot(e.clientX - down.x, e.clientY - down.y) > 14) { down = null; return; } down = null;
        const me = G.player; if (!me?.hider || me.out || G.modeObj !== this) return;
        const r = canvas.getBoundingClientRect(); ndc.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1); ray.setFromCamera(ndc, camera);
        const hit = ray.intersectObjects(this.props.map((q) => q.o), true)[0]; if (!hit) return;
        let o = hit.object; while (o.parent && !this.props.some((q) => q.o === o)) o = o.parent; const q = this.props.find((x) => x.o === o); if (!q) return;
        if (Math.hypot(q.x - me.pos.x, q.z - me.pos.z) > 16) { toast(t('Get closer to it!'), 1.2); return; }
        this.become(me, q); this.tapT = performance.now();
      };
      canvas.addEventListener('pointerdown', this.onDown); canvas.addEventListener('pointerup', this.onUp);
    }
  },
  eyes(on) {
    let el = document.getElementById('hideEyes');
    if (!on) { el?.remove(); return; }
    if (!el) { el = document.createElement('div'); el.id = 'hideEyes'; el.style.cssText = 'position:fixed;inset:0;z-index:30;background:radial-gradient(circle,#1a1030 0,#05030a 70%);display:flex;align-items:center;justify-content:center;flex-direction:column;color:#fff;font:900 34px system-ui;text-align:center;pointer-events:none'; document.body.appendChild(el); }
    el.innerHTML = `<div style="font-size:72px">🙈</div><div>${t('Counting…')} <b>${Math.ceil(HIDE_COUNT - this.t)}</b></div>`;
  },
  disguise(r, on) {
    if (r.disg === on) return; r.disg = on;
    if (on) {
      let o = this.fake.get(r); if (!o) { o = placeH(r.prop.name, 0, 0, 0, r.prop.h, rand(0, 6), G.level.root); this.fake.set(r, o);
        // you can see through your own disguise
        if (r.isPlayer || r.isPlayer2) o.traverse((m) => { if (m.isMesh) { m.material = m.material.clone(); m.material.transparent = true; m.material.opacity = 0.42; m.material.depthWrite = false; } }); }
      o.visible = true; o.position.set(r.pos.x, r.pos.y - 0.02, r.pos.z); r.model.visible = false; r.model.userData.invisible = true;
      fx.burst(V(r.pos.x, r.pos.y + 0.8, r.pos.z), 0x9dffb0, 10, 3); if (r.isPlayer || r.isPlayer2) sfx.pickup();
    } else { const o = this.fake.get(r); if (o) o.visible = false; r.model.visible = true; r.model.userData.invisible = false; fx.burst(V(r.pos.x, r.pos.y + 0.8, r.pos.z), 0xffffff, 6, 3); }
  },
  // turn into this prop right now (the same kind and size as the one you picked)
  become(r, q) {
    const P = PROPS.find((x) => x[0] === q.name) || PROPS[0];
    r.prop = { name: q.name, h: q.h || P[1], emo: P[2], nm: P[3] };
    const old = this.fake.get(r); if (old) { old.removeFromParent(); this.fake.delete(r); } r.disg = false;
    this.disguise(r, true); r.still = 1; r.picked = true;
    fx.burst(V(q.x, (q.h || 1) * 0.6, q.z), 0x9dffb0, 8, 3);
    if (r.isPlayer || r.isPlayer2) toast(t('You are {p}! Moving slowly keeps you hidden', { p: P[2] + ' ' + P[3] }), 2);
  },
  // the hit button as a hider: turn into the prop closest to you
  onFire(r) {
    if (!r.hider || r.out || (r.isPlayer && performance.now() - (this.tapT || 0) < 600)) return; // a click that already picked a prop
    let best = null, bd = 4; for (const q of this.props) { const d = Math.hypot(q.x - r.pos.x, q.z - r.pos.z); if (d < bd) { bd = d; best = q; } }
    if (best) this.become(r, best); else if (r.isPlayer || r.isPlayer2) toast(t('Go next to a bush, a rock or a crate, then tap it'), 1.6);
  },
  caught(h, by) {
    if (h.out) return; this.disguise(h, false); const o = this.fake.get(h); if (o) o.removeFromParent(); this.fake.delete(h);
    h.ot = this.t; fx.burst(V(h.pos.x, h.pos.y + 1, h.pos.z), 0xffd23f, 26, 7); fx.confetti?.(V(h.pos.x, h.pos.y + 1.5, h.pos.z), 30); sfx.boom?.();
    h.eliminate();
    if (h.isPlayer || h.isPlayer2) { G.banner?.(t('Found you!'), false); sfx.lose(); }
    else if (by?.isPlayer || by?.isPlayer2) { G.banner?.(t('Found one!'), true); sfx.win(); }
    else toast(t('{p} was found!', { p: h.name }), 1.4);
    if (!G.runners.some((r) => r.hider && !r.out)) setTimeout(() => G.endRound(), 1200);
    else if ((h.isPlayer || h.isPlayer2) && G.runners.filter((r) => r.isPlayer || r.isPlayer2).every((r) => r.out)) setTimeout(() => G.endRound(), 2600);
  },
  update(dt) {
    if (!this.started) this.setup();
    this.t += dt; const rs = G.runners;
    if (this.phase === 'hide') {
      for (const r of rs) if (r.seeker && !r.out) { r.body.position.x = r.cageX; r.body.position.z = r.cageZ; r.body.velocity.x = 0; r.body.velocity.z = 0; }
      if (G.player?.seeker) this.eyes(true);
      if (Math.floor(this.t) !== Math.floor(this.t - dt) && HIDE_COUNT - this.t < 5.5) sfx.tick();
      if (this.t >= HIDE_COUNT) { this.phase = 'seek'; this.eyes(false); G.banner?.(t('Ready or not, here we come!'), true); sfx.beep(); }
    }
    // hiders: stand still to turn into your prop, move and you are you again
    for (const r of rs) {
      if (!r.hider || r.out) continue; const v = r.body.velocity, sp = Math.hypot(v.x, v.z);
      if (sp < 0.5 && r.grounded) r.still += dt; else r.still = 0;
      if (!r.disg && r.still > 0.7) this.disguise(r, true);
      else if (r.disg && (r.picked ? sp > 5 || !r.grounded && v.y > 2 : sp > 1.4)) this.disguise(r, false); // a prop you picked can creep along; running or jumping shows you
      if (r.disg) { const o = this.fake.get(r); if (o) o.position.set(r.pos.x, r.pos.y - 0.02, r.pos.z); }
    }
    if (this.phase !== 'seek') return;
    for (const s of rs) {
      if (!s.seeker || s.out) continue;
      // touching a hider who is not hidden finds them
      for (const h of rs) if (h.hider && !h.out && !h.disg && Math.hypot(h.pos.x - s.pos.x, h.pos.z - s.pos.z) < 1.2 && Math.abs(h.pos.y - s.pos.y) < 1.4) this.caught(h, s);
      // a hammer bonk in front of the seeker
      if (s.swingT > 0.24 && !s.bonk) {
        s.bonk = true; const fx_ = s.pos.x + Math.sin(s.facing) * 1.4, fz = s.pos.z + Math.cos(s.facing) * 1.4;
        fx.burst(V(fx_, s.pos.y + 0.6, fz), 0xffffff, 6, 3);
        const h = rs.find((o) => o.hider && !o.out && Math.hypot(o.pos.x - fx_, o.pos.z - fz) < 1.7);
        if (h) this.caught(h, s);
        else { const p = this.props.find((q) => Math.hypot(q.x - fx_, q.z - fz) < 1.5); if (p) { s.stun(1.1); fx.burst(V(p.x, 1, p.z), 0x8fd16a, 10, 4); if (s.isPlayer || s.isPlayer2) toast(t('Oops! That was a real one'), 1.4); } }
      }
      if (s.swingT <= 0.05) s.bonk = false;
    }
    if (this.t >= HIDE_COUNT + HIDE_TIME) G.endRound();
  },
  onFall(r) { r.reset(rand(-10, 10), 2, rand(-10, 10), 0); },
  // who qualifies: the hiders that were never found, or the seekers if they found everybody
  survivors() { const left = G.runners.filter((r) => r.hider && !r.out); return left.length ? left : G.runners.filter((r) => r.seeker); },
  hudInfo() {
    const left = G.runners.filter((r) => r.hider && !r.out).length, tl = this.phase === 'hide' ? HIDE_COUNT - this.t : HIDE_COUNT + HIDE_TIME - this.t, m = Math.max(0, Math.ceil(tl));
    return { value: left, label: (this.phase === 'hide' ? t('Hide! Seekers come out in') : t('Hiders left · time')) + ' ' + Math.floor(m / 60) + ':' + String(m % 60).padStart(2, '0') };
  },
  target(r, dt) {
    const p = r.pos, ai = r.ai;
    if (r.seeker) {
      if (this.phase === 'hide') return { x: p.x, z: p.z, stop: true };
      // chase a hider you can see
      let see = null, sd = 13; for (const h of G.runners) { if (!h.hider || h.out || h.disg) continue; const d = Math.hypot(h.pos.x - p.x, h.pos.z - p.z); if (d < sd) { sd = d; see = h; } }
      if (see) return { x: see.pos.x, z: see.pos.z, near: 0.1 };
      // otherwise walk to something that could be a hider and bonk it
      if (!ai.sus || ai.susT <= 0) {
        const near = []; for (const q of this.props) if (Math.hypot(q.x - p.x, q.z - p.z) < 16) near.push({ x: q.x, z: q.z });
        for (const h of G.runners) if (h.hider && !h.out && h.disg && Math.hypot(h.pos.x - p.x, h.pos.z - p.z) < 16 && Math.random() < 0.3) near.push({ x: h.pos.x, z: h.pos.z, h });
        ai.sus = near.length && Math.random() < 0.8 ? pick(near) : { x: rand(-24, 24), z: rand(-24, 24) }; ai.susT = rand(4.5, 8);
      }
      ai.susT -= dt; const s = ai.sus.h && !ai.sus.h.out ? ai.sus.h.pos : ai.sus, dx = s.x - p.x, dz = s.z - p.z, d = Math.hypot(dx, dz);
      if (d < 1.9) { r.facing = Math.atan2(dx, dz); if ((r.swingCd || 0) <= 0 && r.stunT <= 0) { r.input.push = true; r.swingCd = rand(0.8, 1.4); ai.susT = Math.min(ai.susT, 0.9); } return { x: p.x, z: p.z, stop: true }; }
      return { x: s.x, z: s.z, near: 1.4 };
    }
    if (!r.hider) return { x: p.x, z: p.z, stop: true };
    // hiders: pick a spot right next to a real prop that looks like you, go there and freeze
    const danger = G.runners.find((s) => s.seeker && !s.out && this.phase === 'seek' && Math.hypot(s.pos.x - p.x, s.pos.z - p.z) < 3.2);
    if (danger && !ai.fled && Math.random() < 0.35) { ai.fled = true; ai.spot = null; }
    if (!danger) ai.fled = false;
    if (!ai.spot) {
      const same = this.props.filter((q) => q.name === r.prop?.name && Math.hypot(q.x, q.z) > 6), q = pick(same.length ? same : this.props), a = rand(0, PI * 2);
      ai.spot = { x: clamp(q.x + Math.cos(a) * 1.9, -this.H + 1.5, this.H - 1.5), z: clamp(q.z + Math.sin(a) * 1.9, -this.H + 1.5, this.H - 1.5) };
    }
    if (Math.hypot(ai.spot.x - p.x, ai.spot.z - p.z) < 0.6) return { x: p.x, z: p.z, stop: true };
    return { x: ai.spot.x, z: ai.spot.z, near: 0.3 };
  },
  cleanup() { this.eyes(false); this.fake.clear?.(); if (this.tapOn) { canvas.removeEventListener('pointerdown', this.onDown); canvas.removeEventListener('pointerup', this.onUp); this.tapOn = false; } },
};

// ======================================================================= SUMO RING
// A round island of tiles. Every few seconds its outer ring falls into the sea. Push everyone off, stay on!
const SUMO_RINGS = [15, 12.5, 10, 8, 6, 4.2];
const sumo = {
  id: 'sumo', name: t('Sumo Ring'), short: t('Sumo'), kind: 'survival', icon: 'hex',
  desc: t('Push everyone off the round island! Its edge falls away every few seconds, so the ring gets smaller and smaller'), weapons: t('Super push + Grab'),
  build() {
    const L = new Level({ killY: -12, pickupPool: [{ id: 'push', w: 3 }, { id: 'freeze', w: 1 }] }); G.level = L;
    const cells = [], N = 15;
    for (let x = -N; x <= N; x++) for (let z = -N; z <= N; z++) { const d = Math.hypot(x, z) * 1; if (d < N + 0.3) cells.push({ x: x * 1, z: z * 1, color: [0xffe0a3, 0xffc6d9, 0xc8f0ff, 0xd8ffc2][Math.min(3, Math.floor(d / 4))] }); }
    this.g = tileGrid(L, 'Cube_Grass_Single', cells, 0.5, 0);
    for (const tl of this.g.tiles) tl.d = Math.hypot(tl.x, tl.z);
    // a rope ring on the floor and spinning bumpers in the middle
    const rope = new THREE.Mesh(new THREE.TorusGeometry(4, 0.12, 8, 64), new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: 0xff7ab8, emissiveIntensity: 0.6 })); rope.rotation.x = -PI / 2; rope.position.y = 0.08; L.root.add(rope);
    L.sweeper(0, 0, 0, 3.6, 0.7);
    for (let k = 0; k < 4; k++) { const a = (k / 4) * PI * 2 + 0.4; L.pickup(Math.cos(a) * 7, 0, Math.sin(a) * 7); }
    for (let k = 0; k < 12; k++) { const a = rand(0, PI * 2), d = rand(22, 36); L.model(pick(['Rock_1', 'Rock_2']), Math.cos(a) * d, -9, Math.sin(a) * d, rand(1.5, 3), rand(0, 6)); }
    L.scenery(60, -60, 36, { towers: [[-40, -18, 3], [44, 12, 3]] });
    this.t = 0; this.stage = 0; this.nextT = 18; this.warnT = 0;
    this.fly = [[0, 26, 24, 0, 0, 0], [16, 8, 6, 0, 1, 0], [0, 8, 13, 0, 1, 0]];
  },
  spawn(i, n) { const a = (i / n) * PI * 2; return { x: Math.cos(a) * 10, y: 0.3, z: Math.sin(a) * 10, facing: Math.atan2(-Math.cos(a), -Math.sin(a)) }; },
  update(dt) {
    this.t += dt; this.nextT -= dt;
    const edge = SUMO_RINGS[this.stage + 1];
    if (edge != null && this.nextT < 2.2 && !this.warned) { this.warned = true; toast(t('The edge is falling!'), 1.6); sfx.crack(); }
    for (const tl of this.g.tiles) {
      if (tl.state === 0 && edge != null && this.nextT < 2.2 && tl.d > edge) { this.g.tint(tl, new THREE.Color(0xff5050)); this.g.set(tl, tl.y + Math.sin(G.t * 50 + tl.d) * 0.05); }
      if (tl.state === 3) { tl.dropV -= 24 * dt; tl.dropY += tl.dropV * dt; this.g.set(tl, tl.dropY); if (tl.dropY < -40) tl.state = 4; }
    }
    if (edge != null && this.nextT <= 0) {
      for (const tl of this.g.tiles) if (tl.state === 0 && tl.d > edge) { tl.state = 3; tl.dropV = -(tl.d % 1) * 2; tl.dropY = tl.y; world.removeBody(tl.body); }
      this.stage++; this.nextT = 16 - this.stage * 1.5; this.warned = false; G.shake = 0.3;
    }
    if (this.t > 120) G.endRound();
  },
  onFall(r) { G.eliminate(r); },
  hudInfo() { return { value: G.runners.filter((r) => !r.out).length, label: t('Left · stay on the island!') }; },
  target(r, dt) {
    const p = r.pos, ai = r.ai, safe = (SUMO_RINGS[this.stage + 1] ?? SUMO_RINGS[this.stage]) - 1.2;
    // chase the closest rival but never walk off the edge
    let best = null, bd = 1e9; for (const o of G.runners) { if (o === r || o.out) continue; const d = Math.hypot(o.pos.x - p.x, o.pos.z - p.z); if (d < bd) { bd = d; best = o; } }
    let tx = best ? best.pos.x : 0, tz = best ? best.pos.z : 0; const l = Math.hypot(tx, tz); if (l > safe) { tx = tx / l * safe; tz = tz / l * safe; }
    if (Math.hypot(p.x, p.z) > safe + 0.5) { tx = 0; tz = 0; }
    ai.wob = (ai.wob || 0) + dt; return { x: tx + Math.sin(ai.wob) * 0.6, z: tz + Math.cos(ai.wob) * 0.6, near: 0.2 };
  },
};

Object.assign(MODES, { hill, hide, sumo });
MODE_LIST.push(hill, hide, sumo);
