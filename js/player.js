'use strict';
/* =====================================================================
   JOUEUR : déplacements, actions, dégâts subis et infligés, terrain
   ===================================================================== */

function makePlayer(x, y, face = -Math.PI / 2) {
  const mp = maxPotions(), cs = charStats();
  return {
    x, y, r: 13,
    hp: cs.hp, maxHp: cs.hp, chip: cs.hp, chipDelay: 0,
    st: cs.st, maxSt: cs.st, stDelay: 0,
    potions: mp, maxPotions: mp, rage: 0,
    face, faceTarget: face, fx: Math.cos(face), fy: Math.sin(face),   // angle affiché / angle visé
    vx: 0, vy: 0, mvx: 0, mvy: 0,      // vx/vy = recul, mvx/mvy = vitesse de marche lissée
    cape: 0,                            // balancement de la cape (-1..1)
    state: 'free', t: 0, hasHit: false, healed: false, casted: false,
    rollDx: 0, rollDy: -1, flash: 0, invuln: 0, burnT: 0, hand: 1,
    buffer: null, bufferT: 0, slash: null,
  };
}

// Paramètres réels d'une attaque = base (data.js) × arme équipée × Force
function curAtk(kind) {
  const wp = weapon(), heavy = kind === 'heavy', base = P[kind], sp = wp.speed;
  return {
    dur: base.dur / sp, from: base.from / sp, to: base.to / sp,
    dmg: Math.round(base.dmg * wp.dmg * charStats().force), st: base.st * wp.st, poise: base.poise * wp.poise,
    range: wp.range + (heavy ? 16 : 0),
    arc: wp.arc * Math.PI / 180 * (heavy ? 1.25 : 1),
    lunge: ATK.lunge * (heavy ? 1.65 : 1),
  };
}

function spend(cost) { player.st = Math.max(0, player.st - cost); player.stDelay = .6; }
function endSlash() { if (player.slash) { player.slash.active = false; player.slash = null; } }
function setState(s) { endSlash(); player.state = s; player.t = 0; player.hasHit = false; }
function toFree() { endSlash(); player.state = 'free'; player.t = 0; }

// Ce que le joueur peut frapper : le boss dans une arène, le mannequin dans un lobby
function bossTargetable() { return boss && boss.state !== 'dead' && boss.state !== 'intro' && boss.z <= 20 && boss.hidden < .5; }
function meleeTargets() {
  if (game.room.type === 'arena') return bossTargetable() ? [boss] : [];
  return dummy ? [dummy] : [];
}
function hitTarget(t, dmg, poise, heavy) {
  if (t === boss) damageBoss(dmg, poise, heavy); else damageDummy(dmg, heavy);
}
function gainRage(dmg) { player.rage = Math.min(100, player.rage + dmg * .8 * (weapon().rage || 1)); }

function aimAtTarget(maxRange, maxAngle) {
  const p = player, t = meleeTargets()[0];
  if (!t) return;
  const a = Math.atan2(t.y - p.y, t.x - p.x);
  if (dist(p, t) < maxRange && Math.abs(angDiff(p.face, a)) < maxAngle) p.faceTarget = a;   // on pivote, sans téléporter l'angle
}

// Renvoie true si l'action a été consommée (même si elle échoue, ex: plus de fiole)
function startAction(act, ix, iy, il) {
  const p = player;
  if (act === 'light' || act === 'heavy') {
    if (p.st <= 0) return false;
    const A = curAtk(act);
    spend(A.st); setState(act);
    p.hand = -p.hand;                                   // dagues : on alterne les mains
    if (settings.autoAim) aimAtTarget(A.range + 90, 1.2);
    p.slash = { kind: act, x: p.x, y: p.y, fa: p.face, arc: A.arc, range: A.range, prog: 0, age: 0, active: true, flip: weapon().twin && p.hand < 0 };
    slashes.push(p.slash);
    return true;
  }
  if (act === 'roll') {
    if (p.st <= 0) return false;
    spend(P.roll.st); setState('roll');
    if (il) { p.rollDx = ix; p.rollDy = iy; } else { p.rollDx = p.fx; p.rollDy = p.fy; }
    p.faceTarget = Math.atan2(p.rollDy, p.rollDx);
    spawnBurst(p.x, p.y + 6, '#6a6050', 6, 60, 2);
    return true;
  }
  if (act === 'potion') {
    if (p.potions <= 0) { spawnText(p.x, p.y - 26, 'Plus de fiole', '#8a8275', 13); return true; }
    p.potions--; setState('drink'); p.healed = false;
    return true;
  }
  if (act === 'parry') {
    if (p.st <= 0) return false;
    spend(P.parry.st); setState('parry');
    return true;
  }
  if (act === 'spell') {
    if (p.rage < 100) { spawnText(p.x, p.y - 26, 'Fureur insuffisante', '#d07a2a', 13); return true; }
    p.rage = 0; setState('cast'); p.casted = false;
    aimAtTarget(9999, Math.PI);
    return true;
  }
  return true;
}

function killPlayer() {
  const p = player;
  p.hp = 0; setState('dead');
  game.mode = 'dead'; game.modeT = 0; game.hitstop = .25;
  progress.deaths++; saveProgress();
}

// Coup reçu. Renvoie 'dodge', 'parry', 'hit' ou 'none'
function hitPlayer(dmg, sx, sy, opt = {}) {
  const p = player;
  if (p.state === 'dead') return 'none';
  if (p.state === 'roll' && p.t >= P.roll.ifrom && p.t <= P.roll.ito) {
    spawnText(p.x, p.y - 24, 'esquive', '#9ab0c0', 12);
    return 'dodge';
  }
  // Parade : fenêtre très courte ET il faut regarder d'où vient le coup
  if (opt.parryable && p.state === 'parry' && p.t <= P.parry.window &&
      Math.abs(angDiff(p.face, Math.atan2(sy - p.y, sx - p.x))) < P.parry.cone) return 'parry';
  if (p.invuln > 0 || dmg <= 0) return 'none';

  dmg = Math.max(1, Math.round(dmg * DIFFICULTY[settings.difficulty]));
  p.hp -= dmg; p.chipDelay = .6; p.flash = .25; p.invuln = .5;
  const a = Math.atan2(p.y - sy, p.x - sx), kb = opt.kb ?? 280;
  game.hitstop = Math.max(game.hitstop, .09);
  game.shake = Math.max(game.shake, 9);
  spawnBurst(p.x, p.y, '#b3202a', 14);
  if (settings.damageNumbers) spawnText(p.x, p.y - 22, `-${dmg}`, '#ff5a5a', 16);

  if (p.hp <= 0) killPlayer();
  else {
    setState('hurt'); p.buffer = null;
    p.vx = Math.cos(a) * kb; p.vy = Math.sin(a) * kb;
  }
  return 'hit';
}

// Dégâts continus (lave, poison) : pas de recul, la roulade ne protège pas
function burnPlayer(dmg, color = '#ff8a3a') {
  const p = player;
  if (p.state === 'dead') return;
  dmg = Math.max(1, Math.round(dmg * DIFFICULTY[settings.difficulty]));
  p.hp -= dmg; p.chipDelay = .6; p.flash = Math.max(p.flash, .1);
  spawnBurst(p.x, p.y, color, 4, 70, 2);
  if (settings.damageNumbers) spawnText(p.x + rand(-8, 8), p.y - 22, `-${dmg}`, color, 12);
  if (p.hp <= 0) killPlayer();
}

function checkPlayerMelee(A, heavy) {
  const p = player;
  for (const t of meleeTargets()) {
    const d = dist(p, t);
    if (d > A.range + t.r) continue;
    const a = Math.atan2(t.y - p.y, t.x - p.x);
    if (Math.abs(angDiff(p.face, a)) > A.arc && d > t.r + p.r + 6) continue;
    p.hasHit = true;
    if (ATK.sparks) spawnBurst(t.x - Math.cos(a) * t.r, t.y - Math.sin(a) * t.r, settings.trailColor, ATK.sparks, heavy ? 280 : 220, 3);
    hitTarget(t, A.dmg, A.poise, heavy);
  }
}

// Terrain sous les pieds (arènes à éléments gênants)
function terrainAt(x, y) {
  const env = game.env;
  if (!env) return null;
  for (const z of env.zones) if (Math.hypot(x - z.x, y - z.y) < z.r) return z.type;
  return null;
}

function updatePlayer(dt) {
  const p = player;
  if (p.state === 'dead') return;
  p.flash = Math.max(0, p.flash - dt);
  p.invuln = Math.max(0, p.invuln - dt);
  if (p.chipDelay > 0) p.chipDelay -= dt; else if (p.chip > p.hp) p.chip = Math.max(p.hp, p.chip - 40 * dt);
  if (p.chip < p.hp) p.chip = p.hp;

  let ix = (down('right') ? 1 : 0) - (down('left') ? 1 : 0);
  let iy = (down('down') ? 1 : 0) - (down('up') ? 1 : 0);
  const il = Math.hypot(ix, iy);
  if (il) { ix /= il; iy /= il; }

  const terr = terrainAt(p.x, p.y), ice = game.env && game.env.ice;
  const slow = terr === 'mud' ? .55 : 1;
  if (terr === 'lava') { p.burnT -= dt; if (p.burnT <= 0) { p.burnT = .35; burnPlayer(6); if (p.state === 'dead') return; } }
  else p.burnT = 0;
  if (terr === 'mud' && il && Math.random() < dt * 8) particles.push({ x: p.x + rand(-6, 6), y: p.y + 6, vx: rand(-20, 20), vy: rand(-20, 0), life: .5, max: .5, color: '#3a4a26', size: rand(1.5, 3) });

  // Stamina
  const sprinting = p.state === 'free' && down('sprint') && il > 0 && p.st > 0;
  if (sprinting) { p.st = Math.max(0, p.st - 28 * dt); p.stDelay = .5; }
  else if (p.stDelay > 0) p.stDelay -= dt;
  else if (p.state !== 'roll') p.st = Math.min(p.maxSt, p.st + (p.state === 'free' ? 45 : 20) * dt);

  if (p.state === 'free' && p.buffer && startAction(p.buffer, ix, iy, il)) p.buffer = null;

  const s = p.state;
  if (s === 'free') {
    // Accélération et freinage progressifs (sur la glace : on glisse)
    const sp = (sprinting ? P.sprint : P.speed) * slow;
    const acc = 1 - Math.exp(-(ice ? (il ? 2.6 : 1.1) : il ? 14 : 10) * dt);
    p.mvx = lerp(p.mvx, ix * sp, acc); p.mvy = lerp(p.mvy, iy * sp, acc);
    p.x += p.mvx * dt; p.y += p.mvy * dt;
    if (il) p.faceTarget = Math.atan2(iy, ix);
  } else {
    if (ice && s !== 'roll') { p.x += p.mvx * dt; p.y += p.mvy * dt; p.mvx *= Math.exp(-2.5 * dt); p.mvy *= Math.exp(-2.5 * dt); }
    else { p.mvx = 0; p.mvy = 0; }
    p.t += dt;
    if (s === 'light' || s === 'heavy') {
      const A = curAtk(s), end = A.from + .04;
      if (p.t < end) { const k = A.lunge * slow * (1 - p.t / end); p.x += p.fx * k * dt; p.y += p.fy * k * dt; }
      if (p.slash) {
        p.slash.x = p.x; p.slash.y = p.y;
        if (p.t < A.from) p.slash.fa = p.face;
        p.slash.prog = clamp((p.t - A.from) / (A.to - A.from), 0, 1);
        if (p.t > A.to) endSlash();     // la traînée continue de s'estomper seule
      }
      if (!p.hasHit && p.t >= A.from && p.t <= A.to) checkPlayerMelee(A, s === 'heavy');
      // On peut annuler la fin d'une attaque par une roulade
      if (p.buffer === 'roll' && p.t > A.to + .06 && startAction('roll', ix, iy, il)) p.buffer = null;
      else if (p.t >= A.dur) toFree();
    } else if (s === 'roll') {
      const k = P.roll.speed * (terr === 'mud' ? .7 : 1) * (1 - (p.t / P.roll.dur) * .7);
      p.x += p.rollDx * k * dt; p.y += p.rollDy * k * dt;
      if (p.t >= P.roll.dur) {
        const keep = ice ? 1.1 : .6;               // un peu d'élan en sortie (beaucoup sur la glace)
        p.mvx = p.rollDx * P.speed * keep; p.mvy = p.rollDy * P.speed * keep;
        toFree();
      }
    } else if (s === 'drink') {
      p.x += ix * 55 * slow * dt; p.y += iy * 55 * slow * dt;
      if (il) p.faceTarget = Math.atan2(iy, ix);
      if (!p.healed && p.t >= P.drink.at) {
        p.healed = true; p.hp = Math.min(p.maxHp, p.hp + P.drink.heal);
        spawnBurst(p.x, p.y, '#7fdc8a', 16, 90, 3);
        spawnText(p.x, p.y - 24, `+${P.drink.heal}`, '#7fdc8a', 15);
      }
      if (p.t >= P.drink.dur) toFree();
    } else if (s === 'parry') {
      if (p.t >= P.parry.dur) toFree();
    } else if (s === 'cast') {
      if (!p.casted && p.t >= P.cast.at) {
        p.casted = true;
        projectiles.push({ x: p.x + p.fx * 20, y: p.y + p.fy * 20, vx: p.fx * 430, vy: p.fy * 430, r: 9, life: 1.6 });
      }
      if (p.t >= P.cast.dur) toFree();
    } else if (s === 'hurt') {
      const decay = Math.pow(.003, dt);
      p.x += p.vx * dt; p.y += p.vy * dt; p.vx *= decay; p.vy *= decay;
      if (p.t >= .38) toFree();
    }
  }

  // Bourrasques (arène du ciel)
  const g = game.env && game.env.gust;
  if (g && g.state === 'blow') { p.x += g.vx * dt; p.y += g.vy * dt; }

  // Rotation fluide : l'angle rejoint faceTarget de façon exponentielle.
  const cs = p.state;
  let turnRate = 0;
  if (cs === 'free') turnRate = TURN_SPEED;
  else if (cs === 'roll' || cs === 'cast') turnRate = 22;
  else if (cs === 'light' || cs === 'heavy') turnRate = p.t < curAtk(cs).from ? 18 : 0;
  else if (cs === 'drink' || cs === 'parry') turnRate = 6;
  const before = p.face;
  p.face += angDiff(p.face, p.faceTarget) * (1 - Math.exp(-turnRate * dt));
  p.fx = Math.cos(p.face); p.fy = Math.sin(p.face);

  // La cape se balance quand on tourne et quand on marche
  const turnVel = dt > 0 ? angDiff(before, p.face) / dt : 0;
  const walk = Math.hypot(p.mvx, p.mvy) / P.speed;
  const capeTarget = clamp(-turnVel * .12, -1, 1) + Math.sin(game.time * 11) * .25 * walk;
  p.cape = lerp(p.cape, capeTarget, 1 - Math.exp(-8 * dt));

  keepInRoom(p, p.r);
  if (boss && boss.z < 15 && boss.hidden < .5 && boss.state !== 'dead') {
    const d = dist(p, boss), m = p.r + boss.r;
    if (d < m && d > 0) { p.x = boss.x + (p.x - boss.x) / d * m; p.y = boss.y + (p.y - boss.y) / d * m; }
  }
}

// Boules de feu du joueur
function updateProjectiles(dt) {
  for (const f of projectiles) {
    f.x += f.vx * dt; f.y += f.vy * dt; f.life -= dt;
    particles.push({ x: f.x, y: f.y, vx: rand(-30, 30), vy: rand(-30, 30), life: .3, max: .3, color: '#ff8a3a', size: rand(2, 4) });
    for (const t of meleeTargets()) {
      if (dist(f, t) < f.r + t.r) {
        f.life = 0;
        spawnBurst(f.x, f.y, '#ff8a3a', 24, 220, 4);
        hitTarget(t, charStats().fire, 28, true);
        break;
      }
    }
  }
  projectiles = projectiles.filter(f => f.life > 0 && f.x > -50 && f.x < VW + 50 && f.y > -50 && f.y < VH + 50);
}

// Traînées d'épée : elles survivent à l'attaque le temps de s'estomper
function updateSlashes(dt) {
  for (const s of slashes) {
    if (!s.active) s.age += dt;
    else if (settings.trailStyle === 'eclats' && s.prog > 0 && s.prog < 1) {
      const ang = s.fa - s.arc + 2 * s.arc * s.prog, R = s.range * .85;
      particles.push({ x: s.x + Math.cos(ang) * R, y: s.y + Math.sin(ang) * R, vx: rand(-60, 60), vy: rand(-60, 60),
                       life: .35, max: .35, color: settings.trailColor, size: rand(1.5, 3) });
    }
  }
  slashes = slashes.filter(s => s.active || s.age < Math.max(.01, ATK.trailFade));
}
