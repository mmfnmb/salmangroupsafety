// Outfits that are worn ON Bolt's body: a top (shirt, hoodie, armour...) and a bottom (pants, shorts + shoes).
// They are not stuck-on models: each one is a thin copy of Bolt's own skin, pushed out a little and bound to the same
// bones, so it bends with every step, from the front, the side and the back. The pattern is drawn by a shader in the
// body's own (rest) space, so it stays glued to the cloth while Bolt moves, and the edges (hems, cuffs) are clean lines.
import { THREE } from './core.js';
import { t } from './i18n.js';

// kinds: top = tee (short sleeves), long (long sleeves), vest (no sleeves), hoodie (long + hood), armor (long, metal)
//        bottom = pants (to the ankles), shorts
// patterns (pat): solid, stripes, dots, stars, checks, zigzag, hearts, camo, flames, tiger, spots, diagonal, scales,
//        panels, fade, space, hero, plaid, bolt, sport
const PAT = { solid: 0, stripes: 1, dots: 2, stars: 3, checks: 4, zigzag: 5, hearts: 6, camo: 7, flames: 8, tiger: 9, spots: 10, diagonal: 11, scales: 12, panels: 13, fade: 14, space: 15, hero: 16, plaid: 17, bolt: 18, sport: 19, web: 20, belly: 21, rainbow: 22, bands: 23, leopard: 24, lava: 25, waves: 26, ice: 27, tux: 28, bones: 29, panda: 30, stripe: 31, knight: 41, quarters: 38, viking: 39, santa: 40, whiskers: 32, blush: 33, warpaint: 34, starpaint: 35, freckles: 36, heartpaint: 37 };
const HK = { hoodie: 0, beanie: 1, band: 2, helmet: 3, mask: 4, paint: 5 };
const T = (id, name, price, kind, pat, c, o = {}) => ({ id, slot: 'top', suit: true, name, price, kind, pat, c, ...o });
const B = (id, name, price, kind, pat, c, o = {}) => ({ id, slot: 'bottom', suit: true, name, price, kind, pat, c, ...o });
// hats and face things that are also worn on the skin (same trick as the outfits)
const H = (id, slot, name, price, kind, pat, c, o = {}) => ({ id, slot, name, price, suit: true, kind, pat, c, ...o });
export const SKIN_ACCS = [
  H('g-beanie', 'head', t('Striped Beanie'), 90, 'beanie', 'stripes', [0xe8303a, 0xffffff, 0], { scale: 0.9, trim: 0xffffff }),
  H('g-beanie2', 'head', t('Cozy Beanie'), 80, 'beanie', 'solid', [0x2a3a8a, 0, 0], { trim: 0xffd23f }),
  H('g-band', 'head', t('Sport Headband'), 60, 'band', 'stripes', [0xffffff, 0xe8303a, 0], { scale: 0.55 }),
  H('g-helmet', 'head', t('Racing Helmet'), 260, 'helmet', 'stripe', [0xe8303a, 0xffffff, 0], { trim: 0x1a1a1a, rough: 0.22, noEars: true }),
  H('g-mask', 'face', t('Hero Mask'), 120, 'mask', 'solid', [0x1a1a24, 0, 0], { rough: 0.4 }),
  H('g-mask2', 'face', t('Red Mask'), 120, 'mask', 'solid', [0xd8261c, 0, 0], { rough: 0.4 }),
  H('g-whiskers', 'face', t('Cat Whiskers'), 50, 'paint', 'whiskers', [0x1a1a24, 0, 0]),
  H('g-blush', 'face', t('Rosy Cheeks'), 50, 'paint', 'blush', [0xff6f9a, 0, 0]),
  H('g-warpaint', 'face', t('Face Stripes'), 60, 'paint', 'warpaint', [0x1d8fd6, 0, 0], { glow: 0.2 }),
  H('g-starpaint', 'face', t('Star Paint'), 80, 'paint', 'starpaint', [0xffd23f, 0, 0], { glow: 0.5 }),
  H('g-freckles', 'face', t('Freckles'), 40, 'paint', 'freckles', [0x8a4a2a, 0, 0]),
  H('g-heartpaint', 'face', t('Heart Paint'), 60, 'paint', 'heartpaint', [0xff3f7f, 0, 0], { glow: 0.3 }),
];
export const SUITS = [
  T('t-santa', t('Santa Coat'), 320, 'long', 'santa', [0xd8202a, 0x16161e, 0xffd23f, 0xffffff], {}),
  B('p-santa', t('Santa Pants'), 260, 'pants', 'santa', [0xd8202a, 0x16161e, 0], { shoes: 0x16161e }),
  T('t-viking', t('Viking Tunic'), 280, 'long', 'viking', [0x8a3324, 0x4a2a16, 0xe0a83a, 0xe0ccaa], { trim: 0x4a2a16 }),
  B('p-viking', t('Viking Trousers'), 240, 'pants', 'viking', [0x6a5c4c, 0x3a2414, 0], { shoes: 0xd9c4a0 }),
  // the old armours are now real armour you wear (same ids, so anyone who bought them keeps them)
  T('b-vest', t('Leather Vest'), 120, 'vest', 'panels', [0x7a4a2a, 0x4a2a16, 0xd9a35a], { trim: 0x4a2a16, scale: 3.2, rough: 0.7 }),
  T('b-iron', t('Knight Armor'), 220, 'armor', 'knight', [0xc3cad6, 0x5a6270, 0x1d4fb8, 0xffc83a], { trim: 0x5a6270, metal: 0.85, rough: 0.3 }),
  T('b-ninja', t('Ninja Armor'), 250, 'long', 'scales', [0x1c1c24, 0x3a3a48, 0xc0202a], { trim: 0xc0202a, scale: 1.6, rough: 0.6 }),
  T('b-gold', t('Gold Armor'), 350, 'armor', 'panels', [0xffc21a, 0xb07a00, 0xfff1b8], { trim: 0xb07a00, scale: 2.6, metal: 1, rough: 0.22, glow: 0.08 }),
  T('t-tee', t('Red T-Shirt'), 40, 'tee', 'solid', [0xe8303a, 0, 0], { trim: 0xffffff }),
  T('t-sailor', t('Sailor Shirt'), 70, 'tee', 'stripes', [0xffffff, 0x1d4fb8, 0], { scale: 0.75, trim: 0x1d4fb8 }),
  T('t-bee', t('Bee Sweater'), 90, 'long', 'stripes', [0xffcc1f, 0x1a1a1a, 0], { scale: 1.1, trim: 0x1a1a1a }),
  T('t-dots', t('Polka Dots'), 80, 'tee', 'dots', [0xff4f9a, 0xffffff, 0], { scale: 2.4, trim: 0xffffff }),
  T('t-pjs', t('Star Pajamas'), 120, 'long', 'stars', [0x2a3a8a, 0xffe14a, 0], { scale: 2.6, trim: 0xffe14a }),
  T('t-hero', t('Hero Suit'), 200, 'long', 'hero', [0x1d6fe8, 0xffd23f, 0xe8303a], { trim: 0xe8303a }),
  T('t-chef', t('Chef Jacket'), 110, 'long', 'solid', [0xffffff, 0, 0], { trim: 0x1a1a1a }),
  T('t-hoodie', t('Cozy Hoodie'), 150, 'hoodie', 'solid', [0x7a5cff, 0, 0], { trim: 0xffffff }),
  T('t-dino', t('Dino Hoodie'), 260, 'hoodie', 'scales', [0x3fbf4a, 0x2a8a35, 0xffe14a], { scale: 1.5, trim: 0xffe14a }),
  T('t-tiger', t('Tiger Hoodie'), 260, 'hoodie', 'tiger', [0xff8a1f, 0x1a1a1a, 0xfff1dc], { trim: 0xfff1dc }),
  T('t-cow', t('Cow Hoodie'), 240, 'hoodie', 'spots', [0xffffff, 0x1a1a1a, 0], { trim: 0xff9ab8 }),
  T('t-camo', t('Camo Jacket'), 140, 'long', 'camo', [0x5a7a3a, 0x3a4a22, 0xa89a6a], { trim: 0x3a4a22 }),
  T('t-flame', t('Flame Shirt'), 300, 'tee', 'flames', [0x1a1a1a, 0xff5a1f, 0xffd23f], { trim: 0xff5a1f, glow: 0.35 }),
  T('t-hearts', t('Heart Sweater'), 130, 'long', 'hearts', [0xffd0e2, 0xff3f7f, 0], { scale: 2.2, trim: 0xff3f7f }),
  T('t-zig', t('Zigzag Sweater'), 120, 'long', 'zigzag', [0x1fc98e, 0xffffff, 0], { scale: 1.1, trim: 0xffffff }),
  T('t-plaid', t('Plaid Shirt'), 120, 'long', 'plaid', [0xd8261c, 0x1a1a1a, 0xffcc1f], { scale: 1.3, trim: 0x1a1a1a }),
  T('t-space', t('Space Suit'), 400, 'hoodie', 'space', [0x0a0820, 0x6a4cff, 0xffffff], { trim: 0xc0c8ff, glow: 0.5 }),
  T('t-robot', t('Robot Body'), 320, 'armor', 'panels', [0x9fb4c8, 0x4a5a70, 0x55e8ff], { trim: 0x55e8ff, scale: 2.0, metal: 0.7, rough: 0.35, glow: 0.12 }),
  T('t-bolt', t('Lightning Tee'), 160, 'tee', 'bolt', [0x2a1a55, 0xffd23f, 0], { trim: 0xffd23f, glow: 0.15 }),
  T('t-sport', t('Track Jacket'), 130, 'long', 'sport', [0x1d8fd6, 0xffffff, 0], { trim: 0xffffff }),
  T('t-candy', t('Candy Stripes'), 150, 'long', 'diagonal', [0xffffff, 0xff3f6a, 0], { scale: 1.0, trim: 0xff3f6a }),
  T('t-fade', t('Sunset Fade'), 140, 'long', 'fade', [0xff4f9a, 0xffcc1f, 0], { trim: 0xffffff }),
  // web suits (our own: black, green and purple webs)
  T('t-web', t('Web Suit'), 450, 'hoodie', 'web', [0x15151c, 0xe8e8f0, 0], { trim: 0x55555f, rough: 0.55 }),
  T('t-webtox', t('Toxic Spider'), 450, 'hoodie', 'web', [0x1f6a2a, 0x0e0e12, 0], { trim: 0x0e0e12, rough: 0.55, glow: 0.05 }),
  T('t-webroyal', t('Royal Spider'), 500, 'hoodie', 'web', [0x4a1a8a, 0xffd23f, 0], { trim: 0xffd23f, rough: 0.5, glow: 0.08 }),
  // animals
  T('t-penguin', t('Penguin Hoodie'), 220, 'hoodie', 'belly', [0x1a1a24, 0xffffff, 0], { trim: 0xff9a1f }),
  T('t-panda', t('Panda Hoodie'), 240, 'hoodie', 'panda', [0xffffff, 0x1a1a1a, 0], { trim: 0x1a1a1a }),
  T('t-shark', t('Shark Hoodie'), 260, 'hoodie', 'belly', [0x6a8aa8, 0xf4f8ff, 0], { trim: 0xf4f8ff }),
  T('t-frog', t('Frog Hoodie'), 200, 'hoodie', 'belly', [0x4fcf3a, 0xd8f5a0, 0], { trim: 0xff5a7a }),
  T('t-leopard', t('Leopard Jacket'), 260, 'long', 'leopard', [0xe8b04a, 0x2a1a0a, 0xb07a2a], { scale: 2.0, trim: 0x2a1a0a }),
  T('t-zebra', t('Zebra Hoodie'), 240, 'hoodie', 'tiger', [0xffffff, 0x1a1a1a, 0xffffff], { trim: 0x1a1a1a }),
  T('t-ladybug', t('Ladybug Shirt'), 140, 'tee', 'dots', [0xe8202a, 0x1a1a1a, 0], { scale: 3.2, trim: 0x1a1a1a }),
  // jobs and adventures
  T('t-fire', t('Firefighter Jacket'), 240, 'long', 'bands', [0xd8261c, 0xffe14a, 0xe0e0e0], { trim: 0xffe14a }),
  T('t-astro', t('Astronaut Suit'), 380, 'armor', 'bands', [0xf4f6fa, 0xff7a1f, 0x9aa4b4], { trim: 0x9aa4b4, rough: 0.55 }),
  T('t-tux', t('Tuxedo'), 300, 'long', 'tux', [0x16161e, 0xffffff, 0xd8261c], { trim: 0x16161e, rough: 0.5 }),
  T('t-pirate', t('Pirate Shirt'), 180, 'long', 'stripes', [0xfff1dc, 0xd8261c, 0], { scale: 0.9, trim: 0x1a1a1a }),
  T('t-skel', t('Skeleton Suit'), 260, 'hoodie', 'bones', [0x141418, 0xf4f0e0, 0], { trim: 0xf4f0e0, glow: 0.06 }),
  // magic and nature
  T('t-rainbow', t('Rainbow Sweater'), 260, 'long', 'rainbow', [0xffffff, 0, 0], { scale: 1.0, trim: 0xffffff }),
  T('t-lava', t('Lava Armor'), 420, 'armor', 'lava', [0x2a0e08, 0xff5a1f, 0xffd23f], { trim: 0xff8a1f, rough: 0.9, glow: 0.6 }),
  T('t-ice', t('Ice Armor'), 420, 'armor', 'ice', [0x6fc4ff, 0xe8f8ff, 0x4fb8ff], { scale: 1.6, trim: 0xffffff, rough: 0.15, glow: 0.12 }),
  T('t-wave', t('Ocean Waves'), 160, 'long', 'waves', [0x1d8fd6, 0xbfeaff, 0], { scale: 1.0, trim: 0xffffff }),
  T('t-galaxy', t('Galaxy Hoodie'), 450, 'hoodie', 'space', [0x1a0a3a, 0xff4fb8, 0xffffff], { trim: 0xff4fb8, glow: 0.55 }),
  B('p-jeans', t('Blue Jeans'), 60, 'pants', 'solid', [0x2a4a8a, 0, 0], { trim: 0x1a2a5a, shoes: 0xffffff }),
  B('p-shorts', t('Red Shorts'), 40, 'shorts', 'solid', [0xe8303a, 0, 0], { trim: 0xffffff, shoes: 0xe8303a }),
  B('p-sailor', t('Sailor Pants'), 70, 'pants', 'solid', [0x1d4fb8, 0, 0], { trim: 0xffffff, shoes: 0x1a1a1a }),
  B('p-bee', t('Bee Shorts'), 80, 'shorts', 'stripes', [0xffcc1f, 0x1a1a1a, 0], { scale: 1.0, trim: 0x1a1a1a, shoes: 0x1a1a1a }),
  B('p-pjs', t('Star Pajama Pants'), 110, 'pants', 'stars', [0x2a3a8a, 0xffe14a, 0], { scale: 2.4, trim: 0xffe14a, shoes: 0x8fd0ff }),
  B('p-hero', t('Hero Pants'), 180, 'pants', 'sport', [0xe8303a, 0xffd23f, 0], { trim: 0xffd23f, shoes: 0xe8303a }),
  B('p-chef', t('Chef Pants'), 100, 'pants', 'checks', [0xffffff, 0x1a1a1a, 0], { scale: 0.9, shoes: 0x1a1a1a }),
  B('p-dino', t('Dino Legs'), 220, 'pants', 'scales', [0x3fbf4a, 0x2a8a35, 0], { scale: 1.4, trim: 0xffe14a, shoes: 0xffe14a }),
  B('p-tiger', t('Tiger Pants'), 220, 'pants', 'tiger', [0xff8a1f, 0x1a1a1a, 0], { trim: 0xfff1dc, shoes: 0xfff1dc }),
  B('p-cow', t('Cow Pants'), 200, 'pants', 'spots', [0xffffff, 0x1a1a1a, 0], { trim: 0xff9ab8, shoes: 0x4a3a2a }),
  B('p-camo', t('Camo Pants'), 130, 'pants', 'camo', [0x5a7a3a, 0x3a4a22, 0xa89a6a], { shoes: 0x3a2a1a }),
  B('p-flame', t('Flame Pants'), 280, 'pants', 'flames', [0x1a1a1a, 0xff5a1f, 0xffd23f], { glow: 0.35, shoes: 0xff5a1f }),
  B('p-iron', t('Knight Legs'), 180, 'pants', 'knight', [0xc3cad6, 0x5a6270, 0x1d4fb8, 0xffc83a], { metal: 0.85, rough: 0.3, shoes: 0x8a92a0 }),
  B('p-gold', t('Gold Legs'), 340, 'pants', 'panels', [0xffc21a, 0xb07a00, 0xfff1b8], { scale: 2.4, metal: 1, rough: 0.22, glow: 0.08, shoes: 0xb07a00 }),
  B('p-space', t('Space Pants'), 380, 'pants', 'space', [0x0a0820, 0x6a4cff, 0xffffff], { glow: 0.5, trim: 0xc0c8ff, shoes: 0xc0c8ff }),
  B('p-robot', t('Robot Legs'), 300, 'pants', 'panels', [0x9fb4c8, 0x4a5a70, 0x55e8ff], { scale: 2.0, metal: 0.7, rough: 0.35, glow: 0.12, trim: 0x55e8ff, shoes: 0x4a5a70 }),
  B('p-sport', t('Track Pants'), 120, 'pants', 'sport', [0x1a1a1a, 0xffffff, 0], { shoes: 0xffffff }),
  B('p-plaid', t('Plaid Shorts'), 100, 'shorts', 'plaid', [0x1d4fb8, 0x1a1a1a, 0xffffff], { scale: 1.2, shoes: 0x7a4a2a }),
  B('p-candy', t('Candy Pants'), 140, 'pants', 'diagonal', [0xffffff, 0xff3f6a, 0], { scale: 1.0, shoes: 0xff3f6a }),
  B('p-ninja', t('Ninja Pants'), 230, 'pants', 'solid', [0x1c1c24, 0, 0], { trim: 0xc0202a, shoes: 0x1c1c24 }),
  B('p-zig', t('Zigzag Pants'), 110, 'pants', 'zigzag', [0x1fc98e, 0xffffff, 0], { scale: 1.1, shoes: 0xffffff }),
  B('p-web', t('Web Pants'), 400, 'pants', 'web', [0x15151c, 0xe8e8f0, 0], { shoes: 0x15151c, rough: 0.55 }),
  B('p-webtox', t('Toxic Spider Pants'), 400, 'pants', 'web', [0x1f6a2a, 0x0e0e12, 0], { shoes: 0x0e0e12, rough: 0.55 }),
  B('p-webroyal', t('Royal Spider Pants'), 450, 'pants', 'web', [0x4a1a8a, 0xffd23f, 0], { shoes: 0xffd23f, rough: 0.5 }),
  B('p-penguin', t('Penguin Feet'), 160, 'pants', 'solid', [0x1a1a24, 0, 0], { shoes: 0xff9a1f }),
  B('p-panda', t('Panda Legs'), 180, 'pants', 'solid', [0x1a1a1a, 0, 0], { shoes: 0x1a1a1a }),
  B('p-shark', t('Shark Tail Pants'), 200, 'pants', 'solid', [0x6a8aa8, 0, 0], { trim: 0xf4f8ff, shoes: 0xf4f8ff }),
  B('p-frog', t('Frog Legs'), 160, 'pants', 'solid', [0x4fcf3a, 0, 0], { shoes: 0xd8f5a0 }),
  B('p-leopard', t('Leopard Pants'), 220, 'pants', 'leopard', [0xe8b04a, 0x2a1a0a, 0xb07a2a], { scale: 2.0, shoes: 0x2a1a0a }),
  B('p-zebra', t('Zebra Pants'), 200, 'pants', 'tiger', [0xffffff, 0x1a1a1a, 0xffffff], { shoes: 0x1a1a1a }),
  B('p-fire', t('Firefighter Pants'), 200, 'pants', 'bands', [0xd8261c, 0xffe14a, 0xe0e0e0], { shoes: 0x1a1a1a }),
  B('p-astro', t('Astronaut Pants'), 340, 'pants', 'bands', [0xf4f6fa, 0xff7a1f, 0x9aa4b4], { shoes: 0x9aa4b4, rough: 0.55 }),
  B('p-tux', t('Tuxedo Pants'), 240, 'pants', 'solid', [0x16161e, 0, 0], { shoes: 0x050505, rough: 0.45 }),
  B('p-pirate', t('Pirate Pants'), 160, 'shorts', 'solid', [0x3a2a1a, 0, 0], { trim: 0xd8261c, shoes: 0x1a1a1a }),
  B('p-skel', t('Skeleton Pants'), 220, 'pants', 'bones', [0x141418, 0xf4f0e0, 0], { shoes: 0x141418, glow: 0.06 }),
  B('p-rainbow', t('Rainbow Pants'), 230, 'pants', 'rainbow', [0xffffff, 0, 0], { scale: 0.9, shoes: 0xffffff }),
  B('p-lava', t('Lava Legs'), 380, 'pants', 'lava', [0x2a0e08, 0xff5a1f, 0xffd23f], { rough: 0.9, glow: 0.6, shoes: 0x2a0e08 }),
  B('p-ice', t('Ice Legs'), 380, 'pants', 'ice', [0x6fc4ff, 0xe8f8ff, 0x4fb8ff], { scale: 1.6, rough: 0.15, glow: 0.12, shoes: 0xffffff }),
  B('p-wave', t('Ocean Shorts'), 140, 'shorts', 'waves', [0x1d8fd6, 0xbfeaff, 0], { scale: 1.0, shoes: 0xffe14a }),
  B('p-galaxy', t('Galaxy Pants'), 400, 'pants', 'space', [0x1a0a3a, 0xff4fb8, 0xffffff], { glow: 0.55, shoes: 0xff4fb8 }),
  B('p-ladybug', t('Ladybug Shorts'), 120, 'shorts', 'solid', [0x1a1a1a, 0, 0], { shoes: 0xe8202a }),
];
// matching sets: buy them all at once (or the pieces one by one). Bots dress in sets too, so the crowd looks like a costume party.
export const SETS = [
  ['t-santa', 'p-santa', 'g-santa', 'g-beardw'],
  ['t-viking', 'p-viking', 'g-viking', 'g-beard', 'g-vshield'],
  ['t-bee', 'p-bee', 'g-boppers', 'g-fairy'],
  ['t-hero', 'p-hero', 'g-mask', 'c-knight'],
  ['b-ninja', 'p-ninja', 'g-mask2', 'g-sword'],
  ['b-iron', 'p-iron', 'g-khelm', 'k-knight'],
  ['b-gold', 'p-gold', 'h-crown'],
  ['t-astro', 'p-astro', 'g-jet'],
  ['t-space', 'p-space', 'g-halo'],
  ['t-robot', 'p-robot', 'g-boppers'],
  ['t-pirate', 'p-pirate', 'g-pirate', 'g-sword'],
  ['t-tux', 'p-tux', 'g-tophat', 'g-monocle'],
  ['t-chef', 'p-chef', 'g-chef'],
  ['t-fire', 'p-fire', 'g-helmet'],
  ['t-dino', 'p-dino', 'g-spikes'],
  ['t-plaid', 'p-plaid', 'g-cowboy'],
  ['t-sport', 'p-sport', 'g-band'],
  ['t-camo', 'p-camo', 'g-band'],
  ['t-flame', 'p-flame', 'g-devil'],
  ['t-lava', 'p-lava', 'g-devil'],
  ['t-ice', 'p-ice', 'g-goggles'],
  ['t-wave', 'p-wave', 'g-shell'],
  ['t-galaxy', 'p-galaxy', 'g-halo'],
  ['t-rainbow', 'p-rainbow', 'g-unicorn', 'g-angel'],
  ['t-candy', 'p-candy', 'g-bow'],
  ['t-pjs', 'p-pjs', 'g-beanie'],
  ['t-sailor', 'p-sailor'],
  ['t-web', 'p-web', 'g-mask'],
  ['t-webtox', 'p-webtox', 'g-bat'],
  ['t-webroyal', 'p-webroyal', 'h-queen'],
  ['t-ladybug', 'p-ladybug', 'g-boppers'],
  ['t-frog', 'p-frog', 'g-goggles'],
  ['t-penguin', 'p-penguin'],
  ['t-panda', 'p-panda'],
  ['t-shark', 'p-shark'],
  ['t-tiger', 'p-tiger'],
  ['t-zebra', 'p-zebra'],
  ['t-leopard', 'p-leopard'],
  ['t-cow', 'p-cow'],
  ['t-skel', 'p-skel'],
  ['t-zig', 'p-zig'],
  ['t-tee', 'p-jeans', 'g-cap'],
  ['t-hoodie', 'p-jeans', 'g-phones'],
];
export const SET_NAMES = {
  't-santa': t('Santa Set'),
  't-viking': t('Viking Set'),
  't-bee': t('Bee Set'),
  't-hero': t('Hero Set'),
  'b-ninja': t('Ninja Set'),
  'b-iron': t('Knight Set'),
  'b-gold': t('Golden King Set'),
  't-astro': t('Astronaut Set'),
  't-space': t('Space Set'),
  't-robot': t('Robot Set'),
  't-pirate': t('Pirate Set'),
  't-tux': t('Fancy Set'),
  't-chef': t('Chef Set'),
  't-fire': t('Firefighter Set'),
  't-dino': t('Dino Set'),
  't-plaid': t('Cowboy Set'),
  't-sport': t('Sport Set'),
  't-camo': t('Explorer Set'),
  't-flame': t('Fire Set'),
  't-lava': t('Lava Set'),
  't-ice': t('Ice Set'),
  't-wave': t('Ocean Set'),
  't-galaxy': t('Galaxy Set'),
  't-rainbow': t('Unicorn Set'),
  't-candy': t('Candy Set'),
  't-pjs': t('Pajama Set'),
  't-sailor': t('Sailor Set'),
  't-web': t('Web Set'),
  't-webtox': t('Toxic Spider Set'),
  't-webroyal': t('Royal Spider Set'),
  't-ladybug': t('Ladybug Set'),
  't-frog': t('Frog Set'),
  't-penguin': t('Penguin Set'),
  't-panda': t('Panda Set'),
  't-shark': t('Shark Set'),
  't-tiger': t('Tiger Set'),
  't-zebra': t('Zebra Set'),
  't-leopard': t('Leopard Set'),
  't-cow': t('Cow Set'),
  't-skel': t('Skeleton Set'),
  't-zig': t('Zigzag Set'),
  't-tee': t('Casual Set'),
  't-hoodie': t('Chill Set'),
};


// ---------------------------------------------------------------- the shell geometry
// Bolt's mesh units are tiny (the body is about 0.018 tall); q = rest position * 1000 below.
const WAIST = 8.7, SLEEVE = { tee: 8.4, long: 11.7, hoodie: 11.7, armor: 11.7, vest: 0 }, ANKLE = { pants: 1.55, shorts: 3.9 };
const PUSH = { body: 0.00048, arm: 0.0004, head: 0.0006, foot: 0.0003, legs: 0.00038, face: 0.00034 };
const geoCache = new Map();
// srcs: [{ geo, zone }]   zone: 0 body, 1 arm, 2 head (hood, hats), 3 foot, 4 face
function shellGeo(key, srcs, part, kind, cut = 27.3, faceEdge = []) {
  if (geoCache.has(key)) return geoCache.get(key);
  const P = [], N = [], SI = [], SW = [], R = [], Z = [], IDX = [], E = [];
  const edgeDist = (x, y, z) => { let m = 99; for (const [a, b] of faceEdge) { const ex = b[0] - a[0], ey = b[1] - a[1], ez = b[2] - a[2], l2 = ex * ex + ey * ey + ez * ez || 1;
    const t = Math.max(0, Math.min(1, ((x - a[0]) * ex + (y - a[1]) * ey + (z - a[2]) * ez) / l2)); m = Math.min(m, Math.hypot(x - a[0] - ex * t, y - a[1] - ey * t, z - a[2] - ez * t)); } return m; };
  // smooth normals across all the body pieces (so the shell has no cracks between faces)
  const nrm = new Map(), kq = (x, y, z) => Math.round(x * 2e5) + ',' + Math.round(y * 2e5) + ',' + Math.round(z * 2e5);
  for (const { geo } of srcs) { const p = geo.attributes.position, n = geo.attributes.normal; for (let i = 0; i < p.count; i++) { const k = kq(p.getX(i), p.getY(i), p.getZ(i)); const a = nrm.get(k) || [0, 0, 0]; a[0] += n.getX(i); a[1] += n.getY(i); a[2] += n.getZ(i); nrm.set(k, a); } }
  const sl = SLEEVE[kind] ?? 0, lo = ANKLE[kind] ?? 1.5;
  const keep = (zone, x, y, z) => {
    const q = [x * 1000, y * 1000, z * 1000];
    if (part === 'head') return zone === 2 && (kind === 'beanie' ? q[2] > cut - 1.8 : kind === 'band' ? Math.abs(q[2] - 27.8) < 2.6 : true);
    if (part === 'face') return kind === 'paint' ? zone === 4 : q[2] > 18.5 && q[2] < 27.5 && (zone === 4 || q[1] < -3.0);
    if (part === 'top') { if (zone === 0) return q[2] > WAIST - 1.2; if (zone === 1) return sl > 0 && Math.abs(q[0]) < sl + 1.2; if (zone === 2) return kind === 'hoodie'; return false; }
    if (zone === 0) return q[2] < WAIST + 2 && q[2] > lo - 1.2; if (zone === 3) return true; return false;
  };
  let base = 0;
  for (const { geo, zone } of srcs) {
    const p = geo.attributes.position, si = geo.attributes.skinIndex, sw = geo.attributes.skinWeight, ix = geo.index, map = new Map();
    const push = zone === 0 ? (part === 'top' ? PUSH.body : PUSH.legs) : zone === 1 ? PUSH.arm : zone === 2 ? (part === 'face' ? PUSH.head * 0.8 : kind === 'band' ? PUSH.head * 1.6 : PUSH.head) : zone === 4 ? PUSH.face : PUSH.foot;
    const vert = (i) => {
      if (map.has(i)) return map.get(i);
      const x = p.getX(i), y = p.getY(i), z = p.getZ(i), a = nrm.get(kq(x, y, z)), l = Math.hypot(a[0], a[1], a[2]) || 1, nx = a[0] / l, ny = a[1] / l, nz = a[2] / l;
      P.push(x + nx * push, y + ny * push, z + nz * push); N.push(nx, ny, nz); R.push(x * 1000, y * 1000, z * 1000); Z.push(zone); E.push(zone === 2 && faceEdge.length ? edgeDist(x * 1000, y * 1000, z * 1000) : 99);
      SI.push(si.getX(i), si.getY(i), si.getZ(i), si.getW(i)); SW.push(sw.getX(i), sw.getY(i), sw.getZ(i), sw.getW(i));
      const v = base++; map.set(i, v); return v;
    };
    const tri = ix ? ix.count : p.count, at = (k) => (ix ? ix.getX(k) : k);
    for (let k = 0; k < tri; k += 3) {
      const a = at(k), b = at(k + 1), c = at(k + 2);
      if (![a, b, c].some((i) => keep(zone, p.getX(i), p.getY(i), p.getZ(i)))) continue;
      IDX.push(vert(a), vert(b), vert(c));
    }
  }
  // close the thin gap between the cloth's edge and the face: a little wall from the cloth down to the face's own outline
  if (faceEdge.length) {
    const seen = new Map(), n0 = IDX.length;
    for (let k = 0; k < n0; k += 3) for (const [u, v] of [[IDX[k], IDX[k + 1]], [IDX[k + 1], IDX[k + 2]], [IDX[k + 2], IDX[k]]]) {
      if (!(E[u] < 0.05 && E[v] < 0.05)) continue; const kk = u < v ? u + '_' + v : v + '_' + u; seen.set(kk, (seen.get(kk) || 0) + 1);
      if (seen.get(kk) > 1) continue;
      const low = (i) => { P.push(R[i * 3] / 1000, R[i * 3 + 1] / 1000, R[i * 3 + 2] / 1000); N.push(N[i * 3], N[i * 3 + 1], N[i * 3 + 2]); R.push(R[i * 3], R[i * 3 + 1], R[i * 3 + 2]); Z.push(Z[i]); E.push(0);
        SI.push(SI[i * 4], SI[i * 4 + 1], SI[i * 4 + 2], SI[i * 4 + 3]); SW.push(SW[i * 4], SW[i * 4 + 1], SW[i * 4 + 2], SW[i * 4 + 3]); return base++; };
      const lu = low(u), lv = low(v); IDX.push(u, v, lv, u, lv, lu);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3));
  g.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(SI, 4)); g.setAttribute('skinWeight', new THREE.Float32BufferAttribute(SW, 4));
  g.setAttribute('rest', new THREE.Float32BufferAttribute(R, 3)); g.setAttribute('zone', new THREE.Float32BufferAttribute(Z, 1)); g.setAttribute('edge', new THREE.Float32BufferAttribute(E, 1));
  g.setIndex(IDX); g.computeBoundingBox(); g.computeBoundingSphere();
  geoCache.set(key, g); return g;
}

// ---------------------------------------------------------------- the cloth shader
export const SUIT_T = { value: 0 };
const GLSL = `
attribute vec3 rest; attribute float zone; attribute float edge; varying float vEdge;
varying vec3 vQ; varying vec3 vQN; varying float vZone;`;
const FRAG = `
varying vec3 vQ; varying vec3 vQN; varying float vZone; varying float vEdge;
uniform vec3 sC1, sC2, sC3, sC4, sTrim, sShoe; uniform float sCut; uniform float sPat, sScale, sTop, sSl, sLo, sTrimOn, sShoeOn, sGlow, sT, sHK;
float sH(vec3 p){ return fract(sin(dot(p, vec3(12.9898,78.233,37.719))) * 43758.5453); }
float sN(vec3 p){ vec3 i = floor(p), f = fract(p); f = f*f*(3.0-2.0*f);
  return mix(mix(mix(sH(i), sH(i+vec3(1,0,0)), f.x), mix(sH(i+vec3(0,1,0)), sH(i+vec3(1,1,0)), f.x), f.y), mix(mix(sH(i+vec3(0,0,1)), sH(i+vec3(1,0,1)), f.x), mix(sH(i+vec3(0,1,1)), sH(i+vec3(1,1,1)), f.x), f.y), f.z); }
float sF(vec3 p){ return 0.5 * sN(p) + 0.3 * sN(p * 2.1 + 3.1) + 0.2 * sN(p * 4.3 + 7.7); }
vec2 sPl(vec3 q, vec3 n){ vec3 a = abs(n); return a.y > a.x && a.y > a.z ? q.xz : a.x > a.z ? q.yz : q.xy; }
float sStar(vec2 p, float r, float rf){ const vec2 k1 = vec2(0.809016994375, -0.587785252292); const vec2 k2 = vec2(-k1.x, k1.y);
  p.x = abs(p.x); p -= 2.0 * max(dot(k1, p), 0.0) * k1; p -= 2.0 * max(dot(k2, p), 0.0) * k2; p.x = abs(p.x); p.y -= r;
  vec2 ba = rf * vec2(-k1.y, k1.x) - vec2(0, 1); float h = clamp(dot(p, ba) / dot(ba, ba), 0.0, r); return length(p - ba * h) * sign(p.y * ba.x - p.x * ba.y); }
float sHeart(vec2 p){ p.x = abs(p.x); if (p.y + p.x > 1.0) return sqrt(dot(p - vec2(0.25, 0.75), p - vec2(0.25, 0.75))) - sqrt(2.0) / 4.0;
  return sqrt(min(dot(p - vec2(0.0, 1.0), p - vec2(0.0, 1.0)), dot(p - 0.5 * max(p.x + p.y, 0.0), p - 0.5 * max(p.x + p.y, 0.0)))) * sign(p.x - p.y); }
float sMetK = 1.0;
vec3 suitCol(vec3 q, vec3 n){
  float s = sScale; int P = int(sPat + 0.5); vec3 c = sC1; float ang = atan(q.x, q.y); vec2 uv = sPl(q, n);
  if (P == 1) c = mix(sC1, sC2, step(0.5, fract(q.z / (2.0 * s))));
  else if (P == 2) { vec3 f = fract(q / s) - 0.5, id = floor(q / s); c = mix(sC1, sC2, step(length(f), 0.2 + 0.1 * sH(id))); }
  else if (P == 3) { vec2 g = uv / s; g.x += 0.5 * mod(floor(g.y), 2.0); vec2 f = fract(g) - 0.5; float a = sH(vec3(floor(g), 1.0)) * 6.28; f = mat2(cos(a), -sin(a), sin(a), cos(a)) * f; c = mix(sC1, sC2, step(sStar(f, 0.3, 0.45), 0.0)); }
  else if (P == 4) c = mix(sC1, sC2, mod(floor(q.x / s) + floor(q.y / s) + floor(q.z / s), 2.0));
  else if (P == 5) { float v = q.z + abs(fract(ang * 1.6) - 0.5) * s * 2.2; c = mix(sC1, sC2, step(0.5, fract(v / (2.0 * s)))); }
  else if (P == 6) { vec2 g = uv / s; g.x += 0.5 * mod(floor(g.y), 2.0); vec2 f = (fract(g) - vec2(0.5, 0.3)) * 2.6; c = mix(sC1, sC2, step(sHeart(f), 0.0)); }
  else if (P == 7) { float a = sF(q * 0.2), b = sF(q * 0.2 + 11.0); c = a > 0.55 ? sC2 : b > 0.58 ? sC3 : sC1; }
  else if (P == 8) { float base = sTop > 0.5 ? ${WAIST.toFixed(1)} : sLo; float y = (q.z - base) / 6.5; float fl = sF(vec3(ang * 1.7, q.z * 0.2 - sT * 1.3, 1.0)); c = sC1; if (y < fl * 1.5 - 0.15) c = sC2; if (y < fl * 1.1 - 0.42) c = sC3; }
  else if (P == 9) { float v = ang * 5.0 + sN(q * 0.35) * 2.2 + q.z * 0.12; c = mix(sC1, sC2, step(0.78, abs(sin(v)))); if (q.y < -2.4 && q.z < 13.0 && q.z > 6.0 && sTop > 0.5) c = mix(c, sC3, 0.85); }
  else if (P == 10) c = mix(sC1, sC2, step(0.6, sF(q * 0.17 + 3.0)));
  else if (P == 11) c = mix(sC1, sC2, step(0.5, fract((q.x * 0.7 + q.z + q.y * 0.4) / (2.0 * s))));
  else if (P == 12) { vec2 g = uv / s; g.x += 0.5 * mod(floor(g.y), 2.0); vec2 f = fract(g); float d = length(f - vec2(0.5, 0.0)); c = mix(sC1, sC2, smoothstep(0.42, 0.5, d) * (1.0 - smoothstep(0.62, 0.7, d))); c = mix(c, sC1 * 1.15, (1.0 - smoothstep(0.0, 0.42, d)) * 0.4); }
  else if (P == 13) { vec2 g = uv / s, f = fract(g); vec2 e = min(f, 1.0 - f); float line = 1.0 - smoothstep(0.035, 0.075, min(e.x, e.y)); c = mix(sC1, sC2, line); float rv = length(f - 0.5); c = mix(c, sC3, 1.0 - smoothstep(0.06, 0.1, length(f - vec2(0.13)))); c *= 0.92 + 0.12 * f.y; }
  else if (P == 14) c = mix(sC1, sC2, smoothstep(sTop > 0.5 ? ${WAIST.toFixed(1)} : sLo, sTop > 0.5 ? 16.0 : ${WAIST.toFixed(1)}, q.z));
  else if (P == 15) { float nb = sF(q * 0.25 + vec3(sT * 0.15, 0.0, 0.0)); c = sC1 + sC2 * smoothstep(0.55, 0.9, nb) * 0.8; vec3 id = floor(q * 1.6); c += sC3 * step(0.988, sH(id)) * (0.6 + 0.4 * sin(sT * 6.0 + sH(id) * 40.0)); }
  else if (P == 16) { if (q.y < -0.8 && sTop > 0.5) { float d = sStar((vec2(q.x, q.z) - vec2(0.0, 12.0)) / 3.1, 0.62, 0.45); c = d < 0.0 ? sC2 : d < 0.09 ? sC3 : sC1; } if (vZone > 0.5 && vZone < 1.5) c = mix(sC1, sC3, step(0.6, fract(abs(q.x) * 0.45))); }
  else if (P == 17) { float a = step(0.5, fract(q.x / (2.0 * s))), b = step(0.5, fract(q.z / (2.0 * s))); c = mix(sC1, sC2, 0.35 * a + 0.35 * b); c = mix(c, sC3, step(0.93, fract(q.x / s + 0.25)) * 0.7 + step(0.93, fract(q.z / s + 0.25)) * 0.7); }
  else if (P == 18) { float zz = q.z - 12.2 - (abs(fract(ang * 0.95) - 0.5) * 3.2 - 0.8); c = mix(sC1, sC2, step(abs(zz), 0.8)); }
  else if (P == 19) { float side = smoothstep(0.55, 0.7, abs(n.x)); float d = abs(abs(q.y - 0.3) - 0.75); c = mix(sC1, sC2, side * step(d, 0.32)); }
  else if (P == 20) { vec2 w = vec2(sPl(q, n).x, q.z - (sTop > 0.5 ? 12.4 : 5.0)); float r = length(w), a = atan(w.y, w.x); float sp = abs(fract(a / 0.6283 + 0.5) - 0.5) * 0.6283 * r; float rr = r + 0.22 * cos(a * 10.0); float ring = abs(fract(rr / 1.5) - 0.5) * 1.5; c = mix(sC1, sC2, max(1.0 - smoothstep(0.07, 0.14, sp), (1.0 - smoothstep(0.06, 0.12, ring)) * step(0.6, r))); }
  else if (P == 21) { float e = length(vec2(q.x / 3.9, (q.z - 11.2) / 4.6)); c = (q.y < -0.6 && vZone < 0.5 && e < 1.0) ? sC2 : sC1; }
  else if (P == 22) { float i = mod(floor(q.z / (1.2 * s)), 7.0); c = i < 1.0 ? vec3(.86,.05,.07) : i < 2.0 ? vec3(1.,.32,.0) : i < 3.0 ? vec3(1.,.8,.0) : i < 4.0 ? vec3(.1,.65,.15) : i < 5.0 ? vec3(.05,.35,1.) : i < 6.0 ? vec3(.35,.1,.8) : vec3(1.,.3,.65); }
  else if (P == 23) { float b = vZone > 0.5 && vZone < 1.5 ? step(abs(abs(q.x) - 9.8), 0.55) : sTop > 0.5 ? step(abs(q.z - 11.6), 0.6) : step(abs(q.z - 3.0), 0.5); float e = vZone > 0.5 && vZone < 1.5 ? step(abs(abs(abs(q.x) - 9.8) - 0.55), 0.14) : sTop > 0.5 ? step(abs(abs(q.z - 11.6) - 0.6), 0.14) : step(abs(abs(q.z - 3.0) - 0.5), 0.12); c = mix(mix(sC1, sC2, b), sC3, e); }
  else if (P == 24) { vec3 id = floor(q / s), f = fract(q / s) - 0.5 - (vec3(sH(id), sH(id + 3.1), sH(id + 7.3)) - 0.5) * 0.35; float d = length(f); c = d < 0.16 ? sC3 : d < 0.27 ? sC2 : sC1; }
  else if (P == 25) { float v = 1.0 - abs(2.0 * sF(q * 0.32 + vec3(0.0, sT * 0.12, 0.0)) - 1.0); float k = smoothstep(0.9, 0.97, v); c = mix(sC1, mix(sC2, sC3, smoothstep(0.93, 1.0, v)), k); }
  else if (P == 26) { float v = q.z + sin(ang * 4.0 + q.z * 0.5 + sT * 1.5) * 0.55; c = mix(sC1, sC2, step(0.5, fract(v / (2.0 * s)))); }
  else if (P == 27) { vec2 g = uv / s; vec2 g2 = mat2(0.8, -0.6, 0.6, 0.8) * g; float h = sH(vec3(floor(g), floor(g2.x))); c = mix(sC1, sC2, h * 0.8); c = mix(c, sC3, step(0.86, h) * 0.6); }
  else if (P == 28) { c = sC1; if (q.y < -0.8 && vZone < 0.5 && abs(q.x) < (q.z - 8.2) * 0.42) { c = sC2; if (abs(q.x) < 0.3 && fract(q.z * 0.55) < 0.35) c = sC3 * 0.0 + vec3(0.06); } }
  else if (P == 29) { c = sC1; float b = 0.0;
    if (vZone < 0.5 && sTop > 0.5) { if (q.y < -0.8 && q.z > 9.6 && q.z < 15.5) b = step(0.55, fract(q.z / 1.25)) * step(abs(q.x), 3.4 - abs(q.z - 12.5) * 0.25) * step(0.35, abs(q.x)); if (abs(q.x) < 0.45) b = 1.0; }
    else if (vZone < 0.5) { b = step(abs(abs(q.x) - 4.2), 0.6) * step(q.z, 7.5); }
    else if (vZone < 1.5) b = step(abs(q.z - 13.9), 0.5);
    else if (vZone < 2.5) { b = step(q.y, -1.0) * step(length(vec2(abs(q.x) - 3.2, q.z - 25.0)), 1.6); }
    c = mix(sC1, sC2, b); }
  else if (P == 31) c = mix(sC1, sC2, step(abs(q.x), 1.3) * step(-0.5, -abs(q.x) + 1.3));
  else if (P == 38) { float a = atan(q.x, q.y); c = a < -1.5708 ? sC1 : a < 0.0 ? sC2 : a < 1.5708 ? sC3 : sC4; }
  else if (P == 39) { c = sC1; vec3 fur = sC4 * (0.82 + 0.3 * sN(q * 2.2)) ;
    if (sTop > 0.5) { if (vZone < 0.5 && abs(q.z - 10.0) < 0.75) c = (q.y < -2.0 && abs(q.x) < 1.2) ? sC3 : sC2; if ((vZone < 0.5 && q.z > 15.0) || (vZone > 0.5 && vZone < 1.5 && abs(q.x) < 5.6)) c = fur; }
    else { float s1 = fract(q.z * 0.75 + ang * 1.1), s2 = fract(q.z * 0.75 - ang * 1.1); if (q.z < 4.8 && (s1 < 0.13 || s2 < 0.13)) c = sC2; } }
  else if (P == 41) { float ax = abs(q.x); // knight: steel plates, a cloth tabard with a gold cross, chainmail sleeves
    if (vZone > 0.5 && vZone < 1.5) {
      if (ax < 7.2) { c = sC1 * (0.88 + 0.14 * sN(q * 3.0)); if (fract(ax * 0.62) < 0.08) c = sC2; }
      else { vec2 g = vec2(q.x * 1.7, q.z * 1.7 + 0.5 * floor(q.x * 1.7)); float d = length(fract(g) - 0.5); float ring = smoothstep(0.2, 0.28, d) * (1.0 - smoothstep(0.38, 0.47, d)); c = mix(sC2 * 0.55, sC1 * 1.05, ring); sMetK = 0.75; } }
    else if (vZone < 0.5) {
      float bnd = fract(q.z * 0.42); c = sC1 * (0.84 + 0.2 * bnd); if (bnd < 0.07) c = sC2;
      float tw = 3.2 - 0.05 * (q.z - 9.0);
      if (ax < tw && q.z < 16.4 && q.z > 4.6) { c = sC3 * (0.9 + 0.12 * sN(q * 2.0)); sMetK = 0.0;
        vec2 e = vec2(ax, q.z - 12.7); if ((e.x < 0.45 && abs(e.y) < 2.0) || (abs(e.y - 0.5) < 0.45 && e.x < 1.45)) { c = sC4; sMetK = 1.0; }
        if (ax > tw - 0.38 || q.z < 5.1) { c = sC4; sMetK = 1.0; } }
      if (sTop > 0.5 && abs(q.z - 9.35) < 0.5) { c = vec3(0.32, 0.19, 0.1); sMetK = 0.05; if (q.y < -2.0 && ax < 0.9) { c = sC4; sMetK = 1.0; } }
      if (sTop < 0.5 && abs(q.z - 4.0) < 0.9 && ax > 1.0) { c = sC1 * 1.12; } } }
  else if (P == 40) { c = sC1; vec3 fur = sC4 * (0.88 + 0.14 * sN(q * 2.6));
    if (sTop > 0.5) { if (vZone < 0.5 && abs(q.z - 10.1) < 0.7) c = (q.y < -2.0 && abs(q.x) < 1.25) ? sC3 : sC2; else if (vZone < 0.5 && q.y < -1.0 && abs(q.x) < 0.95) c = fur; if ((vZone < 0.5 && q.z < ${(WAIST + 0.9).toFixed(1)}) || (vZone > 0.5 && vZone < 1.5 && abs(q.x) > sSl - 1.1)) c = fur; }
    else { if (q.z < 3.3) c = sC2; } }
  else if (P == 30) { c = vZone > 0.5 && vZone < 1.5 ? sC2 : sC1; if (vZone > 1.5 && vZone < 2.5 && q.z > 30.0) c = sC2; }
  return c;
}
// face paint: how much paint is here (0 = none)
float sSeg(vec2 p, vec2 a, vec2 b){ vec2 pa = p - a, ba = b - a; float h = clamp(dot(pa, ba) / dot(ba, ba), 0.0, 1.0); return length(pa - ba * h); }
float paintA(vec3 q){ int P = int(sPat + 0.5); vec2 f = vec2(abs(q.x), q.z); float a = 0.0;
  if (P == 32) { for (int k = 0; k < 3; k++) { float o = float(k) - 1.0; a = max(a, step(sSeg(f, vec2(3.6, 19.0 + o * 0.25), vec2(7.6, 19.0 + o * 1.0)), 0.16)); } }
  else if (P == 33) a = 1.0 - smoothstep(0.9, 1.5, length(f - vec2(5.6, 19.0)));
  else if (P == 34) a = step(abs(f.y - 19.3), 0.32) * step(3.4, f.x) * step(f.x, 7.4) + step(abs(f.y - 18.2), 0.32) * step(3.9, f.x) * step(f.x, 7.0);
  else if (P == 35) { a = step(sStar((f - vec2(7.3, 25.9)) / 2.0, 0.55, 0.45), 0.0) + step(sStar((f - vec2(2.9, 18.5)) / 1.6, 0.55, 0.45), 0.0) + step(sStar((f - vec2(6.7, 18.1)) / 1.5, 0.55, 0.45), 0.0); }
  else if (P == 36) { vec2 g = floor(f / 0.75); float h = sH(vec3(g, 3.0)); a = step(0.72, h) * step(length(fract(f / 0.75) - 0.5), 0.3) * (1.0 - smoothstep(1.8, 2.6, length(f - vec2(5.2, 19.3)))); }
  else if (P == 37) a = q.x < 0.0 ? step(sHeart((vec2(-q.x, q.z) - vec2(5.4, 17.9)) / 1.55), 0.0) : 0.0;
  return clamp(a, 0.0, 1.0); }`;
const MAT = {};
function suitMat(it) {
  if (MAT[it.id]) return MAT[it.id];
  const m = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: it.rough ?? 0.82, metalness: it.metal ?? 0, side: THREE.DoubleSide });
  const col = (h) => new THREE.Color(h || 0);
  const U = { sC1: { value: col(it.c[0]) }, sC2: { value: col(it.c[1] || it.c[0]) }, sC3: { value: col(it.c[2] || it.c[1] || it.c[0]) }, sTrim: { value: col(it.trim) }, sShoe: { value: col(it.shoes) },
    sPat: { value: PAT[it.pat] || 0 }, sScale: { value: it.scale || 1.5 }, sTop: { value: it.slot === 'top' ? 1 : 0 }, sSl: { value: SLEEVE[it.kind] ?? 0 }, sLo: { value: ANKLE[it.kind] ?? 1.5 },
    sTrimOn: { value: it.trim != null ? 1 : 0 }, sShoeOn: { value: it.shoes != null ? 1 : 0 }, sGlow: { value: it.glow || 0 }, sT: SUIT_T, sHK: { value: HK[it.kind] ?? 0 }, sCut: { value: it.cut ?? 27.3 }, sC4: { value: col(it.c[3] ?? it.c[0]) } };
  m.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, U);
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>' + GLSL).replace('#include <begin_vertex>', '#include <begin_vertex>\nvQ = rest; vQN = normal; vZone = zone; vEdge = edge;');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>' + FRAG)
      .replace('#include <clipping_planes_fragment>', `#include <clipping_planes_fragment>
{ float z = vQ.z, ax = abs(vQ.x);
  if (vZone < 0.5) { if (sTop > 0.5) { if (z < ${WAIST.toFixed(1)}) discard; } else { if (z > ${(WAIST + 0.9).toFixed(1)} || z < sLo) discard; } }
  else if (vZone < 1.5) { if (ax > sSl) discard; }
  else if (vZone < 2.5) { if (sHK < 0.5) { }
    else if (sHK < 1.5) { if (z < sCut) discard; } else if (sHK < 2.5) { if (abs(z - 27.8) > 1.05) discard; }
    else if (sHK < 3.5) { }
    else { if (z < 19.7 || z > 26.4 || vQ.y > -4.2) discard; } }
  else if (vZone > 3.5) { if (sHK < 4.5) { if (z < 19.7 || z > 26.4 || length(vec2((ax - 5.15) / 1.15, (z - 22.7) / 2.5)) < 1.0) discard; } else if (paintA(vQ) < 0.5) discard; } }`)
      .replace('#include <color_fragment>', `#include <color_fragment>
{ vec3 c = suitCol(vQ, normalize(vQN)); float z = vQ.z, ax = abs(vQ.x); float trim = 0.0;
  if (vZone < 0.5) trim = sTop > 0.5 ? step(z, ${(WAIST + 0.7).toFixed(1)}) : step(z, sLo + 0.55);
  else if (vZone < 1.5) trim = step(sSl - 0.65, ax);
  else if (vZone < 2.5) trim = step(vEdge, 1.15);
  if (vZone > 1.5 && vZone < 2.5 && sHK > 0.5) trim = sHK < 1.5 ? step(z, sCut + 1.3) : sHK > 2.5 && sHK < 3.5 ? step(vEdge, 1.0) : 0.0;
  if (vZone > 3.5) c = sC1;
  else if (vZone > 2.5) { c = sShoeOn > 0.5 ? sShoe : c; if (z < 0.45) c = vec3(0.92); }
  else if (sTrimOn > 0.5) c = mix(c, sTrim, trim);
  float stitch = (1.0 - trim) * step(0.5, fract((vQ.x + vQ.y) * 1.4)) * (vZone < 0.5 ? (sTop > 0.5 ? step(abs(z - ${(WAIST + 0.95).toFixed(1)}), 0.07) : step(abs(z - sLo - 0.8), 0.07)) : 0.0);
  c *= (0.94 + 0.06 * sH(floor(vQ * 7.0))) * (1.0 - stitch * 0.35);
  diffuseColor.rgb = c; }`)
      .replace('#include <metalnessmap_fragment>', '#include <metalnessmap_fragment>\nmetalnessFactor *= sMetK;')
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor = mix(0.8, roughnessFactor, sMetK);')
      .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance += diffuseColor.rgb * sGlow;');
  };
  m.customProgramCacheKey = () => 'suit1';
  return (MAT[it.id] = m);
}

// the outline of Bolt's face (the edges of the face piece used by one triangle only), in q units
let FACE_EDGE = null;
function faceEdge(geo) {
  if (FACE_EDGE) return FACE_EDGE;
  const P = geo.attributes.position, ix = geo.index, id = new Map(), cnt = new Map();
  const uid = (i) => { const k = Math.round(P.getX(i) * 1e6) + ',' + Math.round(P.getY(i) * 1e6) + ',' + Math.round(P.getZ(i) * 1e6); if (!id.has(k)) id.set(k, i); return id.get(k); };
  const n = ix ? ix.count : P.count, at = (k) => (ix ? ix.getX(k) : k);
  for (let k = 0; k < n; k += 3) { const t = [uid(at(k)), uid(at(k + 1)), uid(at(k + 2))]; for (const [a, b] of [[t[0], t[1]], [t[1], t[2]], [t[2], t[0]]]) { const kk = a < b ? a + '_' + b : b + '_' + a; cnt.set(kk, (cnt.get(kk) || 0) + 1); } }
  const q = (i) => [P.getX(i) * 1000, P.getY(i) * 1000, P.getZ(i) * 1000];
  return (FACE_EDGE = [...cnt].filter(([, c]) => c === 1).map(([k]) => k.split('_').map((i) => q(+i))));
}
// put an outfit on a Bolt model; returns the new skinned mesh (or null)
export function suitMesh(model, it, cleanHead) {
  const want = { Body_2: 0, Body_4: 0, Arms_1: 1, Head_2: 2, Body_3: 3, Head_3: 4 }, src = {};
  model.traverse((o) => { if (o.isSkinnedMesh && o.name in want) src[o.name] = o; });
  const ref = src.Body_2; if (!ref) return null;
  const list = [];
  for (const [n, zone] of Object.entries(want)) {
    const o = src[n]; if (!o) continue;
    if (it.slot === 'head') { if (zone === 4 && it.kind === 'band') { list.push({ geo: o.geometry, zone: 2 }); continue; } if (zone !== 2) continue; }
    else if (it.slot === 'face') { if (!(zone === 4 || (zone === 2 && it.kind === 'mask'))) continue; }
    else { if (zone === 4) continue; if (it.slot === 'top' && zone === 3) continue; if (it.slot === 'bottom' && (zone === 1 || zone === 2)) continue;
      if (zone === 2 && it.kind !== 'hoodie') continue; if (zone === 3 && it.shoes == null) continue; }
    list.push({ geo: zone === 2 ? cleanHead(o.userData.fullGeo || o.geometry) : o.geometry, zone });
  }
  const key = it.slot + ':' + it.kind + ':' + (it.shoes != null ? 's' : '') + ':' + (it.cut ?? '');
  const g = shellGeo(key, list, it.slot, it.kind, it.cut ?? 27.3, src.Head_3 ? faceEdge(src.Head_3.geometry) : []);
  const sm = new THREE.SkinnedMesh(g, suitMat(it)); sm.name = 'Suit_' + it.slot;
  sm.castShadow = true; sm.frustumCulled = ref.frustumCulled;
  ref.parent.add(sm); sm.position.copy(ref.position); sm.quaternion.copy(ref.quaternion); sm.scale.copy(ref.scale);
  sm.bind(ref.skeleton, ref.bindMatrix);
  // a hoodie covers the ears too (cloth ear sleeves); shown only while the ears are
  if (it.slot === 'top' && it.kind === 'hoodie') {
    let ears = null; model.traverse((o) => { if (!ears && o.isSkinnedMesh && /^Ears/.test(o.name)) ears = o; });
    if (ears) { const eg = shellGeo('top:hoodie:ears', [{ geo: ears.geometry, zone: 2 }], 'top', 'hoodie');
      const em = new THREE.SkinnedMesh(eg, sm.material); em.name = 'SuitEars'; em.castShadow = true; em.frustumCulled = ref.frustumCulled; sm.add(em); em.bind(ref.skeleton, ref.bindMatrix); }
  }
  return sm;
}
