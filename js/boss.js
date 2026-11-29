'use strict';
/* =====================================================================
   BOSS : moteur générique (machine à états), choix des attaques par boss,
   effets spéciaux (zones, projectiles, flaques, rayons), dégâts
   ===================================================================== */

function makeBoss(id) {
  const def = BOSSES[id];
  return {
    id, def, x: ARENA.x, y: ARENA.y - 110, r: def.r, z: 0,
    hp: def.hp, maxHp: def.hp, chip: def.hp, chipDelay: 0,
    phase: 1, state: 'idle', t: 0, face: Math.PI / 2, cd: 1.6,
    atk: null, queue: [], history: [], hasHit: false,
    flash: 0, glint: 0, poise: def.poise, maxPoise: def.poise, poiseT: 0,
    critable: false, staggerDur: 0, roared: false,
    from: null, target: null, hidden: 0, strafe: 1, strafeT: 2, trailT: 0, passT: 2,
    dmgAcc: 0, dmgAccT: 0,   // dégâts cumulés affichés au-dessus de la barre du boss
    introK: 1,               // 0 = agenouillé (intro), 1 = debout
  };
}
const phaseOf = b => b.def.phases[b.phase - 1];
const moveOf = b => b.def.moves[b.atk];
const windupOf = b => moveOf(b).windup * phaseOf(b).windup;
function recoveryOf(b) {
  let r = moveOf(b).recovery * phaseOf(b).rec;
  if (b.queue.length) r *= .45;           // enchaînement de combo plus rapide
  return r;
}
const bossDmg = (b, v) => Math.round(v * b.def.dmg);

// Tire une attaque au hasard en évitant 3 fois de suite la même
function choose(b, options) {
  const last2 = b.history.slice(-2);
  let m, n = 0;
  do { m = pick(options); } while (++n < 12 && last2.length === 2 && last2[0] === m && last2[1] === m);
  return m;
}

/* ---------- Choix des attaques : un "cerveau" par boss ----------
   b = boss, p = joueur, d = distance. Retourne la liste des attaques à enchaîner. */

// Le Veilleur du Glas (1er boss)
function chooseBossAttack(b, p, d) {
  let options;
  if (d > 230) options = ['leap', 'leap', 'toll'];
  else if (d < 130) options = ['slam', 'sweep', 'sweep', 'toll'];
  else options = ['slam', 'toll', 'leap'];
  const m = choose(b, options);
  if (b.phase === 2 && m === 'slam' && Math.random() < .5) return ['slam', 'sweep'];
  if (b.phase === 2 && m === 'sweep' && Math.random() < .35) return ['sweep', 'sweep'];
  return [m];
}

const BOSS_AI = {
  veilleur: chooseBossAttack,
  mere(b, p, d) {
    const p2 = b.phase >= 2;
    let o;
    if (d > 220) o = ['sink', 'spit', 'spit', ...(p2 ? ['bloom'] : [])];
    else if (d < 140) o = ['lash', 'lash', 'grab', 'sink'];
    else o = ['spit', 'grab', 'lash', ...(p2 ? ['bloom'] : [])];
    const m = choose(b, o);
    if (p2 && m === 'lash' && Math.random() < .5) return ['lash', 'lash'];
    if (p2 && m === 'grab' && Math.random() < .5) return ['grab', 'lash'];
    return [m];
  },
  enclume(b, p, d) {
    const ph = b.phase;
    let o;
    if (d > 240) o = ['charge', 'charge', 'eruption'];
    else if (d < 150) o = ['hammer', 'sweep', 'quake', 'sweep'];
    else o = ['hammer', 'charge', 'eruption', 'quake'];
    const m = choose(b, o);
    if (ph >= 2 && m === 'hammer' && Math.random() < .5) return ['hammer', 'quake'];
    if (ph >= 3 && m === 'charge') return ['charge', 'charge'];
    if (ph >= 3 && m === 'sweep' && Math.random() < .6) return ['sweep', 'hammer'];
    return [m];
  },
  veuve(b, p, d) {
    const ph = b.phase;
    let o;
    if (d < 120) o = ['slash', 'thrust', 'slash'];
    else if (d > 210) o = ['shards', 'thrust', 'blink', ...(ph >= 2 ? ['frost'] : [])];
    else o = ['thrust', 'blink', 'shards', ...(ph >= 2 ? ['frost'] : [])];
    const m = choose(b, o);
    if (m === 'slash' && Math.random() < (ph === 1 ? .4 : .75)) return ph >= 3 ? ['slash', 'slash', 'slash', 'thrust'] : ['slash', 'slash', 'slash'];
    if (ph >= 3 && m === 'blink') return ['blink', 'slash', 'thrust'];
    if (ph >= 2 && m === 'shards' && Math.random() < .5) return ['shards', 'blink'];
    return [m];
  },
  archonte(b, p, d) {
    const ph = b.phase;
    const o = d < 140 ? ['wingcut', 'lance', 'wingcut'] : ['lance', 'storm', 'feathers', 'dive'];
    if (ph >= 2) o.push('storm', 'dive');
    if (ph >= 4) o.push('judgement', 'judgement');
    const m = choose(b, o);
    if (ph >= 2 && m === 'lance' && Math.random() < .5) return ['lance', 'wingcut'];
    if (ph >= 3 && m === 'wingcut') return ['wingcut', 'lance', 'wingcut'];
    if (ph >= 3 && m === 'dive' && Math.random() < .5) return ['dive', 'storm'];
    if (ph >= 4 && m === 'feathers') return ['feathers', 'lance'];
    return [m];
  },
};

/* ---------- Dangers (zones, projectiles, flaques, rayons, ondes) ---------- */
function ring(x, y, maxR, speed, dmg, delay = 0) {
  return { type: 'ring', x, y, r: 10, maxR, speed, dmg, delay, thick: 18, hit: false, visual: false };
}
function visualRing(x, y, maxR, speed, thick = 10, delay = 0) {
  return { type: 'ring', x, y, r: 10, maxR, speed, dmg: 0, delay, thick, hit: true, visual: true };
}
// Zone télégraphiée : un cercle se remplit, puis frappe après `delay`
function zone(x, y, r, delay, dmg, color, extra = {}) {
  return { type: 'zone', x, y, r, t: 0, delay, dmg, color, struck: false, ...extra };
}
function shot(x, y, a, speed, r, dmg, color, extra = {}) {
  return { type: 'shot', x, y, vx: Math.cos(a) * speed, vy: Math.sin(a) * speed, a, r, dmg, color, life: 2.5, delay: 0, ...extra };
}
function pool(x, y, r, life, dps, color) { return { type: 'pool', x, y, r, life, max: life, dps, color, tick: 0 }; }
const inArenaPoint = (margin = 40) => { const a = rand(0, 6.28), r = Math.sqrt(Math.random()) * (ARENA.r - margin); return { x: ARENA.x + Math.cos(a) * r, y: ARENA.y + Math.sin(a) * r }; };

function lineTip(b, len) { return { x: b.x + Math.cos(b.face) * len, y: b.y + Math.sin(b.face) * len }; }

// Effets à l'impact (move.fx)
const BOSS_FX = {
  slam(b, mv) {
    const t = lineTip(b, mv.hit.range - 18);
    game.shake = Math.max(game.shake, 8);
    spawnBurst(t.x, t.y, '#8a7a60', 18, 200, 4);
    decals.push({ x: t.x, y: t.y, life: 3, size: 26 });
    if (b.phase >= 2) hazards.push(ring(t.x, t.y, 170, 300, bossDmg(b, 16)));
  },
  toll(b) {
    game.shake = Math.max(game.shake, 6);
    hazards.push(ring(b.x, b.y, 430, 250, bossDmg(b, 20)));
    if (b.phase >= 2) hazards.push(ring(b.x, b.y, 430, 250, bossDmg(b, 20), .45));
  },
  leapWave(b) {
    game.shake = Math.max(game.shake, 12);
    spawnBurst(b.x, b.y, '#8a7a60', 30, 260, 4);
    decals.push({ x: b.x, y: b.y, life: 3, size: 44 });
    if (b.phase >= 2) hazards.push(ring(b.x, b.y, 230, 320, bossDmg(b, 18)));
  },
  // --- Mère des Vases ---
  spit(b, mv) {
    const n = b.phase >= 2 ? 5 : 3;
    for (let i = 0; i < n; i++) {
      const a = b.face + (i - (n - 1) / 2) * .32;
      hazards.push(shot(b.x + Math.cos(a) * 24, b.y + Math.sin(a) * 24, a, 290, 8, bossDmg(b, mv.dmg), '#8ac040',
        { life: rand(.9, 1.3), pool: { r: 34, life: 4, dps: 14, color: '90,140,40' } }));
    }
  },
  emerge(b) {
    game.shake = Math.max(game.shake, 10);
    spawnBurst(b.x, b.y, '#3a4a26', 30, 240, 4);
    if (b.phase >= 2) hazards.push(ring(b.x, b.y, 220, 300, bossDmg(b, 18)));
  },
  bloom(b, mv) {
    const pts = [{ x: player.x, y: player.y }];
    for (let i = 0; i < 6; i++) pts.push(inArenaPoint(50));
    pts.forEach((q, i) => hazards.push(zone(q.x, q.y, 46, .9 + i * .07, bossDmg(b, mv.dmg), '120,200,60',
      { pool: { r: 40, life: 3.5, dps: 12, color: '90,140,40' } })));
  },
  // --- Enclume Vivante ---
  hammer(b, mv) {
    const t = lineTip(b, mv.hit.range - 18);
    game.shake = Math.max(game.shake, 11);
    spawnBurst(t.x, t.y, '#ff8a3a', 22, 240, 4);
    decals.push({ x: t.x, y: t.y, life: 3, size: 32 });
    if (b.phase >= 2) for (let i = 1; i <= 3; i++) { const q = lineTip(b, mv.hit.range * i / 3.2); hazards.push(pool(q.x, q.y, 24, 3.5, 18, '255,110,30')); }
    if (b.phase >= 3) hazards.push(ring(t.x, t.y, 200, 320, bossDmg(b, 18)));
  },
  quake(b) {
    game.shake = Math.max(game.shake, 13);
    spawnBurst(b.x, b.y, '#8a6a50', 34, 260, 4);
    for (let i = 0; i < b.phase; i++) hazards.push(ring(b.x, b.y, 430, 260, bossDmg(b, 22), i * .38));
  },
  charge() { game.shake = Math.max(game.shake, 5); },
  eruption(b, mv) {
    const n = 6 + 3 * (b.phase - 1);
    const pts = [{ x: player.x, y: player.y }];
    for (let i = 1; i < n; i++) pts.push(inArenaPoint(40));
    pts.forEach(q => hazards.push(zone(q.x, q.y, 40, rand(.8, 1.3), bossDmg(b, mv.dmg), '255,110,30',
      b.phase >= 2 ? { pool: { r: 26, life: 2.5, dps: 16, color: '255,110,30' } } : {})));
  },
  // --- Veuve de Givre ---
  shards(b, mv) {
    const n = [7, 9, 13][b.phase - 1], spread = 1.25;
    for (let i = 0; i < n; i++) {
      const a = b.face - spread / 2 + spread * i / (n - 1);
      hazards.push(shot(b.x + Math.cos(a) * 18, b.y + Math.sin(a) * 18, a, 420, 5, bossDmg(b, mv.dmg), '#bff4ff', { shard: true }));
    }
  },
  frost(b, mv) {
    const a = Math.atan2(player.y - b.y, player.x - b.x);
    for (let i = 1; i <= 9; i++) {
      const x = b.x + Math.cos(a) * i * 42, y = b.y + Math.sin(a) * i * 42;
      if (Math.hypot(x - ARENA.x, y - ARENA.y) > ARENA.r - 10) break;
      hazards.push(zone(x, y, 30, .45 + i * .08, bossDmg(b, mv.dmg), '160,220,255', { spike: true }));
    }
  },
  // --- Archonte des Nuées ---
  storm(b, mv) {
    const n = [6, 8, 10, 14][b.phase - 1];
    for (let i = 0; i < n; i++) {
      const a = rand(0, 6.28), r = i === 0 ? 0 : rand(40, 160);
      const x = clamp(player.x + Math.cos(a) * r, 0, VW), y = clamp(player.y + Math.sin(a) * r, 0, VH);
      hazards.push(zone(x, y, 38, .85 + i * .05, bossDmg(b, mv.dmg), '210,210,255', { lightning: true }));
    }
  },
  feathers(b, mv) {
    const n = 14, waves = b.phase >= 3 ? 2 : 1;
    for (let w = 0; w < waves; w++) for (let i = 0; i < n; i++) {
      const a = (i + w * .5) / n * Math.PI * 2;
      hazards.push(shot(b.x, b.y, a, 300, 5, bossDmg(b, mv.dmg), '#fff4d0', { delay: w * .35, feather: true }));
    }
  },
  dive(b) {
    game.shake = Math.max(game.shake, 14);
    spawnBurst(b.x, b.y, '#e8e4f4', 36, 300, 4);
    hazards.push(ring(b.x, b.y, 280, 340, bossDmg(b, 22)));
  },
  judgement(b, mv) {
    const dir = Math.random() < .5 ? -1 : 1, n = 3;
    for (let i = 0; i < n; i++)
      hazards.push({ type: 'beam', x: b.x, y: b.y, ang: b.face + i * Math.PI * 2 / n, spin: dir * 1.15, len: 340, w: 16,
                     life: mv.active, dmg: bossDmg(b, mv.dmg), cd: 0, t: 0 });
  },
};

function startBossAttack(name) {
  const b = boss, mv = b.def.moves[name];
  b.atk = name; b.state = 'windup'; b.t = 0; b.hasHit = false; b.glint = .25;
  b.history.push(name); if (b.history.length > 6) b.history.shift();
  b.from = null; b.target = null;
  if (mv.leap || mv.sink) { b.from = { x: b.x, y: b.y }; b.target = { x: player.x, y: player.y }; }
  if (mv.blink) {                                     // disparaît et réapparaît dans le dos du joueur
    spawnBurst(b.x, b.y, '#bff4ff', 22, 220, 3);
    const a = player.face + Math.PI;
    b.x = player.x + Math.cos(a) * 72; b.y = player.y + Math.sin(a) * 72;
    keepInArena(b, b.r);
    b.face = Math.atan2(player.y - b.y, player.x - b.x);
    spawnBurst(b.x, b.y, '#bff4ff', 22, 220, 3);
  }
}

function staggerBoss(dur, crit) {
  const b = boss;
  b.state = 'stagger'; b.t = 0; b.staggerDur = dur; b.critable = crit; b.queue = []; b.z = 0; b.hidden = 0;
  hazards = hazards.filter(h => h.type !== 'beam');
}

function onBossActive(b) {
  const mv = moveOf(b);
  if (mv.hit) game.shake = Math.max(game.shake, mv.hit.type === 'circle' ? 10 : mv.hit.type === 'line' ? 7 : 4);
  if (mv.fx && BOSS_FX[mv.fx]) BOSS_FX[mv.fx](b, mv);
}

function bossHitCheck(b, mv) {
  const p = player, h = mv.hit;
  const fx = Math.cos(b.face), fy = Math.sin(b.face);
  const rx = p.x - b.x, ry = p.y - b.y, d = Math.hypot(rx, ry);
  let inside = false;
  if (h.type === 'line') {
    const along = rx * fx + ry * fy, perp = Math.abs(rx * fy - ry * fx);
    inside = along > -p.r && along < h.range + p.r && perp < h.width + p.r;
  } else if (h.type === 'cone') {
    inside = d < h.range + p.r && (Math.abs(angDiff(b.face, Math.atan2(ry, rx))) < h.arc || d < b.r + p.r + 10);
  } else if (h.type === 'circle') {
    inside = d < h.radius + p.r;
  }
  if (!inside) return;
  b.hasHit = true;
  const res = hitPlayer(bossDmg(b, mv.dmg), b.x, b.y, { parryable: !!mv.parry });
  if (res === 'parry') {
    staggerBoss(1.8, true);
    game.shake = Math.max(game.shake, 7);
    spawnBurst((p.x + b.x) / 2, (p.y + b.y) / 2, '#ffe08a', 26, 280, 3);
    spawnText(p.x, p.y - 28, 'PARADE !', '#ffe08a', 18);
  }
}

// Effets passifs (l'Archonte fait tomber la foudre sur le joueur à partir de sa 3e phase)
function bossPassive(b, dt) {
  if (b.id !== 'archonte' || b.phase < 3 || b.state === 'stagger' || b.state === 'roar') return;
  b.passT -= dt;
  if (b.passT <= 0) {
    b.passT = b.phase >= 4 ? 1.4 : 2.2;
    hazards.push(zone(player.x, player.y, 34, .9, bossDmg(b, 24), '210,210,255', { lightning: true }));
  }
}

function updateBoss(dt) {
  const b = boss, p = player;
  b.flash = Math.max(0, b.flash - dt);
  b.glint = Math.max(0, b.glint - dt);
  if (b.dmgAccT > 0) { b.dmgAccT -= dt; if (b.dmgAccT <= 0) b.dmgAcc = 0; }
  if (b.chipDelay > 0) b.chipDelay -= dt; else if (b.chip > b.hp) b.chip = Math.max(b.hp, b.chip - b.maxHp * .35 * dt);
  if (b.poiseT > 0) b.poiseT -= dt; else b.poise = Math.min(b.maxPoise, b.poise + 30 * dt);

  const toP = Math.atan2(p.y - b.y, p.x - b.x), d = dist(b, p);
  const alive = p.state !== 'dead';
  const turn = rate => { b.face += clamp(angDiff(b.face, toP), -rate * dt, rate * dt); };
  const mv = b.atk ? moveOf(b) : null;
  if (!(b.state === 'windup' && mv && mv.sink)) b.hidden = Math.max(0, b.hidden - dt * 4);
  if (alive && b.state !== 'dead') bossPassive(b, dt);

  switch (b.state) {
    case 'idle': {
      turn(3.2);
      const sp = 60 * b.def.speed * phaseOf(b).speed;
      if (alive && d > b.r + p.r + 60) { b.x += Math.cos(toP) * sp * dt; b.y += Math.sin(toP) * sp * dt; }
      if (alive && b.def.strafe) {                       // tourne autour du joueur
        b.strafeT -= dt; if (b.strafeT <= 0) { b.strafe = -b.strafe; b.strafeT = rand(1, 2.2); }
        b.x += Math.cos(toP + Math.PI / 2) * sp * .7 * b.strafe * dt; b.y += Math.sin(toP + Math.PI / 2) * sp * .7 * b.strafe * dt;
      }
      const next = b.def.phases[b.phase];
      if (next && b.hp <= b.maxHp * next.at) { b.state = 'roar'; b.t = 0; b.roared = false; b.queue = []; break; }
      b.cd -= dt;
      if (b.cd <= 0 && alive) {
        if (!b.queue.length) b.queue = BOSS_AI[b.id](b, p, d).slice();
        startBossAttack(b.queue.shift());
      }
      break;
    }
    case 'windup': {
      const wu = windupOf(b);
      b.t += dt;
      if (b.t < wu * mv.track) {
        turn(mv.dash ? 5.5 : 4.5);
        if (b.target) { b.target.x = p.x; b.target.y = p.y; keepInArena(b.target, b.r); }
      }
      if (mv.leap) {
        const e = ease(clamp((b.t - wu * .3) / (wu * .7), 0, 1));
        b.x = lerp(b.from.x, b.target.x, e); b.y = lerp(b.from.y, b.target.y, e);
        b.z = Math.sin(clamp(b.t / wu, 0, 1) * Math.PI) * mv.leap;
      }
      if (mv.sink) {                                     // s'enfonce dans la vase, file sous le sol, ressort
        const k = b.t / wu;
        b.hidden = clamp(k / .25, 0, 1) * (k < .85 ? 1 : clamp((1 - k) / .15, 0, 1));
        const e = ease(clamp((k - .2) / .6, 0, 1));
        b.x = lerp(b.from.x, b.target.x, e); b.y = lerp(b.from.y, b.target.y, e);
        if (Math.random() < dt * 25) particles.push({ x: b.x + rand(-14, 14), y: b.y + rand(-8, 8), vx: 0, vy: rand(-30, -10), life: .5, max: .5, color: '#4a5a30', size: rand(2, 4) });
      }
      if (b.t >= wu) { b.state = 'active'; b.t = 0; b.hasHit = false; b.z = 0; if (mv.sink) b.hidden = 0; onBossActive(b); }
      break;
    }
    case 'active': {
      b.t += dt;
      if (mv.dash) {
        b.x += Math.cos(b.face) * mv.dash * dt; b.y += Math.sin(b.face) * mv.dash * dt;
        if (Math.random() < dt * 40) spawnBurst(b.x, b.y + 8, '#6a6050', 1, 60, 2);
        if (b.atk === 'charge' && b.phase >= 3) { b.trailT -= dt; if (b.trailT <= 0) { b.trailT = .12; hazards.push(pool(b.x, b.y, 22, 2.5, 16, '255,110,30')); } }
      }
      if (!b.hasHit && alive && mv.hit) bossHitCheck(b, mv);
      if (b.state === 'active' && b.t >= mv.active) { b.state = 'recovery'; b.t = 0; }
      break;
    }
    case 'recovery':
      b.t += dt;
      if (b.t >= recoveryOf(b)) {
        if (b.queue.length && alive) startBossAttack(b.queue.shift());
        else { const c = phaseOf(b).cd; b.queue = []; b.state = 'idle'; b.cd = rand(c[0], c[1]); }
      }
      break;
    case 'stagger':
      b.t += dt;
      if (b.t >= b.staggerDur) { b.state = 'idle'; b.critable = false; b.cd = .35; }
      break;
    case 'roar':
      b.t += dt;
      if (!b.roared && b.t >= .6) {
        b.roared = true; b.phase++;
        game.shake = 16; game.flashSky = b.id === 'archonte' ? 1 : 0;
        hazards = hazards.filter(h => h.type !== 'beam');
        hazards.push(visualRing(b.x, b.y, 340, 520));
        spawnBurst(b.x, b.y, `rgb(${b.def.pal.aura})`, 40, 300, 4);
        if (alive && d < 260 && !(p.state === 'roll' && p.t <= P.roll.ito)) {
          setState('hurt'); p.vx = Math.cos(toP) * 520; p.vy = Math.sin(toP) * 520;
        }
        banner(`Phase ${b.phase}`, b.def.name);
      }
      if (b.t >= 1.7) { b.state = 'idle'; b.cd = .4; }
      break;
    case 'dead':
      b.t += dt;
      if (Math.random() < .6) particles.push({ x: b.x + rand(-25, 25), y: b.y + rand(-20, 20), vx: rand(-15, 15), vy: rand(-90, -40), life: 1.2, max: 1.2, color: '#ff9a4a', size: rand(1, 3) });
      break;
  }
  keepInArena(b, b.r);
}

function damageBoss(dmg, poise, heavy) {
  const b = boss;
  if (b.state === 'dead' || b.state === 'intro') return;
  let crit = false;
  const mult = charStats().vengeance;
  if (b.state === 'stagger' && b.critable) {
    crit = true; dmg *= mult; b.critable = false;
    b.staggerDur = b.t + .6; // il se relève peu après la riposte
  }
  dmg = Math.round(dmg);
  b.hp -= dmg; b.flash = .1; b.chipDelay = .7;
  b.dmgAcc += dmg; b.dmgAccT = 2.2;
  gainRage(dmg);

  if (b.state !== 'stagger' && b.state !== 'roar') {
    b.poise -= poise; b.poiseT = 2.5;
    if (b.poise <= 0) {
      b.poise = b.maxPoise; staggerBoss(1.2, false);
      spawnText(b.x, b.y - b.r - 30, 'POSTURE BRISÉE', '#c9a35a', 14);
    }
  }
  game.hitstop = Math.max(game.hitstop, (crit ? .18 : heavy ? .1 : .05) * ATK.hitstop / 100);
  game.shake = Math.max(game.shake, crit ? 12 : heavy ? 6 : 3);
  spawnBurst(b.x, b.y, crit ? '#ffd27a' : '#e8e0d0', crit ? 26 : 8);
  if (crit) spawnText(b.x, b.y - b.r - 12, settings.damageNumbers ? `VENGEANCE ×${mult.toFixed(2).replace(/\.?0+$/, '')}  ${dmg}` : 'VENGEANCE', '#ffd27a', 18);
  else if (settings.damageNumbers) spawnText(b.x + rand(-12, 12), b.y - b.r - 12, `${dmg}`, '#ffffff', 15);

  if (b.hp <= 0) {
    b.hp = 0; b.state = 'dead'; b.t = 0; b.z = 0; b.hidden = 0;
    onBossDefeated(b);
  }
}

function updateHazards(dt) {
  const p = player, alive = p.state !== 'dead', add = [];
  for (const h of hazards) {
    if (h.type === 'ring') {
      if (h.delay > 0) { h.delay -= dt; continue; }
      h.r += h.speed * dt;
      if (!h.hit && alive && Math.abs(dist(p, h) - h.r) < h.thick / 2 + p.r) { h.hit = true; hitPlayer(h.dmg, h.x, h.y, { kb: 200 }); }
      h.done = h.r >= h.maxR;
    } else if (h.type === 'zone') {
      h.t += dt;
      if (!h.struck && h.t >= h.delay) {
        h.struck = true;
        game.shake = Math.max(game.shake, 5);
        if (h.lightning) game.flashSky = Math.max(game.flashSky, .45);
        spawnBurst(h.x, h.y, `rgb(${h.color})`, 14, 200, 3);
        if (alive && dist(p, h) < h.r + p.r) hitPlayer(h.dmg, h.x, h.y, { kb: 220 });
        if (h.pool) add.push(pool(h.x, h.y, h.pool.r, h.pool.life, h.pool.dps, h.pool.color));
      }
      h.done = h.t > h.delay + .4;
    } else if (h.type === 'shot') {
      if (h.delay > 0) { h.delay -= dt; continue; }
      h.x += h.vx * dt; h.y += h.vy * dt; h.life -= dt;
      let end = h.life <= 0 || Math.hypot(h.x - ARENA.x, h.y - ARENA.y) > ARENA.r;
      if (!end && alive && dist(p, h) < h.r + p.r) end = hitPlayer(h.dmg, h.x - h.vx * .05, h.y - h.vy * .05, { kb: 160 }) !== 'dodge';
      if (end) {
        h.done = true;
        spawnBurst(h.x, h.y, h.color, 6, 100, 2);
        if (h.pool) add.push(pool(h.x, h.y, h.pool.r, h.pool.life, h.pool.dps, h.pool.color));
      }
    } else if (h.type === 'pool') {
      h.life -= dt;
      if (alive && dist(p, h) < h.r) { h.tick -= dt; if (h.tick <= 0) { h.tick = .4; burnPlayer(h.dps * .4, `rgb(${h.color})`); } }
      h.done = h.life <= 0;
    } else if (h.type === 'beam') {
      h.life -= dt; h.t += dt; h.cd -= dt;
      if (boss) { h.x = boss.x; h.y = boss.y; }
      const on = h.t > .45;                              // il se charge un instant avant de blesser
      if (on) h.ang += h.spin * dt;
      if (on && h.cd <= 0 && alive) {
        const dx = Math.cos(h.ang), dy = Math.sin(h.ang), rx = p.x - h.x, ry = p.y - h.y;
        const along = rx * dx + ry * dy, perp = Math.abs(rx * dy - ry * dx);
        if (along > 0 && along < h.len && perp < h.w / 2 + p.r && hitPlayer(h.dmg, h.x, h.y, { kb: 240 }) === 'hit') h.cd = .7;
      }
      h.done = h.life <= 0 || !boss || boss.state === 'dead';
    }
  }
  hazards = hazards.filter(h => !h.done).concat(add);
}
