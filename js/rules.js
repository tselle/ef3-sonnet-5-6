'use strict';
/* Emberfall rules: dice, races, classes, abilities, combat tables, spell slots,
 * turning, thief skills, traps, character creation, advancement, derived stats.
 * Nothing here touches the DOM. Derived values are always computed from the
 * character's current gear and effects, never stored on the character. */

const Dice = (() => {
  let source = Math.random;
  const cache = new Map();

  function parse(spec) {
    if (typeof spec === 'number') return { n: 0, s: 0, k: spec };
    let p = cache.get(spec);
    if (p) return p;
    const m = /^\s*(\d*)d(\d+)\s*(?:([+-])\s*(\d+))?\s*$/.exec(spec);
    if (m) p = { n: m[1] ? +m[1] : 1, s: +m[2], k: m[3] ? (m[3] === '-' ? -m[4] : +m[4]) : 0 };
    else p = { n: 0, s: 0, k: parseInt(spec, 10) || 0 };
    cache.set(spec, p);
    return p;
  }

  const next = (rng) => (rng || source)();
  const d = (sides, rng) => 1 + Math.floor(next(rng) * sides);

  function roll(spec, rng) {
    const p = parse(spec);
    let t = p.k;
    for (let i = 0; i < p.n; i++) t += d(p.s, rng);
    return t;
  }

  const min = (spec) => { const p = parse(spec); return p.n + p.k; };
  const max = (spec) => { const p = parse(spec); return p.n * p.s + p.k; };
  const avg = (spec) => { const p = parse(spec); return p.n * (p.s + 1) / 2 + p.k; };
  const int = (a, b, rng) => a + Math.floor(next(rng) * (b - a + 1));
  const chance = (p, rng) => next(rng) < p;
  const pick = (arr, rng) => arr[Math.floor(next(rng) * arr.length)];

  function shuffle(arr, rng) {
    const a = arr.slice();
    for (let i = a.length - 1; i > 0; i--) {
      const j = Math.floor(next(rng) * (i + 1));
      [a[i], a[j]] = [a[j], a[i]];
    }
    return a;
  }

  /* weighted([[weight, value], ...]) */
  function weighted(list, rng) {
    let total = 0;
    for (const e of list) total += e[0];
    let r = next(rng) * total;
    for (const e of list) { r -= e[0]; if (r < 0) return e[1]; }
    return list[list.length - 1][1];
  }

  /* Mulberry32: the content generator's stream, separate from play rolls. */
  function seeded(seed) {
    let a = seed >>> 0;
    return function () {
      a = (a + 0x6D2B79F5) >>> 0;
      let t = a;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  /* Test hook: replace the play-roll source. Pass nothing to restore. */
  const setSource = (fn) => { source = fn || Math.random; };

  return { parse, d, roll, min, max, avg, int, chance, pick, shuffle, weighted, seeded, setSource };
})();

const Rules = (() => {
  const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
  const STATS = ['str', 'dex', 'con', 'int', 'wis', 'cha'];
  const STAT_NAMES = { str: 'Strength', dex: 'Dexterity', con: 'Constitution', int: 'Intelligence', wis: 'Wisdom', cha: 'Charisma' };

  const RACES = {
    human: { name: 'Human', classes: 'FPRMCT', mv: 12, adj: {}, min: {}, max: {},
      names: ['Aldous', 'Berrin', 'Cassia', 'Dorran', 'Isolde', 'Marek', 'Rhea', 'Tobin'],
      note: 'Any class.' },
    dwarf: { name: 'Dwarf', classes: 'FCT', mv: 10, adj: { con: 1, cha: -1 },
      min: { str: 8, con: 11 }, max: { dex: 17, cha: 17 },
      names: ['Borin', 'Dagna', 'Thrain', 'Hilda', 'Orik', 'Brunna', 'Kelvar'],
      note: '+1 to hit orcs and goblins; large foes strike at -4; CON bonus to saves against magic and poison.' },
    elf: { name: 'Elf', classes: 'FRMCT', mv: 12, adj: { dex: 1, con: -1 },
      min: { dex: 6, con: 7, int: 8, cha: 8 }, max: {},
      names: ['Elowen', 'Thalion', 'Sariel', 'Aerin', 'Caelith', 'Faelar', 'Nimue'],
      note: '90% proof against Sleep; +1 with swords and bows; resists ghoul paralysis; notices secret doors.' },
    gnome: { name: 'Gnome', classes: 'FCT', mv: 10, adj: { int: 1, wis: -1 },
      min: { str: 6, con: 8, int: 6 }, max: {},
      names: ['Fizzik', 'Nackle', 'Orryn', 'Tilly', 'Wrenna', 'Boddynock'],
      note: '+1 to hit kobolds and goblins; large foes strike at -4; CON bonus to saves against magic.' },
    halfelf: { name: 'Half-elf', classes: 'FRMCT', mv: 12, adj: {},
      min: { dex: 6, con: 6, int: 4 }, max: {},
      names: ['Lyra', 'Corin', 'Maelis', 'Rowan', 'Teren', 'Ysella'],
      note: '30% proof against Sleep; notices secret doors.' },
    halfling: { name: 'Halfling', classes: 'FCT', mv: 10, adj: { dex: 1, str: -1 },
      min: { str: 7, dex: 7, con: 10, int: 6 }, max: { wis: 17 },
      names: ['Pip', 'Rosie', 'Merric', 'Daisy', 'Hobson', 'Perrin'],
      note: '+1 with slings and thrown weapons; CON bonus to saves against magic and poison.' },
  };

  const XP = {
    F: [0, 2000, 4000, 8000, 16000, 32000, 64000, 125000, 250000, 500000, 750000, 1000000, 1250000, 1500000, 1750000, 2000000, 2250000, 2500000, 2750000, 3000000],
    P: [0, 2250, 4500, 9000, 18000, 36000, 75000, 150000, 300000, 600000, 900000, 1200000, 1500000, 1800000, 2100000, 2400000, 2700000, 3000000, 3300000, 3600000],
    M: [0, 2500, 5000, 10000, 20000, 40000, 60000, 90000, 135000, 250000, 375000, 750000, 1125000, 1500000, 1875000, 2250000, 2625000, 3000000, 3375000, 3750000],
    C: [0, 1500, 3000, 6000, 13000, 27500, 55000, 110000, 225000, 450000, 675000, 900000, 1125000, 1350000, 1575000, 1800000, 2025000, 2250000, 2475000, 2700000],
    T: [0, 1250, 2500, 5000, 10000, 20000, 40000, 70000, 110000, 160000, 220000, 440000, 660000, 880000, 1100000, 1320000, 1540000, 1760000, 1980000, 2200000],
  };
  XP.R = XP.P;

  const CLASSES = {
    F: { name: 'Fighter', hd: 10, min: { str: 9 }, prime: ['str'], gold: '5d4', warrior: true,
      note: 'Weapon specialization: +1 to hit, +2 damage and an extra half attack each round with the chosen family.' },
    P: { name: 'Paladin', hd: 10, min: { str: 12, con: 9, wis: 13, cha: 17 }, prime: ['str', 'cha'], gold: '5d4', warrior: true,
      note: '+2 to saves; evil foes beside them strike at -1; lay on hands once per rest; turns undead from level 3; priest spells from level 9.' },
    R: { name: 'Ranger', hd: 10, min: { str: 13, dex: 13, con: 14, wis: 14 }, prime: ['str', 'dex', 'wis'], gold: '5d4', warrior: true,
      note: 'Species enemy; with light armor, a one-handed weapon and no shield, an off-hand strike each round; hard to surprise.' },
    M: { name: 'Mage', hd: 4, min: { int: 9 }, prime: ['int'], gold: '1d4+1',
      note: 'Casts from a spellbook. No ordinary armor or shield; dagger, staff, darts or sling only.' },
    C: { name: 'Cleric', hd: 8, min: { wis: 9 }, prime: ['wis'], gold: '3d6',
      note: 'Blunt weapons, armor and shield; priest spells; turns undead.' },
    T: { name: 'Thief', hd: 6, min: { dex: 9 }, prime: ['dex'], gold: '2d6',
      note: 'Light armor; locks, traps, stealth and listening; backstab from hiding or flanking.' },
  };
  for (const k in CLASSES) CLASSES[k].xp = XP[k];

  const ALIGNMENTS = { LG: 'Lawful Good', NG: 'Neutral Good', CG: 'Chaotic Good', LN: 'Lawful Neutral', N: 'True Neutral', CN: 'Chaotic Neutral', LE: 'Lawful Evil', NE: 'Neutral Evil', CE: 'Chaotic Evil' };

  function alignmentsFor(cls) {
    const all = Object.keys(ALIGNMENTS);
    if (cls === 'P') return ['LG'];
    if (cls === 'R') return ['LG', 'NG', 'CG'];
    if (cls === 'T') return all.filter((a) => a !== 'LG');
    return all;
  }

  const RANGER_FOES = { goblin: 'Goblins', orc: 'Orcs', kobold: 'Kobolds', undead: 'Undead', giantkin: 'Giant-kin', troll: 'Trolls' };
  const SPECIALTIES = { longSword: 'Long sword', broadSword: 'Broad sword', shortSword: 'Short sword', bastardSword: 'Bastard sword', twoHandSword: 'Two-handed sword', battleAxe: 'Battle axe', mace: 'Mace', warHammer: 'War hammer', spear: 'Spear', flail: 'Flail', halberd: 'Halberd' };
  const COLORS = ['#b33a3a', '#2f6db3', '#3d8a4a', '#8a5ab3', '#c08a2e', '#2e9a9a', '#b35a86', '#6f7686'];

  /* ---------- ability tables ---------- */

  const DOORS = { 3: 2, 4: 3, 5: 3, 6: 4, 7: 4, 8: 5, 9: 5, 10: 6, 11: 6, 12: 7, 13: 7, 14: 8, 15: 8, 16: 9, 17: 10, 18: 11 };

  function strTable(str, strx) {
    if (str <= 3) return { hit: -3, dmg: -1, doors: 2 };
    if (str <= 5) return { hit: -2, dmg: -1, doors: 3 };
    if (str <= 7) return { hit: -1, dmg: 0, doors: 4 };
    if (str <= 15) return { hit: 0, dmg: 0, doors: DOORS[str] };
    if (str === 16) return { hit: 0, dmg: 1, doors: 9 };
    if (str === 17) return { hit: 1, dmg: 1, doors: 10 };
    if (str === 18) {
      if (!strx) return { hit: 1, dmg: 2, doors: 11 };
      if (strx <= 50) return { hit: 1, dmg: 3, doors: 12 };
      if (strx <= 75) return { hit: 2, dmg: 3, doors: 13 };
      if (strx <= 90) return { hit: 2, dmg: 4, doors: 14 };
      if (strx <= 99) return { hit: 2, dmg: 5, doors: 15 };
      return { hit: 3, dmg: 6, doors: 16 };
    }
    if (str === 19) return { hit: 3, dmg: 7, doors: 16 };
    if (str === 20) return { hit: 3, dmg: 8, doors: 17 };
    if (str <= 22) return { hit: 4, dmg: str - 12, doors: 17 };
    return { hit: 5, dmg: 11, doors: 18 };
  }

  function dexTable(dex) {
    const t = { 3: [-3, 4], 4: [-2, 3], 5: [-1, 2], 6: [0, 1], 15: [0, -1], 16: [1, -2], 17: [2, -3], 18: [2, -4], 19: [3, -4], 20: [3, -4] };
    const r = t[dex] || (dex > 20 ? [4, -5] : dex < 3 ? [-4, 5] : [0, 0]);
    return { missile: r[0], ac: r[1] };
  }

  function conHp(con, warrior) {
    if (con <= 3) return -2;
    if (con <= 6) return -1;
    if (con <= 14) return 0;
    if (con === 15) return 1;
    if (con === 16) return 2;
    if (con === 17) return warrior ? 3 : 2;
    if (con === 18) return warrior ? 4 : 2;
    return warrior ? 5 : 2;
  }

  const wisMental = (w) => (w <= 3 ? -3 : w === 4 ? -2 : w <= 7 ? -1 : w <= 14 ? 0 : Math.min(4, w - 14));
  const spellFail = (w) => (w >= 13 ? 0 : w <= 9 ? 20 : [15, 10, 5][w - 10]);
  const chaReaction = (c) => (c <= 3 ? -3 : c <= 5 ? -2 : c <= 7 ? -1 : c <= 12 ? 0 : c <= 14 ? 1 : c === 15 ? 2 : c === 16 ? 3 : c === 17 ? 4 : 5);
  const intLearn = (i) => (i < 9 ? 0 : i >= 19 ? 95 : i === 18 ? 85 : 35 + (i - 9) * 5);
  const raiseSurvival = (c) => (c <= 3 ? 40 : c <= 8 ? 40 + (c - 3) * 5 : c <= 13 ? 70 + (c - 9) * 5 : c >= 18 ? 100 : 92 + (c - 14) * 2);

  function wisBonusSlots(wis) {
    const out = [0, 0, 0, 0, 0, 0, 0, 0, 0];
    const add = [null, 1, 1, 2, 2, 3, 4];
    for (let w = 13; w <= Math.min(wis, 18); w++) out[add[w - 12] - 1]++;
    return out;
  }

  /* ---------- effective abilities ---------- */

  function gearFx(pc) {
    return typeof Gear !== 'undefined' ? Gear.fx(pc) : {};
  }

  function stat(pc, k) {
    let v = pc[k];
    if (k === 'str') {
      const g = gearFx(pc);
      if (pc.fx && pc.fx.strength) v = Math.min(pc.str >= 18 ? 19 : 18, v + pc.fx.strength.bonus);
      if (g.str && g.str > v) v = g.str;
    }
    return v;
  }

  function strMods(pc) {
    const s = stat(pc, 'str');
    return strTable(s, s === pc.str ? pc.strx : 0);
  }

  function strLabel(pc) {
    const s = stat(pc, 'str');
    if (s === 18 && s === pc.str && pc.strx) return '18/' + (pc.strx === 100 ? '00' : String(pc.strx).padStart(2, '0'));
    return String(s);
  }

  /* ---------- core combat tables ---------- */

  const isWarrior = (cls) => cls === 'F' || cls === 'P' || cls === 'R';

  function thac0(cls, lvl) {
    const n = lvl - 1;
    if (isWarrior(cls)) return 20 - n;
    if (cls === 'C') return 20 - 2 * Math.floor(n / 3);
    if (cls === 'T') return 20 - Math.floor(n / 2);
    return 20 - Math.floor(n / 3);
  }

  const SAVE_NAMES = ['Paralyzation, poison or death', 'Rod, staff or wand', 'Petrification or polymorph', 'Breath weapon', 'Spell'];
  const SAVES = {
    W: [[2, 14, 16, 15, 17, 17], [4, 13, 15, 14, 16, 16], [6, 11, 13, 12, 13, 14], [8, 10, 12, 11, 12, 13], [10, 8, 10, 9, 9, 11], [12, 7, 9, 8, 8, 10], [14, 5, 7, 6, 5, 8], [16, 4, 6, 5, 4, 7], [99, 3, 5, 4, 4, 6]],
    P: [[3, 10, 14, 13, 16, 15], [6, 9, 13, 12, 15, 14], [9, 7, 11, 10, 13, 12], [12, 6, 10, 9, 12, 11], [15, 5, 9, 8, 11, 10], [18, 4, 8, 7, 10, 9], [99, 2, 6, 5, 8, 7]],
    T: [[4, 13, 14, 12, 16, 15], [8, 12, 12, 11, 15, 13], [12, 11, 10, 10, 14, 11], [16, 10, 8, 9, 13, 9], [99, 9, 6, 8, 12, 7]],
    M: [[5, 14, 11, 13, 15, 12], [10, 13, 9, 11, 13, 10], [15, 11, 7, 9, 11, 8], [99, 10, 5, 7, 9, 6]],
  };
  const saveGroup = (cls) => (isWarrior(cls) ? 'W' : cls === 'C' ? 'P' : cls);

  function baseSaves(group, lvl) {
    const row = SAVES[group].find((r) => lvl <= r[0]);
    return row.slice(1);
  }

  function conSaveBonus(pc) {
    const c = stat(pc, 'con');
    return c >= 18 ? 5 : c >= 14 ? 4 : c >= 11 ? 3 : c >= 7 ? 2 : c >= 4 ? 1 : 0;
  }

  /* kind: 0 poison/death, 1 rod, 2 petrify, 3 breath, 4 spell.
   * opts: {mental, poison, magic, fire, cold, bonus} */
  function saveInfo(pc, kind, opts) {
    opts = opts || {};
    const target = baseSaves(saveGroup(pc.cls), pc.lvl)[kind];
    const g = gearFx(pc);
    let bonus = (opts.bonus || 0) + (g.save || 0);
    if (pc.cls === 'P') bonus += 2;
    if (opts.mental) bonus += wisMental(stat(pc, 'wis'));
    const stout = pc.race === 'dwarf' || pc.race === 'gnome' || pc.race === 'halfling';
    const magic = opts.magic || kind === 1 || kind === 4;
    if (stout && magic) bonus += conSaveBonus(pc);
    else if ((pc.race === 'dwarf' || pc.race === 'halfling') && opts.poison) bonus += conSaveBonus(pc);
    if (opts.poison && g.poisonWard) bonus += 4;
    return { target, bonus };
  }

  function rollSave(pc, kind, opts) {
    const i = saveInfo(pc, kind, opts);
    const r = Dice.d(20);
    return { roll: r, target: i.target, bonus: i.bonus, ok: r === 20 || (r !== 1 && r + i.bonus >= i.target) };
  }

  /* ---------- spell slots ---------- */

  const rows = (s) => s.split(' ').map((r) => r.split('').map(Number));
  const MAGE_SLOTS = rows('1 2 21 32 421 422 4321 4332 43321 44322 444333 444441 555442 5554421 5555521 55555321 55555332 555553321 555553331 555554332');
  const CLERIC_SLOTS = rows('1 2 21 32 331 332 3321 3332 44321 44332 544321 655322 666422 6665321 6666421 7776431 7777532 8888642 9988642 9998752');
  const PAL_SLOTS = rows('1 2 21 22 221 321 3211 3321 3331 3331 3332 3333');
  const PALADIN_SPELLS = ['cureLightWounds', 'bless', 'protectionEvil', 'slowPoison', 'aid', 'resistElements', 'removeParalysis', 'dispelMagicC', 'prayer', 'cureSerious', 'neutralizePoison', 'protectionEvil10'];

  const casterType = (pc) => (pc.cls === 'M' ? 'M' : pc.cls === 'C' || (pc.cls === 'P' && pc.lvl >= 9) ? 'C' : null);
  const casterLevel = (pc) => (pc.cls === 'P' ? clamp(pc.lvl - 8, 1, 9) : pc.lvl);

  function slots(pc) {
    const out = [0, 0, 0, 0, 0, 0, 0, 0, 0];
    let base = null;
    if (pc.cls === 'M') base = MAGE_SLOTS[pc.lvl - 1];
    else if (pc.cls === 'C') base = CLERIC_SLOTS[pc.lvl - 1];
    else if (pc.cls === 'P' && pc.lvl >= 9) base = PAL_SLOTS[Math.min(pc.lvl, 20) - 9];
    if (!base) return out;
    base.forEach((n, i) => { out[i] = n; });
    if (pc.cls === 'C') wisBonusSlots(stat(pc, 'wis')).forEach((n, i) => { if (out[i]) out[i] += n; });
    const g = gearFx(pc);
    if (g.wizardry && pc.cls === 'M') for (const l of g.wizardry) out[l - 1] *= 2;
    return out;
  }

  /* Spell ids this caster may prepare at a given spell level. */
  function spellChoices(pc, level) {
    const t = casterType(pc);
    if (!t) return [];
    if (t === 'M') return (pc.book || []).filter((id) => SPELLS[id] && SPELLS[id].l === level);
    const list = Object.keys(SPELLS).filter((id) => SPELLS[id].c === 'C' && SPELLS[id].l === level);
    return pc.cls === 'P' ? list.filter((id) => PALADIN_SPELLS.includes(id)) : list;
  }

  const DEFAULT_PREP = {
    M: [['magicMissile', 'sleep', 'shield'], ['web', 'mirrorImage', 'acidArrow', 'stinkingCloud'], ['fireball', 'haste', 'lightningBolt', 'holdPersonW'], ['iceStorm', 'stoneskin', 'fear'], ['coneOfCold', 'holdMonster', 'cloudkill'], ['chainLightning', 'disintegrate', 'deathSpell'], ['delayedFireball', 'fingerOfDeath', 'powerStun'], ['incendiaryCloud', 'powerBlind'], ['meteorSwarm', 'powerKill']],
    C: [['cureLightWounds', 'bless', 'cureLightWounds', 'protectionEvil'], ['holdPerson', 'aid', 'slowPoison'], ['prayer', 'removeParalysis', 'dispelMagicC', 'cureBlindness'], ['cureSerious', 'neutralizePoison', 'cureSerious'], ['cureCritical', 'flameStrike', 'raiseDead'], ['heal', 'bladeBarrier'], ['holyWord', 'resurrection', 'destruction']],
  };

  const levelCopies = (map, level) => Object.keys(map || {}).reduce((s, id) => s + (SPELLS[id] && SPELLS[id].l === level ? map[id] : 0), 0);

  /* Drop preparations (and ready copies) that no longer fit the slots. */
  function trimSpells(pc) {
    const s = slots(pc);
    for (const bag of [pc.prep, pc.mem]) {
      if (!bag) continue;
      for (let l = 1; l <= 9; l++) {
        let over = levelCopies(bag, l) - s[l - 1];
        for (const id of Object.keys(bag).reverse()) {
          if (over <= 0) break;
          if (!SPELLS[id] || SPELLS[id].l !== l) continue;
          const cut = Math.min(over, bag[id]);
          bag[id] -= cut; over -= cut;
          if (!bag[id]) delete bag[id];
        }
      }
    }
  }

  /* Fill empty preparation slots with sensible defaults. */
  function autoPrep(pc) {
    const t = casterType(pc);
    if (!t) return;
    pc.prep = pc.prep || {};
    trimSpells(pc);
    const s = slots(pc);
    for (let l = 1; l <= 9; l++) {
      let free = s[l - 1] - levelCopies(pc.prep, l);
      if (free <= 0) continue;
      const known = spellChoices(pc, l);
      if (!known.length) continue;
      const order = (DEFAULT_PREP[t][l - 1] || []).filter((id) => known.includes(id));
      for (const id of known) if (!order.includes(id)) order.push(id);
      for (let i = 0; free > 0; i++, free--) {
        const id = order[i % order.length];
        pc.prep[id] = (pc.prep[id] || 0) + 1;
      }
    }
  }

  function memorize(pc) {
    pc.mem = {};
    if (!casterType(pc)) return;
    trimSpells(pc);
    Object.assign(pc.mem, pc.prep);
  }

  /* ---------- turning ---------- */

  /* Returns the d20 number needed, 'T' (automatic), 'D' (destroy) or null. */
  function turnTarget(level, rank) {
    if (level < 1) return null;
    const diff = level - rank;
    if (diff >= 5) return 'D';
    if (diff >= 3) return 'T';
    if (diff < -4) return null;
    return { 2: 4, 1: 7, 0: 10, '-1': 13, '-2': 16, '-3': 19, '-4': 20 }[diff];
  }

  const turnLevel = (pc) => (pc.cls === 'C' ? pc.lvl : pc.cls === 'P' && pc.lvl >= 3 ? pc.lvl - 2 : 0);

  /* ---------- thief skills ---------- */

  const SKILLS = { locks: 'Open Locks', traps: 'Find/Remove Traps', silent: 'Move Silently', hide: 'Hide in Shadows', hear: 'Hear Noise' };
  const SKILL_BASE = { locks: 25, traps: 20, silent: 15, hide: 10, hear: 20 };
  const SKILL_STEP = { locks: 5, traps: 5, silent: 6, hide: 5, hear: 4 };
  const SKILL_RACE = {
    dwarf: { locks: 10, traps: 15 }, elf: { locks: -5, silent: 5, hide: 10, hear: 5 },
    gnome: { locks: 5, traps: 10, silent: 5, hide: 5, hear: 10 }, halfelf: { hide: 5 },
    halfling: { locks: 5, traps: 5, silent: 10, hide: 15, hear: 5 }, human: {},
  };
  const SKILL_DEX = {
    9: { locks: -10, traps: -10, silent: -20, hide: -10 }, 10: { locks: -5, silent: -10, hide: -5 }, 11: { silent: -5 },
    16: { locks: 5 }, 17: { locks: 10, silent: 5, hide: 5 }, 18: { locks: 15, traps: 5, silent: 10, hide: 10 }, 19: { locks: 20, traps: 10, silent: 15, hide: 15 },
  };

  function thiefSkills(pc) {
    if (pc.cls !== 'T') return null;
    const g = gearFx(pc);
    const dex = clamp(stat(pc, 'dex'), 9, 19);
    const out = {};
    for (const k in SKILL_BASE) {
      let v = SKILL_BASE[k] + SKILL_STEP[k] * (pc.lvl - 1);
      v += (SKILL_RACE[pc.race] || {})[k] || 0;
      v += (SKILL_DEX[dex] || {})[k] || 0;
      if (k === 'silent') v += g.silent || 0;
      if (k === 'hide') v += g.hide || 0;
      if (k === 'locks' || k === 'traps') v += g.locks || 0;
      out[k] = clamp(v, 5, 95);
    }
    return out;
  }

  /* ---------- traps ---------- */

  const TRAPS = {
    pit: { name: 'pit', scope: 'front', text: 'The floor gives way beneath the front rank!' },
    spear: { name: 'spear trap', scope: 'front', text: 'Spears thrust up through slots in the floor!' },
    darts: { name: 'dart trap', scope: 'one', text: 'A volley of darts hisses from the wall!' },
    blade: { name: 'scything blade', scope: 'one', text: 'A rusted blade scythes out of the stonework!' },
    needle: { name: 'poisoned needle', scope: 'one', text: 'A needle springs from the latch!', poison: true },
    stones: { name: 'falling stones', scope: 'all', save: 3, text: 'The ceiling comes down in a roar of stone!' },
    rune: { name: 'fire rune', scope: 'all', save: 3, text: 'A rune flares and the passage fills with fire!' },
    gas: { name: 'gas trap', scope: 'all', save: 0, text: 'A choking green gas vents from the floor!' },
  };

  function trapDice(type, level) {
    const t = TRAPS[type];
    return Math.max(1, Math.round(level / (t.scope === 'all' ? 3 : 2))) + 'd6';
  }

  /* ---------- hit points and condition ---------- */

  const conscious = (pc) => !pc.dead && pc.hp > 0;

  function heal(pc, amount) {
    if (pc.dead) return 0;
    const before = pc.hp;
    pc.hp = Math.min(pc.maxhp, pc.hp + amount);
    return pc.hp - before;
  }

  function damage(pc, amount) {
    if (pc.dead) return;
    pc.hp -= amount;
    if (pc.fx && pc.fx.armor) {
      pc.fx.armor.left -= amount;
      if (pc.fx.armor.left <= 0) delete pc.fx.armor;
    }
    if (pc.hp <= -10) { pc.hp = -10; pc.dead = true; delete pc.poison; }
  }

  function kill(pc) { pc.dead = true; pc.hp = -10; delete pc.poison; }

  function raiseDead(pc) {
    if (!pc.dead || pc.lost) return { ok: false, msg: pc.name + ' is beyond that prayer.' };
    if (Dice.d(100) <= raiseSurvival(pc.con)) {
      pc.dead = false; pc.hp = 1;
      if (pc.con > 3) {
        const warrior = isWarrior(pc.cls);
        const lost = (conHp(pc.con, warrior) - conHp(pc.con - 1, warrior)) * Math.min(pc.lvl, 9);
        pc.con -= 1;
        pc.maxhp = Math.max(1, pc.maxhp - lost);
      }
      pc.hp = Math.min(1, pc.maxhp);
      return { ok: true, msg: pc.name + ' draws breath again, weakened.' };
    }
    pc.lost = true;
    return { ok: false, msg: 'The spirit of ' + pc.name + ' does not return.' };
  }

  function resurrect(pc) {
    if (!pc.dead) return { ok: false, msg: pc.name + ' lives already.' };
    pc.dead = false; pc.lost = false; pc.hp = pc.maxhp; delete pc.poison;
    return { ok: true, msg: pc.name + ' rises, whole again.' };
  }

  /* Delayed poison. onset is an absolute game minute. */
  function poison(pc, now, spec) {
    if (pc.dead || gearFx(pc).poisonImmune) return false;
    const p = { at: now + Dice.int(16, 30), lethal: !!spec.lethal, dmg: spec.dmg || '2d6' };
    if (!pc.poison || (p.lethal && !pc.poison.lethal)) pc.poison = p;
    return true;
  }

  /* Expire timed effects and poison for a list of characters. Returns messages. */
  function tickEffects(list, now) {
    const msgs = [];
    for (const pc of list) {
      if (!pc) continue;
      if (pc.fx && pc.fx.strength && now >= pc.fx.strength.until) {
        delete pc.fx.strength;
        msgs.push({ cls: 'dim', text: pc.name + '\u2019s magical strength fades.' });
      }
      if (pc.poison && !pc.dead && now >= pc.poison.at) {
        const p = pc.poison;
        delete pc.poison;
        if (p.lethal) { kill(pc); msgs.push({ cls: 'bad', text: 'The venom reaches ' + pc.name + '\u2019s heart. ' + pc.name + ' dies.' }); }
        else {
          const n = Dice.roll(p.dmg);
          damage(pc, n);
          msgs.push({ cls: 'bad', text: 'Venom wracks ' + pc.name + ' for ' + n + ' damage.' });
        }
      }
    }
    return msgs;
  }

  /* ---------- derived statistics ---------- */

  const LIGHT_ARMOR = ['leather', 'padded', 'studded', 'elven'];
  const eqItem = (pc, slot) => (pc.eq && pc.eq[slot] ? item(pc.eq[slot]) : null);
  const lightlyArmored = (pc) => { const a = eqItem(pc, 'armor'); return !a || LIGHT_ARMOR.includes(a.weight); };

  function derive(pc) {
    const g = gearFx(pc);
    const melee = eqItem(pc, 'melee') || item('fist');
    const missile = eqItem(pc, 'missile');
    const armor = eqItem(pc, 'armor');
    const shield = eqItem(pc, 'shield');
    const str = strMods(pc);
    const dex = dexTable(stat(pc, 'dex'));

    let ac = 10;
    if (armor) ac = armor.ac - (armor.magic || 0);
    if (g.acSet !== undefined && !armor) ac = Math.min(ac, g.acSet);
    if (pc.fx && pc.fx.armor) ac = Math.min(ac, 6);
    const shieldUsable = shield && melee.hands !== 2;
    if (shieldUsable) ac -= 1 + (shield.magic || 0);
    ac += dex.ac;
    ac -= g.ac || 0;

    const spec = pc.cls === 'F' && pc.spec && melee.base === pc.spec;
    let hit = str.hit + (melee.magic || 0) + (g.hit || 0) + (spec ? 1 : 0);
    let dmg = str.dmg + (melee.magic || 0) + (g.dmg || 0) + (spec ? 2 : 0);
    if (pc.race === 'elf' && melee.family === 'sword') hit += 1;

    let attacks = 1;
    if (isWarrior(pc.cls)) attacks = pc.lvl >= 13 ? 2 : pc.lvl >= 7 ? 1.5 : 1;
    if (spec) attacks += 0.5;
    if (g.haste) attacks *= 2;

    let mHit = 0, mDmg = 0, rof = 0;
    if (missile) {
      mHit = dex.missile + (missile.magic || 0) + (g.hit || 0) + (g.missileHit || 0);
      mDmg = (missile.magic || 0) + (missile.thrown || missile.base === 'sling' ? str.dmg : 0) + (g.dmg || 0);
      if (pc.race === 'elf' && missile.family === 'bow') mHit += 1;
      if (pc.race === 'halfling' && (missile.thrown || missile.base === 'sling')) mHit += 1;
      rof = missile.rof || 1;
      if (g.haste) rof *= 2;
    }

    const offhand = pc.cls === 'R' && lightlyArmored(pc) && !shield && melee.hands !== 2 && melee.id !== 'fist';

    let mv = RACES[pc.race].mv;
    if (g.speedBoots) mv = Math.max(mv, 12) + 6;
    if (g.striding) mv += 3;

    return {
      ac, thac0: thac0(pc.cls, pc.lvl), melee, missile, armor, shield, shieldUsable, hit, dmg, attacks,
      mHit, mDmg, rof, offhand, mv, spec, str, dex,
      saves: [0, 1, 2, 3, 4].map((k) => { const i = saveInfo(pc, k, {}); return i.target - i.bonus; }),
    };
  }

  /* Attack modifiers of a character against a particular foe. */
  function versus(pc, weapon, mon, isMelee) {
    let hit = 0, dmg = 0;
    const tags = mon.tags || [];
    if (pc.race === 'dwarf' && (tags.includes('orc') || tags.includes('goblin'))) hit += 1;
    if (pc.race === 'gnome' && (tags.includes('kobold') || tags.includes('goblin'))) hit += 1;
    if (pc.cls === 'R' && pc.foe && tags.includes(pc.foe)) { hit += 4; if (isMelee) dmg += pc.lvl; }
    if (weapon && weapon.slay && tags.includes(weapon.slay.tag)) { hit += weapon.slay.bonus; dmg += weapon.slay.bonus; }
    const g = gearFx(pc);
    if (g.favored && tags.includes(g.favored.tag)) { hit += g.favored.bonus; dmg += g.favored.bonus; }
    return { hit, dmg };
  }

  /* ---------- character creation and advancement ---------- */

  const primesBonus = (pc) => CLASSES[pc.cls].prime.every((k) => pc[k] >= 16);

  function meetsMinimums(stats, cls) {
    const min = CLASSES[cls].min;
    return Object.keys(min).every((k) => stats[k] >= min[k]);
  }

  function rollStats(race, cls, rng) {
    const R = RACES[race];
    let stats = null;
    for (let attempt = 0; attempt < 400; attempt++) {
      const raw = {};
      for (const k of STATS) {
        const dice = [Dice.d(6, rng), Dice.d(6, rng), Dice.d(6, rng), Dice.d(6, rng)].sort((a, b) => a - b);
        raw[k] = dice[1] + dice[2] + dice[3];
      }
      const adj = {};
      let ok = true;
      for (const k of STATS) {
        adj[k] = raw[k] + (R.adj[k] || 0);
        if (raw[k] < (R.min[k] || 3) || raw[k] > (R.max[k] || 18)) ok = false;
      }
      stats = adj;
      if (ok && meetsMinimums(adj, cls)) return finishStats(adj, cls, race, rng);
    }
    for (const k of STATS) stats[k] = clamp(Math.max(stats[k], (CLASSES[cls].min[k] || 3), (R.min[k] || 3) + (R.adj[k] || 0)), 3, 18);
    return finishStats(stats, cls, race, rng);
  }

  function finishStats(stats, cls, race, rng) {
    for (const k of STATS) stats[k] = clamp(stats[k], 3, 18);
    stats.strx = isWarrior(cls) && stats.str === 18 && race !== 'halfling' ? Dice.d(100, rng) : 0;
    return stats;
  }

  let idCounter = 0;
  const newId = () => 'pc' + Date.now().toString(36) + (++idCounter).toString(36) + Math.floor(Math.random() * 1296).toString(36);

  const START_BOOK = ['magicMissile', 'sleep', 'armor', 'burningHands', 'shield'];

  /* spec: {name, race, cls, align, color, stats, spec, foe, id} */
  function createCharacter(spec) {
    const s = spec.stats;
    const pc = {
      id: spec.id || newId(), name: spec.name, race: spec.race, cls: spec.cls, align: spec.align, color: spec.color,
      str: s.str, dex: s.dex, con: s.con, int: s.int, wis: s.wis, cha: s.cha, strx: s.strx || 0,
      lvl: 1, xp: 0, hp: 0, maxhp: 0,
      eq: {}, inv: [], fx: {}, dead: false, layUsed: false,
    };
    pc.maxhp = Math.max(1, CLASSES[pc.cls].hd + conHp(pc.con, isWarrior(pc.cls)));
    pc.hp = pc.maxhp;
    if (pc.cls === 'F') pc.spec = spec.spec || 'longSword';
    if (pc.cls === 'R') pc.foe = spec.foe || 'goblin';
    if (pc.cls === 'M') pc.book = START_BOOK.slice();
    autoPrep(pc);
    pc.prep = pc.prep || {};
    memorize(pc);
    return pc;
  }

  const xpFor = (cls, lvl) => XP[cls][lvl - 1];
  const nextXp = (pc) => (pc.lvl >= 20 ? null : XP[pc.cls][pc.lvl]);
  const canTrain = (pc) => !pc.dead && pc.lvl < 20 && pc.xp >= XP[pc.cls][pc.lvl];
  const trainCost = (pc) => 100 * pc.lvl;

  /* Award XP with the prime-requisite bonus, capped just under two levels ahead. */
  function gainXp(pc, amount) {
    if (pc.dead || amount <= 0) return 0;
    let n = Math.floor(amount);
    if (primesBonus(pc)) n += Math.floor(n * 0.1);
    let total = pc.xp + n;
    if (pc.lvl + 2 <= 20) total = Math.min(total, XP[pc.cls][pc.lvl + 1] - 1);
    total = Math.max(total, pc.xp);
    const got = total - pc.xp;
    pc.xp = total;
    return got;
  }

  function hpGain(pc, rng) {
    const cls = pc.cls;
    const cap = cls === 'M' || cls === 'T' ? 10 : 9;
    if (pc.lvl <= cap) return Math.max(1, Dice.d(CLASSES[cls].hd, rng) + conHp(pc.con, isWarrior(cls)));
    return isWarrior(cls) ? 3 : cls === 'M' ? 1 : 2;
  }

  function levelUp(pc, rng) {
    if (pc.lvl >= 20) return 0;
    pc.lvl += 1;
    const gain = hpGain(pc, rng);
    pc.maxhp += gain;
    if (!pc.dead) pc.hp += gain;
    autoPrep(pc);
    return gain;
  }

  /* Free advancement used when assembling or travelling to a module. */
  function advanceTo(pc, lvl, rng) {
    const learned = [];
    while (pc.lvl < lvl && pc.lvl < 20) {
      levelUp(pc, rng);
      pc.xp = Math.max(pc.xp, xpFor(pc.cls, pc.lvl));
      if (pc.cls === 'M') {
        const s = learnable(pc);
        if (s.length) {
          const top = Math.max(...s.map((id) => SPELLS[id].l));
          const prefs = DEFAULT_PREP.M[top - 1].filter((id) => s.includes(id));
          const id = prefs[0] || s.filter((x) => SPELLS[x].l === top)[0];
          pc.book.push(id);
          learned.push(id);
          autoPrep(pc);
        }
      }
    }
    pc.hp = pc.dead ? pc.hp : pc.maxhp;
    memorize(pc);
    return learned;
  }

  function learnable(pc) {
    if (pc.cls !== 'M') return [];
    const s = slots(pc);
    return Object.keys(SPELLS).filter((id) => SPELLS[id].c === 'M' && s[SPELLS[id].l - 1] > 0 && !pc.book.includes(id));
  }

  function drain(pc) {
    if (pc.lvl <= 1) { kill(pc); return { dead: true }; }
    const lost = Math.max(1, Math.min(pc.maxhp - 1, Math.floor(CLASSES[pc.cls].hd / 2) + 1 + conHp(pc.con, isWarrior(pc.cls))));
    pc.lvl -= 1;
    pc.xp = Math.floor((xpFor(pc.cls, pc.lvl) + XP[pc.cls][pc.lvl]) / 2);
    pc.maxhp -= lost;
    pc.hp = Math.min(pc.hp - lost, pc.maxhp);
    if (pc.hp <= -10) kill(pc);
    trimSpells(pc);
    return { lost };
  }

  /* ---------- field casting ---------- */

  const HEAL_DICE = { cureLightWounds: '1d8', cureSerious: '2d8+1', cureCritical: '3d8+3' };
  const FIELD_SPELLS = ['cureLightWounds', 'cureSerious', 'cureCritical', 'heal', 'slowPoison', 'neutralizePoison', 'armor', 'strength', 'raiseDead', 'resurrection', 'removeParalysis', 'cureBlindness'];

  const canReceive = (id, t) => {
    if (id === 'raiseDead') return t.dead && !t.lost;
    if (id === 'resurrection') return t.dead;
    if (t.dead) return false;
    if (HEAL_DICE[id] || id === 'heal') return t.hp < t.maxhp || (id === 'heal' && !!t.poison);
    if (id === 'slowPoison' || id === 'neutralizePoison') return !!t.poison;
    return true;
  };

  /* Apply a spell's out-of-combat effect. The caller consumes the ready copy. */
  function fieldCast(id, level, target, now) {
    if (HEAL_DICE[id]) {
      const n = heal(target, Dice.roll(HEAL_DICE[id]));
      return { ok: true, msg: target.name + ' recovers ' + n + ' hit points.' };
    }
    switch (id) {
      case 'heal': {
        const want = target.maxhp - Dice.d(4);
        const n = heal(target, Math.max(0, want - target.hp));
        delete target.poison;
        return { ok: true, msg: target.name + ' is restored (' + n + ' hit points) and cleansed.' };
      }
      case 'slowPoison':
        if (target.poison) target.poison.at = now + 60 * Math.max(1, level);
        return { ok: true, msg: 'The venom in ' + target.name + ' slows.' };
      case 'neutralizePoison':
        delete target.poison;
        return { ok: true, msg: target.name + ' is free of venom.' };
      case 'armor':
        target.fx.armor = { left: 8 + level };
        return { ok: true, msg: 'A shimmering field settles around ' + target.name + '.' };
      case 'strength':
        target.fx.strength = { bonus: target.cls === 'M' || target.cls === 'T' ? Dice.d(6) : Dice.d(8), until: now + 60 * level };
        return { ok: true, msg: target.name + ' surges with strength.' };
      case 'raiseDead': return raiseDead(target);
      case 'resurrection': return resurrect(target);
      case 'removeParalysis':
      case 'cureBlindness':
        return { ok: true, msg: target.name + ' is free of any lingering affliction.' };
      default: return { ok: false, msg: 'That spell has no use here.' };
    }
  }

  /* ---------- monsters ---------- */

  const SIZE_HEIGHT = { T: 1.5, S: 3.2, M: 5.8, L: 8.5, H: 12, G: 16 };

  function hdSpec(hd) {
    if (hd <= 0.5) return '1d4';
    if (hd === 0.9) return '1d8-1';
    const n = Math.floor(hd), k = Math.round((hd - n) * 10);
    return Math.max(1, n) + 'd8' + (k ? '+' + k : '');
  }

  const XP_HD = [[0.5, 7], [0.9, 15], [1, 35], [2, 65], [3, 120], [4, 175], [5, 270], [6, 420], [7, 650], [8, 975], [9, 1400], [10, 2000], [11, 2500], [12, 3000]];
  function monsterXp(m) {
    let base = null;
    for (const [hd, xp] of XP_HD) if (m.hd <= hd + 0.45) { base = xp; break; }
    if (base === null) base = 3000 + Math.round((m.hd - 12) * 900);
    const specials = Object.keys(m.sp || {}).length + (m.caster ? 1 : 0) + (m.atk.length > 2 ? 1 : 0);
    return Math.round(base * (1 + 0.3 * specials));
  }

  /* fig text: "shape color height [words]" e.g. "humanoid #6a8f4a 3.2 goblin sword leather" */
  function parseFig(f, size) {
    if (!f) return { shape: 'humanoid', col: '#888888', h: SIZE_HEIGHT[size] || 5.8 };
    if (typeof f === 'object') return f;
    const [shape, col, h, ...words] = f.split(' ');
    const fig = { shape, col, h: +h || SIZE_HEIGHT[size] || 5.8 };
    const WEAPONS = ['sword', 'axe', 'spear', 'bow', 'club', 'staff', 'dagger', 'mace', 'sling', 'halberd', 'whip'];
    const ARMORS = ['leather', 'chain', 'plate', 'robe', 'rags', 'fur'];
    for (const w of words) {
      if (WEAPONS.includes(w)) fig.weapon = w;
      else if (ARMORS.includes(w)) fig.armor = w;
      else if (w === 'shield') fig.shield = true;
      else if (w === 'wings') fig.wings = true;
      else if (w === 'horns') fig.horns = true;
      else if (w === 'tail') fig.tail = true;
      else if (w === 'hover') fig.hover = true;
      else if (w === 'glow') fig.glow = true;
      else if (w.startsWith('#')) fig.col2 = w;
      else if (w.startsWith('crown:')) fig.crown = w.slice(6);
      else if (w.startsWith('mark:')) fig.mark = w.slice(5);
      else fig.head = w;
    }
    return fig;
  }

  /* Complete a monster definition from HD and overrides. */
  function monster(id, def) {
    const m = Object.assign({ id, hd: 1, ac: 10, mv: 12, atk: ['1d6'], size: 'M', ml: 11, tags: [], sp: {} }, def);
    if (typeof m.tags === 'string') m.tags = m.tags.split(/[ ,]+/).filter(Boolean);
    if (typeof m.atk === 'string') m.atk = m.atk.split('/');
    if (m.hp === undefined) m.hp = hdSpec(m.hd);
    if (m.thac0 === undefined) m.thac0 = clamp(20 - Math.floor(m.hd), 3, 20);
    if (m.xp === undefined) m.xp = monsterXp(m);
    if (m.gold === undefined) m.gold = 0;
    m.fig = parseFig(m.fig, m.size);
    return m;
  }

  const LARGE = (m) => m.size === 'L' || m.size === 'H' || m.size === 'G';
  const SIZE_INIT = { T: 0, S: 3, M: 3, L: 6, H: 9, G: 12 };

  /* ---------- equipment ---------- */

  const SLOT_FOR = { w: 'melee', r: 'missile', a: 'armor', s: 'shield' };
  const SLOT_NAMES = { melee: 'Melee', missile: 'Missile', armor: 'Armor', shield: 'Shield', ring1: 'Ring', ring2: 'Ring', cloak: 'Cloak', boots: 'Boots', gloves: 'Gloves', belt: 'Belt', neck: 'Neck', charm: 'Charm' };
  const EQUIPPABLE = 'wrasm';

  function canUse(pc, it) {
    if (!it) return false;
    if (it.t === 'd') return it.cls.includes(pc.cls) || (pc.cls === 'P' && it.cls.includes('P'));
    if (it.t === 'x') return it.ward ? true : (it.spell && SPELLS[it.spell].c === 'M' ? pc.cls === 'M' : pc.cls === 'C' || (pc.cls === 'P' && pc.lvl >= 9));
    if (it.cls) return it.cls.includes(pc.cls);
    return true;
  }

  function slotFor(pc, it) {
    if (it.t === 'm') {
      if (it.slot !== 'ring') return it.slot;
      return !pc.eq.ring1 ? 'ring1' : !pc.eq.ring2 ? 'ring2' : 'ring1';
    }
    return SLOT_FOR[it.t] || null;
  }

  /* Why this cannot be worn, or '' if it can. */
  function equipProblem(pc, it) {
    if (!it || !EQUIPPABLE.includes(it.t)) return 'That is not worn or wielded.';
    if (!canUse(pc, it)) return CLASSES[pc.cls].name + 's cannot use that.';
    if (it.t === 's') {
      const w = eqItem(pc, 'melee');
      if (w && w.hands === 2) return 'Both hands are on the ' + w.name.toLowerCase() + '.';
    }
    return '';
  }

  /* Move pc.inv[index] into its slot, returning the old gear to the pack. */
  function equip(pc, index) {
    const id = pc.inv[index];
    const it = item(id);
    const why = equipProblem(pc, it);
    if (why) return { ok: false, msg: why };
    const slot = slotFor(pc, it);
    pc.inv.splice(index, 1);
    if (pc.eq[slot]) pc.inv.push(pc.eq[slot]);
    pc.eq[slot] = id;
    if (slot === 'melee' && it.hands === 2 && pc.eq.shield) { pc.inv.push(pc.eq.shield); delete pc.eq.shield; }
    trimSpells(pc);
    return { ok: true, msg: pc.name + ' readies the ' + it.name + '.' };
  }

  function unequip(pc, slot) {
    const id = pc.eq[slot];
    if (!id) return false;
    delete pc.eq[slot];
    pc.inv.push(id);
    trimSpells(pc);
    return true;
  }

  /* Put an item in the pack, wearing it at once if its slot stands empty. */
  function stow(pc, id) {
    pc.inv.push(id);
    const it = item(id);
    if (!it || !EQUIPPABLE.includes(it.t) || equipProblem(pc, it)) return false;
    const slot = slotFor(pc, it);
    if (pc.eq[slot]) return false;
    return equip(pc, pc.inv.length - 1).ok;
  }

  const sellPrice = (it) => (it.t === 'q' ? 0 : it.t === 'v' ? it.price : Math.floor(it.price / 2));

  return {
    SLOT_NAMES, canUse, slotFor, equipProblem, equip, unequip, stow, sellPrice,
    clamp, STATS, STAT_NAMES, RACES, CLASSES, ALIGNMENTS, alignmentsFor, RANGER_FOES, SPECIALTIES, COLORS, XP,
    strTable, dexTable, conHp, wisMental, spellFail, chaReaction, intLearn, raiseSurvival, wisBonusSlots,
    stat, strMods, strLabel, isWarrior, thac0, SAVE_NAMES, baseSaves, saveInfo, rollSave,
    casterType, casterLevel, slots, spellChoices, levelCopies, trimSpells, autoPrep, memorize, PALADIN_SPELLS,
    turnTarget, turnLevel, SKILLS, thiefSkills, TRAPS, trapDice,
    conscious, heal, damage, kill, raiseDead, resurrect, poison, tickEffects,
    lightlyArmored, derive, versus, eqItem,
    primesBonus, meetsMinimums, rollStats, createCharacter, newId, xpFor, nextXp, canTrain, trainCost, gainXp, levelUp,
    advanceTo, learnable, drain, START_BOOK,
    HEAL_DICE, FIELD_SPELLS, canReceive, fieldCast,
    hdSpec, monsterXp, monster, parseFig, SIZE_HEIGHT, SIZE_INIT, LARGE,
  };
})();
