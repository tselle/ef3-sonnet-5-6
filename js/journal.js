'use strict';
/* Commission states and progress, dated notes, and work from earlier
 * adventures. */

const Journal = (() => {
  const el = (...a) => UI.el(...a);

  const carried = (itemId) => UI.members().reduce((n, pc) => n + pc.inv.filter((id) => id === itemId).length, 0);

  const ready = (id) => {
    const q = QUESTS[id];
    return q.needItem ? carried(q.needItem) >= (q.needCount || 1) : !!G.flags['q:' + id];
  };

  /* 'none' | 'active' | 'ready' | 'done' */
  function state(id) {
    const s = G.quests[id];
    if (s === 'paid') return 'done';
    if (s !== 'active') return 'none';
    return ready(id) ? 'ready' : 'active';
  }

  const timeLabel = (t) => {
    const day = Math.floor(t / 1440) + 1;
    const h = Math.floor((t % 1440) / 60), m = t % 60;
    return 'Day ' + day + ', ' + String(h).padStart(2, '0') + ':' + String(m).padStart(2, '0');
  };

  function note(text) {
    if (!G) return;
    if (G.journal.some((n) => n.mod === G.module && n.text === text)) return;
    G.journal.push({ t: G.time, mod: G.module, text });
  }

  const moduleOfQuest = (id) => Object.values(MODULES).find((m) => m.quests.includes(id) || (m.side || []).includes(id));

  function questCard(id) {
    const q = QUESTS[id];
    const m = moduleOfQuest(id);
    const s = state(id);
    const where = (m.names && m.names.hall) || 'the hall';
    const lines = [
      el('div', { class: 'quest-head' }, el('b', {}, q.name), el('span', { class: 'badge ' + (q.side ? 'side' : 'main') }, q.side ? 'Side' : 'Main'),
        el('span', { class: 'badge ' + s }, s === 'ready' ? 'Ready to report' : s === 'done' ? 'Done' : 'Active')),
      el('p', {}, q.goal),
      el('p', { class: 'dim' }, q.lead + ': ' + q.offer),
    ];
    if (s !== 'done') {
      let extra = 'Reward ' + q.gold + ' gp. Report to ' + q.lead + ' at ' + where + '.';
      if (q.needItem && q.needCount > 1) extra = 'Carried: ' + Math.min(carried(q.needItem), q.needCount) + ' of ' + q.needCount + '. ' + extra;
      lines.push(el('p', { class: s === 'ready' ? 'good' : '' }, extra));
      if (q.needItem && G.flags['q:' + id] && carried(q.needItem) < (q.needCount || 1)) lines.push(el('p', { class: 'bad' }, 'You no longer carry the ' + item(q.needItem).name + ' this needs. It may be lying where you left it.'));
    }
    return el('div', { class: 'quest ' + s }, lines);
  }

  function commissions() {
    const rank = { ready: 0, active: 1, done: 2 };
    const taken = Object.keys(G.quests).filter((id) => QUESTS[id] && moduleOfQuest(id));
    const sort = (list) => list.sort((a, b) => rank[state(a)] - rank[state(b)]);
    const here = sort(taken.filter((id) => moduleOfQuest(id).id === G.module));
    const earlier = sort(taken.filter((id) => moduleOfQuest(id).id !== G.module));
    const out = here.length ? here.map(questCard) : [el('p', { class: 'dim' }, 'No commissions yet in ' + MODULES[G.module].name + '. Call at the hall.')];
    if (earlier.length) out.push(el('details', {}, el('summary', {}, 'Earlier adventures (' + earlier.length + ')'), earlier.map((id) => el('div', {}, el('small', { class: 'dim' }, moduleOfQuest(id).code + ' \u00B7 ' + moduleOfQuest(id).name), questCard(id)))));
    return out;
  }

  function notes() {
    if (!G.journal.length) return [el('p', { class: 'dim' }, 'Nothing written yet.')];
    return G.journal.slice().reverse().map((n) => el('div', { class: 'note' },
      el('small', { class: 'dim' }, timeLabel(n.t) + (n.mod !== G.module && MODULES[n.mod] ? ' \u00B7 ' + MODULES[n.mod].code : '')),
      el('div', {}, n.text)));
  }

  function open() {
    let tab = 'quests';
    const m = UI.modal({
      title: 'Journal', wide: true, closable: true,
      body: () => [
        el('div', { class: 'tabs' },
          UI.button('Commissions', () => { tab = 'quests'; m.redraw(); }, { class: tab === 'quests' ? 'on' : '' }),
          UI.button('Notes', () => { tab = 'notes'; m.redraw(); }, { class: tab === 'notes' ? 'on' : '' })),
        el('div', {}, tab === 'quests' ? commissions() : notes()),
      ],
      actions: [{ label: 'Close', value: null, primary: true }],
    });
    return m.promise;
  }

  return { state, carried, note, open, timeLabel };
})();
