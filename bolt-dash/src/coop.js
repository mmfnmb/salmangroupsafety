// Co-op games: everyone plays on the same side.
//  - King Bonk (boss): a giant cartoon robot in the middle of a round island. He slams the ground (jump the
//    wave), throws jelly blobs and spins a long candy bar. Star batteries appear on the island: carry one to a
//    cannon and it shoots him. Hit him 8 times to win. Falling off costs one of the team's hearts.
import { THREE, CANNON, G, V, PI, rand, pick, clamp, fx, sfx, toast, world, matGround, G_STATIC, G_RUNNER, G_BALL, G_PROJ, M } from './core.js';
import { t } from './i18n.js';
import { Level } from './level.js';
import { MODES, MODE_LIST } from './modes.js';
import { tileGrid } from './party.js';

const glow = (c, o) => new THREE.MeshBasicMaterial({ color: c, transparent: true, opacity: o, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide });
const std = (c, o = {}) => new THREE.MeshStandardMaterial({ color: c, roughness: 0.55, ...o });
const live = () => G.runners.filter((r) => !r.out);
// bots never walk off the round island by themselves (a hit can still throw them off)
function botLeash(R) {
  for (const r of G.runners) {
    if (r.out || r.isPlayer || r.isPlayer2 || r.isRemote || !r.grounded || r.state !== 'run') continue;
    const x = r.pos.x, z = r.pos.z, d = Math.hypot(x, z); if (d < R - 1.4) continue;
    const v = r.body.velocity, ux = x / d, uz = z / d, out = v.x * ux + v.z * uz; if (out > 0) { v.x -= ux * out; v.z -= uz * out; }
  }
}
// an angle folded to -90..90 degrees (the bar has two ends, so it repeats every half turn)
const angMod = (a) => ((a % PI) + PI * 1.5) % PI - PI / 2;

// ---------------------------------------------------------------- the boss bar (top of the screen)
let barEl = null;
function bossBar(on, name, hp, max, sub, mood) {
  if (!on) { barEl?.remove(); barEl = null; return; }
  if (!barEl) {
    barEl = document.createElement('div'); barEl.id = 'bossBar';
    barEl.innerHTML = `<style>#bossBar{position:fixed;left:50%;top:calc(env(safe-area-inset-top) + 6px);transform:translateX(-50%);z-index:6;width:min(420px,62vw);pointer-events:none;text-align:center;font-family:var(--display)}
#bossBar b{display:block;color:#fff;font-size:20px;text-shadow:0 3px 0 rgba(33,18,74,.55);letter-spacing:.02em}
#bossBar .hp{height:18px;border-radius:10px;background:rgba(33,18,74,.55);box-shadow:0 3px 0 rgba(33,18,74,.3);overflow:hidden;display:flex;gap:3px;padding:3px}
#bossBar .hp i{flex:1;border-radius:6px;background:linear-gradient(#ff8ad0,#ff4f9a);transition:opacity .3s,transform .3s}
#bossBar .hp i.gone{opacity:.12;transform:scaleY(.5)}
#bossBar.mad .hp i{background:linear-gradient(#ffb36a,#ff5a3d)}
#bossBar .hearts{margin-top:4px;font-size:15px;color:#fff;text-shadow:0 2px 0 rgba(33,18,74,.55)}</style><b></b><div class="hp"></div><div class="hearts"></div>`;
    document.body.appendChild(barEl);
  }
  const k = `${hp}/${max}/${sub}/${mood}`; if (barEl.dataset.last === k) return; barEl.dataset.last = k;
  barEl.querySelector('b').textContent = name;
  barEl.querySelector('.hp').innerHTML = Array.from({ length: max }, (_, i) => `<i class="${i < hp ? '' : 'gone'}"></i>`).join('');
  barEl.querySelector('.hearts').textContent = sub;
  barEl.classList.toggle('mad', mood === 'mad');
}

// ---------------------------------------------------------------- King Bonk himself (built from simple shapes)
function faceTex() {
  const cv = document.createElement('canvas'); cv.width = 256; cv.height = 160;
  const tx = new THREE.CanvasTexture(cv); tx.colorSpace = THREE.SRGBColorSpace;
  const draw = (mood) => {
    const x = cv.getContext('2d'); x.fillStyle = '#1b1240'; x.fillRect(0, 0, 256, 160);
    const eye = mood === 'mad' ? '#ff6a4a' : mood === 'hurt' ? '#ffffff' : mood === 'out' ? '#b8a8ff' : '#5ff0ff';
    x.strokeStyle = eye; x.fillStyle = eye; x.lineWidth = 12; x.lineCap = 'round';
    for (const ex of [78, 178]) {
      if (mood === 'hurt') { x.beginPath(); x.moveTo(ex - 20, 52); x.lineTo(ex + 20, 84); x.moveTo(ex + 20, 52); x.lineTo(ex - 20, 84); x.stroke(); }
      else if (mood === 'out') { x.beginPath(); for (let a = 0; a < 14; a += 0.3) { const rr = a * 1.8; x.lineTo(ex + Math.cos(a) * rr, 68 + Math.sin(a) * rr); } x.lineWidth = 6; x.stroke(); x.lineWidth = 12; }
      else { x.beginPath(); x.ellipse(ex, 68, 18, mood === 'mad' ? 15 : 24, 0, 0, PI * 2); x.fill(); x.fillStyle = '#ffffff'; x.beginPath(); x.arc(ex + 6, 60, 6, 0, PI * 2); x.fill(); x.fillStyle = eye; }
      if (mood === 'mad') { x.beginPath(); x.moveTo(ex - 26, ex < 128 ? 30 : 46); x.lineTo(ex + 26, ex < 128 ? 46 : 30); x.stroke(); }
    }
    x.beginPath();
    if (mood === 'mad') { x.moveTo(98, 128); x.quadraticCurveTo(128, 108, 158, 128); }
    else if (mood === 'hurt' || mood === 'out') { x.ellipse(128, 124, 16, 12, 0, 0, PI * 2); }
    else { x.moveTo(94, 116); x.quadraticCurveTo(128, 142, 162, 116); }
    x.stroke(); tx.needsUpdate = true;
  };
  return { tx, draw };
}
function makeBoss() {
  const g = new THREE.Group(), body = new THREE.Group(); g.add(body);
  const purple = std(0x7a5cff, { roughness: 0.35, metalness: 0.15 }), white = std(0xf6f2ff, { roughness: 0.4 }), gold = std(0xffc83d, { roughness: 0.3, metalness: 0.5, emissive: 0x6a4500, emissiveIntensity: 0.25 }), pink = std(0xff5fa2, { roughness: 0.4 });
  const belly = new THREE.Mesh(new THREE.SphereGeometry(2.6, 32, 24), purple); belly.scale.set(1, 1.08, 0.95); belly.position.y = 2.7; belly.castShadow = true; body.add(belly);
  const panel = new THREE.Mesh(new THREE.SphereGeometry(1.5, 24, 16, 0, PI * 2, 0, PI / 2.2), white); panel.rotation.x = PI / 2; panel.position.set(0, 2.0, 2.0); panel.scale.set(1, 1, 0.5); body.add(panel);
  // the screen face
  const screen = new THREE.Mesh(new THREE.BoxGeometry(2.9, 1.9, 0.5), std(0x2a1d5a, { roughness: 0.25 })); screen.position.set(0, 3.55, 2.42); screen.rotation.x = -0.12; body.add(screen);
  const face = faceTex(); face.draw('ok');
  const fm = new THREE.Mesh(new THREE.PlaneGeometry(2.6, 1.62), new THREE.MeshBasicMaterial({ map: face.tx, toneMapped: false })); fm.position.set(0, 3.57, 2.69); fm.rotation.x = -0.12; body.add(fm);
  // a little crown and an antenna with a ball
  const crown = new THREE.Group(); crown.position.set(0, 5.45, 0); body.add(crown);
  crown.add(new THREE.Mesh(new THREE.CylinderGeometry(0.85, 0.75, 0.5, 20, 1, true), gold));
  for (let k = 0; k < 5; k++) { const sp = new THREE.Mesh(new THREE.ConeGeometry(0.18, 0.5, 8), gold), a = (k / 5) * PI * 2; sp.position.set(Math.cos(a) * 0.8, 0.45, Math.sin(a) * 0.8); crown.add(sp); }
  const ant = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.07, 1.1, 8), white); ant.position.set(0.9, 5.6, -0.5); ant.rotation.z = -0.3; body.add(ant);
  const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.28, 16, 12), new THREE.MeshStandardMaterial({ color: 0xff5fa2, emissive: 0xff2a7a, emissiveIntensity: 0.8 })); bulb.position.set(1.08, 6.15, -0.5); body.add(bulb);
  // arms and hands, little feet
  const arms = [];
  for (const sx of [-1, 1]) {
    const sh = new THREE.Group(); sh.position.set(sx * 2.45, 3.0, 0); body.add(sh);
    const arm = new THREE.Mesh(new THREE.CylinderGeometry(0.38, 0.32, 1.8, 12), purple); arm.position.y = -0.8; sh.add(arm);
    const hand = new THREE.Mesh(new THREE.SphereGeometry(0.62, 16, 12), white); hand.position.y = -1.8; hand.castShadow = true; sh.add(hand);
    sh.rotation.z = sx * 0.35; arms.push(sh);
  }
  for (const sx of [-1, 1]) { const f = new THREE.Mesh(new THREE.SphereGeometry(0.8, 16, 10), pink); f.scale.set(1, 0.55, 1.35); f.position.set(sx * 1.2, 0.35, 0.3); f.castShadow = true; body.add(f); }
  // the long candy bar he spins (hidden until he does)
  const cv = document.createElement('canvas'); cv.width = 128; cv.height = 16; const x = cv.getContext('2d');
  for (let i = 0; i < 8; i++) { x.fillStyle = i % 2 ? '#ffffff' : '#ff4f7a'; x.fillRect(i * 16, 0, 16, 16); }
  const ct = new THREE.CanvasTexture(cv); ct.wrapS = THREE.RepeatWrapping; ct.repeat.set(8, 1); ct.colorSpace = THREE.SRGBColorSpace;
  const bar = new THREE.Mesh(new THREE.CylinderGeometry(0.36, 0.36, 20, 14), new THREE.MeshStandardMaterial({ map: ct, roughness: 0.35 }));
  bar.rotation.z = PI / 2; const barG = new THREE.Group(); barG.add(bar); barG.position.y = 0.55; barG.visible = false; g.add(barG);
  for (const ex of [-10, 10]) { const end = new THREE.Mesh(new THREE.SphereGeometry(0.55, 14, 10), pink); end.position.x = ex; barG.add(end); }
  // a soft shadow ring for the slam
  const shadow = new THREE.Mesh(new THREE.CircleGeometry(3, 32), new THREE.MeshBasicMaterial({ color: 0x1b1240, transparent: true, opacity: 0.25, depthWrite: false })); shadow.rotation.x = -PI / 2; shadow.position.y = 0.06; g.add(shadow);
  return { g, body, face, arms, barG, shadow, bulb, belly };
}

// a star battery: a gold star in a glowing ball
function battery() {
  const g = new THREE.Group();
  if (M.Star) { const s = M.Star.scene.clone(); const bb = new THREE.Box3().setFromObject(s), sz = Math.max(0.01, bb.max.y - bb.min.y); s.scale.setScalar(0.85 / sz); s.position.y = -0.1; g.add(s); }
  else g.add(new THREE.Mesh(new THREE.OctahedronGeometry(0.4), std(0xffd23f, { emissive: 0x8a5a00, emissiveIntensity: 0.6 })));
  g.add(new THREE.Mesh(new THREE.SphereGeometry(0.62, 16, 12), glow(0xffe27a, 0.28)));
  return g;
}

const ISL = 16.5, CANN = [PI / 4, (3 * PI) / 4, (5 * PI) / 4, (7 * PI) / 4].map((a) => ({ a, x: Math.cos(a) * 13.2, z: Math.sin(a) * 13.2 }));

const boss = {
  id: 'boss', name: t('King Bonk'), short: t('Boss'), kind: 'survival', coop: true, icon: 'star', camDist: 7.6, camPitch: 0.5, noItems: true, noLift: true, noAbilities: true, noPush: true, // (bots don't push or grab their teammates)
  desc: t('Everyone together against a giant robot! Carry star batteries to the cannons to hit him. Jump over his shock waves and his candy bar. Falling off costs a team heart'),
  weapons: t('Co-op · Push + Dive'),
  build() {
    const L = new Level({ killY: -10 }); G.level = L;
    // the round island: rings of coloured grass tiles
    const cells = [], N = Math.floor(ISL);
    for (let x = -N; x <= N; x++) for (let z = -N; z <= N; z++) { const d = Math.hypot(x, z); if (d < ISL) cells.push({ x, z, color: [0xd8ffc2, 0xc8f0ff, 0xffe0a3, 0xffc6d9][Math.min(3, Math.floor(d / 4.5))] }); }
    this.g = tileGrid(L, 'Cube_Grass_Single', cells, 0.5, 0);
    // King Bonk in the middle, with a round solid body so you bump off him
    this.B = makeBoss(); L.root.add(this.B.g);
    const sb = new CANNON.Body({ mass: 0, type: CANNON.Body.STATIC, material: matGround, collisionFilterGroup: G_STATIC, collisionFilterMask: G_RUNNER | G_BALL | G_PROJ });
    sb.addShape(new CANNON.Sphere(2.55)); sb.position.set(0, 2.6, 0); world.addBody(sb); L.bodies.push(sb); this.sb = sb;
    // four cannons on the edge, each on a glowing pad where you drop the battery
    this.cannons = CANN.map((c) => {
      const obj = L.model('Cannon', c.x, 0.55, c.z, 0.72, Math.atan2(-c.x, -c.z) - PI / 2);
      const pad = new THREE.Mesh(new THREE.RingGeometry(1.35, 1.75, 40), glow(0xffd23f, 0.7)); pad.rotation.x = -PI / 2; pad.position.set(c.x * 0.86, 0.07, c.z * 0.86); L.root.add(pad);
      const disc = new THREE.Mesh(new THREE.CircleGeometry(1.35, 40), new THREE.MeshStandardMaterial({ color: 0xffd23f, transparent: true, opacity: 0.3 })); disc.rotation.x = -PI / 2; disc.position.copy(pad.position); disc.position.y = 0.06; L.root.add(disc);
      return { ...c, obj, pad, px: c.x * 0.86, pz: c.z * 0.86, load: 0, cool: 0 };
    });
    for (const c of this.cannons) L.box(c.x, 0.6, c.z, 0.65, 0.6, 0.65);
    L.scenery(60, -60, 38, { towers: [[-42, -20, 3], [44, 16, 3]] });
    for (let k = 0; k < 10; k++) { const a = rand(0, PI * 2), d = rand(24, 36); L.model(pick(['Rock_1', 'Rock_2']), Math.cos(a) * d, -9, Math.sin(a) * d, rand(1.5, 3), rand(0, 6)); }
    this.hpMax = 8; this.hp = 8; this.heartsMax = 10; this.hearts = 10; this.time = 180; // (hp is set by the number of players in spawn)
    this.cores = []; this.coreT = 2; this.shots = []; this.blobs = []; this.puddles = []; this.waves = [];
    this.att = null; this.attT = 4.5; this.spinA = 0; this.mood = 'ok'; this.hurtT = 0; this.won = false; this.lost = false; this.endT = 0; this.t = 0;
    this.fly = [[0, 26, 30, 0, 3, 0], [14, 6, 14, 0, 4, 0], [0, 8, 17, 0, 3, 0]];
    this.dodge = [];
  },
  spawn(i, n) { if (i === 0) { this.hpMax = this.hp = clamp(8 + n, 10, 16); } const a = (i / n) * PI * 2 + 0.3; return { x: Math.cos(a) * 9.5, y: 0.3, z: Math.sin(a) * 9.5, facing: Math.atan2(-Math.cos(a), -Math.sin(a)) }; },
  ground(r) { return r.pos.y < 0.9; },
  // ---- the battery you carry
  drop(r, fling) {
    const c = r.core; if (!c) return;
    r.core = null; r.carrying = false; c.by = null; c.free = 0.8;
    let x = r.pos.x + (fling ? rand(-2, 2) : 0), z = r.pos.z + (fling ? rand(-2, 2) : 0); const d = Math.hypot(x, z);
    if (d > ISL - 2) { x *= (ISL - 2) / d; z *= (ISL - 2) / d; } if (d < 3.6) { const k = 3.6 / Math.max(0.1, d); x *= k; z *= k; }
    c.x = x; c.z = z; c.obj.position.set(x, 0.9, z);
    if (r.isPlayer) toast(t('You dropped the battery!'), 1.2);
  },
  onHit(r) { this.drop(r, true); },
  onShot(r) { this.drop(r, true); },
  // a battery pops out of his back and lands somewhere on the island (it can't be picked up mid-air)
  spawnCore() {
    const a = rand(0, PI * 2), d = rand(5.5, 12.5), x = Math.cos(a) * d, z = Math.sin(a) * d, o = battery(); o.position.set(0, 5.5, 0); G.level.root.add(o);
    fx.burst(V(0, 5.5, 0), 0xffd23f, 14, 5); sfx.boing(); this.cores.push({ obj: o, x, z, by: null, free: 1.1, fly: 0 });
  },
  setMood(m) { if (this.mood === m) return; this.mood = m; this.B.face.draw(m); },
  knockFrom(r, x, z, power, up = 7) {
    if (r.out || r.ghostT > 0) return; const dx = r.pos.x - x, dz = r.pos.z - z, d = Math.max(0.3, Math.hypot(dx, dz));
    r.knock({ x: (dx / d) * power, y: up, z: (dz / d) * power }, true); this.drop(r, true);
  },
  // ---- his moves
  startAttack() {
    const mad = this.hp <= this.hpMax / 2, list = ['slam', 'blobs', 'spin', 'slam', 'blobs'];
    const a = pick(list.filter((x) => x !== this.lastAtt || Math.random() < 0.2)); this.lastAtt = a;
    this.att = { id: a, t: 0, n: 0 };
    if (a === 'slam') { this.att.dur = mad ? 3.6 : 2.4; toast(t('He is jumping! Jump over the wave!'), 1.4); }
    else if (a === 'blobs') { this.att.dur = mad ? 3.4 : 2.6; this.att.count = mad ? 6 : 4; }
    else { this.att.dur = mad ? 7 : 5.5; this.att.sp = (mad ? 1.5 : 1.1) * (Math.random() < 0.5 ? 1 : -1); this.B.barG.visible = true; this.B.barG.scale.set(0.01, 1, 1); toast(t('Candy bar! Jump over it!'), 1.4); sfx.swing(); }
  },
  slamLand() {
    G.shake = 0.5; sfx.boom(); fx.burst(V(0, 0.4, 0), 0xffffff, 30, 9);
    this.waves.push({ r: 3, sp: this.hp <= this.hpMax / 2 ? 10.5 : 9, mesh: this.waveMesh() });
    for (const r of live()) if (Math.hypot(r.pos.x, r.pos.z) < 4.2) { this.knockFrom(r, 0, 0, 6, 7); }
  },
  // the shock wave: a low glowing band that grows (only its radius scales, so it stays thin)
  waveMesh() {
    const m = new THREE.Group(); m.position.y = 0.05;
    m.add(new THREE.Mesh(new THREE.CylinderGeometry(1, 1, 0.75, 72, 1, true), new THREE.MeshBasicMaterial({ color: 0x8fe6ff, transparent: true, opacity: 0.75, side: THREE.DoubleSide, depthWrite: false })));
    const top = new THREE.Mesh(new THREE.CylinderGeometry(1, 1, 0.12, 72, 1, true), new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.95, side: THREE.DoubleSide, depthWrite: false })); top.position.y = 0.4; m.add(top);
    m.children[0].position.y = 0.37; m.material = { set opacity(v) { m.children[0].material.opacity = v * 0.8; m.children[1].material.opacity = v; } };
    G.level.root.add(m); return m;
  },
  throwBlob() {
    const al = live(); if (!al.length) return;
    const tg = Math.random() < 0.35 && G.player && !G.player.out ? G.player : pick(al);
    const tx = clamp(tg.pos.x + tg.body.velocity.x * 0.6 + rand(-1, 1), -ISL, ISL), tz = clamp(tg.pos.z + tg.body.velocity.z * 0.6 + rand(-1, 1), -ISL, ISL);
    const mk = new THREE.Mesh(new THREE.RingGeometry(1.4, 1.8, 32), glow(0xff4f9a, 0.75)); mk.rotation.x = -PI / 2; mk.position.set(tx, 0.08, tz); G.level.root.add(mk);
    const o = new THREE.Mesh(new THREE.SphereGeometry(0.75, 18, 12), new THREE.MeshStandardMaterial({ color: 0xff7ac0, roughness: 0.15, transparent: true, opacity: 0.85, emissive: 0xff2a7a, emissiveIntensity: 0.2 }));
    const hx = this.B.arms[Math.random() < 0.5 ? 0 : 1].getWorldPosition(V()); o.position.copy(hx); G.level.root.add(o);
    this.blobs.push({ o, mk, sx: hx.x, sy: hx.y, sz: hx.z, tx, tz, t: 0, dur: 1.35 });
  },
  splat(b) {
    fx.burst(V(b.tx, 0.5, b.tz), 0xff7ac0, 18, 6); sfx.land();
    for (const r of live()) if (Math.hypot(r.pos.x - b.tx, r.pos.z - b.tz) < 1.9 && r.pos.y < 1.6) { this.knockFrom(r, b.tx, b.tz, 5, 6); }
    const pd = new THREE.Mesh(new THREE.CircleGeometry(1.7, 28), new THREE.MeshStandardMaterial({ color: 0xff7ac0, roughness: 0.1, transparent: true, opacity: 0.7 })); pd.rotation.x = -PI / 2; pd.position.set(b.tx, 0.07, b.tz); G.level.root.add(pd);
    this.puddles.push({ o: pd, x: b.tx, z: b.tz, t: 5 });
  },
  hitBoss() {
    if (this.won) return;
    this.hp--; this.hurtT = 0.9; this.setMood('hurt'); G.shake = 0.45; sfx.boom();
    fx.burst(V(0, 3.4, 0), 0xffd23f, 40, 10, 1.3); fx.burst(V(0, 3.4, 0), 0xffffff, 20, 7);
    if (this.hp <= 0) { this.won = true; this.endT = 3.2; this.att = null; this.B.barG.visible = false; this.setMood('out'); toast(t('You beat King Bonk!'), 3); sfx.win(); }
    else if (this.hp === Math.floor(this.hpMax / 2)) { toast(t('King Bonk is angry now! He is faster'), 2.2); }
    else toast(t('Bonk! {n} more hits', { n: this.hp }), 1.4);
  },
  update(dt) {
    this.t += dt; const B = this.B; botLeash(ISL);
    if (!this.won && !this.lost) this.time -= dt;
    // the end: he spins, wobbles and pops into confetti, or the time / hearts run out
    if (this.won) {
      this.endT -= dt; B.body.rotation.y += dt * (8 - this.endT * 2); B.g.scale.setScalar(Math.max(0.05, 0.3 + this.endT * 0.25));
      if (this.endT < 1.2 && !this.popped) { this.popped = true; fx.confetti(V(0, 4, 0), 260); fx.burst(V(0, 3, 0), 0xff5fa2, 60, 12, 1.6); B.g.visible = false; world.removeBody(this.sb); G.level.bodies.splice(G.level.bodies.indexOf(this.sb), 1); }
      if (this.endT <= 0) { this.won = 2; G.endRound(); }
      this.bar(); return;
    }
    if (!this.lost && (this.hearts <= 0 || this.time <= 0)) { this.lost = true; this.endT = 2; this.setMood('ok'); toast(this.hearts <= 0 ? t('No hearts left! King Bonk wins this time') : t('Time is up! King Bonk wins this time'), 2.6); for (const a of B.arms) a.rotation.x = -2.6; }
    if (this.lost) { this.endT -= dt; B.body.position.y = Math.abs(Math.sin(this.t * 9)) * 0.5; if (this.endT <= 0 && this.lost !== 2) { this.lost = 2; G.endRound(); } this.bar(); return; }
    // look at the closest player, bob and breathe
    const al = live(); let near = null, nd = 1e9; for (const r of al) { const d = Math.hypot(r.pos.x, r.pos.z); if (d < nd) { nd = d; near = r; } }
    if (this.hurtT > 0) { this.hurtT -= dt; if (this.hurtT <= 0) this.setMood(this.hp <= this.hpMax / 2 ? 'mad' : 'ok'); }
    B.bulb.material.emissiveIntensity = 0.6 + Math.sin(this.t * 6) * 0.4;
    // attacks
    if (!this.att) { this.attT -= dt; if (near && (!this.spinning)) { const want = Math.atan2(near.pos.x, near.pos.z); let dy = want - B.body.rotation.y; dy = Math.atan2(Math.sin(dy), Math.cos(dy)); B.body.rotation.y += dy * Math.min(1, dt * 3); } B.body.position.y = Math.sin(this.t * 2.2) * 0.12; B.body.scale.set(1, 1 + Math.sin(this.t * 2.2) * 0.02, 1); for (const [k, a] of B.arms.entries()) a.rotation.x = Math.sin(this.t * 2 + k * PI) * 0.25; if (this.attT <= 0) this.startAttack(); }
    else {
      const A = this.att; A.t += dt;
      if (A.id === 'slam') { // crouch, jump up, land; mad: twice
        const per = 1.2, k = A.t % per, cyc = Math.floor(A.t / per), jumps = this.hp <= this.hpMax / 2 ? 2 : 1;
        if (cyc < jumps) {
          const h = k < 0.3 ? -0.4 * (k / 0.3) : Math.sin(((k - 0.3) / 0.9) * PI) * 4.5; B.body.position.y = h; B.body.scale.set(1 + (k < 0.3 ? k : 0) * 0.5, 1 - (k < 0.3 ? k : 0) * 0.6, 1 + (k < 0.3 ? k : 0) * 0.5);
          B.shadow.scale.setScalar(1 - Math.max(0, h) * 0.08);
          for (const a of B.arms) a.rotation.x = k < 0.3 ? 0.4 : -2.2;
          if (k > 1.13 && A.n <= cyc) { A.n = cyc + 1; this.slamLand(); }
        } else { B.body.position.y = 0; B.body.scale.set(1, 1, 1); for (const a of B.arms) a.rotation.x = 0; }
      } else if (A.id === 'blobs') {
        const every = A.dur / (A.count + 1);
        B.arms[A.n % 2].rotation.x = -1.6 - Math.sin(A.t * 12) * 0.3;
        if (A.t > every * (A.n + 1) && A.n < A.count) { A.n++; this.throwBlob(); }
      } else if (A.id === 'spin') {
        const grow = clamp(A.t / 0.6, 0, 1), shrink = clamp((A.dur - A.t) / 0.5, 0, 1); B.barG.scale.set(Math.min(grow, shrink), 1, 1);
        const sp = A.sp * clamp(A.t / 1.2, 0.35, 1), prevA = this.spinA; this.spinA += sp * dt; B.barG.rotation.y = this.spinA; B.body.rotation.y = this.spinA + PI / 2;
        // the bar hits anyone on the ground it sweeps through (jump to clear it); checked between frames so it never skips you
        if (grow >= 1 && shrink >= 1) for (const r of al) {
          const d = Math.hypot(r.pos.x, r.pos.z); if (d < 2.8 || d > 10.4 || r.pos.y > 1.05) continue;
          const ang = Math.atan2(-r.pos.z, r.pos.x), da = angMod(ang - this.spinA), db = angMod(ang - prevA);
          if (Math.abs(da) * d < 0.45 || (Math.sign(da) !== Math.sign(db) && Math.abs(da) < 0.6)) { const tx = -Math.sin(ang) * Math.sign(sp), tz = -Math.cos(ang) * Math.sign(sp); r.knock({ x: tx * 3.5 - (r.pos.x / d) * 2, y: 8, z: tz * 3.5 - (r.pos.z / d) * 2 }, true); this.drop(r, true); } // up and a bit inwards, so the bar doesn't throw you off
        }
      }
      if (A.t >= A.dur) { this.att = null; B.barG.visible = false; B.body.scale.set(1, 1, 1); this.attT = this.hp <= this.hpMax / 2 ? rand(1.6, 2.6) : rand(2.6, 3.8); if (this.cores.length < 2) this.spawnCore(); }
    }
    // shock waves roll out: on the ground when it passes you = flying
    for (let i = this.waves.length - 1; i >= 0; i--) {
      const w = this.waves[i], pr = w.r; w.r += w.sp * dt; w.mesh.scale.set(w.r, 1, w.r); w.mesh.material.opacity = clamp((ISL + 1 - w.r) / 4, 0, 0.9);
      for (const r of al) { const d = Math.hypot(r.pos.x, r.pos.z); if (d > pr - 0.45 && d <= w.r + 0.45 && r.grounded && r.pos.y < 0.8) { this.knockFrom(r, 0, 0, 7, 7.5); } }
      if (w.r > ISL + 1) { w.mesh.removeFromParent(); for (const c of w.mesh.children) { c.geometry.dispose(); c.material.dispose(); } this.waves.splice(i, 1); }
    }
    // jelly blobs fly in an arc and splat
    for (let i = this.blobs.length - 1; i >= 0; i--) {
      const b = this.blobs[i]; b.t += dt; const k = clamp(b.t / b.dur, 0, 1);
      b.o.position.set(b.sx + (b.tx - b.sx) * k, b.sy + (0.6 - b.sy) * k + Math.sin(k * PI) * 7, b.sz + (b.tz - b.sz) * k); b.o.scale.setScalar(1 + Math.sin(k * PI * 6) * 0.08);
      b.mk.material.opacity = 0.4 + k * 0.5; b.mk.scale.setScalar(1.2 - k * 0.3);
      if (k >= 1) { this.splat(b); b.o.removeFromParent(); b.mk.removeFromParent(); this.blobs.splice(i, 1); }
    }
    for (let i = this.puddles.length - 1; i >= 0; i--) { const p = this.puddles[i]; p.t -= dt; p.o.material.opacity = Math.min(0.7, p.t * 0.5); for (const r of al) if (r.grounded && Math.hypot(r.pos.x - p.x, r.pos.z - p.z) < 1.7) r.slow(0.4); if (p.t <= 0) { p.o.removeFromParent(); this.puddles.splice(i, 1); } }
    // batteries: keep two on the island; carry one to a cannon pad
    this.coreT -= dt;
    if (this.coreT <= 0 && this.cores.length < 1) { this.coreT = rand(8, 11); this.spawnCore(); }
    for (let i = this.cores.length - 1; i >= 0; i--) {
      const c = this.cores[i]; c.free -= dt;
      if (c.by) {
        const r = c.by; if (r.out || r.state === 'tumble' || r.lifter) { this.drop(r, true); continue; }
        c.obj.position.set(r.pos.x, r.pos.y + 2.1 + Math.sin(G.t * 8) * 0.06, r.pos.z); c.obj.rotation.y += dt * 3;
        for (const cn of this.cannons) if (cn.cool <= 0 && Math.hypot(r.pos.x - cn.px, r.pos.z - cn.pz) < 1.75) { // load it!
          r.core = null; r.carrying = false; c.obj.removeFromParent(); this.cores.splice(i, 1);
          cn.load = 0.9; cn.cool = 2.2; cn.by = r; sfx.pickup(); fx.burst(V(cn.px, 1.2, cn.pz), 0xffd23f, 16, 5);
          if (r.isPlayer) toast(t('Loaded! Fire!'), 1); break;
        }
        continue;
      }
      if (c.fly != null) { c.fly += dt; const k = clamp(c.fly / 1.1, 0, 1); c.obj.position.set(c.x * k, 5.5 + (0.9 - 5.5) * k + Math.sin(k * PI) * 4, c.z * k); if (k >= 1) { c.fly = null; fx.burst(V(c.x, 0.8, c.z), 0xffd23f, 10, 4); } continue; }
      c.obj.rotation.y += dt * 2; c.obj.position.y = 0.9 + Math.sin(G.t * 3 + c.x) * 0.15;
      if (c.free > 0) continue;
      for (const r of al) { if (r.core || r.state === 'tumble' || r.lifter || r.busy || r.carrying) continue; if (Math.hypot(r.pos.x - c.x, r.pos.z - c.z) < 1.25 && r.pos.y < 2) { c.by = r; r.core = c; r.carrying = true; fx.burst(c.obj.position.clone(), 0xffffff, 8, 3); if (r.isPlayer) { sfx.pickup(); toast(t('Take it to a cannon!'), 1.3); } break; } }
    }
    // cannons: load, then fire a big ball in an arc at him
    for (const cn of this.cannons) {
      cn.cool -= dt; cn.pad.material.opacity = cn.cool > 0 ? 0.25 : 0.55 + Math.sin(this.t * 5) * 0.2;
      if (cn.load > 0) { cn.load -= dt; cn.obj.scale.setScalar(0.72 * (1 + Math.sin(cn.load * 30) * 0.06)); if (cn.load <= 0) this.fire(cn); }
    }
    for (let i = this.shots.length - 1; i >= 0; i--) {
      const s = this.shots[i]; s.t += dt; const k = clamp(s.t / 0.9, 0, 1);
      s.o.position.set(s.sx * (1 - k), 1.8 + (3.4 - 1.8) * k + Math.sin(k * PI) * 5, s.sz * (1 - k));
      if (k >= 1) { s.o.removeFromParent(); this.shots.splice(i, 1); this.hitBoss(); }
    }
    this.bar();
  },
  fire(cn) {
    const o = M.Cannonball ? M.Cannonball.scene.clone() : new THREE.Mesh(new THREE.SphereGeometry(0.6, 16, 12), std(0x333344)); o.scale.setScalar(1.3); o.position.set(cn.x, 1.4, cn.z); G.level.root.add(o);
    this.shots.push({ o, sx: cn.x, sz: cn.z, t: 0 }); fx.burst(V(cn.x, 1.9, cn.z), 0xdddddd, 18, 5); sfx.boom();
  },
  bar() { bossBar(true, t('King Bonk'), Math.max(0, this.hp), this.hpMax, t('Team hearts') + ' ' + '❤'.repeat(Math.max(0, this.hearts)) + '♡'.repeat(Math.max(0, this.heartsMax - this.hearts)), this.mood); },
  onFall(r) {
    this.drop(r, false);
    if (!this.won && !this.lost) { this.hearts--; if (r.isPlayer) toast(this.hearts > 0 ? t('You fell! -1 team heart') : t('No hearts left!'), 1.5); }
    const a = rand(0, PI * 2); r.reset(Math.cos(a) * 9, 5, Math.sin(a) * 9, Math.atan2(-Math.cos(a), -Math.sin(a)));
  },
  hudInfo() { return { value: Math.max(0, Math.ceil(this.time)), label: t('Seconds left · beat him together!') }; },
  // everyone wins together (or nobody)
  survivors() { return this.won ? [...G.runners] : []; },
  goalText: () => t('Beat King Bonk together'),
  resultText() { return this.won ? t('King Bonk is beaten! Everyone wins') : t('King Bonk won this time. Try again!'); },
  target(r, dt) {
    const p = r.pos, ai = r.ai, d0 = Math.hypot(p.x, p.z), out = { noDodge: true };
    // jump the shock wave and the candy bar
    for (const w of this.waves) if (w.r < d0 && d0 - w.r < 0.9 + w.sp * 0.06 && Math.random() < 0.5 + ai.skill * 0.5) out.jump = true;
    if (this.att?.id === 'spin' && d0 > 2.8 && d0 < 10.8) {
      const ang = Math.atan2(-p.z, p.x), da = angMod(ang - this.spinA), toward = Math.sign(da) === Math.sign(this.att.sp);
      if (toward && Math.abs(da) * d0 < 1.6 && Math.abs(da) * d0 > 0.4 && Math.random() < 0.55 + ai.skill * 0.45) out.jump = true;
    }
    // stay away from where a blob will land
    const safe = (x, z) => { const d = Math.hypot(x, z); if (d > 13.5) { x *= 13.5 / d; z *= 13.5 / d; } if (d < 4) { const k = 4 / Math.max(0.2, d); x *= k; z *= k; } return { x, z }; };
    for (const b of this.blobs) { const dx = p.x - b.tx, dz = p.z - b.tz, dd = Math.hypot(dx, dz); if (dd < 2.6) { const k = 4 / Math.max(0.3, dd); return { ...out, ...safe(p.x + dx * k, p.z + dz * k), near: 0.2 }; } }
    if (r.core) { // to the closest ready cannon pad
      let best = this.cannons[0], bd = 1e9; for (const c of this.cannons) { const d = Math.hypot(c.px - p.x, c.pz - p.z) + (c.cool > 0 ? 12 : 0); if (d < bd) { bd = d; best = c; } }
      return { ...out, x: best.px, z: best.pz, near: 0.1, speed: 1 };
    }
    ai.coreT = (ai.coreT || 0) - dt;
    if (!ai.core || ai.core.by || !this.cores.includes(ai.core) || ai.coreT <= 0) {
      let best = null, bs = 1e9; for (const c of this.cores) { if (c.by) continue; const mates = G.runners.filter((o) => o !== r && o.ai?.core === c).length; const s = Math.hypot(c.x - p.x, c.z - p.z) + mates * 9; if (s < bs) { bs = s; best = c; } }
      ai.core = best; ai.coreT = rand(1, 2);
    }
    if (ai.core) return { ...out, ...safe(ai.core.x, ai.core.z), near: 0.15 };
    // nothing to fetch: hang around the middle ring
    ai.wob = (ai.wob || rand(0, 6)) + dt * 0.4; return { ...out, ...safe(Math.cos(ai.wob + r.i) * 9, Math.sin(ai.wob + r.i) * 9), near: 0.6 };
  },
  cleanup() {
    bossBar(false);
    for (const r of G.runners || []) { r.core = null; r.carrying = false; }
  },
};
MODES.boss = boss; MODE_LIST.push(boss);

// ---------------------------------------------------------------- Jelly Rush: protect the giant cake
//  Waves of hungry jellies hop in from the edge of the island to eat the cake in the middle.
//  Push them, dive into them or bump them off the island. Big ones need a few hits; gold ones give coins.
//  Keep at least one slice of cake through all 5 waves and everyone wins.
const JR = 15.5, CAKE_R = 2.9;
const JELLY = {
  small: { col: 0x6fe07a, r: 0.55, hp: 1, sp: 2.6, kb: 1 },
  fast: { col: 0xff9a3d, r: 0.45, hp: 1, sp: 4.3, kb: 1.15 },
  big: { col: 0x9b6bff, r: 0.95, hp: 3, sp: 1.8, kb: 0.6 },
  gold: { col: 0xffcc33, r: 0.55, hp: 1, sp: 3.2, kb: 1, gold: true },
  king: { col: 0xff5fa2, r: 1.7, hp: 9, sp: 1.3, kb: 0.35 },
};
const WAVES = [['small', 6], ['small', 7, 'fast', 3], ['small', 7, 'big', 2, 'gold', 1], ['small', 6, 'fast', 5, 'big', 3], ['king', 1, 'small', 6, 'fast', 3, 'gold', 1]];
function jellyMesh(kind) {
  const J = JELLY[kind], g = new THREE.Group();
  const m = new THREE.Mesh(new THREE.SphereGeometry(J.r, 22, 16), new THREE.MeshStandardMaterial({ color: J.col, roughness: 0.15, metalness: J.gold ? 0.4 : 0, transparent: true, opacity: 0.88, emissive: J.col, emissiveIntensity: 0.12 }));
  m.scale.y = 0.85; m.position.y = J.r * 0.85; m.castShadow = true; g.add(m);
  const white = new THREE.MeshBasicMaterial({ color: 0xffffff }), black = new THREE.MeshBasicMaterial({ color: 0x1b1240 });
  for (const sx of [-1, 1]) {
    const e = new THREE.Mesh(new THREE.SphereGeometry(J.r * 0.22, 12, 8), white); e.position.set(sx * J.r * 0.33, J.r * 1.05, J.r * 0.72); g.add(e);
    const pu = new THREE.Mesh(new THREE.SphereGeometry(J.r * 0.11, 8, 6), black); pu.position.set(sx * J.r * 0.33, J.r * 1.05, J.r * 0.9); g.add(pu);
  }
  const mouth = new THREE.Mesh(new THREE.TorusGeometry(J.r * 0.16, J.r * 0.04, 6, 12, PI), black); mouth.position.set(0, J.r * 0.72, J.r * 0.84); mouth.rotation.z = PI; g.add(mouth);
  if (kind === 'king') { const c = new THREE.Group(), gold = std(0xffc83d, { metalness: 0.5, roughness: 0.3 }); c.add(new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.5, 0.35, 16, 1, true), gold)); for (let k = 0; k < 5; k++) { const sp = new THREE.Mesh(new THREE.ConeGeometry(0.12, 0.35, 6), gold), a = (k / 5) * PI * 2; sp.position.set(Math.cos(a) * 0.52, 0.3, Math.sin(a) * 0.52); c.add(sp); } c.position.y = J.r * 1.75; g.add(c); }
  g.userData.body = m; return g;
}
function makeCake() {
  const g = new THREE.Group(), tiers = [[2.9, 1.1, 0xffd6e8], [2.1, 1.0, 0xfff4d6], [1.35, 0.9, 0xd6f4ff]];
  let y = 0;
  for (const [r, h, c] of tiers) {
    const t1 = new THREE.Mesh(new THREE.CylinderGeometry(r, r, h, 40), std(c, { roughness: 0.6 })); t1.position.y = y + h / 2; t1.castShadow = true; g.add(t1);
    const fr = new THREE.Mesh(new THREE.TorusGeometry(r, 0.16, 8, 40), std(0xffffff, { roughness: 0.4 })); fr.rotation.x = PI / 2; fr.position.y = y + h; g.add(fr);
    for (let k = 0; k < Math.round(r * 5); k++) { const a = (k / Math.round(r * 5)) * PI * 2, d = new THREE.Mesh(new THREE.SphereGeometry(0.13, 8, 6), std(pick([0xff5fa2, 0x5bc8ff, 0xffd23f, 0x4be37a]))); d.position.set(Math.cos(a) * r, y + h * 0.5, Math.sin(a) * r); g.add(d); }
    y += h;
  }
  for (let k = 0; k < 5; k++) { const a = (k / 5) * PI * 2, c = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.07, 0.6, 8), std(pick([0xff5fa2, 0x5bc8ff, 0xffd23f]))); c.position.set(Math.cos(a) * 0.75, y + 0.3, Math.sin(a) * 0.75); g.add(c); const fl = new THREE.Mesh(new THREE.SphereGeometry(0.1, 8, 6), new THREE.MeshBasicMaterial({ color: 0xffb03a })); fl.scale.y = 1.6; fl.position.set(c.position.x, y + 0.7, c.position.z); g.add(fl); }
  const ch = new THREE.Mesh(new THREE.SphereGeometry(0.32, 14, 10), std(0xe8203a, { roughness: 0.2 })); ch.position.y = y + 0.25; g.add(ch);
  return g;
}

const jelly = {
  id: 'jelly', name: t('Jelly Rush'), short: t('Co-op'), kind: 'survival', coop: true, icon: 'star', camDist: 7, camPitch: 0.5, noItems: true, noLift: true, noAbilities: true, noPush: true, noDive: true, // (bots don't dive off the edge)
  desc: t('Hungry jellies hop in to eat the giant cake! Push them, dive into them or bump them off the island. Save the cake through 5 waves'),
  weapons: t('Co-op · Push + Dive'),
  build() {
    const L = new Level({ killY: -10 }); G.level = L;
    const cells = [], N = Math.floor(JR);
    for (let x = -N; x <= N; x++) for (let z = -N; z <= N; z++) { const d = Math.hypot(x, z); if (d < JR) cells.push({ x, z, color: [0xfff0c2, 0xffd8e8, 0xd8f4ff, 0xd8ffc2][Math.min(3, Math.floor(d / 4.2))] }); }
    this.g = tileGrid(L, 'Cube_Grass_Single', cells, 0.5, 0);
    this.cake = makeCake(); L.root.add(this.cake);
    const cb = new CANNON.Body({ mass: 0, type: CANNON.Body.STATIC, material: matGround, collisionFilterGroup: G_STATIC, collisionFilterMask: G_RUNNER | G_BALL | G_PROJ });
    cb.addShape(new CANNON.Cylinder(CAKE_R, CAKE_R, 3, 16)); cb.position.set(0, 1.5, 0); world.addBody(cb); L.bodies.push(cb);
    // candy canes and lollipops around the edge (just to look at)
    for (let k = 0; k < 10; k++) { const a = (k / 10) * PI * 2 + 0.2; L.model(pick(['k/candy-cane-red', 'k/candy-cane-green']), Math.cos(a) * (JR + 2.5), -4, Math.sin(a) * (JR + 2.5), 3.2, a); }
    L.scenery(60, -60, 38, { towers: [[-42, -22, 3], [44, 16, 3]] });
    this.jellies = []; this.slices = 16; this.slicesMax = 16; this.wave = -1; this.waveT = 3; this.queue = []; this.spawnT = 0; this.popped = 0; this.won = false; this.lost = false; this.endT = 0; this.t = 0; this.bitT = 0;
    this.fly = [[0, 24, 26, 0, 2, 0], [12, 6, 12, 0, 2, 0], [0, 7, 14, 0, 2, 0]];
  },
  spawn(i, n) { const a = (i / n) * PI * 2 + 0.3; return { x: Math.cos(a) * 5.5, y: 0.3, z: Math.sin(a) * 5.5, facing: Math.atan2(Math.cos(a), Math.sin(a)) }; },
  nextWave() {
    this.wave++; const w = WAVES[this.wave]; this.queue = [];
    // more players, more jellies
    const mul = clamp(G.runners.length / 6, 0.5, 1.4);
    for (let k = 0; k < w.length; k += 2) for (let n = 0; n < (w[k] === 'king' ? 1 : Math.round(w[k + 1] * mul)); n++) this.queue.push(w[k]);
    // shuffle, but the king comes first
    for (let i = this.queue.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [this.queue[i], this.queue[j]] = [this.queue[j], this.queue[i]]; }
    const ki = this.queue.indexOf('king'); if (ki > 0) { this.queue.splice(ki, 1); this.queue.unshift('king'); }
    this.spawnT = 0.5; toast(this.wave === WAVES.length - 1 ? t('Last wave: the Jelly King!') : t('Wave {n} of {m}!', { n: this.wave + 1, m: WAVES.length }), 2); sfx.go();
  },
  addJelly(kind) {
    const a = rand(0, PI * 2), J = JELLY[kind], o = jellyMesh(kind), x = Math.cos(a) * (JR - 0.8), z = Math.sin(a) * (JR - 0.8);
    o.position.set(x, 0, z); G.level.root.add(o); fx.burst(V(x, 0.6, z), J.col, 12, 4);
    this.jellies.push({ kind, o, x, y: 0, z, vx: 0, vy: 0, vz: 0, hp: J.hp, hop: rand(0, 1), hitT: 0, air: false, eat: 0 });
  },
  // knock one jelly away from a point (push, dive, bump)
  hitJelly(j, fromX, fromZ, power, r) {
    if (j.hitT > 0 || j.gone) return; const J = JELLY[j.kind], jd = Math.max(0.2, Math.hypot(j.x, j.z));
    // away from the hitter, bent outwards (so a jelly stuck on the cake can still be sent flying off)
    let dx = (j.x - fromX) / Math.max(0.2, Math.hypot(j.x - fromX, j.z - fromZ)) + (j.x / jd) * 0.9, dz = (j.z - fromZ) / Math.max(0.2, Math.hypot(j.x - fromX, j.z - fromZ)) + (j.z / jd) * 0.9; const d = Math.max(0.2, Math.hypot(dx, dz));
    j.hp--; j.hitT = 0.35; const p = power * J.kb * (j.hp > 0 ? 0.5 : 1);
    j.vx = (dx / d) * p; j.vz = (dz / d) * p; j.vy = 6 + p * 0.3; j.air = true; j.eat = 0; j.by = r;
    fx.burst(V(j.x, j.y + J.r, j.z), J.col, 10, 5); sfx.boing();
    if (r?.isPlayer && j.hp > 0) toast(t('Again! It is a big one'), 0.9);
  },
  onAnyPush(r) {
    const fx_ = Math.sin(r.facing), fz = Math.cos(r.facing);
    for (const j of this.jellies) { const dx = j.x - r.pos.x, dz = j.z - r.pos.z, d = Math.hypot(dx, dz); if (d < 2.1 + JELLY[j.kind].r && (dx * fx_ + dz * fz) / (d || 1) > 0.1 && Math.abs(j.y - r.pos.y) < 1.6) this.hitJelly(j, r.pos.x, r.pos.z, 16, r); }
  },
  update(dt) {
    this.t += dt; botLeash(JR);
    if (this.won || this.lost) { this.endT -= dt; if (this.endT <= 0 && !this.ended) { this.ended = true; G.endRound(); } this.bar(); this.animJellies(dt); return; }
    // waves
    if (!this.jellies.length && !this.queue.length) {
      if (this.wave >= WAVES.length - 1) { this.won = true; this.endT = 2.5; toast(t('The cake is safe! Everyone wins'), 3); sfx.win(); fx.confetti(V(0, 4, 0), 220); this.bar(); return; }
      this.waveT -= dt; if (this.waveT <= 0) { this.nextWave(); this.waveT = 3.5; }
    }
    if (this.queue.length) { this.spawnT -= dt; if (this.spawnT <= 0) { this.addJelly(this.queue.shift()); this.spawnT = this.wave >= 3 ? rand(0.35, 0.75) : rand(0.5, 1.0); if (Math.random() < 0.3 && this.queue.length) this.addJelly(this.queue.shift()); } }
    const al = live();
    for (let i = this.jellies.length - 1; i >= 0; i--) {
      const j = this.jellies[i], J = JELLY[j.kind]; j.hitT -= dt;
      const d = Math.hypot(j.x, j.z), onIsland = d < JR - 0.1;
      if (j.air || !onIsland) { // flying from a hit (or off the edge): fall
        j.vy -= 22 * dt; j.x += j.vx * dt; j.y += j.vy * dt; j.z += j.vz * dt; j.vx *= 1 - dt * 0.6; j.vz *= 1 - dt * 0.6;
        if (j.y <= 0 && Math.hypot(j.x, j.z) < JR - 0.1) { j.y = 0; j.air = false; j.vx = j.vz = 0; }
        if (j.y < -8) { // popped off the island!
          j.o.removeFromParent(); this.jellies.splice(i, 1); this.popped++; if (j.by) j.by.jellies = (j.by.jellies || 0) + 1;
          if (j.by?.isPlayer) { sfx.star(); if (J.gold) { G.addRunCoins?.(10); toast(t('Gold jelly! +10 coins'), 1.4); } }
          continue;
        }
      } else if (d > CAKE_R + J.r + 0.15) { // hop to the cake
        j.hop += dt * (J.sp / 2.2) * 2.4; const k = j.hop % 1, ux = -j.x / d, uz = -j.z / d;
        if (k < 0.6) { const s = J.sp * (this.wave >= 3 ? 1.7 : 1.45) * dt * 1.6; j.x += ux * s; j.z += uz * s; j.y = Math.sin((k / 0.6) * PI) * 0.45 * (J.r + 0.4); } else j.y = 0;
        j.o.rotation.y = Math.atan2(ux, uz);
      } else { // at the cake: nom nom
        j.y = Math.abs(Math.sin(this.t * 10 + i)) * 0.15; j.eat += dt;
        if (j.eat > 1.5) { j.eat = 0; this.slices--; this.bitT = 0.3; fx.burst(V(j.x * 0.8, 1.6, j.z * 0.8), 0xffd6e8, 10, 4); sfx.crack(); if (this.slices === 8) toast(t('Half the cake is gone! Hurry!'), 1.8); if (this.slices <= 0) { this.lost = true; this.endT = 2.4; toast(t('The jellies ate the cake!'), 2.6); sfx.lose(); } }
      }
      // bumped by someone running fast or diving
      if (!j.air && j.hitT <= 0) for (const r of al) {
        const dx = j.x - r.pos.x, dz = j.z - r.pos.z, dd = Math.hypot(dx, dz); if (dd > J.r + 0.6 || Math.abs(r.pos.y - j.y) > 1.4) continue;
        const v = r.body.velocity, sp = Math.hypot(v.x, v.z);
        if (r.state === 'dive') { this.hitJelly(j, r.pos.x, r.pos.z, 15, r); break; }
        if (sp > 5.5 && j.kind !== 'big' && j.kind !== 'king') { this.hitJelly(j, r.pos.x, r.pos.z, 5.5, r); break; }
        // otherwise they just push apart a little
        const k = (J.r + 0.6 - dd) * 0.5; j.x += (dx / (dd || 1)) * k; j.z += (dz / (dd || 1)) * k;
      }
      // jellies don't stack inside each other
      for (const o of this.jellies) { if (o === j || o.air || j.air) continue; const dx = j.x - o.x, dz = j.z - o.z, dd = Math.hypot(dx, dz), m = J.r + JELLY[o.kind].r; if (dd < m && dd > 0.01) { const k = (m - dd) * 0.5; j.x += (dx / dd) * k; j.z += (dz / dd) * k; } }
      j.o.position.set(j.x, j.y, j.z);
    }
    this.animJellies(dt);
    // the cake shrinks as it is eaten
    const s = 0.55 + 0.45 * (this.slices / this.slicesMax); this.cake.scale.set(s, s + (this.bitT > 0 ? Math.sin(this.t * 60) * 0.03 : 0), s); this.bitT -= dt;
    this.bar();
  },
  animJellies() { for (const j of this.jellies) { const b = j.o.userData.body, w = Math.sin(this.t * 9 + j.hop * 6) * 0.07; b.scale.set(1 + w, 0.85 - w, 1 + w); if (j.hitT > 0) b.material.emissiveIntensity = 0.6; else b.material.emissiveIntensity = 0.12; } },
  bar() {
    const left = this.jellies.length + this.queue.length;
    bossBar(true, t('Cake'), Math.max(0, this.slices), this.slicesMax, this.wave < 0 ? t('Get ready!') : t('Wave {n} of {m} · {k} jellies left', { n: this.wave + 1, m: WAVES.length, k: left }), this.slices <= 4 ? 'mad' : 'ok');
  },
  onFall(r) { this.fell = (this.fell || 0) + 1; const a = rand(0, PI * 2); r.reset(Math.cos(a) * 6, 5, Math.sin(a) * 6, a); if (r.isPlayer) toast(t('Back in! Save the cake!'), 1.2); },
  hudInfo() { return { value: this.popped, label: t('Jellies popped') }; },
  survivors() { return this.won ? [...G.runners] : []; },
  goalText: () => t('Save the cake together'),
  resultText() { const me = G.player?.jellies || 0; return (this.won ? t('The cake is safe! Everyone wins') : t('The jellies ate the cake. Try again!')) + ' · ' + t('You popped {n}', { n: me }); },
  target(r, dt) { const o = this.aim(r, dt); if (o) { const d = Math.hypot(o.x, o.z), m = JR - 1.8; if (d > m) { o.x *= m / d; o.z *= m / d; } } return o; }, // never past the edge
  aim(r, dt) {
    const p = r.pos, ai = r.ai;
    // the jelly closest to the cake; teammates spread over different ones
    ai.jT = (ai.jT || 0) - dt;
    if (!ai.j || ai.j.air || !this.jellies.includes(ai.j) || ai.jT <= 0) {
      let best = null, bs = 1e9; for (const j of this.jellies) { if (j.air) continue; const mates = G.runners.filter((o) => o !== r && o.ai?.j === j).length; const s = Math.hypot(j.x, j.z) * 1.2 + Math.hypot(j.x - p.x, j.z - p.z) + mates * (j.kind === 'big' || j.kind === 'king' ? 3 : 8); if (s < bs) { bs = s; best = j; } }
      ai.j = best; ai.jT = rand(0.8, 1.5);
    }
    const j = ai.j; if (!j) { ai.wob = (ai.wob || rand(0, 6)) + dt * 0.5; return { x: Math.cos(ai.wob + r.i) * 6, z: Math.sin(ai.wob + r.i) * 6, near: 0.6, noDodge: true }; }
    // come at it from the cake side, so the push sends it outwards
    const d = Math.max(0.3, Math.hypot(j.x, j.z)), ux = j.x / d, uz = j.z / d, reach = JELLY[j.kind].r + 1.1;
    const bx = j.x - ux * reach, bz = j.z - uz * reach, db = Math.hypot(bx - p.x, bz - p.z), dj = Math.hypot(j.x - p.x, j.z - p.z);
    // one on the cake: come at it from the side
    if (d < CAKE_R + JELLY[j.kind].r + 1.4) {
      const side = (p.x * uz - p.z * ux) > 0 ? 1 : -1, sx = j.x - uz * side * reach * -1, sz = j.z + ux * side * reach * -1;
      if (dj < reach + 0.7) { if (r.pushCd <= 0 && Math.random() < 0.5 + ai.skill * 0.5) r.input.push = true; return { x: j.x, z: j.z, near: reach - 0.3, noDodge: true }; }
      return { x: j.x + (-uz * side) * reach, z: j.z + (ux * side) * reach, near: 0.25, noDodge: true, sx, sz };
    }
    const inside = Math.hypot(p.x, p.z) < d - 0.3;
    if (inside && dj < reach + 0.9) { if (r.pushCd <= 0 && Math.random() < 0.5 + ai.skill * 0.5) r.input.push = true; return { x: j.x, z: j.z, near: reach - 0.3, noDodge: true }; }
    if (!inside && db > 1.2) { // go round it (not through it)
      const side = (p.x * uz - p.z * ux) > 0 ? 1 : -1, cx = j.x + (-uz * side) * (reach + 0.8) - ux * 0.6, cz = j.z + (ux * side) * (reach + 0.8) - uz * 0.6;
      return { x: cx, z: cz, near: 0.3, noDodge: true };
    }
    return { x: bx, z: bz, near: 0.25, noDodge: true };
  },
  cleanup() { bossBar(false); for (const r of G.runners || []) r.jellies = 0; },
};
MODES.jelly = jelly; MODE_LIST.push(jelly);
