'use strict';
/* =====================================================================
   BOUCLE PRINCIPALE : mise à jour, rendu, redimensionnement, démarrage
   ===================================================================== */

function update(dt) {
  game.time += dt;
  game.shake = Math.max(0, game.shake - dt * 30);
  if (game.banner) { game.banner.t += dt; if (game.banner.t > 3) game.banner = null; }
  updateTransition(dt);
  if (slot >= 0) { progress.playTime += dt; game.saveT += dt; if (game.saveT > 10) { game.saveT = 0; saveProgress(); } }

  // Les touches sont mémorisées même pendant le hit-stop (input buffer)
  if (player.state !== 'dead') {
    for (const a of ['light', 'heavy', 'roll', 'potion', 'parry', 'spell']) if (tapped(a)) { player.buffer = a; player.bufferT = .3; }
    player.bufferT -= dt; if (player.bufferT <= 0) player.buffer = null;
  }
  if (game.hitstop > 0) { game.hitstop -= dt; return; }

  updateFx(dt); updateAmbient(dt); updateSlashes(dt);
  if (game.transition && game.transition.phase === 'out') return;     // écran qui s'assombrit : tout se fige

  const room = game.room;
  switch (game.mode) {
    case 'intro':
      updateIntro(dt); updateHazards(dt);
      break;
    case 'dead':
      game.modeT += dt;
      if (boss) updateBoss(dt);
      updateHazards(dt);
      if (game.modeT > 3.2) goTo(room.type === 'arena' ? room.back : game.roomId, 'gate');
      break;
    default:
      updatePlayer(dt);
      if (room.type === 'lobby') updateLobby(dt);
      else {
        updateBoss(dt); updateHazards(dt); updateEnv(dt); updateArenaGate(dt);
        if (game.mode === 'victory') updateVictory(dt);
      }
      updateProjectiles(dt);
  }
}

function render() {
  const th = THEMES[game.room.theme];
  // 1) Fond plein écran
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  ctx.fillStyle = th.bg; ctx.fillRect(0, 0, W, H);

  // 2) Monde (coordonnées logiques 960×600, centrées et agrandies)
  ctx.save();
  ctx.translate(VIEW.ox, VIEW.oy);
  ctx.scale(VIEW.s, VIEW.s);
  if (game.shake > 0) ctx.translate(rand(-1, 1) * game.shake, rand(-1, 1) * game.shake);
  ctx.drawImage(roomCv, 0, 0, VW, VH);
  drawVeins();
  if (game.room.type === 'arena') drawEnv();
  drawDecals();
  if (game.room.type === 'arena') drawArenaGates(); else drawLobbyObjects();
  drawTorchLights();
  drawCandles();
  drawTelegraphs();
  drawHazards();

  // Acteurs triés par y : le plus bas est devant
  const actors = [{ y: player.y, draw: drawPlayer }];
  if (boss) actors.push({ y: boss.z > 10 ? Infinity : boss.y, draw: drawBoss });
  if (dummy) actors.push({ y: dummy.y, draw: () => drawDummy(dummy) });
  actors.sort((a, b) => a.y - b.y).forEach(a => a.draw());

  for (const s of slashes) drawSlash(s);
  drawProjectiles();
  drawParticles();
  drawAmbient();
  drawFog();
  if (dummy) drawDummyTotal(dummy);
  drawTexts();
  drawPrompt();
  drawDebug();
  ctx.restore();

  // 3) Vignette (pulse dans les lieux les plus sombres)
  const R = Math.max(W, H);
  const va = th.vignetteA + (th.pulse ? Math.sin(game.time * 1.6) * .06 * th.pulse : 0);
  const v = ctx.createRadialGradient(W / 2, H / 2, R * .3, W / 2, H / 2, R * .75);
  v.addColorStop(0, 'rgba(0,0,0,0)');
  v.addColorStop(1, `rgba(${boss && boss.phase >= 2 ? boss.def.pal.aura : th.vignette},${Math.min(.95, va + (boss ? (boss.phase - 1) * .04 : 0))})`);
  ctx.fillStyle = v; ctx.fillRect(0, 0, W, H);
  if (game.flashSky > 0) { ctx.fillStyle = `rgba(225,225,255,${game.flashSky * .35})`; ctx.fillRect(0, 0, W, H); }   // éclairs

  // 4) Interface
  ctx.save();
  ctx.scale(UI, UI);
  if (ui.open !== 'title') { drawHUD(); drawOverlay(); }
  ctx.restore();
  drawTransition();
}

function resize() {
  DPR = Math.min(2, devicePixelRatio || 1);
  W = innerWidth; H = innerHeight;
  cv.width = Math.round(W * DPR); cv.height = Math.round(H * DPR);
  VIEW.s = Math.min(W / VW, (H - 30) / VH);
  VIEW.ox = (W - VW * VIEW.s) / 2;
  VIEW.oy = (H - 30 - VH * VIEW.s) / 2;
  UI = clamp(Math.min(W / 960, H / 600), .75, 1.6);
  UW = W / UI; UH = H / UI;
  buildRoomCanvas();
}
addEventListener('resize', resize);

let last = performance.now();
function frame(now) {
  const dt = Math.min(.05, (now - last) / 1000);
  last = now;
  if (tapped('hitbox')) { settings.hitboxes = !settings.hitboxes; saveSettings(); }
  if (!ui.open) update(dt);
  else game.time += dt;               // les animations des aperçus continuent
  render();
  if (ui.open) renderPreviews();
  for (const k in pressed) delete pressed[k];
  requestAnimationFrame(frame);
}

// ---------- Démarrage ----------
buildUI();
resize();
loadRoom('parvis', 'bonfire');      // décor de fond du menu principal
openUI('title');
requestAnimationFrame(frame);
