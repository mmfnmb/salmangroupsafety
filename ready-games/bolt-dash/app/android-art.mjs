// Puts the icon and the opening picture from store/art/ into the Android app (android/app/src/main/res).
// Run it after `npm run art`:  node android-art.mjs
import sharp from 'sharp';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const art = (f) => path.join(here, 'store/art', f);
const res = path.join(here, 'android/app/src/main/res');
if (!fs.existsSync(res)) { console.error('No android/ folder yet: run `npx cap add android` first.'); process.exit(1); }

// adaptive icon layers are 108 dp; the old square/round icons are 48 dp
const dens = { mdpi: 1, hdpi: 1.5, xhdpi: 2, xxhdpi: 3, xxxhdpi: 4 };
// the monochrome layer is white where Bolt is; Android paints it in the phone's theme colour
const monoSrc = await sharp(art('icon-monochrome.png')).ensureAlpha().extractChannel('alpha').toBuffer();
const white = await sharp({ create: { width: 1024, height: 1024, channels: 3, background: '#ffffff' } }).joinChannel(monoSrc).png().toBuffer();
const round = Buffer.from('<svg width="1024" height="1024"><circle cx="512" cy="512" r="512"/></svg>');
for (const [d, k] of Object.entries(dens)) {
  const dir = path.join(res, 'mipmap-' + d); fs.mkdirSync(dir, { recursive: true });
  const L = Math.round(108 * k), S = Math.round(48 * k);
  await sharp(art('icon-background.png')).resize(L, L).webp({ quality: 90 }).toFile(path.join(dir, 'ic_launcher_background.webp'));
  await sharp(art('icon-foreground.png')).resize(L, L).webp({ quality: 90 }).toFile(path.join(dir, 'ic_launcher_foreground.webp'));
  await sharp(white).resize(L, L).webp({ quality: 90 }).toFile(path.join(dir, 'ic_launcher_monochrome.webp'));
  // phones older than Android 8: the full picture, square and round
  const full = await sharp(art('icon-background.png')).composite([{ input: art('icon-foreground.png') }]).png().toBuffer();
  await sharp(full).resize(S, S).png().toFile(path.join(dir, 'ic_launcher.png'));
  const rounded = await sharp(full).composite([{ input: round, blend: 'dest-in' }]).png().toBuffer();
  await sharp(rounded).resize(S, S).png().toFile(path.join(dir, 'ic_launcher_round.png'));
  for (const f of ['ic_launcher_background.png', 'ic_launcher_foreground.png']) fs.rmSync(path.join(dir, f), { force: true });
}
const adaptive = `<?xml version="1.0" encoding="utf-8"?>
<!-- Bolt's face on the sunburst; the monochrome layer is for themed icons (Android 13+). Made by android-art.mjs -->
<adaptive-icon xmlns:android="http://schemas.android.com/apk/res/android">
    <background android:drawable="@mipmap/ic_launcher_background" />
    <foreground android:drawable="@mipmap/ic_launcher_foreground" />
    <monochrome android:drawable="@mipmap/ic_launcher_monochrome" />
</adaptive-icon>
`;
fs.mkdirSync(path.join(res, 'mipmap-anydpi-v26'), { recursive: true });
for (const n of ['ic_launcher', 'ic_launcher_round']) fs.writeFileSync(path.join(res, 'mipmap-anydpi-v26', n + '.xml'), adaptive);

// the opening picture (shown by phones older than Android 12; newer ones show the icon on purple)
const splash = { 'drawable': [320, 480] };
const sz = { ldpi: [240, 320], mdpi: [320, 480], hdpi: [480, 800], xhdpi: [720, 1280], xxhdpi: [960, 1600], xxxhdpi: [1280, 1920] };
for (const [d, [w, h]] of Object.entries(sz)) { splash['drawable-port-' + d] = [w, h]; splash['drawable-land-' + d] = [h, w]; }
for (const [dir, [w, h]] of Object.entries(splash)) {
  fs.mkdirSync(path.join(res, dir), { recursive: true });
  fs.rmSync(path.join(res, dir, 'splash.png'), { force: true });
  await sharp(art('splash.jpg')).resize(w, h, { fit: 'cover' }).webp({ quality: 82 }).toFile(path.join(res, dir, 'splash.webp'));
}
console.log('Android icons and opening picture updated.');
