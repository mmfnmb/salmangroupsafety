// Photographs compose.html into the store and app pictures (needs Playwright and www/ made by make-www.mjs).
//   node make-art.js            -> icon-512.png, icon-192.png, icon-maskable-512.png, icon-foreground.png, icon-background.png,
//                                  icon-monochrome.png, splash.jpg, feature-graphic.png
//   SHOTS=shots.json node make-art.js  -> the framed screenshots listed in shots.json as well
const { chromium } = require('playwright');
const fs = require('fs'), path = require('path');
const here = __dirname, out = (f) => path.join(here, f);
(async () => {
  const b = await chromium.launch();
  const page = await b.newPage({ deviceScaleFactor: 1 });
  let n = 0;
  const shoot = async (hash, w, h, file, transparent) => {
    await page.setViewportSize({ width: w, height: h });
    await page.goto('file://' + path.join(here, 'compose.html') + '?n=' + (n++) + '#' + hash); // (a new query each time: a new hash alone would not reload the page)
    await page.evaluate(() => document.fonts.ready);
    await page.waitForFunction(() => [...document.images].every((i) => i.complete));
    await page.waitForTimeout(150);
    fs.mkdirSync(path.dirname(out(file)), { recursive: true });
    await page.locator('#c').screenshot({ path: out(file), omitBackground: !!transparent, ...(file.endsWith('.jpg') ? { type: 'jpeg', quality: file.startsWith('splash') ? 86 : 90 } : {}) });
    console.log('made', file);
  };
  await shoot('icon', 1024, 1024, 'icon-1024.png');
  await shoot('bg', 1024, 1024, 'icon-background.png');
  await shoot('fg', 1024, 1024, 'icon-foreground.png', true);
  await shoot('mono', 1024, 1024, 'icon-monochrome.png', true);
  await shoot('splash', 2732, 2732, 'splash.jpg');
  // the store icon is 512 x 512; the web-app copy needs 192 too, and a "maskable" one (Bolt inside the safe circle, no text)
  const sharp = require('sharp');
  await sharp(out('icon-1024.png')).resize(512, 512).png().toFile(out('icon-512.png'));
  await sharp(out('icon-1024.png')).resize(192, 192).png().toFile(out('icon-192.png'));
  const fg512 = await sharp(out('icon-foreground.png')).resize(512, 512).png().toBuffer();
  await sharp(out('icon-background.png')).resize(512, 512).composite([{ input: fg512 }]).png().toFile(out('icon-maskable-512.png'));
  console.log('made icon-512.png, icon-192.png, icon-maskable-512.png');
  const feat = process.env.FEATURE_IMG;
  if (feat) { await shoot('feature?img=' + encodeURIComponent(feat), 1024, 500, 'feature-graphic.png'); await shoot('feature?en=1&img=' + encodeURIComponent(feat), 1024, 500, 'feature-graphic-en.png'); }
  if (process.env.SHOTS) {
    for (const s of JSON.parse(fs.readFileSync(path.resolve(here, process.env.SHOTS), 'utf8'))) {
      const q = new URLSearchParams({ img: s.img.startsWith('/') ? s.img : 'file://' + path.join(here, s.img), cap: s.cap, w: s.w || 1920, h: s.h || 1080, rtl: s.rtl ? '1' : '0', bolt: s.bolt || '' });
      await shoot('shot?' + q, s.w || 1920, s.h || 1080, s.out);
    }
  }
  await b.close();
})();
