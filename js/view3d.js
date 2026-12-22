'use strict';
/* First-person software raycaster on Canvas 2D, textures, figure billboards
 * and the grid-map painter. No game-rule side effects.
 *
 * World units: one map square is 10 ft. The eye is 5.2 ft above the floor.
 * Every open cell carries its own ceiling height, so a low corridor opening
 * into a vault shows a real lintel that can hide a giant's head. */

const View3D = (() => {
  const TILE = 10, EYE = 5.2, DOOR_H = 8, TEX = 256;
  const SOLID = '#HB123456789GDLS';
  const isSolid = (c) => c === undefined || SOLID.includes(c);
  const DOORISH = 'DL';

  let canvas = null, ctx = null, buffer = null, bctx = null, img = null, px = null;
  let zbuf = null, lintels = [];
  let lastMs = 0, scaleStep = 1;

  /* ---------- texture painting ---------- */

  const textures = {};
  let sky = null;

  function painter(seed, draw) {
    const cv = document.createElement('canvas');
    cv.width = cv.height = TEX;
    const g = cv.getContext('2d');
    g.scale(TEX / 64, TEX / 64);
    const rng = Dice.seeded(seed);
    draw(g, rng);
    /* grain */
    g.setTransform(1, 0, 0, 1, 0, 0);
    const d = g.getImageData(0, 0, TEX, TEX);
    const a = d.data;
    for (let i = 0; i < a.length; i += 4) {
      const n = (rng() - 0.5) * 22;
      a[i] += n; a[i + 1] += n; a[i + 2] += n;
    }
    g.putImageData(d, 0, 0);
    const mips = [];
    let cur = cv;
    for (let size = TEX; size >= 32; size >>= 1) {
      if (size !== TEX) {
        const m = document.createElement('canvas');
        m.width = m.height = size;
        const mg = m.getContext('2d');
        mg.drawImage(cur, 0, 0, size, size);
        cur = m;
      }
      mips.push({ size, data: new Uint32Array(cur.getContext('2d').getImageData(0, 0, size, size).data.buffer) });
    }
    return mips;
  }

  const rect = (g, x, y, w, h, c) => { g.fillStyle = c; g.fillRect(x, y, w, h); };
  const jitter = (rng, hex, amt) => Fig.shade(hex, (rng() - 0.5) * amt);

  function blocks(g, rng, mortar, stone, bw, bh, rough) {
    rect(g, 0, 0, 64, 64, mortar);
    for (let row = 0, y = 0; y < 64; row++, y += bh) {
      for (let x = -((row % 2) * bw) / 2; x < 64; x += bw) {
        const c = jitter(rng, stone, 0.3);
        const r = () => (rng() - 0.5) * rough;
        Fig.poly(g, [[x + 0.8 + r(), y + 0.8 + r()], [x + bw - 0.6 + r(), y + 0.8 + r()], [x + bw - 0.6 + r(), y + bh - 0.6 + r()], [x + 0.8 + r(), y + bh - 0.6 + r()]], c);
        rect(g, x + 1.2, y + 1, bw - 2.6, 0.8, Fig.shade(c, 0.18));
        rect(g, x + 1.2, y + bh - 1.8, bw - 2.6, 0.9, Fig.shade(c, -0.3));
      }
    }
  }
  function rocks(g, rng, base, n, spread) {
    rect(g, 0, 0, 64, 64, Fig.shade(base, -0.35));
    for (let i = 0; i < n; i++) {
      const x = rng() * 64, y = rng() * 64, r = 3 + rng() * spread;
      for (const dx of [-64, 0, 64]) for (const dy of [-64, 0, 64]) {
        if (x + dx < -r || x + dx > 64 + r || y + dy < -r || y + dy > 64 + r) continue;
        Fig.ball(g, x + dx, y + dy, r, r * 0.75, Fig.shade(base, ((i % 5) - 2) * 0.07));
      }
    }
  }
  function planks(g, rng, col, w, vertical) {
    for (let i = 0; i < 64; i += w) {
      const c = jitter(rng, col, 0.25);
      if (vertical) { rect(g, i, 0, w, 64, c); rect(g, i, 0, 0.7, 64, Fig.shade(c, -0.5)); }
      else { rect(g, 0, i, 64, w, c); rect(g, 0, i, 64, 0.7, Fig.shade(c, -0.5)); }
      for (let k = 0; k < 7; k++) {
        const a = rng() * 58, b = i + 1 + rng() * (w - 2);
        if (vertical) rect(g, b, a, 0.5, 4 + rng() * 8, Fig.shade(c, -0.22));
        else rect(g, a, b, 4 + rng() * 8, 0.5, Fig.shade(c, -0.22));
      }
    }
  }

  const WALLS = {
    stone: (g, r) => blocks(g, r, '#2e2c2a', '#77736a', 21, 11, 0.8),
    brick: (g, r) => blocks(g, r, '#4a3c32', '#8a4a34', 14, 7, 0.4),
    crypt: (g, r) => {
      blocks(g, r, '#1c1e22', '#565c60', 32, 16, 1);
      for (const x of [12, 44]) { rect(g, x, 20, 14, 22, '#14161a'); Fig.ball(g, x + 7, 34, 4, 4.4, '#cfc6ac'); rect(g, x + 4, 32, 2, 2, '#14161a'); rect(g, x + 8, 32, 2, 2, '#14161a'); rect(g, x + 1, 39, 12, 2, '#b8b096'); }
    },
    mine: (g, r) => { rocks(g, r, '#6a5844', 60, 7); for (const x of [2, 56]) { rect(g, x, 0, 6, 64, '#5a3c22'); rect(g, x + 1, 0, 1, 64, '#7a5632'); } rect(g, 0, 3, 64, 6, '#4a3018'); rect(g, 0, 3, 64, 1, '#7a5632'); },
    barrow: (g, r) => {
      blocks(g, r, '#1d1a14', '#5e5a48', 22, 21, 2.4);
      g.strokeStyle = '#8aa07a'; g.lineWidth = 0.9;
      for (let i = 0; i < 6; i++) { const x = 5 + i * 10, y = 26 + (i % 2) * 3; g.beginPath(); g.moveTo(x, y); g.lineTo(x + 3, y + 7); g.lineTo(x + 6, y + 1); g.moveTo(x + 1, y + 4); g.lineTo(x + 6, y + 6); g.stroke(); }
      for (let i = 0; i < 40; i++) rect(g, r() * 64, 50 + r() * 14, 2, 1, '#3c5030');
    },
    keep: (g, r) => blocks(g, r, '#22242a', '#62666e', 26, 13, 0.6),
    cave: (g, r) => rocks(g, r, '#5c5248', 48, 10),
    town: (g, r) => { blocks(g, r, '#54504a', '#948c7c', 18, 10, 1.6); for (let i = 0; i < 60; i++) rect(g, r() * 64, 52 + r() * 12, 1.4, 1, '#4a5a32'); },
    ruin: (g, r) => { blocks(g, r, '#1e1a17', '#5c5048', 17, 10, 3); for (let i = 0; i < 12; i++) Fig.ball(g, r() * 64, r() * 64, 3 + r() * 7, 3 + r() * 5, '#1a1614'); },
    timber: (g) => {
      rect(g, 0, 0, 64, 64, '#c9b893');
      for (const x of [0, 30, 60]) rect(g, x, 0, 4, 64, '#4a3220');
      for (const y of [0, 58]) rect(g, 0, y, 64, 6, '#4a3220');
      Fig.line(g, [[4, 58], [30, 34]], '#4a3220', 3);
      rect(g, 39, 16, 16, 24, '#2a2420'); rect(g, 41, 18, 12, 20, '#d8a850'); rect(g, 46.4, 18, 1.4, 20, '#2a2420'); rect(g, 41, 27, 12, 1.4, '#2a2420');
    },
    masonry: (g, r) => {
      blocks(g, r, '#5a4a42', '#9a6a52', 12, 6, 0.3);
      rect(g, 20, 14, 24, 30, '#3a2e28'); rect(g, 23, 17, 18, 25, '#c89848'); rect(g, 31.4, 17, 1.4, 25, '#3a2e28'); rect(g, 23, 29, 18, 1.4, '#3a2e28'); rect(g, 18, 43, 28, 3, '#b8a890');
    },
    roof: (g, r) => { rect(g, 0, 0, 64, 64, '#4a241c'); for (let y = 0; y < 64; y += 6) for (let x = -((y / 6) % 2) * 4; x < 64; x += 8) { Fig.ball(g, x + 4, y + 2, 4.4, 5, jitter(r, '#7a3a2a', 0.25)); } },
  };

  const FLOORS = {
    cobble: (g, r) => { rect(g, 0, 0, 64, 64, '#3a3630'); for (let y = 4; y < 64; y += 9) for (let x = ((y / 9) % 2) * 5 + 3; x < 66; x += 10) Fig.ball(g, x + r() * 2, y + r() * 2, 4.6, 3.8, jitter(r, '#7a7264', 0.3)); },
    flags: (g, r) => blocks(g, r, '#26241f', '#5e584c', 32, 32, 1.4),
    earth: (g, r) => { rect(g, 0, 0, 64, 64, '#4c3c2a'); for (let i = 0; i < 260; i++) Fig.ball(g, r() * 64, r() * 64, 0.6 + r() * 1.8, 0.6 + r() * 1.4, jitter(r, '#5e4a34', 0.5)); },
    grass: (g, r) => { rect(g, 0, 0, 64, 64, '#3e4c28'); for (let i = 0; i < 500; i++) { const x = r() * 64, y = r() * 64; Fig.line(g, [[x, y], [x + r() * 2 - 1, y - 2 - r() * 2]], jitter(r, '#5a7034', 0.5), 0.6); } },
    planks: (g, r) => planks(g, r, '#6a4a2e', 11, false),
    ice: (g, r) => { rect(g, 0, 0, 64, 64, '#9ab8c8'); for (let i = 0; i < 26; i++) { const x = r() * 64, y = r() * 64; Fig.line(g, [[x, y], [x + r() * 18 - 9, y + r() * 18 - 9]], '#d8ecf4', 0.6); } },
    stairs: (g) => { rect(g, 0, 0, 64, 64, '#5e584c'); for (let i = 0; i < 7; i++) { rect(g, 8, 8 + i * 7, 48, 7, Fig.shade('#6a6458', -i * 0.13)); rect(g, 8, 8 + i * 7, 48, 1, Fig.shade('#a8a090', -i * 0.12)); } },
  };

  const CEILS = {
    stone: (g, r) => blocks(g, r, '#1c1a18', '#4a4640', 32, 16, 1),
    timber: (g, r) => { planks(g, r, '#4a3624', 8, true); for (const y of [8, 40]) { rect(g, 0, y, 64, 9, '#32210f'); rect(g, 0, y + 8, 64, 1, '#6a4a2a'); } },
    mine: (g, r) => { rocks(g, r, '#4a3e30', 40, 8); rect(g, 0, 26, 64, 9, '#3a2614'); rect(g, 0, 34, 64, 1, '#6a4a2a'); },
    crypt: (g, r) => { blocks(g, r, '#131418', '#3c4044', 21, 21, 0.6); },
    barrow: (g, r) => blocks(g, r, '#14120e', '#403c30', 32, 32, 3),
    cave: (g, r) => rocks(g, r, '#3e372f', 44, 11),
  };

  const EMBLEMS = {
    inn: (g) => { rect(g, 25, 8, 14, 6, '#e8e0cc'); rect(g, 25, 13, 14, 2, '#a83028'); rect(g, 24, 8, 2, 10, '#c8a050'); },
    store: (g) => { Fig.ball(g, 32, 12, 6, 6, '#b89868'); rect(g, 29, 5, 6, 3, '#8a6a40'); },
    armory: (g) => { Fig.line(g, [[25, 17], [39, 4]], '#dfe4ea', 2.4); Fig.line(g, [[25, 4], [39, 17]], '#dfe4ea', 2.4); },
    apothecary: (g) => { Fig.ball(g, 32, 13, 6, 5.4, '#58c878'); rect(g, 30, 3, 4, 7, '#d8e8e0'); },
    tavern: (g) => { rect(g, 26, 6, 10, 11, '#d8a840'); rect(g, 26, 5, 10, 3, '#f4ecd8'); g.strokeStyle = '#d8a840'; g.lineWidth = 2; g.beginPath(); g.arc(37, 11, 3.4, -1.4, 1.4); g.stroke(); },
    temple: (g) => { Fig.ball(g, 32, 11, 5, 5, '#f0c850'); for (let i = 0; i < 8; i++) { const a = (i * Math.PI) / 4; Fig.line(g, [[32 + Math.cos(a) * 6, 11 + Math.sin(a) * 6], [32 + Math.cos(a) * 10, 11 + Math.sin(a) * 10]], '#f0c850', 1.2); } },
    hall: (g) => { Fig.poly(g, [[25, 3], [39, 3], [39, 18], [32, 14], [25, 18]], '#a82828'); Fig.ball(g, 32, 9, 3, 3, '#e3b54a'); },
    training: (g) => { Fig.ball(g, 32, 11, 8, 8, '#e8e0cc'); Fig.ball(g, 32, 11, 5.4, 5.4, '#b03028'); Fig.ball(g, 32, 11, 2.2, 2.2, '#e8e0cc'); },
  };

  function doorTexture(wallKind, seed, opts) {
    return painter(seed, (g, r) => {
      WALLS[wallKind](g, r);
      const top = 64 - (DOOR_H / TILE) * 64;
      /* stone frame and arch */
      rect(g, 11, top - 3, 42, 64 - top + 3, '#2a2420');
      rect(g, 12, top - 2, 40, 4, '#8a8070');
      g.save();
      g.beginPath(); g.rect(15, top + 2, 34, 62 - top); g.clip();
      if (opts.gate) {
        rect(g, 0, 0, 64, 64, '#08080a');
        for (let x = 17; x < 50; x += 7) rect(g, x, 0, 2.4, 64, '#5a5e66');
        for (let y = top + 8; y < 64; y += 11) rect(g, 0, y, 64, 2.4, '#5a5e66');
      } else {
        planks(g, r, opts.locked ? '#4a3424' : '#6e4a2a', 8, true);
        for (const y of [top + 9, 52]) { rect(g, 15, y, 34, 3.4, '#33363c'); for (let x = 18; x < 48; x += 6) Fig.ball(g, x, y + 1.7, 1, 1, '#8a9098'); }
        g.strokeStyle = '#b89a50'; g.lineWidth = 1.4; g.beginPath(); g.arc(42, 39, 3, 0, 7); g.stroke();
        if (opts.locked) { rect(g, 36, 34, 10, 12, '#c8a040'); Fig.ball(g, 41, 39, 1.8, 1.8, '#140c04'); rect(g, 40.3, 40, 1.4, 4, '#140c04'); }
      }
      g.restore();
      if (opts.emblem && EMBLEMS[opts.emblem]) {
        rect(g, 20, 0, 24, top - 3, '#3a2a18');
        rect(g, 21, 1, 22, top - 5, '#5a4026');
        g.save(); g.translate(32, (top - 3) / 2); g.scale(0.62, 0.62); g.translate(-32, -11);
        EMBLEMS[opts.emblem](g);
        g.restore();
      }
    });
  }

  function tex(key) {
    if (textures[key]) return textures[key];
    const [group, name, extra] = key.split(':');
    let seed = 7;
    for (const ch of key) seed = (seed * 33 + ch.charCodeAt(0)) >>> 0;
    if (group === 'wall') textures[key] = painter(seed, WALLS[name] || WALLS.stone);
    else if (group === 'floor') textures[key] = painter(seed, FLOORS[name] || FLOORS.flags);
    else if (group === 'ceil') textures[key] = painter(seed, CEILS[name] || CEILS.stone);
    else textures[key] = doorTexture(name, seed, { locked: extra === 'locked', gate: extra === 'gate', emblem: extra });
    return textures[key];
  }

  function paintSky() {
    const cv = document.createElement('canvas');
    cv.width = 1440; cv.height = 400;
    const g = cv.getContext('2d');
    const rng = Dice.seeded(90210);
    const grd = g.createLinearGradient(0, 0, 0, 400);
    grd.addColorStop(0, '#10142c');
    grd.addColorStop(0.55, '#3a3862');
    grd.addColorStop(0.82, '#8a5a6a');
    grd.addColorStop(1, '#d89068');
    g.fillStyle = grd;
    g.fillRect(0, 0, 1440, 400);
    for (let i = 0; i < 260; i++) {
      g.fillStyle = 'rgba(255,250,230,' + (0.25 + rng() * 0.7) + ')';
      g.fillRect(rng() * 1440, rng() * 230, rng() < 0.1 ? 2 : 1, 1);
    }
    for (let i = 0; i < 46; i++) {
      const x = rng() * 1440, y = 150 + rng() * 170, w = 40 + rng() * 120;
      g.fillStyle = 'rgba(' + (rng() < 0.5 ? '216,150,140' : '120,110,160') + ',0.16)';
      for (let k = 0; k < 6; k++) { g.beginPath(); g.ellipse((x + (rng() - 0.5) * w + 1440) % 1440, y + (rng() - 0.5) * 12, w * 0.4, 6 + rng() * 8, 0, 0, 7); g.fill(); }
    }
    for (const [col, base, amp] of [['#3a3450', 352, 30], ['#262436', 374, 18]]) {
      g.fillStyle = col;
      g.beginPath();
      g.moveTo(0, 400);
      const p1 = rng() * 7, p2 = rng() * 7;
      for (let x = 0; x <= 1440; x += 8) {
        const a = (x / 1440) * Math.PI * 2;
        g.lineTo(x, base - amp * (0.5 + 0.3 * Math.sin(a * 5 + p1) + 0.2 * Math.sin(a * 13 + p2)));
      }
      g.lineTo(1440, 400);
      g.fill();
    }
    return cv;
  }

  /* ---------- scene preparation ---------- */

  const FACADE_WALL = { H: 'timber', B: 'masonry' };

  /* map: definition; grid: rows with persistent changes applied;
   * opts.minHeights: {'x,y': feet} from the creatures standing there. */
  function prepare(map, grid, opts) {
    opts = opts || {};
    const g = grid || map.grid;
    const h = g.length, w = g[0].length;
    const outdoor = !!map.outdoor;
    const base = map.height || 10;
    const cells = new Array(w * h);
    const heights = new Float32Array(w * h);
    const near = new Uint8Array(w * h);
    const open = (x, y) => y >= 0 && x >= 0 && y < h && x < w && !isSolid(g[y][x]);
    const block = (x, y, n) => {
      for (let oy = -n + 1; oy <= 0; oy++) {
        for (let ox = -n + 1; ox <= 0; ox++) {
          let all = true;
          for (let j = 0; j < n && all; j++) for (let i = 0; i < n && all; i++) if (!open(x + ox + i, y + oy + j)) all = false;
          if (all) return true;
        }
      }
      return false;
    };
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        const c = g[y][x], i = y * w + x;
        cells[i] = c;
        if (outdoor) heights[i] = c === 'H' || c === 'B' || /[1-9]/.test(c) ? 21 : map.wall === 'ruin' ? 11 : 13;
        else if (DOORISH.includes(c)) heights[i] = DOOR_H;
        else heights[i] = block(x, y, 3) ? base + 3 : block(x, y, 2) ? base : Math.max(8.5, base - 2);
        near[i] = (isSolid(g[y][x - 1]) ? 1 : 0) | (isSolid(g[y][x + 1]) ? 2 : 0) | (isSolid(g[y - 1] && g[y - 1][x]) ? 4 : 0) | (isSolid(g[y + 1] && g[y + 1][x]) ? 8 : 0);
      }
    }
    if (!outdoor) {
      for (const [x, y, rw, rh, ft] of map.halls || []) for (let j = y; j < y + rh; j++) for (let i = x; i < x + rw; i++) if (open(i, j)) heights[j * w + i] = ft;
      for (const k in opts.minHeights || {}) {
        const [x, y] = k.split(',').map(Number);
        const i = y * w + x;
        if (!DOORISH.includes(cells[i])) heights[i] = Math.max(heights[i], opts.minHeights[k]);
      }
    }
    const scene = { map, w, h, cells, heights, near, outdoor, wall: map.wall || 'stone', floor: map.floor || 'flags', ceil: map.ceil || 'stone', reach: map.reach };
    scene.fixtures = [];
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        const c = g[y][x];
        if (c === 'T') scene.fixtures.push({ kind: 'tree', x: x + 0.5, y: y + 0.5, h: 17 });
        else if (c === 'F') scene.fixtures.push({ kind: 'fountain', x: x + 0.5, y: y + 0.5, h: 5.5 });
        else if (c === '<') scene.fixtures.push({ kind: 'ladder', x: x + 0.5, y: y + 0.5, h: 7.5 });
      }
    }
    return scene;
  }

  /* ---------- fixtures drawn as billboards ---------- */

  const fixtureCache = {};
  function fixture(kind) {
    if (fixtureCache[kind]) return fixtureCache[kind];
    const cv = document.createElement('canvas');
    cv.width = 256; cv.height = 300;
    const g = cv.getContext('2d');
    g.translate(128, 290);
    g.scale(2.6, 2.6);
    const rng = Dice.seeded(kind.length * 977);
    if (kind === 'tree') {
      Fig.limb(g, 0, 0, -2, -52, 12, 6, '#4a3420');
      Fig.limb(g, -1, -34, -22, -60, 5, 3, '#4a3420');
      Fig.limb(g, 0, -38, 20, -66, 5, 3, '#4a3420');
      for (let i = 0; i < 90; i++) {
        const a = rng() * 6.283, r = Math.sqrt(rng());
        Fig.ball(g, Math.cos(a) * r * 36, -70 + Math.sin(a) * r * 30, 6 + rng() * 7, 5 + rng() * 6, ['#2e4a22', '#3c5c2a', '#4a6a30', '#28401e'][i % 4]);
      }
    } else if (kind === 'fountain') {
      Fig.ball(g, 0, -14, 44, 15, '#8a8478');
      Fig.ball(g, 0, -18, 36, 9, '#3a6a88');
      Fig.poly(g, [[-44, -16], [44, -16], [36, 0], [-36, 0]], '#76706a');
      Fig.limb(g, 0, -18, 0, -74, 14, 7, '#908a7e');
      Fig.ball(g, 0, -72, 17, 6, '#8a8478');
      for (let i = -2; i <= 2; i++) { g.strokeStyle = 'rgba(190,225,255,0.6)'; g.lineWidth = 1.4; g.beginPath(); g.moveTo(0, -84); g.quadraticCurveTo(i * 10, -92, i * 17, -20); g.stroke(); }
    } else if (kind === 'ladder') {
      for (let i = 0; i < 7; i++) {
        const y = -i * 14, half = 40 - i * 3.6;
        Fig.poly(g, [[-half, y], [half, y], [half, y - 8], [-half, y - 8]], Fig.shade('#6a6458', -i * 0.09));
        Fig.poly(g, [[-half, y - 8], [half, y - 8], [half - 5, y - 14], [-half + 5, y - 14]], Fig.shade('#968e80', -i * 0.1));
      }
    } else if (kind === 'chest') {
      Fig.poly(g, [[-36, 0], [36, 0], [36, -30], [-36, -30]], '#6a4526', '#2c1a0c', 2);
      g.fillStyle = '#7e5630'; g.beginPath(); g.moveTo(-36, -30); g.bezierCurveTo(-34, -58, 34, -58, 36, -30); g.fill();
      for (const x of [-24, 20]) { g.fillStyle = '#a8842e'; g.fillRect(x, -48, 5, 48); }
      g.fillStyle = '#d8b450'; g.fillRect(-7, -36, 14, 14);
      g.fillStyle = '#1a1006'; g.fillRect(-2, -31, 4, 7);
    } else if (kind === 'loot') {
      Fig.ball(g, -8, -18, 24, 20, '#7a5a34');
      Fig.ball(g, -8, -38, 9, 6, '#6a4a28');
      Fig.line(g, [[-18, -35], [2, -35]], '#3a2a16', 3);
      for (let i = 0; i < 9; i++) Fig.ball(g, 12 + rng() * 22, -3 - rng() * 6, 4, 2.4, '#e0b848');
      Fig.line(g, [[6, -2], [40, -26]], '#b8c0c8', 4);
    }
    /* vertical extent of each drawing, in canvas pixels from the floor */
    const tall = { tree: 270, fountain: 242, ladder: 230, chest: 138, loot: 122 }[kind];
    fixtureCache[kind] = { canvas: cv, ax: 128, ay: 290, px: tall };
    return fixtureCache[kind];
  }

  /* ---------- rendering ---------- */

  function init(el) {
    canvas = el;
    ctx = canvas.getContext('2d');
    buffer = document.createElement('canvas');
    bctx = buffer.getContext('2d');
  }

  /* 1280x800 nominal, widening with the stage up to 2.8:1. */
  function fit() {
    const box = canvas.getBoundingClientRect();
    const aspect = Rules.clamp((box.width || 1280) / (box.height || 800), 0.6, 2.8);
    const H = Math.round(Math.sqrt((1280 * 800) / aspect)), W = Math.round(H * aspect);
    if (canvas.width !== W || canvas.height !== H) { canvas.width = W; canvas.height = H; }
  }

  function ensure(W, H) {
    if (buffer.width !== W || buffer.height !== H || !img) {
      buffer.width = W; buffer.height = H;
      img = bctx.createImageData(W, H);
      px = new Uint32Array(img.data.buffer);
      zbuf = new Float32Array(W);
      lintels = new Array(W);
    }
  }

  const focal = (W, H) => Math.min(H * 0.95, W * 0.78);

  /* cam: {x, y, angle}; sprites: [{x, y, kind|fig, facing, alt, h}] */
  function render(scene, cam, sprites, opts) {
    if (!canvas) return;
    opts = opts || {};
    fit();
    const started = performance.now();
    const div = opts.moving ? scaleStep : 1;
    const W = Math.ceil(canvas.width / div), H = Math.ceil(canvas.height / div);
    ensure(W, H);
    cast(scene, cam, W, H, opts);
    bctx.putImageData(img, 0, 0);

    const f = focal(W, H);
    if (scene.outdoor) {
      if (!sky) sky = paintSky();
      drawSky(cam, canvas.width, canvas.height, focal(canvas.width, canvas.height));
    }
    ctx.imageSmoothingEnabled = div === 1;
    ctx.drawImage(buffer, 0, 0, W, H, 0, 0, canvas.width, canvas.height);
    ctx.imageSmoothingEnabled = true;
    drawSprites(scene, cam, scene.fixtures.concat(sprites || []), W, H, f, div);
    if (opts.night && scene.outdoor) { ctx.fillStyle = 'rgba(8,12,40,0.38)'; ctx.fillRect(0, 0, canvas.width, canvas.height); }

    if (opts.moving) {
      lastMs = performance.now() - started;
      if (lastMs > 24 && scaleStep < 4) scaleStep++;
      else if (lastMs < 10 && scaleStep > 1) scaleStep--;
    }
  }

  function drawSky(cam, W, H, f) {
    const hfov = 2 * Math.atan(W / 2 / f);
    const sw = (hfov / (Math.PI * 2)) * sky.width;
    let sx = ((((cam.angle - hfov / 2) / (Math.PI * 2)) % 1) + 1) % 1 * sky.width;
    let dx = 0;
    let left = sw;
    while (left > 0.01) {
      const part = Math.min(left, sky.width - sx);
      const dw = (part / sw) * W;
      ctx.drawImage(sky, sx, 0, part, sky.height, dx, 0, dw + 1, H / 2 + 2);
      dx += dw; left -= part; sx = 0;
    }
  }

  /* Fill `img` with walls, floors and ceilings; record depth per column. */
  function cast(scene, cam, W, H, opts) {
    const { w, h, cells, heights, near, outdoor } = scene;
    const f = focal(W, H), horizon = H / 2;
    const dirX = Math.cos(cam.angle), dirY = Math.sin(cam.angle);
    const rightX = -dirY, rightY = dirX;
    const half = W / 2 / f;
    px.fill(0);

    const floorTex = tex('floor:' + scene.floor);
    const grassTex = outdoor ? tex('floor:grass') : null;
    const stairTex = tex('floor:stairs');
    const ceilTex = outdoor ? null : tex('ceil:' + scene.ceil);
    const wallTex = tex('wall:' + scene.wall);
    const roofTex = outdoor ? tex('wall:roof') : null;

    const fogR = outdoor ? (opts.night ? 22 : 74) : 6, fogG = outdoor ? (opts.night ? 24 : 58) : 6, fogB = outdoor ? (opts.night ? 48 : 82) : 10;
    const reach = scene.reach || (outdoor ? 16 : 7.5);
    const shadeAt = (d) => {
      const t = 1 - d / reach;
      const s = outdoor ? 0.22 + 0.86 * t : 0.06 + 1.04 * t * t + 0.1 * t;
      return s >= 1 ? 256 : s <= (outdoor ? 0.2 : 0.05) ? (outdoor ? 51 : 13) : (s * 256) | 0;
    };
    const mipFor = (mips, texPixels) => (texPixels > 180 ? mips[0] : texPixels > 90 ? mips[1] : texPixels > 45 ? mips[2] : mips[3]);
    const mix = (c, s) => {
      const k = 256 - s;
      const r = ((c & 255) * s + fogR * k) >> 8;
      const g = (((c >> 8) & 255) * s + fogG * k) >> 8;
      const b = (((c >> 16) & 255) * s + fogB * k) >> 8;
      return 0xff000000 | (b << 16) | (g << 8) | r;
    };
    /* darkening close to a wall: the neighbor bits of the cell */
    const contact = (i, fx, fy) => {
      const n = near[i];
      if (!n) return 256;
      let m = 1;
      if (n & 1 && fx < m) m = fx;
      if (n & 2 && 1 - fx < m) m = 1 - fx;
      if (n & 4 && fy < m) m = fy;
      if (n & 8 && 1 - fy < m) m = 1 - fy;
      return m >= 0.18 ? 256 : 150 + ((m / 0.18) * 106) | 0;
    };

    for (let col = 0; col < W; col++) {
      const cx = ((col + 0.5) / W) * 2 - 1;
      const rx = dirX + rightX * cx * half, ry = dirY + rightY * cx * half;
      let mx = Math.floor(cam.x), my = Math.floor(cam.y);
      const stepX = rx < 0 ? -1 : 1, stepY = ry < 0 ? -1 : 1;
      const dx = rx === 0 ? 1e30 : Math.abs(1 / rx), dy = ry === 0 ? 1e30 : Math.abs(1 / ry);
      let sideX = (rx < 0 ? cam.x - mx : mx + 1 - cam.x) * dx;
      let sideY = (ry < 0 ? cam.y - my : my + 1 - cam.y) * dy;
      let top = 0, bot = H, tEnter = 0;
      let depth = 1e9, steps = null, passedWall = false;

      for (let guard = 0; guard < 40 && top < bot; guard++) {
        const ci = my * w + mx;
        const vertical = sideX < sideY;
        const t = vertical ? sideX : sideY;
        const dist = Math.max(t, 0.02);
        const ch = heights[ci] || 10;

        if (!passedWall) {
          /* floor of this cell */
          let yFar = Math.ceil(horizon + (EYE * f) / (dist * TILE));
          if (yFar < top) yFar = top;
          if (yFar < bot) {
            const cell = cells[ci];
            const ft = cell === '>' ? stairTex : outdoor && (cell === ',' || cell === 'T' || scene.map.floor === 'grass') ? grassTex : floorTex;
            for (let y = yFar; y < bot; y++) {
              const d = (EYE * f) / ((y + 0.5 - horizon) * TILE);
              const wx = cam.x + rx * d, wy = cam.y + ry * d;
              let fx = wx - mx, fy = wy - my;
              fx = fx < 0 ? 0 : fx > 0.999 ? 0.999 : fx;
              fy = fy < 0 ? 0 : fy > 0.999 ? 0.999 : fy;
              const m = mipFor(ft, f / d);
              const c = m.data[((fy * m.size) | 0) * m.size + ((fx * m.size) | 0)];
              px[y * W + col] = mix(c, (shadeAt(d) * contact(ci, fx, fy)) >> 8);
            }
            bot = yFar;
          }
          /* ceiling of this cell */
          if (!outdoor) {
            let yFar2 = Math.floor(horizon - ((ch - EYE) * f) / (dist * TILE));
            if (yFar2 > bot) yFar2 = bot;
            if (yFar2 > top) {
              for (let y = top; y < yFar2; y++) {
                const d = ((ch - EYE) * f) / ((horizon - y - 0.5) * TILE);
                const wx = cam.x + rx * d, wy = cam.y + ry * d;
                let fx = wx - mx, fy = wy - my;
                fx = fx < 0 ? 0 : fx > 0.999 ? 0.999 : fx;
                fy = fy < 0 ? 0 : fy > 0.999 ? 0.999 : fy;
                const m = mipFor(ceilTex, f / d);
                const c = m.data[((fy * m.size) | 0) * m.size + ((fx * m.size) | 0)];
                px[y * W + col] = mix(c, (shadeAt(d) * contact(ci, fx, fy)) >> 8);
              }
              top = yFar2;
            }
          }
        }

        const prevX = mx, prevY = my;
        if (vertical) { sideX += dx; mx += stepX; } else { sideY += dy; my += stepY; }
        const out = mx < 0 || my < 0 || mx >= w || my >= h;
        const ni = my * w + mx;
        const next = out ? '#' : cells[ni];

        if (isSolid(next)) {
          /* wall face */
          let u = vertical ? cam.y + ry * dist : cam.x + rx * dist;
          u -= Math.floor(u);
          if ((vertical && stepX < 0) || (!vertical && stepY > 0)) u = 1 - u;
          const wallH = outdoor ? (out ? 13 : heights[ni]) : ch;
          const facing = vertical ? (stepX > 0 ? 232 : 196) : stepY > 0 ? 210 : 256;
          let set = wallTex, door = null;
          if (next === 'D') door = tex('door:' + scene.wall + ':plain');
          else if (next === 'L') door = tex('door:' + scene.wall + ':locked');
          else if (next === 'G') door = tex('door:' + scene.wall + ':gate');
          else if (next >= '1' && next <= '9') { set = tex('wall:timber'); door = tex('door:timber:' + ((scene.map.locs || {})[next] || 'store')); }
          else if (FACADE_WALL[next]) set = tex('wall:' + FACADE_WALL[next]);
          const roofed = outdoor && (next === 'H' || next === 'B' || (next >= '1' && next <= '9'));
          const yTop = Math.max(top, Math.floor(horizon - ((wallH - EYE) * f) / (dist * TILE)));
          const yBot = Math.min(bot, Math.ceil(horizon + (EYE * f) / (dist * TILE)));
          const sh = (shadeAt(dist) * facing) >> 8;
          const pxPer = f / dist;
          const wm = mipFor(set, pxPer), dm = door ? mipFor(door, pxPer) : null, rm = roofed ? mipFor(roofTex, pxPer) : null;
          for (let y = yTop; y < yBot; y++) {
            const z = EYE + ((horizon - y - 0.5) * dist * TILE) / f;
            let m = wm;
            if (roofed && z > wallH - 3.2) m = rm;
            else if (dm && z < TILE) m = dm;
            let v = z / TILE;
            v -= Math.floor(v);
            const c = m.data[(((1 - v) * m.size) | 0) % m.size * m.size + ((u * m.size) | 0)];
            let s = sh;
            if (z < 0.9) s = (s * (170 + ((z < 0 ? 0 : z) * 95) | 0)) >> 8;
            else if (!outdoor && wallH - z < 0.9) s = (s * (170 + ((wallH - z < 0 ? 0 : wallH - z) * 95) | 0)) >> 8;
            px[y * W + col] = mix(c, s);
          }
          if (!passedWall) depth = dist;
          if (!outdoor) break;
          /* outdoors, taller buildings behind may still show above */
          passedWall = true;
          if (yTop < bot) bot = yTop;
          if (out || dist > 9) break;
          continue;
        }

        if (!outdoor && !passedWall) {
          const nh = heights[ni];
          if (nh < ch) {
            /* lintel: the drop from this ceiling to the next */
            const yTop = Math.max(top, Math.floor(horizon - ((ch - EYE) * f) / (dist * TILE)));
            const yBot = Math.min(bot, Math.ceil(horizon - ((nh - EYE) * f) / (dist * TILE)));
            let u = vertical ? cam.y + ry * dist : cam.x + rx * dist;
            u -= Math.floor(u);
            const wm = mipFor(wallTex, f / dist);
            const sh = (shadeAt(dist) * (vertical ? 214 : 236)) >> 8;
            for (let y = yTop; y < yBot; y++) {
              const z = EYE + ((horizon - y - 0.5) * dist * TILE) / f;
              let v = z / TILE;
              v -= Math.floor(v);
              const c = wm.data[(((1 - v) * wm.size) | 0) % wm.size * wm.size + ((u * wm.size) | 0)];
              px[y * W + col] = mix(c, z - nh < 0.5 ? (sh * 150) >> 8 : sh);
            }
            if (yBot > top) top = yBot;
            (steps || (steps = [])).push([dist, top]);
          } else if (nh > ch) {
            (steps || (steps = [])).push([dist, top]);
          }
        }
        tEnter = t;
      }
      zbuf[col] = depth;
      lintels[col] = steps;
    }
  }

  /* Camera-space position of a world point (tiles). */
  function toCamera(cam, x, y) {
    const dx = x - cam.x, dy = y - cam.y;
    const c = Math.cos(cam.angle), s = Math.sin(cam.angle);
    return { depth: dx * c + dy * s, side: -dx * s + dy * c };
  }

  /* Which side of a creature the camera sees, from the way it faces. */
  function viewOf(sprite, cam) {
    if (sprite.facing === undefined) return 'front';
    const toCam = Math.atan2(cam.y - sprite.y, cam.x - sprite.x);
    let d = toCam - sprite.facing;
    while (d > Math.PI) d -= Math.PI * 2;
    while (d < -Math.PI) d += Math.PI * 2;
    if (Math.abs(d) < 0.9) return 'front';
    if (Math.abs(d) > 2.25) return 'back';
    return d > 0 ? 'right' : 'left';
  }

  const tints = new Map();
  function tinted(source, key, amount, color) {
    const level = Math.round(amount * 12);
    if (!level) return source;
    const k = key + '|' + level + '|' + color;
    let cv = tints.get(k);
    if (cv) return cv;
    cv = document.createElement('canvas');
    cv.width = source.width; cv.height = source.height;
    const g = cv.getContext('2d');
    g.drawImage(source, 0, 0);
    g.globalCompositeOperation = 'source-atop';
    g.globalAlpha = level / 12;
    g.fillStyle = color;
    g.fillRect(0, 0, cv.width, cv.height);
    tints.set(k, cv);
    if (tints.size > 240) tints.delete(tints.keys().next().value);
    return cv;
  }
  let spriteIds = 0;
  const idOf = new WeakMap();

  function drawSprites(scene, cam, sprites, W, H, f, div) {
    const list = [];
    for (const s of sprites) {
      const p = toCamera(cam, s.x, s.y);
      if (p.depth > 0.08 && p.depth < (scene.outdoor ? 14 : scene.reach ? scene.reach - 1 : 8)) list.push({ s, p });
    }
    list.sort((a, b) => b.p.depth - a.p.depth);
    const horizon = H / 2;
    const fog = scene.outdoor ? '#4a3a52' : '#06060a';
    for (const { s, p } of list) {
      const fig = s.fig;
      const heightFt = fig ? fig.h : s.h || fixtureHeight(s.kind);
      const alt = fig ? (s.alt !== undefined ? s.alt : Fig.altitude(fig)) : 0;
      const ppf = f / (p.depth * TILE);
      const tall = heightFt * ppf;
      const art = fig ? Fig.render(fig, viewOf(s, cam), Rules.clamp(Math.ceil((tall * div) / 24) * 24, 48, 560), s.pose, s.folded) : fixture(s.kind);
      const k = tall / art.px;
      const cx = W / 2 + (p.side / p.depth) * f;
      const feet = horizon + (EYE - alt) * ppf;
      const floorY = horizon + EYE * ppf;
      const left = cx - art.ax * k, right = left + art.canvas.width * k;
      if (right < 0 || left > W) continue;
      const shadowW = fig ? Math.max(6, Fig.dims(fig).w * ppf * 0.6) : s.kind === 'tree' ? 3 * ppf : 2.4 * ppf;

      /* visible runs of columns, each with its own lintel clip */
      const from = Math.max(0, Math.floor(Math.min(left, cx - shadowW))), to = Math.min(W, Math.ceil(Math.max(right, cx + shadowW)));
      const runs = [];
      let run = null;
      for (let x = from; x < to; x++) {
        if (p.depth >= zbuf[x]) { run = null; continue; }
        let clip = 0;
        const st = lintels[x];
        if (st) for (const [d, t] of st) { if (d < p.depth && t > clip) clip = t; }
        if (run && run.clip === clip) run.w++;
        else { run = { x, w: 1, clip }; runs.push(run); }
      }
      if (!runs.length) continue;
      ctx.save();
      ctx.beginPath();
      for (const r of runs) ctx.rect(r.x * div, r.clip * div, r.w * div + 0.5, (H - r.clip) * div);
      ctx.clip();
      /* contact shadow, kept on the floor even for hovering creatures */
      ctx.fillStyle = 'rgba(0,0,0,' + (alt ? 0.3 : 0.48) + ')';
      ctx.beginPath();
      ctx.ellipse(cx * div, floorY * div, shadowW * div * (alt ? 0.7 : 1), shadowW * div * 0.24, 0, 0, Math.PI * 2);
      ctx.fill();
      let id = idOf.get(art.canvas);
      if (!id) idOf.set(art.canvas, (id = ++spriteIds));
      const reach = scene.reach || (scene.outdoor ? 16 : 7.5);
      const dark = Rules.clamp((p.depth - 0.8) / reach, 0, 0.85) * (fig && fig.glow ? 0.4 : 1);
      const src = tinted(art.canvas, id, dark, fog);
      ctx.drawImage(src, left * div, (feet - art.ay * k) * div, art.canvas.width * k * div, art.canvas.height * k * div);
      ctx.restore();
    }
  }

  const fixtureHeight = (kind) => ({ tree: 17, fountain: 7, ladder: 8, chest: 2.4, loot: 2 }[kind] || 3);

  const figTex = (fig, facing, size) => Fig.render(fig, facing || 'front', size || 256);

  /* ---------- grid maps ---------- */

  const DOOR_COLORS = { inn: '#e0a050', armory: '#9ab0c8', store: '#c8a878', apothecary: '#60c880', tavern: '#d8b040', temple: '#f0e080', hall: '#d05050', training: '#b080d0' };

  /* Draw explored squares of a local map into ctx at (ox, oy), `size` px each. */
  function minimap(g2, map, grid, seen, ox, oy, size, from, to) {
    const w = grid[0].length, h = grid.length;
    const x0 = from ? from.x : 0, y0 = from ? from.y : 0, x1 = to ? to.x : w, y1 = to ? to.y : h;
    for (let y = Math.max(0, y0); y < Math.min(h, y1); y++) {
      for (let x = Math.max(0, x0); x < Math.min(w, x1); x++) {
        if (!seen[y * w + x]) continue;
        const c = grid[y][x];
        const X = ox + x * size, Y = oy + y * size;
        let fill = c === ',' ? '#3c4a2c' : '#4a4436';
        if (c === '#' || c === 'S') fill = '#8d8577';
        else if (c === 'H' || c === 'B') fill = '#7a5a44';
        g2.fillStyle = fill;
        g2.fillRect(X, Y, size + 0.5, size + 0.5);
        if (c >= '1' && c <= '9') {
          g2.fillStyle = DOOR_COLORS[(map.locs || {})[c]] || '#ccc';
          g2.fillRect(X + size * 0.12, Y + size * 0.12, size * 0.76, size * 0.76);
        } else if (c === 'D' || c === 'L' || c === 'G') {
          g2.fillStyle = c === 'L' ? '#d8b040' : c === 'G' ? '#70a0d0' : '#8a5a30';
          g2.fillRect(X + size * 0.15, Y + size * 0.3, size * 0.7, size * 0.4);
        } else if (c === '<' || c === '>') {
          g2.fillStyle = '#e9e2cf';
          g2.beginPath();
          const up = c === '<';
          g2.moveTo(X + size * 0.5, Y + size * (up ? 0.15 : 0.85));
          g2.lineTo(X + size * 0.85, Y + size * (up ? 0.8 : 0.2));
          g2.lineTo(X + size * 0.15, Y + size * (up ? 0.8 : 0.2));
          g2.fill();
        } else if (c === 'T' || c === 'F') {
          g2.fillStyle = c === 'T' ? '#4a7a34' : '#5a9ad0';
          g2.beginPath();
          g2.arc(X + size / 2, Y + size / 2, size * 0.36, 0, 7);
          g2.fill();
        }
      }
    }
  }

  return { init, fit, prepare, render, minimap, figTex, isSolid, toCamera, TILE, EYE, DOOR_H, DOOR_COLORS, get canvas() { return canvas; } };
})();
