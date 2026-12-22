'use strict';
/* What the company has seen, fought and slain, keyed by creature id, the card
 * shown when an encounter opens, and the discovery-gated bestiary. */

const Bestiary = (() => {
  const el = (...a) => UI.el(...a);
  const SIZE_NAMES = { T: 'Tiny', S: 'Small', M: 'Man-sized', L: 'Large', H: 'Huge', G: 'Gargantuan' };

  const entry = (id) => G.bestiary[id] || (G.bestiary[id] = { seen: G.time, fought: 0, slain: 0 });
  function sight(ids) { for (const id of ids) entry(id); }
  function fought(ids) { for (const id of ids) entry(id).fought++; }
  function slain(id) { entry(id).slain++; }

  const kind = (m) => {
    const t = m.tags;
    for (const [tag, name] of [['undead', 'Undead'], ['dragon', 'Dragon'], ['demon', 'Demon'], ['devil', 'Devil'], ['elemental', 'Elemental'], ['construct', 'Construct'], ['giantkin', 'Giant-kin'], ['insect', 'Vermin'], ['animal', 'Beast'], ['human', 'Human'], ['humanoid', 'Humanoid']]) if (t.includes(tag)) return name;
    return 'Monster';
  };

  function specials(m) {
    const s = m.sp;
    const out = [];
    if (s.needs) out.push(s.needs === 'magic' ? 'Only magic weapons harm it' : 'Only silver or magic harms it');
    if (s.skeletal) out.push('Edged and piercing blows do half');
    if (s.poison) out.push(s.poison.lethal ? 'Deadly delayed venom' : 'Delayed venom');
    if (s.paralyze) out.push(s.elfParalyze ? 'Paralyzing touch, even against elves' : 'Paralyzing touch');
    if (s.drain) out.push('Drains levels');
    if (s.rust) out.push('Rusts metal');
    if (s.petrify) out.push('Petrifying attack');
    if (s.gaze) out.push('Petrifying gaze');
    if (s.regen) out.push('Regenerates');
    if (s.resist) out.push('Resists ' + s.resist.join(', '));
    if (s.immune) out.push('Immune to ' + s.immune.join(', '));
    if (s.magicRes) out.push(s.magicRes + '% magic resistance');
    if (s.breath) out.push('Breathes ' + s.breath.type);
    if (s.fearless) out.push('Fearless');
    if (s.slowAct) out.push('Always strikes last');
    if (m.ranged) out.push('Ranged attack: ' + m.ranged.name);
    if (m.caster) out.push('Casts ' + [...new Set(m.caster.spells)].map((id) => SPELLS[id].name).join(', '));
    if (m.undead) out.push('Can be turned');
    return out;
  }

  /* The card shown before the battlefield, over the first-person view. */
  function encounterCard(spec, kinds, fresh) {
    const count = {};
    for (const f of spec.foes) count[f.id] = (count[f.id] || 0) + 1;
    const cards = kinds.map((id) => {
      const m = MONSTERS[id];
      const fig = (spec.foes.find((f) => f.id === id).fig) || m.fig;
      return el('figure', { class: 'foe' }, Fig.portrait(fig, 92), el('figcaption', {}, el('b', {}, count[id] + ' \u00D7 ' + m.name), fresh.includes(id) ? el('span', { class: 'badge new' }, 'New') : null));
    });
    const body = [];
    if (spec.text) body.push(el('p', {}, spec.text));
    if (spec.advantage === 'pc') body.push(el('p', { class: 'good' }, 'You have the drop on them.'));
    if (spec.advantage === 'mon') body.push(el('p', { class: 'bad' }, 'They are on you before you can react!'));
    body.push(el('div', { class: 'foes' }, cards));
    return UI.modal({ title: spec.title || 'Encounter', body, dock: true, closable: false, cls: 'encounter', actions: [{ label: 'To battle!', value: true, primary: true }] }).promise;
  }

  function detail(id) {
    const m = MONSTERS[id], r = G.bestiary[id];
    const out = [
      el('div', { class: 'sheet-head' }, Fig.portrait(m.fig, 120), el('div', {},
        el('h3', {}, m.name),
        el('div', {}, kind(m) + ' \u00B7 ' + SIZE_NAMES[m.size]),
        el('div', { class: 'dim' }, 'First seen on day ' + (Math.floor(r.seen / 1440) + 1) + ' \u00B7 ' + r.fought + ' encounter' + (r.fought === 1 ? '' : 's') + ' \u00B7 ' + r.slain + ' slain'))),
      el('p', {}, m.lore || 'Little is told of them that can be trusted.'),
    ];
    if (r.fought) {
      out.push(el('table', { class: 'stats' }, [
        ['Hit dice', m.hd], ['Armor class', m.ac], ['THAC0', m.thac0], ['Movement', m.mv], ['Attacks', m.atk.join(' / ')], ['Morale', m.ml >= 20 ? 'Fearless' : m.ml], ['Experience', m.xp],
      ].map(([k, v]) => el('tr', {}, el('th', {}, k), el('td', {}, v)))));
      const s = specials(m);
      if (s.length) out.push(el('ul', {}, s.map((t) => el('li', {}, t))));
    } else out.push(el('p', { class: 'dim' }, 'Fight one to learn its measure.'));
    return out;
  }

  function open() {
    const ids = Object.keys(G.bestiary).filter((id) => MONSTERS[id]).sort((a, b) => MONSTERS[a].name.localeCompare(MONSTERS[b].name));
    let sel = ids[0] || null;
    const m = UI.modal({
      title: 'Bestiary', wide: true, closable: true,
      body: () => {
        const total = Object.keys(MONSTERS).length;
        const head = el('p', { class: 'dim' }, ids.length + ' of ' + total + ' creatures known');
        if (!ids.length) return [head, el('p', {}, 'Empty pages. You have met nothing yet.')];
        return [head, el('div', { class: 'cols beasts' },
          el('div', { class: 'list' }, ids.map((id) => UI.button(MONSTERS[id].name, () => { sel = id; m.redraw(); }, { class: 'pick' + (id === sel ? ' on' : ''), 'data-mon': id }))),
          el('section', {}, detail(sel)))];
      },
      actions: [{ label: 'Close', value: null, primary: true }],
    });
    return m.promise;
  }

  return { sight, fought, slain, encounterCard, open, kind, specials };
})();
