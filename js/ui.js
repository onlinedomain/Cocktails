'use strict';
/* =====================================================================
   MENUS (DOM) : menu principal (sauvegardes, personnage, touches),
   pause à onglets, marchand, téléporteur, récompenses, aide, aperçus
   ===================================================================== */

const ui = { open: null, tab: 'jeu', view: 'main', binding: null, persoMode: 'edit' };
const $ = id => document.getElementById(id);
const OVERLAYS = ['title', 'menu', 'shop', 'teleport', 'rewards'];

const KEY_NAMES = { arrowup: '↑', arrowdown: '↓', arrowleft: '←', arrowright: '→', ' ': 'Espace', shift: 'Maj', enter: 'Entrée',
                    control: 'Ctrl', alt: 'Alt', tab: 'Tab', backspace: 'Retour', capslock: 'Verr. Maj', delete: 'Suppr' };
const keyName = k => KEY_NAMES[k] || (k ? k.toUpperCase() : '?');
function fmtTime(s) {
  s = Math.floor(s || 0);
  const h = Math.floor(s / 3600), m = Math.floor(s / 60) % 60, sec = s % 60;
  return h ? `${h} h ${String(m).padStart(2, '0')} min` : `${m} min ${String(sec).padStart(2, '0')} s`;
}
const bossCount = d => Object.keys(d.defeated).length;
const NB_BOSS = Object.keys(BOSSES).length;

function openUI(name) {
  ui.open = name; ui.binding = null;
  for (const o of OVERLAYS) $(o).hidden = o !== name;
  for (const k in keys) keys[k] = false;          // évite une touche "collée" au retour
  showHelp(false);
  if (name === 'menu') { syncMenu(); $('btn-resume').focus(); }
  if (name === 'teleport') { buildTeleportList(); $('btn-tp-close').focus(); }
  if (name === 'rewards') $('btn-rewards').focus();
  if (name === 'shop') { buildShop(); $('btn-shop-close').focus(); }
  if (name === 'title') showView('main');
}

function closeUI() {
  ui.open = null; ui.binding = null;
  for (const o of OVERLAYS) $(o).hidden = true;
  if (document.activeElement) document.activeElement.blur();
}

function onEscape() {
  if (!ui.open) return openUI('menu');
  if (ui.open === 'title') { if (ui.view !== 'main') showView(ui.view === 'perso' && ui.persoMode === 'new' ? 'saves' : 'main'); return; }
  if (ui.open === 'rewards') return continueRewards();
  closeUI();
}

function showHelp(v) { $('help').hidden = !v; }

// ---------- Menu principal ----------
function showView(v) {
  ui.view = v; ui.binding = null;
  for (const el of document.querySelectorAll('#title [data-view]')) el.hidden = el.dataset.view !== v;
  if (v === 'main') syncTitle();
  if (v === 'saves') buildSlots();
  if (v === 'perso') syncPickers();
  if (v === 'keys') buildBinds();
}

function syncTitle() {
  const last = readSlot(settings.lastSlot);
  const any = Array.from({ length: SLOTS }, (_, i) => readSlot(i)).some(Boolean);
  $('t-continue').disabled = !last;
  $('t-perso').disabled = !last;
  $('t-slot-info').textContent = last
    ? `Emplacement ${settings.lastSlot + 1} · ${BODY_STYLES[last.body].name} · ${bossCount(last)}/${NB_BOSS} boss · ${fmtTime(last.playTime)}`
    : any ? 'Choisissez une sauvegarde pour continuer.' : 'Aucune sauvegarde : commencez une nouvelle partie dans « Sauvegardes ».';
  (last ? $('t-continue') : $('t-saves')).focus();
}

function startGame() {
  closeUI();
  loadRoom(progress.lastLobby, 'bonfire');
  game.transition = { t: 0, phase: 'in', dur: .9 };
}

function openPerso(mode) {
  ui.persoMode = mode;
  $('perso-title').textContent = mode === 'new' ? 'Nouvelle partie' : 'Personnage';
  $('perso-lead').textContent = mode === 'new'
    ? 'Choisissez votre apparence. Vous commencez avec le katana ; les autres armes se gagnent contre les boss ou chez le marchand.'
    : `Emplacement ${slot + 1}. Les changements sont enregistrés tout de suite.`;
  $('t-perso-go').textContent = mode === 'new' ? 'Commencer l’aventure' : 'Jouer';
  showView('perso');
}

let slotCache = [];
function buildSlots() {
  const list = $('slot-list');
  list.innerHTML = '';
  slotCache = Array.from({ length: SLOTS }, (_, i) => readSlot(i));
  slotCache.forEach((d, i) => {
    const card = document.createElement('div');
    card.className = 'slot' + (d ? '' : ' empty') + (d && i === settings.lastSlot ? ' last' : '');
    if (d) {
      const date = d.updated ? new Date(d.updated).toLocaleDateString('fr-FR', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }) : '';
      card.innerHTML = `<canvas data-preview="slot:${i}"></canvas>
        <div class="slot-text"><strong>Emplacement ${i + 1}</strong><small>${BODY_STYLES[d.body].name} · ${WEAPONS[d.weapon].name}</small>
          <span class="slot-meta">${bossCount(d)}/${NB_BOSS} boss · ◆ ${d.ashes} cendres · ${fmtTime(d.playTime)} · ${d.deaths} morts</span>
          <span class="slot-meta">${ROOMS[d.lastLobby].name}${date ? ' · ' + date : ''}</span></div>
        <div class="slot-actions"><button type="button" class="primary" data-play>Jouer</button><button type="button" class="danger" data-del>Effacer</button></div>`;
      card.querySelector('[data-play]').onclick = () => { useSlot(i, readSlot(i)); startGame(); };
      card.querySelector('[data-del]').onclick = () => {
        if (!confirm(`Effacer définitivement l'emplacement ${i + 1} ?`)) return;
        store.del(slotKey(i)); buildSlots();
      };
    } else {
      card.innerHTML = `<div class="slot-empty-ic">+</div>
        <div class="slot-text"><strong>Emplacement ${i + 1}</strong><small>Vide</small></div>
        <div class="slot-actions"><button type="button" class="primary" data-new>Nouvelle partie</button></div>`;
      card.querySelector('[data-new]').onclick = () => { useSlot(i, newProgress()); openPerso('new'); };
    }
    list.append(card);
  });
}

// ---------- Touches ----------
function buildBinds() {
  const rows = ACTIONS.map(a => {
    const on = ui.binding === a.id;
    return `<div class="bind"><span>${a.label}${a.hint ? `<small>${a.hint}</small>` : ''}</span>
      <button type="button" data-bind="${a.id}" class="${on ? 'listening' : ''}">${on ? 'Appuyez…' : keyName(KB[a.id])}</button></div>`;
  }).join('');
  const fixed = '<div class="bind fixed"><span>Menu et paramètres<small>non modifiable</small></span><button type="button" disabled>Échap</button></div>';
  for (const el of document.querySelectorAll('[data-keybinds]')) el.innerHTML = rows + fixed;
  buildControls();
}
function captureBinding(k) {
  const act = ui.binding;
  ui.binding = null;
  if (k !== 'escape') {
    const other = ACTIONS.find(a => a.id !== act && KB[a.id] === k);
    if (other) KB[other.id] = KB[act];               // la touche était prise : on échange
    KB[act] = k;
    saveSettings();
  }
  buildBinds();
}
function buildControls() {
  const move = ['up', 'down', 'left', 'right'].map(a => keyName(KB[a])).join(' ');
  const items = [[move, 'Se déplacer', '']].concat(ACTIONS.filter(a => !['up', 'down', 'left', 'right'].includes(a.id)).map(a => [keyName(KB[a.id]), a.label, a.hint || '']));
  items.push(['Échap', 'Menu et paramètres', '']);
  const html = items.map(([k, label, hint]) => `<li><kbd>${k}</kbd>${label}${hint ? `<span>${hint}</span>` : ''}</li>`).join('');
  for (const ul of document.querySelectorAll('[data-controls]')) ul.innerHTML = html;
}

// ---------- Réglages : liaison générique data-set="clé" ----------
function syncMenu() {
  for (const el of document.querySelectorAll('[data-set]')) {
    const v = settings[el.dataset.set];
    if (el.type === 'checkbox') el.checked = !!v; else el.value = v;
  }
  const inArena = game.room.type === 'arena';
  $('btn-restart').hidden = !inArena;
  $('btn-lobby').textContent = inArena ? 'Retourner au lobby' : 'Retourner au feu de camp';

  const cs = charStats(), lv = k => `<small>niv. ${upLevel(k)}/${UPGRADES[k].max}</small>`;
  $('char-stats').innerHTML = `
    <dt>Force ${lv('force')}</dt><dd>× ${cs.force.toFixed(2)}</dd>
    <dt>Santé ${lv('sante')}</dt><dd>${cs.hp} PV</dd>
    <dt>Stamina ${lv('stamina')}</dt><dd>${cs.st}</dd>
    <dt>Vengeance ${lv('vengeance')}<small>multiplicateur après parade</small></dt><dd>× ${cs.vengeance.toFixed(2)}</dd>
    <dt>Brasier ${lv('brasier')}<small>dégâts de la boule de feu</small></dt><dd>${cs.fire}</dd>
    <dt>Fioles par tentative</dt><dd>${maxPotions()}</dd>
    <dt>Cendres</dt><dd class="ash">◆ ${progress.ashes}</dd>`;
  const wp = weapon(), L = curAtk('light'), Hv = curAtk('heavy');
  $('weapon-stats').innerHTML = `
    <dt>Arme</dt><dd>${wp.name}</dd>
    <dt>Dégâts léger / lourd</dt><dd>${L.dmg} / ${Hv.dmg}</dd>
    <dt>Vitesse d'attaque</dt><dd>× ${wp.speed.toFixed(2)}</dd>
    <dt>Portée</dt><dd>${wp.range} px</dd>
    <dt>Amplitude</dt><dd>${wp.arc}°</dd>
    <dt>Stamina par coup léger</dt><dd>${Math.round(L.st)}</dd>`;
  $('play-stats').innerHTML = `
    <div class="big-stat"><span class="v">${progress.deaths}</span><span class="k">Morts totales</span></div>
    <div class="big-stat"><span class="v">${fmtTime(progress.playTime)}</span><span class="k">Temps de jeu</span></div>`;
  syncPickers();
  buildBinds();
}

function onSettingChange(e) {
  const el = e.target, key = el.dataset.set;
  if (!key) return;
  settings[key] = el.type === 'checkbox' ? el.checked : el.value;
  saveSettings();
}

// ---------- Choix de l'apparence et de l'arme ----------
const lockText = id => { const u = WEAPONS[id].unlock; return u.boss ? `Vaincre ${BOSSES[u.boss].name}` : `${u.cost} cendres au marchand`; };
function buildPicker(el) {
  const body = Object.entries(BODY_STYLES).map(([id, s]) => `
    <button class="card" data-kind="body" data-id="${id}" type="button">
      <canvas data-preview="body:${id}"></canvas>
      <span class="name">${s.name}</span><span class="desc">${s.desc}</span>
    </button>`).join('');
  const weapons = Object.entries(WEAPONS).map(([id, w]) => `
    <button class="card" data-kind="weapon" data-id="${id}" type="button">
      <canvas data-preview="weapon:${id}"></canvas>
      <span class="name">${w.name}</span><span class="desc">${w.desc}</span>
      <span class="wstats">DÉG ×${w.dmg.toFixed(2)} · VIT ×${w.speed.toFixed(2)} · PORT ${w.range}</span>
      <span class="lock"></span>
    </button>`).join('');
  el.innerHTML = `
    <div class="picker-main"><canvas data-preview="main"></canvas><p class="picker-name"></p></div>
    <div class="picker-rows">
      <h3>Corps</h3><div class="cards">${body}</div>
      <h3>Arme</h3><div class="cards">${weapons}</div>
    </div>`;
  el.addEventListener('click', e => {
    const card = e.target.closest('.card');
    if (!card) return;
    const id = card.dataset.id;
    if (card.dataset.kind === 'weapon') { if (!progress.weapons.includes(id)) return; progress.weapon = id; }
    else progress.body = id;
    saveProgress(); syncPickers();
    if (ui.open === 'menu') syncMenu();
  });
}
function syncPickers() {
  for (const c of document.querySelectorAll('.card')) {
    const { kind, id } = c.dataset;
    c.classList.toggle('selected', progress[kind] === id);
    if (kind === 'weapon') {
      const locked = !progress.weapons.includes(id);
      c.classList.toggle('locked', locked);
      c.querySelector('.lock').textContent = locked ? '🔒 ' + lockText(id) : '';
    }
  }
  for (const n of document.querySelectorAll('.picker-name')) n.textContent = `${BODY_STYLES[progress.body].name} · ${weapon().name}`;
}

// ---------- Aperçus animés (dessinés avec les mêmes fonctions que le jeu) ----------
function renderPreviews() {
  const dpr = Math.min(2, devicePixelRatio || 1);
  for (const c of document.querySelectorAll('canvas[data-preview]')) {
    if (!c.offsetParent) continue;                  // invisible (onglet fermé)
    const w = c.clientWidth, h = c.clientHeight;
    if (!w || !h) continue;
    if (c.width !== Math.round(w * dpr) || c.height !== Math.round(h * dpr)) { c.width = Math.round(w * dpr); c.height = Math.round(h * dpr); }
    const cx = c.getContext('2d');
    cx.setTransform(dpr, 0, 0, dpr, 0, 0);
    cx.clearRect(0, 0, w, h);
    const [kind, id] = c.dataset.preview.split(':');
    withCtx(cx, () => drawPreview(kind, id, w, h));
  }
}

function previewFloor(r) {
  const g = ctx.createRadialGradient(0, 0, 2, 0, 0, r);
  g.addColorStop(0, 'rgba(80,70,60,.55)'); g.addColorStop(1, 'rgba(80,70,60,0)');
  ctx.fillStyle = g; circle(0, 0, r); ctx.fill();
}

function drawPreview(kind, id, w, h) {
  const t = game.time;
  ctx.save();
  if (kind === 'attack') {
    ctx.translate(w / 2, h * .62);
    ctx.scale(Math.min(w, h) / 190, Math.min(w, h) / 190);
    previewFloor(110);
    drawAttackPreview(t);
  } else {
    ctx.translate(w / 2, h / 2);
    const s = Math.min(w, h) / 92;
    ctx.scale(s, s);
    previewFloor(40);
    let body = progress.body, sword = progress.weapon;
    if (kind === 'body') body = id;
    if (kind === 'weapon') sword = id;
    if (kind === 'slot' && slotCache[id]) { body = slotCache[id].body; sword = slotCache[id].weapon; }
    const face = kind === 'weapon' ? -Math.PI / 2 + Math.sin(t * .9) * .5 : t * .7;
    if (kind === 'weapon' && !progress.weapons.includes(id)) ctx.globalAlpha = .45;
    ctx.fillStyle = 'rgba(0,0,0,.4)'; ellipse(0, 6, 15, 7); ctx.fill();
    drawCharacter({ x: 0, y: 0, face, body, sword, swordAng: face + .7, cape: Math.sin(t * 2.3) * .35, glow: ATK.glow * .3, alpha: ctx.globalAlpha });
  }
  ctx.restore();
}

// Boucle : coup léger, pause, coup lourd, pause — avec l'arme et la traînée actuelles
function drawAttackPreview(time) {
  const L = curAtk('light'), Hv = curAtk('heavy');
  const seq = [['light', L], ['wait', .5], ['heavy', Hv], ['wait', .7]];
  const total = L.dur + .5 + Hv.dur + .7;
  let tt = time % total, kind = null, A = null, at = 0;
  for (const [k, v] of seq) {
    const d = k === 'wait' ? v : v.dur;
    if (tt < d) { if (k !== 'wait') { kind = k; A = v; at = tt; } break; }
    tt -= d;
  }
  const face = -Math.PI / 2;
  const target = { x: 0, y: -78, r: 16, wobble: 0, wobDir: -Math.PI / 2, flash: 0 };
  let py = 0;
  if (kind) {
    const end = A.from + .04;
    const tl = Math.min(at, end);
    py = -A.lunge * (tl - tl * tl / (2 * end));      // intégrale de l'élan
    if (at >= A.from && A.range + target.r >= 78 + py) target.wobble = clamp(1 - (at - A.from) * 3, 0, 1);
  }
  drawDummy(target);
  const fake = { state: kind || 'free', t: at, face };
  if (kind) {
    const s = { kind, x: 0, y: py, fa: face, arc: A.arc, range: A.range,
      prog: clamp((at - A.from) / (A.to - A.from), 0, 1), active: at <= A.to, age: Math.max(0, at - A.to) };
    drawSlash(s);
  }
  ctx.fillStyle = 'rgba(0,0,0,.4)'; ellipse(0, py + 6, 15, 7); ctx.fill();
  drawCharacter({ x: 0, y: py, face, body: progress.body, sword: progress.weapon,
    swordAng: playerSwordAngle(fake), cape: 0, glow: kind ? ATK.glow : ATK.glow * .3 });
}

// ---------- Téléporteur (le 1er lieu en bas, on monte vers le ciel) ----------
const ROMAN = ['I', 'II', 'III', 'IV', 'V', 'VI', 'VII'];
function buildTeleportList() {
  const list = $('tp-list');
  list.innerHTML = '';
  LOBBY_ORDER.forEach((id, i) => {
    const r = ROOMS[id], unlocked = progress.unlocked.includes(id), here = game.roomId === id;
    const nextBoss = r.next && ROOMS[r.next].boss ? BOSSES[ROOMS[r.next].boss] : null;
    const sub = !unlocked ? 'Lieu non découvert' : nextBoss ? `${r.desc} · mène à ${nextBoss.name}${progress.defeated[ROOMS[r.next].boss] ? ' ✓' : ''}` : r.desc;
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'tp-item' + (here ? ' here' : '') + (unlocked ? '' : ' locked');
    b.innerHTML = `<span class="tp-num">${ROMAN[i]}</span>
      <span class="tp-text"><strong>${unlocked ? r.name : '???'}</strong><small>${sub}</small></span>
      <span class="tp-tag">${here ? 'Vous êtes ici' : unlocked ? 'Voyager' : 'Verrouillé'}</span>`;
    b.disabled = !unlocked || here;
    b.onclick = () => { closeUI(); goTo(id, 'bonfire'); };
    list.append(b);
  });
  requestAnimationFrame(() => { list.parentElement.scrollTop = list.parentElement.scrollHeight; });
}

// ---------- Marchand ----------
function statPreview(k, lv) {
  const u = UPGRADES[k], v = l => {
    if (k === 'force') return `× ${(BASE_STATS.force + u.per * l).toFixed(2)}`;
    if (k === 'sante') return `${BASE_STATS.hp + u.per * l} PV`;
    if (k === 'stamina') return `${BASE_STATS.st + u.per * l}`;
    if (k === 'vengeance') return `× ${(BASE_STATS.vengeance + u.per * l).toFixed(2)}`;
    return `${BASE_STATS.fire + u.per * l} dégâts`;
  };
  return lv >= u.max ? `${v(lv)} (max)` : `${v(lv)} → ${v(lv + 1)}`;
}
function buildShop() {
  $('shop-ashes').textContent = progress.ashes;
  $('shop-upgrades').innerHTML = Object.entries(UPGRADES).map(([k, u]) => {
    const lv = upLevel(k), max = lv >= u.max, cost = upgradeCost(k, lv);
    const pips = Array.from({ length: u.max }, (_, i) => `<i class="${i < lv ? 'on' : ''}"></i>`).join('');
    return `<div class="shop-item">
      <span class="ic">${ICONS[u.icon]}</span>
      <span class="shop-text"><strong>${u.name}</strong><small>${u.desc}</small><span class="pips">${pips}</span><small class="val">${statPreview(k, lv)}</small></span>
      <span class="cost">${max ? '—' : `◆ ${cost}`}</span>
      <button type="button" data-buy="${k}" ${max || progress.ashes < cost ? 'disabled' : ''}>${max ? 'Max' : 'Acheter'}</button>
    </div>`;
  }).join('');
  $('shop-weapons').innerHTML = Object.entries(WEAPONS).filter(([, w]) => w.unlock && w.unlock.cost).map(([id, w]) => {
    const owned = progress.weapons.includes(id), eq = progress.weapon === id;
    return `<div class="shop-item">
      <span class="ic">${ICONS.blade}</span>
      <span class="shop-text"><strong>${w.name}</strong><small>${w.desc}</small><small class="val">DÉG ×${w.dmg.toFixed(2)} · VIT ×${w.speed.toFixed(2)} · PORTÉE ${w.range}</small></span>
      <span class="cost">${owned ? 'Possédée' : `◆ ${w.unlock.cost}`}</span>
      ${owned ? `<button type="button" data-equip="${id}" ${eq ? 'disabled' : ''}>${eq ? 'Équipée' : 'Équiper'}</button>`
              : `<button type="button" data-buyw="${id}" ${progress.ashes < w.unlock.cost ? 'disabled' : ''}>Acheter</button>`}
    </div>`;
  }).join('');
}
function onShopClick(e) {
  const b = e.target.closest('button');
  if (!b) return;
  if (b.dataset.buy && buyUpgrade(b.dataset.buy)) spawnText(player.x, player.y - 30, UPGRADES[b.dataset.buy].name + ' +1', '#c89aff', 15);
  if (b.dataset.buyw && buyWeapon(b.dataset.buyw)) { progress.weapon = b.dataset.buyw; saveProgress(); }
  if (b.dataset.equip) { progress.weapon = b.dataset.equip; saveProgress(); }
  buildShop();
}

// ---------- Récompenses ----------
const ICONS = {
  flask: '<svg viewBox="0 0 24 24"><path d="M10 3h4v5l4 6a5 5 0 0 1-4 7h-4a5 5 0 0 1-4-7l4-6z" fill="#3fa850" stroke="#cfe8d0" stroke-width="1.2"/><rect x="9" y="1.5" width="6" height="2.5" fill="#7a5530"/></svg>',
  gate: '<svg viewBox="0 0 24 24"><path d="M4 21V9a8 8 0 0 1 16 0v12" fill="none" stroke="#c9a35a" stroke-width="1.6"/><path d="M8 21V8M12 21V5M16 21V8M5 13h14M5 17h14" stroke="#8a8275" stroke-width="1.3"/></svg>',
  ash: '<svg viewBox="0 0 24 24"><path d="M12 2l6 10-6 10-6-10z" fill="#9a6ae0" stroke="#e8d8ff" stroke-width="1.2"/><path d="M12 2v20M6 12h12" stroke="rgba(255,255,255,.35)" stroke-width="1"/></svg>',
  heart: '<svg viewBox="0 0 24 24"><path d="M12 20s-7-4.5-7-10a4 4 0 0 1 7-2.5A4 4 0 0 1 19 10c0 5.5-7 10-7 10z" fill="#a8202c"/></svg>',
  bolt: '<svg viewBox="0 0 24 24"><path d="M13 2 5 14h6l-1 8 8-12h-6z" fill="#7fb24a"/></svg>',
  sword: '<svg viewBox="0 0 24 24"><path d="M19 3l-9 9-2-2-2 2 2 2-3 3 2 2 3-3 2 2 2-2-2-2 9-9V3z" fill="#c9d0d8"/></svg>',
  blade: '<svg viewBox="0 0 24 24"><path d="M20 2l-2 7-9 9-3-3 9-9z" fill="#c9d0d8" stroke="#5e666f"/><path d="M5 14l5 5-2 2-5-5z" fill="#c9a35a"/><path d="M3 19l2 2-2 1z" fill="#4a2e1a"/></svg>',
  flame: '<svg viewBox="0 0 24 24"><path d="M12 2c1 4 6 6 6 12a6 6 0 0 1-12 0c0-3 2-5 3-6 0 2 1 3 2 3 0-3-1-6 1-9z" fill="#e0702a"/></svg>',
  shield: '<svg viewBox="0 0 24 24"><path d="M12 2l8 3v6c0 5-3.5 9-8 11-4.5-2-8-6-8-11V5z" fill="#6a6f76" stroke="#c9a35a" stroke-width="1.2"/></svg>',
};

function openRewards() {
  const room = game.room, nx = ROOMS[room.next];
  $('rewards-boss').textContent = `${boss.def.name} est tombé.`;
  const items = [
    ['ash', `+${game.gain} cendres`, `À dépenser à l'autel du marchand · total ◆ ${progress.ashes}`],
    ['flask', 'Fiole de cendre supplémentaire', `Vous avez désormais ${maxPotions()} fioles à chaque tentative`],
  ];
  if (game.newWeapon) items.push(['blade', `Nouvelle arme : ${WEAPONS[game.newWeapon].name}`, 'À équiper dans Échap › Personnage']);
  items.push(['gate', 'Nouveau checkpoint', nx ? nx.name : '—']);
  $('rewards-list').innerHTML = items.map(([ic, title, sub], i) =>
    `<li style="animation-delay:${.15 + i * .25}s"><span class="ic">${ICONS[ic]}</span><span><strong>${title}</strong><small>${sub}</small></span></li>`).join('');
  openUI('rewards');
}
function continueRewards() { closeUI(); openGate(); }

// ---------- Construction ----------
function buildUI() {
  for (const el of document.querySelectorAll('[data-picker]')) buildPicker(el);
  buildBinds();

  document.addEventListener('input', onSettingChange);
  document.addEventListener('change', onSettingChange);
  document.addEventListener('click', e => {
    const b = e.target.closest('[data-bind]');
    if (b) { ui.binding = b.dataset.bind; buildBinds(); return; }
    if (e.target.closest('[data-keys-reset]')) { Object.assign(KB, DEFAULT_KEYS); saveSettings(); buildBinds(); }
    if (e.target.closest('[data-back]')) showView(ui.persoMode === 'new' && ui.view === 'perso' ? 'saves' : 'main');
  });
  for (const b of document.querySelectorAll('[data-tab]')) {
    b.onclick = () => {
      ui.tab = b.dataset.tab; ui.binding = null;
      for (const t of document.querySelectorAll('[data-tab]')) t.classList.toggle('active', t === b);
      for (const p of document.querySelectorAll('[data-panel]')) p.hidden = p.dataset.panel !== ui.tab;
    };
  }
  for (const o of ['menu', 'shop', 'teleport']) $(o).addEventListener('click', e => { if (e.target === $(o)) closeUI(); });
  $('shop').addEventListener('click', onShopClick);

  const fullscreen = () => {
    if (document.fullscreenElement) document.exitFullscreen();
    else document.documentElement.requestFullscreen?.().catch(() => {});
  };
  // Menu principal
  $('t-continue').onclick = () => { const d = readSlot(settings.lastSlot); if (d) { useSlot(settings.lastSlot, d); startGame(); } };
  $('t-saves').onclick = () => showView('saves');
  $('t-perso').onclick = () => { const d = readSlot(settings.lastSlot); if (d) { useSlot(settings.lastSlot, d); openPerso('edit'); } };
  $('t-keys').onclick = () => showView('keys');
  $('t-fullscreen').onclick = fullscreen;
  $('t-perso-go').onclick = () => { progress.created = true; saveProgress(); startGame(); };

  // Pause
  $('btn-resume').onclick = closeUI;
  $('btn-lobby').onclick = () => { closeUI(); goTo(game.room.type === 'lobby' ? game.roomId : game.room.back, 'bonfire'); };
  $('btn-restart').onclick = () => { closeUI(); goTo(game.roomId, 'entrance'); };
  $('btn-fullscreen').onclick = fullscreen;
  $('btn-title').onclick = () => { saveProgress(); openUI('title'); };
  $('btn-defaults').onclick = () => {
    for (const k of ['difficulty', 'telegraphs', 'damageNumbers', 'autoAim', 'hitboxes']) settings[k] = DEFAULT_SETTINGS[k];
    saveSettings(); syncMenu();
  };
  $('btn-atk-reset').onclick = () => { settings.trailStyle = DEFAULT_SETTINGS.trailStyle; settings.trailColor = DEFAULT_SETTINGS.trailColor; saveSettings(); syncMenu(); };
  $('btn-shop-close').onclick = closeUI;
  $('btn-tp-close').onclick = closeUI;
  $('btn-rewards').onclick = continueRewards;
}
