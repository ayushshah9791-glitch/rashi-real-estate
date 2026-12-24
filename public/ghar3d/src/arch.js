// Builds the flat's architecture procedurally from plan.json.
// Plan (x, y) -> world (x, z). World y is up. All UVs in world metres.
import * as THREE from 'three';
import { roomAt, insideFlat } from './plancore.js';
import { floorKeyOf, wallKeyOf } from './materials.js';
const insideFootprint = insideFlat;

// ---------- quad builder: merges faces per material, world-metre UVs ----------
export class QuadBuilder {
  constructor() { this.buckets = new Map(); }
  _b(key) {
    if (!this.buckets.has(key)) this.buckets.set(key, { p: [], n: [], uv: [], i: [] });
    return this.buckets.get(key);
  }
  quad(key, a, b, c, d, n, uva, uvb, uvc, uvd) {
    const B = this._b(key), base = B.p.length / 3;
    for (const v of [a, b, c, d]) B.p.push(v[0], v[1], v[2]);
    for (let k = 0; k < 4; k++) B.n.push(n[0], n[1], n[2]);
    for (const u of [uva, uvb, uvc, uvd]) B.uv.push(u[0], u[1]);
    B.i.push(base, base + 1, base + 2, base, base + 2, base + 3);
  }
  // axis-aligned box. mats: {px,nx,py,ny,pz,nz} (material key or null to skip face)
  box(x0, y0, z0, x1, y1, z1, mats) {
    const m = mats;
    if (m.px) this.quad(m.px, [x1, y0, z1], [x1, y0, z0], [x1, y1, z0], [x1, y1, z1], [1, 0, 0], [-z1, y0], [-z0, y0], [-z0, y1], [-z1, y1]);
    if (m.nx) this.quad(m.nx, [x0, y0, z0], [x0, y0, z1], [x0, y1, z1], [x0, y1, z0], [-1, 0, 0], [z0, y0], [z1, y0], [z1, y1], [z0, y1]);
    if (m.py) this.quad(m.py, [x0, y1, z1], [x1, y1, z1], [x1, y1, z0], [x0, y1, z0], [0, 1, 0], [x0, -z1], [x1, -z1], [x1, -z0], [x0, -z0]);
    if (m.ny) this.quad(m.ny, [x0, y0, z0], [x1, y0, z0], [x1, y0, z1], [x0, y0, z1], [0, -1, 0], [x0, z0], [x1, z0], [x1, z1], [x0, z1]);
    if (m.pz) this.quad(m.pz, [x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1], [0, 0, 1], [x0, y0], [x1, y0], [x1, y1], [x0, y1]);
    if (m.nz) this.quad(m.nz, [x1, y0, z0], [x0, y0, z0], [x0, y1, z0], [x1, y1, z0], [0, 0, -1], [-x1, y0], [-x0, y0], [-x0, y1], [-x1, y1]);
  }
  build(M, opts = {}) {
    const g = new THREE.Group();
    for (const [key, B] of this.buckets) {
      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.Float32BufferAttribute(B.p, 3));
      geo.setAttribute('normal', new THREE.Float32BufferAttribute(B.n, 3));
      geo.setAttribute('uv', new THREE.Float32BufferAttribute(B.uv, 2));
      geo.setIndex(B.i);
      const mat = typeof key === 'string' ? M[key] : key;
      const mesh = new THREE.Mesh(geo, mat);
      mesh.castShadow = opts.cast ?? true;
      mesh.receiveShadow = true;
      mesh.name = typeof key === 'string' ? key : 'mat';
      g.add(mesh);
    }
    return g;
  }
}

// ---------- materials per wall side ----------
function sideMaterial(P, w, s, side) {
  const off = w.t / 2 + 0.04;
  const [px, py] = w.horiz ? [s, w.c + side * off] : [w.c + side * off, s];
  for (const a of P.accentWalls || []) {
    if (a.wall === w.id && a.side === side && s >= a.from && s <= a.to) return a.material;
  }
  if (!insideFootprint(P, px, py)) return 'exterior';
  const r = roomAt(P, px, py);
  if (!r) return 'paint';
  if (r.outdoor) return 'exterior';
  return wallKeyOf(r);
}
function floorMatOf(P, w, s, side) {
  const off = w.t / 2 + 0.04;
  const [px, py] = w.horiz ? [s, w.c + side * off] : [w.c + side * off, s];
  if (!insideFootprint(P, px, py)) return null;
  const r = roomAt(P, px, py);
  if (!r || r.outdoor || ['bath', 'duct'].includes(r.type)) return null;
  return floorKeyOf(r);
}

// Add a world-space box for plan rect along a wall piece
function wallBox(Q, w, s0, s1, y0, y1, mats) {
  const h = w.t / 2;
  if (w.horiz) {
    Q.box(s0, y0, w.c - h, s1, y1, w.c + h, { px: mats.end1, nx: mats.end0, py: mats.top, ny: mats.bot, pz: mats.plus, nz: mats.minus });
  } else {
    Q.box(w.c - h, y0, s0, w.c + h, y1, s1, { px: mats.plus, nx: mats.minus, py: mats.top, ny: mats.bot, pz: mats.end1, nz: mats.end0 });
  }
}

export function buildArchitecture(P, M) {
  const H = P.ceiling, CUT = P.cutHeight;
  const root = new THREE.Group(); root.name = 'architecture';
  const walls = [];
  // derived skirting materials share the floor textures (cloned so repeat stays world-scale)
  M.slabTop = M.slab;
  M.frosted = M.frosted || new THREE.MeshPhysicalMaterial({ color: 0xf4f6f4, roughness: 0.6, transparent: true, opacity: 0.7, depthWrite: false });

  // breakpoints for per-room side materials
  const xs = new Set(), ys = new Set();
  for (const r of P.rooms) { xs.add(r.rect[0]); xs.add(r.rect[2]); ys.add(r.rect[1]); ys.add(r.rect[3]); }
  for (const a of P.accentWalls || []) { /* along-axis from/to */ }

  const wallCenter = new THREE.Vector3(P.centre[0], 0, P.centre[1]);
  const R0 = Math.max(4, Math.hypot(P.bounds[2] - P.bounds[0], P.bounds[3] - P.bounds[1]) / 2);
  for (const w of P.walls) {
    const lower = new QuadBuilder(), upper = new QuadBuilder(), extra = new THREE.Group();
    // cut positions along the wall: ends, openings, room boundaries, accent ranges
    const cuts = new Set([w.e0, w.e1]);
    for (const v of (w.horiz ? xs : ys)) if (v > w.e0 + 1e-3 && v < w.e1 - 1e-3) cuts.add(v);
    for (const o of w.openings) { cuts.add(o.from); cuts.add(o.to); }
    for (const a of P.accentWalls || []) if (a.wall === w.id) { cuts.add(Math.max(w.e0, a.from)); cuts.add(Math.min(w.e1, a.to)); }
    const cs = [...cuts].sort((a, b) => a - b);
    for (let i = 0; i < cs.length - 1; i++) {
      const s0 = cs[i], s1 = cs[i + 1];
      if (s1 - s0 < 1e-4) continue;
      const mid = (s0 + s1) / 2;
      const op = w.openings.find(o => mid > o.from && mid < o.to);
      const mPlus = sideMaterial(P, w, mid, +1), mMinus = sideMaterial(P, w, mid, -1);
      const isEnd0 = Math.abs(s0 - w.e0) < 1e-6, isEnd1 = Math.abs(s1 - w.e1) < 1e-6;
      const atOpen0 = w.openings.some(o => Math.abs(o.to - s0) < 1e-6);
      const atOpen1 = w.openings.some(o => Math.abs(o.from - s1) < 1e-6);
      const reveal = w.type === 'external' ? 'paint' : mPlus;
      const end0 = isEnd0 || atOpen0 ? reveal : null;
      const end1 = isEnd1 || atOpen1 ? reveal : null;
      const ranges = [];
      if (!op) {
        ranges.push([0, CUT, 'L', 'cap', null]);
        ranges.push([CUT, H, 'U', 'slabTop', null]);
      } else {
        if (op.sill > 0) ranges.push([0, op.sill, 'L', 'stone', null]);
        if (op.head < CUT) { ranges.push([op.head, CUT, 'L', 'cap', 'paint']); ranges.push([CUT, H, 'U', 'slabTop', null]); }
        else ranges.push([Math.max(op.head, CUT), H, 'U', 'slabTop', 'paint']);
      }
      for (const [y0, y1, layer, top, bot] of ranges) {
        const Q = layer === 'L' ? lower : upper;
        wallBox(Q, w, s0, s1, y0, y1, { plus: mPlus, minus: mMinus, end0, end1, top, bot });
      }
      // skirting
      if (!op || op.sill > 0) {
        for (const side of [-1, 1]) {
          const fm = floorMatOf(P, w, mid, side);
          if (!fm) continue;
          const h = w.t / 2, f = w.c + side * h, f2 = f + side * 0.012;
          const a0 = Math.min(f, f2), a1 = Math.max(f, f2);
          if (w.horiz) lower.box(s0, 0, a0, s1, 0.085, a1, { px: fm, nx: fm, py: fm, pz: side > 0 ? fm : null, nz: side < 0 ? fm : null });
          else lower.box(a0, 0, s0, a1, 0.085, s1, { pz: fm, nz: fm, py: fm, px: side > 0 ? fm : null, nx: side < 0 ? fm : null });
        }
      }
    }
    const g = new THREE.Group(); g.name = 'wall_' + w.id;
    const lowerG = lower.build(M); lowerG.name = 'lower';
    const upperG = upper.build(M); upperG.name = 'upper'; upperG.userData.aboveCut = true;
    g.add(lowerG, upperG, extra);
    // openings: frames, glass, doors, sills
    for (const o of w.openings) buildOpening(P, M, w, o, extra);
    // stagger: distance of wall midpoint from flat centre
    const mid = w.horiz ? new THREE.Vector3((w.s0 + w.s1) / 2, 0, w.c) : new THREE.Vector3(w.c, 0, (w.s0 + w.s1) / 2);
    g.userData.delay = mid.distanceTo(wallCenter) / R0;
    g.userData.wall = w;
    walls.push(g);
    root.add(g);
  }

  // ---------- floors ----------
  const FQ = new QuadBuilder();
  for (const r of P.rooms) {
    const [x0, y0, x1, y1] = r.rect;
    if (r.outdoor) continue;
    const k = floorKeyOf(r);
    FQ.quad(k, [x0, 0, y1], [x1, 0, y1], [x1, 0, y0], [x0, 0, y0], [0, 1, 0], [x0, -y1], [x1, -y1], [x1, -y0], [x0, -y0]);
  }
  // door thresholds (granite strip)
  for (const o of P.openings) {
    if (!['door', 'opening'].includes(o.kind)) continue;
    const w = o.w, h = w.t / 2;
    if (w.horiz) FQ.box(o.from, 0, w.c - h, o.to, 0.006, w.c + h, { py: 'granite', pz: 'granite', nz: 'granite' });
    else FQ.box(w.c - h, 0, o.from, w.c + h, 0.006, o.to, { py: 'granite', px: 'granite', nx: 'granite' });
  }
  const floors = FQ.build(M, { cast: false });
  floors.name = 'floors';
  root.add(floors);

  // ---------- slabs (per room, ledges only on exposed edges so L-shaped plans work) ----------
  const SQ = new QuadBuilder(), CQ = new QuadBuilder();
  const o = 0.2, T0 = -0.3;
  const indoor = P.rooms.filter(r => !r.outdoor);
  for (const r of indoor) {
    const [x0, y0, x1, y1] = r.rect;
    SQ.box(x0, T0, y0, x1, 0, y1, { ny: 'slab' });
    CQ.box(x0, H, y0, x1, H + 0.25, y1, { ny: 'ceiling', py: 'slab' });
    const ex = exposedEdges(P, r, indoor);
    for (const e of ex) {
      const [a, b] = [e.a, e.b];
      let rect;
      if (e.k === 'n') rect = [a, y0 - o, b, y0];
      if (e.k === 's') rect = [a, y1, b, y1 + o];
      if (e.k === 'w') rect = [x0 - o, a, x0, b];
      if (e.k === 'e') rect = [x1, a, x1 + o, b];
      const face = { n: 'nz', s: 'pz', w: 'nx', e: 'px' }[e.k];
      const fm = { py: 'slab', ny: 'slab', [face]: 'slab' };
      const cm = { py: 'slab', ny: 'exterior', [face]: 'exterior' };
      // ends of the ledge strip
      const ends = e.k === 'n' || e.k === 's' ? ['nx', 'px'] : ['nz', 'pz'];
      for (const en of ends) { fm[en] = 'slab'; cm[en] = 'exterior'; }
      SQ.box(rect[0], T0, rect[1], rect[2], 0, rect[3], fm);
      CQ.box(rect[0], H, rect[1], rect[2], H + 0.25, rect[3], cm);
    }
  }
  for (const r of P.rooms.filter(r => r.outdoor)) {
    const [x0, y0, x1, y1] = r.rect;
    SQ.box(x0, T0, y0, x1, -0.03, y1, { px: 'slab', nx: 'slab', pz: 'slab', nz: 'slab', ny: 'slab', py: 'deck' });
  }
  // shafts / ducts are solid
  for (const r of P.rooms.filter(r => r.type === 'duct')) {
    const [x0, y0, x1, y1] = r.clear;
    SQ.box(x0, 0, y0, x1, P.cutHeight, y1, { px: 'exterior', nx: 'exterior', pz: 'exterior', nz: 'exterior', py: 'cap' });
  }
  const floorSlab = SQ.build(M);
  floorSlab.name = 'floorSlab';
  root.add(floorSlab);
  const ceiling = CQ.build(M);
  ceiling.name = 'ceiling';
  ceiling.userData.aboveCut = true;
  root.add(ceiling);

  return { root, walls, floors, ceiling, floorSlab };
}

// edges of an indoor room rect that are not shared with another indoor room
export function exposedEdges(P, r, indoor) {
  const E = 0.012, [x0, y0, x1, y1] = r.rect, out = [];
  const edges = [['n', y0, x0, x1, true], ['s', y1, x0, x1, true], ['w', x0, y0, y1, false], ['e', x1, y0, y1, false]];
  for (const [k, c, lo, hi, horiz] of edges) {
    const cov = [];
    for (const q of indoor) {
      if (q === r) continue;
      const [a0, b0, a1, b1] = q.rect;
      const other = { n: b1, s: b0, w: a1, e: a0 }[k];
      if (Math.abs(other - c) > E) continue;
      const s0 = Math.max(lo, horiz ? a0 : b0), s1 = Math.min(hi, horiz ? a1 : b1);
      if (s1 > s0) cov.push([s0, s1]);
    }
    cov.sort((p, q) => p[0] - q[0]);
    let s = lo;
    for (const [a, b] of cov) { if (a > s + 0.01) out.push({ k, a: s, b: a }); s = Math.max(s, b); }
    if (hi > s + 0.01) out.push({ k, a: s, b: hi });
  }
  return out;
}

// ---------- openings ----------
function placeOnWall(w, s, d, y) { // plan s along wall, d perpendicular offset from centreline
  return w.horiz ? new THREE.Vector3(s, y, w.c + d) : new THREE.Vector3(w.c + d, y, s);
}
function boxMesh(mat, sx, sy, sz) {
  const m = new THREE.Mesh(new THREE.BoxGeometry(sx, sy, sz), mat);
  m.castShadow = true; m.receiveShadow = true;
  return m;
}
// local frame on a wall: X along wall (+s), Y up, Z perpendicular (+side)
function wallFrame(w, s, d = 0) {
  const g = new THREE.Group();
  g.position.copy(placeOnWall(w, s, d, 0));
  // horizontal: local X = +s, local Z = +side.  vertical: local X = -s, local Z = +side (+x world)
  if (!w.horiz) g.rotation.y = Math.PI / 2;
  return g;
}

function buildOpening(P, M, w, o, parent) {
  const t = w.t, h = t / 2;
  const W = o.width, mid = (o.from + o.to) / 2;
  const F = wallFrame(w, mid);
  parent.add(F);
  const add = (mesh, x, y, z) => { mesh.position.set(x, y, z); F.add(mesh); return mesh; };
  const ext = w.type === 'external';
  // exterior is the side outside the footprint; find which side of the wall is outside
  let outSide = 0;
  if (ext) {
    const [ax, ay] = w.horiz ? [mid, w.c + 0.3] : [w.c + 0.3, mid];
    outSide = insideFootprint(P, ax, ay) ? -1 : 1;
  }
  if (o.kind === 'window') {
    const sill = o.sill, head = o.head, Hh = head - sill;
    const fw = 0.055, fd = 0.07;
    const zc = ext ? outSide * (h - 0.07) : 0; // frames sit toward the outer face, deep interior reveal
    const fm = M.alu;
    add(boxMesh(fm, W, fw, fd), 0, sill + fw / 2, zc);
    add(boxMesh(fm, W, fw, fd), 0, head - fw / 2, zc);
    add(boxMesh(fm, fw, Hh, fd), -W / 2 + fw / 2, sill + Hh / 2, zc);
    add(boxMesh(fm, fw, Hh, fd), W / 2 - fw / 2, sill + Hh / 2, zc);
    const panes = o.vent ? 1 : (W > 1.3 ? 3 : 2);
    for (let i = 1; i < panes; i++) add(boxMesh(fm, 0.04, Hh, fd), -W / 2 + (W * i) / panes, sill + Hh / 2, zc);
    if (!o.vent && Hh > 1) add(boxMesh(fm, W, 0.035, fd * 0.8), 0, sill + Hh * 0.72, zc); // transom
    const gl = new THREE.Mesh(new THREE.PlaneGeometry(W - fw, Hh - fw), o.vent ? M.frosted || M.glass : M.glass);
    gl.userData.noAO = true; gl.castShadow = false; gl.receiveShadow = false;
    gl.renderOrder = 2;
    add(gl, 0, sill + Hh / 2, zc);
    // stone sill both sides
    const sl = boxMesh(M.granite, W + 0.06, 0.025, t + 0.07);
    add(sl, 0, sill + 0.0125 - 0.012, 0);
  } else if (o.kind === 'slider') {
    const head = o.head, fw = 0.06, fd = 0.1;
    const zc = outSide * (h - 0.06);
    const fm = M.alu;
    add(boxMesh(fm, W, fw, fd), 0, head - fw / 2, zc);
    add(boxMesh(fm, W, 0.025, fd + 0.02), 0, 0.0125, zc);
    add(boxMesh(fm, fw, head, fd), -W / 2 + fw / 2, head / 2, zc);
    add(boxMesh(fm, fw, head, fd), W / 2 - fw / 2, head / 2, zc);
    // four panels: two fixed outer, two sliding (opened behind the outer ones)
    const pw = (W - 2 * fw) / 4 + 0.03, ph = head - fw - 0.025;
    const panel = (x, z) => {
      const g = new THREE.Group();
      { const _m = boxMesh(fm, pw, 0.05, 0.035); _m.position.set(0, 0.025 + 0.025, 0); g.add(_m); }
      { const _m = boxMesh(fm, pw, 0.05, 0.035); _m.position.set(0, ph - 0.025, 0); g.add(_m); }
      { const _m = boxMesh(fm, 0.045, ph, 0.035); _m.position.set(-pw / 2 + 0.0225, ph / 2 + 0.025, 0); g.add(_m); }
      { const _m = boxMesh(fm, 0.045, ph, 0.035); _m.position.set(pw / 2 - 0.0225, ph / 2 + 0.025, 0); g.add(_m); }
      const gl = new THREE.Mesh(new THREE.PlaneGeometry(pw - 0.09, ph - 0.1), M.glass);
      gl.position.set(0, ph / 2 + 0.025, 0); gl.userData.noAO = true; gl.castShadow = false; gl.renderOrder = 2;
      g.add(gl);
      g.position.set(x, 0, z);
      F.add(g);
      return g;
    };
    const x0 = -W / 2 + fw + pw / 2 - 0.015;
    const pA = panel(x0, zc + 0.025), pD = panel(-x0, zc + 0.025);
    // sliding panels parked behind the fixed ones (open)
    const pB = panel(x0 + pw * 0.08, zc - 0.025), pC = panel(-x0 - pw * 0.08, zc - 0.025);
    F.userData.sliders = [pB, pC];
  } else if (o.kind === 'door' || o.kind === 'opening') {
    const head = o.head;
    const fw = 0.065, fd = t + 0.03;
    const fm = o.style === 'main' ? M.teak : M.frameWood;
    // chaukhat (frame) + architrave
    add(boxMesh(fm, fw, head, fd), -W / 2 + fw / 2, head / 2, 0);
    add(boxMesh(fm, fw, head, fd), W / 2 - fw / 2, head / 2, 0);
    add(boxMesh(fm, W, fw, fd), 0, head - fw / 2, 0);
    for (const sd of [-1, 1]) {
      const z = sd * (fd / 2 + 0.006);
      add(boxMesh(fm, 0.06, head + 0.06, 0.012), -W / 2 - 0.03 + 0.06, (head + 0.06) / 2, z);
      add(boxMesh(fm, 0.06, head + 0.06, 0.012), W / 2 + 0.03 - 0.06, (head + 0.06) / 2, z);
      add(boxMesh(fm, W + 0.06, 0.06, 0.012), 0, head + 0.03 - 0.0, z);
    }
    if (o.kind === 'door') {
      const lw = W - 2 * fw - 0.006, lh = head - fw - 0.012, lt = 0.038;
      const hingeLeft = (o.hinge === 'a') === w.horiz; // hinge on local -X end
      const pivot = new THREE.Group();
      const hx = hingeLeft ? -W / 2 + fw : W / 2 - fw;
      const zs = o.swing * (h - lt / 2 - 0.005);
      pivot.position.set(hx, 0.006, zs);
      const leafMat = o.style === 'main' ? M.teak : o.style === 'bath' ? M.laminateWhite : M.doorWood;
      const leaf = boxMesh(leafMat, lw, lh, lt);
      const dir = hingeLeft ? 1 : -1;
      leaf.position.set(dir * lw / 2, lh / 2, 0);
      pivot.add(leaf);
      if (o.style === 'main') {
        // raised panels + brass hardware
        for (const [py, ph] of [[0.35, 0.55], [1.05, 0.75], [1.75, 0.35]]) for (const sd of [-1, 1]) {
          const pnl = boxMesh(M.walnut, lw * 0.7, ph, 0.012);
          pnl.position.set(dir * lw / 2, py + ph / 2, sd * (lt / 2 + 0.004)); pivot.add(pnl);
        }
        for (const sd of [-1, 1]) {
          const hd = boxMesh(M.brass, 0.03, 0.35, 0.03); hd.position.set(dir * (lw - 0.09), 1.05, sd * (lt / 2 + 0.035)); pivot.add(hd);
        }
      } else {
        for (const sd of [-1, 1]) {
          const lever = boxMesh(M.steel, 0.13, 0.018, 0.018); lever.position.set(dir * (lw - 0.13), 1.02, sd * (lt / 2 + 0.04)); pivot.add(lever);
          const rose = new THREE.Mesh(new THREE.CylinderGeometry(0.026, 0.026, 0.012, 20), M.steel); rose.rotation.x = Math.PI / 2; rose.position.set(dir * (lw - 0.07), 1.02, sd * (lt / 2 + 0.006)); pivot.add(rose);
        }
      }
      // rotate open toward the swing side
      const ang = THREE.MathUtils.degToRad(o.open || 0);
      // local leaf direction is +X*dir; rotating by +a about Y sends +X toward -Z
      pivot.rotation.y = (o.swing * dir > 0 ? -1 : 1) * ang;
      F.add(pivot);
      F.userData.door = pivot;
    }
  }
}
