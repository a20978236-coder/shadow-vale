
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
