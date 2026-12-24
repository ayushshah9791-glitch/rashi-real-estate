// Indian-style furniture, all code-built from primitives. Each builder returns a Group in a local frame:
// origin on the floor (or on the wall face for wall items), front facing +Z.
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { seeded } from './materials.js';

let M; // material library
const V3 = (x, y, z) => new THREE.Vector3(x, y, z);

// box-projected UVs in metres (so world-scale textures read correctly on any primitive)
function uvBox(geo, s = 1) {
  const p = geo.attributes.position, n = geo.attributes.normal;
  const uv = new Float32Array(p.count * 2);
  for (let i = 0; i < p.count; i++) {
    const ax = Math.abs(n.getX(i)), ay = Math.abs(n.getY(i)), az = Math.abs(n.getZ(i));
    let u, v;
    if (ax >= ay && ax >= az) { u = p.getZ(i); v = p.getY(i); }
    else if (ay >= az) { u = p.getX(i); v = p.getZ(i); }
    else { u = p.getX(i); v = p.getY(i); }
    uv[i * 2] = u * s; uv[i * 2 + 1] = v * s;
  }
  geo.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  return geo;
}
function mesh(geo, mat) { const m = new THREE.Mesh(geo, mat); m.castShadow = true; m.receiveShadow = true; return m; }
function add(parent, m, x = 0, y = 0, z = 0) { m.position.set(x, y, z); parent.add(m); return m; }
const B = (p, mat, w, h, d, x, y, z) => add(p, mesh(uvBox(new THREE.BoxGeometry(w, h, d)), mat), x, y, z);
const R = (p, mat, w, h, d, r, x, y, z, seg = 3) => add(p, mesh(uvBox(new RoundedBoxGeometry(w, h, d, seg, Math.min(r, w / 2 - 1e-3, h / 2 - 1e-3, d / 2 - 1e-3))), mat), x, y, z);
const C = (p, mat, rt, rb, h, x, y, z, seg = 24) => add(p, mesh(uvBox(new THREE.CylinderGeometry(rt, rb, h, seg)), mat), x, y, z);
const S = (p, mat, r, x, y, z, ws = 20, hs = 14) => add(p, mesh(new THREE.SphereGeometry(r, ws, hs), mat), x, y, z);
function lathe(p, mat, pts, x, y, z, seg = 40) {
  const g = new THREE.LatheGeometry(pts.map(([a, b]) => new THREE.Vector2(a, b)), seg);
  return add(p, mesh(g, mat), x, y, z);
}
function tube(p, mat, points, r, x = 0, y = 0, z = 0, seg = 48) {
  const curve = new THREE.CatmullRomCurve3(points.map(q => V3(...q)));
  return add(p, mesh(new THREE.TubeGeometry(curve, seg, r, 10, false), mat), x, y, z);
}
// leaf geometry: length L, width W, bend k; UV u across, v along
function leafGeo(L, Wd, bend = 0.25, segs = 8) {
  const g = new THREE.PlaneGeometry(Wd, L, 4, segs);
  const p = g.attributes.position, uv = g.attributes.uv;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i) + L / 2; // 0..L
    const tt = y / L;
    const shape = Math.sin(Math.PI * Math.min(1, tt * 1.05)) * (tt < 0.95 ? 1 : 0.4);
    p.setX(i, x * Math.max(0.04, shape));
    p.setY(i, y);
    p.setZ(i, -bend * tt * tt * L + Math.abs(x) * 0.25 * shape);
    uv.setXY(i, x / Wd + 0.5, tt);
  }
  g.computeVertexNormals();
  return g;
}
function bladeGeo(L, Wd, twist = 0.4) {
  const g = new THREE.PlaneGeometry(Wd, L, 2, 10);
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i) + L / 2, tt = Math.max(0, Math.min(1, y / L));
    const w = 1 - Math.pow(tt, 2.2);
    const a = twist * tt;
    const xx = x * w;
    p.setXYZ(i, xx * Math.cos(a), y, xx * Math.sin(a) + 0.02 * Math.sin(tt * 3));
  }
  g.computeVertexNormals();
  return g;
}

// ---------- pots & plants ----------
function pot(g, r, h, mat = M.terracotta) {
  lathe(g, mat, [[0, 0], [r * 0.72, 0], [r * 0.8, 0.02], [r, h * 0.92], [r * 1.04, h], [r * 0.96, h], [r * 0.9, h * 0.94], [0, h * 0.94]], 0, 0, 0);
  C(g, M.soil, r * 0.9, r * 0.9, 0.01, 0, h * 0.94, 0);
}
function plantFiddle(f) {
  const g = new THREE.Group(); const rnd = seeded(Math.round(f.x * 100 + f.y * 7));
  const h = f.h || 1.6;
  pot(g, 0.2, 0.36, M.potWhite);
  tube(g, M.walnut, [[0, 0.3, 0], [0.03, h * 0.5, 0.02], [-0.02, h * 0.85, -0.01], [0.01, h, 0]], 0.018);
  const lg = leafGeo(0.32, 0.22, 0.12);
  const n = Math.round(h * 20);
  for (let i = 0; i < n; i++) {
    const tt = i / n;
    const y = 0.55 + tt * (h - 0.55);
    const leaf = mesh(lg, M.leaf);
    const yaw = i * 2.4 + rnd() * 0.6;
    leaf.position.set(Math.sin(yaw) * 0.02, y, Math.cos(yaw) * 0.02);
    leaf.rotation.set(0, yaw, 0);
    leaf.rotateX(-(0.6 + rnd() * 0.5) + tt * 0.4);
    const s = 0.75 + rnd() * 0.5 * (1 - tt * 0.5);
    leaf.scale.setScalar(s);
    g.add(leaf);
  }
  return g;
}
function plantSnake(f) {
  const g = new THREE.Group(); const rnd = seeded(11);
  pot(g, 0.17, 0.32, M.potBlack);
  for (let i = 0; i < 11; i++) {
    const L = 0.55 + rnd() * 0.45;
    const b = mesh(bladeGeo(L, 0.075, (rnd() - 0.5) * 1.6), M.snake);
    const a = rnd() * Math.PI * 2, r = rnd() * 0.08;
    b.position.set(Math.cos(a) * r, 0.3, Math.sin(a) * r);
    b.rotation.set((rnd() - 0.5) * 0.3, rnd() * 3, (rnd() - 0.5) * 0.3);
    g.add(b);
  }
  return g;
}
function plantBush(f) {
  const g = new THREE.Group(); const rnd = seeded(Math.round(f.x * 31 + f.y * 17));
  const big = f.big;
  const pr = big ? 0.2 : 0.15, ph = big ? 0.38 : 0.28;
  pot(g, pr, ph, rnd() > 0.5 ? M.terracotta : M.potWhite);
  const lg = leafGeo(0.16, 0.08, 0.2, 6);
  const n = big ? 110 : 70, R0 = big ? 0.3 : 0.22;
  for (let i = 0; i < n; i++) {
    const leaf = mesh(lg, M.leaf);
    const u = rnd(), v = rnd();
    const th = u * Math.PI * 2, ph2 = Math.acos(1 - v * 1.2);
    const rr = R0 * (0.6 + rnd() * 0.4);
    leaf.position.set(Math.sin(ph2) * Math.cos(th) * rr * 0.5, ph + 0.05 + Math.cos(ph2) * rr * 0.9, Math.sin(ph2) * Math.sin(th) * rr * 0.5);
    leaf.rotation.set(0, -th + Math.PI / 2, 0);
    leaf.rotateX(-(ph2 * 0.9 + 0.2));
    leaf.scale.setScalar(0.8 + rnd() * 0.6);
    leaf.castShadow = true;
    g.add(leaf);
  }
  return g;
}

// ---------- living ----------
function tvUnit(f) {
  const g = new THREE.Group();
  const PW = f.w || 2.4, PH = f.h || 2.3;
  const CW = Math.min(2.1, PW - 0.3), big = PW >= 2.0;
  B(g, M.walnut, PW, PH, 0.018, 0, 0.08 + PH / 2, 0.009);
  const n = Math.floor(PW / 0.062);
  const slat = new THREE.InstancedMesh(uvBox(new THREE.BoxGeometry(0.036, PH, 0.022)), M.walnut, n);
  const m4 = new THREE.Matrix4();
  for (let i = 0; i < n; i++) { m4.makeTranslation(-PW / 2 + 0.031 + i * (PW - 0.062) / (n - 1), 0.08 + PH / 2, 0.029); slat.setMatrixAt(i, m4); }
  slat.castShadow = slat.receiveShadow = true;
  g.add(slat);
  // floating console
  const cz = 0.04 + 0.21;
  B(g, M.woodLight, CW, 0.36, 0.42, 0, 0.3 + 0.18, cz);
  for (const x of [-CW / 4, 0, CW / 4]) B(g, M.blackMetal, 0.004, 0.3, 0.003, x, 0.48, cz + 0.211);
  B(g, M.blackMetal, CW - 0.02, 0.006, 0.003, 0, 0.63, cz + 0.211);
  const led = B(g, M.led, CW - 0.1, 0.004, 0.02, 0, 0.298, cz + 0.17); led.castShadow = false;
  // TV 65" (55" on narrow walls)
  const tw = big ? 1.46 : 1.24, th = big ? 0.84 : 0.72;
  B(g, M.blackMetal, tw, th, 0.03, 0, 1.38, 0.06);
  add(g, mesh(new THREE.PlaneGeometry(tw - 0.03, th - 0.03), M.tvScreen), 0, 1.38, 0.0755);
  B(g, M.blackMetal, 0.75, 0.065, 0.09, 0, 0.66 + 0.0325, cz);
  // decor
  const dx = CW / 2 - 0.3;
  lathe(g, M.ceramic, [[0, 0], [0.06, 0], [0.085, 0.08], [0.06, 0.2], [0.03, 0.26], [0.035, 0.3], [0, 0.3]], -dx, 0.66, cz);
  for (let i = 0; i < 3; i++) B(g, [M.cushionTerra, M.cushionCream, M.cushionTeal][i], 0.24, 0.035, 0.17, dx, 0.66 + 0.0175 + i * 0.035, cz + (i - 1) * 0.01);
  S(g, M.brass, 0.045, dx, 0.66 + 0.105 + 0.04, cz);
  const p = plantBush({ x: 1, y: 2 }); p.scale.setScalar(0.55); p.position.set(-dx + 0.25, 0.66, cz); g.add(p);
  return g;
}

// sofa: origin = centre of the back face, seats face +Z. chaise > 0 adds an L on the local +X end (mirror flips it).
function sofa(f) {
  const outer = new THREE.Group();
  const inner = f.chaise > 0 ? sofaL(f) : sofaStraight(f);
  inner.position.z = f.d / 2;
  if (f.mirror) inner.scale.x = -1;
  outer.add(inner);
  return outer;
}
function sofaStraight(f) {
  const g = new THREE.Group();
  const w = f.w, d = f.d, legY = 0.07;
  for (const [x, z] of [[-w / 2 + 0.06, -d / 2 + 0.06], [w / 2 - 0.06, -d / 2 + 0.06], [-w / 2 + 0.06, d / 2 - 0.06], [w / 2 - 0.06, d / 2 - 0.06]]) C(g, M.walnut, 0.018, 0.014, legY, x, legY / 2, z, 12);
  R(g, M.sofa, w, 0.3, d, 0.04, 0, legY + 0.15, 0);
  R(g, M.sofa, w, 0.46, 0.17, 0.05, 0, legY + 0.3 + 0.23, -d / 2 + 0.085);
  for (const sx of [-1, 1]) R(g, M.sofa, 0.17, 0.26, d, 0.05, sx * (w / 2 - 0.085), legY + 0.3 + 0.13, 0);
  const seatY = legY + 0.3 + 0.07;
  const n = w > 1.9 ? 3 : 2, sw = (w - 0.34) / n;
  for (let i = 0; i < n; i++) R(g, M.sofa, sw - 0.01, 0.14, d - 0.19, 0.05, -w / 2 + 0.17 + sw * (i + 0.5), seatY, 0.09);
  for (let i = 0; i < n; i++) { const bc = R(g, M.sofa, sw - 0.01, 0.42, 0.18, 0.07, -w / 2 + 0.17 + sw * (i + 0.5), seatY + 0.26, -d / 2 + 0.26); bc.rotation.x = -0.14; }
  const cush = [[M.cushionMustard, -w / 2 + 0.38, -0.25, 0.25], [M.cushionTeal, w / 2 - 0.4, 0.25, -0.2]];
  for (const [mat, x, rz, ry] of cush) { const cc = R(g, mat, 0.42, 0.4, 0.13, 0.06, x, seatY + 0.27, -d / 2 + 0.4, 4); cc.rotation.set(-0.25, ry, rz); }
  const th = R(g, M.throwRust, 0.36, 0.02, d - 0.1, 0.01, -w / 2 + 0.12, legY + 0.57, 0.05); th.rotation.z = 0.1;
  R(g, M.throwRust, 0.02, 0.28, d - 0.1, 0.01, -w / 2 - 0.005, legY + 0.44, 0.05);
  return g;
}
function sofaL(f) {
  const g = new THREE.Group();
  const w = f.w, d = f.d, c = f.chaise;
  const legY = 0.07;
  // legs
  for (const [x, z] of [[-w / 2 + 0.06, -d / 2 + 0.06], [w / 2 - 0.06, -d / 2 + 0.06], [-w / 2 + 0.06, d / 2 - 0.06], [w / 2 - 0.06, d / 2 + c - 0.06], [w / 2 - d + 0.06, d / 2 + c - 0.06]])
    C(g, M.walnut, 0.018, 0.014, legY, x, legY / 2, z, 12);
  // base frames
  R(g, M.sofa, w, 0.3, d, 0.04, 0, legY + 0.15, 0);
  R(g, M.sofa, d, 0.3, c, 0.04, w / 2 - d / 2, legY + 0.15, d / 2 + c / 2);
  // back along -z, chaise side back along +x
  R(g, M.sofa, w - 0.0, 0.46, 0.17, 0.05, 0, legY + 0.3 + 0.23, -d / 2 + 0.085);
  R(g, M.sofa, 0.17, 0.46, d + c - 0.17, 0.05, w / 2 - 0.085, legY + 0.3 + 0.23, (c + 0.17) / 2);
  // arm on -x
  R(g, M.sofa, 0.17, 0.26, d, 0.05, -w / 2 + 0.085, legY + 0.3 + 0.13, 0);
  R(g, M.sofa, 0.17, 0.26, 0.17, 0.05, w / 2 - d + 0.085, legY + 0.3 + 0.13, d / 2 + c - 0.085);
  // seat cushions
  const seatY = legY + 0.3 + 0.07;
  const sw = (w - 0.17 - d) / 2;
  for (let i = 0; i < 2; i++) R(g, M.sofa, sw - 0.01, 0.14, d - 0.19, 0.05, -w / 2 + 0.17 + sw * (i + 0.5), seatY, 0.085 + 0.005);
  R(g, M.sofa, d - 0.18, 0.14, d + c - 0.19, 0.05, w / 2 - d / 2 - 0.085, seatY, (c + 0.17) / 2 + 0.005);
  // back cushions
  for (let i = 0; i < 3; i++) {
    const bc = R(g, M.sofa, (w - 0.34) / 3 - 0.01, 0.42, 0.18, 0.07, -w / 2 + 0.17 + ((w - 0.34) / 3) * (i + 0.5), seatY + 0.26, -d / 2 + 0.26);
    bc.rotation.x = -0.14;
  }
  const bc2 = R(g, M.sofa, 0.18, 0.42, c - 0.1, 0.07, w / 2 - 0.26, seatY + 0.26, d / 2 + c / 2 - 0.05); bc2.rotation.z = 0.14;
  // throw cushions
  const cush = [[M.cushionMustard, -w / 2 + 0.38, -0.25, 0.25], [M.cushionTerra, -w / 2 + 0.75, -0.2, -0.15], [M.cushionTeal, w / 2 - 0.55, -0.25, -0.2], [M.cushionCream, w / 2 - 0.3, 0.25, 0.9]];
  for (const [mat, x, rz, ry] of cush) {
    const cc = R(g, mat, 0.44, 0.42, 0.13, 0.06, x, seatY + 0.27, -d / 2 + 0.4, 4);
    cc.rotation.set(-0.25, ry, rz);
  }
  const cc2 = R(g, M.cushionMustard, 0.13, 0.42, 0.42, 0.06, w / 2 - 0.4, seatY + 0.27, d / 2 + 0.55, 4); cc2.rotation.set(0, 0.2, 0.25);
  // throw blanket over the arm
  const th = R(g, M.throwRust, 0.36, 0.02, d - 0.1, 0.01, -w / 2 + 0.12, legY + 0.57, 0.05); th.rotation.z = 0.1;
  R(g, M.throwRust, 0.02, 0.28, d - 0.1, 0.01, -w / 2 - 0.005, legY + 0.44, 0.05);
  return g;
}

function rug(f) {
  const g = new THREE.Group();
  const m = mesh(new THREE.BoxGeometry(f.w, 0.012, f.d), M.rug(f.pattern));
  m.position.y = 0.006; m.castShadow = false;
  g.add(m);
  return g;
}

function centreTable(f) {
  const g = new THREE.Group();
  R(g, M.walnut, 1.05, 0.045, 0.58, 0.012, 0, 0.4, 0);
  B(g, M.walnut, 0.95, 0.02, 0.48, 0, 0.14, 0);
  for (const [x, z] of [[-0.48, -0.25], [0.48, -0.25], [-0.48, 0.25], [0.48, 0.25]]) B(g, M.blackMetal, 0.025, 0.38, 0.025, x, 0.19, z);
  // decor: brass tray, books, candle, bowl
  lathe(g, M.brass, [[0, 0], [0.16, 0], [0.17, 0.02], [0.165, 0.025], [0, 0.01]], 0.22, 0.4225, 0.02);
  C(g, M.ceramic, 0.035, 0.035, 0.09, 0.2, 0.4225 + 0.055, 0.02);
  S(g, M.cushionMustard, 0.04, 0.3, 0.47, -0.03);
  B(g, M.cushionTeal, 0.3, 0.03, 0.22, -0.25, 0.4375, 0.04).rotation.y = 0.2;
  B(g, M.cushionCream, 0.26, 0.025, 0.2, -0.24, 0.465, 0.03).rotation.y = -0.1;
  lathe(g, M.terracotta, [[0, 0], [0.05, 0], [0.11, 0.06], [0.1, 0.065], [0, 0.01]], -0.24, 0.4775, 0.03);
  B(g, M.cushionTerra, 0.32, 0.04, 0.24, 0.1, 0.17, 0);
  return g;
}

function armchair(f) {
  const g = new THREE.Group();
  const w = 0.74, d = 0.76;
  for (const [x, z] of [[-w / 2 + 0.04, -d / 2 + 0.05], [w / 2 - 0.04, -d / 2 + 0.05], [-w / 2 + 0.04, d / 2 - 0.05], [w / 2 - 0.04, d / 2 - 0.05]]) {
    const l = B(g, M.teak, 0.04, 0.42, 0.04, x, 0.21, z); l.rotation.x = z > 0 ? 0.06 : -0.06;
  }
  B(g, M.teak, w, 0.05, d, 0, 0.36, 0);
  R(g, M.cushionCream, w - 0.1, 0.12, d - 0.12, 0.04, 0, 0.44, 0.03);
  for (const sx of [-1, 1]) { B(g, M.teak, 0.05, 0.04, d - 0.05, sx * (w / 2 - 0.025), 0.62, 0); B(g, M.cane, 0.012, 0.2, d - 0.15, sx * (w / 2 - 0.025), 0.5, 0); }
  const back = new THREE.Group(); back.position.set(0, 0.4, -d / 2 + 0.04); back.rotation.x = -0.22; g.add(back);
  B(back, M.teak, w, 0.04, 0.04, 0, 0.52, 0);
  for (const sx of [-1, 1]) B(back, M.teak, 0.04, 0.54, 0.04, sx * (w / 2 - 0.02), 0.27, 0);
  B(back, M.cane, w - 0.08, 0.46, 0.012, 0, 0.27, 0);
  const cc = R(g, M.cushionTerra, 0.42, 0.34, 0.12, 0.05, 0.02, 0.66, -d / 2 + 0.16, 4); cc.rotation.set(-0.3, 0.1, 0.05);
  return g;
}

function sideTable(f) {
  const g = new THREE.Group();
  if (f.lamp) {
    // bedside: walnut drawer unit
    R(g, M.walnut, 0.44, 0.48, 0.38, 0.015, 0, 0.1 + 0.24, 0.2);
    B(g, M.blackMetal, 0.36, 0.004, 0.003, 0, 0.42, 0.391);
    for (const x of [-0.18, 0.18]) for (const z of [0.05, 0.35]) C(g, M.brass, 0.008, 0.008, 0.1, x, 0.05, z, 8);
    lathe(g, M.ceramic, [[0, 0], [0.07, 0], [0.09, 0.08], [0.07, 0.2], [0.02, 0.24], [0, 0.24]], 0.04, 0.58, 0.18);
    C(g, M.brass, 0.006, 0.006, 0.1, 0.04, 0.86, 0.18, 8);
    const sh = add(g, mesh(new THREE.CylinderGeometry(0.11, 0.15, 0.2, 32, 1, true), M.lampShade), 0.04, 0.98, 0.18);
    sh.castShadow = false;
    const bl = S(g, M.bulb, 0.03, 0.04, 0.93, 0.18); bl.castShadow = false;
    const bk = B(g, M.cushionTeal, 0.16, 0.03, 0.22, -0.11, 0.595, 0.2); bk.rotation.y = 0.3;
    g.userData.lampAt = V3(0.04, 0.95, 0.18);
  } else {
    C(g, M.walnut, 0.24, 0.24, 0.03, 0, 0.55, 0, 40);
    C(g, M.brass, 0.015, 0.015, 0.53, 0, 0.27, 0, 12);
    C(g, M.brass, 0.15, 0.17, 0.02, 0, 0.01, 0, 32);
    lathe(g, M.ceramic, [[0, 0], [0.05, 0], [0.07, 0.07], [0.04, 0.16], [0.045, 0.2], [0, 0.2]], -0.05, 0.565, 0);
    const st = new THREE.Group(); st.position.set(-0.05, 0.75, 0); g.add(st);
    for (let i = 0; i < 4; i++) { const s = tube(st, M.leafDark, [[0, 0, 0], [0.04 * Math.cos(i * 1.6), 0.15, 0.04 * Math.sin(i * 1.6)], [0.09 * Math.cos(i * 1.6), 0.24, 0.09 * Math.sin(i * 1.6)]], 0.004); }
    for (let i = 0; i < 4; i++) S(g, M.ceramic, 0.025, -0.05 + 0.09 * Math.cos(i * 1.6), 0.99, 0.09 * Math.sin(i * 1.6), 10, 8);
  }
  return g;
}

function ac(f) {
  const g = new THREE.Group();
  const y = f.z ?? 2.2;
  R(g, M.acBody, 0.95, 0.3, 0.22, 0.04, 0, y + 0.15, 0.11, 4);
  B(g, M.blackMetal, 0.8, 0.012, 0.01, 0, y + 0.045, 0.215);
  B(g, M.acBody, 0.84, 0.06, 0.03, 0, y + 0.03, 0.19).rotation.x = 0.5;
  B(g, M.blackGlass, 0.06, 0.02, 0.003, 0.32, y + 0.2, 0.2205);
  return g;
}

function fan(f) {
  const g = new THREE.Group();
  const top = f.h || 3.0;
  C(g, M.fanBody, 0.07, 0.08, 0.07, 0, top - 0.035, 0);
  C(g, M.fanBody, 0.012, 0.012, 0.32, 0, top - 0.22, 0, 12);
  const spin = new THREE.Group(); spin.position.y = top - 0.42; g.add(spin);
  lathe(spin, M.fanBody, [[0, 0.06], [0.07, 0.06], [0.12, 0.03], [0.125, -0.01], [0.1, -0.05], [0.04, -0.07], [0, -0.075]], 0, 0, 0, 48);
  C(spin, M.brass, 0.126, 0.126, 0.012, 0, -0.005, 0, 48);
  const shape = new THREE.Shape();
  shape.moveTo(0.09, -0.035); shape.lineTo(0.62, -0.06); shape.quadraticCurveTo(0.66, 0, 0.62, 0.06); shape.lineTo(0.09, 0.035); shape.closePath();
  const bg = new THREE.ExtrudeGeometry(shape, { depth: 0.006, bevelEnabled: false });
  bg.rotateX(Math.PI / 2);
  for (let i = 0; i < 3; i++) {
    const bl = mesh(bg, M.fanBlade);
    bl.rotation.y = (i * Math.PI * 2) / 3;
    bl.rotateX(0.1);
    bl.position.y = -0.0;
    spin.add(bl);
    const arm = B(spin, M.fanBody, 0.12, 0.012, 0.04, 0, -0.0, 0); arm.rotation.y = (i * Math.PI * 2) / 3; arm.translateX(0.12);
  }
  g.userData.spin = spin;
  g.userData.aboveCut = true;
  return g;
}

// curtains for an opening (world placement handled here)
function curtains(f, P) {
  const o = P.openingMap[f.opening], w = o.w;
  const g = new THREE.Group();
  // interior side
  const side = f.side || 1;
  const zf = side * (w.t / 2 + 0.1);
  const rod = f.rod;
  const span0 = o.from - f.drape[0] - 0.12, span1 = o.to + f.drape[1] + 0.12;
  const toW = (s, y, d) => (w.horiz ? V3(s, y, w.c + d) : V3(w.c + d, y, s));
  // rod
  const len = span1 - span0;
  const rodM = mesh(new THREE.CylinderGeometry(0.014, 0.014, len, 12), M.blackMetal);
  rodM.position.copy(toW((span0 + span1) / 2, rod, zf));
  rodM.rotation.set(w.horiz ? 0 : Math.PI / 2, 0, w.horiz ? Math.PI / 2 : 0);
  g.add(rodM);
  for (const s of [span0, span1]) { const k = mesh(new THREE.SphereGeometry(0.025, 12, 8), M.blackMetal); k.position.copy(toW(s, rod, zf)); g.add(k); }
  const drapes = [];
  const mk = (s0, s1, phase) => {
    const W = s1 - s0, Hh = rod - 0.03;
    const geo = new THREE.PlaneGeometry(W, Hh, Math.max(16, Math.round(W * 60)), 14);
    const pos = geo.attributes.position;
    const base = new Float32Array(pos.array);
    const m = mesh(geo, M.drape);
    m.userData.noAO = false;
    const ctr = toW((s0 + s1) / 2, Hh / 2 + 0.015, zf);
    m.position.copy(ctr);
    if (!w.horiz) m.rotation.y = Math.PI / 2;
    const folds = Math.max(3, Math.round(W / 0.15));
    const upd = (t) => {
      for (let i = 0; i < pos.count; i++) {
        const x = base[i * 3], y = base[i * 3 + 1];
        const u = (x + W / 2) / W, hv = 1 - (y + Hh / 2) / Hh; // 0 top .. 1 bottom
        const fold = Math.sin(u * folds * Math.PI * 2) * 0.028 + Math.sin(u * folds * 0.37 * Math.PI * 2 + phase) * 0.012;
        const sway = Math.sin(t * 0.9 + u * 3 + phase) * 0.012 * hv * hv + Math.sin(t * 1.7 + u * 7 + phase) * 0.005 * hv;
        pos.setXYZ(i, x, y, fold + sway);
      }
      pos.needsUpdate = true;
      geo.computeVertexNormals();
    };
    upd(0);
    m.userData.update = upd;
    g.add(m);
    drapes.push(m);
  };
  mk(span0 + 0.03, o.from + f.drape[0] * 0.25, 0);
  mk(o.to - f.drape[1] * 0.25, span1 - 0.03, 2);
  g.userData.drapes = drapes;
  g.userData.world = true;
  return g;
}

// ---------- dining ----------
function diningChair(g, x, z, ry) {
  const c = new THREE.Group(); c.position.set(x, 0, z); c.rotation.y = ry; g.add(c);
  for (const [lx, lz] of [[-0.2, -0.2], [0.2, -0.2], [-0.2, 0.2], [0.2, 0.2]]) B(c, M.teak, 0.035, 0.45, 0.035, lx, 0.225, lz);
  R(c, M.cushionCream, 0.46, 0.07, 0.46, 0.02, 0, 0.48, 0);
  const back = new THREE.Group(); back.position.set(0, 0.48, -0.215); back.rotation.x = -0.1; c.add(back);
  for (const sx of [-1, 1]) B(back, M.teak, 0.035, 0.48, 0.035, sx * 0.2, 0.24, 0);
  B(back, M.cane, 0.38, 0.28, 0.012, 0, 0.3, 0);
  B(back, M.teak, 0.44, 0.04, 0.035, 0, 0.47, 0);
}
function diningTable(f) {
  const g = new THREE.Group();
  const L = f.L || 1.8, T = f.T || 0.95, six = (f.seats || 6) >= 6;
  R(g, M.teak, L, 0.045, T, 0.008, 0, 0.7625, 0);
  for (const sx of [-1, 1]) {
    B(g, M.teak, 0.07, 0.72, 0.07, sx * (L / 2 - 0.1), 0.36, -(T / 2 - 0.095)); B(g, M.teak, 0.07, 0.72, 0.07, sx * (L / 2 - 0.1), 0.36, T / 2 - 0.095);
  }
  B(g, M.teak, L - 0.25, 0.07, 0.03, 0, 0.69, -(T / 2 - 0.075)); B(g, M.teak, L - 0.25, 0.07, 0.03, 0, 0.69, T / 2 - 0.075);
  const rnd = seeded(5);
  for (const x of six ? [-0.6, 0, 0.6] : [-0.3, 0.3]) for (const sz of [-1, 1]) diningChair(g, x + (rnd() - 0.5) * 0.04, sz * (T / 2 + 0.145 + rnd() * 0.04), sz > 0 ? Math.PI + (rnd() - 0.5) * 0.12 : (rnd() - 0.5) * 0.12);
  // runner + fruit bowl + vase
  B(g, M.cushionTerra, L - 0.2, 0.004, 0.3, 0, 0.787, 0);
  lathe(g, M.brass, [[0, 0], [0.06, 0], [0.16, 0.07], [0.165, 0.075], [0.155, 0.075], [0, 0.015]], -0.25, 0.789, 0);
  const rn = seeded(9);
  for (let i = 0; i < 7; i++) S(g, i % 3 ? M.cushionMustard : M.marigold2, 0.04, -0.25 + (rn() - 0.5) * 0.18, 0.84 + rn() * 0.03, (rn() - 0.5) * 0.18, 14, 10);
  lathe(g, M.ceramic, [[0, 0], [0.05, 0], [0.08, 0.1], [0.05, 0.22], [0.03, 0.28], [0, 0.28]], 0.35, 0.789, 0.02);
  for (let i = 0; i < 5; i++) tube(g, M.leafDark, [[0.35, 1.06, 0.02], [0.35 + Math.cos(i * 1.3) * 0.08, 1.25, 0.02 + Math.sin(i * 1.3) * 0.08], [0.35 + Math.cos(i * 1.3) * 0.2, 1.38, 0.02 + Math.sin(i * 1.3) * 0.2]], 0.004);
  return g;
}

function pendants(f) {
  const g = new THREE.Group();
  const n = f.count || 3, top = f.h || 3.0;
  const bottom = top - f.drop;
  g.userData.lights = [];
  for (let i = 0; i < n; i++) {
    const x = (i - (n - 1) / 2) * 0.55;
    C(g, M.blackMetal, 0.05, 0.05, 0.02, x, top - 0.01, 0).userData.aboveCut = true;
    const cordLen = top - (bottom + 0.22);
    const cord = C(g, M.blackMetal, 0.004, 0.004, cordLen, x, bottom + 0.22 + cordLen / 2, 0, 6);
    cord.userData.cord = { top, bottom: bottom + 0.22 };
    const shade = lathe(g, M.pendantShade, [[0.02, 0.22], [0.05, 0.215], [0.1, 0.17], [0.15, 0.08], [0.17, 0.0], [0.165, 0.0]], x, bottom, 0, 48);
    const inner = lathe(g, M.pendantInner, [[0.019, 0.215], [0.048, 0.21], [0.098, 0.165], [0.147, 0.078], [0.164, 0.003]], x, bottom, 0, 48);
    inner.castShadow = false;
    const b = S(g, M.bulb, 0.035, x, bottom + 0.08, 0); b.castShadow = false;
    g.userData.lights.push(V3(x, bottom + 0.05, 0));
  }
  return g;
}

function pooja(f) {
  const g = new THREE.Group();
  const y0 = 0.95, W = 0.78, Hh = 0.98, D = 0.36;
  // cabinet below (drawer)
  B(g, M.teak, W, 0.18, D, 0, y0 - 0.09, D / 2);
  B(g, M.brass, 0.18, 0.015, 0.01, 0, y0 - 0.09, D + 0.006);
  // back + sides + roof
  B(g, M.teak, W, Hh, 0.025, 0, y0 + Hh / 2, 0.0125);
  B(g, M.brass, W - 0.16, Hh - 0.3, 0.006, 0, y0 + (Hh - 0.3) / 2 + 0.04, 0.028); // brass back panel
  for (const sx of [-1, 1]) {
    B(g, M.teak, 0.04, Hh, D - 0.04, sx * (W / 2 - 0.02), y0 + Hh / 2, (D - 0.04) / 2 + 0.02);
    C(g, M.teak, 0.022, 0.022, Hh - 0.12, sx * (W / 2 - 0.08), y0 + Hh / 2 - 0.02, D - 0.04, 16);
  }
  B(g, M.teak, W + 0.06, 0.04, D + 0.04, 0, y0 + Hh, (D + 0.04) / 2);
  // shikhara (dome) + kalash
  const dome = lathe(g, M.teak, [[0, 0.32], [0.04, 0.3], [0.11, 0.2], [0.2, 0.06], [0.26, 0.0], [0, 0]], 0, y0 + Hh + 0.02, D / 2, 40);
  dome.scale.set(1, 1, 0.65);
  lathe(g, M.brass, [[0, 0], [0.03, 0.0], [0.045, 0.04], [0.02, 0.08], [0.03, 0.1], [0, 0.14]], 0, y0 + Hh + 0.33, D / 2, 24);
  // arch cut-out frame
  const arch = new THREE.Shape();
  arch.moveTo(-W / 2 + 0.07, 0); arch.lineTo(W / 2 - 0.07, 0); arch.lineTo(W / 2 - 0.07, Hh - 0.08); arch.lineTo(-W / 2 + 0.07, Hh - 0.08); arch.closePath();
  const hole = new THREE.Path(); hole.moveTo(-0.26, 0.0); hole.lineTo(0.26, 0); hole.lineTo(0.26, 0.6); hole.quadraticCurveTo(0.26, 0.8, 0, 0.86); hole.quadraticCurveTo(-0.26, 0.8, -0.26, 0.6); hole.closePath();
  arch.holes.push(hole);
  const ag = new THREE.ExtrudeGeometry(arch, { depth: 0.025, bevelEnabled: false });
  add(g, mesh(uvBox(ag), M.teak), 0, y0 + 0.0, D - 0.04);
  // red cloth + brass idol + diya
  B(g, M.redCloth, 0.5, 0.008, 0.26, 0, y0 + 0.004, D / 2);
  lathe(g, M.brass, [[0, 0], [0.07, 0], [0.07, 0.02], [0.045, 0.04], [0.06, 0.1], [0.045, 0.16], [0.03, 0.18], [0.05, 0.22], [0.035, 0.27], [0, 0.29]], 0, y0 + 0.008, D / 2 - 0.04, 32);
  for (const sx of [-0.17, 0.17]) {
    lathe(g, M.brass, [[0, 0], [0.04, 0], [0.012, 0.02], [0.01, 0.16], [0.04, 0.18], [0.04, 0.19], [0, 0.19]], sx, y0 + 0.008, D / 2 + 0.02, 24);
    const fl = add(g, new THREE.Mesh(new THREE.ConeGeometry(0.008, 0.035, 10), M.flame), sx, y0 + 0.215, D / 2 + 0.02);
    fl.userData.flame = true;
  }
  lathe(g, M.diya, [[0, 0], [0.03, 0], [0.04, 0.02], [0.035, 0.022], [0, 0.012]], 0.08, y0 + 0.008, D / 2 + 0.1, 16);
  add(g, new THREE.Mesh(new THREE.ConeGeometry(0.007, 0.03, 8), M.flame), 0.08, y0 + 0.045, D / 2 + 0.1).userData.flame = true;
  g.userData.flameAt = V3(0, y0 + 0.2, D / 2 + 0.05);
  // marigold toran (garland) across the top and side strands
  const gs = new THREE.SphereGeometry(0.016, 10, 8);
  const toran = (pts) => { const cv = new THREE.CatmullRomCurve3(pts.map(p => V3(...p))); const n = Math.round(cv.getLength() / 0.026); for (let i = 0; i <= n; i++) { const p = cv.getPoint(i / n); const m = mesh(gs, i % 3 === 0 ? M.marigold2 : M.marigold); m.position.copy(p); g.add(m); } };
  toran([[-W / 2 + 0.02, y0 + Hh - 0.04, D + 0.01], [-0.15, y0 + Hh - 0.16, D + 0.02], [0, y0 + Hh - 0.12, D + 0.02], [0.15, y0 + Hh - 0.16, D + 0.02], [W / 2 - 0.02, y0 + Hh - 0.04, D + 0.01]]);
  toran([[-W / 2 + 0.03, y0 + Hh - 0.04, D + 0.015], [-W / 2 + 0.03, y0 + Hh - 0.55, D + 0.02]]);
  toran([[W / 2 - 0.03, y0 + Hh - 0.04, D + 0.015], [W / 2 - 0.03, y0 + Hh - 0.55, D + 0.02]]);
  // bell
  lathe(g, M.brass, [[0, 0.06], [0.015, 0.055], [0.025, 0.02], [0.035, 0], [0, 0]], 0.2, y0 + Hh - 0.3, D / 2 + 0.05, 20);
  C(g, M.brass, 0.002, 0.002, 0.24, 0.2, y0 + Hh - 0.12, D / 2 + 0.05, 6);
  return g;
}

function art(f) {
  const g = new THREE.Group();
  const y = f.z, w = f.w, h = f.h;
  B(g, M.blackMetal, w + 0.05, h + 0.05, 0.03, 0, y, 0.015);
  B(g, M.ceramic, w, h, 0.004, 0, y, 0.032);
  const cv = add(g, mesh(new THREE.PlaneGeometry(w - 0.08, h - 0.08), M.art(f.art)), 0, y, 0.0345);
  cv.castShadow = false;
  return g;
}

function shoeCabinet(f) {
  const g = new THREE.Group();
  const W = 1.0, H = 0.82, D = 0.35, y0 = 0.16;
  B(g, M.woodLight, W, H, D, 0, y0 + H / 2, D / 2);
  const n = 22;
  const sl = new THREE.InstancedMesh(uvBox(new THREE.BoxGeometry(0.022, H - 0.06, 0.012)), M.woodLight, n);
  const m4 = new THREE.Matrix4();
  for (let i = 0; i < n; i++) { m4.makeTranslation(-W / 2 + 0.04 + i * (W - 0.08) / (n - 1), y0 + H / 2, D + 0.006); sl.setMatrixAt(i, m4); }
  sl.castShadow = sl.receiveShadow = true; g.add(sl);
  B(g, M.blackMetal, 0.004, H - 0.06, 0.004, 0, y0 + H / 2, D + 0.013);
  // round mirror with brass ring
  const mr = add(g, mesh(new THREE.CircleGeometry(0.3, 48), M.mirror), 0, 1.6, 0.012);
  const ring = add(g, mesh(new THREE.TorusGeometry(0.305, 0.012, 10, 64), M.brass), 0, 1.6, 0.014);
  lathe(g, M.ceramic, [[0, 0], [0.04, 0], [0.12, 0.06], [0.125, 0.065], [0, 0.01]], 0.25, y0 + H, D / 2, 32);
  const p = plantSnake({}); p.scale.setScalar(0.5); p.position.set(-0.3, y0 + H, D / 2); g.add(p);
  return g;
}

// ---------- bedrooms ----------
function bed(f) {
  const g = new THREE.Group();
  const w = f.w, l = f.l;
  const fabric = M[f.fabric] || M.duvetA;
  const hbMat = f.fabric === 'duvetB' ? M.headboard2 : M.headboard;
  // headboard with vertical channels
  const hbW = w + 0.3, hbH = 1.15, nCh = Math.round(hbW / 0.22);
  for (let i = 0; i < nCh; i++) R(g, hbMat, hbW / nCh - 0.006, hbH, 0.09, 0.04, -hbW / 2 + (i + 0.5) * hbW / nCh, hbH / 2 + 0.05, 0.045, 3);
  // base
  R(g, hbMat, w + 0.06, 0.3, l, 0.03, 0, 0.08 + 0.15, 0.09 + l / 2);
  for (const sx of [-1, 1]) for (const z of [0.15, l]) B(g, M.walnut, 0.05, 0.08, 0.05, sx * (w / 2 - 0.05), 0.04, z);
  R(g, M.mattress, w - 0.02, 0.22, l - 0.04, 0.06, 0, 0.38 + 0.11, 0.09 + l / 2);
  // duvet
  R(g, fabric, w + 0.08, 0.07, l * 0.7, 0.03, 0, 0.6 + 0.035, 0.09 + l - l * 0.35 + 0.02);
  R(g, M.sheet, w + 0.06, 0.06, 0.22, 0.03, 0, 0.62 + 0.03, 0.09 + l * 0.3 + 0.02);
  for (const sx of [-1, 1]) R(g, fabric, 0.03, 0.26, l * 0.7, 0.012, sx * (w / 2 + 0.04), 0.5, 0.09 + l - l * 0.35 + 0.02);
  R(g, fabric, w + 0.08, 0.24, 0.03, 0.012, 0, 0.52, 0.09 + l + 0.035);
  // pillows
  const pw = w / 2 - 0.06;
  for (const sx of [-1, 1]) { const p = R(g, M.sheet, pw, 0.15, 0.44, 0.07, sx * (pw / 2 + 0.03), 0.7, 0.32, 4); p.rotation.x = -0.35; }
  const c1 = R(g, M.cushionMustard, 0.4, 0.38, 0.12, 0.05, -0.18, 0.78, 0.47, 4); c1.rotation.set(-0.35, 0.1, 0.06);
  const c2 = R(g, fabric === M.duvetB ? M.cushionCream : M.cushionTeal, 0.4, 0.38, 0.12, 0.05, 0.2, 0.78, 0.48, 4); c2.rotation.set(-0.35, -0.1, -0.05);
  // throw at the foot
  R(g, M.throwRust, w + 0.12, 0.025, 0.42, 0.01, 0, 0.675, 0.09 + l - 0.32);
  for (const sx of [-1, 1]) R(g, M.throwRust, 0.025, 0.3, 0.42, 0.01, sx * (w / 2 + 0.07), 0.53, 0.09 + l - 0.32);
  return g;
}

function wardrobe(f) {
  const g = new THREE.Group();
  const W = f.w, H = Math.min(2.3, (f.h || 3) - 0.3), D = 0.6;
  B(g, M.wardrobe, W, H - 0.08, D - 0.02, 0, 0.08 + (H - 0.08) / 2, (D - 0.02) / 2);
  B(g, M.blackMetal, W - 0.04, 0.08, D - 0.08, 0, 0.04, (D - 0.08) / 2);
  const nd = Math.max(2, Math.round(W / 0.55));
  const dw = W / nd;
  for (let i = 0; i < nd; i++) {
    const x = -W / 2 + dw * (i + 0.5);
    B(g, i % 2 ? M.wardrobe : M.cabinetOak, dw - 0.006, H - 0.09, 0.02, x, 0.085 + (H - 0.09) / 2, D - 0.01);
    const hx = x + (i % 2 ? -1 : 1) * (dw / 2 - 0.05);
    B(g, M.brass, 0.012, 0.5, 0.02, hx, 1.1, D + 0.012);
  }
  return g;
}

function officeChair(g, x, z, ry) {
  const c = new THREE.Group(); c.position.set(x, 0, z); c.rotation.y = ry; g.add(c);
  for (let i = 0; i < 5; i++) { const a = (i / 5) * Math.PI * 2; const l = B(c, M.blackMetal, 0.28, 0.025, 0.04, Math.cos(a) * 0.14, 0.06, Math.sin(a) * 0.14); l.rotation.y = -a; S(c, M.blackMetal, 0.022, Math.cos(a) * 0.27, 0.022, Math.sin(a) * 0.27, 10, 8); }
  C(c, M.chrome, 0.022, 0.022, 0.34, 0, 0.25, 0, 12);
  R(c, M.cushionTeal, 0.48, 0.08, 0.46, 0.035, 0, 0.47, 0.02);
  const bk = R(c, M.cushionTeal, 0.44, 0.5, 0.06, 0.03, 0, 0.8, -0.22); bk.rotation.x = -0.12;
  B(c, M.blackMetal, 0.05, 0.3, 0.02, 0, 0.6, -0.23);
}
function studyDesk(f) {
  const g = new THREE.Group();
  B(g, M.woodLight, 1.25, 0.035, 0.6, 0, 0.74, 0.3);
  B(g, M.cabinetGreen, 0.4, 0.62, 0.55, 0.38, 0.41, 0.285);
  B(g, M.brass, 0.15, 0.012, 0.01, 0.38, 0.62, 0.565);
  for (const z of [0.05, 0.55]) B(g, M.blackMetal, 0.03, 0.72, 0.03, -0.58, 0.36, z);
  // shelf + books
  B(g, M.woodLight, 1.1, 0.03, 0.24, 0, 1.33, 0.12);
  const rnd = seeded(3);
  const bookCols = [0x8b3a2e, 0x2f4d5c, 0xd5a443, 0xe9e1d0, 0x51634a, 0x1f2a44, 0xb5553a];
  let bx = -0.5;
  while (bx < 0.25) { const bw = 0.025 + rnd() * 0.025, bh = 0.18 + rnd() * 0.08; B(g, M.book(bookCols)[Math.floor(rnd() * 7)], bw, bh, 0.17, bx + bw / 2, 1.345 + bh / 2, 0.11); bx += bw + 0.003; }
  lathe(g, M.terracotta, [[0, 0], [0.05, 0], [0.06, 0.1], [0, 0.1]], 0.42, 1.345, 0.12);
  const pp = plantBush({ x: 2, y: 9 }); pp.scale.setScalar(0.4); pp.position.set(0.42, 1.33, 0.12); g.add(pp);
  // laptop
  B(g, M.steel, 0.32, 0.012, 0.22, -0.1, 0.764, 0.34);
  const scr = new THREE.Group(); scr.position.set(-0.1, 0.77, 0.23); scr.rotation.x = -0.28; g.add(scr);
  B(scr, M.steel, 0.32, 0.21, 0.008, 0, 0.105, 0);
  B(scr, M.tvScreen, 0.3, 0.19, 0.002, 0, 0.105, 0.005);
  // desk lamp
  C(g, M.blackMetal, 0.06, 0.07, 0.02, -0.48, 0.768, 0.18);
  tube(g, M.blackMetal, [[-0.48, 0.77, 0.18], [-0.47, 1.05, 0.16], [-0.38, 1.14, 0.26]], 0.008);
  const lh = lathe(g, M.blackMetal, [[0.01, 0.06], [0.03, 0.05], [0.06, 0]], -0.38, 1.08, 0.27, 24);
  C(g, M.ceramic, 0.035, 0.03, 0.09, 0.15, 0.802, 0.4, 20);
  officeChair(g, -0.1, 0.82, Math.PI + 0.25);
  return g;
}

// ---------- kitchen ----------
// one straight counter run. Local frame: origin = wall face at the run centre, run along X (-len/2..len/2), front +Z.
function kitchenRun(f) {
  const g = new THREE.Group();
  const L = f.len, D = 0.6, top = 0.87, H = f.h || 3.0;
  B(g, M.blackMetal, L - 0.04, 0.1, D - 0.06, 0, 0.05, (D - 0.06) / 2);
  B(g, M.laminateWhite, L, 0.73, D - 0.02, 0, 0.1 + 0.365, (D - 0.02) / 2);
  B(g, M.granite, L, 0.03, D + 0.02, 0, top - 0.015, (D + 0.02) / 2);
  // shutters
  const n = Math.max(1, Math.round(L / 0.5)), fw = L / n;
  for (let i = 0; i < n; i++) {
    const c = -L / 2 + fw * (i + 0.5);
    B(g, M.cabinetGreen, fw - 0.006, 0.71, 0.018, c, 0.1 + 0.355, D - 0.02 + 0.009);
    B(g, M.brass, fw * 0.5, 0.012, 0.016, c, 0.79, D - 0.02 + 0.026);
  }
  // backsplash where the wall is solid above the counter
  for (const [a, b] of f.splash || [[-L / 2, L / 2]]) B(g, M.backsplash, b - a, 0.58, 0.008, (a + b) / 2, top + 0.29, 0.004);
  // wall cabinets
  for (const [a, b] of f.uppers || []) {
    const w = b - a, c = (a + b) / 2, y0 = 1.5, uh = Math.min(0.72, H - 0.25 - y0);
    if (uh < 0.3) continue;
    B(g, M.laminateWhite, w, uh, 0.34, c, y0 + uh / 2, 0.17);
    const m = Math.max(1, Math.round(w / 0.45)), uw = w / m;
    for (let i = 0; i < m; i++) B(g, M.cabinetOak, uw - 0.006, uh - 0.01, 0.018, a + uw * (i + 0.5), y0 + uh / 2, 0.349);
    const ul = B(g, M.led, w - 0.04, 0.004, 0.02, c, y0 - 0.003, 0.28); ul.castShadow = false;
  }
  if (f.hob !== null && f.hob !== undefined) {
    const hx = f.hob;
    B(g, M.blackGlass, 0.76, 0.012, 0.5, hx, top + 0.006, 0.3);
    for (const [dx, dz, r] of [[-0.2, -0.1, 0.06], [0.2, -0.1, 0.06], [-0.2, 0.12, 0.05], [0.2, 0.12, 0.07]]) {
      C(g, M.brass, r, r, 0.022, hx + dx, top + 0.023, 0.3 + dz, 28);
      C(g, M.blackMetal, r * 0.45, r * 0.45, 0.012, hx + dx, top + 0.04, 0.3 + dz, 20);
      for (let k = 0; k < 4; k++) { const pr = B(g, M.blackMetal, r * 2.2, 0.012, 0.012, hx + dx, top + 0.045, 0.3 + dz); pr.rotation.y = k * Math.PI / 4; }
    }
    for (let i = 0; i < 4; i++) { const k = C(g, M.steel, 0.018, 0.018, 0.02, hx - 0.27 + i * 0.18, 0.78, D + 0.02, 16); k.rotation.x = Math.PI / 2; }
    // pressure cooker + kadhai
    C(g, M.steel, 0.1, 0.1, 0.16, hx + 0.2, top + 0.13, 0.2, 28);
    lathe(g, M.steel, [[0, 0.02], [0.1, 0.02], [0.105, 0.0], [0.03, -0.01], [0, -0.01]], hx + 0.2, top + 0.23, 0.2, 28);
    B(g, M.blackMetal, 0.22, 0.02, 0.03, hx + 0.33, top + 0.2, 0.2);
    C(g, M.blackMetal, 0.012, 0.012, 0.05, hx + 0.2, top + 0.27, 0.2, 10);
    lathe(g, M.blackMetal, [[0, 0], [0.08, 0.005], [0.13, 0.05], [0.14, 0.075], [0.135, 0.075], [0.075, 0.012], [0, 0.006]], hx - 0.2, top + 0.045, 0.42, 32);
    if (f.chimney) {
      B(g, M.steel, 0.9, 0.12, 0.5, hx, 1.62, 0.25);
      const glass = B(g, M.blackGlass, 0.88, 0.32, 0.01, hx, 1.82, 0.36); glass.rotation.x = -0.6;
      const dh = Math.max(0.2, Math.min(0.68, (H - 0.3) - 1.68));
      B(g, M.steel, 0.3, dh, 0.28, hx, 1.68 + dh / 2, 0.14);
      const top2 = 1.68 + dh, rest = H - top2;
      if (rest > 0.02) { const duct = B(g, M.steel, 0.3, rest, 0.28, hx, top2 + rest / 2, 0.14); duct.userData.aboveCut = true; }
    }
  }
  if (f.sink !== null && f.sink !== undefined) {
    const sx = f.sink;
    B(g, M.steel, 0.6, 0.006, 0.44, sx, top + 0.001, 0.3);
    B(g, M.blackMetal, 0.5, 0.004, 0.36, sx, top + 0.0045, 0.3);
    tube(g, M.chrome, [[sx, top, 0.05], [sx, top + 0.3, 0.05], [sx, top + 0.38, 0.12], [sx, top + 0.3, 0.26]], 0.011);
  }
  if (f.decor) {
    // jars of dal / rice, cutting board, kettle at the end away from the hob
    const hx = f.hob ?? 0;
    const end = hx > 0 ? -L / 2 + 0.15 : L / 2 - 0.15, dir = hx > 0 ? 1 : -1;
    const busy = x => (f.hob != null && Math.abs(x - f.hob) < 0.5) || (f.sink != null && Math.abs(x - f.sink) < 0.4);
    const jar = (x, z, col) => { C(g, M.glass, 0.05, 0.05, 0.18, x, top + 0.09, z, 20).castShadow = false; C(g, new THREE.MeshStandardMaterial({ color: col, roughness: 0.9 }), 0.045, 0.045, 0.12, x, top + 0.06, z, 20); C(g, M.woodLight, 0.052, 0.052, 0.02, x, top + 0.19, z, 20); };
    const cols = [0xd9a520, 0xb8472b, 0xf1ead8];
    cols.forEach((c, i) => { const x = end + dir * i * 0.12; if (!busy(x) && Math.abs(x) < L / 2 - 0.05) jar(x, 0.12, c); });
    const bx = end + dir * 0.42;
    if (!busy(bx) && Math.abs(bx) < L / 2 - 0.2) { const cb = R(g, M.woodLight, 0.38, 0.02, 0.26, 0.01, bx, top + 0.01, 0.38); cb.rotation.y = 0.15; }
  }
  return g;
}
function fridge(f) {
  const g = new THREE.Group();
  const fz = 0.35;
  R(g, M.fridgeSteel, 0.72, 1.8, 0.68, 0.015, 0, 0.9, fz);
  B(g, M.blackMetal, 0.004, 1.12, 0.004, 0, 1.22, fz + 0.341);
  B(g, M.blackMetal, 0.7, 0.004, 0.004, 0, 0.66, fz + 0.341);
  for (const sx2 of [-0.03, 0.03]) B(g, M.chrome, 0.015, 0.55, 0.03, sx2, 1.2, fz + 0.36);
  B(g, M.chrome, 0.4, 0.015, 0.03, 0, 0.6, fz + 0.36);
  return g;
}
function sillHerbs(f) {
  const g = new THREE.Group();
  const n = f.w > 1.3 ? 3 : 2;
  for (let i = 0; i < n; i++) { const p = plantBush({ x: 30 + i, y: 4 }); p.scale.setScalar(0.42); p.position.set((i - (n - 1) / 2) * 0.28, f.z + 0.01, 0.0); g.add(p); }
  g.position.y = 0;
  return g;
}
function bookshelf(f) {
  const g = new THREE.Group();
  const W = f.w, H = 2.0, D = 0.34;
  for (const sx of [-1, 1]) B(g, M.woodLight, 0.025, H, D, sx * (W / 2 - 0.0125), H / 2, D / 2);
  B(g, M.woodLight, W, 0.012, D, 0, H - 0.006, D / 2);
  B(g, M.walnut, W - 0.05, H - 0.02, 0.01, 0, H / 2, 0.006);
  const rnd = seeded(Math.round(W * 100) + 7);
  const bookCols = M.book([0x8b3a2e, 0x2f4d5c, 0xd5a443, 0xe9e1d0, 0x51634a, 0x1f2a44, 0xb5553a]);
  for (let sh = 0; sh < 5; sh++) {
    const y = 0.06 + sh * 0.39;
    B(g, M.woodLight, W - 0.05, 0.022, D - 0.01, 0, y, D / 2);
    let bx = -W / 2 + 0.05;
    while (bx < W / 2 - 0.12) {
      if (f.store) { const bw = 0.25 + rnd() * 0.15, bh = 0.18 + rnd() * 0.12; if (bx + bw > W / 2 - 0.04) break; B(g, rnd() > 0.5 ? M.cardboard : M.laminateWhite, bw, bh, D - 0.06, bx + bw / 2, y + 0.011 + bh / 2, D / 2); bx += bw + 0.03; continue; }
      if (rnd() < 0.12) { bx += 0.12 + rnd() * 0.15; continue; }
      const bw = 0.025 + rnd() * 0.025, bh = 0.2 + rnd() * 0.11;
      B(g, bookCols[Math.floor(rnd() * 7)], bw, bh, 0.22, bx + bw / 2, y + 0.011 + bh / 2, 0.14); bx += bw + 0.003;
    }
  }
  return g;
}

function washer(f) {
  const g = new THREE.Group();
  R(g, M.whiteGoods, 0.6, 0.85, 0.58, 0.02, 0, 0.425, 0.3);
  add(g, mesh(new THREE.TorusGeometry(0.17, 0.025, 12, 40), M.chrome), 0, 0.42, 0.595);
  add(g, mesh(new THREE.CircleGeometry(0.16, 40), M.blackGlass), 0, 0.42, 0.594);
  B(g, M.blackGlass, 0.5, 0.08, 0.005, 0, 0.77, 0.592);
  C(g, M.chrome, 0.03, 0.03, 0.02, 0.2, 0.77, 0.6).rotation.x = Math.PI / 2;
  return g;
}
function utilitySink(f) {
  const g = new THREE.Group();
  B(g, M.steel, 0.5, 0.18, 0.42, 0, 0.8, 0.22);
  for (const x of [-0.2, 0.2]) B(g, M.steel, 0.03, 0.72, 0.03, x, 0.36, 0.38);
  tube(g, M.chrome, [[0, 0.9, 0.02], [0, 1.05, 0.04], [0, 1.0, 0.14]], 0.01);
  // drying rod with clothes
  C(g, M.steel, 0.01, 0.01, 0.5, 0, 1.95, 0.3).rotation.z = Math.PI / 2;
  return g;
}

// ---------- baths ----------
function wc(f) {
  const g = new THREE.Group();
  R(g, M.ceramic, 0.38, 0.36, 0.16, 0.03, 0, 0.62, 0.09);
  C(g, M.chrome, 0.025, 0.025, 0.012, 0, 0.805, 0.09, 20);
  const bowl = lathe(g, M.ceramic, [[0, 0], [0.12, 0], [0.14, 0.1], [0.18, 0.33], [0.19, 0.39], [0.0, 0.39]], 0, 0, 0.42, 40);
  bowl.scale.set(1, 1, 1.25);
  const seat = C(g, M.ceramic, 0.19, 0.19, 0.03, 0, 0.405, 0.42, 40); seat.scale.set(1, 1, 1.28);
  return g;
}
function vanity(f) {
  const g = new THREE.Group();
  const w = f.w || 0.75;
  B(g, M.stone, w, 0.04, 0.48, 0, 0.82, 0.24);
  B(g, M.walnut, w - 0.04, 0.38, 0.44, 0, 0.6, 0.22);
  B(g, M.brass, w * 0.4, 0.01, 0.012, 0, 0.74, 0.445);
  lathe(g, M.ceramic, [[0, 0], [0.1, 0], [0.18, 0.1], [0.19, 0.13], [0.18, 0.13], [0.0, 0.015]], 0, 0.84, 0.25, 40);
  tube(g, M.chrome, [[0, 0.84, 0.05], [0, 1.12, 0.05], [0, 1.15, 0.15], [0, 1.1, 0.2]], 0.011);
  R(g, M.mirror, w - 0.1, 0.78, 0.02, 0.04, 0, 1.55, 0.012);
  const strip = B(g, M.led, w - 0.2, 0.025, 0.02, 0, 1.98, 0.03); strip.castShadow = false;
  return g;
}
function showerHead(g, zone, glass) { return shower({ zone, glass, _headOnly: true }, null, g); }
// wet zone in a corner: zone = [x0,y0,x1,y1] plan rect; glass = the zone edge that gets the glass panel
function shower(f, P, g0) {
  const g = g0 || new THREE.Group();
  const [x0, y0, x1, y1] = f.zone;
  const gx = f.glass === 'x0' ? x0 : f.glass === 'x1' ? x1 : null, gy = f.glass === 'y0' ? y0 : f.glass === 'y1' ? y1 : null;
  const add2 = (m, x, y, z) => { m.position.set(x, y, z); g.add(m); return m; };
  if (!f.glass || f._headOnly) { /* open wet zone: no partition */ }
  else if (gx !== null) {
    const len = y1 - y0 - 0.02;
    const gl = add2(mesh(new THREE.BoxGeometry(0.01, 2.0, len), M.showerGlass), gx, 1.02, (y0 + y1) / 2); gl.castShadow = false; gl.userData.noAO = true;
    B(g, M.chrome, 0.025, 0.02, len, gx, 2.02, (y0 + y1) / 2);
  } else if (gy !== null) {
    const len = x1 - x0 - 0.02;
    const gl = add2(mesh(new THREE.BoxGeometry(len, 2.0, 0.01), M.showerGlass), (x0 + x1) / 2, 1.02, gy); gl.castShadow = false; gl.userData.noAO = true;
    B(g, M.chrome, len, 0.02, 0.025, (x0 + x1) / 2, 2.02, gy);
  }
  // rain head on the wall opposite the glass
  let hx, hz, ax, az;
  if (!f.glass) { const wall = f.wall || 'y0'; const fake = { x0: 'x1', x1: 'x0', y0: 'y1', y1: 'y0' }[wall]; return showerHead(g, f.zone, fake); }
  if (gx !== null) { const wx = f.glass === 'x0' ? x1 : x0, dir = f.glass === 'x0' ? -1 : 1; hx = wx + dir * 0.33; hz = (y0 + y1) / 2; ax = wx; az = hz; }
  else { const wz = f.glass === 'y0' ? y1 : y0, dir = f.glass === 'y0' ? -1 : 1; hz = wz + dir * 0.33; hx = (x0 + x1) / 2; ax = hx; az = wz; }
  const arm = C(g, M.chrome, 0.012, 0.012, 0.35, (hx + ax) / 2, 2.15, (hz + az) / 2);
  if (gx !== null) arm.rotation.z = Math.PI / 2; else arm.rotation.x = Math.PI / 2;
  C(g, M.chrome, 0.12, 0.12, 0.012, hx, 2.13, hz, 32);
  const mix = C(g, M.chrome, 0.06, 0.06, 0.02, ax + (gx !== null ? (f.glass === 'x0' ? -0.01 : 0.01) : 0), 1.15, az + (gy !== null ? (f.glass === 'y0' ? -0.01 : 0.01) : 0));
  if (gx !== null) mix.rotation.z = Math.PI / 2; else mix.rotation.x = Math.PI / 2;
  // drain
  C(g, M.steel, 0.06, 0.06, 0.004, (x0 + x1) / 2, 0.003, (y0 + y1) / 2, 20);
  g.userData.world = true;
  return g;
}

// ---------- balcony ----------
function railing(f, P) {
  const g = new THREE.Group();
  const H = 1.05, base = -0.03, inset = 0.07;
  const seg = (ax, az, bx, bz) => {
    const len = Math.hypot(bx - ax, bz - az), ang = Math.atan2(bz - az, bx - ax);
    if (len < 0.1) return;
    const s = new THREE.Group(); s.position.set(ax, base, az); s.rotation.y = -ang; g.add(s);
    B(s, M.exterior, len, 0.16, 0.14, len / 2, 0.08, 0);
    const gl = mesh(new THREE.BoxGeometry(len - 0.04, 0.82, 0.012), M.glass); gl.position.set(len / 2, 0.16 + 0.41 + 0.02, 0); gl.castShadow = false; gl.userData.noAO = true; s.add(gl);
    const rail = C(s, M.steel, 0.024, 0.024, len + 0.05, len / 2, H, 0, 16); rail.rotation.z = Math.PI / 2;
    const np = Math.max(2, Math.round(len / 1.1) + 1);
    for (let i = 0; i < np; i++) B(s, M.steel, 0.03, H - 0.16, 0.04, (i / (np - 1)) * len, 0.16 + (H - 0.16) / 2, 0);
  };
  for (const sd of f.sides) {
    if (sd.k === 'n') seg(sd.a, sd.edge + inset, sd.b, sd.edge + inset);
    if (sd.k === 's') seg(sd.a, sd.edge - inset, sd.b, sd.edge - inset);
    if (sd.k === 'w') seg(sd.edge + inset, sd.a, sd.edge + inset, sd.b);
    if (sd.k === 'e') seg(sd.edge - inset, sd.a, sd.edge - inset, sd.b);
  }
  g.userData.world = true;
  return g;
}
function jhoola(f) {
  const g = new THREE.Group();
  // stand
  B(g, M.blackMetal, 0.9, 0.04, 0.08, 0, 0.02, -0.25);
  B(g, M.blackMetal, 0.08, 0.04, 0.8, 0, 0.02, -0.25);
  tube(g, M.blackMetal, [[0, 0.03, -0.55], [0, 1.2, -0.62], [0, 1.85, -0.35], [0, 1.95, 0.0]], 0.028, 0, 0, 0, 60);
  C(g, M.blackMetal, 0.006, 0.006, 0.55, 0, 1.68, 0, 8);
  // basket (egg chair)
  const egg = new THREE.SphereGeometry(0.42, 40, 30, Math.PI * 0.75, Math.PI * 1.5, 0, Math.PI * 0.85);
  egg.scale(1, 1.25, 0.95);
  const bm = mesh(uvBox(egg, 1), M.cane); bm.material = M.caneDouble || (M.caneDouble = Object.assign(M.cane.clone(), { side: THREE.DoubleSide }));
  bm.position.set(0, 0.95, 0.02); bm.rotation.y = 0; g.add(bm);
  R(g, M.cushionCream, 0.62, 0.12, 0.5, 0.05, 0, 0.62, 0.05);
  const cc = R(g, M.cushionMustard, 0.4, 0.38, 0.12, 0.05, 0, 0.88, -0.18, 4); cc.rotation.x = -0.25;
  C(g, M.blackMetal, 0.04, 0.04, 0.05, 0, 1.43, 0.02, 16);
  return g;
}
function caneChair(f) {
  const g = armchair(f);
  g.scale.setScalar(0.92);
  return g;
}

// ---------- registry ----------
const BUILDERS = {
  tvUnit, sofa, sofaL: sofa, rug, centreTable, armchair, sideTable, plantPalm: plantFiddle, plantSnake, plantPot: plantBush, ac, fan,
  curtains, diningTable, pendants, pooja, art, shoeCabinet, bed, wardrobe, studyDesk, kitchenRun, fridge, sillHerbs, bookshelf,
  washer, utilitySink, wc, vanity, shower, railing, jhoola, caneChair,
};

export function buildFurniture(P, materials, items) {
  M = materials;
  M.led = M.led || new THREE.MeshStandardMaterial({ color: 0xfff2dc, emissive: 0xffc98a, emissiveIntensity: 0 });
  M.cardboard = M.cardboard || new THREE.MeshStandardMaterial({ color: 0xb58d5e, roughness: 0.9 });
  const root = new THREE.Group(); root.name = 'furniture';
  const out = [];
  const centre = new THREE.Vector3(P.centre[0], 0, P.centre[1]);
  const R0 = Math.max(4, Math.hypot(P.bounds[2] - P.bounds[0], P.bounds[3] - P.bounds[1]) / 2);
  for (const f of items) {
    const fn = BUILDERS[f.type];
    if (!fn) continue;
    let g;
    try { g = fn(f, P); } catch (e) { console.warn('furniture failed', f.type, e); continue; }
    if (!g.userData.world) {
      g.position.set(f.x, 0, f.y);
      g.rotation.y = THREE.MathUtils.degToRad(f.rot || 0);
    }
    g.userData.type = f.type;
    g.userData.spec = f;
    if (f.type === 'fan' || f.type === 'ac') g.userData.aboveCut = f.type === 'ac';
    const wp = new THREE.Vector3(); new THREE.Box3().setFromObject(g).getCenter(wp);
    g.userData.delay = Math.min(1, wp.distanceTo(centre) / R0);
    g.userData.centre = wp;
    g.userData.ceilingItem = ['fan', 'pendants'].includes(f.type);
    root.add(g);
    out.push(g);
  }
  return { root, items: out };
}
