'use strict';
/* =====================================================================
   HUD et écrans : barres, fioles, barre du boss, intro, mort, victoire
   (dessinés en coordonnées d'interface UW×UH, collés aux bords)
   ===================================================================== */

const GOLD = '#8a7048', GOLD_LIGHT = '#d9b36a';

// Forme "lame" : bout droit biseauté (joueur), ou pointes des deux côtés (boss)
function bladePath(x, y, w, h, both) {
  const c = h * .8;
  ctx.beginPath();
  if (both) {
    ctx.moveTo(x + c * .6, y); ctx.lineTo(x + w - c * .6, y); ctx.lineTo(x + w, y + h / 2);
    ctx.lineTo(x + w - c * .6, y + h); ctx.lineTo(x + c * .6, y + h); ctx.lineTo(x, y + h / 2);
  } else {
    ctx.moveTo(x, y); ctx.lineTo(x + w, y); ctx.lineTo(x + w - c, y + h); ctx.lineTo(x, y + h);
  }
  ctx.closePath();
}

// o = { value, max, chip, light, mid, dark, ticks, both, glow }
function fancyBar(x, y, w, h, o) {
  const k = clamp(o.value / o.max, 0, 1);
  ctx.save();
  ctx.shadowColor = 'rgba(0,0,0,.85)'; ctx.shadowBlur = 10; ctx.shadowOffsetY = 2;
  bladePath(x - 3, y - 3, w + 6, h + 6, o.both); ctx.fillStyle = '#0b0809'; ctx.fill();
  ctx.restore();

  ctx.save();
  bladePath(x, y, w, h, o.both); ctx.clip();
  const bg = ctx.createLinearGradient(0, y, 0, y + h);
  bg.addColorStop(0, '#22191b'); bg.addColorStop(1, '#0d090a');
  ctx.fillStyle = bg; ctx.fillRect(x, y, w, h);
  if (o.chip != null && o.chip > o.value) {
    ctx.fillStyle = 'rgba(236,214,150,.85)';
    ctx.fillRect(x, y, w * clamp(o.chip / o.max, 0, 1), h);
  }
  const g = ctx.createLinearGradient(0, y, 0, y + h);
  g.addColorStop(0, o.light); g.addColorStop(.45, o.mid); g.addColorStop(1, o.dark);
  ctx.fillStyle = g; ctx.fillRect(x, y, w * k, h);
  ctx.fillStyle = 'rgba(255,255,255,.18)';
  ctx.fillRect(x, y + 1, w * k, Math.max(1, h * .28));
  if (k > 0 && k < 1) {
    const eg = ctx.createLinearGradient(x + w * k - 10, 0, x + w * k, 0);
    eg.addColorStop(0, 'rgba(255,255,255,0)'); eg.addColorStop(1, 'rgba(255,240,220,.6)');
    ctx.fillStyle = eg; ctx.fillRect(x + w * k - 10, y, 10, h);
  }
  if (o.ticks) {
    ctx.fillStyle = 'rgba(0,0,0,.4)';
    for (let i = 1; i < o.ticks; i++) ctx.fillRect(Math.round(x + w * i / o.ticks), y, 1, h);
  }
  ctx.restore();

  bladePath(x - .5, y - .5, w + 1, h + 1, o.both);
  ctx.strokeStyle = GOLD; ctx.lineWidth = 1.5; ctx.stroke();
  bladePath(x - 3, y - 3, w + 6, h + 6, o.both);
  ctx.strokeStyle = 'rgba(138,112,72,.35)'; ctx.lineWidth = 1; ctx.stroke();
  if (o.glow) {
    ctx.save(); ctx.shadowColor = o.glow; ctx.shadowBlur = 14;
    bladePath(x - .5, y - .5, w + 1, h + 1, o.both); ctx.strokeStyle = o.glow; ctx.lineWidth = 1.5; ctx.stroke();
    ctx.restore();
  }
}

function diamond(x, y, r, fill) {
  ctx.beginPath(); ctx.moveTo(x, y - r); ctx.lineTo(x + r, y); ctx.lineTo(x, y + r); ctx.lineTo(x - r, y); ctx.closePath();
  ctx.fillStyle = fill; ctx.fill();
  ctx.strokeStyle = GOLD_LIGHT; ctx.lineWidth = 1; ctx.stroke();
}

// Médaillon : l'anneau orange = jauge de fureur, la flamme grandit avec elle
function drawEmblem(cx, cy, r, rage) {
  const full = rage >= 100, T = game.time;
  ctx.save();
  ctx.shadowColor = 'rgba(0,0,0,.85)'; ctx.shadowBlur = 12;
  ctx.fillStyle = '#0f0b0d'; circle(cx, cy, r + 5); ctx.fill();
  ctx.restore();
  const inner = ctx.createRadialGradient(cx, cy - r * .3, 2, cx, cy, r);
  inner.addColorStop(0, '#2a1d18'); inner.addColorStop(1, '#0d0909');
  ctx.fillStyle = inner; circle(cx, cy, r - 3); ctx.fill();
  ctx.lineWidth = 4; ctx.strokeStyle = '#2b1d15'; circle(cx, cy, r); ctx.stroke();
  ctx.strokeStyle = full ? `hsl(28,95%,${58 + Math.sin(T * 8) * 12}%)` : '#b5621f';
  ctx.beginPath(); ctx.arc(cx, cy, r, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * rage / 100); ctx.stroke();
  ctx.lineWidth = 1.5; ctx.strokeStyle = GOLD;
  circle(cx, cy, r + 3.5); ctx.stroke();
  circle(cx, cy, r - 3); ctx.stroke();

  const fh = (r - 7) * (.45 + .55 * rage / 100) + Math.sin(T * 10) * 1.2, fy = cy + 4;
  ctx.save();
  if (full) { ctx.shadowColor = '#ff8a3a'; ctx.shadowBlur = 16; }
  const fg = ctx.createLinearGradient(0, fy - fh, 0, fy + fh * .5);
  fg.addColorStop(0, full ? '#fff2c0' : '#ffcf7a'); fg.addColorStop(.6, '#e0702a'); fg.addColorStop(1, '#7a2a10');
  ctx.fillStyle = fg;
  ctx.beginPath();
  ctx.moveTo(cx, fy - fh);
  ctx.quadraticCurveTo(cx + fh * .75, fy, cx, fy + fh * .5);
  ctx.quadraticCurveTo(cx - fh * .75, fy, cx, fy - fh);
  ctx.fill();
  ctx.restore();
}

// Fiole en verre ; level = remplissage de 0 à 1
function drawFlask(x, y, s, level, lit) {
  ctx.save();
  ctx.translate(x, y); ctx.scale(s, s);
  const shape = () => {
    ctx.beginPath();
    ctx.moveTo(-5, -24); ctx.lineTo(5, -24); ctx.lineTo(5, -11);
    ctx.arc(0, 4, 16, -1.25, 4.39);
    ctx.lineTo(-5, -24); ctx.closePath();
  };
  if (lit) { ctx.save(); ctx.shadowColor = 'rgba(110,230,130,.8)'; ctx.shadowBlur = 18; shape(); ctx.fillStyle = 'rgba(20,40,24,.9)'; ctx.fill(); ctx.restore(); }
  shape(); ctx.fillStyle = 'rgba(18,22,20,.9)'; ctx.fill();
  ctx.save();
  shape(); ctx.clip();
  const top = 20 - 34 * level;
  const lg = ctx.createLinearGradient(0, top, 0, 20);
  lg.addColorStop(0, '#9af0a4'); lg.addColorStop(.3, '#4fc062'); lg.addColorStop(1, '#1b5a28');
  ctx.fillStyle = lg; ctx.fillRect(-20, top, 40, 44);
  if (level > 0) { ctx.fillStyle = 'rgba(220,255,220,.6)'; ctx.fillRect(-20, top, 40, 1.5); }
  ctx.restore();
  shape(); ctx.strokeStyle = 'rgba(210,225,215,.65)'; ctx.lineWidth = 1.5; ctx.stroke();
  ctx.strokeStyle = 'rgba(255,255,255,.3)'; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.arc(0, 4, 11, 2.6, 3.6); ctx.stroke();
  ctx.fillStyle = '#6b4a2a'; ctx.fillRect(-6, -30, 12, 6);
  ctx.strokeStyle = '#2a1a0c'; ctx.lineWidth = 1; ctx.strokeRect(-6, -30, 12, 6);
  ctx.restore();
}

function keycap(x, y, label) {
  ctx.font = 'bold 11px Consolas, monospace';
  const w = Math.max(18, ctx.measureText(label).width + 10);
  ctx.fillStyle = '#221f28'; ctx.fillRect(x, y, w, 18);
  ctx.fillStyle = '#16131a'; ctx.fillRect(x, y + 15, w, 3);
  ctx.strokeStyle = '#4a4250'; ctx.lineWidth = 1; ctx.strokeRect(x + .5, y + .5, w - 1, 17);
  ctx.fillStyle = '#fff'; ctx.textAlign = 'center'; ctx.fillText(label, x + w / 2, y + 13);
  return w;
}

function spacedText(txt, x, y, spacing) {
  if ('letterSpacing' in ctx) { ctx.letterSpacing = spacing; ctx.fillText(txt, x, y); ctx.letterSpacing = '0px'; }
  else ctx.fillText(txt, x, y);
}

function drawHUD() {
  const p = player, b = boss, T = game.time;
  if (game.mode === 'intro') return;          // écran dégagé pendant la cinématique

  // --- Joueur : médaillon + vie + stamina ---
  const ex = 50, ey = 50;
  drawEmblem(ex, ey, 28, p.rage);
  const lowHp = p.hp > 0 && p.hp / p.maxHp < .3;
  fancyBar(ex + 40, ey - 18, 290 + Math.min(p.maxHp - 100, 200) * 1.5, 15, {
    value: p.hp, max: p.maxHp, chip: p.chip, ticks: 10,
    light: '#e8505a', mid: '#a8202c', dark: '#4a080e',
    glow: lowHp ? `rgba(255,60,60,${.45 + Math.sin(T * 7) * .35})` : null,
  });
  const exhausted = p.st < 1;
  fancyBar(ex + 40, ey + 5, 240 + Math.min(p.maxSt - 100, 200) * 1.2, 9, {
    value: p.st, max: p.maxSt,
    light: exhausted ? '#c0a060' : '#a8d070', mid: exhausted ? '#7a6a30' : '#5a9a3a', dark: '#1f3a14',
    glow: exhausted ? `rgba(255,200,80,${.4 + Math.sin(T * 12) * .3})` : null,
  });
  if (p.rage >= 100) {
    const w = keycap(ex + 40, ey + 22, keyName(KB.spell));
    ctx.textAlign = 'left'; ctx.font = `13px ${SERIF}`;
    ctx.fillStyle = '#ffb060'; ctx.fillText('Boule de feu prête', ex + 48 + w, ey + 36);
  }

  // --- Fioles ---
  const fx = 52, fy = UH - 58, lit = p.potions > 0;
  ctx.fillStyle = 'rgba(0,0,0,.45)'; circle(fx, fy + 4, 34); ctx.fill();
  ctx.strokeStyle = 'rgba(138,112,72,.5)'; ctx.lineWidth = 1; circle(fx, fy + 4, 34); ctx.stroke();
  drawFlask(fx, fy, 1.15, p.potions / p.maxPotions, lit && p.state !== 'drink');
  ctx.textAlign = 'left'; ctx.font = `bold 30px ${SERIF}`;
  ctx.fillStyle = '#000'; ctx.fillText(p.potions, fx + 37, fy + 14);
  ctx.fillStyle = lit ? '#e8f5e0' : '#7a4a44'; ctx.fillText(p.potions, fx + 36, fy + 13);
  for (let i = 0; i < p.maxPotions; i++) diamond(fx + 41 + i * 11, fy + 26, 3.5, i < p.potions ? '#5fc46c' : '#1a1a1a');
  keycap(fx + 36, fy - 26, keyName(KB.potion));

  // --- Lieu + morts ---
  ctx.textAlign = 'right';
  ctx.font = `14px ${SERIF}`; ctx.fillStyle = '#b8ad96';
  spacedText(`MORTS  ${progress.deaths}`, UW - 24, 34, '2px');
  const lg = ctx.createLinearGradient(UW - 160, 0, UW - 24, 0);
  lg.addColorStop(0, 'rgba(201,163,90,0)'); lg.addColorStop(1, 'rgba(201,163,90,.6)');
  ctx.fillStyle = lg; ctx.fillRect(UW - 160, 42, 136, 1);
  ctx.font = `12px ${SERIF}`; ctx.fillStyle = '#8a8275';
  ctx.fillText(game.room.name, UW - 24, 60);
  ctx.fillStyle = '#c89aff'; ctx.fillText(`◆ ${progress.ashes} cendres`, UW - 24, 77);
  ctx.fillStyle = '#6f685c'; ctx.fillText('Échap : menu et paramètres', UW - 24, 94);

  // --- Lobby : aide F1 ---
  if (game.room.type === 'lobby') {
    ctx.font = `14px ${SERIF}`;
    const hk = keyName(KB.help), label = `Maintenez ${hk} pour afficher les touches`;
    const tw = ctx.measureText(label).width, total = tw + 34, x = (UW - total) / 2, y = UH - 44;
    ctx.globalAlpha = .65 + .2 * Math.sin(T * 2);
    const kw = keycap(x, y, hk);
    ctx.textAlign = 'left'; ctx.font = `14px ${SERIF}`; ctx.fillStyle = '#d8d0c0';
    ctx.fillText(label, x + kw + 10, y + 14);
    ctx.globalAlpha = 1;
  }

  // --- Barre du boss ---
  if (b && (b.state !== 'dead' || b.t < 1)) {
    const bw = Math.min(680, UW - 300), bh = 12, bx = (UW - bw) / 2, by = UH - 40, p2 = b.phase >= 2;
    ctx.globalAlpha = b.state === 'dead' ? 1 - b.t : 1;
    for (const side of [-1, 1]) {
      const x0 = side < 0 ? bx - 16 : bx + bw + 16, x1 = x0 + side * 60;
      const g = ctx.createLinearGradient(x0, 0, x1, 0);
      g.addColorStop(0, 'rgba(201,163,90,.7)'); g.addColorStop(1, 'rgba(201,163,90,0)');
      ctx.fillStyle = g; ctx.fillRect(Math.min(x0, x1), by + bh / 2 - .5, 60, 1);
    }
    fancyBar(bx, by, bw, bh, {
      value: b.hp, max: b.maxHp, chip: b.chip, both: true,
      light: p2 ? '#ff9a50' : '#d8424c', mid: p2 ? '#c8401a' : '#981a24', dark: p2 ? '#5a1406' : '#40070c',
      glow: p2 ? `rgba(255,110,40,${.35 + Math.sin(T * 5) * .2})` : null,
    });
    // Repères des phases sur la barre
    for (const ph of b.def.phases.slice(1)) {
      const x = bx + bw * ph.at;
      ctx.fillStyle = b.hp / b.maxHp > ph.at ? 'rgba(255,240,200,.9)' : 'rgba(255,240,200,.25)';
      ctx.fillRect(x - 1, by - 3, 2, bh + 6);
    }
    if (b.def.phases.length > 1) {
      ctx.textAlign = 'center'; ctx.font = `11px ${SERIF}`; ctx.fillStyle = '#9a917f';
      ctx.fillText(`PHASE ${b.phase} / ${b.def.phases.length}`, bx + bw / 2, by + bh + 16);
    }
    diamond(bx - 10, by + bh / 2, 6, p2 ? '#7a2010' : '#3a1418');
    diamond(bx + bw + 10, by + bh / 2, 6, p2 ? '#7a2010' : '#3a1418');
    ctx.fillStyle = GOLD_LIGHT;
    ctx.beginPath(); ctx.moveTo(bx + bw / 2 - 4, by - 5); ctx.lineTo(bx + bw / 2 + 4, by - 5); ctx.lineTo(bx + bw / 2, by); ctx.closePath(); ctx.fill();
    ctx.textAlign = 'left'; ctx.font = `17px ${SERIF}`;
    ctx.fillStyle = '#000'; spacedText(b.def.name, bx + 9, by - 11, '1.5px');
    ctx.fillStyle = '#e6dcc4'; spacedText(b.def.name, bx + 8, by - 12, '1.5px');
    if (b.dmgAcc > 0) {
      ctx.globalAlpha *= clamp(b.dmgAccT / .5, 0, 1);
      ctx.textAlign = 'right'; ctx.font = `15px ${SERIF}`;
      ctx.fillStyle = '#000'; ctx.fillText(b.dmgAcc, bx + bw - 7, by - 11);
      ctx.fillStyle = '#f2ead8'; ctx.fillText(b.dmgAcc, bx + bw - 8, by - 12);
    }
    ctx.globalAlpha = 1;
  }
}

function drawOverlay() {
  ctx.textAlign = 'center';

  // Bandeau d'entrée dans une salle
  if (game.banner && game.mode !== 'intro') {
    const bn = game.banner, t = bn.t;
    const a = t < .5 ? t / .5 : t > 2.2 ? Math.max(0, 1 - (t - 2.2) / .8) : 1;
    ctx.globalAlpha = a;
    ctx.fillStyle = '#e8dcc0'; ctx.font = `${bn.small ? 22 : 30}px ${SERIF}`;
    spacedText(bn.title, UW / 2, UH * .2, '2px');
    if (bn.sub) { ctx.fillStyle = '#9a917f'; ctx.font = `15px ${SERIF}`; ctx.fillText(bn.sub, UW / 2, UH * .2 + 26); }
    ctx.globalAlpha = 1;
  }

  // Cinématique d'intro du boss
  if (game.mode === 'intro' && game.intro) {
    const t = game.intro.t;
    const barK = t < .6 ? ease(t / .6) : t > 4.6 ? Math.max(0, 1 - (t - 4.6) / .5) : 1;
    const bh = UH * .12 * barK;
    ctx.fillStyle = '#000'; ctx.fillRect(0, 0, UW, bh); ctx.fillRect(0, UH - bh, UW, bh);
    const ta = t < 2.6 ? 0 : t < 3.1 ? (t - 2.6) / .5 : t > 4.6 ? Math.max(0, 1 - (t - 4.6) / .5) : 1;
    if (ta > 0) {
      const def = boss.def, y = UH * .74;
      ctx.globalAlpha = ta;
      ctx.font = `bold 40px ${SERIF}`; ctx.fillStyle = '#000';
      spacedText(def.name.toUpperCase(), UW / 2 + 2, y + 2, '6px');
      ctx.fillStyle = '#ece2c8'; spacedText(def.name.toUpperCase(), UW / 2, y, '6px');
      ctx.font = `italic 16px ${SERIF}`; ctx.fillStyle = '#a89a80';
      ctx.fillText(def.title, UW / 2, y + 30);
      for (const s of [-1, 1]) {
        const g = ctx.createLinearGradient(UW / 2 + s * 150, 0, UW / 2 + s * 330, 0);
        g.addColorStop(0, 'rgba(201,163,90,.8)'); g.addColorStop(1, 'rgba(201,163,90,0)');
        ctx.fillStyle = g; ctx.fillRect(Math.min(UW / 2 + s * 150, UW / 2 + s * 330), y + 24, 180, 1);
      }
      ctx.globalAlpha = 1;
    }
    ctx.globalAlpha = barK * .6; ctx.font = `12px ${SERIF}`; ctx.fillStyle = '#8a8275'; ctx.textAlign = 'right';
    ctx.fillText('Entrée : passer', UW - 24, UH - bh / 2 + 4);
    ctx.globalAlpha = 1; ctx.textAlign = 'center';
  }

  if (game.mode === 'dead') {
    const a = clamp(game.modeT / 1.2, 0, 1);
    ctx.fillStyle = `rgba(0,0,0,${a * .65})`; ctx.fillRect(0, 0, UW, UH);
    ctx.fillStyle = `rgba(0,0,0,${a * .5})`; ctx.fillRect(0, UH / 2 - 50, UW, 100);
    ctx.globalAlpha = a;
    ctx.font = `bold 54px ${SERIF}`; ctx.fillStyle = '#8f1616';
    spacedText('VOUS ÊTES MORT', UW / 2, UH / 2 + 18, '4px');
    if (game.modeT > 1.6) {
      ctx.globalAlpha = clamp((game.modeT - 1.6) / .6, 0, 1);
      ctx.font = `15px ${SERIF}`; ctx.fillStyle = '#9a917f';
      ctx.fillText('Retour au dernier feu… les fioles se remplissent', UW / 2, UH / 2 + 56);
    }
    ctx.globalAlpha = 1;
  }

  if (game.mode === 'victory' && game.modeT > .8) {
    const a = clamp((game.modeT - .8) / 1, 0, 1) * (game.modeT > 3 ? Math.max(0, 1 - (game.modeT - 3) / .4) : 1);
    ctx.fillStyle = `rgba(0,0,0,${a * .5})`; ctx.fillRect(0, UH / 2 - 50, UW, 100);
    ctx.globalAlpha = a;
    ctx.font = `bold 50px ${SERIF}`; ctx.fillStyle = '#d9b36a';
    spacedText('ENNEMI VAINCU', UW / 2, UH / 2 + 16, '4px');
    ctx.globalAlpha = 1;
  }
}

// Fondu au noir des transitions (en dernier, par-dessus tout)
function drawTransition() {
  const tr = game.transition;
  if (!tr) return;
  const a = tr.phase === 'out' ? clamp(tr.t / tr.dur, 0, 1) : clamp(1 - tr.t / tr.dur, 0, 1);
  ctx.fillStyle = `rgba(0,0,0,${a})`; ctx.fillRect(0, 0, W, H);
}
