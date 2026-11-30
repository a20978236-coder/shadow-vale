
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
