'use strict';
/* Campaign state, the exploration runtime, saves, map entry, movement and
 * arrival, traps and camping, the title and assembly screens, global input
 * and bootstrap. */

let G = null; /* persistent state, saved */
let X = null; /* transient state of the map underfoot */

const Game = (() => {
  const el = (...a) => UI.el(...a);
  const DIRS = [[0, -1], [1, 0], [0, 1], [-1, 0]];
  const DIR_NAMES = ['north', 'east', 'south', 'west'];
  const SLOTS = ['auto', '1', '2', '3'];
  const saveKey = (s) => 'emberfall.save.' + s;

  let screen = 'title';
  let busy = false, queued = null, interrupted = false;
  let generation = 0; /* bumped on load and quit, to abandon stale flows */

  const mod = () => MODULES[G.module];
  const members = () => UI.members();
  const able = () => members().filter(Rules.conscious);
  const key = (x, y) => x + ',' + y;
  const night = () => Over.isNight(G.time);

  const timeText = () => (G ? Journal.timeLabel(G.time) : '');

  /* ---------- screens and views ---------- */

  function show(name) {
    screen = name;
    for (const id of ['title', 'campaign', 'assembly', 'game']) UI.$('#' + id).hidden = id !== name;
    if (name !== 'game') UI.setDrawer(false, false);
  }

  function setView(mode) {
    UI.$('#view3d').hidden = mode !== 'first';
    UI.$('#overCanvas').hidden = mode !== 'over';
    UI.$('#combatCanvas').hidden = mode !== 'combat';
    UI.$('#stage').dataset.view = mode;
    if (mode === 'combat') NavPad.update('hidden');
  }

  /* ---------- building the map underfoot ---------- */

  function buildGrid(m, mapId) {
    if (m.overland) return m.grid;
    const mods = G.mods[mapId] || {};
    return m.grid.map((row, y) => [...row].map((c, x) => {
      if (mods[key(x, y)] === 'D') return 'D';
      if (c >= 'a' && c <= 'z') {
        const outdoorGrass = m.outdoor && [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([dx, dy]) => (m.grid[y + dy] || '')[x + dx] === ',');
        return outdoorGrass ? ',' : '.';
      }
      return c;
    }).join(''));
  }

  function rebuild() {
    if (!X || X.map.overland) return;
    X.grid = buildGrid(X.map, G.map);
    X.scene = View3D.prepare(X.map, X.grid, { minHeights: Watch.minHeights() });
  }

  const camFor = () => ({ x: G.x + 0.5, y: G.y + 0.5, angle: ((G.dir - 1) * Math.PI) / 2 });

  function enterMap(mapId, x, y, dir, opts) {
    opts = opts || {};
    const from = G.map && X ? [G.map, G.x, G.y] : null;
    const m = MAPS[mapId];
    if (opts.from && from && m.exit && m.exit.back) G.flags['return:' + mapId] = from;
    G.map = mapId; G.x = x; G.y = y; G.dir = dir || 0;
    interrupted = true;
    queued = null;
    X = { map: m, grid: null, scene: null, rosters: {}, bands: [], listened: new Set(), cam: null, prev: null, stage: null, lastStage: null };
    if (m.overland) {
      X.grid = m.grid;
      Over.learnRegion(mapId);
      Over.reveal();
      setView('over');
    } else {
      X.grid = buildGrid(m, mapId);
      Watch.load();
      rebuild();
      reveal();
      setView('first');
    }
    X.cam = camFor();
    NavPad.stop();
    if (!m.safe && !m.overland && !opts.load) Journal.note('Entered ' + m.name + '.');
    UI.log(m.name + '.', 'round');
    refresh();
  }

  /* Look around the square: what is near, and straight ahead. */
  function reveal() {
    const w = X.grid[0].length, h = X.grid.length;
    if (!G.seen[G.map] || G.seen[G.map].length !== w * h) G.seen[G.map] = new Array(w * h).fill(0);
    const seen = G.seen[G.map];
    const mark = (x, y) => { if (x >= 0 && y >= 0 && x < w && y < h) seen[y * w + x] = 1; };
    const solid = (x, y) => { const c = X.grid[y] && X.grid[y][x]; return c === undefined || '#DLSHB'.includes(c) || (c >= '1' && c <= '9'); };
    for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) mark(G.x + dx, G.y + dy);
    const [fx, fy] = DIRS[G.dir];
    for (let i = 1; i <= 7; i++) {
      const cx = G.x + fx * i, cy = G.y + fy * i;
      mark(cx, cy); mark(cx - fy, cy + fx); mark(cx + fy, cy - fx);
      if (solid(cx, cy)) break;
    }
  }

  /* ---------- drawing ---------- */

  function chestsOnMap() {
    const out = [];
    const ev = X.map.ev || {};
    for (let y = 0; y < X.map.grid.length; y++) {
      for (let x = 0; x < X.map.grid[0].length; x++) {
        const c = X.map.grid[y][x];
        if (ev[c] && ev[c].type === 'chest' && !G.flags[G.map + ':' + c]) out.push({ x, y });
      }
    }
    return out;
  }

  function exploreSprites() {
    const out = Watch.sprites();
    for (const c of chestsOnMap()) out.push({ x: c.x + 0.5, y: c.y + 0.5, kind: 'chest' });
    for (const k in G.ground[G.map] || {}) {
      const [x, y] = k.split(',').map(Number);
      out.push({ x: x + 0.62, y: y + 0.62, kind: 'loot' });
    }
    return out;
  }

  function render(moving) {
    if (!X) return;
    if (X.stage) View3D.render(X.stage.scene, X.stage.cam, X.stage.sprites(), { night: X.stage.outdoor && night() });
    else if (!X.map.overland) View3D.render(X.scene, X.cam, exploreSprites(), { moving, night: X.map.outdoor && night() });
  }

  function aheadText() {
    const [fx, fy] = DIRS[G.dir];
    const x = G.x + fx, y = G.y + fy;
    const c = X.grid[y] ? X.grid[y][x] : undefined;
    const band = Watch.blocker(x, y);
    if (band && Watch.visible(band)) return MONSTERS[band.list[0].id].name + ' ahead';
    if (c >= '1' && c <= '9') return Campaign.serviceName(X.map.locs[c]) + ' ahead';
    if (c === 'G') return 'the gate ahead';
    if (c === 'D') return 'a door ahead';
    if (c === 'L') return 'a locked door ahead';
    if (c === '<') return 'a way up ahead';
    if (c === '>') return 'a way down ahead';
    if (c === 'T') return 'a tree ahead';
    if (c === 'F') return 'a fountain ahead';
    if (c === undefined || '#SHB'.includes(c)) return 'a wall ahead';
    const m = G.mods[G.map] || {};
    if (m[key(x, y)] === 'found') return 'a trap ahead';
    if (chestsOnMap().some((o) => o.x === x && o.y === y)) return 'a chest ahead';
    return 'open way ahead';
  }

  function facingText() {
    const under = [];
    if (groundHere().length) under.push('items underfoot');
    if (chestsOnMap().some((o) => o.x === G.x && o.y === G.y)) under.push('a chest here');
    return ['Facing ' + DIR_NAMES[G.dir], aheadText()].concat(under).join(' \u00B7 ');
  }

  function commandList() {
    const wild = X.map.overland;
    const list = [];
    if (wild) {
      if (Over.siteAt(X.map, G.x, G.y)) list.push({ id: 'visit', icon: 'visit', label: 'Visit', key: 'Enter', primary: true, fn: () => command({ t: 'visit' }) });
    } else {
      const band = Watch.unawareInSight();
      if (band) list.push({ id: 'ambush', icon: 'hide', label: 'Ambush', primary: true, fn: () => command({ t: 'ambush' }) });
      if (chestsOnMap().some((o) => o.x === G.x && o.y === G.y)) list.push({ id: 'open', icon: 'bag', label: 'Open Chest', primary: true, fn: () => command({ t: 'chest' }) });
      list.push({ id: 'search', icon: 'search', label: 'Search', key: 'F', fn: () => command({ t: 'search' }) });
    }
    if (groundHere().length) list.push({ id: 'take', icon: 'bag', label: 'Pick Up', fn: () => command({ t: 'take' }) });
    list.push(
      { id: 'camp', icon: 'camp', label: 'Camp', key: 'R', disabled: !!(X.map.safe && !wild), why: 'No camping in the street: take a room at the inn.', fn: () => command({ t: 'camp' }) },
      { id: 'map', icon: 'map', label: 'Map', key: 'M', fn: () => MapView.open() },
      { id: 'journal', icon: 'journal', label: 'Journal', key: 'J', fn: () => Journal.open() },
      { id: 'bestiary', icon: 'beast', label: 'Bestiary', key: 'B', fn: () => Bestiary.open() },
      { id: 'menu', icon: 'menu', label: 'Menu', key: 'Esc', fn: () => UI.menu() });
    return list;
  }

  function refresh() {
    if (screen === 'assembly') { drawAssembly(); return; }
    if (screen !== 'game' || !G || !X) return;
    UI.hud({ place: X.map.name, facing: Combat.active ? '' : X.map.overland ? Over.describe() : facingText(), time: timeText(), gold: G.gold });
    if (Combat.active) return;
    setView(X.stage || !X.map.overland ? 'first' : 'over');
    if (X.map.overland && !X.stage) Over.draw(); else render(false);
    MapView.minimap();
    NavPad.update(X.map.overland ? 'wild' : 'local');
    UI.commands(commandList(), X.map.overland ? 'WASD / arrows travel \u00B7 Q E Z C diagonals \u00B7 Enter visit \u00B7 R camp' : 'W S move \u00B7 A D turn \u00B7 Q E sidestep \u00B7 F search \u00B7 R camp');
  }

  function modalsClosed() {
    queued = null;
    if (X && !Combat.active) X.stage = null;
    refresh();
  }

  /* ---------- time and danger ---------- */

  /* Advance the clock. Returns true if nobody is left on their feet. */
  function passTime(minutes) {
    G.time += minutes;
    for (const msg of Rules.tickEffects(members(), G.time)) UI.log(msg.text, msg.cls);
    return checkFallen();
  }

  function checkFallen() {
    if (!G || !G.party.length || able().length) return false;
    fallen();
    return true;
  }

  let fallenShown = false;
  function fallen() {
    if (fallenShown) return;
    fallenShown = true;
    interrupted = true;
    queued = null;
    NavPad.stop();
    const m = UI.modal({
      title: 'The company has fallen', closable: false,
      body: [el('p', {}, mod().lose), el('p', { class: 'dim' }, 'Your saves are untouched.')],
      actions: () => [
        { label: 'Return to Title', keep: true, fn: () => toTitle() },
        { label: 'Load a game', primary: true, keep: true, fn: () => UI.slots('load').then((s) => { if (s) load(s); }) },
      ],
    });
    return m.promise;
  }

  /* ---------- staging an encounter in first person ---------- */

  function showStage(stage) {
    X.stage = stage;
    X.lastStage = stage;
    if (screen !== 'game') return;
    setView('first');
    render(false);
  }

  /* Screen positions are worked out for the narrowest view the renderer offers
   * (x/depth within about \u00B10.64), so they hold on every shape of screen. */
  const AVAIL = 1.1;
  const bodyWidth = (fig) => Math.max(0.24, Fig.dims(fig).drawW / 10);

  /* The share of one creature's width (in screen units) that `others` leave uncovered. */
  function uncovered(q, others) {
    let free = 0;
    for (let i = 0; i <= 20; i++) { const u = q.lo + ((q.hi - q.lo) * i) / 20; if (!others.some((o) => u > o.lo && u < o.hi)) free++; }
    return free / 21;
  }
  const span = (c, depth, fig) => ({ depth, lo: c - bodyWidth(fig) / 2 / depth, hi: c + bodyWidth(fig) / 2 / depth, h: fig.h });
  const hides = (o, q) => o !== q && o.h >= q.h * 0.8;

  /* True if no creature stands wholly behind nearer ones. */
  function unobscured(cam, list) {
    const seen = list.map((m) => {
      const p = View3D.toCamera(cam, m.x, m.y);
      return span(p.side / p.depth, p.depth, m.fig);
    });
    return seen.every((q) => uncovered(q, seen.filter((o) => hides(o, q) && o.depth < q.depth - 0.01)) >= 0.38);
  }

  /* Shortest first, each creature takes the nearest, most central spot that
   * leaves it and everyone already placed at least half in view. */
  function arrange(figs, depths) {
    const spots = [], placed = [];
    const order = figs.map((f, i) => i).sort((a, b) => figs[a].h - figs[b].h);
    for (const i of order) {
      let best = null;
      /* first try for a place clear of everyone, then allow half cover */
      for (const want of [0.99, 0.55]) {
        for (const depth of depths) {
          for (let step = 0; step <= 56; step++) {
            const c = (step % 2 ? 1 : -1) * Math.ceil(step / 2) * 0.02;
            const me = span(c, depth, figs[i]);
            if (me.lo < -0.62 || me.hi > 0.62) continue;
            const all = placed.concat(me);
            const score = Math.min(...all.map((q) => uncovered(q, all.filter((o) => hides(o, q) && o.depth <= q.depth + 0.01))));
            if (!best || score > best.score) best = { c, depth, me, score };
            if (score >= want) break;
          }
          if (best && best.score >= want) break;
        }
        if (best && best.score >= want) break;
      }
      if (!best) best = { c: 0, depth: depths[depths.length - 1], me: span(0, depths[depths.length - 1], figs[i]) };
      spots[i] = best;
      placed.push(best.me);
    }
    return spots;
  }

  /* A purpose-built clearing or chamber with every member placed in view:
   * stepping back as far as the light allows before anyone stands behind. */
  function buildStage(foes, terrain) {
    const wild = terrain !== undefined;
    const here = X.map;
    const outdoor = wild || !!here.outdoor;
    const figs = foes.map((f) => f.fig || MONSTERS[f.id].fig);
    const big = figs.some((f) => Fig.dims(f).drawW > 7 || f.h > 8);
    const minD = big ? 4 : 2.3, maxD = outdoor ? 8 : 5, limit = outdoor ? 13.5 : 11;
    const across = figs.reduce((s, f) => s + bodyWidth(f), 0) * 1.3;
    const depth0 = Rules.clamp(across / AVAIL, minD, maxD);
    /* step the whole group back until everyone is at least half in view */
    let depths, spots;
    for (let back = 0; ; back += 0.8) {
      depths = [0, 0.9, 1.8, 2.7, 3.6].map((d) => depth0 + back + d).filter((d) => d <= limit);
      spots = arrange(figs, depths);
      if (spots.every((s) => s.score >= 0.55) || depth0 + back + 0.8 > limit) break;
    }
    const W = 41, H = 41;
    const camX = 20.5, camY = 30.5;
    const rng = Dice.seeded(G.x * 97 + G.y * 13 + figs.length);
    const far = Math.ceil(depths[depths.length - 1] + 3);
    const half = Math.max(4, Math.ceil(far * 0.6) + 1);
    const g = [];
    for (let y = 0; y < H; y++) {
      let row = '';
      for (let x = 0; x < W; x++) {
        const dx = x + 0.5 - camX, ahead = camY - (y + 0.5);
        if (outdoor) {
          const clear = Math.abs(dx) <= half && ahead > -2 && ahead < far;
          const wooded = terrain === 'T' ? 0.3 : terrain === 'n' || terrain === '%' ? 0.07 : 0.035;
          if (x === 0 || y === 0 || x === W - 1 || y === H - 1) row += '#';
          else if (!clear && rng() < wooded) row += 'T';
          else row += terrain === '=' || terrain === '+' ? (Math.abs(dx) < 2 ? '.' : ',') : wild ? ',' : '.';
        } else row += Math.abs(dx) <= half && ahead > -2 && ahead < far ? '.' : '#';
      }
      g.push(row);
    }
    const tallest = Math.max(...figs.map((f) => f.h + Fig.altitude(f)));
    const map = outdoor
      ? { name: 'Encounter', outdoor: true, wall: wild ? 'ruin' : here.wall, floor: wild ? 'earth' : here.floor, grid: g }
      : { name: 'Encounter', wall: here.wall, floor: here.floor, ceil: here.ceil, height: Math.max(here.height || 10, tallest + 2.5), reach: 13, grid: g };
    const scene = View3D.prepare(map, g);
    const sprites = figs.map((fig, i) => ({ x: camX + spots[i].c * spots[i].depth, y: camY - spots[i].depth, fig, facing: Math.PI / 2, pose: 'idle' }));
    return { scene, cam: { x: camX, y: camY, angle: -Math.PI / 2 }, sprites: () => sprites, outdoor };
  }

  function stageEncounter(foes, terrain) { if (X) showStage(buildStage(foes, terrain)); }

  /* Is there nothing solid or shut between the eye and this point? */
  function clearRay(x0, y0, x1, y1) {
    const steps = 40;
    for (let i = 1; i <= steps; i++) {
      const c = (X.grid[Math.floor(y0 + ((y1 - y0) * i) / steps)] || [])[Math.floor(x0 + ((x1 - x0) * i) / steps)];
      if (!c || '#HBDLSG'.includes(c) || (c >= '1' && c <= '9')) return false;
    }
    return true;
  }

  /* Room on both flanks, as seen from the camera, for the whole width of a body. */
  const flanksClear = (cam, m) => {
    const half = bodyWidth(m.fig) / 2, fx = -Math.sin(cam.angle) * half, fy = Math.cos(cam.angle) * half;
    return clearRay(m.x, m.y, m.x + fx, m.y + fy) && clearRay(m.x, m.y, m.x - fx, m.y - fy);
  };

  /* Turn to face a band where it stands; if walls or numbers would hide any of
   * them, give the whole formation room instead. */
  function stageBand(band) {
    if (!X || X.map.overland) return;
    const eye = { x: G.x + 0.5, y: G.y + 0.5 };
    const cx = band.members.reduce((s, m) => s + m.x, 0) / band.members.length;
    const cy = band.members.reduce((s, m) => s + m.y, 0) / band.members.length;
    const angle = Math.atan2(cy - eye.y, cx - eye.x);
    const cam = { x: eye.x, y: eye.y, angle };
    const fits = band.members.every((m) => {
      let a = Math.atan2(m.y - eye.y, m.x - eye.x) - angle;
      a = Math.atan2(Math.sin(a), Math.cos(a));
      const d = Math.hypot(m.x - eye.x, m.y - eye.y);
      return Math.abs(a) < 0.5 && d > (m.fig.h > 8 ? 3.5 : 1.6) && d < 4.8 && Watch.los(G.x, G.y, m.tx, m.ty) && clearRay(eye.x, eye.y, m.x, m.y) && flanksClear(cam, m);
    }) && unobscured(cam, band.members);
    if (fits) showStage({ scene: X.scene, cam, sprites: exploreSprites, outdoor: !!X.map.outdoor });
    else showStage(buildStage(band.members));
  }

  /* Run a battle. Resolves to its result, or null if the company was lost. */
  async function fight(spec) {
    const gen = generation;
    interrupted = true;
    queued = null;
    NavPad.stop();
    if (checkFallen()) return null;
    showStage(X.lastStage || buildStage(spec.foes, X.map.overland ? '.' : undefined));
    if (spec.night === undefined) spec.night = !!(X.map.outdoor || X.map.overland) && night();
    const out = await Combat.start(spec);
    if (gen !== generation) return null;
    X.stage = X.lastStage = null;
    G.time += 10;
    if (out.result === 'lose' || !able().length) { setView(X.map.overland ? 'over' : 'first'); fallen(); return null; }
    refresh();
    return out;
  }

  function stepBack() {
    if (!X || !X.prev) return;
    G.x = X.prev.x; G.y = X.prev.y;
    X.prev = null;
    X.cam = camFor();
    refresh();
  }

  async function wander() {
    const table = X.map.wander.table;
    const group = Dice.weighted(table.map((e) => [e[0], e[1]]));
    const foes = [];
    for (const [id, count] of group) {
      const n = Math.max(1, Dice.roll(String(count)));
      for (let i = 0; i < n; i++) foes.push({ id, hp: Math.max(1, Dice.roll(MONSTERS[id].hp)) });
    }
    const ranger = able().some((p) => p.cls === 'R');
    const theyMiss = Dice.d(6) <= 2, weMiss = Dice.d(6) <= (ranger ? 1 : 2);
    stageEncounter(foes);
    UI.log('Something comes prowling!', 'bad');
    const out = await fight({ foes, arena: Watch.arenaFor(X.map), title: 'Wandering monsters', advantage: weMiss && !theyMiss ? 'mon' : theyMiss && !weMiss ? 'pc' : null });
    if (out && out.result === 'fled') stepBack();
    return out;
  }

  /* ---------- traps ---------- */

  const modAt = (x, y) => (G.mods[G.map] || {})[key(x, y)];
  const setMod = (x, y, v) => { (G.mods[G.map] || (G.mods[G.map] = {}))[key(x, y)] = v; };
  const bestThief = () => able().filter((p) => p.cls === 'T').sort((a, b) => Rules.thiefSkills(b).traps - Rules.thiefSkills(a).traps)[0];
  const trapAt = (x, y) => (X.map.traps || []).find((t) => t.x === x && t.y === y);

  function spring(type) {
    const t = Rules.TRAPS[type];
    const dice = Rules.trapDice(type, Math.max(mod().lvl, 1));
    const front = able().slice(0, 3);
    const victims = t.scope === 'all' ? members().filter((p) => !p.dead) : t.scope === 'front' ? front : [Dice.pick(front.length ? front : able())];
    UI.log(t.text, 'bad');
    for (const pc of victims) {
      if (!pc) continue;
      const saved = Rules.rollSave(pc, t.save === 0 ? 0 : 3, { poison: t.save === 0 || t.poison }).ok;
      if (t.poison) {
        Rules.damage(pc, Dice.d(4));
        if (!saved && Rules.poison(pc, G.time, { dmg: '2d6' })) UI.log(pc.name + ' feels venom in the wound.', 'bad');
        else UI.log(pc.name + ' is pricked.', 'bad');
        continue;
      }
      let n = Dice.roll(dice);
      if (saved) n = Math.max(1, Math.floor(n / 2));
      Rules.damage(pc, n);
      UI.log(pc.name + ' takes ' + n + ' damage' + (saved ? ' (partly avoided)' : '') + (pc.dead ? ' and is killed!' : pc.hp <= 0 ? ' and falls!' : '.'), 'bad');
    }
  }

  /* A thief's last-moment chance. Returns true if the trap was stopped. */
  function justInTime() {
    const thief = bestThief();
    if (!thief) return false;
    const s = Rules.thiefSkills(thief).traps;
    if (Dice.d(100) > s) return false;
    if (Dice.d(100) <= s) { UI.log(thief.name + ' spots the trigger just in time and disarms it.', 'good'); return true; }
    UI.log(thief.name + ' sees the trap too late to stop it.', 'bad');
    return false;
  }

  /* ---------- locks, searching ---------- */

  function openDoor(x, y, how) {
    setMod(x, y, 'D');
    UI.log(how, 'good');
    rebuild();
    refresh();
  }

  async function locked(x, y) {
    const m = X.map;
    const holder = members().find((p) => m.keyItem && p.inv.includes(m.keyItem));
    if (holder) { openDoor(x, y, holder.name + ' unlocks the door with the ' + item(m.keyItem).name.toLowerCase() + '.'); return; }
    const lockId = G.map + ':' + key(x, y);
    const thief = able().filter((p) => p.cls === 'T').sort((a, b) => Rules.thiefSkills(b).locks - Rules.thiefSkills(a).locks)[0];
    const brute = able().slice().sort((a, b) => Rules.strMods(b).doors - Rules.strMods(a).doors)[0];
    const knocker = able().find((p) => p.mem.knock > 0);
    const tried = thief && G.flags['pick:' + lockId + ':' + thief.id] === thief.lvl;
    const options = [{ label: 'Leave it', value: null }];
    if (thief) options.push({ label: 'Pick (' + Rules.thiefSkills(thief).locks + '%)', value: 'pick', disabled: tried, title: tried ? thief.name + ' has already tried. A level more might serve.' : thief.name });
    options.push({ label: 'Force (' + Rules.strMods(brute).doors + ' in 20)', value: 'force', title: brute.name });
    if (knocker) options.push({ label: 'Cast Knock', value: 'knock', title: knocker.name });
    options.forEach((o) => { if (o.value === 'pick' && !o.disabled) o.primary = true; });
    const c = await UI.choice('Locked', m.lockText || 'The door is locked fast.', options, { closable: true });
    if (!c) return;
    if (c === 'knock') { knocker.mem.knock--; if (!knocker.mem.knock) delete knocker.mem.knock; openDoor(x, y, knocker.name + ' speaks the word and the lock springs open.'); return; }
    if (passTime(10)) return;
    if (c === 'pick') {
      G.flags['pick:' + lockId + ':' + thief.id] = thief.lvl;
      if (Dice.d(100) <= Rules.thiefSkills(thief).locks) openDoor(x, y, thief.name + ' picks the lock.');
      else { UI.log(thief.name + ' cannot work the lock.', 'bad'); refresh(); }
    } else if (Dice.d(20) <= Rules.strMods(brute).doors) openDoor(x, y, brute.name + ' breaks the door open.');
    else {
      UI.log(brute.name + ' cannot force it.', 'bad');
      refresh();
      if (X.map.wander && Dice.chance(0.25)) await wander();
    }
  }

  function search() {
    if (passTime(10)) return;
    UI.log('You search the walls and floor\u2026', 'dim');
    let found = 0;
    const thief = bestThief();
    for (const [dx, dy] of [[0, 0]].concat(DIRS)) {
      const x = G.x + dx, y = G.y + dy;
      if (X.grid[y] && X.grid[y][x] === 'S') {
        if (able().some((p) => Dice.d(6) <= (p.race === 'elf' || p.race === 'halfelf' ? 2 : 1))) { setMod(x, y, 'D'); UI.log('A section of wall swings on a hidden pivot: a secret door!', 'good'); found++; }
        continue;
      }
      const t = trapAt(x, y);
      if (!t || modAt(x, y) === 'off') continue;
      if (modAt(x, y) !== 'found') {
        const spotted = (thief && Dice.d(100) <= Rules.thiefSkills(thief).traps) || able().some((p) => Dice.d(6) <= (p.race === 'dwarf' ? 2 : 1));
        if (!spotted) continue;
        setMod(x, y, 'found');
        UI.log('You find a ' + Rules.TRAPS[t.type].name + '.', 'bad');
        found++;
      }
      if (thief) {
        if (Dice.d(100) <= Rules.thiefSkills(thief).traps) { setMod(x, y, 'off'); UI.log(thief.name + ' disarms the ' + Rules.TRAPS[t.type].name + '.', 'good'); found++; } else UI.log(thief.name + ' cannot disarm it yet.', 'dim');
      }
    }
    if (!found) UI.log('You find nothing new.', 'dim');
    rebuild();
    refresh();
  }

  /* ---------- finds ---------- */

  async function chest(x, y) {
    const ch = X.map.grid[y][x];
    const ev = X.map.ev[ch];
    const flag = G.map + ':' + ch;
    if (!ev || ev.type !== 'chest' || G.flags[flag]) return;
    const guard = Watch.guardFor(ev, x, y);
    if (guard) { UI.log('Something stands between you and it.', 'bad'); await Watch.challenge(guard); return; }
    const open = await UI.choice('Treasure', ev.text, [{ label: 'Leave it', value: false }, { label: 'Open it', value: true, primary: true }], { closable: true });
    if (!open) return;
    if (ev.trap && modAt(x, y) !== 'off') {
      setMod(x, y, 'off');
      if (!justInTime()) { spring(ev.trap); refresh(); if (checkFallen()) return; }
    }
    G.flags[flag] = 1;
    const carrier = () => able()[0];
    const lines = [];
    for (const id of ev.items || []) {
      const who = carrier();
      const worn = Rules.stow(who, id);
      lines.push(who.name + ' takes the ' + item(id).name + (worn ? ' and readies it.' : '.'));
    }
    const gold = ev.gold || 0;
    if (gold) {
      G.gold += gold;
      const living = members().filter((p) => !p.dead);
      const each = Math.floor(gold / living.length);
      for (const p of living) Rules.gainXp(p, each);
      lines.push(gold + ' gp (' + each + ' XP each).');
    }
    if (ev.quest && !QUESTS[ev.quest].needItem) { G.flags['q:' + ev.quest] = 1; Journal.note('Deed done: ' + QUESTS[ev.quest].goal); }
    if (ev.quest && QUESTS[ev.quest].needItem) { G.flags['q:' + ev.quest] = 1; if (Journal.state(ev.quest) === 'ready') { Journal.note('Recovered: ' + item(QUESTS[ev.quest].needItem).name + '.'); UI.log('Your commission is ready to report.', 'good'); } }
    for (const l of lines) UI.log(l, 'good');
    rebuild();
    refresh();
    autosave();
    await UI.notify('Treasure', lines.length ? lines.map((l) => el('p', {}, l)) : 'It is empty.');
  }

  const groundHere = () => (G && screen === 'game' && X ? (G.ground[G.map] || {})[key(G.x, G.y)] || [] : []);

  function removeGround(i) {
    const pile = G.ground[G.map][key(G.x, G.y)];
    const [id] = pile.splice(i, 1);
    if (!pile.length) delete G.ground[G.map][key(G.x, G.y)];
    return id;
  }

  function take(pc, i) {
    const id = removeGround(i);
    Rules.stow(pc, id);
    UI.log(pc.name + ' picks up the ' + item(id).name + '.');
    refresh();
  }

  async function groundPile() {
    const pile = groundHere();
    if (!pile.length) return;
    const yes = await UI.choice('On the ground', 'You find: ' + pile.map((id) => item(id).name).join(', ') + '.', [{ label: 'Leave it', value: false }, { label: 'Take everything', value: true, primary: true }], { closable: true });
    if (!yes) return;
    const who = able()[0];
    while (groundHere().length) take(who, 0);
  }

  function drop(pc, idx) {
    if (screen !== 'game') { UI.log('Nothing is dropped before the journey begins.', 'dim'); return; }
    const [id] = pc.inv.splice(idx, 1);
    const g = G.ground[G.map] || (G.ground[G.map] = {});
    (g[key(G.x, G.y)] || (g[key(G.x, G.y)] = [])).push(id);
    UI.log(pc.name + ' drops the ' + item(id).name + '.');
  }

  /* ---------- using things out of battle ---------- */

  function drinkPotion(pc, idx) {
    const it = item(pc.inv[idx]);
    pc.inv.splice(idx, 1);
    if (it.use.heal) UI.log(pc.name + ' drinks and recovers ' + Rules.heal(pc, Dice.roll(it.use.heal)) + ' hit points.', 'good');
    if (it.use.antivenom) { delete pc.poison; UI.log(pc.name + ' is free of venom.', 'good'); }
  }

  function readBook(pc, idx) {
    const it = item(pc.inv[idx]);
    if (pc[it.ability] >= 18) return;
    pc.inv.splice(idx, 1);
    pc[it.ability] += 1;
    if (it.ability === 'str' && pc.str === 18 && Rules.isWarrior(pc.cls) && pc.race !== 'halfling') pc.strx = Dice.d(100);
    UI.log(pc.name + ' studies the ' + it.name + ': ' + Rules.STAT_NAMES[it.ability] + ' rises.', 'spell');
  }

  async function pickTarget(spellId) {
    const list = members().filter((t) => Rules.canReceive(spellId, t));
    if (!list.length) { await UI.notify(SPELLS[spellId].name, 'No one needs that just now.'); return null; }
    return UI.choice(SPELLS[spellId].name, 'On whom?', list.map((t) => ({ label: t.name.split(' ')[0] + ' (' + (t.dead ? 'dead' : t.hp + '/' + t.maxhp) + ')', value: t })).concat({ label: 'Cancel', value: null }), { closable: true, cls: 'picks' });
  }

  function applyField(spellId, level, target) {
    const r = Rules.fieldCast(spellId, level, target, G.time);
    UI.log(r.msg, r.ok ? 'spell' : 'bad');
  }

  async function castField(pc, spellId) {
    if (!pc.mem[spellId]) return;
    const t = await pickTarget(spellId);
    if (!t) return;
    pc.mem[spellId]--;
    if (!pc.mem[spellId]) delete pc.mem[spellId];
    if (pc.cls === 'C' && Dice.d(100) <= Rules.spellFail(pc.wis)) UI.log(pc.name + '\u2019s prayer falters; the spell is lost.', 'bad');
    else applyField(spellId, Rules.casterLevel(pc), t);
    refresh();
  }

  async function fieldScroll(pc, idx) {
    const id = pc.inv[idx];
    const it = item(id);
    const t = await pickTarget(it.spell);
    if (!t) return;
    pc.inv.splice(pc.inv.indexOf(id), 1);
    applyField(it.spell, Math.max(1, SPELLS[it.spell].l * 2 - 1), t);
    refresh();
  }

  async function fieldDevice(pc, idx) {
    const id = pc.inv[idx];
    const it = item(id);
    const powers = it.powers.filter((p) => Rules.FIELD_SPELLS.includes(p.spell) && p.cost <= it.charges);
    if (!powers.length) return;
    const p = powers.length === 1 ? powers[0] : await UI.choice(it.name, 'Which power?', powers.map((o) => ({ label: SPELLS[o.spell].name, value: o })).concat({ label: 'Cancel', value: null }), { closable: true, cls: 'picks' });
    if (!p) return;
    const t = await pickTarget(p.spell);
    if (!t) return;
    const left = it.charges - p.cost;
    const at = pc.inv.indexOf(id);
    if (left <= 0) { pc.inv.splice(at, 1); UI.log('The ' + ITEMS[it.device].name + ' crumbles, spent.', 'dim'); } else pc.inv[at] = it.device + '#' + left;
    applyField(p.spell, p.level, t);
    refresh();
  }

  function learnScroll(pc, idx) {
    const it = item(pc.inv[idx]);
    if (pc.book.includes(it.spell)) return;
    pc.inv.splice(idx, 1);
    if (Dice.d(100) <= Rules.intLearn(pc.int)) {
      pc.book.push(it.spell);
      UI.log(pc.name + ' copies ' + SPELLS[it.spell].name + ' into the book.', 'spell');
    } else UI.log(pc.name + ' cannot make sense of the writing. The scroll crumbles.', 'bad');
  }

  /* ---------- resting ---------- */

  const injured = () => members().some((p) => !p.dead && p.hp < p.maxhp);
  const worst = () => members().filter((p) => !p.dead && p.hp < p.maxhp).sort((a, b) => a.hp / a.maxhp - b.hp / b.maxhp)[0];

  /* Spend ready cures and healing hands on whoever is worst off. */
  function mendWounds() {
    for (const pc of able()) {
      for (const id of ['heal', 'cureCritical', 'cureSerious', 'cureLightWounds']) {
        while (pc.mem[id] > 0 && worst()) {
          pc.mem[id]--;
          applyField(id, Rules.casterLevel(pc), worst());
        }
        if (pc.mem[id] === 0) delete pc.mem[id];
      }
      if (pc.cls === 'P' && !pc.layUsed && worst()) {
        const t = worst();
        pc.layUsed = true;
        UI.log(pc.name + ' lays hands on ' + t.name + ': ' + Rules.heal(t, 2 * pc.lvl) + ' hit points.', 'good');
      }
    }
  }

  function restBenefit(hp) {
    for (const pc of members()) {
      if (pc.dead) continue;
      Rules.heal(pc, hp + (Gear.fx(pc).regen ? 10 : 0));
      pc.layUsed = false;
      Rules.memorize(pc);
    }
    G.march = 0;
  }

  function innRest(untilHealed) {
    for (let night2 = 0; night2 < 60; night2++) {
      const cost = members().filter((p) => !p.dead).length;
      if (!cost || G.gold < cost) break;
      G.gold -= cost;
      if (injured()) mendWounds();
      G.time = (Math.floor(G.time / 1440) + 1) * 1440 + 7 * 60;
      for (const msg of Rules.tickEffects(members(), G.time)) UI.log(msg.text, msg.cls);
      for (const pc of members()) pc.fx = {};
      restBenefit(3);
      if (!untilHealed || !injured()) break;
    }
    UI.log('You wake at seven, rested.', 'good');
    refresh();
    autosave();
  }

  /* One night outdoors or underground. Returns false if it was broken. */
  async function campOnce() {
    const m = X.map;
    if (m.overland) {
      if (!Over.atSafeSite() && (await Over.campRisk())) return false;
    } else if (m.wander && Dice.chance(0.35)) {
      if (passTime(Dice.int(60, 360))) return false;
      UI.log('Your sleep is broken!', 'bad');
      await wander();
      return false;
    }
    if (passTime(480)) return false;
    restBenefit(1);
    UI.log('You break camp after eight hours.', 'good');
    return true;
  }

  async function camp() {
    if (X.map.safe && !X.map.overland) { UI.log('The watch will not have you sleeping in the street. Take a room at the inn.', 'dim'); return; }
    const gen = generation;
    const go = await UI.choice('Make camp', 'Eight hours of rest restores spells and a little health.' + (X.map.overland && Over.atSafeSite() ? ' This is a safe place.' : ' You may be disturbed.'), [{ label: 'Not now', value: false }, { label: 'Make camp', value: true, primary: true }], { closable: true });
    if (!go || !(await campOnce()) || gen !== generation) { refresh(); return; }
    refresh();
    if (X.map.overland) autosave();
    if (!injured()) return;
    const on = await UI.choice('Still hurting', 'Rest on until everyone is healed? Cures will be spent on the worst wounds first.', [{ label: 'Move on', value: false }, { label: 'Rest until healed', value: true, primary: true }], { closable: true });
    if (!on) return;
    for (let i = 0; i < 14 && injured() && gen === generation; i++) {
      mendWounds();
      if (!injured()) { restBenefit(0); break; }
      if (!(await campOnce())) break;
    }
    refresh();
    if (gen === generation && X.map.overland) autosave();
  }

  /* ---------- moving on foot ---------- */

  function animate(to, ms) {
    return new Promise((resolve) => {
      const from = Object.assign({}, X.cam);
      let turn = to.angle - from.angle;
      turn = Math.atan2(Math.sin(turn), Math.cos(turn));
      const t0 = performance.now();
      const here = X;
      let done = false;
      const finish = () => {
        if (done) return;
        done = true;
        if (X === here) { X.cam = to; render(false); }
        resolve();
      };
      const tick = () => {
        if (done || X !== here) { finish(); return; }
        const k = Math.min(1, (performance.now() - t0) / ms);
        X.cam = { x: from.x + (to.x - from.x) * k, y: from.y + (to.y - from.y) * k, angle: from.angle + turn * k };
        render(true);
        if (k < 1) requestAnimationFrame(tick); else finish();
      };
      requestAnimationFrame(tick);
      setTimeout(finish, ms + 150);
    });
  }

  async function turn(by) {
    G.dir = (G.dir + by + 4) % 4;
    await animate(camFor(), 140);
    reveal();
    refresh();
    await Watch.check({ moved: false });
  }

  async function service(loc) {
    queued = null;
    if (loc === 'inn') await UI.inn();
    else if (loc === 'armory' || loc === 'store' || loc === 'apothecary') await UI.shop(loc);
    else if (loc === 'temple') await UI.temple();
    else if (loc === 'tavern') await UI.tavern();
    else if (loc === 'hall') await Campaign.hall();
    else if (loc === 'training') await UI.training();
  }

  async function gate() {
    const exit = X.map.exit;
    if (!exit) return;
    const back = exit.back && G.flags['return:' + G.map];
    const region = MAPS[exit.to];
    const options = [{ label: 'Stay', value: null }];
    if (X.map.safe) options.push({ label: 'Campaign travel', value: 'campaign' });
    options.push({ label: 'Set out', value: 'out', primary: true });
    const c = await UI.choice('The gate', 'Beyond lies ' + region.name + '.', options, { closable: true });
    if (c === 'campaign') await Campaign.travelDialog();
    else if (c === 'out') {
      let x = exit.x, y = exit.y;
      if (exit.back) {
        if (back) { x = back[1]; y = back[2]; } else { x = region.start.x; y = region.start.y; }
      }
      enterMap(exit.to, x, y, 0);
      passTime(10);
      autosave();
    }
  }

  async function step(rel) {
    const dir = (G.dir + rel) % 4;
    const [dx, dy] = DIRS[dir];
    const x = G.x + dx, y = G.y + dy;
    const c = X.grid[y] ? X.grid[y][x] : undefined;
    if (c >= '1' && c <= '9') { if (rel === 0) await service(X.map.locs[c]); else UI.log('Face the door to go in.', 'dim'); return; }
    if (c === 'G') { if (rel === 0) await gate(); else UI.log('Face the gate to leave.', 'dim'); return; }
    if (c === 'L') { await locked(x, y); return; }
    if (c === undefined || '#SHBTF'.includes(c)) { UI.log('The way is blocked.', 'dim'); queued = null; return; }
    const band = Watch.blocker(x, y);
    if (band) { await Watch.challenge(band); return; }
    if (modAt(x, y) === 'found') {
      const trap = trapAt(x, y);
      queued = null;
      const c2 = await UI.choice('A trap', 'You know there is a ' + Rules.TRAPS[trap.type].name + ' there.', [{ label: 'Stay back', value: false, primary: true }, { label: 'Cross anyway', value: true }], { closable: true });
      if (!c2) return;
    }
    X.prev = { x: G.x, y: G.y };
    G.x = x; G.y = y;
    const dead = passTime(1);
    await animate(camFor(), 170);
    reveal();
    refresh();
    if (!dead) await arrive();
  }

  async function arrive() {
    const here = X;
    /* sharp elven eyes, in passing */
    for (const [dx, dy] of DIRS) {
      const x = G.x + dx, y = G.y + dy;
      if (X.grid[y] && X.grid[y][x] === 'S' && able().some((p) => (p.race === 'elf' || p.race === 'halfelf') && Dice.d(6) === 1)) { setMod(x, y, 'D'); UI.log('An elven eye catches the outline of a secret door.', 'good'); rebuild(); refresh(); }
    }
    const c = X.grid[G.y][G.x];
    if (c === '<' || c === '>') {
      const s = X.map.stairs && X.map.stairs[key(G.x, G.y)];
      if (s) { enterMap(s.to, s.x, s.y, s.dir); autosave(); if (!X.map.safe) await Watch.check({ arrived: true }); return; }
    }
    const trap = trapAt(G.x, G.y);
    if (trap && modAt(G.x, G.y) !== 'off') {
      const knew = modAt(G.x, G.y) === 'found';
      setMod(G.x, G.y, 'off');
      queued = null;
      if (knew || !justInTime()) { spring(trap.type); interrupted = true; refresh(); if (checkFallen()) return; }
    }
    if (groundHere().length) { await groundPile(); if (X !== here) return; }
    if (await Watch.check({ moved: true })) return;
    if (X !== here) return;
    const ch = X.map.grid[G.y][G.x];
    const ev = X.map.ev && X.map.ev[ch];
    if (ev && !G.flags[G.map + ':' + ch]) {
      if (ev.type === 'text') {
        G.flags[G.map + ':' + ch] = 1;
        UI.log(ev.text, 'spell');
        await UI.notify(X.map.name, ev.text);
      } else if (ev.type === 'chest') await chest(G.x, G.y);
      if (X !== here) return;
    }
    const [fx, fy] = DIRS[G.dir];
    if ((X.grid[G.y + fy] || '')[G.x + fx] === 'D') Watch.listen(fx, fy);
    if (X.map.wander && !X.map.safe && Dice.chance(X.map.wander.chance)) await wander();
  }

  /* ---------- the command queue ---------- */

  async function execute(cmd) {
    if (cmd.t === 'turn') await turn(cmd.by);
    else if (cmd.t === 'step') await step(cmd.rel);
    else if (cmd.t === 'wild') await Over.move(cmd.dx, cmd.dy);
    else if (cmd.t === 'visit') await Over.visit();
    else if (cmd.t === 'search') search();
    else if (cmd.t === 'camp') await camp();
    else if (cmd.t === 'chest') await chest(G.x, G.y);
    else if (cmd.t === 'take') await groundPile();
    else if (cmd.t === 'ambush') { const b = Watch.unawareInSight(); if (b) await Watch.approach(b); }
  }

  /* One command runs at a time; one more may wait. Nothing waits through a
   * choice, a change of map or an encounter. */
  async function command(cmd) {
    if (screen !== 'game' || !X || UI.isOpen() || Combat.active) return;
    const wild = !!X.map.overland;
    if ((cmd.t === 'wild' || cmd.t === 'visit') !== wild && ['wild', 'visit', 'turn', 'step', 'search'].includes(cmd.t)) return;
    if (busy) { if (cmd.t === 'turn' || cmd.t === 'step' || cmd.t === 'wild') queued = cmd; return; }
    if (checkFallen()) return;
    const gen = generation;
    busy = true;
    interrupted = false;
    try { await execute(cmd); } catch (e) { console.error(e); UI.log('Something went wrong: ' + e.message, 'bad'); }
    if (gen !== generation) return;
    busy = false;
    const next = queued;
    queued = null;
    if (next && !interrupted && !UI.isOpen()) command(next);
    else refresh();
  }

  /* ---------- saves ---------- */

  function readSave(slot) {
    let raw = null;
    try { raw = localStorage.getItem(saveKey(slot)); } catch (e) { return null; }
    if (!raw) return null;
    try {
      const d = JSON.parse(raw);
      return d && d.G && d.meta && Array.isArray(d.G.roster) && Array.isArray(d.G.party) ? d : false;
    } catch (e) { return false; }
  }

  function save(slot) {
    if (!G || Combat.active || screen !== 'game') return false;
    const lead = members().find(Rules.conscious) || members()[0];
    const meta = {
      title: mod().code + ' ' + mod().name, leader: lead ? lead.name : 'Nobody', lvl: Math.round(Campaign.averageLevel()) || 1, where: MAPS[G.map].name,
      when: timeText(), saved: new Date().toLocaleString(), ts: Date.now(), mod: G.module,
    };
    G.meta = meta;
    try {
      localStorage.setItem(saveKey(slot), JSON.stringify({ meta, G }));
      return true;
    } catch (e) { return false; }
  }

  function autosave() {
    if (screen !== 'game' || Combat.active || !G || !able().length) return;
    if (!save('auto')) UI.log('The autosave could not be written: browser storage is unavailable.', 'dim');
  }

  const newestSave = () => SLOTS.map((s) => ({ slot: s, d: readSave(s) })).filter((o) => o.d).sort((a, b) => (b.d.meta.ts || 0) - (a.d.meta.ts || 0))[0] || null;

  /* Fill in whatever an older save did not record. */
  function adopt(s) {
    const out = Object.assign({ v: 2, gold: 0, x: 0, y: 0, dir: 0, time: 480, march: 0, won: false, meta: null }, s);
    if (!MODULES[out.module]) out.module = 'hollow';
    if (!out.done) out.done = out.won ? [out.module] : [];
    for (const k of ['flags', 'mods', 'seen', 'quests', 'ground', 'bestiary', 'rumor']) if (!out[k]) out[k] = {};
    if (!out.journal) out.journal = [];
    if (!MAPS[out.map]) { const hub = MAPS[MODULES[out.module].hub]; out.map = MODULES[out.module].hub; out.x = hub.start.x; out.y = hub.start.y; out.dir = hub.start.dir; }
    return out;
  }

  function abandon() {
    generation++;
    busy = false;
    queued = null;
    fallenShown = false;
    X = null;
    NavPad.stop();
    UI.closeAll();
  }

  function load(slot) {
    const d = readSave(slot);
    if (!d) { UI.notify('Cannot load', 'That save is missing or unreadable.'); return false; }
    abandon();
    G = adopt(JSON.parse(JSON.stringify(d.G)));
    UI.clearLog();
    show('game');
    restoreDrawer();
    enterMap(G.map, G.x, G.y, G.dir, { load: true });
    UI.log('Game loaded.', 'good');
    checkFallen();
    return true;
  }

  function toTitle() {
    abandon();
    G = null;
    title();
  }

  /* ---------- title, chooser, assembly ---------- */

  function title() {
    show('title');
    const newest = newestSave();
    const cont = UI.$('#btnContinue'), loadBtn = UI.$('#btnLoad');
    cont.disabled = !newest;
    loadBtn.disabled = !newest;
    UI.$('#continueInfo').textContent = newest ? newest.d.meta.where + ' \u00B7 ' + newest.d.meta.when : '';
  }

  let pick = null;

  function chooseAdventure() {
    abandon();
    pick = { tab: 'saga', sel: 'thornwick', source: '' };
    show('campaign');
    drawChooser();
  }

  function drawChooser() {
    const saves = SLOTS.map((s) => ({ slot: s, d: readSave(s) })).filter((o) => o.d);
    const src = saves.find((o) => o.slot === pick.source);
    const body = UI.$('#campaignBody');
    const scroll = body.scrollTop;
    UI.clear(body);
    pick.done = src ? src.d.G.done || [] : [];
    body.append(Campaign.chooser(pick, drawChooser));
    const option = (value, label, sub) => el('label', { class: 'source' + (pick.source === value ? ' sel' : '') },
      el('input', Object.assign({ type: 'radio', name: 'source', value }, pick.source === value ? { checked: true } : {})),
      el('span', {}, el('b', {}, label), sub ? el('small', {}, sub) : null));
    const box = el('fieldset', { class: 'sources' }, el('legend', {}, 'Your company'),
      option('', 'A new company', 'Six heroes wait to be chosen, or create your own.'),
      saves.map((o) => option(o.slot, 'Bring from ' + (o.slot === 'auto' ? 'the autosave' : 'slot ' + o.slot), o.d.meta.leader + ' (level ' + o.d.meta.lvl + ') \u00B7 ' + o.d.meta.title + ' \u00B7 ' + o.d.meta.saved)));
    box.addEventListener('change', (e) => { pick.source = e.target.value; drawChooser(); });
    body.append(box);
    body.scrollTop = scroll;
  }

  function assemble() {
    const src = pick.source ? readSave(pick.source) : null;
    Campaign.create(pick.sel, src ? adopt(src.G) : null);
    show('assembly');
    drawAssembly();
  }

  function drawAssembly() {
    if (!G) return;
    const body = UI.$('#assemblyBody');
    const scroll = body.scrollTop;
    UI.clear(body);
    UI.$('#assemblyTitle').textContent = 'Assemble the Company \u2014 ' + mod().name;
    body.append(UI.rosterView(() => { Campaign.settlePurses(); drawAssembly(); }));
    body.scrollTop = scroll;
    UI.$('#btnBegin').disabled = !members().some(Rules.conscious);
  }

  function begin() {
    Campaign.settlePurses();
    if (!members().some(Rules.conscious)) return;
    const m = mod();
    const hub = MAPS[m.hub];
    show('game');
    UI.clearLog();
    restoreDrawer();
    enterMap(m.hub, hub.start.x, hub.start.y, hub.start.dir);
    UI.log(m.hint, 'spell');
    Journal.note('Arrived in ' + hub.name + ' for ' + m.name + '.');
    autosave();
    UI.notify(m.name, m.intro, 'Begin');
  }

  function restoreDrawer() {
    let open = false;
    try { open = localStorage.getItem('emberfall.party') === '1'; } catch (e) { /* storage may be unavailable */ }
    UI.setDrawer(open, false);
  }

  /* ---------- input ---------- */

  const toggleParty = () => UI.setDrawer(!UI.drawerOpen());

  const LOCAL_KEYS = { w: { t: 'step', rel: 0 }, arrowup: { t: 'step', rel: 0 }, s: { t: 'step', rel: 2 }, arrowdown: { t: 'step', rel: 2 }, a: { t: 'turn', by: -1 }, arrowleft: { t: 'turn', by: -1 }, d: { t: 'turn', by: 1 }, arrowright: { t: 'turn', by: 1 }, q: { t: 'step', rel: 3 }, e: { t: 'step', rel: 1 }, f: { t: 'search' }, r: { t: 'camp' } };
  const wk = (dx, dy) => ({ t: 'wild', dx, dy });
  const WILD_KEYS = { w: wk(0, -1), arrowup: wk(0, -1), s: wk(0, 1), arrowdown: wk(0, 1), a: wk(-1, 0), arrowleft: wk(-1, 0), d: wk(1, 0), arrowright: wk(1, 0), q: wk(-1, -1), e: wk(1, -1), z: wk(-1, 1), c: wk(1, 1), enter: { t: 'visit' }, ' ': { t: 'visit' }, r: { t: 'camp' } };

  function onKey(e) {
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    if (UI.isOpen()) { UI.dialogKey(e); return; }
    if (screen !== 'game' || !G || !X) return;
    const tag = e.target && e.target.tagName;
    if (tag === 'INPUT' || tag === 'SELECT' || tag === 'TEXTAREA') return;
    const k = e.key.toLowerCase();
    if ((k === 'enter' || k === ' ') && tag === 'BUTTON') return;
    if (k === 'p') { e.preventDefault(); toggleParty(); return; }
    if (Combat.active) { Combat.onKey(e); return; }
    if (k >= '1' && k <= '6') { const pc = members()[+k - 1]; if (pc) UI.sheet(pc.id); return; }
    if (k === 'm') { MapView.open(); return; }
    if (k === 'j') { Journal.open(); return; }
    if (k === 'b') { Bestiary.open(); return; }
    if (k === 'escape') { e.preventDefault(); UI.menu(); return; }
    const cmd = (X.map.overland ? WILD_KEYS : LOCAL_KEYS)[k];
    if (cmd) {
      e.preventDefault();
      if (e.repeat && (cmd.t === 'search' || cmd.t === 'camp' || cmd.t === 'visit')) return;
      command(Object.assign({ repeat: e.repeat }, cmd));
    }
  }

  function onPad(mode, action) {
    if (mode === 'local') {
      const map = { fwd: { t: 'step', rel: 0 }, back: { t: 'step', rel: 2 }, turnL: { t: 'turn', by: -1 }, turnR: { t: 'turn', by: 1 }, strafeL: { t: 'step', rel: 3 }, strafeR: { t: 'step', rel: 1 } };
      command(Object.assign({}, map[action]));
    } else if (action === 'visit') command({ t: 'visit' });
    else { const [dx, dy] = action.split(',').map(Number); command(wk(dx, dy)); }
  }

  /* ---------- bootstrap ---------- */

  function boot() {
    View3D.init(UI.$('#view3d'));
    Over.init(UI.$('#overCanvas'), (dx, dy) => command(wk(dx, dy)));
    Combat.init(UI.$('#combatCanvas'));
    MapView.init(UI.$('#minimap'));
    NavPad.init(onPad);
    UI.$('#partyBtn').onclick = (e) => { toggleParty(); e.currentTarget.blur(); };
    UI.$('#partyClose').onclick = () => UI.setDrawer(false);
    UI.$('#btnNew').onclick = chooseAdventure;
    UI.$('#btnContinue').onclick = () => { const n = newestSave(); if (n) load(n.slot); };
    UI.$('#btnLoad').onclick = () => UI.slots('load').then((s) => { if (s) load(s); });
    UI.$('#btnHelp').onclick = () => UI.help();
    UI.$('#btnCampaignBack').onclick = title;
    UI.$('#btnAssemble').onclick = assemble;
    UI.$('#btnAssemblyBack').onclick = () => { show('campaign'); drawChooser(); };
    UI.$('#btnBegin').onclick = begin;
    window.addEventListener('keydown', onKey);
    window.addEventListener('keyup', () => { if (queued && queued.repeat) queued = null; });
    let pending = 0;
    const resized = () => { if (pending) return; pending = requestAnimationFrame(() => { pending = 0; if (screen === 'game') refresh(); }); };
    window.addEventListener('resize', resized);
    if (window.ResizeObserver) new ResizeObserver(resized).observe(UI.$('#stage'));
    title();
  }

  document.addEventListener('DOMContentLoaded', boot);

  return {
    refresh, modalsClosed, autosave, inSafeTown: () => !!(X && X.map.safe && !X.map.overland && screen === 'game'), drinkPotion, readBook, fieldScroll, learnScroll, fieldDevice, drop, groundHere, take, castField,
    timeText, innRest, readSave, save, load, toTitle, setView, enterMap, rebuild, passTime, checkFallen, fight, stageEncounter, stageBand, stepBack, camp, command,
    get screen() { return screen; }, get busy() { return busy; },
  };
})();
