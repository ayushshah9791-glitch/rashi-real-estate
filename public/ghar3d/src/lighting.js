// Renderer, sky, sun, environment, volumetric sun shafts, dust, exterior, post-processing.
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { GTAOPass } from 'three/addons/postprocessing/GTAOPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { seeded } from './materials.js';
import { insideFlat } from './plancore.js';

// GTAO: also skip transparent "noAO" meshes (glass, shafts) in its normal/depth pre-pass
const _ov = GTAOPass.prototype._overrideVisibility;
GTAOPass.prototype._overrideVisibility = function () {
  _ov.call(this);
  const cache = this._visibilityCache;
  this.scene.traverse(o => { if (o.visible && o.userData && o.userData.noAO) { o.visible = false; cache.push(o); } });
};

export function sunVector(azFromSouthDeg, elevDeg) {
  const a = THREE.MathUtils.degToRad(azFromSouthDeg), e = THREE.MathUtils.degToRad(elevDeg);
  // south = +z, east = +x
  return new THREE.Vector3(Math.sin(a) * Math.cos(e), Math.sin(e), Math.cos(a) * Math.cos(e)).normalize();
}

export function createRenderer(canvas, { capture, w, h, dpr }) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: false, preserveDrawingBuffer: !!capture, powerPreference: 'high-performance' });
  renderer.setPixelRatio(dpr);
  renderer.setSize(w, h, false);
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.0;
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  return renderer;
}

// ---------- sky ----------
function makeSky() {
  const mat = new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, fog: false,
    uniforms: {
      uSun: { value: new THREE.Vector3(0, 1, 0) },
      uZenith: { value: new THREE.Color(0x5f93cf) },
      uHorizon: { value: new THREE.Color(0xf6ead8) },
      uGround: { value: new THREE.Color(0xd9d2c4) },
      uSunCol: { value: new THREE.Color(1.0, 0.86, 0.66) },
      uBright: { value: 1.6 },
    },
    vertexShader: `varying vec3 vDir; void main(){ vDir = normalize(position); vec4 p = modelViewMatrix*vec4(position,1.0); gl_Position = projectionMatrix*p; gl_Position.z = gl_Position.w*0.99999; }`,
    fragmentShader: `uniform vec3 uSun, uZenith, uHorizon, uGround, uSunCol; uniform float uBright; varying vec3 vDir;
      void main(){
        vec3 d = normalize(vDir);
        float h = d.y;
        vec3 sky = mix(uHorizon, uZenith, pow(clamp(h,0.0,1.0), 0.55));
        sky = mix(uGround, sky, smoothstep(-0.06, 0.02, h));
        float sd = max(dot(d, normalize(uSun)), 0.0);
        sky += uSunCol * (pow(sd, 8.0)*0.35 + pow(sd, 64.0)*0.8 + smoothstep(0.9995, 0.99975, sd)*20.0);
        gl_FragColor = vec4(sky*uBright, 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  });
  const m = new THREE.Mesh(new THREE.SphereGeometry(900, 48, 24), mat);
  m.frustumCulled = false;
  m.renderOrder = -10;
  m.name = 'sky';
  return m;
}

// ---------- exterior: hazy city, trees, ground (flat is on the 4th floor) ----------
function makeCity(P) {
  const g = new THREE.Group(); g.name = 'city';
  const rnd = seeded(77);
  const [CX, CZ] = P.centre;
  const [bx0, by0, bx1, by1] = P.footprint;
  const floorNo = Math.max(0, Math.min(40, +(P.site.floorNumber ?? 4)));
  const groundY = -(floorNo * 3.0 + 1.5);
  const ground = new THREE.Mesh(new THREE.CircleGeometry(700, 48), new THREE.MeshLambertMaterial({ color: 0x9aa68a }));
  ground.rotation.x = -Math.PI / 2; ground.position.y = groundY; g.add(ground);
  const road = new THREE.Mesh(new THREE.PlaneGeometry(14, 600), new THREE.MeshLambertMaterial({ color: 0x8c8a86 }));
  road.rotation.x = -Math.PI / 2; road.position.set(CX, groundY + 0.05, CZ + 36); road.rotation.z = Math.PI / 2; g.add(road);
  // window-grid texture for buildings
  const c = document.createElement('canvas'); c.width = 64; c.height = 128;
  const x = c.getContext('2d');
  x.fillStyle = '#fff'; x.fillRect(0, 0, 64, 128);
  x.fillStyle = '#c9cfd4';
  for (let i = 0; i < 4; i++) for (let j = 0; j < 8; j++) x.fillRect(6 + i * 15, 6 + j * 15, 9, 9);
  const wt = new THREE.CanvasTexture(c); wt.wrapS = wt.wrapT = THREE.RepeatWrapping; wt.colorSpace = THREE.SRGBColorSpace;
  const palette = [0xe8e0d2, 0xdcd4c4, 0xf0e9dc, 0xcfd3cf, 0xe3d6c2, 0xd8cdbd];
  const geo = new THREE.BoxGeometry(1, 1, 1); geo.translate(0, 0.5, 0);
  for (let i = 0; i < 70; i++) {
    const ang = rnd() * Math.PI * 2;
    const dist = 90 + rnd() * 260;
    const w = 14 + rnd() * 22, d = 12 + rnd() * 18, h = 18 + rnd() * 45;
    const t = wt.clone(); t.repeat.set(Math.round(w / 4), Math.round(h / 3.2)); t.needsUpdate = true;
    const m = new THREE.Mesh(geo, new THREE.MeshLambertMaterial({ color: palette[i % palette.length], map: t }));
    m.scale.set(w, h, d);
    m.position.set(CX + Math.cos(ang) * dist, groundY, CZ + Math.sin(ang) * dist);
    m.rotation.y = rnd() * Math.PI;
    g.add(m);
  }
  // tree canopies
  const tg = new THREE.IcosahedronGeometry(1, 3);
  const tm = [new THREE.MeshLambertMaterial({ color: 0x5f7f45 }), new THREE.MeshLambertMaterial({ color: 0x4d6d3a }), new THREE.MeshLambertMaterial({ color: 0x6f8b4e })];
  for (let i = 0; i < 90; i++) {
    const ang = rnd() * Math.PI * 2, dist = 30 + rnd() * 80;
    const cx = CX + Math.cos(ang) * dist, cz = CZ + Math.sin(ang) * dist;
    const s0 = 2.5 + rnd() * 3, top = groundY + 5 + rnd() * 4;
    for (let k = 0; k < 4; k++) {
      const s = s0 * (0.6 + rnd() * 0.5);
      const m = new THREE.Mesh(tg, tm[(i + k) % 3]);
      m.scale.set(s, s * 0.85, s);
      m.position.set(cx + (rnd() - 0.5) * s0 * 1.4, top + (rnd() - 0.3) * s0 * 0.8, cz + (rnd() - 0.5) * s0 * 1.4);
      g.add(m);
    }
  }
  // building we're in: facade below and beside the flat
  const fac = new THREE.MeshLambertMaterial({ color: 0xe2d8c7 });
  const hB = Math.max(0.1, -groundY - 0.3);
  const below = new THREE.Mesh(new THREE.BoxGeometry(bx1 - bx0 + 0.4, hB, by1 - by0 + 0.4), fac);
  below.position.set((bx0 + bx1) / 2, groundY + hB / 2, (by0 + by1) / 2); g.add(below);
  return g;
}

function makeStudioFloor(P) {
  // soft infinite-looking presentation floor for cut-away views
  const c = document.createElement('canvas'); c.width = c.height = 256;
  const x = c.getContext('2d');
  const gr = x.createRadialGradient(128, 128, 20, 128, 128, 128);
  gr.addColorStop(0, '#fff'); gr.addColorStop(0.55, '#fff'); gr.addColorStop(1, '#000');
  x.fillStyle = gr; x.fillRect(0, 0, 256, 256);
  const a = new THREE.CanvasTexture(c);
  const m = new THREE.Mesh(new THREE.CircleGeometry(60, 64), new THREE.MeshStandardMaterial({ color: 0xe6dfd2, roughness: 1, alphaMap: a, transparent: true, depthWrite: false }));
  m.rotation.x = -Math.PI / 2; m.position.set(P.centre[0], -0.31, P.centre[1]);
  m.receiveShadow = true;
  m.name = 'studioFloor';
  return m;
}

// ---------- volumetric sun-shaft pass (analytic beams from window rects, clipped by scene depth) ----------
const MAX_BEAMS = 6;
const ShaftShader = {
  uniforms: {
    tDiffuse: { value: null }, tDepth: { value: null },
    uProjInv: { value: new THREE.Matrix4() }, uCamWorld: { value: new THREE.Matrix4() }, uCamPos: { value: new THREE.Vector3() },
    uSun: { value: new THREE.Vector3() }, uSunCol: { value: new THREE.Color(1, 0.8, 0.55) },
    uIntensity: { value: 0.35 }, uTime: { value: 0 }, uCount: { value: 0 },
    uC: { value: Array.from({ length: MAX_BEAMS }, () => new THREE.Vector3()) },
    uU: { value: Array.from({ length: MAX_BEAMS }, () => new THREE.Vector3()) },
    uN: { value: Array.from({ length: MAX_BEAMS }, () => new THREE.Vector3()) },
    uExt: { value: Array.from({ length: MAX_BEAMS }, () => new THREE.Vector4()) }, // halfW, halfH, sMax, mullionCount
    uMul: { value: Array.from({ length: MAX_BEAMS }, () => new THREE.Vector4()) }, // mullion u positions (normalised -1..1)
  },
  vertexShader: `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.0); }`,
  fragmentShader: `
    #define MAXB ${MAX_BEAMS}
    uniform sampler2D tDiffuse, tDepth;
    uniform mat4 uProjInv, uCamWorld; uniform vec3 uCamPos, uSun, uSunCol;
    uniform float uIntensity, uTime; uniform int uCount;
    uniform vec3 uC[MAXB], uU[MAXB], uN[MAXB]; uniform vec4 uExt[MAXB], uMul[MAXB];
    varying vec2 vUv;
    float hash(vec3 p){ p = fract(p*0.3183099+.1); p*=17.0; return fract(p.x*p.y*p.z*(p.x+p.y+p.z)); }
    float vnoise(vec3 x){ vec3 i=floor(x); vec3 f=fract(x); f=f*f*(3.0-2.0*f);
      return mix(mix(mix(hash(i+vec3(0,0,0)),hash(i+vec3(1,0,0)),f.x),mix(hash(i+vec3(0,1,0)),hash(i+vec3(1,1,0)),f.x),f.y),
                 mix(mix(hash(i+vec3(0,0,1)),hash(i+vec3(1,0,1)),f.x),mix(hash(i+vec3(0,1,1)),hash(i+vec3(1,1,1)),f.x),f.y),f.z); }
    void clip1(float a, float b, float lo, float hi, inout float t0, inout float t1){
      // a + b t in [lo, hi]
      if (abs(b) < 1e-6) { if (a < lo || a > hi) { t0 = 1.0; t1 = 0.0; } return; }
      float ta = (lo - a)/b, tb = (hi - a)/b;
      t0 = max(t0, min(ta, tb)); t1 = min(t1, max(ta, tb));
    }
    void main(){
      vec4 base = texture2D(tDiffuse, vUv);
      float depth = texture2D(tDepth, vUv).x;
      vec4 ndc = vec4(vUv*2.0-1.0, depth*2.0-1.0, 1.0);
      vec4 vp = uProjInv*ndc; vp /= vp.w;
      vec3 wp = (uCamWorld*vec4(vp.xyz,1.0)).xyz;
      vec3 o = uCamPos; vec3 rd = wp - o; float tScene = length(rd); rd /= tScene;
      if (depth >= 1.0) tScene = 60.0;
      vec3 L = normalize(uSun);
      float acc = 0.0;
      for (int k=0;k<MAXB;k++){
        if (k >= uCount) break;
        vec3 c = uC[k], U = uU[k], N = uN[k]; vec4 E = uExt[k];
        float nl = dot(N, L); if (nl <= 0.01) continue;
        float s0 = dot(N, c - o)/nl, s1 = -dot(N, rd)/nl;
        vec3 A = (o - c) + s0*L, Bv = rd + s1*L;
        float t0 = 0.0, t1 = tScene;
        clip1(s0, s1, 0.0, E.z, t0, t1);
        clip1(dot(A,U), dot(Bv,U), -E.x, E.x, t0, t1);
        clip1(A.y, Bv.y, -E.y, E.y, t0, t1);
        if (t1 <= t0) continue;
        const int NS = 14;
        float dt = (t1 - t0)/float(NS);
        float j = hash(vec3(gl_FragCoord.xy, uTime))*dt; // jitter (static per frame, deterministic)
        for (int i=0;i<NS;i++){
          float t = t0 + j + dt*float(i);
          float s = s0 + s1*t;
          vec3 h = A + Bv*t;
          float hu = dot(h,U)/E.x, hv = h.y/E.y;
          float edge = smoothstep(1.0, 0.82, abs(hu)) * smoothstep(1.0, 0.8, abs(hv));
          float mul = 1.0;
          for (int m=0;m<4;m++){ if (float(m) >= E.w) break; mul *= smoothstep(0.012, 0.035, abs(hu - uMul[k][m])); }
          vec3 p = o + rd*t;
          float n = vnoise(p*0.9 + vec3(uTime*0.04, -uTime*0.015, uTime*0.025))*0.7 + vnoise(p*2.3 - vec3(0.0, uTime*0.03, 0.0))*0.3;
          float fall = exp(-s*0.16) * smoothstep(0.0, 0.35, s);
          acc += edge * mul * fall * (0.7 + 0.6*n) * dt;
        }
      }
      acc = 1.4 * (1.0 - exp(-acc / 1.4)); // soft cap: standing inside a beam should not fog the whole view
      gl_FragColor = vec4(base.rgb + uSunCol*uIntensity*acc, base.a);
    }`,
};

// plan overlay: screen-space reprojection of the y=0 plane, drawn AFTER OutputPass so colours match plan.html exactly
const OverlayShader = {
  uniforms: {
    tDiffuse: { value: null }, tPlan: { value: null }, uOpacity: { value: 0 },
    uProjInv: { value: new THREE.Matrix4() }, uCamWorld: { value: new THREE.Matrix4() }, uCamPos: { value: new THREE.Vector3() },
    uRect: { value: new THREE.Vector4(0, 0, 1, 1) }, uPaper: { value: new THREE.Color(0xf4eddf) }, uPlaneY: { value: 0 },
  },
  vertexShader: `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.0); }`,
  fragmentShader: `uniform sampler2D tDiffuse, tPlan; uniform float uOpacity, uPlaneY; uniform mat4 uProjInv, uCamWorld; uniform vec3 uCamPos, uPaper; uniform vec4 uRect; varying vec2 vUv;
    void main(){
      vec4 base = texture2D(tDiffuse, vUv);
      if (uOpacity <= 0.0) { gl_FragColor = base; return; }
      vec4 vp = uProjInv*vec4(vUv*2.0-1.0, 0.5, 1.0); vp/=vp.w;
      vec3 wp = (uCamWorld*vec4(vp.xyz,1.0)).xyz;
      vec3 rd = normalize(wp - uCamPos);
      vec3 col = uPaper;
      if (rd.y < -1e-4) {
        float t = (uPlaneY - uCamPos.y)/rd.y;
        vec3 p = uCamPos + rd*t;
        vec2 uv = vec2((p.x - uRect.x)/uRect.z, 1.0 - (p.z - uRect.y)/uRect.w);
        if (uv.x>=0.0 && uv.x<=1.0 && uv.y>=0.0 && uv.y<=1.0) col = texture2D(tPlan, uv).rgb;
      }
      gl_FragColor = vec4(mix(base.rgb, col, uOpacity), 1.0);
    }`,
};

export function createLighting(P, scene, renderer, camera, { capture, quality, w, h, dpr }) {
  const L = {};
  // environment
  const pmrem = new THREE.PMREMGenerator(renderer);
  const envTex = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
  scene.environment = envTex;
  scene.environmentIntensity = 0.45;
  L.sky = makeSky(); scene.add(L.sky);
  L.city = makeCity(P); scene.add(L.city);
  L.studio = makeStudioFloor(P); scene.add(L.studio); L.studio.visible = false;
  scene.fog = new THREE.FogExp2(0xe9e2d6, 0.009);

  // sun
  const sun = new THREE.DirectionalLight(0xfff0dc, 6.5);
  sun.castShadow = true;
  sun.shadow.mapSize.set(quality === 'low' ? 2048 : 4096, quality === 'low' ? 2048 : 4096);
  sun.shadow.bias = -0.00025;
  sun.shadow.normalBias = 0.025;
  sun.shadow.radius = 2.2;
  const target = new THREE.Object3D(); target.position.set(P.centre[0], 0, P.centre[1]);
  scene.add(target); sun.target = target;
  scene.add(sun);
  L.sun = sun;
  L.sunDir = new THREE.Vector3();

  L.hemi = new THREE.HemisphereLight(0xe4e8ee, 0xffdcb4, 0.35);
  scene.add(L.hemi);
  // bounce fills (fake GI from the sun patches)
  L.bounce = [];
  for (let i = 0; i < 3; i++) {
    const pl = new THREE.PointLight(0xffd8a8, 0, 7, 1.6); pl.position.set(P.centre[0], -5, P.centre[1]); scene.add(pl); L.bounce.push(pl);
  }
  // interior practical lights (used at dusk)
  L.practicals = [];
  const addPractical = (pos, col, dist = 5, decay = 1.8) => { const pl = new THREE.PointLight(col, 0, dist, decay); pl.position.copy(pos); scene.add(pl); L.practicals.push(pl); return pl; };
  L.addPractical = addPractical;

  // ---------- post ----------
  const rt = new THREE.WebGLRenderTarget(w * dpr, h * dpr, { type: THREE.HalfFloatType, samples: quality === 'low' ? 0 : 4 });
  const composer = new EffectComposer(renderer, rt);
  composer.setPixelRatio(1);
  composer.setSize(w * dpr, h * dpr);
  const rp = new RenderPass(scene, camera);
  composer.addPass(rp);
  const gtao = new GTAOPass(scene, camera, w * dpr, h * dpr);
  gtao.output = GTAOPass.OUTPUT.Default;
  gtao.blendIntensity = 1.0;
  gtao.updateGtaoMaterial({ radius: 0.45, distanceExponent: 1.4, thickness: 1.2, scale: 1.0, samples: quality === 'low' ? 8 : 16, distanceFallOff: 1.0, screenSpaceRadius: false });
  gtao.updatePdMaterial({ lumaPhi: 10, depthPhi: 2, normalPhi: 3, radius: 6, rings: 2, samples: 16 });
  composer.addPass(gtao);
  const shafts = new ShaderPass(ShaftShader);
  shafts.uniforms.tDepth.value = gtao.depthTexture;
  composer.addPass(shafts);
  const bloom = new UnrealBloomPass(new THREE.Vector2(w * dpr, h * dpr), 0.12, 0.4, 2.2);
  composer.addPass(bloom);
  composer.addPass(new OutputPass());
  L.composer = composer; L.gtao = gtao; L.shafts = shafts; L.bloom = bloom;

  // beams from sun-facing openings
  L.beamDefs = [];
  for (const o of P.openings) {
    if (!['window', 'slider'].includes(o.kind) || o.vent) continue;
    const w_ = o.w; if (w_.type !== 'external') continue;
    const mid = (o.from + o.to) / 2;
    const probe = w_.horiz ? [mid, w_.c + 0.3] : [w_.c + 0.3, mid];
    const inside = insideFlat(P, probe[0], probe[1]);
    const probe2 = w_.horiz ? [mid, w_.c - 0.3] : [w_.c - 0.3, mid];
    if (inside === insideFlat(P, probe2[0], probe2[1])) continue; // not an outside-facing opening
    const outSign = inside ? -1 : 1;
    const N = w_.horiz ? new THREE.Vector3(0, 0, outSign) : new THREE.Vector3(outSign, 0, 0);
    const U = w_.horiz ? new THREE.Vector3(1, 0, 0) : new THREE.Vector3(0, 0, 1);
    const face = w_.c - outSign * (w_.t / 2 - 0.0); // interior face
    const C = w_.horiz ? new THREE.Vector3(mid, (o.sill + o.head) / 2, face) : new THREE.Vector3(face, (o.sill + o.head) / 2, mid);
    const halfW = o.width / 2 - 0.05, halfH = (o.head - o.sill) / 2 - 0.05;
    let muls = [];
    if (o.kind === 'window') { const panes = o.width > 1.3 ? 3 : 2; for (let i = 1; i < panes; i++) muls.push(-1 + (2 * i) / panes); }
    else muls = [-0.52, 0.52];
    L.beamDefs.push({ o, C, U, N, halfW, halfH, muls });
  }

  // dust motes in the beams
  L.dust = makeDust(L.beamDefs);
  scene.add(L.dust);

  L.update = (cam, t) => {
    const u = shafts.uniforms;
    u.uProjInv.value.copy(cam.projectionMatrixInverse);
    u.uCamWorld.value.copy(cam.matrixWorld);
    u.uCamPos.value.setFromMatrixPosition(cam.matrixWorld);
    u.uTime.value = t;
    L.dust.material.uniforms.uTime.value = t;
    L.dust.material.uniforms.uSun.value.copy(L.sunDir);
  };

  L.setSun = (az, el, intensity) => {
    const d = sunVector(az, el);
    L.sunDir.copy(d);
    sun.position.copy(target.position).addScaledVector(d, 40);
    sun.intensity = intensity;
    L.sky.material.uniforms.uSun.value.copy(d);
    // tight ortho frustum around the flat (+ shadows thrown onto the studio floor)
    const cam = sun.shadow.camera;
    sun.updateMatrixWorld(); target.updateMatrixWorld();
    const view = new THREE.Matrix4().lookAt(sun.position, target.position, new THREE.Vector3(0, 1, 0));
    view.setPosition(sun.position); view.invert();
    const pts = [];
    const [bx0, by0, bx1, by1] = P.bounds;
    for (const x of [bx0 - 0.6, bx1 + 0.6]) for (const y of [-0.35, P.H + 0.3]) for (const z of [by0 - 0.6, by1 + 0.6]) {
      pts.push(new THREE.Vector3(x, y, z));
      const k = (y + 0.31) / Math.max(0.15, d.y);
      pts.push(new THREE.Vector3(x - d.x * k, -0.31, z - d.z * k));
    }
    let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9, z0 = 1e9, z1 = -1e9;
    for (const p of pts) { p.applyMatrix4(view); x0 = Math.min(x0, p.x); x1 = Math.max(x1, p.x); y0 = Math.min(y0, p.y); y1 = Math.max(y1, p.y); z0 = Math.min(z0, p.z); z1 = Math.max(z1, p.z); }
    cam.left = x0 - 0.2; cam.right = x1 + 0.2; cam.bottom = y0 - 0.2; cam.top = y1 + 0.2;
    cam.near = Math.max(0.1, -z1 - 1); cam.far = -z0 + 1;
    cam.updateProjectionMatrix();
    sun.shadow.needsUpdate = true;
    // beams
    const u = shafts.uniforms;
    let n = 0;
    for (const b of L.beamDefs) {
      if (n >= MAX_BEAMS) break;
      if (b.N.dot(d) < 0.08) continue;
      u.uC.value[n].copy(b.C); u.uU.value[n].copy(b.U); u.uN.value[n].copy(b.N);
      u.uExt.value[n].set(b.halfW, b.halfH, 6.0, b.muls.length);
      u.uMul.value[n].set(b.muls[0] ?? 9, b.muls[1] ?? 9, b.muls[2] ?? 9, b.muls[3] ?? 9);
      n++;
    }
    u.uCount.value = n;
    u.uSun.value.copy(d);
    // bounce fills where sun patches land on the floor (fake GI)
    const lit = L.beamDefs.filter(b => b.N.dot(d) > 0.08).sort((a, b) => b.halfW * b.halfH - a.halfW * a.halfH);
    L.bounce.forEach((pl, i) => {
      const b = lit[i];
      if (!b) { pl.position.set(P.centre[0], -5, P.centre[1]); return; }
      const t = b.C.y / Math.max(0.15, d.y);
      const p = b.C.clone().addScaledVector(d, -t);
      // keep it inside, at most 3 m from the window
      const back = b.C.clone().addScaledVector(b.N, -0.4);
      if (p.distanceTo(back) > 3) p.copy(back).addScaledVector(p.clone().sub(back).normalize(), 3);
      if (!insideFlat(P, p.x, p.z)) p.copy(back);
      pl.position.set(p.x, 0.35, p.z);
    });
  };
  return L;
}

function makeDust(beams) {
  const rnd = seeded(123);
  const pos = [], seed = [], uvw = [], cIdx = [];
  const per = 700;
  beams.forEach((b, bi) => {
    for (let i = 0; i < per; i++) {
      pos.push(b.C.x, b.C.y, b.C.z);
      uvw.push(rnd() * 2 - 1, rnd() * 2 - 1, rnd());
      seed.push(rnd());
      cIdx.push(bi);
    }
  });
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('aUVW', new THREE.Float32BufferAttribute(uvw, 3));
  g.setAttribute('aSeed', new THREE.Float32BufferAttribute(seed, 1));
  g.setAttribute('aBeam', new THREE.Float32BufferAttribute(cIdx, 1));
  const n = beams.length;
  const mat = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false,
    uniforms: {
      uTime: { value: 0 }, uSun: { value: new THREE.Vector3(0, 1, 0) }, uScale: { value: 7 }, uOpacity: { value: 1 },
      uU: { value: beams.map(b => b.U) }, uN: { value: beams.map(b => b.N) }, uE: { value: beams.map(b => new THREE.Vector2(b.halfW, b.halfH)) },
    },
    vertexShader: `
      #define NB ${Math.max(1, n)}
      attribute vec3 aUVW; attribute float aSeed; attribute float aBeam;
      uniform float uTime, uScale; uniform vec3 uSun; uniform vec3 uU[NB]; uniform vec3 uN[NB]; uniform vec2 uE[NB];
      varying float vA;
      void main(){
        int k = int(aBeam + 0.5);
        vec3 U = uU[k], N = uN[k]; vec2 E = uE[k];
        float act = step(0.08, dot(N, normalize(uSun)));
        vec3 L = normalize(uSun);
        // point inside the beam prism: window point minus travel along the sun ray
        float s = 0.3 + aUVW.z * 4.5;
        vec3 p = position + U*aUVW.x*E.x + vec3(0.0, aUVW.y*E.y, 0.0) - L*s;
        // slow drift
        p += vec3(sin(uTime*0.23 + aSeed*40.0), sin(uTime*0.17 + aSeed*17.0)*0.6 - 0.15*fract(uTime*0.02+aSeed), cos(uTime*0.19 + aSeed*29.0))*0.06;
        vec4 mv = modelViewMatrix*vec4(p,1.0);
        gl_Position = projectionMatrix*mv;
        float tw = 0.55 + 0.45*sin(uTime*2.3 + aSeed*90.0);
        float edge = (1.0 - smoothstep(0.75, 1.0, abs(aUVW.x))) * (1.0 - smoothstep(0.75, 1.0, abs(aUVW.y)));
        vA = act * tw * edge * exp(-s*0.25) * step(0.03, p.y);
        gl_PointSize = min(5.0, (0.6 + aSeed*1.4) * uScale / -mv.z);
      }`,
    fragmentShader: `uniform float uOpacity; varying float vA; void main(){ vec2 d = gl_PointCoord - 0.5; float r = length(d); float a = smoothstep(0.5, 0.0, r); gl_FragColor = vec4(vec3(1.0, 0.86, 0.62)*a*vA*0.55*uOpacity, 1.0); }`,
  });
  const pts = new THREE.Points(g, mat);
  pts.frustumCulled = false;
  pts.name = 'dust';
  return pts;
}
