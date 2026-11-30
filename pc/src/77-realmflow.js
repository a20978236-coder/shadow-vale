
/* ================= build, travel, per-frame realm logic ================= */
function buildRealm(id) { const def = REALMS[id];
  const R = { id, def, name: def.name, glyph: def.glyph, hex: def.hex, rng: RNG(def.seed), group: new pc.Entity('realm-' + id), relics: [], camps: [], pads: [], voidY: def.voidY, mb: {}, mats: {}, meshes: [], ownMats: [] };
  app.root.addChild(R.group); BOXES = []; CYLS = []; GP = [];
  def.layout(R); REALM = R;
  for (let iz = 0; iz < N1; iz++) for (let ix = 0; ix < N1; ix++) HG[iz * N1 + ix] = R.h(-WS / 2 + ix * STEP, -WS / 2 + iz * STEP);
  if (!def.noTerrain) R.hx = null;
  TERR.paint(def.rule.bind(null, R)); TERR.e.enabled = !def.noTerrain;
  def.dress.call(def, R); trialBuild(R);
  const sp = R.spawn, ya = Math.hypot(sp.x, sp.z) > 1 ? Math.atan2(-sp.x, -sp.z) : 0, gx = sp.x - Math.sin(ya) * 3, gz = sp.z - Math.cos(ya) * 3; R.spawnYaw = ya;
  R.spawnP = vec(sp.x + Math.sin(ya) * 3.5, 0, sp.z + Math.cos(ya) * 3.5); R.spawnP.y = terrainH(R.spawnP.x, R.spawnP.z);
  R.gate = makeGate(R.group, rb(R, 'rock'), gx, terrainH(gx, gz), gz, ya, 0xb48cff, 4); R.gate.glow.realm = true;
  bakeRealm(R); if (def.after) def.after(R);
  setTreeList(R.trees || []); const tm = realmTreeMats(def); TI.v = R.ti = buildTI(TREES, R.group, tm.leaf, tm.bark);
  CAMPS.length = 0; CAMPS.push(...R.camps);
  applyAtmos(def.atmos); setWeather(def.weather);
  VALE.enabled = false; if (!RS[id]) RS[id] = { got: [false, false, false], done: false }; R.relics.forEach((r, i) => { if (RS[id].got[i]) { r.got = true; r.g.enabled = false; } });
  G.checkpoint.copy(R.spawnP); return R; }
function teardownRealm() { const R = REALM; if (!R) return; R.group.destroy();
  for (const T of R.ti || []) if (T) for (const o of [T.nw, T.nl, T.fw, T.fl]) if (o) { o.vb.destroy(); }
  for (const m of R.meshes) m.destroy(); for (const m of R.ownMats) m.destroy();
  for (let i = SPR.list.length - 1; i >= 0; i--) if (SPR.list[i].realm) SPR.list.splice(i, 1);
  REALM = null; }

/* ---------- travel: fade, swap, arrive ---------- */
const warpEl = document.createElement('div'); warpEl.id = 'warp'; Object.assign(warpEl.style, { position: 'fixed', inset: '0', pointerEvents: 'none', opacity: '0', transition: 'opacity .45s ease', zIndex: '4' }); document.body.appendChild(warpEl);
const WARP = { on: false, t: 0, ph: 0, to: null, n: 0, lock: 0 };
SFX.warp = () => { tone('sine', 110, 660, 1.1, .35); tone('triangle', 220, 1320, .9, .14, .1); noise(1, 300, 5200, .6, .35); };
SFX.relic = () => { [659, 784, 988, 1319].forEach((f, i) => tone('sine', f, f * 1.01, 1.4, .16, i * .1)); tone('triangle', 330, 660, .6, .12); };
function startWarp(to, hex) { if (WARP.on) return; WARP.on = true; WARP.t = 0; WARP.ph = 0; WARP.to = to; const c = hexSrgb(hex);
  warpEl.style.background = `radial-gradient(circle at 50% 55%,#fff 0%,rgb(${c[0] * 255 | 0},${c[1] * 255 | 0},${c[2] * 255 | 0}) 38%,#05060e 100%)`; warpEl.style.opacity = '1'; if (AU.ctx) SFX.warp(); P.vel.set(0, 0, 0); P.spd = 0; G.shake = Math.max(G.shake, .25); }
function switchWorld(to) { worldReset(); resetCombat(); gpTarget = null; P.gr = null; P.ledge = null; P.swim = false; rope.enabled = false; hookTip.visible = false;
  const from = REALM ? REALM.id : 'vale'; if (REALM) teardownRealm();
  if (to === 'vale') { if (VSAVE) restoreVale(); const gd = GATES.find(g => g.id === from); if (gd) { const a = gd.a; placeAt(vec(GATEC.x + Math.sin(a) * 2.6, GATEC.h, GATEC.z + Math.cos(a) * 2.6), a + Math.PI); } else placeAt(STARTP, 0); }
  else { if (from === 'vale') saveVale(); const R = buildRealm(to); placeAt(R.spawnP, R.spawnYaw); }
  updateLampLights(P.pos.x, P.pos.z); WARP.lock = 1.2; perf.skip = 2; }
function warpTick(dt) { if (!WARP.on) return false; WARP.t += dt;
  if (WARP.ph === 0 && WARP.t > .5) { WARP.ph = 1; WARP.n = 0; switchWorld(WARP.to); }
  else if (WARP.ph === 1 && ++WARP.n >= 3) { WARP.ph = 2; WARP.t = 0; warpEl.style.opacity = '0'; const R = REALM;
    if (R) { banner(R.glyph, `${R.name} · ${trialTitle(R.id)}`); hintFlash(trialHint(R.id)); } else banner('谷', 'Shadow Vale'); }
  else if (WARP.ph === 2 && WARP.t > .5) WARP.on = false;
  return WARP.ph < 2; }
function hintFlash(t) { const h = $('hint'); h.textContent = t; h.classList.add('on'); hintI = HINTS.length; clearTimeout(hintFlash.to); hintFlash.to = setTimeout(() => h.classList.remove('on'), 5200); }
/* everything a world leaves behind when you leave it */
function worldReset() { bmReset(); G.uw = false; TR.id = null; TR.R = null; TR.objs = []; P.uwS = false; }

/* ---------- per-frame world logic ---------- */
let safeT = 0; const SAFE = vec();
function fellOut() { if (REALM) { hurtPlayer(14); P.inv = Math.max(P.inv, 1); if (P.state === 'dead') return; placeAt(SAFE.lengthSq() ? SAFE : G.checkpoint, P.yaw); floatText('The winds catch you', vec(P.pos.x, P.pos.y + 2.4, P.pos.z), false, '#bff6ff'); }
  else { placeAt(G.checkpoint, P.yaw); hurtPlayer(14); } }
function shoreFrom(x, z, lv) { for (const r of [3, 6, 10, 15, 21, 28, 36, 46]) for (let k = 0; k < 16; k++) { const a = k / 16 * TAU, px = x + Math.sin(a) * r, pz = z + Math.cos(a) * r; if (terrainH(px, pz) > lv) return [px + Math.sin(a) * 1.5, pz + Math.cos(a) * 1.5]; } return null; }
const nearGate = g => G.mode === 'play' && !WARP.on && WARP.lock <= 0 && !P.gr && P.state !== 'dead' && Math.hypot(P.pos.x - g.x, P.pos.z - g.z) < 1.15 && Math.abs(P.pos.y - g.y) < 2.6;
function realmTick(dt) { WARP.lock -= dt;
  if (WX.e.enabled) { WX.m.setParameter('uScale', device.height / (2 * Math.tan(camE.camera.fov * Math.PI / 360))); }
  if (!REALM) { for (const gd of GATES) { const g = gd.gate, done = RS[gd.id] && (RS[gd.id].done || RS[gd.id].tr && RS[gd.id].tr.done);
      const ei = done ? 2.6 + Math.sin(G.t * 3) * .5 : 1.6; if (g.ei !== ei) { g.ei = ei; if (done && !g.gold) { g.gold = true; g.gemM.emissive = colHex(0xffe08a); } g.gemM.emissiveIntensity = ei; g.gemM.update(); }
      if (nearGate(g)) startWarp(gd.id, gd.hex); }
    return; }
  const R = REALM; TERR.mat.setParameter('uLava', [ATM.lava[0], ATM.lava[1], G.t]);
  for (const [i, r] of R.relics.entries()) { if (r.got) continue; const lock = r.camp >= 0 && !R.camps[r.camp].cleared; r.locked = lock; r.gem.enabled = r.r1.enabled = r.r2.enabled = !lock; r.glow.visible = !lock;
    const op = lock ? .06 : .22 + Math.sin(G.t * 2 + i) * .05; if (Math.abs((r.op || 0) - op) > .01) { r.op = op; r.beamM.opacity = op; r.beamM.update(); }
    r.gem.setLocalEulerAngles(0, G.t * 80, 0); r.gem.setLocalPosition(0, r.gy + Math.sin(G.t * 2 + i) * .12, 0); r.r1.setLocalEulerAngles(G.t * 63, G.t * 40, 0); r.r2.setLocalEulerAngles(-G.t * 46, 0, G.t * 52); }
  if (G.mode !== 'play') return; trialTick(dt);
  /* safe ground for respawns */
  safeT -= dt; if (safeT <= 0 && !P.air && !P.swim) { safeT = .3; const x = P.pos.x, z = P.pos.z, g = terrainH(x, z); let ok = !(R.lava != null && g < R.lava + .3) && P.pos.y > -20;
    if (ok && R.def.noTerrain) for (const [a, b] of [[1.6, 0], [-1.6, 0], [0, 1.6], [0, -1.6]]) if (surfaceAt(x + a, z + b, P.pos.y + .5) < P.pos.y - 1.5) ok = false; if (ok) SAFE.copy(P.pos); }
  /* lava burns and throws you out */
  if (R.lava != null && P.pos.y < R.lava + .25 && terrainH(P.pos.x, P.pos.z) < R.lava + .2 && P.state !== 'dead') { const ok = hurtPlayer(16); const sh = shoreFrom(P.pos.x, P.pos.z, R.lava + .8); const dx = sh ? sh[0] - P.pos.x : SAFE.x - P.pos.x, dz = sh ? sh[1] - P.pos.z : SAFE.z - P.pos.z, d = Math.hypot(dx, dz) || 1, hv = Math.min(15, d / 1.3 + 1.5);
    P.vel.set(dx / d * hv, 12, dz / d * hv); P.pos.y = R.lava + .3; P.air = true; P.glide = false; P.head = Math.atan2(dx, dz); burst(vec(P.pos.x, P.pos.y + .3, P.pos.z), 18, [1, .45, .1], 7, .4); puff(vec(P.pos.x, P.pos.y, P.pos.z), 8, [.15, .1, .08], 1, 1.2); if (!ok) P.inv = Math.max(P.inv, .2); }
  for (const e of G.enemies) { if (e.dead || e.mirror || e.scr || (R.id === 'sky' && e.elite)) continue; if ((R.lava != null && e.y < R.lava + .1 && terrainH(e.pos.x, e.pos.z) < R.lava) || e.y < R.voidY + 8) { if (R.lava != null) burst(vec(e.pos.x, R.lava + .3, e.pos.z), 20, [1, .45, .1], 7, .45); hurtEnemy(e, 999, vec(e.pos.x, e.y - 1, e.pos.z), 0, false, true); } }
  /* relics */
  R.relics.forEach((r, i) => { if (r.got || r.locked || P.state === 'dead') return;
    if (Math.hypot(P.pos.x - r.x, P.pos.z - r.z) < 1.7 && Math.abs(P.pos.y + 1 - (r.y + 1.4)) < 2.4) { r.got = true; RS[R.id].got[i] = true; r.g.enabled = false; r.glow.visible = false; if (AU.ctx) SFX.relic();
      burst(vec(r.x, r.y + 2.5, r.z), 46, [1, .9, .55], 10, .6); spawnRing(vec(r.x, r.y, r.z), 9, R.hex, 1); P.hp = Math.min(100, P.hp + 30); addUlt(30); const k = RS[R.id].got.filter(Boolean).length;
      if (k === 3) { RS[R.id].done = true; banner(R.glyph, `${R.name} restored · all relics found`); if (AU.ctx) SFX.wave(); } else banner('宝', `Relic found · ${k}/3`); } });
  for (const c of R.camps) if (c.cleared && c.respawn === 0 && !c.told && R.relics.some(r => r.camp === R.camps.indexOf(c))) { c.told = true; floatText('The relic is unguarded', vec(c.x, P.pos.y + 3, c.z), true, '#ffe08a'); }
  /* the way home */
  if (nearGate(R.gate)) startWarp('vale', 0xb48cff); }
/* gate name cards and relic glows follow the world you are in */
function drawRealmCards() { LABB.begin(); const L = REALM ? [REALM.gate] : GATES.map(g => g.gate);
  for (const g of L) { const dx = g.x - camera.position.x, dz = g.z - camera.position.z; if (dx * dx + dz * dz > 150 * 150) continue; LABB.quad(g.x, g.y + 8.4, g.z, 3.2, 1, 1, 1, 1, 1, 0, labUV(g.row)); }
  LABB.end(); }

/* compass: realm relics and the gate home */
{ for (const s of SHRINES) s.cmp.hide = () => !!REALM; castleMk.hide = () => !!REALM;
  cmpAdd('<i style="border-radius:50%;transform:none;background:#b48cff;border-color:#b48cff"></i>', 'mk', 0, () => REALM ? REALM.gate : GATEC);
  for (let i = 0; i < 3; i++) { cmpAdd('<i style="background:#ffd27a;border-color:#ffd27a"></i>', 'mk', 0, () => REALM && REALM.relics[i] || P.pos); CMP[CMP.length - 1].hide = () => !REALM || !REALM.relics[i] || REALM.relics[i].got || REALM.relics[i].locked; } }
