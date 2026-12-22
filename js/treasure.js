'use strict';
/* Enchanted item catalogue, wearable-effect helpers, weighted treasure tables
 * and the seeded Treasure.roll(rng, characterLevel, kind). */

/* Treasure table rows: category -> [{id, tier, w, charges}] */
const LOOT = { potions: [], scrolls: [], rings: [], devices: [], misc: [], armor: [], swords: [], weapons: [] };

(() => {
  const lootAdd = (cat, id, tier, w, extra) => LOOT[cat].push(Object.assign({ id, tier, w }, extra));

  /* ----- plain enchanted arms and armor ----- */
  function enchant(baseId, plus, cat, weight) {
    const b = ITEMS[baseId];
    const id = baseId + plus;
    const mult = [0, 1, 4, 12, 30, 70][plus];
    addItem(id, Object.assign({}, b, { id, name: b.name + ' +' + plus, magic: plus, price: (b.t === 'a' || b.t === 's' ? 800 : 500) * mult + b.price }));
    lootAdd(cat, id, Math.min(5, plus), weight);
  }

  const swords = ['longSword', 'broadSword', 'shortSword', 'bastardSword', 'twoHandSword'];
  const others = ['battleAxe', 'mace', 'warHammer', 'spear', 'flail', 'halberd'];
  for (const s of swords) for (let p = 1; p <= 4; p++) enchant(s, p, 'swords', s === 'longSword' ? 8 : 4);
  enchant('longSword', 5, 'swords', 2);
  for (const s of others) for (let p = 1; p <= 4; p++) enchant(s, p, 'weapons', s === 'mace' ? 6 : 3);
  for (let p = 1; p <= 3; p++) { enchant('dagger', p, 'weapons', 5); enchant('staff', p, 'weapons', 3); }
  for (let p = 1; p <= 4; p++) enchant('longBow', p, 'weapons', 3);
  for (let p = 1; p <= 3; p++) { enchant('shortBow', p, 'weapons', 2); enchant('lightCrossbow', p, 'weapons', 2); }
  for (let p = 1; p <= 2; p++) { enchant('sling', p, 'weapons', 2); enchant('darts', p, 'weapons', 2); }

  const armorPlus = { leather: 4, studded: 4, chainMail: 4, splintMail: 2, plateMail: 3, fieldPlate: 4, fullPlate: 2 };
  for (const a in armorPlus) for (let p = 1; p <= armorPlus[a]; p++) enchant(a, p, 'armor', a === 'fullPlate' ? 2 : 4);
  for (let p = 1; p <= 4; p++) enchant('shield', p, 'armor', 6);

  /* ----- named weapons ----- */
  function named(id, baseId, name, plus, tier, cat, weight, extra) {
    const b = ITEMS[baseId];
    addItem(id, Object.assign({}, b, { id, name, magic: plus, price: 2000 * tier * tier }, extra));
    if (weight) lootAdd(cat, id, tier, weight);
  }
  named('kingsBlade', 'longSword', 'The King\u2019s Blade', 2, 2, 'swords', 0, { slay: { tag: 'undead', bonus: 2 } });
  named('daggerVenom', 'dagger', 'Dagger of the Adder', 1, 2, 'weapons', 2, { venom: '2d6' });
  named('daggerSilverflame', 'dagger', 'Silverflame Dagger', 2, 2, 'weapons', 3, { silver: true, flame: true });
  named('maceDisruption', 'mace', 'Mace of Disruption', 1, 3, 'weapons', 3, { disrupt: true, slay: { tag: 'undead', bonus: 3 } });
  named('longSwordFlame', 'longSword', 'Flame Tongue', 1, 2, 'swords', 4, { flame: true, slay: { tag: 'troll', bonus: 3 } });
  named('longSwordFrost', 'longSword', 'Frost Brand', 3, 3, 'swords', 3, { slay: { tag: 'fire', bonus: 3 }, fx: { fireRes: true } });
  named('swordGiantslayer', 'longSword', 'Giant Slayer', 2, 3, 'swords', 3, { slay: { tag: 'giantkin', bonus: 3 } });
  named('swordDragonslayer', 'broadSword', 'Dragon Slayer', 2, 3, 'swords', 3, { slay: { tag: 'dragon', bonus: 4 } });
  named('swordDawn', 'bastardSword', 'Sun Blade', 2, 3, 'swords', 2, { slay: { tag: 'undead', bonus: 2 }, silver: true });
  named('swordDemonbane', 'twoHandSword', 'Demon Bane', 3, 4, 'swords', 2, { slay: { tag: 'demon', bonus: 3 }, silver: true });
  named('swordDevilbane', 'longSword', 'Oathkeeper', 3, 4, 'swords', 2, { slay: { tag: 'devil', bonus: 3 }, silver: true });
  named('swordHolyAvenger', 'longSword', 'Holy Avenger', 5, 5, 'swords', 2, { cls: 'P', slay: { tag: 'evil', bonus: 2 }, fx: { save: 2, magicRes: 20 } });
  named('swordSharpness', 'longSword', 'Sword of Sharpness', 3, 4, 'swords', 2, { keen: true });
  named('swordLifeStealer', 'broadSword', 'Life Stealer', 2, 4, 'swords', 2, { leech: true });
  named('hammerDwarven', 'warHammer', 'Dwarven Thunderer', 3, 4, 'weapons', 2, { slay: { tag: 'giantkin', bonus: 3 } });
  named('axeGoblinbane', 'battleAxe', 'Goblin Cleaver', 2, 2, 'weapons', 3, { slay: { tag: 'goblin', bonus: 3 } });
  named('spearLycanbane', 'spear', 'Moon Spear', 2, 2, 'weapons', 2, { silver: true, slay: { tag: 'lycanthrope', bonus: 3 } });
  named('bowOrcbane', 'longBow', 'Orc Bane Bow', 2, 2, 'weapons', 3, { slay: { tag: 'orc', bonus: 3 } });

  /* ----- rings, cloaks and other worn magic ----- */
  function worn(id, slot, name, price, tier, cat, weight, fx, extra) {
    addItem(id, Object.assign({ t: 'm', slot, name, price, fx, cls: ALL_CLS }, extra));
    if (weight) lootAdd(cat, id, tier, weight);
  }
  for (let p = 1; p <= 3; p++) worn('ringProtection' + p, 'ring', 'Ring of Protection +' + p, 2000 * p * p, p, 'rings', 8, { ac: p, save: p });
  worn('ringRegeneration', 'ring', 'Ring of Regeneration', 20000, 3, 'rings', 2, { regen: 2 });
  worn('ringFreeAction', 'ring', 'Ring of Free Action', 6000, 2, 'rings', 4, { freeAction: true });
  worn('ringInvisibility', 'ring', 'Ring of Invisibility', 9000, 3, 'rings', 3, { invis: true });
  for (let p = 1; p <= 3; p++) worn('ringWizardry' + p, 'ring', 'Ring of Wizardry ' + ['I', 'II', 'III'][p - 1], 15000 * p, p + 2, 'rings', 2, { wizardry: [p] }, { cls: 'M' });
  worn('ringWarmth', 'ring', 'Ring of Warmth', 3000, 1, 'rings', 4, { coldRes: true });
  worn('ringFireResist', 'ring', 'Ring of Fire Resistance', 5000, 2, 'rings', 4, { fireRes: true });
  worn('ringSpellWard', 'ring', 'Ring of Spell Turning', 14000, 4, 'rings', 2, { magicRes: 30 });
  worn('ringMight', 'ring', 'Ring of the Ram', 7000, 3, 'rings', 2, { hit: 1, dmg: 1 });
  worn('ringShooting', 'ring', 'Ring of Shooting Stars', 6000, 2, 'rings', 3, { missileHit: 2 });

  for (let p = 1; p <= 3; p++) worn('cloakProtection' + p, 'cloak', 'Cloak of Protection +' + p, 1500 * p * p, p, 'misc', 6, { ac: p, save: p });
  worn('cloakElven', 'cloak', 'Elvenkind Cloak', 3000, 1, 'misc', 5, { hide: 20 });
  worn('cloakDisplacement', 'cloak', 'Cloak of Displacement', 9000, 3, 'misc', 3, { ac: 2, save: 2 });
  worn('cloakArachnid', 'cloak', 'Cloak of the Spider', 6000, 2, 'misc', 2, { poisonWard: true, save: 1 });

  worn('bootsElven', 'boots', 'Boots of Elvenkind', 2500, 1, 'misc', 5, { silent: 25 });
  worn('bootsSpeed', 'boots', 'Boots of Speed', 8000, 3, 'misc', 3, { speedBoots: true });
  worn('bootsStriding', 'boots', 'Boots of Striding', 4000, 2, 'misc', 4, { striding: true });

  worn('bracers6', 'gloves', 'Bracers of Defense AC 6', 3000, 1, 'armor', 4, { acSet: 6 });
  worn('bracers4', 'gloves', 'Bracers of Defense AC 4', 8000, 2, 'armor', 3, { acSet: 4 });
  worn('bracers2', 'gloves', 'Bracers of Defense AC 2', 18000, 4, 'armor', 2, { acSet: 2 });
  worn('gauntletsOgre', 'gloves', 'Gauntlets of Ogre Power', 6000, 2, 'misc', 4, { str: 19 }, { cls: 'FPRCT' });
  worn('gauntletsNimble', 'gloves', 'Gloves of Nimbleness', 3000, 1, 'misc', 4, { locks: 15, missileHit: 1 });

  worn('girdleGiant', 'belt', 'Girdle of Hill Giant Strength', 10000, 3, 'misc', 2, { str: 19 }, { cls: WAR });
  worn('girdleStone', 'belt', 'Girdle of Stone Giant Strength', 18000, 4, 'misc', 2, { str: 20 }, { cls: WAR });
  worn('girdleStorm', 'belt', 'Girdle of Storm Giant Strength', 40000, 5, 'misc', 1, { str: 22 }, { cls: WAR });
  worn('beltEndurance', 'belt', 'Belt of Endurance', 4000, 2, 'misc', 3, { save: 1 });

  worn('periaptPoison', 'neck', 'Periapt of Proof Against Poison', 5000, 2, 'misc', 3, { poisonImmune: true, poisonWard: true });
  worn('periaptHealth', 'neck', 'Periapt of Health', 4000, 1, 'misc', 3, { poisonWard: true, save: 1 });
  worn('amuletLife', 'neck', 'Amulet of Life Protection', 9000, 3, 'misc', 3, { drainWard: true });
  worn('broochShield', 'neck', 'Brooch of Shielding', 2500, 1, 'misc', 4, { missileWard: true });
  worn('necklaceWard', 'neck', 'Necklace of Warding', 12000, 4, 'misc', 2, { magicRes: 25, save: 1 });

  worn('stoneLuck', 'charm', 'Stone of Good Luck', 3000, 1, 'misc', 4, { save: 1 });
  worn('iounAccuracy', 'charm', 'Pale Ioun Stone', 9000, 3, 'misc', 2, { hit: 1 });
  worn('iounGuard', 'charm', 'Dusty Ioun Stone', 9000, 3, 'misc', 2, { ac: 1 });
  worn('iounVigor', 'charm', 'Pearly Ioun Stone', 14000, 4, 'misc', 2, { regen: 1 });
  worn('scarabProtection', 'charm', 'Scarab of Protection', 25000, 5, 'misc', 2, { save: 2, drainWard: true, magicRes: 15 });
  worn('charmGiantbane', 'charm', 'Giantbane Talisman', 4000, 2, 'misc', 2, { favored: { tag: 'giantkin', bonus: 2 } });
  worn('charmUndeadbane', 'charm', 'Grave Ward Talisman', 4000, 2, 'misc', 2, { favored: { tag: 'undead', bonus: 2 } });

  /* ----- potions ----- */
  function potion(id, name, price, tier, weight, use) {
    addItem(id, { t: 'p', name, price, use });
    if (weight) lootAdd('potions', id, tier, weight);
  }
  lootAdd('potions', 'potHealing', 1, 30);
  lootAdd('potions', 'potExtraHealing', 2, 18);
  lootAdd('potions', 'antivenom', 1, 10);
  potion('potSuperHealing', 'Potion of Superior Healing', 600, 4, 8, { heal: '6d8+6' });
  potion('potGiantStrength', 'Potion of Giant Strength', 400, 2, 6, { buff: 'giant' });
  potion('potSpeed', 'Potion of Speed', 300, 2, 6, { buff: 'haste' });
  potion('potInvisibility', 'Potion of Invisibility', 250, 1, 6, { buff: 'invis' });
  potion('potHeroism', 'Potion of Heroism', 300, 1, 6, { buff: 'heroism' });
  potion('potSuperHeroism', 'Potion of Super-Heroism', 700, 3, 5, { buff: 'superheroism' });
  potion('potFireResist', 'Potion of Fire Resistance', 250, 2, 5, { buff: 'fireRes' });
  potion('potColdResist', 'Potion of Cold Resistance', 250, 2, 4, { buff: 'coldRes' });
  potion('potInvulnerability', 'Potion of Invulnerability', 500, 3, 4, { buff: 'invuln' });
  potion('potStoneFlesh', 'Oil of Stoneskin', 800, 4, 3, { buff: 'stoneskin' });
  potion('potVitality', 'Potion of Vitality', 350, 3, 4, { heal: '2d8+4', antivenom: true });
  potion('elixirLife', 'Elixir of Life', 1500, 5, 3, { heal: '12d8+12', antivenom: true });
  potion('potGhostForm', 'Potion of Ghostly Form', 450, 3, 3, { buff: 'ghost' });

  /* ----- protection scrolls ----- */
  function ward(id, tag, name, tier, weight) {
    addItem(id, { t: 'x', name, price: 250 * tier, ward: tag, cls: ALL_CLS });
    lootAdd('scrolls', id, tier, weight);
  }
  ward('protUndeadScroll', 'undead', 'Scroll of Protection From Undead', 1, 8);
  ward('protLycanthropeScroll', 'lycanthrope', 'Scroll of Protection From Lycanthropes', 1, 5);
  ward('protGiantScroll', 'giantkin', 'Scroll of Protection From Giants', 2, 5);
  ward('protElementalScroll', 'elemental', 'Scroll of Protection From Elementals', 3, 4);
  ward('protDemonScroll', 'demon', 'Scroll of Protection From Demons', 3, 4);
  ward('protDevilScroll', 'devil', 'Scroll of Protection From Devils', 3, 4);
  ward('protDragonScroll', 'dragon', 'Scroll of Protection From Dragon Breath', 3, 4);
  ward('protPoisonScroll', 'vermin', 'Scroll of Protection From Vermin', 1, 4);

  /* ----- devices ----- */
  function device(id, name, price, tier, weight, cls, charges, powers, extra) {
    addItem(id, Object.assign({ t: 'd', name, price, cls, charges: undefined, fill: charges, powers }, extra));
    if (weight) lootAdd('devices', id, tier, weight);
  }
  const P = (spell, level, cost) => ({ spell, level, cost: cost || 1 });
  device('wandMissiles', 'Wand of Magic Missiles', 3000, 1, 10, 'M', [8, 20], [P('magicMissile', 5)]);
  device('wandSleep', 'Wand of Slumber', 3000, 1, 6, 'M', [6, 14], [P('sleep', 5)]);
  device('wandWeb', 'Wand of Webs', 4000, 2, 5, 'M', [6, 14], [P('web', 5)]);
  device('wandFear', 'Wand of Fear', 6000, 2, 5, 'M', [6, 12], [P('fear', 7)]);
  device('wandFire', 'Wand of Fire', 9000, 2, 6, 'M', [6, 15], [P('fireball', 6), P('burningHands', 6)]);
  device('wandFrost', 'Wand of Frost', 10000, 3, 5, 'M', [6, 12], [P('coneOfCold', 9)]);
  device('wandLightning', 'Wand of Lightning', 9000, 2, 6, 'M', [6, 15], [P('lightningBolt', 6)]);
  device('wandParalyze', 'Wand of Paralyzation', 8000, 3, 4, 'M', [5, 12], [P('holdMonster', 9)]);
  device('wandWonder', 'Wand of Wonder', 7000, 2, 3, 'M', [8, 16], [P('magicMissile', 5), P('web', 5), P('fireball', 6), P('lightningBolt', 6), P('slow', 6), P('stinkingCloud', 5)], { random: true });
  device('staffHealing', 'Staff of Healing', 12000, 2, 6, 'C', [10, 25], [P('cureLightWounds', 6), P('cureSerious', 7, 2), P('neutralizePoison', 7, 2)]);
  device('staffStriking', 'Staff of Striking', 8000, 2, 4, 'MC', [10, 20], [P('flameStrike', 9, 2), P('causeSerious', 9)]);
  device('staffPower', 'Staff of Power', 30000, 5, 3, 'M', [10, 25], [P('fireball', 12), P('lightningBolt', 12), P('coneOfCold', 12, 2), P('holdMonster', 12, 2)]);
  device('staffWizardry', 'Staff of the Magi', 45000, 5, 1, 'M', [15, 25], [P('dispelMagic', 14), P('chainLightning', 14, 2), P('deathSpell', 14, 2), P('stoneskin', 14)]);
  device('rodResurrection', 'Rod of Resurrection', 50000, 5, 2, 'C', [2, 5], [P('resurrection', 14)], { rare: true });
  device('rodSmiting', 'Rod of Smiting', 15000, 4, 3, 'C', [8, 16], [P('destruction', 13, 2), P('harm', 13)]);
  device('hornBlasting', 'Horn of Blasting', 6000, 3, 3, ALL_CLS, [3, 8], [P('iceStorm', 7)]);

  /* ----- ability books ----- */
  [['str', 'Manual of Mighty Exercise'], ['dex', 'Manual of Quickness'], ['con', 'Manual of Bodily Health'], ['int', 'Tome of Clear Thought'], ['wis', 'Tome of Understanding'], ['cha', 'Tome of Leadership']]
    .forEach(([ab, name]) => {
      const id = 'book_' + ab;
      addItem(id, { t: 'k', name, price: 10000, ability: ab });
      lootAdd('misc', id, 4, 1);
    });

  /* ----- scrolls of spells, by level ----- */
  for (const id in SPELLS) {
    const s = SPELLS[id];
    if (s.explore && id !== 'knock') continue;
    lootAdd('scrolls', 'scroll:' + id, Math.ceil(s.l / 2), s.c === 'M' ? 3 : 2, { level: s.l });
  }
})();

/* ---------- what a character's worn magic adds up to ---------- */

const Gear = (() => {
  const SLOTS = ['ring1', 'ring2', 'cloak', 'boots', 'gloves', 'belt', 'neck', 'charm'];
  const NONE = Object.freeze({});

  function fx(pc) {
    const eq = pc.eq;
    if (!eq) return NONE;
    const out = {};
    let any = false;
    const merge = (f) => {
      if (!f) return;
      any = true;
      for (const k in f) {
        const v = f[k];
        if (k === 'ac' || k === 'save' || k === 'hit' || k === 'dmg' || k === 'silent' || k === 'hide' || k === 'locks' || k === 'missileHit') out[k] = (out[k] || 0) + v;
        else if (k === 'str' || k === 'regen' || k === 'magicRes') out[k] = Math.max(out[k] || 0, v);
        else if (k === 'acSet') out[k] = out[k] === undefined ? v : Math.min(out[k], v);
        else if (k === 'wizardry') out[k] = (out[k] || []).concat(v);
        else out[k] = v;
      }
    };
    for (const slot of SLOTS) { const it = eq[slot] && item(eq[slot]); if (it) merge(it.fx); }
    for (const slot of ['melee', 'armor', 'shield']) { const it = eq[slot] && item(eq[slot]); if (it && it.fx) merge(it.fx); }
    return any ? out : NONE;
  }

  return { fx, SLOTS };
})();

/* ---------- treasure ---------- */

const Treasure = (() => {
  const CATEGORY = [[20, 'potions'], [15, 'scrolls'], [5, 'rings'], [5, 'devices'], [15, 'misc'], [15, 'armor'], [11, 'swords'], [14, 'weapons']];
  const VALUABLES = [['agate', 1], ['amber', 1], ['bloodstone', 1], ['silverTorc', 1], ['garnet', 2], ['pearl', 2], ['goldChain', 2], ['jadeFigurine', 3], ['sapphire', 3], ['rubyBrooch', 4], ['emerald', 4], ['crownDiamond', 5]];
  const tierFor = (level) => Math.max(1, Math.min(5, Math.ceil(level / 4)));

  /* One weighted entry from a category at or below the tier; newer is likelier. */
  function fromCategory(rng, cat, tier) {
    const list = [];
    for (const e of LOOT[cat]) {
      if (e.tier > tier) continue;
      const boost = e.tier === tier ? 2.5 : e.tier === tier - 1 ? 1.7 : 1;
      list.push([e.w * boost, e]);
    }
    if (!list.length) return 'potHealing';
    const e = Dice.weighted(list, rng);
    const def = ITEMS[e.id];
    if (def && def.t === 'd') return e.id + '#' + Dice.int(def.fill[0], def.fill[1], rng);
    return e.id;
  }

  const magic = (rng, tier) => fromCategory(rng, Dice.weighted(CATEGORY, rng), tier);

  function valuable(rng, tier) {
    const list = VALUABLES.filter((v) => v[1] <= tier).map((v) => [v[1] === tier ? 4 : v[1] === tier - 1 ? 3 : 1, v[0]]);
    return Dice.weighted(list, rng);
  }

  /* kind: 'chest' | 'cache' (guarded or hidden) | 'hoard' (boss) */
  function roll(rng, characterLevel, kind) {
    const L = Math.max(1, characterLevel);
    const tier = tierFor(L);
    const mult = kind === 'hoard' ? 6 : kind === 'cache' ? 2 : 1;
    const gold = Math.round((25 * Math.pow(L, 1.45) * (0.6 + rng() * 0.8) * mult) / 5) * 5;
    const items = [];
    if (kind === 'hoard') {
      const top = Math.min(5, tier + (rng() < 0.35 ? 1 : 0));
      items.push(magic(rng, top), magic(rng, tier));
      if (rng() < 0.5) items.push(magic(rng, tier));
      items.push(fromCategory(rng, 'potions', tier), valuable(rng, tier));
    } else if (kind === 'cache') {
      items.push(magic(rng, tier));
      if (rng() < 0.3) items.push(magic(rng, tier));
      if (rng() < 0.4) items.push(valuable(rng, tier));
    } else {
      const r = rng();
      if (r < 0.45) items.push(fromCategory(rng, rng() < 0.65 ? 'potions' : 'scrolls', tier));
      else if (r < 0.6) items.push(magic(rng, tier));
      if (rng() < 0.3) items.push(valuable(rng, tier));
    }
    return { gold, items };
  }

  return { roll, tierFor, magic, fromCategory, valuable, CATEGORY };
})();
