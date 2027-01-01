// Photo mode: the game stops, the camera is free to turn round your character, you pick a pose, a filter and a
// frame, and phsnap. Photos are kept in a small album (the last 8) that you see in your profile.
import { G, V, PI, clamp, store, sfx, toast, renderer, camera, canvas, renderScene, cbFilter } from './core.js';
import { t } from './i18n.js';
import { APP, savePhoto } from './app.js';
import { EMOTES } from './style.js';

const FILTERS = [
  { id: 'none', icon: '🌈', name: () => t('Normal'), css: '' },
  { id: 'pop', icon: '🍭', name: () => t('Bright'), css: 'saturate(1.7) contrast(1.12)' },
  { id: 'warm', icon: '🌅', name: () => t('Warm'), css: 'sepia(.25) saturate(1.35) hue-rotate(-8deg) brightness(1.05)' },
  { id: 'cool', icon: '❄️', name: () => t('Cool'), css: 'saturate(1.1) hue-rotate(14deg) brightness(1.05) contrast(1.05)' },
  { id: 'dream', icon: '☁️', name: () => t('Dream'), css: 'saturate(1.35) brightness(1.15) contrast(.92)' },
  { id: 'old', icon: '📜', name: () => t('Old photo'), css: 'sepia(.8) contrast(1.05) brightness(1.06)' },
  { id: 'bw', icon: '🐼', name: () => t('Black & white'), css: 'grayscale(1) contrast(1.15)' },
];
const FRAMES = [
  { id: 'none', icon: '⬜', name: () => t('No frame') },
  { id: 'card', icon: '🖼️', name: () => t('Photo card') },
  { id: 'stars', icon: '⭐', name: () => t('Stars') },
  { id: 'hearts', icon: '💖', name: () => t('Hearts') },
  { id: 'gold', icon: '👑', name: () => t('Gold') },
  { id: 'comic', icon: '💥', name: () => t('Comic') },
];

// draws a frame over a picture of size w x h (used for the live preview and for the saved photo)
function drawFrame(c, w, h, id, stamp) {
  const u = Math.min(w, h) / 100;
  c.save();
  if (id === 'card') {
    c.fillStyle = '#fffdf6'; const b = 4 * u, bb = 13 * u;
    c.fillRect(0, 0, w, b); c.fillRect(0, 0, b, h); c.fillRect(w - b, 0, b, h); c.fillRect(0, h - bb, w, bb);
    c.fillStyle = '#3a2d6b'; c.font = `800 ${6 * u}px system-ui, sans-serif`; c.textAlign = 'center'; c.textBaseline = 'middle';
    c.fillText(stamp || 'Bolt Dash', w / 2, h - bb / 2);
  } else if (id === 'stars' || id === 'hearts') {
    const ic = id === 'stars' ? ['⭐', '✨', '🌟'] : ['💖', '💕', '💗'], s = 7 * u; c.font = `${s}px serif`; c.textAlign = 'center'; c.textBaseline = 'middle';
    const step = s * 1.25;
    for (let x = s / 2; x < w; x += step) { c.fillText(ic[Math.round(x / step) % 3], x, s * 0.6); c.fillText(ic[(Math.round(x / step) + 1) % 3], x, h - s * 0.6); }
    for (let y = s * 1.8; y < h - s * 1.2; y += step) { c.fillText(ic[Math.round(y / step) % 3], s * 0.6, y); c.fillText(ic[(Math.round(y / step) + 2) % 3], w - s * 0.6, y); }
  } else if (id === 'gold') {
    const g = c.createLinearGradient(0, 0, w, h); g.addColorStop(0, '#fff1a8'); g.addColorStop(0.5, '#e0a520'); g.addColorStop(1, '#fff1a8');
    c.strokeStyle = g; c.lineWidth = 3.4 * u; c.strokeRect(1.7 * u, 1.7 * u, w - 3.4 * u, h - 3.4 * u);
    c.lineWidth = 0.8 * u; c.strokeRect(5 * u, 5 * u, w - 10 * u, h - 10 * u);
    c.font = `${9 * u}px serif`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('👑', w / 2, 6 * u);
  } else if (id === 'comic') {
    c.strokeStyle = '#1b1235'; c.lineWidth = 2.4 * u; c.strokeRect(1.2 * u, 1.2 * u, w - 2.4 * u, h - 2.4 * u);
    // a burst bubble in a corner
    const cx = w - 15 * u, cy = 13 * u, R = 11 * u; c.beginPath();
    for (let i = 0; i < 24; i++) { const a = (i / 24) * PI * 2, r = i % 2 ? R * 0.68 : R; c.lineTo(cx + Math.cos(a) * r * 1.3, cy + Math.sin(a) * r); }
    c.closePath(); c.fillStyle = '#ffd23f'; c.fill(); c.lineWidth = 0.9 * u; c.stroke();
    c.fillStyle = '#ff3d6e'; c.font = `900 ${6 * u}px system-ui, sans-serif`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(t('WOW!'), cx, cy);
  }
  c.restore();
}

const FACES = [['none', '🙂'], ['happy', '😊'], ['wink', '😉'], ['love', '😍'], ['wow', '😮'], ['angry', '😠'], ['sad', '😢'], ['dizzy', '😵'], ['sleepy', '😴']];
const S = { on: false, yaw: 0, pitch: 0.25, dist: 4.2, hgt: 1.1, filter: 'none', frame: 'none', still: false, tgt: null, back: null, drag: null, pinch: null };
let el = null, fr = null;

function ui() {
  if (el) return;
  el = document.createElement('div'); el.id = 'photo';
  el.innerHTML = `<style>
#photo{position:fixed;inset:0;z-index:40;pointer-events:none;font-family:inherit}
#photo .phbar{position:absolute;left:0;right:0;margin-left:auto;margin-right:auto;width:max-content;bottom:calc(env(safe-area-inset-bottom) + 10px);display:flex;flex-direction:column;gap:6px;align-items:center;pointer-events:auto;max-width:96vw}
#photo .phrow{display:flex;gap:6px;overflow-x:auto;max-width:96vw;padding:2px 4px;scrollbar-width:none}
#photo .phrow button{flex:none;border:0;border-radius:12px;background:rgba(255,255,255,.92);padding:5px 9px;font:inherit;font-size:13px;font-weight:800;color:#2a1f55;box-shadow:0 3px 0 rgba(33,18,74,.3);cursor:pointer;white-space:nowrap}
#photo .phrow button[aria-pressed=true]{background:#ffd23f}
#photo .phrow button.phsnap{width:68px;height:68px;padding:0;border-radius:50%;border:5px solid #fff;background:#ff4a6e;box-shadow:0 4px 0 rgba(33,18,74,.35);font-size:28px;cursor:pointer}
#photo .phtop{position:absolute;top:calc(env(safe-area-inset-top) + 8px);left:8px;right:8px;display:flex;justify-content:space-between;pointer-events:auto}
#photo .phtop button{border:0;border-radius:14px;background:#fff;padding:7px 12px;font:inherit;font-weight:900;color:#2a1f55;box-shadow:0 3px 0 rgba(33,18,74,.3);cursor:pointer}
#photo .phhint{position:absolute;top:calc(env(safe-area-inset-top) + 54px);left:0;right:0;margin-left:auto;margin-right:auto;width:max-content;background:rgba(20,12,45,.6);color:#fff;border-radius:10px;padding:4px 10px;font-size:12px;font-weight:700;white-space:nowrap}
#photo canvas.fr{position:absolute;inset:0;width:100%;height:100%;pointer-events:none}
#photo .phflash{position:absolute;inset:0;background:#fff;opacity:0;pointer-events:none;transition:opacity .35s}
#photo .phshot{position:absolute;inset:0;background:rgba(20,12,45,.82);display:flex;flex-direction:column;align-items:center;justify-content:center;gap:10px;pointer-events:auto}
#photo .phshot img{max-width:88vw;max-height:66vh;border-radius:10px;box-shadow:0 8px 30px rgba(0,0,0,.5);transform:rotate(-2deg)}
#photo .phshot p{color:#fff;font-weight:700;font-size:13px;margin:0;text-align:center}
#photo .phshot .phb{display:flex;gap:8px}
#photo .phshot button,#photo .phshot a{border:0;border-radius:14px;background:#fff;padding:9px 14px;font:inherit;font-weight:900;color:#2a1f55;text-decoration:none;box-shadow:0 3px 0 rgba(33,18,74,.3);cursor:pointer}
#photo .phshot .phgo{background:#ffd23f}
body.photo #hud,body.photo .touch,body.photo #keys,body.photo #toast,body.photo #annCap,body.photo #banner,body.photo #big,body.photo #bossBar,body.photo #orders,body.photo #spec{visibility:hidden!important}
</style>
<canvas class="fr"></canvas><div class="phflash"></div>
<div class="phtop"><button data-a="close">✖ ${t('Back to the game')}</button><button data-a="who">🔄 ${t('Switch player')}</button></div>
<div class="phhint">${t('Drag to turn the camera · pinch or wheel to zoom')}</div>
<div class="phbar">
  <div class="phrow" data-k="pose"><button data-pose="still">⏸ ${t('Freeze')}</button>${EMOTES.map((e) => `<button data-pose="${e.id}">${e.icon} ${e.name()}</button>`).join('')}</div>
  <div class="phrow" data-k="face">${FACES.map(([id, ic]) => `<button data-face="${id}">${ic}</button>`).join('')}</div>
  <div class="phrow" data-k="filter">${FILTERS.map((f) => `<button data-filter="${f.id}">${f.icon} ${f.name()}</button>`).join('')}</div>
  <div class="phrow" data-k="frame">${FRAMES.map((f) => `<button data-frame="${f.id}">${f.icon} ${f.name()}</button>`).join('')}</div>
  <div class="phrow" style="align-items:center"><button data-a="up">⬆️ ${t('Higher')}</button><button class="phsnap" data-a="snap" aria-label="${t('Take photo')}">📸</button><button data-a="down">⬇️ ${t('Lower')}</button></div>
</div>`;
  document.body.appendChild(el); fr = el.querySelector('canvas.fr');
  el.addEventListener('click', (e) => {
    const b = e.target.closest('button,a'); if (!b) return;
    if (b.dataset.filter) { S.filter = b.dataset.filter; sfx.click(); mark(); }
    else if (b.dataset.frame) { S.frame = b.dataset.frame; sfx.click(); mark(); }
    else if (b.dataset.face) { S.tgt?.face?.(b.dataset.face === 'none' ? null : b.dataset.face, 0); sfx.click(); }
    else if (b.dataset.pose === 'still') { S.still = !S.still; sfx.click(); mark(); }
    else if (b.dataset.pose) { const r = S.tgt; if (r) { r.endEmote?.(); const st = r.state; r.state = 'run'; r.emote(b.dataset.pose); r.state = st === 'tumble' ? 'run' : st; S.still = false; sfx.click(); mark(); } }
    else if (b.dataset.a === 'close') close();
    else if (b.dataset.a === 'who') { sfx.click(); const al = (G.runners || []).filter((r) => !r.out); if (al.length) { S.tgt = al[(al.indexOf(S.tgt) + 1) % al.length]; } }
    else if (b.dataset.a === 'up') S.hgt = clamp(S.hgt + 0.35, -0.2, 3);
    else if (b.dataset.a === 'down') S.hgt = clamp(S.hgt - 0.35, -0.2, 3);
    else if (b.dataset.a === 'snap') snap();
    else if (b.dataset.a === 'keep') { el.querySelector('.phshot')?.remove(); }
  });
}
function mark() {
  el.querySelectorAll('[data-filter]').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.filter === S.filter)));
  el.querySelectorAll('[data-frame]').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.frame === S.frame)));
  el.querySelector('[data-pose=still]').setAttribute('aria-pressed', String(S.still));
  canvas.style.filter = ((FILTERS.find((f) => f.id === S.filter)?.css || '') + ' ' + cbFilter()).trim();
  // the frame preview, drawn at screen size
  const w = innerWidth, h = innerHeight; fr.width = w; fr.height = h; const c = fr.getContext('2d'); c.clearRect(0, 0, w, h); drawFrame(c, w, h, S.frame, stampText());
}
const stampText = () => `Bolt Dash · ${new Date().toLocaleDateString()}`;

// camera control: drag to orbit, wheel or two fingers to zoom
const pts = new Map();
function down(e) { if (!S.on || e.target !== canvas) return; pts.set(e.pointerId, { x: e.clientX, y: e.clientY }); if (pts.size === 2) { const [a, b] = [...pts.values()]; S.pinch = { d: Math.hypot(a.x - b.x, a.y - b.y), dist: S.dist }; } }
function move(e) {
  if (!S.on || !pts.has(e.pointerId)) return; const p = pts.get(e.pointerId), dx = e.clientX - p.x, dy = e.clientY - p.y; p.x = e.clientX; p.y = e.clientY;
  if (pts.size === 2 && S.pinch) { const [a, b] = [...pts.values()]; S.dist = clamp(S.pinch.dist * S.pinch.d / Math.max(20, Math.hypot(a.x - b.x, a.y - b.y)), 1.6, 14); return; }
  S.yaw -= dx * 0.008; S.pitch = clamp(S.pitch + dy * 0.006, -0.35, 1.35);
}
function up(e) { pts.delete(e.pointerId); if (pts.size < 2) S.pinch = null; }
function wheel(e) { if (!S.on) return; e.preventDefault(); S.dist = clamp(S.dist * (e.deltaY > 0 ? 1.1 : 0.9), 1.6, 14); }
function key(e) { if (!S.on) return; if (e.code === 'Escape') close(); else if (e.code === 'Space' || e.code === 'Enter') { e.preventDefault(); snap(); } }

export function photoOn() { return S.on; }
// opens photo mode. back() is called when it closes (to unpause etc.)
export function openPhoto(target, back) {
  if (S.on || !target) return;
  ui(); S.on = true; S.tgt = target; S.back = back; S.still = false;
  // start from where the game camera is now
  const p = target.pos, d = camera.position.clone().sub(V(p.x, p.y + 1.1, p.z));
  S.dist = clamp(d.length(), 2.2, 9); S.yaw = Math.atan2(d.x, d.z); S.pitch = clamp(Math.asin(clamp(d.y / Math.max(0.01, d.length()), -1, 1)), -0.3, 1.2); S.hgt = 1.1;
  document.body.classList.add('photo'); el.hidden = false; mark();
  for (const r of G.runners || []) if (r.tag) r.tag.visible = false;
  canvas.addEventListener('pointerdown', down); addEventListener('pointermove', move); addEventListener('pointerup', up); addEventListener('pointercancel', up);
  canvas.addEventListener('wheel', wheel, { passive: false }); addEventListener('keydown', key);
  sfx.click();
}
export function closePhoto() { if (S.on) { S.back = null; close(); } }
function close() {
  S.on = false; sfx.click(); document.body.classList.remove('photo'); canvas.style.filter = cbFilter(); el.hidden = true; el.querySelector('.phshot')?.remove();
  canvas.removeEventListener('pointerdown', down); removeEventListener('pointermove', move); removeEventListener('pointerup', up); removeEventListener('pointercancel', up);
  canvas.removeEventListener('wheel', wheel); removeEventListener('keydown', key); pts.clear();
  const r = S.tgt; if (r?.emo) r.endEmote(); if (r?.faceM) r.face(null); S.tgt = null;
  const b = S.back; S.back = null; b?.();
}
// called every frame instead of the game camera while photo mode is open
export function photoUpdate(dt) {
  const r = S.tgt; if (!r) return;
  if (!S.still) { r.mixer.update(dt); if (r.emo && r.emo.k > r.emo.dur - 0.05) r.emo.k = 0.02; r.sync(dt); }
  if (r.tag) r.tag.visible = false;
  const p = r.pos, look = V(p.x, p.y + S.hgt, p.z), fl = Math.cos(S.pitch) * S.dist;
  camera.position.set(look.x + Math.sin(S.yaw) * fl, look.y + Math.sin(S.pitch) * S.dist, look.z + Math.cos(S.yaw) * fl);
  camera.lookAt(look);
}

function snap() {
  if (!S.on || el.querySelector('.phshot')) return;
  // draw this exact frame, then copy it (with the filter) into a picture and add the frame on top
  renderScene(0);
  const src = renderer.domElement, sc = Math.min(1, 1600 / Math.max(src.width, src.height)), w = Math.round(src.width * sc), h = Math.round(src.height * sc);
  const out = document.createElement('canvas'); out.width = w; out.height = h; const c = out.getContext('2d');
  const css = FILTERS.find((f) => f.id === S.filter)?.css; if (css) c.filter = css;
  c.drawImage(src, 0, 0, w, h); c.filter = 'none';
  drawFrame(c, w, h, S.frame, stampText());
  if (S.frame !== 'card') { c.font = `800 ${Math.round(h * 0.03)}px system-ui, sans-serif`; c.fillStyle = 'rgba(255,255,255,.85)'; c.textAlign = 'right'; c.textBaseline = 'bottom'; c.fillText('⚡ Bolt Dash', w - h * 0.03, h - h * 0.025); }
  const url = out.toDataURL('image/jpeg', 0.88);
  // keep a small copy in the album
  try {
    const sm = document.createElement('canvas'), k = 420 / Math.max(w, h); sm.width = Math.round(w * k); sm.height = Math.round(h * k); sm.getContext('2d').drawImage(out, 0, 0, sm.width, sm.height);
    const al = store.get('album', []); al.unshift({ img: sm.toDataURL('image/jpeg', 0.72), at: Date.now() }); store.set('album', al.slice(0, 8));
  } catch { /* storage full: the photo is still shown below */ }
  const fl = el.querySelector('.phflash'); fl.style.transition = 'none'; fl.style.opacity = '1'; requestAnimationFrame(() => { fl.style.transition = 'opacity .35s'; fl.style.opacity = '0'; });
  sfx.pop?.() || sfx.click();
  const sh = document.createElement('div'); sh.className = 'phshot';
  sh.innerHTML = `<img alt="" src="${url}"><p>${APP ? t('Saved in your album (Profile). Tap Save to put it in your phone\'s pictures too.') : t('Saved in your album (Profile). Press and hold the photo to save it on your phone.')}</p><div class="phb"><a class="phgo" download="bolt-dash-photo.jpg" href="${url}">💾 ${t('Save')}</a><button data-a="keep">📸 ${t('Another one')}</button><button data-a="close">✔ ${t('Done')}</button></div>`;
  el.appendChild(sh);
  // inside the Claude app a plain download link does nothing: there the save goes through the app (it asks you first)
  const a = sh.querySelector('.phgo');
  saver().then((dl) => {
    if (!dl) return;
    a.removeAttribute('download'); a.removeAttribute('href'); a.setAttribute('role', 'button');
    a.addEventListener('click', async (e) => {
      e.preventDefault(); sfx.click();
      try { const bin = atob(url.split(',')[1]), buf = new Uint8Array(bin.length); for (let i = 0; i < bin.length; i++) buf[i] = bin.charCodeAt(i); const blob = new Blob([buf], { type: 'image/jpeg' }); appSaver.url = url; await dl.save({ filename: `bolt-dash-photo-${Date.now()}.jpg`, data: blob }); toast(APP && appSaver.where === 'documents' ? t('Photo saved in Documents / Bolt Dash') : t('Photo saved!'), 1.8); }
      catch (err) { if (err?.code !== 'declined') toast(APP ? t('Could not save the photo. It is still in your album.') : t('Could not save here. Press and hold the photo instead.'), 2.2); }
    });
  });
}
let dlP = null;
// in the Android app the photo goes to the phone's pictures
const appSaver = { save: async ({ filename }) => { appSaver.where = await savePhoto(appSaver.url, filename); } };
const saver = () => APP ? Promise.resolve(appSaver) : (dlP ||= (window.claude?.use ? Promise.resolve(window.claude.use('downloads')).catch(() => null) : Promise.resolve(null)));

// the album, for the profile page
export function albumHtml() {
  const al = store.get('album', []);
  if (!al.length) return `<p class="sub" style="margin:4px 0">${t('No photos yet. Pause a game and press 📷 to take one!')}</p>`;
  return `<div class="album">${al.map((p, i) => `<img alt="" data-ph="${i}" src="${p.img}">`).join('')}</div>`;
}
export function showAlbumPhoto(i) {
  const p = store.get('album', [])[i]; if (!p) return;
  const d = document.createElement('div'); d.style.cssText = 'position:fixed;inset:0;z-index:60;background:rgba(20,12,45,.85);display:flex;align-items:center;justify-content:center;flex-direction:column;gap:10px';
  d.innerHTML = `<img alt="" src="${p.img}" style="max-width:92vw;max-height:76vh;border-radius:10px;box-shadow:0 8px 30px rgba(0,0,0,.5)"><div style="display:flex;gap:8px"><button class="btn" data-x="1">✔ ${t('Done')}</button><button class="btn alt" data-del="1">🗑️ ${t('Delete')}</button></div>`;
  d.addEventListener('click', (e) => {
    if (e.target.dataset.del) { const al = store.get('album', []); al.splice(i, 1); store.set('album', al); toast(t('Photo deleted'), 1.2); d.remove(); d.onclose?.(); return; }
    if (e.target === d || e.target.dataset.x) { d.remove(); d.onclose?.(); }
  });
  document.body.appendChild(d); return d;
}
