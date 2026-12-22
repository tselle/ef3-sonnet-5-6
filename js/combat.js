'use strict';
/* Tactical combat on a 14x10 isometric board. Combat.start(spec) resolves to
 * {result: 'win'|'lose'|'fled', xp, left}. A battle is never serialized. */

const Combat = (() => {
  const GW = 14, GH = 10, HW = 36, HH = 18, FT = 8.6;
  const el = (...a) => UI.el(...a);

  let B = null;          // the battle in progress
  let canvas = null, ctx = null, ground = null, raf = 0;
  let speed = 1;         // animation speed; tests may set 0

  /* ---------- arenas ---------- */

  const ARENAS = {
    plains: { ground: ['#4a5a2e', '#52622f'], props: ['rock', 'brush'], n: 7 },
    road: { ground: ['#6a5a40', '#72634a'], props: ['rock', 'brush'], n: 6 },
    forest: { ground: ['#34452a', '#3c4c2c'], props: ['tree', 'tree', 'brush'], n: 11 },
    hills: { ground: ['#5c5a3a', '#666040'], props: ['rock', 'rock', 'brush'], n: 9 },
    swamp: { ground: ['#35402c', '#3a4634'], props: ['reeds', 'reeds', 'water', 'tree'], n: 11 },
    street: { ground: ['#4e4a44', '#57524b'], props: ['barrel', 'crate', 'cart'], n: 7 },
    cellar: { ground: ['#453a30', '#4c4034'], props: ['barrel', 'crate', 'pillar'], n: 8 },
    dungeon: { ground: ['#3e3b36', '#46423b'], props: ['pillar', 'rubble', 'crate'], n: 7 },
    cave: { ground: ['#40382f', '#484035'], props: ['rock', 'stalagmite', 'rubble'], n: 9 },
    barrow: { ground: ['#38342a', '#403b30'], props: ['cairn', 'rubble', 'sarcophagus'], n: 7 },
    crypt: { ground: ['#33353a', '#3a3d42'], props: ['sarcophagus', 'pillar', 'rubble'], n: 8 },
    keep: { ground: ['#3c3e44', '#44464c'], props: ['pillar', 'table', 'crate'], n: 8 },
    pit: { ground: ['#332a26', '#3b302a'], props: ['rock', 'water', 'stalagmite'], n: 9 },
    sanctum: { ground: ['#2e2a38', '#36313f'], props: ['pillar', 'altar', 'pillar'], n: 8 },
  };
  /* props that stop arrows and sight; the rest are low or passable */
  const TALL = new Set(['tree', 'rock', 'pillar', 'stalagmite', 'cairn', 'crate', 'cart']);
  const SOFT = new Set(['brush', 'reeds']);

  /* ---------- small helpers ---------- */

  const key = (x, y) => x + ',' + y;
  const inside = (x, y) => x >= 0 && y >= 0 && x < GW && y < GH;
  const adjacent = (a, b) => Math.max(Math.abs(a.x - b.x), Math.abs(a.y - b.y)) === 1;
  const gridDist = (a, b) => Math.max(Math.abs(a.x - b.x), Math.abs(a.y - b.y));
  const euclid = (ax, ay, bx, by) => Math.hypot(ax - bx, ay - by);
  const log = (t, c) => UI.log(t, c);
  /* Deaths and falls are announced after the line describing the blow that caused them. */
  const logAfter = (t, c) => queueMicrotask(() => log(t, c));
  const wait = (ms) => (speed ? new Promise((r) => setTimeout(r, ms * speed * (B && B.auto ? 0.45 : 1))) : Promise.resolve());

  const present = (u) => !u.dead && !u.fled;
  const standing = (u) => present(u) && u.hp > 0;
  const helpless = (u) => u.fx.asleep > 0 || u.fx.held > 0 || u.fx.paralyzed > 0 || u.fx.stun > 0 || u.fx.web > 0 || u.hp <= 0;
  const canAct = (u) => standing(u) && !(u.fx.asleep > 0 || u.fx.held > 0 || u.fx.paralyzed > 0 || u.fx.stun > 0 || u.fx.web > 0 || u.fx.nausea > 0);
  const foesOf = (u) => B.units.filter((o) => o.side !== u.side && standing(o));
  const alliesOf = (u) => B.units.filter((o) => o.side === u.side && present(o));
  const unitAt = (x, y, includeDown) => B.units.find((u) => u.x === x && u.y === y && present(u) && (includeDown || u.hp > 0));
  const occupied = (x, y, except) => B.units.some((u) => u !== except && u.x === x && u.y === y && present(u));
  const blocked = (x, y) => !inside(x, y) || (B.props.has(key(x, y)) && !SOFT.has(B.props.get(key(x, y))));
  const hidden = (u) => u.fx.invis > 0 || u.fx.hidden > 0;
  const tagsOf = (u) => (u.side === 'mon' ? u.def.tags : ['human', 'humanoid']);
  const has = (u, tag) => tagsOf(u).includes(tag);
  const spOf = (u) => (u.side === 'mon' ? u.def.sp : {});
  const gearOf = (u) => (u.side === 'pc' ? Gear.fx(u.pc) : {});
  const isEvil = (u) => (u.side === 'mon' ? has(u, 'evil') : /E$/.test(u.pc.align));
  const hdOf = (u) => (u.side === 'mon' ? u.def.hd : u.pc.lvl);
  const clOf = (u) => (u.side === 'pc' ? Rules.casterLevel(u.pc) : u.def.caster ? u.def.caster.level : Math.ceil(u.def.hd));

  /* Clear line between squares: tall props and nothing else block it. */
  function los(ax, ay, bx, by) {
    const steps = Math.max(Math.abs(bx - ax), Math.abs(by - ay)) * 2;
    for (let i = 1; i < steps; i++) {
      const x = Math.round(ax + ((bx - ax) * i) / steps), y = Math.round(ay + ((by - ay) * i) / steps);
      if ((x === ax && y === ay) || (x === bx && y === by)) continue;
      const p = B.props.get(key(x, y));
      if (p && TALL.has(p)) return false;
    }
    return true;
  }

  /* ---------- movement ---------- */

  function budgetOf(u) {
    let mv = u.side === 'pc' ? Rules.derive(u.pc).mv : u.def.mv;
    let b = 2 * Math.ceil(mv / 2);
    if (u.fx.haste > 0) b *= 2;
    if (u.fx.slow > 0 && !u.fx.freeAction) b = Math.floor(b / 2);
    return b;
  }

  /* Weighted flood over eight neighbors. Cost 2 straight, 3 diagonal, no
   * cutting corners. Returns Map key -> {x, y, cost, prev}. */
  function reach(u, budget) {
    const out = new Map([[key(u.x, u.y), { x: u.x, y: u.y, cost: 0, prev: null }]]);
    const open = [out.get(key(u.x, u.y))];
    while (open.length) {
      let bi = 0;
      for (let i = 1; i < open.length; i++) if (open[i].cost < open[bi].cost) bi = i;
      const cur = open.splice(bi, 1)[0];
      for (let dy = -1; dy <= 1; dy++) {
        for (let dx = -1; dx <= 1; dx++) {
          if (!dx && !dy) continue;
          const x = cur.x + dx, y = cur.y + dy;
          if (blocked(x, y) || occupied(x, y, u)) continue;
          if (dx && dy && (blocked(cur.x + dx, cur.y) || blocked(cur.x, cur.y + dy))) continue;
          let step = dx && dy ? 3 : 2;
          if (B.props.has(key(x, y)) || B.clouds.some((c) => c.type === 'web' && c.tiles.has(key(x, y)))) step *= 2;
          const cost = cur.cost + step;
          const k = key(x, y);
          if (cost > budget || (out.has(k) && out.get(k).cost <= cost)) continue;
          const node = { x, y, cost, prev: cur };
          out.set(k, node);
          open.push(node);
        }
      }
    }
    return out;
  }

  const pathTo = (node) => { const p = []; for (let n = node; n && n.prev; n = n.prev) p.unshift(n); return p; };

  /* Walk a path one square at a time. Leaving a foe's reach draws a blow. */
  async function walk(u, path) {
    for (const node of path) {
      if (!standing(u) || !canAct(u)) return;
      if (!hidden(u)) {
        for (const t of foesOf(u)) {
          if (!canAct(t) || !adjacent(t, u) || t.fx.fear > 0 || B.moverHits.has(t.uid)) continue;
          if (gridDist(t, node) <= 1) continue;
          B.moverHits.add(t.uid);
          log(t.name + ' strikes at ' + u.name + ' as they break away!', 'dim');
          await meleeAttack(t, u, { bonus: 2, free: true });
          if (!standing(u) || !canAct(u)) return;
        }
      }
      if (occupied(node.x, node.y, u)) return;
      const from = { x: u.x, y: u.y };
      u.x = node.x; u.y = node.y;
      u.anim = { type: 'move', from, t0: performance.now(), dur: 110 * speed };
      u.flip = node.x - node.y < from.x - from.y;
      await wait(110);
      enterClouds(u);
    }
  }

  /* ---------- saves and damage ---------- */

  function save(u, kind, opts) {
    opts = opts || {};
    let bonus = opts.bonus || 0;
    if (u.fx.prayer > 0) bonus += 1;
    if (u.fx.prayerMinus > 0) bonus -= 1;
    if (u.fx.protEvil > 0 && opts.evil) bonus += 2;
    if (u.fx.invuln > 0) bonus += 2;
    if (u.fx.resist > 0 && (opts.fire || opts.cold)) bonus += 3;
    if (u.side === 'pc') return Rules.rollSave(u.pc, kind, Object.assign({}, opts, { bonus })).ok;
    const sp = u.def.sp;
    if (sp.magicRes && opts.magic && Dice.d(100) <= sp.magicRes) return true;
    const target = Rules.baseSaves('W', Math.max(1, Math.ceil(u.def.hd)))[kind];
    const r = Dice.d(20);
    return r === 20 || (r !== 1 && r + bonus >= target);
  }

  /* Magic resistance can stop a spell outright. */
  function resisted(u) {
    const r = u.side === 'mon' ? u.def.sp.magicRes : gearOf(u).magicRes;
    if (r && Dice.d(100) <= r) { log(u.name + ' resists the magic.', 'dim'); float(u, 'resist', '#b8a0e0'); return true; }
    return false;
  }

  function float(u, text, color) {
    B.floats.push({ x: u.x, y: u.y, text, color: color || '#fff', t0: performance.now() });
  }

  /* o: {type, blow, magicWeapon} -> damage actually taken */
  function hurt(u, amount, o) {
    o = o || {};
    if (!present(u) || amount <= 0) return 0;
    const type = o.type;
    if (o.blow && u.fx.stoneskin > 0) {
      u.fx.stoneskin--;
      log(u.name + '\u2019s stone skin turns the blow.', 'spell');
      float(u, 'skin', '#c8c8c8');
      return 0;
    }
    const resists = spOf(u).resist || [];
    const g = gearOf(u);
    if (type && (resists.includes(type) || (type === 'fire' && (g.fireRes || u.fx.fireRes > 0 || u.fx.resist > 0)) || (type === 'cold' && (g.coldRes || u.fx.coldRes > 0 || u.fx.resist > 0)))) amount = Math.floor(amount / 2);
    if (amount <= 0) return 0;
    const dealt = amount;
    if (u.tempHp > 0) {
      const soak = Math.min(u.tempHp, amount);
      u.tempHp -= soak; amount -= soak;
    }
    u.hitThisRound = true;
    if (u.fx.asleep > 0) { delete u.fx.asleep; log(u.name + ' wakes.', 'dim'); }
    if (type === 'fire' || type === 'acid') u.burned = true;
    float(u, String(dealt), u.side === 'pc' ? '#ff7a6a' : '#ffe27a');
    u.anim = { type: 'hit', t0: performance.now(), dur: 180 * speed };
    if (u.side === 'pc') {
      const was = u.pc.hp;
      Rules.damage(u.pc, amount);
      if (u.pc.dead) slay(u);
      else if (was > 0 && u.pc.hp <= 0) { u.stable = false; u.fx = {}; logAfter(u.name + ' falls!', 'bad'); checkLeaderLoss(u); } else if (was <= 0) u.stable = false;
    } else {
      u.hp -= amount;
      if (u.hp <= 0) {
        if (u.def.sp.regen >= 3 && !u.burned && u.hp > -u.maxhp) { u.fx = {}; u.hp = Math.min(0, u.hp); logAfter(u.name + ' goes down \u2014 but the wounds are closing.', 'dim'); }
        else slay(u);
      }
    }
    return dealt;
  }

  function slay(u, how) {
    if (u.dead) return;
    u.dead = true;
    u.fx = {};
    if (u.side === 'pc') {
      Rules.kill(u.pc);
      logAfter(u.name + (how ? ' ' + how : ' is slain!'), 'bad');
    } else {
      u.hp = Math.min(0, u.hp);
      logAfter(u.name + (how ? ' ' + how : has(u, 'undead') ? ' is destroyed.' : ' dies.'), 'good');
      B.slain.push(u);
      Bestiary.slain(u.def.id);
    }
    B.corpses.push({ x: u.x, y: u.y, fig: u.fig, side: u.side });
    checkLeaderLoss(u);
  }

  /* ---------- to-hit ---------- */

  function armorClass(u, attacker, missile) {
    let ac = u.side === 'pc' ? Rules.derive(u.pc).ac : u.def.ac;
    if (u.side === 'mon' && u.fx.armorSpell > 0) ac = Math.min(ac, 6);
    if (u.fx.shield > 0) ac = Math.min(ac, missile ? 2 : 4);
    if (u.fx.vestment > 0) ac = Math.min(ac, 5);
    if (u.fx.invuln > 0) ac -= 2;
    if (u.fx.blind > 0) ac += 4;
    if (u.fx.haste > 0) ac -= 0;
    if (u.side === 'pc' && attacker && has(attacker, 'giantkin') && (u.pc.race === 'dwarf' || u.pc.race === 'gnome')) ac -= 4;
    return ac;
  }

  function hitMods(a, t, missile) {
    let m = 0;
    if (a.fx.bless > 0) m += 1;
    if (a.fx.prayer > 0) m += 1;
    if (a.fx.prayerMinus > 0) m -= 1;
    if (a.fx.aid > 0) m += 1;
    if (a.fx.heroism > 0) m += 2;
    if (a.fx.superheroism > 0) m += 4;
    if (a.fx.blind > 0) m -= 4;
    if (hidden(a)) m += 2;
    if (hidden(t)) m -= 4;
    if (t.fx.protEvil > 0 && isEvil(a)) m -= 2;
    if (a.side === 'mon' && B.wards.some((w) => has(a, w))) m -= 4;
    if (!missile && isEvil(a) && alliesOf(t).some((p) => p.side === 'pc' && p.pc.cls === 'P' && standing(p) && adjacent(p, a))) m -= 1;
    return m;
  }

  /* Returns {hit, total, need, nat}. */
  function toHit(a, t, thac0, mods, missile) {
    const need = thac0 - armorClass(t, a, missile);
    if (helpless(t) && !t.fx.web) return { hit: true, total: 20, need, nat: 0, auto: true };
    const nat = Dice.d(20);
    return { hit: nat === 20 || (nat !== 1 && nat + mods >= need), total: nat + mods, need, nat };
  }
  const vs = (r) => (r.auto ? ' (helpless)' : ' (' + r.total + ' vs ' + r.need + (r.nat === 20 ? ', natural 20' : r.nat === 1 ? ', natural 1' : '') + ')');

  const flanked = (a, t) => alliesOf(a).some((o) => o !== a && standing(o) && canAct(o) && o.x === 2 * t.x - a.x && o.y === 2 * t.y - a.y);

  /* Images swallow blows aimed at their owner. */
  function mirrored(t) {
    if (t.fx.images > 0 && Dice.d(t.fx.images + 1) > 1) {
      t.fx.images--;
      log('A mirror image of ' + t.name + ' shatters.', 'spell');
      float(t, 'image', '#c0c0ff');
      return true;
    }
    return false;
  }

  function lunge(a, t, missile) {
    a.flip = t.x - t.y < a.x - a.y;
    if (missile) B.missiles.push({ from: { x: a.x, y: a.y }, to: { x: t.x, y: t.y }, t0: performance.now(), dur: 200 * speed, color: missile === true ? '#e8d8a8' : missile });
    else a.anim = { type: 'lunge', to: { x: t.x, y: t.y }, t0: performance.now(), dur: 200 * speed };
  }

  function reveal(u) { delete u.fx.hidden; delete u.fx.invis; }

  /* One weapon attack by a character. o: {weapon, missile, offhand} */
  async function pcStrike(a, t, o) {
    if (!standing(a) || !present(t)) return;
    const pc = a.pc;
    const d = Rules.derive(pc);
    const w = o.offhand ? { name: 'off-hand blade', dmg: ['1d6', '1d6'], type: 'slash', magic: 0 } : o.missile ? d.missile : d.melee;
    const back = pc.cls === 'T' && !o.missile && (a.fx.hidden > 0 || flanked(a, t));
    const v = Rules.versus(pc, w, t.side === 'mon' ? t.def : { tags: ['humanoid'] }, !o.missile);
    let mods = (o.offhand ? d.str.hit : o.missile ? d.mHit : d.hit) + v.hit + hitMods(a, t, o.missile) + (back ? 4 : 0);
    if (o.missile) {
      const dist = gridDist(a, t);
      mods += dist <= d.missile.range[0] * 3 ? 0 : dist <= d.missile.range[1] * 3 ? -2 : -5;
    }
    lunge(a, t, o.missile ? true : false);
    await wait(200);
    const r = toHit(a, t, d.thac0, mods, o.missile);
    const wasHidden = hidden(a);
    reveal(a);
    if (!r.hit) { log(a.name + ' misses ' + t.name + vs(r) + '.'); float(t, 'miss', '#bbb'); return; }
    if (mirrored(t)) return;
    const needs = spOf(t).needs;
    if ((needs === 'magic' && !(w.magic > 0)) || (needs === 'silver' && !(w.silver || w.magic > 0))) {
      log(a.name + ' hits ' + t.name + ' to no effect with the ' + w.name.toLowerCase() + ' \u2014 ' + (needs === 'silver' ? 'silver or magic' : 'only magic') + ' will harm it.', 'bad');
      float(t, 'no effect', '#999');
      return;
    }
    const large = t.side === 'mon' && Rules.LARGE(t.def);
    let dice = Dice.roll(w.dmg[large ? 1 : 0]);
    let mult = 1;
    if (back) mult = Math.min(5, 2 + Math.floor((pc.lvl - 1) / 4));
    let dmg = dice * mult + (o.offhand ? d.str.dmg : o.missile ? d.mDmg : d.dmg) + v.dmg;
    if (a.fx.giant > 0 && !o.missile) dmg += 7;
    if (w.keen && r.nat >= 18) dmg += Dice.roll('2d6');
    dmg = Math.max(1, dmg);
    let note = '';
    if (spOf(t).skeletal && w.type !== 'blunt') { dmg = Math.max(1, Math.floor(dmg / 2)); note = ' \u2014 the edge slips between bones'; }
    if (w.flame) t.burned = true; /* set first: a flaming blow can finish a troll */
    const dealt = hurt(t, dmg, { blow: true });
    if (dealt) log(a.name + (back ? ' backstabs ' : o.missile ? ' shoots ' : ' hits ') + t.name + vs(r) + ': ' + dealt + ' damage' + note + '.', back ? 'good' : '');
    if (present(t) && standing(t)) {
      if (w.venom && !save(t, 0, { poison: true })) { const n = Dice.roll(w.venom); hurt(t, n, { type: 'poison' }); log('Venom sears ' + t.name + ' for ' + n + '.', 'spell'); }
      if (w.disrupt && has(t, 'undead') && !save(t, 0)) slay(t, 'is unmade by the mace!');
    }
    if (w.leech && dealt) Rules.heal(pc, Math.floor(dealt / 3));
    if (wasHidden && back) float(a, 'backstab', '#ffd060');
  }

  /* All of a monster's natural attacks against one target. */
  async function monsterStrike(a, t, atk, o) {
    if (!standing(a) || !present(t)) return;
    lunge(a, t, false);
    await wait(180);
    reveal(a);
    const r = toHit(a, t, a.def.thac0, hitMods(a, t, false) + (o.bonus || 0), false);
    if (!r.hit) { log(a.name + ' misses ' + t.name + vs(r) + '.', 'dim'); float(t, 'miss', '#bbb'); return; }
    if (mirrored(t)) return;
    const dealt = hurt(t, Math.max(1, Dice.roll(atk)), { blow: true });
    if (dealt) log(a.name + ' hits ' + t.name + vs(r) + ': ' + dealt + ' damage.', t.side === 'pc' ? 'bad' : '');
    if (dealt && standing(t)) specials(a, t);
  }

  function specials(a, t) {
    const sp = a.def.sp;
    if (B.wards.some((w) => has(a, w))) return;
    const g = gearOf(t);
    if (sp.poison && !(g.poisonImmune) && !save(t, 0, { poison: true })) {
      if (t.side === 'pc') { if (Rules.poison(t.pc, G.time, sp.poison)) log('Venom enters ' + t.name + '\u2019s blood. It will take hold before long.', 'bad'); }
      else hurt(t, Dice.roll(sp.poison.dmg || '2d6'), { type: 'poison' });
    }
    if (sp.paralyze && !t.fx.freeAction && !g.freeAction) {
      const elf = t.side === 'pc' && t.pc.race === 'elf' && !sp.elfParalyze;
      if (!elf && !save(t, 0)) { t.fx.paralyzed = Dice.roll('1d4+1'); log(t.name + ' is paralyzed!', 'bad'); }
    }
    if (sp.drain && t.side === 'pc') {
      if (g.drainWard) log('A ward turns the draining chill from ' + t.name + '.', 'spell');
      else {
        const d = Rules.drain(t.pc);
        log(t.name + (d.dead ? ' is drained of life entirely!' : ' feels experience torn away \u2014 now level ' + t.pc.lvl + '.'), 'bad');
        if (d.dead) slay(t);
      }
    }
    if (sp.petrify && !save(t, 2)) slay(t, 'turns to stone!');
    if (sp.rust && t.side === 'pc') {
      for (const slot of ['shield', 'armor']) {
        const it = t.pc.eq[slot] && item(t.pc.eq[slot]);
        if (it && !it.magic && it.weight !== 'leather' && it.weight !== 'padded' && it.weight !== 'studded') { delete t.pc.eq[slot]; log(t.name + '\u2019s ' + it.name.toLowerCase() + ' crumbles to rust!', 'bad'); break; }
      }
    }
  }

  /* A melee attack routine: one strike for opportunity blows, the whole
   * sequence otherwise. */
  async function meleeAttack(a, t, o) {
    o = o || {};
    if (a.side === 'pc') await pcStrike(a, t, {});
    else {
      const atks = o.free ? [a.def.atk[a.def.atk.length - 1]] : a.def.atk;
      for (const atk of atks) if (standing(t)) await monsterStrike(a, t, atk, o);
    }
    await wait(90);
  }

  function attacksFor(u, missile) {
    const d = Rules.derive(u.pc);
    let n = missile ? d.rof : d.attacks;
    if (u.fx.haste > 0) n *= 2;
    if (u.fx.slow > 0) n /= 2;
    const whole = Math.floor(n);
    let count = whole + (n - whole > 0 && B.round % 2 === 0 ? 1 : 0);
    if (!missile && n < 1) count = B.round % 2 === 0 ? 1 : 0;
    return count;
  }

  /* '' if this character can shoot the target, else why not. */
  function missileProblem(u, t) {
    const d = Rules.derive(u.pc);
    if (!d.missile) return 'No missile weapon readied.';
    if (foesOf(u).some((f) => adjacent(f, u))) return 'Too close to the enemy to shoot.';
    if (gridDist(u, t) > d.missile.range[2] * 3) return 'Out of range.';
    if (!los(u.x, u.y, t.x, t.y)) return 'No clear line of fire.';
    return '';
  }

  /* ---------- clouds and lingering effects ---------- */

  function areaTiles(cx, cy, r) {
    const out = new Set();
    for (let y = 0; y < GH; y++) for (let x = 0; x < GW; x++) if (euclid(x, y, cx, cy) <= r + 0.01) out.add(key(x, y));
    return out;
  }
  function coneTiles(sx, sy, tx, ty, len) {
    const out = new Set();
    const dir = Math.atan2(ty - sy, tx - sx);
    for (let y = 0; y < GH; y++) {
      for (let x = 0; x < GW; x++) {
        const d = euclid(x, y, sx, sy);
        if (!d || d > len + 0.5) continue;
        let a = Math.abs(Math.atan2(y - sy, x - sx) - dir);
        if (a > Math.PI) a = Math.PI * 2 - a;
        if (a <= 0.8 && los(sx, sy, x, y)) out.add(key(x, y));
      }
    }
    return out;
  }
  function lineTiles(sx, sy, tx, ty, len) {
    const out = new Set();
    const d = euclid(sx, sy, tx, ty) || 1;
    for (let i = 1; i <= len * 2; i++) {
      const x = Math.round(sx + ((tx - sx) / d) * (i / 2)), y = Math.round(sy + ((ty - sy) / d) * (i / 2));
      if (x === sx && y === sy) continue;
      if (!inside(x, y)) break;
      const p = B.props.get(key(x, y));
      if (p && TALL.has(p)) break;
      out.add(key(x, y));
      if (out.size >= len) break;
    }
    return out;
  }
  const unitsIn = (tiles) => B.units.filter((u) => standing(u) && tiles.has(key(u.x, u.y)));

  function enterClouds(u) {
    for (const c of B.clouds) if (c.tiles.has(key(u.x, u.y))) cloudHits(c, u);
  }

  function cloudHits(c, u) {
    if (!standing(u)) return;
    if (c.type === 'stink') {
      if (!(u.fx.nausea > 0) && !(spOf(u).immune || []).includes('sleep') && !has(u, 'undead') && !save(u, 0, { poison: true })) {
        u.fx.nausea = Dice.roll('1d4');
        log(u.name + ' doubles over, retching.', 'spell');
        stagger(u, c);
      }
    } else if (c.type === 'web') {
      if (!u.fx.freeAction && !gearOf(u).freeAction && !(u.fx.web > 0) && !save(u, 4, { magic: true })) { u.fx.web = Dice.roll('1d4+1'); log(u.name + ' is stuck fast in the web.', 'spell'); }
    } else if (c.type === 'cloudkill') {
      if (has(u, 'undead') || has(u, 'construct')) return;
      const hd = hdOf(u);
      if (hd <= 4 || (hd <= 6 && !save(u, 0, { poison: true }))) slay(u, 'chokes in the poison cloud!');
      else hurt(u, Dice.roll('1d10'), { type: 'poison' });
    } else if (c.type === 'fire') {
      const n = Dice.roll('2d8');
      hurt(u, save(u, 3, { fire: true }) ? Math.floor(n / 2) : n, { type: 'fire' });
    } else if (c.type === 'blades') {
      hurt(u, Dice.roll('8d8'), {});
    }
  }

  /* Nausea drives a victim toward clean air. */
  function stagger(u, cloud) {
    const r = reach(u, 6);
    let best = null;
    for (const n of r.values()) if (!cloud.tiles.has(key(n.x, n.y)) && (!best || n.cost < best.cost)) best = n;
    if (best) { u.x = best.x; u.y = best.y; }
  }

  const silenced = (u) => B.clouds.some((c) => c.type === 'silence' && c.tiles.has(key(u.x, u.y)));

  /* ---------- spells ---------- */

  const dicePerLevel = (n, spec) => { let t = 0; for (let i = 0; i < n; i++) t += Dice.roll(spec); return t; };

  function burst(tiles, color) { B.bursts.push({ tiles: [...tiles], color, t0: performance.now(), dur: 420 * speed }); }

  function zap(units, amount, saveKind, type, label) {
    for (const u of units) {
      if (resisted(u)) continue;
      let n = typeof amount === 'function' ? amount() : amount;
      if (saveKind !== null && save(u, saveKind, { magic: true, fire: type === 'fire', cold: type === 'cold' })) n = Math.floor(n / 2);
      const d = hurt(u, n, { type });
      if (d) log(label + ' strikes ' + u.name + ' for ' + d + '.', 'spell');
    }
  }

  function afflict(units, fxName, rounds, saveKind, verb) {
    for (const u of units) {
      const immune = spOf(u).immune || [];
      if ((fxName === 'held' && (immune.includes('hold') || u.fx.freeAction || gearOf(u).freeAction)) || (fxName === 'fear' && (spOf(u).fearless || (u.side === 'mon' && u.def.ml >= 20))) || (fxName === 'slow' && (u.fx.freeAction || gearOf(u).freeAction))) { log(u.name + ' is not affected.', 'dim'); continue; }
      if (resisted(u)) continue;
      if (saveKind !== null && save(u, saveKind, { magic: true, mental: true })) { log(u.name + ' shrugs it off.', 'dim'); continue; }
      u.fx[fxName] = rounds;
      log(u.name + ' ' + verb + '.', 'spell');
    }
  }

  const byWeakness = (list) => list.slice().sort((a, b) => hdOf(a) - hdOf(b) || a.hp - b.hp);
  const person = (u) => has(u, 'humanoid') && !(u.side === 'mon' && (Rules.LARGE(u.def) || has(u, 'undead')));
  const living = (u) => !has(u, 'undead') && !has(u, 'construct');

  function healUnit(t, spec) {
    if (has(t, 'undead')) { hurt(t, Dice.roll(spec), { type: 'magic' }); return; }
    const before = t.hp;
    const n = Dice.roll(spec);
    if (t.side === 'pc') Rules.heal(t.pc, n); else t.hp = Math.min(t.maxhp, t.hp + n);
    log(t.name + ' recovers ' + (t.hp - before) + ' hit points.', 'good');
    float(t, '+' + (t.hp - before), '#7fe08a');
    if (before <= 0 && t.hp > 0) t.stable = false;
  }

  /* A touch or ranged attack roll for spells that need one. */
  function spellHits(c, t) {
    const thac0 = c.side === 'pc' ? Rules.thac0(c.pc.cls, c.pc.lvl) : c.def.thac0;
    const r = toHit(c, t, thac0, hitMods(c, t, false), false);
    if (!r.hit) log(c.name + '\u2019s touch misses ' + t.name + vs(r) + '.', 'dim');
    return r.hit;
  }

  function cloud(type, tiles, rounds, color) {
    const c = { type, tiles, rounds, color };
    B.clouds.push(c);
    for (const u of unitsIn(tiles)) cloudHits(c, u);
  }

  /* Each handler: (caster, {target, tiles, units, cl}) */
  const FX = {
    magicMissile(c, { target: t, cl }) {
      if (t.fx.shield > 0 || gearOf(t).missileWard) { log('The missiles splash against ' + t.name + '\u2019s shield.', 'spell'); return; }
      if (resisted(t)) return;
      let n = 0;
      for (let i = Math.min(5, Math.ceil(cl / 2)); i > 0; i--) n += Dice.roll('1d4+1');
      lunge(c, t, '#b090ff');
      hurt(t, n, { type: 'magic' });
      log('Missiles of force strike ' + t.name + ' for ' + n + '.', 'spell');
    },
    sleep(c, { units, cl }) {
      let pool = Dice.roll('2d4');
      for (const u of byWeakness(units)) {
        const cost = Math.max(1, Math.ceil(hdOf(u)));
        if (has(u, 'undead') || has(u, 'construct') || (spOf(u).immune || []).includes('sleep') || cost > pool) continue;
        if (u.side === 'pc' && ((u.pc.race === 'elf' && Dice.d(100) <= 90) || (u.pc.race === 'halfelf' && Dice.d(100) <= 30))) { log(u.name + ' resists the drowsiness.', 'dim'); continue; }
        if (resisted(u)) continue;
        pool -= cost;
        u.fx.asleep = 5 * cl;
        log(u.name + ' slumps asleep.', 'spell');
      }
    },
    burningHands(c, { units, cl }) { zap(units, () => Dice.d(3) + Math.min(20, 2 * cl), 4, 'fire', 'Flame'); },
    armor(c, { target: t, cl }) { if (t.side === 'pc') t.pc.fx.armor = { left: 8 + cl }; else t.fx.armorSpell = 999; log('A field of force wraps ' + t.name + '.', 'spell'); },
    shield(c, { cl }) { c.fx.shield = 5 * cl; log('An unseen shield hangs before ' + c.name + '.', 'spell'); },
    colorSpray(c, { units, cl }) {
      afflict(byWeakness(units).filter((u) => hdOf(u) <= cl + 3).slice(0, Dice.d(6)), 'stun', 1 + Dice.d(3), 4, 'reels, dazzled and senseless');
    },
    spook(c, { target }) { afflict([target], 'fear', 2 + Dice.d(3), 4, 'flees from a horror only they can see'); },
    stinkingCloud(c, { tiles, cl }) { cloud('stink', tiles, cl + 1, 'rgba(150,180,60,0.45)'); },
    mirrorImage(c, { cl }) { c.fx.images = Dice.d(4) + Math.floor(cl / 3); log(c.name + ' splits into ' + (c.fx.images + 1) + ' shimmering figures.', 'spell'); },
    strength(c, { target: t, cl }) {
      if (t.side === 'pc') t.pc.fx.strength = { bonus: t.pc.cls === 'M' || t.pc.cls === 'T' ? Dice.d(6) : Dice.d(8), until: G.time + 60 * cl };
      log(t.name + ' surges with strength.', 'spell');
    },
    web(c, { tiles, cl }) { cloud('web', tiles, 4 + cl, 'rgba(230,230,220,0.4)'); },
    acidArrow(c, { target: t, cl }) {
      if (resisted(t)) return;
      lunge(c, t, '#90e040');
      const n = Dice.roll('2d4');
      hurt(t, n, { type: 'acid' });
      log('Acid bites ' + t.name + ' for ' + n + '.', 'spell');
      const extra = Math.floor(cl / 3);
      if (extra) t.fx.acid = extra;
    },
    invisibility(c, { target: t }) { t.fx.invis = 999; log(t.name + ' fades from sight.', 'spell'); },
    blindness(c, { target }) { afflict([target], 'blind', 999, 4, 'is struck blind'); },
    scare(c, { units }) { afflict(units.filter((u) => hdOf(u) < 6 && living(u)), 'fear', 1 + Dice.d(4), 4, 'quails and runs'); },
    fireball(c, { units, cl }) { zap(units, dicePerLevel(Math.min(10, cl), '1d6'), 3, 'fire', 'The fireball'); },
    lightningBolt(c, { units, cl }) { zap(units, dicePerLevel(Math.min(10, cl), '1d6'), 3, 'lightning', 'Lightning'); },
    haste(c, { units, cl }) {
      for (const u of units.filter((o) => o.side === c.side)) { delete u.fx.slow; u.fx.haste = 3 + cl; log(u.name + ' quickens.', 'spell'); }
    },
    holdPersonW(c, { units, cl }) { afflict(units.filter((u) => u.side !== c.side && person(u)).slice(0, 4), 'held', 2 * cl, 4, 'stands rigid'); },
    slow(c, { units, cl }) {
      const foes = units.filter((u) => u.side !== c.side);
      for (const u of foes) if (u.fx.haste > 0) { delete u.fx.haste; log(u.name + '\u2019s haste is undone.', 'spell'); }
      afflict(foes.filter((u) => !(u.fx.haste > 0)), 'slow', 3 + cl, 4, 'slows as if wading');
    },
    dispelMagic(c, { units, tiles }) {
      for (const u of units) {
        for (const k of ['haste', 'slow', 'held', 'asleep', 'web', 'images', 'stoneskin', 'shield', 'invis', 'blind', 'fear', 'nausea', 'bless', 'prayer', 'prayerMinus', 'protEvil', 'vestment', 'aid', 'resist']) delete u.fx[k];
        u.tempHp = 0;
        if (u.side === 'pc') { delete u.pc.fx.armor; delete u.pc.fx.strength; }
      }
      B.clouds = B.clouds.filter((cl2) => ![...cl2.tiles].some((k) => tiles.has(k)));
      log('Magic unravels.', 'spell');
    },
    vampiricTouch(c, { target: t, cl }) {
      if (!spellHits(c, t) || resisted(t)) return;
      const n = dicePerLevel(Rules.clamp(Math.floor(cl / 2), 1, 6), '1d6');
      const d = hurt(t, n, { type: 'magic' });
      c.tempHp = (c.tempHp || 0) + d;
      log(c.name + ' drinks ' + d + ' from ' + t.name + '.', 'spell');
    },
    iceStorm(c, { units }) { zap(units, () => Dice.roll('3d10'), null, 'cold', 'Hail'); },
    stoneskin(c, { target: t, cl }) { t.fx.stoneskin = Dice.d(4) + Math.floor(cl / 2); log(t.name + '\u2019s skin turns to stone-hard hide.', 'spell'); },
    fear(c, { units }) { afflict(units, 'fear', 3 + Dice.d(3), 4, 'breaks and runs'); },
    coneOfCold(c, { units, cl }) { zap(units, dicePerLevel(Math.min(20, cl), '1d4+1'), 3, 'cold', 'Killing cold'); },
    holdMonster(c, { units, cl }) { afflict(units.filter((u) => u.side !== c.side && living(u)).slice(0, 4), 'held', cl, 4, 'freezes in place'); },
    cloudkill(c, { tiles, cl }) { cloud('cloudkill', tiles, Math.min(12, cl), 'rgba(90,150,70,0.55)'); },
    chainLightning(c, { target, cl }) {
      let dice = Math.min(12, cl), cur = target;
      const done = new Set();
      while (cur && dice > 0) {
        done.add(cur.uid);
        burst(new Set([key(cur.x, cur.y)]), '#bfe0ff');
        zap([cur], dicePerLevel(dice, '1d6'), 3, 'lightning', 'Lightning');
        dice--;
        const from = cur;
        cur = B.units.filter((u) => u.side !== c.side && standing(u) && !done.has(u.uid)).sort((a, b) => euclid(a.x, a.y, from.x, from.y) - euclid(b.x, b.y, from.x, from.y))[0];
      }
    },
    disintegrate(c, { target: t }) { if (resisted(t)) return; if (save(t, 4, { magic: true })) log(t.name + ' twists aside.', 'dim'); else slay(t, 'crumbles to dust!'); },
    fleshToStone(c, { target: t }) { if (resisted(t)) return; if (save(t, 2, { magic: true })) log(t.name + ' resists petrification.', 'dim'); else slay(t, 'turns to stone!'); },
    deathSpell(c, { units }) {
      let pool = 20;
      for (const u of byWeakness(units.filter((o) => living(o) && hdOf(o) < 9))) {
        const cost = Math.max(1, Math.ceil(hdOf(u)));
        if (cost > pool || resisted(u)) continue;
        pool -= cost;
        slay(u, 'drops lifeless.');
      }
    },
    delayedFireball(c, { units, cl }) { zap(units, dicePerLevel(Math.min(10, cl), '1d6+1'), 3, 'fire', 'The delayed blast'); },
    fingerOfDeath(c, { target: t }) { if (resisted(t)) return; if (save(t, 0, { magic: true })) zap([t], Dice.roll('2d8+1'), null, 'magic', 'The black finger'); else slay(t, 'dies where they stand!'); },
    powerStun(c, { target: t }) { if (resisted(t)) return; if (t.hp > 90) { log(t.name + ' is too mighty for the word.', 'dim'); return; } t.fx.stun = t.hp <= 30 ? Dice.roll('4d4') : t.hp <= 60 ? Dice.roll('2d4') : Dice.d(4); log(t.name + ' is stunned by the word of power.', 'spell'); },
    incendiaryCloud(c, { tiles, cl }) { cloud('fire', tiles, Math.min(10, 3 + Math.floor(cl / 4)), 'rgba(230,110,30,0.5)'); },
    powerBlind(c, { units }) {
      let pool = 100;
      for (const u of units.slice().sort((a, b) => a.hp - b.hp)) { if (u.hp > pool || resisted(u)) continue; pool -= u.hp; u.fx.blind = 999; log(u.name + ' is blinded.', 'spell'); }
    },
    meteorSwarm(c, { units }) { zap(units, dicePerLevel(10, '1d4'), 3, 'fire', 'A meteor'); },
    powerKill(c, { target: t }) { if (resisted(t)) return; if (t.hp > 60) log(t.name + ' is too mighty for the word.', 'dim'); else slay(t, 'drops dead at a word!'); },

    cureLightWounds(c, { target }) { healUnit(target, '1d8'); },
    bless(c, { units }) { for (const u of units.filter((o) => o.side === c.side)) u.fx.bless = 6; log('A blessing settles on the company.', 'spell'); },
    protectionEvil(c, { target: t, cl }) { t.fx.protEvil = 3 * cl; log(t.name + ' is warded against evil.', 'spell'); },
    command(c, { target: t }) { if (resisted(t)) return; if ((hdOf(t) >= 6 && save(t, 4, { magic: true, mental: true })) || has(t, 'undead')) log(t.name + ' ignores the command.', 'dim'); else { t.fx.stun = 2; log('"Halt!" ' + t.name + ' obeys.', 'spell'); } },
    causeLightWounds(c, { target: t }) { if (spellHits(c, t)) zap([t], Dice.roll('1d8'), null, 'magic', 'The wounding touch'); },
    magicalStone(c, { target: t }) {
      for (let i = 0; i < 3 && standing(t); i++) { lunge(c, t, '#e8e0b0'); if (spellHits(c, t)) zap([t], Dice.roll(has(t, 'undead') ? '2d4' : '1d4'), null, 'magic', 'A blessed stone'); }
    },
    holdPerson(c, { units, cl }) { afflict(units.filter((u) => u.side !== c.side && person(u)).slice(0, 3), 'held', 4 + cl, 4, 'stands rigid'); },
    aid(c, { target: t }) { t.fx.aid = 60; t.tempHp = (t.tempHp || 0) + Dice.d(8); log(t.name + ' is bolstered.', 'spell'); },
    slowPoison(c, { target: t, cl }) { if (t.side === 'pc' && t.pc.poison) t.pc.poison.at = G.time + 60 * cl; log('The venom in ' + t.name + ' slows.', 'spell'); },
    silence(c, { tiles, cl }) { cloud('silence', tiles, 2 * cl, 'rgba(140,140,200,0.25)'); log('Sound dies.', 'spell'); },
    resistElements(c, { target: t, cl }) { t.fx.resist = 10 * cl; log(t.name + ' is proof against fire and frost.', 'spell'); },
    prayer(c) {
      for (const u of B.units.filter(present)) u.fx[u.side === c.side ? 'prayer' : 'prayerMinus'] = 8;
      log('A prayer rings out.', 'spell');
    },
    dispelMagicC(c, a) { FX.dispelMagic(c, a); },
    removeParalysis(c, { target: t }) { delete t.fx.held; delete t.fx.paralyzed; delete t.fx.slow; delete t.fx.web; log(t.name + ' moves freely again.', 'spell'); },
    magicalVestment(c, { cl }) { c.fx.vestment = 10 * cl; log(c.name + '\u2019s vestments harden.', 'spell'); },
    causeBlindness(c, { target }) { afflict([target], 'blind', 999, 4, 'is struck blind'); },
    cureBlindness(c, { target: t }) { delete t.fx.blind; log(t.name + ' can see again.', 'spell'); },
    cureSerious(c, { target }) { healUnit(target, '2d8+1'); },
    neutralizePoison(c, { target: t }) { if (t.side === 'pc') delete t.pc.poison; log(t.name + ' is free of venom.', 'spell'); },
    causeSerious(c, { target: t }) { if (spellHits(c, t)) zap([t], Dice.roll('2d8+1'), null, 'magic', 'The wounding touch'); },
    freeAction(c, { target: t }) { t.fx.freeAction = 999; delete t.fx.held; delete t.fx.web; delete t.fx.slow; delete t.fx.paralyzed; log(t.name + ' cannot be held.', 'spell'); },
    protectionEvil10(c, { cl }) { for (const u of alliesOf(c)) if (euclid(u.x, u.y, c.x, c.y) <= 3) u.fx.protEvil = 3 * cl; log('A circle of warding surrounds the company.', 'spell'); },
    cureCritical(c, { target }) { healUnit(target, '3d8+3'); },
    flameStrike(c, { units }) { zap(units, Dice.roll('6d8'), 4, 'fire', 'Holy fire'); },
    causeCritical(c, { target: t }) { if (spellHits(c, t)) zap([t], Dice.roll('3d8+3'), null, 'magic', 'The wounding touch'); },
    slayLiving(c, { target: t }) {
      if (!living(t)) { log(t.name + ' is not alive to slay.', 'dim'); return; }
      if (!spellHits(c, t) || resisted(t)) return;
      if (save(t, 0, { magic: true })) zap([t], Dice.roll('2d8+1'), null, 'magic', 'The slaying touch'); else slay(t, 'is slain by a touch!');
    },
    dispelEvil(c, { target: t }) {
      if (!(has(t, 'undead') || has(t, 'demon') || has(t, 'devil') || has(t, 'elemental'))) { log('Nothing there to banish.', 'dim'); return; }
      if (resisted(t)) return;
      if (save(t, 4, { magic: true })) log(t.name + ' holds its place.', 'dim'); else slay(t, 'is banished!');
    },
    heal(c, { target: t }) {
      if (has(t, 'undead')) { FX.harm(c, { target: t }); return; }
      const want = t.maxhp - Dice.d(4);
      if (t.side === 'pc') { if (t.pc.hp < want) t.pc.hp = want; delete t.pc.poison; } else t.hp = Math.max(t.hp, want);
      for (const k of ['blind', 'held', 'paralyzed', 'nausea', 'stun', 'fear', 'slow']) delete t.fx[k];
      log(t.name + ' is healed.', 'good');
    },
    bladeBarrier(c, { tiles, cl }) { cloud('blades', tiles, Math.min(8, Math.floor(cl / 2)), 'rgba(200,205,215,0.4)'); },
    harm(c, { target: t }) { if (!living(t)) { healUnit(t, '8d8'); return; } if (spellHits(c, t) && !resisted(t)) hurt(t, Math.max(1, t.hp - Dice.d(4)), { type: 'magic' }); },
    holyWord(c) {
      for (const u of B.units.filter((o) => standing(o) && o.side !== c.side && isEvil(o) && euclid(o.x, o.y, c.x, c.y) <= 6)) {
        if (resisted(u)) continue;
        if (hdOf(u) <= 4) slay(u, 'is destroyed by the Holy Word!');
        else if (hdOf(u) <= 7) { u.fx.held = Dice.d(4) + 1; log(u.name + ' is held by the Word.', 'spell'); }
        else { u.fx.stun = Dice.d(4); log(u.name + ' staggers, deafened.', 'spell'); }
      }
    },
    destruction(c, { target: t }) { if (resisted(t)) return; if (save(t, 0, { magic: true })) zap([t], Dice.roll('8d6'), null, 'magic', 'Destruction'); else slay(t, 'is utterly destroyed!'); },
  };

  const SPELL_COLORS = { fire: '#ff8a30', cold: '#a8e0ff', lightning: '#d0e8ff', holy: '#ffe890', dark: '#9050c0', nature: '#90d060', arcane: '#b090ff' };
  const colorFor = (id) => (/fire|burn|flame|meteor|incend/i.test(id) ? SPELL_COLORS.fire : /cold|ice/i.test(id) ? SPELL_COLORS.cold : /lightning/i.test(id) ? SPELL_COLORS.lightning
    : /cure|heal|bless|holy|prayer|aid|protect/i.test(id) ? SPELL_COLORS.holy : /cause|death|slay|harm|destruct|kill|vamp/i.test(id) ? SPELL_COLORS.dark : /cloud|web|acid|stink/i.test(id) ? SPELL_COLORS.nature : SPELL_COLORS.arcane);

  /* Range and aim limits for a spell from this caster. */
  const spellRange = (s) => (s.tgt === 'cone' ? s.len : s.tgt === 'line' ? s.range : s.range);

  /* Is (x, y) a legal aim point? */
  function validAim(c, id, x, y) {
    const s = SPELLS[id];
    if (!inside(x, y)) return false;
    const t = unitAt(x, y);
    if (s.tgt === 'enemy') return !!t && t.side !== c.side && !hidden(t) && gridDist(c, t) <= (s.touch ? 1 : s.range) && los(c.x, c.y, x, y);
    if (s.tgt === 'ally') { const a = unitAt(x, y, true); return !!a && a.side === c.side && gridDist(c, a) <= Math.max(1, s.range); }
    if (s.tgt === 'cone' || s.tgt === 'line') return !(x === c.x && y === c.y);
    if (s.tgt === 'area') return euclid(c.x, c.y, x, y) <= s.range + 0.5 && los(c.x, c.y, x, y);
    return true;
  }

  /* The squares a spell would cover: preview and resolution share this. */
  function spellTiles(c, id, x, y) {
    const s = SPELLS[id];
    if (s.tgt === 'area') return areaTiles(x, y, s.r);
    if (s.tgt === 'cone') return coneTiles(c.x, c.y, x, y, s.len);
    if (s.tgt === 'line') return lineTiles(c.x, c.y, x, y, s.len);
    if (s.tgt === 'party') return s.r ? areaTiles(c.x, c.y, s.r) : new Set(alliesOf(c).map((u) => key(u.x, u.y)));
    if (s.tgt === 'self') return new Set([key(c.x, c.y)]);
    return new Set([key(x, y)]);
  }

  async function resolveSpell(c, id, x, y, cl) {
    const tiles = spellTiles(c, id, x, y);
    const s = SPELLS[id];
    const target = s.tgt === 'ally' ? unitAt(x, y, true) : s.tgt === 'self' || s.tgt === 'party' ? c : unitAt(x, y);
    c.flip = x - y < c.x - c.y;
    c.anim = { type: 'cast', t0: performance.now(), dur: 320 * speed };
    burst(tiles, colorFor(id));
    await wait(260);
    if (!/bless|cure|heal|shield|mirrorImage|stoneskin|armor|invisibility|protection|resist|aid|haste|freeAction|remove|neutralize|slowPoison|vestment/i.test(id)) reveal(c);
    const h = FX[id];
    if (h) h(c, { target, tiles, units: unitsIn(tiles), cl });
    await wait(220);
  }

  /* ---------- morale ---------- */

  function checkLeaderLoss(u) {
    if (u.side !== 'mon' || B.over) return;
    const foes = B.units.filter((o) => o.side === 'mon');
    const lost = foes.filter((o) => !standing(o)).length;
    const leaderDown = u.def.leader;
    const half = lost * 2 >= foes.length && foes.length > 1;
    if (!leaderDown && !(half && !B.halfChecked)) return;
    if (half) B.halfChecked = true;
    for (const o of foes) {
      if (!standing(o) || o.def.ml >= 20 || o.def.sp.fearless || o.fx.fear > 0) continue;
      if (Dice.roll('2d10') > o.def.ml) { o.broken = true; log(o.name + ' loses heart and flees!', 'good'); }
    }
  }

  /* ---------- turns ---------- */

  async function fleeMove(u, edgeOnly) {
    const r = reach(u, budgetOf(u));
    const edgeDist = (n) => (u.side === 'mon' ? GW - 1 - n.x : n.x) * 1;
    const anyEdge = (n) => Math.min(n.x, n.y, GW - 1 - n.x, GH - 1 - n.y);
    let best = null, score = Infinity;
    for (const n of r.values()) {
      const s = (edgeOnly ? edgeDist(n) : anyEdge(n)) * 10 + n.cost * 0.1;
      if (s < score) { score = s; best = n; }
    }
    if (best) await walk(u, pathTo(best));
    if (standing(u) && (edgeOnly ? edgeDist(u) === 0 : anyEdge(u) === 0)) {
      u.fled = true;
      log(u.name + ' flees the field.', u.side === 'pc' ? 'bad' : 'good');
    }
  }

  async function monsterTurn(u) {
    const def = u.def;
    if (u.broken || u.fx.fear > 0 || u.turned) { await fleeMove(u, true); return; }
    const foes = foesOf(u).filter((f) => !hidden(f));
    if (!foes.length) { await wait(60); return; }
    const sp = def.sp;
    const warded = B.wards.some((w) => has(u, w));

    /* breath */
    if (sp.breath && u.breathUses > 0 && !(u.breathWait > 0) && Dice.chance(0.6)) {
      let best = null;
      for (const f of foes) {
        const tiles = coneTiles(u.x, u.y, f.x, f.y, sp.breath.range);
        const hit = unitsIn(tiles);
        const score = hit.filter((h) => h.side !== u.side).length * 2 - hit.filter((h) => h.side === u.side).length * 3;
        if (score > 0 && (!best || score > best.score)) best = { tiles, score };
      }
      if (best) {
        u.breathUses--; u.breathWait = 2;
        log(u.name + ' breathes ' + sp.breath.type + '!', 'bad');
        burst(best.tiles, colorFor(sp.breath.type === 'cold' ? 'cold' : sp.breath.type === 'lightning' ? 'lightning' : sp.breath.type === 'fire' ? 'fire' : 'acid'));
        await wait(300);
        let n = Dice.roll(sp.breath.dmg);
        if (warded) n = Math.floor(n / 2);
        zap(unitsIn(best.tiles).filter((h) => h !== u), n, 3, sp.breath.type, 'The breath');
        return;
      }
    }
    /* gaze */
    if (sp.gaze && !(u.gazeWait > 0)) {
      const near = foes.filter((f) => gridDist(u, f) <= 4 && !warded && los(u.x, u.y, f.x, f.y));
      if (near.length && Dice.chance(0.5)) {
        const f = Dice.pick(near);
        u.gazeWait = 3;
        log(u.name + ' fixes ' + f.name + ' with its stare.', 'bad');
        if (save(f, 2)) log(f.name + ' looks away in time.', 'dim'); else slay(f, 'turns to stone!');
        return;
      }
    }
    /* spells */
    if (u.spells && u.spells.length && !u.hitThisRound && !silenced(u)) {
      const choice = pickSpell(u, foes);
      if (choice && Dice.chance(0.85)) {
        u.spells.splice(u.spells.indexOf(choice.id), 1);
        log(u.name + ' casts ' + SPELLS[choice.id].name + '!', 'spell');
        await resolveSpell(u, choice.id, choice.x, choice.y, clOf(u));
        return;
      }
    }
    const engaged = foes.filter((f) => adjacent(f, u));
    /* shoot */
    if (def.ranged && !engaged.length) {
      const shots = foes.filter((f) => gridDist(u, f) <= def.ranged.range[2] * 3 && los(u.x, u.y, f.x, f.y));
      if (shots.length) {
        const t = shots.sort((a, b) => a.hp - b.hp)[0];
        lunge(u, t, true);
        await wait(220);
        const dist = gridDist(u, t);
        const r = toHit(u, t, def.thac0, hitMods(u, t, true) + (dist <= def.ranged.range[0] * 3 ? 0 : dist <= def.ranged.range[1] * 3 ? -2 : -5), true);
        if (!r.hit) log(u.name + '\u2019s ' + def.ranged.name + ' misses ' + t.name + vs(r) + '.', 'dim');
        else if (!mirrored(t)) {
          const n = hurt(t, Dice.roll(def.ranged.dmg), { blow: true });
          if (n) log(u.name + '\u2019s ' + def.ranged.name + ' hits ' + t.name + vs(r) + ': ' + n + ' damage.', 'bad');
        }
        return;
      }
    }
    /* close and strike */
    let target = engaged.sort((a, b) => a.hp - b.hp)[0];
    if (!target) {
      const r = reach(u, budgetOf(u));
      let best = null;
      for (const f of foes) {
        for (const n of r.values()) {
          if (gridDist(n, f) !== 1) continue;
          const s = n.cost + f.hp * 0.15;
          if (!best || s < best.s) best = { n, f, s };
        }
      }
      if (best) {
        await walk(u, pathTo(best.n));
        target = best.f;
      } else {
        const far = reach(u, 200);
        let goal = null;
        for (const f of foes) for (const n of far.values()) if (gridDist(n, f) === 1 && (!goal || n.cost < goal.cost)) goal = n;
        if (!goal) {
          const near = [...far.values()].sort((a, b) => Math.min(...foes.map((f) => gridDist(a, f))) - Math.min(...foes.map((f) => gridDist(b, f))) || a.cost - b.cost)[0];
          goal = near;
        }
        const budget = budgetOf(u);
        await walk(u, pathTo(goal).filter((n) => n.cost <= budget));
        return;
      }
    }
    if (canAct(u) && target && present(target) && adjacent(u, target)) await meleeAttack(u, target);
  }

  function pickSpell(u, foes) {
    const cl = clOf(u);
    const order = [];
    for (const id of new Set(u.spells)) {
      const s = SPELLS[id];
      if (!s) continue;
      if (s.tgt === 'self') {
        const up = (id === 'mirrorImage' && u.fx.images > 0) || (id === 'shield' && u.fx.shield > 0) || (id === 'magicalVestment' && u.fx.vestment > 0);
        if (!up) order.push({ id, x: u.x, y: u.y, score: B.round <= 2 ? 6 : 2 });
      } else if (s.tgt === 'party' || s.friendly) {
        const friends = alliesOf(u).filter(standing);
        if (id === 'holyWord') continue;
        if (friends.length > 1 && B.round <= 2 && !u.fx.bless && !u.fx.prayer && !u.fx.haste) order.push({ id, x: u.x, y: u.y, score: friends.length });
      } else if (s.tgt === 'ally') {
        if (id === 'stoneskin' && !u.fx.stoneskin) order.push({ id, x: u.x, y: u.y, score: 6 });
        else if (id === 'invisibility' && !u.fx.invis) order.push({ id, x: u.x, y: u.y, score: 3 });
      } else if (s.tgt === 'enemy') {
        for (const f of foes) if (validAim(u, id, f.x, f.y)) order.push({ id, x: f.x, y: f.y, score: 3 + (f.pc && Rules.casterType(f.pc) ? 2 : 0) + (f.hp <= cl * 3 ? 2 : 0) - (f.fx.held || f.fx.asleep || f.fx.blind ? 4 : 0) });
      } else {
        for (const f of foes) {
          const x = f.x, y = f.y;
          if (!validAim(u, id, x, y)) continue;
          const hit = unitsIn(spellTiles(u, id, x, y));
          const score = hit.filter((h) => h.side !== u.side).length * 2.5 - hit.filter((h) => h.side === u.side).length * 3;
          if (score > 0) order.push({ id, x, y, score });
        }
      }
    }
    order.sort((a, b) => b.score - a.score || Dice.int(-1, 1));
    return order[0];
  }

  /* ---------- player turn ---------- */

  function playerTurn(u) {
    return new Promise((resolve) => {
      B.turn = {
        u, moves: budgetOf(u), attacks: null, attacked: false, offhandDone: false, busy: false, aim: null,
        finish: () => { if (!B.turn) return; B.turn = null; resolve(); },
      };
      if (B.auto) autoTurn();
      else showCommands();
    });
  }

  /* Run an action once; extra clicks while it animates do nothing. */
  async function act(fn) {
    const t = B && B.turn;
    if (!t || t.busy) return;
    t.busy = true;
    showCommands();
    await fn(t);
    if (!B || B.turn !== t) return;
    t.busy = false;
    if (outcome() || !standing(t.u) || !canAct(t.u)) t.finish();
    else showCommands();
  }

  async function attack(t, foe) {
    const u = t.u;
    const melee = adjacent(u, foe);
    if (!melee) {
      const why = missileProblem(u, foe);
      if (why) { log(why, 'dim'); return; }
    }
    if (t.attacks === null || t.mode !== melee) {
      if (t.attacked) { log('No change of weapon mid-volley.', 'dim'); return; }
      t.attacks = attacksFor(u, !melee);
      t.mode = melee;
    }
    if (t.attacks <= 0) {
      if (!t.attacked) { log(u.name + ' is still readying the weapon.', 'dim'); t.finish(); }
      return;
    }
    t.attacks--;
    t.attacked = true;
    t.moves = 0;
    await pcStrike(u, foe, { missile: !melee });
    if (melee && !t.offhandDone && Rules.derive(u.pc).offhand) {
      t.offhandDone = true;
      if (standing(foe)) await pcStrike(u, foe, { offhand: true });
    }
    await wait(100);
    if (t.attacks <= 0 || !foesOf(u).length) t.finish();
  }

  async function clickTile(x, y) {
    const t = B && B.turn;
    if (!t || t.busy || B.auto) return;
    const u = t.u;
    if (t.aim) {
      if (!t.aim.valid(x, y)) { log('Not a valid target.', 'dim'); return; }
      const aim = t.aim;
      t.aim = null;
      /* every aimed action takes the turn's lock itself */
      await aim.run(x, y);
      return;
    }
    const other = unitAt(x, y, true);
    if (other && other.side !== u.side && standing(other)) {
      if (hidden(other)) return;
      await act(() => attack(t, other));
      return;
    }
    if (t.attacked) { log('Attacking ended your movement.', 'dim'); return; }
    const node = reach(u, t.moves).get(key(x, y));
    if (node && node.prev) await act(async () => { const path = pathTo(node); const cost = node.cost; await walk(u, path); t.moves = Math.max(0, t.moves - cost); });
  }

  async function step(dx, dy) {
    const t = B && B.turn;
    if (!t || t.busy || B.auto) return;
    const x = t.u.x + dx, y = t.u.y + dy;
    const other = unitAt(x, y);
    if (other && other.side !== t.u.side) return clickTile(x, y);
    if (!blocked(x, y) && !occupied(x, y, t.u) && !t.attacked && t.moves >= 2) return clickTile(x, y);
    return undefined;
  }

  /* end the turn after a special action */
  const special = (fn) => act(async (t) => { t.moves = 0; await fn(t); t.finish(); });

  /* ----- casting ----- */

  function castProblem(u) {
    if (!Rules.casterType(u.pc)) return 'Not a spell caster.';
    if (!Object.keys(u.pc.mem).length) return 'No spells ready.';
    if (u.hitThisRound) return 'Struck this round: concentration is broken.';
    if (silenced(u)) return 'Silenced.';
    return '';
  }

  function aimSpell(id, level, consume) {
    const t = B.turn;
    const u = t.u;
    const s = SPELLS[id];
    const run = (x, y) => special(async () => {
      consume();
      if (u.pc.cls === 'C' && Dice.d(100) <= Rules.spellFail(u.pc.wis)) { log(u.name + '\u2019s prayer falters; the spell is lost.', 'bad'); return; }
      log(u.name + ' casts ' + s.name + '.', 'spell');
      await resolveSpell(u, id, x, y, level);
    });
    if (s.tgt === 'self' || s.tgt === 'party') { run(u.x, u.y); return; }
    t.aim = { id, valid: (x, y) => validAim(u, id, x, y), tiles: (x, y) => spellTiles(u, id, x, y), run: (x, y) => run(x, y), label: s.name };
    showCommands();
  }

  function castMenu() {
    const u = B.turn.u, pc = u.pc;
    const why = castProblem(u);
    if (why) { log(why, 'dim'); return; }
    const ids = Object.keys(pc.mem).filter((id) => pc.mem[id] > 0).sort((a, b) => SPELLS[a].l - SPELLS[b].l);
    const m = UI.modal({
      title: 'Cast a spell', closable: true,
      body: el('div', { class: 'list' }, ids.map((id) => {
        const s = SPELLS[id];
        const no = s.explore ? 'Only of use while exploring.' : s.corpse ? 'Only at camp, after the fight.' : '';
        return el('button', {
          type: 'button', class: 'row pick', disabled: !!no, title: no || s.desc,
          onclick: () => { m.close(); aimSpell(id, Rules.casterLevel(pc), () => { pc.mem[id]--; if (!pc.mem[id]) delete pc.mem[id]; }); },
        }, el('span', { class: 'grow' }, el('b', {}, s.name + ' \u00D7' + pc.mem[id]), el('small', {}, 'Level ' + s.l + ' \u00B7 ' + (no || s.desc))));
      })),
      actions: [{ label: 'Cancel', value: null }],
    });
  }

  /* ----- items ----- */

  const usableItems = (u) => u.pc.inv.map((id, i) => ({ it: item(id), id, i })).filter(({ it }) => it && (it.t === 'p' || it.t === 'x' || it.t === 'd') && Rules.canUse(u.pc, it));

  function drink(u, t, it) {
    const use = it.use;
    log(u.name + (t === u ? ' drinks ' : ' gives ' + t.name + ' ') + 'the ' + it.name + '.', 'spell');
    if (use.heal) healUnit(t, use.heal);
    if (use.antivenom && t.side === 'pc') { delete t.pc.poison; log('The venom in ' + t.name + ' is ended.', 'good'); }
    if (use.cure) for (const k of ['blind', 'fear', 'nausea', 'stun']) delete t.fx[k];
    const B_ = use.buff;
    if (B_ === 'giant') t.fx.giant = 20;
    else if (B_ === 'haste') t.fx.haste = 10;
    else if (B_ === 'invis' || B_ === 'ghost') t.fx.invis = 999;
    else if (B_ === 'heroism') { t.fx.heroism = 30; t.tempHp = (t.tempHp || 0) + Dice.d(10); }
    else if (B_ === 'superheroism') { t.fx.superheroism = 20; t.tempHp = (t.tempHp || 0) + Dice.roll('3d10'); }
    else if (B_ === 'fireRes') t.fx.fireRes = 60;
    else if (B_ === 'coldRes') t.fx.coldRes = 60;
    else if (B_ === 'invuln') t.fx.invuln = 10;
    else if (B_ === 'stoneskin') t.fx.stoneskin = Dice.d(4) + 4;
  }

  function spendCharges(pc, index, it, cost) {
    const left = it.charges - cost;
    if (left <= 0) { pc.inv.splice(index, 1); log('The ' + ITEMS[it.device].name + ' crumbles, spent.', 'dim'); }
    else pc.inv[index] = it.device + '#' + left;
  }

  function itemMenu() {
    const u = B.turn.u, pc = u.pc;
    const list = usableItems(u);
    if (!list.length) { log('Nothing in the pack to use.', 'dim'); return; }
    const rows = [];
    let m = null;
    const row = (label, sub, fn, disabled) => rows.push(el('button', { type: 'button', class: 'row pick', disabled, onclick: () => { m.close(); fn(); } }, el('span', { class: 'grow' }, el('b', {}, label), el('small', {}, sub))));
    for (const { it, id, i } of list) {
      if (it.t === 'p') {
        row(it.name, UI.itemText(it) + ' \u2014 on yourself or an ally beside you', () => {
          const t = B.turn;
          const valid = (x, y) => { const a = unitAt(x, y, true); return !!a && a.side === 'pc' && gridDist(u, a) <= 1; };
          t.aim = { valid, tiles: (x, y) => new Set([key(x, y)]), label: it.name, run: (x, y) => special(async () => { pc.inv.splice(pc.inv.indexOf(id), 1); drink(u, unitAt(x, y, true), it); await wait(300); }) };
          showCommands();
        });
      } else if (it.t === 'x' && it.ward) {
        row(it.name, UI.itemText(it), () => special(async () => { pc.inv.splice(pc.inv.indexOf(id), 1); B.wards.push(it.ward); log(u.name + ' reads the ward: ' + it.ward + ' creatures falter.', 'spell'); await wait(300); }));
      } else if (it.t === 'x') {
        const s = SPELLS[it.spell];
        const why = s.explore || s.corpse ? 'Not in battle.' : silenced(u) ? 'Silenced.' : '';
        row(it.name, why || s.desc, () => aimSpell(it.spell, Math.max(1, s.l * 2 - 1), () => pc.inv.splice(pc.inv.indexOf(id), 1)), !!why);
      } else if (it.t === 'd') {
        const powers = it.random ? [null] : it.powers;
        for (const p of powers) {
          const s = p && SPELLS[p.spell];
          const cost = p ? p.cost : 1;
          const why = cost > it.charges ? 'Not enough charges.' : s && (s.explore || s.corpse) ? 'Not in battle.' : '';
          row(it.name + (s ? ': ' + s.name : ''), why || (s ? s.desc + ' (' + cost + ' charge' + (cost > 1 ? 's' : '') + ')' : 'Who can say what it will do?'), () => {
            const pw = p || Dice.pick(it.powers);
            aimSpell(pw.spell, pw.level, () => spendCharges(pc, pc.inv.indexOf(id), it, pw.cost));
          }, !!why);
        }
      }
      void i;
    }
    m = UI.modal({ title: 'Use an item', closable: true, body: el('div', { class: 'list' }, rows), actions: [{ label: 'Cancel', value: null }] });
  }

  /* ----- turning, hands, hiding, bandaging, fleeing ----- */

  function turnProblem(u) {
    if (!Rules.turnLevel(u.pc)) return 'Only clerics, and seasoned paladins, can turn.';
    if (u.turnedThisBattle) return 'Already tried this battle.';
    if (!foesOf(u).some((f) => f.def.undead)) return 'No undead here.';
    return '';
  }
  async function turnUndead(u) {
    u.turnedThisBattle = true;
    const level = Rules.turnLevel(u.pc);
    const roll = Dice.d(20);
    let count = Dice.roll('2d6');
    log(u.name + ' raises a holy sign (rolled ' + roll + ').', 'spell');
    burst(areaTiles(u.x, u.y, 3), SPELL_COLORS.holy);
    await wait(300);
    let any = false;
    for (const f of foesOf(u).filter((o) => o.def.undead && !o.turned).sort((a, b) => a.def.undead - b.def.undead)) {
      if (count <= 0) break;
      const t = Rules.turnTarget(level, f.def.undead);
      if (t === 'D') { slay(f, 'is destroyed by holy power!'); count--; any = true; } else if (t === 'T' || (t !== null && roll >= t)) { f.turned = true; log(f.name + ' is turned!', 'good'); count--; any = true; }
    }
    if (!any) log('The dead are unmoved.', 'dim');
  }

  const hideProblem = (u) => (u.pc.cls !== 'T' ? 'Only thieves hide in shadows.' : !Rules.lightlyArmored(u.pc) ? 'Armor too heavy.' : foesOf(u).some((f) => adjacent(f, u)) ? 'A foe is too close.' : hidden(u) ? 'Already hidden.' : '');
  function tryHide(u) {
    const s = Rules.thiefSkills(u.pc).hide;
    if (Dice.d(100) <= s) { u.fx.hidden = 999; log(u.name + ' melts into the shadows.', 'good'); } else log(u.name + ' finds no shadow deep enough.', 'dim');
  }

  const layTargets = (u) => alliesOf(u).filter((a) => gridDist(u, a) <= 1 && a.hp < a.maxhp);
  const layProblem = (u) => (u.pc.cls !== 'P' ? 'Only paladins lay on hands.' : u.pc.layUsed ? 'Already used since the last rest.' : !layTargets(u).length ? 'Nobody beside you is hurt.' : '');
  function layMenu() {
    const t = B.turn, u = t.u;
    const why = layProblem(u);
    if (why) { log(why, 'dim'); return; }
    t.aim = {
      label: 'Lay on Hands', valid: (x, y) => { const a = unitAt(x, y, true); return !!a && layTargets(u).includes(a); }, tiles: (x, y) => new Set([key(x, y)]),
      run: (x, y) => special(async () => {
        const a = unitAt(x, y, true);
        u.pc.layUsed = true;
        const n = Rules.heal(a.pc, 2 * u.pc.lvl);
        a.stable = false;
        log(u.name + ' lays hands on ' + a.name + ': ' + n + ' hit points.', 'good');
        float(a, '+' + n, '#7fe08a');
        await wait(300);
      }),
    };
    showCommands();
  }

  const bleeding = (u) => alliesOf(u).filter((a) => a !== u && a.hp <= 0 && !a.stable && adjacent(u, a));
  const fleeProblem = (u) => (u.x === 0 || u.y === 0 || u.x === GW - 1 || u.y === GH - 1 ? '' : 'Reach the edge of the field first.');

  function showCommands() {
    if (!B) return;
    const t = B.turn;
    if (B.auto) {
      UI.commands([{ icon: 'stop', id: 'stopauto', label: 'Stop Auto', key: 'Q', primary: true, fn: stopAuto }], 'Auto-Battle: your company fights with weapons.');
      return;
    }
    if (!t || t.busy) { UI.commands([], '\u2026'); return; }
    const u = t.u;
    if (t.aim) {
      UI.commands([{ icon: 'stop', id: 'cancel', label: 'Cancel', key: 'Esc', fn: cancelAim }], t.aim.label + ': choose a target square.');
      return;
    }
    const cmd = (id, iconName, label, k, why, fn) => ({ id, icon: iconName, label, key: k, disabled: !!why, why, fn });
    const list = [];
    if (Rules.casterType(u.pc) || u.pc.cls === 'P') list.push(cmd('cast', 'cast', 'Cast', 'C', castProblem(u), castMenu));
    if (u.pc.cls === 'C' || u.pc.cls === 'P') list.push(cmd('turn', 'turn', 'Turn Undead', 'T', turnProblem(u), () => special(() => turnUndead(u))));
    if (u.pc.cls === 'P') list.push(cmd('lay', 'lay', 'Lay on Hands', '', layProblem(u), layMenu));
    if (u.pc.cls === 'T') list.push(cmd('hide', 'hide', 'Hide', 'H', hideProblem(u), () => special(async () => { tryHide(u); await wait(200); })));
    list.push(cmd('use', 'item', 'Use Item', 'U', usableItems(u).length ? '' : 'Nothing to use.', itemMenu));
    const down = bleeding(u);
    list.push(cmd('bandage', 'bandage', 'Bandage', '', down.length ? '' : 'No bleeding ally beside you.', () => special(async () => { down[0].stable = true; log(u.name + ' binds ' + down[0].name + '\u2019s wounds.', 'good'); await wait(250); })));
    list.push(cmd('flee', 'flee', 'Flee', '', fleeProblem(u), () => special(async () => { u.fled = true; log(u.name + ' slips away from the fight.', 'bad'); await wait(200); })));
    list.push(cmd('end', 'end', 'End Turn', 'Space', '', () => t.finish()));
    list.push(cmd('auto', 'auto', 'Auto-Battle', 'Q', '', startAuto));
    UI.commands(list, u.name + '\u2019s turn \u2014 ' + (t.attacked ? t.attacks + ' attack' + (t.attacks === 1 ? '' : 's') + ' left.' : 'tap a blue square to move, an enemy to attack.'));
  }

  function cancelAim() { if (B && B.turn) { B.turn.aim = null; showCommands(); } }
  function startAuto() { if (!B) return; B.auto = true; showCommands(); autoTurn(); }
  function stopAuto() { if (!B) return; B.auto = false; showCommands(); }

  /* Weapon-only tactics for a player turn: not a spell solver. */
  async function autoTurn() {
    const t = B && B.turn;
    if (!t || t.busy) return;
    t.busy = true;
    t.aim = null;
    const u = t.u;
    await wait(120);
    const foes = () => foesOf(u).filter((f) => !hidden(f));
    for (let guard = 0; guard < 8 && B && B.turn === t && standing(u) && foes().length; guard++) {
      const near = foes().filter((f) => adjacent(u, f)).sort((a, b) => a.hp - b.hp)[0];
      if (near) { await attack(t, near); continue; }
      const shot = foes().filter((f) => !missileProblem(u, f)).sort((a, b) => a.hp - b.hp)[0];
      if (shot && !(t.attacked && t.mode)) { await attack(t, shot); continue; }
      if (t.attacked || t.moves < 2) break;
      const all = reach(u, 200);
      let goal = null;
      for (const f of foes()) for (const n of all.values()) if (gridDist(n, f) === 1 && (!goal || n.cost < goal.cost)) goal = n;
      if (!goal) goal = [...all.values()].sort((a, b) => Math.min(...foes().map((f) => gridDist(a, f))) - Math.min(...foes().map((f) => gridDist(b, f))))[0];
      const path = pathTo(goal).filter((n) => n.cost <= t.moves);
      if (!path.length) break;
      t.moves = 0;
      await walk(u, path);
    }
    if (B && B.turn === t) t.finish();
  }

  /* ---------- round loop ---------- */

  function outcome() {
    const foes = B.units.filter((u) => u.side === 'mon' && present(u));
    if (!foes.some(standing)) return 'win';
    const pcs = B.units.filter((u) => u.side === 'pc');
    if (!pcs.some(standing)) return pcs.some((u) => u.fled) ? 'fled' : 'lose';
    return null;
  }

  function speedOf(u) {
    if (u.side === 'mon') return Rules.SIZE_INIT[u.def.size] + (u.def.sp.slowAct ? 100 : 0);
    const w = Rules.derive(u.pc).melee;
    return w.speed || 3;
  }

  function endOfRound() {
    for (const u of B.units) {
      if (!present(u)) continue;
      u.hitThisRound = false;
      if (u.fx.acid > 0) { const n = Dice.roll('2d4'); hurt(u, n, { type: 'acid' }); log('Acid keeps eating at ' + u.name + ' (' + n + ').', 'spell'); }
      for (const k in u.fx) {
        if (k === 'images' || k === 'stoneskin') continue;
        if (u.fx[k] > 0 && u.fx[k] < 999) { u.fx[k]--; if (!u.fx[k]) delete u.fx[k]; }
      }
      if (u.breathWait > 0) u.breathWait--;
      if (u.gazeWait > 0) u.gazeWait--;
      if (u.side === 'pc') {
        const regen = gearOf(u).regen;
        if (regen && !u.pc.dead && u.pc.hp < u.pc.maxhp) Rules.heal(u.pc, regen);
        if (u.pc.hp <= 0 && !u.pc.dead && !u.stable) {
          u.pc.hp -= 1;
          if (u.pc.hp <= -10) slay(u, 'bleeds to death.');
          else log(u.name + ' is bleeding (' + u.pc.hp + ').', 'bad');
        }
      } else if (u.def.sp.regen && !u.burned && u.hp < u.maxhp) {
        const was = u.hp;
        u.hp = Math.min(u.maxhp, u.hp + u.def.sp.regen);
        if (was <= 0 && u.hp > 0) log(u.name + ' heaves back to its feet!', 'bad');
      }
      if (u.side === 'mon') u.burned = false;
    }
    for (const c of B.clouds.slice()) {
      for (const u of unitsIn(c.tiles)) if (c.type === 'cloudkill' || c.type === 'fire' || c.type === 'blades' || c.type === 'stink') cloudHits(c, u);
      if (--c.rounds <= 0) B.clouds.splice(B.clouds.indexOf(c), 1);
    }
  }

  async function run() {
    while (!outcome() && B.round < 150) {
      B.round++;
      log('\u2014 Round ' + B.round + ' \u2014', 'round');
      const order = B.units.filter(present).map((u) => ({ u, init: Dice.d(10) + speedOf(u) + (u.fx.haste > 0 ? -2 : 0) + (u.fx.slow > 0 ? 3 : 0), tie: Math.random() }))
        .sort((a, b) => a.init - b.init || a.tie - b.tie);
      for (const { u } of order) {
        if (outcome()) break;
        if (!present(u)) continue;
        if (B.round === 1 && B.advantage && u.side !== B.advantage) continue;
        if (!standing(u)) continue;
        B.active = u;
        B.moverHits = new Set();
        if (!canAct(u)) {
          log(u.name + ' cannot act.', 'dim');
          await wait(120);
        } else if (u.side === 'pc') {
          if (u.fx.fear > 0) await fleeMove(u, false);
          else await playerTurn(u);
        } else await monsterTurn(u);
      }
      B.active = null;
      if (!outcome()) endOfRound();
    }
  }

  /* ---------- setup ---------- */

  function buildProps(theme) {
    const a = ARENAS[theme] || ARENAS.dungeon;
    for (let attempt = 0; attempt < 30; attempt++) {
      const props = new Map();
      const n = a.n + Dice.int(-2, 2);
      for (let i = 0; i < n; i++) props.set(key(Dice.int(5, 8), Dice.int(0, GH - 1)), Dice.pick(a.props));
      /* there must be a way across */
      const seen = new Set();
      const open = [[3, 5]];
      seen.add('3,5');
      while (open.length) {
        const [x, y] = open.pop();
        for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
          const nx = x + dx, ny = y + dy, k = key(nx, ny);
          if (!inside(nx, ny) || seen.has(k) || (props.has(k) && !SOFT.has(props.get(k)))) continue;
          seen.add(k);
          open.push([nx, ny]);
        }
      }
      let cut = false;
      for (let y = 0; y < GH; y++) if (!seen.has(key(10, y))) cut = true;
      if (!cut) return props;
    }
    return new Map();
  }

  function makeUnits(spec) {
    const units = [];
    let uid = 0;
    const party = UI.members().filter((pc) => !pc.dead);
    const able = party.filter((pc) => pc.hp > 0), downed = party.filter((pc) => pc.hp <= 0);
    const rows = [3, 5, 7];
    able.concat(downed).forEach((pc, i) => {
      const u = {
        uid: ++uid, side: 'pc', pc, name: pc.name.split(' ')[0], fig: Fig.forChar(pc), fx: {}, tempHp: 0,
        x: i < 3 ? 3 : 1, y: rows[i % 3], stable: pc.hp <= 0, fled: false, dead: false,
      };
      Object.defineProperty(u, 'hp', { get: () => pc.hp, set: (v) => { pc.hp = v; } });
      Object.defineProperty(u, 'maxhp', { get: () => pc.maxhp });
      const g = Gear.fx(pc);
      if (g.invis) u.fx.invis = 999;
      if (g.freeAction) u.fx.freeAction = 999;
      if (spec.hidden === pc.id) u.fx.hidden = 999;
      units.push(u);
    });
    const count = {}, seen = {};
    for (const f of spec.foes) count[f.id] = (count[f.id] || 0) + 1;
    const ys = [4, 5, 3, 6, 2, 7, 1, 8, 0, 9];
    const near = [], far = [];
    for (const f of spec.foes) ((MONSTERS[f.id].ranged || MONSTERS[f.id].caster) ? far : near).push(f);
    const place = (list, cols) => {
      list.forEach((f) => {
        let spot = null;
        for (const x of cols) { for (const y of ys) if (!units.some((u) => u.x === x && u.y === y)) { spot = [x, y]; break; } if (spot) break; }
        if (!spot) for (let x = GW - 1; x > 6 && !spot; x--) for (const y of ys) if (!units.some((u) => u.x === x && u.y === y)) { spot = [x, y]; break; }
        if (!spot) return;
        const def = MONSTERS[f.id];
        seen[f.id] = (seen[f.id] || 0) + 1;
        const hp = f.hp || Math.max(1, Dice.roll(def.hp));
        units.push({
          uid: ++uid, side: 'mon', def, x: spot[0], y: spot[1], hp, maxhp: hp, fx: {}, tempHp: 0, flip: true,
          name: def.name + (count[f.id] > 1 ? ' ' + seen[f.id] : ''), fig: f.fig || def.fig,
          spells: def.caster ? def.caster.spells.slice() : null, breathUses: def.sp.breath ? def.sp.breath.uses : 0,
          fled: false, dead: false,
        });
      });
    };
    place(near, [10, 11, 9]);
    place(far, [12, 13, 11]);
    return units;
  }

  /* ---------- drawing ---------- */

  const iso = (x, y) => ({ x: (x - y) * HW, y: (x + y) * HH });
  const BOUNDS = { x0: -GH * HW - 10, x1: GW * HW + 10, y0: -82, y1: (GW + GH) * HH + 26 };
  let view = { scale: 0, ox: 0, oy: 0, focus: null, pan: null };
  let drag = null, dragged = false;

  /* Keep the board on screen along one axis: centre it if it fits, else never show past an edge. */
  const hold = (offset, size, lo, hi, scale) => ((hi - lo) * scale <= size ? (size - (hi - lo) * scale) / 2 - lo * scale : Math.max(size - hi * scale, Math.min(-lo * scale, offset)));

  /* Squares stay at least 44 css px wide, so on small screens the camera follows
   * whoever is acting; a drag looks around until someone else acts. */
  function fitCanvas() {
    const box = canvas.getBoundingClientRect();
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    const W = Math.max(1, Math.round((box.width || 960) * dpr)), H = Math.max(1, Math.round((box.height || 600) * dpr));
    const resized = canvas.width !== W || canvas.height !== H;
    if (resized) { canvas.width = W; canvas.height = H; }
    const bw = BOUNDS.x1 - BOUNDS.x0, bh = BOUNDS.y1 - BOUNDS.y0;
    const scale = Math.max(Math.min(W / bw, H / bh), (22 * dpr) / HW);
    const u = (B.turn && B.turn.u) || B.active;
    if (u !== view.focus) { view.focus = u; view.pan = null; }
    const at = u ? iso(u.x + 0.5, u.y + 0.5) : iso(GW / 2, GH / 2);
    const want = view.pan || { x: W / 2 - at.x * scale, y: H / 2 - (at.y - 30) * scale };
    const tx = hold(want.x, W, BOUNDS.x0, BOUNDS.x1, scale), ty = hold(want.y, H, BOUNDS.y0, BOUNDS.y1, scale);
    const snap = resized || view.scale !== scale || view.pan;
    view.scale = scale;
    view.ox = snap ? tx : view.ox + (tx - view.ox) * 0.18;
    view.oy = snap ? ty : view.oy + (ty - view.oy) * 0.18;
  }

  const diamond = (g, x, y, inset) => {
    const p = iso(x, y);
    const k = inset || 0;
    g.beginPath();
    g.moveTo(p.x, p.y + k);
    g.lineTo(p.x + HW - k * 2, p.y + HH);
    g.lineTo(p.x, p.y + HH * 2 - k);
    g.lineTo(p.x - HW + k * 2, p.y + HH);
    g.closePath();
  };

  function paintGround() {
    ground = document.createElement('canvas');
    ground.width = Math.ceil((BOUNDS.x1 - BOUNDS.x0) * view.scale); ground.height = Math.ceil((BOUNDS.y1 - BOUNDS.y0) * view.scale);
    ground.scale = view.scale;
    const g = ground.getContext('2d');
    g.setTransform(view.scale, 0, 0, view.scale, -BOUNDS.x0 * view.scale, -BOUNDS.y0 * view.scale);
    const a = ARENAS[B.theme] || ARENAS.dungeon;
    const rng = Dice.seeded(B.units.length * 733 + B.theme.length);
    /* slab edges */
    const l = iso(0, GH), bm = iso(GW, GH), r = iso(GW, 0);
    Fig.poly(g, [[l.x, l.y], [bm.x, bm.y], [bm.x, bm.y + 16], [l.x, l.y + 16]], Fig.shade(a.ground[0], -0.55));
    Fig.poly(g, [[bm.x, bm.y], [r.x, r.y], [r.x, r.y + 16], [bm.x, bm.y + 16]], Fig.shade(a.ground[0], -0.4));
    const stony = /dungeon|crypt|keep|sanctum|street|cellar/.test(B.theme);
    for (let y = 0; y < GH; y++) {
      for (let x = 0; x < GW; x++) {
        diamond(g, x, y);
        g.fillStyle = Fig.shade(a.ground[(x + y) % 2], (rng() - 0.5) * 0.14);
        g.fill();
        g.strokeStyle = stony ? 'rgba(0,0,0,0.45)' : 'rgba(0,0,0,0.16)';
        g.lineWidth = 1;
        g.stroke();
        const p = iso(x + 0.5, y + 0.5);
        for (let i = 0; i < 12; i++) {
          const dx = (rng() - 0.5) * HW * 1.2, dy = (rng() - 0.5) * HH * 1.1;
          g.fillStyle = rng() < 0.5 ? 'rgba(0,0,0,0.18)' : 'rgba(255,240,200,0.09)';
          if (B.theme === 'plains' || B.theme === 'forest' || B.theme === 'swamp' || B.theme === 'hills') g.fillRect(p.x + dx, p.y + dy, 1, 3);
          else g.fillRect(p.x + dx, p.y + dy, 1 + rng() * 2, 1);
        }
      }
    }
  }

  function drawProp(g, kind, x, y) {
    const p = iso(x + 0.5, y + 0.5);
    g.save();
    g.translate(p.x, p.y);
    g.fillStyle = 'rgba(0,0,0,0.35)';
    g.beginPath(); g.ellipse(0, 2, 24, 10, 0, 0, 7); g.fill();
    const box = (w, h, col) => {
      Fig.poly(g, [[-w, -h], [0, -h + w / 2], [0, w / 2], [-w, 0]], Fig.shade(col, -0.2));
      Fig.poly(g, [[0, -h + w / 2], [w, -h], [w, 0], [0, w / 2]], Fig.shade(col, -0.42));
      Fig.poly(g, [[-w, -h], [0, -h - w / 2], [w, -h], [0, -h + w / 2]], Fig.shade(col, 0.15));
    };
    if (kind === 'tree') {
      Fig.limb(g, 0, 2, -1, -34, 9, 5, '#4a3420');
      for (let i = 0; i < 9; i++) Fig.ball(g, Math.cos(i * 2.4) * (i * 2), -46 - (i % 3) * 8 + Math.sin(i * 2.4) * 8, 15 - i * 0.6, 13 - i * 0.5, ['#2e4a22', '#3e5e2c', '#4a6a30'][i % 3]);
    } else if (kind === 'rock' || kind === 'rubble' || kind === 'cairn') {
      const n = kind === 'rubble' ? 6 : kind === 'cairn' ? 7 : 3;
      for (let i = 0; i < n; i++) Fig.ball(g, ((i * 13) % 34) - 17, -4 - (kind === 'cairn' ? i * 4.4 : (i * 7) % 14), kind === 'rock' ? 17 - i * 3 : 10 - i, kind === 'rock' ? 14 - i * 2 : 7 - i * 0.4, '#77726a');
    } else if (kind === 'stalagmite') {
      for (const [dx, h, w] of [[-8, 40, 10], [10, 28, 8], [2, 18, 7]]) Fig.poly(g, [[dx - w, 3], [dx, -h], [dx + w, 3]], Fig.shade('#7a6c5a', dx < 0 ? 0.05 : -0.2));
    } else if (kind === 'pillar') {
      box(14, 62, '#8a857a'); Fig.ball(g, 0, -66, 17, 6, '#9a958a');
    } else if (kind === 'barrel') {
      Fig.limb(g, 0, -2, 0, -24, 24, 22, '#7a5230');
      for (const y2 of [-6, -20]) Fig.line(g, [[-12, y2], [0, y2 + 4], [12, y2]], '#33363c', 2.4);
      Fig.ball(g, 0, -28, 11, 5, '#8a6238');
    } else if (kind === 'crate') box(17, 24, '#8a6a3a');
    else if (kind === 'cart') { box(22, 16, '#6a4a2a'); for (const dx of [-18, 18]) { g.strokeStyle = '#3a2614'; g.lineWidth = 3; g.beginPath(); g.arc(dx, 2, 8, 0, 7); g.stroke(); } }
    else if (kind === 'table') { box(22, 14, '#6e4a2a'); }
    else if (kind === 'sarcophagus') { box(22, 14, '#73787e'); Fig.ball(g, 0, -20, 14, 6, '#8a9096'); }
    else if (kind === 'altar') { box(19, 22, '#4a4458'); Fig.ball(g, 0, -34, 4, 6, '#ffb040'); }
    else if (kind === 'water') { Fig.ball(g, 0, 0, 30, 14, '#2e566e'); }
    else if (kind === 'brush' || kind === 'reeds') {
      for (let i = 0; i < 16; i++) {
        const dx = ((i * 11) % 40) - 20, dy = ((i * 7) % 14) - 7;
        if (kind === 'reeds') { Fig.line(g, [[dx, dy], [dx + (i % 3) - 1, dy - 18]], '#8a9a4a', 1.4); if (i % 4 === 0) Fig.line(g, [[dx + 0.5, dy - 18], [dx + 0.5, dy - 23]], '#6a4a2a', 3); }
        else Fig.ball(g, dx, dy - 5, 7, 6, ['#3e5e2c', '#4a6a30'][i % 2]);
      }
    }
    g.restore();
  }

  function unitPos(u, now) {
    let x = u.x, y = u.y;
    let flash = false;
    const a = u.anim;
    if (a) {
      const t = a.dur ? (now - a.t0) / a.dur : 1;
      if (t >= 1) u.anim = null;
      else if (a.type === 'move') { x = a.from.x + (u.x - a.from.x) * t; y = a.from.y + (u.y - a.from.y) * t; }
      else if (a.type === 'lunge') { const k = Math.sin(t * Math.PI) * 0.34; x += Math.sign(a.to.x - u.x) * k; y += Math.sign(a.to.y - u.y) * k; }
      else if (a.type === 'hit') { flash = true; x += Math.sin(t * 24) * 0.04; }
      else if (a.type === 'cast') flash = t < 0.5;
    }
    return { x, y, flash, attacking: a && a.type === 'lunge' };
  }

  function drawUnit(g, u, now) {
    const pos = unitPos(u, now);
    const p = iso(pos.x + 0.5, pos.y + 0.5);
    const down = u.hp <= 0;
    const fig = u.fig;
    const px = Math.max(14, fig.h * FT);
    const alt = Fig.altitude(fig) * FT;
    const team = u.side === 'pc' ? '#5aa0ff' : '#ff6050';
    g.save();
    g.translate(p.x, p.y);
    g.fillStyle = 'rgba(0,0,0,0.42)';
    g.beginPath(); g.ellipse(0, 0, Math.max(11, Fig.dims(fig).w * FT * 0.62), Math.max(5, Fig.dims(fig).w * FT * 0.28), 0, 0, 7); g.fill();
    g.strokeStyle = team;
    g.lineWidth = B.active === u ? 3.4 : 1.6;
    g.beginPath(); g.ellipse(0, 1, 22, 10.5, 0, 0, 7); g.stroke();
    const sharp = Math.ceil((px * view.scale) / 16) * 16;
    const art = Fig.render(fig, 'front', Math.min(480, Math.max(32, sharp)), pos.attacking ? 'attack' : 'idle', down);
    const k = px / art.px;
    g.globalAlpha = hidden(u) ? 0.45 : 1;
    if (down) { g.rotate(u.flip ? 1.35 : -1.35); g.globalAlpha = 0.75; }
    if (u.flip) g.scale(-1, 1);
    if (pos.flash) g.filter = 'brightness(2)';
    g.drawImage(art.canvas, -art.ax * k, -art.ay * k - (down ? 0 : alt), art.canvas.width * k, art.canvas.height * k);
    g.restore();

    /* health bar, status tags */
    g.save();
    const top = p.y - (down ? 24 : px + alt + 10);
    g.fillStyle = 'rgba(0,0,0,0.65)';
    g.fillRect(p.x - 17, top, 34, 5);
    const r = Rules.clamp(u.hp / u.maxhp, 0, 1);
    g.fillStyle = r > 0.6 ? '#60c860' : r > 0.3 ? '#e0b040' : '#e04838';
    g.fillRect(p.x - 16, top + 1, 32 * r, 3);
    const tags = [];
    if (down) tags.push(u.stable ? 'stable' : u.side === 'pc' ? 'dying' : 'down');
    if (u.broken || u.turned || u.fx.fear > 0) tags.push('fleeing');
    for (const [k2, name] of [['asleep', 'asleep'], ['held', 'held'], ['paralyzed', 'held'], ['stun', 'stunned'], ['web', 'webbed'], ['nausea', 'retching'], ['blind', 'blind'], ['slow', 'slow'], ['haste', 'haste'], ['hidden', 'hidden'], ['invis', 'unseen']]) if (u.fx[k2] > 0 && !tags.includes(name)) tags.push(name);
    if (u.fx.images > 0) tags.push('images ' + u.fx.images);
    if (tags.length) {
      g.font = 'bold 10px Georgia, serif';
      g.textAlign = 'center';
      g.fillStyle = '#d8c8ff';
      g.strokeStyle = '#000';
      g.lineWidth = 3;
      const text = tags.slice(0, 3).join(' \u00B7 ');
      g.strokeText(text, p.x, top - 3);
      g.fillText(text, p.x, top - 3);
    }
    g.restore();
  }

  function draw() {
    if (!B || !canvas) return;
    raf = requestAnimationFrame(draw);
    const now = performance.now();
    fitCanvas();
    if (!ground || ground.scale !== view.scale) paintGround();
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    const sky = ctx.createLinearGradient(0, 0, 0, canvas.height);
    sky.addColorStop(0, '#12131b');
    sky.addColorStop(1, '#1c1a20');
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.drawImage(ground, view.ox + BOUNDS.x0 * view.scale, view.oy + BOUNDS.y0 * view.scale);
    ctx.setTransform(view.scale, 0, 0, view.scale, view.ox, view.oy);
    const t = B.turn;
    if (t && !B.auto && !t.busy) {
      if (t.aim) {
        const h = B.hover;
        for (let y = 0; y < GH; y++) for (let x = 0; x < GW; x++) if (t.aim.valid(x, y)) { diamond(ctx, x, y, 2); ctx.fillStyle = 'rgba(190,150,255,0.14)'; ctx.fill(); }
        if (h && t.aim.valid(h.x, h.y)) for (const k of t.aim.tiles(h.x, h.y)) { const [x, y] = k.split(',').map(Number); diamond(ctx, x, y, 2); ctx.fillStyle = 'rgba(255,190,90,0.45)'; ctx.fill(); }
      } else if (!t.attacked) {
        for (const n of reach(t.u, t.moves).values()) {
          if (!n.prev) continue;
          diamond(ctx, n.x, n.y, 3);
          ctx.fillStyle = 'rgba(80,150,255,0.26)';
          ctx.fill();
          ctx.strokeStyle = 'rgba(130,190,255,0.55)';
          ctx.lineWidth = 1;
          ctx.stroke();
        }
      }
    }
    if (B.hover) { diamond(ctx, B.hover.x, B.hover.y, 1); ctx.strokeStyle = '#ffe9a8'; ctx.lineWidth = 2; ctx.stroke(); }
    for (const c of B.clouds) {
      if (c.type !== 'web' && c.type !== 'silence') continue;
      for (const k of c.tiles) { const [x, y] = k.split(',').map(Number); diamond(ctx, x, y, 2); ctx.fillStyle = c.color; ctx.fill(); }
    }
    /* depth-sorted obstacles, corpses and creatures */
    const items = [];
    for (const [k, kind] of B.props) { const [x, y] = k.split(',').map(Number); items.push({ d: x + y, fn: () => drawProp(ctx, kind, x, y) }); }
    for (const c of B.corpses) {
      items.push({
        d: c.x + c.y - 0.3,
        fn: () => {
          const p = iso(c.x + 0.5, c.y + 0.5);
          const art = Fig.render(c.fig, 'front', 64, 'idle', true);
          const k = Math.max(14, c.fig.h * FT) / art.px;
          ctx.save();
          ctx.translate(p.x, p.y);
          ctx.fillStyle = 'rgba(90,10,10,0.4)';
          ctx.beginPath(); ctx.ellipse(0, 0, 20, 9, 0, 0, 7); ctx.fill();
          ctx.scale(1, 0.5);
          ctx.rotate(1.4);
          ctx.globalAlpha = 0.55;
          ctx.drawImage(art.canvas, -art.ax * k, -art.ay * k * 0.6, art.canvas.width * k, art.canvas.height * k);
          ctx.restore();
        },
      });
    }
    for (const u of B.units) if (present(u)) items.push({ d: u.x + u.y + 0.1, fn: () => drawUnit(ctx, u, now) });
    items.sort((a, b) => a.d - b.d);
    for (const it of items) it.fn();
    for (const c of B.clouds) {
      if (c.type === 'web' || c.type === 'silence') continue;
      for (const k of c.tiles) {
        const [x, y] = k.split(',').map(Number);
        const p = iso(x + 0.5, y + 0.5);
        ctx.fillStyle = c.color;
        for (let i = 0; i < 3; i++) { ctx.beginPath(); ctx.ellipse(p.x + Math.sin(now / 600 + i * 2 + x) * 12, p.y - 6 - i * 7, 19, 11, 0, 0, 7); ctx.fill(); }
      }
    }
    B.bursts = B.bursts.filter((b) => now - b.t0 < b.dur);
    for (const b of B.bursts) {
      const k = (now - b.t0) / b.dur;
      ctx.globalAlpha = 1 - k;
      ctx.fillStyle = b.color;
      for (const t2 of b.tiles) {
        const [x, y] = t2.split(',').map(Number);
        const p = iso(x + 0.5, y + 0.5);
        ctx.beginPath(); ctx.ellipse(p.x, p.y - k * 26, 10 + k * 22, 6 + k * 14, 0, 0, 7); ctx.fill();
      }
      ctx.globalAlpha = 1;
    }
    B.missiles = B.missiles.filter((m) => now - m.t0 < m.dur);
    for (const m of B.missiles) {
      const k = (now - m.t0) / m.dur;
      const a = iso(m.from.x + 0.5, m.from.y + 0.5), b = iso(m.to.x + 0.5, m.to.y + 0.5);
      const at = (q) => [a.x + (b.x - a.x) * q, a.y + (b.y - a.y) * q - 26 - Math.sin(q * Math.PI) * 22];
      Fig.line(ctx, [at(Math.max(0, k - 0.14)), at(k)], m.color, 3);
    }
    B.floats = B.floats.filter((f) => now - f.t0 < 900);
    ctx.font = 'bold 17px Georgia, serif';
    ctx.textAlign = 'center';
    for (const f of B.floats) {
      const k = (now - f.t0) / 900;
      const p = iso(f.x + 0.5, f.y + 0.5);
      ctx.globalAlpha = 1 - k * k;
      ctx.lineWidth = 3.4;
      ctx.strokeStyle = '#000';
      ctx.strokeText(f.text, p.x, p.y - 46 - k * 30);
      ctx.fillStyle = f.color;
      ctx.fillText(f.text, p.x, p.y - 46 - k * 30);
      ctx.globalAlpha = 1;
    }
    /* banner: round and actor */
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    const fs = Math.max(13, Math.round(canvas.height * 0.028));
    ctx.font = fs + 'px Georgia, serif';
    ctx.textAlign = 'left';
    const banner = 'Round ' + Math.max(1, B.round) + (B.active ? ' \u00B7 ' + B.active.name : '');
    ctx.fillStyle = 'rgba(0,0,0,0.6)';
    ctx.fillRect(8, 8, ctx.measureText(banner).width + 20, fs + 14);
    ctx.fillStyle = '#e3b54a';
    ctx.fillText(banner, 18, 8 + fs + 3);
    const h = B.hover && unitAt(B.hover.x, B.hover.y, true);
    if (h && !(h.side === 'mon' && hidden(h))) {
      const status = Object.keys(h.fx).filter((k) => h.fx[k] > 0).join(', ');
      const text = h.name + ' \u00B7 ' + (h.side === 'pc' ? h.hp + '/' + h.maxhp + ' HP' : h.hp >= h.maxhp ? 'unhurt' : h.hp > h.maxhp / 2 ? 'wounded' : h.hp > 0 ? 'badly wounded' : 'down') + (status ? ' \u00B7 ' + status : '');
      ctx.fillStyle = 'rgba(0,0,0,0.7)';
      ctx.fillRect(8, canvas.height - fs - 22, ctx.measureText(text).width + 20, fs + 14);
      ctx.fillStyle = '#e9e2cf';
      ctx.fillText(text, 18, canvas.height - 14);
    }
  }

  /* Canvas point -> board square. */
  function pick(ev) {
    const box = canvas.getBoundingClientRect();
    const cx = ((ev.clientX - box.left) / box.width) * canvas.width, cy = ((ev.clientY - box.top) / box.height) * canvas.height;
    const sx = (cx - view.ox) / view.scale / HW, sy = (cy - view.oy) / view.scale / HH;
    const x = Math.floor((sx + sy) / 2), y = Math.floor((sy - sx) / 2);
    return inside(x, y) ? { x, y } : null;
  }

  function init(el2) {
    canvas = el2;
    ctx = canvas.getContext('2d');
    canvas.addEventListener('pointerdown', (e) => { drag = { x: e.clientX, y: e.clientY, ox: view.ox, oy: view.oy }; dragged = false; });
    for (const type of ['pointerup', 'pointercancel']) window.addEventListener(type, () => { drag = null; });
    canvas.addEventListener('pointermove', (e) => {
      if (!B) return;
      if (drag && (dragged || Math.hypot(e.clientX - drag.x, e.clientY - drag.y) > 10)) {
        dragged = true;
        const k = canvas.width / (canvas.getBoundingClientRect().width || canvas.width);
        view.pan = { x: drag.ox + (e.clientX - drag.x) * k, y: drag.oy + (e.clientY - drag.y) * k };
      }
      B.hover = pick(e);
    });
    canvas.addEventListener('pointerleave', () => { if (B) B.hover = null; });
    canvas.addEventListener('click', (e) => {
      if (!B || UI.isOpen() || dragged) { dragged = false; return; }
      const p = pick(e);
      if (!p) return;
      B.hover = p;
      clickTile(p.x, p.y);
    });
    canvas.addEventListener('contextmenu', (e) => { e.preventDefault(); cancelAim(); });
  }

  /* Combat keys, dispatched by the game's input handler. */
  function onKey(e) {
    if (!B) return false;
    const k = e.key.toLowerCase();
    if (k === 'p') return false;
    e.preventDefault();
    if (k === 'q') { if (B.auto) stopAuto(); else startAuto(); return true; }
    if (k === 'escape') { cancelAim(); return true; }
    const t = B.turn;
    if (!t || t.busy || B.auto) return true;
    const dirs = { arrowup: [0, -1], w: [0, -1], arrowdown: [0, 1], s: [0, 1], arrowleft: [-1, 0], a: [-1, 0], arrowright: [1, 0], d: [1, 0] };
    if (dirs[k]) step(...dirs[k]);
    else if (k === ' ' || k === 'enter') { if (!t.aim) t.finish(); }
    else if (k === 'c' && (Rules.casterType(t.u.pc) || t.u.pc.cls === 'P')) castMenu();
    else if (k === 't') { const why = turnProblem(t.u); if (why) log(why, 'dim'); else special(() => turnUndead(t.u)); }
    else if (k === 'h') { const why = hideProblem(t.u); if (why) log(why, 'dim'); else special(async () => { tryHide(t.u); await wait(200); }); }
    else if (k === 'u') itemMenu();
    return true;
  }

  /* ---------- the battle ---------- */

  /* spec: {foes:[{id, hp?, fig?}], arena, advantage:'pc'|'mon'|null, hidden,
   * night, gold, items, title, text} */
  async function start(spec) {
    const kinds = [...new Set(spec.foes.map((f) => f.id))];
    const fresh = kinds.filter((id) => !G.bestiary[id]);
    Bestiary.sight(kinds);
    B = {
      units: [], props: new Map(), clouds: [], corpses: [], floats: [], bursts: [], missiles: [], wards: [], slain: [],
      round: 0, turn: null, active: null, hover: null, auto: false, over: false, halfChecked: false, moverHits: new Set(),
      theme: spec.arena || 'dungeon', advantage: spec.advantage || null, spec,
    };
    /* the caller's first-person view stays up behind the card */
    UI.commands([], '');
    await Bestiary.encounterCard(spec, kinds, fresh);
    B.units = makeUnits(spec);
    B.props = buildProps(B.theme);
    for (const u of B.units) B.props.delete(key(u.x, u.y));
    Bestiary.fought(kinds);
    Game.setView('combat');
    ground = null;
    view = { scale: 0, ox: 0, oy: 0, focus: null, pan: null };
    cancelAnimationFrame(raf);
    draw();
    if (spec.advantage === 'pc') log('The enemy is surprised! You have the first round.', 'good');
    else if (spec.advantage === 'mon') log('You are surprised!', 'bad');
    UI.commands([], '\u2026');

    await run();
    const result = outcome() || 'fled';
    B.over = true;
    cancelAnimationFrame(raf);
    const summary = settle(result, spec);
    const report = summary.report;
    B = null;
    Game.setView('none');
    if (report) await UI.notify(result === 'win' ? 'Victory' : 'You escaped', report);
    return { result, xp: summary.xp, left: summary.left };
  }

  function settle(result, spec) {
    const pcs = B.units.filter((u) => u.side === 'pc');
    for (const u of pcs) { if (u.pc.fx.armor && u.pc.fx.armor.left <= 0) delete u.pc.fx.armor; }
    if (result === 'lose') return { xp: 0, left: [], report: null };
    if (result === 'fled') {
      const left = [];
      for (const u of pcs) if (!u.fled && !u.pc.dead && u.pc.hp <= 0) { Rules.kill(u.pc); left.push(u.pc.name); }
      return { xp: 0, left, report: [el('p', {}, left.length ? 'Left behind: ' + left.join(', ') + '.' : 'Everyone who could run got away.')] };
    }
    for (const u of pcs) if (!u.pc.dead && u.pc.hp < 0) u.pc.hp = 0;
    let gold = spec.gold || 0;
    let xpTotal = 0;
    for (const m of B.units.filter((u) => u.side === 'mon' && (u.dead || (present(u) && u.hp <= 0)))) {
      xpTotal += m.def.xp;
      if (m.def.gold) gold += Dice.roll(m.def.gold);
    }
    const survivors = UI.members().filter((pc) => !pc.dead);
    xpTotal += gold;
    const share = survivors.length ? Math.floor(xpTotal / survivors.length) : 0;
    const lines = [el('p', {}, 'The company recovers ' + gold + ' gp.')];
    for (const pc of survivors) {
      const got = Rules.gainXp(pc, share);
      lines.push(el('div', { class: 'row' }, el('span', { class: 'grow' }, pc.name), el('span', {}, '+' + got + ' XP'), Rules.canTrain(pc) ? el('b', { class: 'good' }, '\u25B2 may train') : null));
    }
    G.gold += gold;
    for (const id of spec.items || []) {
      const who = survivors.find(Rules.conscious) || survivors[0];
      if (!who) break;
      Rules.stow(who, id);
      lines.push(el('p', {}, who.name + ' takes the ' + item(id).name + '.'));
      log(who.name + ' takes the ' + item(id).name + '.', 'good');
    }
    log('Victory. ' + gold + ' gp, ' + share + ' XP each.', 'good');
    return { xp: share, left: [], report: lines };
  }

  return {
    init, start, onKey, areaTiles, ARENAS, FX,
    get active() { return !!B; },
    get state() { return B; },
    set speed(v) { speed = v; },
    get speed() { return speed; },
    click: clickTile,
    startAuto, stopAuto,
  };
})();
