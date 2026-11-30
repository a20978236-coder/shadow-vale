
/* ================= audio ================= */
const AU = { ctx: null, out: null, mus: null, on: true, nb: null, step: 0, next: 0, wind: null };
function auInit() { if (AU.ctx) { AU.ctx.resume(); return; } try { AU.ctx = new (window.AudioContext || window.webkitAudioContext)(); } catch (e) { return; }
  const c = AU.ctx; AU.out = c.createGain(); AU.out.gain.value = AU.on ? .75 : 0; const comp = c.createDynamicsCompressor(); AU.out.connect(comp); comp.connect(c.destination);
  AU.mus = c.createGain(); AU.mus.gain.value = .26; AU.mus.connect(AU.out);
  const b = c.createBuffer(1, c.sampleRate, c.sampleRate), d = b.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; AU.nb = b;
  const s = c.createBufferSource(); s.buffer = b; s.loop = true; const f = c.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = 500; f.Q.value = .5; const g = c.createGain(); g.gain.value = 0; s.connect(f); f.connect(g); g.connect(AU.out); s.start(); AU.wind = { g, f }; }
function noise(dur, f0, f1, q, vol, type = 'bandpass', t0 = 0, dest) { const c = AU.ctx; if (!c || !AU.on) return; const t = c.currentTime + t0, s = c.createBufferSource(); s.buffer = AU.nb; s.loop = true; const f = c.createBiquadFilter(); f.type = type; f.Q.value = q; f.frequency.setValueAtTime(f0, t); f.frequency.exponentialRampToValueAtTime(f1, t + dur);
  const g = c.createGain(); g.gain.setValueAtTime(.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + Math.min(.03, dur * .2)); g.gain.exponentialRampToValueAtTime(.0001, t + dur); s.connect(f); f.connect(g); g.connect(dest || AU.out); s.start(t, Math.random() * .5); s.stop(t + dur + .05); }
function tone(type, f0, f1, dur, vol, t0 = 0, dest) { const c = AU.ctx; if (!c || !AU.on) return; const t = c.currentTime + t0, o = c.createOscillator(), g = c.createGain(); o.type = type; o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + dur);
  g.gain.setValueAtTime(.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + .008); g.gain.exponentialRampToValueAtTime(.0001, t + dur); o.connect(g); g.connect(dest || AU.out); o.start(t); o.stop(t + dur + .05); }
function drum(t0, v, hi) { if (hi) { noise(.08, 2200, 1800, 3, .25 * v, 'bandpass', t0, AU.mus); return; } tone('sine', 120, 42, .55, .95 * v, t0, AU.mus); noise(.07, 700, 300, 1, .35 * v, 'lowpass', t0, AU.mus); }
const SFX = { swing: () => noise(.2, 900, 4200, 1.3, .45), swing2: () => noise(.24, 600, 3400, 1.1, .5), spin: () => { noise(.42, 350, 3000, .9, .5); tone('sine', 300, 900, .35, .08); },
  hit: () => { tone('sine', 170, 45, .18, .75); noise(.09, 3000, 1200, .9, .35); }, heavy: () => { tone('sine', 120, 32, .32, .95); noise(.18, 1800, 300, .7, .45, 'lowpass'); },
  kill: () => { tone('triangle', 520, 70, .32, .28); noise(.55, 1600, 180, .6, .3, 'lowpass'); }, dash: () => noise(.24, 250, 1800, .8, .45), star: () => { tone('sine', 1700, 2700, .12, .12); noise(.14, 4200, 6500, 2, .18); },
  hurt: () => { tone('square', 150, 60, .2, .2); noise(.16, 900, 250, 1, .3); }, ult: () => { tone('sine', 95, 28, 1.3, .95); noise(1.1, 200, 5200, .5, .35); }, pick: () => { tone('sine', 880, 1320, .18, .22); tone('sine', 1320, 1760, .2, .14, .08); },
  thud: () => tone('sine', 110, 40, .4, .8), zap: () => { tone('sawtooth', 700, 1900, .13, .09); noise(.12, 3200, 5200, 2, .14); }, charge: () => tone('sine', 300, 900, .25, .12),
  nova: () => { tone('sine', 220, 55, .5, .6); noise(.5, 500, 4200, .7, .35); }, blink: () => { tone('sine', 600, 1800, .16, .18); tone('sine', 1200, 2600, .14, .1, .05); },
  fire: () => { noise(.35, 300, 1300, .8, .35, 'lowpass'); tone('sawtooth', 170, 90, .3, .07); }, boom: () => { tone('sine', 90, 30, .5, .85); noise(.5, 1300, 150, .6, .5, 'lowpass'); },
  hook: () => { noise(.18, 2500, 800, 2, .3); tone('triangle', 900, 400, .15, .12); }, zip: () => noise(.5, 400, 2400, .8, .3), cape: () => noise(.3, 300, 900, .7, .35, 'lowpass'), jump: () => noise(.12, 500, 1200, 1, .2),
  counter: () => { tone('triangle', 1500, 1400, .3, .2); tone('sine', 2900, 2800, .25, .12); noise(.15, 4000, 2000, 1.5, .3); },
  step: (v, hard) => noise(.075, hard ? 2600 : 1100, hard ? 1400 : 420, hard ? 2.2 : 1.2, .08 + .1 * v), land: v => { tone('sine', 95, 45, .16, .35 * v); noise(.14, 900, 250, 1, .28 * v, 'lowpass'); },
  cleanse: () => { [523, 659, 784, 1047].forEach((f, i) => tone('sine', f, f, 1.2, .18, i * .12)); }, wave: () => { drum(0, 1); drum(.22, .8); drum(.5, 1.1); } };
const SCALE = [293.66, 311.13, 392, 440, 466.16, 587.33, 622.25, 783.99];
function pluck(t0, f) { const c = AU.ctx; if (!c || !AU.on) return; const t = c.currentTime + t0, o = c.createOscillator(), fl = c.createBiquadFilter(), g = c.createGain(); o.type = 'sawtooth'; o.frequency.value = f; fl.type = 'lowpass'; fl.frequency.setValueAtTime(f * 6, t); fl.frequency.exponentialRampToValueAtTime(f * 1.2, t + .4);
  g.gain.setValueAtTime(.0001, t); g.gain.exponentialRampToValueAtTime(.14, t + .005); g.gain.exponentialRampToValueAtTime(.0001, t + 1.3); o.connect(fl); fl.connect(g); g.connect(AU.mus); o.start(t); o.stop(t + 1.4); }
function music() { const c = AU.ctx; if (!c || !AU.on || G.mode !== 'play') return; const spb = 60 / 80 / 4, fight = G.enemies.some(e => !e.dead && e.aggro); if (AU.next < c.currentTime) AU.next = c.currentTime + .05;
  while (AU.next < c.currentTime + .25) { const s = AU.step % 32, t = AU.next - c.currentTime; if (fight) { if ([0, 10, 16, 22, 26, 29].includes(s)) drum(t, s % 16 === 0 ? 1 : .7); if (s % 8 === 4) drum(t, .6, true); } else if (s === 0) drum(t, .35);
    if (Math.random() < ([0, 3, 6, 8, 11, 14].includes(s % 16) ? (fight ? .4 : .28) : .04)) pluck(t, SCALE[Math.floor(Math.random() * SCALE.length)]); AU.next += spb; AU.step++; } }

/* ================= game state + heroes ================= */
const G = { mode: 'title', t: 0, playT: 0, kills: 0, combo: 0, comboT: 0, enemies: [], timeScale: 1, hitStop: 0, shake: 0, ult: 0, ultActive: false, boss: null, deadT: 0, phase: 0, view: '3p', checkpoint: vec(FOUNT.x, FOUNT.y, FOUNT.z + 7), won: false, slowT: 0 };
const P = { cls: 'ninja', rig: HERO.ninja, pos: vec(0, 0, 0), vel: vec(), yaw: 0, spin: 0, pitch: 0, state: 'free', hp: 100, inv: 0, atk: null, step: 0, gap: 0, dashCd: 0, dashMax: .55, stars: 3, starT: 0, phase: 0, t: 0, hurtT: 0, dash: null, throwT: 0, ghostT: 0, ult: null,
  air: false, glide: false, dive: false, gspd: 0, gr: null, plunge: false, lunge: null, airT: 0, spd: 0, head: 0, turnW: 0, accL: 0, skid: 0, bank: 0, landT: 0, landDur: .2, landAmt: 0, rollT: 0, jumpT: 0, vault: null, gs: 0, gp: 0, pull: 0, lastSgn: 1, glideArm: false, blink: 0, ledge: null, swim: false, slide: 0, look: 0, fat: 0, hipIK: 0, ikL: 0, ikR: 0, scr: false };

/* ================= enemies + camps ================= */
const ET = { grunt: { hp: 3, spd: 3.4, scale: 1, range: 1.9, half: .95, wind: .62, dmg: 11, rim: 0xd8182e, score: 100 }, thrower: { hp: 2, spd: 3.1, scale: .94, range: 15, half: 0, wind: .75, dmg: 10, rim: 0xa040ff, score: 150 },
  brute: { hp: 9, spd: 2.4, scale: 1.38, range: 2.3, half: Math.PI, wind: .95, dmg: 22, rim: 0xff6a1a, score: 300 }, boss: { hp: 48, spd: 3.6, scale: 2.05, range: 3.2, half: 1.1, wind: .65, dmg: 20, rim: 0xff1f4a, score: 3000 } };
const eyeOff = [[.023 + .052, 1.452, .146], [.023 - .052, 1.452, .146]].map(e => vec(e[0] - HEADP[0], e[1] - HEADP[1], e[2] - HEADP[2]));
const wizEye = CH.wizard.eyes.map(e => vec(e[0] - WHEAD[0], e[1] - WHEAD[1], e[2] - WHEAD[2]));
const warnTex = canvasTex(64, 64, (g) => { g.strokeStyle = '#fff'; g.lineWidth = 5; g.lineJoin = 'round'; g.beginPath(); g.moveTo(38, 4); g.lineTo(22, 30); g.lineTo(34, 32); g.lineTo(24, 60); g.lineTo(46, 26); g.lineTo(33, 25); g.closePath(); g.fillStyle = '#fff'; g.fill(); }, { srgb: false });
const whiteTex = canvasTex(4, 4, (g) => { g.fillStyle = '#fff'; g.fillRect(0, 0, 4, 4); }, { srgb: false });
const OVL = { warn: new QuadBatch(24, warnTex, false, true, 'warn'), bars: new QuadBatch(64, whiteTex, false, true, 'bars') };
function makeEnemy(lod, cls = 'ninja') {
  const mat = rimMat({ color: 0x3b3546, roughness: .5, metalness: .3, emissive: 0x120206 }, 0xd8182e); const rig = new Rig(cls, lod, mat, 0); rig.visible = false; rig.sync();
  let kat; if (cls === 'ninja') { kat = katana(0xff2a3a); rig.b.handR.n.addChild(kat); } else { kat = sprite('flare', 0xa040ff, .55, { node: rig.b.hand.n, op: .4, visible: false }); }
  const eyes = (cls === 'ninja' ? eyeOff : wizEye).map(o => sprite('flare', 0xff3040, .11, { node: rig.b.head.n, off: o, visible: false }));
  return { rig, mat, kat, eyes, tele: makeTele(), lod, cls, used: false, pos: vec(), vel: vec(), knock: vec(), y: 0, warn: false }; }
const pool = []; for (let i = 0; i < 10; i++) pool.push(makeEnemy(1)); const wizPool = []; for (let i = 0; i < 4; i++) wizPool.push(makeEnemy(1, 'wizard')); const bossE = makeEnemy(0);
function katGlow(e, op, col) { if (e.cls === 'ninja') { setOpacity(e.kat.ud.gm, op); if (col !== undefined) { e.kat.ud.gm.emissive = colHex(col); e.kat.ud.gm.update(); e.kat.ud.blM.emissive = colHex(col); e.kat.ud.blM.update(); } } else { e.kat.op = op; if (col !== undefined) setSprCol(e.kat, col); } }
const CAMPS = [...SHRINES.map(s => ({ x: s.x, z: s.z, comp: ['grunt', 'grunt', 'grunt', 'thrower', 'brute', 'grunt'], shrine: s, respawn: 0 })), ...RUINS.map(r => ({ x: r.x, z: r.z, comp: ['grunt', 'grunt', 'thrower', 'grunt'], respawn: 110 })),
  { x: CASTLE.x, z: CASTLE.z + 13, comp: ['boss', 'grunt', 'thrower', 'grunt', 'brute'], boss: true, respawn: 0 }];
for (const c of CAMPS) { c.alive = c.comp.length; c.active = false; c.cleared = false; c.rt = 0; c.list = []; }
function diffK() { return 1 + .16 * SHRINES.filter(s => s.state === 'pure').length; }
function spawnEnemy(type, camp, i) {
  const d = ET[type], e = type === 'boss' ? bossE : (type === 'thrower' ? wizPool : pool).find(x => !x.used); if (!e || e.used) return null;
  e.used = true; e.scr = null; e.pre = null; e.elite = null; e.nid = NET.eidBase + (++NET.eid); e.mirror = false; e.net = null; e.tg = null; e.tgUntil = 0; e.rk = false; e.hitMe = -9; e.anim = null; e.flinch = 0; e.rag = null; e.type = type; e.def = d; e.camp = camp; const k = diffK(); e.max = Math.round(d.hp * (type === 'boss' ? 1 : k)); e.hp = e.max; e.dmg = d.dmg * (1 + .06 * (k - 1) / .16); e.spd = d.spd;
  const a = i / camp.comp.length * TAU + rnd(-.3, .3), r = type === 'boss' ? 0 : rnd(4, 8); e.pos.set(camp.x + Math.sin(a) * r, 0, camp.z + Math.cos(a) * r); e.home = vec(camp.x, 0, camp.z);
  e.y = surfaceAt(e.pos.x, e.pos.z, terrainH(e.pos.x, e.pos.z) + .5, false); e.pos.y = e.y;
  e.yaw = rnd(0, TAU); e.state = 'spawn'; e.t = 0; e.cool = rnd(.5, 1.4); e.dead = false; e.deadT = 0; e.flash = 0; e.knock.set(0, 0, 0); e.vel.set(0, 0, 0); e.phase = rnd(0, 9); e.ph0 = rnd(0, 9); e.swings = 0; e.summoned = 0; e.leapCd = 3; e.aggro = false; e.warn = false; e.wander = vec(e.pos.x, 0, e.pos.z); e.wt = 0;
  e.rig.s = d.scale; e.rig.visible = true; e.rig.pos.set(e.pos.x, e.y, e.pos.z); e.rig.reset();
  e.mat.U.set('uRim', hexLin(REALM && type !== 'boss' ? REALM.def.rim : d.rim).map(v => v * (type === 'boss' ? .9 : .6))); e.mat.U.set('uDis', 1); e.mat.U.set('uFlash', [0, 0, 0]);
  for (const s of e.eyes) { setSprCol(s, type === 'thrower' ? 0xc070ff : type === 'brute' ? 0xff8a3a : 0xff3040); s.visible = true; } katGlow(e, .3, d.rim); if (e.cls !== 'ninja') e.kat.visible = true;
  puff(vec(e.pos.x, e.y + .6, e.pos.z), 10, [.08, .05, .1], 1.2 * d.scale); G.enemies.push(e); camp.list.push(e);
  if (type === 'boss') { G.boss = e; $('boss').classList.remove('hide'); } spawnHook(e, type, camp); return e; }
function releaseEnemy(e) { e.used = false; e.rig.visible = false; e.rig.sync(); e.tele.visible = false; e.warn = false; for (const s of e.eyes) s.visible = false; if (e.cls !== 'ninja') e.kat.visible = false;
  const i = G.enemies.indexOf(e); if (i >= 0) G.enemies.splice(i, 1); const L = e.camp.list, j = L.indexOf(e); if (j >= 0) L.splice(j, 1); if (e === G.boss) { G.boss = null; $('boss').classList.add('hide'); } }
function campAvailable(c) { if (c.cleared) return false; if (c.need) return c.need(); if (c.boss && G.phase < 1) return false; return true; }
function updateCamps(dt) {
  for (const c of CAMPS) {
    if (c.cleared && c.respawn && !c.active) { c.rt -= dt; if (c.rt <= 0 && Math.hypot(P.pos.x - c.x, P.pos.z - c.z) > 70) { c.cleared = false; c.alive = c.comp.length; } }
    const d = nearestPlayerDist(c.x, c.z);
    if (!c.active && campAvailable(c) && d < (c.ar || (c.boss ? 38 : 56))) { c.active = true; const comp = c.comp.slice(c.comp.length - c.alive); comp.forEach((t, i) => spawnEnemy(t, c, i));
      if (c.boss) { banner('将', 'The Shōgun rises in Duskhold'); SFX.wave(); } }
    else if (c.active && d > 100) { for (const e of [...c.list]) releaseEnemy(e); c.active = false; } } }
function onCampKill(e) { const c = e.camp; c.alive = Math.max(0, c.alive - 1); if (c.alive === 0 && !c.cleared) { c.cleared = true; c.active = false; c.rt = c.respawn;
  if (c.shrine) { c.shrine.ready = true; floatText('The shrine weakens. Touch the crystal.', vec(c.x, c.shrine.h + 5, c.z), true, '#7fe6ff'); banner('浄', 'Shrine guardians defeated · touch the crystal'); } } }
function setState(e, s) { if (e.mirror && NET.on) { if (s === 'stagger' || s === 'recover') netEv({ k: 'st', id: e.nid, s: s === 'stagger' ? 1 : 0, v: .9 }); return; } e.state = s; e.t = 0; }
function hurtEnemy(e, dmg, from, kb, stagger, big, remote) { if (e.mirror && NET.on) { netHit(e, dmg, from, kb, stagger, big); return; }
  if (e.dead || e.state === 'spawn') return; if (e.pre) dmg = e.pre(e, dmg, from, kb, big); e.hp -= dmg; e.flash = 1; e.flinch = 1; e.aggro = true; const dx = e.pos.x - from.x, dz = e.pos.z - from.z, l = Math.hypot(dx, dz) || 1;
  const kbm = e.type === 'boss' ? .15 : e.type === 'brute' ? .45 : 1; e.knock.set(dx / l * kb * kbm, 0, dz / l * kb * kbm);
  const hp = vec(e.pos.x, e.y + 1.1 * e.def.scale, e.pos.z); burst(hp, big ? 22 : 12, [.75, .95, 1], big ? 9 : 6, big ? .55 : .4); burst(hp, 6, [1, .25, .2], 5, .3, .35);
  if (!remote) { G.combo++; G.comboT = 2.8; addUlt(2.5); comboPop(); G.hitStop = Math.max(G.hitStop, big ? .09 : .045); G.shake = Math.max(G.shake, big ? .3 : .14); (big ? SFX.heavy : SFX.hit)(); } else SFX.hit();
  if (e.hp <= 0) { e.rk = !!remote; killEnemy(e); return; }
  if (stagger && (e.type === 'grunt' || e.type === 'thrower' || (e.type === 'brute' && big))) { setState(e, 'stagger'); e.stag = big ? .5 : .3; e.tele.visible = false; e.warn = false; } }
function killEnemy(e) { e.dead = true; e.deadT = 0; e.tele.visible = false; e.warn = false; G.kills++; for (const s of e.eyes) s.visible = false;
  if (!e.rk) addUlt(e.type === 'boss' ? 60 : e.type === 'brute' ? 14 : 8); SFX.kill(); const p = vec(e.pos.x, e.y + .9, e.pos.z);
  puff(p, e.type === 'boss' ? 40 : 16, [.06, .04, .08], 1.4 * e.def.scale, 1.4); for (let i = 0; i < (e.type === 'boss' ? 60 : 16); i++) glows.emit(e.pos.x + rnd(-.4, .4), e.y + rnd(.3, 1.8) * e.def.scale, e.pos.z + rnd(-.4, .4), rnd(-1, 1), rnd(1, 3), rnd(-1, 1), rnd(.8, 1.6), .18, .04, 1, .25, .15, -.6, 1);
  spawnDecal(vec(e.pos.x, e.y, e.pos.z), 1.3 * e.def.scale); if (Math.random() < (e.type === 'brute' ? .45 : .16)) spawnOrb(vec(e.pos.x, e.y, e.pos.z)); onCampKill(e);
  if (e.type === 'boss') { G.shake = .7; spawnRing(vec(e.pos.x, e.y, e.pos.z), 9, 0xff4060, .9); setTimeout(victory, 2200); } }
function hurtPlayer(dmg, from) { if (P.cls === 'knight') dmg *= .8; if (from) { const hx = P.pos.x - from.x, hz = P.pos.z - from.z, hl = Math.hypot(hx, hz) || 1; P.lastHitX = hx / hl * 3.2; P.lastHitZ = hz / hl * 3.2; }
  if ((P.state === 'dash' || (P.dodgeT > 0 && P.inv > 0)) && P.state !== 'dead') perfectDodge(from); if (P.inv > 0 || P.state === 'dead' || P.state === 'ult' || P.state === 'dash' || P.state === 'counter') return false;
  P.hp -= dmg; P.inv = .75; P.blink = .75; P.hurtT = .3; G.combo = 0; comboPop(); G.shake = Math.max(G.shake, .35); SFX.hurt(); $('hurt').animate([{ opacity: .9 }, { opacity: 0 }], { duration: 450, easing: 'ease-out' });
  burst(vec(P.pos.x, P.pos.y + 1.2, P.pos.z), 12, [1, .2, .15], 5, .35); if (P.glide) { P.glide = false; P.dive = false; } if (P.hp <= 0) { P.hp = 0; playerDie(); } return true; }
function perfectDodge(from) { if (!from || G.t < (P.pdCd || 0) || P.state === 'dead') return; P.pdCd = G.t + 1.5; G.slowT = .55; addUlt(12);
  floatText('Perfect dodge', vec(P.pos.x, P.pos.y + 2.4, P.pos.z), true, '#bff6ff'); spawnGhost(HCOL); flashLight(P.pos, HCOL, 16); SFX.blink(); }

/* projectiles */
const STAR_G = (() => { const g = { p: [], n: [], u: [], i: [] }, pts = []; for (let i = 0; i < 8; i++) { const a = i / 8 * TAU, r = i % 2 ? .05 : .17; pts.push([Math.sin(a) * r, Math.cos(a) * r]); }
  for (const [y, ny] of [[.009, 1], [-.009, -1]]) { const c0 = g.p.length / 3; g.p.push(0, y, 0); g.n.push(0, ny, 0); g.u.push(0, 0); for (const [x, z] of pts) { g.p.push(x, y, z); g.n.push(0, ny, 0); g.u.push(0, 0); } for (let k = 0; k < 8; k++) { const a = c0 + 1 + k, b = c0 + 1 + (k + 1) % 8; ny > 0 ? g.i.push(c0, b, a) : g.i.push(c0, a, b); } } return gmesh(g); })();
const starMat = std({ color: 0xcfd6e6, metalness: .9, roughness: .25, emissive: 0x3a7fa0 });
const PCOL = { star: [.4, .85, 1], bolt: [.72, .58, 1], fire: [1, .5, .15], orb: [.85, .2, 1] }, PHEX = { bolt: 0xb58cff, fire: 0xff8a3a, orb: 0xc030ff };
const shots = [];
function shotMesh(kind) { if (kind === 'star') { const e = draw(STAR_G, starMat, { parent: app.root, cast: false }); return { e, set(p, ry) { e.setPosition(p.x, p.y, p.z); e.setEulerAngles(0, ry * pc.math.RAD_TO_DEG, 0); }, show(v) { e.enabled = v; } }; }
  const a = sprite('flare', PHEX[kind], kind === 'fire' ? 1.15 : kind === 'orb' ? .8 : .62), c = sprite('dot', 0xffffff, kind === 'fire' ? .5 : .26);
  return { set(p) { a.pos.copy(p); c.pos.copy(p); }, show(v) { a.visible = c.visible = v; } }; }
function shoot(kind, pos, dir, spd, target) { let s = shots.find(x => !x.on && x.kind === kind); if (!s) { s = { kind, mesh: shotMesh(kind), on: false, pos: vec(), vel: vec(), ry: 0 }; shots.push(s); }
  s.on = true; s.hit = false; s.mesh.show(true); s.pos.copy(pos); s.vel.copy(dir).multiplyScalar(spd); s.spd = spd; s.target = target || null; s.life = kind === 'fire' ? 1.3 : 1.6; s.ry = Math.atan2(dir.x, dir.z); s.mesh.set(pos, s.ry); s.vis = false; if (kind !== 'orb') netShot(kind, pos, dir, spd); return s; }
function explode(p) { spawnRing(p, 2.7, 0xff8a3a, .45); burst(vec(p.x, p.y + .3, p.z), 26, [1, .55, .2], 9, .5); puff(p, 10, [.16, .1, .1], 1.2, .8); spawnDecal(p, 1.3); G.shake = Math.max(G.shake, .3); SFX.boom();
  for (const e of G.enemies) { if (e.dead || e.state === 'spawn') continue; if (Math.hypot(e.pos.x - p.x, e.pos.z - p.z) < 2.6 + .4 * e.def.scale && Math.abs(e.y - p.y) < 3) hurtEnemy(e, 3, p, 6, true, true); } if (!NET.mute) pvpArea(p, 2.8, 22); }
const tmpV = vec(), tmpV2 = vec();
function updateShots(dt) { for (const s of shots) { if (!s.on) continue; s.life -= dt;
  if (s.kind === 'bolt' && s.target && !s.target.dead) { const t = s.target; tmpV.set(t.pos.x - s.pos.x, t.y + 1.05 * t.def.scale - s.pos.y, t.pos.z - s.pos.z).normalize().multiplyScalar(s.spd); s.vel.lerp(tmpV, 1 - Math.exp(-8 * dt)); }
  s.pos.addScaledVector(s.vel, dt); if (s.kind === 'star') s.ry += dt * 28; s.mesh.set(s.pos, s.ry); const c = PCOL[s.kind];
  glows.emit(s.pos.x, s.pos.y, s.pos.z, rnd(-.3, .3), rnd(-.3, .3), rnd(-.3, .3), s.kind === 'fire' ? .35 : .2, s.kind === 'fire' ? .42 : .18, .02, c[0], c[1], c[2]);
  const hitWorld = solidAt(s.pos.x, s.pos.y, s.pos.z);
  if (s.vis) { if (hitWorld) s.life = 0; if (s.life <= 0) { s.on = false; s.mesh.show(false); s.vis = false; } continue; }
  if (s.kind !== 'orb') { for (const e of G.enemies) { if (e.dead || e.state === 'spawn') continue; const r = .6 * e.def.scale; if (Math.hypot(e.pos.x - s.pos.x, e.pos.z - s.pos.z) < r && s.pos.y > e.y - .3 && s.pos.y < e.y + 2.3 * e.def.scale) { if (s.kind === 'fire') explode(s.pos); else hurtEnemy(e, 1, P.pos, s.kind === 'bolt' ? 2.5 : 3.5, true, false); s.life = 0; s.hit = true; break; } }
    if (!s.hit) pvpShot(s); if (!s.hit && REALM) trialShot(s); if (s.kind === 'fire' && !s.hit && (s.life <= 0 || hitWorld)) { s.hit = true; s.life = 0; explode(s.pos); } }
  else orbHits(s);
  if (hitWorld && s.kind !== 'fire') s.life = 0;
  if (s.life <= 0) { s.on = false; s.mesh.show(false); } } }
const orbs = []; const orbMat = std({ color: 0x103a30, emissive: 0x5affc8, ei: 1.6 }), ORB_M = gmesh(G_sphere(.17, 10, 8));
function spawnOrb(p) { let o = orbs.find(x => !x.on); if (!o) { o = { e: draw(ORB_M, orbMat, { parent: app.root }), on: false, pos: vec() }; orbs.push(o); } o.on = true; o.e.enabled = true; o.pos.copy(p); o.t = 0; }
function updateOrbs(dt) { for (const o of orbs) { if (!o.on) continue; o.t += dt; o.e.setPosition(o.pos.x, o.pos.y + .7 + Math.sin(o.t * 3) * .12, o.pos.z); o.e.setEulerAngles(0, o.t * 115, 0); if (Math.random() < .3) glows.emit(o.pos.x + rnd(-.2, .2), o.pos.y + .5, o.pos.z + rnd(-.2, .2), 0, rnd(.4, 1), 0, .7, .2, .05, .3, 1, .7);
  if (Math.hypot(P.pos.x - o.pos.x, P.pos.z - o.pos.z) < 1.4 && Math.abs(P.pos.y - o.pos.y) < 2.5 && P.state !== 'dead') { P.hp = Math.min(100, P.hp + 18); SFX.pick(); floatText('+18', vec(P.pos.x, P.pos.y + 2.2, P.pos.z), false, '#7dffd0'); o.on = false; o.e.enabled = false; }
  if (o.t > 20) { o.on = false; o.e.enabled = false; } } }
const meteors = [];
function getMeteor() { let m = meteors.find(x => !x.on); if (!m) { m = { s: sprite('flare', 0xff8a3a, 1.8, { visible: false }), from: vec(), to: vec(), t: 0, on: false }; meteors.push(m); } return m; }

/* ================= HUD helpers ================= */
const floats = []; for (let i = 0; i < 10; i++) { const el = document.createElement('div'); el.style.opacity = 0; $('floats').appendChild(el); floats.push({ el, pos: vec(), t: 9, life: 1 }); }
function floatText(txt, pos, big, color) { const f = floats.reduce((a, b) => a.t > b.t ? a : b); f.el.textContent = txt; f.el.style.fontSize = big ? '24px' : '21px'; f.el.style.color = color || ''; f.pos.copy(pos); f.t = 0; f.life = big ? 2.4 : 1; }
const _pj = new pc.Vec3(), _pj2 = new pc.Vec3();
function project(p) { const cp = camera.position; if ((p.x - cp.x) * camFwdV.x + (p.y - cp.y) * camFwdV.y + (p.z - cp.z) * camFwdV.z < .1) return null; _pj.set(p.x, p.y, p.z); camE.camera.worldToScreen(_pj, _pj2); return [_pj2.x, _pj2.y]; }
function updateFloats(dt) { for (const f of floats) { if (f.t >= f.life) { if (f.el.style.opacity !== '0') f.el.style.opacity = 0; continue; } f.t += dt; tmpV.copy(f.pos); tmpV.y += f.t * 1.1; const s = project(tmpV);
  if (!s) { f.el.style.opacity = 0; continue; } f.el.style.transform = `translate(${s[0]}px,${s[1]}px) translate(-50%,-50%)`; f.el.style.opacity = Math.min(1, (1 - f.t / f.life) * 2.5); } }
function addUlt(n) { if (!G.ultActive) G.ult = Math.min(100, G.ult + n); }
let lastCombo = -1; function comboPop() { const on = G.combo >= 2; $('combo').classList.toggle('on', on); if (on && G.combo !== lastCombo) { $('comboN').textContent = G.combo; $('comboN').animate([{ transform: 'scale(1.35)' }, { transform: 'scale(1)' }], { duration: 160 }); } lastCombo = G.combo; }
function banner(k, t) { $('banK').textContent = k; $('banT').textContent = t; const bn = $('banner'); bn.classList.remove('show'); void bn.offsetWidth; bn.classList.add('show'); }
function objective() { if (REALM) return trialObjective(); const n = SHRINES.filter(s => s.state === 'pure').length; if (G.won) return 'The vale is free · <b>explore</b>'; if (G.phase >= 1) return 'Storm <b>Duskhold Keep</b> and defeat the Shōgun'; const r = SHRINES.find(s => s.ready && s.state === 'corrupt'); if (r) return `Touch the crystal at <b>${r.name}</b>`; return `Cleanse the shadow shrines <b>${n}/4</b>`; }
const hud = {};
function setHud() { const hp = P.hp / 100; if (hud.hp !== hp) { $('hpF').style.transform = `scaleX(${hp})`; $('hpG').style.transform = `scaleX(${hp})`; hud.hp = hp; }
  const ul = G.ult / 100; if (hud.ul !== ul) { $('ulF').style.transform = `scaleX(${ul})`; $('ulBar').classList.toggle('full', ul >= 1); $('bUlt').classList.toggle('ready', ul >= 1); const s = $('bUlt').querySelector('s'); s && s.style.setProperty('--cd', 1 - ul); hud.ul = ul; }
  const dc = clamp(P.dashCd / (P.dashMax || .55), 0, 1); if (hud.dc !== dc) { const s = $('bCounter').querySelector('s'); s && s.style.setProperty('--cd', dc); hud.dc = dc; }
  if (hud.st !== P.stars) { const pp = $('pips'); pp && [...pp.children].forEach((u, i) => u.classList.toggle('f', i < P.stars)); hud.st = P.stars; }
  const s2 = $('bStar').querySelector('s'); s2 && s2.style.setProperty('--cd', P.stars ? 0 : 1 - P.starT / 1.3);
  if (G.boss) { const b = Math.max(0, G.boss.hp / G.boss.max); if (hud.boss !== b) { $('bossF').style.transform = `scaleX(${b})`; hud.boss = b; } }
  const obj = objective(); if (hud.obj !== obj) { $('obj').innerHTML = obj; hud.obj = obj; }
  const warnNear = G.enemies.some(e => e.warn && e.warnType === 'c' && Math.hypot(e.pos.x - P.pos.x, e.pos.z - P.pos.z) < 7.5); if (hud.warn !== warnNear) { $('bCounter').classList.toggle('warn', warnNear); $('bCounter').innerHTML = (warnNear ? '<b>返</b><i>Counter</i>' : LAB[P.cls].evade) + '<s></s>'; hud.warn = warnNear; hud.dc = -1; }
  const jl = P.gr ? '<b>昇</b><i>Boost</i>' : P.air ? (G.uw ? '<b>泳</b><i>Swim</i>' : P.glide ? '<b>落</b><i>Drop</i>' : P.state !== 'dash' && airJumpsLeft() ? '<b>跳</b><i>Jump</i>' : '<b>翔</b><i>Glide</i>') : '<b>跳</b><i>Jump</i>'; if (hud.jl !== jl) { $('bJump').innerHTML = jl; hud.jl = jl; }
  const al = P.glide ? '<b>降</b><i>Dive</i>' : P.air ? '<b>墜</b><i>Plunge</i>' : LAB[P.cls].atk; if (hud.al !== al) { $('bAtk').innerHTML = al; hud.al = al; }
  const hk = !!gpTarget; if (hud.hk !== hk) { $('bHook').classList.toggle('ready', hk); $('bHook').classList.toggle('dim', !hk); hud.hk = hk; } }
/* compass */
const CMP = []; const cmpEl = $('compass'), CMPDIAL = { el: null, last: '' };
{ const tl = $('topL'), ic = document.createElement('div'); ic.className = 'icons';
  ic.innerHTML = '<i><svg viewBox="0 0 16 16"><path d="M8 .5 9.6 6.4 15.5 8 9.6 9.6 8 15.5 6.4 9.6.5 8 6.4 6.4Z" fill="#f4f6ff"/></svg></i><i><svg viewBox="0 0 16 16"><path d="M8 1 14 3.5V8c0 3.4-2.6 5.8-6 7-3.4-1.2-6-3.6-6-7V3.5Z" fill="none" stroke="#f4f6ff" stroke-width="1.5"/><path d="M8 4.2 8.9 7.1 11.8 8 8.9 8.9 8 11.8 7.1 8.9 4.2 8 7.1 7.1Z" fill="#f4f6ff"/></svg></i>';
  tl.insertBefore(ic, tl.firstChild); $('hud').appendChild(cmpEl); const dial = document.createElement('div'); dial.className = 'dial'; cmpEl.insertBefore(dial, cmpEl.firstChild); const cone = document.createElement('div'); cone.className = 'cone'; cmpEl.appendChild(cone); CMPDIAL.el = dial;
  for (const id of ['bStar', 'bUlt', 'bCounter']) $(id).classList.add('dia'); }
function cmpAdd(html, cls, bearing, getB) { const el = document.createElement('span'); el.className = cls; el.innerHTML = html; cmpEl.appendChild(el); CMP.push({ el, bearing, getB }); }
[['N', Math.PI], ['E', Math.PI / 2], ['S', 0], ['W', -Math.PI / 2]].forEach(([l, b]) => cmpAdd(l, 'card', b));
[['NE', 3 * Math.PI / 4], ['SE', Math.PI / 4], ['SW', -Math.PI / 4], ['NW', -3 * Math.PI / 4]].forEach(([l, b]) => cmpAdd(l, 'minor', b));
for (const s of SHRINES) { cmpAdd('<i></i>', 'mk', 0, () => s); s.cmp = CMP[CMP.length - 1]; }
cmpAdd('<i style="border-radius:50%;transform:none"></i>', 'mk', 0, () => CASTLE); const castleMk = CMP[CMP.length - 1];
function updateCompass() { for (const m of CMP) { if (m.hide && m.hide()) { m.el.style.display = 'none'; continue; } let b = m.bearing; if (m.getB) { const o = m.getB(); b = Math.atan2(o.x - P.pos.x, o.z - P.pos.z); }
    const rel = angDiff(cam.yaw, b), r = m.el.className === 'mk' ? 24 : 33; m.el.style.display = ''; m.el.style.transform = `translate(calc(-50% + ${(-Math.sin(rel) * r).toFixed(1)}px),calc(-50% + ${(-Math.cos(rel) * r).toFixed(1)}px))`; }
  if (CMPDIAL.el) { const t = `rotate(${(-angDiff(cam.yaw, Math.PI) * 57.2958).toFixed(1)}deg)`; if (t !== CMPDIAL.last) { CMPDIAL.last = t; CMPDIAL.el.style.transform = t; } }
  for (const s of SHRINES) { const i = s.cmp.el.firstChild; const c = s.state === 'pure' ? '#7fe6ff' : s.ready ? '#ffd27a' : '#ff4a5a'; i.style.background = c; i.style.borderColor = c; }
  const ci = castleMk.el.firstChild; ci.style.background = G.phase >= 1 && !G.won ? '#ff4a5a' : '#888'; ci.style.borderColor = ci.style.background; }

/* ================= input ================= */
const input = { mx: 0, my: 0, slash: false, held: false, jump: false, hook: false, counter: false, star: false, ult: false }; const keys = {};
const joy = { id: null, ox: 0, oy: 0 }, look = { id: null, x: 0, y: 0 }; const joyEl = $('joy'), knob = $('knob'), zone = $('joyZone'), lz = $('lookZone');
const cam = { yaw: Math.PI, pitch: .22, dist: 5.2, lastLook: -9 };
function lookMove(dx, dy, k = 1) { cam.yaw -= dx * .0062 * k; cam.pitch = clamp(cam.pitch + dy * .0052 * k, G.view === '1p' ? -1.35 : -.55, G.view === '1p' ? 1.35 : 1.15); cam.lastLook = G.t; }
zone.addEventListener('pointerdown', e => { if (e.pointerType === 'mouse') { look.id = e.pointerId; look.x = e.clientX; look.y = e.clientY; try { zone.setPointerCapture(e.pointerId); } catch (_) { } return; }
  if (joy.id !== null) return; joy.id = e.pointerId; joy.ox = e.clientX; joy.oy = e.clientY; try { zone.setPointerCapture(e.pointerId); } catch (_) { } joyEl.style.left = joy.ox + 'px'; joyEl.style.top = joy.oy + 'px'; joyEl.className = 'on'; knob.style.transform = ''; e.preventDefault(); });
zone.addEventListener('pointermove', e => { if (e.pointerId === look.id) { lookMove(e.clientX - look.x, e.clientY - look.y); look.x = e.clientX; look.y = e.clientY; return; } if (e.pointerId !== joy.id) return; let dx = e.clientX - joy.ox, dy = e.clientY - joy.oy; const L = Math.hypot(dx, dy), R = 50;
  if (L > R) { joy.ox += dx * (1 - R / L); joy.oy += dy * (1 - R / L); dx *= R / L; dy *= R / L; joyEl.style.left = joy.ox + 'px'; joyEl.style.top = joy.oy + 'px'; } input.mx = dx / R; input.my = dy / R; knob.style.transform = `translate(${dx}px,${dy}px)`; });
const joyEnd = e => { if (e.pointerId === look.id) { look.id = null; return; } if (e.pointerId !== joy.id) return; joy.id = null; input.mx = input.my = 0; knob.style.transform = ''; joyEl.className = ''; joyEl.style.left = ''; joyEl.style.top = ''; };
zone.addEventListener('pointerup', joyEnd); zone.addEventListener('pointercancel', joyEnd);
lz.addEventListener('pointerdown', e => { if (look.id !== null) return; look.id = e.pointerId; look.x = e.clientX; look.y = e.clientY; try { lz.setPointerCapture(e.pointerId); } catch (_) { } e.preventDefault(); });
lz.addEventListener('pointermove', e => { if (e.pointerId !== look.id) return; lookMove(e.clientX - look.x, e.clientY - look.y, e.pointerType === 'mouse' ? 1 : 1.25); look.x = e.clientX; look.y = e.clientY; });
const lookEnd = e => { if (e.pointerId === look.id) look.id = null; }; lz.addEventListener('pointerup', lookEnd); lz.addEventListener('pointercancel', lookEnd);
function btn(el, down, up) { el.addEventListener('pointerdown', e => { e.preventDefault(); try { el.setPointerCapture(e.pointerId); } catch (_) { } el.classList.add('on'); down(); });
  for (const n of ['pointerup', 'pointercancel', 'lostpointercapture']) el.addEventListener(n, () => { if (!el.classList.contains('on')) return; el.classList.remove('on'); up && up(); }); }
btn($('bAtk'), () => { input.slash = true; input.held = true; }, () => input.held = false); btn($('bJump'), () => input.jump = true); btn($('bHook'), () => input.hook = true);
btn($('bCounter'), () => input.counter = true); btn($('bStar'), () => input.star = true); btn($('bUlt'), () => input.ult = true);
addEventListener('keydown', e => { if (e.repeat || (e.target && e.target.tagName === 'INPUT')) return; keys[e.code] = true; const k = e.code; if (k === 'KeyJ') { input.slash = true; input.held = true; } if (k === 'Space') { input.jump = true; e.preventDefault(); } if (k === 'KeyE') input.hook = true;
  if (k === 'KeyK' || k === 'ShiftLeft') input.counter = true; if (k === 'KeyL') input.star = true; if (k === 'KeyQ') input.ult = true; if (k === 'KeyV') toggleView(); if (k === 'Escape' || k === 'KeyP') togglePause(); });
addEventListener('keyup', e => { keys[e.code] = false; if (e.code === 'KeyJ') input.held = false; });
document.addEventListener('touchmove', e => e.preventDefault(), { passive: false }); document.addEventListener('gesturestart', e => e.preventDefault());
