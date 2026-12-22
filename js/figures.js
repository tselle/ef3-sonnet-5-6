'use strict';
/* Procedural figures. One descriptor drives sheets, encounter cards, the
 * first-person view, the regional map token and the tactical board.
 * Drawing space: 100 units = the creature's standing height, feet at (0,0),
 * light from the upper left. */

const Fig = (() => {
  const TAU = Math.PI * 2;

  /* width of the drawing and body depth, as fractions of height */
  const SHAPES = {
    humanoid: { w: 1.0, body: 0.42, d: 0.3 }, rat: { w: 2.3, body: 1.5, d: 2.0 }, spider: { w: 2.6, body: 2.0, d: 1.8 },
    wolf: { w: 1.7, body: 0.8, d: 1.5 }, centipede: { w: 2.6, body: 1.7, d: 1.6 }, beast: { w: 1.8, body: 0.95, d: 1.5 },
    dragon: { w: 2.0, body: 1.2, d: 1.5 }, blob: { w: 1.6, body: 1.2, d: 1.2 }, serpent: { w: 1.5, body: 0.9, d: 0.9 },
    orb: { w: 1.3, body: 1.0, d: 1.0 }, bird: { w: 2.0, body: 0.8, d: 0.7 }, insect: { w: 2.2, body: 1.6, d: 1.6 },
  };

  function dims(fig) {
    const s = SHAPES[fig.shape] || SHAPES.humanoid;
    return { h: fig.h, w: fig.h * s.body, d: fig.h * s.d, drawW: fig.h * s.w };
  }
  const altitude = (fig) => (fig.hover ? Math.max(1.5, 7 - fig.h * 0.5) : 0);

  /* ---------- color and primitives ---------- */

  function rgb(hex) {
    const n = parseInt(hex.slice(1), 16);
    return hex.length === 4 ? [((n >> 8) & 15) * 17, ((n >> 4) & 15) * 17, (n & 15) * 17] : [(n >> 16) & 255, (n >> 8) & 255, n & 255];
  }
  function shade(hex, f) {
    const c = rgb(hex).map((v) => Math.round(f >= 0 ? v + (255 - v) * f : v * (1 + f)));
    return '#' + c.map((v) => Math.max(0, Math.min(255, v)).toString(16).padStart(2, '0')).join('');
  }

  function grad(ctx, x1, y1, x2, y2, col) {
    const g = ctx.createLinearGradient(x1, y1, x2, y2);
    g.addColorStop(0, shade(col, 0.28));
    g.addColorStop(0.5, col);
    g.addColorStop(1, shade(col, -0.45));
    return g;
  }
  function ball(ctx, x, y, rx, ry, col, rot) {
    const g = ctx.createRadialGradient(x - rx * 0.35, y - ry * 0.45, Math.min(rx, ry) * 0.1, x, y, Math.max(rx, ry) * 1.1);
    g.addColorStop(0, shade(col, 0.3));
    g.addColorStop(0.55, col);
    g.addColorStop(1, shade(col, -0.55));
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.ellipse(x, y, rx, ry, rot || 0, 0, TAU);
    ctx.fill();
  }
  /* a tapered limb from (x1,y1) width w1 to (x2,y2) width w2 */
  function limb(ctx, x1, y1, x2, y2, w1, w2, col) {
    const a = Math.atan2(y2 - y1, x2 - x1) + Math.PI / 2;
    const cx = Math.cos(a), cy = Math.sin(a);
    const lit = cx + cy < 0 ? 1 : -1;
    ctx.fillStyle = grad(ctx, x1 + cx * w1 * lit, y1 + cy * w1 * lit, x1 - cx * w1 * lit, y1 - cy * w1 * lit, col);
    ctx.beginPath();
    ctx.moveTo(x1 + cx * w1 / 2, y1 + cy * w1 / 2);
    ctx.lineTo(x2 + cx * w2 / 2, y2 + cy * w2 / 2);
    ctx.arc(x2, y2, w2 / 2, a, a - Math.PI, true);
    ctx.lineTo(x1 - cx * w1 / 2, y1 - cy * w1 / 2);
    ctx.arc(x1, y1, w1 / 2, a - Math.PI, a, true);
    ctx.fill();
  }
  function poly(ctx, pts, fill, stroke, lw) {
    ctx.beginPath();
    ctx.moveTo(pts[0][0], pts[0][1]);
    for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i][0], pts[i][1]);
    ctx.closePath();
    if (fill) { ctx.fillStyle = fill; ctx.fill(); }
    if (stroke) { ctx.strokeStyle = stroke; ctx.lineWidth = lw || 1; ctx.stroke(); }
  }
  function line(ctx, pts, col, lw) {
    ctx.strokeStyle = col;
    ctx.lineWidth = lw;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.beginPath();
    ctx.moveTo(pts[0][0], pts[0][1]);
    for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i][0], pts[i][1]);
    ctx.stroke();
  }
  function eyes(ctx, x, y, gap, r, col, glow) {
    ctx.save();
    if (glow) { ctx.shadowColor = col; ctx.shadowBlur = r * 6; }
    ctx.fillStyle = col;
    for (const s of gap ? [-1, 1] : [0]) { ctx.beginPath(); ctx.arc(x + s * gap, y, r, 0, TAU); ctx.fill(); }
    ctx.restore();
  }
  /* short strokes for fur, scales and grain; fixed pseudo-random positions */
  function texture(ctx, cx, cy, rx, ry, col, kind, n) {
    ctx.save();
    ctx.beginPath();
    ctx.ellipse(cx, cy, rx, ry, 0, 0, TAU);
    ctx.clip();
    for (let i = 0; i < n; i++) {
      const u = (i * 0.618034) % 1, v = (i * 0.754877) % 1;
      const x = cx + (u * 2 - 1) * rx, y = cy + (v * 2 - 1) * ry;
      const c = i % 3 === 0 ? shade(col, 0.3) : shade(col, -0.35);
      if (kind === 'fur') line(ctx, [[x, y], [x + 1.2, y + 3.5]], c, 0.7);
      else if (kind === 'scale') { ctx.strokeStyle = c; ctx.lineWidth = 0.6; ctx.beginPath(); ctx.arc(x, y, 2.2, 0.15, Math.PI - 0.15); ctx.stroke(); }
      else { ctx.fillStyle = c; ctx.fillRect(x, y, 1.3, 1.3); }
    }
    ctx.restore();
  }

  /* ---------- weapons and shields ---------- */

  function weapon(ctx, kind, x, y, attack) {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(attack ? 0.7 : -0.12);
    const steel = '#c5cbd2', wood = '#6b4a2c';
    if (kind === 'sword' || kind === 'dagger') {
      const len = kind === 'sword' ? 38 : 17;
      poly(ctx, [[-1.8, -2], [-1.6, -len], [0, -len - 5], [1.6, -len], [1.8, -2]], grad(ctx, -2, 0, 2, 0, steel));
      line(ctx, [[0, -4], [0, -len]], '#8b929b', 0.5);
      line(ctx, [[-5, -2], [5, -2]], '#8a6b32', 2);
      line(ctx, [[0, -1], [0, 6]], wood, 2.4);
      ball(ctx, 0, 7, 1.8, 1.8, '#a98a44');
    } else if (kind === 'axe') {
      line(ctx, [[0, 10], [0, -34]], wood, 3);
      poly(ctx, [[1, -34], [13, -40], [15, -28], [11, -20], [1, -25]], grad(ctx, 0, -40, 14, -20, steel));
      poly(ctx, [[-1, -32], [-7, -34], [-7, -27], [-1, -28]], grad(ctx, -7, -34, 0, -27, steel));
    } else if (kind === 'mace') {
      line(ctx, [[0, 8], [0, -24]], wood, 3);
      ball(ctx, 0, -28, 5.5, 6, '#9aa0a8');
      for (let i = 0; i < 6; i++) { const a = (i / 6) * TAU; line(ctx, [[0, -28], [Math.cos(a) * 8, -28 + Math.sin(a) * 8]], '#7c828b', 1.6); }
    } else if (kind === 'club') {
      limb(ctx, 0, 8, 2, -30, 3.5, 10, '#6e5034');
      texture(ctx, 2, -24, 4.5, 8, '#6e5034', 'grain', 16);
    } else if (kind === 'spear' || kind === 'halberd') {
      line(ctx, [[0, 34], [0, -62]], wood, 2.4);
      poly(ctx, [[-3, -62], [0, -76], [3, -62], [0, -58]], grad(ctx, -3, -70, 3, -60, steel));
      if (kind === 'halberd') poly(ctx, [[1, -60], [11, -66], [12, -52], [1, -50]], grad(ctx, 0, -66, 12, -50, steel));
    } else if (kind === 'staff') {
      line(ctx, [[0, 36], [-1, -48]], '#5a4028', 3);
      ball(ctx, -1, -50, 3.6, 3.6, '#7ac0d8');
    } else if (kind === 'bow') {
      ctx.strokeStyle = '#7a5530';
      ctx.lineWidth = 2.6;
      ctx.beginPath(); ctx.moveTo(-3, -34); ctx.quadraticCurveTo(14, -6, -3, 26); ctx.stroke();
      line(ctx, [[-3, -34], [-3, 26]], '#d8d0bc', 0.5);
    } else if (kind === 'sling') {
      line(ctx, [[0, 0], [6, 14], [2, 16], [0, 0]], '#8a6a48', 1.2);
      ball(ctx, 4, 16, 2.4, 2, '#777777');
    } else if (kind === 'whip') {
      ctx.strokeStyle = '#d0501a'; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(0, 0); ctx.bezierCurveTo(-26, 4, -8, 30, -30, 38); ctx.stroke();
    }
    ctx.restore();
  }

  function shield(ctx, x, y, col) {
    ctx.save();
    ctx.translate(x, y);
    poly(ctx, [[-11, -13], [11, -13], [10, 4], [0, 17], [-10, 4]], grad(ctx, -11, -13, 11, 14, col), '#8d949c', 2);
    ball(ctx, 0, -2, 3.2, 3.2, '#b9a15a');
    ctx.restore();
  }

  /* ---------- heads ---------- */

  function head(ctx, f, x, y, back, side) {
    const skin = f.col;
    const kind = f.head || 'human';
    const fx = x + side * 2.5;
    const hair = f.hair || '#3a2a1c';
    if (kind === 'skull') {
      ball(ctx, x, y, 6.5, 7, '#ded8c4');
      ball(ctx, x, y + 5.5, 4, 3, '#cfc8b2');
      if (!back) { eyes(ctx, fx, y, 2.6, 1.9, '#111111'); eyes(ctx, fx, y, 2.6, 0.7, '#ff7040', true); line(ctx, [[fx - 3, y + 6], [fx + 3, y + 6]], '#3a352a', 0.8); }
      return;
    }
    if (kind === 'shade') {
      ball(ctx, x, y, 7, 8, skin);
      if (!back) eyes(ctx, fx, y, 2.6, 1.3, '#ff3030', true);
      return;
    }
    if (kind === 'mushroom') {
      ball(ctx, x, y + 3, 6, 7, '#e0d6bc');
      ball(ctx, x, y - 4, 13, 7, skin);
      for (let i = 0; i < 6; i++) ball(ctx, x - 8 + i * 3.3, y - 6 + (i % 2) * 3, 1.3, 1.1, '#f0e8d0');
      if (!back) eyes(ctx, fx, y + 4, 2.4, 0.9, '#2a1a10');
      return;
    }
    if (kind === 'helm') {
      ball(ctx, x, y, 7, 8, f.col2 || '#8a929c');
      if (!back) { line(ctx, [[fx - 4, y], [fx + 4, y]], '#0a0a0a', 2); line(ctx, [[fx, y], [fx, y + 6]], '#0a0a0a', 1.4); }
      return;
    }
    const faceCol = kind === 'hood' || kind === 'witch' ? skin : skin;
    ball(ctx, x, y, 6.2, 7, faceCol);
    if (kind === 'goblin' || kind === 'elf' || kind === 'demonface') {
      const len = kind === 'goblin' ? 9 : kind === 'demonface' ? 6 : 4.5;
      for (const s of [-1, 1]) poly(ctx, [[x + s * 5, y - 2], [x + s * (5 + len), y - 6], [x + s * 5, y + 3]], grad(ctx, x, y - 6, x + s * 14, y, skin));
    }
    if (kind === 'kobold' || kind === 'lizard') {
      poly(ctx, [[fx - 4, y], [fx + side * 6, y + 9], [fx + 4, y]], grad(ctx, fx - 4, y, fx + 4, y + 9, skin));
      for (const s of [-1, 1]) line(ctx, [[x + s * 3, y - 6], [x + s * 7, y - 12]], '#d8cdb0', 1.8);
      texture(ctx, x, y, 6, 7, skin, 'scale', 14);
    }
    if (kind === 'hyena' || kind === 'wolf' || kind === 'bear' || kind === 'tiger' || kind === 'rat' || kind === 'boar') {
      texture(ctx, x, y, 6.2, 7, skin, 'fur', 24);
      const big = kind === 'bear' ? 3 : kind === 'rat' ? 4 : 2.6;
      for (const s of [-1, 1]) {
        if (kind === 'bear' || kind === 'rat') ball(ctx, x + s * 5.5, y - 6, big, big, skin);
        else poly(ctx, [[x + s * 2.5, y - 5], [x + s * 7.5, y - 12], [x + s * 6.5, y - 2]], grad(ctx, x, y - 12, x + s * 8, y, shade(skin, -0.2)));
      }
      if (!back) {
        ball(ctx, fx + side * 2, y + 4, 3.8, 4, shade(skin, 0.12));
        ball(ctx, fx + side * 2.5, y + 2, 1.6, 1.2, '#1a1210');
        if (kind === 'boar') for (const s of [-1, 1]) line(ctx, [[fx + s * 3, y + 6], [fx + s * 5, y + 1]], '#eee6d0', 1.4);
        if (kind === 'tiger') for (const s of [-1, 1]) for (let i = 0; i < 3; i++) line(ctx, [[x + s * 6, y - 4 + i * 3], [x + s * 2.5, y - 3 + i * 3]], '#20140a', 1);
      }
      if (kind === 'hyena') for (let i = 0; i < 5; i++) line(ctx, [[x, y - 6 + i], [x - side * 3, y - 11 + i * 2]], f.col2 || '#5a3a1a', 1.6);
    }
    if (kind === 'frog') {
      for (const s of [-1, 1]) ball(ctx, x + s * 4, y - 5, 2.8, 2.8, skin);
      if (!back) { eyes(ctx, fx, y - 5, 4, 1.2, '#e8c020'); line(ctx, [[fx - 5, y + 3], [fx + 5, y + 3]], shade(skin, -0.6), 1.2); }
      return;
    }
    if (kind === 'beak') {
      if (!back) { poly(ctx, [[fx - 2.5, y], [fx + side * 5, y + 9], [fx + 2.5, y]], '#c8a030'); eyes(ctx, fx, y - 2, 2.8, 1.1, '#ffd020'); }
      return;
    }
    if (kind === 'wrap') {
      for (let i = -6; i <= 6; i += 2.6) line(ctx, [[x - 6, y + i], [x + 6, y + i + 1.4]], shade(skin, -0.3), 0.8);
      if (!back) eyes(ctx, fx, y - 1, 2.4, 0.9, '#e0a020', true);
      return;
    }
    if (!back) {
      if (kind === 'cyclops') { ball(ctx, fx, y - 1, 2.8, 2.2, '#f0e8d0'); eyes(ctx, fx, y - 1, 0, 1.2, '#2a1808'); }
      else {
        const eyeCol = kind === 'orc' || kind === 'ghoul' || kind === 'demonface' ? '#e03020' : kind === 'goblin' || kind === 'kobold' ? '#e8b020' : kind === 'zombie' ? '#d8d8c0' : '#20140e';
        eyes(ctx, fx, y - 1, 2.3, 0.95, eyeCol, f.glow);
        if (kind === 'human' || kind === 'elf' || kind === 'dwarf' || kind === 'hood' || kind === 'witch') {
          line(ctx, [[fx, y], [fx + side * 1, y + 2.6]], shade(skin, -0.3), 0.8);
          line(ctx, [[fx - 1.8, y + 4.4], [fx + 1.8, y + 4.4]], shade(skin, -0.45), 0.8);
        }
      }
      if (kind === 'orc') { line(ctx, [[fx - 3, y + 4], [fx + 3, y + 4]], '#2a1810', 1.2); for (const s of [-1, 1]) poly(ctx, [[fx + s * 3, y + 4.5], [fx + s * 2.4, y + 1], [fx + s * 1.4, y + 4.5]], '#efe6c8'); }
      if (kind === 'ghoul') { ball(ctx, fx, y + 4, 2.4, 2, '#2a0e0e'); line(ctx, [[fx - 2, y + 3], [fx + 2, y + 3]], '#e0d8c0', 0.8); }
      if (kind === 'demonface') { line(ctx, [[fx - 3.4, y + 4], [fx, y + 5.5], [fx + 3.4, y + 4]], '#f0e0c0', 1); }
      if (kind === 'goblin') line(ctx, [[fx - 3, y + 4], [fx, y + 5], [fx + 3, y + 4]], '#2a1810', 1);
      if (kind === 'zombie') { line(ctx, [[fx - 4, y - 4], [fx - 1, y - 2]], '#3a1410', 1.2); line(ctx, [[fx - 2, y + 5], [fx + 3, y + 3]], '#2a1810', 1); }
    }
    /* hair, beards, hoods, hats */
    if (kind === 'human' || kind === 'elf' || kind === 'dwarf' || kind === 'demonface') {
      ctx.fillStyle = grad(ctx, x - 8, y - 9, x + 8, y + 4, hair);
      ctx.beginPath();
      if (back) ctx.ellipse(x, y - 0.5, 6.8, 7.6, 0, 0, TAU);
      else ctx.ellipse(x, y - 3.4, 6.8, 4.8, 0, Math.PI, TAU);
      ctx.fill();
      if (kind === 'elf') for (const s of [-1, 1]) limb(ctx, x + s * 5.5, y - 2, x + s * 6.5, y + 9, 3, 1.5, hair);
    }
    if (kind === 'dwarf' && !back) {
      poly(ctx, [[x - 6, y + 2], [x - 4, y + 14], [fx, y + 19], [x + 4, y + 14], [x + 6, y + 2], [fx, y + 6]], grad(ctx, x - 6, y, x + 6, y + 18, hair));
    }
    if (kind === 'hood' || kind === 'witch') {
      const hood = f.col2 || '#2f2a3a';
      if (back) ball(ctx, x, y, 8, 9, hood);
      else {
        ctx.strokeStyle = hood; ctx.lineWidth = 3.6;
        ctx.beginPath(); ctx.ellipse(x, y, 7.4, 8.4, 0, Math.PI * 0.78, Math.PI * 2.22); ctx.stroke();
      }
      if (kind === 'witch') for (const s of [-1, 1]) limb(ctx, x + s * 6, y - 1, x + s * 9, y + 17, 4, 1.5, '#c8c4bc');
    }
  }

  function crown(ctx, kind, x, y) {
    if (kind === 'kettle') {
      ctx.save();
      ctx.translate(x, y - 6);
      ctx.rotate(0.18);
      poly(ctx, [[-8, 1], [-6.5, -8], [6.5, -8], [8, 1]], grad(ctx, -8, -8, 8, 1, '#b0673a'), '#6a3a1c', 0.8);
      line(ctx, [[-9, 1], [9, 1]], '#c8824a', 2);
      ctx.strokeStyle = '#8a4a26'; ctx.lineWidth = 1.4;
      ctx.beginPath(); ctx.arc(-7, -4, 4, Math.PI * 0.6, Math.PI * 1.5); ctx.stroke();
      line(ctx, [[6, -4], [13, -10]], '#9a5a30', 2.4);
      ctx.restore();
      return;
    }
    if (kind === 'raven') {
      ball(ctx, x, y - 9, 5, 3.4, '#14101a');
      for (const s of [-1, 1]) poly(ctx, [[x + s * 3, y - 9], [x + s * 15, y - 15], [x + s * 6, y - 6]], '#14101a');
      eyes(ctx, x, y - 10, 1.6, 0.7, '#ff4040', true);
      return;
    }
    const col = { gold: '#e3b54a', iron: '#6d747c', bone: '#e0d8c0', silver: '#cfd6de' }[kind] || '#e3b54a';
    poly(ctx, [[x - 7, y - 4], [x - 7.5, y - 12], [x - 3.5, y - 8], [x, y - 14], [x + 3.5, y - 8], [x + 7.5, y - 12], [x + 7, y - 4]], grad(ctx, x - 7, y - 14, x + 7, y - 4, col), shade(col, -0.5), 0.6);
  }

  /* ---------- humanoid ---------- */

  function humanoid(ctx, f, o) {
    const back = o.facing === 'back';
    const side = o.facing === 'left' ? -1 : o.facing === 'right' ? 1 : 0;
    const narrow = side ? 0.68 : 1;
    const skin = f.col;
    const cloth = f.col2 || '#5a4a3a';
    const armor = f.armor || 'none';
    const heavy = /bear|ogre|troll|rock|boar/.test(f.head || '') || f.h > 8;
    const gaunt = f.head === 'skull' || f.head === 'shade';
    const stout = f.head === 'dwarf' ? 1.25 : 1;
    const bulk = (heavy ? 1.3 : gaunt ? 0.72 : 1) * stout;
    const torso = armor === 'plate' ? '#8c96a2' : armor === 'chain' ? '#7d838c' : armor === 'leather' ? '#6e4c2e' : armor === 'fur' ? shade(cloth, 0.05) : armor === 'robe' || armor === 'rags' ? cloth : skin;
    const mirror = back ? -1 : 1;
    const sw = 12 * bulk * narrow;
    const attack = o.pose === 'attack';

    if (f.wings) {
      for (const s of [-1, 1]) {
        const spread = o.folded ? 24 : 44;
        poly(ctx, [[s * 6, -74], [s * (spread - 6), -100], [s * spread, -82], [s * (spread - 8), -62], [s * (spread - 16), -68], [s * (spread - 20), -52], [s * 9, -56]], grad(ctx, 0, -100, s * spread, -50, shade(skin, -0.25)));
        line(ctx, [[s * 6, -74], [s * (spread - 6), -100], [s * spread, -82]], shade(skin, -0.5), 1.6);
      }
    }
    if (f.tail) {
      ctx.strokeStyle = shade(skin, -0.2); ctx.lineWidth = 4;
      ctx.beginPath(); ctx.moveTo(0, -48); ctx.bezierCurveTo(14 * mirror, -30, 28 * mirror, -22, 24 * mirror, -6); ctx.stroke();
    }
    /* far arm */
    const handL = [-mirror * (sw + 5), attack ? -74 : -45];
    const handR = [mirror * (sw + 5), -45];

    /* legs */
    const legCol = armor === 'plate' ? '#7d8791' : armor === 'none' || armor === 'fur' || armor === 'rags' ? skin : shade(cloth, -0.2);
    if (!f.hover) {
      for (const s of [-1, 1]) {
        const hip = s * 5.5 * bulk * narrow, knee = s * 7 * bulk * narrow + side * 2, foot = s * 8 * bulk * narrow + side * 3;
        limb(ctx, hip, -50, knee, -27, 9 * bulk, 7 * bulk, legCol);
        limb(ctx, knee, -27, foot, -3, 7 * bulk, 4.6 * bulk, legCol);
        ball(ctx, foot + side * 2, -2.4, 5 * bulk, 2.8, f.head === 'skull' ? '#d8d2bc' : armor === 'none' ? shade(skin, -0.2) : '#3a2a1e');
      }
    }
    /* torso */
    poly(ctx, [[-sw, -79], [-sw * 0.55, -84], [sw * 0.55, -84], [sw, -79], [sw * 0.78, -62], [sw * 0.66, -48], [-sw * 0.66, -48], [-sw * 0.78, -62]], grad(ctx, -sw, -84, sw, -48, torso));
    if (gaunt && f.head === 'skull' && armor !== 'plate' && armor !== 'chain') {
      poly(ctx, [[-sw * 0.8, -78], [sw * 0.8, -78], [sw * 0.5, -54], [-sw * 0.5, -54]], '#1a1612');
      line(ctx, [[0, -80], [0, -50]], '#d8d2bc', 2.4);
      for (let i = 0; i < 5; i++) line(ctx, [[-sw * 0.72 + i, -74 + i * 4.6], [0, -76 + i * 4.6], [sw * 0.72 - i, -74 + i * 4.6]], '#d8d2bc', 1.8);
    }
    if (armor === 'chain') { texture(ctx, 0, -65, sw, 18, torso, 'scale', 90); line(ctx, [[-sw * 0.6, -50], [sw * 0.6, -50]], '#3a2a1a', 3); }
    if (armor === 'plate') {
      ball(ctx, 0, -70, sw * 0.82, 11, torso);
      line(ctx, [[0, -79], [0, -62]], '#d8dee6', 0.8);
      for (let i = 0; i < 3; i++) line(ctx, [[-sw * 0.66, -59 + i * 4], [0, -57 + i * 4], [sw * 0.66, -59 + i * 4]], '#4a525c', 0.9);
      for (const s of [-1, 1]) ball(ctx, s * sw * 0.95, -77, 6 * bulk, 4.6, torso);
    }
    if (armor === 'leather') {
      texture(ctx, 0, -64, sw, 16, torso, 'grain', 40);
      line(ctx, [[-sw * 0.5, -82], [sw * 0.6, -52]], '#3c2816', 2.4);
      line(ctx, [[-sw * 0.66, -50], [sw * 0.66, -50]], '#2c1c10', 3.4);
      ball(ctx, 0, -50, 2, 2, '#c0a050');
    }
    if (armor === 'fur') { texture(ctx, 0, -66, sw * 1.05, 18, torso, 'fur', 80); line(ctx, [[-sw * 0.66, -50], [sw * 0.66, -50]], '#2c1c10', 3); }
    if (armor === 'none' && !gaunt) { line(ctx, [[-sw * 0.55, -72], [0, -69], [sw * 0.55, -72]], shade(skin, -0.25), 1); line(ctx, [[0, -68], [0, -54]], shade(skin, -0.2), 0.8); if (/troll|ghoul|zombie|lizard|frog/.test(f.head || '')) texture(ctx, 0, -66, sw, 17, skin, 'grain', 36); }
    if (armor === 'robe') {
      poly(ctx, [[-sw * 0.72, -52], [sw * 0.72, -52], [sw * 1.25, -2], [-sw * 1.25, -2]], grad(ctx, -sw, -52, sw * 1.2, 0, cloth));
      for (const x of [-0.5, 0.1, 0.62]) line(ctx, [[sw * x * 0.6, -50], [sw * x * 1.2, -4]], shade(cloth, -0.35), 1.2);
      line(ctx, [[-sw * 0.72, -52], [sw * 0.72, -52]], '#c0a050', 1.6);
    } else if (armor !== 'none' && !gaunt) {
      const ragged = armor === 'rags' || armor === 'fur';
      const hem = [[-sw * 0.68, -50], [sw * 0.68, -50], [sw * 0.82, -36]];
      if (ragged) hem.push([sw * 0.5, -40], [sw * 0.25, -33], [0, -40], [-sw * 0.3, -32], [-sw * 0.55, -41]);
      hem.push([-sw * 0.82, -36]);
      poly(ctx, hem, grad(ctx, -sw, -50, sw, -34, armor === 'plate' ? '#6c7580' : shade(cloth, -0.1)));
    } else if (armor === 'none' && !gaunt && f.head !== 'rock') {
      poly(ctx, [[-sw * 0.66, -51], [sw * 0.66, -51], [sw * 0.45, -38], [-sw * 0.45, -38]], grad(ctx, -sw, -51, sw, -38, cloth));
    }
    if (f.head === 'wrap') for (let i = -80; i < -6; i += 5) line(ctx, [[-sw * 0.8, i], [sw * 0.8, i + 3]], shade(skin, -0.28), 0.8);
    if (f.head === 'rock') texture(ctx, 0, -62, sw, 22, skin, 'grain', 120);
    if (f.mark === 'stitches') for (const y of [-72, -58]) for (let x = -8; x <= 8; x += 3) line(ctx, [[x, y - 2], [x + 1, y + 2]], '#1a100a', 0.7);
    if (f.mark === 'skulls') for (let i = -1; i <= 1; i++) { ball(ctx, i * 6, -46, 2.8, 3, '#ddd6c2'); eyes(ctx, i * 6, -46, 1, 0.6, '#141414'); }
    if (f.mark === 'boulders') ball(ctx, -sw - 2, -84, 8, 7, '#8a8680');
    if (f.mark === 'ember') texture(ctx, 0, -70, sw, 12, '#ff7020', 'grain', 30);

    /* head */
    const hy = f.head === 'bear' || f.head === 'rock' ? -90 : -92;
    limb(ctx, 0, -83, side * 1.5, hy + 4, 7 * bulk, 6 * bulk, f.head === 'skull' ? '#d0c9b4' : skin);
    if (f.mark === 'twoheads') { head(ctx, f, -9, hy + 2, back, side); head(ctx, f, 9, hy, back, side); }
    else head(ctx, f, side * 1.5, hy, back, side);
    if (f.horns) for (const s of [-1, 1]) {
      ctx.strokeStyle = '#d8ccae'; ctx.lineWidth = 2.6;
      ctx.beginPath(); ctx.moveTo(s * 4, hy - 4); ctx.quadraticCurveTo(s * 12, hy - 6, s * 11, hy - 15); ctx.stroke();
    }
    if (f.crown) crown(ctx, f.crown, side * 1.5, hy);
    if (f.mark === 'eyepatch' && !back) { eyes(ctx, -2.3, hy - 1, 0, 2.2, '#140c08'); line(ctx, [[-6, hy - 4], [6, hy]], '#140c08', 0.8); }
    if (f.mark === 'scar' && !back) line(ctx, [[-4, hy - 5], [1, hy + 4]], '#7a2a20', 1.1);
    if (f.mark === 'tusk' && !back) line(ctx, [[4, hy + 5], [8, hy - 2]], '#efe6c8', 2.4);
    if (f.mark === 'redfang' && !back) poly(ctx, [[2, hy + 4], [3.2, hy + 9], [4.4, hy + 4]], '#d02018');
    if (f.mark === 'fangs' && !back) for (const s of [-1, 1]) poly(ctx, [[s * 1.6, hy + 4], [s * 1.2, hy + 7], [s * 0.7, hy + 4]], '#ffffff');
    if (f.mark === 'redmane') for (let i = -3; i <= 3; i++) line(ctx, [[i * 2, hy - 5], [i * 4.4, hy - 14 + Math.abs(i)]], '#b01c10', 2.6);

    /* arms in front */
    const armCol = armor === 'plate' ? '#7f8994' : armor === 'chain' ? '#787e86' : armor === 'robe' ? cloth : gaunt ? (f.head === 'skull' ? '#d8d2bc' : skin) : skin;
    for (const [s, hand] of [[-mirror, handL], [mirror, handR]]) {
      const raised = attack && s === -mirror;
      const elbow = [s * (sw + 5 * bulk), raised ? -82 : -62];
      limb(ctx, s * sw * 0.92, -77, elbow[0], elbow[1], 8 * bulk, 6 * bulk, armCol);
      limb(ctx, elbow[0], elbow[1], hand[0], hand[1], 6 * bulk, 4.4 * bulk, armor === 'leather' || armor === 'robe' || armor === 'fur' ? shade(armor === 'robe' ? cloth : '#6e4c2e', -0.1) : armCol);
      ball(ctx, hand[0], hand[1] + 2, 3 * bulk, 3.2 * bulk, f.head === 'skull' ? '#d8d2bc' : armor === 'plate' ? '#8c96a2' : skin);
      if (f.weapon === undefined && /claws|troll|ghoul|bear|wolf|tiger|demonface|rock|zombie|boar/.test((f.claws ? 'claws' : '') + (f.head || ''))) {
        for (let i = -1; i <= 1; i++) line(ctx, [[hand[0] + i * 2, hand[1] + 3], [hand[0] + i * 3, hand[1] + 10]], '#e8e0c8', 1.1);
      }
    }
    if (f.mark === 'arms') for (const s of [-1, 1]) for (const y of [-66, -56]) { limb(ctx, s * sw * 0.7, -72, s * (sw + 14), y, 6, 4, armCol); weapon(ctx, 'sword', s * (sw + 14), y, false); }
    if (f.weapon) {
      const hand = -mirror < 0 ? handL : handL;
      weapon(ctx, f.weapon, hand[0], hand[1], attack);
    }
    if (f.shield) shield(ctx, handR[0] - mirror * 2, -55, f.col2 || '#6b3030');
  }

  /* ---------- other shapes ---------- */

  const sideOf = (o) => (o.facing === 'left' ? -1 : o.facing === 'right' ? 1 : 0);

  function quadHead(ctx, f, x, y, r, back, kind) {
    ball(ctx, x, y, r, r * 0.9, f.col);
    texture(ctx, x, y, r, r * 0.9, f.col, 'fur', 30);
    const ear = kind === 'rat' || kind === 'bear';
    for (const s of [-1, 1]) {
      if (ear) ball(ctx, x + s * r * 0.75, y - r * 0.7, r * 0.34, r * 0.38, shade(f.col, kind === 'rat' ? 0.2 : -0.1));
      else poly(ctx, [[x + s * r * 0.3, y - r * 0.7], [x + s * r * 0.9, y - r * 1.45], [x + s * r * 0.95, y - r * 0.35]], grad(ctx, x, y - r * 1.4, x + s * r, y, shade(f.col, -0.15)));
    }
    if (f.horns) for (const s of [-1, 1]) line(ctx, [[x + s * r * 0.5, y - r * 0.6], [x + s * r * 1.3, y - r * 1.5]], '#e8dcc0', 3);
    if (back) return;
    ball(ctx, x, y + r * 0.42, r * 0.56, r * 0.5, shade(f.col, 0.12));
    ball(ctx, x, y + r * 0.22, r * 0.2, r * 0.15, '#160e0c');
    eyes(ctx, x, y - r * 0.18, r * 0.45, r * 0.13, f.glow ? '#ff6020' : '#e8b830', f.glow);
    if (f.mark === 'beak') poly(ctx, [[x - r * 0.3, y + r * 0.1], [x, y + r * 0.95], [x + r * 0.3, y + r * 0.1]], '#c8a030');
    else {
      line(ctx, [[x - r * 0.35, y + r * 0.65], [x + r * 0.35, y + r * 0.65]], '#200a08', 1.4);
      for (const s of [-1, 1]) poly(ctx, [[x + s * r * 0.3, y + r * 0.62], [x + s * r * 0.24, y + r * 0.95], [x + s * r * 0.14, y + r * 0.66]], '#f0e8d0');
    }
  }

  function quadruped(ctx, f, o, kind) {
    const back = o.facing === 'back';
    const side = sideOf(o);
    const col = f.col;
    const rat = kind === 'rat', bulky = kind === 'beast';
    const legH = rat ? 22 : bulky ? 40 : 46;
    const by = rat ? -45 : bulky ? -60 : -62;
    const brx = rat ? 42 : bulky ? 40 : 28, bry = rat ? 34 : bulky ? 32 : 26;
    if (f.wings) for (const s of [-1, 1]) {
      poly(ctx, [[s * 16, by - 14], [s * 70, -118], [s * 90, -92], [s * 62, -74], [s * 52, -82], [s * 40, -58]], grad(ctx, 0, -118, s * 90, -60, shade(col, -0.15)));
      line(ctx, [[s * 16, by - 14], [s * 70, -118], [s * 90, -92]], shade(col, -0.5), 2);
    }
    if (side) {
      const len = rat ? 62 : bulky ? 58 : 48;
      const leg = (x, near) => {
        const c = near ? col : shade(col, -0.35);
        limb(ctx, x * side, by + 8, x * side + side * 4, by + bry * 0.7 + 4, bulky ? 18 : 11, 8, c);
        limb(ctx, x * side + side * 4, by + bry * 0.7 + 4, x * side, -3, 8, 5, c);
        ball(ctx, x * side + side * 3, -2.5, bulky ? 9 : 6, 3, shade(c, -0.2));
      };
      leg(len * 0.55, false); leg(-len * 0.7, false);
      ctx.strokeStyle = rat ? '#b08878' : shade(col, -0.2); ctx.lineWidth = rat ? 4 : f.tail || kind === 'wolf' ? 7 : 3;
      ctx.beginPath(); ctx.moveTo(-side * len * 0.8, by); ctx.bezierCurveTo(-side * len * 1.3, by - 8, -side * len * 1.1, by + 30, -side * len * 1.55, by + (rat ? 40 : 10)); ctx.stroke();
      ball(ctx, 0, by, len * 0.9, bry, col);
      texture(ctx, 0, by, len * 0.9, bry, col, rat || kind === 'wolf' || bulky ? 'fur' : 'scale', 130);
      if (f.mark === 'stripes') for (let i = -4; i <= 4; i++) line(ctx, [[i * 10, by - bry * 0.8], [i * 10 + 4, by - 4]], '#1c1008', 3);
      if (f.mark === 'spots') texture(ctx, 0, by, len * 0.8, bry * 0.7, '#3a2a18', 'grain', 40);
      leg(len * 0.4, true); leg(-len * 0.55, true);
      ball(ctx, side * len * 0.72, by - 12, 18, 19, col);
      ctx.save();
      const hx = side * (len + (rat ? 6 : 10)), hy = by - (rat ? 6 : 22), r = rat ? 19 : bulky ? 22 : 19;
      ball(ctx, hx, hy, r, r * 0.85, col);
      limb(ctx, hx, hy + 2, hx + side * r * 1.35, hy + 9, r * 0.95, r * 0.45, shade(col, 0.08));
      ball(ctx, hx + side * r * 1.45, hy + 7, 3.4, 3, '#160e0c');
      if (rat) ball(ctx, hx - side * 5, hy - r * 0.85, 8, 9, shade(col, 0.18));
      else poly(ctx, [[hx - side * 10, hy - 10], [hx - side * 7, hy - r - 12], [hx + side * 3, hy - 13]], grad(ctx, hx - 10, hy - 30, hx + 5, hy - 8, shade(col, -0.15)));
      eyes(ctx, hx + side * 6, hy - 4, 0, 3, f.glow ? '#ff6020' : rat ? '#e03020' : '#e8b830', true);
      line(ctx, [[hx + side * 4, hy + 10], [hx + side * r * 1.3, hy + 13]], '#200a08', 1.6);
      for (let i = 1; i <= 3; i++) poly(ctx, [[hx + side * (6 + i * 6), hy + 11], [hx + side * (8 + i * 6), hy + 17], [hx + side * (10 + i * 6), hy + 11]], '#f0e8d0');
      if (f.horns) line(ctx, [[hx + side * 14, hy + 12], [hx + side * 26, hy - 2]], '#f0e4c8', 3.4);
      if (f.mark === 'beak') poly(ctx, [[hx + side * r, hy - 6], [hx + side * (r + 20), hy + 8], [hx + side * r, hy + 12]], '#c8a030');
      ctx.restore();
    } else {
      for (const s of [-1, 1]) limb(ctx, s * brx * 0.45, by + 12, s * brx * 0.55, -4, 11, 8, shade(col, -0.35));
      if (f.tail || rat) { ctx.strokeStyle = rat ? '#b08878' : shade(col, -0.2); ctx.lineWidth = 4; ctx.beginPath(); ctx.moveTo(8, by + 8); ctx.quadraticCurveTo(brx + 26, -10, brx + 8, back ? -2 : -30); ctx.stroke(); }
      ball(ctx, 0, by, brx, bry, col);
      texture(ctx, 0, by, brx, bry, col, 'fur', 110);
      for (const s of [-1, 1]) {
        limb(ctx, s * brx * 0.66, by + 6, s * brx * 0.68, -legH * 0.45, bulky ? 20 : 13, 9, col);
        limb(ctx, s * brx * 0.68, -legH * 0.45, s * brx * 0.66, -3, 9, 7, col);
        ball(ctx, s * brx * 0.66, -2.5, bulky ? 10 : 7, 3.4, shade(col, -0.2));
        for (let i = -1; i <= 1; i++) line(ctx, [[s * brx * 0.66 + i * 3, -2], [s * brx * 0.66 + i * 4, 1]], '#e8e0c8', 1);
      }
      if (f.mark === 'stripes') for (let i = -3; i <= 3; i += 2) line(ctx, [[i * 8, by - bry], [i * 7, by - 8]], '#1c1008', 3);
      quadHead(ctx, f, 0, back ? by - bry * 0.9 : by - (rat ? 6 : 16), rat ? 22 : bulky ? 25 : 22, back, kind);
    }
  }

  function spider(ctx, f, o) {
    const col = f.col, back = o.facing === 'back';
    for (const s of [-1, 1]) {
      for (let i = 0; i < 4; i++) {
        const reach = 52 + i * 22, lift = 108 - i * 14;
        const knee = [s * reach * 0.66, -lift + (i % 2) * 6];
        line(ctx, [[s * 16, -48], knee, [s * reach + s * 18, -2]], i < 2 ? shade(col, -0.25) : col, 7.5);
        line(ctx, [[s * 16, -49], knee], shade(col, 0.2), 1.6);
      }
    }
    ball(ctx, 0, back ? -48 : -68, back ? 46 : 38, back ? 40 : 34, col);
    texture(ctx, 0, back ? -48 : -68, 40, 34, col, 'fur', 70);
    if (f.mark === 'hourglass' || back) poly(ctx, [[-8, -84], [8, -84], [-8, -60], [8, -60]], '#a82010');
    if (f.tail) {
      ctx.strokeStyle = col; ctx.lineWidth = 11; ctx.beginPath(); ctx.moveTo(6, -66); ctx.bezierCurveTo(50, -110, 30, -140, -6, -112); ctx.stroke();
      poly(ctx, [[-4, -118], [-20, -98], [-8, -106]], '#e0c060');
    }
    if (back) return;
    ball(ctx, 0, -40, 24, 22, shade(col, 0.08));
    eyes(ctx, 0, -46, 8, 4, '#c82018', true);
    eyes(ctx, 0, -55, 14, 2.6, '#c82018', true);
    for (const s of [-1, 1]) { limb(ctx, s * 9, -30, s * 14, -14, 9, 6, shade(col, -0.1)); line(ctx, [[s * 14, -14], [s * 6, -3]], '#d8d0b8', 3); }
  }

  function insect(ctx, f, o) {
    const col = f.col, back = o.facing === 'back';
    if (f.wings) for (const s of [-1, 1]) { ctx.fillStyle = 'rgba(210,225,235,0.45)'; ctx.beginPath(); ctx.ellipse(s * 56, -88, 52, 17, -s * 0.45, 0, TAU); ctx.fill(); line(ctx, [[s * 12, -68], [s * 96, -106]], 'rgba(90,90,90,0.7)', 1); }
    for (const s of [-1, 1]) for (let i = 0; i < 3; i++) line(ctx, [[s * 20, -38 - i * 6], [s * (56 + i * 16), -64 + i * 8], [s * (62 + i * 22), -2]], shade(col, -0.3), 6);
    ball(ctx, 0, -55, 44, 42, col);
    line(ctx, [[0, -96], [0, -24]], shade(col, -0.5), 2);
    for (let i = 0; i < 3; i++) line(ctx, [[-34 + i * 6, -76 + i * 3], [-18 + i * 3, -90 + i * 2]], shade(col, 0.45), 2);
    if (f.glow) eyes(ctx, 0, -68, 18, 7, '#ff8020', true);
    if (back) return;
    ball(ctx, 0, -36, 24, 21, shade(col, 0.1));
    eyes(ctx, 0, -42, 14, 6, '#101010');
    eyes(ctx, -1.5, -44, 14, 1.6, '#ffffff');
    for (const s of [-1, 1]) {
      ctx.strokeStyle = shade(col, -0.45); ctx.lineWidth = 6;
      ctx.beginPath(); ctx.moveTo(s * 12, -24); ctx.quadraticCurveTo(s * 34, -10, s * 8, 0); ctx.stroke();
      line(ctx, [[s * 10, -52], [s * 30, -92], [s * 46, -96]], shade(col, -0.3), 2);
      if (f.horns) line(ctx, [[s * 10, -54], [s * 24, -100]], '#d8ccae', 5);
      if (f.claws) limb(ctx, s * 34, -52, s * 62, -20, 12, 4, shade(col, 0.1));
    }
  }

  function centipede(ctx, f, o) {
    const col = f.col, side = sideOf(o) || 1;
    const segs = 11;
    for (let i = segs - 1; i >= 0; i--) {
      const t = i / segs;
      const x = side * (60 - t * 170) * (o.facing === 'front' || o.facing === 'back' ? 0.7 : 1);
      const y = i < 4 ? -76 + i * 17 : -24 + Math.sin(i * 1.6) * 9;
      const r = 24 - i * 1.1;
      for (const s of [-1, 1]) line(ctx, [[x + s * r * 0.5, y], [x + s * (r + 11), y + 8], [x + s * (r + 15), Math.min(2, y + 26)]], shade(col, -0.25), 3.4);
      ball(ctx, x, y, r, r * 0.82, col);
      line(ctx, [[x - r * 0.7, y - r * 0.3], [x + r * 0.5, y - r * 0.55]], shade(col, 0.4), 1.6);
    }
    const hx = side * 60 * (o.facing === 'front' || o.facing === 'back' ? 0.7 : 1);
    if (o.facing !== 'back') {
      eyes(ctx, hx, -82, 9, 4, f.glow ? '#60c0ff' : '#101010', f.glow);
      for (const s of [-1, 1]) {
        line(ctx, [[hx + s * 8, -92], [hx + s * 30, -112], [hx + s * 46, -108]], shade(col, -0.2), 2);
        ctx.strokeStyle = '#2a1408'; ctx.lineWidth = 5; ctx.beginPath(); ctx.moveTo(hx + s * 12, -62); ctx.quadraticCurveTo(hx + s * 26, -44, hx + s * 6, -46); ctx.stroke();
      }
    }
  }

  function dragon(ctx, f, o) {
    const col = f.col, back = o.facing === 'back', side = sideOf(o);
    if (f.wings !== false && (f.wings || f.h > 4)) for (const s of [-1, 1]) {
      poly(ctx, [[s * 14, -58], [s * 48, -112], [s * 96, -100], [s * 82, -84], [s * 90, -62], [s * 66, -68], [s * 62, -46], [s * 40, -56], [s * 24, -38]], grad(ctx, 0, -112, s * 96, -46, shade(col, -0.18)));
      line(ctx, [[s * 14, -58], [s * 48, -112], [s * 96, -100]], shade(col, -0.55), 2.6);
      for (const p of [[90, -62], [62, -46]]) line(ctx, [[s * 48, -112], [s * p[0], p[1]]], shade(col, -0.45), 1.2);
    }
    ctx.strokeStyle = shade(col, -0.15); ctx.lineWidth = 12;
    ctx.beginPath(); ctx.moveTo(0, -26); ctx.bezierCurveTo(46, -8, 80, -26, 92, -6); ctx.stroke();
    for (const s of [-1, 1]) { limb(ctx, s * 22, -38, s * 32, -16, 18, 11, shade(col, -0.3)); limb(ctx, s * 32, -16, s * 30, -2, 11, 8, shade(col, -0.3)); }
    ball(ctx, 0, -38, 32, 28, col);
    texture(ctx, 0, -38, 32, 28, col, 'scale', 90);
    if (!back) { ball(ctx, side * 6, -32, 17, 20, shade(col, 0.35)); for (let i = 0; i < 4; i++) line(ctx, [[side * 6 - 13, -40 + i * 7], [side * 6 + 13, -40 + i * 7]], shade(col, -0.05), 1); }
    const nx = side * 26;
    limb(ctx, 0, -55, nx * 0.6, -74, 22, 15, col);
    limb(ctx, nx * 0.6, -74, nx, -86, 15, 13, col);
    for (const s of [-1, 1]) { limb(ctx, s * 18, -40, s * 24, -14, 13, 8, col); for (let i = -1; i <= 1; i++) line(ctx, [[s * 24 + i * 4, -13], [s * 24 + i * 6, -4]], '#e8dcc0', 2); }
    const hx = nx + side * 6, hy = -89;
    ball(ctx, hx, hy, 14, 11, col);
    for (const s of [-1, 1]) line(ctx, [[hx + s * 8, hy - 7], [hx + s * 18, hy - 20], [hx + s * 17, hy - 27]], '#e0d4b4', f.horns ? 3.4 : 2);
    if (back) return;
    limb(ctx, hx, hy + 3, hx + side * 16, hy + 13, 15, 8, shade(col, 0.08));
    eyes(ctx, hx, hy - 2, 7, 2.6, f.glow ? '#ff9010' : '#f0c020', true);
    eyes(ctx, hx + side * 16, hy + 11, 3, 1.3, '#120806');
    for (const s of [-1, 1]) poly(ctx, [[hx + side * 14 + s * 6, hy + 15], [hx + side * 14 + s * 4, hy + 22], [hx + side * 14 + s * 2, hy + 16]], '#f0e8d0');
  }

  function serpent(ctx, f, o) {
    const col = f.col, back = o.facing === 'back', side = sideOf(o);
    for (const [y, rx, ry] of [[-10, 52, 12], [-23, 41, 11], [-34, 30, 10]]) {
      ball(ctx, 0, y, rx, ry, col);
      texture(ctx, 0, y, rx, ry, col, 'scale', 60);
      if (f.mark === 'bands') for (let x = -rx + 8; x < rx; x += 15) line(ctx, [[x, y - ry * 0.7], [x + 3, y + ry * 0.7]], shade(col, -0.5), 3);
    }
    const heads = f.mark === 'heads' ? [[-44, -78], [-22, -96], [0, -100], [22, -94], [44, -76]] : [[side * 20, -90]];
    if (f.mark === 'arms') {
      limb(ctx, 0, -34, 0, -66, 24, 20, shade(col, 0.2));
      for (const s of [-1, 1]) for (const y of [-72, -62, -52]) { limb(ctx, s * 8, -64, s * 30, y, 7, 4, shade(col, 0.3)); weapon(ctx, 'sword', s * 30, y, false); }
      head(ctx, { col: shade(col, 0.45), head: 'demonface', hair: '#20140c' }, 0, -76, back, side);
      return;
    }
    for (const [hx, hy] of heads) {
      ctx.strokeStyle = col; ctx.lineWidth = heads.length > 1 ? 10 : 17; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(hx * 0.3, -36); ctx.bezierCurveTo(hx - 24, -52, hx + 20, -66, hx, hy + 6); ctx.stroke();
      ctx.strokeStyle = shade(col, 0.3); ctx.lineWidth = heads.length > 1 ? 4 : 7;
      ctx.beginPath(); ctx.moveTo(hx * 0.3, -36); ctx.bezierCurveTo(hx - 24, -52, hx + 20, -66, hx, hy + 6); ctx.stroke();
      const r = heads.length > 1 ? 9 : 14;
      ball(ctx, hx, hy, r, r * 0.8, col);
      if (f.horns) for (const s of [-1, 1]) line(ctx, [[hx + s * 6, hy - 6], [hx + s * 15, hy - 17]], '#e0d8c0', 2.6);
      if (back) continue;
      eyes(ctx, hx, hy - 2, r * 0.45, r * 0.18, f.glow ? '#80e0ff' : '#f0c020', true);
      line(ctx, [[hx - r * 0.6, hy + r * 0.42], [hx + r * 0.6, hy + r * 0.42]], '#2a0c0c', 1.6);
      line(ctx, [[hx, hy + r * 0.5], [hx, hy + r * 1.2], [hx - 3, hy + r * 1.55]], '#c02030', 1.2);
      line(ctx, [[hx, hy + r * 1.2], [hx + 3, hy + r * 1.55]], '#c02030', 1.2);
    }
  }

  function blob(ctx, f, o) {
    const col = f.col;
    if (f.h >= 8 && col === '#9ac8c0') {
      ctx.globalAlpha = 0.55;
      poly(ctx, [[-52, -2], [52, -2], [46, -92], [-46, -92]], grad(ctx, -52, -92, 52, 0, col), '#e0f8f4', 1.5);
      ctx.globalAlpha = 0.8;
      ball(ctx, -16, -36, 8, 8, '#d8d2bc'); line(ctx, [[10, -60], [28, -30]], '#8a929c', 3);
      ctx.globalAlpha = 1;
      return;
    }
    const wob = o.pose === 'attack' ? 10 : 0;
    ctx.fillStyle = grad(ctx, -60, -90, 60, 0, col);
    ctx.beginPath();
    ctx.moveTo(-70, -2);
    ctx.bezierCurveTo(-66, -36, -48, -34, -38, -62);
    ctx.bezierCurveTo(-30, -100 - wob, 2, -104 - wob, 14, -76);
    ctx.bezierCurveTo(26, -60, 46, -70, 52, -40);
    ctx.bezierCurveTo(58, -20, 70, -18, 72, -2);
    ctx.quadraticCurveTo(0, 8, -70, -2);
    ctx.fill();
    for (let i = 0; i < 9; i++) ball(ctx, -46 + ((i * 37) % 94), -14 - ((i * 23) % 56), 3 + (i % 4), 3 + (i % 3), shade(col, i % 2 ? 0.15 : -0.2));
    ball(ctx, -18, -74, 11, 5, shade(col, 0.4));
    if (f.horns) for (let i = -2; i <= 2; i++) limb(ctx, i * 18, -60, i * 30, -108 + Math.abs(i) * 8, 10, 3, shade(col, -0.1));
    if (f.glow) { eyes(ctx, 0, -58, 14, 5, '#fff0a0', true); }
    else if (o.facing !== 'back') eyes(ctx, -4, -50, 12, 3, shade(col, -0.7));
  }

  function orb(ctx, f, o) {
    const col = f.col, back = o.facing === 'back';
    if (f.mark === 'blade') { weapon(ctx, 'sword', 0, -30, false); weapon(ctx, 'sword', 0, -30, false); eyes(ctx, 0, -30, 0, 3, '#80c0ff', true); return; }
    if (f.glow) {
      const g = ctx.createRadialGradient(0, -52, 6, 0, -52, 62);
      g.addColorStop(0, shade(col, 0.6));
      g.addColorStop(0.4, col + 'aa');
      g.addColorStop(1, col + '00');
      ctx.fillStyle = g;
      ctx.beginPath(); ctx.arc(0, -52, 62, 0, TAU); ctx.fill();
    }
    if (f.h > 4) {
      ball(ctx, 0, -52, 42, 42, col);
      texture(ctx, 0, -52, 42, 42, col, 'grain', 90);
      if (!back) { ball(ctx, 0, -54, 19, 16, '#f0ead8'); ball(ctx, 0, -54, 9, 10, '#7a2a20'); eyes(ctx, 0, -54, 0, 4.6, '#0a0404'); eyes(ctx, -4, -59, 0, 2, '#ffffff'); line(ctx, [[-20, -24], [0, -18], [20, -24]], '#2a0c14', 4); }
      for (let i = -2; i <= 2; i++) { line(ctx, [[i * 14, -88 + Math.abs(i) * 4], [i * 24, -108 + Math.abs(i) * 6]], col, 4); ball(ctx, i * 24, -109 + Math.abs(i) * 6, 4, 4, '#e8e0c8'); }
    } else {
      ball(ctx, 0, -52, 18, 22, shade(col, 0.25));
      for (let i = 0; i < 6; i++) ball(ctx, Math.cos(i) * 34, -52 + Math.sin(i * 1.7) * 30, 3, 3, col);
    }
  }

  function bird(ctx, f, o) {
    const col = f.col, back = o.facing === 'back';
    const spread = o.folded ? 40 : 96;
    if (f.wings || f.hover || f.h > 5) for (const s of [-1, 1]) {
      poly(ctx, [[s * 14, -66], [s * spread * 0.55, -96], [s * spread, -86], [s * spread * 0.86, -72], [s * spread * 0.9, -60], [s * spread * 0.66, -58], [s * spread * 0.62, -44], [s * spread * 0.4, -46], [s * 14, -40]], grad(ctx, 0, -96, s * spread, -40, shade(col, -0.12)));
      for (let i = 1; i <= 4; i++) line(ctx, [[s * 16, -58], [s * spread * (0.4 + i * 0.13), -48 - i * 9]], shade(col, -0.45), 1);
    }
    for (const s of [-1, 1]) { line(ctx, [[s * 9, -32], [s * 14, -14], [s * 13, -3]], '#c8a040', 5); for (let i = -1; i <= 1; i++) line(ctx, [[s * 13, -3], [s * 13 + i * 8, 1]], '#3a2a10', 2.4); }
    ball(ctx, 0, -50, 21, 27, col);
    texture(ctx, 0, -50, 21, 27, col, 'fur', 50);
    ball(ctx, 0, -83, 13, 13, shade(col, 0.15));
    if (f.horns) for (const s of [-1, 1]) line(ctx, [[s * 6, -92], [s * 20, -110], [s * 30, -106]], '#d8ccae', 3);
    if (f.tail) { ctx.strokeStyle = shade(col, -0.2); ctx.lineWidth = 5; ctx.beginPath(); ctx.moveTo(0, -30); ctx.quadraticCurveTo(36, -14, 48, -28); ctx.stroke(); }
    if (back) return;
    eyes(ctx, 0, -86, 6, 2.4, '#ffd020', true);
    poly(ctx, [[-5, -81], [0, -68], [5, -81]], grad(ctx, -5, -81, 5, -70, '#d0a840'));
  }

  const PAINT = {
    humanoid, spider, insect, centipede, dragon, serpent, blob, orb, bird,
    rat: (c, f, o) => quadruped(c, f, o, 'rat'), wolf: (c, f, o) => quadruped(c, f, o, 'wolf'), beast: (c, f, o) => quadruped(c, f, o, 'beast'),
  };

  /* Draw with feet at (x, y), standing height `px` pixels. */
  function draw(ctx, fig, x, y, px, opts) {
    const o = opts || {};
    if (!o.facing) o.facing = 'front';
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(px / 100, px / 100);
    if (o.flip) ctx.scale(-1, 1);
    ctx.lineCap = 'round';
    (PAINT[fig.shape] || humanoid)(ctx, fig, o);
    ctx.restore();
  }

  /* Cached canvas of a figure. anchor: {x, y} is the feet position. */
  const cache = new Map();
  function render(fig, facing, px, pose, folded) {
    px = Math.max(8, Math.round(px));
    const key = [fig.shape, fig.col, fig.col2, fig.h, fig.head, fig.weapon, fig.armor, fig.shield, fig.wings, fig.horns, fig.tail, fig.hover, fig.glow, fig.crown, fig.mark, fig.hair, fig.claws, facing, px, pose, folded].join('|');
    let hit = cache.get(key);
    if (hit) return hit;
    const s = SHAPES[fig.shape] || SHAPES.humanoid;
    const cv = document.createElement('canvas');
    cv.width = Math.ceil(px * Math.max(1.2, s.w * 1.08));
    cv.height = Math.ceil(px * 1.62);
    const ctx = cv.getContext('2d');
    const ax = cv.width / 2, ay = cv.height - px * 0.1;
    draw(ctx, fig, ax, ay, px, { facing, pose, folded });
    /* a soft key light over the painted surface */
    ctx.globalCompositeOperation = 'source-atop';
    const g = ctx.createLinearGradient(ax - px * 0.5, ay - px, ax + px * 0.5, ay);
    g.addColorStop(0, 'rgba(255,236,200,0.14)');
    g.addColorStop(0.55, 'rgba(0,0,0,0)');
    g.addColorStop(1, 'rgba(0,4,20,0.34)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, cv.width, cv.height);
    hit = { canvas: cv, ax, ay, px };
    cache.set(key, hit);
    if (cache.size > 600) cache.delete(cache.keys().next().value);
    return hit;
  }

  const RACE_LOOK = {
    human: { h: 5.9, head: 'human', col: '#c99b78' }, dwarf: { h: 4.4, head: 'dwarf', col: '#c48f6e' }, elf: { h: 5.6, head: 'elf', col: '#dcbb9c' },
    gnome: { h: 3.4, head: 'human', col: '#c89474' }, halfelf: { h: 5.7, head: 'elf', col: '#d0a684' }, halfling: { h: 3.3, head: 'human', col: '#c99670' },
  };

  function forChar(pc) {
    const look = RACE_LOOK[pc.race] || RACE_LOOK.human;
    const eq = pc.eq || {};
    const a = eq.armor && item(eq.armor);
    const w = eq.melee && item(eq.melee);
    const fig = { shape: 'humanoid', h: look.h, head: look.head, col: look.col, col2: pc.color || '#5a4a3a' };
    let hash = 0;
    for (const ch of pc.name || '') hash = (hash * 31 + ch.charCodeAt(0)) >>> 0;
    fig.hair = ['#3a2a1c', '#6a4422', '#181410', '#a8761e', '#8a3a1a', '#c8c0b0'][hash % 6];
    if (!a) fig.armor = pc.cls === 'M' ? 'robe' : 'rags';
    else fig.armor = a.ac <= 3 ? 'plate' : a.ac <= 6 && a.weight !== 'leather' && a.weight !== 'studded' ? 'chain' : 'leather';
    if (w) {
      fig.weapon = { sword: w.base === 'shortSword' ? 'dagger' : 'sword', dagger: 'dagger', axe: 'axe', mace: 'mace', flail: 'mace', hammer: 'mace', staff: 'staff', club: 'club', spear: 'spear', halberd: 'halberd' }[w.family];
      if (w.base === 'shortSword') fig.weapon = 'sword';
    }
    if (eq.shield && (!w || w.hands !== 2)) fig.shield = true;
    if (a && a.ac <= 3 && (pc.cls === 'F' || pc.cls === 'P')) fig.head = 'helm';
    if (pc.cls === 'C' && pc.race !== 'dwarf' && pc.race !== 'elf') fig.hair = '#6a5030';
    if (pc.cls === 'T') fig.head = pc.race === 'halfling' ? 'hood' : fig.head;
    return fig;
  }

  /* Head-and-shoulders (humanoids) or whole-body card. */
  function portrait(src, size) {
    const fig = src.shape ? src : forChar(src);
    const cv = document.createElement('canvas');
    const s = Math.round(size * 2);
    cv.width = cv.height = s;
    cv.style.width = cv.style.height = size + 'px';
    cv.className = 'portrait';
    const ctx = cv.getContext('2d');
    const g = ctx.createRadialGradient(s * 0.35, s * 0.3, s * 0.05, s * 0.5, s * 0.5, s * 0.8);
    g.addColorStop(0, '#4a4453');
    g.addColorStop(1, '#14151c');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, s, s);
    if (fig.shape === 'humanoid') {
      const px = s * 1.75;
      draw(ctx, fig, s / 2, s * 0.44 + px * 0.91, px, { facing: 'front' });
    } else {
      const w = (SHAPES[fig.shape] || SHAPES.humanoid).w;
      const px = Math.min(s * 0.7, (s * 0.96) / w);
      draw(ctx, fig, s / 2, s / 2 + px * 0.55, px, { facing: fig.shape === 'centipede' || fig.shape === 'rat' ? 'left' : 'front' });
    }
    return cv;
  }

  return { draw, render, portrait, forChar, dims, altitude, shade, SHAPES, poly, ball, limb, line };
})();
