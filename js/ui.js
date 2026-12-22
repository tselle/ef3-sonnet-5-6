'use strict';
/* DOM helpers, modal stack, log, command bar, HUD, party drawer, character
 * creation, roster, sheets, shops, town services, help and slot dialogs. */

const UI = (() => {
  const $ = (sel) => document.querySelector(sel);

  function el(tag, attrs, ...kids) {
    const node = document.createElement(tag);
    for (const k in attrs || {}) {
      const v = attrs[k];
      if (v === undefined || v === null || v === false) continue;
      if (k === 'class') node.className = v;
      else if (k === 'onclick' || k === 'onchange' || k === 'oninput') node[k] = v;
      else if (k === 'text') node.textContent = v;
      else if (k === 'style') node.style.cssText = v;
      else node.setAttribute(k, v === true ? '' : v);
    }
    for (const kid of kids.flat(Infinity)) if (kid !== null && kid !== undefined && kid !== false) node.append(kid.nodeType ? kid : document.createTextNode(String(kid)));
    return node;
  }

  const button = (label, fn, attrs) => el('button', Object.assign({ type: 'button', onclick: fn }, attrs), label);
  const clear = (node) => { while (node.firstChild) node.firstChild.remove(); return node; };

  /* ---------- modal stack ---------- */

  const stack = [];

  /* spec: {title, body, actions:[{label,value,primary,disabled,title,keep,fn}],
   * closable, dock, wide, cls, onClose}. Returns {promise, close, body, redraw}. */
  function modal(spec) {
    const root = $('#modals');
    const bodyBox = el('div', { class: 'modal-body' });
    const bar = el('div', { class: 'modal-actions' });
    const card = el('div', { class: 'modal-card ' + (spec.wide ? 'wide ' : '') + (spec.cls || ''), role: 'dialog', 'aria-modal': 'true', 'aria-label': spec.title || 'Dialog' },
      spec.title ? el('h2', {}, spec.title) : null, bodyBox, bar);
    const veil = el('div', { class: 'modal-veil' + (spec.dock ? ' dock' : '') }, card);
    let done;
    const promise = new Promise((resolve) => { done = resolve; });
    const entry = { veil, spec, closed: false };
    entry.close = (value) => {
      if (entry.closed) return;
      entry.closed = true;
      stack.splice(stack.indexOf(entry), 1);
      veil.remove();
      if (spec.onClose) spec.onClose(value);
      done(value);
      if (!stack.length && typeof Game !== 'undefined') Game.modalsClosed();
    };
    entry.draw = () => {
      const scroll = bodyBox.scrollTop;
      clear(bodyBox);
      const body = typeof spec.body === 'function' ? spec.body(entry) : spec.body;
      /* bodies may nest lists of parts and leave gaps where a part does not apply */
      for (const part of [body].flat(Infinity)) if (part) bodyBox.append(typeof part === 'string' ? el('p', {}, part) : part);
      clear(bar);
      const actions = typeof spec.actions === 'function' ? spec.actions(entry) : spec.actions || [{ label: 'Close', value: null }];
      for (const a of actions) {
        bar.append(button(a.label, () => { if (a.fn) a.fn(entry); if (!a.keep) entry.close(a.value); }, { class: a.primary ? 'primary' : '', disabled: a.disabled, title: a.title }));
      }
      bodyBox.scrollTop = scroll;
    };
    entry.redraw = entry.draw;
    entry.draw();
    root.append(veil);
    stack.push(entry);
    const focus = card.querySelector('input') || bar.querySelector('button.primary:not([disabled])') || bar.querySelector('button:not([disabled])');
    if (focus) focus.focus({ preventScroll: true });
    return { promise, close: entry.close, redraw: entry.draw, el: card };
  }

  const isOpen = () => stack.length > 0;
  function closeAll() { for (const e of stack.slice()) e.close(null); }

  /* Keyboard handling while a dialog is up. Returns true if it was ours. */
  function dialogKey(e) {
    const top = stack[stack.length - 1];
    if (!top) return false;
    const tag = e.target && e.target.tagName;
    if (e.key === 'Escape') {
      e.preventDefault();
      if (top.spec.closable !== false) top.close(null);
    } else if (e.key === 'Enter' && tag !== 'BUTTON' && tag !== 'SELECT' && tag !== 'TEXTAREA') {
      e.preventDefault();
      const b = top.veil.querySelector('.modal-actions button.primary:not([disabled])');
      if (b) b.click();
    }
    return true;
  }

  /* options: [{label, value, primary, disabled, title}] */
  function choice(title, text, options, extra) {
    return modal(Object.assign({ title, body: text, actions: options, closable: false }, extra)).promise;
  }
  const notify = (title, text, label) => choice(title, text, [{ label: label || 'Continue', value: true, primary: true }], { closable: true });
  const confirm = (title, text, yes, no) => choice(title, text, [{ label: no || 'Cancel', value: false }, { label: yes || 'Yes', value: true, primary: true }], { closable: true });

  /* ---------- log and hint ---------- */

  function log(text, cls) {
    const box = $('#log');
    if (!box) return;
    box.append(el('div', { class: 'line ' + (cls || '') }, text));
    while (box.childElementCount > 250) box.firstChild.remove();
    box.scrollTop = box.scrollHeight;
  }
  const clearLog = () => clear($('#log'));
  const hint = (text) => { const h = $('#cmdhint'); if (h) h.textContent = text || ''; };

  /* ---------- command bar ---------- */

  const ICONS = {
    search: 'M10.5 3a7.5 7.5 0 0 1 5.9 12.1l4.8 4.8-1.4 1.4-4.8-4.8A7.5 7.5 0 1 1 10.5 3zm0 2a5.5 5.5 0 1 0 0 11 5.5 5.5 0 0 0 0-11z',
    camp: 'M12 3l10 17H2L12 3zm0 7l-4.6 8h9.2L12 10z',
    map: 'M3 5l6-2 6 2 6-2v16l-6 2-6-2-6 2V5zm7 .2v13.3l4 1.3V6.5l-4-1.3z',
    journal: 'M5 3h13a1 1 0 0 1 1 1v17H7a3 3 0 0 1-3-3V4a1 1 0 0 1 1-1zm2 14a1 1 0 0 0 0 2h10v-2H7zM8 7v2h7V7H8z',
    beast: 'M12 12c3 0 6 3 6 6 0 2-2 3-3.5 2.4-1.7-.6-3.3-.6-5 0C8 21 6 20 6 18c0-3 3-6 6-6zM6 8a2 2.6 0 1 1 0 .1zM10 4a2 2.6 0 1 1 0 .1zM14 4a2 2.6 0 1 1 0 .1zM18 8a2 2.6 0 1 1 0 .1z',
    menu: 'M4 6h16v2H4V6zm0 5h16v2H4v-2zm0 5h16v2H4v-2z',
    visit: 'M5 3h11v18H5V3zm8 8v3h1.5v-3H13zm5 9h2v1h-2v-1z',
    travel: 'M11 2h2v3h6l3 3-3 3h-6v2h-2v-2H5L2 8l3-3h6V2zm0 13h2v7h-2v-7z',
    cast: 'M12 2l2.4 6.6L21 9l-5.2 4.3L17.6 21 12 16.8 6.4 21l1.8-7.7L3 9l6.6-.4L12 2z',
    turn: 'M11 2h2v6h6v2h-6v12h-2V10H5V8h6V2z',
    hide: 'M2 12c3-5 6.5-7 10-7s7 2 10 7c-3 5-6.5 7-10 7S5 17 2 12zm10-4a4 4 0 1 0 0 8 4 4 0 0 0 0-8zM3 21L21 3l1 1L4 22z',
    item: 'M9 2h6v2h-1v5l5 9a3 3 0 0 1-2.6 4H7.6A3 3 0 0 1 5 18l5-9V4H9V2zm-.6 14h7.2L12.8 11h-1.6l-2.8 5z',
    bandage: 'M7 3l14 14-4 4L3 7l4-4zm3 8a1 1 0 1 0 .1 0zm3 3a1 1 0 1 0 .1 0z',
    lay: 'M7 11V5a1.5 1.5 0 0 1 3 0v5h1V3.5a1.5 1.5 0 0 1 3 0V10h1V5a1.5 1.5 0 0 1 3 0v9c0 5-2.5 8-6.5 8S6 20 3 13c-.5-1.5 1.5-2.5 2.5-1l1.5 2v-3z',
    flee: 'M14 3a2 2 0 1 1 0 4 2 2 0 0 1 0-4zM9 8l5-1 2 4 4 1v2l-5-1-1-2-2 4 3 3v5h-2v-4l-4-3-2 4H2v-2h4l3-7-2 1v3H5v-4l4-3z',
    end: 'M6 2h12v2h-1c0 4-2 6-3.5 8 1.5 2 3.5 4 3.5 8h1v2H6v-2h1c0-4 2-6 3.5-8C9 10 7 8 7 4H6V2z',
    auto: 'M5 4l9 8-9 8V4zm10 0h3v16h-3V4z',
    stop: 'M6 6h12v12H6z',
    bag: 'M8 7V6a4 4 0 0 1 8 0v1h3l1 14H4L5 7h3zm2 0h4V6a2 2 0 0 0-4 0v1z',
    pad: 'M9 2h6v7h7v6h-7v7H9v-7H2V9h7V2z',
  };

  function icon(name) {
    const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    svg.setAttribute('viewBox', '0 0 24 24');
    svg.setAttribute('aria-hidden', 'true');
    const path = document.createElementNS('http://www.w3.org/2000/svg', 'path');
    path.setAttribute('d', ICONS[name] || ICONS.menu);
    path.setAttribute('fill', 'currentColor');
    path.setAttribute('fill-rule', 'evenodd');
    svg.append(path);
    return svg;
  }

  /* list: [{icon, label, key, fn, disabled, why}] */
  function commands(list, hintText) {
    const bar = clear($('#cmdbar'));
    for (const c of list) {
      const tip = c.label + (c.key ? ' (' + c.key + ')' : '') + (c.why ? ' \u2014 ' + c.why : '');
      const b = el('button', { type: 'button', class: 'cmd' + (c.primary ? ' primary' : '') + (c.disabled ? ' off' : ''), title: tip, 'aria-label': tip, 'aria-disabled': c.disabled ? 'true' : null, 'data-cmd': c.id || c.icon }, icon(c.icon), el('span', {}, c.label));
      /* unavailable commands stay clickable so they can say why */
      b.onclick = () => { if (c.disabled) log(c.label + ': ' + (c.why || 'not available now.'), 'dim'); else c.fn(); b.blur(); };
      bar.append(b);
    }
    hint(hintText);
  }

  /* ---------- party drawer ---------- */

  let drawerSig = '';
  const drawerOpen = () => $('#party').classList.contains('open');

  function setDrawer(open, remember) {
    $('#party').classList.toggle('open', open);
    $('#partyBtn').setAttribute('aria-expanded', String(open));
    if (remember !== false) { try { localStorage.setItem('emberfall.party', open ? '1' : '0'); } catch (e) { /* storage may be unavailable */ } }
    if (open) party(true);
  }

  const members = () => (G ? G.party.map((id) => G.roster.find((c) => c.id === id)).filter(Boolean) : []);
  const condition = (pc) => (pc.dead ? (pc.lost ? 'Lost' : 'Dead') : pc.hp <= 0 ? 'Unconscious' : pc.poison ? 'Poisoned' : '');

  function pips(pc) {
    const out = [];
    if (Rules.casterType(pc)) {
      const slots = Rules.slots(pc);
      for (let l = 1; l <= 9; l++) {
        if (!slots[l - 1]) continue;
        const ready = Rules.levelCopies(pc.mem, l);
        out.push(el('span', { class: 'pips', title: 'Level ' + l + ': ' + ready + ' ready of ' + slots[l - 1] }, el('em', {}, l), '\u25CF'.repeat(Math.min(ready, 12)) + '\u25CB'.repeat(Math.max(0, Math.min(slots[l - 1], 12) - ready))));
      }
    }
    if (pc.cls === 'P') out.push(el('span', { class: 'pips', title: 'Lay on hands' }, el('em', {}, '\u271A'), pc.layUsed ? '\u25CB' : '\u25CF'));
    return out;
  }

  function restores(pc) {
    if (pc.dead) return '';
    const bits = [];
    if (pc.hp < pc.maxhp) bits.push('+1 HP');
    if (Rules.casterType(pc)) {
      const spent = Object.keys(pc.prep).reduce((n, id) => n + Math.max(0, pc.prep[id] - (pc.mem[id] || 0)), 0);
      if (spent) bits.push(spent + ' spell' + (spent > 1 ? 's' : ''));
    }
    if (pc.layUsed) bits.push('hands');
    return bits.length ? 'Rest restores ' + bits.join(', ') : '';
  }

  function party(force) {
    const bar = $('#partyPips');
    const list = members();
    clear(bar);
    for (const pc of list) {
      const r = pc.hp / pc.maxhp;
      bar.append(el('i', { class: 'pip ' + (pc.dead ? 'dead' : r > 0.66 ? 'ok' : r > 0.33 ? 'hurt' : 'bad'), style: '--c:' + pc.color }));
    }
    if (!drawerOpen()) { drawerSig = ''; return; }
    const sig = JSON.stringify(list.map((p) => [p.id, p.name, p.hp, p.maxhp, p.lvl, p.xp, p.eq, p.mem, p.prep, p.dead, p.layUsed, !!p.poison, p.fx]));
    if (!force && sig === drawerSig) return;
    drawerSig = sig;
    const box = clear($('#partyList'));
    list.forEach((pc, i) => {
      const d = Rules.derive(pc);
      const cond = condition(pc);
      const marks = [];
      if (pc.fx.armor) marks.push('Armor ' + pc.fx.armor.left);
      if (pc.fx.strength) marks.push('Strength');
      if (pc.poison) marks.push('Venom');
      box.append(el('button', { type: 'button', class: 'member' + (pc.dead ? ' dead' : ''), onclick: () => sheet(pc.id), 'aria-label': 'Open sheet of ' + pc.name },
        Fig.portrait(pc, 46),
        el('div', { class: 'info' },
          el('div', { class: 'name' }, (i + 1) + '. ' + pc.name, Rules.canTrain(pc) ? el('span', { class: 'train', title: 'Ready to train' }, ' \u25B2') : null),
          el('div', { class: 'sub' }, Rules.RACES[pc.race].name + ' ' + Rules.CLASSES[pc.cls].name + ' ' + pc.lvl),
          el('div', { class: 'hp' }, el('div', { style: 'width:' + Math.max(0, Math.min(100, (pc.hp / pc.maxhp) * 100)) + '%' })),
          el('div', { class: 'sub' }, 'HP ' + pc.hp + '/' + pc.maxhp + ' \u00B7 AC ' + d.ac, cond ? el('b', { class: 'bad' }, ' \u00B7 ' + cond) : null),
          el('div', { class: 'piprow' }, pips(pc)),
          marks.length ? el('div', { class: 'sub magic' }, marks.join(' \u00B7 ')) : null,
          restores(pc) ? el('div', { class: 'sub dim' }, restores(pc)) : null)));
    });
  }

  /* ---------- HUD ---------- */

  function hud(info) {
    $('#locName').textContent = info.place || '';
    $('#facing').textContent = info.facing || '';
    $('#clock').textContent = info.time || '';
    $('#goldHud').textContent = info.gold === undefined ? '' : info.gold + ' gp';
    party();
  }

  /* ---------- items ---------- */

  function itemText(it) {
    if (!it) return '';
    if (it.t === 'w') return 'Damage ' + it.dmg[0] + ' / ' + it.dmg[1] + (it.magic ? ', +' + it.magic : '') + (it.hands === 2 ? ', two-handed' : '') + (it.silver ? ', silver' : '') + (it.slay ? ', +' + it.slay.bonus + ' vs ' + it.slay.tag : '');
    if (it.t === 'r') return 'Missile ' + it.dmg[0] + ', range ' + it.range[0] * 3 + '/' + it.range[1] * 3 + '/' + it.range[2] * 3 + ' squares' + (it.magic ? ', +' + it.magic : '') + (it.slay ? ', +' + it.slay.bonus + ' vs ' + it.slay.tag : '');
    if (it.t === 'a') return 'Armor class ' + (it.ac - (it.magic || 0));
    if (it.t === 's') return 'Shield +' + (1 + (it.magic || 0)) + ' AC';
    if (it.t === 'm') return fxText(it.fx);
    if (it.t === 'p') return it.use.heal ? 'Heals ' + it.use.heal + (it.use.antivenom ? ', ends venom' : '') : it.use.antivenom ? 'Ends venom' : 'A short battle enchantment';
    if (it.t === 'd') return it.powers.map((p) => SPELLS[p.spell].name + (p.cost > 1 ? ' (' + p.cost + ' charges)' : '')).join(', ') + (it.random ? ' \u2014 at random' : '') + '; ' + it.charges + ' charges';
    if (it.t === 'x') return it.ward ? 'Wards the company against ' + it.ward + ' creatures for one battle' : SPELLS[it.spell].desc;
    if (it.t === 'k') return 'Raises ' + Rules.STAT_NAMES[it.ability] + ' by one (to 18), once';
    if (it.t === 'v') return 'Worth ' + it.price + ' gp';
    return it.desc || '';
  }

  function fxText(fx) {
    const names = { ac: (v) => '+' + v + ' armor class', save: (v) => '+' + v + ' saves', hit: (v) => '+' + v + ' to hit', dmg: (v) => '+' + v + ' damage', str: (v) => 'strength ' + v, regen: (v) => 'regenerates ' + v + ' per round', wizardry: (v) => 'doubles level ' + v[0] + ' spells', acSet: (v) => 'armor class ' + v + ' if unarmored', silent: (v) => '+' + v + '% move silently', hide: (v) => '+' + v + '% hide', locks: (v) => '+' + v + '% locks and traps', freeAction: () => 'free action', invis: () => 'invisible at the start of battle', poisonWard: () => 'wards against poison', poisonImmune: () => 'immune to poison', drainWard: () => 'wards against level drain', fireRes: () => 'resists fire', coldRes: () => 'resists cold', magicRes: (v) => v + '% magic resistance', speedBoots: () => 'great speed', striding: () => 'long stride', missileHit: (v) => '+' + v + ' missile hit', missileWard: () => 'turns magic missiles', favored: (v) => '+' + v.bonus + ' vs ' + v.tag };
    return Object.keys(fx || {}).map((k) => (names[k] ? names[k](fx[k]) : k)).join(', ');
  }

  /* ---------- character sheet ---------- */

  function sheet(pcId) {
    if (!G || !G.roster.some((c) => c.id === pcId)) return;
    const inCombat = Combat.active;
    const m = modal({
      title: 'Character', wide: true, cls: 'sheet', closable: true,
      body: (dlg) => sheetBody(G.roster.find((c) => c.id === pcId), dlg, inCombat),
      actions: [{ label: 'Close', value: null, primary: true }],
      onClose: () => Game.refresh(),
    });
    return m.promise;
  }

  const sign = (n) => (n >= 0 ? '+' : '') + n;

  function abilityNote(pc, k) {
    const v = Rules.stat(pc, k);
    if (k === 'str') { const s = Rules.strMods(pc); return sign(s.hit) + ' hit, ' + sign(s.dmg) + ' damage, force doors ' + s.doors + ' in 20'; }
    if (k === 'dex') { const d = Rules.dexTable(v); return sign(d.missile) + ' missile, ' + sign(d.ac) + ' AC'; }
    if (k === 'con') return sign(Rules.conHp(v, Rules.isWarrior(pc.cls))) + ' HP per level, raising ' + Rules.raiseSurvival(v) + '%';
    if (k === 'int') return pc.cls === 'M' ? Rules.intLearn(v) + '% to learn a spell' : '';
    if (k === 'wis') return sign(Rules.wisMental(v)) + ' vs mind magic' + (pc.cls === 'C' && Rules.spellFail(v) ? ', ' + Rules.spellFail(v) + '% spell failure' : '');
    return sign(Rules.chaReaction(v)) + ' reaction';
  }

  function features(pc) {
    const out = [Rules.CLASSES[pc.cls].note];
    const d = Rules.derive(pc);
    if (pc.cls === 'F') out.push('Specialized in ' + (Rules.SPECIALTIES[pc.spec] || pc.spec) + (d.spec ? ' (wielded: bonus applies).' : ' (not wielded now).'));
    if (pc.cls === 'P') out.push('Lay on hands: ' + 2 * pc.lvl + ' HP, ' + (pc.layUsed ? 'used until rest.' : 'ready.'));
    if (pc.cls === 'R') {
      out.push('Species enemy: ' + Rules.RANGER_FOES[pc.foe] + ' (+4 hit, +' + pc.lvl + ' melee damage).');
      out.push(d.offhand ? 'Off-hand strike active: 1d6' + sign(d.str.dmg) + '.' : 'Off-hand strike inactive (needs light armor, one-handed weapon, no shield).');
    }
    const tl = Rules.turnLevel(pc);
    if (tl) {
      const names = ['Skeleton', 'Zombie', 'Ghoul', 'Shadow', 'Wight', 'Ghast', 'Wraith', 'Mummy', 'Spectre', 'Vampire'];
      out.push('Turning: ' + names.map((n, i) => { const t = Rules.turnTarget(tl, i + 1); return t === null ? null : n + ' ' + (typeof t === 'number' ? t + '+' : t); }).filter(Boolean).join(', ') + '.');
    }
    if (pc.cls === 'T') {
      const s = Rules.thiefSkills(pc);
      out.push(Object.keys(s).map((k) => Rules.SKILLS[k] + ' ' + s[k] + '%').join(', ') + '.');
      out.push('Backstab: +4 to hit, weapon dice \u00D7' + Math.min(5, 2 + Math.floor((pc.lvl - 1) / 4)) + '.' + (Rules.lightlyArmored(pc) ? '' : ' Armor too heavy to hide.'));
    }
    out.push(Rules.RACES[pc.race].name + ': ' + Rules.RACES[pc.race].note);
    return out;
  }

  function sheetBody(pc, m, inCombat) {
    if (!pc) return 'That adventurer is gone.';
    const d = Rules.derive(pc);
    const inParty = G.party.includes(pc.id);
    const redraw = () => { m.redraw(); Game.refresh(); };
    const next = Rules.nextXp(pc);
    const head = el('div', { class: 'sheet-head' }, Fig.portrait(pc, 96), el('div', {},
      el('h3', {}, pc.name),
      el('div', {}, Rules.RACES[pc.race].name + ' ' + Rules.CLASSES[pc.cls].name + ', level ' + pc.lvl + ' \u00B7 ' + Rules.ALIGNMENTS[pc.align]),
      el('div', {}, 'XP ' + pc.xp + (next ? ' / ' + next : ' (maximum level)'), Rules.canTrain(pc) ? el('b', { class: 'good' }, ' \u2014 ready to train') : null),
      el('div', { class: condition(pc) ? 'bad' : 'good' }, condition(pc) || 'Healthy')));
    if (inParty && !inCombat) {
      const i = G.party.indexOf(pc.id);
      const move = (by) => () => { G.party.splice(i, 1); G.party.splice(i + by, 0, pc.id); redraw(); };
      head.append(el('div', { class: 'col' }, button('March forward', move(-1), { disabled: i === 0 }), button('March back', move(1), { disabled: i === G.party.length - 1 })));
    }

    const abil = el('table', { class: 'stats' }, Rules.STATS.map((k) => el('tr', {}, el('th', {}, Rules.STAT_NAMES[k]), el('td', {}, k === 'str' ? Rules.strLabel(pc) : Rules.stat(pc, k)), el('td', { class: 'dim' }, abilityNote(pc, k)))));
    const attacks = [];
    const atkLabel = (n) => (n % 1 ? n * 2 + '/2' : String(n)) + ' a round';
    attacks.push(el('div', {}, d.melee.name + ': ' + atkLabel(d.attacks) + ', ' + sign(d.hit) + ' to hit, ' + d.melee.dmg[0] + sign(d.dmg)));
    if (d.missile) attacks.push(el('div', {}, d.missile.name + ': ' + d.rof + ' a round, ' + sign(d.mHit) + ' to hit, ' + d.missile.dmg[0] + sign(d.mDmg)));
    const combat = el('div', {},
      el('div', { class: 'big' }, 'HP ' + pc.hp + '/' + pc.maxhp + '  \u00B7  AC ' + d.ac + '  \u00B7  THAC0 ' + d.thac0 + '  \u00B7  MV ' + d.mv),
      attacks,
      el('table', { class: 'stats' }, Rules.SAVE_NAMES.map((n, i) => el('tr', {}, el('th', {}, n), el('td', {}, d.saves[i] + '+')))));

    const columns = el('div', { class: 'cols' }, el('section', {}, el('h4', {}, 'Abilities'), abil, el('h4', {}, 'In battle'), combat), el('section', {}, el('h4', {}, 'Features'), features(pc).map((t) => el('p', {}, t))));

    /* equipment and pack */
    const locked = inCombat ? 'Not during battle.' : pc.dead ? 'The dead do nothing.' : '';
    const slotsBox = el('div', { class: 'list' }, Object.keys(Rules.SLOT_NAMES).map((slot) => {
      const it = pc.eq[slot] && item(pc.eq[slot]);
      if (!it && !['melee', 'missile', 'armor', 'shield'].includes(slot)) return null;
      return el('div', { class: 'row' }, el('span', { class: 'slot' }, Rules.SLOT_NAMES[slot]), el('span', { class: 'grow', title: itemText(it) }, it ? it.name : '\u2014'),
        it && !inCombat ? button('Remove', () => { Rules.unequip(pc, slot); redraw(); }) : null);
    }));

    const others = members().filter((o) => o.id !== pc.id && !o.dead);
    const pack = el('div', { class: 'list' }, pc.inv.length ? pc.inv.map((id, idx) => {
      const it = item(id);
      if (!it) return el('div', { class: 'row' }, id);
      const acts = [];
      if (!locked) {
        if ('wrasm'.includes(it.t)) {
          const why = Rules.equipProblem(pc, it);
          acts.push(button('Equip', () => { const r = Rules.equip(pc, idx); log(r.msg, r.ok ? '' : 'bad'); redraw(); }, { disabled: !!why, title: why }));
        }
        if (it.t === 'p') {
          const useful = it.use.heal ? pc.hp < pc.maxhp || (it.use.antivenom && pc.poison) : it.use.antivenom ? !!pc.poison : false;
          acts.push(button('Use', () => { Game.drinkPotion(pc, idx); redraw(); }, { disabled: !useful, title: it.use.buff ? 'Drink this in battle.' : useful ? '' : 'Nothing for it to do.' }));
        }
        if (it.t === 'k') acts.push(button('Read', () => { Game.readBook(pc, idx); redraw(); }, { disabled: pc[it.ability] >= 18 }));
        if (it.t === 'x' && it.spell) {
          const s = SPELLS[it.spell];
          if (Rules.FIELD_SPELLS.includes(it.spell)) acts.push(button('Read', () => Game.fieldScroll(pc, idx).then(redraw), { disabled: !Rules.canUse(pc, it) }));
          if (pc.cls === 'M' && s.c === 'M') {
            const known = pc.book.includes(it.spell);
            const can = Rules.slots(pc)[s.l - 1] > 0;
            acts.push(button('Learn', () => { Game.learnScroll(pc, idx); redraw(); }, { disabled: known || !can, title: known ? 'Already in the spellbook.' : can ? Rules.intLearn(pc.int) + '% chance; the scroll is used up' : 'Too high a level to study yet.' }));
          }
        }
        if (it.t === 'd' && it.powers.some((p) => Rules.FIELD_SPELLS.includes(p.spell))) acts.push(button('Use', () => Game.fieldDevice(pc, idx).then(redraw), { disabled: !Rules.canUse(pc, it) }));
        if (inParty && others.length) {
          const sel = el('select', { 'aria-label': 'Give ' + it.name + ' to' }, el('option', { value: '' }, 'Give\u2026'), others.map((o) => el('option', { value: o.id }, o.name)));
          sel.onchange = () => {
            const to = others.find((o) => o.id === sel.value);
            if (!to) return;
            pc.inv.splice(idx, 1);
            to.inv.push(id);
            log(pc.name + ' hands the ' + it.name + ' to ' + to.name + '.');
            redraw();
          };
          acts.push(sel);
        }
        if (inParty && it.t !== 'q') acts.push(button('Drop', () => { Game.drop(pc, idx); redraw(); }));
      }
      return el('div', { class: 'row' }, el('span', { class: 'grow' }, el('b', {}, it.name), el('small', {}, itemText(it))), acts);
    }) : el('div', { class: 'dim' }, 'The pack is empty.'));

    const ground = inParty && !inCombat ? Game.groundHere() : [];
    const groundBox = ground.length ? [el('h4', {}, 'On this square'), el('div', { class: 'list' }, ground.map((id, i) => el('div', { class: 'row' }, el('span', { class: 'grow' }, item(id).name), button('Take', () => { Game.take(pc, i); redraw(); }, { disabled: !!locked }))))] : null;

    return [head, columns, el('div', { class: 'cols' }, el('section', {}, el('h4', {}, 'Equipped'), slotsBox, groundBox), el('section', {}, el('h4', {}, 'Pack'), pack)), spellSection(pc, inCombat, redraw)];
  }

  function spellSection(pc, inCombat, redraw) {
    if (!Rules.casterType(pc)) return null;
    const slots = Rules.slots(pc);
    const out = [el('h4', {}, pc.cls === 'M' ? 'Spellbook' : 'Prayers'), el('p', { class: 'dim' }, 'Choose what to prepare with + and \u2212. Changes take effect at your next rest; ready copies are what you can cast now.')];
    if (pc.cls === 'C' && Rules.spellFail(pc.wis)) out.push(el('p', { class: 'bad' }, 'Low wisdom: ' + Rules.spellFail(pc.wis) + '% chance a spell fails.'));
    for (let l = 1; l <= 9; l++) {
      if (!slots[l - 1]) continue;
      const chosen = Rules.levelCopies(pc.prep, l);
      out.push(el('h5', {}, 'Level ' + l + ' \u2014 ' + chosen + ' of ' + slots[l - 1] + ' chosen, ' + Rules.levelCopies(pc.mem, l) + ' ready'));
      out.push(el('div', { class: 'list' }, Rules.spellChoices(pc, l).map((id) => {
        const s = SPELLS[id];
        const n = pc.prep[id] || 0, ready = pc.mem[id] || 0;
        const acts = [];
        if (!inCombat) {
          acts.push(button('\u2212', () => { pc.prep[id] = n - 1; if (!pc.prep[id]) delete pc.prep[id]; redraw(); }, { disabled: !n, 'aria-label': 'Prepare one less ' + s.name }),
            button('+', () => { pc.prep[id] = n + 1; redraw(); }, { disabled: chosen >= slots[l - 1], 'aria-label': 'Prepare one more ' + s.name }));
          if (Rules.FIELD_SPELLS.includes(id)) acts.push(button('Cast', () => Game.castField(pc, id).then(redraw), { disabled: !ready || !Rules.conscious(pc) || !G.party.includes(pc.id), title: ready ? '' : 'No ready copy.' }));
        }
        return el('div', { class: 'row' }, el('span', { class: 'grow' }, el('b', {}, s.name), el('small', {}, s.desc)), el('span', { class: 'count', title: 'prepared / ready' }, n + ' / ' + ready), acts);
      })));
    }
    return out;
  }

  /* ---------- character creation ---------- */

  function createCharacter() {
    const state = { name: '', race: 'human', cls: 'F', align: 'NG', color: Rules.COLORS[0], spec: 'longSword', foe: 'goblin', stats: null };
    let m = null;
    const reroll = () => { state.stats = Rules.rollStats(state.race, state.cls); };
    reroll();
    const select = (label, value, options, onchange) => {
      const s = el('select', {}, options.map(([v, t]) => el('option', { value: v }, t)));
      s.value = value;
      s.onchange = () => { onchange(s.value); m.redraw(); };
      return el('label', {}, el('span', {}, label), s);
    };
    const nameInput = el('input', { type: 'text', maxlength: '20', autocomplete: 'off', 'aria-label': 'Name' });
    nameInput.oninput = () => {
      state.name = nameInput.value;
      const ok = m.el.querySelector('.modal-actions .primary');
      if (ok) ok.disabled = !state.name.trim();
    };
    m = modal({
      title: 'Create an adventurer', wide: true, closable: true,
      body: () => {
        const R = Rules.RACES[state.race];
        nameInput.value = state.name;
        const preview = Rules.createCharacter(Object.assign({}, state, { name: state.name.trim() || 'Nameless', id: 'preview' }));
        const d = Rules.derive(preview);
        const form = el('section', { class: 'form' },
          el('label', {}, el('span', {}, 'Name'), nameInput),
          button('Suggest a name', () => { state.name = Dice.pick(R.names); m.redraw(); }),
          select('Race', state.race, Object.keys(Rules.RACES).map((k) => [k, Rules.RACES[k].name]), (v) => {
            state.race = v;
            if (!Rules.RACES[v].classes.includes(state.cls)) state.cls = 'F';
            reroll();
          }),
          select('Class', state.cls, Rules.RACES[state.race].classes.split('').filter((c) => c !== 'P' || state.race === 'human').map((c) => [c, Rules.CLASSES[c].name]), (v) => {
            state.cls = v;
            if (!Rules.alignmentsFor(v).includes(state.align)) state.align = Rules.alignmentsFor(v)[0];
            reroll();
          }),
          select('Alignment', state.align, Rules.alignmentsFor(state.cls).map((a) => [a, Rules.ALIGNMENTS[a]]), (v) => { state.align = v; }),
          state.cls === 'F' ? select('Specialty', state.spec, Object.entries(Rules.SPECIALTIES), (v) => { state.spec = v; }) : null,
          state.cls === 'R' ? select('Species enemy', state.foe, Object.entries(Rules.RANGER_FOES), (v) => { state.foe = v; }) : null,
          el('div', { class: 'swatches', role: 'radiogroup', 'aria-label': 'Color' }, Rules.COLORS.map((c) => button('', () => { state.color = c; m.redraw(); }, { class: 'swatch' + (c === state.color ? ' on' : ''), style: 'background:' + c, 'aria-label': 'Color ' + c, 'aria-checked': String(c === state.color), role: 'radio' }))));
        const card = el('section', { class: 'preview' }, Fig.portrait(preview, 120),
          el('table', { class: 'stats' }, Rules.STATS.map((k) => el('tr', {}, el('th', {}, Rules.STAT_NAMES[k]), el('td', {}, k === 'str' ? Rules.strLabel(preview) : preview[k])))),
          el('div', { class: 'big' }, 'HP ' + preview.maxhp + ' \u00B7 AC ' + d.ac + ' \u00B7 THAC0 ' + d.thac0),
          el('p', { class: 'dim' }, Rules.CLASSES[state.cls].note),
          el('p', { class: 'dim' }, R.note),
          button('Reroll abilities', () => { reroll(); m.redraw(); }));
        return el('div', { class: 'cols' }, form, card);
      },
      actions: () => [{ label: 'Cancel', value: null }, { label: 'Add to the roster', primary: true, disabled: !state.name.trim(), value: 'ok' }],
    });
    return m.promise.then((v) => (v === 'ok' && state.name.trim() ? Rules.createCharacter(Object.assign({}, state, { name: state.name.trim().slice(0, 20) })) : null));
  }

  /* ---------- roster (assembly screen and inns) ---------- */

  function rosterView(redraw) {
    const party = members();
    const waiting = G.roster.filter((c) => !G.party.includes(c.id));
    const card = (pc, acts) => {
      const d = Rules.derive(pc);
      return el('div', { class: 'roster-card' }, Fig.portrait(pc, 56),
        el('div', { class: 'grow' },
          el('b', {}, pc.name), el('div', { class: 'sub' }, Rules.RACES[pc.race].name + ' ' + Rules.CLASSES[pc.cls].name + ' ' + pc.lvl + ' \u00B7 HP ' + pc.hp + '/' + pc.maxhp + ' \u00B7 AC ' + d.ac + (condition(pc) ? ' \u00B7 ' + condition(pc) : '')),
          el('div', { class: 'sub dim' }, Rules.STATS.map((k) => k.toUpperCase() + ' ' + (k === 'str' ? Rules.strLabel(pc) : pc[k])).join('  '))),
        el('div', { class: 'acts' }, button('Sheet', () => sheet(pc.id).then(redraw)), acts));
    };
    return el('div', { class: 'cols roster' },
      el('section', {}, el('h3', {}, 'Waiting (' + waiting.length + ')'),
        waiting.map((pc) => card(pc, [
          button('Add', () => { G.party.push(pc.id); redraw(); }, { class: 'primary', disabled: G.party.length >= 6, title: G.party.length >= 6 ? 'The company is full.' : '' }),
          button('Delete', () => confirm('Delete ' + pc.name + '?', 'They will be gone for good, with everything they carry.', 'Delete').then((y) => { if (y) { G.roster.splice(G.roster.indexOf(pc), 1); redraw(); } })),
        ])),
        waiting.length ? null : el('p', { class: 'dim' }, 'Nobody is waiting.'),
        button('Create an adventurer', () => createCharacter().then((pc) => { if (pc) { Campaign.recruit(pc); redraw(); } }))),
      el('section', {}, el('h3', {}, 'Company (' + party.length + '/6) \u00B7 ' + G.gold + ' gp'),
        party.map((pc, i) => card(pc, [
          button('\u2191', () => { G.party.splice(i, 1); G.party.splice(i - 1, 0, pc.id); redraw(); }, { disabled: i === 0, 'aria-label': 'Move forward' }),
          button('\u2193', () => { G.party.splice(i, 1); G.party.splice(i + 1, 0, pc.id); redraw(); }, { disabled: i === party.length - 1, 'aria-label': 'Move back' }),
          button('Remove', () => { G.party.splice(i, 1); redraw(); }),
        ])),
        party.length ? el('p', { class: 'dim' }, 'The first three able members stand in the front rank.') : el('p', { class: 'dim' }, 'Add up to six adventurers.')));
  }

  function rosterDialog() {
    const able = () => members().some(Rules.conscious);
    const m = modal({
      title: 'The company', wide: true, closable: false,
      body: () => rosterView(() => { m.redraw(); Game.refresh(); }),
      actions: () => [{ label: 'Done', primary: true, disabled: !able(), title: able() ? '' : 'You need a conscious adventurer.' }],
    });
    return m.promise;
  }

  /* ---------- shops and services ---------- */

  function buyerTabs(state, redraw) {
    return el('div', { class: 'tabs' }, members().map((pc) => button(pc.name.split(' ')[0], () => { state.buyer = pc.id; redraw(); }, { class: pc.id === state.buyer ? 'on' : '' })));
  }

  function shop(kind) {
    const stock = Campaign.stock(kind);
    const first = members().find(Rules.conscious) || members()[0];
    const state = { buyer: first && first.id, mode: 'buy' };
    const m = modal({
      title: Campaign.serviceName(kind), wide: true, closable: true,
      body: () => {
        const pc = members().find((c) => c.id === state.buyer);
        const redraw = () => { m.redraw(); Game.refresh(); };
        if (!pc) return 'Nobody is here to shop.';
        const rows = state.mode === 'buy'
          ? stock.map((id) => {
            const it = item(id);
            const usable = Rules.canUse(pc, it);
            return el('div', { class: 'row' + (usable ? '' : ' unusable') }, el('span', { class: 'grow' }, el('b', {}, it.name), el('small', {}, itemText(it) + (usable ? '' : ' \u2014 ' + pc.name.split(' ')[0] + ' cannot use this'))), el('span', { class: 'count' }, it.price + ' gp'),
              button('Buy', () => {
                if (G.gold < it.price) return;
                G.gold -= it.price;
                const worn = Rules.stow(pc, id);
                log(pc.name + ' buys ' + it.name + (worn ? ' and readies it.' : '.'), 'good');
                redraw();
              }, { disabled: G.gold < it.price, title: G.gold < it.price ? 'Not enough gold.' : '' }));
          })
          : pc.inv.map((id, i) => {
            const it = item(id);
            const worth = Rules.sellPrice(it);
            return el('div', { class: 'row' }, el('span', { class: 'grow' }, el('b', {}, it.name), el('small', {}, itemText(it))), el('span', { class: 'count' }, worth + ' gp'),
              button('Sell', () => { pc.inv.splice(i, 1); G.gold += worth; log(pc.name + ' sells ' + it.name + ' for ' + worth + ' gp.'); redraw(); }, { disabled: it.t === 'q', title: it.t === 'q' ? 'Someone is waiting for that.' : '' }));
          });
        return [el('div', { class: 'big' }, G.gold + ' gp in the company purse'), buyerTabs(state, redraw),
          el('div', { class: 'tabs' }, button('Buy', () => { state.mode = 'buy'; redraw(); }, { class: state.mode === 'buy' ? 'on' : '' }), button('Sell from pack', () => { state.mode = 'sell'; redraw(); }, { class: state.mode === 'sell' ? 'on' : '' })),
          el('div', { class: 'list' }, rows.length ? rows : el('div', { class: 'dim' }, 'Nothing here.'))];
      },
      actions: [{ label: 'Leave', primary: true }],
    });
    return m.promise.then(() => Game.refresh());
  }

  function temple() {
    const services = [
      { id: 'light', name: 'Cure Light Wounds', price: 20, ok: (p) => !p.dead && p.hp < p.maxhp, go: (p) => 'Healed ' + Rules.heal(p, Dice.roll('1d8')) + ' hit points.' },
      { id: 'serious', name: 'Cure Serious Wounds', price: 60, ok: (p) => !p.dead && p.maxhp - p.hp > 4, go: (p) => 'Healed ' + Rules.heal(p, Dice.roll('2d8+1')) + ' hit points.' },
      { id: 'poison', name: 'Neutralize Poison', price: 80, ok: (p) => !p.dead && !!p.poison, go: (p) => { delete p.poison; return p.name + ' is cleansed.'; } },
      { id: 'raise', name: 'Raise Dead', price: 400, ok: (p) => p.dead && !p.lost, go: (p) => Rules.raiseDead(p).msg },
    ];
    const m = modal({
      title: Campaign.serviceName('temple'), closable: true,
      body: () => {
        const rows = [];
        for (const pc of members()) {
          for (const s of services) {
            if (!s.ok(pc)) continue;
            rows.push(el('div', { class: 'row' }, el('span', { class: 'grow' }, el('b', {}, pc.name), el('small', {}, s.name + ' \u00B7 HP ' + pc.hp + '/' + pc.maxhp + (pc.dead ? ' \u00B7 dead' : ''))), el('span', { class: 'count' }, s.price + ' gp'),
              button('Pay', () => { G.gold -= s.price; log(s.go(pc), 'spell'); m.redraw(); Game.refresh(); }, { disabled: G.gold < s.price, title: G.gold < s.price ? 'Not enough gold.' : '' })));
          }
        }
        return [el('div', { class: 'big' }, G.gold + ' gp'), rows.length ? el('div', { class: 'list' }, rows) : 'The priest looks you over. None of you need the temple today.'];
      },
      actions: [{ label: 'Leave', primary: true }],
    });
    return m.promise.then(() => Game.refresh());
  }

  function inn() {
    const living = () => members().filter((p) => !p.dead).length;
    const m = modal({
      title: Campaign.serviceName('inn'), closable: true,
      body: () => [
        'A bed, a meal and a bolted door. ' + living() + ' gp a night for the company.',
        el('div', { class: 'big' }, G.gold + ' gp \u00B7 ' + Game.timeText()),
        el('div', { class: 'list' }, members().map((p) => el('div', { class: 'row' }, el('span', { class: 'grow' }, p.name), el('span', { class: p.hp < p.maxhp ? 'bad' : 'good' }, p.dead ? 'dead' : p.hp + '/' + p.maxhp + ' HP')))),
      ],
      actions: () => {
        const cost = living(), poor = G.gold < cost || !cost;
        const hurt = members().some((p) => !p.dead && p.hp < p.maxhp);
        const acts = [
          { label: 'Rest the night', primary: true, keep: true, disabled: poor, title: poor ? 'Not enough gold.' : '', fn: () => { Game.innRest(false); m.redraw(); } },
          { label: 'Rest until healed', keep: true, disabled: poor || !hurt, fn: () => { Game.innRest(true); m.redraw(); } },
          { label: 'Change the company', keep: true, fn: () => rosterDialog().then(() => m.redraw()) },
          { label: 'Save', keep: true, fn: () => slots('save') },
        ];
        if (!Campaign.hasService('tavern')) acts.push({ label: 'Buy a round (2 gp)', keep: true, disabled: G.gold < 2, fn: () => { round(); m.redraw(); } });
        acts.push({ label: 'Leave', value: null });
        return acts;
      },
    });
    return m.promise.then(() => Game.refresh());
  }

  function round() {
    if (G.gold < 2) return;
    G.gold -= 2;
    const r = Campaign.rumor();
    log('Over the second cup: ' + r, 'spell');
    Journal.note('Rumor: ' + r);
    notify('A rumor', r);
    Game.refresh();
  }

  function tavern() {
    const m = modal({
      title: Campaign.serviceName('tavern'), closable: true,
      body: () => ['Smoke, dice and loose tongues. A round costs 2 gp.', el('div', { class: 'big' }, G.gold + ' gp')],
      actions: () => [{ label: 'Leave', value: null }, { label: 'Buy a round (2 gp)', primary: true, keep: true, disabled: G.gold < 2, fn: () => { round(); m.redraw(); } }],
    });
    return m.promise;
  }

  function training() {
    const m = modal({
      title: Campaign.serviceName('training'), closable: true,
      body: () => {
        const rows = members().map((pc) => {
          const ready = Rules.canTrain(pc), cost = Rules.trainCost(pc);
          const why = pc.dead ? 'dead' : !ready ? 'needs ' + (Rules.nextXp(pc) ? Rules.nextXp(pc) - pc.xp + ' more XP' : 'nothing more') : G.gold < cost ? 'not enough gold' : '';
          return el('div', { class: 'row' }, el('span', { class: 'grow' }, el('b', {}, pc.name), el('small', {}, Rules.CLASSES[pc.cls].name + ' ' + pc.lvl + (why ? ' \u2014 ' + why : ' \u2014 ready'))), el('span', { class: 'count' }, cost + ' gp'),
            button('Train', () => train(pc).then(() => { m.redraw(); Game.refresh(); }), { disabled: !!why, class: why ? '' : 'primary' }));
        });
        return [Campaign.serviceName('trainer') + ' takes payment before the first blow.', el('div', { class: 'big' }, G.gold + ' gp'), el('div', { class: 'list' }, rows)];
      },
      actions: [{ label: 'Leave', value: null }],
    });
    return m.promise.then(() => Game.refresh());
  }

  function train(pc) {
    const cost = Rules.trainCost(pc);
    if (!Rules.canTrain(pc) || G.gold < cost) return Promise.resolve();
    G.gold -= cost;
    const gain = Rules.levelUp(pc);
    log(pc.name + ' reaches level ' + pc.lvl + ' (+' + gain + ' HP).', 'good');
    Game.autosave();
    const known = Rules.learnable(pc);
    if (pc.cls !== 'M' || !known.length) return Promise.resolve();
    return choice(pc.name + ' may copy one new spell', 'Choose a spell for the book.', known.map((id) => ({ label: SPELLS[id].l + ' \u00B7 ' + SPELLS[id].name, value: id, title: SPELLS[id].desc })), { cls: 'picks' }).then((id) => {
      if (id) { pc.book.push(id); Rules.autoPrep(pc); log(pc.name + ' learns ' + SPELLS[id].name + '.', 'spell'); }
    });
  }

  /* ---------- help, slots, menu ---------- */

  function help() {
    const h = (t, ...p) => [el('h3', {}, t), p.map((x) => el('p', {}, x))];
    return modal({
      title: 'How to Play', wide: true, closable: true,
      body: [
        h('The loop', 'Choose an adventure, assemble a company of up to six, take commissions and buy supplies in town, explore and fight, return to the hall to be paid, rest at the inn and train at the yard. Finishing an adventure does not end your save.'),
        h('Walking (town and dungeon)', 'W or \u2191 step forward, S or \u2193 step back, A/\u2190 and D/\u2192 turn, Q and E step sideways. Walk forward into a service door to enter it, or into the gate to travel. F searches for secret doors and traps (10 minutes). R makes camp. P shows the company, 1\u20136 open a character sheet, M opens the map, J the journal, B the bestiary and Esc the menu. The \u2725 button shows touch pads.'),
        h('The wilderness', 'One square is a mile. W A S D or the arrows are north, west, south and east; Q E Z C are the diagonals. Click or tap the land to take one step that way. Step onto a site to visit it, and press Enter to visit again. Roads are fast; forest, hills and fen are slow. Ten hours of marching leaves you weary.'),
        h('Surprise and stealth', 'Creatures you can see may not have seen you. If they are unaware you may attack with a free round, back away, wait, or send a thief to creep up. Every further step risks being noticed. A heard or elven-footed company surprises more often; a ranger is surprised less. Ambushes lie hidden until you are on top of them. Thieves listen at doors by themselves.'),
        h('Battle', 'Initiative is rolled every round; low goes first. Tap a blue square to move, an enemy to attack; arrows or WASD step or strike in a straight direction. C casts, T turns undead, H hides, U uses an item, Space or Enter ends the turn, Q starts Auto-Battle. Attacking ends your movement. Leaving a foe\u2019s reach invites a free blow. A caster struck this round loses the chance to cast. To flee, stand on the edge of the field and choose Flee. At 0 hit points a hero falls and bleeds until bandaged or healed; at \u221210 they die.'),
        h('Spells', 'A spell is known (in the book or the prayer list), prepared (chosen on the sheet for the next rest) and ready (memorized now). Casting spends a ready copy. Changing preparations does nothing until you rest. Mages learn from training and from scrolls, with an intelligence check.'),
        h('Rest and training', 'Inns cost 1 gp a head, heal 3 hit points and restore spells. Camping takes 8 hours and heals 1, and dungeons are not quiet. Experience only makes you ready: pay 100 gp per level at the training hall to advance.'),
        h('Campaigns', 'The four adventures of the Emberwild Saga follow one another, and fifty further adventures span levels 1 to 20. From the menu in any safe town, Campaign travels elsewhere with your company, keeping their gear and every place you have left behind.'),
        h('About', 'Emberfall is an unofficial, non-commercial fan project. It is not an endorsed tabletop product or a licensed computer game.'),
      ],
      actions: [{ label: 'Close', primary: true }],
    }).promise;
  }

  /* mode 'save' or 'load'; resolves to the slot used, or null. */
  function slots(mode) {
    const list = mode === 'save' ? ['1', '2', '3'] : ['auto', '1', '2', '3'];
    let chosen = null;
    const m = modal({
      title: mode === 'save' ? 'Save the game' : 'Load a game', closable: true,
      body: () => el('div', { class: 'list' }, list.map((slot) => {
        const d = Game.readSave(slot);
        const meta = d && d.meta;
        const label = slot === 'auto' ? 'Autosave' : 'Slot ' + slot;
        return el('div', { class: 'row' }, el('span', { class: 'grow' }, el('b', {}, label), el('small', {}, meta ? meta.title + ' \u00B7 ' + meta.leader + ' (party level ' + meta.lvl + ') \u00B7 ' + meta.where + ' \u00B7 ' + meta.when + ' \u00B7 saved ' + meta.saved : d === false ? 'Unreadable' : 'Empty')),
          button(mode === 'save' ? (meta ? 'Overwrite' : 'Save') : 'Load', () => {
            if (mode === 'save') {
              if (Game.save(slot)) { log('Saved to ' + label.toLowerCase() + '.', 'good'); m.redraw(); chosen = slot; } else notify('Not saved', 'This browser would not let the game write its save.');
            } else { chosen = slot; m.close(slot); }
          }, { disabled: mode === 'load' && !meta }));
      })),
      actions: [{ label: 'Close', value: null }],
    });
    return m.promise.then(() => chosen);
  }

  function menu() {
    const act = (fn) => () => fn();
    const safe = Game.inSafeTown();
    modal({
      title: 'Menu', closable: true, cls: 'menu',
      body: [],
      actions: [
        { label: 'Map', fn: act(() => MapView.open()) },
        { label: 'Journal', fn: act(() => Journal.open()) },
        { label: 'Bestiary', fn: act(() => Bestiary.open()) },
        { label: 'Touch Controls', keep: true, fn: () => NavPad.cycle() },
        { label: 'Save', fn: act(() => slots('save')) },
        { label: 'Load', fn: act(() => slots('load').then((s) => { if (s) Game.load(s); })) },
        { label: 'Campaign', disabled: !safe, title: safe ? '' : 'Travel is arranged from a safe town.', fn: act(() => Campaign.travelDialog()) },
        { label: 'How to Play', fn: act(() => help()) },
        { label: 'Quit to Title', fn: act(() => confirm('Quit to title?', 'Anything since your last save or autosave will be lost.', 'Quit').then((y) => { if (y) Game.toTitle(); })) },
        { label: 'Resume', primary: true },
      ],
    });
  }

  return { $, el, button, clear, modal, isOpen, closeAll, dialogKey, choice, notify, confirm, log, clearLog, hint, commands, icon, party, setDrawer, drawerOpen, members, hud, itemText, sheet, createCharacter, rosterView, rosterDialog, shop, temple, inn, tavern, training, help, slots, menu, condition };
})();
