// Skins, accessories, bats and how they attach to the character.
import { THREE, M, SkeletonUtils, renderer, scene, V, PI, pick, rand, save, BD, freeModel } from './core.js';
import { CHARS, TIER, charThumb, charsReady, KK_FIX, KK_BONE } from './chars.js';
import { t } from './i18n.js';
import { SUITS, SETS, SET_NAMES, SKIN_ACCS, suitMesh, SUIT_T } from './suits.js';
import { GEAR, gearMesh } from './gear.js';

export const SLOTS = ['head', 'face', 'body', 'back'];
export const SKINS = [
  { id: 'skin-blue', name: t('Classic Blue'), price: 0 },
  { id: 'skin-straw', name: t('Strawberry'), price: 60, colors: { Main: 0xff4f9a, Main2: 0xffd3e6, Main_Light: 0xffd9a8 } },
  { id: 'skin-mint', name: t('Mint'), price: 60, colors: { Main: 0x1fc98e, Main2: 0xd2fbea } },
  { id: 'skin-lemon', name: t('Lemon'), price: 60, colors: { Main: 0xffcc1f, Main2: 0xfff6cf, Main_Light: 0xff9f43 } },
  { id: 'skin-grape', name: t('Grape'), price: 80, colors: { Main: 0x8a5cff, Main2: 0xe6dbff } },
  { id: 'skin-orange', name: t('Orange'), price: 80, colors: { Main: 0xff7a2f, Main2: 0xffe1cb } },
  { id: 'skin-melon', name: t('Melon'), price: 120, colors: { Main: 0x2a9d4b, Main2: 0xff5f7a, Main_Light: 0xffe3a3 } },
  { id: 'skin-snow', name: t('Snow'), price: 150, colors: { Main: 0xf2f6ff, Main2: 0xbfe6ff, Main_Light: 0x8ccfff } },
  { id: 'skin-night', name: t('Midnight'), price: 180, colors: { Main: 0x262c62, Main2: 0x5867c4, Main_Light: 0xffd23f } },
  { id: 'skin-lava', name: t('Lava'), price: 220, colors: { Main: 0xd8261c, Main2: 0xff9a3d, Main_Light: 0xffc94a } },
  // rare looks of the same character: special materials plus their own effects
  { id: 'skin-crystal', name: t('Crystal'), price: 8000, rare: t('Rare'), fx: 'crystal', colors: { Main: 0x9feaff, Main2: 0xe8fbff, Main_Light: 0xc9f3ff },
    mat: { Main: { metal: 0.1, rough: 0.04, emi: 0x2aa8ff, ei: 0.35, op: 0.82 }, Main2: { rough: 0.05, emi: 0x9fe8ff, ei: 0.3 }, Main_Light: { rough: 0.05, emi: 0x7fdcff, ei: 0.4 } } },
  { id: 'skin-rainbow', name: t('Rainbow'), price: 8000, rare: t('Rare'), fx: 'rainbow', colors: { Main: 0xff4f9a, Main2: 0xffffff },
    mat: { Main: { rough: 0.3, emi: 0xffffff, ei: 0.15 } } },
  { id: 'skin-lava', name: t('Molten Lava'), price: 15000, rare: t('Legendary'), fx: 'lava', colors: { Main: 0x2a0a05, Main2: 0xff5a1f, Main_Light: 0xffb02e },
    mat: { Main: { rough: 0.85 }, Main2: { emi: 0xff4a10, ei: 2.2 }, Main_Light: { emi: 0xff8a20, ei: 1.1 } } },
  { id: 'skin-galaxy', name: t('Galaxy'), price: 15000, rare: t('Legendary'), fx: 'galaxy', colors: { Main: 0x1b1250, Main2: 0x6a4cff, Main_Light: 0xfff2c4 },
    mat: { Main: { metal: 0.4, rough: 0.25, emi: 0x2a1a8a, ei: 0.5 }, Main2: { emi: 0x8a6cff, ei: 1.2 }, Main_Light: { emi: 0xfff2c4, ei: 0.3 } } },
  { id: 'skin-radiant', name: t('Radiant Gold'), price: 25000, rare: t('Legendary'), fx: 'gold', colors: { Main: 0xffc21a, Main2: 0xffe27a, Main_Light: 0xfff1b8 },
    mat: { Main: { metal: 1, rough: 0.18, emi: 0x7a4a00, ei: 0.45 }, Main2: { metal: 1, rough: 0.15, emi: 0x8a6a10, ei: 0.4 }, Main_Light: { metal: 0.9, rough: 0.2, emi: 0x8a7a40, ei: 0.3 } } },
  { id: 'skin-void', name: t('Black Hole'), price: 50000, rare: t('Mythic'), fx: 'void', colors: { Main: 0x050409, Main2: 0x14082a, Main_Light: 0x2a0f55 },
    mat: { Main: { metal: 0.6, rough: 0.2 }, Main2: { emi: 0x6a1cff, ei: 1.6 }, Main_Light: { emi: 0x9a4cff, ei: 2.2 } } },
  // themed Epic skins: their own colours, materials and little effects
  { id: 'skin-zero', name: 'Bolt Zero', price: 0, hidden: true, fx: 'storm', colors: { Main: 0x7a2cff, Main2: 0xc9a6ff, Main_Light: 0xf3e8ff, EyeColor: 0xffffff },
    mat: { Main: { metal: 0.35, rough: 0.3, emi: 0x5a14ff, ei: 0.7 }, Main2: { rough: 0.3, emi: 0xb48cff, ei: 0.9 }, Main_Light: { emi: 0xe6d6ff, ei: 0.8 }, EyeColor: { emi: 0xffffff, ei: 3 } } },
  { id: 'skin-storm', name: 'Storm', price: 0, hidden: true, fx: 'storm', colors: { Main: 0x6f7684, Main2: 0xc9ceda, Main_Light: 0xf0eefc, EyeColor: 0xc58cff },
    mat: { Main: { metal: 0.55, rough: 0.3, emi: 0x3a2a88, ei: 0.45 }, Main2: { rough: 0.3, emi: 0x7a5cff, ei: 0.5 }, Main_Light: { emi: 0xb59cff, ei: 0.5 }, EyeColor: { emi: 0xb070ff, ei: 3 } } },
  { id: 'skin-ice', name: t('Ice'), price: 3000, rare: t('Epic'), fx: 'ice', colors: { Main: 0xbfe9ff, Main2: 0xffffff, Main_Light: 0x8fd0ff },
    mat: { Main: { rough: 0.06, metal: 0.05, emi: 0x4fb8ff, ei: 0.28 }, Main2: { rough: 0.1, emi: 0xdff4ff, ei: 0.25 }, Main_Light: { rough: 0.1, emi: 0x7fd0ff, ei: 0.3 } } },
  { id: 'skin-shadow', name: t('Shadow'), price: 3500, rare: t('Epic'), fx: 'shadow', colors: { Main: 0x15121f, Main2: 0x2b2545, Main_Light: 0x3a3366, EyeColor: 0x55e8ff },
    mat: { Main: { rough: 0.95 }, Main2: { emi: 0x2a1a66, ei: 0.5 }, Main_Light: { emi: 0x3a2a88, ei: 0.6 }, EyeColor: { emi: 0x55e8ff, ei: 2.6 } } },
  { id: 'skin-forest', name: t('Forest'), price: 2500, rare: t('Epic'), fx: 'forest', colors: { Main: 0x2f8f3f, Main2: 0x8a5a2b, Main_Light: 0xe6f2b0 },
    mat: { Main: { rough: 0.9 }, Main2: { rough: 0.95 } } },
  { id: 'skin-candy', name: t('Candy'), price: 3000, rare: t('Epic'), fx: 'candy', colors: { Main: 0xff7ac8, Main2: 0xffffff, Main_Light: 0xfff0b8 },
    mat: { Main: { rough: 0.25, emi: 0xff3fa8, ei: 0.2 }, Main2: { rough: 0.2, emi: 0xffffff, ei: 0.2 } } },
  { id: 'skin-chrome', name: t('Chrome'), price: 4500, rare: t('Epic'), fx: 'chrome', colors: { Main: 0xe3e9f2, Main2: 0xb7c0d0, Main_Light: 0xf4f7ff },
    mat: { Main: { metal: 1, rough: 0.07 }, Main2: { metal: 1, rough: 0.1 }, Main_Light: { metal: 0.9, rough: 0.12 } } },
  { id: 'skin-desert', name: t('Desert'), price: 2500, rare: t('Epic'), fx: 'sand', colors: { Main: 0xe3b25a, Main2: 0xfff0c8, Main_Light: 0xc98a3a },
    mat: { Main: { rough: 0.95 }, Main2: { rough: 0.95 } } },
  // fluffy fur skins: real-looking soft fur that sways a little
  { id: 'skin-fluff-pink', name: t('Fluffy Pink'), price: 2800, rare: t('Epic'), fur: true, colors: { Main: 0xff8fc8, Main2: 0xffe3f1, Main_Light: 0xffd2e8 }, mat: { Main: { rough: 1 }, Main2: { rough: 1 } } },
  { id: 'skin-fluff-teddy', name: t('Teddy Fur'), price: 2800, rare: t('Epic'), fur: true, colors: { Main: 0xa86a3c, Main2: 0xf2d4aa, Main_Light: 0xe8c08c }, mat: { Main: { rough: 1 }, Main2: { rough: 1 } } },
  { id: 'skin-fluff-cloud', name: t('Cloud Fluff'), price: 3200, rare: t('Epic'), fur: true, colors: { Main: 0xf2f5ff, Main2: 0xcfe0ff, Main_Light: 0xdfe9ff }, mat: { Main: { rough: 1 }, Main2: { rough: 1 } } },
  { id: 'skin-fluff-mint', name: t('Mint Fluff'), price: 2800, rare: t('Epic'), fur: true, colors: { Main: 0x5fe0b0, Main2: 0xe2fff3, Main_Light: 0xc8f8e4 }, mat: { Main: { rough: 1 }, Main2: { rough: 1 } } },
  { id: 'skin-ocean', name: t('Ocean'), price: 3000, rare: t('Epic'), fx: 'ocean', colors: { Main: 0x1d8fd6, Main2: 0xbfeaff, Main_Light: 0x62d6d0 },
    mat: { Main: { rough: 0.2, emi: 0x0a4a8a, ei: 0.3 }, Main2: { rough: 0.3 }, Main_Light: { emi: 0x30b8b0, ei: 0.4 } } },
  // the series cast (hidden from the shop): normal face unless said otherwise; Gold is gold all over, face included
  { id: 'film-yellow', name: 'Yellow', price: 0, hidden: true, colors: { Main: 0xffe14a, Main2: 0xffffff }, mat: { Main: { metal: 0, rough: 0.95 }, Main2: { rough: 0.95 } } },
  { id: 'film-gold', name: 'Gold', price: 0, hidden: true, fx: 'gold', colors: { Main: 0xe8b600, Main2: 0xffd94a, Main_Light: 0xe8b600 },
    mat: { Main: { metal: 1, rough: 0.22, emi: 0x5a3600, ei: 0.25 }, Main2: { metal: 1, rough: 0.2, emi: 0x6a5010, ei: 0.22 }, Main_Light: { metal: 1, rough: 0.22, emi: 0x5a3600, ei: 0.25 } } },
  { id: 'film-brown', name: 'Brown', price: 0, hidden: true, colors: { Main: 0x7a4a2a, Main2: 0xd9b48c } },
  { id: 'film-black', name: 'Black', price: 0, hidden: true, colors: { Main: 0x1e1e24, Main2: 0x50505c } },
  { id: 'film-white', name: 'White', price: 0, hidden: true, colors: { Main: 0xf4f4f8, Main2: 0xc9ccd8 } },
  { id: 'film-orange', name: 'Orange', price: 0, hidden: true, colors: { Main: 0xff7a1a, Main2: 0xffe1cb } },
  { id: 'film-red', name: 'Red', price: 0, hidden: true, colors: { Main: 0xd7263d, Main2: 0xffc2c8 } },
  { id: 'film-vio', name: 'Vio', price: 0, hidden: true, colors: { Main: 0x6a3fd1, Main2: 0xe2d8ff } },
  { id: 'film-minto', name: 'Minto', price: 0, hidden: true, colors: { Main: 0x4be3a0, Main2: 0xdcfff0 } },
  { id: 'film-silver', name: 'Silver', price: 0, hidden: true, colors: { Main: 0xa9adb8, Main2: 0xe6e8ee } },
  { id: 'film-slate', name: 'Slate', price: 0, hidden: true, colors: { Main: 0x4a4f5c, Main2: 0x8a90a0 } },
  { id: 'film-olive', name: 'Olive', price: 0, hidden: true, colors: { Main: 0x7b7d3a, Main2: 0xd6d7a8 } },
  { id: 'skin-mad', name: t('Mad Prisoner'), price: 0, rare: t('Achievement'), secret: true, colors: { Main: 0x121216, Main2: 0x2a2a30, Main_Light: 0x9a0c16, EyeColor: 0xff2a2a },
    mat: { EyeColor: { emi: 0xff0000, ei: 2.5 }, Main_Light: { rough: 0.5 } } },
  { id: 'mon-zombie', name: 'Zombie', price: 0, hidden: true, colors: { Main: 0x5f9a3c, Main2: 0x3d6a2a, Main_Light: 0x9ab86a, EyeColor: 0xff2020 }, mat: { EyeColor: { emi: 0xff0000, ei: 2.2 }, Main: { rough: 0.9 } } },
  { id: 'mon-skel', name: 'Skeleton', price: 0, hidden: true, colors: { Main: 0xe9e3d2, Main2: 0xbdb59f, Main_Light: 0xf6f1e3, EyeColor: 0x15101a }, mat: { Main: { rough: 0.7 } } },
  { id: 'mon-ghost', name: 'Ghost', price: 0, hidden: true, colors: { Main: 0xe4ecff, Main2: 0xc4d2ff, Main_Light: 0xffffff, EyeColor: 0x1a1a40 }, mat: { Main: { emi: 0x8aa0ff, ei: 0.35, op: 0.6 }, Main2: { op: 0.6 }, Main_Light: { op: 0.6 } } },
  { id: 'mon-vamp', name: 'Vampire', price: 0, hidden: true, colors: { Main: 0x2b1733, Main2: 0x8a1020, Main_Light: 0xd9cdd2, EyeColor: 0xff1a1a }, mat: { EyeColor: { emi: 0xff0000, ei: 2.5 } } },
  { id: 'skin-cosmos', name: t('Cosmos'), price: 25000, rare: t('Legendary'), fx: 'cosmos', colors: { Main: 0x120a2a, Main2: 0x1a1040, Main_Light: 0x2a1a5a, EyeColor: 0xffffff },
    mat: { EyeColor: { emi: 0xffffff, ei: 3 } } },
  { id: 'skin-ghost', name: t('Invisible'), price: 0, rare: t('Owner'), secret: true, invisible: true, colors: { Main: 0xffffff } },
  { id: 'skin-glitch', name: t('Glitch'), price: 0, rare: t('Owner'), secret: true, fx: 'glitch', colors: { Main: 0xc0c0c0, Main2: 0x2020c0, Main_Light: 0xffffff, EyeColor: 0xffffff },
    mat: { Main: { emi: 0x222222, ei: 0.6 }, EyeColor: { emi: 0xffffff, ei: 2.5 } } },
  { id: 'skin-ref', name: t('Referee'), price: 0, hidden: true, colors: { Main: 0xffffff, Main2: 0xe8202a, Main_Light: 0xffe0c0 } },
  { id: 'skin-bolt', name: t('Original Bolt'), price: 0, rare: t('Exclusive'), secret: true, fx: 'bolt', colors: { Main: 0xffc21a, Main2: 0x08050f, Main_Light: 0x2a0f55 },
    mat: { Main: { metal: 1, rough: 0.16, emi: 0x7a4a00, ei: 0.5 }, Main2: { emi: 0x7a2cff, ei: 1.8 }, Main_Light: { emi: 0xb06cff, ei: 2.4 } } },
].map((s) => ({ ...s, slot: 'skin' }));

// offsets are in the character's own units, measured from the Head / Torso bones
export const ACCS = [
  { id: 'f-hockey', slot: 'face', name: t('Hockey Mask'), price: 0, rare: t('Achievement'), secret: true, model: 'k/x-hm-b', bone: 'Head', s: [1.68, 1.25, 1.4], p: [0, 0.2, 0.85] },
  { id: 'h-pumpkin', slot: 'head', name: t('Pumpkin Head'), price: 0, rare: t('Achievement'), secret: true, noEars: true, model: 'k/x-pumpkin', bone: 'Head', s: 7, p: [0, -0.32, 0.1] },
  { id: 'h-crown', slot: 'head', name: t('Gold Crown'), price: 150, model: 'acc/Crown', bone: 'Head', s: 1.35, p: [0, 1.3, 0] },
  { id: 'h-queen', slot: 'head', name: t('Queen\'s Crown'), price: 200, model: 'acc/Crown2', bone: 'Head', s: 1.35, p: [0, 1.3, 0] },
  { id: 'h-cone', slot: 'head', name: t('Party Hat'), price: 80, model: 'acc/ice-cream', bone: 'Head', s: 3.0, p: [0, 2.6, 0], r: [PI, 0, 0] },
  { id: 'h-cupcake', slot: 'head', name: t('Cupcake'), price: 100, model: 'acc/cupcake', bone: 'Head', s: 2.9, p: [0, 1.2, 0] },
  { id: 'h-donut', slot: 'head', name: t('Donut'), price: 90, model: 'acc/donut-sprinkles', bone: 'Head', s: 3.8, p: [0, 1.26, 0] },
  { id: 'h-gift', slot: 'head', name: t('Gift Box'), price: 120, model: 'acc/present-a-cube', bone: 'Head', s: 2.0, p: [0, 1.2, 0] },
  { id: 'f-glasses', slot: 'face', name: t('Glasses'), price: 60, model: 'acc/aid-glasses', bone: 'Head', s: 3.9, p: [0, 0.3, 0.47] },
  { id: 'f-sun', slot: 'face', name: t('Sunglasses'), price: 90, model: 'acc/aid-sunglasses', bone: 'Head', s: 3.9, p: [0, 0.3, 0.47] },
  { id: 'b-star', slot: 'body', name: t('Hero Star'), price: 70, model: 'acc/StarBadge', bone: 'Torso', s: 0.35, p: [0, 0.2, 0.55] },
  { id: 'k-pack', slot: 'back', name: t('Backpack'), price: 100, model: 'acc/Backpack', bone: 'Torso', s: 1.2, p: [0, 0.1, -0.8] },
  { id: 'k-bag', slot: 'back', name: t('Side Bag'), price: 70, model: 'acc/Bag', bone: 'Torso', s: 1.0, p: [0.9, -0.1, 0] },
  { id: 'k-wood', slot: 'back', name: t('Wooden Shield'), price: 130, model: 'acc/Shield_Round', bone: 'Torso', s: 0.6, p: [0, 0.15, -0.65], r: [0, PI, 0] },
  { id: 'h-knight', slot: 'head', name: t('Knight Helmet'), price: 220, hidden: true, noEars: true, model: 'acc/kk-Knight_Helmet', bone: 'Head', s: 1.75, p: [0, -2.17, -0.03] },
  { id: 'h-viking', slot: 'head', name: t('Bear Hat'), price: 240, noEars: true, model: 'acc/kk-Barbarian_Hat', bone: 'Head', s: 2.0, p: [0, -2.95, -0.14] },
  { id: 'h-wizard', slot: 'head', name: t('Wizard Hat'), price: 200, noEars: true, model: 'acc/kk-Mage_Hat', bone: 'Head', s: 1.11, p: [0, -1.15, 0.07] },
  { id: 'c-hero', slot: 'back', name: t('Brown Cape'), price: 150, model: 'acc/kk-Barbarian_Cape', bone: 'Torso', s: 1.44, p: [0, -1.45, -0.29], perk: 'speed', desc: t('Run faster') },
  { id: 'c-knight', slot: 'back', name: t('Red Cape'), price: 170, model: 'acc/kk-Knight_Cape', bone: 'Torso', s: 1.44, p: [0, -1.45, -0.29], perk: 'glide', desc: t('Fall slowly from high places and steer to land') },
  { id: 'c-wizard', slot: 'back', name: t('Pink Cape'), price: 170, model: 'acc/kk-Mage_Cape', bone: 'Torso', s: 1.44, p: [0, -1.45, -0.29], perk: 'double', desc: t('Jump again in the air') },
  { id: 'c-rogue', slot: 'back', name: t('Green Cape'), price: 150, model: 'acc/kk-Rogue_Cape', bone: 'Torso', s: 1.44, p: [0, -1.45, -0.29], perk: 'high', desc: t('Jump higher') },
  { id: 'k-knight', slot: 'back', name: t('Knight Shield'), price: 180, model: 'acc/Shield_Heater', bone: 'Torso', s: 0.5, p: [0, 0.1, -0.62], r: [0, PI, 0] },
];

ACCS.push(...SKIN_ACCS, ...GEAR); // hats, glasses, wings... that sit on Bolt's own bones

// bats: power / speed / reach are 1..5. axis = long axis of the model, grip = which end the hand holds (+1 max end, -1 min end)
export const BATS = [
  { id: 'bat-cleaver', name: t('Cleaver'), price: 0, rare: t('Achievement'), secret: true, model: 'k/x-cleaver', axis: 'x', grip: 1, len: 3.4, power: 5, speed: 3, reach: 3, special: 'balanced', desc: t('The Mad Prisoner\'s cleaver') },
  { id: 'bat-saw', name: t('Chainsaw'), price: 0, rare: t('Achievement'), secret: true, model: 'k/x-chainsaw', axis: 'z', grip: 1, len: 5.2, power: 5, speed: 2, reach: 5, special: 'balanced', desc: t('The Mad Prisoner\'s chainsaw') },
  { id: 'bat-golf', name: t('Golf Club'), price: 0, model: 'k/club-red', axis: 'y', grip: 1, len: 2.4, power: 3, speed: 3, reach: 3, special: 'balanced', desc: t('Balanced at everything') },
  { id: 'bat-bread', name: t('Baguette'), price: 80, model: 'k/loaf-baguette', axis: 'x', grip: 1, len: 2.2, power: 2, speed: 5, reach: 3, special: 'fast', desc: t('Fastest swing') },
  { id: 'bat-spatula', name: t('Spatula'), price: 90, model: 'k/cooking-spatula', axis: 'x', grip: 1, len: 2.2, power: 2, speed: 4, reach: 2, special: 'lob', desc: t('Lobs the ball up high') },
  { id: 'bat-pin', name: t('Rolling Pin'), price: 100, model: 'k/rollingPin', axis: 'x', grip: 1, len: 2.2, power: 3, speed: 4, reach: 3, special: 'ground', desc: t('Keeps the ball on the ground') },
  { id: 'bat-corndog', name: t('Corn Dog'), price: 100, model: 'k/corn-dog', axis: 'x', grip: 1, len: 2.2, power: 3, speed: 3, reach: 3, special: 'sticky', desc: t('Whoever you hit gets stuck for a second') },
  { id: 'bat-bone', name: t('Bone'), price: 120, model: 'k/q_Bone', axis: 'x', grip: 1, len: 2.2, power: 3, speed: 4, reach: 3, special: 'bounce', desc: t('Makes the ball bounce high') },
  { id: 'bat-fish', name: t('Fish'), price: 130, model: 'k/fish', axis: 'z', grip: -1, len: 2.3, power: 2, speed: 4, reach: 4, special: 'slip', desc: t('Whoever you hit slips') },
  { id: 'bat-banana', name: t('Banana'), price: 140, model: 'k/item-banana', axis: 'y', grip: 1, len: 1.7, power: 3, speed: 4, reach: 2, special: 'banana', desc: t('Whoever you hit slips and spins') },
  { id: 'bat-cane', name: t('Candy Cane'), price: 150, model: 'k/candy-cane-red', axis: 'y', grip: -1, len: 2.4, power: 3, speed: 3, reach: 4, special: 'curve', desc: t('Curves the ball') },
  { id: 'bat-paddle', name: t('Paddle'), price: 150, model: 'k/tool-paddle', axis: 'y', grip: 1, len: 3.0, power: 3, speed: 2, reach: 5, special: 'reach', desc: t('Longest reach') },
  { id: 'bat-pan', name: t('Frying Pan'), price: 200, model: 'k/frying-pan', axis: 'z', grip: 1, len: 2.3, power: 4, speed: 2, reach: 3, special: 'stun', desc: t('BONG! Whoever you hit gets dizzy') },
  { id: 'bat-hammer', name: t('Hammer'), price: 220, model: 'k/tool-hammer', axis: 'y', grip: -1, len: 2.3, power: 4, speed: 3, reach: 3, special: 'slam', desc: t('Smashes everyone around you away') },
  { id: 'bat-club', name: t('Club'), price: 250, model: 'k/q_Club', axis: 'y', grip: -1, len: 2.6, power: 5, speed: 1, reach: 3, special: 'power', desc: t('Strongest hit') },
  { id: 'bat-gold', name: t('Golden Hammer'), price: 500, model: 'k/q_Hammer_Double_Golden', axis: 'y', grip: -1, len: 2.6, power: 5, speed: 4, reach: 4, special: 'legend', desc: t('The legendary one') },
].map((b) => ({ ...b, slot: 'bat' }));

// pets: small creatures that follow you around, each with a little power
export const PETS = [
  { id: 'pet-dog', model: 'k/pet-Dog', name: t('Puppy'), price: 400, perk: 'coins', desc: t('+15% coins from every round. Bites enemies near you') },
  { id: 'pet-cat', model: 'k/pet-Cat', name: t('Kitty'), price: 400, perk: 'recover', desc: t('Get back up faster after a hit. Scratches enemies near you') },
  { id: 'pet-chicken', model: 'k/pet-Chicken', name: t('Chick'), price: 350, perk: 'speed', desc: t('Run a little faster') },
  { id: 'pet-birb', model: 'k/pet-Birb', name: t('Birb'), price: 350, perk: 'dive', desc: t('Dive further') },
  { id: 'pet-pigeon', model: 'k/pet-Pigeon', name: t('Pigeon'), price: 300, perk: 'jump', desc: t('Jump a little higher') },
  { id: 'pet-cactoro', model: 'k/pet-Cactoro', name: t('Cactoro'), price: 450, perk: 'noslow', desc: t('Sticky goo and slow-downs barely touch you. Sings to confuse everyone around you') },
  { id: 'pet-mushnub', model: 'k/pet-Mushnub', name: t('Mushnub'), price: 450, perk: 'xp', desc: t('+20% season XP') },
  { id: 'pet-pinkblob', model: 'k/pet-PinkBlob', name: t('Pink Blob'), price: 500, perk: 'heavy', desc: t('Harder to push and knock over') },
  { id: 'pet-greenblob', model: 'k/pet-GreenBlob', name: t('Green Blob'), price: 500, perk: 'thaw', desc: t('Freezes and dizziness wear off twice as fast') },
  { id: 'pet-fish', model: 'k/pet-Fish', name: t('Fishy'), price: 400, perk: 'grip', desc: t('Slip much less on ice and bananas') },
  { id: 'pet-glub', model: 'k/pet-Glub', name: t('Glub'), price: 700, perk: 'float', fly: true, desc: t('Fall a bit slower') },
  { id: 'pet-armabee', model: 'k/pet-Armabee', name: t('Armabee'), price: 700, perk: 'shove', fly: true, desc: t('Push and grab recharge faster') },
  { id: 'pet-alpaking', model: 'k/pet-Alpaking', name: t('Alpaking'), price: 1200, perk: 'royal', fly: true, desc: t('+10% coins and +10% XP') },
].map((p) => ({ ...p, slot: 'pet' }));
export const petPerk = (equip) => ITEM[equip?.pet]?.perk;
// a pet that follows a character: walks behind it, hops when it is idle, flying pets bob in the air
export function makePet(id) {
  const it = ITEM[id]; if (!it || !M[it.model]) return null;
  const o = SkeletonUtils.clone(M[it.model].scene); o.scale.setScalar(it.fly ? 0.22 : 0.26); o.traverse((m) => { if (m.isMesh) m.castShadow = true; });
  const mixer = new THREE.AnimationMixer(o), an = M[it.model].animations, clip = (n) => an.find((a) => a.name === n);
  const acts = { walk: clip(it.fly ? 'Fast_Flying' : 'Walk'), idle: clip(it.fly ? 'Flying_Idle' : 'Idle'), happy: clip(it.fly ? 'Yes' : 'Dance') };
  let cur = null; const play = (k) => { const c = acts[k] || acts.idle; if (!c) return; const a = mixer.clipAction(c); if (cur === a) return; a.reset().fadeIn(0.2).play(); if (cur) cur.fadeOut(0.2); cur = a; };
  play('idle');
  return { o, it, mixer, play, t: Math.random() * 6,
    update(dt, x, y, z, facing, moving) {
      this.t += dt; mixer.update(dt);
      const tx = x - Math.sin(facing) * 0.9 + Math.cos(facing) * 0.55, tz = z - Math.cos(facing) * 0.9 - Math.sin(facing) * 0.55, ty = y + (it.fly ? 1.1 + Math.sin(this.t * 3) * 0.12 : 0);
      const dx = tx - o.position.x, dz = tz - o.position.z, d = Math.hypot(dx, dz);
      if (d > 8) o.position.set(tx, ty, tz);
      const k = Math.min(1, dt * 6); o.position.x += dx * k; o.position.z += dz * k; o.position.y += (ty - o.position.y) * Math.min(1, dt * 8);
      if (d > 0.15) o.rotation.y = Math.atan2(dx, dz); else o.rotation.y = facing;
      play(d > 0.3 || moving ? 'walk' : this.t % 9 < 1.6 ? 'happy' : 'idle');
    } };
}
// whole characters you play as (see chars.js)
export const CHAR_ITEMS = CHARS.map((c) => ({ id: c.id, slot: 'char', name: c.name, price: c.price, tier: c.tier, char: c, ...(c.secret ? { secret: true, rare: t('Owner') } : {}) }));
export const ITEMS = [...CHAR_ITEMS, ...SKINS, ...SUITS, ...ACCS, ...BATS, ...PETS];
// how rare a thing is: 1 common, 2 rare, 3 epic, 4 legendary, 5 mythic (free starter things have none)
export function rarity(it) {
  if (!it) return 0; if (it.tier) return it.tier; if (it.secret) return 5;
  const p = it.price || 0; if (it.set || it.special === 'legend') return Math.max(4, p > 8000 ? 5 : 4);
  return p <= 0 ? 0 : p <= 150 ? 1 : p <= 450 ? 2 : p <= 1500 ? 3 : p <= 8000 ? 4 : 5;
}
export { SUITS };
// the old armours were stuck-on pieces worn in the 'body' place; now they are tops that wrap the body
for (const id of ['b-vest', 'b-iron', 'b-ninja', 'b-gold']) if (save.equip.body === id) { delete save.equip.body; save.equip.top = id; }
// the old plain gold skin was replaced by the radiant one: refund anyone who bought it
if (save.owned.includes('skin-gold')) { save.owned = save.owned.filter((i) => i !== 'skin-gold'); save.coins += 400; if (save.equip.skin === 'skin-gold') save.equip.skin = 'skin-blue'; }
export const ITEM = Object.fromEntries(ITEMS.map((i) => [i.id, i]));
// whole outfits sold together: 20% off the pieces you don't have yet. The pieces are still sold one by one too.
export const setPrice = (s) => Math.round(s.set.filter((id) => !save.owned.includes(id)).reduce((a, id) => a + ITEM[id].price, 0) * 0.8 / 10) * 10;
export const SET_ITEMS = SETS.map((ids) => ids.filter((id) => ITEM[id])).filter((ids) => ids.length > 1 && SET_NAMES[ids[0]])
  .map((ids) => ({ id: 'set:' + ids[0], slot: 'set', set: ids, name: SET_NAMES[ids[0]], get price() { return setPrice(this); } }));
for (const s of SET_ITEMS) ITEM[s.id] = s;
export const owns = (it) => (it.set ? it.set.every((id) => save.owned.includes(id)) : save.owned.includes(it.id));
export const wears = (it) => (it.set ? it.set.every((id) => save.equip[ITEM[id].slot] === id) : save.equip[it.slot] === it.id);
export const CATS = [['paint', '🎨 ' + t('Draw on Bolt')], ['char', t('Characters')], ['rare', t('Rare')], ['skin', t('Colors')], ['set', t('Sets')], ['top', t('Tops')], ['bottom', t('Bottoms')], ['head', t('Head')], ['face', t('Face')], ['body', t('Body')], ['back', t('Back')], ['bat', t('Bats')], ['pet', t('Pets')], ['form', t('Form')]];

// bone frames at rest, so attachments line up with the model's own axes
export const BONE_FIX = {};
export function computeBoneFix() {
  const m = SkeletonUtils.clone(M.Character.scene);
  const mx = new THREE.AnimationMixer(m);
  mx.clipAction(M.Character.animations.find((a) => a.name.endsWith('|Idle'))).play(); mx.update(0.3);
  m.updateMatrixWorld(true);
  m.traverse((o) => {
    if (!o.isBone || !['Head', 'Torso', 'FistR'].includes(o.name)) return;
    BONE_FIX[o.name] = { s: 1 / o.getWorldScale(new THREE.Vector3()).x, q: o.getWorldQuaternion(new THREE.Quaternion()).invert() };
  });
}

// normalise a long item so its grip sits at the origin and it points along +Y, `len` long (character units)
export function gripModel(name, axis, grip, len) {
  const o = M[name].scene.clone();
  const wrap = new THREE.Group(), inner = new THREE.Group(); inner.add(o); wrap.add(inner);
  const box = new THREE.Box3().setFromObject(o), size = box.getSize(V()), k = { x: 0, y: 1, z: 2 }[axis];
  const long = size.getComponent(k), s = len / long;
  o.scale.setScalar(s);
  const c = box.getCenter(V()).multiplyScalar(s), end = (grip > 0 ? box.max : box.min).getComponent(k) * s;
  const off = c.clone(); off.setComponent(k, end); o.position.sub(off);
  // rotate the long axis to +Y with the head pointing away from the grip
  const dir = V(); dir.setComponent(k, -grip);
  inner.quaternion.setFromUnitVectors(dir, V(0, 1, 0));
  return wrap;
}
export const HAND = { p: [0, 0.05, 0.1], r: [0.55, 0, 0] }; // items point up and a little forward; swings rotate this frame

// Bolt has three forms: "ears" (bunny ears, no horns), "horns" (the 3 horns, no ears, +2% speed) and "both" (horns and ears, +3% speed).
// The horns are 3 separate pieces inside the Head_2 mesh; the "ears" form uses a copy of that geometry without them.
const cleanHeads = new WeakMap();
function headWithoutHorns(geo) {
  if (cleanHeads.has(geo)) return cleanHeads.get(geo);
  const P = geo.attributes.position, ix = geo.index, par = Array.from({ length: P.count }, (_, i) => i);
  const find = (x) => { while (par[x] !== x) { par[x] = par[par[x]]; x = par[x]; } return x; };
  const seen = new Map();
  for (let i = 0; i < P.count; i++) { const k = Math.round(P.getX(i) * 1e6) + ',' + Math.round(P.getY(i) * 1e6) + ',' + Math.round(P.getZ(i) * 1e6); if (seen.has(k)) par[find(i)] = find(seen.get(k)); else seen.set(k, i); }
  for (let t = 0; t < ix.count; t += 3) { const a = find(ix.getX(t)); par[find(ix.getX(t + 1))] = a; par[find(ix.getX(t + 2))] = a; }
  const size = new Map(); for (let i = 0; i < P.count; i++) { const r = find(i); size.set(r, (size.get(r) || 0) + 1); }
  let big = -1, bn = 0; for (const [r, n] of size) if (n > bn) { bn = n; big = r; }
  const keep = []; for (let t = 0; t < ix.count; t += 3) if (find(ix.getX(t)) === big) keep.push(ix.getX(t), ix.getX(t + 1), ix.getX(t + 2));
  const g = new THREE.BufferGeometry(); for (const k of Object.keys(geo.attributes)) g.setAttribute(k, geo.attributes[k]); g.setIndex(keep); g.boundingSphere = geo.boundingSphere; g.boundingBox = geo.boundingBox;
  cleanHeads.set(geo, g); return g;
}
export const FORM_UNLOCK_LEVEL = 20;
function PLAIN() { /* the normal look: no shader changes */ }
// ---- fluffy fur: see-through copies of the body, each pushed out a little further, with little strands cut out of them
const FUR_MESH = /^(Body_[234]|Ears|Head_2|Arms_1)$/, furU = { t: { value: 0 } };
function furMat(k, H) {
  const m = new THREE.MeshStandardMaterial({ roughness: 1, metalness: 0 });
  m.onBeforeCompile = (sh) => {
    sh.uniforms.uOff = { value: k * H * 0.055 }; sh.uniforms.uK = { value: k }; sh.uniforms.uF = { value: 80 / H }; sh.uniforms.uT = furU.t;
    sh.vertexShader = 'uniform float uOff; uniform float uK; uniform float uF; uniform float uT; varying vec3 vFurP;\n' + sh.vertexShader.replace('#include <skinning_vertex>', `#include <skinning_vertex>
      vFurP = position * uF;
      transformed += normalize(objectNormal) * uOff;
      transformed.x += sin(uT * 2.6 + position.y * uF * 0.12) * uOff * 0.18 * uK;`);
    sh.fragmentShader = 'uniform float uK; varying vec3 vFurP;\nfloat furH(vec3 p){ p = fract(p * 0.3183099 + 0.1); p *= 17.0; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }\n' + sh.fragmentShader
      .replace('#include <clipping_planes_fragment>', `#include <clipping_planes_fragment>
        { vec3 c = floor(vFurP); float r = furH(c); vec3 f = fract(vFurP) - 0.5; if (length(f) > (1.0 - uK) * 0.7 * (0.55 + 0.45 * r) || r < uK * 0.45) discard; }`)
      .replace('#include <color_fragment>', '#include <color_fragment>\n diffuseColor.rgb *= mix(0.62, 1.1, uK);');
  };
  m.customProgramCacheKey = () => 'fur' + k.toFixed(3) + H.toFixed(5);
  return m;
}
function setFur(model, on) {
  const u = model.userData;
  if (!on) { if (u.fur) { for (const f of u.fur) f.mesh.removeFromParent(); u.fur = null; } return; }
  if (u.fur) return;
  let H = 0; model.traverse((o) => { if (o.isSkinnedMesh && !o.userData.furShell) { o.geometry.computeBoundingBox(); const b = o.geometry.boundingBox; H = Math.max(H, b.max.y - b.min.y); } });
  const N = save.quality === 'low' ? 4 : save.quality === 'high' ? 10 : 7, mats = {}, list = [];
  model.traverse((o) => { if (o.isSkinnedMesh && !o.userData.furShell && !Array.isArray(o.material) && FUR_MESH.test(o.name)) list.push(o); });
  u.fur = [];
  for (const o of list) for (let i = 1; i <= N; i++) {
    const key = o.material.name + i, mat = (mats[key] ||= furMat(i / N, H));
    const sm = new THREE.SkinnedMesh(o.geometry, mat); sm.bind(o.skeleton, o.bindMatrix);
    sm.position.copy(o.position); sm.quaternion.copy(o.quaternion); sm.scale.copy(o.scale); sm.frustumCulled = false; sm.receiveShadow = true;
    sm.userData.furShell = sm.userData.noPaint = true; sm.raycast = () => {}; o.parent.add(sm); u.fur.push({ mesh: sm, src: o, n: o.material.name });
  }
}
function furSync(model) {
  const u = model.userData; if (!u.fur) return; const skin = ITEM[u.equip?.skin];
  for (const f of u.fur) { f.mesh.geometry = f.src.geometry; f.mesh.visible = f.src.visible; const c = skin?.colors?.[f.n]; if (c != null) f.mesh.material.color.setHex(c); else if (u.mats[f.n]) f.mesh.material.color.copy(u.mats[f.n].base); }
}
export function dress(model, equip, opts = {}) {
  const u = model.userData;
  // the other characters come as they are: no colours or clothes, but they hold the bat
  if (u.kk) { if (!u.bones) { u.bones = {}; u.acc = {}; model.traverse((o) => { if (o.isBone) u.bones[o.name] = o; }); } u.equip = { ...equip }; holdItem(model, opts.bat && equip.bat ? 'bat:' + equip.bat : null); return; }
  if (!u.mats) {
    u.mats = {}; u.bones = {}; u.acc = {};
    model.traverse((o) => {
      if (o.isBone) u.bones[o.name] = o;
      if (o.isMesh && o.material) {
        const n = o.material.name;
        if (!u.mats[n]) u.mats[n] = { mat: o.material.clone(), base: o.material.color.clone() };
        o.material = u.mats[n].mat;
      }
    });
  }
  u.equip = { ...equip };
  paint(model); setFur(model, !!ITEM[equip.skin]?.fur);
  // leaving the Glitch or Cosmos skin: their special drawing goes away with them (the face and body look normal again)
  { const fxNow = ITEM[equip.skin]?.fx;
    for (const [key, fxName] of [['glitchU', 'glitch'], ['cosU', 'cosmos']]) if (u[key] && fxNow !== fxName) { for (const k in u.mats) { const mt = u.mats[k]?.mat; if (mt) { mt.onBeforeCompile = PLAIN; mt.needsUpdate = true; } } delete u[key]; model.visible = true; } }
  { const rb = ITEM[equip.skin]?.fx === 'rainbow';
    if (rb && !u.rbU) { u.rbU = { on: { value: 1 }, t: { value: 0 } }; for (const k of ['Main', 'Main2']) if (u.mats[k]?.mat) rainbowBands(u.mats[k].mat, u.rbU); }
    if (u.rbU) u.rbU.on.value = rb ? 1 : 0; }
  for (const slot of SLOTS) {
    const id = equip[slot] || null;
    if (u.acc[slot]?.id === id) continue;
    if (u.acc[slot]) { u.acc[slot].obj.removeFromParent(); delete u.acc[slot]; }
    if (!id || !ITEM[id]) continue;
    const it = ITEM[id];
    if (it.gear || it.suit) { const m = it.gear ? gearMesh(model, it, headWithoutHorns) : suitMesh(model, it, headWithoutHorns); if (m) u.acc[slot] = { id, obj: m }; continue; }
    const o = M[it.model].scene.clone();
    if (Array.isArray(it.s)) o.scale.set(...it.s); else o.scale.setScalar(it.s); o.position.set(...it.p); if (it.r) o.rotation.set(...it.r);
    u.acc[slot] = { id, obj: attach(model, it.bone, o) };
  }
  // outfits worn on the body (top and bottom): they bend with Bolt's own bones
  u.suit ||= {};
  for (const slot of ['top', 'bottom']) {
    const id = ITEM[equip[slot]]?.suit ? equip[slot] : null;
    if (u.suit[slot]?.id === id) continue;
    if (u.suit[slot]) { u.suit[slot].mesh?.removeFromParent(); delete u.suit[slot]; }
    if (id) u.suit[slot] = { id, mesh: suitMesh(model, ITEM[id], headWithoutHorns) };
  }
  // full-head items (the pumpkin) hide the ears
  const horns = equip.form === 'horns' || equip.form === 'both', noEars = equip.form === 'horns' || SLOTS.some((sl) => ITEM[equip[sl]]?.noEars), inv = !!ITEM[equip.skin]?.invisible;
  model.traverse((o) => {
    if (!o.isSkinnedMesh) return;
    if (/^Ears/.test(o.name)) o.visible = !noEars && !inv;
    else if (/^(Body|Head|Arms)/.test(o.name)) {
      o.visible = !inv;
      if (o.name === 'Head_2') { o.userData.fullGeo ||= o.geometry; o.geometry = horns ? o.userData.fullGeo : headWithoutHorns(o.userData.fullGeo); } // ears form hides the horns
    }
  });
  u.invisible = inv; for (const k in u.suit) if (u.suit[k].mesh) u.suit[k].mesh.visible = !inv;
  for (const k in u.suit) u.suit[k].mesh?.traverse((o) => { if (o.name === 'SuitEars') o.visible = !noEars && !inv; });
  furSync(model);
  holdItem(model, opts.bat && equip.bat ? 'bat:' + equip.bat : null);
}
export function paint(model, tint) {
  const u = model.userData; const skin = ITEM[u.equip?.skin] || ITEM['skin-blue'];
  for (const [n, rec] of Object.entries(u.mats)) {
    const c = skin.colors?.[n], m = rec.mat, o = skin.mat?.[n] || {};
    if (c != null) m.color.setHex(c); else m.color.copy(rec.base);
    if (rec.base0 == null) rec.base0 = { metal: m.metalness, rough: m.roughness };
    m.metalness = o.metal ?? rec.base0.metal; m.roughness = o.rough ?? rec.base0.rough;
    if (!m.emissive) m.emissive = new THREE.Color(0);
    m.emissive.setHex(o.emi ?? 0); m.emissiveIntensity = o.ei ?? 1;
    m.transparent = o.op != null; m.opacity = o.op ?? 1;
    // your dye colour (Profile > Colour) on the main parts of the body
    if (u.equip?.dye != null && (n === 'Main' || n === 'Main2' || n === 'Main_Light')) m.color.lerp(new THREE.Color(u.equip.dye), n === 'Main' ? 0.8 : n === 'Main2' ? 0.55 : 0.3);
    if (tint) m.color.lerp(new THREE.Color(tint), 0.65);
  }
  u.fx = skin.fx || null;
  bakePaint(model, tint);
}

// ---- paint on Bolt: colours painted right onto the body, kept per corner of the model (save.paintV = { mesh: { index: hex } }).
// The painted model gets its own copy of the shapes and colours each corner; everything not painted keeps the skin's colour.
const _pc = new THREE.Color(), _pv = new THREE.Vector3();
export const hasPaint = (pv) => !!pv && Object.values(pv).some((d) => d && Object.keys(d).length);
export function setPaintV(model, data) { const u = model.userData; if (!u.mats) return false; u.paintV = hasPaint(data) ? data : null; paint(model); return true; }
function bakePaint(model, tint) {
  const u = model.userData; if (!u.mats) return;
  const on = !!u.paintV; if (!on && !u.pvOn) return;
  if (!on) { for (const rec of Object.values(u.mats)) if (rec.mat.vertexColors) { rec.mat.vertexColors = false; rec.mat.needsUpdate = true; } u.pvOn = false; return; }
  const T = tint != null ? new THREE.Color(tint) : null, base = {};
  for (const [n, rec] of Object.entries(u.mats)) base[n] = rec.mat.color.clone();
  model.traverse((o) => {
    if (!o.isSkinnedMesh || Array.isArray(o.material) || !base[o.material.name] || o.userData.noPaint) return;
    if (!o.userData.pvOwn) { o.geometry = o.geometry.clone(); o.userData.pvOwn = true; }
    const g = o.geometry, n = g.attributes.position.count, b = base[o.material.name], d = u.paintV[o.name];
    let ca = g.attributes.color; if (!ca || ca.itemSize !== 3) { ca = new THREE.BufferAttribute(new Float32Array(n * 3), 3); g.setAttribute('color', ca); }
    for (let i = 0; i < n; i++) { const h = d?.[i]; if (h != null) { _pc.setHex(h); if (T) _pc.lerp(T, 0.65); ca.setXYZ(i, _pc.r, _pc.g, _pc.b); } else ca.setXYZ(i, b.r, b.g, b.b); }
    ca.needsUpdate = true;
  });
  for (const rec of Object.values(u.mats)) { const m = rec.mat; if (!m.vertexColors) { m.vertexColors = true; m.needsUpdate = true; } m.color.setRGB(1, 1, 1); }
  u.pvOn = true;
}
// a brush stroke at a point (in the world): every corner of the body within the radius takes the colour (hex null = rub it out).
// mirror: the same on the other side too. Returns true if anything changed.
function mirrorMap(o) {
  if (o.userData.mir) return o.userData.mir;
  const pos = o.geometry.attributes.position, key = (x, y, z) => `${Math.round(x * 400)},${Math.round(y * 400)},${Math.round(z * 400)}`, at = new Map(), mir = new Int32Array(pos.count).fill(-1);
  for (let i = 0; i < pos.count; i++) { const k = key(pos.getX(i), pos.getY(i), pos.getZ(i)); if (!at.has(k)) at.set(k, []); at.get(k).push(i); }
  for (let i = 0; i < pos.count; i++) { const l = at.get(key(-pos.getX(i), pos.getY(i), pos.getZ(i))); if (l) mir[i] = l[0]; }
  o.userData.mir = { mir, at, key };
  return o.userData.mir;
}
// a whole-body pattern in one tap (stripes, dots, half and half, top and bottom, all over), in the current colour.
// It goes by the body's shape standing still (not the pose it happens to be in), so it always comes out straight.
export function paintPattern(model, data, kind, hex) {
  const list = [], v = new THREE.Vector3(); let y0 = Infinity, y1 = -Infinity;
  model.traverse((o) => { if (o.isSkinnedMesh && !Array.isArray(o.material) && model.userData.mats?.[o.material.name] && !o.userData.noPaint) list.push(o); });
  const P = new Map();
  for (const o of list) { const pos = o.geometry.attributes.position, a = new Float32Array(pos.count * 3); for (let i = 0; i < pos.count; i++) { v.fromBufferAttribute(pos, i).applyMatrix4(o.bindMatrix); a.set([v.x, v.y, v.z], i * 3); y0 = Math.min(y0, v.y); y1 = Math.max(y1, v.y); } P.set(o, a); }
  const H = y1 - y0 || 1;
  for (const o of list) {
    const a = P.get(o), n = a.length / 3, d = (data[o.name] ||= {});
    for (let i = 0; i < n; i++) {
      const x = a[i * 3], y = (a[i * 3 + 1] - y0) / H, z = a[i * 3 + 2]; let on = false;
      if (kind === 'fill') on = true;
      else if (kind === 'stripes') on = Math.floor(y * 11) % 2 === 1;
      else if (kind === 'half') on = x > 0;
      else if (kind === 'top') on = y > 0.5;
      else if (kind === 'dots') { const c = H * 0.09, fx_ = x / c - Math.round(x / c), fy = (a[i * 3 + 1] - y0) / c - Math.round((a[i * 3 + 1] - y0) / c), fz = z / c - Math.round(z / c); on = fx_ * fx_ + fy * fy + fz * fz < 0.09; }
      if (on) { if (hex == null) delete d[i]; else d[i] = hex; }
    }
  }
  for (const k of Object.keys(data)) if (!Object.keys(data[k]).length) delete data[k];
}
export function paintStroke(model, data, point, radius, hex, mirror) {
  model.updateMatrixWorld(true); const r2 = radius * radius; let changed = false;
  const set = (o, i) => { const d = (data[o.name] ||= {}); if (hex == null) { if (d[i] != null) { delete d[i]; changed = true; } } else if (d[i] !== hex) { d[i] = hex; changed = true; } };
  model.traverse((o) => {
    if (!o.isSkinnedMesh || Array.isArray(o.material) || !model.userData.mats?.[o.material.name] || o.userData.noPaint) return;
    const n = o.geometry.attributes.position.count, M = mirror ? mirrorMap(o) : null, pos = o.geometry.attributes.position;
    for (let i = 0; i < n; i++) {
      o.getVertexPosition(i, _pv); _pv.applyMatrix4(o.matrixWorld); if (_pv.distanceToSquared(point) > r2) continue;
      // corners at the same spot (the model's faces don't share them) all take it, so there are no gaps
      if (M) { for (const j of M.at.get(M.key(pos.getX(i), pos.getY(i), pos.getZ(i))) || [i]) { set(o, j); const mj = M.mir[j]; if (mj >= 0) for (const q of M.at.get(M.key(pos.getX(mj), pos.getY(mj), pos.getZ(mj))) || [mj]) set(o, q); } }
      else set(o, i);
    }
  });
  for (const k of Object.keys(data)) if (!Object.keys(data[k]).length) delete data[k];
  return changed;
}

// per-frame skin effects: sparkles, orbiting dust, glowing trails, and the gold that spreads under your feet
const goldGeo = new THREE.CircleGeometry(0.55, 6); goldGeo.rotateX(-PI / 2);
const goldMat = new THREE.MeshStandardMaterial({ color: 0xffc21a, metalness: 1, roughness: 0.2, emissive: 0x6a3a00, emissiveIntensity: 0.6, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 });
let goldPool = null; const goldMarks = [];
const tmpM = new THREE.Matrix4(), tmpQ = new THREE.Quaternion(), tmpS = new THREE.Vector3();
// turns a material into small glowing squares (TV colour-bar colours) that flicker and slide over time
function pixelate(mat, tU) {
  mat.onBeforeCompile = (sh) => {
    sh.uniforms.gT = tU;
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vGP; varying vec3 vGN;').replace('#include <project_vertex>', '#include <project_vertex>\nvGP = transformed; vGN = objectNormal;');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>
varying vec3 vGP; varying vec3 vGN; uniform float gT;
vec3 gBar(float i){ i = mod(i, 7.0); return i < 1.0 ? vec3(.75) : i < 2.0 ? vec3(.75,.75,0.) : i < 3.0 ? vec3(0.,.75,.75) : i < 4.0 ? vec3(0.,.75,0.) : i < 5.0 ? vec3(.75,0.,.75) : i < 6.0 ? vec3(.75,0.,0.) : vec3(0.,0.,.75); }
float gH(vec3 p){ return fract(sin(dot(p, vec3(12.9898,78.233,37.719))) * 43758.5453); }`)
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
{ vec3 c3 = floor(vGP * 650.0); float row = floor(gT * 2.0 + c3.y * 0.004); float sh = step(0.93, gH(vec3(c3.y, floor(gT * 8.0), 1.0))) * floor(gH(vec3(c3.y, floor(gT*8.0), 2.0)) * 5.0);
  vec3 c = vec3(c3.x + sh, c3.y, c3.z); float h = gH(c + floor(gT * 3.0) * step(0.8, gH(c)));
  vec3 col = gBar(floor(h * 7.0) + row); vec3 f = fract(vGP * 650.0); vec3 an = abs(vGN); vec2 g2 = an.x > an.y && an.x > an.z ? f.yz : an.y > an.z ? f.xz : f.xy; float edge = step(0.22, g2.x) * step(0.22, g2.y); if (edge < 0.5) discard; // a gap between pixels, like a TV screen
  if (fract(gT * 0.2) > 0.95) col = vec3(gH(c + gT));
  diffuseColor.rgb = col; totalEmissiveRadiance += col * 1.1 * (0.8 + 0.2 * sin(gT * 20.0 + h * 30.0)); }`);
  };
  mat.side = THREE.FrontSide; mat.needsUpdate = true;
}
// Rainbow skin: the body is painted in 7 big bands from the head down: red, pink, orange, yellow, green, blue, purple. It is a shader with an on/off switch, so changing to another skin simply switches it off.
function rainbowBands(mat, U) {
  mat.onBeforeCompile = (sh) => {
    sh.uniforms.rbOn = U.on; sh.uniforms.rbT = U.t;
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying float vRH;').replace('#include <project_vertex>', '#include <project_vertex>\nvRH = ((modelMatrix * vec4(transformed, 1.0)).y - modelMatrix[3].y) / (length(modelMatrix[1].xyz) * 0.01);');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>
varying float vRH; uniform float rbOn; uniform float rbT;
vec3 rbCol(float i){ i = mod(i, 7.0); return i < 1.0 ? vec3(.92,.12,.15) : i < 2.0 ? vec3(1.,.42,.75) : i < 3.0 ? vec3(1.,.52,.06) : i < 4.0 ? vec3(1.,.85,.08) : i < 5.0 ? vec3(.16,.72,.28) : i < 6.0 ? vec3(.15,.46,1.) : vec3(.6,.25,.88); }`)
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
if (rbOn > 0.5) { float tt = clamp(vRH / 2.2, 0.0, 1.0); vec3 col = pow(rbCol(floor((1.0 - tt) * 6.999)), vec3(2.2)); diffuseColor.rgb = col; totalEmissiveRadiance += col * 0.06; }`);
  };
  mat.needsUpdate = true;
}
// the body becomes a window onto moving space: drifting nebula clouds, twinkling stars, a spinning galaxy and passing comets
function cosmos(mat, tU) {
  mat.onBeforeCompile = (sh) => {
    sh.uniforms.cT = tU;
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vCP;').replace('#include <project_vertex>', '#include <project_vertex>\nvCP = transformed;');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>
varying vec3 vCP; uniform float cT;
float cH(vec3 p){ return fract(sin(dot(p, vec3(12.9898,78.233,37.719))) * 43758.5453); }
float cN(vec3 p){ vec3 i = floor(p), f = fract(p); f = f*f*(3.0-2.0*f);
  return mix(mix(mix(cH(i), cH(i+vec3(1,0,0)), f.x), mix(cH(i+vec3(0,1,0)), cH(i+vec3(1,1,0)), f.x), f.y), mix(mix(cH(i+vec3(0,0,1)), cH(i+vec3(1,0,1)), f.x), mix(cH(i+vec3(0,1,1)), cH(i+vec3(1,1,1)), f.x), f.y), f.z); }
float cF(vec3 p){ float v = 0.0, a = 0.5; for (int i = 0; i < 5; i++) { v += a * cN(p); p *= 2.03; a *= 0.5; } return v; }`)
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
{ vec3 p = vCP * 160.0; vec3 q = p + vec3(cT * 0.5, cT * 0.22, -cT * 0.3);
  float n1 = cF(q), n2 = cF(q * 1.9 + 4.0 + cT * 0.15);
  vec3 neb = vec3(0.005, 0.0, 0.02) + vec3(0.5, 0.08, 0.75) * pow(smoothstep(0.45, 0.85, n1), 1.5) + vec3(0.05, 0.4, 1.0) * pow(smoothstep(0.55, 0.9, n2), 1.5) * 0.9 + vec3(1.0, 0.3, 0.55) * smoothstep(0.75, 0.95, n1 * n2 * 1.7) * 0.8;
  vec3 sc = floor(p * 14.0 + vec3(cT * 3.0, 0.0, 0.0)); float sh = cH(sc); float st = step(0.975, sh) * (0.5 + 0.5 * sin(cT * 7.0 + sh * 60.0));
  vec3 sc2 = floor(p * 6.0 - vec3(cT * 1.0, 0.0, 0.0)); float st2 = step(0.993, cH(sc2 + 7.0)) * 1.8;
  vec2 g = vec2(vCP.x, vCP.y - 0.026) * 160.0; float r = length(g) * 0.25, ang = atan(g.y, g.x) + cT * 0.8; float gal = smoothstep(1.0, 0.0, r) * pow(0.5 + 0.5 * sin(ang * 2.0 - r * 10.0), 3.0);
  vec3 col = neb + vec3(st + st2) + vec3(1.0, 0.85, 1.0) * gal * 0.9;
  diffuseColor.rgb = vec3(0.0); totalEmissiveRadiance = col * 1.3; }`);
  };
  mat.needsUpdate = true;
}
export function skinFx(model, dt, pos, opts = {}) {
  const u = model.userData; if (u.fur) furU.t.value = performance.now() / 1000; if (!u.fx) return;
  u.fxT = (u.fxT || 0) + dt; const t = u.fxT, moving = opts.moving, grounded = opts.grounded !== false;
  const P = opts.puffs; if (!P) return;
  const at = (dx, dy, dz) => V(pos.x + dx, pos.y + dy, pos.z + dz);
  // the owner's Glitch: TV test-pattern colour bars that keep sliding, cutting out to static and jumping a step
  if (u.fx === 'cosmos') { if (!u.cosU) { u.cosU = { value: 0 }; for (const k in u.mats) { if (k === 'EyeColor') continue; const mt = u.mats[k]?.mat; if (mt) cosmos(mt, u.cosU); } } u.cosU.value = t; }
  if (u.fx === 'glitch') {
    const BARS = [0xc0c0c0, 0xc0c000, 0x00c0c0, 0x00c000, 0xc000c0, 0xc00000, 0x0000c0];
    // the body is drawn as a mosaic of tiny glowing squares in the test-pattern colours, flickering cell by cell
    if (!u.glitchU) { u.glitchU = { value: 0 }; for (const k in u.mats) { if (k === 'EyeColor') continue; const mt = u.mats[k]?.mat; if (mt) pixelate(mt, u.glitchU); } }
    u.glitchU.value = t;
    model.visible = !((t % 7) > 6.85);
    if (Math.random() < dt * (moving ? 22 : 8)) P.emit({ pos: at(rand(-0.5, 0.5), rand(0.2, 1.8), rand(-0.5, 0.5)), vel: V(0, 0.4, 0), life: 0.5, size: 0.1, color: BARS[Math.floor(Math.random() * 7)] });
  }
  if (u.fx === 'rainbow') { if (u.rbU) u.rbU.t.value = t; const c = new THREE.Color().setHSL((t * 0.25) % 1, 0.85, 0.55); if (Math.random() < dt * 10) P.emit({ pos: at(rand(-0.5, 0.5), rand(0.3, 1.8), rand(-0.5, 0.5)), vel: V(0, 0.6, 0), life: 0.6, size: 0.12, color: c.getHex() }); }
  if (u.fx === 'storm') { for (let k = 0; k < 2; k++) if (Math.random() < dt * 40) { const a = rand(0, PI * 2), rr = rand(0.5, 1.0); P.emit({ pos: at(Math.cos(a) * rr, rand(0.1, 2.2), Math.sin(a) * rr), vel: V(Math.cos(a) * 1.5, rand(1.5, 4), Math.sin(a) * 1.5), life: 0.3, size: rand(0.08, 0.2), color: [0xffffff, 0xc58cff, 0x7aa8ff][Math.floor(rand(0, 3))] }); } }
  if (u.fx === 'ice' && Math.random() < dt * 9) P.emit({ pos: at(rand(-0.7, 0.7), rand(1.2, 2.4), rand(-0.7, 0.7)), vel: V(rand(-0.15, 0.15), -0.5, rand(-0.15, 0.15)), life: 1.1, size: 0.09, color: 0xf4fcff });
  if (u.fx === 'shadow' && Math.random() < dt * 14) P.emit({ pos: at(rand(-0.5, 0.5), rand(0.2, 1.6), rand(-0.5, 0.5)), vel: V(rand(-0.3, 0.3), rand(0.4, 1.1), rand(-0.3, 0.3)), life: 0.8, size: rand(0.12, 0.2), color: [0x1a1030, 0x2a1a55, 0x4a2a99][Math.floor(rand(0, 3))] });
  if (u.fx === 'forest' && Math.random() < dt * 7) P.emit({ pos: at(rand(-0.8, 0.8), rand(1.0, 2.3), rand(-0.8, 0.8)), vel: V(rand(-0.4, 0.4), -0.45, rand(-0.4, 0.4)), life: 1.3, size: rand(0.1, 0.16), color: [0x4fbf3a, 0x8fd44a, 0x2f8f3f][Math.floor(rand(0, 3))] });
  if (u.fx === 'candy' && Math.random() < dt * 11) P.emit({ pos: at(rand(-0.7, 0.7), rand(0.4, 2.0), rand(-0.7, 0.7)), vel: V(0, 0.4, 0), life: 0.8, size: rand(0.07, 0.13), color: [0xff4fa0, 0xffe14a, 0x6adcff, 0xb06cff][Math.floor(rand(0, 4))] });
  if (u.fx === 'chrome' && Math.random() < dt * 6) P.emit({ pos: at(rand(-0.6, 0.6), rand(0.3, 1.9), rand(-0.6, 0.6)), vel: V(0, 0.1, 0), life: 0.35, size: rand(0.1, 0.18), color: 0xffffff });
  if (u.fx === 'sand' && Math.random() < dt * 10) P.emit({ pos: at(rand(-0.6, 0.6), rand(0.1, 0.5), rand(-0.6, 0.6)), vel: V(rand(-0.8, 0.8), rand(0.2, 0.6), rand(-0.8, 0.8)), life: 0.7, size: rand(0.08, 0.14), color: 0xe8c07a });
  if (u.fx === 'ocean' && Math.random() < dt * 9) P.emit({ pos: at(rand(-0.6, 0.6), rand(0.2, 1.2), rand(-0.6, 0.6)), vel: V(rand(-0.1, 0.1), rand(0.9, 1.6), rand(-0.1, 0.1)), life: 1.0, size: rand(0.07, 0.14), color: 0xcdf3ff });
  if (u.fx === 'crystal' && Math.random() < dt * 8) P.emit({ pos: at(rand(-0.6, 0.6), rand(0.2, 2), rand(-0.6, 0.6)), vel: V(0, 0.3, 0), life: 0.7, size: 0.1, color: 0xe8fbff });
  if (u.fx === 'lava' && Math.random() < dt * 14) P.emit({ pos: at(rand(-0.4, 0.4), rand(0.3, 1.5), rand(-0.4, 0.4)), vel: V(rand(-0.4, 0.4), rand(1, 2.5), rand(-0.4, 0.4)), life: rand(0.5, 0.9), size: rand(0.08, 0.15), color: [0xff4a10, 0xffb02e, 0xff7a1f][Math.floor(rand(0, 3))] });
  if (u.fx === 'galaxy' && Math.random() < dt * 12) P.emit({ pos: at(rand(-0.8, 0.8), rand(0.2, 2.2), rand(-0.8, 0.8)), vel: V(0, 0.2, 0), life: 0.9, size: rand(0.06, 0.12), color: [0xffffff, 0xbfa8ff, 0x8fd8ff][Math.floor(rand(0, 3))] });
  if (u.fx === 'void' || u.fx === 'bolt') for (let k = 0; k < 2; k++) if (Math.random() < dt * 22) { const a = t * 4 + rand(0, PI * 2), r = rand(0.7, 1.1); P.emit({ pos: at(Math.cos(a) * r, rand(0.3, 1.7), Math.sin(a) * r), vel: V(-Math.sin(a) * 2, 0.2, Math.cos(a) * 2), life: 0.5, size: rand(0.08, 0.16), color: [0x1a0830, 0x7a2cff, 0x3a0f7a][Math.floor(rand(0, 3))] }); }
  if (u.fx === 'gold' || u.fx === 'bolt') {
    if (Math.random() < dt * 10) P.emit({ pos: at(rand(-0.6, 0.6), rand(0.3, 2), rand(-0.6, 0.6)), vel: V(0, 0.5, 0), life: 0.6, size: 0.1, color: 0xfff1b8 });
    u.goldT = (u.goldT || 0) - dt;
    if (moving && grounded && u.goldT <= 0 && opts.scene) { u.goldT = 0.09; goldMark(opts.scene, pos); }
  }
}
function goldMark(sc, pos) {
  if (!goldPool) { goldPool = new THREE.InstancedMesh(goldGeo, goldMat, 160); goldPool.count = 0; goldPool.frustumCulled = false; goldPool.renderOrder = 2; }
  if (goldPool.parent !== sc) sc.add(goldPool);
  if (goldMarks.length >= 160) goldMarks.shift();
  goldMarks.push({ x: pos.x + rand(-0.15, 0.15), y: pos.y + 0.03, z: pos.z + rand(-0.15, 0.15), t: 0, r: rand(0, PI) });
}
export function updateGold(dt) {
  SUIT_T.value += dt;
  if (!goldPool) return;
  for (const g of goldMarks) g.t += dt;
  while (goldMarks.length && goldMarks[0].t > 2) goldMarks.shift();
  goldMarks.forEach((g, i) => { const k = g.t < 0.15 ? g.t / 0.15 : g.t > 1.6 ? Math.max(0, (2 - g.t) / 0.4) : 1; tmpQ.setFromAxisAngle(V(0, 1, 0), g.r); tmpM.compose(V(g.x, g.y, g.z), tmpQ, tmpS.set(k * 1.3, 1, k * 1.3)); goldPool.setMatrixAt(i, tmpM); });
  goldPool.count = goldMarks.length; goldPool.instanceMatrix.needsUpdate = true;
}
function attach(model, boneName, obj) {
  const u = model.userData; if (u.kk) boneName = KK_BONE[boneName] || boneName;
  const fix = (u.kk ? KK_FIX : BONE_FIX)[boneName] || { s: 1, q: new THREE.Quaternion() }, bone = u.bones[boneName] || model;
  const holder = new THREE.Group(); holder.scale.setScalar(fix.s); holder.quaternion.copy(fix.q);
  obj.traverse((x) => { if (x.isMesh) x.castShadow = true; });
  holder.add(obj); bone.add(holder); return holder;
}
// team modes: a pole with the team's flag sticking up from your back
export function teamFlag(model, team) {
  const u = model.userData;
  if (u.flag) { u.flag.removeFromParent(); u.flag = null; }
  if (!team) return;
  const o = M[team === 'blue' ? 'k/flag-large-blue' : 'k/flag-large-red'].scene.clone();
  // green and yellow teams: the red flag with its cloth recoloured
  const tc = { green: 0x2ec45a, yellow: 0xffd23f }[team];
  if (tc) o.traverse((m) => { if (m.isMesh) { m.material = m.material.clone(); const c = m.material.color; if (c && c.r > 0.5 && c.g < 0.45) c.setHex(tc); } });
  o.scale.setScalar(3.4); o.position.set(0.15, 0.2, -0.75); o.rotation.set(-0.15, 0, 0);
  u.flag = attach(model, 'Torso', o);
}
// key: 'bat:<id>' or 'gun:<weaponId>' or null
export function holdItem(model, key, gun) {
  const u = model.userData;
  if (u.held?.key === key) return;
  if (u.held) { u.held.obj.removeFromParent(); u.held = null; }
  if (!key) return;
  let item;
  if (key.startsWith('bat:')) { const b = ITEM[key.slice(4)]; item = gripModel(b.model, b.axis, b.grip, b.len); }
  else { item = gripModel(gun.model, 'z', gun.grip ?? 1, gun.len ?? 1.5); }
  const h = new THREE.Group(); h.position.set(...HAND.p); h.rotation.set(...(key.startsWith('gun:') ? [PI / 2, 0, 0] : HAND.r)); h.add(item);
  u.held = { key, obj: attach(model, 'FistR', h), frame: h };
}
export function randomEquip(withBat = true) {
  const e = { skin: pick(SKINS.filter((s) => !s.rare && !s.hidden && s.id !== 'skin-blue')).id };
  for (const slot of SLOTS) if (Math.random() < 0.4) { const l = ACCS.filter((a) => a.slot === slot && !a.secret && !a.hidden); if (l.length) e[slot] = pick(l).id; }
  { const f = Math.random(); if (f < 0.45) { const set = pick(SETS); for (const id of set) if (ITEM[id] && (set.length < 3 || Math.random() < 0.8)) e[ITEM[id].slot] = id; } else if (f < 0.65) e.top = pick(SUITS.filter((x) => x.slot === 'top')).id; else if (f < 0.75) e.bottom = pick(SUITS.filter((x) => x.slot === 'bottom')).id; }
  if (Math.random() < 0.3) e.pet = pick(PETS).id;
  if (withBat) e.bat = pick(BATS).id;
  { const f = Math.random(); if (f < 0.15) e.form = 'horns'; else if (f < 0.22) e.form = 'both'; } // some bots have the faster forms
  const pool = CHARS.filter((c) => !c.secret); if (charsReady() && pool.length && Math.random() < 0.45) e.char = pick(pool).id; // some bots are other characters
  return e;
}

// thumbnails rendered once from the real 3D models
export const THUMB = {};
const thumbCache = {};
export function makeThumbs() {
  const size = 160, rt = new THREE.WebGLRenderTarget(size, size, { samples: 4 });
  rt.texture.colorSpace = THREE.SRGBColorSpace;
  const ts = new THREE.Scene(); ts.environment = scene.environment; ts.environmentIntensity = 0.8;
  ts.add(new THREE.HemisphereLight(0xffffff, 0x8899bb, 2.4));
  const dl = new THREE.DirectionalLight(0xffffff, 2.2); dl.position.set(2, 3, 4); ts.add(dl);
  const cam = new THREE.PerspectiveCamera(30, 1, 0.01, 100);
  const px = new Uint8Array(size * size * 4), cv = document.createElement('canvas'); cv.width = cv.height = size;
  const ctx = cv.getContext('2d'), img = ctx.createImageData(size, size);
  const shoot = (obj, look, dist, h) => {
    ts.add(obj);
    cam.position.set(look.x + dist * 0.45, look.y + h, look.z + dist); cam.lookAt(look);
    renderer.setRenderTarget(rt); renderer.setClearColor(0x000000, 0); renderer.clear(); renderer.render(ts, cam); renderer.setRenderTarget(null);
    renderer.readRenderTargetPixels(rt, 0, 0, size, size, px);
    for (let y = 0; y < size; y++) img.data.set(px.subarray((size - 1 - y) * size * 4, (size - y) * size * 4), y * size * 4);
    ctx.putImageData(img, 0, 0); ts.remove(obj); freeModel(obj);
    return cv.toDataURL('image/png');
  };
  const frame = (o, yaw) => {
    const g = new THREE.Group(); g.add(o); g.rotation.y = yaw; g.updateMatrixWorld(true);
    const box = new THREE.Box3().setFromObject(g), c = box.getCenter(V()), r = box.getSize(V()).length();
    return shoot(g, c, r * 1.55, r * 0.35);
  };
  for (const it of ITEMS) {
    if (it.slot === 'char') { THUMB[it.id] = charThumb(it.id); continue; }
    if (it.slot === 'skin') THUMB[it.id] = skinThumb(it.id, shoot);
    else if (it.suit || it.gear) THUMB[it.id] = suitThumb(it, shoot);
    else if (it.slot === 'bat') { const o = gripModel(it.model, it.axis, it.grip, it.len); o.rotation.z = -0.7; THUMB[it.id] = frame(o, 0.3); }
    else if (it.slot === 'pet') { const o = SkeletonUtils.clone(M[it.model].scene); THUMB[it.id] = frame(o, -0.5); }
    else { const o = M[it.model].scene.clone(); if (it.r) o.rotation.set(...it.r); THUMB[it.id] = frame(o, it.slot === 'back' ? PI + 0.5 : -0.5); }
  }
  for (const s of SET_ITEMS) {
    const m = SkeletonUtils.clone(M.Character.scene); const e = { skin: 'skin-blue' }; for (const id of s.set) e[ITEM[id].slot] = id; dress(m, e);
    const mx = new THREE.AnimationMixer(m); mx.clipAction(M.Character.animations.find((a) => a.name.endsWith('|Idle'))).play(); mx.update(0.3);
    m.rotation.y = -0.4; THUMB[s.id] = shoot(m, V(0, 2.0, 0), 6.6, 0.6);
  }
  // portraits used by the player list while matchmaking
  THUMB.portrait = (equip) => {
    const key = JSON.stringify(equip);
    if (thumbCache[key]) return thumbCache[key];
    const m = SkeletonUtils.clone(M.Character.scene); dress(m, equip);
    const mx = new THREE.AnimationMixer(m); mx.clipAction(M.Character.animations.find((a) => a.name.endsWith('|Idle'))).play(); mx.update(0.3);
    m.rotation.y = -0.3; renderer.setClearColor(0x000000, 0);
    const url = shoot(m, V(0, 2.5, 0), 4.8, 0.3); renderer.setClearColor(0x000000, 1);
    return (thumbCache[key] = url);
  };
  THUMB._shoot = shoot;
  renderer.setClearColor(0x000000, 1);
}
function suitThumb(it, shoot) {
  const m = SkeletonUtils.clone(M.Character.scene); dress(m, { skin: 'skin-blue', [it.slot]: it.id });
  const mx = new THREE.AnimationMixer(m); mx.clipAction(M.Character.animations.find((a) => a.name.endsWith('|Idle'))).play(); mx.update(0.3);
  if (it.slot === 'head' || it.slot === 'face') { m.rotation.y = -0.45; return shoot(m, V(0, it.slot === 'head' ? 2.9 : 2.45, 0), 4.0, 0.3); }
  if (it.slot === 'back') { m.rotation.y = Math.PI - 0.7; return shoot(m, V(0, 2.0, 0), 6.0, 0.6); }
  m.rotation.y = it.slot === 'top' ? -0.5 : -0.4; return it.slot === 'top' ? shoot(m, V(0, 1.75, 0), 5.2, 0.5) : shoot(m, V(0, 1.2, 0), 5.0, 0.4);
}
function skinThumb(id, shoot) {
  const m = SkeletonUtils.clone(M.Character.scene); dress(m, { skin: id });
  const mx = new THREE.AnimationMixer(m); mx.clipAction(M.Character.animations.find((a) => a.name.endsWith('|Idle'))).play(); mx.update(0.3);
  m.rotation.y = -0.35; return shoot(m, V(0, 2.1, 0), 6.2, 0.6);
}
export function equipOf() { return { ...save.equip }; }

// for the test tools
BD.cos = { dress, ITEM, ACCS, SKINS, headWithoutHorns };
