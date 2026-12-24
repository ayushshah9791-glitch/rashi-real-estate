// Pure plan parsing + 2D geometry (no three.js). Shared by plan.html (2D naksha) and the 3D viewer.
// Plan coords in metres: x = right (east when north is up), y = down (SVG style). Wall coordinates are centrelines.
// 3D maps plan (x, y) -> world (x, z); world y is up.

export const ROOM_TYPES = ['living', 'dining', 'kitchen', 'bedroom', 'bath', 'balcony', 'utility', 'pooja', 'study', 'foyer', 'passage', 'dress', 'store', 'duct'];
const TYPE_ALIAS = { toilet: 'bath', wc: 'bath', bathroom: 'bath', hall: 'living', drawing: 'living', lounge: 'living', bed: 'bedroom', kitchenette: 'kitchen', wash: 'utility', 'sit-out': 'balcony', sitout: 'balcony', terrace: 'balcony', deck: 'balcony', mandir: 'pooja', puja: 'pooja', office: 'study', entrance: 'foyer', lobby: 'foyer', corridor: 'passage', lobbyPassage: 'passage', wardrobe: 'dress', shaft: 'duct' };
const EPS = 0.012;

export async function loadJSON(url) {
  const r = await fetch(url, { cache: 'no-store' });
  if (!r.ok) throw new Error(`could not load ${url} (${r.status})`);
  return r.json();
}

export async function loadPlan(planUrl = './plan.json', siteUrl = './site.json') {
  const [raw, site] = await Promise.all([loadJSON(planUrl), loadJSON(siteUrl).catch(() => ({}))]);
  return parsePlan(raw, site);
}

export function parsePlan(raw, site = {}) {
  const P = JSON.parse(JSON.stringify(raw));
  P.site = site || {};
  P.ceiling = P.ceiling ?? 3.0;
  P.H = P.ceiling;
  P.cutHeight = P.cutHeight ?? Math.min(2.4, P.ceiling - 0.5);
  P.north = P.north ?? 0;
  const T = Object.assign({ external: 0.23, internal: 0.115 }, P.wallThickness || {});
  P.wallThickness = T;
  P.wallMap = {};
  for (const w of P.walls) {
    w.t = w.thickness ?? (w.type === 'external' ? T.external : T.internal);
    w.horiz = Math.abs(w.a[1] - w.b[1]) < 1e-6;
    if (w.horiz) { w.s0 = Math.min(w.a[0], w.b[0]); w.s1 = Math.max(w.a[0], w.b[0]); w.c = w.a[1]; }
    else { w.s0 = Math.min(w.a[1], w.b[1]); w.s1 = Math.max(w.a[1], w.b[1]); w.c = w.a[0]; }
    const ext = w.t / 2 - 0.002; // extend ends so corners close; tiny inset avoids coplanar faces
    w.e0 = w.s0 - ext; w.e1 = w.s1 + ext;
    w.openings = [];
    P.wallMap[w.id] = w;
  }
  P.rooms = P.rooms.map(r => {
    r.type = TYPE_ALIAS[r.type] || r.type;
    if (!ROOM_TYPES.includes(r.type)) r.type = 'passage';
    r.outdoor = r.type === 'balcony';
    r.name = r.name || r.label || r.type;
    if (r.label === undefined) r.label = r.partOf ? '' : r.name.toUpperCase();
    const [a, b, c, d] = r.rect;
    r.rect = [Math.min(a, c), Math.min(b, d), Math.max(a, c), Math.max(b, d)];
    return r;
  });
  P.roomMap = {};
  for (const r of P.rooms) P.roomMap[r.id] = r;
  for (const r of P.rooms) if (r.partOf && P.roomMap[r.partOf]) r.name = P.roomMap[r.partOf].name;
  // footprint = bounding box of indoor rooms (used for framing only; inside/outside tests use room rects)
  let fx0 = 1e9, fy0 = 1e9, fx1 = -1e9, fy1 = -1e9, bx0 = 1e9, by0 = 1e9, bx1 = -1e9, by1 = -1e9;
  for (const r of P.rooms) {
    const [x0, y0, x1, y1] = r.rect;
    if (!r.outdoor) { fx0 = Math.min(fx0, x0); fy0 = Math.min(fy0, y0); fx1 = Math.max(fx1, x1); fy1 = Math.max(fy1, y1); }
    bx0 = Math.min(bx0, x0); by0 = Math.min(by0, y0); bx1 = Math.max(bx1, x1); by1 = Math.max(by1, y1);
  }
  for (const w of P.walls) {
    const [x0, y0, x1, y1] = wallRect(w, w.s0, w.s1);
    bx0 = Math.min(bx0, x0); by0 = Math.min(by0, y0); bx1 = Math.max(bx1, x1); by1 = Math.max(by1, y1);
  }
  P.footprint = [fx0, fy0, fx1, fy1];
  P.bounds = [bx0, by0, bx1, by1];
  P.centre = [(bx0 + bx1) / 2, (by0 + by1) / 2];

  for (const o of P.openings) {
    const w = P.wallMap[o.wall];
    o.w = w;
    if (o.from > o.to) [o.from, o.to] = [o.to, o.from];
    o.width = o.to - o.from;
    if (o.kind === 'ventilator') { o.kind = 'window'; o.vent = true; }
    if (o.kind === 'french') o.kind = 'slider';
    const low = o.kind === 'door' || o.kind === 'opening' || o.kind === 'slider';
    o.sill = low ? (o.sill ?? 0) : (o.sill ?? (o.vent ? 1.6 : 0.9));
    o.head = o.head ?? (o.kind === 'slider' ? Math.min(2.4, P.ceiling - 0.3) : 2.1);
    w.openings.push(o);
  }
  for (const w of P.walls) w.openings.sort((a, b) => a.from - b.from);
  P.openingMap = Object.fromEntries(P.openings.map(o => [o.id, o]));
  for (const r of P.rooms) r.clear = clearRect(P, r);
  autoDoors(P);
  return P;
}

// which rooms touch a wall stretch, on which side (+1 = +y / +x side of the centreline)
export function roomsBeside(P, w, s, off = null) {
  const d = off ?? w.t / 2 + 0.05;
  const out = {};
  for (const side of [-1, 1]) {
    const [px, py] = w.horiz ? [s, w.c + side * d] : [w.c + side * d, s];
    out[side] = roomAt(P, px, py);
  }
  return out;
}

const SWING_PRIORITY = { bath: 9, utility: 8, pooja: 7, dress: 6, store: 6, bedroom: 5, study: 4, kitchen: 3, balcony: 1, duct: 0 };
function autoDoors(P) {
  for (const o of P.openings) {
    if (o.kind !== 'door') continue;
    const w = o.w, mid = (o.from + o.to) / 2;
    const rs = roomsBeside(P, w, mid);
    const main = o.style === 'main' || o.id === P.entrance || (w.type === 'external' && (!rs[-1] || !rs[1] || rs[-1].outdoor !== rs[1].outdoor) && !o.style && isEntry(P, o, rs));
    if (main) o.style = 'main';
    if (o.swing === undefined) {
      if (o.style === 'main' || !rs[-1] || !rs[1]) {
        // swings inward (toward the indoor side)
        o.swing = rs[1] && !rs[1].outdoor ? 1 : -1;
      } else {
        const pa = SWING_PRIORITY[rs[-1].type] ?? 2, pb = SWING_PRIORITY[rs[1].type] ?? 2;
        o.swing = pb > pa ? 1 : pa > pb ? -1 : (area(rs[1]) < area(rs[-1]) ? 1 : -1);
      }
    }
    const into = rs[o.swing];
    if (!o.style && into && into.type === 'bath') o.style = 'bath';
    if (o.hinge === undefined) {
      if (into) {
        const [x0, y0, x1, y1] = into.clear;
        const lo = w.horiz ? x0 : y0, hi = w.horiz ? x1 : y1;
        o.hinge = (o.from - lo) <= (hi - o.to) ? 'a' : 'b';
      } else o.hinge = 'a';
    }
    if (o.open === undefined) o.open = o.style === 'main' ? 0 : o.style === 'bath' ? 28 : 80;
  }
  if (!P.openings.some(o => o.style === 'main')) {
    // no explicit main door: first door on an external wall that leads into an indoor room
    const o = P.openings.find(o => o.kind === 'door' && o.w.type === 'external');
    if (o) { o.style = 'main'; o.open = 0; }
  }
  P.mainDoor = P.openings.find(o => o.style === 'main') || P.openings.find(o => o.kind === 'door') || null;
}
function isEntry(P, o, rs) {
  // an external-wall door whose outside is not a balcony counts as the entry
  const outside = !rs[-1] ? -1 : !rs[1] ? 1 : null;
  return outside !== null;
}
const area = r => (r.clear[2] - r.clear[0]) * (r.clear[3] - r.clear[1]);

// interior clear rectangle of a room (centreline rect minus half wall thickness where a wall exists)
export function clearRect(P, r) {
  const [x0, y0, x1, y1] = r.rect;
  const half = (horizSide, coord, lo, hi) => {
    let t = 0;
    for (const w of P.walls) {
      if (w.horiz !== horizSide) continue;
      if (Math.abs(w.c - coord) > EPS) continue;
      const ov = Math.min(w.s1, hi) - Math.max(w.s0, lo);
      if (ov > 0.3 || ov > (hi - lo) * 0.5) t = Math.max(t, w.t / 2);
    }
    return t;
  };
  return [x0 + half(false, x0, y0, y1), y0 + half(true, y0, x0, x1), x1 - half(false, x1, y0, y1), y1 - half(true, y1, x0, x1)];
}

export function roomAt(P, x, y) {
  let best = null;
  for (const r of P.rooms) {
    const [x0, y0, x1, y1] = r.rect;
    if (x >= x0 && x <= x1 && y >= y0 && y <= y1) {
      // prefer the room whose clear rect contains the point (shared edges)
      const [a, b, c, d] = r.clear;
      if (x >= a && x <= c && y >= b && y <= d) return r;
      best = best || r;
    }
  }
  return best;
}

// inside the flat = inside any indoor room rect (works for L-shaped / notched plans)
export function insideFlat(P, x, y) {
  for (const r of P.rooms) {
    if (r.outdoor) continue;
    const [x0, y0, x1, y1] = r.rect;
    if (x > x0 && x < x1 && y > y0 && y < y1) return true;
  }
  return false;
}

// Solid intervals of a wall (along-axis) after removing openings
export function wallIntervals(w) {
  const out = [];
  let s = w.e0;
  for (const o of w.openings) {
    if (o.from > s) out.push({ s0: s, s1: o.from });
    s = Math.max(s, o.to);
  }
  if (w.e1 > s) out.push({ s0: s, s1: w.e1 });
  return out;
}

// rectangle (plan coords) of a wall stretch
export function wallRect(w, s0, s1) {
  const h = w.t / 2;
  return w.horiz ? [s0, w.c - h, s1, w.c + h] : [w.c - h, s0, w.c + h, s1];
}

export const fmt1 = v => (Math.round(v * 10) / 10).toFixed(1);
export const fmt2 = v => v.toFixed(2);
export function ftin(m) {
  let inch = Math.round(m / 0.0254);
  const ft = Math.floor(inch / 12); inch -= ft * 12;
  return `${ft}'${inch}"`;
}

export function roomArea(r) { const [x0, y0, x1, y1] = r.clear; return (x1 - x0) * (y1 - y0); }
export function carpetArea(P, withBalcony = false) {
  let a = 0;
  for (const r of P.rooms) {
    if (r.type === 'duct') continue;
    if (r.outdoor && !withBalcony) continue;
    a += roomArea(r);
  }
  return a;
}
export function bhkLabel(P) {
  const n = P.rooms.filter(r => r.type === 'bedroom' && !r.partOf).length;
  return n ? `${n} BHK` : 'Studio';
}

// rect helpers
export const rInter = (a, b, e = 0) => a[0] < b[2] - e && a[2] > b[0] + e && a[1] < b[3] - e && a[3] > b[1] + e;
export const rInside = (a, b, e = 0.004) => a[0] >= b[0] - e && a[1] >= b[1] - e && a[2] <= b[2] + e && a[3] <= b[3] + e;
