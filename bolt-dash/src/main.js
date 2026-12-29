// Game flow: lobby menu, matchmaking, show rounds, HUD, camera, input, build mode.
import { applyCB, applyTime, randomTime, camera2, camera3, camera4, renderSplit, THREE, CANNON, M, G, V, PI, rand, pick, clamp, damp, $, IS_TOUCH, store, save, persist, sfx, toast, renderer, scene, camera, canvas, sky, sun, world, puffs, confetti, fx, loadAssets, place, instanced, SkeletonUtils, renderScene, applyQuality, loadExtras, autoResReset, freeModel } from './core.js';
import { useAbility, abilitiesOn, abilityText, clearAbilities, CINE, cineTick } from './abilities.js';
import { vfxUpdate, vfxClear, feel } from './vfx.js';
import { ann } from './announcer.js';
import { makeBody, loadChars, charsReady, kkBoneFix, TIER, CHAR } from './chars.js';
import { t, LANG, LANGS, setLang, translateDom } from './i18n.js';
import { setPaintV, paintStroke, paintPattern, hasPaint } from './cosmetics.js';
import { rarity, ITEMS, ITEM, CATS, SKINS, BATS, THUMB, computeBoneFix, dress, randomEquip, makeThumbs, holdItem, skinFx, updateGold, makePet , SET_ITEMS, owns, wears } from './cosmetics.js';
import { Runner, think } from './runner.js';
import { Level, finishLevel } from './level.js';
import { MODES, MODE_LIST } from './modes.js';
import { cardOvr, cardTier } from './sports.js';
import './party.js';
import './party2.js';
import './party3.js';
import './party4.js';
import './party5.js';
import './party6.js';
import './party7.js';
import './maze.js';
import './clouds.js';
import './slide.js';
import './pipenet.js';
import './tower.js';
import './bounce.js';
import './slasher.js';
import { net, openOnline, nameOf, equipOf, stateOf, sendMe, mulberry, backToRoom, seekMatch, joinMatch, leaveRoom, cleanName, isHost, emitStart, startHome, ONLINE_MODES } from './net.js';
import { story, loadStoryPacks, loadKK, storyState, storyHas, STORY_CHAPTERS, S as SS } from './story.js';
window.__BD.loadKK = loadKK;
import { world as worldMode, initWorld, vortex, loadPacks, loadPack, need, useBuff, WORLD_MODELS, life, saveLife , prefetchWorld } from './world.js';
import { home as homeMode, HOME_MODELS } from './home.js';
import { APP, onBack } from './app.js';
import { placePowerBoxes, updatePowers } from './items.js';
import { board, initBoard, startBoard, exitBoard, boardThumb } from './board.js';
import { openPhoto, closePhoto, photoOn, photoUpdate, albumHtml, showAlbumPhoto } from './photo.js';
import './coop.js';
import './temple.js';
import './rhythm.js';
import { brawlRules } from './brawl.js';
import { roundStars, starRow, RANKS, rankOf, rankGain, rankBadge, EMOTES, EMOTE, emotePose, toggleWheel, wheelOpen, closeWheel, victoryMove, TITLES, titleName, botTitle, TRAILS, botTrail, DYES, hex } from './style.js';
import { WEAPONS, giveWeapon, fire, botFire, updateProjectiles, updatePickups, tickWeapons, clearProjectiles, dropWeapon } from './weapons.js';
import { editor, customMode, getMap, PIECES, MAP_TYPES, piecesFor } from './build.js';
import { comm, initCommunity, allMaps, featuredMaps, mapHash, publishMap, unpublishMap, recordPlay, liked, toggleLike, setFeatured, PUBLISH_PRICE, MAX_MAPS } from './community.js';

const NAMES = ['Zizo', 'Nour', 'Hamo', 'Lulu', 'Tito', 'Mido', 'Koko', 'Dodo', 'Bebo', 'Roro', 'Soso', 'Fofa', 'Sheko', 'Biscuit', 'Caramel', 'Pepper', 'Sesame', 'Noodle'];
const icon = (n, cls = 'i') => `<svg class="${cls}"><use href="#i-${n}"/></svg>`;
const show = (id, on) => { $(id).hidden = !on; };

// ---------------------------------------------------------------- progress: level, challenges, achievements, rewards
const today = () => new Date().toISOString().slice(0, 10);
const weekId = () => { const d = new Date(); const j = new Date(d.getFullYear(), 0, 1); return d.getFullYear() + '-' + Math.floor(((d - j) / 86400000 + j.getDay()) / 7); };
const freshDaily = () => ({ day: today(), list: [
  { k: 'coins', text: t('Collect 30 coins in rounds'), goal: 30, prog: 0, rew: 150 },
  { k: 'qualify', text: t('Qualify in 3 rounds'), goal: 3, prog: 0, rew: 200 },
  { k: 'dive', text: t('Dive 15 times'), goal: 15, prog: 0, rew: 100 },
] });
const freshWeekly = () => ({ week: weekId(), list: [
  { k: 'crown', text: t('Win the crown in a Show'), goal: 1, prog: 0, rew: 1500 },
  { k: 'qualify', text: t('Qualify in 20 rounds'), goal: 20, prog: 0, rew: 1000 },
  { k: 'coins', text: t('Collect 300 coins in rounds'), goal: 300, prog: 0, rew: 800 },
] });
const ACH = [
  { k: 'qualify', goal: 1, text: t('First qualification'), rew: 200 }, { k: 'win', goal: 1, text: t('First win'), rew: 500 }, { k: 'crown', goal: 1, text: t('First crown'), rew: 2000 },
  { k: 'shows', goal: 10, text: t('Play 10 Shows'), rew: 1000 }, { k: 'modes', goal: 7, text: t('Play every mode'), rew: 1000 }, { k: 'dive', goal: 100, text: t('Dive 100 times'), rew: 500 },
  { k: 'rare', goal: 1, text: t('Get a rare character'), rew: 1000 }, { k: 'qualify', goal: 50, text: t('Qualify 50 times'), rew: 2500 }, { k: 'crown', goal: 5, text: t('5 crowns'), rew: 5000 },
];
save.weekly = store.get('weekly', null); save.ach = store.get('ach', {}); save.achDone = store.get('achDone', []); save.codes = store.get('codes', []); save.wheelDay = store.get('wheelDay', '');
const persist2 = () => { persist(); for (const k of ['weekly', 'ach', 'achDone', 'codes', 'wheelDay']) store.set(k, save[k]); };
if (!save.daily || save.daily.day !== today()) save.daily = freshDaily();
if (!save.weekly || save.weekly.week !== weekId()) save.weekly = freshWeekly();
function reward(n, why) { save.coins += n; save.stats.earned = (save.stats.earned || 0) + n; toast(`${why}: +${n} ${t('coins')}`, 2.4); sfx.coin(); }
function track(k, n = 1) {
  if (save.daily.day !== today()) save.daily = freshDaily();
  if (save.weekly.week !== weekId()) save.weekly = freshWeekly();
  for (const c of [...save.daily.list, ...save.weekly.list]) if (c.k === k && c.prog < c.goal) { c.prog = Math.min(c.goal, c.prog + n); if (c.prog >= c.goal) reward(c.rew, t('Challenge complete')); }
  save.ach[k] = (save.ach[k] || 0) + n;
  ACH.forEach((a, i) => { if (a.k === k && !save.achDone.includes(i) && save.ach[k] >= a.goal) { save.achDone.push(i); setTimeout(() => reward(a.rew, t('Achievement') + ': ' + t(a.text)), 900); } });
  persist2();
}
const levelOf = (xp) => ({ lvl: 1 + Math.floor(xp / 150), cur: xp % 150, need: 150 });
G.onPlayerDive = () => track('dive');
// the combo moves: say the name the first few times you pull one off
const COMBO = { roll: () => t('Egg roll!'), spin: () => t('Spin attack!'), pound: () => t('Ground pound!'), kick: () => t('Flying kick!'), headbutt: () => t('Headbutt!'), bigpunch: () => t('Big punch!') }; const comboSaid = {};
G.onCombo = (id) => { comboSaid[id] = (comboSaid[id] || 0) + 1; if (comboSaid[id] <= 2 && COMBO[id]) toast('✨ ' + COMBO[id](), 1.1); };
// lift and throw: a hint the first few times
G.onClimb = () => { save.climbHints = (save.climbHints || 0) + 1; if (save.climbHints <= 3) toast(IS_TOUCH ? t('Climbing! Keep holding grab and push toward the wall. Jump to kick off') : t('Climbing! Keep holding grab (G, or Z and X for each hand) and press forward. Space kicks off'), 2.6); };
G.onLift = () => { save.liftHints = (save.liftHints || 0) + 1; if (save.liftHints <= 3) toast(t('Let go of grab to throw!'), 1.6); };
G.onLifted = (o) => { if (o === G.player || !flow.local2) toast(t('You got picked up! Tap jump fast to get free!'), 1.8); };
// season track: rewards unlock as your level goes up
const SEASON = [
  { lvl: 2, coins: 200 }, { lvl: 3, item: 'skin-mint' }, { lvl: 4, coins: 400 }, { lvl: 5, item: 'h-cone' }, { lvl: 6, item: 'bat-bread' }, { lvl: 7, coins: 800 },
  { lvl: 8, item: 'f-sun' }, { lvl: 9, item: 'skin-night' }, { lvl: 10, coins: 1500 }, { lvl: 12, item: 'bat-pan' }, { lvl: 14, item: 'h-queen' }, { lvl: 16, coins: 3000 },
  { lvl: 18, item: 'bat-gold' }, { lvl: 20, item: 'skin-crystal' },
];
function claimSeason() {
  const L = levelOf(save.xp).lvl;
  for (const r of SEASON) if (r.lvl <= L && !save.season.includes(r.lvl)) {
    save.season.push(r.lvl);
    if (r.coins) reward(r.coins, t('Season level {n}', { n: r.lvl }));
    else if (!save.owned.includes(r.item)) { save.owned.push(r.item); toast(t('Season: unlocked {x}', { x: ITEM[r.item].name }), 2.4); sfx.pickup(); }
    else reward(300, t('Season'));
  }
  persist2();
}
// daily login reward: a 7-day streak that grows
const DAILY = [50, 80, 120, 180, 250, 350, 500];
function dailyState() {
  const d = save.dailyRew, y = new Date(Date.now() - 86400000).toISOString().slice(0, 10);
  const can = d.day !== today(); const streak = can ? (d.day === y ? d.streak % 7 : 0) : (d.streak - 1) % 7;
  return { can, idx: streak };
}
function claimDaily() {
  const s = dailyState(); if (!s.can) return;
  const n = DAILY[s.idx]; save.dailyRew = { day: today(), streak: s.idx + 1 }; reward(n, t('Daily reward (day {n})', { n: s.idx + 1 })); persist2();
}
// week event: one mode gives double coins
const EVENT_MODES = ['fall', 'race', 'stars', 'ball', 'cannons', 'climb', 'arena'];
const eventMode = () => EVENT_MODES[parseInt(weekId().split('-')[1]) % EVENT_MODES.length];
// ...and a twist that changes every week, played in that mode's rounds
const TWISTS = [
  { id: 'moon', icon: '🌙', name: () => t('Moon jumps'), desc: () => t('Low gravity: everyone floats!') },
  { id: 'bighead', icon: '🎈', name: () => t('Big heads'), desc: () => t('Everyone has a huge head!') },
  { id: 'speedy', icon: '⚡', name: () => t('Speedy feet'), desc: () => t('Everyone runs faster!') },
  { id: 'bouncy', icon: '🦘', name: () => t('Super jumps'), desc: () => t('Everyone jumps higher!') },
  { id: 'tiny', icon: '🐜', name: () => t('Tiny runners'), desc: () => t('Everyone is tiny!') },
  { id: 'giant', icon: '🦖', name: () => t('Giants'), desc: () => t('Everyone is huge!') },
  { id: 'icy', icon: '🧊', name: () => t('Icy floor'), desc: () => t('Everything is slippery like ice!') },
];
const twistOfWeek = () => TWISTS[(parseInt(weekId().split('-')[1]) * 3 + 1) % TWISTS.length];

// ---------------------------------------------------------------- input
const keys = new Set();
const ctl = { jump: false, dive: false, fire: false, held: false, charge: null, stick: { x: 0, y: 0 }, yaw: 0, pitch: 0.26 };
// player 2 (split screen): arrows to move, Enter jump, Right Shift dive, . hit, , push, / grab, ' storm (or a game controller)
const ctl2 = { jump: false, dive: false, fire: false, push: false, storm: false, grab: false, held: false, stick: { x: 0, y: 0 }, yaw: 0, pitch: 0.26, pad: {}, dragT: 0 };
const camPos2 = V(0, 6, 16), camLook2 = V();
// players 3 and 4 (up to four on one screen): the same set of controls, on their own keys or a game controller each
const mkCtl = () => ({ jump: false, dive: false, fire: false, push: false, storm: false, grab: false, held: false, stick: { x: 0, y: 0 }, yaw: 0, pitch: 0.26, pad: {}, dragT: 0 });
const ctl3 = mkCtl(), ctl4 = mkCtl();
const CTLS = [ctl, ctl2, ctl3, ctl4];
const camPos3 = V(0, 6, 16), camLook3 = V(), camPos4 = V(0, 6, 16), camLook4 = V();
const CAMS = [null, { cam: camera2, pos: camPos2, look: camLook2 }, { cam: camera3, pos: camPos3, look: camLook3 }, { cam: camera4, pos: camPos4, look: camLook4 }];
// keys of each extra player: [up, down, left, right, jump, dive, hit, push, grab, storm, ability, knockout]
const KMAP = [null,
  ['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Enter', 'ShiftRight', 'Period', 'Comma', 'Slash', 'Quote', 'Semicolon', 'BracketRight'],
  ['KeyI', 'KeyK', 'KeyJ', 'KeyL', 'KeyU', 'KeyO', 'KeyY', 'KeyH', 'KeyN', 'KeyP', 'KeyB', 'KeyM'],
  ['Numpad8', 'Numpad5', 'Numpad4', 'Numpad6', 'Numpad0', 'NumpadEnter', 'Numpad7', 'Numpad9', 'Numpad1', 'NumpadAdd', 'NumpadDivide', 'NumpadMultiply']];
const ACT = ['jump', 'dive', 'fire', 'push', 'grab', 'storm', 'ab', 'ult'];
addEventListener('keydown', (e) => {
  if (e.repeat) return; keys.add(e.code);
  if (e.code === 'Space') { ctl.jump = true; e.preventDefault(); }
  if (flow.local2) { // player 2 owns the arrows, Enter and Right Shift; 3 and 4 have their own keys
    for (let k = 1; k < (flow.nLocal || 2); k++) { const km = KMAP[k], i = km.indexOf(e.code); if (i < 0) continue; e.preventDefault(); if (i >= 4) CTLS[k][ACT[i - 4]] = true; }
  }
  if (e.code === 'ShiftLeft' || (e.code === 'ShiftRight' && !flow.local2) || e.code === 'KeyE') ctl.dive = true;
  if (e.code === 'KeyF' || (e.code === 'Enter' && !flow.local2)) { ctl.fire = true; ctl.held = true; }
  if (e.code === 'KeyE' && G.modeObj?.id === 'world') { if (!worldMode.serve()) worldMode.act(); }
  if (G.modeObj?.id === 'home' && flow.state === 'play' && !G.paused) { if (e.code === 'KeyE') homeMode.act('use'); else if (e.code === 'KeyR') homeMode.act('rotR'); }
  if (e.code === 'KeyQ') ctl.push = true;
  if (e.code === 'KeyC') ctl.ab = true;
  if (e.code === 'KeyV') ctl.ult = true;
  if (e.code === 'KeyT') ctl.storm = true;
  if (e.code === 'KeyM' && G.modeObj?.id === 'story' && flow.state === 'play') G.modeObj.openBoard();
  if (e.code === 'KeyG') ctl.grab = true;
  if (e.code === 'KeyZ' && !flow.local2) ctl.grabL = true; if (e.code === 'KeyX' && !flow.local2) ctl.grabR = true;
  if (e.code === 'Escape' && flow.state === 'play' && !photoOn()) { e.preventDefault(); togglePause(); } // claimed, so it doesn't also stop the announcer's voice
});
addEventListener('keyup', (e) => { keys.delete(e.code); if (e.code === 'KeyF' || (e.code === 'Enter' && !flow.local2)) ctl.held = false; if (e.code === 'KeyG') ctl.grab = false; if (e.code === 'KeyZ') ctl.grabL = false; if (e.code === 'KeyX') ctl.grabR = false; });
addEventListener('blur', () => keys.clear());
let drag = null;
canvas.addEventListener('pointerdown', (e) => {
  sfx.unlock();
  let pk = 0; if (flow.local2 && G.player2 && flow.state === 'play') { const right = e.clientX > innerWidth / 2, low = e.clientY > innerHeight / 2; pk = flow.nLocal > 2 ? (low ? 2 : 0) + (right ? 1 : 0) : (innerWidth >= innerHeight ? right : low) ? 1 : 0; if (pk >= flow.nLocal) pk = flow.nLocal - 1; }
  drag = { id: e.pointerId, x: e.clientX, y: e.clientY, sx: e.clientX, sy: e.clientY, moved: 0, p2: pk > 0, pk };
  canvas.setPointerCapture(e.pointerId);
  if (paintOn() && paintAt(e, true)) { drag.paint = true; return; }
  if (flow.state === 'play' && !IS_TOUCH && G.modeObj?.bats) ctl.held = true;
});
canvas.addEventListener('pointermove', (e) => {
  if (!drag || drag.id !== e.pointerId) return;
  if (drag.paint) { paintAt(e, false); return; }
  const dx = e.clientX - drag.x, dy = e.clientY - drag.y; drag.moved += Math.abs(dx) + Math.abs(dy);
  if (drag.moved >= 8 && ctl.held && ctl.charge && !keys.has('KeyF')) { ctl.held = false; ctl.charge = null; show('pwr', false); }
  if (flow.state === 'build') { if (pinch.pts.size < 2) editor.cam.x = clamp(editor.cam.x - dx * editor.cam.zoom * 0.0025, -14, 14); if (pinch.pts.size < 2) editor.cam.z = clamp(editor.cam.z - dy * editor.cam.zoom * 0.004, -80, 14); }
  else if (flow.state === 'menu') { lobby.spin = (lobby.spin || 0) + dx * 0.012; lobby.spinT = 4; }
  else if (drag.p2) { const c = CTLS[drag.pk]; c.dragT = performance.now(); c.yaw -= dx * 0.006 * save.sens; c.pitch = clamp(c.pitch + dy * 0.004 * save.sens, -0.45, 1.1); }
  else { ctl.dragT = performance.now(); ctl.yaw -= dx * 0.006 * save.sens; ctl.pitch = clamp(ctl.pitch + dy * 0.004 * save.sens, -0.45, 1.1); }
  drag.x = e.clientX; drag.y = e.clientY;
});
canvas.addEventListener('pointerup', (e) => {
  if (!keys.has('KeyF')) ctl.held = false;
  if (drag && drag.moved < 8 && !pinch.was) {
    if (flow.state === 'build') editor.tap(e.clientX, e.clientY);
    else if (flow.state === 'menu') heroEmote();
    else if (flow.state === 'fly') { if (flow.roul && !flow.roul.landed) flow.roul.t = flow.roul.T; else flow.flyT = 99; }
    else if (flow.state === 'play' && !IS_TOUCH && !drag.p2) ctl.fire = true;
  }
  drag = null;
});
canvas.addEventListener('pointercancel', () => { drag = null; });
// the map editor on a phone: two fingers pinch to zoom (a pinch never places a piece)
const pinch = { pts: new Map(), d0: 0, z0: 0, was: false };
const pinchD = () => { const [a, b] = [...pinch.pts.values()]; return Math.hypot(a.x - b.x, a.y - b.y) || 1; };
canvas.addEventListener('pointerdown', (e) => { if (flow.state !== 'build') return; pinch.pts.set(e.pointerId, { x: e.clientX, y: e.clientY }); if (pinch.pts.size === 2) { pinch.d0 = pinchD(); pinch.z0 = editor.cam.zoom; pinch.was = true; } });
canvas.addEventListener('pointermove', (e) => { const q = pinch.pts.get(e.pointerId); if (!q) return; q.x = e.clientX; q.y = e.clientY; if (pinch.pts.size === 2 && flow.state === 'build') editor.cam.zoom = clamp(pinch.z0 * pinch.d0 / pinchD(), 12, 60); });
for (const ev of ['pointerup', 'pointercancel']) canvas.addEventListener(ev, (e) => { pinch.pts.delete(e.pointerId); if (pinch.pts.size < 2) pinch.d0 = 0; if (!pinch.pts.size) pinch.was = false; });
canvas.addEventListener('wheel', (e) => { if (flow.state === 'build') { editor.cam.zoom = clamp(editor.cam.zoom + e.deltaY * 0.02, 12, 60); e.preventDefault(); } }, { passive: false });
{
  const stick = $('stick'), knob = $('knob'); let sid = null, cx = 0, cy = 0;
  const move = (e) => { if (e.pointerId !== sid) return; let dx = e.clientX - cx, dy = e.clientY - cy; const l = Math.hypot(dx, dy), m = 55; if (l > m) { dx *= m / l; dy *= m / l; } knob.style.transform = `translate(${dx}px,${dy}px)`; ctl.stick.x = dx / m; ctl.stick.y = dy / m; };
  stick.addEventListener('pointerdown', (e) => { sid = e.pointerId; stick.setPointerCapture(sid); const r = stick.getBoundingClientRect(); cx = r.left + r.width / 2; cy = r.top + r.height / 2; move(e); sfx.unlock(); });
  stick.addEventListener('pointermove', move);
  const end = (e) => { if (e.pointerId !== sid) return; sid = null; knob.style.transform = ''; ctl.stick.x = ctl.stick.y = 0; };
  stick.addEventListener('pointerup', end); stick.addEventListener('pointercancel', end);
  for (const [id, k] of [['bJump', 'jump'], ['bDive', 'dive'], ['bFire', 'fire'], ['bPush', 'push'], ['bGrab', 'grab']]) {
    const el = $(id);
    el.addEventListener('pointerdown', (e) => { e.preventDefault(); ctl[k] = true; if (k === 'fire') ctl.held = true; el.classList.add('on'); sfx.unlock(); });
    for (const ev of ['pointerup', 'pointercancel', 'pointerleave']) el.addEventListener(ev, () => { el.classList.remove('on'); if (k === 'fire') ctl.held = false; if (k === 'grab') ctl.grab = false; });
  }
}
$('bStormT1').addEventListener('pointerdown', (e) => { e.preventDefault(); e.stopPropagation(); ctl.storm = true; });
$('bStormT2').addEventListener('pointerdown', (e) => { e.preventDefault(); e.stopPropagation(); ctl2.storm = true; });
// the same touch controls for player 2 (split screen)
{
  const stick = $('stick2'), knob = $('knob2'); let sid = null, cx = 0, cy = 0;
  const move = (e) => { if (e.pointerId !== sid) return; let dx = e.clientX - cx, dy = e.clientY - cy; const l = Math.hypot(dx, dy), m = 55; if (l > m) { dx *= m / l; dy *= m / l; } knob.style.transform = `translate(${dx}px,${dy}px)`; ctl2.stick.x = dx / m; ctl2.stick.y = dy / m; };
  stick.addEventListener('pointerdown', (e) => { sid = e.pointerId; stick.setPointerCapture(sid); const r = stick.getBoundingClientRect(); cx = r.left + r.width / 2; cy = r.top + r.height / 2; move(e); sfx.unlock(); });
  stick.addEventListener('pointermove', move);
  const end = (e) => { if (e.pointerId !== sid) return; sid = null; knob.style.transform = ''; ctl2.stick.x = ctl2.stick.y = 0; };
  stick.addEventListener('pointerup', end); stick.addEventListener('pointercancel', end);
  for (const [id, k] of [['bJump2', 'jump'], ['bDive2', 'dive'], ['bFire2', 'fire'], ['bPush2', 'push'], ['bGrab2', 'grab']]) {
    const el = $(id);
    el.addEventListener('pointerdown', (e) => { e.preventDefault(); ctl2[k] = true; if (k === 'fire') ctl2.held = true; el.classList.add('on'); sfx.unlock(); });
    for (const ev of ['pointerup', 'pointercancel', 'pointerleave']) el.addEventListener(ev, () => { el.classList.remove('on'); if (k === 'fire') ctl2.held = false; if (k === 'grab') ctl2.grab = false; });
  }
}
// touch controls for players 3 and 4: copies of player 2's set
for (const k of [3, 4]) {
  const el = document.createElement('div'); el.className = 'touch'; el.id = 'touch' + k; el.hidden = true;
  el.innerHTML = $('touch2').innerHTML.replace(/id="(\w+?)2"/g, `id="$1${k}"`); $('touch2').after(el);
  const c = CTLS[k - 1], stick = $('stick' + k), knob = $('knob' + k); let sid = null, cx = 0, cy = 0;
  const move = (e) => { if (e.pointerId !== sid) return; let dx = e.clientX - cx, dy = e.clientY - cy; const l = Math.hypot(dx, dy), mx = 55; if (l > mx) { dx *= mx / l; dy *= mx / l; } knob.style.transform = `translate(${dx}px,${dy}px)`; c.stick.x = dx / mx; c.stick.y = dy / mx; };
  stick.addEventListener('pointerdown', (e) => { sid = e.pointerId; stick.setPointerCapture(sid); const r = stick.getBoundingClientRect(); cx = r.left + r.width / 2; cy = r.top + r.height / 2; move(e); sfx.unlock(); });
  stick.addEventListener('pointermove', move);
  const end = (e) => { if (e.pointerId !== sid) return; sid = null; knob.style.transform = ''; c.stick.x = c.stick.y = 0; };
  stick.addEventListener('pointerup', end); stick.addEventListener('pointercancel', end);
  for (const [id, key] of [['bJump', 'jump'], ['bDive', 'dive'], ['bFire', 'fire'], ['bPush', 'push'], ['bGrab', 'grab'], ['bStormT', 'storm']]) {
    const b = $(id + k);
    b.addEventListener('pointerdown', (e) => { e.preventDefault(); e.stopPropagation(); c[key] = true; if (key === 'fire') c.held = true; b.classList.add('on'); sfx.unlock(); });
    for (const ev of ['pointerup', 'pointercancel', 'pointerleave']) b.addEventListener(ev, () => { b.classList.remove('on'); if (key === 'fire') c.held = false; if (key === 'grab') c.grab = false; });
  }
}
function readPlayerInput(r) {
  let fx_ = 0, fz = 0;
  const arrows = !flow.local2;
  if (keys.has('KeyW') || (arrows && keys.has('ArrowUp'))) fz += 1;
  if (keys.has('KeyS') || (arrows && keys.has('ArrowDown'))) fz -= 1;
  if (keys.has('KeyA') || (arrows && keys.has('ArrowLeft'))) fx_ -= 1;
  if (keys.has('KeyD') || (arrows && keys.has('ArrowRight'))) fx_ += 1;
  fx_ += ctl.stick.x; fz -= ctl.stick.y;
  const s = Math.sin(ctl.yaw), c = Math.cos(ctl.yaw);
  r.input.x = -s * fz + c * fx_; r.input.z = -c * fz - s * fx_;
  if (ctl.jump) { r.input.jump = true; ctl.jump = false; }
  if (ctl.dive) { r.input.dive = true; ctl.dive = false; }
  if (ctl.push) { r.input.push = true; ctl.push = false; }
  if (ctl.ab) { r.input.ab = true; ctl.ab = false; }
  if (ctl.ult) { r.input.ult = true; ctl.ult = false; }
  if (ctl.storm) { r.input.storm = true; ctl.storm = false; }
  r.input.grab = !!ctl.grab; r.input.grabL = !!ctl.grabL; r.input.grabR = !!ctl.grabR;
  if (G.modeObj?.bats || G.modeObj?.charge) batCharge(r);
  else if (ctl.fire) { r.input.fire = true; ctl.fire = false; }
}
function readLocalInput(r) {
  const k = r.localIdx || 1, ctl2 = CTLS[k], km = KMAP[k];
  let fx_ = 0, fz = 0;
  if (keys.has(km[0])) fz += 1; if (keys.has(km[1])) fz -= 1; if (keys.has(km[2])) fx_ -= 1; if (keys.has(km[3])) fx_ += 1;
  fx_ += ctl2.stick.x; fz -= ctl2.stick.y;
  // each extra player can have a game controller of their own (the first connected one is player 2's)
  const pad = [...(navigator.getGamepads?.() || [])].filter(Boolean)[k - 1];
  if (pad) {
    const dz = (v) => (Math.abs(v) > 0.25 ? v : 0), b = (i) => !!pad.buttons[i]?.pressed, edge = (k, i) => { const on = b(i), was = ctl2.pad[k]; ctl2.pad[k] = on; return on && !was; };
    fx_ += dz(pad.axes[0] || 0); fz -= dz(pad.axes[1] || 0);
    if (edge('j', 0)) ctl2.jump = true; if (edge('d', 1)) ctl2.dive = true; if (edge('f', 2)) ctl2.fire = true; if (edge('p', 3)) ctl2.push = true; if (edge('s', 4)) ctl2.storm = true;
    if (edge('a', 6)) ctl2.ab = true; if (edge('u', 8)) ctl2.ult = true;
    r.input.grab = keys.has(km[8]) || b(5) || b(7) || !!ctl2.grab;
  } else r.input.grab = keys.has(km[8]) || !!ctl2.grab;
  const s = Math.sin(ctl2.yaw), c = Math.cos(ctl2.yaw);
  r.input.x = -s * fz + c * fx_; r.input.z = -c * fz - s * fx_;
  if (ctl2.jump) { r.input.jump = true; ctl2.jump = false; }
  if (ctl2.dive) { r.input.dive = true; ctl2.dive = false; }
  if (ctl2.push) { r.input.push = true; ctl2.push = false; }
  if (ctl2.storm) { r.input.storm = true; ctl2.storm = false; }
  if (ctl2.ab) { r.input.ab = true; ctl2.ab = false; }
  if (ctl2.ult) { r.input.ult = true; ctl2.ult = false; }
  if (ctl2.fire) { r.input.fire = true; ctl2.fire = false; }
}
// a chase camera for player 2: it swings round behind them as they run
function localCam(k, dt) {
  const narrow = innerWidth < innerHeight, ctl2 = CTLS[k], C = CAMS[k], camPos2 = C.pos, camLook2 = C.look, camera2 = C.cam;
  let tgt = G.locals[k]; if (!tgt || tgt.out) tgt = G.runners.find((r) => !r.out) || tgt; if (!tgt) return;
  const p = tgt.pos, dist = G.modeObj?.camDist ? G.modeObj.camDist * (narrow ? 1.15 : 1) : narrow ? 4.6 : 3.9, v = tgt.body.velocity;
  if ((Math.hypot(v.x, v.z) > 1.5 || tgt !== G.locals[k]) && performance.now() - ctl2.dragT > 1400) { let dy = tgt.facing + PI - ctl2.yaw; dy = Math.atan2(Math.sin(dy), Math.cos(dy)); ctl2.yaw += dy * Math.min(1, dt * 2.4); }
  const py = Math.max(p.y, (G.level?.killY ?? -20) + 4), h = Math.sin(ctl2.pitch) * dist + 1.15, flat = Math.cos(ctl2.pitch) * dist;
  const look = V(p.x, py + 1.2, p.z); let want = V(p.x + Math.sin(ctl2.yaw) * flat, py + h, p.z + Math.cos(ctl2.yaw) * flat);
  camRay.reset();
  // maps with low walls everywhere (the maze): a camera up above the walls doesn't get pulled in by them
  if (!(G.modeObj?.camOver && want.y > G.modeObj.camOver)) world.raycastClosest(new CANNON.Vec3(look.x, look.y, look.z), new CANNON.Vec3(want.x, want.y, want.z), { collisionFilterMask: 1 | 4, skipBackfaces: true }, camRay);
  if (camRay.hasHit) { const hp = camRay.hitPointWorld, d = V(hp.x, hp.y, hp.z).sub(look); const l = Math.max(0.6, d.length() - 0.35); want = look.clone().add(d.normalize().multiplyScalar(l)); }
  camPos2.lerp(want, 1 - Math.exp(-12 * dt)); camLook2.lerp(look, 1 - Math.exp(-16 * dt));
  camera2.position.copy(camPos2); camera2.lookAt(camLook2);
}
// bat swings: hold to charge a power bar, let go to hit. The middle of the bar is the perfect hit; a quick tap is a normal hit.
const PERFECT = [0.44, 0.6];
function batCharge(r) {
  ctl.fire = false;
  const now = performance.now() / 1000;
  if (ctl.held && !ctl.charge) ctl.charge = { t0: now, v: 0 };
  if (!ctl.charge) return;
  const t = now - ctl.charge.t0, v = 0.5 - 0.5 * Math.cos(t * PI * 1.25);
  ctl.charge.v = v;
  if (t > 0.16) { show('pwr', true); $('pwrFill').style.width = (v * 100) + '%'; $('pwr').classList.toggle('hot', v >= PERFECT[0] && v <= PERFECT[1]); }
  if (!ctl.held) {
    const tap = t <= 0.16, perfect = !tap && v >= PERFECT[0] && v <= PERFECT[1];
    r.batPower = tap ? 0.85 : perfect ? 1.4 : 0.45 + v * 0.75; r.batPerfect = perfect;
    r.input.fire = true; ctl.charge = null; show('pwr', false);
  }
}
G.onFire = (r) => {
  if (G.modeObj?.onFire) return G.modeObj.onFire(r);
  if (!r.weapon) return;
  if (r.isPlayer) fire(r, (G.aimPoint || V(r.pos.x + Math.sin(r.facing) * 10, r.pos.y + 1, r.pos.z + Math.cos(r.facing) * 10)).clone().sub(V(r.pos.x, r.pos.y + 1.1, r.pos.z)), G.lock);
  else fire(r, V(Math.sin(r.facing), 0, Math.cos(r.facing)));
};
G.botFire = (r) => botFire(r);

// ---------------------------------------------------------------- lobby: your character dances; now and then someone runs in and knocks it over
const lobby = { root: new THREE.Group(), hero: null, mixer: null, acts: {}, floaters: [], view: 'play', t: 0, state: 'dance', st: 0, move: 'groove', moveT: 0, nextHit: 7, vel: V(), hx: 0, hz: 0 };
function rig(model, clips = M.Character.animations) {
  const mixer = new THREE.AnimationMixer(model), acts = {};
  for (const n of ['Idle', 'Wave', 'Yes', 'No', 'Punch', 'Jump', 'Jump_Idle', 'Jump_Land', 'Run', 'Walk', 'HitReact', 'Duck', 'Spin', 'Taunt', 'Cheer', 'Kick', 'Throw', 'Transform', 'Smash', 'PushUps', 'Sit', 'Dodge']) {
    const c = clips.find((a) => a.name.endsWith('|' + n)); if (!c) continue; acts[n] = mixer.clipAction(c);
    if (!['Idle', 'Run', 'Walk', 'Jump_Idle', 'PushUps', 'Sit'].includes(n)) { acts[n].setLoop(THREE.LoopOnce, 1); acts[n].clampWhenFinished = true; }
  }
  return { mixer, acts, cur: null };
}
function playOn(r, n, fade = 0.2, speed = 1) { const a = r.acts[n]; if (!a) return; a.timeScale = speed; if (r.cur === a && a.isRunning()) return; a.reset().fadeIn(fade).play(); if (r.cur && r.cur !== a) r.cur.fadeOut(fade); r.cur = a; }
function buildLobby() {
  const g = lobby.root; g.position.set(0, 0, 200); scene.add(g);
  const cols = [0xff7ab8, 0xffd23f, 0x5fe0b0, 0x7fb8ff], cells = [];
  const sx = 2.42, sz = 2.095, R = 5;
  for (let q = -R; q <= R; q++) for (let r = Math.max(-R, -q - R); r <= Math.min(R, -q + R); r++) cells.push({ x: sx * (q + r / 2), z: sz * r, ring: Math.max(Math.abs(q), Math.abs(r), Math.abs(q + r)) });
  const { meshes } = instanced('k/block-snow-low-hexagon', cells.map((c) => ({ x: c.x, y: -1.1 + (c.ring === 0 ? 0.5 : 0), z: c.z, s: 2.2 })), g);
  meshes.forEach((m) => { cells.forEach((c, i) => m.setColorAt(i, new THREE.Color(cols[c.ring % 4]))); m.instanceColor.needsUpdate = true; });
  lobby.floor = { meshes, cells, cols };
  // everything stands on the floor (y = 0), nothing sinks into it
  for (const [x, z, n, ry] of [[-10, -7, 'k/bannerTowerRed', 0.3], [10, -7, 'k/bannerTowerGreen', -0.3], [-13, 1, 'k/bannerTowerGreen', 0.6], [13, 1, 'k/bannerTowerRed', -0.6]]) place(n, x, 0, z, 4.2, ry, g);
  for (const [x, z, n] of [[-6, -10, 'k/banner-red'], [6, -10, 'k/banner-green'], [0, -11, 'k/banner']]) place(n, x, 0, z, n === 'k/banner' ? 5 : 6, 0, g);
  for (const [x, z, n, s] of [[-8.5, 3.5, 'acc/present-a-cube', 2.6], [8.8, 3, 'k/present-b-round', 3], [-7.4, 5.6, 'k/present-b-round', 2.2], [7.2, 5.8, 'acc/present-a-cube', 2]]) place(n, x, 0, z, s, rand(0, 6), g);
  for (const [x, z, n] of [[-5.4, 7.4, 'k/candy-cane-red'], [5.6, 7.2, 'k/candy-cane-green'], [-11.5, -2.5, 'k/candy-cane-green'], [11.5, -2.5, 'k/candy-cane-red']]) place(n, x, 0, z, 5, rand(0, 6), g);
  for (const [x, z] of [[-3, -9], [3, -9]]) place('k/flagCheckers', x, 0, z, 3, 0, g);
  for (const [x, z] of [[-6.5, -3], [6.5, -3]]) place('z/Launchpad', x, 0, z, 1.4, rand(0, 6), g);
  makeHero(save.equip);
  // the troublemaker who runs in now and then
  lobby.bully = SkeletonUtils.clone(M.Character.scene); lobby.bully.scale.setScalar(0.7); lobby.bully.visible = false; g.add(lobby.bully);
  lobby.bully.traverse((o) => { if (o.isMesh) o.castShadow = true; });
  lobby.brig = rig(lobby.bully);
  for (let k = 0; k < 14; k++) {
    const name = ['Cube_Question', 'Coin', 'Star', 'k/crate-item', 'z/Balloon', 'z/Torus', 'z/Ring_Hoop'][k % 7];
    const a = (k / 14) * PI * 2, rr = rand(7, 13);
    const s = { 'k/crate-item': 1.6, Cube_Question: 0.5, 'z/Balloon': rand(1.6, 2.4), 'z/Torus': 1.6, 'z/Ring_Hoop': 1.6 }[name] ?? 0.55;
    const o = place(name, Math.cos(a) * rr, rand(2.5, 8), -Math.abs(Math.sin(a)) * rr - 3, s, rand(0, 6), g);
    lobby.floaters.push({ obj: o, base: o.position.y, ph: rand(0, 6), spin: rand(0.6, 1.6) * (k % 2 ? 1 : -1) });
  }
  heroDress();
}
// the character in the menu (Bolt or the one you picked), 0.75/0.42 times its size in the game
function makeHero(e) {
  const old = lobby.hero, b = makeBody(e); lobby.hero = b.model; lobby.heroChar = b.kk ? b.kk.id : null; lobby.hero.scale.multiplyScalar(0.75 / 0.42);
  if (old) { lobby.hero.position.copy(old.position); lobby.hero.rotation.copy(old.rotation); old.removeFromParent(); freeModel(old); } else lobby.hero.position.set(0, 1.4, 0);
  lobby.root.add(lobby.hero); lobby.rig = rig(lobby.hero, b.clips); playOn(lobby.rig, 'Idle', 0);
  lobby.rig.mixer.addEventListener('finished', () => { if (lobby.state === 'dance') playOn(lobby.rig, 'Idle'); });
}
function heroDress(extra) {
  const e = { ...save.equip, ...(extra || {}) };
  // a little pop and sparkle when the clothes change, so the change is smooth and easy to see
  { const key = JSON.stringify(e); if (lobby.hero && lobby.dressKey && lobby.dressKey !== key) { const g = lobby.hero.getWorldPosition(V()); fx.burst(V(g.x, g.y + 1.2, g.z), 0xffffff, 14, 4); } lobby.dressKey = key; }
  if ((charsReady() && e.char && CHAR[e.char] ? e.char : null) !== lobby.heroChar) makeHero(e);
  dress(lobby.hero, e, { bat: true }); setPaintV(lobby.hero, save.paintOff ? null : save.paintV);
  // the pet stands next to your character in the menu
  if (lobby.petId !== e.pet) { lobby.pet?.o.removeFromParent(); lobby.pet = e.pet ? makePet(e.pet) : null; lobby.petId = e.pet; if (lobby.pet) { lobby.pet.o.scale.multiplyScalar(1.3); lobby.root.add(lobby.pet.o); } }
}
function fadeTo(n) { if (lobby.state !== 'dance') return; if (n === 'dance') { lobby.move = 'spin'; lobby.moveT = 0; return; } lobby.move = 'emote'; lobby.moveT = 0; playOn(lobby.rig, n); if (n === 'Jump') sfx.jump(); else sfx.click(); }
function heroEmote() { fadeTo(pick(['Wave', 'Yes', 'No', 'Punch', 'dance'])); }
const floorY = (x, z) => (Math.hypot(x, z) < 1.3 ? 0.5 : 0);
// in the menu your character floats in the air, cape flowing, so you always see all of it
const lobbyFloat = () => 1.5 + Math.sin(lobby.t * 1.7) * 0.18;
function updateLobby(dt) {
  lobby.t += dt; lobby.st += dt; lobby.moveT += dt;
  const h = lobby.hero, R = lobby.rig, t = lobby.t;
  if (lobby.pet) lobby.pet.update(dt, h.position.x, 0, h.position.z, h.rotation.y + PI * 0.75, false);
  R.mixer.update(dt); lobby.brig.mixer.update(dt);
  skinFx(h, dt, V(h.position.x + lobby.root.position.x, h.position.y, h.position.z + lobby.root.position.z), { moving: lobby.state === 'walk', puffs, scene });
  if (lobby.state === 'dance') {
    // a little routine: groove, spin, hop, then an emote
    if (lobby.move === 'groove' || lobby.move === 'hop') {
      playOn(R, 'Idle', 0.3, 1.4);
      const beat = Math.abs(Math.sin(t * PI * 2.1));
      h.position.y = lobbyFloat() + beat * (lobby.move === 'hop' ? 0.45 : 0.16);
      h.rotation.y = Math.sin(t * PI * 1.05) * 0.45; h.rotation.z = Math.sin(t * PI * 2.1) * 0.08;
    } else if (lobby.move === 'spin') {
      if (lobby.moveT < 0.05) playOn(R, 'Jump', 0.1);
      h.rotation.y = (lobby.moveT / 0.9) * PI * 2; h.position.y = lobbyFloat() + Math.sin(Math.min(1, lobby.moveT / 0.9) * PI) * 0.7; h.rotation.z = 0;
    } else { h.position.y = damp(h.position.y, lobbyFloat(), 10, dt); h.rotation.y = damp(h.rotation.y, 0, 6, dt); h.rotation.z = 0; }
    const len = { groove: 3.2, hop: 1.6, spin: 0.9, emote: 1.4 }[lobby.move];
    if (lobby.moveT > len) { lobby.move = pick(['groove', 'groove', 'hop', 'spin', 'emote']); lobby.moveT = 0; if (lobby.move === 'emote') playOn(R, pick(['Wave', 'Yes', 'Punch', 'No'])); }
    lobby.nextHit -= dt;
    if (lobby.nextHit <= 0 && flow.state === 'menu') startBully();
  } else if (lobby.state === 'fly') {
    lobby.vel.y -= 22 * dt; h.position.addScaledVector(lobby.vel, dt); h.rotation.x += dt * 9; h.rotation.y += dt * 3;
    const fy = floorY(h.position.x, h.position.z);
    if (h.position.y <= fy && lobby.vel.y < 0) { h.position.y = fy; h.rotation.x = 0; lobby.state = 'down'; lobby.st = 0; fx.dust(h.getWorldPosition(V()), 10, 0xffffff, 3); sfx.land(); }
  } else if (lobby.state === 'down') {
    h.rotation.x = damp(h.rotation.x, -1.3, 10, dt);
    if (Math.random() < dt * 10) puffs.emit({ pos: h.getWorldPosition(V()).add(V(rand(-0.4, 0.4), 1.6, rand(-0.4, 0.4))), vel: V(0, 0.3, 0), life: 0.5, size: 0.12, color: 0xffd23f });
    if (lobby.st > 1.1) { lobby.state = 'getup'; lobby.st = 0; playOn(R, 'Jump_Land', 0.1); }
  } else if (lobby.state === 'getup') {
    h.rotation.x = damp(h.rotation.x, 0, 12, dt);
    if (lobby.st > 0.5) { lobby.state = 'walk'; lobby.st = 0; playOn(R, 'Walk', 0.2, 1.2); }
  } else if (lobby.state === 'walk') {
    const dx = -h.position.x, dz = -h.position.z, d = Math.hypot(dx, dz);
    h.rotation.y = Math.atan2(dx, dz); h.rotation.x = 0;
    if (d > 0.08) { const sp = Math.min(d, 2.2 * dt); h.position.x += dx / d * sp; h.position.z += dz / d * sp; h.position.y = damp(h.position.y, floorY(h.position.x, h.position.z), 12, dt); }
    else { h.position.set(0, h.position.y, 0); lobby.state = 'dance'; lobby.move = 'emote'; lobby.moveT = 0; playOn(R, 'No'); lobby.nextHit = rand(10, 16); }
  }
  // mirror: drag on your character to turn it around and look at your outfit from every side
  if (lobby.spinT > 0 || lobby.view === 'locker') {
    lobby.spinT = Math.max(0, (lobby.spinT || 0) - dt);
    if (lobby.state === 'dance') { h.rotation.y = lobby.spin || 0; h.rotation.z = 0; }
  } else if (lobby.spin) lobby.spin = 0;
  if (lobby.view !== 'locker') updateBully(dt); else lobby.nextHit = Math.max(lobby.nextHit, 6);
  for (const fl of lobby.floaters) { fl.obj.rotation.y += fl.spin * dt; fl.obj.position.y = fl.base + Math.sin(lobby.t * 1.3 + fl.ph) * 0.3; }
  const { meshes, cells, cols } = lobby.floor, c = new THREE.Color();
  if (Math.floor(lobby.t * 4) !== lobby.step) {
    lobby.step = Math.floor(lobby.t * 4);
    cells.forEach((cl, i) => { c.set(cols[(cl.ring + lobby.step) % 4]); meshes.forEach((m) => m.setColorAt(i, c)); });
    meshes.forEach((m) => { m.instanceColor.needsUpdate = true; });
  }
  if (Math.random() < dt * 16) {
    const g = lobby.root.position, cl = [0xff4f9a, 0xffd23f, 0x36e0a8, 0x5fcfff, 0xa070ff];
    confetti.emit({ pos: V(g.x + rand(-10, 10), g.y + 10, g.z + rand(-9, 3)), vel: V(rand(-0.5, 0.5), -rand(0.5, 1.5), 0), life: 7, size: 1, g: 0.4, drag: 0.2, spin: rand(2, 5), color: cl[Math.floor(rand(0, 5))], shrink: false });
  }
  lobby.popT = (lobby.popT ?? 4) - dt;
  if (lobby.popT <= 0) { lobby.popT = rand(4, 7); const g = lobby.root.position; for (const sd of [-1, 1]) fx.confetti(V(g.x + sd * 9, g.y + 1, g.z - 4), 60); sfx.boing(); }
}
function startBully() {
  const b = lobby.bully, side = Math.random() < 0.5 ? -1 : 1;
  dress(b, { ...randomEquip(false), back: pick(['c-hero', 'c-knight', 'c-wizard', 'c-rogue']) });
  b.visible = true; b.position.set(side * 13, 3, rand(-1, 2)); lobby.bstate = 'in'; lobby.bst = 0; lobby.bside = side;
  playOn(lobby.brig, 'Run', 0.1, 1.3);
}
function updateBully(dt) {
  const b = lobby.bully; if (!b.visible) return;
  lobby.bst += dt; const h = lobby.hero;
  if (lobby.bstate === 'in') {
    const dx = h.position.x - b.position.x, dz = h.position.z - b.position.z, d = Math.hypot(dx, dz);
    b.rotation.y = Math.atan2(dx, dz); b.position.y = damp(b.position.y, h.position.y + Math.sin(lobby.bst * 6) * 0.1, 4, dt);
    if (d > 1.1) { const sp = Math.min(d - 1.0, 8 * dt); b.position.x += dx / d * sp; b.position.z += dz / d * sp; }
    else if (lobby.state === 'dance') { lobby.bstate = 'punch'; lobby.bst = 0; playOn(lobby.brig, 'Punch', 0.05, 1.4); }
  } else if (lobby.bstate === 'punch' && lobby.bst > 0.25 && lobby.state === 'dance') {
    // knocked over
    const dir = V(h.position.x - b.position.x, 0, h.position.z - b.position.z).normalize();
    lobby.state = 'fly'; lobby.st = 0; lobby.vel.set(dir.x * 4.5, 7, dir.z * 4.5); playOn(lobby.rig, 'HitReact', 0.05);
    fx.burst(h.getWorldPosition(V()).add(V(0, 1, 0)), 0xffd23f, 14, 6); sfx.hit();
    lobby.bstate = 'taunt'; lobby.bst = 0; playOn(lobby.brig, 'Yes', 0.1);
  } else if (lobby.bstate === 'taunt' && lobby.bst > 0.9) {
    lobby.bstate = 'out'; playOn(lobby.brig, 'Run', 0.1, 1.4);
  } else if (lobby.bstate === 'out') {
    const tx = lobby.bside * 15; b.rotation.y = Math.atan2(tx - b.position.x, 2 - b.position.z);
    b.position.x += Math.sign(tx - b.position.x) * 8 * dt; b.position.y += dt * 2.5;
    if (Math.abs(b.position.x) > 14) b.visible = false;
  }
}
function lobbyCam(dt) {
  const g = lobby.root.position, narrow = innerWidth < innerHeight, sway = Math.sin(lobby.t * 0.25) * 0.4;
  let pos, look;
  if (lobby.view === 'locker') { pos = narrow ? V(g.x + sway * 0.3, g.y + 4.1, g.z + 9.4) : V(g.x + 1.4 + sway * 0.3, g.y + 2.5, g.z + 5.4); look = narrow ? V(g.x, g.y + 2.6, g.z) : V(g.x + 1.4, g.y + 1.75, g.z); }
  else { pos = narrow ? V(g.x + sway, g.y + 3.4, g.z + 8.6) : V(g.x + sway, g.y + 3.0, g.z + 7.6); look = narrow ? V(g.x, g.y + 1.55, g.z) : V(g.x, g.y + 2.1, g.z); }
  camPos.lerp(pos, 1 - Math.exp(-4 * dt)); camLook.lerp(look, 1 - Math.exp(-4 * dt));
  camera.position.copy(camPos); camera.lookAt(camLook);
  // wardrobe / shop: the panel covers part of the screen, so slide the picture (and Bolt) into the free part, only while it is open
  const panel = lobby.view === 'locker' ? document.querySelector('.locker')?.getBoundingClientRect() : null;
  const barBottom = document.querySelector('.tabs')?.getBoundingClientRect().bottom ?? 0;
  // phones: put Bolt in the free band between the top bar and the panel
  const gx = panel && !narrow ? -(panel.width / 2 + 6) : 0, gy = panel && narrow ? Math.max(0, innerHeight / 2 - (barBottom + panel.top) / 2) : 0, k = 1 - Math.exp(-7 * dt);
  lobbyOff.x += (gx - lobbyOff.x) * k; lobbyOff.y += (gy - lobbyOff.y) * k;
  if (Math.abs(lobbyOff.x) > 0.5 || Math.abs(lobbyOff.y) > 0.5) camera.setViewOffset(innerWidth, innerHeight, lobbyOff.x, lobbyOff.y, innerWidth, innerHeight); else if (camera.view?.enabled) camera.clearViewOffset();
  sun.position.set(g.x + 8, g.y + 18, g.z + 10); sun.target.position.copy(g);
}
const lobbyOff = { x: 0, y: 0 };

// ---------------------------------------------------------------- skydive while looking for players
const dive = { root: new THREE.Group(), hero: null, rig: null, clouds: [], chute: null, t: 0 };
function buildDive() {
  const g = dive.root; g.position.set(0, 400, -600); g.visible = false; scene.add(g);
  dive.hero = SkeletonUtils.clone(M.Character.scene); dive.hero.scale.setScalar(0.55); g.add(dive.hero);
  dive.rig = rig(dive.hero);
  dive.chute = place('k/detail-parasol-a', 0, 1.0, 0, 6.5, 0, dive.hero.parent); dive.chute.visible = false;
  const cl = ['Cloud_1', 'Cloud_2', 'Cloud_3'];
  for (let i = 0; i < 30; i++) { const a = rand(0, PI * 2), r = rand(12, 45); const o = place(cl[i % 3], Math.cos(a) * r, rand(-70, 40), Math.sin(a) * r, rand(2, 4.5), rand(0, 6), g); o.traverse((m) => { if (m.isMesh) { m.material = m.material.clone(); m.material.color.set(0xffffff); m.material.emissive = new THREE.Color(0xffeefa); m.material.emissiveIntensity = 0.45; m.castShadow = false; } }); dive.clouds.push(o); }
}
function startDive() {
  dive.root.visible = true; lobby.root.visible = false; dive.t = 0; dive.open = false;
  dress(dive.hero, { ...save.equip }); dive.chute.visible = false; dive.chute.scale.setScalar(0.01);
  playOn(dive.rig, 'Jump_Idle', 0);
}
function updateDive(dt) {
  dive.t += dt; const h = dive.hero, t = dive.t;
  dive.rig.mixer.update(dt);
  if (!dive.open && t > 3.2) { dive.open = true; dive.chute.visible = true; sfx.boing(); fx.confetti(dive.root.position.clone().add(V(0, 3, 0)), 50); playOn(dive.rig, 'Idle', 0.3); }
  const speed = dive.open ? 7 : 34;
  if (dive.open) { const k = Math.min(1, (t - 3.2) / 0.35); dive.chute.scale.setScalar(6.5 * (k < 1 ? 1.2 * k : 1)); h.rotation.x = damp(h.rotation.x, 0, 4, dt); h.rotation.z = Math.sin(t * 1.6) * 0.18; dive.chute.rotation.z = h.rotation.z; dive.chute.position.y = 1.0 + Math.sin(t * 3.2) * 0.04; }
  else { h.rotation.x = 1.0 + Math.sin(t * 2) * 0.08; h.rotation.y = Math.sin(t * 0.7) * 0.4; h.rotation.z = Math.sin(t * 1.3) * 0.15; }
  for (const c of dive.clouds) { c.position.y += speed * dt; if (c.position.y > 45) { c.position.y -= 115; const a = rand(0, PI * 2), r = rand(12, 45); c.position.x = Math.cos(a) * r; c.position.z = Math.sin(a) * r; } }
  if (!dive.open && Math.random() < dt * 30) puffs.emit({ pos: dive.root.position.clone().add(V(rand(-2, 2), rand(-4, -1), rand(-2, 2))), vel: V(0, 30, 0), life: 0.4, size: 0.08, color: 0xffffff });
  const g = dive.root.position, a = t * 0.25, dist = innerWidth < innerHeight ? 7.5 : 6;
  camera.position.set(g.x + Math.sin(a) * dist, g.y + (dive.open ? -0.5 : 2.5), g.z + Math.cos(a) * dist);
  camera.lookAt(g.x, g.y + (dive.open ? 1.6 : 0.6), g.z);
  sun.position.set(g.x + 8, g.y + 20, g.z + 10); sun.target.position.copy(g);
}

// ---------------------------------------------------------------- menu UI
const MODE_CHOICES = [
  { id: 'show', name: t('The Show'), sub: t('7 rounds in a row. Win the last one to take the crown'), thumb: 'fall' },
  { id: 'board', name: t('Dice Island'), sub: t('A board game with dice, coins and crowns. A mini game after every turn'), thumb: 'board' },
  ...MODE_LIST.map((m) => ({ id: m.id, name: m.name, sub: m.team ? t('Teams') + ' · ' + m.weapons : m.weapons, thumb: m.id, special: m.special })),
];
const choices = () => [...MODE_CHOICES, ...featuredMaps().map((m) => ({ id: 'cm:' + m.key, name: m.name, sub: t('Featured player map') + ' · ' + m.author, thumb: 'race' }))];
const selectedMode = () => choices().find((m) => m.id === flow.choice) || MODE_CHOICES[0];
const chalTab = { cur: 'd' };
function chalHtml(kind) {
  if (kind === 'a') return ACH.map((a, i) => { const done = save.achDone.includes(i), p = Math.min(a.goal, save.ach[a.k] || 0); return `<div><span>${t(a.text)}</span>${done ? `<span class="rew done">${t('Done')}</span>` : `<span class="rew">+${a.rew} ${icon('coin')}</span>`}<div class="bar"><i style="width:${p / a.goal * 100}%"></i></div></div>`; }).join('');
  const list = kind === 'w' ? save.weekly.list : save.daily.list;
  return list.map((c) => `<div><span>${t(c.text)}</span>${c.prog >= c.goal ? `<span class="rew done">${t('Done')}</span>` : `<span class="rew">+${c.rew} ${icon('coin')}</span>`}<div class="bar"><i style="width:${c.prog / c.goal * 100}%"></i></div></div>`).join('');
}
function seasonHtml() {
  const L = levelOf(save.xp), next = SEASON.filter((r) => !save.season.includes(r.lvl)).slice(0, 4);
  return `<h3>${t('Season 1')} <small>${t('Level {n}', { n: L.lvl })}</small></h3><div class="seasonbar"><i style="width:${L.cur / L.need * 100}%"></i></div>
    <div class="rews">${next.map((r) => `<div>${r.coins ? `<b>${r.coins}</b>${t('coins')}` : `<img alt="" src="${THUMB[r.item] || ''}">`}<span>${t('Level {n}', { n: r.lvl })}</span></div>`).join('') || `<div class="got">${t('Season complete!')}</div>`}</div>`;
}
function dailyHtml() {
  const s = dailyState();
  return `<h3>${t('Daily reward')} <small>${s.can ? t('Ready') : t('Tomorrow')}</small></h3><div class="dots">${DAILY.map((n, i) => `<i class="${i < s.idx || (!s.can && i === s.idx) ? 'done' : i === s.idx && s.can ? 'now' : ''}">${n}</i>`).join('')}</div>
    <button class="btn" data-claim="daily" ${s.can ? '' : 'disabled'}>${s.can ? t('Claim {n}', { n: DAILY[s.idx] }) : t('Claimed today')}</button>`;
}
function refreshMenu() {
  claimSeason();
  $('mCoins').textContent = save.coins.toLocaleString('en'); $('mWins').textContent = save.wins;
  const L = levelOf(save.xp);
  $('pLvl').textContent = L.lvl; $('pXp').style.width = (L.cur / L.need * 100) + '%'; $('pXpTxt').textContent = `${L.cur} / ${L.need}`; $('meName').textContent = save.name; $('meRank').innerHTML = rankBadge(save.rp || 0);
  if (THUMB.portrait) $('pAvatar').src = THUMB.portrait({ ...save.equip, bat: undefined });
  $('seasonCard').innerHTML = seasonHtml(); $('dailyCard').innerHTML = dailyHtml();
  $('chal').innerHTML = chalHtml(chalTab.cur);
  document.querySelectorAll('[data-ct]').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.ct === chalTab.cur)));
  const ev = MODES[eventMode()];
  { const tw = twistOfWeek(); $('eventCard').innerHTML = `<span class="x2">×2</span><div><b>${t('Event of the week')}: ${ev.name}</b>${t('Double coins all week')} · ${tw.icon} ${tw.name()}</div>`; }
  const deal = dealsToday().slice(0, 2);
  $('peek').innerHTML = deal.map((d) => `<img alt="" src="${THUMB[d.id] || ''}">`).join('') + `<span>${t("Today's shop deals")}<br><em>${deal.map((d) => d.name).join(' · ') || t('You own everything')}</em></span>`;
  const sel = selectedMode();
  $('modeName').textContent = sel.name; $('modeSub').textContent = sel.sub;
  // the Show can be played solo, as a duo or a squad of 4 (with bots, or player 2 on this device)
  $('ruBtn').hidden = flow.choice !== 'brawl';
  $('sqBtn').hidden = flow.choice !== 'show' || !!flow.local2; $('sqTxt').textContent = SQ_NAME()[save.squad] || SQ_NAME()[1];
  const im = THUMB['mode:' + sel.thumb]; $('modeImg').hidden = !im; if (im) $('modeImg').src = im;
  $('wheelBadge').hidden = save.wheelDay === today(); $('dailyBadge').hidden = !dailyState().can;
}
document.querySelectorAll('[data-ct]').forEach((b) => b.addEventListener('click', () => { chalTab.cur = b.dataset.ct; sfx.click(); refreshMenu(); }));
document.addEventListener('click', (e) => {
  const c = e.target.closest('[data-claim="daily"]'); if (c) { claimDaily(); refreshMenu(); if (!$('ov').hidden) openOv('daily'); }
});
$('emotes').addEventListener('click', (e) => { const b = e.target.closest('[data-em]'); if (b) fadeTo(b.dataset.em); });
$('peek').addEventListener('click', () => { sfx.click(); setTab('shop'); });
$('modeBtn').addEventListener('click', () => { sfx.click(); openOv('picker'); });
$('mWheel').addEventListener('click', () => { sfx.click(); openOv('wheel'); });
$('mCode').addEventListener('click', () => { sfx.click(); openOv('code'); });
$('mSet').addEventListener('click', () => { sfx.click(); openOv('settings'); });
$('meCard').addEventListener('click', () => { sfx.click(); openOv('profile'); });
document.querySelectorAll('[data-open]').forEach((b) => b.addEventListener('click', () => { sfx.click(); openOv(b.dataset.open); }));
$('ovClose').addEventListener('click', () => { sfx.click(); closeOv(); });
function closeOv() { show('ov', false); wheel.spinning = false; flow.pickFor = null; refreshMenu(); }

// one sheet, many contents
async function openOv(kind) {
  const T = $('ovTitle'), B = $('ovBody'); show('ov', true);
  if (kind === 'season') { T.textContent = t('Season 1'); B.innerHTML = `<div class="mcard season">${seasonHtml()}</div><div class="rows">${SEASON.map((r) => `<div class="rowx ${save.season.includes(r.lvl) ? 'done' : ''}"><span>${t('Level {n}', { n: r.lvl })}</span><span>${r.coins ? r.coins + ' ' + t('coins') : ITEM[r.item].name}</span></div>`).join('')}</div>`; }
  else if (kind === 'daily') { T.textContent = t('Daily reward'); B.innerHTML = `<div class="mcard daily">${dailyHtml()}</div><p style="margin:0;font-weight:700;color:var(--ink-2)">${t('Come back every day: the reward grows to 500 on day 7.')}</p>`; }
  else if (kind === 'chal') { T.textContent = t('Challenges'); B.innerHTML = ['d', 'w', 'a'].map((k) => `<h3 style="margin:0;font-family:var(--display);font-weight:400">${{ d: t('Today'), w: t('This week'), a: t('Achievements') }[k]}</h3><div class="chal">${chalHtml(k)}</div>`).join(''); }
  else if (kind === 'picker') {
    const forNet = flow.pickFor === 'homeNet', forHome = flow.pickFor === 'home' || forNet; T.textContent = forHome ? t('What do we play?') : t('Choose a mode');
    const ev = eventMode();
    // the modes in groups: the show, classic races, the bright fantasy maps, party games, team games, sports, player maps
    const SPORT = new Set(['golf', 'volley', 'football', 'puck', 'ballClassic']), grp = (m) => (m.id.startsWith('my:') ? 'mine' : m.id === 'show' || m.id === 'board' ? 'show' : MODES[m.id]?.coop ? 'coop' : m.id.startsWith('cm:') ? 'maps' : MODES[m.id]?.fantasy ? 'fantasy' : SPORT.has(m.id) ? 'sports' : MODES[m.id]?.team ? 'team' : MODES[m.id]?.kind === 'race' ? 'race' : 'party');
    const GROUPS = [...(forHome ? [['mine', t('My maps')]] : []), ['show', t('The Show')], ['coop', t('Co-op: all together')], ['fantasy', t('Fantasy maps')], ['race', t('Classic races')], ['party', t('Party games')], ['team', t('Team games')], ['sports', t('Sports')], ['maps', t('Player maps')]];
    const card = (m) => `<button class="pick" data-mode="${m.id}" aria-pressed="${m.id === flow.choice}">${m.id === ev ? '<span class="tagx">×2</span>' : m.special ? '<span class="tagx" style="background:#6a3fd1">★</span>' : ''}${THUMB['mode:' + m.thumb] ? `<img alt="" src="${THUMB['mode:' + m.thumb]}">` : '<div class="ph" data-ph="' + m.thumb + '">' + t('Loading picture…') + '</div>'}<b>${m.name}</b><span>${m.sub}</span>${save.mstars[m.thumb] ? `<em class="mst">${starRow(save.mstars[m.thumb])}</em>` : ''}</button>`;
    const all = forNet ? choices().filter((m) => ONLINE_MODES.some(([id]) => id === m.id)) : forHome ? [...MY_MAPS(), ...choices()] : choices();
    B.innerHTML = GROUPS.map(([g, label]) => { const list = all.filter((m) => grp(m) === g); return list.length ? `<h3 class="pickH${g === 'fantasy' ? ' fan' : ''}">${label}</h3><div class="picks">${list.map(card).join('')}</div>` : ''; }).join('');
    B.querySelectorAll('[data-mode]').forEach((b) => b.addEventListener('click', () => { if (forNet) { sfx.click(); closeOv(); emitStart(b.dataset.mode); return; } if (forHome) { sfx.click(); homeGo(b.dataset.mode); return; } flow.choice = b.dataset.mode; store.set('choice', flow.choice); sfx.click(); closeOv(); }));
    for (const m of choices()) if (!THUMB['mode:' + m.thumb]) { await new Promise(requestAnimationFrame); const mm = MODES[m.thumb]; if (mm?.ready && !mm.ready()) { try { await mm.preload(); } catch { continue; } } modeThumb(m.thumb); if (THUMB['mode:' + m.thumb]) for (const ph of B.querySelectorAll(`[data-ph="${m.thumb}"]`)) ph.outerHTML = `<img alt="" src="${THUMB['mode:' + m.thumb]}">`; }
    refreshMenu();
  } else if (kind === 'wheel') {
    T.textContent = t('Lucky Wheel');
    const free = save.wheelDay !== today();
    B.innerHTML = `<div class="wheelbox"><div class="ptr"></div><canvas id="wheelCv" width="640" height="640"></canvas><div class="prize" id="wPrize">${free ? t('Free spin today!') : t('Extra spin for 500 coins')}</div><button class="btn" id="wSpin">${free ? t('Spin free') : t('Spin for 500')}</button></div>`;
    drawWheel(0); $('wSpin').addEventListener('click', spinWheel);
  } else if (kind === 'code') {
    T.textContent = t('Redeem code');
    B.innerHTML = `<p style="margin:0;font-weight:700;color:var(--ink-2)">${t('Type a code to get your prize. Some codes give a rare character if you are lucky.')}</p><div class="field"><input id="codeIn" maxlength="20" autocomplete="off" placeholder="XXXX-XXXX"><button class="btn" id="codeGo">${t('Redeem')}</button></div><div class="prize" id="codeOut"></div>`;
    $('codeGo').addEventListener('click', redeem); $('codeIn').addEventListener('keydown', (e) => { e.stopPropagation(); if (e.key === 'Enter') redeem(); });
  } else if (kind === 'rules') { // Knock-Off Party: you choose the rules
    T.textContent = t('Knock-Off Party rules');
    const R = brawlRules(), seg = (id, opts, cur) => `<div class="seg" id="${id}">${opts.map(([v, n]) => `<button data-v="${v}" aria-pressed="${String(v) === String(cur)}">${n}</button>`).join('')}</div>`, onoff = (id, v) => seg(id, [['on', t('On')], ['off', t('Off')]], v ? 'on' : 'off');
    B.innerHTML = `<b>${t('Points to win')}</b>${seg('ruG', [[5, '5'], [10, '10'], [15, '15'], [20, '20']], R.goal)}
      <b>🏆 ${t('Golden Blaster (knock-offs count double)')}</b>${onoff('ruGo', R.gold)}
      <b>🔥 ${t('Powers that stay with you (fire, ice, boom, ghost)')}</b>${onoff('ruP', R.powers)}
      <b>🫧 ${t('Shield bubbles')}</b>${onoff('ruS', R.shields)}
      <b>🪃 ${t('Weapon crates (boomerangs and blasters)')}</b>${onoff('ruW', R.weapons)}
      <b>🥖 ${t('Soft bonkers on the ground (baguette, fish, banana...)')}</b>${onoff('ruSo', R.soft)}
      <b>💥 ${t('One hit and you pop (quick rounds)')}</b>${onoff('ruO', R.oneHit)}
      <button class="btn" id="ruOk">${t('Done')}</button>`;
    const bind = (id, k, num) => $(id).addEventListener('click', (e) => { const b = e.target.closest('[data-v]'); if (!b) return; save.brawl = { ...brawlRules(), [k]: num ? +b.dataset.v : b.dataset.v === 'on' }; persist2(); sfx.click(); openOv('rules'); });
    bind('ruG', 'goal', true); bind('ruGo', 'gold'); bind('ruP', 'powers'); bind('ruS', 'shields'); bind('ruW', 'weapons'); bind('ruSo', 'soft'); bind('ruO', 'oneHit');
    $('ruOk').addEventListener('click', () => { closeOv(); refreshMenu(); });
  } else if (kind === 'settings') {
    T.textContent = t('Settings');
    const seg = (id, opts, cur) => `<div class="seg" id="${id}">${opts.map(([v, n]) => `<button data-v="${v}" aria-pressed="${String(v) === String(cur)}">${n}</button>`).join('')}</div>`;
    B.innerHTML = `<b>${t('Graphics')}</b>${seg('sQ', [['low', t('Light')], ['med', t('Medium')], ['high', t('Fantasy')]], save.quality)}
      <b>${t('Frame rate')}</b>${seg('sF', [[30, '30'], [60, '60'], [0, t('No limit')]], save.fpsCap)}
      <b>${t('Sound')}</b>${seg('sS', [['on', t('On')], ['off', t('Off')]], save.muted ? 'off' : 'on')}
      <b>${t('Music')}</b>${seg('sM', [['on', t('On')], ['off', t('Off')]], save.music === false ? 'off' : 'on')}
      <b>${t('Funny voices')}</b>${seg('sV', [['on', t('On')], ['off', t('Off')]], save.voices === false ? 'off' : 'on')}
      <b>${t('Announcer')}</b>${seg('sA', [['on', t('On')], ['off', t('Off')]], save.announcer !== false ? 'on' : 'off')}
      <div class="annRow"><button class="btn alt" id="sAT">${t('Test the announcer voice')}</button><small id="sAS"></small></div>
      <b>${t('Bots')}</b>${seg('sBot', [['easy', t('Easy')], ['normal', t('Normal')], ['hard', t('Hard')]], save.botLevel || 'normal')}
      <b>${t('Warm-up before rounds')}</b>${seg('sWu', [['on', t('On')], ['off', t('Off')]], save.warmup === false ? 'off' : 'on')}
      <b>${t('Colour-blind help')}</b>${seg('sCb', [['off', t('Off')], ['protan', t('Red-weak')], ['deutan', t('Green-weak')], ['tritan', t('Blue-weak')]], save.cb || 'off')}
      <b>${t('Vote for the next game')}</b>${seg('sVo', [['on', t('On')], ['off', t('Off')]], save.vote === false ? 'off' : 'on')}
      <b>${t('Weapon crates')}</b>${seg('sWc', [['on', t('On')], ['off', t('Off')]], save.weapons === false ? 'off' : 'on')}
      <b>${t('Power boxes in races')}</b>${seg('sPw', [['on', t('On')], ['off', t('Off')]], save.powers === false ? 'off' : 'on')}
      <b>${t('Vibration')}</b>${seg('sV', [['on', t('On')], ['off', t('Off')]], save.buzz === false ? 'off' : 'on')}
      <b>${t('Camera speed')}</b>${seg('sC', [[0.6, t('Slow')], [1, t('Normal')], [1.6, t('Fast')]], save.sens)}
      <b>${t('Language')}</b><select id="sLang">${LANGS.filter(([c]) => c === 'en' || (globalThis.__BD_LANG?.langs || {})[c]).map(([c, n]) => `<option value="${c}" ${c === LANG ? 'selected' : ''}>${n}</option>`).join('')}</select>
    <button class="btn alt" id="sIntro">${t('Watch the intro film again')}</button>`;
    const bind = (id, fn) => $(id).addEventListener('click', (e) => { const b = e.target.closest('[data-v]'); if (!b) return; fn(b.dataset.v); persist2(); sfx.click(); openOv('settings'); });
    bind('sQ', (v) => { save.quality = v; applyQuality(); }); bind('sV', (v) => { save.voices = v === 'on'; if (save.voices) sfx.voice('hehe'); }); bind('sF', (v) => { save.fpsCap = parseInt(v, 10) || 0; nextFrameT = 0; }); bind('sS', (v) => { save.muted = v === 'off'; sfx.musicRefresh(); }); bind('sM', (v) => { save.music = v === 'on'; sfx.musicRefresh(); }); bind('sC', (v) => { save.sens = parseFloat(v); }); bind('sV', (v) => { save.buzz = v === 'on'; if (save.buzz) feel.buzz(60); }); bind('sA', (v) => { ann.set(v === 'on'); if (v === 'on') ann.say('quip', {}, 3); });
    bind('sPw', (v) => { save.powers = v === 'on'; }); bind('sWu', (v) => { save.warmup = v === 'on'; }); bind('sVo', (v) => { save.vote = v === 'on'; }); bind('sCb', (v) => { save.cb = v; applyCB(); }); bind('sWc', (v) => { save.weapons = v === 'on'; }); bind('sBot', (v) => { save.botLevel = v; });
    $('sAT').addEventListener('click', () => { if (!ann.on) ann.set(true); ann.test(); setTimeout(showVoice, 2500); });
    const showVoice = () => ann.status().then((st) => { const el = $('sAS'); if (!el) return; el.textContent = { claude: t('Voice: Claude'), recorded: t('Voice: recorded commentators'), live: t('Voice: live AI voice on this device'), device: t('Voice: this device'), 'device-nolang': t('This device has no voice for this language'), off: t('Reading aloud is turned off for this game in its Permissions menu'), none: t('This device can\'t speak: captions only') }[st.kind] + (st.err && st.kind === 'claude' ? ' (' + st.err + ')' : ''); });
    showVoice();
    $('sLang').addEventListener('change', (e) => setLang(e.target.value));
    $('sIntro').addEventListener('click', () => { closeOv(); playIntro(true); });
  } else if (kind === 'profile') {
    T.textContent = t('Your profile');
    const st = save.stats;
    const lvl = levelOf(save.xp).lvl, chip = (on, lock, attrs, label) => `<button class="chipx${on ? ' on' : ''}" ${lock ? 'disabled' : ''} ${attrs}>${label}</button>`;
    const myTitle = TITLES.some((x) => x.id === save.title && x.has(save)) ? save.title : 'rookie';
    B.innerHTML = `<b>${t('Your name')}</b><div class="field"><input id="nameIn" maxlength="14" value="${save.name.replace(/"/g, '')}" style="text-transform:none"><button class="btn" id="nameGo">${t('Save')}</button></div>
      <b>${t('Title (under your name)')}</b><div class="chipsx">${TITLES.map((x) => { const has = x.has(save); return chip(myTitle === x.id, !has, `data-title="${x.id}"`, has ? x.name() : `🔒 ${x.name()}<small>${x.need()}</small>`); }).join('')}</div>
      <b>${t('Victory move')}</b><div class="chipsx">${EMOTES.map((e) => chip(victoryMove() === e.id, false, `data-vic="${e.id}"`, `${e.icon} ${e.name()}`)).join('')}</div>
      <b>${t('Trail behind your feet')}</b><div class="chipsx">${TRAILS.map((x) => chip((save.equip.trail || '') === x.id, lvl < x.lvl, `data-trail="${x.id}"`, lvl < x.lvl ? `🔒 ${x.name()}<small>${t('Level {n}', { n: x.lvl })}</small>` : x.name())).join('')}</div>
      <b>${t('Colour')}</b><div class="dyes">${DYES.map((c) => `<button class="dye${(save.equip.dye ?? null) === c ? ' on' : ''}" data-dye="${c == null ? '' : c}" style="background:${c == null ? 'linear-gradient(135deg,#fff 44%,#ff4a5e 44%,#ff4a5e 56%,#fff 56%)' : hex(c)}" aria-label="${c == null ? t('None') : hex(c)}"></button>`).join('')}</div>
      <b>${t('Rank')}</b>${(() => { const r = rankOf(save.rp || 0); return `<div class="rrank" style="width:100%">${rankBadge(r.rp, true)}<div class="rb" style="--rc:${r.col}"><i style="width:${r.frac * 100}%"></i></div><small>${r.rp} ${t('rank points')}${r.next ? ' · ' + t('{n} more for {x}', { n: r.next.at - r.rp, x: r.next.icon + ' ' + r.next.name() }) : ''}</small><div class="rkl">${RANKS.map((x, i) => `<span class="${i <= r.k ? 'on' : ''}">${x.icon}<em>${x.name()}</em></span>`).join('')}</div></div>`; })()}
      <b>📷 ${t('Photo album')}</b>${albumHtml()}
      <div class="statg"><div><b>${st.games || 0}</b>${t('Shows played')}</div><div><b>${st.rounds || 0}</b>${t('Rounds')}</div><div><b>${st.qual || 0}</b>${t('Qualified')}</div><div><b>${save.wins}</b>${t('Crowns')}</div><div><b>${levelOf(save.xp).lvl}</b>${t('Level')}</div><div><b>${(st.earned || 0).toLocaleString('en')}</b>${t('Coins earned')}</div></div>${cardHTML()}`;
    $('nameIn').addEventListener('keydown', (e) => e.stopPropagation());
    $('nameGo').addEventListener('click', () => { const v = cleanName($('nameIn').value).slice(0, 14); if (v) { save.name = v; persist2(); toast(t('Saved')); refreshMenu(); } });
    const re = () => { persist2(); sfx.click(); openOv('profile'); };
    B.querySelectorAll('[data-title]').forEach((b) => b.addEventListener('click', () => { save.title = b.dataset.title; re(); }));
    B.querySelectorAll('[data-vic]').forEach((b) => b.addEventListener('click', () => { save.victory = b.dataset.vic; toast(EMOTE[save.victory].icon + ' ' + EMOTE[save.victory].name(), 1.2); re(); }));
    B.querySelectorAll('[data-trail]').forEach((b) => b.addEventListener('click', () => { if (b.dataset.trail) save.equip.trail = b.dataset.trail; else delete save.equip.trail; re(); }));
    B.querySelectorAll('[data-dye]').forEach((b) => b.addEventListener('click', () => { if (b.dataset.dye) save.equip.dye = +b.dataset.dye; else delete save.equip.dye; heroDress(); re(); }));
    B.querySelectorAll('[data-ph]').forEach((b) => b.addEventListener('click', () => { sfx.click(); const d = showAlbumPhoto(+b.dataset.ph); if (d) d.onclose = () => openOv('profile'); }));
  }
}
// map preview pictures for the mode cards: build the map, snap it from its fly-over start, throw it away
function modeThumb(id) {
  if (THUMB['mode:' + id]) return;
  // (the picker can open while you are in your home: that level is put aside for the picture and comes back after)
  const keep = G.level, keepVis = keep?.root?.visible; if (keep?.root) keep.root.visible = false; G.level = null;
  try {
    const md = id === 'board' ? boardThumb : MODES[id], wasVis = lobby.root.visible; lobby.root.visible = false;
    md.build(); finishLevel(G.level); const f = (md.fly || [[0, 20, 20, 0, 0, 0]])[0];
    const w = 384, h = 216, rt = new THREE.WebGLRenderTarget(w, h, { samples: 4 }); rt.texture.colorSpace = THREE.SRGBColorSpace;
    const cam = new THREE.PerspectiveCamera(55, w / h, 0.1, 900); cam.position.set(f[0], f[1], f[2]); cam.lookAt(f[3], f[4], f[5]);
    sky.position.copy(cam.position); sun.position.set(f[3] + 12, 40, f[5] + 14); sun.target.position.set(f[3], 0, f[5]);
    renderer.setRenderTarget(rt); renderer.render(scene, cam); renderer.setRenderTarget(null);
    const px = new Uint8Array(w * h * 4); renderer.readRenderTargetPixels(rt, 0, 0, w, h, px);
    const cv = document.createElement('canvas'); cv.width = w; cv.height = h; const ctx = cv.getContext('2d'), img = ctx.createImageData(w, h);
    for (let y = 0; y < h; y++) img.data.set(px.subarray((h - 1 - y) * w * 4, (h - y) * w * 4), y * w * 4);
    ctx.putImageData(img, 0, 0); THUMB['mode:' + id] = cv.toDataURL('image/jpeg', 0.8); rt.dispose();
    G.level.dispose(); G.level = null; lobby.root.visible = wasVis;
  } catch (e) { console.warn('mode thumb', id, e); G.level?.dispose(); G.level = null; }
  G.level = keep; if (keep?.root) keep.root.visible = keepVis;
}

// ---------------------------------------------------------------- lucky wheel
const RARE_ODDS = [['skin-crystal', 35], ['skin-rainbow', 35], ['skin-lava', 12], ['skin-galaxy', 12], ['skin-radiant', 5], ['skin-void', 1]];
const WHEEL = [
  { n: 100, c: '#ffd23f' }, { item: true, c: '#5fcfff', label: t('Accessory') }, { n: 200, c: '#ff7ab8' }, { n: 1000, c: '#36e0a8' },
  { n: 300, c: '#ffd23f' }, { rare: true, c: '#7b4dff', label: t('Rare!') }, { n: 500, c: '#ff7ab8' }, { n: 5000, c: '#ff4a3d', label: t('Jackpot') },
];
const WHEEL_W = [24, 12, 20, 6, 15, 3, 12, 1];
const wheel = { ang: 0, spinning: false };
function drawWheel(a) {
  const cv = $('wheelCv'); if (!cv) return; const ctx = cv.getContext('2d'), R = 300, c = 320, n = WHEEL.length;
  ctx.clearRect(0, 0, 640, 640);
  for (let i = 0; i < n; i++) {
    const a0 = a + (i / n) * PI * 2 - PI / 2, a1 = a0 + PI * 2 / n;
    ctx.beginPath(); ctx.moveTo(c, c); ctx.arc(c, c, R, a0, a1); ctx.closePath(); ctx.fillStyle = WHEEL[i].c; ctx.fill(); ctx.lineWidth = 6; ctx.strokeStyle = '#ffffff'; ctx.stroke();
    ctx.save(); ctx.translate(c, c); ctx.rotate(a0 + PI / n); ctx.fillStyle = '#21124a'; ctx.font = '400 34px "Lilita One", Lalezar, sans-serif'; ctx.textAlign = 'right'; ctx.textBaseline = 'middle';
    ctx.fillText(WHEEL[i].label || String(WHEEL[i].n), R - 22, 0); ctx.restore();
  }
  ctx.beginPath(); ctx.arc(c, c, 46, 0, PI * 2); ctx.fillStyle = '#21124a'; ctx.fill(); ctx.fillStyle = '#ffd23f'; ctx.font = '400 30px "Lilita One", Lalezar, sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText('BOLT', c, c + 2);
}
function pickWeighted(list, wOf) { const tot = list.reduce((s, x) => s + wOf(x), 0); let k = rand(0, tot); for (const x of list) { k -= wOf(x); if (k <= 0) return x; } return list[0]; }
function grantRare() {
  const [id] = pickWeighted(RARE_ODDS, (x) => x[1]);
  if (save.owned.includes(id)) { const n = Math.min(3000, Math.round(ITEM[id].price / 10)); save.coins += n; return t('You already have {x}, so you got {n} coins instead', { x: ITEM[id].name, n }); }
  save.owned.push(id); track('rare'); fx.confetti(V(lobby.root.position.x, 3, lobby.root.position.z), 160); sfx.win();
  return t('Congrats! You won {x} ({r})', { x: ITEM[id].name, r: ITEM[id].rare });
}
function spinWheel() {
  if (wheel.spinning) return;
  const free = save.wheelDay !== today();
  if (!free) { if (save.coins < 500) { $('wPrize').textContent = t('You need 500 coins'); return; } save.coins -= 500; }
  else save.wheelDay = today();
  persist2();
  const idx = WHEEL.indexOf(pickWeighted(WHEEL, (x) => WHEEL_W[WHEEL.indexOf(x)])), n = WHEEL.length;
  const target = PI * 2 * 6 - (idx + 0.5) * (PI * 2 / n) + rand(-0.12, 0.12) * (PI * 2 / n);
  const start = wheel.ang % (PI * 2), t0 = performance.now(), dur = 4200; wheel.spinning = true; $('wSpin').disabled = true;
  let lastTick = 0;
  const step = (now) => {
    if (!wheel.spinning) return;
    const k = Math.min(1, (now - t0) / dur), e = 1 - Math.pow(1 - k, 3);
    wheel.ang = start + (target - start) * e; drawWheel(wheel.ang);
    const seg = Math.floor(wheel.ang / (PI * 2 / n)); if (seg !== lastTick) { lastTick = seg; sfx.tick(); }
    if (k < 1) return requestAnimationFrame(step);
    wheel.spinning = false; const w = WHEEL[idx]; let msg;
    if (w.rare) msg = grantRare();
    else if (w.item) { const pool = ITEMS.filter((i) => !i.rare && !i.secret && !i.hidden && i.price > 0 && !save.owned.includes(i.id)); if (pool.length) { const it = pick(pool); save.owned.push(it.id); msg = t('You won {x}', { x: it.name }); sfx.pickup(); } else { save.coins += 300; msg = t('You have everything! Take 300 coins'); } }
    else { save.coins += w.n; msg = t('You won {n} coins', { n: w.n }); sfx.coin(); if (w.n >= 1000) fx.confetti(V(lobby.root.position.x, 3, lobby.root.position.z), 120); }
    persist2(); $('wPrize').textContent = msg; $('wSpin').disabled = false; $('wSpin').textContent = t('Spin for 500'); refreshMenu();
  };
  requestAnimationFrame(step);
}
// ---------------------------------------------------------------- redeem codes (stored as hashes, not plain text)
const hashCode = (s) => [...s].reduce((a, c) => (Math.imul(a, 33) ^ c.charCodeAt(0)) >>> 0, 5381);
const CODES = { 4219734126: { coins: 500 }, 2324463998: { coins: 1000 }, 3383142681: { coins: 2000 }, 2048646021: { rare: true }, 2840980246: { rare: true }, 1079861552: { item: 'skin-bolt' } };
function redeem() {
  const raw = $('codeIn').value.trim().toUpperCase(), h = hashCode(raw), c = CODES[h], out = $('codeOut');
  if (!c) { out.textContent = t('That code is not valid'); sfx.lose(); return; }
  if (save.codes.includes(h)) { out.textContent = t('You already used this code'); return; }
  save.codes.push(h);
  if (c.coins) { save.coins += c.coins; out.textContent = `+${c.coins} ${t('coins')}!`; sfx.coin(); }
  else if (c.rare) out.textContent = grantRare();
  else if (c.item) { if (!save.owned.includes(c.item)) save.owned.push(c.item); save.equip.skin = c.item; out.textContent = t('{x}: your exclusive character!', { x: ITEM[c.item].name }); sfx.win(); fx.confetti(V(lobby.root.position.x, 3, lobby.root.position.z), 200); heroDress(); }
  persist2(); refreshMenu();
}

function setTab(k) {
  document.querySelectorAll('.tab').forEach((x) => x.setAttribute('aria-selected', String(x.dataset.tab === k)));
  show('vPlay', k === 'play'); show('vLocker', k === 'wardrobe' || k === 'shop'); show('vBuild', k === 'build'); if (k === 'build') setBuildPane('hub');
  locker.preview = null;
  if (k === 'wardrobe' || k === 'shop') { locker.mode = k; renderLocker(); }
  lobby.view = (k === 'wardrobe' || k === 'shop') ? 'locker' : 'play';
  if (lobby.hero) heroDress();
}
document.querySelectorAll('.tab').forEach((b) => b.addEventListener('click', () => { sfx.click(); setTab(b.dataset.tab); }));
// locker + shop share one panel
const locker = { mode: 'wardrobe', cat: 'skin', preview: null };
function dealsToday() {
  let x = [...today()].reduce((a, c) => (a * 31 + c.charCodeAt(0)) >>> 0, 7); const rnd = () => (x = (x * 1103515245 + 12345) >>> 0) / 4294967296;
  return ITEMS.filter((i) => !save.owned.includes(i.id) && !i.rare && !i.secret && !i.hidden).map((i) => [rnd(), i]).sort((a, b) => a[0] - b[0]).slice(0, 8).map((p) => p[1]);
}
const pips = (n) => '<span class="pips">' + [1, 2, 3, 4, 5].map((k) => `<i class="${k <= n ? 'on' : ''}"></i>`).join('') + '</span>';
function lockerList() {
  if (locker.mode === 'shop') return dealsToday();
  if (locker.cat === 'rare') return ITEMS.filter((i) => i.rare && (!i.secret || save.owned.includes(i.id)));
  if (locker.cat === 'skin') return ITEMS.filter((i) => i.slot === 'skin' && !i.rare && !i.hidden);
  if (locker.cat === 'set') return SET_ITEMS;
  return ITEMS.filter((i) => i.slot === locker.cat && (!i.hidden || save.owned.includes(i.id)));
}
function renderLocker() {
  const isShop = locker.mode === 'shop';
  $('lkTitle').textContent = isShop ? t('Shop') : t('Wardrobe');
  $('lkSub').textContent = isShop ? t('Today\'s deals, new every day') : t('Change your colour, dress up and pick your bat') + ' · ' + t('Drag your character to turn it around');
  $('cats').hidden = isShop; renderForm();
  $('cats').innerHTML = CATS.map(([k, n]) => `<button data-cat="${k}" aria-pressed="${k === locker.cat}">${n}</button>`).join('');
  const list = lockerList();
  if (locker.cat === 'form' && !isShop) { $('grid').innerHTML = formCards(); $('batInfo').hidden = true; $('buybar').hidden = true; return; }
  if (locker.cat === 'paint' && !isShop) { $('grid').innerHTML = paintPanel(); $('batInfo').hidden = true; $('buybar').hidden = true; return; }
  $('grid').innerHTML = !list.length ? `<p class="empty">${t('You bought everything! Come back tomorrow for new deals.')}</p>` : list.map((it) => {
    const owned = owns(it), on = wears(it);
    const tag = on ? `<span class="tag on">${t('Wearing')}</span>` : owned ? `<span class="tag own">${t('Owned')}</span>` : `<span class="tag">${icon('coin')}${it.price.toLocaleString('en')}</span>`;
    const rk = rarity(it), rt = it.secret ? it.rare : rk ? TIER()[rk] : it.rare || '';
    return `<button class="item${on ? ' on' : ''}${locker.preview === it.id ? ' sel' : ''}${rk ? ' t' + rk : ''}${it.set ? ' set' : ''}" data-id="${it.id}">${it.set ? `<span class="rtag">${t('{n} pieces', { n: it.set.length })}</span>` : rt ? `<span class="rtag">${rt}</span>` : ''}<img alt="" src="${THUMB[it.id] || ''}"><span>${it.name}</span>${tag}</button>`;
  }).join('');
  const focus = ITEM[locker.preview] || (locker.cat === 'bat' && !isShop ? ITEM[save.equip.bat] : null) || (locker.cat === 'char' && !isShop ? ITEM[save.equip.char] : null);
  $('batInfo').hidden = !(focus && (focus.slot === 'bat' || focus.rare));
  if (focus?.slot === 'char') { const k = abilityText(focus.id); $('batInfo').hidden = false; $('batInfo').innerHTML = `<b>${focus.name}</b><span>⚡ ${k.ab}</span><span>💥 ${k.ult}</span>`; }
  if (focus?.slot === 'bat') $('batInfo').innerHTML = `<b>${focus.name}</b><span>${focus.desc}</span><div class="stats3"><div>${t('Power')} ${pips(focus.power)}</div><div>${t('Speed')} ${pips(focus.speed)}</div><div>${t('Reach')} ${pips(focus.reach)}</div></div>`;
  else if (focus?.rare) $('batInfo').innerHTML = `<b>${focus.name} · ${focus.rare}</b><span>${{ gold: t('The ground turns gold behind you as you run'), void: t('A black hole swirls around you'), lava: t('Fire sparks fly off you'), galaxy: t('Stars twinkle around you'), crystal: t('Shiny and clear like a diamond'), rainbow: t('Your body is painted in big rainbow bands'), ice: t('Snowflakes drift down around you'), shadow: t('Dark wisps follow you and your eyes glow'), forest: t('Leaves fall around you'), candy: t('Sweet sparkles in every colour'), chrome: t('A shiny mirror body'), sand: t('A little desert dust follows your steps'), ocean: t('Bubbles rise around you'), bolt: t('Gold and black hole together: the exclusive character') }[focus.fx] || ''}</span>`;
  const p = locker.preview && ITEM[locker.preview];
  $('buybar').hidden = !p;
  if (p) { $('buyName').textContent = p.set ? p.name + ' · ' + p.set.map((id) => ITEM[id].name).join(' + ') : p.desc && p.slot === 'back' ? p.name + ' · ' + p.desc : p.name; const can = save.coins >= p.price && !p.secret; $('buyBtn').disabled = !can; $('buyBtn').textContent = p.secret ? t('Code only') : can ? t('Buy for {n}', { n: p.price.toLocaleString('en') }) : t('Need {n} more', { n: (p.price - save.coins).toLocaleString('en') }); }
}
// Bolt's three forms: ears (normal), horns (+2% speed, level 20) and horns + ears (+3% speed, level 35)
const FORMS = [['ears', 'Ears', 0, 0], ['horns', 'Horns', 20, 2], ['both', 'Horns + Ears', 35, 3]];
const formThumbs = {};
function formCards() {
  const lvl = levelOf(save.xp).lvl, cur = save.equip.form || 'ears';
  return FORMS.map(([id, name, need, bonus]) => { const locked = lvl < need;
    return `<button class="item${cur === id ? ' on' : ''}${locked ? ' locked' : ''}" data-form="${id}"><img alt="" src="${formThumbs[id + '|' + save.equip.skin] || (THUMB.portrait ? (formThumbs[id + '|' + save.equip.skin] = THUMB.portrait({ ...save.equip, form: id === 'ears' ? undefined : id, bat: undefined })) : '')}"><span>${t(name)}</span>${bonus ? `<small class="fb">🏃 +${bonus}% 💥 +${bonus}% 🤜 +${bonus}%</small>` : ''}${locked ? `<span class="tag">🔒 ${t('Level {n}', { n: need })}</span>` : cur === id ? `<span class="tag on">${t('Wearing')}</span>` : `<span class="tag own">${t('Owned')}</span>`}</button>`; }).join('');
}
function renderForm() {
  const el = $('formPick'); if (!el) return; el.hidden = locker.mode === 'shop' || innerWidth < 700 || innerWidth < innerHeight;
  const lvl = levelOf(save.xp).lvl, cur = save.equip.form || 'ears';
  const pic = (id) => { const k = id + '|' + save.equip.skin; return THUMB.portrait ? (formThumbs[k] ||= THUMB.portrait({ ...save.equip, form: id === 'ears' ? undefined : id, bat: undefined })) : ''; };
  el.innerHTML = `<h4>${t('Form')}</h4>` + FORMS.map(([id, name, need, bonus]) => { const locked = lvl < need;
    return `<button data-form="${id}" aria-pressed="${cur === id}" class="${locked ? 'locked' : ''}"><img alt="" src="${pic(id)}">${locked ? `<span class="lk">🔒 ${t('Level {n}', { n: need })}</span>` : ''}<span>${t(name)}</span>${bonus ? `<small class="fb">🏃 +${bonus}%<br>💥 +${bonus}%<br>🤜 +${bonus}%</small>` : ''}</button>`; }).join('');
}
function pickForm(e) {
  const b = e.target.closest('[data-form]'); if (!b) return; sfx.click();
  const f = FORMS.find((x) => x[0] === b.dataset.form);
  if (levelOf(save.xp).lvl < f[2]) { toast(t('Reach level {n} to unlock this form', { n: f[2] }), 2); return; }
  if (f[0] === 'ears') delete save.equip.form; else save.equip.form = f[0];
  persist2(); heroDress(); renderForm(); refreshMenu(); if (locker.cat === 'form') renderLocker(); fadeTo('Wave');
}
$('formPick').addEventListener('click', pickForm);
$('grid').addEventListener('click', (e) => { if (e.target.closest('[data-form]')) pickForm(e); });
// ---- paint on Bolt (the Paint tab): pick a colour and paint straight on the body with your finger or the mouse
const PCOL = [0xffffff, 0x2a2a3a, 0xff3b4e, 0xff8a1a, 0xffd23f, 0xa6e22e, 0x2ecc71, 0x1abc9c, 0x5ad1ff, 0x3d6bff, 0x8f5bff, 0xff5fb4, 0x8b5a2b, 0xf3d2a2, 0x9aa3b5, 0xffc21a];
const pz = { col: 0xff3b4e, big: false, mirror: true, undo: [] };
const paintOn = () => flow.state === 'menu' && lobby.view === 'locker' && locker.mode === 'wardrobe' && locker.cat === 'paint' && !lobby.heroChar;
const hx6 = (h) => '#' + h.toString(16).padStart(6, '0');
function paintPanel() {
  if (lobby.heroChar) return `<div class="pzWrap"><p class="pzTip">${t('Painting is for Bolt. Choose Bolt in Characters to paint him')}</p></div>`;
  return `<div class="pzWrap"><p class="pzTip">${t('Tap or drag on Bolt to paint')}</p>
  <div class="pzPal">${PCOL.map((c) => `<button data-pc="${c}" aria-pressed="${pz.col === c}" style="background:${hx6(c)}" aria-label="${hx6(c)}"></button>`).join('')}<button data-pc="erase" aria-pressed="${pz.col == null}" class="pzEr" aria-label="${t('Eraser')}">🧽</button></div>
  <div class="pzRow"><button data-pb="0" aria-pressed="${!pz.big}">● <span>${t('Small')}</span></button><button data-pb="1" aria-pressed="${pz.big}">⬤ <span>${t('Big')}</span></button><button data-pm aria-pressed="${pz.mirror}">🪞 <span>${t('Mirror')}</span></button></div>
  <div class="pzRow pzPat">${[['fill', '🪣', 'All over'], ['stripes', '〰️', 'Stripes'], ['dots', '⚪', 'Dots'], ['half', '◐', 'Half and half'], ['top', '⬒', 'Top and bottom']].map(([k, ic, n]) => `<button data-pp="${k}">${ic} <span>${t(n)}</span></button>`).join('')}</div>
  <div class="pzRow"><button data-pr="-1">⟲</button><button data-pr="1">⟳</button><button data-pu ${pz.undo.length ? '' : 'disabled'}>↩ <span>${t('Undo')}</span></button><button data-pclr ${hasPaint(save.paintV) ? '' : 'disabled'}>🗑 <span>${t('Clear')}</span></button></div>
  <div class="pzRow"><button data-poff aria-pressed="${!save.paintOff}">${save.paintOff ? '🙈' : '👀'} <span>${save.paintOff ? t('Paint hidden') : t('Paint on in games')}</span></button></div></div>`;
}
function paintRefresh() { setPaintV(lobby.hero, save.paintOff ? null : save.paintV); }
function paintAt(e, start) {
  const hero = lobby.hero; if (!hero) return false;
  const rc = canvas.getBoundingClientRect(), ndc = new THREE.Vector2(((e.clientX - rc.left) / rc.width) * 2 - 1, -((e.clientY - rc.top) / rc.height) * 2 + 1);
  pz.ray ||= new THREE.Raycaster(); pz.ray.setFromCamera(ndc, camera);
  const hit = pz.ray.intersectObject(hero, true).find((h) => h.object.isSkinnedMesh && hero.userData.mats?.[h.object.material?.name]);
  if (!hit) return false;
  if (start) { pz.undo.push(JSON.stringify(save.paintV || {})); if (pz.undo.length > 25) pz.undo.shift(); if (save.paintOff) { save.paintOff = false; } }
  save.paintV ||= {};
  const box = (pz.h ||= new THREE.Box3().setFromObject(hero).getSize(V()).y || 2);
  if (paintStroke(hero, save.paintV, hit.point, box * (pz.big ? 0.085 : 0.04), pz.col, pz.mirror)) { paintRefresh(); if (start || Math.random() < 0.3) sfx.tick(); }
  clearTimeout(pz.saveT); pz.saveT = setTimeout(() => { persist(); if (locker.cat === 'paint') renderLocker(); }, 400);
  return true;
}
$('grid').addEventListener('click', (e) => {
  const b = e.target.closest('[data-pc],[data-pb],[data-pm],[data-pr],[data-pu],[data-pclr],[data-poff],[data-pp]'); if (!b) return; sfx.click();
  if (b.dataset.pp && lobby.hero) { pz.undo.push(JSON.stringify(save.paintV || {})); if (pz.undo.length > 25) pz.undo.shift(); save.paintV ||= {}; save.paintOff = false; paintPattern(lobby.hero, save.paintV, b.dataset.pp, pz.col); paintRefresh(); persist(); sfx.pickup?.(); renderLocker(); return; }
  if (b.dataset.pc) pz.col = b.dataset.pc === 'erase' ? null : +b.dataset.pc;
  else if (b.dataset.pb != null) pz.big = b.dataset.pb === '1';
  else if (b.hasAttribute('data-pm')) pz.mirror = !pz.mirror;
  else if (b.dataset.pr) { lobby.spin = (lobby.spin || 0) + +b.dataset.pr * 0.7; lobby.spinT = 4; }
  else if (b.hasAttribute('data-pu')) { const u = pz.undo.pop(); if (u != null) { save.paintV = JSON.parse(u); paintRefresh(); persist(); } }
  else if (b.hasAttribute('data-pclr')) { pz.undo.push(JSON.stringify(save.paintV || {})); save.paintV = {}; paintRefresh(); persist(); toast(t('All clean! (Undo brings it back)'), 1.6); }
  else if (b.hasAttribute('data-poff')) { save.paintOff = !save.paintOff; paintRefresh(); persist(); }
  renderLocker();
});
function heroPreview() { const e = {}; if (locker.preview) { const p = ITEM[locker.preview]; if (p.set) for (const id of p.set) e[ITEM[id].slot] = id; else e[p.slot] = p.id; } heroDress(e); }
$('cats').addEventListener('click', (e) => { const b = e.target.closest('[data-cat]'); if (!b) return; sfx.click(); locker.cat = b.dataset.cat; locker.preview = null; heroPreview(); renderLocker(); });
$('grid').addEventListener('click', (e) => {
  const b = e.target.closest('[data-id]'); if (!b) return;
  const it = ITEM[b.dataset.id]; sfx.click();
  if (owns(it)) {
    locker.preview = null;
    if (it.set) { const on = wears(it); for (const id of it.set) { const sl = ITEM[id].slot; if (on) delete save.equip[sl]; else save.equip[sl] = id; } }
    else if (!['skin', 'bat'].includes(it.slot) && save.equip[it.slot] === it.id) delete save.equip[it.slot]; else save.equip[it.slot] = it.id;
    persist2();
  } else locker.preview = locker.preview === it.id ? null : it.id;
  heroPreview(); renderLocker(); fadeTo(it.slot === 'bat' ? 'Punch' : 'Wave'); refreshMenu();
});
$('buyBtn').addEventListener('click', () => {
  const it = ITEM[locker.preview]; if (!it || save.coins < it.price || it.secret) return;
  save.coins -= it.price; locker.preview = null;
  if (it.set) { for (const id of it.set) { if (!save.owned.includes(id)) save.owned.push(id); save.equip[ITEM[id].slot] = id; } } else { save.owned.push(it.id); save.equip[it.slot] = it.id; } if (it.rare) track('rare'); persist2();
  sfx.coin(); toast(t('You bought {x}', { x: it.name })); fx.confetti(V(lobby.root.position.x, 3, lobby.root.position.z), it.rare ? 200 : 70);
  heroPreview(); renderLocker(); refreshMenu(); fadeTo('Yes');
});

// ---------------------------------------------------------------- show / round flow
// intro film: plays once on first open (and from settings); the video lives next to the page
// the series: episodes play in a row; one that isn't out yet shows "Coming soon"
const EPISODES = [
  { id: 's1e1', title: t('Episode 1: The Beginning'), season: 1, parts: [0, 1, 2, 3, 4, 5].map((k) => `./media/s1e1_${k}.mp4`), partLen: 120, subs: './media/s1e1.subs.json' },
  { id: 's1e2', title: t('Episode 2'), season: 1, soon: true },
];
// the first game trailer moved here when the new mini-game ad became the opening film
const TRAILER = { id: 'trailer', title: t('The first trailer'), parts: ['./media/trailer.mp4'], partLen: 0 };
function openMovies() {
  $('ovTitle').textContent = t('Bolt Dash: the series');
  $('ovBody').innerHTML = `<p style="margin:0;font-weight:700;color:var(--ink-2)">${t('Season 1: the Party Games League')}</p><div class="eps"><button class="epc" data-ep="-1"><span class="n">▶</span><span><b>${TRAILER.title}</b><span>${t('Trailer')}</span></span></button>${EPISODES.map((e, i) => `<button class="epc" data-ep="${i}" ${e.soon ? 'disabled' : ''}><span class="n">${i + 1}</span><span><b>${e.title}</b><span>${e.soon ? t('Coming soon') : t('Season {n}', { n: e.season })}</span></span></button>`).join('')}</div>`;
  show('ov', true);
  $('ovBody').querySelectorAll('[data-ep]').forEach((b) => b.addEventListener('click', () => { sfx.click(); closeOv(); playEpisode(+b.dataset.ep); }));
}
async function playEpisode(i) {
  const e = i < 0 ? TRAILER : EPISODES[i]; if (!e || e.soon) { toast(t('Coming soon')); return; }
  const v = $('introVid'); let subs = [];
  try { subs = e.subs ? await (await fetch(e.subs)).json() : []; } catch { subs = []; }
  const stop = () => { v.pause(); v.ontimeupdate = null; show('introVid', false); show('introSkip', false); show('subLine', false); if (flow.state === 'intro') flow.state = flow.prevState || 'menu'; };
  const next = () => { stop(); if (i < 0) return; if (EPISODES[i + 1] && !EPISODES[i + 1].soon) playEpisode(i + 1); else toast(t('Next episode: coming soon'), 2.5); };
  // the episode is stored in parts (each file must stay small); they play back to back
  const parts = e.parts || [e.src]; let part = 0;
  const load = () => { v.src = parts[part]; v.play().catch(() => { v.muted = true; v.play().catch(stop); }); };
  v.muted = save.muted; v.onended = () => { if (++part < parts.length) load(); else next(); }; v.onerror = () => { stop(); toast(t('Coming soon')); };
  v.ontimeupdate = () => {
    const now = part * (e.partLen || 0) + v.currentTime;
    const s = subs.find((x) => now >= x.start && now < (x.end ?? 1e9));
    if (s) { $('subLine').innerHTML = `<b>${t(s.who)}:</b> ${t(s.text)}`; show('subLine', true); } else show('subLine', false);
  };
  flow.prevState = flow.state; flow.state = 'intro'; show('introVid', true); show('introSkip', true);
  $('introSkip').onclick = stop;
  load();
}
$('mMovie').addEventListener('click', () => { sfx.click(); openMovies(); });
$('mWorld').addEventListener('click', () => { sfx.click(); enterWorld(); });
$('mHome').addEventListener('click', () => { sfx.click(); flow.homeGuests = null; flow.fromHome = false; enterHome(); });
$('pWorld').addEventListener('click', () => { sfx.click(); G.paused = false; show('pause', false); vortex(() => { cleanupRound(); enterWorld(true); }); });
$('wAct').addEventListener('click', () => { sfx.click(); if (!worldMode.serve()) worldMode.act(); });
function playIntro(force) {
  if (!force && store.get('introSeen', false)) return;
  const v = $('introVid'), src = document.querySelector('meta[name="bolt-intro"]')?.content || './media/intro.mp4';
  const stop = () => { v.pause(); show('introVid', false); show('introSkip', false); store.set('introSeen', true); if (flow.state === 'intro') flow.state = flow.prevState || 'menu'; };
  v.src = src; v.muted = save.muted; v.onended = stop; v.onerror = stop;
  flow.prevState = flow.state; flow.state = 'intro'; show('introVid', true); show('introSkip', true);
  $('introSkip').onclick = stop;
  v.play().catch(() => { v.muted = true; v.play().catch(stop); });
}
const flow = { nLocal: 1, state: 'loading', choice: store.get('choice', 'show'), show: null, round: 0, t: 0, count: 0, flyT: 0, endT: 0, finishedCount: 0, coins: 0, bannerT: 0 };
const camPos = V(0, 6, 16), camLook = V(), camRay = new CANNON.RaycastResult();
function newShow(choice) {
  if (flow.local2 && (choice === 'show' || choice.startsWith('cm:') || ['slasher', 'world', 'training', 'custom'].includes(choice))) choice = pick(['race', 'sprint', 'maze', 'treasure', 'fall', 'chairs', 'arena', 'flag', 'stars', 'lava']); // split screen plays one round of a normal mode
  const n = choice === 'show' ? 16 : choice === 'football' ? 14 : choice === 'training' ? 2 : choice === 'slasher' ? 4 : choice === 'paint' ? 12 : choice === 'hide' ? 10 : 8;
  const players = [{ name: save.name, equip: { ...save.equip }, isPlayer: true }];
  const names = [...NAMES].sort(() => Math.random() - 0.5);
  for (let i = 1; i < n; i++) { const e = randomEquip(); const tr = botTrail(); if (tr) e.trail = tr; players.push({ name: names[i % names.length], equip: e, isPlayer: false, title: botTitle() }); }
  if (flow.local2) for (let k = 1; k < flow.nLocal; k++) players[k] = { name: t('Player ' + (k + 1)), equip: randomEquip(false), isPlayer: false, isPlayer2: true, localIdx: k };
  let rounds;
  // the Show: 7 rounds, 16 players -> 12 -> 6 (teams) -> 5 -> 4 -> 3 -> 2 -> 1 crown
  if (choice === 'show') { const surv = ['cannons', 'arena', 'lava', 'bomb', 'rising', 'chairs', 'sumo', 'bigslide', 'bigslide', 'memory', 'memory', 'tails', 'tails', 'spinbar', 'barrels', 'barrels'], s1 = pick(surv), s2 = pick(surv.filter((x) => x !== s1)), r2 = pick(['climb', 'sprint', 'golf', 'maze', 'hill', 'seatower', 'seatower', 'path']);
    rounds = [{ m: pick(['race', 'pipes', 'pipes', 'clouds', 'clouds', 'bigmaze', 'pipenet', 'bounce', 'bounce', 'sprint', 'maze', 'treasure', 'path', 'path']), q: 12 }, { m: pick(['stars', 'ball', 'volley', 'football', 'puck', 'flag', 'gifts', 'gifts']) }, { m: s1, q: 5 }, { m: r2, q: 4 }, { m: s2, q: 3 }, { m: pick(['race', 'climb', 'treasure'].filter((x) => x !== r2)), q: 2 }, { m: pick(['fall', 'fall', 'spinbar']), q: 1 }];
    // what the players can vote for before each round (after the first)
    const pools = [null, ['stars', 'ball', 'volley', 'football', 'puck', 'flag', 'gifts'], surv, ['climb', 'sprint', 'golf', 'maze', 'hill', 'seatower', 'path'], surv, ['race', 'climb', 'treasure', 'sprint'], ['fall', 'spinbar']];
    rounds.forEach((rd, i) => { if (pools[i]) rd.pool = [...new Set(pools[i])]; }); }
  else if (choice === 'custom') rounds = [{ m: 'custom', q: 3 }];
  else if (choice === 'slasher') rounds = [{ m: 'slasher', q: 0 }];
  else if (choice.startsWith('cm:')) rounds = [{ m: 'custom', q: 5, cm: choice.slice(3) }];
  else { const md = MODES[choice]; rounds = [{ m: choice, q: md.kind === 'race' ? (choice === 'climb' ? 4 : 6) : md.kind === 'survival' ? 1 : null }]; }
  // squads: you and the next 1 or 3 players are one squad (split screen keeps playing single rounds)
  const squad = choice === 'show' && !flow.local2 && save.squad > 1 ? save.squad : 0;
  if (squad) players.forEach((p, i) => { p.sq = Math.floor(i / squad); });
  return { choice, players, rounds, coins: 0, place: null, squad };
}
// squads: the squads with the most players through go on (all of them, even the ones who fell); about as many
// players as usual. Never fewer than 2 squads before the final, and the final crowns the whole winning squad.
function squadQualify(qual, md, last) {
  const size = flow.show.squad, sq = new Map(), idx = new Map(qual.map((r, i) => [r, i]));
  for (const r of G.runners) { const p = r.part; if (!p || p.out) continue; let s = sq.get(p.sq); if (!s) sq.set(p.sq, s = { m: [], pts: 0, best: 1e9, tie: 0 }); s.m.push(r);
    if (idx.has(r)) { s.pts++; s.best = Math.min(s.best, idx.get(r)); } s.tie += (r.finished ? 50 : 0) + (md.kind === 'race' && md.progress ? md.progress(r) * 20 : 0) + (r.out ? (r.ot || 0) / 10 : 30); }
  const list = [...sq.values()].sort((a, b) => b.pts - a.pts || a.best - b.best || b.tie - a.tie), L = list.length;
  const need = last ? 1 : Math.max(Math.min(2, L), Math.min(L - 1, Math.round(qual.length / size)));
  return list.slice(0, need).flatMap((s) => s.m);
}
// squads in a team game: keep each squad on the same team (a team is picked by the runner's number)
function squadTeams(parts, md) {
  const n = parts.length, idx = [...Array(n).keys()], ids = [...new Set(idx.map((i) => md.teamOf(i)))];
  const slots = ids.map((id) => idx.filter((i) => md.teamOf(i) === id)), buckets = ids.map(() => []), groups = new Map();
  for (const p of parts) { if (!groups.has(p.sq)) groups.set(p.sq, []); groups.get(p.sq).push(p); }
  for (const g of [...groups.values()].sort((a, b) => b.length - a.length)) { let k = 0; for (let j = 1; j < ids.length; j++) if (slots[j].length - buckets[j].length > slots[k].length - buckets[k].length) k = j; buckets[k].push(...g); }
  for (let k = 0; k < ids.length; k++) while (buckets[k].length > slots[k].length) { const j = buckets.findIndex((b, q) => b.length < slots[q].length); if (j < 0) break; buckets[j].push(buckets[k].pop()); }
  const out = [...parts]; buckets.forEach((b, k) => b.forEach((p, j) => { if (slots[k][j] != null) out[slots[k][j]] = p; }));
  return new Set(out).size === n ? out : parts;
}
function startMatchmaking(choice) {
  if (choice === 'board') return beginBoard();
  if (choice === 'world') return enterWorld(); // (these two load their own models first)
  if (choice === 'home') return enterHome();
  sfx.unlock(); sfx.click();
  let cmMap = null;
  if (choice.startsWith('cm:')) { cmMap = allMaps().find((m) => m.key === choice.slice(3)); if (!cmMap) { toast(t('That map no longer exists')); choice = 'show'; flow.choice = 'show'; } }
  MODES.pipes?.preload?.().catch(() => {});
  flow.show = newShow(choice); if (cmMap) { const rd = flow.show.rounds[0]; rd.map = cmMap; rd.q = cmMap.type === 'ball' ? null : cmMap.type === 'survival' ? 3 : 5; } flow.round = 0;
  flow.state = 'mm'; flow.t = 0; startDive();
  show('menu', false); show('mm', true); show('ov', false);
  const n = flow.show.players.length;
  $('mmSlots').innerHTML = flow.show.players.map((p, i) => `<div class="slot" id="slot${i}"><img alt=""><span></span></div>`).join('');
  $('mmCount').textContent = `0 / ${n}`; $('mmTitle').textContent = t('Finding players');
  $('mmTip').textContent = pick([t('Tip: dive under spinning arms'), t('Tip: yellow speed arrows launch you forward'), t('Tip: in Hex Drop, never stand still for 3 seconds'), t('Tip: the frying pan makes people dizzy'), t('Tip: wooden crates break, steel ones don\'t')]);
  flow.joinAt = flow.show.players.map((_, i) => (i === 0 ? 0.3 : 0.9 + i * rand(0.38, 0.62)));
  flow.joined = 0;
  if (!flow.local2) seekMatch(choice).then(async (d) => { if (!d || flow.state !== 'mm') return; if (await joinMatch(d)) { toast(SS('A friend is playing too! You are together', 'صاحبك بيلعب كمان! إنتوا مع بعض'), 3); startOnline(d); } });
}
function setNLocal(n) {
  flow.nLocal = n; flow.local2 = n > 1; const b = $('mp2Btn'); b.setAttribute('aria-pressed', flow.local2); b.querySelector('span').textContent = n === 1 ? t('1 Player') : t('{n} Players', { n });
  toast(n === 1 ? t('One player') : n === 2 ? t('2 players on one screen: Player 1 WASD, Player 2 arrows') : t('{n} players on one screen: P3 uses IJKL, P4 the number pad (or game controllers)', { n }), 3);
}
$('mp2Btn').querySelector('span').textContent = t('1 Player');
$('mp2Btn').addEventListener('click', () => { sfx.click(); setNLocal(flow.local2 ? (flow.nLocal % 4) + 1 : 2); });
const SQ_NAME = () => ({ 1: t('Solo'), 2: t('Duos'), 4: t('Squads of 4') });
$('ruBtn').addEventListener('click', () => { sfx.click(); openOv('rules'); });
$('sqBtn').addEventListener('click', () => { sfx.click(); save.squad = save.squad === 1 ? 2 : save.squad === 2 ? 4 : 1; persist2(); refreshMenu(); toast(save.squad > 1 ? t('{x}: if your squad gets through, you all do!', { x: SQ_NAME()[save.squad] }) : t('Solo: every player for themselves'), 2.2); });
$('mmCancel').addEventListener('click', () => { sfx.click(); toMenu(); });
function updateMatchmaking(dt) {
  flow.t += dt; updateDive(dt);
  const pl = flow.show.players;
  while (flow.joined < pl.length && flow.t > flow.joinAt[flow.joined]) {
    const i = flow.joined++, p = pl[i], el = $('slot' + i);
    el.querySelector('img').src = THUMB.portrait(p.equip); el.querySelector('span').textContent = p.name; el.classList.add('in');
    if (p.isPlayer) el.classList.add('me');
    $('mmCount').textContent = `${flow.joined} / ${pl.length}`; sfx.join();
  }
  $('mmDots').textContent = '.'.repeat(1 + Math.floor(flow.t * 2) % 3);
  if (flow.joined >= pl.length && flow.t > flow.joinAt[pl.length - 1] + 0.9) { $('mmTitle').textContent = t('Found them!'); $('mmDots').textContent = ''; if (flow.t > flow.joinAt[pl.length - 1] + 1.8) startRound(); }
}
function roundMode(i) {
  const rd = flow.show.rounds[i];
  if (rd.cm) { const m = rd.map; const md = customMode({ type: m.type || 'race', items: m.items }); md.name = m.name; md.short = m.name; md.desc = t('A map made by {x}', { x: m.author }); md.id = 'community'; return md; }
  if (rd.m === 'custom') return customMode(getMap());
  // a map that needs a model pack that has not finished loading yet: play the classic race this time
  const md = MODES[rd.m]; if (md?.ready && !md.ready()) { md.preload?.().catch(() => {}); return MODES.sprint; }
  return md;
}
function startRound() {
  loadExtras(); sfx.music('play');
  const rd = flow.show.rounds[flow.round], md = roundMode(flow.round);
  // the fantasy maps always have the orange and purple sunset sky with a rainbow; the others get a random time of day
  applyTime(md?.fantasy ? 'fantasy' : md?.time || randomTime());
  show('mm', false); show('result', false); show('menu', false); dive.root.visible = false;
  cleanupRound();
  lobby.root.visible = false;
  G.modeObj = md; G.playerRole = null; flow.rolePicking = false; md.build(); finishLevel(G.level);
  if (flow.board && typeof md.time === 'number' && md.time > 70) md.time = 70; // mini games on Dice Island stay short
  if (md.kind === 'race' && !md.noItems && md.id !== 'custom' && save.powers !== false) placePowerBoxes(G.level, md); // power boxes in the races
  let parts = flow.show.players.filter((p) => !p.out);
  if (md.team && flow.show.squad) parts = squadTeams(parts, md);
  G.runners = parts.map((p, i) => {
    const team = md.team ? md.teamOf(i) : null;
    const mine = flow.show.squad && !p.isPlayer && p.sq === flow.show.players.find((q) => q.isPlayer)?.sq;
    const r = new Runner({ i, isPlayer: p.isPlayer, isPlayer2: !!p.isPlayer2, equip: p.equip, team, name: p.name, title: p.isPlayer ? save.title : p.title, mate: mine }); r.sq = flow.show.squad ? p.sq : null; if (p.isPlayer2) r.localIdx = p.localIdx || 1;
    if (p.isPlayer && !save.paintOff) setPaintV(r.model, save.paintV);
    r.part = p; const s = md.spawn(i, parts.length); r.reset(s.x, s.y ?? 0, s.z, s.facing ?? PI);
    if (md.bats) dress(r.model, md.forceBat ? { ...r.equip, bat: md.forceBat } : r.equip, { bat: true });
    return r;
  });
  G.player = G.runners.find((r) => r.isPlayer);
  // this week's twist, in the event mode (not online: everyone must play the same rules)
  G.twist = md.id === eventMode() && !flow.show.online && !flow.board ? twistOfWeek().id : null;
  if (G.twist === 'moon') { flow.oldGrav = world.gravity.y; world.gravity.y = -17; }
  for (const r of G.runners) { if (G.twist === 'tiny') r.base *= 0.72; if (G.twist === 'giant') r.base *= 1.3; if (G.twist === 'bighead') { const h = r.model.getObjectByName('Head'); if (h) h.scale.multiplyScalar(1.65); } }
  if (G.twist) { const tw = twistOfWeek(); setTimeout(() => { if (G.twist) toast(`${tw.icon} ${t('This week')}: ${tw.name()}! ${tw.desc()}`, 3); }, 1200); }
  G.player2 = flow.local2 ? G.runners.find((r) => r.isPlayer2 && r.localIdx === 1) || null : null;
  G.player3 = flow.local2 ? G.runners.find((r) => r.isPlayer2 && r.localIdx === 2) || null : null; G.player4 = flow.local2 ? G.runners.find((r) => r.isPlayer2 && r.localIdx === 3) || null : null;
  G.locals = [G.player, G.player2, G.player3, G.player4];
  // get every shader of the new map ready now, behind the intro card, so the match doesn't stutter the first time
  // each new thing comes into view; the smoothness check starts counting again from here
  // start building the shaders now (compile() hands them to the GPU without waiting; compileAsync also polls them,
  // and that poll crashed when the round was left before they were ready)
  try { renderer.compile(scene, camera); } catch { /* older browsers: they build shaders as they go */ }
  autoResReset();
  for (let k = 1; k < 4; k++) { const lr = G.locals[k]; if (!lr) continue; const c = CAMS[k]; CTLS[k].yaw = lr.facing + PI; c.pos.set(lr.pos.x, lr.pos.y + 4, lr.pos.z + 5); c.look.copy(lr.pos); }
  if (G.player2) setTimeout(() => toast(flow.nLocal > 2 ? t('P1: WASD + Space · P2: arrows + Enter · P3: IJKL + U · P4: numpad 8456 + 0 (or game controllers)') : t('Player 1: WASD + Space · Player 2: arrows + Enter'), 5), 1500);
  if (md.id !== 'world' && G.player) { const b = useBuff(); if (b) { G.player.food = b.kind; setTimeout(() => toast(t('Food power for this match'), 2), 1500); } }
  const q = rd.q ?? (md.team ? null : 1);
  flow.q = md.team ? null : Math.min(q, G.runners.length - 1); G.roundQ = flow.show.rounds.length > 1 && !md.team ? flow.q : null; G.showRounds = flow.show.rounds.length; // (rounds like Tail Thief size themselves to the places left in the Show)
  flow.finishedCount = 0; flow.coins = 0; flow.roundT = 0; flow.endT = 0; flow.done = false;
  ctl.yaw = (G.player?.facing ?? PI) + PI; ctl.pitch = md.camPitch ?? 0.26;
  for (const c of CTLS || []) if (c && c !== ctl) c.pitch = md.camPitch ?? 0.26;
  // intro card
  const total = flow.show.rounds.length;
  $('inRound').textContent = flow.board ? t('Mini game') : total > 1 ? (flow.round === total - 1 ? t('Final round') : t('Round {n} of {m}', { n: flow.round + 1, m: total })) : t('Round');
  $('inName').textContent = md.name; $('inDesc').textContent = md.desc;
  $('inGoal').textContent = md.goalText ? md.goalText() : md.team ? t('The winning team qualifies') : md.kind === 'race' ? t('First {n} to finish qualify', { n: flow.q }) : flow.q === 1 ? t('Last one standing wins') : t('Last {n} standing qualify', { n: flow.q });
  $('inWeap').textContent = md.weapons;
  $('inIcon').innerHTML = icon(md.icon || 'play');
  flow.show.played = [...(flow.show.played || []), md.id];
  const roulOn = total > 1 && !flow.show.online && !rd.voted;
  if (roulOn) startRoul(md, total); else flow.roul = null;
  show('intro', !roulOn); show('hud', false);
  flow.state = 'fly'; flow.flyT = 0; flow.warmDone = false;
  { const roundTxt = total > 1 ? (flow.round === total - 1 ? 'the final round of a tournament' : `round ${flow.round + 1} of ${total} in a tournament`) : 'a single live match';
    ann.match({ mode: md.name, desc: md.desc, round: roundTxt, kind: md.team ? 'team game' : md.kind === 'race' ? 'race' : 'survival', players: G.runners.map((r) => r.name), me: G.player?.name || save.name });
    setTimeout(() => { if (flow.state === 'fly' || flow.state === 'count') ann.say('intro', { mode: md.name }, 3); }, 700); }
  const f = md.fly || [[0, 20, 20, 0, 0, 0]];
  camPos.set(f[0][0], f[0][1], f[0][2]); camLook.set(f[0][3], f[0][4], f[0][5]);
}
// football: pick your position before kick-off; if a teammate wants the same one, a lucky wheel decides
const ROLES = [['GK', t('Goalkeeper')], ['DEF', t('Defender')], ['MID', t('Midfielder')], ['FWD', t('Attacker')]];
// the football player card, coloured bronze / silver / gold by its overall rating
function cardHTML() {
  const c = save.card, o = cardOvr(), tier = cardTier(o), row = (k, n) => `<div><span>${n}</span><b>${Math.round(c[k])}</b></div>`;
  return `<div class="pcard ${tier}"><div class="po"><b>${o}</b><span>${t(tier === 'gold' ? 'Gold' : tier === 'silver' ? 'Silver' : 'Bronze')}</span></div><div class="pn">${save.name}<em>${t('Player card')}</em></div><div class="ps">${row('pac', t('Pace'))}${row('sho', t('Shooting'))}${row('pas', t('Passing'))}${row('ctl', t('Control'))}</div></div>`;
}
function openRolePick() {
  if (flow.rolePicking) return; flow.rolePicking = true;
  show('intro', false);
  $('ovTitle').textContent = t('Pick your position');
  setTimeout(() => toast(t('Player card') + ' ' + cardOvr() + ' · ' + t(cardTier() === 'gold' ? 'Gold' : cardTier() === 'silver' ? 'Silver' : 'Bronze'), 2.5), 300);
  $('ovBody').innerHTML = `${cardHTML()}<div class="roles">${ROLES.map(([k, n]) => `<button class="rolec" data-role="${k}"><b>${k}</b><span>${n}</span></button>`).join('')}</div><div class="rwheel" id="rWheel" hidden><canvas id="rwCv" width="360" height="360"></canvas><div class="prize" id="rwTxt"></div></div>`;
  $('ovClose').hidden = true; show('ov', true);
  $('ovBody').querySelectorAll('[data-role]').forEach((b) => b.addEventListener('click', () => pickRole(b.dataset.role)));
}
function pickRole(role) {
  sfx.click();
  const mates = G.runners.filter((r) => r.team === G.player.team && r !== G.player);
  const rival = Math.random() < 0.45 ? pick(mates) : null;
  const finish = (got) => {
    G.playerRole = got; $('ovClose').hidden = false; show('ov', false); flow.rolePicking = false;
    toast(t('You play as {x}', { x: ROLES.find((x) => x[0] === got)[1] }), 2.2); beginPlay();
  };
  if (!rival) return finish(role);
  // spin a two-slice wheel: you vs your teammate
  $('ovBody').querySelector('.roles').hidden = true; show('rWheel', true);
  $('rwTxt').textContent = t('{x} wants {y} too! Spinning…', { x: rival.name, y: role });
  const cv = $('rwCv'), ctx = cv.getContext('2d'), win = Math.random() < 0.5, T0 = performance.now(), end = PI * 2 * 5 + (win ? PI : 0);
  const draw = (a) => {
    ctx.clearRect(0, 0, 360, 360); ctx.save(); ctx.translate(180, 180); ctx.rotate(a);
    [[t('You'), '#ffd23f'], [rival.name, '#7fb8ff']].forEach(([n, c], i) => { ctx.beginPath(); ctx.moveTo(0, 0); ctx.arc(0, 0, 170, i * PI, (i + 1) * PI); ctx.fillStyle = c; ctx.fill(); ctx.save(); ctx.rotate(i * PI + PI / 2); ctx.fillStyle = '#21124a'; ctx.font = '400 34px "Lilita One", Lalezar, sans-serif'; ctx.textAlign = 'center'; ctx.fillText(n, 0, -80); ctx.restore(); });
    ctx.restore(); ctx.fillStyle = '#21124a'; ctx.beginPath(); ctx.moveTo(180, 4); ctx.lineTo(166, 30); ctx.lineTo(194, 30); ctx.fill();
  };
  const tick = () => {
    const k = Math.min(1, (performance.now() - T0) / 2600), e = 1 - Math.pow(1 - k, 3);
    // the pointer is at the top; your slice (0..PI) ends under it when the wheel stops at PI, theirs at 0
    draw(end * e); if (k < 1) return requestAnimationFrame(tick);
    sfx[win ? 'win' : 'lose']();
    if (win) { $('rwTxt').textContent = t('You got {x}!', { x: role }); setTimeout(() => finish(role), 1200); }
    else { const left = ROLES.map((x) => x[0]).filter((x) => x !== role); const got = pick(left); $('rwTxt').textContent = t('{x} got it. You play {y}', { x: rival.name, y: got }); setTimeout(() => finish(got), 1600); }
  };
  tick();
}
// ---- warm-up: before a round you try the moves on a little practice pad (far from the map, so nothing in the
// round can be spoiled) while the rules stay on screen. One bot stands there so you can push, grab and throw it.
const warm = { on: false, L: null, t: 0, T: 8, moved: [] }, PAD = { x: 0, y: 0, z: 1600, h: 7 };
function warmOK(md) { return save.warmup !== false && !flow.show.online && !flow.local2 && G.player && !G.autoPlayer && !md.positions && !['world', 'story', 'training', 'slasher', 'custom', 'community', 'home'].includes(md.id); }
function startWarm(md) {
  const { x, y, z, h } = PAD, cur = G.level, L = new Level({ killY: -30 }); G.level = cur; warm.L = L;
  L.floor(x - h, x + h, z + h, z - h, y); L.fence(x - h, z - h, x + h, z - h, y); L.fence(x - h, z + h, x + h, z + h, y); L.fence(x - h, z - h, x - h, z + h, y); L.fence(x + h, z - h, x + h, z + h, y);
  for (const [a, b] of [[-3.5, -3], [4, 3.5]]) { L.model('Cube_Crate', x + a, y + 0.5, z + b, 1, rand(0, 6)); L.box(x + a, y + 0.5, z + b, 0.5, 0.5, 0.5); }
  for (const [a, b] of [[-4.5, 4.5], [4.5, -4.5]]) L.box(x + a, y + 0.6, z + b, 1.2, 0.6, 1.2); // two steps to jump on (grass blocks)
  L.inst('Cube_Grass_Single', [[-4.5, 4.5], [4.5, -4.5]].map(([a, b]) => ({ x: x + a, y: y + 0.2, z: z + b, s: 1.2 })));
  const p = G.player, dummy = G.runners.find((r) => !r.isPlayer && !r.out);
  warm.moved = [p, dummy].filter(Boolean);
  p.reset(x, y, z + 2.5, PI); if (dummy) { dummy.reset(x, y, z - 1.5, 0); }
  ctl.yaw = PI + PI; ctl.pitch = 0.3;
  const seen = (save.stats.modes || []).includes(md.id); warm.T = seen ? 7 : 14; warm.t = 0; warm.on = true;
  $('intro').classList.add('warm'); show('inWarm', true); show('intro', true); show('hud', false);
  $('touch').hidden = !IS_TOUCH; $('keys').hidden = IS_TOUCH;
  flow.state = 'warm';
}
function endWarm() {
  if (!warm.on) return; warm.on = false;
  const md = G.modeObj, n = G.runners.length;
  for (const r of warm.moved) { const i = G.runners.indexOf(r); if (i < 0) continue; const s = md.spawn(i, n); r.reset(s.x, s.y ?? 0, s.z, s.facing ?? PI); r.sync?.(0); }
  warm.moved = []; warm.L?.dispose(); warm.L = null;
  $('intro').classList.remove('warm'); show('inWarm', false);
  ctl.yaw = (G.player?.facing ?? PI) + PI; ctl.pitch = md.camPitch ?? 0.26; sfx.click();
  beginPlay();
}
function stepWarm(dt) {
  warm.t += dt; $('inWarmT').style.transform = `scaleX(${clamp(1 - warm.t / warm.T, 0, 1)})`;
  for (const r of warm.moved) if (r.pos.y < PAD.y - 5) { r.reset(PAD.x, PAD.y + 1, PAD.z, r.facing); }
  if (warm.t >= warm.T) endWarm();
}
$('inReady').addEventListener('click', (e) => { e.stopPropagation(); endWarm(); });
addEventListener('keydown', (e) => { if (flow.state === 'warm' && (e.code === 'Enter' || e.code === 'Escape') && !e.repeat) endWarm(); });
function beginPlay() {
  if (!flow.warmDone && warmOK(G.modeObj)) { flow.warmDone = true; return startWarm(G.modeObj); }
  show('intro', false); show('hud', true);
  $('touch').hidden = !IS_TOUCH; $('keys').hidden = IS_TOUCH; $('touch2').hidden = !(IS_TOUCH && flow.local2); $('touch3').hidden = !(IS_TOUCH && flow.nLocal >= 3); $('touch4').hidden = !(IS_TOUCH && flow.nLocal >= 4);
  flow.state = 'count'; flow.count = 3.6;
  buildHud();
  // the key help fades after a while (so it doesn't cover the commentator)
  $('keys').classList.remove('fade'); clearTimeout(beginPlay.kt); beginPlay.kt = setTimeout(() => $('keys').classList.add('fade'), 12000);
  // teach the combos (the first 3 rounds where they work)
  const md = G.modeObj; if ((save.comboTip || 0) < 3 && !md.noDive && !md.noPush && !md.noCombos && !flow.show?.online && G.player) { save.comboTip = (save.comboTip || 0) + 1; persist();
    setTimeout(() => { if (flow.state === 'play') toast(IS_TOUCH ? t('Combos: dive then jump = egg roll · dive then push = spin · jump then push = ground pound') : t('Combos: Shift then Space = egg roll · Shift then Q = spin · Space then Q = ground pound'), 6); }, 4500); }
}
// coins picked up in this round (modes can add some too, e.g. a gold jelly)
G.addRunCoins = (n) => { flow.coins += n; $('hCoins').textContent = flow.coins; };
function cleanupRound() {
  closeWheel(); closePhoto(); net.inHome = false; // (leaving the room's home for anything else: the host stops reopening it)
  if (flow.oldGrav) { world.gravity.y = flow.oldGrav; flow.oldGrav = 0; } G.twist = null;
  if (flow.roul) { flow.roul = null; show('roul', false); document.body.classList.remove('roulOn'); }
  if (flow.cine) { flow.cine = null; $('cine').hidden = true; }
  clearAbilities(); vfxClear(); $('abil').hidden = true;
  for (const r of G.runners) r.dispose(); G.runners = []; G.player = null; G.player2 = null; G.player3 = null; G.player4 = null; G.locals = [];
  G.modeObj?.cleanup?.(); clearProjectiles(); G.level?.dispose(); G.level = null; G.modeObj = null;
  puffs.clear(); confetti.clear();
}
G.finish = (r) => {
  if (r.finished || flow.done) return;
  if (!r.isRemote) r.ft = flow.roundT;
  r.finished = true; r.place = ++flow.finishedCount; r.play(r.place === 1 ? 'Wave' : 'Yes', 0.2); r.face?.(r.place === 1 ? 'love' : 'happy', 3);
  // your victory move when you make it (Profile); bots sometimes do a little emote too
  setTimeout(() => { if (!r.out && G.runners.includes(r)) { if (r.isPlayer) r.emote(victoryMove()); else if (Math.random() < 0.5) r.emote(pick(EMOTES).id); } }, 450);
  if (r.weapon) dropWeapon(r);
  fx.confetti(V(r.pos.x, r.pos.y + 1, r.pos.z), r.isPlayer ? 140 : 30);
  if (r.isPlayer) { banner(r.place <= flow.q ? t('Qualified!') : t('A bit too late'), r.place <= flow.q); sfx.win(); if (r.place <= flow.q) setTimeout(() => sfx.voice('yay'), 350); }
  ann.say(r.place === 1 ? 'first' : 'finish', { p: r.name, n: r.place }, r.place === 1 || r.isPlayer ? 3 : 1);
  // a race with several places: say it out loud when only a few places are left and you are still running
  if (flow.q >= 4 && G.player && !G.player.finished && !G.player.out) { const left = flow.q - flow.finishedCount; if (left === 2 || left === 1) { toast(left === 1 ? t('Last place left! Hurry!') : t('Only 2 places left!'), 1.8); sfx.beep(); } }
  if ((flow.q && flow.finishedCount >= flow.q) || G.runners.every((o) => o.out || o.finished)) setTimeout(() => G.endRound(), 900);
};
G.eliminate = (r) => {
  if (r.out) return;
  // the round is already over (someone falls during the end screen): out quietly, no "Eliminated!" for a winner
  if (flow.done) { r.eliminate(); return; }
  if (!r.isRemote && r.ot == null) r.ot = flow.roundT;
  r.eliminate(); fx.dust(V(r.pos.x, r.pos.y, r.pos.z), 6, 0xffffff, 3);
  if (r.isPlayer) { banner(t('Eliminated!'), false); sfx.lose(); }
  const left = G.runners.filter((o) => !o.out).length;
  if (r.isPlayer) ann.say('outMe', { p: r.name }, 3); else if (left <= 3 && left > 1) ann.say('left', { n: left }, 2); else ann.say('out', { p: r.name }, 1);
  // (a race with drop-outs, like the Sea Tower, goes on until everyone still in it has finished; other rounds end when only the qualifiers are left)
  if (G.modeObj?.kind === 'race') { if (G.runners.every((o) => o.out || o.finished)) setTimeout(() => G.endRound(), 900); else if ((r.isPlayer || r.isPlayer2) && flow.show.rounds.length) setTimeout(() => { if (!flow.done && G.player?.out && (!flow.local2 || G.locals.every((l) => !l || l.out))) G.endRound(); }, 1800); }
  else if (flow.q && left <= flow.q) setTimeout(() => G.endRound(), 900);
  else if ((r.isPlayer || r.isPlayer2) && flow.show.rounds.length) setTimeout(() => { if (!flow.done && G.player?.out && (!flow.local2 || G.locals.every((l) => !l || l.out))) G.endRound(); }, 1800);
};
G.endRound = () => {
  if (flow.done || !G.modeObj) return;
  flow.done = true;
  if (G.modeObj.id === 'football') persist2();
  const md = G.modeObj, rd = flow.show.rounds[flow.round];
  let qualified;
  if (md.team) { const w = md.winners(); qualified = G.runners.filter((r) => (Array.isArray(w) ? w.includes(r.team) : r.team === w)); flow.winTeam = Array.isArray(w) ? w[0] : w; }
  else if (md.kind === 'race') qualified = G.runners.filter((r) => r.finished).sort((a, b) => a.place - b.place).slice(0, flow.q);
  else if (md.survivors) qualified = md.survivors();
  else { const al = G.runners.filter((r) => !r.out); qualified = al.length ? al : []; }
  if (flow.board) { boardEnd(md, qualified); return; } // a Dice Island mini game: back to the board
  if (flow.show.online) { let w = null;
    if (md.kind === 'race') { for (const r of G.runners) if (r.finished && (w == null || (r.ft ?? 1e9) < (w.ft ?? 1e9))) w = r; }
    else { const al = G.runners.filter((r) => !r.out); w = al.length === 1 ? al[0] : al.length ? null : G.runners.reduce((b, r) => (!b || (r.ot ?? 0) > (b.ot ?? 0) ? r : b), null); }
    qualified = w ? [w] : []; flow.onlineWinner = w; }
  if (flow.show.squad && !flow.show.online) { // squads: whole squads go through
    const solo = G.player && qualified.includes(G.player);
    qualified = squadQualify(qualified, md, flow.round === flow.show.rounds.length - 1);
    const sqIn = G.player && qualified.includes(G.player);
    if (sqIn && !solo) setTimeout(() => toast(t('Your squad got you through!'), 2.6), 900); else if (!sqIn && solo) setTimeout(() => toast(t('You made it, but your squad did not'), 2.6), 900);
  }
  const qset = new Set(qualified.map((r) => r.part));
  for (const r of G.runners) if (!r.out) r.face?.(qset.has(r.part) ? 'happy' : 'sad', 0); // faces for the end of the round
  for (const p of flow.show.players) if (!p.out && !qset.has(p)) p.out = true;
  const me = flow.show.players.find((p) => p.isPlayer) || flow.show.players[0], won = !me.out;
  if (flow.local2 && flow.show.players[1]) { const outs = []; for (let k = 1; k < flow.nLocal; k++) { const q = flow.show.players[k]; if (q) outs.push(t('Player ' + (k + 1)) + (!q.out ? ' ✓' : ' ✗')); } setTimeout(() => toast(outs.join('   '), 4), 600); }
  const last = flow.round === flow.show.rounds.length - 1;
  const isShow = flow.show.rounds.length > 1, crown = won && last && isShow;
  let earned = flow.coins + (won ? 40 : 10) + (won && last ? 150 : 0) + (crown ? 300 + 500 : 0);
  if (md.id === eventMode()) earned *= 2;
  { const pk = ITEM[save.equip.pet]?.perk; if (pk === 'coins') earned = Math.round(earned * 1.15); if (pk === 'royal') earned = Math.round(earned * 1.1); }
  // stars for this game (your best one is kept and shown on its card)
  flow.stars = null;
  if (!flow.show.online && G.player && md.id && !['world', 'story', 'training', 'custom', 'community', 'home'].includes(md.id)) {
    const n = roundStars(md, G.player, won), best = save.mstars[md.id] || 0;
    if (n > best) save.mstars[md.id] = n; flow.stars = { n, best, nb: n > best && best > 0 };
  }
  // rank points (not for online games or Dice Island, which have their own rewards)
  // rank points only come from normal matches: not from a room with friends (they could take turns letting each other win),
  // and not from maps players made (an easy map would be free points)
  { const room = !!flow.show.online && !net.auto, made = flow.show.choice === 'custom' || !!rd.cm || md.id === 'community';
    const before = save.rp || 0, gain = room || made || flow.show.storyOnline ? 0 : rankGain({ won, crown, last, round: flow.round, rounds: flow.show.rounds.length, coop: !!md.coop });
    save.rp = before + gain; flow.rank = { before, gain, up: rankOf(save.rp).k > rankOf(before).k, why: room ? 'room' : made ? 'made' : null }; }
  flow.show.coins += earned; save.coins += earned; { const pk = ITEM[save.equip.pet]?.perk; save.xp += Math.round((won ? 45 : 15) * (pk === 'xp' ? 1.2 : pk === 'royal' ? 1.1 : 1)); }
  const st = save.stats; st.rounds = (st.rounds || 0) + 1; st.earned = (st.earned || 0) + earned; if (won) st.qual = (st.qual || 0) + 1;
  st.modes = st.modes || []; if (!st.modes.includes(md.id)) { st.modes.push(md.id); track('modes'); }
  if (won) track('qualify');
  if (flow.show.choice === 'custom' && (md.team ? qualified.includes(G.player) : md.kind === 'race' ? G.player?.finished : !G.player?.out)) { store.set(doneKey(editor.type), mapHash(getMap())); setTimeout(() => toast(t('You finished your map! You can publish it now')), 2600); }
  if (rd.cm) recordPlay(rd.cm);
  if (won && last) { track('win'); if (flow.show.choice !== 'custom') {} }
  if (crown) { save.wins += 1; track('crown'); }
  if (last || !won) { st.games = (st.games || 0) + 1; if (isShow) track('shows'); }
  track('coins', flow.coins);
  persist2();
  if (!(crown)) setTimeout(() => ann.say(won ? 'win' : 'lose', { p: save.name }, 3), 500);
  else setTimeout(() => ann.say('crown', { p: save.name }, 3), 1500);
  if (isShow) setTimeout(() => ceremony(qualified, () => showResult(won, last, qualified, earned), last), 900);
  else setTimeout(() => showResult(won, last, qualified, earned), 700);
  if (flow.show.online) setTimeout(() => { if (flow.show?.online && (flow.state === 'result' || flow.done)) afterOnline(); }, 6500);
};
// ---------------------------------------------------------------- Dice Island (the board game, see board.js)
function boardPlayers() {
  const players = [{ name: save.name, equip: { ...save.equip }, isPlayer: true }], names = [...NAMES].sort(() => Math.random() - 0.5);
  for (let i = 1; i < 4; i++) players.push({ name: names[i], equip: randomEquip(), isPlayer: false });
  if (flow.local2) for (let k = 1; k < Math.min(4, flow.nLocal); k++) players[k] = { name: t('Player ' + (k + 1)), equip: randomEquip(false), isPlayer: false, isPlayer2: true, localIdx: k };
  return players;
}
function beginBoard(parts, turns) {
  sfx.unlock(); sfx.click(); ann.stop(); cleanupRound(); editor.close();
  for (const id of ['menu', 'ov', 'mm', 'hud', 'result', 'intro', 'roul', 'banner', 'xhair', 'spec', 'pause', 'big', 'keys', 'touch', 'touch2', 'touch3', 'touch4']) show(id, false);
  lobby.root.visible = false; dive.root.visible = false; applyTime('fantasy'); sfx.music('menu');
  flow.show = { choice: 'board', players: parts || boardPlayers(), rounds: [{ m: 'sumo', q: 1 }], coins: 0, place: null }; flow.round = 0; flow.board = true;
  for (const p of flow.show.players) p.out = false;
  startBoard(flow.show.players, turns);
}
// a mini game between turns: one normal round with the four board players
function boardMini(id) {
  const md = MODES[id];
  flow.show.rounds = [{ m: id, q: md.kind === 'race' ? 3 : md.kind === 'survival' ? 1 : null }]; flow.round = 0;
  for (const p of flow.show.players) p.out = false;
  startRound();
}
// rank everyone in the mini game (ties share a place), say who won, then go back to the board
function boardEnd(md, qualified) {
  const q = new Set(qualified), h = md.team ? md.hud?.() || {} : null;
  const score = (r) => (h ? h[r.team] ?? 0 : md.kind === 'race' ? (r.finished ? 1000 - r.place : (md.progress?.(r) ?? 0) / 1000) : (q.has(r) ? 2e6 : 0) + (r.out ? r.ot ?? 0 : 1e6));
  const rs = [...G.runners].sort((a, b) => score(b) - score(a));
  let place = 0, last = null;
  const ranked = rs.map((r, i) => { const s = score(r); if (s !== last) { place = i + 1; last = s; } return { part: r.part, place }; });
  const w = ranked.filter((x) => x.place === 1).map((x) => (x.part.isPlayer ? t('You') : x.part.name));
  banner(t('{x} won the mini game!', { x: w.join(' & ') }), ranked.find((x) => x.part.isPlayer)?.place === 1);
  setTimeout(() => {
    if (!flow.board) return;
    cleanupRound(); for (const id of ['hud', 'big', 'banner', 'keys', 'touch', 'touch2', 'touch3', 'touch4', 'xhair', 'spec', 'result', 'intro', 'pause']) show(id, false);
    G.paused = false; applyTime('fantasy'); sfx.music('menu'); board.back(ranked);
  }, 2600);
}
initBoard({
  rig, playOn, toMenu: () => backOut(), startMini: boardMini, portrait: (e) => THUMB.portrait(e),
  setState: (s) => { flow.state = s; }, getState: () => flow.state,
  reward: (n, won) => { reward(n, t('Dice Island')); save.xp += won ? 60 : 25; if (won && !save.diceWin) { save.diceWin = true; setTimeout(() => toast(t('New title: {x}', { x: titleName('dice') }), 3), 2500); } const st = save.stats; st.games = (st.games || 0) + 1; if (won) track('win'); persist2(); },
  again: (parts, turns) => beginBoard(parts, turns),
});

// ---------------------------------------------------------------- the open world
function backgroundLoad() {
  if (navigator.connection?.saveData) return; // the player asked their phone to save data
  loadExtras();
  const btn = $('mWorld'); let badge = null;
  const show_ = (f) => { if (!btn) return; if (!badge) { badge = document.createElement('span'); badge.className = 'dlBadge'; Object.assign(badge.style, { position: 'absolute', bottom: '-6px', left: '50%', transform: 'translateX(-50%)', font: '800 10px system-ui', color: '#fff', background: 'rgba(20,22,40,.8)', borderRadius: '8px', padding: '1px 5px', pointerEvents: 'none' }); if (getComputedStyle(btn).position === 'static') btn.style.position = 'relative'; btn.appendChild(badge); } badge.textContent = f >= 1 ? '✓' : Math.round(f * 100) + '%'; if (f >= 1) setTimeout(() => badge?.remove(), 2500); };
  loadChars().then(() => { kkBoneFix(); if (lobby.hero) heroDress(); if (!$('vLocker').hidden) renderLocker(); }).then(() => prefetchWorld(show_)).then(() => { for (const f of ['radio-drive', 'radio-dance', 'radio-swing', 'radio-chill']) fetch(`./world/audio/${f}.mp3`).then((r) => r.blob()).catch(() => {}); });
}
async function enterWorld(quiet) {
  loadExtras();
  sfx.unlock(); const go = async () => {
    show('menu', false); show('pause', false); toast(t('Loading the city…'), 30);
    try { await loadPacks(); await need(WORLD_MODELS); } catch (e) { toast(t('The city could not load. Open the game from its published link'), 4); toMenu(); return; }
    flow.show = { choice: 'world', players: [{ name: save.name, equip: { ...save.equip }, isPlayer: true }], rounds: [{ m: 'world', q: 0 }], coins: 0 }; flow.round = 0;
    startRound(); show('intro', false); beginPlay(); flow.state = 'play'; $('big').hidden = true; toast('', 0.01);
    if (!life.gift) { life.gift = true; save.coins += 200; saveLife(); setTimeout(() => toast(t('Welcome to the city! Gift: 200 coins'), 3), 600); }
  };
  if (quiet) go(); else vortex(go);
}
G.enterWorld = enterWorld;
// ---------------------------------------------------------------- My Home: your own room to decorate, with friends round
homeMode.ui = { panel: (title, items, onPick) => worldPanel(title, items, onPick), close: () => show('ov', false), games: () => { toast('', 0.01); if (flow.show?.homeOnline) { if (!isHost()) return toast(t('The room owner picks the game'), 2); if (net.peers.filter((p) => p.presence?.n != null).length < 2) return toast(t('Your friends come in with the code {c}', { c: homeMode.roomCode || '' }), 3); flow.pickFor = 'homeNet'; } else flow.pickFor = 'home'; openOv('picker'); } };
// your home is the place to start games from: pick one there, the house turns into it, and when it's over you're home again
// with the same friends (they play the game with you)
const MY_MAPS = () => [['race', t('My race map')], ['survival', t('My survival map')], ['ball', t('My ball map')]].map(([ty, name]) => ({ id: 'my:' + ty, name, sub: t('The map you made in Make'), thumb: ty === 'ball' ? 'ballClassic' : ty === 'survival' ? 'fall' : 'race' }));
function homeGo(id) {
  closeOv(); const h = G.modeObj; if (h?.id !== 'home' || h.morph) return;
  const m = [...MY_MAPS(), ...choices()].find((x) => x.id === id); if (!m) return;
  toast(t('Your home turns into: {x}!', { x: m.name }), 2.4);
  h.transform(() => vortex(() => playFromHome(id)));
}
function playFromHome(id) {
  cleanupRound(); flow.fromHome = true; flow.homeChoice = id;
  let choice = id; if (id.startsWith('my:')) { editor.type = id.slice(3); choice = 'custom'; }
  if (choice === 'board') { const parts = boardPlayers(); let k = flow.local2 ? Math.min(4, flow.nLocal) : 1; for (const g of flow.homeGuests || []) { if (k >= parts.length) break; parts[k++] = { ...g, equip: { ...g.equip } }; } return beginBoard(parts); }
  let cmMap = null; if (choice.startsWith('cm:')) { cmMap = allMaps().find((x) => x.key === choice.slice(3)); if (!cmMap) { toast(t('That map no longer exists')); choice = 'race'; } }
  sfx.unlock(); MODES.pipes?.preload?.().catch(() => {});
  flow.show = newShow(choice); if (cmMap) { const rd = flow.show.rounds[0]; rd.map = cmMap; rd.q = cmMap.type === 'ball' ? null : cmMap.type === 'survival' ? 3 : 5; }
  // the friends from your home come along
  let k = flow.local2 ? flow.nLocal : 1; for (const g of flow.homeGuests || []) { if (k >= flow.show.players.length) break; flow.show.players[k++] = { ...g, equip: { ...g.equip } }; }
  { const used = new Set(flow.show.players.slice(0, k).map((p) => p.name)), free = NAMES.filter((n) => !used.has(n)).sort(() => Math.random() - 0.5); // (no two players with the same name)
    for (let i = k; i < flow.show.players.length; i++) { const p = flow.show.players[i]; if (p.isPlayer2 || !used.has(p.name)) { used.add(p.name); continue; } if (free.length) { p.name = free.pop(); used.add(p.name); } } }
  flow.round = 0; for (const id2 of ['menu', 'mm', 'ov', 'result', 'pause']) show(id2, false);
  startRound();
}
// leaving a game: back to your home if it started there, otherwise the menu
function backOut() { if (flow.fromHome) { toMenu(); enterHome(); } else toMenu(); }
async function enterHome() {
  loadExtras(); sfx.unlock(); show('ov', false); show('menu', false); show('pause', false); toast(t('Opening your home…'), 30);
  try { await loadPack('furniture-kit'); await need(HOME_MODELS); } catch (e) { toast(t('Your home could not load. Open the game from its published link'), 4); toMenu(); return; }
  const names = [...NAMES].sort(() => Math.random() - 0.5), players = [{ name: save.name, equip: { ...save.equip }, isPlayer: true }];
  if (flow.local2) for (let k = 1; k < flow.nLocal; k++) players.push({ name: t('Player ' + (k + 1)), equip: randomEquip(false), isPlayer: false, isPlayer2: true, localIdx: k });
  flow.homeGuests ||= [0, 1, 2].map((i) => ({ name: names[i], equip: randomEquip(), isPlayer: false, title: botTitle() }));
  for (const g of flow.homeGuests) players.push({ ...g, equip: { ...g.equip } });
  flow.show = { choice: 'home', players, rounds: [{ m: 'home', q: 0 }], coins: 0 }; flow.round = 0;
  startRound(); show('intro', false); beginPlay(); flow.state = 'play'; $('big').hidden = true;
}
G.enterHome = enterHome;
// ---------------------------------------------------------------- the story
async function enterStory(ch) {
  loadExtras(); sfx.unlock(); show('ov', false); MODES.pipes?.preload?.().catch(() => {}); // (the Kenney trees and castles for the scenery round the worlds)
  const go = async () => {
    show('menu', false); show('pause', false); toast(SS('Loading the story…', 'بحمّل القصة…'), 60);
    const chN = ch || storyState().ch || 1;
    try { await loadStoryPacks(Math.min(7, chN), (f) => toast(SS('Loading the story… ', 'بحمّل القصة… ') + Math.round(f * 100) + '%', 60)); } catch (e) { console.error('STORYLOAD', e?.stack || e); toast(SS('The story could not load. Open the game from its link', 'القصة ما اتحمّلتش. افتح اللعبة من الرابط بتاعها'), 4); toMenu(); return; }
    story.chapter = ch || storyState().ch || 1; story.online = false; story.netSend = null;
    const players = [{ name: save.name, equip: { ...save.equip }, isPlayer: true }];
    if (flow.local2) for (let k = 1; k < flow.nLocal; k++) players.push({ name: t('Player ' + (k + 1)), equip: randomEquip(false), isPlayer: false, isPlayer2: true, localIdx: k });
    flow.show = { choice: 'story', players, rounds: [{ m: 'story', q: 0 }], coins: 0 }; flow.round = 0;
    startRound(); show('intro', false); beginPlay(); flow.state = 'play'; $('big').hidden = true; toast('', 0.01);
  };
  vortex(go);
}
document.body.classList.toggle('touchdev', IS_TOUCH); // phones and tablets get their own layout for some panels
G.enterStory = enterStory; G.toMenu = () => toMenu();
// ---------------------------------------------------------------- online (the claude.ai room)
function startOnline({ mode, seed, roster }) { // eslint-disable-line no-unused-vars
  if (mode === 'home') return startHomeOnline(arguments[0]);
  net.inHome = false;
  if (String(mode).startsWith('story:')) return startStoryOnline(arguments[0]);
  if (!MODES[mode]) return; loadExtras(); sfx.unlock(); show('ov', false);
  if (flow.state !== 'menu') { cleanupRound(); }
  flow.local2 = false; flow.nLocal = 1;
  const who = (pe, k) => (who0 && who0[pe] && who0[pe][k]) ?? null, who0 = arguments[0].who;
  const players = roster.map((pe) => pe === net.myPeer ? { name: save.name, equip: { ...save.equip }, isPlayer: true, peer: pe } : { name: cleanName(who(pe, 'n')) || nameOf(pe), equip: { ...(who(pe, 'eq') || equipOf(pe)) }, isPlayer: false, isRemote: true, peer: pe });
  const md = MODES[mode];
  flow.show = { choice: mode, players, rounds: [{ m: mode, q: 1 }], coins: 0, online: true }; flow.round = 0;
  net.round = seed; flow.onlineMode = mode;
  const orig = Math.random; Math.random = mulberry(seed); try { startRound(); } finally { Math.random = orig; }
  show('intro', false); beginPlay(); // same countdown on every page, starting now
  if (G.modeObj?.id !== mode) console.warn('online: wanted', mode, 'got', G.modeObj?.id);
  net.sendT = 0; sendMe(G.player, 0);
  for (const r of G.runners) if (r.part?.isRemote) { r.isRemote = true; r.peer = r.part.peer; r.body.type = CANNON.Body.KINEMATIC; r.body.mass = 0; r.body.updateMassProperties(); r.netT = performance.now(); }
}
// the story together: the same chapter, the same world (seeded), everyone's progress shared
async function startStoryOnline({ mode, seed, roster, who }) {
  const ch = clamp(parseInt(String(mode).slice(6)) || 1, 1, 7); loadExtras(); sfx.unlock(); show('ov', false);
  if (flow.state !== 'menu') cleanupRound();
  flow.local2 = false; flow.nLocal = 1; show('menu', false); toast(SS('Loading the story…', 'بحمّل القصة…'), 60);
  try { await loadStoryPacks(ch, (f) => toast(SS('Loading the story… ', 'بحمّل القصة… ') + Math.round(f * 100) + '%', 60)); } catch (e) { toast(SS('The story could not load', 'القصة ما اتحمّلتش'), 3); afterOnline(); return; }
  const w = (pe, k) => (who && who[pe] && who[pe][k]) ?? null;
  const players = roster.map((pe) => pe === net.myPeer ? { name: save.name, equip: { ...save.equip }, isPlayer: true, peer: pe } : { name: cleanName(w(pe, 'n')) || nameOf(pe), equip: { ...(w(pe, 'eq') || equipOf(pe)) }, isPlayer: false, isRemote: true, peer: pe });
  story.chapter = ch; story.online = true; story.netSend = (k, d) => net.room?.emit('sv', { k, ...d }).catch(() => {});
  flow.show = { choice: 'story', players, rounds: [{ m: 'story', q: 0 }], coins: 0, online: true, storyOnline: true }; flow.round = 0;
  net.round = seed; const orig = Math.random; Math.random = mulberry(seed); try { startRound(); } finally { Math.random = orig; }
  for (const r of G.runners) if (r.part?.isRemote) { r.isRemote = true; r.peer = r.part.peer; r.body.type = CANNON.Body.KINEMATIC; r.body.mass = 0; r.body.updateMassProperties(); r.netT = performance.now(); }
  show('intro', false); beginPlay(); flow.state = 'play'; $('big').hidden = true; toast('', 0.01); net.sendT = 0; sendMe(G.player, 0);
}
net.hooks.sv = (d) => { if (flow.show?.storyOnline && G.modeObj?.id === 'story') story.applyNet(d); };
// the other players' Bolts follow what their pages say
function netDrive(dt) {
  const now = performance.now();
  for (const r of G.runners) {
    if (!r.isRemote || r.out) continue;
    const s = stateOf(r.peer), here = net.peers.some((p) => p.peer === r.peer);
    if (!here || !s) { if (now - r.netT > 4000 && !flow.done && !flow.show.storyOnline && !flow.show.homeOnline) G.eliminate(r); continue; }
    // where they are NOW: their last message + the real delay (measured) + the time since it arrived, with gravity in the air
    r.netT = now; const b = r.body, k = 1 - Math.exp(-26 * dt), age = Math.min(0.45, Math.max(0, (Date.now() - s.at) / 1000) + s.lag + 1 / 60);
    const air = !s.gr, tx = s.p[0] + s.v[0] * age, tz = s.p[2] + s.v[2] * age, ty = air ? Math.max(s.p[1] - 6, s.p[1] + s.v[1] * age - 15 * age * age) : s.p[1];
    if (Math.hypot(tx - b.position.x, ty - b.position.y, tz - b.position.z) > 6) b.position.set(tx, ty, tz);
    else b.position.set(b.position.x + (tx - b.position.x) * k, b.position.y + (ty - b.position.y) * k, b.position.z + (tz - b.position.z) * k);
    b.velocity.set(s.v[0], s.v[1], s.v[2]); r.facing = s.f; if (s.s === 'dive' || s.s === 'run' || s.s === 'getup') r.state = s.s;
    const sp = Math.hypot(s.v[0], s.v[2]);
    if (s.em && s.em !== r.lastEm) { r.lastEm = s.em; r.emote(String(s.em).split(':')[0]); } // their emote (only ids from our own list play)
    if (!r.emo) r.play(s.s === 'dive' ? 'Jump_Idle' : !s.gr ? 'Jump_Idle' : sp > 1.2 ? 'Run' : 'Idle');
    if (s.fin && !r.finished) { r.ft = s.ft ?? flow.roundT; G.finish(r); }
    if (s.out && !r.out) { r.ot = s.ot ?? flow.roundT; G.eliminate(r); }
  }
}
// a game picked in the room's home: the house turns into it on every page, then it starts
net.hooks.start = (o) => {
  if (o.mode !== 'home' && flow.show?.homeOnline && G.modeObj?.id === 'home' && !G.modeObj.morph) { show('ov', false); toast(t('Your home turns into: {x}!', { x: (ONLINE_MODES.find(([id]) => id === o.mode) || [0, MODES[o.mode]?.name || ''])[1] }), 2.4); G.modeObj.transform(() => startOnline(o)); }
  else startOnline(o);
};
// the host's home, sent to the friends: wall, floor and the furniture (a short list of numbers)
net.hooks.homeLayout = () => { const h = save.home || {}; return { w: h.wall | 0, f: h.floor | 0, it: Array.isArray(h.items) ? h.items.slice(0, 80).map((i) => [i.n, +(+i.x).toFixed(2), +(+i.z).toFixed(2), +(+i.r || 0).toFixed(2), i.y == null ? null : +(+i.y).toFixed(2)]) : null }; };
// what a friend's page gets is checked before use: known furniture only (the home checks the names), inside the room
function cleanLayout(hm) {
  if (!hm || typeof hm !== 'object') return { wall: 0, floor: 0, items: null };
  const it = Array.isArray(hm.it) ? hm.it.slice(0, 80).filter((a) => Array.isArray(a) && typeof a[0] === 'string') : null;
  return { wall: Math.abs(hm.w | 0) % 64, floor: Math.abs(hm.f | 0) % 64, items: it && it.map(([n, x, z, r, y]) => ({ n: String(n).slice(0, 40), x: clamp(+x || 0, -6.8, 6.8), z: clamp(+z || 0, -5.8, 5.8), r: +r || 0, y: y == null ? null : clamp(+y || 0, 0, 3) })) };
}
// the room's waiting place is the host's home: everyone walks round in it, the host picks the game there
async function startHomeOnline({ seed, roster, who, hm }) {
  loadExtras(); sfx.unlock(); show('ov', false);
  try { await loadPack('furniture-kit'); await need(HOME_MODELS); } catch (e) { toast(t('Your home could not load. Open the game from its published link'), 4); return; }
  if (!net.room) return;
  if (flow.state !== 'menu') cleanupRound();
  flow.local2 = false; flow.nLocal = 1; flow.fromHome = false; show('menu', false); show('pause', false); show('result', false);
  const w = (pe, k) => (who && who[pe] && who[pe][k]) ?? null;
  const players = roster.map((pe) => pe === net.myPeer ? { name: save.name, equip: { ...save.equip }, isPlayer: true, peer: pe } : { name: cleanName(w(pe, 'n')) || nameOf(pe), equip: { ...(w(pe, 'eq') || equipOf(pe)) }, isPlayer: false, isRemote: true, peer: pe });
  homeMode.netLayout = isHost() ? null : cleanLayout(hm);
  flow.show = { choice: 'home', players, rounds: [{ m: 'home', q: 0 }], coins: 0, online: true, homeOnline: true }; flow.round = 0;
  net.round = seed;
  const orig = Math.random; Math.random = mulberry(seed); try { startRound(); } finally { Math.random = orig; }
  homeMode.roomCode = net.code.toUpperCase(); net.inHome = true; net.homeRoster = [...roster].sort().join();
  for (const r of G.runners) if (r.part?.isRemote) { r.isRemote = true; r.peer = r.part.peer; r.body.type = CANNON.Body.KINEMATIC; r.body.mass = 0; r.body.updateMassProperties(); r.netT = performance.now(); }
  show('intro', false); beginPlay(); flow.state = 'play'; $('big').hidden = true; net.sendT = 0; sendMe(G.player, 0);
  setTimeout(() => { if (flow.show?.homeOnline) toast(isHost() ? (roster.length > 1 ? t('Your friends are in your home! Tap Games to pick what you play') : t('Your friends come in with the code {c}', { c: homeMode.roomCode })) : t('You are in your friend\'s home! The room owner picks the game'), 3.5); }, 1400);
}
net.hooks.back = () => { if (flow.show?.online) { toMenu(); backToRoom(); } };
function afterOnline() { story.online = false; story.netSend = null; toMenu(); if (net.auto) leaveRoom(); else { backToRoom(); if (isHost()) setTimeout(startHome, 700); } }
G.afterOnline = afterOnline;
function openStory() {
  sfx.click(); const s = storyState();
  $('ovTitle').textContent = SS('Story: Bolt and the Lightning Crystal', 'القصة: بولت وبلّورة البرق');
  $('ovBody').innerHTML = `<p class="stHint">${SS('Your ship broke and the darkness took the worlds. Clean each world, find the 7 crystal pieces.', 'سفينتك اتكسرت والظلام سيطر على العوالم. نضّف كل عالم ولاقي قطع البلّورة السبعة.')} ${flow.local2 ? '👥 ' + SS('Friends play with you!', 'أصحابك بيلعبوا معاك!') : ''}</p><div class="stChs">${STORY_CHAPTERS.map((c) => { const open = c.n <= s.ch && storyHas(c.n), done = s.cleared.includes(c.n); return `<button class="stCh ${open ? '' : 'lock'} ${done ? 'done' : ''}" data-ch="${c.n}" ${open ? '' : 'disabled'}><i>${open ? c.icon : '🔒'}</i><b>${c.n}. ${c.name}</b><span>${done ? '✅ ' + SS('Done', 'خلص') : open ? SS('Play', 'العب') : storyHas(c.n) ? SS('Locked', 'مقفول') : SS('Coming soon', 'قريب')}</span></button>`; }).join('')}</div>`;
  $('ovBody').querySelectorAll('[data-ch]').forEach((b) => b.addEventListener('click', () => enterStory(+b.dataset.ch)));
  show('ov', true);
}
$('storyBtn')?.addEventListener('click', openStory);
$('onlineBtn')?.addEventListener('click', openOnline); if ($('onlineBtn')) $('onlineBtn').querySelector('span').textContent = SS('Online', 'أونلاين');
function worldPanel(title, items, onPick) {
  $('ovTitle').textContent = title;
  $('ovBody').innerHTML = `<div class="wlist">${items.map((it) => `<button class="witem" data-id="${esc(it.id)}"><span class="wimg" data-m="${it.model || ''}"></span><b>${esc(it.name)}</b><span>${esc(it.sub || '')}</span>${it.price ? `<em>${icon('coin')}${it.price.toLocaleString('en')}</em>` : ''}</button>`).join('')}</div>`;
  show('ov', true);
  $('ovBody').querySelectorAll('[data-id]').forEach((b) => b.addEventListener('click', () => { sfx.click(); onPick(b.dataset.id); }));
  // little pictures of each item, drawn one by one
  (async () => { for (const el of $('ovBody').querySelectorAll('[data-m]')) { const m = el.dataset.m; if (!m) continue; await need([m.slice(2)]); const u = thumbOf(m); if (u) el.style.backgroundImage = `url(${u})`; await new Promise(requestAnimationFrame); if ($('ov').hidden) break; } })();
}
const thumbCache = {};
function thumbOf(name) {
  if (thumbCache[name]) return thumbCache[name]; if (!M[name]) return null;
  const size = 96, rt = thumbOf.rt || (thumbOf.rt = new THREE.WebGLRenderTarget(size, size, { samples: 4 })), ts = thumbOf.sc || (thumbOf.sc = (() => { const s = new THREE.Scene(); s.add(new THREE.HemisphereLight(0xffffff, 0x8899bb, 2.6)); const d = new THREE.DirectionalLight(0xffffff, 2); d.position.set(2, 3, 4); s.add(d); return s; })());
  const o = M[name].scene.clone(); ts.add(o); const b = new THREE.Box3().setFromObject(o), c = b.getCenter(V()), r = b.getSize(V()).length() || 1;
  const cam = new THREE.PerspectiveCamera(30, 1, 0.01, 100); cam.position.set(c.x + r * 0.9, c.y + r * 0.7, c.z + r * 1.5); cam.lookAt(c);
  renderer.setRenderTarget(rt); renderer.setClearColor(0x000000, 0); renderer.clear(); renderer.render(ts, cam);
  const px = new Uint8Array(size * size * 4); renderer.readRenderTargetPixels(rt, 0, 0, size, size, px); renderer.setRenderTarget(null); ts.remove(o);
  const cv = document.createElement('canvas'); cv.width = cv.height = size; const cx = cv.getContext('2d'), img = cx.createImageData(size, size);
  for (let y = 0; y < size; y++) img.data.set(px.subarray((size - 1 - y) * size * 4, (size - y) * size * 4), y * size * 4);
  cx.putImageData(img, 0, 0); return (thumbCache[name] = cv.toDataURL());
}
function worldClothes() {
  const list = ITEMS.filter((i) => i.slot !== 'bat' && i.slot !== 'pet' && !i.hidden && !i.secret && !i.rare);
  worldPanel(t('Clothes shop'), list.map((i) => ({ id: i.id, name: i.name, sub: save.owned.includes(i.id) ? t('Owned') : '', price: save.owned.includes(i.id) ? 0 : i.price, model: null })), (id) => {
    const it = ITEM[id]; if (!save.owned.includes(id)) { if (save.coins < it.price) return toast(t('Need {n} more', { n: it.price - save.coins })); save.coins -= it.price; save.owned.push(id); sfx.coin(); }
    save.equip[it.slot] = id; persist2(); if (G.player) dress(G.player.model, save.equip, { bat: false }); toast(t('You bought {x}', { x: it.name }), 1.5);
  });
}
// between Show rounds: everyone stands on one big box split into squares (one per player).
// The qualified ones celebrate; behind each loser a crate slides out and shoves them into the sea.
const cer = { g: null, t: 0, list: [], done: null };
// After the final round the winner stays alone on the box and a golden crown floats down onto their head.
function ceremony(qualified, done, final) {
  const keep = new Set(qualified), rs = G.runners.filter((r) => !r.out || keep.has(r));
  const all = rs.length ? rs : G.runners, n = all.length, cols = Math.min(6, n), rows = Math.ceil(n / cols);
  const g = new THREE.Group(); g.position.set(0, -34, -320); scene.add(g); cer.g = g; cer.t = 0; cer.done = done; cer.list = []; cer.final = !!final && keep.size > 0; cer.end = cer.final ? 7 : 4.2; cer.boom = 0;
  if (G.level) G.level.root.visible = false; for (const r of G.runners) { r.root.visible = false; if (r.pet) r.pet.o.visible = false; }
  const cells = []; for (let i = 0; i < n; i++) { const c = i % cols, w = Math.floor(i / cols); cells.push({ x: (c - (cols - 1) / 2) * 2.2, z: (w - (rows - 1) / 2) * 2.4 }); }
  const { meshes } = instanced('Cube_Grass_Single', cells.map((c) => ({ x: c.x, y: -1, z: c.z, s: 1.05 })), g);
  const pal = [0xffd23f, 0x7fb8ff, 0xff7ab8, 0x5fe0b0];
  meshes.forEach((m) => { cells.forEach((c, i) => m.setColorAt(i, new THREE.Color(pal[i % 4]))); m.instanceColor.needsUpdate = true; });
  all.forEach((r, i) => {
    const bd = makeBody(r.equip || {}), o = bd.model; o.position.set(cells[i].x, 0, cells[i].z); g.add(o);
    dress(o, r.equip || {}, { bat: false }); const rg = rig(o, bd.clips); playOn(rg, 'Idle');
    const win = keep.has(r), crate = win ? null : place('Cube_Crate', cells[i].x, 0.6, cells[i].z - 2.4, 1.1, 0, g);
    const e = { o, rg, win, crate, x: cells[i].x, z: cells[i].z, vy: 0, fell: false, me: r.isPlayer, delay: 1.1 + Math.random() * 0.6, equip: r.equip || {} };
    if (cer.final && win) {
      // the top of the head: from the head bone (a skinned model's box is not reliable), a little above it
      o.updateMatrixWorld(true); let hb = null; o.traverse((b) => { if (!hb && b.isBone && /head/i.test(b.name)) hb = b; });
      e.top = hb ? clamp(hb.getWorldPosition(V()).y - g.position.y + 0.42, 1.2, 3) : 1.9;
      e.crown = M['acc/Crown'] ? place('acc/Crown', e.x, e.top + 6, e.z, 1, 0, g) : (() => { // a simple gold crown if the model is missing
        const c = new THREE.Group(), gold = new THREE.MeshStandardMaterial({ color: 0xffc83d, metalness: 0.6, roughness: 0.3, emissive: 0x6a4500 });
        c.add(new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.27, 0.22, 20, 1, true), gold));
        for (let k = 0; k < 5; k++) { const sp = new THREE.Mesh(new THREE.ConeGeometry(0.07, 0.2, 8), gold), a = (k / 5) * PI * 2; sp.position.set(Math.cos(a) * 0.28, 0.2, Math.sin(a) * 0.28); c.add(sp); }
        c.position.set(e.x, e.top + 6, e.z); g.add(c); return c; })();
      const bb = new THREE.Box3().setFromObject(e.crown), w = Math.max(0.01, bb.max.x - bb.min.x); e.crown.scale.multiplyScalar(0.62 / w);
      e.crown.traverse((m) => { if (m.isMesh) { m.material = m.material.clone(); m.material.emissive?.set(0x8a5a00); m.material.emissiveIntensity = 0.8; } });
    }
    cer.list.push(e);
  });
  for (const id of ['hud', 'big', 'banner', 'keys', 'touch', 'touch2', 'touch3', 'touch4', 'xhair']) show(id, false);
  flow.state = 'ceremony';
}
function updateCeremony(dt) {
  cer.t += dt; const g = cer.g;
  for (const c of cer.list) {
    c.rg.mixer.update(dt);
    if (c.win && c.crown) { // the final: the crown floats down, spinning, and lands on the winner's head
      const k = clamp((cer.t - 2.2) / 1.5, 0, 1), e = 1 - Math.pow(1 - k, 3);
      if (!c.crowned) { c.crown.position.y = c.top + 6 - e * 5.95; c.crown.rotation.y += dt * (6 - e * 4.5); if (cer.t > 1.0 && !c.look) { c.look = true; playOn(c.rg, 'Idle'); } }
      if (k >= 1 && !c.crowned) {
        c.crowned = true; c.crT = cer.t; c.crown.parent?.remove(c.crown); dress(c.o, { ...c.equip, head: 'h-crown' }, { bat: false });
        playOn(c.rg, 'Dance'); sfx.win(); G.shake = 0.35;
        fx.confetti(V(g.position.x + c.x, g.position.y + c.top + 1.5, g.position.z + c.z), 220);
        fx.burst(V(g.position.x + c.x, g.position.y + c.top, g.position.z + c.z), 0xffd23f, 40, 9, 1.4);
      }
      // fireworks round the box once the crown is on
      // the crowned winner does their victory move (yours from the Profile)
      if (c.crowned) { const id = c.me ? victoryMove() : 'dance', d = EMOTE[id].dur, o = emotePose(id, (cer.t - c.crT) % (d + 0.4), d); c.o.position.y = o.dy; c.o.rotation.set(o.rx, o.ry, o.rz); }
      if (c.crowned && cer.t < cer.end - 0.8) { cer.boom -= dt; if (cer.boom <= 0) { cer.boom = rand(0.22, 0.45); fx.burst(V(g.position.x + c.x + rand(-5, 5), g.position.y + rand(3, 7), g.position.z + c.z + rand(-4, -1)), pick([0xffd23f, 0xff4f9a, 0x36e0a8, 0x7fb8ff, 0xb07cff]), 26, 7, 1.2); if (Math.random() < 0.5) sfx.star(); } }
      continue;
    }
    if (c.win) { if (cer.t > 1.6 && !c.cheer) { c.cheer = true; c.emo = c.me ? victoryMove() : pick(['hop', 'dance', 'spin', 'yes']); playOn(c.rg, pick(['Wave', 'Yes', 'Dance'])); } if (c.emo) { const d = EMOTE[c.emo].dur, o = emotePose(c.emo, (cer.t - 1.6) % (d + 0.5), d); c.o.position.y = o.dy; c.o.rotation.set(o.rx, o.ry, o.rz); } continue; }
    const k = cer.t - c.delay;
    if (k > 0 && c.crate) { c.crate.position.z = Math.min(c.z - 0.6, c.crate.position.z + dt * 9); }
    if (k > 0.2) {
      if (!c.hit) { c.hit = true; playOn(c.rg, 'HitReact', 0.05); if (c.me) sfx.hit(); }
      c.o.position.z += dt * 5; c.o.rotation.x += dt * 4;
      if (c.o.position.z > c.z + 1.1) { c.vy -= 22 * dt; c.o.position.y += c.vy * dt; }
      if (!c.fell && c.o.position.y < -6) { c.fell = true; fx.burst(V(g.position.x + c.x, g.position.y - 6, g.position.z + c.o.position.z), 0x9fdcff, 16, 6); sfx.land(); }
    }
  }
  const span = Math.max(6, cer.list.length * 0.9); camera.position.set(g.position.x, g.position.y + span * 0.75, g.position.z + span * 1.05); camera.lookAt(g.position.x, g.position.y - 0.5, g.position.z + 0.6);
  // the final: the camera slides in close to the winner as the crown comes down
  const king = cer.final && cer.list.find((c) => c.crown);
  if (king) {
    const k = clamp((cer.t - 1.7) / 1.4, 0, 1), e = k * k * (3 - 2 * k), x = g.position.x + king.x, z = g.position.z + king.z, y = g.position.y + king.top;
    camera.position.lerp(V(x + Math.sin(cer.t * 0.4) * 0.8, y + 0.4, z + 3.6), e);
    const lk = V(g.position.x, g.position.y - 0.5, g.position.z + 0.6).lerp(V(x, y - 0.35 + (king.crowned ? 0 : Math.max(0, king.crown.position.y - king.top) * 0.25), z), e); camera.lookAt(lk);
  }
  if (cer.t > cer.end) { scene.remove(g); cer.g = null; if (G.level) G.level.root.visible = true; for (const r of G.runners) r.root.visible = !r.out; flow.state = 'result'; const d = cer.done; cer.done = null; d?.(); }
}
function showResult(won, last, qualified, earned) {
  if (!G.modeObj) return;
  flow.state = 'result';
  const md = G.modeObj;
  const crown = won && last && flow.show.rounds.length > 1;
  $('rTitle').textContent = crown ? t('You won the crown!') : won ? (last ? t('You won!') : t('Qualified!')) : flow.show?.online ? SS('You lost', 'خسرت') : t('Out this time');
  $('rTitle').className = won ? 'win' : 'lose';
  $('rSub').textContent = md.resultText ? md.resultText() : md.teams ? t('{x} team won with {n} tiles', { x: t({ red: 'Red', blue: 'Blue', green: 'Green', yellow: 'Yellow' }[flow.winTeam]), n: md.hud()[flow.winTeam] }) : md.team ? t('{x} team won {a} - {b}', { x: flow.winTeam === 'red' ? t('Red') : t('Blue'), a: md.hud().red, b: md.hud().blue }) : t('{n} of {m} qualified', { n: qualified.length, m: G.runners.length });
  $('rList').innerHTML = qualified.slice(0, 10).map((r) => `<span class="${r.isPlayer ? 'me' : ''}"><img alt="" src="${THUMB.portrait(r.part.equip)}">${r.isPlayer ? t('You') : r.name}</span>`).join('');
  if (flow.show?.online) { const w = flow.onlineWinner; $('rSub').textContent = w ? (w.isPlayer ? SS('You won! 🏆', 'إنت كسبت! 🏆') : SS('You lost. ', 'إنت خسرت. ') + w.name + SS(' won!', ' كسب!')) : SS('Nobody won this time', 'محدش كسب المرة دي'); }
  $('rCoins').textContent = earned;
  { const s = flow.stars, el = $('rStars'); el.hidden = !s || !won; if (s && won) el.innerHTML = [0, 1, 2].map((i) => `<i class="${i < s.n ? 'on' : ''}" style="animation-delay:${0.25 + i * 0.22}s">★</i>`).join('') + (s.nb ? `<b>${t('New best!')}</b>` : ''); }
  { const rk = flow.rank, el = $('rRank'); el.hidden = !rk || (!rk.gain && !rk.why); el.classList.remove('up');
    if (rk && !rk.gain && rk.why) el.innerHTML = `<small>${rk.why === 'room' ? t('Rank points only come from normal matches, not from rooms with friends') : t('Rank points only come from normal matches, not from maps players made')}</small>`;
    if (rk && rk.gain) { const a = rankOf(rk.before), b = rankOf(rk.before + rk.gain);
      el.innerHTML = `${rankBadge(b.rp, true)}<div class="rb" style="--rc:${b.col}"><i style="width:${(rk.up ? 0 : a.frac) * 100}%"></i></div><small>+${rk.gain} ${t('rank points')}${b.next ? ' · ' + t('{n} more for {x}', { n: b.next.at - b.rp, x: b.next.icon + ' ' + b.next.name() }) : ''}</small>`;
      requestAnimationFrame(() => requestAnimationFrame(() => { const i = el.querySelector('i'); if (i) i.style.width = (b.frac * 100) + '%'; }));
      if (rk.up) { el.classList.add('up'); setTimeout(() => { toast(t('New rank: {x}!', { x: b.icon + ' ' + b.name() }), 3); sfx.star(); }, 900); } } }
  $('rNext').textContent = won && !last ? t('Next round') : t('Play again');
  $('rNext').dataset.next = won && !last ? 'next' : 'again';
  $('rMenu').textContent = flow.fromHome ? t('Back home') : t('Menu');
  show('result', true); show('hud', false); show('xhair', false); sfx.music('menu');
  if (crown || (won && last)) { sfx.win(); fx.confetti(V(G.player.pos.x, G.player.pos.y + 2, G.player.pos.z), 200); }
}
$('rNext').addEventListener('click', () => {
  sfx.click();
  if ($('rNext').dataset.next === 'next') { flow.round++; voteNext(() => startRound()); }
  else { const c = flow.show.choice; cleanupRound(); show('result', false); if (flow.fromHome) playFromHome(flow.homeChoice); else if (c === 'custom') openBuild(); else startMatchmaking(c); }
});
// ---------------------------------------------------------------- vote for the next game (between Show rounds)
// three games from that round's list; you tap one, the others vote too; most votes wins (a tie: one of them)
function voteNext(done) {
  const rd = flow.show.rounds[flow.round], played = flow.show.played || [];
  if (!rd?.pool || flow.show.online || flow.local2 || save.vote === false) return done();
  let opts = rd.pool.filter((id) => MODES[id] && !played.includes(id) && id !== rd.m);
  opts = [rd.m, ...opts.sort(() => Math.random() - 0.5)].slice(0, 3).sort(() => Math.random() - 0.5);
  if (opts.length < 2) return done();
  for (const id of opts) MODES[id]?.preload?.().catch(() => {});
  const voters = flow.show.players.filter((p) => !p.out), me = voters.find((p) => p.isPlayer);
  const V2 = { t: 0, t0: performance.now(), T: 7, mine: null, votes: opts.map(() => []), done, opts, bots: voters.filter((p) => !p.isPlayer).map((p) => ({ p, at: rand(0.8, 5.5), k: Math.random() < 0.35 ? 0 : Math.floor(Math.random() * opts.length) })), over: false };
  flow.vote = V2; flow.state = 'vote'; show('result', false); show('hud', false);
  const el = $('vote');
  el.innerHTML = `<div class="vbox"><b class="rt">${t('Vote for the next game!')}</b><div class="vcards">${opts.map((id, i) => { const m = MODES[id], im = THUMB['mode:' + id];
    return `<button class="vcard vk-${m.kind === 'race' ? 'race' : m.team ? 'team' : 'surv'}" data-v="${i}">${im ? `<img alt="" src="${im}">` : `<span class="ic">${icon(m.icon || 'play')}</span>`}<b>${m.name}</b><small>${m.kind === 'race' ? t('Race') : m.team ? t('Team game') : t('Survival')}</small><span class="vv"></span></button>`; }).join('')}</div><div class="vbar"><i></i></div><span class="rp">${t('{n} players voting', { n: voters.length })}</span></div>`;
  el.querySelectorAll('[data-v]').forEach((b) => b.addEventListener('click', () => { if (V2.over || !me) return; V2.mine = +b.dataset.v; V2.mineAt = V2.t; sfx.click();
    // friends follow you: your squad mates, and some of the players who haven't voted yet
    for (const q of V2.bots) if (V2.t < q.at && ((flow.show.squad && q.p.sq === me.sq) || Math.random() < 0.3)) q.k = V2.mine; drawVotes(); if (V2.t < V2.T - 1.6) V2.T = Math.max(V2.t + 1.6, Math.min(V2.T, V2.t + 3)); }));
  show('vote', true); drawVotes(); sfx.beep?.();
}
function drawVotes() {
  const V2 = flow.vote; if (!V2) return; const el = $('vote');
  // the votes in the order they came in (so new faces are only added at the end of a card, nothing is redrawn)
  const ev = V2.bots.filter((b) => V2.t >= b.at).map((b) => ({ at: b.at, k: b.k, p: b.p }));
  if (V2.mine != null) ev.push({ at: V2.mineAt, k: V2.mine, p: flow.show.players.find((p) => p.isPlayer) });
  ev.sort((x, y) => x.at - y.at);
  V2.votes = V2.opts.map(() => []); for (const e of ev) V2.votes[e.k].push(e.p);
  el.querySelectorAll('[data-v]').forEach((c, i) => {
    c.classList.toggle('mine', V2.mine === i);
    const list = V2.votes[i], had = c._v || [], vv = c.querySelector('.vv');
    const same = had.length <= list.length && had.every((p, j) => p === list[j]);
    const face = (p) => `<img alt="" src="${(p.pic ||= THUMB.portrait ? THUMB.portrait(p.equip) : '')}"${p.isPlayer ? ' class="me"' : ''}>`;
    if (!same) vv.innerHTML = list.slice(0, 12).map(face).join('');
    else if (list.length > had.length) vv.insertAdjacentHTML('beforeend', list.slice(had.length, 12).map(face).join(''));
    let more = vv.querySelector('em'); if (list.length > 12) { if (!more) { more = document.createElement('em'); vv.appendChild(more); } more.textContent = '+' + (list.length - 12); } else more?.remove();
    c._v = list.slice(0, 12);
  });
  const i = el.querySelector('.vbar i'); if (i) i.style.width = (100 * (1 - V2.t / V2.T)) + '%';
}
function updateVote(dt) {
  const V2 = flow.vote; if (!V2) return; const was = V2.votes.flat().length; V2.t = (performance.now() - V2.t0) / 1000; // real time, so a slow phone doesn't stretch the vote
  if (!V2.over) { const now = V2.bots.filter((b) => V2.t >= b.at).length + (V2.mine != null ? 1 : 0); if (now !== was) sfx.tick(); drawVotes(); }
  if (V2.t >= V2.T && !V2.over) {
    V2.over = true; const best = Math.max(...V2.votes.map((v) => v.length)), tied = V2.opts.map((_, i) => i).filter((i) => V2.votes[i].length === best), w = pick(tied);
    flow.show.rounds[flow.round].m = V2.opts[w]; flow.show.rounds[flow.round].voted = true;
    $('vote').querySelectorAll('[data-v]').forEach((c, i) => c.classList.toggle(i === w ? 'win' : 'lose', true)); sfx.coin();
    if (tied.length > 1) toast(t('A tie! The wheel picked one'), 1.4);
    V2.endT = V2.t + 1.5;
  }
  if (V2.over && V2.t >= V2.endT) { flow.vote = null; show('vote', false); V2.done(); }
}
$('rMenu').addEventListener('click', () => { sfx.click(); backOut(); });
for (const ev of ['pointerdown', 'keydown']) addEventListener(ev, () => sfx.unlock(), { capture: true }); // sound (and music) can only start after a tap or key
function toMenu() {
  if (flow.board) { flow.board = false; exitBoard(); }
  ann.stop(); cleanupRound(); editor.close(); applyTime('day'); sfx.music('menu');
  flow.state = 'menu'; lobby.view = 'play'; lobby.root.visible = true; dive.root.visible = false;
  for (const id of ['hud', 'result', 'pause', 'big', 'mm', 'intro', 'roul', 'bui', 'banner', 'xhair', 'spec']) show(id, false);
  show('menu', true); setTab('play'); refreshMenu();
  const g = lobby.root.position; camPos.set(g.x, g.y + 3, g.z + 9); camLook.set(g.x, g.y + 1.3, g.z);
  if (!save.gift) { save.gift = true; save.coins += 500; persist2(); refreshMenu(); setTimeout(() => toast(t('Starter gift: 500 coins for the shop')), 700); }
  else if (dailyState().can) setTimeout(() => { if (flow.state === 'menu' && !$('menu').hidden && $('ov').hidden && !document.querySelector('.vortex')) openOv('daily'); }, 900); // (not while a game is starting)
}
function togglePause(force) { if (flow.state !== 'play') return; G.paused = force ?? !G.paused; show('pause', G.paused); }
$('hPause').addEventListener('click', () => togglePause(true));
// emotes in a round: B or the smiley button opens the wheel
const emoteOK = () => G.player && !G.player.out && ['play', 'warm', 'result', 'count'].includes(flow.state) && !G.paused;
function openEmotes() { if (!emoteOK()) return; sfx.click(); toggleWheel((id) => { G.player?.emote(id); if (G.player && !flow.show?.online) for (const r of G.runners) if (r !== G.player && !r.isPlayer2 && !r.out && r.pos.distanceTo(G.player.pos) < 9 && Math.random() < 0.25) setTimeout(() => r.emote(pick(EMOTES).id), rand(300, 900)); }); }
$('hEmo').addEventListener('click', openEmotes);
addEventListener('keydown', (e) => { if (e.code === 'KeyB' && !e.repeat) openEmotes(); });
$('pResume').addEventListener('click', () => togglePause(false));
$('pQuit').addEventListener('click', () => { G.paused = false; sfx.click(); if (G.modeObj?.id === 'home') { flow.fromHome = false; flow.homeGuests = null; } if (flow.show?.homeOnline) { net.inHome = false; toMenu(); backToRoom(); return; } backOut(); });
// photo mode: from the pause menu, or P during a round (the game waits while you take the picture)
const photoTarget = () => (G.player && !G.player.out ? G.player : (G.runners || []).find((r) => !r.out));
$('pPhoto').addEventListener('click', () => { const r = photoTarget(); if (!r) return; show('pause', false); openPhoto(r, () => { if (flow.state === 'play' && G.paused) show('pause', true); }); });
addEventListener('keydown', (e) => { if (e.code !== 'KeyP' || e.repeat || photoOn() || flow.state !== 'play' || G.paused || flow.local2 || flow.show?.online || document.activeElement?.tagName === 'INPUT') return; const r = photoTarget(); if (!r) return; G.paused = true; openPhoto(r, () => { G.paused = false; }); });
$('playBtn').addEventListener('click', () => startMatchmaking(flow.choice));
document.addEventListener('visibilitychange', () => {
  if (document.hidden && flow.state === 'play') togglePause(true);
  const v = $('introVid'); if (!v.hidden) { if (document.hidden) v.pause(); else v.play().catch(() => {}); } // a film waits too
});
// the phone's Back button (only in the Android app): close what's open, pause a game, or go back one screen;
// on the main menu a second press leaves the game
onBack(() => {
  const seen = (el) => el && !el.hidden && el.offsetParent !== null;
  if (photoOn()) { closePhoto(); return true; }
  const pop = [...document.querySelectorAll('[data-x]')].reverse().find(seen); if (pop) { pop.click(); return true; }
  if (!$('ov').hidden) { $('ovClose').click(); return true; }
  if (!$('introVid').hidden) { $('introSkip').click(); return true; }
  if (flow.state === 'play') { if (G.paused) $('pResume').click(); else { sfx.click(); togglePause(true); } return true; }
  if (flow.state === 'warm') { endWarm(); return true; }
  if (flow.state === 'mm') { $('mmCancel').click(); return true; }
  if (flow.state === 'result') { $('rMenu').click(); return true; }
  if (flow.state === 'build') { $('bBack').click(); return true; }
  if (flow.state !== 'menu') return true; // the countdown or the flight in: it's over in a moment
  const bb = [...document.querySelectorAll('#vBuild [data-bback]')].find(seen); if (bb) { bb.click(); return true; }
  if ($('vPlay').hidden) { sfx.click(); setTab('play'); return true; }
  return false;
}, () => toast(t('Press Back again to leave the game'), 2));
// in the app, the parts that need claude.ai (online rooms, maps shared by other players) are put away for now
if (APP) {
  $('bCreate').querySelector('span').textContent = t('Build your own Race, Survival or Ball map, then play it from your home');
  const p = $('bCreatePane').querySelector('header p'); if (p) p.textContent = t('Pick a map type to build. Test it yourself, then play it with your friends from your home (Games, My maps).');
}
function banner(text, good) { const b = $('banner'); b.textContent = text; b.className = ''; void b.offsetWidth; b.className = good ? 'good' : 'bad'; b.hidden = false; flow.bannerT = 2.2; G.shake = Math.max(G.shake || 0, 0.22); }
G.banner = banner;
G.faceCam = (f) => { ctl.yaw = f + PI; };

// ---------------------------------------------------------------- HUD
function buildHud() {
  const md = G.modeObj;
  show('hTeam', !!md.team); show('hPlaceBox', !md.team); show('prog', md.kind === 'race');
  const prog = $('prog'); prog.querySelectorAll('i').forEach((x) => x.remove());
  if (md.kind === 'race') G.runners.forEach((r) => { const d = document.createElement('i'); if (r.isPlayer) d.className = 'me'; prog.appendChild(d); r.dot = d; });
  $('hCoins').textContent = 0;
  $('bFire').hidden = !md.bats && !md.charge; $('bFire2').hidden = !md.bats && !md.charge;
  $('bFire').innerHTML = md.bats ? icon('bat') : md.charge ? icon('ball') : icon('fire');
}
$('bStorm').addEventListener('pointerdown', (e) => { e.preventDefault(); e.stopPropagation(); ctl.storm = true; });
// Storm Bolt button: the ring fills as you get angry; it glows when you can transform
function updateStorm() {
  const p = G.player, b = $('bStorm'), on = flow.state === 'play' && !!p && !p.out && !spec.on && G.modeObj && !['training', 'slasher', 'world', 'home'].includes(G.modeObj.id) && !(G.modeObj.id === 'story' && !G.modeObj.zeroOK) && !(G.modeObj.noAbilities && G.modeObj.id !== 'story');
  b.hidden = !on; if (!on) return;
  b.style.setProperty('--p', p.anger.toFixed(3));
  const ready = p.anger >= 1 && p.storm <= 0, ok = ready && p.canStorm();
  b.classList.toggle('on', p.storm > 0); b.classList.toggle('ready', ok); b.classList.toggle('wait', ready && !ok);
  b.title = p.storm > 0 ? t('Storm Bolt is on!') : ok ? t('Press T or tap: Storm Bolt!') : ready ? t('Storm Bolt needs you to be 2nd place or lower') : t('Get hit to fill the storm');
}
for (const [id, who] of [['abilP1', ctl], ['abilP2', ctl2]]) $(id).addEventListener('pointerdown', (e) => { const b = e.target.closest('[data-a]'); if (!b) return; e.preventDefault(); e.stopPropagation(); who[b.dataset.a] = true; });
function updateAbilSplit() {
  const on = flow.local2 && flow.state === 'play' && !!G.player2 && abilitiesOn();
  for (const [id, r] of [['abilP1', G.player], ['abilP2', G.player2]]) { if (flow.nLocal > 2) { $(id).hidden = true; continue; }
    const el = $(id); el.hidden = !on || !r; if (el.hidden) continue;
    const ab = el.querySelector('[data-a="ab"]'), ult = el.querySelector('[data-a="ult"]');
    const sb = $(id === 'abilP1' ? 'bStormT1' : 'bStormT2'); sb.style.opacity = r.storm > 0 || (r.anger >= 1 && r.canStorm()) ? 1 : 0.45; sb.style.outline = r.storm > 0 ? '4px solid #ffd23f' : '';
    ab.style.setProperty('--cd', (r.abCd || 0) > 0 ? Math.min(1, r.abCd / 9) : 0); ult.style.setProperty('--p', r.ultCharge || 0); ult.classList.toggle('ready', (r.ultCharge || 0) >= 1);
  }
}
function updateAbil() {
  const p = G.player, on = flow.state === 'play' && !!p && !p.out && !spec.on && abilitiesOn(); $('abil').hidden = !on; if (!on) return;
  const kit = abilityText(p.kk?.id); $('bAb').title = kit.ab; $('bUlt').title = kit.ult;
  $('bAb').style.setProperty('--cd', (p.abCd || 0) > 0 ? Math.min(1, p.abCd / 9) : 0); $('bUlt').style.setProperty('--p', p.ultCharge || 0); $('bUlt').classList.toggle('ready', (p.ultCharge || 0) >= 1);
}
for (const [id, k] of [['bAb', 'ab'], ['bUlt', 'ult']]) $(id).addEventListener('pointerdown', (e) => { e.preventDefault(); e.stopPropagation(); ctl[k] = true; });
function updateFlagHud() {
  const md = G.modeObj, el = $('flagHud'); el.hidden = !(md && md.flagInfo && flow.state === 'play'); if (el.hidden) return;
  const i = md.flagInfo(), txt = (k, who) => { const s = i[k]; return `<span class="${k}">${who} · ${s.state === 'home' ? t('at base') : s.state === 'carried' ? t('stolen by {x}', { x: s.by }) : t('dropped!')}</span>`; };
  const html = txt('red', t('Red flag')) + txt('blue', t('Blue flag'));
  if (el.dataset.h !== html) { el.dataset.h = html; el.innerHTML = html; }
}
function updateHud() {
  updateFlagHud();
  updateAbil(); updateAbilSplit(); updateStorm();
  if (flow.local2 && G.player2) { // small name tags in each half
    const md2 = G.modeObj, place = (r) => { if (r.out) return t('Out'); if (md2.kind === 'race' && md2.progress) { const o = G.runners.filter((x) => !x.out).sort((a, b) => (a.finished && b.finished ? a.place - b.place : a.finished ? -1 : b.finished ? 1 : md2.progress(b) - md2.progress(a))); return '#' + (o.indexOf(r) + 1); } return t('In'); };
    for (let k = 0; k < 4; k++) { const lr = G.locals[k]; $('tagP' + (k + 1)).textContent = lr && k < flow.nLocal ? t('Player ' + (k + 1)) + ' · ' + place(lr) : ''; }
  }
  const md = G.modeObj, p = G.player; if (!md || !p) return;
  if (md.team && md.teams) { const h = md.hud(), col = { red: '#ff5a6e', blue: '#6fb0ff', green: '#4be37a', yellow: '#ffd23f' }; $('hRed').innerHTML = md.teams.slice(0, 2).map((k) => `<span style="color:${col[k]}">${h[k]}</span>`).join(' '); $('hBlue').innerHTML = md.teams.slice(2).map((k) => `<span style="color:${col[k]}">${h[k]}</span>`).join(' '); $('hTime').textContent = Math.max(0, Math.ceil(h.time)); }
  else if (md.team) { const h = md.hud(); $('hRed').textContent = h.red; $('hBlue').textContent = h.blue; $('hTime').textContent = Math.max(0, Math.ceil(h.time)); }
  else if (md.kind === 'race') {
    const order = [...G.runners].filter((r) => !r.out).sort((a, b) => (a.finished && b.finished ? a.place - b.place : a.finished ? -1 : b.finished ? 1 : (md.progress(b) - md.progress(a))));
    $('hPlace').textContent = `${order.indexOf(p) + 1}/${order.length}`; $('hPlaceLbl').textContent = md.laps ? t('Place · lap {n}/{m}', { n: Math.min(md.laps, (p.lap || 0) + 1), m: md.laps }) : t('Place · top {n} qualify', { n: flow.q });
    for (const r of G.runners) if (r.dot) r.dot.style.right = (md.progress(r) * 100) + '%';
    const qe = $('hQual'); qe.hidden = !flow.q;
    if (flow.q) { const n = Math.min(flow.finishedCount, flow.q), html = `<small>${t('Qualified so far')}</small>${n}/${flow.q}`; if (qe.dataset.h !== html) { qe.dataset.h = html; qe.innerHTML = html; } qe.classList.toggle('hot', !p.finished && flow.q - n <= 2); }
  } else {
    $('hQual').hidden = true;
    if (md.hudInfo) { const h = md.hudInfo(); $('hPlace').textContent = h.value; $('hPlaceLbl').textContent = h.label; } else {
    const left = G.runners.filter((r) => !r.out).length;
    $('hPlace').textContent = left; $('hPlaceLbl').textContent = md.time != null ? t('Left · {n}s', { n: Math.max(0, Math.ceil(md.time)) }) : t('Left'); }
  }
  const w = p.weapon;
  show('wChip', !!w);
  if (w) { $('wName').textContent = WEAPONS[w.id].name; $('wAmmo').textContent = '×' + w.ammo; }
  if (!md.bats && !md.charge && IS_TOUCH) { $('bFire').hidden = !w; $('bFire2').hidden = !G.player2?.weapon; }
  if (!w && lockMark) lockMark.visible = false;
}

// ---------------------------------------------------------------- watching the others
// once you have finished a race (and wait for the rest to qualify), the camera follows someone still running.
// ◀ ▶ (or the arrow keys, A D) switch who you watch
const spec = { on: false, r: null, t: 0 };
function specPick(d) {
  const l = G.runners.filter((r) => !r.out && !r.finished && r !== G.player);
  if (!l.length) { spec.r = null; return; }
  const i = l.indexOf(spec.r);
  if (i < 0 || !d) { const md = G.modeObj; if (md?.progress) l.sort((a, b) => md.progress(b) - md.progress(a)); spec.r = i < 0 ? l[0] : spec.r; }
  else spec.r = l[(i + d + l.length) % l.length];
  $('specName').textContent = spec.r.name;
}
function updateSpec(dt) {
  const p = G.player, want = flow.state === 'play' && !flow.local2 && !!p && p.finished && !p.out && !flow.done && !flow.cine;
  if (!want) { if (spec.on) { spec.on = false; spec.r = null; show('spec', false); } spec.t = 0; return; }
  spec.t += dt; if (spec.t < 2.4) return; // first a moment to see yourself cross the line
  if (!spec.on) { spec.on = true; spec.r = null; $('specLbl').textContent = t('Watching'); show('touch', false); show('keys', false); }
  if (!spec.r || spec.r.out || spec.r.finished) specPick(0);
  show('spec', !!spec.r);
}
$('specPrev').addEventListener('pointerdown', (e) => { e.preventDefault(); e.stopPropagation(); sfx.click(); specPick(-1); });
$('specNext').addEventListener('pointerdown', (e) => { e.preventDefault(); e.stopPropagation(); sfx.click(); specPick(1); });
addEventListener('keydown', (e) => { if (!spec.on || e.repeat) return; if (['ArrowLeft', 'KeyA', 'KeyQ'].includes(e.code)) specPick(-1); else if (['ArrowRight', 'KeyD', 'KeyE'].includes(e.code)) specPick(1); });

// ---------------------------------------------------------------- camera during play
function playCam(dt) {
  const narrow = innerWidth < innerHeight;
  if (G.camShot) { camPos.lerp(G.camShot.pos, 1 - Math.exp(-3 * dt)); camLook.lerp(G.camShot.look, 1 - Math.exp(-4 * dt)); camera.position.copy(camPos); camera.lookAt(camLook); return; }
  let tgt = spec.on && spec.r ? spec.r : G.player;
  if (!tgt || tgt.out) tgt = G.runners.find((r) => !r.out) || tgt;
  if (!tgt) return;
  // watching someone: the camera swings round behind them by itself
  if (spec.on && tgt === spec.r) { let d = (tgt.facing + PI) - ctl.yaw; d = Math.atan2(Math.sin(d), Math.cos(d)); ctl.yaw += d * (1 - Math.exp(-2.2 * dt)); }
  const p = tgt.pos, dist = G.modeObj?.camDist ? G.modeObj.camDist * (narrow ? 1.15 : 1) : narrow ? 4.6 : 3.9;
  G.camFwd = { x: -Math.sin(ctl.yaw), z: -Math.cos(ctl.yaw) };
  const py = Math.max(p.y, (G.level?.killY ?? -20) + 4);
  // over-the-shoulder view while holding a weapon, so the crosshair isn't blocked by your own head
  const aiming = tgt === G.player && !!G.player.weapon && !tgt.out;
  flow.sh = damp(flow.sh || 0, aiming ? 1 : 0, 8, dt);
  const right = V(Math.cos(ctl.yaw), 0, -Math.sin(ctl.yaw)).multiplyScalar(flow.sh * (narrow ? 0.7 : 0.9));
  const h = Math.sin(ctl.pitch) * dist + 1.15, flat = Math.cos(ctl.pitch) * dist;
  const look = V(p.x, py + 1.2 + flow.sh * 0.35, p.z).add(right);
  let want = V(p.x + Math.sin(ctl.yaw) * flat, py + h, p.z + Math.cos(ctl.yaw) * flat).add(right);
  // keep the camera out of walls and floors: pull it in front of whatever is in the way
  camRay.reset();
  // maps with low walls everywhere (the maze): a camera up above the walls doesn't get pulled in by them
  if (!(G.modeObj?.camOver && want.y > G.modeObj.camOver)) world.raycastClosest(new CANNON.Vec3(look.x, look.y, look.z), new CANNON.Vec3(want.x, want.y, want.z), { collisionFilterMask: 1 | 4, skipBackfaces: true }, camRay);
  if (camRay.hasHit) { const hp = camRay.hitPointWorld, d = V(hp.x, hp.y, hp.z).sub(look); const l = Math.max(0.6, d.length() - 0.35); want = look.clone().add(d.normalize().multiplyScalar(l)); }
  camPos.lerp(want, 1 - Math.exp(-12 * dt));
  camLook.lerp(look, 1 - Math.exp(-16 * dt));
  camera.position.copy(camPos);
  if (G.shake > 0) { camera.position.x += rand(-1, 1) * G.shake * 0.35; camera.position.y += rand(-1, 1) * G.shake * 0.35; G.shake = Math.max(0, G.shake - dt * 1.6); }
  camera.lookAt(camLook);
  G.aim.copy(camLook).sub(camPos).normalize();
  updateAim(aiming, dist);
  sun.position.set(p.x + 12, p.y + 32, p.z + 14); sun.target.position.set(p.x, p.y, p.z - 6);
}
// crosshair: what the screen centre points at, plus a soft lock on the nearest rival near it
const aimRay = new CANNON.RaycastResult();
let lockMark = null;
function updateAim(aiming, dist) {
  const fwd = V(); camera.getWorldDirection(fwd);
  G.lock = null;
  if (aiming) {
    const cone = IS_TOUCH ? 0.5 : 0.3; let best = cone;
    for (const f of G.runners) {
      if (f === G.player || f.out || f.finished || (G.player.team && f.team === G.player.team)) continue;
      const v = V(f.pos.x, f.pos.y + 0.9, f.pos.z).sub(camera.position), d = v.length();
      if (d < 2 || d > 34) continue;
      const a = v.normalize().angleTo(fwd); if (a < best) { best = a; G.lock = f; }
    }
  }
  const from = camera.position.clone().addScaledVector(fwd, dist + 0.6), to = camera.position.clone().addScaledVector(fwd, 70);
  aimRay.reset(); world.raycastClosest(new CANNON.Vec3(from.x, from.y, from.z), new CANNON.Vec3(to.x, to.y, to.z), { collisionFilterMask: 1 | 4, skipBackfaces: true }, aimRay);
  G.aimPoint = aimRay.hasHit ? V(aimRay.hitPointWorld.x, aimRay.hitPointWorld.y, aimRay.hitPointWorld.z) : to;
  if (G.lock) G.aimPoint = V(G.lock.pos.x, G.lock.pos.y + 0.9, G.lock.pos.z);
  const xh = $('xhair'); xh.hidden = !aiming; xh.classList.toggle('lock', !!G.lock);
  if (!lockMark) {
    lockMark = new THREE.Group(); const a = M.Arrow.scene.clone(); a.rotation.set(PI / 2, 0, -PI / 2, 'ZYX'); a.scale.setScalar(0.3);
    a.traverse((o) => { if (o.isMesh) { o.castShadow = false; o.material = o.material.clone(); o.material.color.set(0xffd23f); o.material.emissive = new THREE.Color(0xffb000); o.material.emissiveIntensity = 0.6; } });
    lockMark.add(a); scene.add(lockMark);
  }
  lockMark.visible = !!G.lock;
  if (G.lock) { lockMark.position.set(G.lock.pos.x, G.lock.pos.y + 2.4 + Math.sin(G.t * 8) * 0.12, G.lock.pos.z); lockMark.rotation.y += 0.15; }
}
// ---------------------------------------------------------------- the round reel
// Between Show rounds a slot-machine reel spins through the games and slows down onto the next one
const ROUL_H = 84;
function startRoul(md, total) {
  const pool = Object.values(MODES).filter((m) => m?.name && m.id && m.id !== md.id && !['world', 'story', 'training', 'slasher', 'custom', 'community', 'home'].includes(m.id));
  const n = 18, cards = []; for (let i = 0; i < n; i++) cards.push(pick(pool)); cards.push(md, pick(pool));
  $('roulStrip').innerHTML = cards.map((m, i) => `<div class="rc" ${i === n ? 'id="roulWinner"' : ''}><span class="ic">${icon(m.icon || 'play')}</span><b>${m.short || m.name}</b></div>`).join('');
  const last = flow.round === total - 1;
  $('roulT').textContent = last ? t('Final round') : t('Round {n} of {m}', { n: flow.round + 1, m: total });
  $('roulDots').innerHTML = Array.from({ length: total }, (_, i) => `<i class="${i < flow.round ? 'done' : i === flow.round ? 'now' : ''}${i === total - 1 ? ' fin' : ''}"></i>`).join('');
  $('roulP').textContent = t('{n} players left', { n: G.runners.length });
  $('roulWin').classList.remove('land');
  flow.roul = { t: 0, T: 2.8, n, tick: -1, landed: false, hold: 0 };
  show('roul', true); setRoul(0); document.body.classList.add('roulOn');
}
// card p sits in the middle of the window, under the yellow frame
function setRoul(p) { $('roulStrip').style.transform = `translateY(${(-p * ROUL_H + ($('roulWin').clientHeight - ROUL_H) / 2).toFixed(1)}px)`; }
function updateRoul(dt) {
  const r = flow.roul; r.t += dt;
  const k = clamp(r.t / r.T, 0, 1), p = r.n * (1 - Math.pow(1 - k, 3.2)); setRoul(p);
  const c = Math.round(p); if (c !== r.tick) { r.tick = c; sfx.tick(); }
  if (k >= 1 && !r.landed) { r.landed = true; $('roulWinner')?.classList.add('land'); $('roulWin').classList.add('land'); sfx.coin(); }
  if (r.landed && (r.hold += dt) > 0.85) endRoul();
}
function endRoul() { flow.roul = null; show('roul', false); show('intro', true); document.body.classList.remove('roulOn'); }

function flyCam(dt) {
  const f = G.modeObj.fly || [[0, 20, 20, 0, 0, 0]], T = 3.8;
  // the reel first; the camera waits at the start of the fly-over (a tap jumps the reel to its end)
  if (flow.roul) { if (flow.flyT >= 99) endRoul(); else updateRoul(dt); }
  if (!flow.roul) flow.flyT += dt;
  const k = clamp(flow.flyT / T, 0, 1), seg = Math.min(f.length - 2, Math.floor(k * (f.length - 1))), lk = k * (f.length - 1) - seg;
  const a = f[seg], b = f[Math.min(f.length - 1, seg + 1)], s = lk * lk * (3 - 2 * lk);
  camera.position.set(a[0] + (b[0] - a[0]) * s, a[1] + (b[1] - a[1]) * s, a[2] + (b[2] - a[2]) * s);
  camera.lookAt(a[3] + (b[3] - a[3]) * s, a[4] + (b[4] - a[4]) * s, a[5] + (b[5] - a[5]) * s);
  camPos.copy(camera.position);
  sun.position.set(camera.position.x + 10, 40, camera.position.z); sun.target.position.set(a[3], 0, a[5]);
  G.level.update(dt, G.t, false);
  for (const r of G.runners) { r.mixer.update(dt); r.sync(dt); }
  if (flow.flyT > T + 1.2) {
    if (G.modeObj.positions && !G.playerRole) { if (G.autoPlayer) G.playerRole = 'MID'; else return openRolePick(); }
    beginPlay();
  }
}

// ---------------------------------------------------------------- step the round
function stepRound(dt) {
  G.t += dt;
  const md = G.modeObj;
  if (flow.state === 'count') {
    const before = Math.ceil(flow.count - 0.6); flow.count -= dt; const now = Math.ceil(flow.count - 0.6);
    const big = $('big');
    if (flow.count > 0.6) { big.hidden = false; big.textContent = Math.max(1, now); if (now !== before) sfx.beep(); }
    else if (flow.count > 0) { if (big.textContent !== t('GO!')) { big.textContent = t('GO!'); sfx.go(); ann.say('go', {}, 3); } }
    else { big.hidden = true; flow.state = 'play'; }
  }
  const live = flow.state === 'play'; G.live = live; // (bots may not use their powers during the countdown)
  for (const r of G.runners) {
    if (live && !flow.done) { if (r.isPlayer && !G.autoPlayer) readPlayerInput(r); else if (r.isPlayer2) readLocalInput(r); else if (r.isRemote) { r.input.x = r.input.z = 0; } else think(r, dt); }
    else if (flow.state === 'warm' && r.isPlayer) readPlayerInput(r);
    else { r.input.x = r.input.z = 0; r.input.jump = r.input.dive = r.input.fire = false; if (r.isPlayer) ctl.jump = ctl.dive = ctl.fire = false; }
    r.update(dt);
  }
  if (flow.show?.online) { netDrive(dt); sendMe(G.player, dt); }
  if (live) { md.update?.(dt); updatePickups(); updatePowers(dt); }
  tickWeapons(dt); updateProjectiles(dt);
  G.level.update(dt, G.t, live);
  world.step(1 / 60, dt, 4);
  for (const r of G.runners) r.sync(dt);
  // coins (player only)
  const p = G.player;
  if (p && !p.out) for (const c of G.level.coins) if (!c.taken && Math.hypot(p.pos.x - c.x, p.pos.z - c.z) < 1.2 && Math.abs(p.pos.y + 0.8 - c.obj.position.y) < 1.4) {
    c.taken = true; c.obj.visible = false; flow.coins++; $('hCoins').textContent = flow.coins;
    fx.burst(c.obj.position.clone(), 0xffd23f, 8, 4); sfx.coin();
  }
  if (live && md.kind === 'race' && flow.roundT > (md.raceTime ?? 160) && !flow.done) G.endRound();
  flow.roundT += live ? dt : 0;
  updateHud();
}

// ---------------------------------------------------------------- players' maps
const esc = (t) => String(t).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const typeName = (id) => (MAP_TYPES.find((x) => x.id === id) || MAP_TYPES[0]).name;
const doneKey = (type) => 'mapDone_' + type;
function pubStatus(type) {
  const m = getMap(type), miss = editor.missing(m);
  if (comm.state !== 'live') return { ok: false, why: comm.state === 'off' || !comm.state ? t('Publishing works when you play from the published link') : t('Loading maps…') };
  if (!comm.canWrite) return { ok: false, why: t('You need contributor access to publish') };
  if (miss) return { ok: false, why: miss };
  if (store.get(doneKey(type), '') !== mapHash(m)) return { ok: false, why: type === 'race' ? t('You must finish your own map first (test it and reach the finish)') : t('You must win your own map first (test it)') };
  const mine = allMaps().filter((x) => x.mine).length;
  if (mine >= MAX_MAPS) return { ok: false, why: t('You reached the limit ({n} maps). Delete one first', { n: MAX_MAPS }) };
  if (save.coins < PUBLISH_PRICE) return { ok: false, why: t('You need {n} coins', { n: PUBLISH_PRICE }) };
  return { ok: true, why: t('Ready to publish') };
}
// Build tab: a hub with Create and Play; each opens its own screen
const bview = { pane: 'hub', filter: 'all' };
function setBuildPane(p) { bview.pane = p; show('bHub', p === 'hub'); show('bCreatePane', p === 'create'); show('bPlayPane', p === 'play'); renderCommunity(); }
function renderCreate() {
  $('bTypes').innerHTML = MAP_TYPES.map((ty) => {
    const st = pubStatus(ty.id);
    return `<div class="tcard"><span class="ic">${icon(ty.icon)}</span><b>${ty.name}</b><small>${ty.desc}</small>
      <button class="btn" data-edit="${ty.id}">${t('Edit')}</button>
      <div class="pub"><input data-pubname="${ty.id}" maxlength="28" placeholder="${t('Map name')}" autocomplete="off"><button class="btn pk" data-pub="${ty.id}" ${st.ok ? '' : 'disabled'}>${t('Publish')} · ${PUBLISH_PRICE}</button></div>
      <small class="note">${st.why}</small></div>`;
  }).join('');
}
function renderCommunity() {
  if ($('vBuild').hidden) return;
  if (bview.pane === 'create') return renderCreate();
  if (bview.pane !== 'play') return;
  $('cmFilter').querySelectorAll('button').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.f === bview.filter)));
  const L = $('cmList');
  if (comm.state !== 'live') { L.innerHTML = `<div class="cmEmpty">${comm.state === 'slow' ? t('Maps won\'t load right now, try again in a bit') : comm.state === 'loading' ? t('Loading maps…') : t('Player maps show up when you open the game from the published link')}</div>`; return; }
  const maps = allMaps().filter((m) => bview.filter === 'all' || (m.type || 'race') === bview.filter);
  if (!maps.length) { L.innerHTML = `<div class="cmEmpty">${t('No maps yet. Build and publish the first one!')}</div>`; return; }
  L.innerHTML = maps.map((m) => `<div class="cm"><span class="ic">${icon((MAP_TYPES.find((x) => x.id === (m.type || 'race')) || MAP_TYPES[0]).icon)}</span><div class="info"><b>${esc(m.name)}${m.featured ? `<span class="tag">${t('Featured')}</span>` : ''}</b>
    <span class="by">${typeName(m.type || 'race')} · ${m.mine ? t('Your map') : t('By {x}', { x: esc(m.author) })} · ${t('Played {n} times', { n: m.plays })}</span></div>
    <div class="act">${m.mine ? `<button data-cmdel="${m.key}" class="lk">${t('Delete')}</button>` : `<button data-cmlike="${m.key}" class="lk ${liked(m.key) ? 'on' : ''}" aria-label="${t('Like')}">♥ ${m.likes}</button>`}${comm.owner ? `<button data-cmft="${m.key}" class="ft">${m.featured ? t('Remove from main modes') : t('Promote to main modes')}</button>` : ''}<button data-cmplay="${m.key}">${t('Play')}</button></div></div>`).join('');
}
comm.onChange = () => { renderCommunity(); };
comm.onEarn = (n, total) => { reward(n, t('People played your maps ({n} times)', { n: total })); persist2(); refreshMenu(); };
$('bCreate').addEventListener('click', () => { sfx.click(); setBuildPane('create'); });
$('bPlay').addEventListener('click', () => { sfx.click(); setBuildPane('play'); });
document.querySelectorAll('[data-bback]').forEach((b) => b.addEventListener('click', () => { sfx.click(); setBuildPane('hub'); }));
$('cmFilter').addEventListener('click', (e) => { const b = e.target.closest('[data-f]'); if (!b) return; sfx.click(); bview.filter = b.dataset.f; renderCommunity(); });
$('cmList').addEventListener('click', async (e) => {
  const b = e.target.closest('button'); if (!b) return; sfx.click();
  if (b.dataset.cmplay) startMatchmaking('cm:' + b.dataset.cmplay);
  else if (b.dataset.cmlike) toggleLike(b.dataset.cmlike);
  else if (b.dataset.cmft) { const m = allMaps().find((x) => x.key === b.dataset.cmft); await setFeatured(m.key, !m.featured).catch(() => toast(t('That didn\'t work, try again'))); toast(m.featured ? t('Removed from main modes') : t('The map is now one of the main modes!')); }
  else if (b.dataset.cmdel) { if (b.dataset.arm) { await unpublishMap(b.dataset.cmdel).catch(() => {}); toast(t('Deleted')); } else { b.dataset.arm = 1; b.textContent = t('Sure?'); } }
});
$('bTypes').addEventListener('click', async (e) => {
  const b = e.target.closest('button'); if (!b) return;
  if (b.dataset.edit) { sfx.click(); editor.type = b.dataset.edit; openBuild(); return; }
  const type = b.dataset.pub; if (!type) return;
  const st = pubStatus(type); if (!st.ok) { toast(st.why); return; }
  const inp = $('bTypes').querySelector(`[data-pubname="${type}"]`), name = inp.value.trim();
  if (name.length < 2) { toast(t('Type a name for the map')); inp.focus(); return; }
  b.disabled = true;
  try { await publishMap(getMap(type), name); save.coins -= PUBLISH_PRICE; persist2(); refreshMenu(); sfx.win(); fx.confetti(V(lobby.root.position.x, 3, lobby.root.position.z), 120); toast(t('Map published! You get 5 coins every time someone plays it'), 3); }
  catch (err) { toast(err.message === 'full' ? t('Limit reached') : t('Publishing failed, try again')); }
  renderCommunity();
});

// ---------------------------------------------------------------- build mode UI
function openBuild() {
  cleanupRound(); flow.state = 'build'; lobby.root.visible = false;
  show('menu', false); show('bui', true); show('hud', false);
  editor.open(); renderPalette();
}
function renderPalette() {
  $('bPal').innerHTML = piecesFor(editor.type).map((p) => `<button data-t="${p.t}" class="${editor.sel === p.t && !editor.erase ? 'on' : ''}"><img alt="" src="${THUMB['piece:' + p.t] || ''}"><span>${p.name}</span></button>`).join('');
  $('bErase').classList.toggle('on', editor.erase);
  const isCol = !!PIECES.find((p) => p.t === editor.sel)?.colour; $('bRot').querySelector('.rl').hidden = isCol; $('bRot').querySelector('.cl').hidden = !isCol;
  const r = isCol ? ['🔴 ' + t('Red'), '🔵 ' + t('Blue'), '🟢 ' + t('Green'), '🟡 ' + t('Yellow')][editor.rot] : [t('Forward'), t('Right'), t('Back'), t('Left')][editor.rot]; $('bRot').querySelector('span').textContent = r;
}
$('bPal').addEventListener('click', (e) => { const b = e.target.closest('[data-t]'); if (!b) return; editor.sel = b.dataset.t; editor.erase = false; sfx.click(); renderPalette(); });
$('bRot').addEventListener('click', () => { editor.rot = (editor.rot + 1) % 4; sfx.click(); renderPalette(); });
$('bErase').addEventListener('click', () => { editor.erase = !editor.erase; sfx.click(); renderPalette(); });
$('bClear').addEventListener('click', () => { if ($('bClear').dataset.arm) { editor.clear(); delete $('bClear').dataset.arm; $('bClear').querySelector('span').textContent = t('Clear all'); toast(t('Deleted')); } else { $('bClear').dataset.arm = 1; $('bClear').querySelector('span').textContent = t('Sure?'); setTimeout(() => { delete $('bClear').dataset.arm; $('bClear').querySelector('span').textContent = t('Clear all'); }, 2500); } });
$('bReset').addEventListener('click', () => { editor.reset(); sfx.click(); toast(t('Original map restored')); });
$('bTest').addEventListener('click', () => {
  const miss = editor.missing(); if (miss) { toast(miss); return; }
  editor.close(); show('bui', false);
  flow.show = { choice: 'custom', players: [{ name: t('You'), equip: { ...save.equip }, isPlayer: true }, ...NAMES.slice(0, 3).map((n) => ({ name: n, equip: randomEquip(), isPlayer: false }))], rounds: [{ m: 'custom', q: editor.type === 'race' ? 3 : editor.type === 'survival' ? 2 : null }], coins: 0 };
  flow.round = 0; startRound();
});
$('bBack').addEventListener('click', () => { sfx.click(); toMenu(); setTab('build'); setBuildPane('create'); });
function pieceThumbs() {
  const shoot = THUMB._shoot; if (!shoot) return;
  for (const p of PIECES) {
    const o = M[p.model].scene.clone(), g = new THREE.Group(); g.add(o); g.rotation.y = -0.6; g.updateMatrixWorld(true);
    const box = new THREE.Box3().setFromObject(g), c = box.getCenter(V()), r = box.getSize(V()).length() || 1;
    THUMB['piece:' + p.t] = shoot(g, c, r * 1.5, r * 0.45);
  }
}

// ---------------------------------------------------------------- main loop
const clock = new THREE.Clock();
// the knockout cinematic: the game stops, the camera closes in on your character, the edges go dark blue, the name of
// the move comes up, your character strikes its pose, and then the knockout lands
G.onUlt = (r, u, done) => {
  flow.cine = { r, u, done, t: 0, dur: u.dur || 1.7, a0: r.facing }; if (u.pose) r.play?.(u.pose, 0.1); // the pose must win over the running animation
  $('cine').querySelector('small').textContent = t('Knockout'); $('cine').querySelector('b').textContent = u.name; $('cine').hidden = false; sfx.win?.();
};
const cineRay = new THREE.Raycaster();
function updateCine(dt) {
  const c = flow.cine, r = c.r; c.t += dt; r.mixer.update(dt); if (c.u.script) { CINE[c.u.script]?.(c, dt); cineTick(c, dt); }
  const k = Math.min(1, c.t / c.dur), d = c.u.script ? 2.9 - k * 0.9 : 4.2 - k * 2.4, a = c.a0 + 0.5 - k * 0.9, p = r.pos;
  // keep the camera out of walls: if something is between the character and the camera, move in front of it
  const ly = r.model.position.y * 0.8; // follow the character up when the move lifts them
  const from = new CANNON.Vec3(p.x, p.y + 1.1 + ly, p.z), to = new CANNON.Vec3(p.x + Math.sin(a) * d, p.y + 1.6 - k * 0.3 + ly, p.z + Math.cos(a) * d), hit = new CANNON.RaycastResult();
  world.raycastClosest(from, to, { skipBackfaces: true, collisionFilterMask: 1 }, hit);
  const q = hit.hasHit ? hit.hitPointWorld : to, back = hit.hasHit ? 0.85 : 1;
  camera.position.set(from.x + (q.x - from.x) * back, from.y + (q.y - from.y) * back, from.z + (q.z - from.z) * back); camera.lookAt(p.x, p.y + 1.05 + ly, p.z);
  // and anything else still in the way (crates, other players, decorations) is hidden until the move lands
  const head = V(p.x, p.y + 1.05, p.z), dir = head.clone().sub(camera.position), len = dir.length(); cineRay.set(camera.position, dir.normalize()); cineRay.far = len - 0.6; cineRay.camera = camera;
  for (const o of G.runners) if (o !== r && o.root.visible && o !== c.keep && Math.hypot(o.pos.x - camera.position.x, o.pos.z - camera.position.z) < 2.6) { o.root.visible = false; (c.hid ||= []).push(o.root); }
  for (const h of cineRay.intersectObjects(scene.children, true)) { let o = h.object; if (r.root === o || r.model === o) continue; let top = o; while (top.parent && top.parent !== scene && top.parent !== G.level?.root) top = top.parent; if (top === r.root || top.visible === false || c.own?.includes(top)) continue; top.visible = false; (c.hid ||= []).push(top); }
  if (c.t >= c.dur) { flow.cine = null; $('cine').hidden = true; for (const o of c.hid || []) o.visible = true; for (const o of c.own || []) if (!c.keepOwn?.includes(o)) o.removeFromParent(); r.model.position.y = 0; if (c.ry != null) r.model.rotation.y = c.ry; c.done(); }
}
let nextFrameT = 0;
function frame(now = performance.now()) {
  requestAnimationFrame(frame);
  // frame-rate cap from the settings (0 = the screen's own rate). It keeps an even average on 90 and 120 Hz screens
  // (the old way dropped a 90 Hz phone to 45 frames a second)
  if (save.fpsCap) { const iv = 1000 / save.fpsCap; if (now < nextFrameT - 1.5) return; nextFrameT = Math.max(nextFrameT + iv, now - iv * 0.5); }
  const rdt = Math.min(clock.getDelta(), 1 / 20);
  // hit-stop: the game nearly freezes for a blink when you land a hit (the camera keeps moving)
  let dt = rdt; if (G.hitStop > 0) { G.hitStop -= rdt; dt = rdt * 0.2; }
  if (flow.state !== 'menu' && camera.view?.enabled) { camera.clearViewOffset(); lobbyOff.x = lobbyOff.y = 0; }
  if (photoOn()) photoUpdate(rdt);
  else if (flow.state === 'menu') { updateLobby(dt); lobbyCam(dt); }
  else if (flow.state === 'board') board.update(dt);
  else if (flow.state === 'ceremony') updateCeremony(dt);
  else if (flow.state === 'mm') updateMatchmaking(dt);
  else if (flow.state === 'vote') updateVote(rdt);
  else if (flow.state === 'fly') flyCam(dt);
  else if (flow.cine && !G.paused) updateCine(dt);
  else if ((flow.state === 'count' || flow.state === 'play' || flow.state === 'result' || flow.state === 'warm') && !G.paused && G.modeObj) { if (flow.state === 'warm') stepWarm(dt); stepRound(dt); updateSpec(dt); playCam(rdt); }
  else if (flow.state === 'build') { editor.updateCamera(dt); }
  if (!G.paused) { puffs.update(dt); confetti.update(dt); vfxUpdate(dt); }
  ann.update(dt, flow.state === 'play' && !G.paused && !flow.cine);
  toast.update(dt);
  if (flow.bannerT > 0) { flow.bannerT -= dt; if (flow.bannerT <= 0) show('banner', false); }
  updateGold(dt);
  if (flow.state !== 'intro') { if (flow.local2 && G.player2 && (flow.state === 'count' || flow.state === 'play') && G.modeObj) { for (let k = 1; k < flow.nLocal; k++) localCam(k, dt); renderSplit(dt, flow.nLocal); } else renderScene(dt); }
  document.body.classList.toggle('split2', !!(flow.local2 && G.player2 && (flow.state === 'count' || flow.state === 'play'))); for (const n of [2, 3, 4]) document.body.classList.toggle('np' + n, document.body.classList.contains('split2') && flow.nLocal === n);
}

// ---------------------------------------------------------------- boot
translateDom();
(async () => {
  try { await loadAssets((k) => { $('loadbar').style.width = Math.round(k * 100) + '%'; }); }
  catch (e) { (window.__bdFail || ((m) => { $('loadtxt').textContent = m; }))(t('The models failed to load') + ' (' + (e?.message || e) + ')'); console.error(e); return; }
  computeBoneFix();
  try { makeThumbs(); pieceThumbs(); } catch (e) { console.warn('thumbnails failed', e); }
  buildLobby(); buildDive();
  show('loading', false);
  toMenu();
  frame();
  // ---- the open world
  initWorld({
    ctl,
    showAct(label) { const b = $('wAct'); if (!label) { b.hidden = true; return; } b.hidden = false; if (b.textContent !== label) b.textContent = label; },
    panel(title, items, onPick) { worldPanel(title, items, onPick); },
    openWardrobe() { worldClothes(); },
    goPlay(choice) { cleanupRound(); show('hud', false); startMatchmaking(choice); },
    restartWorld() { cleanupRound(); enterWorld(true); },
    refreshMenu,
  });
  // the owner (you) never runs out of coins: topped up whenever they drop
  const ownerCoins = () => { if (comm.owner && save.coins < 5e8) { save.coins = 999999999; persist2?.(); refreshMenu(); } };
  comm.onOwner = () => { ownerCoins(); heroDress(); refreshMenu(); toast(t('Glitch') + ' · ' + t('Owner'), 3); };
  setInterval(ownerCoins, 1000);
  playIntro(false); initCommunity();
  // after the menu is up, quietly download the rest (the open world, the quality files, the radio); the films stream when you watch them
  setTimeout(backgroundLoad, 2500);
  window.__boltdash = { THREE, net, board, applyTime, lobby, G, flow, ctl, MODES, comm, setTab, save, camera, renderer, scene, render: (dt) => renderScene(dt), giveWeapon, startRound, startMatchmaking, toMenu, openBuild, editor, sim(sec, hook) { for (let i = 0; i < sec * 60; i++) { hook && hook(i / 60); if (flow.state === 'fly') { flow.flyT = 99; flyCam(1 / 60); } if (flow.cine) updateCine(1 / 60); else if (flow.state === 'count' || flow.state === 'play') { stepRound(1 / 60); playCam(1 / 60); } } } };
})();
