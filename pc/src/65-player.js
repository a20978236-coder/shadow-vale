
/* ================= player actions ================= */
const ATK = [{ dur: .3, hit: .42, lunge: 5, range: 2.6, half: 1.45, dmg: 1, kb: 3 }, { dur: .33, hit: .45, lunge: 5.5, range: 2.7, half: 1.0, dmg: 1, kb: 3.5 }, { dur: .5, hit: .48, lunge: 2, range: 3.2, half: Math.PI, dmg: 2, kb: 7 }];
const WATK = [{ dur: .26, hit: .38 }, { dur: .26, hit: .38 }, { dur: .52, hit: .5 }];
const camFwd = () => vec(Math.sin(cam.yaw), 0, Math.cos(cam.yaw));
function moveDir() { let ix = input.mx, iy = input.my; if (keys.KeyA || keys.ArrowLeft) ix -= 1; if (keys.KeyD || keys.ArrowRight) ix += 1; if (keys.KeyW || keys.ArrowUp) iy -= 1; if (keys.KeyS || keys.ArrowDown) iy += 1;
  const im = Math.min(1, Math.hypot(ix, iy)); const f = camFwd(), r = vec(-f.z, 0, f.x); const d = vec().addScaledVector(f, -iy).addScaledVector(r, ix); if (im > .15) d.normalize(); else d.set(0, 0, 0); return [d, im]; }
function pickTarget(maxD, dir) { let best = null, bs = 1e9; const da = dir && dir.lengthSq() > .01 ? Math.atan2(dir.x, dir.z) : null;
  for (const e of G.enemies) { if (e.dead || e.state === 'spawn') continue; const dx = e.pos.x - P.pos.x, dz = e.pos.z - P.pos.z, d = Math.hypot(dx, dz); if (d > maxD || Math.abs(e.y - P.pos.y) > 3.2) continue;
    const ang = da === null ? 0 : Math.abs(angDiff(da, Math.atan2(dx, dz))); if (d > 2.6 && ang > 1.15) continue; const s = ang * 4 + d * .35; if (s < bs) { bs = s; best = e; } } return best; }
function handPos() { const v = P.rig.wpos(P.cls === 'wizard' ? 'hand' : 'handR'); if (G.view === '1p') { v.copy(camera.position).addScaledVector(camFwd(), .5); v.y -= .25; } return v; }
function aimAt(from, n) { return n ? vec(n.pos.x - from.x, n.y + 1.05 * n.def.scale - from.y, n.pos.z - from.z).normalize() : vec(Math.sin(P.yaw), G.view === '1p' ? -Math.sin(cam.pitch) : -.06, Math.cos(P.yaw)).normalize(); }
function faceTo(e) { if (e) P.yaw = Math.atan2(e.pos.x - P.pos.x, e.pos.z - P.pos.z); }
function startAttack(k, t) { if (P.cls === 'wizard') { P.state = 'attack'; P.atk = { k, t: 0, a: WATK[k], done: false, q: false, target: t }; faceTo(t); if (k === 2) SFX.charge(); return; }
  P.state = 'attack'; P.atk = { k, t: 0, a: ATK[k], done: false, q: false, arc: false, target: t }; katShow = 1.6; faceTo(t); (k === 2 ? SFX.spin : k === 1 ? SFX.swing2 : SFX.swing)(); }
function freeflow(dir) { const wiz = P.cls === 'wizard'; const k = P.gap > 0 ? P.step : 0; const t = pickTarget(wiz ? 22 : 14, dir.lengthSq() > .01 ? dir : (G.view === '1p' || !G.enemies.length ? camFwd() : null));
  if (!wiz && t && Math.hypot(t.pos.x - P.pos.x, t.pos.z - P.pos.z) > 2.6) { P.state = 'lunge'; P.lunge = { e: t, t: 0, k }; faceTo(t); SFX.dash(); spawnGhost(HCOL); } else startAttack(k, t); }
function startDash(dir) { if (dir.lengthSq() < .01) dir.set(Math.sin(P.yaw), 0, Math.cos(P.yaw)); P.state = 'dash'; P.dash = { t: 0, dir: dir.clone().normalize(), done: false }; P.yaw = Math.atan2(dir.x, dir.z);
  P.dashMax = P.cls === 'wizard' ? .7 : .55; P.dashCd = P.dashMax; P.ghostT = 0; P.dodgeT = .3; P.inv = Math.max(P.inv, .22); if (P.cls === 'wizard') SFX.blink(); else { SFX.dash(); puff(vec(P.pos.x, P.pos.y + .2, P.pos.z), 6, [.35, .33, .45], .8, .3); } }
function startThrow() { P.state = 'throw'; P.throwT = 0; P.thrown = false; P.stars--; P.starT = 0; const md = moveDir()[0]; const n = pickTarget(18, G.view === '1p' ? camFwd() : md.lengthSq() > .01 ? md : camFwd()); faceTo(n); P.throwTarget = n; }
function doHit() { const a = P.atk.a, big = P.atk.k === 2; const fx = Math.sin(P.yaw), fz = Math.cos(P.yaw);
  for (const e of G.enemies) { if (e.dead || e.state === 'spawn') continue; const dx = e.pos.x - P.pos.x, dz = e.pos.z - P.pos.z, d = Math.hypot(dx, dz); if (d > a.range + .45 * e.def.scale || Math.abs(e.y - P.pos.y) > 2.4) continue;
    if (a.half < 3) { const ang = Math.abs(angDiff(Math.atan2(fx, fz), Math.atan2(dx, dz))); if (ang > a.half && d > .9) continue; } hurtEnemy(e, a.dmg, P.pos, a.kb, true, big); } pvpArea(P.pos, a.range + .3, a.dmg * 9 * (big ? 1.3 : 1), P.yaw, a.half); }
let vmKick = 0;
function castBolt() { const t = P.atk.target && !P.atk.target.dead ? P.atk.target : pickTarget(22, G.view === '1p' ? camFwd() : null); const from = handPos(); shoot('bolt', from, aimAt(from, t), 20, t); SFX.zap(); burst(from, 6, [.75, .6, 1], 3, .25, .2); vmKick = 1; }
function nova() { const p = P.pos; spawnRing(p, 3.9, 0xb48cff, .45); spawnRing(p, 2.4, 0x7fe6ff, .35); burst(vec(p.x, p.y + 1, p.z), 30, [.75, .6, 1], 10, .45); G.shake = Math.max(G.shake, .25); SFX.nova(); vmKick = 1.5;
  for (const e of G.enemies) { if (e.dead || e.state === 'spawn') continue; if (Math.hypot(e.pos.x - p.x, e.pos.z - p.z) < 3.7 + .45 * e.def.scale && Math.abs(e.y - p.y) < 2.5) hurtEnemy(e, 2, p, 7, true, true); } pvpArea(p, 3.7, 18); }
function impact(r, dmg, col) { const p = P.pos; spawnRing(p, r, col, .45); puff(vec(p.x, p.y + .2, p.z), 14, [.22, .2, .28], 1.3, .6); burst(vec(p.x, p.y + .4, p.z), 22, [.8, .9, 1], 8, .45); G.shake = Math.max(G.shake, .45); SFX.boom(); spawnDecal(p, r * .5);
  for (const e of G.enemies) { if (e.dead || e.state === 'spawn') continue; if (Math.hypot(e.pos.x - p.x, e.pos.z - p.z) < r && Math.abs(e.y - p.y) < 2.6) hurtEnemy(e, dmg, p, 7, true, true); } pvpArea(p, r, dmg * 8); }
function tryCounter() { const list = G.enemies.filter(e => !e.dead && e.warn && e.warnType === 'c' && Math.hypot(e.pos.x - P.pos.x, e.pos.z - P.pos.z) < 7.5 && Math.abs(e.y - P.pos.y) < 3).sort((a, b) => a.pos.distanceTo(P.pos) - b.pos.distanceTo(P.pos)).slice(0, 4);
  if (!list.length) return false; const f = list[0]; const dx = f.pos.x - P.pos.x, dz = f.pos.z - P.pos.z, d = Math.hypot(dx, dz);
  if (P.cls !== 'wizard') { spawnGhost(HCOL); if (d > 1.8) { P.pos.x = f.pos.x - dx / d * 1.5; P.pos.z = f.pos.z - dz / d * 1.5; } faceTo(f); startAttack(1, f); P.atk.done = true; spawnArc(vec(P.pos.x, P.pos.y + 1.12, P.pos.z), P.yaw, 1, 0xbff6ff); }
  else { faceTo(f); startAttack(0, f); P.atk.done = true; vmKick = 1.5; }
  for (const e of list) { e.warn = false; e.tele.visible = false; const hp = vec(e.pos.x, e.y + 1.1 * e.def.scale, e.pos.z);
    if (P.cls === 'wizard') { const from = handPos(); for (let i = 0; i < 10; i++) { const t = i / 10; glows.emit(lerp(from.x, hp.x, t), lerp(from.y, hp.y, t), lerp(from.z, hp.z, t), 0, 0, 0, .3, .3, .05, .7, .6, 1); } }
    hurtEnemy(e, 2, P.pos, 4, false, true); if (!e.dead) { if (e.type === 'boss') { setState(e, 'recover'); e.swings = 0; } else { setState(e, 'stagger'); e.stag = .9; } } }
  G.hitStop = .14; P.inv = .45; floatText(list.length > 1 ? `Counter ×${list.length}` : 'Counter', vec(P.pos.x, P.pos.y + 2.4, P.pos.z), true, '#7fe6ff'); SFX.counter(); addUlt(6); return true; }
function startUlt() { G.ult = 0; P.state = 'ult'; const wiz = P.cls === 'wizard'; const ts = G.enemies.filter(e => !e.dead && e.state !== 'spawn' && e.pos.distanceTo(P.pos) < 28).sort((a, b) => a.pos.distanceTo(P.pos) - b.pos.distanceTo(P.pos)).slice(0, wiz ? 12 : 10);
  P.ult = { q: ts, i: 0, t: 0, end: 0 }; G.ultActive = true; SFX.ult(); $('ultFx').classList.add('on'); G.shake = .3; spawnRing(P.pos, 5, wiz ? 0xb48cff : HCOL, .6); katShow = 3; P.glide = P.dive = false; }
function endUlt() { P.state = 'free'; P.ult = null; G.ultActive = false; $('ultFx').classList.remove('on'); P.inv = .5; }
function finalShock(col) { spawnRing(P.pos, 8, col, .7); G.shake = .6; SFX.heavy(); for (const e of G.enemies) { if (e.dead || e.state === 'spawn') continue; if (e.pos.distanceTo(P.pos) < 8) hurtEnemy(e, 3, P.pos, 6, true, true); } }
function updateUlt(rdt) { const u = P.ult; u.t += rdt; P.vel.set(0, 0, 0);
  if (P.cls === 'wizard') { if (u.i < u.q.length) { if (u.t >= .12) { u.t = 0; const e = u.q[u.i++]; if (!e.dead) { const m = getMeteor(); m.to.set(e.pos.x, e.y, e.pos.z); m.from.set(e.pos.x + rnd(-3, 3), e.y + 16, e.pos.z + rnd(3, 7)); m.t = 0; m.e = e; m.on = true; m.s.visible = true; m.s.pos.copy(m.from); SFX.fire(); } } }
    else if (!meteors.some(m => m.on)) { u.end += rdt; if (u.end > .15 && !u.fin) { u.fin = true; finalShock(0xb48cff); } if (u.end > .55) endUlt(); } return; }
  if (u.i < u.q.length) { if (u.t >= .13) { u.t = 0; const e = u.q[u.i++]; if (e.dead) return; spawnGhost(HCOL); const a = rnd(0, TAU); P.pos.set(e.pos.x + Math.sin(a) * 1.4, e.y, e.pos.z + Math.cos(a) * 1.4); faceTo(e);
      spawnArc(vec(e.pos.x, e.y + 1.1 * e.def.scale, e.pos.z), rnd(0, TAU), 3, 0x9ff0ff, 1.1 * e.def.scale); burst(vec(e.pos.x, e.y + 1.1, e.pos.z), 16, [.7, .95, 1], 8, .45); const dmg = e.type === 'boss' ? 10 : 7; e.hp -= dmg - 1; hurtEnemy(e, 1, P.pos, 0, false, true); SFX.swing(); } }
  else { u.end += rdt; if (u.end > .25 && !u.fin) { u.fin = true; finalShock(0x7fe6ff); } if (u.end > .6) endUlt(); } }
function updateMeteors(dt) { for (const m of meteors) { if (!m.on) continue; m.t += dt; const k = Math.min(1, m.t / .42); m.s.pos.lerpVectors(m.from, m.to, k * k); const q = m.s.pos;
  for (let i = 0; i < 3; i++) glows.emit(q.x + rnd(-.2, .2), q.y + rnd(-.2, .2), q.z + rnd(-.2, .2), rnd(-.5, .5), rnd(0, 1), rnd(-.5, .5), .45, .55, .05, 1, .45, .12);
  if (k >= 1) { m.on = false; m.s.visible = false; const p = m.to; spawnRing(p, 2.4, 0xff8a3a, .45); burst(vec(p.x, p.y + .5, p.z), 22, [1, .55, .2], 9, .5); puff(vec(p.x, p.y + .4, p.z), 10, [.15, .1, .1], 1.3, .9); spawnDecal(p, 1.6); G.shake = Math.max(G.shake, .4); SFX.boom();
    const e = m.e; if (e && !e.dead) { const dmg = e.type === 'boss' ? 11 : 8; e.hp -= dmg - 1; hurtEnemy(e, 1, p, 4, true, true); } for (const o of G.enemies) { if (o === e || o.dead || o.state === 'spawn') continue; if (Math.hypot(o.pos.x - p.x, o.pos.z - p.z) < 2.2) hurtEnemy(o, 2, p, 5, true, false); } } } }
function playerDie() { P.state = 'dead'; G.mode = 'dead'; G.deadT = 0; G.timeScale = .35; SFX.thud(); $('hud').classList.add('hide'); $('ultFx').classList.remove('on'); G.ultActive = false; P.glide = P.dive = false; P.gr = null; rope.enabled = false; hookTip.visible = false; }

/* grapple: hook flies, then an arcing reel-in with a vault or a boost at the end */
let gpTarget = null, gpT = 0;
function findGrapple() { gpTarget = null; if (P.state === 'dead' || P.state === 'ult' || P.gr || P.vault) return; const f = camFwdV; let best = null, bs = 1e9;
  for (const g of GP) { const dx = g.p.x - P.pos.x, dy = g.p.y - P.pos.y, dz = g.p.z - P.pos.z, d = Math.hypot(dx, dy, dz); if (d > 78 || d < 4.5 || dy < -1.5) continue;
    tmpV.copy(g.p).sub(camera.position); const dd = tmpV.length(); tmpV.divideScalar(dd); const ang = Math.acos(clamp(tmpV.dot(f), -1, 1)); if (ang > (G.view === '1p' ? .32 : .42)) continue; const s = ang + d / 320; if (s < bs) { bs = s; best = g; } } gpTarget = best; }
function startGrapple(g) { const d = g.p.distanceTo(P.pos); P.gr = { g, t: 0, fire: clamp(d / 80, .08, .9), dur: clamp(d / 20, .55, 2.7), from: vec(), ctrl: null, t0: 0, boost: false };
  P.state = 'free'; P.atk = null; P.glide = P.dive = false; P.jumpT = 0; P.rollT = 0; P.ledge = null; P.swim = false; rope.enabled = true; hookTip.visible = true; SFX.hook(); setTimeout(() => AU.ctx && SFX.zip(), P.gr.fire * 1000); }
function updateGrapple(dt) { const gr = P.gr; gr.t += dt; const hp = handPos(), tgt = gr.g.p;
  if (gr.t < gr.fire) { tmpV.lerpVectors(hp, tgt, gr.t / gr.fire); ropeSet(hp, tmpV); hookTip.pos.copy(tmpV);
    P.vel.x *= Math.exp(-3 * dt); P.vel.z *= Math.exp(-3 * dt); if (P.air) P.vel.y -= GRAV * dt; P.pos.addScaledVector(P.vel, dt); const g = surfaceAt(P.pos.x, P.pos.z, P.pos.y); if (P.pos.y < g) { P.pos.y = g; P.vel.y = 0; } return; }
  if (!gr.ctrl) { gr.from.copy(P.pos); const land = gr.g.land, d = gr.from.distanceTo(land); gr.ctrl = gr.from.clone().lerp(land, .55).add(vec(0, Math.min(7, d * .2) + 1.2, 0)); gr.t0 = gr.t; P.air = true; puff(vec(P.pos.x, P.pos.y + .1, P.pos.z), 5, [.4, .38, .36], .7, .3); }
  ropeSet(hp, tgt); hookTip.pos.copy(tgt);
  const u = clamp((gr.t - gr.t0) / gr.dur, 0, 1), e = u * u * (3 - 2 * u), q = 1 - e, land = gr.g.land, a = gr.from, c = gr.ctrl;
  const nx = q * q * a.x + 2 * q * e * c.x + e * e * land.x, ny = q * q * a.y + 2 * q * e * c.y + e * e * (land.y + .15), nz = q * q * a.z + 2 * q * e * c.z + e * e * land.z;
  P.vel.set(nx - P.pos.x, ny - P.pos.y, nz - P.pos.z).divideScalar(Math.max(dt, 1e-3)); P.pos.set(nx, ny, nz); const hs = Math.hypot(P.vel.x, P.vel.z); if (hs > .5) { P.head = Math.atan2(P.vel.x, P.vel.z); P.yaw = turnTo(P.yaw, P.head, 10, dt); }
  if (u >= 1) { rope.enabled = false; hookTip.visible = false; P.gr = null;
    if (gr.boost || input.held) { const hd = vec(Math.sin(P.yaw), 0, Math.cos(P.yaw)); P.pos.y += .4; P.vel.set(hd.x * 11, 15, hd.z * 11); P.air = true; P.glideArm = true; P.spd = 11; SFX.cape(); burst(vec(P.pos.x, P.pos.y + .5, P.pos.z), 14, [.9, .85, .6], 6, .35); floatText('Boost', vec(P.pos.x, P.pos.y + 2.5, P.pos.z), false, '#e8c27a'); }
    else { P.pos.copy(land); P.vel.set(0, 0, 0); P.spd = 0; P.air = false; P.landT = P.landDur = .26; P.landAmt = .5; SFX.land(.6); puff(vec(P.pos.x, P.pos.y + .1, P.pos.z), 6, [.4, .38, .36], .7, .3); } } }
/* vaulting low walls, roofs and rocks */
function tryVault() { const ax = Math.sin(P.head), az = Math.cos(P.head), fx = P.pos.x + ax * .8, fz = P.pos.z + az * .8; const top = surfaceAt(fx, fz, P.pos.y, false, 2.1), rise = top - P.pos.y;
  if (rise < .7 || rise > 2.05 || Math.abs(terrainH(fx, fz) - top) < .08) return; P.vault = { t: 0, dur: .24 + rise * .12, from: P.pos.clone(), to: vec(fx + ax * .35, top, fz + az * .35), rise }; P.spd *= .7; SFX.jump(); }
function updateVault(dt) { const v = P.vault; v.t += dt; const u = clamp(v.t / v.dur, 0, 1), e = easeIO(u); P.pos.x = lerp(v.from.x, v.to.x, e); P.pos.z = lerp(v.from.z, v.to.z, e); P.pos.y = lerp(v.from.y, v.to.y, Math.min(1, u * 1.7)) + Math.sin(Math.PI * u) * .22; P.vel.set(0, 0, 0);
  if (u >= 1) { P.vault = null; P.landT = P.landDur = .16; P.landAmt = .25; P.air = false; P.vel.x = Math.sin(P.head) * P.spd; P.vel.z = Math.cos(P.head) * P.spd; } }
/* ledges: catch, hang, pull up; and scrambling up chest-high walls */
function tryLedge(dir, im) { let ax = Math.sin(P.head), az = Math.cos(P.head); const hs = Math.hypot(P.vel.x, P.vel.z);
  if (im > .3) { ax = dir.x; az = dir.z; const l = Math.hypot(ax, az) || 1; ax /= l; az /= l; } else if (hs < 1.2) return;
  let wd = -1; for (let d = .3; d <= .95; d += .13) { if (surfaceAt(P.pos.x + ax * d, P.pos.z + az * d, P.pos.y + 2.35, false, 0) > P.pos.y + 1) { wd = d; break; } } if (wd < 0) return;
  const fx = P.pos.x + ax * (wd + .3), fz = P.pos.z + az * (wd + .3), top = surfaceAt(fx, fz, P.pos.y + 2.35, false, 0), rise = top - P.pos.y;
  if (rise < 1.15 || rise > 2.35 || Math.abs(terrainH(fx, fz) - top) < .15) return; if (solidAt(fx, top + 1.1, fz) || solidAt(fx + ax * .5, top + 1.1, fz + az * .5)) return;
  P.ledge = { ph: 0, t: 0, top, from: P.pos.clone(), hang: vec(P.pos.x + ax * (wd - .36), top - 2.02, P.pos.z + az * (wd - .36)), to: vec(fx + ax * .25, top, fz + az * .25), ax, az, jump: false };
  P.head = Math.atan2(ax, az); P.vel.set(0, 0, 0); P.glide = P.dive = false; P.plunge = false; SFX.land(.35); puff(vec(P.pos.x + ax * wd, top, P.pos.z + az * wd), 4, [.42, .38, .34], .5, .3); }
function updateLedge(dt, dir, im) { const L = P.ledge; L.t += dt; P.air = true; P.yaw = turnTo(P.yaw, P.head, 18, dt);
  if (L.ph === 0) { const u = clamp(L.t / .14, 0, 1); P.pos.lerpVectors(L.from, L.hang, easeOut(u)); if (u >= 1) { L.ph = 1; L.t = 0; G.shake = Math.max(G.shake, .05); } return; }
  if (L.ph === 1) { P.pos.copy(L.hang); const fwd = im > .3 ? dir.x * L.ax + dir.z * L.az : 0;
    if (L.jump || fwd > .3 || L.t > .42) { L.ph = 2; L.t = 0; L.from2 = P.pos.clone(); SFX.jump(); return; }
    if (fwd < -.5) { P.ledge = null; P.vel.set(-L.ax * 2, 0, -L.az * 2); return; } return; }
  const u = clamp(L.t / .6, 0, 1), a = L.from2, b = L.to, up = easeIO(clamp(u / .68, 0, 1)), fw = easeIO(clamp((u - .32) / .68, 0, 1));
  P.pos.set(lerp(a.x, b.x, fw), lerp(a.y, b.y, up), lerp(a.z, b.z, fw));
  if (u >= 1) { P.ledge = null; P.air = false; P.vel.set(0, 0, 0); P.spd = 0; P.landT = P.landDur = .2; P.landAmt = .32; SFX.step(.6, true); } }
function tryScramble() { const ax = Math.sin(P.head), az = Math.cos(P.head), fx = P.pos.x + ax * .85, fz = P.pos.z + az * .85, top = surfaceAt(fx, fz, P.pos.y, false, 3.4), rise = top - P.pos.y;
  if (rise <= 2.05 || rise > 3.4 || Math.abs(terrainH(fx, fz) - top) < .15 || solidAt(fx, top + 1.1, fz)) return false; P.jumpT = .09; P.scr = true; return true; }

/* movement: coyote time, jump buffer, double jumps, sprint */
const GRAV = 18, WALK = 1.8, RUNS = { ninja: 6.6, wizard: 5.7, knight: 6.1 }, AGI = { ninja: 1.12, wizard: .95, knight: .86 };
const MV = { air: { ninja: 2, wizard: 1, knight: 1 }, spr: { ninja: .3, wizard: .22, knight: .26 } };
function airJumpsLeft() { return (P.airJ | 0) < (MV.air[P.cls] || 1); }
function mvAirJump() { if (P.state === 'dash' || P.state === 'lunge' || P.state === 'ult' || P.swim || P.glide) return false; if (G.uw) return uwStroke();
  if ((P.coy || 0) > 0 && !P.jumped && P.vel.y <= .5) { P.coy = 0; P.jumpT = .01; return true; }
  if (P.vel.y < 0) { const h = P.pos.y - surfaceAt(P.pos.x, P.pos.z, P.pos.y); if (h < Math.max(.35, -P.vel.y * .11)) { P.jbuf = .2; return true; } }
  if (airJumpsLeft() && (P.state === 'free' || P.state === 'attack' || P.state === 'throw')) { P.airJ = (P.airJ | 0) + 1; doAirJump(); return true; }
  return false; }
function doAirJump() { const c = P.cls; P.state = 'free'; P.plunge = false; P.jumped = true; P.vel.y = c === 'ninja' ? (P.airJ > 1 ? 6.4 : 7.4) : c === 'wizard' ? 7.2 : 6.6;
  const [dir, im] = moveDir(); if (im > .2) { const sp = Math.max(Math.hypot(P.vel.x, P.vel.z), RUNS[c] * .85); P.vel.x = dir.x * sp; P.vel.z = dir.z * sp; P.head = Math.atan2(dir.x, dir.z); }
  P.flipT = c === 'ninja' ? .46 : 0; SFX.jump(); const p = vec(P.pos.x, P.pos.y + .05, P.pos.z);
  if (c === 'wizard') { spawnRing(p, 1.7, 0xb48cff, .4); spawnRing(p, 1.1, 0x7fe6ff, .3); burst(p, 10, [.7, .55, 1], 4, .3); } else if (c === 'knight') { spawnRing(p, 1.5, 0xb57bff, .32); puff(p, 6, [.3, .26, .36], .8, .3); } else { puff(p, 5, [.4, .4, .45], .7, .3); spawnRing(p, 1.2, 0x7fe6ff, .25); }
  if (!G.toldDJ) { G.toldDJ = 1; floatText(c === 'ninja' ? 'Double jump · tap again for a third' : 'Double jump', vec(P.pos.x, P.pos.y + 2.4, P.pos.z), false, '#bff6ff'); } }
function mvLand(imp) { P.airJ = 0; P.jumped = false; P.coy = 0; P.flipT = 0; if (P.jbuf > 0) { P.jbuf = 0; P.jumpT = .01; }
  if (P.cls === 'knight' && imp > 11 && !P.dive && !P.plunge && P.state !== 'dead') { impact(2.6, 1, 0xb57bff); if (!G.toldKL) { G.toldKL = 1; floatText('Heavy landing', vec(P.pos.x, P.pos.y + 2.4, P.pos.z), false, '#d9b8ff'); } } }
function mvTick(dt) { if (P.state === 'dead') return;
  if (!P.air) { P.coy = .13; P.airJ = 0; if (P.jumpT <= 0) P.jumped = false; } else if (P.coy > 0) P.coy -= dt;
  if (P.gr || P.ledge || P.vault) P.airJ = 0; if (P.jbuf > 0) P.jbuf -= dt;
  const [, im] = moveDir(); const can = !P.air && !P.swim && P.state === 'free' && im > .9 && P.slide < .2 && !P.ledge && !P.gr && !P.vault;
  P.sprT = can ? (P.sprT || 0) + dt : 0; const tg = P.sprT > .8 ? 1 : 0; P.spr = lerp(P.spr || 0, tg, 1 - Math.exp(-(tg ? 2.6 : 7) * dt));
  if (P.spr > .6 && !P.air && Math.random() < P.spr * .4) puff(vec(P.pos.x - Math.sin(P.head) * .35 + rnd(-.2, .2), P.pos.y + .05, P.pos.z - Math.cos(P.head) * .35 + rnd(-.2, .2)), 1, [.42, .38, .34], .45, .25);
  if (P.cls === 'knight' && P.spr > .72 && !P.air) knightCharge(); }
function knightCharge() { const fx = Math.sin(P.head), fz = Math.cos(P.head);
  for (const e of G.enemies) { if (e.dead || e.state === 'spawn' || (e.chT || 0) > G.t) continue; const dx = e.pos.x - P.pos.x, dz = e.pos.z - P.pos.z, d = Math.hypot(dx, dz);
    if (d > 1.4 + .45 * e.def.scale || Math.abs(e.y - P.pos.y) > 2.2 || (dx * fx + dz * fz) / Math.max(d, .01) < .35) continue; e.chT = G.t + .8; hurtEnemy(e, 1, P.pos, 9, true, true);
    if (!G.toldKC) { G.toldKC = 1; floatText('Shoulder charge', vec(P.pos.x, P.pos.y + 2.4, P.pos.z), false, '#d9b8ff'); } } }
function slowTick(rdt) { if (G.mode !== 'play') return; if (P.state === 'dead') { G.slowT = 0; G.slowEase = 0; return; } if (G.slowT > 0) { G.slowT -= rdt; G.timeScale = .32; if (G.slowT <= 0) G.slowEase = 1; }
  else if (G.slowEase) { G.timeScale = lerp(G.timeScale, 1, 1 - Math.exp(-7 * rdt)); if (G.timeScale > .985) { G.timeScale = 1; G.slowEase = 0; } } }
function onLand(vy) { const imp = -vy; mvLand(imp);
  if (P.dive || P.plunge) { impact(P.dive ? 4.4 : 3.2, 2, P.cls === 'wizard' ? 0xb48cff : HCOL); if (P.dive) floatText('Dive bomb', vec(P.pos.x, P.pos.y + 2.4, P.pos.z), true, '#bff6ff'); }
  P.landAmt = clamp((imp - 3) / 13, 0, .85); P.landT = P.landDur = .1 + P.landAmt * .42;
  if (imp > 12.5 && !P.dive && !P.plunge) { if (P.spd > 3) { P.rollT = .62; P.landT = 0; P.spd = Math.max(P.spd, 5); } else P.spd *= .2; }
  if (imp > 3) SFX.land(clamp(imp / 14, .2, 1)); if (imp > 6) puff(vec(P.pos.x, P.pos.y + .1, P.pos.z), Math.round(imp / 2), [.42, .38, .34], .8, .3); if (imp > 14) G.shake = Math.max(G.shake, .2);
  P.plunge = false; P.glide = false; P.dive = false; if (P.state === 'plunge') P.state = 'free'; }
function groundLoco(dt, dir, im, k) { const sw = P.swim, RUN = (sw ? 2.5 : RUNS[P.cls] * (1 + (P.spr || 0) * (MV.spr[P.cls] || .25))) * k * (G.uw ? .88 : 1), WK = sw ? 1.1 : WALK; let tgt = 0;
  if (im > .12) tgt = im < .55 ? WK * im / .55 : lerp(WK, RUN, (im - .55) / .45);
  if (!sw && P.pos.y - terrainH(P.pos.x, P.pos.z) < .1) { const e = .6, dx = (terrainH(P.pos.x + e, P.pos.z) - terrainH(P.pos.x - e, P.pos.z)) / (2 * e), dz = (terrainH(P.pos.x, P.pos.z + e) - terrainH(P.pos.x, P.pos.z - e)) / (2 * e), sl = Math.hypot(dx, dz);
    if (sl > 1.08) { P.slide = Math.min(1, P.slide + dt * 5); const gx = -dx / sl, gz = -dz / sl, v = 4 + (sl - 1.08) * 8; const kk = 1 - Math.exp(-3.5 * dt); P.vel.x += (gx * v + dir.x * im * 1.4 - P.vel.x) * kk; P.vel.z += (gz * v + dir.z * im * 1.4 - P.vel.z) * kk;
      P.spd = Math.hypot(P.vel.x, P.vel.z); P.head = turnTo(P.head, Math.atan2(P.vel.x, P.vel.z), 6, dt); P.turnW = 0; P.accL = lerp(P.accL, 0, .1);
      if (Math.random() < .5) smoke.emit(P.pos.x + rnd(-.3, .3), P.pos.y + .1, P.pos.z + rnd(-.3, .3), rnd(-.5, .5), rnd(.3, .8), rnd(-.5, .5), .8, .3, 1, .5, .45, .4, 0, 1.5, .5); return; } }
  P.slide = Math.max(0, P.slide - dt * 4);
  const ice = !sw && REALM && REALM.iceAt && P.pos.y < .5 && REALM.iceAt(P.pos.x, P.pos.z); P.ice = ice;
  if (tgt > 0) { const ax = P.pos.x + Math.sin(P.head) * .9, az = P.pos.z + Math.cos(P.head) * .9; tgt *= clamp(1 - (terrainH(ax, az) - terrainH(P.pos.x, P.pos.z)) / .9 * .5, .5, 1.12); }
  if (P.landT > 0) tgt *= 1 - P.landAmt * .8; if (P.jumpT > 0) tgt *= .6;
  let tw = 0; P.skid = Math.max(0, P.skid - dt);
  if (im > .12) { const hd = Math.atan2(dir.x, dir.z), ad = angDiff(P.head, hd);
    if (P.spd > 4.2 && Math.abs(ad) > 2.2) { P.spd = Math.max(0, P.spd - 34 * dt); P.skid = .22; if (P.spd < 1.3) P.head = hd; }
    else { const rate = lerp(15, 5.4, clamp(P.spd / 6.6, 0, 1)) * (AGI[P.cls] || 1) * (ice ? .55 : 1) * (sw ? .45 : 1), st = clamp(ad, -rate * dt, rate * dt); P.head += st; tw = st / Math.max(dt, 1e-3); } }
  P.turnW = lerp(P.turnW, tw, 1 - Math.exp(-10 * dt));
  const prev = P.spd, acc = (P.spd < tgt ? (P.spd < WALK ? 14 : 9.5) : (tgt < .1 ? 21 : 13)) * (AGI[P.cls] || 1) * (ice ? .4 : 1) * (sw ? .45 : 1) * (G.uw ? .75 : 1); if (tgt > 1) { if (P.brk > .12) P.brk = .12; } else if (tgt < .1 && P.spd > 3.6 && !(P.brk > 0) && !sw && !ice && P.state === 'free') { P.brk = .32; P.brkA = clamp((P.spd - 2.5) / 4, .4, 1); if (P.spd > 5 && !G.uw) puff(vec(P.pos.x + Math.sin(P.head) * .3, P.pos.y + .05, P.pos.z + Math.cos(P.head) * .3), 3, [.42, .38, .34], .5, .25); } P.spd = P.spd < tgt ? Math.min(tgt, P.spd + acc * dt) : Math.max(tgt, P.spd - acc * dt);
  P.accL = lerp(P.accL, clamp((P.spd - prev) / Math.max(dt, 1e-3) / 10, -1, 1), 1 - Math.exp(-6 * dt));
  P.vel.x = Math.sin(P.head) * P.spd; P.vel.z = Math.cos(P.head) * P.spd;
  if (im > .35 && P.spd > 1.4 && P.state === 'free' && !sw) { tryVault(); if (!P.vault && im > .6 && P.spd > 2.2 && P.jumpT <= 0) tryScramble(); } }
function airLoco(dt, dir, im) { const hs0 = Math.hypot(P.vel.x, P.vel.z), mx = Math.max(RUNS[P.cls], hs0); P.vel.x += dir.x * im * 9 * dt; P.vel.z += dir.z * im * 9 * dt; const hs = Math.hypot(P.vel.x, P.vel.z);
  if (hs > mx) { P.vel.x *= mx / hs; P.vel.z *= mx / hs; } P.spd = Math.min(hs, mx); if (hs > .5) P.head = Math.atan2(P.vel.x, P.vel.z); P.turnW = lerp(P.turnW, 0, .1); P.accL = lerp(P.accL, 0, .1); }
function glidePhys(dt, dir, im) { P.pull -= dt; const tgtP = P.dive ? -.9 : (P.pull > 0 ? .34 : -.11); P.gp = lerp(P.gp, tgtP, 1 - Math.exp(-(P.dive ? 2.2 : P.pull > 0 ? 3.4 : 1.8) * dt));
  P.gs = Math.max(6.5, P.gs + (-GRAV * Math.sin(P.gp) - .0115 * P.gs * P.gs) * dt); if (P.gs < 8 && P.gp > -.2) P.gp -= 1.2 * dt;
  let turn = 0; if (im > .15) turn = clamp(angDiff(P.head, Math.atan2(dir.x, dir.z)), -1, 1); const rate = 1.5 * turn; P.head += rate * dt; P.turnW = rate;
  const ch = Math.cos(P.gp); P.vel.set(Math.sin(P.head) * ch * P.gs, Math.sin(P.gp) * P.gs, Math.cos(P.head) * ch * P.gs); P.yaw = P.head; P.spd = P.gs * ch; }
function updatePlayer(dt) {
  P.t += dt; P.inv -= dt; P.dashCd -= dt; P.hurtT -= dt; P.gap -= dt; P.dodgeT = (P.dodgeT || 0) - dt; P.landT = Math.max(0, P.landT - dt); if (P.stars < 3) { P.starT += dt; if (P.starT >= 1.3) { P.stars++; P.starT = 0; } }
  const [dir, im] = moveDir(); const wiz = P.cls === 'wizard';
  if (P.state === 'dead') { P.vel.x *= Math.exp(-6 * dt); P.vel.z *= Math.exp(-6 * dt); P.vel.y -= GRAV * dt; P.pos.addScaledVector(P.vel, dt); const g = surfaceAt(P.pos.x, P.pos.z, P.pos.y); if (P.pos.y < g) { P.pos.y = g; P.vel.y = 0; } return; }
  if (P.state === 'ult') { input.slash = input.counter = input.star = input.ult = input.jump = input.hook = false; return; }
  if (input.ult) { input.ult = false; if (G.ult >= 100 && !P.gr && !P.vault) { startUlt(); return; } }
  if (input.hook) { input.hook = false; if (gpTarget && !P.gr && !P.vault && P.state !== 'dash') startGrapple(gpTarget); }
  if (input.jump) { input.jump = false; if (P.gr) P.gr.boost = true; else if (P.vault || P.ledge) { if (P.ledge) P.ledge.jump = true; }
    else if (!P.air && P.state !== 'dash' && P.jumpT <= 0 && P.rollT <= 0) { P.jumpT = .09; if (P.state === 'attack') P.state = 'free'; }
    else if (P.air && mvAirJump()) { } else if (P.air) { if (!P.glide) { const hs = Math.hypot(P.vel.x, P.vel.z); P.glide = true; P.dive = false; P.gs = Math.max(9, hs); P.gp = clamp(Math.atan2(P.vel.y, Math.max(hs, 1)), -.9, .3); if (hs > 1) P.head = Math.atan2(P.vel.x, P.vel.z); SFX.cape(); } else { P.glide = false; P.dive = false; } } }
  if (P.glideArm && P.vel.y < 5) { P.glideArm = false; P.glide = true; const hs = Math.hypot(P.vel.x, P.vel.z); P.gs = Math.max(11, hs); P.gp = clamp(Math.atan2(P.vel.y, Math.max(hs, 1)), -.9, .3); }
  if (input.counter) { input.counter = false; if (!P.gr && !P.vault && !P.ledge && !tryCounter() && P.dashCd <= 0) startDash(dir.clone()); }
  if (input.star) { input.star = false; if (P.stars > 0 && !P.gr && !P.ledge && (P.state === 'free' || (P.state === 'attack' && P.atk.t > P.atk.a.dur * .55))) startThrow(); }
  if (P.glide) { const was = P.dive; P.dive = input.held; if (was && !P.dive) { P.pull = .85; SFX.cape(); floatText('Swoop', vec(P.pos.x, P.pos.y + 2.4, P.pos.z), false, '#bff6ff'); } input.slash = false; }
  else if (input.slash || input.held) { const fresh = input.slash; input.slash = false;
    if (P.ledge) { } else if (P.air && !P.gr) { if (fresh && P.state === 'free' && !P.plunge) { P.plunge = true; P.vel.y = -24; P.vel.x *= .3; P.vel.z *= .3; SFX.dash(); } }
    else if (!P.gr && !P.vault && P.rollT <= 0) { if (P.state === 'free') freeflow(dir); else if (P.state === 'attack' && P.atk.t > P.atk.a.dur * .3) P.atk.q = true; } }
  if (P.gr) { updateGrapple(dt); return; }
  if (P.vault) { updateVault(dt); return; }
  if (P.ledge) { updateLedge(dt, dir, im); return; }
  if (P.jumpT > 0) { P.jumpT -= dt; if (P.jumpT <= 0) { P.jumpT = 0; P.vel.y = (P.swim ? 4.2 : 6.4) + Math.min(P.spd, 7) * .1 + (P.scr ? .6 : 0); P.jumped = true; P.coy = 0; P.scr = false; P.swim = false; P.air = true; SFX.jump(); puff(vec(P.pos.x, P.pos.y + .1, P.pos.z), 4, [.42, .38, .34], .6, .3); } }
  P.spin = 0; let loco = false;
  if (P.state === 'free') loco = true;
  else if (P.state === 'lunge') { const L = P.lunge; L.t += dt; const e = L.e; if (e.dead) P.state = 'free'; else { const dx = e.pos.x - P.pos.x, dz = e.pos.z - P.pos.z, d = Math.hypot(dx, dz), sp = lerp(26, 9, clamp(L.t / .55, 0, 1)); faceTo(e); P.vel.x = dx / d * sp; P.vel.z = dz / d * sp;
      P.ghostT -= dt; if (P.ghostT <= 0) { P.ghostT = .07; spawnGhost(HCOL); } if (d < 1.9 + (e.def.scale > 3 ? 2.2 : 0) || L.t > .62) { P.vel.x *= .2; P.vel.z *= .2; startAttack(L.k, e); } } }
  else if (P.state === 'attack') { const A = P.atk, a = A.a; A.t += dt; const u = A.t / a.dur;
    if (wiz) { tmpV.copy(dir).multiplyScalar(2.6 * Math.min(1, im * 1.25)); P.vel.x = lerp(P.vel.x, tmpV.x, 1 - Math.exp(-8 * dt)); P.vel.z = lerp(P.vel.z, tmpV.z, 1 - Math.exp(-8 * dt));
      const n = A.target && !A.target.dead ? A.target : null; if (n) faceTo(n); else if (im > .15) P.yaw = turnTo(P.yaw, Math.atan2(dir.x, dir.z), 14, dt); if (!A.done && u >= a.hit) { A.done = true; if (A.k < 2) castBolt(); else nova(); } }
    else { if (A.target && !A.target.dead && u < .3) faceTo(A.target); else if (u < .25 && im > .3) P.yaw = turnTo(P.yaw, Math.atan2(dir.x, dir.z), 20, dt);
      const f = u > .25 && u < .6 ? a.lunge : 0; P.vel.x = lerp(P.vel.x, Math.sin(P.yaw) * f, 1 - Math.exp(-18 * dt)); P.vel.z = lerp(P.vel.z, Math.cos(P.yaw) * f, 1 - Math.exp(-18 * dt));
      if (!A.arc && u >= (A.k === 2 ? .12 : .3)) { A.arc = true; spawnArc(vec(P.pos.x, P.pos.y + (A.k === 2 ? .95 : 1.12), P.pos.z), P.yaw, A.k, P.cls === 'knight' ? 0xb57bff : 0x7fe6ff); }
      if (A.k === 2) P.spin = -TAU * easeIO(clamp((u - .12) / .62, 0, 1)); if (!A.done && u >= a.hit) { A.done = true; doHit(); } if (A.k === 2 && u > .2 && u < .75 && !A.mid) { A.mid = true; doHit(); } }
    if (A.t >= a.dur) { const next = (A.k + 1) % 3; if (A.q) { P.gap = .5; P.step = next; P.state = 'free'; freeflow(dir); } else { P.state = 'free'; P.step = next; P.gap = .55; } } }
  else if (P.state === 'dash') { const d = P.dash; d.t += dt;
    if (wiz) { P.vel.x *= Math.exp(-20 * dt); P.vel.z *= Math.exp(-20 * dt); if (!d.done && d.t >= .05) { d.done = true; spawnGhost(0xa98bff); burst(vec(P.pos.x, P.pos.y + 1, P.pos.z), 18, [.7, .55, 1], 6, .4); const to = P.pos.clone().addScaledVector(d.dir, 5); collide(to, P.pos.y, .4); P.pos.x = to.x; P.pos.z = to.z;
        burst(vec(P.pos.x, P.pos.y + 1, P.pos.z), 18, [.6, .9, 1], 6, .4); spawnRing(P.pos, 1.6, 0xa98bff, .3); } if (d.t >= .2) { P.state = 'free'; P.inv = Math.max(P.inv, .15); } }
    else { const sp = d.t < .2 ? lerp(19, 12, d.t / .2) : 0; P.vel.x = d.dir.x * sp; P.vel.z = d.dir.z * sp; if (P.air) P.vel.y = Math.max(P.vel.y, 0); P.ghostT -= dt; if (P.ghostT <= 0) { P.ghostT = .045; spawnGhost(); }
      if (d.t >= .24) { P.state = 'free'; P.vel.x *= .4; P.vel.z *= .4; } } }
  else if (P.state === 'throw') { P.throwT += dt; loco = true;
    if (!P.thrown && P.throwT > (wiz ? .1 : .08)) { P.thrown = true; const n = P.throwTarget && !P.throwTarget.dead ? P.throwTarget : null;
      if (wiz) { const from = handPos(); shoot('fire', from, aimAt(from, n), 15); SFX.fire(); vmKick = 1.5; } else { const from = vec(P.pos.x, P.pos.y + 1.15, P.pos.z); if (G.view === '1p') from.copy(handPos()); shoot('star', from, aimAt(from, n), 26); SFX.star(); vmKick = 1; } }
    if (P.throwT > (wiz ? .3 : .22)) P.state = 'free'; }
  if (!loco && !P.glide) { const hs = Math.hypot(P.vel.x, P.vel.z); P.spd = hs; if (hs > .3) P.head = Math.atan2(P.vel.x, P.vel.z); P.turnW = lerp(P.turnW, 0, .2); }
  if (P.rollT > 0) { P.rollT -= dt; const rs = Math.max(P.spd, 4.5); P.vel.x = Math.sin(P.head) * rs; P.vel.z = Math.cos(P.head) * rs; P.spd = rs; loco = false; }
  if (P.glide) glidePhys(dt, dir, im); else if (loco) { if (!P.air) groundLoco(dt, dir, im, P.state === 'throw' ? .45 : 1); else airLoco(dt, dir, im); } if (G.uw && P.air && !P.glide && !P.plunge) uwDrag(dt, im);
  if (!P.glide && !(P.state === 'dash' && P.air)) P.vel.y -= GRAV * dt * (G.uw ? .3 : P.air && P.vel.y < 0 ? 1.3 : 1); { const fl = G.uw && !P.plunge && !P.dive ? -lerp(4.2, 2.2, clamp(Math.hypot(P.vel.x, P.vel.z) / 5, 0, 1)) : -44; if (P.vel.y < fl) P.vel.y = G.uw ? lerp(P.vel.y, fl, .2) : fl; }
  if (G.view === '1p' && !P.glide && (P.state === 'free' || P.state === 'throw')) P.yaw = cam.yaw; else if ((P.state === 'free' || P.rollT > 0) && !P.glide) P.yaw = turnTo(P.yaw, P.head, P.air ? (G.uw ? 3.6 : 5) : 20, dt);
  P.bank = lerp(P.bank, P.glide ? clamp(-P.turnW * .45, -.5, .5) : (!P.air ? clamp(-P.turnW * P.spd * .032, -.24, .24) : 0), 1 - Math.exp(-(P.glide ? 4 : 8) * dt));
  const tH = terrainH(P.pos.x, P.pos.z), lk = inLake(P.pos.x, P.pos.z); P.swim = !P.air && lk && tH < -1.75; const wade = !P.swim && tH < -.6 && lk && !P.air; if (wade) { P.vel.x *= .55; P.vel.z *= .55; P.spd = Math.min(P.spd, 3); if (Math.random() < .2 && P.spd > 1) glows.emit(P.pos.x, 0, P.pos.z, rnd(-1, 1), rnd(.5, 1.5), rnd(-1, 1), .5, .3, .1, .6, .8, 1); }
  P.pos.x += P.vel.x * dt; P.pos.z += P.vel.z * dt; const bx = P.pos.x, bz = P.pos.z; collide(P.pos, P.pos.y, .4);
  if (!P.air && Math.hypot(P.pos.x - bx, P.pos.z - bz) > P.spd * dt * .6 && P.spd > 2) { P.spd *= Math.exp(-6 * dt); }
  P.pos.y += P.vel.y * dt;
  const g = surfaceAt(P.pos.x, P.pos.z, P.pos.y - P.vel.y * dt);
  if (P.pos.y <= g) { const vy = P.vel.y; P.pos.y = g; if (P.air) onLand(vy); P.vel.y = 0; P.air = false; P.airT = 0; }
  else if (!P.air && P.pos.y - g < .6 && P.vel.y <= 0) { P.pos.y = g; P.vel.y = 0; }
  else { P.air = true; P.airT += dt; }
  if (P.air && !P.glide && !P.gr && P.state === 'free' && P.vel.y < 2.5 && P.airT > .06 && P.rollT <= 0) tryLedge(dir, im);
  if (P.pos.y < (REALM ? REALM.voidY : -20)) fellOut(); }

/* poses for the player hero */
function poseNinja(b) { const st = P.state;
  if (st === 'attack') swingN(b, P.atk.t / P.atk.a.dur, P.atk.k, P.cls === 'knight');
  else if (st === 'dash' || st === 'lunge') { b.spine.rotation.x += .5; b.armL.rotation.x += .9; b.armR.rotation.x += .9; b.thighL.rotation.x -= .5; b.thighR.rotation.x += .6; b.shinR.rotation.x += .8; b.head.rotation.x -= .2; }
  else if (st === 'throw') throwN(b, clamp(P.throwT / .22, 0, 1));
  else if (st === 'ult') { b.armR.rotation.x -= 1.2; b.armR.rotation.z -= .6; b.spine.rotation.y += .8; b.spine.rotation.x += .35; b.thighL.rotation.x -= .6; b.shinL.rotation.x += .6; b.thighR.rotation.x += .4; b.shinR.rotation.x += .9; b.hips.position.y -= .15; }
  if (P.gr) { b.armR.rotation.x -= 2.5; b.armR.rotation.z -= .2; b.armL.rotation.x += .4; b.thighL.rotation.x -= .5; b.shinL.rotation.x += .9; b.thighR.rotation.x += .2; b.shinR.rotation.x += .5; }
  else if (P.vault) { const u = clamp(P.vault.t / P.vault.dur, 0, 1), e = Math.sin(Math.PI * u); b.armL.rotation.x -= 1.1 * e; b.armR.rotation.x -= 1.1 * e; b.thighL.rotation.x -= 1.3 * e; b.thighR.rotation.x -= .9 * e; b.shinL.rotation.x += 1.6 * e; b.shinR.rotation.x += 1.3 * e; b.spine.rotation.x += .5 * e; }
  else if (P.glide) { const fl = Math.sin(P.t * 8.5) * .05, sw = Math.sin(P.t * 2.6); b.armL.rotation.z += 1.35 + fl; b.armR.rotation.z -= 1.35 + fl; b.armL.rotation.x -= .25; b.armR.rotation.x -= .25; b.foreL.rotation.x -= .12; b.foreR.rotation.x -= .12; b.thighL.rotation.x += .18 + sw * .1; b.thighR.rotation.x += .1 - sw * .1; b.shinL.rotation.x += .25 + .1 * Math.max(0, sw); b.shinR.rotation.x += .15; b.head.rotation.x -= .75; b.spine.rotation.x -= .1; b.chest.rotation.z += P.bank * .3; }
  else if (P.air && st === 'free' && P.rollT <= 0 && !P.uwS && !P.skyF) { const k = clamp((P.vel.y + 7) / 9, 0, 1), pd = (1 - k) * clamp(P.airT - .4, 0, 1), q = Math.sin(P.t * 7);
    b.thighL.rotation.x -= lerp(.25, .75, k) + q * .22 * pd; b.thighR.rotation.x += lerp(.1, -.2, k) - q * .22 * pd; b.shinL.rotation.x += lerp(.4, 1.1, k) + Math.max(0, q) * .3 * pd; b.shinR.rotation.x += lerp(.2, .55, k) + Math.max(0, -q) * .3 * pd;
    b.armL.rotation.z += lerp(.95, .45, k) + Math.sin(P.t * 5) * .08 * pd; b.armR.rotation.z -= lerp(.95, .45, k) + Math.sin(P.t * 5 + 1) * .08 * pd; b.armL.rotation.x -= .3 * k; b.spine.rotation.x += .12 * k - .08 * (1 - k); b.head.rotation.x += .1 * (1 - k); if (P.plunge) { b.armR.rotation.x -= 2.6; b.spine.rotation.x += .4; } } }
function poseWizard(b) { const st = P.state;
  if (st === 'attack') castW(b, P.atk.t / P.atk.a.dur, P.atk.k);
  else if (st === 'dash') { const u = clamp(P.dash.t / .2, 0, 1), e = Math.sin(Math.PI * u); b.hips.position.y -= .12 * e; b.spine.rotation.x += .35 * e; b.armL.rotation.x += .6 * e; }
  else if (st === 'throw') throwW(b, clamp(P.throwT / .3, 0, 1));
  else if (st === 'ult') { b.hips.position.y += .45; b.armL.rotation.x -= .25; b.spine.rotation.x -= .22; b.head.rotation.x -= .3; b.thighL.rotation.x -= .25; b.thighR.rotation.x += .2; b.book.position.y += .15; b.book.rotation.y += P.t * 3; }
  if (P.gr) { b.armL.rotation.x += .7; b.thighL.rotation.x -= .3; b.thighR.rotation.x += .2; }
  else if (P.vault) { const e = Math.sin(Math.PI * clamp(P.vault.t / P.vault.dur, 0, 1)); b.thighL.rotation.x -= .8 * e; b.thighR.rotation.x -= .5 * e; b.spine.rotation.x += .4 * e; }
  else if (P.glide) { b.armL.rotation.z += .5; b.head.rotation.x -= .7; b.thighL.rotation.x += .2; b.thighR.rotation.x += .2; b.book.position.y += .12; }
  else if (P.air && st === 'free' && P.rollT <= 0 && !P.uwS && !P.skyF) { const k = clamp((P.vel.y + 7) / 9, 0, 1); b.thighL.rotation.x -= lerp(.15, .45, k); b.thighR.rotation.x -= .15; b.hips.position.y += .05; b.armL.rotation.z += lerp(.5, .2, k); b.spine.rotation.x += .1 * k; } }
function swimPose(b, wiz, sp) { const mv = clamp(sp / 1.2, 0, 1), tr = 1 - mv, ph = P.phase, sL = ph % TAU, sR = (ph + Math.PI) % TAU, tt = P.t * 3.6;
  if (!wiz) { b.armL.rotation.x += sL * mv + (Math.sin(tt) * .3 - .25) * tr; b.armR.rotation.x += sR * mv + (Math.sin(tt + 1) * .3 - .25) * tr; b.armL.rotation.z += .2 * mv + (.85 + Math.sin(tt) * .25) * tr; b.armR.rotation.z -= .2 * mv + (.85 + Math.sin(tt) * .25) * tr;
    b.foreL.rotation.x -= .35 * mv; b.foreR.rotation.x -= .35 * mv; const k = Math.sin(ph * 3); b.thighL.rotation.x += k * .28 * mv + Math.sin(P.t * 4) * .45 * tr; b.thighR.rotation.x -= k * .28 * mv + Math.sin(P.t * 4 + 2) * .45 * tr;
    b.shinL.rotation.x += .2 + .5 * tr * (.5 + .5 * Math.sin(P.t * 4 + 1)); b.shinR.rotation.x += .2 + .5 * tr * (.5 + .5 * Math.sin(P.t * 4 + 3)); }
  else { b.armL.rotation.x += sL * mv * .8 - .3 * tr; b.armL.rotation.z += .8 * tr; b.thighL.rotation.x += Math.sin(ph * 3) * .25; b.thighR.rotation.x -= Math.sin(ph * 3) * .25; }
  b.head.rotation.x -= 1.05 * mv; b.head.rotation.y += Math.sin(ph) * .35 * mv; b.spine.rotation.x -= .1 * mv; }
function ledgePose(b, wiz) { const L = P.ledge;
  if (L.ph < 2) { const sw = Math.sin(P.t * 5) * .04 * Math.exp(-L.t * 2); if (!wiz) { b.armL.rotation.x -= 2.85; b.armR.rotation.x -= 2.85; b.armL.rotation.z -= .18; b.armR.rotation.z += .18; b.foreL.rotation.x -= .15; b.foreR.rotation.x -= .15; } else b.armL.rotation.x -= 2.7;
    b.thighL.rotation.x -= .25 + sw; b.thighR.rotation.x -= .05 - sw; b.shinL.rotation.x += .45; b.shinR.rotation.x += .25; b.head.rotation.x -= .25; b.spine.rotation.x -= .05; }
  else { const u = clamp(L.t / .6, 0, 1), pull = easeIO(clamp(u / .6, 0, 1)), knee = Math.sin(Math.PI * clamp((u - .2) / .8, 0, 1));
    if (!wiz) { b.armL.rotation.x -= lerp(2.85, .2, pull); b.armR.rotation.x -= lerp(2.85, .2, pull); b.foreL.rotation.x -= .6 * Math.sin(Math.PI * pull); b.foreR.rotation.x -= .6 * Math.sin(Math.PI * pull); } else b.armL.rotation.x -= lerp(2.7, .3, pull);
    b.thighL.rotation.x -= 1.5 * knee; b.shinL.rotation.x += 1.9 * knee; b.thighR.rotation.x -= .3 * knee; b.shinR.rotation.x += .6 * knee; b.spine.rotation.x += .55 * knee; b.head.rotation.x += .1 * knee; } }
function gaitSharp(b, gs, wiz) { const rb = clamp((gs - 1.9) / 2.6, 0, 1), k = (P.spr || 0) * rb; if (k < .01) return;
  b.spine.rotation.x += .1 * k; b.head.rotation.x -= .06 * k; if (wiz) return; b.armL.rotation.x *= 1 + .3 * k; b.armR.rotation.x *= 1 + .3 * k; b.foreL.rotation.x -= .22 * k; b.foreR.rotation.x -= .22 * k; }
function stancePose(b, wiz, ground, sp, dt) {
  if (ground) { b.head.rotation.y += clamp(P.turnW * .09, -.32, .32); b.chest.rotation.y += clamp(P.turnW * .035, -.12, .12); }
  let near = false; if (G.mode === 'play' && P.state === 'free' && ground && !P.swim && P.jumpT <= 0 && P.rollT <= 0) { for (const e of G.enemies) { if (e.dead || e.state === 'spawn') continue; if (Math.hypot(e.pos.x - P.pos.x, e.pos.z - P.pos.z) < 9) { near = true; break; } } }
  P.cbt = lerp(P.cbt || 0, near ? 1 : 0, 1 - Math.exp(-(near ? 7 : 4) * dt)); const cw = P.cbt * (1 - sm01((sp - .6) / 1.8)) * (P.landT > 0 ? .3 : 1);
  if (cw > .01) { stanceOf(b, P.cls, cw, P.t); if (!wiz && P.cbt > .5) katShow = Math.max(katShow, .2); }
  if (P.state !== 'free') { P.brk = 0; P.skid = 0; }
  if (P.brk > 0 && ground) { P.brk -= dt; const tt = .32 - P.brk, k = (P.brkA || 1) * sm01(tt / .06) * (1 - sm01((tt - .18) / .14)); brakePose(b, P.cls, k); }
  if (P.skid > 0 && ground) skidPose(b, P.cls, clamp(P.skid / .22, 0, 1)); }
function footstep() { const hard = REALM ? REALM.hard(P.pos.x, P.pos.z) || P.pos.y - terrainH(P.pos.x, P.pos.z) > .4 : Math.hypot(P.pos.x - TOWN.x, P.pos.z - TOWN.z) < TOWN.r - 6 || P.pos.y - terrainH(P.pos.x, P.pos.z) > .4 || Math.max(Math.abs(P.pos.x - CASTLE.x), Math.abs(P.pos.z - CASTLE.z)) < 26;
  SFX.step(clamp(P.spd / 6, .25, 1), hard); if (P.spd > 4 && !hard && Math.random() < .7) for (let i = 0; i < 3; i++) smoke.emit(P.pos.x + rnd(-.2, .2), P.pos.y + .08, P.pos.z + rnd(-.2, .2), rnd(-.4, .4), rnd(.2, .5), rnd(-.4, .4), .7, .25, .9, .46, .4, .34, 0, 1.5, .5); }
function splash() { for (let i = 0; i < 5; i++) glows.emit(P.pos.x + rnd(-.5, .5), -.05, P.pos.z + rnd(-.5, .5), rnd(-1, 1), rnd(1, 2.2), rnd(-1, 1), .45, .14, .04, .75, .88, 1, 6, 0); if (P.spd > .4) SFX.step(.3, false); }
function posePlayer(dt) { const r = P.rig, b = r.b, wiz = P.cls === 'wizard';
  if (P.state === 'dead' && G.mode !== 'title') { if (!P.rag) P.rag = makeRag(r, P.vel.x * .5 + (P.lastHitX || 0), P.vel.z * .5 + (P.lastHitZ || 0)); stepRag(P.rag, dt); applyRag(r, P.rag); clothStep(r, dt); r.sync(); return; } P.rag = null; r.reset(); P.uwS = uwSwimming();
  const ground = !P.air && !P.glide && !P.gr && !P.vault; const sp = ground ? P.spd : 0;
  const turnStep = ground && !P.swim && P.slide < .3 && P.spd < .8 && P.state === 'free' ? Math.min(1.1, Math.abs(P.turnW) * .4) : 0, sp2 = Math.max(P.slide > .3 ? 0 : sp, turnStep);
  if (P.swim) { P.phase += dt * (2.4 + sp * 1.3); const sg = Math.sin(P.phase) >= 0 ? 1 : -1; if (sg !== P.lastSgn) { P.lastSgn = sg; splash(); } }
  else if (ground && (P.state === 'free' || P.state === 'throw')) { P.phase += dt * TAU * sp2 / strideOf(sp2); const sg = Math.sin(P.phase) >= 0 ? 1 : -1; if (sg !== P.lastSgn) { P.lastSgn = sg; if (sp2 > .6) footstep(); } }
  const gs = P.swim ? 0 : ground && (P.state === 'free' || P.state === 'throw') ? sp2 : P.state === 'attack' ? Math.min(sp, 1.5) : 0;
  P.fat = clamp((P.fat || 0) + (ground && sp > 4.5 ? dt * .09 : -dt * .06), 0, 1);
  if (wiz) { gaitW(r, P.t, gs, P.phase, P.accL); gaitSharp(b, gs, true); poseWizard(b); } else { gaitN(r, P.t, gs, P.phase, P.accL); gaitSharp(b, gs, false); poseNinja(b); if (P.cls === 'knight') { for (const n of ['thighL', 'thighR', 'shinL', 'shinR']) b[n].rotation.x *= .55; b.spine.rotation.x *= .65; } }
  if (P.jumpT > 0) { b.hips.position.y -= .13; b.thighL.rotation.x -= .45; b.thighR.rotation.x -= .45; b.shinL.rotation.x += .8; b.shinR.rotation.x += .8; b.spine.rotation.x += .2; }
  if (P.landT > 0 && P.landDur > 0) { const k = P.landAmt * Math.sin(Math.PI * .5 * (P.landT / P.landDur)) ** .7; b.hips.position.y -= .42 * k; b.thighL.rotation.x -= 1 * k; b.thighR.rotation.x -= .8 * k; b.shinL.rotation.x += 1.6 * k; b.shinR.rotation.x += 1.4 * k; b.spine.rotation.x += .45 * k; b.armL.rotation.x -= .5 * k; b.armR.rotation.x -= .5 * k; }
  let rollP = 0; if (P.rollT > 0) { const u = 1 - P.rollT / .62, e = Math.sin(Math.PI * u); rollP = TAU * easeIO(u); b.thighL.rotation.x -= 1.7 * e; b.thighR.rotation.x -= 1.6 * e; b.shinL.rotation.x += 2.2 * e; b.shinR.rotation.x += 2.2 * e; b.spine.rotation.x += .8 * e; b.head.rotation.x += .6 * e; b.armL.rotation.x -= 1 * e; b.armR.rotation.x -= 1 * e; }
  if (P.hurtT > 0) { const h = P.hurtT / .3; b.spine.rotation.x -= .35 * h; b.head.rotation.x -= .3 * h; }
  if (P.slide > 0) { const k = P.slide; b.hips.position.y -= .22 * k; b.thighL.rotation.x -= .75 * k; b.thighR.rotation.x += .25 * k; b.armL.rotation.z += .75 * k; if (!wiz) { b.shinL.rotation.x += .35 * k; b.shinR.rotation.x += 1.25 * k; b.armR.rotation.z -= .75 * k; } b.armL.rotation.x -= .3 * k; b.spine.rotation.x += .18 * k; b.spine.rotation.y += .35 * k; b.head.rotation.y -= .3 * k; }
  if (P.swim) swimPose(b, wiz, sp); if (P.ledge) ledgePose(b, wiz); uwPlayerPose(b, wiz, ground, sp, dt); stancePose(b, wiz, ground, sp, dt);
  { const st = 1 - clamp(sp / 1.6, 0, 1); if (ground && !P.swim) { b.chest.rotation.x += Math.sin(P.t * (2 + P.fat * 2.2)) * (.012 + .035 * P.fat) * st; b.spine.rotation.x += .1 * P.fat * st; } }
  { let tgt = 0; if (G.view !== '1p' && (P.state === 'free' || P.state === 'throw') && !P.glide && !P.swim && !P.ledge && G.mode === 'play') { let best = 10; for (const e of G.enemies) { if (e.dead) continue; const d = Math.hypot(e.pos.x - P.pos.x, e.pos.z - P.pos.z); if (d < best) { best = d; tgt = angDiff(P.yaw, Math.atan2(e.pos.x - P.pos.x, e.pos.z - P.pos.z)); } }
      if (best >= 10) { const d = angDiff(P.yaw, cam.yaw); tgt = Math.abs(d) < 1.9 ? d : 0; } } P.look = lerp(P.look || 0, clamp(tgt, -1.1, 1.1), 1 - Math.exp(-5 * dt)); b.head.rotation.y += P.look * .62; b.chest.rotation.y += P.look * .22; }
  { const key = P.cls + P.state + (P.atk ? P.atk.k + '|' + (P.atk.id || (P.atk.id = Math.random())) : '') + (P.air ? 'a' : '') + (P.glide ? 'g' : '') + (P.swim ? 's' : '') + (P.ledge ? 'l' + P.ledge.ph : '') + (P.vault ? 'v' : '') + (P.rollT > 0 ? 'r' : '') + (P.gr ? 'h' : '') + (P.slide > .3 ? 'd' : '') + (P.jumpT > 0 ? 'j' : '') + (P.skid > 0 ? 'k' : '');
    (P.anim || (P.anim = {})).rate = P.state === 'attack' || P.state === 'dash' || P.state === 'lunge' || P.state === 'throw' ? 20 : P.uwS || P.uwK > .5 ? 7 : 13; animPost(r, P.anim, key, dt, P.vel.x, P.vel.z, P.yaw, P.glide || P.swim || P.uwS ? .4 : 1); }
  if (ground && !P.swim && P.slide < .3 && P.rollT <= 0 && !P.ledge && P.state !== 'dead' && P.state !== 'ult' && P.state !== 'dash' && (G.view !== '1p' || G.mode === 'title')) { footIK(b, wiz, dt);
    if (P.pos.y - terrainH(P.pos.x, P.pos.z) < .1) { const hx = Math.sin(P.yaw) * .8, hz = Math.cos(P.yaw) * .8, up = (terrainH(P.pos.x + hx, P.pos.z + hz) - terrainH(P.pos.x - hx, P.pos.z - hz)) / 1.6; b.spine.rotation.x += clamp(up * .45, -.16, .24) * clamp(sp / 1.6, 0, 1); } }
  else { P.hipIK = lerp(P.hipIK, 0, .2); P.ikL = lerp(P.ikL, 0, .2); P.ikR = lerp(P.ikR, 0, .2); }
  if (P.flipT > 0 && P.cls === 'ninja' && P.air) { P.flipT = Math.max(0, P.flipT - dt); const u = 1 - P.flipT / .46; b.hips.rotation.x -= TAU * easeIO(u); }
  const tp = P.gr ? .35 : P.glide ? clamp(1.25 - P.gp * .6, 1.05, 1.75) : P.swim ? (sp > .5 ? 1.2 : .12) : P.uwS ? P.uwP : P.skyF ? 1.25 : 0; P.pitch = lerp(P.pitch, tp, 1 - Math.exp(-(P.uwS ? 4.5 : 8) * dt));
  r.pos.set(P.pos.x, P.pos.y + PIV + (P.swim ? .2 * clamp(sp / 1.2, 0, 1) - .06 + Math.sin(P.t * 2.2) * .04 : 0) + (P.uwY || 0), P.pos.z); r.rot.x = P.pitch + rollP; r.rot.y = P.yaw + P.spin; r.rot.z = P.bank + (P.uwR || 0);
  r.visible = G.view !== '1p' || G.mode === 'title'; if (r.visible) clothStep(r, dt);
  P.blink = (P.blink || 0) - dt; const fl = P.blink > 0 && P.state !== 'ult' ? (Math.sin(P.t * 50) > 0 ? .3 : 0) : 0; r.mat.U.set('uFlash', [fl, fl * .1, fl * .1]);
  if (wiz) { const cast = P.state === 'attack' || P.state === 'throw' || P.state === 'ult'; handGlow.scale = .42 + (cast ? .35 : 0) + Math.sin(P.t * 6) * .05; setSprCol(handGlow, P.state === 'throw' ? 0xff9a4a : 0xb08cff);
    crysGlow.op = .55 + Math.sin(P.t * 3) * .2; bookGlow.op = .22 + Math.sin(P.t * 2.4) * .06 + (P.state === 'ult' ? .4 : 0);
    if (Math.random() < .3 && r.visible) { const hp = r.wpos('hand'); glows.emit(hp.x + rnd(-.15, .15), hp.y + rnd(-.1, .1), hp.z + rnd(-.15, .15), rnd(-.2, .2), rnd(.2, .7), rnd(-.2, .2), .6, .12, .02, .7, .55, 1); } }
  else { katShow -= dt; const ks = P.state === 'attack' || P.state === 'ult' || P.state === 'lunge' || katShow > 0 ? 1 : 0; const W = P.cls === 'knight' ? kBlade : pKat; W.ks = Math.max(.001, lerp(W.ks || .001, ks, 1 - Math.exp(-(ks ? 30 : 8) * dt))); W.setLocalScale(W.ks, W.ks, W.ks); }
  for (const s of [handGlow, crysGlow, bookGlow]) s.visible = wiz && r.visible;
  r.sync();
  const fp = G.view === '1p' && G.mode !== 'title'; VM.ninja.enabled = fp && !wiz; vmKat.enabled = P.cls !== 'knight'; vmKB.enabled = P.cls === 'knight'; VM.wizard.enabled = fp && wiz; vmKick = Math.max(0, vmKick - dt * 6);
  if (fp) { const mv = clamp(sp / 1.6, 0, 1), bob = Math.sin(P.phase * 2) * .012 * mv, th = Math.tan(camE.camera.fov * Math.PI / 360), asp = camera.aspect, hx = .62 * th * asp * .72, hy = -.62 * th * .62; if (!wiz) { let rx = -1.1, rz = -.35, ry = 0;
      if (P.state === 'attack') { const u = P.atk.t / P.atk.a.dur, k = P.atk.k; if (k === 0) { const e = u < .3 ? u / .3 : 1; ry = lerp(.9, -1.4, easeOut(clamp((u - .3) / .25, 0, 1))) * e; rx = -1.3; rz = -1.4 * e; } else if (k === 1) { rx = lerp(-2.4, -.2, easeOut(clamp((u - .3) / .25, 0, 1))); rz = -.2; } else { ry = -TAU * easeIO(clamp((u - .12) / .62, 0, 1)) * .3; rz = -1.5; } }
      vmPivot.setLocalPosition(hx + Math.cos(P.phase) * .01 * mv, hy + bob, -.62); vmPivot.setLocalEulerAngles(0, ry * 57.3, 0); vmKat.setLocalRotation(eulerQ({ x: rx, y: 0, z: rz }, 'XYZ', new pc.Quat())); }
    else { vmOrb.setLocalPosition(-hx * .95, hy * .75 + bob, -.66 + vmKick * .12); const s = .3 + vmKick * .25 + Math.sin(P.t * 6) * .02; vmOrb.setLocalScale(s, s, s); vmOrb.om.emissive = colHex(P.state === 'throw' ? 0xff9a4a : 0xb08cff); vmOrb.om.update(); vmBook.setLocalPosition(hx * .9, hy + bob + Math.sin(P.t * 2.4) * .01, -.66); } } }

/* ================= enemy AI ================= */
function wizEnemyPose(e, amp) { const b = e.rig.b, d = e.def; gaitW(e.rig, G.t + e.ph0, amp * e.spd / d.scale, e.phase, 0);
  if (e.state === 'spawn') { b.hips.position.y -= .5 * (1 - clamp(e.t / .7, 0, 1)); }
  else if (e.state === 'wind') { const u = easeOut(clamp(e.t / d.wind, 0, 1)); b.armL.rotation.x -= .3 * u; b.chest.rotation.y -= .35 * u; b.spine.rotation.x -= .12 * u; b.hips.position.y += .12 * u; }
  else if (e.state === 'recover') { const w = 1 - clamp(e.t / .5, 0, 1); b.armL.rotation.x += 1.15 * w; b.spine.rotation.x += .2 * w; }
  else if (e.state === 'stagger') { const w = 1 - clamp(e.t / e.stag, 0, 1); b.spine.rotation.x -= .4 * w; b.head.rotation.x -= .3 * w; } }
function teleShow(e, u, half, col, x, z, s, yaw) { const T = e.tele; T.visible = true; T.u('uFill', u); T.u('uT', G.t); T.u('uHalf', half); T.u('uCol', hexLin(col)); T.set(x, e.y + .06, z, s, yaw); }
function updateEnemy(e, dt) { if (e.scr && !e.dead && !e.mirror && e.scr(e, dt)) return; const d = e.def, b = e.rig.b, M = e.mat.U;
  e.flash = Math.max(0, e.flash - dt * 11); M.set('uFlash', [e.flash * .34, e.flash * .22, e.flash * .2]);
  if (e.dead) { e.deadT += dt; M.set('uDis', clamp((e.deadT - .75) * 1.3, 0, 1.3)); e.rig.pos.set(e.pos.x, e.y, e.pos.z); if (!e.rag) e.rag = makeRag(e.rig, e.knock.x * .9 + e.vel.x * .5, e.knock.z * .9 + e.vel.z * .5); stepRag(e.rag, dt); applyRag(e.rig, e.rag); clothStep(e.rig, dt); e.rig.sync();
    e.warn = false; if (e.cls !== 'ninja') e.kat.visible = false; if (e.deadT > 1.75) releaseEnemy(e); return; }
  e.t += dt; e.cool -= dt; e.leapCd -= dt; e.wt -= dt;
  if (e.mirror) mirrorEnemy(e, dt); else { const TG = e.tg = enemyTarget(e);
  const dx = TG.pos.x - e.pos.x, dz = TG.pos.z - e.pos.z, dist = Math.hypot(dx, dz), toYaw = Math.atan2(dx, dz), pd = TG.dead, dy = TG.pos.y - e.y, reach = Math.abs(dy) < 2.3;
  if (!e.aggro && dist < (e.camp.boss ? 30 : 24) && !pd) e.aggro = true; if (e.aggro && (pd || (dist > 42 && Math.hypot(e.pos.x - e.home.x, e.pos.z - e.home.z) > 30))) e.aggro = false;
  let move = 0, want = toYaw; e.warn = false;
  switch (e.state) {
    case 'spawn': M.set('uDis', Math.max(0, 1 - e.t / .7)); if (e.t > .7) { M.set('uDis', 0); setState(e, 'chase'); } break;
    case 'stagger': if (e.t > e.stag) setState(e, 'chase'); break;
    case 'chase':
      if (!e.aggro) { if (e.wt <= 0) { e.wt = rnd(3, 6); e.wander.set(e.home.x + rnd(-8, 8), 0, e.home.z + rnd(-8, 8)); } const wx = e.wander.x - e.pos.x, wz = e.wander.z - e.pos.z; if (Math.hypot(wx, wz) > 1) { want = Math.atan2(wx, wz); move = .35; } e.yaw = turnTo(e.yaw, want, 4, dt); break; }
      e.yaw = turnTo(e.yaw, toYaw, 7, dt);
      if (e.type === 'thrower') { move = dist > 11 ? 1 : dist < 6 ? -.8 : 0; if (e.cool <= 0 && dist < 18) { setState(e, 'wind'); e.aim = toYaw; } }
      else if (e.type === 'boss') { move = dist > 2.6 ? 1 : 0;
        if (e.summoned < 2 && e.hp < e.max * (e.summoned ? .34 : .67)) { e.summoned++; for (let i = 0; i < 2; i++) { const s = spawnEnemy('grunt', e.camp, i); if (s) { s.pos.set(e.pos.x + rnd(-4, 4), 0, e.pos.z + rnd(-4, 4)); s.aggro = true; e.camp.alive++; } } floatText('The Shōgun calls his shadows', vec(e.pos.x, e.y + 5, e.pos.z), true, '#ff8a8a'); }
        if (e.cool <= 0) { if (dist > 5 && dist < 16 && e.leapCd <= 0 && reach) { setState(e, 'leapWind'); e.leapTo = vec(TG.pos.x, TG.pos.y, TG.pos.z); e.leapFrom = vec(e.pos.x, e.y, e.pos.z); e.leapCd = 6; } else if (dist < d.range + .6 && reach) { setState(e, 'wind'); e.swings = 3; } } }
      else { move = dist > d.range * .8 ? 1 : 0; if (!reach && dist < 3) move = 0; if (dist < d.range + .25 && e.cool <= 0 && reach) setState(e, 'wind'); }
      break;
    case 'wind': { const W = e.type === 'boss' && e.swings < 3 ? .45 : d.wind, u = clamp(e.t / W, 0, 1);
      if (e.type === 'thrower') { if (u < .7) e.aim = toYaw; e.yaw = turnTo(e.yaw, e.aim, 10, dt); }
      else { e.yaw = turnTo(e.yaw, toYaw, e.type === 'brute' ? 1.5 : 2.2, dt); e.warn = true; e.warnType = e.type === 'brute' ? 'u' : 'c';
        if (e.type === 'brute') teleShow(e, u, d.half, 0xff6a1a, e.pos.x + Math.sin(e.yaw) * 1.1, e.pos.z + Math.cos(e.yaw) * 1.1, d.range, e.yaw); else teleShow(e, u, d.half, 0xff2a3a, e.pos.x, e.pos.z, d.range + .3, e.yaw); }
      katGlow(e, .3 + u * .7); if (e.t >= W) strike(e, dist, toYaw); break; }
    case 'recover': if (e.t > (e.type === 'brute' ? .8 : .5)) { setState(e, 'chase'); e.cool = e.type === 'boss' ? rnd(.6, 1.2) : rnd(1.1, 2.2); katGlow(e, .3); } break;
    case 'leapWind': { const u = clamp(e.t, 0, 1); teleShow(e, u, Math.PI, 0xff2050, e.leapTo.x, e.leapTo.z, 3.2, 0); e.tele.set(e.leapTo.x, e.leapTo.y + .06, e.leapTo.z, 3.2, 0);
      e.warn = true; e.warnType = 'u'; e.yaw = turnTo(e.yaw, Math.atan2(e.leapTo.x - e.pos.x, e.leapTo.z - e.pos.z), 6, dt); if (e.t > .6) setState(e, 'leap'); break; }
    case 'leap': { const u = clamp(e.t / .5, 0, 1); e.pos.x = lerp(e.leapFrom.x, e.leapTo.x, easeIO(u)); e.pos.z = lerp(e.leapFrom.z, e.leapTo.z, easeIO(u)); e.y = lerp(e.leapFrom.y, e.leapTo.y, u) + Math.sin(Math.PI * u) * 3.2; e.tele.u('uFill', .6 + u * .4);
      if (u >= 1) { e.tele.visible = false; G.shake = .6; SFX.heavy(); spawnRing(vec(e.pos.x, e.y, e.pos.z), 6, 0xff4060, .6); puff(vec(e.pos.x, e.y + .3, e.pos.z), 22, [.1, .07, .12], 1.6, .6);
        if (Math.hypot(TG.pos.x - e.pos.x, TG.pos.z - e.pos.z) < 3.3 && Math.abs(TG.pos.y - e.y) < 2.5) hitTG(e, e.dmg * 1.2, e.pos); setState(e, 'recover'); } break; } }
  if (e.state !== 'wind' && e.state !== 'leapWind' && e.state !== 'leap') e.tele.visible = false;
  const fx = Math.sin(e.yaw), fz = Math.cos(e.yaw), sp = e.spd * move; e.vel.x = lerp(e.vel.x, fx * sp, 1 - Math.exp(-8 * dt)); e.vel.z = lerp(e.vel.z, fz * sp, 1 - Math.exp(-8 * dt));
  if (e.state !== 'chase') e.vel.multiplyScalar(Math.exp(-10 * dt)); if (e.state === 'wind' && e.type === 'boss' && e.t < .1) { e.vel.x += fx * 120 * dt; e.vel.z += fz * 120 * dt; }
  for (const o of G.enemies) { if (o === e || o.dead) continue; const ox = e.pos.x - o.pos.x, oz = e.pos.z - o.pos.z, od = Math.hypot(ox, oz), min = .55 * (e.def.scale + o.def.scale); if (od < min && od > .001) { const push = (min - od) * 32; e.vel.x += ox / od * push * dt; e.vel.z += oz / od * push * dt; } }
  if (dist < .5 * d.scale + .4 && dist > .001 && e.state !== 'leap' && reach) { const push = (.5 * d.scale + .4 - dist); e.pos.x -= dx / dist * push; e.pos.z -= dz / dist * push; }
  if (e.state !== 'leap') { e.pos.x += (e.vel.x + e.knock.x) * dt; e.pos.z += (e.vel.z + e.knock.z) * dt; collide(e.pos, e.y, .45 * d.scale); e.y = lerp(e.y, surfaceAt(e.pos.x, e.pos.z, e.y + .3, false), 1 - Math.exp(-14 * dt)); }
  e.pos.y = e.y;
  e.knock.multiplyScalar(Math.exp(-7 * dt)); }
  const R = e.rig; R.reset(); const vs = Math.hypot(e.vel.x, e.vel.z), amp = clamp(vs / e.spd, 0, 1); { const sv = vs / d.scale; e.phase += dt * TAU * sv / strideOf(sv); }
  if (e.cls === 'wizard') wizEnemyPose(e, amp); else { gaitN(R, G.t + e.ph0, vs / d.scale, e.phase, 0);
    if (e.state === 'spawn') { const u = clamp(e.t / .7, 0, 1); b.hips.position.y -= .5 * (1 - u); b.thighL.rotation.x -= .9 * (1 - u); b.shinL.rotation.x += 1.3 * (1 - u); b.thighR.rotation.x -= .5 * (1 - u); b.shinR.rotation.x += 1.5 * (1 - u); }
    else if (e.state === 'wind') { const W = e.type === 'boss' && e.swings < 3 ? .45 : d.wind, u = easeOut(clamp(e.t / W, 0, 1));
      if (e.type === 'brute') { b.armR.rotation.x -= 2.8 * u; b.armL.rotation.x -= 2.8 * u; b.spine.rotation.x -= .25 * u; b.head.rotation.x -= .2 * u; } else { b.armR.rotation.x -= 2.7 * u; b.armR.rotation.z += .22 * u; b.spine.rotation.y += .4 * u; b.spine.rotation.x -= .14 * u; b.thighL.rotation.x -= .3 * u; b.shinR.rotation.x += .3 * u; } }
    else if (e.state === 'recover') { const w = 1 - clamp(e.t / .5, 0, 1); if (e.type === 'brute') { b.armR.rotation.x -= .6 * w; b.armL.rotation.x -= .6 * w; b.spine.rotation.x += .55 * w; } else { b.armR.rotation.x -= .45 * w; b.armR.rotation.z -= .35 * w; b.spine.rotation.y -= .55 * w; b.spine.rotation.x += .38 * w; b.thighL.rotation.x -= .4 * w; b.shinR.rotation.x += .4 * w; } }
    else if (e.state === 'stagger') { const w = 1 - clamp(e.t / e.stag, 0, 1); b.spine.rotation.x -= .4 * w; b.head.rotation.x -= .35 * w; b.armL.rotation.z += .4 * w; b.armR.rotation.z -= .4 * w; }
    else if (e.state === 'leapWind') { b.hips.position.y -= .12; b.thighL.rotation.x -= .6; b.shinL.rotation.x += .9; b.thighR.rotation.x -= .4; b.shinR.rotation.x += .9; b.armR.rotation.x -= 2.4; b.spine.rotation.x += .3; }
    else if (e.state === 'leap') { b.armR.rotation.x -= 2.6; b.thighL.rotation.x -= .8; b.shinL.rotation.x += 1.2; b.shinR.rotation.x += .8; } }
  if (e.flinch > 0) { e.flinch = Math.max(0, e.flinch - dt * 5); const k = Math.sin(Math.PI * .5 * e.flinch); b.spine.rotation.x -= .32 * k; b.chest.rotation.x -= .18 * k; b.head.rotation.x -= .3 * k; b.armL.rotation.z += .3 * k; b.armR.rotation.z -= .3 * k; b.chest.rotation.y += .2 * k; }
  animPost(R, e.anim || (e.anim = {}), e.state + (e.state === 'wind' && e.type === 'boss' ? e.swings : ''), dt, e.vel.x, e.vel.z, e.yaw, .7);
  R.pos.set(e.pos.x, e.y, e.pos.z); R.rot.x = 0; R.rot.y = e.yaw; R.rot.z = 0; if (camera.position.distanceToSquared(e.pos) < 3600) clothStep(R, dt); R.sync(); }
function enemyOverlays() { OVL.warn.begin(); OVL.bars.begin();
  for (const e of G.enemies) { if (e.dead || e.scr) continue; const d = e.def;
    if (e.warn) { const s = .25 + Math.sin(G.t * 30) * .03, c = e.warnType === 'c' ? hexLin(0x7fe6ff) : hexLin(0xff3a3a); OVL.warn.quad(e.pos.x, e.y + 2.3 * d.scale, e.pos.z, s, s, c[0] * 1.6, c[1] * 1.6, c[2] * 1.6, 1); }
    if (e.hp < e.max) { const y = e.y + 2.05 * d.scale + .12, f = Math.max(.001, e.hp / e.max); OVL.bars.quad(e.pos.x, y, e.pos.z, .45, .035, 0, 0, 0, .6);
      const cx = e.pos.x - camRight.x * .45 * (1 - f), cy = y - camRight.y * .45 * (1 - f), cz = e.pos.z - camRight.z * .45 * (1 - f); OVL.bars.quad(cx, cy, cz, .45 * f, .035, 1, .1, .06, 1); } }
  OVL.warn.end(); OVL.bars.end(); }
function strike(e, dist, toYaw) { const d = e.def; e.tele.visible = false; e.warn = false;
  if (e.type === 'thrower') { const from = vec(e.pos.x + Math.sin(e.aim) * .5, e.y + 1.3, e.pos.z + Math.cos(e.aim) * .5); const to = vec(e.tg.pos.x, e.tg.pos.y + 1, e.tg.pos.z); const dir = to.sub(from).normalize(); const s = shoot('orb', from, dir, 14); s.dmg = e.dmg; SFX.zap(); setState(e, 'recover'); return; }
  if (e.type === 'brute') { const cx = e.pos.x + Math.sin(e.yaw) * 1.1, cz = e.pos.z + Math.cos(e.yaw) * 1.1; G.shake = Math.max(G.shake, .4); SFX.heavy(); spawnRing(vec(cx, e.y, cz), d.range * 1.1, 0xff7a2a, .45); puff(vec(cx, e.y + .2, cz), 12, [.18, .14, .16], 1.2, .4);
    if (Math.hypot(e.tg.pos.x - cx, e.tg.pos.z - cz) < d.range + .2 && Math.abs(e.tg.pos.y - e.y) < 2.3) hitTG(e, e.dmg, e.pos); setState(e, 'recover'); return; }
  spawnArc(vec(e.pos.x, e.y + 1.1 * d.scale, e.pos.z), e.yaw, 1, d.rim, d.scale * .9); SFX.swing2();
  if (dist < d.range + .55 && Math.abs(angDiff(e.yaw, toYaw)) < d.half + .15 && Math.abs(e.tg.pos.y - e.y) < 2.3) hitTG(e, e.dmg, e.pos);
  if (e.type === 'boss' && --e.swings > 0) setState(e, 'wind'); else setState(e, 'recover'); }

/* ================= shrines + objectives ================= */
function shrinePure(s) { s.state = 'pure'; for (const c of s.crys) c.e.render.meshInstances[0].material = MAT.crysPure; s.beamM.emissive = colHex(0x6fe8ff); s.beamM.update(); s.ringM.emissive = colHex(0x6fe8ff); s.ringM.update(); }
function updateShrines(dt) { if (REALM) return; for (const s of SHRINES) { const pulse = .5 + .5 * Math.sin(G.t * 3 + s.i);
    if (s.state === 'corrupt') { s.beamM.opacity = s.ready ? .18 + .2 * pulse : .22 + .08 * pulse; s.ringM.opacity = .4 + .3 * pulse; for (const c of s.crys) c.ry += dt * (s.ready ? 1.5 : .3);
      if (s.ready && Math.hypot(P.pos.x - s.x, P.pos.z - s.z) < 7 && Math.abs(P.pos.y - s.h) < 4 && P.state !== 'dead') { s.state = 'cleansing'; s.t = 0; SFX.cleanse(); } }
    else if (s.state === 'cleansing') { s.t += dt; for (const c of s.crys) c.ry += dt * 6; if (Math.random() < .8) glows.emit(s.x + rnd(-2, 2), s.h + rnd(0, 5), s.z + rnd(-2, 2), 0, rnd(2, 5), 0, 1, .4, .05, .6, .95, 1);
      if (s.t > 1.6) { shrinePure(s); P.hp = Math.min(100, P.hp + 40); addUlt(40); G.checkpoint.set(s.x + 4, s.h, s.z + 4);
        spawnRing(vec(s.x, s.h, s.z), 14, 0x7fe6ff, 1.2); burst(vec(s.x, s.h + 3, s.z), 50, [.6, .95, 1], 12, .7); const n = SHRINES.filter(q => q.state === 'pure').length;
        if (n === 4) { G.phase = 1; banner('城', 'All shrines cleansed · Duskhold\'s gate stands open'); SFX.wave(); } else banner('浄', `${s.name} cleansed · ${n}/4`); } }
    else { s.beamM.opacity = .14 + .06 * pulse; s.ringM.opacity = .3; }
    s.beamM.update(); s.ringM.update(); for (const c of s.crys) c.e.setLocalEulerAngles(c.rx * 57.3, c.ry * 57.3, c.rz * 57.3); }
  FOUNT.cr.setLocalEulerAngles(0, G.t * 46, 0);
  const B = BEACON; if (B.g) { B.big.setLocalEulerAngles(0, G.t * 14, 0); B.g.setLocalPosition(B.base[0], B.base[1] + Math.sin(G.t * .7) * .6, B.base[2]); B.sh.forEach((m, i) => { const a = G.t * .5 + i / 7 * TAU; m.setLocalPosition(Math.sin(a) * 6.5, Math.sin(G.t * 1.3 + i) * 1.2, Math.cos(a) * 6.5); m.setLocalEulerAngles(0, a * 57.3, 0); });
    B.ring.setLocalEulerAngles(G.t * 20, 0, G.t * 9); B.ring2.setLocalEulerAngles(-G.t * 14, G.t * 11, 0); } }
function victory() { if (G.won) return; G.won = true; G.phase = 2; const m = Math.floor(G.playT / 60), s = Math.floor(G.playT % 60); $('wTime').textContent = `${m}:${String(s).padStart(2, '0')}`; $('wKills').textContent = G.kills;
  G.mode = 'pause'; $('hud').classList.add('hide'); $('win').classList.remove('hide'); }

/* ================= camera: damped spring follow, collision, head bob ================= */
const camPos = vec(), camLook = vec(), camT = vec(), camVel = vec(), lookVel = vec(); let fovK = 0, shT = 0;
function sdV(cur, tgt, vel, st, dt) { const o = 2 / st, x = o * dt, ex = 1 / (1 + x + .48 * x * x + .235 * x * x * x); for (const k of ['x', 'y', 'z']) { const ch = cur[k] - tgt[k], tmp = (vel[k] + o * ch) * dt; vel[k] = (vel[k] - o * tmp) * ex; cur[k] = tgt[k] + (ch + tmp) * ex; } }
const _cq2 = new pc.Quat();
function setFov(f) { const c = camE.camera; if (Math.abs(c.fov - f) > .05) c.fov = lerp(c.fov, f, .15); }
function updateCamera(rdt) { camera.aspect = canvas.clientWidth / Math.max(1, canvas.clientHeight);
  if (G.mode === 'title') { const t = G.t * .12, land = innerWidth > innerHeight, hp = P.pos; const off = land ? vec(-1.25 + Math.sin(t) * .25, 1.1, 3.9) : vec(-1 + Math.sin(t) * .3, .95, 5.4), lk = land ? vec(-1.45, 1.15, 0) : vec(0, .45, 0);
    const kk = G.snap ? 1 : 1 - Math.exp(-3 * rdt); G.snap = false; camPos.lerp(off.add(hp), kk); camLook.lerp(lk.add(hp), kk); camE.setPosition(camPos.x, camPos.y, camPos.z); camE.lookAt(camLook.x, camLook.y, camLook.z); setFov(land ? 50 : 60); return; }
  const moving = Math.hypot(P.vel.x, P.vel.z) > 2;
  if (G.view === '3p' && G.t - cam.lastLook > 1.4 && (P.glide || P.gr || (moving && P.state === 'free' && !P.air))) { cam.yaw = turnTo(cam.yaw, P.yaw, P.glide || P.gr ? 2 : .5, rdt); if (P.glide) cam.pitch = lerp(cam.pitch, P.dive ? .55 : .28, 1 - Math.exp(-2 * rdt)); }
  const f = vec(Math.sin(cam.yaw) * Math.cos(cam.pitch), -Math.sin(cam.pitch), Math.cos(cam.yaw) * Math.cos(cam.pitch)), right = vec(-Math.cos(cam.yaw), 0, Math.sin(cam.yaw));
  const spd = P.vel.length(); fovK = lerp(fovK, clamp((spd - 12) / 20, 0, 1), 1 - Math.exp(-3 * rdt)); $('speed').style.opacity = (fovK * .9).toFixed(2);
  if (spd > 16 && Math.random() < .7) { const a = rnd(0, TAU), r = rnd(2, 4); glows.emit(camera.position.x + f.x * 6 + Math.cos(a) * r, camera.position.y + f.y * 6 + Math.sin(a) * r * .6, camera.position.z + f.z * 6 + Math.sin(a) * r, -P.vel.x * .8, -P.vel.y * .8, -P.vel.z * .8, .35, .08, .08, .7, .8, 1, 0, 0, .6); }
  const mv = clamp(P.spd / 1.6, 0, 1), rb = clamp((P.spd - 1.9) / 2.6, 0, 1), grounded = !P.air && !P.glide && !P.gr && !P.vault;
  if (G.view === '1p') { const lk = P.landT > 0 && P.landDur > 0 ? P.landAmt * Math.sin(Math.PI * .5 * (P.landT / P.landDur)) : 0; const bob = grounded ? (Math.abs(Math.cos(P.phase)) - .64) * lerp(.035, .07, rb) * mv : 0;
    const eye = P.pos.y + (P.cls === 'wizard' ? 1.6 : 1.58) - (P.state === 'dead' ? .8 : 0) - lk * .38 - (P.jumpT > 0 ? .12 : 0) - (P.rollT > 0 ? .7 * Math.sin(Math.PI * (1 - P.rollT / .62)) : 0) + bob;
    const sway = grounded ? Math.sin(P.phase) * .025 * mv : 0; const fl = vec(f.x, 0, f.z).normalize(); camE.setPosition(P.pos.x + right.x * sway + fl.x * .18, eye, P.pos.z + right.z * sway + fl.z * .18);
    camE.setRotation(eulerQ({ x: -cam.pitch, y: cam.yaw + Math.PI, z: P.bank * .3 + (grounded ? Math.sin(P.phase) * .007 * mv : 0) }, 'YXZ', _cq2)); setFov(70 + fovK * 14); }
  else { const fight = G.enemies.some(e => !e.dead && e.aggro && e.pos.distanceTo(P.pos) < 12); const por = innerHeight > innerWidth; const want = (P.glide || P.gr ? 7.6 : fight ? 6.4 : 5.4) + (por ? 1.3 : 0); cam.dist = lerp(cam.dist, want, 1 - Math.exp(-3 * rdt));
    camT.set(P.pos.x, P.pos.y + 1.55 + (grounded ? Math.sin(P.phase * 2) * .018 * rb : 0), P.pos.z); const tgt = camT.clone().addScaledVector(right, .55);
    let dd = cam.dist; for (let i = 1; i <= 14; i++) { const k = i / 14 * cam.dist; tmpV.copy(tgt).addScaledVector(f, -k); if (solidAt(tmpV.x, tmpV.y - .25, tmpV.z) || treeAt(tmpV.x, tmpV.y, tmpV.z)) { dd = Math.max(.8, k - .4); break; } }
    const want2 = tgt.clone().addScaledVector(f, -dd), looking = G.t - cam.lastLook < .15;
    if (dd < cam.dist - .1 || G.snap) { camPos.copy(want2); camVel.set(0, 0, 0); if (G.snap) { camLook.copy(tgt); lookVel.set(0, 0, 0); } G.snap = false; } else sdV(camPos, want2, camVel, looking ? .035 : .1, rdt);
    sdV(camLook, tgt, lookVel, .045, rdt); camE.setPosition(camPos.x, camPos.y, camPos.z); camE.lookAt(camLook.x, camLook.y, camLook.z); setFov((por ? 66 : 58) + fovK * 16 + (P.spr || 0) * 5); }
  if (G.shake > 0) { shT += rdt * 30; const s = Math.min(1, G.shake), a = s * s * .5 + s * .06; const p = camE.getPosition(); camE.setPosition(p.x + Math.sin(shT * 1.7) * a * .55, p.y + Math.sin(shT * 2.3 + 1.3) * a * .45, p.z + Math.sin(shT * 1.3 + 2.1) * a * .4); camE.rotateLocal(0, 0, Math.sin(shT * 1.1 + .7) * a * .04 * 57.3); G.shake = Math.max(0, G.shake - rdt * 2.2); }
  if (AU.wind) { const w = P.air ? clamp((spd - 4) / 26, 0, 1) * .32 : 0; AU.wind.g.gain.value = lerp(AU.wind.g.gain.value, AU.on ? w : 0, .1); AU.wind.f.frequency.value = 300 + spd * 30; } }
function camSync() { const p = camE.getPosition(); camera.position.set(p.x, p.y, p.z); const R = camE.right, U = camE.up, F = camE.forward; camRight.set(R.x, R.y, R.z); camUp.set(U.x, U.y, U.z); camFwdV.set(F.x, F.y, F.z); }
const retEl = $('ret');
function updateMarkers() { if (gpTarget && G.mode === 'play') { const s = project(gpTarget.p); if (s) { retEl.classList.add('on'); retEl.style.transform = `translate(${s[0]}px,${s[1]}px)`; } else retEl.classList.remove('on'); } else retEl.classList.remove('on'); }

/* ================= flow ================= */
const STAR_SVG = '<svg viewBox="-12 -12 24 24"><path d="M0-11 2.6-2.6 11 0 2.6 2.6 0 11-2.6 2.6-11 0-2.6-2.6Z" fill="#d9dde8"/><circle r="2.2" fill="#14151f"/></svg>';
const LAB = { ninja: { atk: '<b>斬</b><i>Slash</i>', evade: '<b>疾</b><i>Dash</i>', star: STAR_SVG + '<i>Star</i>', ult: '<b>影</b><i>Storm</i>', ultK: '影', k: '影の浪人',
    how: ['<b>Left thumb</b>move', '<b>Right side</b>look', '<b>鉤</b>grapple', '<b>跳</b>jump, double jump, glide', '<b>斬</b>free-flow strikes', '<b>返</b>counter blue sparks'] },
  wizard: { atk: '<b>魔</b><i>Bolt</i>', evade: '<b>転</b><i>Blink</i>', star: '<b>炎</b><i>Fire</i>', ult: '<b>隕</b><i>Meteor</i>', ultK: '隕', k: '影の魔導士',
    how: ['<b>Left thumb</b>move', '<b>Right side</b>look', '<b>鉤</b>grapple', '<b>跳</b>jump, double jump, glide', '<b>魔</b>homing bolts', '<b>返</b>counter blue sparks'] },
  knight: { atk: '<b>斬</b><i>Cleave</i>', evade: '<b>疾</b><i>Dash</i>', star: STAR_SVG + '<i>Shard</i>', ult: '<b>紫</b><i>Rift</i>', ultK: '紫', k: '紫晶の騎士',
    how: ['<b>Left thumb</b>move', '<b>Right side</b>look', '<b>鉤</b>grapple', '<b>跳</b>jump, double jump, glide', '<b>斬</b>greatsword strikes', '<b>返</b>counter blue sparks'] } };
function setHero(c) { if (!HERO[c]) c = 'ninja'; P.cls = c; HCOL = c === 'knight' ? 0xb57bff : 0x7fe6ff; for (const k in HERO) { HERO[k].visible = k === c; HERO[k].sync(); } P.rig = HERO[c]; P.anim = null; const L = LAB[c];
  $('bStar').innerHTML = L.star + '<span class="pips" id="pips"><u></u><u></u><u></u></span><s></s>'; $('bUlt').innerHTML = L.ult + '<s></s>'; $('ultFx').querySelector('b').textContent = L.ultK; $('tK').textContent = L.k;
  $('how').innerHTML = L.how.map(x => `<li>${x}</li>`).join(''); for (const b of document.querySelectorAll('.hero')) { const on = b.dataset.c === c; b.classList.toggle('on', on); b.setAttribute('aria-checked', String(on)); }
  for (const k in hud) delete hud[k]; try { localStorage.setItem('shadowValePcHero', c); } catch (e) { } }
for (const b of document.querySelectorAll('.hero')) b.addEventListener('click', () => { const c = b.dataset.c; if (P.cls === c) return; setHero(c); puff(vec(P.pos.x, P.pos.y + .6, P.pos.z), 16, [.2, .16, .3], 1.2, 1); burst(vec(P.pos.x, P.pos.y + 1, P.pos.z), 22, c === 'wizard' ? [.75, .6, 1] : [.5, .9, 1], 6, .4); if (AU.ctx) SFX.blink(); });
function toggleView() { G.view = G.view === '3p' ? '1p' : '3p'; $('bView').textContent = G.view === '3p' ? '3P' : '1P'; $('bView').setAttribute('aria-label', G.view === '3p' ? 'Switch to first-person view' : 'Switch to third-person view'); $('bView2').textContent = G.view === '3p' ? 'First person' : 'Third person';
  if (G.view === '1p') cam.pitch = clamp(cam.pitch - .2, -1.3, 1.3); else cam.pitch = clamp(cam.pitch + .15, -.5, 1.1); try { localStorage.setItem('shadowValePcView', G.view); } catch (e) { } }
const HINTS = ['Drag the right side of the screen to look around.', 'When a gold ring appears on a roof or tower, tap 鉤 to grapple. Tap 昇 during the pull to boost into a glide.', 'In the air, tap 跳 again to double jump, then 翔 to glide. Hold 降 to dive, let go to swoop up.', 'Follow the red beams on the compass. Tap 返 when an enemy flashes a blue spark.'];
let hintI = 0, hintT = 0;
function updateHints(dt) { if (hintI >= HINTS.length) return; hintT -= dt; if (hintT <= 0) { const h = $('hint'); if (h.classList.contains('on')) { h.classList.remove('on'); hintT = .8; hintI++; } else { h.textContent = HINTS[hintI]; h.classList.add('on'); hintT = 6.5; } } }
const RD = vec(CASTLE.x - TOWN.x, 0, CASTLE.z - TOWN.z).normalize(), TITLEP = vec(TOWN.x + RD.x * 14, TOWN.h, TOWN.z + RD.z * 14), STARTP = vec(TOWN.x + RD.x * 9, TOWN.h, TOWN.z + RD.z * 9);
function placeAt(p, yaw) { G.snap = true; P.pos.copy(p); P.pos.y = surfaceAt(p.x, p.z, p.y + 2); P.vel.set(0, 0, 0); P.yaw = P.head = yaw; P.spd = 0; P.landT = P.rollT = P.jumpT = 0; P.vault = null; cam.yaw = yaw; cam.pitch = .2; P.air = P.glide = P.dive = false; P.gr = null; P.ledge = null; rope.enabled = false; hookTip.visible = false; updateTrees(P.pos.x, P.pos.z, true); }
function resetCombat() { for (const e of [...G.enemies]) releaseEnemy(e); for (const c of CAMPS) c.active = false; for (const s of shots) { s.on = false; s.mesh.show(false); } for (const m of meteors) { m.on = false; m.s.visible = false; }
  Object.assign(G, { combo: 0, comboT: 0, timeScale: 1, hitStop: 0, shake: 0, ultActive: false, boss: null, deadT: 0, slowT: 0 }); Object.assign(P, { hp: 100, state: 'free', inv: 1, atk: null, step: 0, gap: 0, dashCd: 0, stars: 3, starT: 0, hurtT: 0, ult: null, spin: 0, plunge: false, lunge: null, rag: null });
  $('boss').classList.add('hide'); $('combo').classList.remove('on'); $('ultFx').classList.remove('on'); lastCombo = -1; for (const k in hud) delete hud[k]; }
function newGame() { if (REALM) { WARP.on = false; warpEl.style.opacity = '0'; switchWorld('vale'); } RS = {}; resetCombat(); for (const s of SHRINES) { s.state = 'corrupt'; s.ready = false; for (const c of s.crys) c.e.render.meshInstances[0].material = MAT.crysCorrupt; s.beamM.emissive = colHex(0xff2a4a); s.beamM.update(); s.ringM.emissive = colHex(0xff2a4a); s.ringM.update(); }
  for (const c of CAMPS) { c.alive = c.comp.length; c.cleared = false; c.rt = 0; } Object.assign(G, { phase: 0, won: false, kills: 0, playT: 0, ult: 0 }); G.checkpoint.set(FOUNT.x, FOUNT.y, FOUNT.z + 7); }
function startGame() { auInit(); newGame(); placeAt(STARTP, Math.atan2(RD.x, RD.z)); G.mode = 'play'; for (const id of ['title', 'over', 'pause', 'win']) $(id).classList.add('hide'); $('hud').classList.remove('hide'); hintI = 0; hintT = 1.5; perf.skip = 3; }
function rise() { resetCombat(); placeAt(G.checkpoint, cam.yaw); G.mode = 'play'; $('over').classList.add('hide'); $('hud').classList.remove('hide'); }
function togglePause() { if (G.mode === 'play') { G.mode = 'pause'; $('pause').classList.remove('hide'); $('hud').classList.add('hide'); } else if (G.mode === 'pause' && !$('win').classList.contains('hide')) { } else if (G.mode === 'pause') { G.mode = 'play'; $('pause').classList.add('hide'); $('hud').classList.remove('hide'); } }
function toTitle() { if (REALM) { WARP.on = false; warpEl.style.opacity = '0'; switchWorld('vale'); } resetCombat(); G.mode = 'title'; placeAt(TITLEP, 0); for (const id of ['over', 'pause', 'win', 'hud']) $(id).classList.add('hide'); $('title').classList.remove('hide'); }
$('bStart').addEventListener('click', startGame); $('bRise').addEventListener('click', rise); $('bMenu').addEventListener('click', toTitle); $('bMenu2').addEventListener('click', toTitle);
$('bExplore').addEventListener('click', () => { $('win').classList.add('hide'); $('hud').classList.remove('hide'); G.mode = 'play'; });
$('bResume').addEventListener('click', togglePause); $('bQuit').addEventListener('click', toTitle); $('bView2').addEventListener('click', toggleView);
$('bPause').addEventListener('pointerdown', e => { e.preventDefault(); togglePause(); }); $('bView').addEventListener('pointerdown', e => { e.preventDefault(); toggleView(); });
$('bSound').addEventListener('click', () => { AU.on = !AU.on; $('bSound').textContent = AU.on ? 'Sound on' : 'Sound off'; if (AU.out) AU.out.gain.value = AU.on ? .75 : 0; });
document.addEventListener('visibilitychange', () => { if (document.hidden && G.mode === 'play') togglePause(); });
{ let s = 'ninja', v = '3p'; try { s = localStorage.getItem('shadowValePcHero') || 'ninja'; v = localStorage.getItem('shadowValePcView') || '3p'; } catch (e) { } setHero(s); if (v === '1p') toggleView(); }
/* performance: step quality down while the frame rate stays low, up again once it recovers */
const perf = { acc: 0, n: 0, skip: 4, good: 0 };
function perfTick(rdt) { if (G.mode !== 'play' || document.hidden || WARP.on) { perf.acc = perf.n = 0; return; } if (perf.skip > 0) { perf.skip -= rdt; return; } perf.acc += rdt; perf.n++; if (perf.acc < 2) return; const avg = perf.acc / perf.n; perf.acc = 0; perf.n = 0;
  if (avg > 1 / 42 && QUAL.lvl < 2) { applyQuality(QUAL.lvl + 1); grass.set([7000, 4500, 2600][QUAL.lvl]); TI.near = [80, 65, 50][QUAL.lvl]; updateTrees(P.pos.x, P.pos.z, true); perf.skip = 1.5; perf.good = 0; }
  else if (avg < 1 / 58 && QUAL.lvl > 0) { if (++perf.good >= 6) { perf.good = 0; applyQuality(QUAL.lvl - 1); grass.set([7000, 4500, 2600][QUAL.lvl]); TI.near = [80, 65, 50][QUAL.lvl]; updateTrees(P.pos.x, P.pos.z, true); perf.skip = 1.5; } } else perf.good = 0; }
