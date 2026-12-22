'use strict';
/* The wider creature catalogue. Each row builds a stat block from HD plus
 * overrides:
 *   id|name|hd|ac|mv|attacks|size|morale|tags|themes|figure|lore
 * Special traits are keyed by id below. Themes drive the adventure generator. */

(() => {
  const ROWS = `
dungRat|Dung Rat|0.5|8|12|1d2|S|6|animal vermin|vermin|rat #5e4f3a 1.2|Filthy, and the filth is the real danger.
plagueRat|Plague Rat|1|7|12|1d4|S|8|animal vermin|vermin|rat #6a6a52 1.8|Its sores weep.
ratKingBrood|Rat-King Brood|3|6|9|1d4/1d4/1d4|M|10|animal vermin|vermin|rat #4a3c36 2.6|Many tails, one temper.
giantAnt|Giant Ant|2|3|18|2d4|S|12|vermin|vermin underdark|insect #7a3320 2|It does not know how to retreat.
soldierAnt|Soldier Ant|3|3|18|2d4+1|M|18|vermin|vermin|insect #5c1f12 3|Bred for this.
giantWasp|Giant Wasp|4|4|21|1d8|M|9|vermin|vermin|insect #c9a227 3 wings hover|The sting is as long as a dagger.
stagBeetle|Stag Beetle|7|3|6|4d4|L|9|vermin|vermin|insect #2f2a22 5 horns|Mandibles that can take a leg.
boringBeetle|Boring Beetle|5|3|6|5d4|L|9|vermin|vermin underdark|insect #3f3426 4.5|It chews timber and people alike.
bombardier|Bombardier Beetle|2.2|4|9|2d6|M|8|vermin|vermin|insect #6a2f2a 3|Its rear is the dangerous end.
caveCricket|Giant Cave Cricket|1.1|4|6|1d2|S|5|vermin|vermin underdark|insect #9a8a6a 2|Its chirping hides other sounds.
centipedeGreat|Great Centipede|2.2|5|15|1d8|M|9|vermin|vermin|centipede #a0441f 2|As long as a wagon.
whipScorpion|Whip Scorpion|4|3|9|2d4/2d4|M|10|vermin|vermin underdark|spider #3b2a20 3 tail|Sprays something that stings the eyes.
giantScorpion|Giant Scorpion|5.5|3|15|1d10/1d10/1d4|L|11|vermin|vermin beasts|spider #7a5a2a 5 tail|The tail is the last thing you notice.
wolfSpider|Wolf Spider|3|7|18|1d6+1|S|8|vermin animal|vermin|spider #6b5a44 2.5|It runs you down.
phaseSpider|Phase Spider|5.3|7|6|1d6+2|M|9|vermin|vermin underdark wizard|spider #4a3a6a 4 glow|There, then not.
huntingSpider|Huge Spider|4|6|18|1d6+2|L|9|vermin animal|vermin|spider #33282a 5|Patient in the rafters.
broodQueenSpider|Brood Spider|6|4|12|2d6|L|12|vermin|vermin|spider #52202a 6 mark:hourglass|Her egg sacs hang behind her.
carrionWorm|Carrion Crawler|3.1|3|12|1d2/1d2/1d2|L|11|vermin|vermin underdark|centipede #8a8a4a 3.5|Its feelers freeze the blood.
rotGrubMass|Writhing Grub Mass|3|8|3|1d8|M|12|vermin ooze|vermin fungus|blob #c9c2a0 2|Do not touch it barehanded.
shrieker|Shrieker|3|7|1|1d2|M|20|plant|fungus|blob #8a5a8a 5|It screams and everything comes.
violetFungus|Violet Fungus|3|7|1|1d4+2/1d4+2|M|20|plant|fungus underdark|blob #5a2a7a 5|Its branches rot flesh.
myconid|Myconid Elder|4|5|9|2d4/2d4|M|11|plant|fungus underdark|humanoid #c9b08a 6 mushroom|Speaks in spores.
myconidSprout|Myconid Sprout|1|8|9|1d4|S|8|plant|fungus|humanoid #d8c8a0 3 mushroom|Curious and easily alarmed.
sporeHulk|Spore Hulk|6|5|6|2d6/2d6|L|14|plant|fungus|humanoid #6a7a3a 8 mushroom claws|A walking garden of rot.
yellowMold|Yellow Mold|2|9|1|1d8|S|20|plant|fungus|blob #c9c23a 1|Fire is its only enemy.
brownPudding|Brown Pudding|8|5|6|3d6|L|20|ooze|fungus underdark|blob #6a4a2a 3|It eats leather first.
grayOoze|Gray Ooze|3.3|8|1|2d8|M|12|ooze|fungus underdark|blob #8a8a90 1|Looks like wet stone.
greenSlime|Green Slime|2|9|1|2d4|M|20|ooze|fungus swamp|blob #4a9a3a 1|Drips from above.
blackPudding|Black Pudding|10|6|6|3d8|L|20|ooze|underdark|blob #1c1c20 3|Cutting it makes two problems.
ochreJelly|Ochre Jelly|6|8|3|3d4|M|20|ooze|underdark vermin|blob #b07a2a 2|Seeps under doors.
gelCube|Gelatinous Cube|4|8|6|2d4|L|20|ooze|fungus wizard menagerie|blob #9ac8c0 9|You see its last meals inside.
thornCreeper|Thorn Creeper|5|6|1|1d8/1d8|L|20|plant|fungus swamp|serpent #3a6a2a 4|Vines that drink.
mudMaw|Mud Maw|6|7|3|2d8|L|16|plant|swamp|blob #5a4a30 4 horns|The bog opens its mouth.
blackBear|Black Bear|3.3|7|12|1d3/1d3/1d6|M|8|animal|beasts|beast #2b241e 4|It would rather not fight.
brownBear|Brown Bear|5.5|6|12|1d6/1d6/1d8|L|9|animal|beasts menagerie|beast #6a4628 5.5|Rearing, it brushes the rafters.
caveBear|Cave Bear|6.6|6|12|1d8/1d8/1d12|L|10|animal|beasts underdark|beast #4a3a2e 6.5|The king of any den.
wildBoar|Wild Boar|3.3|7|15|3d4|M|9|animal|beasts|beast #5a463a 3.5 horns|It keeps coming after it should stop.
dreadBoar|Dread Boar|7|6|12|3d6|L|11|animal|beasts|beast #3a2a22 5.5 horns|Tusks like plowshares.
mountainLion|Mountain Lion|3.3|6|15|1d3/1d3/1d6|M|8|animal|beasts|beast #b08a54 3.5 tail|Strikes from above.
tiger|Tiger|5.5|6|12|1d4+1/1d4+1/1d10|L|9|animal|beasts menagerie|beast #c97a2a 4.5 tail mark:stripes|Silent for something so large.
direWolf|Dire Wolf|4|6|18|2d4|L|11|animal|beasts lycanthrope|wolf #5a5450 4.8|A horse would not outrun it.
winterWolf|Winter Wolf|6|5|18|2d4+2|L|12|animal cold|frozen|wolf #d8e0e8 5 glow|Its breath frosts the floor.
hyena|Great Hyena|3|7|12|2d4|M|8|animal|beasts|wolf #8a7a54 3.4 mark:spots|It laughs at the wrong moments.
ape|Carnivorous Ape|5|6|12|1d4/1d4/1d8|L|10|animal|beasts menagerie|humanoid #3f342c 7 bear claws fur|Strong enough to bend bars.
crocodile|Crocodile|3|5|6|2d4/1d12|L|8|animal|swamp|beast #4a6a3a 2 tail|A log with intentions.
giantCrocodile|Giant Crocodile|7|4|6|3d6/2d10|H|10|animal|swamp|beast #3a5a32 3 tail|Older than the village.
giantFrog|Giant Frog|2|7|9|1d6|S|7|animal|swamp|beast #5a8a3a 2|The tongue reaches further than you think.
giantToad|Poisonous Toad|3|7|9|1d8+1|M|8|animal|swamp|beast #6a6a2a 3|Skin that burns.
constrictor|Constrictor|6.1|5|9|1d4/2d4|L|9|animal|beasts swamp menagerie|serpent #6a7a3a 4 mark:bands|Its coils are the weapon.
viper|Giant Viper|4.2|5|12|1d4+2|M|9|animal|swamp beasts|serpent #4a6a2a 3.5|Fast and unforgiving.
axeBeak|Axe Beak|3|6|18|1d3/1d3/2d4|L|9|animal|beasts|bird #8a5a3a 7|A bird that hunts riders.
giantEagle|Great Eagle|4|7|3|1d6/1d6/2d6|L|10|animal|beasts|bird #6a4a2a 7 wings hover|Proud and territorial.
stirge|Stirge|1.1|8|3|1d4|S|8|animal vermin|vermin swamp|bird #8a3a2a 1.2 wings hover|A mosquito the size of a cat.
giantBat|Giant Bat|2|8|3|1d4|S|8|animal|underdark vermin|bird #3a302c 2.5 wings hover|Blind, and it does not matter.
owlbear|Owlbear|5.2|5|12|1d6/1d6/2d6|L|12|animal|beasts menagerie wizard|beast #7a5a3a 7 mark:beak|No one admits to making them.
displacer|Shifting Panther|6|4|15|1d6+1/1d6+1|L|11|evil|menagerie wizard|beast #23304a 5 tail glow|It is never quite where you see it.
bulette|Land Shark|9|2|14|3d6/2d6/2d6|H|11|animal|beasts elemental|beast #6a6a5a 6.5 horns|The ground ripples first.
manticore|Manticore|6.3|4|12|1d3/1d3/1d8|L|12|evil|menagerie|beast #a0603a 6 wings tail|Its tail throws spikes.
chimera|Chimera|9|4|9|1d3/1d3/1d4/2d4/3d4|L|13|evil|menagerie wizard|beast #a0803a 7 wings horns tail|Three heads and no agreement.
griffon|Griffon|7|3|12|1d4/1d4/2d8|L|11|animal|menagerie|beast #b89a5a 7 wings mark:beak|Loves horseflesh.
cockatrice|Cockatrice|5|6|6|1d3|S|11|evil|menagerie wizard|bird #7a8a3a 3 wings tail|One peck and you are lawn statuary.
basilisk|Basilisk|6.1|4|6|1d10|M|12|evil|menagerie underdark|beast #5a6a4a 3 tail glow|Do not meet its eyes.
wyvern|Wyvern|7.7|3|6|2d8/1d6|H|11|dragon evil|menagerie dragon|dragon #5a6a4a 9 wings tail|Its sting outdoes its bite.
hydra5|Five-headed Hydra|5|5|9|1d8/1d8/1d8/1d8/1d8|H|14|evil|menagerie swamp dragon|serpent #3a6a5a 9 mark:heads|Count the heads twice.
hydra8|Eight-headed Hydra|8|5|9|1d10/1d10/1d10/1d10/1d10|H|15|evil|menagerie dragon|serpent #2a5a4a 11 mark:heads|It never sleeps all at once.
highwayman|Highwayman|2|6|12|1d8|M|9|human humanoid|bandits|humanoid #b88a68 5.9 human sword leather #2a2a34|Polite until he is not.
banditArcher|Bandit Archer|1|7|12|1d6|M|8|human humanoid|bandits|humanoid #c29874 5.8 hood bow leather #4a5a3a|Prefers to stay far away.
cutpurse|Cutpurse|1|7|12|1d4|M|7|human humanoid|bandits|humanoid #caa07e 5.6 hood dagger rags #3a3a44|Quick hands, quicker feet.
thug|Hired Thug|2|8|12|1d6+1|M|9|human humanoid|bandits|humanoid #b07c5c 6.1 human club leather #4f3a2a|Paid by the bruise.
deserter|Deserter Sergeant|3|4|9|1d8+1|M|11|human humanoid|bandits|humanoid #bd8d6c 6 human halberd chain #5a2a2a|He remembers his drill.
banditMage|Hedge Mage|3|8|12|1d4|M|8|human humanoid|bandits wizard|humanoid #c8a58a 5.7 hood staff robe #3a3a6a|Knows just enough to hurt.
banditLord|Reaver Lord|6|2|12|1d10+2|M|13|human humanoid evil|bandits|humanoid #a8785a 6.3 human axe plate shield #3a1a1a|He did not inherit his title.
poacher|Poacher|1.1|7|12|1d6|M|7|human humanoid|bandits beasts|humanoid #b8906a 5.8 hood bow fur #5a4a2a|Traps and a short temper.
berserker|Berserker|3|7|12|1d8+1|M|20|human humanoid|bandits frozen|humanoid #c89070 6.2 human axe fur #6a4a32|He does not check the odds.
goblinWolfrider|Goblin Outrider|2|5|18|1d6+1|M|10|goblin evil humanoid|goblinoid|humanoid #879a48 3.6 goblin spear leather #4a3a22|Rides what it cannot feed.
goblinShaman|Goblin Shaman|2|6|9|1d4|S|9|goblin evil humanoid|goblinoid|humanoid #6f8a3a 3.3 goblin staff robe crown:bone #6a2a2a|Rattles bones and means it.
goblinSkulker|Goblin Skulker|1.1|7|9|1d4|S|8|goblin evil humanoid|goblinoid underdark|humanoid #5a6a3a 3.2 goblin dagger rags #222228|Knife first, questions never.
hobCaptain|Hobgoblin Captain|5|2|9|1d10+2|M|14|goblin evil humanoid|goblinoid|humanoid #9a4a2a 6.6 goblin sword plate shield crown:iron #401818|He keeps a list of failures.
orcBrute|Orc Brute|2|5|9|1d12|M|11|orc evil humanoid|goblinoid|humanoid #5f7048 6.6 orc axe chain #3a2a1a|Bigger rations, bigger axe.
orcShaman|Orc Shaman|3|6|12|1d6|M|10|orc evil humanoid|goblinoid|humanoid #66784e 5.9 orc staff fur crown:bone #4a1a1a|Speaks for a hungry god.
orcChieftain|Orc Chieftain|4|4|12|1d10+2|M|14|orc evil humanoid|goblinoid|humanoid #526040 6.8 orc axe chain mark:scar #6a1a1a|Rules until someone stronger.
koboldTrapper|Kobold Trapper|1|6|9|1d6|S|9|kobold evil humanoid|goblinoid vermin|humanoid #a86a48 2.9 kobold sling leather #5a4a2a|Proud of the pit it dug.
koboldChampion|Kobold Champion|3|4|9|1d8+1|S|13|kobold evil humanoid|goblinoid|humanoid #8a4a32 3.8 kobold sword chain shield #2a3a5a|The biggest small thing.
bugbearChief|Bugbear Headman|6|4|9|2d6+2|L|14|goblin evil humanoid|goblinoid|humanoid #8a5a34 8 bear axe chain crown:bone #3a2a1a|Quiet, then very loud.
flind|Flind|3|5|12|2d4+1|M|12|gnoll evil humanoid|goblinoid|humanoid #8a6a3a 6.8 hyena club leather #3a2a1a|A gnoll with ambitions.
lizardfolk|Lizardfolk|2.1|5|9|1d8+1|M|11|evil humanoid reptile|swamp|humanoid #4f7a4a 6.2 lizard spear tail #6a5a2a|The fen is theirs.
lizardShaman|Lizardfolk Speaker|4|5|9|1d6|M|12|evil humanoid reptile|swamp|humanoid #3a6a52 6.4 lizard staff tail crown:bone #6a2a5a|Croaks to older things.
bullywug|Bog Croaker|1|6|9|1d8|S|9|evil humanoid|swamp|humanoid #6a8a2a 4 frog spear rags #4a3a22|Ambushes from under the duckweed.
troglodyte|Troglodyte|2|5|12|1d4/1d4/1d4|M|11|evil humanoid reptile|underdark swamp|humanoid #8a8a6a 5.8 lizard claws tail|You smell it first.
trollMarsh|Marsh Troll|6.6|4|12|1d4+4/1d4+4/2d6|L|13|giantkin troll evil|swamp giants|humanoid #4a6a5a 9 troll claws rags #2a3a2a|Green rot and sharp claws.
willowisp|Will-o'-Wisp|9|-2|18|2d8|S|16|evil|swamp|orb #9ae8d0 2 hover glow|Do not follow the lantern.
hagGreen|Fen Hag|9|1|12|1d8+2/1d8+2|M|15|evil|swamp wizard|humanoid #6a8a5a 5.6 witch claws rags glow #2a2a1a|She remembers your name.
wererat|Wererat|3.1|6|12|1d8|M|10|lycanthrope evil|lycanthrope vermin|humanoid #6a5a50 5.4 rat sword leather tail #3a2a2a|Smiles with too many teeth.
werewolf|Werewolf|4.3|5|15|2d4|M|12|lycanthrope evil|lycanthrope|humanoid #5a4a40 6.6 wolf claws fur|Only silver convinces it.
wereboar|Wereboar|5.2|4|12|2d6|L|13|lycanthrope|lycanthrope|humanoid #6a4a3a 7 boar claws fur horns|Charges without warning.
weretiger|Weretiger|6.2|3|12|1d4/1d4/1d12|L|13|lycanthrope|lycanthrope|humanoid #c87a30 7.2 tiger claws tail|Proud and very old.
werebear|Werebear|7.3|2|9|1d8/1d8/2d8|L|14|lycanthrope|lycanthrope frozen|humanoid #5a3a22 8.4 bear claws fur|Friendly in daylight.
wolfwere|Wolfwere|5.1|3|15|2d6|M|12|lycanthrope evil|lycanthrope|humanoid #3a3440 6.2 wolf sword leather glow|Sings before it bites.
packAlpha|Lycan Alpha|8|2|15|2d6+2|L|15|lycanthrope evil|lycanthrope|humanoid #2a2428 7.8 wolf claws fur mark:scar|The pack moves when it breathes.
skeletonArcher|Skeleton Archer|1|7|12|1d6|M|20|undead evil|undead|humanoid #cfc8b0 5.7 skull bow rags #4a3a2a|Never misses a night's watch.
skeletonLord|Skeleton Champion|3|3|12|1d10+2|M|20|undead evil|undead|humanoid #e0dac4 6.4 skull sword plate shield crown:iron #5a1a1a|Still wears its rank.
giantSkeleton|Giant Skeleton|4.4|4|12|2d6|L|20|undead evil|undead giants|humanoid #d0c8ac 10 skull club|Somebody had to dig that grave.
zombieHulk|Zombie Ogre|6|6|9|1d12+3|L|20|undead evil|undead|humanoid #6a7a5a 9 ogre club rags #3a3a2a|Slow, vast and tireless.
ghoulPack|Cairn Ghoul|2.1|5|12|1d4/1d4/1d6|M|12|undead evil|undead|humanoid #7a8a7a 5.2 ghoul rags|Hunts in the hours before dawn.
mummy|Mummy|6.3|3|6|1d12|M|15|undead evil|undead|humanoid #b8a878 6.2 wrap rags #8a7a4a|Dry as tinder and as patient.
spectre|Spectre|7.3|2|15|1d8|M|15|undead evil|undead|humanoid #8ab0c8 6 shade hover glow #3a5a7a|It takes years with a touch.
wraith|Wraith|5.3|4|12|1d6|M|14|undead evil|undead|humanoid #3a3a5a 6 shade hover glow #1a1a2a|A hole in the shape of a person.
vampireSpawn|Grave-born Thrall|4|4|12|1d6+4|M|13|undead evil|undead|humanoid #c0b0c0 5.9 human claws robe glow #4a0a1a|Not yet the master.
vampire|Vampire|8.3|1|12|1d6+4|M|15|undead evil|undead|humanoid #d8ccd8 6.2 human claws robe mark:fangs #2a0a14|It invites you in.
deathKnight|Death Knight|9|0|12|1d12+4|M|18|undead evil|undead devils|humanoid #6a7a70 7 skull sword plate glow horns #14161a|Oathbroken and still swearing.
lich|Lich|11|0|6|1d10|M|18|undead evil|undead wizard|humanoid #b0b898 6 skull staff robe glow crown:gold #241438|Centuries of study, none of mercy.
boneNaga|Bone Serpent|6|5|12|3d4|L|20|undead evil|undead|serpent #d8d0b8 6 glow|A spine that remembers.
corpseCandle|Corpse Candle|4|4|12|1d8|S|16|undead evil|undead swamp|orb #c8e8a0 1.5 hover glow|A flame that wants company.
hillGiant|Hill Giant|12|3|12|2d6+7|H|13|giantkin evil|giants|humanoid #b08868 13 ogre club fur|Dull, strong, hungry.
stoneGiant|Stone Giant|14|0|12|3d6+8|H|14|giantkin|giants underdark|humanoid #8a8a86 15 human club rags #5a5a5a|Throws boulders for sport.
frostGiant|Frost Giant|14|0|12|3d8+9|H|14|giantkin evil cold|giants frozen|humanoid #a8c8e0 16 human axe chain crown:iron #3a4a6a|Frost in the beard, murder in the mind.
fireGiant|Fire Giant|15|-1|12|3d10+10|H|14|giantkin evil fire|giants|humanoid #5a3a30 15 human sword plate mark:ember #8a2a0a|A smith among giants.
ettin|Ettin|10|3|12|1d10/2d6|H|14|giantkin evil|giants|humanoid #9a8468 12 ogre club fur mark:twoheads|Two heads, one bad plan.
cyclops|Cyclops|9|4|12|3d6+4|H|12|giantkin|giants|humanoid #b89878 12 cyclops club fur|Depth is hard for it.
ogreMage|Ogre Magus|5.2|4|9|1d12+4|L|13|giantkin evil|giants wizard|humanoid #6a7aa8 9.5 demonface sword robe horns #4a1a4a|Too clever for an ogre.
ogreChief|Ogre Chieftain|7|3|9|2d6+4|L|14|giantkin evil|giants goblinoid|humanoid #8a6a48 10 ogre axe chain mark:scar #3a2a1a|Largest, therefore right.
mountainTroll|Mountain Troll|10|2|12|1d8+4/1d8+4/2d8|H|15|giantkin troll evil|giants|humanoid #6a6a5a 11 troll claws rags|Grows back angrier.
icetroll|Ice Troll|2.2|8|9|1d8/1d8|L|12|giantkin troll evil cold|frozen|humanoid #b8d8e8 8 troll claws|Cold as the river under ice.
quasit|Quasit|3|2|15|1d2/1d2/1d4|S|11|demon evil|demons wizard|humanoid #7a3a6a 2 demonface claws wings tail horns hover|A small voice with bad advice.
dretch|Dretch|4|3|9|1d4/1d4/1d4+1|M|10|demon evil|demons|humanoid #c8b8a0 4.5 demonface claws rags|Wretched and resentful.
manes|Manes|1|7|3|1d2/1d2/1d4|S|20|demon evil|demons|humanoid #b0806a 3.5 ghoul claws|The lowest of the abyss.
vrock|Vulture Demon|8|0|12|1d4/1d4/1d8/1d8/1d6|L|15|demon evil|demons|humanoid #5a4a5a 8.5 beak claws wings|It screeches, then feeds.
hezrou|Toad Demon|9|-2|6|1d3/1d3/4d4|L|15|demon evil|demons|humanoid #5a6a3a 8 frog claws horns|Its stench weakens the knees.
glabrezu|Pincer Demon|10|-4|9|2d6/2d6/1d3/1d3|H|16|demon evil|demons|humanoid #8a3a2a 11 demonface claws horns|Promises everything.
nalfeshnee|Boar Demon|11|-4|9|1d4/1d4/2d4|H|17|demon evil|demons|humanoid #7a4a3a 10 boar claws wings horns|Judges, and finds you guilty.
marilith|Serpent Demon|9|-3|12|2d4/2d4/2d4/2d4/2d4|L|17|demon evil|demons|serpent #7a5a3a 8 mark:arms|Six swords, one smile.
balor|Flame Lord|13|-2|6|1d12+3/2d6|H|19|demon evil fire|demons|humanoid #7a1a10 12 demonface sword wings horns glow whip|The abyss sends its general.
succubus|Night Temptress|6|0|12|1d3/1d3|M|12|demon evil|demons|humanoid #c87a7a 5.8 human claws wings tail|Sweet until the door closes.
abyssHound|Abyssal Mastiff|6|3|15|2d8|L|14|demon evil fire|demons|wolf #5a0e0e 5 glow|Its howl finds you anywhere.
chaosSpawn|Chaos Spawn|7|4|9|2d6/2d6|L|20|demon evil|demons underdark|blob #9a3a5a 6 horns|No two limbs alike.
lemure|Lemure|2|7|3|1d3|M|20|devil evil|devils|blob #a86a5a 4|The raw clay of the pit.
imp|Imp|2.2|2|6|1d4|S|11|devil evil|devils wizard|humanoid #a02a1a 2 demonface claws wings tail horns hover|A contract with teeth.
spinagon|Spined Devil|3.3|4|6|1d4/1d4/1d4|S|11|devil evil|devils|humanoid #7a3a2a 4 demonface spear wings horns|Throws its own quills.
barbazu|Bearded Devil|6|3|15|1d2/1d2/1d8|M|14|devil evil|devils|humanoid #6a2a22 6.5 demonface halberd tail horns|Its beard writhes.
erinyes|Fallen Fury|6|2|12|2d4|M|15|devil evil|devils|humanoid #d09a8a 6 human sword wings #4a0a0a|Beauty with a rope.
cornugon|Horned Devil|10|-2|9|1d4/1d4/1d8+2|L|16|devil evil|devils|humanoid #5a1a10 9 demonface whip wings horns tail glow|Discipline, delivered.
boneDevil|Bone Devil|9|-1|15|2d4/1d6+2|L|16|devil evil|devils|humanoid #d0c0a0 9 skull spear tail wings|A skeleton with a grudge and a tail.
iceDevil|Ice Devil|11|-4|15|1d4/1d4/2d4/3d4|H|17|devil evil cold|devils frozen|insect #b0d8e8 9 horns glow|Cold calculation, literally.
pitFiend|Pit Fiend|13|-5|6|1d4/1d4/1d6/2d6|H|19|devil evil fire|devils|humanoid #8a1a0a 12 demonface club wings horns tail glow|The Nine Hells keep a ledger.
hellCat|Hell Cat|7.2|6|12|1d4+1/1d4+1/2d6|L|15|devil evil fire|devils menagerie|beast #7a2a0a 4.5 tail glow|Burns where it walks.
wyrmlingRed|Red Wyrmling|7|2|9|1d8/1d8/2d8|M|12|dragon evil fire|dragon|dragon #a02a1a 5 wings tail horns|Young, greedy, already dangerous.
wyrmlingBlack|Black Wyrmling|6|3|12|1d4/1d4/3d4|M|11|dragon evil|dragon swamp|dragon #2a2a30 4.5 wings tail horns|Drools acid.
wyrmlingWhite|White Wyrmling|5|3|12|1d6/1d6/2d8|M|11|dragon evil cold|dragon frozen|dragon #dfe8ee 4.5 wings tail|Frost on its lips.
youngGreen|Young Green Dragon|8|2|9|1d8/1d8/2d10|L|14|dragon evil|dragon|dragon #3a7a3a 8 wings tail horns|Lies as easily as it breathes.
youngBlue|Young Blue Dragon|9|1|9|1d6/1d6/3d8|L|14|dragon evil|dragon elemental|dragon #2a4a9a 8.5 wings tail horns|Storm on four legs.
adultRed|Adult Red Dragon|13|-3|9|1d10/1d10/3d10|H|17|dragon evil fire|dragon|dragon #8a1408 12 wings tail horns glow|The reason villages move.
adultWhite|Adult White Dragon|11|-1|12|1d8/1d8/2d8+4|H|15|dragon evil cold|dragon frozen|dragon #cfe0ea 11 wings tail horns|Winter with an appetite.
adultBlack|Adult Black Dragon|12|-2|12|1d6/1d6/4d6|H|16|dragon evil|dragon|dragon #18181c 11 wings tail horns|Keeps its trophies in the muck.
drake|Fire Drake|4|3|9|1d8+1|M|11|dragon fire|dragon menagerie|dragon #b0501a 4 wings tail|A pet that outgrew the house.
pseudoBasilisk|Cave Drake|6|3|12|1d6/1d6/2d6|L|13|dragon evil|dragon underdark|dragon #5a5a6a 6 tail horns|Wingless and low.
dragonCultist|Wyrm Cultist|2|5|12|1d8|M|12|human evil humanoid|dragon|humanoid #b08068 5.9 hood spear chain #7a1a0a|Believes it will be eaten last.
dragonkin|Scaled Guardian|4|3|9|1d8+2|M|15|dragon evil humanoid|dragon|humanoid #8a3a22 6.6 lizard halberd plate tail horns #5a5a22|Hatched to stand watch.
airElemental|Air Elemental|8|2|36|2d10|L|20|elemental|elemental|orb #c8e0f0 9 hover glow|A standing storm.
earthElemental|Earth Elemental|8|2|6|4d8|L|20|elemental|elemental|humanoid #7a6a4a 10 rock claws|The floor gets up.
fireElemental|Fire Elemental|8|2|12|3d8|L|20|elemental fire|elemental|blob #f07a1a 9 glow horns|It only wants more to burn.
waterElemental|Water Elemental|8|2|6|5d6|L|20|elemental|elemental swamp|blob #3a7ac0 8 glow|Drowns on dry land.
magmin|Magmin|2|4|15|1d8|S|12|elemental fire|elemental|humanoid #d0501a 3.5 rock claws glow|A walking coal.
steamMephit|Steam Mephit|3.3|7|12|1d4/1d4|S|10|elemental|elemental|humanoid #c0c8d0 3.5 demonface claws wings hover|Hisses constantly.
salamander|Salamander|7|4|9|2d8/1d6|M|15|elemental fire evil|elemental|serpent #e06010 6 glow mark:arms|A spear in one hand, a coil for the other.
xorn|Stone Devourer|7.7|-2|9|1d3/1d3/1d3/6d4|M|13|elemental|elemental underdark|orb #8a7a6a 5 claws|It smells your coins.
iceMephit|Ice Mephit|3|6|12|1d4/1d4|S|10|elemental cold|frozen elemental|humanoid #d0f0ff 3.5 demonface claws wings hover|Brittle and spiteful.
yeti|Yeti|4.4|6|15|1d6/1d6|L|12|animal cold|frozen|humanoid #e8ece8 8.5 bear claws fur|The snow has eyes.
iceToad|Ice Toad|5|4|9|3d4|M|11|cold evil|frozen|beast #9ab8c8 3|It radiates cold.
frostSalamander|Frost Serpent|9|3|12|1d6/1d6/2d6|L|15|cold evil|frozen|serpent #a0d0e8 7 glow horns|A pale coil in the drift.
snowWraith|Snow Wraith|5|4|12|1d8|M|20|undead evil cold|frozen|humanoid #e0e8f8 6 shade hover glow #a0b8d8|Those who froze still walk.
remorhaz|Frost Worm|10|0|12|6d6|H|15|cold|frozen|centipede #6a8ac0 9 glow|Its back is hot enough to melt steel.
drow|Dark Elf Blade|2|4|12|1d8|M|13|evil humanoid|underdark|humanoid #3a3050 5.6 elf sword chain #8a8aa0|Silent and contemptuous.
drowPriestess|Dark Elf Priestess|6|2|12|1d6+2|M|15|evil humanoid|underdark|humanoid #302848 5.8 elf mace chain crown:silver #5a1a5a|Her prayers are answered.
duergar|Deep Dwarf|2|4|6|1d8+1|M|13|evil humanoid|underdark|humanoid #8a8a90 4.5 human axe chain shield #2a2a2a|Gray, grim and unhurried.
hookHorror|Hook Horror|5|3|9|1d8/1d8/2d4|L|12|evil|underdark|insect #6a5a48 9 claws|Clicks to its kin in the dark.
umberHulk|Umber Hulk|8.8|2|6|3d4/3d4/2d5|L|13|evil|underdark|insect #5a4020 8 claws horns|Its gaze turns you around.
roper|Cave Roper|10|0|3|5d4|L|15|evil|underdark|blob #7a7a60 9 horns|A stalagmite with an appetite.
gazer|Gazing Orb|9|0|3|2d6|L|15|evil|underdark wizard|orb #8a5a8a 6 hover glow|An eye that does nothing but watch you die.
homunculus|Homunculus|2|6|6|1d3|S|12|construct|wizard|humanoid #9a8aa0 1.8 demonface claws wings hover|Its maker's spy.
animatedArmor|Animated Armor|3|3|9|1d8+2|M|20|construct|wizard menagerie|humanoid #8a92a0 6 helm sword plate shield #4a5262|There is nobody inside.
flyingSword|Dancing Blade|2|4|18|1d8|S|20|construct|wizard|orb #c8d0d8 3.5 hover mark:blade|Somebody forgot to tell it to stop.
clayGolem|Clay Golem|11|7|7|3d10|H|20|construct|wizard|humanoid #a0704a 9 rock claws|Shaped to obey.
stoneGolem|Stone Golem|14|5|6|3d8|H|20|construct|wizard|humanoid #9a9a92 10 rock claws glow|It never gets tired.
fleshGolem|Stitched Golem|9|9|8|2d8/2d8|L|20|construct|wizard undead|humanoid #9ab08a 8 zombie claws mark:stitches|Parts of several people.
ironGolem|Iron Golem|18|3|6|4d10|H|20|construct|wizard|humanoid #4a5058 12 helm sword plate glow|A furnace walks.
caryatid|Caryatid Sentinel|5|5|6|2d4|M|20|construct|wizard menagerie|humanoid #d0c8b8 6.5 human sword rags|A statue holding up nothing.
apprentice|Renegade Apprentice|3|8|12|1d4|M|9|human evil humanoid|wizard|humanoid #c8a890 5.7 hood dagger robe #4a2a6a|Read ahead in the book.
conjurer|Conjurer|6|7|12|1d6|M|12|human evil humanoid|wizard|humanoid #b89880 5.9 human staff robe crown:silver #1a3a6a|Calls up what he cannot put down.
archmage|Tower Archmage|11|3|12|1d6+2|M|15|human evil humanoid|wizard|humanoid #d8c0b0 6 hood staff robe glow #5a0a3a|The tower's true owner.
acolytePale|Pale Cantor|4|5|9|1d6+1|M|13|human evil humanoid|wizard demons devils|humanoid #e0d0c8 5.9 hood mace robe #d0c8b8|Sings the names backward.
cultFanatic|Blood Fanatic|3|7|12|1d8|M|14|human evil humanoid|demons devils|humanoid #b87860 5.9 human axe robe mark:scar #7a0a0a|Already gave everything else.
`;

  /* special traits, ranged attacks and spell lists */
  const EXTRA = {
    plagueRat: { sp: { poison: { dmg: '1d6' } } },
    giantWasp: { sp: { poison: { lethal: true } } },
    bombardier: { sp: { breath: { type: 'poison', dmg: '2d6', uses: 2, range: 2 } } },
    whipScorpion: { sp: { poison: { dmg: '1d8' } } },
    giantScorpion: { sp: { poison: { lethal: true } } },
    wolfSpider: { sp: { poison: { dmg: '1d8' } } },
    phaseSpider: { sp: { poison: { dmg: '2d8' } } },
    huntingSpider: { sp: { poison: { dmg: '2d6' } } },
    broodQueenSpider: { sp: { poison: { lethal: true } } },
    carrionWorm: { sp: { paralyze: true } },
    violetFungus: { sp: { immune: ['sleep', 'hold', 'charm'] } },
    yellowMold: { sp: { resist: ['cold'], immune: ['sleep', 'hold'] } },
    brownPudding: { sp: { rust: true, immune: ['sleep', 'hold'] } },
    grayOoze: { sp: { rust: true, resist: ['fire', 'cold'], immune: ['sleep', 'hold'] } },
    greenSlime: { sp: { rust: true, immune: ['sleep', 'hold'] } },
    blackPudding: { sp: { rust: true, resist: ['cold'], immune: ['sleep', 'hold'] } },
    ochreJelly: { sp: { immune: ['sleep', 'hold'] } },
    gelCube: { sp: { paralyze: true, immune: ['sleep', 'hold'] } },
    viper: { sp: { poison: { lethal: true } } },
    giantToad: { sp: { poison: { dmg: '1d8' } } },
    stirge: { sp: {} },
    manticore: { ranged: { dmg: '2d6', range: [6, 12, 18], name: 'tail spikes' } },
    chimera: { sp: { breath: { type: 'fire', dmg: '3d8', uses: 2, range: 3 } } },
    cockatrice: { sp: { petrify: true } },
    basilisk: { sp: { gaze: 'petrify' } },
    wyvern: { sp: { poison: { lethal: true } } },
    hydra5: { sp: { regen: 1 } },
    hydra8: { sp: { regen: 2 } },
    banditArcher: { ranged: { dmg: '1d6', range: [5, 10, 15], name: 'bow' } },
    poacher: { ranged: { dmg: '1d8', range: [6, 12, 18], name: 'bow' } },
    banditMage: { caster: { level: 3, spells: ['magicMissile', 'magicMissile', 'shield'] } },
    goblinShaman: { caster: { level: 3, spells: ['causeLightWounds', 'command', 'bless'] } },
    orcShaman: { caster: { level: 4, spells: ['causeLightWounds', 'holdPerson', 'bless'] } },
    koboldTrapper: { ranged: { dmg: '1d4', range: [3, 6, 12], name: 'sling' } },
    lizardShaman: { caster: { level: 4, spells: ['causeLightWounds', 'holdPerson', 'command'] } },
    willowisp: { sp: { resist: ['fire', 'cold', 'lightning'], magicRes: 50 } },
    hagGreen: { sp: { magicRes: 25 }, caster: { level: 9, spells: ['magicMissile', 'blindness', 'holdPersonW', 'web'] } },
    wererat: { sp: { needs: 'silver' } },
    werewolf: { sp: { needs: 'silver' } },
    wereboar: { sp: { needs: 'silver' } },
    weretiger: { sp: { needs: 'silver' } },
    werebear: { sp: { needs: 'silver' } },
    wolfwere: { sp: { needs: 'silver' } },
    packAlpha: { sp: { needs: 'silver', regen: 2 } },
    skeletonArcher: { undead: 1, ranged: { dmg: '1d6', range: [5, 10, 15], name: 'bow' }, sp: { skeletal: true, fearless: true } },
    skeletonLord: { undead: 4, sp: { skeletal: true, fearless: true } },
    giantSkeleton: { undead: 5, sp: { skeletal: true, fearless: true } },
    zombieHulk: { undead: 4, sp: { fearless: true, slowAct: true } },
    ghoulPack: { undead: 3, sp: { paralyze: true } },
    mummy: { undead: 8, sp: { needs: 'magic', fearless: true } },
    spectre: { undead: 9, sp: { needs: 'magic', drain: true, fearless: true } },
    wraith: { undead: 7, sp: { needs: 'silver', drain: true, fearless: true } },
    vampireSpawn: { undead: 8, sp: { drain: true, needs: 'silver' } },
    vampire: { undead: 10, sp: { needs: 'magic', drain: true, regen: 3 } },
    deathKnight: { undead: 11, sp: { needs: 'magic', magicRes: 40, fearless: true } },
    lich: { undead: 12, sp: { needs: 'magic', paralyze: true, fearless: true }, caster: { level: 14, spells: ['magicMissile', 'fireball', 'lightningBolt', 'holdMonster', 'coneOfCold', 'fingerOfDeath', 'slow'] } },
    boneNaga: { undead: 6, sp: { fearless: true }, caster: { level: 5, spells: ['magicMissile', 'sleep', 'web'] } },
    corpseCandle: { undead: 5, sp: { needs: 'magic', fearless: true } },
    snowWraith: { undead: 7, sp: { needs: 'silver', resist: ['cold'], fearless: true } },
    stoneGiant: { ranged: { dmg: '3d8', range: [5, 9, 12], name: 'boulder' } },
    frostGiant: { ranged: { dmg: '2d10', range: [4, 8, 11], name: 'boulder' }, sp: { resist: ['cold'] } },
    fireGiant: { ranged: { dmg: '2d10', range: [4, 8, 11], name: 'boulder' }, sp: { resist: ['fire'] } },
    cyclops: { ranged: { dmg: '2d8', range: [4, 7, 10], name: 'rock' } },
    ogreMage: { sp: { regen: 1 }, caster: { level: 7, spells: ['sleep', 'coneOfCold', 'invisibility'] } },
    mountainTroll: { sp: { regen: 4 } },
    trollMarsh: { sp: { regen: 3 } },
    icetroll: { sp: { regen: 2, resist: ['cold'] } },
    quasit: { sp: { magicRes: 25, poison: { dmg: '1d6' } } },
    vrock: { sp: { magicRes: 50 } },
    hezrou: { sp: { magicRes: 55 } },
    glabrezu: { sp: { magicRes: 60, needs: 'magic' } },
    nalfeshnee: { sp: { magicRes: 65, needs: 'magic' } },
    marilith: { sp: { magicRes: 55, needs: 'magic' } },
    balor: { sp: { magicRes: 70, needs: 'magic', resist: ['fire'] } },
    succubus: { sp: { magicRes: 30, needs: 'magic', drain: true } },
    abyssHound: { sp: { breath: { type: 'fire', dmg: '5d4', uses: 2, range: 2 }, resist: ['fire'] } },
    imp: { sp: { needs: 'silver', poison: { dmg: '1d8' }, magicRes: 25 } },
    spinagon: { ranged: { dmg: '2d4', range: [4, 8, 12], name: 'spines' } },
    barbazu: { sp: { magicRes: 25 } },
    erinyes: { sp: { magicRes: 30, needs: 'magic' }, ranged: { dmg: '1d8', range: [7, 14, 21], name: 'bow' } },
    cornugon: { sp: { magicRes: 50, needs: 'magic', regen: 2 } },
    boneDevil: { sp: { magicRes: 40, poison: { lethal: true } } },
    iceDevil: { sp: { magicRes: 55, needs: 'magic', resist: ['cold', 'fire'] } },
    pitFiend: { sp: { magicRes: 65, needs: 'magic', regen: 2, resist: ['fire'] } },
    hellCat: { sp: { magicRes: 20, resist: ['fire'] } },
    wyrmlingRed: { sp: { breath: { type: 'fire', dmg: '4d8', uses: 3, range: 4 }, resist: ['fire'] } },
    wyrmlingBlack: { sp: { breath: { type: 'acid', dmg: '4d6', uses: 3, range: 5 } } },
    wyrmlingWhite: { sp: { breath: { type: 'cold', dmg: '3d8', uses: 3, range: 4 }, resist: ['cold'] } },
    youngGreen: { sp: { breath: { type: 'poison', dmg: '6d6', uses: 3, range: 4 } } },
    youngBlue: { sp: { breath: { type: 'lightning', dmg: '8d6', uses: 3, range: 6 }, resist: ['lightning'] } },
    adultRed: { sp: { breath: { type: 'fire', dmg: '12d8', uses: 3, range: 6 }, resist: ['fire'], magicRes: 20, fearless: true }, caster: { level: 9, spells: ['magicMissile', 'shield', 'slow'] } },
    adultWhite: { sp: { breath: { type: 'cold', dmg: '9d8', uses: 3, range: 5 }, resist: ['cold'], fearless: true } },
    adultBlack: { sp: { breath: { type: 'acid', dmg: '10d6', uses: 3, range: 6 }, fearless: true } },
    drake: { sp: { breath: { type: 'fire', dmg: '3d6', uses: 2, range: 3 } } },
    airElemental: { sp: { needs: 'magic', immune: ['sleep', 'hold'] } },
    earthElemental: { sp: { needs: 'magic', immune: ['sleep', 'hold'] } },
    fireElemental: { sp: { needs: 'magic', resist: ['fire'], immune: ['sleep', 'hold'] } },
    waterElemental: { sp: { needs: 'magic', immune: ['sleep', 'hold'] } },
    magmin: { sp: { resist: ['fire'] } },
    steamMephit: { sp: { breath: { type: 'fire', dmg: '2d4', uses: 1, range: 2 } } },
    iceMephit: { sp: { breath: { type: 'cold', dmg: '2d4', uses: 1, range: 2 }, resist: ['cold'] } },
    salamander: { sp: { needs: 'magic', resist: ['fire'] } },
    xorn: { sp: { resist: ['fire', 'cold'] } },
    iceToad: { sp: { resist: ['cold'] } },
    frostSalamander: { sp: { breath: { type: 'cold', dmg: '6d6', uses: 2, range: 4 }, resist: ['cold'] } },
    remorhaz: { sp: { resist: ['fire', 'cold'], magicRes: 40 } },
    drow: { sp: { magicRes: 25 }, ranged: { dmg: '1d4', range: [3, 6, 9], name: 'hand crossbow' } },
    drowPriestess: { sp: { magicRes: 35 }, caster: { level: 6, spells: ['causeLightWounds', 'holdPerson', 'holdPerson', 'silence', 'causeSerious'] } },
    umberHulk: { sp: {} },
    roper: { sp: { paralyze: true, magicRes: 60 } },
    gazer: { sp: { magicRes: 30 }, caster: { level: 9, spells: ['magicMissile', 'holdMonster', 'slow', 'fear', 'fingerOfDeath'] } },
    animatedArmor: { sp: { immune: ['sleep', 'hold', 'charm'], fearless: true } },
    flyingSword: { sp: { immune: ['sleep', 'hold'], fearless: true } },
    clayGolem: { sp: { needs: 'magic', immune: ['sleep', 'hold'], fearless: true } },
    stoneGolem: { sp: { needs: 'magic', immune: ['sleep', 'hold'], magicRes: 60, fearless: true } },
    fleshGolem: { sp: { needs: 'magic', immune: ['sleep', 'hold'], fearless: true } },
    ironGolem: { sp: { needs: 'magic', immune: ['sleep', 'hold'], magicRes: 70, breath: { type: 'poison', dmg: '6d6', uses: 1, range: 2 } } },
    caryatid: { sp: { immune: ['sleep', 'hold'], fearless: true } },
    homunculus: { sp: { poison: { dmg: '1d4' } } },
    apprentice: { caster: { level: 3, spells: ['magicMissile', 'sleep', 'burningHands'] } },
    conjurer: { caster: { level: 7, spells: ['magicMissile', 'mirrorImage', 'web', 'lightningBolt', 'stoneskin'] } },
    archmage: { caster: { level: 12, spells: ['magicMissile', 'mirrorImage', 'fireball', 'haste', 'iceStorm', 'coneOfCold', 'chainLightning', 'stoneskin'] } },
    acolytePale: { caster: { level: 6, spells: ['causeLightWounds', 'holdPerson', 'causeBlindness', 'prayer'] } },
  };

  for (const line of ROWS.trim().split('\n')) {
    const [id, name, hd, ac, mv, atk, size, ml, tags, themes, fig, lore] = line.split('|');
    const def = { name, hd: +hd, ac: +ac, mv: +mv, atk, size, ml: +ml, tags, themes: themes.split(' '), fig, lore };
    Object.assign(def, EXTRA[id] || {});
    const humanoid = def.tags.includes('humanoid') || def.tags.includes('dragon') || def.tags.includes('giantkin') || def.undead >= 8;
    if (humanoid) def.gold = Math.max(1, Math.round(def.hd)) + 'd' + (def.hd >= 8 ? 20 : 8);
    addMonster(id, def);
  }

  /* themes for the saga creatures the generator may also field */
  const SAGA_THEMES = {
    giantRat: 'vermin', giantCentipede: 'vermin', kobold: 'goblinoid vermin', fireBeetle: 'vermin', wolf: 'beasts lycanthrope', goblin: 'goblinoid',
    hobgoblin: 'goblinoid', orc: 'goblinoid', orcArcher: 'goblinoid', ogre: 'giants goblinoid', skeleton: 'undead', zombie: 'undead', ghoul: 'undead',
    ghast: 'undead', shadow: 'undead', wight: 'undead', barrowWight: 'undead', cultist: 'wizard demons devils', cultAcolyte: 'wizard demons devils',
    giantSpider: 'vermin', brigand: 'bandits', brigandChief: 'bandits', gnoll: 'goblinoid', bugbear: 'goblinoid', troll: 'giants swamp', hellHound: 'devils demons',
    gargoyle: 'menagerie wizard', ravenWitch: 'wizard swamp', worg: 'beasts lycanthrope', moorCultist: 'bandits', harpy: 'menagerie swamp',
  };
  for (const id in SAGA_THEMES) MONSTERS[id].themes = SAGA_THEMES[id].split(' ');
})();
