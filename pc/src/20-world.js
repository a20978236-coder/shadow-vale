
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
