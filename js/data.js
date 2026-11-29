'use strict';
/* =====================================================================
   DONNÉES DU JEU : constantes, armes, boss, thèmes, salles, réglages.
   Tout ce qui se "règle" sans toucher à la logique est ici.
   ===================================================================== */

const VW = 960, VH = 600;                 // taille "logique" du monde (mise à l'échelle de l'écran)
const SERIF = '"Cinzel", Georgia, serif';
const TURN_SPEED = 17;                    // vitesse de rotation du personnage (fixée)
const BASE_POTIONS = 3;                   // fioles au début ; +1 par nouveau boss vaincu
const DEMO = true;                        // version démo : tous les téléporteurs sont ouverts
const SLOTS = 3;                          // emplacements de sauvegarde

const ARENA = { x: VW / 2, y: VH / 2 + 10, r: 255 };          // arène circulaire
const LOBBY_SHAPE = { cx: VW / 2, cy: 335, rx: 330, ry: 215 }; // lobby : ellipse déformée (voir world.js)
const GATE_W = 84;                                             // largeur des grilles
const LOBBY_POS = {                                            // positions relatives au centre du lobby
  dummy:      { x: -165, y: -60 },
  bonfire:    { x: 0,    y: 55 },
  teleporter: { x: -180, y: 100 },
  merchant:   { x: 180,  y: 95 },
};

// Réglages d'attaque fixés (on ne choisit plus que le style et la couleur de la traînée)
const ATK = { lunge: 100, hitstop: 0, trailWidth: 2, trailFade: .03, sparks: 0, glow: 30 };
const TRAIL_STYLES = { croissant: 'Croissant', arc: 'Arc simple', eclats: 'Éclats' };

// Actions du joueur (durées en secondes, avant le multiplicateur de vitesse de l'arme)
const P = {
  speed: 165, sprint: 255,
  light: { dur: .38, from: .12, to: .20, dmg: 11, st: 14, poise: 8 },
  heavy: { dur: .90, from: .48, to: .58, dmg: 28, st: 30, poise: 34 },
  roll:  { dur: .42, ifrom: .03, ito: .32, speed: 340, st: 24 },
  drink: { dur: 1.05, at: .65, heal: 45 },
  parry: { dur: .70, window: .12, st: 22, cone: 1.3 },   // fenêtre courte + il faut faire face au coup
  cast:  { dur: .55, at: .28 },
};

// Caractéristiques de base et améliorations achetables chez le marchand
const BASE_STATS = { hp: 100, st: 100, force: 1, vengeance: 2.5, fire: 42 };
const UPGRADES = {
  force:     { name: 'Force',     desc: '+6 % de dégâts par niveau',              per: .06, max: 10, icon: 'sword' },
  sante:     { name: 'Santé',     desc: '+10 PV maximum par niveau',              per: 10,  max: 10, icon: 'heart' },
  stamina:   { name: 'Stamina',   desc: '+10 stamina maximum par niveau',         per: 10,  max: 10, icon: 'bolt' },
  vengeance: { name: 'Vengeance', desc: 'Riposte après parade : +0,25 × par niveau', per: .25, max: 10, icon: 'shield' },
  brasier:   { name: 'Brasier',   desc: '+8 dégâts de boule de feu par niveau',   per: 8,   max: 10, icon: 'flame' },
};

// Armes : dmg/speed/st/poise sont des multiplicateurs, range en px, arc en degrés (de chaque côté)
const WEAPONS = {
  katana:  { name: 'Katana',          desc: 'Rapide et précis',          dmg: 1.00, speed: 1.15, range: 60, arc: 45, st: 1.00, poise: 1.0, unlock: null },
  longue:  { name: 'Épée longue',     desc: 'Équilibrée, frappe franche', dmg: 1.15, speed: 1.00, range: 62, arc: 50, st: 1.05, poise: 1.2, unlock: { boss: 'veilleur' } },
  runique: { name: 'Lame runique',    desc: 'Nourrit la fureur',          dmg: 1.10, speed: 1.05, range: 64, arc: 48, st: 1.00, poise: 1.0, rage: 1.6, unlock: { boss: 'mere' } },
  espadon: { name: 'Espadon',         desc: 'Large et lent',              dmg: 1.50, speed: .82,  range: 74, arc: 55, st: 1.35, poise: 1.7, unlock: { boss: 'enclume' } },
  lourde:  { name: 'Fend-Montagne',   desc: 'Épée lourde, coups dévastateurs', dmg: 2.10, speed: .62, range: 82, arc: 60, st: 1.75, poise: 2.6, unlock: { cost: 2400 } },
  dagues:  { name: 'Dagues jumelles', desc: 'Deux lames, rafales de coups',    dmg: .60, speed: 1.65, range: 46, arc: 42, st: .60, poise: .5, twin: true, unlock: { cost: 1600 } },
};

const DIFFICULTY = { facile: .6, normal: 1, difficile: 1.4 };   // multiplicateur des dégâts subis

/* ---------- Boss ----------
   Chaque attaque : windup (télégraphe), active (moment où ça touche), recovery (fenêtre de punition),
   hit = forme du coup { type: 'line'|'cone'|'circle', ... }, track = part du windup où il vise encore,
   parry = parable, dash = vitesse de ruée pendant l'active, leap/sink/blink = déplacements spéciaux,
   fx = effet déclenché à l'impact (boss.js > BOSS_FX). phases[i].at = seuil de PV (fraction). */
const BOSSES = {
  veilleur: {
    name: 'Le Veilleur du Glas', title: 'Sentinelle du premier glas', look: 'bell', horns: 'ram',
    hp: 750, r: 32, dmg: 1, speed: 1, poise: 90, reward: 800,
    pal: { armor: '#2b2730', armorLight: '#4a4552', cloak: '#100c12', aura: '70,20,10',
           eyes: '#ffb347', eyes2: '#ff4a2a', bell: '#a8843f', bellDark: '#2e200e', rune: '#ffcf7a' },
    phases: [{ at: 1, speed: 1, windup: 1, rec: 1, cd: [.55, 1.2] },
             { at: .5, speed: 1.3, windup: .85, rec: .8, cd: [.25, .7] }],
    moves: {
      slam:  { windup: .80, active: .12, recovery: .95, dmg: 34, hit: { type: 'line', range: 135, width: 34 }, track: .65, parry: true, fx: 'slam' },
      sweep: { windup: .65, active: .16, recovery: .75, dmg: 24, hit: { type: 'cone', range: 118, arc: 1.75 }, track: .60, parry: true },
      toll:  { windup: .95, active: .10, recovery: 1.0, dmg: 20, hit: null, track: 0, fx: 'toll', tele: 'rings' },
      leap:  { windup: 1.05, active: .10, recovery: 1.15, dmg: 38, hit: { type: 'circle', radius: 85 }, track: .55, leap: 80, fx: 'leapWave' },
    },
  },
  mere: {
    name: 'La Mère des Vases', title: 'Elle berce les noyés', look: 'hag',
    hp: 1100, r: 30, dmg: 1.1, speed: 1.05, poise: 90, reward: 1200,
    pal: { body: '#2a3322', bodyLight: '#4a5a36', hair: '#141c10', skin: '#8a9a78', aura: '40,80,20', eyes: '#d8ff6a', eyes2: '#ff6a3a', ooze: '90,140,40' },
    phases: [{ at: 1, speed: 1, windup: 1, rec: 1, cd: [.6, 1.2] },
             { at: .5, speed: 1.25, windup: .85, rec: .8, cd: [.35, .8] }],
    moves: {
      lash:  { windup: .60, active: .14, recovery: .70, dmg: 24, hit: { type: 'cone', range: 150, arc: .75 }, track: .7, parry: true },
      grab:  { windup: .55, active: .32, recovery: .80, dmg: 26, hit: { type: 'circle', radius: 46 }, track: .9, parry: true, dash: 480 },
      spit:  { windup: .70, active: .10, recovery: .80, dmg: 16, hit: null, track: 1, fx: 'spit' },
      sink:  { windup: 1.30, active: .12, recovery: 1.0, dmg: 30, hit: { type: 'circle', radius: 80 }, track: .75, sink: true, fx: 'emerge' },
      bloom: { windup: .90, active: .10, recovery: 1.0, dmg: 28, hit: null, track: 0, fx: 'bloom' },
    },
  },
  enclume: {
    name: "L'Enclume Vivante", title: 'Forgée dans le métal des cloches fondues', look: 'golem',
    hp: 1500, r: 38, dmg: 1.25, speed: .9, poise: 140, reward: 1800,
    pal: { stone: '#2a2422', stoneLight: '#4a403a', magma: '255,110,30', aura: '120,40,0', eyes: '#ffb040', eyes2: '#ffffff', metal: '#4a4a52' },
    phases: [{ at: 1, speed: 1, windup: 1, rec: 1, cd: [.6, 1.2] },
             { at: .66, speed: 1.15, windup: .9, rec: .85, cd: [.4, .9] },
             { at: .33, speed: 1.35, windup: .78, rec: .7, cd: [.2, .6] }],
    moves: {
      hammer:   { windup: .85, active: .12, recovery: .95, dmg: 40, hit: { type: 'line', range: 150, width: 40 }, track: .65, parry: true, fx: 'hammer' },
      sweep:    { windup: .70, active: .16, recovery: .80, dmg: 30, hit: { type: 'cone', range: 130, arc: 1.9 }, track: .6, parry: true },
      quake:    { windup: 1.0, active: .10, recovery: 1.1, dmg: 30, hit: { type: 'circle', radius: 72 }, track: 0, fx: 'quake', tele: 'rings' },
      charge:   { windup: .80, active: .70, recovery: 1.0, dmg: 34, hit: { type: 'circle', radius: 56 }, track: .9, dash: 520, fx: 'charge' },
      eruption: { windup: .90, active: .10, recovery: .90, dmg: 32, hit: null, track: 0, fx: 'eruption' },
    },
  },
  veuve: {
    name: 'La Veuve de Givre', title: 'Elle danse sur la glace de ses époux', look: 'widow',
    hp: 1400, r: 22, dmg: 1.2, speed: 1.7, poise: 70, reward: 2400, strafe: true,
    pal: { gown: '#1c2c48', gownLight: '#5a80b0', hair: '#e8f2ff', ice: '#9ae0ff', aura: '60,120,200', eyes: '#bff4ff', eyes2: '#ffffff' },
    phases: [{ at: 1, speed: 1, windup: 1, rec: 1, cd: [.35, .8] },
             { at: .66, speed: 1.1, windup: .85, rec: .85, cd: [.25, .6] },
             { at: .33, speed: 1.25, windup: .72, rec: .7, cd: [.1, .4] }],
    moves: {
      slash:  { windup: .36, active: .12, recovery: .50, dmg: 20, hit: { type: 'cone', range: 100, arc: 1.2 }, track: .8, parry: true },
      thrust: { windup: .42, active: .18, recovery: .60, dmg: 26, hit: { type: 'line', range: 120, width: 16 }, track: .85, parry: true, dash: 380 },
      shards: { windup: .55, active: .10, recovery: .70, dmg: 16, hit: null, track: 1, fx: 'shards' },
      blink:  { windup: .45, active: .12, recovery: .55, dmg: 24, hit: { type: 'cone', range: 95, arc: 1.4 }, track: .5, parry: true, blink: true },
      frost:  { windup: .70, active: .10, recovery: .80, dmg: 26, hit: null, track: 1, fx: 'frost' },
    },
  },
  archonte: {
    name: "L'Archonte des Nuées", title: 'Ce qui sonne au-dessus du ciel', look: 'archon',
    hp: 2200, r: 34, dmg: 1.4, speed: 1.3, poise: 160, reward: 5000,
    pal: { armor: '#c8b890', armorLight: '#fff4d0', robe: '#e8e4f4', wing: '#f4f0ff', aura: '200,190,255', eyes: '#fff6c0', eyes2: '#ff4a6a', halo: '#ffe8a0' },
    phases: [{ at: 1, speed: 1, windup: 1, rec: 1, cd: [.4, .9] },
             { at: .75, speed: 1.1, windup: .88, rec: .85, cd: [.3, .7] },
             { at: .5, speed: 1.2, windup: .78, rec: .75, cd: [.2, .55] },
             { at: .25, speed: 1.35, windup: .66, rec: .6, cd: [.1, .35] }],
    moves: {
      lance:     { windup: .50, active: .16, recovery: .65, dmg: 34, hit: { type: 'line', range: 190, width: 22 }, track: .8, parry: true, dash: 300 },
      wingcut:   { windup: .50, active: .16, recovery: .65, dmg: 30, hit: { type: 'cone', range: 125, arc: 2.6 }, track: .6, parry: true },
      storm:     { windup: .70, active: .10, recovery: .70, dmg: 32, hit: null, track: 0, fx: 'storm' },
      feathers:  { windup: .60, active: .10, recovery: .70, dmg: 20, hit: null, track: 1, fx: 'feathers' },
      dive:      { windup: 1.20, active: .10, recovery: 1.0, dmg: 44, hit: { type: 'circle', radius: 100 }, track: .8, leap: 520, fx: 'dive' },
      judgement: { windup: .90, active: 2.6, recovery: 1.0, dmg: 30, hit: null, track: 1, fx: 'judgement' },
    },
  },
};

/* ---------- Thèmes visuels ----------
   style : 'stone' (défaut), 'swamp', 'forge', 'ice', 'sky'. De plus en plus inquiétants. */
const THEMES = {
  parvis:    { bg: '#0a0809', floorIn: '#423b34', floorOut: '#221e1b', line: 'rgba(0,0,0,.30)', wall: '#1d1a21', wallLight: '#2c2733', carpet: '#5a1e1e',
               torch: '255,160,70', bones: 0, skulls: 0, blood: 0, candles: 12, veins: 0, chains: false, ambient: 'dust', fog: 0, fogColor: '40,30,30', vignette: '0,0,0', vignetteA: .6, pulse: 0 },
  beffroi:   { bg: '#060508', floorIn: '#3a3530', floorOut: '#1a1816', line: 'rgba(0,0,0,.35)', wall: '#18151b', wallLight: '#26222b',
               torch: '255,140,55', bones: 16, skulls: 5, blood: 3, veins: 0, chains: true, ambient: 'dust', fog: .12, fogColor: '30,26,30', vignette: '0,0,0', vignetteA: .72, pulse: 0 },
  lanternes: { bg: '#050706', floorIn: '#333a2c', floorOut: '#141812', line: 'rgba(0,0,0,.32)', wall: '#141a15', wallLight: '#222b22', carpet: '#2c3320',
               torch: '220,210,110', bones: 6, skulls: 2, blood: 0, candles: 14, veins: 0, chains: false, ambient: 'spores', fog: .14, fogColor: '30,50,30', vignette: '0,10,0', vignetteA: .72, pulse: 0 },
  tourbiere: { style: 'swamp', bg: '#030503', floorIn: '#2c3524', floorOut: '#10140c', line: 'rgba(0,0,0,.3)', wall: '#121810', wallLight: '#1e2619',
               torch: '160,220,90', bones: 18, skulls: 8, blood: 0, veins: 0, chains: false, ambient: 'spores', fog: .3, fogColor: '40,60,30', vignette: '0,15,0', vignetteA: .84, pulse: .3 },
  saule:     { bg: '#070506', floorIn: '#352e2b', floorOut: '#171313', line: 'rgba(0,0,0,.38)', wall: '#191418', wallLight: '#261e24', carpet: '#341414',
               torch: '235,115,55', bones: 8, skulls: 3, blood: 3, candles: 16, veins: 4, chains: true, ambient: 'ash', fog: .12, fogColor: '35,25,25', vignette: '12,0,0', vignetteA: .75, pulse: 0 },
  forge:     { style: 'forge', bg: '#080302', floorIn: '#3a2a22', floorOut: '#140806', line: 'rgba(0,0,0,.45)', wall: '#1c0d08', wallLight: '#2e170e',
               torch: '255,110,40', bones: 12, skulls: 6, blood: 4, veins: 22, chains: true, ambient: 'embers', fog: .2, fogColor: '70,20,5', vignette: '60,10,0', vignetteA: .84, pulse: .8 },
  givre:     { bg: '#05070a', floorIn: '#3a4450', floorOut: '#161c24', line: 'rgba(0,0,0,.3)', wall: '#151b24', wallLight: '#26303c', carpet: '#1c2a3c',
               torch: '150,200,255', bones: 6, skulls: 3, blood: 0, candles: 14, veins: 0, chains: true, ambient: 'snow', fog: .12, fogColor: '60,80,100', vignette: '0,5,20', vignetteA: .75, pulse: 0 },
  lac:       { style: 'ice', bg: '#03050a', floorIn: '#58708a', floorOut: '#1a2434', line: 'rgba(220,240,255,.10)', wall: '#121a26', wallLight: '#22304a',
               torch: '140,200,255', bones: 10, skulls: 7, blood: 3, veins: 0, chains: true, ambient: 'snow', fog: .2, fogColor: '90,120,160', vignette: '0,10,30', vignetteA: .84, pulse: 0 },
  nues:      { bg: '#0a0c18', floorIn: '#55566c', floorOut: '#22233a', line: 'rgba(0,0,0,.28)', wall: '#1a1b2c', wallLight: '#2c2e48', carpet: '#3a3060',
               torch: '200,190,255', bones: 4, skulls: 2, blood: 0, candles: 16, veins: 0, chains: false, ambient: 'wisps', fog: .1, fogColor: '120,120,180', vignette: '10,5,30', vignetteA: .75, pulse: 0 },
  ciel:      { style: 'sky', bg: '#05060f', floorIn: '#8a8ca8', floorOut: '#34365a', line: 'rgba(255,255,255,.08)', wall: '#1a1b2c', wallLight: '#2c2e48',
               torch: null, bones: 0, skulls: 6, blood: 4, veins: 0, chains: false, ambient: 'wisps', fog: .2, fogColor: '90,90,150', vignette: '20,0,40', vignetteA: .86, pulse: .6 },
  zenith:    { bg: '#0c0a12', floorIn: '#6a6050', floorOut: '#2a241e', line: 'rgba(0,0,0,.3)', wall: '#1e1a22', wallLight: '#332c38', carpet: '#4a3a1a',
               torch: '255,220,150', bones: 0, skulls: 0, blood: 0, candles: 20, veins: 0, chains: false, ambient: 'wisps', fog: .08, fogColor: '120,100,60', vignette: '20,10,0', vignetteA: .7, pulse: 0 },
};

// Enchaînement des salles (on monte vers le haut de l'écran) : lobby -> arène -> lobby -> ...
const ROOMS = {
  parvis:    { type: 'lobby', name: 'Parvis des Braises',     desc: 'Là où tout commence',               theme: 'parvis',    next: 'beffroi',   seed: 1 },
  beffroi:   { type: 'arena', name: 'Beffroi Effondré',       theme: 'beffroi',   boss: 'veilleur', back: 'parvis',    next: 'lanternes' },
  lanternes: { type: 'lobby', name: 'Halte des Lanternes',    desc: 'Au bord de la tourbière',           theme: 'lanternes', next: 'tourbiere', seed: 2 },
  tourbiere: { type: 'arena', name: 'Tourbière des Noyés',    theme: 'tourbiere', boss: 'mere',     back: 'lanternes', next: 'saule',  env: 'mud' },
  saule:     { type: 'lobby', name: 'Refuge du Saule Rouge',  desc: 'La chaleur de la forge monte',      theme: 'saule',     next: 'forge',     seed: 3 },
  forge:     { type: 'arena', name: 'Forge Engloutie',        theme: 'forge',     boss: 'enclume',  back: 'saule',     next: 'givre',  env: 'lava' },
  givre:     { type: 'lobby', name: 'Cloître du Givre',       desc: 'Le froid mord jusqu’aux os',        theme: 'givre',     next: 'lac',       seed: 4 },
  lac:       { type: 'arena', name: 'Lac des Veuves',         theme: 'lac',       boss: 'veuve',    back: 'givre',     next: 'nues',   env: 'ice' },
  nues:      { type: 'lobby', name: 'Escalier des Nues',      desc: 'Plus haut que les clochers',        theme: 'nues',      next: 'ciel',      seed: 5 },
  ciel:      { type: 'arena', name: 'Mer de Nuages',          theme: 'ciel',      boss: 'archonte', back: 'nues',      next: 'zenith', env: 'wind' },
  zenith:    { type: 'lobby', name: 'Seuil du Zénith',        desc: 'Fin de la démo',                    theme: 'zenith',    next: null,        seed: 6 },
};
const LOBBY_ORDER = ['parvis', 'lanternes', 'saule', 'givre', 'nues', 'zenith'];
const ENV_INFO = { mud: 'Vase : ralentit vos pas', lava: 'Coulées de lave : brûlent', ice: 'Glace : le sol glisse', wind: 'Bourrasques : le vent vous pousse' };

// Apparences (purement visuelles)
const BODY_STYLES = {
  chevalier: { name: 'Chevalier de cendre', desc: 'Armure de plates, cape azur' },
  vagabond:  { name: 'Vagabond',            desc: 'Chapeau de paille, cape usée' },
  pelerin:   { name: 'Pèlerin',             desc: 'Robe à capuche et dorures' },
  spectre:   { name: 'Spectre',             desc: "Cape d'ombre, regard violet" },
  gardienne: { name: 'Gardienne ailée',     desc: 'Heaume ailé, longue tresse' },
  sibylle:   { name: 'Sibylle écarlate',    desc: 'Chevelure de feu, robe brodée' },
};

// Touches (e.key en minuscules ; e.key donne la lettre imprimée, donc OK en AZERTY)
const ACTIONS = [
  { id: 'up',       label: 'Haut',                 def: 'arrowup' },
  { id: 'down',     label: 'Bas',                  def: 'arrowdown' },
  { id: 'left',     label: 'Gauche',               def: 'arrowleft' },
  { id: 'right',    label: 'Droite',               def: 'arrowright' },
  { id: 'sprint',   label: 'Courir (maintenir)',   def: 'shift',  hint: 'consomme la stamina' },
  { id: 'light',    label: 'Attaque légère',       def: 'a',      hint: 'rapide' },
  { id: 'heavy',    label: 'Attaque lourde',       def: 'z',      hint: 'brise la posture' },
  { id: 'roll',     label: 'Roulade',              def: 'e',      hint: 'invincible un court instant' },
  { id: 'potion',   label: 'Boire une fiole',      def: 'r',      hint: '+45 PV, interruptible' },
  { id: 'parry',    label: 'Parade',               def: 'd',      hint: 'face au coup, au dernier moment' },
  { id: 'spell',    label: 'Boule de feu',         def: 'f',      hint: 'jauge de fureur pleine' },
  { id: 'interact', label: 'Interagir / continuer', def: 'enter', hint: 'téléporteur, marchand' },
  { id: 'help',     label: 'Afficher les touches', def: 'f1',     hint: 'maintenir' },
  { id: 'hitbox',   label: 'Afficher les hitboxes', def: 'h' },
];
const DEFAULT_KEYS = Object.fromEntries(ACTIONS.map(a => [a.id, a.def]));

const DEFAULT_SETTINGS = {
  difficulty: 'normal', telegraphs: true, damageNumbers: true, autoAim: true, hitboxes: false,
  trailStyle: 'croissant', trailColor: '#f4ead8',
  keys: { ...DEFAULT_KEYS }, lastSlot: 0,
};

// Une sauvegarde = un personnage et sa progression
function newProgress() {
  return {
    created: false, body: 'chevalier', weapon: 'katana', weapons: ['katana'],
    defeated: {}, kills: {}, unlocked: DEMO ? [...LOBBY_ORDER] : ['parvis'], seenIntro: {}, lastLobby: 'parvis',
    ashes: 0, upgrades: { force: 0, sante: 0, stamina: 0, vengeance: 0, brasier: 0 },
    deaths: 0, playTime: 0, updated: 0,
  };
}
