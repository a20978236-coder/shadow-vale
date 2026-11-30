
/* ================= main loop ================= */
placeAt(TITLEP, 0);
let treeT = 0, lampT = 0, boot = 0;
const _wt = new Float32Array(1);
function frame(rdt) {
  rdt = Math.min(rdt, .05); G.t += rdt; perfTick(rdt); slowTick(rdt); let dt = rdt; if (G.hitStop > 0) { G.hitStop -= rdt; dt *= .06; }
  if (G.mode === 'dead') { G.deadT += rdt; G.timeScale = lerp(G.timeScale, 1, rdt * .8); if (G.deadT > 1.8) { G.mode = 'over'; $('over').classList.remove('hide'); } }
  dt *= G.timeScale;
  if (G.mode === 'play' || G.mode === 'dead' || G.mode === 'over') {
    if (G.mode === 'play') { G.playT += rdt; if (!warpTick(rdt)) { mvTick(dt); updatePlayer(dt); } if (P.state === 'ult') updateUlt(rdt); updateMeteors(rdt); if (NET.leader || !NET.on) updateCamps(dt); updateShrines(dt); music(); updateHints(rdt); gpT -= rdt; if (gpT <= 0) { gpT = .1; findGrapple(); } } else updatePlayer(dt);
    if (!G.ultActive) for (let i = G.enemies.length - 1; i >= 0; i--) updateEnemy(G.enemies[i], dt);
    else for (const e of G.enemies) { if (e.dead) updateEnemy(e, rdt); else { e.flash = Math.max(0, e.flash - rdt * 8); e.mat.U.set('uFlash', [e.flash * .34, e.flash * .22, e.flash * .2]); } }
    if (G.mode === 'play') { G.comboT -= dt; if (G.comboT <= 0 && G.combo) { G.combo = 0; comboPop(); } setHud(); updateCompass(); }
    updateShots(dt); updateOrbs(dt); }
  else if (G.mode === 'title') { P.t += rdt; updateShrines(rdt); }
  realmTick(G.mode === 'play' ? dt : rdt); trialFrame();
  if (G.mode !== 'pause') { posePlayer(G.mode === 'title' ? rdt : dt); updateGhosts(dt); updateArcs(dt); updateRings(dt); updateDecals(dt); updateFlash(dt);
    if (Math.random() < .5) { const a = rnd(0, TAU), r = rnd(4, 26), x = P.pos.x + Math.sin(a) * r, z = P.pos.z + Math.cos(a) * r; glows.emit(x, terrainH(x, z) + rnd(.4, 2.5), z, rnd(-.3, .3), rnd(-.1, .3), rnd(-.3, .3), rnd(2, 4), .07, .05, 1, .85, .55, 0, 0, .5); } }
  netTick(rdt); updateCamera(rdt); bmCamera(rdt); camSync();
  if (G.mode !== 'pause') { sparks.update(dt); glows.update(dt); smoke.update(dt); }
  drawRealmCards(); drawSprites(); enemyOverlays(); updateFloats(rdt); updateMarkers(); allyTags();
  treeT -= rdt; if (treeT <= 0) { treeT = .4; updateTrees(P.pos.x, P.pos.z); } lampT -= rdt; if (lampT <= 0) { lampT = .5; updateLampLights(P.pos.x, P.pos.z); }
  /* shared shader inputs */
  uCam[0] = camera.position.x; uCam[1] = camera.position.y; uCam[2] = camera.position.z; SC.cam.setValue(uCam); SC.sun.setValue(uSunA); _wt[0] = G.t; SC.wt.setValue(G.t);
  skyE.setPosition(camera.position.x, camera.position.y, camera.position.z); skyMat.setParameter('uT', G.t);
  { const f = camFwd(); grass.mat.setParameter('uC', [P.pos.x + f.x * (G.view === '1p' ? 12 : 9), 0, P.pos.z + f.z * (G.view === '1p' ? 12 : 9)]); grass.mat.setParameter('uP', [P.pos.x, P.pos.y, P.pos.z]); }
  WATER_MAT.normalMapOffset = new pc.Vec2(G.t * .012, G.t * .007); WATER_MAT.update();
}
app.on('update', dt => { try { frame(dt); } catch (err) { console.error(err); if (!frame.failed) { frame.failed = true; showErr(err); } } });
function showErr(e) { if ($('err')) return; const d = document.createElement('div'); d.id = 'err'; d.textContent = 'Something went wrong: ' + (e && e.message || e) + '. Try reopening the page.'; document.body.appendChild(d); }
applyQuality(innerWidth * innerHeight * DPR0 * DPR0 > 2.6e6 ? 1 : 0);
app.start();
await Promise.all(TEXP);
updateTrees(P.pos.x, P.pos.z, true); updateLampLights(P.pos.x, P.pos.z);
/* warm-up: show one of every effect and enemy in front of the camera while the canvas is still hidden, so their shaders compile now instead of mid-fight */
function warmFx(on) { const f = vec(Math.sin(P.yaw), 0, Math.cos(P.yaw)), at = (k, y = 1) => vec(P.pos.x + f.x * (2 + k * .3), P.pos.y + y, P.pos.z + f.z * (2 + k * .3));
  if (on) { spawnArc(at(0), 0, 0); spawnArc(at(1), 0, 2); spawnRing(at(2, 0), 2, 0xffffff); spawnDecal(at(3, 0), 1); burst(at(1), 12, [1, 1, 1], 3, .3); puff(at(1), 6, [.3, .3, .3]);
    for (const k of ['star', 'bolt', 'fire', 'orb']) shoot(k, at(2), f, 0).life = .3; spawnOrb(at(2, 0)); flashLight(at(1), 0xffffff, 12);
    [pool[0], wizPool[0], bossE].forEach((e, i) => { e.rig.visible = true; const p = at(4 + i, 0); e.rig.pos.set(p.x, p.y, p.z); e.rig.sync(); e.tele.visible = true; e.tele.set(p.x, p.y, p.z, 2, 0); });
    for (const c in ghosts) { const g = ghosts[c][0]; g.r.visible = true; const p = at(5); g.r.pos.set(p.x, p.y - 1, p.z); g.r.sync(); }
    for (const c in HERO) { HERO[c].visible = true; HERO[c].pos.set(P.pos.x, P.pos.y + PIV, P.pos.z); HERO[c].sync(); } VM.ninja.enabled = VM.wizard.enabled = true; }
  else { for (const e of [pool[0], wizPool[0], bossE]) { e.rig.visible = false; e.rig.sync(); e.tele.visible = false; } for (const c in ghosts) { ghosts[c][0].r.visible = false; ghosts[c][0].r.sync(); }
    for (const c in HERO) { HERO[c].visible = c === P.cls; HERO[c].sync(); } VM.ninja.enabled = VM.wizard.enabled = false; for (const s of shots) { s.on = false; s.mesh.show(false); } for (const o of orbs) { o.on = false; o.e.enabled = false; } } }
warmFx(true);
/* draw a few frames before showing anything so shaders are compiled behind the curtain */
await new Promise(r => { let n = 0; const h = () => { if (++n >= 4) { app.off('frameend', h); r(); } }; app.on('frameend', h); });
warmFx(false); await new Promise(r => app.once('frameend', r));
canvas.style.opacity = 1; $('bStart').disabled = false; $('bStart').textContent = 'Begin'; $('ld') && $('ld').remove();
window.__SV = { app, G, P, HERO, CF, QUAL, applyQuality, camE, scene, startGame, cam, perf, placeAt, input, keys, SHRINES, vec, NET, setHero, toggleView, CAMPS, hostParty, joinParty, hurtPlayer, GP, togglePause, toTitle, findGrapple, get gp() { return gpTarget; }, startWarp, switchWorld, GATES, WARP, TR, trialState, trialAdvance, get REALM() { return REALM; }, get BM() { return BM; }, get RS() { return RS; }, terrainH, surfaceAt, bmBoss, trialHitObj, hurtEnemy, get gameObj() { return objective(); } };
