
/* ================= the Drowned Deep ================= */
function G_dome(r, ws, hs, th1) { const p = [], n = [], u = [], i = [];
  for (let y = 0; y <= hs; y++) { const v = y / hs, th = v * th1; for (let x = 0; x <= ws; x++) { const uu = x / ws, ph = uu * TAU, nx = -Math.cos(ph) * Math.sin(th), ny = Math.cos(th), nz = Math.sin(ph) * Math.sin(th); p.push(nx * r, ny * r, nz * r); n.push(nx, ny, nz); u.push(uu, 1 - v); } }
  for (let y = 0; y < hs; y++) for (let x = 0; x < ws; x++) { const a = y * (ws + 1) + x, b = a + ws + 1; if (y !== 0) i.push(a, b, a + 1); i.push(a + 1, b, b + 1); } return { p, n, u, i }; }
const CLAMG = G_dome(1, 18, 8, Math.PI / 2), PEARLG = G_sphere(1, 16, 12), JELLYG = G_dome(.7, 14, 7, Math.PI * .55);
const KELPG = (() => { const p = [], n = [], u = [], i = []; for (let j = 0; j <= 12; j++) { const y = j / 12, a = y * 2.6; for (const sx of [-.275, .275]) { const x = sx * (1 - y * .35); p.push(x * Math.cos(a), y, x * Math.sin(a)); n.push(0, 0, 1); u.push(sx > 0 ? 1 : 0, y); } }
  for (let j = 0; j < 12; j++) { const q = j * 2; i.push(q, q + 1, q + 3, q, q + 3, q + 2); } return calcNormals({ p, n, u, i }); })();
const FISHG = (() => { const b = new MB(); b.add(G_cyl(0, .15, .62, 6, true), 0, 0, 0, 1, 1, 1, 0, Math.PI / 2); b.add(G_cyl(0, .13, .22, 4, true), 0, 0, -.38, 1, 1, 1, 0, -Math.PI / 2);
  return flatG({ p: b.p, n: b.n, u: b.u, i: b.i }); })();
/* kelp sways from its base; aSway holds how far up the blade a vertex sits */
RM.kelp = setChunks(std({ roughness: .62, vc: true, double: true }), { litUserDeclarationVS: 'attribute float aSway;uniform float uWT;',
  transformCoreVS: displaceVS('{float kh=aSway;float kph=localPos.x*.31+localPos.z*.17;localPos.x+=sin(uWT*1.1+kph+kh*2.2)*kh*kh*1.1;localPos.z+=cos(uWT*.8+kph*1.7+kh*1.6)*kh*kh*.8;}') });
RM.kelp.setAttribute('aSway', pc.SEMANTIC_ATTR10); RM.kelp.update();
RM.coral = setChunks(std({ roughness: .75, vc: true }), { emissivePS: 'uniform vec3 material_emissive;uniform float material_emissiveIntensity;void getEmission(){dEmission=dAlbedo*.24;}' });
RM.fish = [[.6, .75, .85], [1, .55, .2], [.95, .85, .4], [.5, .9, .8]].map(c => std({ color: c, metalness: .55, roughness: .3 }));
RM.jelly = [[1, .4, .9], [.6, .5, 1], [.3, 1, .95]].map(c => unlit({ color: c, add: true, opacity: .6 }));
RM.surf = (() => { const m = procMat(`vec2 sp=vPositionW.xz*.03+vec2(uWT*.018,uWT*.011);float n=lf(sp*2.)*.6+lf(sp*5.3+vec2(uWT*.04,0.))*.4;col=mix(vec3(.03,.26,.3),vec3(.5,1.,.95),smoothstep(.46,.82,n));`, { rough: 1 });
  m.useFog = false; m.cull = pc.CULLFACE_NONE; m.opacity = .92; m.blendType = pc.BLEND_NORMAL; m.depthWrite = false; m.update(); return m; })();
RM.shaft = (() => { const m = shaderMat({ uniqueName: 'svShaft', attributes: { vertex_position: pc.SEMANTIC_POSITION, vertex_texCoord0: pc.SEMANTIC_TEXCOORD0 },
  vertexGLSL: `attribute vec3 vertex_position;attribute vec2 vertex_texCoord0;uniform mat4 matrix_model;uniform mat4 matrix_view;uniform mat4 matrix_projection;varying vec2 vUv;varying float vF;
    void main(){vUv=vertex_texCoord0;vec4 mv=matrix_view*matrix_model*vec4(vertex_position,1.);vF=clamp(-mv.z/90.,0.,1.);gl_Position=matrix_projection*mv;}`,
  fragmentGLSL: `#include "tonemappingPS"
#include "gammaPS"
precision highp float;uniform float uWT;varying vec2 vUv;varying float vF;void main(){float a=smoothstep(0.,.45,vUv.y)*(1.-smoothstep(.8,1.,vUv.y));a*=.5+.5*sin(vUv.x*6.2832*3.+uWT*.6);a*=(1.-vF)*.13;gl_FragColor=vec4(gammaCorrectOutput(toneMap(vec3(.55,1.,.95)*a)),1.);}` });
  m.blendType = pc.BLEND_ADDITIVE; m.depthWrite = false; m.cull = pc.CULLFACE_NONE; m.update(); return m; })();
RM.aStone = std({ map: TX.bricks, normalMap: TX.bricksN, color: 0x7a9c98, roughness: .84 }); RTILE.aStone = 2.4;
RM.shell = std({ color: 0xd8cce0, roughness: .32, metalness: .3, double: true });
RM.pearl = std({ color: 0xffffff, emissive: 0xffd8f0, ei: 1.6, roughness: .12, metalness: .2 });
RM.vent = std({ color: 0x200804, emissive: 0xff5a10, ei: 2.4, roughness: .3 });
RM.ring = unlit({ color: 0xffffff, add: true, opacity: .9 });
const SHAFTG = G_cyl(2.4, 6.5, 80, 14, false, 40);
/* a set of moving copies drawn with hardware instancing */
function instSet(mesh, mat, n, parent, cast) { const vf = pc.VertexFormat.getDefaultInstancingFormat(device), vb = new pc.VertexBuffer(device, vf, n, { usage: pc.BUFFER_DYNAMIC }), mi = new pc.MeshInstance(mesh, mat);
  mi.setInstancing(vb); mi.instancingCount = 0; mi.cull = false; const e = new pc.Entity('inst'); e.addComponent('render', { meshInstances: [mi], castShadows: !!cast, receiveShadows: true }); parent.addChild(e);
  const buf = new Float32Array(n * 16), m = new pc.Mat4(), q = new pc.Quat(), v = new pc.Vec3(), s = new pc.Vec3(), E = { x: 0, y: 0, z: 0 };
  return { e, mi, vb, n, set(i, x, y, z, sx, sy, sz, ry = 0, rx = 0, rz = 0) { E.x = rx; E.y = ry; E.z = rz; eulerQ(E, 'XYZ', q); v.set(x, y, z); s.set(sx, sy, sz); m.setTRS(v, q, s); buf.set(m.data, i * 16); }, commit(c = n) { vb.setData(buf); mi.instancingCount = c; } }; }

REALMS.abyss = { id: 'abyss', name: 'The Drowned Deep', glyph: '海', hex: 0x2ad8c8, seed: 5151, rim: 0x2affd0, voidY: -60, under: true,
  atmos: atmos({ uZen: [.004, .05, .09], uHor: [.03, .22, .27], uWarm: [.1, .42, .48], uHalo: [.35, .8, .8], uDisc: [1.6, 2.4, 2.4], uGnd: [.01, .07, .09], uCl0: [.02, .12, .15], uCl1: [.05, .25, .3], uCov: [.5, .7, 0], uMoonK: 0, uAur: 0, uStar: 0,
    fog: [.025, .19, .22], fogD: .0125, hemiS: lin(0x5ad8e0), hemiG: lin(0x0c3038), hemiI: .95, keyC: lin(0xa8f4ff), keyI: 1.9, env: .55, exp: 1.12,
    lt: [[.55, .85, .7], [.85, .82, .72], [.6, .72, .74], [.95, .92, .82], [.62, .78, .8], [1, 1, 1]], lava: [-99, 0], g0: [.01, .06, .05], g1: [.06, .32, .24], leafC: lin(0x2a8a7a), barkC: lin(0x4a5a58), spirC: lin(0x70ffe8), spirE: lin(0x10d0ff), spirI: 1.4, snow: 0, flow: 0, caus: 1,
    grade: { sat: 1.12, con: 1.08, sh: [.85, 1, 1.1], hi: [.95, 1.05, 1.06], vig: .46, bloom: .85, thr: 1.0 } }),
  weather: { fall: -.16, sway: .5, col: [.7, .95, 1], col2: [.4, 1, .9], mix: .12, size: .05, op: .6, n: 1100 }, leaf: [0, 0, 0, 0, 1, 0, 0],
  layout(R) { R.base = (x, z) => { let h = (fbm(x / 80 + 11, z / 80 - 7) - .5) * 16 + (fbm(x / 22 + 3, z / 22 + 9) - .5) * 4 + 4; h += Math.sin(x * .09 + fbm(x / 40, z / 40) * 4) * .9;
      const tr = Math.abs(fbm(x / 120 - 3, z / 120 + 5, 3) - .5); h = lerp(h, -16, sstep(.05, .015, tr)); const r = Math.hypot(x, z); h += sstep(190, 285, r) * (60 + fbm(x / 40, z / 40) * 90); return h; };
    R.pads = [{ x: 0, z: 165, r: 12, cob: 2, spawn: 1 }, { x: 0, z: -110, r: 30, cob: 5 }, { x: -120, z: 30, r: 9, cob: 0 }, { x: 118, z: -15, r: 9, cob: 0, h: -14, b: 22 }, { x: -80, z: -70, r: 6, cob: 0 }, { x: 95, z: 105, r: 10, cob: 2 }, { x: -115, z: 120, r: 9, cob: 2 }, { x: 60, z: 30, r: 8, cob: 1 }, { x: -150, z: -60, r: 22, h: -34, b: 13, cob: 0 }];
    for (const p of R.pads) if (p.h == null) p.h = Math.max(1, R.base(p.x, p.z)); padsH(R); },
  rule(R, x, z, h, up, n1, o) { let g = 0, d = .2, r = 0, s = 2, cb = 0; const sg = sstep(.5, .62, fbm(x / 35 + 4, z / 35 - 6, 3)); g += sg * 1.6; s -= sg * .8; d += sstep(.55, .7, vnoise(x / 9, z / 9)) * .6;
    r += sstep(.86, .7, up) * 7 + sstep(-6, -14, h) * 2;
    for (const p of R.pads) { const dd = Math.hypot(x - p.x, z - p.z); if (dd < p.r && p.cob) { const k = sstep(p.r, p.r - 4, dd); cb += k * p.cob * sstep(.4, .62, vnoise(x / 2.3, z / 2.3)); s -= k; } }
    o.w[0] = Math.max(0, g); o.w[1] = d; o.w[2] = r; o.w[3] = Math.max(0, s); o.w[4] = cb; o.w[5] = 0; const k = .84 + .3 * n1; o.c[0] = k * .95; o.c[1] = k; o.c[2] = k * 1.02; o.gm = sg * 2.2 * sstep(.88, .94, up); },
  dress(R) { const rr = R.rng, P0 = R.pads, A = R.ab = { vents: [], bub: 0 };
    rb(R, 'surf').add(G_quadXZ(1000, 1000), 0, 64, 0, 1, 1, 1, 0, Math.PI); R.mats.surf = RM.surf;
    /* rock pillars; the tallest holds a pearl */
    const sp = [{ x: P0[4].x, z: P0[4].z, h: 24, w: 3.4 }]; let t = 0; while (sp.length < 22 && t < 900) { t++; const x = rr(-200, 200), z = rr(-200, 200); if (Math.hypot(x, z) > 200) continue;
      if (P0.some(p => Math.hypot(x - p.x, z - p.z) < p.r + 12) || sp.some(s => Math.hypot(x - s.x, z - s.z) < 26)) continue; sp.push({ x, z, h: rr(9, 22), w: rr(2, 3.4) }); }
    rspires(R, sp, 'obs'); R.spires = sp;
    /* the sunken temple */
    { const T = P0[1], x = T.x, z = T.z, h = T.h, S = 'aStone'; rbox(R, x - 25, x + 25, z - 25, z + 25, h - 2, h + .35, S);
      rbox(R, x - 12, x + 12, z - 17, z - 15.6, h, h + 9, S); rbox(R, x - 13.4, x - 12, z - 17, z + 9.4, h, h + 9, S); rbox(R, x + 12, x + 13.4, z - 17, z + 9.4, h, h + 9, S);
      rbox(R, x - 13.4, x - 3.6, z + 8, z + 9.4, h, h + 9, S); rbox(R, x + 3.6, x + 13.4, z + 8, z + 9.4, h, h + 9, S); rbox(R, x - 3.6, x + 3.6, z + 8, z + 9.4, h + 7.2, h + 9, S);
      { const gb = new MB(); gb.add(G_box(1, 1, 1, .5), 0, 0, 0, 7.2, 7.2, .9, 0, 0, 0, null, 2.4); const gmh = gb.mesh(); R.meshes.push(gmh); const gm = draw(gmh, RM.aStone, { name: 'templeGate', parent: R.group, cast: true }); gm.setPosition(x, h, z + 8.7);
        addBox(x - 3.6, x + 3.6, z + 8.25, z + 9.15, h, h + 7.2); R.tgate = { m: gm, box: BOXES[BOXES.length - 1], h, y0: h, o: 0 }; }
      for (let k = 0; k < 12; k++) { const a = k / 12 * TAU + .26, cx = x + Math.sin(a) * 20, cz = z + Math.cos(a) * 20, hh = k % 4 === 1 ? rr(3, 5) : rr(8, 12); rb(R, S).add(G_cyl(1, 1.15, 1, 12, true, .5), cx, h, cz, 1, hh, 1, rr(0, TAU), 0, 0, null, 0, TAU * 1.15 / 3.2); addCyl(cx, cz, 1.1, h, h + hh); if (hh > 7) addGP(cx, h + hh, cz); }
      rcyl(R, 1.1, 1.35, 1.4, 12, x, h + .35, z + 15, S); R.seal = { x, z: z + 15, y: h + 1.75 };
      R.sock = [-1, 0, 1].map(k => { const m = std({ color: 0x223038, emissive: 0xffd8f0, ei: 0, roughness: .2 }); R.ownMats.push(m); const e = draw(gmeshC('pearl', () => PEARLG), m, { name: 'socket', parent: R.group }); e.setPosition(x + k * .55, h + 1.9, z + 15 + .5); e.setLocalScale(.22, .22, .22); return { e, m, ei: -1 }; });
      R.court = { x, z: z - 4, y: h + .35 }; }
    /* giant clams with moon pearls */
    const clam = (x, z, y, s) => { const g = new pc.Entity('clam'); g.setPosition(x, y, z); R.group.addChild(g); const cm = gmeshC('clam', () => CLAMG);
      const lo = draw(cm, RM.shell, { parent: g, cast: true }); lo.setLocalScale(s * 1.4, s * .5, s * 1.4); lo.setLocalEulerAngles(180, 0, 0); lo.setLocalPosition(0, .3 * s, 0);
      const up = new pc.Entity('lid'); up.setLocalPosition(0, .3 * s, -s * 1.35); g.addChild(up); const um = draw(cm, RM.shell, { parent: up, cast: true }); um.setLocalScale(s * 1.4, s * .55, s * 1.4); um.setLocalPosition(0, 0, s * 1.35);
      const pe = draw(gmeshC('pearl', () => PEARLG), RM.pearl, { parent: g }); pe.setLocalPosition(0, s * .55, 0); pe.setLocalScale(s * .42, s * .42, s * .42); addCyl(x, z, s * 1.1, y - 1, y + .4 * s); return { g, up, pe, x, y, z, s, open: 0 }; };
    const top = sp[0].top; R.clams = [clam(P0[2].x + 2, P0[2].z, P0[2].h, 1.6), clam(P0[3].x, P0[3].z, P0[3].h, 1.6), clam(sp[0].x, sp[0].z, top, 1.1)];
    /* kelp forests */
    { const KN = 460, kb = rb(R, 'kelp'), sw = []; let k = 0; const cl = [[P0[2].x, P0[2].z, 44, 140]]; for (let i = 0; i < 6; i++) cl.push([rr(-170, 170), rr(-170, 170), rr(18, 30), rr(30, 55)]);
      for (const [cx, cz, cr, n] of cl) for (let i = 0; i < n && k < KN; i++) { const a = rr(0, TAU), r = Math.sqrt(rr(0, 1)) * cr, x = cx + Math.sin(a) * r, z = cz + Math.cos(a) * r; if (Math.hypot(x, z) > 205 || P0.some(p => Math.hypot(x - p.x, z - p.z) < p.r + 2)) continue; const h = terrainH(x, z);
        const sx = rr(.7, 1.3), sy = rr(6, 15), ry = rr(0, TAU), c = hsl(rr(.16, .3), rr(.4, .6), rr(.2, .34)); kb.add(KELPG, x, h - .2, z, sx, sy, 1, ry, 0, 0, c); for (let q = 0; q < KELPG.p.length / 3; q++) sw.push(KELPG.p[q * 3 + 1]); k++; }
      R.extra = { kelp: [[pc.SEMANTIC_ATTR10, new Float32Array(sw), 1]] }; }
    /* coral */
    { const shapes = [flatG(lumpyGeo(G_sphere(1, 10, 7), 31, 1.6, (v, d) => { v.multiplyScalar(d); v.y *= .7; })), flatG(lumpyGeo(G_cylS(1, 1, .12, 16, 1, true, 0), 37, 1.4, (v, d) => { v.x *= d; v.z *= d; })), flatG(lumpyGeo(G_cylS(.18, .24, 1, 7, 3, true, .5), 43, .6, (v, d) => { v.x *= d; v.z *= d; }))];
      const cb = rb(R, 'coral'); shapes.forEach((geo, si) => { const N = si === 2 ? 220 : 130; let k = 0, tries = 0; while (k < N && tries < N * 8) { tries++; const x = rr(-190, 190), z = rr(-190, 190); if (Math.hypot(x, z) > 195 || P0.some(p => Math.hypot(x - p.x, z - p.z) < p.r + 2)) continue;
          const h = terrainH(x, z); if (h < -12 && si !== 2) continue; const sc = si === 0 ? rr(.6, 1.9) : si === 1 ? rr(.7, 1.6) : rr(.8, 1.8), sy = sc * (si === 2 ? rr(1, 2.2) : 1), ry = rr(0, TAU);
          const hue = [rr(.9, 1.02), rr(.03, .1), rr(.55, .78), rr(.12, .16)][Math.floor(rr(0, 4))] % 1;
          if (si === 1) cb.add(geo, x, h - .15 + .9 * sc, z, sc, sc, sc, ry, Math.PI / 2, 0, hsl(hue, rr(.55, .85), rr(.42, .6))); else cb.add(geo, x, h - .15, z, sc, sy, sc, ry, 0, 0, hsl(hue, rr(.55, .85), rr(.42, .6))); k++; } }); }
    /* fish, jellyfish and light shafts move every frame */
    A.schools = []; for (let i = 0; i < 4; i++) A.schools.push({ cx: rr(-120, 120), cz: rr(-120, 120), R0: rr(25, 60), w: rr(.04, .08) * (i % 2 ? 1 : -1), y: rr(6, 16), ph: rr(0, TAU) });
    A.jl = []; for (let i = 0; i < 40; i++) A.jl.push({ x: rr(-180, 180), z: rr(-180, 180), y: rr(4, 30), s: rr(.6, 1.4), ph: rr(0, TAU), v: rr(.3, .8) });
    for (let i = 0; i < 9; i++) { const x = rr(-170, 170), z = rr(-170, 170); A.vents.push({ x, z, y: terrainH(x, z) }); }
    /* camps and relics: a high pillar, a guarded reef and the back of the temple */
    R.camps = [campOf(P0[5].x, P0[5].z, ['grunt', 'grunt', 'thrower']), campOf(P0[6].x, P0[6].z, ['grunt', 'brute', 'grunt']), campOf(P0[7].x, P0[7].z, ['grunt', 'thrower', 'grunt', 'grunt'], 0)];
    makeRelic(R, sp[1].x, sp[1].top, sp[1].z, 0x9ffff0, -1, false); makeRelic(R, P0[7].x, P0[7].h, P0[7].z, 0x9ffff0, 2); makeRelic(R, P0[1].x, P0[1].h + .35, P0[1].z - 21, 0x9ffff0);
    rrocks(R, 150, (x, z) => { if (R.pads.some(p => Math.hypot(x - p.x, z - p.z) < p.r + 3)) return 0; return R.rng() < .85 ? R.rng(.4, 1.6) : R.rng(1.8, 3.4); }, [.5, .6, .6]);
    R.trees = []; R.hard = (x, z) => Math.hypot(x - P0[1].x, z - P0[1].z) < 25; R.spawn = P0[0]; },
  /* after baking: the kelp sway stream and the moving pieces */
  after(R) { const A = R.ab;
    A.fish = RM.fish.map(mt => instSet(gmeshC('fish', () => FISHG), mt, 32, R.group, false)); A.jelly = RM.jelly.map(mt => instSet(gmeshC('jelly', () => JELLYG), mt, 14, R.group, false));
    A.shafts = []; for (let i = 0; i < 7; i++) { const e = draw(gmeshC('shaft', () => SHAFTG), RM.shaft, { name: 'shaft', parent: R.group, recv: false }); e.render.meshInstances[0].cull = false; A.shafts.push(e); } } };
RNOCAST.add('surf'); RNOCAST.add('kelp');
function hsl(h, s, l) { const f = n => { const k = (n + h * 12) % 12, a = s * Math.min(l, 1 - l); return l - a * Math.max(-1, Math.min(k - 3, 9 - k, 1)); }; return [f(0), f(8), f(4)].map(s2l); }
function abyssTick(dt) { const R = REALM, A = R && R.ab; if (!A || !A.fish) return; const t = G.t;
  A.schools.forEach((s, i) => { const a0 = s.ph + t * s.w, cx = s.cx + Math.sin(a0) * s.R0, cz = s.cz + Math.cos(a0) * s.R0, cy = terrainH(cx, cz) + s.y + Math.sin(t * .3 + i) * 2, dir = Math.atan2(Math.cos(a0), -Math.sin(a0)) + (s.w < 0 ? Math.PI : 0), F = A.fish[i];
    for (let k = 0; k < 32; k++) { const a = k * 2.4 + t * 1.4, rad = 1.6 + (k % 5) * .55, x = cx + Math.sin(a) * rad * .6 + Math.sin(dir) * ((k % 7) - 3) * .5, z = cz + Math.cos(a) * rad * .6 + Math.cos(dir) * ((k % 7) - 3) * .5, y = cy + Math.sin(a * 1.7 + k) * 1.1; F.set(k, x, y, z, 1, 1, 1, dir + Math.sin(t * 6 + k) * .15); }
    F.commit(); });
  const jc = [0, 0, 0]; A.jl.forEach((j, i) => { j.y += dt * j.v * (.6 + .4 * Math.sin(t * 1.8 + j.ph)); if (j.y > 40) j.y = 3; const p = .5 + .5 * Math.sin(t * 2.2 + j.ph), g = terrainH(j.x, j.z), c = i % 3;
    A.jelly[c].set(jc[c]++, j.x + Math.sin(t * .3 + j.ph) * 2, g + j.y, j.z, j.s * (1 + .16 * p), j.s * (1 - .12 * p), j.s * (1 + .16 * p), t * .2 + j.ph); });
  A.jelly.forEach((J, c) => J.commit(jc[c]));
  for (let i = 0; i < 7; i++) { const a = i / 7 * TAU + t * .015, d = 18 + (i % 3) * 17, e = A.shafts[i], s = 1 + (i % 2) * .4; e.setPosition(P.pos.x + Math.sin(a) * d, terrainH(P.pos.x, P.pos.z) - 6, P.pos.z + Math.cos(a) * d); e.setLocalEulerAngles(-.12 * 57.3, 0, .18 * 57.3); e.setLocalScale(s, 1, s); }
  A.bub -= dt; if (A.bub <= 0) { A.bub = .08; const v = A.vents[Math.floor(Math.random() * A.vents.length)]; glows.emit(v.x + rnd(-.4, .4), v.y + .3, v.z + rnd(-.4, .4), rnd(-.2, .2), rnd(1.6, 3), rnd(-.2, .2), 3.2, .14, .01, .7, .95, 1); }
  if (Math.random() < .35 && P.state !== 'dead') { const hp = P.rig.wpos('head'); glows.emit(hp.x + rnd(-.08, .08), hp.y + .12, hp.z + rnd(-.08, .08), rnd(-.2, .2), rnd(1, 2), rnd(-.2, .2), 1.8, .08, .01, .8, .95, 1); } }
function uwStroke() { if (P.gr) return true; if (G.t < (P.strokeT || 0)) return true; P.strokeT = G.t + .2; P.swU = 0; P.stkT = P.t; P.stkN = (P.stkN | 0) + 1; P.state = 'free'; P.glide = false; P.plunge = false; P.vel.y = Math.min(7, Math.max(P.vel.y, 0) + 4.4);
  const md = moveDir(), dir = md[0], im = md[1]; if (im > .2) { P.vel.x += dir.x * 2.2; P.vel.z += dir.z * 2.2; } if (AU.ctx) tone('sine', 260, 420, .25, .06); for (let i = 0; i < 5; i++) glows.emit(P.pos.x + rnd(-.3, .3), P.pos.y + .6, P.pos.z + rnd(-.3, .3), rnd(-.5, .5), rnd(.5, 1.5), rnd(-.5, .5), 1.2, .1, .02, .8, .95, 1);
  if (!G.toldSw) { G.toldSw = 1; floatText('Underwater · tap 泳 to swim up', vec(P.pos.x, P.pos.y + 2.4, P.pos.z), true, '#bff6ff'); } return true; }

/* ================= swimming underwater ================= */
/* cyclic Catmull-Rom over keyframes [u, ...values]; writes into out */
function crKey(K, u, out) { const n = K.length; u = ((u % 1) + 1) % 1; let i = n - 1; for (let j = 0; j < n - 1; j++) if (u < K[j + 1][0]) { i = j; break; }
  const u0 = K[i][0], u1 = i === n - 1 ? K[0][0] + 1 : K[i + 1][0], s = (u - u0 + (u < u0 ? 1 : 0)) / Math.max(1e-4, u1 - u0);
  const p0 = K[(i - 1 + n) % n], p1 = K[i], p2 = K[(i + 1) % n], p3 = K[(i + 2) % n], s2 = s * s, s3 = s2 * s;
  for (let c = 1; c < p1.length; c++) { const a = p0[c], b = p1[c], d = p2[c], e = p3[c]; out[c - 1] = .5 * (2 * b + (-a + d) * s + (2 * a - 5 * b + 4 * d - e) * s2 + (-a + 3 * b - 3 * d + e) * s3); } return out; }
/* breaststroke pull-out: pull to the thighs, glide, hands up under the chest, reach, frog kick, streamline */
const ARMN = [[0, -2.8, .3, -.05, 0], [.1, -2.7, .7, -.25, -.3], [.24, -1.45, .95, -1.35, .15], [.36, .15, .3, -.25, 0], [.5, .22, .14, -.12, 0], [.64, -.7, .38, -2.05, .1], [.78, -2.2, .3, -1, 0], [.9, -2.78, .3, -.1, 0]];
const LEGN = [[0, .06, .03, .08], [.3, .02, .04, .14], [.52, 0, .05, .2], [.64, -.4, .2, 1.15], [.72, -.85, .34, 1.85], [.8, -.3, .52, .6], [.88, .1, .06, .05]];
const BODN = [[0, 0, 0, 0], [.24, -.14, -.18, -.08], [.4, -.05, -.05, -.04], [.7, .1, .04, .05], [.85, 0, 0, .02]];
const ARMW = [[0, -.25, -.05, 0], [.12, .1, .5, -.1], [.26, .9, .7, -.45], [.38, 1.7, .35, -.15], [.52, 1.75, .25, -.1], [.66, 1, .3, -1.1], [.8, .15, .1, -.4], [.9, -.22, -.05, -.05]];
const LEGW = [[0, .05, .02], [.52, .02, .04], [.66, -.45, .18], [.74, -.75, .28], [.82, -.2, .4], [.9, .08, .04]];
const CRO = [0, 0, 0, 0], CRL = [0, 0, 0], CRB = [0, 0, 0];
function uwSwimming() { return G.uw && P.air && !P.glide && !P.gr && !P.ledge && !P.vault && !P.plunge && P.rollT <= 0 && (P.state === 'free' || P.state === 'throw'); }
/* the swimming body: S holds the stroke clock (the player or an ally), t is that body's own time */
function uwPose(b, wiz, S, hs, vy, dt, t, kn) {
  const mv = sm01((hs - .5) / 2.6), sinceS = t - (S.stkT ?? -9), stW = sinceS < .8 ? 1 : 1 - sm01((sinceS - .8) / .25), wC = Math.max(mv, stW), tr = 1 - wC;
  S.swU = (S.swU || 0) + dt / (stW > .5 ? .95 : lerp(1.35, 1.02, mv)); const u = S.swU;
  const sink = sm01((-vy - 1.5) / 3) * tr;
  crKey(BODN, u, CRB); S.uwP = lerp(.08 + .05 * Math.sin(t * 1.7), Math.min(1.55, Math.atan2(hs, Math.max(vy, -4) * .35 + 1.1)) + CRB[2] * wC, wC);
  if (!wiz) {
    crKey(ARMN, u, CRO); const ax = CRO[0], az = CRO[1], fx = CRO[2], ay = CRO[3];
    const sc = t * 3.4, ts = Math.sin(sc);
    b.armL.rotation.x += wC * ax + tr * (-.45 + .12 * Math.sin(sc + 1.2) - .45 * sink); b.armR.rotation.x += wC * ax + tr * (-.45 + .12 * Math.sin(sc + .4) - .45 * sink);
    b.armL.rotation.z += wC * (az - .09) + tr * (.62 + .1 * ts + .6 * sink); b.armR.rotation.z -= wC * (az - .09) + tr * (.62 + .1 * ts + .6 * sink);
    b.armL.rotation.y += wC * ay + tr * .5 * ts; b.armR.rotation.y -= wC * ay + tr * .5 * ts;
    b.foreL.rotation.x += wC * (fx + .15) + tr * (-.55 + .1 * ts); b.foreR.rotation.x += wC * (fx + .15) + tr * (-.55 - .1 * ts);
    crKey(LEGN, u, CRL); const eg = t * 4.2, fl = .07 * Math.sin(u * TAU * 3) * (1 - sm01((u - .5) / .1));
    const leg = kn ? .75 : 1;
    for (const [th, sh, sg, ph] of [[b.thighL, b.shinL, 1, 0], [b.thighR, b.shinR, -1, Math.PI]]) {
      th.rotation.x += leg * (wC * (CRL[0] + fl * sg) + tr * (-.5 + .24 * Math.sin(eg + ph) - .15 * sink));
      th.rotation.z += sg * leg * (wC * CRL[1] + tr * (.28 + .12 * Math.sin(eg + ph + 1.6)));
      sh.rotation.x += leg * (wC * CRL[2] + tr * (1.05 + .38 * Math.sin(eg + ph + .9) - .5 * sink)); }
    b.spine.rotation.x += wC * CRB[0] + tr * .07; b.chest.rotation.x += wC * CRB[0] * .5; }
  else {
    crKey(ARMW, u, CRO); const sc = t * 3.2, ts = Math.sin(sc);
    b.armL.rotation.x += wC * CRO[0] + tr * (1.45 + .15 * Math.sin(sc + 1) - .9 * sink); b.armL.rotation.z += wC * CRO[1] + tr * (.25 + .1 * ts); b.armL.rotation.y += tr * .45 * ts; b.foreL.rotation.x += wC * CRO[2] + tr * -.35;
    crKey(LEGW, u, CRL); const eg = t * 3.8;
    b.thighL.rotation.x += wC * CRL[0] + tr * (-.32 + .2 * Math.sin(eg)); b.thighR.rotation.x += wC * CRL[0] + tr * (-.32 + .2 * Math.sin(eg + Math.PI));
    b.thighL.rotation.z += wC * CRL[1] + tr * .12; b.thighR.rotation.z -= wC * CRL[1] + tr * .12;
    if (b.book) { b.book.position.y += .08 * Math.sin(t * 1.3); b.book.position.z -= .12 * wC; b.book.rotation.x += .25 * Math.sin(t * 1.1) - .3 * wC; b.book.rotation.z += .15 * Math.sin(t * .9); }
    b.spine.rotation.x += wC * CRB[0] + tr * .05; }
  b.head.rotation.x += -S.uwP * .72 + wC * CRB[1] + tr * (.05 * Math.sin(t * .7)); b.head.rotation.y += tr * .35 * Math.sin(t * .37) * Math.sin(t * .23);
  S.uwY = tr * (.06 * Math.sin(t * 1.7)); return u; }
/* player hook: runs after the base pose */
function uwPlayerPose(b, wiz, ground, sp, dt) { const kn = P.cls === 'knight';
  P.uwK = lerp(P.uwK || 0, P.uwS ? 1 : 0, 1 - Math.exp(-10 * dt)); P.uwY = 0;
  if (P.uwS) { const hs = Math.hypot(P.vel.x, P.vel.z), u0 = (P.swU || 0) % 1, u = uwPose(b, wiz, P, hs, P.vel.y, dt, P.t, kn) % 1;
    const yr = angDiff(P.uwYaw ?? P.yaw, P.yaw) / Math.max(dt, 1e-3); P.uwYaw = P.yaw; P.uwR = lerp(P.uwR || 0, clamp(-yr * .09, -.4, .4) * sm01((hs - 1) / 3), 1 - Math.exp(-5 * dt));
    P.uwY = P.uwY || 0;
    if (u0 < .2 && u >= .2 && (hs > 1.2 || P.t - P.stkT < .8) && P.rig.visible) { for (const h of wiz ? ['hand'] : ['handR', 'foreL']) { const hp = P.rig.wpos(h); for (let i = 0; i < 3; i++) glows.emit(hp.x + rnd(-.1, .1), hp.y, hp.z + rnd(-.1, .1), rnd(-.3, .3), rnd(.6, 1.4), rnd(-.3, .3), 1.4, .07, .01, .8, .95, 1); } } }
  else { P.uwR = lerp(P.uwR || 0, 0, .2); P.uwYaw = P.yaw; }
  if (G.uw && ground) { const f = .5 + .5 * Math.sin(P.t * 1.4); b.armL.rotation.z += .2 + .12 * f; b.armR.rotation.z -= .2 + .12 * f; b.armL.rotation.x -= .12; b.armR.rotation.x -= .12; P.uwY = .03 * Math.sin(P.phase * 2); }
  if (P.uwS) P.uwY = P.uwY || 0;
  if (P.skyF) skyPose(b, wiz, dt); }
/* water drag: strokes surge you forward, then the water slows you back to swimming pace */
function uwDrag(dt, im) { const hs = Math.hypot(P.vel.x, P.vel.z), tg = im > .15 ? RUNS[P.cls] * .88 * im : 0;
  if (hs > tg && hs > .01) { const n = tg + (hs - tg) * Math.exp(-(im > .15 ? 1.8 : 1.1) * dt); P.vel.x *= n / hs; P.vel.z *= n / hs; P.spd = n; }
  if (P.vel.y > 5) P.vel.y = 5 + (P.vel.y - 5) * Math.exp(-3 * dt); }
