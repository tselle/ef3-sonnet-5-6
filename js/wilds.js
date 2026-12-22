'use strict';
/* The three authored regional maps of Thornwick, the Harrow Hills and the
 * Northern Moors, with their encounters, rumors and site behavior. */

MAPS.thorn_wild = {
  name: 'Thornwick Vale', overland: true,
  grid: paintRegion(30, 20, 2202, [
    ['blob', 'T', 5, 5, 5, 4], ['blob', 'T', 23, 5, 4, 3], ['blob', 'n', 24, 14, 5, 4], ['blob', '%', 8, 16, 4, 2],
    ['river', [[19, 0], [19, 6], [17, 10], [18, 15], [17, 19]]],
    ['road', [[14, 8], [14, 11], [21, 11], [27, 11]]], ['road', [[14, 11], [9, 12], [6, 9]]],
    ['border', 2],
    ['site', 'V', 14, 8], ['site', 'K', 23, 5], ['site', 'W', 5, 4], ['site', 'O', 9, 12], ['site', 'Y', 14, 3], ['site', 'M', 6, 9], ['site', 'R', 27, 11],
  ]),
  start: { x: 14, y: 9, dir: 2 },
  sites: {
    V: { name: 'Thornwick', icon: 'village', home: true, enter: { to: 'thornwick', x: 9, y: 13, dir: 0 } },
    K: { name: 'Kobold Lookout', icon: 'camp', fight: { mons: [['kobold', '1d3+3']], text: 'A lean-to on a rise, and several small sentries who have not been watching the right way.', gold: 25, items: ['potHealing'], after: 'The lookout is empty. A spoon glints in the grass.' } },
    W: { name: 'Wolf Den', icon: 'den', fight: { mons: [['wolf', 3]], text: 'Bones at the mouth of a hollow. Yellow eyes within.', gold: 18, items: ['silverTorc'], after: 'The den is quiet.' } },
    O: { name: 'Ott\u2019s Farm', icon: 'farm', text: 'Farmer Ott leans on his fork. "Kobolds come up through the old drain at night. Wish somebody would stop up the source."' },
    Y: { name: 'Wayfarer\u2019s Stone', icon: 'stones', holy: { xp: 60 }, safe: true, text: 'A worn standing stone where travelers leave bread. It is peaceful here.' },
    M: { name: 'Mother Brina\u2019s Croft', icon: 'hut', heal: true, text: 'Mother Brina has a poultice for everything and an opinion about your boots.' },
    R: { name: 'River Road', icon: 'road', road: true, text: 'The road runs on to Emberfall and the wider world. Such journeys are arranged from the village.' },
  },
  encRate: 0.7,
  enc: {
    '.': [[2, 'wolf', 2], [3, 'giantRat', '1d4'], [2, 'merchant', 1], [2, 'traveller', 1], [1, 'kobold', '1d4+1']],
    '=': [[3, 'merchant', 1], [4, 'traveller', 1], [1, 'kobold', '1d4+1']],
    T: [[3, 'wolf', '1d2+1'], [2, 'kobold', '1d4+1'], [1, 'giantCentipede', '1d3']],
    n: [[3, 'kobold', '1d4+1'], [2, 'wolf', 2]],
    '%': [[2, 'giantCentipede', '1d3+1'], [1, 'giantRat', '1d4+1']],
  },
  rumors: ['The standing stone north of the village is kind to first visitors.', 'Mother Brina west of the fields will patch you up for nothing but conversation.', 'Something small has a lookout in the north-east trees.'],
};

MAPS.cold_wild = {
  name: 'The Harrow Hills', overland: true,
  grid: paintRegion(36, 24, 3303, [
    ['blob', 'n', 9, 6, 8, 5], ['blob', 'n', 27, 8, 8, 6], ['blob', 'n', 20, 19, 7, 4], ['blob', 'T', 30, 19, 5, 3], ['blob', 'T', 4, 18, 4, 3], ['blob', '^', 17, 5, 3, 3],
    ['river', [[13, 0], [14, 8], [12, 13], [15, 18], [14, 23]]],
    ['road', [[6, 12], [6, 15], [10, 15], [20, 14], [27, 12], [31, 6]]], ['road', [[20, 14], [21, 21]]], ['road', [[20, 14], [20, 9]]],
    ['border', 2],
    ['site', 'C', 6, 12], ['site', 'V', 10, 15], ['site', 'B', 27, 12], ['site', 'O', 31, 6], ['site', 'K', 29, 19], ['site', 'S', 20, 9], ['site', 'M', 7, 4], ['site', 'R', 21, 21],
  ]),
  start: { x: 6, y: 13, dir: 2 },
  sites: {
    C: { name: 'Coldharrow', icon: 'town', home: true, enter: { to: 'cold_town', x: 11, y: 15, dir: 0 } },
    V: { name: 'Vellen', icon: 'hamlet', hamlet: true, text: 'Vellen is six houses and a sheepfold. They still have ale.' },
    B: { name: 'Bugbear Stockade', icon: 'camp', fight: { mons: [['bugbear', 3], ['goblin', 4]], text: 'A palisade of pit props ringed with trophies.', gold: 190, items: ['potHealing', 'chainMail1'], after: 'The stockade has been pulled down for firewood.' } },
    O: { name: 'Ogre Cave', icon: 'den', fight: { mons: [['ogre', 2], ['wolf', 2]], text: 'The reek reaches you long before the cave does.', gold: 240, items: ['sapphire', 'mace1'], after: 'Only the reek remains.' } },
    K: { name: 'Old Cairns', icon: 'stones', fight: { mons: [['skeleton', 5], ['barrowWight', 1]], text: 'One cairn stands open. The stones were pushed from inside.', gold: 160, items: ['longSword1', 'goldChain'], after: 'You restack the stones. They stay.' } },
    S: { name: 'Shrine of St. Brannoc', icon: 'shrine', holy: { xp: 200 }, safe: true, text: 'The miners\u2019 saint holds a lamp of undying oil.' },
    M: { name: 'Morra\u2019s Hut', icon: 'hut', heal: true, text: 'Morra looks you over, sighs and puts water on to boil.' },
    R: { name: 'South Road', icon: 'road', road: true, text: 'The south road leads out of the hills. Arrange such journeys from town.' },
  },
  encRate: 0.9,
  enc: {
    '.': [[3, 'wolf', '1d4+1'], [2, 'orc', '1d4+2'], [2, 'brigand', '1d4+2'], [2, 'merchant', 1], [1, 'traveller', 1]],
    '=': [[2, 'orc', '1d4+1'], [3, 'merchant', 1], [3, 'traveller', 1], [2, 'brigand', '1d4+1']],
    T: [[2, 'worg', '1d2'], [2, 'bugbear', '1d3'], [2, 'giantSpider', '1d3']],
    n: [[3, 'orc', '1d6+2'], [2, 'ogre', '1d2'], [2, 'bugbear', '1d3'], [1, 'barrowWight', 1, 'night'], [1, 'skeleton', '1d6', 'night']],
    '%': [[2, 'zombie', '1d6'], [1, 'ghoul', '1d3', 'night']],
  },
  rumors: ['The shrine up the north spur blesses newcomers.', 'Bugbears have walled themselves in east of the river.', 'Vellen folk will sell you a bed and tell you too much.'],
};

MAPS.rav_wild = {
  name: 'The Northern Moors', overland: true,
  grid: paintRegion(36, 24, 4404, [
    ['blob', '%', 10, 9, 8, 5], ['blob', '%', 25, 15, 9, 5], ['blob', 'n', 30, 6, 6, 5], ['blob', 'T', 6, 4, 5, 3], ['blob', 'n', 14, 20, 6, 3], ['blob', 'T', 31, 19, 4, 3],
    ['river', [[0, 13], [8, 14], [15, 12], [22, 10], [28, 12], [35, 11]]],
    ['road', [[6, 19], [8, 16], [12, 13], [17, 9], [19, 5]]], ['road', [[19, 5], [27, 4]]],
    ['border', 2],
    ['site', 'F', 6, 19], ['site', 'R', 17, 9], ['site', 'E', 27, 4], ['site', 'W', 28, 17], ['site', 'G', 10, 6], ['site', 'N', 23, 18], ['site', 'K', 4, 7], ['site', 'O', 16, 19],
  ]),
  start: { x: 6, y: 19, dir: 0 },
  sites: {
    F: { name: 'Fort Ravel', icon: 'keep', home: true, enter: { to: 'rav_fort', x: 10, y: 10, dir: 0 } },
    R: { name: 'Burned Village', icon: 'ruin', enter: { to: 'rav_moor', x: 12, y: 19, dir: 0 }, text: 'Chimneys stand where a village was. Something is moving between them.' },
    E: { name: 'The Black Keep', icon: 'blackkeep', enter: { to: 'rav_keep', x: 12, y: 17, dir: 0, need: 'q:rav_moor', locked: 'Gnashrot\u2019s trolls hold the causeway. You cannot reach the keep while their master lives.' }, text: 'A black keep on a black rock, with one causeway.' },
    W: { name: 'Worg Den', icon: 'den', fight: { mons: [['worg', 5]], text: 'A sunken lair littered with tack and boots.', gold: 280, items: ['patrolBadge', 'patrolBadge', 'potExtraHealing'], after: 'The den is empty.' } },
    G: { name: 'Gallows Hill', icon: 'gallows', fight: { mons: [['ghast', 2], ['harpy', 3]], text: 'Old ropes creak with nothing hanging from them.', gold: 240, items: ['ringProtection1', 'sapphire'], after: 'The ropes have been cut down.' } },
    N: { name: 'North Watch-post', icon: 'tower', safe: true, cache: { gold: 130, items: ['patrolBadge', 'potHealing', 'antivenom', 'silverSpear'], text: 'The patrol left a cache under the hearthstone.' }, text: 'A roofless watch-post with a sound wall to sleep against.' },
    K: { name: 'Cairn of the Old Kings', icon: 'stones', holy: { xp: 350 }, safe: true, text: 'Nine stones, nine names worn smooth. The wind goes quiet inside the ring.' },
    O: { name: 'Old Tam\u2019s Croft', icon: 'hut', heal: true, text: 'Old Tam pours something brown and strong and tends your wounds while you cough.' },
  },
  encRate: 1,
  enc: {
    '.': [[3, 'worg', '1d3'], [2, 'moorCultist', '1d4+2'], [1, 'merchant', 1], [1, 'traveller', 1], [2, 'harpy', '1d3']],
    '=': [[2, 'moorCultist', '1d4+1'], [3, 'traveller', 1], [2, 'merchant', 1], [1, 'orc', '2d4']],
    '%': [[3, 'troll', 1], [2, 'zombie', '1d6+2'], [2, 'ghast', '1d2', 'night'], [1, 'harpy', '1d4']],
    n: [[2, 'ogre', '1d3'], [2, 'worg', '1d4'], [1, 'gargoyle', '1d2', 'night'], [1, 'hellHound', '1d3', 'night']],
    T: [[2, 'worg', '1d3+1'], [2, 'ravenWitch', 1], [1, 'troll', 1]],
  },
  rumors: ['The north watch-post has a patrol cache.', 'Old Tam still lives out south of the river and asks no coin.', 'Fire stops a troll from knitting. Nothing else does.'],
};
