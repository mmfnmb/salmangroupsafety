// Each story world's own ground: grass for the forest, snow and ice for Ice Land, cobblestones for the castle, sand
// and wooden decks for pirate island, metal panels with glowing seams for the space station. They are painted once
// on canvases when the chapter starts (with a bump map worked out from the painting, so the sun shows the stones and
// planks), and every island of the world is one box that uses them.
import { THREE, rand, pick, save } from './core.js';

const cache = {};
const hex = (c, a = 1) => { const n = typeof c === 'number' ? c : parseInt(c.slice(1), 16); return `rgba(${n >> 16 & 255},${n >> 8 & 255},${n & 255},${a})`; };
const shade = (c, k) => { const n = parseInt(c.slice(1), 16); const f = (v) => Math.max(0, Math.min(255, Math.round(v * k))); return `rgb(${f(n >> 16 & 255)},${f(n >> 8 & 255)},${f(n & 255)})`; };
function blob(x, cx, cy, r, inner, outer = inner.replace(/[\d.]+\)$/, '0)')) { const g = x.createRadialGradient(cx, cy, 0, cx, cy, r); g.addColorStop(0, inner); g.addColorStop(1, outer); x.fillStyle = g; x.fillRect(cx - r, cy - r, r * 2, r * 2); }
// draw something at (px, py) and again on the far sides, so the picture tiles without seams
function wrap(S, px, py, r, fn) { for (const ox of [0, S, -S]) for (const oy of [0, S, -S]) if (px + ox > -r && px + ox < S + r && py + oy > -r && py + oy < S + r) fn(px + ox, py + oy); }
function rrect(x, a, b, w, h, r) { x.beginPath(); x.moveTo(a + r, b); x.arcTo(a + w, b, a + w, b + h, r); x.arcTo(a + w, b + h, a, b + h, r); x.arcTo(a, b + h, a, b, r); x.arcTo(a, b, a + w, b, r); x.closePath(); }
// the raised edge of a tile: light along the top and left, shadow along the bottom and right, a thin dark seam
function bevel(x, a, b, c, k = 1) {
  const e = c * 0.03;
  x.fillStyle = `rgba(255,255,255,${0.28 * k})`; x.fillRect(a, b, c, e); x.fillRect(a, b, e, c);
  x.fillStyle = `rgba(0,0,0,${0.22 * k})`; x.fillRect(a, b + c - e, c, e); x.fillRect(a + c - e, b, e, c);
  x.strokeStyle = `rgba(0,0,0,${0.35 * k})`; x.lineWidth = Math.max(1.5, c * 0.006); x.strokeRect(a + 0.5, b + 0.5, c - 1, c - 1);
}
function canvas(w, h) { const cv = document.createElement('canvas'); cv.width = w; cv.height = h; return [cv, cv.getContext('2d')]; }
function tex(cv) { const t = new THREE.CanvasTexture(cv); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t; }
// a bump (normal) map from how dark the painting is: dark seams sink in, light tops stand up
function normalFrom(cv, strength) {
  const w = cv.width, h = cv.height, src = cv.getContext('2d').getImageData(0, 0, w, h).data, L = new Float32Array(w * h);
  for (let i = 0; i < w * h; i++) L[i] = (src[i * 4] * 0.3 + src[i * 4 + 1] * 0.59 + src[i * 4 + 2] * 0.11) / 255;
  const [ncv, nx] = canvas(w, h), out = nx.createImageData(w, h), d = out.data;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const l = L[y * w + ((x - 1 + w) % w)], r = L[y * w + ((x + 1) % w)], u = L[((y - 1 + h) % h) * w + x], dn = L[((y + 1) % h) * w + x];
    let gx = (l - r) * strength, gy = (u - dn) * strength; const n = 1 / Math.hypot(gx, gy, 1); const i = (y * w + x) * 4;
    d[i] = (gx * n * 0.5 + 0.5) * 255; d[i + 1] = (-gy * n * 0.5 + 0.5) * 255; d[i + 2] = (n * 0.5 + 0.5) * 255; d[i + 3] = 255;
  }
  nx.putImageData(out, 0, 0); const t = new THREE.CanvasTexture(ncv); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8; return t;
}

// snow and clear ice (iceAt(i, j) says which tiles are ice)
function snowy(x, S, iceAt) {
  const c = S / 2;
  for (let i = 0; i < 2; i++) for (let j = 0; j < 2; j++) {
    const a = i * c, b = j * c, ice = iceAt(i, j), deep = ice && iceAt(0, 0) && (i + j) % 2;
    if (ice) { // clear blue ice: glossy streaks and white cracks, snow piled in the corners
      const g = x.createLinearGradient(a, b, a + c, b + c); g.addColorStop(0, deep ? '#8fcdf0' : '#a6dcf6'); g.addColorStop(0.5, deep ? '#78bfe8' : '#8ccdf0'); g.addColorStop(1, deep ? '#8acaf0' : '#a0d6f4'); x.fillStyle = g; x.fillRect(a, b, c, c);
      x.save(); x.beginPath(); x.rect(a, b, c, c); x.clip();
      for (let k = 0; k < 7; k++) { const o = rand(-c, c); x.strokeStyle = `rgba(255,255,255,${rand(0.12, 0.3)})`; x.lineWidth = rand(4, 16) * S / 1024; x.beginPath(); x.moveTo(a + o, b + c); x.lineTo(a + o + c, b); x.stroke(); }
      x.strokeStyle = 'rgba(255,255,255,0.7)'; x.lineWidth = 1.6 * S / 1024;
      for (let k = 0; k < 5; k++) { let px = a + rand(0.15, 0.85) * c, py = b + rand(0.15, 0.85) * c; x.beginPath(); x.moveTo(px, py); for (let s = 0; s < 4; s++) { px += rand(-40, 40) * S / 1024; py += rand(-40, 40) * S / 1024; x.lineTo(px, py); } x.stroke(); }
      for (const [cx, cy] of [[a, b], [a + c, b], [a, b + c], [a + c, b + c]]) blob(x, cx, cy, c * (iceAt(0, 0) ? 0.18 : 0.32), 'rgba(250,253,255,0.95)', 'rgba(250,253,255,0)');
      x.restore();
    } else { // soft snow with blue shadows
      x.fillStyle = '#eef6fc'; x.fillRect(a, b, c, c);
      x.save(); x.beginPath(); x.rect(a, b, c, c); x.clip();
      for (let k = 0; k < 26; k++) blob(x, a + rand(0, c), b + rand(0, c), rand(30, 90) * S / 1024, k % 3 ? 'rgba(180,210,240,0.28)' : 'rgba(255,255,255,0.8)');
      for (let k = 0; k < 14; k++) { const px = a + rand(0, c), py = b + rand(0, c); x.strokeStyle = 'rgba(150,190,230,0.35)'; x.lineWidth = 3 * S / 1024; x.beginPath(); x.ellipse(px, py, rand(14, 30) * S / 1024, rand(5, 10) * S / 1024, rand(0, 3), 0, Math.PI); x.stroke(); }
      x.restore();
    }
    for (let k = 0; k < 90; k++) { x.fillStyle = pick(['rgba(255,255,255,0.95)', 'rgba(190,240,255,0.9)']); x.fillRect(a + rand(0, c), b + rand(0, c), 2 * S / 1024, 2 * S / 1024); }
    bevel(x, a, b, c, 0.55);
  }
}
// black volcanic rock in big flat stones, with glowing lava in the cracks between them (glow = the glow picture)
const CRACKS = [], STONES = [];
function volcanic(x, S, glow) {
  const c = S / 2;
  if (!glow) { CRACKS.length = 0; STONES.length = 0; x.fillStyle = '#5a1206'; x.fillRect(0, 0, S, S); }
  else { x.fillStyle = '#000'; x.fillRect(0, 0, S, S); }
  if (!glow) for (let i = 0; i < 2; i++) for (let j = 0; j < 2; j++) {
    // each tile: 3 x 3 stones with wobbly edges
    const n = 3, s = c / n;
    for (let u = 0; u < n; u++) for (let v = 0; v < n; v++) {
      const a = i * c + u * s, b = j * c + v * s, m = s * 0.07, pts = [];
      // the corners pulled in a bit and the middles of the sides jiggled, so neighbours nearly touch
      for (const [px, py, k] of [[0, 0, 1], [0.5, 0, 0], [1, 0, 1], [1, 0.5, 0], [1, 1, 1], [0.5, 1, 0], [0, 1, 1], [0, 0.5, 0]]) { const inn = (k ? 0.07 : 0.028) + rand(-0.015, 0.02); pts.push([a + s * (px + (0.5 - px) * inn * 2 + (k ? 0 : rand(-0.06, 0.06) * (px === 0.5))), b + s * (py + (0.5 - py) * inn * 2 + (k ? 0 : rand(-0.06, 0.06) * (py === 0.5)))]); }
      STONES.push({ pts, cx: a + s / 2, cy: b + s / 2 });
      x.beginPath(); pts.forEach(([px, py], k) => (k ? x.lineTo(px, py) : x.moveTo(px, py))); x.closePath();
      x.fillStyle = pick(['#3a3036', '#332a30', '#40363c', '#2e262c', (i + j) % 2 ? '#3c2a2a' : '#34303a']); x.fill();
      const g = x.createLinearGradient(a, b, a + s, b + s); g.addColorStop(0, 'rgba(255,255,255,0.16)'); g.addColorStop(0.5, 'rgba(255,255,255,0)'); g.addColorStop(1, 'rgba(0,0,0,0.35)'); x.fillStyle = g; x.fill();
      for (let k = 0; k < 5; k++) blob(x, a + rand(0.2, 0.8) * s, b + rand(0.2, 0.8) * s, s * rand(0.1, 0.2), k % 2 ? 'rgba(0,0,0,0.18)' : 'rgba(255,255,255,0.06)');
      if (Math.random() < 0.35) { let px = a + rand(0.3, 0.7) * s, py = b + rand(0.3, 0.7) * s; const cr = [[px, py]]; for (let k = 0; k < 3; k++) { px += rand(-0.2, 0.2) * s; py += rand(-0.2, 0.2) * s; cr.push([px, py]); } CRACKS.push(cr); x.strokeStyle = '#7a1a08'; x.lineWidth = 3 * S / 1024; x.beginPath(); cr.forEach(([qx, qy], k) => (k ? x.lineTo(qx, qy) : x.moveTo(qx, qy))); x.stroke(); }
    }
  }
  if (glow) { // the lava between the stones (the dark-red gaps in the painting) and in the small cracks
    // lava everywhere, warmer in some places, then each stone painted over it a little bigger than it is, so only
    // a thin glowing seam is left (wider where the stones don't quite meet)
    x.fillStyle = '#c8360c'; x.fillRect(0, 0, S, S);
    for (let k = 0; k < 30; k++) blob(x, rand(0, S), rand(0, S), rand(40, 120) * S / 1024, 'rgba(255,170,40,0.9)');
    x.fillStyle = '#000';
    for (const st of STONES) { x.beginPath(); st.pts.forEach(([px, py], k) => { const qx = st.cx + (px - st.cx) * 1.015, qy = st.cy + (py - st.cy) * 1.015; k ? x.lineTo(qx, qy) : x.moveTo(qx, qy); }); x.closePath(); x.fill(); }
    x.strokeStyle = '#ff7a1a'; x.lineWidth = 2.4 * S / 1024; x.shadowColor = '#ff5a10'; x.shadowBlur = 6 * S / 1024;
    for (const cr of CRACKS) { x.beginPath(); cr.forEach(([qx, qy], k) => (k ? x.lineTo(qx, qy) : x.moveTo(qx, qy))); x.stroke(); }
    x.shadowBlur = 0;
  }
}
// ------------------------------------------------------------------ the paintings (2 x 2 tiles, so they alternate)
const TOP = {
  grass(x, S) {
    const c = S / 2;
    for (let i = 0; i < 2; i++) for (let j = 0; j < 2; j++) { x.fillStyle = (i + j) % 2 ? '#58a63e' : '#62b446'; x.fillRect(i * c, j * c, c, c); }
    for (let k = 0; k < 60; k++) wrap(S, rand(0, S), rand(0, S), 70, (a, b) => blob(x, a, b, rand(30, 70), k % 2 ? 'rgba(40,110,30,0.22)' : 'rgba(150,210,80,0.18)'));
    x.lineCap = 'round';
    for (let k = 0; k < S * 3.2; k++) { const a = rand(0, S), b = rand(0, S), l = rand(5, 11) * S / 1024; x.strokeStyle = pick(['rgba(30,90,25,0.5)', 'rgba(120,200,70,0.55)', 'rgba(70,150,45,0.5)', 'rgba(170,225,110,0.4)']); x.lineWidth = rand(1.4, 2.4) * S / 1024; x.beginPath(); x.moveTo(a, b); x.lineTo(a + rand(-2, 2), b - l); x.stroke(); }
    for (let k = 0; k < 34; k++) { const a = rand(10, S - 10), b = rand(10, S - 10), r = rand(3, 5) * S / 1024, col = pick(['#ffffff', '#ffe066', '#ff9ec7', '#c7a6ff']);
      x.fillStyle = col; for (let p = 0; p < 5; p++) { const an = p / 5 * Math.PI * 2; x.beginPath(); x.arc(a + Math.cos(an) * r, b + Math.sin(an) * r, r * 0.75, 0, 7); x.fill(); } x.fillStyle = '#ffb02e'; x.beginPath(); x.arc(a, b, r * 0.6, 0, 7); x.fill(); }
    for (let i = 0; i < 2; i++) for (let j = 0; j < 2; j++) bevel(x, i * c, j * c, c, 0.45);
  },
  snow(x, S) { snowy(x, S, (i, j) => (i + j) % 2 === 1); },
  ice(x, S) { snowy(x, S, () => true); },
  volcanic(x, S) { volcanic(x, S, false); },
  stone(x, S) {
    const c = S / 2, n = 4, s = c / n;
    x.fillStyle = '#4e4640'; x.fillRect(0, 0, S, S);
    for (let i = 0; i < 2; i++) for (let j = 0; j < 2; j++) {
      const warm = (i + j) % 2 === 1, cols = warm ? ['#c2a27e', '#b89772', '#cbb08e', '#ad8c6a'] : ['#a39d97', '#b0aaa3', '#97918b', '#bab4ac'];
      for (let u = 0; u < n; u++) for (let v = 0; v < n; v++) {
        const off = v % 2 ? s / 2 : 0;
        for (const extra of off ? [-1, 0] : [0]) {
          const a = i * c + u * s + off + extra * s, b = j * c + v * s; if (a + s < i * c || a > i * c + c) continue;
          x.save(); x.beginPath(); x.rect(i * c, j * c, c, c); x.clip();
          const m = s * 0.06, w = s - m * 2, col = pick(cols);
          rrect(x, a + m + rand(-2, 2), b + m + rand(-2, 2), w, w, s * 0.18); x.fillStyle = col; x.fill();
          const g = x.createLinearGradient(a, b, a + s, b + s); g.addColorStop(0, 'rgba(255,255,255,0.32)'); g.addColorStop(0.45, 'rgba(255,255,255,0)'); g.addColorStop(1, 'rgba(0,0,0,0.3)'); x.fillStyle = g; x.fill();
          for (let k = 0; k < 6; k++) blob(x, a + rand(0.2, 0.8) * s, b + rand(0.2, 0.8) * s, s * rand(0.08, 0.18), k % 2 ? 'rgba(0,0,0,0.12)' : 'rgba(255,255,255,0.12)');
          if (Math.random() < 0.18) for (let k = 0; k < 5; k++) blob(x, a + rand(0, s), b + (Math.random() < 0.5 ? m : s - m), s * 0.09, 'rgba(90,140,60,0.7)');
          x.restore();
        }
      }
      bevel(x, i * c, j * c, c, 0.7);
    }
  },
  sand(x, S) {
    const c = S / 2;
    for (let i = 0; i < 2; i++) for (let j = 0; j < 2; j++) { x.fillStyle = (i + j) % 2 ? '#efcc84' : '#f5d898'; x.fillRect(i * c, j * c, c, c); }
    for (let k = 0; k < 50; k++) wrap(S, rand(0, S), rand(0, S), 80, (a, b) => blob(x, a, b, rand(30, 80) * S / 1024, k % 2 ? 'rgba(200,150,80,0.16)' : 'rgba(255,240,200,0.25)'));
    // wind ripples
    for (let r = 0; r < 34; r++) { const y0 = rand(0, S), amp = rand(4, 9) * S / 1024, ph = rand(0, 6), len = rand(0.25, 0.6) * S, x0 = rand(0, S);
      for (const [col, dy] of [['rgba(190,140,70,0.35)', 2], ['rgba(255,245,215,0.5)', -2]]) { x.strokeStyle = col; x.lineWidth = 2.4 * S / 1024; x.beginPath(); for (let t = 0; t <= len; t += 6) { const px = x0 + t, py = y0 + dy * S / 1024 + Math.sin(t / 40 + ph) * amp; t ? x.lineTo(px % S, py) : x.moveTo(px % S, py); if (px % S < 6 && t) { x.stroke(); x.beginPath(); x.moveTo(px % S, py); } } x.stroke(); } }
    for (let k = 0; k < 2400 * S / 1024; k++) { x.fillStyle = pick(['rgba(160,110,50,0.35)', 'rgba(255,255,240,0.5)', 'rgba(120,90,60,0.25)']); x.fillRect(rand(0, S), rand(0, S), 2, 2); }
    for (let k = 0; k < 16; k++) { const a = rand(10, S - 10), b = rand(10, S - 10), r = rand(6, 10) * S / 1024; x.fillStyle = pick(['#ffd6d6', '#fff4ea', '#ffc2a8']); x.beginPath(); x.arc(a, b, r, Math.PI, 0); x.closePath(); x.fill(); x.strokeStyle = 'rgba(200,120,100,0.6)'; x.lineWidth = 1.2; for (let s = -2; s <= 2; s++) { x.beginPath(); x.moveTo(a, b); x.lineTo(a + s * r * 0.4, b - r * 0.9); x.stroke(); } }
    for (let i = 0; i < 2; i++) for (let j = 0; j < 2; j++) bevel(x, i * c, j * c, c, 0.35);
  },
  deck(x, S) {
    const n = 12, h = S / n; x.fillStyle = '#3a2214'; x.fillRect(0, 0, S, S);
    for (let r = 0; r < n; r++) {
      const segs = r % 2 ? [[0, 0.5], [0.5, 1]] : [[-0.25, 0.25], [0.25, 0.75], [0.75, 1.25]];
      for (const [s0, s1] of segs) {
        const a = s0 * S, w = (s1 - s0) * S, b = r * h, col = pick(['#b07444', '#a3683b', '#bb7f4c', '#9c6236', '#ad7040']);
        for (const ox of [0, S, -S]) {
          x.save(); x.beginPath(); x.rect(a + ox + 2, b + 2, w - 4, h - 4); x.clip(); x.fillStyle = col; x.fillRect(a + ox, b, w, h);
          for (let g = 0; g < 7; g++) { x.strokeStyle = `rgba(70,35,15,${rand(0.15, 0.35)})`; x.lineWidth = rand(1, 2.4) * S / 1024; const y0 = b + rand(0.1, 0.9) * h, ph = rand(0, 6); x.beginPath(); for (let t = 0; t <= w; t += 10) { const py = y0 + Math.sin(t / rand(60, 120) + ph) * h * 0.08; t ? x.lineTo(a + ox + t, py) : x.moveTo(a + ox, py); } x.stroke(); }
          if (Math.random() < 0.5) { const kx = a + ox + rand(0.2, 0.8) * w, ky = b + h * rand(0.35, 0.65); x.strokeStyle = 'rgba(70,35,15,0.45)'; x.lineWidth = 1.6; x.beginPath(); x.ellipse(kx, ky, h * 0.22, h * 0.12, 0, 0, 7); x.stroke(); }
          const g2 = x.createLinearGradient(0, b, 0, b + h); g2.addColorStop(0, 'rgba(255,255,255,0.18)'); g2.addColorStop(0.3, 'rgba(255,255,255,0)'); g2.addColorStop(1, 'rgba(0,0,0,0.22)'); x.fillStyle = g2; x.fillRect(a + ox, b, w, h);
          x.fillStyle = '#2a1a10'; for (const ex of [a + ox + 12 * S / 1024, a + ox + w - 12 * S / 1024]) for (const ey of [b + h * 0.3, b + h * 0.7]) { x.beginPath(); x.arc(ex, ey, 3.2 * S / 1024, 0, 7); x.fill(); }
          x.restore();
        }
      }
    }
  },
  metal(x, S) {
    const c = S / 2;
    for (let i = 0; i < 2; i++) for (let j = 0; j < 2; j++) {
      const a = i * c, b = j * c, alt = (i + j) % 2 === 1;
      x.fillStyle = alt ? '#8f9cb0' : '#c6cfdc'; x.fillRect(a, b, c, c);
      for (let k = 0; k < 40; k++) { x.strokeStyle = `rgba(255,255,255,${rand(0.03, 0.08)})`; x.lineWidth = 1; const y0 = b + rand(0, c); x.beginPath(); x.moveTo(a, y0); x.lineTo(a + c, y0 + rand(-3, 3)); x.stroke(); }
      if (alt) { // a round hatch with a yellow and black ring
        const cx = a + c / 2, cy = b + c / 2, R = c * 0.3;
        x.fillStyle = '#2a2f3a'; x.beginPath(); x.arc(cx, cy, R * 1.12, 0, 7); x.fill();
        for (let k = 0; k < 16; k++) { x.fillStyle = k % 2 ? '#1c1c22' : '#ffc83a'; x.beginPath(); x.moveTo(cx, cy); x.arc(cx, cy, R * 1.08, k / 16 * Math.PI * 2, (k + 1) / 16 * Math.PI * 2); x.closePath(); x.fill(); }
        const g = x.createRadialGradient(cx - R * 0.3, cy - R * 0.3, R * 0.1, cx, cy, R); g.addColorStop(0, '#dfe6ef'); g.addColorStop(1, '#7d8aa0'); x.fillStyle = g; x.beginPath(); x.arc(cx, cy, R * 0.86, 0, 7); x.fill();
        x.strokeStyle = 'rgba(40,50,70,0.6)'; x.lineWidth = 3 * S / 1024; for (let k = 0; k < 3; k++) { x.beginPath(); x.moveTo(cx - R * 0.6, cy + (k - 1) * R * 0.3); x.lineTo(cx + R * 0.6, cy + (k - 1) * R * 0.3); x.stroke(); }
      } else { // a raised plate with a grille
        const m = c * 0.12; rrect(x, a + m, b + m, c - m * 2, c - m * 2, c * 0.05); x.fillStyle = '#b4bfce'; x.fill(); x.strokeStyle = 'rgba(60,70,90,0.55)'; x.lineWidth = 3 * S / 1024; x.stroke();
        x.fillStyle = 'rgba(255,255,255,0.35)'; x.fillRect(a + m, b + m, c - m * 2, 3 * S / 1024);
        for (let k = 0; k < 7; k++) { x.fillStyle = 'rgba(50,60,80,0.55)'; rrect(x, a + c * 0.3, b + c * 0.3 + k * c * 0.06, c * 0.4, c * 0.025, 3); x.fill(); }
      }
      x.fillStyle = '#5d6a80'; for (const [px, py] of [[0.06, 0.06], [0.94, 0.06], [0.06, 0.94], [0.94, 0.94]]) { x.beginPath(); x.arc(a + px * c, b + py * c, 6 * S / 1024, 0, 7); x.fill(); x.fillStyle = 'rgba(255,255,255,0.6)'; x.beginPath(); x.arc(a + px * c - 1.5, b + py * c - 1.5, 2.5 * S / 1024, 0, 7); x.fill(); x.fillStyle = '#5d6a80'; }
      bevel(x, a, b, c, 0.8);
    }
  },
};
// the glow painted into the metal: seams between the panels and small lights
function metalGlow(S) {
  const [cv, x] = canvas(S, S); x.fillStyle = '#000'; x.fillRect(0, 0, S, S); const c = S / 2;
  for (let i = 0; i < 2; i++) for (let j = 0; j < 2; j++) {
    const a = i * c, b = j * c; x.fillStyle = '#39d8ff'; const e = 4 * S / 1024;
    x.fillRect(a + c * 0.3, b + e * 1.2, c * 0.4, e); x.fillRect(a + c * 0.3, b + c - e * 2.2, c * 0.4, e);
    x.fillStyle = (i + j) % 2 ? '#ffb02e' : '#39ff9a'; x.beginPath(); x.arc(a + c * 0.86, b + c * 0.14, 7 * S / 1024, 0, 7); x.fill();
  }
  return tex(cv);
}
// the sides of the islands (one picture is half a tile wide and the island's height tall)
const SIDE = {
  grass(x, W, H) { x.fillStyle = '#7a4e2c'; x.fillRect(0, 0, W, H); for (let k = 0; k < 40; k++) { x.fillStyle = pick(['#6a4226', '#8a5a34', '#93694a']); x.beginPath(); x.ellipse(rand(0, W), rand(H * 0.35, H), rand(6, 16), rand(4, 9), rand(0, 3), 0, 7); x.fill(); } x.fillStyle = '#58a63e'; x.beginPath(); x.moveTo(0, 0); for (let t = 0; t <= W; t += 16) x.lineTo(t, H * 0.22 + Math.sin(t * 0.21) * H * 0.06 + (t % 48 ? 0 : H * 0.1)); x.lineTo(W, 0); x.fill(); x.fillStyle = 'rgba(255,255,255,0.22)'; x.fillRect(0, 0, W, H * 0.05); },
  snow(x, W, H) { const g = x.createLinearGradient(0, 0, 0, H); g.addColorStop(0, '#9fd6f4'); g.addColorStop(1, '#5f98c8'); x.fillStyle = g; x.fillRect(0, 0, W, H); for (let k = 0; k < 18; k++) { x.fillStyle = 'rgba(255,255,255,0.18)'; const a = rand(0, W); x.fillRect(a, 0, rand(3, 10), H); } x.fillStyle = '#f2f8fd'; x.beginPath(); x.moveTo(0, 0); for (let t = 0; t <= W; t += 24) { x.lineTo(t, H * 0.24); x.lineTo(t + 8, H * (0.3 + (t % 72 ? 0.05 : 0.32))); x.lineTo(t + 16, H * 0.24); } x.lineTo(W, 0); x.fill(); },
  volcanic(x, W, H) { x.fillStyle = '#2a2226'; x.fillRect(0, 0, W, H); for (let k = 0; k < 30; k++) { x.fillStyle = pick(['#352a30', '#221a1e', '#3e3238']); x.beginPath(); x.ellipse(rand(0, W), rand(0, H), rand(10, 30), rand(6, 14), rand(0, 3), 0, 7); x.fill(); } x.strokeStyle = '#6a1606'; x.lineWidth = 4; for (let k = 0; k < 6; k++) { let px = rand(0, W), py = 0; x.beginPath(); x.moveTo(px, py); while (py < H) { px += rand(-12, 12); py += rand(10, 24); x.lineTo(px, py); } x.stroke(); } },
  stone(x, W, H) { x.fillStyle = '#4e4640'; x.fillRect(0, 0, W, H); const rows = 2, bh = H / rows; for (let r = 0; r < rows; r++) for (let k = -1; k < 6; k++) { const bw = W / 3, a = k * bw + (r % 2 ? bw / 2 : 0); rrect(x, a + 3, r * bh + 3, bw - 6, bh - 6, 6); x.fillStyle = pick(['#9c968f', '#a8a19a', '#8f8983', '#b3ada6']); x.fill(); const g = x.createLinearGradient(0, r * bh, 0, r * bh + bh); g.addColorStop(0, 'rgba(255,255,255,0.25)'); g.addColorStop(1, 'rgba(0,0,0,0.25)'); x.fillStyle = g; x.fill(); } },
  sand(x, W, H) { const g = x.createLinearGradient(0, 0, 0, H); g.addColorStop(0, '#e2b874'); g.addColorStop(1, '#b98a52'); x.fillStyle = g; x.fillRect(0, 0, W, H); for (let r = 0; r < 4; r++) { x.strokeStyle = 'rgba(120,80,40,0.25)'; x.lineWidth = 3; x.beginPath(); for (let t = 0; t <= W; t += 12) { const py = H * (0.3 + r * 0.18) + Math.sin(t * 0.03 + r) * 5; t ? x.lineTo(t, py) : x.moveTo(t, py); } x.stroke(); } for (let k = 0; k < 30; k++) { x.fillStyle = pick(['#a07848', '#8a6a4a', '#d0a46a']); x.beginPath(); x.ellipse(rand(0, W), rand(H * 0.3, H), rand(4, 9), rand(3, 6), 0, 0, 7); x.fill(); } },
  deck(x, W, H) { x.fillStyle = '#7a4a28'; x.fillRect(0, 0, W, H); for (let r = 0; r < 2; r++) { x.fillStyle = r ? '#6a3e22' : '#8a5530'; x.fillRect(0, r * H / 2 + 3, W, H / 2 - 6); for (let g = 0; g < 4; g++) { x.strokeStyle = 'rgba(50,25,10,0.3)'; x.lineWidth = 2; const y0 = r * H / 2 + rand(8, H / 2 - 8); x.beginPath(); x.moveTo(0, y0); x.lineTo(W, y0 + rand(-4, 4)); x.stroke(); } } x.fillStyle = '#2a1a10'; for (let t = 30; t < W; t += W / 3) for (const yy of [H * 0.25, H * 0.75]) { x.beginPath(); x.arc(t, yy, 4, 0, 7); x.fill(); } },
  metal(x, W, H) { x.fillStyle = '#4c566c'; x.fillRect(0, 0, W, H); const sh = H * 0.32; x.save(); x.beginPath(); x.rect(0, 0, W, sh); x.clip(); x.fillStyle = '#1c1c22'; x.fillRect(0, 0, W, sh); x.fillStyle = '#ffc83a'; for (let t = -sh; t < W + sh; t += sh * 1.4) { x.beginPath(); x.moveTo(t, sh); x.lineTo(t + sh * 0.7, sh); x.lineTo(t + sh * 1.4, 0); x.lineTo(t + sh * 0.7, 0); x.closePath(); x.fill(); } x.restore(); x.fillStyle = 'rgba(255,255,255,0.12)'; x.fillRect(0, sh, W, 3); for (let t = W / 6; t < W; t += W / 3) { rrect(x, t - 30, H * 0.5, 60, H * 0.3, 6); x.fillStyle = '#3a4255'; x.fill(); } },
};
SIDE.ice = SIDE.snow;
const SIDEGLOW = { volcanic(x, W, H) { x.fillStyle = '#000'; x.fillRect(0, 0, W, H); x.strokeStyle = '#ff5a14'; x.lineWidth = 3; x.shadowColor = '#ff6a1a'; x.shadowBlur = 8; for (let k = 0; k < 6; k++) { let px = rand(0, W), py = 0; x.beginPath(); x.moveTo(px, py); while (py < H) { px += rand(-12, 12); py += rand(10, 24); x.lineTo(px, py); } x.stroke(); } }, metal(x, W, H) { x.fillStyle = '#000'; x.fillRect(0, 0, W, H); x.fillStyle = '#39d8ff'; for (let t = W / 6; t < W; t += W / 3) x.fillRect(t - 22, H * 0.62, 44, 6); } };
const LOOK = { grass: { r: 0.95, n: 1.2 }, snow: { r: 0.5, n: 0.8 }, ice: { r: 0.22, n: 0.6 }, volcanic: { r: 0.8, n: 2.6 }, stone: { r: 0.88, n: 3.2 }, sand: { r: 0.97, n: 1.6 }, deck: { r: 0.8, n: 3 }, metal: { r: 0.42, m: 0.35, n: 2.2 } };

// the two materials of one ground (top, sides)
export function floorMats(kind) {
  if (cache[kind]) return cache[kind];
  const lite = save.quality === 'low', S = lite ? 512 : 1024, lk = LOOK[kind];
  const [cv, x] = canvas(S, S); TOP[kind](x, S);
  const top = new THREE.MeshStandardMaterial({ map: tex(cv), roughness: lk.r, metalness: lk.m || 0 });
  if (!lite) { top.normalMap = normalFrom(cv, lk.n); top.normalScale.set(1, 1); }
  if (kind === 'metal') { top.emissiveMap = metalGlow(S); top.emissive = new THREE.Color(0xffffff); top.emissiveIntensity = 0.9; }
  if (kind === 'volcanic') { const [gc, gx] = canvas(S, S); volcanic(gx, S, true); top.emissiveMap = tex(gc); top.emissive = new THREE.Color(0xffffff); top.emissiveIntensity = 1.1; }
  const W = lite ? 384 : 768, H = W / 3, [sc, sx] = canvas(W, H); SIDE[kind](sx, W, H);
  const side = new THREE.MeshStandardMaterial({ map: tex(sc), roughness: lk.r, metalness: lk.m || 0 });
  if (SIDEGLOW[kind]) { const [gc, gx] = canvas(W, H); SIDEGLOW[kind](gx, W, H); side.emissiveMap = tex(gc); side.emissive = new THREE.Color(0xffffff); side.emissiveIntensity = 0.9; }
  return (cache[kind] = { top, side });
}
// one island's box: the picture repeats every two tiles (T) on top, every half tile on the sides
export function floorSlab(kind, x0, z0, w, d, yTop, h, T) {
  const g = new THREE.BoxGeometry(w, h, d), p = g.attributes.position, n = g.attributes.normal, uv = g.attributes.uv;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i) + w / 2, y = p.getY(i) + h / 2, z = p.getZ(i) + d / 2;
    if (Math.abs(n.getY(i)) > 0.5) uv.setXY(i, x / (2 * T), 1 - z / (2 * T));
    else if (Math.abs(n.getX(i)) > 0.5) uv.setXY(i, z / (T / 2) * Math.sign(n.getX(i)), y / h);
    else uv.setXY(i, x / (T / 2) * -Math.sign(n.getZ(i)), y / h);
  }
  // two draw calls per island, not six: the top face first, then all the sides together
  const idx = g.index.array, gr = g.groups, top0 = gr[2], order = [];
  for (let k = top0.start; k < top0.start + top0.count; k++) order.push(idx[k]);
  gr.forEach((q, i) => { if (i !== 2) for (let k = q.start; k < q.start + q.count; k++) order.push(idx[k]); });
  g.setIndex(order); g.clearGroups(); g.addGroup(0, top0.count, 0); g.addGroup(top0.count, order.length - top0.count, 1);
  const { top, side } = floorMats(kind), m = new THREE.Mesh(g, [top, side]);
  m.position.set(x0 + w / 2, yTop - h / 2, z0 + d / 2); m.castShadow = true; m.receiveShadow = true;
  return m;
}
// a bridge of the world's ground from (xa, za) to (xb, zb): its top is at yTop
export function floorBridge(kind, xa, za, xb, zb, yTop, w, h, T) {
  const len = Math.hypot(xb - xa, zb - za), m = floorSlab(kind, 0, 0, w, len, 0, h, T);
  m.position.set((xa + xb) / 2, yTop - h / 2, (za + zb) / 2); m.rotation.y = Math.atan2(xb - xa, zb - za);
  return m;
}
