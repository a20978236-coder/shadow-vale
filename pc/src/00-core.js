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
