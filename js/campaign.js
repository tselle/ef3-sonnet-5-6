'use strict';
/* Companies and adventures: building a company, starting kits, the adventure
 * chooser, service names and stock, the commission hall, travel and finishing. */

const Campaign = (() => {
  const el = (...a) => UI.el(...a);
  const mod = () => MODULES[G.module];

  const DEFAULT_NAMES = { inn: 'The Inn', store: 'General Store', armory: 'The Armory', apothecary: 'The Apothecary', tavern: 'The Tavern', temple: 'The Temple', hall: 'The Hall', training: 'The Training Yard', giver: 'The elder', trainer: 'The trainer', country: 'Travelling Merchant' };

  const serviceName = (kind) => (mod().names && mod().names[kind]) || DEFAULT_NAMES[kind] || kind;

  function stock(kind) {
    const m = mod();
    return SHOPS[(m.shops && m.shops[kind]) || kind] || SHOPS.store;
  }

  const hasService = (kind) => Object.values(MAPS[mod().hub].locs || {}).includes(kind);

  /* Rumors of the region underfoot, else of the adventure, told in turn. */
  function rumor() {
    const here = MAPS[G.map];
    const list = (here && here.overland && here.rumors) || mod().rumors || RUMORS.E1;
    const k = G.module + ':' + (list === mod().rumors ? 'town' : G.map);
    const i = G.rumor[k] || 0;
    G.rumor[k] = i + 1;
    return list[i % list.length];
  }

  /* ---------- building a company ---------- */

  /* Raise a brand-new hero to the adventure's starting level and equip them.
   * Any coin they bring joins the purse when they join the company. */
  function outfit(pc, key) {
    const level = mod().lvl;
    let purse = 0;
    if (!key) purse += Dice.roll(Rules.CLASSES[pc.cls].gold) * 10;
    if (level > 1) Rules.advanceTo(pc, level);
    const kit = kitFor(pc.cls, pc.lvl, pc.spec);
    if (kit) {
      pc.eq = Object.assign({}, kit.eq);
      pc.inv = kit.inv.slice();
      purse += kit.gold;
    }
    if (key) pc.inv.push(...(PREGEN_PACK[key] || []).filter((id) => !(kit && pc.inv.includes(id))));
    Rules.autoPrep(pc);
    Rules.memorize(pc);
    pc.hp = pc.maxhp;
    if (purse) pc.purse = purse;
    return pc;
  }

  function recruit(pc) {
    outfit(pc);
    G.roster.push(pc);
    return pc;
  }

  /* Pour the coin of newly joined members into the common purse. */
  function settlePurses() {
    for (const pc of UI.members()) if (pc.purse) { G.gold += pc.purse; delete pc.purse; }
  }

  function pregen(p) {
    const pc = Rules.createCharacter({ id: 'pre_' + p.key, name: p.name, race: p.race, cls: p.cls, align: p.align, color: p.color, spec: p.spec, foe: p.foe, stats: Object.assign({ strx: 0 }, p.stats) });
    pc.eq = Object.assign({}, p.eq);
    pc.inv = p.inv.slice();
    return pc;
  }

  function blankState(moduleId) {
    const m = MODULES[moduleId];
    const hub = MAPS[m.hub];
    return {
      v: 2, module: moduleId, done: [], won: false, roster: [], party: [], gold: m.gold,
      map: m.hub, x: hub.start.x, y: hub.start.y, dir: hub.start.dir, time: 8 * 60, march: 0,
      flags: {}, mods: {}, seen: {}, quests: {}, ground: {}, journal: [], bestiary: {}, rumor: {}, meta: null,
    };
  }

  /* source: the state of an earlier save whose company comes along, or null. */
  function create(moduleId, source) {
    G = blankState(moduleId);
    if (!source) {
      for (const p of PREGENS) G.roster.push(outfit(pregen(p), p.key));
      return G;
    }
    const s = JSON.parse(JSON.stringify(source));
    for (const k of ['roster', 'party', 'gold', 'time', 'done', 'flags', 'quests', 'mods', 'seen', 'rumor']) if (s[k] !== undefined) G[k] = s[k];
    refresh(G.roster, MODULES[moduleId].lvl);
    G.time = (Math.floor(G.time / 1440) + 14) * 1440 + 8 * 60;
    G.won = G.done.includes(moduleId);
    return G;
  }

  /* Between adventures: the living recover and catch up. The dead stay dead,
   * and nobody loses a level. */
  function refresh(list, level) {
    for (const pc of list) {
      if (pc.dead) continue;
      delete pc.poison;
      pc.fx = {};
      pc.layUsed = false;
      if (pc.lvl < level) Rules.advanceTo(pc, level);
      pc.hp = pc.maxhp;
      Rules.memorize(pc);
    }
  }

  /* ---------- the adventure chooser ---------- */

  const countCache = {};
  function counts(id) {
    if (countCache[id]) return countCache[id];
    const m = MODULES[id];
    const c = { areas: m.maps.length, fights: 0, sites: 0, chests: 0, quests: m.quests.length + (m.side || []).length };
    for (const mid of m.maps) {
      const map = MAPS[mid];
      if (map.overland) c.sites += Object.keys(map.sites).length;
      else for (const e of Object.values(map.ev || {})) { if (e.type === 'enc') c.fights++; else if (e.type === 'chest') c.chests++; }
    }
    countCache[id] = c;
    return c;
  }

  const tabOf = (id) => (CAMPAIGNS.find((c) => c.modules.includes(id)) || CAMPAIGNS[0]).id;

  function card(id, state, redraw) {
    const m = MODULES[id];
    const c = counts(id);
    const done = state.done.includes(id);
    const current = state.current === id;
    const pips = '\u25C6'.repeat(m.diff) + '\u25C7'.repeat(4 - m.diff);
    return el('button', { type: 'button', class: 'adv' + (state.sel === id ? ' sel' : ''), 'aria-pressed': String(state.sel === id), 'data-mod': id, onclick: () => { state.sel = id; redraw(); } },
      el('span', { class: 'adv-head' }, el('b', { class: 'code' }, m.code), el('span', { class: 'adv-title' }, m.name), done ? el('span', { class: 'good' }, '\u2713 Completed') : current ? el('span', { class: 'gold' }, 'Current') : null),
      el('span', { class: 'sub' }, 'Levels ' + m.levels[0] + '\u2013' + m.levels[1] + ' \u00B7 ' + DIFF_NAMES[m.diff] + ' ', el('span', { class: 'diff d' + m.diff, 'aria-hidden': 'true' }, pips), ' \u00B7 ' + m.size + ' \u00B7 ' + m.length),
      el('span', { class: 'blurb' }, m.blurb),
      el('span', { class: 'sub dim' }, c.areas + ' areas \u00B7 ' + c.fights + ' set battles \u00B7 ' + c.sites + ' wilderness sites \u00B7 ' + c.chests + ' treasures \u00B7 ' + c.quests + ' commissions'));
  }

  /* state: {tab, sel, done[], current} */
  function chooser(state, redraw) {
    const tab = CAMPAIGNS.find((c) => c.id === state.tab) || CAMPAIGNS[0];
    return el('div', { class: 'chooser' },
      el('div', { class: 'tabs', role: 'tablist' }, CAMPAIGNS.map((c) => UI.button(c.name, () => { state.tab = c.id; redraw(); }, { class: c.id === tab.id ? 'on' : '', role: 'tab', 'aria-selected': String(c.id === tab.id), 'data-tab': c.id }))),
      el('div', { class: 'advlist' }, tab.modules.map((id) => card(id, state, redraw))));
  }

  /* ---------- travel ---------- */

  const averageLevel = () => {
    const l = UI.members().filter((p) => !p.dead);
    return l.length ? Math.round(l.reduce((s, p) => s + p.lvl, 0) / l.length) : 1;
  };

  function challenge(id) {
    const m = MODULES[id];
    const avg = averageLevel();
    if (avg < m.lvl) return 'Your company averages level ' + avg + '. They will be drilled up to level ' + m.lvl + ' on the road, but this will still be hard.';
    if (avg > m.levels[1] + 1) return 'Your company averages level ' + avg + '. There will be little here to trouble them.';
    return '';
  }

  const unfinished = () => mod() && !G.done.includes(G.module);

  function travel(moduleId) {
    const m = MODULES[moduleId];
    G.module = moduleId;
    G.won = G.done.includes(moduleId);
    G.time = (Math.floor(G.time / 1440) + 14) * 1440 + 8 * 60;
    G.march = 0;
    refresh(G.roster, m.lvl);
    const hub = MAPS[m.hub];
    UI.clearLog();
    Game.enterMap(m.hub, hub.start.x, hub.start.y, hub.start.dir);
    UI.log('After two weeks on the road the company reaches ' + hub.name + '.', 'good');
    Journal.note('Arrived in ' + hub.name + ' for ' + m.name + '.');
    UI.log(m.hint, 'spell');
    Game.autosave();
    return UI.notify(m.name, m.intro);
  }

  function travelDialog() {
    if (!Game.inSafeTown()) { UI.log('Travel is arranged from a safe town.', 'dim'); return Promise.resolve(); }
    const state = { tab: tabOf(G.module), sel: G.module, done: G.done, current: G.module };
    const m = UI.modal({
      title: 'Campaign', wide: true, closable: true, cls: 'campaign-modal',
      body: () => [
        el('p', {}, 'Current adventure: ' + mod().name + (G.done.includes(G.module) ? ' (completed)' : ' (unfinished)') + '. Company level ' + averageLevel() + '.'),
        chooser(state, () => m.redraw()),
        state.sel !== G.module && challenge(state.sel) ? el('p', { class: 'bad' }, challenge(state.sel)) : null,
      ],
      actions: () => [{ label: 'Stay', value: null }, {
        label: 'Travel there', primary: true, keep: true, disabled: state.sel === G.module,
        fn: (entry) => {
          const go = () => { entry.close(); travel(state.sel); };
          if (!unfinished()) go();
          else UI.confirm('Leave unfinished work?', mod().name + ' is not finished. You can return to it later; the places you have been will remember you.', 'Leave').then((y) => { if (y) go(); });
        },
      }],
    });
    return m.promise;
  }

  /* ---------- the commission hall ---------- */

  function takeItems(id, count) {
    for (const pc of UI.members()) {
      for (let i = pc.inv.length - 1; i >= 0 && count > 0; i--) if (pc.inv[i] === id) { pc.inv.splice(i, 1); count--; }
    }
  }

  function payOut(id) {
    const q = QUESTS[id];
    if (q.needItem) takeItems(q.needItem, q.needCount || 1);
    G.quests[id] = 'paid';
    G.gold += q.gold;
    const each = Math.max(5, 5 * Math.round((q.xp * 0.25) / 5));
    for (const pc of UI.members()) if (!pc.dead) Rules.gainXp(pc, each);
    UI.log('Commission complete: ' + q.name + '. ' + q.gold + ' gp and ' + each + ' XP each.', 'good');
    Journal.note('Completed "' + q.name + '" for ' + q.gold + ' gp.');
    return el('div', { class: 'quest' }, el('h3', {}, q.name), el('p', {}, q.done), el('p', { class: 'good' }, q.gold + ' gp \u00B7 ' + each + ' XP to each survivor'));
  }

  function accept(id) {
    const q = QUESTS[id];
    G.quests[id] = 'active';
    Journal.note('New commission, "' + q.name + '": ' + q.goal);
    UI.log('New commission: ' + q.name + '.', 'spell');
    if (q.reveal) {
      G.flags['known:' + q.reveal.map + ':' + q.reveal.site] = 1;
      Over.revealSite(q.reveal.map, q.reveal.site);
    }
    return el('div', { class: 'quest' }, el('h3', {}, q.name + (q.side ? ' (side work)' : '')), el('p', {}, q.offer), el('p', { class: 'dim' }, q.goal));
  }

  function hall() {
    const m = mod();
    const all = m.quests.concat(m.side || []);
    const ready = all.filter((id) => Journal.state(id) === 'ready').sort((a, b) => (a === m.final) - (b === m.final));
    const parts = [];
    let finished = false;
    for (const id of ready) {
      /* an earlier payment may have used up the items a later one needed */
      if (Journal.state(id) !== 'ready') continue;
      parts.push(payOut(id));
      if (id === m.final) finished = true;
    }
    const next = m.quests.find((id) => G.quests[id] !== 'paid');
    if (next && !G.quests[next]) parts.push(accept(next));
    for (const id of m.side || []) if (!G.quests[id]) parts.push(accept(id));
    if (!parts.length) {
      const open = all.filter((id) => Journal.state(id) === 'active');
      parts.push(open.length ? el('p', {}, '"Still at it, I see. Remember:"') : el('p', {}, '"You have done all I could ask. The town is in your debt."'));
      for (const id of open) parts.push(el('p', { class: 'dim' }, QUESTS[id].name + ': ' + QUESTS[id].goal));
    }
    Game.refresh();
    if (ready.length || Object.keys(G.quests).length) Game.autosave();
    return UI.modal({ title: serviceName('hall') + ' \u2014 ' + serviceName('giver'), body: parts, closable: true, actions: [{ label: 'Continue', value: true, primary: true }] }).promise
      .then(() => (finished ? finishModule() : null));
  }

  function finishModule() {
    const m = mod();
    G.won = true;
    if (!G.done.includes(m.id)) G.done.push(m.id);
    Journal.note(m.name + ' is complete.');
    UI.log(m.name + ' is complete!', 'good');
    Game.autosave();
    const next = m.next && !G.done.includes(m.next) ? MODULES[m.next] : null;
    const body = [el('p', {}, m.victory)];
    if (next) body.push(el('p', { class: 'dim' }, 'Word has come of ' + next.name + ' (' + next.code + ', levels ' + next.levels[0] + '\u2013' + next.levels[1] + '). You may set out now or whenever you like from the Campaign menu.'));
    return UI.modal({
      title: 'Victory', body, closable: true,
      actions: next ? [{ label: 'Stay', value: false }, { label: 'Set out', value: true, primary: true }] : [{ label: 'Continue', value: false, primary: true }],
    }).promise.then((go) => (go ? travel(next.id) : null));
  }

  return { create, recruit, settlePurses, stock, serviceName, hasService, rumor, chooser, tabOf, counts, travel, travelDialog, hall, finishModule, averageLevel, challenge };
})();
