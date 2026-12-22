'use strict';
/* The wilderness: painted regions, camera, what has been seen, travel by the
 * mile, meetings on the way and visits to sites. */

SHOPS.country = ['potHealing', 'antivenom', 'dagger', 'club', 'staff', 'spear', 'handAxe', 'sling', 'shortBow', 'darts', 'paddedArmor', 'leather', 'buckler', 'silverDagger'];

const Over = (() => {
  const el = (...a) => UI.el(...a);
  const T = 44, ZOOM = 1.5, BASE_RATE = 0.05;
  const TERRAIN = {
    '.': { name: 'grassland', mult: 1, arena: 'plains' },
    '=': { name: 'road', mult: 0.5, arena: 'road' },
    '+': { name: 'bridge', mult: 0.5, arena: 'road' },
    T: { name: 'forest', mult: 2, arena: 'forest' },
    n: { name: 'hills', mult: 2, arena: 'hills' },
    '%': { name: 'fen', mult: 3, arena: 'swamp' },
    '^': { name: 'mountains', mult: 0 },
    '~': { name: 'river', mult: 0 },
  };
  const RATE = { '.': 0.05, '=': 0.035, '+': 0.035, T: 0.08, n: 0.07, '%': 0.09 };

  const painted = {};
  let canvas = null, ctx = null, anim = null, hover = null, onStep = null;

  const map = () => MAPS[G.map];
  const siteAt = (m, x, y) => m.sites[m.grid[y][x]] || null;
  const terrainAt = (m, x, y) => (m.sites[m.grid[y][x]] ? '.' : m.grid[y][x]);
  const isNight = (t) => { const h = (t % 1440) / 60; return h < 5.5 || h >= 20; };
  const passable = (m, x, y) => y >= 0 && x >= 0 && y < m.grid.length && x < m.grid[0].length && (!!siteAt(m, x, y) || !!TERRAIN[m.grid[y][x]] && TERRAIN[m.grid[y][x]].mult > 0);

  /* ---------- knowledge ---------- */

  function mask(mapId) {
    const m = MAPS[mapId];
    const n = m.grid.length * m.grid[0].length;
    if (!G.seen[mapId] || G.seen[mapId].length !== n) G.seen[mapId] = new Array(n).fill(0);
    return G.seen[mapId];
  }

  function revealCircle(mapId, cx, cy, r) {
    const m = MAPS[mapId], seen = mask(mapId), w = m.grid[0].length;
    for (let y = Math.floor(cy - r); y <= cy + r; y++) {
      for (let x = Math.floor(cx - r); x <= cx + r; x++) {
        if (y >= 0 && x >= 0 && y < m.grid.length && x < w && Math.hypot(x - cx, y - cy) <= r) seen[y * w + x] = 1;
      }
    }
  }

  /* The company starts out knowing the roads and the ground near home. */
  function learnRegion(mapId) {
    if (G.flags['surveyed:' + mapId]) return;
    G.flags['surveyed:' + mapId] = 1;
    const m = MAPS[mapId], seen = mask(mapId), w = m.grid[0].length;
    for (let y = 0; y < m.grid.length; y++) for (let x = 0; x < w; x++) if (m.grid[y][x] === '=' || m.grid[y][x] === '+') seen[y * w + x] = 1;
    const home = Object.keys(m.sites).find((c) => m.sites[c].home);
    for (let y = 0; y < m.grid.length; y++) {
      const x = m.grid[y].indexOf(home);
      if (x >= 0) revealCircle(mapId, x, y, 5);
    }
    for (const k in G.flags) if (k.startsWith('known:' + mapId + ':')) revealSite(mapId, k.split(':')[2]);
  }

  function revealSite(mapId, ch) {
    const m = MAPS[mapId];
    if (!m) return;
    for (let y = 0; y < m.grid.length; y++) {
      const x = m.grid[y].indexOf(ch);
      if (x >= 0) revealCircle(mapId, x, y, 1.5);
    }
  }

  function sightRadius() {
    const c = terrainAt(map(), G.x, G.y);
    return (isNight(G.time) ? 2.2 : 4.2) + (c === 'n' ? 2 : c === 'T' || c === '%' ? -1.2 : 0);
  }

  const reveal = () => revealCircle(G.map, G.x, G.y, sightRadius());

  /* ---------- painting the country ---------- */

  const GROUND = { '.': '#66743c', '=': '#66743c', '+': '#66743c', '~': '#4a6a50', T: '#48602e', n: '#7c7444', '%': '#4e5a3c', '^': '#716a58' };

  function paint(mapId) {
    if (painted[mapId]) return painted[mapId];
    const m = MAPS[mapId], w = m.grid[0].length, h = m.grid.length;
    const c = document.createElement('canvas');
    c.width = w * T; c.height = h * T;
    const g = c.getContext('2d');
    const rng = Dice.seeded(w * 977 + h * 131 + mapId.length);
    const at = (x, y) => (y >= 0 && x >= 0 && y < h && x < w ? m.grid[y][x] : '^');
    const ground = (x, y) => (m.sites[at(x, y)] ? '.' : at(x, y));
    const each = (fn) => { for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) fn(x, y, ground(x, y), x * T, y * T); };

    g.fillStyle = GROUND['.'];
    g.fillRect(0, 0, c.width, c.height);
    /* soft, overlapping patches blend one kind of ground into the next */
    each((x, y, t, px, py) => {
      if (t === '.' || t === '=' || t === '+') return;
      for (let i = 0; i < 6; i++) {
        const cx = px + rng() * T, cy = py + rng() * T, r = T * (0.34 + rng() * 0.34);
        const grad = g.createRadialGradient(cx, cy, r * 0.3, cx, cy, r);
        grad.addColorStop(0, GROUND[t]);
        grad.addColorStop(1, GROUND[t] + '00');
        g.fillStyle = grad;
        g.fillRect(cx - r, cy - r, r * 2, r * 2);
      }
    });
    for (let i = 0; i < w * h * 90; i++) {
      g.fillStyle = rng() < 0.5 ? 'rgba(20,24,10,0.2)' : 'rgba(240,230,160,0.11)';
      g.fillRect(rng() * c.width, rng() * c.height, 1 + rng() * 2, 1 + rng() * 2);
    }

    /* rivers, then roads over them */
    const stroke = (test, link, width, color, jitter) => {
      g.strokeStyle = color; g.lineWidth = width; g.lineCap = 'round'; g.lineJoin = 'round';
      const j = (x, y, k) => (jitter ? (((x * 73 + y * 151 + k * 37) % 17) / 17 - 0.5) * jitter : 0);
      const pt = (x, y) => [x * T + T / 2 + j(x, y, 1), y * T + T / 2 + j(x, y, 2)];
      each((x, y) => {
        if (!test(at(x, y))) return;
        const [ax, ay] = pt(x, y);
        let linked = false;
        for (const [dx, dy] of [[1, 0], [0, 1], [1, 1], [-1, 1]]) {
          const nx = x + dx, ny = y + dy;
          if (nx < 0 || ny < 0 || nx >= w || ny >= h || !link(at(nx, ny))) continue;
          if (dx && dy && (link(at(x + dx, y)) || link(at(x, y + dy)))) continue;
          const [bx, by] = pt(nx, ny);
          g.beginPath(); g.moveTo(ax, ay); g.lineTo(bx, by); g.stroke();
          linked = true;
        }
        if (!linked) { g.beginPath(); g.moveTo(ax, ay); g.lineTo(ax + 0.1, ay); g.stroke(); }
      });
    };
    const water = (ch) => ch === '~' || ch === '+';
    stroke(water, water, T * 0.86, '#8a7f55', 9);
    stroke(water, water, T * 0.66, '#3b6a86', 9);
    stroke(water, water, T * 0.3, '#4d86a4', 9);
    const road = (ch) => ch === '=' || ch === '+' || !!m.sites[ch];
    stroke((ch) => ch === '=' || ch === '+', road, 13, '#6e5a3a', 6);
    stroke((ch) => ch === '=' || ch === '+', road, 8, '#b09a68', 6);
    each((x, y, t, px, py) => {
      if (at(x, y) !== '+') return;
      const along = road(at(x - 1, y)) || road(at(x + 1, y));
      g.save();
      g.translate(px + T / 2, py + T / 2);
      if (!along) g.rotate(Math.PI / 2);
      g.fillStyle = '#7a5a36';
      g.fillRect(-T * 0.55, -11, T * 1.1, 22);
      g.fillStyle = '#4a3420';
      for (let i = -T * 0.5; i < T * 0.5; i += 6) g.fillRect(i, -11, 1.4, 22);
      g.fillRect(-T * 0.55, -13, T * 1.1, 3);
      g.fillRect(-T * 0.55, 10, T * 1.1, 3);
      g.restore();
    });

    const shadow = (x, y, rx, ry) => { g.fillStyle = 'rgba(10,14,4,0.33)'; g.beginPath(); g.ellipse(x, y, rx, ry, 0, 0, 7); g.fill(); };
    /* features, back to front */
    each((x, y, t, px, py) => {
      if (t === 'T') {
        const spots = [];
        for (let i = 0; i < 5; i++) spots.push([px + 6 + rng() * (T - 12), py + 8 + rng() * (T - 10)]);
        spots.sort((a, b) => a[1] - b[1]);
        for (const [tx, ty] of spots) {
          shadow(tx + 4, ty + 6, 9, 5);
          g.fillStyle = '#3a2a16';
          g.fillRect(tx - 1.5, ty, 3, 7);
          const pine = rng() < 0.45;
          const col = ['#2a4a22', '#355a28', '#436a2e'][Math.floor(rng() * 3)];
          if (pine) Fig.poly(g, [[tx - 9, ty + 2], [tx, ty - 17], [tx + 9, ty + 2]], col);
          else Fig.ball(g, tx, ty - 5, 9.5, 9, col);
        }
      } else if (t === 'n') {
        for (let i = 0; i < 2; i++) {
          const cx = px + 12 + i * 18 + rng() * 6, cy = py + 20 + i * 14 + rng() * 5, r = 13 + rng() * 6;
          shadow(cx + 5, cy + 3, r, r * 0.4);
          g.fillStyle = '#8e844e';
          g.beginPath(); g.moveTo(cx - r, cy); g.quadraticCurveTo(cx, cy - r * 1.5, cx + r, cy); g.fill();
          g.fillStyle = 'rgba(40,30,10,0.28)';
          g.beginPath(); g.moveTo(cx + 2, cy - r * 0.74); g.quadraticCurveTo(cx + r * 0.7, cy - r * 0.5, cx + r, cy); g.lineTo(cx, cy); g.fill();
        }
      } else if (t === '^') {
        const cx = px + T / 2 + (rng() - 0.5) * 12, cy = py + T - 4, hh = T * (0.8 + rng() * 0.45), ww = T * (0.55 + rng() * 0.2);
        shadow(cx + 8, cy, ww, 7);
        Fig.poly(g, [[cx - ww, cy], [cx, cy - hh], [cx, cy]], '#8a8272');
        Fig.poly(g, [[cx, cy - hh], [cx + ww, cy], [cx, cy]], '#575044');
        Fig.poly(g, [[cx - ww * 0.3, cy - hh * 0.7], [cx, cy - hh], [cx + ww * 0.3, cy - hh * 0.7], [cx + 3, cy - hh * 0.6], [cx - 4, cy - hh * 0.66]], '#e8e6dc');
      } else if (t === '%') {
        for (let i = 0; i < 3; i++) { g.fillStyle = '#3a564e'; g.beginPath(); g.ellipse(px + 8 + rng() * 28, py + 8 + rng() * 28, 5 + rng() * 7, 2 + rng() * 3, 0, 0, 7); g.fill(); }
        for (let i = 0; i < 9; i++) { const rx = px + rng() * T, ry = py + 10 + rng() * (T - 10); Fig.line(g, [[rx, ry], [rx + rng() * 3 - 1.5, ry - 7 - rng() * 5]], '#8e9a52', 1.3); }
      } else if (t === '.' && !m.sites[at(x, y)]) {
        for (let i = 0; i < 5; i++) { const gx = px + rng() * T, gy = py + rng() * T; Fig.line(g, [[gx, gy], [gx + 1, gy - 4]], 'rgba(140,160,80,0.7)', 1); }
        if (rng() < 0.12) Fig.ball(g, px + rng() * T, py + rng() * T, 4, 3.4, '#4e6a30');
      }
    });
    each((x, y) => {
      const s = m.sites[at(x, y)];
      if (s) building(g, s.icon, x * T + T / 2, y * T + T / 2);
    });
    painted[mapId] = c;
    return c;
  }

  function house(g, x, y, w, h, wall, roof) {
    g.fillStyle = 'rgba(10,14,4,0.35)';
    g.fillRect(x - w / 2 + 4, y - 2, w, 6);
    g.fillStyle = wall;
    g.fillRect(x - w / 2, y - h, w, h);
    Fig.poly(g, [[x - w / 2 - 3, y - h], [x, y - h - w * 0.55], [x + w / 2 + 3, y - h]], roof);
    g.fillStyle = '#2a1c10';
    g.fillRect(x - 2, y - 6, 4, 6);
  }

  function building(g, icon, x, y) {
    g.fillStyle = 'rgba(150,130,80,0.55)';
    g.beginPath(); g.ellipse(x, y + 8, 20, 11, 0, 0, 7); g.fill();
    if (icon === 'town') { house(g, x - 13, y + 8, 14, 12, '#c8b890', '#8a3a2a'); house(g, x + 13, y + 9, 14, 11, '#bca880', '#6a4a30'); house(g, x, y + 16, 16, 14, '#d0c098', '#9a4030'); house(g, x, y - 2, 11, 15, '#b0a890', '#4a5a78'); }
    else if (icon === 'village') { house(g, x - 10, y + 10, 14, 10, '#c8b890', '#9a7a30'); house(g, x + 10, y + 6, 13, 10, '#bca880', '#8a3a2a'); house(g, x + 2, y + 17, 12, 9, '#d0c098', '#7a5a30'); }
    else if (icon === 'hamlet' || icon === 'farm') { house(g, x - 7, y + 10, 15, 10, '#bca880', '#8a6a30'); house(g, x + 11, y + 15, 10, 8, '#a89870', '#6a5028'); }
    else if (icon === 'hut') house(g, x, y + 12, 16, 9, '#8a6a48', '#a0904a');
    else if (icon === 'camp') { for (const [dx, dy] of [[-10, 8], [9, 12]]) Fig.poly(g, [[x + dx - 10, y + dy], [x + dx, y + dy - 17], [x + dx + 10, y + dy]], '#b8a47a'); Fig.ball(g, x, y + 16, 3, 3, '#ff9030'); }
    else if (icon === 'den') { Fig.ball(g, x, y + 2, 20, 15, '#6a6254'); Fig.ball(g, x, y + 9, 9, 8, '#100c0a'); }
    else if (icon === 'tower' || icon === 'keep' || icon === 'blackkeep') {
      const col = icon === 'blackkeep' ? '#2c2a32' : '#9a958a';
      const block = (dx, w, h) => { g.fillStyle = col; g.fillRect(x + dx - w / 2, y + 14 - h, w, h); for (let i = 0; i < 3; i++) g.fillRect(x + dx - w / 2 + i * (w / 2 - 1.5), y + 10 - h, 3, 5); g.fillStyle = '#171310'; g.fillRect(x + dx - 1.5, y + 18 - h, 3, 5); };
      if (icon === 'tower') block(0, 14, 34); else { block(-12, 11, 28); block(12, 11, 28); block(0, 18, 22); }
    } else if (icon === 'stones') { for (let i = 0; i < 6; i++) { const a = (i / 6) * 6.283; g.fillStyle = i % 2 ? '#8c887e' : '#a8a49a'; g.fillRect(x + Math.cos(a) * 14 - 3, y + 6 + Math.sin(a) * 8 - 12, 6, 13); } }
    else if (icon === 'shrine') { house(g, x, y + 12, 14, 12, '#d8d0b8', '#3a5a8a'); Fig.line(g, [[x, y - 15], [x, y - 5]], '#e3b54a', 2.4); Fig.line(g, [[x - 4, y - 12], [x + 4, y - 12]], '#e3b54a', 2.4); }
    else if (icon === 'ruin') { for (const [dx, h] of [[-12, 18], [-3, 9], [8, 24], [15, 7]]) { g.fillStyle = '#958e80'; g.fillRect(x + dx - 3, y + 14 - h, 7, h); } }
    else if (icon === 'gallows') { Fig.line(g, [[x - 8, y + 14], [x - 8, y - 18], [x + 9, y - 18]], '#4a3420', 3.4); Fig.line(g, [[x + 7, y - 17], [x + 7, y - 7]], '#c8b890', 1.4); }
    else { Fig.line(g, [[x, y + 14], [x, y - 8]], '#5a4028', 3); Fig.poly(g, [[x, y - 8], [x + 14, y - 5], [x, y - 1]], '#b0472c'); }
  }

  /* ---------- the view ---------- */

  function init(el2, step) {
    canvas = el2;
    ctx = canvas.getContext('2d');
    onStep = step;
    canvas.addEventListener('click', (e) => {
      if (UI.isOpen()) return;
      const t = tileAt(e);
      if (!t || (t.x === G.x && t.y === G.y)) return;
      onStep(Math.sign(t.x - G.x), Math.sign(t.y - G.y));
    });
    canvas.addEventListener('pointermove', (e) => { const t = tileAt(e); if ((t && hover && t.x === hover.x && t.y === hover.y) || (!t && !hover)) return; hover = t; draw(); });
    canvas.addEventListener('pointerleave', () => { hover = null; draw(); });
  }

  let view = { s: ZOOM, ox: 0, oy: 0 };

  function tileAt(e) {
    if (!G || !map() || !map().overland) return null;
    const box = canvas.getBoundingClientRect();
    const cx = ((e.clientX - box.left) / box.width) * canvas.width, cy = ((e.clientY - box.top) / box.height) * canvas.height;
    const x = Math.floor((cx - view.ox) / view.s / T), y = Math.floor((cy - view.oy) / view.s / T);
    return y >= 0 && x >= 0 && y < map().grid.length && x < map().grid[0].length ? { x, y } : null;
  }

  function fit() {
    const box = canvas.getBoundingClientRect();
    if (!box.width || !box.height) return false;
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    const W = Math.round(box.width * dpr), H = Math.round(box.height * dpr);
    if (canvas.width !== W || canvas.height !== H) { canvas.width = W; canvas.height = H; }
    return true;
  }

  function draw() {
    if (!canvas || !G || !map() || !map().overland || canvas.hidden || !fit()) return;
    const m = map(), img = paint(G.map), seen = mask(G.map);
    const w = m.grid[0].length, h = m.grid.length;
    const now = performance.now();
    let px = G.x, py = G.y;
    if (anim) {
      const k = Math.min(1, (now - anim.t0) / anim.dur);
      px = anim.from.x + (G.x - anim.from.x) * k;
      py = anim.from.y + (G.y - anim.from.y) * k;
    }
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    /* about eleven miles across on a wide screen */
    const s = Math.max(ZOOM * dpr * 0.62, Math.min(ZOOM * dpr, canvas.width / (T * 11), canvas.height / (T * 7)));
    const clampAxis = (want, view2, size) => (size <= view2 ? (view2 - size) / 2 : Math.min(0, Math.max(view2 - size, want)));
    const ox = clampAxis(canvas.width / 2 - (px + 0.5) * T * s, canvas.width, w * T * s);
    const oy = clampAxis(canvas.height / 2 - (py + 0.5) * T * s, canvas.height, h * T * s);
    view = { s, ox, oy };

    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.fillStyle = '#0d0e13';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.setTransform(s, 0, 0, s, ox, oy);
    ctx.drawImage(img, 0, 0);

    /* loot lying on the ground */
    for (const k in G.ground[G.map] || {}) {
      const [x, y] = k.split(',').map(Number);
      ctx.fillStyle = '#ff7ac0';
      ctx.beginPath(); ctx.arc(x * T + 9, y * T + T - 9, 6, 0, 7); ctx.fill();
    }
    /* fog: unknown is dark, remembered is dim, in sight is clear */
    const r = sightRadius();
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        const d = Math.hypot(x - px, y - py);
        const a = !seen[y * w + x] ? 0.96 : d <= r ? 0 : d <= r + 1.2 ? 0.2 : 0.42;
        if (!a) continue;
        ctx.fillStyle = 'rgba(10,11,18,' + a + ')';
        ctx.fillRect(x * T - 0.5, y * T - 0.5, T + 1, T + 1);
      }
    }
    /* names of discovered places */
    ctx.font = 'bold 12px Georgia, serif';
    ctx.textAlign = 'center';
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        const site = m.sites[m.grid[y][x]];
        if (!site || !seen[y * w + x]) continue;
        ctx.lineWidth = 3.4;
        ctx.strokeStyle = 'rgba(10,8,4,0.85)';
        ctx.strokeText(site.name, x * T + T / 2, y * T - 5);
        ctx.fillStyle = '#f2e8c8';
        ctx.fillText(site.name, x * T + T / 2, y * T - 5);
      }
    }
    if (hover && passable(m, hover.x, hover.y)) { ctx.strokeStyle = '#ffe9a8'; ctx.lineWidth = 2; ctx.strokeRect(hover.x * T + 2, hover.y * T + 2, T - 4, T - 4); }
    /* the company */
    const leader = UI.members().find(Rules.conscious) || UI.members()[0];
    const tx = px * T + T / 2, ty = py * T + T * 0.72;
    ctx.fillStyle = 'rgba(0,0,0,0.45)';
    ctx.beginPath(); ctx.ellipse(tx, ty, 13, 6, 0, 0, 7); ctx.fill();
    ctx.strokeStyle = '#e3b54a'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.ellipse(tx, ty, 15, 7.5, 0, 0, 7); ctx.stroke();
    if (leader) Fig.draw(ctx, Fig.forChar(leader), tx, ty, 34, { facing: 'front' });

    ctx.setTransform(1, 0, 0, 1, 0, 0);
    if (isNight(G.time)) { ctx.fillStyle = 'rgba(14,20,62,0.4)'; ctx.fillRect(0, 0, canvas.width, canvas.height); }
    else {
      const hr = (G.time % 1440) / 60;
      if (hr < 7 || hr >= 18) { ctx.fillStyle = 'rgba(190,90,30,0.16)'; ctx.fillRect(0, 0, canvas.width, canvas.height); }
    }
    /* compass */
    const u = Math.max(1, dpr);
    ctx.save();
    ctx.translate(canvas.width - 34 * u, 36 * u);
    ctx.scale(u, u);
    ctx.fillStyle = 'rgba(0,0,0,0.55)';
    ctx.beginPath(); ctx.arc(0, 0, 22, 0, 7); ctx.fill();
    Fig.poly(ctx, [[0, -17], [5, 0], [-5, 0]], '#c8502c');
    Fig.poly(ctx, [[0, 17], [5, 0], [-5, 0]], '#d8d0bc');
    ctx.fillStyle = '#fff'; ctx.font = 'bold 9px Georgia'; ctx.textAlign = 'center';
    ctx.fillText('N', 0, -6);
    ctx.restore();
    if (hover) {
      const known = seen[hover.y * w + hover.x];
      const site = known && siteAt(m, hover.x, hover.y);
      const tr = TERRAIN[terrainAt(m, hover.x, hover.y)];
      const text = !known ? 'Unexplored' : (site ? site.name + ' \u00B7 ' : '') + tr.name + (tr.mult ? ' \u00B7 ' + minutesFor(hover.x, hover.y, false) + ' min a mile' : ' \u00B7 impassable');
      ctx.font = 14 * u + 'px Georgia, serif';
      ctx.textAlign = 'left';
      ctx.fillStyle = 'rgba(0,0,0,0.72)';
      ctx.fillRect(8, canvas.height - 30 * u, ctx.measureText(text).width + 18, 24 * u);
      ctx.fillStyle = '#e9e2cf';
      ctx.fillText(text, 17, canvas.height - 13 * u);
    }
  }

  /* The survey view used by the minimap and the large map. */
  function paintMap(g, mapId, X0, Y0, size, labels) {
    const m = MAPS[mapId], seen = mask(mapId), w = m.grid[0].length, h = m.grid.length;
    g.drawImage(paint(mapId), X0, Y0, w * size, h * size);
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (!seen[y * w + x]) { g.fillStyle = 'rgba(12,13,20,0.97)'; g.fillRect(X0 + x * size - 0.5, Y0 + y * size - 0.5, size + 1, size + 1); }
    const out = [];
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        const s = m.sites[m.grid[y][x]];
        if (!s || !seen[y * w + x]) continue;
        const cx = X0 + (x + 0.5) * size, cy = Y0 + (y + 0.5) * size, r = Math.max(4, size * 0.34);
        Fig.poly(g, [[cx, cy - r], [cx + r, cy], [cx, cy + r], [cx - r, cy]], s.home ? '#e3b54a' : s.fight && !G.flags['site:' + mapId + ':' + m.grid[y][x]] ? '#d0453a' : '#e9e2cf');
        if (labels) out.push({ x: cx, y: cy, text: s.name });
      }
    }
    for (const k in G.ground[mapId] || {}) {
      const [x, y] = k.split(',').map(Number);
      g.fillStyle = '#ff7ac0';
      g.beginPath(); g.arc(X0 + (x + 0.5) * size, Y0 + (y + 0.5) * size, Math.max(2.5, size * 0.2), 0, 7); g.fill();
    }
    g.fillStyle = '#fff'; g.strokeStyle = '#000'; g.lineWidth = 2;
    g.beginPath(); g.arc(X0 + (G.x + 0.5) * size, Y0 + (G.y + 0.5) * size, Math.max(4, size * 0.3), 0, 7); g.fill(); g.stroke();
    return out;
  }

  /* ---------- travel ---------- */

  const slowest = () => {
    const l = UI.members().filter(Rules.conscious);
    return l.length ? Math.min(...l.map((p) => Rules.derive(p).mv)) : 12;
  };

  function minutesFor(x, y, diag) {
    const t = TERRAIN[terrainAt(map(), x, y)];
    return Math.round((600 / (2 * slowest())) * t.mult * (diag ? 1.4 : 1) * (G.march >= 600 ? 1.5 : 1));
  }

  function describe() {
    const m = map();
    const s = siteAt(m, G.x, G.y);
    const t = TERRAIN[terrainAt(m, G.x, G.y)];
    const march = G.march >= 600 ? 'weary from the march' : Math.floor(G.march / 60) + 'h marched';
    return (s ? 'At ' + s.name : t.name[0].toUpperCase() + t.name.slice(1)) + ' \u00B7 ' + march;
  }

  const animate = () => new Promise((resolve) => {
    let done = false;
    const finish = () => { if (done) return; done = true; anim = null; draw(); resolve(); };
    const tick = () => { if (done) return; draw(); if (anim && performance.now() - anim.t0 < anim.dur) requestAnimationFrame(tick); else finish(); };
    requestAnimationFrame(tick);
    setTimeout(finish, 320);
  });

  /* One step of one mile. */
  async function move(dx, dy) {
    const m = map();
    const x = G.x + dx, y = G.y + dy;
    if (!passable(m, x, y)) {
      const t = m.grid[y] && TERRAIN[m.grid[y][x]];
      UI.log(t && t.name === 'river' ? 'The river runs too deep here. Look for a bridge.' : 'The mountains will not let you pass.', 'dim');
      return;
    }
    const minutes = minutesFor(x, y, dx && dy);
    const from = { x: G.x, y: G.y };
    G.x = x; G.y = y;
    G.dir = dx > 0 ? 1 : dx < 0 ? 3 : dy > 0 ? 2 : 0;
    const marched = G.march;
    G.march += minutes;
    const interrupted = Game.passTime(minutes);
    anim = { from, t0: performance.now(), dur: 150 };
    await animate();
    reveal();
    if (marched < 600 && G.march >= 600) UI.log('The company has marched ten hours and is weary. Make camp (R).', 'bad');
    Game.refresh();
    if (interrupted || Game.checkFallen()) return;
    const site = siteAt(m, G.x, G.y);
    if (site) { await visit(); return; }
    const terrain = terrainAt(m, G.x, G.y);
    if (Math.random() < chanceOver(terrain, minutes, isNight(G.time))) await meet(terrain);
  }

  const chanceOver = (terrain, minutes, night) => 1 - Math.pow(1 - BASE_RATE * ((RATE[terrain] || BASE_RATE) / BASE_RATE) * (map().encRate || 1) * (night ? 1.5 : 1), minutes / 60);

  /* ---------- meetings ---------- */

  const rangerAlong = () => UI.members().some((p) => p.cls === 'R' && Rules.conscious(p));

  function rollFoes(entry) {
    const [, id, count] = entry;
    const n = Math.max(1, Dice.roll(String(count)));
    const out = [];
    for (let i = 0; i < n; i++) out.push({ id, hp: Math.max(1, Dice.roll(MONSTERS[id].hp)) });
    return out;
  }

  function tableFor(terrain) {
    const enc = map().enc || {};
    const list = enc[terrain === '+' ? '=' : terrain] || enc['.'] || [];
    const night = isNight(G.time);
    return list.filter((e) => e[3] !== 'night' || night);
  }

  const isBandit = (m) => /bandit|brigand|raider|poacher|pirate|highway|deserter/i.test(m.id) || m.tags.includes('bandit');
  const isTalker = (m) => (m.tags.includes('humanoid') || m.tags.includes('human')) && !m.tags.includes('undead') && !m.tags.includes('animal');

  async function meet(terrain, forced) {
    const list = tableFor(terrain);
    if (!list.length && !forced) return null;
    const entry = forced || Dice.weighted(list.map((e) => [e[0], e]));
    if (entry[1] === 'merchant') {
      const y = await UI.choice('A travelling merchant', 'A laden mule and a cheerful voice: "Country goods, fair prices, no questions!"', [{ label: 'Walk on', value: false }, { label: 'See the goods', value: true, primary: true }], { closable: true });
      if (y) await UI.shop('country');
      return null;
    }
    if (entry[1] === 'traveller') {
      const r = Campaign.rumor();
      Journal.note('Rumor: ' + r);
      UI.log('A traveller shares the news: ' + r, 'spell');
      await UI.notify('A traveller on the way', r);
      return null;
    }
    const foes = rollFoes(entry);
    const mon = MONSTERS[entry[1]];
    const ranger = rangerAlong();
    const offRoad = terrain !== '=' && terrain !== '+';
    const theyMiss = Dice.d(10) <= (ranger && offRoad ? 5 : 3);
    const weMiss = Dice.d(10) <= 3;
    const yards = 20 + Dice.d(6) * 10;
    const arena = TERRAIN[terrain].arena || 'plains';
    Game.stageEncounter(foes, terrain);
    const who = foes.length + ' \u00D7 ' + mon.name;
    const base = { foes, arena, title: 'On the road' };

    if (weMiss && !theyMiss) return Game.fight(Object.assign(base, { advantage: 'mon', text: who + ' burst from cover!' }));
    const portraits = () => el('div', { class: 'foes' }, el('figure', { class: 'foe' }, Fig.portrait(mon.fig, 92), el('figcaption', {}, el('b', {}, who))));
    Bestiary.sight([mon.id]);
    if (theyMiss && !weMiss) {
      const c = await UI.choice('Unseen', [el('p', {}, 'You spot ' + who + ' about ' + yards + ' yards off. They have not seen you.'), portraits()], [{ label: 'Slip away', value: 'slip' }, { label: 'Ambush them', value: 'fight', primary: true }], { dock: true });
      if (c === 'fight') return Game.fight(Object.assign(base, { advantage: 'pc' }));
      UI.log('You slip away unnoticed.', 'dim');
      Game.refresh();
      return null;
    }
    const slow = Math.min(...foes.map((f) => MONSTERS[f.id].mv));
    const chance = Rules.clamp(50 + 6 * (slowest() - slow) + (terrain === 'T' || terrain === 'n' ? 10 : 0) + (ranger ? 10 : 0), 5, 95);
    const c = await UI.choice('Encounter', [el('p', {}, who + ', about ' + yards + ' yards away, ' + (theyMiss ? 'and neither side ready.' : 'and they have seen you.')), portraits()],
      [{ label: 'Evade (' + chance + '%)', value: 'evade' }, { label: 'Parley', value: 'parley', disabled: !isTalker(mon), title: isTalker(mon) ? '' : 'There is no talking to these.' }, { label: 'Fight', value: 'fight', primary: true }], { dock: true });
    if (c === 'evade') {
      const stop = Game.passTime(30);
      if (!stop && Dice.d(100) <= chance) { UI.log('You shake them off after half an hour of hard going.', 'good'); Game.refresh(); return null; }
      UI.log('They run you down!', 'bad');
    } else if (c === 'parley') {
      const best = UI.members().filter(Rules.conscious).sort((a, b) => b.cha - a.cha)[0];
      const roll = Dice.roll('2d10') + (best ? Rules.chaReaction(best.cha) : 0);
      if (isBandit(mon) && roll >= 9) {
        const toll = Math.max(5, foes.length * 5 * Math.max(1, Math.round(mon.hd)));
        const pay = await UI.choice('A toll', best.name + ' talks them down to a price: ' + toll + ' gp for passage.', [{ label: 'Refuse', value: false }, { label: 'Pay ' + toll + ' gp', value: true, primary: true, disabled: G.gold < toll }]);
        if (pay) { G.gold -= toll; UI.log('You pay the toll and pass.', 'dim'); Game.refresh(); return null; }
      } else if (!isBandit(mon) && roll >= 13) {
        UI.log(best.name + '\u2019s words carry. They let you pass.', 'good');
        Game.refresh();
        return null;
      } else UI.log('Words fail.', 'bad');
    }
    return Game.fight(Object.assign(base, { advantage: null }));
  }

  /* A night in the open may be broken. Returns true if a fight was had. */
  async function campRisk() {
    const terrain = terrainAt(map(), G.x, G.y);
    if (Math.random() >= chanceOver(terrain, 480, true)) return false;
    const list = tableFor(terrain).filter((e) => e[1] !== 'merchant' && e[1] !== 'traveller');
    const all = list.length ? list : (map().enc['.'] || []).filter((e) => MONSTERS[e[1]]);
    if (!all.length) return false;
    const entry = Dice.weighted(all.map((e) => [e[0], e]));
    const foes = rollFoes(entry);
    Game.stageEncounter(foes, terrain);
    UI.log('Something comes out of the dark!', 'bad');
    await Game.fight({ foes, arena: TERRAIN[terrain].arena || 'plains', advantage: Dice.d(6) <= (rangerAlong() ? 1 : 2) ? 'mon' : null, title: 'Night attack', night: true });
    return true;
  }

  /* ---------- sites ---------- */

  const atSafeSite = () => { const s = siteAt(map(), G.x, G.y); return !!s && !!(s.safe || s.hamlet); };

  function collect(items, gold) {
    G.gold += gold || 0;
    const who = UI.members().find(Rules.conscious);
    for (const id of items || []) if (who) { Rules.stow(who, id); UI.log(who.name + ' takes the ' + item(id).name + '.', 'good'); }
    if (gold) UI.log('You gather ' + gold + ' gp.', 'good');
  }

  async function siteFight(ch, site) {
    const f = site.fight;
    const flag = 'site:' + G.map + ':' + ch;
    const choice = await UI.choice(site.name, f.text, [{ label: 'Withdraw', value: null }, { label: 'Scout first', value: 'scout' }, { label: 'Approach', value: 'go', primary: true }], { closable: true, dock: true });
    if (!choice) return;
    const foes = [];
    for (const [id, count] of f.mons) foes.push(...rollFoes([1, id, count]));
    let advantage = null;
    if (choice === 'scout') {
      const thief = UI.members().filter((p) => p.cls === 'T' && Rules.conscious(p)).sort((a, b) => b.lvl - a.lvl)[0];
      const skill = thief ? Rules.thiefSkills(thief).silent + 20 : rangerAlong() ? 60 : 30;
      if (Dice.d(100) <= skill) {
        Game.stageEncounter(foes, '.');
        const counts = {};
        for (const x of foes) counts[x.id] = (counts[x.id] || 0) + 1;
        Bestiary.sight(Object.keys(counts));
        const go = await UI.choice('Your scout returns', Object.keys(counts).map((id) => counts[id] + ' \u00D7 ' + MONSTERS[id].name).join(', ') + '. They suspect nothing.', [{ label: 'Withdraw', value: false }, { label: 'Strike', value: true, primary: true }], { dock: true });
        if (!go) { Game.refresh(); return; }
        advantage = 'pc';
      } else {
        UI.log('The scout is spotted!', 'bad');
      }
    }
    Game.stageEncounter(foes, '.');
    const out = await Game.fight({ foes, arena: TERRAIN[terrainAt(map(), G.x, G.y)].arena, advantage, title: site.name, text: advantage ? '' : f.text });
    if (out && out.result === 'win') {
      G.flags[flag] = 1;
      collect(f.items, f.gold);
      Game.refresh();
      Game.autosave();
      if (f.after) await UI.notify(site.name, f.after);
    }
  }

  async function visit() {
    const m = map();
    const site = siteAt(m, G.x, G.y);
    if (!site) { UI.log('There is nothing here but ' + TERRAIN[terrainAt(m, G.x, G.y)].name + '.', 'dim'); return; }
    const ch = m.grid[G.y][G.x];
    G.flags['known:' + G.map + ':' + ch] = 1;

    if (site.enter) {
      if (site.enter.need && !G.flags[site.enter.need]) { await UI.notify(site.name, site.enter.locked || 'The way is closed to you for now.'); return; }
      const go = await UI.choice(site.name, site.text || 'Will you go in?', [{ label: 'Stay outside', value: false }, { label: 'Enter', value: true, primary: true }], { closable: true });
      if (go) { const e = site.enter; Game.enterMap(e.to, e.x, e.y, e.dir, { from: G.map }); Game.autosave(); }
      return;
    }
    if (site.fight) {
      if (!G.flags['site:' + G.map + ':' + ch]) await siteFight(ch, site);
      else await UI.notify(site.name, site.fight.after || 'Nothing stirs here now.');
      return;
    }
    if (site.holy && !G.flags['holy:' + G.map + ':' + ch]) {
      G.flags['holy:' + G.map + ':' + ch] = 1;
      for (const pc of UI.members()) if (!pc.dead) Rules.gainXp(pc, site.holy.xp);
      UI.log('A blessing: ' + site.holy.xp + ' XP to each of you.', 'good');
      Game.refresh();
    }
    if (site.cache && !G.flags['cache:' + G.map + ':' + ch]) {
      G.flags['cache:' + G.map + ':' + ch] = 1;
      collect(site.cache.items, site.cache.gold);
      Game.refresh();
      Game.autosave();
      await UI.notify(site.name, site.cache.text);
    }
    if (site.heal) {
      const k = 'heal:' + G.map + ':' + ch;
      if (G.flags[k] !== undefined && G.time - G.flags[k] < 7 * 1440) { await UI.notify(site.name, '"I have done what I can for now. Come back when the week has turned."'); return; }
      const ok = await UI.choice(site.name, site.text, [{ label: 'Not now', value: false }, { label: 'Accept care', value: true, primary: true }], { closable: true });
      if (!ok) return;
      for (const pc of UI.members()) if (!pc.dead) { pc.hp = pc.maxhp; delete pc.poison; }
      G.flags[k] = G.time;
      Game.passTime(60);
      UI.log('Wounds are dressed and venom drawn. Everyone living is whole.', 'good');
      Game.refresh();
      return;
    }
    if (site.hamlet) { await hamlet(site); return; }
    if (site.safe) {
      const r = await UI.choice(site.name, site.text || 'A quiet place.', [{ label: 'Leave', value: false }, { label: 'Make camp here', value: true, primary: true }], { closable: true });
      if (r) await Game.camp();
      return;
    }
    UI.log(site.name + ': ' + (site.text || ''), 'spell');
    await UI.notify(site.name, site.text || 'A landmark.');
  }

  async function hamlet(site) {
    for (;;) {
      const c = await UI.choice(site.name, site.text, [
        { label: 'Leave', value: null }, { label: 'Beds for the night', value: 'bed' }, { label: 'Trade', value: 'trade' }, { label: 'Gossip (2 gp)', value: 'talk', disabled: G.gold < 2 }, { label: 'Save', value: 'save' },
      ], { closable: true });
      if (!c) return;
      if (c === 'bed') {
        const cost = UI.members().filter((p) => !p.dead).length;
        if (G.gold < cost) await UI.notify('No coin', 'Beds are ' + cost + ' gp for the company.');
        else { Game.innRest(false); }
      } else if (c === 'trade') await UI.shop('country');
      else if (c === 'save') await UI.slots('save');
      else {
        G.gold -= 2;
        const r = Campaign.rumor();
        Journal.note('Rumor: ' + r);
        Game.refresh();
        await UI.notify('Gossip', r);
      }
    }
  }

  const forget = () => { for (const k in painted) delete painted[k]; anim = null; hover = null; };

  return { init, draw, move, visit, meet, campRisk, learnRegion, revealSite, reveal, mask, paintMap, describe, siteAt, atSafeSite, passable, minutesFor, chanceOver, sightRadius, isNight, forget, TERRAIN, TILE: T };
})();
