
/* ================= realm trials: a big mission behind every gate ================= */
const TRIAL_IDS = ['ember', 'frost', 'sky', 'abyss'];
const TRIALS = {
  ember: { name: 'The Forge of Cinders', k: '炎', stages: ['vents', 'guardian'], guard: { name: 'Gorrath, Forge Warden', k: '炉守', rim: 0xff6a1a, scale: 2.3, hp: 60 }, gp: R => R.pads[1], comp: ['brute', 'thrower', 'thrower'], ar: 16, gname: 'The floor is lava' },
  frost: { name: 'The Frozen Watch', k: '氷', stages: ['ice', 'hold', 'guardian'], guard: { name: 'Yukime, Frost Queen', k: '雪女', rim: 0x7fd8ff, scale: 2.3, hp: 60 }, gp: R => ({ x: R.pads[6].x, z: R.pads[6].z - 13 }), comp: ['brute', 'thrower', 'thrower'], ar: 17, gname: 'Storm the ice castle' },
  sky: { name: 'Race the Winds', k: '天', stages: ['rings', 'guardian'], guard: { name: 'Raigō, Storm Herald', k: '雷鳴', rim: 0xffd27a, scale: 2.2, hp: 55 }, gp: R => { const s = R.isl.find(q => q.x === 156 && q.z === 120) || R.isl[4]; return { x: s.x + 4, z: s.z }; }, comp: ['brute'], ar: 22, gname: 'Push Raigō off the isle' },
  abyss: { name: 'The Sunken Temple', k: '海', stages: ['pearls', 'gate', 'guardian'], guard: { name: 'Umibōzu, Drowned Warden', k: '海坊主', rim: 0x2affd0, scale: 2.6, hp: 70 }, gp: R => R.pads[8], comp: ['brute', 'grunt', 'grunt'], ar: 28, gname: 'Ride the whirlpool' } };
const STAGE_NAME = { vents: 'Quench the lava vents', ice: 'Free the frozen sentinels', hold: 'Hold the watchtower', rings: 'Ride the wind rings', pearls: 'Gather the moon pearls', gate: 'Open the temple gate', guardian: 'Defeat the guardian' };
const TR = { id: null, R: null, objs: [], hold: 0, ring: 0, timer: 0, wind: null, gc: null, waves: [], guards: [] };
function trialState(id) { const r = RS[id] || (RS[id] = { got: [false, false, false], done: false }); return r.tr || (r.tr = { s: 0, m: 0, done: false }); }
function trialStage(id) { const T = TRIALS[id]; if (!T) return null; const st = trialState(id); return st.done ? null : T.stages[st.s]; }
function trialsDone() { return TRIAL_IDS.filter(id => RS[id] && RS[id].tr && RS[id].tr.done).length; }
function trialPack() { const o = {}; for (const id of TRIAL_IDS) { const r = RS[id]; if (r && r.tr) o[id] = [r.tr.s, r.tr.m, r.tr.done ? 1 : 0]; } return o; }
function trialMerge(q) { if (!q) return; for (const id in q) { if (!TRIALS[id]) continue; const v = q[id], st = trialState(id); if (st.done) continue;
  if (v[2]) { st.done = true; st.s = TRIALS[id].stages.length; st.m = 0; } else if (v[0] > st.s) { st.s = v[0]; st.m = v[1]; } else if (v[0] === st.s) st.m |= v[1]; else continue; if (TR.id === id) trialApply(); } }
const tbit = i => (trialState(TR.id).m >> i) & 1;
function trialTitle(id) { const T = TRIALS[id]; if (!T) return ''; const st = trialState(id); return st.done ? 'trial complete' : T.name; }
function trialHint(id) { const st = trialState(id); return st.done ? 'Trial complete. Hunt the relics or take the violet gate home.' : 'Follow the gold beam to your trial. The violet gate leads home.'; }
function cntT(n) { let k = 0; for (let i = 0; i < n; i++) k += tbit(i); return k; }
function stageText(id) { const s = trialStage(id), T = TRIALS[id]; switch (s) {
  case 'vents': return `Quench the lava vents <b>${cntT(3)}/3</b>`; case 'ice': return `Free the frozen sentinels <b>${cntT(4)}/4</b>`;
  case 'hold': return `Hold the watchtower <b>${Math.floor(TR.hold)}/40</b>`; case 'rings': return TR.ring ? `Wind rings <b>${TR.ring}/8</b> · ${Math.ceil(TR.timer)}s` : 'Ride the wind rings <b>0/8</b>';
  case 'pearls': return `Gather the moon pearls <b>${cntT(3)}/3</b>`; case 'gate': return 'Open the <b>temple gate</b>'; case 'guardian': return bmText(id) || `Defeat <b>${T.guard.name}</b>`; } return ''; }
function trialObjective() { const R = REALM; if (!R) return ''; const id = R.id; if (TRIALS[id] && !trialState(id).done) return `${R.name} · ${stageText(id)}`;
  const k = RS[id].got.filter(Boolean).length; return k < 3 ? `${R.name} · relics <b>${k}/3</b>` : `${R.name} restored · <b>gate home</b>`; }
function trialAdvance() { const id = TR.id, T = TRIALS[id], st = trialState(id); st.s++; st.m = 0; TR.hold = 0; TR.ring = 0; TR.timer = 0; TR.wind = null;
  if (st.s >= T.stages.length) { st.done = true; banner(T.k, `${T.name} · trial complete`); if (AU.ctx) { SFX.relic(); SFX.wave(); } P.hp = 100; addUlt(60); floatText('Trial complete', vec(P.pos.x, P.pos.y + 2.6, P.pos.z), true, '#ffe08a'); }
  else { banner(T.k, T.stages[st.s] === 'guardian' && T.gname ? T.gname : STAGE_NAME[T.stages[st.s]]); if (AU.ctx) SFX.cleanse(); P.hp = Math.min(100, P.hp + 30); addUlt(25); } saveRealms(); trialApply(); }
function trialSet(i) { const st = trialState(TR.id); if ((st.m >> i) & 1) return false; st.m |= 1 << i; saveRealms(); return true; }
function trialMark() { const id = TR.id, s = trialStage(id), R = TR.R; if (!s || !R) return null; const near = L => { let b = null, bd = 1e9; for (const o of L) { if (o.gone) continue; const d = Math.hypot(o.x - P.pos.x, o.z - P.pos.z); if (d < bd) { bd = d; b = o; } } return b ? vec(b.x, b.y, b.z) : null; };
  switch (s) { case 'vents': case 'ice': return near(TR.objs); case 'hold': return vec(TR.zone.x, TR.zone.y, TR.zone.z); case 'rings': { const r = TR.rings[TR.ring]; return r ? vec(r.x, r.y, r.z) : null; }
    case 'pearls': return near(R.clams.map((c, i) => ({ x: c.x, y: c.y, z: c.z, gone: !!tbit(i) }))); case 'gate': return vec(R.seal.x, R.seal.y, R.seal.z); case 'guardian': { const m = bmMark(); if (m) return m; const g = TR.gc; return vec(g.x, terrainH(g.x, g.z), g.z); } } return null; }
/* realm progress survives a reload */
function saveRealms() { /* story mode will keep progress between visits */ }

/* ---------- glowing point lights tied to realm objects: the nearest few get real lights ---------- */
const RLP = { list: [], L: [] }; for (let i = 0; i < 4; i++) { const e = new pc.Entity('rlight'); e.addComponent('light', { type: 'omni', color: new pc.Color(1, 1, 1), intensity: 1, range: 10, castShadows: false }); app.root.addChild(e); e.enabled = false; RLP.L.push(e); }
function lpRealm(o) { o.c = colHex(o.col); RLP.list.push(o); return o; }
function rlpTick() { const cp = camera.position, C = []; if (REALM) for (const s of RLP.list) { const k = s.k ? s.k() : 1; if (k <= .01) continue; const fl = s.fl ? (.86 + .1 * Math.sin(G.t * s.fl + s.ph) + .05 * Math.sin(G.t * s.fl * 2.7 + 1)) : 1, I = s.I * k * fl;
    const d2 = (s.p.x - cp.x) ** 2 + (s.p.y - cp.y) ** 2 + (s.p.z - cp.z) ** 2; if (d2 > 2600) continue; C.push([s, I, I / (1 + d2 / 300)]); }
  C.sort((a, b) => b[2] - a[2]); RLP.L.forEach((e, i) => { const q = C[i]; if (!q) { e.enabled = false; return; } e.enabled = true; e.setPosition(q[0].p.x, q[0].p.y, q[0].p.z); e.light.color = q[0].c; e.light.intensity = q[1] * .13; e.light.range = q[0].r; }); }
/* the gold beam over the current trial step */
const TBEAM = (() => { const m = unlit({ color: 0xffd27a, add: true, opacity: .26 }); const e = draw(gmeshC('beam', () => GG.beam), m, { name: 'trialBeam', parent: app.root, recv: false }); e.enabled = false; return e; })();
cmpAdd('<i style="background:#ffd27a;border-color:#fff3c8;border-radius:50%;transform:none"></i>', 'mk', 0, () => TR.mk || P.pos); CMP[CMP.length - 1].hide = () => !REALM || !TR.mk;
function realmTele(R, col, half = Math.PI) { const t = makeTele(); t.e.reparent(R.group); t.u('uCol', hexLin(col)); t.u('uHalf', half); R.ownMats.push(t.mat); return t; }

function trialBuild(R) { const id = R.id, T = TRIALS[id]; Object.assign(TR, { id, R, objs: [], hold: 0, ring: 0, timer: 0, wind: null, waves: [], guards: [], zoneM: null, rings: null, ringE: null, mk: null }); RLP.list = []; G.uw = !!R.def.under;
  if (!T) return; trialState(id);
  const gp = T.gp(R); const gc = campOf(gp.x, gp.z, T.comp || ['brute', 'grunt', 'thrower'], 0); Object.assign(gc, { ar: T.ar || 30, elite: T.guard, story: true, need: () => trialStage(id) === 'guardian' }); R.camps.push(gc); TR.gc = gc;
  const brk = (x, y, z, r, hp, i, hide) => { const o = { x, y, z, r, hp, max: hp, i, hide, gone: false, fl: 0 }; TR.objs.push(o); return o; };
  if (id === 'ember') [2, 3, 4].forEach((pi, i) => { const p = R.pads[pi], x = p.x + 4, z = p.z - 3, h = terrainH(x, z); rcyl(R, .9, 2.6, 2.2, 12, x, h - .4, z, 'basalt');
    const core = draw(gmeshC('gemF', () => flatG(G_octa(.45))), RM.vent, { name: 'vent', parent: R.group }); core.setPosition(x, h + 2.4, z); core.setLocalScale(1.5, 1.9, 1.5);
    const tele = realmTele(R, 0xff6a1a); tele.set(x, h + .1, z, 3.6, 0); tele.visible = false;
    const o = brk(x, h + 2.4, z, 1.8, 8, i, () => { core.enabled = false; }); o.core = core; o.tele = tele; o.cyc = rnd(0, 3); o.L = lpRealm({ p: vec(x, h + 3, z), col: 0xff6a1a, I: 12, r: 14, fl: 5, ph: i, k: () => o.gone ? 0 : 1 }); });
  if (id === 'frost') { const P0 = R.pads, pts = [[P0[3].x + 3, P0[3].z + 3], [P0[4].x + 3, P0[4].z - 3], [P0[2].x + 7, P0[2].z + 5], [R.lake.x + 30, R.lake.z]];
    pts.forEach(([x, z], i) => { const h = i === 3 ? 0 : terrainH(x, z); const m = draw(gmeshC('xtal', () => GG.xtal), RM.crystal, { name: 'sentinel', parent: R.group, cast: true }); m.setPosition(x, h - .3, z); m.setLocalScale(2.2, 3.6, 2.2); addCyl(x, z, 1.9, h - 1, h + 2.8);
      const sp = sprite('dot', 0x9fe8ff, 1.6, { op: .9, k: 1 }); sp.realm = true; sp.pos.set(x, h + 1.4, z);
      const o = brk(x, h + 1.4, z, 2.2, 7, i, () => { m.enabled = false; sp.visible = false; removeCyl(x, z); }); o.m = m; o.sp = sp;
      if (i >= 2) { const c = campOf(x + 6, z + 5, ['grunt', 'thrower', 'grunt'], 0); Object.assign(c, { ar: 24, story: true, need: () => trialStage(id) === 'ice' && !tbit(i) }); R.camps.push(c); } });
    const tw = P0[1]; TR.zone = { x: tw.x, y: tw.h, z: tw.z, r0: 5.4, r1: 12 }; TR.zoneM = realmTele(R, 0xffd27a); TR.zoneM.set(tw.x, tw.h + .12, tw.z, 12, 0); TR.zoneM.visible = false;
    [['grunt', 'grunt', 'thrower'], ['grunt', 'brute', 'grunt'], ['grunt', 'thrower', 'grunt', 'grunt']].forEach((comp, k) => { const a = k / 3 * TAU + .4, c = campOf(tw.x + Math.sin(a) * 24, tw.z + Math.cos(a) * 24, comp, 0); Object.assign(c, { ar: 60, story: true, need: () => trialStage(id) === 'hold' && TR.hold >= k * 12 }); R.camps.push(c); TR.waves.push(c); }); }
  if (id === 'sky') { const I = R.isl, pd = R.pads, route = [pd[0].i, pd[6].i, pd[2].i, 4, pd[3].i, 6, pd[1].i, pd[0].i].map(i => I[Math.min(i, I.length - 1)]); TR.rings = [];
    for (let k = 0; k < 8; k++) { const A0 = route[k], B = route[Math.min(k + 1, 7)]; let x, z; if (k < 7 && A0 !== B) { const d = Math.hypot(B.x - A0.x, B.z - A0.z), ux = (B.x - A0.x) / d, uz = (B.z - A0.z) / d; x = A0.x + ux * (A0.r - 7); z = A0.z + uz * (A0.r - 7); } else { x = A0.x; z = A0.z - 8; }
      const y = R.hx(x, z) + 2.6 + (k % 3 === 2 ? 2.6 : 0); const nx = route[Math.min(k + 1, 7)], ld = Math.hypot(nx.x - x, nx.z - z) || 1;
      TR.rings.push({ x, y, z, yaw: Math.atan2(nx.x - x, nx.z - z), to: k < 7 ? vec(nx.x - (nx.x - x) / ld * nx.r * .4, 0, nx.z - (nx.z - z) / ld * nx.r * .4) : null }); }
    for (const r of TR.rings) if (r.to) r.to.y = R.hx(r.to.x, r.to.z) + 1.4;
    TR.ringE = TR.rings.map(r => { const e = draw(gmeshC('windRing', () => G_torus(3.4, .26, 8, 40)), RM.ring, { name: 'windRing', parent: R.group, recv: false }); e.setPosition(r.x, r.y, r.z); return e; });
    TR.ringS = TR.rings.map(r => { const sp = sprite('dot', 0xffd27a, 5, { op: .55, k: 1 }); sp.realm = true; sp.pos.set(r.x, r.y, r.z); return sp; }); }
  if (id === 'abyss') { R.clams.forEach((c, i) => { if (i < 2) { const p = [R.pads[2], R.pads[3]][i], cc = campOf(p.x + 6, p.z + 6, i ? ['grunt', 'brute', 'thrower'] : ['grunt', 'thrower', 'grunt'], 0); Object.assign(cc, { ar: 24, story: true, need: () => trialStage(id) === 'pearls' && !tbit(i) }); R.camps.push(cc); TR.guards[i] = cc; }
      c.L = lpRealm({ p: vec(c.x, c.y + 1, c.z), col: 0xffd0f0, I: 6, r: 9, fl: 2, ph: i, k: () => tbit(i) || trialState(id).done || trialState(id).s > 0 ? 0 : 1 }); });
    lpRealm({ p: vec(R.seal.x, R.seal.y + 1, R.seal.z), col: 0x2affd0, I: 10, r: 14, fl: 2, ph: 1, k: () => trialStage(id) === 'gate' ? 1 : .3 }); }
  bmBuild(R); }
function removeCyl(x, z) { const i = CYLS.findIndex(c => Math.abs(c.x - x) < .01 && Math.abs(c.z - z) < .01); if (i >= 0) CYLS.splice(i, 1); }
function trialApply() { const id = TR.id, R = TR.R; if (!R || REALM !== R) return; const st = trialState(id), T = TRIALS[id]; if (!T) return; const si = st.done ? 99 : st.s;
  for (const o of TR.objs) { const gone = si > 0 || ((st.m >> o.i) & 1); if (gone && !o.gone) { o.gone = true; o.hide && o.hide(); } }
  if (id === 'abyss') { R.clams.forEach((c, i) => { if (si > 0 || ((st.m >> i) & 1)) c.pe.enabled = false; }); const open = si > 1 || (si === 1 && (st.m & 1)); if (open && !R.tgate.o) { R.tgate.box.top = R.tgate.h - 1; if (si > 1) { R.tgate.o = 1; R.tgate.m.setPosition(R.seal.x, R.tgate.y0 - 7.4, R.tgate.m.getPosition().z); } else R.tgate.o = .001; } }
  if (id === 'sky' && TR.ringE) { for (const e of TR.ringE) e.enabled = si === 0; for (const sp of TR.ringS) sp.visible = si === 0; } bmApply(); }
/* attacks land on breakable trial objects too */
function trialHitObj(o, n) { if (o.gone) return; o.hp -= n; o.fl = 1; burst(vec(o.x, o.y, o.z), 8, TR.id === 'ember' ? [1, .5, .15] : [.7, .9, 1], 5, .3); if (AU.ctx) SFX.hit();
  if (o.hp <= 0) { o.gone = true; o.hide && o.hide(); trialSet(o.i); burst(vec(o.x, o.y, o.z), 36, TR.id === 'ember' ? [1, .6, .2] : [.75, .95, 1], 10, .55); spawnRing(vec(o.x, o.y - 1.5, o.z), 7, TR.id === 'ember' ? 0xff8a3a : 0x9fe8ff, .8); if (AU.ctx) SFX.cleanse();
    floatText(TR.id === 'ember' ? 'Vent quenched' : 'Sentinel freed', vec(o.x, o.y + 2, o.z), true, '#ffe08a'); if (TR.id === 'ember') puff(vec(o.x, o.y, o.z), 18, [.8, .8, .82], 2, 1.4); else for (let i = 0; i < 12; i++) glows.emit(o.x, o.y + i * .3, o.z, rnd(-.4, .4), rnd(2, 4), rnd(-.4, .4), 2, .35, .02, .6, .95, 1); } }
function trialArea(p, rad, dmg, yaw, half) { if (!REALM || !TR.objs.length) return; const s = trialStage(TR.id); if (s !== 'vents' && s !== 'ice') return; const n = dmg >= 16 ? 2 : 1;
  for (const o of TR.objs) { if (o.gone) continue; const dx = o.x - p.x, dz = o.z - p.z, d = Math.hypot(dx, dz); if (d > rad + o.r || Math.abs(o.y - 1.2 - p.y) > 3.4) continue; if (half != null && half < 3 && d > 1.2 && Math.abs(angDiff(yaw, Math.atan2(dx, dz))) > half + .25) continue; trialHitObj(o, n); } }
function trialShot(s) { if (!REALM || !TR.objs.length || s.kind === 'orb') return; const st = trialStage(TR.id); if (st !== 'vents' && st !== 'ice') return; for (const o of TR.objs) { if (o.gone) continue; if (Math.hypot(o.x - s.pos.x, o.z - s.pos.z) < o.r && Math.abs(o.y - s.pos.y) < 2.6) { trialHitObj(o, 1); s.life = 0; s.hit = true; if (s.kind === 'fire') explode(s.pos); return; } } }
function trialTick(dt) { const R = REALM, id = TR.id; if (!R || TR.R !== R) return; if (id === 'abyss') abyssTick(dt); const T = TRIALS[id]; if (!T) return; const st = trialState(id), s = trialStage(id);
  for (const o of TR.objs) if (o.fl > 0) o.fl = Math.max(0, o.fl - dt * 4);
  if (s === 'vents') { for (const o of TR.objs) { if (o.gone) { o.tele.visible = false; continue; } o.core.setLocalEulerAngles(0, G.t * 46, 0); const sc = 1.5 + o.fl * .3; o.core.setLocalScale(sc, 1.9, sc); const d = Math.hypot(P.pos.x - o.x, P.pos.z - o.z); if (d > 34) { o.tele.visible = false; continue; }
      o.cyc += dt; if (Math.random() < .4) glows.emit(o.x + rnd(-.4, .4), o.y + .5, o.z + rnd(-.4, .4), rnd(-.4, .4), rnd(1, 3), rnd(-.4, .4), 1, .3, .03, 1, .45, .1);
      o.tele.visible = o.cyc > 4.4; o.tele.u('uFill', clamp((o.cyc - 4.4) / 1.1, 0, 1)); o.tele.u('uT', G.t);
      if (o.cyc > 5.5) { o.cyc = 0; o.tele.visible = false; for (let i = 0; i < 24; i++) glows.emit(o.x + rnd(-1, 1), o.y - 2 + i * .35, o.z + rnd(-1, 1), rnd(-1.5, 1.5), rnd(4, 9), rnd(-1.5, 1.5), .9, .6, .03, 1, .45, .08); burst(vec(o.x, o.y + 2, o.z), 26, [1, .5, .12], 9, .5); flashLight(vec(o.x, o.y + 2, o.z), 0xff8a2a, 24); if (AU.ctx) SFX.boom();
        if (P.state !== 'dead' && d < 3.8 && P.pos.y < o.y + 6) hurtPlayer(16, vec(o.x, o.y, o.z)); } }
    if (cntT(3) === 3) trialAdvance(); }
  else if (TR.objs.length && s !== 'ice') for (const o of TR.objs) if (o.tele) o.tele.visible = false;
  if (s === 'ice') { for (const o of TR.objs) { if (o.gone) continue; o.sp.op = .6 + .3 * Math.sin(G.t * 3 + o.i); o.m.setLocalScale(2.2 + o.fl * .25, 3.6, 2.2 + o.fl * .25); } if (cntT(4) === 4) trialAdvance(); }
  if (TR.zoneM) TR.zoneM.visible = s === 'hold';
  if (s === 'hold') { const Z = TR.zone, d = Math.hypot(P.pos.x - Z.x, P.pos.z - Z.z), inZ = P.state !== 'dead' && d > Z.r0 - 1 && d < Z.r1 && Math.abs(P.pos.y - Z.y) < 4; if (inZ) TR.hold = Math.min(40, TR.hold + dt);
    TR.zoneM.u('uFill', TR.hold / 40); TR.zoneM.u('uT', G.t); if (!inZ && !G.toldHold && d < 30) { G.toldHold = 1; floatText('Stand in the gold ring to hold the tower', vec(Z.x, Z.y + 4, Z.z), true, '#ffe08a'); }
    if (TR.hold >= 40 && trialSet(0)) trialAdvance(); }
  if (s === 'rings') { const RG = TR.rings;
    for (let k = 0; k < 8; k++) { const r = RG[k], e = TR.ringE[k], cur = k === TR.ring, pass = k < TR.ring, b = cur ? 1.4 + .4 * Math.sin(G.t * 5) : pass ? 0 : .35; e.enabled = !pass; if (pass) continue; const sc = cur ? 1.1 : 1;
      e.setLocalScale(sc, sc, 1); e.setLocalEulerAngles(0, r.yaw * 57.2958, G.t * (cur ? .8 : .2) * 57.2958); e.render.meshInstances[0].setParameter('material_emissive', [b, .8 * b, .4 * b]); }
    TR.ringS.forEach((sp, k) => { sp.visible = k >= TR.ring; sp.op = k === TR.ring ? .75 : .25; });
    if (TR.ring > 0) { TR.timer -= dt; if (TR.timer <= 0) { TR.ring = 0; TR.wind = null; banner('天', 'The winds faded · start again at the first ring'); if (AU.ctx) SFX.heavy(); } }
    const r = RG[TR.ring]; if (r && P.state !== 'dead' && Math.hypot(P.pos.x - r.x, P.pos.z - r.z, P.pos.y + 1 - r.y) < 3.8) { if (TR.ring === 0) TR.timer = 150; else TR.timer += 6;
      TR.ring++; if (AU.ctx) SFX.relic(); burst(vec(r.x, r.y, r.z), 30, [1, .85, .45], 9, .5); spawnRing(vec(r.x, r.y - 2, r.z), 6, 0xffd27a, .6); P.airJ = 0;
      if (r.to) { TR.wind = { to: r.to, t: 0 }; floatText('Ride the wind!', vec(P.pos.x, P.pos.y + 2.4, P.pos.z), false, '#fff0b8'); }
      if (TR.ring >= 8) { if (trialSet(0)) trialAdvance(); } }
    if (TR.wind) { const w = TR.wind; w.t += dt; const dx = w.to.x - P.pos.x, dz = w.to.z - P.pos.z, dh = Math.hypot(dx, dz);
      if (dh < 5 || w.t > 7 || P.state === 'dead' || P.gr) { TR.wind = null; P.vel.x *= .4; P.vel.z *= .4; }
      else { const sp = Math.min(24, 6 + dh * .9), want = clamp((w.to.y + 3 + Math.min(10, dh * .12) - P.pos.y) * 1.6, -8, 12), k = 1 - Math.exp(-5 * dt); P.vel.x = lerp(P.vel.x, dx / dh * sp, k); P.vel.z = lerp(P.vel.z, dz / dh * sp, k); P.vel.y = lerp(P.vel.y, want, k); P.air = true; P.glide = false; P.head = Math.atan2(dx, dz);
        if (Math.random() < .6) glows.emit(P.pos.x + rnd(-.5, .5), P.pos.y + 1, P.pos.z + rnd(-.5, .5), -dx / dh * 2, rnd(-.5, .5), -dz / dh * 2, .6, .25, .02, 1, .9, .6); } } }
  else if (TR.ringE) { for (const e of TR.ringE) e.enabled = false; for (const sp of TR.ringS) sp.visible = false; }
  if (id === 'abyss') { const st2 = trialState(id); R.clams.forEach((c, i) => { const got = st2.done || st2.s > 0 || ((st2.m >> i) & 1), unl = !got && s === 'pearls' && (i === 2 || !TR.guards[i] || TR.guards[i].cleared); c.open = lerp(c.open, unl || got ? 1 : 0, 1 - Math.exp(-2 * dt)); c.up.setLocalEulerAngles(-c.open * .95 * 57.2958, 0, 0);
      if (c.pe.enabled) c.pe.setLocalPosition(0, c.s * .55 + Math.sin(G.t * 2 + i) * .08, 0);
      if (unl && c.open > .7 && P.state !== 'dead' && Math.hypot(P.pos.x - c.x, P.pos.z - c.z) < c.s * 1.6 + .8 && Math.abs(P.pos.y - c.y) < 3) { c.pe.enabled = false; trialSet(i); if (AU.ctx) SFX.relic(); burst(vec(c.x, c.y + 1, c.z), 36, [1, .85, .95], 9, .55); spawnRing(vec(c.x, c.y, c.z), 6, 0xffd0f0, .7);
        P.hp = Math.min(100, P.hp + 20); banner('海', `Moon pearl found · ${cntT(3)}/3`); } });
    R.sock.forEach((q, i) => { const lit = st2.done || st2.s > 0 || ((st2.m >> i) & 1), ei = lit ? 2.2 + .4 * Math.sin(G.t * 3 + i) : 0; if (Math.abs(ei - q.ei) > .05) { q.ei = ei; q.m.emissiveIntensity = ei; q.m.update(); } });
    if (s === 'pearls' && cntT(3) === 3) trialAdvance();
    if (s === 'gate' && P.state !== 'dead' && Math.hypot(P.pos.x - R.seal.x, P.pos.z - R.seal.z) < 3.2 && Math.abs(P.pos.y - R.seal.y) < 3) { if (trialSet(0)) { R.tgate.o = .001; R.tgate.box.top = R.tgate.h - 1; if (AU.ctx) SFX.warp(); G.shake = Math.max(G.shake, .5); banner('海', 'The temple gate opens'); trialAdvance(); } }
    if (R.tgate.o > 0 && R.tgate.o < 1) { R.tgate.o = Math.min(1, R.tgate.o + dt * .45); const gp = R.tgate.m.getPosition(); R.tgate.m.setPosition(gp.x, R.tgate.y0 - R.tgate.o * 7.4, gp.z); if (Math.random() < .5) puff(vec(gp.x + rnd(-3, 3), R.tgate.h + .3, gp.z), 2, [.2, .3, .3], 1.4, .6); } }
  bmTick(dt, s);
  if (s === 'guardian' && TR.gc.cleared) trialAdvance(); }
/* beam, lights and compass for the current step, every frame */
function trialFrame() { TR.mk = REALM && G.mode === 'play' ? trialMark() : null; const m = TR.mk; TBEAM.enabled = !!m; if (m) TBEAM.setPosition(m.x, m.y + 1.2, m.z); rlpTick(); }

/* elite guardians take the brute's place at the trial camp */
function spawnHook(e, type, camp) { if (type === 'brute' && camp && camp.elite) { const el = camp.elite, sc = el.scale || 1.9; e.elite = el; e.def = Object.assign({}, ET.brute, { scale: sc, range: 2.9 * sc / 1.9, dmg: 26, spd: 2.8, rim: el.rim });
    e.max = Math.round((el.hp || 40) * (1 + .5 * (NET.on ? allyList().length : 0))); e.hp = e.max; e.dmg = 26; e.spd = 2.8; e.rig.s = sc; e.mat.U.set('uRim', hexLin(el.rim).map(v => v * 1.1)); katGlow(e, .3, el.rim);
    G.boss = e; $('boss').classList.remove('hide'); if (!e.mirror) banner('鬼', el.name); }
  if (G.boss === e) setBossName(e); }
function setBossName(e) { const nm = $('boss').querySelector('.nm'); nm.innerHTML = ''; const t = e.elite ? [e.elite.name, e.elite.k] : ['Kage-Shōgun', '影将軍']; nm.append(t[0]); const em = document.createElement('em'); em.textContent = t[1]; nm.appendChild(em); hud.boss = -1; }
