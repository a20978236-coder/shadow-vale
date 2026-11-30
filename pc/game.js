/* Shadow Vale on PlayCanvas: core math, seeded noise, world layout and the terrain heightfield.
   The source files in src/ are concatenated in order into game.js, so they share one module scope. */
import * as pc from 'playcanvas';

const $ = id => document.getElementById(id);
const clamp = (x, a, b) => Math.max(a, Math.min(b, x)), lerp = (a, b, t) => a + (b - a) * t, rnd = (a, b) => a + Math.random() * (b - a);
const easeOut = t => 1 - (1 - t) * (1 - t), easeIO = t => t < .5 ? 2 * t * t : 1 - 2 * (1 - t) * (1 - t), TAU = Math.PI * 2;
const sstep = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
const angDiff = (a, b) => { let d = (b - a) % TAU; if (d > Math.PI) d -= TAU; if (d < -Math.PI) d += TAU; return d; };
const turnTo = (a, b, rate, dt) => a + angDiff(a, b) * (1 - Math.exp(-rate * dt));
const gb = (u, c, w) => { const d = (u - c) / w; return Math.exp(-d * d); }, sm01 = x => { x = x < 0 ? 0 : x > 1 ? 1 : x; return x * x * (3 - 2 * x); };
const snap4 = x => { x = x < 0 ? 0 : x > 1 ? 1 : x; return 1 - (1 - x) ** 4; }, eo3 = x => { x = x < 0 ? 0 : x > 1 ? 1 : x; return 1 - (1 - x) ** 3; };
let seed = 20261126; const srnd = (a = 0, b = 1) => { seed = (seed * 16807) % 2147483647; return a + (b - a) * ((seed - 1) / 2147483646); };
function hash(i, j) { let h = (Math.imul(i, 374761393) + Math.imul(j, 668265263)) | 0; h = Math.imul(h ^ (h >>> 13), 1274126177); h ^= h >>> 16; return (h >>> 0) / 4294967295; }
function vnoise(x, z) { const xi = Math.floor(x), zi = Math.floor(z), xf = x - xi, zf = z - zi, u = xf * xf * (3 - 2 * xf), v = zf * zf * (3 - 2 * zf); const a = hash(xi, zi), b = hash(xi + 1, zi), c = hash(xi, zi + 1), d = hash(xi + 1, zi + 1); return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v; }
function fbm(x, z, o = 4) { let s = 0, a = 1, f = 1, n = 0; for (let i = 0; i < o; i++) { s += a * vnoise(x * f, z * f); n += a; a *= .5; f *= 2.03; } return s / n; }

/* a small vector with the method names the gameplay code was written against */
class V {
  constructor(x = 0, y = 0, z = 0) { this.x = x; this.y = y; this.z = z; }
  set(x, y, z) { this.x = x; this.y = y; this.z = z; return this; }
  setScalar(s) { this.x = this.y = this.z = s; return this; }
  copy(v) { this.x = v.x; this.y = v.y; this.z = v.z; return this; }
  clone() { return new V(this.x, this.y, this.z); }
  add(v) { this.x += v.x; this.y += v.y; this.z += v.z; return this; }
  sub(v) { this.x -= v.x; this.y -= v.y; this.z -= v.z; return this; }
  addScaledVector(v, s) { this.x += v.x * s; this.y += v.y * s; this.z += v.z * s; return this; }
  multiplyScalar(s) { this.x *= s; this.y *= s; this.z *= s; return this; }
  divideScalar(s) { return this.multiplyScalar(1 / s); }
  negate() { this.x = -this.x; this.y = -this.y; this.z = -this.z; return this; }
  dot(v) { return this.x * v.x + this.y * v.y + this.z * v.z; }
  lengthSq() { return this.x * this.x + this.y * this.y + this.z * this.z; }
  length() { return Math.sqrt(this.lengthSq()); }
  normalize() { const l = this.length() || 1; return this.multiplyScalar(1 / l); }
  distanceTo(v) { return Math.sqrt(this.distanceToSquared(v)); }
  distanceToSquared(v) { const dx = this.x - v.x, dy = this.y - v.y, dz = this.z - v.z; return dx * dx + dy * dy + dz * dz; }
  lerp(v, t) { this.x += (v.x - this.x) * t; this.y += (v.y - this.y) * t; this.z += (v.z - this.z) * t; return this; }
  lerpVectors(a, b, t) { this.x = a.x + (b.x - a.x) * t; this.y = a.y + (b.y - a.y) * t; this.z = a.z + (b.z - a.z) * t; return this; }
  crossVectors(a, b) { const ax = a.x, ay = a.y, az = a.z, bx = b.x, by = b.y, bz = b.z; this.x = ay * bz - az * by; this.y = az * bx - ax * bz; this.z = ax * by - ay * bx; return this; }
  cross(v) { return this.crossVectors(this, v); }
  clampLength(a, b) { const l = this.length() || 1; return this.multiplyScalar(Math.max(a, Math.min(b, l)) / l); }
  fromArray(a, o = 0) { this.x = a[o]; this.y = a[o + 1]; this.z = a[o + 2]; return this; }
  toArray() { return [this.x, this.y, this.z]; }
  applyQuat(q) { /* q: pc.Quat */ const x = this.x, y = this.y, z = this.z, qx = q.x, qy = q.y, qz = q.z, qw = q.w;
    const tx = 2 * (qy * z - qz * y), ty = 2 * (qz * x - qx * z), tz = 2 * (qx * y - qy * x);
    this.x = x + qw * tx + qy * tz - qz * ty; this.y = y + qw * ty + qz * tx - qx * tz; this.z = z + qw * tz + qx * ty - qy * tx; return this; }
}
const vec = (x = 0, y = 0, z = 0) => new V(x, y, z);
/* hex colour to linear rgb, as three.js did with colour management on */
const s2l = c => c <= .04045 ? c * .0773993808 : Math.pow(c * .9478672986 + .0521327014, 2.4);
const hexLin = h => [s2l(((h >> 16) & 255) / 255), s2l(((h >> 8) & 255) / 255), s2l((h & 255) / 255)];
const hexSrgb = h => [((h >> 16) & 255) / 255, ((h >> 8) & 255) / 255, (h & 255) / 255];
const colLin = h => { const c = hexLin(h); return new pc.Color(c[0], c[1], c[2]); };
/* Euler (radians) to quaternion, matching three.js orders XYZ and YXZ */
function eulerQ(r, order, out) { const c1 = Math.cos(r.x / 2), c2 = Math.cos(r.y / 2), c3 = Math.cos(r.z / 2), s1 = Math.sin(r.x / 2), s2 = Math.sin(r.y / 2), s3 = Math.sin(r.z / 2);
  if (order === 'YXZ') out.set(s1 * c2 * c3 + c1 * s2 * s3, c1 * s2 * c3 - s1 * c2 * s3, c1 * c2 * s3 - s1 * s2 * c3, c1 * c2 * c3 + s1 * s2 * s3);
  else out.set(s1 * c2 * c3 + c1 * s2 * s3, c1 * s2 * c3 - s1 * c2 * s3, c1 * c2 * s3 + s1 * s2 * c3, c1 * c2 * c3 - s1 * s2 * s3);
  return out; }

/* ================= world layout + terrain ================= */
const TOWN = { x: 0, z: 18, r: 44, h: 3 }, CASTLE = { x: 8, z: -150, r: 34, h: 24 }, LAKE = { x: 140, z: 38, r: 58 };
const SHR = [{ x: -150, z: -35, name: 'Thornwood Shrine' }, { x: -120, z: 146, name: 'Sunken Shrine' }, { x: 58, z: 170, name: 'Hollow Hill Shrine' }, { x: 180, z: -80, name: 'Lakeside Shrine' }];
const RUINS = [{ x: -62, z: -92 }, { x: 98, z: -62 }, { x: -176, z: 66 }, { x: 150, z: 132 }];
const GATEC = { x: -68, z: 34 };
const ROADS = [[TOWN, CASTLE], ...SHR.map(s => [TOWN, s]), [TOWN, { x: 84, z: 30 }], [TOWN, GATEC]];
function segD(x, z, a, b) { const abx = b.x - a.x, abz = b.z - a.z; const t = clamp(((x - a.x) * abx + (z - a.z) * abz) / (abx * abx + abz * abz), 0, 1); return Math.hypot(x - a.x - abx * t, z - a.z - abz * t); }
function roadD(x, z) { let m = 1e9; for (const [a, b] of ROADS) m = Math.min(m, segD(x, z, a, b)); return m; }
function h0(x, z) {
  let h = (fbm(x / 95 + 3.1, z / 95 - 7.3) - .5) * 32 + (fbm(x / 26 + 11, z / 26 + 5) - .5) * 4.5;
  const r = Math.hypot(x, z); h += sstep(205, 290, r) * (46 + fbm(x / 45, z / 45) * 72);
  const dl = Math.hypot(x - LAKE.x, z - LAKE.z); h = lerp(h, -4.5 + 5.5 * (dl / LAKE.r) ** 2, sstep(LAKE.r + 32, LAKE.r * .55, dl));
  const dt = Math.hypot(x - TOWN.x, z - TOWN.z); h = lerp(h, TOWN.h, sstep(TOWN.r + 30, TOWN.r - 2, dt));
  const dc = Math.hypot(x - CASTLE.x, z - CASTLE.z); { const ck = sstep(CASTLE.r + 64, CASTLE.r + 4, dc); if (ck > .001) h = Math.max(h, CASTLE.h * ck + (fbm(x / 14, z / 14) - .5) * 3 * sstep(CASTLE.r, CASTLE.r + 20, dc)); }
  h = lerp(h, CASTLE.h, sstep(CASTLE.r + 6, CASTLE.r - 4, dc));
  return h; }
for (const s of [...SHR, ...RUINS, GATEC]) s.h = Math.max(1.8, h0(s.x, s.z));
const RIFT = { x: 112, z: -148, r: 30 }, SEALS = [{ x: 55, z: -95 }, { x: -108, z: -62 }, { x: -40, z: 108 }]; for (const q of [RIFT, ...SEALS]) q.h = Math.max(1.8, h0(q.x, q.z));
const FLATS = [...SHR.map(s => ({ x: s.x, z: s.z, h: s.h, r: 15 })), ...RUINS.map(s => ({ x: s.x, z: s.z, h: s.h, r: 11 })), { x: GATEC.x, z: GATEC.z, h: GATEC.h, r: 17 }, { x: RIFT.x, z: RIFT.z, h: RIFT.h, r: RIFT.r + 5 }, ...SEALS.map(s => ({ x: s.x, z: s.z, h: s.h, r: 9 }))];
function hraw(x, z) { let h = h0(x, z); for (const f of FLATS) { const d = Math.hypot(x - f.x, z - f.z); if (d < f.r + 24) h = lerp(h, f.h, sstep(f.r + 22, f.r, d)); } return h; }
const WS = 640, SEG = 256, STEP = WS / SEG, N1 = SEG + 1, HG = new Float32Array(N1 * N1);
for (let iz = 0; iz < N1; iz++) for (let ix = 0; ix < N1; ix++) HG[iz * N1 + ix] = hraw(-WS / 2 + ix * STEP, -WS / 2 + iz * STEP);
let REALM = null;
function terrainH(x, z) { if (REALM && REALM.hx) return REALM.hx(x, z); const gx = (x + WS / 2) / STEP, gz = (z + WS / 2) / STEP; const ix = clamp(Math.floor(gx), 0, SEG - 1), iz = clamp(Math.floor(gz), 0, SEG - 1), fx = gx - ix, fz = gz - iz;
  const a = HG[iz * N1 + ix], b = HG[(iz + 1) * N1 + ix], d = HG[iz * N1 + ix + 1], c = HG[(iz + 1) * N1 + ix + 1]; return fx + fz <= 1 ? a + (d - a) * fx + (b - a) * fz : c + (b - c) * (1 - fx) + (d - c) * (1 - fz); }
const inLake = (x, z) => !REALM && Math.hypot(x - LAKE.x, z - LAKE.z) < LAKE.r + 6;
const SUN = vec(-.9, .38, .3).normalize(), MOON = vec(.5, .3, -.8).normalize(), MOON2 = vec(.78, .42, -.48).normalize();

/* ================= device, app, camera, post ================= */
const canvas = $('c');
const device = await pc.createGraphicsDevice(canvas, { deviceTypes: [pc.DEVICETYPE_WEBGL2], antialias: false, alpha: false, powerPreference: 'high-performance' });
const DPR0 = Math.min(window.devicePixelRatio || 1, 1.5);
device.maxPixelRatio = DPR0;
const appOpts = new pc.AppOptions();
appOpts.graphicsDevice = device;
appOpts.componentSystems = [pc.RenderComponentSystem, pc.CameraComponentSystem, pc.LightComponentSystem];
appOpts.resourceHandlers = [pc.TextureHandler];
const app = new pc.AppBase(canvas);
app.init(appOpts);
app.setCanvasFillMode(pc.FILLMODE_FILL_WINDOW);
app.setCanvasResolution(pc.RESOLUTION_AUTO);
app.maxDeltaTime = .05;
const scene = app.scene;
const l2s = c => c <= .0031308 ? c * 12.92 : 1.055 * Math.pow(c, 1 / 2.4) - .055;
const colS = a => new pc.Color(l2s(a[0]), l2s(a[1]), l2s(a[2]));
const colHex = h => { const c = hexSrgb(h); return new pc.Color(c[0], c[1], c[2]); };

const camE = new pc.Entity('camera');
camE.addComponent('camera', { fov: 60, nearClip: .1, farClip: 900, clearColor: new pc.Color(.7, .68, .86),
  layers: [pc.LAYERID_WORLD, pc.LAYERID_DEPTH, pc.LAYERID_UI, pc.LAYERID_IMMEDIATE] });
app.root.addChild(camE);
const camera = { e: camE, position: vec(), fov: 60, quat: new pc.Quat(), aspect: 1 };
const CF = new pc.CameraFrame(app, camE.camera);
CF.rendering.toneMapping = pc.TONEMAP_NEUTRAL;
CF.rendering.samples = 1;
CF.rendering.sharpness = 0;
CF.bloom.intensity = .03; CF.bloom.blurLevel = 14; CF.bloom.threshold = 1.2;
CF.grading.enabled = true; CF.grading.saturation = 1.14; CF.grading.contrast = 1.08; CF.grading.brightness = 1; CF.grading.tint = new pc.Color(1, .97, .94);
CF.vignette.intensity = .38; CF.vignette.inner = .45; CF.vignette.outer = 1.15; CF.vignette.curvature = .6; CF.vignette.color = new pc.Color(0, 0, 0);
CF.ssao.type = 'none';
CF.taa.enabled = false;
CF.update();
/* quality tiers: 0 high (TAA + SSAO), 1 medium, 2 low */
const QUAL = { lvl: 0 };
function applyQuality(l) { QUAL.lvl = l;
  device.maxPixelRatio = [DPR0, Math.min(DPR0, 1.25), 1][l];
  CF.rendering.renderTargetScale = [1, 1, .85][l];
  CF.taa.enabled = l === 0; CF.rendering.sharpness = l === 0 ? .35 : 0;
  CF.ssao.type = l === 0 ? 'lighting' : 'none';
  if (l === 0) { CF.ssao.intensity = .55; CF.ssao.radius = 1.6; CF.ssao.samples = 10; CF.ssao.power = 1.4; CF.ssao.minAngle = 10; CF.ssao.scale = .5; CF.ssao.blurEnabled = true; }
  CF.bloom.intensity = l === 2 ? .02 : .03;
  if (typeof sunE !== 'undefined') { sunE.light.numCascades = l === 2 ? 2 : 3; sunE.light.shadowResolution = l === 2 ? 1024 : 2048; }
  CF.update(); app.resizeCanvas(); }
addEventListener('resize', () => app.resizeCanvas());

/* ================= lights ================= */
const sunE = new pc.Entity('sun');
sunE.addComponent('light', { type: 'directional', color: colS(hexLin(0xffc27e)), intensity: 1.85, castShadows: true,
  shadowResolution: 2048, numCascades: 3, cascadeDistribution: .55, shadowDistance: 120, shadowBias: .25, normalOffsetBias: .06,
  shadowType: pc.SHADOW_PCF3_32F });
app.root.addChild(sunE);
function aimSun(d) { /* lights shine along local -Y: point +Y at the sun */ const up = new pc.Vec3(0, 1, 0), t = new pc.Vec3(d.x, d.y, d.z).normalize(), ax = new pc.Vec3().cross(up, t);
  const s = ax.length(), ang = Math.atan2(s, up.dot(t)); if (s > 1e-6) ax.mulScalar(1 / s); else ax.set(1, 0, 0);
  sunE.setRotation(new pc.Quat().setFromAxisAngle(ax, ang * pc.math.RAD_TO_DEG)); }
aimSun(SUN);
scene.ambientLight = colS([.2, .17, .27]);
scene.fog.type = pc.FOG_EXP2; scene.fog.color = colS([.52, .48, .84]); scene.fog.density = .0027;
scene.skyboxIntensity = 1.15; scene.exposure = 1.1;

/* height fog with a warm bloom toward the sun, for every lit material */
const CHUNKS = pc.ShaderChunks.get(device, pc.SHADERLANGUAGE_GLSL);
CHUNKS.set('fogPS', `
float dBlendModeFogFactor = 1.0;
#if (FOG != NONE)
  uniform vec3 fog_color;
  uniform float fog_density;
  uniform float fog_start;
  uniform float fog_end;
#endif
#ifdef VERTEXSHADER
  float getFogFactor(float depth) {
    float fogFactor = 1.0;
    #if (FOG == EXP2)
      fogFactor = exp(-depth * depth * fog_density * fog_density);
    #endif
    return clamp(fogFactor, 0.0, 1.0);
  }
  vec3 addFog(vec3 color, float depth) {
    #if (FOG != NONE)
      return mix(fog_color * dBlendModeFogFactor, color, getFogFactor(depth));
    #endif
    return color;
  }
#else
  uniform vec3 uCamPos;
  uniform vec3 uSunDir;
  vec3 addFog(vec3 color) {
    #if (FOG != NONE)
      vec3 fv = vPositionW - uCamPos; float fDist = length(fv); vec3 fDir = fv / max(fDist, 1e-3);
      float fY = uCamPos.y + fDir.y * fDist * .5; float fDen = fog_density * exp(-max(fY - 8., 0.) * .016);
      float ff = 1. - exp(-fDen * fDen * fDist * fDist);
      float fSun = pow(max(dot(fDir, uSunDir), 0.), 6.);
      vec3 fCol = mix(fog_color, fog_color * vec3(2.6, 1.72, 1.) + vec3(.02), fSun * .8);
      return mix(color, fCol * dBlendModeFogFactor, ff);
    #endif
    return color;
  }
#endif
`);
const SC = { cam: device.scope.resolve('uCamPos'), sun: device.scope.resolve('uSunDir'), t: device.scope.resolve('uT'), wt: device.scope.resolve('uWT') };
const uCam = new Float32Array(3), uSunA = new Float32Array([SUN.x, SUN.y, SUN.z]);

/* ================= textures ================= */
const TEXP = [];
const loadImg = src => new Promise(res => { const i = new Image(); i.onload = () => res(i); i.onerror = () => res(null); i.src = src; });
function mkTex(img, name, srgb, clampE) { const t = new pc.Texture(device, { name, width: img ? img.width : 4, height: img ? img.height : 4, format: srgb ? pc.PIXELFORMAT_SRGBA8 : pc.PIXELFORMAT_RGBA8, mipmaps: true, anisotropy: 8,
    addressU: clampE ? pc.ADDRESS_CLAMP_TO_EDGE : pc.ADDRESS_REPEAT, addressV: clampE ? pc.ADDRESS_CLAMP_TO_EDGE : pc.ADDRESS_REPEAT, minFilter: pc.FILTER_LINEAR_MIPMAP_LINEAR, magFilter: pc.FILTER_LINEAR });
  if (img) t.setSource(img); return t; }
const TEXN = { bricksP: ['bricks_pale', 1], leavesA: ['leaves_a', 1], grass: ['grass', 1], grassN: ['grass_n', 0], dirt: ['dirt', 1], dirtN: ['dirt_n', 0], rock: ['rock', 1], rockN: ['rock_n', 0], sand: ['sand', 1], cobble: ['cobble', 1], cobbleN: ['cobble_n', 0], snow: ['snow', 1],
  bricks: ['bricks', 1], bricksN: ['bricks_n', 0], timber: ['timber', 1], timberN: ['timber_n', 0], roof: ['roof', 1], roofN: ['roof_n', 0], bark: ['bark', 1], barkN: ['bark_n', 0], waterN: ['water_n', 0], macro: ['macro', 0],
  leaves: ['leaves', 1], win: ['window', 1], winE: ['window_e', 1], door: ['door', 1] };
const TX = {};
await Promise.all(Object.entries(TEXN).map(async ([k, [n, srgb]]) => { const lf = n.startsWith('leaves'); const img = await loadImg('../tex/' + n + (lf ? '.png' : '.jpg')); TX[k] = mkTex(img, n, !!srgb, lf); }));
function canvasTex(w, h, draw, o = {}) { const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h);
  const t = new pc.Texture(device, { width: w, height: h, format: o.srgb === false ? pc.PIXELFORMAT_RGBA8 : pc.PIXELFORMAT_SRGBA8, mipmaps: true,
    addressU: o.repeat ? pc.ADDRESS_REPEAT : pc.ADDRESS_CLAMP_TO_EDGE, addressV: o.repeat ? pc.ADDRESS_REPEAT : pc.ADDRESS_CLAMP_TO_EDGE, anisotropy: 4 });
  t.setSource(c); return t; }
const dotTex = canvasTex(64, 64, (g, w) => { const r = g.createRadialGradient(32, 32, 0, 32, 32, 32); r.addColorStop(0, '#fff'); r.addColorStop(.35, 'rgba(255,255,255,.6)'); r.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = r; g.fillRect(0, 0, w, w); }, { srgb: false });
const flareTex = canvasTex(128, 128, (g) => { g.translate(64, 64); const r = g.createRadialGradient(0, 0, 0, 0, 0, 64); r.addColorStop(0, '#fff'); r.addColorStop(.18, 'rgba(255,255,255,.7)'); r.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = r; g.beginPath(); g.arc(0, 0, 64, 0, TAU); g.fill(); g.fillStyle = 'rgba(255,255,255,.9)'; for (let i = 0; i < 4; i++) { g.rotate(Math.PI / 2); g.beginPath(); g.moveTo(-5, 0); g.lineTo(0, -62); g.lineTo(5, 0); g.fill(); } }, { srgb: false });
const smokeTex = canvasTex(64, 64, (g) => { for (let i = 0; i < 14; i++) { const x = 32 + rnd(-11, 11), y = 32 + rnd(-11, 11), rr = rnd(9, 19); const r = g.createRadialGradient(x, y, 0, x, y, rr); r.addColorStop(0, 'rgba(255,255,255,.35)'); r.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = r; g.fillRect(0, 0, 64, 64); } }, { srgb: false });

/* ================= geometry: small generators and a merging builder ================= */
/* each generator returns {p,n,u,i}: positions, normals, uvs and indices, counter-clockwise from outside */
function G_box(w, h, d, ty = 0) { const p = [], n = [], u = [], i = []; const hw = w / 2, hh = h / 2, hd = d / 2;
  const F = [[[1, 0, 0], [0, 0, -1], [0, 1, 0]], [[-1, 0, 0], [0, 0, 1], [0, 1, 0]], [[0, 1, 0], [1, 0, 0], [0, 0, -1]], [[0, -1, 0], [1, 0, 0], [0, 0, 1]], [[0, 0, 1], [1, 0, 0], [0, 1, 0]], [[0, 0, -1], [-1, 0, 0], [0, 1, 0]]];
  for (const [N, U, W] of F) { const b = p.length / 3; for (const [su, sv] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { const x = N[0] + U[0] * su + W[0] * sv, y = N[1] + U[1] * su + W[1] * sv, z = N[2] + U[2] * su + W[2] * sv; p.push(x * hw, y * hh + ty, z * hd); n.push(...N); u.push((su + 1) / 2, (sv + 1) / 2); } i.push(b, b + 1, b + 2, b, b + 2, b + 3); }
  return { p, n, u, i }; }
function G_cyl(rt, rb, h, seg, caps = true, ty = 0) { const p = [], n = [], u = [], i = []; const sl = (rb - rt) / h;
  for (let k = 0; k <= seg; k++) { const a = k / seg * TAU, s = Math.sin(a), c = Math.cos(a), nl = Math.hypot(1, sl); for (const [r, y, v] of [[rb, -h / 2, 0], [rt, h / 2, 1]]) { p.push(s * r, y + ty, c * r); n.push(s / nl, sl / nl, c / nl); u.push(k / seg, v); } }
  for (let k = 0; k < seg; k++) { const a = k * 2; i.push(a, a + 2, a + 1, a + 1, a + 2, a + 3); }
  if (caps) for (const [r, y, ny] of [[rt, h / 2, 1], [rb, -h / 2, -1]]) { if (r <= 0) continue; const c0 = p.length / 3; p.push(0, y + ty, 0); n.push(0, ny, 0); u.push(.5, .5);
    for (let k = 0; k <= seg; k++) { const a = k / seg * TAU; p.push(Math.sin(a) * r, y + ty, Math.cos(a) * r); n.push(0, ny, 0); u.push(.5 + Math.sin(a) * .5, .5 + Math.cos(a) * .5); }
    for (let k = 0; k < seg; k++) ny > 0 ? i.push(c0, c0 + 1 + k, c0 + 2 + k) : i.push(c0, c0 + 2 + k, c0 + 1 + k); }
  return { p, n, u, i }; }
function G_sphere(r, ws = 16, hs = 12) { const p = [], n = [], u = [], i = [];
  for (let y = 0; y <= hs; y++) { const v = y / hs, th = v * Math.PI; for (let x = 0; x <= ws; x++) { const uu = x / ws, ph = uu * TAU; const nx = -Math.cos(ph) * Math.sin(th), ny = Math.cos(th), nz = Math.sin(ph) * Math.sin(th); p.push(nx * r, ny * r, nz * r); n.push(nx, ny, nz); u.push(uu, 1 - v); } }
  for (let y = 0; y < hs; y++) for (let x = 0; x < ws; x++) { const a = y * (ws + 1) + x, b = a + ws + 1; if (y !== 0) i.push(a, b, a + 1); if (y !== hs - 1) i.push(a + 1, b, b + 1); }
  return { p, n, u, i }; }
function G_octa(r) { const V6 = [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]], F = [[0, 2, 4], [4, 2, 1], [1, 2, 5], [5, 2, 0], [0, 4, 3], [4, 1, 3], [1, 5, 3], [5, 0, 3]];
  const p = [], n = [], u = [], i = []; for (const f of F) { const A = V6[f[0]], B = V6[f[1]], C = V6[f[2]]; const nn = vec().crossVectors(vec(B[0] - A[0], B[1] - A[1], B[2] - A[2]), vec(C[0] - A[0], C[1] - A[1], C[2] - A[2])).normalize(); const b = p.length / 3;
    for (const Q of [A, B, C]) { p.push(Q[0] * r, Q[1] * r, Q[2] * r); n.push(nn.x, nn.y, nn.z); u.push(0, 0); } i.push(b, b + 1, b + 2); } return { p, n, u, i }; }
function G_plane(w, h) { return { p: [-w / 2, -h / 2, 0, w / 2, -h / 2, 0, w / 2, h / 2, 0, -w / 2, h / 2, 0], n: [0, 0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1], u: [0, 0, 1, 0, 1, 1, 0, 1], i: [0, 1, 2, 0, 2, 3] }; }
function G_flat(r0, r1, seg, a0 = 0, a1 = TAU) { /* a disc or ring lying in XZ, facing up */ const p = [], n = [], u = [], i = [];
  for (let k = 0; k <= seg; k++) { const a = a0 + (a1 - a0) * k / seg, s = Math.sin(a), c = Math.cos(a); p.push(s * r0, 0, c * r0, s * r1, 0, c * r1); n.push(0, 1, 0, 0, 1, 0); u.push(.5 + s * r0 / r1 / 2, .5 + c * r0 / r1 / 2, .5 + s / 2, .5 + c / 2); }
  for (let k = 0; k < seg; k++) { const a = k * 2; i.push(a, a + 1, a + 3, a, a + 3, a + 2); } return { p, n, u, i }; }
function G_lathe(prof, seg) { const p = [], n = [], u = [], i = [];
  for (let k = 0; k <= seg; k++) { const a = k / seg * TAU, s = Math.sin(a), c = Math.cos(a); prof.forEach(([r, y], j) => { p.push(s * r, y, c * r); u.push(k / seg, j / (prof.length - 1)); n.push(0, 0, 0); }); }
  const L = prof.length; for (let k = 0; k < seg; k++) for (let j = 0; j < L - 1; j++) { const a = k * L + j, b = a + L; i.push(a, b, a + 1, a + 1, b, b + 1); } return calcNormals({ p, n, u, i }); }
function G_torus(R, r, rs, ts) { const p = [], n = [], u = [], i = [];
  for (let j = 0; j <= rs; j++) for (let k = 0; k <= ts; k++) { const a = k / ts * TAU, b = j / rs * TAU; const cx = Math.cos(a) * R, cy = Math.sin(a) * R; const nx = Math.cos(a) * Math.cos(b), ny = Math.sin(a) * Math.cos(b), nz = Math.sin(b);
    p.push(cx + nx * r, cy + ny * r, nz * r); n.push(nx, ny, nz); u.push(k / ts, j / rs); }
  for (let j = 0; j < rs; j++) for (let k = 0; k < ts; k++) { const a = j * (ts + 1) + k, b = a + ts + 1; i.push(a, a + 1, b, a + 1, b + 1, b); } return { p, n, u, i }; }
/* bumpy rock shapes: displace a sphere by a few sine fields, then recompute normals */
function lumpyGeo(g, seed, amp, fn) { let sd = seed; const R = () => { sd = (sd * 16807) % 2147483647; return (sd - 1) / 2147483646; }; const K = []; for (let k = 0; k < 8; k++) K.push([vec(R() * 2 - 1, R() * 2 - 1, R() * 2 - 1).normalize().multiplyScalar(lerp(1.2, 5, R())), R() * TAU, lerp(.04, .16, R()) * amp]);
  const v = vec(); for (let q = 0; q < g.p.length; q += 3) { v.set(g.p[q], g.p[q + 1], g.p[q + 2]); let d = 1; for (const [k, ph, a] of K) d += Math.sin(v.dot(k) + ph) * a; fn(v, d); g.p[q] = v.x; g.p[q + 1] = v.y; g.p[q + 2] = v.z; }
  weld(g); calcNormals(g); return g; }
function weld(g) { const map = new Map(), p = [], u = [], rem = []; for (let q = 0; q < g.p.length / 3; q++) { const k = g.p[q * 3].toFixed(4) + ',' + g.p[q * 3 + 1].toFixed(4) + ',' + g.p[q * 3 + 2].toFixed(4); let j = map.get(k); if (j === undefined) { j = p.length / 3; map.set(k, j); p.push(g.p[q * 3], g.p[q * 3 + 1], g.p[q * 3 + 2]); u.push(g.u[q * 2], g.u[q * 2 + 1]); } rem.push(j); }
  g.i = g.i.map(x => rem[x]); g.p = p; g.u = u; g.n = new Array(p.length).fill(0); return g; }
function calcNormals(g) { const n = new Float32Array(g.p.length), P = g.p; for (let k = 0; k < g.i.length; k += 3) { const a = g.i[k] * 3, b = g.i[k + 1] * 3, c = g.i[k + 2] * 3;
    const ux = P[b] - P[a], uy = P[b + 1] - P[a + 1], uz = P[b + 2] - P[a + 2], vx = P[c] - P[a], vy = P[c + 1] - P[a + 1], vz = P[c + 2] - P[a + 2]; const nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
    for (const o of [a, b, c]) { n[o] += nx; n[o + 1] += ny; n[o + 2] += nz; } }
  for (let q = 0; q < n.length; q += 3) { const l = Math.hypot(n[q], n[q + 1], n[q + 2]) || 1; n[q] /= l; n[q + 1] /= l; n[q + 2] /= l; } g.n = Array.from(n); return g; }
/* the builder bakes transformed copies of shapes into one mesh, with per-copy colour and world-scaled UVs */
const _m4 = new pc.Mat4(), _q4 = new pc.Quat(), _v4 = new pc.Vec3(), _s4 = new pc.Vec3(), _e4 = { x: 0, y: 0, z: 0 };
class MB {
  constructor() { this.p = []; this.n = []; this.u = []; this.c = []; this.i = []; }
  /* tile: world-scaled box-projected UVs (like the old suv shader); cyl: wrap UVs around by circumference */
  add(g, x, y, z, sx = 1, sy = 1, sz = 1, ry = 0, rx = 0, rz = 0, col = null, tile = 0, cylUV = 0) {
    _e4.x = rx; _e4.y = ry; _e4.z = rz; eulerQ(_e4, 'XYZ', _q4); _v4.set(x, y, z); _s4.set(sx, sy, sz); _m4.setTRS(_v4, _q4, _s4);
    const base = this.p.length / 3, m = _m4.data, cr = col ? col[0] : 1, cg = col ? col[1] : 1, cb = col ? col[2] : 1, ca = col && col.length > 3 ? col[3] : 1;
    for (let k = 0; k < g.p.length / 3; k++) { const px = g.p[k * 3], py = g.p[k * 3 + 1], pz = g.p[k * 3 + 2], nx = g.n[k * 3], ny = g.n[k * 3 + 1], nz = g.n[k * 3 + 2];
      this.p.push(m[0] * px + m[4] * py + m[8] * pz + m[12], m[1] * px + m[5] * py + m[9] * pz + m[13], m[2] * px + m[6] * py + m[10] * pz + m[14]);
      let tx = (m[0] * nx / sx + m[4] * ny / sy + m[8] * nz / sz), ty = (m[1] * nx / sx + m[5] * ny / sy + m[9] * nz / sz), tz = (m[2] * nx / sx + m[6] * ny / sy + m[10] * nz / sz);
      const l = Math.hypot(tx, ty, tz) || 1; this.n.push(tx / l, ty / l, tz / l);
      if (tile) { const qx = px * sx, qy = py * sy, qz = pz * sz, ax = Math.abs(nx), ay = Math.abs(ny), az = Math.abs(nz);
        if (ay > Math.max(ax, az)) this.u.push(qx / tile, qz / tile); else if (ax > az) this.u.push(qz / tile, qy / tile); else this.u.push(qx / tile, qy / tile); }
      else if (cylUV) this.u.push(g.u[k * 2] * cylUV * sx, g.u[k * 2 + 1] * sy / 3.2);
      else this.u.push(g.u[k * 2], g.u[k * 2 + 1]);
      this.c.push(cr, cg, cb, ca); }
    for (const q of g.i) this.i.push(base + q); return this; }
  mesh(extra) { const m = new pc.Mesh(device); const nv = this.p.length / 3; m.setPositions(new Float32Array(this.p)); m.setNormals(new Float32Array(this.n)); m.setUvs(0, new Float32Array(this.u)); if (extra) for (const [sem, data, n] of extra) m.setVertexStream(sem, data, n);
    m.setColors(new Float32Array(this.c)); m.setIndices(nv > 65535 ? new Uint32Array(this.i) : new Uint16Array(this.i)); m.update(pc.PRIMITIVE_TRIANGLES); return m; }
  get empty() { return this.i.length === 0; }
}
/* scene helpers: one entity per drawable, kept in named groups so whole areas can be hidden */
const VALE = new pc.Entity('vale'); app.root.addChild(VALE);
function draw(mesh, mat, opt = {}) { const e = new pc.Entity(opt.name || 'mesh'); const mi = new pc.MeshInstance(mesh, mat);
  e.addComponent('render', { meshInstances: [mi], castShadows: !!opt.cast, receiveShadows: opt.recv !== false });
  (opt.parent || VALE).addChild(e); if (opt.pos) e.setLocalPosition(opt.pos[0], opt.pos[1], opt.pos[2]); return e; }
function gmesh(g) { const b = new MB(); b.add(g, 0, 0, 0); return b.mesh(); }
/* materials: three.js-style parameters onto StandardMaterial */
function std(o = {}) { const m = new pc.StandardMaterial(); m.useMetalness = true; m.metalness = o.metalness ?? 0; m.gloss = 1 - (o.roughness ?? 1); m.shaderChunksVersion = '2.24';
  if (o.color !== undefined) m.diffuse = Array.isArray(o.color) ? colS(o.color) : colHex(o.color);
  if (o.map) { m.diffuseMap = o.map; } if (o.normalMap) { m.normalMap = o.normalMap; m.bumpiness = o.bump ?? 1; }
  if (o.emissive !== undefined) { m.emissive = Array.isArray(o.emissive) ? colS(o.emissive) : colHex(o.emissive); m.emissiveIntensity = o.ei ?? 1; }
  if (o.emissiveMap) m.emissiveMap = o.emissiveMap;
  if (o.vc) { m.diffuseVertexColor = true; m.diffuseVertexColorChannel = 'rgb'; }
  if (o.alphaTest) { m.alphaTest = o.alphaTest; m.opacityMap = o.map; m.opacityMapChannel = 'a'; }
  if (o.opacity !== undefined && o.opacity < 1) { m.opacity = o.opacity; m.blendType = pc.BLEND_NORMAL; m.depthWrite = false; }
  if (o.double) { m.cull = pc.CULLFACE_NONE; m.twoSidedLighting = true; }
  if (o.env !== undefined) m.reflectivity = o.env;
  m.update(); return m; }
function unlit(o = {}) { /* additive or alpha glow material for effects */ const m = new pc.StandardMaterial(); m.shaderChunksVersion = '2.24'; m.useLighting = false; m.useSkybox = false; m.useFog = !!o.fog;
  m.diffuse = new pc.Color(0, 0, 0); m.specular = new pc.Color(0, 0, 0); m.emissive = o.color !== undefined ? (Array.isArray(o.color) ? colS(o.color) : colHex(o.color)) : new pc.Color(1, 1, 1); m.emissiveIntensity = o.ei ?? 1;
  if (o.map) { m.emissiveMap = o.map; m.opacityMap = o.map; m.opacityMapChannel = 'a'; }
  m.opacity = o.opacity ?? 1; m.blendType = o.add ? pc.BLEND_ADDITIVEALPHA : pc.BLEND_NORMAL; m.depthWrite = false; if (o.noDepth) m.depthTest = false; m.cull = pc.CULLFACE_NONE; m.update(); return m; }
/* the engine wants one uniform per declaration line */
const fixU = code => code.replace(/uniform\s+(\w+)\s+([\w\s,\[\]]+);/g, (m, t, names) => names.includes(',') ? names.split(',').map(n => `uniform ${t} ${n.trim()};`).join('') : m);
function setChunks(m, o) { const c = m.getShaderChunks(pc.SHADERLANGUAGE_GLSL); for (const k in o) c.set(k, fixU(o[k])); m.update(); return m; }
function shaderMat(d) { if (d.vertexGLSL) d.vertexGLSL = fixU(d.vertexGLSL); if (d.fragmentGLSL) d.fragmentGLSL = fixU(d.fragmentGLSL); return new pc.ShaderMaterial(d); }
/* vertex chunk wrapper: keep the stock transform core, add a hook that displaces the local position */
const TC0 = CHUNKS.get('transformCoreVS');
function displaceVS(code) { return TC0.replace('return localPos;', code + '\n\treturn localPos;'); }

/* ================= sky dome + environment lighting ================= */
const SKYU = { uZen: [.018, .055, .72], uHor: [.62, .55, .88], uWarm: [1.7, .95, .5], uHalo: [1.6, 1.12, .7], uDisc: [24, 20, 14], uGnd: [.34, .3, .46], uCl0: [.42, .43, .92], uCl1: [2.05, 1.88, 1.7], uCov: [.6, .685, 1], uMoonK: 1, uAur: 0, uStar: 0, uEcl: 0 };
const skyMat = shaderMat({ uniqueName: 'svSky', attributes: { vertex_position: pc.SEMANTIC_POSITION },
  vertexGLSL: `attribute vec3 vertex_position;uniform mat4 matrix_model;uniform mat4 matrix_viewProjection;varying vec3 vD;
    void main(){vD=vertex_position;vec4 p=matrix_viewProjection*matrix_model*vec4(vertex_position,1.);gl_Position=p.xyww;}`,
  fragmentGLSL: `#include "tonemappingPS"
#include "gammaPS"
precision highp float;varying vec3 vD;uniform vec3 uSun,uMoon,uMoon2,uZen,uHor,uWarm,uHalo,uDisc,uGnd,uCl0,uCl1,uCov;uniform float uT,uMoonK,uAur,uStar,uEcl;
float h1(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
float vn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h1(i),h1(i+vec2(1.,0.)),f.x),mix(h1(i+vec2(0.,1.)),h1(i+vec2(1.,1.)),f.x),f.y);}
float fb(vec2 p){float s=0.,a=.5;for(int i=0;i<5;i++){s+=a*vn(p);p=p*2.03+vec2(1.7,9.2);a*=.5;}return s;}
void main(){vec3 d=normalize(vD);float y=d.y;float sd=max(dot(d,uSun),0.);
vec3 c=mix(uHor,uZen,pow(clamp(y,0.,1.),.34));
c=mix(c,uWarm,pow(sd,3.)*(1.-smoothstep(-.05,.5,y))*.9);
float ang=atan(d.x,d.z);
if(uStar>0.){vec2 sp=floor(vec2(ang*120.,y*120.));c+=uStar*step(.996,h1(sp))*smoothstep(.06,.35,y)*vec3(.85,.9,1.)*(.5+.5*sin(uT*2.+h1(sp+3.)*30.));}
if(uAur>0.){float band=sin(ang*4.+fb(vec2(ang*1.5,uT*.04))*7.);float cur=smoothstep(.45,1.,band)*smoothstep(.1,.28,y)*smoothstep(.8,.32,y);
  float rays=.55+.45*vn(vec2(ang*70.,uT*.25));c+=uAur*cur*rays*mix(vec3(.08,1.,.45),vec3(.35,.3,1.),smoothstep(.22,.62,y));}
c+=uHalo*pow(sd,28.)*.55+uDisc*smoothstep(.9994,.99965,sd);
if(uEcl>0.){float cor=smoothstep(.9986,.99952,sd)*(1.-smoothstep(.99952,.99962,sd));c=mix(c,vec3(.004,0.,.012),uEcl*smoothstep(.99950,.99960,sd));c+=uEcl*vec3(1.7,.75,1.5)*cor*2.6+uEcl*vec3(.55,.12,.45)*pow(sd,90.)*.9;}
c=mix(c,uGnd,smoothstep(0.,-.2,y));
if(y>0.){vec2 cp=d.xz/(y+.14)*.6+vec2(uT*.003,uT*.001);float dens=fb(cp)*.7+fb(cp*3.1+7.3)*.38;
  float cl=smoothstep(uCov.x,uCov.y,dens)*smoothstep(0.,.13,y);vec2 so=normalize(uSun.xz+1e-4)*.1;vec2 cq=cp+so;float tow=fb(cq)*.7+fb(cq*3.1+7.3)*.38;
  float la=clamp(.5+(dens-tow)*3.4,0.,1.);float edge=1.-smoothstep(uCov.x,uCov.y+.08,dens);
  vec3 cc=mix(uCl0,uCl1,la*(.62+.38*pow(sd,1.2))+.08);cc+=uCl1*edge*pow(sd,3.)*.9;c=mix(c,cc,cl*uCov.z);}
float m=dot(d,uMoon);c+=uMoonK*vec3(.5,.52,.6)*smoothstep(.99935,.9996,m)*.55;
float m2=dot(d,uMoon2);c+=uMoonK*vec3(.25,.45,.5)*smoothstep(.99972,.99984,m2)*.45;
gl_FragColor=vec4(gammaCorrectOutput(toneMap(c)),1.);}` });
skyMat.cull = pc.CULLFACE_FRONT; skyMat.depthWrite = false;
for (const k in SKYU) skyMat.setParameter(k, SKYU[k]);
skyMat.setParameter('uSun', [SUN.x, SUN.y, SUN.z]); skyMat.setParameter('uMoon', [MOON.x, MOON.y, MOON.z]); skyMat.setParameter('uMoon2', [MOON2.x, MOON2.y, MOON2.z]); skyMat.setParameter('uT', 0);
skyMat.update();
const skyE = draw(gmesh(G_sphere(450, 32, 16)), skyMat, { name: 'sky', parent: app.root, recv: false });
skyE.render.meshInstances[0].cull = false;
/* environment: evaluate the sky (without clouds) on the CPU into a small HDR cubemap, then let the engine prefilter it */
function f2h(v) { const f = new Float32Array(1), i = new Uint32Array(f.buffer); f[0] = v; const x = i[0], s = (x >> 16) & 0x8000; let e = ((x >> 23) & 0xff) - 112, m = x & 0x7fffff;
  if (e <= 0) return s; if (e >= 31) return s | 0x7c00; return s | (e << 10) | (m >> 13); }
function skyAt(d, out) { const y = d.y, sd = Math.max(d.x * SUN.x + d.y * SUN.y + d.z * SUN.z, 0), U = SKYU; const k = Math.pow(clamp(y, 0, 1), .34), w = Math.pow(sd, 3) * (1 - sstep(-.05, .5, y)) * .9, hh = Math.pow(sd, 28) * .55, g = sstep(0, -.2, y);
  for (let j = 0; j < 3; j++) { let c = lerp(U.uHor[j], U.uZen[j], k); c = lerp(c, U.uWarm[j], w); c += U.uHalo[j] * hh; c = lerp(c, U.uGnd[j], g);
    /* the clouds add a soft bright layer overhead */ c = lerp(c, lerp(U.uCl0[j], U.uCl1[j], .5 + .4 * sd), sstep(0, .25, y) * .35); out[j] = c; } return out; }
let envAtlas = null;
function bakeEnv() { const N = 48, faces = [], o = [0, 0, 0], d = vec();
  for (let f = 0; f < 6; f++) { const a = new Uint16Array(N * N * 4); for (let py = 0; py < N; py++) for (let px = 0; px < N; px++) { const u = 2 * (px + .5) / N - 1, v = 2 * (py + .5) / N - 1;
      if (f === 0) d.set(1, -v, -u); else if (f === 1) d.set(-1, -v, u); else if (f === 2) d.set(u, 1, v); else if (f === 3) d.set(u, -1, -v); else if (f === 4) d.set(u, -v, 1); else d.set(-u, -v, -1);
      d.x = -d.x; d.normalize(); skyAt(d, o); const q = (py * N + px) * 4; a[q] = f2h(o[0]); a[q + 1] = f2h(o[1]); a[q + 2] = f2h(o[2]); a[q + 3] = f2h(1); } faces.push(a); }
  const cube = new pc.Texture(device, { name: 'skyCube', cubemap: true, width: N, height: N, format: pc.PIXELFORMAT_RGBA16F, mipmaps: false, levels: [faces], minFilter: pc.FILTER_LINEAR, magFilter: pc.FILTER_LINEAR });
  const at = pc.EnvLighting.generateAtlas(cube); cube.destroy(); if (envAtlas) envAtlas.destroy(); envAtlas = at; scene.envAtlas = at; }
bakeEnv();

/* ================= terrain: splatted textures, triplanar rock, macro variation ================= */
const GM = new Uint8Array(N1 * N1);
function valeRule(x, z, h, up, n1, o) { let g = 1, d = 0, r = 0, s = 0, cb = 0, sn = 0;
  const fo = sstep(.5, .6, fbm(x / 70 + 40, z / 70 - 20, 3)); d += fo * .5 * sstep(.35, .75, vnoise(x / 7, z / 7));
  const dl = Math.hypot(x - LAKE.x, z - LAKE.z), sa = sstep(2.4, .8, h) * sstep(LAKE.r + 20, LAKE.r - 6, dl); s += sa * 4;
  const rd = sstep(3.4, 1.5, roadD(x, z)); d += rd * 5;
  const dt = Math.hypot(x - TOWN.x, z - TOWN.z), cob = sstep(TOWN.r - 3, TOWN.r - 9, dt); cb += cob * 7;
  const cy = sstep(25, 23, Math.max(Math.abs(x - CASTLE.x), Math.abs(z - CASTLE.z))); cb += cy * 7;
  for (const f of FLATS) { const dd = Math.hypot(x - f.x, z - f.z); if (dd < f.r) { const k = sstep(f.r, f.r - 5, dd); d += k * 2; cb += k * 1.5 * sstep(.45, .6, vnoise(x / 2.2, z / 2.2)); } }
  const ro = sstep(.9, .74, up); r += ro * 7 + sstep(42, 70, h) * 2;
  const snw = sstep(56, 78, h + n1 * 12) * sstep(.55, .8, up); sn += snw * 9;
  o.w[0] = g; o.w[1] = d; o.w[2] = r; o.w[3] = s; o.w[4] = cb; o.w[5] = sn; const k = (.84 + .3 * n1) * (1 - fo * .22); o.c[0] = k; o.c[1] = k * (1 + .03 * (1 - fo)); o.c[2] = k * .96;
  o.gm = sstep(.86, .93, up) * sstep(1.3, 2.2, h) * (1 - fo * .35) * (1 - sstep(TOWN.r + 4, TOWN.r - 4, dt)) * (1 - cy); }
const TERR = {};
{ const P = new Float32Array(N1 * N1 * 3), Nn = new Float32Array(N1 * N1 * 3), C = new Float32Array(N1 * N1 * 4), SA = new Float32Array(N1 * N1 * 4), SB = new Float32Array(N1 * N1 * 2);
  for (let iz = 0; iz < N1; iz++) for (let ix = 0; ix < N1; ix++) { const i = iz * N1 + ix; P[i * 3] = -WS / 2 + ix * STEP; P[i * 3 + 2] = -WS / 2 + iz * STEP; }
  const idx = new Uint32Array(SEG * SEG * 6); let q = 0; for (let iz = 0; iz < SEG; iz++) for (let ix = 0; ix < SEG; ix++) { const a = iz * N1 + ix, b = a + 1, c = a + N1, d = c + 1; idx[q++] = a; idx[q++] = c; idx[q++] = b; idx[q++] = b; idx[q++] = c; idx[q++] = d; }
  const m = new pc.Mesh(device);
  /* one vertex: normalised splat weights, tint and grass mask from a world's paint rule */
  TERR.paintVert = (x, z, h, up, rule, o) => { o.gm = 1; rule(x, z, h, up, fbm(x / 18, z / 18, 3), o); const w = o.w, tot = w[0] + w[1] + w[2] + w[3] + w[4] + w[5] + 1e-6; for (let k = 0; k < 6; k++) w[k] /= tot; return o; };
  /* repaint the whole terrain from HG with a rule, then re-upload the mesh and the grass maps */
  TERR.paint = rule => { for (let i = 0; i < N1 * N1; i++) P[i * 3 + 1] = HG[i];
    for (let iz = 0; iz < N1; iz++) for (let ix = 0; ix < N1; ix++) { const i = iz * N1 + ix, hl = HG[iz * N1 + Math.max(0, ix - 1)], hr = HG[iz * N1 + Math.min(SEG, ix + 1)], hd = HG[Math.max(0, iz - 1) * N1 + ix], hu = HG[Math.min(SEG, iz + 1) * N1 + ix];
      const nx = (hl - hr) / (2 * STEP), nz = (hd - hu) / (2 * STEP), l = Math.hypot(nx, 1, nz); Nn[i * 3] = nx / l; Nn[i * 3 + 1] = 1 / l; Nn[i * 3 + 2] = nz / l; }
    const o = { w: [0, 0, 0, 0, 0, 0], c: [1, 1, 1], gm: 1 };
    for (let i = 0; i < N1 * N1; i++) { TERR.paintVert(P[i * 3], P[i * 3 + 2], HG[i], Nn[i * 3 + 1], rule, o); const w = o.w;
      SA[i * 4] = w[0]; SA[i * 4 + 1] = w[1]; SA[i * 4 + 2] = w[2]; SA[i * 4 + 3] = w[3]; SB[i * 2] = w[4]; SB[i * 2 + 1] = w[5]; C[i * 4] = o.c[0]; C[i * 4 + 1] = o.c[1]; C[i * 4 + 2] = o.c[2]; C[i * 4 + 3] = 1; GM[i] = Math.round(255 * clamp(w[0] * o.gm, 0, 1)); }
    m.setPositions(P); m.setNormals(Nn); m.setColors(C); m.setVertexStream(pc.SEMANTIC_ATTR8, SA, 4); m.setVertexStream(pc.SEMANTIC_ATTR9, SB, 2); m.setIndices(idx); m.update();
    if (TERR.onPaint) TERR.onPaint(); };
  TERR.paint(valeRule);
  const tm = std({ roughness: 1, vc: true }); tm.setAttribute('splatA', pc.SEMANTIC_ATTR8); tm.setAttribute('splatB', pc.SEMANTIC_ATTR9);
  const LT = [[.96, 1.16, .7], [1.12, .98, .86], [1.02, .97, 1.08], [1.08, 1.02, .94], [1.22, 1.1, 1.0], [1, 1, 1]];
  for (const [k, t] of Object.entries({ tG: TX.grass, tGN: TX.grassN, tD: TX.dirt, tDN: TX.dirtN, tR: TX.rock, tRN: TX.rockN, tS: TX.sand, tC: TX.cobble, tCN: TX.cobbleN, tSn: TX.snow, tM: TX.macro })) tm.setParameter(k, t);
  tm.setParameter('uLT[0]', LT.flat());
  setChunks(tm, {
    litUserDeclarationVS: 'attribute vec4 splatA;attribute vec2 splatB;varying vec4 vSA;varying vec2 vSB;',
    litUserMainEndVS: 'vSA=splatA;vSB=splatB;',
    litUserDeclarationPS: 'varying vec4 vSA;varying vec2 vSB;uniform sampler2D tG,tGN,tD,tDN,tR,tRN,tS,tC,tCN,tSn,tM;uniform vec3 uLT[6];vec4 tWA;vec2 tWB;vec2 tPP;',
    diffusePS: `uniform vec3 material_diffuse;
void getAlbedo(){vec2 pp=vPositionW.xz;tPP=pp;float mac=texture2D(tM,pp/190.).r,mac2=texture2D(tM,pp/43.).g,mac3=texture2D(tM,pp/9.).b;
  vec4 wa=vSA;vec2 wb=vSB;wa.y*=.55+.9*mac3;wa.z*=.75+.5*mac2;wa.w*=.7+.6*mac3;wb.x*=.75+.5*mac3;
  wa=pow(max(wa,0.),vec4(1.6));wb=pow(max(wb,0.),vec2(1.6));float wsum=wa.x+wa.y+wa.z+wa.w+wb.x+wb.y+1e-4;wa/=wsum;wb/=wsum;tWA=wa;tWB=wb;
  vec3 an=abs(normalize(vNormalW));vec3 tw=pow(an,vec3(6.));tw/=tw.x+tw.y+tw.z;
  vec3 cG=mix(texture2D(tG,pp/7.5).rgb,texture2D(tG,pp/23.+.37).rgb,.4)*(.8+.4*mac);
  vec3 cD=texture2D(tD,pp/4.5).rgb*(.88+.24*mac2);
  vec3 cR=texture2D(tR,pp/11.).rgb*tw.y+texture2D(tR,vPositionW.xy/11.).rgb*tw.z+texture2D(tR,vPositionW.zy/11.).rgb*tw.x;float big=smoothstep(22.,55.,vPositionW.y);
  if(big>0.){vec3 cR2=texture2D(tR,pp/41.).rgb*tw.y+texture2D(tR,vPositionW.xy/41.).rgb*tw.z+texture2D(tR,vPositionW.zy/41.).rgb*tw.x;cR=mix(cR,cR2*(.85+.3*mac2),big*.75);}
  vec3 alb=cG*uLT[0]*wa.x+cD*uLT[1]*wa.y+cR*uLT[2]*wa.z+texture2D(tS,pp/6.).rgb*uLT[3]*wa.w+texture2D(tC,pp/3.2).rgb*uLT[4]*wb.x+texture2D(tSn,pp/5.).rgb*uLT[5]*wb.y;
  dAlbedo=alb*saturate(vVertexColor.rgb);}`,
    normalMapPS: `void getNormal(){vec2 pp=vPositionW.xz;vec4 wa=tWA;vec2 wb=tWB;
  vec2 nG=texture2D(tGN,pp/7.5).xy*2.-1.,nD=texture2D(tDN,pp/4.5).xy*2.-1.,nR=texture2D(tRN,pp/11.).xy*2.-1.,nC=texture2D(tCN,pp/3.2).xy*2.-1.;
  vec2 tn=nG*wa.x*.7+nD*wa.y+nR*wa.z*1.3+nC*wb.x*1.2;vec3 N0=dVertexNormalW;vec3 Tg=normalize(vec3(1.,0.,0.)-N0*N0.x);vec3 Bg=cross(Tg,N0);
  dNormalW=normalize(N0+Tg*tn.x-Bg*tn.y);}`,
    emissivePS: `uniform vec3 material_emissive;uniform float material_emissiveIntensity;uniform vec3 uLava;uniform float uCaus;
void getEmission(){dEmission=vec3(0.);vec2 pp=vPositionW.xz;
  if(uLava.y>0.){float mac3=texture2D(tM,pp/9.).b;float lv=smoothstep(uLava.x+2.4,uLava.x-.1,vPositionW.y);float crk=smoothstep(.56,.66,texture2D(tM,pp/7.).b)*tWA.z*smoothstep(uLava.x+9.,uLava.x+1.,vPositionW.y);
    dEmission+=uLava.y*vec3(1.,.3,.05)*(lv*(.55+.45*mac3)+crk*.6)*(.8+.2*sin(uLava.z*1.7+vPositionW.x*.3));}
  if(uCaus>0.){vec2 cq=pp*.3;float tt=uLava.z;vec2 a1=cq+vec2(tt*.31,tt*.17);vec2 a2=cq*1.31+vec2(-tt*.23,tt*.29);float s1=sin(a1.x+sin(a1.y*1.3))*sin(a1.y+sin(a1.x*1.1));float s2=sin(a2.x+sin(a2.y*1.2))*sin(a2.y+sin(a2.x*1.4));
    float cs=pow(max(0.,1.-abs(s1+s2)*.6),5.);dEmission+=dAlbedo*uCaus*cs*vec3(.55,1.,.95)*1.7;}}`,
    glossPS: `void getGlossiness(){vec4 wa=tWA;vec2 wb=tWB;dGlossiness=1.-(wa.x*.96+wa.y*.9+wa.z*.82+wa.w*.97+wb.x*.78+wb.y*.6)+.0000001;}`
  });
  tm.setParameter('uLava', [-99, 0, 0]); tm.setParameter('uCaus', 0); TERR.LT = LT;
  TERR.mat = tm; TERR.mesh = m; TERR.e = draw(m, tm, { name: 'terrain', parent: app.root, cast: false });
}
/* lake */
const WATER_MAT = std({ color: 0x1a4c66, roughness: .06, metalness: .05, normalMap: TX.waterN, opacity: .88, bump: .32 });
WATER_MAT.normalMapTiling = new pc.Vec2(9, 9); WATER_MAT.update();
{ const b = new MB(); const g = G_flat(0, LAKE.r + 14, 64); for (let k = 0; k < g.u.length; k++) g.u[k] = g.u[k]; b.add(g, LAKE.x, 0, LAKE.z); draw(b.mesh(), WATER_MAT, { name: 'lake' }); }

/* ================= wind-blown grass that follows the player ================= */
const GS = 46, GRASS = { n: 7000, max: 12000 };
const GU = { uC: [0, 0, 0], uP: [0, 0, 0] };
const grass = (() => {
  const P_ = [], I = []; for (let k = 0; k < 4; k++) { const a = k / 4 * TAU + srnd(-.4, .4), ox = Math.cos(a) * .13, oz = Math.sin(a) * .13, ba = srnd(0, TAU), ca = Math.cos(ba), sa = Math.sin(ba), w = srnd(.035, .055), lean = srnd(.12, .3), hh = srnd(.75, 1.05);
    const base = P_.length / 3; for (let l = 0; l <= 2; l++) { const t = l / 2, ww = w * (1 - t * .85), zc = lean * t * t; for (const sd of [-1, 1]) { const lx = sd * ww; P_.push(ox + lx * ca - zc * sa, t * hh, oz + lx * sa + zc * ca); } }
    for (let l = 0; l < 2; l++) { const q = base + l * 2; I.push(q, q + 1, q + 2, q + 1, q + 3, q + 2); } }
  const nvb = P_.length / 3, M = GRASS.max, pos = new Float32Array(M * nvb * 3), nrm = new Float32Array(M * nvb * 3), off = new Float32Array(M * nvb * 2), rn = new Float32Array(M * nvb * 3), idx = new Uint32Array(M * I.length);
  for (let i = 0; i < M; i++) { const ox = srnd(0, GS), oz = srnd(0, GS), r0 = srnd(), r1 = srnd(), r2 = srnd();
    for (let v = 0; v < nvb; v++) { const q = i * nvb + v; pos.set(P_.slice(v * 3, v * 3 + 3), q * 3); nrm[q * 3 + 1] = 1; off[q * 2] = ox; off[q * 2 + 1] = oz; rn[q * 3] = r0; rn[q * 3 + 1] = r1; rn[q * 3 + 2] = r2; }
    for (let k = 0; k < I.length; k++) idx[i * I.length + k] = i * nvb + I[k]; }
  const m = new pc.Mesh(device); m.setPositions(pos); m.setNormals(nrm); m.setVertexStream(pc.SEMANTIC_ATTR8, off, 2); m.setVertexStream(pc.SEMANTIC_ATTR9, rn, 3); m.setIndices(idx); m.update();
  m.aabb = new pc.BoundingBox(new pc.Vec3(0, 40, 0), new pc.Vec3(400, 80, 400));
  const hm = new pc.Texture(device, { name: 'hgt', width: N1, height: N1, format: pc.PIXELFORMAT_R32F, mipmaps: false, minFilter: pc.FILTER_NEAREST, magFilter: pc.FILTER_NEAREST, addressU: pc.ADDRESS_CLAMP_TO_EDGE, addressV: pc.ADDRESS_CLAMP_TO_EDGE, levels: [HG] });
  const gm = new pc.Texture(device, { name: 'gmask', width: N1, height: N1, format: pc.PIXELFORMAT_R8, mipmaps: false, minFilter: pc.FILTER_LINEAR, magFilter: pc.FILTER_LINEAR, addressU: pc.ADDRESS_CLAMP_TO_EDGE, addressV: pc.ADDRESS_CLAMP_TO_EDGE, levels: [GM] });
  const mat = std({ roughness: 1 }); mat.cull = pc.CULLFACE_NONE; mat.setAttribute('aOff', pc.SEMANTIC_ATTR8); mat.setAttribute('aRnd', pc.SEMANTIC_ATTR9);
  mat.setParameter('tHM', hm); mat.setParameter('tGM', gm); mat.setParameter('uG0', [.03, .085, .012]); mat.setParameter('uG1', [.3, .52, .07]); mat.setParameter('uFlow', 1);
  setChunks(mat, {
    litUserDeclarationVS: `attribute vec2 aOff;attribute vec3 aRnd;varying vec3 vGC;uniform sampler2D tHM,tGM;uniform vec3 uC,uP,uG0,uG1;uniform float uWT,uFlow;
const float GSZ=${GS.toFixed(1)},WSZ=${WS.toFixed(1)},NN=${N1.toFixed(1)},STP=${STEP.toFixed(4)};
float hAt(vec2 w){vec2 g=(w+WSZ*.5)/STP;vec2 i=floor(g);vec2 f=g-i;float a=texture2D(tHM,(i+.5)/NN).r,d=texture2D(tHM,(i+vec2(1.,0.)+.5)/NN).r,b=texture2D(tHM,(i+vec2(0.,1.)+.5)/NN).r,c=texture2D(tHM,(i+vec2(1.,1.)+.5)/NN).r;
  return f.x+f.y<=1.?a+(d-a)*f.x+(b-a)*f.y:c+(b-c)*(1.-f.x)+(d-c)*(1.-f.y);}`,
    transformCoreVS: displaceVS(`{vec2 org=uC.xz-GSZ*.5;vec2 bse=org+mod(aOff-org,GSZ);
  float msk=texture2D(tGM,((bse+WSZ*.5)/STP+.5)/NN).r;float dst=length(bse-uC.xz);float fade=1.-smoothstep(GSZ*.3,GSZ*.5,dst);
  float sc=(.5+.6*aRnd.x)*smoothstep(.12,.5,msk)*fade;float ang=aRnd.y*6.2832;float cs=cos(ang),sn=sin(ang);
  vec3 p=localPos;float hf=p.y;p.y*=.3+.38*aRnd.x;p=vec3(p.x*cs-p.z*sn,p.y,p.x*sn+p.z*cs)*sc;
  float wv=sin(uWT*1.6+bse.x*.21+bse.y*.17)*.6+sin(uWT*2.7+bse.x*.63-bse.y*.4)*.25+.25;p.x+=wv*hf*hf*.3*sc;p.z+=wv*hf*hf*.13*sc;
  vec2 dp=bse-uP.xz;float pd=length(dp);p.xz+=dp/max(pd,.001)*hf*max(0.,1.-pd/1.2)*.5*sc;p.y-=hf*max(0.,1.-pd/1.2)*.25*sc;
  localPos=vec3(bse.x,hAt(bse),bse.y)+p;
  vGC=mix(uG0,uG1,hf)*(.75+.5*aRnd.z)*mix(vec3(1.),vec3(1.25,1.05,.6),step(.86,aRnd.z)*hf);
  {float fl=step(.905,aRnd.z)*smoothstep(.45,1.,hf)*uFlow;vec3 fc=aRnd.x<.42?vec3(.62,.42,1.):aRnd.x<.7?vec3(1.,.72,.08):vec3(1.,.95,.9);vGC=mix(vGC,fc,fl);}}`),
    litUserDeclarationPS: 'varying vec3 vGC;',
    diffusePS: 'uniform vec3 material_diffuse;void getAlbedo(){dAlbedo=vGC;}',
    emissivePS: 'uniform vec3 material_emissive;uniform float material_emissiveIntensity;void getEmission(){dEmission=dAlbedo*vec3(.3,.34,.4);}'
  });
  const e = draw(m, mat, { name: 'grass', parent: app.root, cast: false }); e.render.meshInstances[0].cull = false;
  const prim = m.primitive[0]; const per = I.length;
  return { e, mat, set(n) { GRASS.n = n; prim.count = n * per; }, refresh() { let d = hm.lock(); d.set(HG); hm.unlock(); d = gm.lock(); d.set(GM); gm.unlock(); } };
})();
grass.set(GRASS.n); TERR.onPaint = () => grass.refresh();

/* ================= structures + collision ================= */
let BOXES = [], CYLS = [], GP = [];
function addBox(x0, x1, z0, z1, y0, top, roof) { BOXES.push({ x0, x1, z0, z1, y0, top, roof }); }
function addCyl(x, z, r, y0, top) { CYLS.push({ x, z, r, y0, top }); }
function addGP(x, y, z, lx = x, ly = y, lz = z) { GP.push({ p: vec(x, y, z), land: vec(lx, ly, lz) }); }
function roofY(b, x, z) { const r = b.roof, ac = r.axis === 'x' ? Math.abs(z - r.cz) : Math.abs(x - r.cx); return b.top + r.rh * Math.max(0, 1 - ac / r.half); }
/* wind sway for anything tall and leafy: the stock transform with a displaced local position */
const windVS = leaf => displaceVS(`{vec3 ip_=dModelMatrix[3].xyz;float hh_=max(localPos.y-1.5,0.);float sw_=sin(uWT*1.1+ip_.x*.11+ip_.z*.07)*.6+sin(uWT*2.3+ip_.z*.2)*.25;localPos.x+=sw_*hh_*hh_*.0045;localPos.z+=sw_*hh_*hh_*.003;
  ${leaf ? 'float lf_=sin(uWT*4.5+localPos.x*2.1+localPos.z*1.7+ip_.x);localPos+=vec3(lf_,lf_*.5,cos(uWT*3.9+localPos.y*1.9+ip_.z))*.04;' : ''}}`);
const WIND_DECL = 'uniform float uWT;';
const MAT = {
  timber: std({ map: TX.timber, normalMap: TX.timberN, roughness: .9, vc: true }),
  bricks: std({ map: TX.bricksP, normalMap: TX.bricksN, roughness: .82, vc: true }),
  rock: std({ map: TX.rock, normalMap: TX.rockN, roughness: .9, vc: true }),
  grassTop: std({ map: TX.grass, normalMap: TX.grassN, roughness: .95, color: 0xb8c8a0 }),
  roof: std({ map: TX.roof, normalMap: TX.roofN, roughness: .82, vc: true, double: true }),
  gable: std({ map: TX.timber, normalMap: TX.timberN, roughness: .9, vc: true, double: true }),
  slate: std({ map: TX.roof, normalMap: TX.roofN, color: 0x6f82b8, roughness: .55, metalness: .08 }),
  gold: std({ color: 0xd8a850, metalness: 1, roughness: .28 }),
  win: std({ map: TX.win, emissiveMap: TX.winE, emissive: 0xffa050, ei: 1.6, roughness: .4 }),
  door: std({ map: TX.door, roughness: .8 }),
  dark: std({ color: 0x0a0a0c, roughness: 1 }),
  post: std({ color: 0x2a2420, roughness: .8, metalness: .3 }),
  lantern: std({ color: 0x2a2018, emissive: 0xffa050, ei: 1.4 }),
  pane: std({ color: 0x0b0e20, emissive: 0xffa860, ei: .07, roughness: .35, metalness: .2 }),
  clockFace: std({ color: 0xe8dcc0, emissive: 0xffd08a, ei: .35, roughness: .5 }),
  hand: std({ color: 0x1a1410 }),
  flag: std({ color: 0x22306a, roughness: .9, double: true }),
  crysCorrupt: std({ color: 0x120408, emissive: 0xff2040, ei: 1.3, roughness: .2, metalness: .3 }),
  crysPure: std({ color: 0x0d2a36, emissive: 0x6fe8ff, ei: 1.5, roughness: .15, metalness: .2 }),
  beacon: std({ color: 0x140a24, emissive: 0x8a4cff, ei: 2.4, roughness: .12, metalness: .3 }),
  fountCrys: std({ color: 0x1a4050, emissive: 0x3fb8e0, ei: .8, roughness: .15, metalness: .2 }),
};
/* flags and banners ripple in the wind on the GPU */
setChunks(MAT.flag, { litUserDeclarationVS: WIND_DECL, transformCoreVS: displaceVS('{float fx_=localPos.x+1.3;localPos.z+=sin(uWT*4.2+localPos.x*2.4)*.13*fx_/2.6;}') });
const bld = { timber: new MB(), bricksS: new MB(), bricks: new MB(), roof: new MB(), gable: new MB(), win: new MB(), door: new MB(), slate: new MB(), gold: new MB(), rock: new MB(), grassTop: new MB(), dark: new MB(), post: new MB(), lantern: new MB(), pane: new MB(), flag: new MB() };
const UB = G_box(1, 1, 1, .5), UBc = G_box(1, 1, 1);
/* town */
const CLOCK = { x: TOWN.x + 15, z: TOWN.z - 13 };
const houses = [];
{ let tries = 0; while (houses.length < 24 && tries < 1500) { tries++; const a = srnd(0, TAU), r = srnd(15, TOWN.r - 5), x = TOWN.x + Math.sin(a) * r, z = TOWN.z + Math.cos(a) * r;
  if (roadD(x, z) < 7) continue; let w = srnd(6, 10), d = srnd(6, 9); if (srnd() < .5) [w, d] = [d, w];
  if (Math.abs(x - CLOCK.x) < 9 + w / 2 && Math.abs(z - CLOCK.z) < 9 + d / 2) continue;
  if (!houses.every(o => Math.abs(o.x - x) > (o.w + w) / 2 + 2.6 || Math.abs(o.z - z) > (o.d + d) / 2 + 2.6)) continue;
  const base = terrainH(x, z), h = srnd(4.8, 8), rh = srnd(2.4, 3.6); houses.push({ x, z, w, d, base, h, rh, ridgeX: w >= d, top: base + h }); } }
{ const P6 = [[-.5, 0, -.5], [.5, 0, -.5], [.5, 1, 0], [-.5, 1, 0], [-.5, 0, .5], [.5, 0, .5]];
  const prism = T => { const g = { p: [], n: [], u: [], i: [] }; for (const t of T) { const b = g.p.length / 3; for (const k of t) { g.p.push(...P6[k]); g.u.push(0, 0); } g.i.push(b, b + 1, b + 2); } return calcNormals(g); };
  const roofG = prism([[0, 3, 2], [0, 2, 1], [4, 5, 2], [4, 2, 3]]), gableG = prism([[0, 4, 3], [1, 2, 5]]);
  const RC = [[.42, .48, .66], [.34, .42, .62], [.66, .36, .27], [.4, .46, .6], [.56, .38, .32]];
  const winG = G_plane(1.05, 1.3), doorG = G_plane(1.25, 2.15);
  houses.forEach((o, i) => { bld.timber.add(UB, o.x, o.base - 1, o.z, o.w, o.h + 1, o.d, 0, 0, 0, [srnd(.86, 1), srnd(.84, .98), srnd(.8, .94)], 3);
    bld.bricksS.add(UB, o.x, o.base - .9, o.z, o.w + .3, 1.5, o.d + .3, 0, 0, 0, null, 1.6);
    const rc = RC[i % RC.length].map(v => Math.min(1, l2s(v * 1.6)));
    if (o.ridgeX) { bld.roof.add(roofG, o.x, o.top, o.z, o.w + .8, o.rh, o.d + .8, 0, 0, 0, rc, 3); bld.gable.add(gableG, o.x, o.top, o.z, o.w, o.rh, o.d, 0, 0, 0, [.97, .96, .93], 3); }
    else { bld.roof.add(roofG, o.x, o.top, o.z, o.d + .8, o.rh, o.w + .8, Math.PI / 2, 0, 0, rc, 3); bld.gable.add(gableG, o.x, o.top, o.z, o.d, o.rh, o.w, Math.PI / 2, 0, 0, [.97, .96, .93], 3); }
    addBox(o.x - o.w / 2, o.x + o.w / 2, o.z - o.d / 2, o.z + o.d / 2, o.base - 1, o.top, { axis: o.ridgeX ? 'x' : 'z', rh: o.rh, cx: o.x, cz: o.z, half: (o.ridgeX ? o.d : o.w) / 2 + .4 });
    const L = (o.ridgeX ? o.w : o.d) / 2 - 1.2; addGP(o.x, o.top + o.rh, o.z); for (const s of [-1, 1]) addGP(o.x + (o.ridgeX ? s * L : 0), o.top + o.rh, o.z + (o.ridgeX ? 0 : s * L));
    const toC = Math.atan2(TOWN.x - o.x, TOWN.z - o.z); const faces = [[1, 0, o.d, o.w / 2], [-1, 0, o.d, o.w / 2], [0, 1, o.w, o.d / 2], [0, -1, o.w, o.d / 2]]; let best = -9, bf = 0; faces.forEach((f, k) => { const dd = Math.cos(Math.atan2(f[0], f[1]) - toC); if (dd > best) { best = dd; bf = k; } });
    faces.forEach(([nx, nz, len, off], k) => { const n = Math.max(1, Math.floor((len - 1.4) / 2.7)), floors = o.h > 6.4 ? 2 : 1; for (let fl = 0; fl < floors; fl++) for (let j = 0; j < n; j++) { const t = (j + .5) / n - .5; const cx = o.x + nx * (off + .05) + (nz ? t * len : 0), cz = o.z + nz * (off + .05) + (nx ? t * len : 0);
      if (fl === 0 && k === bf && j === Math.floor(n / 2)) { bld.door.add(doorG, cx, o.base + 1.05, cz, 1, 1, 1, Math.atan2(nx, nz)); o.door = { x: cx, z: cz, y: o.base, a: Math.atan2(nx, nz) }; continue; }
      bld.win.add(winG, cx, o.base + 1.65 + fl * 2.9, cz, 1, 1, 1, Math.atan2(nx, nz)); } });
    if (srnd() < .65) { const along = (srnd() - .5) * (o.ridgeX ? o.w : o.d) * .5, side = (srnd() < .5 ? -1 : 1) * (o.ridgeX ? o.d : o.w) * .2; bld.bricksS.add(UB, o.x + (o.ridgeX ? along : side), o.top + o.rh * .5, o.z + (o.ridgeX ? side : along), .9, 2.6, .9, 0, 0, 0, null, 1.6); } }); }
const merlons = [];
function addMerlons(x0, x1, z0, z1, y) { const lenX = x1 - x0, lenZ = z1 - z0; for (let t = 0; t <= lenX; t += 2.3) { merlons.push([x0 + t, y, z0]); merlons.push([x0 + t, y, z1]); } for (let t = 2.3; t < lenZ; t += 2.3) { merlons.push([x0, y, z0 + t]); merlons.push([x1, y, z0 + t]); } }
function addMerlonRing(x, z, r, y) { const n = Math.round(TAU * r / 2.4); for (let i = 0; i < n; i++) { const a = i / n * TAU; merlons.push([x + Math.sin(a) * (r - .5), y, z + Math.cos(a) * (r - .5)]); } }
function boxMesh(x0, x1, z0, z1, y0, top, b = bld.bricks) { b.add(UBc, (x0 + x1) / 2, (y0 + top) / 2, (z0 + z1) / 2, x1 - x0, top - y0, z1 - z0, 0, 0, 0, null, 3.2); }
function cylMesh(r0, r1, h, seg, x, y, z) { bld.bricks.add(G_cyl(r0 / r1, 1, 1, seg), x, y, z, r1, h, r1, 0, 0, 0, null, 0, TAU / 3.2); }
const cone = (r, h, seg) => G_cyl(0, r, h, seg);
/* clock tower */
{ const b = terrainH(CLOCK.x, CLOCK.z), t = b + 22; boxMesh(CLOCK.x - 3.5, CLOCK.x + 3.5, CLOCK.z - 3.5, CLOCK.z + 3.5, b - 1, t); addBox(CLOCK.x - 3.5, CLOCK.x + 3.5, CLOCK.z - 3.5, CLOCK.z + 3.5, b - 1, t);
  addMerlons(CLOCK.x - 3, CLOCK.x + 3, CLOCK.z - 3, CLOCK.z + 3, t);
  draw(gmesh(G_flat(0, 1.8, 32)), MAT.clockFace, { pos: [CLOCK.x, t - 4, CLOCK.z + 3.52] }).setLocalEulerAngles(90, 0, 0);
  draw(gmesh(G_box(.12, 1.4, .04, .6)), MAT.hand, { pos: [CLOCK.x, t - 4, CLOCK.z + 3.56] }).setLocalEulerAngles(0, 0, -.9 * 57.3);
  addGP(CLOCK.x, t, CLOCK.z); for (const sx of [-1, 1]) for (const sz of [-1, 1]) addGP(CLOCK.x + sx * 2.4, t, CLOCK.z + sz * 2.4); }
/* fountain + checkpoint crystal */
const FOUNT = { x: TOWN.x, z: TOWN.z };
{ const b = terrainH(FOUNT.x, FOUNT.z); cylMesh(4, 4.3, .9, 32, FOUNT.x, b + .35, FOUNT.z);
  const wt = std({ color: 0x1a4c66, roughness: .05, metalness: .05, normalMap: TX.waterN, bump: .2 }); draw(gmesh(G_flat(0, 3.6, 32)), wt, { pos: [FOUNT.x, b + .75, FOUNT.z] });
  cylMesh(.5, .7, 3, 12, FOUNT.x, b + 1.5, FOUNT.z);
  FOUNT.cr = draw(gmesh(G_octa(1)), MAT.fountCrys, { pos: [FOUNT.x, b + 4.1, FOUNT.z] }); FOUNT.cr.setLocalScale(.55, 1.1, .55); FOUNT.y = b;
  addCyl(FOUNT.x, FOUNT.z, 4.2, b - 1, b + .8); }
/* castle */
const BEACON = {};
const crestTex = canvasTex(128, 384, (g, w, h) => { g.fillStyle = '#1b2350'; g.beginPath(); g.moveTo(0, 0); g.lineTo(w, 0); g.lineTo(w, h - 40); g.lineTo(w / 2, h); g.lineTo(0, h - 40); g.closePath(); g.fill();
  const gr = g.createLinearGradient(0, 0, w, 0); gr.addColorStop(0, 'rgba(0,0,0,.35)'); gr.addColorStop(.5, 'rgba(255,255,255,.06)'); gr.addColorStop(1, 'rgba(0,0,0,.35)'); g.fillStyle = gr; g.fill();
  g.strokeStyle = '#d9dce6'; g.lineWidth = 6; g.stroke(); g.translate(w / 2, 160); g.shadowColor = 'rgba(220,230,255,.9)'; g.shadowBlur = 10; g.fillStyle = '#f4f6ff'; g.beginPath();
  for (let i = 0; i < 8; i++) { const r = i % 2 ? 11 : 50, a = i / 8 * Math.PI * 2; g.lineTo(Math.sin(a) * r, -Math.cos(a) * r); } g.closePath(); g.fill(); });
const bannerMat = std({ map: crestTex, alphaTest: .5, double: true, roughness: .85 }); bannerMat.setAttribute('aSway', pc.SEMANTIC_ATTR10);
setChunks(bannerMat, { litUserDeclarationVS: WIND_DECL + 'attribute float aSway;', transformCoreVS: displaceVS('{float bk=aSway;float vy=1.-bk;localPos.z+=sin(uWT*2.1+vy*5.+localPos.x)*.18*bk;localPos.x+=sin(uWT*1.3+vy*3.)*.06*bk;}') });
const bannerB = new MB();
const CS = { x: CASTLE.x, z: CASTLE.z, b: CASTLE.h, s: 26, wt: 3, wh: 12 };
{ const { x, z, b, s, wt, wh } = CS, top = b + wh;
  const W = [[x - s - wt / 2, x + s + wt / 2, z - s - wt / 2, z - s + wt / 2], [x + s - wt / 2, x + s + wt / 2, z - s, z + s], [x - s - wt / 2, x - s + wt / 2, z - s, z + s], [x - s - wt / 2, x - 5, z + s - wt / 2, z + s + wt / 2], [x + 5, x + s + wt / 2, z + s - wt / 2, z + s + wt / 2]];
  for (const w of W) { boxMesh(w[0], w[1], w[2], w[3], b - 2, top); addBox(w[0], w[1], w[2], w[3], b - 2, top); addMerlons(w[0] + .5, w[1] - .5, w[2] + .5, w[3] - .5, top);
    const lx = w[1] - w[0] > w[3] - w[2]; const L = lx ? w[1] - w[0] : w[3] - w[2]; const n = Math.max(1, Math.floor(L / 12)); for (let i = 0; i < n; i++) { const t = (i + .5) / n; addGP(lx ? w[0] + t * (w[1] - w[0]) : (w[0] + w[1]) / 2, top, lx ? (w[2] + w[3]) / 2 : w[2] + t * (w[3] - w[2])); } }
  boxMesh(x - 5, x + 5, z + s - wt / 2, z + s + wt / 2, b + 8, top); addBox(x - 5, x + 5, z + s - wt / 2, z + s + wt / 2, b + 8, top);
  const flagG = (() => { const g = { p: [], n: [], u: [], i: [] }; for (let k = 0; k <= 8; k++) for (let j = 0; j <= 1; j++) { g.p.push(-1.3 + k / 8 * 2.6, -.65 + j * 1.3, 0); g.n.push(0, 0, 1); g.u.push(k / 8, j); } for (let k = 0; k < 8; k++) { const a = k * 2; g.i.push(a, a + 2, a + 1, a + 1, a + 2, a + 3); } return g; })();
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) { const tx = x + sx * s, tz = z + sz * s, tt = b + 21; cylMesh(4.8, 5.3, 23, 24, tx, b + 9.5, tz); addCyl(tx, tz, 5, b - 2, tt); addMerlonRing(tx, tz, 4.8, tt); addGP(tx - sx * 3.6, tt, tz);
    cylMesh(2.4, 2.7, 5, 18, tx, tt + 2.5, tz); addCyl(tx, tz, 2.7, tt, tt + 5); bld.slate.add(cone(3.5, 13, 18), tx, tt + 11.5, tz, 1, 1, 1, 0, 0, 0, null, 2.2);
    bld.gold.add(G_sphere(.32, 10, 8), tx, tt + 18.2, tz); bld.gold.add(G_cyl(.06, .06, 3.4, 5), tx, tt + 19.8, tz);
    const fe = draw(gmesh(flagG), MAT.flag, { pos: [tx + 1.3, tt + 20.7, tz] }); fe.render.meshInstances[0].cull = false; }
  const kx0 = x - 11, kx1 = x + 11, kz0 = z - 17, kz1 = z + 1, kt = b + 26; boxMesh(kx0, kx1, kz0, kz1, b - 2, kt); addBox(kx0, kx1, kz0, kz1, b - 2, kt); addMerlons(kx0 + .5, kx1 - .5, kz0 + .5, kz1 - .5, kt);
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) addGP(x + sx * 8.5, kt, (kz0 + kz1) / 2 + sz * 6.5);
  cylMesh(3.2, 3.5, 10, 20, x, kt + 5, (kz0 + kz1) / 2); addCyl(x, (kz0 + kz1) / 2, 3.6, kt - 1, kt + 10);
  const kzm = (kz0 + kz1) / 2; bld.slate.add(cone(4.5, 18, 24), x, kt + 19, kzm, 1, 1, 1, 0, 0, 0, null, 2.2); bld.gold.add(G_sphere(.45, 12, 8), x, kt + 28.3, kzm);
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) { const cx = x + sx * 10.2, cz = sz < 0 ? kz0 + .8 : kz1 - .8; cylMesh(1.5, 1.7, 7, 12, cx, kt + 3.5, cz); addCyl(cx, cz, 1.7, kt, kt + 7); bld.slate.add(cone(2.1, 8, 12), cx, kt + 11, cz, 1, 1, 1, 0, 0, 0, null, 2.2); bld.gold.add(G_sphere(.22, 8, 6), cx, kt + 15.1, cz); }
  /* the floating crystal beacon above the keep */
  { const g = new pc.Entity('beacon'); g.setLocalPosition(x, kt + 6, kz1 + 8); g.setLocalScale(1.22, 1.22, 1.22); VALE.addChild(g);
    const big = draw(gmesh(G_octa(3.8)), MAT.beacon, { parent: g, cast: true }); big.setLocalScale(1, 2.1, 1); const sh = []; for (let i = 0; i < 7; i++) { const m = draw(gmesh(G_octa(.7)), MAT.beacon, { parent: g }); m.setLocalScale(.7, 1.6, .7); sh.push(m); }
    const ring = draw(gmesh(G_torus(9.2, .22, 8, 64)), MAT.gold, { parent: g }), ring2 = draw(gmesh(G_torus(9.9, .12, 6, 64)), MAT.gold, { parent: g });
    { const fb = new MB(), fg = new MB(), fs = new MB(); fb.add(G_torus(11, .85, 10, 72), 0, 0, 0, 1, 1, 1, 0, 0, 0, null, 0, 0); fg.add(G_torus(12.1, .16, 6, 72), 0, 0, 0);
      for (let i = 0; i < 16; i++) { const a = i / 16 * TAU; fg.add(G_box(.32, 2.6, .5), Math.sin(a) * 9.9, Math.cos(a) * 9.9, 0, 1, 1, 1, 0, 0, -a); if (i % 2 === 0) fs.add(G_cyl(0, .5, 2.4, 6), Math.sin(a) * 12.9, Math.cos(a) * 12.9, 0, 1, 1, 1, 0, 0, -a); }
      for (const sx of [-1, 1]) fb.add(G_cyl(.9, 1.3, 16, 8), sx * 7.5, -15, 0);
      draw(fb.mesh(), MAT.bricks, { parent: g, cast: true }); draw(fg.mesh(), MAT.gold, { parent: g }); draw(fs.mesh(), MAT.slate, { parent: g }); }
    Object.assign(BEACON, { g, big, sh, ring, ring2, base: [x, kt + 6, kz1 + 8] }); }
  for (const bx of [-7, 0, 7]) bannerB.add(G_plane(3, 9), x + bx, kt - 7, kz1 + .12); for (const bx of [-9, 9]) bannerB.add(G_plane(2.4, 7), x + bx, top - 4.2, z + s + wt / 2 + .12);
  bld.dark.add(G_plane(10, 8), x, b + 4, kz1 + .04);
  { const PIN = []; const pin = (px, py, pz, k) => PIN.push([px, py, pz, k]);
    for (const w of W) { const lx = w[1] - w[0] > w[3] - w[2]; const L = lx ? w[1] - w[0] : w[3] - w[2]; const n = Math.floor(L / 8); for (let i = 1; i < n; i++) { const t = i / n, px = lx ? w[0] + t * (w[1] - w[0]) : (w[0] + w[1]) / 2, pz = lx ? (w[2] + w[3]) / 2 : w[2] + t * (w[3] - w[2]);
      if (Math.min(Math.hypot(px - (x - s), pz - (z - s)), Math.hypot(px - (x + s), pz - (z - s)), Math.hypot(px - (x - s), pz - (z + s)), Math.hypot(px - (x + s), pz - (z + s))) < 7) continue; if (Math.abs(px - x) < 6 && pz > z) continue; pin(px, top + 1.2, pz, 1); } }
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) { pin(x + sx * (kx1 - x), kt, sz < 0 ? kz0 : kz1, 1.7); const tx = x + sx * s, tz = z + sz * s, tt = b + 21; for (let i = 0; i < 6; i++) { const a = i / 6 * TAU + .5; pin(tx + Math.sin(a) * 4.7, tt + 1.2, tz + Math.cos(a) * 4.7, .8); } }
    for (const sx of [-1, 1]) pin(x + sx * 6.2, top + 1.2, z + s + wt / 2, 1.5);
    for (let i = -3; i <= 3; i++) if (i) pin(x + i * 3.1, kt, kz1, i % 2 ? .9 : 1.2);
    const shG = G_cyl(.42, .5, 1, 8, true, .5), cnG = G_cyl(0, .62, 1, 8, true, .5), fiG = G_sphere(.16, 8, 6);
    PIN.forEach(([px, py, pz, k]) => { bld.bricks.add(shG, px, py, pz, k, 3.6 * k, k, 0, 0, 0, null, 0, TAU / 3.2); bld.slate.add(cnG, px, py + 3.6 * k, pz, k, 4.2 * k, k, 0, 0, 0, null, 2.2); bld.gold.add(fiG, px, py + 7.9 * k, pz, k * 1.4, k * 1.4, k * 1.4); }); }
  /* arched windows: dark glass panes with a faint warm glow */
  { const fz = z + s + wt / 2 + .02; for (const ax of [-21, -15, -9, 9, 15, 21]) bld.pane.add(G_plane(2.2, 5.4), x + ax, b + 5.7, fz); for (const ax of [-3.5, 3.5]) bld.pane.add(G_plane(2.75, 7.5), x + ax, kt - 11.2, kz1 + .02); } }
merlons.forEach(m => bld.bricksS.add(G_box(1, 1.2, 1, .6), m[0], m[1], m[2], 1, 1, 1, 0, 0, 0, null, 1.6));
/* rock spires, floating islands, shrines, ruins */
const pillars = [];
const SPIRES = []; { let tries = 0; while (SPIRES.length < 15 && tries < 600) { tries++; const x = srnd(-215, 215), z = srnd(-215, 215); if (Math.hypot(x, z) > 210) continue;
  if (Math.hypot(x - TOWN.x, z - TOWN.z) < TOWN.r + 20 || Math.hypot(x - CASTLE.x, z - CASTLE.z) < CASTLE.r + 30 || inLake(x, z) || roadD(x, z) < 9) continue;
  if (FLATS.some(f => Math.hypot(x - f.x, z - f.z) < f.r + 14) || SPIRES.some(s => Math.hypot(x - s.x, z - s.z) < 34)) continue; SPIRES.push({ x, z, h: srnd(14, 26) }); } }
{ const sg = lumpyGeo(G_cyl(1, 1, 1, 14, true, .5), 7, 1.4, (v, d) => { const t = v.y; const k = (1.25 - .55 * t) * d; v.x *= k; v.z *= k; });
  SPIRES.forEach(s => { const b = terrainH(s.x, s.z) - 1.5; s.top = b + s.h; bld.rock.add(sg, s.x, b, s.z, 2.6, s.h, 2.6, srnd(0, TAU), 0, 0, [srnd(.85, 1), srnd(.85, 1), srnd(.85, 1)], 3.5); addCyl(s.x, s.z, 2.6, b, s.top); addGP(s.x, s.top, s.z); }); }
const ISL = [[-42, -108, 40, 8], [52, -96, 46, 7], [74, -178, 56, 9], [-34, -196, 60, 8], [-92, 46, 34, 7], [112, 104, 40, 8], [-20, 95, 30, 6], [-150, -110, 44, 8]];
const spiritPos = [];
{ const cg = lumpyGeo(G_cyl(1, 0, 1.7, 16, true, -.85), 19, 1.3, (v, d) => { v.x *= d; v.z *= d; v.y *= lerp(1, d, .5); }), tg = G_cyl(1, .94, 1, 24, true, -.5);
  ISL.forEach(([x, z, y, r]) => { bld.rock.add(cg, x, y - 1, z, r, r, r, 0, 0, 0, null, 3.5); bld.grassTop.add(tg, x, y + .05, z, r, 1.1, r, 0, 0, 0, null, 6); addCyl(x, z, r * .95, y - r * 1.7, y); addGP(x, y, z); spiritPos.push([x + r * .35, y, z - r * .2, .7]); }); }
const SHRINES = SHR.map((s, i) => ({ ...s, i, state: 'corrupt', ready: false, t: 0 }));
{ for (const s of SHRINES) { const g = new pc.Entity('shrine'); g.setLocalPosition(s.x, s.h, s.z); VALE.addChild(g); s.g = g; s.crys = [];
    for (let k = 0; k < 5; k++) { const a = k / 5 * TAU, c = k === 0; const m = draw(gmesh(G_octa(1)), MAT.crysCorrupt, { parent: g, cast: true }); m.setLocalScale(c ? 1.3 : .7, c ? 3.2 : srnd(1.4, 2.2), c ? 1.3 : .7);
      m.setLocalPosition(c ? 0 : Math.sin(a) * 1.6, c ? 3.1 : 1.4, c ? 0 : Math.cos(a) * 1.6); s.crys.push({ e: m, rx: c ? 0 : srnd(-.4, .4), ry: srnd(0, 3), rz: c ? 0 : srnd(-.4, .4) }); }
    s.beamM = unlit({ color: 0xff2a4a, opacity: .28, add: true }); const beam = draw(gmesh(G_cyl(1.1, 1.6, 160, 12, false, 80)), s.beamM, { parent: g, recv: false }); s.beam = beam;
    s.ringM = unlit({ color: 0xff2a4a, opacity: .6, add: true }); const ring = draw(gmesh(G_flat(2.6, 3.2, 40)), s.ringM, { parent: g, recv: false }); ring.setLocalPosition(0, .08, 0); s.ring = ring;
    addCyl(s.x, s.z, 2.2, s.h - 1, s.h + 6.4);
    for (let k = 0; k < 8; k++) { const a = k / 8 * TAU + .2; pillars.push([s.x + Math.sin(a) * 10, s.z + Math.cos(a) * 10, srnd(3.5, 6.5), .7, true]); } } }
for (const r of RUINS) { for (let k = 0; k < 7; k++) { const a = k / 7 * TAU + srnd(-.2, .2), d = srnd(5, 8); pillars.push([r.x + Math.sin(a) * d, r.z + Math.cos(a) * d, srnd(2.5, 8.5), srnd(.8, 1.1), false]); } }
{ const pg = lumpyGeo(G_cyl(1, 1.1, 1, 12, true, .5), 31, .5, (v, d) => { v.x *= d; v.z *= d; }), bg = lumpyGeo(G_cyl(.62, .7, 1, 7, true, .5), 43, .6, (v, d) => { v.x *= d * 1.1; v.z *= d * .8; });
  pillars.filter(p => !p[4]).forEach(p => { const b = terrainH(p[0], p[1]) - .5; bld.bricksS.add(pg, p[0], b, p[1], p[3], p[2], p[3], srnd(0, TAU), 0, 0, null, 1.6); addCyl(p[0], p[1], p[3] + .1, b, b + p[2]); if (p[2] > 5) addGP(p[0], b + p[2], p[1]); });
  pillars.filter(p => p[4]).forEach(p => { const b = terrainH(p[0], p[1]) - .5; bld.rock.add(bg, p[0], b, p[1], 1, p[2], 1, Math.atan2(p[0], p[1]), 0, 0, null, 3.5); addCyl(p[0], p[1], .8, b, b + p[2]); });
  for (const r of RUINS) for (let k = 0; k < 5; k++) { const x = r.x + srnd(-7, 7), z = r.z + srnd(-7, 7); bld.bricksS.add(UBc, x, terrainH(x, z) + .3, z, srnd(1.5, 3), srnd(.8, 1.4), srnd(1, 2), srnd(0, 3), srnd(-.3, .3), srnd(-.3, .3), null, 1.6); } }

/* ================= trees: real branches + leaf cards near, light cards far ================= */
function treeBuilder(kind, sd) { const R = (a = 0, b = 1) => { sd = (sd * 16807) % 2147483647; return a + (b - a) * ((sd - 1) / 2147483646); };
  const W = { p: [], n: [], u: [], i: [] }, L = { p: [], n: [], u: [], i: [] }; let crown = vec(0, 5, 0);
  function tube(pts, r0, r1, sides) { const N = pts.length, base = W.p.length / 3; let acc = 0;
    for (let k = 0; k < N; k++) { const Q = pts[k]; if (k > 0) acc += Q.distanceTo(pts[k - 1]); const T = (k < N - 1 ? pts[k + 1].clone().sub(Q) : Q.clone().sub(pts[k - 1])).normalize();
      const A = Math.abs(T.y) < .95 ? vec(0, 1, 0) : vec(1, 0, 0), Nn = vec().crossVectors(A, T).normalize(), Bn = vec().crossVectors(T, Nn); const r = lerp(r0, r1, k / (N - 1)), ur = Math.max(1, Math.round(r * TAU / .6));
      for (let j = 0; j <= sides; j++) { const a = j / sides * TAU, ca = Math.cos(a), sa = Math.sin(a), dx = Nn.x * ca + Bn.x * sa, dy = Nn.y * ca + Bn.y * sa, dz = Nn.z * ca + Bn.z * sa; W.p.push(Q.x + dx * r, Q.y + dy * r, Q.z + dz * r); W.n.push(dx, dy, dz); W.u.push(j / sides * ur, acc / 1.3); } }
    for (let k = 0; k < N - 1; k++) for (let j = 0; j < sides; j++) { const a = base + k * (sides + 1) + j, b = a + sides + 1; W.i.push(a, b, a + 1, a + 1, b, b + 1); } }
  function quad(q0, q1, q2, q3, uvs) { const base = L.p.length / 3; [q0, q1, q2, q3].forEach((Q, k) => { L.p.push(Q.x, Q.y, Q.z); const nn = Q.clone().sub(crown).normalize(); nn.y += .4; nn.normalize(); L.n.push(nn.x, nn.y, nn.z); L.u.push(uvs[k][0], uvs[k][1]); }); L.i.push(base, base + 1, base + 2, base, base + 2, base + 3); }
  const cards = [];
  if (kind === 'oak') { const H = R(6.4, 8.6), lx = R(-.4, .4), lz = R(-.4, .4); const tp = []; for (let k = 0; k <= 5; k++) { const t = k / 5; tp.push(vec(lx * t * t + (k ? R(-.08, .08) : 0), H * .68 * t, lz * t * t + (k ? R(-.08, .08) : 0))); }
    tube([vec(0, -.3, 0), vec(0, .25, 0)], .62, .44, 9); tube(tp, .44, .2, 9); crown = vec(lx, H * .8, lz); const ends = [];
    const nb = 5 + Math.floor(R(0, 2)); for (let k = 0; k < nb; k++) { const a = k / nb * TAU + R(-.35, .35), e = R(.4, .85), t0 = R(.5, .68), st = tp[Math.round(t0 * 5)].clone();
      const dir = vec(Math.cos(a) * Math.cos(e), Math.sin(e), Math.sin(a) * Math.cos(e)), Lb = R(2.8, 4.2); const pts = [st]; for (let q = 1; q <= 4; q++) { dir.y += .12; dir.normalize(); pts.push(pts[q - 1].clone().addScaledVector(dir, Lb / 4).add(vec(R(-.12, .12), R(-.08, .08), R(-.12, .12)))); }
      tube(pts, .17, .05, 6); ends.push(pts[4], pts[2]);
      for (let q = 0; q < 2; q++) { const sp = pts[2 + q].clone(), a2 = a + R(-1.2, 1.2), d2 = vec(Math.cos(a2), R(.2, .7), Math.sin(a2)).normalize(); const p2 = [sp, sp.clone().addScaledVector(d2, Lb * .3), sp.clone().addScaledVector(d2, Lb * .55).add(vec(0, .25, 0))]; tube(p2, .07, .025, 5); ends.push(p2[2]); } }
    for (let k = 0; k < 11; k++) { const a = R(0, TAU), r = R(0, 2.4); ends.push(crown.clone().add(vec(Math.cos(a) * r, R(-.6, 1.7), Math.sin(a) * r))); }
    for (const c of ends) for (let q = 0; q < 3; q++) { const s = R(1.7, 2.5), nd = vec(R(-1, 1), R(-.3, 1), R(-1, 1)).normalize(), u = vec().crossVectors(nd, Math.abs(nd.y) < .9 ? vec(0, 1, 0) : vec(1, 0, 0)).normalize(), v = vec().crossVectors(nd, u);
      const cc = c.clone().add(vec(R(-.45, .45), R(-.3, .45), R(-.45, .45))); quad(cc.clone().addScaledVector(u, -s / 2).addScaledVector(v, -s / 2), cc.clone().addScaledVector(u, s / 2).addScaledVector(v, -s / 2), cc.clone().addScaledVector(u, s / 2).addScaledVector(v, s / 2), cc.clone().addScaledVector(u, -s / 2).addScaledVector(v, s / 2), [[0, 0], [.5, 0], [.5, 1], [0, 1]]); } }
  else { const H = R(10, 14.5); const tp = []; for (let k = 0; k <= 6; k++) { const t = k / 6; tp.push(vec(k ? R(-.06, .06) : 0, H * t, k ? R(-.06, .06) : 0)); } tube([vec(0, -.3, 0), vec(0, .3, 0)], .5, .36, 8); tube(tp, .36, .04, 8); crown = vec(0, H * .45, 0);
    let y = H * .16; while (y < H * .95) { const t = (y - H * .16) / (H * .8), Lw = Math.pow(1 - t, .85) * R(2.6, 3.3) + .45, nc = t > .8 ? 3 : 5, off = R(0, TAU);
      for (let k = 0; k < nc; k++) { const a = off + k / nc * TAU + R(-.2, .2), dir = vec(Math.cos(a), 0, Math.sin(a)), p0 = vec(0, y, 0), p1 = p0.clone().addScaledVector(dir, Lw).add(vec(0, -.3 * Lw + R(-.1, .1), 0)), side = vec(-dir.z, 0, dir.x).multiplyScalar(Lw * .5);
        quad(p0.clone().sub(side).add(vec(0, .06, 0)), p0.clone().add(side).add(vec(0, .06, 0)), p1.clone().addScaledVector(side, .45), p1.clone().addScaledVector(side, -.45), [[.5, 0], [1, 0], [1, 1], [.5, 1]]); }
      y += R(.48, .68); }
    for (let k = 0; k < 2; k++) { const a = k * Math.PI / 2, s = vec(Math.cos(a), 0, Math.sin(a)).multiplyScalar(.7), p0 = vec(0, H * .88, 0), p1 = vec(0, H + .6, 0); quad(p0.clone().sub(s), p0.clone().add(s), p1.clone().addScaledVector(s, .2), p1.clone().addScaledVector(s, -.2), [[.5, 0], [1, 0], [1, 1], [.5, 1]]); } }
  /* far version: a thin trunk and a few big crossed leaf cards around the crown */
  const FW = { p: [], n: [], u: [], i: [] }, FL = { p: [], n: [], u: [], i: [] }, cr = kind === 'oak' ? 3.2 : 2.4, cy = crown.y, top = kind === 'oak' ? crown.y + 2.6 : W.p.reduce((m, v, k) => k % 3 === 1 ? Math.max(m, v) : m, 0);
  { const g = G_cyl(.22, .4, cy, 5, false, cy / 2); FW.p = g.p; FW.n = g.n; FW.u = g.u; FW.i = g.i; }
  const fq = (cx, cyy, cz, a, w, h, uv) => { const b = FL.p.length / 3, s = Math.sin(a) * w / 2, c = Math.cos(a) * w / 2; FL.p.push(cx - c, cyy - h / 2, cz + s, cx + c, cyy - h / 2, cz - s, cx + c, cyy + h / 2, cz - s, cx - c, cyy + h / 2, cz + s);
    for (const [px, pz] of [[-c, s], [c, -s], [c, -s], [-c, s]]) { const l = Math.hypot(px, .5, pz) || 1; FL.n.push(px / l, .5 / l, pz / l); } FL.u.push(uv[0], 0, uv[1], 0, uv[1], 1, uv[0], 1); FL.i.push(b, b + 1, b + 2, b, b + 2, b + 3); };
  if (kind === 'oak') { for (let k = 0; k < 4; k++) fq(crown.x, cy + .3, crown.z, k * Math.PI / 4, cr * 2.5, cr * 2.1, [0, .5]); fq(crown.x, cy + 1.4, crown.z, .4, cr * 1.6, cr * 1.4, [0, .5]); }
  else { for (let k = 0; k < 3; k++) fq(0, (cy * .4 + top) / 2 + 1, 0, k * Math.PI / 3, cr * 2.2, top - cy * .35, [.5, 1]); }
  return { W, L, FW, FL, kind, crownY: crown.y, crownR: cr, trunkR: kind === 'oak' ? .45 : .38 }; }
const treeMat = (map, col, spirit) => { const m = std({ map, alphaTest: .45, double: true, roughness: spirit ? .7 : .8, color: col }); if (spirit) { m.emissive = colHex(0x2a46c0); m.emissiveIntensity = .3; }
  setChunks(m, { litUserDeclarationVS: WIND_DECL, transformCoreVS: windVS(true), emissivePS: `uniform vec3 material_emissive;uniform float material_emissiveIntensity;void getEmission(){dEmission=dAlbedo*vec3(.16,.19,.12)+material_emissive*material_emissiveIntensity;}` }); return m; };
const barkMk = col => setChunks(std({ map: TX.bark, normalMap: TX.barkN, roughness: .95, color: col }), { litUserDeclarationVS: WIND_DECL, transformCoreVS: windVS(false) });
const barkMat = barkMk();
const LEAFM = [treeMat(TX.leaves, 0xc8d8a8), treeMat(TX.leaves, 0xb8cca0), treeMat(TX.leaves, 0x9cc49a), treeMat(TX.leaves, 0x94bc96), treeMat(TX.leaves, 0xa8c0ff, true), treeMat(TX.leavesA, 0xffefe0), treeMat(TX.leavesA, 0xfff4ea)];
const TV = [treeBuilder('oak', 11), treeBuilder('oak', 29), treeBuilder('pine', 37), treeBuilder('pine', 53)]; TV.push(TV[0], TV[0], TV[1]);
const TGRID = new Map(), TG = 14; const tkey = (x, z) => Math.floor(x / TG) + ',' + Math.floor(z / TG);
let TREES = [];
{ let tries = 0; while (TREES.length < 2300 && tries < 30000) { tries++; const x = srnd(-238, 238), z = srnd(-238, 238); const r = Math.hypot(x, z); if (r > 236) continue;
  const f = fbm(x / 70 + 40, z / 70 - 20, 3); if (f < .52 && srnd() > .035) continue; const h = terrainH(x, z); if (h < 1.4 || h > 52) continue;
  if (Math.hypot(x - TOWN.x, z - TOWN.z) < TOWN.r + 4 || Math.max(Math.abs(x - CASTLE.x), Math.abs(z - CASTLE.z)) < CASTLE.r + 4 || roadD(x, z) < 4.5 || inLake(x, z)) continue;
  if (FLATS.some(q => Math.hypot(x - q.x, z - q.z) < q.r + 3) || SPIRES.some(s => Math.hypot(x - s.x, z - s.z) < 5)) continue;
  if (segD(x, z, TOWN, CASTLE) < 13 || (Math.hypot(x - TOWN.x, z - TOWN.z) < TOWN.r + 16 && z < TOWN.z - 20)) continue;
  const nearShr = SHR.some(s => Math.hypot(x - s.x, z - s.z) < 70); const pine = srnd() < .07 + sstep(16, 44, h) * .5; let v = pine ? (srnd() < .5 ? 2 : 3) : (srnd() < .5 ? 0 : 1); if (nearShr && srnd() < .07) v = 4; if (v < 2 && srnd() < .36) v += 5;
  TREES.push({ x, z, b: h, v, s: srnd(.8, 1.25), rot: srnd(0, TAU) }); }
  { const L = Math.hypot(CASTLE.x - TOWN.x, CASTLE.z - TOWN.z), dx = (CASTLE.x - TOWN.x) / L, dz = (CASTLE.z - TOWN.z) / L; let k = 0;
    for (let t = TOWN.r + 20; t < L - 50; t += 13) for (const sd of [-1, 1]) { const x = TOWN.x + dx * t - dz * sd * (15 + (k % 3) * 1.5), z = TOWN.z + dz * t + dx * sd * (15 + (k % 3) * 1.5); k++; const h = terrainH(x, z); TREES.push({ x, z, b: h, v: k % 2 ? 5 : 6, s: .95 + (k % 4) * .08, rot: k * 1.7 }); }
    for (const [ax, ad] of [[-.95, 52], [-.62, 50], [.7, 50], [1.02, 53]]) { const x = TOWN.x + Math.sin(ax) * ad, z = TOWN.z - Math.cos(ax) * ad; TREES.push({ x, z, b: terrainH(x, z), v: ax < 0 ? 5 : 6, s: 1.05, rot: ax * 3 }); } }
  for (const p of spiritPos) TREES.push({ x: p[0], z: p[2], b: p[1], v: 4, s: .65, rot: srnd(0, TAU) });
  for (const t of TREES) { const tv = TV[t.v]; t.r = tv.trunkR * t.s; t.cy = t.b + tv.crownY * t.s; t.cr = tv.crownR * t.s; const k = tkey(t.x, t.z); if (!TGRID.has(k)) TGRID.set(k, []); TGRID.get(k).push(t); } }
/* instanced drawing: near trees get full geometry, the rest get the light version; both rebuilt as the player moves */
const TI = { near: 80, v: [] };
/* one instanced set per tree variant; leafM[v] null means bare branches */
function buildTI(list, parent, leafM, barkM) { const vf = pc.VertexFormat.getDefaultInstancingFormat(device), q = new pc.Quat(), mt = new pc.Mat4(), out = [];
  for (const t of list) { q.setFromEulerAngles(0, t.rot * pc.math.RAD_TO_DEG, 0); mt.setTRS(new pc.Vec3(t.x, t.b - .12, t.z), q, new pc.Vec3(t.s, t.s, t.s)); t.m = new Float32Array(mt.data); }
  TV.forEach((tv, v) => { const n = list.filter(t => t.v === v).length; if (!n) { out.push(null); return; }
    const mk = (g, mat, cast) => { if (!mat) return null; const mesh = new pc.Mesh(device); mesh.setPositions(new Float32Array(g.p)); mesh.setNormals(new Float32Array(g.n)); mesh.setUvs(0, new Float32Array(g.u)); mesh.setIndices(g.p.length / 3 > 65535 ? new Uint32Array(g.i) : new Uint16Array(g.i)); mesh.update();
      const vb = new pc.VertexBuffer(device, vf, n, { usage: pc.BUFFER_DYNAMIC }); const mi = new pc.MeshInstance(mesh, mat); mi.setInstancing(vb); mi.instancingCount = 0; mi.cull = false;
      const e = new pc.Entity('trees'); e.addComponent('render', { meshInstances: [mi], castShadows: cast, receiveShadows: true }); parent.addChild(e); return { mi, vb, buf: new Float32Array(n * 16) }; };
    out.push({ nw: mk(tv.W, barkM, true), nl: mk(tv.L, leafM[v], true), fw: mk(tv.FW, barkM, false), fl: mk(tv.FL, leafM[v], true), list: list.filter(t => t.v === v) }); });
  return out; }
TI.v = TI.vale = buildTI(TREES, VALE, LEAFM, barkMat);
let treeCX = 1e9, treeCZ = 1e9;
function updateTrees(px, pz, force) { if (!force && Math.hypot(px - treeCX, pz - treeCZ) < 6) return; treeCX = px; treeCZ = pz; const n2 = TI.near * TI.near;
  for (const T of TI.v) { if (!T) continue; let nn = 0, nf = 0; for (const t of T.list) { const dx = t.x - px, dz = t.z - pz; if (dx * dx + dz * dz < n2) { T.nw.buf.set(t.m, nn * 16); nn++; } else { T.fw.buf.set(t.m, nf * 16); nf++; } }
    if (T.nl) T.nl.buf.set(T.nw.buf.subarray(0, nn * 16)); if (T.fl) T.fl.buf.set(T.fw.buf.subarray(0, nf * 16));
    for (const [o, c] of [[T.nw, nn], [T.nl, nn], [T.fw, nf], [T.fl, nf]]) { if (!o) continue; o.vb.setData(o.buf); o.mi.instancingCount = c; } } }

/* rocks, lantern posts */
const LAMPS = [];
{ const rg = [0, 1, 2].map(k => lumpyGeo(G_sphere(1, 18, 12), 101 + k * 17, 1, (v, d) => { v.multiplyScalar(d); if (v.y < -.25) v.y = -.25 + (v.y + .25) * .3; v.y *= .72; }));
  const rocks = []; for (let i = 0; i < 230; i++) { let x, z, tries = 0; do { x = srnd(-230, 230); z = srnd(-230, 230); tries++; } while ((Math.hypot(x - TOWN.x, z - TOWN.z) < TOWN.r || roadD(x, z) < 4 || Math.hypot(x - GATEC.x, z - GATEC.z) < 19 || Math.hypot(x, z) > 232 || inLake(x, z)) && tries < 20); rocks.push([x, z, srnd(.4, 2), i % 3]); }
  for (let i = 0; i < 70; i++) { const a = srnd(0, TAU), r = srnd(196, 226), x = Math.sin(a) * r, z = Math.cos(a) * r; rocks.push([x, z, srnd(2.5, 6.5), i % 3]); }
  for (const r of rocks) bld.rock.add(rg[r[3]], r[0], terrainH(r[0], r[1]) - r[2] * .12, r[1], r[2] * srnd(.85, 1.3), r[2] * srnd(.7, 1.1), r[2], srnd(0, TAU), srnd(-.15, .15), srnd(-.15, .15), [srnd(.82, 1), srnd(.82, 1), srnd(.8, .95)], 3.5);
  for (const [a, b] of ROADS) { const L = Math.hypot(b.x - a.x, b.z - a.z), nx = -(b.z - a.z) / L, nz = (b.x - a.x) / L; for (let t = TOWN.r + 6; t < L - 10; t += 20) { const x = a.x + (b.x - a.x) * t / L + nx * 3.6, z = a.z + (b.z - a.z) * t / L + nz * 3.6; LAMPS.push([x, terrainH(x, z), z]); } }
  const postG = G_cyl(.07, .1, 2.4, 6, true, 1.2), lanG = G_box(.28, .36, .28);
  for (const l of LAMPS) { bld.post.add(postG, l[0], l[1], l[2]); bld.lantern.add(lanG, l[0], l[1] + 2.55, l[2]); } }

/* ================= town overlook: a carved balustrade on the north edge, star banners and lanterns by the castle road ================= */
{ const R = 45.5, cx = TOWN.x, cz = TOWN.z, at = a => [cx + Math.sin(a) * R, cz - Math.cos(a) * R]; const rdA = Math.atan2(CASTLE.x - cx, -(CASTLE.z - cz));
  const stone = std({ color: 0xd6cdd6, roughness: .72, normalMap: TX.rockN, bump: .3 }), sb = new MB();
  const clearOf = (x, z) => houses.every(o => Math.abs(o.x - x) > o.w / 2 + 1.4 || Math.abs(o.z - z) > o.d / 2 + 1.4);
  const pstep = 3.8 / R, runs = [[-1.02, rdA - .12], [rdA + .12, 1.02]];
  const balG = G_lathe([[0, 0], [.13, 0], [.13, .07], [.08, .12], [.07, .2], [.12, .36], [.13, .48], [.09, .6], [.06, .7], [.1, .76], [.12, .8], [0, .8]], 8), postG = G_box(.56, 1, .56, .5), capG = G_box(.7, .14, .7, .07), finG = G_sphere(.17, 10, 8), railG = G_box(.3, .12, 1, .06), plG = G_box(.38, .16, 1, .08);
  for (const [a0, a1] of runs) { const np = Math.max(1, Math.round((a1 - a0) / pstep));
    for (let i = 0; i <= np; i++) { const a = a0 + (a1 - a0) * i / np, [x, z] = at(a); if (!clearOf(x, z)) continue; const h = terrainH(x, z); sb.add(postG, x, h, z, 1, 1.18, 1, a); sb.add(capG, x, h + 1.18, z, 1, 1, 1, a); sb.add(finG, x, h + 1.5, z); addCyl(x, z, .42, h - 1, h + 1.3); }
    for (let i = 0; i < np; i++) { const p0 = a0 + (a1 - a0) * i / np, q = a0 + (a1 - a0) * (i + 1) / np, [x0, z0] = at(p0), [x1, z1] = at(q); if (!clearOf(x0, z0) || !clearOf(x1, z1)) continue;
      const h = (terrainH(x0, z0) + terrainH(x1, z1)) / 2, mx = (x0 + x1) / 2, mz = (z0 + z1) / 2, L = Math.hypot(x1 - x0, z1 - z0), ry = Math.atan2(x1 - x0, z1 - z0); sb.add(railG, mx, h + .98, mz, 1, 1, L, ry); sb.add(plG, mx, h, mz, 1, 1, L, ry);
      const nb = Math.max(2, Math.round(L / .42)); for (let k = 1; k < nb; k++) { const t = k / nb, bx = x0 + (x1 - x0) * t, bz = z0 + (z1 - z0) * t; sb.add(balG, bx, terrainH(bx, bz) + .16, bz, 1, 1.05, 1); if (k % 3 === 0) addCyl(bx, bz, .3, h - 1, h + 1.05); } } }
  draw(sb.mesh(), stone, { name: 'balustrade', cast: true });
  const iron = std({ color: 0x22232c, roughness: .5, metalness: .7 }), ib = new MB(), poleG = G_cyl(.08, .11, 7.2, 8, true, 3.6), barG = G_cyl(.05, .05, 2.1, 6);
  [-.32, -.22, .22, .32].forEach(off => { const a = rdA + off, ix = cx + Math.sin(a) * (R - 1.6), iz = cz - Math.cos(a) * (R - 1.6), h = terrainH(ix, iz); ib.add(poleG, ix, h, iz); ib.add(barG, ix, h + 6.9, iz, 1, 1, 1, -a, 0, Math.PI / 2);
    bannerB.add(G_plane(1.8, 5.2), ix, h + 4.3, iz, 1, 1, 1, -a); addCyl(ix, iz, .2, h, h + 7.2); });
  for (const sd of [-1, 1]) { const a = rdA + sd * .135, [x, z] = at(a), h = terrainH(x, z); ib.add(G_cyl(.08, .12, 3.2, 6, true, 1.6), x, h + 1.32, z); bld.lantern.add(G_box(.34, .44, .34), x, h + 4.75, z); LAMPS.push([x, h + 2.2, z]); }
  draw(ib.mesh(), iron, { name: 'iron', cast: true }); }

/* bake every builder into a few large static meshes */
{ const shadowy = new Set(['timber', 'bricksS', 'bricks', 'roof', 'gable', 'slate', 'rock', 'post']);
  const mats = { timber: MAT.timber, bricksS: MAT.bricks, bricks: MAT.bricks, roof: MAT.roof, gable: MAT.gable, win: MAT.win, door: MAT.door, slate: MAT.slate, gold: MAT.gold, rock: MAT.rock, grassTop: MAT.grassTop, dark: MAT.dark, post: MAT.post, lantern: MAT.lantern, pane: MAT.pane };
  for (const k in mats) if (!bld[k].empty) draw(bld[k].mesh(), mats[k], { name: k, cast: shadowy.has(k) });
  { const nv = bannerB.u.length / 2, sw = new Float32Array(nv); for (let k = 0; k < nv; k++) sw[k] = 1 - bannerB.u[k * 2 + 1]; const bm = bannerB.mesh([[pc.SEMANTIC_ATTR10, sw, 1]]);
    draw(bm, bannerMat, { name: 'banners' }).render.meshInstances[0].cull = false; } }

/* surface + collision queries */
function surfaceAt(x, z, feet, wade = true, tolUp = .75) { let g = terrainH(x, z); if (REALM && REALM.floor) g = REALM.floor(x, z, g); if (wade && g < -1.05 && inLake(x, z)) g = -1.05; const tol = feet + tolUp;
  for (const b of BOXES) { if (x < b.x0 || x > b.x1 || z < b.z0 || z > b.z1) continue; const t = b.roof ? roofY(b, x, z) : b.top; if (t <= tol && t > g) g = t; }
  for (const c of CYLS) { const dx = x - c.x, dz = z - c.z; if (dx * dx + dz * dz > c.r * c.r) continue; if (c.top <= tol && c.top > g) g = c.top; }
  return g; }
function collide(p, feet, rad) {
  for (const b of BOXES) { const t = b.roof ? b.top + b.roof.rh : b.top; if (feet >= (b.roof ? roofY(b, clamp(p.x, b.x0, b.x1), clamp(p.z, b.z0, b.z1)) : t) - .75 || feet + 1.8 <= b.y0) continue;
    const x0 = b.x0 - rad, x1 = b.x1 + rad, z0 = b.z0 - rad, z1 = b.z1 + rad; if (p.x <= x0 || p.x >= x1 || p.z <= z0 || p.z >= z1) continue;
    const dl = p.x - x0, dr = x1 - p.x, dn = p.z - z0, ds = z1 - p.z, m = Math.min(dl, dr, dn, ds); if (m === dl) p.x = x0; else if (m === dr) p.x = x1; else if (m === dn) p.z = z0; else p.z = z1; }
  for (const c of CYLS) { if (feet >= c.top - .75 || feet + 1.8 <= c.y0) continue; const dx = p.x - c.x, dz = p.z - c.z, d = Math.hypot(dx, dz), R = c.r + rad; if (d < R && d > 1e-4) { p.x = c.x + dx / d * R; p.z = c.z + dz / d * R; } }
  const cx = Math.floor(p.x / TG), cz = Math.floor(p.z / TG); for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) { const L = TGRID.get((cx + i) + ',' + (cz + j)); if (!L) continue;
    for (const t of L) { if (feet > t.b + 5) continue; const dx = p.x - t.x, dz = p.z - t.z, d = Math.hypot(dx, dz), R = t.r + rad; if (d < R && d > 1e-4) { p.x = t.x + dx / d * R; p.z = t.z + dz / d * R; } } }
  const r = Math.hypot(p.x, p.z); if (r > 232) { p.x *= 232 / r; p.z *= 232 / r; } }
function treeAt(x, y, z) { const cx = Math.floor(x / TG), cz = Math.floor(z / TG); for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) { const L = TGRID.get((cx + i) + ',' + (cz + j)); if (!L) continue; for (const t of L) { const dx = x - t.x, dz = z - t.z, dy = (y - t.cy) * .8; if (dx * dx + dz * dz + dy * dy < t.cr * t.cr) return true; } } return false; }
function solidAt(x, y, z) { if (y < terrainH(x, z) + .3) return true; for (const b of BOXES) { if (x > b.x0 - .2 && x < b.x1 + .2 && z > b.z0 - .2 && z < b.z1 + .2 && y > b.y0 && y < (b.roof ? roofY(b, x, z) : b.top) + .2) return true; }
  for (const c of CYLS) { if (y > c.y0 && y < c.top + .2 && Math.hypot(x - c.x, z - c.z) < c.r + .2) return true; } return false; }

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

/* ================= poses: stride-matched gait, leans, landings, rolls ================= */
/* gait: contact at phase 0 (left) and PI (right); knees fold in swing, hips list and turn, shoulders counter-turn, arms trail the legs */
const wrapD = (a, b) => { let d = (a - b) % TAU; if (d > Math.PI) d -= TAU; if (d < -Math.PI) d += TAU; return d; }, bump = (p, c, w) => { const d = wrapD(p, c) / w; return Math.exp(-d * d); };
const idleN = t => Math.sin(t * .31) + Math.sin(t * .53 + 1.3) * .6 + Math.sin(t * .17 + 2.1) * .45;
function gaitN(r, t, spd, ph, acc) { const b = r.b, mv = clamp(spd / 1.6, 0, 1), rb = clamp((spd - 1.9) / 2.6, 0, 1), st = 1 - mv, c = Math.cos(ph);
  const thA = lerp(.42, .8, rb) * mv, knS = lerp(.8, 1.7, rb) * mv, knL = lerp(.16, .3, rb) * mv, swC = lerp(.76, .68, rb) * TAU, swW = lerp(.13, .17, rb) * TAU, hiK = .32 * rb * mv;
  for (const [th, sh, p0] of [[b.thighL, b.shinL, ph], [b.thighR, b.shinR, ph + Math.PI]]) { const p = ((p0 % TAU) + TAU) % TAU;
    th.rotation.x = -thA * Math.cos(p) - hiK * bump(p, .86 * TAU, .11 * TAU) - .05 * mv; sh.rotation.x = knL * bump(p, .1 * TAU, .09 * TAU) + knS * bump(p, swC, swW) + .05 * mv; }
  const ws = Math.sin(t * .42 + Math.sin(t * .13) * 1.4), relax = .5 + .5 * ws;
  b.thighL.rotation.x -= st * (.04 + .05 * relax); b.shinL.rotation.x += st * (.06 + .16 * relax); b.thighR.rotation.x -= st * (.04 + .05 * (1 - relax)); b.shinR.rotation.x += st * (.06 + .16 * (1 - relax));
  b.hips.rotation.z = lerp(.055, .035, rb) * mv * Math.sin(ph + .4) + st * .045 * ws; b.spine.rotation.z = -st * .03 * ws - .4 * b.hips.rotation.z * mv;
  b.hips.position.y += lerp(.026 * -Math.cos(2 * ph), .06 * -Math.cos(2 * (ph - .2 * Math.PI)), rb) * mv - .02 * mv - .025 * st;
  b.hips.rotation.y = -lerp(.09, .15, rb) * mv * c; b.spine.rotation.y = lerp(.05, .08, rb) * mv * c; b.chest.rotation.y = lerp(.1, .2, rb) * mv * c;
  const br = Math.sin(t * (1.7 + rb * mv * 1.2)); b.spine.rotation.x = lerp(.04, .2, rb) * mv + acc * .24 + st * .02; b.chest.rotation.x = lerp(0, .07, rb) * mv + br * lerp(.022, .012, mv);
  b.head.rotation.x = -(b.spine.rotation.x + b.chest.rotation.x) * .75 + .03 * Math.sin(2 * ph) * mv - acc * .08 + st * .05 * Math.sin(t * .23); b.head.rotation.y = -b.chest.rotation.y * .6 + st * .3 * idleN(t) / 2; b.head.rotation.z = -b.hips.rotation.z * .5;
  const aA = lerp(.34, .72, rb) * mv, la = .22, fL = Math.cos(ph - la), fR = -fL;
  b.armL.rotation.x = aA * fL + .04; b.armR.rotation.x = aA * fR + .04; b.armL.rotation.z = .09 + .05 * rb * mv + .03 * br * st; b.armR.rotation.z = -(.09 + .05 * rb * mv + .03 * br * st);
  b.foreL.rotation.x = -(lerp(.22, 1.25, rb) * mv + .15 * st + lerp(.18, .3, rb) * mv * Math.max(0, -fL)); b.foreR.rotation.x = -(lerp(.22, 1.25, rb) * mv + .15 * st + lerp(.18, .3, rb) * mv * Math.max(0, -fR));
  b.armL.rotation.y = -.12 * rb * mv * Math.max(0, -fL); b.armR.rotation.y = .12 * rb * mv * Math.max(0, -fR); }
function gaitW(r, t, spd, ph, acc) { const b = r.b, mv = clamp(spd / 1.6, 0, 1), rb = clamp((spd - 1.9) / 2.6, 0, 1), st = 1 - mv, c = Math.cos(ph), br = Math.sin(t * 1.6);
  const ws = Math.sin(t * .4 + Math.sin(t * .11) * 1.3);
  b.hips.position.y += lerp(.022 * -Math.cos(2 * ph), .05 * -Math.cos(2 * (ph - .2 * Math.PI)), rb) * mv - .015 * mv + Math.sin(t * 2.2) * .008 * st;
  b.thighL.rotation.x = -lerp(.3, .52, rb) * mv * c - st * .04 * (.5 + .5 * ws); b.thighR.rotation.x = lerp(.3, .52, rb) * mv * c - st * .04 * (.5 - .5 * ws);
  b.hips.rotation.y = -.09 * mv * c; b.hips.rotation.z = .045 * mv * Math.sin(ph + .4) + .035 * st * ws; b.spine.rotation.z = -.4 * b.hips.rotation.z;
  b.spine.rotation.x = lerp(.05, .2, rb) * mv + acc * .22 + .015 * br; b.chest.rotation.x = br * .022; b.chest.rotation.y = .09 * mv * c;
  b.head.rotation.x = -(b.spine.rotation.x) * .7 - .04 * mv + .05 * st * Math.sin(t * .21); b.head.rotation.y = -b.chest.rotation.y * .6 + st * .28 * idleN(t) / 2; b.head.rotation.z = -b.hips.rotation.z * .5;
  b.armL.rotation.z = Math.sin(t * 1.3) * .04 + .04; b.armL.rotation.x = -.16 * mv * Math.cos(ph - .22); b.foreL.rotation.x = Math.sin(t * 1.9) * .05 - .06 * mv;
  b.book.position.y += Math.sin(t * 2.4) * .035 + Math.abs(c) * .02 * mv; b.book.rotation.z = Math.sin(t * 1.6) * .06 + .05 * mv * c; b.book.rotation.x = Math.sin(t * 2.1) * .05; }
/* smooth hand-offs between poses (inertialization) and follow-through (springs on the torso, head and arms) */
function animPost(r, S, key, dt, vx, vz, yaw, amt = 1) { dt = clamp(dt, 1 / 120, 1 / 20); const B = r.bones;
  if (!S.out) { S.out = B.map(b => [b.rotation.x, b.rotation.y, b.rotation.z, b.position.x, b.position.y, b.position.z]); S.off = B.map(() => [0, 0, 0, 0, 0, 0]); S.key = key; S.pvx = vx; S.pvz = vz; S.yaw = yaw; S.f = 0; S.l = 0; S.sx = 0; S.ux = 0; S.sz = 0; S.uz = 0; S.hy = 0; S.uh = 0; }
  if (key !== S.key) { S.key = key; B.forEach((b, i) => { const o = S.out[i], f = S.off[i]; f[0] = o[0] - b.rotation.x; f[1] = o[1] - b.rotation.y; f[2] = o[2] - b.rotation.z; f[3] = o[3] - b.position.x; f[4] = o[4] - b.position.y; f[5] = o[5] - b.position.z; }); }
  const k = Math.exp(-dt * (S.rate || 11));
  B.forEach((b, i) => { const f = S.off[i]; for (let j = 0; j < 6; j++) f[j] *= k; b.rotation.x += f[0]; b.rotation.y += f[1]; b.rotation.z += f[2]; b.position.x += f[3]; b.position.y += f[4]; b.position.z += f[5]; });
  const ax = clamp((vx - S.pvx) / dt, -40, 40), az = clamp((vz - S.pvz) / dt, -40, 40); S.pvx = vx; S.pvz = vz; const sy = Math.sin(yaw), cy = Math.cos(yaw);
  S.f = lerp(S.f, ax * sy + az * cy, 1 - Math.exp(-dt * 10)); S.l = lerp(S.l, ax * cy - az * sy, 1 - Math.exp(-dt * 10)); const yr = clamp(angDiff(S.yaw, yaw) / dt, -12, 12); S.yaw = yaw;
  const tx = clamp(-S.f * .016, -.22, .22) * amt, tz = clamp(S.l * .014, -.2, .2) * amt, th = clamp(-yr * .05, -.35, .35) * amt;
  S.ux += ((tx - S.sx) * 130 - S.ux * 15) * dt; S.sx += S.ux * dt; S.uz += ((tz - S.sz) * 130 - S.uz * 15) * dt; S.sz += S.uz * dt; S.uh += ((th - S.hy) * 90 - S.uh * 12) * dt; S.hy += S.uh * dt;
  const b = r.b; b.spine.rotation.x += S.sx * .45; b.chest.rotation.x += S.sx * .55; b.chest.rotation.z += S.sz * .7; b.spine.rotation.z += S.sz * .4; b.head.rotation.x -= S.sx * .6; b.head.rotation.y += S.hy; b.head.rotation.z -= S.sz * .35;
  b.armL.rotation.x -= S.sx * 1.1; b.armR.rotation.x -= S.sx * 1.1; b.armL.rotation.z += Math.max(0, S.sz) * 1.2 + Math.abs(S.sx) * .3; b.armR.rotation.z -= Math.max(0, -S.sz) * 1.2 + Math.abs(S.sx) * .3; b.foreL.rotation.x -= Math.abs(S.sx) * .5; b.foreR.rotation.x -= Math.abs(S.sx) * .5;
  B.forEach((bn, i) => { const o = S.out[i]; o[0] = bn.rotation.x; o[1] = bn.rotation.y; o[2] = bn.rotation.z; o[3] = bn.position.x; o[4] = bn.position.y; o[5] = bn.position.z; }); }
const strideOf = s => lerp(1.4, 2.55, clamp((s - 1.9) / 2.6, 0, 1));
/* sword swings: the hips start the cut, the chest follows, the arm whips through last; the feet step into it */
function swingN(b, u, k, heavy) { const w = u < .8 ? 1 : 1 - sm01((u - .8) / .2), hv = heavy ? 1.15 : 1, st = sm01(u / .22) * w;
  b.hips.position.y -= (.06 + .05 * gb(u, .46, .09)) * st * hv;
  if (k < 2) { b.thighL.rotation.x -= .42 * st; b.shinL.rotation.x += .3 * st; b.thighR.rotation.x += .3 * st; b.shinR.rotation.x += .45 * st; }
  if (k === 0) { const W = .3, S = .15, T = x => -eo3(x / W) + 2 * snap4((x - W) / S) + .1 * Math.sin(Math.PI * clamp((x - W - S) / .3, 0, 1));
    const th = T(u + .03), ts = T(u), tc = T(u - .015), ta = T(u - .03), s = snap4((u - .03 - W) / S);
    b.hips.rotation.y += .3 * th * hv * w; b.spine.rotation.y += .42 * ts * hv * w; b.chest.rotation.y += .38 * tc * hv * w; b.head.rotation.y -= .5 * (.42 * ts + .38 * tc) * w;
    b.armR.rotation.x += (-1.35 * eo3(u / W) + .18 * s) * w; b.armR.rotation.z += (-.55 * eo3(u / W) + .95 * s) * w; b.foreR.rotation.x += (-.6 * eo3(u / W) + .5 * s) * w; b.armR.rotation.y += .35 * ta * w;
    b.armL.rotation.x += (.3 * eo3(u / W) + .45 * s) * w; b.armL.rotation.z += .35 * w; b.spine.rotation.x += .16 * s * hv * w; }
  else if (k === 1) { const W = .3, S = .17, c = eo3(u / W), s = snap4((u - W) / S), sh = snap4((u + .03 - W) / S), sa = snap4((u - .03 - W) / S);
    b.armR.rotation.x += (-2.75 * c + (2.4 + .12 * Math.sin(Math.PI * clamp((u - W - S) / .28, 0, 1))) * sa) * w; b.armR.rotation.z += (.25 * c - .6 * sa) * w; b.foreR.rotation.x += (-1 * c + .95 * sa) * w;
    b.hips.rotation.y += (.25 * c - .6 * sh) * hv * w; b.spine.rotation.y += (.45 * c - 1 * s) * .55 * hv * w; b.chest.rotation.y += (.45 * c - 1 * s) * .45 * hv * w; b.head.rotation.y -= (.45 * c - 1 * s) * .4 * w;
    b.spine.rotation.x += (-.15 * c + .5 * s) * hv * w; b.chest.rotation.x += (-.06 * c + .12 * s) * w; b.hips.position.y -= .06 * s * hv * w; b.armL.rotation.x += (-.25 * c + .55 * s) * w; b.armL.rotation.z += .3 * w; }
  else { const cr = gb(u, .08, .07), e = snap4((u - .05) / .1);
    b.hips.position.y -= .13 * cr * hv; b.thighL.rotation.x -= .35 * cr; b.thighR.rotation.x -= .35 * cr; b.shinL.rotation.x += .6 * cr; b.shinR.rotation.x += .6 * cr; b.spine.rotation.x += .3 * cr;
    b.armR.rotation.z -= 1.45 * e * w; b.armR.rotation.x -= .2 * e * w; b.foreR.rotation.x += .1 * e * w; b.armL.rotation.z += .9 * e * w; b.armL.rotation.x -= .2 * e * w; b.spine.rotation.z -= .14 * e * w; b.spine.rotation.x += .1 * e * w;
    b.hips.position.y += Math.sin(Math.PI * clamp(u / .8, 0, 1)) * .22; } }
/* spell casts: draw back, thrust with a snap, recoil on release */
function castW(b, u, k) { const w = u < .78 ? 1 : 1 - sm01((u - .78) / .22);
  if (k < 2) { const sd = k ? 1 : -1, dr = eo3(u / .14), th = snap4((u - .14) / .16), rc = gb(u, .46, .08);
    b.armL.rotation.x += (-.35 * dr * (1 - th) + 1.3 * th - .28 * rc) * w; b.armL.rotation.z += sd * .2 * th * w; b.foreL.rotation.x += (-.4 * dr * (1 - th) + .2 * th) * w;
    b.hips.rotation.y += sd * (-.12 * dr + .3 * th) * w; b.chest.rotation.y += sd * (-.2 * dr + .32 * th) * w; b.spine.rotation.x += (.16 * th - .08 * rc) * w;
    b.thighL.rotation.x -= .32 * th * w; b.thighR.rotation.x += .18 * th * w; b.hips.position.y -= .05 * th * w; }
  else { const up = eo3(u / .45), sl = snap4((u - .45) / .12), im = gb(u, .6, .1);
    b.hips.position.y += (.32 * up * (1 - sl) - .16 * im) * w; b.armL.rotation.x += (-.35 * up + 1.6 * sl) * w; b.spine.rotation.x += (-.22 * up + .42 * sl) * w; b.head.rotation.x -= .22 * up * (1 - sl) * w;
    b.thighL.rotation.x -= .4 * im * w; b.thighR.rotation.x -= .3 * im * w; } }
function throwN(b, u) { const c = eo3(u / .3), s = snap4((u - .3) / .14), w = 1 - sm01((u - .65) / .35);
  b.armR.rotation.x += (-2 * c + .6 * s) * w; b.foreR.rotation.x += (-1.5 * c + 1.4 * s) * w; b.armR.rotation.z += (.2 * c - .25 * s) * w; b.chest.rotation.y += (-.38 * c + .7 * s) * w; b.spine.rotation.y += (-.15 * c + .3 * s) * w; b.spine.rotation.x += (-.06 * c + .18 * s) * w;
  b.armL.rotation.x += (-.4 * c + .35 * s) * w; b.thighL.rotation.x -= .25 * w; b.thighR.rotation.x += .15 * w; }
function throwW(b, u) { const c = eo3(u / .25), s = snap4((u - .25) / .14), w = 1 - sm01((u - .6) / .4);
  b.armL.rotation.x += (-.45 * c + 1.55 * s) * w; b.chest.rotation.y -= (.25 * c - .1 * s) * w; b.spine.rotation.x += (-.05 * c + .22 * s) * w; b.thighL.rotation.x -= .25 * s * w; }
/* two-bone leg solve in the leg's swing plane: foot fz ahead of the hip, hips lowered by h */
function legIK2(th, sh, cls, fz, h, w) { const kn = cls === 'knight', a = kn ? .468 : .399, c = kn ? .365 : .338, fy = -(a + c) + h, L = Math.min(Math.hypot(fz, fy), a + c - .004);
  const knee = Math.PI - Math.acos(clamp((a * a + c * c - L * L) / (2 * a * c), -1, 1)), al = Math.acos(clamp((a * a + L * L - c * c) / (2 * a * L), -1, 1)), tx = Math.atan2(-fz, -fy) - al;
  th.rotation.x = lerp(th.rotation.x, tx, w); sh.rotation.x = lerp(sh.rotation.x, knee, w); }
function stanceOf(b, cls, w, t) { const br = Math.sin(t * 2.3);
  if (cls === 'wizard') { b.hips.position.y -= .04 * w; b.thighL.rotation.x -= .22 * w; b.thighR.rotation.x += .12 * w; b.hips.rotation.y -= .18 * w; b.chest.rotation.y += .1 * w; b.spine.rotation.x += .06 * w;
    b.armL.rotation.x += (.85 + .04 * br) * w; b.armL.rotation.z += .1 * w; b.foreL.rotation.x -= .2 * w; b.chest.rotation.x += .015 * br * w; return; }
  const kn = cls === 'knight', h = kn ? .07 : .085; b.hips.position.y -= h * w;
  legIK2(b.thighL, b.shinL, cls, kn ? .17 : .21, h, w); legIK2(b.thighR, b.shinR, cls, kn ? -.13 : -.16, h, w);
  b.thighL.rotation.z += .06 * w; b.thighR.rotation.z -= .08 * w; b.hips.rotation.y -= .24 * w; b.spine.rotation.y += .1 * w; b.chest.rotation.y += .08 * w; b.spine.rotation.x += .09 * w; b.chest.rotation.x += .018 * br * w;
  if (kn) { b.armR.rotation.x -= 1.05 * w; b.armR.rotation.z += .18 * w; b.foreR.rotation.x -= .85 * w; b.armL.rotation.x -= .45 * w; b.armL.rotation.z += .22 * w; b.foreL.rotation.x -= .7 * w; }
  else { b.armR.rotation.x -= .78 * w; b.armR.rotation.z += .12 * w; b.foreR.rotation.x -= .6 * w; b.armL.rotation.x -= .55 * w; b.armL.rotation.z += .06 * w; b.foreL.rotation.x -= 1.05 * w; } }
function brakePose(b, cls, k) { if (k <= 0) return; b.spine.rotation.x -= .26 * k; b.chest.rotation.x -= .08 * k; b.head.rotation.x += .2 * k; b.hips.position.y -= .09 * k;
  if (cls === 'wizard') { b.thighL.rotation.x -= .5 * k; b.thighR.rotation.x += .25 * k; b.armL.rotation.x += .5 * k; return; }
  legIK2(b.thighL, b.shinL, cls, .34, .09, k); legIK2(b.thighR, b.shinR, cls, -.1, .09, k);
  b.armL.rotation.x -= .45 * k; b.armR.rotation.x -= .45 * k; b.armL.rotation.z += .35 * k; b.armR.rotation.z -= .35 * k; }
function skidPose(b, cls, k) { b.spine.rotation.x -= .3 * k; b.head.rotation.x += .18 * k; b.hips.position.y -= .12 * k; b.hips.rotation.y += .3 * k; b.chest.rotation.y -= .2 * k; b.spine.rotation.z += .12 * k;
  if (cls === 'wizard') { b.thighL.rotation.x -= .45 * k; return; }
  legIK2(b.thighL, b.shinL, cls, .3, .12, k); legIK2(b.thighR, b.shinR, cls, -.05, .12, k); b.armL.rotation.z += .6 * k; b.armR.rotation.z -= .4 * k; b.armL.rotation.x -= .3 * k; }

/* ================= cloth: spring bones on robes, coat panels, pant legs and capes ================= */
const _ca = vec(), _cb = vec(), _cc = vec(), _cd = vec(), _cq = new pc.Quat();
const CLOTH_CFG = { skF: { f: .9, lim: 1.2, leg: -1 }, skB: { f: .9, lim: 1.2, leg: 1 }, paL: { f: .45, lim: .7 }, paR: { f: .45, lim: .7 }, cape: { f: 1, lim: 1.35, drag: 1.5, noFwd: 1 }, skL: { f: .8, lim: .9, side: 1 }, skR: { f: .8, lim: .9, side: -1 } };
function clothStep(r, dt) { if (!r.cloth) r.cloth = (r.data.cloth || []).filter(n => r.b[n] && r.b[n].isBone).map(n => ({ n, b: r.b[n], c: (r.data.cfg && r.data.cfg[n]) || CLOTH_CFG[n] || { f: .8, lim: 1 }, ax: 0, az: 0, vx: 0, vz: 0, pp: null, pv: vec(), av: vec() }));
  if (!r.cloth.length) return; dt = clamp(dt, 1 / 120, 1 / 20); r.sync(); const b = r.b;
  for (const c of r.cloth) { const bn = c.b, wp = bn.n.getPosition(), p = _ca.set(wp.x, wp.y, wp.z); if (!c.pp) { c.pp = p.clone(); c.pv.set(0, 0, 0); }
    const v = _cb.copy(p).sub(c.pp).divideScalar(dt); c.pp.copy(p); if (v.lengthSq() > 400) { v.set(0, 0, 0); c.pv.set(0, 0, 0); }
    _cc.copy(v).sub(c.pv).divideScalar(dt); c.pv.copy(v); c.av.lerp(_cc.clampLength(0, 60), 1 - Math.exp(-dt * 12));
    _cq.copy(bn.parent.n.getRotation()).invert();
    const F = _cd.set(0, -9.8, 0).addScaledVector(c.av, -.5).addScaledVector(v, -(c.c.drag || 1.05)).applyQuat(_cq);
    let tx = -Math.atan2(F.z, -F.y) * c.c.f, tz = Math.atan2(F.x, -F.y) * c.c.f; tx = clamp(tx, -c.c.lim, c.c.lim); tz = clamp(tz, -c.c.lim * .7, c.c.lim * .7);
    c.vx += ((tx - c.ax) * 72 - c.vx * 7.5) * dt; c.ax += c.vx * dt; c.vz += ((tz - c.az) * 72 - c.vz * 7.5) * dt; c.az += c.vz * dt;
    if (c.c.leg === -1) { const m = Math.min(0, b.thighL.rotation.x, b.thighR.rotation.x) * .85; if (c.ax > m) { c.ax = m; if (c.vx > 0) c.vx *= -.2; } }
    else if (c.c.leg === 1) { const m = Math.max(0, b.thighL.rotation.x, b.thighR.rotation.x) * .85; if (c.ax < m) { c.ax = m; if (c.vx < 0) c.vx *= -.2; } }
    if (c.c.noFwd && c.ax < -.08) { c.ax = -.08; if (c.vx < 0) c.vx = 0; } if (c.c.side === 1 && c.az < -.06) { c.az = -.06; c.vz = Math.max(0, c.vz); } if (c.c.side === -1 && c.az > .06) { c.az = .06; c.vz = Math.min(0, c.vz); }
    bn.rotation.x = c.ax; bn.rotation.z = c.az; } }

/* ================= ragdoll: bodies fall under gravity, joints held by distance constraints ================= */
const TORSO = new Set(['hips', 'spine', 'chest', 'head', 'thighL', 'thighR', 'armL', 'armR', 'book']);
const _rp = new pc.Vec3(), _rp2 = new pc.Vec3();
function boneTail(r, i) { const d = r.data.bones[i], t = d.tail || d.pos; _rp.set(t[0] - d.pos[0], t[1] - d.pos[1], t[2] - d.pos[2]); r.bones[i].n.getWorldTransform().transformPoint(_rp, _rp2); return vec(_rp2.x, _rp2.y, _rp2.z); }
function makeRag(r, ix, iz) { const D = r.data, B = r.bones; r.sync(); const pts = [], cons = [], H = [], T = [];
  const add = v => { pts.push({ p: v.clone(), o: v.clone() }); return pts.length - 1; }; const isC = i => (D.cloth || []).includes(B[i].name);
  B.forEach((bn, i) => { H[i] = isC(i) ? -1 : add(r.wpos(bn.name)); });
  B.forEach((bn, i) => { if (H[i] < 0) return; T[i] = add(boneTail(r, i)); });
  const link = (a, b) => cons.push([a, b, pts[a].p.distanceTo(pts[b].p)]);
  B.forEach((bn, i) => { if (H[i] < 0) return; link(H[i], T[i]); const k = B.indexOf(bn.parent); if (k >= 0 && H[k] >= 0 && !TORSO.has(bn.name)) link(T[k], H[i]); });
  const tor = []; B.forEach((bn, i) => { if (H[i] >= 0 && TORSO.has(bn.name)) tor.push(H[i]); }); ['hips', 'spine', 'chest'].forEach(n => { const i = B.findIndex(x => x.name === n); if (i >= 0) tor.push(T[i]); });
  for (let a = 0; a < tor.length; a++) for (let b = a + 1; b < tor.length; b++) link(tor[a], tor[b]);
  const top = Math.max(...pts.map(q => q.p.y)), bot = Math.min(...pts.map(q => q.p.y)), dt = 1 / 60;
  for (const q of pts) { const h = clamp((q.p.y - bot) / Math.max(.3, top - bot), 0, 1); q.o.x -= (ix * (.4 + .9 * h)) * dt; q.o.z -= (iz * (.4 + .9 * h)) * dt; q.o.y -= (1.6 * h - .2) * dt; }
  return { pts, cons, H, T, t: 0, r }; }
function stepRag(R, dt) { dt = clamp(dt, 1 / 120, 1 / 30); R.t += dt; const g = -18 * dt * dt;
  for (const q of R.pts) { const vx = (q.p.x - q.o.x) * .995, vy = (q.p.y - q.o.y) * .995, vz = (q.p.z - q.o.z) * .995; q.o.copy(q.p); q.p.x += vx; q.p.y += vy + g; q.p.z += vz; q.g = surfaceAt(q.p.x, q.p.z, q.p.y + .5, false) + .06; }
  for (let it = 0; it < 6; it++) { for (const [a, b, l] of R.cons) { const A = R.pts[a].p, Bq = R.pts[b].p, dx = Bq.x - A.x, dy = Bq.y - A.y, dz = Bq.z - A.z, d = Math.hypot(dx, dy, dz) || 1e-6, k = (d - l) / d * .5; A.x += dx * k; A.y += dy * k; A.z += dz * k; Bq.x -= dx * k; Bq.y -= dy * k; Bq.z -= dz * k; }
    for (const q of R.pts) { const gy = q.g; if (q.p.y < gy) { q.p.y = gy; q.o.x += (q.p.x - q.o.x) * .35; q.o.z += (q.p.z - q.o.z) * .35; if (q.o.y < q.p.y - .02) q.o.y = q.p.y + (q.p.y - q.o.y) * .1; } } } }
function basisQ(right, up) { const y = up.clone().normalize(), x = right.clone().addScaledVector(y, -right.dot(y)).normalize(), z = vec().crossVectors(x, y); const m = new pc.Mat4(); const d = m.data;
  d[0] = x.x; d[1] = x.y; d[2] = x.z; d[4] = y.x; d[5] = y.y; d[6] = y.z; d[8] = z.x; d[9] = z.y; d[10] = z.z; return new pc.Quat().setFromMat4(m); }
function applyRag(r, R) { const D = r.data, B = r.bones, Pp = R.pts; r.sync();
  const ih = B.findIndex(b => b.name === 'hips'), il = B.findIndex(b => b.name === 'thighL'), ir = B.findIndex(b => b.name === 'thighR'), is = B.findIndex(b => b.name === 'spine');
  { const d = D.bones, P3 = i => vec(d[i].pos[0], d[i].pos[1], d[i].pos[2]);
    const rest = basisQ(P3(il).sub(P3(ir)), P3(is).sub(P3(ih))), cur = basisQ(Pp[R.H[il]].p.clone().sub(Pp[R.H[ir]].p), Pp[R.H[is]].p.clone().sub(Pp[R.H[ih]].p));
    const q = new pc.Quat().mul2(cur, rest.clone().invert()); const mq = r.mn.getRotation().clone().invert(); B[ih].q = new pc.Quat().mul2(mq, q);
    const inv = r.mn.getWorldTransform().clone().invert(), hp = Pp[R.H[ih]].p; inv.transformPoint(new pc.Vec3(hp.x, hp.y, hp.z), _rp); B[ih].position.set(_rp.x, _rp.y, _rp.z);
    B[ih].n.setLocalPosition(_rp.x, _rp.y, _rp.z); B[ih].n.setLocalRotation(B[ih].q); }
  B.forEach((bn, i) => { if (i === ih || R.H[i] < 0) return; const d = D.bones[i], t = d.tail || d.pos; const rv = vec(t[0] - d.pos[0], t[1] - d.pos[1], t[2] - d.pos[2]); if (rv.lengthSq() < 1e-8) { bn.q = new pc.Quat(); bn.n.setLocalRotation(bn.q); return; } rv.normalize();
    const pq = bn.parent.n.getRotation().clone().invert(), wp = bn.n.getPosition(), tw = Pp[R.T[i]].p; const w = vec(tw.x - wp.x, tw.y - wp.y, tw.z - wp.z).applyQuat(pq).normalize();
    bn.q = qFromTo(rv, w); bn.n.setLocalRotation(bn.q); }); }

/* feet find the ground: hips drop to the lower foot, the other knee bends */
function footIK(b, wiz, dt) { const cy = Math.cos(P.yaw), sy = Math.sin(P.yaw), gnd = (lx, fz) => clamp(surfaceAt(P.pos.x + lx * cy + fz * sy, P.pos.z - lx * sy + fz * cy, P.pos.y + .6) - P.pos.y, -.45, .45);
  if (wiz) { const dL = gnd(.46, 0), dR = gnd(-.44, 0), drop = clamp(Math.min(dL, dR), -.3, 0); P.hipIK = lerp(P.hipIK, drop * .9, 1 - Math.exp(-12 * dt)); b.hips.position.y += P.hipIK;
    P.ikL = lerp(P.ikL, dL - drop, 1 - Math.exp(-14 * dt)); P.ikR = lerp(P.ikR, dR - drop, 1 - Math.exp(-14 * dt)); b.thighL.rotation.x -= P.ikL * 1.1; b.thighR.rotation.x -= P.ikR * 1.1; return; }
  const kn = P.cls === 'knight', a = kn ? .468 : .399, c = kn ? .365 : .338, hx = kn ? .147 : .161, legs = [[b.thighL, b.shinL, hx, 'ikL'], [b.thighR, b.shinR, -hx, 'ikR']], F = [];
  for (const [th, sh, lx, k] of legs) { const t1 = th.rotation.x, t2 = sh.rotation.x, fz = -a * Math.sin(t1) - c * Math.sin(t1 + t2), fy = -a * Math.cos(t1) - c * Math.cos(t1 + t2); F.push({ th, sh, k, fz, fy, d: gnd(lx, fz) }); }
  const drop = clamp(Math.min(F[0].d, F[1].d), -.3, 0); P.hipIK = lerp(P.hipIK, drop, 1 - Math.exp(-12 * dt)); b.hips.position.y += P.hipIK;
  for (const f of F) { P[f.k] = lerp(P[f.k], f.d - P.hipIK, 1 - Math.exp(-16 * dt)); const ty = f.fy + P[f.k], tz = f.fz, L = Math.min(Math.hypot(tz, ty), a + c - .003);
    const knee = Math.PI - Math.acos(clamp((a * a + c * c - L * L) / (2 * a * c), -1, 1)), al = Math.acos(clamp((a * a + L * L - c * c) / (2 * a * L), -1, 1)); f.th.rotation.x = Math.atan2(-tz, -ty) - al; f.sh.rotation.x = knee; } }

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

/* ================= realm definitions ================= */
const G_quadXZ = (w, d) => ({ p: [-w / 2, 0, -d / 2, -w / 2, 0, d / 2, w / 2, 0, d / 2, w / 2, 0, -d / 2], n: [0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0], u: [0, 0, 0, 1, 1, 1, 1, 0], i: [0, 1, 2, 0, 2, 3] });
const padsH = R => { R.h = (x, z) => { let h = R.base(x, z); for (const p of R.pads) { const d = Math.hypot(x - p.x, z - p.z), b = p.b || 18; if (d < p.r + b) h = lerp(h, p.h, sstep(p.r + b, p.r, d)); } return h; }; };

REALMS.ember = { id: 'ember', name: 'Emberfall', glyph: '炎', hex: 0xff6a2a, seed: 7177, rim: 0xff7a1a, voidY: -30,
  atmos: atmos({ uZen: [.05, .016, .014], uHor: [.46, .16, .075], uWarm: [1.5, .42, .1], uHalo: [1.3, .42, .12], uDisc: [10, 3.4, .9], uGnd: [.11, .045, .03], uCl0: [.12, .065, .06], uCl1: [1.05, .36, .11], uCov: [.4, .76, .9], uMoonK: 0, uAur: 0, uStar: 0,
    fog: [.28, .11, .065], fogD: .0056, hemiS: lin(0x8a5a48), hemiG: lin(0x3a1a10), hemiI: .5, keyC: lin(0xff9a62), keyI: 2.5, env: .5, exp: 1.02,
    lt: [[.5, .38, .25], [.42, .34, .31], [.3, .27, .27], [.5, .48, .47], [.5, .42, .4], [1, 1, 1]], lava: [-1.5, 1.7], g0: [.05, .035, .02], g1: [.32, .21, .08], barkC: lin(0x4e4440), spirC: lin(0xffa070), spirE: lin(0xff4a10), spirI: 1.1, snow: 0, flow: 0, grade: { sat: 1.1, con: 1.08, sh: [1, .9, .92], hi: [1.08, .98, .9], vig: .38, bloom: .8, thr: .9 } }),
  weather: { fall: .55, sway: .9, col: [.42, .4, .4], col2: [1, .42, .1], mix: .28, size: .075, op: .75, n: 1300 }, leaf: [0, 0, 0, 0, 1, 0, 0],
  layout(R) { R.lakes = [{ x: -112, z: 18, r: 36 }, { x: 112, z: -96, r: 30 }]; R.lavaY = -1.5;
    R.base = (x, z) => { let h = (fbm(x / 85 + 50, z / 85 + 20) - .5) * 24 + (fbm(x / 24 + 7, z / 24 - 3) - .5) * 5 + 7; const rg = 1 - Math.abs(fbm(x / 55 + 9, z / 55 - 4, 3) * 2 - 1); h += rg * rg * rg * 9;
      const rv = Math.abs(fbm(x / 115 + 31, z / 115 + 7, 3) - .5), br = sstep(.56, .68, vnoise(x / 28 + 5, z / 28 + 1)); h = lerp(h, -5, sstep(.04, .014, rv) * (1 - br));
      for (const L of R.lakes) { const d = Math.hypot(x - L.x, z - L.z); h = lerp(h, -6 + 7 * (d / L.r) ** 2, sstep(L.r + 22, L.r * .55, d)); }
      const r = Math.hypot(x, z); h += sstep(195, 285, r) * (48 + fbm(x / 40, z / 40) * 85); return h; };
    R.pads = [{ x: 0, z: 150, r: 14, cob: 3, spawn: 1 }, { x: 22, z: -58, r: 19, cob: 4 }, { x: -70, z: 88, r: 11 }, { x: 96, z: 58, r: 11 }, { x: -128, z: -92, r: 11 }, { x: 112, z: -96, r: 5, h: 3.2, b: 7, cob: 0 }, { x: -112, z: 18, r: 3, h: -1, b: 3, cob: 0 }];
    for (const p of R.pads) if (p.h == null) p.h = Math.max(3, R.base(p.x, p.z)); padsH(R); },
  rule(R, x, z, h, up, n1, o) { let g = 0, d = 1, r = 0, s = 0, cb = 0; const ash = sstep(.45, .65, fbm(x / 40 + 3, z / 40 - 8, 3)); s += ash * 1.6; d += (1 - ash) * .5;
    r += sstep(.86, .7, up) * 7 + sstep(1.6, -.8, h) * 6 + sstep(40, 70, h) * 3;
    for (const p of R.pads) { const dd = Math.hypot(x - p.x, z - p.z); if (dd < p.r && p.cob !== 0) { const k = sstep(p.r, p.r - 4, dd); cb += k * (p.cob || 2) * sstep(.4, .6, vnoise(x / 2.4, z / 2.4)); d += k; } }
    g = .18 * sstep(.55, .7, fbm(x / 30 - 9, z / 30 + 2, 3)) * sstep(1.5, 3, h); o.w[0] = g; o.w[1] = d; o.w[2] = r; o.w[3] = s; o.w[4] = cb; o.w[5] = 0; const k = .8 + .35 * n1; o.c[0] = k; o.c[1] = k * .96; o.c[2] = k * .94; o.gm = 9 * sstep(.9, .95, up) * sstep(2, 3, h); },
  dress(R) { const rr = R.rng, L = R.lakes;
    /* lava sea */
    rb(R, 'lava').add(G_quadXZ(560, 560), 0, R.lavaY, 0); R.lava = R.lavaY;
    /* obsidian spires, the tallest stands in the west lava lake with a relic on top */
    const sp = [{ x: -112, z: 18, h: 28, w: 3.2 }]; let tries = 0; while (sp.length < 16 && tries < 800) { tries++; const x = rr(-210, 210), z = rr(-210, 210); if (Math.hypot(x, z) > 205) continue;
      if (R.pads.some(p => Math.hypot(x - p.x, z - p.z) < p.r + 12) || sp.some(s => Math.hypot(x - s.x, z - s.z) < 30)) continue; sp.push({ x, z, h: rr(13, 24) }); }
    for (const L2 of L) for (let k = 0; k < 3; k++) { const a = k / 3 * TAU + rr(0, 1), d = L2.r + rr(4, 10); sp.push({ x: L2.x + Math.sin(a) * d, z: L2.z + Math.cos(a) * d, h: rr(10, 16), w: 2 }); }
    rspires(R, sp, 'obs'); makeRelic(R, -112, sp[0].top, 18, 0xffb070);
    /* lava island in the east lake, reached by grappling its pillar */
    { const ix = 112, iz = -96, ih = terrainH(ix, iz); rcyl(R, .8, 1, 7, 9, ix + 3, ih - .5, iz + 2, 'basalt'); addGP(ix + 3, ih + 6.5, iz + 2, ix, ih, iz); makeRelic(R, ix - 1, ih, iz - 1, 0xffb070); }
    /* the Forge of Cinders: pillars, broken walls, an altar */
    { const F = R.pads[1], fh = F.h; for (let k = 0; k < 10; k++) { const a = k / 10 * TAU, x = F.x + Math.sin(a) * 15, z = F.z + Math.cos(a) * 15, hh = k % 3 === 0 ? rr(3, 5) : rr(7, 11); rcyl(R, .85, 1.05, hh, 10, x, fh - .5, z, 'basalt'); if (hh > 6) addGP(x, fh - .5 + hh, z); }
      rbox(R, F.x - 4, F.x + 4, F.z - 4, F.z + 4, fh - 1, fh + 1.2, 'basalt'); rbox(R, F.x - 9, F.x - 7.6, F.z - 12, F.z - 2, fh - 1, fh + 3.2, 'basalt'); rbox(R, F.x + 5, F.x + 12, F.z + 7.4, F.z + 8.8, fh - 1, fh + 2.4, 'basalt');
      rb(R, 'lava').add(G_cyl(1.6, 1.6, .3, 20, true), F.x - 9, fh + .02, F.z + 6); }
    /* camps; the forge camp guards the third relic */
    const cp = R.pads; R.camps = [campOf(cp[1].x, cp[1].z + 11, ['brute', 'grunt', 'thrower', 'grunt', 'brute'], 0), campOf(cp[2].x, cp[2].z, ['grunt', 'grunt', 'thrower', 'grunt']), campOf(cp[3].x, cp[3].z, ['grunt', 'brute', 'grunt']), campOf(cp[4].x, cp[4].z, ['grunt', 'thrower', 'grunt', 'grunt'])];
    makeRelic(R, cp[1].x, cp[1].h + 1.2, cp[1].z, 0xffb070, 0, false);
    rrocks(R, 160, (x, z) => { const h = terrainH(x, z); if (h < 0 || R.pads.some(p => Math.hypot(x - p.x, z - p.z) < p.r + 3)) return 0; return R.rng() < .85 ? R.rng(.4, 1.6) : R.rng(1.8, 3.2); }, [.42, .38, .38]);
    R.trees = rtrees(R, 520, (x, z, h) => { if (h < 1.5 || h > 45) return -1; const f = fbm(x / 60 + 11, z / 60 - 6, 3); if (f < .45 && R.rng() > .15) return -1; return R.rng() < .05 ? 4 : R.rng() < .5 ? (R.rng() < .5 ? 0 : 1) : (R.rng() < .5 ? 2 : 3); });
    R.hard = () => true; R.spawn = cp[0]; } };

REALMS.frost = { id: 'frost', name: 'Frostveil', glyph: '氷', hex: 0x7fd8ff, seed: 1313, rim: 0x5fc8ff, voidY: -30,
  atmos: atmos({ uZen: [.012, .026, .08], uHor: [.3, .4, .54], uWarm: [.95, .6, .52], uHalo: [.9, .7, .6], uDisc: [10, 9, 8], uGnd: [.5, .58, .68], uCl0: [.3, .34, .44], uCl1: [1.05, .85, .8], uCov: [.56, .86, .6], uMoonK: 1.3, uAur: .85, uStar: .8,
    fog: [.34, .42, .53], fogD: .0049, hemiS: lin(0x8fb0d8), hemiG: lin(0xd0dcea), hemiI: .62, keyC: lin(0xffd6c4), keyI: 1.75, env: .75, exp: 1.04,
    lt: [[.72, .78, .72], [.62, .58, .55], [.62, .67, .74], [.8, .9, 1.02], [.74, .77, .82], [1.02, 1.05, 1.1]], lava: [-99, 0], g0: [.08, .1, .09], g1: [.46, .54, .5], leafC: lin(0xa7c4b4), barkC: lin(0x8c8480), spirC: lin(0xc4ecff), spirE: lin(0x2a8cff), spirI: .75, snow: 1, flow: 0, grade: { sat: 1.06, con: 1.05, sh: [.9, .96, 1.12], hi: [1.03, 1, .98], vig: .28, bloom: .5, thr: 1.25 } }),
  weather: { fall: 1.5, sway: .7, col: [.95, .97, 1], mix: 0, size: .075, op: .9, n: 1500 }, leaf: [0, 0, 1, 1, 1, 0, 0],
  layout(R) { R.lake = { x: 30, z: 10, r: 62 };
    R.base = (x, z) => { let h = (fbm(x / 90 + 70, z / 90 - 30) - .5) * 30 + (fbm(x / 26 - 5, z / 26 + 9) - .5) * 6 + 9; const rg = 1 - Math.abs(fbm(x / 70 - 3, z / 70 + 6, 3) * 2 - 1); h += rg * rg * 7;
      const d = Math.hypot(x - R.lake.x, z - R.lake.z); h = lerp(h, -6 + 6 * (d / R.lake.r) ** 2, sstep(R.lake.r + 28, R.lake.r * .6, d)); const r = Math.hypot(x, z); h += sstep(195, 282, r) * (55 + fbm(x / 42, z / 42) * 100); return h; };
    R.pads = [{ x: -20, z: 165, r: 14, cob: 3, spawn: 1 }, { x: -120, z: -40, r: 14, cob: 3 }, { x: 120, z: -110, r: 12, cob: 2 }, { x: -95, z: 95, r: 11 }, { x: 150, z: 62, r: 11 }, { x: -30, z: -140, r: 16, cob: 0 }, { x: 40, z: -125, r: 34, cob: 0, b: 14 }];
    for (const p of R.pads) if (p.h == null) p.h = Math.max(2.5, R.base(p.x, p.z)); padsH(R);
    R.iceAt = (x, z) => Math.hypot(x - R.lake.x, z - R.lake.z) < R.lake.r + 3 && HGat(x, z) < 0; R.floor = (x, z, g) => g < 0 && Math.hypot(x - R.lake.x, z - R.lake.z) < R.lake.r + 3 ? 0 : g; },
  rule(R, x, z, h, up, n1, o) { let g = .25, d = 0, r = 0, s = 0, cb = 0, sn = 3; const fo = sstep(.48, .6, fbm(x / 60 - 21, z / 60 + 13, 3)); d += fo * .7 * sstep(.4, .7, vnoise(x / 6, z / 6)); g += fo * .25;
    r += sstep(.85, .68, up) * 8 + sstep(60, 90, h); const dl = Math.hypot(x - R.lake.x, z - R.lake.z); s += sstep(R.lake.r + 10, R.lake.r - 2, dl) * sstep(1.6, -1, h) * 5; sn += sstep(.5, .9, up) * 2;
    for (const p of R.pads) { const dd = Math.hypot(x - p.x, z - p.z); if (dd < p.r && p.cob) { const k = sstep(p.r, p.r - 4, dd); cb += k * p.cob * sstep(.4, .62, vnoise(x / 2.3, z / 2.3)); } }
    o.w[0] = g; o.w[1] = d; o.w[2] = r; o.w[3] = s; o.w[4] = cb; o.w[5] = sn; const k = .86 + .24 * n1; o.c[0] = k; o.c[1] = k; o.c[2] = k * 1.02; o.gm = 2.2 * sstep(.9, .95, up) * sstep(.5, 1.5, h) * sstep(.3, .7, vnoise(x / 9, z / 9)); },
  dress(R) { const rr = R.rng, LK = R.lake;
    rb(R, 'ice').add(G_flat(0, LK.r + 6, 72), LK.x, .02, LK.z);
    makeRelic(R, LK.x, 0, LK.z, 0xbfeaff);
    /* ice crystal clusters; the tallest flat-topped column holds a relic */
    const xcl = []; const addX = (x, z, hh, w, flat) => { const b = terrainH(x, z) - .8, rx = rr(-.12, .12), ry = rr(0, TAU), rz = rr(-.12, .12); rb(R, 'crystal').add(flat ? GG.xcol : GG.xtal, x, b, z, w, hh, w, ry, rx, rz); addCyl(x, z, w * .9, b, b + hh * (flat ? 1 : .78)); return b + hh; };
    const C = R.pads[5]; const top = addX(C.x, C.z, 24, 2.4, true); addGP(C.x, top, C.z); makeRelic(R, C.x, top, C.z, 0xbfeaff, -1, false);
    for (let k = 0; k < 9; k++) { const a = k / 9 * TAU + rr(0, .5), d = rr(5, 12); addX(C.x + Math.sin(a) * d, C.z + Math.cos(a) * d, rr(4, 13), rr(.8, 1.6), false); }
    let tries = 0; while (xcl.length < 11 && tries < 500) { tries++; const x = rr(-205, 205), z = rr(-205, 205); if (Math.hypot(x, z) > 200 || Math.hypot(x - LK.x, z - LK.z) < LK.r + 8) continue; if (R.pads.some(p => Math.hypot(x - p.x, z - p.z) < p.r + 14) || xcl.some(q => Math.hypot(x - q.x, z - q.z) < 32)) continue;
      xcl.push({ x, z }); const t = addX(x, z, rr(10, 18), rr(1.3, 2), true); addGP(x, t, z); for (let k = 0; k < 4; k++) { const a = rr(0, TAU), d = rr(2.6, 5); addX(x + Math.sin(a) * d, z + Math.cos(a) * d, rr(3, 8), rr(.6, 1.1), false); } }
    /* frozen watchtowers */
    const tower = (p, hgt, broken) => { const b = p.h - .5; rcyl(R, 4.4, 5, hgt, 22, p.x, b, p.z, 'tower'); const top = b + hgt; for (let k = 0; k < 8; k++) { const a = k / 8 * TAU; addGP(p.x + Math.sin(a) * 3.4, top, p.z + Math.cos(a) * 3.4); }
      if (!broken) for (let k = 0; k < 14; k++) { const a = k / 14 * TAU; rb(R, 'bricksS').add(G_box(1, 1.1, .9, .55), p.x + Math.sin(a) * 4.1, top, p.z + Math.cos(a) * 4.1, 1.1, 1, .9, a, 0, 0, null, 1.6); }
      for (let k = 0; k < 3; k++) { const a = k / 3 * TAU + .5; rbox(R, p.x + Math.sin(a) * 7 - 1, p.x + Math.sin(a) * 7 + 1, p.z + Math.cos(a) * 7 - 1, p.z + Math.cos(a) * 7 + 1, b, b + rr(1.2, 2.6), 'bricksS'); } return top; };
    const tA = tower(R.pads[1], 17, false); makeRelic(R, R.pads[1].x, tA, R.pads[1].z, 0xbfeaff, -1, false); tower(R.pads[2], 9, true);
    const cp = R.pads; R.camps = [campOf(cp[1].x + 9, cp[1].z + 8, ['brute', 'grunt', 'thrower', 'grunt', 'grunt'], 180), campOf(cp[3].x, cp[3].z, ['grunt', 'grunt', 'thrower']), campOf(cp[4].x, cp[4].z, ['grunt', 'brute', 'grunt', 'thrower']), campOf(cp[2].x + 8, cp[2].z, ['grunt', 'grunt', 'grunt'])];
    rrocks(R, 150, (x, z) => { const h = terrainH(x, z); if (h < .5 || R.pads.some(p => Math.hypot(x - p.x, z - p.z) < p.r + 3)) return 0; return R.rng() < .85 ? R.rng(.4, 1.5) : R.rng(1.8, 3.4); }, [.8, .84, .9]);
    R.trees = rtrees(R, 1250, (x, z, h) => { if (h < 1 || h > 62) return -1; const f = fbm(x / 60 - 21, z / 60 + 13, 3); if (f < .46 && R.rng() > .08) return -1; const u = R.rng(); return u < .025 ? 4 : u < .14 ? (R.rng() < .5 ? 0 : 1) : (R.rng() < .5 ? 2 : 3); });
    R.hard = (x, z) => R.iceAt(x, z) || Math.hypot(x - R.pads[1].x, z - R.pads[1].z) < 6; R.spawn = cp[0]; } };

REALMS.sky = { id: 'sky', name: 'Skyreach', glyph: '天', hex: 0xffd27a, seed: 2929, rim: 0xffc040, voidY: -26, noTerrain: true,
  atmos: atmos({ uZen: [.02, .075, .74], uHor: [.64, .62, .92], uWarm: [1.5, .95, .6], uHalo: [1.4, 1.05, .75], uDisc: [20, 18, 14], uGnd: [.6, .6, .85], uCl0: [.46, .5, .92], uCl1: [2.05, 1.92, 1.8], uCov: [.56, .67, 1], uMoonK: .5, uAur: 0, uStar: 0,
    fog: [.56, .58, .88], fogD: .0014, hemiS: lin(0xbcc0f4), hemiG: lin(0x8a8070), hemiI: .8, keyC: lin(0xffcf96), keyI: 4.2, env: .85, exp: 1.06,
    lt: [[1.06, 1.08, .95], [1, 1, 1], [1, 1, 1], [1, 1, 1], [1, 1, 1], [1, 1, 1]], lava: [-99, 0], g0: [.05, .09, .02], g1: [.27, .37, .09], leafC: [1, 1, 1], barkC: null, spirC: lin(0xffb4d8), spirE: lin(0xff6ab0), spirI: .3, snow: 0, flow: 1, grade: { sat: 1.2, con: 1.1, sh: [.98, .93, 1.07], hi: [1.1, 1, .86], vig: .24, bloom: .5, thr: 1.6 } }),
  weather: { fall: -.25, sway: 1.6, col: [1, .92, .6], mix: 0, size: .05, op: .7, n: 380 }, leaf: [1, 1, 1, 1, 1, 1, 1],
  layout(R) {
    const I = [{ x: 0, z: 0, r: 44, t: 40, main: 1 }, { x: -84, z: -42, r: 26, t: 52 }, { x: -64, z: 80, r: 22, t: 33 }, { x: 46, z: 100, r: 28, t: 56 }, { x: 104, z: 22, r: 24, t: 46 }, { x: 98, z: -88, r: 30, t: 64 }, { x: -14, z: -120, r: 22, t: 44 },
      { x: -152, z: 22, r: 18, t: 70 }, { x: 156, z: 120, r: 16, t: 84 }, { x: -120, z: -132, r: 20, t: 30 }, { x: 12, z: 178, r: 18, t: 47 }, { x: 184, z: -34, r: 8, t: 30 },
      { x: -60, z: -12, r: 5, t: 47 }, { x: 60, z: -44, r: 6, t: 52 }, { x: -110, z: 52, r: 5, t: 58 }, { x: 130, z: 72, r: 6, t: 64 }, { x: 30, z: -74, r: 6, t: 45 }, { x: -26, z: 62, r: 5, t: 38 }, { x: 62, z: 56, r: 5, t: 48 }, { x: -130, z: -78, r: 5, t: 40 }, { x: 130, z: -46, r: 5, t: 42 }, { x: 110, z: 168, r: 20, t: -250, deep: 1 }];
    const keep = []; for (const a of I) if (!keep.some(b => Math.hypot(a.x - b.x, a.z - b.z) < a.r + b.r + 6)) keep.push(a); R.isl = keep;
    R.pads = [{ x: 0, z: 12, r: 9, i: 0, spawn: 1, cob: 3 }, { x: -84, z: -42, r: 8, i: 1, cob: 2 }, { x: 46, z: 100, r: 8, i: 3, cob: 2 }, { x: 98, z: -88, r: 10, i: 5, cob: 3 }, { x: 156, z: 120, r: 5, i: 8, cob: 2 }, { x: 184, z: -34, r: 4, i: 11, cob: 0 }, { x: -64, z: 80, r: 7, i: 2, cob: 3 }];
    R.hI = (i, x, z) => { const s = R.isl[i], d = Math.hypot(x - s.x, z - s.z) / s.r; if (d >= 1) return -300; let h = s.t + (fbm(x / 28 + i * 7, z / 28 - i * 3) - .5) * 7 * (1 - d * d) + (fbm(x / 9, z / 9) - .5) * 1.1 - sstep(.72, 1, d) * 4;
      for (const p of R.pads) if (p.i === i) { const dd = Math.hypot(x - p.x, z - p.z); if (dd < p.r + 8) h = lerp(h, s.t, sstep(p.r + 8, p.r, dd)); } return h; };
    R.hx = (x, z) => { let h = -300; for (let i = 0; i < R.isl.length; i++) { const s = R.isl[i]; if (Math.abs(x - s.x) > s.r || Math.abs(z - s.z) > s.r) continue; const v = R.hI(i, x, z); if (v > h) h = v; } return h; };
    R.edge = (x, z) => { let e = 1; for (const s of R.isl) { const d = Math.hypot(x - s.x, z - s.z) / s.r; if (d < e) e = d; } return e; };
    for (const p of R.pads) p.h = R.isl[p.i].t; R.h = R.hx; },
  rule(R, x, z, h, up, n1, o) { let g = 1.2, d = 0, r = 0, s = 0, cb = 0; d += sstep(.55, .7, fbm(x / 30, z / 30, 3)) * .8; r += sstep(.88, .72, up) * 7; const e = R.edge(x, z); r += sstep(.78, .97, e) * 5;
    for (const p of R.pads) { const dd = Math.hypot(x - p.x, z - p.z); if (dd < p.r && p.cob) { const k = sstep(p.r, p.r - 3, dd); cb += k * p.cob * sstep(.4, .62, vnoise(x / 2.3, z / 2.3)); d += k * .5; } }
    o.w[0] = g; o.w[1] = d; o.w[2] = r; o.w[3] = s; o.w[4] = cb; o.w[5] = 0; const k = .86 + .3 * n1; o.c[0] = k; o.c[1] = k * 1.02; o.c[2] = k * .95; o.gm = sstep(.88, .95, up) * (1 - sstep(.72, .86, e)) * (h > -50 ? 1 : 0); },
  dress(R) { const rr = R.rng;
    /* island meshes: a terraced top and a hanging rock root, in one mesh with the terrain's material */
    { const pos = [], idx = [], NR = 14, NS = 48, NB = 8, o = { w: [0, 0, 0, 0, 0, 0], c: [1, 1, 1], gm: 1 }, top = [];
      R.isl.forEach((s, i) => { const rings = [];
        for (let j = 0; j <= NR; j++) { const rad = s.r * j / NR, ring = []; for (let k = 0; k < (j ? NS : 1); k++) { const a = k / NS * TAU, x = s.x + Math.sin(a) * rad * .999, z = s.z + Math.cos(a) * rad * .999; ring.push(pos.length / 3); pos.push(x, R.hI(i, x, z), z); top.push(1); } rings.push(ring); }
        const edgeY = rings[NR].map(v => pos[v * 3 + 1]);
        for (let j = 1; j <= NB; j++) { const t = j / NB, ring = []; if (j === NB) { ring.push(pos.length / 3); pos.push(s.x + rr(-1, 1), s.t - 4 - s.r * 1.55, s.z + rr(-1, 1)); top.push(0); rings.push(ring); break; }
          for (let k = 0; k < NS; k++) { const a = k / NS * TAU, jit = 1 + (vnoise(k * .45 + i * 3, j * .9) - .5) * .34, rad = s.r * Math.pow(1 - t, .8) * jit * (j === 1 ? 1.03 : 1), x = s.x + Math.sin(a) * rad, z = s.z + Math.cos(a) * rad; ring.push(pos.length / 3); pos.push(x, edgeY[k] - s.r * 1.55 * Math.pow(t, 1.15) - (j === 1 ? 1.2 : 0), z); top.push(0); } rings.push(ring); }
        for (let j = 0; j < rings.length - 1; j++) { const A = rings[j], B = rings[j + 1];
          if (A.length === 1) { for (let k = 0; k < NS; k++) idx.push(A[0], B[k], B[(k + 1) % NS]); continue; }
          if (B.length === 1) { for (let k = 0; k < NS; k++) idx.push(A[k], B[0], A[(k + 1) % NS]); continue; }
          for (let k = 0; k < NS; k++) { const a = A[k], b = A[(k + 1) % NS], c = B[k], d = B[(k + 1) % NS]; idx.push(a, c, b, b, c, d); } } });
      const g = calcNormals({ p: pos, i: idx, u: [] }), cnt = pos.length / 3, col = new Float32Array(cnt * 4), sA = new Float32Array(cnt * 4), sB = new Float32Array(cnt * 2), rule = this.rule.bind(null, R);
      for (let i = 0; i < cnt; i++) { const x = pos[i * 3], y = pos[i * 3 + 1], z = pos[i * 3 + 2]; if (top[i]) TERR.paintVert(x, z, y, g.n[i * 3 + 1], rule, o); else { o.w[0] = 0; o.w[1] = .15; o.w[2] = 1; o.w[3] = o.w[4] = o.w[5] = 0; const k = .78 + .2 * vnoise(x / 5, y / 5); o.c[0] = k; o.c[1] = k * .97; o.c[2] = k * .95; }
        const w = o.w, tot = top[i] ? 1 : w[1] + w[2]; sA[i * 4] = w[0] / tot; sA[i * 4 + 1] = w[1] / tot; sA[i * 4 + 2] = w[2] / tot; sA[i * 4 + 3] = w[3] / tot; sB[i * 2] = w[4] / tot; sB[i * 2 + 1] = w[5] / tot; col[i * 4] = o.c[0]; col[i * 4 + 1] = o.c[1]; col[i * 4 + 2] = o.c[2]; col[i * 4 + 3] = 1; }
      const m = new pc.Mesh(device); m.setPositions(new Float32Array(pos)); m.setNormals(new Float32Array(g.n)); m.setColors(col); m.setVertexStream(pc.SEMANTIC_ATTR8, sA, 4); m.setVertexStream(pc.SEMANTIC_ATTR9, sB, 2); m.setIndices(new Uint32Array(idx)); m.update();
      R.meshes.push(m); draw(m, TERR.mat, { name: 'isles', parent: R.group, cast: true }); }
    /* cloud sea and far islands */
    rb(R, 'cloud').add(G_quadXZ(2600, 2600), 0, -34, 0);
    { const fg = lumpyGeo(G_cylS(1, 0, 1.6, 14, 5, true, -.8), 23, 1.3, (v, d) => { v.x *= d; v.z *= d; }), tg = G_cyl(1, .94, 1, 20, true, -.5);
      for (let i = 0; i < 16; i++) { const a = i / 16 * TAU + rr(-.15, .15), d = rr(290, 430), x = Math.sin(a) * d, z = Math.cos(a) * d, y = rr(10, 120), r = rr(14, 46), ry = rr(0, TAU);
        rb(R, 'rock').add(fg, x, y - 1, z, r, r, r, ry, 0, 0, ROCKC, 9); rb(R, 'grassTop').add(tg, x, y + .05, z, r, 1.4, r, 0, 0, 0, null, 6); } }
    /* anchor stones on island rims: grapple lines between neighbouring isles */
    const I = R.isl; for (let i = 0; i < I.length; i++) for (let j = 0; j < I.length; j++) { if (i === j) continue; const a = I[i], b = I[j], dd = Math.hypot(a.x - b.x, a.z - b.z), gap = dd - a.r - b.r; if (gap > 62 || b.r < 5 || a.deep || b.deep) continue;
      const ux = (a.x - b.x) / dd, uz = (a.z - b.z) / dd, x = b.x + ux * (b.r - 2.4), z = b.z + uz * (b.r - 2.4), h = R.hx(x, z); if (h < -50) continue; if (CYLS.some(c => Math.hypot(c.x - x, c.z - z) < 4)) continue;
      const hh = rr(3.2, 4.6); rb(R, 'rock').add(GG.pil, x, h - .4, z, .9, hh, .9, rr(0, TAU), 0, 0, ROCKC, 3.5); addCyl(x, z, .6, h - 1, h - .4 + hh); const li = Math.max(0, b.r - 7); addGP(x, h - .4 + hh, z, b.x + ux * li, R.hx(b.x + ux * li, b.z + uz * li), b.z + uz * li); }
    /* ruins on the main isle and the west isle */
    { const s = I[0]; for (let k = 0; k < 6; k++) { const a = k / 6 * TAU + .3, x = s.x + Math.sin(a) * 24, z = s.z + Math.cos(a) * 24, h = R.hx(x, z); if (h < -50) continue; rcyl(R, .8, 1, k % 2 ? 4 : 8.5, 10, x, h - .4, z, 'bricksCyl'); if (k % 2 === 0) addGP(x, h + 8, z); } }
    { const p = R.pads[6]; for (let k = 0; k < 5; k++) { const a = k / 5 * TAU, x = p.x + Math.sin(a) * 8, z = p.z + Math.cos(a) * 8, h = R.hx(x, z); rcyl(R, .7, .9, R.rng(3, 7), 9, x, h - .4, z, 'bricksCyl'); } }
    /* relics: the highest isle, the lonely far rock, and the guarded east isle */
    makeRelic(R, 156, R.hx(156, 120), 120, 0xfff0b0); makeRelic(R, 184, R.hx(184, -34), -34, 0xfff0b0);
    R.camps = [campOf(-84, -38, ['grunt', 'thrower', 'grunt', 'grunt']), campOf(46, 96, ['grunt', 'brute', 'grunt']), campOf(98, -84, ['brute', 'grunt', 'thrower', 'grunt', 'grunt'], 0), campOf(-14, -116, ['grunt', 'grunt', 'thrower'])];
    makeRelic(R, 98, R.hx(98, -88), -88, 0xfff0b0, 2);
    R.trees = rtrees(R, 420, (x, z, h) => { if (h < -50) return -1; if (R.edge(x, z) > .8) return -1; const f = fbm(x / 40 + 5, z / 40 - 5, 3); if (f < .44 && R.rng() > .2) return -1; const u = R.rng(); return u < .06 ? 4 : u < .6 ? (R.rng() < .5 ? (R.rng() < .25 ? 5 : 0) : (R.rng() < .25 ? 6 : 1)) : (R.rng() < .5 ? 2 : 3); });
    R.hard = (x, z) => R.pads.some(p => Math.hypot(x - p.x, z - p.z) < p.r - 2); R.spawn = R.pads[0]; } };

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

/* ================= main loop ================= */
placeAt(TITLEP, 0);
let treeT = 0, lampT = 0, boot = 0;
const _wt = new Float32Array(1);
function frame(rdt) {
  rdt = Math.min(rdt, .05); G.t += rdt; perfTick(rdt); slowTick(rdt); let dt = rdt; if (G.hitStop > 0) { G.hitStop -= rdt; dt *= .06; }
  if (G.mode === 'dead') { G.deadT += rdt; G.timeScale = lerp(G.timeScale, 1, rdt * .8); if (G.deadT > 1.8) { G.mode = 'over'; $('over').classList.remove('hide'); } }
  dt *= G.timeScale;
  if (G.mode === 'play' || G.mode === 'dead' || G.mode === 'over') {
    if (G.mode === 'play') { G.playT += rdt; if (!warpTick(rdt)) { mvTick(dt); updatePlayer(dt); } if (P.state === 'ult') updateUlt(rdt); updateMeteors(rdt); if (NET.leader || !NET.on) updateCamps(dt); updateShrines(dt); music(); updateHints(rdt); gpT -= rdt; if (gpT <= 0) { gpT = .1; findGrapple(); } } else updatePlayer(dt);
    if (!G.ultActive) for (let i = G.enemies.length - 1; i >= 0; i--) updateEnemy(G.enemies[i], dt);
    else for (const e of G.enemies) { if (e.dead) updateEnemy(e, rdt); else { e.flash = Math.max(0, e.flash - rdt * 8); e.mat.U.set('uFlash', [e.flash * .34, e.flash * .22, e.flash * .2]); } }
    if (G.mode === 'play') { G.comboT -= dt; if (G.comboT <= 0 && G.combo) { G.combo = 0; comboPop(); } setHud(); updateCompass(); }
    updateShots(dt); updateOrbs(dt); }
  else if (G.mode === 'title') { P.t += rdt; updateShrines(rdt); }
  realmTick(G.mode === 'play' ? dt : rdt); trialFrame();
  if (G.mode !== 'pause') { posePlayer(G.mode === 'title' ? rdt : dt); updateGhosts(dt); updateArcs(dt); updateRings(dt); updateDecals(dt); updateFlash(dt);
    if (Math.random() < .5) { const a = rnd(0, TAU), r = rnd(4, 26), x = P.pos.x + Math.sin(a) * r, z = P.pos.z + Math.cos(a) * r; glows.emit(x, terrainH(x, z) + rnd(.4, 2.5), z, rnd(-.3, .3), rnd(-.1, .3), rnd(-.3, .3), rnd(2, 4), .07, .05, 1, .85, .55, 0, 0, .5); } }
  netTick(rdt); updateCamera(rdt); bmCamera(rdt); camSync();
  if (G.mode !== 'pause') { sparks.update(dt); glows.update(dt); smoke.update(dt); }
  drawRealmCards(); drawSprites(); enemyOverlays(); updateFloats(rdt); updateMarkers(); allyTags();
  treeT -= rdt; if (treeT <= 0) { treeT = .4; updateTrees(P.pos.x, P.pos.z); } lampT -= rdt; if (lampT <= 0) { lampT = .5; updateLampLights(P.pos.x, P.pos.z); }
  /* shared shader inputs */
  uCam[0] = camera.position.x; uCam[1] = camera.position.y; uCam[2] = camera.position.z; SC.cam.setValue(uCam); SC.sun.setValue(uSunA); _wt[0] = G.t; SC.wt.setValue(G.t);
  skyE.setPosition(camera.position.x, camera.position.y, camera.position.z); skyMat.setParameter('uT', G.t);
  { const f = camFwd(); grass.mat.setParameter('uC', [P.pos.x + f.x * (G.view === '1p' ? 12 : 9), 0, P.pos.z + f.z * (G.view === '1p' ? 12 : 9)]); grass.mat.setParameter('uP', [P.pos.x, P.pos.y, P.pos.z]); }
  WATER_MAT.normalMapOffset = new pc.Vec2(G.t * .012, G.t * .007); WATER_MAT.update();
}
app.on('update', dt => { try { frame(dt); } catch (err) { console.error(err); if (!frame.failed) { frame.failed = true; showErr(err); } } });
function showErr(e) { if ($('err')) return; const d = document.createElement('div'); d.id = 'err'; d.textContent = 'Something went wrong: ' + (e && e.message || e) + '. Try reopening the page.'; document.body.appendChild(d); }
applyQuality(innerWidth * innerHeight * DPR0 * DPR0 > 2.6e6 ? 1 : 0);
app.start();
await Promise.all(TEXP);
updateTrees(P.pos.x, P.pos.z, true); updateLampLights(P.pos.x, P.pos.z);
/* warm-up: show one of every effect and enemy in front of the camera while the canvas is still hidden, so their shaders compile now instead of mid-fight */
function warmFx(on) { const f = vec(Math.sin(P.yaw), 0, Math.cos(P.yaw)), at = (k, y = 1) => vec(P.pos.x + f.x * (2 + k * .3), P.pos.y + y, P.pos.z + f.z * (2 + k * .3));
  if (on) { spawnArc(at(0), 0, 0); spawnArc(at(1), 0, 2); spawnRing(at(2, 0), 2, 0xffffff); spawnDecal(at(3, 0), 1); burst(at(1), 12, [1, 1, 1], 3, .3); puff(at(1), 6, [.3, .3, .3]);
    for (const k of ['star', 'bolt', 'fire', 'orb']) shoot(k, at(2), f, 0).life = .3; spawnOrb(at(2, 0)); flashLight(at(1), 0xffffff, 12);
    [pool[0], wizPool[0], bossE].forEach((e, i) => { e.rig.visible = true; const p = at(4 + i, 0); e.rig.pos.set(p.x, p.y, p.z); e.rig.sync(); e.tele.visible = true; e.tele.set(p.x, p.y, p.z, 2, 0); });
    for (const c in ghosts) { const g = ghosts[c][0]; g.r.visible = true; const p = at(5); g.r.pos.set(p.x, p.y - 1, p.z); g.r.sync(); }
    for (const c in HERO) { HERO[c].visible = true; HERO[c].pos.set(P.pos.x, P.pos.y + PIV, P.pos.z); HERO[c].sync(); } VM.ninja.enabled = VM.wizard.enabled = true; }
  else { for (const e of [pool[0], wizPool[0], bossE]) { e.rig.visible = false; e.rig.sync(); e.tele.visible = false; } for (const c in ghosts) { ghosts[c][0].r.visible = false; ghosts[c][0].r.sync(); }
    for (const c in HERO) { HERO[c].visible = c === P.cls; HERO[c].sync(); } VM.ninja.enabled = VM.wizard.enabled = false; for (const s of shots) { s.on = false; s.mesh.show(false); } for (const o of orbs) { o.on = false; o.e.enabled = false; } } }
warmFx(true);
/* draw a few frames before showing anything so shaders are compiled behind the curtain */
await new Promise(r => { let n = 0; const h = () => { if (++n >= 4) { app.off('frameend', h); r(); } }; app.on('frameend', h); });
warmFx(false); await new Promise(r => app.once('frameend', r));
canvas.style.opacity = 1; $('bStart').disabled = false; $('bStart').textContent = 'Begin'; $('ld') && $('ld').remove();
window.__SV = { app, G, P, HERO, CF, QUAL, applyQuality, camE, scene, startGame, cam, perf, placeAt, input, keys, SHRINES, vec, NET, setHero, toggleView, CAMPS, hostParty, joinParty, hurtPlayer, GP, togglePause, toTitle, findGrapple, get gp() { return gpTarget; }, startWarp, switchWorld, GATES, WARP, TR, trialState, trialAdvance, get REALM() { return REALM; }, get BM() { return BM; }, get RS() { return RS; }, terrainH, surfaceAt, bmBoss, trialHitObj, hurtEnemy, get gameObj() { return objective(); } };
