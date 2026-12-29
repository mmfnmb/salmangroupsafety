// The character: physics body, movement, status effects, animation, bot brain.
import { camera, THREE, CANNON, M, G, V, PI, rand, pick, clamp, boneOffset, damp, scene, world, sfx, fx, puffs, SkeletonUtils, G_STATIC, G_RUNNER, G_HAZARD, G_BALL, G_PROJ, matRunner, freeModel } from './core.js';
import { abilityUpdate, useAbility, useUlt, aim, bones } from './abilities.js';
import { feel } from './vfx.js';
import { toast, save } from './core.js';
import { EMOTE, emotePose, bubble, trailTick, titleName, faceTex, EMOTE_FACE } from './style.js';
import { t } from './i18n.js';
const STORM_TIME = 14;
import { makeBody } from './chars.js';
import { dress, paint, holdItem, HAND, ITEM, skinFx, teamFlag, makePet, petPerk } from './cosmetics.js';

export const RUN = 10.5, AIR_ACC = 30, GROUND_ACC = 80, JUMP_V = 12.2, DIVE_V = 14.5;
const ray = new CANNON.RaycastResult();
// a name over the head (yours in gold, team mates in their colour); others' names show only when they are near
function nameTag(name, col, title) {
  const cv = document.createElement('canvas'), x = cv.getContext('2d'), f = '700 44px system-ui, sans-serif', f2 = '800 26px system-ui, sans-serif'; x.font = f;
  let w = Math.ceil(x.measureText(name).width) + 44; if (title) { x.font = f2; w = Math.max(w, Math.ceil(x.measureText(title).width) + 36); }
  w = Math.min(500, w); const H = title ? 96 : 64; cv.width = w; cv.height = H;
  x.font = f; x.fillStyle = 'rgba(20,16,40,0.55)'; x.beginPath(); x.roundRect(2, 4, w - 4, H - 8, 28); x.fill();
  x.fillStyle = col; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(name, w / 2, 34);
  // your title under the name, smaller (Profile > Title)
  if (title) { x.font = f2; x.fillStyle = '#b8f5dd'; x.fillText(title, w / 2, 72); }
  const tex = new THREE.CanvasTexture(cv); tex.colorSpace = THREE.SRGBColorSpace;
  const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, transparent: true, depthWrite: false })); sp.scale.set((w / 64) * 0.32, (H / 64) * 0.32, 1); sp.renderOrder = 5; return sp;
}
export function groundAt(x, y, z, depth = 2.5) {
  ray.reset();
  world.raycastClosest(new CANNON.Vec3(x, y + 1, z), new CANNON.Vec3(x, y - depth, z), { collisionFilterMask: G_STATIC | G_HAZARD, skipBackfaces: true }, ray);
  return ray.hasHit ? ray : null;
}
export function wallAhead(p, dx, dz, h = 0.45, dist = 1.1) {
  ray.reset();
  world.raycastClosest(new CANNON.Vec3(p.x, p.y + h, p.z), new CANNON.Vec3(p.x + dx * dist, p.y + h, p.z + dz * dist), { collisionFilterMask: G_STATIC | G_HAZARD, skipBackfaces: true }, ray);
  return ray.hasHit ? ray : null;
}

export class Runner {
  constructor({ i, isPlayer, isPlayer2 = false, equip, team = null, name = '', title = null, mate = false }) {
    this.i = i; this.isPlayer = isPlayer; this.isPlayer2 = isPlayer2; this.team = team; this.name = name;
    this.root = new THREE.Group(); scene.add(this.root);
    const body = makeBody(equip); this.model = body.model; this.base = body.base; this.kk = body.kk; this.clips = body.clips;
    this.model.rotation.order = 'YXZ'; // (turn first, then lean: so a dive or a roll leans the way you face)
    this.root.add(this.model);
    this.equip = { ...equip };
    dress(this.model, this.equip);
    if (team) teamFlag(this.model, team);
    this.pet = equip.pet ? makePet(equip.pet) : null; if (this.pet) scene.add(this.pet.o); this.perk = petPerk(equip);
    this.mixer = new THREE.AnimationMixer(this.model);
    this.actions = {};
    for (const clip of this.clips) { const n = clip.name.split('|').pop(); this.actions[n] = this.mixer.clipAction(clip); }
    for (const n of ['Jump', 'Jump_Land', 'HitReact', 'Wave', 'Yes', 'No', 'Punch', 'Death', 'Throw', 'Kick', 'Spin', 'Smash', 'JumpChop', 'Transform', 'Taunt', 'Dodge', 'Interact', 'Cheer']) if (this.actions[n]) { this.actions[n].setLoop(THREE.LoopOnce, 1); this.actions[n].clampWhenFinished = true; }
    this.cur = null; this.play('Idle');

    this.stars = new THREE.Group(); this.stars.visible = false; this.root.add(this.stars);
    for (let k = 0; k < 3; k++) { const s = M.Star.scene.clone(); s.scale.setScalar(0.2); this.stars.add(s); }
    if (isPlayer) {
      // arrow that floats over your own character
      const spin = new THREE.Group(), a = M.Arrow.scene.clone();
      a.rotation.set(PI / 2, 0, -PI / 2, 'ZYX'); a.scale.setScalar(0.36); a.position.x = 0;
      a.traverse((o) => { if (o.isMesh) { o.castShadow = false; o.material = o.material.clone(); o.material.emissive = new THREE.Color(0xff2a6a); o.material.emissiveIntensity = 0.35; } });
      spin.add(a); spin.position.y = 2.35; this.root.add(spin); this.marker = spin;
    }

    const sym = team && save.cb && save.cb !== 'off' ? { red: '▲ ', blue: '● ', green: '■ ', yellow: '★ ' }[team] || '' : ''; // colour-blind help: a shape for each team
    if (name) { this.tag = nameTag(sym + (mate ? '🤝 ' + name : name), isPlayer || isPlayer2 ? '#ffd23f' : mate ? '#7dffb0' : team ? ({ red: '#ff8a8a', blue: '#8ac4ff', green: '#8affb0', yellow: '#ffe68a' }[team] || '#ffffff') : '#ffffff', title ? titleName(title) : null); this.tag.position.y = isPlayer ? 2.95 : 2.55; this.root.add(this.tag); }
    this.body = new CANNON.Body({ mass: 1, material: matRunner, fixedRotation: true, linearDamping: 0.01, angularDamping: 0.4, collisionFilterGroup: G_RUNNER, collisionFilterMask: G_STATIC | G_RUNNER | G_HAZARD | G_BALL });
    this.body.addShape(new CANNON.Sphere(0.42), new CANNON.Vec3(0, 0.42, 0));
    this.body.addShape(new CANNON.Sphere(0.4), new CANNON.Vec3(0, 1.05, 0));
    this.body.userData = { runner: this };
    world.addBody(this.body);
    this.body.addEventListener('collide', (e) => this.onCollide(e));
    this.reset(0, 0, 0);
  }
  reset(x, y, z, facing = PI) {
    if (this.lifting) this.dropLift(false); if (this.lifter) this.lifter.dropLift(false); this.hang = null;
    this.body.position.set(x, y + 0.2, z); this.body.velocity.set(0, 0, 0); this.body.angularVelocity.set(0, 0, 0);
    this.body.quaternion.set(0, 0, 0, 1); this.body.fixedRotation = true; this.body.updateMassProperties();
    this.state = 'run'; this.stateT = 0; this.grounded = false; this.wasGrounded = true; this.coyote = 0; this.jumpBuf = 0; if (this.faceM) this.face(null);
    this.facing = facing; this.squash = 1; this.hitCool = 0; this.dived = false; this.spinT = 0; this.pound = false; this.rollAng = 0; this.climb = null; if (this.hands) this.hands.l = this.hands.r = null;
    this.frozenT = 0; this.confuseT = 0; this.slowT = 0; this.slipT = 0; this.stunT = 0; this.boostT = 0; this.launchT = 0; this.swingT = 0; this.swingCd = 0;
    this.boostDir = { x: 0, z: -1 }; this.groundBody = null;
    this.input = { x: 0, z: 0, jump: false, dive: false, fire: false, push: false, grab: false, ab: false, ult: false, storm: false };
    this.anger = 0; this.storm = 0; // Storm Bolt: anger fills when you get hit; at full you can transform (never from 1st place)
    this.stars.visible = false; this.model.rotation.set(0, 0, 0); this.model.position.set(0, 0, 0); this.root.quaternion.identity();
    // how good the bots are: Settings > Bots (easy, normal, hard)
    const lv = save.botLevel === 'easy' ? [0.55, 0.76, 0.85, 0.95] : save.botLevel === 'hard' ? [0.93, 1, 1, 1.07] : [0.78, 0.99, 0.93, 1.03];
    this.ai = this.ai || { lane: rand(-4, 4), laneT: rand(1, 3), skill: rand(lv[0], lv[1]), speed: rand(lv[2], lv[3]), think: 0, lastP: null, stuck: 0, wander: null, wanderT: 0, aimT: 0 };
    this.play('Idle', 0);
    this.sync();
  }
  // an emote: its clip (if this character has it), a body move from style.js and an emoji bubble
  emote(id) {
    const e = EMOTE[id]; if (!e || this.out || this.state !== 'run' || this.lifting || this.lifter || this.hang) return;
    if (id === 'laugh') this.say('hehe'); else if (id === 'cheer' || id === 'hop') this.say('yay');
    this.endEmote(); this.emo = { id, k: 0, dur: e.dur }; this.emoN = (this.emoN || 0) + 1; // the count tells online players it's a new one
    if (EMOTE_FACE[id]) this.face(EMOTE_FACE[id], e.dur + 0.3);
    if (this.actions[e.clip]) this.play(e.clip, 0.12); else if (e.alt && this.actions[e.alt]) this.play(e.alt, 0.12);
    const b = bubble(e.icon); b.position.set(0, 2.5, 0); this.root.add(b); this.emo.bub = b;
  }
  endEmote() { const m = this.emo; if (!m) return; this.emo = null; m.bub?.removeFromParent(); m.bub?.material.dispose(); }
  // a face for a moment (see style.js): drawn eyes on Bolt's visor in place of the normal ones. dur 0 = until changed
  face(id, dur = 1.2) {
    if (this.faceOff) return;
    if (!this.faceM) {
      const head = this.model.getObjectByName('Head'), eyes = ['Head_4', 'Head_5', 'Head_6'].map((n) => this.model.getObjectByName(n)).filter(Boolean);
      if (!head || eyes.length < 3) { this.faceOff = true; return; } // another kind of character: no drawn faces
      const m = new THREE.Mesh(new THREE.PlaneGeometry(0.0175, 0.00875), new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4, toneMapped: false }));
      m.position.set(0, 0.0046, 0.0079); m.renderOrder = 2; m.visible = false; head.add(m); this.faceM = m; this.eyes = eyes;
    }
    if (!id) { this.faceT = 0; this.faceId = null; this.faceM.visible = false; for (const e of this.eyes) e.visible = true; return; }
    this.faceId = id; this.faceT = dur || 1e9; this.faceM.material.map = faceTex(id); this.faceM.material.needsUpdate = true; this.faceM.visible = true; for (const e of this.eyes) e.visible = false;
  }
  play(name, fade = 0.15, speed = 1) {
    const a = this.actions[name]; if (!a) return;
    a.timeScale = speed;
    if (this.cur === a) return;
    a.reset().fadeIn(fade).play();
    if (this.cur) this.cur.fadeOut(fade);
    this.cur = a; this.curName = name;
  }
  get pos() { return this.body.position; }
  get busy() { return this.state === 'tumble' || this.frozenT > 0 || this.stunT > 0 || this.out || this.finished; }
  checkGround() {
    if (this.state === 'tumble') { this.grounded = false; this.groundBody = null; return; }
    const p = this.body.position;
    let hit = groundAt(p.x, p.y - 0.5, p.z, 0.62);
    if (!hit) for (const [ox, oz] of [[0.3, 0], [-0.3, 0], [0, 0.3], [0, -0.3]]) { hit = groundAt(p.x + ox, p.y - 0.5, p.z + oz, 0.62); if (hit) break; }
    this.groundBody = hit ? hit.body : null;
    this.grounded = !!hit && this.body.velocity.y < 4;
  }
  onCollide(e) {
    const other = e.body; if (!other || this.out) return;
    const u = other.userData || {}, p = this.body.position;
    if (u.kind === 'crate' && G.level) {
      const v = this.body.velocity, sp = Math.hypot(v.x, v.z);
      if (sp > 3 || this.state === 'dive') G.level.breakCrate(other);
      return;
    }
    if (this.state === 'tumble' || this.hitCool > 0 || this.finished) return;
    if (u.kind === 'sweeper') {
      if (p.y > other.position.y + 0.2 && !u.noRide) return; // riding on top of the arm is allowed (not on the Spinner Jump bars)
      const rx = p.x - u.cx, rz = p.z - u.cz;
      const t = V(u.w * rz, 0, -u.w * rx).normalize();
      this.tumble(t.multiplyScalar(u.kb ?? 8.5).add(V(0, u.kbUp ?? 7, 0)));
    } else if (u.kind === 'saw' || u.kind === 'spiky' || u.kind === 'spike') {
      const d = V(p.x - other.position.x, 0, p.z - other.position.z).normalize();
      this.tumble(d.multiplyScalar(u.kind === 'saw' ? 10 : 8).add(V(0, 8, 0)));
    } else if (u.kind === 'ball') {
      const v = other.velocity; const sp = Math.hypot(v.x, v.z);
      if (sp > 4) this.tumble(V(v.x, 0, v.z).normalize().multiplyScalar(Math.min(14, sp * 0.9)).add(V(0, 7, 0)));
    }
  }
  tumble(impulse, spin = 9) {
    if (this.out || this.finished || this.ride) return;
    if (this.storm > 0) { const sv = this.body.velocity; sv.x += impulse.x * 0.22; sv.z += impulse.z * 0.22; sv.y = Math.max(sv.y, impulse.y * 0.25); fx.burst(V(this.pos.x, this.pos.y + 1.2, this.pos.z), 0xc58cff, 10, 6); if (this.isPlayer) { G.shake = 0.2; } return; } // the storm form shrugs hits off
    this.gain(0.22);
    this.state = 'tumble'; this.stateT = 0; this.frozenT = 0;
    this.body.fixedRotation = false; this.body.updateMassProperties();
    this.body.velocity.set(impulse.x, impulse.y, impulse.z);
    this.body.angularVelocity.set(rand(-spin, spin), rand(-4, 4), rand(-spin, spin));
    this.play('HitReact', 0.05); this.face('wow', 0);
    this.stars.visible = true;
    fx.burst(V(this.pos.x, this.pos.y + 1.2, this.pos.z), 0xffd23f, 12, 6);
    G.modeObj?.onHit?.(this);
    if (feel.mine(this)) { if (this.isPlayer) { sfx.hit(); this.say('oof'); } feel.hit(V(this.pos.x, this.pos.y + 1.1, this.pos.z), 0.75, true, false); G.shake = Math.max(G.shake, 0.45); }
  }
  recover() {
    this.state = 'run'; this.stateT = 0; this.hitCool = 0.6;
    this.body.quaternion.set(0, 0, 0, 1); this.body.angularVelocity.set(0, 0, 0);
    this.body.fixedRotation = true; this.body.updateMassProperties();
    this.body.position.y += 0.35;
    this.stars.visible = this.confuseT > 0 || this.stunT > 0; this.model.rotation.set(0, 0, 0);
    this.play('Jump_Land', 0.1); this.face('dizzy', 1.1);
  }
  // status effects
  freeze(t) { if (this.out || this.finished) return; if (this.state === 'tumble') this.recover(); this.frozenT = this.perk === 'thaw' ? t * 0.5 : t; paint(this.model, 0x9fe8ff); fx.burst(V(this.pos.x, this.pos.y + 1, this.pos.z), 0xbff3ff, 16, 5); if (this.isPlayer) sfx.freeze(); }
  confuse(t) { if (this.perk === 'thaw') t *= 0.5; this.confuseT = t; this.stars.visible = true; }
  slow(t) { if (this.perk === 'noslow') t *= 0.35; this.slowT = Math.max(this.slowT, t); }
  slip(t) { if (this.perk === 'grip' || this.food === 'grip') t *= 0.4; this.slipT = Math.max(this.slipT, t); }
  stun(t) { if (this.storm > 0) return; this.gain(0.06); if (this.perk === 'recover' || this.food === 'recover') t *= 0.65; this.stunT = Math.max(this.stunT, t); this.stars.visible = true; }
  // a shield bubble (Knock-Off Party) takes the hit instead: it pops after 3
  shieldHit(src) {
    this.shieldN = Math.max(0, (this.shieldN || 0) - 1); sfx.pan(); fx.burst(V(this.pos.x, this.pos.y + 0.9, this.pos.z), 0x5bc8ff, 14, 5);
    if (src?.body && src !== this) { const dx = src.pos.x - this.pos.x, dz = src.pos.z - this.pos.z, d = Math.hypot(dx, dz) || 1, v = src.body.velocity; v.x += (dx / d) * 6; v.z += (dz / d) * 6; }
    if (this.isPlayer) toast(this.shieldN ? t('Blocked! Shield: {n} left', { n: this.shieldN }) : t('Your shield popped!'), 1);
  }
  knock(vec, doTumble = true) {
    if (this.shieldN > 0) { this.shieldHit(); return; }
    this.spinT = 0; this.pound = false; if (this.state === 'roll') { this.state = 'run'; this.rollAng = 0; }
    if (this.hands) this.hands.l = this.hands.r = null; this.climb = null;
    if (this.storm > 0) { vec = { x: vec.x * 0.3, y: vec.y * 0.3, z: vec.z * 0.3 }; doTumble = false; } else if (!doTumble) this.gain(0.08);
    if (this.perk === 'heavy') { vec = { x: vec.x * 0.7, y: vec.y * 0.8, z: vec.z * 0.7 }; if (Math.random() < 0.35) doTumble = false; } if (doTumble) this.tumble(vec); else { const v = this.body.velocity; v.x += vec.x; v.y = Math.max(v.y, vec.y); v.z += vec.z; this.grounded = false; } }
  say(kind) { if (!(this.isPlayer || this.isPlayer2) || G.t - (this.sayT ?? -9) < 0.7) return; this.sayT = G.t; sfx.voice(kind, this.isPlayer2 ? 1.25 : 1); }
  // taking hits: 3 in a few seconds and you get dizzy (stars spin round your head and you wobble), then you wake up
  took() {
    const now = G.t; this.hitLog = (this.hitLog || []).filter((t0) => now - t0 < 4.5); this.hitLog.push(now);
    if (this.hitLog.length >= 3 && !(this.storm > 0)) { this.hitLog.length = 0; this.stun(2.1); this.dizzyT = 2.1; this.face('dizzy', 2.3); this.say('whoa'); }
  }
  eliminate() {
    if (this.out) return;
    if (this.lifting) this.dropLift(false); if (this.lifter?.lifting === this) this.lifter.lifting = null; this.lifter = null; this.hang = null;
    this.out = true; this.root.visible = false; world.removeBody(this.body);
  }
  update(dt) {
    if (this.out) return;
    // riding through a pipe: the pipe moves us (see party4.js)
    if (this.rideFn && this.rideFn(dt)) { if (this.frozenT <= 0) this.mixer.update(dt); return; }
    const b = this.body, v = b.velocity, inp = this.input, L = G.level;
    if (this.lifter && this.liftedUpdate(dt)) return;
    if (this.hang && this.hangUpdate(dt)) return;
    if (this.climb && this.climbUpdate(dt)) return;
    this.stateT += dt; this.hitCool = Math.max(0, this.hitCool - dt);
    for (const k of ['boostT', 'launchT', 'confuseT', 'slowT', 'slipT', 'stunT', 'swingT', 'swingCd']) this[k] = Math.max(0, this[k] - dt);
    abilityUpdate(this, dt);
    if (this.isPlayer && this.grounded && this.state === 'run' && Math.hypot(v.x, v.z) > 2.5) { this.stepT = (this.stepT ?? 0) - dt; if (this.stepT <= 0) { sfx.step(); this.stepT = 0.3; } }
    if (this.storm > 0) { this.storm -= dt; this.anger = Math.max(0.02, this.storm / STORM_TIME); if (this.storm <= 0) this.endStorm(); }
    else { this.anger = Math.min(1, this.anger + dt * 0.012); if (!this.isPlayer && !this.isPlayer2 && this.anger >= 1 && Math.random() < dt * 0.7 && this.canStorm()) this.tryStorm(); }
    if (this.frozenT > 0) { this.frozenT -= dt; if (this.frozenT <= 0) { this.frozenT = 0; paint(this.model); } }
    if (!this.confuseT && !this.stunT && this.state !== 'tumble') this.stars.visible = false;
    this.checkGround();
    if (!this.grounded && b.velocity.y < -9 && b.position.y < (L?.killY ?? -15) + 9 && !this.saidWhoa) { this.saidWhoa = true; this.say('whoa'); }
    if (this.grounded) this.saidWhoa = false;
    if (b.position.y < (L?.killY ?? -15)) { G.modeObj?.onFall?.(this); if (!this.out) { this.face('sad', 1.6); this.falls = (this.falls || 0) + 1; } return; }

    let gvx = 0, gvz = 0;
    if (this.grounded && this.groundBody && this.groundBody.type === CANNON.Body.KINEMATIC) { gvx = this.groundBody.velocity.x; gvz = this.groundBody.velocity.z; }

    if (this.finished) {
      v.x = damp(v.x, gvx, 6, dt); v.z = damp(v.z, gvz, 6, dt);
    } else if (this.state === 'tumble') {
      if (this.stateT > 0.25 && Math.abs(v.y) < 3) { v.x = damp(v.x, 0, 3.5, dt); v.z = damp(v.z, 0, 3.5, dt); }
      const slow = Math.hypot(v.x, v.y, v.z) < 2.5;
      if ((this.stateT > 1.0 && slow) || this.stateT > 2.4) this.recover();
    } else if (this.frozenT > 0 || this.stunT > 0) {
      v.x = damp(v.x, gvx, 8, dt); v.z = damp(v.z, gvz, 8, dt);
      inp.jump = inp.dive = inp.fire = false;
      if (this.stunT > 0 && this.grounded) this.play('Idle', 0.2);
    } else {
      let ix = inp.x, iz = inp.z; const il = Math.hypot(ix, iz); if (il > 1) { ix /= il; iz /= il; }
      if (this.confuseT > 0) { ix = -ix; iz = -iz; }
      const rolling = this.state === 'roll', dive = this.state === 'dive' || rolling;
      // zones: speed pads and conveyors
      let zx = 0, zz = 0;
      if (L) for (const zn of L.zones) {
        if (Math.abs(b.position.x - zn.x) > zn.hx || Math.abs(b.position.z - zn.z) > zn.hz || Math.abs(b.position.y - zn.y) > (zn.type === 'wind' || zn.type === 'moon' ? 4 : 1.2)) continue;
        if (zn.type === 'wind') { zx += zn.dir.x * zn.speed; zz += zn.dir.z * zn.speed; continue; }
        if (zn.type === 'moon') { if (!this.grounded) v.y += (v.y < 0 ? 19 : 13) * dt; if (Math.random() < dt * 6) puffs.emit({ pos: V(b.position.x, b.position.y + 0.2, b.position.z), vel: V(0, 0.4, 0), life: 0.5, size: 0.1, drag: 2, color: 0xcfd8ff }); continue; }
        if (!this.grounded) continue;
        if (zn.type === 'speed') { if (this.boostT < 0.2 && this.isPlayer) sfx.tick(); this.boostT = 1.0; this.boostDir = zn.dir; }
        else if (zn.type === 'conveyor') { zx += zn.dir.x * zn.speed; zz += zn.dir.z * zn.speed; }
        else if (zn.type === 'slime') this.slow(0.4);
      }
      if (!dive) {
        const perk = ITEM[this.equip?.back]?.perk;
        let speed = RUN * (G.twist === 'speedy' ? 1.2 : 1) * (this.crate ? 0.72 : 1) * (this.isPlayer ? (G.modeObj?.playerSpeed?.() ?? 1) : this.ai.speed) * (perk === 'speed' ? 1.1 : 1) * (this.perk === 'speed' ? 1.04 : 1) * this.formMul * this.formMulStorm * (this.carrying ? 0.93 : 1) * (this.food === 'speed' ? 1.07 : this.food === 'slow' ? 0.92 : 1) * (this.slowT > 0 ? 0.4 : 1) * (G.modeObj?.speedMul || 1);
        let tx = ix * speed + gvx + zx, tz = iz * speed + gvz + zz;
        if (G.t - (this.tugT ?? -9) < 0.1) { const tl = Math.hypot(this.tugX, this.tugZ), k = tl > 8 ? 8 / tl : 1; tx += this.tugX * k; tz += this.tugZ * k; } this.tugX = this.tugZ = 0;
        if (this.grounded && this.equip?.trail) trailTick(this, dt, Math.hypot(v.x, v.z));
        if (this.boostT > 0) { tx += this.boostDir.x * 8; tz += this.boostDir.z * 8; if (Math.random() < dt * 25) puffs.emit({ pos: V(b.position.x, b.position.y + 0.3, b.position.z), vel: V(rand(-1, 1), rand(0.5, 1.5), rand(-1, 1)), life: 0.35, size: 0.14, drag: 2, color: 0xffd23f }); }
        const acc = (this.grounded ? (this.slipT > 0 || G.twist === 'icy' ? 9 : GROUND_ACC) : AIR_ACC * (this.launchT > 0 ? 0.15 : 1)) * dt;
        if (this.launchT > 0) { /* thrown by a spring or a launcher: fly the arc it was aimed on, no steering (or braking) till it runs out */ }
        else { const dx = tx - v.x, dz = tz - v.z, dl = Math.hypot(dx, dz); if (dl > 0) { const k = Math.min(1, acc / dl); v.x += dx * k; v.z += dz * k; } }
        if (il > 0.1) this.facing = Math.atan2(ix, iz);
      }
      this.coyote = this.grounded ? 0.12 : Math.max(0, this.coyote - dt);
      this.jumpBuf = inp.jump ? 0.13 : Math.max(0, this.jumpBuf - dt);
      inp.jump = false;
      // cape powers: double jump, higher jump, and a slow glide when falling
      const cape = ITEM[this.equip?.back]?.perk;
      if (this.grounded) this.airJump = false;
      if (cape === 'double' && this.jumpBuf > 0 && this.coyote <= 0 && !this.grounded && !this.airJump && !dive && v.y < 6) {
        this.airJump = true; this.jumpBuf = 0; v.y = JUMP_V * 0.9; this.squash = 1.2; this.play('Jump', 0.05); fx.burst(V(b.position.x, b.position.y + 0.3, b.position.z), 0xff7ac0, 8, 3); if (this.isPlayer) sfx.jump();
      }
      if (this.perk === 'float' && !this.grounded && v.y < -6) v.y = damp(v.y, -6, 6, dt);
      if (cape === 'glide' && !this.grounded && v.y < -3.2 && this.state === 'run') { v.y = damp(v.y, -3.2, 10, dt); if (Math.random() < dt * 12) puffs.emit({ pos: V(b.position.x, b.position.y + 0.9, b.position.z), vel: V(0, 0.6, 0), life: 0.4, size: 0.12, drag: 2, color: 0xffd0d0 }); }
      if (this.jumpBuf > 0 && this.coyote > 0 && !dive) {
        v.y = JUMP_V * (G.twist === 'bouncy' ? 1.28 : 1) * (cape === 'high' ? 1.18 : 1) * (this.perk === 'jump' ? 1.06 : 1) * (this.food === 'jump' ? 1.08 : 1) * (this.springJumps > 0 ? 1.45 : 1); this.coyote = 0;
        if (this.springJumps > 0) { this.springJumps--; fx.burst(V(b.position.x, b.position.y + 0.2, b.position.z), 0x4be37a, 12, 5); if (this.isPlayer) sfx.boing(); } this.jumpBuf = 0; this.grounded = false; this.squash = 1.25;
        this.play('Jump', 0.05);
        fx.dust(V(b.position.x, b.position.y + 0.1, b.position.z), 5);
        if (this.isPlayer) { sfx.jump(); if (Math.random() < 0.3) this.say('hup'); }
      }
      if (inp.dive && G.modeObj?.onDive?.(this)) inp.dive = false;
      if (inp.dive && !dive && !this.dived) {
        this.dived = true; this.state = 'dive'; this.stateT = 0;
        const dv = DIVE_V * (this.perk === 'dive' ? 1.15 : 1); v.x = Math.sin(this.facing) * dv; v.z = Math.cos(this.facing) * dv; v.y = Math.max(v.y, 5);
        this.play('Jump_Idle', 0.08);
        if (this.isPlayer) { sfx.dive(); G.onPlayerDive?.(); }
      }
      inp.dive = false;
      // two-button combos: jump while diving = egg roll, push while diving = spin, push while falling = ground pound
      if (this.state === 'dive' && this.jumpBuf > 0 && !G.modeObj?.noCombos) { this.jumpBuf = 0; this.state = 'roll'; this.stateT = 0; this.rollT = 0.95; this.rollHit = new Set(); this.play('Jump_Idle', 0.08); this.squash = 1.2; fx.burst(V(b.position.x, b.position.y + 0.5, b.position.z), 0xfff3c4, 10, 3); if (this.isPlayer) { sfx.boing(); G.onCombo?.('roll'); } }
      if (rolling) {
        this.rollT -= dt; this.rollAng = (this.rollAng || 0) + dt * 15;
        if (il > 0.1) { let df = Math.atan2(ix, iz) - this.facing; df = Math.atan2(Math.sin(df), Math.cos(df)); this.facing += clamp(df, -dt * 3, dt * 3); }
        const sp = 13 * (this.rollT < 0.3 ? 0.6 + this.rollT : 1); if (this.grounded) { v.x = damp(v.x, Math.sin(this.facing) * sp + gvx, 10, dt); v.z = damp(v.z, Math.cos(this.facing) * sp + gvz, 10, dt); }
        if (this.grounded && Math.random() < dt * 20) fx.dust(V(b.position.x, b.position.y + 0.1, b.position.z), 1);
        for (const o of G.runners || []) { if (o === this || o.out || o.finished || o.ghostT > 0 || this.rollHit.has(o) || (this.team && o.team === this.team) || (this.sq != null && o.sq === this.sq)) continue;
          if (Math.hypot(o.pos.x - this.pos.x, o.pos.z - this.pos.z) < 1.15 && Math.abs(o.pos.y - this.pos.y) < 1.2) { this.rollHit.add(o); const a = Math.atan2(o.pos.x - this.pos.x, o.pos.z - this.pos.z); o.knock({ x: Math.sin(a) * 9, y: 6, z: Math.cos(a) * 9 }); sfx.bat(); fx.burst(V(o.pos.x, o.pos.y + 0.8, o.pos.z), 0xfff3c4, 10, 4); G.modeObj?.onPushHit?.(this, o, a); } }
        if (this.rollT <= 0) { this.state = this.grounded ? 'getup' : 'run'; this.stateT = 0; this.rollAng = 0; }
      }
      if (inp.push && this.state === 'dive' && !G.modeObj?.noCombos && !G.modeObj?.noPush) { inp.push = false; this.spinT = 0.6; this.spinHit = new Set(); this.play('Jump_Idle', 0.05); sfx.swing(); if (this.isPlayer) G.onCombo?.('spin'); }
      if (this.spinT > 0) {
        this.spinT -= dt; this.spinAng = (this.spinAng || 0) + dt * 26;
        for (const o of G.runners || []) { if (o === this || o.out || o.finished || o.ghostT > 0 || this.spinHit.has(o) || (this.team && o.team === this.team) || (this.sq != null && o.sq === this.sq)) continue;
          if (Math.hypot(o.pos.x - this.pos.x, o.pos.z - this.pos.z) < 1.75 && Math.abs(o.pos.y - this.pos.y) < 1.4) { this.spinHit.add(o); const a = Math.atan2(o.pos.x - this.pos.x, o.pos.z - this.pos.z); o.knock({ x: Math.sin(a) * 8, y: 5, z: Math.cos(a) * 8 }); sfx.bat(); fx.burst(V(o.pos.x, o.pos.y + 0.8, o.pos.z), 0xa070ff, 10, 4); G.modeObj?.onPushHit?.(this, o, a); } }
        if (Math.random() < dt * 30) puffs.emit({ pos: V(b.position.x + Math.sin(this.spinAng) * 0.9, b.position.y + 0.8, b.position.z + Math.cos(this.spinAng) * 0.9), vel: V(0, 0.5, 0), life: 0.3, size: 0.12, drag: 2, color: 0xd9c8ff });
        if (this.spinT <= 0) this.spinAng = 0;
      }
      if (inp.push && this.state === 'run' && !this.grounded && v.y < 4 && !this.pound && !G.modeObj?.noCombos && !G.modeObj?.noPush && !this.lifting && !this.hang && !groundAt(b.position.x, b.position.y, b.position.z, 1.6)) {
        inp.push = false; this.pound = true; v.x *= 0.15; v.z *= 0.15; v.y = -24; this.squash = 0.8; this.play('Jump_Idle', 0.05); if (this.isPlayer) { sfx.dive(); G.onCombo?.('pound'); }
      }
      if (dive && this.state === 'dive' && this.stateT > 0.25 && this.grounded) { this.state = 'getup'; this.stateT = 0; fx.dust(V(b.position.x, b.position.y + 0.1, b.position.z), 8); if (this.isPlayer) sfx.land(); }
      if (this.state === 'getup') { v.x = damp(v.x, gvx, 8, dt); v.z = damp(v.z, gvz, 8, dt); if (this.stateT > 0.35) { this.state = 'run'; this.play('Jump_Land', 0.1); } }

      // launchers: bouncers and springs
      if (L) for (const lo of L.launchers) {
        if (Math.hypot(b.position.x - lo.x, b.position.z - lo.z) < lo.r && b.position.y < lo.y + 0.9 && b.position.y > lo.y - 0.6 && v.y <= 2) {
          v.y = lo.vy;
          if (lo.aimSelf && lo.to) { // aimed from wherever you stand on it, so you always land on the spot (+ a little jiggle)
            const tt = (lo.vy + Math.sqrt(Math.max(1, lo.vy * lo.vy - 60 * (lo.to.y - b.position.y)))) / 30;
            v.x = (lo.to.x + (lo.jx || 0) - b.position.x) / tt; v.z = (lo.to.z + (lo.jz || 0) - b.position.z) / tt; this.launchT = lo.lock ?? tt * 0.9;
          } else if (lo.fx != null) { v.x = lo.fx; v.z = lo.fz; this.launchT = lo.lock ?? 1.1; }
          this.grounded = false; this.coyote = 0; this.squash = 1.4; this.state = 'run';
          lo.onUse?.();
          fx.burst(V(lo.x, lo.y + 0.4, lo.z), 0xff4f9a, 10, 5);
          this.play('Jump', 0.05);
          if (this.isPlayer) sfx.boing();
        }
      }
      if (!this.grounded && v.y < 0.5 && this.state === 'run' && this.launchT <= 0 && !this.lifting && il > 0.25 && this.ledgeOK()) this.tryLedge();
      if (inp.fire) { inp.fire = false; G.onFire?.(this); }
      if (inp.push) { inp.push = false; this.doPush(); }
      if (inp.ab) { inp.ab = false; useAbility(this); }
      if (inp.ult) { inp.ult = false; useUlt(this); }
      if (inp.storm) { inp.storm = false; this.tryStorm(); }
      this.grabUpdate(dt, inp.grab);

      if (!this.grounded) this.fallV = Math.min(this.fallV || 0, v.y);
      if (this.grounded && !this.wasGrounded) {
        const hard = clamp((-(this.fallV || 0) - 9) / 16, 0, 1); this.fallV = 0;
        this.squash = 0.72 - hard * 0.14; this.dived = false;
        if (this.pound) { this.pound = false; this.squash = 0.55; fx.boom?.(V(b.position.x, b.position.y + 0.2, b.position.z), 0.8); fx.dust(V(b.position.x, b.position.y + 0.1, b.position.z), 20, 0xf3ecdf, 6); feel.thud(0.8, feel.mine(this)); sfx.boom();
          for (const o of G.runners || []) { if (o === this || o.out || o.finished || o.ghostT > 0 || (this.team && o.team === this.team) || (this.sq != null && o.sq === this.sq)) continue; const dx = o.pos.x - b.position.x, dz = o.pos.z - b.position.z, d = Math.hypot(dx, dz); if (d > 2.8 || Math.abs(o.pos.y - b.position.y) > 1.5) continue; const k = 1 - d / 3.2; o.knock({ x: (dx / (d || 1)) * 7 * k, y: 8 * k + 3, z: (dz / (d || 1)) * 7 * k }); G.modeObj?.onPushHit?.(this, o, Math.atan2(dx, dz)); } }
        fx.dust(V(b.position.x, b.position.y + 0.1, b.position.z), 6 + Math.round(hard * 10), 0xf3ecdf, 2 + hard * 3);
        if (this.isPlayer) sfx.land(); if (hard > 0.45) feel.thud(hard, feel.mine(this));
      }
      // little puffs of dust from your feet when you run fast, and streaks behind a dive
      this.stepT = (this.stepT || 0) - dt;
      if (this.stepT <= 0 && camera.position.distanceToSquared(b.position) < 26 * 26) {
        const hsp = Math.hypot(v.x, v.z), fxs = Math.sin(this.facing), fzs = Math.cos(this.facing);
        if (this.grounded && this.state === 'run' && hsp > 6.5) { this.stepT = 0.24; puffs.emit({ pos: V(b.position.x - fxs * 0.3 + rand(-0.15, 0.15), b.position.y + 0.08, b.position.z - fzs * 0.3), vel: V(-fxs * 1.2 + rand(-0.4, 0.4), rand(0.5, 1.1), -fzs * 1.2 + rand(-0.4, 0.4)), life: 0.35, size: rand(0.13, 0.2), drag: 3, color: 0xf3ecdf }); }
        else if (this.state === 'dive' && !this.grounded) { this.stepT = 0.03; puffs.emit({ pos: V(b.position.x - fxs * 0.4 + rand(-0.3, 0.3), b.position.y + 0.5 + rand(-0.2, 0.3), b.position.z - fzs * 0.4 + rand(-0.3, 0.3)), vel: V(-fxs * 2, 0, -fzs * 2), life: 0.22, size: 0.09, drag: 4, color: 0xffffff }); }
        else this.stepT = 0.08;
      }
      if (this.state === 'run' && this.swingT <= 0) {
        const hs = Math.hypot(v.x - gvx, v.z - gvz);
        if (!this.grounded) { if (this.curName !== 'Jump' || !this.actions.Jump.isRunning()) this.play('Jump_Idle', 0.2); }
        else if (this.curName === 'Jump_Land' && this.actions.Jump_Land.isRunning() && hs < 3) { /* landing */ }
        else if (hs > 1.2) { this.play('Run', 0.12, clamp(hs / 8, 0.7, 1.6)); if (Math.random() < dt * 5) puffs.emit({ pos: V(b.position.x + rand(-0.2, 0.2), b.position.y + 0.08, b.position.z + rand(-0.2, 0.2)), vel: V(rand(-0.5, 0.5), rand(0.4, 1), rand(-0.5, 0.5)), life: 0.35, size: rand(0.1, 0.16), drag: 2, color: 0xf6f0e4 }); }
        else if (!this.emo) this.play('Idle', 0.2); // standing still: an emote keeps its own clip
      }
    }
    this.wasGrounded = this.grounded;
    if (this.frozenT <= 0) { this.mixer.update(dt); this.armPose(); this.flail(); }
  }
  // flying through the air after a big hit (or falling a long way): the arms flap about in a panic
  flail() {
    const v = this.body.velocity, falling = this.state === 'tumble' || (this.state === 'run' && !this.grounded && v.y < -9 && !this.hang && !this.climb && !this.ride && !(this.floatT > 0));
    if (!falling || this.lifting || this.lifter || this.model.userData.invisible) return;
    const b = bones(this), right = V(Math.cos(this.facing), 0, -Math.sin(this.facing)), fw = V(Math.sin(this.facing), 0, Math.cos(this.facing));
    for (const sd of ['l', 'r']) {
      const S = sd.toUpperCase(), s_ = sd === 'l' ? -1 : 1, w = Math.sin(G.t * 21 + (s_ > 0 ? 0 : 2.4));
      const d = V(0, 1, 0).addScaledVector(right, s_ * (0.85 + w * 0.4)).addScaledVector(fw, w * 0.35).normalize();
      const up = b['upperarm' + sd] || b['UpperArm' + S], lo = b['lowerarm' + sd] || b['LowerArm' + S], wr = b['wrist' + sd] || b['Fist' + S];
      if (up && lo) aim(up, lo, d, 0.8); if (lo && wr) aim(lo, wr, d, 0.8);
    }
  }
  // pets that help in the fight: the puppy and kitty bite, the cactus sings to confuse everyone near you
  petAct(dt) {
    const kind = { coins: 'bite', recover: 'scratch', noslow: 'sing' }[this.perk]; if (!kind || this.out || !G.modeObj) return;
    this.petCd = (this.petCd ?? 4) - dt; if (this.petCd > 0) return;
    const p = this.pos, range = kind === 'sing' ? 5 : 3.2, foes = [];
    for (const o of G.runners) if (o !== this && !o.out && !o.finished && (!this.team || o.team !== this.team) && Math.hypot(o.pos.x - p.x, o.pos.z - p.z) < range) foes.push(o);
    const mons = (G.modeObj.mons || []).filter((m) => !m.dead && Math.hypot(m.pos.x - p.x, m.pos.z - p.z) < range);
    if (!foes.length && !mons.length) { this.petCd = 0.5; return; }
    this.petCd = kind === 'sing' ? 9 : kind === 'bite' ? 7 : 8;
    const po = this.pet.o.position;
    if (kind === 'sing') {
      for (const o of foes) o.confuse(1.6); for (const m of mons) { m.hitT = 1.2; }
      for (let k = 0; k < 8; k++) puffs.emit({ pos: V(po.x, po.y + 0.6, po.z), vel: V(rand(-1.5, 1.5), rand(1, 2.5), rand(-1.5, 1.5)), life: 0.9, size: 0.16, drag: 1, color: pick([0xff7ab8, 0xffd23f, 0x7fb8ff]) });
      if (this.isPlayer) sfx.boing();
    } else {
      const t = mons[0] || foes[0], tp = t.pos; po.set(tp.x, tp.y + 0.3, tp.z);
      if (mons[0]) mons[0].hurt(1, { x: Math.sin(this.facing), z: Math.cos(this.facing) }); else { t.stun(kind === 'bite' ? 0.7 : 0.45); t.knock(V((tp.x - p.x) * 1.5, 3, (tp.z - p.z) * 1.5), false); }
      fx.burst(V(tp.x, tp.y + 0.8, tp.z), 0xffffff, 8, 4); sfx.bat();
    }
  }
  // closest other player in front of you within range
  nearest(range) {
    let best = null, bd = range; const fx_ = Math.sin(this.facing), fz = Math.cos(this.facing);
    for (const o of G.runners || []) {
      if (o === this || o.out || o.finished || o.ghostT > 0) continue;
      const dx = o.pos.x - this.pos.x, dz = o.pos.z - this.pos.z, d = Math.hypot(dx, dz);
      if (d > bd || Math.abs(o.pos.y - this.pos.y) > 1.3 || (dx * fx_ + dz * fz) / (d || 1) < 0.15) continue;
      best = o; bd = d;
    }
    return best;
  }
  // Bolt's horned forms: +2% (horns) or +3% (horns + ears) to speed, hit and push
  get formMul() { return this.equip?.form === 'both' ? 1.03 : this.equip?.form === 'horns' ? 1.02 : 1; }
  // Push: shove the player in front of you away
  doPush() {
    if (this.pushCd > 0) return;
    // which hit: the 3rd quick slap in a row is a big punch, a push at full run is a headbutt, and a push while still going up from a jump is a flying kick
    const v0 = this.body.velocity, sp = Math.hypot(v0.x, v0.z), combos = !G.modeObj?.noCombos && !this.storm;
    this.slapN = G.t - (this.slapT ?? -9) < 1.4 ? (this.slapN || 0) + 1 : 1; this.slapT = G.t;
    const mv = !combos ? 'slap' : !this.grounded && v0.y > 2.5 && !this.lifting ? 'kick' : this.slapN >= 3 ? 'big' : this.grounded && sp > RUN * 0.8 ? 'head' : 'slap';
    if (mv !== 'slap') this.slapN = 0;
    this.pushCd = (this.perk === 'shove' ? 0.55 : 0.9) * (mv === 'slap' ? (this.slapN < 3 ? 0.62 : 1) : mv === 'big' ? 0.9 : 1.3);
    if (this.club?.id === 'bat-bread') this.pushCd *= 0.6;
    const fx0 = Math.sin(this.facing), fz0 = Math.cos(this.facing);
    if (mv === 'kick') { this.play(this.actions.Kick ? 'Kick' : 'Punch', 0.04, 1.5); sfx.swing(); v0.x = fx0 * 12; v0.z = fz0 * 12; v0.y = Math.max(v0.y, 4); this.squash = 1.15; }
    else if (mv === 'head') { this.headT = 0.32; sfx.swing(); v0.x += fx0 * 4; v0.z += fz0 * 4; }
    else if (mv === 'big') { this.swingT = 0.32; this.play(this.actions.Smash ? 'Smash' : 'Punch', 0.04, 1.9); sfx.swing(); this.squash = 0.85; }
    else this.swing();
    if (this.isPlayer) G.modeObj?.onPush?.(this);
    G.modeObj?.onAnyPush?.(this); // (co-op: everyone's push knocks the jellies)
    const o = this.nearest((mv === 'kick' ? 2.7 : mv === 'slap' ? 1.8 : 2.1) + (this.club ? 0.6 : 0)); if (!o) return;
    if (o.shieldN > 0) { o.shieldHit(this); return; } // (a shield bubble blocks it)
    const a = Math.atan2(o.pos.x - this.pos.x, o.pos.z - this.pos.z), v = o.body.velocity;
    const pw = (this.food === 'power' ? 13.5 : 11) * this.formMul * (mv === 'big' ? 1.4 : mv === 'kick' ? 1.45 : mv === 'head' ? 1.25 : 1);
    if (mv !== 'slap') { o.stun(mv === 'head' ? 0.35 : 0.55); if (feel.mine(this, o)) feel.hit(V(o.pos.x, o.pos.y + 1, o.pos.z), 0.85, true, true); if (mv === 'head') sfx.boing?.(); else sfx.hit(); if (this.isPlayer) G.onCombo?.(mv === 'kick' ? 'kick' : mv === 'head' ? 'headbutt' : 'bigpunch'); }
    o.took(this); v.x = Math.sin(a) * pw; v.z = Math.cos(a) * pw; v.y = Math.max(v.y, 3.5); o.grounded = false; if (this.storm > 0) { v.x = Math.sin(a) * 2; v.z = Math.cos(a) * 2; v.y = 17; o.stun(0.9); fx.burst(V(o.pos.x, o.pos.y + 1, o.pos.z), 0xc58cff, 24, 9); } else o.stun(0.35);
    fx.burst(V(o.pos.x, o.pos.y + 0.8, o.pos.z), 0xffffff, 10, 5); sfx.bat(); feel.hit(V(o.pos.x, o.pos.y + 1, o.pos.z), this.storm > 0 ? 1 : 0.45, feel.mine(this, o));
    if (o.grabbed?.grabbed === this) o.grabbed = null;
    G.modeObj?.onPushHit?.(this, o, a);
  }
  // Grab (hold): hang on to the player in front of you; they slow down and get pulled back, max 2.5 s
  grabUpdate(dt, held) {
    this.pushCd = Math.max(0, (this.pushCd || 0) - dt); this.grabCd = Math.max(0, (this.grabCd || 0) - dt);
    // carrying someone over your head: let go of grab to throw them (or they wriggle free)
    if (this.lifting) {
      const o = this.lifting; this.liftT += dt;
      if (o.out || o.finished || this.state !== 'run') { this.dropLift(false); return; }
      if (!(held || (this.input.grabL && this.input.grabR)) || this.liftT > 2.4) this.dropLift(true); else this.slow(0.2);
      return;
    }
    // each hand on its own: G (or the button) uses both, Z the left one and X the right one
    const inp = this.input, H = (this.hands ??= { l: null, r: null }), both = !!held;
    const want = { l: both || !!inp.grabL, r: both || !!inp.grabR };
    if (this.state !== 'run') want.l = want.r = false;
    for (const sd of ['l', 'r']) if (!want[sd] && H[sd]) { H[sd] = null; if (!H.l && !H.r) this.grabCd = this.climb ? 0.25 : 1.2; }
    // holding people for too long: they slip out
    if (H.l?.o || H.r?.o) { this.grabT += dt; if (this.grabT > (this.storm > 0 ? 4 : 2.5)) { for (const sd of ['l', 'r']) if (H[sd]?.o) H[sd] = null; this.grabCd = 1.2; } } else this.grabT = 0;
    // an empty hand that is held: take hold of someone in front, or of the wall to climb it
    if (this.grabCd <= 0) for (const sd of ['l', 'r']) {
      if (!want[sd] || H[sd]) continue;
      const other = H[sd === 'l' ? 'r' : 'l'];
      let o = this.nearest(1.4);
      if (o && other?.o === o && !both) { const o2 = this.nearestBut(1.4, o); if (o2) o = o2; } // one hand each: two people at once
      if (o) { H[sd] = { o }; if (!(other?.o === o)) { this.play('Punch', 0.05, 0.6); if (this.isPlayer) sfx.pickup(); } continue; }
      if ((this.isPlayer || this.isPlayer2) && this.climbOK() && !(other?.o)) { const w = this.wallGrip(); if (w) { H[sd] = { wall: true }; if (!this.climb) this.startClimb(w); } }
    }
    if (this.climb && !H.l?.wall && !H.r?.wall) this.climb = null;
    this.grabbed = H.l?.o || H.r?.o || null;
    for (const o of new Set([H.l?.o, H.r?.o])) {
      if (!o) continue;
      const dx = o.pos.x - this.pos.x, dz = o.pos.z - this.pos.z, d = Math.hypot(dx, dz) || 1;
      if (d > 2.3 || o.out || o.finished) { for (const sd of ['l', 'r']) if (H[sd]?.o === o) H[sd] = null; this.grabCd = 1.2; this.grabbed = H.l?.o || H.r?.o || null; continue; }
      o.slow(0.2); this.slow(0.2);
      // both hands on them for long enough: up over your head they go
      if (H.l?.o === o && H.r?.o === o && this.grabT > 0.65 && !G.modeObj?.noLift && G.modeObj?.kind !== 'world' && o.state === 'run' && !o.lifter && !o.lifting && !this.lifter && !(o.storm > 0) && !o.ride && Math.abs(o.pos.y - this.pos.y) < 0.9) { H.l = H.r = null; this.startLift(o); return; }
      // the pull adds up: every hand on them (yours and everyone else's) pulls, so two friends pull twice as hard,
      // and two people pulling opposite ways have a tug of war
      const mine = (H.l?.o === o) + (H.r?.o === o), pull = (this.storm > 0 ? 1.6 : 1) * 1.7 * mine;
      if (!(G.t - (o.tugT ?? -9) < 0.1)) o.tugX = o.tugZ = 0; o.tugT = G.t; o.tugX -= (dx / d) * pull; o.tugZ -= (dz / d) * pull; // (added to how they walk: see update)
    }
    { const a = H.l?.o, b_ = H.r?.o; if (a && b_ && a !== b_) this.facing = Math.atan2((a.pos.x + b_.pos.x) / 2 - this.pos.x, (a.pos.z + b_.pos.z) / 2 - this.pos.z); else if (this.grabbed) this.facing = Math.atan2(this.grabbed.pos.x - this.pos.x, this.grabbed.pos.z - this.pos.z); }
  }
  // someone else close by for your other hand (they can be beside you, not only in front)
  nearestBut(range, not) {
    let best = null, bd = range; const fx_ = Math.sin(this.facing), fz = Math.cos(this.facing);
    for (const o of G.runners || []) { if (o === this || o === not || o.out || o.finished || o.ghostT > 0) continue; const dx = o.pos.x - this.pos.x, dz = o.pos.z - this.pos.z, d = Math.hypot(dx, dz); if (d > bd || Math.abs(o.pos.y - this.pos.y) > 1.3 || (dx * fx_ + dz * fz) / (d || 1) < -0.35) continue; best = o; bd = d; }
    return best;
  }
  // ---- climbing: hold grab against a wall (both hands climb, one hand just hangs on); jump to kick off it
  climbOK() { const md = G.modeObj; return !!md && !md.noClimb && !md.noLedge && (md.kind === 'race' || md.kind === 'world' || md.ledge || md.climb); }
  wallGrip() {
    const p = this.pos, fx_ = Math.sin(this.facing), fz_ = Math.cos(this.facing);
    for (const h of [1.0, 1.45]) { const w = wallAhead(p, fx_, fz_, h, 0.9); if (w && w.body?.type === CANNON.Body.STATIC && Math.abs(w.hitNormalWorld.y) < 0.4) return { nx: w.hitNormalWorld.x, nz: w.hitNormalWorld.z, d: Math.hypot(w.hitPointWorld.x - p.x, w.hitPointWorld.z - p.z) }; }
    return null;
  }
  startClimb(w) {
    const nl = Math.hypot(w.nx, w.nz) || 1;
    this.climb = { stam: 3.2, nx: w.nx / nl, nz: w.nz / nl, d: clamp(w.d, 0.42, 0.8), t: 0 }; this.body.velocity.set(0, 0, 0);
    this.facing = Math.atan2(-this.climb.nx, -this.climb.nz); this.play('Jump_Idle', 0.08); this.squash = 1.08;
    if (this.isPlayer) { sfx.pickup(); G.onClimb?.(); }
  }
  climbUpdate(dt) {
    const c = this.climb, b = this.body, v = b.velocity, inp = this.input, H = this.hands;
    if (this.state !== 'run' || this.frozenT > 0 || this.stunT > 0 || this.lifter) { this.climb = null; H.l = H.r = null; return false; }
    this.grabUpdate(dt, inp.grab); if (!this.climb) return false;
    c.stam -= dt; c.t += dt;
    for (const k of ['boostT', 'launchT', 'slowT', 'stunT', 'swingCd']) this[k] = Math.max(0, (this[k] || 0) - dt);
    const fx_ = -c.nx, fz_ = -c.nz, tx = fz_, tz = -fx_; // into the wall, and along it
    let ix = inp.x || 0, iz = inp.z || 0; const il = Math.hypot(ix, iz); if (il > 1) { ix /= il; iz /= il; }
    const up = ix * fx_ + iz * fz_, side = ix * tx + iz * tz, two = H.l?.wall && H.r?.wall;
    const letGo = (cd) => { this.climb = null; H.l = H.r = null; this.grabCd = cd; };
    // jump: kick off the wall
    if (inp.jump) { inp.jump = false; letGo(0.35); v.set(c.nx * 6.5, 10, c.nz * 6.5); this.facing = Math.atan2(c.nx, c.nz); this.play('Jump', 0.05); this.squash = 1.25; this.grounded = false; if (this.isPlayer) sfx.jump(); return false; }
    if (c.stam <= 0) { letGo(1); if (this.isPlayer) toast(t('Too tired! Let go and try again'), 1.4); return false; }
    this.checkGround();
    if (this.grounded && up < -0.3) { letGo(0.3); return false; }
    const w = wallAhead(this.pos, fx_, fz_, 1.0, 1.1);
    if (!w) { // over the top: pull yourself up onto it
      const p = this.pos, top = groundAt(p.x + fx_ * 0.8, p.y + 1.7, p.z + fz_ * 0.8, 2);
      letGo(0.3);
      if (top && top.hitNormalWorld.y > 0.7 && top.hitPointWorld.y > p.y - 0.2) { const ty = top.hitPointWorld.y; this.hang = { t: 0.3, x: p.x, z: p.z, y: p.y, top: ty, fx: fx_, fz: fz_ }; }
      else v.set(fx_ * 3, 4, fz_ * 3);
      return false;
    }
    // stay on the wall (and follow it if it turns)
    if (Math.abs(w.hitNormalWorld.y) < 0.5 && w.body?.type === CANNON.Body.STATIC) { const nl = Math.hypot(w.hitNormalWorld.x, w.hitNormalWorld.z) || 1; c.nx = w.hitNormalWorld.x / nl; c.nz = w.hitNormalWorld.z / nl; }
    const gap = Math.hypot(w.hitPointWorld.x - b.position.x, w.hitPointWorld.z - b.position.z), press = clamp((gap - c.d) * 8, -3, 3);
    const vy = two ? (up > 0.3 ? 3.4 : up < -0.3 ? -3 : 0) : -0.9, vs = (two ? 2.4 : 1.2) * (Math.abs(side) > 0.3 ? Math.sign(side) : 0);
    v.set(fx_ * press + tx * vs, vy - world.gravity.y * dt, fz_ * press + tz * vs);
    this.facing = Math.atan2(fx_, fz_); this.grounded = false;
    if (c.stam < 1.1 && Math.random() < dt * 10) puffs.emit({ pos: V(b.position.x, b.position.y + 1.9, b.position.z), vel: V(rand(-0.6, 0.6), 1.2, rand(-0.6, 0.6)), life: 0.45, size: 0.09, drag: 2, color: 0x8fd3ff }); // sweat drops: nearly out of puff
    if (this.isPlayer && vy > 0 && (c.step = (c.step || 0) - dt) <= 0) { c.step = 0.32; sfx.step(); }
    this.play('Jump_Idle', 0.12);
    this.mixer.update(dt); this.armPose(); return true;
  }
  // arms reach out for whatever each hand holds (a person, the wall) or forward while grab is held
  armPose() {
    const H = this.hands, inp = this.input; if (this.lifting || this.lifter || this.state !== 'run') return;
    const reachL = H?.l || inp.grab || inp.grabL, reachR = H?.r || inp.grab || inp.grabR; if (!reachL && !reachR) return;
    const b = bones(this), f = V(Math.sin(this.facing), 0, Math.cos(this.facing)), right = V(Math.cos(this.facing), 0, -Math.sin(this.facing));
    const dirTo = (h, sd) => {
      if (h?.o) return V(h.o.pos.x - this.pos.x, h.o.pos.y + 1 - (this.pos.y + 1.25), h.o.pos.z - this.pos.z).normalize();
      if (h?.wall) { const t_ = (this.climb?.t || 0) * 7 + (sd === 'l' ? 0 : PI); return f.clone().multiplyScalar(0.55).add(V(0, 0.85 + (this.climb && (inp.x || inp.z) ? Math.sin(t_) * 0.35 : 0), 0)); }
      return f.clone().add(V(0, 0.12, 0));
    };
    for (const sd of ['l', 'r']) { const h = H?.[sd]; if (!(sd === 'l' ? reachL : reachR)) continue; const S = sd.toUpperCase(), d = dirTo(h, sd).add(right.clone().multiplyScalar(sd === 'l' ? -0.18 : 0.18));
      const up = b['upperarm' + sd] || b['UpperArm' + S], lo = b['lowerarm' + sd] || b['LowerArm' + S], wr = b['wrist' + sd] || b['Fist' + S]; aim(up, lo, d, 0.85); aim(lo, wr, d, 0.85); }
  }
  // ---- lift and throw (hold grab on someone, then let go)
  startLift(o) {
    this.lifting = o; this.liftT = 0; this.grabbed = null; o.lifter = this; o.struggle = 0; o.state = 'run';
    o.body.velocity.set(0, 0, 0); this.play('Punch', 0.05, 0.8); o.play('Jump_Idle', 0.1);
    fx.burst(V(o.pos.x, o.pos.y + 1.6, o.pos.z), 0xffffff, 8, 3);
    if (this.isPlayer) { sfx.pickup(); G.onLift?.(this, o); }
    if (o.isPlayer || o.isPlayer2) { G.onLifted?.(o); sfx.hit(); }
  }
  dropLift(throwIt) {
    const o = this.lifting; this.lifting = null; this.liftT = 0; this.grabT = 0; this.grabCd = 1.2;
    if (!o) return; o.lifter = null; if (o.out) return;
    const fx_ = Math.sin(this.facing), fz_ = Math.cos(this.facing);
    o.body.position.set(this.pos.x + fx_ * 0.9, this.pos.y + 1.85, this.pos.z + fz_ * 0.9);
    if (throwIt) {
      const pw = 12.5 * (this.storm > 0 ? 1.3 : 1) * (this.food === 'power' ? 1.15 : 1);
      o.tumble(V(fx_ * pw, 8, fz_ * pw)); this.play('Punch', 0.05, 1.5); this.swingT = 0.3;
      if (feel.mine(this) || feel.mine(o)) { sfx.swing(); G.shake = Math.max(G.shake, 0.3); }
    } else { o.body.velocity.set(fx_ * 2, 5, fz_ * 2); }
  }
  // being carried: you ride on the carrier's head; mash jump (or wiggle) to get free
  liftedUpdate(dt) {
    const c = this.lifter, b = this.body, inp = this.input;
    if (c.out || c.lifting !== this || c.state !== 'run' || c.stunT > 0 || c.frozenT > 0 || this.out) { if (c.lifting === this) c.dropLift(false); this.lifter = null; return false; }
    b.position.set(c.pos.x, c.pos.y + 1.72, c.pos.z); b.velocity.set(c.body.velocity.x, Math.max(0, c.body.velocity.y), c.body.velocity.z);
    if (inp.jump) { inp.jump = false; this.struggle += 0.2; this.squash = 1.2; fx.burst(V(b.position.x, b.position.y + 0.8, b.position.z), 0xffffff, 3, 2); }
    this.struggle += (Math.hypot(inp.x || 0, inp.z || 0) * 0.22 + (!this.isPlayer && !this.isPlayer2 ? 0.3 * (this.ai?.skill || 0.85) : 0)) * dt;
    this.facing = c.facing + Math.sin(G.t * 9) * 0.25;
    if (this.struggle >= 1) { c.dropLift(false); c.stun(0.5); b.velocity.set(rand(-3, 3), 7, rand(-3, 3)); if (this.isPlayer) sfx.boing(); }
    this.mixer.update(dt); return true;
  }
  // ---- ledges: falling next to a wall whose top is about at your chest? grab it and pull yourself up
  ledgeOK() { const md = G.modeObj; return !!md && !md.noLedge && (md.kind === 'race' || md.kind === 'world' || md.ledge); }
  tryLedge() {
    const p = this.pos, fx_ = Math.sin(this.facing), fz_ = Math.cos(this.facing);
    if (!wallAhead(p, fx_, fz_, 0.9, 0.75)) return; // something solid right in front, at chest height
    const top = groundAt(p.x + fx_ * 0.75, p.y + 1.15, p.z + fz_ * 0.75, 0.35); // and its top a little above the chest
    if (!top || top.hitNormalWorld.y < 0.7) return;
    const ty = top.hitPointWorld.y; if (ty < p.y + 0.95 || ty > p.y + 2.05) return;
    if (groundAt(p.x + fx_ * 0.75, ty + 1.7, p.z + fz_ * 0.75, 1.6)?.hitPointWorld.y > ty + 0.1) return; // no room on top
    this.hang = { t: 0, x: p.x, z: p.z, y: ty - 1.55, top: ty, fx: fx_, fz: fz_ }; this.body.velocity.set(0, 0, 0);
    this.play('Jump_Idle', 0.08); this.squash = 1.1;
    if (this.isPlayer) sfx.pickup?.();
  }
  hangUpdate(dt) {
    const h = this.hang, b = this.body, inp = this.input;
    if (this.state === 'tumble' || this.out) { this.hang = null; return false; }
    h.t += dt;
    // hang for a moment (or press jump), then pull up onto the top and step forward
    const up = h.t > 0.28 || inp.jump; inp.jump = false;
    if (up && !h.climb) { h.climb = 0; this.play('Jump', 0.05); }
    if (h.climb != null) {
      h.climb += dt / 0.26; const k = Math.min(1, h.climb), e = k * k * (3 - 2 * k);
      b.position.set(h.x + h.fx * 0.75 * e, h.y + (h.top + 0.08 - h.y) * Math.min(1, e * 1.4), h.z + h.fz * 0.75 * e);
      if (k >= 1) { this.hang = null; b.velocity.set(h.fx * 3, 0, h.fz * 3); this.grounded = true; this.coyote = 0.12; this.play('Jump_Land', 0.1); fx.dust(V(b.position.x, b.position.y + 0.1, b.position.z), 5); return true; }
    } else b.position.set(h.x, h.y, h.z);
    b.velocity.set(0, 0, 0); this.facing = Math.atan2(h.fx, h.fz);
    this.mixer.update(dt); return true;
  }
  swing() {
    this.swingT = 0.32; this.play('Punch', 0.05, this.storm > 0 ? 2.4 : 1.6); sfx.swing();
    if (this.storm > 0) { // storm punch: a second, faster strike and a ring of lightning
      setTimeout(() => { if (!this.out && this.storm > 0) { this.play('Punch', 0.02, 2.8); sfx.swing(); } }, 130);
      fx.burst(V(this.pos.x + Math.sin(this.facing) * 1.2, this.pos.y + 1.1, this.pos.z + Math.cos(this.facing) * 1.2), 0xc58cff, 14, 8);
    }
  }
  // ---- Storm Bolt
  gain(a) { if (this.storm <= 0) this.anger = Math.min(1, this.anger + a); }
  get formMulStorm() { return this.storm > 0 ? (this.anger > 0.3 ? 1.06 : 1.03) : 1; }
  canStorm() {
    if (this.out || this.finished || this.storm > 0 || this.anger < 1 || this.state === 'tumble') return false;
    const md = G.modeObj; if (!md || (md.noAbilities && md.id !== 'story') || ['training', 'slasher', 'world'].includes(md.id)) return false; // (the story has its own rule below)
    if (md.id === 'story' && !md.zeroOK) return false; // in the story you can only transform after the forest
    if (md.kind === 'race' && md.progress) { // never from first place: you must be 2nd or lower
      const order = G.runners.filter((o) => !o.out).sort((a, b) => (a.finished && b.finished ? a.place - b.place : a.finished ? -1 : b.finished ? 1 : md.progress(b) - md.progress(a)));
      if (order[0] === this) return false;
    }
    return true;
  }
  tryStorm() {
    if (!this.canStorm()) { if (this.isPlayer && this.anger >= 1) toast(G.modeObj?.noAbilities && G.modeObj.id !== 'story' ? t('No powers in this round') : t('Storm Bolt needs you to be 2nd place or lower'), 2); return false; }
    const md = G.modeObj; this.storm = md?.stormTime || STORM_TIME; this.anger = 1;
    dress(this.model, { ...this.equip, skin: md?.stormSkin || 'skin-storm' }, { bat: !!G.modeObj?.bats });
    fx.burst(V(this.pos.x, this.pos.y + 1, this.pos.z), 0xc58cff, 50, 11); sfx.boom?.();
    if (this.isPlayer || this.isPlayer2) { G.banner?.(md?.stormName || t('STORM BOLT!'), true); G.shake = 0.6; sfx.win(); }
    this.play('Yes', 0.05);
    return true;
  }
  endStorm() { this.storm = 0; this.anger = 0; dress(this.model, this.equip, { bat: !!G.modeObj?.bats }); fx.burst(V(this.pos.x, this.pos.y + 1, this.pos.z), 0xbfb6e6, 18, 6); }
  sync(dt = 0) {
    const p = this.body.position;
    if (this.faceT > 0 && (this.faceT -= dt) <= 0) this.face(null);
    { const v = this.body.velocity, still = Math.hypot(v.x, v.z) < 0.3 && this.state === 'run' && !this.emo && !this.finished && !this.carrying;
      this.idleT = still ? (this.idleT || 0) + dt : 0;
      if (this.idleT > 12 && !this.faceId && !G.paused) this.face('sleepy', 0); else if (!still && this.faceId === 'sleepy') this.face(null); }
    this.root.position.set(p.x, p.y, p.z);
    if (this.state === 'tumble') {
      const q = this.body.quaternion; this.root.quaternion.set(q.x, q.y, q.z, q.w);
    } else {
      this.root.quaternion.identity();
      let dy = this.facing - this.model.rotation.y; dy = Math.atan2(Math.sin(dy), Math.cos(dy));
      this.model.rotation.y += dy * Math.min(1, dt * 14);
      if (this.spinT > 0) this.model.rotation.y = this.facing + this.spinAng;
      const lean = this.lifter ? -0.35 : this.state === 'dive' ? 1.25 : this.state === 'getup' ? 1.2 : 0;
      this.leanX = damp(this.leanX ?? 0, lean, 14, dt); this.model.rotation.x = this.state === 'roll' ? this.rollAng : this.leanX; // kept apart so an emote's turn doesn't pile up
      if (this.headT > 0) { this.headT -= dt; this.model.rotation.x += Math.sin((1 - this.headT / 0.32) * PI) * 0.75; }
      // jelly body: a quick stop makes the body wobble forward and back like jelly, a quick start leans it back
      if (this.state === 'run' && !this.emo && !this.lifter && !this.slidePose && dt > 0) {
        const vv = this.body.velocity, fv = vv.x * Math.sin(this.facing) + vv.z * Math.cos(this.facing), acc = clamp((fv - (this.fvPrev ?? fv)) / dt, -70, 70); this.fvPrev = fv;
        this.wobV = (this.wobV || 0) + (-(this.wobX || 0) * 140 - (this.wobV || 0) * 7 - (this.grounded ? acc * 0.42 : 0)) * dt; this.wobX = clamp((this.wobX || 0) + this.wobV * dt, -0.3, 0.3);
        this.model.rotation.x += this.wobX;
      } else { this.wobX = this.wobV = 0; this.fvPrev = undefined; }
      this.model.position.y = this.lifter ? 0 : this.state === 'roll' ? 0.5 : this.state === 'dive' || this.state === 'getup' ? 0.35 : 0;
      // lying on a water slide: the slide sets the whole body's turn (see fantasy.js)
      if (this.slidePose) { this.model.quaternion.copy(this.slidePose.q); this.model.position.copy(this.slidePose.off); }
      // an emote's body move on top (stops if you start running or something hits you)
      const em = this.emo;
      if (em) {
        em.k += dt; const v = this.body.velocity, moving = Math.hypot(v.x, v.z) > 2.2 && !this.finished;
        if (em.k > em.dur || this.state !== 'run' || moving || this.out) this.endEmote();
        else { const o = emotePose(em.id, em.k, em.dur); this.model.position.y += o.dy; this.model.rotation.x += o.rx; this.model.rotation.z = o.rz; if (o.ry) this.root.rotation.y = o.ry; if (em.bub) em.bub.position.y = 2.5 + o.dy * 0.5; }
      } else if (this.dizzyT > 0 && this.stunT > 0) { this.dizzyT -= dt; this.model.rotation.z = Math.sin(G.t * 6.5) * 0.2; this.model.position.y += Math.abs(Math.sin(G.t * 6.5)) * 0.04; }
      else { // a wobbly waddle while running
        const vv = this.body.velocity, sp = Math.hypot(vv.x, vv.z), tz = this.grounded && this.state === 'run' && sp > 1.5 ? Math.sin(G.t * 12.5 + (this.wobPh ??= rand(0, 6))) * 0.075 * Math.min(1, sp / RUN) : 0;
        if (tz || this.model.rotation.z) this.model.rotation.z = damp(this.model.rotation.z, tz, 12, dt);
      }
    }
    if (this.stars.visible) {
      this.stars.rotation.y += dt * 8; this.stars.position.set(0, 1.85, 0);
      this.stars.children.forEach((s, k) => { const a = k * 2.09; s.position.set(Math.cos(a) * 0.55, Math.sin(G.t * 6 + k) * 0.08, Math.sin(a) * 0.55); });
    }
    if (this.tag) { const near = this.isPlayer || this.isPlayer2 ? G.runners?.some((r) => r.isPlayer2) : camera.position.distanceToSquared(this.root.position) < 22 * 22; this.tag.visible = near && !this.model.userData.invisible && this.state !== 'tumble' && !G.hideTags; }
    if (this.marker && this.model.userData.invisible) this.marker.visible = false;
    else if (this.marker) { this.marker.rotation.y += dt * 2.5; this.marker.position.y = 2.35 + Math.sin(G.t * 4) * 0.1; this.marker.visible = this.state !== 'tumble'; }
    const held = this.model.userData.held;
    if (held?.frame) {
      const k = this.swingT > 0 ? 1 - this.swingT / 0.32 : 0;
      const base = held.key.startsWith('gun:') ? PI / 2 : HAND.r[0];
      held.frame.rotation.x = held.key.startsWith('bat:') ? base + Math.sin(k * PI) * 1.9 : base;
    }
    if (this.model.userData.fx && !this.out) { const v = this.body.velocity; skinFx(this.model, dt, this.body.position, { moving: Math.hypot(v.x, v.z) > 1.5, grounded: this.grounded, puffs, scene }); }
    if (this.pet) { const v = this.body.velocity; this.pet.o.visible = !this.out && this.root.visible && !this.model.userData.invisible; this.pet.update(dt, p.x, p.y, p.z, this.facing, Math.hypot(v.x, v.z) > 1.5); this.petAct(dt); }
    // reaching out: arms stretch forward while grabbing or carrying something
    if (!this.kk) { this.armB ||= ['UpperArmL', 'UpperArmR'].map((n) => this.model.getObjectByName(n)); const on = this.input.grab || this.carrying || this.armsUp, up = !on ? 0 : this.armsUp ? this.armsUp : this.carrying === 'lift' ? 1.9 : this.carrying === 'drag' ? 1.0 : 1.4; boneOffset(this.armB[0], 'z', -up); boneOffset(this.armB[1], 'z', up); }
    this.squash = damp(this.squash, this.grounded || this.state === 'tumble' ? 1 : 1 + Math.min(0.1, Math.abs(this.body.velocity.y) / 60), 12, dt);
    const s = this.base; this.model.scale.set(s / Math.sqrt(this.squash), s * this.squash, s / Math.sqrt(this.squash));
  }
  dispose() { this.endEmote(); if (this.tag) { this.tag.material.map.dispose(); this.tag.material.dispose(); } this.pet?.o.removeFromParent(); this.root.removeFromParent(); freeModel(this.root); if (this.pet) freeModel(this.pet.o); if (!this.out) world.removeBody(this.body); this.out = true; }
}

// ---------------------------------------------------------------- bot brain (works on any map)
export function think(r, dt) {
  const inp = r.input, mode = G.modeObj, p = r.pos, ai = r.ai;
  if (r.finished || r.out || r.ride || r.state === 'tumble' || r.frozenT > 0 || r.stunT > 0) { inp.x = inp.z = 0; return; }
  const tgt = mode.target(r, dt);
  if (!tgt) { inp.x = inp.z = 0; return; }
  let dx = tgt.x - p.x, dz = tgt.z - p.z; const d = Math.hypot(dx, dz);
  if (d < (tgt.near ?? 0.4) || tgt.stop) { inp.x = inp.z = 0; } else { inp.x = dx / d; inp.z = dz / d; }
  // a detour is running (after getting stuck): walk sideways / backwards for a moment instead
  if (ai.detour && ai.detour.t > 0 && !tgt.stop) {
    ai.detour.t -= dt; inp.x = ai.detour.x; inp.z = ai.detour.z;
  } else if (d > 1.2 && !tgt.stop && !tgt.push && r.grounded) {
    // a tall wall ahead that a jump won't clear: steer to whichever side is open
    const ux = dx / d, uz = dz / d;
    if (wallAhead(p, ux, uz, 1.7, 1.3)) {
      for (const a of [0.7, -0.7, 1.3, -1.3]) {
        const c = Math.cos(a), sn = Math.sin(a), sx = ux * c - uz * sn, sz = ux * sn + uz * c;
        if (!wallAhead(p, sx, sz, 1.7, 1.6) && groundAt(p.x + sx * 1.6, p.y, p.z + sz * 1.6, 3)) { inp.x = sx; inp.z = sz; break; }
      }
    }
  }
  // see cannonballs and rolling balls coming and step out of the way (dive if it is very close)
  const dodge = mode.dodge?.length ? mode.dodge : G.level?.balls; // (a mode can list its own rolling things)
  if (!tgt.noDodge && dodge?.length && Math.random() < ai.skill + 0.1) for (const b of dodge) {
    const v = b.body.velocity, sp = Math.hypot(v.x, v.z); if (sp < 4) continue;
    const rx = p.x - b.body.position.x, rz = p.z - b.body.position.z, along = (rx * v.x + rz * v.z) / sp;
    if (along < 0 || along > 8 || Math.abs(b.body.position.y - p.y) > 2) continue;
    const perp = (rx * v.z - rz * v.x) / sp;
    if (Math.abs(perp) < 1.5) { const sd = perp >= 0 ? 1 : -1; inp.x = (v.z / sp) * sd; inp.z = -(v.x / sp) * sd; if (along < 2.2 && r.grounded && !r.dived) inp.dive = true; break; }
  }
  const k = tgt.speed ?? 1; inp.x *= k; inp.z *= k;
  if (r.grounded && d > 1.2 && !tgt.noJump) {
    const ux = dx / d, uz = dz / d;
    const near = groundAt(p.x + ux * 1.7, p.y, p.z + uz * 1.7, 3);
    if (!near) {
      // ground to land on 4.8 m ahead, or further (a running jump carries you about 8 m)
      const far = groundAt(p.x + ux * 4.8, p.y + 0.5, p.z + uz * 4.8, 3.5) || groundAt(p.x + ux * 6.6, p.y + 0.5, p.z + uz * 6.6, 3.5);
      if (far && Math.random() < ai.skill + 0.05) inp.jump = true;
      else if (!far && tgt.avoidHoles) { inp.x = -inp.x * 0.3; inp.z = -inp.z * 0.3; }
    } else if (wallAhead(p, ux, uz) && !tgt.push) { if (Math.random() < ai.skill) inp.jump = true; }
  }
  // spinning arms: hop over them
  if (!mode.noHop) for (const sw of G.level.sweepers) {
    const rx = p.x - sw.x, rz = p.z - sw.z; if (Math.hypot(rx, rz) > sw.len + 0.8 || Math.abs(p.y - sw.y) > 1.6) continue;
    const e = new CANNON.Vec3(); sw.body.quaternion.toEuler(e);
    const ax = Math.cos(e.y), az = -Math.sin(e.y), perp = rx * az - rz * ax;
    if (Math.abs(perp) < 1.6 && perp * sw.w < 0 && r.grounded && Math.random() < ai.skill) inp.jump = true;
  }
  // stuck: jump, and let the mode pick another route
  ai.think -= dt;
  if (ai.think < 0) {
    ai.think = 0.7;
    if (ai.lastP && Math.hypot(ai.lastP.x - p.x, ai.lastP.z - p.z) < 0.5 && d > 1.5 && !tgt.stop) {
      // stuck: 1st try a jump, then a sidestep, then back off and go round; after ~6 s go back to the last checkpoint
      ai.stuck++;
      const ux = d ? dx / d : 0, uz = d ? dz / d : 1, side = Math.random() < 0.5 ? 1 : -1;
      if (ai.stuck === 1) inp.jump = true;
      else if (ai.stuck < 4) ai.detour = { x: -uz * side * 0.9 + ux * 0.3, z: ux * side * 0.9 + uz * 0.3, t: 0.9 };
      else if (ai.stuck < 8) { ai.detour = { x: -ux * 0.6 - uz * side * 0.8, z: -uz * 0.6 + ux * side * 0.8, t: 1.1 }; inp.jump = Math.random() < 0.5; }
      else if (mode.kind === 'race' && mode.onFall) { ai.stuck = 0; mode.onFall(r); }
    } else ai.stuck = 0;
    ai.lastP = { x: p.x, z: p.z };
  }
  if (tgt.fire) inp.fire = true;
  // rough play: shove or grab a rival that is right in front (more often for skilled bots, never your own team)
  if (!mode.noPush && r.grounded && Math.random() < dt * 0.9 * ai.skill) { const o = r.nearest(1.6); if (o && (!o.team || o.team !== r.team) && (r.sq == null || o.sq !== r.sq)) { if (Math.random() < 0.6) inp.push = true; else { inp.grab = true; ai.grabT = rand(0.6, 1.4); } } }
  if (ai.grabT > 0) { ai.grabT -= dt; if (ai.grabT <= 0) inp.grab = false; }
  if (r.lifting) {
    ai.liftHold ??= rand(0.45, 1.2); ai.liftHold -= dt; inp.grab = ai.liftHold > 0; inp.x *= 0.4; inp.z *= 0.4;
    if (mode.kind === 'survival' && Math.hypot(p.x, p.z) > 1) r.facing = Math.atan2(p.x, p.z);
    if (!inp.grab) ai.liftHold = null;
  }
  if (tgt.jump && r.grounded) inp.jump = true;
  // combos: roll on after a dive in a race, or spin into a rival close by
  if (r.state === 'dive' && r.stateT > 0.1 && !ai.comboT) { ai.comboT = 1; const o = !mode.noPush && r.nearest(2.2);
    if (o && (!o.team || o.team !== r.team) && Math.random() < 0.5 * ai.skill + 0.15) inp.push = true; else if (mode.kind === 'race' && Math.random() < 0.3) inp.jump = true; }
  if (r.state !== 'dive' && ai.comboT) ai.comboT = 0;
  // dive at a rival who is a few steps ahead (then spin into them)
  if (!mode.noPush && !mode.noDive && !mode.noCombos && r.grounded && !r.dived && r.state === 'run' && Math.random() < dt * 0.5 * ai.skill) { const o = r.nearest(3.6);
    if (o && (!o.team || o.team !== r.team) && (r.sq == null || o.sq !== r.sq)) { const ox = o.pos.x - p.x, oz = o.pos.z - p.z, od = Math.hypot(ox, oz); if (od > 1.7 && groundAt(p.x + (ox / od) * 3, p.y, p.z + (oz / od) * 3, 3)) { r.facing = Math.atan2(ox, oz); inp.dive = true; } } }
  if (!mode.noPush && !r.grounded && r.state === 'run' && r.body.velocity.y < 2 && r.body.velocity.y > 0 && Math.random() < dt * 1.5 * ai.skill) { const o = r.nearest(2.5); if (o && (!o.team || o.team !== r.team) && o.pos.y < r.pos.y - 0.5) inp.push = true; }
  if (r.weapon) { ai.aimT -= dt; if (ai.aimT <= 0) { ai.aimT = rand(0.6, 1.6); G.botFire?.(r); } }
  if (tgt.dive && !r.dived && r.grounded && Math.random() < dt * 2) inp.dive = true;
  else if (!mode.noDive && !r.dived && r.grounded && d > 6 && Math.random() < dt * 0.06) inp.dive = true;
}
