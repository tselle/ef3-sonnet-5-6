'use strict';
/* Survey maps: the corner minimap and the large map, with marks, labels, a
 * legend and names on hover. Only what has been explored is ever shown. */

const MapView = (() => {
  const el = (...a) => UI.el(...a);
  let mini = null, miniView = null;

  const stateOf = (x, y) => (G.mods[G.map] || {})[x + ',' + y];

  /* Named things on the current local map, on squares already explored. */
  function marks() {
    const m = X.map, grid = X.grid, w = grid[0].length;
    const seen = G.seen[G.map] || [];
    const out = [];
    const known = (x, y) => !!seen[y * w + x];
    const add = (x, y, type, text) => out.push({ x, y, type, text });
    for (let y = 0; y < grid.length; y++) {
      for (let x = 0; x < w; x++) {
        if (!known(x, y)) continue;
        const c = grid[y][x];
        if (c >= '1' && c <= '9') add(x, y, 'service', Campaign.serviceName((m.locs || {})[c]));
        else if (c === '<' || c === '>') {
          const s = (m.stairs || {})[x + ',' + y];
          add(x, y, 'stairs', (c === '<' ? 'Way up' : 'Way down') + (s && MAPS[s.to] ? ' to ' + MAPS[s.to].name : ''));
        } else if (c === 'G') add(x, y, 'gate', 'Gate to ' + (m.exit ? MAPS[m.exit.to].name : 'the road'));
        else if (c === 'L') add(x, y, 'locked', 'Locked door');
        else if (c === 'D') add(x, y, 'door', 'Door');
        const ev = m.ev && m.ev[m.grid[y][x]];
        if (ev && ev.type === 'chest' && !G.flags[G.map + ':' + m.grid[y][x]]) add(x, y, 'chest', 'Unopened chest');
        if (stateOf(x, y) === 'found') {
          const t = (m.traps || []).find((o) => o.x === x && o.y === y);
          add(x, y, 'trap', 'Found trap' + (t ? ': ' + Rules.TRAPS[t.type].name : ''));
        }
      }
    }
    for (const f of Watch.marks(G.map)) if (known(f.x, f.y)) add(f.x, f.y, 'foe', Watch.bandName({ list: (X.rosters[m.grid[f.y][f.x]] || f.def.mons.map(([id]) => ({ id }))) }));
    for (const k in G.ground[G.map] || {}) {
      const [x, y] = k.split(',').map(Number);
      add(x, y, 'loot', G.ground[G.map][k].map((id) => item(id).name).join(', '));
    }
    return out;
  }

  function drawLocal(g, ox, oy, size) {
    const m = X.map;
    View3D.minimap(g, m, X.grid, G.seen[G.map] || [], ox, oy, size);
    for (const k of marks()) {
      const cx = ox + (k.x + 0.5) * size, cy = oy + (k.y + 0.5) * size, r = size * 0.36;
      if (k.type === 'foe') Fig.poly(g, [[cx, cy - r], [cx + r, cy], [cx, cy + r], [cx - r, cy]], '#e0402e');
      else if (k.type === 'chest') { g.fillStyle = '#e3b54a'; g.fillRect(cx - r * 0.85, cy - r * 0.6, r * 1.7, r * 1.2); g.fillStyle = '#5a3a10'; g.fillRect(cx - r * 0.85, cy - r * 0.1, r * 1.7, r * 0.22); }
      else if (k.type === 'trap') { Fig.line(g, [[cx - r, cy - r], [cx + r, cy + r]], '#ff5040', Math.max(2, size * 0.14)); Fig.line(g, [[cx + r, cy - r], [cx - r, cy + r]], '#ff5040', Math.max(2, size * 0.14)); }
      else if (k.type === 'loot') { g.fillStyle = '#ff7ac0'; g.beginPath(); g.arc(cx + r * 0.5, cy + r * 0.5, r * 0.6, 0, 7); g.fill(); }
    }
    const a = ((G.dir - 1) * Math.PI) / 2;
    const cx = ox + (G.x + 0.5) * size, cy = oy + (G.y + 0.5) * size, r = size * 0.48;
    const p = (ang, d) => [cx + Math.cos(a + ang) * d, cy + Math.sin(a + ang) * d];
    Fig.poly(g, [p(0, r), p(2.5, r), p(Math.PI, r * 0.35), p(-2.5, r)], '#ffffff');
    g.strokeStyle = '#000'; g.lineWidth = 1; g.stroke();
  }

  const overlandHere = () => X && X.map && X.map.overland;

  /* Fit a window of the map around the company. */
  function frame(W, H, cols, rows, size) {
    const clampAxis = (want, view, total) => (total <= view ? (view - total) / 2 : Math.min(0, Math.max(view - total, want)));
    return { ox: clampAxis(W / 2 - (G.x + 0.5) * size, W, cols * size), oy: clampAxis(H / 2 - (G.y + 0.5) * size, H, rows * size) };
  }

  function minimap() {
    if (!mini || !G || !X) return;
    const g = mini.getContext('2d');
    g.fillStyle = '#0d0e13';
    g.fillRect(0, 0, mini.width, mini.height);
    const grid = overlandHere() ? X.map.grid : X.grid;
    const cols = grid[0].length, rows = grid.length;
    const size = overlandHere() ? 26 : 30;
    const f = frame(mini.width, mini.height, cols, rows, size);
    miniView = { size, ox: f.ox, oy: f.oy };
    if (overlandHere()) Over.paintMap(g, G.map, f.ox, f.oy, size, false);
    else drawLocal(g, f.ox, f.oy, size);
  }

  /* What lies on an explored square, in words. */
  function describe(x, y) {
    const grid = overlandHere() ? X.map.grid : X.grid;
    if (y < 0 || x < 0 || y >= grid.length || x >= grid[0].length) return '';
    if (!(G.seen[G.map] || [])[y * grid[0].length + x]) return 'Unexplored';
    if (overlandHere()) {
      const s = Over.siteAt(X.map, x, y);
      const t = Over.TERRAIN[s ? '.' : X.map.grid[y][x]];
      const loot = (G.ground[G.map] || {})[x + ',' + y];
      return (s ? s.name : t ? t.name : '') + (loot ? ' \u00B7 ' + loot.map((id) => item(id).name).join(', ') : '');
    }
    const here = marks().filter((k) => k.x === x && k.y === y).map((k) => k.text);
    if (x === G.x && y === G.y) here.unshift('You are here');
    if (here.length) return here.join(' \u00B7 ');
    const c = grid[y][x];
    return c === '#' || c === 'S' ? 'Wall' : c === 'H' || c === 'B' ? 'Building' : c === 'T' ? 'Tree' : c === 'F' ? 'Fountain' : 'Open floor';
  }

  const tileFrom = (canvas, view, e) => {
    const box = canvas.getBoundingClientRect();
    const px = ((e.clientX - box.left) / box.width) * canvas.width, py = ((e.clientY - box.top) / box.height) * canvas.height;
    return { x: Math.floor((px - view.ox) / view.size), y: Math.floor((py - view.oy) / view.size) };
  };

  function init(canvas) {
    mini = canvas;
    mini.addEventListener('pointermove', (e) => { if (!miniView || !X) return; const t = tileFrom(mini, miniView, e); mini.title = describe(t.x, t.y) || 'Open the map (M)'; });
    mini.addEventListener('click', () => { if (G && X && !Combat.active) open(); });
  }

  /* Labels that step aside rather than overlap one another. */
  function placeLabels(g, list, W, H) {
    const taken = [];
    g.font = '22px Georgia, serif';
    g.textAlign = 'left';
    for (const l of list) {
      const w = g.measureText(l.text).width + 12, h = 28;
      const tries = [[14, -h / 2], [-w - 14, -h / 2], [-w / 2, -h - 14], [-w / 2, 14], [14, -h - 8], [14, 8], [-w - 14, -h - 8], [-w - 14, 8], [-w / 2, -h - 44], [-w / 2, 44]];
      for (const [dx, dy] of tries) {
        const r = { x: l.x + dx, y: l.y + dy, w, h };
        if (r.x < 0 || r.y < 0 || r.x + w > W || r.y + h > H) continue;
        if (taken.some((o) => r.x < o.x + o.w && r.x + r.w > o.x && r.y < o.y + o.h && r.y + r.h > o.y)) continue;
        taken.push(r);
        g.fillStyle = 'rgba(12,12,18,0.86)';
        g.fillRect(r.x, r.y, w, h);
        g.fillStyle = '#f2e8c8';
        g.fillText(l.text, r.x + 6, r.y + 21);
        break;
      }
    }
  }

  const LEGEND_LOCAL = [['#ffffff', 'Company'], ['#8d8577', 'Wall'], ['#8a5a30', 'Door'], ['#d8b040', 'Locked'], ['#e9e2cf', 'Stairs'], ['#70a0d0', 'Gate'], ['#e3b54a', 'Chest'], ['#e0402e', 'Foes seen'], ['#ff5040', 'Trap'], ['#ff7ac0', 'Dropped gear']];
  const LEGEND_WILD = [['#ffffff', 'Company'], ['#e3b54a', 'Home'], ['#d0453a', 'Danger'], ['#e9e2cf', 'Place'], ['#b09a68', 'Road'], ['#3b6a86', 'River'], ['#2a4a22', 'Forest'], ['#8e844e', 'Hills'], ['#ff7ac0', 'Dropped gear']];

  function open() {
    if (!G || !X || !X.map) return Promise.resolve();
    const wild = overlandHere();
    const canvas = el('canvas', { width: 1840, height: 1100, class: 'bigmap', 'aria-label': 'Map of ' + X.map.name });
    const g = canvas.getContext('2d');
    g.fillStyle = '#0d0e13';
    g.fillRect(0, 0, canvas.width, canvas.height);
    const grid = wild ? X.map.grid : X.grid;
    const cols = grid[0].length, rows = grid.length;
    const size = Math.floor(Math.min(canvas.width / cols, canvas.height / rows));
    const view = { size, ox: Math.floor((canvas.width - cols * size) / 2), oy: Math.floor((canvas.height - rows * size) / 2) };
    let labels;
    if (wild) labels = Over.paintMap(g, G.map, view.ox, view.oy, size, true);
    else {
      drawLocal(g, view.ox, view.oy, size);
      const list = marks().filter((k) => k.type !== 'door');
      labels = list.map((k) => ({ x: view.ox + (k.x + 0.5) * size, y: view.oy + (k.y + 0.5) * size, text: k.text }));
    }
    placeLabels(g, labels, canvas.width, canvas.height);
    const info = el('p', { class: 'maphint dim', 'aria-live': 'polite' }, 'Point at a square to name it.');
    const show = (e) => { const t = tileFrom(canvas, view, e); info.textContent = describe(t.x, t.y) || ' '; canvas.title = info.textContent; };
    canvas.addEventListener('pointermove', show);
    canvas.addEventListener('click', show);
    const legend = el('div', { class: 'legend' }, (wild ? LEGEND_WILD : LEGEND_LOCAL).map(([c, t]) => el('span', {}, el('i', { style: 'background:' + c }), t)));
    return UI.modal({
      title: X.map.name, wide: true, closable: true, cls: 'mapcard',
      body: [el('p', { class: 'dim' }, 'Position ' + G.x + ', ' + G.y + (wild ? ' \u00B7 one square is a mile' : ' \u00B7 facing ' + ['north', 'east', 'south', 'west'][G.dir])), canvas, info, legend],
      actions: [{ label: 'Close', value: null, primary: true }],
    }).promise;
  }

  return { init, minimap, open, marks, describe };
})();
