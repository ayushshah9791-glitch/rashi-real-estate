// Procedural canvas textures + material library. Every texture is code-drawn.
// All geometry in this project uses world-metre UVs, so texture.repeat = 1 / (metres covered by the canvas).
import * as THREE from 'three';

// ---------- noise ----------
const PERM = new Uint8Array(512);
{
  let s = 1337;
  const rnd = () => ((s = (s * 16807) % 2147483647) / 2147483647);
  const p = [...Array(256).keys()];
  for (let i = 255; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [p[i], p[j]] = [p[j], p[i]]; }
  for (let i = 0; i < 512; i++) PERM[i] = p[i & 255];
}
const fade = t => t * t * (3 - 2 * t);
function vnoise(x, y, period = 256) {
  const xi = Math.floor(x), yi = Math.floor(y);
  const xf = x - xi, yf = y - yi;
  const X0 = ((xi % period) + period) % period, Y0 = ((yi % period) + period) % period;
  const X1 = (X0 + 1) % period, Y1 = (Y0 + 1) % period;
  const h = (a, b) => PERM[(PERM[a & 255] + b) & 511] / 255;
  const u = fade(xf), v = fade(yf);
  const a = h(X0, Y0), b = h(X1, Y0), c = h(X0, Y1), d = h(X1, Y1);
  return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
}
// tileable fbm: x,y in [0, period)
export function fbm(x, y, oct = 4, period = 8) {
  let f = 0, amp = 0.5, fr = 1, norm = 0;
  for (let i = 0; i < oct; i++) { f += amp * vnoise(x * fr, y * fr, period * fr); norm += amp; amp *= 0.5; fr *= 2; }
  return f / norm;
}
export function seeded(seed) {
  let s = seed % 2147483647; if (s <= 0) s += 2147483646;
  return () => ((s = (s * 16807) % 2147483647) - 1) / 2147483646;
}

let MAX_ANISO = 8;
export function setAniso(a) { MAX_ANISO = a; }
const cache = {};

function makeCanvas(w, h = w) {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  return c;
}
function toTex(canvas, metres, srgb = true, repeatX = null) {
  const t = new THREE.CanvasTexture(canvas);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  if (Array.isArray(metres)) t.repeat.set(1 / metres[0], 1 / metres[1]);
  else t.repeat.set(1 / metres, 1 / metres);
  t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  t.anisotropy = MAX_ANISO;
  t.generateMipmaps = true;
  t.minFilter = THREE.LinearMipmapLinearFilter;
  return t;
}
// per-pixel painter: fn(u, v) -> [r,g,b] (0..255)
function paint(size, fn, h = size) {
  const c = makeCanvas(size, h);
  const ctx = c.getContext('2d');
  const img = ctx.createImageData(size, h);
  const d = img.data;
  for (let y = 0; y < h; y++) for (let x = 0; x < size; x++) {
    const col = fn(x / size, y / h, x, y);
    const i = (y * size + x) * 4;
    d[i] = col[0]; d[i + 1] = col[1]; d[i + 2] = col[2]; d[i + 3] = col[3] ?? 255;
  }
  ctx.putImageData(img, 0, 0);
  return c;
}
const mix = (a, b, t) => a + (b - a) * t;
const clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x));
const hex = h => [(h >> 16) & 255, (h >> 8) & 255, h & 255];
const rgb2hex = c => (Math.round(clamp(c[0], 0, 255)) << 16) | (Math.round(clamp(c[1], 0, 255)) << 8) | Math.round(clamp(c[2], 0, 255));
const mixc = (a, b, t) => [mix(a[0], b[0], t), mix(a[1], b[1], t), mix(a[2], b[2], t)];
// lighten (k > 0) or darken (k < 0) an [r,g,b]; warm shifts toward red/yellow
const shade = (c, k, warm = 0) => c.map((v, i) => clamp((k >= 0 ? v + (255 - v) * k : v * (1 + k)) + (i === 0 ? warm * 255 : i === 2 ? -warm * 255 : 0), 0, 255));
export const toHex = (v, dflt) => { if (v === undefined || v === null || v === '') return dflt; if (typeof v === 'number') return v; const m = /^#?([0-9a-f]{6})$/i.exec(String(v).trim()); return m ? parseInt(m[1], 16) : dflt; };

// ---------- textures ----------
function plasterTex() {
  // greyscale-ish modulation, multiplied by material colour
  return paint(512, (u, v) => {
    const n = fbm(u * 8, v * 8, 5, 8);
    const n2 = fbm(u * 32 + 3, v * 32 + 7, 3, 32);
    const g = 236 + (n - 0.5) * 22 + (n2 - 0.5) * 10;
    return [g, g, g];
  });
}
function plasterBump() {
  return paint(512, (u, v) => { const n = fbm(u * 24, v * 24, 4, 24) * 0.7 + fbm(u * 64, v * 64, 2, 64) * 0.3; const g = n * 255; return [g, g, g]; });
}
function limewashTex() {
  return paint(1024, (u, v) => {
    const n = fbm(u * 6, v * 6, 6, 6);
    const n2 = fbm(u * 3 + 9, v * 3 + 1, 4, 3);
    const g = 228 + (n - 0.5) * 50 + (n2 - 0.5) * 30;
    return [g, g, g];
  });
}

function marbleTex(baseHex = 0xe6ddcf) {
  // 2x2 tiles of 0.8 m (canvas covers 1.6 m), large-format vitrified with soft veins
  const S = 1024, tiles = 2;
  const base = hex(baseHex), warm = shade(base, -0.05, 0.02), veinCol = shade(base, -0.3, 0.03);
  const c = paint(S, (u, v, px, py) => {
    const tu = (u * tiles) % 1, tv = (v * tiles) % 1;
    const ti = Math.floor(u * tiles) + Math.floor(v * tiles) * 7;
    // book-matched-ish variation per tile
    const ox = ti * 1.37, oy = ti * 2.11;
    const n = fbm(tu * 3 + ox, tv * 3 + oy, 5, 64);
    const w = fbm(tu * 1.5 + oy, tv * 1.5 + ox, 3, 64);
    const vein = Math.abs(Math.sin((tu * 2.2 + tv * 1.1 + n * 2.8) * Math.PI));
    const vein2 = Math.abs(Math.sin((tu * 0.9 - tv * 2.6 + w * 3.5 + 0.3) * Math.PI));
    const vv = Math.pow(1 - vein, 9) * 0.32 + Math.pow(1 - vein2, 22) * 0.22 + Math.pow(1 - vein, 40) * 0.18;
    let col = mixc(base, warm, clamp(w * 1.4 - 0.35));
    col = mixc(col, veinCol, clamp(vv));
    const speck = fbm(tu * 90 + ox, tv * 90, 2, 512);
    const s = (speck - 0.5) * 10;
    // grout lines
    const gx = Math.min(tu, 1 - tu), gy = Math.min(tv, 1 - tv);
    const gr = Math.min(gx, gy) * S / tiles;
    const gl = gr < 1.6 ? 0.82 : gr < 2.6 ? 0.94 : 1;
    return [(col[0] + s) * gl, (col[1] + s) * gl, (col[2] + s) * gl];
  });
  return c;
}
function marbleRough() {
  const S = 512, tiles = 2;
  return paint(S, (u, v) => {
    const tu = (u * tiles) % 1, tv = (v * tiles) % 1;
    const gr = Math.min(Math.min(tu, 1 - tu), Math.min(tv, 1 - tv)) * S / tiles;
    const n = fbm(u * 16, v * 16, 3, 16);
    const r = gr < 1.5 ? 200 : 40 + n * 40;
    return [r, r, r];
  });
}

function oakTex(light = true, colHex = null) {
  // planks 0.19 m wide, canvas covers 2.4 m x 2.4 m
  const S = 1024, M = 2.4, pw = 0.19;
  const rows = Math.round(M / pw);
  const rnd = seeded(42);
  const rowOff = [...Array(rows)].map(() => rnd());
  const rowLen = [...Array(rows)].map(() => 0.9 + rnd() * 0.6);
  const tone = [...Array(rows * 6)].map(() => rnd());
  let A = light ? hex(0xcfa77a) : hex(0x8a5b3a), B = light ? hex(0xb88b5c) : hex(0x6d452b), C = light ? hex(0xe1bf94) : hex(0xa06c45);
  if (colHex !== null) { A = hex(colHex); B = shade(A, -0.14); C = shade(A, 0.1); }
  return paint(S, (u, v) => {
    const y = v * M, x = u * M;
    const r = Math.min(rows - 1, Math.floor(y / pw));
    const fy = (y - r * pw) / pw;
    const len = rowLen[r];
    const xs = x + rowOff[r] * len;
    const k = Math.floor(xs / len);
    const fx = (xs - k * len) / len;
    const t = tone[(r * 6 + (k % 6 + 6) % 6) % tone.length];
    let col = mixc(A, B, t * 0.8);
    col = mixc(col, C, clamp((t - 0.6) * 1.5));
    const grain = fbm(x * 1.2 + k * 3.1, fy * 18 + r * 5, 4, 64);
    const fine = Math.sin((fy * 40 + grain * 9) * Math.PI) * 0.5 + 0.5;
    const knot = fbm(x * 0.6 + r, y * 0.6, 3, 64);
    const g = 1 - fine * 0.09 - (grain - 0.5) * 0.18 - Math.max(0, knot - 0.72) * 0.6;
    col = col.map(cc => cc * g);
    // seams
    const edgeY = Math.min(fy, 1 - fy) * pw * S / M;
    const edgeX = Math.min(fx, 1 - fx) * len * S / M;
    const seam = edgeY < 1.1 || edgeX < 1.1 ? 0.62 : edgeY < 2 || edgeX < 2 ? 0.85 : 1;
    return col.map(cc => cc * seam);
  });
}
function woodGrainTex(base = 0x9b6b43, dark = 0x6d4528, scale = 1) {
  const A = hex(base), B = hex(dark);
  return paint(512, (u, v) => {
    const g = fbm(u * 2, v * 24, 4, 24);
    const rings = Math.sin((u * 8 + g * 6) * Math.PI) * 0.5 + 0.5;
    const col = mixc(A, B, clamp(rings * 0.55 + (g - 0.5) * 0.8));
    return col;
  });
}

function tileTex(tw, th, colA, colB, grout, opts = {}) {
  // canvas covers (nx*tw) x (ny*th) metres; returns [canvas, metres]
  const nx = opts.nx || 4, ny = opts.ny || 4, S = opts.size || 1024;
  const Mx = nx * tw, My = ny * th;
  const H = Math.round(S * My / Mx);
  const A = hex(colA), B = hex(colB), G = hex(grout);
  const rnd = seeded(opts.seed || 7);
  const tone = [...Array(nx * ny)].map(() => rnd());
  const gw = (opts.groutMm || 2.5) / 1000;
  const c = paint(S, (u, v) => {
    const x = u * Mx, y = v * My;
    let ix = Math.floor(x / tw);
    const iy = Math.floor(y / th);
    let xo = x;
    if (opts.stagger && iy % 2) { xo = (x + tw / 2) % Mx; ix = Math.floor(xo / tw); }
    const fx = xo - ix * tw, fy = y - iy * th;
    const d = Math.min(fx, tw - fx, fy, th - fy);
    const t = tone[(iy * nx + ix) % tone.length];
    let col = mixc(A, B, t * 0.6 + fbm(u * 6, v * 6, 3, 6) * 0.4);
    if (opts.speck) { const s = (fbm(u * 120, v * 120, 2, 256) - 0.5) * opts.speck; col = col.map(c => c + s); }
    if (d < gw) return G;
    if (d < gw * 1.8) return mixc(G, col, 0.6);
    return col;
  }, H);
  return [c, [Mx, My]];
}

function graniteTex(baseHex = 0x1c1c1e) {
  // black galaxy granite with gold flecks (any base colour)
  const rnd = seeded(9);
  const bc = hex(baseHex);
  const c = paint(512, (u, v) => {
    const n = fbm(u * 10, v * 10, 4, 10);
    const k = 0.75 + n * 0.5;
    return [Math.min(255, bc[0] * k + 6), Math.min(255, bc[1] * k + 6), Math.min(255, bc[2] * k + 7)];
  });
  const ctx = c.getContext('2d');
  for (let i = 0; i < 1400; i++) {
    const x = rnd() * 512, y = rnd() * 512, r = rnd() * 1.6 + 0.3;
    const gold = rnd() > 0.35;
    ctx.fillStyle = gold ? `rgba(${200 + rnd() * 50},${150 + rnd() * 50},${80 + rnd() * 40},${0.5 + rnd() * 0.5})` : `rgba(200,200,200,${0.3 + rnd() * 0.3})`;
    ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill();
  }
  return c;
}

function fabricTex(scale = 1) {
  // woven weave, greyscale
  return paint(512, (u, v, x, y) => {
    const wx = Math.sin(x * 0.9 * scale) * 0.5 + 0.5, wy = Math.sin(y * 0.9 * scale) * 0.5 + 0.5;
    const weave = ((Math.floor(x / 3) + Math.floor(y / 3)) % 2) ? wx : wy;
    const n = fbm(u * 40, v * 40, 3, 40);
    const slub = fbm(u * 4, v * 60, 2, 60);
    const g = 205 + weave * 30 + (n - 0.5) * 30 + (slub - 0.5) * 25;
    return [g, g, g];
  });
}
function fabricBump() {
  return paint(256, (u, v, x, y) => {
    const a = ((Math.floor(x / 2) + Math.floor(y / 2)) % 2) ? Math.sin(x * 1.5) : Math.sin(y * 1.5);
    const g = 128 + a * 100;
    return [g, g, g];
  });
}

function rugTex(kind) {
  const S = 1024;
  const c = makeCanvas(S, Math.round(S * 0.72));
  const ctx = c.getContext('2d');
  const W = c.width, H = c.height;
  if (kind === 'dhurrie') {
    ctx.fillStyle = '#ece1cf'; ctx.fillRect(0, 0, W, H);
    const ind = '#2f3e63', terra = '#b5553a', mus = '#d19a3a', cream = '#f4ecdd';
    // border bands
    const band = (o, w, col) => { ctx.strokeStyle = col; ctx.lineWidth = w; ctx.strokeRect(o, o, W - 2 * o, H - 2 * o); };
    band(28, 34, ind); band(58, 8, terra); band(78, 6, mus);
    // diamond field
    const cols = 7, rows = 4;
    const fx0 = 110, fy0 = 110, fw = W - 220, fh = H - 220;
    ctx.fillStyle = '#e4d6bf'; ctx.fillRect(fx0, fy0, fw, fh);
    for (let i = 0; i < cols; i++) for (let j = 0; j < rows; j++) {
      const cx = fx0 + (i + 0.5) * fw / cols, cy = fy0 + (j + 0.5) * fh / rows;
      const rx = fw / cols * 0.46, ry = fh / rows * 0.46;
      ctx.fillStyle = (i + j) % 2 ? ind : terra;
      ctx.beginPath(); ctx.moveTo(cx, cy - ry); ctx.lineTo(cx + rx, cy); ctx.lineTo(cx, cy + ry); ctx.lineTo(cx - rx, cy); ctx.closePath(); ctx.fill();
      ctx.fillStyle = cream;
      ctx.beginPath(); ctx.moveTo(cx, cy - ry * 0.55); ctx.lineTo(cx + rx * 0.55, cy); ctx.lineTo(cx, cy + ry * 0.55); ctx.lineTo(cx - rx * 0.55, cy); ctx.closePath(); ctx.fill();
      ctx.fillStyle = (i + j) % 2 ? mus : ind;
      ctx.beginPath(); ctx.moveTo(cx, cy - ry * 0.22); ctx.lineTo(cx + rx * 0.22, cy); ctx.lineTo(cx, cy + ry * 0.22); ctx.lineTo(cx - rx * 0.22, cy); ctx.closePath(); ctx.fill();
    }
    // tassel dots
    ctx.fillStyle = '#efe6d6';
    for (let x = 30; x < W - 30; x += 12) { ctx.fillRect(x, 4, 5, 18); ctx.fillRect(x, H - 22, 5, 18); }
  } else if (kind === 'mat') {
    ctx.fillStyle = '#6d5a43'; ctx.fillRect(0, 0, W, H);
    for (let y = 0; y < H; y += 6) { ctx.fillStyle = y % 12 ? '#7d6850' : '#5e4c38'; ctx.fillRect(0, y, W, 3); }
    ctx.strokeStyle = '#3a2f23'; ctx.lineWidth = 26; ctx.strokeRect(13, 13, W - 26, H - 26);
  } else {
    ctx.fillStyle = '#d9cdbb'; ctx.fillRect(0, 0, W, H);
    ctx.strokeStyle = '#c4b49c'; ctx.lineWidth = 22; ctx.strokeRect(40, 40, W - 80, H - 80);
  }
  // pile noise
  const img = ctx.getImageData(0, 0, W, H), d = img.data;
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const i = (y * W + x) * 4;
    const n = (fbm(x / W * 60, y / H * 45, 2, 512) - 0.5) * 34 + (((x + y) % 3) - 1) * 4;
    d[i] += n; d[i + 1] += n; d[i + 2] += n;
  }
  ctx.putImageData(img, 0, 0);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = MAX_ANISO;
  return t;
}

function artTex(kind) {
  const W = 768, H = 768;
  const c = makeCanvas(W, H);
  const ctx = c.getContext('2d');
  const rnd = seeded(kind.length * 99 + 5);
  if (kind === 'madhubani') {
    ctx.fillStyle = '#efe3c8'; ctx.fillRect(0, 0, W, H);
    ctx.strokeStyle = '#1d1a17'; ctx.lineWidth = 6;
    ctx.strokeRect(24, 24, W - 48, H - 48);
    // double-line border with hatch
    for (let i = 40; i < W - 40; i += 16) { ctx.beginPath(); ctx.moveTo(i, 30); ctx.lineTo(i + 8, 46); ctx.stroke(); ctx.beginPath(); ctx.moveTo(i, H - 30); ctx.lineTo(i + 8, H - 46); ctx.stroke(); }
    // two fish (Madhubani motif)
    const fish = (cx, cy, s, flip, col) => {
      ctx.save(); ctx.translate(cx, cy); ctx.scale(flip ? -s : s, s);
      ctx.fillStyle = col; ctx.strokeStyle = '#1d1a17'; ctx.lineWidth = 5 / s;
      ctx.beginPath(); ctx.moveTo(-160, 0); ctx.quadraticCurveTo(-40, -120, 110, -10); ctx.lineTo(170, -70); ctx.lineTo(160, 0); ctx.lineTo(170, 70); ctx.lineTo(110, 10); ctx.quadraticCurveTo(-40, 120, -160, 0); ctx.closePath(); ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#efe3c8'; ctx.beginPath(); ctx.arc(-105, -8, 16, 0, 7); ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#1d1a17'; ctx.beginPath(); ctx.arc(-105, -8, 6, 0, 7); ctx.fill();
      for (let k = -60; k < 90; k += 22) { ctx.beginPath(); ctx.arc(k, 0, 26, -1.2, 1.2); ctx.stroke(); }
      ctx.restore();
    };
    fish(W / 2, H * 0.36, 1.25, false, '#c8442f');
    fish(W / 2, H * 0.66, 1.25, true, '#2f6f9b');
    ctx.fillStyle = '#e1a92b';
    for (let i = 0; i < 18; i++) { ctx.beginPath(); ctx.arc(70 + rnd() * (W - 140), 70 + rnd() * (H - 140), 6, 0, 7); ctx.fill(); }
  } else if (kind === 'lotus') {
    const g = ctx.createLinearGradient(0, 0, 0, H); g.addColorStop(0, '#e9dfcd'); g.addColorStop(1, '#dccfb8');
    ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
    ctx.strokeStyle = '#a9773c'; ctx.lineWidth = 4;
    const cx = W / 2, cy = H * 0.62;
    for (let i = -3; i <= 3; i++) {
      ctx.save(); ctx.translate(cx, cy); ctx.rotate(i * 0.33);
      ctx.beginPath(); ctx.moveTo(0, 0); ctx.quadraticCurveTo(-70, -150, 0, -300 + Math.abs(i) * 40); ctx.quadraticCurveTo(70, -150, 0, 0); ctx.stroke();
      ctx.restore();
    }
    ctx.beginPath(); ctx.moveTo(cx - 260, cy + 30); ctx.quadraticCurveTo(cx, cy + 90, cx + 260, cy + 30); ctx.stroke();
    ctx.fillStyle = '#b8873f'; ctx.beginPath(); ctx.arc(W * 0.78, H * 0.22, 40, 0, 7); ctx.fill();
  } else if (kind === 'mountains') {
    const g = ctx.createLinearGradient(0, 0, 0, H); g.addColorStop(0, '#f2d7b6'); g.addColorStop(1, '#f6eadb');
    ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
    ctx.fillStyle = '#e48a5a'; ctx.beginPath(); ctx.arc(W * 0.66, H * 0.36, 70, 0, 7); ctx.fill();
    const layers = ['#9fb3b0', '#6f8d8c', '#3f5f62', '#29434a'];
    layers.forEach((col, i) => {
      ctx.fillStyle = col; ctx.beginPath(); ctx.moveTo(0, H);
      for (let x = 0; x <= W; x += 8) ctx.lineTo(x, H * (0.45 + i * 0.13) + Math.sin(x * 0.01 + i * 2) * 40 + Math.sin(x * 0.027 + i) * 20);
      ctx.lineTo(W, H); ctx.fill();
    });
  } else {
    ctx.fillStyle = '#ede5d8'; ctx.fillRect(0, 0, W, H);
    const cols = ['#c56a43', '#d9a441', '#2f4d5c', '#8e9f86', '#e8c9a7'];
    for (let i = 0; i < 9; i++) {
      ctx.fillStyle = cols[i % cols.length]; ctx.globalAlpha = 0.9;
      ctx.beginPath(); ctx.arc(rnd() * W, rnd() * H, 60 + rnd() * 160, rnd() * 6, rnd() * 6 + 2.5); ctx.lineTo(W / 2, H / 2); ctx.fill();
    }
    ctx.globalAlpha = 1;
  }
  // paper texture
  const img = ctx.getImageData(0, 0, W, H), d = img.data;
  for (let i = 0; i < d.length; i += 4) { const n = (Math.random() - 0.5) * 10; d[i] += n; d[i + 1] += n; d[i + 2] += n; }
  ctx.putImageData(img, 0, 0);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = MAX_ANISO;
  return t;
}

function caneTex() {
  return paint(256, (u, v, x, y) => {
    const a = Math.sin(x * 0.55) * Math.sin(y * 0.55);
    const b = Math.abs(((x + y) % 16) - 8) < 1.2 || Math.abs(((x - y + 512) % 16) - 8) < 1.2;
    const hole = (Math.abs(((x) % 16) - 8) > 5 && Math.abs(((y) % 16) - 8) > 5);
    const g = hole ? 70 : b ? 150 : 200 + a * 30;
    return [g * 1.0, g * 0.82, g * 0.55];
  });
}

function leafTex() {
  return paint(256, (u, v) => {
    const mid = Math.abs(u - 0.5);
    const vein = mid < 0.015 ? 1 : 0;
    const side = Math.abs(Math.sin((v * 12 + mid * 6) * Math.PI)) < 0.06 ? 0.4 : 0;
    const n = fbm(u * 8, v * 8, 3, 8);
    const base = mixc(hex(0x2f6b2f), hex(0x5d9440), clamp(n * 1.2 - 0.2 + (1 - v) * 0.3));
    return mixc(base, hex(0x9cc06a), vein * 0.6 + side * 0.3);
  });
}

function terracottaTex() {
  return paint(256, (u, v) => {
    const n = fbm(u * 12, v * 12, 4, 12);
    return mixc(hex(0xa4532f), hex(0xc8774a), n);
  });
}

function steelTex() {
  return paint(256, (u, v, x, y) => {
    const n = fbm(u * 2, v * 120, 2, 128);
    const g = 190 + (n - 0.5) * 60;
    return [g, g, g];
  });
}

// ---------- material library ----------
// palette = site.json "palette" (all optional). See plan.schema.md.
export function buildMaterials(renderer, palette = {}) {
  setAniso(Math.min(8, renderer.capabilities.getMaxAnisotropy()));
  const M = {};
  const pal = palette || {};
  const H = (k, d) => toHex(pal[k], d);
  const arr = (k, i, d) => toHex(Array.isArray(pal[k]) ? pal[k][i] : undefined, d);
  const std = (o) => new THREE.MeshStandardMaterial(o);
  const phys = (o) => new THREE.MeshPhysicalMaterial(o);

  const plaster = toTex(plasterTex(), 2.2);
  const pbump = toTex(plasterBump(), 1.2, false);
  const lime = toTex(limewashTex(), 3.0);

  // plaster map is ~0.93 grey, so lift the chosen paint colour slightly to land on it
  const paintCol = hx => { const c = new THREE.Color(hx); c.multiplyScalar(1.07); c.r = Math.min(1, c.r); c.g = Math.min(1, c.g); c.b = Math.min(1, c.b); return c; };
  M.paint = std({ color: paintCol(H('wall', 0xf3ece1)), map: plaster, bumpMap: pbump, bumpScale: 0.25, roughness: 0.92 });
  M.paintBed = std({ color: paintCol(H('bedroomWall', H('wall', 0xeee6dc))), map: plaster, bumpMap: pbump, bumpScale: 0.25, roughness: 0.92 });
  M.paint2 = M.paintBed;
  M.accent = std({ color: paintCol(H('accentWall', 0x4d6e66)), map: lime, bumpMap: pbump, bumpScale: 0.3, roughness: 0.95 });
  M.exterior = std({ color: H('exterior', 0xe7ddcc), map: plaster, bumpMap: pbump, bumpScale: 0.5, roughness: 0.95 });
  M.ceiling = std({ color: 0xfbf8f2, roughness: 0.95 });
  M.cap = std({ color: 0x36373f, roughness: 0.9 });
  M.slab = std({ color: 0xbdb6aa, map: plaster, roughness: 0.95 });

  // floors: kind = marble | wood | tile, each with an optional colour
  const mr = marbleRough();
  const floorMat = (kind, col) => {
    if (kind === 'wood') return std({ map: toTex(oakTex(true, toHex(col, null)), 2.4), roughness: 0.48, envMapIntensity: 0.9 });
    if (kind === 'tile') { const base = toHex(col, 0xd8cbb5); const [c, m] = tileTex(0.6, 0.6, base, rgb2hex(shade(hex(base), -0.05)), rgb2hex(shade(hex(base), -0.25)), { nx: 4, ny: 4, size: 1024, groutMm: 2.5, speck: 10 }); return std({ map: toTex(c, m), roughness: 0.45, envMapIntensity: 1.0 }); }
    return std({ map: toTex(marbleTex(toHex(col, 0xe6ddcf)), 1.6), roughnessMap: toTex(mr, 1.6, false), roughness: 1.0, metalness: 0, envMapIntensity: 1.2 });
  };
  M.floorMain = floorMat(pal.floor || 'marble', pal.floorColor);
  M.floorBed = (pal.bedroomFloor || pal.floor || 'marble') === (pal.floor || 'marble') && !pal.bedroomFloorColor ? M.floorMain : floorMat(pal.bedroomFloor || pal.floor || 'marble', pal.bedroomFloorColor);
  M.marble = M.floorMain; M.oak = M.floorBed;
  {
    const [c, m] = tileTex(0.3, 0.3, 0x9a9890, 0x8a8880, 0x5b5a56, { nx: 6, ny: 6, size: 512, groutMm: 3, speck: 14 });
    M.bathFloor = std({ map: toTex(c, m), roughness: 0.75 });
  }
  {
    const bt = H('bathTile', 0xe9e5de);
    const [c, m] = tileTex(0.3, 0.6, bt, rgb2hex(shade(hex(bt), -0.05)), rgb2hex(shade(hex(bt), -0.2)), { nx: 4, ny: 3, size: 512, groutMm: 2, stagger: false });
    M.bathTile = std({ map: toTex(c, m), roughness: 0.18, envMapIntensity: 1.1 });
  }
  {
    const [c, m] = tileTex(0.3, 0.6, 0xc9d1c8, 0xbcc6bd, 0xa7aea4, { nx: 4, ny: 3, size: 512, groutMm: 2 });
    M.bathTile2 = std({ map: toTex(c, m), roughness: 0.2, envMapIntensity: 1.1 });
  }
  {
    const kt = H('kitchenFloor', 0xd8cbb5);
    const [c, m] = tileTex(0.6, 0.6, kt, rgb2hex(shade(hex(kt), -0.05)), rgb2hex(shade(hex(kt), -0.22)), { nx: 4, ny: 4, size: 1024, groutMm: 2.5, speck: 10 });
    M.kitTile = std({ map: toTex(c, m), roughness: 0.55 });
  }
  {
    const [c, m] = tileTex(0.075, 0.3, 0xe9e2d6, 0xd9d0c2, 0xb8ad9d, { nx: 8, ny: 2, size: 512, groutMm: 1.5, stagger: true });
    M.backsplash = std({ map: toTex(c, m), roughness: 0.15, envMapIntensity: 1.2 });
  }
  {
    const [c, m] = tileTex(0.14, 0.6, 0x8d5a36, 0x9f6a43, 0x4a3020, { nx: 6, ny: 3, size: 512, groutMm: 6, stagger: true });
    M.deck = std({ map: toTex(c, m), roughness: 0.7 });
  }
  M.granite = std({ map: toTex(graniteTex(H('counter', 0x1c1c1e)), 0.9), roughness: 0.34, metalness: 0.0, envMapIntensity: 1.1 });
  M.graniteSill = M.granite;

  const fab = toTex(fabricTex(), 0.35), fabB = toTex(fabricBump(), 0.12, false);
  const F = (col, rough = 0.95) => std({ color: col, map: fab, bumpMap: fabB, bumpScale: 0.6, roughness: rough });
  M.sofa = F(H('sofa', 0xb9aa96));
  M.cushionMustard = F(arr('cushions', 0, 0xc9922f));
  M.cushionTerra = F(arr('cushions', 1, 0xa8553a));
  M.cushionTeal = F(arr('cushions', 2, 0x2f5b5c));
  M.cushionCream = F(arr('cushions', 3, 0xe6dccb));
  M.duvetA = F(arr('bedding', 0, 0xe8dfd1));
  M.duvetB = F(arr('bedding', 1, 0x9fb2c2));
  M.duvetSand = M.duvetA; M.duvetBlue = M.duvetB;
  M.throwRust = F(H('throw', 0xb0603d));
  M.headboard = F(arr('headboard', 0, 0x6b7562));
  M.headboard2 = F(arr('headboard', 1, 0x3e4d5c));
  M.curtain = phys({ color: 0xefe7da, map: fab, roughness: 1, side: THREE.DoubleSide, transparent: true, opacity: 0.82, sheen: 0.5, sheenColor: new THREE.Color(0xffffff) });
  M.drape = F(H('curtains', 0xc7b59a));
  M.drape.side = THREE.DoubleSide;

  const oakW = toTex(woodGrainTex(0xc9a072, 0xa77e54), 0.8);
  const wf = hex(H('woodFurniture', 0x6b4329));
  const walnutW = toTex(woodGrainTex(rgb2hex(wf), rgb2hex(shade(wf, -0.3))), 0.8);
  const teakW = toTex(woodGrainTex(0x8a5530, 0x5e3518), 0.7);
  M.woodLight = std({ map: oakW, roughness: 0.55 });
  M.walnut = std({ map: walnutW, roughness: 0.45 });
  M.teak = std({ map: teakW, roughness: 0.4 });
  M.doorWood = std({ map: toTex(woodGrainTex(0xd6bf9d, 0xc0a67f), 0.8), roughness: 0.5 });
  M.frameWood = std({ map: walnutW, roughness: 0.5 });

  M.cabinetGreen = std({ color: H('kitchenCabinet', 0x435246), roughness: 0.62 });
  M.cabinetOak = std({ map: oakW, roughness: 0.5 });
  M.laminateWhite = std({ color: 0xece7de, roughness: 0.35 });
  M.wardrobe = std({ color: 0xd9cfbf, roughness: 0.5 });
  M.wardrobe2 = std({ color: 0x9aa39a, roughness: 0.55 });

  const steel = toTex(steelTex(), 0.15, true);
  M.steel = std({ color: 0xd4d6d8, map: steel, metalness: 1.0, roughness: 0.32 });
  M.fridgeSteel = std({ color: 0xb9bcbf, metalness: 0.85, roughness: 0.38 });
  M.chrome = std({ color: 0xffffff, metalness: 1, roughness: 0.08 });
  M.brass = std({ color: 0xc9a25a, metalness: 1, roughness: 0.3 });
  M.blackMetal = std({ color: 0x1c1c1e, metalness: 0.6, roughness: 0.45 });
  M.alu = std({ color: 0x2b2a29, metalness: 0.7, roughness: 0.38 });
  M.whitePlastic = std({ color: 0xf2f2ef, roughness: 0.35 });
  M.ceramic = phys({ color: 0xfbfbf8, roughness: 0.08, clearcoat: 1, clearcoatRoughness: 0.05 });
  M.tvScreen = phys({ color: 0x050607, roughness: 0.12, metalness: 0.2, clearcoat: 1, clearcoatRoughness: 0.05 });
  M.blackGlass = phys({ color: 0x08090a, roughness: 0.05, clearcoat: 1 });
  M.mirror = std({ color: 0xdfe4e6, metalness: 1, roughness: 0.02, envMapIntensity: 1.4 });
  M.glass = phys({ color: 0xdfeee9, metalness: 0, roughness: 0.04, transparent: true, opacity: 0.16, envMapIntensity: 1.6, depthWrite: false, side: THREE.DoubleSide, specularIntensity: 1 });
  M.showerGlass = phys({ color: 0xe8f3f0, roughness: 0.06, transparent: true, opacity: 0.14, envMapIntensity: 1.5, depthWrite: false, side: THREE.DoubleSide });
  M.lampShade = std({ color: 0xf6ead2, roughness: 0.9, emissive: 0xffc77a, emissiveIntensity: 0.0, side: THREE.DoubleSide });
  M.pendantShade = std({ color: 0x2b2b2b, roughness: 0.4, metalness: 0.5, side: THREE.DoubleSide });
  M.pendantInner = std({ color: 0xfff1d6, emissive: 0xffd9a0, emissiveIntensity: 0.0, roughness: 0.6, side: THREE.BackSide });
  M.bulb = std({ color: 0xfff3dd, emissive: 0xffd28a, emissiveIntensity: 0.0 });
  M.downlight = std({ color: 0xf4f0e8, emissive: 0xffd9a8, emissiveIntensity: 0.0, roughness: 0.4 });
  M.flame = new THREE.MeshBasicMaterial({ color: 0xffb347, toneMapped: true });
  M.marigold = std({ color: 0xf29b1d, roughness: 0.8 });
  M.marigold2 = std({ color: 0xe8661a, roughness: 0.8 });
  M.leaf = std({ map: toTex(leafTex(), 1), roughness: 0.6, side: THREE.DoubleSide });
  M.leaf.map.repeat.set(1, 1);
  M.leafDark = std({ color: 0x2f5a2c, roughness: 0.6, side: THREE.DoubleSide });
  M.snake = std({ color: 0x3e6a37, roughness: 0.5, side: THREE.DoubleSide });
  M.soil = std({ color: 0x3b2a1e, roughness: 1 });
  M.terracotta = std({ map: toTex(terracottaTex(), 0.6), roughness: 0.85 });
  M.potWhite = std({ color: 0xe9e4da, roughness: 0.4 });
  M.potBlack = std({ color: 0x2a2a2a, roughness: 0.5 });
  M.cane = std({ map: toTex(caneTex(), 0.12), roughness: 0.7 });
  M.rope = std({ color: 0xcdb48a, roughness: 0.9 });
  M.stone = std({ color: 0xd9d1c3, roughness: 0.5 });
  M.rugMap = {};
  M.rug = k => (M.rugMap[k] ||= std({ map: rugTex(k), roughness: 1, bumpMap: fabB, bumpScale: 0.8 }));
  M.artMap = {};
  M.art = k => (M.artMap[k] ||= std({ map: artTex(k), roughness: 0.85 }));
  M.book = cols => cols.map(c => std({ color: c, roughness: 0.8 }));
  M.mattress = std({ color: 0xf2efe9, map: fab, roughness: 1 });
  M.sheet = F(0xf4f1ec);
  M.acBody = std({ color: 0xf4f4f1, roughness: 0.3 });
  M.fanBody = std({ color: 0xe9e5dc, roughness: 0.35, metalness: 0.2 });
  M.fanBlade = std({ color: 0xa9784d, roughness: 0.45 }); // wooden-finish blades
  M.diya = std({ color: 0xb8662e, roughness: 0.7 });
  M.redCloth = F(0x9e2a22);
  M.whiteGoods = std({ color: 0xeeeeec, roughness: 0.3 });
  M.counterWhite = std({ color: 0xf0ede6, roughness: 0.3 });
  return M;
}

// material keys per room type (floors / wall finish)
export function floorKeyOf(r) {
  if (r.floor) return { marble: 'floorMain', wood: 'floorBed', tile: 'kitTile', bath: 'bathFloor', deck: 'deck' }[r.floor] || 'floorMain';
  switch (r.type) {
    case 'bedroom': case 'dress': case 'study': return 'floorBed';
    case 'kitchen': return 'kitTile';
    case 'bath': case 'utility': case 'store': return 'bathFloor';
    case 'balcony': return 'deck';
    case 'duct': return 'slab';
    default: return 'floorMain';
  }
}
export function wallKeyOf(r) {
  if (r.type === 'bath') return 'bathTile';
  if (r.type === 'bedroom' || r.type === 'dress' || r.type === 'study') return 'paintBed';
  return 'paint';
}
