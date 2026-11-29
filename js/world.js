'use strict';
/* =====================================================================
   MONDE : salles (lobbies organiques, arènes à éléments), transitions,
   lobby (mannequin, grille, téléporteur, marchand), intro du boss,
   victoire, récompenses et grille qui s'ouvre
   ===================================================================== */

function banner(title, sub, small) { game.banner = { t: 0, title, sub, small }; }

// ---------- Forme du lobby : ellipse déformée, calme près de la grille et de l'entrée ----------
function makeShape(seed) {
  const r = seeded(seed * 7919), ph = [r() * 6.28, r() * 6.28, r() * 6.28];
  const amp = [.06 + r() * .04, .035 + r() * .03, .02 + r() * .015];
  const { cx, cy, rx, ry } = LOBBY_SHAPE;
  const R = th => {
    const c = Math.cos(th), s = Math.sin(th);
    const base = rx * ry / Math.hypot(ry * c, rx * s);
    const k = Math.min(1, Math.abs(c) * 2.2);
    return base * (1 + k * (amp[0] * Math.sin(3 * th + ph[0]) + amp[1] * Math.sin(5 * th + ph[1]) + amp[2] * Math.sin(8 * th + ph[2])));
  };
  return { cx, cy, R, top: cy - R(-Math.PI / 2), bottom: cy + R(Math.PI / 2) };
}
function lobbyPos(name) { const S = game.shape, o = LOBBY_POS[name]; return { x: S.cx + o.x, y: S.cy + o.y }; }

// ---------- Éléments gênants des arènes ----------
function makeEnv(room) {
  if (!room.env) return null;
  const rnd = seeded(room.name.length * 131 + 7);
  const env = { type: room.env, zones: [], ice: room.env === 'ice',
                gust: room.env === 'wind' ? { state: 'calm', t: 4, vx: 0, vy: 0, a: 0 } : null };
  const spawnP = { x: ARENA.x, y: ARENA.y + ARENA.r - 40 };
  const scatter = (n, r0, r1, type) => {
    for (let tries = 0; env.zones.length < n && tries < 300; tries++) {
      const a = rnd() * 6.28, d = Math.sqrt(rnd()) * (ARENA.r - 30), r = lerp(r0, r1, rnd());
      const z = { x: ARENA.x + Math.cos(a) * d, y: ARENA.y + Math.sin(a) * d, r, type, s: rnd() * 10 };
      if (Math.hypot(z.x - spawnP.x, z.y - spawnP.y) < r + 70) continue;
      if (env.zones.some(o => Math.hypot(o.x - z.x, o.y - z.y) < o.r + z.r + 12)) continue;
      env.zones.push(z);
    }
  };
  if (room.env === 'mud') scatter(8, 38, 70, 'mud');
  if (room.env === 'lava') scatter(6, 22, 36, 'lava');
  return env;
}

function updateEnv(dt) {
  const env = game.env;
  if (!env) return;
  const g = env.gust;
  if (g) {
    const ph = boss ? boss.phase : 1;
    g.t -= dt;
    if (g.state === 'calm' && g.t <= 0) {
      g.state = 'warn'; g.t = 1.1; g.a = rand(0, 6.28);
      const s = 105 + 22 * (ph - 1); g.vx = Math.cos(g.a) * s; g.vy = Math.sin(g.a) * s;
    } else if (g.state === 'warn' && g.t <= 0) { g.state = 'blow'; g.t = 1.6; }
    else if (g.state === 'blow' && g.t <= 0) { g.state = 'calm'; g.t = rand(3.5, 6) / (1 + .15 * (ph - 1)); }
    if (g.state !== 'calm' && Math.random() < dt * (g.state === 'blow' ? 60 : 15)) {
      const q = inArenaPoint(0);
      ambient.push({ x: q.x - g.vx, y: q.y - g.vy, vx: g.vx * 3, vy: g.vy * 3, life: .7, max: .7, size: 1.4, color: '230,230,255', a: g.state === 'blow' ? .55 : .25, streak: true });
    }
  }
  if (env.type === 'lava' && Math.random() < dt * 10) {
    const z = pick(env.zones);
    particles.push({ x: z.x + rand(-z.r, z.r) * .6, y: z.y + rand(-z.r, z.r) * .6, vx: rand(-10, 10), vy: rand(-60, -30), life: .8, max: .8, color: '#ff9a3a', size: rand(1, 2.5) });
  }
}

// ---------- Chargement d'une salle ----------
function spawnPoint(room, spawn) {
  if (room.type === 'arena') return { x: ARENA.x, y: ARENA.y + ARENA.r - 40 };
  const S = game.shape;
  if (spawn === 'gate') return { x: S.cx, y: S.top + 75 };          // après une mort : devant la grille
  if (spawn === 'entrance') return { x: S.cx, y: S.bottom - 30 };   // en sortant de l'arène précédente
  const b = lobbyPos('bonfire'); return { x: b.x, y: b.y + 55 };    // près du feu
}

function loadRoom(id, spawn = 'bonfire') {
  const room = ROOMS[id];
  game.roomId = id; game.room = room;
  hazards = []; projectiles = []; particles = []; texts = []; decals = []; ambient = []; slashes = [];
  game.gate = { k: 0, opening: false };
  game.mode = 'play'; game.modeT = 0; game.victoryDone = false; game.prompt = null; game.intro = null;
  game.shape = room.type === 'lobby' ? makeShape(room.seed) : null;
  game.env = makeEnv(room);
  const sp = spawnPoint(room, spawn);
  player = makePlayer(sp.x, sp.y);

  if (room.type === 'lobby') {
    boss = null;
    const dp = lobbyPos('dummy');
    dummy = { x: dp.x, y: dp.y, r: 16, acc: 0, accT: 0, wobble: 0, wobDir: 0, flash: 0 };
    if (!progress.unlocked.includes(id)) progress.unlocked.push(id);
    progress.lastLobby = id; saveProgress();
    banner(room.name, room.desc);
  } else {
    dummy = null;
    boss = makeBoss(room.boss);
    if (!progress.seenIntro[room.boss]) startIntro();
    else banner(boss.def.name, room.env ? `${room.name} — ${ENV_INFO[room.env]}` : room.name);
  }
  buildRoomCanvas();
}

// ---------- Transitions (fondu au noir) ----------
function goTo(id, spawn) {
  if (game.transition) return;
  game.transition = { t: 0, id, spawn, phase: 'out', dur: .55 };
}
function updateTransition(dt) {
  const tr = game.transition;
  if (!tr) return;
  tr.t += dt;
  if (tr.phase === 'out' && tr.t >= tr.dur) { loadRoom(tr.id, tr.spawn); tr.phase = 'in'; tr.t = 0; }
  else if (tr.phase === 'in' && tr.t >= tr.dur) game.transition = null;
}

// ---------- Limites des salles ----------
function keepInArena(e, r) {
  const dx = e.x - ARENA.x, dy = e.y - ARENA.y, d = Math.hypot(dx, dy), max = ARENA.r - r;
  if (d > max) { e.x = ARENA.x + dx / d * max; e.y = ARENA.y + dy / d * max; }
}

function pushOut(e, o, r) {
  const d = Math.hypot(e.x - o.x, e.y - o.y), m = r + o.r;
  if (d < m && d > 0) { e.x = o.x + (e.x - o.x) / d * m; e.y = o.y + (e.y - o.y) / d * m; }
}

function lobbyObstacles() {
  const b = lobbyPos('bonfire'), list = [{ x: b.x, y: b.y, r: 20 }];
  if (dummy) list.push(dummy);
  return list;
}

function keepInRoom(e, r) {
  const gateOpen = game.gate.k > .85;
  if (game.room.type === 'arena') {
    const top = ARENA.y - ARENA.r;
    // Couloir derrière la grille du haut, une fois ouverte
    if (gateOpen && e.y < top + 30 && Math.abs(e.x - ARENA.x) < GATE_W / 2) {
      e.x = clamp(e.x, ARENA.x - GATE_W / 2 + r, ARENA.x + GATE_W / 2 - r);
      e.y = Math.max(e.y, top - 80);
      return;
    }
    keepInArena(e, r);
    return;
  }
  const S = game.shape;
  if (gateOpen && Math.abs(e.x - S.cx) < GATE_W / 2 && e.y < S.top + r + 4) {
    e.x = clamp(e.x, S.cx - GATE_W / 2 + r, S.cx + GATE_W / 2 - r);
    e.y = Math.max(e.y, S.top - 80);
    return;
  }
  // Bord organique : on ramène le point sur le rayon R(angle)
  const dx = e.x - S.cx, dy = e.y - S.cy, d = Math.hypot(dx, dy), max = S.R(Math.atan2(dy, dx)) - r;
  if (d > max) { e.x = S.cx + dx / d * max; e.y = S.cy + dy / d * max; }
  for (const o of lobbyObstacles()) pushOut(e, o, r);
}

// ---------- Lobby ----------
function damageDummy(dmg, heavy) {
  const d = dummy, p = player;
  d.acc += dmg; d.accT = 2;          // 2 s sans coup => le total disparaît
  d.wobble = 1; d.wobDir = Math.atan2(d.y - p.y, d.x - p.x); d.flash = .1;
  gainRage(dmg);
  game.hitstop = Math.max(game.hitstop, (heavy ? .08 : .04) * ATK.hitstop / 100);
  game.shake = Math.max(game.shake, heavy ? 4 : 2);
  spawnBurst(d.x, d.y, '#c9a86a', 8, 140, 3);   // brins de paille
  if (settings.damageNumbers) spawnText(d.x + rand(-10, 10), d.y - 30, `${dmg}`, '#ffffff', 14);
}

function updateLobby(dt) {
  const p = player, room = game.room, S = game.shape;

  if (dummy) {
    dummy.flash = Math.max(0, dummy.flash - dt);
    dummy.wobble *= Math.exp(-3.5 * dt);
    if (dummy.accT > 0) { dummy.accT -= dt; if (dummy.accT <= 0) dummy.acc = 0; }
  }

  // La grille se lève quand on s'en approche (sauf si elle est scellée)
  const near = Math.hypot(p.x - S.cx, p.y - S.top) < 150;
  game.gate.k = clamp(game.gate.k + (room.next && near ? 1.5 : -1.5) * dt, 0, 1);
  if (room.next && game.gate.k > .85 && p.y < S.top - 30) goTo(room.next, 'entrance');

  // Interactions
  game.prompt = null;
  const tp = lobbyPos('teleporter'), mc = lobbyPos('merchant');
  if (Math.hypot(p.x - tp.x, p.y - tp.y) < 52) game.prompt = { x: tp.x, y: tp.y - 50, label: 'Téléporteur', action: () => openUI('teleport') };
  else if (Math.hypot(p.x - mc.x, p.y - mc.y) < 52) game.prompt = { x: mc.x, y: mc.y - 58, label: 'Autel du marchand', action: () => openUI('shop') };
  else if (!room.next && near) game.prompt = { x: S.cx, y: S.top + 40, label: 'Scellé — fin de la démo', action: null };
  if (tapped('interact') && game.prompt && game.prompt.action) game.prompt.action();

  // Braises du feu de camp
  if (Math.random() < dt * 14) {
    const b = lobbyPos('bonfire');
    particles.push({ x: b.x + rand(-8, 8), y: b.y + rand(-6, 6), vx: rand(-12, 12), vy: rand(-70, -35), life: rand(.8, 1.6), max: 1.6, color: '#ffb060', size: rand(1, 2.5) });
  }
}

// ---------- Intro du boss (uniquement la première fois) ----------
function startIntro() {
  game.mode = 'intro'; game.intro = { t: 0, rang: false };
  boss.state = 'intro'; boss.introK = 0; boss.face = Math.PI / 2;
}
function updateIntro(dt) {
  const it = game.intro, b = boss;
  it.t += dt;
  b.introK = ease(clamp((it.t - .9) / 1.3, 0, 1));         // il se relève
  b.flash = Math.max(0, b.flash - dt);
  if (it.t > .9 && it.t < 2.2 && Math.random() < dt * 20) {
    spawnBurst(b.x + rand(-30, 30), b.y + rand(-20, 20), '#5a5048', 1, 60, 2);   // poussière qui tombe
  }
  if (!it.rang && it.t >= 2.3) {                           // cri / coup de cloche
    it.rang = true;
    game.shake = 14;
    if (b.id === 'archonte') game.flashSky = 1;
    hazards.push(visualRing(b.x, b.y, 420, 380, 14), visualRing(b.x, b.y, 420, 380, 8, .25));
    spawnBurst(b.x, b.y, `rgb(${b.def.pal.aura})`, 30, 260, 4);
  }
  if (it.t >= 5.2 || tapped('interact')) endIntro();
}
function endIntro() {
  progress.seenIntro[boss.id] = true; saveProgress();
  game.mode = 'play'; game.intro = null; hazards = [];
  boss.state = 'idle'; boss.introK = 1; boss.cd = 1.2;
  if (game.room.env) banner(game.room.name, ENV_INFO[game.room.env], true);
}

// ---------- Victoire ----------
function onBossDefeated(b) {
  game.mode = 'victory'; game.modeT = 0; game.victoryDone = false;
  game.hitstop = .4; hazards = [];
  game.firstKill = !progress.defeated[b.id];
  progress.kills[b.id] = (progress.kills[b.id] || 0) + 1;
  game.gain = game.firstKill ? b.def.reward : Math.round(b.def.reward / 3);
  progress.ashes += game.gain;
  game.newWeapon = null;
  if (game.firstKill) {
    progress.defeated[b.id] = true;
    const nx = game.room.next;
    if (nx && !progress.unlocked.includes(nx)) progress.unlocked.push(nx);
    const wid = Object.keys(WEAPONS).find(k => WEAPONS[k].unlock && WEAPONS[k].unlock.boss === b.id);
    if (wid && !progress.weapons.includes(wid)) { progress.weapons.push(wid); game.newWeapon = wid; }
    player.maxPotions = maxPotions();                       // la fiole gagnée est utilisable tout de suite
    player.potions = Math.min(player.potions + 1, player.maxPotions);
  }
  saveProgress();
}
function updateVictory(dt) {
  game.modeT += dt;
  if (game.modeT >= 3.4 && !game.victoryDone) {
    game.victoryDone = true;
    if (game.firstKill) openRewards();
    else { openGate(); banner(`+${game.gain} cendres`, 'Boss déjà vaincu : un tiers de la récompense', true); }
  }
}
function openGate() {
  game.mode = 'play'; game.gate.opening = true;
  if (!game.banner) banner('La grille s’ouvre…', 'Avancez vers le haut', true);
}
function updateArenaGate(dt) {
  const g = game.gate;
  if (g.opening && g.k < 1) {
    g.k = Math.min(1, g.k + dt / 1.6);
    game.shake = Math.max(game.shake, 2.5);
    if (Math.random() < dt * 30) spawnBurst(ARENA.x + rand(-GATE_W / 2, GATE_W / 2), ARENA.y - ARENA.r + 4, '#6a6050', 1, 50, 2);
  }
  if (g.k > .85 && player.y < ARENA.y - ARENA.r - 45 && game.room.next) goTo(game.room.next, 'entrance');
}

// ---------- Marchand : achats ----------
/**
 * Prix du prochain niveau d'une amélioration.
 * level = niveau actuel (0 = jamais achetée), stat = clé de UPGRADES ('force', 'sante'...).
 * Doit renvoyer un entier (nombre de cendres).
 */
function upgradeCost(stat, level) {
  return Math.round(150 * Math.pow(1.4, level));
}
function buyUpgrade(stat) {
  const lv = upLevel(stat), cost = upgradeCost(stat, lv);
  if (lv >= UPGRADES[stat].max || progress.ashes < cost) return false;
  progress.ashes -= cost; progress.upgrades[stat] = lv + 1;
  applyStats(); saveProgress();
  return true;
}
function buyWeapon(id) {
  const u = WEAPONS[id].unlock;
  if (!u || !u.cost || progress.weapons.includes(id) || progress.ashes < u.cost) return false;
  progress.ashes -= u.cost; progress.weapons.push(id); saveProgress();
  return true;
}
// Les nouvelles caractéristiques s'appliquent tout de suite au personnage
function applyStats() {
  if (!player) return;
  const cs = charStats(), p = player;
  p.hp += cs.hp - p.maxHp; p.maxHp = cs.hp; p.chip = p.hp;
  p.st = Math.min(p.st + cs.st - p.maxSt, cs.st); p.maxSt = cs.st;
}
