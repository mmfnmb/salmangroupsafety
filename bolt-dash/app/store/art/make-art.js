// Photographs compose.html into the store and app pictures (needs Playwright and www/ made by make-www.mjs).
//   node make-art.js            -> icon-512.png, icon-192.png, icon-maskable-512.png, icon-foreground.png, icon-background.png,
//                                  icon-monochrome.png, splash.png, feature-graphic.png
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
    await page.locator('#c').screenshot({ path: out(file), omitBackground: !!transparent });
    console.log('made', file);
  };
  await shoot('icon', 1024, 1024, 'icon-1024.png');
  await shoot('bg', 1024, 1024, 'icon-background.png');
  await shoot('fg', 1024, 1024, 'icon-foreground.png', true);
  await shoot('mono', 1024, 1024, 'icon-monochrome.png', true);
  await shoot('splash', 2732, 2732, 'splash.png');
  const feat = process.env.FEATURE_IMG; if (feat) await shoot('feature?img=' + encodeURIComponent(feat), 1024, 500, 'feature-graphic.png');
  if (process.env.SHOTS) {
    for (const s of JSON.parse(fs.readFileSync(process.env.SHOTS, 'utf8'))) {
      const q = new URLSearchParams({ img: s.img, cap: s.cap, w: s.w || 1920, h: s.h || 1080, rtl: s.rtl ? '1' : '0', bolt: s.bolt || '' });
      await shoot('shot?' + q, s.w || 1920, s.h || 1080, s.out);
    }
  }
  await b.close();
})();
