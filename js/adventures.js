'use strict';
/* Fifty deterministic adventures, built once at load into the ordinary
 * registries, plus level-band shop lists and the chooser's campaign tabs. */

const CAMPAIGNS = [];

const Adventures = (() => {
  /* ---------- themes ---------- */
  const T = (wall, floor, ceil, height, biome, epithets, nouns, rooms, villain) => ({ wall, floor, ceil, height, biome, epithets, nouns, rooms, villain });
  const THEMES = {
    vermin: T('brick', 'earth', 'timber', 10, 'T', ['Many-Legged', 'Gnawer', 'Swarm-Mother'], ['Warrens', 'Nest', 'Cellars'], ['Husks and droppings carpet the floor.', 'Something skitters away into a crack.', 'The walls are gnawed to the mortar.', 'Egg cases hang in the corners.'], 'the vermin'),
    fungus: T('cave', 'earth', 'cave', 11, '%', ['Sporelord', 'Rot-Bloom', 'Pale Gardener'], ['Grotto', 'Mycelium', 'Damps'], ['Pale caps glow faintly along the walls.', 'The air tastes of mushrooms.', 'A carpet of rot swallows your footsteps.', 'Spores drift like slow snow.'], 'the creeping rot'),
    beasts: T('cave', 'earth', 'cave', 12, 'T', ['Old Fang', 'Red-Maned', 'Man-Eater'], ['Dens', 'Lair', 'Hollows'], ['Gnawed bones are heaped in a corner.', 'Claw marks score the stone at shoulder height.', 'The musk is thick enough to chew.', 'Straw and fur make a rough bed.'], 'the beasts'),
    bandits: T('keep', 'planks', 'timber', 11, 'n', ['Knife', 'Toll-Taker', 'Black Purse'], ['Hideout', 'Stronghold', 'Redoubt'], ['Dice and empty bottles litter a barrel top.', 'Stolen bolts of cloth are stacked to the roof.', 'Bedrolls and a cold brazier.', 'A crude map is pinned with a dagger.'], 'the outlaws'),
    goblinoid: T('stone', 'flags', 'stone', 10, 'n', ['Skull-Taker', 'Iron-Tooth', 'War-Chief'], ['Warrens', 'War-Halls', 'Pits'], ['Trophies on poles glower from the walls.', 'A drum lies split beside a fire pit.', 'Filthy pallets and a rack of notched blades.', 'Crude paint marks the clan\u2019s claim.'], 'the war band'),
    swamp: T('ruin', 'earth', 'cave', 11, '%', ['Mire-Queen', 'Bog-King', 'Drowned'], ['Sinks', 'Fen-Temple', 'Morass'], ['Black water seeps between the stones.', 'Reeds have forced up through the floor.', 'Frogs fall silent as you enter.', 'A rotted boat lies where no boat should.'], 'the fen folk'),
    lycanthrope: T('barrow', 'earth', 'barrow', 11, 'T', ['Moon-Sworn', 'Two-Skinned', 'Howler'], ['Den', 'Moot-Hall', 'Kennels'], ['Torn clothing lies among the straw.', 'A round window lets in a disc of pale light.', 'Silver coins have been swept away with a broom.', 'Claw and boot prints cross each other.'], 'the changers'),
    undead: T('crypt', 'flags', 'crypt', 11, '%', ['Deathless', 'Grave-Lord', 'Pale Sovereign'], ['Crypt', 'Catacombs', 'Ossuary'], ['Empty biers stand in rows.', 'Funeral wreaths crumble at a touch.', 'Names have been chiselled off the walls.', 'A cold that is not weather settles on you.'], 'the restless dead'),
    menagerie: T('keep', 'flags', 'stone', 14, 'n', ['Beast-Keeper', 'Collector', 'Chain-Master'], ['Menagerie', 'Vivarium', 'Pens'], ['Broken cages stand open.', 'A keeper\u2019s whip hangs on a peg.', 'Labels in a fine hand name creatures long gone.', 'The floor is raked with deep gouges.'], 'the collection'),
    wizard: T('stone', 'flags', 'stone', 13, 'n', ['Unbound', 'Star-Reader', 'Nine-Fingered'], ['Sanctum', 'Laboratory', 'Athenaeum'], ['Glass vessels bubble without any flame.', 'Chalk circles overlap on the floor.', 'Books whisper when you turn your back.', 'A brass orrery turns by itself.'], 'the sorcerers'),
    frozen: T('cave', 'ice', 'cave', 12, '^', ['Rime-Crowned', 'Winter-Born', 'Frost-Jarl'], ['Ice-Halls', 'Glacier', 'Frost-Vault'], ['Frost feathers every surface.', 'Something is frozen in the wall, mid-stride.', 'Your breath hangs like smoke.', 'Icicles as long as spears.'], 'the winter kin'),
    giants: T('keep', 'flags', 'stone', 20, 'n', ['Mountain-Breaker', 'Stone-Fist', 'Sky-Jarl'], ['Steading', 'Great Halls', 'Hold'], ['A table stands higher than your head.', 'Boulders are stacked like firewood.', 'A boot the size of a rowboat lies on its side.', 'The doorways were built for someone else.'], 'the giants'),
    demons: T('barrow', 'flags', 'barrow', 16, '%', ['Ninefold', 'Devourer', 'Abyssal'], ['Rift', 'Black Fane', 'Gate-Vaults'], ['The angles of the room are slightly wrong.', 'Something has bled upward onto the ceiling.', 'Candles burn with black flames.', 'A voice finishes your sentences.'], 'the abyssal host'),
    dragon: T('cave', 'earth', 'cave', 20, 'n', ['Ashwing', 'Hoard-Keeper', 'Sky-Burner'], ['Roost', 'Wyrm-Caves', 'Hoard-Halls'], ['Coins lie scattered like gravel.', 'The stone is glazed by old heat.', 'A shed scale as broad as a shield.', 'Claw furrows run from wall to wall.'], 'the wyrm and its servants'),
    elemental: T('cave', 'flags', 'cave', 15, 'n', ['Unquiet', 'Stormcaller', 'Deep-Fire'], ['Confluence', 'Crucible', 'Wellspring'], ['The floor hums underfoot.', 'Stones hang in the air, turning.', 'Water runs uphill along a channel.', 'Sparks crawl over the walls.'], 'the unbound elements'),
    underdark: T('mine', 'earth', 'cave', 13, 'n', ['Lightless', 'Deep Tyrant', 'Web-Weaver'], ['Underways', 'Deep Delve', 'Abyssal Galleries'], ['Glow-worms outline a vault overhead.', 'Slave chains rust on the walls.', 'The silence presses on your ears.', 'Strange script runs in spirals.'], 'the dwellers below'),
    devils: T('crypt', 'flags', 'barrow', 16, 'n', ['Contract-Keeper', 'Iron Duke', 'Ledger-Lord'], ['Infernal Court', 'Brass Halls', 'Tribunal'], ['Every surface is precisely square.', 'Sealed contracts fill the shelves.', 'A scale sits balanced with nothing in it.', 'Brimstone and fresh ink.'], 'the infernal court'),
  };

  const TIER_THEMES = [
    ['vermin', 'fungus', 'beasts', 'bandits', 'goblinoid', 'swamp', 'lycanthrope', 'undead', 'goblinoid', 'undead'],
    ['vermin', 'beasts', 'menagerie', 'wizard', 'lycanthrope', 'swamp', 'frozen', 'giants', 'demons', 'dragon'],
    ['beasts', 'swamp', 'elemental', 'menagerie', 'underdark', 'devils', 'giants', 'undead', 'dragon', 'demons'],
    ['beasts', 'elemental', 'menagerie', 'frozen', 'wizard', 'underdark', 'demons', 'giants', 'devils', 'dragon'],
    ['giants', 'underdark', 'dragon', 'wizard', 'demons', 'devils', 'undead', 'giants', 'dragon', 'undead'],
  ];
  const FLOOR_LEVEL = [1, 5, 9, 13, 17];
  const sizeOf = (i) => (i <= 4 ? ['Small', 1, 'about an hour'] : i <= 7 ? ['Medium', 2, 'two to three hours'] : i <= 9 ? ['Large', 3, 'three to four hours'] : ['Huge', 5, 'six hours or more']);

  const PLACE_A = ['Ash', 'Alder', 'Black', 'Bramble', 'Cinder', 'Deep', 'Elm', 'Fallow', 'Frost', 'Gallow', 'Hazel', 'Heron', 'Iron', 'Lark', 'Mill', 'Moss', 'Otter', 'Raven', 'Red', 'Salt', 'Stag', 'Thorn', 'Willow', 'Wolf', 'Yew', 'Amber', 'Bitter', 'Copper', 'Dun', 'Ember'];
  const PLACE_B = ['bridge', 'brook', 'by', 'combe', 'dale', 'fold', 'ford', 'gate', 'haven', 'hollow', 'march', 'mere', 'moor', 'reach', 'side', 'stead', 'wick', 'watch', 'well', 'worth'];
  const VIL_A = ['Az', 'Bal', 'Cor', 'Dra', 'Esh', 'Fen', 'Gor', 'Hal', 'Ix', 'Kra', 'Mal', 'Nez', 'Oth', 'Pyr', 'Quel', 'Ruz', 'Skar', 'Thu', 'Ul', 'Vor', 'Xan', 'Yg', 'Zul'];
  const VIL_B = ['ac', 'adan', 'eth', 'gash', 'grim', 'ik', 'och', 'oon', 'oth', 'rak', 'ul', 'ura', 'ys', 'zan', 'mor', 'ine'];
  const INNS = ['The Leaning Lantern', 'The Gray Goose', 'The Copper Kettle', 'The Last Candle', 'The Broken Wheel', 'The Sleeping Stag', 'The Salt Barrel', 'The Green Man', 'The Three Crows', 'The Warm Hearth'];
  const ARMS = ['Hammer and Tongs', 'The Honest Edge', 'Bracken\u2019s Arms', 'The Iron Shelf', 'Hobb\u2019s Outfitting', 'The Whetstone'];
  const APOTH = ['The Bitter Root', 'The Glass Still', 'Mother Ansel\u2019s Remedies', 'The Blue Phial', 'The Drying Loft'];
  const TAVERNS = ['The Spilled Cup', 'The Red Rooster', 'The Tallow Tap', 'The Hound and Horn'];
  const TEMPLES = ['Shrine of the Dawn', 'House of the Quiet Hand', 'Chapel of Lanterns', 'Temple of the Open Road'];
  const GIVERS = ['Elder Berrin', 'Reeve Ondine', 'Alderman Voss', 'Magistrate Hale', 'Speaker Amaris', 'Warden Teck', 'Castellan Rook', 'Prior Edmund', 'Mayor Ilsabet', 'Captain Dorn'];
  const TRAINERS = ['Master Kell', 'Sergeant Ama', 'Old Bastian', 'Mistress Reed', 'Instructor Fenn', 'Weapons-master Ivo'];

  const pick = (rng, list) => list[Math.floor(rng() * list.length)];
  const int = (rng, a, b) => a + Math.floor(rng() * (b - a + 1));
  const shuffle = (rng, list) => Dice.shuffle(list, rng);
  const usedPlaces = new Set(['Thornwick', 'Emberfall', 'Coldharrow', 'Crowstead', 'Greycross']);

  function place(rng) {
    for (let i = 0; i < 200; i++) {
      const n = pick(rng, PLACE_A) + pick(rng, PLACE_B);
      if (!usedPlaces.has(n)) { usedPlaces.add(n); return n; }
    }
    const n = pick(rng, PLACE_A) + pick(rng, PLACE_B) + ' Cross';
    usedPlaces.add(n);
    return n;
  }
  const villain = (rng) => pick(rng, VIL_A) + pick(rng, VIL_B);

  /* ---------- creature selection ---------- */

  /* How heavy a creature is in an encounter budget. */
  function weight(m) {
    const sp = m.sp || {};
    let w = Math.max(0.4, m.hd);
    if (m.atk.length > 2) w *= 1.2;
    if (sp.needs) w *= 1.2;
    if (sp.drain || sp.petrify || sp.gaze) w *= 1.35;
    if (sp.paralyze || sp.breath) w *= 1.25;
    if (sp.poison && sp.poison.lethal) w *= 1.25;
    if (sp.magicRes) w *= 1.1;
    if (m.caster) w *= 1.3;
    const EXCEPTIONAL = { lich: 1.5, vampire: 1.3, balor: 1.3, pitFiend: 1.3, adultRed: 1.3, deathKnight: 1.25, ironGolem: 1.2 };
    return w * (EXCEPTIONAL[m.id] || 1);
  }

  const budgetFor = (L) => (L <= 8 ? 2.4 * L : 19.2 + 1.7 * (L - 8));
  const stationary = (m) => m.mv <= 3;
  let BASE_IDS = null;

  function themePool(theme) {
    return BASE_IDS.filter((id) => !MONSTERS[id].leader && (MONSTERS[id].themes || []).includes(theme));
  }

  /* Candidates that fit the budget, falling back to the closest weights. */
  function fitting(theme, lo, hi) {
    let pool = themePool(theme);
    let fit = pool.filter((id) => { const w = weight(MONSTERS[id]); return w >= lo && w <= hi; });
    if (fit.length >= 2) return fit;
    const mid = (lo + hi) / 2;
    pool = pool.slice().sort((a, b) => Math.abs(weight(MONSTERS[a]) - mid) - Math.abs(weight(MONSTERS[b]) - mid) || (a < b ? -1 : 1));
    for (const id of pool.slice(0, 3)) if (!fit.includes(id) && (weight(MONSTERS[id]) <= hi * 1.4 || !fit.length)) fit.push(id);
    return fit;
  }

  function group(rng, theme, budget) {
    const pool = fitting(theme, budget / 9, budget * 0.75);
    const first = pick(rng, pool);
    const types = [first];
    if (rng() < 0.4) {
      const second = pick(rng, pool);
      if (second !== first) types.push(second);
    }
    const share = budget / types.length;
    return types.map((id) => {
      const n = Rules.clamp(Math.round(share / weight(MONSTERS[id])), 1, types.length > 1 ? 4 : 8);
      return [id, n];
    });
  }

  function makeLeader(rng, id, theme, budget, name, lore) {
    const pool = fitting(theme, budget * 0.35, budget * 0.9);
    pool.sort((a, b) => weight(MONSTERS[b]) - weight(MONSTERS[a]) || (a < b ? -1 : 1));
    const baseId = pool[Math.floor(rng() * Math.min(3, pool.length))];
    const base = MONSTERS[baseId];
    const fig = Object.assign({}, base.fig, { h: Math.min(base.fig.h * 1.15, 17) });
    if (fig.shape === 'humanoid') fig.crown = pick(rng, ['gold', 'iron', 'bone', 'silver']);
    else fig.mark = 'alpha';
    fig.col2 = pick(rng, ['#6a1010', '#40105a', '#104050', '#5a4008']);
    addMonster(id, {
      name, hd: base.hd, hp: String(Dice.max(Rules.hdSpec(base.hd))), ac: base.ac, mv: base.mv, thac0: base.thac0,
      atk: base.atk.slice(), size: base.size, ml: Math.max(16, base.ml), tags: base.tags.slice(), sp: JSON.parse(JSON.stringify(base.sp)),
      caster: base.caster ? { level: base.caster.level, spells: base.caster.spells.slice() } : undefined,
      ranged: base.ranged ? Object.assign({}, base.ranged) : undefined, undead: base.undead, gold: Math.max(2, Math.round(base.hd)) + 'd20',
      xp: base.xp * 2, leader: true, lore, fig, parent: baseId,
    });
    return baseId;
  }

  /* ---------- dungeon floors ---------- */

  const W = 25, H = 19;
  const DIRS = [[0, -1], [1, 0], [0, 1], [-1, 0]];

  function carveFloor(rng) {
    for (let attempt = 0; attempt < 60; attempt++) {
      const g = [];
      for (let y = 0; y < H; y++) g.push(new Array(W).fill('#'));
      const nodes = [];
      const rooms = [];
      for (let sy = 0; sy < 3; sy++) {
        for (let sx = 0; sx < 4; sx++) {
          const ox = 1 + sx * 6, oy = 1 + sy * 6;
          const node = { sx, sy };
          if (rng() < 0.8) {
            const w = int(rng, 3, 5), h = int(rng, 3, 5);
            const x = ox + int(rng, 0, 5 - w), y = oy + int(rng, 0, 5 - h);
            node.room = { x, y, w, h, cx: x + (w >> 1), cy: y + (h >> 1) };
            rooms.push(node.room);
          }
          node.cx = node.room ? node.room.cx : ox + 2;
          node.cy = node.room ? node.room.cy : oy + 2;
          nodes.push(node);
        }
      }
      if (rooms.length < 7) continue;
      const inRoom = new Set();
      for (const r of rooms) for (let y = r.y; y < r.y + r.h; y++) for (let x = r.x; x < r.x + r.w; x++) { g[y][x] = '.'; inRoom.add(x + ',' + y); }

      const link = (a, b) => {
        let x = a.cx, y = a.cy;
        const horizontalFirst = rng() < 0.5;
        const run = (axis) => {
          if (axis === 'x') while (x !== b.cx) { x += Math.sign(b.cx - x); g[y][x] = '.'; }
          else while (y !== b.cy) { y += Math.sign(b.cy - y); g[y][x] = '.'; }
        };
        g[y][x] = '.';
        if (horizontalFirst) { run('x'); run('y'); } else { run('y'); run('x'); }
      };
      const at = (sx, sy) => (sx < 0 || sy < 0 || sx > 3 || sy > 2 ? null : nodes[sy * 4 + sx]);
      const seen = new Set();
      const stack = [nodes[int(rng, 0, 11)]];
      seen.add(stack[0]);
      while (stack.length) {
        const cur = stack[stack.length - 1];
        const next = shuffle(rng, DIRS).map(([dx, dy]) => at(cur.sx + dx, cur.sy + dy)).find((n) => n && !seen.has(n));
        if (!next) { stack.pop(); continue; }
        link(cur, next);
        seen.add(next);
        stack.push(next);
      }
      const loops = int(rng, 1, 3);
      for (let i = 0; i < loops; i++) {
        const a = nodes[int(rng, 0, 11)];
        const [dx, dy] = pick(rng, DIRS);
        const b = at(a.sx + dx, a.sy + dy);
        if (b) link(a, b);
      }
      /* prune corridors that lead nowhere */
      let changed = true;
      while (changed) {
        changed = false;
        for (let y = 1; y < H - 1; y++) {
          for (let x = 1; x < W - 1; x++) {
            if (g[y][x] !== '.' || inRoom.has(x + ',' + y)) continue;
            let open = 0;
            for (const [dx, dy] of DIRS) if (g[y + dy][x + dx] !== '#') open++;
            if (open <= 1) { g[y][x] = '#'; changed = true; }
          }
        }
      }
      /* doors at room mouths */
      for (let y = 1; y < H - 1; y++) {
        for (let x = 1; x < W - 1; x++) {
          if (g[y][x] !== '.' || inRoom.has(x + ',' + y)) continue;
          const nwall = g[y - 1][x] === '#', swall = g[y + 1][x] === '#', wwall = g[y][x - 1] === '#', ewall = g[y][x + 1] === '#';
          const mouthV = wwall && ewall && (inRoom.has(x + ',' + (y - 1)) || inRoom.has(x + ',' + (y + 1)));
          const mouthH = nwall && swall && (inRoom.has((x - 1) + ',' + y) || inRoom.has((x + 1) + ',' + y));
          const doorNear = DIRS.some(([dx, dy]) => g[y + dy][x + dx] === 'D');
          if ((mouthV || mouthH) && !doorNear && rng() < 0.85) g[y][x] = 'D';
        }
      }
      const dist = bfs(g, rooms[0].cx, rooms[0].cy);
      if (rooms.some((r) => dist[r.cy][r.cx] < 0)) continue;
      return { g, rooms, inRoom };
    }
    throw new Error('floor generation failed');
  }

  function bfs(g, sx, sy) {
    const d = g.map((r) => r.map(() => -1));
    d[sy][sx] = 0;
    const q = [[sx, sy]];
    for (let i = 0; i < q.length; i++) {
      const [x, y] = q[i];
      for (const [dx, dy] of DIRS) {
        const nx = x + dx, ny = y + dy;
        if (ny < 0 || nx < 0 || ny >= g.length || nx >= g[0].length || d[ny][nx] >= 0 || g[ny][nx] === '#' || g[ny][nx] === 'S') continue;
        d[ny][nx] = d[y][x] + 1;
        q.push([nx, ny]);
      }
    }
    return d;
  }

  /* 1-3 hidden alcoves off existing floor; a secret passage if none fits. */
  function addSecrets(rng, floor) {
    const { g } = floor;
    const want = int(rng, 1, 3);
    const out = [];
    const isWall = (x, y) => x > 0 && y > 0 && x < W - 1 && y < H - 1 && g[y][x] === '#';
    const spots = [];
    for (let y = 1; y < H - 1; y++) for (let x = 1; x < W - 1; x++) if (g[y][x] === '.') for (const [dx, dy] of DIRS) spots.push([x, y, dx, dy]);
    for (const [x, y, dx, dy] of shuffle(rng, spots)) {
      if (out.length >= want) break;
      const sx = x + dx, sy = y + dy, ax = x + 2 * dx, ay = y + 2 * dy;
      if (!isWall(sx, sy) || !isWall(ax, ay)) continue;
      const px = dy, py = dx;
      const clear = isWall(sx + px, sy + py) && isWall(sx - px, sy - py) && isWall(ax + px, ay + py) && isWall(ax - px, ay - py)
        && (ax + dx < 0 || (g[ay + dy] && g[ay + dy][ax + dx] === '#'));
      if (!clear) continue;
      g[sy][sx] = 'S';
      g[ay][ax] = '.';
      out.push({ x: ax, y: ay, sx, sy });
    }
    if (!out.length) {
      for (const [x, y, dx, dy] of shuffle(rng, spots)) {
        const sx = x + dx, sy = y + dy;
        if (isWall(sx, sy) && g[y + 2 * dy] && g[y + 2 * dy][x + 2 * dx] === '.') { g[sy][sx] = 'S'; out.push({ passage: true, sx, sy }); break; }
      }
    }
    return out;
  }

  function addTraps(rng, floor, avoid) {
    const { g, inRoom } = floor;
    const want = int(rng, 2, 3);
    const open = [], corridor = [];
    for (let y = 1; y < H - 1; y++) {
      for (let x = 1; x < W - 1; x++) {
        if (g[y][x] !== '.') continue;
        if (avoid.some(([ax, ay]) => Math.abs(ax - x) + Math.abs(ay - y) < 3)) continue;
        (inRoom.has(x + ',' + y) ? open : corridor).push([x, y]);
      }
    }
    const traps = [];
    const kinds = ['pit', 'spear', 'darts', 'blade', 'stones', 'rune', 'gas'];
    for (const list of [shuffle(rng, corridor), shuffle(rng, open)]) {
      for (const [x, y] of list) {
        if (traps.length >= want) return traps;
        if (traps.every((t) => Math.abs(t.x - x) + Math.abs(t.y - y) >= 5)) traps.push({ x, y, type: pick(rng, kinds) });
      }
    }
    return traps;
  }

  /* A free cell in a room, away from its doorways where possible. */
  function cellIn(rng, floor, room, taken) {
    const cells = [], edge = [];
    for (let y = room.y; y < room.y + room.h; y++) {
      for (let x = room.x; x < room.x + room.w; x++) {
        if (floor.g[y][x] !== '.' || taken.has(x + ',' + y)) continue;
        const byDoor = DIRS.some(([dx, dy]) => { const c = floor.g[y + dy][x + dx]; return c === 'D' || (c === '.' && !floor.inRoom.has((x + dx) + ',' + (y + dy))); });
        (byDoor ? edge : cells).push([x, y]);
      }
    }
    const list = cells.length ? cells : edge;
    if (!list.length) return null;
    const c = pick(rng, list);
    taken.add(c[0] + ',' + c[1]);
    return c;
  }

  /* ---------- wilderness ---------- */

  const REGION_SIZE = { Small: [28, 20], Medium: [32, 23], Large: [36, 25], Huge: [40, 26] };
  const bearing = (ax, ay, bx, by) => {
    const dx = bx - ax, dy = by - ay;
    const ns = dy < -2 ? 'north' : dy > 2 ? 'south' : '';
    const ew = dx < -2 ? 'west' : dx > 2 ? 'east' : '';
    return ns && ew ? ns + '-' + ew : ns || ew || 'close by';
  };

  function reachable(grid, sx, sy) {
    const h = grid.length, w = grid[0].length;
    const seen = new Set([sx + ',' + sy]);
    const q = [[sx, sy]];
    for (let i = 0; i < q.length; i++) {
      const [x, y] = q[i];
      for (let dy = -1; dy <= 1; dy++) {
        for (let dx = -1; dx <= 1; dx++) {
          const nx = x + dx, ny = y + dy, k = nx + ',' + ny;
          if (nx < 0 || ny < 0 || nx >= w || ny >= h || seen.has(k) || grid[ny][nx] === '^' || grid[ny][nx] === '~') continue;
          seen.add(k);
          q.push([nx, ny]);
        }
      }
    }
    return seen;
  }

  function buildRegion(ctx, mapId) {
    const { wrng, size, theme, L, hubName, seed, rng } = ctx;
    const [w, h] = REGION_SIZE[size];
    const hx = (w >> 1) + int(wrng, -3, 3), hy = 3;
    const sites = [['C', hx, hy]];
    const taken = [[hx, hy], [hx, h - 3]];
    const free = () => {
      for (let i = 0; i < 300; i++) {
        const x = int(wrng, 3, w - 4), y = int(wrng, 4, h - 4);
        const gap = i < 200 ? 6 : 3;
        if (taken.every(([tx, ty]) => Math.max(Math.abs(tx - x), Math.abs(ty - y)) >= gap)) { taken.push([x, y]); return [x, y]; }
      }
      const spot = [int(wrng, 3, w - 4), int(wrng, 4, h - 4)];
      taken.push(spot);
      return spot;
    };
    const lairCount = size === 'Small' ? 2 : size === 'Medium' ? 3 : size === 'Large' ? 3 : 4;
    const lairs = ['A', 'B', 'E', 'F'].slice(0, lairCount);
    const shrine = free(), healer = free();
    sites.push(['S', ...shrine], ['H', ...healer]);
    for (const ch of lairs) sites.push([ch, ...free()]);
    let hamlet = null;
    if (size !== 'Small') { hamlet = free(); sites.push(['V', ...hamlet]); }
    sites.push(['R', hx, h - 3]);

    const biome = THEMES[theme].biome === '^' ? 'n' : THEMES[theme].biome;
    const ops = [];
    for (let i = 0; i < 4 + lairCount; i++) {
      const ch = i < 3 ? biome : pick(wrng, ['T', 'n', '%', 'T', 'n']);
      ops.push(['blob', ch, int(wrng, 2, w - 3), int(wrng, 3, h - 3), int(wrng, 3, 7), int(wrng, 2, 5)]);
    }
    const ry = int(wrng, Math.floor(h * 0.4), Math.floor(h * 0.6));
    ops.push(['river', [[0, ry + int(wrng, -2, 2)], [w >> 2, ry + int(wrng, -2, 2)], [w >> 1, ry + int(wrng, -2, 2)], [(3 * w) >> 2, ry + int(wrng, -2, 2)], [w - 1, ry + int(wrng, -2, 2)]]]);
    ops.push(['road', [[hx, hy], [hx + int(wrng, -4, 4), ry], [hx, h - 3]]]);
    if (hamlet) ops.push(['road', [[hx, hy], hamlet]]);
    ops.push(['road', [[hx, hy], shrine]]);
    ops.push(['border', 2]);
    for (const s of sites) ops.push(['site', ...s]);
    let grid = paintRegion(w, h, seed + 15485863, ops);
    for (const [, x, y] of sites) {
      if (reachable(grid, hx, hy).has(x + ',' + y)) continue;
      const fix = paintRegion(w, h, seed, [['road', [[hx, hy], [x, y]]]]);
      grid = grid.map((row, j) => [...row].map((c, i) => (fix[j][i] === '=' && !/[A-Z]/.test(c.replace('T', '')) ? (c === '~' || c === '+' ? '+' : '=') : c)).join(''));
    }

    const siteDefs = {
      C: { name: hubName, icon: 'town', home: true, enter: null },
      S: { name: 'Shrine of the ' + pick(wrng, ['Lamp', 'Open Hand', 'Quiet Spring', 'First Light']), icon: 'shrine', holy: { xp: Math.round(60 * L * 1.2) }, safe: true, text: 'A wayside shrine, swept and tended. It is safe to sleep here.' },
      H: { name: pick(wrng, ['Widow\u2019s', 'Bonesetter\u2019s', 'Herbwife\u2019s', 'Recluse\u2019s']) + ' Hut', icon: 'hut', heal: true, text: 'Smoke, drying herbs and a patient pair of hands.' },
      R: { name: 'South Road', icon: 'road', road: true, text: 'The road runs south to other lands. Arrange such journeys from town.' },
    };
    if (hamlet) siteDefs.V = { name: place(wrng), icon: 'hamlet', hamlet: true, text: 'A huddle of roofs where strangers are fed first and questioned second.' };
    const LAIR_NAMES = { A: ['Old Lair', 'den'], B: ['Broken Tower', 'tower'], E: ['Raider Camp', 'camp'], F: ['Sunken Ruin', 'ruin'] };
    for (const ch of lairs) {
      const [base, icon] = LAIR_NAMES[ch];
      const mons = group(rng, theme, budgetFor(L) * 0.9);
      const loot = Treasure.roll(rng, L, 'cache');
      siteDefs[ch] = { name: 'The ' + pick(rng, ['Ashen', 'Hollow', 'Black', 'Crooked', 'Silent', 'Weeping']) + ' ' + base.split(' ').pop(), icon, fight: { mons, text: 'Signs of ' + THEMES[theme].villain + ' are everywhere here.', gold: loot.gold, items: loot.items, after: 'The place has been cleared out.' } };
    }

    const roamers = themePool(theme).filter((id) => !stationary(MONSTERS[id]) && weight(MONSTERS[id]) <= budgetFor(L) * 0.55);
    const general = fitting('bandits', budgetFor(L) / 10, budgetFor(L) * 0.45).concat(fitting('beasts', budgetFor(L) / 10, budgetFor(L) * 0.45));
    const roam = (rg, list, wgt, night) => {
      if (!list.length) return null;
      const id = pick(rg, list);
      const n = Rules.clamp(Math.round((budgetFor(L) * 0.55) / weight(MONSTERS[id])), 1, 8);
      const e = [wgt, id, n <= 1 ? 1 : '1d' + Math.min(6, n) + (n > 6 ? '+' + (n - 6) : '')];
      if (night) e.push('night');
      return e;
    };
    const enc = {};
    for (const ch of ['.', '=', 'T', 'n', '%']) {
      const list = [];
      list.push(roam(wrng, general, 2));
      list.push(roam(wrng, roamers.length ? roamers : general, ch === '=' ? 1 : 3));
      list.push(roam(wrng, roamers.length ? roamers : general, 2, ch === '%' || ch === 'T'));
      if (ch === '.' || ch === '=') list.push([ch === '=' ? 4 : 1, 'merchant', 1], [ch === '=' ? 3 : 1, 'traveller', 1]);
      enc[ch] = list.filter(Boolean);
    }
    const rumors = [
      'They say the shrine lies ' + bearing(hx, hy, shrine[0], shrine[1]) + ' of town.',
      'A healer keeps to herself ' + bearing(hx, hy, healer[0], healer[1]) + ' of here.',
    ];
    for (const ch of lairs) {
      const s = sites.find((x) => x[0] === ch);
      rumors.push('Keep an eye out ' + bearing(hx, hy, s[1], s[2]) + ': ' + siteDefs[ch].name + ' is not empty.');
    }
    return { map: { name: hubName + ' Country', overland: true, grid, sites: siteDefs, start: { x: hx, y: hy + 1, dir: 2 }, enc, encRate: 0.75, rumors }, home: [hx, hy], mapId };
  }

  /* ---------- hub ---------- */

  function buildHub(village, name, floorId, floorStart, regionId, regionStart) {
    const src = MAPS[village ? 'thornwick' : 'cold_town'];
    const stairKey = Object.keys(src.stairs)[0];
    const locs = village ? { 1: 'inn', 2: 'store', 3: 'temple', 4: 'hall', 5: 'training' }
      : { 1: 'inn', 2: 'armory', 3: 'tavern', 4: 'apothecary', 5: 'temple', 6: 'hall', 7: 'training' };
    return {
      name, wall: 'town', floor: 'cobble', outdoor: true, safe: true, grid: src.grid.slice(), start: Object.assign({}, src.start), locs,
      stairs: { [stairKey]: { to: floorId, x: floorStart.x, y: floorStart.y, dir: floorStart.dir } },
      exit: { to: regionId, x: regionStart.x, y: regionStart.y, dir: regionStart.dir }, ev: {},
    };
  }

  /* ---------- one adventure ---------- */

  function faceOpen(g, x, y) {
    for (const d of [1, 2, 3, 0]) { const [dx, dy] = DIRS[d]; if (g[y + dy][x + dx] === '.') return { x: x + dx, y: y + dy, dir: d }; }
    return { x, y, dir: 1 };
  }

  function build(t, i) {
    const id = 'adv' + t + '_' + i;
    const code = 'T' + t + '-' + String(i).padStart(2, '0');
    const themeKey = TIER_THEMES[t - 1][i - 1];
    const theme = THEMES[themeKey];
    const seed = 7919 * t + 104729 * i + 31 * themeKey.length;
    const rng = Dice.seeded(seed), wrng = Dice.seeded(seed + 15485863), srng = Dice.seeded(seed + 32452843);
    const [size, floors, length] = sizeOf(i);
    const L = FLOOR_LEVEL[t - 1];
    const span = floors === 1 ? 1 : floors === 2 ? 2 : 3;

    let hubName = place(rng);
    let dungeon = place(rng) + ' ' + pick(rng, theme.nouns);
    let boss = villain(rng);
    let title = pick(rng, [boss + ' the ' + pick(rng, theme.epithets), 'The ' + pick(rng, theme.nouns) + ' of ' + boss, boss + '\u2019s ' + pick(rng, theme.nouns)]);
    /* two fixed reference fixtures */
    if (id === 'adv1_1') { hubName = 'Crowstead'; boss = 'Othys'; title = 'Othys the Many-Legged'; }
    if (id === 'adv5_10') { hubName = 'Greycross'; boss = 'Zuloon'; title = 'The Crypt of Zuloon'; dungeon = 'Crypt of Zuloon'; }
    const giver = pick(rng, GIVERS);
    const village = t === 1 && size === 'Small';
    const names = {
      town: hubName, inn: pick(rng, INNS), armory: pick(rng, ARMS), store: pick(rng, ARMS), apothecary: pick(rng, APOTH), tavern: pick(rng, TAVERNS),
      temple: pick(rng, TEMPLES), hall: village ? 'The Moot House' : hubName + ' Hall', training: 'The Practice Yard', giver, trainer: pick(rng, TRAINERS),
    };

    const hubId = id + '_town', regionId = id + '_wild';
    const floorIds = [];
    for (let f = 1; f <= floors; f++) floorIds.push(id + '_l' + f);
    const deedFloors = size === 'Huge' ? [2, 3, 4, 5] : floorIds.map((_, k) => k + 1);
    const sideFloors = size === 'Huge' ? [1, 4] : [int(rng, 1, floors)];
    const quests = [], sideIds = [];
    const foes = new Set();
    const carved = [];

    for (let f = 1; f <= floors; f++) {
      const floor = carveFloor(rng);
      const entry = floor.rooms[int(rng, 0, floor.rooms.length - 1)];
      const dist = bfs(floor.g, entry.cx, entry.cy);
      const ordered = floor.rooms.filter((r) => r !== entry).sort((a, b) => dist[a.cy][a.cx] - dist[b.cy][b.cx] || a.x - b.x || a.y - b.y);
      const taken = new Set();
      const up = cellIn(rng, floor, entry, taken);
      floor.g[up[1]][up[0]] = '<';
      const arriveUp = faceOpen(floor.g, up[0], up[1]);
      taken.add(arriveUp.x + ',' + arriveUp.y);
      let down = null, arriveDown = null;
      if (f < floors) {
        down = cellIn(rng, floor, ordered[ordered.length - 1], taken);
        floor.g[down[1]][down[0]] = '>';
        arriveDown = faceOpen(floor.g, down[0], down[1]);
        taken.add(arriveDown.x + ',' + arriveDown.y);
      }
      carved.push({ floor, entry, ordered, taken, up, arriveUp, down, arriveDown });
    }

    for (let f = 1; f <= floors; f++) {
      const c = carved[f - 1];
      const { floor, ordered, taken } = c;
      const lvl = L + Math.floor((f - 1) * span / Math.max(1, floors - 1 || 1));
      const budget = budgetFor(floors === 1 ? L + 0.5 : lvl);
      const ev = {};
      let letter = 0;
      const nextLetter = () => 'abcdefghijklmnopqrstuvwxyz'[letter++];
      const put = (cell, def) => {
        const ch = nextLetter();
        floor.g[cell[1]][cell[0]] = ch;
        ev[ch] = def;
        return ch;
      };
      const isDeed = deedFloors.includes(f);
      const final = f === floors;
      const bossRoom = ordered[ordered.length - (final ? 1 : 2)] || ordered[ordered.length - 1];
      const others = ordered.filter((r) => r !== bossRoom);

      /* named leader and guards in a distant room */
      let bossLetter = null;
      if (isDeed) {
        const k = deedFloors.indexOf(f);
        const questId = 'q_' + id + '_' + 'abcd'[k];
        const leaderId = id + '_boss' + (k + 1);
        const leaderName = final ? (title.startsWith(boss) && title.includes(' the ') ? title : boss) : villain(rng) + ' the ' + pick(rng, ['Warden', 'Fist', 'Seneschal', 'Keeper', 'Hand', 'Fang']);
        const lore = final ? 'The master of the ' + dungeon + '.' : 'One of ' + boss + '\u2019s lieutenants.';
        const baseId = makeLeader(rng, leaderId, themeKey, budget * (final ? 1.25 : 1), leaderName, lore);
        foes.add(baseId);
        const guards = group(rng, themeKey, budget * (final ? 0.75 : 0.6));
        guards.forEach(([g]) => foes.add(g));
        const cell = cellIn(rng, floor, bossRoom, taken);
        const hoard = Treasure.roll(rng, lvl, 'hoard');
        bossLetter = put(cell, {
          type: 'enc', mons: [[leaderId, 1]].concat(guards), quest: questId, gold: Math.round(hoard.gold * 0.2 / 5) * 5,
          text: final ? leaderName + ' rises to meet you. "So the town has found some courage."' : leaderName + ' bars the way with a sneer.',
        });
        const chestCell = cellIn(rng, floor, bossRoom, taken);
        if (chestCell) put(chestCell, { type: 'chest', guard: bossLetter, text: leaderName + '\u2019s hoard.', gold: hoard.gold, items: hoard.items, trap: rng() < 0.3 ? pick(rng, ['needle', 'gas', 'darts']) : undefined });
        quests.push(questId);
        const gold = Math.round(40 * Math.pow(L, 1.5) * (2 + k) / 10) * 10;
        const xp = Math.round((250 * Math.pow(L, 1.6) + 450) * (1 + k * 0.4) / 50) * 50;
        addQuest(questId, {
          name: final ? title : 'The ' + leaderName.split(' the ').pop() + ' of Level ' + f,
          lead: giver, gold, xp,
          goal: 'Defeat ' + leaderName + ' on level ' + f + ' of the ' + dungeon + '.',
          offer: final ? '"' + boss + ' is the root of it. Go to the bottom of the ' + dungeon + ' and finish this."' : '"Before you can reach ' + boss + ', ' + leaderName + ' must fall. Level ' + f + '."',
          done: final ? '"It is finished. ' + hubName + ' will not forget you."' : '"One fewer of them. There is more work below."',
        });
      }

      /* regular set fights */
      const fights = int(rng, 3, 4);
      const rooms = shuffle(rng, others);
      let made = 0;
      const fightLetters = [];
      for (const room of rooms) {
        if (made >= fights) break;
        const cell = cellIn(rng, floor, room, taken);
        if (!cell) continue;
        const mons = group(rng, themeKey, budget);
        mons.forEach(([g]) => foes.add(g));
        fightLetters.push([put(cell, { type: 'enc', mons, gold: Math.round(Treasure.roll(rng, lvl, 'chest').gold * 0.4), text: pick(rng, theme.rooms) }), room]);
        made++;
      }
      /* guarded chest */
      if (fightLetters.length) {
        const [g, room] = pick(rng, fightLetters);
        const cell = cellIn(rng, floor, room, taken);
        const loot = Treasure.roll(rng, lvl, 'cache');
        if (cell) put(cell, { type: 'chest', guard: g, text: 'A chest the creatures were keeping.', gold: loot.gold, items: loot.items, trap: rng() < 0.35 ? pick(rng, ['needle', 'gas', 'darts', 'blade']) : undefined });
      }
      /* open chest */
      {
        const room = pick(rng, others);
        const cell = cellIn(rng, floor, room, taken);
        const loot = Treasure.roll(rng, lvl, 'chest');
        if (cell) put(cell, { type: 'chest', text: 'A forgotten coffer.', gold: loot.gold, items: loot.items });
      }
      /* retrieval item, always reachable without finding a secret door */
      if (sideFloors.includes(f)) {
        const n = sideFloors.indexOf(f) + 1;
        const relic = pick(rng, ['Seal', 'Chalice', 'Locket', 'Charter', 'Idol', 'Horn', 'Circlet', 'Lantern', 'Ledger', 'Banner']);
        const owner = pick(rng, ['the Founder', hubName, 'Saint ' + villain(rng), 'the Lost Company', 'the Old Magistrate']);
        const itemId = 'relic_' + id + '_' + n;
        quest(itemId, relic + ' of ' + owner, 'Taken into the ' + dungeon + '.');
        const sq = 's_' + id + '_' + n;
        sideIds.push(sq);
        let cell = null;
        for (const room of shuffle(rng, others)) { cell = cellIn(rng, floor, room, taken); if (cell) break; }
        if (!cell) cell = cellIn(rng, floor, c.entry, taken);
        put(cell, { type: 'chest', quest: sq, text: 'A carefully wrapped bundle.', gold: Math.round(Treasure.roll(rng, lvl, 'chest').gold * 0.5), items: [itemId] });
        addQuest(sq, {
          name: 'The ' + relic + ' of ' + owner, lead: giver, side: true, needItem: itemId,
          goal: 'Recover the ' + relic + ' of ' + owner + ' from level ' + f + ' of the ' + dungeon + '.',
          offer: '"Something of ours went down there with them: the ' + relic + ' of ' + owner + '. I would have it back."',
          done: '"I did not think to hold it again."',
          gold: Math.round(40 * Math.pow(L, 1.5) * 1.5 / 10) * 10, xp: Math.round((200 * Math.pow(L, 1.6) + 300) / 50) * 50,
        });
      }
      /* secrets and traps */
      const secrets = addSecrets(srng, floor);
      const alcove = secrets.find((s) => !s.passage);
      if (alcove) {
        const loot = Treasure.roll(rng, lvl, 'cache');
        put([alcove.x, alcove.y], { type: 'chest', text: 'A cache hidden behind the false wall.', gold: loot.gold, items: loot.items });
      }
      const avoid = [c.up, [c.arriveUp.x, c.arriveUp.y]];
      if (c.down) avoid.push(c.down, [c.arriveDown.x, c.arriveDown.y]);
      for (const s of secrets) avoid.push([s.sx, s.sy]);
      const traps = addTraps(srng, floor, avoid);

      const light = group(rng, themeKey, budget * 0.55);
      const light2 = group(rng, themeKey, budget * 0.45);
      const asDice = (mons) => mons.slice(0, 1).map(([mid, n]) => [mid, n > 1 ? '1d' + Math.min(n, 6) : 1]);

      const stairs = {};
      const prevDown = f > 1 ? carved[f - 2].arriveDown : null;
      stairs[c.up[0] + ',' + c.up[1]] = f === 1 ? { to: hubId } : { to: floorIds[f - 2], x: prevDown.x, y: prevDown.y, dir: prevDown.dir };
      if (c.down) {
        const below = carved[f].arriveUp;
        stairs[c.down[0] + ',' + c.down[1]] = { to: floorIds[f], x: below.x, y: below.y, dir: below.dir };
      }
      MAPS[floorIds[f - 1]] = {
        name: dungeon + (floors > 1 ? ' \u2014 Level ' + f : ''), wall: theme.wall, floor: theme.floor, ceil: theme.ceil, height: theme.height,
        grid: floor.g.map((r) => r.join('')), start: c.arriveUp, stairs, ev, traps,
        wander: { chance: 0.022, table: [[2, asDice(light)], [1, asDice(light2)]] },
      };
    }

    /* region and hub */
    const region = buildRegion({ rng, wrng, size, theme: themeKey, L, hubName, seed }, regionId);
    const src = MAPS[village ? 'thornwick' : 'cold_town'];
    const [stairX, stairY] = Object.keys(src.stairs)[0].split(',').map(Number);
    MAPS[hubId] = buildHub(village, hubName, floorIds[0], carved[0].arriveUp, regionId, region.map.start);
    const up = carved[0].up;
    MAPS[floorIds[0]].stairs[up[0] + ',' + up[1]] = { to: hubId, x: stairX, y: stairY + (village ? 2 : 1), dir: 2 };
    region.map.sites.C.enter = { to: hubId, x: src.start.x, y: src.start.y, dir: 0 };
    MAPS[regionId] = region.map;

    /* rumors informed by the actual foes */
    const rumors = ['"' + boss + ' keeps to the lowest part of the ' + dungeon + '."'];
    const list = [...foes].map((f) => MONSTERS[f]);
    if (list.some((m) => m.sp.needs === 'magic')) rumors.push('"Some of what is down there laughs at plain steel. Carry something enchanted."');
    if (list.some((m) => m.sp.needs === 'silver')) rumors.push('"Silver. Do not go without something silvered."');
    if (list.some((m) => m.tags.includes('troll'))) rumors.push('"Trolls knit themselves back together. Burn them."');
    if (list.some((m) => m.sp.poison)) rumors.push('"Buy antivenom. The bites fester a quarter hour later."');
    if (list.some((m) => m.sp.paralyze)) rumors.push('"Their touch locks your limbs. Keep your elves in front."');
    if (list.some((m) => m.sp.drain)) rumors.push('"Old soldiers came back having forgotten their trade. Mind the draining dead."');
    if (list.some((m) => m.sp.breath)) rumors.push('"Do not bunch up in front of anything that takes a deep breath."');
    if (list.some((m) => m.caster)) rumors.push('"Strike their spell-workers early. A wounded caster cannot finish a spell."');
    rumors.push('"The walls in the ' + dungeon + ' are not all what they seem."');

    addModule({
      id, code, name: title, lvl: L, levels: [L, L + span], diff: size === 'Small' ? (t === 1 ? 1 : 2) : size === 'Medium' ? 2 : size === 'Large' ? 3 : 4,
      size, length, hub: hubId, maps: [hubId, ...floorIds, regionId], gold: Math.round(40 * Math.pow(L, 1.5) / 10) * 10,
      next: i < 10 ? 'adv' + t + '_' + (i + 1) : t < 5 ? 'adv' + (t + 1) + '_1' : null,
      quests, side: sideIds, final: quests[quests.length - 1], names, rumors,
      blurb: hubName + ' is troubled by ' + theme.villain + ' out of the ' + dungeon + '.',
      intro: 'The road brings the company to ' + hubName + '. ' + giver + ' has a tale about ' + theme.villain + ', the ' + dungeon + ' and someone called ' + boss + '.',
      hint: 'Call on ' + giver + ' at ' + names.hall + ' before going down.',
      victory: boss + ' is no more. ' + hubName + ' rings every bell it owns.',
      lose: 'The ' + dungeon + ' swallows the company. ' + hubName + ' waits in vain.',
      shops: { armory: 'band' + t + '_armory', apothecary: 'band' + t + '_apothecary', store: 'band' + t + '_store' },
      generated: true, tier: t, theme: themeKey,
    });
  }

  /* ---------- level-band shops ---------- */

  function buildShops() {
    for (let t = 1; t <= 5; t++) {
      const max = t - 1;
      const eligible = (cat, recentOnly) => LOOT[cat].filter((e) => e.tier <= max && (!recentOnly || e.tier >= max - 1) && e.w >= 4).map((e) => e.id);
      const armory = SHOPS.armory.concat(eligible('armor', true), eligible('swords', true), eligible('weapons', true), eligible('rings'), eligible('misc'));
      const topSpell = [1, 3, 5, 7, 9][t - 1];
      const scrolls = Object.keys(SPELLS).filter((id) => SPELLS[id].l <= topSpell && SPELLS[id].l > topSpell - 4 && (!SPELLS[id].explore || id === 'knock') && !SPELLS[id].corpse).map((id) => 'scroll:' + id);
      if (t >= 3) scrolls.push('scroll:raiseDead');
      const potions = ['potHealing', 'antivenom'].concat(LOOT.potions.filter((e) => e.tier <= Math.max(1, max) && e.w >= 4).map((e) => e.id));
      const wards = LOOT.scrolls.filter((e) => ITEMS[e.id] && e.tier <= Math.max(1, max)).map((e) => e.id);
      const devices = LOOT.devices.filter((e) => e.tier <= max && e.w >= 4).map((e) => e.id + '#' + Math.round((ITEMS[e.id].fill[0] + ITEMS[e.id].fill[1]) / 2));
      SHOPS['band' + t + '_armory'] = [...new Set(armory)];
      SHOPS['band' + t + '_apothecary'] = [...new Set(potions.concat(wards, scrolls, devices))];
      SHOPS['band' + t + '_store'] = [...new Set(SHOPS.store.concat(eligible('armor', true), eligible('swords', true)))];
    }
  }

  function buildAll() {
    BASE_IDS = Object.keys(MONSTERS);
    buildShops();
    for (const id of ['coldharrow', 'ravenmoor']) MODULES[id].shops = { armory: 'band2_armory', apothecary: 'band2_apothecary' };
    CAMPAIGNS.push({ id: 'saga', name: 'Emberwild Saga', modules: CAMPAIGN.order.slice() });
    for (let t = 1; t <= 5; t++) {
      const ids = [];
      for (let i = 1; i <= 10; i++) { build(t, i); ids.push('adv' + t + '_' + i); }
      CAMPAIGNS.push({ id: 't' + t, name: 'Levels ' + FLOOR_LEVEL[t - 1] + '\u2013' + (FLOOR_LEVEL[t - 1] + 3), modules: ids });
    }
  }

  buildAll();
  return { weight, budgetFor, THEMES, reachable };
})();
