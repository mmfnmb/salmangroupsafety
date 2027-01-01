// Pipe Peaks: a race built only from KayKit Platformer Pack pieces (free tier, CC0):
// blue platforms and ramps, pillars standing in the sea, a wooden scaffold bridge, springs, hoops,
// and big pipes you ride through (run into the mouth, whoosh along the pipe, pop out the other end).
// It registers itself into MODES / MODE_LIST when this module loads (like party.js .. party3.js).
import { THREE, CANNON, M, G, V, PI, rand, pick, clamp, place, sfx, fx, puffs, toast, sea, world, matGround, matBall, G_STATIC, G_RUNNER, G_HAZARD, G_BALL, G_PROJ } from './core.js';
import { t } from './i18n.js';
import { Level } from './level.js';
import { MODES, MODE_LIST } from './modes.js';
import { U, kkReady, fantasyReady, fantasyLoad, piece, solid, slab, ramp, railing, star, diamond, arch, springPad, hoop, tube, rideTick, rideCleanup, waterSlide, kn, knSolid, cloudsAround } from './fantasy.js';

// ---------------------------------------------------------------- the race
const P_SEA = -5;
const pipes = {
  id: 'pipes', name: t('Pipe Peaks'), short: t('Race'), kind: 'race', icon: 'flag',
  desc: t('Ramps, pillars over the sea, a high wooden bridge and big pipes you ride through'), weapons: t('Freeze + Push'),
  fantasy: true, ready: fantasyReady, preload: () => fantasyLoad(),
  build() {
    const L = new Level({ killY: P_SEA + 1.6, pickupPool: [{ id: 'freeze', w: 1 }, { id: 'push', w: 1 }] }); G.level = L;
    this.tubes = []; this.hoops = []; this.slides = []; this.pads = []; this.stones = []; this.ballT = 3; this.t = 0; this.rt = 0;
    // the sea comes right up under the course; it goes back down when the level is thrown away
    const seaY = sea.position.y; sea.position.y = P_SEA; L.onDispose = () => { sea.position.y = seaY; };
    const T4 = 4 * U, T6 = 6 * U, W = 9.6;

    // ===== 1. the start plaza
    slab(L, -W, W, 16, -16, 0, { tall: 4, colors: ['blue', 'yellow'] });
    // what the hill stands on (down into the sea)
    slab(L, -W, W, -16, -51.2, -U, { tall: 4, colors: ['blue'] });
    for (const x of [-6.4, 0, 6.4]) piece(L, 'platform_arrow_4x4x1_blue', x, -U, -19.2, PI);
    L.box(0, -U / 2, -19.2, W, U / 2, T4 / 2);
    for (const x of [-6.4, 0, 6.4]) L.zones.push({ type: 'speed', x, y: 0, z: -19.2, hx: T4 / 2, hz: T4 / 2, dir: { x: 0, z: -1 } });
    railing(L, -W, 16, W, 16, 0); railing(L, -W, 16, -W, -16, 0); railing(L, W, -16, W, 16, 0);
    arch(L, 'arch_wide_red', 0, 0, -5, U * 2);
    for (const x of [-W + 0.6, W - 0.6]) { solid(L, 'flag_C_yellow', x, 0, 14.6, x < 0 ? 0 : PI); }
    for (let z = 2; z > -14; z -= 3.2) star(L, Math.sin(z * 0.4) * 4, 1.1, z);
    L.checkpoint(0, 0, 8);

    // ===== 2. Step Hill: stairs (left), a ramp with rolling balls (middle), a spring (right) up to the plateau
    slab(L, 3.2, W, -22.4, -32, 0, { colors: ['blue'] }); slab(L, -W, -3.2, -22.4, -32, 0, { colors: ['blue'] });
    ramp(L, 4, 6, 4, 'blue', 0, 0, -27.2);
    piece(L, 'platform_4x2x1_yellow', -6.4, 0, -24); L.box(-6.4, U / 2, -24, T4 / 2, U / 2, U);
    piece(L, 'platform_4x2x2_red', -6.4, 0, -27.2); L.box(-6.4, U, -27.2, T4 / 2, U, U);
    piece(L, 'platform_4x2x4_yellow', -6.4, -U, -30.4); L.box(-6.4, U, -30.4, T4 / 2, 2 * U, U);
    springPad(L, 6.4, -26, 0, 20.5);
    // the plateau: tall blocks, grey sides and coloured tops
    slab(L, -W, W, -32, -51.2, 3 * U, { tall: 4, pick: (i, j) => (i === 1 ? 'yellow' : j === 1 ? 'green' : 'blue') });
    arch(L, 'arch_tall_red', 0, 3 * U, -41.6, U);
    for (const x of [-W + 0.5, W - 0.5]) solid(L, 'flag_A_green', x, 3 * U, -50.6, x < 0 ? 0 : PI);
    for (const x of [-6.4, 6.4]) star(L, x, 3 * U + 1.1, -40);
    L.checkpoint(0, 3 * U, -36);
    this.ballSpot = V(0, 3 * U + 1.4, -33.6);

    // ===== 3. pillar hop over the sea (the second row slides from side to side)
    const top = 3 * U, rows = [[-57.6, [-8, 0, 8]], [-67.2, [-4.8, 4.8]], [-76.8, [-8, 0, 8]], [-86.4, [-4.8, 4.8]]], cols = ['yellow', 'green', 'red', 'blue'];
    rows.forEach(([z, xs], ri) => xs.forEach((x, k) => {
      const c = cols[(ri + k) % 4], moving = ri === 1;
      if (!moving) { piece(L, `platform_4x4x1_${c}`, x, top - U, z); L.box(x, top - U / 2, z, T4 / 2, U / 2, T4 / 2); piece(L, 'pillar_2x2x8', x, top - U - 8 * U, z); }
      else this.slider(L, `platform_4x4x1_${c}`, x, top, z, k ? -1 : 1);
      this.stones.push({ x, z, y: top, moving: moving ? this.lastSlider : null });
      if ((ri + k) % 2 === 0) star(L, x, top + 1.2, z);
    }));
    L.checkpoint(0, top, -57.6, 3);

    // ===== 4. three islands in the sea; two crossings between them
    const isl = (z0, z1) => slab(L, -W, W, z0, z1, 0, { n: 6, tall: 4, colors: ['green'] });
    isl(-92.8, -112); isl(-124.8, -144); isl(-156.8, -176);
    L.checkpoint(0, 0, -97); L.checkpoint(0, 0, -129); L.checkpoint(0, 0, -161);
    // crossing 1, left: a red pipe that goes up, over in a U, down and along the sea
    tube(L, this, 'red', V(-6.4, U, -104), '+z', [['B', 'up'], ['S', 2], ['U', '-z'], ['S', 2], ['B', '-z'], ['S', 4]]);
    for (const z of [-116.8, -121.6]) solid(L, 'pillar_2x2x8', -6.4, -8 * U, z);
    // crossing 1, middle: stepping stones on thin pillars
    for (const z of [-115.6, -121.2]) { piece(L, 'platform_2x2x1_yellow', 0, -U, z); L.box(0, -U / 2, z, U, U / 2, U); piece(L, 'pillar_1x1x8', 0, -U - 8 * U, z); }
    // right: a spring up to the high wooden bridge, which runs all the way to the first floor of the tower
    springPad(L, 4.8, -95.6, 0, 22);
    this.bridge(L, 4.8, -99.2, -176, 4 * U);
    // crossing 2, left: ferry platforms that slide over the gap
    this.ferries = [];
    for (const [x, ph] of [[-7.2, 0], [-2.2, PI]]) this.ferry(L, `platform_4x4x1_${ph ? 'yellow' : 'red'}`, x, 0, -150.4, ph);
    // crossing 2, middle: a yellow pipe; right: under the bridge there is only sea
    tube(L, this, 'yellow', V(1.6, U, -136), '+z', [['S', 2], ['B', 'up'], ['S', 2], ['U', '-z'], ['S', 2], ['B', '-z'], ['S', 2]]);
    for (const z of [-152, -155.2]) solid(L, 'pillar_2x2x8', 1.6, -8 * U, z);
    // hoops on island 2
    hoop(L, this, -4.6, 0, -130, 'red'); hoop(L, this, -4.6, 0, -139, 'blue');
    for (const z of [-128, -134, -141]) star(L, -1.4, 1.1, z, 'yellow');

    // ===== 5. the tower: floor 1 at 6.4 m, the top at 12.8 m with the finish
    const F1 = 4 * U, F2 = 8 * U;
    slab(L, -W, W, -176, -185.6, F1 - 4 * U, { n: 6, tall: 4, colors: ['blue'] });
    slab(L, -W, W, -176, -185.6, F1, { n: 6, tall: 4, colors: ['red', 'blue'] });
    for (const yy of [F1 - 4 * U, F1, F2]) slab(L, -W, W, -185.6, -214.4, yy, { n: 6, tall: 4, pick: (i, j) => (yy === F2 ? ((i + j) % 2 ? 'yellow' : 'blue') : (i + j) % 2 ? 'blue' : 'red') });
    // left: a ramp up to floor 1, then a spring to the top
    ramp(L, 6, 2, 2, 'blue', -4.8, 0, -164.8); ramp(L, 6, 6, 4, 'blue', -4.8, U, -171.2);
    springPad(L, -4.8, -180.8, F1, 22.5, 'yellow');
    // right: stairs from floor 1 to the top
    for (let k = 0; k < 3; k++) { const z = -177.6 - k * 2 * U, h = F1 + (k + 1) * U; piece(L, `platform_4x2x4_${k % 2 ? 'yellow' : 'red'}`, 3.2, h - 4 * U, z); L.box(3.2, h - U, z, T4 / 2, U, U); }
    // far right: the yellow elevator pipe from the island straight to the top
    tube(L, this, 'yellow', V(8, U, -163.2), '+z', [['S', 4], ['B', 'up'], ['S', 4], ['B', '-z'], ['S', 4]], { variant: 'B' });
    // the tower top: an arch, and at the back two water slides go down to the far islands
    railing(L, -W, -185.6, -W, -214.4, F2); railing(L, W, -214.4, W, -185.6, F2);
    railing(L, -W, -214.4, -7.2, -214.4, F2, 'red'); railing(L, -2.4, -214.4, 2.4, -214.4, F2, 'red'); railing(L, 7.2, -214.4, W, -214.4, F2, 'red');
    arch(L, 'arch_wide_red', 0, F2, -200, U * 1.6);
    for (const x of [-W + 0.6, W - 0.6]) solid(L, 'flag_C_yellow', x, F2, -187, x < 0 ? 0 : PI);
    L.checkpoint(-4.8, F1, -181, 6); L.checkpoint(0, F2, -190);
    this.extend(L, F2);
    // the twin tower next door, all for show: stacked blocks with pipes running up and down its sides
    this.twin(L, -30, -196);
    this.scenery(L);

    this.len = 16 + 372;
    this.routes();
    this.fly = [[0, 30, -400, 0, 4, -360], [24, 26, -235, 0, 6, -262], [0, 34, -232, 0, 8, -196], [26, 22, -150, 0, 0, -130], [-22, 18, -84, 0, 3, -70], [16, 14, -40, 0, 3, -30], [0, 7, 22, 0, 1, 6]];
  },
  // ===== 6.-8. past the tower: two water slides down to a lagoon island, a bridge of tiles that drop away, and the
  // finish castle on top of a last climb (big springs, or the stairs)
  extend(L, F2) {
    const W = 9.6, slideL = [[-4.8, F2 + 0.05, -213.4], [-4.8, F2 - 0.6, -221], [-8.5, F2 - 2.6, -232], [-11, F2 - 4.6, -244], [-6.4, F2 - 6.4, -255], [-3.4, F2 - 8, -266], [-5.4, F2 - 9.6, -277], [-3.4, 1.9, -287.4]];
    const slideR = [[4.8, F2 + 0.05, -213.4], [4.8, F2 - 0.6, -221], [9, F2 - 2.2, -231], [10.6, F2 - 4.2, -244], [5.4, F2 - 6, -252], [3.6, F2 - 7.6, -266], [5.6, F2 - 9.6, -277], [3.4, 1.9, -287.4]];
    for (const [path, col] of [[slideL, 0x3f7ee8], [slideR, 0x2fb8a8]]) waterSlide(L, this, path.map(([x, y, z]) => V(x, y, z)), { color: col, groundY: P_SEA, speed0: 11, max: 26, catchR: 2.9 });
    // 7. the lagoon island: hoops, stars and a checkpoint
    slab(L, -W, W, -289.6, -318.4, 0, { n: 6, tall: 4, colors: ['green', 'yellow'] });
    hoop(L, this, -4.4, 0, -302, 'red'); hoop(L, this, 4.4, 0, -302, 'blue'); hoop(L, this, 0, 0, -311, 'yellow');
    for (const z of [-294, -298, -306]) star(L, 0, 1.1, z);
    for (const x of [-W + 0.6, W - 0.6]) solid(L, 'flag_A_green', x, 0, -291, x < 0 ? 0 : PI);
    L.checkpoint(0, 0, -296);
    // 8. the bridge of tiles: step on a tile and it drops into the sea a moment later (it comes back after a while)
    this.fallBridge(L, -6.4, 6.4, -318.4, -350.4, 0);
    // 9. the finish island: a climb up to the castle top, by three aimed springs or by the stairs on the right
    const TOP = 4 * U;
    slab(L, -W, W, -350.4, -360, 0, { n: 6, tall: 4, colors: ['blue', 'red'] });
    slab(L, -W, W, -360, -388.8, 0, { n: 6, tall: 4, colors: ['blue'], noBody: true });
    slab(L, -W, W, -360, -388.8, TOP, { n: 6, tall: 4, pick: (i, j) => ((i + j) % 2 ? 'yellow' : 'blue') });
    L.box(0, -2 * U, -374.4, W, 2 * U, 14.4);
    for (const x of [-6.4, -1.6]) springPad(L, x, -355.6, 0, 22, 'yellow', { x, y: TOP, z: -364.5 });
    for (let k = 0; k < 4; k++) { const z = -351.6 - k * 2 * U, h = (k + 1) * U; piece(L, `platform_4x2x4_${k % 2 ? 'yellow' : 'red'}`, 6.4, h - 4 * U, z); L.box(6.4, h - U, z, 2 * U, U, U); }
    railing(L, -W, -388.8, W, -388.8, TOP); railing(L, -W, -360, -W, -388.8, TOP); railing(L, W, -388.8, W, -364, TOP);
    arch(L, 'signage_finish_wide', 0, TOP, -374.4, U);
    for (const x of [-W + 0.6, W - 0.6]) for (const z of [-362, -387]) solid(L, 'flag_C_' + (z < -370 ? 'red' : 'yellow'), x, TOP, z, x < 0 ? 0 : PI);
    // the castle: a Kenney minigolf castle grown big, behind the finish
    knSolid(L, 'mg-castle', 0, TOP, -384, 0, 9);
    L.checkpoint(0, 0, -354, 6); L.checkpoint(0, TOP, -366);
    this.finishZ = -374.4; this.finishY = TOP - 1.5; L.finishZ = this.finishZ;
  },
  fallBridge(L, x0, x1, z0, z1, y) {
    const T = 2 * U, cols = ['blue', 'yellow', 'red', 'green'];
    this.tiles = []; this.tileBox = { x0, x1, z0, z1, y, T };
    let i = 0;
    for (let z = z0 - T / 2; z > z1; z -= T) for (let x = x0 + T / 2; x < x1; x += T, i++) {
      const o = piece(L, `platform_2x2x1_${cols[i % 4]}`, x, y - U, z), b = L.box(x, y - U / 2, z, T / 2 * 0.97, U / 2, T / 2 * 0.97);
      this.tiles.push({ x, z, o, b, st: 0, t: 0 });
    }
    // thin pillars under the bridge, for show
    for (let z = z0 - 4; z > z1; z -= 8) for (const x of [x0 + 0.8, x1 - 0.8]) piece(L, 'pillar_1x1x8', x, y - U - 8 * U, z);
  },
  tilesTick(dt) {
    const B = this.tileBox; if (!B) return;
    for (const r of G.runners) {
      if (r.out || r.ride || !r.grounded) continue; const p = r.pos;
      if (p.x < B.x0 || p.x > B.x1 || p.z > B.z0 || p.z < B.z1 || Math.abs(p.y - B.y) > 0.6) continue;
      const ci = Math.floor((p.x - B.x0) / B.T), ri = Math.floor((B.z0 - p.z) / B.T), n = Math.round((B.x1 - B.x0) / B.T), tl = this.tiles[ri * n + ci];
      if (tl && tl.st === 0) { tl.st = 1; tl.t = 0.75; }
    }
    for (const tl of this.tiles) {
      if (tl.st === 1) {
        tl.t -= dt; tl.o.position.x = tl.x + Math.sin(tl.t * 60) * 0.06;
        if (tl.t <= 0) { tl.st = 2; tl.t = 3.2; tl.b.collisionResponse = false; tl.b.position.y -= 60; tl.b.aabbNeedsUpdate = true; tl.o.position.x = tl.x; tl.vy = 0; }
      } else if (tl.st === 2) {
        tl.t -= dt; tl.vy -= 20 * dt; tl.o.position.y += tl.vy * dt; tl.o.visible = tl.o.position.y > this.tileBox.y - 12;
        if (tl.t <= 0) { tl.st = 0; tl.o.visible = true; tl.o.position.y = this.tileBox.y - U; tl.b.position.y += 60; tl.b.collisionResponse = true; tl.b.aabbNeedsUpdate = true; fx.burst(V(tl.x, this.tileBox.y + 0.3, tl.z), 0xffffff, 6, 3); }
      }
    }
  },
  // a platform that slides from side to side, the pillar under it slides too
  slider(L, name, x, top, z, dir) {
    const o = piece(L, name, x, top - U, z), pil = piece(L, 'pillar_2x2x8', x, top - U - 8 * U, z);
    const body = L.kin(new CANNON.Box(new CANNON.Vec3(2 * U, U / 2, 2 * U)), x, top - U / 2, z, 'mover');
    const m = { o, pil, body, x, ph: dir > 0 ? 0 : PI }; this.lastSlider = m;
    L.updaters.push((dt, tt) => { const off = Math.sin(tt * 1.1 + m.ph) * 3.2, v = Math.cos(tt * 1.1 + m.ph) * 3.2 * 1.1; body.position.x = x + off; body.velocity.set(v, 0, 0); o.position.x = pil.position.x = x + off; m.cx = x + off; });
  },
  // a platform that ferries runners across a gap along z
  ferry(L, name, x, top, z, ph) {
    const o = piece(L, name, x, top - U, z);
    const body = L.kin(new CANNON.Box(new CANNON.Vec3(2 * U * 0.78, U / 2, 2 * U)), x, top - U / 2, z, 'mover');
    o.scale.x = U * 0.78;
    this.ferries.push({ x, z, body });
    L.updaters.push((dt, tt) => { const off = Math.sin(tt * 0.9 + ph) * 3.6, v = Math.cos(tt * 0.9 + ph) * 3.6 * 0.9; body.position.z = z + off; body.velocity.set(0, 0, v); o.position.z = z + off; });
  },
  // the high wooden bridge: planks on scaffolds (over the islands) and pillars (over the sea)
  bridge(L, x, z0, z1, deckTop) {
    const plank = 6 * U, n = Math.round((z0 - z1) / plank), list = [];
    for (let i = 0; i < n; i++) list.push({ x, y: deckTop - 0.5 * U, z: z0 - (i + 0.5) * plank, ry: PI / 2, s: U });
    L.inst('kk/floor_wood_2x6', list);
    L.box(x, deckTop - 0.25 * U, (z0 + z1) / 2, U, 0.25 * U, (z0 - z1) / 2);
    for (let i = 0; i <= n; i++) {
      const z = z0 - i * plank - (i === n ? -1.2 : 0), overIsland = (z < -92.8 && z > -112) || (z < -124.8 && z > -144) || (z < -156.8 && z > -176);
      if (overIsland) { for (let k = 0; k < 2; k++) solid(L, 'structure_C', x, -0.5 * U + k * 2 * U, z); }
      else solid(L, 'pillar_1x1x8', x, deckTop - 0.5 * U - 8 * U, z);
      if (i < n) diamond(L, x, deckTop + 1.1, z - plank / 2);
    }
    for (let i = 1; i < n; i += 2) piece(L, 'bracing_large_red', x + U * 1.05, deckTop - 1.4 * U, z0 - i * plank, PI / 2);
  },
  twin(L, x, z) {
    const cs = ['red', 'blue', 'yellow', 'green'];
    for (let k = 0; k < 4; k++) solid(L, `platform_6x6x4_${cs[k]}`, x, P_SEA - 2 + k * 4 * U, z);
    const topY = P_SEA - 2 + 16 * U;
    solid(L, 'flag_C_red', x - 3, topY, z + 3); solid(L, 'flag_C_blue', x + 3, topY, z - 3);
    // pipes for show running up and down the sides
    const deco = (color, mouth, out, cmds) => tube(L, this, color, mouth, out, cmds, { deco: true });
    deco('red', V(x + 6.4, topY + U, z - 2), 'up', [['S', 6], ['B', '+x'], ['S', 2], ['B', 'down'], ['S', 12]]);
    deco('yellow', V(x - 2, topY + U, z + 6.4), 'up', [['S', 4], ['B', '+z'], ['S', 2], ['B', 'down'], ['S', 8]]);
  },
  scenery(L) {
    // little islands and towers out in the sea, and clouds
    const out = [[-40, -20], [42, -60], [-46, -120], [44, -170], [-36, -240], [30, 20], [-34, 30], [48, -110]];
    for (const [x, z] of out) {
      const h = Math.floor(rand(1, 4)), c = pick(['green', 'blue', 'yellow', 'red']);
      for (let k = 0; k < h; k++) piece(L, `platform_6x6x4_${k === h - 1 ? c : 'blue'}`, x, P_SEA - 3 + k * 4 * U, z, rand(0, 6));
      if (Math.random() < 0.6) piece(L, 'flag_C_' + pick(['red', 'yellow', 'green']), x, P_SEA - 3 + h * 4 * U, z, rand(0, 6));
    }
    const clouds = []; for (let i = 0; i < 20; i++) clouds.push({ x: pick([-1, 1]) * rand(45, 130), y: rand(30, 55), z: rand(-300, 60), s: rand(3, 6), ry: rand(0, 6) });
    ['Cloud_1', 'Cloud_2', 'Cloud_3'].forEach((n, k) => { if (M[n]) L.inst(n, clouds.filter((_, i) => i % 3 === k), false); });
  },

  // ---- where the bots go: each part of the course has a few ways through
  routes() {
    const F1 = 4 * U, F2 = 8 * U, st = this.stones, H = 3 * U;
    const near = (z, x) => { const row = st.filter((s) => s.z === z); return row.reduce((a, c) => (Math.abs((c.moving?.cx ?? c.x) - x) < Math.abs((a.moving?.cx ?? a.x) - x) ? c : a)); };
    this.near = near;
    // each part of the course: where it starts and ends (z), and a few ways through it; `y` is the height you start at,
    // `until` is the last z where that way is still ahead of you
    this.secs = [
      { z0: 99, z1: -22.4, alts: [-6.4, 0, 6.4].map((x) => ({ y: 0, pts: [[x, 0, -23]] })) },
      { z0: -22.4, z1: -32, alts: [
        { y: 0, until: -24, pts: [[-6.4, 1.6, -24.5], [-6.4, 3.2, -27.6], [-6.4, H, -30.6], [-6.4, H, -34]] },
        { y: 0, until: -30, pts: [[0, 0, -23], [0, 2.4, -27.2], [0, H, -34]] },
        { y: 0, until: -26.5, pts: [[6.4, 0, -24], [6.4, 0, -26, { spring: true }], [6.4, H, -36]] }] },
      { z0: -32, z1: -50, alts: [{ y: H, pts: [[0, H, -50.5]] }] },
      { z0: -50, z1: -91, alts: [{ y: H, hop: [-57.6, -67.2, -76.8, -86.4] }] },
      { z0: -91, z1: -112, alts: [
        { y: 0, until: -103, pts: [[-6.4, 0, -100], [-6.4, 0, -103.4, { pipe: true }]] },
        { y: 0, until: -112, pts: [[0, 0, -111.5], [0, 0, -115.6], [0, 0, -121.2], [0, 0, -126]] },
        { y: 0, until: -95, pts: [[4.8, 0, -94.4], [4.8, 0, -95.6, { spring: true }], [4.8, F1, -104]] }] },
      { z0: -97, z1: -176.5, alts: [{ y: F1, pts: [[4.8, F1, -120], [4.8, F1, -150], [4.8, F1, -175], [3.2, F1, -177.4]] }] },
      { z0: -124.8, z1: -144.3, alts: [
        { y: 0, ferry: 0 }, { y: 0, ferry: 1 },
        { y: 0, until: -135, pts: [[1.6, 0, -133], [1.6, 0, -135.4, { pipe: true }]] }] },
      { z0: -144.3, z1: -156.8, alts: [{ y: 0, ferry: -1 }] },
      { z0: -156.8, z1: -176, alts: [
        { y: 0, until: -170, pts: [[-4.8, 0, -162], [-4.8, 3.2, -169], [-4.8, F1, -177.5], [-4.8, F1, -180.8, { spring: true }], [-4.8, F2, -188]] },
        { y: 0, until: -162.6, pts: [[8, 0, -160], [8, 0, -162.8, { pipe: true }]] }] },
      { z0: -176, z1: -185.6, alts: [
        { y: F1, pts: [[3.2, F1, -176.8], [3.2, F1 + U, -178.6], [3.2, F1 + 2 * U, -181.6], [3.2, F1 + 3 * U, -184.6], [3.2, F2, -187.5]] },
        { y: F1, pts: [[-4.8, F1, -180.8, { spring: true }], [-4.8, F2, -188]] }] },
      { z0: -185.6, z1: -214.6, alts: [{ y: F2, pts: [[-4.8, F2, -212.8, { slide: true }]] }, { y: F2, pts: [[4.8, F2, -212.8, { slide: true }]] }] },
      { z0: -286, z1: -318.4, alts: [-2, 0, 2].map((x) => ({ y: 0, pts: [[x * 1.2, 0, -306], [x * 2, 0, -318.6]] })) },
      { z0: -318.4, z1: -350.4, alts: [-4.8, -1.6, 1.6, 4.8].map((x) => ({ y: 0, pts: [[x, 0, -351.2]] })) },
      { z0: -350.4, z1: -362, alts: [
        { y: 0, pts: [[-6.4, 0, -354], [-6.4, 0, -355.6, { spring: true }], [-6.4, 4 * U, -368]] },
        { y: 0, pts: [[-1.6, 0, -354], [-1.6, 0, -355.6, { spring: true }], [-1.6, 4 * U, -368]] },
        { y: 0, until: -351, pts: [[6.4, 0, -350.6], [6.4, U, -352.2], [6.4, 2 * U, -355.2], [6.4, 3 * U, -358.4], [6.4, 4 * U, -361.8], [4, 4 * U, -366]] }] },
      { z0: -360, z1: -420, alts: [{ y: 4 * U, pts: [[0, 4 * U, -378]] }] },
    ];
  },
  plan(r) {
    const p = r.pos, ai = r.ai;
    let best = null;
    for (const sec of this.secs) {
      if (!(p.z <= sec.z0 + 0.5 && p.z > sec.z1)) continue;
      const fit = sec.alts.filter((a) => Math.abs(a.y - p.y) < 2.2), ahead = fit.filter((a) => a.until == null || p.z > a.until);
      if (fit.length) { best = { sec, alt: pick(ahead.length ? ahead : fit) }; break; }
    }
    if (!best) { ai.plan = { pts: [[p.x, p.y, p.z - 8]], k: 0, t: 1 }; return; }
    const alt = best.alt;
    if (alt.ferry != null) { ai.plan = { ferry: alt.ferry >= 0 ? alt.ferry : this.closestFerry(p.x), k: 0, pts: [] }; return; }
    const pts = alt.hop ? alt.hop.filter((z) => z < p.z - 1).map((z) => ({ hop: z })).concat([[clamp(p.x, -6, 6), 0, -95]]) : alt.pts.map((q) => q.slice());
    ai.plan = { pts, k: 0, t: 0 };
  },
  closestFerry(x) { return this.ferries.reduce((bi, f, i) => (Math.abs(f.x - x) < Math.abs(this.ferries[bi].x - x) ? i : bi), 0); },
  // ride a ferry: wait at the edge, step on when it touches, ride, step off at the far side
  ferryTarget(r, i) {
    const p = r.pos, F = this.ferries[i], fz = F.body.position.z;
    if (p.z > -144.2) return fz + 3.2 > -144.5 ? { x: F.x, z: fz, noJump: true } : { x: F.x, z: -142.6, near: 0.6, noJump: true };
    if (p.z > -156.8) { if (p.y < -0.6) { r.ai.plan = null; return { x: p.x, z: p.z - 3 }; } return fz - 3.2 < -156.4 ? { x: F.x, z: -160, noJump: true } : { x: F.x, z: fz, near: 0.7, noJump: true }; }
    r.ai.plan = null; return { x: p.x, z: p.z - 4 };
  },
  target(r, dt) {
    const p = r.pos, ai = r.ai;
    if (!ai.plan || (ai.plan.t && (ai.plan.t -= dt) <= 0)) this.plan(r);
    const pl = ai.plan;
    if (pl.ferry != null) return this.ferryTarget(r, pl.ferry);
    let q = pl.pts[pl.k];
    if (!q) { ai.plan = null; return { x: p.x, z: p.z - 6 }; }
    let x, y, z, flag = {};
    if (q.hop) { const s = this.near(q.hop, p.x); x = s.moving?.cx ?? s.x; y = s.y; z = q.hop; } else { [x, y, z] = q; flag = q[3] || {}; }
    const d = Math.hypot(x - p.x, z - p.z), level = Math.abs(y - p.y) < 2.4;
    // reached this point (or ran past it): on to the next one
    const ride = flag.pipe || flag.slide;
    if (!ride && level && (d < 1.8 || p.z < z - 1.2)) { pl.k++; if (pl.k >= pl.pts.length) ai.plan = null; return { x, z: z - 3, noJump: !!flag.spring }; }
    // fell below where we meant to be: think again
    if (y - p.y > 2.6 && r.grounded && !this.launcherNear(p)) { ai.plan = null; return { x: p.x, z: p.z - 4 }; }
    return { x, z, near: ride ? 0.05 : 0.4, noJump: !!flag.spring || !!ride, push: !!ride, speed: q.hop ? 0.92 : 1 };
  },
  launcherNear(p) { return G.level.launchers.some((lo) => Math.hypot(lo.x - p.x, lo.z - p.z) < 4); },
  spawn(i) { const row = Math.floor(i / 5), col = i % 5; return { x: -6 + col * 3 + (row % 2) * 1.5, y: 0, z: 11 - row * 2.2 }; },
  onFall(r) {
    const L = G.level; let cp = L.checkpoints[0];
    for (const c of L.checkpoints) if (r.bestZ != null && r.bestZ < c.z + 1 && r.bestY != null && r.bestY > c.y - 1.5) cp = c;
    fx.burst(V(r.pos.x, P_SEA + 0.6, r.pos.z), 0x9fe8ff, 16, 6);
    const w = Math.min(4, (cp.w ?? 14) / 3);
    r.reset(cp.x + rand(-w, w), cp.y + 3, cp.z); if (r.ai) r.ai.plan = null;
    fx.dust(V(r.pos.x, cp.y + 0.2, r.pos.z), 10, 0xffffff, 3);
    if (r.isPlayer) toast(t('Checkpoint'));
  },
  update(dt) {
    this.t += dt; const L = G.level;
    for (const r of G.runners) {
      if (r.out) continue;
      if (r.grounded && !r.ride && (r.bestZ == null || r.pos.z < r.bestZ - 0.01)) { r.bestZ = r.pos.z; r.bestY = r.pos.y; }
      if (!r.finished && r.pos.z < this.finishZ && r.pos.y > this.finishY && !r.ride) G.finish(r);
    }
    // pipes, water slides and hoops
    rideTick(this, dt);
    this.tilesTick(dt);
    // big balls roll down the middle ramp now and then
    this.ballT -= dt;
    if (this.ballT <= 0 && L) { this.ballT = rand(2.2, 3.2); this.rollBall(L); }
  },
  rollBall(L) {
    const r = 0.7 * U, o = place('kk/ball_' + pick(['red', 'blue', 'yellow', 'green']), 0, 0, 0, 0.7 * U, 0, L.root);
    const body = new CANNON.Body({ mass: 8, material: matBall, collisionFilterGroup: G_BALL, collisionFilterMask: G_STATIC | G_RUNNER | G_HAZARD | G_BALL, linearDamping: 0.08, angularDamping: 0.1 });
    body.addShape(new CANNON.Sphere(r)); body.userData = { kind: 'ball' };
    const s = this.ballSpot; body.position.set(s.x + rand(-1.6, 1.6), s.y + 0.2, s.z); body.velocity.set(0, 0, 3.5);
    world.addBody(body); L.balls.push({ obj: o, body, life: 6 });
  },
  progress(r) { return clamp((16 - r.pos.z) / this.len, 0, 1); },
  cleanup() { rideCleanup(); },
};

Object.assign(MODES, { pipes });
MODE_LIST.push(pipes);
export { kkReady };
