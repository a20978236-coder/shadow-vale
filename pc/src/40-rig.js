
/* ================= characters ================= */
const CH = { ninja: window.NINJA, wizard: window.WIZARD, knight: window.KNIGHT };
let HCOL = 0x7fe6ff;
const PIV = .95;
function b64(s) { const b = atob(s), u = new Uint8Array(b.length); for (let i = 0; i < b.length; i++) u[i] = b.charCodeAt(i); return u.buffer; }
const SKINS = new Map(), GEOC = new Map();
function rigMesh(cls, lod) { const key = cls + lod; if (GEOC.has(key)) return GEOC.get(key); const L = CH[cls].lods[lod], n = L.nv;
  const q = new Uint16Array(b64(L.pos)), p = new Float32Array(n * 3); for (let i = 0; i < n * 3; i++) { const k = i % 3; p[i] = L.lo[k] + q[i] / 65535 * (L.hi[k] - L.lo[k]); }
  const n8 = new Int8Array(b64(L.nrm)), nr = new Float32Array(n * 3); for (let i = 0; i < n * 3; i++) nr[i] = Math.max(-1, n8[i] / 127);
  const c8 = new Uint8Array(b64(L.col)), mk = L.mk ? new Uint8Array(b64(L.mk)) : null, c = new Float32Array(n * 4); for (let i = 0; i < n; i++) { for (let k = 0; k < 3; k++) c[i * 4 + k] = Math.pow(c8[i * 3 + k] / 255, 2.2); c[i * 4 + 3] = mk ? mk[i] / 255 : 0; }
  const si = new Uint8Array(b64(L.si)), sw8 = new Uint8Array(b64(L.sw)), sw = new Float32Array(n * 4); for (let i = 0; i < n * 4; i++) sw[i] = sw8[i] / 255;
  const m = new pc.Mesh(device); m.setPositions(p); m.setNormals(nr); m.setColors(c);
  m.setVertexStream(pc.SEMANTIC_BLENDINDICES, si, 4, n, pc.TYPE_UINT8, false); m.setVertexStream(pc.SEMANTIC_BLENDWEIGHT, sw, 4);
  m.setIndices(L.i32 ? new Uint32Array(b64(L.idx)) : new Uint16Array(b64(L.idx))); m.update(); m.skin = rigSkin(cls); GEOC.set(key, m); return m; }
function rigSkin(cls) { if (SKINS.has(cls)) return SKINS.get(cls); const D = CH[cls]; const ibp = D.bones.map(b => new pc.Mat4().setTranslate(-b.pos[0], -b.pos[1], -b.pos[2]));
  const s = new pc.Skin(device, ibp, D.bones.map(b => b.name)); SKINS.set(cls, s); return s; }
/* rim light from the sun and the hero colour, a hit flash, and a hash dissolve for spawning and dying */
const RIMVS = { litUserDeclarationVS: 'varying vec3 vOP;', litUserMainEndVS: 'vOP=vertex_position.xyz;' };
function rimChunks(k) { return { ...RIMVS,
  litUserDeclarationPS: 'varying vec3 vOP;uniform vec3 uRim,uFlash,uDisCol,uSunRim,uSunL;uniform float uDis,uRimK;',
  emissivePS: `uniform vec3 material_emissive;uniform float material_emissiveIntensity;
void getEmission(){dEmission=material_emissive*material_emissiveIntensity;vec3 N=dNormalW;float ndv=clamp(dot(dViewDirW,N),0.,1.);float fr=pow(1.-ndv,2.6),sfr=pow(1.-ndv,1.6);
  ${k ? 'float kGm=clamp(vVertexColor.a*2.-1.,0.,1.);dEmission+=vec3(.62,.24,1.5)*kGm*.8;' : ''}
  dEmission+=dAlbedo*vec3(.16,.14,.22)*uRimK*(.35+.65*max(dot(N,normalize(dViewDirW+vec3(0.,.5,0.))),0.));
  dEmission+=uRim*fr*.55*uRimK+uSunRim*sfr*smoothstep(-.05,.55,dot(N,uSunL))*1.25*uRimK+uFlash;
  if(uDis>0.){float nz=fract(sin(dot(floor(vOP*34.),vec3(12.9898,78.233,37.719)))*43758.5453)*.8+vOP.y*.12;if(nz<uDis)discard;dEmission+=uDisCol*smoothstep(uDis+.08,uDis,nz)*2.5;}}`,
  ...(k ? { metalnessPS: 'void getMetalness(){float kPl=clamp(vVertexColor.a*2.,0.,1.);dMetalness=mix(.03,.6,kPl);}', glossPS: 'void getGlossiness(){float kPl=clamp(vVertexColor.a*2.,0.,1.);dGlossiness=1.-mix(.9,.5,kPl)+.0000001;}' } : {}) }; }
const SUNRIM = hexLin(0xffc27e).map(v => v * .8);
function rimMat(o, rim, k) { const m = std({ roughness: o.roughness, metalness: o.metalness ?? .04, vc: true, color: o.color }); if (o.emissive !== undefined) { m.emissive = colHex(o.emissive); m.emissiveIntensity = 1; }
  if (o.env !== undefined) m.reflectivity = o.env;
  const U = { uRim: hexLin(rim), uRimK: k ? .16 : 1, uSunRim: SUNRIM, uSunL: [SUN.x, SUN.y, SUN.z], uFlash: [0, 0, 0], uDis: 0, uDisCol: hexLin(0xff3a20) };
  for (const n in U) m.setParameter(n, U[n]); setChunks(m, rimChunks(k));
  m.U = { set(n, v) { U[n] = v; m.setParameter(n, v); }, get(n) { return U[n]; } }; return m; }
class Rig {
  constructor(cls, lod, mat, piv = 0, cast = true) { const D = CH[cls]; this.cls = cls; this.data = D; this.mat = mat;
    this.root = new pc.Entity('rig-' + cls); this.mn = new pc.Entity('rigm'); this.root.addChild(this.mn); this.mn.setLocalPosition(0, -piv, 0);
    this.bones = D.bones.map(b => ({ name: b.name, n: new pc.GraphNode(b.name), position: vec(), rotation: vec(), q: null, parent: null, isBone: true, p0: vec() }));
    D.bones.forEach((b, i) => { const B = this.bones[i]; if (b.parent < 0) { B.p0.fromArray(b.pos); this.mn.addChild(B.n); } else { const pp = D.bones[b.parent].pos; B.p0.set(b.pos[0] - pp[0], b.pos[1] - pp[1], b.pos[2] - pp[2]); this.bones[b.parent].n.addChild(B.n); B.parent = this.bones[b.parent]; } B.position.copy(B.p0); });
    this.b = {}; for (const x of this.bones) this.b[x.name] = x; this.dum = [];
    for (const n of ['shinL', 'shinR', 'armR', 'foreR', 'handR', 'armL', 'foreL', 'book', 'hand', 'thighL', 'thighR']) if (!this.b[n]) { const d = { name: n, n: null, position: vec(), rotation: vec(), isBone: false }; this.b[n] = d; this.dum.push(d); }
    const si = new pc.SkinInstance(rigSkin(cls)); si.bones = this.bones.map(B => B.n); si.rootBone = this.mn;
    const mi = new pc.MeshInstance(rigMesh(cls, lod), mat, this.mn); mi.skinInstance = si; mi.setCustomAabb(new pc.BoundingBox(new pc.Vec3(0, 1, 0), new pc.Vec3(2.5, 2.5, 2.5))); this.mi = mi;
    this.mn.addComponent('render', { meshInstances: [mi], castShadows: cast, receiveShadows: true });
    this.rot = { x: 0, y: 0, z: 0 }; this.pos = vec(); this.s = 1; this.visible = true; this._q = new pc.Quat(); app.root.addChild(this.root); }
  reset() { for (const B of this.bones) { B.rotation.set(0, 0, 0); B.position.copy(B.p0); B.q = null; } for (const d of this.dum) { d.rotation.set(0, 0, 0); d.position.set(0, 0, 0); } }
  /* push the pose and the root transform to the engine */
  sync() { const r = this.root; if (r.enabled !== this.visible) r.enabled = this.visible; if (!this.visible) return;
    r.setLocalPosition(this.pos.x, this.pos.y, this.pos.z); r.setLocalRotation(eulerQ(this.rot, 'YXZ', this._q)); r.setLocalScale(this.s, this.s, this.s);
    for (const B of this.bones) { B.n.setLocalPosition(B.position.x, B.position.y, B.position.z); B.n.setLocalRotation(B.q || eulerQ(B.rotation, 'XYZ', this._q)); } }
  wpos(name, out) { const B = this.b[name]; const p = (B && B.n ? B.n : this.root).getPosition(); return (out || vec()).set(p.x, p.y, p.z); }
}
/* blades */
function katana(glow) { const g = new pc.Entity('katana'); const part = (geo, mat, x = 0, y = 0, z = 0) => { const e = draw(gmesh(geo), mat, { parent: g, cast: true }); e.setLocalPosition(x, y, z); return e; };
  part(G_cyl(.022, .024, .27, 6), std({ color: 0x1a1a22, roughness: .8 }));
  part(G_cyl(.06, .06, .016, 12), std({ color: 0xc9a15a, metalness: .9, roughness: .35 }), 0, .14, 0);
  const blM = std({ color: 0xe5ecf4, metalness: 1, roughness: .16, emissive: glow, ei: .55 }); part(G_box(.012, .9, .034, .45), blM, 0, .15, 0);
  const gm = unlit({ color: glow, opacity: .3, add: true, ei: 1.5 }); part(G_box(.055, .94, .085, .47), gm, 0, .14, 0);
  g.setLocalRotation(qFromTo(vec(0, 1, 0), vec(0, -.5, .87).normalize())); g.setLocalPosition(0, .02, .03); g.ud = { blM, gm }; return g; }
function crystalBlade(glow) { const g = new pc.Entity('crystal'); const part = (geo, mat, x = 0, y = 0, z = 0, sx = 1, sy = 1, sz = 1, rz = 0) => { const e = draw(gmesh(geo), mat, { parent: g, cast: true }); e.setLocalPosition(x, y, z); e.setLocalScale(sx, sy, sz); e.setLocalEulerAngles(0, 0, rz); return e; };
  part(G_cyl(.024, .026, .3, 6), std({ color: 0x17121f, roughness: .7 }));
  part(G_octa(.045), std({ color: 0x8a4cff, emissive: 0x6a2ad0, ei: 1.2, roughness: .2 }), 0, -.17, 0);
  const gdM = std({ color: 0x2a2036, metalness: .85, roughness: .3 }); part(G_box(.3, .035, .05), gdM, 0, .16, 0); for (const sx of [-1, 1]) part(G_cyl(0, .03, .12, 4), gdM, sx * .19, .16, 0, 1, 1, 1, sx * 90);
  const blM = std({ color: 0xb98cff, metalness: .35, roughness: .12, emissive: glow, ei: .75 }); part(G_box(.1, .82, .03, .41), blM, 0, .18, 0); part(G_cyl(0, .072, .26, 4), blM, 0, 1.13, 0, 1, 1, .3, 0);
  const gm = unlit({ color: glow, opacity: .3, add: true, ei: 1.5 }); part(G_box(.13, 1.1, .06, .55), gm, 0, .17, 0);
  g.setLocalRotation(qFromTo(vec(0, 1, 0), vec(0, -.5, .87).normalize())); g.setLocalPosition(0, .02, .03); g.ud = { blM, gm }; return g; }
function qFromTo(a, b) { const d = clamp(a.dot(b), -1, 1), ax = vec().crossVectors(a, b); if (ax.lengthSq() < 1e-10) return new pc.Quat(); ax.normalize(); return new pc.Quat().setFromAxisAngle(new pc.Vec3(ax.x, ax.y, ax.z), Math.acos(d) * pc.math.RAD_TO_DEG); }
function setOpacity(m, o) { m.opacity = o; m.update(); }
const heroMat = { ninja: rimMat({ roughness: .82, metalness: .04 }, 0x2c4a7a), wizard: rimMat({ roughness: .76, metalness: .04 }, 0x4a3c90), knight: rimMat({ roughness: .5, metalness: .5, env: .7 }, 0x2a1458, true) };
const HERO = {};
for (const c of ['ninja', 'wizard', 'knight']) { const r = new Rig(c, 0, heroMat[c], PIV); r.visible = false; r.sync(); HERO[c] = r; }
const pKat = katana(0x6fdcff); HERO.ninja.b.handR.n.addChild(pKat); pKat.setLocalScale(.001, .001, .001); let katShow = 0;
const kBlade = crystalBlade(0x9a52ff); HERO.knight.b.handR.n.addChild(kBlade); kBlade.setLocalScale(.001, .001, .001);
const WB = HERO.wizard.b;
const HEADP = CH.ninja.bones[3].pos, WHEAD = CH.wizard.bones[3].pos;
const handGlow = sprite('flare', 0xb08cff, .45, { node: WB.hand.n || HERO.wizard.root });
const crysGlow = (() => { const cp = CH.wizard.bones[2].pos, st = CH.wizard.staffTip; return sprite('dot', 0x7fe6ff, .55, { node: WB.chest.n, off: vec(st[0] - cp[0], st[1] - cp[1], st[2] - cp[2]), op: .7 }); })();
const bookGlow = sprite('dot', 0xffd28a, .95, { node: WB.book.n || HERO.wizard.root, op: .3 });
for (const s of [handGlow, crysGlow, bookGlow]) s.hero = 'wizard';
/* first-person view models live on their own layer, drawn after the world with a fresh depth buffer */
const LVM = new pc.Layer({ name: 'ViewModel', clearDepthBuffer: true, opaqueSortMode: pc.SORTMODE_NONE });
scene.layers.insertOpaque(LVM, scene.layers.getOpaqueIndex(scene.layers.getLayerById(pc.LAYERID_WORLD)) + 1);
scene.layers.insertTransparent(LVM, scene.layers.getTransparentIndex(scene.layers.getLayerById(pc.LAYERID_WORLD)) + 1);
camE.camera.layers = [pc.LAYERID_WORLD, LVM.id, pc.LAYERID_DEPTH, pc.LAYERID_UI, pc.LAYERID_IMMEDIATE];
const VM = { ninja: new pc.Entity('vmN'), wizard: new pc.Entity('vmW') }; camE.addChild(VM.ninja); camE.addChild(VM.wizard);
const vmPivot = new pc.Entity('vmPivot'); VM.ninja.addChild(vmPivot); vmPivot.setLocalPosition(.34, -.36, -.62);
const vmKat = katana(0x6fdcff); vmKat.setLocalRotation(new pc.Quat()); vmKat.setLocalPosition(0, 0, 0); vmPivot.addChild(vmKat);
const vmKB = crystalBlade(0x9a52ff); vmKB.setLocalRotation(eulerQ({ x: -1.1, y: 0, z: -.35 }, 'XYZ', new pc.Quat())); vmKB.setLocalPosition(0, 0, 0); vmPivot.addChild(vmKB); vmKB.enabled = false;
const vmBook = new pc.Entity('vmBook'); { const pm = std({ color: 0xe2d2a8, emissive: 0x4a3a18 }), cm = std({ color: 0x5a2f1c }); for (const s of [-1, 1]) { const pg = draw(gmesh(G_box(.15, .012, .2)), pm, { parent: vmBook }); pg.setLocalPosition(s * .075, 0, 0); pg.setLocalEulerAngles(0, 0, -s * .22 * 57.3); const cv = draw(gmesh(G_box(.16, .01, .21)), cm, { parent: vmBook }); cv.setLocalPosition(s * .08, -.012, 0); cv.setLocalEulerAngles(0, 0, -s * .22 * 57.3); } }
vmBook.setLocalEulerAngles(-.75 * 57.3, -.35 * 57.3, 0); VM.wizard.addChild(vmBook);
const vmOrb = new pc.Entity('vmOrb'); VM.wizard.addChild(vmOrb); { const om = unlit({ color: 0xb08cff, map: flareTex, add: true, ei: 2 }); const o = draw(gmesh(G_plane(1, 1)), om, { parent: vmOrb, recv: false }); o.render.layers = [LVM.id]; vmOrb.om = om; }
for (const k in VM) { VM[k].enabled = false; const walk = e => { if (e.render) e.render.layers = [LVM.id]; for (const c of e.children) walk(c); }; walk(VM[k]); }
/* afterimages: additive copies of the hero's pose that fade out */
const ghosts = { ninja: [], wizard: [], knight: [] };
for (const c of ['ninja', 'wizard', 'knight']) for (let i = 0; i < 3; i++) { const m = unlit({ color: 0x4fc8ff, opacity: 0, add: true, ei: 1 }); m.cull = pc.CULLFACE_BACK; m.update(); const r = new Rig(c, 1, m, PIV, false); r.visible = false; r.sync(); ghosts[c].push({ r, m, t: 0, on: false }); }
function spawnGhost(col = 0x4fc8ff) { if (G.view === '1p') return; const L = ghosts[P.cls], g = L.find(x => !x.on) || L[0]; g.on = true; g.t = 0; g.r.visible = true; g.m.emissive = colHex(col); g.m.update();
  g.r.pos.copy(P.rig.pos); g.r.rot.x = P.rig.rot.x; g.r.rot.y = P.rig.rot.y; g.r.rot.z = P.rig.rot.z;
  for (let i = 0; i < g.r.bones.length; i++) { const a = g.r.bones[i], b = P.rig.bones[i]; a.position.copy(b.position); a.rotation.copy(b.rotation); a.q = b.q ? b.q.clone() : null; } g.r.sync(); }
function updateGhosts(dt) { for (const c in ghosts) for (const g of ghosts[c]) { if (!g.on) continue; g.t += dt; setOpacity(g.m, Math.max(0, .26 * (1 - g.t / .38))); if (g.t > .38) { g.on = false; g.r.visible = false; g.r.sync(); } } }
