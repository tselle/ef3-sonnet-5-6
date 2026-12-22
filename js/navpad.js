'use strict';
/* On-screen direction pads for touch: remembered placement, hold to repeat. */

const NavPad = (() => {
  const KEY = 'emberfall.navpad';
  const MODES = ['off', 'right', 'left', 'both'];
  const LOCAL = [
    ['turnL', '\u21B6', 'Turn left'], ['fwd', '\u2191', 'Step forward'], ['turnR', '\u21B7', 'Turn right'],
    ['strafeL', '\u2190', 'Step left'], ['back', '\u2193', 'Step back'], ['strafeR', '\u2192', 'Step right'],
  ];
  const WILD = [
    ['-1,-1', '\u2196', 'North-west'], ['0,-1', 'N', 'North'], ['1,-1', '\u2197', 'North-east'],
    ['-1,0', 'W', 'West'], ['visit', 'Visit', 'Visit this place'], ['1,0', 'E', 'East'],
    ['-1,1', '\u2199', 'South-west'], ['0,1', 'S', 'South'], ['1,1', '\u2198', 'South-east'],
  ];

  let mode = 'off';
  let shown = 'hidden'; // 'local' | 'wild' | 'hidden'
  let handler = null;
  let timer = 0, repeater = 0;
  let built = '';

  function stop() {
    clearTimeout(timer);
    clearInterval(repeater);
  }

  function press(action) {
    stop();
    handler(shown, action);
    if (action === 'visit') return;
    timer = setTimeout(() => { repeater = setInterval(() => handler(shown, action), 60); }, 260);
  }

  function padButton([action, label, name]) {
    const b = UI.el('button', { type: 'button', class: 'padbtn' + (action === 'visit' ? ' visit' : ''), 'aria-label': name, title: name, 'data-pad': action }, label);
    b.addEventListener('pointerdown', (e) => { e.preventDefault(); press(action); });
    for (const ev of ['pointerup', 'pointerleave', 'pointercancel']) b.addEventListener(ev, stop);
    /* keyboard activation arrives as a click without a pointer */
    b.addEventListener('click', (e) => { if (e.detail === 0) handler(shown, action); });
    b.addEventListener('contextmenu', (e) => e.preventDefault());
    return b;
  }

  function build() {
    const sides = mode === 'both' ? ['left', 'right'] : mode === 'off' ? [] : [mode];
    const sig = shown + ':' + sides.join(',');
    if (sig === built) return;
    built = sig;
    stop();
    for (const side of ['left', 'right']) {
      const box = UI.clear(UI.$(side === 'left' ? '#padLeft' : '#padRight'));
      const on = shown !== 'hidden' && sides.includes(side);
      box.className = 'navpad ' + side + (on ? ' ' + shown : ' hidden');
      if (on) for (const def of shown === 'wild' ? WILD : LOCAL) box.append(padButton(def));
    }
    const toggle = UI.$('#padToggle');
    toggle.hidden = shown === 'hidden';
    toggle.title = 'Touch controls: ' + mode;
    toggle.setAttribute('aria-label', 'Touch controls: ' + mode);
  }

  function update(next) {
    shown = next;
    build();
  }

  function cycle() {
    mode = MODES[(MODES.indexOf(mode) + 1) % MODES.length];
    try { localStorage.setItem(KEY, mode); } catch (e) { /* storage may be unavailable */ }
    build();
    UI.log('Touch controls: ' + mode + '.', 'dim');
  }

  function init(onAction) {
    handler = onAction;
    let saved = null;
    try { saved = localStorage.getItem(KEY); } catch (e) { /* storage may be unavailable */ }
    mode = MODES.includes(saved) ? saved : window.matchMedia && window.matchMedia('(pointer: coarse)').matches ? 'right' : 'off';
    UI.$('#padToggle').onclick = (e) => { cycle(); e.currentTarget.blur(); };
    window.addEventListener('pointerup', stop);
    window.addEventListener('blur', stop);
  }

  return { init, update, cycle, stop, get mode() { return mode; } };
})();
