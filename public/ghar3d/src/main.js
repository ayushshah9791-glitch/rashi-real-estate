// Bootstrap: plan.json + site.json -> furnished, sunlit, walkable flat. Modes: Walk / Dollhouse / Plan.
// ?preview=1 turns off the render loop and exposes window.__view(name) + window.__report() for scripts/preview.py.
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { loadPlan, roomAt, wallIntervals, wallRect, carpetArea, bhkLabel, rInter } from './plancore.js';
import { buildMaterials } from './materials.js';
import { buildArchitecture } from './arch.js';
import { buildFurniture } from './furniture.js';
import { autoLayout, WALK_THROUGH } from './layout.js';
import { createRenderer, createLighting, sunVector } from './lighting.js';
import { planSVG, svgToCanvas, sheetFor } from './plansvg.js';
import { setupUI, buildColliders, WalkControls } from './ui.js';

const q = new URLSearchParams(location.search);
const PREVIEW = q.has('preview');
const EMBED = q.get('embed') === '1';
const MOBILE = matchMedia('(pointer: coarse)').matches || Math.min(innerWidth, innerHeight) < 560;
let QUALITY = q.get('q') || (PREVIEW ? 'high' : MOBILE ? 'low' : 'high');
if (PREVIEW) document.body.classList.add('preview');
if (EMBED) document.body.classList.add('embed');

const normalizeUnitSlug = raw => {
  if (!raw) return 'unit-a';
  const s = String(raw).trim().toLowerCase().replace(/\s+/g, '-');
  return s.startsWith('unit-') ? s : `unit-${s}`;
};
const UNIT_SLUG = normalizeUnitSlug(q.get('unit'));
const FLOOR_PARAM = Math.max(1, Math.min(6, Number(q.get('floor')) || 3));

const canvas = document.getElementById('c');
let W = innerWidth, H = innerHeight;
let DPR = PREVIEW ? devicePixelRatio : Math.min(devicePixelRatio, QUALITY === 'low' ? 1.4 : 2);

const status = t => { const el = document.getElementById('loadtxt'); if (el) el.textContent = t; };
let P;
try { P = await loadPlan(`./units/${UNIT_SLUG}/plan.json`, `./units/${UNIT_SLUG}/site.json`); }
catch (e) { status('Could not read unit floorplan — loading default Unit A…'); P = await loadPlan('./units/unit-a/plan.json', './units/unit-a/site.json'); }
const site = P.site;
site.floorNumber = FLOOR_PARAM;

// ---------- branding ----------
const accent = site.accent || '#ffcf6b';
document.documentElement.style.setProperty('--acc', accent);
const flat = site.flat || 'Flat', project = site.project || '';
document.title = `${flat}${project ? ' · ' + project : ''} · 3D walkthrough`;
const area = carpetArea(P);
const setText = (id, t) => { const el = document.getElementById(id); if (el) el.textContent = t; };
setText('l-project', project);
setText('l-flat', flat);
setText('l-meta', `${bhkLabel(P)} · ${Math.round(area * 10.764)} sq ft carpet`);
setText('l-builder', site.builder ? `by ${site.builder}` : '');
status(`Building ${flat}…`);
{
  const num = String(site.whatsapp || '').replace(/[^0-9]/g, '');
  const btn = document.getElementById('book');
  if (site.whatsappDemo) {
    // sample sites: show the button but never open a chat with a placeholder number
    btn.href = '#';
    btn.addEventListener('click', e => { e.preventDefault(); alert(site.whatsappDemo === true ? 'Demo: on your own site this button opens WhatsApp to your number with a ready "book a site visit" message.' : String(site.whatsappDemo)); });
  } else if (num.length >= 10) {
    const msg = site.whatsappMessage || `Hi${site.builder ? ' ' + site.builder : ''}, I just took the 3D walkthrough of ${flat}${project ? ' at ' + project : ''}. I would like to book a site visit.`;
    btn.href = `https://wa.me/${num}?text=${encodeURIComponent(msg)}`;
    if (site.bookLabel) btn.querySelector('span').textContent = site.bookLabel;
  } else btn.remove();
}

// ---------- scene ----------
const layout = autoLayout(P);
P.accentWalls = layout.accentWalls;
const renderer = createRenderer(canvas, { capture: PREVIEW, w: W, h: H, dpr: DPR });
const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(70, W / H, 0.05, 1500);
const M = buildMaterials(renderer, site.palette || {});
const arch = buildArchitecture(P, M);
scene.add(arch.root);
const furn = buildFurniture(P, M, layout.items);
scene.add(furn.root);
const L = createLighting(P, scene, renderer, camera, { capture: PREVIEW, quality: QUALITY, w: W, h: H, dpr: DPR });
const ui = setupUI(P);
const [CX, CZ] = P.centre;
const [bx0, by0, bx1, by1] = P.bounds;
const DIAG = Math.hypot(bx1 - bx0, by1 - by0);

arch.ceiling.traverse(o => { if (o.isMesh) { o.material = o.material.clone(); o.material.userData.fade = true; } });
const aboveCut = [];
scene.traverse(o => { if (o.userData.aboveCut) aboveCut.push(o); });
const cords = [];
furn.root.traverse(o => { if (o.userData.cord) cords.push(o); });

// ---------- sun ----------
const BEARING = { N: 0, NNE: 22.5, NE: 45, ENE: 67.5, E: 90, ESE: 112.5, SE: 135, SSE: 157.5, S: 180, SSW: 202.5, SW: 225, WSW: 247.5, W: 270, WNW: 292.5, NW: 315, NNW: 337.5 };
function azFromBearing(b) { return 180 - ((P.north || 0) + b); }
function pickSun() {
  const s = site.sun || {};
  const el = +(s.elevationDeg ?? s.elevation ?? 28);
  let from = s.from ?? 'auto';
  if (typeof from === 'string' && BEARING[from.toUpperCase()] !== undefined) return { az: azFromBearing(BEARING[from.toUpperCase()]), el };
  if (typeof from === 'number' || /^[0-9.]+$/.test(String(from))) return { az: azFromBearing(+from), el };
  // auto: the direction that sends the most sun through living / dining / bedroom windows
  let best = null;
  for (let b = 0; b < 360; b += 22.5) {
    const d = sunVector(azFromBearing(b), el);
    let sc = 0;
    for (const bm of L.beamDefs) {
      const dot = bm.N.dot(d); if (dot < 0.15) continue;
      const r = roomAt(P, bm.C.x - bm.N.x * 0.5, bm.C.z - bm.N.z * 0.5);
      const wgt = r && ['living', 'dining'].includes(r.type) ? 2 : r && r.type === 'bedroom' ? 1 : 0.5;
      sc += bm.halfW * bm.halfH * wgt * Math.min(dot, 0.75);
    }
    // gentle preference for a south-ish (Indian winter) sun when scores tie
    sc += 0.01 * Math.cos(THREE.MathUtils.degToRad(b - 160));
    if (!best || sc > best.sc) best = { sc, b };
  }
  return { az: azFromBearing(best.b), el };
}
const SUN = pickSun();
const DAY = { az: SUN.az, el: SUN.el, sun: 6.0, env: 0.26, hemi: 0.55, exposure: 1.0, bounce: 0.5, shafts: 0.2 };
const DOLL = { ...DAY, el: Math.max(36, SUN.el + 10), sun: 4.4, env: 0.42, hemi: 0.3, exposure: 0.92, bounce: 0.0, shafts: 0.0 };

// ---------- plan decal (naksha on the floor for Plan mode) ----------
const SH = sheetFor(P);
const DPX = 2048, DPY = Math.round(DPX * SH.H / SH.W);
const sheetCanvas = await svgToCanvas(planSVG(P, layout.items, { px: DPX }), DPX, DPY);
const linesCanvas = await svgToCanvas(planSVG(P, layout.items, { px: DPX, linesOnly: true }), DPX, DPY);
const sheetTex = new THREE.CanvasTexture(sheetCanvas); sheetTex.colorSpace = THREE.SRGBColorSpace; sheetTex.anisotropy = 16;
const linesTex = new THREE.CanvasTexture(linesCanvas); linesTex.colorSpace = THREE.SRGBColorSpace; linesTex.anisotropy = 16;
const decalGeo = new THREE.PlaneGeometry(SH.W, SH.H); decalGeo.rotateX(-Math.PI / 2);
const decal = new THREE.Mesh(decalGeo, new THREE.MeshBasicMaterial({ map: sheetTex, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2, fog: false }));
decal.position.set(-SH.ox + SH.W / 2, 0.004, -SH.oy + SH.H / 2);
decal.userData.noAO = true; decal.renderOrder = 1;
const lines = new THREE.Mesh(decalGeo, new THREE.MeshBasicMaterial({ map: linesTex, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3, fog: false }));
lines.position.copy(decal.position); lines.position.y = 0.006; lines.userData.noAO = true; lines.renderOrder = 2;
scene.add(decal, lines);

// ---------- measuring tapes (Plan mode) ----------
function tapeLabel(text) {
  const c = document.createElement('canvas'); c.width = 360; c.height = 120;
  const x = c.getContext('2d');
  x.fillStyle = '#ffd23f'; x.beginPath(); x.roundRect(6, 10, 348, 100, 22); x.fill();
  x.strokeStyle = '#1b1a18'; x.lineWidth = 5; x.stroke();
  x.fillStyle = '#1b1a18'; x.font = '700 58px "Avenir Next", "Helvetica Neue", Arial'; x.textAlign = 'center'; x.textBaseline = 'middle';
  x.fillText(text, 180, 62);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: t, depthTest: false, transparent: true, fog: false }));
  s.scale.set(1.3, 0.43, 1); s.renderOrder = 20;
  return s;
}
const tapeMat = new THREE.MeshBasicMaterial({ color: 0xffd23f, fog: false });
const tapeDark = new THREE.MeshBasicMaterial({ color: 0x1b1a18, fog: false });
const tapes = [];
function addTape(a, b, y, text) {
  const g = new THREE.Group();
  const A = new THREE.Vector3(...a), Bv = new THREE.Vector3(...b);
  const len = A.distanceTo(Bv);
  const dir = Bv.clone().sub(A).normalize();
  const bar = new THREE.Mesh(new THREE.BoxGeometry(len, 0.03, 0.07), tapeMat);
  bar.geometry.translate(len / 2, 0, 0);
  const holder = new THREE.Group(); holder.position.copy(A); holder.position.y = y;
  holder.rotation.y = -Math.atan2(dir.z, dir.x);
  holder.add(bar);
  for (let s = 0; s <= len + 1e-3; s += 0.5) { const tk = new THREE.Mesh(new THREE.BoxGeometry(0.018, 0.032, 0.05), tapeDark); tk.position.set(s, 0.003, 0); holder.add(tk); }
  for (const s of [0, len]) { const end = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.3, 0.08), tapeMat); end.position.set(s, -0.13, 0); holder.add(end); }
  g.add(holder);
  const lbl = tapeLabel(text);
  lbl.position.copy(A.clone().add(Bv).multiplyScalar(0.5)); lbl.position.y = y + 0.55;
  g.add(lbl);
  g.userData = { bar, lbl, len, holder };
  g.traverse(o => { o.userData.noAO = true; o.castShadow = false; });
  scene.add(g);
  tapes.push(g);
}
{
  const ftin = m => { let i = Math.round(m / 0.0254); const f = Math.floor(i / 12); return `${f}'${i - f * 12}"`; };
  const pick = t => P.rooms.filter(r => r.type === t && !r.partOf).sort((a, b) => (b.clear[2] - b.clear[0]) * (b.clear[3] - b.clear[1]) - (a.clear[2] - a.clear[0]) * (a.clear[3] - a.clear[1]))[0];
  const tapeY = P.cutHeight + 0.07;
  const rs = [pick('living'), pick('bedroom'), pick('kitchen')].filter(Boolean);
  rs.forEach((r, i) => {
    const c = r.clear;
    if (i % 2 === 0) addTape([c[0], 0, c[1] + 0.06], [c[2], 0, c[1] + 0.06], tapeY, ftin(c[2] - c[0]));
    else addTape([c[0] + 0.06, 0, c[1]], [c[0] + 0.06, 0, c[3]], tapeY, ftin(c[3] - c[1]));
  });
}

// ---------- state ----------
const clamp01 = x => Math.max(0, Math.min(1, x));
const smooth = x => { x = clamp01(x); return x * x * (3 - 2 * x); };
const easeInOutCubic = x => { x = clamp01(x); return x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2; };
const easeOutCubic = x => 1 - Math.pow(1 - clamp01(x), 3);
const range = (t, a, b) => clamp01((t - a) / (b - a));
const popCurve = x => { x = clamp01(x); const c1 = 1.4, c3 = c1 + 1; return 1 + c3 * Math.pow(x - 1, 3) + c1 * Math.pow(x - 1, 2); };

const fans = furn.items.filter(g => g.userData.type === 'fan');
const curtains = []; furn.root.traverse(o => { if (o.userData.update) curtains.push(o); });
const flames = []; furn.root.traverse(o => { if (o.userData.flame) flames.push(o); });
const ceilingMats = []; arch.ceiling.traverse(o => { if (o.isMesh) ceilingMats.push(o.material); });
let lastLook = null;
const SKY = { z: 0x5f93cf, h: 0xf6ead8, g: 0xd9d2c4, b: 1.6, fog: 0xe9e2d6, studio: 0xe9e3d8 };
{
  const su = L.sky.material.uniforms;
  su.uZenith.value.set(SKY.z); su.uHorizon.value.set(SKY.h); su.uGround.value.set(SKY.g); su.uBright.value = SKY.b;
  su.uSunCol.value.set(0xffdba8); scene.fog.color.set(SKY.fog); L.studio.material.color.set(SKY.studio);
  L.shafts.uniforms.uSunCol.value.set(0xffd9a8);
}
function setLook(look) {
  const key = JSON.stringify(look);
  if (key === lastLook) return;
  lastLook = key;
  L.setSun(look.az, look.el, look.sun);
  L.sun.color.set(0xfff0dc);
  scene.environmentIntensity = look.env;
  L.hemi.intensity = look.hemi;
  renderer.toneMappingExposure = look.exposure;
  for (const b of L.bounce) b.intensity = look.bounce * 1.6;
  L.shafts.uniforms.uIntensity.value = look.shafts;
}
const base = () => ({ rise: 1, furn: 1, cut: false, ceiling: 1, studio: false, city: true, decal: 0, lines: 0, look: DAY, fov: 70, tapes: 0, dust: 1 });

function apply(st, t) {
  setLook(st.look);
  for (const w of arch.walls) {
    const k = easeInOutCubic(clamp01(st.rise * 1.7 - w.userData.delay * 0.7));
    w.scale.y = Math.max(1e-4, k);
    w.visible = k > 0.002;
    w.getObjectByName('upper').visible = !st.cut;
  }
  for (const g of furn.items) {
    const raw = clamp01(st.furn * 1.6 - g.userData.delay * 0.6);
    if (g.userData.ceilingItem) { const s = Math.max(1e-4, popCurve(raw)); g.scale.setScalar(s); g.position.y = P.H * (1 - s); }
    else g.scale.y = Math.max(1e-4, raw >= 1 ? 1 : popCurve(raw));
    g.visible = raw > 0.003;
  }
  for (const o of aboveCut) { if (o === arch.ceiling || o.name === 'upper') continue; o.visible = o.visible && !st.cut; if (!st.cut && o.userData.type !== 'ac') o.visible = true; }
  for (const g of furn.items) if (g.userData.type === 'ac' || g.userData.type === 'fan') g.visible = g.visible && !st.cut;
  for (const c of cords) {
    const { top, bottom } = c.userData.cord;
    const t2 = st.cut ? Math.min(top, P.cutHeight) : top;
    c.scale.y = (t2 - bottom) / (top - bottom);
    c.position.y = bottom + (t2 - bottom) / 2;
  }
  const co = st.cut ? 0 : st.ceiling;
  arch.ceiling.visible = co > 0.01;
  for (const m of ceilingMats) { const tr = co < 0.999; if (m.transparent !== tr) { m.transparent = tr; m.needsUpdate = true; } m.opacity = co; m.depthWrite = !tr; }
  L.studio.visible = st.studio;
  L.city.visible = st.city;
  decal.visible = st.decal > 0.001; decal.material.opacity = st.decal;
  lines.visible = st.lines > 0.001; lines.material.opacity = st.lines;
  L.dust.visible = st.dust > 0.01; L.dust.material.uniforms.uOpacity.value = st.dust;
  L.shafts.enabled = !st.cut && st.look.shafts > 0;
  tapes.forEach((g, i) => {
    const p = range(st.tapes, i * 0.18, i * 0.18 + 0.4), pl = range(st.tapes, i * 0.18 + 0.3, i * 0.18 + 0.55);
    g.visible = p > 0;
    g.userData.holder.scale.set(Math.max(1e-3, easeOutCubic(p)), 1, 1);
    const s = popCurve(pl);
    g.userData.lbl.scale.set(1.3 * s, 0.43 * s, 1);
    g.userData.lbl.visible = pl > 0;
  });
  for (const f of fans) f.userData.spin.rotation.y = t * Math.PI * 2 * 0.7;
  for (const c of curtains) c.userData.update(t);
  for (const fl of flames) fl.scale.set(1, 1 + 0.18 * Math.sin(t * 13.1 + fl.position.x * 40) + 0.08 * Math.sin(t * 31.7), 1);
  if (st.cam) {
    camera.fov = st.fov;
    camera.position.copy(st.cam.pos);
    camera.up.copy(st.cam.up || new THREE.Vector3(0, 1, 0));
    camera.lookAt(st.cam.target);
    camera.updateProjectionMatrix();
  }
  const p = camera.position;
  const dir = new THREE.Vector3(); camera.getWorldDirection(dir);
  ui.setDot(p.x, p.z, THREE.MathUtils.radToDeg(Math.atan2(dir.x, -dir.z)));
}
function render(t) { camera.updateMatrixWorld(); L.update(camera, t); L.composer.render(); }

// orbit camera around the flat
const V = (x, y, z) => new THREE.Vector3(x, y, z);
// distance that fits the whole flat (bounding circle) in both the vertical and horizontal field of view
const dollDist = (fov = 38) => { const v = THREE.MathUtils.degToRad(fov / 2), h = Math.atan(Math.tan(v) * camera.aspect); return (DIAG * 0.5 + 0.6) / Math.sin(Math.min(v, h)) * 0.78; };
function orbitCam(azDeg, elDeg, r, c = V(CX, 0.4, CZ)) {
  const a = THREE.MathUtils.degToRad(azDeg), e = THREE.MathUtils.degToRad(elDeg);
  return { pos: V(c.x + Math.sin(a) * Math.cos(e) * r, c.y + Math.sin(e) * r, c.z + Math.cos(a) * Math.cos(e) * r), target: c.clone() };
}
// Plan mode: naksha on the floor, walls rise, furniture pops in, tapes measure
function planFrame(t) {
  const st = base();
  st.fov = 40;
  const k = easeInOutCubic(t / 5);
  const r = dollDist() * 1.02 * (38 / 40) - DIAG * 0.08 * k;
  st.cam = orbitCam(150 + 18 * k, 62 - 8 * k, r, V(CX, 0.2, CZ));
  st.cut = true; st.ceiling = 0; st.studio = true; st.city = false;
  st.decal = 1 - smooth(range(t, 1.3, 2.6));
  st.lines = 1 - smooth(range(t, 2.6, 3.6));
  st.rise = range(t, 0.45, 2.6);
  st.furn = range(t, 2.2, 3.9);
  st.tapes = range(t, 2.0, 4.6) * (1 - range(t, 6.0, 6.5));
  st.look = { ...DOLL };
  st.dust = 0;
  return st;
}

// ---------- walk start + colliders ----------
const walkRects = layout.items.filter(i => i.fp && !WALK_THROUGH.has(i.type)).map(i => i.fp);
const extra = [...layout.colliders];
if (P.mainDoor && !P.mainDoor.open) { const o = P.mainDoor, w = o.w; extra.push(w.horiz ? [o.from, w.c - w.t / 2, o.to, w.c + w.t / 2] : [w.c - w.t / 2, o.from, w.c + w.t / 2, o.to]); }
const colliders = buildColliders(P, walkRects, extra);
function walkStart() {
  const o = P.mainDoor;
  if (o) {
    const w = o.w, mid = (o.from + o.to) / 2, inw = o.swing || 1;
    const pos = w.horiz ? V(mid, 1.6, w.c + inw * 0.95) : V(w.c + inw * 0.95, 1.6, mid);
    const tgt = w.horiz ? V(mid, 1.45, w.c + inw * 4) : V(w.c + inw * 4, 1.45, mid);
    return { pos, tgt };
  }
  const lv = P.rooms.find(r => r.type === 'living') || P.rooms[0];
  const c = lv.clear;
  return { pos: V((c[0] + c[2]) / 2, 1.6, (c[1] + c[3]) / 2), tgt: V(c[2], 1.45, (c[1] + c[3]) / 2) };
}

// ---------- eye-level room view (preview + "jump to room") ----------
function roomView(r) {
  const [x0, y0, x1, y1] = r.clear;
  const rw = x1 - x0, rh = y1 - y0;
  const small = rw * rh < 5;
  const ins = Math.min(0.45, rw * 0.22, rh * 0.22);
  const solids = layout.items.filter(i => i.fp && !WALK_THROUGH.has(i.type));
  const cands = [];
  for (const fx of [0, 0.5, 1]) for (const fy of [0, 0.5, 1]) {
    if (fx === 0.5 && fy === 0.5) continue;
    cands.push([x0 + ins + (rw - 2 * ins) * fx, y0 + ins + (rh - 2 * ins) * fy]);
  }
  let best = null;
  const cen = [(x0 + x1) / 2, (y0 + y1) / 2];
  for (const [cx, cy] of cands) {
    const pr = [cx - 0.3, cy - 0.3, cx + 0.3, cy + 0.3];
    if (solids.some(s => rInter(pr, s.fp))) continue;
    // look through the centre toward the far side of the room
    const dx = cen[0] - cx, dy = cen[1] - cy, dl = Math.hypot(dx, dy) || 1;
    const far = Math.min(Math.hypot(rw, rh), dl * 2);
    const look = [cx + dx / dl * far * 0.75, cy + dy / dl * far * 0.75];
    let sc = dl * 1.5;
    // tall furniture right next to the camera blocks the view
    for (const s of solids) { const f = s.fp; const d = Math.hypot(Math.max(f[0] - cx, 0, cx - f[2]), Math.max(f[1] - cy, 0, cy - f[3])); if (d < 0.65 && ['wardrobe', 'fridge', 'bookshelf', 'shoeCabinet'].includes(s.type)) sc -= 5; else if (d < 0.4) sc -= 1; }
    // prefer facing daylight and the room's main furniture
    for (const bm of L.beamDefs) { if (roomAt(P, bm.C.x - bm.N.x * 0.4, bm.C.z - bm.N.z * 0.4) !== r) continue; const wx = bm.C.x - cx, wz = bm.C.z - cy; sc += 0.6 * (wx * dx + wz * dy) / (Math.hypot(wx, wz) * dl + 1e-6); }
    for (const s of solids) { if (s.room !== r.id || !['bed', 'sofa', 'tvUnit', 'kitchenRun', 'diningTable', 'wc', 'vanity'].includes(s.type)) continue; const mx = (s.fp[0] + s.fp[2]) / 2 - cx, my = (s.fp[1] + s.fp[3]) / 2 - cy; sc += 0.8 * (mx * dx + my * dy) / (Math.hypot(mx, my) * dl + 1e-6); }
    if (!best || sc > best.sc) best = { sc, pos: V(cx, small ? 1.45 : 1.5, cy), target: V(look[0], small ? 0.8 : 0.95, look[1]) };
  }
  if (!best) best = { pos: V(cen[0], 1.5, cen[1]), target: V(x1, 1.0, cen[1]) };
  return { cam: { pos: best.pos, target: best.target }, fov: small ? 86 : 76 };
}

// ---------- preview API ----------
function topDown() {
  const fov = 30, fovR = THREE.MathUtils.degToRad(fov / 2);
  const pw = bx1 - bx0 + 1.2, ph = by1 - by0 + 1.2;
  const hgt = Math.max(ph, pw / camera.aspect) / (2 * Math.tan(fovR));
  return { pos: V(CX, hgt, CZ + 0.0001), target: V(CX, 0, CZ), up: V(0, 0, -1), fov };
}
const VIEWS = {
  plan: () => { const st = base(); const c = topDown(); st.cam = c; st.fov = c.fov; st.cut = true; st.ceiling = 0; st.studio = true; st.city = false; st.look = { ...DOLL, el: 62 }; st.dust = 0; return st; },
  dollhouse: () => { const st = base(); st.fov = 38; st.cam = orbitCam(35 + 180 + (P.north || 0) * 0, 54, dollDist()); st.cut = true; st.ceiling = 0; st.studio = true; st.city = false; st.look = { ...DOLL }; st.dust = 0; return st; },
  dollhouse2: () => { const st = VIEWS.dollhouse(); st.cam = orbitCam(35 + 30, 50, dollDist()); return st; },
  naksha: () => { const st = planFrame(0.0); st.cam = topDown(); st.fov = 30; st.rise = 0; st.furn = 0; st.decal = 1; st.lines = 1; return st; },
  walk: () => { const st = base(); const s = walkStart(); st.cam = { pos: s.pos, target: s.tgt }; return st; },
};
for (const r of P.rooms) VIEWS['room:' + r.id] = () => { const st = base(); const v = roomView(r); st.cam = v.cam; st.fov = v.fov; return st; };
window.__views = () => Object.keys(VIEWS);
window.__view = (name, t = 2.0) => {
  const f = VIEWS[name] || (name.startsWith('planmode:') ? () => planFrame(+name.split(':')[1]) : null);
  if (!f) throw new Error('unknown view ' + name);
  apply(f(), t); render(t); return true;
};
// self-check: furniture that clips walls, leaves its room or overlaps other furniture
window.__report = () => {
  const wallRects = [];
  for (const w of P.walls) for (const iv of wallIntervals(w)) wallRects.push({ id: w.id, r: wallRect(w, iv.s0, iv.s1) });
  const clips = [], outside = [], overlaps = [];
  const tol = 0.02;
  const skipClip = new Set(['curtains', 'railing', 'rug', 'fan', 'pendants']);
  const box = new THREE.Box3();
  for (const g of furn.items) {
    const ty = g.userData.type, spec = g.userData.spec;
    if (skipClip.has(ty)) continue;
    g.updateMatrixWorld(true);
    let worst = 0, wall = null;
    let out = 0;
    const room = spec.room ? P.roomMap[spec.room] : null;
    g.traverse(o => {
      if (!o.isMesh || !o.visible) return;
      box.setFromObject(o);
      if (box.max.y < 0.02) return;
      const pr = [box.min.x, box.min.z, box.max.x, box.max.z];
      for (const w of wallRects) {
        const ix = Math.min(pr[2], w.r[2]) - Math.max(pr[0], w.r[0]), iz = Math.min(pr[3], w.r[3]) - Math.max(pr[1], w.r[1]);
        const pen = Math.min(ix, iz);
        if (ix > 0 && iz > 0 && pen > worst) { worst = pen; wall = w.id; }
      }
      if (room && !['tvUnit', 'ac', 'art', 'kitchenRun', 'sillHerbs', 'pooja'].includes(ty)) {
        const c = room.clear;
        out = Math.max(out, c[0] - pr[0], c[1] - pr[1], pr[2] - c[2], pr[3] - c[3]);
      }
    });
    if (worst > tol) clips.push({ type: ty, room: spec.room, wall, depth_m: +worst.toFixed(3) });
    if (out > 0.04) outside.push({ type: ty, room: spec.room, by_m: +out.toFixed(3) });
  }
  const fl = layout.items.filter(i => i.fp && !WALK_THROUGH.has(i.type));
  for (let i = 0; i < fl.length; i++) for (let j = i + 1; j < fl.length; j++) {
    const a = fl[i].fp, b = fl[j].fp;
    const ix = Math.min(a[2], b[2]) - Math.max(a[0], b[0]), iz = Math.min(a[3], b[3]) - Math.max(a[1], b[1]);
    if (ix > 0.03 && iz > 0.03) overlaps.push({ a: fl[i].type, b: fl[j].type, room: fl[i].room });
  }
  return { rooms: layout.report, clips, outside, overlaps, sun: SUN, items: layout.items.length, quality: QUALITY, renderer: (() => { const gl = renderer.getContext(); const e = gl.getExtension('WEBGL_debug_renderer_info'); return e ? gl.getParameter(e.UNMASKED_RENDERER_WEBGL) : 'unknown'; })() };
};
window.__layout = layout;
// free camera for scripted captures: __pose({pos:[x,y,z], target:[x,y,z], fov, doll, plan, t})
// doll: dollhouse look (walls cut, studio floor); plan: Plan→3D animation time in seconds
window.__pose = (o) => {
  const t = o.t || 0;
  const st = o.plan !== undefined ? planFrame(o.plan) : base();
  if (o.doll) { st.cut = true; st.ceiling = 0; st.studio = true; st.city = false; st.look = { ...DOLL }; st.dust = 0; }
  if (o.pos) { st.cam = { pos: V(...o.pos), target: V(...o.target), up: o.up ? V(...o.up) : undefined }; st.fov = o.fov || 70; }
  // ui: show the real walk UI (chip, minimap, joystick) in a capture
  document.body.classList.toggle('preview', !o.ui);
  if (o.ui) { document.body.classList.remove('mode-landing'); document.body.classList.add('mode-walk'); ui.show(true); const r = roomAt(P, st.cam ? st.cam.pos.x : CX, st.cam ? st.cam.pos.z : CZ); ui.setChip(r ? r.name : ''); ui.setJoy(o.joy?.[0] || 0, o.joy?.[1] || 0); ui.setHint(o.hint ?? 0); for (const b of ui.el.modes.querySelectorAll('button')) b.classList.toggle('on', b.dataset.mode === 'walk'); }
  apply(st, t); render(t); return true;
};
// geometry for capture scripts: centre, bounds, dollhouse distance, walk start, eye-level view per room
window.__geo = () => ({
  centre: [CX, CZ], bounds: P.bounds, diag: DIAG, dollDist: dollDist(), north: P.north || 0,
  walk: (() => { const s = walkStart(); return { pos: s.pos.toArray(), target: s.tgt.toArray() }; })(),
  rooms: Object.fromEntries(P.rooms.filter(r => !r.partOf).map(r => { const v = roomView(r); return [r.id, { name: r.name, type: r.type, clear: r.clear, pos: v.cam.pos.toArray(), target: v.cam.target.toArray(), fov: v.fov }]; })),
});

// warm up
apply(VIEWS.walk(), 0); render(0);
window.__ready = true;
const loading = document.getElementById('loading');
if (PREVIEW) { loading.remove(); document.getElementById('landing')?.remove(); }
else { loading.style.opacity = 0; setTimeout(() => loading.remove(), 700); }

// ---------- live modes ----------
if (!PREVIEW) {
  let mode = 'landing';
  const walk = new WalkControls(camera, canvas, ui, colliders);
  const s0 = walkStart();
  walk.setFrom(s0.pos, s0.tgt);
  const orbit = new OrbitControls(camera, canvas);
  orbit.target.set(CX, 0.4, CZ); orbit.enableDamping = true; orbit.maxPolarAngle = 1.25; orbit.minDistance = DIAG * 0.45; orbit.maxDistance = DIAG * 4;
  orbit.enabled = false;
  let planT = 0, landT = 0;
  const landing = document.getElementById('landing');
  const setMode = m => {
    mode = m;
    document.body.className = document.body.className.replace(/mode-\w+/g, '').trim() + ' mode-' + m;
    for (const b of ui.el.modes.querySelectorAll('button')) b.classList.toggle('on', b.dataset.mode === m);
    orbit.enabled = m === 'dollhouse';
    walk.enabled = m === 'walk';
    if (m === 'dollhouse') { camera.up.set(0, 1, 0); const c = orbitCam(215, 52, dollDist()); camera.position.copy(c.pos); orbit.update(); }
    if (m === 'plan') planT = 0;
    if (m !== 'landing' && landing) { landing.classList.add('gone'); setTimeout(() => landing.remove(), 600); }
    ui.show(m === 'walk');
  };
  ui.el.modes.addEventListener('click', e => { const b = e.target.closest('button'); if (b) setMode(b.dataset.mode); });
  document.getElementById('l-walk')?.addEventListener('click', () => setMode('walk'));
  document.getElementById('l-doll')?.addEventListener('click', () => setMode('dollhouse'));
  document.getElementById('l-plan')?.addEventListener('click', () => setMode('plan'));
  const qm = q.get('mode');
  const startRoom = q.get('room');
  setMode(qm && ['walk', 'dollhouse', 'plan'].includes(qm) ? qm : (EMBED ? 'plan' : 'landing'));

  // Populate unit switcher & room quick-jump strip
  fetch('./units/index.json')
    .then(r => r.ok ? r.json() : [])
    .then(list => {
      const sel = document.getElementById('unitSelect');
      if (!sel || !Array.isArray(list) || !list.length) return;
      sel.innerHTML = list.map(u => `<option value="${u.slug}" ${u.slug === UNIT_SLUG ? 'selected' : ''}>${u.block} · ${u.id} (${u.bhk})</option>`).join('');
      sel.addEventListener('change', () => {
        const next = new URL(location.href);
        next.searchParams.set('unit', sel.value);
        next.searchParams.set('floor', String(FLOOR_PARAM));
        next.searchParams.set('mode', mode === 'landing' ? 'dollhouse' : mode);
        location.href = next.toString();
      });
    })
    .catch(() => {});

  const roomJumpEl = document.getElementById('roomJump');
  const jumpRooms = P.rooms.filter(r => !r.partOf && r.type !== 'duct' && r.type !== 'passage');
  const teleportToRoom = (roomId) => {
    const rm = P.rooms.find(r => r.id === roomId) || P.rooms[0];
    if (!rm) return;
    const v = roomView(rm);
    setMode('walk');
    walk.setFrom(v.cam.pos, v.cam.target);
    ui.setChip(rm.name);
    if (roomJumpEl) roomJumpEl.querySelectorAll('button').forEach(b => b.classList.toggle('on', b.dataset.room === rm.id));
  };
  if (roomJumpEl) {
    roomJumpEl.innerHTML = jumpRooms.map(r => `<button data-room="${r.id}">${r.name}</button>`).join('');
    roomJumpEl.addEventListener('click', e => {
      const b = e.target.closest('button');
      if (b) teleportToRoom(b.dataset.room);
    });
  }
  if (startRoom && (qm === 'walk' || mode === 'walk')) {
    teleportToRoom(startRoom);
  }

  window.__gharDebug = {
    getMode: () => mode,
    setMode,
    getPos: () => ({ x: walk.pos.x, z: walk.pos.y, yaw: walk.yaw, pitch: walk.pitch }),
    stepWalk: (dx, dz) => {
      const before = { x: walk.pos.x, z: walk.pos.y };
      walk.pos.x += dx; walk.pos.y += dz;
      const saved = { x: walk.pos.x, y: walk.pos.y };
      // apply collider directly
      walk.update(0);
      const after = { x: walk.pos.x, z: walk.pos.y };
      return { before, attempted: saved, after, stoppedByCollision: Math.hypot(after.x - saved.x, after.z - saved.y) > 0.01 };
    },
    teleportRoom: teleportToRoom,
    rooms: () => jumpRooms.map(r => ({ id: r.id, name: r.name, type: r.type })),
    collidersCount: () => colliders.length,
    checkReport: () => window.__report(),
  };

  let lastTs = performance.now();
  let t = 0;
  const onResize = () => {
    W = innerWidth; H = innerHeight;
    renderer.setPixelRatio(DPR);
    renderer.setSize(W, H, false);
    camera.aspect = W / H; camera.updateProjectionMatrix();
    L.composer.setSize(W * DPR, H * DPR);
    L.gtao.setSize(W * DPR, H * DPR);
  };
  addEventListener('resize', onResize);
  // adaptive quality: if the phone struggles, drop resolution and ambient occlusion
  let frames = 0, acc = 0, degraded = 0;
  const degrade = () => {
    degraded++;
    if (degraded === 1) { DPR = Math.max(1, DPR * 0.75); onResize(); }
    if (degraded === 2) { L.gtao.enabled = false; L.bloom.enabled = false; }
    if (degraded === 3) { DPR = 1; onResize(); renderer.shadowMap.autoUpdate = false; }
  };
  const loop = () => {
    const now = performance.now();
    const dt = Math.min(0.05, (now - lastTs) * 0.001);
    lastTs = now;
    t += dt;
    frames++; acc += dt;
    if (frames >= 60) { if (acc / frames > 1 / 28 && degraded < 3 && document.visibilityState === 'visible') degrade(); frames = 0; acc = 0; }
    let st;
    if (mode === 'walk') {
      walk.update(dt);
      st = base();
      camera.fov = 70; camera.updateProjectionMatrix();
      const r = roomAt(P, camera.position.x, camera.position.z);
      const rName = r ? r.name : (P.rooms.find(x => x.type === 'living')?.name || '');
      ui.setChip(rName);
      if (roomJumpEl && r) roomJumpEl.querySelectorAll('button').forEach(b => b.classList.toggle('on', b.dataset.room === r.id));
    } else if (mode === 'dollhouse' || mode === 'landing') {
      if (mode === 'landing') { landT += dt; const c = orbitCam(200 + landT * 6, 52, dollDist() * 1.05); camera.up.set(0, 1, 0); camera.position.copy(c.pos); camera.lookAt(c.target); }
      else orbit.update();
      st = base(); st.fov = 38; st.cut = true; st.ceiling = 0; st.studio = true; st.city = false; st.look = DOLL; st.dust = 0;
      camera.fov = 38; camera.updateProjectionMatrix();
    } else {
      planT += dt;
      st = planFrame(Math.min(6.5, planT));
      if (planT > 7.2) setMode('dollhouse');
    }
    apply(st, t);
    render(t);
    requestAnimationFrame(loop);
  };
  loop();
}
