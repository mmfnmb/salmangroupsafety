// Color Beat: a music game on a dance floor of four big coloured pads. The beat plays and a colour is called (the
// ring on that pad closes in time with the music): be on that pad when the beat lands. Jump right on the beat for a
// Perfect! Hits in a row give bonus points, and the song speeds up. Most points wins. (Push the others off their pad!)
import { THREE, G, V, PI, rand, pick, clamp, fx, sfx, toast } from './core.js';
import { t } from './i18n.js';
import { Level } from './level.js';
import { MODES, MODE_LIST } from './modes.js';

const BPM = 112, BEAT = 60 / BPM, H = 10.4, PS = 4.75; // the floor's half size, a pad's half size
const PADS = [
  { hex: 0xff4a6e, css: '#ff4a6e', sym: '▲', x: -5.2, z: -5.2, semi: 0 },
  { hex: 0x3d8bff, css: '#3d8bff', sym: '●', x: 5.2, z: -5.2, semi: 4 },
  { hex: 0x36d67a, css: '#36d67a', sym: '■', x: -5.2, z: 5.2, semi: 7 },
  { hex: 0xffc93c, css: '#ffc93c', sym: '★', x: 5.2, z: 5.2, semi: 9 },
];
const NAMES = () => [t('Red'), t('Blue'), t('Green'), t('Yellow')];
const ROOTS = [0, -3, 5, 7]; // the chords: C, A minor, F, G
const std = (c, o = {}) => new THREE.MeshStandardMaterial({ color: c, roughness: 0.45, ...o });

function symTex(sym) {
  const cv = document.createElement('canvas'); cv.width = cv.height = 256; const x = cv.getContext('2d');
  x.font = '900 190px system-ui, sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillStyle = 'rgba(255,255,255,0.92)'; x.fillText(sym, 128, 138);
  const tx = new THREE.CanvasTexture(cv); tx.colorSpace = THREE.SRGBColorSpace; return tx;
}

let hudEl = null, popEl = null;
function hud() {
  if (hudEl) return hudEl;
  hudEl = document.createElement('div'); hudEl.id = 'beatHud';
  hudEl.innerHTML = `<style>#beatHud{position:fixed;top:calc(env(safe-area-inset-top,0px) + 12px);left:0;right:0;margin-left:auto;margin-right:auto;width:max-content;display:flex;flex-direction:column;align-items:center;gap:6px;pointer-events:none;z-index:5;direction:ltr}
#beatHud .trk{position:relative;width:min(380px,62vw);height:46px;border-radius:999px;background:rgba(33,18,74,.8);box-shadow:0 4px 0 rgba(0,0,0,.25);overflow:hidden}
#beatHud .hit{position:absolute;left:8px;top:4px;width:38px;height:38px;border-radius:50%;border:4px solid #fff;box-sizing:border-box;z-index:2}
#beatHud .nt{position:absolute;top:7px;left:0;width:32px;height:32px;margin-left:-16px;border-radius:50%;border:3px solid rgba(255,255,255,.95);box-sizing:border-box;display:grid;place-items:center;color:#fff;font-weight:900;font-size:15px;line-height:1}
#beatHud .tk{position:absolute;top:19px;left:0;width:4px;height:8px;margin-left:-2px;border-radius:2px;background:rgba(255,255,255,.3)}
#beatHud .sc{background:rgba(33,18,74,.8);color:#fff;border-radius:999px;padding:3px 14px;font-weight:900;font-size:15px}#beatHud .sc b{color:#ffd23f}
#beatPop{position:fixed;left:50%;top:36%;transform:translate(-50%,-50%);font-weight:900;font-size:46px;line-height:1;color:#fff;-webkit-text-stroke:3px #21124a;paint-order:stroke;pointer-events:none;z-index:6;opacity:0;white-space:nowrap}
#beatPop.go{animation:beatPop .6s ease-out}@keyframes beatPop{0%{opacity:0;transform:translate(-50%,-50%) scale(.6)}25%{opacity:1;transform:translate(-50%,-50%) scale(1.12)}100%{opacity:0;transform:translate(-50%,-85%) scale(1)}}
body.photo #beatHud,body.photo #beatPop{display:none}</style><div class="trk"><div class="hit"></div></div><div class="sc"></div>`;
  document.body.appendChild(hudEl);
  popEl = document.createElement('div'); popEl.id = 'beatPop'; document.body.appendChild(popEl);
  return hudEl;
}
function pop(text, col) { if (!popEl) return; popEl.textContent = text; popEl.style.color = col; popEl.classList.remove('go'); void popEl.offsetWidth; popEl.classList.add('go'); }

const beat = {
  id: 'beat', name: t('Color Beat'), short: t('Rhythm'), kind: 'survival', icon: 'star', camDist: 8.6, camPitch: 0.66, time: 'night',
  noAbilities: true, noItems: true, noCombos: true,
  desc: t('A music game! A colour is called with the beat: be on that pad when the ring closes. Jump right on the beat for a Perfect! Hits in a row give bonus points. Most points wins'),
  weapons: t('Push + Grab'),
  goalText() { return t('Stand on the colour that is called when the beat lands!'); },
  build() {
    const L = new Level({ killY: -10 }); G.level = L;
    // the floor (white lines between the pads) and its low glowing rails
    L.box(0, -0.5, 0, H, 0.6, H);
    const base = new THREE.Mesh(new THREE.BoxGeometry(H * 2, 1.2, H * 2), std(0xf4f1ff, { roughness: 0.3 })); base.position.y = -0.5; base.receiveShadow = true; L.root.add(base);
    const under = new THREE.Mesh(new THREE.BoxGeometry(H * 2 + 0.6, 0.5, H * 2 + 0.6), std(0x2a1a6e)); under.position.y = -1.3; L.root.add(under);
    for (const [x, z, hx, hz] of [[0, -H, H, 0.18], [0, H, H, 0.18], [-H, 0, 0.18, H], [H, 0, 0.18, H]]) {
      L.box(x, 0.4, z, hx, 0.35, hz);
      const rail = new THREE.Mesh(new THREE.BoxGeometry(hx * 2, 0.22, hz * 2), new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: 0xc58cff, emissiveIntensity: 1.2 })); rail.position.set(x, 0.62, z); L.root.add(rail);
      for (const k of [-1, 1]) { const post = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.09, 0.55, 8), std(0xdad0ff)); post.position.set(x + (hx > 1 ? k * hx * 0.6 : 0), 0.35, z + (hz > 1 ? k * hz * 0.6 : 0)); L.root.add(post); }
    }
    // the four pads, with a shape on each (for colour-blind players too) and a ring that closes in time with the beat
    this.pads = PADS.map((pd) => {
      const m = new THREE.MeshStandardMaterial({ color: pd.hex, emissive: pd.hex, emissiveIntensity: 0.25, roughness: 0.35 });
      const pad = new THREE.Mesh(new THREE.BoxGeometry(PS * 2, 0.12, PS * 2), m); pad.position.set(pd.x, 0.06, pd.z); pad.receiveShadow = true; L.root.add(pad);
      const sy = new THREE.Mesh(new THREE.PlaneGeometry(4.2, 4.2), new THREE.MeshBasicMaterial({ map: symTex(pd.sym), transparent: true, depthWrite: false, toneMapped: false }));
      sy.rotation.x = -PI / 2; sy.position.set(pd.x, 0.13, pd.z); sy.renderOrder = 2; L.root.add(sy);
      const ring = new THREE.Mesh(new THREE.TorusGeometry(PS * 1.25, 0.16, 8, 48), new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.9, toneMapped: false }));
      ring.rotation.x = -PI / 2; ring.position.set(pd.x, 0.3, pd.z); ring.visible = false; L.root.add(ring);
      return { ...pd, m, pad, ring, flash: 0 };
    });
    // a disco ball over the middle, speakers in the corners and coloured light beams that sweep the floor
    const ball = new THREE.Mesh(new THREE.IcosahedronGeometry(1.1, 1), std(0xe8ecff, { metalness: 0.9, roughness: 0.15, flatShading: true, emissive: 0x6050a0, emissiveIntensity: 0.4 })); ball.position.set(0, 10, 0); L.root.add(ball); this.ball = ball;
    const cord = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 8, 6), std(0x333344)); cord.position.set(0, 15, 0); L.root.add(cord);
    this.beams = [];
    for (const [k, [x, z]] of [[-1, -1], [1, -1], [-1, 1], [1, 1]].map((q, i) => [i, [q[0] * (H + 3), q[1] * (H + 3)]])) {
      const sp = new THREE.Group(); sp.position.set(x, 0, z); L.root.add(sp);
      const box = new THREE.Mesh(new THREE.BoxGeometry(2.2, 3.6, 2), std(0x2a1a6e)); box.position.y = 1.8; box.castShadow = true; sp.add(box); L.box(x, 1.8, z, 1.1, 1.8, 1);
      for (const [y, r] of [[2.6, 0.62], [1.1, 0.42]]) { const cone = new THREE.Mesh(new THREE.CylinderGeometry(r, r * 0.6, 0.2, 18), std(0x121028)); cone.rotation.x = PI / 2; cone.position.set(0, y, 1.05 * Math.sign(-z)); cone.rotation.y = 0; sp.add(cone); cone.lookAt(0, y, 0); }
      sp.rotation.y = Math.atan2(-x, -z); sp.userData.k = k; this.beams.push(sp);
      const beam = new THREE.Mesh(new THREE.ConeGeometry(2.4, 16, 20, 1, true), new THREE.MeshBasicMaterial({ color: PADS[k].hex, transparent: true, opacity: 0.16, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, toneMapped: false }));
      beam.geometry.translate(0, -8, 0); const hold = new THREE.Group(); hold.position.set(x * 0.92, 5.2, z * 0.92); hold.add(beam); L.root.add(hold); sp.userData.beam = hold;
    }
    L.scenery(70, -70, 36);
    // the song: calls come every 4 beats, then every 3, then every 2 (the fast bit)
    this.calls = []; let tt = 8 * BEAT, prev = -1, id = 0;
    for (const [n, lead] of [[8, 4], [8, 3], [10, 2]]) for (let k = 0; k < n; k++) { let c; do c = Math.floor(Math.random() * 4); while (c === prev && Math.random() < 0.75); prev = c; this.calls.push({ id: id++, c, A: tt, H: tt + lead * BEAT, lead, done: false }); tt += lead * BEAT; }
    this.endT = tt + 4 * BEAT; this.t = 0; this.nextBeat = 0; this.beatN = 0; this.pulse = 0; this.started = false;
    for (const r of G.runners || []) { r.pts = 0; r.beatCombo = 0; r.beatHits = 0; }
    this.fly = [[0, 20, 26, 0, 0, 0], [16, 9, 16, 0, 1, 0], [0, 12, 18, 0, 0, 0]];
    hud(); hudEl.hidden = true;
  },
  spawn(i, n) { const a = (i / n) * PI * 2; return { x: Math.cos(a) * 2.2, y: 0.4, z: Math.sin(a) * 2.2, facing: PI }; },
  padAt(r) { const x = r.pos.x, z = r.pos.z; if (r.out || r.pos.y > 4 || r.pos.y < -1.5 || Math.abs(x) < 0.45 || Math.abs(z) < 0.45 || Math.abs(x) > H || Math.abs(z) > H) return -1; return (x > 0 ? 1 : 0) + (z > 0 ? 2 : 0); },
  cur() { return this.calls.find((c) => !c.done); },
  onBeat(n) {
    const bar = Math.floor(n / 4) % 4, k = n % 4, root = ROOTS[bar], fast = this.cur()?.lead === 2;
    sfx.drum(k % 2 ? 'snare' : 'kick'); sfx.drum('hat', BEAT / 2); if (fast) { sfx.drum('hat', BEAT / 4); sfx.drum('hat', BEAT * 0.75); }
    if (k === 3 && fast) sfx.drum('clap', BEAT / 2);
    sfx.synth(root - 24, BEAT * 0.9, 'square', 0.05); sfx.synth(root - 12, BEAT * 0.4, 'square', 0.03, BEAT / 2);
    if (k === 0) for (const s of [0, 4, 7]) sfx.synth(root + s, BEAT * 3.6, 'sine', 0.025);
    this.pulse = 1;
  },
  judge(c) {
    c.done = true; const pd = this.pads[c.c]; pd.flash = 1; pd.ring.visible = false;
    sfx.synth(PADS[c.c].semi + 12, 0.3, 'triangle', 0.1); sfx.synth(PADS[c.c].semi + 19, 0.24, 'triangle', 0.05, 0.06);
    fx.burst(V(pd.x, 0.5, pd.z), pd.hex, 26, 7);
    for (const r of G.runners) {
      if (r.out) continue;
      const ok = this.padAt(r) === c.c, perfect = ok && r.beatJumpT != null && r.beatJumpT > c.H - 0.3 && r.beatJumpT < c.H + 0.12;
      if (ok) {
        r.beatCombo = (r.beatCombo || 0) + 1; r.beatHits = (r.beatHits || 0) + 1; let add = perfect ? 2 : 1; const bonus = r.beatCombo % 5 === 0; if (bonus) add += 2; r.pts = (r.pts || 0) + add;
        fx.burst(V(r.pos.x, r.pos.y + 1.4, r.pos.z), perfect ? 0xffffff : pd.hex, perfect ? 16 : 8, 4);
        if (r.isPlayer) { pop(perfect ? t('Perfect! +{n}', { n: add }) : t('Good +{n}', { n: add }), perfect ? '#ffd23f' : '#ffffff'); if (perfect) sfx.star(); if (bonus) toast(t('{n} in a row! +2', { n: r.beatCombo }), 1.2); }
      } else { if (r.isPlayer && r.beatCombo >= 3) toast(t('Combo lost'), 0.9); r.beatCombo = 0; if (r.isPlayer) pop(t('Miss'), '#ff8a9a'); }
    }
  },
  update(dt) {
    if (!this.started) { this.started = true; sfx.music(null); hudEl.hidden = false; }
    this.t += dt;
    while (this.nextBeat <= this.t) { this.onBeat(this.beatN++); this.nextBeat += BEAT; }
    // jumps (for Perfects)
    for (const r of G.runners) { if (r.grounded) r._bg = true; else if (r._bg) { r._bg = false; if (r.body.velocity.y > 4) r.beatJumpT = this.t; } }
    for (const c of this.calls) if (!c.done && this.t >= c.H) this.judge(c);
    const c = this.cur(), D = this.pulse; this.pulse = Math.max(0, this.pulse - dt * 4);
    for (const [i, pd] of this.pads.entries()) {
      const on = c && i === c.c && this.t >= c.A; pd.flash = Math.max(0, pd.flash - dt * 3);
      pd.m.emissiveIntensity = 0.22 + D * 0.18 + (on ? 0.55 + Math.max(0, Math.sin(this.t * 2 * PI / BEAT)) * 0.35 : 0) + pd.flash * 1.4;
      if (on) { const k = clamp((c.H - this.t) / (c.H - c.A), 0, 1); pd.ring.visible = true; pd.ring.scale.setScalar(0.22 + k * 0.85); pd.ring.material.opacity = 0.55 + (1 - k) * 0.45; } else pd.ring.visible = false;
    }
    this.ball.rotation.y += dt * 0.8; this.ball.scale.setScalar(1 + D * 0.06);
    if (Math.random() < dt * 14) { const a = rand(0, PI * 2), b = rand(0.2, 1.2); fx.burst(V(Math.cos(a) * 1.15 * Math.cos(b), 10 - Math.sin(b) * 1.1, Math.sin(a) * 1.15 * Math.cos(b)), pick([0xffffff, 0xffd23f, 0xc58cff]), 1, 2); }
    for (const sp of this.beams) { const k = sp.userData.k, bm = sp.userData.beam; bm.rotation.set(0.55 + Math.sin(this.t * 0.9 + k) * 0.35, 0, Math.sin(this.t * 0.7 + k * 1.7) * 0.5); bm.rotation.order = 'YXZ'; bm.rotation.y = Math.atan2(-sp.position.x, -sp.position.z); bm.children[0].material.opacity = 0.1 + D * 0.12; }
    this.drawHud(c);
    if (this.t >= this.endT) { this.calls.forEach((q) => (q.done = true)); hudEl.hidden = true; G.endRound(); }
  },
  drawHud(c) {
    const el = hudEl, trk = el.querySelector('.trk'), W = trk.clientWidth || 360, px = (W - 44) / 4.6, x0 = 27;
    el.querySelector('.hit').style.borderColor = c ? PADS[c.c].css : '#fff';
    const want = this.calls.filter((q) => !q.done && q.H - this.t < 4.8).slice(0, 7);
    let nts = trk.querySelectorAll('.nt'); while (nts.length < want.length) { const d = document.createElement('div'); d.className = 'nt'; trk.appendChild(d); nts = trk.querySelectorAll('.nt'); }
    nts.forEach((d, i) => { const q = want[i]; if (!q) { d.style.display = 'none'; return; } d.style.display = ''; d.style.background = PADS[q.c].css; d.textContent = PADS[q.c].sym; d.style.transform = `translateX(${x0 + (q.H - this.t) * px}px) scale(${q === c && this.t >= q.A ? 1.12 : 0.9})`; });
    let tks = trk.querySelectorAll('.tk'); while (tks.length < 10) { const d = document.createElement('div'); d.className = 'tk'; trk.insertBefore(d, trk.firstChild); tks = trk.querySelectorAll('.tk'); }
    const first = Math.ceil(this.t / BEAT); tks.forEach((d, i) => { const bt = (first + i) * BEAT; d.style.transform = `translateX(${x0 + (bt - this.t) * px}px)`; });
    const me = G.player, sc = el.querySelector('.sc'); sc.hidden = !(me?.beatCombo >= 2); if (!sc.hidden) sc.innerHTML = `${t('Combo')} <b>×${me.beatCombo}</b>`;
  },
  onFall(r) { // back on the floor in the middle (you miss what was called while you were gone)
    r.beatCombo = 0; const a = rand(0, PI * 2); r.reset(Math.cos(a) * 1.4, 6, Math.sin(a) * 1.4, PI); r.ghostT = 1.2;
    if (r.isPlayer) toast(t('Back to the dance floor!'), 1.2);
  },
  hudInfo() { const me = G.player; return { value: me?.pts || 0, label: t('Points') }; },
  ranked() { return G.runners.filter((r) => !r.out).sort((a, b) => (b.pts || 0) - (a.pts || 0)); },
  survivors() { const rk = this.ranked(); if (!rk.length) return []; const n = Math.max(1, Math.ceil(rk.length * 0.6)), cut = rk[Math.min(n, rk.length) - 1].pts || 0; return rk.filter((r) => (r.pts || 0) >= cut && (r.pts || 0) > 0); },
  resultText() { const w = this.ranked()[0]; return w ? t('{p} danced best with {n} points!', { p: w.name, n: w.pts || 0 }) : ''; },
  starsFor(r, won) { if (!won) return 0; const k = (r.beatHits || 0) / Math.max(1, this.calls.length); return k >= 0.85 ? 3 : k >= 0.6 ? 2 : 1; },
  target(r, dt) {
    const ai = r.ai, p = r.pos, c = this.cur();
    if (!c || this.t < c.A - 0.05) { ai.idle ??= { x: rand(-2, 2), z: rand(-2, 2) }; return { x: ai.idle.x, z: ai.idle.z, near: 0.8, noJump: true, speed: 0.5 }; }
    if (ai.callId !== c.id) {
      ai.callId = c.id; ai.react = rand(0.12, 0.6) / (0.55 + ai.skill * 0.5);
      const good = Math.random() < clamp(0.5 + ai.skill * 0.42 - (c.lead === 2 ? 0.1 : 0), 0.45, 0.95);
      ai.padGo = good ? c.c : pick([0, 1, 2, 3].filter((q) => q !== c.c));
      const pd = PADS[ai.padGo]; ai.spot = { x: pd.x + rand(-3, 3), z: pd.z + rand(-3, 3) };
    }
    ai.react -= dt; if (ai.react > 0) return { x: p.x, z: p.z, stop: true };
    // a jump right on the beat (better bots more often)
    if (r.grounded && this.padAt(r) === ai.padGo && c.H - this.t < 0.2 && c.H - this.t > 0.1 && ai.jumpFor !== c.id) { ai.jumpFor = c.id; if (Math.random() < 0.2 + ai.skill * 0.5) r.input.jump = true; }
    return { x: ai.spot.x, z: ai.spot.z, near: 0.7, noJump: true };
  },
  cleanup() { if (hudEl) hudEl.hidden = true; if (popEl) popEl.classList.remove('go'); for (const r of G.runners) r.beatJumpT = null; },
};
MODES.beat = beat; MODE_LIST.push(beat);
