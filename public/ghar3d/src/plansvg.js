// Code-drawn architectural naksha (SVG) generated from plan.json + the auto furniture layout.
// Sheet size follows the plan bounds. Every animatable element carries data-a / data-b (start/end in 0..1)
// and data-k = "draw" (stroke) or "fade" (opacity) for the draw-in animation in plan.html?animate.
import { wallIntervals, wallRect, fmt1, fmt2, ftin, carpetArea, bhkLabel } from './plancore.js';

const INK = '#1f2a44', POCHE = '#262833', SOFT = '#7c8396', PAPER = '#f4eddf';
const esc = s => String(s ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

export function sheetFor(P) {
  const [bx0, by0, bx1, by1] = P.bounds;
  const L = 2.3, T = 4.7, Rm = 2.0, Bm = 5.6;
  return { W: bx1 - bx0 + L + Rm, H: by1 - by0 + T + Bm, ox: L - bx0, oy: T - by0 };
}

export function planSVG(P, items = [], opts = {}) {
  const SH = sheetFor(P);
  const { W, H, ox, oy } = SH;
  const site = P.site || {};
  const ACC = site.planAccent || '#b4532a'; // paper-friendly accent (site.accent is often too light on paper)
  const lines = opts.linesOnly; // transparent background, used as floor decal in 3D
  const k = Math.max(0.85, Math.min(1.5, W / 15));
  const el = [];
  const a = (s, e, kk = 'draw') => ` data-a="${s.toFixed(3)}" data-b="${e.toFixed(3)}" data-k="${kk}"`;
  const X = x => (ox + x).toFixed(4), Y = y => (oy + y).toFixed(4);
  const rectPath = (x0, y0, x1, y1) => `M${X(x0)} ${Y(y0)}H${X(x1)}V${Y(y1)}H${X(x0)}Z`;
  const font = `font-family="Avenir Next, Helvetica Neue, Helvetica, Arial, sans-serif"`;
  const [fx0, fy0, fx1, fy1] = P.footprint;
  const [bx0, by0, bx1, by1] = P.bounds;
  const title = site.flat || 'Flat';
  const project = site.project || '';

  // ---------- paper ----------
  if (!lines) {
    el.push(`<defs>
      <filter id="grain" x="0" y="0" width="100%" height="100%">
        <feTurbulence type="fractalNoise" baseFrequency="6" numOctaves="2" seed="7" result="n"/>
        <feColorMatrix type="matrix" values="0 0 0 0 0.45  0 0 0 0 0.38  0 0 0 0 0.25  0 0 0 0.07 0"/>
        <feComposite in2="SourceGraphic" operator="in"/>
      </filter>
      <pattern id="hatchBath" width="0.3" height="0.3" patternUnits="userSpaceOnUse"><path d="M0 0H0.3M0 0V0.3" stroke="${SOFT}" stroke-width="0.008" opacity="0.55"/></pattern>
      <pattern id="hatchKit" width="0.6" height="0.6" patternUnits="userSpaceOnUse"><path d="M0 0H0.6M0 0V0.6" stroke="${SOFT}" stroke-width="0.008" opacity="0.4"/></pattern>
      <pattern id="hatchDeck" width="0.14" height="1" patternUnits="userSpaceOnUse"><path d="M0 0V1" stroke="${SOFT}" stroke-width="0.008" opacity="0.5"/></pattern>
      <pattern id="hatchWood" width="1.2" height="0.18" patternUnits="userSpaceOnUse"><path d="M0 0H1.2M0.4 0V0.18" stroke="${SOFT}" stroke-width="0.006" opacity="0.28"/></pattern>
      <pattern id="hatchDuct" width="0.2" height="0.2" patternUnits="userSpaceOnUse"><path d="M0 0.2L0.2 0" stroke="${INK}" stroke-width="0.012" opacity="0.6"/></pattern>
    </defs>`);
    el.push(`<rect x="0" y="0" width="${W}" height="${H}" fill="${PAPER}"/>`);
    el.push(`<rect x="0" y="0" width="${W}" height="${H}" fill="#fff" filter="url(#grain)"/>`);
    let g = '';
    for (let x = 0; x <= W; x += 0.5) g += `M${x.toFixed(2)} 0V${H.toFixed(2)}`;
    for (let y = 0; y <= H; y += 0.5) g += `M0 ${y.toFixed(2)}H${W.toFixed(2)}`;
    el.push(`<path d="${g}" stroke="#9fb3c8" stroke-width="0.008" opacity="0.35"${a(0, 0.12, 'fade')}/>`);
    el.push(`<rect x="0.45" y="0.45" width="${W - 0.9}" height="${H - 0.9}" fill="none" stroke="${INK}" stroke-width="0.03"${a(0, 0.1)} pathLength="1"/>`);
    el.push(`<rect x="0.55" y="0.55" width="${W - 1.1}" height="${H - 1.1}" fill="none" stroke="${INK}" stroke-width="0.01"${a(0.02, 0.12)} pathLength="1"/>`);
    el.push(`<g ${font}${a(0.05, 0.2, 'fade')}>
      <text x="${W / 2}" y="1.3" text-anchor="middle" font-size="${0.26 * k}" letter-spacing="0.1" fill="${SOFT}">NAKSHA · FLOOR PLAN</text>
      <text x="${W / 2}" y="${1.3 + 0.75 * k}" text-anchor="middle" font-size="${0.62 * k}" font-weight="700" letter-spacing="0.04" fill="${INK}">${esc(title.toUpperCase())}</text>
      <text x="${W / 2}" y="${1.3 + 1.2 * k}" text-anchor="middle" font-size="${0.24 * k}" letter-spacing="0.1" fill="${ACC}">${esc(project.toUpperCase())}</text>
    </g>`);
  }

  // ---------- floor finishes ----------
  if (!lines) {
    for (const r of P.rooms) {
      const f = r.type === 'duct' ? 'hatchDuct' : { bath: 'hatchBath', utility: 'hatchBath', kitchen: 'hatchKit', balcony: 'hatchDeck', bedroom: 'hatchWood' }[r.type];
      if (!f) continue;
      if (f === 'hatchWood' && (site.palette?.bedroomFloor || site.palette?.floor || 'marble') !== 'wood') continue;
      const [x0, y0, x1, y1] = r.clear;
      el.push(`<rect x="${X(x0)}" y="${Y(y0)}" width="${(x1 - x0).toFixed(3)}" height="${(y1 - y0).toFixed(3)}" fill="url(#${f})"${a(0.5, 0.65, 'fade')}/>`);
    }
  }

  // ---------- furniture (light symbols from the auto layout) ----------
  const furn = [];
  const F = (d, sw = 0.014, extra = '') => furn.push(`<path d="${d}" fill="none" stroke="${SOFT}" stroke-width="${sw}" stroke-linejoin="round"${extra}/>`);
  for (const it of items) {
    const fp = it.fp;
    if (it.type === 'railing' || it.type === 'curtains' || it.type === 'fan' || it.type === 'ac' || it.type === 'art' || it.type === 'pendants' || it.type === 'sillHerbs') continue;
    if (['plantPot', 'plantPalm', 'plantSnake'].includes(it.type)) { furn.push(`<circle cx="${X(it.x)}" cy="${Y(it.y)}" r="${it.big ? 0.2 : 0.16}" fill="none" stroke="#6f8f6a" stroke-width="0.014"/>`); continue; }
    if (it.type === 'jhoola') { furn.push(`<circle cx="${X(it.x)}" cy="${Y(it.y)}" r="0.45" fill="none" stroke="${SOFT}" stroke-width="0.014"/>`); continue; }
    if (!fp) continue;
    if (it.type === 'rug') { F(rectPath(...fp), 0.01, ' stroke-dasharray="0.06 0.05" opacity="0.6"'); continue; }
    F(rectPath(...fp));
    const [x0, y0, x1, y1] = fp, cx = (x0 + x1) / 2, cy = (y0 + y1) / 2;
    if (it.type === 'bed') {
      // pillows near the headboard wall
      const r = it.rot || 0, w = it.w;
      const dir = [Math.sin(r * Math.PI / 180), Math.cos(r * Math.PI / 180)];
      const px = it.x + dir[0] * 0.32, py = it.y + dir[1] * 0.32;
      const along = [dir[1], -dir[0]];
      for (const sg of [-1, 1]) {
        const qx = px + along[0] * sg * w / 4, qy = py + along[1] * sg * w / 4;
        const hw = Math.abs(along[0]) * (w / 4 - 0.05) + Math.abs(dir[0]) * 0.2, hh = Math.abs(along[1]) * (w / 4 - 0.05) + Math.abs(dir[1]) * 0.2;
        F(rectPath(qx - hw, qy - hh, qx + hw, qy + hh), 0.01);
      }
    }
    if (it.type === 'wc') furn.push(`<circle cx="${X(cx)}" cy="${Y(cy)}" r="0.17" fill="none" stroke="${SOFT}" stroke-width="0.012"/>`);
    if (it.type === 'vanity') furn.push(`<circle cx="${X(cx)}" cy="${Y(cy)}" r="0.14" fill="none" stroke="${SOFT}" stroke-width="0.012"/>`);
    if (it.type === 'wardrobe' || it.type === 'fridge') F(`M${X(x0)} ${Y(y0)}L${X(x1)} ${Y(y1)}`, 0.008);
    if (it.type === 'shower') F(`M${X(x0)} ${Y(y0)}L${X(x1)} ${Y(y1)}M${X(x1)} ${Y(y0)}L${X(x0)} ${Y(y1)}`, 0.008);
    if (it.type === 'kitchenRun' && it.hob != null) {
      const r = (it.rot || 0) * Math.PI / 180;
      const lx = [Math.cos(r), -Math.sin(r)], lz = [Math.sin(r), Math.cos(r)];
      for (const dx of [-0.2, 0.2]) for (const dz of [0.2, 0.42]) {
        const px = it.x + lx[0] * (it.hob + dx) + lz[0] * dz, py = it.y + lx[1] * (it.hob + dx) + lz[1] * dz;
        furn.push(`<circle cx="${X(px)}" cy="${Y(py)}" r="0.07" fill="none" stroke="${SOFT}" stroke-width="0.01"/>`);
      }
    }
  }
  if (!lines) el.push(`<g${a(0.55, 0.78, 'fade')}>${furn.join('')}</g>`);

  // ---------- walls ----------
  let wi = 0;
  const nW = P.walls.length;
  const outlines = [], poche = [];
  for (const w of P.walls) {
    const st = 0.12 + (wi / nW) * 0.3; wi++;
    for (const iv of wallIntervals(w)) {
      const [x0, y0, x1, y1] = wallRect(w, iv.s0, iv.s1);
      poche.push(rectPath(x0, y0, x1, y1));
      outlines.push(`<path d="${rectPath(x0, y0, x1, y1)}" pathLength="1" fill="none" stroke="${INK}" stroke-width="${lines ? 0.035 : 0.022}"${a(st, st + 0.14)}/>`);
    }
    for (const o of w.openings) {
      const h = w.t / 2;
      const jamb = w.horiz ? `M${X(o.from)} ${Y(w.c - h)}V${Y(w.c + h)}M${X(o.to)} ${Y(w.c - h)}V${Y(w.c + h)}` : `M${X(w.c - h)} ${Y(o.from)}H${X(w.c + h)}M${X(w.c - h)} ${Y(o.to)}H${X(w.c + h)}`;
      if (o.kind === 'window' || o.kind === 'slider') {
        const L = d1 => w.horiz ? `M${X(o.from)} ${Y(w.c + d1)}H${X(o.to)}` : `M${X(w.c + d1)} ${Y(o.from)}V${Y(o.to)}`;
        const segs = [L(-h), L(h), o.kind === 'window' ? L(-0.025) + L(0.025) : L(-0.04) + L(0.04), jamb];
        el.push(`<path d="${segs.join('')}" fill="none" stroke="${INK}" stroke-width="${o.kind === 'window' ? 0.012 : 0.016}" pathLength="1"${a(0.42, 0.62)}/>`);
        if (!lines) el.push(`<path d="${rectPath(...(w.horiz ? [o.from, w.c - h, o.to, w.c + h] : [w.c - h, o.from, w.c + h, o.to]))}" fill="#dfe9f1" opacity="0.6"${a(0.5, 0.62, 'fade')}/>`);
      }
      if (o.kind === 'door') {
        const hingeS = o.hinge === 'a' ? o.from : o.to, freeS = o.hinge === 'a' ? o.to : o.from;
        const face = w.c + o.swing * h;
        const r = o.width;
        const hp = w.horiz ? [hingeS, face] : [face, hingeS];
        const fp = w.horiz ? [freeS, face] : [face, freeS];
        const op = w.horiz ? [hingeS, face + o.swing * r] : [face + o.swing * r, hingeS];
        const v1 = [fp[0] - hp[0], fp[1] - hp[1]], v2 = [op[0] - hp[0], op[1] - hp[1]];
        const sweep = v1[0] * v2[1] - v1[1] * v2[0] > 0 ? 1 : 0;
        el.push(`<path d="M${X(hp[0])} ${Y(hp[1])}L${X(op[0])} ${Y(op[1])}" stroke="${INK}" stroke-width="0.03" pathLength="1"${a(0.48, 0.6)}/>`);
        el.push(`<path d="M${X(fp[0])} ${Y(fp[1])}A${r} ${r} 0 0 ${sweep} ${X(op[0])} ${Y(op[1])}" fill="none" stroke="${INK}" stroke-width="0.01" stroke-dasharray="0.05 0.035" opacity="0.8"${a(0.52, 0.64, 'fade')}/>`);
        el.push(`<path d="${jamb}" stroke="${INK}" stroke-width="0.015" pathLength="1"${a(0.45, 0.58)}/>`);
      }
      if (o.kind === 'opening') el.push(`<path d="${jamb}" stroke="${INK}" stroke-width="0.015" pathLength="1"${a(0.45, 0.58)}/>`);
    }
  }
  el.push(`<path d="${poche.join('')}" fill="${POCHE}"${a(0.36, 0.56, 'fade')}/>`);
  el.push(...outlines);

  // balcony railings
  for (const it of items) {
    if (it.type !== 'railing') continue;
    for (const sd of it.sides) {
      const d = sd.k === 'n' || sd.k === 'w' ? 0.07 : -0.07;
      const p = sd.k === 'n' || sd.k === 's' ? `M${X(sd.a)} ${Y(sd.edge + d)}H${X(sd.b)}` : `M${X(sd.edge + d)} ${Y(sd.a)}V${Y(sd.b)}`;
      el.push(`<path d="${p}" fill="none" stroke="${INK}" stroke-width="0.05" pathLength="1"${a(0.38, 0.55)}/>`);
    }
  }

  if (lines) {
    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" width="${opts.px || 2048}" height="${Math.round((opts.px || 2048) * H / W)}">${el.join('\n')}</svg>`;
  }

  // ---------- room labels ----------
  P.rooms.forEach((r, i) => {
    if (!r.label || r.type === 'duct' && (r.clear[2] - r.clear[0]) < 0.5) return;
    const [x0, y0, x1, y1] = r.clear;
    const rw = x1 - x0, rh = y1 - y0;
    let cx = (x0 + x1) / 2, cy = (y0 + y1) / 2;
    const txt = esc(r.label);
    const n = r.label.length;
    // brochure-style size = wall centre-line to centre-line (what the plan image labels); carpet area uses clear sizes
    const dims = `${ftin(r.rect[2] - r.rect[0])} × ${ftin(r.rect[3] - r.rect[1])}`;
    const fs = Math.max(0.09, Math.min(0.24, (rw - 0.2) / (n * 0.72 + 0.2), (rw - 0.2) / (dims.length * 0.42), rh / 3.2));
    const tw = Math.max(n * fs * 0.72, dims.length * fs * 0.42), th2 = fs * 2.1;
    const fitsAt = (px, py) => px - tw / 2 >= x0 + 0.06 && px + tw / 2 <= x1 - 0.06 && py - fs >= y0 + 0.04 && py + th2 - fs <= y1 - 0.04;
    // nudge the label off big furniture (bed / dining table) toward free floor
    const blockers = items.filter(it => it.room === r.id && it.fp && ['bed', 'diningTable', 'centreTable', 'sofa'].includes(it.type));
    if (blockers.length) {
      let best = null;
      for (let gx = 0.1; gx <= 0.9; gx += 0.05) for (let gy = 0.1; gy <= 0.9; gy += 0.05) {
        const px = x0 + rw * gx, py = y0 + rh * gy;
        if (!fitsAt(px, py)) continue;
        const bx = [px - tw / 2, py - fs, px + tw / 2, py - fs + th2];
        const hit = blockers.some(b => bx[0] < b.fp[2] + 0.05 && bx[2] > b.fp[0] - 0.05 && bx[1] < b.fp[3] + 0.05 && bx[3] > b.fp[1] - 0.05);
        const sc = (hit ? -10 : 0) - Math.hypot(px - cx, py - cy);
        if (!best || sc > best.sc) best = { sc, px, py };
      }
      if (best && best.sc > -10) { cx = best.px; cy = best.py; }
    }
    const dly = 0.76 + (i / P.rooms.length) * 0.12;
    el.push(`<g ${font}${a(dly, dly + 0.08, 'fade')}>
      <text x="${X(cx)}" y="${Y(cy)}" text-anchor="middle" font-size="${fs.toFixed(3)}" font-weight="700" letter-spacing="0.01" fill="${INK}">${txt}</text>
      ${r.type !== 'duct' ? `<text x="${X(cx)}" y="${Y(cy + fs * 1.2)}" text-anchor="middle" font-size="${(fs * 0.74).toFixed(3)}" fill="${ACC}">${dims}</text>` : ''}
    </g>`);
  });
  // entry marker outside the main door
  if (P.mainDoor) {
    const o = P.mainDoor, w = o.w, mid = (o.from + o.to) / 2;
    const out = -o.swing; // main door swings inward
    const off = w.t / 2 + 0.25;
    const tip = w.horiz ? [mid, w.c + out * off] : [w.c + out * off, mid];
    const tail = w.horiz ? [mid, w.c + out * (off + 0.6)] : [w.c + out * (off + 0.6), mid];
    const dx = Math.sign(tip[0] - tail[0]), dy = Math.sign(tip[1] - tail[1]);
    const wing = (sgn) => [tip[0] - dx * 0.15 + (dy ? sgn * 0.13 : 0), tip[1] - dy * 0.15 + (dx ? sgn * 0.13 : 0)];
    const [w1, w2] = [wing(1), wing(-1)];
    const tp = w.horiz ? [mid + 0.18, w.c + out * (off + 0.5)] : [w.c + out * (off + 0.5), mid - 0.18];
    el.push(`<g ${font}${a(0.8, 0.9, 'fade')}><path d="M${X(tail[0])} ${Y(tail[1])}L${X(tip[0])} ${Y(tip[1])}M${X(w1[0])} ${Y(w1[1])}L${X(tip[0])} ${Y(tip[1])}L${X(w2[0])} ${Y(w2[1])}" stroke="${ACC}" stroke-width="0.035" fill="none"/>
      <text x="${X(tp[0])}" y="${Y(tp[1])}" font-size="0.17" fill="${ACC}" font-weight="700" letter-spacing="0.06">ENTRY</text></g>`);
  }

  // ---------- dimension chains ----------
  const dimLine = (pts, horiz, at, d0, d1) => {
    pts = [...new Set(pts.map(v => Math.round(v * 1000) / 1000))].sort((p, q) => p - q);
    if (pts.length < 2) return;
    let p = '';
    const tick = (u, v) => `M${X(u - 0.07)} ${Y(v + 0.07)}L${X(u + 0.07)} ${Y(v - 0.07)}`;
    if (horiz) {
      p += `M${X(pts[0])} ${Y(at)}H${X(pts[pts.length - 1])}`;
      for (const u of pts) p += tick(u, at) + `M${X(u)} ${Y(at - 0.12)}V${Y(at + 0.25)}`;
    } else {
      p += `M${X(at)} ${Y(pts[0])}V${Y(pts[pts.length - 1])}`;
      for (const v of pts) p += tick(at, v) + `M${X(at - 0.12)} ${Y(v)}H${X(at + 0.25)}`;
    }
    el.push(`<path d="${p}" stroke="${INK}" stroke-width="0.011" fill="none" pathLength="1"${a(d0, d1)}/>`);
    const txt = [];
    for (let i = 0; i < pts.length - 1; i++) {
      const m = (pts[i] + pts[i + 1]) / 2, len = pts[i + 1] - pts[i];
      if (len < 0.45) continue;
      const fs = Math.min(0.17, len / 4);
      const label = ftin(len);
      if (horiz) txt.push(`<text x="${X(m)}" y="${Y(at - 0.1)}" text-anchor="middle" font-size="${fs}" fill="${INK}">${label}</text>`);
      else txt.push(`<text x="${X(at - 0.1)}" y="${Y(m)}" text-anchor="middle" font-size="${fs}" fill="${INK}" transform="rotate(-90 ${X(at - 0.1)} ${Y(m)})">${label}</text>`);
    }
    el.push(`<g ${font}${a(d1 - 0.04, d1 + 0.06, 'fade')}>${txt.join('')}</g>`);
  };
  const E = 0.03;
  const topXs = [fx0, fx1], leftYs = [fy0, fy1];
  for (const w of P.walls) {
    if (!w.horiz && Math.abs(w.s0 - fy0) < E) topXs.push(w.c);
    if (w.horiz && Math.abs(w.s0 - fx0) < E) leftYs.push(w.c);
  }
  dimLine(topXs, true, by0 - 0.75, 0.6, 0.74);
  dimLine([fx0, fx1], true, by0 - 1.35, 0.64, 0.78);
  dimLine(leftYs, false, bx0 - 0.75, 0.62, 0.76);
  dimLine([fy0, fy1], false, bx0 - 1.35, 0.66, 0.8);

  // ---------- north arrow + scale ----------
  const nx = ox + bx1 + 1.0, ny = oy + by0 + 0.7;
  el.push(`<g ${font}${a(0.7, 0.82, 'fade')} transform="rotate(${P.north || 0} ${nx} ${ny})">
    <circle cx="${nx}" cy="${ny}" r="0.42" fill="none" stroke="${INK}" stroke-width="0.02"/>
    <path d="M${nx} ${ny - 0.54}L${nx + 0.17} ${ny + 0.26}L${nx} ${ny + 0.13}Z" fill="${INK}"/>
    <path d="M${nx} ${ny - 0.54}L${nx - 0.17} ${ny + 0.26}L${nx} ${ny + 0.13}Z" fill="none" stroke="${INK}" stroke-width="0.02"/>
    <text x="${nx}" y="${ny - 0.64}" text-anchor="middle" font-size="0.26" font-weight="700" fill="${INK}">N</text>
  </g>`);
  const sx = ox + bx0, sy = oy + by1 + 0.75;
  let sb = '';
  for (let i = 0; i < 5; i++) sb += `<rect x="${sx + i}" y="${sy}" width="1" height="0.1" fill="${i % 2 ? PAPER : INK}" stroke="${INK}" stroke-width="0.012"/>`;
  el.push(`<g ${font}${a(0.78, 0.9, 'fade')}>${sb}
    ${[0, 1, 2, 3, 4, 5].map(i => `<text x="${sx + i}" y="${sy + 0.36}" text-anchor="middle" font-size="0.17" fill="${INK}">${i}</text>`).join('')}
    <text x="${sx + 5.3}" y="${sy + 0.1}" font-size="0.17" fill="${INK}">m · SCALE 1:100</text></g>`);

  // ---------- title block ----------
  const tx = 0.95, ty = oy + by1 + 1.5, tw = W - 1.9, th = 3.4;
  const carpet = carpetArea(P), carpetB = carpetArea(P, true);
  const hasOut = P.rooms.some(r => r.outdoor);
  el.push(`<g ${font}${a(0.82, 1.0, 'fade')}>
    <rect x="${tx}" y="${ty}" width="${tw}" height="${th}" fill="none" stroke="${INK}" stroke-width="0.03"/>
    <path d="M${tx} ${ty + 1.25}H${tx + tw}M${tx + tw * 0.58} ${ty + 1.25}V${ty + th}" stroke="${INK}" stroke-width="0.015"/>
    <text x="${tx + 0.35}" y="${ty + 0.62}" font-size="${0.42 * Math.min(1.2, k)}" font-weight="700" fill="${INK}">${esc(bhkLabel(P))} · ${esc(title)}</text>
    <text x="${tx + 0.35}" y="${ty + 1.0}" font-size="0.2" fill="${ACC}" letter-spacing="0.05">${esc(project.toUpperCase())}${site.builder ? ' · ' + esc(site.builder.toUpperCase()) : ''}</text>
    <text x="${tx + 0.35}" y="${ty + 1.75}" font-size="0.19" fill="${SOFT}" letter-spacing="0.05">CARPET AREA</text>
    <text x="${tx + 0.35}" y="${ty + 2.35}" font-size="0.44" font-weight="700" fill="${INK}">${Math.round(carpet * 10.764)} sq ft</text>
    <text x="${tx + 0.35}" y="${ty + 2.8}" font-size="0.17" fill="${SOFT}">${carpet.toFixed(1)} m²${hasOut ? ` · ${Math.round(carpetB * 10.764)} sq ft with balcony` : ''}</text>
    <text x="${tx + 0.35}" y="${ty + 3.15}" font-size="0.15" fill="${SOFT}">Ceiling ${fmt1(P.ceiling)} m · Walls ${Math.round(P.wallThickness.external * 1000)} / ${Math.round(P.wallThickness.internal * 1000)} mm</text>
    <text x="${tx + tw * 0.58 + 0.3}" y="${ty + 1.75}" font-size="0.19" fill="${SOFT}" letter-spacing="0.05">SCALE</text>
    <text x="${tx + tw * 0.58 + 0.3}" y="${ty + 2.3}" font-size="0.3" font-weight="700" fill="${INK}">1 : 100</text>
    <text x="${tx + tw * 0.58 + 0.3}" y="${ty + 2.85}" font-size="0.15" fill="${SOFT}">Illustrative layout.</text>
    <text x="${tx + tw * 0.58 + 0.3}" y="${ty + 3.1}" font-size="0.15" fill="${SOFT}">Furniture not included.</text>
  </g>`);

  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" width="${opts.px || 1080}" height="${Math.round((opts.px || 1080) * H / W)}" preserveAspectRatio="xMidYMid meet">${el.join('\n')}</svg>`;
}

// apply a draw progress t (0..1) to an SVG element tree produced by planSVG
export function applyDraw(svgEl, t) {
  const ease = x => (x < 0.5 ? 2 * x * x : 1 - Math.pow(-2 * x + 2, 2) / 2);
  svgEl.querySelectorAll('[data-k]').forEach(n => {
    const s = +n.dataset.a, e = +n.dataset.b;
    const p = ease(Math.min(1, Math.max(0, (t - s) / Math.max(1e-4, e - s))));
    if (n.dataset.k === 'draw') {
      n.style.strokeDasharray = '1 1';
      n.style.strokeDashoffset = String(1 - p);
      n.style.opacity = p > 0 ? 1 : 0;
    } else n.style.opacity = String(p);
  });
}

// rasterise an SVG string to a canvas (for the 3D floor decal)
export function svgToCanvas(svg, w, h) {
  return new Promise((res, rej) => {
    const img = new Image();
    const url = URL.createObjectURL(new Blob([svg], { type: 'image/svg+xml' }));
    img.onload = () => {
      const c = document.createElement('canvas');
      c.width = w; c.height = h;
      c.getContext('2d').drawImage(img, 0, 0, w, h);
      URL.revokeObjectURL(url);
      res(c);
    };
    img.onerror = rej;
    img.src = url;
  });
}
