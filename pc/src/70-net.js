
/* ================= online co-op: parties, allies, shared enemies ================= */
const NET = { pvp: false, score: {}, nick: '', on: false, room: null, party: null, code: '', me: '', allies: new Map(), seq: 0, ev: [], leader: true, eid: 0, eidBase: Math.floor(Math.random() * 9e5) * 100, pubT: 0, esN: 0, status: 'wait', mute: false, ac: 0, err: '' };
const r1 = v => Math.round(v * 10) / 10, r2 = v => Math.round(v * 100) / 100;
const LOCALT = { pos: P.pos, get dead() { return P.state === 'dead'; }, peer: null };
const ETYPES = ['grunt', 'thrower', 'brute', 'boss'], ESTATES = ['spawn', 'chase', 'wind', 'recover', 'stagger', 'leapWind', 'leap'];
const F_AIR = 1, F_GLIDE = 2, F_SWIM = 4, F_LEDGE = 8, F_DEAD = 16, F_ROLL = 32, F_DASH = 64, F_ATK = 128, F_THROW = 256, F_GR = 512, F_ULT = 1024, F_SLIDE = 2048, F_CLIMB = 4096, F_STK = 8192;
function netEv(o) { if (!NET.on) return; o.i = ++NET.seq; o.w = myWorld(); NET.ev.push({ o, t: G.t }); if (NET.ev.length > 24) NET.ev.shift(); }
function allyList() { const L = []; for (const a of NET.allies.values()) if (a.inWorld && a.pr && a.pr.m === 1) L.push(a); return L; }
function enemyTarget(e) { if (!NET.on || !NET.allies.size) return LOCALT;
  if (e.tg && G.t < e.tgUntil && (e.tg === LOCALT || (NET.allies.has(e.tg.peer) && NET.allies.get(e.tg.peer).inWorld))) return e.tg;
  let best = LOCALT, bd = P.state === 'dead' ? 1e9 : Math.hypot(P.pos.x - e.pos.x, P.pos.z - e.pos.z);
  for (const a of allyList()) { if (a.T.dead) continue; const d = Math.hypot(a.pos.x - e.pos.x, a.pos.z - e.pos.z); if (d < bd) { bd = d; best = a.T; } }
  e.tgUntil = G.t + 1.2; return best; }
function hitTG(e, dmg, from) { const t = e.tg || LOCALT; if (t.peer) { if (!t.dead) netEv({ k: 'd', to: t.peer, d: Math.round(dmg), x: r1(from.x), z: r1(from.z) }); } else hurtPlayer(dmg, from); }
function nearestPlayerDist(x, z) { let d = Math.hypot(P.pos.x - x, P.pos.z - z); if (NET.on) for (const a of allyList()) d = Math.min(d, Math.hypot(a.pos.x - x, a.pos.z - z)); return d; }
function orbHits(s) { if (P.state !== 'dead' && s.pos.distanceTo(tmpV.set(P.pos.x, P.pos.y + 1, P.pos.z)) < .75) { if (hurtPlayer(s.dmg, s.pos)) { s.life = 0; burst(s.pos, 10, [.85, .2, 1], 5, .3); } return; }
  if (NET.on && NET.leader) for (const a of allyList()) { if (a.T.dead) continue; if (s.pos.distanceTo(tmpV.set(a.pos.x, a.pos.y + 1, a.pos.z)) < .75) { netEv({ k: 'd', to: a.peer, d: Math.round(s.dmg), x: r1(s.pos.x), z: r1(s.pos.z) }); s.life = 0; burst(s.pos, 10, [.85, .2, 1], 5, .3); return; } } }
/* followers: hits on mirrored enemies go to the leader, with instant local feedback */
function netHit(e, dmg, from, kb, stagger, big) { if (e.dead || e.state === 'spawn') return; e.flash = 1; e.flinch = 1; e.hp = Math.max(0, e.hp - dmg); e.hitMe = G.t;
  const hp = vec(e.pos.x, e.y + 1.1 * e.def.scale, e.pos.z); burst(hp, big ? 22 : 12, [.75, .95, 1], big ? 9 : 6, big ? .55 : .4); burst(hp, 6, [1, .25, .2], 5, .3, .35);
  G.combo++; G.comboT = 2.8; addUlt(2.5); comboPop(); G.hitStop = Math.max(G.hitStop, big ? .09 : .045); G.shake = Math.max(G.shake, big ? .3 : .14); (big ? SFX.heavy : SFX.hit)();
  netEv({ k: 'h', id: e.nid, d: r1(dmg), kb: r1(kb || 0), st: stagger ? 1 : 0, bg: big ? 1 : 0, x: r1(from.x), z: r1(from.z) }); }
function netKill(e) { e.dead = true; e.deadT = 0; e.tele.visible = false; e.warn = false; G.kills++; for (const s of e.eyes) s.visible = false; if (G.t - (e.hitMe || -9) < 2) addUlt(e.type === 'boss' ? 60 : e.type === 'brute' ? 14 : 8); SFX.kill();
  const p = vec(e.pos.x, e.y + .9, e.pos.z); puff(p, e.type === 'boss' ? 40 : 16, [.06, .04, .08], 1.4 * e.def.scale, 1.4); spawnDecal(vec(e.pos.x, e.y, e.pos.z), 1.3 * e.def.scale);
  if (e.type === 'boss') { G.shake = .7; spawnRing(vec(e.pos.x, e.y, e.pos.z), 9, 0xff4060, .9); setTimeout(victory, 2200); } }
function mirrorEnemy(e, dt) { const n = e.net; if (!n) return; const k = 1 - Math.exp(-10 * dt), ox = e.pos.x, oz = e.pos.z;
  if (Math.hypot(n.x - e.pos.x, n.z - e.pos.z) > 8) { e.pos.x = n.x; e.pos.z = n.z; e.y = n.y; } else { e.pos.x += (n.x - e.pos.x) * k; e.pos.z += (n.z - e.pos.z) * k; e.y += (n.y - e.y) * k; } e.pos.y = e.y;
  e.vel.x = lerp(e.vel.x, (e.pos.x - ox) / Math.max(dt, 1e-3), .3); e.vel.z = lerp(e.vel.z, (e.pos.z - oz) / Math.max(dt, 1e-3), .3); e.yaw = turnTo(e.yaw, n.yaw, 12, dt);
  e.mat.U.set('uDis', e.state === 'spawn' ? Math.max(0, 1 - e.t / .7) : 0);
  const d = e.def; if ((e.state === 'wind' && e.type !== 'thrower') || e.state === 'leapWind') {
    if (e.state === 'leapWind') teleShow(e, clamp(e.t, 0, 1), Math.PI, 0xff2050, e.pos.x, e.pos.z, 3.2, 0);
    else if (e.type === 'brute') teleShow(e, clamp(e.t / d.wind, 0, 1), d.half, 0xff6a1a, e.pos.x + Math.sin(e.yaw) * 1.1, e.pos.z + Math.cos(e.yaw) * 1.1, d.range, e.yaw);
    else teleShow(e, clamp(e.t / d.wind, 0, 1), d.half, 0xff2a3a, e.pos.x, e.pos.z, d.range + .3, e.yaw); }
  else e.tele.visible = false; katGlow(e, e.state === 'wind' ? .3 + .7 * clamp(e.t / d.wind, 0, 1) : .3); }
/* the leader's snapshot of the enemies, camps and enemy orbs */
function snapshot() { return { w: myWorld(), n: ++NET.esN, c: CAMPS.reduce((m, c, i) => c.cleared ? m | (1 << i) : m, 0),
  e: G.enemies.filter(e => e.nid).slice(0, 16).map(e => [e.nid, ETYPES.indexOf(e.type), r1(e.pos.x), r1(e.y), r1(e.pos.z), r2(e.yaw), Math.max(0, ESTATES.indexOf(e.state)), r2(e.t), r1(e.hp), e.max, (e.dead ? 1 : 0) | (e.warn ? 2 : 0) | (e.warnType === 'c' ? 4 : 0) | (e.aggro ? 8 : 0), CAMPS.indexOf(e.camp)]),
  o: shots.filter(s => s.on && s.kind === 'orb' && !s.vis).slice(0, 8).map(s => [r1(s.pos.x), r1(s.pos.y), r1(s.pos.z), r1(s.vel.x), r1(s.vel.y), r1(s.vel.z)]) }; }
const morbs = [];
function applySnapshot(es) { if (!es || es.w !== myWorld()) return;
  CAMPS.forEach((c, i) => { c.cleared = !!((es.c >> i) & 1); }); const seen = new Set();
  for (const a of es.e) { let e = G.enemies.find(x => x.nid === a[0]);
    if (!e) { if (a[10] & 1) continue; const camp = CAMPS[a[11]] || CAMPS[0]; if (!camp) continue; e = spawnEnemy(ETYPES[a[1]] || 'grunt', camp, 0); if (!e) continue; e.nid = a[0]; e.pos.set(a[2], a[3], a[4]); e.y = a[3]; e.yaw = a[5]; e.state = ESTATES[a[6]]; e.t = a[7]; }
    e.mirror = true; seen.add(e); e.net = { x: a[2], y: a[3], z: a[4], yaw: a[5] }; const st = ESTATES[a[6]]; if (st !== e.state) { e.state = st; e.t = a[7]; }
    if (!(G.t - (e.hitMe || -9) < .35 && a[8] > e.hp)) e.hp = a[8]; e.max = a[9]; e.warn = !!(a[10] & 2); e.warnType = a[10] & 4 ? 'c' : 'u'; e.aggro = !!(a[10] & 8);
    if ((a[10] & 1) && !e.dead) netKill(e); }
  for (const e of [...G.enemies]) if (e.mirror && !seen.has(e) && !e.dead) releaseEnemy(e);
  for (const s of morbs) { s.on = false; s.mesh.show(false); } morbs.length = 0;
  NET.mute = true; for (const o of es.o) { const s = shoot('orb', vec(o[0], o[1], o[2]), vec(o[3], o[4], o[5]).normalize(), Math.hypot(o[3], o[4], o[5]) || 14); s.vis = true; s.life = .35; morbs.push(s); } NET.mute = false; }
function setLeader(v) { if (v === NET.leader) return; NET.leader = v;
  if (!v) { for (const e of [...G.enemies]) releaseEnemy(e); for (const c of CAMPS) c.active = false; for (const s of shots) if (s.kind === 'orb') { s.on = false; s.mesh.show(false); } }
  else { for (const e of G.enemies) { e.mirror = false; e.net = null; e.aggro = true; if (e.state === 'spawn') { e.state = 'chase'; e.mat.U.set('uDis', 0); } }
    for (const c of CAMPS) { const live = c.list.filter(e => !e.dead).length; c.active = live > 0; if (live) c.alive = Math.max(c.alive, live); } } }
/* shared progress: shrines and the Shōgun */
const RCODE = { ember: 'e', frost: 'f', sky: 's', abyss: 'a' };
function questState() { const q = { s: 0, r: 0, g: G.phase, l: {} }; SHRINES.forEach((s, i) => { if (s.state === 'pure') q.s |= 1 << i; if (s.ready) q.r |= 1 << i; });
  for (const id in RCODE) { const r = RS[id]; if (r) q.l[RCODE[id]] = r.got.reduce((m, g, i) => g ? m | (1 << i) : m, 0); } q.tr = trialPack(); return q; }
function applyQuest(q) { if (!q) return; let changed = false;
  for (const id in RCODE) { const m = q.l && q.l[RCODE[id]]; if (!m) continue; if (!RS[id]) RS[id] = { got: [false, false, false], done: false }; const S = RS[id];
    for (let i = 0; i < 3; i++) if ((m >> i) & 1 && !S.got[i]) { S.got[i] = true; if (REALM && REALM.id === id && REALM.relics[i]) { REALM.relics[i].got = true; REALM.relics[i].g.enabled = false; floatText('An ally claimed a relic', vec(P.pos.x, P.pos.y + 2.6, P.pos.z), false, '#ffe08a'); } }
    if (!S.done && S.got.every(Boolean)) S.done = true; }
  trialMerge(q.tr);
  SHRINES.forEach((s, i) => { if ((q.r >> i) & 1 && !s.ready && s.state === 'corrupt') { s.ready = true; changed = true; }
    if ((q.s >> i) & 1 && s.state !== 'pure') { s.ready = true; shrinePure(s); changed = true; floatText(`${s.name} cleansed by your party`, vec(P.pos.x, P.pos.y + 2.6, P.pos.z), false, '#7fe6ff'); } });
  if (changed && SHRINES.every(s => s.state === 'pure') && G.phase < 1) { G.phase = 1; banner('城', 'All shrines cleansed · Duskhold\'s gate stands open'); }
  if (q.g >= 2 && G.phase < 2) { G.phase = 2; banner('勝', 'Your party has defeated the Shōgun'); } }

/* ---------- allies: their hero, moving and posed from what they send ---------- */
const ALLY_COL = [0xffd27a, 0x7fe6ff, 0xb4ff8a, 0xff9ad8, 0xc6a8ff];
const PARTY_MAX = 4, INTERP = .11;
function makeAlly(peer) { const a = { peer, pos: vec(), tpos: vec(), vel: vec(), yaw: 0, ph: 0, t: 0, cls: null, rig: null, lastI: -1, pr: null, buf: [], off: null, lastRx: 0, inWorld: false, ac: -1, atkT: 9, rollT: 9, f: 0, col: ALLY_COL[NET.allies.size % ALLY_COL.length], name: 'Ally', seen: false };
  a.T = { pos: a.pos, dead: false, peer }; NET.allies.set(peer, a);
  a.tag = document.createElement('div'); a.tag.className = 'atag'; a.tag.textContent = a.name; a.tag.style.color = '#' + a.col.toString(16).padStart(6, '0'); $('floats').appendChild(a.tag);
  cmpAdd('<i style="border-radius:50%;transform:none;width:8px;height:8px"></i>', 'mk', 0, () => a.pos); a.cmp = CMP[CMP.length - 1]; a.cmp.hide = () => !a.inWorld; const ci = a.cmp.el.firstChild; ci.style.background = ci.style.borderColor = '#' + a.col.toString(16).padStart(6, '0');
  return a; }
function allyRig(a, cls) { if (a.cls === cls) return; if (a.rig) { a.rig.root.destroy(); } const m = cls === 'knight' ? rimMat({ roughness: .5, metalness: .5, env: .7 }, a.col, true) : rimMat({ roughness: .8, metalness: .04 }, a.col); m.U.set('uRim', hexLin(a.col).map(v => v * .35));
  const r = new Rig(cls, 0, m, PIV); a.rig = r; a.cls = cls;
  if (cls === 'ninja') { a.kat = katana(a.col); r.b.handR.n.addChild(a.kat); a.kat.setLocalScale(.001, .001, .001); a.kat.ks = .001; } else if (cls === 'knight') { a.kat = crystalBlade(0x9a52ff); r.b.handR.n.addChild(a.kat); a.kat.setLocalScale(.001, .001, .001); a.kat.ks = .001; } else a.kat = null; }
function setAllyName(a, name) { if (!name || name === a.name) return; a.name = name; a.tag.textContent = name; }
function dropAlly(a) { if (a.rig) a.rig.root.destroy(); a.tag.remove(); const i = CMP.indexOf(a.cmp); if (i >= 0) { a.cmp.el.remove(); CMP.splice(i, 1); } NET.allies.delete(a.peer); }
function poseAlly(a, dt) { const pr = a.pr, r = a.rig, b = r.b, f = pr.f | 0, wiz = a.cls === 'wizard', sp = pr.sp || 0; a.t += dt;
  if (f & F_DEAD) { if (!a.rag) a.rag = makeRag(r, a.vel.x * .4, a.vel.z * .4); stepRag(a.rag, dt); applyRag(r, a.rag); clothStep(r, dt); r.sync(); return; } a.rag = null; r.reset();
  const ground = !(f & (F_AIR | F_GLIDE | F_SWIM | F_LEDGE)); if (ground && !(f & F_SLIDE)) a.ph += dt * TAU * sp / strideOf(Math.max(sp, .01)); else if (f & F_SWIM) a.ph += dt * (2.4 + sp * 1.3);
  (wiz ? gaitW : gaitN)(r, a.t, ground && !(f & F_SLIDE) ? sp : 0, a.ph, 0);
  if (pr.ac !== a.ac) { if (a.ac >= 0) a.atkT = 0; a.ac = pr.ac; } a.atkT += dt;
  { const k = pr.k | 0, D = (wiz ? WATK : ATK)[k] || ATK[0]; if (a.atkT < D.dur) { const u = a.atkT / D.dur; if (!wiz) swingN(b, u, k, a.cls === 'knight'); else castW(b, u, k); } }
  { let near = false; if (ground && !(f & (F_ATK | F_DASH | F_THROW))) for (const e of G.enemies) { if (e.dead || e.state === 'spawn') continue; if (Math.hypot(e.pos.x - a.pos.x, e.pos.z - a.pos.z) < 9) { near = true; break; } }
    a.cbt = lerp(a.cbt || 0, near ? 1 : 0, 1 - Math.exp(-(near ? 7 : 4) * dt)); const cw = a.cbt * (1 - sm01((sp - .6) / 1.8)); if (cw > .01) stanceOf(b, a.cls, cw, a.t); }
  if (a.kat) { const ks = a.atkT < .6 || (f & F_ULT) || (a.cbt || 0) > .5 ? 1 : 0; a.kat.ks = Math.max(.001, lerp(a.kat.ks, ks, 1 - Math.exp(-(ks ? 30 : 8) * dt))); a.kat.setLocalScale(a.kat.ks, a.kat.ks, a.kat.ks); }
  if (f & F_GLIDE) { b.armL.rotation.z += wiz ? .5 : 1.35; if (!wiz) b.armR.rotation.z -= 1.35; b.head.rotation.x -= .7; }
  else if (f & F_LEDGE) { if (!wiz) { b.armL.rotation.x -= (f & F_CLIMB) ? 1.2 : 2.85; b.armR.rotation.x -= (f & F_CLIMB) ? 1.2 : 2.85; } else b.armL.rotation.x -= 2.6; b.thighL.rotation.x -= (f & F_CLIMB) ? 1.2 : .25; b.shinL.rotation.x += (f & F_CLIMB) ? 1.6 : .45; }
  else if (f & F_SWIM) { const mv = clamp(sp / 1.2, 0, 1); if (!wiz) { b.armL.rotation.x += (a.ph % TAU) * mv; b.armR.rotation.x += ((a.ph + Math.PI) % TAU) * mv; b.armL.rotation.z += .85 * (1 - mv); b.armR.rotation.z -= .85 * (1 - mv); } else b.armL.rotation.x += (a.ph % TAU) * mv * .8; b.head.rotation.x -= 1.05 * mv; }
  else if (G.uw && (f & F_AIR) && !(f & (F_GR | F_ROLL | F_DEAD))) { if ((f & F_STK) && !(a.f & F_STK)) { a.swU = 0; a.stkT = a.t; } a.vy = lerp(a.vy || 0, (a.pos.y - (a.py ?? a.pos.y)) / Math.max(dt, 1e-3), .2); uwPose(b, wiz, a, sp, a.vy, dt, a.t, a.cls === 'knight'); }
  else if (f & F_AIR) { b.thighL.rotation.x -= .6; b.thighR.rotation.x -= .2; if (!wiz) { b.shinL.rotation.x += .9; b.shinR.rotation.x += .5; b.armR.rotation.z -= .45; } b.armL.rotation.z += .45; }
  if (f & F_SLIDE) { b.hips.position.y -= .22; b.thighL.rotation.x -= .75; b.thighR.rotation.x += .25; b.armL.rotation.z += .75; if (!wiz) { b.shinR.rotation.x += 1.25; b.armR.rotation.z -= .75; } }
  if (f & F_DASH) { b.spine.rotation.x += .5; b.armL.rotation.x += .9; if (!wiz) b.armR.rotation.x += .9; }
  if (f & F_ULT) { b.armL.rotation.x -= 1.2; b.spine.rotation.x += .3; b.hips.position.y -= .1; }
  if (f & F_THROW) { if (!wiz) b.armR.rotation.x -= 1.3; else b.armL.rotation.x += 1.3; }
  if (f & F_ROLL) { if (!(a.f & F_ROLL)) a.rollT = 0; a.rollT += dt; } else a.rollT = 9; const rollP = a.rollT < .62 ? TAU * easeIO(a.rollT / .62) : 0;
  animPost(r, a.anim || (a.anim = {}), String(f & ~(F_AIR | F_SLIDE)) + '|' + a.ac, dt, a.vel.x, a.vel.z, a.yaw, .8);
  r.pos.set(a.pos.x, a.pos.y + PIV + ((f & F_SWIM) ? .2 * clamp(sp / 1.2, 0, 1) - .06 : 0) + (G.uw && (f & F_AIR) ? (a.uwY || 0) : 0), a.pos.z); a.py = a.pos.y; r.rot.x = (pr.pi || 0) + rollP; r.rot.y = a.yaw; r.rot.z = pr.b || 0; a.f = f;
  clothStep(r, dt); r.sync(); }
function allyTags() { for (const a of NET.allies.values()) { if (!a.inWorld || !a.rig) { a.tag.style.opacity = 0; continue; } const s = project(vec(a.pos.x, a.pos.y + 2.45, a.pos.z)); if (!s) { a.tag.style.opacity = 0; continue; }
  a.tag.style.opacity = 1; a.tag.style.transform = `translate(${s[0]}px,${s[1]}px) translate(-50%,-50%)`; a.tag.style.color = hostile(a) ? '#ff6a6a' : '#' + a.col.toString(16).padStart(6, '0'); } }

/* ---------- PvP: only between players who both switched it on ---------- */
function hostile(a) { return NET.pvp && a.inWorld && a.pr && a.pr.pv === 1 && a.pr.m === 1 && !a.T.dead; }
function pvpHit(a, dmg, fx, fz) { if (G.t - (a.pvT || -9) < .18) return false; a.pvT = G.t; netEv({ k: 'd', to: a.peer, d: Math.round(dmg), x: r1(fx), z: r1(fz), pv: 1 });
  const hp = vec(a.pos.x, a.pos.y + 1.2, a.pos.z); burst(hp, 14, [1, .35, .3], 6, .4); SFX.hit(); G.hitStop = Math.max(G.hitStop, .05); return true; }
function pvpArea(p, rad, dmg, yaw, half) { if (REALM) trialArea(p, rad, dmg, yaw, half); if (!NET.on || !NET.pvp) return; for (const a of NET.allies.values()) { if (!hostile(a)) continue; const dx = a.pos.x - p.x, dz = a.pos.z - p.z, d = Math.hypot(dx, dz);
  if (d > rad + .4 || Math.abs(a.pos.y - p.y) > 2.4) continue; if (half != null && half < 3 && d > .9 && Math.abs(angDiff(yaw, Math.atan2(dx, dz))) > half) continue; pvpHit(a, dmg, p.x, p.z); } }
function pvpShot(s) { if (!NET.on || !NET.pvp || s.vis || s.kind === 'orb') return; for (const a of NET.allies.values()) { if (!hostile(a)) continue;
  if (Math.hypot(a.pos.x - s.pos.x, a.pos.z - s.pos.z) < .65 && s.pos.y > a.pos.y - .2 && s.pos.y < a.pos.y + 2.1) { if (s.kind === 'fire') explode(s.pos); else pvpHit(a, s.kind === 'bolt' ? 12 : 10, s.pos.x - s.vel.x * .05, s.pos.z - s.vel.z * .05); s.life = 0; s.hit = true; return; } } }

/* ---------- events from allies ---------- */
function onAllyEvent(a, o) { const here = o.w === myWorld();
  if (o.k === 'h' && here && NET.leader) { const e = G.enemies.find(x => x.nid === o.id && !x.dead); if (e) hurtEnemy(e, o.d, vec(o.x, e.y, o.z), o.kb, !!o.st, !!o.bg, true); }
  else if (o.k === 'st' && here && NET.leader) { const e = G.enemies.find(x => x.nid === o.id && !x.dead); if (e) { e.warn = false; e.tele.visible = false; if (o.s && e.type !== 'boss') { setState(e, 'stagger'); e.stag = o.v || .9; } else { setState(e, 'recover'); e.swings = 0; } } }
  else if (o.k === 'd' && o.to === NET.me && here && G.mode === 'play') { if (o.pv && !NET.pvp) return; const alive = P.state !== 'dead'; hurtPlayer(o.d, vec(o.x, P.pos.y, o.z)); if (o.pv && alive && P.state === 'dead') { netEv({ k: 'ko', to: a.peer }); NET.score[a.peer] = (NET.score[a.peer] || 0) + 1; floatText(a.name + ' defeated you', vec(P.pos.x, P.pos.y + 2.4, P.pos.z), true, '#ff8a8a'); } }
  else if (o.k === 'ko') { NET.score[o.to] = (NET.score[o.to] || 0) + 1; if (o.to === NET.me) { floatText('You defeated ' + a.name, vec(P.pos.x, P.pos.y + 2.4, P.pos.z), true, '#ffd27a'); addUlt(20); } }
  else if (o.k === 's' && here) { NET.mute = true; const s = shoot(o.kd, vec(o.p[0], o.p[1], o.p[2]), vec(o.v[0], o.v[1], o.v[2]).normalize(), Math.hypot(o.v[0], o.v[1], o.v[2]) || 20); s.vis = true; NET.mute = false; } }
function netShot(kind, pos, dir, spd) { if (!NET.on || NET.mute) return; netEv({ k: 's', kd: kind, p: [r1(pos.x), r1(pos.y), r1(pos.z)], v: [r1(dir.x * spd), r1(dir.y * spd), r1(dir.z * spd)] }); }

/* ---------- the party room ---------- */
function onPartyPeers(ch) {
  for (const p of ch.peers) { if (p.isMe) { NET.me = p.peer; continue; }
    let a = NET.allies.get(p.peer); const pr = p.presence; if (!pr || pr.v !== 1) continue; if (!a) a = makeAlly(p.peer);
    if (a.pr !== pr) { const prev = a.pr; a.pr = pr; if (typeof pr.nm === 'string' && pr.nm) setAllyName(a, pr.nm.slice(0, 16));
      if (pr.p) { const now = performance.now(); if (typeof pr.ts === 'number') { const est = now - pr.ts; a.off = a.off === null ? est : Math.min(est, a.off + Math.max(0, now - (a.lastRx || now)) * .03); } a.lastRx = now;
        const lt = typeof pr.ts === 'number' ? pr.ts + a.off : now, B = a.buf; if (!B.length || lt > B[B.length - 1].t) { B.push({ t: lt, x: pr.p[0], y: pr.p[1], z: pr.p[2], r: pr.y || 0 }); if (B.length > 14) B.shift(); }
        a.tpos.set(pr.p[0], pr.p[1], pr.p[2]); if (prev && prev.p) { const dtp = Math.max(.03, (p.updatedAt - (a.lastAt || p.updatedAt)) / 1000); a.vel.set((pr.p[0] - prev.p[0]) / dtp, 0, (pr.p[2] - prev.p[2]) / dtp); if (a.vel.length() > 14) a.vel.set(0, 0, 0); } a.lastAt = p.updatedAt; }
      const evs = Array.isArray(pr.ev) ? pr.ev : []; if (!a.seen) { a.seen = true; a.lastI = evs.reduce((m, o) => Math.max(m, o.i | 0), 0); }
      else for (const o of evs) if ((o.i | 0) > a.lastI) { a.lastI = o.i | 0; try { onAllyEvent(a, o); } catch (err) { } }
      applyQuest(pr.q); } }
  for (const p of ch.left) { const a = NET.allies.get(p.peer); if (a) dropAlly(a); } renderCoop(); }
async function joinParty(code, asHost) { if (!NET.room) return; code = String(code).toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 6); if (code.length < 3) return;
  if (NET.party) await leaveParty(true); NET.err = ''; renderCoop();
  try { NET.party = await peerParty('sv-' + code.toLowerCase(), !!asHost, window.__PEEROPTS || { debug: 0 }); NET.code = code; NET.on = true; NET.seq = 0; NET.ev = []; NET.party.onPeers(onPartyPeers, () => { leaveParty(); NET.err = 'Lost the party connection.'; renderCoop(); });
    banner('共', 'Party ' + code + ' · friends can join now'); }
  catch (e) { NET.party = null; NET.on = false; NET.err = e && e.code === 'taken' ? 'That code is in use, try again.' : e && e.code === 'full' ? 'That party is full (' + PARTY_MAX + ' players max).' : 'Could not find a party with that code.'; } renderCoop(); }
async function leaveParty(quiet) { const p = NET.party; NET.party = null; NET.on = false; NET.code = ''; for (const a of [...NET.allies.values()]) dropAlly(a); setLeader(true);
  for (const e of [...G.enemies]) if (e.mirror) releaseEnemy(e); if (p) try { await p.leave(); } catch (e) { } if (!quiet) renderCoop(); }
function hostParty() { const A = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789'; let c = ''; for (let i = 0; i < 4; i++) c += A[Math.floor(Math.random() * A.length)]; joinParty(c, true); }
function joinAlly() { const L = [...NET.allies.values()].filter(a => a.pr && a.pr.m === 1); if (!L.length) return; const a = L[0]; togglePause(); placeAt(vec(a.pos.x + 1.5, a.pos.y + 1, a.pos.z + 1.5), a.yaw); }
/* ---------- every frame ---------- */
function myFlags() { let f = 0; if (P.air) f |= F_AIR; if (P.glide) f |= F_GLIDE; if (P.swim) f |= F_SWIM; if (P.ledge) { f |= F_LEDGE; if (P.ledge.ph === 2) f |= F_CLIMB; } if (P.state === 'dead') f |= F_DEAD; if (P.rollT > 0) f |= F_ROLL; if (P.state === 'dash' || P.state === 'lunge') f |= F_DASH;
  if (P.state === 'attack') f |= F_ATK; if (P.state === 'throw') f |= F_THROW; if (P.gr) f |= F_GR; if (P.state === 'ult') f |= F_ULT; if (P.slide > .3) f |= F_SLIDE; if (P.uwS && P.t - (P.stkT ?? -9) < .3) f |= F_STK; return f; }
function sampleAlly(a, rt) { const B = a.buf; if (!B.length) return null; const q = B[B.length - 1];
  if (rt >= q.t) { if (B.length < 2) return q; const p = B[B.length - 2], ex = Math.min(rt - q.t, 200) / Math.max(30, q.t - p.t); return { x: q.x + (q.x - p.x) * ex * .6, y: q.y, z: q.z + (q.z - p.z) * ex * .6, r: q.r }; }
  if (rt <= B[0].t) return B[0]; for (let i = B.length - 1; i > 0; i--) { const p = B[i - 1], n = B[i]; if (rt >= p.t) { const k = (rt - p.t) / Math.max(1, n.t - p.t); return { x: p.x + (n.x - p.x) * k, y: p.y + (n.y - p.y) * k, z: p.z + (n.z - p.z) * k, r: p.r + angDiff(p.r, n.r) * k }; } } return B[0]; }
function netTick(rdt) { if (!NET.on || !NET.party) return; const dt = Math.min(rdt, .05);
  if (P.state === 'attack' && P.atk && P.atk !== NET.lastAtk) { NET.lastAtk = P.atk; NET.ac++; }
  const here = allyList(); setLeader(!NET.me || here.every(a => NET.me < a.peer));
  if (!NET.leader) { const L = here.reduce((m, a) => !m || a.peer < m.peer ? a : m, null); if (L && L.pr.es && L.pr.es.n !== NET.lastEs) { NET.lastEs = L.pr.es.n; applySnapshot(L.pr.es); } }
  for (const a of NET.allies.values()) { const pr = a.pr; if (!pr) continue; const vis = pr.m === 1 && pr.w === myWorld() && !WARP.on; if (vis && !a.inWorld) { a.pos.copy(a.tpos); a.yaw = pr.y || 0; } a.inWorld = vis;
    if (pr.h) allyRig(a, pr.h === 'wizard' || pr.h === 'knight' ? pr.h : 'ninja'); a.rig.visible = vis; if (!vis) { a.rig.sync(); continue; }
    a.T.dead = !!((pr.f | 0) & F_DEAD); const S = sampleAlly(a, performance.now() - INTERP * 1000);
    if (S) { if (Math.hypot(S.x - a.pos.x, S.z - a.pos.z) > 10) a.pos.set(S.x, S.y, S.z); else { const k = 1 - Math.exp(-30 * dt); a.pos.x += (S.x - a.pos.x) * k; a.pos.z += (S.z - a.pos.z) * k; a.pos.y += (S.y - a.pos.y) * k; } a.yaw = turnTo(a.yaw, S.r, 24, dt); }
    else { const k = 1 - Math.exp(-12 * dt); a.pos.x += (a.tpos.x - a.pos.x) * k; a.pos.z += (a.tpos.z - a.pos.z) * k; a.pos.y += (a.tpos.y - a.pos.y) * k; a.yaw = turnTo(a.yaw, pr.y || 0, 14, dt); }
    poseAlly(a, dt); }
  NET.pubT -= rdt; if (NET.pubT > 0) return; NET.pubT = 1 / 12;
  const cut = G.t - 2.5; while (NET.ev.length && NET.ev[0].t < cut) NET.ev.shift();
  const st = { v: 1, ts: Math.round(performance.now()), sq: (NET.pubN = (NET.pubN | 0) + 1), h: P.cls, w: myWorld(), m: G.mode === 'play' || G.mode === 'dead' ? 1 : 0, p: [r2(P.pos.x), r2(P.pos.y), r2(P.pos.z)], y: r2(P.yaw + P.spin), pi: r2(P.pitch), b: r2(P.bank), sp: r1(P.spd),
    f: myFlags(), pv: NET.pvp ? 1 : 0, nm: NET.nick || '', k: P.atk ? P.atk.k : 0, ac: NET.ac, hp: Math.round(P.hp), q: questState(), ev: NET.ev.map(x => x.o), es: NET.leader && here.length ? snapshot() : 0 };
  NET.party.presence(st); renderParty(); }

/* ---------- UI: title and pause panels, HUD chip ---------- */
const coopEls = [];
function coopPanel(host) { const el = document.createElement('div'); el.className = 'coop'; host.appendChild(el); coopEls.push(el); return el; }
{ const t = $('bStart'); coopPanel(t.parentNode).id = 'coopT'; t.parentNode.insertBefore(coopEls[0], t.nextSibling);
  const pr = document.querySelector('#pause .ttl'); coopPanel(pr).id = 'coopP';
  const chip = document.createElement('div'); chip.id = 'party'; chip.className = 'hide'; $('hud').appendChild(chip); }
function renderCoop() { for (const el of coopEls) { el.textContent = ''; const h = document.createElement('h4'); h.textContent = 'Online co-op'; el.appendChild(h);
  const row = () => { const r = document.createElement('div'); r.className = 'r'; el.appendChild(r); return r; }, btn = (r, txt, fn, go) => { const b = document.createElement('button'); b.textContent = txt; if (go) b.className = 'go'; b.addEventListener('click', e => { e.preventDefault(); fn(); }); r.appendChild(b); return b; }, note = (r, t, cls) => { const s = document.createElement('span'); s.className = cls || 'note'; s.textContent = t; r.appendChild(s); return s; };
  if (!NET.room) { note(row(), NET.status === 'off' ? 'Online play could not load on this network.' : 'Connecting…'); continue; }
  if (NET.party) { const r = row(); note(r, 'Party', 'note'); note(r, NET.code, 'code'); const L = [...NET.allies.values()]; note(row(), (L.length ? 'With ' + L.map(a => a.name).join(', ') : 'Waiting for friends… share the code ' + NET.code) + ' · ' + (L.length + 1) + '/' + PARTY_MAX + ' players');
    const r2_ = row(); if (el.id === 'coopP' && L.some(a => a.pr && a.pr.m === 1)) btn(r2_, 'Go to ally', joinAlly, true); btn(r2_, NET.pvp ? 'PvP: on' : 'PvP: off', () => { NET.pvp = !NET.pvp; NET.score = {}; renderCoop(); }, NET.pvp); btn(r2_, 'Leave party', () => leaveParty());
    const r3 = row(); const url = location.href.split('#')[0] + '#party-' + NET.code; note(r3, url, 'note'); btn(r3, 'Copy link', () => { try { navigator.clipboard.writeText(url).then(() => { NET.err = 'Link copied'; renderCoop(); }).catch(() => { }); } catch (e) { } });
    if (NET.pvp) note(row(), 'PvP hits only land on friends who also switched PvP on.'); if (NET.err) note(row(), NET.err); continue; }
  const rn = row(); note(rn, 'Your name'); const ni = document.createElement('input'); ni.maxLength = 16; ni.value = NET.nick; ni.style.width = '140px'; ni.style.textTransform = 'none'; ni.style.letterSpacing = '0'; ni.setAttribute('aria-label', 'Your name'); ni.addEventListener('change', () => { NET.nick = ni.value.trim().slice(0, 16); try { localStorage.setItem('svNick', NET.nick); } catch (e) { } }); rn.appendChild(ni);
  const r = row(); btn(r, 'Host a party', hostParty, true); const inp = document.createElement('input'); inp.placeholder = 'CODE'; inp.maxLength = 6; inp.setAttribute('aria-label', 'Party code'); r.appendChild(inp); btn(r, 'Join', () => joinParty(inp.value));
  if (NET.err) note(row(), NET.err); } }
function renderParty() { const c = $('party'); if (!NET.on) { c.classList.add('hide'); return; } c.classList.remove('hide'); const L = [...NET.allies.values()].filter(a => a.pr);
  if (NET.pvp) { const t = 'PvP ' + NET.code + ' · You ' + (NET.score[NET.me] || 0) + L.map(a => ' · ' + a.name + ' ' + (NET.score[a.peer] || 0) + (a.pr.pv ? '' : ' (off)')).join(''); if (c.textContent !== t) c.textContent = t; return; }
  const txt = 'Party ' + NET.code + (L.length ? ' · ' + L.map(a => a.name + (a.pr.m === 1 ? ' ♥' + (a.pr.hp | 0) : ' (menu)')).join(' · ') : ' · waiting'); if (c.textContent !== txt) c.textContent = txt; }
/* PeerJS: the host relays everyone's state; this version uses its own room names so it never mixes with the original game */
function peerParty(name, asHost, opts) { return new Promise((res, rej) => { const hostId = 'shadowvalepc-' + name; let peer = null, isHost = false, hostConn = null, dead = false, sendT = null, settled = false; const conns = new Map(), peers = new Map(), hs = new Set(), errs = new Set(); let pres = {}, myId = '';
  const meObj = () => ({ peer: myId, isMe: true, presence: pres, updatedAt: Date.now() });
  const emit = (joined, left) => { const ch = { peers: [meObj(), ...peers.values()], joined, left }; for (const h of hs) try { h(ch); } catch (e) { } };
  const relay = (m, from) => { for (const c of conns.values()) if (c !== from && c.open) try { c.send(m); } catch (e) { } };
  const gone = new Set(); const onData = (from, m) => { if (!m || typeof m !== 'object') return; if (m.t === 'p' && typeof m.peer === 'string') { if (m.peer === myId || gone.has(m.peer)) return; const old = peers.get(m.peer); if (old && old.presence && m.pres && typeof m.pres.sq === 'number' && typeof old.presence.sq === 'number' && m.pres.sq <= old.presence.sq) return; const p = { peer: m.peer, isMe: false, presence: m.pres || {}, updatedAt: Date.now() }; peers.set(m.peer, p); if (isHost) relay(m, from); emit(old ? [] : [p], []); }
    else if (m.t === 'bye') { gone.add(m.peer); const o = peers.get(m.peer); if (o) { peers.delete(m.peer); if (isHost) relay(m, from); emit([], [o]); } } };
  const fail = e => { if (!settled) { settled = true; rej(e); } };
  const api = { name, presence(patch) { for (const k in patch) { if (patch[k] === null) delete pres[k]; else pres[k] = patch[k]; } if (!sendT) sendT = setTimeout(() => { sendT = null; const m = { t: 'p', peer: myId, pres }; if (isHost) relay(m, null); else if (hostConn && hostConn.open) try { hostConn.send(m); } catch (e) { } }, 30); return Promise.resolve(); },
    onPeers(h, err) { hs.add(h); if (err) errs.add(err); setTimeout(() => h({ peers: [meObj(), ...peers.values()], joined: [], left: [] }), 0); return () => { hs.delete(h); }; },
    leave() { dead = true; try { const m = { t: 'bye', peer: myId }; if (isHost) relay(m, null); else if (hostConn) hostConn.send(m); } catch (e) { } setTimeout(() => { try { peer.destroy(); } catch (e) { } }, 150); return Promise.resolve(); } };
  const lost = () => { if (dead) return; dead = true; for (const e of errs) try { e({ code: 'upstream_error' }); } catch (x) { } };
  const client = () => { peer = new window.Peer(undefined, opts); peer.on('open', id => { myId = id; hostConn = peer.connect(hostId, { reliable: false, serialization: 'json' }); const to = setTimeout(() => fail({ code: 'missing' }), 9000);
      hostConn.on('data', d => { if (d && d.t === 'full') { clearTimeout(to); fail({ code: 'full' }); dead = true; try { peer.destroy(); } catch (e) { } return; } if (!settled && d && d.t === 'p') { clearTimeout(to); settled = true; res(api); } onData(hostConn, d); }); hostConn.on('close', lost); hostConn.on('error', lost); });
    peer.on('error', e => { if (e && e.type === 'peer-unavailable') fail({ code: 'missing' }); else if (!settled) fail({ code: 'net' }); else lost(); }); };
  if (asHost) { peer = new window.Peer(hostId, opts); peer.on('open', id => { myId = id; isHost = true; settled = true; res(api); });
    peer.on('error', e => { if (e && e.type === 'unavailable-id') fail({ code: 'taken' }); else if (!settled) fail({ code: 'net' }); });
    peer.on('connection', c => { c.on('open', () => { if (conns.size >= PARTY_MAX - 1) { try { c.send({ t: 'full' }); } catch (e) { } setTimeout(() => { try { c.close(); } catch (e) { } }, 3000); return; } conns.set(c.peer, c); try { c.send({ t: 'p', peer: myId, pres }); for (const p of peers.values()) c.send({ t: 'p', peer: p.peer, pres: p.presence }); } catch (e) { } });
      c.on('data', d => { if (!conns.has(c.peer) || (d && d.peer && d.peer !== c.peer)) return; onData(c, d); }); c.on('close', () => { if (conns.get(c.peer) !== c) return; conns.delete(c.peer); onData(c, { t: 'bye', peer: c.peer }); }); }); }
  else client(); }); }
function peerLoad(urls, ok, bad) { const u = urls.shift(); if (!u) { bad(); return; } const s = document.createElement('script'); s.src = u; s.onload = () => window.Peer ? ok() : peerLoad(urls, ok, bad); s.onerror = () => peerLoad(urls, ok, bad); document.head.appendChild(s); }
{ try { NET.nick = localStorage.getItem('svNick') || ''; } catch (e) { } if (!NET.nick) NET.nick = 'Player ' + Math.floor(100 + Math.random() * 900);
  const go = () => { NET.room = true; NET.status = 'ready'; renderCoop(); const m = location.hash.match(/^#party-([A-Za-z0-9]{3,6})$/); if (m) joinParty(m[1]); };
  renderCoop(); if (window.Peer) go(); else peerLoad(['https://cdn.jsdelivr.net/npm/peerjs@1.5.4/dist/peerjs.min.js', 'https://unpkg.com/peerjs@1.5.4/dist/peerjs.min.js', 'https://cdnjs.cloudflare.com/ajax/libs/peerjs/1.5.4/peerjs.min.js'], go, () => { NET.status = 'off'; renderCoop(); }); }
