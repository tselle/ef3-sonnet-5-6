'use strict';
/* Set encounters stand on the grid where they can be seen: line of sight,
 * notice, surprise and stealth, listening at doors, and guarded treasure. */

const Watch = (() => {
  const el = (...a) => UI.el(...a);
  const SIGHT = 9.5, NOTICE = 6.5, SPRING = 1.5;
  const ARENA = { stone: 'dungeon', brick: 'cellar', crypt: 'crypt', mine: 'cave', cave: 'cave', keep: 'keep', barrow: 'barrow', ruin: 'plains', town: 'street' };

  const key = (x, y) => x + ',' + y;
  const flag = (b) => G.map + ':' + b.letter;
  const seenFlag = (b) => 'seen:' + G.map + ':' + b.letter;

  const opaque = (c) => c === undefined || '#DLSHBG'.includes(c) || (c >= '1' && c <= '9');
  const cell = (x, y) => (X.grid[y] ? X.grid[y][x] : undefined);

  /* Line of sight between cell centers. The end cells never block, and a line
   * through a corner needs both neighbors open. */
  function los(ax, ay, bx, by) {
    const dx = bx - ax, dy = by - ay;
    const nx = Math.abs(dx), ny = Math.abs(dy);
    const sx = Math.sign(dx), sy = Math.sign(dy);
    let x = ax, y = ay, ix = 0, iy = 0;
    while (ix < nx || iy < ny) {
      const d = (1 + 2 * ix) * ny - (1 + 2 * iy) * nx;
      if (d === 0) {
        if (opaque(cell(x + sx, y)) || opaque(cell(x, y + sy))) return false;
        x += sx; y += sy; ix++; iy++;
      } else if (d < 0) { x += sx; ix++; } else { y += sy; iy++; }
      if (x === bx && y === by) return true;
      if (opaque(cell(x, y))) return false;
    }
    return true;
  }

  const arenaFor = (m) => (/pit/i.test(m.name) ? 'pit' : /sanctum|athenaeum|laboratory/i.test(m.name) ? 'sanctum' : ARENA[m.wall] || 'dungeon');

  /* The individuals of a band, rolled once per visit and kept. */
  function roster(letter, def) {
    if (X.rosters[letter]) return X.rosters[letter];
    const out = [];
    for (const [id, count] of def.mons) {
      const n = Math.max(1, Dice.roll(String(count)));
      for (let i = 0; i < n; i++) out.push({ id, hp: Math.max(1, Dice.roll(MONSTERS[id].hp)) });
    }
    return (X.rosters[letter] = out);
  }

  const perTile = (fig, size) => (size === 'T' || size === 'S' ? 4 : size === 'M' ? 2 : 1);
  const SLOTS = { 1: [[0.5, 0.5]], 2: [[0.28, 0.66], [0.72, 0.34]], 4: [[0.2, 0.36], [0.64, 0.18], [0.36, 0.82], [0.8, 0.64]] };

  function findAnchor(grid, letter) {
    for (let y = 0; y < grid.length; y++) {
      const x = grid[y].indexOf(letter);
      if (x >= 0) return { x, y };
    }
    return null;
  }

  /* Cells no band may stand on: where the company arrives. */
  function arrivalCells() {
    const out = new Set();
    const add = (x, y) => { out.add(key(x, y)); };
    if (X.map.start) add(X.map.start.x, X.map.start.y);
    for (const m of Object.values(MAPS)) for (const s of Object.values(m.stairs || {})) if (s.to === G.map && s.x !== undefined) add(s.x, s.y);
    add(G.x, G.y);
    return out;
  }

  function form(band, taken) {
    const barred = arrivalCells();
    const free = (x, y, isAnchor) => {
      const c = cell(x, y);
      const here = X.map.ev[X.map.grid[y] && X.map.grid[y][x]];
      if (here && here.type === 'chest') return false;
      return c !== undefined && (isAnchor || c === '.' || c === ',') && !taken.has(key(x, y)) && !barred.has(key(x, y));
    };
    const queue = [band.anchor], seen = new Set([key(band.anchor.x, band.anchor.y)]);
    const found = [];
    const need = band.list.length;
    const cap = Math.min(...band.list.map((f) => perTile(MONSTERS[f.id].fig, MONSTERS[f.id].size)));
    for (let i = 0; i < queue.length && found.length < need / cap + 24 && i < 200; i++) {
      const t = queue[i];
      if (free(t.x, t.y, i === 0)) found.push(t);
      for (const [dx, dy] of [[0, 1], [1, 0], [-1, 0], [0, -1]]) {
        const x = t.x + dx, y = t.y + dy, k = key(x, y);
        if (seen.has(k) || opaque(cell(x, y)) || '<>TF'.includes(cell(x, y))) continue;
        seen.add(k);
        queue.push({ x, y });
      }
    }
    /* bodies wider than a square look for nearby floor with open space all round */
    const wide = band.list.some((f) => Fig.dims(MONSTERS[f.id].fig).drawW > 10);
    const roomy = (t) => [[1, 0], [-1, 0], [0, 1], [0, -1]].every(([dx, dy]) => !opaque(cell(t.x + dx, t.y + dy)));
    const order = wide ? found.filter((t, i) => i < 30 && roomy(t)).concat(found.filter((t, i) => !(i < 30 && roomy(t)))) : found;
    const tiles = order.slice(0, Math.ceil(need / cap));
    if (!tiles.length) tiles.push(band.anchor);
    /* the marked square itself is always held, whether or not a body stands on it */
    const occupied = tiles.slice();
    if (found.includes(band.anchor) && !tiles.includes(band.anchor)) tiles.push(band.anchor);
    for (const t of tiles) taken.add(key(t.x, t.y));
    band.tiles = tiles;
    band.members = band.list.map((f, i) => {
      const t = occupied[i % occupied.length];
      const slot = SLOTS[cap][Math.floor(i / occupied.length) % cap];
      const nudge = Math.floor(i / (occupied.length * cap)) * 0.08;
      return { id: f.id, hp: f.hp, fig: MONSTERS[f.id].fig, tx: t.x, ty: t.y, x: t.x + slot[0] + nudge, y: t.y + slot[1] + nudge };
    });
  }

  function load() {
    X.bands = [];
    const ev = X.map.ev || {};
    const taken = new Set();
    for (const letter of Object.keys(ev).sort()) {
      const def = ev[letter];
      if (def.type !== 'enc' || G.flags[G.map + ':' + letter]) continue;
      const anchor = findAnchor(X.map.grid, letter);
      if (!anchor) continue;
      const band = { letter, def, anchor, list: roster(letter, def), state: null, sprung: false, suppressed: false, heard: false };
      form(band, taken);
      X.bands.push(band);
    }
  }

  const visible = (b) => !b.def.hidden || b.sprung;
  const bandName = (b) => {
    const count = {};
    for (const m of b.list) count[m.id] = (count[m.id] || 0) + 1;
    return Object.keys(count).map((id) => count[id] + ' \u00D7 ' + MONSTERS[id].name).join(', ');
  };

  function minHeights() {
    const out = {};
    for (const b of X.bands) {
      const top = Math.max(...b.members.map((m) => m.fig.h + Fig.altitude(m.fig))) + 1.5;
      for (const t of b.tiles) out[key(t.x, t.y)] = Math.max(out[key(t.x, t.y)] || 0, top);
    }
    return out;
  }

  function sprites() {
    const out = [];
    for (const b of X.bands) {
      if (!visible(b)) continue;
      b.members.forEach((m, i) => {
        const facing = b.state === 'aware' || b.sprung ? Math.atan2(G.y + 0.5 - m.y, G.x + 0.5 - m.x) : ((b.anchor.x * 7 + b.anchor.y * 13 + i) % 4) * (Math.PI / 2);
        out.push({ x: m.x, y: m.y, fig: m.fig, facing, pose: 'idle' });
      });
    }
    return out;
  }

  const blocker = (x, y) => X.bands.find((b) => b.tiles.some((t) => t.x === x && t.y === y));

  /* nearest distance and sight from the company to any member */
  function range(b) {
    let dist = Infinity, sight = Infinity;
    for (const t of b.tiles) {
      const d = Math.hypot(t.x - G.x, t.y - G.y);
      dist = Math.min(dist, d);
      if (d < sight && los(G.x, G.y, t.x, t.y)) sight = d;
    }
    return { dist, sight };
  }

  function glimpse(b) {
    if (!G.flags[seenFlag(b)]) {
      G.flags[seenFlag(b)] = 1;
      Bestiary.sight([...new Set(b.list.map((m) => m.id))]);
      UI.log('You see ' + bandName(b) + ' ahead.', 'bad');
    }
  }

  const leadersOf = () => UI.members().filter(Rules.conscious).slice(0, 3);
  const creeper = () => UI.members().filter((p) => p.cls === 'T' && Rules.conscious(p) && Rules.lightlyArmored(p)).sort((a, b) => b.lvl - a.lvl)[0];

  function surprise(b) {
    const ambush = !!b.def.hidden;
    const ranger = UI.members().some((p) => p.cls === 'R' && Rules.conscious(p));
    const light = leadersOf().some((p) => (p.race === 'elf' || p.race === 'halfling') && Rules.lightlyArmored(p));
    const partyOn = ranger ? 1 : ambush ? 3 : 2;
    const foeOn = ambush ? 0 : 2 + (light ? 1 : 0) + (b.heard ? 1 : 0);
    return { foes: Dice.d(6) <= foeOn, party: Dice.d(6) <= partyOn };
  }

  /* ---------- meeting a band ---------- */

  async function fight(b, advantage, hidden) {
    b.state = 'aware';
    if (b.def.hidden) b.sprung = true;
    for (const m of b.list) if (!MONSTERS[m.id]) return;
    Game.stageBand(b);
    const out = await Game.fight({
      foes: b.list.map((m) => ({ id: m.id, hp: m.hp })), arena: arenaFor(X.map), advantage, hidden,
      gold: b.def.gold, items: b.def.items, text: b.def.text, title: X.map.name,
    });
    if (!out) return;
    if (out.result === 'win') {
      G.flags[flag(b)] = 1;
      X.bands.splice(X.bands.indexOf(b), 1);
      if (b.def.quest) {
        G.flags['q:' + b.def.quest] = 1;
        Journal.note('Deed done: ' + QUESTS[b.def.quest].goal);
        if (G.quests[b.def.quest] === 'active') UI.log('Your commission is ready to report.', 'good');
      }
      Game.rebuild();
      Game.autosave();
    } else if (out.result === 'fled') {
      b.suppressed = true;
      Game.stepBack();
    }
  }

  /* The company has seen a band that has not seen them. */
  async function prompt(b, justMoved) {
    const thief = creeper();
    Game.stageBand(b, true);
    const options = [{ label: 'Attack', value: 'attack', primary: true }];
    if (thief) options.push({ label: 'Creep up', value: 'creep', title: thief.name + ' scouts ahead' });
    if (justMoved && X.prev) options.push({ label: 'Back away', value: 'back' });
    options.push({ label: 'Hold still', value: 'hold' });
    const c = await UI.choice('They have not noticed you', [el('p', {}, bandName(b) + '.'), el('p', { class: 'dim' }, b.def.text)], options, { dock: true, closable: false });
    if (c === 'attack') await fight(b, 'pc');
    else if (c === 'creep') {
      const s = Rules.thiefSkills(thief);
      if (Dice.d(100) <= s.silent) {
        const hid = Dice.d(100) <= s.hide;
        UI.log(thief.name + ' leads you up without a sound' + (hid ? ' and slips into the shadows.' : '.'), 'good');
        await fight(b, 'pc', hid ? thief.id : undefined);
      } else {
        UI.log(thief.name + ' kicks a loose stone. They have heard!', 'bad');
        await fight(b, null);
      }
    } else if (c === 'back') { Game.stepBack(); Game.passTime(1); }
    else UI.log('You hold still. They have not noticed.', 'dim');
  }

  async function meet(b, how) {
    if (!b.state) {
      const s = surprise(b);
      if (s.party && !s.foes) { UI.log('You are taken by surprise!', 'bad'); await fight(b, 'mon'); } else if (s.foes && !s.party) { b.state = 'unaware'; await prompt(b, how.moved); } else await fight(b, null);
    } else if (b.state === 'unaware') {
      if (how.challenge) await prompt(b, how.moved);
      else if (how.moved) {
        const near = range(b).sight <= 2;
        if (Dice.d(6) <= (near ? 3 : 1)) { UI.log('You have been noticed!', 'bad'); await fight(b, null); } else UI.log('They have not noticed you.', 'dim');
      }
    } else await fight(b, null);
  }

  /* Called after arriving, stepping or turning. Returns true if it took over. */
  async function check(how) {
    const list = X.bands.map((b) => ({ b, r: range(b) })).sort((a, z) => a.r.dist - z.r.dist);
    for (const { b, r } of list) {
      if (b.def.hidden && !b.sprung) {
        if (r.sight <= SPRING) { b.sprung = true; Game.rebuild(); glimpse(b); await meet(b, how); return true; }
        continue;
      }
      if (r.sight <= SIGHT) glimpse(b);
      const notice = Math.min(SIGHT, b.def.sight || NOTICE);
      if (b.suppressed) {
        if (r.sight > notice + 1) { b.suppressed = false; b.state = null; }
        continue;
      }
      if (r.sight <= notice && (how.moved || how.arrived || !b.state)) {
        await meet(b, how);
        return true;
      }
    }
    return false;
  }

  /* Walking into a band's square. */
  async function challenge(b) {
    if (b.def.hidden && !b.sprung) { b.sprung = true; Game.rebuild(); }
    b.suppressed = false;
    glimpse(b);
    await meet(b, { challenge: true, moved: false });
  }

  const unawareInSight = () => X.bands && X.bands.find((b) => b.state === 'unaware' && visible(b) && range(b).sight <= SIGHT);
  const approach = (b) => prompt(b, false);

  /* The band that must be dealt with before a chest can be opened. */
  function guardFor(def, x, y) {
    let b = def.guard && X.bands.find((o) => o.letter === def.guard);
    if (!b) b = X.bands.find((o) => o.tiles.some((t) => Math.hypot(t.x - x, t.y - y) <= 5 && los(x, y, t.x, t.y)));
    return b || null;
  }

  /* A thief at a closed door may hear what waits beyond it. */
  function listen(dx, dy) {
    const thief = UI.members().filter((p) => p.cls === 'T' && Rules.conscious(p)).sort((a, b) => b.lvl - a.lvl)[0];
    if (!thief) return;
    const x = G.x + dx, y = G.y + dy;
    const k = key(x, y);
    if (X.listened.has(k)) return;
    X.listened.add(k);
    if (Dice.d(100) > Rules.thiefSkills(thief).hear) return;
    /* what lies beyond: flood from the far side, stopping at other doors */
    const beyond = new Set([key(G.x, G.y), k]);
    const q = [[x + dx, y + dy]];
    for (let i = 0; i < q.length && i < 60; i++) {
      const [cx, cy] = q[i];
      if (beyond.has(key(cx, cy)) || opaque(cell(cx, cy))) continue;
      beyond.add(key(cx, cy));
      const b = blocker(cx, cy);
      if (b && !G.flags[seenFlag(b)]) {
        b.heard = true;
        const n = b.list.length;
        UI.log(thief.name + ' listens at the door: ' + (n > 4 ? 'many voices and much movement' : n > 1 ? 'something stirring, more than one' : 'slow breathing') + ' beyond.', 'spell');
        return;
      }
      for (const [ax, ay] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) q.push([cx + ax, cy + ay]);
    }
    UI.log(thief.name + ' listens at the door and hears nothing.', 'dim');
  }

  /* Map marks for bands the company has laid eyes on. */
  const marks = (mapId) => {
    const m = MAPS[mapId];
    const out = [];
    for (const letter in m.ev || {}) {
      const def = m.ev[letter];
      if (def.type !== 'enc' || G.flags[mapId + ':' + letter] || !G.flags['seen:' + mapId + ':' + letter]) continue;
      const at = findAnchor(m.grid, letter);
      if (at) out.push({ x: at.x, y: at.y, def });
    }
    return out;
  };

  return { load, los, sprites, minHeights, blocker, check, challenge, guardFor, listen, marks, unawareInSight, approach, fight, arenaFor, bandName, visible };
})();
