import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";

export interface HouseOpening {
  type: "door" | "window" | "balcony-glass" | "arch";
  t0: number;
  t1: number;
  sillM?: number;
  headM?: number;
  unitId?: string;
}

export interface HouseWall {
  x1: number;
  z1: number;
  x2: number;
  z2: number;
  lenM: number;
  kind: "ext" | "int" | "balcony";
  thicknessM: number;
  heightM: number;
  openings?: HouseOpening[];
}

export interface HouseRoom {
  id: string;
  unitId: string;
  block: "Block A" | "Block B";
  bhk: "2 BHK" | "3 BHK";
  sbuaSqFt: number;
  name: string;
  shortLabel: string;
  dimensionsM: string;
  kind: "living" | "dining" | "kitchen" | "bedroom" | "bath" | "puja" | "balcony";
  x0: number;
  x1: number;
  z0: number;
  z1: number;
  cx: number;
  cz: number;
  widthM: number;
  depthM: number;
  entryYawRad?: number;
}

export interface HouseBlock {
  name: "Block A" | "Block B";
  wallHeightM: number;
  corridor: { x0: number; x1: number; z0: number; z1: number; widthM: number };
  walls: HouseWall[];
  rooms: HouseRoom[];
}

export interface HouseData {
  project: string;
  location: string;
  wallHeightM: number;
  blocks: Record<"Block A" | "Block B", HouseBlock>;
}

export interface AabbCollider {
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
  label: string;
}

export interface AnimatedDoor {
  pivot: THREE.Group;
  closedYaw: number;
  openDir: number;
  cx: number;
  cz: number;
  currentAngle: number;
}

export interface RoomZoneMesh {
  room: HouseRoom;
  hitPlane: THREE.Mesh;
  outline: THREE.LineSegments;
  outlineMat: THREE.LineBasicMaterial;
  fillMat: THREE.MeshBasicMaterial;
}

export interface BuiltWingScene {
  root: THREE.Group;
  floorGroup: THREE.Group;
  wallsRiseGroup: THREE.Group;
  furnitureRiseGroup: THREE.Group;
  ceilingGroup: THREE.Group;
  colliders: AabbCollider[];
  doors: AnimatedDoor[];
  roomZones: RoomZoneMesh[];
  waterUniforms: { uTime: { value: number }; uClock: { value: number } };
  emissiveMaterials: THREE.MeshStandardMaterial[];
  dispose: () => void;
}

const PLAYER_RADIUS = 0.27;

// =========================================================================
// FAST IN-MEMORY 512PX PROCEDURAL PBR TEXTURES (ZERO EXTRA NETWORK FETCHES)
// =========================================================================
function makeOakTexture(): THREE.CanvasTexture {
  const c = document.createElement("canvas");
  c.width = 512;
  c.height = 512;
  const ctx = c.getContext("2d")!;
  ctx.fillStyle = "#B98F60";
  ctx.fillRect(0, 0, 512, 512);
  const planks = 6;
  const pw = 512 / planks;
  for (let i = 0; i < planks; i++) {
    const shade = (i % 3) * 7 - 7;
    ctx.fillStyle = `rgb(${184 + shade}, ${142 + shade}, ${94 + shade})`;
    ctx.fillRect(i * pw + 1, 0, pw - 2, 512);
    for (let g = 0; g < 36; g++) {
      ctx.fillStyle = `rgba(92, 58, 28, ${0.035 + ((i * 17 + g) % 5) * 0.01})`;
      const gx = i * pw + 4 + ((g * 29) % Math.max(8, pw - 8));
      ctx.fillRect(gx, 0, 1.5, 512);
    }
    const jointY = ((i * 193) % 410) + 46;
    ctx.fillStyle = "rgba(65, 42, 22, 0.42)";
    ctx.fillRect(i * pw, jointY, pw, 2);
    ctx.fillRect(i * pw, 0, 1.5, 512);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(2.4, 2.4);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function makeMarbleTexture(): THREE.CanvasTexture {
  const c = document.createElement("canvas");
  c.width = 512;
  c.height = 512;
  const ctx = c.getContext("2d")!;
  ctx.fillStyle = "#EFE9DE";
  ctx.fillRect(0, 0, 512, 512);
  // Subtle warm travertine / Statuario veins
  ctx.strokeStyle = "rgba(178, 162, 140, 0.24)";
  ctx.lineWidth = 2;
  for (let i = 0; i < 12; i++) {
    ctx.beginPath();
    let x = (i * 53) % 512;
    let y = 0;
    ctx.moveTo(x, y);
    while (y < 512) {
      y += 32;
      x += Math.sin(y * 0.02 + i) * 18;
      ctx.lineTo(x, y);
    }
    ctx.stroke();
  }
  ctx.strokeStyle = "rgba(196, 186, 170, 0.65)";
  ctx.lineWidth = 2;
  for (let i = 0; i <= 4; i++) {
    const p = i * 128;
    ctx.beginPath(); ctx.moveTo(p, 0); ctx.lineTo(p, 512); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(0, p); ctx.lineTo(512, p); ctx.stroke();
  }
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(2.5, 2.5);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function makeTileTexture(baseHex: string, groutHex: string, grid = 5): THREE.CanvasTexture {
  const c = document.createElement("canvas");
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext("2d")!;
  ctx.fillStyle = baseHex;
  ctx.fillRect(0, 0, 256, 256);
  const step = 256 / grid;
  for (let y = 0; y < grid; y++) {
    for (let x = 0; x < grid; x++) {
      ctx.fillStyle = `rgba(255,255,255,${((x + y) % 3) * 0.02})`;
      ctx.fillRect(x * step + 2, y * step + 2, step - 4, step - 4);
    }
  }
  ctx.strokeStyle = groutHex;
  ctx.lineWidth = 2;
  for (let i = 0; i <= grid; i++) {
    const p = i * step;
    ctx.beginPath(); ctx.moveTo(p, 0); ctx.lineTo(p, 256); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(0, p); ctx.lineTo(256, p); ctx.stroke();
  }
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(2.6, 2.6);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function makeRugTexture(): THREE.CanvasTexture {
  const c = document.createElement("canvas");
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext("2d")!;
  ctx.fillStyle = "#DFD6C7";
  ctx.fillRect(0, 0, 256, 256);
  ctx.strokeStyle = "#C7B79E";
  ctx.lineWidth = 2;
  for (let y = 0; y < 256; y += 6) {
    ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(256, y); ctx.stroke();
  }
  ctx.strokeStyle = "#917A58";
  ctx.lineWidth = 10;
  ctx.strokeRect(10, 10, 236, 236);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function makeShadowDecalTexture(): THREE.CanvasTexture {
  const c = document.createElement("canvas");
  c.width = 128;
  c.height = 128;
  const ctx = c.getContext("2d")!;
  const grad = ctx.createRadialGradient(64, 64, 6, 64, 64, 62);
  grad.addColorStop(0, "rgba(18, 14, 10, 0.34)");
  grad.addColorStop(0.65, "rgba(18, 14, 10, 0.14)");
  grad.addColorStop(1, "rgba(18, 14, 10, 0)");
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 128, 128);
  return new THREE.CanvasTexture(c);
}

// =========================================================================
// MERGED GEOMETRY COLLECTOR (REDUCES ~1800 MESHES TO ~24 DRAW CALLS = 60 FPS)
// =========================================================================
class BatchCollector {
  buckets: Map<string, THREE.BufferGeometry[]> = new Map();

  pushGeo(matKey: string, geo: THREE.BufferGeometry) {
    let arr = this.buckets.get(matKey);
    if (!arr) {
      arr = [];
      this.buckets.set(matKey, arr);
    }
    arr.push(geo.index ? geo.toNonIndexed() : geo);
  }

  pushBox(
    matKey: string,
    w: number,
    h: number,
    d: number,
    x: number,
    y: number,
    z: number,
    rotY = 0
  ) {
    if (w <= 0.003 || h <= 0.003 || d <= 0.003) return;
    const g = new THREE.BoxGeometry(w, h, d);
    if (rotY !== 0) g.rotateY(rotY);
    g.translate(x, y, z);
    this.pushGeo(matKey, g);
  }

  pushCyl(
    matKey: string,
    rTop: number,
    rBot: number,
    h: number,
    x: number,
    y: number,
    z: number,
    segs = 10
  ) {
    if (h <= 0.003) return;
    const g = new THREE.CylinderGeometry(rTop, rBot, h, segs);
    g.translate(x, y, z);
    this.pushGeo(matKey, g);
  }

  pushSphere(matKey: string, r: number, x: number, y: number, z: number, segs = 10) {
    const g = new THREE.SphereGeometry(r, segs, 8);
    g.translate(x, y, z);
    this.pushGeo(matKey, g);
  }

  pushShadowDecal(w: number, d: number, x: number, z: number, y = 0.004) {
    const g = new THREE.PlaneGeometry(w, d);
    g.rotateX(-Math.PI / 2);
    g.translate(x, y, z);
    this.pushGeo("shadow", g);
  }

  commit(
    targetGroup: THREE.Group,
    materials: Record<string, THREE.Material>
  ): THREE.Mesh[] {
    const created: THREE.Mesh[] = [];
    this.buckets.forEach((geos, key) => {
      if (!geos.length || !materials[key]) return;
      const merged = mergeGeometries(geos, false);
      geos.forEach((g) => g.dispose());
      if (!merged) return;
      const mesh = new THREE.Mesh(merged, materials[key]);
      mesh.frustumCulled = false;
      targetGroup.add(mesh);
      created.push(mesh);
    });
    return created;
  }
}

export function buildRealWingModel(
  blk: HouseBlock,
  activeUnitId: string
): BuiltWingScene {
  const root = new THREE.Group();
  const floorGroup = new THREE.Group();
  const wallsRiseGroup = new THREE.Group();
  const furnitureRiseGroup = new THREE.Group();
  const ceilingGroup = new THREE.Group();
  root.add(floorGroup, wallsRiseGroup, furnitureRiseGroup, ceilingGroup);

  const wallH = blk.wallHeightM || 2.7;
  const colliders: AabbCollider[] = [];
  const doors: AnimatedDoor[] = [];
  const roomZones: RoomZoneMesh[] = [];
  const createdTextures: THREE.Texture[] = [];
  const createdMaterials: THREE.Material[] = [];

  const oakTex = makeOakTexture();
  const marbleTex = makeMarbleTexture();
  const kitchenTex = makeTileTexture("#D5CEC0", "#B5AC9C", 4);
  const bathTex = makeTileTexture("#DFE5E7", "#BCC7CB", 6);
  const rugTex = makeRugTexture();
  const shadowTex = makeShadowDecalTexture();
  createdTextures.push(oakTex, marbleTex, kitchenTex, bathTex, rugTex, shadowTex);

  const matLampGlow = new THREE.MeshStandardMaterial({
    color: 0xfff3db,
    emissive: 0xffba68,
    emissiveIntensity: 1.6,
    roughness: 0.35,
  });
  const matCoveGlow = new THREE.MeshStandardMaterial({
    color: 0xffe4bd,
    emissive: 0xffb35c,
    emissiveIntensity: 1.15,
    roughness: 0.4,
  });

  const mats: Record<string, THREE.Material> = {
    wall: new THREE.MeshStandardMaterial({ color: 0xf3eee4, roughness: 0.86, metalness: 0.02 }),
    skirt: new THREE.MeshStandardMaterial({ color: 0x423124, roughness: 0.56 }),
    ceiling: new THREE.MeshStandardMaterial({ color: 0xf9f6f0, roughness: 0.92 }),
    oak: new THREE.MeshStandardMaterial({ map: oakTex, roughness: 0.44, metalness: 0.04 }),
    marble: new THREE.MeshStandardMaterial({ map: marbleTex, roughness: 0.28, metalness: 0.06 }),
    kitchenTile: new THREE.MeshStandardMaterial({ map: kitchenTex, roughness: 0.38, metalness: 0.05 }),
    bathTile: new THREE.MeshStandardMaterial({ map: bathTex, roughness: 0.26, metalness: 0.06 }),
    balconyDeck: new THREE.MeshStandardMaterial({ color: 0x8d8478, roughness: 0.84 }),
    darkFrame: new THREE.MeshStandardMaterial({ color: 0x1e2127, roughness: 0.35, metalness: 0.62 }),
    glass: new THREE.MeshPhysicalMaterial({
      color: 0xcbe6eb,
      transparent: true,
      opacity: 0.24,
      roughness: 0.06,
      metalness: 0.1,
    }),
    curtain: new THREE.MeshStandardMaterial({ color: 0x5c4b3f, roughness: 0.88 }),
    rug: new THREE.MeshStandardMaterial({ map: rugTex, roughness: 0.94 }),
    sofa: new THREE.MeshStandardMaterial({ color: 0xc9c0b0, roughness: 0.82 }),
    cushion: new THREE.MeshStandardMaterial({ color: 0xa6583d, roughness: 0.78 }),
    sage: new THREE.MeshStandardMaterial({ color: 0x4a5e54, roughness: 0.80 }),
    walnut: new THREE.MeshStandardMaterial({ color: 0x5c3c27, roughness: 0.46 }),
    whiteCab: new THREE.MeshStandardMaterial({ color: 0xebe7df, roughness: 0.38 }),
    quartz: new THREE.MeshStandardMaterial({ color: 0x7c7265, roughness: 0.24, metalness: 0.12 }),
    charcoal: new THREE.MeshStandardMaterial({ color: 0x3b3f45, roughness: 0.54 }),
    porcelain: new THREE.MeshStandardMaterial({ color: 0xf8f8f6, roughness: 0.16 }),
    chrome: new THREE.MeshStandardMaterial({ color: 0xd0d5dc, roughness: 0.2, metalness: 0.88 }),
    brass: new THREE.MeshStandardMaterial({ color: 0xd4b483, roughness: 0.26, metalness: 0.84 }),
    plantPot: new THREE.MeshStandardMaterial({ color: 0xc6b7a0, roughness: 0.80 }),
    leaf: new THREE.MeshStandardMaterial({ color: 0x39623b, roughness: 0.66 }),
    mirror: new THREE.MeshStandardMaterial({ color: 0xdde7ec, roughness: 0.05, metalness: 0.95 }),
    lampGlow: matLampGlow,
    coveGlow: matCoveGlow,
    lawn: new THREE.MeshStandardMaterial({ color: 0x4e6c45, roughness: 0.92 }),
    shadow: new THREE.MeshBasicMaterial({
      map: shadowTex,
      transparent: true,
      depthWrite: false,
    }),
  };
  Object.values(mats).forEach((m) => createdMaterials.push(m));

  const floorBatch = new BatchCollector();
  const wallsBatch = new BatchCollector();
  const furnBatch = new BatchCollector();
  const ceilBatch = new BatchCollector();

  const pushCollider = (x1: number, z1: number, x2: number, z2: number, halfThk: number, label: string) => {
    const dx = Math.abs(x2 - x1);
    const dz = Math.abs(z2 - z1);
    if (dx < 0.06 || dz < 0.06) {
      colliders.push({
        minX: Math.min(x1, x2) - halfThk,
        maxX: Math.max(x1, x2) + halfThk,
        minZ: Math.min(z1, z2) - halfThk,
        maxZ: Math.max(z1, z2) + halfThk,
        label,
      });
    }
  };

  // =========================================================================
  // 1. COURTYARD PODIUM DECK & LIVE ANIMATED WATER POOL OUTSIDE SOUTH BALCONIES
  // =========================================================================
  floorBatch.pushBox("lawn", 68, 0.08, 44, 0, -0.09, 2);
  const poolX = 0;
  const poolZ = 15.8;
  floorBatch.pushBox("balconyDeck", 17.0, 0.14, 1.1, poolX, 0.02, poolZ - 3.0);
  floorBatch.pushBox("balconyDeck", 17.0, 0.14, 1.1, poolX, 0.02, poolZ + 3.0);
  floorBatch.pushBox("balconyDeck", 1.1, 0.14, 5.0, poolX - 7.95, 0.02, poolZ);
  floorBatch.pushBox("balconyDeck", 1.1, 0.14, 5.0, poolX + 7.95, 0.02, poolZ);
  floorBatch.pushBox("sage", 14.8, 0.06, 5.0, poolX, -0.34, poolZ);

  const waterUniforms = { uTime: { value: 0 }, uClock: { value: 0.25 } };
  const matPoolWater = new THREE.ShaderMaterial({
    uniforms: waterUniforms,
    transparent: true,
    vertexShader: `
      uniform float uTime;
      varying vec2 vUv;
      varying float vWave;
      void main() {
        vUv = uv;
        vec3 p = position;
        float w = sin(p.x * 2.2 + uTime * 1.8) * 0.02 + cos(p.y * 2.9 - uTime * 1.4) * 0.015;
        p.z += w;
        vWave = w;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
      }
    `,
    fragmentShader: `
      uniform float uTime;
      uniform float uClock;
      varying vec2 vUv;
      varying float vWave;
      void main() {
        vec3 deep = mix(vec3(0.08, 0.34, 0.42), vec3(0.04, 0.12, 0.18), uClock);
        vec3 shallow = mix(vec3(0.22, 0.62, 0.66), vec3(0.10, 0.26, 0.36), uClock);
        float sh = 0.5 + 0.5 * sin(vUv.x * 40.0 + uTime * 2.1) * cos(vUv.y * 36.0 - uTime * 1.6);
        vec3 col = mix(deep, shallow, clamp(0.45 + vWave * 12.0 + sh * 0.18, 0.0, 1.0));
        col += mix(vec3(1.0, 0.90, 0.72), vec3(0.85, 0.72, 0.45), uClock) * smoothstep(0.84, 0.98, sh + vWave * 7.0) * 0.55;
        gl_FragColor = vec4(col, 0.88);
      }
    `,
  });
  createdMaterials.push(matPoolWater);
  const waterMesh = new THREE.Mesh(new THREE.PlaneGeometry(14.8, 5.0, 32, 14), matPoolWater);
  waterMesh.rotation.x = -Math.PI / 2;
  waterMesh.position.set(poolX, 0.05, poolZ);
  floorGroup.add(waterMesh);
  pushCollider(poolX - 7.9, poolZ - 2.6, poolX + 7.9, poolZ - 2.6, 0.35, "pool");
  pushCollider(poolX - 7.9, poolZ + 2.6, poolX + 7.9, poolZ + 2.6, 0.35, "pool");

  const addPlantCluster = (x: number, z: number, sc = 1.0) => {
    furnBatch.pushShadowDecal(0.55 * sc, 0.55 * sc, x, z);
    furnBatch.pushCyl("plantPot", 0.17 * sc, 0.12 * sc, 0.32 * sc, x, 0.16 * sc, z, 10);
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2;
      const g = new THREE.ConeGeometry(0.085 * sc, (0.36 + (i % 2) * 0.12) * sc, 5);
      g.rotateZ(Math.cos(a) * -0.36);
      g.rotateX(Math.sin(a) * 0.36);
      g.translate(x + Math.cos(a) * 0.09 * sc, 0.48 * sc, z + Math.sin(a) * 0.09 * sc);
      furnBatch.pushGeo("leaf", g);
    }
  };

  addPlantCluster(poolX - 7.2, poolZ - 3.6, 1.35);
  addPlantCluster(poolX + 7.2, poolZ - 3.6, 1.35);

  // =========================================================================
  // 2. CORRIDOR & EVERY ROOM SLAB + HIGHLIGHT ZONE + REAL SHREE TOWER FURNITURE
  // =========================================================================
  const cw = Math.abs(blk.corridor.x1 - blk.corridor.x0);
  const cd = Math.abs(blk.corridor.z1 - blk.corridor.z0);
  const ccx = (blk.corridor.x0 + blk.corridor.x1) / 2;
  const ccz = (blk.corridor.z0 + blk.corridor.z1) / 2;
  floorBatch.pushBox("marble", cw, 0.05, cd, ccx, -0.025, ccz);
  ceilBatch.pushBox("ceiling", cw, 0.08, cd, ccx, wallH + 0.04, ccz);

  let minRoomX = Infinity, maxRoomX = -Infinity, minRoomZ = Infinity, maxRoomZ = -Infinity;
  for (const r of blk.rooms) {
    if (r.kind !== "balcony") {
      minRoomX = Math.min(minRoomX, r.x0);
      maxRoomX = Math.max(maxRoomX, r.x1);
      minRoomZ = Math.min(minRoomZ, r.z0);
      maxRoomZ = Math.max(maxRoomZ, r.z1);
    }
    const fKey =
      r.kind === "bath"
        ? "bathTile"
        : r.kind === "balcony"
        ? "balconyDeck"
        : r.kind === "kitchen"
        ? "kitchenTile"
        : r.kind === "living" || r.kind === "dining" || r.kind === "puja"
        ? "marble"
        : "oak";
    floorBatch.pushBox(fKey, r.widthM + 0.14, 0.05, r.depthM + 0.14, r.cx, -0.025, r.cz);
    if (r.kind !== "balcony") {
      ceilBatch.pushBox("ceiling", r.widthM + 0.18, 0.08, r.depthM + 0.18, r.cx, wallH + 0.04, r.cz);
    }

    // Room Hit Plane & Architectural Floor Zone Outline
    const fillMat = new THREE.MeshBasicMaterial({
      color: r.unitId === activeUnitId ? 0xd4b483 : 0xffffff,
      transparent: true,
      opacity: r.unitId === activeUnitId ? 0.08 : 0.0,
      depthWrite: false,
    });
    createdMaterials.push(fillMat);
    const hitGeo = new THREE.PlaneGeometry(Math.max(0.5, r.widthM - 0.1), Math.max(0.5, r.depthM - 0.1));
    hitGeo.rotateX(-Math.PI / 2);
    const hitPlane = new THREE.Mesh(hitGeo, fillMat);
    hitPlane.position.set(r.cx, 0.015, r.cz);
    floorGroup.add(hitPlane);

    const outlineMat = new THREE.LineBasicMaterial({
      color: r.block === "Block A" ? 0xd4b483 : 0x94b8d8,
      transparent: true,
      opacity: r.unitId === activeUnitId ? 0.45 : 0.0,
    });
    createdMaterials.push(outlineMat);
    const outline = new THREE.LineSegments(
      new THREE.EdgesGeometry(new THREE.BoxGeometry(Math.max(0.5, r.widthM - 0.14), 0.04, Math.max(0.5, r.depthM - 0.14))),
      outlineMat
    );
    outline.position.set(r.cx, 0.03, r.cz);
    floorGroup.add(outline);
    roomZones.push({ room: r, hitPlane, outline, outlineMat, fillMat });

    // Rich Multi-Part Shree Tower Palette Furniture with Soft Contact Shadows!
    const w = r.widthM;
    const d = r.depthM;
    const cx = r.cx;
    const cz = r.cz;

    if (r.kind === "living") {
      const rw = Math.min(2.25, w * 0.64);
      const rd = Math.min(2.55, d * 0.54);
      furnBatch.pushBox("rug", rw, 0.014, rd, cx, 0.008, cz);
      const sofaW = Math.min(2.05, w * 0.62);
      const sofaX = cx - w * 0.22;
      furnBatch.pushShadowDecal(1.15, sofaW + 0.35, sofaX, cz);
      furnBatch.pushBox("walnut", 0.86, 0.08, sofaW, sofaX, 0.04, cz);
      furnBatch.pushBox("sofa", 0.82, 0.28, sofaW, sofaX, 0.22, cz);
      furnBatch.pushBox("sofa", 0.22, 0.46, sofaW, sofaX - 0.30, 0.52, cz);
      furnBatch.pushBox("cushion", 0.22, 0.24, 0.28, sofaX + 0.04, 0.44, cz - sofaW * 0.25);
      furnBatch.pushBox("sage", 0.22, 0.24, 0.28, sofaX + 0.04, 0.44, cz + sofaW * 0.25);
      // Coffee table + decor ceramic bowl
      furnBatch.pushShadowDecal(0.84, 1.18, cx + 0.22, cz);
      furnBatch.pushBox("walnut", 0.62, 0.32, 0.96, cx + 0.22, 0.16, cz);
      furnBatch.pushCyl("brass", 0.12, 0.07, 0.07, cx + 0.22, 0.36, cz - 0.15, 10);
      // TV Feature Wall + LED Cove Backlight Strip + Screen + Floating Console
      const tvWallX = cx + w * 0.38;
      const tvW = Math.min(1.85, d * 0.48);
      furnBatch.pushBox("charcoal", 0.08, 1.95, tvW, tvWallX, 1.05, cz);
      furnBatch.pushBox("coveGlow", 0.04, 1.82, tvW + 0.06, tvWallX + 0.02, 1.05, cz);
      furnBatch.pushBox("darkFrame", 0.05, 0.82, tvW * 0.78, tvWallX - 0.05, 1.28, cz);
      furnBatch.pushBox("walnut", 0.34, 0.36, tvW * 0.92, cx + w * 0.32, 0.24, cz);
      // Brass Floor Lamp + Indoor Palm
      furnBatch.pushShadowDecal(0.45, 0.45, sofaX - 0.14, cz - sofaW * 0.46);
      furnBatch.pushCyl("brass", 0.12, 0.14, 0.03, sofaX - 0.14, 0.015, cz - sofaW * 0.46, 10);
      furnBatch.pushCyl("brass", 0.018, 0.02, 1.42, sofaX - 0.14, 0.74, cz - sofaW * 0.46, 8);
      furnBatch.pushCyl("lampGlow", 0.14, 0.21, 0.22, sofaX - 0.14, 1.54, cz - sofaW * 0.46, 12);
      addPlantCluster(cx + w * 0.30, cz - d * 0.34, 0.95);
    } else if (r.kind === "dining") {
      const tw = Math.min(1.38, w * 0.62);
      const td = Math.min(0.94, d * 0.44);
      furnBatch.pushShadowDecal(tw + 0.55, td + 0.95, cx, cz);
      furnBatch.pushBox("walnut", tw, 0.055, td, cx, 0.74, cz);
      furnBatch.pushBox("sage", tw * 0.82, 0.012, 0.24, cx, 0.77, cz);
      furnBatch.pushCyl("brass", 0.13, 0.07, 0.08, cx, 0.81, cz, 10);
      for (const sx of [-0.46, 0.46]) {
        for (const sz of [-0.34, 0.34]) {
          furnBatch.pushBox("darkFrame", 0.05, 0.72, 0.05, cx + sx * (w > 2.2 ? 1 : 0.74), 0.36, cz + sz);
        }
      }
      for (const czOff of [-0.56, 0.56]) {
        furnBatch.pushBox("sofa", 0.42, 0.44, 0.42, cx, 0.22, cz + czOff);
        furnBatch.pushBox("walnut", 0.42, 0.42, 0.06, cx, 0.62, cz + czOff + (czOff > 0 ? 0.18 : -0.18));
      }
      ceilBatch.pushBox("darkFrame", 0.02, 0.62, 0.02, cx, 2.38, cz);
      ceilBatch.pushCyl("darkFrame", 0.12, 0.20, 0.18, cx, 2.04, cz, 12);
      ceilBatch.pushSphere("lampGlow", 0.07, cx, 1.98, cz, 8);
    } else if (r.kind === "kitchen") {
      const cwK = Math.min(w * 0.78, 1.80);
      furnBatch.pushShadowDecal(cwK + 0.2, 0.85, cx, cz - d * 0.30);
      // Lower white modular cabinetry + brass pulls + quartz counter (matched to shree-tower-4.jpeg)
      furnBatch.pushBox("whiteCab", cwK, 0.83, 0.58, cx, 0.415, cz - d * 0.30);
      furnBatch.pushBox("quartz", cwK + 0.04, 0.05, 0.62, cx, 0.855, cz - d * 0.30);
      // Warm walnut upper wall cabinets & black chimney hood
      furnBatch.pushBox("walnut", cwK * 0.55, 0.58, 0.34, cx + cwK * 0.20, 1.96, cz - d * 0.38);
      furnBatch.pushBox("darkFrame", 0.56, 0.64, 0.38, cx - cwK * 0.22, 1.86, cz - d * 0.34);
      furnBatch.pushBox("darkFrame", 0.52, 0.025, 0.38, cx - cwK * 0.22, 0.89, cz - d * 0.30);
      furnBatch.pushBox("chrome", 0.46, 0.02, 0.36, cx + cwK * 0.18, 0.89, cz - d * 0.30);
      furnBatch.pushBox("chrome", 0.03, 0.22, 0.03, cx + cwK * 0.18, 1.00, cz - d * 0.42);
      // Side fridge if kitchen has clear space
      if (w >= 2.0) {
        furnBatch.pushBox("chrome", 0.64, 1.78, 0.62, cx - w * 0.32, 0.89, cz + d * 0.22);
      }
    } else if (r.kind === "bedroom") {
      const bedW = Math.min(1.62, w * 0.54);
      const bedL = Math.min(1.94, d * 0.58);
      furnBatch.pushBox("rug", bedW + 0.44, 0.014, bedL + 0.40, cx, 0.008, cz + 0.08);
      furnBatch.pushShadowDecal(bedW + 0.35, bedL + 0.30, cx, cz);
      furnBatch.pushBox("walnut", bedW, 0.24, bedL, cx, 0.12, cz);
      furnBatch.pushBox("porcelain", bedW - 0.06, 0.22, bedL - 0.06, cx, 0.35, cz);
      furnBatch.pushBox("sage", bedW - 0.02, 0.06, bedL * 0.44, cx, 0.48, cz + bedL * 0.24);
      // Charcoal fluted headboard (shree-tower-5.jpeg!) + pillows
      furnBatch.pushBox("charcoal", bedW + 0.14, 1.06, 0.09, cx, 0.53, cz - bedL * 0.49);
      for (const px of [-0.36, 0.36]) {
        furnBatch.pushBox("sofa", 0.48, 0.12, 0.32, cx + px, 0.51, cz - bedL * 0.32);
      }
      if (w > 2.55) {
        furnBatch.pushBox("walnut", 0.42, 0.44, 0.38, cx - bedW * 0.5 - 0.28, 0.22, cz - bedL * 0.35);
        furnBatch.pushCyl("lampGlow", 0.10, 0.14, 0.18, cx - bedW * 0.5 - 0.28, 0.56, cz - bedL * 0.35, 10);
        // Charcoal-walnut wardrobe along opposite side
        furnBatch.pushBox("charcoal", 0.56, 2.05, Math.min(1.5, d * 0.44), cx + w * 0.38, 1.025, cz);
        furnBatch.pushBox("brass", 0.02, 0.75, 0.03, cx + w * 0.38 - 0.28, 1.15, cz - 0.12);
        furnBatch.pushBox("brass", 0.02, 0.75, 0.03, cx + w * 0.38 - 0.28, 1.15, cz + 0.12);
      }
    } else if (r.kind === "bath") {
      furnBatch.pushShadowDecal(Math.min(0.85, w * 0.62), 0.48, cx, cz - d * 0.24);
      furnBatch.pushBox("walnut", Math.min(0.84, w * 0.62), 0.52, 0.44, cx, 0.46, cz - d * 0.24);
      furnBatch.pushBox("porcelain", Math.min(0.86, w * 0.64), 0.05, 0.46, cx, 0.745, cz - d * 0.24);
      furnBatch.pushCyl("porcelain", 0.20, 0.14, 0.12, cx, 0.83, cz - d * 0.24, 12);
      // Glowing LED backlit studio mirror
      furnBatch.pushBox("mirror", 0.58, 0.74, 0.025, cx, 1.46, cz - d * 0.42);
      furnBatch.pushBox("coveGlow", 0.64, 0.80, 0.015, cx, 1.46, cz - d * 0.432);
      // Sculpted porcelain WC
      if (d > 1.35) {
        furnBatch.pushCyl("porcelain", 0.18, 0.15, 0.38, cx + w * 0.22, 0.19, cz + d * 0.18, 10);
        furnBatch.pushBox("porcelain", 0.34, 0.42, 0.18, cx + w * 0.22, 0.58, cz + d * 0.30);
      }
    } else if (r.kind === "puja") {
      furnBatch.pushBox("walnut", 0.76, 0.84, 0.44, cx, 0.42, cz);
      furnBatch.pushCyl("lampGlow", 0.02, 0.07, 0.10, cx, 0.89, cz, 8);
    } else if (r.kind === "balcony") {
      addPlantCluster(cx - w * 0.26, cz, 0.88);
      furnBatch.pushBox("walnut", 0.52, 0.42, 0.52, cx + w * 0.20, 0.21, cz);
    }
  }

  // =========================================================================
  // 3. CAD WALLS, OPENINGS, ANIMATED SWING DOORS & SLIDING COLLIDERS
  // =========================================================================
  const doorGeoTemplate = new THREE.BoxGeometry(0.84, 2.08, 0.045);

  for (const w of blk.walls) {
    const dx = w.x2 - w.x1;
    const dz = w.z2 - w.z1;
    const len = Math.hypot(dx, dz);
    if (len < 0.05) continue;
    const ux = dx / len;
    const uz = dz / len;
    const angleY = -Math.atan2(uz, ux);
    const hWall = w.kind === "balcony" ? 1.08 : wallH;
    const thk = w.thicknessM || 0.14;
    const openings = [...(w.openings || [])].sort((a, b) => a.t0 - b.t0);

    if (w.kind === "balcony") {
      const mx = (w.x1 + w.x2) / 2;
      const mz = (w.z1 + w.z2) / 2;
      wallsBatch.pushBox("wall", len + 0.06, 0.42, thk, mx, 0.21, mz, angleY);
      wallsBatch.pushBox("glass", len + 0.04, 0.62, 0.03, mx, 0.72, mz, angleY);
      wallsBatch.pushBox("darkFrame", len + 0.08, 0.05, 0.07, mx, 1.055, mz, angleY);
      pushCollider(w.x1, w.z1, w.x2, w.z2, thk * 0.5 + PLAYER_RADIUS, "balcony");
      continue;
    }

    let cursorT = 0;
    for (const op of openings) {
      if (op.t0 > cursorT + 0.005) {
        const pLen = (op.t0 - cursorT) * len;
        const pm = (cursorT + op.t0) * 0.5;
        const px = w.x1 + ux * (pm * len);
        const pz = w.z1 + uz * (pm * len);
        wallsBatch.pushBox("wall", pLen + 0.06, hWall, thk, px, hWall * 0.5, pz, angleY);
        wallsBatch.pushBox("skirt", pLen + 0.06, 0.09, thk + 0.015, px, 0.045, pz, angleY);
        pushCollider(
          w.x1 + ux * (cursorT * len),
          w.z1 + uz * (cursorT * len),
          w.x1 + ux * (op.t0 * len),
          w.z1 + uz * (op.t0 * len),
          thk * 0.5 + PLAYER_RADIUS,
          "wall"
        );
      }

      const oLen = (op.t1 - op.t0) * len;
      const om = (op.t0 + op.t1) * 0.5;
      const ox = w.x1 + ux * (om * len);
      const oz = w.z1 + uz * (om * len);
      const sillM = op.sillM ?? 0;
      const headM = op.headM ?? 2.15;

      if (sillM > 0.05) {
        wallsBatch.pushBox("wall", oLen + 0.04, sillM, thk, ox, sillM * 0.5, oz, angleY);
        wallsBatch.pushBox("darkFrame", oLen + 0.06, 0.045, thk + 0.03, ox, sillM, oz, angleY);
      }
      if (hWall > headM + 0.05) {
        const hdrH = hWall - headM;
        wallsBatch.pushBox("wall", oLen + 0.06, hdrH, thk, ox, headM + hdrH * 0.5, oz, angleY);
      }

      if (op.type === "window" || op.type === "balcony-glass") {
        const glH = headM - sillM;
        const glY = sillM + glH * 0.5;
        wallsBatch.pushBox("darkFrame", oLen, 0.045, thk + 0.025, ox, headM - 0.022, oz, angleY);
        wallsBatch.pushBox("darkFrame", oLen, 0.045, thk + 0.025, ox, sillM + 0.022, oz, angleY);
        wallsBatch.pushBox("darkFrame", 0.04, glH, thk + 0.025, ox, glY, oz, angleY);
        for (const sgn of [-0.5, 0.5]) {
          wallsBatch.pushBox("darkFrame", 0.045, glH, thk + 0.025, ox + ux * (oLen * sgn), glY, oz + uz * (oLen * sgn), angleY);
        }
        wallsBatch.pushBox("glass", Math.max(0.1, oLen - 0.06), Math.max(0.2, glH - 0.06), 0.025, ox, glY, oz, angleY);
        if (oLen > 0.85) {
          const topY = headM + 0.12;
          const botY = op.type === "balcony-glass" ? 0.03 : Math.max(0.05, sillM - 0.55);
          const ch = topY - botY;
          wallsBatch.pushBox("darkFrame", oLen + 0.34, 0.025, 0.025, ox, topY + 0.02, oz, angleY);
          const sideW = Math.min(0.22, oLen * 0.18);
          for (const sgn of [-1, 1]) {
            const off = sgn * (oLen * 0.5 - sideW * 0.28);
            wallsBatch.pushBox("curtain", sideW, ch, 0.05, ox + ux * off, botY + ch * 0.5, oz + uz * off, angleY);
          }
        }
        if (op.type === "window" || sillM > 0.15) {
          pushCollider(
            w.x1 + ux * (op.t0 * len),
            w.z1 + uz * (op.t0 * len),
            w.x1 + ux * (op.t1 * len),
            w.z1 + uz * (op.t1 * len),
            thk * 0.5 + PLAYER_RADIUS,
            "window"
          );
        }
      } else if (op.type === "door") {
        // Dark walnut door jambs + animated swinging door leaf!
        wallsBatch.pushBox("walnut", oLen, 0.045, thk + 0.025, ox, headM - 0.022, oz, angleY);
        for (const sgn of [-0.5, 0.5]) {
          wallsBatch.pushBox("walnut", 0.045, headM, thk + 0.025, ox + ux * (oLen * sgn), headM * 0.5, oz + uz * (oLen * sgn), angleY);
        }
        if (oLen >= 0.72 && oLen <= 1.2) {
          const hingeX = ox - ux * (oLen * 0.48);
          const hingeZ = oz - uz * (oLen * 0.48);
          const pivot = new THREE.Group();
          pivot.position.set(hingeX, 0, hingeZ);
          pivot.rotation.y = angleY + 0.38; // rested gently ajar cleanly!
          const leafMesh = new THREE.Mesh(doorGeoTemplate, mats.walnut);
          leafMesh.scale.x = (oLen * 0.92) / 0.84;
          leafMesh.position.set(oLen * 0.46, 1.04, 0);
          pivot.add(leafMesh);
          const handleMesh = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.03, 0.09), mats.brass);
          handleMesh.position.set(oLen * 0.84, 1.02, 0);
          pivot.add(handleMesh);
          wallsRiseGroup.add(pivot);
          doors.push({ pivot, closedYaw: angleY + 0.38, openDir: 1, cx: ox, cz: oz, currentAngle: 0.38 });
        }
      }
      cursorT = op.t1;
    }

    if (cursorT < 0.995) {
      const pLen = (1 - cursorT) * len;
      const pm = (cursorT + 1) * 0.5;
      const px = w.x1 + ux * (pm * len);
      const pz = w.z1 + uz * (pm * len);
      wallsBatch.pushBox("wall", pLen + 0.06, hWall, thk, px, hWall * 0.5, pz, angleY);
      wallsBatch.pushBox("skirt", pLen + 0.06, 0.09, thk + 0.015, px, 0.045, pz, angleY);
      pushCollider(
        w.x1 + ux * (cursorT * len),
        w.z1 + uz * (cursorT * len),
        w.x2,
        w.z2,
        thk * 0.5 + PLAYER_RADIUS,
        "wall"
      );
    }
  }

  // Continuous indoor wing ceiling & marble corridor infill (prevents any sky sliver showing inside rooms!)
  if (Number.isFinite(minRoomX) && Number.isFinite(maxRoomX)) {
    const spanW = maxRoomX - minRoomX;
    const spanD = maxRoomZ - minRoomZ;
    ceilBatch.pushBox("ceiling", spanW + 0.3, 0.06, spanD + 0.3, (minRoomX + maxRoomX) * 0.5, wallH + 0.05, (minRoomZ + maxRoomZ) * 0.5);
  }

  // Merge static batches into ultra-fast draw calls
  floorBatch.commit(floorGroup, mats);
  wallsBatch.commit(wallsRiseGroup, mats);
  furnBatch.commit(furnitureRiseGroup, mats);
  ceilBatch.commit(ceilingGroup, mats);

  // Clean disposal
  const dispose = () => {
    doorGeoTemplate.dispose();
    root.traverse((obj) => {
      if ((obj as THREE.Mesh).geometry) (obj as THREE.Mesh).geometry.dispose();
    });
    createdMaterials.forEach((m) => m.dispose());
    createdTextures.forEach((t) => t.dispose());
  };

  return {
    root,
    floorGroup,
    wallsRiseGroup,
    furnitureRiseGroup,
    ceilingGroup,
    colliders,
    doors,
    roomZones,
    waterUniforms,
    emissiveMaterials: [matLampGlow, matCoveGlow],
    dispose,
  };
}
