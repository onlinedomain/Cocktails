'use strict';
/* =====================================================================
   CŒUR : outils, sauvegardes, caractéristiques, clavier, état global, effets
   ===================================================================== */

// ---------- Outils ----------
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const lerp = (a, b, t) => a + (b - a) * t;
const rand = (a, b) => a + Math.random() * (b - a);
const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
const ease = k => k < .5 ? 2 * k * k : 1 - Math.pow(-2 * k + 2, 2) / 2;
const angDiff = (a, b) => { let d = b - a; while (d > Math.PI) d -= 2 * Math.PI; while (d < -Math.PI) d += 2 * Math.PI; return d; };
const lerpAngle = (a, b, t) => a + angDiff(a, b) * t;
const hexToRgb = hex => { const n = parseInt(hex.slice(1), 16); return `${n >> 16 & 255},${n >> 8 & 255},${n & 255}`; };
function seeded(seed) { let s = (seed % 2147483646) + 1; return () => (s = (s * 16807) % 2147483647) / 2147483647; }
const pick = list => list[Math.floor(Math.random() * list.length)];

// ---------- Canvas ----------
const cv = document.getElementById('game');
let ctx = cv.getContext('2d');
// Permet de réutiliser toutes les fonctions de dessin sur un autre canvas (aperçus des menus)
function withCtx(c, fn) { const old = ctx; ctx = c; try { fn(); } finally { ctx = old; } }
let W = innerWidth, H = innerHeight, DPR = 1;     // taille réelle de l'écran (px CSS)
let UI = 1, UW = W, UH = H;                        // échelle et taille de l'interface
const VIEW = { s: 1, ox: 0, oy: 0 };               // transformation monde -> écran

function circle(x, y, r) { ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); }
function ellipse(x, y, rx, ry, rot = 0) { ctx.beginPath(); ctx.ellipse(x, y, rx, ry, rot, 0, Math.PI * 2); }
function sector(x, y, r, a0, a1) { ctx.beginPath(); ctx.moveTo(x, y); ctx.arc(x, y, r, a0, a1); ctx.closePath(); }

// ---------- Stockage (localStorage peut être indisponible : on ne plante jamais) ----------
const store = {
  get(key, def) { try { const v = localStorage.getItem(key); return v ? JSON.parse(v) : def; } catch { return def; } },
  set(key, val) { try { localStorage.setItem(key, JSON.stringify(val)); } catch { /* stockage indisponible */ } },
  del(key) { try { localStorage.removeItem(key); } catch { /* idem */ } },
};

// Réglages globaux (communs à toutes les sauvegardes)
function mergeSettings(s) {
  const out = { ...DEFAULT_SETTINGS, ...s, keys: { ...DEFAULT_KEYS, ...(s.keys || {}) } };
  if (!TRAIL_STYLES[out.trailStyle]) out.trailStyle = DEFAULT_SETTINGS.trailStyle;
  if (s.atk && s.atk.trailColor && !s.trailColor) out.trailColor = s.atk.trailColor;   // ancienne version
  delete out.atk;
  return out;
}
const settings = mergeSettings(store.get('cendres-settings', {}));
const KB = settings.keys;                           // KB.light = touche de l'attaque légère, etc.
function saveSettings() { store.set('cendres-settings', settings); }

// ---------- Sauvegardes (3 emplacements) ----------
const slotKey = i => `cendres-save-${i}`;
function normalizeProgress(d) {
  const base = newProgress(), p = Object.assign(base, d);
  p.upgrades = { ...newProgress().upgrades, ...(d.upgrades || {}) };
  if (!BODY_STYLES[p.body]) p.body = 'chevalier';
  p.weapons = (p.weapons || []).filter(w => WEAPONS[w]);
  if (!p.weapons.includes('katana')) p.weapons.unshift('katana');
  if (!p.weapons.includes(p.weapon)) p.weapon = 'katana';
  if (DEMO) p.unlocked = [...LOBBY_ORDER];
  if (!ROOMS[p.lastLobby] || ROOMS[p.lastLobby].type !== 'lobby') p.lastLobby = 'parvis';
  return p;
}
function readSlot(i) { const d = store.get(slotKey(i), null); return d && d.created ? normalizeProgress(d) : null; }
let slot = -1;                                       // emplacement actif (-1 = aucun, écran titre)
let progress = newProgress();
function saveProgress() { if (slot < 0) return; progress.updated = Date.now(); store.set(slotKey(slot), progress); }
function useSlot(i, data) { slot = i; progress = data; settings.lastSlot = i; saveSettings(); }

const maxPotions = () => BASE_POTIONS + Object.keys(progress.defeated).length;
const upLevel = k => progress.upgrades[k] || 0;
// Caractéristiques réelles du personnage (base + améliorations)
function charStats() {
  return {
    hp: BASE_STATS.hp + UPGRADES.sante.per * upLevel('sante'),
    st: BASE_STATS.st + UPGRADES.stamina.per * upLevel('stamina'),
    force: BASE_STATS.force + UPGRADES.force.per * upLevel('force'),
    vengeance: BASE_STATS.vengeance + UPGRADES.vengeance.per * upLevel('vengeance'),
    fire: BASE_STATS.fire + UPGRADES.brasier.per * upLevel('brasier'),
  };
}
const weapon = () => WEAPONS[progress.weapon] || WEAPONS.katana;

// ---------- Clavier ----------
const keys = {}, pressed = {};
const down = act => !!keys[KB[act]];               // action maintenue
const tapped = act => !!pressed[KB[act]];          // action appuyée cette image
addEventListener('keydown', e => {
  const k = e.key.toLowerCase();
  if (ui.binding) { e.preventDefault(); captureBinding(k); return; }   // menu "Touches" en écoute
  if (k === 'escape') { e.preventDefault(); onEscape(); return; }
  if (k === KB.help) { e.preventDefault(); if (!ui.open) showHelp(true); return; }
  if (ui.open) return;                      // un menu est ouvert : il garde le clavier
  if (!keys[k]) pressed[k] = true;
  keys[k] = true;
  if (k.startsWith('arrow') || k === ' ' || k === 'enter' || k === 'tab' || /^f\d+$/.test(k)) e.preventDefault();
});
addEventListener('keyup', e => {
  const k = e.key.toLowerCase();
  keys[k] = false;
  if (k === KB.help) showHelp(false);
});
addEventListener('blur', () => {
  for (const k in keys) keys[k] = false;
  showHelp(false);
  if (!ui.open && game.mode !== 'intro') openUI('menu');   // pause auto si on change de fenêtre
});

// ---------- État global ----------
const game = {
  mode: 'play',          // 'play' | 'intro' | 'dead' | 'victory'
  modeT: 0, time: 0, hitstop: 0, shake: 0, flashSky: 0,
  banner: null, transition: null, prompt: null,
  roomId: 'parvis', room: ROOMS.parvis, shape: null, env: null,
  gate: { k: 0, opening: false },
  intro: null, firstKill: false, victoryDone: false, ambAcc: 0, saveT: 0,
};
let player = null, boss = null, dummy = null;
let hazards = [], projectiles = [], particles = [], texts = [], decals = [], ambient = [], slashes = [];

// ---------- Effets ----------
function spawnBurst(x, y, color, n, speed = 160, size = 3) {
  for (let i = 0; i < n; i++) {
    const a = rand(0, Math.PI * 2), s = rand(.3, 1) * speed;
    particles.push({ x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s, life: rand(.25, .6), max: .6, color, size: rand(1, size) });
  }
}
function spawnText(x, y, txt, color, size = 15) { texts.push({ x, y, txt, color, size, life: 1 }); }

function updateFx(dt) {
  for (const q of particles) { q.x += q.vx * dt; q.y += q.vy * dt; q.vx *= .92; q.vy *= .92; q.life -= dt; }
  particles = particles.filter(q => q.life > 0);
  for (const t of texts) { t.y -= 28 * dt; t.life -= dt; }
  texts = texts.filter(t => t.life > 0);
  for (const d of decals) d.life -= dt;
  decals = decals.filter(d => d.life > 0);
  game.flashSky = Math.max(0, game.flashSky - dt * 3);
}
