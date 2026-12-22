'use strict';
/* Base registries: items, shops, spells, creatures, maps, commissions, rumors
 * and the six waiting heroes. Includes Emberfall, the Vaults, the Emberwild and
 * the watchtower. Later scripts extend these objects. */

const ITEMS = {};
const SHOPS = {};
const SPELLS = {};
const MONSTERS = {};
const MAPS = {};
const QUESTS = {};
const RUMORS = {};

/* ---------- item helpers ---------- */

const ALL_CLS = 'FPRMCT';
const WAR = 'FPR';

function addItem(id, def) {
  if (ITEMS[id]) throw new Error('duplicate item ' + id);
  ITEMS[id] = Object.assign({ id, price: 0 }, def);
  return ITEMS[id];
}

/* melee weapon: price, hands, small/medium dmg, large dmg, speed, damage type, family, classes */
function addWeapon(id, name, price, hands, sm, lg, speed, type, family, cls, extra) {
  return addItem(id, Object.assign({ t: 'w', name, price, hands, dmg: [sm, lg], speed, type, family, base: id, cls }, extra));
}
function addMissile(id, name, price, sm, lg, range, rof, speed, type, family, cls, extra) {
  return addItem(id, Object.assign({ t: 'r', name, price, dmg: [sm, lg], range, rof, speed, type, family, base: id, cls }, extra));
}
function addArmor(id, name, price, ac, weight, cls, extra) {
  return addItem(id, Object.assign({ t: 'a', name, price, ac, weight, cls }, extra));
}

addWeapon('fist', 'Fist', 0, 1, '1d2', '1d2', 2, 'blunt', 'fist', ALL_CLS, { hidden: true });
addWeapon('dagger', 'Dagger', 2, 1, '1d4', '1d3', 2, 'pierce', 'dagger', 'FPRMT');
addWeapon('shortSword', 'Short Sword', 10, 1, '1d6', '1d8', 3, 'pierce', 'sword', 'FPRT');
addWeapon('longSword', 'Long Sword', 15, 1, '1d8', '1d12', 5, 'slash', 'sword', 'FPRT');
addWeapon('broadSword', 'Broad Sword', 12, 1, '2d4', '1d6+1', 5, 'slash', 'sword', 'FPRT');
addWeapon('bastardSword', 'Bastard Sword', 25, 1, '1d8+1', '1d12', 6, 'slash', 'sword', WAR);
addWeapon('twoHandSword', 'Two-handed Sword', 50, 2, '1d10', '3d6', 10, 'slash', 'sword', WAR);
addWeapon('handAxe', 'Hand Axe', 2, 1, '1d6', '1d4', 4, 'slash', 'axe', WAR);
addWeapon('battleAxe', 'Battle Axe', 8, 1, '1d8', '1d8+1', 7, 'slash', 'axe', WAR);
addWeapon('mace', 'Mace', 8, 1, '1d6+1', '1d6', 7, 'blunt', 'mace', 'FPRC');
addWeapon('flail', 'Flail', 15, 1, '1d6+1', '2d4', 7, 'blunt', 'flail', 'FPRC');
addWeapon('warHammer', 'War Hammer', 3, 1, '1d4+1', '1d4+1', 4, 'blunt', 'hammer', 'FPRC');
addWeapon('staff', 'Quarterstaff', 1, 2, '1d6', '1d6', 4, 'blunt', 'staff', ALL_CLS);
addWeapon('club', 'Club', 1, 1, '1d6', '1d3', 4, 'blunt', 'club', ALL_CLS.replace('M', ''));
addWeapon('spear', 'Spear', 2, 1, '1d6', '1d8', 6, 'pierce', 'spear', WAR);
addWeapon('halberd', 'Halberd', 12, 2, '1d10', '2d6', 9, 'slash', 'halberd', WAR);

addMissile('sling', 'Sling', 1, '1d4+1', '1d6+1', [4, 8, 16], 1, 6, 'blunt', 'sling', 'FPRMCT');
addMissile('shortBow', 'Short Bow', 30, '1d6', '1d6', [5, 10, 15], 2, 6, 'pierce', 'bow', 'FPRT');
addMissile('longBow', 'Long Bow', 75, '1d8', '1d8', [7, 14, 21], 2, 7, 'pierce', 'bow', WAR);
addMissile('lightCrossbow', 'Light Crossbow', 35, '1d6+1', '1d8+1', [6, 12, 18], 1, 7, 'pierce', 'crossbow', 'FPRT');
addMissile('darts', 'Darts', 2, '1d3', '1d2', [2, 3, 4], 3, 2, 'pierce', 'dart', 'FPRMT', { thrown: true });
addMissile('javelins', 'Javelins', 5, '1d6', '1d6', [2, 4, 6], 1, 4, 'pierce', 'javelin', WAR, { thrown: true });
addMissile('throwingAxes', 'Throwing Axes', 12, '1d6', '1d4', [1, 2, 3], 1, 4, 'slash', 'axe', WAR, { thrown: true });

addArmor('paddedArmor', 'Padded Armor', 4, 8, 'padded', 'FPRCT');
addArmor('leather', 'Leather Armor', 5, 8, 'leather', 'FPRCT');
addArmor('studded', 'Studded Leather', 20, 7, 'studded', 'FPRCT');
addArmor('ringMail', 'Ring Mail', 40, 7, 'medium', 'FPRC');
addArmor('scaleMail', 'Scale Mail', 60, 6, 'medium', 'FPRC');
addArmor('chainMail', 'Chain Mail', 75, 5, 'medium', 'FPRC');
addArmor('splintMail', 'Splint Mail', 120, 4, 'heavy', 'FPRC');
addArmor('bandedMail', 'Banded Mail', 200, 4, 'heavy', 'FPRC');
addArmor('plateMail', 'Plate Mail', 600, 3, 'heavy', 'FPRC');
addArmor('fieldPlate', 'Field Plate', 2000, 2, 'heavy', 'FPRC');
addArmor('fullPlate', 'Full Plate', 4000, 1, 'heavy', 'FPRC');
addItem('shield', { t: 's', name: 'Shield', price: 10, cls: 'FPRCT'.replace('T', '') });
addItem('buckler', { t: 's', name: 'Buckler', price: 3, cls: 'FPRC' });

/* silvered weapons bite creatures that shrug off ordinary steel */
function addSilver(id, baseId, price) {
  const b = ITEMS[baseId];
  addItem(id, Object.assign({}, b, { id, name: 'Silvered ' + b.name, price, silver: true }));
}
addSilver('silverDagger', 'dagger', 20);
addSilver('silverShortSword', 'shortSword', 80);
addSilver('silverLongSword', 'longSword', 150);
addSilver('silverMace', 'mace', 90);
addSilver('silverSpear', 'spear', 45);

addItem('potHealing', { t: 'p', name: 'Potion of Healing', price: 50, use: { heal: '2d4+2' } });
addItem('potExtraHealing', { t: 'p', name: 'Potion of Extra-Healing', price: 150, use: { heal: '3d8+3' } });
addItem('antivenom', { t: 'p', name: 'Vial of Antivenom', price: 40, use: { antivenom: true } });

/* valuables sell for their full worth */
[['agate', 'Banded Agate', 10], ['amber', 'Amber Bead', 25], ['bloodstone', 'Bloodstone', 50], ['garnet', 'Deep Garnet', 100],
  ['silverTorc', 'Silver Torc', 75], ['pearl', 'River Pearl', 150], ['goldChain', 'Gold Chain', 250], ['jadeFigurine', 'Jade Figurine', 400],
  ['sapphire', 'Sapphire', 500], ['rubyBrooch', 'Ruby Brooch', 800], ['emerald', 'Emerald', 1200], ['crownDiamond', 'Flawless Diamond', 2500],
].forEach(([id, name, price]) => addItem(id, { t: 'v', name, price }));

const quest = (id, name, desc) => addItem(id, { t: 'q', name, desc });
quest('cellarKey', 'Brass Cellar Key', 'A brass key greased with something unspeakable.');
quest('marrowRing', 'Widow Marrow\u2019s Ring', 'A plain gold band engraved "til the thaw".');
quest('ironKey', 'Heavy Iron Key', 'The ogre wore it on a thong like a pendant.');
quest('dawnReliquary', 'Dawn Reliquary', 'A gilt casket that is warm to the touch.');

function item(id) {
  if (!id) return null;
  if (ITEMS[id]) return ITEMS[id];
  if (id.startsWith('scroll:')) {
    const sid = id.slice(7);
    const s = SPELLS[sid];
    if (!s) return null;
    return { id, t: 'x', name: 'Scroll of ' + s.name, spell: sid, price: 100 * s.l, cls: s.c === 'M' ? 'M' : 'CP' };
  }
  const h = id.indexOf('#');
  if (h > 0) {
    const b = ITEMS[id.slice(0, h)];
    if (!b) return null;
    const charges = +id.slice(h + 1);
    return Object.assign({}, b, { id, device: id.slice(0, h), charges, name: b.name + ' (' + charges + ')', price: Math.round(b.price * Math.max(1, charges) / 10) });
  }
  return null;
}

SHOPS.store = ['dagger', 'shortSword', 'longSword', 'broadSword', 'handAxe', 'mace', 'warHammer', 'staff', 'spear', 'club', 'sling', 'shortBow', 'darts', 'paddedArmor', 'leather', 'studded', 'chainMail', 'buckler', 'shield', 'potHealing', 'antivenom', 'silverDagger'];
SHOPS.armory = ['dagger', 'shortSword', 'longSword', 'broadSword', 'bastardSword', 'twoHandSword', 'battleAxe', 'mace', 'flail', 'warHammer', 'staff', 'spear', 'halberd', 'sling', 'shortBow', 'longBow', 'lightCrossbow', 'darts', 'javelins', 'throwingAxes', 'leather', 'studded', 'ringMail', 'scaleMail', 'chainMail', 'splintMail', 'bandedMail', 'plateMail', 'buckler', 'shield', 'silverDagger', 'silverShortSword', 'silverLongSword', 'silverMace', 'silverSpear'];
SHOPS.apothecary = ['potHealing', 'potExtraHealing', 'antivenom', 'scroll:cureLightWounds', 'scroll:sleep', 'scroll:magicMissile', 'scroll:knock'];

/* ---------- spells ---------- */

/* caster, level, name, target, range in squares, extra, description */
function addSpell(id, c, l, name, tgt, range, extra, desc) {
  SPELLS[id] = Object.assign({ id, c, l, name, tgt, range, desc }, extra);
}
const M = (id, l, name, tgt, range, extra, desc) => addSpell(id, 'M', l, name, tgt, range, extra, desc);
const C = (id, l, name, tgt, range, extra, desc) => addSpell(id, 'C', l, name, tgt, range, extra, desc);

M('magicMissile', 1, 'Magic Missile', 'enemy', 12, {}, 'Unerring darts of force, 1d4+1 each: one per two caster levels, at most five. Shield stops them.');
M('sleep', 1, 'Sleep', 'area', 10, { r: 1.5 }, '2d4 hit dice of creatures fall asleep, weakest first, friend or foe. The undead cannot sleep.');
M('burningHands', 1, 'Burning Hands', 'cone', 2, { len: 2 }, 'A fan of flame: 1d3 plus 2 per caster level (max 20). Save for half.');
M('armor', 1, 'Armor', 'ally', 1, { camp: true }, 'Field armor class 6 until 8 damage plus 1 per level has been taken.');
M('shield', 1, 'Shield', 'self', 0, {}, 'Armor class 4 against blows, 2 against missiles, and Magic Missile is negated.');
M('colorSpray', 1, 'Color Spray', 'cone', 3, { len: 3 }, 'Up to 1d6 weak creatures are blinded and reel senseless unless they save.');
M('spook', 1, 'Spook', 'enemy', 6, {}, 'One foe sees a horror and flees unless it saves.');
M('stinkingCloud', 2, 'Stinking Cloud', 'area', 8, { r: 1 }, 'A lingering cloud. Anyone inside must save or retch helplessly and stagger out.');
M('mirrorImage', 2, 'Mirror Image', 'self', 0, {}, '1d4 plus 1 per three levels false images draw attacks away.');
M('strength', 2, 'Strength', 'ally', 1, { camp: true }, 'Adds 1d8 (warriors, priests) or 1d6 strength for one hour per level.');
M('knock', 2, 'Knock', 'explore', 0, { explore: true }, 'Opens a locked door while exploring. Not a combat spell.');
M('web', 2, 'Web', 'area', 8, { r: 1.5 }, 'Sticky strands hold those who fail to save and clog the squares.');
M('acidArrow', 2, 'Acid Arrow', 'enemy', 14, {}, '2d4 acid now and again each round, one extra round per three levels.');
M('invisibility', 2, 'Invisibility', 'ally', 1, {}, 'Foes cannot target the subject until they strike or cast.');
M('blindness', 2, 'Blindness', 'enemy', 10, {}, 'Save or be struck blind: -4 to hit, easier to hit.');
M('scare', 2, 'Scare', 'area', 10, { r: 1.5 }, 'Lesser creatures (under 6 hit dice) save or flee in terror.');
M('fireball', 3, 'Fireball', 'area', 12, { r: 2.3 }, '1d6 per level (max 10d6) in a wide burst, allies included. Save for half.');
M('lightningBolt', 3, 'Lightning Bolt', 'line', 8, { len: 8 }, '1d6 per level (max 10d6) along a line until blocked. Save for half.');
M('haste', 3, 'Haste', 'area', 8, { r: 2.5, friendly: true }, 'Allies in the area move and attack twice as fast. Undoes Slow.');
M('holdPersonW', 3, 'Hold Person', 'area', 10, { r: 1.5 }, 'Up to four man-sized persons save or stand rigid.');
M('slow', 3, 'Slow', 'area', 10, { r: 2.5 }, 'Foes move and attack at half speed. Undoes Haste.');
M('dispelMagic', 3, 'Dispel Magic', 'area', 10, { r: 2 }, 'Strips magical effects from everyone in the area.');
M('vampiricTouch', 3, 'Vampiric Touch', 'enemy', 1, { touch: true }, '1d6 per two levels (max 6d6) by touch; the caster gains it as temporary hit points.');
M('iceStorm', 4, 'Ice Storm', 'area', 12, { r: 2 }, '3d10 cold damage from great hailstones. No save.');
M('stoneskin', 4, 'Stoneskin', 'ally', 1, {}, 'Negates 1d4 plus 1 per two levels blows entirely.');
M('fear', 4, 'Fear', 'cone', 5, { len: 5 }, 'Everything in the cone saves or flees.');
M('coneOfCold', 5, 'Cone of Cold', 'cone', 5, { len: 5 }, '1d4+1 per level of killing cold. Save for half.');
M('holdMonster', 5, 'Hold Monster', 'area', 10, { r: 1.5 }, 'Up to four living creatures of any kind save or freeze.');
M('cloudkill', 5, 'Cloudkill', 'area', 8, { r: 1.5 }, 'A lingering poison cloud that kills the weak and gnaws the strong each round.');
M('chainLightning', 6, 'Chain Lightning', 'enemy', 12, {}, 'A bolt of 1d6 per level leaping between foes, losing a die each leap.');
M('disintegrate', 6, 'Disintegrate', 'enemy', 8, {}, 'Save or be reduced to dust.');
M('fleshToStone', 6, 'Flesh to Stone', 'enemy', 8, {}, 'Save or become a statue.');
M('deathSpell', 6, 'Death Spell', 'area', 10, { r: 2.5 }, 'Slays up to 20 hit dice of living creatures under 9 hit dice, without a save.');
M('delayedFireball', 7, 'Delayed Blast Fireball', 'area', 12, { r: 2.3 }, 'A fireball of 1d6+1 per level (max 10 dice). Save for half.');
M('fingerOfDeath', 7, 'Finger of Death', 'enemy', 10, {}, 'Save or die; 2d8+1 damage even on a save.');
M('powerStun', 7, 'Power Word Stun', 'enemy', 8, {}, 'Stuns a creature of up to 90 hit points, no save.');
M('incendiaryCloud', 8, 'Incendiary Cloud', 'area', 10, { r: 2 }, 'A burning cloud: 2d8 each round to all within, save for half.');
M('powerBlind', 8, 'Power Word Blind', 'area', 10, { r: 1.5 }, 'Blinds up to 100 hit points of creatures, weakest first.');
M('meteorSwarm', 9, 'Meteor Swarm', 'area', 14, { r: 3 }, 'Four meteors: 10d4 fire to all in the burst, save for half.');
M('powerKill', 9, 'Power Word Kill', 'enemy', 8, {}, 'Slays a creature of up to 60 hit points outright.');

C('cureLightWounds', 1, 'Cure Light Wounds', 'ally', 1, { camp: true }, 'Heals 1d8.');
C('bless', 1, 'Bless', 'area', 6, { r: 3, friendly: true }, '+1 to hit and morale for allies in the area.');
C('protectionEvil', 1, 'Protection From Evil', 'ally', 1, {}, 'Evil foes strike the subject at -2; +2 to saves against them.');
C('command', 1, 'Command', 'enemy', 6, {}, 'One foe obeys a single word and loses its next turn.');
C('causeLightWounds', 1, 'Cause Light Wounds', 'enemy', 1, { touch: true }, 'A touch that deals 1d8.');
C('magicalStone', 1, 'Magical Stone', 'enemy', 9, {}, 'Three enchanted stones, 1d4 each (2d4 against undead), rolled to hit.');
C('holdPerson', 2, 'Hold Person', 'area', 10, { r: 1.2 }, 'Up to three man-sized persons save or stand rigid.');
C('aid', 2, 'Aid', 'ally', 1, {}, '+1 to hit and 1d8 temporary hit points.');
C('slowPoison', 2, 'Slow Poison', 'ally', 1, { camp: true }, 'Delays venom one hour per caster level.');
C('silence', 2, 'Silence 15\u2032 Radius', 'area', 10, { r: 1.5 }, 'No spell can be spoken inside the hush.');
C('resistElements', 2, 'Resist Fire/Cold', 'ally', 1, {}, 'Halves fire and cold damage and adds +3 to such saves.');
C('prayer', 3, 'Prayer', 'party', 0, {}, 'Allies gain +1 to hit, damage and saves; foes suffer -1.');
C('dispelMagicC', 3, 'Dispel Magic', 'area', 8, { r: 2 }, 'Strips magical effects from everyone in the area.');
C('removeParalysis', 3, 'Remove Paralysis', 'ally', 3, { camp: true }, 'Frees the held, paralyzed or slowed.');
C('magicalVestment', 3, 'Magical Vestment', 'self', 0, {}, 'The cleric\u2019s vestments harden to armor class 5 or better.');
C('causeBlindness', 3, 'Cause Blindness', 'enemy', 8, {}, 'Save or be struck blind.');
C('cureBlindness', 3, 'Cure Blindness', 'ally', 1, { camp: true }, 'Restores sight.');
C('cureSerious', 4, 'Cure Serious Wounds', 'ally', 1, { camp: true }, 'Heals 2d8+1.');
C('neutralizePoison', 4, 'Neutralize Poison', 'ally', 1, { camp: true }, 'Destroys venom in the blood.');
C('causeSerious', 4, 'Cause Serious Wounds', 'enemy', 1, { touch: true }, 'A touch that deals 2d8+1.');
C('freeAction', 4, 'Free Action', 'ally', 1, {}, 'Proof against webs, holds, paralysis and slowing.');
C('protectionEvil10', 4, 'Protection From Evil 10\u2032 Radius', 'party', 0, {}, 'Protection From Evil on every ally close by.');
C('cureCritical', 5, 'Cure Critical Wounds', 'ally', 1, { camp: true }, 'Heals 3d8+3.');
C('flameStrike', 5, 'Flame Strike', 'area', 10, { r: 1.2 }, 'A column of holy fire: 6d8, save for half.');
C('causeCritical', 5, 'Cause Critical Wounds', 'enemy', 1, { touch: true }, 'A touch that deals 3d8+3.');
C('slayLiving', 5, 'Slay Living', 'enemy', 1, { touch: true }, 'Save or die; 2d8+1 on a save.');
C('dispelEvil', 5, 'Dispel Evil', 'enemy', 6, {}, 'Banishes an evil summoned or undead creature that fails to save.');
C('raiseDead', 5, 'Raise Dead', 'corpse', 1, { camp: true, corpse: true }, 'Returns a fallen companion at 1 hit point, if their constitution holds.');
C('heal', 6, 'Heal', 'ally', 1, { camp: true }, 'Restores all but 1d4 hit points and ends afflictions.');
C('bladeBarrier', 6, 'Blade Barrier', 'area', 8, { r: 1.5 }, 'A whirling wall of blades: 8d8 to all within, each round it lasts.');
C('harm', 6, 'Harm', 'enemy', 1, { touch: true }, 'A touch that leaves a living foe with 1d4 hit points.');
C('holyWord', 7, 'Holy Word', 'party', 0, { r: 4 }, 'Evil creatures nearby are slain, held or deafened according to their power.');
C('destruction', 7, 'Destruction', 'enemy', 6, {}, 'Save or be utterly destroyed; 8d6 even on a save.');
C('resurrection', 7, 'Resurrection', 'corpse', 1, { camp: true, corpse: true }, 'Restores any fallen companion, even a lost one, to full health.');

/* ---------- creatures of the Vaults and the Emberwild ---------- */

function addMonster(id, def) {
  if (MONSTERS[id]) throw new Error('duplicate monster ' + id);
  MONSTERS[id] = Rules.monster(id, def);
  return MONSTERS[id];
}

addMonster('wolf', { name: 'Wolf', hd: 2.2, ac: 7, mv: 18, atk: ['1d4+1'], size: 'M', ml: 10, tags: 'animal', fig: 'wolf #7a6e62 3', lore: 'Grey hunters that circle before they close.' });
addMonster('goblin', { name: 'Goblin', hd: 0.9, ac: 6, mv: 9, atk: ['1d6'], size: 'S', ml: 9, gold: '1d6', tags: 'goblin evil humanoid', fig: 'humanoid #7d8f43 3.4 goblin spear leather #5a3b2a', lore: 'Sly, cowardly alone and vicious in numbers.' });
addMonster('hobgoblin', { name: 'Hobgoblin', hd: 1.1, ac: 5, mv: 9, atk: ['1d8'], ml: 11, gold: '2d6', tags: 'goblin evil humanoid', fig: 'humanoid #a3562f 6.2 goblin sword chain shield #6b2020', lore: 'Drilled soldiers of the goblin kind.' });
addMonster('orc', { name: 'Orc', hd: 1, ac: 6, mv: 12, atk: ['1d8'], ml: 10, gold: '2d6', tags: 'orc evil humanoid', fig: 'humanoid #6d7a55 6 orc axe leather #4a3426', lore: 'Raiders who respect only the strong.' });
addMonster('orcArcher', { name: 'Orc Archer', hd: 1, ac: 7, mv: 12, atk: ['1d6'], ml: 10, gold: '2d6', tags: 'orc evil humanoid', ranged: { dmg: '1d6', range: [5, 10, 15], name: 'bow' }, fig: 'humanoid #708059 5.8 orc bow leather #3d3a2a' });
addMonster('ogre', { name: 'Ogre', hd: 4.1, ac: 5, mv: 9, atk: ['1d10+2'], size: 'L', ml: 12, gold: '3d20', tags: 'giantkin evil', fig: 'humanoid #a08060 9 ogre club fur #5d4630', lore: 'Nine feet of appetite and bad temper.' });
addMonster('redfang', { name: 'Chief Redfang', hd: 3, hp: '28', ac: 3, mv: 9, atk: ['1d8+2'], ml: 15, gold: '10d10', leader: true, xp: 250, tags: 'goblin evil humanoid', fig: 'humanoid #b0482c 6.4 goblin axe chain shield crown:iron mark:redfang #7a1d1d', lore: 'His filed tooth is painted with fresh red each dawn.' });
addMonster('skeleton', { name: 'Skeleton', hd: 1, ac: 7, mv: 12, atk: ['1d6'], ml: 20, undead: 1, tags: 'undead evil', sp: { skeletal: true, fearless: true }, fig: 'humanoid #d8d2bc 5.8 skull sword rags #6b6152', lore: 'Edged weapons pass between the bones; only blunt blows bite fully.' });
addMonster('zombie', { name: 'Zombie', hd: 2, ac: 8, mv: 6, atk: ['1d8'], ml: 20, undead: 2, tags: 'undead evil', sp: { fearless: true, slowAct: true }, fig: 'humanoid #7b8f74 5.8 zombie rags #4c4a3e', lore: 'They always strike last, and never stop.' });
addMonster('ghoul', { name: 'Ghoul', hd: 2, ac: 6, mv: 9, atk: ['1d3', '1d3', '1d6'], ml: 11, undead: 3, gold: '1d10', tags: 'undead evil', sp: { paralyze: true }, fig: 'humanoid #8d9c8a 5.4 ghoul rags #3b3b33', lore: 'Its touch locks the limbs. Elves are proof against it.' });
addMonster('cultist', { name: 'Ashen Cultist', hd: 1, ac: 6, mv: 12, atk: ['1d6'], ml: 11, gold: '3d6', tags: 'human evil humanoid', fig: 'humanoid #c9a184 5.8 hood mace robe #4a2f2f', lore: 'Ash-smeared zealots who kneel to the dead.' });
addMonster('cultAcolyte', { name: 'Ashen Acolyte', hd: 2, ac: 5, mv: 12, atk: ['1d6'], ml: 11, gold: '4d6', tags: 'human evil humanoid', caster: { level: 3, spells: ['holdPerson', 'causeLightWounds', 'causeLightWounds'] }, fig: 'humanoid #c49a7a 5.8 hood staff robe #6e2a1f' });
addMonster('malvek', { name: 'Malvek the Ashen', hd: 6, hp: '34', ac: 3, mv: 12, atk: ['1d6+1'], ml: 16, gold: '20d10', leader: true, xp: 975, tags: 'human evil humanoid', caster: { level: 6, spells: ['magicMissile', 'magicMissile', 'holdPerson', 'mirrorImage', 'lightningBolt'] }, fig: 'humanoid #b8b0a8 6.1 hood staff robe glow #2b2b33', lore: 'Once a brother of the abbey. The ash on his face is his old abbot.' });
addMonster('giantSpider', { name: 'Giant Spider', hd: 2.2, ac: 6, mv: 12, atk: ['1d6'], size: 'M', ml: 8, tags: 'animal vermin', sp: { poison: { dmg: '2d6' } }, fig: 'spider #2e2a2a 3', lore: 'Its bite festers some minutes after the wound.' });
addMonster('brigand', { name: 'Brigand', hd: 1, ac: 7, mv: 12, atk: ['1d8'], ml: 8, gold: '3d8', tags: 'human humanoid', ranged: { dmg: '1d6', range: [5, 10, 15], name: 'bow' }, fig: 'humanoid #c8996f 5.8 human sword leather #54462f' });
addMonster('brigandChief', { name: 'Brigand Captain', hd: 4, ac: 4, mv: 12, atk: ['1d8+2'], ml: 13, gold: '10d8', leader: true, tags: 'human evil humanoid', fig: 'humanoid #c28e66 6.2 human sword chain shield mark:eyepatch #6e1f1f' });
addMonster('gnoll', { name: 'Gnoll', hd: 2, ac: 5, mv: 9, atk: ['2d4'], size: 'L', ml: 11, gold: '2d8', tags: 'evil humanoid gnoll', fig: 'humanoid #9a7b4f 7.2 hyena halberd leather #4c3a22', lore: 'Hyena-headed marauders who take captives alive.' });
addMonster('packlord', { name: 'Bloodmane Packlord', hd: 5, hp: '36', ac: 3, mv: 12, atk: ['2d6'], size: 'L', ml: 15, gold: '15d10', leader: true, xp: 650, tags: 'evil humanoid gnoll', fig: 'humanoid #8c5e38 8 hyena axe chain mark:redmane #8e1b12', lore: 'His mane is stiffened with old blood.' });
addMonster('shadow', { name: 'Shadow', hd: 3.3, ac: 7, mv: 12, atk: ['1d4+1'], ml: 20, undead: 4, tags: 'undead evil', sp: { needs: 'magic', fearless: true }, fig: 'humanoid #20202c 5.6 shade glow hover #101018', lore: 'Only enchanted steel can touch it.' });
addMonster('wight', { name: 'Wight', hd: 4.3, ac: 5, mv: 12, atk: ['1d4+2'], ml: 20, undead: 5, gold: '3d20', tags: 'undead evil', sp: { needs: 'silver', drain: true, fearless: true }, fig: 'humanoid #9fb0a8 6 skull glow chain #3c4a46', lore: 'Silver or sorcery only. Its grip steals experience itself.' });

/* ---------- map building ---------- */

/* Carve a local map from rectangles of floor and single cells.
 * rooms: [x, y, w, h]; halls: [x1, y1, x2, y2]; put: [ch, x, y] */
function buildMap(w, h, rooms, halls, put, floorCh) {
  const g = [];
  for (let y = 0; y < h; y++) g.push(new Array(w).fill('#'));
  const f = floorCh || '.';
  for (const [x, y, rw, rh] of rooms) for (let j = y; j < y + rh; j++) for (let i = x; i < x + rw; i++) g[j][i] = f;
  for (const [x1, y1, x2, y2] of halls) {
    for (let y = Math.min(y1, y2); y <= Math.max(y1, y2); y++) for (let x = Math.min(x1, x2); x <= Math.max(x1, x2); x++) g[y][x] = f;
  }
  for (const [ch, x, y] of put) g[y][x] = ch;
  return g.map((r) => r.join(''));
}

/* Paint a regional map. Ops, applied in order:
 *   ['fill', ch, x, y, w, h]     ['blob', ch, cx, cy, rx, ry]
 *   ['river', [[x,y],...]]       ['road', [[x,y],...]]
 *   ['border', thickness]        ['site', ch, x, y]
 * Roads crossing rivers become bridges. */
function paintRegion(w, h, seed, ops) {
  const rng = Dice.seeded(seed);
  const g = [];
  for (let y = 0; y < h; y++) g.push(new Array(w).fill('.'));
  const inside = (x, y) => x >= 0 && y >= 0 && x < w && y < h;
  const walk = (pts, fn) => {
    for (let i = 1; i < pts.length; i++) {
      let [x, y] = pts[i - 1];
      const [tx, ty] = pts[i];
      fn(x, y);
      while (x !== tx || y !== ty) {
        const dx = tx - x, dy = ty - y;
        if (dx && (!dy || rng() < Math.abs(dx) / (Math.abs(dx) + Math.abs(dy)))) x += Math.sign(dx);
        else y += Math.sign(dy);
        fn(x, y);
      }
    }
  };
  for (const op of ops) {
    const kind = op[0];
    if (kind === 'fill') {
      const [, ch, x, y, rw, rh] = op;
      for (let j = y; j < y + rh; j++) for (let i = x; i < x + rw; i++) if (inside(i, j)) g[j][i] = ch;
    } else if (kind === 'blob') {
      const [, ch, cx, cy, rx, ry] = op;
      for (let y = 0; y < h; y++) {
        for (let x = 0; x < w; x++) {
          const d = ((x - cx) / rx) ** 2 + ((y - cy) / ry) ** 2;
          if (d < 0.7 || (d < 1.25 && rng() < 0.55)) g[y][x] = ch;
        }
      }
    } else if (kind === 'river') {
      walk(op[1], (x, y) => { if (inside(x, y)) g[y][x] = '~'; });
    } else if (kind === 'road') {
      walk(op[1], (x, y) => { if (inside(x, y)) g[y][x] = g[y][x] === '~' || g[y][x] === '+' ? '+' : '='; });
    } else if (kind === 'border') {
      const t = op[1];
      for (let y = 0; y < h; y++) {
        for (let x = 0; x < w; x++) {
          const edge = Math.min(x, y, w - 1 - x, h - 1 - y);
          if ((edge < t && g[y][x] !== '=' && g[y][x] !== '+') && (edge === 0 || rng() < 0.45)) g[y][x] = '^';
        }
      }
    } else if (kind === 'site') {
      const [, ch, x, y] = op;
      g[y][x] = ch;
    }
  }
  return g.map((r) => r.join(''));
}

/* ---------- Emberfall ---------- */

MAPS.town = {
  name: 'Emberfall', wall: 'town', floor: 'cobble', outdoor: true, safe: true,
  grid: [
    '#########################',
    '#,,,,TT,,,,,>,,,,TT,,,,,#',
    '#,,,,,,,BBB,.,BBB,,,,,,,#',
    '#,,,,,,,B,,,.,,,B,,,,,,,#',
    '#.......................#',
    '#.HHHH.HHHH.F.BBBB.BBBB.#',
    '#.H1HH.HH2H.,.B3BB.BB4B.#',
    '#.......................#',
    '#.,,,,,.....,.....,,,,,.#',
    '#.BBBB.....FF......HHHH.#',
    '#.B5BB.....,,......HH6H.#',
    '#.......................#',
    '#.HHH.HHH.......HHH.HHH.#',
    '#.HHH.HHH...,...HHH.HHH.#',
    '#.HHH.H7H...,...HHH.HHH.#',
    '#.......................#',
    '#.BBB.BBB.,,,.,.BB.BBBB.#',
    '#.BBB.BBB.......BB.BBBB.#',
    '#.........TT.TT.........#',
    '#.......................#',
    '############G############',
  ],
  start: { x: 12, y: 19, dir: 0 },
  locs: { 1: 'inn', 2: 'armory', 3: 'tavern', 4: 'apothecary', 5: 'temple', 6: 'hall', 7: 'training' },
  stairs: { '12,1': { to: 'crypt1', x: 2, y: 1, dir: 1 } },
  exit: { to: 'wild', x: 8, y: 17, dir: 0 },
  ev: {
    a: { type: 'enc', mons: [['brigand', '1d2+2']], hidden: true, gold: 25, text: 'Figures peel away from the alley walls. "Purses, friends. All of them."' },
  },
};
MAPS.town.grid[13] = MAPS.town.grid[13].slice(0, 5) + 'a' + MAPS.town.grid[13].slice(6);

MAPS.crypt1 = {
  name: 'Abbey Undercroft', wall: 'stone', floor: 'flags', ceil: 'stone', height: 10,
  grid: buildMap(25, 21,
    [[1, 1, 4, 3], [8, 1, 6, 4], [18, 1, 6, 4], [1, 8, 6, 5], [10, 8, 6, 5], [18, 8, 6, 5], [2, 16, 7, 4], [11, 16, 4, 3], [19, 16, 5, 4]],
    [[2, 4, 2, 5], [2, 6, 21, 6], [10, 5, 10, 5], [20, 5, 20, 5], [3, 7, 3, 7], [12, 7, 12, 7], [20, 7, 20, 7], [12, 13, 12, 13], [4, 14, 22, 14], [5, 15, 5, 15], [12, 15, 12, 15], [21, 15, 21, 15]],
    [['<', 1, 1], ['D', 2, 4], ['D', 10, 5], ['D', 20, 5], ['D', 3, 7], ['D', 12, 7], ['D', 20, 7], ['D', 12, 13], ['D', 5, 15], ['S', 12, 15], ['L', 21, 15], ['>', 22, 18],
      ['t', 3, 2], ['a', 11, 2], ['b', 21, 2], ['c', 3, 10], ['d', 13, 10], ['e', 21, 10], ['f', 5, 17],
      ['g', 23, 1], ['h', 1, 8], ['i', 15, 12], ['j', 23, 12], ['k', 2, 19], ['l', 13, 17]]),
  start: { x: 2, y: 1, dir: 1 },
  stairs: { '1,1': { to: 'town', x: 12, y: 2, dir: 2 }, '22,18': { to: 'crypt2', x: 2, y: 1, dir: 1 } },
  keyItem: 'ironKey', lockText: 'A banded door bars the way down. The keyhole is wide enough to take a thumb.',
  traps: [{ x: 8, y: 6, type: 'pit' }, { x: 16, y: 14, type: 'darts' }],
  wander: { chance: 0.025, table: [[3, [['goblin', '1d4+1']]], [2, [['orc', '1d3']]], [1, [['giantSpider', 1]]]] },
  ev: {
    t: { type: 'text', text: 'Cold air rises from the undercroft. Someone has painted a red fang on the lintel, and the paint is still tacky.' },
    a: { type: 'enc', mons: [['goblin', '1d3+3']], text: 'Goblins crouch over a game of knucklebones beside the old guard post.' },
    b: { type: 'enc', mons: [['giantSpider', 2]], text: 'Thick webs sag from the vault. Something heavy moves in them.' },
    c: { type: 'enc', mons: [['hobgoblin', '1d2+2']], text: 'Hobgoblin soldiers rise from their pallets and reach for steel.' },
    d: { type: 'enc', mons: [['orc', 3], ['orcArcher', 2]], text: 'A war band of orcs is arguing over plunder.' },
    e: { type: 'enc', mons: [['ogre', 1], ['goblin', 2]], items: ['ironKey'], gold: 40, text: 'An ogre lumbers up from a nest of rotting vestments, an iron key swinging at its neck.' },
    f: { type: 'enc', mons: [['redfang', 1], ['hobgoblin', 2], ['goblin', '1d3+1']], quest: 'redfang', gold: 100, items: ['potHealing'], text: 'Chief Redfang grins from a throne made of pews. "More dogs from the town. Good."' },
    g: { type: 'chest', guard: 'b', text: 'A silk-wound bundle hides a small coffer.', gold: 35, items: ['antivenom', 'bloodstone'] },
    h: { type: 'chest', text: 'A foot locker sits under the last pallet.', gold: 22, items: ['potHealing'] },
    i: { type: 'chest', trap: 'gas', text: 'A lead-sealed coffer, its seams stained green.', gold: 60, items: ['garnet', 'scroll:sleep'] },
    j: { type: 'chest', guard: 'e', text: 'The ogre\u2019s larder chest is reinforced with barrel hoops.', gold: 90, items: ['longSword1'] },
    k: { type: 'chest', guard: 'f', trap: 'needle', text: 'Redfang\u2019s war chest.', gold: 180, items: ['chainMail1', 'potExtraHealing', 'pearl'] },
    l: { type: 'chest', text: 'Behind the false wall: a sacristan\u2019s hoard, forgotten by everyone.', gold: 75, items: ['silverMace', 'scroll:cureSerious', 'goldChain'] },
  },
};

MAPS.crypt2 = {
  name: 'The Deep Vaults', wall: 'crypt', floor: 'flags', ceil: 'crypt', height: 11,
  grid: buildMap(25, 21,
    [[1, 1, 3, 3], [7, 1, 6, 4], [16, 1, 8, 4], [1, 8, 7, 6], [10, 8, 5, 4], [18, 8, 6, 5], [8, 15, 10, 5], [1, 16, 4, 4], [21, 15, 3, 4]],
    [[2, 4, 2, 5], [2, 6, 21, 6], [9, 5, 9, 5], [18, 5, 18, 5], [4, 7, 4, 7], [12, 7, 12, 7], [20, 7, 20, 7], [12, 12, 12, 12], [9, 13, 21, 13], [12, 14, 12, 14], [2, 14, 2, 15], [21, 14, 21, 14]],
    [['<', 1, 1], ['D', 2, 4], ['D', 9, 5], ['D', 18, 5], ['D', 4, 7], ['D', 12, 7], ['D', 20, 7], ['D', 12, 12], ['D', 12, 14], ['D', 2, 14], ['S', 21, 14],
      ['t', 3, 2], ['a', 10, 2], ['b', 20, 2], ['c', 4, 11], ['d', 12, 10], ['e', 21, 10], ['f', 13, 18],
      ['g', 23, 1], ['h', 1, 13], ['i', 12, 8], ['j', 23, 8], ['k', 16, 19], ['l', 23, 17]]),
  start: { x: 2, y: 1, dir: 1 },
  stairs: { '1,1': { to: 'crypt1', x: 22, y: 17, dir: 0 } },
  traps: [{ x: 14, y: 6, type: 'blade' }, { x: 17, y: 13, type: 'stones' }, { x: 2, y: 15, type: 'spear' }],
  wander: { chance: 0.03, table: [[3, [['skeleton', '1d4']]], [2, [['zombie', '1d3']]], [1, [['ghoul', '1d2']]]] },
  ev: {
    t: { type: 'text', text: 'Niches line the walls, every one of them empty. The bones have gone somewhere.' },
    a: { type: 'enc', mons: [['skeleton', '1d4+3']], text: 'The ossuary stirs. Bones knit themselves upright.' },
    b: { type: 'enc', mons: [['zombie', 4]], text: 'Dead brothers of the abbey shuffle from their slabs.' },
    c: { type: 'enc', mons: [['ghoul', 3]], sight: 5, text: 'Ghouls hunch over a fouled altar. They turn as one.' },
    d: { type: 'enc', mons: [['shadow', 1], ['skeleton', 3]], text: 'A shadow without a caster pools before the chapel altar.' },
    e: { type: 'enc', mons: [['cultist', 4], ['cultAcolyte', 1]], gold: 45, text: 'Ash-smeared cultists look up from their lectern, lips still moving.' },
    f: { type: 'enc', mons: [['malvek', 1], ['cultist', 3], ['cultAcolyte', 1], ['wight', 1]], quest: 'malvek', gold: 220, items: ['potExtraHealing', 'emerald'], text: '"You are late," says Malvek the Ashen. "The abbey has already chosen its new dawn."' },
    g: { type: 'chest', guard: 'b', text: 'A tithe box rests in the corner.', gold: 70, items: ['potHealing', 'amber'] },
    h: { type: 'chest', guard: 'c', trap: 'needle', text: 'An iron-bound coffer lies under the altar cloth.', gold: 110, items: ['silverLongSword', 'sapphire'] },
    i: { type: 'chest', guard: 'd', quest: 'reliquary', text: 'On the chapel altar stands the Dawn Reliquary, unmarked by dust.', gold: 40, items: ['dawnReliquary'] },
    j: { type: 'chest', text: 'The cult\u2019s strongbox sits beneath shelves of ruined books.', gold: 130, items: ['scroll:fireball', 'scroll:dispelMagicC', 'ringProtection1'] },
    k: { type: 'chest', guard: 'f', text: 'Malvek\u2019s own casket of treasures.', gold: 300, items: ['mace2', 'wandMissiles#12', 'rubyBrooch'] },
    l: { type: 'chest', text: 'A walled-up cell holds an abbot\u2019s last belongings.', gold: 90, items: ['shield1', 'potExtraHealing'] },
  },
};

MAPS.tower = {
  name: 'Bloodmane Watchtower', wall: 'keep', floor: 'planks', ceil: 'timber', height: 11,
  grid: buildMap(19, 15,
    [[6, 9, 7, 5], [2, 5, 15, 3], [6, 1, 7, 3]],
    [[9, 8, 9, 8], [9, 4, 9, 4]],
    [['D', 9, 8], ['D', 9, 4], ['G', 9, 14], ['a', 7, 10], ['b', 4, 6], ['c', 9, 2], ['d', 16, 5], ['e', 2, 7], ['f', 12, 1]]),
  start: { x: 9, y: 13, dir: 0 },
  exit: { to: 'wild', x: 0, y: 0, back: true },
  ev: {
    a: { type: 'enc', mons: [['gnoll', 2]], gold: 20, text: 'Gnoll sentries yelp with laughter and heft their halberds.' },
    b: { type: 'enc', mons: [['gnoll', 3], ['wolf', 2]], text: 'The pack is feeding its wolves in the long gallery.' },
    c: { type: 'enc', mons: [['packlord', 1], ['gnoll', 2]], quest: 'gnolls', gold: 120, text: 'The Bloodmane Packlord stands between you and a bound young woman. "Meat that walks in!"' },
    d: { type: 'chest', text: 'A crate of stolen goods.', gold: 45, items: ['potHealing', 'silverDagger'] },
    e: { type: 'chest', trap: 'darts', text: 'A rope-handled sea chest, oddly far from any sea.', gold: 70, items: ['silverTorc', 'antivenom'] },
    f: { type: 'chest', guard: 'c', text: 'The Packlord\u2019s trophy chest.', gold: 150, items: ['longBow1', 'cloakProtection1'] },
  },
};

MAPS.wild = {
  name: 'The Emberwild', overland: true,
  grid: paintRegion(48, 32, 1101, [
    ['blob', 'T', 8, 9, 7, 5], ['blob', 'T', 34, 7, 8, 5], ['blob', 'T', 16, 26, 7, 4], ['blob', 'n', 39, 19, 7, 6], ['blob', 'n', 22, 7, 5, 3],
    ['blob', '%', 34, 27, 8, 4], ['blob', 'T', 43, 10, 4, 6], ['blob', 'n', 6, 18, 4, 4],
    ['river', [[27, 0], [26, 7], [29, 13], [27, 19], [31, 24], [30, 31]]],
    ['road', [[8, 18], [8, 13], [14, 13], [21, 15], [28, 15], [37, 12], [46, 12]]],
    ['road', [[14, 13], [13, 22], [21, 26]]], ['road', [[21, 15], [22, 9], [20, 4]]],
    ['border', 2],
    ['site', 'E', 8, 18], ['site', 'M', 14, 13], ['site', 'W', 38, 5], ['site', 'B', 41, 23], ['site', 'H', 6, 6], ['site', 'D', 20, 4],
    ['site', 'S', 12, 27], ['site', 'F', 21, 26], ['site', 'C', 37, 27], ['site', 'P', 46, 12],
  ]),
  start: { x: 8, y: 17, dir: 0 },
  sites: {
    E: { name: 'Emberfall', icon: 'town', home: true, enter: { to: 'town', x: 12, y: 19, dir: 0 } },
    M: { name: 'Millbrook', icon: 'hamlet', hamlet: true, text: 'Millbrook\u2019s wheel creaks over the stream. The miller\u2019s wife has beds to let.' },
    W: { name: 'Bloodmane Watchtower', icon: 'tower', enter: { to: 'tower', x: 9, y: 13, dir: 0 }, text: 'A broken watchtower flies a banner of matted red hair.' },
    B: { name: 'Brigand Camp', icon: 'camp', fight: { mons: [['brigand', '1d3+3'], ['brigandChief', 1]], text: 'Canvas shelters and a cook fire. The brigands have not posted much of a watch.', gold: 160, items: ['potHealing', 'silverShortSword'], after: 'Cold ashes and slit canvas. The camp is finished.' } },
    H: { name: 'Hermit\u2019s Cottage', icon: 'hut', heal: true, text: 'An old hermit grinds herbs and does not look surprised to see you.' },
    D: { name: 'The Dawnstones', icon: 'stones', holy: { xp: 100 }, safe: true, text: 'A ring of pale stones holds the last warmth of morning.' },
    S: { name: 'Spider Hollow', icon: 'den', fight: { mons: [['giantSpider', 4]], text: 'Webs roof a sunken hollow.', gold: 55, items: ['antivenom', 'garnet'], after: 'Torn webs stir in the breeze.' } },
    F: { name: 'Hask Farmstead', icon: 'farm', reveal: 'W', text: 'Goodwife Hask grips your sleeve. "They took my Tamsin north and east, to the old tower. Please."' },
    C: { name: 'Drowned Chapel', icon: 'ruin', fight: { mons: [['zombie', 3], ['skeleton', 3]], text: 'A chapel tilts into the fen. Something wades between the pews.', gold: 90, items: ['scroll:neutralizePoison', 'silverTorc', 'daggerVenom'], after: 'The chapel is silent except for frogs.' } },
    P: { name: 'Greywater Pass', icon: 'pass', text: 'The road climbs into cloud. Other lands lie beyond; arrange such journeys from a safe town.' },
  },
  encRate: 1,
  enc: {
    '.': [[3, 'wolf', '1d3+1'], [2, 'brigand', '1d4+1'], [2, 'goblin', '2d4'], [2, 'merchant', 1], [1, 'traveller', 1]],
    '=': [[2, 'brigand', '1d4+1'], [3, 'merchant', 1], [3, 'traveller', 1], [1, 'gnoll', '1d3']],
    T: [[3, 'wolf', '1d4+1'], [2, 'giantSpider', '1d3'], [2, 'goblin', '2d4'], [1, 'ogre', 1, 'night']],
    n: [[3, 'orc', '1d4+1'], [2, 'gnoll', '1d3+1'], [1, 'ogre', 1]],
    '%': [[2, 'zombie', '1d4'], [2, 'skeleton', '1d4+1', 'night'], [1, 'ghoul', '1d3', 'night'], [1, 'giantSpider', '1d2']],
  },
  rumors: ['A pedlar swears the hermit west of the woods can draw any venom.', 'The stones up north are said to bless those who have never stood among them.', 'Smoke east of the river: brigands, and well fed by the look of it.'],
};

/* ---------- commissions of the Vaults ---------- */

function addQuest(id, def) {
  if (QUESTS[id]) throw new Error('duplicate commission ' + id);
  QUESTS[id] = Object.assign({ id }, def);
}

addQuest('redfang', { name: 'The Red Fang', lead: 'Reeve Halda', goal: 'Slay Chief Redfang in the Abbey Undercroft.',
  offer: '"Redfang\u2019s band drags our sheep and our shepherds under the abbey. Bring me an end to him."', done: '"Redfang dead. I did not dare to hope it. The town pays its debts."', gold: 250, xp: 750 });
addQuest('reliquary', { name: 'The Dawn Reliquary', lead: 'Reeve Halda', goal: 'Recover the Dawn Reliquary from the Deep Vaults and carry it to the town hall.',
  offer: '"The abbey\u2019s reliquary never left the vaults. While it lies below, the dead will not rest."', done: 'Halda bows her head over the casket and is quiet a long while.', gold: 350, xp: 1200, needItem: 'dawnReliquary' });
addQuest('malvek', { name: 'The Ashen Brother', lead: 'Reeve Halda', goal: 'Put an end to Malvek the Ashen and his circle.',
  offer: '"Brother Malvek. So it was him. He knows every stone down there. End it."', done: '"It is over. Emberfall will remember who walked into the dark for it."', gold: 800, xp: 2400 });
addQuest('gnolls', { name: 'Taken North', lead: 'Reeve Halda', goal: 'Rescue Tamsin Hask by defeating the Bloodmane Packlord.', side: true,
  offer: '"The Hask girl was carried off to the old watchtower. If you go that way, bring her home."', done: '"Tamsin is home and will not stop talking about you."', gold: 120, xp: 600, reveal: { map: 'wild', site: 'W' } });

RUMORS.E1 = ['"The goblins obey one with a red tooth. Kill him and the rest will squabble."', '"Dead things down there? Break bones with something heavy. Blades just rattle."',
  '"Old Brother Malvek vanished the winter the abbey burned. Some say he started it."', '"The ogre under the abbey wears a key. Nobody knows what it opens."',
  '"Ghouls freeze a man with a scratch. My cousin says elves shrug it off."', '"There are things that only silver will cut. The armory sells it, at a price."'];

/* ---------- the six waiting heroes ---------- */

const PREGENS = [
  { key: 'aldric', name: 'Aldric Thorne', race: 'human', cls: 'F', align: 'NG', color: '#b33a3a', spec: 'longSword', stats: { str: 17, dex: 12, con: 16, int: 10, wis: 11, cha: 12 }, eq: { melee: 'longSword', armor: 'chainMail', shield: 'shield' }, inv: [] },
  { key: 'seraphine', name: 'Seraphine Vale', race: 'human', cls: 'P', align: 'LG', color: '#c08a2e', stats: { str: 15, dex: 11, con: 14, int: 11, wis: 14, cha: 17 }, eq: { melee: 'broadSword', armor: 'chainMail', shield: 'shield' }, inv: [] },
  { key: 'borin', name: 'Borin Stonehand', race: 'dwarf', cls: 'C', align: 'LG', color: '#6f7686', stats: { str: 15, dex: 10, con: 17, int: 10, wis: 16, cha: 9 }, eq: { melee: 'mace', missile: 'sling', armor: 'chainMail', shield: 'shield' }, inv: [] },
  { key: 'lyra', name: 'Lyra Windwhisper', race: 'halfelf', cls: 'R', align: 'CG', color: '#3d8a4a', foe: 'goblin', stats: { str: 15, dex: 16, con: 15, int: 11, wis: 14, cha: 13 }, eq: { melee: 'longSword', missile: 'longBow', armor: 'studded' }, inv: [] },
  { key: 'pip', name: 'Pip Quickfinger', race: 'halfling', cls: 'T', align: 'N', color: '#8a5ab3', stats: { str: 10, dex: 18, con: 12, int: 12, wis: 10, cha: 13 }, eq: { melee: 'shortSword', missile: 'sling', armor: 'leather' }, inv: [] },
  { key: 'elowen', name: 'Elowen Starfall', race: 'elf', cls: 'M', align: 'NG', color: '#2f6db3', stats: { str: 9, dex: 16, con: 13, int: 17, wis: 11, cha: 12 }, eq: { melee: 'staff', missile: 'darts' }, inv: [] },
];
