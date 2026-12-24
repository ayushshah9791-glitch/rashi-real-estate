// Auto furniture layout. Pure 2D (no three.js). For every room it places furniture by room type,
// keeps clearances (door swings, walkways, bed sides, kitchen work zone) and silently SKIPS any item that
// does not fit. Output items use the builder format in furniture.js: { type, x, y, rot, ...params, fp, room }.
//
// Wall items: (x, y) is the point on the wall face, the item's back sits on the wall and it faces into the room.
// rot (degrees): side n (wall at top of room) = 0, s = 180, w = 90, e = -90.
import { rInter, rInside, roomArea } from './plancore.js';

const EPS = 0.012;
const SIDES = ['n', 's', 'w', 'e'];
const OPP = { n: 's', s: 'n', w: 'e', e: 'w' };
const ADJ = { n: ['w', 'e'], s: ['w', 'e'], w: ['n', 's'], e: ['n', 's'] };

// ---------- room geometry ----------
function sidesOf(P, r) {
  const [cx0, cy0, cx1, cy1] = r.clear, [rx0, ry0, rx1, ry1] = r.rect;
  const S = {
    n: { key: 'n', horiz: true, line: cy0, wallC: ry0, lo: cx0, hi: cx1, inward: 1, rot: 0, sgn: 1, wallSide: 1 },
    s: { key: 's', horiz: true, line: cy1, wallC: ry1, lo: cx0, hi: cx1, inward: -1, rot: 180, sgn: -1, wallSide: -1 },
    w: { key: 'w', horiz: false, line: cx0, wallC: rx0, lo: cy0, hi: cy1, inward: 1, rot: 90, sgn: -1, wallSide: 1 },
    e: { key: 'e', horiz: false, line: cx1, wallC: rx1, lo: cy0, hi: cy1, inward: -1, rot: -90, sgn: 1, wallSide: -1 },
  };
  for (const k of SIDES) {
    const sd = S[k];
    sd.walls = P.walls.filter(w => w.horiz === sd.horiz && Math.abs(w.c - sd.wallC) < EPS && Math.min(w.e1, sd.hi) - Math.max(w.e0, sd.lo) > 0.02);
    sd.cover = sd.walls.map(w => [Math.max(w.e0, sd.lo), Math.min(w.e1, sd.hi), w]).sort((a, b) => a[0] - b[0]);
    sd.openings = [];
    for (const w of sd.walls) for (const o of w.openings) if (o.to > sd.lo - 0.01 && o.from < sd.hi + 0.01) sd.openings.push(o);
    sd.len = sd.hi - sd.lo;
  }
  return S;
}
// plan point from (side, along, depth-from-face)
function pt(sd, s, d) { return sd.horiz ? [s, sd.line + sd.inward * d] : [sd.line + sd.inward * d, s]; }
function rectAlong(sd, a, b, d0, d1) {
  const [p0, p1] = [pt(sd, a, d0), pt(sd, b, d1)];
  return [Math.min(p0[0], p1[0]), Math.min(p0[1], p1[1]), Math.max(p0[0], p1[0]), Math.max(p0[1], p1[1])];
}
function covered(sd, a, b) {
  let s = a;
  for (const [c0, c1] of sd.cover) { if (c0 > s + 0.005) break; s = Math.max(s, c1); if (s >= b - 0.005) return true; }
  return s >= b - 0.005;
}
// is the wall solid along [a,b] for an item occupying heights [ya, yb]?
function solid(sd, a, b, ya = 0, yb = 2.2) {
  if (!covered(sd, a, b)) return false;
  for (const o of sd.openings) if (o.from < b - 0.005 && o.to > a + 0.005 && o.sill < yb && o.head > ya) return false;
  return true;
}
function wallIdAt(sd, s) { const c = sd.cover.find(([c0, c1]) => s >= c0 - 0.01 && s <= c1 + 0.01); return c ? c[2].id : null; }

// ---------- context ----------
function makeCtx(P, r) {
  const S = sidesOf(P, r);
  const ctx = { P, r, S, solids: [], clears: [], zones: [], wallUse: [], items: [], skipped: [], placed: [] };
  // door / opening clearance zones inside this room
  for (const k of SIDES) {
    const sd = S[k];
    for (const o of sd.openings) {
      if (o.kind === 'window') continue;
      let depth = o.kind === 'door' ? Math.max(0.85, o.width + 0.08) : o.kind === 'slider' ? 0.6 : 0.8;
      if (r.outdoor) depth = 0.5;
      ctx.zones.push(rectAlong(sd, o.from - 0.06, o.to + 0.06, -0.2, depth));
    }
    // open edges (no wall): keep a thin walkway strip
    let s = sd.lo;
    const gaps = [];
    for (const [c0, c1] of sd.cover) { if (c0 > s + 0.05) gaps.push([s, c0]); s = Math.max(s, c1); }
    if (sd.hi > s + 0.05) gaps.push([s, sd.hi]);
    sd.gaps = gaps;
    for (const [a, b] of gaps) ctx.zones.push(rectAlong(sd, a, b, -0.2, r.outdoor ? 0.05 : 0.35));
  }
  return ctx;
}
const hitsAny = (rect, list, e = 0.003) => list.some(x => rInter(rect, x.rect || x, e));
function fits(ctx, foot, clears = [], group = null, opts = {}) {
  if (!rInside(foot, ctx.r.clear)) return false;
  if (hitsAny(foot, ctx.solids)) return false;
  if (!opts.ignoreZones && hitsAny(foot, ctx.zones)) return false;
  if (ctx.clears.some(c => c.group !== group && rInter(foot, c.rect, 0.003))) return false;
  for (const c of clears) {
    if (!opts.clearOut && !rInside(c, ctx.r.clear, 0.02)) return false;
    if (ctx.solids.some(sx => sx.group !== group && rInter(c, sx.rect, 0.003))) return false;
  }
  return true;
}
function commit(ctx, item, foot, clears = [], group = null, wallUse = null, solidFoot = true) {
  if (solidFoot && foot) ctx.solids.push({ rect: foot, group });
  for (const c of clears) ctx.clears.push({ rect: c, group });
  if (wallUse) ctx.wallUse.push(wallUse);
  item.fp = foot; item.room = ctx.r.id;
  ctx.items.push(item);
  ctx.placed.push(item.type);
  return item;
}
const wallFree = (ctx, sd, a, b, ya, yb) => !ctx.wallUse.some(u => u.side === sd.key && u.a < b - 0.01 && u.b > a + 0.01 && u.ya < yb && u.yb > ya);
function skip(ctx, what) { ctx.skipped.push(what); return null; }
const KEYS = ['solids', 'clears', 'zones', 'wallUse', 'items', 'skipped', 'placed', 'accent'];
const snap = ctx => Object.fromEntries(KEYS.map(k => [k, ctx[k].length]));
const restore = (ctx, s) => { for (const k of KEYS) ctx[k].length = s[k]; };

// candidate along positions for an item of width w on a side
function alongCands(sd, w, step = 0.05) {
  const out = [];
  const a = sd.lo + w / 2, b = sd.hi - w / 2;
  if (b < a - 1e-6) return out;
  for (let s = a; s <= b + 1e-6; s += step) out.push(s);
  out.push(b, (sd.lo + sd.hi) / 2);
  return out.filter(s => s >= a - 1e-6 && s <= b + 1e-6);
}

// generic wall-backed placement. spec: { w, d, ya, yb, clears(sd,s)->[rects], score(sd,s)->num, sides, group, needWall, floor }
function placeWall(ctx, spec) {
  let best = null;
  for (const k of spec.sides || SIDES) {
    const sd = ctx.S[k];
    for (const s of alongCands(sd, spec.w, spec.step || 0.05)) {
      const a = s - spec.w / 2, b = s + spec.w / 2;
      if (spec.needWall !== false && !solid(sd, a, b, spec.ya ?? 0, spec.yb ?? 1)) continue;
      if (!wallFree(ctx, sd, a, b, spec.ya ?? 0, spec.yb ?? 1)) continue;
      const foot = spec.floor === false ? null : rectAlong(sd, a, b, 0, spec.d);
      const clears = spec.clears ? spec.clears(sd, s) : [];
      if (foot && !fits(ctx, foot, clears, spec.group, spec)) continue;
      if (!foot && spec.floor === false && spec.avoidFloor) {
        const probe = rectAlong(sd, a, b, 0, spec.d);
        if (hitsAny(probe, ctx.solids)) continue;
      }
      const sc = spec.score ? spec.score(sd, s) : 0;
      if (!best || sc > best.sc) best = { sd, s, a, b, foot, clears, sc };
    }
  }
  return best;
}
function wallItem(ctx, best, item, spec) {
  const [x, y] = pt(best.sd, best.s, 0);
  Object.assign(item, { x, y, rot: best.sd.rot, side: best.sd.key, along: best.s });
  return commit(ctx, item, best.foot, best.clears, spec.group, { side: best.sd.key, a: best.a, b: best.b, ya: spec.ya ?? 0, yb: spec.yb ?? 1 }, spec.floor !== false);
}
function place(ctx, item, spec) {
  const best = placeWall(ctx, spec);
  if (!best) return skip(ctx, item.type);
  return wallItem(ctx, best, item, spec);
}
// try several spec variants in order (e.g. big -> small), first that fits wins
function placeFirst(ctx, variants) {
  for (const [item, spec] of variants) {
    const best = placeWall(ctx, spec);
    if (best) return wallItem(ctx, best, item, spec);
  }
  return skip(ctx, variants[0][0].type);
}

// helpers on doors / windows
function doorsOf(ctx) { const out = []; for (const k of SIDES) for (const o of ctx.S[k].openings) if (o.kind !== 'window') out.push({ o, sd: ctx.S[k], c: pt(ctx.S[k], (o.from + o.to) / 2, 0) }); return out; }
function windowsOf(ctx) { const out = []; for (const k of SIDES) for (const o of ctx.S[k].openings) if ((o.kind === 'window' && !o.vent) || o.kind === 'slider') out.push({ o, sd: ctx.S[k] }); return out; }
const dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);
function farFromDoors(ctx, p) { const ds = doorsOf(ctx); return ds.length ? Math.min(...ds.map(d => dist(d.c, p))) : 3; }
function sideHasWindow(sd) { return sd.openings.some(o => o.kind === 'window' || o.kind === 'slider'); }
function sideHasDoor(sd) { return sd.openings.some(o => o.kind !== 'window'); }
function centreOf(r) { const [a, b, c, d] = r.clear; return [(a + c) / 2, (b + d) / 2]; }
function dims(r) { const [a, b, c, d] = r.clear; return [c - a, d - b]; }

// ---------- shared extras ----------
function curtainsFor(ctx) {
  for (const { o, sd } of windowsOf(ctx)) {
    if (ctx.r.outdoor) continue;
    const side = sd.wallSide; // room side of the wall
    let left = o.from - sd.lo, right = sd.hi - o.to;
    for (const p of sd.openings) { if (p === o) continue; if (p.to <= o.from) left = Math.min(left, o.from - p.to); if (p.from >= o.to) right = Math.min(right, p.from - o.to); }
    const want = Math.max(0.3, Math.min(0.7, o.width * 0.26));
    const dl = Math.max(0.12, Math.min(want, left - 0.16)), dr = Math.max(0.12, Math.min(want, right - 0.16));
    const rod = Math.min(o.head + 0.22, ctx.P.H - 0.12);
    ctx.items.push({ type: 'curtains', opening: o.id, rod, drape: [dl, dr], side, room: ctx.r.id });
  }
}
function fanFor(ctx) {
  const [w, d] = dims(ctx.r);
  if (w * d < 6 || Math.min(w, d) < 2.2) return;
  const [cx, cy] = centreOf(ctx.r);
  ctx.items.push({ type: 'fan', x: cx, y: cy, rot: 0, room: ctx.r.id, h: ctx.P.H });
}
function acFor(ctx, prefer = []) {
  const best = placeWall(ctx, { w: 1.0, d: 0.25, ya: 2.15, yb: 2.6, floor: false, sides: [...prefer, ...SIDES.filter(s => !prefer.includes(s))], score: (sd, s) => (prefer.includes(sd.key) ? 2 : 0) - Math.abs(s - (sd.lo + sd.hi) / 2) * 0.2 + (sideHasWindow(sd) ? -1 : 0) });
  if (!best || ctx.P.H < 2.75) return;
  const [x, y] = pt(best.sd, best.s, 0);
  ctx.items.push({ type: 'ac', x, y, rot: best.sd.rot, z: Math.min(2.22, ctx.P.H - 0.45), room: ctx.r.id });
  ctx.wallUse.push({ side: best.sd.key, a: best.a, b: best.b, ya: 2.1, yb: 2.6 });
}
function artFor(ctx, sd, s, w, h, z, kind) {
  const a = s - w / 2, b = s + w / 2;
  if (a < sd.lo + 0.1 || b > sd.hi - 0.1) return false;
  if (!solid(sd, a, b, z - h / 2, z + h / 2) || !wallFree(ctx, sd, a, b, z - h / 2, z + h / 2)) return false;
  const [x, y] = pt(sd, s, 0);
  ctx.items.push({ type: 'art', x, y, rot: sd.rot, z, w, h, art: kind, room: ctx.r.id });
  ctx.wallUse.push({ side: sd.key, a, b, ya: z - h / 2, yb: z + h / 2 });
  return true;
}
function artAnywhere(ctx, kind, w = 0.8, h = 0.6, z = 1.55) {
  const best = placeWall(ctx, { w, d: 0.05, ya: z - h / 2, yb: z + h / 2, floor: false, avoidFloor: false, score: (sd, s) => -Math.abs(s - (sd.lo + sd.hi) / 2) * 0.3 + sd.len * 0.1 + (ctx.solids.some(x => rInter(rectAlong(sd, s - w / 2, s + w / 2, 0, 0.5), x.rect)) ? -0.5 : 0) });
  if (!best) return false;
  return artFor(ctx, best.sd, best.s, w, h, z, kind);
}
function plantsFor(ctx, n = 2, kinds = ['plantPalm', 'plantPot', 'plantSnake']) {
  const [x0, y0, x1, y1] = ctx.r.clear;
  let k = 0;
  const corners = [[x0, y0], [x1, y0], [x0, y1], [x1, y1]].sort((a, b) => farFromDoors(ctx, b) - farFromDoors(ctx, a));
  for (const [ccx, ccy] of corners) {
    if (k >= n) break;
    const type = kinds[k % kinds.length];
    const ins = type === 'plantPalm' ? 0.45 : type === 'plantSnake' ? 0.42 : 0.32, hr = type === 'plantPalm' ? 0.4 : type === 'plantSnake' ? 0.36 : 0.26;
    const x = ccx + (ccx === x0 ? ins : -ins), y = ccy + (ccy === y0 ? ins : -ins);
    const foot = [x - hr, y - hr, x + hr, y + hr];
    if (!fits(ctx, foot)) continue;
    commit(ctx, { type, x, y, rot: (x * 37 + y * 11) % 360, h: type === 'plantPalm' ? 1.5 : undefined, big: type === 'plantPot' }, foot, [], null);
    k++;
  }
}

// ---------- room types ----------
function living(ctx, opts = {}) {
  const { r } = ctx;
  let best = null;
  const sofaVariants = [{ w: 2.7, d: 0.92, chaise: 0.95 }, { w: 2.4, d: 0.92, chaise: 0.9 }, { w: 2.1, d: 0.9, chaise: 0 }, { w: 1.65, d: 0.88, chaise: 0 }];
  for (const tvK of SIDES) {
    const tsd = ctx.S[tvK], osd = ctx.S[OPP[tvK]];
    const depth = Math.abs(osd.line - tsd.line);
    for (const tvW of [2.4, 2.0, 1.6]) {
      for (const s of alongCands(tsd, tvW, 0.1)) {
        const a = s - tvW / 2, b = s + tvW / 2;
        if (!solid(tsd, a, b, 0, 2.4)) continue;
        const tvFoot = rectAlong(tsd, a, b, 0, 0.46);
        if (!fits(ctx, tvFoot, [], 'liv')) continue;
        for (const sv of sofaVariants) {
          for (const shift of [0, -0.2, 0.2, -0.4, 0.4, -0.7, 0.7, -1.0, 1.0]) {
            const ss = s + shift;
            const sa = ss - sv.w / 2, sb = ss + sv.w / 2;
            if (sa < tsd.lo - 0.001 || sb > tsd.hi + 0.001) continue;
            // sofa depth position: back against the opposite wall, or floating at a comfortable distance
            const options = [];
            const gapWall = depth - 0.46 - sv.d;
            if (gapWall >= 1.3 && gapWall <= 3.7 && solid(osd, Math.max(osd.lo, sa), Math.min(osd.hi, sb), 0, 0.95)) options.push({ back: depth, gap: gapWall, wall: true });
            const gapFloat = Math.min(3.0, depth - 0.46 - sv.d - 0.7);
            if (gapFloat >= 1.4) options.push({ back: 0.46 + gapFloat + sv.d, gap: gapFloat, wall: false });
            for (const op of options) {
              const ch = sv.chaise && op.gap - sv.chaise >= 1.05 ? sv.chaise : 0;
              const sofaFoot = rectAlong(tsd, sa, sb, op.back - sv.d, op.back);
              // chaise is on the end that is farther from the room's doors
              const endA = pt(tsd, sa + 0.4, op.back - sv.d), endB = pt(tsd, sb - 0.4, op.back - sv.d);
              const chaiseAtB = farFromDoors(ctx, endB) >= farFromDoors(ctx, endA);
              const chFoot = ch ? (chaiseAtB ? rectAlong(tsd, sb - sv.d, sb, op.back - sv.d - ch, op.back - sv.d) : rectAlong(tsd, sa, sa + sv.d, op.back - sv.d - ch, op.back - sv.d)) : null;
              const clears = [rectAlong(tsd, a, b, 0.46, 0.46 + 0.5)];
              if (!op.wall) clears.push(rectAlong(tsd, sa, sb, op.back, op.back + 0.6));
              if (!fits(ctx, sofaFoot, clears, 'liv', { clearOut: true })) continue;
              if (chFoot && !fits(ctx, chFoot, [], 'liv')) continue;
              let sc = tvW * 0.6 + sv.w * 0.9 + (ch ? 0.6 : 0) - Math.abs(op.gap - 2.6) * 0.8 - Math.abs(shift) * 0.6;
              sc += sideHasWindow(tsd) ? -0.4 : 0.6;
              sc += op.wall ? 1.2 : 0;
              sc += tsd.walls.some(w => w.type === 'internal') ? 0.4 : 0;
              sc -= Math.abs(s - (tsd.lo + tsd.hi) / 2) * 0.15;
              if (!best || sc > best.sc) best = { sc, tsd, s, tvW, a, b, tvFoot, sv, ss, sa, sb, op, ch, chaiseAtB, sofaFoot, chFoot, clears };
            }
          }
        }
      }
    }
  }
  if (!best) {
    // compact hall: no TV/sofa pair fits, so place each on its own free wall
    const sofaB = placeFirst(ctx, [2.1, 1.65].map(w => [{ type: 'sofa', w, d: 0.88, chaise: 0 }, { w, d: 0.88, ya: 0, yb: 0.95, group: 'liv', clears: (sd, s) => [rectAlong(sd, s - w / 2, s + w / 2, 0.88, 1.6)], score: (sd, s) => w - Math.abs(s - (sd.lo + sd.hi) / 2) * 0.3 }]));
    if (sofaB) {
      // builder origin is the back face centre (wall items share that convention)
      const sd = ctx.S[sofaB.side];
      const foot = rectAlong(sd, sofaB.along - 0.5, sofaB.along + 0.5, 1.03, 1.58);
      if (fits(ctx, foot, [], 'liv')) { const [cx, cy] = pt(sd, sofaB.along, 1.3); commit(ctx, { type: 'centreTable', x: cx, y: cy, rot: sd.rot }, foot, [], 'liv'); }
      placeFirst(ctx, [2.0, 1.6].map(w => [{ type: 'tvUnit', w, h: Math.min(2.3, ctx.P.H - 0.5) }, { w, d: 0.46, ya: 0, yb: 2.45, group: 'liv', sides: [OPP[sd.key], ...ADJ[sd.key]], clears: (sd2, s) => [rectAlong(sd2, s - w / 2, s + w / 2, 0.46, 1.2)], score: (sd2, s) => (sd2.key === OPP[sd.key] ? 2 : 0) - Math.abs(s - sofaB.along) * 0.4 }]));
    } else skip(ctx, 'sofa');
  }
  else {
    const B = best, tsd = B.tsd;
    const [tx, ty] = pt(tsd, B.s, 0);
    commit(ctx, { type: 'tvUnit', x: tx, y: ty, rot: tsd.rot, w: B.tvW, h: Math.min(2.3, ctx.P.H - 0.5) }, B.tvFoot, [B.clears[0]], 'liv', { side: tsd.key, a: B.a, b: B.b, ya: 0, yb: 2.45 });
    ctx.accent.push({ sd: tsd, a: B.a - 0.35, b: B.b + 0.35 });
    // sofa: builder origin = back face centre, faces +Z (toward the TV)
    const [sx, sy] = pt(tsd, B.ss, B.op.back);
    const sofaRot = ctx.S[OPP[tsd.key]].rot;
    // chaise is drawn on the builder's local +X end; local +X runs along -sgn of the TV side (sofa faces the other way)
    const localPlusIsB = (-tsd.sgn) > 0;
    const sofa = commit(ctx, { type: 'sofa', x: sx, y: sy, rot: sofaRot, w: B.sv.w, d: B.sv.d, chaise: B.ch, mirror: B.ch ? (localPlusIsB !== B.chaiseAtB) : false }, B.sofaFoot, B.clears.slice(1), 'liv');
    if (B.chFoot) ctx.solids.push({ rect: B.chFoot, group: 'liv' });
    if (B.op.wall) artFor(ctx, ctx.S[OPP[tsd.key]], B.ss, Math.min(1.2, B.sv.w * 0.45), 0.7, 1.62, 'abstract');
    // centre table halfway between sofa front and TV
    const front = B.op.back - B.sv.d, mid = (0.46 + front) / 2;
    const ctS = B.ch ? B.ss + (B.chaiseAtB ? -0.25 : 0.25) : B.ss;
    if (front - 0.46 >= 1.5) {
      const foot = rectAlong(tsd, ctS - 0.53, ctS + 0.53, mid - 0.3, mid + 0.3);
      if (fits(ctx, foot, [], 'liv', { ignoreZones: false })) {
        const [cx, cy] = pt(tsd, ctS, mid);
        commit(ctx, { type: 'centreTable', x: cx, y: cy, rot: tsd.rot }, foot, [], 'liv');
      }
    }
    // rug under the seating
    {
      const ra = B.ss - Math.min(B.sv.w * 0.5, 1.3), rb = B.ss + Math.min(B.sv.w * 0.5, 1.3);
      const d0 = 0.46 + 0.35, d1 = front + 0.25;
      if (d1 - d0 > 1.0) {
        const foot = rectAlong(tsd, ra, rb, d0, d1);
        const [cx, cy] = [(foot[0] + foot[2]) / 2, (foot[1] + foot[3]) / 2];
        ctx.items.push({ type: 'rug', x: cx, y: cy, rot: 0, w: foot[2] - foot[0], d: foot[3] - foot[1], pattern: 'dhurrie', room: r.id, fp: foot });
      }
    }
    // armchair on the open end (no chaise), angled toward the table
    {
      const endSign = B.ch ? (B.chaiseAtB ? -1 : 1) : 1;
      for (const es of B.ch ? [endSign] : [1, -1]) {
        const as = B.ss + es * (B.sv.w / 2 + 0.6), ad = mid + 0.1;
        const foot = rectAlong(tsd, as - 0.42, as + 0.42, ad - 0.42, ad + 0.42);
        if (!fits(ctx, foot, [], 'liv')) continue;
        const [ax, ay] = pt(tsd, as, ad), [cx, cy] = pt(tsd, B.ss, mid);
        const rot = Math.atan2(cx - ax, cy - ay) * 180 / Math.PI; // local +Z toward the table
        commit(ctx, { type: 'armchair', x: ax, y: ay, rot }, foot, [], 'liv');
        break;
      }
    }
    // side table at a free sofa end
    for (const es of [1, -1]) {
      if (B.ch && ((es > 0) === B.chaiseAtB)) continue;
      const ts = B.ss + es * (B.sv.w / 2 + 0.3), td = B.op.back - 0.3;
      const foot = rectAlong(tsd, ts - 0.26, ts + 0.26, td - 0.26, td + 0.26);
      if (!fits(ctx, foot, [], 'liv')) continue;
      const [x, y] = pt(tsd, ts, td);
      commit(ctx, { type: 'sideTable', x, y, rot: 0 }, foot, [], 'liv');
      break;
    }
  }
  if (opts.withDining) dining(ctx, { inLiving: true });
  plantsFor(ctx, 2);
  acFor(ctx, best ? ADJ[best.tsd.key] : []);
  if (!opts.withDining) fanFor(ctx);
  curtainsFor(ctx);
}

function dining(ctx, opts = {}) {
  const { r } = ctx;
  const [W, D] = dims(r);
  const along = W >= D ? 'x' : 'y';
  const variants = [{ seats: 6, L: 1.8, T: 0.95 }, { seats: 4, L: 1.2, T: 0.8 }];
  const [x0, y0, x1, y1] = r.clear;
  const [cx0, cy0] = centreOf(r);
  let done = false;
  for (const v of variants) {
    const fl = v.L + 0.1, fd = v.T + 2 * 0.56; // with chairs pulled in
    let best = null;
    for (const ax of along === 'x' ? ['x', 'y'] : ['y', 'x']) {
      const hw = (ax === 'x' ? fl : fd) / 2, hd = (ax === 'x' ? fd : fl) / 2;
      for (let x = x0 + hw; x <= x1 - hw + 1e-6; x += 0.05) for (let y = y0 + hd; y <= y1 - hd + 1e-6; y += 0.05) {
        const foot = [x - hw, y - hd, x + hw, y + hd];
        const clear = [foot[0] - 0.25, foot[1] - 0.25, foot[2] + 0.25, foot[3] + 0.25];
        if (!fits(ctx, foot, [clear], 'din', { clearOut: true })) continue;
        const sc = -Math.hypot(x - cx0, y - cy0) - (ax !== along ? 0.5 : 0);
        if (!best || sc > best.sc) best = { sc, x, y, ax, foot, clear };
      }
    }
    if (best) {
      const rot = best.ax === 'x' ? 0 : 90;
      commit(ctx, { type: 'diningTable', x: best.x, y: best.y, rot, seats: v.seats, L: v.L, T: v.T }, best.foot, [best.clear], 'din');
      ctx.items.push({ type: 'pendants', x: best.x, y: best.y, rot, count: v.seats === 6 ? 3 : 2, drop: Math.max(0.9, ctx.P.H - 1.85), h: ctx.P.H, room: r.id });
      done = true;
      break;
    }
  }
  if (!done) skip(ctx, 'diningTable');
  if (opts.inLiving) return;
  if (!ctx.P.rooms.some(x => x.type === 'pooja')) {
    // a wall-mounted pooja unit is a common Indian touch in the dining space
    place(ctx, { type: 'pooja' }, { w: 0.84, d: 0.42, ya: 0.75, yb: 2.45, floor: false, avoidFloor: true, score: (sd, s) => -Math.abs(s - (sd.lo + sd.hi) / 2) * 0.2 + (sideHasWindow(sd) ? -1 : 0) });
  }
  artAnywhere(ctx, 'madhubani', 0.75, 0.95, 1.55);
  plantsFor(ctx, 1, ['plantPot']);
  if (!done) fanFor(ctx);
  curtainsFor(ctx);
}

function kitchen(ctx) {
  const { r } = ctx;
  const D = 0.6, top = 0.87;
  const runsOn = (k, minLen) => {
    const sd = ctx.S[k], out = [];
    let cur = null;
    for (let s = sd.lo; s < sd.hi - 0.01; s += 0.05) {
      const s1 = Math.min(sd.hi, s + 0.05);
      const ok = solid(sd, s, s1, 0, top + 0.02) && fits(ctx, rectAlong(sd, s, s1, 0, D), [], 'kit');
      if (ok) { if (!cur) cur = [s, s1]; else cur[1] = s1; } else if (cur) { out.push(cur); cur = null; }
    }
    if (cur) out.push(cur);
    return out.filter(([a, b]) => b - a >= minLen).map(([a, b]) => ({ sd, a, b, len: b - a }));
  };
  const all = SIDES.flatMap(k => runsOn(k, 1.2)).sort((p, q) => q.len - p.len);
  if (!all.length) { skip(ctx, 'kitchenRun'); return; }
  const prim = all[0];
  const runs = [prim];
  const addRun = (run) => {
    const clear = rectAlong(run.sd, run.a, run.b, D, D + 0.9);
    commit(ctx, { type: '_run', run }, rectAlong(run.sd, run.a, run.b, 0, D), [clear], 'kit', { side: run.sd.key, a: run.a, b: run.b, ya: 0, yb: top }, true);
    ctx.items.pop(); ctx.placed.pop();
  };
  addRun(prim);
  // second run: an L on an adjacent wall, else a parallel run opposite
  let sec = null;
  for (const k of ADJ[prim.sd.key]) for (const run of runsOn(k, 0.9)) if (!sec || run.len > sec.len) sec = run;
  if (!sec) for (const run of runsOn(OPP[prim.sd.key], 1.0)) if (!sec || run.len > sec.len) sec = run;
  if (sec) { runs.push(sec); addRun(sec); }
  // fridge: a free wall spot, else carve the far end of the main run
  let fridge = placeWall(ctx, { w: 0.76, d: 0.72, ya: 0, yb: 1.85, group: 'fr', clears: (sd, s) => [rectAlong(sd, s - 0.38, s + 0.38, 0.72, 1.45)], score: (sd, s) => -Math.abs(s - (sd.lo + sd.hi) / 2) * 0.1 - (sd.key === prim.sd.key ? 0 : 0.3) });
  if (!fridge && prim.len >= 2.5) {
    // carve 0.78 m off the end of the main run that is farther from the second run
    const secEndNearA = sec ? (Math.abs(pt(sec.sd, (sec.a + sec.b) / 2, 0)[prim.sd.horiz ? 0 : 1] - prim.a) < Math.abs(pt(sec.sd, (sec.a + sec.b) / 2, 0)[prim.sd.horiz ? 0 : 1] - prim.b)) : false;
    const atB = sec ? secEndNearA : true;
    const fs = atB ? prim.b - 0.38 : prim.a + 0.38;
    if (atB) prim.b -= 0.78; else prim.a += 0.78;
    prim.len = prim.b - prim.a;
    const [x, y] = pt(prim.sd, fs, 0);
    ctx.items.push({ type: 'fridge', x, y, rot: prim.sd.rot, room: r.id, fp: rectAlong(prim.sd, fs - 0.38, fs + 0.38, 0, 0.72) });
    ctx.placed.push('fridge');
  } else if (fridge) {
    wallItem(ctx, fridge, { type: 'fridge' }, { w: 0.76, ya: 0, yb: 1.85, group: 'fr' });
  } else skip(ctx, 'fridge');
  // hob under a solid wall (room for the chimney) on any run, main run preferred; sink under a window if possible
  let hobRun = prim, hobAt = null;
  for (const run of runs) {
    for (let s = run.a + 0.45; s <= run.b - 0.45 + 1e-6; s += 0.05) {
      const ok = solid(run.sd, s - 0.45, s + 0.45, 1.4, 2.3);
      const sc = (ok ? 3 : 0) + (run === prim ? 0.5 : 0) - Math.abs(s - (run.a + run.b) / 2) * 0.4;
      if (!hobAt || sc > hobAt.sc) { hobAt = { s, chimney: ok, sc }; hobRun = run; }
    }
  }
  let sinkRun = null, sinkS = null;
  for (const run of runs) for (const o of run.sd.openings) {
    if (o.kind !== 'window') continue;
    const c = Math.max(run.a + 0.3, Math.min(run.b - 0.3, (o.from + o.to) / 2));
    if (c < o.from - 0.2 || c > o.to + 0.2) continue;
    if (run === hobRun && hobAt && Math.abs(c - hobAt.s) < 0.85) continue;
    sinkRun = run; sinkS = c; break;
  }
  if (!sinkRun) {
    const other = runs.find(r2 => r2 !== hobRun && r2.len >= 0.9);
    if (other) { sinkRun = other; sinkS = (other.a + other.b) / 2; }
    else if (hobAt) {
      const far = hobAt.s - hobRun.a > hobRun.b - hobAt.s ? hobRun.a + 0.35 : hobRun.b - 0.35;
      if (Math.abs(far - hobAt.s) >= 0.8) { sinkRun = hobRun; sinkS = far; }
    }
  }
  for (const run of runs) {
    const c = (run.a + run.b) / 2, sg = run.sd.sgn;
    const loc = s => (s - c) * sg;
    // upper cabinets where the wall is solid between 1.45 and 2.25 m
    const uppers = [];
    let cur = null;
    for (let s = run.a; s < run.b - 0.01; s += 0.05) {
      const s1 = Math.min(run.b, s + 0.05);
      const nearHob = run === hobRun && hobAt && hobAt.chimney && s1 > hobAt.s - 0.46 && s < hobAt.s + 0.46;
      const ok = !nearHob && solid(run.sd, s, s1, 1.45, Math.min(2.25, ctx.P.H - 0.2));
      if (ok) { if (!cur) cur = [s, s1]; else cur[1] = s1; } else if (cur) { uppers.push(cur); cur = null; }
    }
    if (cur) uppers.push(cur);
    const up = uppers.filter(([a, b]) => b - a >= 0.3).map(([a, b]) => { const p = [loc(a), loc(b)]; return [Math.min(...p), Math.max(...p)]; });
    // backsplash only where the wall is solid just above the counter
    const splash = [];
    cur = null;
    for (let s = run.a; s < run.b - 0.01; s += 0.05) {
      const s1 = Math.min(run.b, s + 0.05);
      const ok = solid(run.sd, s, s1, top, top + 0.58);
      if (ok) { if (!cur) cur = [s, s1]; else cur[1] = s1; } else if (cur) { splash.push(cur); cur = null; }
    }
    if (cur) splash.push(cur);
    const sp = splash.filter(([a, b]) => b - a >= 0.1).map(([a, b]) => { const p = [loc(a), loc(b)]; return [Math.min(...p), Math.max(...p)]; });
    const [x, y] = pt(run.sd, c, 0);
    ctx.items.push({
      type: 'kitchenRun', x, y, rot: run.sd.rot, len: run.len, room: r.id, fp: rectAlong(run.sd, run.a, run.b, 0, D),
      hob: run === hobRun && hobAt ? loc(hobAt.s) : null, chimney: run === hobRun && hobAt ? hobAt.chimney : false,
      sink: run === sinkRun ? loc(sinkS) : null, uppers: up, splash: sp, h: ctx.P.H,
      decor: run === (runs.find(r2 => r2 !== hobRun && r2 !== sinkRun) || prim),
    });
    ctx.placed.push('kitchenRun');
  }
  if (ctx.P.site?.palette?.kitchenPlants !== false) {
    // herbs on a window sill
    for (const { o, sd } of windowsOf(ctx)) { if (o.sill > 0.95 && o.width >= 0.9) { const [x, y] = pt(sd, (o.from + o.to) / 2, -0.04); ctx.items.push({ type: 'sillHerbs', x, y, rot: sd.rot, z: o.sill, w: o.width, room: r.id }); break; } }
  }
}

function bedroom(ctx) {
  const { r, P } = ctx;
  const [W, D] = dims(r);
  const mn = Math.min(W, D);
  const bedrooms = P.rooms.filter(x => x.type === 'bedroom' && !x.partOf);
  const isMaster = r.master ?? (bedrooms.length > 1 && bedrooms.every(x => roomArea(x) <= roomArea(r) + 1e-6));
  const sizes = [];
  if (isMaster && mn >= 3.0) sizes.push([1.8, 2.0]);
  if (mn >= 2.8) sizes.push([1.5, 2.0]);
  if (mn >= 2.4) sizes.push([1.35, 1.95]);
  sizes.push([0.95, 1.9]);
  const variants = [];
  for (const [bw, bl] of sizes) {
    const hb = bw + 0.3;
    for (const tables of [2, 1, 0]) {
      const span = hb + tables * 0.5;
      variants.push({ bw, bl, hb, tables, span });
    }
  }
  const door = doorsOf(ctx);
  const cands = [];
  for (const v of variants) {
    for (const k of SIDES) {
      const sd = ctx.S[k];
      for (const s of alongCands(sd, v.span, 0.05)) {
        for (const tSide of v.tables === 1 ? [1, -1] : [0]) {
          const bs = s - tSide * 0.25;
          const ha = bs - v.hb / 2, hbb = bs + v.hb / 2;
          if (!solid(sd, ha, hbb, 0, 1.25)) continue;
          if (!wallFree(ctx, sd, ha, hbb, 0, 1.25)) continue;
          const bedFoot = rectAlong(sd, bs - v.bw / 2 - 0.05, bs + v.bw / 2 + 0.05, 0, v.bl + 0.13);
          const hbFoot = rectAlong(sd, ha, hbb, 0, 0.1);
          const clears = [rectAlong(sd, bs - v.bw / 2, bs + v.bw / 2, v.bl + 0.13, v.bl + 0.13 + 0.6)];
          const lSide = rectAlong(sd, bs - v.bw / 2 - 0.05 - 0.5, bs - v.bw / 2 - 0.05, 0.45, v.bl + 0.13);
          const rSide = rectAlong(sd, bs + v.bw / 2 + 0.05, bs + v.bw / 2 + 0.05 + 0.5, 0.45, v.bl + 0.13);
          const lOk = rInside(lSide, r.clear, 0.02), rOk = rInside(rSide, r.clear, 0.02);
          if (v.bw > 1.0 && !(lOk && rOk)) { if (!(lOk || rOk) || isMaster) continue; }
          if (lOk) clears.push(lSide); if (rOk) clears.push(rSide);
          if (!fits(ctx, bedFoot, clears, 'bed') || !fits(ctx, hbFoot, [], 'bed')) continue;
          const tabs = [];
          const tabOk = (sgn) => {
            const ts = bs + sgn * (v.hb / 2 + 0.25);
            const tf = rectAlong(sd, ts - 0.23, ts + 0.23, 0, 0.42);
            return solid(sd, ts - 0.23, ts + 0.23, 0, 0.7) && fits(ctx, tf, [], 'bed') ? { ts, tf } : null;
          };
          if (v.tables === 2) { const a = tabOk(-1), b = tabOk(1); if (!a || !b) continue; tabs.push(a, b); }
          if (v.tables === 1) { const a = tabOk(tSide); if (!a) continue; tabs.push(a); }
          let sc = v.bw * 3 + v.tables * 0.7;
          sc += sideHasWindow(sd) ? -0.8 : 0.4;
          sc += sideHasDoor(sd) ? -1.0 : 0;
          sc -= Math.abs(bs - (sd.lo + sd.hi) / 2) * 0.25;
          sc += Math.min(2.5, farFromDoors(ctx, pt(sd, bs, 0))) * 0.3;
          if (door.length && door.some(d => d.sd.key === OPP[k])) sc += 0.3;
          cands.push({ sc, sd, bs, v, bedFoot, hbFoot, clears, tabs });
        }
      }
    }
  }
  cands.sort((a, b) => b.sc - a.sc);
  const commitBed = (B) => {
    const { sd, bs, v } = B;
    const [x, y] = pt(sd, bs, 0);
    commit(ctx, { type: 'bed', x, y, rot: sd.rot, w: v.bw, l: v.bl, fabric: isMaster ? 'duvetA' : 'duvetB', master: isMaster }, B.bedFoot, B.clears, 'bed', { side: sd.key, a: bs - v.hb / 2, b: bs + v.hb / 2, ya: 0, yb: 1.25 });
    ctx.solids.push({ rect: B.hbFoot, group: 'bed' });
    for (const t of B.tabs) {
      const [tx, ty] = pt(sd, t.ts, 0);
      commit(ctx, { type: 'sideTable', x: tx, y: ty, rot: sd.rot, lamp: true }, t.tf, [], 'bed', { side: sd.key, a: t.ts - 0.23, b: t.ts + 0.23, ya: 0, yb: 1.1 });
    }
  };
  // wardrobe: biggest that fits, prefer a corner, not on the headboard wall
  const wardrobeVariants = (B, minW) => [2.4, 2.0, 1.8, 1.5, 1.2, 0.9].filter(w => w >= minW).map(w => [{ type: 'wardrobe', w }, {
    w, d: 0.6, ya: 0, yb: 2.35, group: 'ward', clears: (sd, s) => [rectAlong(sd, s - w / 2, s + w / 2, 0.6, 1.2)],
    score: (sd, s) => w * 1.5 - Math.min(Math.abs(s - w / 2 - sd.lo), Math.abs(sd.hi - s - w / 2)) * 1.2 + (B && sd.key === B.sd.key ? -1.5 : 0),
  }]);
  // joint search: the best-scoring bed position that still leaves room for a proper wardrobe
  let best = null;
  const minWard = W * D >= 9 ? 1.2 : 0.9;
  const seen = new Set();
  let tries = 0;
  for (const B of cands) {
    const key = `${B.sd.key}:${B.v.bw}:${Math.round(B.bs * 5)}:${B.v.tables}`;
    if (seen.has(key)) continue; seen.add(key);
    if (++tries > 60) break;
    const sv = snap(ctx);
    commitBed(B);
    const wb = wardrobeVariants(B, minWard).find(([item, spec]) => placeWall(ctx, spec));
    if (wb) { best = B; break; }
    restore(ctx, sv);
  }
  if (!best && cands.length) { best = cands[0]; commitBed(best); }
  if (!best) skip(ctx, 'bed');
  else {
    const { sd, bs, v } = best;
    if (isMaster) ctx.accent.push({ sd, a: sd.lo, b: sd.hi });
    artFor(ctx, sd, bs, Math.min(1.1, v.bw * 0.75), 0.5, Math.min(1.72, P.H - 1.0), isMaster ? 'lotus' : 'mountains');
    const rf = rectAlong(sd, bs - Math.min(1.25, v.bw * 0.7 + 0.25), bs + Math.min(1.25, v.bw * 0.7 + 0.25), v.bl * 0.45, v.bl + 0.13 + 0.45);
    const rc = [Math.max(rf[0], r.clear[0] + 0.1), Math.max(rf[1], r.clear[1] + 0.1), Math.min(rf[2], r.clear[2] - 0.1), Math.min(rf[3], r.clear[3] - 0.1)];
    if (rc[2] - rc[0] > 0.8 && rc[3] - rc[1] > 0.8) ctx.items.push({ type: 'rug', x: (rc[0] + rc[2]) / 2, y: (rc[1] + rc[3]) / 2, rot: 0, w: rc[2] - rc[0], d: rc[3] - rc[1], pattern: 'plain', room: r.id, fp: rc });
  }
  placeFirst(ctx, wardrobeVariants(best, 0.9));
  // study desk if there is room (not in the master by default)
  if (!isMaster && W * D >= 10) place(ctx, { type: 'studyDesk' }, { w: 1.3, d: 0.62, ya: 0, yb: 1.5, group: 'desk', clears: (sd, s) => [rectAlong(sd, s - 0.65, s + 0.65, 0.62, 1.35)], score: (sd, s) => -Math.abs(s - (sd.lo + sd.hi) / 2) * 0.1 });
  if (isMaster && W * D >= 13) plantsFor(ctx, 1, ['plantSnake']);
  acFor(ctx, best ? [OPP[best.sd.key], best.sd.key] : []);
  fanFor(ctx);
  curtainsFor(ctx);
}

function bath(ctx) {
  const { r } = ctx;
  const [W, D] = dims(r);
  const door = doorsOf(ctx);
  const doorC = door.length ? door[0].c : centreOf(r);
  const [x0, y0, x1, y1] = r.clear;
  const longX = W >= D;
  // WC far from the door, vanity near it, then a wet zone in a free corner
  place(ctx, { type: 'wc' }, { w: 0.46, d: 0.7, ya: 0, yb: 0.85, group: 'wc', clears: (sd, s) => [rectAlong(sd, s - 0.35, s + 0.35, 0.7, 1.15)], score: (sd, s) => dist(pt(sd, s, 0.35), doorC) - Math.min(Math.abs(s - sd.lo), Math.abs(sd.hi - s)) * 0.6 });
  placeFirst(ctx, [0.75, 0.6, 0.5].map(w => [{ type: 'vanity', w }, { w, d: 0.5, ya: 0, yb: 2.0, group: 'van', clears: (sd, s) => [rectAlong(sd, s - w / 2, s + w / 2, 0.5, 1.0)], score: (sd, s) => -dist(pt(sd, s, 0.25), doorC) * 0.6 + w }]));
  let best = null;
  for (const zl of [1.0, 0.9, 0.8]) for (const zs of [1.0, 0.9, 0.8]) {
    for (const [cx, cy] of [[x0, y0], [x1, y0], [x0, y1], [x1, y1]]) {
      const sw = longX ? zl : Math.min(zs, W), sdp = longX ? Math.min(zs, D) : zl;
      const zx0 = cx === x0 ? x0 : x1 - sw, zy0 = cy === y0 ? y0 : y1 - sdp;
      const zone = [zx0, zy0, zx0 + sw, zy0 + sdp];
      if (!fits(ctx, zone, [], null, { ignoreZones: false })) continue;
      const sc = sw * sdp * 2 + dist([(zone[0] + zone[2]) / 2, (zone[1] + zone[3]) / 2], doorC) * 0.5;
      if (!best || sc > best.sc) best = { sc, zone, cx, cy, sw, sdp };
    }
  }
  if (best) {
    const z = best.zone;
    // glass on the interior edge that is longer exposed to the room
    const cand = [];
    if (z[0] > x0 + 0.05) cand.push(['x0', z[3] - z[1]]); if (z[2] < x1 - 0.05) cand.push(['x1', z[3] - z[1]]);
    if (z[1] > y0 + 0.05) cand.push(['y0', z[2] - z[0]]); if (z[3] < y1 - 0.05) cand.push(['y1', z[2] - z[0]]);
    cand.sort((a, b) => b[1] - a[1]);
    // glass only when it does not block the way in (keep 0.6 m beside it)
    const glass = cand.length ? cand[0][0] : null;
    commit(ctx, { type: 'shower', zone: z, glass: glass && cand.length >= 1 ? glass : null }, z, [], 'sh');
  } else {
    // no room for a wet zone: head + drain on a free wall
    const b = placeWall(ctx, { w: 0.5, d: 0.5, ya: 0.9, yb: 2.2, floor: false, avoidFloor: true, score: (sd, s) => dist(pt(sd, s, 0.3), doorC) });
    if (b) { const z = rectAlong(b.sd, b.a, b.b, 0, 0.5); ctx.items.push({ type: 'shower', zone: z, glass: null, wall: { n: 'y0', s: 'y1', w: 'x0', e: 'x1' }[b.sd.key], room: r.id, fp: null }); ctx.placed.push('shower'); }
    else skip(ctx, 'shower');
  }
}

function balcony(ctx) {
  const { r, P } = ctx;
  // railing on every edge that is neither against the building nor walled
  const sides = [];
  for (const k of SIDES) {
    const sd = ctx.S[k];
    const segs = [];
    let s = sd.lo;
    const [rx0, ry0, rx1, ry1] = r.rect;
    // edge line on the room rect
    const edge = { n: ry0, s: ry1, w: rx0, e: rx1 }[k];
    const span = sd.horiz ? [rx0, rx1] : [ry0, ry1];
    // portions of this edge covered by indoor rooms across it are "attached"
    const attached = [];
    for (const o of P.rooms) {
      if (o === r || o.outdoor) continue;
      const [ox0, oy0, ox1, oy1] = o.rect;
      const touch = sd.horiz ? (Math.abs((k === 'n' ? oy1 : oy0) - edge) < EPS) : (Math.abs((k === 'w' ? ox1 : ox0) - edge) < EPS);
      if (!touch) continue;
      const a = Math.max(span[0], sd.horiz ? ox0 : oy0), b = Math.min(span[1], sd.horiz ? ox1 : oy1);
      if (b > a) attached.push([a, b]);
    }
    for (const [c0, c1] of sd.cover) attached.push([c0 - 0.2, c1 + 0.2]);
    attached.sort((p, q) => p[0] - q[0]);
    s = span[0];
    for (const [a, b] of attached) { if (a > s + 0.05) segs.push([s, a]); s = Math.max(s, b); }
    if (span[1] > s + 0.05) segs.push([s, span[1]]);
    for (const [a, b] of segs) sides.push({ k, edge, a, b });
  }
  ctx.items.push({ type: 'railing', sides, room: r.id });
  for (const sd of sides) {
    const t = 0.14;
    const rect = sd.k === 'n' ? [sd.a, sd.edge, sd.b, sd.edge + t] : sd.k === 's' ? [sd.a, sd.edge - t, sd.b, sd.edge] : sd.k === 'w' ? [sd.edge, sd.a, sd.edge + t, sd.b] : [sd.edge - t, sd.a, sd.edge, sd.b];
    ctx.solids.push({ rect, group: 'rail' });
  }
  ctx.railRects = ctx.solids.filter(s => s.group === 'rail').map(s => s.rect);
  const [W, D] = dims(r);
  const [x0, y0, x1, y1] = r.clear;
  const door = doorsOf(ctx);
  const doorC = door.length ? door[0].c : centreOf(r);
  const cen = centreOf(r);
  const toward = (p, q) => Math.atan2(q[0] - p[0], q[1] - p[1]) * 180 / Math.PI;
  // grid search: best free spot for a round-ish item of radius rr
  const spot = (rr, score) => {
    let best = null;
    for (let x = x0 + rr; x <= x1 - rr + 1e-6; x += 0.05) for (let y = y0 + rr; y <= y1 - rr + 1e-6; y += 0.05) {
      const foot = [x - rr, y - rr, x + rr, y + rr];
      if (!fits(ctx, foot)) continue;
      const sc = score([x, y]);
      if (!best || sc > best.sc) best = { sc, x, y, foot };
    }
    return best;
  };
  const cornerDist = p => Math.min(...[[x0, y0], [x1, y0], [x0, y1], [x1, y1]].map(c => dist(c, p)));
  let swing = null;
  if (Math.min(W, D) >= 1.35 && Math.max(W, D) >= 2.8) {
    swing = spot(0.52, p => dist(p, doorC) - cornerDist(p) * 0.3);
    if (swing) commit(ctx, { type: 'jhoola', x: swing.x, y: swing.y, rot: toward([swing.x, swing.y], cen) + 20 }, swing.foot, [], null);
  }
  if (Math.min(W, D) >= 0.95) {
    const nCh = swing ? 1 : Math.max(W, D) >= 3 ? 2 : 1;
    for (let i = 0; i < nCh; i++) {
      const sc = p => dist(p, doorC) * 0.6 + (i ? dist(p, [ctx.items[ctx.items.length - 1].x, ctx.items[ctx.items.length - 1].y]) * -0.8 + 1.5 : 0) - cornerDist(p) * 0.2;
      // chairs look out over the railing (away from the building), angled; on a narrow balcony square-on
      const out = [cen[0] - doorC[0], cen[1] - doorC[1]];
      const base = toward([0, 0], out);
      let c = spot(0.58, sc), rot = base + (i ? -35 : 35);
      if (!c) { c = spot(0.47, sc); rot = Math.round(base / 90) * 90; }
      if (!c) break;
      commit(ctx, { type: 'caneChair', x: c.x, y: c.y, rot }, c.foot, [], null);
    }
  }
  // plants: corners first
  let n = 0;
  for (let k = 0; k < 3; k++) {
    const big = k % 2 === 0, rr = big ? 0.22 : 0.17;
    const p = spot(rr, q => -cornerDist(q) * 2 + Math.min(...ctx.items.filter(it => it.x !== undefined && it.room === r.id).map(it => dist([it.x, it.y], q)), 3) * 0.5);
    if (!p || cornerDist([p.x, p.y]) > 0.9) break;
    commit(ctx, { type: 'plantPot', x: p.x, y: p.y, rot: 0, big }, p.foot, [], null); n++;
  }
}

function utility(ctx) {
  place(ctx, { type: 'washer' }, { w: 0.62, d: 0.62, ya: 0, yb: 0.9, group: 'wash', clears: (sd, s) => [rectAlong(sd, s - 0.31, s + 0.31, 0.62, 1.1)], score: (sd, s) => -Math.min(Math.abs(s - 0.31 - sd.lo), Math.abs(sd.hi - s - 0.31)) });
  place(ctx, { type: 'utilitySink' }, { w: 0.55, d: 0.45, ya: 0, yb: 0.95, group: 'us', clears: (sd, s) => [rectAlong(sd, s - 0.3, s + 0.3, 0.45, 0.95)] });
}
function pooja(ctx) {
  const door = doorsOf(ctx);
  const doorC = door.length ? door[0].c : centreOf(ctx.r);
  place(ctx, { type: 'pooja', floor: true }, { w: 0.84, d: 0.42, ya: 0, yb: 2.45, group: 'pj', clears: (sd, s) => [rectAlong(sd, s - 0.4, s + 0.4, 0.42, 0.9)], score: (sd, s) => dist(pt(sd, s, 0.2), doorC) });
  const [W, D] = dims(ctx.r);
  if (W >= 1.0 && D >= 1.0) { const [cx, cy] = centreOf(ctx.r); ctx.items.push({ type: 'rug', x: cx, y: cy, rot: 0, w: Math.min(0.9, W - 0.3), d: Math.min(0.6, D - 0.3), pattern: 'mat', room: ctx.r.id }); }
}
function study(ctx) {
  place(ctx, { type: 'studyDesk' }, { w: 1.3, d: 0.62, ya: 0, yb: 1.5, group: 'desk', clears: (sd, s) => [rectAlong(sd, s - 0.65, s + 0.65, 0.62, 1.35)], score: (sd, s) => (sideHasWindow(sd) ? -0.5 : 0) - Math.abs(s - (sd.lo + sd.hi) / 2) * 0.1 });
  placeFirst(ctx, [1.6, 1.2, 0.9].map(w => [{ type: 'bookshelf', w }, { w, d: 0.36, ya: 0, yb: 2.1, group: 'bs', clears: (sd, s) => [rectAlong(sd, s - w / 2, s + w / 2, 0.36, 0.95)] }]));
  plantsFor(ctx, 1, ['plantSnake']);
  fanFor(ctx);
  curtainsFor(ctx);
}
function foyer(ctx) {
  const main = ctx.P.mainDoor;
  const doors = doorsOf(ctx);
  const md = doors.find(d => d.o === main) || doors[0];
  if (md) {
    const sd = md.sd, s = (md.o.from + md.o.to) / 2;
    const [x, y] = pt(sd, s, 0.55);
    ctx.items.push({ type: 'rug', x, y, rot: sd.horiz ? 0 : 90, w: Math.min(0.9, md.o.width), d: 0.6, pattern: 'mat', room: ctx.r.id });
  }
  const mdC = md ? md.c : centreOf(ctx.r);
  place(ctx, { type: 'shoeCabinet' }, { w: 1.0, d: 0.36, ya: 0, yb: 1.95, group: 'sc', clears: (sd, s) => [rectAlong(sd, s - 0.5, s + 0.5, 0.36, 0.95)], score: (sd, s) => -dist(pt(sd, s, 0.2), mdC) });
  plantsFor(ctx, 1, ['plantPalm']);
  artAnywhere(ctx, 'abstract', 0.6, 0.8, 1.6);
}
function dress(ctx) {
  for (let i = 0; i < 2; i++) { const n = ctx.skipped.length; placeFirst(ctx, [2.4, 1.8, 1.5, 1.2, 0.9].map(w => [{ type: 'wardrobe', w }, { w, d: 0.6, ya: 0, yb: 2.35, group: 'w' + i, clears: (sd, s) => [rectAlong(sd, s - w / 2, s + w / 2, 0.6, 1.2)] }])); if (i > 0) ctx.skipped.length = n; }
}
function store(ctx) {
  placeFirst(ctx, [1.6, 1.2, 0.9].map(w => [{ type: 'bookshelf', w, store: true }, { w, d: 0.4, ya: 0, yb: 2.1, group: 'st', clears: (sd, s) => [rectAlong(sd, s - w / 2, s + w / 2, 0.4, 0.9)] }]));
}
function passage(ctx) {
  const [W, D] = dims(ctx.r);
  if (Math.max(W, D) >= 2.2) artAnywhere(ctx, 'abstract', 0.6, 0.8, 1.55);
}

const BY_TYPE = { living, dining, kitchen, bedroom, bath, balcony, utility, pooja, study, foyer, dress, store, passage, duct: () => {} };

// ---------- entry point ----------
export function autoLayout(P) {
  const items = [], report = [], accentWalls = [], colliders = [];
  const hasDining = P.rooms.some(r => r.type === 'dining');
  for (const r of P.rooms) {
    if (r.partOf) continue;
    const ctx = makeCtx(P, r);
    ctx.accent = [];
    const mode = r.furniture ?? 'auto';
    if (mode === 'none') { report.push({ room: r.id, name: r.name, type: r.type, placed: [], skipped: [], note: 'furniture: none' }); continue; }
    const fn = BY_TYPE[r.type];
    if (fn) {
      if (r.type === 'living') {
        const [W, D] = dims(r);
        fn(ctx, { withDining: !hasDining && W * D >= 18 && Math.max(W, D) >= 5.2 });
      } else fn(ctx);
    }
    const ex = new Set(r.exclude || []);
    const kept = ctx.items.filter(it => !ex.has(it.type));
    items.push(...kept);
    for (const a of ctx.accent) {
      const sd = a.sd;
      for (const [c0, c1, w] of sd.cover) {
        const from = Math.max(c0, a.a, sd.lo), to = Math.min(c1, a.b, sd.hi);
        if (to - from > 0.2 && !w.openings.some(o => o.from < to && o.to > from)) accentWalls.push({ wall: w.id, side: sd.wallSide, from, to, material: 'accent' });
      }
    }
    if (ctx.railRects) colliders.push(...ctx.railRects);
    report.push({ room: r.id, name: r.name, type: r.type, placed: kept.map(i => i.type).filter(t => !['curtains', 'fan', 'ac', 'art', 'rug'].includes(t)), skipped: ctx.skipped });
  }
  // manual extras from plan.json "furniture": [...] (advanced; same format as the builders)
  for (const f of P.furniture || []) items.push({ ...f, manual: true });
  return { items, report, accentWalls, colliders };
}

// floor footprints that block walking (rugs, ceiling and wall-mounted items excluded)
export const WALK_THROUGH = new Set(['rug', 'curtains', 'fan', 'pendants', 'art', 'ac', 'railing', 'sillHerbs']);
