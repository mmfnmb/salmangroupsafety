// Makes www/: the game the way the Android app opens it (Capacitor copies www/ into the app).
// Run it after building the game (cd .. && npm run build): node make-www.mjs
//  - the page is the built game, ../dist/bolt-dash.html, as www/index.html
//  - the fonts come from the phone (www/fonts) instead of the internet, so the app works with no internet at all
//  - the game's big files: ../dist/world (models, voices, music) and ../media (the films)
//  - an app manifest, icons and a small offline helper (sw.js), so the same folder also works as a web app on any host
import { readFileSync, writeFileSync, mkdirSync, cpSync, rmSync, existsSync, readdirSync, statSync } from 'node:fs';

const W = 'www', FS = 'node_modules/@fontsource';
rmSync(W, { recursive: true, force: true }); mkdirSync(`${W}/fonts`, { recursive: true });
if (!existsSync('../dist/bolt-dash.html')) { console.error('Build the game first: cd .. && npm run build'); process.exit(1); }
let html = readFileSync('../dist/bolt-dash.html', 'utf8');

// fonts: the same families and weights the game asks Google Fonts for (all Open Font License)
const FONTS = [['lilita-one', ['400']], ['nunito', ['600', '800', '900']], ['lalezar', ['400']], ['cairo', ['600', '800', '900']]];
let css = '/* Fonts from Fontsource (SIL Open Font License 1.1): Lilita One, Nunito, Lalezar, Cairo */\n';
for (const [f, weights] of FONTS) for (const w of weights) {
  css += readFileSync(`${FS}/${f}/${w}.css`, 'utf8')
    .replace(/,\s*url\(\.\/files\/[^)]+\.woff\)\s*format\(['"]?woff['"]?\)/g, '')
    .replace(/url\(\.\/files\/([^)]+\.woff2)\)/g, (_, file) => { cpSync(`${FS}/${f}/files/${file}`, `${W}/fonts/${file}`); return `url(./${file})`; });
  if (!existsSync(`${W}/fonts/OFL-${f}.txt`)) cpSync(`${FS}/${f}/LICENSE`, `${W}/fonts/OFL-${f}.txt`);
}
writeFileSync(`${W}/fonts/fonts.css`, css);
const gf = /<link rel="preconnect" href="https:\/\/fonts\.googleapis\.com">\s*<link rel="preconnect" href="https:\/\/fonts\.gstatic\.com" crossorigin>\s*<link rel="stylesheet" href="https:\/\/fonts\.googleapis\.com\/css2[^"]*">/;
if (!gf.test(html)) { console.error('The Google Fonts lines in the page changed: update make-www.mjs'); process.exit(1); }
html = html.replace(gf, '<link rel="stylesheet" href="fonts/fonts.css">');

// app look: the colour of the phone's bars, the manifest and icons (for the web-app copy; the Android app has its own icons)
html = html.replace('<title>Bolt Dash</title>', `<title>Bolt Dash</title>
<meta name="theme-color" content="#7b4dff">
<link rel="manifest" href="manifest.webmanifest">
<link rel="icon" type="image/png" sizes="192x192" href="icons/icon-192.png">
<link rel="apple-touch-icon" href="icons/icon-192.png">`);
// the offline helper only for the web copy: inside the Android app every file is already on the phone
html = html.replace('</body>', `<script>if(!window.Capacitor&&'serviceWorker' in navigator&&location.protocol==='https:')navigator.serviceWorker.register('sw.js').catch(()=>{});</script>\n</body>`);
writeFileSync(`${W}/index.html`, html);

// the big files
cpSync('../dist/world', `${W}/world`, { recursive: true });
mkdirSync(`${W}/media`, { recursive: true });
for (const f of readdirSync('../media')) if (/\.(mp4|json)$/.test(f)) cpSync(`../media/${f}`, `${W}/media/${f}`);

// icons (made by store/make-art.js) and the manifest
mkdirSync(`${W}/icons`, { recursive: true });
for (const f of ['icon-192.png', 'icon-512.png', 'icon-maskable-512.png']) if (existsSync(`store/art/${f}`)) cpSync(`store/art/${f}`, `${W}/icons/${f}`);
writeFileSync(`${W}/manifest.webmanifest`, JSON.stringify({
  name: 'Bolt Dash', short_name: 'Bolt Dash', description: 'A bright 3D cartoon party game: races, survival rounds, team games, a story and your own home.',
  start_url: './', scope: './', display: 'fullscreen', orientation: 'any', background_color: '#5fcfff', theme_color: '#7b4dff',
  icons: [{ src: 'icons/icon-192.png', sizes: '192x192', type: 'image/png' }, { src: 'icons/icon-512.png', sizes: '512x512', type: 'image/png' },
    { src: 'icons/icon-maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' }],
}, null, 2));
// sw.js: keeps what was opened once, so the web copy also plays with no internet (a new version replaces the old files)
const ver = Date.now().toString(36);
writeFileSync(`${W}/sw.js`, `const V='bolt-dash-${ver}';
self.addEventListener('install',e=>{e.waitUntil(caches.open(V).then(c=>c.addAll(['./','index.html','fonts/fonts.css','manifest.webmanifest'])).then(()=>self.skipWaiting()));});
self.addEventListener('activate',e=>{e.waitUntil(caches.keys().then(ks=>Promise.all(ks.filter(k=>k!==V).map(k=>caches.delete(k)))).then(()=>self.clients.claim()));});
self.addEventListener('fetch',e=>{const r=e.request;if(r.method!=='GET'||new URL(r.url).origin!==location.origin||r.headers.has('range'))return;
e.respondWith(caches.open(V).then(c=>c.match(r).then(hit=>hit||fetch(r).then(res=>{if(res.ok&&res.status===200)c.put(r,res.clone());return res;}))));});
`);

// how big the app's files are
const size = (p) => { const s = statSync(p); return s.isDirectory() ? readdirSync(p).reduce((a, f) => a + size(`${p}/${f}`), 0) : s.size; };
console.log(`www/ ready: ${(size(W) / 1e6).toFixed(1)} MB (page ${(statSync(`${W}/index.html`).size / 1e6).toFixed(1)} MB, world ${(size(`${W}/world`) / 1e6).toFixed(1)} MB, films ${(size(`${W}/media`) / 1e6).toFixed(1)} MB)`);
