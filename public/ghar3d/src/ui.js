// Glass UI overlay, walk controls (WASD/mouse, phone joystick + drag-to-look), minimap, collisions.
import * as THREE from 'three';
import { wallIntervals, wallRect, roomAt } from './plancore.js';

export function miniMapSVG(P) {
  const [bx0, by0, bx1, by1] = P.bounds;
  const pad = 0.4;
  let d = '';
  for (const w of P.walls) for (const iv of wallIntervals(w)) {
    const [x0, y0, x1, y1] = wallRect(w, iv.s0, iv.s1);
    d += `M${x0} ${y0}H${x1}V${y1}H${x0}Z`;
  }
  const rooms = P.rooms.map(r => { const [x0, y0, x1, y1] = r.rect; return `<rect x="${x0}" y="${y0}" width="${x1 - x0}" height="${y1 - y0}" fill="rgba(255,255,255,${r.outdoor ? 0.05 : 0.1})"${r.outdoor ? ' stroke="rgba(255,255,255,0.55)" stroke-width="0.06"' : ''}/>`; }).join('');
  return `<svg viewBox="${bx0 - pad} ${by0 - pad} ${bx1 - bx0 + 2 * pad} ${by1 - by0 + 2 * pad}" xmlns="http://www.w3.org/2000/svg">
    ${rooms}
    <path d="${d}" fill="rgba(255,255,255,0.92)"/>
    <g id="me"><path d="M0 0L-1.3 -2.6A2.9 2.9 0 0 1 1.3 -2.6Z" fill="rgba(255,207,107,0.45)" class="cone"/><circle r="0.32" fill="var(--acc)" stroke="#fff" stroke-width="0.12"/></g>
  </svg>`;
}

export function setupUI(P) {
  const el = {
    chip: document.querySelector('#chip .txt'), chipBox: document.getElementById('chip'),
    mini: document.getElementById('mini'), joy: document.getElementById('joy'), knob: document.querySelector('#joy .knob'),
    hint: document.getElementById('hint'), modes: document.getElementById('modes'),
  };
  el.mini.innerHTML = miniMapSVG(P);
  el.me = el.mini.querySelector('#me');
  const api = {
    el,
    setChip(name) { if (el.chip.textContent !== name) el.chip.textContent = name; },
    setDot(x, y, yawDeg) { el.me.setAttribute('transform', `translate(${x.toFixed(3)} ${y.toFixed(3)}) rotate(${yawDeg.toFixed(1)})`); },
    setJoy(x, y) { el.knob.style.transform = `translate(${(x * 33).toFixed(2)}px, ${(y * 33).toFixed(2)}px)`; },
    setHint(a) { el.hint.style.opacity = a; },
    show(walk) { for (const k of ['chipBox', 'mini', 'joy', 'hint']) el[k].style.display = walk ? '' : 'none'; },
  };
  return api;
}

// ---------- collisions ----------
export function buildColliders(P, furnRects, extra = []) {
  const rects = [];
  for (const w of P.walls) for (const iv of wallIntervals(w)) rects.push(wallRect(w, iv.s0, iv.s1));
  // window sills are solid; slider fixed panels solid; doors open
  for (const o of P.openings) {
    const w = o.w;
    if (o.kind === 'window') rects.push(w.horiz ? [o.from, w.c - w.t / 2, o.to, w.c + w.t / 2] : [w.c - w.t / 2, o.from, w.c + w.t / 2, o.to]);
    if (o.kind === 'slider') {
      const W = o.width;
      if (w.horiz) { rects.push([o.from, w.c - w.t / 2, o.from + W * 0.27, w.c + w.t / 2], [o.to - W * 0.27, w.c - w.t / 2, o.to, w.c + w.t / 2]); }
      else { rects.push([w.c - w.t / 2, o.from, w.c + w.t / 2, o.from + W * 0.27], [w.c - w.t / 2, o.to - W * 0.27, w.c + w.t / 2, o.to]); }
    }
  }
  for (const r of P.rooms) if (r.type === 'duct') rects.push(r.clear);
  return rects.concat(furnRects, extra);
}
export function collide(pos, rects, r = 0.22) {
  for (let it = 0; it < 3; it++) {
    for (const [x0, y0, x1, y1] of rects) {
      const cx = Math.max(x0, Math.min(pos.x, x1)), cy = Math.max(y0, Math.min(pos.y, y1));
      const dx = pos.x - cx, dy = pos.y - cy, d2 = dx * dx + dy * dy;
      if (d2 < r * r) {
        if (d2 > 1e-9) { const d = Math.sqrt(d2), k = (r - d) / d; pos.x += dx * k; pos.y += dy * k; }
        else { // centre inside rect: push out along the shortest axis
          const opts = [[x0 - r - pos.x, 0], [x1 + r - pos.x, 0], [0, y0 - r - pos.y], [0, y1 + r - pos.y]];
          opts.sort((a, b) => Math.abs(a[0] + a[1]) - Math.abs(b[0] + b[1]));
          pos.x += opts[0][0]; pos.y += opts[0][1];
        }
      }
    }
  }
  return pos;
}

// ---------- first-person controller ----------
export class WalkControls {
  constructor(camera, dom, ui, rects) {
    this.camera = camera; this.dom = dom; this.ui = ui; this.rects = rects;
    this.pos = new THREE.Vector2(0, 0);
    this.yaw = Math.PI / 2; this.pitch = -0.05; // yaw 0 = looking north (-z)
    this.keys = {}; this.joy = { x: 0, y: 0, id: null, cx: 0, cy: 0 }; this.look = { id: null, x: 0, y: 0 };
    this.enabled = true;
    addEventListener('keydown', e => { this.keys[e.code] = true; });
    addEventListener('keyup', e => { this.keys[e.code] = false; });
    let drag = null;
    dom.addEventListener('mousedown', e => { drag = { x: e.clientX, y: e.clientY }; });
    addEventListener('mouseup', () => { drag = null; });
    addEventListener('mousemove', e => {
      if (!drag || !this.enabled) return;
      this.turn(e.clientX - drag.x, e.clientY - drag.y, 0.0042); drag = { x: e.clientX, y: e.clientY };
    });
    // touch + pointer: left joystick, right half drag-to-look
    const joyEl = ui.el.joy;
    joyEl.addEventListener('touchstart', e => {
      const t = e.changedTouches[0], r = joyEl.getBoundingClientRect();
      this.joy.id = t.identifier; this.joy.cx = r.left + r.width / 2; this.joy.cy = r.top + r.height / 2; this.onJoy(t); e.preventDefault();
    }, { passive: false });
    joyEl.addEventListener('pointerdown', e => {
      if (e.pointerType === 'touch') return;
      const r = joyEl.getBoundingClientRect();
      this.joy.ptrId = e.pointerId; this.joy.cx = r.left + r.width / 2; this.joy.cy = r.top + r.height / 2;
      try { joyEl.setPointerCapture(e.pointerId); } catch {}
      this.onJoy(e); e.stopPropagation();
    });
    joyEl.addEventListener('pointermove', e => {
      if (e.pointerId === this.joy.ptrId) this.onJoy(e);
    });
    const endPtr = e => {
      if (e.pointerId === this.joy.ptrId) { this.joy.ptrId = null; this.joy.x = 0; this.joy.y = 0; ui.setJoy(0, 0); }
    };
    joyEl.addEventListener('pointerup', endPtr);
    joyEl.addEventListener('pointercancel', endPtr);
    dom.addEventListener('touchstart', e => {
      for (const t of e.changedTouches) if (this.look.id === null) { this.look = { id: t.identifier, x: t.clientX, y: t.clientY }; ui.setHint(0); }
      e.preventDefault();
    }, { passive: false });
    addEventListener('touchmove', e => {
      for (const t of e.changedTouches) {
        if (t.identifier === this.joy.id) this.onJoy(t);
        else if (t.identifier === this.look.id) { this.turn(t.clientX - this.look.x, t.clientY - this.look.y, 0.006); this.look.x = t.clientX; this.look.y = t.clientY; }
      }
      e.preventDefault();
    }, { passive: false });
    const end = e => { for (const t of e.changedTouches) { if (t.identifier === this.joy.id) { this.joy = { x: 0, y: 0, id: null }; ui.setJoy(0, 0); } if (t.identifier === this.look.id) this.look.id = null; } };
    addEventListener('touchend', end); addEventListener('touchcancel', end);
  }
  onJoy(t) {
    let x = (t.clientX - this.joy.cx) / 45, y = (t.clientY - this.joy.cy) / 45;
    const l = Math.hypot(x, y); if (l > 1) { x /= l; y /= l; }
    this.joy.x = x; this.joy.y = y; this.ui.setJoy(x, y);
  }
  turn(dx, dy, s) { this.yaw += dx * s; this.pitch = Math.max(-1.2, Math.min(1.0, this.pitch - dy * s)); }
  setFrom(pos, target) {
    this.pos.set(pos.x, pos.z);
    const d = target.clone().sub(pos);
    this.yaw = Math.atan2(d.x, -d.z);
    this.pitch = Math.atan2(d.y, Math.hypot(d.x, d.z));
  }
  update(dt) {
    let f = 0, s = 0;
    if (this.keys.KeyW || this.keys.ArrowUp) f += 1;
    if (this.keys.KeyS || this.keys.ArrowDown) f -= 1;
    if (this.keys.KeyA) s -= 1;
    if (this.keys.KeyD) s += 1;
    if (this.keys.ArrowLeft) this.yaw -= dt * 1.6;
    if (this.keys.ArrowRight) this.yaw += dt * 1.6;
    f += -this.joy.y; s += this.joy.x;
    const sp = 1.4 * (this.keys.ShiftLeft ? 1.8 : 1);
    const fx = Math.sin(this.yaw), fz = -Math.cos(this.yaw);
    this.pos.x += (fx * f + Math.cos(this.yaw) * s) * sp * dt;
    this.pos.y += (fz * f + Math.sin(this.yaw) * s) * sp * dt;
    collide(this.pos, this.rects);
    const cam = this.camera;
    cam.position.set(this.pos.x, this.eye || 1.6, this.pos.y);
    const dir = new THREE.Vector3(Math.sin(this.yaw) * Math.cos(this.pitch), Math.sin(this.pitch), -Math.cos(this.yaw) * Math.cos(this.pitch));
    cam.up.set(0, 1, 0);
    cam.lookAt(cam.position.clone().add(dir));
  }
}
