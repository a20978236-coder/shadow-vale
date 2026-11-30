
/* ================= particles + fx ================= */
/* camera-facing quads built on the CPU each frame: one dynamic mesh per texture and blend mode */
const camRight = vec(1, 0, 0), camUp = vec(0, 1, 0), camFwdV = vec(0, 0, -1);
const QUAD_VS = `attribute vec3 vertex_position;attribute vec2 vertex_texCoord0;attribute vec4 vertex_color;uniform mat4 matrix_viewProjection;varying vec2 vUv;varying vec4 vC;
void main(){vUv=vertex_texCoord0;vC=vertex_color;gl_Position=matrix_viewProjection*vec4(vertex_position,1.);}`;
function quadMat(name, tex, additive, noDepth) { const m = shaderMat({ uniqueName: 'svQuad' + name, attributes: { vertex_position: pc.SEMANTIC_POSITION, vertex_texCoord0: pc.SEMANTIC_TEXCOORD0, vertex_color: pc.SEMANTIC_COLOR },
    vertexGLSL: QUAD_VS, fragmentGLSL: `#include "tonemappingPS"
#include "gammaPS"
precision highp float;uniform sampler2D uTex;varying vec2 vUv;varying vec4 vC;
void main(){vec4 t=texture2D(uTex,vUv);float a=t.a*vC.a;if(a<.003)discard;vec3 c=vC.rgb*t.rgb;
${additive ? 'gl_FragColor=vec4(gammaCorrectOutput(toneMap(c*a)),1.);' : 'gl_FragColor=vec4(gammaCorrectOutput(toneMap(c)),a);'}}` });
  m.setParameter('uTex', tex); m.blendType = additive ? pc.BLEND_ADDITIVE : pc.BLEND_NORMAL; m.depthWrite = false; m.cull = pc.CULLFACE_NONE; if (noDepth) m.depthTest = false; m.update(); return m; }
class QuadBatch {
  constructor(max, tex, additive, noDepth, name) { this.max = max; this.n = 0; this.P = new Float32Array(max * 12); this.U = new Float32Array(max * 8); this.C = new Float32Array(max * 16);
    const I = new Uint32Array(max * 6); for (let i = 0; i < max; i++) { const b = i * 4; I.set([b, b + 1, b + 2, b, b + 2, b + 3], i * 6); } for (let i = 0; i < max; i++) this.U.set([0, 0, 1, 0, 1, 1, 0, 1], i * 8);
    this.mesh = new pc.Mesh(device); this.mesh.setPositions(this.P); this.mesh.setUvs(0, this.U); this.mesh.setColors(this.C); this.mesh.setIndices(I); this.mesh.update();
    this.e = draw(this.mesh, quadMat(name, tex, additive, noDepth), { name: 'fx-' + name, parent: app.root, recv: false }); this.mi = this.e.render.meshInstances[0]; this.mi.cull = false; if (noDepth) this.mi.drawOrder = 1000; }
  begin() { this.n = 0; }
  /* rot: in-plane rotation in radians, sx/sy: half sizes */
  quad(x, y, z, sx, sy, r, g, b, a, rot = 0, uv = null) { if (this.n >= this.max) return; const i = this.n++, P = this.P, C = this.C, o = i * 12;
    if (uv) { this.U.set([uv[0], uv[1], uv[2], uv[1], uv[2], uv[3], uv[0], uv[3]], i * 8); this.uvD = true; }
    const cs = Math.cos(rot), sn = Math.sin(rot), Rx = camRight.x * cs + camUp.x * sn, Ry = camRight.y * cs + camUp.y * sn, Rz = camRight.z * cs + camUp.z * sn, Ux = camUp.x * cs - camRight.x * sn, Uy = camUp.y * cs - camRight.y * sn, Uz = camUp.z * cs - camRight.z * sn;
    P[o] = x - Rx * sx - Ux * sy; P[o + 1] = y - Ry * sx - Uy * sy; P[o + 2] = z - Rz * sx - Uz * sy; P[o + 3] = x + Rx * sx - Ux * sy; P[o + 4] = y + Ry * sx - Uy * sy; P[o + 5] = z + Rz * sx - Uz * sy;
    P[o + 6] = x + Rx * sx + Ux * sy; P[o + 7] = y + Ry * sx + Uy * sy; P[o + 8] = z + Rz * sx + Uz * sy; P[o + 9] = x - Rx * sx + Ux * sy; P[o + 10] = y - Ry * sx + Uy * sy; P[o + 11] = z - Rz * sx + Uz * sy;
    for (let k = 0; k < 4; k++) { const c = i * 16 + k * 4; C[c] = r; C[c + 1] = g; C[c + 2] = b; C[c + 3] = a; } }
  end() { if (this.n || this.was) { this.mesh.setPositions(this.P); this.mesh.setColors(this.C); if (this.uvD) { this.mesh.setUvs(0, this.U); this.uvD = false; } this.mesh.update(pc.PRIMITIVE_TRIANGLES, false); } this.was = this.n > 0; this.mesh.primitive[0].count = this.n * 6; this.mi.visible = this.n > 0; }
}
class Particles {
  constructor(max, tex, additive, name) { this.max = max; this.n = 0; this.add = additive;
    this.pos = new Float32Array(max * 3); this.col = new Float32Array(max * 3); this.sz = new Float32Array(max); this.al = new Float32Array(max);
    this.vel = new Float32Array(max * 3); this.life = new Float32Array(max); this.age = new Float32Array(max); this.s0 = new Float32Array(max); this.s1 = new Float32Array(max); this.grav = new Float32Array(max); this.drag = new Float32Array(max); this.a0 = new Float32Array(max); this.rot = new Float32Array(max);
    this.B = new QuadBatch(max, tex, additive, false, name); }
  emit(x, y, z, vx, vy, vz, life, s0, s1, r, g, b, grav = 0, drag = 0, a0 = 1) { if (this.n >= this.max) return; const i = this.n++, i3 = i * 3;
    this.pos[i3] = x; this.pos[i3 + 1] = y; this.pos[i3 + 2] = z; this.vel[i3] = vx; this.vel[i3 + 1] = vy; this.vel[i3 + 2] = vz; this.col[i3] = r; this.col[i3 + 1] = g; this.col[i3 + 2] = b;
    this.life[i] = life; this.age[i] = 0; this.s0[i] = s0; this.s1[i] = s1; this.grav[i] = grav; this.drag[i] = drag; this.a0[i] = a0; this.sz[i] = s0; this.al[i] = 0; this.rot[i] = Math.random() * TAU; }
  kill(i) { const j = --this.n; if (i === j) return; const i3 = i * 3, j3 = j * 3; for (const A of [this.pos, this.vel, this.col]) { A[i3] = A[j3]; A[i3 + 1] = A[j3 + 1]; A[i3 + 2] = A[j3 + 2]; }
    for (const A of [this.life, this.age, this.s0, this.s1, this.grav, this.drag, this.a0, this.sz, this.al, this.rot]) A[i] = A[j]; }
  update(dt) { for (let i = 0; i < this.n; i++) { this.age[i] += dt; if (this.age[i] >= this.life[i]) { this.kill(i); i--; continue; }
      const i3 = i * 3, k = Math.max(0, 1 - this.drag[i] * dt); this.vel[i3] *= k; this.vel[i3 + 1] = this.vel[i3 + 1] * k - this.grav[i] * dt; this.vel[i3 + 2] *= k;
      this.pos[i3] += this.vel[i3] * dt; this.pos[i3 + 1] += this.vel[i3 + 1] * dt; this.pos[i3 + 2] += this.vel[i3 + 2] * dt;
      const t = this.age[i] / this.life[i]; this.sz[i] = this.s0[i] + (this.s1[i] - this.s0[i]) * t; this.al[i] = this.a0[i] * (1 - t) * Math.min(1, t * 12); }
    const B = this.B, hk = this.add ? 1.6 : 1; B.begin(); for (let i = 0; i < this.n; i++) { const i3 = i * 3, s = this.sz[i] * .5; B.quad(this.pos[i3], this.pos[i3 + 1], this.pos[i3 + 2], s, s, this.col[i3] * hk, this.col[i3 + 1] * hk, this.col[i3 + 2] * hk, this.al[i], this.add ? 0 : this.rot[i] + this.age[i] * .4); } B.end(); }
}
const sparks = new Particles(900, flareTex, true, 'sparks'), glows = new Particles(700, dotTex, true, 'glows'), smoke = new Particles(500, smokeTex, false, 'smoke');
/* persistent billboards: glows on hands and staffs, enemy eyes, the hook tip, shot cores, lamps */
const SPR = { flare: new QuadBatch(160, flareTex, true, false, 'sprF'), dot: new QuadBatch(220, dotTex, true, false, 'sprD'), list: [] };
const _spw = new pc.Vec3();
function sprite(tex, col, scale, opt = {}) { const s = { tex, c: Array.isArray(col) ? col : hexLin(col), op: opt.op ?? 1, scale, pos: vec(), node: opt.node || null, off: opt.off || null, visible: opt.visible ?? true, k: opt.k ?? 1.6 }; SPR.list.push(s); return s; }
const setSprCol = (s, h) => { s.c = hexLin(h); };
function drawSprites() { SPR.flare.begin(); SPR.dot.begin();
  for (const s of SPR.list) { if (!s.visible || (s.vale && REALM)) continue; let x, y, z; if (s.node) { if (s.node.enabled === false) continue; if (s.off) { s.node.getWorldTransform().transformPoint(new pc.Vec3(s.off.x, s.off.y, s.off.z), _spw); } else _spw.copy(s.node.getPosition()); x = _spw.x; y = _spw.y; z = _spw.z; } else { x = s.pos.x; y = s.pos.y; z = s.pos.z; }
    const B = s.tex === 'flare' ? SPR.flare : SPR.dot; B.quad(x, y, z, s.scale / 2, s.scale / 2, s.c[0] * s.k, s.c[1] * s.k, s.c[2] * s.k, s.op); }
  SPR.flare.end(); SPR.dot.end(); }
/* street lamp glows */
for (const l of LAMPS) { const s = sprite('dot', 0xffb060, 1.6, { op: .7, k: 2 }); s.vale = true; s.pos.set(l[0], l[1] + 2.55, l[2]); }

/* sword arcs: a ribbon whose head sweeps along, trailing a fading tail */
function arcGeo(r0, r1, a0, a1, seg = 44) { const p = [], u = [], i = [], n = []; for (let k = 0; k <= seg; k++) { const t = k / seg, a = a0 + (a1 - a0) * t, s = Math.sin(a), c = Math.cos(a); p.push(s * r0, 0, c * r0, s * r1, 0, c * r1); u.push(t, 0, t, 1); n.push(0, 1, 0, 0, 1, 0); }
  for (let k = 0; k < seg; k++) { const q = k * 2; i.push(q, q + 1, q + 2, q + 1, q + 3, q + 2); } return gmesh({ p, n, u, i }); }
const ARC_A = arcGeo(.45, 2.45, -1.9, 1.7), ARC_C = arcGeo(.5, 3.1, -Math.PI / 2, -Math.PI / 2 - TAU, 90);
const arcs = [];
for (let i = 0; i < 8; i++) { const mat = shaderMat({ uniqueName: 'svArc', attributes: { vertex_position: pc.SEMANTIC_POSITION, vertex_texCoord0: pc.SEMANTIC_TEXCOORD0 },
    vertexGLSL: `attribute vec3 vertex_position;attribute vec2 vertex_texCoord0;uniform mat4 matrix_model;uniform mat4 matrix_viewProjection;varying vec2 vUv;void main(){vUv=vertex_texCoord0;gl_Position=matrix_viewProjection*matrix_model*vec4(vertex_position,1.);}`,
    fragmentGLSL: `#include "tonemappingPS"
#include "gammaPS"
precision highp float;varying vec2 vUv;uniform float uHead,uFade;uniform vec3 uCol;void main(){float b=uHead-vUv.x;if(b<0.)discard;float tail=1.-smoothstep(0.,.6,b);float r=vUv.y;float edge=smoothstep(.3,1.,r)*(1.-smoothstep(.93,1.,r));float al=tail*edge*uFade;vec3 c=mix(uCol,vec3(1.),pow(smoothstep(.55,.95,r),3.)*tail)*1.8;gl_FragColor=vec4(gammaCorrectOutput(toneMap(c*al)),1.);}` });
  mat.blendType = pc.BLEND_ADDITIVE; mat.depthWrite = false; mat.cull = pc.CULLFACE_NONE; mat.setParameter('uHead', 0); mat.setParameter('uFade', 0); mat.setParameter('uCol', [1, 1, 1]); mat.update();
  const g = new pc.Entity('arc'); app.root.addChild(g); const me = draw(ARC_A, mat, { parent: g, recv: false }); me.render.meshInstances[0].cull = false; g.enabled = false; arcs.push({ g, me, mat, t: 0, dur: .1, life: .3, on: false }); }
function spawnArc(pos, yaw, kind, col = HCOL, scale = 1) { const a = arcs.find(x => !x.on) || arcs[0]; a.on = true; a.t = 0; a.g.enabled = true; a.g.setLocalPosition(pos.x, pos.y, pos.z); a.g.setLocalEulerAngles(0, yaw * pc.math.RAD_TO_DEG, 0); a.g.setLocalScale(scale, scale, scale);
  a.me.render.meshInstances[0].mesh = kind === 2 ? ARC_C : ARC_A; let sx = 1, rz = 0;
  if (kind === 1) { sx = -1; rz = .95; } if (kind === 3) { rz = rnd(-1.2, 1.2); sx = Math.random() < .5 ? -1 : 1; }
  a.me.setLocalEulerAngles(0, 0, rz * pc.math.RAD_TO_DEG); a.me.setLocalScale(sx, 1, 1);
  a.dur = kind === 2 ? .28 : .09; a.life = kind === 2 ? .5 : .3; a.mat.setParameter('uCol', hexLin(col)); }
function updateArcs(dt) { for (const a of arcs) { if (!a.on) continue; a.t += dt; a.mat.setParameter('uHead', a.t < a.dur ? a.t / a.dur : 1 + (a.t - a.dur) / (a.life - a.dur) * .62); a.mat.setParameter('uFade', a.t < a.dur ? 1 : Math.max(0, 1 - (a.t - a.dur) / (a.life - a.dur))); if (a.t >= a.life) { a.on = false; a.g.enabled = false; } } }
/* expanding shock rings */
const RING_M = gmesh(G_flat(.86, 1, 64)), rings = [];
for (let i = 0; i < 8; i++) { const mat = unlit({ color: 0xffffff, opacity: 0, add: true }); const e = draw(RING_M, mat, { parent: app.root, recv: false }); e.enabled = false; rings.push({ e, mat, t: 0, life: .5, r: 4, on: false }); }
function spawnRing(pos, r, col, life = .5) { const o = rings.find(x => !x.on) || rings[0]; o.on = true; o.t = 0; o.life = life; o.r = r; o.e.enabled = true; o.e.setLocalPosition(pos.x, pos.y + .1, pos.z); o.mat.emissive = colHex(col); o.mat.emissiveIntensity = 2.2; o.mat.update(); }
function updateRings(dt) { for (const o of rings) { if (!o.on) continue; o.t += dt; const u = o.t / o.life, s = .3 + easeOut(u) * o.r; o.e.setLocalScale(s, s, s); o.mat.opacity = (1 - u) * .9; o.mat.update(); if (u >= 1) { o.on = false; o.e.enabled = false; } } }
/* attack telegraphs: a filling arc on the ground */
const TELE_M = gmesh({ p: [-1, 0, -1, 1, 0, -1, 1, 0, 1, -1, 0, 1], n: [0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0], u: [0, 1, 1, 1, 1, 0, 0, 0], i: [0, 2, 1, 0, 3, 2] });
function teleMat() { const m = shaderMat({ uniqueName: 'svTele', attributes: { vertex_position: pc.SEMANTIC_POSITION, vertex_texCoord0: pc.SEMANTIC_TEXCOORD0 },
    vertexGLSL: `attribute vec3 vertex_position;attribute vec2 vertex_texCoord0;uniform mat4 matrix_model;uniform mat4 matrix_viewProjection;varying vec2 vUv;void main(){vUv=vertex_texCoord0;gl_Position=matrix_viewProjection*matrix_model*vec4(vertex_position,1.);}`,
    fragmentGLSL: `#include "tonemappingPS"
#include "gammaPS"
precision highp float;varying vec2 vUv;uniform float uFill,uHalf,uT;uniform vec3 uCol;void main(){vec2 p=vUv*2.-1.;float r=length(p);if(r>1.)discard;float a=atan(p.x,p.y);if(abs(a)>uHalf)discard;
  float edge=smoothstep(.9,1.,r)+(uHalf<3.?smoothstep(uHalf-.07,uHalf,abs(a)):0.);float inF=step(r,uFill);float front=smoothstep(uFill-.05,uFill,r)*inF;
  float al=clamp(.12+edge*.5+inF*.22+front*.55,0.,1.)*(.8+.2*sin(uT*28.));gl_FragColor=vec4(gammaCorrectOutput(toneMap(uCol*1.4)),al*.8);}` });
  m.blendType = pc.BLEND_NORMAL; m.depthWrite = false; m.depthTest = false; m.cull = pc.CULLFACE_NONE; for (const [k, v] of [['uFill', 0], ['uHalf', 1], ['uT', 0], ['uCol', [1, .1, .1]]]) m.setParameter(k, v); m.update(); return m; }
function makeTele() { const mat = teleMat(); const e = draw(TELE_M, mat, { parent: app.root, recv: false }); e.render.meshInstances[0].drawOrder = 900; e.enabled = false;
  return { e, mat, get visible() { return e.enabled; }, set visible(v) { e.enabled = v; }, set(x, y, z, s, yaw) { e.setLocalPosition(x, y, z); e.setLocalScale(s, 1, s); e.setLocalEulerAngles(0, yaw * pc.math.RAD_TO_DEG, 0); }, u(k, v) { mat.setParameter(k, v); } }; }
/* scorch marks */
const decalTex = canvasTex(128, 128, (g) => { g.translate(64, 64); for (let i = 0; i < 16; i++) { const a = rnd(0, TAU), d = rnd(0, 34), r = rnd(8, 26); const gr = g.createRadialGradient(Math.cos(a) * d, Math.sin(a) * d, 0, Math.cos(a) * d, Math.sin(a) * d, r); gr.addColorStop(0, 'rgba(20,6,10,.9)'); gr.addColorStop(1, 'rgba(20,6,10,0)'); g.fillStyle = gr; g.beginPath(); g.arc(Math.cos(a) * d, Math.sin(a) * d, r, 0, TAU); g.fill(); } });
const decals = []; { const dm = gmesh({ p: [-1, 0, -1, 1, 0, -1, 1, 0, 1, -1, 0, 1], n: [0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0], u: [0, 0, 1, 0, 1, 1, 0, 1], i: [0, 2, 1, 0, 3, 2] });
  for (let i = 0; i < 12; i++) { const mat = unlit({ map: decalTex, color: 0xffffff, opacity: 0, fog: true }); mat.depthBias = -2; mat.slopeDepthBias = -2; mat.update(); const e = draw(dm, mat, { parent: app.root, recv: false }); e.enabled = false; decals.push({ e, mat, t: 0 }); } }
let decalI = 0; function spawnDecal(p, s) { const d = decals[decalI++ % decals.length]; d.t = 0; d.e.enabled = true; d.e.setLocalPosition(p.x, surfaceAt(p.x, p.z, p.y + .5, false) + .05, p.z); d.e.setLocalEulerAngles(0, rnd(0, 360), 0); d.e.setLocalScale(s, 1, s); }
function updateDecals(dt) { for (const d of decals) { if (!d.e.enabled) continue; d.t += dt; d.mat.opacity = Math.min(1, d.t * 6) * Math.max(0, 1 - d.t / 9) * .85; d.mat.update(); if (d.t > 9) d.e.enabled = false; } }
/* grapple rope and hook tip */
const rope = draw(gmesh(G_box(.05, .05, 1)), std({ color: 0xd9c79a, roughness: .9 }), { parent: app.root, cast: false }); rope.enabled = false;
const hookTip = sprite('flare', 0xe8c27a, .6, { visible: false });
function ropeSet(a, b) { const d = a.distanceTo(b); rope.setPosition((a.x + b.x) / 2, (a.y + b.y) / 2, (a.z + b.z) / 2); rope.lookAt(b.x, b.y, b.z); rope.setLocalScale(1, 1, Math.max(.01, d)); }

/* a small pool of point lights for hits, spells and blasts; clustered lighting keeps them cheap */
const FLASH = []; for (let i = 0; i < 6; i++) { const e = new pc.Entity('flash'); e.addComponent('light', { type: 'omni', color: new pc.Color(1, 1, 1), intensity: 0, range: 8, castShadows: false }); app.root.addChild(e); e.enabled = false; FLASH.push({ e, t: 1, life: 1, I: 0 }); }
function flashLight(pos, col, k) { if (!pos) return; let f = FLASH.find(x => x.t >= x.life) || FLASH.reduce((a, b) => a.t / a.life > b.t / b.life ? a : b);
  const c = Array.isArray(col) ? col : hexLin(col), m = Math.max(c[0], c[1], c[2], .001); f.e.light.color = colS([c[0] / m, c[1] / m, c[2] / m]); f.t = 0; f.life = .2 + Math.min(k, 40) * .008; f.I = Math.min(14, 2 + k * .35); f.e.light.range = Math.min(18, 6 + k * .25); f.e.setPosition(pos.x, pos.y + .5, pos.z); f.e.enabled = true; }
function updateFlash(dt) { for (const f of FLASH) { if (f.t >= f.life) { if (f.e.enabled) f.e.enabled = false; continue; } f.t += dt; const u = Math.min(1, f.t / f.life); f.e.light.intensity = f.I * (1 - u) * (1 - u); } }
/* warm lantern light along the roads near the player */
const LAMPL = []; for (let i = 0; i < 6; i++) { const e = new pc.Entity('lamp'); e.addComponent('light', { type: 'omni', color: colHex(0xffb070), intensity: 1.2, range: 9, castShadows: false }); app.root.addChild(e); e.enabled = false; LAMPL.push(e); }
function updateLampLights(px, pz) { if (REALM) { for (const e of LAMPL) e.enabled = false; return; } const L = LAMPS.map(l => [l, (l[0] - px) ** 2 + (l[2] - pz) ** 2]).sort((a, b) => a[1] - b[1]); LAMPL.forEach((e, i) => { const q = L[i]; if (q && q[1] < 3600) { e.enabled = true; e.setPosition(q[0][0], q[0][1] + 2.5, q[0][2]); } else e.enabled = false; }); }
function burst(pos, n, col, spd, size, life = .45, up = 1.5) { if (n >= 10) flashLight(pos, col, n); for (let i = 0; i < n; i++) { const a = rnd(0, TAU), u = rnd(-.4, 1), s = spd * rnd(.4, 1); sparks.emit(pos.x, pos.y, pos.z, Math.cos(a) * s, u * s * .7 + up, Math.sin(a) * s, life * rnd(.6, 1.2), size, size * .2, col[0], col[1], col[2], 9, 2.5); } }
function puff(pos, n, dark, size = 1.1, rise = .8) { for (let i = 0; i < n; i++) { const a = rnd(0, TAU), s = rnd(.3, 1.6); smoke.emit(pos.x + rnd(-.3, .3), pos.y + rnd(-.2, .6), pos.z + rnd(-.3, .3), Math.cos(a) * s, rnd(.2, 1) * rise, Math.sin(a) * s, rnd(.8, 1.5), size * .6, size * 2, dark[0], dark[1], dark[2], -.3, 1.6, .9); } }
