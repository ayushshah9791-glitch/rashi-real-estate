import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { DRACOLoader } from "three/examples/jsm/loaders/DRACOLoader.js";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";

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

export type InteriorFinishPreset = "teak" | "marble" | "evening";

export type WallShadeId = "ivory" | "sandstone" | "sage" | "greige";

export const WALL_SHADES: ReadonlyArray<{
  id: WallShadeId;
  label: string;
  hex: number;
  swatch: string;
}> = [
  { id: "ivory", label: "Limewash Ivory", hex: 0xf3efe8, swatch: "#F3EFE8" },
  { id: "sandstone", label: "Warm Sandstone", hex: 0xeae0cf, swatch: "#EAE0CF" },
  { id: "sage", label: "Assamese Sage", hex: 0xdce3d9, swatch: "#DCE3D9" },
  { id: "greige", label: "Silk Greige", hex: 0xe2dfda, swatch: "#E2DFDA" },
];

export interface CurtainPanelAnim {
  mesh: THREE.Mesh;
  baseX: number;
  baseZ: number;
  ux: number;
  uz: number;
  span: number;
  side: number;
  phase: number;
}

export interface SunPatchLight {
  mesh: THREE.Mesh;
  cx: number;
  cz: number;
  baseScale: number;
  angleY: number;
  isBalcony: boolean;
}

export interface InteractiveFaucet {
  id: string;
  unitId: string;
  roomId: string;
  roomKind: "kitchen" | "bath";
  hitMesh: THREE.Mesh;
  streamMesh: THREE.Mesh;
  rippleMesh: THREE.Mesh;
  isOn: boolean;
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
  studioYardGroup: THREE.Group;
  wallsRiseGroup: THREE.Group;
  furnitureRiseGroup: THREE.Group;
  ceilingGroup: THREE.Group;
  colliders: AabbCollider[];
  doors: AnimatedDoor[];
  roomZones: RoomZoneMesh[];
  faucets: InteractiveFaucet[];
  sofaMeshes: THREE.Object3D[];
  ceilingFans: THREE.Group[];
  curtainPanels: CurtainPanelAnim[];
  sunPatches: SunPatchLight[];
  setSofaFabricColor: (hex: number) => void;
  setWallShade: (shadeId: WallShadeId) => void;
  setCurtainClosure: (closure01: number, breezeTimeSec?: number) => void;
  setFaucetRunning: (unitId: string, roomId: string, on: boolean) => void;
  setAllFaucets: (on: boolean) => void;
  applyFinishPreset: (preset: InteriorFinishPreset) => void;
  setLightingClock: (clock01: number, preset?: InteriorFinishPreset) => void;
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

function makeFlutedOakTexture(): THREE.CanvasTexture {
  const c = document.createElement("canvas");
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext("2d")!;
  ctx.fillStyle = "#5F3E24";
  ctx.fillRect(0, 0, 256, 256);
  const slats = 16;
  const sw = 256 / slats;
  for (let i = 0; i < slats; i++) {
    const x = i * sw;
    const grad = ctx.createLinearGradient(x, 0, x + sw, 0);
    grad.addColorStop(0, "#3B2414");
    grad.addColorStop(0.22, "#7C5232");
    grad.addColorStop(0.65, "#92643F");
    grad.addColorStop(0.92, "#4F311C");
    grad.addColorStop(1, "#2A180D");
    ctx.fillStyle = grad;
    ctx.fillRect(x, 0, sw, 256);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(2.0, 1.0);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function makeTravertineTexture(): THREE.CanvasTexture {
  const c = document.createElement("canvas");
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext("2d")!;
  ctx.fillStyle = "#DFD4C1";
  ctx.fillRect(0, 0, 256, 256);
  for (let y = 0; y < 256; y += 5) {
    const tone = ((y * 13) % 16) - 8;
    ctx.fillStyle = `rgba(${176 + tone}, ${158 + tone}, ${134 + tone}, 0.28)`;
    ctx.fillRect(0, y, 256, 2 + (y % 3));
  }
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(1.6, 1.6);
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

function makeLimewashPlasterTexture(): THREE.CanvasTexture {
  const c = document.createElement("canvas");
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext("2d")!;
  ctx.fillStyle = "#F7F5F0";
  ctx.fillRect(0, 0, 256, 256);

  // Authentic hand-troweled mineral limewash brush variation
  for (let i = 0; i < 95; i++) {
    const x = (i * 41) % 256;
    const y = (i * 67) % 256;
    const r = 18 + ((i * 19) % 34);
    const g = ctx.createRadialGradient(x, y, 2, x, y, r);
    const shade = i % 2 === 0 ? "rgba(218, 210, 196, 0.11)" : "rgba(255, 253, 248, 0.14)";
    g.addColorStop(0, shade);
    g.addColorStop(1, "rgba(255, 255, 255, 0)");
    ctx.fillStyle = g;
    ctx.fillRect(x - r, y - r, r * 2, r * 2);
  }
  // Soft vertical wall-to-floor & wall-to-ceiling ambient occlusion gradient
  const topAO = ctx.createLinearGradient(0, 0, 0, 24);
  topAO.addColorStop(0, "rgba(38, 32, 24, 0.14)");
  topAO.addColorStop(1, "rgba(38, 32, 24, 0)");
  ctx.fillStyle = topAO;
  ctx.fillRect(0, 0, 256, 24);

  const botAO = ctx.createLinearGradient(0, 256, 0, 224);
  botAO.addColorStop(0, "rgba(36, 28, 20, 0.18)");
  botAO.addColorStop(1, "rgba(36, 28, 20, 0)");
  ctx.fillStyle = botAO;
  ctx.fillRect(0, 224, 256, 32);

  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  tex.repeat.set(2.0, 1.0);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function makePleatedCurtainTexture(): THREE.CanvasTexture {
  const c = document.createElement("canvas");
  c.width = 128;
  c.height = 128;
  const ctx = c.getContext("2d")!;
  ctx.fillStyle = "#EFEAE2";
  ctx.fillRect(0, 0, 128, 128);
  for (let x = 0; x < 128; x += 16) {
    const gr = ctx.createLinearGradient(x, 0, x + 16, 0);
    gr.addColorStop(0, "rgba(95, 82, 68, 0.22)");
    gr.addColorStop(0.45, "rgba(255, 252, 246, 0.18)");
    gr.addColorStop(1, "rgba(95, 82, 68, 0.24)");
    ctx.fillStyle = gr;
    ctx.fillRect(x, 0, 16, 128);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = THREE.RepeatWrapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function makeSunPatchTexture(): THREE.CanvasTexture {
  const c = document.createElement("canvas");
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext("2d")!;
  ctx.clearRect(0, 0, 256, 256);
  // Dual sunlit window panes split by soft central mullion shadow
  const drawPane = (px: number, pw: number) => {
    const gr = ctx.createLinearGradient(0, 16, 0, 244);
    gr.addColorStop(0, "rgba(255, 244, 214, 0.72)");
    gr.addColorStop(0.45, "rgba(255, 224, 166, 0.42)");
    gr.addColorStop(0.88, "rgba(255, 204, 132, 0.14)");
    gr.addColorStop(1, "rgba(255, 204, 132, 0)");
    ctx.fillStyle = gr;
    ctx.fillRect(px, 16, pw, 228);
  };
  drawPane(24, 96);
  drawPane(136, 96);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function makeGalleryArtTexture(): THREE.CanvasTexture {
  const c = document.createElement("canvas");
  c.width = 192;
  c.height = 144;
  const ctx = c.getContext("2d")!;
  ctx.fillStyle = "#F2ECE2";
  ctx.fillRect(0, 0, 192, 144);
  // Minimal serene Assamese hills & warm brass sun geometric print
  const g1 = ctx.createRadialGradient(132, 46, 4, 132, 46, 28);
  g1.addColorStop(0, "#E0B96C");
  g1.addColorStop(1, "rgba(224,185,108,0)");
  ctx.fillStyle = g1;
  ctx.beginPath();
  ctx.arc(132, 46, 26, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = "#5B6D5F";
  ctx.beginPath();
  ctx.moveTo(16, 128);
  ctx.quadraticCurveTo(64, 70, 118, 128);
  ctx.fill();
  ctx.fillStyle = "#324139";
  ctx.beginPath();
  ctx.moveTo(76, 128);
  ctx.quadraticCurveTo(132, 58, 178, 128);
  ctx.fill();
  ctx.strokeStyle = "#B8A890";
  ctx.lineWidth = 4;
  ctx.strokeRect(10, 10, 172, 124);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

// =========================================================================
// MERGED GEOMETRY COLLECTOR (REDUCES ~1800 MESHES TO ~24 DRAW CALLS = 60 FPS)
// =========================================================================
const CAST_SHADOW_SKIP = new Set(["glass", "sheerCurtain", "lampGlow", "coveGlow", "shadow", "sunBeam"]);
const RECEIVE_SHADOW_SKIP = new Set(["glass", "sheerCurtain", "lampGlow", "coveGlow", "shadow", "sunBeam"]);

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
      mesh.castShadow = !CAST_SHADOW_SKIP.has(key);
      mesh.receiveShadow = !RECEIVE_SHADOW_SKIP.has(key);
      targetGroup.add(mesh);
      created.push(mesh);
    });
    return created;
  }
}

interface KitPlacement {
  slot: string;
  x: number;
  y: number;
  z: number;
  /** Target world dimensions (meters) on X, Y (height), Z; omit axis to keep native kit size * uniform */
  targetW?: number;
  targetH?: number;
  targetD?: number;
  uniformScale?: number;
  rotY: number;
  toCeiling?: boolean;
}

interface DecodedKitSlot {
  size: THREE.Vector3;
  parts: Array<{
    geometry: THREE.BufferGeometry;
    material: THREE.Material | THREE.Material[];
    localMatrix: THREE.Matrix4;
  }>;
}

interface SharedWingTextures {
  oakTex: THREE.CanvasTexture;
  marbleTex: THREE.CanvasTexture;
  flutedOakTex: THREE.CanvasTexture;
  travertineTex: THREE.CanvasTexture;
  kitchenTex: THREE.CanvasTexture;
  bathTex: THREE.CanvasTexture;
  rugTex: THREE.CanvasTexture;
  shadowTex: THREE.CanvasTexture;
  plasterTex: THREE.CanvasTexture;
  curtainPleatTex: THREE.CanvasTexture;
  sunPatchTex: THREE.CanvasTexture;
  artTex: THREE.CanvasTexture;
}

let cachedKitPromise: Promise<Map<string, DecodedKitSlot>> | null = null;
let sharedDracoInstance: DRACOLoader | null = null;
let cachedHousePromise: Promise<HouseData | null> | null = null;
let cachedWingTexs: SharedWingTextures | null = null;

function getSharedWingTextures(): SharedWingTextures {
  if (!cachedWingTexs) {
    cachedWingTexs = {
      oakTex: makeOakTexture(),
      marbleTex: makeMarbleTexture(),
      flutedOakTex: makeFlutedOakTexture(),
      travertineTex: makeTravertineTexture(),
      kitchenTex: makeTileTexture("#D5CEC0", "#B5AC9C", 4),
      bathTex: makeTileTexture("#DFE5E7", "#BCC7CB", 6),
      rugTex: makeRugTexture(),
      shadowTex: makeShadowDecalTexture(),
      plasterTex: makeLimewashPlasterTexture(),
      curtainPleatTex: makePleatedCurtainTexture(),
      sunPatchTex: makeSunPatchTexture(),
      artTex: makeGalleryArtTexture(),
    };
  }
  return cachedWingTexs;
}

export function getSharedDracoLoader(): DRACOLoader {
  if (!sharedDracoInstance) {
    sharedDracoInstance = new DRACOLoader();
    sharedDracoInstance.setDecoderPath("/draco/");
  }
  return sharedDracoInstance;
}

export function loadSharedHouseData(): Promise<HouseData | null> {
  if (!cachedHousePromise) {
    cachedHousePromise = fetch("/walkthrough/house.json")
      .then((res) => (res.ok ? (res.json() as Promise<HouseData>) : null))
      .catch(() => null);
  }
  return cachedHousePromise;
}

function loadSharedFurnitureKit(): Promise<Map<string, DecodedKitSlot>> {
  if (cachedKitPromise) return cachedKitPromise;
  cachedKitPromise = new Promise((resolve) => {
    const loader = new GLTFLoader();
    loader.setDRACOLoader(getSharedDracoLoader());
    loader.load(
      "/models/shree-furniture-kit.glb",
      (gltf) => {
        const map = new Map<string, DecodedKitSlot>();
        gltf.scene.updateMatrixWorld(true);
        const candidates: THREE.Object3D[] = [];
        gltf.scene.traverse((o) => {
          if (o.name.startsWith("FURN_") && (o.isObject3D || (o as THREE.Mesh).isMesh)) {
            if (!o.parent || !o.parent.name.startsWith("FURN_")) {
              candidates.push(o);
            }
          }
        });
        for (const rootObj of candidates) {
          const box = new THREE.Box3().setFromObject(rootObj);
          const size = new THREE.Vector3();
          box.getSize(size);
          size.x = Math.max(size.x, 0.05);
          size.y = Math.max(size.y, 0.05);
          size.z = Math.max(size.z, 0.05);

          const invRoot = rootObj.matrixWorld.clone().invert();
          const parts: DecodedKitSlot["parts"] = [];
          let minLocalY = Infinity;
          let maxLocalY = -Infinity;
          rootObj.traverse((ch) => {
            const m = ch as THREE.Mesh;
            if (!m.isMesh || !m.geometry) return;
            // Skip decimated potted_plant_01_pot primitive so crisp procedural stoneware pot + stem never z-fights
            const isBrokenPlantPot =
              rootObj.name === "FURN_Plant" &&
              !Array.isArray(m.material) &&
              (m.material as THREE.Material)?.name === "potted_plant_01_pot";
            if (isBrokenPlantPot) return;

            const localMatrix = invRoot.clone().multiply(m.matrixWorld);
            m.geometry.computeBoundingBox();
            if (m.geometry.boundingBox) {
              const partBox = m.geometry.boundingBox.clone().applyMatrix4(localMatrix);
              minLocalY = Math.min(minLocalY, partBox.min.y);
              maxLocalY = Math.max(maxLocalY, partBox.max.y);
            }
            const mat = Array.isArray(m.material) ? m.material : m.material;
            const isMob = typeof window !== "undefined" && window.innerWidth < 1024;
            // Boost surface micro-contrast on Desktop; on Mobile keep single-map MeshStandardMaterial for zero VRAM stall
            const prepMat = (mt: THREE.Material) => {
              const sm = mt as THREE.MeshStandardMaterial;
              if (sm && sm.isMeshStandardMaterial) {
                sm.envMapIntensity = 0;
                if (isMob) {
                  sm.normalMap?.dispose();
                  sm.roughnessMap?.dispose();
                  sm.aoMap?.dispose();
                  sm.normalMap = null;
                  sm.roughnessMap = null;
                  sm.aoMap = null;
                }
              }
            };
            if (Array.isArray(mat)) mat.forEach(prepMat);
            else if (mat) prepMat(mat);

            parts.push({ geometry: m.geometry, material: mat, localMatrix });
          });
          // Normalize every prop's bottom vertex strictly onto local y = 0.000 so zero objects float in mid-air
          if (parts.length > 0 && Number.isFinite(minLocalY) && Math.abs(minLocalY) > 0.0005) {
            const groundShift = new THREE.Matrix4().makeTranslation(0, -minLocalY, 0);
            for (const p of parts) {
              p.localMatrix.premultiply(groundShift);
            }
            if (Number.isFinite(maxLocalY)) {
              size.y = Math.max(0.05, maxLocalY - minLocalY);
            }
          }
          if (parts.length > 0) {
            map.set(rootObj.name, { size, parts });
          }
        }
        resolve(map);
      },
      undefined,
      () => {
        resolve(new Map());
      }
    );
  });
  return cachedKitPromise;
}

export function buildRealWingModel(
  blk: HouseBlock,
  activeUnitId: string,
  onAsyncAssetsReady?: () => void
): BuiltWingScene {
  let disposed = false;
  const root = new THREE.Group();
  const floorGroup = new THREE.Group();
  const studioYardGroup = new THREE.Group();
  const wallsRiseGroup = new THREE.Group();
  const furnitureRiseGroup = new THREE.Group();
  const instancedKitGroup = new THREE.Group();
  const ceilingKitGroup = new THREE.Group();
  const ceilingGroup = new THREE.Group();
  furnitureRiseGroup.add(instancedKitGroup);
  ceilingGroup.add(ceilingKitGroup);
  root.add(floorGroup, studioYardGroup, wallsRiseGroup, furnitureRiseGroup, ceilingGroup);

  const wallH = blk.wallHeightM || 2.7;
  const colliders: AabbCollider[] = [];
  const doors: AnimatedDoor[] = [];
  const roomZones: RoomZoneMesh[] = [];
  const createdTextures: THREE.Texture[] = [];
  const createdMaterials: THREE.Material[] = [];
  const instancedMeshesToDispose: THREE.InstancedMesh[] = [];
  const sofaMeshes: THREE.Object3D[] = [];
  const sofaClonedMaterials: THREE.MeshStandardMaterial[] = [];
  const ceilingFans: THREE.Group[] = [];
  const curtainPanels: CurtainPanelAnim[] = [];
  const sunPatches: SunPatchLight[] = [];
  const kitPlacements: KitPlacement[] = [];

  const {
    oakTex,
    marbleTex,
    flutedOakTex,
    travertineTex,
    kitchenTex,
    bathTex,
    rugTex,
    shadowTex,
    plasterTex,
    curtainPleatTex,
    sunPatchTex,
    artTex,
  } = getSharedWingTextures();
  const isMobileWing = typeof window !== "undefined" && window.innerWidth < 1024;

  // Load Cycles-baked Plush Fur Rug & PBR normal/rough maps asynchronously (non-blocking 0ms first frame; Mobile keeps diffuse only)
  const texLoader = new THREE.TextureLoader();
  const attachPbr = (
    mat: THREE.MeshStandardMaterial,
    folder: string,
    repeatX: number,
    repeatY: number,
    nScale: number
  ) => {
    const loadMap = (file: string, isColor: boolean, cb: (t: THREE.Texture) => void) => {
      texLoader.load(`/textures/pbr/${folder}/${file}`, (tex) => {
        if (disposed) {
          tex.dispose();
          return;
        }
        tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
        tex.repeat.set(repeatX, repeatY);
        if (isColor) tex.colorSpace = THREE.SRGBColorSpace;
        createdTextures.push(tex);
        cb(tex);
        mat.needsUpdate = true;
        onAsyncAssetsReady?.();
      });
    };
    loadMap("diff.webp", true, (t) => { mat.map = t; });
    if (!isMobileWing) {
      loadMap("nor.webp", false, (t) => {
        mat.normalMap = t;
        mat.normalScale.set(nScale, nScale);
      });
      loadMap("rough.webp", false, (t) => { mat.roughnessMap = t; });
    }
  };

  const matLampGlow = new THREE.MeshStandardMaterial({
    color: 0xfff3db,
    emissive: 0xffba68,
    emissiveIntensity: 0.25,
    roughness: 0.35,
  });
  const matCoveGlow = new THREE.MeshStandardMaterial({
    color: 0xffe4bd,
    emissive: 0xffb35c,
    emissiveIntensity: 0.18,
    roughness: 0.4,
  });

  const mats: Record<string, THREE.Material> = {
    wall: new THREE.MeshStandardMaterial({ color: 0xf3efe8, map: plasterTex, roughness: 0.89, metalness: 0.02 }),
    skirt: new THREE.MeshStandardMaterial({ color: 0x3b2c20, roughness: 0.56 }),
    ceiling: new THREE.MeshStandardMaterial({ color: 0xf9f6f0, roughness: 0.92 }),
    oak: new THREE.MeshStandardMaterial({ map: oakTex, roughness: 0.44, metalness: 0.04 }),
    marble: new THREE.MeshStandardMaterial({ map: marbleTex, roughness: 0.28, metalness: 0.06 }),
    kitchenTile: new THREE.MeshStandardMaterial({ map: kitchenTex, roughness: 0.38, metalness: 0.05 }),
    bathTile: new THREE.MeshStandardMaterial({ map: bathTex, roughness: 0.26, metalness: 0.06 }),
    balconyDeck: new THREE.MeshStandardMaterial({ color: 0x8d8478, roughness: 0.84 }),
    darkFrame: new THREE.MeshStandardMaterial({ color: 0x1e2127, roughness: 0.35, metalness: 0.62 }),
    glass: new THREE.MeshStandardMaterial({
      color: 0xcbe6eb,
      transparent: true,
      opacity: 0.22,
      roughness: 0.1,
      metalness: 0.16,
    }),
    curtain: new THREE.MeshStandardMaterial({ color: 0x5c4b3f, roughness: 0.88 }),
    sheerCurtain: new THREE.MeshStandardMaterial({
      color: 0xf7f3ec,
      map: curtainPleatTex,
      transparent: true,
      opacity: 0.64,
      roughness: 0.90,
      side: THREE.DoubleSide,
      depthWrite: false,
    }),
    artCanvas: new THREE.MeshStandardMaterial({ map: artTex, roughness: 0.72 }),
    sunBeam: new THREE.MeshBasicMaterial({
      map: sunPatchTex,
      color: 0xffe4b0,
      transparent: true,
      opacity: 0.42,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    }),
    bookTerracotta: new THREE.MeshStandardMaterial({ color: 0x8c4b3b, roughness: 0.65 }),
    bookForest: new THREE.MeshStandardMaterial({ color: 0x3b5346, roughness: 0.65 }),
    towelCream: new THREE.MeshStandardMaterial({ color: 0xebe5da, roughness: 0.88 }),
    rug: new THREE.MeshStandardMaterial({ map: rugTex, roughness: 0.94, metalness: 0.0 }),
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
    flutedOak: new THREE.MeshStandardMaterial({ map: flutedOakTex, roughness: 0.48, metalness: 0.04 }),
    travertine: new THREE.MeshStandardMaterial({ map: travertineTex, roughness: 0.36, metalness: 0.05 }),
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
  attachPbr(mats.rug as THREE.MeshStandardMaterial, "plush_fur_rug", 2.8, 2.8, 0.72);
  attachPbr(mats.oak as THREE.MeshStandardMaterial, "wood_oak", 2.6, 2.6, 0.35);
  attachPbr(mats.marble as THREE.MeshStandardMaterial, "shree_vitrified", 2.8, 2.8, 0.22);

  const floorBatch = new BatchCollector();
  const yardBatch = new BatchCollector();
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
  // 1. FLOORPLAN STUDIO DIORAMA YARD (HIDDEN IN WALK MODE SO REAL LOWER TOWER + GUWAHATI APPEAR BELOW BALCONIES)
  // =========================================================================
  yardBatch.pushBox("lawn", 68, 0.08, 44, 0, -0.09, 2);
  const poolX = 0;
  const poolZ = 15.8;
  yardBatch.pushBox("balconyDeck", 17.0, 0.14, 1.1, poolX, 0.02, poolZ - 3.0);
  yardBatch.pushBox("balconyDeck", 17.0, 0.14, 1.1, poolX, 0.02, poolZ + 3.0);
  yardBatch.pushBox("balconyDeck", 1.1, 0.14, 5.0, poolX - 7.95, 0.02, poolZ);
  yardBatch.pushBox("balconyDeck", 1.1, 0.14, 5.0, poolX + 7.95, 0.02, poolZ);
  yardBatch.pushBox("sage", 14.8, 0.06, 5.0, poolX, -0.34, poolZ);

  const waterUniforms = { uTime: { value: 0 }, uClock: { value: 0.25 } };
  const faucets: InteractiveFaucet[] = [];

  // Shared zero-lag GLSL water stream & basin ripple shaders (inactive meshes stay visible=false -> 0 GPU cost)
  const tapStreamMat = new THREE.ShaderMaterial({
    uniforms: { uTime: waterUniforms.uTime },
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    vertexShader: `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: `
      uniform float uTime;
      varying vec2 vUv;
      void main() {
        float flow = fract(vUv.y * 3.2 + uTime * 3.6);
        float streak = 0.65 + 0.35 * sin(flow * 6.28318 + vUv.x * 12.566);
        vec3 col = mix(vec3(0.72, 0.90, 0.97), vec3(0.96, 0.99, 1.0), streak);
        float edge = smoothstep(0.0, 0.14, vUv.y) * smoothstep(1.0, 0.86, vUv.y);
        gl_FragColor = vec4(col, 0.72 * edge * streak);
      }
    `,
  });
  const tapRippleMat = new THREE.ShaderMaterial({
    uniforms: { uTime: waterUniforms.uTime },
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    vertexShader: `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: `
      uniform float uTime;
      varying vec2 vUv;
      void main() {
        float r = length(vUv - 0.5) * 2.0;
        if (r > 1.0) discard;
        float wave = 0.5 + 0.5 * sin(r * 18.0 - uTime * 9.5);
        float alpha = (1.0 - smoothstep(0.18, 1.0, r)) * (0.28 + 0.42 * wave);
        vec3 col = mix(vec3(0.55, 0.84, 0.94), vec3(0.94, 0.98, 1.0), wave);
        gl_FragColor = vec4(col, alpha);
      }
    `,
  });
  const tapHitMat = new THREE.MeshBasicMaterial({
    colorWrite: false,
    depthWrite: false,
    transparent: true,
    opacity: 0,
  });
  const tapStreamGeo = new THREE.CylinderGeometry(0.015, 0.022, 0.14, 12, 1, true);
  const tapRippleGeo = new THREE.CircleGeometry(0.155, 20);
  tapRippleGeo.rotateX(-Math.PI / 2);
  const tapHitGeo = new THREE.BoxGeometry(0.42, 0.44, 0.42);
  createdMaterials.push(tapStreamMat, tapRippleMat, tapHitMat);

  const registerInteractiveTap = (
    unitId: string,
    roomId: string,
    roomKind: "kitchen" | "bath",
    spoutX: number,
    spoutY: number,
    spoutZ: number,
    basinY: number,
    basinZ: number
  ) => {
    const tapGroup = new THREE.Group();
    const hitMesh = new THREE.Mesh(tapHitGeo, tapHitMat);
    hitMesh.position.set(spoutX, spoutY + 0.02, basinZ);

    const streamH = Math.max(0.08, spoutY - basinY);
    const streamMesh = new THREE.Mesh(tapStreamGeo, tapStreamMat);
    streamMesh.scale.y = streamH / 0.13;
    streamMesh.position.set(spoutX, basinY + streamH * 0.5, basinZ);
    streamMesh.visible = false;

    const rippleMesh = new THREE.Mesh(tapRippleGeo, tapRippleMat);
    rippleMesh.position.set(spoutX, basinY + 0.006, basinZ);
    rippleMesh.visible = false;

    tapGroup.add(hitMesh, streamMesh, rippleMesh);
    furnitureRiseGroup.add(tapGroup);
    faucets.push({
      id: `${unitId}::${roomId}`,
      unitId,
      roomId,
      roomKind,
      hitMesh,
      streamMesh,
      rippleMesh,
      isOn: false,
    });
  };
  const matPoolWater = new THREE.ShaderMaterial({
    uniforms: waterUniforms,
    transparent: true,
    vertexShader: `
      uniform float uTime;
      varying vec2 vUv;
      varying float vWave;
      varying float vWaveDx;
      varying float vWaveDz;
      void main() {
        vUv = uv;
        vec3 p = position;
        float w1 = sin(p.x * 2.4 + uTime * 1.9) * 0.022;
        float w2 = cos(p.y * 3.1 - uTime * 1.5) * 0.016;
        float w3 = sin((p.x + p.y) * 4.5 + uTime * 2.4) * 0.008;
        float w = w1 + w2 + w3;
        p.z += w;
        vWave = w;
        vWaveDx = cos(p.x * 2.4 + uTime * 1.9) * 0.05 + cos((p.x + p.y) * 4.5 + uTime * 2.4) * 0.036;
        vWaveDz = -sin(p.y * 3.1 - uTime * 1.5) * 0.05 + cos((p.x + p.y) * 4.5 + uTime * 2.4) * 0.036;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
      }
    `,
    fragmentShader: `
      uniform float uTime;
      uniform float uClock;
      varying vec2 vUv;
      varying float vWave;
      varying float vWaveDx;
      varying float vWaveDz;
      void main() {
        vec3 deep = mix(vec3(0.06, 0.29, 0.37), vec3(0.03, 0.09, 0.14), uClock);
        vec3 shallow = mix(vec3(0.18, 0.54, 0.60), vec3(0.08, 0.22, 0.32), uClock);
        vec3 skyRefl = mix(vec3(0.68, 0.84, 0.94), vec3(0.92, 0.64, 0.38), smoothstep(0.25, 0.65, uClock));
        skyRefl = mix(skyRefl, vec3(0.12, 0.18, 0.28), smoothstep(0.65, 1.0, uClock));

        float caustic = 0.5 + 0.5 * sin(vUv.x * 38.0 + uTime * 2.2) * cos(vUv.y * 32.0 - uTime * 1.7);
        vec3 norm = normalize(vec3(-vWaveDx * 4.0, 1.0, -vWaveDz * 4.0));
        float fresnel = pow(1.0 - max(0.0, norm.y), 2.2);
        vec3 sunDir = normalize(vec3(0.4, 0.65, 0.5));
        float spec = pow(max(0.0, dot(norm, sunDir)), 48.0);

        vec3 baseWater = mix(deep, shallow, clamp(0.42 + vWave * 10.0 + caustic * 0.22, 0.0, 1.0));
        vec3 col = mix(baseWater, skyRefl, clamp(0.24 + fresnel * 0.65, 0.0, 0.78));
        col += mix(vec3(1.0, 0.94, 0.78), vec3(0.96, 0.78, 0.44), uClock) * (spec * 0.85 + smoothstep(0.86, 0.99, caustic + vWave * 6.0) * 0.35);
        gl_FragColor = vec4(col, 0.90);
      }
    `,
  });
  createdMaterials.push(matPoolWater);
  const waterMesh = new THREE.Mesh(new THREE.PlaneGeometry(14.8, 5.0, 32, 14), matPoolWater);
  waterMesh.rotation.x = -Math.PI / 2;
  waterMesh.position.set(poolX, 0.05, poolZ);
  studioYardGroup.add(waterMesh);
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
      // Spinning walnut architectural ceiling fan in primary living & bedrooms (mounted cleanly on slab)
      if ((r.kind === "living" || r.kind === "bedroom") && r.widthM > 2.1 && r.depthM > 2.2) {
        const fanPivot = new THREE.Group();
        fanPivot.position.set(r.cx, wallH - 0.16, r.cz);
        const rod = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 0.22, 8), mats.brass);
        rod.position.y = 0.08;
        const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.095, 0.105, 0.055, 14), mats.darkFrame);
        const bladeGeo = new THREE.BoxGeometry(0.56, 0.012, 0.10);
        fanPivot.add(rod, hub);
        for (let b = 0; b < 4; b++) {
          const arm = new THREE.Group();
          arm.rotation.y = (b / 4) * Math.PI * 2;
          const blade = new THREE.Mesh(bladeGeo, mats.walnut);
          blade.position.set(0.32, 0, 0);
          blade.rotation.x = 0.12;
          arm.add(blade);
          fanPivot.add(arm);
        }
        ceilingGroup.add(fanPivot);
        ceilingFans.push(fanPivot);
      }
      // Recessed warm perimeter ceiling downlights & thin cove light slot (off at 7 AM, warm on at 6 PM)
      const spotR = 0.055;
      const sxOff = Math.max(0.25, r.widthM * 0.28);
      const szOff = Math.max(0.25, r.depthM * 0.28);
      if (r.kind === "living" || r.kind === "dining" || r.kind === "bedroom" || r.kind === "kitchen") {
        for (const [spX, spZ] of [
          [r.cx - sxOff, r.cz - szOff],
          [r.cx + sxOff, r.cz - szOff],
          [r.cx - sxOff, r.cz + szOff],
          [r.cx + sxOff, r.cz + szOff],
        ]) {
          ceilBatch.pushCyl("darkFrame", spotR + 0.02, spotR + 0.02, 0.014, spX, wallH - 0.004, spZ, 12);
          ceilBatch.pushCyl("lampGlow", spotR, spotR, 0.018, spX, wallH - 0.008, spZ, 12);
        }
        // Thin perimeter architectural ceiling cove lip inside major rooms
        if (r.widthM > 2.2 && r.depthM > 2.2) {
          ceilBatch.pushBox("coveGlow", r.widthM * 0.68, 0.022, 0.032, r.cx, wallH - 0.016, r.cz - r.depthM * 0.36);
          ceilBatch.pushBox("coveGlow", r.widthM * 0.68, 0.022, 0.032, r.cx, wallH - 0.016, r.cz + r.depthM * 0.36);
        }
      } else {
        ceilBatch.pushCyl("darkFrame", spotR + 0.02, spotR + 0.02, 0.014, r.cx, wallH - 0.004, r.cz, 12);
        ceilBatch.pushCyl("lampGlow", spotR, spotR, 0.018, r.cx, wallH - 0.008, r.cz, 12);
      }
    } else {
      // Upper-storey concrete balcony overhang slab (casts authentic midday noon shade while allowing low 7 AM / 5 PM rays in)
      ceilBatch.pushBox("ceiling", r.widthM + 0.18, 0.08, r.depthM + 0.18, r.cx, wallH + 0.04, r.cz);
      ceilBatch.pushCyl("darkFrame", 0.055, 0.055, 0.018, r.cx, wallH - 0.005, r.cz, 10);
      ceilBatch.pushCyl("lampGlow", 0.04, 0.04, 0.022, r.cx, wallH - 0.01, r.cz, 10);
    }

    // Room Floor Highlight + 3D Oblique-Safe Raycast Volume
    const fillMat = new THREE.MeshBasicMaterial({
      color: r.unitId === activeUnitId ? 0xd4b483 : 0xffffff,
      transparent: true,
      opacity: r.unitId === activeUnitId ? 0.08 : 0.0,
      depthWrite: false,
    });
    createdMaterials.push(fillMat);
    const floorFillGeo = new THREE.PlaneGeometry(Math.max(0.5, r.widthM - 0.1), Math.max(0.5, r.depthM - 0.1));
    floorFillGeo.rotateX(-Math.PI / 2);
    const floorFillMesh = new THREE.Mesh(floorFillGeo, fillMat);
    floorFillMesh.position.set(r.cx, 0.015, r.cz);
    floorGroup.add(floorFillMesh);

    const hitMat = new THREE.MeshBasicMaterial({
      colorWrite: false,
      depthWrite: false,
      transparent: true,
      opacity: 0,
    });
    createdMaterials.push(hitMat);
    const hitGeo = new THREE.BoxGeometry(Math.max(0.55, r.widthM - 0.06), 1.15, Math.max(0.55, r.depthM - 0.06));
    const hitPlane = new THREE.Mesh(hitGeo, hitMat);
    hitPlane.position.set(r.cx, 0.58, r.cz);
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
      const rw = Math.min(2.05, w * 0.56);
      const rd = Math.min(2.30, d * 0.48);
      // Cycles-baked Plush Fur Rug beneath living lounge
      furnBatch.pushBox("rug", rw, 0.016, rd, cx, 0.008, cz);
      const sofaLen = Math.min(1.88, d * 0.50);
      const sofaX = cx - w * 0.24;
      furnBatch.pushShadowDecal(0.95, sofaLen + 0.3, sofaX, cz);
      kitPlacements.push({
        slot: r.bhk === "3 BHK" ? "FURN_SofaModern" : "FURN_Sofa",
        x: sofaX,
        y: 0.0,
        z: cz,
        targetW: sofaLen,
        targetD: 0.78,
        rotY: Math.PI / 2,
      });
      kitPlacements.push({
        slot: "FURN_ArmChair",
        x: cx - w * 0.05,
        y: 0.0,
        z: cz - rd * 0.34,
        uniformScale: 0.70,
        rotY: 0.35,
      });
      kitPlacements.push({
        slot: "FURN_CoffeeTable",
        x: cx + 0.14,
        y: 0.0,
        z: cz,
        targetW: Math.min(0.72, w * 0.23),
        targetD: Math.min(0.72, w * 0.23),
        targetH: 0.36,
        rotY: 0.25,
      });
      kitPlacements.push({
        slot: "FURN_CeramicPot",
        x: cx + 0.14,
        y: 0.356,
        z: cz - 0.05,
        uniformScale: 0.36,
        rotY: 0.4,
      });
      // Stacked coffee-table architecture books resting flush on 0.36m tabletop
      furnBatch.pushBox("bookTerracotta", 0.24, 0.028, 0.17, cx + 0.12, 0.372, cz + 0.14, 0.18);
      furnBatch.pushBox("bookForest", 0.21, 0.024, 0.15, cx + 0.12, 0.398, cz + 0.14, -0.06);
      // Framed botanical gallery painting over sofa wall
      const artWallX = cx - w * 0.44;
      furnBatch.pushBox("walnut", 0.032, 0.78, 1.06, artWallX, 1.56, cz);
      furnBatch.pushBox("artCanvas", 0.042, 0.68, 0.96, artWallX + 0.008, 1.56, cz);
      // Photoreal Travertine & Fluted Oak Feature TV Wall + Cove Light + Planter
      const tvWallX = cx + w * 0.42;
      const tvW = Math.min(1.85, d * 0.50);
      furnBatch.pushBox("flutedOak", 0.045, 2.38, tvW + 0.24, tvWallX + 0.01, 1.24, cz);
      furnBatch.pushBox("travertine", 0.065, 2.24, tvW * 0.66, tvWallX - 0.01, 1.24, cz);
      furnBatch.pushBox("coveGlow", 0.03, 2.18, tvW + 0.28, tvWallX + 0.025, 1.24, cz);
      furnBatch.pushBox("darkFrame", 0.045, 0.78, tvW * 0.56, tvWallX - 0.048, 1.32, cz);
      kitPlacements.push({
        slot: "FURN_MediaCab",
        x: cx + w * 0.35,
        y: 0.0,
        z: cz,
        targetW: Math.min(1.70, d * 0.46),
        targetD: 0.34,
        rotY: -Math.PI / 2,
      });
      // Grounded ceramic stoneware planter + soil + stem with leaf crown rooted inside pot
      const lpX = cx + w * 0.30;
      const lpZ = cz - d * 0.34;
      furnBatch.pushShadowDecal(0.56, 0.56, lpX, lpZ);
      furnBatch.pushCyl("plantPot", 0.175, 0.135, 0.34, lpX, 0.17, lpZ, 16);
      furnBatch.pushCyl("travertine", 0.19, 0.19, 0.036, lpX, 0.33, lpZ, 16);
      furnBatch.pushCyl("skirt", 0.16, 0.165, 0.03, lpX, 0.34, lpZ, 14);
      furnBatch.pushCyl("walnut", 0.02, 0.034, 0.44, lpX, 0.54, lpZ, 8);
      kitPlacements.push({
        slot: "FURN_Plant",
        x: lpX,
        y: 0.33,
        z: lpZ,
        uniformScale: 0.90,
        rotY: 0.5,
      });
    } else if (r.kind === "dining") {
      const tw = Math.min(1.36, w * 0.58);
      const td = Math.min(0.88, d * 0.42);
      furnBatch.pushShadowDecal(tw + 0.45, td + 0.85, cx, cz);
      kitPlacements.push({
        slot: "FURN_DiningTable",
        x: cx,
        y: 0.0,
        z: cz,
        targetW: tw,
        targetD: td,
        targetH: 0.76,
        rotY: 0,
      });
      kitPlacements.push({
        slot: "FURN_BrassPot",
        x: cx,
        y: 0.758,
        z: cz,
        uniformScale: 0.54,
        rotY: 0.2,
      });
      // Dining side accent art & stacked linen placemats flush at y = 0.76m
      furnBatch.pushBox("towelCream", 0.36, 0.01, 0.26, cx - 0.34, 0.764, cz - td * 0.22);
      furnBatch.pushBox("towelCream", 0.36, 0.01, 0.26, cx + 0.34, 0.764, cz - td * 0.22);
      furnBatch.pushBox("walnut", 0.92, 0.68, 0.03, cx, 1.56, cz - d * 0.44);
      furnBatch.pushBox("artCanvas", 0.82, 0.58, 0.04, cx, 1.56, cz - d * 0.44 + 0.008);
      for (const [cdx, cdz, ry, asym] of [
        [-0.34, -td * 0.55, 0, 0.06],
        [0.34, -td * 0.55, 0, -0.05],
        [-0.34, td * 0.55, Math.PI, -0.07],
        [0.34, td * 0.55, Math.PI, 0.04],
      ] as Array<[number, number, number, number]>) {
        kitPlacements.push({
          slot: "FURN_DiningChair",
          x: cx + cdx,
          y: 0.0,
          z: cz + cdz,
          uniformScale: 0.78,
          rotY: ry + asym,
        });
      }
      // Chandelier suspended by brass downrod flush from 2.70m ceiling slab
      ceilBatch.pushCyl("brass", 0.016, 0.016, 0.22, cx, wallH - 0.11, cz, 8);
      kitPlacements.push({
        slot: "FURN_Chandelier",
        x: cx,
        y: wallH - 0.58,
        z: cz,
        uniformScale: 0.68,
        rotY: 0,
        toCeiling: true,
      });
      // Glowing linear brass chandelier bulbs (sync seamlessly with 7 AM -> 6 PM slider)
      for (const bOff of [-0.20, 0, 0.20]) {
        ceilBatch.pushSphere("lampGlow", 0.030, cx + bOff, wallH - 0.36, cz, 8);
      }
    } else if (r.kind === "kitchen") {
      const cwK = Math.min(w * 0.76, 1.72);
      const backZ = cz - d * 0.34;
      furnBatch.pushShadowDecal(cwK + 0.16, 0.74, cx, backZ);
      // Sleek matte base cabinet + Quartz stone counter + Illuminated backsplash cove
      furnBatch.pushBox("whiteCab", cwK, 0.80, 0.52, cx, 0.40, backZ);
      furnBatch.pushBox("quartz", cwK + 0.03, 0.045, 0.56, cx, 0.825, backZ);
      furnBatch.pushBox("marble", cwK, 0.54, 0.03, cx, 1.12, backZ - 0.25);
      furnBatch.pushBox("coveGlow", cwK * 0.88, 0.035, 0.035, cx, 1.38, backZ - 0.22);
      // Modular walnut upper cabinets + sleek range chimney hood positioned over induction hob
      furnBatch.pushBox("walnut", cwK * 0.46, 0.52, 0.30, cx + cwK * 0.22, 1.88, backZ - 0.10);
      furnBatch.pushBox("darkFrame", 0.50, 0.10, 0.38, cx - cwK * 0.22, 1.56, backZ - 0.04);
      furnBatch.pushBox("darkFrame", 0.18, 0.68, 0.18, cx - cwK * 0.22, 1.94, backZ - 0.10);
      // Integrated 3-burner dark glass induction hob + brushed brass vessel
      furnBatch.pushBox("darkFrame", 0.50, 0.025, 0.34, cx - cwK * 0.22, 0.86, backZ);
      // Stainless undermount sink + tall curved gooseneck mixer faucet
      furnBatch.pushBox("chrome", 0.44, 0.02, 0.32, cx + cwK * 0.20, 0.855, backZ);
      furnBatch.pushBox("chrome", 0.026, 0.24, 0.026, cx + cwK * 0.20, 0.98, backZ - 0.14);
      furnBatch.pushBox("chrome", 0.022, 0.022, 0.13, cx + cwK * 0.20, 1.09, backZ - 0.07);
      registerInteractiveTap(
        r.unitId,
        r.id,
        "kitchen",
        cx + cwK * 0.20,
        1.08,
        backZ - 0.05,
        0.87,
        backZ - 0.03
      );
      kitPlacements.push({
        slot: "FURN_Kettle",
        x: cx - cwK * 0.01,
        y: 0.846,
        z: backZ,
        uniformScale: 0.56,
        rotY: 0.45,
      });
      kitPlacements.push({
        slot: "FURN_BrassPot",
        x: cx - cwK * 0.24,
        y: 0.846,
        z: backZ,
        uniformScale: 0.50,
        rotY: 0.2,
      });
      // Teak cutting board + matte ceramic canister jars flush on 0.847m quartz prep counter
      furnBatch.pushBox("walnut", 0.28, 0.022, 0.20, cx - cwK * 0.02, 0.858, backZ + 0.14, 0.08);
      furnBatch.pushCyl("plantPot", 0.045, 0.045, 0.14, cx + cwK * 0.36, 0.916, backZ - 0.12, 10);
      furnBatch.pushCyl("towelCream", 0.04, 0.04, 0.11, cx + cwK * 0.29, 0.901, backZ - 0.13, 10);
      if (w >= 2.0) {
        // Slim stainless smart refrigerator tucked cleanly away from doors
        furnBatch.pushBox("chrome", 0.54, 1.72, 0.54, cx - w * 0.34, 0.86, cz + d * 0.20);
        furnBatch.pushBox("darkFrame", 0.02, 1.66, 0.04, cx - w * 0.34 + 0.26, 0.86, cz + d * 0.20);
      }
    } else if (r.kind === "bedroom") {
      const hasWardrobe = w > 2.65;
      const bedW = Math.min(1.30, w * 0.44);
      const bedL = Math.min(1.64, d * 0.48);
      const bedX = cx - (hasWardrobe ? 0.14 : 0.0);
      const headWallZ = cz - bedL * 0.5 - 0.08;
      // Vertical Fluted Oak Headboard Accent Wall + Top Grazing Cove LED Bar (matching 7 AM/6 PM bedroom reference!)
      furnBatch.pushBox("flutedOak", Math.min(w * 0.78, bedW + 1.05), 2.38, 0.045, bedX, 1.24, headWallZ);
      furnBatch.pushBox("coveGlow", Math.min(w * 0.74, bedW + 0.98), 0.03, 0.035, bedX, 2.45, headWallZ + 0.015);
      furnBatch.pushBox("rug", bedW + 0.36, 0.016, bedL + 0.30, bedX, 0.008, cz + 0.06);
      furnBatch.pushShadowDecal(bedW + 0.26, bedL + 0.22, bedX, cz);
      kitPlacements.push({
        slot: "FURN_Bed",
        x: bedX,
        y: 0.012,
        z: cz + 0.06,
        targetW: bedW,
        targetD: bedL,
        targetH: 0.98,
        rotY: 0,
      });
      kitPlacements.push({
        slot: "FURN_Pillows",
        x: bedX,
        y: 0.41,
        z: cz - bedL * 0.24,
        uniformScale: 0.58,
        rotY: 0,
      });
      // Every nightstand & table lamp sits cleanly grounded — zero lamps without a physical table!
      const nsSides: number[] = hasWardrobe ? [-1, 1] : [-1];
      const nsScale = hasWardrobe ? 0.68 : 0.56;
      const nsTopY = 0.616 * nsScale;
      for (const sgn of nsSides) {
        const lx = bedX + sgn * (bedW * 0.5 + (hasWardrobe ? 0.24 : 0.20));
        const lz = cz - bedL * 0.34;
        kitPlacements.push({
          slot: "FURN_Nightstand",
          x: lx,
          y: 0.0,
          z: lz,
          uniformScale: nsScale,
          rotY: 0,
        });
        furnBatch.pushCyl("brass", 0.035, 0.055, 0.16, lx, nsTopY + 0.075, lz, 10);
        furnBatch.pushCyl("lampGlow", 0.078, 0.105, 0.17, lx, nsTopY + 0.23, lz, 12);
      }
      if (hasWardrobe) {
        kitPlacements.push({
          slot: "FURN_Diya",
          x: bedX - bedW * 0.5 - 0.24,
          y: nsTopY - 0.002,
          z: cz - bedL * 0.34 + 0.10,
          uniformScale: 0.56,
          rotY: 0.3,
        });
        kitPlacements.push({
          slot: "FURN_MediaCab",
          x: cx + w * 0.41,
          y: 0.0,
          z: cz - d * 0.10,
          targetW: Math.min(1.12, d * 0.34),
          targetD: 0.34,
          targetH: 1.78,
          rotY: -Math.PI / 2,
        });
      }
    } else if (r.kind === "bath") {
      const vanW = Math.min(0.76, w * 0.46);
      const vanZ = cz - d * 0.28;
      // Floating walnut vanity + ceramic vessel sink + Halo Backlit Mirror + Tall Chrome Faucet
      furnBatch.pushShadowDecal(vanW + 0.06, 0.42, cx, vanZ);
      furnBatch.pushBox("walnut", vanW, 0.46, 0.40, cx, 0.48, vanZ);
      furnBatch.pushBox("porcelain", vanW + 0.02, 0.04, 0.42, cx, 0.73, vanZ);
      furnBatch.pushCyl("porcelain", 0.19, 0.13, 0.11, cx, 0.805, vanZ, 16);
      furnBatch.pushBox("chrome", 0.024, 0.18, 0.024, cx, 0.90, vanZ - 0.13);
      furnBatch.pushBox("chrome", 0.022, 0.022, 0.13, cx, 0.985, vanZ - 0.06);
      registerInteractiveTap(
        r.unitId,
        r.id,
        "bath",
        cx,
        0.975,
        vanZ - 0.02,
        0.785,
        vanZ
      );
      furnBatch.pushBox("mirror", 0.56, 0.72, 0.025, cx, 1.48, vanZ - 0.19);
      furnBatch.pushBox("coveGlow", 0.62, 0.78, 0.014, cx, 1.48, vanZ - 0.205);
      // Towel rail bar & draped cotton bath towel on vanity side + soap dispenser tray
      furnBatch.pushBox("brass", 0.02, 0.02, 0.34, cx + vanW * 0.52, 0.66, vanZ);
      furnBatch.pushBox("towelCream", 0.045, 0.34, 0.22, cx + vanW * 0.53, 0.50, vanZ);
      furnBatch.pushBox("towelCream", 0.22, 0.045, 0.14, cx - vanW * 0.30, 0.76, vanZ + 0.06, 0.15);
      furnBatch.pushCyl("brass", 0.028, 0.032, 0.11, cx + vanW * 0.28, 0.79, vanZ + 0.06, 10);

      // Modern Walk-In Frameless Glass Shower Enclosure + Overhead Rain Shower
      const shX = cx - w * 0.26;
      const shZ = cz + d * 0.16;
      furnBatch.pushBox("glass", 0.025, 1.98, Math.min(0.74, d * 0.42), shX + 0.28, 1.0, shZ);
      furnBatch.pushBox("darkFrame", 0.035, 2.0, 0.035, shX + 0.28, 1.0, shZ - Math.min(0.36, d * 0.20));
      furnBatch.pushBox("brass", 0.022, 1.35, 0.022, shX, 1.42, shZ + 0.14);
      furnBatch.pushCyl("brass", 0.12, 0.12, 0.025, shX, 2.08, shZ + 0.02, 14);

      if (d > 1.32) {
        // Slim Rimless Wall-Hung Porcelain WC
        furnBatch.pushCyl("porcelain", 0.16, 0.13, 0.36, cx + w * 0.24, 0.18, cz + d * 0.18, 14);
        furnBatch.pushBox("porcelain", 0.30, 0.38, 0.16, cx + w * 0.24, 0.54, cz + d * 0.29);
      }
    } else if (r.kind === "puja") {
      // Sacred Illuminated Modern Puja Mandir tucked cleanly against rear wall (zero walkway block)
      const backZ = cz - Math.min(0.28, d * 0.28);
      const mW = Math.min(0.78, w * 0.70);
      furnBatch.pushShadowDecal(mW + 0.12, 0.44, cx, backZ);
      furnBatch.pushBox("marble", mW, 0.78, 0.36, cx, 0.39, backZ);
      furnBatch.pushBox("walnut", mW + 0.04, 0.05, 0.40, cx, 0.80, backZ);
      // Warm Amber Illuminated Carved Back Panel + Twin Teak Temple Pillars + Shikhar Canopy
      furnBatch.pushBox("coveGlow", mW * 0.72, 1.04, 0.03, cx, 1.36, backZ - 0.14);
      furnBatch.pushBox("walnut", 0.06, 1.12, 0.10, cx - mW * 0.42, 1.38, backZ - 0.06);
      furnBatch.pushBox("walnut", 0.06, 1.12, 0.10, cx + mW * 0.42, 1.38, backZ - 0.06);
      furnBatch.pushBox("walnut", mW + 0.06, 0.10, 0.34, cx, 1.94, backZ - 0.02);
      furnBatch.pushBox("brass", mW * 0.55, 0.14, 0.22, cx, 2.06, backZ - 0.02);
      // Twin Hanging Brass Temple Bell & Chain anchored cleanly to canopy underside
      furnBatch.pushCyl("brass", 0.008, 0.008, 0.14, cx, 1.84, backZ + 0.05, 8);
      furnBatch.pushCyl("brass", 0.035, 0.06, 0.10, cx, 1.75, backZ + 0.05, 10);
      kitPlacements.push({
        slot: "FURN_Diya",
        x: cx - 0.12,
        y: 0.824,
        z: backZ + 0.02,
        uniformScale: 0.86,
        rotY: 0,
      });
      kitPlacements.push({
        slot: "FURN_BrassPot",
        x: cx + 0.14,
        y: 0.824,
        z: backZ + 0.02,
        uniformScale: 0.56,
        rotY: 0.25,
      });
    } else if (r.kind === "balcony") {
      // Grounded balcony ceramic planters & patio seating (flush on y = 0.0 deck slab; stem rooted in pot!)
      const alongX = w >= d;
      const p1X = alongX ? cx - Math.min(0.95, w * 0.28) : cx;
      const p1Z = alongX ? cz : cz - Math.min(0.70, d * 0.24);
      const p2X = alongX ? cx - Math.min(0.55, w * 0.16) : cx - w * 0.12;
      const p2Z = alongX ? cz + Math.min(0.32, d * 0.22) : cz - Math.min(0.36, d * 0.12);

      furnBatch.pushShadowDecal(0.52, 0.52, p1X, p1Z);
      furnBatch.pushCyl("plantPot", 0.165, 0.125, 0.32, p1X, 0.16, p1Z, 16);
      furnBatch.pushCyl("travertine", 0.18, 0.18, 0.034, p1X, 0.31, p1Z, 16);
      furnBatch.pushCyl("skirt", 0.15, 0.155, 0.028, p1X, 0.32, p1Z, 14);
      furnBatch.pushCyl("walnut", 0.018, 0.032, 0.42, p1X, 0.52, p1Z, 8);
      kitPlacements.push({
        slot: "FURN_Plant",
        x: p1X,
        y: 0.31,
        z: p1Z,
        uniformScale: 0.84,
        rotY: 0.8,
      });
      furnBatch.pushShadowDecal(0.30, 0.30, p2X, p2Z);
      kitPlacements.push({
        slot: "FURN_PlantLush",
        x: p2X,
        y: 0.0,
        z: p2Z,
        uniformScale: 1.45,
        rotY: 0.35,
      });
      if (Math.min(w, d) >= 1.15 && Math.max(w, d) >= 1.8) {
        kitPlacements.push({
          slot: "FURN_ArmChair",
          x: alongX ? cx + Math.min(0.85, w * 0.22) : cx,
          y: 0.0,
          z: alongX ? cz : cz + Math.min(0.65, d * 0.22),
          uniformScale: 0.56,
          rotY: alongX ? -0.78 : Math.PI * 0.85,
        });
      }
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
      wallsBatch.pushBox("balconyDeck", len + 0.12, 0.045, thk + 0.06, mx, 0.43, mz, angleY);
      wallsBatch.pushBox("glass", len + 0.04, 0.62, 0.03, mx, 0.74, mz, angleY);
      wallsBatch.pushBox("darkFrame", len + 0.08, 0.05, 0.07, mx, 1.075, mz, angleY);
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
          const sideW = Math.min(0.30, oLen * 0.22);
          for (const sgn of [-1, 1]) {
            const off = sgn * (oLen * 0.5 - sideW * 0.26);
            kitPlacements.push({
              slot: "FURN_Curtain",
              x: ox + ux * off,
              y: botY,
              z: oz + uz * off,
              targetW: sideW,
              targetH: ch,
              rotY: angleY,
            });
            // Dynamic motorized pleated linen curtain panels (slide open 0% <-> 100% closed + gentle breeze sway!)
            const pGeo = new THREE.BoxGeometry(oLen * 0.52, ch * 0.97, 0.016);
            const pMesh = new THREE.Mesh(pGeo, mats.sheerCurtain);
            pMesh.position.set(ox + ux * off, botY + ch * 0.485, oz + uz * off);
            pMesh.rotation.y = angleY;
            pMesh.scale.x = 0.28; // starts gracefully parked at 28% (25% default curtain closure)
            wallsRiseGroup.add(pMesh);
            curtainPanels.push({
              mesh: pMesh,
              baseX: ox,
              baseZ: oz,
              ux,
              uz,
              span: oLen * 0.52,
              side: sgn,
              phase: ox * 0.7 + oz * 0.5,
            });
          }
          // Floor sun-beam projection light pool directly inside room opening (dims as curtains close; works on Mobile 60 FPS!)
          const patchGeo = new THREE.PlaneGeometry(Math.max(0.9, oLen * 0.95), op.type === "balcony-glass" ? 2.4 : 1.75);
          patchGeo.rotateX(-Math.PI / 2);
          const patchMesh = new THREE.Mesh(patchGeo, mats.sunBeam);
          const inX = -uz;
          const inZ = ux;
          patchMesh.position.set(ox + inX * 0.95, 0.014, oz + inZ * 0.95);
          patchMesh.rotation.y = angleY;
          floorGroup.add(patchMesh);
          sunPatches.push({
            mesh: patchMesh,
            cx: ox,
            cz: oz,
            baseScale: op.type === "balcony-glass" ? 1.15 : 0.95,
            angleY,
            isBalcony: op.type === "balcony-glass",
          });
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
          leafMesh.castShadow = true;
          leafMesh.receiveShadow = true;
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
  yardBatch.commit(studioYardGroup, mats);
  wallsBatch.commit(wallsRiseGroup, mats);
  furnBatch.commit(furnitureRiseGroup, mats);
  ceilBatch.commit(ceilingGroup, mats);

  // Hydrate shared curved Poly Haven models + drapes via GPU InstancedMesh (1 draw call per mesh!)
  loadSharedFurnitureKit().then((kitMap) => {
    if (disposed || kitMap.size === 0) return;

    const grouped = new Map<string, KitPlacement[]>();
    for (const p of kitPlacements) {
      let arr = grouped.get(p.slot);
      if (!arr) {
        arr = [];
        grouped.set(p.slot, arr);
      }
      arr.push(p);
    }

    const dummy = new THREE.Object3D();
    const instMat = new THREE.Matrix4();

    grouped.forEach((items, slotName) => {
      const slot = kitMap.get(slotName);
      if (!slot || items.length === 0) return;

      const isSofaSlot = slotName === "FURN_Sofa" || slotName === "FURN_SofaModern";
      for (const part of slot.parts) {
        let partMat = part.material;
        if (isSofaSlot) {
          const cloneOne = (mt: THREE.Material): THREE.Material => {
            const sm = mt as THREE.MeshStandardMaterial;
            if (!sm || !sm.isMeshStandardMaterial) return mt;
            const cloned = sm.clone();
            sofaClonedMaterials.push(cloned);
            return cloned;
          };
          partMat = Array.isArray(part.material)
            ? part.material.map(cloneOne)
            : cloneOne(part.material);
        }

        const im = new THREE.InstancedMesh(part.geometry, partMat, items.length);
        im.frustumCulled = false;
        const skipCast = items[0]?.toCeiling || slotName === "FURN_Curtain";
        im.castShadow = !skipCast;
        im.receiveShadow = true;

        items.forEach((item, idx) => {
          const uSc = item.uniformScale ?? 1.0;
          const sx = item.targetW ? item.targetW / slot.size.x : uSc;
          const sy = item.targetH ? item.targetH / slot.size.y : uSc;
          const sz = item.targetD ? item.targetD / slot.size.z : uSc;

          dummy.position.set(item.x, item.y, item.z);
          dummy.rotation.set(0, item.rotY, 0);
          dummy.scale.set(sx, sy, sz);
          dummy.updateMatrix();
          instMat.copy(dummy.matrix).multiply(part.localMatrix);
          im.setMatrixAt(idx, instMat);
        });
        im.instanceMatrix.needsUpdate = true;

        const targetGrp = items[0]?.toCeiling ? ceilingKitGroup : instancedKitGroup;
        targetGrp.add(im);
        instancedMeshesToDispose.push(im);
        if (isSofaSlot) {
          sofaMeshes.push(im);
        }
      }
    });

    onAsyncAssetsReady?.();
  });

  const setSofaFabricColor = (hex: number) => {
    for (const sm of sofaClonedMaterials) {
      sm.color.setHex(hex);
      sm.needsUpdate = true;
    }
    (mats.sofa as THREE.MeshStandardMaterial).color.setHex(hex);
  };

  // Clean disposal & Zero-Rebuild Material Swatch + Interactive Tap Helpers
  const setFaucetRunning = (unitId: string, roomId: string, on: boolean) => {
    for (const f of faucets) {
      if (f.unitId === unitId && f.roomId === roomId) {
        f.isOn = on;
        f.streamMesh.visible = on;
        f.rippleMesh.visible = on;
      }
    }
  };

  const setAllFaucets = (on: boolean) => {
    for (const f of faucets) {
      f.isOn = on;
      f.streamMesh.visible = on;
      f.rippleMesh.visible = on;
    }
  };

  let activePreset: InteriorFinishPreset = "teak";
  let activeWallHex: number | null = null;
  let lastClock = 0.25;
  let lastCurtainClosure = 0.22;

  const setWallShade = (shadeId: WallShadeId) => {
    const found = WALL_SHADES.find((s) => s.id === shadeId);
    activeWallHex = found ? found.hex : null;
    updateLightingFromClock(lastClock, activePreset);
  };

  const setCurtainClosure = (closure01: number, breezeTimeSec = 0) => {
    const c = Math.max(0, Math.min(1, closure01));
    lastCurtainClosure = c;
    const widthScale = 0.22 + c * 0.78;
    for (const cp of curtainPanels) {
      cp.mesh.scale.x = widthScale;
      // Outer edge stays pinned at jamb while inner hem pulls cleanly toward center
      const halfOpenLen = cp.span * 0.96;
      const panelHalf = cp.span * widthScale * 0.5;
      const shiftFromCenter = cp.side * Math.max(0, halfOpenLen - panelHalf);
      cp.mesh.position.x = cp.baseX + cp.ux * shiftFromCenter;
      cp.mesh.position.z = cp.baseZ + cp.uz * shiftFromCenter;
      cp.mesh.rotation.z = Math.sin(breezeTimeSec * 1.45 + cp.phase) * 0.018 * (1 - c * 0.5);
    }
    const sunBeamMat = mats.sunBeam as THREE.MeshBasicMaterial;
    const duskDim = 1 - THREE.MathUtils.smoothstep(lastClock, 0.78, 1.0);
    sunBeamMat.opacity = (0.12 + 0.36 * Math.sin(Math.max(0.05, lastClock) * Math.PI)) * (1 - c * 0.85) * duskDim;
  };

  const updateLightingFromClock = (clock01: number, preset: InteriorFinishPreset) => {
    const c = Math.max(0, Math.min(1, clock01));
    const duskFactor = THREE.MathUtils.smoothstep(c, 0.52, 0.96);
    const lampBoost = preset === "evening" ? 1.2 : preset === "marble" ? 0.95 : 1.0;
    matLampGlow.emissiveIntensity = (0.04 + duskFactor * 2.35) * lampBoost;
    matCoveGlow.emissiveIntensity = (0.02 + duskFactor * 1.72) * lampBoost;

    const wallMat = mats.wall as THREE.MeshStandardMaterial;
    if (activeWallHex !== null) {
      wallMat.color.setHex(activeWallHex);
      if (duskFactor > 0.1) {
        wallMat.color.lerp(new THREE.Color(0xcab69b), duskFactor * 0.32);
      }
    } else if (preset === "marble") {
      wallMat.color.setRGB(
        THREE.MathUtils.lerp(0.98, 0.91, duskFactor * 0.55),
        THREE.MathUtils.lerp(0.98, 0.87, duskFactor * 0.55),
        THREE.MathUtils.lerp(0.99, 0.82, duskFactor * 0.55)
      );
    } else if (preset === "evening") {
      wallMat.color.setRGB(0.85, 0.81, 0.74);
    } else {
      wallMat.color.setRGB(
        THREE.MathUtils.lerp(0.96, 0.89, duskFactor * 0.65),
        THREE.MathUtils.lerp(0.94, 0.84, duskFactor * 0.65),
        THREE.MathUtils.lerp(0.90, 0.77, duskFactor * 0.65)
      );
    }

    // Angle & warm color shift on floor sun patches following 7 AM -> 12 PM -> 6 PM Guwahati sun trajectory
    const sunBeamMat = mats.sunBeam as THREE.MeshBasicMaterial;
    const noonDip = Math.abs(c - 0.48) * 2.0; // Low angle at 7 AM & 6 PM stretches floor sunbeams!
    const warmth = THREE.MathUtils.smoothstep(c, 0.55, 0.95);
    sunBeamMat.color.setRGB(
      1.0,
      THREE.MathUtils.lerp(0.91, 0.72, warmth),
      THREE.MathUtils.lerp(0.74, 0.42, warmth)
    );
    sunBeamMat.opacity =
      (0.14 + 0.38 * Math.sin(Math.max(0.06, c) * Math.PI)) *
      (1 - lastCurtainClosure * 0.85) *
      (1 - THREE.MathUtils.smoothstep(c, 0.82, 1.0));
    const stretchZ = 0.68 + noonDip * 0.75;
    for (const sp of sunPatches) {
      sp.mesh.scale.z = sp.baseScale * stretchZ;
    }
  };

  const applyFinishPreset = (preset: InteriorFinishPreset) => {
    activePreset = preset;
    const oakMat = mats.oak as THREE.MeshStandardMaterial;
    const marbleMat = mats.marble as THREE.MeshStandardMaterial;
    const walnutMat = mats.walnut as THREE.MeshStandardMaterial;
    const whiteCabMat = mats.whiteCab as THREE.MeshStandardMaterial;
    if (preset === "marble") {
      oakMat.color.setHex(0xe8dfd2);
      marbleMat.color.setHex(0xf4f7fb);
      walnutMat.color.setHex(0x6e5644);
      whiteCabMat.color.setHex(0xf5f5f7);
    } else if (preset === "evening") {
      oakMat.color.setHex(0xd2bfa5);
      marbleMat.color.setHex(0xd6cfc2);
      walnutMat.color.setHex(0x472d1c);
      whiteCabMat.color.setHex(0xd6d0c4);
    } else {
      oakMat.color.setHex(0xffffff);
      marbleMat.color.setHex(0xffffff);
      walnutMat.color.setHex(0x5c3c27);
      whiteCabMat.color.setHex(0xebe7df);
    }
    updateLightingFromClock(lastClock, activePreset);
  };

  const setLightingClock = (clock01: number, preset?: InteriorFinishPreset) => {
    lastClock = clock01;
    if (preset) activePreset = preset;
    updateLightingFromClock(lastClock, activePreset);
  };

  const dispose = () => {
    disposed = true;
    doorGeoTemplate.dispose();
    tapStreamGeo.dispose();
    tapRippleGeo.dispose();
    tapHitGeo.dispose();
    instancedMeshesToDispose.forEach((im) => im.dispose());
    floorGroup.traverse((obj) => {
      if ((obj as THREE.Mesh).geometry) (obj as THREE.Mesh).geometry.dispose();
    });
    studioYardGroup.traverse((obj) => {
      if ((obj as THREE.Mesh).geometry) (obj as THREE.Mesh).geometry.dispose();
    });
    wallsRiseGroup.traverse((obj) => {
      if ((obj as THREE.Mesh).geometry) (obj as THREE.Mesh).geometry.dispose();
    });
    furnitureRiseGroup.traverse((obj) => {
      const m = obj as THREE.Mesh;
      if (m.geometry && !(m as THREE.InstancedMesh).isInstancedMesh) m.geometry.dispose();
    });
    furnBatch.buckets.clear();
    ceilBatch.buckets.clear();
    ceilingGroup.traverse((obj) => {
      const m = obj as THREE.Mesh;
      if (m.geometry && !(m as THREE.InstancedMesh).isInstancedMesh) m.geometry.dispose();
    });
    createdMaterials.forEach((m) => m.dispose());
    sofaClonedMaterials.forEach((m) => m.dispose());
    createdTextures.forEach((t) => t.dispose());
  };

  return {
    root,
    floorGroup,
    studioYardGroup,
    wallsRiseGroup,
    furnitureRiseGroup,
    ceilingGroup,
    colliders,
    doors,
    roomZones,
    faucets,
    sofaMeshes,
    ceilingFans,
    curtainPanels,
    sunPatches,
    setSofaFabricColor,
    setWallShade,
    setCurtainClosure,
    setFaucetRunning,
    setAllFaucets,
    applyFinishPreset,
    setLightingClock,
    waterUniforms,
    emissiveMaterials: [matLampGlow, matCoveGlow],
    dispose,
  };
}
