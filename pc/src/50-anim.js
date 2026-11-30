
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
