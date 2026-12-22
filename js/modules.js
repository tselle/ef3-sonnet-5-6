'use strict';
/* Thornwick, Coldharrow and Ravenmoor; the saga module registry, service
 * names, tier kits and story links. */

const MODULES = {};

quest('tallyBook', 'Foreman\u2019s Tally Book', 'Columns of ore weights, then names, then one word repeated.');
quest('kingSeal', 'Seal of the Iron King', 'A black iron signet as wide as your palm.');
quest('patrolBadge', 'Patrol Badge', 'A tin raven on a torn leather strap. Someone wore this.');

/* ---------- creatures ---------- */

addMonster('giantRat', { name: 'Giant Rat', hd: 0.5, ac: 7, mv: 12, atk: ['1d3'], size: 'S', ml: 7, tags: 'animal vermin', fig: 'rat #6b5a4a 1.6', lore: 'Bold in the dark and bolder in company.' });
addMonster('giantCentipede', { name: 'Giant Centipede', hd: 0.5, hp: '1d4', ac: 9, mv: 15, atk: ['1d3'], size: 'S', ml: 7, tags: 'vermin', sp: { poison: { dmg: '1d4' } }, fig: 'centipede #8a4a2a 1', lore: 'A weak venom, but it adds up.' });
addMonster('kobold', { name: 'Kobold', hd: 0.5, ac: 7, mv: 9, atk: ['1d4'], size: 'S', ml: 8, gold: '1d4', tags: 'kobold evil humanoid', fig: 'humanoid #9a5f43 2.8 kobold spear rags #4a5a3a', lore: 'Small, scaled and spiteful; they love a cellar.' });
addMonster('fireBeetle', { name: 'Fire Beetle', hd: 1.2, ac: 4, mv: 12, atk: ['2d4'], size: 'S', ml: 9, tags: 'vermin', fig: 'insect #5a2a1a 1.8 glow', lore: 'Two glands behind the head glow like coals.' });
addMonster('skarrik', { name: 'Skarrik Kettle-Crown', hd: 2, hp: '16', ac: 5, mv: 9, atk: ['1d6+1'], size: 'S', ml: 14, gold: '5d10', xp: 120, leader: true, tags: 'kobold evil humanoid', fig: 'humanoid #b0673a 3.6 kobold sword leather shield crown:kettle #7a2f22', lore: 'King of the cellar, crowned with a dented copper kettle.' });

addMonster('gorrak', { name: 'Gorrak Skullsplitter', hd: 5, hp: '40', ac: 3, mv: 12, atk: ['1d10+3'], size: 'M', ml: 16, gold: '10d20', leader: true, xp: 650, tags: 'orc evil humanoid', fig: 'humanoid #5d6e48 6.8 orc axe chain mark:skulls #5a1f1f', lore: 'His belt is strung with the helmets of the mine guard.' });
addMonster('ironKing', { name: 'The Iron King', hd: 7, hp: '52', ac: 2, mv: 9, atk: ['1d10+2'], size: 'M', ml: 20, gold: '20d20', leader: true, xp: 2000, undead: 7, tags: 'undead evil', sp: { needs: 'magic', drain: true, fearless: true }, fig: 'humanoid #7f8a86 6.8 skull sword plate glow crown:iron #2f3438', lore: 'He would not die while a single subject lived. Nobody does, down there.' });
addMonster('bugbear', { name: 'Bugbear', hd: 3.1, ac: 5, mv: 9, atk: ['2d4'], size: 'L', ml: 11, gold: '3d10', tags: 'goblin evil humanoid', fig: 'humanoid #a8793f 7.2 bear club leather #4f3b28', lore: 'Huge, hairy and unnervingly quiet.' });
addMonster('barrowWight', { name: 'Barrow Wight', hd: 4.3, ac: 5, mv: 12, atk: ['1d4+2'], ml: 20, undead: 5, gold: '4d20', tags: 'undead evil', sp: { needs: 'silver', drain: true, fearless: true }, fig: 'humanoid #8fa3a0 6.1 skull sword glow chain #2f3f3c', lore: 'The king\u2019s household, still on duty. Silver or sorcery.' });
addMonster('ghast', { name: 'Ghast', hd: 4, ac: 4, mv: 15, atk: ['1d4', '1d4', '1d8'], ml: 13, undead: 6, gold: '2d20', tags: 'undead evil', sp: { paralyze: true, elfParalyze: true }, fig: 'humanoid #7a8a6a 5.8 ghoul rags #2f2b25', lore: 'A ghoul grown fat. Even elves stiffen at its touch.' });

addMonster('troll', { name: 'Moor Troll', hd: 6.6, ac: 4, mv: 12, atk: ['1d4+4', '1d4+4', '2d6'], size: 'L', ml: 14, gold: '3d20', tags: 'giantkin troll evil', sp: { regen: 3 }, fig: 'humanoid #5d7a4a 9 troll claws rags #2f3b25', lore: 'Its wounds close as you watch. Fire and acid stay.' });
addMonster('gnashrot', { name: 'Gnashrot', hd: 8, hp: '60', ac: 3, mv: 12, atk: ['1d6+4', '1d6+4', '2d6+2'], size: 'L', ml: 17, gold: '10d20', leader: true, xp: 2400, tags: 'giantkin troll evil', sp: { regen: 3 }, fig: 'humanoid #4a6638 10 troll claws rags mark:tusk #3d2b1a', lore: 'He charges a toll on the causeway and eats the change.' });
addMonster('grull', { name: 'Grull the Hill Giant', hd: 9, hp: '72', ac: 3, mv: 12, atk: ['2d6+5'], size: 'H', ml: 15, gold: '20d20', leader: true, xp: 2800, tags: 'giantkin evil', ranged: { dmg: '2d8', range: [4, 7, 10], name: 'boulder' }, fig: 'humanoid #b59070 13 ogre club fur mark:boulders #6a5238', lore: 'He keeps a neat stack of throwing stones by the door.' });
addMonster('vharra', { name: 'Vharra the Witch-Queen', hd: 9, hp: '52', ac: 1, mv: 12, atk: ['1d8+2'], ml: 18, gold: '30d20', leader: true, xp: 4000, tags: 'human evil humanoid', sp: { needs: 'magic' }, caster: { level: 9, spells: ['magicMissile', 'magicMissile', 'mirrorImage', 'holdPersonW', 'fireball', 'lightningBolt', 'iceStorm', 'fear', 'coneOfCold'] }, fig: 'humanoid #d5c8c0 6.2 witch staff robe glow crown:raven #1d1426', lore: 'Nine winters ago she was the fort\u2019s own midwife.' });
addMonster('hellHound', { name: 'Hell Hound', hd: 4, ac: 4, mv: 12, atk: ['1d10'], size: 'M', ml: 13, tags: 'fire evil', sp: { breath: { type: 'fire', dmg: '4d4', uses: 2, range: 2 }, resist: ['fire'] }, fig: 'wolf #3a1a14 3.6 glow', lore: 'It coughs embers before it breathes.' });
addMonster('gargoyle', { name: 'Gargoyle', hd: 4.4, ac: 5, mv: 12, atk: ['1d3', '1d3', '1d6', '1d4'], ml: 11, gold: '2d20', tags: 'evil construct', sp: { needs: 'magic' }, fig: 'humanoid #77777a 6 demonface claws wings horns #55555a', lore: 'Stone until it is not. Plain steel skates off.' });
addMonster('ravenWitch', { name: 'Raven Witch', hd: 3, ac: 6, mv: 12, atk: ['1d6'], ml: 11, gold: '4d20', tags: 'human evil humanoid', caster: { level: 5, spells: ['magicMissile', 'sleep', 'blindness', 'web'] }, fig: 'humanoid #c7b3a5 5.7 witch staff robe #2a2233', lore: 'The ravens tell her who is coming.' });
addMonster('worg', { name: 'Worg', hd: 3.3, ac: 6, mv: 18, atk: ['2d4'], size: 'L', ml: 11, tags: 'animal evil', fig: 'wolf #3d3a38 5', lore: 'A wolf with a memory and a grudge.' });
addMonster('moorCultist', { name: 'Moor Zealot', hd: 2, ac: 5, mv: 12, atk: ['1d8'], ml: 12, gold: '3d10', tags: 'human evil humanoid', fig: 'humanoid #b58a70 5.9 hood sword chain #2c2438' });
addMonster('harpy', { name: 'Harpy', hd: 3, ac: 7, mv: 12, atk: ['1d3', '1d3', '1d6'], ml: 11, gold: '2d20', tags: 'evil', fig: 'bird #8a6a58 6 wings hover', lore: 'It sings in a dead relative\u2019s voice.' });

/* ---------- Thornwick ---------- */

MAPS.thornwick = {
  name: 'Thornwick', wall: 'town', floor: 'cobble', outdoor: true, safe: true,
  grid: [
    '###################',
    '#,T,,,BBB>BBB,,,T,#',
    '#,,,,,BBBDBBB,,,,,#',
    '#.................#',
    '#.BBB.HHH.,.BBBBB.#',
    '#.B1B.H2H.T.BB4BB.#',
    '#.................#',
    '#.,,F,,.....,,,,,.#',
    '#.HHH,,.....,,HHH.#',
    '#.H3H,,.....,,H5H.#',
    '#.................#',
    '#.HH.HH.,...HH.HH.#',
    '#.HH.HH.....HH.HH.#',
    '#.................#',
    '#########G#########',
  ],
  start: { x: 9, y: 13, dir: 0 },
  locs: { 1: 'inn', 2: 'store', 3: 'temple', 4: 'hall', 5: 'training' },
  stairs: { '9,1': { to: 'thorn_cellar', x: 2, y: 1, dir: 1 } },
  exit: { to: 'thorn_wild', x: 14, y: 9, dir: 0 },
  ev: {},
};

MAPS.thorn_cellar = {
  name: 'The Brewery Cellars', wall: 'brick', floor: 'flags', ceil: 'timber', height: 10,
  grid: buildMap(21, 15,
    [[1, 1, 3, 3], [6, 1, 4, 4], [13, 1, 7, 3], [1, 8, 5, 6], [7, 8, 5, 5], [15, 7, 5, 7], [11, 1, 2, 2]],
    [[2, 4, 2, 5], [2, 6, 13, 6], [7, 5, 7, 5], [13, 4, 13, 9], [3, 7, 3, 7], [10, 7, 10, 7], [14, 9, 14, 9]],
    [['<', 1, 1], ['D', 2, 4], ['D', 7, 5], ['D', 13, 4], ['D', 3, 7], ['D', 10, 7], ['L', 14, 9], ['S', 10, 2],
      ['t', 3, 2], ['a', 7, 2], ['b', 16, 2], ['c', 3, 10], ['d', 9, 10], ['e', 9, 6], ['f', 17, 10],
      ['g', 19, 1], ['h', 1, 13], ['i', 11, 12], ['j', 12, 1], ['k', 19, 13]]),
  start: { x: 2, y: 1, dir: 1 },
  stairs: { '1,1': { to: 'thornwick', x: 9, y: 3, dir: 2 } },
  keyItem: 'cellarKey', lockText: 'A stout door with a new brass lock. Someone behind it is singing, badly.',
  traps: [{ x: 6, y: 6, type: 'darts' }],
  wander: { chance: 0.02, table: [[3, [['giantRat', '1d3']]], [1, [['kobold', '1d2+1']]]] },
  ev: {
    t: { type: 'text', text: 'Sour beer and sawdust. Small bare footprints lead off between the casks.' },
    a: { type: 'enc', mons: [['giantRat', '1d3+2']], sight: 5, text: 'Rats the size of terriers boil out from behind a split cask.' },
    b: { type: 'enc', mons: [['giantCentipede', '1d2+2']], text: 'Something many-legged clicks across the damp stone.' },
    c: { type: 'enc', mons: [['kobold', 4]], items: ['cellarKey'], gold: 8, text: 'Kobolds squabble over a ring of pilfered spoons. One wears a brass key on a string.' },
    d: { type: 'enc', mons: [['fireBeetle', '1d2+1']], text: 'Red light bobs among the malt sacks.' },
    e: { type: 'enc', mons: [['kobold', '1d2+1']], text: 'Kobold sentries yip an alarm.' },
    f: { type: 'enc', mons: [['skarrik', 1], ['kobold', 3]], quest: 'thorn_kobolds', gold: 30, text: 'Upon a throne of barrels sits Skarrik, his copper kettle crown over one ear. "MINE cellar!"' },
    g: { type: 'chest', guard: 'b', text: 'A rotten crate with something solid inside.', gold: 9, items: ['agate', 'potHealing'] },
    h: { type: 'chest', guard: 'c', text: 'The kobolds\u2019 treasure heap: spoons, buttons and a few real coins.', gold: 14, items: ['antivenom'] },
    i: { type: 'chest', trap: 'needle', quest: 'thorn_ring', text: 'A little coffer with a suspiciously shiny latch.', gold: 6, items: ['marrowRing'] },
    j: { type: 'chest', text: 'A niche behind the false wall holds an oilcloth bundle.', gold: 20, items: ['dagger1', 'scroll:magicMissile'] },
    k: { type: 'chest', guard: 'f', text: 'Skarrik\u2019s royal treasury is a lidded stewpot.', gold: 45, items: ['potHealing', 'amber', 'ringProtection1'] },
  },
};

addQuest('thorn_kobolds', { name: 'The Cellar King', lead: 'Elder Maddoc', goal: 'Kill Skarrik in the cellars beneath the old brewery.',
  offer: '"Something has made itself king under my brewery. It calls itself Skarrik. Unseat it, and the village will pay."', done: '"A kettle for a crown! Well, he can keep it. Here is your silver."', gold: 150, xp: 800 });
addQuest('thorn_ring', { name: 'Widow Marrow\u2019s Ring', lead: 'Elder Maddoc', goal: 'Recover Widow Marrow\u2019s ring from the cellars.', side: true,
  offer: '"The widow says the little thieves took her wedding band. It is all she has of him."', done: '"She will weep. The good sort of weeping. Thank you."', gold: 50, xp: 200, needItem: 'marrowRing' });

/* ---------- Coldharrow ---------- */

MAPS.cold_town = {
  name: 'Coldharrow', wall: 'town', floor: 'cobble', outdoor: true, safe: true,
  grid: [
    '#######################',
    '#,,,,,,,,,>,,,,,,,,,,,#',
    '#,TT,HHH,,.,,BBB,,,TT,#',
    '#,,,,H1H,,.,,B2B,,,,,,#',
    '#.....................#',
    '#.BBBB.....F.....HHHH.#',
    '#.B3BB...........HH4H.#',
    '#.....................#',
    '#.HHH....,,,,,....BBB.#',
    '#.H5H....,,,,,....B6B.#',
    '#.....................#',
    '#.BBB.BBB.....HHH.HHH.#',
    '#.BBB.B7B.....HHH.HHH.#',
    '#.....................#',
    '#.,,,,,,,,,.,,,,,,,,,.#',
    '#.....................#',
    '###########G###########',
  ],
  start: { x: 11, y: 15, dir: 0 },
  locs: { 1: 'inn', 2: 'armory', 3: 'tavern', 4: 'apothecary', 5: 'temple', 6: 'hall', 7: 'training' },
  stairs: { '10,1': { to: 'cold_mine', x: 2, y: 1, dir: 1 } },
  exit: { to: 'cold_wild', x: 6, y: 13, dir: 0 },
  ev: {},
};

MAPS.cold_mine = {
  name: 'Deepcut Mine', wall: 'mine', floor: 'earth', ceil: 'mine', height: 9,
  grid: buildMap(25, 21,
    [[1, 1, 3, 3], [8, 1, 6, 4], [17, 1, 7, 4], [1, 8, 6, 6], [10, 8, 6, 5], [19, 8, 5, 5], [2, 16, 7, 4], [12, 16, 4, 3], [19, 15, 5, 5]],
    [[2, 4, 2, 5], [2, 6, 21, 6], [10, 5, 10, 5], [20, 5, 20, 5], [3, 7, 3, 7], [12, 7, 12, 7], [21, 7, 21, 7], [12, 13, 12, 13], [4, 14, 21, 14], [4, 15, 4, 15], [13, 15, 13, 15], [21, 15, 21, 15]],
    [['<', 1, 1], ['D', 2, 4], ['D', 10, 5], ['D', 20, 5], ['D', 3, 7], ['D', 12, 7], ['D', 21, 7], ['D', 12, 13], ['D', 4, 15], ['S', 13, 15], ['>', 22, 18],
      ['t', 3, 2], ['a', 11, 2], ['b', 20, 2], ['c', 3, 11], ['d', 13, 10], ['e', 21, 10], ['f', 5, 17],
      ['g', 23, 1], ['h', 1, 13], ['i', 2, 19], ['j', 14, 17]]),
  start: { x: 2, y: 1, dir: 1 },
  stairs: { '1,1': { to: 'cold_town', x: 10, y: 2, dir: 2 }, '22,18': { to: 'cold_barrow', x: 2, y: 1, dir: 1 } },
  traps: [{ x: 7, y: 6, type: 'stones' }, { x: 17, y: 14, type: 'pit' }],
  wander: { chance: 0.03, table: [[3, [['orc', '1d4+1']]], [2, [['hobgoblin', '1d3']]], [1, [['giantSpider', '1d2']]]] },
  ev: {
    t: { type: 'text', text: 'Pick marks, ore carts, and a smell of cook fires that no miner would have lit.' },
    a: { type: 'enc', mons: [['orc', '1d3+4'], ['orcArcher', 2]], gold: 20, text: 'Orcs have turned the hoist room into a barracks.' },
    b: { type: 'enc', mons: [['giantSpider', 3]], text: 'The old stope is silk from floor to timbering.' },
    c: { type: 'enc', mons: [['bugbear', 3]], gold: 40, text: 'Bugbears lounge among the looted lanterns.' },
    d: { type: 'enc', mons: [['hobgoblin', 5], ['orcArcher', 2]], gold: 30, text: 'Hobgoblins drive chained shadows of men toward the deep shaft.' },
    e: { type: 'enc', mons: [['ogre', 2]], gold: 60, text: 'Two ogres are using an ore cart as a stewpot.' },
    f: { type: 'enc', mons: [['gorrak', 1], ['orc', 4], ['bugbear', 1]], quest: 'cold_mine', gold: 180, items: ['potExtraHealing'], text: 'Gorrak Skullsplitter lifts an axe the length of a child. "Thane send more heads?"' },
    g: { type: 'chest', guard: 'b', text: 'A cocooned strongbox.', gold: 110, items: ['potHealing', 'garnet'] },
    h: { type: 'chest', guard: 'c', quest: 'cold_tally', trap: 'darts', text: 'The foreman\u2019s locked desk drawer, carried off intact.', gold: 45, items: ['tallyBook', 'silverShortSword'] },
    i: { type: 'chest', guard: 'f', text: 'Gorrak\u2019s plunder chest.', gold: 260, items: ['battleAxe1', 'sapphire', 'potExtraHealing'] },
    j: { type: 'chest', text: 'A survivors\u2019 cache behind a sealed drift.', gold: 120, items: ['silverMace', 'silverLongSword', 'scroll:raiseDead'] },
  },
};

MAPS.cold_barrow = {
  name: 'Barrow of the Iron King', wall: 'barrow', floor: 'earth', ceil: 'barrow', height: 11,
  grid: buildMap(25, 21,
    [[1, 1, 3, 3], [7, 1, 6, 4], [16, 1, 8, 4], [1, 8, 7, 5], [10, 8, 6, 5], [18, 8, 6, 5], [1, 15, 6, 5], [9, 16, 9, 4], [21, 16, 3, 4]],
    [[2, 4, 2, 5], [2, 6, 21, 6], [9, 5, 9, 5], [18, 5, 18, 5], [4, 7, 4, 7], [12, 7, 12, 7], [20, 7, 20, 7], [12, 13, 12, 13], [3, 14, 22, 14], [3, 13, 3, 13], [13, 14, 13, 15], [22, 15, 22, 15]],
    [['<', 1, 1], ['D', 2, 4], ['D', 9, 5], ['D', 18, 5], ['D', 4, 7], ['D', 12, 7], ['D', 20, 7], ['D', 12, 13], ['L', 13, 15], ['S', 22, 15],
      ['t', 3, 2], ['a', 10, 2], ['b', 20, 2], ['c', 4, 10], ['d', 13, 10], ['e', 21, 10], ['f', 13, 18],
      ['g', 23, 1], ['h', 23, 8], ['i', 17, 19], ['j', 23, 19]]),
  start: { x: 2, y: 1, dir: 1 },
  stairs: { '1,1': { to: 'cold_mine', x: 22, y: 17, dir: 0 } },
  keyItem: 'kingSeal', lockText: 'The throne door has no keyhole, only a round socket the width of a palm.',
  traps: [{ x: 14, y: 6, type: 'spear' }, { x: 17, y: 14, type: 'rune' }, { x: 3, y: 13, type: 'blade' }],
  wander: { chance: 0.03, table: [[3, [['skeleton', '1d4+2']]], [2, [['zombie', '1d4']]], [1, [['ghoul', '1d3']]]] },
  ev: {
    t: { type: 'text', text: 'Runes along the passage name the Iron King\u2019s household, rank by rank. None of them have a date of death.' },
    a: { type: 'enc', mons: [['skeleton', 6], ['ghoul', 1]], text: 'The household guard rises in rusted ranks.' },
    b: { type: 'enc', mons: [['ghast', 1], ['ghoul', 3]], text: 'Something in the feasting hall is still feeding.' },
    c: { type: 'enc', mons: [['barrowWight', 2]], gold: 40, text: 'Two wights keep the armory door.' },
    d: { type: 'enc', mons: [['zombie', 6]], text: 'The king\u2019s servants lurch out to welcome their guests.' },
    e: { type: 'enc', mons: [['barrowWight', 1], ['skeleton', 4]], items: ['kingSeal'], gold: 60, text: 'The seneschal turns. A black signet hangs from its neck.' },
    f: { type: 'enc', mons: [['ironKing', 1], ['barrowWight', 1], ['skeleton', 3]], quest: 'cold_king', gold: 300, items: ['emerald'], text: '"Kneel," says the Iron King, and the torches gutter.' },
    g: { type: 'chest', guard: 'b', text: 'Funeral plate heaped in a corner.', gold: 170, items: ['potExtraHealing', 'goldChain'] },
    h: { type: 'chest', guard: 'e', text: 'The king\u2019s sword rests on two stone hands, bright in the dust.', gold: 40, items: ['kingsBlade'] },
    i: { type: 'chest', guard: 'f', trap: 'gas', text: 'The royal hoard.', gold: 600, items: ['plateMail1', 'rubyBrooch', 'ringProtection2', 'potExtraHealing'] },
    j: { type: 'chest', text: 'A grave robber\u2019s last sack, a few steps short of the way out.', gold: 140, items: ['wandFear#8', 'scroll:neutralizePoison', 'daggerSilverflame'] },
  },
};

addQuest('cold_mine', { name: 'Deepcut', lead: 'Thane Bergen', goal: 'Kill Gorrak Skullsplitter in Deepcut Mine.',
  offer: '"Gorrak holds my mine, and my people in it. Take silver from Dunmore\u2019s forge and bring me his end."', done: '"The lifts can run again. Rest, eat, and then we speak of what he dug into."', gold: 500, xp: 2400 });
addQuest('cold_king', { name: 'The Iron King', lead: 'Thane Bergen', goal: 'Lay the Iron King to rest in his barrow below the mine.',
  offer: '"They broke into the barrow. The old king is awake, and he drinks the living. Put him down for good."', done: '"Then the hills are ours, and his name is only a name."', gold: 1400, xp: 6000 });
addQuest('cold_tally', { name: 'The Foreman\u2019s Tally', lead: 'Thane Bergen', goal: 'Return the foreman\u2019s tally book from Deepcut Mine.', side: true,
  offer: '"The foreman kept a book of who went down each shift. Families are asking."', done: '"Forty-one names. Now we know who to mourn."', gold: 200, xp: 800, needItem: 'tallyBook' });

/* ---------- Ravenmoor ---------- */

MAPS.rav_fort = {
  name: 'Fort Ravel', wall: 'keep', floor: 'cobble', outdoor: true, safe: true,
  grid: [
    '#####################',
    '#,,HHH,,,,,,,,BBB,,,#',
    '#,,H1H,,,F,,,,B2B,,,#',
    '#...................#',
    '#.BBB.....,,,...HHH.#',
    '#.B3B.....,,,...H4H.#',
    '#...................#',
    '#.HHH..,.......BBBB.#',
    '#.H5H..,.......B6BB.#',
    '#......,............#',
    '#...................#',
    '##########G##########',
  ],
  start: { x: 10, y: 10, dir: 0 },
  locs: { 1: 'inn', 2: 'armory', 3: 'apothecary', 4: 'temple', 5: 'training', 6: 'hall' },
  stairs: {},
  exit: { to: 'rav_wild', x: 6, y: 19, dir: 0 },
  ev: {},
};

MAPS.rav_moor = {
  name: 'The Burned Village', wall: 'ruin', floor: 'earth', outdoor: true,
  grid: [
    '#########################',
    '#,,,,,,,,,,,,,,,,,,,,,,,#',
    '#,a,BBB,,,HHH,,,,BBB,,b,#',
    '#,,,B,B,,,H,H,,,,B,B,,,,#',
    '#,,,,,,,,,,,,,,,,,,,,,,,#',
    '#,,HHH,,,,,,,,,,BB,,,,,,#',
    '#,,H.H,,,,,c,,,,BB,,HHH,#',
    '#,,,,,,,,,,,,,,,,,,,H.H,#',
    '#,,,,,,,,,,,F,,,,,,,,,,,#',
    '#,BBB,,,,,,,,,,,,,,,,,,,#',
    '#,B.B,,d,,,,,,,,,,e,,,,,#',
    '#,,g,,,,,,,,,,,,,,,,,,h,#',
    '#,,,,,,,,,HH,,HH,,,,,,,,#',
    '#,,,,,,,,,H,,,,H,,,,,,,,#',
    '#,,BBB,,,,,,,,,,,,,BBB,,#',
    '#,,B,,,,,,,,f,,,,,,,,B,,#',
    '#,,,,,,,,,,,,,,,,,,,,,,,#',
    '#,,,,,,,i,,,,,,,,,,,,,,,#',
    '#,,,,,,,,,,,,,,,,,,,,,,,#',
    '#,,,,,,,,,,,,,,,,,,,,,,,#',
    '############G############',
  ],
  start: { x: 12, y: 19, dir: 0 },
  exit: { to: 'rav_wild', x: 0, y: 0, back: true },
  wander: { chance: 0.02, table: [[2, [['worg', '1d2']]], [2, [['moorCultist', '1d3+1']]]] },
  ev: {
    a: { type: 'enc', mons: [['harpy', 3]], text: 'Harpies perch on the chimney stacks, calling in soft voices.' },
    b: { type: 'enc', mons: [['moorCultist', 4], ['ravenWitch', 1]], gold: 60, text: 'A circle of zealots chants over the village well.' },
    c: { type: 'enc', mons: [['worg', 3]], text: 'Worgs quarter the ash, noses down.' },
    d: { type: 'enc', mons: [['orc', 5], ['ogre', 1]], gold: 70, text: 'Looters are still working through the ruins.' },
    e: { type: 'enc', mons: [['hellHound', 2], ['moorCultist', 2]], text: 'Hounds with coals for eyes strain at their chains.' },
    f: { type: 'enc', mons: [['gnashrot', 1], ['troll', 1]], quest: 'rav_moor', gold: 250, items: ['potExtraHealing'], text: '"TOLL," roars Gnashrot from the causeway end. "Toll is one of you."' },
    g: { type: 'chest', text: 'A scorched sea chest in a cellar hole.', gold: 120, items: ['patrolBadge', 'patrolBadge', 'patrolBadge', 'patrolBadge', 'potHealing'] },
    h: { type: 'chest', guard: 'e', text: 'The kennel master\u2019s box.', gold: 150, items: ['potExtraHealing', 'scroll:resurrection'] },
    i: { type: 'chest', guard: 'f', text: 'Gnashrot\u2019s toll takings.', gold: 500, items: ['longSword2', 'sapphire', 'patrolBadge', 'patrolBadge'] },
  },
};

MAPS.rav_keep = {
  name: 'The Black Keep', wall: 'keep', floor: 'flags', ceil: 'stone', height: 16,
  grid: buildMap(25, 19,
    [[10, 14, 5, 4], [1, 12, 7, 6], [17, 12, 7, 6], [1, 6, 7, 4], [9, 5, 7, 6], [17, 6, 7, 4], [1, 1, 6, 3], [9, 1, 7, 2], [19, 1, 5, 3]],
    [[12, 12, 12, 13], [4, 11, 20, 11], [4, 10, 4, 10], [12, 11, 12, 11], [20, 10, 20, 10], [8, 8, 8, 8], [16, 8, 16, 8], [4, 4, 4, 5], [12, 3, 12, 4], [20, 4, 20, 5]],
    [['G', 12, 18], ['D', 12, 13], ['D', 4, 10], ['D', 20, 10], ['D', 8, 8], ['D', 16, 8], ['D', 4, 5], ['D', 12, 4], ['L', 20, 4], ['>', 22, 1],
      ['t', 11, 16], ['a', 4, 15], ['b', 20, 15], ['c', 3, 8], ['d', 12, 8], ['e', 20, 8], ['f', 12, 1],
      ['g', 1, 17], ['h', 23, 17], ['i', 1, 1], ['j', 15, 2]]),
  start: { x: 12, y: 17, dir: 0 },
  exit: { to: 'rav_wild', x: 0, y: 0, back: true },
  stairs: { '22,1': { to: 'rav_pit', x: 2, y: 1, dir: 1 } },
  keyItem: 'ironKey', lockText: 'The pit door is barred and locked from this side. They are keeping something in.',
  traps: [{ x: 7, y: 11, type: 'stones' }, { x: 17, y: 11, type: 'spear' }, { x: 12, y: 3, type: 'rune' }],
  wander: { chance: 0.02, table: [[2, [['moorCultist', '1d3+1']]], [2, [['gargoyle', 1]]], [1, [['hellHound', 1]]]] },
  ev: {
    t: { type: 'text', text: 'The gate hangs open. Above you the ceiling is lost in dark and raven droppings.' },
    a: { type: 'enc', mons: [['moorCultist', 5], ['ravenWitch', 1]], gold: 80, text: 'The guardroom stands as one.' },
    b: { type: 'enc', mons: [['troll', 2]], gold: 90, text: 'Two trolls are arguing over a shin bone.' },
    c: { type: 'enc', mons: [['gargoyle', 2]], text: 'The statues by the stair turn their heads.' },
    d: { type: 'enc', mons: [['hellHound', 3], ['moorCultist', 2]], gold: 60, text: 'Embers drift from the great hall.' },
    e: { type: 'enc', mons: [['ravenWitch', 2], ['worg', 2]], gold: 100, items: ['ironKey'], text: 'The witches\u2019 familiars rise from the rushes.' },
    f: { type: 'enc', mons: [['grull', 1], ['ogre', 1]], quest: 'rav_keep', gold: 300, items: ['potExtraHealing'], text: 'Grull hefts a boulder and grins. "Catch."' },
    g: { type: 'chest', guard: 'a', text: 'The watch captain\u2019s strongbox.', gold: 160, items: ['patrolBadge', 'patrolBadge', 'patrolBadge', 'antivenom'] },
    h: { type: 'chest', guard: 'b', text: 'A heap of things the trolls could not chew.', gold: 220, items: ['fieldPlate1', 'patrolBadge', 'ringRegeneration'] },
    i: { type: 'chest', trap: 'gas', text: 'A dusty reliquary chest.', gold: 180, items: ['maceDisruption', 'scroll:heal'] },
    j: { type: 'chest', guard: 'f', trap: 'needle', text: 'Grull\u2019s favorite box.', gold: 600, items: ['girdleGiant', 'rubyBrooch', 'patrolBadge'] },
  },
};

MAPS.rav_pit = {
  name: 'The Witch-Pit', wall: 'cave', floor: 'earth', ceil: 'cave', height: 14,
  grid: buildMap(25, 18,
    [[1, 1, 3, 3], [7, 1, 7, 4], [17, 1, 7, 4], [1, 8, 7, 4], [18, 8, 6, 4], [9, 8, 7, 4], [6, 13, 13, 4]],
    [[2, 4, 2, 6], [2, 6, 21, 6], [10, 5, 10, 5], [20, 5, 20, 5], [4, 7, 4, 7], [12, 7, 12, 7], [21, 7, 21, 7], [12, 12, 12, 12]],
    [['<', 1, 1], ['D', 10, 5], ['D', 20, 5], ['D', 4, 7], ['D', 12, 7], ['D', 21, 7], ['D', 12, 12],
      ['t', 3, 2], ['a', 11, 2], ['b', 20, 2], ['c', 3, 10], ['d', 21, 10], ['e', 12, 10], ['f', 12, 15],
      ['g', 23, 1], ['h', 23, 11], ['i', 7, 16]]),
  start: { x: 2, y: 1, dir: 1 },
  stairs: { '1,1': { to: 'rav_keep', x: 22, y: 2, dir: 2 } },
  traps: [{ x: 8, y: 6, type: 'gas' }, { x: 17, y: 6, type: 'pit' }],
  wander: { chance: 0.02, table: [[2, [['ghast', 1]]], [2, [['hellHound', 1]]], [1, [['gargoyle', 1]]]] },
  ev: {
    t: { type: 'text', text: 'The cave breathes warm air. Black feathers lie ankle deep.' },
    a: { type: 'enc', mons: [['troll', 2], ['moorCultist', 2]], text: 'Trolls squat around the first fire.' },
    b: { type: 'enc', mons: [['hellHound', 4]], text: 'The kennel pit erupts.' },
    c: { type: 'enc', mons: [['ghast', 2], ['ghoul', 3]], gold: 90, text: 'Her failures shuffle out of the bone crevices.' },
    d: { type: 'enc', mons: [['gargoyle', 3]], gold: 70, text: 'What looked like stalagmites unfold their wings.' },
    e: { type: 'enc', mons: [['ravenWitch', 3], ['moorCultist', 3]], gold: 150, items: ['potExtraHealing'], text: 'The coven has been waiting.' },
    f: { type: 'enc', mons: [['vharra', 1], ['ravenWitch', 1], ['hellHound', 2]], quest: 'rav_witch', gold: 700, items: ['crownDiamond'], text: 'Vharra looks up from the pool. "The fort sent children again," says the Witch-Queen.' },
    g: { type: 'chest', guard: 'b', text: 'A nest of stolen things.', gold: 260, items: ['patrolBadge', 'emerald', 'potExtraHealing'] },
    h: { type: 'chest', guard: 'd', text: 'Offerings left before an ugly idol.', gold: 300, items: ['cloakProtection2', 'staffStriking#15', 'scroll:raiseDead'] },
    i: { type: 'chest', guard: 'f', text: 'The Witch-Queen\u2019s coffer.', gold: 900, items: ['longSword3', 'ringWizardry1', 'jadeFigurine'] },
  },
};

addQuest('rav_moor', { name: 'The Causeway Toll', lead: 'Commander Ysolde', goal: 'Slay Gnashrot in the burned village on the moors.',
  offer: '"Nothing crosses to the keep while that troll lives. Take fire with you."', done: '"The causeway is open. Now the keep."', gold: 900, xp: 5600 });
addQuest('rav_keep', { name: 'The Black Keep', lead: 'Commander Ysolde', goal: 'Kill Grull, the giant who holds the keep.',
  offer: '"Her giant throws stones from the keep walls. Silence him and we can get below."', done: '"I heard him fall from here. So did she."', gold: 1500, xp: 8800 });
addQuest('rav_witch', { name: 'The Witch-Queen', lead: 'Commander Ysolde', goal: 'End Vharra, the Witch-Queen, in her pit.',
  offer: '"Vharra is below the keep. Plain steel will not mark her. Finish this."', done: '"The ravens left this morning. All of them. It is done."', gold: 3000, xp: 14000 });
addQuest('rav_patrol', { name: 'The Lost Patrol', lead: 'Commander Ysolde', goal: 'Recover twelve patrol badges from the moors, the keep and the pit.', side: true,
  offer: '"Twelve went out in autumn. Bring me their badges so I can write to twelve families."', done: 'The commander lays the badges in a row and counts them twice.', gold: 700, xp: 3200, needItem: 'patrolBadge', needCount: 12 });

/* ---------- module registry ---------- */

function addModule(def) {
  MODULES[def.id] = def;
  return def;
}

addModule({
  id: 'thornwick', code: 'E0', name: 'The Cellars of Thornwick', lvl: 1, levels: [1, 2], diff: 1, size: 'Short', length: 'about an hour',
  hub: 'thornwick', maps: ['thornwick', 'thorn_cellar', 'thorn_wild'], gold: 40, next: 'hollow', quests: ['thorn_kobolds'], side: ['thorn_ring'], final: 'thorn_kobolds',
  names: { inn: 'The Sleepy Hen', store: 'Hesk\u2019s General Goods', temple: 'Shrine of the Dawn', hall: 'Elder\u2019s Longhouse', training: 'Sergeant Brask\u2019s Yard', giver: 'Elder Maddoc', trainer: 'Sergeant Brask' },
  rumors: ['"Kobolds, down the brewery. Little ones. They have a big one with a pot on its head."', '"One of them wears the cellar key. Took it off the brewer himself."', '"Widow Marrow lost her ring. Check anything with a latch, and check it carefully."', '"That east wall in the cellar sounds hollow. Always has."', '"Centipedes in the dry store. Buy antivenom before you regret it."'],
  blurb: 'Something has crowned itself king beneath the village brewery. A short, gentle first job.',
  intro: 'Thornwick is a village of one street, one inn and one brewery, and the brewery has a problem. Elder Maddoc waits at the longhouse for anyone willing to go down the stairs.',
  hint: 'The Elder\u2019s Longhouse is east of the brewery. Take the commission before you go below.',
  victory: 'The cellars are quiet and the first barrel of the season is rolled out in your honor. Word of the company travels down the river road to Emberfall.',
  lose: 'The kettle-king keeps his cellar. In Thornwick they board up the brewery door and drink cider instead.',
});

addModule({
  id: 'hollow', code: 'E1', name: 'The Hollow Vaults', lvl: 1, levels: [1, 3], diff: 2, size: 'Large', length: 'several hours',
  hub: 'town', maps: ['town', 'crypt1', 'crypt2', 'wild', 'tower'], gold: 60, next: 'coldharrow', quests: ['redfang', 'reliquary', 'malvek'], side: ['gnolls'], final: 'malvek',
  names: { inn: 'The Drowsy Lantern', armory: 'Ironhand Outfitters', tavern: 'The Gilded Tankard', apothecary: 'The Gilded Mortar', temple: 'Chapel of the Morning', hall: 'Emberfall Town Hall', training: 'The Drill Yard', giver: 'Reeve Halda', trainer: 'Captain Oswin' },
  rumors: RUMORS.E1,
  blurb: 'The abbey above Emberfall burned years ago. Something under it did not.',
  intro: 'Emberfall keeps its shutters barred. Goblins come up from the ruined abbey at night, and worse things move below them. Reeve Halda has coin for anyone who will go down.',
  hint: 'Report to Reeve Halda at the town hall. The abbey stairs are at the north end of town.',
  victory: 'The vaults are still. Emberfall rings the abbey bell for the first time since the fire, and dwarf riders from Coldharrow arrive asking for the company by name.',
  lose: 'The vaults keep what they take. Emberfall bars its doors and waits for braver strangers.',
});

addModule({
  id: 'coldharrow', code: 'E2', name: 'Barrow of the Iron King', lvl: 3, levels: [3, 5], diff: 3, size: 'Medium', length: 'two to three hours',
  hub: 'cold_town', maps: ['cold_town', 'cold_mine', 'cold_barrow', 'cold_wild'], gold: 150, next: 'ravenmoor', quests: ['cold_mine', 'cold_king'], side: ['cold_tally'], final: 'cold_king',
  names: { inn: 'The Anvil and Cup', armory: 'Dunmore\u2019s Forge', tavern: 'The Lamp Room', apothecary: 'Sigga\u2019s Stillroom', temple: 'Hearth of Moradin', hall: 'The Thane\u2019s Hall', training: 'The Shield Ring', giver: 'Thane Bergen', trainer: 'Old Hrolf' },
  rumors: ['"Dunmore keeps silvered blades. You will want one before you meet anything that died already."', '"The king down there drinks the life from you. Magic bites him, plain iron does not."', '"His seneschal wears the king\u2019s seal. No seal, no throne room."', '"Gorrak keeps the foreman\u2019s things. The bugbears have the desk."', '"Morra in the hills can draw poison, if she likes your face."'],
  blurb: 'Orcs took the mine. Then they dug into something older.',
  intro: 'Coldharrow is a mining town with no miners working. Thane Bergen holds court by a cold forge and counts the days since the last shift came up.',
  hint: 'Speak with Thane Bergen. The mine adit is at the north end of town.',
  victory: 'The barrow is sealed with molten lead and the lifts run again. A rider in Fort Ravel livery waits at the inn with a sealed letter.',
  lose: 'The Iron King gains new subjects. Coldharrow empties before the thaw.',
});

addModule({
  id: 'ravenmoor', code: 'E3', name: 'The Witch-Queen of Ravenmoor', lvl: 5, levels: [5, 7], diff: 4, size: 'Large', length: 'three hours or more',
  hub: 'rav_fort', maps: ['rav_fort', 'rav_wild', 'rav_moor', 'rav_keep', 'rav_pit'], gold: 500, next: null, quests: ['rav_moor', 'rav_keep', 'rav_witch'], side: ['rav_patrol'], final: 'rav_witch',
  names: { inn: 'The Last Post', armory: 'The Fort Armory', apothecary: 'Surgeon\u2019s Stores', temple: 'The Field Chapel', hall: 'The Commander\u2019s Office', training: 'The Muster Yard', giver: 'Commander Ysolde', trainer: 'Sergeant Ulla' },
  rumors: ['"Trolls on the moor. Cut one down and it gets up, unless you burn it."', '"The stone things on the keep need a magic edge."', '"Twelve of ours went out. Their badges will be wherever the monsters keep their pickings."', '"You will not walk into the keep while Gnashrot holds the causeway."', '"Old Tam at his croft has a remedy for most things."'],
  blurb: 'Past the fort the moor belongs to her. Walk it, take her causeway, her keep, and finally her pit.',
  intro: 'Fort Ravel is the last light before the Northern Moors. Commander Ysolde has lost a patrol, a village and most of her patience.',
  hint: 'See the Commander, then leave by the south gate. The burned village lies out on the moor.',
  victory: 'The moor wind smells only of heather. Songs about the company will outlast the fort itself. The Emberwild Saga is complete.',
  lose: 'The Witch-Queen adds your badges to her nest.',
});

const CAMPAIGN = { order: ['thornwick', 'hollow', 'coldharrow', 'ravenmoor'] };

/* ---------- tier kits ---------- */

const KIT_LEVELS = [3, 5, 9, 13, 17];
const KIT_GOLD = { 3: 150, 5: 500, 9: 2000, 13: 6000, 17: 12000 };
const DIFF_NAMES = ['', 'Easy', 'Standard', 'Hard', 'Deadly'];

/* Upgraded gear for a class at a kit threshold. spec is the fighter family. */
function kitFor(cls, lvl, spec) {
  const band = KIT_LEVELS.filter((l) => lvl >= l).length;
  if (!band) return null;
  const plus = [0, 1, 1, 2, 3, 4][band];
  const armorPlus = [0, 0, 1, 2, 3, 4][band];
  const n = (base, p) => (p > 0 ? base + p : base);
  const heal = band >= 3 ? 'potExtraHealing' : 'potHealing';
  const ring = band >= 3 ? ['ringProtection' + Math.min(3, band - 2)] : [];
  const kit = { eq: {}, inv: [heal, 'antivenom'], gold: KIT_GOLD[KIT_LEVELS[band - 1]] };
  const heavy = band >= 4 ? 'fieldPlate' : band >= 2 ? 'plateMail' : 'splintMail';
  if (cls === 'F') {
    kit.eq = { melee: n(spec || 'longSword', plus), armor: n(heavy, armorPlus), shield: n('shield', armorPlus), missile: n('lightCrossbow', band >= 3 ? plus - 1 : 0) };
    kit.inv.push('silverDagger');
  } else if (cls === 'P') {
    kit.eq = { melee: n('longSword', plus), armor: n(heavy, armorPlus), shield: n('shield', armorPlus) };
    kit.inv.push('silverLongSword');
  } else if (cls === 'R') {
    kit.eq = { melee: n('longSword', plus), missile: n('longBow', plus), armor: n('studded', Math.max(1, armorPlus)) };
    kit.inv.push('silverShortSword');
  } else if (cls === 'C') {
    kit.eq = { melee: n('mace', plus), armor: n(heavy, armorPlus), shield: n('shield', armorPlus), missile: 'sling' };
    kit.inv.push(heal, 'silverMace');
  } else if (cls === 'T') {
    kit.eq = { melee: n('shortSword', plus), armor: n('leather', Math.max(1, armorPlus)), missile: n('shortBow', band >= 3 ? plus - 1 : 0) };
    kit.inv.push('silverShortSword');
    if (band >= 2) kit.eq.boots = 'bootsElven';
  } else {
    kit.eq = { melee: n('dagger', Math.min(3, plus)), missile: 'darts' };
    kit.inv.push(band >= 2 ? 'wandMissiles#' + (8 + band * 2) : 'scroll:magicMissile', 'silverDagger');
    if (band >= 2) kit.eq.ring1 = 'ringProtection' + Math.min(3, band - 1);
    if (band >= 4) kit.eq.cloak = 'cloakProtection' + Math.min(3, band - 2);
  }
  if (cls !== 'M' && ring.length) kit.eq.ring1 = ring[0];
  return kit;
}

/* Prescribed pack contents for the waiting heroes, on top of the class kit. */
const PREGEN_PACK = { aldric: ['potHealing'], seraphine: ['potHealing'], borin: ['antivenom'], lyra: ['antivenom'], pip: ['potHealing'], elowen: ['scroll:sleep'] };
