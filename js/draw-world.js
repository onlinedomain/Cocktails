'use strict';
/* =====================================================================
   DÉCOR : sol et murs pré-dessinés (1 fois par salle), puis éléments
   animés (torches, failles, vase, lave, vent, grilles, feu, autels...)
   ===================================================================== */

const roomCv = document.createElement('canvas');
let roomDecor = { veins: [], candles: [], torches: [] };

function buildRoomCanvas() {
  if (!game.room || (game.room.type === 'lobby' && !game.shape)) return;
  const q = VIEW.s * DPR;          // résolution réelle de l'écran : le décor reste net
  roomCv.width = Math.ceil(VW * q); roomCv.height = Math.ceil(VH * q);
  const c = roomCv.getContext('2d');
  c.setTransform(q, 0, 0, q, 0, 0);
  const th = THEMES[game.room.theme];
  const rnd = seeded(97 + game.room.name.length * 1013 + (game.room.seed || 0) * 31);   // même salle => même décor
  roomDecor = { veins: [], candles: [], torches: [] };
  if (game.room.type === 'arena') paintArena(c, th, rnd); else paintLobby(c, th, rnd);
}

// ---------- Éléments de décor (dessinés sur le canvas pré-rendu) ----------
function paintBone(c, x, y, a, len) {
  c.save(); c.translate(x, y); c.rotate(a);
  c.strokeStyle = 'rgba(205,195,170,.75)'; c.lineWidth = 2.2; c.lineCap = 'round';
  c.beginPath(); c.moveTo(-len / 2, 0); c.lineTo(len / 2, 0); c.stroke();
  c.fillStyle = 'rgba(215,205,180,.8)';
  for (const s of [-1, 1]) for (const o of [-1.6, 1.6]) { c.beginPath(); c.arc(s * len / 2, o, 1.9, 0, Math.PI * 2); c.fill(); }
  c.restore();
}

function paintSkull(c, x, y, s, a) {
  c.save(); c.translate(x, y); c.rotate(a); c.scale(s, s);
  c.fillStyle = '#cbbfa4';
  c.beginPath(); c.ellipse(0, 0, 6, 5.2, 0, 0, Math.PI * 2); c.fill();
  c.fillRect(-3.4, 3, 6.8, 3.4);
  c.fillStyle = '#160e0c';
  for (const ex of [-2.2, 2.2]) { c.beginPath(); c.arc(ex, .2, 1.6, 0, Math.PI * 2); c.fill(); }
  c.fillRect(-.6, 2.1, 1.2, 1.3);
  for (let i = -2; i <= 2; i++) c.fillRect(i * 1.3 - .25, 4.6, .5, 1.6);
  c.restore();
}

function paintBlood(c, x, y, s, rnd) {
  c.fillStyle = 'rgba(85,6,6,.55)';
  for (let i = 0; i < 5; i++) {
    c.beginPath();
    c.ellipse(x + (rnd() - .5) * 14 * s, y + (rnd() - .5) * 10 * s, (4 + rnd() * 8) * s, (3 + rnd() * 6) * s, rnd() * 3, 0, Math.PI * 2);
    c.fill();
  }
  c.fillStyle = 'rgba(70,4,4,.6)';
  for (let i = 0; i < 8; i++) {
    const a = rnd() * 6.28, r = (12 + rnd() * 14) * s;
    c.beginPath(); c.arc(x + Math.cos(a) * r, y + Math.sin(a) * r, .8 + rnd() * 1.6, 0, Math.PI * 2); c.fill();
  }
}

function makeVein(x, y, rnd) {
  const pts = [{ x, y }];
  let a = rnd() * 6.28;
  const n = 5 + Math.floor(rnd() * 5);
  for (let i = 0; i < n; i++) {
    a += (rnd() - .5) * 1.2;
    const L = 10 + rnd() * 16;
    x += Math.cos(a) * L; y += Math.sin(a) * L;
    pts.push({ x, y });
  }
  return pts;
}

function strokePath(c, pts) {
  c.beginPath(); c.moveTo(pts[0].x, pts[0].y);
  for (let i = 1; i < pts.length; i++) c.lineTo(pts[i].x, pts[i].y);
  c.stroke();
}

function paintChain(c, x0, y0, x1, y1) {
  const len = Math.hypot(x1 - x0, y1 - y0), a = Math.atan2(y1 - y0, x1 - x0), n = Math.max(2, Math.floor(len / 6));
  for (let i = 0; i <= n; i++) {
    const k = i / n;
    c.save(); c.translate(lerp(x0, x1, k), lerp(y0, y1, k)); c.rotate(a);
    c.strokeStyle = i % 2 ? '#2c2824' : '#3e3832'; c.lineWidth = 1.6;
    c.beginPath(); c.ellipse(0, 0, 3.4, i % 2 ? 1 : 2, 0, 0, Math.PI * 2); c.stroke();
    c.restore();
  }
}

function paintGrain(c, rnd, n, posFn) {
  for (let i = 0; i < n; i++) {
    const p = posFn();
    c.fillStyle = rnd() < .5 ? 'rgba(255,255,255,.035)' : 'rgba(0,0,0,.2)';
    c.fillRect(p.x, p.y, 2, 2);
  }
}

// Rocher irrégulier (murs naturels)
function paintRock(c, x, y, r, rnd, col, light) {
  c.beginPath();
  const n = 7;
  for (let i = 0; i < n; i++) {
    const a = i / n * Math.PI * 2, rr = r * (.75 + rnd() * .4);
    c[i ? 'lineTo' : 'moveTo'](x + Math.cos(a) * rr, y + Math.sin(a) * rr * .85);
  }
  c.closePath();
  c.fillStyle = col; c.fill();
  c.strokeStyle = 'rgba(0,0,0,.55)'; c.lineWidth = 1.2; c.stroke();
  c.fillStyle = light; c.beginPath(); c.ellipse(x - r * .25, y - r * .3, r * .35, r * .2, -.4, 0, Math.PI * 2); c.fill();
}

// Os, crânes, sang et failles, selon le thème
function scatterDecor(c, th, rnd, posFn) {
  for (let i = 0; i < th.blood; i++) { const p = posFn(); paintBlood(c, p.x, p.y, .8 + rnd() * 1.2, rnd); }
  for (let i = 0; i < th.veins; i++) {
    const p = posFn(), v = makeVein(p.x, p.y, rnd);
    c.strokeStyle = '#0a0404'; c.lineWidth = 3.5; c.lineCap = 'round'; strokePath(c, v);
    roomDecor.veins.push(v);
  }
  for (let i = 0; i < th.bones; i++) { const p = posFn(); paintBone(c, p.x, p.y, rnd() * 6.28, 9 + rnd() * 9); }
  for (let i = 0; i < th.skulls; i++) { const p = posFn(); paintSkull(c, p.x, p.y, .9 + rnd() * .5, rnd() * 6.28); }
}

// ---------- Arènes ----------
function paintArena(c, th, rnd) {
  if (th.style === 'sky') return paintSkyArena(c, th, rnd);
  const style = th.style || 'stone';
  c.fillStyle = th.bg; c.fillRect(0, 0, VW, VH);
  const inArena = () => { const a = rnd() * 6.28, r = Math.sqrt(rnd()) * (ARENA.r - 22); return { x: ARENA.x + Math.cos(a) * r, y: ARENA.y + Math.sin(a) * r }; };

  // Piliers (souches mortes dans le marais, stalagmites de glace sur le lac)
  for (let i = 0; i < 8; i++) {
    const a = i / 8 * Math.PI * 2 + Math.PI / 8;
    const x = ARENA.x + Math.cos(a) * (ARENA.r + 48), y = ARENA.y + Math.sin(a) * (ARENA.r + 48);
    if (style === 'swamp') {
      c.fillStyle = '#1a140c'; c.beginPath(); c.arc(x, y, 22, 0, Math.PI * 2); c.fill();
      c.strokeStyle = '#2a2014'; c.lineWidth = 3;
      for (let k = 0; k < 5; k++) { const ra = rnd() * 6.28; c.beginPath(); c.moveTo(x, y); c.quadraticCurveTo(x + Math.cos(ra) * 20, y + Math.sin(ra) * 20, x + Math.cos(ra + .4) * 36, y + Math.sin(ra + .4) * 36); c.stroke(); }
      c.fillStyle = '#2e2416'; c.beginPath(); c.arc(x, y, 14, 0, Math.PI * 2); c.fill();
      for (let k = 1; k < 4; k++) { c.strokeStyle = 'rgba(0,0,0,.35)'; c.lineWidth = 1; c.beginPath(); c.arc(x, y, k * 4, 0, Math.PI * 2); c.stroke(); }
    } else if (style === 'ice') {
      c.fillStyle = '#7aa0c8';
      c.beginPath(); c.moveTo(x, y - 26); c.lineTo(x + 18, y + 4); c.lineTo(x + 6, y + 20); c.lineTo(x - 14, y + 16); c.lineTo(x - 20, y - 4); c.closePath(); c.fill();
      c.fillStyle = 'rgba(230,245,255,.6)'; c.beginPath(); c.moveTo(x, y - 24); c.lineTo(x + 6, y); c.lineTo(x - 8, y - 2); c.closePath(); c.fill();
    } else {
      c.fillStyle = th.wall; c.fillRect(x - 21, y - 21, 42, 42);
      c.fillStyle = th.wallLight; c.fillRect(x - 15, y - 15, 30, 30);
      c.strokeStyle = 'rgba(0,0,0,.5)'; c.lineWidth = 1; c.strokeRect(x - 15.5, y - 15.5, 31, 31);
    }
    roomDecor.torches.push({ x, y });
    if (th.chains) for (const k of [-1, 1]) {
      const sx = x - Math.cos(a) * 20 + Math.cos(a + Math.PI / 2) * k * 10, sy = y - Math.sin(a) * 20 + Math.sin(a + Math.PI / 2) * k * 10;
      paintChain(c, sx, sy, sx - Math.cos(a) * (22 + rnd() * 14), sy - Math.sin(a) * (22 + rnd() * 14));
    }
  }
  // Sol
  const g = c.createRadialGradient(ARENA.x, ARENA.y, 20, ARENA.x, ARENA.y, ARENA.r);
  g.addColorStop(0, th.floorIn); g.addColorStop(1, th.floorOut);
  c.fillStyle = g; c.beginPath(); c.arc(ARENA.x, ARENA.y, ARENA.r, 0, Math.PI * 2); c.fill();
  // Dalles
  c.strokeStyle = th.line; c.lineWidth = 2;
  let ring = 0;
  for (let r = 50; r < ARENA.r; r += 48, ring++) {
    c.beginPath(); c.arc(ARENA.x, ARENA.y, r, 0, Math.PI * 2); c.stroke();
    const n = 8 + ring * 4, off = ring % 2 ? .5 : 0;
    for (let i = 0; i < n; i++) {
      const a = (i + off) / n * Math.PI * 2, r2 = Math.min(r + 48, ARENA.r);
      c.beginPath();
      c.moveTo(ARENA.x + Math.cos(a) * r, ARENA.y + Math.sin(a) * r);
      c.lineTo(ARENA.x + Math.cos(a) * r2, ARENA.y + Math.sin(a) * r2);
      c.stroke();
    }
  }
  paintGrain(c, rnd, 1000, inArena);

  if (style === 'swamp') {                         // mousse et eau croupie entre les dalles
    for (let i = 0; i < 40; i++) {
      const p = inArena();
      c.fillStyle = `rgba(${rnd() < .5 ? '40,60,25' : '20,30,14'},${.25 + rnd() * .3})`;
      c.beginPath(); c.ellipse(p.x, p.y, 10 + rnd() * 26, 6 + rnd() * 16, rnd() * 3, 0, Math.PI * 2); c.fill();
    }
  }
  if (style === 'ice') {                           // fissures blanches dans la glace
    c.strokeStyle = 'rgba(225,240,255,.35)'; c.lineWidth = 1.2;
    for (let i = 0; i < 26; i++) { const p = inArena(); strokePath(c, makeVein(p.x, p.y, rnd)); }
    const sh = c.createLinearGradient(ARENA.x - ARENA.r, ARENA.y - ARENA.r, ARENA.x + ARENA.r, ARENA.y + ARENA.r);
    sh.addColorStop(0, 'rgba(255,255,255,.08)'); sh.addColorStop(.5, 'rgba(255,255,255,0)'); sh.addColorStop(1, 'rgba(255,255,255,.05)');
    c.fillStyle = sh; c.beginPath(); c.arc(ARENA.x, ARENA.y, ARENA.r, 0, Math.PI * 2); c.fill();
  }

  // Sceau central
  c.strokeStyle = th.pulse ? 'rgba(200,40,30,.25)' : 'rgba(201,163,90,.12)'; c.lineWidth = 2;
  c.beginPath(); c.arc(ARENA.x, ARENA.y, 34, 0, Math.PI * 2); c.stroke();
  for (let i = 0; i < 3; i++) {
    const a = i / 3 * Math.PI * 2 - Math.PI / 2;
    c.beginPath(); c.moveTo(ARENA.x, ARENA.y); c.lineTo(ARENA.x + Math.cos(a) * 34, ARENA.y + Math.sin(a) * 34); c.stroke();
  }
  scatterDecor(c, th, rnd, inArena);
  paintEnvZones(c, rnd);
  // Bordure
  c.strokeStyle = style === 'ice' ? '#30445e' : style === 'swamp' ? '#1a2010' : '#2b2622'; c.lineWidth = 10;
  c.beginPath(); c.arc(ARENA.x, ARENA.y, ARENA.r + 4, 0, Math.PI * 2); c.stroke();
  if (style === 'swamp') {                         // roseaux sur le pourtour
    for (let i = 0; i < 90; i++) {
      const a = rnd() * 6.28, r = ARENA.r + 2 + rnd() * 16, x = ARENA.x + Math.cos(a) * r, y = ARENA.y + Math.sin(a) * r;
      c.strokeStyle = rnd() < .5 ? '#3a4a22' : '#24301a'; c.lineWidth = 1.4;
      c.beginPath(); c.moveTo(x, y); c.lineTo(x + (rnd() - .5) * 8, y - 8 - rnd() * 10); c.stroke();
    }
  }
}

// Base fixe des zones de vase / lave (l'animation est dessinée à chaque image)
function paintEnvZones(c, rnd) {
  const env = game.env;
  if (!env) return;
  for (const z of env.zones) {
    if (z.type === 'mud') {
      const g = c.createRadialGradient(z.x, z.y, z.r * .2, z.x, z.y, z.r);
      g.addColorStop(0, 'rgba(28,32,16,.95)'); g.addColorStop(.75, 'rgba(36,42,20,.85)'); g.addColorStop(1, 'rgba(36,42,20,0)');
      c.fillStyle = g; c.beginPath(); c.ellipse(z.x, z.y, z.r * 1.08, z.r, 0, 0, Math.PI * 2); c.fill();
      for (let i = 0; i < 6; i++) { c.fillStyle = 'rgba(70,80,40,.35)'; c.beginPath(); c.ellipse(z.x + (rnd() - .5) * z.r, z.y + (rnd() - .5) * z.r * .8, 3 + rnd() * 6, 2 + rnd() * 3, rnd() * 3, 0, Math.PI * 2); c.fill(); }
    } else if (z.type === 'lava') {
      c.fillStyle = '#120604'; c.beginPath(); c.arc(z.x, z.y, z.r + 6, 0, Math.PI * 2); c.fill();
      c.strokeStyle = '#2a1208'; c.lineWidth = 3; c.stroke();
    }
  }
}

// Mer de nuages : plateforme de marbre posée sur les nuages, ciel d'orage tout autour
function paintSkyArena(c, th, rnd) {
  const sky = c.createLinearGradient(0, 0, 0, VH);
  sky.addColorStop(0, '#04040c'); sky.addColorStop(.6, '#120e2a'); sky.addColorStop(1, '#1e1638');
  c.fillStyle = sky; c.fillRect(0, 0, VW, VH);
  for (let i = 0; i < 120; i++) { c.fillStyle = `rgba(255,255,255,${rnd() * .5})`; c.fillRect(rnd() * VW, rnd() * VH * .6, 1.2, 1.2); }
  // Nuages lointains
  for (let i = 0; i < 70; i++) {
    const x = rnd() * VW, y = rnd() * VH, r = 30 + rnd() * 70;
    const g = c.createRadialGradient(x, y, 2, x, y, r);
    g.addColorStop(0, `rgba(${rnd() < .5 ? '70,64,110' : '40,36,70'},.5)`); g.addColorStop(1, 'rgba(40,36,70,0)');
    c.fillStyle = g; c.fillRect(x - r, y - r, 2 * r, 2 * r);
  }
  // Bourrelet de nuages autour de la plateforme
  for (let i = 0; i < 160; i++) {
    const a = rnd() * 6.28, r = ARENA.r + 4 + rnd() * 26, x = ARENA.x + Math.cos(a) * r, y = ARENA.y + Math.sin(a) * r, s = 14 + rnd() * 20;
    const g = c.createRadialGradient(x, y - s * .3, 1, x, y, s);
    g.addColorStop(0, 'rgba(225,220,240,.85)'); g.addColorStop(.6, 'rgba(150,145,185,.6)'); g.addColorStop(1, 'rgba(90,85,130,0)');
    c.fillStyle = g; c.beginPath(); c.arc(x, y, s, 0, Math.PI * 2); c.fill();
  }
  // Plateforme
  const g = c.createRadialGradient(ARENA.x, ARENA.y, 20, ARENA.x, ARENA.y, ARENA.r);
  g.addColorStop(0, th.floorIn); g.addColorStop(1, th.floorOut);
  c.fillStyle = g; c.beginPath(); c.arc(ARENA.x, ARENA.y, ARENA.r, 0, Math.PI * 2); c.fill();
  c.strokeStyle = 'rgba(255,232,160,.18)'; c.lineWidth = 1.5;
  for (let r = 60; r < ARENA.r; r += 60) { c.beginPath(); c.arc(ARENA.x, ARENA.y, r, 0, Math.PI * 2); c.stroke(); }
  for (let i = 0; i < 12; i++) {
    const a = i / 12 * Math.PI * 2;
    c.beginPath(); c.moveTo(ARENA.x + Math.cos(a) * 60, ARENA.y + Math.sin(a) * 60); c.lineTo(ARENA.x + Math.cos(a) * ARENA.r, ARENA.y + Math.sin(a) * ARENA.r); c.stroke();
  }
  // Marbre brisé : les nuages mangent les bords
  for (let i = 0; i < 50; i++) {
    const a = rnd() * 6.28, r = ARENA.r - rnd() * 40, x = ARENA.x + Math.cos(a) * r, y = ARENA.y + Math.sin(a) * r, s = 12 + rnd() * 20;
    const cg = c.createRadialGradient(x, y, 1, x, y, s);
    cg.addColorStop(0, 'rgba(210,205,230,.7)'); cg.addColorStop(1, 'rgba(210,205,230,0)');
    c.fillStyle = cg; c.beginPath(); c.arc(x, y, s, 0, Math.PI * 2); c.fill();
  }
  const inArena = () => { const a = rnd() * 6.28, r = Math.sqrt(rnd()) * (ARENA.r - 30); return { x: ARENA.x + Math.cos(a) * r, y: ARENA.y + Math.sin(a) * r }; };
  scatterDecor(c, th, rnd, inArena);
  // Sceau doré
  c.strokeStyle = 'rgba(255,232,160,.3)'; c.lineWidth = 2;
  for (const r of [26, 40]) { c.beginPath(); c.arc(ARENA.x, ARENA.y, r, 0, Math.PI * 2); c.stroke(); }
  for (let i = 0; i < 8; i++) { const a = i / 8 * Math.PI * 2; c.beginPath(); c.moveTo(ARENA.x + Math.cos(a) * 26, ARENA.y + Math.sin(a) * 26); c.lineTo(ARENA.x + Math.cos(a) * 40, ARENA.y + Math.sin(a) * 40); c.stroke(); }
  // Colonnes brisées qui flottent
  for (let i = 0; i < 6; i++) {
    const a = i / 6 * Math.PI * 2 + .3, x = ARENA.x + Math.cos(a) * (ARENA.r + 60), y = ARENA.y + Math.sin(a) * (ARENA.r + 50);
    c.save(); c.translate(x, y); c.rotate(rnd() * 3);
    c.fillStyle = '#9a96b0'; c.fillRect(-10, -18, 20, 36);
    c.fillStyle = '#c8c4dc'; c.fillRect(-10, -18, 6, 36);
    c.strokeStyle = 'rgba(0,0,0,.35)'; c.lineWidth = 1; for (const k of [-5, 0, 5]) { c.beginPath(); c.moveTo(k, -18); c.lineTo(k, 18); c.stroke(); }
    c.restore();
  }
}

// ---------- Lobby organique ----------
function blobPath(c, S, off = 0) {
  c.beginPath();
  for (let i = 0; i <= 140; i++) {
    const th = i / 140 * Math.PI * 2 - Math.PI, R = S.R(th) + off;
    c[i ? 'lineTo' : 'moveTo'](S.cx + Math.cos(th) * R, S.cy + Math.sin(th) * R);
  }
  c.closePath();
}

function paintLobby(c, th, rnd) {
  const S = game.shape, bf = lobbyPos('bonfire');
  const inGap = (x, y, m = 8) => Math.abs(x - S.cx) < GATE_W / 2 + m && (y < S.top + 14 || y > S.bottom - 14);
  const inRoom = () => { const a = rnd() * 6.28, k = Math.sqrt(rnd()); const R = (S.R(a) - 26) * k; return { x: S.cx + Math.cos(a) * R, y: S.cy + Math.sin(a) * R }; };
  c.fillStyle = th.bg; c.fillRect(0, 0, VW, VH);

  // Masse rocheuse autour de la salle
  c.fillStyle = th.wall; blobPath(c, S, 80); c.fill();
  for (let i = 0; i < 320; i++) {
    const a = rnd() * 6.28, rr = S.R(a) + 14 + rnd() * 70, x = S.cx + Math.cos(a) * rr, y = S.cy + Math.sin(a) * rr;
    if (inGap(x, y, 14)) continue;
    paintRock(c, x, y, 6 + rnd() * 12, rnd, rnd() < .5 ? th.wall : th.wallLight, 'rgba(255,255,255,.04)');
  }

  // Sol pavé irrégulier
  c.save();
  blobPath(c, S); c.clip();
  const g = c.createRadialGradient(S.cx, S.cy, 40, S.cx, S.cy, 400);
  g.addColorStop(0, th.floorIn); g.addColorStop(1, th.floorOut);
  c.fillStyle = g; c.fillRect(0, 0, VW, VH);
  for (let y = S.top - 10, row = 0; y < S.bottom + 20; y += 26, row++) {
    for (let x = S.cx - 360 + (row % 2) * 15; x < S.cx + 360; x += 30) {
      const cx = x + (rnd() - .5) * 8, cy = y + (rnd() - .5) * 6;
      c.beginPath();
      for (let k = 0; k < 6; k++) { const a = k / 6 * Math.PI * 2 + rnd() * .4, r = 11 + rnd() * 4; c[k ? 'lineTo' : 'moveTo'](cx + Math.cos(a) * r * 1.15, cy + Math.sin(a) * r); }
      c.closePath();
      c.fillStyle = `rgba(${rnd() < .5 ? '255,255,255' : '0,0,0'},${rnd() * .05})`; c.fill();
      c.strokeStyle = th.line; c.lineWidth = 1.4; c.stroke();
    }
  }
  paintGrain(c, rnd, 900, inRoom);
  if (th.carpet) {                                 // chemin de l'entrée à la grille
    c.fillStyle = th.carpet; c.fillRect(S.cx - 36, S.top - 10, 72, S.bottom - S.top + 20);
    c.strokeStyle = 'rgba(201,163,90,.35)'; c.lineWidth = 2; c.strokeRect(S.cx - 30, S.top - 10, 60, S.bottom - S.top + 20);
    for (let i = 0; i < 50; i++) { c.fillStyle = 'rgba(0,0,0,.18)'; c.fillRect(S.cx - 36 + rnd() * 72, S.top + rnd() * (S.bottom - S.top), 2 + rnd() * 5, 1 + rnd() * 3); }
  }
  c.strokeStyle = 'rgba(201,163,90,.16)'; c.lineWidth = 2;
  c.beginPath(); c.arc(bf.x, bf.y, 48, 0, Math.PI * 2); c.stroke();
  scatterDecor(c, th, rnd, inRoom);
  // Ombre au pied des parois
  for (const [w, a] of [[56, .35], [22, .4]]) { c.strokeStyle = `rgba(0,0,0,${a})`; c.lineWidth = w; blobPath(c, S); c.stroke(); }
  c.restore();

  // Pierres du bord
  for (let a = -Math.PI; a < Math.PI; a += .045) {
    const R = S.R(a) + 5 + rnd() * 5, x = S.cx + Math.cos(a) * R, y = S.cy + Math.sin(a) * R;
    if (inGap(x, y)) continue;
    paintRock(c, x, y, 7 + rnd() * 6, rnd, th.wallLight, 'rgba(255,255,255,.07)');
  }

  // Piliers + torches le long du bord
  for (const a of [-Math.PI / 2 - .5, -Math.PI / 2 + .5, -Math.PI / 2 - 1.3, -Math.PI / 2 + 1.3, 0, Math.PI, Math.PI / 2 - .75, Math.PI / 2 + .75]) {
    const R = S.R(a) + 14, x = S.cx + Math.cos(a) * R, y = S.cy + Math.sin(a) * R;
    c.fillStyle = th.wallLight; c.beginPath(); c.arc(x, y, 17, 0, Math.PI * 2); c.fill();
    c.fillStyle = th.wall; c.beginPath(); c.arc(x, y, 12, 0, Math.PI * 2); c.fill();
    c.strokeStyle = 'rgba(0,0,0,.55)'; c.lineWidth = 1.2; c.beginPath(); c.arc(x, y, 17, 0, Math.PI * 2); c.stroke();
    roomDecor.torches.push({ x, y });
  }

  // Passage du bas (d'où l'on vient)
  const ag = c.createLinearGradient(0, S.bottom + 40, 0, S.bottom - 4);
  ag.addColorStop(0, '#000'); ag.addColorStop(1, 'rgba(0,0,0,.55)');
  c.fillStyle = ag; c.fillRect(S.cx - GATE_W / 2, S.bottom - 4, GATE_W, 44);
  c.fillStyle = th.wallLight; c.fillRect(S.cx - GATE_W / 2 - 9, S.bottom - 6, 9, 40); c.fillRect(S.cx + GATE_W / 2, S.bottom - 6, 9, 40);

  // Bougies au pied des parois (les flammes sont animées à part)
  for (let i = 0; i < th.candles; i++) {
    const a = rnd() * 6.28, R = S.R(a) - 16 - rnd() * 8, x = S.cx + Math.cos(a) * R, y = S.cy + Math.sin(a) * R;
    if (Math.abs(x - S.cx) < GATE_W * .8) continue;
    for (let k = 0; k < 2 + Math.floor(rnd() * 2); k++) {
      const cx = x + (rnd() - .5) * 14, cy = y + (rnd() - .5) * 10, h = 3 + rnd() * 4;
      c.fillStyle = 'rgba(230,220,190,.25)'; c.beginPath(); c.ellipse(cx, cy + 2, 4, 2.4, 0, 0, Math.PI * 2); c.fill();
      c.fillStyle = '#d8ceb4'; c.fillRect(cx - 1.6, cy - h, 3.2, h + 1);
      roomDecor.candles.push({ x: cx, y: cy - h - 1.5, s: rnd() * 10 });
    }
  }
}

// ---------- Éléments animés ----------
function drawTorchLights() {
  const th = THEMES[game.room.theme], T = game.time;
  if (!th.torch) return;
  roomDecor.torches.forEach((t, i) => {
    const fl = Math.sin(T * 9 + i * 1.7) * 4 + Math.sin(T * 23 + i) * 2, R = 92 + fl;
    const g = ctx.createRadialGradient(t.x, t.y, 2, t.x, t.y, R);
    g.addColorStop(0, `rgba(${th.torch},.3)`); g.addColorStop(1, `rgba(${th.torch},0)`);
    ctx.fillStyle = g; circle(t.x, t.y, R); ctx.fill();
    ctx.fillStyle = `rgb(${th.torch})`; teardrop(t.x, t.y + 2, 3.4, 7 + fl * .4); ctx.fill();
    ctx.fillStyle = '#fff4d0'; circle(t.x, t.y, 1.6); ctx.fill();
  });
}

function drawCandles() {
  const T = game.time;
  for (const c of roomDecor.candles) {
    const fl = Math.sin(T * 11 + c.s) * .6;
    const g = ctx.createRadialGradient(c.x, c.y, 0, c.x, c.y, 16);
    g.addColorStop(0, 'rgba(255,190,90,.28)'); g.addColorStop(1, 'rgba(255,190,90,0)');
    ctx.fillStyle = g; circle(c.x, c.y, 16); ctx.fill();
    ctx.fillStyle = '#ffd27a'; teardrop(c.x, c.y + 1, 1.5, 3.4 + fl); ctx.fill();
  }
}

// Failles de braise qui pulsent (thèmes les plus sombres)
function drawVeins() {
  if (!roomDecor.veins.length) return;
  ctx.save();
  ctx.lineCap = 'round'; ctx.lineJoin = 'round';
  ctx.shadowColor = 'rgba(255,80,20,.9)'; ctx.shadowBlur = 10;
  roomDecor.veins.forEach((v, i) => {
    ctx.strokeStyle = `rgba(255,90,30,${.3 + .3 * Math.sin(game.time * 2 + i * 1.3)})`;
    ctx.lineWidth = 1.6; strokePath(ctx, v);
  });
  ctx.restore();
}

// Vase qui bouillonne, lave qui luit
function drawEnv() {
  const env = game.env, T = game.time;
  if (!env) return;
  for (const z of env.zones) {
    if (z.type === 'mud') {
      for (let i = 0; i < 3; i++) {
        const k = (T * .6 + z.s + i * .33) % 1, a = z.s * 3 + i * 2.1;
        const x = z.x + Math.cos(a) * z.r * .45, y = z.y + Math.sin(a) * z.r * .35;
        ctx.strokeStyle = `rgba(110,130,60,${.5 * (1 - k)})`; ctx.lineWidth = 1.2;
        circle(x, y, 1 + k * 6); ctx.stroke();
      }
    } else if (z.type === 'lava') {
      const pulse = .75 + .25 * Math.sin(T * 2.4 + z.s);
      const g = ctx.createRadialGradient(z.x, z.y, 2, z.x, z.y, z.r);
      g.addColorStop(0, `rgba(255,230,140,${pulse})`); g.addColorStop(.5, `rgba(255,120,30,${.9 * pulse})`); g.addColorStop(1, 'rgba(140,30,0,.9)');
      ctx.fillStyle = g; circle(z.x, z.y, z.r); ctx.fill();
      const hg = ctx.createRadialGradient(z.x, z.y, z.r * .6, z.x, z.y, z.r * 2.2);
      hg.addColorStop(0, `rgba(255,100,20,${.25 * pulse})`); hg.addColorStop(1, 'rgba(255,100,20,0)');
      ctx.fillStyle = hg; circle(z.x, z.y, z.r * 2.2); ctx.fill();
      ctx.strokeStyle = 'rgba(40,10,4,.7)'; ctx.lineWidth = 2;
      for (let i = 0; i < 3; i++) { const a = z.s + i * 2.2 + T * .1; ctx.beginPath(); ctx.arc(z.x + Math.cos(a) * z.r * .35, z.y + Math.sin(a) * z.r * .35, z.r * .25, a, a + 1.6); ctx.stroke(); }
    }
  }
  // Bourrasque annoncée : flèche translucide au centre
  const gu = env.gust;
  if (gu && gu.state === 'warn') {
    ctx.save(); ctx.translate(ARENA.x, ARENA.y); ctx.rotate(gu.a);
    ctx.globalAlpha = .25 + .2 * Math.sin(T * 14);
    ctx.fillStyle = '#e8e8ff';
    ctx.beginPath(); ctx.moveTo(60, 0); ctx.lineTo(20, -26); ctx.lineTo(20, -10); ctx.lineTo(-50, -10); ctx.lineTo(-50, 10); ctx.lineTo(20, 10); ctx.lineTo(20, 26); ctx.closePath(); ctx.fill();
    ctx.restore();
  }
}

function teardrop(x, y, w, h) {
  ctx.beginPath();
  ctx.moveTo(x, y - h);
  ctx.quadraticCurveTo(x + w * 1.4, y - h * .25, x, y + w * .7);
  ctx.quadraticCurveTo(x - w * 1.4, y - h * .25, x, y - h);
}

// Grille (herse) : k = 0 fermée, 1 ouverte. Elle remonte vers le haut.
function drawPortcullis(cx, y0, depth, k, sealed) {
  const x0 = cx - GATE_W / 2;
  const g = ctx.createLinearGradient(0, y0 - depth, 0, y0);
  g.addColorStop(0, '#000'); g.addColorStop(1, 'rgba(12,9,10,.96)');
  ctx.fillStyle = g; ctx.fillRect(x0, y0 - depth, GATE_W, depth);

  ctx.save();
  ctx.beginPath(); ctx.rect(x0, y0 - depth, GATE_W, depth + 3); ctx.clip();
  const off = -k * (depth - 2);
  for (const [col, lw, dx] of [['#1e1b18', 4.5, 0], ['#544c42', 1.4, -1]]) {
    ctx.strokeStyle = col; ctx.lineWidth = lw;
    for (let x = x0 + 7; x < x0 + GATE_W; x += 11) {
      ctx.beginPath(); ctx.moveTo(x + dx, y0 - depth + off - 10); ctx.lineTo(x + dx, y0 + off); ctx.stroke();
    }
  }
  ctx.strokeStyle = '#1e1b18'; ctx.lineWidth = 4;
  for (const yy of [y0 + off - 10, y0 + off - depth * .55]) { ctx.beginPath(); ctx.moveTo(x0, yy); ctx.lineTo(x0 + GATE_W, yy); ctx.stroke(); }
  ctx.fillStyle = '#4a433b';
  for (let x = x0 + 7; x < x0 + GATE_W; x += 11) {
    ctx.beginPath(); ctx.moveTo(x - 3, y0 + off - 1); ctx.lineTo(x, y0 + off + 5); ctx.lineTo(x + 3, y0 + off - 1); ctx.fill();
  }
  ctx.restore();

  ctx.fillStyle = '#121014'; ctx.fillRect(x0 - 10, y0 - depth, 10, depth + 4); ctx.fillRect(x0 + GATE_W, y0 - depth, 10, depth + 4);
  ctx.fillStyle = '#2e2832'; ctx.fillRect(x0 - 10, y0 - depth, 3, depth + 4); ctx.fillRect(x0 + GATE_W + 7, y0 - depth, 3, depth + 4);

  if (sealed) {
    ctx.strokeStyle = '#5a5048'; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(x0, y0 - depth * .7); ctx.lineTo(x0 + GATE_W, y0 - 4);
    ctx.moveTo(x0 + GATE_W, y0 - depth * .7); ctx.lineTo(x0, y0 - 4); ctx.stroke();
    ctx.fillStyle = '#6a5a3a'; ctx.fillRect(cx - 7, y0 - depth * .4, 14, 12);
    ctx.strokeStyle = '#6a5a3a'; ctx.lineWidth = 2.5;
    ctx.beginPath(); ctx.arc(cx, y0 - depth * .4, 5, Math.PI, 0); ctx.stroke();
  }
}

function drawArenaGates() {
  drawPortcullis(ARENA.x, ARENA.y - ARENA.r + 6, 80, game.gate.k, false);
  // Brume à l'entrée (en bas) : on ne peut pas faire demi-tour
  const T = game.time, by = ARENA.y + ARENA.r;
  for (let i = 0; i < 6; i++) {
    const x = ARENA.x + Math.sin(T * .8 + i * 1.7) * 26, y = by - 6 + Math.cos(T * 1.1 + i) * 4;
    const g = ctx.createRadialGradient(x, y, 2, x, y, 30);
    g.addColorStop(0, 'rgba(200,190,210,.18)'); g.addColorStop(1, 'rgba(200,190,210,0)');
    ctx.fillStyle = g; circle(x, y, 30); ctx.fill();
  }
}

function drawBonfire() {
  const b = lobbyPos('bonfire'), T = game.time;
  const R = 140 + Math.sin(T * 7) * 6;
  const g = ctx.createRadialGradient(b.x, b.y, 4, b.x, b.y, R);
  g.addColorStop(0, 'rgba(255,150,60,.26)'); g.addColorStop(1, 'rgba(255,150,60,0)');
  ctx.fillStyle = g; circle(b.x, b.y, R); ctx.fill();
  for (let i = 0; i < 10; i++) {
    const a = i / 10 * Math.PI * 2;
    ctx.fillStyle = i % 2 ? '#3d3732' : '#2c2824';
    circle(b.x + Math.cos(a) * 17, b.y + Math.sin(a) * 13, 4.6); ctx.fill();
  }
  ctx.strokeStyle = '#3a2414'; ctx.lineWidth = 5; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(b.x - 11, b.y - 6); ctx.lineTo(b.x + 11, b.y + 6); ctx.moveTo(b.x - 11, b.y + 6); ctx.lineTo(b.x + 11, b.y - 6); ctx.stroke();
  const fl = Math.sin(T * 13) * 2 + Math.sin(T * 7.3) * 1.5;
  ctx.fillStyle = 'rgba(255,80,20,.85)'; teardrop(b.x, b.y + 2, 9, 22 + fl); ctx.fill();
  ctx.fillStyle = 'rgba(255,160,40,.92)'; teardrop(b.x + Math.sin(T * 5) * 1.5, b.y + 2, 6.5, 16 + fl * .8); ctx.fill();
  ctx.fillStyle = 'rgba(255,240,180,.95)'; teardrop(b.x, b.y + 2, 3.5, 9 + fl * .5); ctx.fill();
}

/* Autel circulaire à runes tournantes. col = { glow, ring, inner, core } (chaînes "r,g,b").
   Le téléporteur est bleu ; le marchand est violet et porte un cristal flottant. */
const SHRINE_BLUE = { glow: '120,190,255', ring: '130,205,255', inner: '190,150,255', core: '220,240,255' };
const SHRINE_VIOLET = { glow: '170,90,255', ring: '200,140,255', inner: '255,140,230', core: '245,225,255' };
function drawShrine(x, y, col, crystal) {
  const T = game.time;
  ctx.save();
  ctx.translate(x, y);
  const gl = ctx.createRadialGradient(0, 0, 4, 0, 0, 70);
  gl.addColorStop(0, `rgba(${col.glow},${.22 + .08 * Math.sin(T * 3)})`); gl.addColorStop(1, `rgba(${col.glow},0)`);
  ctx.fillStyle = gl; circle(0, 0, 70); ctx.fill();
  ctx.fillStyle = '#1c1a22'; circle(0, 0, 34); ctx.fill();
  ctx.strokeStyle = '#3a3646'; ctx.lineWidth = 3; ctx.stroke();
  ctx.shadowColor = `rgb(${col.ring})`; ctx.shadowBlur = 10;
  ctx.rotate(T * (crystal ? -.5 : .6));
  ctx.strokeStyle = `rgba(${col.ring},${.6 + .25 * Math.sin(T * 3)})`; ctx.lineWidth = 2;
  circle(0, 0, 26); ctx.stroke();
  for (let i = 0; i < 10; i++) {
    const a = i / 10 * Math.PI * 2;
    ctx.beginPath();
    ctx.moveTo(Math.cos(a) * 19, Math.sin(a) * 19); ctx.lineTo(Math.cos(a) * 23, Math.sin(a) * 23);
    ctx.moveTo(Math.cos(a + .12) * 21, Math.sin(a + .12) * 21); ctx.lineTo(Math.cos(a - .12) * 21, Math.sin(a - .12) * 21);
    ctx.stroke();
  }
  ctx.rotate(-T * 1.4);
  ctx.strokeStyle = `rgba(${col.inner},.75)`; ctx.lineWidth = 1.5;
  for (const o of [0, Math.PI]) {
    ctx.beginPath();
    for (let i = 0; i <= 3; i++) { const a = o + i / 3 * Math.PI * 2 - Math.PI / 2; ctx[i ? 'lineTo' : 'moveTo'](Math.cos(a) * 15, Math.sin(a) * 15); }
    ctx.stroke();
  }
  ctx.restore();
  ctx.save();
  ctx.translate(x, y);
  const core = ctx.createRadialGradient(0, 0, 0, 0, 0, 12);
  core.addColorStop(0, `rgba(${col.core},.9)`); core.addColorStop(1, `rgba(${col.glow},0)`);
  ctx.fillStyle = core; circle(0, 0, 12); ctx.fill();
  if (crystal) {                                     // cristal de cendres qui flotte et tourne
    const by = -26 + Math.sin(T * 2) * 4, sq = Math.abs(Math.cos(T * 1.3));
    ctx.fillStyle = 'rgba(0,0,0,.35)'; ellipse(0, 4, 9, 4); ctx.fill();
    ctx.shadowColor = `rgb(${col.ring})`; ctx.shadowBlur = 16;
    ctx.fillStyle = `rgba(${col.ring},.9)`;
    ctx.beginPath(); ctx.moveTo(0, by - 14); ctx.lineTo(7 * sq + 1, by); ctx.lineTo(0, by + 12); ctx.lineTo(-7 * sq - 1, by); ctx.closePath(); ctx.fill();
    ctx.fillStyle = `rgba(${col.core},.9)`;
    ctx.beginPath(); ctx.moveTo(0, by - 14); ctx.lineTo(3 * sq, by); ctx.lineTo(0, by + 12); ctx.closePath(); ctx.fill();
    ctx.shadowBlur = 0;
    for (let i = 0; i < 3; i++) {
      const a = T * 2 + i * 2.09;
      ctx.fillStyle = `rgba(${col.inner},.8)`; circle(Math.cos(a) * 16, by + Math.sin(a) * 5, 1.6); ctx.fill();
    }
  }
  ctx.restore();
}

function drawLobbyObjects() {
  const S = game.shape;
  drawPortcullis(S.cx, S.top + 4, 80, game.gate.k, !game.room.next);
  const tp = lobbyPos('teleporter'), mc = lobbyPos('merchant');
  drawShrine(tp.x, tp.y, SHRINE_BLUE, false);
  drawShrine(mc.x, mc.y, SHRINE_VIOLET, true);
  drawBonfire();
}

// ---------- Atmosphère : poussière, cendres, braises, spores, neige, volutes ----------
function updateAmbient(dt) {
  const th = THEMES[game.room.theme];
  const rate = { dust: 8, ash: 16, embers: 18, spores: 12, snow: 26, wisps: 10 }[th.ambient] || 0;
  game.ambAcc += rate * dt;
  const arena = game.room.type === 'arena';
  while (game.ambAcc >= 1) {
    game.ambAcc -= 1;
    let x, y;
    if (arena) { const a = rand(0, 6.28), r = Math.sqrt(Math.random()) * ARENA.r; x = ARENA.x + Math.cos(a) * r; y = ARENA.y + Math.sin(a) * r; }
    else { const S = game.shape, a = rand(0, 6.28), r = Math.sqrt(Math.random()) * S.R(a); x = S.cx + Math.cos(a) * r; y = S.cy + Math.sin(a) * r; }
    const A = th.ambient;
    if (A === 'dust') ambient.push({ x, y, vx: rand(-6, 6), vy: rand(-6, 4), life: rand(3, 5), max: 5, size: rand(.8, 1.8), color: '255,225,170', a: .35 });
    else if (A === 'ash') ambient.push({ x, y: y - 80, vx: rand(-10, 10), vy: rand(14, 30), life: rand(3, 5), max: 5, size: rand(1.2, 2.6), color: '170,160,150', a: .5 });
    else if (A === 'embers') ambient.push({ x, y, vx: rand(-10, 10), vy: rand(-55, -25), life: rand(1.5, 3), max: 3, size: rand(1, 2.4), color: '255,120,40', a: .85 });
    else if (A === 'spores') ambient.push({ x, y, vx: rand(-8, 8), vy: rand(-12, -2), life: rand(3, 5), max: 5, size: rand(1, 2.2), color: '170,230,90', a: .55 });
    else if (A === 'snow') ambient.push({ x: x - 60, y: y - 100, vx: rand(10, 25), vy: rand(25, 45), life: rand(3, 5), max: 5, size: rand(1, 2.6), color: '235,245,255', a: .7 });
    else ambient.push({ x, y, vx: rand(-18, 18), vy: rand(-8, 8), life: rand(2, 4), max: 4, size: rand(1, 2), color: '210,205,255', a: .4 });
  }
  for (const q of ambient) {
    if (!q.streak) q.x += Math.sin(game.time * 1.5 + q.y * .05) * 6 * dt;
    q.x += q.vx * dt; q.y += q.vy * dt; q.life -= dt;
  }
  ambient = ambient.filter(q => q.life > 0);
  if (!arena && Math.random() < dt * 10) {     // particules des autels
    const blue = Math.random() < .5, t = lobbyPos(blue ? 'teleporter' : 'merchant');
    particles.push({ x: t.x + rand(-20, 20), y: t.y + rand(-10, 10), vx: 0, vy: rand(-50, -25), life: 1, max: 1, color: blue ? '#8fd6ff' : '#c89aff', size: rand(1, 2.5) });
  }
  // L'orage gronde dans le ciel
  if (th.style === 'sky' && Math.random() < dt * .25) game.flashSky = Math.max(game.flashSky, rand(.15, .35));
}

function drawAmbient() {
  for (const q of ambient) {
    const k = clamp(Math.min(q.life / q.max * 2, (q.max - q.life) * 2), 0, 1);
    if (q.streak) {
      ctx.strokeStyle = `rgba(${q.color},${q.a * k})`; ctx.lineWidth = 1.2;
      ctx.beginPath(); ctx.moveTo(q.x, q.y); ctx.lineTo(q.x - q.vx * .06, q.y - q.vy * .06); ctx.stroke();
      continue;
    }
    ctx.fillStyle = `rgba(${q.color},${q.a * k})`;
    ctx.fillRect(q.x, q.y, q.size, q.size);
  }
}

function drawFog() {
  const th = THEMES[game.room.theme];
  if (!th.fog) return;
  for (let i = 0; i < 5; i++) {
    const x = VW / 2 + Math.sin(game.time * .07 + i * 1.9) * 320, y = VH / 2 + Math.cos(game.time * .05 + i * 2.3) * 200, R = 220 + i * 30;
    const g = ctx.createRadialGradient(x, y, 10, x, y, R);
    g.addColorStop(0, `rgba(${th.fogColor},${th.fog})`); g.addColorStop(1, `rgba(${th.fogColor},0)`);
    ctx.fillStyle = g; ctx.fillRect(x - R, y - R, 2 * R, 2 * R);
  }
}
