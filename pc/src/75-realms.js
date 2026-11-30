
/* ================= realms: four worlds behind the stone gates ================= */
let RS = {};
const RNG = sd => { let s = sd; return (a = 0, b = 1) => { s = (s * 16807) % 2147483647; return a + (b - a) * ((s - 1) / 2147483646); }; };
const lin = hexLin;
const myWorld = () => REALM ? REALM.id : 'vale';

/* ---------- geometry ---------- */
/* a unit box with its base at y=0, subdivided so it can be made lumpy */
function G_boxS(sx, sy, sz) { const p = [], n = [], u = [], i = [];
  const F = [[[1, 0, 0], [0, 0, -1], [0, 1, 0], sz, sy], [[-1, 0, 0], [0, 0, 1], [0, 1, 0], sz, sy], [[0, 1, 0], [1, 0, 0], [0, 0, -1], sx, sz], [[0, -1, 0], [1, 0, 0], [0, 0, 1], sx, sz], [[0, 0, 1], [1, 0, 0], [0, 1, 0], sx, sy], [[0, 0, -1], [-1, 0, 0], [0, 1, 0], sx, sy]];
  for (const [N, U, W, a, b] of F) { const base = p.length / 3;
    for (let jb = 0; jb <= b; jb++) for (let ja = 0; ja <= a; ja++) { const su = ja / a * 2 - 1, sv = jb / b * 2 - 1; p.push((N[0] + U[0] * su + W[0] * sv) * .5, (N[1] + U[1] * su + W[1] * sv) * .5 + .5, (N[2] + U[2] * su + W[2] * sv) * .5); n.push(N[0], N[1], N[2]); u.push(ja / a, jb / b); }
    for (let jb = 0; jb < b; jb++) for (let ja = 0; ja < a; ja++) { const q = base + jb * (a + 1) + ja; i.push(q, q + 1, q + a + 2, q, q + a + 2, q + a + 1); } }
  return { p, n, u, i }; }
/* a cylinder with height segments */
function G_cylS(rt, rb, h, seg, hs, caps = true, ty = 0) { const p = [], n = [], u = [], i = []; const sl = (rb - rt) / h, nl = Math.hypot(1, sl);
  for (let j = 0; j <= hs; j++) { const t = j / hs, r = lerp(rb, rt, t), y = -h / 2 + h * t; for (let k = 0; k <= seg; k++) { const a = k / seg * TAU, s = Math.sin(a), c = Math.cos(a); p.push(s * r, y + ty, c * r); n.push(s / nl, sl / nl, c / nl); u.push(k / seg, t); } }
  for (let j = 0; j < hs; j++) for (let k = 0; k < seg; k++) { const a = j * (seg + 1) + k, b = a + seg + 1; i.push(a, a + 1, b, a + 1, b + 1, b); }
  if (caps) for (const [r, y, ny] of [[rt, h / 2, 1], [rb, -h / 2, -1]]) { if (r <= 0) continue; const c0 = p.length / 3; p.push(0, y + ty, 0); n.push(0, ny, 0); u.push(.5, .5);
    for (let k = 0; k <= seg; k++) { const a = k / seg * TAU; p.push(Math.sin(a) * r, y + ty, Math.cos(a) * r); n.push(0, ny, 0); u.push(.5 + Math.sin(a) * .5, .5 + Math.cos(a) * .5); }
    for (let k = 0; k < seg; k++) ny > 0 ? i.push(c0, c0 + 1 + k, c0 + 2 + k) : i.push(c0, c0 + 2 + k, c0 + 1 + k); }
  return { p, n, u, i }; }
/* split every face so it shades flat, like cut crystal */
function flatG(g) { const p = [], n = [], u = [], i = [];
  for (let k = 0; k < g.i.length; k += 3) { const ids = [g.i[k], g.i[k + 1], g.i[k + 2]], A = ids.map(q => [g.p[q * 3], g.p[q * 3 + 1], g.p[q * 3 + 2]]);
    const ux = A[1][0] - A[0][0], uy = A[1][1] - A[0][1], uz = A[1][2] - A[0][2], vx = A[2][0] - A[0][0], vy = A[2][1] - A[0][1], vz = A[2][2] - A[0][2]; let nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx; const l = Math.hypot(nx, ny, nz) || 1;
    ids.forEach((q, j) => { p.push(A[j][0], A[j][1], A[j][2]); n.push(nx / l, ny / l, nz / l); u.push(g.u[q * 2] || 0, g.u[q * 2 + 1] || 0); i.push(p.length / 3 - 1); }); }
  return { p, n, u, i }; }
const GG = {
  pil: lumpyGeo(G_boxS(2, 6, 2), 61, .35, (v, d) => { v.x *= d; v.z *= d; }),
  lin: lumpyGeo(G_boxS(6, 2, 2), 67, .3, (v, d) => { v.y *= d; v.z *= d; }),
  ped: lumpyGeo(G_cylS(.85, 1.05, 1, 10, 3, true, .5), 71, .3, (v, d) => { v.x *= d; v.z *= d; }),
  spire: lumpyGeo(G_cylS(1, 1, 1, 14, 14, true, .5), 7, 1.4, (v, d) => { const k = (1.25 - .55 * v.y) * d; v.x *= k; v.z *= k; }),
  gem: G_octa(.45), ring: G_torus(.85, .035, 6, 40), beam: G_cyl(.22, .45, 140, 10, false, 70),
  xtal: flatG(G_lathe([[0, 0], [1, 0], [1, .78], [0, 1]], 6)), xcol: flatG(G_lathe([[0, 0], [1, 0], [1, 1], [.001, 1]], 6)) };
const ROCKG = [0, 1, 2].map(k => lumpyGeo(G_sphere(1, 18, 12), 101 + k * 17, 1, (v, d) => { v.multiplyScalar(d); if (v.y < -.25) v.y = -.25 + (v.y + .25) * .3; v.y *= .72; }));
const GM_ = {}; /* reusable meshes for small dynamic pieces */
const gmeshC = (k, f) => GM_[k] || (GM_[k] = gmesh(f()));

/* ---------- materials ---------- */
const NOISE_GLSL = `float lh(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
float ln(vec2 p){vec2 i=floor(p);vec2 f=fract(p);f=f*f*(3.-2.*f);return mix(mix(lh(i),lh(i+vec2(1.,0.)),f.x),mix(lh(i+vec2(0.,1.)),lh(i+vec2(1.,1.)),f.x),f.y);}
float lf(vec2 p){float s=0.;float a=.5;for(int i=0;i<4;i++){s+=a*ln(p);p=p*2.07+vec2(3.1,1.7);a*=.5;}return s;}`;
const SNOWU = device.scope.resolve('uSnow'); SNOWU.setValue(0);
/* snow settles on the up-facing parts of a material while uSnow is on */
function snowify(m, amt = 1) { const code = CHUNKS.get('diffusePS').replace(/}\s*$/, `if(uSnow>0.){vec3 snP=vPositionW;float snN=fract(sin(dot(floor(snP*2.7),vec3(12.9898,78.233,37.719)))*43758.5453);float snK=uSnow*smoothstep(.2,.7,normalize(vNormalW).y+snN*.3-.15);dAlbedo=mix(dAlbedo,vec3(.84,.88,.95),snK*${amt.toFixed(2)});}\n}`);
  return setChunks(m, { diffusePS: 'uniform float uSnow;\n' + code }); }
/* glowing world-space patterns (lava, cloud sea): emission only */
function procMat(frag, o = {}) { const m = std({ color: 0x000000, roughness: o.rough ?? .6 }); return setChunks(m, { litUserDeclarationPS: 'uniform float uWT;\n' + NOISE_GLSL,
  emissivePS: `uniform vec3 material_emissive;uniform float material_emissiveIntensity;void getEmission(){vec3 col=vec3(0.);${frag}dEmission=col;}` }); }
const RM = {
  lava: procMat(`vec2 lp=vPositionW.xz;float n1=lf(lp*.05+vec2(uWT*.022,uWT*.015));float n2=lf(lp*.19-vec2(uWT*.045,-uWT*.03)+n1*2.2);
    float crust=smoothstep(.5,.67,n2*.75+n1*.35);float hot=pow(1.-crust,2.);vec3 lc=mix(vec3(1.5,.24,.03),vec3(3.4,1.35,.28),smoothstep(.35,.78,n1));
    col=mix(lc*(.82+.28*sin(uWT*1.3+n1*9.)),vec3(.05,.03,.025)+vec3(.4,.07,.012)*hot,crust);`, { rough: .35 }),
  cloud: procMat(`vec2 cp=vPositionW.xz*.0045+vec2(uWT*.0035,uWT*.0016);float n=lf(cp*3.)*.62+lf(cp*9.+vec2(lf(cp*5.),0.))*.38;col=mix(vec3(.55,.6,.72),vec3(1.05,1.03,1.),smoothstep(.32,.72,n))*.92;`, { rough: 1 }),
  obs: std({ map: TX.rock, normalMap: TX.rockN, color: 0x403840, roughness: .3, metalness: .2 }),
  basalt: snowify(std({ map: TX.bricks, normalMap: TX.bricksN, color: 0x6a5a56, roughness: .9 })),
  ice: std({ color: 0xcfe8f8, roughness: .08, normalMap: TX.waterN, bump: .16, emissive: 0x0c2236, ei: 1 }),
  crystal: std({ color: 0x9fd6ff, roughness: .05, metalness: .1, opacity: .86, emissive: 0x1d5a8c, ei: .55 }),
  tower: snowify(std({ map: TX.bricks, normalMap: TX.bricksN, roughness: .9 })),
  bricksS: snowify(std({ map: TX.bricksP, normalMap: TX.bricksN, roughness: .82 })),
  bricksCyl: std({ map: TX.bricksP, normalMap: TX.bricksN, roughness: .82 }),
  rock: snowify(std({ map: TX.rock, normalMap: TX.rockN, roughness: .9, vc: true }), .8),
  grassTop: MAT.grassTop };
RM.ice.normalMapTiling = new pc.Vec2(26, 26); RM.ice.update();
const RTILE = { obs: 3.5, basalt: 2.4, tower: 0, bricksS: 1.6, rock: 3.5, grassTop: 4 };
const RNOCAST = new Set(['lava', 'cloud', 'ice']);
/* a per-realm bucket of baked meshes, one per material */
const rb = (R, k) => R.mb[k] || (R.mb[k] = new MB());
function bakeRealm(R) { for (const k in R.mb) { if (R.mb[k].empty) continue; const m = R.mb[k].mesh(R.extra && R.extra[k]); R.meshes.push(m); draw(m, R.mats[k] || RM[k], { name: k, parent: R.group, cast: !RNOCAST.has(k) }); } R.mb = {}; }
/* a swirling portal sheet */
const PORTALM = {};
function portalMat(hex) { if (PORTALM[hex]) return PORTALM[hex]; const m = shaderMat({ uniqueName: 'svPortal', attributes: { vertex_position: pc.SEMANTIC_POSITION, vertex_texCoord0: pc.SEMANTIC_TEXCOORD0 },
  vertexGLSL: `attribute vec3 vertex_position;attribute vec2 vertex_texCoord0;uniform mat4 matrix_model;uniform mat4 matrix_viewProjection;varying vec2 vUv;void main(){vUv=vertex_texCoord0;gl_Position=matrix_viewProjection*matrix_model*vec4(vertex_position,1.);}`,
  fragmentGLSL: `#include "tonemappingPS"
#include "gammaPS"
precision highp float;uniform float uWT;uniform vec3 uC;varying vec2 vUv;${NOISE_GLSL}
void main(){vec2 p=vUv*2.-1.;p.y*=1.08;float r=length(p*vec2(1.,.66));float a=atan(p.y,p.x);float sw=a+r*5.-uWT*1.7;
  float n=lf(vec2(cos(sw),sin(sw))*1.6+r*3.-uWT*.35);float edge=smoothstep(1.,.86,r);float rim=smoothstep(.78,.95,r)*smoothstep(1.02,.95,r);
  vec3 col=uC*(.3+1.5*n)*edge+vec3(1.)*pow(smoothstep(.75,0.,r),3.)*.45+uC*rim*2.4;gl_FragColor=vec4(gammaCorrectOutput(toneMap(col)),clamp(edge*(.5+.5*n)+rim,0.,1.));}` });
  m.setParameter('uC', hexLin(hex)); m.blendType = pc.BLEND_NORMAL; m.depthWrite = false; m.cull = pc.CULLFACE_NONE; m.update(); return PORTALM[hex] = m; }

/* ---------- the look of a world: sky, fog, light, ground tints, grade ---------- */
const VALE_ATMOS = { uZen: [.018, .055, .72], uHor: [.62, .55, .88], uWarm: [1.7, .95, .5], uHalo: [1.6, 1.12, .7], uDisc: [24, 20, 14], uGnd: [.34, .3, .46], uCl0: [.42, .43, .92], uCl1: [2.05, 1.88, 1.7], uCov: [.6, .685, 1], uMoonK: 1, uAur: 0, uStar: 0,
  fog: [.52, .48, .84], fogD: .0027, hemiS: lin(0xc4bcec), hemiG: lin(0x94705a), hemiI: .9, keyC: lin(0xffc27e), keyI: 4.6, env: .8, exp: 1.1,
  lt: TERR.LT.map(c => c.slice()), lava: [-99, 0], g0: [.03, .085, .012], g1: [.3, .52, .07], leafC: [1, 1, 1], barkC: null, spirC: lin(0xa8c0ff), spirE: lin(0x2a46c0), spirI: .75, snow: 0, flow: 1, caus: 0,
  grade: { sat: 1.2, con: 1.12, sh: [1.0, .92, 1.07], hi: [1.1, 1.0, .86], vig: .26, bloom: .55, thr: 1.6 } };
const atmos = o => Object.assign({}, VALE_ATMOS, o);
const PC0 = { amb: [.2, .17, .27], sun: 1.85, sky: 1.15, sat: 1.14, con: 1.08, tint: [1, .97, .94], vig: .38, bloom: .03, thr: 1.2 };
let ATM = VALE_ATMOS;
function applyAtmos(A, noBake) { ATM = A; const V = VALE_ATMOS;
  for (const k of ['uZen', 'uHor', 'uWarm', 'uHalo', 'uDisc', 'uGnd', 'uCl0', 'uCl1', 'uCov', 'uMoonK', 'uAur', 'uStar']) { SKYU[k] = Array.isArray(A[k]) ? A[k].slice() : A[k]; skyMat.setParameter(k, SKYU[k]); }
  scene.fog.color = colS(A.fog); scene.fog.density = A.fogD; camE.camera.clearColor = colS(A.fog);
  const hm = (a, j) => (a.hemiS[j] * .65 + a.hemiG[j] * .35) * a.hemiI;
  scene.ambientLight = colS([0, 1, 2].map(j => PC0.amb[j] * hm(A, j) / hm(V, j)));
  sunE.light.color = colS(A.keyC); sunE.light.intensity = PC0.sun * A.keyI / V.keyI;
  scene.skyboxIntensity = PC0.sky * A.env / V.env; scene.exposure = A.exp;
  TERR.mat.setParameter('uLT[0]', A.lt.flat()); TERR.mat.setParameter('uLava', [A.lava[0], A.lava[1], G.t]); TERR.mat.setParameter('uCaus', A.caus || 0);
  grass.mat.setParameter('uG0', A.g0); grass.mat.setParameter('uG1', A.g1); grass.mat.setParameter('uFlow', A.flow);
  SNOWU.setValue(A.snow);
  const g = A.grade, gv = V.grade; CF.grading.saturation = PC0.sat * g.sat / gv.sat; CF.grading.contrast = PC0.con * g.con / gv.con;
  CF.grading.tint = new pc.Color(...[0, 1, 2].map(j => clamp(PC0.tint[j] * ((g.hi[j] + g.sh[j]) / (gv.hi[j] + gv.sh[j])), .6, 1.3)));
  CF.vignette.intensity = PC0.vig * g.vig / gv.vig; CF.bloom.intensity = (QUAL.lvl === 2 ? .02 : PC0.bloom) * g.bloom / gv.bloom; CF.bloom.threshold = PC0.thr * g.thr / gv.thr; CF.update();
  if (!noBake) bakeEnv(); }
/* realm tree materials, made once per realm */
const RTREE = {};
function realmTreeMats(def) { if (RTREE[def.id]) return RTREE[def.id]; const A = def.atmos, lc = A.leafC || [1, 1, 1], base = [0xc8d8a8, 0xb8cca0, 0x9cc49a, 0x94bc96, 0, 0xffefe0, 0xfff4ea];
  const leaf = base.map((h, v) => { if (!def.leaf[v]) return null; if (v === 4) { const m = treeMat(TX.leaves, A.spirC, true); m.emissive = colS(A.spirE); m.emissiveIntensity = A.spirI * .4; m.update(); return m; }
    return treeMat(v >= 5 ? TX.leavesA : TX.leaves, hexLin(h).map((c, j) => c * lc[j])); });
  return RTREE[def.id] = { leaf, bark: A.barkC ? barkMk(A.barkC) : barkMat }; }

/* ---------- falling snow, ash and embers, drifting pollen: points that follow the camera ---------- */
const WX = (() => { const N = 1500, sd = new Float32Array(N * 3); for (let i = 0; i < N * 3; i++) sd[i] = Math.random();
  const mesh = new pc.Mesh(device); mesh.setPositions(new Float32Array(N * 3)); mesh.setVertexStream(pc.SEMANTIC_ATTR8, sd, 3); mesh.update(pc.PRIMITIVE_POINTS);
  const m = shaderMat({ uniqueName: 'svWeather', attributes: { vertex_position: pc.SEMANTIC_POSITION, aS: pc.SEMANTIC_ATTR8 },
    vertexGLSL: `attribute vec3 vertex_position;attribute vec3 aS;uniform mat4 matrix_view;uniform mat4 matrix_projection;uniform float uWT,uFall,uSway,uSize,uScale,uMix;uniform vec3 uCamPos;varying float vK;varying float vA;
      void main(){vec3 B=vec3(42.,26.,42.);float em=step(1.-uMix,aS.x);vec3 p=aS*B+vertex_position;p.y-=uWT*uFall*(.55+.9*fract(aS.z*7.31))*(1.-2.2*em);
        p.x+=sin(uWT*.8+aS.z*40.)*uSway*(1.+em);p.z+=cos(uWT*.65+aS.y*33.)*uSway*(1.+em);vec3 o=uCamPos-B*.5;vec3 w=o+mod(p-o,B);
        vec4 mv=matrix_view*vec4(w,1.);gl_Position=matrix_projection*mv;vK=em;vA=1.-smoothstep(.36,.5,abs(w.y-uCamPos.y)/B.y);
        gl_PointSize=uSize*(.6+.8*fract(aS.y*13.7))*(1.+em*.6)*uScale/max(-mv.z,.6);}`,
    fragmentGLSL: `#include "tonemappingPS"
#include "gammaPS"
precision highp float;uniform vec3 uCol,uCol2;uniform float uOp;varying float vK;varying float vA;void main(){float d=length(gl_PointCoord-.5);if(d>.5)discard;float a=smoothstep(.5,.12,d);
      gl_FragColor=vec4(gammaCorrectOutput(toneMap(mix(uCol,uCol2*2.6,vK))),a*uOp*vA);}` });
  m.blendType = pc.BLEND_NORMAL; m.depthWrite = false; m.cull = pc.CULLFACE_NONE; m.update();
  mesh.aabb = new pc.BoundingBox(new pc.Vec3(0, 0, 0), new pc.Vec3(1e4, 1e4, 1e4));
  const e = draw(mesh, m, { name: 'weather', parent: app.root, recv: false }); e.render.meshInstances[0].cull = false; e.enabled = false; return { e, m, mesh, N }; })();
function setWeather(w) { if (!w) { WX.e.enabled = false; return; } WX.e.enabled = true; const m = WX.m;
  m.setParameter('uFall', w.fall); m.setParameter('uSway', w.sway); m.setParameter('uCol', w.col); m.setParameter('uCol2', w.col2 || [1, .4, .1]); m.setParameter('uMix', w.mix || 0); m.setParameter('uSize', w.size); m.setParameter('uOp', w.op);
  WX.mesh.primitive[0].count = w.n || WX.N; }

/* ---------- gate labels: one canvas atlas, drawn as camera-facing cards ---------- */
const GATES = [{ id: 'ember', name: 'Emberfall', sub: 'realm of fire', hex: 0xff6a2a, glyph: '炎' }, { id: 'frost', name: 'Frostveil', sub: 'realm of ice', hex: 0x7fd8ff, glyph: '氷' }, { id: 'sky', name: 'Skyreach', sub: 'realm of air', hex: 0xffd27a, glyph: '天' }, { id: 'abyss', name: 'The Drowned Deep', sub: 'realm of water', hex: 0x2ad8c8, glyph: '海' }];
const LAB_ROWS = [...GATES.map(g => [g.name, g.sub, g.hex]), ['Shadow Vale', 'the way home', 0xb48cff]];
await Promise.race([document.fonts ? document.fonts.ready : null, new Promise(r => setTimeout(r, 1500))]);
const LABT = canvasTex(512, 160 * LAB_ROWS.length, (g, w) => { g.textAlign = 'center'; g.shadowColor = 'rgba(0,0,0,.8)'; g.shadowBlur = 10;
  LAB_ROWS.forEach(([t, s, h], k) => { const y = k * 160; g.fillStyle = '#f3ead8'; g.font = "800 62px 'Shippori Mincho B1',serif"; g.fillText(t, w / 2, y + 72); g.font = "600 30px 'Barlow Condensed',sans-serif"; g.fillStyle = '#' + h.toString(16).padStart(6, '0'); g.fillText(s, w / 2, y + 124); }); });
const LABB = new QuadBatch(8, LABT, false, false, 'labels');
const labUV = k => { const n = LAB_ROWS.length; return [0, (k + 1) / n, 1, k / n]; };

/* ---------- gates and relics ---------- */
const ROCKC = [.86, .84, .82];
function makeGate(parent, mb, x, y, z, facing, hex, row) { const c = Math.cos(facing), s = Math.sin(facing), deg = facing * pc.math.RAD_TO_DEG;
  for (const sx of [-2.2, 2.2]) { mb.add(GG.pil, x + sx * c, y, z - sx * s, 1.05, 5.9, 1.15, facing, 0, 0, ROCKC, 3.5); addCyl(x + sx * c, z - sx * s, .75, y - 1, y + 5.9); }
  mb.add(GG.lin, x, y + 5.8, z, 5.9, 1, 1.35, facing, 0, 0, ROCKC, 3.5);
  for (const sx of [-1.7, 0, 1.7]) addCyl(x + sx * c, z - sx * s, .75, y + 5.6, y + 6.8); addGP(x, y + 6.8, z);
  const gemM = std({ color: 0x111018, emissive: hex, ei: 1.6, roughness: .2 }); const gem = draw(gmeshC('gem', () => flatG(G_octa(.45))), gemM, { name: 'gateGem', parent });
  gem.setPosition(x + .75 * s, y + 6.3, z + .75 * c); gem.setEulerAngles(0, deg, 0); gem.setLocalScale(.9, 1.2, .5);
  const pl = draw(gmeshC('portal', () => { const g = G_plane(3.3, 5); for (let k = 1; k < g.p.length; k += 3) g.p[k] += 2.5; return g; }), portalMat(hex), { name: 'portal', parent, recv: false });
  pl.setPosition(x, y + .35, z); pl.setEulerAngles(0, deg, 0);
  const glow = sprite('dot', hex, 7, { op: .45, k: 1 }); glow.pos.set(x, y + 2.9, z);
  return { x, y, z, facing, gem, gemM, hex, glow, row, pl }; }
const relicMat = (() => { const c = {}; return hex => c[hex] || (c[hex] = { gem: std({ color: 0x101010, emissive: hex, ei: 2.2, roughness: .15, metalness: .3 }), ring: unlit({ color: hex, add: true, opacity: .7 }) }); })();
function makeRelic(R, x, y, z, hex, camp = -1, ped = true) { const M = relicMat(hex), g = new pc.Entity('relic'); g.setPosition(x, y, z); R.group.addChild(g);
  if (ped) { rb(R, 'rock').add(GG.ped, x, y, z, 1, 1.15, 1, 0, 0, 0, ROCKC, 3.5); addCyl(x, z, .95, y - 1, y + 1.15); }
  const gem = draw(gmeshC('gemF', () => flatG(G_octa(.45))), M.gem, { name: 'relicGem', parent: g, cast: true }); gem.setLocalPosition(0, 2.55, 0); gem.setLocalScale(1, 1.5, 1);
  const r1 = draw(gmeshC('ring', () => GG.ring), M.ring, { name: 'ring', parent: g, recv: false }), r2 = draw(gmeshC('ring', () => GG.ring), M.ring, { name: 'ring', parent: g, recv: false }); r1.setLocalPosition(0, 2.55, 0); r2.setLocalPosition(0, 2.55, 0); r2.setLocalScale(1.25, 1.25, 1.25);
  const beamM = unlit({ color: hex, add: true, opacity: .22 }); R.ownMats.push(beamM); const beam = draw(gmeshC('beam', () => GG.beam), beamM, { name: 'beam', parent: g, recv: false }); beam.setLocalPosition(0, 1.2, 0);
  const glow = sprite('dot', hex, 3.2, { op: .6, k: 1 }); glow.pos.set(x, y + 2.55, z); glow.realm = true;
  const o = { x, y: y + (ped ? 1.15 : 0), z, g, gem, r1, r2, beam, beamM, glow, got: false, camp, locked: camp >= 0, gy: 2.55 }; R.relics.push(o); return o; }

/* ---------- the stone circle west of town ---------- */
{ const cy = GATEC.h, mb = new MB(), rr = RNG(4242);
  GATES.forEach((gd, k) => { const a = Math.PI / 4 + k * TAU / GATES.length, x = GATEC.x + Math.sin(a) * 9, z = GATEC.z + Math.cos(a) * 9; gd.gate = makeGate(VALE, mb, x, cy, z, a + Math.PI, gd.hex, k); gd.gate.glow.vale = true; gd.a = a; });
  mb.add(GG.pil, GATEC.x, cy - .3, GATEC.z, 1.3, 3.4, 1.1, .4, 0, 0, ROCKC, 3.5); addCyl(GATEC.x, GATEC.z, .9, cy - 1, cy + 3.1);
  for (let i = 0; i < 10; i++) { const a = i / 10 * TAU + .31, x = GATEC.x + Math.sin(a) * 15.5, z = GATEC.z + Math.cos(a) * 15.5, hh = rr(1.4, 3.2), bb = terrainH(x, z) - .3;
    mb.add(GG.pil, x, bb, z, rr(.8, 1.2), hh, rr(.6, .9), a + rr(-.3, .3), rr(-.08, .08), rr(-.08, .08), ROCKC, 3.5); addCyl(x, z, .6, bb, bb + hh); }
  draw(mb.mesh(), MAT.rock, { name: 'gate-circle', cast: true }); }

/* ---------- swapping the world ---------- */
let VSAVE = null;
function setTreeList(list) { TREES = list; TGRID.clear(); for (const t of TREES) { const tv = TV[t.v]; t.r = tv.trunkR * t.s; t.cy = t.b + tv.crownY * t.s; t.cr = tv.crownR * t.s; const k = tkey(t.x, t.z); if (!TGRID.has(k)) TGRID.set(k, []); TGRID.get(k).push(t); } treeCX = 1e9; }
function saveVale() { VSAVE = { HG: HG.slice(), BOXES, CYLS, GP, TREES, camps: CAMPS.slice(), cp: G.checkpoint.clone() }; }
function restoreVale() { const S = VSAVE; HG.set(S.HG); TERR.paint(valeRule); BOXES = S.BOXES; CYLS = S.CYLS; GP = S.GP; setTreeList(S.TREES); TI.v = TI.vale;
  CAMPS.length = 0; CAMPS.push(...S.camps); G.checkpoint.copy(S.cp); VALE.enabled = true; TERR.e.enabled = true; applyAtmos(VALE_ATMOS); setWeather(null); }
/* helpers used by the realm builders */
function rbox(R, x0, x1, z0, z1, y0, top, k) { rb(R, k).add(G_box(1, 1, 1, .5), (x0 + x1) / 2, y0, (z0 + z1) / 2, x1 - x0, top - y0, z1 - z0, 0, 0, 0, ROCKC, RTILE[k] || 2); addBox(x0, x1, z0, z1, y0, top); }
function rcyl(R, r0, r1, h, seg, x, y, z, k) { rb(R, k).add(G_cyl(r0, r1, 1, seg, true, .5), x, y, z, 1, h, 1, 0, 0, 0, ROCKC, 0, TAU * r1 / 3.2); addCyl(x, z, Math.max(r0, r1), y, y + h); }
function rspires(R, list, k) { for (const s of list) { const b = terrainH(s.x, s.z) - 1.5; s.top = b + s.h; const w = s.w || 2.6, v = R.rng(.85, 1);
  rb(R, k).add(GG.spire, s.x, b, s.z, w, s.h, w, R.rng(0, TAU), 0, 0, [v, v, v], RTILE[k]); addCyl(s.x, s.z, w, b, s.top); addGP(s.x, s.top, s.z); } }
function rrocks(R, n, pick, tint) { let tries = 0, c = 0; while (c < n && tries < n * 12) { tries++; const x = R.rng(-228, 228), z = R.rng(-228, 228); if (Math.hypot(x, z) > 228) continue; const s = pick(x, z); if (!s) continue; c++;
    const h = terrainH(x, z), v = R.rng(.85, 1.05); rb(R, 'rock').add(ROCKG[c % 3], x, h - s * .12, z, s * R.rng(.85, 1.3), s * R.rng(.7, 1.1), s, R.rng(0, TAU), R.rng(-.15, .15), R.rng(-.15, .15), [tint[0] * v, tint[1] * v, tint[2] * v], 3.5);
    if (s > 1.5) addCyl(x, z, s * .75, h - 1, h + s * .55); } }
function rtrees(R, n, pick) { const L = []; let tries = 0; while (L.length < n && tries < n * 14) { tries++; const x = R.rng(-236, 236), z = R.rng(-236, 236); if (Math.hypot(x, z) > 234) continue; const h = terrainH(x, z); const v = pick(x, z, h); if (v < 0) continue;
    if (R.pads.some(p => Math.hypot(x - p.x, z - p.z) < p.r + 3) || CYLS.some(c => Math.hypot(x - c.x, z - c.z) < c.r + 2)) continue; L.push({ x, z, b: h, v, s: R.rng(.8, 1.25), rot: R.rng(0, TAU) }); } return L; }
function campOf(x, z, comp, respawn = 120) { return { x, z, comp, respawn, alive: comp.length, active: false, cleared: false, rt: 0, list: [] }; }
const HGat = (x, z) => { const gx = (x + WS / 2) / STEP, gz = (z + WS / 2) / STEP; const ix = clamp(Math.round(gx), 0, SEG), iz = clamp(Math.round(gz), 0, SEG); return HG[iz * N1 + ix]; };

const REALMS = {};
