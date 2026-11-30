
/* ================= a special boss fight behind every gate ================= */
let BM = null;
const UCO = flatG(G_cylS(0, 1, 1, 12, 1, true, .5)), USP = G_sphere(1, 14, 10);
const bmFadeEl = document.createElement('div'); Object.assign(bmFadeEl.style, { position: 'fixed', inset: '0', background: 'radial-gradient(circle at 50% 50%,#2affd0 0%,#06323a 45%,#02090c 100%)', opacity: '0', pointerEvents: 'none', zIndex: '4' }); document.body.appendChild(bmFadeEl);
function bmReset() { if (BM && BM.stormOn) skyE.enabled = true; if (BM && BM.fe) { BM.fe.scr = null; BM.fe.pre = null; } BM = null; P.skyF = false; P.skySlide = 0; bmFadeEl.style.opacity = '0'; }
function bmBoss() { const c = TR.gc; if (!c) return null; for (const e of c.list) if (!e.dead && e.elite) return e; for (const e of G.enemies) if (!e.dead && e.camp === c && e.def && e.def.scale > 1.8) return e; return null; }
function bmFight(s) { return s === 'guardian' && TR.gc && !TR.gc.cleared && (NET.on && !NET.leader ? true : TR.gc.active); }
/* additive effect sheets: a wall of fire, a whirlpool */
function fxMat(name, frag) { const m = shaderMat({ uniqueName: name, attributes: { vertex_position: pc.SEMANTIC_POSITION, vertex_texCoord0: pc.SEMANTIC_TEXCOORD0 },
  vertexGLSL: `attribute vec3 vertex_position;attribute vec2 vertex_texCoord0;uniform mat4 matrix_model;uniform mat4 matrix_viewProjection;varying vec2 vU;void main(){vU=vertex_texCoord0;gl_Position=matrix_viewProjection*matrix_model*vec4(vertex_position,1.);}`,
  fragmentGLSL: `#include "tonemappingPS"
#include "gammaPS"
precision highp float;uniform float uWT;uniform float uK;varying vec2 vU;${NOISE_GLSL}
void main(){vec3 c;float a;${frag}gl_FragColor=vec4(gammaCorrectOutput(toneMap(c*a)),1.);}` });
  m.setParameter('uK', 0); m.blendType = pc.BLEND_ADDITIVE; m.depthWrite = false; m.cull = pc.CULLFACE_NONE; m.update(); return m; }
const fireWallMat = () => fxMat('svFireWall', `float n=lf(vec2(vU.x*70.,vU.y*2.6-uWT*1.7));float f=smoothstep(0.,.95,(1.-vU.y)*1.25-n*.7)*uK;c=mix(vec3(1.,.22,.03),vec3(1.,.78,.3),f)*1.5;a=f;`);
const vortexMat = () => fxMat('svVortex', `float s=fract(vU.x*6.+vU.y*2.4-uWT*.9);float band=smoothstep(0.,.22,s)*smoothstep(.62,.3,s);float fade=smoothstep(0.,.18,vU.y)*smoothstep(1.,.7,vU.y);
  c=mix(vec3(.04,.32,.42),vec3(.55,.95,1.),band)*1.1;a=(.08+band*.5)*fade*uK;`);
function bmEnt(R, g, mat, name, cast) { const m = gmesh(g); R.meshes.push(m); const e = draw(m, mat, { name, parent: R.group, cast: !!cast, recv: !!cast }); return e; }
function bmBuild(R) { bmReset(); const id = R.id; BM = { id, R, t: 0, ph: null };
  if (id === 'ember') { const F = R.pads[1], fh = F.h, rr = RNG(4411); Object.assign(BM, { F, fh, lava: 0, on: false, gT: 4, gey: null, plats: [{ x: F.x, z: F.z, r: 4.4, top: fh + 1.2 }] });
    BM.disc = bmEnt(R, G_flat(0, 23.5, 72), RM.lava, 'lavaFlood'); BM.disc.setPosition(F.x, fh - 1.4, F.z); BM.disc.enabled = false;
    BM.wallM = fireWallMat(); R.ownMats.push(BM.wallM); BM.wall = bmEnt(R, G_cyl(23.2, 23.2, 8, 72, false), BM.wallM, 'fireWall'); BM.wall.setPosition(F.x, fh + 3, F.z); BM.wall.enabled = false; BM.wall.render.meshInstances[0].drawOrder = 5;
    const pil = []; for (let k = 0; k < 10; k++) { const a = k / 10 * TAU; pil.push([F.x + Math.sin(a) * 15, F.z + Math.cos(a) * 15]); }
    const blocked = (x, z, r) => pil.some(p => Math.hypot(x - p[0], z - p[1]) < r + 2.2) || (x > F.x - 10.6 - r && x < F.x - 6 - r + r * 2 && z > F.z - 13.6 && z < F.z - .4) || (x > F.x + 3.4 && x < F.x + 13.6 && z > F.z + 5.8 && z < F.z + 10.4) || Math.hypot(x - (F.x - 9), z - (F.z + 6)) < r + 2.4 || (Math.abs(x - F.x) < 4.6 + r && Math.abs(z - F.z) < 4.6 + r);
    for (const [ring, n, off] of [[8.6, 8, .2], [12.4, 7, .65], [18.6, 10, .35], [21, 6, .05]]) for (let k = 0; k < n; k++) { const a = k / n * TAU + off, x = F.x + Math.sin(a) * ring, z = F.z + Math.cos(a) * ring, r = rr(1.7, 2.3); if (blocked(x, z, r)) continue;
      const top = fh + rr(.95, 1.65); rcyl(R, r * .9, r, top - fh + 1.4, 7, x, fh - 1.4, z, 'basalt'); BM.plats.push({ x, z, r, top }); }
    BM.tele = realmTele(R, 0xff6a1a); BM.tele.visible = false; }
  if (id === 'frost') { const C = R.pads[6], cx = C.x, cz = C.z, h = C.h, S = 26, T = 2.4, WH = 12; BM.C = { x: cx, z: cz, h }; if (R.trees) R.trees = R.trees.filter(t => !(Math.abs(t.x - cx) < S + 12 && t.z > cz - S - 12 && t.z < cz + S + 12) && !(Math.abs(t.x - cx) < 14 && t.z > cz && t.z < cz + S + 80));
    R.mats.ib = snowify(std({ map: TX.bricks, normalMap: TX.bricksN, color: 0xc6e4ff, roughness: .35, emissive: 0x0e2c48, ei: .55 })); R.ownMats.push(R.mats.ib); RTILE.ib = 2.4; const ib = 'ib';
    rbox(R, cx - S - T / 2, cx + S + T / 2, cz - S - T / 2, cz - S + T / 2, h - 2, h + WH, ib); rbox(R, cx + S - T / 2, cx + S + T / 2, cz - S, cz + S, h - 2, h + WH, ib); rbox(R, cx - S - T / 2, cx - S + T / 2, cz - S, cz + S, h - 2, h + WH, ib);
    rbox(R, cx - S - T / 2, cx - 4.5, cz + S - T / 2, cz + S + T / 2, h - 2, h + WH, ib); rbox(R, cx + 4.5, cx + S + T / 2, cz + S - T / 2, cz + S + T / 2, h - 2, h + WH, ib); rbox(R, cx - 4.5, cx + 4.5, cz + S - T / 2, cz + S + T / 2, h + 8.4, h + WH, ib);
    { const gb = new MB(); for (let i = 0; i < 10; i++) gb.add(UB, -4 + i * .89, -1, 0, .26, 9.3, .26); for (let i = 0; i < 4; i++) gb.add(UB, 0, .6 + i * 2.2, 0, 9, .24, .3); const g = bmEnt(R, { p: gb.p, n: gb.n, u: gb.u, i: gb.i }, RM.crystal, 'iceGate', true); g.setPosition(cx, h, cz + S);
      addBox(cx - 4.5, cx + 4.5, cz + S - .35, cz + S + .35, h - 1, h + 8.4); BM.gate = { m: g, box: BOXES[BOXES.length - 1], y: 0, o: 0, h }; }
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) { const x = cx + sx * S, z = cz + sz * S; rcyl(R, 4.6, 5.2, 20, 20, x, h - 2, z, ib); rb(R, 'crystal').add(flatG(G_cyl(0, 5.8, 11, 20, true)), x, h + 23.5, z); for (let k = 0; k < 6; k++) { const a = k / 6 * TAU + .4; addGP(x + Math.sin(a) * 3.6, h + 18, z + Math.cos(a) * 3.6); } }
    { const mg = G_box(1, 1.2, 1, .6); for (let t = -S + 2; t <= S - 2; t += 2.4) { const L = [[cx + t, cz - S], [cx + S, cz + t], [cx - S, cz + t]]; if (Math.abs(t) > 5) L.push([cx + t, cz + S]); for (const m of L) rb(R, ib).add(mg, m[0], h + WH, m[1], 1, 1, 1, 0, 0, 0, null, 2.4); } }
    /* the throne hall */
    const hx0 = cx - 12, hx1 = cx + 12, hz0 = cz - S + T / 2, hz1 = cz - 1, HH = 15; rbox(R, hx0 - 2, hx0, hz0, hz1 + 1, h - 1, h + HH, ib); rbox(R, hx1, hx1 + 2, hz0, hz1 + 1, h - 1, h + HH, ib); rbox(R, hx0 - 2, cx - 3.6, hz1, hz1 + 2, h - 1, h + HH, ib); rbox(R, cx + 3.6, hx1 + 2, hz1, hz1 + 2, h - 1, h + HH, ib); rbox(R, cx - 3.6, cx + 3.6, hz1, hz1 + 2, h + 8, h + HH, ib);
    rb(R, 'ice').add(G_box(hx1 - hx0, .06, hz1 - hz0), cx, h + .03, (hz0 + hz1) / 2);
    for (let i = 0; i < 6; i++) rb(R, 'crystal').add(UB, cx, h + HH - .2, hz0 + 2 + i * 4.2, 25, .5, .5);
    { const rm = std({ color: 0xbfe6ff, roughness: .1, opacity: .32, emissive: 0x1a3a5a, ei: .4, double: true }); R.ownMats.push(rm); const rf = bmEnt(R, G_quadXZ(28, hz1 - hz0 + 2), rm, 'hallRoof'); rf.setPosition(cx, h + HH + .25, (hz0 + hz1) / 2); }
    for (const sx of [-1, 1]) for (let i = 0; i < 4; i++) { const x = cx + sx * 7, z = hz1 - 5 - i * 5; rcyl(R, .85, 1.05, HH, 12, x, h, z, ib); }
    rbox(R, cx - 5, cx + 5, hz0, hz0 + 4.6, h, h + .8, ib); rb(R, 'crystal').add(GG.xtal, cx, h + .8, hz0 + 1.2, 2.2, 6.5, 1.2); for (const sx of [-1, 1]) rb(R, 'crystal').add(GG.xtal, cx + sx * 2.2, h + .8, hz0 + 1.4, 1.1, 4, 1.1, 0, 0, -sx * .25);
    for (const z of [hz1 - 6, hz1 - 14]) { for (let k = 0; k < 5; k++) rb(R, 'crystal').add(GG.xtal, cx + Math.sin(k * 1.26) * 1.2, h + 12, z + Math.cos(k * 1.26) * 1.2, .5, 1.6, .5, 0, Math.PI, 0); lpRealm({ p: vec(cx, h + 10.5, z), col: 0x9fd8ff, I: 11, r: 18, fl: 1.5, ph: z }); }
    for (const sx of [-1, 1]) { const x = cx + sx * 9, z = cz + 12; rcyl(R, .5, .7, 1.4, 10, x, h, z, ib); lpRealm({ p: vec(x, h + 2.2, z), col: 0x6ab8ff, I: 9, r: 14, fl: 6, ph: sx }); BM.fires = (BM.fires || []).concat([[x, h + 1.6, z]]); }
    for (let k = 0; k < 6; k++) { const a = k / 6 * TAU + .3, x = cx + Math.sin(a) * 13, z = cz + 10 + Math.cos(a) * 7; rb(R, 'crystal').add(GG.xtal, x, h - .2, z, 1, 3 + k % 3, 1); addCyl(x, z, .9, h - 1, h + 2.5); }
    BM.cz = { ox: cx, oy: h, oz: 0, x0: -11.6, x1: 11.6, z0: hz0 + .4, z1: hz1 - .4, y0: .35, y1: HH - .5 }; BM.hall = { x0: hx0, x1: hx1, z0: hz0, z1: hz1 }; BM.tele = realmTele(R, 0x9fe8ff); BM.tele.visible = false; BM.sT = 3; BM.spike = null;
    BM.spM = std({ color: 0xbfe8ff, roughness: .08, emissive: 0x2a6aa0, ei: .8 }); R.ownMats.push(BM.spM); BM.spikes = instSet(gmeshC('spike', () => UCO), BM.spM, 8, R.group, true); }
  if (id === 'sky') { BM.I8 = R.isl.find(s => s.x === 156 && s.z === 120) || R.isl[1]; BM.A = R.isl.find(s => s.deep); BM.ph = 'duel'; BM.blds = []; BM.slides = 0;
    const roofM = std({ map: TX.roof, normalMap: TX.roofN, color: 0x9a5a4a, roughness: .8 }), winM = std({ color: 0x1a1008, emissive: 0xffa050, ei: 1.5, roughness: .5 }), glowM = std({ color: 0x3a2a00, emissive: 0xffd060, ei: 3, roughness: 1 }), timM = std({ map: TX.timber, normalMap: TX.timberN, roughness: .85 }); R.ownMats.push(roofM, winM, glowM, timM);
    const W = new MB(), Rf = new MB(), Wn = new MB(), Gl = new MB();
    [[0, 3.25, 9, 2.5], [0, -3.25, 9, 2.5], [3.25, 0, 2.5, 4], [-3.25, 0, 2.5, 4]].forEach(([x, z, sx, sz]) => { W.add(UB, x, -3, z, sx, 6, sz, 0, 0, 0, null, 2.4); Rf.add(UB, x, 3, z, sx + .6, .5, sz + .6, 0, 0, 0, null, 2.4); });
    for (const yy of [-1.7, .9]) for (const [fx, fz] of [[4.52, 0], [-4.52, 0], [0, 4.52], [0, -4.52]]) Wn.add(UB, fx ? fx : (yy > 0 ? 2.2 : -2.2), yy, fz ? fz : (yy > 0 ? -2.2 : 2.2), fx ? .06 : 1.1, 1.2, fx ? 1.1 : .06);
    for (let k = 0; k < 8; k++) { const top = k < 4 ? 3.55 : -3.05, s = k % 4; Gl.add(UB, s === 0 ? 2.08 : s === 1 ? -2.08 : 0, top, s === 2 ? 2.08 : s === 3 ? -2.08 : 0, s < 2 ? .16 : 4.3, .16, s < 2 ? 4.3 : .16); }
    const meshes = [[W, timM, true], [Rf, roofM, true], [Wn, winM, false], [Gl, glowM, false]].map(([b, m, c]) => { const me = b.mesh(); R.meshes.push(me); return [me, m, c]; });
    for (let i = 0; i < 4; i++) { const g = new pc.Entity('bld'); R.group.addChild(g); g.enabled = false; for (const [me, m, c] of meshes) draw(me, m, { parent: g, cast: c }); BM.blds.push({ g, on: false }); }
    { const hx0 = R.hx; R.hx = (x, z) => { const h = hx0(x, z); return BM && BM.R === R && (BM.ph === 'fall' || BM.ride) && h > P.pos.y + 2.5 ? -300 : h; }; }
    BM.up = sprite('dot', 0xffe8a0, 9, { op: .6, k: 1, visible: false }); BM.up.realm = true; }
  if (id === 'abyss') { const T = R.pads[8], C = R.court; Object.assign(BM, { T, C, ride: null, slT: 4, slam: null });
    BM.vxM = vortexMat(); BM.vxM.setParameter('uK', 1); BM.vxM2 = vortexMat(); BM.vxM2.setParameter('uK', 1); R.ownMats.push(BM.vxM, BM.vxM2);
    BM.vx = bmEnt(R, G_cylS(7.5, .8, 16, 48, 8, false, 8), BM.vxM, 'vortex'); BM.vx.setPosition(C.x, C.y, C.z); BM.vx.enabled = false;
    BM.vx2 = bmEnt(R, G_cylS(5, .5, 14, 40, 6, false, 7), BM.vxM2, 'vortex2'); BM.vx2.setPosition(C.x, C.y, C.z); BM.vx2.enabled = false;
    BM.core = sprite('dot', 0x7ffff0, 4.5, { op: .55, k: 1, visible: false }); BM.core.realm = true; BM.core.pos.set(C.x, C.y + 1, C.z);
    { const rr = RNG(818); R.mats.anem = std({ color: 0x061418, emissive: 0x2affd0, ei: 1.7, roughness: .5 }); R.ownMats.push(R.mats.anem); for (let i = 0; i < 70; i++) { const a = rr(0, TAU), r = Math.sqrt(rr(0, 1)) * 30, x = T.x + Math.sin(a) * r, z = T.z + Math.cos(a) * r, g = terrainH(x, z); rb(R, 'anem').add(USP, x, g + .1, z, rr(.2, .5), rr(.3, .8), rr(.2, .5)); }
      R.mats.bone = std({ color: 0xd8d0c0, roughness: .7 }); R.ownMats.push(R.mats.bone); const ribG = G_torus(5, .32, 8, 20); for (let k = ribG.p.length - 1; k >= 0; k--);
      for (let i = 0; i < 9; i++) { const z = T.z - 12 + i * 3, s2 = 1 - Math.abs(i - 4) * .09; rb(R, 'bone').add(G_halfTorus, T.x + 6, T.h - .6, z, s2, s2 * 1.2, 1, Math.PI / 2, 0, 0); }
      for (let i = 0; i < 10; i++) rb(R, 'bone').add(UB, T.x + 6, T.h - .4, T.z - 14 + i * 3, .8, .7, 1.6); }
    lpRealm({ p: vec(T.x, T.h + 7, T.z), col: 0x2affd0, I: 13, r: 28, fl: 1.2, ph: 0 }); lpRealm({ p: vec(T.x - 10, T.h + 4, T.z + 8), col: 0xb070ff, I: 9, r: 18, fl: 2, ph: 2 });
    BM.tele = realmTele(R, 0x2affd0); BM.tele.visible = false; BM.uc = sprite('dot', 0x9ffff0, 7, { op: .6, k: 1, visible: false }); BM.uc.realm = true; } }
/* half a torus for the leviathan's ribs */
const G_halfTorus = (() => { const R0 = 5, r = .32, rs = 8, ts = 20, arc = Math.PI, p = [], n = [], u = [], i = [];
  for (let j = 0; j <= rs; j++) for (let k = 0; k <= ts; k++) { const a = k / ts * arc, b = j / rs * TAU, nx = Math.cos(a) * Math.cos(b), ny = Math.sin(a) * Math.cos(b), nz = Math.sin(b); p.push(Math.cos(a) * R0 + nx * r, Math.sin(a) * R0 + ny * r, nz * r); n.push(nx, ny, nz); u.push(k / ts, j / rs); }
  for (let j = 0; j < rs; j++) for (let k = 0; k < ts; k++) { const a = j * (ts + 1) + k, b = a + ts + 1; i.push(a, a + 1, b, a + 1, b + 1, b); } return { p, n, u, i }; })();
function bmApply() { if (!BM || !TR.R) return; const st = trialState(BM.id);
  if (BM.id === 'frost' && BM.gate) { const open = st.done || st.s >= 2; if (open && !BM.gate.o) { BM.gate.o = .001; BM.gate.box.top = BM.gate.h - 1.5; } } }
function bmText(id) { if (!BM || BM.id !== id) return ''; const g = TRIALS[id].guard.name.split(',')[0];
  if (id === 'ember') return BM.on ? `Defeat <b>${g}</b> · the floor is lava` : `Face <b>${g}</b> in the forge`;
  if (id === 'frost') return `Storm the ice castle · defeat <b>${g}</b>`;
  if (id === 'sky') return BM.ph === 'dive' ? `<b>Dive</b> after ${g}` : BM.ph === 'fall' ? `Slide through the buildings <b>${BM.slides}</b>` : BM.ph === 'final' ? `Finish <b>${g}</b>` : `Push <b>${g}</b> off the isle`;
  if (id === 'abyss') return bmInTrench() ? `Defeat <b>${g}</b>` : 'Ride the <b>whirlpool</b> into the deep'; return ''; }
function bmMark() { if (!BM) return null; const id = BM.id, b = bmBoss();
  if (id === 'frost') { const C = BM.C; const inside = Math.abs(P.pos.x - C.x) < 26 && Math.abs(P.pos.z - C.z) < 26; return inside ? (b ? vec(b.pos.x, b.y, b.pos.z) : vec(C.x, C.h, C.z - 13)) : vec(C.x, C.h, C.z + 26); }
  if (id === 'sky') { if (BM.ph === 'dive' && BM.edge) return BM.edge; if (BM.ph === 'fall') return vec(BM.A.x, BM.A.t, BM.A.z); if (b) return vec(b.pos.x, b.y, b.pos.z); return vec(BM.I8.x, BM.I8.t, BM.I8.z); }
  if (id === 'abyss') { if (!bmInTrench()) return vec(BM.C.x, BM.C.y, BM.C.z); return b ? vec(b.pos.x, b.y, b.pos.z) : vec(BM.T.x, BM.T.h, BM.T.z); }
  if (id === 'ember') return b ? vec(b.pos.x, b.y, b.pos.z) : vec(BM.F.x, BM.fh, BM.F.z); return null; }
function bmInTrench() { const T = BM && BM.T; return !!T && Math.hypot(P.pos.x - T.x, P.pos.z - T.z) < T.r + 18 && P.pos.y < T.h + 30; }
function bmTick(dt, s) { if (!BM || BM.R !== REALM) return; BM.t += dt; const id = BM.id;
  if (id === 'ember') emberTick(dt, s); else if (id === 'frost') frostTick(dt, s); else if (id === 'sky') skyTick(dt, s); else if (id === 'abyss') abyssTick2(dt, s); }
/* Emberfall: the forge floods with lava, fight from the stones */
function emberTick(dt, s) { const F = BM.F, fh = BM.fh, d = Math.hypot(P.pos.x - F.x, P.pos.z - F.z), fight = bmFight(s), boss = bmBoss();
  if (fight && !BM.on && d < 17 && P.state !== 'dead') { BM.on = true; banner('炎', 'The floor is lava! Stay on the stones'); G.shake = Math.max(G.shake, .7); if (AU.ctx) SFX.boom(); flashLight(vec(F.x, fh + 2, F.z), [1, .45, .12], 40); BM.gT = 3.5; }
  if (BM.on && !fight) { BM.on = false; BM.gey = null; BM.tele.visible = false; if (s !== 'guardian') floatText('The lava cools', vec(P.pos.x, P.pos.y + 2.6, P.pos.z), true, '#ffc890'); }
  BM.lava = clamp(BM.lava + (BM.on ? .55 : -.3) * dt, 0, 1); const k = BM.lava; BM.disc.enabled = k > .005; BM.disc.setPosition(F.x, fh - 1.4 + 1.52 * sm01(k), F.z); BM.wall.enabled = k > .02; BM.wallM.setParameter('uK', k); BM.wall.setLocalScale(1, .3 + .7 * k, 1);
  if (k > .02 && Math.random() < .5 * k) { const a = rnd(0, TAU), r = rnd(0, 22); glows.emit(F.x + Math.sin(a) * r, fh + .2, F.z + Math.cos(a) * r, 0, rnd(.6, 1.8), 0, 1, .3, .03, 1, .45, .1); }
  if (k < .85 || P.state === 'dead') return;
  if (d < 22.8 && !P.air && P.pos.y < fh + .42) { let best = null, bd = 1e9; for (const p of BM.plats) { const dd = Math.hypot(p.x - P.pos.x, p.z - P.pos.z); if (dd < bd) { bd = dd; best = p; } }
    const ok = hurtPlayer(12, vec(P.pos.x, fh - 1, P.pos.z)); const dx = best.x - P.pos.x, dz = best.z - P.pos.z, l = Math.hypot(dx, dz) || 1, hv = Math.min(11, l / .95); P.vel.set(dx / l * hv, 10.5, dz / l * hv); P.pos.y = fh + .5; P.air = true; P.glide = false; P.head = Math.atan2(dx, dz);
    burst(vec(P.pos.x, fh + .3, P.pos.z), 18, [1, .45, .1], 7, .4); puff(vec(P.pos.x, fh, P.pos.z), 8, [.15, .1, .08], 1, 1.2); if (!ok) P.inv = Math.max(P.inv, .25); if (!BM.toldB) { BM.toldB = 1; floatText('Too hot! Keep to the stones', vec(P.pos.x, P.pos.y + 2.6, P.pos.z), true, '#ffb070'); } }
  if (d > 21.9 && d < 27 && P.pos.y < fh + 8) { const nx = (P.pos.x - F.x) / d, nz = (P.pos.z - F.z) / d; P.pos.x = F.x + nx * 21.4; P.pos.z = F.z + nz * 21.4; P.vel.x = -nx * 6; P.vel.z = -nz * 6; if (!(BM.wT > G.t)) { BM.wT = G.t + .8; hurtPlayer(6, vec(P.pos.x + nx, P.pos.y, P.pos.z + nz)); burst(vec(P.pos.x + nx * .8, P.pos.y + 1, P.pos.z + nz * .8), 10, [1, .5, .15], 5, .3); } }
  if (boss && !boss.mirror) { const bd = Math.hypot(boss.pos.x - F.x, boss.pos.z - F.z); if (bd > 19.5) { boss.pos.x = F.x + (boss.pos.x - F.x) / bd * 19.5; boss.pos.z = F.z + (boss.pos.z - F.z) / bd * 19.5; } if (Math.random() < .5) glows.emit(boss.pos.x + rnd(-1, 1), fh + .25, boss.pos.z + rnd(-1, 1), 0, rnd(1, 2.4), 0, 1.1, .5, .06, 1, .5, .15); }
  BM.gT -= dt; if (!BM.gey && BM.gT <= 0) { BM.gT = rnd(4.2, 5.8); const y = surfaceAt(P.pos.x, P.pos.z, P.pos.y + .3); BM.gey = { x: P.pos.x, z: P.pos.z, y, t: 0 }; BM.tele.set(P.pos.x, y + .08, P.pos.z, 2.6, 0); BM.tele.visible = true; }
  if (BM.gey) { const g = BM.gey; g.t += dt; BM.tele.u('uFill', Math.min(1, g.t / 1.15)); BM.tele.u('uT', G.t); if (Math.random() < .5) glows.emit(g.x + rnd(-1, 1), g.y + .2, g.z + rnd(-1, 1), 0, rnd(1, 3), 0, .6, .3, .03, 1, .5, .1);
    if (g.t > 1.15) { BM.gey = null; BM.tele.visible = false; for (let i = 0; i < 30; i++) glows.emit(g.x + rnd(-1, 1), g.y + i * .25, g.z + rnd(-1, 1), rnd(-1.5, 1.5), rnd(5, 11), rnd(-1.5, 1.5), .9, .7, .04, 1, .45, .08); burst(vec(g.x, g.y + 2, g.z), 24, [1, .5, .12], 9, .5); flashLight(vec(g.x, g.y + 2, g.z), [1, .5, .15], 26); if (AU.ctx) SFX.boom();
      if (Math.hypot(P.pos.x - g.x, P.pos.z - g.z) < 2.7 && P.pos.y < g.y + 4.5) hurtPlayer(16, vec(g.x, g.y, g.z)); } } }
/* Frostveil: the ice castle opens, the queen waits on her throne */
function frostTick(dt, s) { const C = BM.C, Gt = BM.gate;
  if (Gt.o > 0 && Gt.o < 1) { Gt.o = Math.min(1, Gt.o + dt * .35); Gt.m.setPosition(C.x, C.h + Gt.o * 8.6, C.z + 26); if (Math.random() < .4) puff(vec(C.x + rnd(-4, 4), C.h + .3, C.z + 26), 2, [.8, .85, .9], 1.2, .5); if (Gt.o >= 1 && AU.ctx) SFX.heavy(); }
  if (s === 'guardian' && !Gt.o) { Gt.o = .001; Gt.box.top = C.h - 1.5; banner('氷', 'The ice castle gate rises'); G.shake = Math.max(G.shake, .4); if (AU.ctx) SFX.warp(); }
  if (BM.fires) for (const f of BM.fires) if (Math.random() < .6) glows.emit(f[0] + rnd(-.3, .3), f[1], f[2] + rnd(-.3, .3), rnd(-.2, .2), rnd(1, 2), rnd(-.2, .2), .8, .32, .04, .45, .75, 1);
  const H = BM.hall, inHall = P.pos.x > H.x0 && P.pos.x < H.x1 && P.pos.z > H.z0 && P.pos.z < H.z1;
  if (inHall && !BM.toldH && s === 'guardian') { BM.toldH = 1; banner('雪女', 'The Frost Queen’s hall'); }
  if (!bmFight(s) || !inHall || P.state === 'dead') { if (!BM.spike) BM.tele.visible = false; }
  else { BM.sT -= dt; if (!BM.spike && BM.sT <= 0) { BM.sT = rnd(3.8, 5); BM.spike = { x: P.pos.x, z: P.pos.z, t: 0 }; BM.tele.set(P.pos.x, C.h + .1, P.pos.z, 2.4, 0); BM.tele.visible = true; } }
  if (BM.spike) { const sp = BM.spike; sp.t += dt; BM.tele.u('uFill', Math.min(1, sp.t / 1)); BM.tele.u('uT', G.t);
    if (sp.t > 1 && !sp.hit) { sp.hit = 1; BM.tele.visible = false; if (AU.ctx) SFX.heavy(); burst(vec(sp.x, C.h + .5, sp.z), 20, [.7, .9, 1], 7, .4); if (Math.hypot(P.pos.x - sp.x, P.pos.z - sp.z) < 2.5 && P.pos.y < C.h + 2.6) hurtPlayer(15, vec(sp.x, C.h, sp.z)); }
    const u = sp.t < 1 ? 0 : sp.t < 1.25 ? (sp.t - 1) / .25 : sp.t < 2 ? 1 : 1 - (sp.t - 2) / .5; for (let i = 0; i < 8; i++) { const a = i / 8 * TAU + sp.x, r = i ? 1.3 : 0; BM.spikes.set(i, sp.x + Math.sin(a) * r, C.h, sp.z + Math.cos(a) * r, .35, Math.max(.01, (i ? 1.6 : 2.6) * u), .35, a, Math.sin(a) * .25, Math.cos(a) * .25); } BM.spikes.commit(u > 0 ? 8 : 0);
    if (sp.t > 2.5) { BM.spike = null; BM.spikes.commit(0); } } }
/* Skyreach: push him off, dive after him, slide through what he throws */
function laneAt(y) { const S = BM.S, A = BM.A, f = Math.pow(clamp((S.y - y) / (S.y - (A.t + 2)), 0, 1), 1.4); return { x: lerp(S.x, A.x, f), z: lerp(S.z, A.z, f) }; }
function skyPre(e, dmg, from, kb, big) { if (!BM || BM.id !== 'sky' || BM.ph !== 'duel') return dmg; const dx = e.pos.x - from.x, dz = e.pos.z - from.z, l = Math.hypot(dx, dz) || 1, push = (big ? 3.1 : 1.45) * (e.hp < e.max * .55 ? 1.4 : 1);
  e.pos.x += dx / l * push; e.pos.z += dz / l * push; const fl = e.max * .3; if (e.hp - dmg < fl) { dmg = Math.max(0, e.hp - fl); if (!BM.toldP) { BM.toldP = 1; floatText('Blades won’t drop him · push him off the edge!', vec(e.pos.x, e.y + 5, e.pos.z), true, '#fff0b8'); } }
  const I = BM.I8; if (Math.hypot(e.pos.x - I.x, e.pos.z - I.z) > I.r - .4) skyFallStart(e); return dmg; }
function skyScript(e) { e.scr = skyBossScr; BM.fe = e; e.fallT = 0; e.landed = false; e.tele.visible = false; e.throwT = 0; }
function skyFallStart(e) { if (!BM || BM.ph !== 'duel') return; BM.ph = 'dive'; if (e) { skyScript(e); BM.edge = vec(e.pos.x, BM.I8.t, e.pos.z); }
  trialSet(0); banner('天', 'He falls! Dive off the edge after him'); G.shake = Math.max(G.shake, .5); if (AU.ctx) SFX.wave(); hintFlash('Jump off the island where Raigō fell.'); }
function skyBossScr(e, dt) { const R = e.rig, b = R.b, A = BM && BM.A; if (!BM || !A) { e.scr = null; return false; } e.fallT += dt; const t = e.fallT;
  if (!e.landed) { if (BM.ph === 'fall' && BM.S) { const L = laneAt(P.pos.y - 38); e.pos.x = lerp(e.pos.x, L.x, 1 - Math.exp(-2 * dt)); e.pos.z = lerp(e.pos.z, L.z, 1 - Math.exp(-2 * dt)); e.y = Math.max(A.t, Math.min(e.y, P.pos.y - 38)); }
    else { const I = BM.I8, dx = e.pos.x - I.x, dz = e.pos.z - I.z, l = Math.hypot(dx, dz) || 1; if (l < I.r + 9) { e.pos.x += dx / l * 3 * dt; e.pos.z += dz / l * 3 * dt; } e.y = lerp(e.y, BM.ph === 'dive' ? I.t - 24 : A.t, 1 - Math.exp(-(BM.ph === 'dive' ? .9 : .5) * dt)); }
    if (e.y <= A.t + .2 && Math.hypot(e.pos.x - A.x, e.pos.z - A.z) < A.r) { e.landed = true; e.y = A.t; G.shake = Math.max(G.shake, .5); if (AU.ctx) SFX.boom(); puff(vec(e.pos.x, A.t, e.pos.z), 20, [.4, .4, .45], 2, 1); spawnRing(vec(e.pos.x, A.t, e.pos.z), 10, 0xffd27a, .8); } }
  if (e.landed) e.y = surfaceAt(e.pos.x, e.pos.z, A.t + 2, false); e.pos.y = e.y; R.reset();
  if (!e.landed) { b.armL.rotation.x = -2.3 + Math.sin(t * 6) * .5; b.armR.rotation.x = -2.3 + Math.sin(t * 6 + 2) * .5; b.armL.rotation.z = .7; b.armR.rotation.z = -.7; b.thighL.rotation.x = -.5 + Math.sin(t * 5) * .4; b.thighR.rotation.x = -.2 - Math.sin(t * 5) * .4; b.shinL.rotation.x = .8; b.shinR.rotation.x = .6;
    if (e.throwT > 0) { e.throwT -= dt; const k = Math.sin(Math.PI * clamp(e.throwT / .45, 0, 1)); b.armL.rotation.x = -3.1 * k; b.armR.rotation.x = -3.1 * k; b.spine.rotation.x = -.4 * k; }
    R.pos.set(e.pos.x, e.y, e.pos.z); R.rot.x = 1.1 + Math.sin(t * 1.3) * .6; R.rot.y = e.yaw + t * .4; R.rot.z = Math.sin(t * .9) * .4; }
  else { b.hips.position.y -= .45; b.thighL.rotation.x = -1.4; b.shinL.rotation.x = 2.2; b.thighR.rotation.x = -.3; b.shinR.rotation.x = 1.6; b.spine.rotation.x = .5; b.head.rotation.x = .3; b.armR.rotation.x = -.5; b.armL.rotation.z = .5; R.pos.set(e.pos.x, e.y, e.pos.z); R.rot.x = 0; R.rot.y = e.yaw; R.rot.z = 0; }
  R.sync(); e.tele.visible = false; e.warn = false; return true; }
function skyThrow() { const b = BM.blds.find(q => !q.on); if (!b) return; const L = laneAt(P.pos.y), ox = P.pos.x - L.x, oz = P.pos.z - L.z, a = rnd(0, TAU), r = rnd(2.7, 4.3); let bx = ox + Math.sin(a) * r, bz = oz + Math.cos(a) * r; const bl = Math.hypot(bx, bz); if (bl > 12) { bx *= 12 / bl; bz *= 12 / bl; }
  Object.assign(b, { on: true, passed: false, y: P.pos.y - 38, ox: bx, oz: bz, ry: rnd(0, TAU), spin: rnd(-.6, .6), s: .15 }); b.g.enabled = true; if (BM.fe) BM.fe.throwT = .45; if (AU.ctx) { SFX.heavy(); tone('sawtooth', 90, 50, .4, .06); } }
const _bq = new pc.Quat();
function skyTick(dt, s) { const R = BM.R, I = BM.I8, A = BM.A; if (!A) return; const dA = Math.hypot(P.pos.x - A.x, P.pos.z - A.z);
  const deep = BM.ph === 'dive' || BM.ph === 'fall' || BM.ph === 'final' || BM.ride || (dA < 160 && P.pos.y < 0); R.voidY = deep ? -290 : -26;
  /* the storm under the clouds */
  { const k = sstep(-30, -110, P.pos.y), A0 = R.def.atmos; if (k > 0 || BM.stormOn) { BM.stormOn = k > 0; scene.fog.color = colS([lerp(A0.fog[0], .1, k), lerp(A0.fog[1], .09, k), lerp(A0.fog[2], .15, k)]); camE.camera.clearColor = scene.fog.color; scene.fog.density = lerp(A0.fogD, .0062, k);
      BM.flash = Math.max(0, (BM.flash || 0) - dt * 4); const V0 = VALE_ATMOS; scene.ambientLight = colS([0, 1, 2].map(j => PC0.amb[j] * (lerp(A0.hemiI, .34, k) + BM.flash) / A0.hemiI * ((A0.hemiS[j] * .65 + A0.hemiG[j] * .35) * A0.hemiI) / ((V0.hemiS[j] * .65 + V0.hemiG[j] * .35) * V0.hemiI)));
      sunE.light.intensity = PC0.sun * lerp(A0.keyI, 1, k) / V0.keyI; skyE.enabled = k < .45;
      BM.ltT = (BM.ltT || 2) - dt; if (k > .5 && BM.ltT <= 0) { BM.ltT = rnd(1.8, 4.2); BM.flash = 1.5; flashLight(vec(P.pos.x + rnd(-30, 30), P.pos.y + rnd(-5, 25), P.pos.z + rnd(-30, 30)), [.8, .85, 1], 42); if (AU.ctx) noise(1.2, 60, 400, .5, .5); } } }
  if (s === 'guardian') { const boss = bmBoss();
    if (BM.ph === 'duel') { if (trialState('sky').m & 1) { BM.ph = 'dive'; BM.edge = vec(I.x + I.r, I.t, I.z); } else if (boss && !boss.mirror) { boss.pre = skyPre; if (!boss.scr && Math.hypot(boss.pos.x - I.x, boss.pos.z - I.z) > I.r + .2) skyFallStart(boss); } }
    if ((BM.ph === 'dive' || BM.ph === 'fall') && boss && !boss.mirror && !boss.scr) { skyScript(boss); if (Math.hypot(boss.pos.x - I.x, boss.pos.z - I.z) < I.r + 2) { const a = Math.atan2(boss.pos.x - I.x, boss.pos.z - I.z); boss.pos.x = I.x + Math.sin(a) * (I.r + 3); boss.pos.z = I.z + Math.cos(a) * (I.r + 3); boss.y = I.t - 8; } }
    if (BM.ph === 'dive' && P.state !== 'dead' && P.air && P.pos.y < I.t - 6 && Math.hypot(P.pos.x - I.x, P.pos.z - I.z) < I.r + 50) { BM.ph = 'fall'; BM.S = { x: P.pos.x, z: P.pos.z, y: P.pos.y }; BM.lane = laneAt(P.pos.y); BM.slides = 0; BM.thrT = 1.4; banner('天', 'Slide through the buildings!'); hintFlash('Steer into the glowing gap in each building. 疾 dashes sideways.'); }
    if (BM.ph === 'fall') { if (P.state === 'dead') { BM.ph = 'dive'; for (const b of BM.blds) { b.on = false; b.g.enabled = false; } P.skyF = false; }
      else { P.skyF = true; P.glide = false; P.dive = false; P.gr = null; P.airJ = 9; P.vel.y = lerp(P.vel.y, -21, 1 - Math.exp(-8 * dt));
        const L = laneAt(P.pos.y); P.pos.x += L.x - BM.lane.x; P.pos.z += L.z - BM.lane.z; BM.lane = L; const ox = P.pos.x - L.x, oz = P.pos.z - L.z, ol = Math.hypot(ox, oz), lim = clamp((P.pos.y - A.t) * .28, 3.5, 12.5); if (ol > lim) { P.pos.x = L.x + ox / ol * lim; P.pos.z = L.z + oz / ol * lim; }
        if (Math.random() < .8) glows.emit(P.pos.x + rnd(-1, 1), P.pos.y + rnd(-1, 2), P.pos.z + rnd(-1, 1), 0, 24, 0, .35, .08, .08, 1, 1, 1, 0, 0, .5);
        BM.thrT -= dt; if (BM.thrT <= 0 && P.pos.y > A.t + 62) { BM.thrT = 1.45; skyThrow(); }
        const pcy = P.pos.y + .9; for (const b of BM.blds) { if (!b.on) continue; const py = b.y; b.y += 13 * dt; b.s = Math.min(1, b.s + dt * 3); b.ry += b.spin * dt; const L2 = laneAt(b.y); b.g.setPosition(L2.x + b.ox, b.y, L2.z + b.oz);
          b.g.setLocalRotation(eulerQ({ x: Math.sin(b.y * .11 + b.ry) * .32, y: b.ry, z: Math.cos(b.y * .09 + b.ry) * .28 }, 'XYZ', _bq)); b.g.setLocalScale(b.s, b.s, b.s);
          if (!b.passed && py < pcy && b.y >= pcy) { b.passed = true; const dx = ox - b.ox, dz = oz - b.oz, c = Math.cos(b.ry), sn = Math.sin(b.ry), lx = dx * c - dz * sn, lz = dx * sn + dz * c;
            if (Math.abs(lx) < 2.05 && Math.abs(lz) < 2.05) { BM.slides++; P.skySlide = .5; addUlt(6); if (AU.ctx) { SFX.zip(); tone('sine', 660, 1320, .25, .08); } floatText(`Slid through! ×${BM.slides}`, vec(P.pos.x, P.pos.y + 2.4, P.pos.z), true, '#ffe08a'); burst(vec(P.pos.x, P.pos.y + 1, P.pos.z), 18, [1, .85, .4], 6, .35); }
            else if (Math.abs(lx) < 4.7 && Math.abs(lz) < 4.7) { const gp = b.g.getPosition(); hurtPlayer(10, vec(gp.x, P.pos.y, gp.z)); puff(vec(P.pos.x, P.pos.y + 1, P.pos.z), 16, [.5, .38, .28], 1.6, .8); burst(vec(P.pos.x, P.pos.y + 1, P.pos.z), 14, [.9, .6, .3], 6, .35); if (AU.ctx) SFX.thud();
              const nl = Math.hypot(lx, lz) || 1; P.pos.x += dx / nl * 1.5; P.pos.z += dz / nl * 1.5; b.on = false; b.g.enabled = false; } }
          if (b.on && b.y > P.pos.y + 28) { b.on = false; b.g.enabled = false; } }
        if (!P.air && dA < A.r + 3) skyLand(); } }
    if (BM.ph === 'final' && P.state === 'dead') BM.ph = 'dive'; }
  else if (BM.ph === 'fall') { BM.ph = null; P.skyF = false; }
  if (BM.ph !== 'fall') P.skyF = false;
  /* home on the updraft once the herald is beaten */
  const done = trialState('sky').done; BM.up.visible = done && dA < 160 && P.pos.y < A.t + 60; if (BM.up.visible) { BM.up.pos.set(A.x, A.t + 3 + Math.sin(G.t * 2) * .3, A.z); for (let i = 0; i < 3; i++) glows.emit(A.x + rnd(-2.5, 2.5), A.t + rnd(0, 2), A.z + rnd(-2.5, 2.5), 0, rnd(8, 14), 0, 1.6, .3, .05, 1, .95, .7); }
  if (done && !BM.ride && P.state !== 'dead' && dA < 3.2 && P.pos.y < A.t + 6) { BM.ride = { t: 0 }; banner('天', 'The updraft carries you home'); if (AU.ctx) SFX.warp(); }
  if (BM.ride) { const u = clamp((P.pos.y - A.t) / (I.t + 5 - A.t), 0, 1); P.air = true; P.glide = false; P.gr = null; P.vel.set(0, 46, 0); P.pos.x = lerp(A.x, I.x, sm01(u)); P.pos.z = lerp(A.z, I.z, sm01(u)); if (Math.random() < .9) glows.emit(P.pos.x + rnd(-1.5, 1.5), P.pos.y + rnd(-2, 1), P.pos.z + rnd(-1.5, 1.5), 0, -10, 0, .5, .2, .05, 1, .95, .7);
    if (P.pos.y >= I.t + 5) { BM.ride = null; P.vel.set(0, 3, 0); SAFE.set(I.x, I.t, I.z); } } }
function skyLand() { BM.ph = 'final'; P.skyF = false; for (const b of BM.blds) { b.on = false; b.g.enabled = false; } const e = BM.fe, A = BM.A;
  if (e && !e.dead && !e.mirror) { e.scr = null; e.pre = null; const dx = A.x - P.pos.x, dz = A.z - P.pos.z, dl = Math.hypot(dx, dz); const ux = dl > 1 ? dx / dl : Math.sin(P.yaw), uz = dl > 1 ? dz / dl : Math.cos(P.yaw);
    e.pos.x = P.pos.x + ux * 6; e.pos.z = P.pos.z + uz * 6; e.y = surfaceAt(e.pos.x, e.pos.z, A.t + 2, false); e.pos.y = e.y; e.yaw = Math.atan2(-ux, -uz); e.home.set(A.x, 0, A.z); e.aggro = true; e.landed = false; setState(e, 'stagger'); e.stag = 1.6;
    const fr = Math.min(.55, .05 + BM.slides * .09); hurtEnemy(e, e.max * fr, vec(P.pos.x, P.pos.y, P.pos.z), 0, true, true); }
  banner('天', BM.slides ? `Storm Strike ×${BM.slides}` : 'Raigō is grounded'); G.shake = Math.max(G.shake, .8); if (AU.ctx) SFX.boom(); spawnRing(vec(P.pos.x, P.pos.y, P.pos.z), 9, 0xffd27a, .7); burst(vec(P.pos.x, P.pos.y + 1, P.pos.z), 40, [1, .9, .5], 10, .5); }
function skyPose(b, wiz, dt) { const sl = P.skySlide || 0; P.skySlide = Math.max(0, sl - dt); const u = sl > 0 ? Math.sin(Math.PI * sl / .5) : 0, t = P.t;
  if (!wiz) { b.armL.rotation.z += 1.25 * (1 - u) + .15 * Math.sin(t * 3); b.armR.rotation.z -= 1.25 * (1 - u) + .15 * Math.sin(t * 3 + 1); b.armL.rotation.x -= .55; b.armR.rotation.x -= .55; b.foreL.rotation.x -= .5; b.foreR.rotation.x -= .5;
    b.thighL.rotation.z += .3 * (1 - u); b.thighR.rotation.z -= .3 * (1 - u); b.thighL.rotation.x += .25 - 1.3 * u; b.thighR.rotation.x += .25 - 1.3 * u; b.shinL.rotation.x += .7 + 1.1 * u; b.shinR.rotation.x += .7 + 1.1 * u; }
  else { b.armL.rotation.x += 1.2 * (1 - u); b.armL.rotation.z += .5; b.thighL.rotation.x += .2 - .8 * u; b.thighR.rotation.x += .2 - .8 * u; }
  b.head.rotation.x -= .85; b.spine.rotation.x -= .12 + .3 * u; }
/* The Drowned Deep: through the whirlpool to the trench */
function abyssTick2(dt, s) { const T = BM.T, C = BM.C, done = trialState('abyss').done, inT = bmInTrench(), boss = bmBoss();
  const showV = s === 'guardian' && !inT && !BM.ride; BM.vx.enabled = BM.vx2.enabled = showV; BM.core.visible = showV; if (showV) { BM.vx.setLocalEulerAngles(0, -G.t * 1.4 * 57.3, 0); BM.vx2.setLocalEulerAngles(0, -G.t * 2.3 * 57.3, 0); if (Math.random() < .9) { const a = rnd(0, TAU), r = rnd(1, 7), y = rnd(0, 15); glows.emit(C.x + Math.sin(a) * r, C.y + y, C.z + Math.cos(a) * r, Math.cos(a) * 3, -1.5, -Math.sin(a) * 3, 1, .12, .02, .75, 1, 1); } }
  if (showV && P.state !== 'dead') { const dx = C.x - P.pos.x, dz = C.z - P.pos.z, d = Math.hypot(dx, dz) || 1, dy = P.pos.y - C.y;
    if (d < 16 && dy > -2 && dy < 18) { const k = 1 - d / 16; P.vel.x += (dx / d * 5 + dz / d * 4) * k * dt; P.vel.z += (dz / d * 5 - dx / d * 4) * k * dt; if (!BM.toldV) { BM.toldV = 1; floatText('The whirlpool pulls you in', vec(P.pos.x, P.pos.y + 2.4, P.pos.z), true, '#bff6ff'); } }
    if (d < 2.8 && dy < 15) BM.ride = { t: 0, dir: 1, a: Math.atan2(P.pos.x - C.x, P.pos.z - C.z), r0: Math.max(1, d), y0: P.pos.y, tp: 0 }; }
  if (done && inT && !BM.ride) { BM.uc.visible = true; BM.uc.pos.set(T.x, T.h + 2 + Math.sin(G.t * 2) * .3, T.z); for (let i = 0; i < 3; i++) glows.emit(T.x + rnd(-2, 2), T.h + rnd(0, 3), T.z + rnd(-2, 2), 0, rnd(4, 8), 0, 2, .18, .03, .8, .95, 1);
    if (P.state !== 'dead' && Math.hypot(P.pos.x - T.x, P.pos.z - T.z) < 3 && P.pos.y < T.h + 8) BM.ride = { t: 0, dir: -1, a: 0, r0: 1.5, y0: P.pos.y, tp: 0 }; } else BM.uc.visible = false;
  if (BM.ride) { abyssRide(dt); return; }
  /* the trench fight: the current holds you down, the tide slams */
  if (inT && bmFight(s) && P.state !== 'dead') { if (P.pos.y > T.h + 24 && Math.hypot(P.pos.x - T.x, P.pos.z - T.z) < T.r + 14) { P.vel.y = Math.min(P.vel.y, -5); if (Math.random() < .5) glows.emit(P.pos.x + rnd(-1, 1), P.pos.y + 2, P.pos.z + rnd(-1, 1), 0, -3, 0, .8, .15, .02, .8, .95, 1); if (!BM.toldC) { BM.toldC = 1; floatText('The current holds you in the trench', vec(P.pos.x, P.pos.y + 2.4, P.pos.z), true, '#bff6ff'); } }
    if (boss) { BM.slT -= dt; if (!BM.slam && BM.slT <= 0) { BM.slT = rnd(5.5, 7); BM.slam = { x: boss.pos.x, z: boss.pos.z, y: boss.y, t: 0 }; BM.tele.set(boss.pos.x, boss.y + .08, boss.pos.z, 8.5, 0); BM.tele.visible = true; floatText('Swim up!', vec(boss.pos.x, boss.y + 6, boss.pos.z), true, '#bff6ff'); } } }
  if (BM.slam) { const sl = BM.slam; sl.t += dt; BM.tele.u('uFill', Math.min(1, sl.t / 1.3)); BM.tele.u('uT', G.t);
    if (sl.t > 1.3) { BM.slam = null; BM.tele.visible = false; spawnRing(vec(sl.x, sl.y, sl.z), 10, 0x2affd0, .7); if (AU.ctx) SFX.boom(); G.shake = Math.max(G.shake, .5); for (let i = 0; i < 30; i++) { const a = rnd(0, TAU); glows.emit(sl.x + Math.sin(a) * rnd(1, 8), sl.y + rnd(0, 1.5), sl.z + Math.cos(a) * rnd(1, 8), Math.sin(a) * 4, rnd(1, 3), Math.cos(a) * 4, 1.2, .2, .03, .8, .95, 1); }
      if (Math.hypot(P.pos.x - sl.x, P.pos.z - sl.z) < 9 && P.pos.y < sl.y + 2.6 && P.state !== 'dead') { hurtPlayer(14, vec(sl.x, sl.y, sl.z)); P.vel.y = Math.max(P.vel.y, 6); } } } }
function abyssRide(dt) { const r = BM.ride, C = BM.C, T = BM.T; r.t += dt; P.vel.set(0, 0, 0); P.air = true; P.glide = false; P.gr = null; P.state = P.state === 'dead' ? 'dead' : 'free';
  const A0 = r.dir > 0 ? C : { x: T.x, z: T.z, y: T.h }, B0 = r.dir > 0 ? { x: T.x, z: T.z, y: T.h } : C;
  if (r.t < 2) { const u = r.t / 2; r.a += dt * (4 + u * 8); const rad = lerp(r.r0, .5, u); P.pos.set(A0.x + Math.sin(r.a) * rad, r.dir > 0 ? lerp(r.y0, A0.y + .6, u) : lerp(r.y0, A0.y + 22, u), A0.z + Math.cos(r.a) * rad); bmFadeEl.style.opacity = String(clamp((u - .5) / .5, 0, 1)); }
  else if (!r.tp) { r.tp = 1; r.a = 0; }
  else if (r.t < 3.8) { const u = (r.t - 2) / 1.8; r.a += dt * (10 - u * 7); const rad = lerp(3.2, .3, u), ys = r.dir > 0 ? B0.y + 26 : B0.y + 16, ye = B0.y + 3; P.pos.set(B0.x + Math.sin(r.a) * rad, lerp(ys, ye, eo3(u)), B0.z + Math.cos(r.a) * rad); bmFadeEl.style.opacity = String(clamp(1 - u * 1.4, 0, 1)); }
  else { BM.ride = null; bmFadeEl.style.opacity = '0'; if (r.dir > 0) { banner('海', 'The Abyssal Trench'); SAFE.set(T.x, T.h, T.z); } else SAFE.set(C.x, C.y, C.z); P.vel.set(0, -1, 0); }
  P.yaw = P.head = r.a + Math.PI / 2; if (Math.random() < .9) glows.emit(P.pos.x + rnd(-1, 1), P.pos.y + rnd(0, 2), P.pos.z + rnd(-1, 1), rnd(-2, 2), rnd(1, 3), rnd(-2, 2), .8, .14, .02, .8, .95, 1); }
/* camera: the throne hall keeps the camera inside, the long fall looks down */
let bmCamP = null;
function bmCamera(rdt) { if (!BM || BM.R !== REALM || G.mode !== 'play') { bmCamP = null; return false; }
  if (BM.ph === 'fall' && G.view === '3p') { const f = vec(Math.sin(cam.yaw), 0, Math.cos(cam.yaw)), want = vec(P.pos.x - f.x * 3.6, P.pos.y + 8.5, P.pos.z - f.z * 3.6); bmCamP = bmCamP || camera.position.clone(); bmCamP.lerp(want, 1 - Math.exp(-7 * rdt));
    camE.setPosition(bmCamP.x, bmCamP.y, bmCamP.z); camE.lookAt(P.pos.x + f.x * 2, P.pos.y - 12, P.pos.z + f.z * 2); return true; }
  bmCamP = null;
  if (BM.cz && BM.hall) { const H = BM.hall, Z = BM.cz; if (P.pos.x > H.x0 - .5 && P.pos.x < H.x1 + .5 && P.pos.z > H.z0 - .5 && P.pos.z < H.z1 + .5 && P.pos.y < BM.C.h + 14) { const c = camE.getPosition(), x = clamp(c.x, Z.ox + Z.x0, Z.ox + Z.x1), y = clamp(c.y, Z.oy + Z.y0, Z.oy + Z.y1), z = clamp(c.z, Z.z0, Z.z1);
      if (x !== c.x || y !== c.y || z !== c.z) camE.setPosition(x, y, z); } }
  return false; }
