'use strict';
/* =====================================================================
   PERSONNAGES : joueur (corps + épée au choix), traînées d'attaque,
   boss, mannequin, effets de combat
   ===================================================================== */

// ---------- Cape commune (repère local : +x = devant, +y = droite) ----------
function capeShape(o, col, trim, len, ragged) {
  const sw = o.cape || 0;
  ctx.beginPath();
  ctx.moveTo(1, -12);
  ctx.quadraticCurveTo(-len * .5, -14 + sw * 3, -len, -9 + sw * 7);
  const n = ragged ? 7 : 3;
  for (let i = 1; i <= n; i++) {
    const k = i / n, y = lerp(-9, 9, k) + sw * 7;
    const x = -len - (ragged ? (i % 2 ? 5 : -1) : Math.sin(k * Math.PI) * 3);
    ctx.lineTo(x, y);
  }
  ctx.quadraticCurveTo(-len * .5, 14 + sw * 3, 1, 12);
  ctx.closePath();
  ctx.fillStyle = col; ctx.fill();
  if (trim) { ctx.strokeStyle = trim; ctx.lineWidth = 1.2; ctx.stroke(); }
}

function steel(x0, y0, x1, y1, light = '#c9d0d8', dark = '#5e666f') {
  const g = ctx.createLinearGradient(x0, y0, x1, y1);
  g.addColorStop(0, light); g.addColorStop(1, dark);
  return g;
}

// ---------- Corps ----------
const BODY_DRAW = {
  chevalier: {
    cape: o => capeShape(o, '#26345a', '#c9a35a', 22, false),
    torso() {
      for (const s of [-1, 1]) {
        ctx.fillStyle = steel(-4, s * 15, 4, s * 7); circle(0, s * 11, 6.2); ctx.fill();
        ctx.strokeStyle = '#2a2e34'; ctx.lineWidth = 1.2; ctx.stroke();
        ctx.strokeStyle = 'rgba(255,255,255,.35)'; ctx.beginPath(); ctx.arc(0, s * 11, 4, -2.5, -1.2); ctx.stroke();
      }
      ctx.fillStyle = steel(-6, -10, 6, 10); ellipse(-1, 0, 8.5, 11); ctx.fill();
      ctx.strokeStyle = '#2a2e34'; ctx.lineWidth = 1.4; ctx.stroke();
      ctx.strokeStyle = 'rgba(0,0,0,.35)'; ctx.beginPath(); ctx.moveTo(-1, -9); ctx.lineTo(-1, 9); ctx.stroke();
    },
    head() {
      ctx.fillStyle = '#a8202c'; ellipse(-5, 0, 7.5, 2.4); ctx.fill();            // plumet
      ctx.fillStyle = steel(-2, -6, 6, 6, '#d6dce2', '#6a727b'); circle(2, 0, 6.5); ctx.fill();
      ctx.strokeStyle = '#2a2e34'; ctx.lineWidth = 1.2; ctx.stroke();
      ctx.strokeStyle = '#121418'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(6.2, -3.6); ctx.lineTo(6.2, 3.6); ctx.stroke();
    },
  },
  vagabond: {
    cape: o => capeShape(o, '#5a2620', null, 24, true),
    torso(o) {
      const sw = o.cape || 0;
      ctx.strokeStyle = '#8a2a20'; ctx.lineWidth = 2.6; ctx.lineCap = 'round';          // écharpe
      for (const k of [-1, 1]) {
        ctx.beginPath(); ctx.moveTo(-2, k * 3);
        ctx.quadraticCurveTo(-12, k * 5 + sw * 5, -22 - k * 2, k * 2 + sw * 9 + Math.sin(game.time * 6 + k) * 2); ctx.stroke();
      }
      for (const s of [-1, 1]) { ctx.fillStyle = '#3a2c20'; circle(0, s * 11, 5); ctx.fill(); }
      ctx.fillStyle = '#4a3626'; ellipse(-1, 0, 8, 11); ctx.fill();
      ctx.strokeStyle = '#21180f'; ctx.lineWidth = 1.2; ctx.stroke();
      ctx.strokeStyle = '#2a1e12'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(-6, -8); ctx.lineTo(4, 8); ctx.stroke();
    },
    head() {
      ctx.fillStyle = 'rgba(0,0,0,.25)'; circle(1, 1.5, 12.5); ctx.fill();
      ctx.fillStyle = '#c2a060'; circle(1, 0, 12.5); ctx.fill();
      ctx.strokeStyle = '#8a6a3a'; ctx.lineWidth = 1; ctx.stroke();
      ctx.strokeStyle = 'rgba(110,80,40,.45)';
      for (let i = 0; i < 12; i++) { const a = i / 12 * Math.PI * 2; ctx.beginPath(); ctx.moveTo(1 + Math.cos(a) * 6, Math.sin(a) * 6); ctx.lineTo(1 + Math.cos(a) * 12, Math.sin(a) * 12); ctx.stroke(); }
      ctx.fillStyle = '#b08e50'; circle(1, 0, 6); ctx.fill();
      ctx.strokeStyle = '#7a1e18'; ctx.lineWidth = 1.6; circle(1, 0, 6); ctx.stroke();
    },
  },
  pelerin: {
    cape: o => capeShape(o, '#cfc4a8', '#c9a35a', 20, false),
    torso() {
      for (const s of [-1, 1]) { ctx.fillStyle = '#c4b898'; circle(0, s * 11, 5.4); ctx.fill(); }
      ctx.fillStyle = '#ddd2b8'; ellipse(-1, 0, 8.5, 11.5); ctx.fill();
      ctx.strokeStyle = '#8a7f66'; ctx.lineWidth = 1.2; ctx.stroke();
      ctx.strokeStyle = '#c9a35a'; ctx.lineWidth = 1.6;
      ctx.beginPath(); ctx.moveTo(5, -8); ctx.lineTo(-6, 8); ctx.stroke();
      ctx.fillStyle = '#c9a35a';
      for (let i = 0; i < 6; i++) { circle(4 - i * 1.6, -2 + i * 2.2, .9); ctx.fill(); }
    },
    head() {
      ctx.fillStyle = '#c8bda2';
      ctx.beginPath(); ctx.arc(2, 0, 7.5, -Math.PI / 2, Math.PI / 2); ctx.quadraticCurveTo(-6, 6, -10, 0); ctx.quadraticCurveTo(-6, -6, 2, -7.5); ctx.fill();
      ctx.strokeStyle = '#8a7f66'; ctx.lineWidth = 1.2; ctx.stroke();
      ctx.fillStyle = '#1a1410'; ellipse(6, 0, 2.6, 4.6); ctx.fill();
      ctx.strokeStyle = '#c9a35a'; ctx.lineWidth = 1; ctx.beginPath(); ctx.arc(2, 0, 7.5, -1.2, 1.2); ctx.stroke();
    },
  },
  spectre: {
    cape(o) {
      ctx.save();
      ctx.shadowColor = 'rgba(180,120,255,.6)'; ctx.shadowBlur = 8;
      capeShape(o, 'rgba(34,22,58,.92)', 'rgba(190,140,255,.55)', 27, true);
      ctx.restore();
      for (let i = 0; i < 3; i++) {               // volutes d'ombre
        const a = .25 + .2 * Math.sin(game.time * 3 + i * 2);
        ctx.fillStyle = `rgba(120,80,200,${a})`;
        circle(-30 - i * 5, Math.sin(game.time * 2 + i) * 6 + (o.cape || 0) * 8, 3 - i * .6); ctx.fill();
      }
    },
    torso() {
      for (const s of [-1, 1]) { ctx.fillStyle = '#1c1230'; circle(0, s * 11, 5.2); ctx.fill(); }
      ctx.fillStyle = '#1a1028'; ellipse(-1, 0, 8, 11); ctx.fill();
      ctx.strokeStyle = 'rgba(190,140,255,.45)'; ctx.lineWidth = 1; ctx.stroke();
    },
    head() {
      ctx.fillStyle = '#0e0818';
      ctx.beginPath(); ctx.arc(2, 0, 7.5, -Math.PI / 2, Math.PI / 2); ctx.quadraticCurveTo(-7, 5, -11, 0); ctx.quadraticCurveTo(-7, -5, 2, -7.5); ctx.fill();
      ctx.save();
      ctx.shadowColor = '#c08aff'; ctx.shadowBlur = 8; ctx.fillStyle = '#d4a8ff';
      circle(6, -2.3, 1.2); ctx.fill(); circle(6, 2.3, 1.2); ctx.fill();
      ctx.restore();
    },
  },
  gardienne: {
    cape(o) {
      capeShape(o, '#d6dbe4', '#7fa6d0', 21, false);
      // Longue tresse blonde qui suit les mouvements
      const sw = o.cape || 0;
      for (let i = 0; i < 7; i++) {
        const k = i / 6, x = -4 - i * 3.6, y = sw * 7 * k + Math.sin(game.time * 5 - i * .7) * 1.2 * k;
        ctx.fillStyle = i % 2 ? '#c89a48' : '#e6c272';
        ellipse(x, y, 2.6, 2.2 - k * .7); ctx.fill();
      }
      ctx.fillStyle = '#7fa6d0'; circle(-30, sw * 7 + Math.sin(game.time * 5 - 4.9) * 1.2, 1.6); ctx.fill();
    },
    torso() {
      for (const s of [-1, 1]) {
        ctx.fillStyle = steel(-3, s * 13, 3, s * 7, '#eef2f6', '#8a96a4'); ellipse(0, s * 10, 4.8, 5.4); ctx.fill();
        ctx.strokeStyle = '#3a4250'; ctx.lineWidth = 1; ctx.stroke();
      }
      ctx.fillStyle = steel(-6, -9, 6, 9, '#f2f5f8', '#8a96a4'); ellipse(-1, 0, 7.2, 9.6); ctx.fill();
      ctx.strokeStyle = '#3a4250'; ctx.lineWidth = 1.2; ctx.stroke();
      ctx.strokeStyle = '#4a78b0'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(4, -7); ctx.lineTo(-5, 7); ctx.stroke();
      ctx.fillStyle = '#c9a35a'; circle(3, 0, 1.4); ctx.fill();
    },
    head() {
      // Ailes du heaume, vers l'arrière
      for (const s of [-1, 1]) {
        ctx.fillStyle = '#f4f6fa';
        ctx.beginPath(); ctx.moveTo(1, s * 5); ctx.quadraticCurveTo(-6, s * 13, -13, s * 11); ctx.quadraticCurveTo(-8, s * 8, -9, s * 5); ctx.quadraticCurveTo(-4, s * 6, 1, s * 3); ctx.fill();
        ctx.strokeStyle = 'rgba(80,110,150,.6)'; ctx.lineWidth = .8; ctx.stroke();
      }
      ctx.fillStyle = steel(-2, -6, 6, 6, '#f2f5f8', '#7a8696'); circle(2, 0, 6); ctx.fill();
      ctx.strokeStyle = '#3a4250'; ctx.lineWidth = 1.1; ctx.stroke();
      ctx.fillStyle = '#121418'; ctx.fillRect(5.2, -3.2, 1.8, 6.4);
      ctx.fillStyle = '#7fa6d0'; circle(1, 0, 1.3); ctx.fill();
    },
  },
  sibylle: {
    cape: o => capeShape(o, '#5a0e18', '#c9a35a', 19, false),
    torso() {
      for (const s of [-1, 1]) { ctx.fillStyle = '#7a1622'; circle(0, s * 10, 4.6); ctx.fill(); }
      ctx.fillStyle = '#8a1a26'; ellipse(-1, 0, 7.4, 10); ctx.fill();
      ctx.strokeStyle = '#3a060c'; ctx.lineWidth = 1.2; ctx.stroke();
      ctx.strokeStyle = '#d9b36a'; ctx.lineWidth = 1;                 // broderies dorées
      ctx.beginPath(); ctx.moveTo(5, -6); ctx.quadraticCurveTo(0, 0, 5, 6); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(-6, -4); ctx.quadraticCurveTo(-2, 0, -6, 4); ctx.stroke();
    },
    head(o) {
      // Chevelure de feu, longue et ondulante
      const sw = o.cape || 0, T = game.time;
      for (let i = 0; i < 7; i++) {
        const y0 = (i - 3) * 1.6, wav = Math.sin(T * 4 + i) * 2;
        ctx.strokeStyle = i % 2 ? '#c8401a' : '#e8642a'; ctx.lineWidth = 2.6; ctx.lineCap = 'round';
        ctx.beginPath(); ctx.moveTo(0, y0);
        ctx.bezierCurveTo(-8, y0 * 1.6 + sw * 3, -15, y0 * 1.8 + sw * 6 + wav, -21 - Math.abs(y0), y0 * 2 + sw * 9 + wav); ctx.stroke();
      }
      ctx.fillStyle = '#b8381a'; circle(0, 0, 6.8); ctx.fill();
      ctx.fillStyle = '#e8c8a8'; ellipse(4, 0, 3.2, 4.2); ctx.fill();
      ctx.strokeStyle = '#d9b36a'; ctx.lineWidth = 1.2; ctx.beginPath(); ctx.arc(1, 0, 6.4, -1.1, 1.1); ctx.stroke();
      ctx.fillStyle = '#ff6a4a'; circle(6.6, 0, 1); ctx.fill();
    },
  },
};

// ---------- Épées (dessinées le long de +x à partir de la main) ----------
function drawSwordModel(style, L, glow) {
  const gc = settings.trailColor;
  const withGlow = fn => { ctx.save(); if (glow > 0) { ctx.shadowColor = gc; ctx.shadowBlur = glow; } fn(); ctx.restore(); };
  switch (style) {
    case 'lourde': {           // Fend-Montagne : énorme lame en forme de couperet
      ctx.fillStyle = '#2a1a10'; ctx.fillRect(-14, -1.8, 14, 3.6);
      ctx.fillStyle = '#6a5a3a'; for (let x = -13; x < 0; x += 3) ctx.fillRect(x, -1.8, 1.2, 3.6);
      ctx.fillStyle = '#5a5e66'; circle(-15, 0, 3); ctx.fill();
      ctx.fillStyle = '#3e4248'; ctx.fillRect(-1.5, -10, 4, 20);
      withGlow(() => {
        ctx.fillStyle = steel(0, -6, 0, 6, '#b8bec6', '#40454c');
        ctx.beginPath(); ctx.moveTo(2.5, -5.5); ctx.lineTo(L - 10, -6.5); ctx.lineTo(L, -2); ctx.lineTo(L - 4, 5); ctx.lineTo(2.5, 5); ctx.closePath(); ctx.fill();
      });
      ctx.fillStyle = 'rgba(0,0,0,.35)';
      for (const x of [L * .35, L * .6]) { ctx.beginPath(); ctx.moveTo(x, -6.2); ctx.lineTo(x + 3, -3.5); ctx.lineTo(x + 6, -6.3); ctx.fill(); }   // ébréchures
      ctx.strokeStyle = 'rgba(255,255,255,.5)'; ctx.lineWidth = .9;
      ctx.beginPath(); ctx.moveTo(4, 4.4); ctx.lineTo(L - 4.5, 4.4); ctx.stroke();
      break;
    }
    case 'dagues': {           // une dague (la seconde est dessinée dans l'autre main)
      ctx.fillStyle = '#2a1e18'; ctx.fillRect(-5, -1, 5, 2);
      ctx.fillStyle = '#c9a35a'; ctx.fillRect(-.6, -3.2, 1.6, 6.4); circle(-5.6, 0, 1.3); ctx.fill();
      withGlow(() => {
        ctx.fillStyle = steel(0, -1.5, 0, 1.5, '#f0f3f6', '#7a838c');
        ctx.beginPath(); ctx.moveTo(1, -1.5); ctx.lineTo(L * .8, -1); ctx.lineTo(L, 0); ctx.lineTo(L * .8, 1); ctx.lineTo(1, 1.5); ctx.closePath(); ctx.fill();
      });
      break;
    }
    case 'katana': {
      ctx.fillStyle = '#1a1418'; ctx.fillRect(-9, -1.4, 9, 2.8);
      ctx.fillStyle = '#c9a35a'; for (let x = -8; x < 0; x += 2.4) { ctx.fillRect(x, -.4, 1.1, .8); }
      ctx.fillStyle = '#8a7040'; ellipse(0, 0, 1.3, 3.8); ctx.fill();
      withGlow(() => {
        ctx.fillStyle = steel(0, -2, 0, 2, '#f2f5f8', '#8a939c');
        ctx.beginPath(); ctx.moveTo(1, -1.3);
        ctx.quadraticCurveTo(L * .55, -1.6 - L * .05, L, -L * .1);
        ctx.quadraticCurveTo(L * .55, 1.1 - L * .04, 1, 1.3); ctx.closePath(); ctx.fill();
      });
      ctx.strokeStyle = 'rgba(255,255,255,.75)'; ctx.lineWidth = .7;
      ctx.beginPath(); ctx.moveTo(2, 1); ctx.quadraticCurveTo(L * .55, .9 - L * .04, L - 1, -L * .1 + .4); ctx.stroke();
      break;
    }
    case 'espadon': {
      L *= 1.12;
      ctx.fillStyle = '#8a8f96'; circle(-11, 0, 2.5); ctx.fill();
      ctx.fillStyle = '#2a1a10'; ctx.fillRect(-10, -1.6, 10, 3.2);
      ctx.fillStyle = '#6a6f76'; ctx.fillRect(-1, -9, 3, 18);
      circle(.5, -9.5, 2); ctx.fill(); circle(.5, 9.5, 2); ctx.fill();
      ctx.fillStyle = '#7a8088'; ctx.fillRect(2, -2.2, 5, 4.4);
      withGlow(() => {
        ctx.fillStyle = steel(0, -3, 0, 3, '#d4d8de', '#565c64');
        ctx.beginPath(); ctx.moveTo(7, -3.2); ctx.lineTo(L - 8, -2.8); ctx.lineTo(L, 0); ctx.lineTo(L - 8, 2.8); ctx.lineTo(7, 3.2); ctx.closePath(); ctx.fill();
      });
      ctx.strokeStyle = 'rgba(255,255,255,.5)'; ctx.lineWidth = .8;
      ctx.beginPath(); ctx.moveTo(8, 0); ctx.lineTo(L - 6, 0); ctx.stroke();
      break;
    }
    case 'runique': {
      ctx.fillStyle = '#14141a'; ctx.fillRect(-7, -1.3, 7, 2.6);
      ctx.fillStyle = '#3a3a4a';
      ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(-3, -7); ctx.lineTo(2, -2); ctx.lineTo(2, 2); ctx.lineTo(-3, 7); ctx.closePath(); ctx.fill();
      ctx.strokeStyle = '#6af0ff'; ctx.lineWidth = .7; ctx.stroke();
      withGlow(() => {
        ctx.fillStyle = '#16161e';
        ctx.beginPath(); ctx.moveTo(2, -1.9); ctx.lineTo(L - 6, -1.7); ctx.lineTo(L, 0); ctx.lineTo(L - 6, 1.7); ctx.lineTo(2, 1.9); ctx.closePath(); ctx.fill();
      });
      ctx.save();
      ctx.shadowColor = '#6af0ff'; ctx.shadowBlur = 6;
      ctx.strokeStyle = `rgba(106,240,255,${.7 + .3 * Math.sin(game.time * 4)})`; ctx.lineWidth = .9;
      for (let i = 0; i < 5; i++) {
        const x = 5 + i * (L - 12) / 5, s = i % 2 ? 1 : -1;
        ctx.beginPath(); ctx.moveTo(x, -.8 * s); ctx.lineTo(x + 2, .8 * s); ctx.lineTo(x + 3.2, -.4 * s); ctx.stroke();
      }
      ctx.restore();
      break;
    }
    default: { // épée longue
      ctx.fillStyle = '#c9a35a'; circle(-7.5, 0, 1.9); ctx.fill();
      ctx.fillStyle = '#4a2e1a'; ctx.fillRect(-6.5, -1.2, 6.5, 2.4);
      ctx.fillStyle = '#c9a35a'; ctx.fillRect(-.6, -5.5, 2.2, 11);
      withGlow(() => {
        ctx.fillStyle = steel(0, -2, 0, 2, '#eef2f5', '#7f8891');
        ctx.beginPath(); ctx.moveTo(1.6, -1.8); ctx.lineTo(L - 5, -1.6); ctx.lineTo(L, 0); ctx.lineTo(L - 5, 1.6); ctx.lineTo(1.6, 1.8); ctx.closePath(); ctx.fill();
      });
      ctx.strokeStyle = 'rgba(255,255,255,.55)'; ctx.lineWidth = .7;
      ctx.beginPath(); ctx.moveTo(3, 0); ctx.lineTo(L - 8, 0); ctx.stroke();
    }
  }
}

const swordLen = id => 30 * clamp((WEAPONS[id] || WEAPONS.katana).range / 60, .75, 1.4);

/**
 * Dessine un personnage complet. o = { x, y, face, body, sword, swordAng, cape,
 * alpha, rollK, dead, flash, glow }. Réutilisé par le jeu ET les aperçus des menus.
 */
function drawCharacter(o) {
  const f = o.face, B = BODY_DRAW[o.body] || BODY_DRAW.chevalier;
  ctx.save();
  ctx.translate(o.x, o.y);
  ctx.globalAlpha = o.alpha ?? 1;
  if (o.rollK) { ctx.rotate(f); ctx.scale(1 + .35 * o.rollK, 1 - .3 * o.rollK); ctx.rotate(-f); }
  ctx.rotate(f);
  if (o.dead) ctx.scale(.75, 1.15);
  B.cape(o);
  B.torso(o);
  if (o.swordAng != null) {
    const L = swordLen(o.sword), twin = WEAPONS[o.sword] && WEAPONS[o.sword].twin;
    ctx.save();
    ctx.translate(3, 10);
    ctx.rotate(o.swordAng - f);
    drawSwordModel(o.sword, L, o.glow || 0);
    ctx.restore();
    ctx.fillStyle = '#2a2420'; circle(3, 10, 2.6); ctx.fill();     // main
    if (twin) {                                                      // seconde dague, en miroir
      ctx.save();
      ctx.translate(3, -10);
      ctx.rotate(-(o.swordAng - f));
      drawSwordModel(o.sword, L, o.glow || 0);
      ctx.restore();
      ctx.fillStyle = '#2a2420'; circle(3, -10, 2.6); ctx.fill();
    }
  }
  B.head(o);
  if (o.flash) { ctx.fillStyle = `rgba(255,80,80,${o.flash * 2})`; circle(0, 0, 14); ctx.fill(); }
  ctx.restore();
}

function playerSwordAngle(p) {
  const s = p.state, f = p.face;
  if (s === 'light' || s === 'heavy') {
    const A = curAtk(s);
    if (p.t < A.from) { const k = p.t / A.from; return s === 'heavy' ? lerp(f + .6, f - A.arc - .9, ease(k)) : lerp(f + .6, f - A.arc, k); }
    if (p.t <= A.to) return lerp(f - A.arc, f + A.arc, (p.t - A.from) / (A.to - A.from));
    return lerp(f + A.arc, f + .7, clamp((p.t - A.to) / (A.dur - A.to), 0, 1));
  }
  if (s === 'cast') return f - .8;
  if (s === 'dead') return f + 2.2;
  if (s === 'roll') return f + 1.9;
  if (s === 'drink') return f + 1.2;
  if (s === 'parry') return f - .3;
  return f + .7;
}

function drawPlayer() {
  const p = player, f = p.face;
  ctx.fillStyle = 'rgba(0,0,0,.45)';
  ellipse(p.x, p.y + 6, p.r * 1.2, p.r * .6); ctx.fill();

  let alpha = 1, rollK = 0;
  if (p.state === 'roll') {
    rollK = Math.sin(p.t / P.roll.dur * Math.PI);
    alpha = p.t >= P.roll.ifrom && p.t <= P.roll.ito ? .55 : .85;
  }
  if (p.state === 'dead') alpha = .55;
  if (p.invuln > 0 && p.state !== 'dead' && Math.floor(game.time * 20) % 2) alpha *= .6;
  const attacking = p.state === 'light' || p.state === 'heavy';
  drawCharacter({
    x: p.x, y: p.y, face: f, body: progress.body, sword: progress.weapon,
    swordAng: playerSwordAngle(p), cape: p.cape, alpha, rollK,
    dead: p.state === 'dead', flash: p.flash, glow: attacking ? ATK.glow : ATK.glow * .3,
  });

  if (p.state === 'parry') {
    const win = p.t <= P.parry.window;
    ctx.strokeStyle = win ? 'rgba(255,225,140,.95)' : 'rgba(150,140,120,.6)';
    ctx.lineWidth = win ? 5 : 3;
    ctx.beginPath(); ctx.arc(p.x, p.y, p.r + 9, f - 1, f + 1); ctx.stroke();
  }
  if (p.state === 'drink') {
    ctx.fillStyle = `rgba(127,220,138,${.22 + Math.sin(p.t * 20) * .1})`;
    circle(p.x, p.y, p.r + 9); ctx.fill();
    const hx = p.x + Math.cos(f) * 6 + Math.cos(f - Math.PI / 2) * 9, hy = p.y + Math.sin(f) * 6 + Math.sin(f - Math.PI / 2) * 9;
    ctx.fillStyle = '#7fdc8a'; circle(hx, hy, 3.6); ctx.fill();
  }
  if (p.state === 'cast') {
    const k = clamp(p.t / P.cast.at, 0, 1);
    ctx.fillStyle = `rgba(255,140,60,${p.casted ? .2 : .85})`;
    circle(p.x + p.fx * 20, p.y + p.fy * 20, 3 + k * 7); ctx.fill();
  }
}

// ---------- Traînées d'attaque (style choisi dans le menu Attaque) ----------
function drawSlash(s) {
  const fade = Math.max(.01, ATK.trailFade);
  const alpha = s.active ? 1 : clamp(1 - s.age / fade, 0, 1);
  if (alpha <= 0 || s.prog <= 0) return;
  // Dagues : une main sur deux, la traînée part dans l'autre sens
  let a0 = s.fa - s.arc, a1 = a0 + 2 * s.arc * s.prog;
  if (s.flip) { a0 = s.fa + s.arc; a1 = a0 - 2 * s.arc * s.prog; }
  const lo = Math.min(a0, a1), hi = Math.max(a0, a1);
  const heavy = s.kind === 'heavy', w = ATK.trailWidth * (heavy ? 1.5 : 1), R = s.range * .85;
  const col = hexToRgb(settings.trailColor);
  ctx.save();
  if (ATK.glow > 0) { ctx.shadowColor = settings.trailColor; ctx.shadowBlur = ATK.glow; }
  ctx.lineCap = 'round';
  switch (settings.trailStyle) {
    case 'arc':
      ctx.strokeStyle = `rgba(${col},${.6 * alpha})`; ctx.lineWidth = w;
      ctx.beginPath(); ctx.arc(s.x, s.y, R, lo, hi); ctx.stroke();
      break;
    case 'eclats':
      ctx.setLineDash([Math.max(3, w * .9), Math.max(3, w * .7)]);
      ctx.strokeStyle = `rgba(${col},${.75 * alpha})`; ctx.lineWidth = Math.max(1, w * .45);
      ctx.beginPath(); ctx.arc(s.x, s.y, R, lo, hi); ctx.stroke();
      ctx.setLineDash([]);
      break;
    default: { // croissant : s'épaissit et s'intensifie vers la pointe de la lame
      const N = 18;
      for (let i = 0; i < N; i++) {
        const t0 = i / N, t1 = (i + 1) / N;
        const b0 = lerp(a0, a1, t0), b1 = lerp(a0, a1, t1);
        const th = w * (.25 + 1.1 * t1);
        ctx.fillStyle = `rgba(${col},${alpha * (.08 + .62 * t1)})`;
        ctx.beginPath();
        ctx.arc(s.x, s.y, R + th * .35, b0, b1);
        ctx.arc(s.x, s.y, Math.max(2, R - th * .65), b1, b0, true);
        ctx.closePath(); ctx.fill();
      }
    }
  }
  // Fil lumineux au bord d'attaque
  ctx.strokeStyle = `rgba(255,255,255,${.7 * alpha})`; ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.moveTo(s.x + Math.cos(a1) * (R - w * .6), s.y + Math.sin(a1) * (R - w * .6));
  ctx.lineTo(s.x + Math.cos(a1) * (R + w * .4), s.y + Math.sin(a1) * (R + w * .4));
  ctx.stroke();
  ctx.restore();
}

// ---------- Boss ----------
// Avancement de l'attaque en cours : wind = charge (0..1), strike = frappe (0..1)
function bossPose(b) {
  if (!b.atk) return { wind: 0, strike: 0 };
  if (b.state === 'windup') return { wind: clamp(b.t / windupOf(b), 0, 1), strike: 0 };
  if (b.state === 'active') return { wind: 1, strike: clamp(b.t / moveOf(b).active, 0, 1) };
  if (b.state === 'recovery') return { wind: 0, strike: 1, rec: clamp(b.t / recoveryOf(b), 0, 1) };
  return { wind: 0, strike: 0 };
}
const inMove = (b, ...names) => (b.state === 'windup' || b.state === 'active' || b.state === 'recovery') && names.includes(b.atk);

function bossWeapon(b) {
  const f = b.face, mv = b.atk ? moveOf(b) : null, h = mv && mv.hit;
  let ang = f + .9, d = 40, s = 1;
  if (b.state === 'windup') {
    const k = clamp(b.t / windupOf(b), 0, 1);
    if (b.atk === 'slam') { ang = lerpAngle(f + .9, f, k); d = lerp(40, 4, ease(k)); s = lerp(1, 1.5, k); }
    else if (b.atk === 'sweep') { ang = lerp(f + .9, f - h.arc - .3, ease(k)); d = lerp(40, 64, k); }
    else { ang = f; d = lerp(40, 0, ease(k)); s = lerp(1, 1.5, k); }
  } else if ((b.state === 'active' || b.state === 'recovery') && mv) {
    const rk = b.state === 'active' ? clamp(b.t / mv.active, 0, 1) : 1;
    if (b.atk === 'slam') { ang = f; d = lerp(4, h.range - 18, rk); s = lerp(1.5, 1.1, rk); }
    else if (b.atk === 'sweep') { ang = lerp(f - h.arc, f + h.arc, rk); d = h.range - 22; }
    else { ang = f; d = 0; s = 1.25; }
    if (b.state === 'recovery') {
      const rr = clamp(b.t / recoveryOf(b), 0, 1);
      if (rr > .6) { const m = ease((rr - .6) / .4); ang = lerpAngle(ang, f + .9, m); d = lerp(d, 40, m); s = lerp(s, 1, m); }
    }
  } else if (b.state === 'stagger') { ang = f + 2.4; d = 46; }
  else if (b.state === 'roar') { ang = f; d = 0; s = 1.4; }
  else if (b.state === 'intro') {
    const k = b.introK, ring = game.intro && game.intro.t > 1.9 && game.intro.t < 2.6;
    ang = f + .9 - .9 * k; d = lerp(46, ring ? 0 : 20, k); s = ring ? 1.5 : 1.1;
  }
  return { ang, d, s };
}

function drawChain(x0, y0, x1, y1) {
  const len = Math.hypot(x1 - x0, y1 - y0), a = Math.atan2(y1 - y0, x1 - x0), n = Math.max(3, Math.floor(len / 6));
  for (let i = 0; i <= n; i++) {
    const k = i / n;
    ctx.save(); ctx.translate(lerp(x0, x1, k), lerp(y0, y1, k)); ctx.rotate(a);
    ctx.strokeStyle = i % 2 ? '#1c1916' : '#3e3832'; ctx.lineWidth = 2.2;
    ellipse(0, 0, 3.6, i % 2 ? 1.1 : 2.3); ctx.stroke();
    ctx.restore();
  }
}

// Yeux qui brûlent (repère local du boss)
function bossEyes(x, ys, r, col, ik) {
  ctx.save();
  ctx.globalAlpha *= ik;
  ctx.shadowColor = col; ctx.shadowBlur = 16; ctx.fillStyle = col;
  for (const y of ys) { circle(x, y, r); ctx.fill(); }
  ctx.fillStyle = '#fff6d0';
  for (const y of ys) { circle(x + r * .2, y, r * .4); ctx.fill(); }
  ctx.restore();
}
const bodyScale = (b, ik) => [(.78 + .22 * ik) * (1 + Math.sin(game.time * 2.2) * .03), .78 + .22 * ik];
function introShade(R, ik) { if (ik < 1) { ctx.fillStyle = `rgba(0,0,0,${(1 - ik) * .55})`; circle(0, 0, R * 1.4); ctx.fill(); } }

const BOSS_LOOKS = {
  // ---- Le Veilleur du Glas : chevalier cornu et sa cloche enchaînée ----
  bell(b, pal, ik, flash) {
    const p2 = b.phase >= 2, f = b.face, T = game.time, R = b.r;
    const w = bossWeapon(b);
    let wx = Math.cos(w.ang) * w.d, wy = Math.sin(w.ang) * w.d;
    if ((b.state === 'windup' && b.atk === 'toll') || b.state === 'roar') { wx += rand(-2, 2); wy += rand(-2, 2); }
    ctx.save();
    ctx.rotate(f);
    const [sx0, sy0] = bodyScale(b, ik); ctx.scale(sx0, sy0);
    ctx.fillStyle = pal.cloak;
    ctx.beginPath(); ctx.moveTo(R * .2, R * .95);
    for (let i = 0; i <= 13; i++) {
      const k = i / 13, a = Math.PI * .58 + k * Math.PI * .84;
      const len = R * (1.5 + (i % 2 ? .45 : 0) + Math.sin(T * 3 + i * 1.7) * .09);
      ctx.lineTo(Math.cos(a) * len, Math.sin(a) * len);
    }
    ctx.lineTo(R * .2, -R * .95); ctx.closePath(); ctx.fill();
    ctx.strokeStyle = 'rgba(0,0,0,.6)'; ctx.lineWidth = 1.5; ctx.stroke();
    for (const side of [-1, 1]) {
      const sx = -R * .1, sy = side * R * .78;
      for (let i = 0; i < 3; i++) {
        const a = side * Math.PI / 2 + (i - 1) * .6 - side * .25, dx = Math.cos(a), dy = Math.sin(a);
        ctx.beginPath();
        ctx.moveTo(sx + dx * R * .3 - dy * R * .12, sy + dy * R * .3 + dx * R * .12);
        ctx.lineTo(sx + dx * R * .85, sy + dy * R * .85);
        ctx.lineTo(sx + dx * R * .3 + dy * R * .12, sy + dy * R * .3 - dx * R * .12);
        ctx.closePath(); ctx.fillStyle = '#16131a'; ctx.fill();
      }
      const pg = ctx.createRadialGradient(sx - 3, sy - 3, 1, sx, sy, R * .45);
      pg.addColorStop(0, pal.armorLight); pg.addColorStop(1, pal.armor);
      ctx.fillStyle = flash ? '#fff' : pg; circle(sx, sy, R * .42); ctx.fill();
      ctx.strokeStyle = '#0c0a0e'; ctx.lineWidth = 2; ctx.stroke();
    }
    const tg = ctx.createRadialGradient(R * .2, -R * .2, 2, 0, 0, R);
    tg.addColorStop(0, pal.armorLight); tg.addColorStop(1, pal.armor);
    ctx.fillStyle = flash ? '#fff' : tg; ellipse(0, 0, R * .85, R); ctx.fill();
    ctx.strokeStyle = '#0c0a0e'; ctx.lineWidth = 3; ctx.stroke();
    ctx.strokeStyle = 'rgba(0,0,0,.5)'; ctx.lineWidth = 2;
    for (let i = 0; i < 4; i++) { ctx.beginPath(); ctx.arc(-R * .95, 0, R * (.7 + i * .16), -.55, .55); ctx.stroke(); }
    if (p2) {
      ctx.save(); ctx.shadowColor = '#ff5a1a'; ctx.shadowBlur = 10;
      ctx.strokeStyle = `rgba(255,110,40,${.6 + Math.sin(T * 6) * .25})`; ctx.lineWidth = 2;
      for (const a of [.4, 2.1, 3.9, 5.2]) {
        ctx.beginPath(); ctx.moveTo(Math.cos(a) * 6, Math.sin(a) * 6);
        ctx.lineTo(Math.cos(a + .25) * R * .6, Math.sin(a + .25) * R * .6); ctx.lineTo(Math.cos(a) * R * .85, Math.sin(a) * R * .85); ctx.stroke();
      }
      ctx.restore();
    }
    const hx = R * .45;
    ctx.fillStyle = '#c8bc9c'; ctx.strokeStyle = '#3a3020'; ctx.lineWidth = 1.2;
    for (const s of [-1, 1]) {
      ctx.beginPath(); ctx.moveTo(hx - 2, s * R * .22);
      ctx.bezierCurveTo(hx - R * .15, s * R * .95, hx - R * 1.1, s * R * .9, hx - R * 1.25, s * R * .3);
      ctx.bezierCurveTo(hx - R * .95, s * R * .62, hx - R * .38, s * R * .55, hx - 2, s * R * .06);
      ctx.closePath(); ctx.fill(); ctx.stroke();
    }
    ctx.fillStyle = flash ? '#fff' : '#18151b'; circle(hx, 0, R * .42); ctx.fill();
    ctx.strokeStyle = '#000'; ctx.lineWidth = 2; ctx.stroke();
    bossEyes(hx + R * .28, [-.17 * R, 0, .17 * R], R * .065, p2 ? pal.eyes2 : pal.eyes, ik);
    ctx.fillStyle = '#d8ccb0';
    for (let i = -2; i <= 2; i++) { ctx.beginPath(); ctx.moveTo(hx + R * .36, i * R * .07 - R * .025); ctx.lineTo(hx + R * .5, i * R * .07); ctx.lineTo(hx + R * .36, i * R * .07 + R * .025); ctx.fill(); }
    introShade(R, ik);
    ctx.restore();
    // Chaîne + cloche (repère non tourné)
    const sx = Math.cos(f + .9) * R * .72, sy = Math.sin(f + .9) * R * .72;
    drawChain(sx, sy, wx, wy);
    const br = 20 * w.s;
    const bg = ctx.createRadialGradient(wx - br * .3, wy - br * .3, 2, wx, wy, br);
    bg.addColorStop(0, pal.bell); bg.addColorStop(1, pal.bellDark);
    ctx.fillStyle = bg; circle(wx, wy, br); ctx.fill();
    ctx.strokeStyle = '#120c06'; ctx.lineWidth = 3; ctx.stroke();
    ctx.fillStyle = '#050302'; circle(wx, wy, br * .52); ctx.fill();
    const runeK = b.state === 'windup' ? clamp(b.t / windupOf(b), 0, 1) : b.state === 'intro' ? (game.intro && game.intro.t > 1.6 ? 1 : 0) : p2 ? .35 : 0;
    if (runeK > 0) {
      ctx.save(); ctx.shadowColor = pal.rune; ctx.shadowBlur = 12 * runeK;
      ctx.strokeStyle = pal.rune; ctx.globalAlpha *= runeK; ctx.lineWidth = 1.6;
      ctx.setLineDash([3, 4]); circle(wx, wy, br * .76); ctx.stroke(); ctx.setLineDash([]);
      ctx.restore();
    }
  },

  // ---- La Mère des Vases : sorcière bouffie, cheveux d'algues, bras démesurés ----
  hag(b, pal, ik, flash) {
    const T = game.time, R = b.r, po = bossPose(b), p2 = b.phase >= 2;
    ctx.save(); ctx.rotate(b.face);
    const [sx, sy] = bodyScale(b, ik); ctx.scale(sx, sy);
    // Traîne de vase
    ctx.fillStyle = `rgba(${pal.ooze},.55)`;
    ctx.beginPath(); ctx.moveTo(0, -R * .9);
    for (let i = 0; i <= 10; i++) { const a = -Math.PI / 2 - i / 10 * Math.PI, l = R * (1.25 + .18 * Math.sin(T * 2 + i * 1.3)); ctx.lineTo(Math.cos(a) * l - R * .2, Math.sin(a) * l); }
    ctx.closePath(); ctx.fill();
    // Cheveux d'algues
    for (let i = 0; i < 11; i++) {
      const y0 = (i - 5) * R * .07;
      ctx.strokeStyle = i % 2 ? pal.hair : '#24301a'; ctx.lineWidth = 2.4; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(R * .3, y0);
      ctx.bezierCurveTo(-R * .2, y0 * 2.2 + Math.sin(T * 3 + i) * 4, -R * .8, y0 * 2.6, -R * 1.5, y0 * 3 + Math.sin(T * 2.5 + i * .8) * 6); ctx.stroke();
    }
    // Bras : le fouet s'étire jusqu'à la portée du coup
    const arm = (side, ang, len) => {
      const x0 = R * .1, y0 = side * R * .62, x1 = x0 + Math.cos(ang) * len, y1 = y0 + Math.sin(ang) * len;
      ctx.strokeStyle = pal.skin; ctx.lineWidth = 5; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(x0, y0); ctx.quadraticCurveTo((x0 + x1) / 2 - side * 6, (y0 + y1) / 2 + side * 8, x1, y1); ctx.stroke();
      ctx.strokeStyle = '#1a1a10'; ctx.lineWidth = 1.6;
      for (const c of [-.5, 0, .5]) { ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x1 + Math.cos(ang + c) * 9, y1 + Math.sin(ang + c) * 9); ctx.stroke(); }
    };
    let la = .9, ll = R * .8, ra = -.9, rl = R * .8;
    if (inMove(b, 'lash')) {
      const h = b.def.moves.lash.hit;
      if (b.state === 'windup') { ra = lerp(-.9, -h.arc - 1, po.wind); rl = R * .6; }
      else { ra = lerp(-h.arc, h.arc, po.strike); rl = h.range - R * .2; if (b.state === 'recovery') rl = lerp(rl, R * .8, po.rec); }
    } else if (inMove(b, 'grab')) { la = ra = 0; ll = rl = b.state === 'windup' ? R * .5 : R * 1.4; la = .25; ra = -.25; }
    else if (inMove(b, 'spit', 'bloom')) { la = 1.4; ra = -1.4; ll = rl = R * .9 + po.wind * 8; }
    arm(1, la, ll); arm(-1, ra, rl);
    // Corps
    const g = ctx.createRadialGradient(R * .2, -R * .2, 2, 0, 0, R);
    g.addColorStop(0, pal.bodyLight); g.addColorStop(1, pal.body);
    ctx.fillStyle = flash ? '#fff' : g; ellipse(0, 0, R * .8, R * .88); ctx.fill();
    ctx.strokeStyle = '#0a0e06'; ctx.lineWidth = 2.5; ctx.stroke();
    for (let i = 0; i < 5; i++) { ctx.fillStyle = 'rgba(0,0,0,.3)'; circle(-R * .3 + i * 5, Math.sin(i * 2) * R * .4, 3 + (i % 2) * 2); ctx.fill(); }
    // Tête
    const hx = R * .5;
    ctx.fillStyle = flash ? '#fff' : pal.skin; circle(hx, 0, R * .32); ctx.fill();
    ctx.strokeStyle = '#2a3020'; ctx.lineWidth = 1.5; ctx.stroke();
    ctx.fillStyle = '#100a06'; ellipse(hx + R * .2, 0, R * .05, R * .14 + po.wind * 3); ctx.fill();   // bouche
    bossEyes(hx + R * .12, [-.13 * R, .13 * R], R * .07, p2 ? pal.eyes2 : pal.eyes, ik);
    introShade(R, ik);
    ctx.restore();
  },

  // ---- L'Enclume Vivante : colosse de pierre et de métal, fendu de magma ----
  golem(b, pal, ik, flash) {
    const T = game.time, R = b.r, po = bossPose(b), ph = b.phase;
    ctx.save(); ctx.rotate(b.face);
    const [sx, sy] = bodyScale(b, ik); ctx.scale(sx, sy);
    // Marteau : angle local selon l'attaque (0 = devant)
    let ha = 1.3, hl = R * 1.5, hs = 1;
    if (inMove(b, 'hammer')) { ha = b.state === 'windup' ? lerp(1.3, 2.6, ease(po.wind)) : lerp(2.6, 0, po.strike); hs = 1 + po.wind * .2; }
    else if (inMove(b, 'sweep')) { const h = b.def.moves.sweep.hit; ha = b.state === 'windup' ? lerp(1.3, -h.arc - .3, po.wind) : lerp(-h.arc, h.arc, po.strike); }
    else if (inMove(b, 'quake', 'eruption')) { ha = .2; hl = b.state === 'windup' ? lerp(R * 1.5, R * .4, po.wind) : R * .6; hs = 1 + po.wind * .35; }
    else if (inMove(b, 'charge')) { ha = .5; hl = R * 1.2; }
    if (b.state === 'recovery' && po.rec > .6) ha = lerp(ha, 1.3, (po.rec - .6) / .4);
    const hx0 = R * .1, hy0 = R * .85, hx1 = hx0 + Math.cos(ha) * hl, hy1 = hy0 + Math.sin(ha) * hl * .9;
    ctx.strokeStyle = '#2a1e16'; ctx.lineWidth = 6; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(hx0, hy0); ctx.lineTo(hx1, hy1); ctx.stroke();
    ctx.save(); ctx.translate(hx1, hy1); ctx.rotate(ha); ctx.scale(hs, hs);
    ctx.fillStyle = flash ? '#fff' : pal.metal; ctx.fillRect(-R * .3, -R * .42, R * .6, R * .84);
    ctx.strokeStyle = '#121216'; ctx.lineWidth = 2; ctx.strokeRect(-R * .3, -R * .42, R * .6, R * .84);
    ctx.shadowColor = `rgb(${pal.magma})`; ctx.shadowBlur = 10;
    ctx.strokeStyle = `rgba(${pal.magma},${.5 + po.wind * .5})`; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(-R * .15, 0); ctx.lineTo(0, -R * .2); ctx.lineTo(R * .15, 0); ctx.lineTo(0, R * .2); ctx.closePath(); ctx.stroke();
    ctx.restore();
    // Épaules (rochers)
    for (const s of [-1, 1]) {
      ctx.fillStyle = flash ? '#fff' : pal.stoneLight; circle(-R * .05, s * R * .82, R * .42); ctx.fill();
      ctx.strokeStyle = '#100c0a'; ctx.lineWidth = 2.5; ctx.stroke();
    }
    // Corps massif
    const g = ctx.createRadialGradient(R * .2, -R * .25, 3, 0, 0, R * 1.1);
    g.addColorStop(0, pal.stoneLight); g.addColorStop(1, pal.stone);
    ctx.fillStyle = flash ? '#fff' : g;
    ctx.beginPath(); ctx.moveTo(R * .7, -R * .6); ctx.lineTo(R * .5, R * .75); ctx.lineTo(-R * .7, R * .9); ctx.lineTo(-R * .9, 0); ctx.lineTo(-R * .7, -R * .9); ctx.lineTo(R * .5, -R * .75); ctx.closePath(); ctx.fill();
    ctx.strokeStyle = '#0c0807'; ctx.lineWidth = 3; ctx.stroke();
    // Fissures de magma (plus vives à chaque phase)
    ctx.save();
    ctx.shadowColor = `rgb(${pal.magma})`; ctx.shadowBlur = 8 + ph * 4;
    ctx.strokeStyle = `rgba(${pal.magma},${.35 + ph * .18 + Math.sin(T * 4) * .12})`; ctx.lineWidth = 1.6 + ph * .5; ctx.lineJoin = 'round';
    for (const [a, l] of [[.3, .8], [2.4, .9], [3.6, .7], [5.1, .85]]) {
      ctx.beginPath(); ctx.moveTo(0, 0);
      ctx.lineTo(Math.cos(a) * R * l * .5, Math.sin(a) * R * l * .5 + 4); ctx.lineTo(Math.cos(a + .2) * R * l, Math.sin(a + .2) * R * l); ctx.stroke();
    }
    ctx.restore();
    // Tête : forge béante
    const hx = R * .62;
    ctx.fillStyle = flash ? '#fff' : '#1a1412'; ctx.fillRect(hx - R * .22, -R * .26, R * .44, R * .52);
    ctx.strokeStyle = '#000'; ctx.lineWidth = 2; ctx.strokeRect(hx - R * .22, -R * .26, R * .44, R * .52);
    const mg = ctx.createRadialGradient(hx + R * .1, 0, 1, hx + R * .1, 0, R * .2);
    mg.addColorStop(0, '#fff2c0'); mg.addColorStop(1, `rgba(${pal.magma},${.3 + po.wind * .7})`);
    ctx.fillStyle = mg; ctx.fillRect(hx + R * .02, -R * .1, R * .16, R * .2);
    bossEyes(hx + R * .1, [-.16 * R, .16 * R], R * .05, ph >= 3 ? pal.eyes2 : pal.eyes, ik);
    introShade(R, ik);
    ctx.restore();
  },

  // ---- La Veuve de Givre : duelliste fine, robe de glace, rapière ----
  widow(b, pal, ik, flash) {
    const T = game.time, R = b.r, po = bossPose(b), ph = b.phase;
    ctx.save(); ctx.rotate(b.face);
    const [sx, sy] = bodyScale(b, ik); ctx.scale(sx, sy);
    // Traîne de la robe, ourlet en éclats de glace
    const tg = ctx.createLinearGradient(-R * 2.4, 0, R * .5, 0);
    tg.addColorStop(0, 'rgba(90,128,176,0)'); tg.addColorStop(.5, pal.gown); tg.addColorStop(1, pal.gownLight);
    ctx.fillStyle = tg;
    ctx.beginPath(); ctx.moveTo(R * .3, -R * .7);
    for (let i = 0; i <= 12; i++) { const k = i / 12, y = lerp(-R * 1.2, R * 1.2, k) + Math.sin(T * 3 + i) * 2; ctx.lineTo(-R * (1.8 + (i % 2 ? .5 : 0)) + Math.sin(T * 2 + i) * 3, y); }
    ctx.lineTo(R * .3, R * .7); ctx.closePath(); ctx.fill();
    // Longs cheveux blancs
    for (let i = 0; i < 9; i++) {
      const y0 = (i - 4) * R * .06;
      ctx.strokeStyle = i % 2 ? pal.hair : '#b8c8e0'; ctx.lineWidth = 1.6; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(R * .4, y0); ctx.quadraticCurveTo(-R * .4, y0 * 2 + Math.sin(T * 3 + i) * 3, -R * 1.4, y0 * 2.6 + Math.sin(T * 2 + i) * 5); ctx.stroke();
    }
    // Rapière
    let ra = .8, rl = R * 2.6;
    if (inMove(b, 'slash', 'blink')) { const h = moveOf(b).hit; ra = b.state === 'windup' ? lerp(.8, -h.arc - .4, po.wind) : lerp(-h.arc, h.arc, po.strike); }
    else if (inMove(b, 'thrust')) { ra = b.state === 'windup' ? lerp(.8, .15, po.wind) : 0; rl = R * (b.state === 'windup' ? 2.2 : 3.4); }
    else if (inMove(b, 'shards', 'frost')) { ra = -1.3; rl = R * 2.2; }
    const x0 = R * .2, y0 = R * .55;
    ctx.save(); ctx.translate(x0, y0); ctx.rotate(ra);
    ctx.shadowColor = pal.ice; ctx.shadowBlur = 8 + po.wind * 10;
    ctx.strokeStyle = '#e8f8ff'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(rl, 0); ctx.stroke();
    ctx.shadowBlur = 0;
    ctx.strokeStyle = '#9ab0c8'; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.arc(2, 0, 4, -1.6, 1.6); ctx.stroke();
    ctx.restore();
    // Buste fin
    const g = ctx.createRadialGradient(R * .2, -R * .2, 1, 0, 0, R * .8);
    g.addColorStop(0, pal.gownLight); g.addColorStop(1, pal.gown);
    ctx.fillStyle = flash ? '#fff' : g; ellipse(0, 0, R * .6, R * .75); ctx.fill();
    ctx.strokeStyle = '#0a1220'; ctx.lineWidth = 1.5; ctx.stroke();
    // Tête, voile et couronne de glace
    const hx = R * .45;
    ctx.fillStyle = flash ? '#fff' : '#dfe8f4'; circle(hx, 0, R * .34); ctx.fill();
    ctx.fillStyle = 'rgba(20,30,50,.55)'; ctx.beginPath(); ctx.arc(hx, 0, R * .34, -Math.PI / 2, Math.PI / 2); ctx.fill();
    ctx.fillStyle = pal.ice;
    for (let i = 0; i < 5; i++) {
      const a = Math.PI * .65 + i / 4 * Math.PI * .7, l = R * (.55 + (i % 2) * .2);
      ctx.beginPath(); ctx.moveTo(hx + Math.cos(a - .12) * R * .3, Math.sin(a - .12) * R * .3); ctx.lineTo(hx + Math.cos(a) * l, Math.sin(a) * l); ctx.lineTo(hx + Math.cos(a + .12) * R * .3, Math.sin(a + .12) * R * .3); ctx.fill();
    }
    bossEyes(hx + R * .18, [-.1 * R, .1 * R], R * .055, ph >= 3 ? pal.eyes2 : pal.eyes, ik);
    introShade(R, ik);
    ctx.restore();
  },

  // ---- L'Archonte des Nuées : ailes multiples, halo, lance de lumière ----
  archon(b, pal, ik, flash) {
    const T = game.time, R = b.r, po = bossPose(b), ph = b.phase, fallen = ph >= 4;
    // Halo (non tourné)
    ctx.save();
    ctx.translate(0, -R * .2);
    ctx.rotate(T * (fallen ? 1.6 : .5));
    ctx.shadowColor = fallen ? '#ff3a5a' : pal.halo; ctx.shadowBlur = 14;
    ctx.strokeStyle = fallen ? 'rgba(255,60,90,.85)' : 'rgba(255,232,160,.85)'; ctx.lineWidth = 2.5;
    ctx.setLineDash([10, 5]); circle(0, 0, R * 1.05); ctx.stroke(); ctx.setLineDash([]);
    ctx.restore();
    ctx.save(); ctx.rotate(b.face);
    const [sx, sy] = bodyScale(b, ik); ctx.scale(sx, sy);
    // Ailes : une paire de plus à chaque phase (jusqu'à 3)
    const pairs = Math.min(3, ph), flap = Math.sin(T * 3) * .12 + (inMove(b, 'wingcut') ? (b.state === 'windup' ? -po.wind * .5 : po.strike * .6) : 0);
    for (let w = pairs - 1; w >= 0; w--) {
      for (const s of [-1, 1]) {
        const base = s * (Math.PI / 2 + .35 + w * .42) + s * flap;
        for (let i = 0; i < 6; i++) {
          const a = base + s * i * .13, l = R * (1.5 + w * .25) * (1 - i * .06);
          ctx.fillStyle = fallen ? (i % 2 ? '#3a2030' : '#5a2a40') : (i % 2 ? pal.wing : '#d8d0ee');
          ctx.beginPath(); ctx.moveTo(-R * .1, s * R * .3);
          ctx.quadraticCurveTo(Math.cos(a - s * .15) * l * .6, Math.sin(a - s * .15) * l * .6, Math.cos(a) * l, Math.sin(a) * l);
          ctx.quadraticCurveTo(Math.cos(a + s * .1) * l * .5, Math.sin(a + s * .1) * l * .5, -R * .1, s * R * .3);
          ctx.fill();
        }
      }
    }
    // Lance
    let la = .5, ll = R * 2.4;
    if (inMove(b, 'lance')) { la = b.state === 'windup' ? lerp(.5, .05, po.wind) : 0; ll = R * (b.state === 'windup' ? 2 : 3.6); }
    else if (inMove(b, 'wingcut')) { const h = b.def.moves.wingcut.hit; la = b.state === 'windup' ? lerp(.5, -h.arc * .6, po.wind) : lerp(-h.arc * .6, h.arc * .6, po.strike); }
    else if (inMove(b, 'storm', 'judgement', 'feathers')) { la = -1.5; ll = R * 2; }
    ctx.save(); ctx.translate(R * .15, R * .55); ctx.rotate(la);
    ctx.strokeStyle = '#c8a860'; ctx.lineWidth = 2.5; ctx.beginPath(); ctx.moveTo(-R * .6, 0); ctx.lineTo(ll, 0); ctx.stroke();
    ctx.shadowColor = fallen ? '#ff3a5a' : '#fff4c0'; ctx.shadowBlur = 12;
    ctx.fillStyle = fallen ? '#ff8aa0' : '#fffbe8';
    ctx.beginPath(); ctx.moveTo(ll + 12, 0); ctx.lineTo(ll - 2, -4); ctx.lineTo(ll, 0); ctx.lineTo(ll - 2, 4); ctx.closePath(); ctx.fill();
    ctx.restore();
    // Robe et cuirasse
    ctx.fillStyle = flash ? '#fff' : fallen ? '#4a3a4a' : pal.robe; ellipse(-R * .1, 0, R * .85, R * .8); ctx.fill();
    const g = ctx.createRadialGradient(R * .2, -R * .2, 1, 0, 0, R * .7);
    g.addColorStop(0, pal.armorLight); g.addColorStop(1, fallen ? '#6a4a3a' : pal.armor);
    ctx.fillStyle = flash ? '#fff' : g; ellipse(R * .05, 0, R * .55, R * .62); ctx.fill();
    ctx.strokeStyle = 'rgba(80,60,20,.7)'; ctx.lineWidth = 1.5; ctx.stroke();
    // Masque sans visage, une seule fente lumineuse
    const hx = R * .5;
    ctx.fillStyle = flash ? '#fff' : '#f4ecd8'; circle(hx, 0, R * .3); ctx.fill();
    ctx.strokeStyle = '#a08850'; ctx.lineWidth = 1.2; ctx.stroke();
    ctx.save(); ctx.globalAlpha *= ik;
    ctx.shadowColor = fallen ? pal.eyes2 : pal.eyes; ctx.shadowBlur = 14;
    ctx.fillStyle = fallen ? pal.eyes2 : pal.eyes; ctx.fillRect(hx + R * .14, -R * .2, R * .06, R * .4);
    ctx.restore();
    introShade(R, ik);
    ctx.restore();
  },
};

function drawBoss() {
  const b = boss;
  if (!b || (b.state === 'dead' && b.t > 2.5)) return;
  const T = game.time, R = b.r, pal = b.def.pal;
  const fade = b.state === 'dead' ? Math.max(0, 1 - b.t / 2.5) : 1;
  const vis = fade * (1 - b.hidden) * clamp(1 - (b.z - 160) / 120, 0, 1);
  const ik = b.introK ?? 1;

  // Ombre (elle reste visible quand le boss est sous la vase ou dans le ciel)
  const sh = 1 - Math.min(b.z / 300, .6);
  ctx.fillStyle = `rgba(0,0,0,${.55 * fade})`;
  ellipse(b.x, b.y + 10, R * 1.5 * sh, R * .75 * sh); ctx.fill();
  if (b.hidden > .1) {
    for (let i = 0; i < 3; i++) {
      const k = (T * 1.5 + i / 3) % 1;
      ctx.strokeStyle = `rgba(${pal.ooze || '120,140,80'},${.6 * (1 - k)})`; ctx.lineWidth = 2;
      ellipse(b.x, b.y, R * (.4 + k * 1.2), R * (.25 + k * .7)); ctx.stroke();
    }
  }
  if (vis > .01) {
    ctx.save();
    ctx.globalAlpha = vis;
    ctx.translate(b.x, b.y - b.z);
    const aura = b.id === 'archonte' && b.phase >= 4 ? '255,60,90' : pal.aura;
    const ar = R * (2.4 + Math.sin(T * 3) * .15 + (b.phase - 1) * .25);
    const ag = ctx.createRadialGradient(0, 0, R * .5, 0, 0, ar);
    ag.addColorStop(0, `rgba(${aura},${.5 * ik})`); ag.addColorStop(1, `rgba(${aura},0)`);
    ctx.fillStyle = ag; circle(0, 0, ar); ctx.fill();
    BOSS_LOOKS[b.def.look](b, pal, ik, b.flash > 0);
    // Éclat au début d'une attaque : doré = parable, rouge = imparable
    if (b.glint > 0 && b.atk) {
      const g = b.glint / .25, L = 26 * g, gx = Math.cos(b.face) * R * .9, gy = Math.sin(b.face) * R * .9;
      ctx.strokeStyle = moveOf(b).parry ? `rgba(255,236,170,${g})` : `rgba(255,60,50,${g})`; ctx.lineWidth = 2.2;
      ctx.beginPath(); ctx.moveTo(gx - L, gy); ctx.lineTo(gx + L, gy); ctx.moveTo(gx, gy - L); ctx.lineTo(gx, gy + L); ctx.stroke();
    }
    ctx.restore();
  }

  // Étourdi / riposte possible
  if (b.state === 'stagger') {
    ctx.save(); ctx.translate(b.x, b.y - R - 28);
    if (b.critable) {
      const pulse = 1 + Math.sin(T * 14) * .15;
      ctx.scale(pulse, pulse);
      ctx.fillStyle = '#ff3a2a';
      ctx.beginPath(); ctx.moveTo(0, -10); ctx.lineTo(8, 0); ctx.lineTo(0, 10); ctx.lineTo(-8, 0); ctx.closePath(); ctx.fill();
    } else {
      ctx.fillStyle = '#c9a35a';
      for (let i = 0; i < 3; i++) { const a = T * 5 + i * 2.09; circle(Math.cos(a) * 16, Math.sin(a) * 6, 3); ctx.fill(); }
    }
    ctx.restore();
  }
}

// ---------- Mannequin d'entraînement ----------
function drawDummy(d) {
  const T = game.time, wob = d.wobble * Math.sin(T * 22) * .5;
  ctx.fillStyle = 'rgba(0,0,0,.45)'; ellipse(d.x, d.y + 8, 22, 10); ctx.fill();
  ctx.save();
  ctx.translate(d.x, d.y);
  ctx.fillStyle = '#3a2a1a'; ctx.fillRect(-16, 4, 32, 5); ctx.fillRect(-2.5, -6, 5, 20);    // socle
  ctx.translate(Math.cos(d.wobDir) * d.wobble * 5, Math.sin(d.wobDir) * d.wobble * 5);
  ctx.rotate(wob * .35);
  ctx.fillStyle = '#5a4026'; ctx.fillRect(-26, -3, 52, 6);                                  // traverse (bras)
  ctx.fillStyle = '#c9a86a'; for (const s of [-1, 1]) { circle(s * 27, 0, 3.4); ctx.fill(); }
  const g = ctx.createRadialGradient(-4, -4, 2, 0, 0, d.r);
  g.addColorStop(0, '#cdb07a'); g.addColorStop(1, '#86693c');
  ctx.fillStyle = d.flash > 0 ? '#fff' : g; circle(0, 0, d.r); ctx.fill();
  ctx.strokeStyle = '#4a3620'; ctx.lineWidth = 1.5; ctx.stroke();
  ctx.strokeStyle = 'rgba(70,50,25,.7)'; ctx.lineWidth = 1;
  ctx.setLineDash([2, 2]); ctx.beginPath(); ctx.moveTo(-d.r + 3, -3); ctx.lineTo(d.r - 3, -3); ctx.stroke(); ctx.setLineDash([]);
  ctx.strokeStyle = '#9a2a20'; ctx.lineWidth = 2; circle(0, 8, 4.5); ctx.stroke();               // cible peinte
  ctx.fillStyle = '#9a2a20'; circle(0, 8, 1.4); ctx.fill();
  ctx.fillStyle = '#b89a62'; circle(0, -3, 7.5); ctx.fill();                                     // tête
  ctx.strokeStyle = '#4a3620'; ctx.lineWidth = 1.2; ctx.stroke();
  ctx.strokeStyle = '#3a2814'; ctx.lineWidth = 1.2;
  for (const ex of [-2.6, 2.6]) { ctx.beginPath(); ctx.moveTo(ex - 1.3, -1.3); ctx.lineTo(ex + 1.3, 1.3); ctx.moveTo(ex + 1.3, -1.3); ctx.lineTo(ex - 1.3, 1.3); ctx.stroke(); }
  ctx.restore();
}

// Total des dégâts au-dessus du mannequin (disparaît après 2 s sans coup)
function drawDummyTotal(d) {
  if (d.acc <= 0) return;
  const a = clamp(d.accT / .35, 0, 1);
  ctx.save();
  ctx.globalAlpha = a;
  ctx.textAlign = 'center';
  ctx.font = `10px ${SERIF}`; ctx.fillStyle = '#b8ad96';
  ctx.fillText('DÉGÂTS CUMULÉS', d.x, d.y - 58);
  ctx.font = `bold 22px ${SERIF}`;
  ctx.fillStyle = '#000'; ctx.fillText(d.acc, d.x + 1, d.y - 37);
  ctx.fillStyle = '#f2d488'; ctx.fillText(d.acc, d.x, d.y - 38);
  ctx.restore();
}

// ---------- Effets de combat ----------
function drawTelegraphs() {
  const b = boss;
  if (!b || !b.atk) return;
  const show = (settings.telegraphs && b.state === 'windup') || (settings.hitboxes && (b.state === 'windup' || b.state === 'active'));
  if (!show) return;
  const mv = moveOf(b), h = mv.hit;
  const k = b.state === 'windup' ? clamp(b.t / windupOf(b), 0, 1) : 1;
  const a = .04 + .16 * k;
  ctx.save();
  ctx.fillStyle = `rgba(200,40,30,${a})`;
  ctx.strokeStyle = `rgba(255,90,60,${Math.min(1, a * 2.5)})`;
  ctx.lineWidth = 2;
  if (mv.tele === 'rings') {
    ctx.save();
    ctx.strokeStyle = `rgba(224,176,96,${.1 + .3 * k})`;
    for (let i = 0; i < 3; i++) { circle(b.x, b.y, b.r + 12 + i * 14 + Math.sin(game.time * 20) * 3); ctx.stroke(); }
    ctx.restore();
  }
  if (h) {
    if (mv.dash) {                                   // trajectoire de la ruée
      const reach = h.range || h.radius, w = h.width || h.radius;
      ctx.translate(b.x, b.y); ctx.rotate(b.face);
      ctx.fillRect(0, -w, mv.dash * mv.active + reach, w * 2);
    } else if (h.type === 'line') { ctx.translate(b.x, b.y); ctx.rotate(b.face); ctx.fillRect(0, -h.width, h.range, h.width * 2); }
    else if (h.type === 'cone') { sector(b.x, b.y, h.range, b.face - h.arc, b.face + h.arc); ctx.fill(); }
    else if (h.type === 'circle') {
      const c = b.target || b;
      circle(c.x, c.y, h.radius); ctx.fill();
      circle(c.x, c.y, h.radius * (2 - k)); ctx.stroke();
    }
  }
  ctx.restore();
}

function lightningBolt(x, y, a) {
  ctx.save();
  ctx.globalAlpha = a;
  ctx.shadowColor = '#c8c8ff'; ctx.shadowBlur = 18;
  ctx.strokeStyle = '#f4f4ff'; ctx.lineWidth = 3; ctx.lineJoin = 'round';
  ctx.beginPath(); ctx.moveTo(x + rand(-20, 20), y - 320);
  for (let i = 1; i <= 7; i++) ctx.lineTo(x + (i < 7 ? rand(-16, 16) : 0), y - 320 + i * 320 / 7);
  ctx.stroke();
  ctx.restore();
}

function drawHazards() {
  const T = game.time;
  // Flaques d'abord (au sol)
  for (const h of hazards) {
    if (h.type !== 'pool') continue;
    const a = Math.min(1, h.life / .5, (h.max - h.life) / .3);
    const g = ctx.createRadialGradient(h.x, h.y, 1, h.x, h.y, h.r);
    g.addColorStop(0, `rgba(${h.color},${.75 * a})`); g.addColorStop(.7, `rgba(${h.color},${.45 * a})`); g.addColorStop(1, `rgba(${h.color},0)`);
    ctx.fillStyle = g; ellipse(h.x, h.y, h.r * (1 + Math.sin(T * 3 + h.x) * .04), h.r * .85); ctx.fill();
  }
  for (const h of hazards) {
    if (h.type === 'ring') {
      if (h.delay > 0) continue;
      const fade = 1 - h.r / h.maxR;
      ctx.strokeStyle = h.visual ? `rgba(255,90,40,${fade * .7})` : `rgba(230,185,100,${.25 + fade * .6})`;
      ctx.lineWidth = h.thick * (h.visual ? 1 : .8);
      circle(h.x, h.y, h.r); ctx.stroke();
      if (!h.visual) { ctx.strokeStyle = `rgba(255,230,170,${fade * .5})`; ctx.lineWidth = 2; circle(h.x, h.y, h.r); ctx.stroke(); }
    } else if (h.type === 'zone') {
      if (!h.struck) {
        const k = clamp(h.t / h.delay, 0, 1);
        ctx.fillStyle = `rgba(${h.color},${.06 + .12 * k})`; circle(h.x, h.y, h.r); ctx.fill();
        ctx.strokeStyle = `rgba(${h.color},${.35 + .4 * k})`; ctx.lineWidth = 1.5; circle(h.x, h.y, h.r); ctx.stroke();
        ctx.fillStyle = `rgba(${h.color},.22)`; circle(h.x, h.y, h.r * k); ctx.fill();
      } else {
        const e = clamp((h.t - h.delay) / .4, 0, 1);
        if (h.lightning && e < .5) lightningBolt(h.x, h.y, 1 - e * 2);
        if (h.spike) {                               // pics de glace qui jaillissent
          ctx.fillStyle = `rgba(200,240,255,${1 - e})`;
          for (let i = 0; i < 5; i++) {
            const a = i / 5 * Math.PI * 2 + h.x, r = h.r * .6;
            ctx.beginPath(); ctx.moveTo(h.x + Math.cos(a) * r - 4, h.y + Math.sin(a) * r); ctx.lineTo(h.x + Math.cos(a) * r, h.y + Math.sin(a) * r - 18 * (1 - e * .5)); ctx.lineTo(h.x + Math.cos(a) * r + 4, h.y + Math.sin(a) * r); ctx.fill();
          }
        }
        ctx.fillStyle = `rgba(${h.color},${.6 * (1 - e)})`; circle(h.x, h.y, h.r * (1 + e * .3)); ctx.fill();
      }
    } else if (h.type === 'shot') {
      if (h.delay > 0) continue;
      ctx.save(); ctx.translate(h.x, h.y); ctx.rotate(h.a);
      ctx.shadowColor = h.color; ctx.shadowBlur = 10; ctx.fillStyle = h.color;
      if (h.shard) { ctx.beginPath(); ctx.moveTo(10, 0); ctx.lineTo(0, -3.5); ctx.lineTo(-8, 0); ctx.lineTo(0, 3.5); ctx.closePath(); ctx.fill(); }
      else if (h.feather) { ellipse(0, 0, 9, 2.6); ctx.fill(); ctx.strokeStyle = '#c8a860'; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(-9, 0); ctx.lineTo(9, 0); ctx.stroke(); }
      else { circle(0, 0, h.r); ctx.fill(); ctx.fillStyle = 'rgba(255,255,255,.4)'; circle(-2, -2, h.r * .35); ctx.fill(); }
      ctx.restore();
    } else if (h.type === 'beam') {
      const on = h.t > .45, x1 = h.x + Math.cos(h.ang) * h.len, y1 = h.y + Math.sin(h.ang) * h.len;
      ctx.save(); ctx.lineCap = 'round';
      if (!on) { ctx.strokeStyle = `rgba(255,120,140,${.3 + .3 * Math.sin(T * 30)})`; ctx.lineWidth = 2; ctx.setLineDash([8, 6]); }
      else { ctx.shadowColor = '#ff6a8a'; ctx.shadowBlur = 20; ctx.strokeStyle = 'rgba(255,90,120,.55)'; ctx.lineWidth = h.w; }
      ctx.beginPath(); ctx.moveTo(h.x, h.y); ctx.lineTo(x1, y1); ctx.stroke();
      if (on) { ctx.strokeStyle = 'rgba(255,245,250,.95)'; ctx.lineWidth = h.w * .3; ctx.beginPath(); ctx.moveTo(h.x, h.y); ctx.lineTo(x1, y1); ctx.stroke(); }
      ctx.restore();
    }
  }
}

function drawDecals() {
  for (const d of decals) {
    ctx.save(); ctx.globalAlpha = Math.min(1, d.life) * .6;
    ctx.strokeStyle = '#0d0c0b'; ctx.lineWidth = 3;
    for (let i = 0; i < 7; i++) {
      const a = i / 7 * Math.PI * 2 + d.size;
      ctx.beginPath(); ctx.moveTo(d.x, d.y);
      ctx.lineTo(d.x + Math.cos(a) * d.size, d.y + Math.sin(a) * d.size);
      ctx.lineTo(d.x + Math.cos(a + .3) * d.size * 1.4, d.y + Math.sin(a + .3) * d.size * 1.4);
      ctx.stroke();
    }
    ctx.restore();
  }
}

function drawProjectiles() {
  for (const f of projectiles) {
    const g = ctx.createRadialGradient(f.x, f.y, 1, f.x, f.y, f.r * 2.2);
    g.addColorStop(0, '#fff2c0'); g.addColorStop(.4, '#ff8a3a'); g.addColorStop(1, 'rgba(255,80,20,0)');
    ctx.fillStyle = g; circle(f.x, f.y, f.r * 2.2); ctx.fill();
  }
}

function drawParticles() {
  for (const q of particles) {
    ctx.globalAlpha = clamp(q.life / q.max, 0, 1);
    ctx.fillStyle = q.color;
    ctx.fillRect(q.x - q.size / 2, q.y - q.size / 2, q.size, q.size);
  }
  ctx.globalAlpha = 1;
}

function drawTexts() {
  ctx.textAlign = 'center';
  for (const t of texts) {
    ctx.globalAlpha = clamp(t.life * 1.5, 0, 1);
    ctx.font = `bold ${t.size}px ${SERIF}`;
    ctx.fillStyle = '#000'; ctx.fillText(t.txt, t.x + 1, t.y + 1);
    ctx.fillStyle = t.color; ctx.fillText(t.txt, t.x, t.y);
  }
  ctx.globalAlpha = 1;
}

// Bulle "Entrée : Téléporteur" au-dessus d'un objet
function drawPrompt() {
  const pr = game.prompt;
  if (!pr) return;
  ctx.save();
  ctx.font = `13px ${SERIF}`;
  const tw = ctx.measureText(pr.label).width;
  ctx.font = 'bold 11px Consolas, monospace';
  const kn = keyName(KB.interact), kw = pr.action ? ctx.measureText(kn).width + 12 : 0;
  const w = tw + kw + (pr.action ? 26 : 18), x = pr.x - w / 2, y = pr.y - 14;
  ctx.fillStyle = 'rgba(10,8,12,.85)'; ctx.fillRect(x, y, w, 28);
  ctx.strokeStyle = 'rgba(201,163,90,.6)'; ctx.lineWidth = 1; ctx.strokeRect(x + .5, y + .5, w - 1, 27);
  let cx = x + 9;
  if (pr.action) cx += keycap(cx, y + 5, kn) + 8;
  ctx.textAlign = 'left'; ctx.font = `13px ${SERIF}`; ctx.fillStyle = '#e6dcc4';
  ctx.fillText(pr.label, cx, y + 18);
  ctx.restore();
}

function drawDebug() {
  if (!settings.hitboxes) return;
  const p = player;
  ctx.save();
  ctx.strokeStyle = '#3cf'; ctx.lineWidth = 1;
  circle(p.x, p.y, p.r); ctx.stroke();
  for (const t of meleeTargets()) { circle(t.x, t.y, t.r); ctx.stroke(); }
  if (p.state === 'light' || p.state === 'heavy') {
    const A = curAtk(p.state);
    ctx.strokeStyle = p.t >= A.from && p.t <= A.to ? '#0f0' : 'rgba(0,255,0,.3)';
    sector(p.x, p.y, A.range + 16, p.face - A.arc, p.face + A.arc); ctx.stroke();
  }
  ctx.fillStyle = '#3cf'; ctx.font = '12px Consolas, monospace'; ctx.textAlign = 'left';
  if (boss) ctx.fillText(`boss: ${boss.state}${boss.atk ? ' / ' + boss.atk : ''}  t=${boss.t.toFixed(2)}  posture=${boss.poise.toFixed(0)}  phase=${boss.phase}`, 20, VH - 70);
  ctx.fillText(`joueur: ${p.state}  t=${p.t.toFixed(2)}  angle=${p.face.toFixed(2)}  buffer=${p.buffer ?? '-'}`, 20, VH - 56);
  ctx.restore();
}
