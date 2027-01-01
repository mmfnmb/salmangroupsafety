// Style: emotes (with a wheel to pick them in a round), your victory move, titles under your name,
// a trail behind your feet and a dye colour for your character.
import { THREE, G, V, PI, rand, pick, clamp, puffs, save } from './core.js';
import { t } from './i18n.js';

// ---------------------------------------------------------------- emotes
// each one: a clip if the character has it, plus a little move of the whole body made here (so it works on
// every character), and an emoji bubble over the head
export const EMOTES = [
  { id: 'wave', icon: '👋', name: () => t('Wave'), clip: 'Wave', dur: 1.6 },
  { id: 'yes', icon: '👍', name: () => t('Yes!'), clip: 'Yes', dur: 1.3 },
  { id: 'no', icon: '🙅', name: () => t('No way'), clip: 'No', dur: 1.3 },
  { id: 'dance', icon: '💃', name: () => t('Dance'), clip: 'Dance', alt: 'Idle', dur: 3 },
  { id: 'spin', icon: '🌀', name: () => t('Spin'), clip: 'Jump_Idle', dur: 1.2 },
  { id: 'hop', icon: '🐰', name: () => t('Happy hops'), clip: 'Jump_Idle', dur: 1.8 },
  { id: 'flip', icon: '🤸', name: () => t('Back flip'), clip: 'Jump_Idle', dur: 1.1 },
  { id: 'laugh', icon: '😂', name: () => t('Laugh'), clip: 'Taunt', alt: 'Yes', dur: 1.8 },
  { id: 'cheer', icon: '🎉', name: () => t('Cheer'), clip: 'Cheer', alt: 'Yes', dur: 1.6 },
  { id: 'kick', icon: '🦵', name: () => t('Karate kick'), clip: 'Kick', alt: 'Punch', dur: 1.1 },
  { id: 'robot', icon: '🤖', name: () => t('Robot'), clip: 'Idle', dur: 2.6 },
  { id: 'chicken', icon: '🐔', name: () => t('Chicken dance'), clip: 'Idle', dur: 2.6 },
  { id: 'tornado', icon: '🌪️', name: () => t('Tornado'), clip: 'Spin', alt: 'Jump_Idle', dur: 1.3 },
  { id: 'bow', icon: '🙇', name: () => t('Bow'), clip: 'Idle', dur: 1.5 },
  { id: 'pushups', icon: '💪', name: () => t('Push-ups'), clip: 'PushUps', alt: 'Duck', dur: 3 },
  { id: 'sit', icon: '🧘', name: () => t('Chill'), clip: 'Sit', alt: 'Duck', dur: 3 },
];
export const EMOTE = Object.fromEntries(EMOTES.map((e) => [e.id, e]));
// the extra body move for an emote at time k (seconds): offsets for height and turn
export function emotePose(id, k, dur) {
  const f = clamp(k / dur, 0, 1), o = { dy: 0, rx: 0, ry: 0, rz: 0 };
  if (id === 'spin') { o.ry = (1 - (1 - f) ** 2) * PI * 4; o.dy = Math.sin(f * PI) * 0.35; }
  else if (id === 'hop') { o.dy = Math.abs(Math.sin(k * 8)) * 0.45 * (1 - f * 0.3); o.rz = Math.sin(k * 8) * 0.12; }
  else if (id === 'flip') { o.dy = Math.sin(f * PI) * 1.1; o.rx = -f * PI * 2; }
  else if (id === 'dance') { o.rz = Math.sin(k * 7) * 0.22; o.dy = Math.abs(Math.sin(k * 7)) * 0.16; o.ry = Math.sin(k * 3.5) * 0.5; }
  else if (id === 'laugh') { o.rx = -0.25 + Math.sin(k * 18) * 0.08; o.dy = Math.abs(Math.sin(k * 18)) * 0.05; }
  else if (id === 'no') o.ry = Math.sin(k * 10) * 0.25 * (1 - f);
  else if (id === 'yes') o.dy = Math.abs(Math.sin(k * 6)) * 0.12;
  else if (id === 'cheer') o.dy = Math.abs(Math.sin(k * 7)) * 0.3;
  else if (id === 'robot') { const st = Math.floor(k * 4); o.ry = [0, 0.5, 0, -0.5][st % 4]; o.rz = [0, 0.12, 0, -0.12][(st + 1) % 4]; o.dy = (st % 2) * 0.06; }
  else if (id === 'chicken') { o.rz = Math.sin(k * 14) * 0.16; o.dy = Math.abs(Math.sin(k * 7)) * 0.22; o.ry = Math.sin(k * 3.5) * 0.45; o.rx = 0.18 + Math.sin(k * 7) * 0.1; }
  else if (id === 'tornado') { o.ry = (1 - (1 - f) ** 2) * PI * 6; o.dy = Math.sin(f * PI) * 0.7; }
  else if (id === 'bow') o.rx = Math.sin(f * PI) * 0.7;
  else if (id === 'kick') o.dy = Math.sin(f * PI) * 0.15;
  return o;
}
// the emoji bubble over someone's head
const bubTex = {};
export function bubble(icon) {
  let tx = bubTex[icon];
  if (!tx) {
    const S = 128, cv = document.createElement('canvas'); cv.width = cv.height = S; const x = cv.getContext('2d');
    x.fillStyle = '#ffffff'; x.beginPath(); x.arc(64, 58, 52, 0, PI * 2); x.fill(); x.beginPath(); x.moveTo(52, 104); x.lineTo(64, 126); x.lineTo(76, 104); x.fill();
    x.font = '64px "Apple Color Emoji","Segoe UI Emoji","Noto Color Emoji",sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(icon, 64, 62);
    tx = bubTex[icon] = new THREE.CanvasTexture(cv); tx.colorSpace = THREE.SRGBColorSpace;
  }
  const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: tx, transparent: true, depthWrite: false })); sp.scale.set(0.72, 0.72, 1); sp.renderOrder = 6; return sp;
}
// what you do when you win (Profile > Victory move)
export const victoryMove = () => (EMOTE[save.victory] ? save.victory : 'dance');

// ---------------------------------------------------------------- the emote wheel (B, or the smiley button)
let wheel = null;
export function toggleWheel(onPick) {
  if (wheel && !wheel.hidden) { wheel.hidden = true; return; }
  if (!wheel) {
    const st = document.createElement('style');
    st.textContent = `#emoWheel{position:fixed;inset:0;z-index:40;display:grid;place-items:center;background:rgba(33,18,74,.25)}
#emoWheel .ring{position:relative;width:min(440px,94vw);aspect-ratio:1;border-radius:50%;background:rgba(255,255,255,.9);box-shadow:0 8px 0 rgba(33,18,74,.25)}
#emoWheel button{position:absolute;left:50%;top:50%;width:70px;height:70px;margin:-35px;border-radius:50%;background:#fff;box-shadow:0 4px 0 rgba(33,18,74,.25);display:grid;place-items:center;font-size:34px;line-height:1}
#emoWheel button.in{width:60px;height:60px;margin:-30px;font-size:28px}@media (max-width:420px){#emoWheel button{width:58px;height:58px;margin:-29px;font-size:28px}#emoWheel button.in{width:50px;height:50px;margin:-25px;font-size:23px}#emoWheel button small{font-size:9px}}
#emoWheel button small{display:block;font-size:11px;font-family:var(--body);font-weight:800;margin-top:-6px;color:var(--ink-2)}
#emoWheel button:hover,#emoWheel button:focus-visible{background:var(--sun)}
#emoWheel .mid{position:absolute;left:50%;top:50%;transform:translate(-50%,-50%);font-family:var(--display);font-size:18px;color:var(--ink);text-align:center;pointer-events:none}`;
    document.head.appendChild(st);
    wheel = document.createElement('div'); wheel.id = 'emoWheel'; wheel.hidden = true; document.body.appendChild(wheel);
    wheel.addEventListener('pointerdown', (e) => { if (e.target === wheel) wheel.hidden = true; });
  }
  const R = 37; // percent of the ring
  wheel.innerHTML = `<div class="ring"><div class="mid">${t('Emotes')}</div>${EMOTES.map((e, i) => { const a = (i / EMOTES.length) * PI * 2 - PI / 2; return `<button data-emo="${e.id}" style="transform:translate(${Math.cos(a) * R * 3.3}px,${Math.sin(a) * R * 3.3}px)" aria-label="${e.name()}">${e.icon}<small>${e.name()}</small></button>`; }).join('')}</div>`;
  // place the buttons on the ring by its real size
  const ring = wheel.querySelector('.ring'); wheel.hidden = false;
  const w = ring.getBoundingClientRect().width, OUT = Math.min(10, EMOTES.length), IN = EMOTES.length - OUT;
  wheel.querySelectorAll('[data-emo]').forEach((b, i) => { const inner = i >= OUT, k = inner ? i - OUT : i, n = inner ? IN : OUT, a = (k / n) * PI * 2 - PI / 2 + (inner ? PI / n : 0), rr = w * (inner ? 0.2 : 0.4); if (inner) b.classList.add('in'); b.style.transform = `translate(${Math.cos(a) * rr}px,${Math.sin(a) * rr}px)`; b.addEventListener('click', () => { wheel.hidden = true; onPick(b.dataset.emo); }); });
}
export const wheelOpen = () => !!wheel && !wheel.hidden;
export function closeWheel() { if (wheel) wheel.hidden = true; }

// ---------------------------------------------------------------- titles under your name
// each title unlocks from your stats; "has" gets the save
export const TITLES = [
  { id: 'rookie', name: () => t('Rookie'), has: () => true },
  { id: 'runner', name: () => t('Runner'), need: () => t('Play 10 rounds'), has: (s) => (s.stats.rounds || 0) >= 10 },
  { id: 'jumper', name: () => t('Super Jumper'), need: () => t('Play 30 rounds'), has: (s) => (s.stats.rounds || 0) >= 30 },
  { id: 'qualifier', name: () => t('Always Through'), need: () => t('Qualify 25 times'), has: (s) => (s.stats.qual || 0) >= 25 },
  { id: 'explorer', name: () => t('Explorer'), need: () => t('Play 15 different games'), has: (s) => (s.stats.modes || []).length >= 15 },
  { id: 'crown', name: () => t('Crown Hunter'), need: () => t('Win a crown'), has: (s) => (s.wins || 0) >= 1 },
  { id: 'champ', name: () => t('Champion'), need: () => t('Win 5 crowns'), has: (s) => (s.wins || 0) >= 5 },
  { id: 'rich', name: () => t('Coin Collector'), need: () => t('Earn 5000 coins'), has: (s) => (s.stats.earned || 0) >= 5000 },
  { id: 'dice', name: () => t('Dice Master'), need: () => t('Win Dice Island'), has: (s) => !!s.diceWin },
  { id: 'star', name: () => t('Party Star'), need: () => t('Reach level 10'), has: (s) => 1 + Math.floor((s.xp || 0) / 150) >= 10 },
];
export const titleName = (id) => TITLES.find((x) => x.id === id)?.name() || '';
export const botTitle = () => (Math.random() < 0.45 ? pick(TITLES.slice(1)).id : null);

// ---------------------------------------------------------------- trails behind your feet (unlock with your level)
export const TRAILS = [
  { id: '', name: () => t('None'), lvl: 1 },
  { id: 'sparkle', name: () => t('Sparkles'), lvl: 2, cols: [0xffffff, 0xfff4b0, 0xffd23f] },
  { id: 'hearts', name: () => t('Pink puffs'), lvl: 4, cols: [0xff7ab8, 0xff4f9a, 0xffc2dd] },
  { id: 'mint', name: () => t('Mint bubbles'), lvl: 6, cols: [0x36e0a8, 0xb8ffe6, 0x7fffd4] },
  { id: 'fire', name: () => t('Hot steps'), lvl: 8, cols: [0xff7a3d, 0xffd23f, 0xff4a3d] },
  { id: 'rainbow', name: () => t('Rainbow'), lvl: 10, cols: [0xff4a5e, 0xffa53d, 0xffe14d, 0x4be37a, 0x3d8bff, 0x9b5cff] },
  { id: 'galaxy', name: () => t('Galaxy dust'), lvl: 14, cols: [0x6a4cff, 0xb07cff, 0xffffff, 0x3fd0ff] },
];
const TRAIL = Object.fromEntries(TRAILS.map((x) => [x.id, x]));
// called every frame for a runner on the ground
export function trailTick(r, dt, speed) {
  const tr = TRAIL[r.equip?.trail]; if (!tr?.cols || speed < 2.5) return;
  r.trailT = (r.trailT || 0) - dt; if (r.trailT > 0) return; r.trailT = 0.045;
  const p = r.pos;
  puffs.emit({ pos: V(p.x + rand(-0.2, 0.2), p.y + 0.12, p.z + rand(-0.2, 0.2)), vel: V(rand(-0.4, 0.4), rand(0.4, 1.2), rand(-0.4, 0.4)), life: 0.55, size: rand(0.1, 0.17), drag: 2, color: tr.id === 'rainbow' ? tr.cols[Math.floor(G.t * 10) % tr.cols.length] : pick(tr.cols) });
}
export const botTrail = () => (Math.random() < 0.2 ? pick(TRAILS.slice(1, 5)).id : undefined);

// ---------------------------------------------------------------- dye colours for your character
export const DYES = [null, 0xff5a6e, 0xff8a3d, 0xffd23f, 0x4be37a, 0x36e0a8, 0x3fd0ff, 0x3d8bff, 0x9b5cff, 0xff7ab8, 0xffffff, 0x2b2545];
export const hex = (c) => '#' + c.toString(16).padStart(6, '0');

// ---------------------------------------------------------------- ranks: Bronze to Champion, by rank points (RP)
// Points only go up (no losing points for a bad game): you get a few just for playing, more for getting through.
export const RANKS = [
  { id: 'bronze', icon: '🥉', at: 0, col: '#d08a52', name: () => t('Bronze') },
  { id: 'silver', icon: '🥈', at: 250, col: '#b9c3d6', name: () => t('Silver') },
  { id: 'gold', icon: '🥇', at: 700, col: '#ffc93c', name: () => t('Gold') },
  { id: 'plat', icon: '💠', at: 1400, col: '#5fe0d4', name: () => t('Platinum') },
  { id: 'diamond', icon: '💎', at: 2400, col: '#7fb8ff', name: () => t('Diamond') },
  { id: 'champ', icon: '👑', at: 4000, col: '#ff7ad9', name: () => t('Champion') },
];
export function rankOf(rp = 0) {
  let k = 0; for (let i = 0; i < RANKS.length; i++) if (rp >= RANKS[i].at) k = i;
  const r = RANKS[k], nx = RANKS[k + 1];
  return { ...r, k, rp, next: nx || null, frac: nx ? (rp - r.at) / (nx.at - r.at) : 1 };
}
// points for one finished round
export function rankGain({ won, crown, last, round, rounds, coop }) {
  if (crown) return 100;
  if (!won) return 2;
  if (rounds > 1) return 8 + round * 4 + (last ? 20 : 0);
  return coop ? 10 : 15;
}
export function rankBadge(rp, big = false) { const r = rankOf(rp); return `<span class="rankb${big ? ' big' : ''}" style="--rc:${r.col}">${r.icon} ${r.name()}</span>`; }

// ---------------------------------------------------------------- face expressions
// Bolt's eyes are swapped for drawn ones for a moment: happy when you win, sad when you're out, dizzy after a hit,
// surprised when you're thrown, a wink when you wave... (drawn once per kind and shared by everyone)
const FACE_TEX = {};
export function faceTex(id) {
  if (FACE_TEX[id]) return FACE_TEX[id];
  const W = 256, H = 128, c = document.createElement('canvas'); c.width = W; c.height = H; const g = c.getContext('2d');
  const L = 70, R = W - 70, Y = 62, ink = '#14101f';
  g.lineCap = 'round'; g.lineJoin = 'round'; g.strokeStyle = ink; g.fillStyle = ink;
  const oval = (x, y, rx, ry) => { g.beginPath(); g.ellipse(x, y, rx, ry, 0, 0, PI * 2); g.fill(); };
  const shine = (x, y, r) => { g.fillStyle = '#fff'; g.beginPath(); g.arc(x, y, r, 0, PI * 2); g.fill(); g.fillStyle = ink; };
  const arc = (x, y, up) => { g.lineWidth = 15; g.beginPath(); if (up) g.arc(x, y + 14, 26, PI * 1.12, PI * 1.88); else g.arc(x, y - 18, 26, PI * 0.12, PI * 0.88); g.stroke(); };
  const brow = (x, y, tilt) => { g.lineWidth = 11; g.beginPath(); g.moveTo(x - 24, y - tilt); g.lineTo(x + 24, y + tilt); g.stroke(); };
  if (id === 'happy') { arc(L, Y, true); arc(R, Y, true); }
  else if (id === 'wink') { oval(L, Y, 17, 30); shine(L - 5, Y - 12, 6); arc(R, Y, true); }
  else if (id === 'sad') { for (const [x, s] of [[L, 1], [R, -1]]) { oval(x, Y + 8, 16, 24); shine(x - 5, Y - 2, 6); brow(x, Y - 32, -9 * s); } g.fillStyle = '#6fc8ff'; g.beginPath(); g.ellipse(L + 4, Y + 44, 7, 11, 0, 0, PI * 2); g.fill(); }
  else if (id === 'angry') { for (const [x, s] of [[L, 1], [R, -1]]) { oval(x, Y + 6, 16, 24); shine(x - 5, Y - 2, 5); brow(x, Y - 26, 10 * s); } }
  else if (id === 'wow') { for (const x of [L, R]) { oval(x, Y, 24, 38); shine(x - 8, Y - 16, 9); shine(x + 8, Y + 14, 4); } }
  else if (id === 'dizzy') { g.lineWidth = 9; for (const x of [L, R]) { g.beginPath(); for (let a = 0; a < PI * 5; a += 0.2) { const r = 3 + a * 2.1; g.lineTo(x + Math.cos(a) * r, Y + Math.sin(a) * r * 1.2); } g.stroke(); } }
  else if (id === 'love') { g.fillStyle = '#ff3d7a'; for (const x of [L, R]) { g.beginPath(); g.moveTo(x, Y + 30); g.bezierCurveTo(x - 46, Y - 2, x - 22, Y - 40, x, Y - 14); g.bezierCurveTo(x + 22, Y - 40, x + 46, Y - 2, x, Y + 30); g.fill(); } shine(L - 12, Y - 12, 5); shine(R - 12, Y - 12, 5); }
  else if (id === 'sleepy') { g.lineWidth = 13; for (const x of [L, R]) { g.beginPath(); g.moveTo(x - 24, Y + 6); g.lineTo(x + 24, Y + 6); g.stroke(); } }
  const tx = new THREE.CanvasTexture(c); tx.colorSpace = THREE.SRGBColorSpace; tx.anisotropy = 4;
  return (FACE_TEX[id] = tx);
}
// which face goes with each emote
export const EMOTE_FACE = { wave: 'wink', yes: 'happy', no: 'angry', dance: 'happy', spin: 'dizzy', hop: 'happy', flip: 'wow', laugh: 'happy' };

// ---------------------------------------------------------------- stars for each game (your best is kept)
// 3 stars for a great round, 1 for just getting through; a mode can work out its own (co-op games do)
export function roundStars(md, r, won) {
  if (!md || !r) return 0;
  if (md.starsFor) return clamp(md.starsFor(r, won) | 0, 0, 3);
  if (!won) return 0;
  if (md.team || md.coop) return 3;
  if (md.kind === 'race') return r.place === 1 ? 3 : r.place <= 3 ? 2 : 1;
  return !r.falls ? 3 : r.falls === 1 ? 2 : 1;
}
export const starRow = (n, of = 3) => '★'.repeat(n) + '☆'.repeat(Math.max(0, of - n));
