"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import * as THREE from "three";
import { OrbitControls } from "three/examples/jsm/controls/OrbitControls.js";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { Footprints, Compass, RotateCcw, Droplets, Sofa, Play, Eye, Sparkles, Wind } from "lucide-react";
import {
  BLOCK_CONFIG,
  SHREE_TOWER_UNITS,
  type BlockId,
  type RoomSpec3D,
  type UnitSpec3D,
} from "@/lib/shreeTower3DData";
import {
  WALL_SHADES,
  buildRealWingModel,
  getSharedDracoLoader,
  loadSharedHouseData,
  type BuiltWingScene,
  type HouseData,
  type HouseRoom,
  type InteriorFinishPreset,
  type WallShadeId,
} from "@/lib/shreeUnifiedFloorBuilder";
import { computeGuwahatiSolarState } from "@/lib/guwahatiSolar";
import { buildRealisticEnvironment } from "@/lib/realisticEnvironmentBuilder";
import ArchitecturalSkeleton from "@/components/ui/ArchitecturalSkeleton";

export type UnifiedStageMode = "exterior" | "floorplan" | "walk";
export type OrbitColorMode = "model" | "status";
export type OrbitCameraFocus = "tower" | "arrival";

export const SOFA_FABRIC_SWATCHES = [
  { id: "linen", label: "Sand Linen", hex: 0xd6cfc2, dot: "#D6CFC2" },
  { id: "emerald", label: "Emerald Velvet", hex: 0x285240, dot: "#285240" },
  { id: "cognac", label: "Cognac Tan", hex: 0x8b5232, dot: "#8B5232" },
  { id: "slate", label: "Midnight Slate", hex: 0x343b46, dot: "#343B46" },
] as const;

export interface UnifiedHoveredRoom {
  unit: UnitSpec3D;
  room: RoomSpec3D;
  screenX: number;
  screenY: number;
}

interface ShreeTowerUnified3DProps {
  mode: UnifiedStageMode;
  selectedBlock: BlockId;
  selectedFloor: 1 | 2 | 3 | 4 | 5 | 6;
  selectedUnitId: string;
  selectedRoomId: string;
  colorMode: OrbitColorMode;
  cameraFocus: OrbitCameraFocus;
  sunRatio: number;
  zoomLevel: number;
  autoOrbit: boolean;
  tourActive: boolean;
  buildSignal: number;
  resetSignal: number;
  onStopTour?: () => void;
  onHoverFloor?: (block: BlockId | null, floor: number | null) => void;
  onSelectFloorCutaway?: (block: BlockId, floor: 1 | 2 | 3 | 4 | 5 | 6) => void;
  onHoverRoom?: (payload: UnifiedHoveredRoom | null) => void;
  onSelectRoom?: (unit: UnitSpec3D, room: RoomSpec3D, enterWalk?: boolean) => void;
  onWalkLocationChange?: (unitId: string, roomId: string, title: string, dims: string) => void;
  onModeChange?: (mode: UnifiedStageMode) => void;
  onSunRatioChange?: (nextRatio: number) => void;
}

interface ExteriorFloorNode {
  block: BlockId;
  floor: 1 | 2 | 3 | 4 | 5 | 6;
  obj: THREE.Object3D;
  baseX: number;
  baseY: number;
  baseZ: number;
  currentY: number;
  hitMesh: THREE.Mesh;
  warmMats: THREE.MeshStandardMaterial[];
  glassMats: THREE.MeshStandardMaterial[];
  litFactor: number;
}

const FLOOR_PITCH = 2.65;
const STILT_H = 2.55;
const EYE_HEIGHT = 1.62;

export default function ShreeTowerUnified3D({
  mode,
  selectedBlock,
  selectedFloor,
  selectedUnitId,
  selectedRoomId,
  colorMode,
  cameraFocus,
  sunRatio,
  zoomLevel,
  autoOrbit,
  tourActive,
  buildSignal,
  resetSignal,
  onStopTour,
  onHoverFloor,
  onSelectFloorCutaway,
  onHoverRoom,
  onSelectRoom,
  onWalkLocationChange,
  onModeChange,
  onSunRatioChange,
}: ShreeTowerUnified3DProps) {
  const mountRef = useRef<HTMLDivElement>(null);
  const joystickBaseRef = useRef<HTMLDivElement>(null);
  const joystickKnobRef = useRef<HTMLDivElement>(null);

  const [sceneReady, setSceneReady] = useState(false);
  const [loadProgress, setLoadProgress] = useState(14);
  const [sceneError, setSceneError] = useState(false);
  const [wallToast, setWallToast] = useState(false);
  const [walkRoomTitle, setWalkRoomTitle] = useState("Living Hall");
  const [walkRoomDims, setWalkRoomDims] = useState("3.30 × 5.10 m");
  const [minimapPaths, setMinimapPaths] = useState<{ viewBox: string; d: string }>({
    viewBox: "-24 -12 42 24",
    d: "",
  });
  const [playerMini, setPlayerMini] = useState({ x: 0, z: 0, yaw: 0 });
  const [isTouchViewport, setIsTouchViewport] = useState(false);
  const [finishPreset, setFinishPreset] = useState<InteriorFinishPreset>("teak");
  const [wallShadeId, setWallShadeId] = useState<WallShadeId>("ivory");
  const [curtainClosure, setCurtainClosure] = useState<number>(0.22);
  const [fanSpinOn, setFanSpinOn] = useState<boolean>(true);
  const [liveHomeMode, setLiveHomeMode] = useState<boolean>(false);
  const [studioDrawerOpen, setStudioDrawerOpen] = useState<boolean>(false);
  const [sofaSwatchIdx, setSofaSwatchIdx] = useState<number>(0);
  const [sofaToast, setSofaToast] = useState<string>("");
  const [tourStageCaption, setTourStageCaption] = useState<string>("");
  const [tapWaterOn, setTapWaterOn] = useState(false);
  const [stageVeil, setStageVeil] = useState(false);
  const [activeWalkRoomKind, setActiveWalkRoomKind] = useState<HouseRoom["kind"] | "corridor">("living");
  const [activeWalkFaucetRoom, setActiveWalkFaucetRoom] = useState<{ unitId: string; roomId: string } | null>(null);

  const callbacksRef = useRef({
    onStopTour,
    onHoverFloor,
    onSelectFloorCutaway,
    onHoverRoom,
    onSelectRoom,
    onWalkLocationChange,
    onModeChange,
    onSunRatioChange,
  });
  callbacksRef.current = {
    onStopTour,
    onHoverFloor,
    onSelectFloorCutaway,
    onHoverRoom,
    onSelectRoom,
    onWalkLocationChange,
    onModeChange,
    onSunRatioChange,
  };

  const stateRef = useRef({
    mode,
    selectedBlock,
    selectedFloor,
    selectedUnitId,
    selectedRoomId,
    colorMode,
    cameraFocus,
    targetClock: sunRatio,
    smoothedClock: sunRatio,
    zoomLevel,
    autoOrbit,
    tourActive,
    prevTourActive: tourActive,
    buildSignal,
    resetSignal,
    hoveredFloorKey: "",
    hoveredRoomKey: "",
    prevMode: mode,
    prevBlock: selectedBlock,
    prevFloor: selectedFloor,
    prevUnitId: selectedUnitId,
    prevRoomId: selectedRoomId,
    prevZoom: zoomLevel,
    prevReset: resetSignal,
    prevBuild: buildSignal,
    finishPreset: "teak" as InteriorFinishPreset,
    wallShadeId: "ivory" as WallShadeId,
    curtainClosure: 0.22,
    fanSpinOn: true,
    liveHomeMode: false,
    sofaSwatchIdx: 0,
    sofaColorHex: SOFA_FABRIC_SWATCHES[0].hex as number,
    tapWaterOn: false,
    buildStartMs: 0,
    buildPlaying: true,
    tourStartMs: 0,
    tourPhase: -1,
    tourSofaStep: 0,
    tourLastSunSyncMs: 0,
    cutawayAnim: {
      active: false,
      block: "Block A" as BlockId,
      floor: 1 as 1 | 2 | 3 | 4 | 5 | 6,
      startMs: 0,
      durationMs: 650,
    },
    planAnimT: 0,
    camFlyT: 0,
    needsRender: true,
  });

  const walkInputRef = useRef({
    x: 0,
    z: 0,
    yaw: 0,
    pitch: 0,
    vx: 0,
    vz: 0,
    bobPhase: 0,
    joyX: 0,
    joyY: 0,
    keys: new Set<string>(),
    draggingLook: false,
    lookPointerId: null as number | null,
    lastLookX: 0,
    lastLookY: 0,
    flyFromPos: new THREE.Vector3(),
    flyFromYaw: 0,
    flyFromPitch: -0.06,
  });

  const wakeRef = useRef<() => void>(() => {});
  const veilTimerRef = useRef<number | null>(null);
  const sofaToastTimerRef = useRef<number | null>(null);
  const joyPointerIdRef = useRef<number | null>(null);
  const houseDataRef = useRef<HouseData | null>(null);
  const builtWingRef = useRef<BuiltWingScene | null>(null);
  const builtWingBlockRef = useRef<BlockId | null>(null);
  const pendingExactHouseRoomRef = useRef<{ unitId: string; roomId: string } | null>(null);
  const teleportWalkRef = useRef<(unitId: string, roomId: string, flySmooth?: boolean) => void>(
    () => {}
  );

  // Track responsive touch/phone viewport for virtual joystick visibility
  useEffect(() => {
    const check = () => {
      const coarse = window.matchMedia?.("(pointer: coarse)").matches;
      setIsTouchViewport(window.innerWidth < 1024 || coarse);
    };
    check();
    window.addEventListener("resize", check);
    return () => window.removeEventListener("resize", check);
  }, []);

  // Sync React props to imperative WebGL state
  useEffect(() => {
    const st = stateRef.current;
    const modeChanged = st.prevMode !== mode;
    const blockChanged = st.prevBlock !== selectedBlock;
    const floorChanged = st.prevFloor !== selectedFloor;
    const resetTriggered = st.prevReset !== resetSignal;
    const buildTriggered = st.prevBuild !== buildSignal;
    const zoomChanged = Math.abs(st.prevZoom - zoomLevel) > 0.001;
    const roomChanged = st.prevRoomId !== selectedRoomId || st.prevUnitId !== selectedUnitId;
    const tourToggled = st.prevTourActive !== tourActive;

    st.mode = mode;
    st.selectedBlock = selectedBlock;
    st.selectedFloor = selectedFloor;
    st.selectedUnitId = selectedUnitId;
    st.selectedRoomId = selectedRoomId;
    st.colorMode = colorMode;
    st.cameraFocus = cameraFocus;
    st.targetClock = sunRatio;
    st.zoomLevel = zoomLevel;
    st.autoOrbit = autoOrbit;
    st.tourActive = tourActive;
    st.prevTourActive = tourActive;

    if (tourToggled) {
      if (tourActive) {
        st.tourStartMs = performance.now();
        st.tourPhase = -1;
        st.tourSofaStep = 0;
        st.tourLastSunSyncMs = 0;
        setTourStageCaption("01/04 · Twin Towers Exterior Aerial");
      } else {
        st.tourPhase = -1;
        setTourStageCaption("");
      }
    }

    if (buildTriggered) {
      st.prevBuild = buildSignal;
      st.buildStartMs = performance.now();
      st.buildPlaying = true;
    }

    if (modeChanged || blockChanged || resetTriggered || zoomChanged) {
      st.prevMode = mode;
      st.prevBlock = selectedBlock;
      st.prevFloor = selectedFloor;
      st.prevZoom = zoomLevel;
      st.prevReset = resetSignal;
      st.camFlyT = 1.0;
      if (
        modeChanged &&
        typeof window !== "undefined" &&
        !window.matchMedia("(prefers-reduced-motion: reduce)").matches
      ) {
        if (veilTimerRef.current !== null) {
          window.clearTimeout(veilTimerRef.current);
        }
        setStageVeil(true);
        veilTimerRef.current = window.setTimeout(() => {
          veilTimerRef.current = null;
          setStageVeil(false);
        }, 280);
      }
      if (mode === "exterior") {
        st.cutawayAnim.active = false;
      }
      if (mode === "floorplan") {
        st.planAnimT = 0.45;
      }
    } else if (floorChanged) {
      st.prevFloor = selectedFloor;
      st.needsRender = true;
    }

    if (mode === "walk" && (modeChanged || blockChanged || roomChanged)) {
      st.prevUnitId = selectedUnitId;
      st.prevRoomId = selectedRoomId;
      teleportWalkRef.current(selectedUnitId, selectedRoomId, modeChanged);
    } else if (roomChanged) {
      st.prevUnitId = selectedUnitId;
      st.prevRoomId = selectedRoomId;
    }

    st.needsRender = true;
    wakeRef.current();
  }, [
    mode,
    selectedBlock,
    selectedFloor,
    selectedUnitId,
    selectedRoomId,
    colorMode,
    cameraFocus,
    sunRatio,
    zoomLevel,
    autoOrbit,
    tourActive,
    buildSignal,
    resetSignal,
  ]);

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    let initCancelled = false;
    let disposeInner: (() => void) | null = null;
    const initRaf = requestAnimationFrame(() => {
      if (initCancelled) return;
      disposeInner = initScene(container);
    });

    function initScene(container: HTMLDivElement): (() => void) | null {
    const width = container.clientWidth || 1280;
    const height = container.clientHeight || 720;
    const isMobile = window.innerWidth < 1024;
    const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const rawDpr = window.devicePixelRatio || 1;

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({
        antialias: !isMobile && rawDpr <= 1.25,
        powerPreference: "default",
        preserveDrawingBuffer: false,
      });
    } catch {
      setSceneError(true);
      setSceneReady(true);
      return null;
    }

    const dpr = isMobile ? 1.0 : Math.min(rawDpr, 1.2);
    renderer.setPixelRatio(dpr);
    renderer.setSize(width, height, false);
    renderer.domElement.style.width = "100%";
    renderer.domElement.style.height = "100%";
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.08;
    // Fast demand-driven crisp physical sun shadows (PCFShadowMap eliminates 9-tap ANGLE shader compile freeze!)
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFShadowMap;
    renderer.shadowMap.autoUpdate = false;
    renderer.shadowMap.needsUpdate = true;
    renderer.domElement.id = "shree-tower-unified-3d";
    renderer.domElement.style.touchAction = "none";
    renderer.domElement.setAttribute(
      "aria-label",
      "Unified 3D Shree Tower exterior, real Block A and Block B floor cutaway, and interactive walkthrough."
    );
    container.innerHTML = "";
    container.appendChild(renderer.domElement);

    let disposed = false;
    let rafId = 0;
    let running = false;
    let hoverRafId = 0;
    const replacedOrigMats = new Set<THREE.Material>();
    const onContextLost = (e: Event) => {
      e.preventDefault();
      if (rafId) {
        cancelAnimationFrame(rafId);
        rafId = 0;
      }
      running = false;
      setSceneError(true);
      setSceneReady(true);
    };
    renderer.domElement.addEventListener("webglcontextlost", onContextLost);

    const scene = new THREE.Scene();

    // Sky Dome (Active cleanly in Exterior & Walk courtyard backdrop; studio background in Floorplan)
    const skyUniforms = {
      uClock: { value: stateRef.current.smoothedClock },
      uSunDir: { value: new THREE.Vector3(0.5, 0.4, 0.6).normalize() },
    };
    const skyMat = new THREE.ShaderMaterial({
      side: THREE.BackSide,
      depthWrite: false,
      uniforms: skyUniforms,
      vertexShader: `varying vec3 vDir; void main(){vDir=normalize(position);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0);}`,
      fragmentShader: `
        uniform float uClock;
        uniform vec3 uSunDir;
        varying vec3 vDir;
        // 0.0 = 7:00 AM crisp morning golden sky -> 0.45 = 12:00 PM clear Assam noon -> 1.0 = 6:00 PM peach twilight dusk
        vec3 zen(float t){
          vec3 a=vec3(0.42,0.64,0.86), b=vec3(0.28,0.55,0.85), c=vec3(0.14,0.19,0.34);
          if(t<0.45) return mix(a,b,t/0.45);
          return mix(b,c,(t-0.45)/0.55);
        }
        vec3 hor(float t){
          vec3 a=vec3(0.94,0.85,0.72), b=vec3(0.80,0.88,0.95), c=vec3(0.92,0.54,0.36);
          if(t<0.45) return mix(a,b,t/0.45);
          return mix(b,c,(t-0.45)/0.55);
        }
        void main(){
          float h = clamp(vDir.y, 0.0, 1.0);
          vec3 col = mix(hor(uClock), zen(uClock), pow(h, 0.50));
          float sg = max(0.0, dot(normalize(vDir), normalize(uSunDir)));
          vec3 halo = mix(vec3(1.0,0.86,0.58), vec3(1.0,0.58,0.32), smoothstep(0.42,1.0,uClock));
          col += halo * pow(sg, 8.0) * (0.48 + (1.0 - abs(uClock - 0.5)) * 0.25);
          gl_FragColor = vec4(col, 1.0);
        }
      `,
    });
    const skyDome = new THREE.Mesh(new THREE.SphereGeometry(220, 28, 18), skyMat);
    scene.add(skyDome);

    // Three-Point Guwahati Daylight / Golden Hour Lighting + Real-Physics Demand Shadow Rig
    const skyFog = new THREE.FogExp2(0xd8e4ed, isMobile ? 0.0038 : 0.0044);
    scene.fog = skyFog;
    const hemiLight = new THREE.HemisphereLight(0xfff5e4, 0x3b352c, 0.92);
    const sunLight = new THREE.DirectionalLight(0xffeed2, 1.55);
    sunLight.position.set(42, 34, -12);
    sunLight.castShadow = true;
    const shadowRes = isMobile ? 512 : 768;
    sunLight.shadow.mapSize.set(shadowRes, shadowRes);
    sunLight.shadow.bias = -0.00055;
    sunLight.shadow.normalBias = 0.028;
    sunLight.shadow.camera.near = 2;
    sunLight.shadow.camera.far = 140;
    sunLight.shadow.camera.left = -42;
    sunLight.shadow.camera.right = 42;
    sunLight.shadow.camera.top = 42;
    sunLight.shadow.camera.bottom = -42;
    const fillLight = new THREE.DirectionalLight(0xd9e8f5, 0.45);
    fillLight.position.set(-28, 22, -26);
    const portalFillLight = new THREE.DirectionalLight(0xffe8c8, 0.18);
    portalFillLight.position.set(-18, 8, 26);
    const walkBounceLight = new THREE.PointLight(0xffe1b5, 0, 10.5, 1.3);
    scene.add(hemiLight, sunLight, sunLight.target, fillLight, portalFillLight, walkBounceLight);

    const dayStudioBg = new THREE.Color("#EAE6DE");
    const nightStudioBg = new THREE.Color("#14171F");
    const curStudioBg = dayStudioBg.clone();

    // =========================================================================
    // 1. EXTERIOR GROUP (REAL BLENDER GLB + FOUNTAIN + SKELETAL TREES + BALCONY CONTEXT)
    // =========================================================================
    const exteriorRoot = new THREE.Group();
    scene.add(exteriorRoot);

    const lawnGeo = new THREE.CircleGeometry(148, 36);
    lawnGeo.rotateX(-Math.PI / 2);
    const lawnMat = new THREE.MeshStandardMaterial({ color: 0x334632, roughness: 0.95 });
    const lawnMesh = new THREE.Mesh(lawnGeo, lawnMat);
    lawnMesh.position.y = -0.02;
    lawnMesh.receiveShadow = true;
    exteriorRoot.add(lawnMesh);

    // Animated Courtyard Fountain Jets & Ripple Disc (Raised Level-1 Podium Courtyard between Block A & B)
    const fountainGroup = new THREE.Group();
    fountainGroup.position.set(0.42, 2.96, -1.8);
    fountainGroup.scale.setScalar(0.55);
    exteriorRoot.add(fountainGroup);

    const fountainUniforms = {
      uTime: { value: 0 },
      uClock: { value: stateRef.current.smoothedClock },
    };
    const poolDiscMat = new THREE.ShaderMaterial({
      uniforms: fountainUniforms,
      transparent: true,
      vertexShader: `varying vec2 vUv; void main(){vUv=uv*2.0-1.0; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0);}`,
      fragmentShader: `
        uniform float uTime; uniform float uClock; varying vec2 vUv;
        void main(){
          float r = length(vUv);
          float w1 = sin(r * 24.0 - uTime * 3.8) * 0.5 + 0.5;
          float w2 = sin((vUv.x * 14.0 + vUv.y * 12.0) + uTime * 2.4) * 0.5 + 0.5;
          vec3 deep = mix(vec3(0.08,0.28,0.35), vec3(0.04,0.10,0.16), uClock);
          vec3 skyRefl = mix(vec3(0.68,0.85,0.94), vec3(0.94,0.68,0.40), smoothstep(0.25,0.65,uClock));
          skyRefl = mix(skyRefl, vec3(0.14,0.20,0.30), smoothstep(0.65,1.0,uClock));
          vec3 base = mix(deep, skyRefl, 0.25 + w2 * 0.18 + r * 0.22);
          float specGlint = smoothstep(0.84, 0.99, w1 * 0.6 + w2 * 0.4);
          vec3 glow = mix(vec3(0.95,0.96,1.0), vec3(1.0,0.82,0.44), uClock) * specGlint * 0.55;
          glow += vec3(0.98,0.78,0.40) * smoothstep(0.85,0.0,r) * smoothstep(0.25,0.9,uClock) * 0.65;
          gl_FragColor = vec4(base + glow, 0.92);
        }
      `,
    });
    const poolDisc = new THREE.Mesh(new THREE.CircleGeometry(3.0, 24), poolDiscMat);
    poolDisc.rotation.x = -Math.PI / 2;
    poolDisc.position.y = 0.42;
    fountainGroup.add(poolDisc);

    const jetGeos: THREE.BufferGeometry[] = [];
    for (let j = 0; j < 14; j++) {
      const a = (j / 14) * Math.PI * 2;
      const pts: THREE.Vector3[] = [];
      for (let s = 0; s <= 9; s++) {
        const t = s / 9;
        const rad = THREE.MathUtils.lerp(2.6, 0.42, t);
        pts.push(new THREE.Vector3(Math.cos(a) * rad, 0.35 + Math.sin(t * Math.PI) * 1.95, Math.sin(a) * rad));
      }
      jetGeos.push(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 10, 0.042, 5, false));
    }
    const waterJetMat = new THREE.ShaderMaterial({
      uniforms: fountainUniforms,
      transparent: true,
      depthWrite: false,
      vertexShader: `varying vec2 vUv; void main(){vUv=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0);}`,
      fragmentShader: `
        uniform float uTime; uniform float uClock; varying vec2 vUv;
        void main(){
          float st = sin(vUv.x*20.0 - uTime*7.0)*0.5+0.5;
          float a = mix(0.28,0.86,st)*(1.0-smoothstep(0.86,1.0,vUv.x));
          vec3 col = mix(vec3(0.92,0.96,1.0), vec3(1.0,0.82,0.48), smoothstep(0.3,0.95,uClock));
          gl_FragColor = vec4(col, a);
        }
      `,
    });
    const fountainJets = new THREE.Mesh(mergeGeometries(jetGeos, false)!, waterJetMat);
    jetGeos.forEach((g) => g.dispose());
    fountainGroup.add(fountainJets);

    // Gate Sign Sprite ("SHREE TOWER")
    const signCanvas = document.createElement("canvas");
    signCanvas.width = 512;
    signCanvas.height = 128;
    const sctx = signCanvas.getContext("2d");
    if (sctx) {
      sctx.fillStyle = "#16181e";
      sctx.fillRect(0, 0, 512, 128);
      sctx.strokeStyle = "#d6b77a";
      sctx.lineWidth = 4;
      sctx.strokeRect(10, 10, 492, 108);
      sctx.fillStyle = "#f2d699";
      sctx.font = "bold 46px Georgia, serif";
      sctx.textAlign = "center";
      sctx.textBaseline = "middle";
      sctx.fillText("SHREE TOWER", 256, 66);
    }
    const signTex = new THREE.CanvasTexture(signCanvas);
    signTex.colorSpace = THREE.SRGBColorSpace;
    const signMesh = new THREE.Mesh(
      new THREE.PlaneGeometry(5.6, 1.35),
      new THREE.MeshBasicMaterial({ map: signTex })
    );
    signMesh.position.set(0.42, 4.28, 16.12);
    exteriorRoot.add(signMesh);

    // Authentic Stratified Odalbakra Streetscape, Skeletal Branching Trees & Dual-Ring Assam Hills
    const envBundle = buildRealisticEnvironment(isMobile);
    exteriorRoot.add(envBundle.group);

    // GPU-Instanced Courtyard Lantern Orbs (1 draw call for driveway bollards, Level-1 gazebo & front-right Mandir)
    const lanternPositions: Array<[number, number, number]> = [
      [-4.73, 1.50, 10.6], [5.57, 1.50, 10.6],
      [-4.73, 1.50, 12.0], [5.57, 1.50, 12.0],
      [-4.73, 1.50, 13.2], [5.57, 1.50, 13.2],
      [0.42, 5.18, -6.6], [-2.20, 3.85, 4.4],
      [3.04, 3.85, 4.4], [0.42, 4.28, -1.8],
      [30.92, 3.22, 9.92], [33.48, 3.22, 9.92],
      [30.92, 3.22, 12.48], [33.48, 3.22, 12.48],
    ];
    const orbGeo = new THREE.SphereGeometry(0.13, 10, 8);
    const orbMat = new THREE.MeshStandardMaterial({
      color: 0xffe4ad,
      emissive: 0xffba5c,
      emissiveIntensity: 0.4,
      roughness: 0.25,
    });
    const instancedOrbs = new THREE.InstancedMesh(orbGeo, orbMat, lanternPositions.length);
    const orbDummy = new THREE.Object3D();
    lanternPositions.forEach(([ox, oy, oz], idx) => {
      orbDummy.position.set(ox, oy, oz);
      orbDummy.updateMatrix();
      instancedOrbs.setMatrixAt(idx, orbDummy.matrix);
    });
    instancedOrbs.instanceMatrix.needsUpdate = true;
    exteriorRoot.add(instancedOrbs);

    // Lightweight Desktop-only Ambient Fountain Mist & Golden Motes (skipped completely on Mobile for clean FPS)
    const particleCount = isMobile ? 0 : 96;
    const pPositions = new Float32Array(Math.max(1, particleCount) * 3);
    const pPhases = new Float32Array(Math.max(1, particleCount));
    for (let i = 0; i < particleCount; i++) {
      const isFountain = i < particleCount * 0.55;
      if (isFountain) {
        const ang = (i / Math.max(1, particleCount * 0.55)) * Math.PI * 2 + i * 0.37;
        const rad = 0.22 + ((i * 19) % 100) / 100 * 1.25;
        pPositions[i * 3] = 0.42 + Math.cos(ang) * rad;
        pPositions[i * 3 + 1] = 3.15 + ((i * 31) % 100) / 100 * 1.45;
        pPositions[i * 3 + 2] = -1.8 + Math.sin(ang) * rad;
      } else {
        const spreadX = (((i * 37) % 100) / 100 - 0.5) * 16.0;
        const spreadZ = -13.0 + ((i * 53) % 100) / 100 * 22.0;
        pPositions[i * 3] = spreadX;
        pPositions[i * 3 + 1] = 1.4 + ((i * 23) % 100) / 100 * 5.2;
        pPositions[i * 3 + 2] = spreadZ;
      }
      pPhases[i] = ((i * 41) % 100) / 100 * Math.PI * 2;
    }
    const particleGeo = new THREE.BufferGeometry();
    particleGeo.setAttribute("position", new THREE.BufferAttribute(pPositions, 3));
    const particleMat = new THREE.PointsMaterial({
      size: 0.20,
      color: 0xf7dca4,
      transparent: true,
      opacity: 0.42,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      sizeAttenuation: true,
    });
    const ambientParticles = new THREE.Points(particleGeo, particleMat);
    if (particleCount > 0) {
      exteriorRoot.add(ambientParticles);
    }

    const floorNodes: ExteriorFloorNode[] = [];
    const roofNodes: Record<
      BlockId,
      { obj: THREE.Object3D | null; baseX: number; baseY: number; baseZ: number; curY: number }
    > = {
      "Block A": {
        obj: null,
        baseX: -16.5,
        baseY: STILT_H + 0.35 + 6 * FLOOR_PITCH,
        baseZ: 0,
        curY: STILT_H + 0.35 + 6 * FLOOR_PITCH,
      },
      "Block B": {
        obj: null,
        baseX: 16.5,
        baseY: STILT_H + 0.35 + 6 * FLOOR_PITCH,
        baseZ: 0,
        curY: STILT_H + 0.35 + 6 * FLOOR_PITCH,
      },
    };
    const exteriorWarmMats: THREE.MeshStandardMaterial[] = [];

    // Load compressed adaptive GLB (Mobile gets light 256px model; Desktop gets crisp 512px quantized model)
    const gltfLoader = new GLTFLoader();
    gltfLoader.setDRACOLoader(getSharedDracoLoader());
    const exteriorGlbUrl = isMobile
      ? "/models/shree-tower-exterior-mobile.glb?v=20261229b"
      : "/models/shree-tower-exterior-v3.glb?v=20261229b";

    gltfLoader.load(
      exteriorGlbUrl,
      (gltf) => {
        if (disposed) {
          gltf.scene.traverse((obj) => {
            if ((obj as THREE.Mesh).geometry) (obj as THREE.Mesh).geometry.dispose();
            const mat = (obj as THREE.Mesh).material;
            const cleanMat = (m: THREE.Material) => {
              const sm = m as THREE.MeshStandardMaterial;
              sm.map?.dispose();
              sm.normalMap?.dispose();
              sm.roughnessMap?.dispose();
              sm.emissiveMap?.dispose();
              sm.aoMap?.dispose();
              m.dispose();
            };
            if (Array.isArray(mat)) mat.forEach(cleanMat);
            else if (mat) cleanMat(mat);
          });
          return;
        }
        const root = gltf.scene;
        exteriorRoot.add(root);

        root.traverse((obj) => {
          const mesh = obj as THREE.Mesh;
          const m = mesh.material as THREE.MeshStandardMaterial | undefined;
          if (m) {
            if (mesh.isMesh) {
              const isTransp = m.name.includes("ArchGlass") || m.name.includes("Pool");
              const isHeavyStruct =
                m.name.includes("Stucco") ||
                m.name.includes("Classical") ||
                m.name.includes("Espresso") ||
                m.name.includes("Terracotta");
              mesh.castShadow = isHeavyStruct && !isTransp;
              mesh.receiveShadow = !isTransp && !m.name.includes("Alpha");
            }
            if (m.name.includes("StuccoCream")) m.color.setHex(0xf3e4ca);
            else if (m.name.includes("ClassicalWhite")) m.color.setHex(0xfaf7f0);
            else if (m.name.includes("EspressoPier")) m.color.setHex(0x6c4c38);
            else if (m.name.includes("TerracottaTile")) m.color.setHex(0xc84534);
            else if (m.name.includes("CourtyardTurf")) m.color.setHex(0x3f753a);
            else if (m.name.includes("SlateDriveway")) m.color.setHex(0x282b33);

            if (m.name.includes("PalmFrondAlpha") || m.name.includes("CanopyLeafAlpha")) {
              m.alphaTest = 0.42;
              m.transparent = false;
              m.side = THREE.DoubleSide;
              m.depthWrite = true;
              m.roughness = 0.68;
            }

            m.envMapIntensity = 0;
            if (isMobile) {
              // Single-pass diffuse shaders on mobile phones prevent GPU thermal stall & OOM
              m.normalMap?.dispose();
              m.roughnessMap?.dispose();
              m.aoMap?.dispose();
              m.normalMap = null;
              m.roughnessMap = null;
              m.aoMap = null;
            } else {
              if (m.normalScale) m.normalScale.set(0.32, 0.32);
            }
            const inWingFloor = obj.parent?.name?.includes("_F") || obj.name?.includes("_F");
            if (!inWingFloor && m.emissive && (m.name.includes("Warm") || m.name.includes("Lamp"))) {
              if (!exteriorWarmMats.includes(m)) exteriorWarmMats.push(m);
            }
          }
        });

        (["Block A", "Block B"] as BlockId[]).forEach((blk) => {
          const shortB = blk === "Block A" ? "BlockA" : "BlockB";
          const cfg = BLOCK_CONFIG[blk];
          const roofObj = root.getObjectByName(`${shortB}_Roof`);
          if (roofObj) {
            roofNodes[blk] = {
              obj: roofObj,
              baseX: roofObj.position.x,
              baseY: roofObj.position.y,
              baseZ: roofObj.position.z,
              curY: roofObj.position.y,
            };
          }

          for (let f = 1; f <= 6; f++) {
            const flrNum = f as 1 | 2 | 3 | 4 | 5 | 6;
            const flrObj = root.getObjectByName(`${shortB}_F${f}`);
            if (!flrObj) continue;

            const hitMesh = new THREE.Mesh(
              new THREE.BoxGeometry(cfg.widthM + 0.9, FLOOR_PITCH, cfg.depthM + 1.5),
              new THREE.MeshBasicMaterial({ visible: false })
            );
            hitMesh.position.y = FLOOR_PITCH * 0.5;
            flrObj.add(hitMesh);

            // Share ONE single cloned warm material per (block, floor) = max 12 shaders instead of 72!
            let sharedFloorWarmMat: THREE.MeshStandardMaterial | null = null;

            flrObj.traverse((child) => {
              const mesh = child as THREE.Mesh;
              if (!mesh.isMesh || !mesh.material) return;
              const swapMat = (orig: THREE.Material): THREE.Material => {
                const sm = orig as THREE.MeshStandardMaterial;
                if (!sm.name?.includes("Warm") && !sm.name?.includes("Lamp")) {
                  return orig;
                }
                if (!sharedFloorWarmMat) {
                  sharedFloorWarmMat = sm.clone();
                  replacedOrigMats.add(orig);
                }
                return sharedFloorWarmMat;
              };
              if (Array.isArray(mesh.material)) {
                mesh.material = mesh.material.map(swapMat);
              } else {
                mesh.material = swapMat(mesh.material);
              }
            });

            floorNodes.push({
              block: blk,
              floor: flrNum,
              obj: flrObj,
              baseX: flrObj.position.x,
              baseY: flrObj.position.y,
              baseZ: flrObj.position.z,
              currentY: flrObj.position.y,
              hitMesh,
              warmMats: sharedFloorWarmMat ? [sharedFloorWarmMat] : [],
              glassMats: [],
              litFactor: 0,
            });
          }
        });

        stateRef.current.buildStartMs = performance.now();
        // Start straight in finished pose (play floor build only when clicking Build button)
        stateRef.current.buildPlaying = false;
        stateRef.current.needsRender = true;
        renderer.shadowMap.needsUpdate = true;
        setLoadProgress(100);
        setSceneReady(true);
        scheduleLoop();
      },
      (xhr) => {
        if (xhr && xhr.total > 0) {
          const pct = 18 + (xhr.loaded / xhr.total) * 74;
          setLoadProgress((prev) => (pct > prev ? Math.min(94, pct) : prev));
        } else {
          setLoadProgress((prev) => (prev < 82 ? prev + 6 : prev));
        }
      },
      () => {
        setSceneError(true);
        setSceneReady(true);
      }
    );

    // =========================================================================
    // 2. SINGLE-ACTIVE-WING HOUSE.JSON BUILDER (DISPOSES INACTIVE WING!)
    // =========================================================================
    const wingContainer = new THREE.Group();
    wingContainer.visible = false;
    scene.add(wingContainer);

    const ensureWingBuilt = (blkKey: BlockId) => {
      const hd = houseDataRef.current;
      if (!hd || builtWingBlockRef.current === blkKey) return;
      if (builtWingRef.current) {
        wingContainer.remove(builtWingRef.current.root);
        builtWingRef.current.dispose();
        builtWingRef.current = null;
        builtWingBlockRef.current = null;
      }
      const built = buildRealWingModel(hd.blocks[blkKey], stateRef.current.selectedUnitId, () => {
        stateRef.current.needsRender = true;
        scheduleLoop();
      });
      const blkData = hd.blocks[blkKey];
      builtWingRef.current = built;
      builtWingBlockRef.current = blkKey;
      built.applyFinishPreset(stateRef.current.finishPreset);
      built.setWallShade(stateRef.current.wallShadeId);
      built.setCurtainClosure(stateRef.current.curtainClosure, 0);
      built.setSofaFabricColor(stateRef.current.sofaColorHex);
      built.setAllFaucets(stateRef.current.tapWaterOn);
      wingContainer.add(built.root);

      let minX = Infinity, maxX = -Infinity, minZ = Infinity, maxZ = -Infinity;
      let dStr = "";
      for (const w of blkData.walls) {
        minX = Math.min(minX, w.x1, w.x2);
        maxX = Math.max(maxX, w.x1, w.x2);
        minZ = Math.min(minZ, w.z1, w.z2);
        maxZ = Math.max(maxZ, w.z1, w.z2);
        dStr += `M${w.x1.toFixed(2)},${w.z1.toFixed(2)} L${w.x2.toFixed(2)},${w.z2.toFixed(2)} `;
      }
      const pad = 1.6;
      setMinimapPaths({
        viewBox: `${(minX - pad).toFixed(1)} ${(minZ - pad).toFixed(1)} ${(maxX - minX + pad * 2).toFixed(1)} ${(maxZ - minZ + pad * 2).toFixed(1)}`,
        d: dStr,
      });

      if (stateRef.current.mode === "walk") {
        teleportWalkRef.current(stateRef.current.selectedUnitId, stateRef.current.selectedRoomId, false);
      }
      stateRef.current.needsRender = true;
    };

    loadSharedHouseData()
      .then((data: HouseData | null) => {
        if (disposed || !data) return;
        houseDataRef.current = data;
        if (stateRef.current.mode === "floorplan" || stateRef.current.mode === "walk") {
          ensureWingBuilt(stateRef.current.selectedBlock);
        }
        stateRef.current.needsRender = true;
        scheduleLoop();
      })
      .catch(() => {});

    // =========================================================================
    // 3. CAMERA, ORBIT CONTROLS & FIRST-PERSON WALK ENGINE + COLLIDERS
    // =========================================================================
    const camera = new THREE.PerspectiveCamera(42, width / height, 0.1, 320);
    camera.position.set(0, 23.0, 66);

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = true;
    controls.dampingFactor = isMobile ? 0.11 : 0.08;
    controls.rotateSpeed = isMobile ? 1.65 : 1.05;
    controls.panSpeed = isMobile ? 1.35 : 1.0;
    controls.zoomSpeed = isMobile ? 1.35 : 1.0;
    controls.maxPolarAngle = Math.PI * 0.47;
    controls.minPolarAngle = 0.16;
    controls.minDistance = 8;
    controls.maxDistance = 115;
    controls.target.set(0, 9.5, 0);
    controls.update();

    const checkBlocked = (nx: number, nz: number) => {
      const built = builtWingRef.current;
      if (!built) return false;
      for (let i = 0; i < built.colliders.length; i++) {
        const c = built.colliders[i];
        if (nx > c.minX && nx < c.maxX && nz > c.minZ && nz < c.maxZ) return true;
      }
      return false;
    };

    let toastTimer: number | null = null;
    const triggerWallToast = () => {
      setWallToast(true);
      if (toastTimer) window.clearTimeout(toastTimer);
      toastTimer = window.setTimeout(() => setWallToast(false), 850);
    };

    const updateWalkRoomIndicator = (px: number, pz: number) => {
      if (stateRef.current.camFlyT > 0.05) return;
      const hd = houseDataRef.current;
      const blk = hd?.blocks[stateRef.current.selectedBlock];
      if (!blk) return;
      const c = blk.corridor;
      if (px >= c.x0 + 0.05 && px <= c.x1 - 0.05 && pz >= c.z0 + 0.05 && pz <= c.z1 - 0.05) {
        const title = `${blk.name} · Central Corridor`;
        const dims = `${c.widthM.toFixed(2)} m wide`;
        setWalkRoomTitle(title);
        setWalkRoomDims(dims);
        setActiveWalkRoomKind("corridor");
        setActiveWalkFaucetRoom(null);
        return;
      }
      if (pz > 11.8) {
        setWalkRoomTitle("Courtyard Reflecting Pool");
        setWalkRoomDims("Podium Garden Deck");
        setActiveWalkRoomKind("balcony");
        setActiveWalkFaucetRoom(null);
        return;
      }
      for (const r of blk.rooms) {
        if (px >= r.x0 + 0.05 && px <= r.x1 - 0.05 && pz >= r.z0 + 0.05 && pz <= r.z1 - 0.05) {
          const title = `${r.unitId} · ${r.name}`;
          setWalkRoomTitle(title);
          setWalkRoomDims(r.dimensionsM);
          setActiveWalkRoomKind(r.kind);
          if (r.kind === "kitchen" || r.kind === "bath") {
            setActiveWalkFaucetRoom({ unitId: r.unitId, roomId: r.id });
          } else {
            setActiveWalkFaucetRoom(null);
          }
          return;
        }
      }
    };

    const rayWallClearance = (
      ox: number,
      oz: number,
      yawRad: number,
      walls: HouseData["blocks"]["Block A"]["walls"]
    ) => {
      const fx = -Math.sin(yawRad);
      const fz = -Math.cos(yawRad);
      let nearestAny = 999;
      let nearestSolid = 999;
      let hitOpening = false;
      for (let i = 0; i < walls.length; i++) {
        const w = walls[i];
        const dx = w.x2 - w.x1;
        const dz = w.z2 - w.z1;
        const det = fx * -dz - fz * -dx;
        if (Math.abs(det) < 1e-6) continue;
        const rx = w.x1 - ox;
        const rz = w.z1 - oz;
        const t = (rx * -dz - rz * -dx) / det;
        const u = (fx * rz - fz * rx) / det;
        if (t <= 0.08 || u < -0.02 || u > 1.02) continue;

        let isOpening = false;
        if (w.openings && w.openings.length > 0) {
          for (let j = 0; j < w.openings.length; j++) {
            const op = w.openings[j];
            if (u >= op.t0 - 0.02 && u <= op.t1 + 0.02) {
              isOpening = true;
              break;
            }
          }
        }
        if (t < nearestAny) nearestAny = t;
        if (isOpening) {
          if (t < nearestAny + 0.05) hitOpening = true;
        } else if (t < nearestSolid) {
          nearestSolid = t;
        }
      }
      return { nearestAny, nearestSolid, hitOpening };
    };

    const computeBestRoomPose = (
      blk: HouseData["blocks"]["Block A"],
      match: HouseRoom
    ): { sx: number; sz: number; yaw: number; pitch: number } => {
      const clampX = (v: number) =>
        Math.max(match.x0 + 0.24, Math.min(match.x1 - 0.24, v));
      const clampZ = (v: number) =>
        Math.max(match.z0 + 0.24, Math.min(match.z1 - 0.24, v));

      if (match.kind === "balcony") {
        const longAlongX = match.widthM >= match.depthM;
        const candidates: Array<[number, number]> = longAlongX
          ? [
              [clampX(match.cx - match.widthM * 0.28), clampZ(match.cz)],
              [clampX(match.cx + match.widthM * 0.28), clampZ(match.cz)],
              [clampX(match.cx), clampZ(match.cz)],
            ]
          : [
              [clampX(match.cx), clampZ(match.cz - match.depthM * 0.28)],
              [clampX(match.cx), clampZ(match.cz + match.depthM * 0.28)],
              [clampX(match.cx), clampZ(match.cz)],
            ];
        let sx = match.cx;
        let sz = match.cz;
        for (const [cxTry, czTry] of candidates) {
          if (!checkBlocked(cxTry, czTry)) {
            sx = cxTry;
            sz = czTry;
            break;
          }
        }
        // Look outward directly over the glass balcony railing so lower floors, courtyard/road, Odalbakra homes & Assam hills align per storey height
        let outDx = longAlongX ? 0 : (match.cx >= 0 ? 1 : -1);
        let outDz = longAlongX ? (match.cz >= 0 ? 1 : -1) : 0;
        for (const w of blk.walls) {
          if (w.kind !== "balcony") continue;
          const mx = (w.x1 + w.x2) * 0.5;
          const mz = (w.z1 + w.z2) * 0.5;
          if (
            mx >= match.x0 - 0.5 &&
            mx <= match.x1 + 0.5 &&
            mz >= match.z0 - 0.5 &&
            mz <= match.z1 + 0.5
          ) {
            outDx = mx - match.cx;
            outDz = mz - match.cz;
            break;
          }
        }
        const nLen = Math.hypot(outDx, outDz) || 1;
        outDx /= nLen;
        outDz /= nLen;
        const yaw = Math.atan2(-outDx, -outDz);
        return { sx, sz, yaw, pitch: -0.15 };
      }

      if (match.kind === "kitchen") {
        // Stand cleanly in the counter aisle (clear of the inward-swinging door arc near +Z) looking gently down at hob, faucet, backsplash & chimney
        const targetX = match.cx;
        const targetZ = match.cz - match.depthM * 0.34;
        const kitchenAnchors: Array<[number, number]> = [
          [clampX(match.cx - match.widthM * 0.06), clampZ(match.cz + match.depthM * 0.04)],
          [clampX(match.cx + match.widthM * 0.08), clampZ(match.cz + match.depthM * 0.04)],
          [clampX(match.cx), clampZ(match.cz + match.depthM * 0.12)],
          [clampX(match.cx + match.widthM * 0.14), clampZ(match.cz + match.depthM * 0.18)],
        ];
        let sx = kitchenAnchors[0][0];
        let sz = kitchenAnchors[0][1];
        for (const [ax, az] of kitchenAnchors) {
          if (checkBlocked(ax, az)) continue;
          const tryYaw = Math.atan2(-(targetX - ax), -(targetZ - az));
          const clr = rayWallClearance(ax, az, tryYaw, blk.walls);
          if (clr.nearestSolid >= 0.45) {
            sx = ax;
            sz = az;
            break;
          }
        }
        const yaw = Math.atan2(-(targetX - sx), -(targetZ - sz));
        return { sx, sz, yaw, pitch: -0.34 };
      }

      if (match.kind === "bath") {
        const targetX = match.cx - match.widthM * 0.08;
        const targetZ = match.cz - match.depthM * 0.28;
        const wideBath = match.widthM > match.depthM * 1.35;
        const bathAnchors: Array<[number, number]> = wideBath
          ? [
              [
                clampX(match.cx + Math.min(0.95, match.widthM * 0.28)),
                clampZ(match.cz + Math.min(0.28, match.depthM * 0.28)),
              ],
              [
                clampX(match.cx - Math.min(0.95, match.widthM * 0.28)),
                clampZ(match.cz + Math.min(0.28, match.depthM * 0.28)),
              ],
              [clampX(match.cx), clampZ(match.cz + Math.min(0.28, match.depthM * 0.26))],
            ]
          : [
              [clampX(match.cx + match.widthM * 0.14), clampZ(match.cz + match.depthM * 0.34)],
              [clampX(match.cx - match.widthM * 0.14), clampZ(match.cz + match.depthM * 0.34)],
              [clampX(match.cx), clampZ(match.cz + match.depthM * 0.34)],
            ];
        let sx = bathAnchors[0][0];
        let sz = bathAnchors[0][1];
        for (const [ax, az] of bathAnchors) {
          if (checkBlocked(ax, az)) continue;
          const tryYaw = Math.atan2(-(targetX - ax), -(targetZ - az));
          const clr = rayWallClearance(ax, az, tryYaw, blk.walls);
          if (clr.nearestSolid >= 0.42) {
            sx = ax;
            sz = az;
            break;
          }
        }
        const yaw = Math.atan2(-(targetX - sx), -(targetZ - sz));
        return { sx, sz, yaw, pitch: -0.22 };
      }

      if (match.kind === "puja") {
        // Step just outside the open archway perimeter (clearing nearby living room TV edge cleanly)
        const targetX = match.cx;
        const targetZ = match.cz - Math.min(0.28, match.depthM * 0.28);
        const pujaAnchors: Array<[number, number]> = [
          [match.x0 - 0.56, match.cz + 0.08],
          [match.x0 - 0.78, match.cz + 0.10],
          [match.x1 + 0.56, match.cz + 0.08],
          [match.cx, match.z1 + 0.78],
          [match.cx, match.z0 - 0.78],
          [match.cx, match.cz + 0.18],
        ];
        let sx = pujaAnchors[0][0];
        let sz = pujaAnchors[0][1];
        let bestClr = -1;
        for (const [ax, az] of pujaAnchors) {
          if (checkBlocked(ax, az)) continue;
          const tryYaw = Math.atan2(-(targetX - ax), -(targetZ - az));
          const clr = rayWallClearance(ax, az, tryYaw, blk.walls);
          const distToMandir = Math.hypot(targetX - ax, targetZ - az);
          if (clr.nearestSolid >= Math.min(0.85, distToMandir * 0.72) && clr.nearestSolid > bestClr) {
            bestClr = clr.nearestSolid;
            sx = ax;
            sz = az;
          }
        }
        const dist = Math.max(0.85, Math.hypot(targetX - sx, targetZ - sz));
        const yaw = Math.atan2(-(targetX - sx), -(targetZ - sz));
        const pitch = -Math.min(0.32, Math.max(0.18, Math.atan2(EYE_HEIGHT - 1.05, dist)));
        return { sx, sz, yaw, pitch };
      }

      if (match.kind === "living") {
        // Stand from the Dining-side / NW corner BEHIND Sofa so Sofa + Plush Rug + Coffee Table + TV Wall ALL frame diagonally
        const targetX = match.cx + match.widthM * 0.08;
        const targetZ = match.cz + match.depthM * 0.06;
        const livingAnchors: Array<[number, number]> = [
          [clampX(match.cx - match.widthM * 0.34), clampZ(match.cz - match.depthM * 0.34)],
          [clampX(match.cx - match.widthM * 0.34), clampZ(match.cz + match.depthM * 0.34)],
          [clampX(match.cx + match.widthM * 0.32), clampZ(match.cz - match.depthM * 0.34)],
          [clampX(match.cx - match.widthM * 0.30), clampZ(match.cz + match.depthM * 0.24)],
        ];
        let sx = livingAnchors[0][0];
        let sz = livingAnchors[0][1];
        for (const [ax, az] of livingAnchors) {
          if (checkBlocked(ax, az)) continue;
          const tryYaw = Math.atan2(-(targetX - ax), -(targetZ - az));
          const clr = rayWallClearance(ax, az, tryYaw, blk.walls);
          if (clr.nearestSolid >= 1.25) {
            sx = ax;
            sz = az;
            break;
          }
        }
        const yaw = Math.atan2(-(targetX - sx), -(targetZ - sz));
        return { sx, sz, yaw, pitch: -0.22 };
      }

      const anchors: Array<[number, number]> = [[clampX(match.cx), clampZ(match.cz)]];
      if (match.widthM >= match.depthM) {
        anchors.push(
          [clampX(match.cx - match.widthM * 0.22), clampZ(match.cz)],
          [clampX(match.cx + match.widthM * 0.22), clampZ(match.cz)]
        );
      } else {
        anchors.push(
          [clampX(match.cx), clampZ(match.cz - match.depthM * 0.22)],
          [clampX(match.cx), clampZ(match.cz + match.depthM * 0.22)]
        );
      }
      if (match.kind === "bedroom") {
        anchors.unshift([clampX(match.cx + match.widthM * 0.07), clampZ(match.cz)]);
      }

      const validAnchors = anchors.filter(([ax, az]) => !checkBlocked(ax, az));
      if (validAnchors.length === 0) {
        validAnchors.push([match.cx, match.cz]);
      }

      const authoredYaw = match.entryYawRad ?? 0;
      const baseClear = rayWallClearance(
        validAnchors[0][0],
        validAnchors[0][1],
        authoredYaw,
        blk.walls
      );

      const needsReframe = baseClear.nearestSolid < 1.55;

      let bestSx = validAnchors[0][0];
      let bestSz = validAnchors[0][1];
      let bestYaw = authoredYaw;

      if (needsReframe) {
        let bestScore = -1e9;
        for (const [ax, az] of validAnchors) {
          for (let i = 0; i < 16; i++) {
            const yawTry = (i * Math.PI) / 8;
            const res = rayWallClearance(ax, az, yawTry, blk.walls);
            const clearSpan = Math.min(4.2, res.nearestSolid);
            const openingBonus = res.hitOpening ? 0.65 : 0;
            const wallPenalty = res.nearestAny < 0.72 && !res.hitOpening ? -2.2 : 0;
            const authoredTie = res.nearestSolid >= 1.5 ? 0.32 * Math.cos(yawTry - authoredYaw) : 0;
            const score = clearSpan + openingBonus + wallPenalty + authoredTie;
            if (score > bestScore) {
              bestScore = score;
              bestSx = ax;
              bestSz = az;
              bestYaw = yawTry;
            }
          }
        }
      }

      const pitch = match.kind === "dining" ? -0.02 : 0;
      return { sx: bestSx, sz: bestSz, yaw: bestYaw, pitch };
    };

    teleportWalkRef.current = (unitId: string, roomId: string, flySmooth = false) => {
      const hd = houseDataRef.current;
      const blk = hd?.blocks[stateRef.current.selectedBlock];
      if (!blk) return;
      let match: HouseRoom | undefined;
      if (roomId === "__corridor") {
        const cx = (blk.corridor.x0 + blk.corridor.x1) * 0.5;
        const cz = (blk.corridor.z0 + blk.corridor.z1) * 0.5;
        const corYaw = -Math.PI / 2; // Look straight down the 30m marble corridor along +X axis
        walkInputRef.current.x = cx - 4.5;
        walkInputRef.current.z = cz;
        walkInputRef.current.yaw = corYaw;
        walkInputRef.current.pitch = 0;
        walkInputRef.current.vx = 0;
        walkInputRef.current.vz = 0;
        walkInputRef.current.bobPhase = 0;
        if (flySmooth) {
          walkInputRef.current.flyFromPos.copy(camera.position);
          stateRef.current.camFlyT = 1.0;
        } else {
          camera.position.set(cx - 4.5, EYE_HEIGHT, cz);
        }
        setWalkRoomTitle(`${blk.name} · Central Corridor`);
        setWalkRoomDims(`${blk.corridor.widthM.toFixed(2)} m wide`);
        setActiveWalkRoomKind("corridor");
        setActiveWalkFaucetRoom(null);
        setPlayerMini({ x: cx - 4.5, z: cz, yaw: corYaw });
        callbacksRef.current.onWalkLocationChange?.(
          unitId,
          "__corridor",
          `${blk.name} · Central Corridor`,
          `${blk.corridor.widthM.toFixed(2)} m wide`
        );
        stateRef.current.needsRender = true;
        scheduleLoop();
        return;
      }

      const pending = pendingExactHouseRoomRef.current;
      const effectiveRoomId =
        pending && pending.unitId === unitId ? pending.roomId : roomId;
      pendingExactHouseRoomRef.current = null;

      match =
        blk.rooms.find((r) => r.unitId === unitId && r.id === effectiveRoomId) ||
        blk.rooms.find(
          (r) =>
            r.unitId === unitId &&
            (effectiveRoomId.startsWith("balcony") ? r.kind === "balcony" : false)
        ) ||
        blk.rooms.find((r) => r.unitId === unitId) ||
        blk.rooms[0];
      if (!match) return;

      const pose = computeBestRoomPose(blk, match);
      walkInputRef.current.vx = 0;
      walkInputRef.current.vz = 0;
      walkInputRef.current.bobPhase = 0;
      if (flySmooth) {
        walkInputRef.current.flyFromPos.copy(camera.position);
        stateRef.current.camFlyT = 1.0;
      } else {
        stateRef.current.camFlyT = 0;
        camera.position.set(pose.sx, EYE_HEIGHT, pose.sz);
      }
      if (builtWingRef.current) {
        for (const d of builtWingRef.current.doors) {
          const distD = Math.hypot(pose.sx - d.cx, pose.sz - d.cz);
          const wantA = distD < 2.25 ? 1.12 : 0.36;
          d.currentAngle = wantA;
          d.pivot.rotation.y = d.closedYaw - 0.38 + wantA * d.openDir;
        }
      }
      walkInputRef.current.x = pose.sx;
      walkInputRef.current.z = pose.sz;
      walkInputRef.current.yaw = pose.yaw;
      walkInputRef.current.pitch = pose.pitch;
      setWalkRoomTitle(`${match.unitId} · ${match.name}`);
      setWalkRoomDims(match.dimensionsM);
      setActiveWalkRoomKind(match.kind);
      if (match.kind === "kitchen" || match.kind === "bath") {
        setActiveWalkFaucetRoom({ unitId: match.unitId, roomId: match.id });
      } else {
        setActiveWalkFaucetRoom(null);
      }
      setPlayerMini({ x: pose.sx, z: pose.sz, yaw: walkInputRef.current.yaw });
      const mappedBack = mapHouseRoomToUnitSpec(match);
      callbacksRef.current.onWalkLocationChange?.(
        match.unitId,
        mappedBack ? mappedBack.room.id : match.id,
        match.name,
        match.dimensionsM
      );
      stateRef.current.needsRender = true;
      scheduleLoop();
    };

    // =========================================================================
    // 4. RAYCASTING (EXTERIOR FLOOR HOVER + FLOORPLAN ROOM HOVER/CLICK) + WALK INPUT
    // =========================================================================
    const raycaster = new THREE.Raycaster();
    const pointerNdc = new THREE.Vector2();
    let downX = 0;
    let downY = 0;
    let hoverRaf = false;
    let lastClientX = 0;
    let lastClientY = 0;

    const mapHouseRoomToUnitSpec = (r: HouseRoom): { unit: UnitSpec3D; room: RoomSpec3D } | null => {
      const unit = SHREE_TOWER_UNITS.find((u) => u.id === r.unitId);
      if (!unit) return null;
      const room =
        unit.rooms.find((rm) => rm.id === r.id) ||
        (r.id.startsWith("balcony")
          ? unit.rooms.find((rm) => rm.kind === "balcony" || rm.id === "balcony")
          : unit.rooms.find((rm) => rm.kind === r.kind)) ||
        unit.rooms[0];
      return { unit, room };
    };

    const pick = (clientX: number, clientY: number) => {
      const rect = renderer.domElement.getBoundingClientRect();
      if (rect.width <= 0 || rect.height <= 0) return null;
      pointerNdc.x = ((clientX - rect.left) / rect.width) * 2 - 1;
      pointerNdc.y = -((clientY - rect.top) / rect.height) * 2 + 1;
      raycaster.setFromCamera(pointerNdc, camera);

      const st = stateRef.current;
      if (st.mode === "exterior") {
        const hits = raycaster.intersectObjects(
          floorNodes.map((f) => f.hitMesh),
          false
        );
        if (hits.length > 0) {
          const found = floorNodes.find((f) => f.hitMesh === hits[0].object);
          if (found) return { kind: "floor" as const, node: found };
        }
      } else if (st.mode === "floorplan" && builtWingRef.current) {
        const hits = raycaster.intersectObjects(
          builtWingRef.current.roomZones.map((rz) => rz.hitPlane),
          false
        );
        if (hits.length > 0) {
          const rz = builtWingRef.current.roomZones.find((x) => x.hitPlane === hits[0].object);
          if (rz) return { kind: "room" as const, rz };
        }
      }
      return null;
    };

    const onPointerDown = (e: PointerEvent) => {
      if (e.button !== 0 && e.pointerType === "mouse") return;
      downX = e.clientX;
      downY = e.clientY;
      if (stateRef.current.mode === "walk") {
        walkInputRef.current.draggingLook = true;
        walkInputRef.current.lookPointerId = e.pointerId;
        walkInputRef.current.lastLookX = e.clientX;
        walkInputRef.current.lastLookY = e.clientY;
        renderer.domElement.style.cursor = "grabbing";
        try {
          renderer.domElement.setPointerCapture(e.pointerId);
        } catch {}
      }
    };

    const onPointerMove = (e: PointerEvent) => {
      const st = stateRef.current;
      if (st.mode === "walk") {
        if (walkInputRef.current.draggingLook) {
          if (e.pointerType === "mouse" && e.buttons === 0) {
            walkInputRef.current.draggingLook = false;
            walkInputRef.current.lookPointerId = null;
            renderer.domElement.style.cursor = "grab";
            return;
          }
          if (walkInputRef.current.lookPointerId === null || walkInputRef.current.lookPointerId === e.pointerId) {
            const dx = e.clientX - walkInputRef.current.lastLookX;
            const dy = e.clientY - walkInputRef.current.lastLookY;
            walkInputRef.current.lastLookX = e.clientX;
            walkInputRef.current.lastLookY = e.clientY;
            const gain = e.pointerType === "touch" ? 1.85 : 1.08;
            // Full 2D Screen-Grab Pan on both mouse & touch:
            // dragging right (+dx) pulls view right (+yaw),
            // dragging down (+dy) pulls ceiling down (+pitch -> look up), matching horizontal grab!
            walkInputRef.current.yaw += dx * 0.0046 * gain;
            walkInputRef.current.pitch = Math.max(
              -0.52,
              Math.min(0.52, walkInputRef.current.pitch + dy * 0.0038 * gain)
            );
            st.needsRender = true;
            scheduleLoop();
          }
        }
        return;
      }

      if (e.pointerType === "touch") return;
      lastClientX = e.clientX;
      lastClientY = e.clientY;
      if (hoverRafId) return;
      hoverRafId = requestAnimationFrame(() => {
        hoverRafId = 0;
        const p = pick(lastClientX, lastClientY);
        if (!p) {
          if (st.hoveredFloorKey) {
            st.hoveredFloorKey = "";
            callbacksRef.current.onHoverFloor?.(null, null);
          }
          if (st.hoveredRoomKey) {
            st.hoveredRoomKey = "";
            callbacksRef.current.onHoverRoom?.(null);
          }
          renderer.domElement.style.cursor = "grab";
          st.needsRender = true;
          scheduleLoop();
          return;
        }
        renderer.domElement.style.cursor = "pointer";
        if (p.kind === "floor") {
          const k = `${p.node.block}::${p.node.floor}`;
          if (st.hoveredFloorKey !== k) {
            st.hoveredFloorKey = k;
            callbacksRef.current.onHoverFloor?.(p.node.block, p.node.floor);
            st.needsRender = true;
            scheduleLoop();
          }
        } else {
          const r = p.rz.room;
          const rk = `${r.unitId}::${r.id}`;
          if (st.hoveredRoomKey !== rk) {
            st.hoveredRoomKey = rk;
            const mapped = mapHouseRoomToUnitSpec(r);
            if (mapped) {
              callbacksRef.current.onHoverRoom?.({
                ...mapped,
                screenX: lastClientX,
                screenY: lastClientY,
              });
            }
            st.needsRender = true;
            scheduleLoop();
          }
        }
      });
    };

    const onPointerUp = (e: PointerEvent) => {
      if (walkInputRef.current.draggingLook && walkInputRef.current.lookPointerId === e.pointerId) {
        walkInputRef.current.draggingLook = false;
        walkInputRef.current.lookPointerId = null;
        renderer.domElement.style.cursor = "grab";
        try {
          if (renderer.domElement.hasPointerCapture(e.pointerId)) {
            renderer.domElement.releasePointerCapture(e.pointerId);
          }
        } catch {}
      }
    };

    const onClick = (e: MouseEvent) => {
      if (Math.hypot(e.clientX - downX, e.clientY - downY) > 7) return;
      if (stateRef.current.mode === "walk") {
        if (builtWingRef.current) {
          const rect = renderer.domElement.getBoundingClientRect();
          if (rect.width > 0 && rect.height > 0) {
            pointerNdc.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
            pointerNdc.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
            raycaster.setFromCamera(pointerNdc, camera);
            if (builtWingRef.current.faucets.length > 0) {
              const fHits = raycaster.intersectObjects(
                builtWingRef.current.faucets.map((f) => f.hitMesh),
                false
              );
              if (fHits.length > 0) {
                const nextWater = !stateRef.current.tapWaterOn;
                stateRef.current.tapWaterOn = nextWater;
                setTapWaterOn(nextWater);
                builtWingRef.current.setAllFaucets(nextWater);
                stateRef.current.needsRender = true;
                scheduleLoop();
                return;
              }
            }
            if (builtWingRef.current.sofaMeshes.length > 0) {
              const sHits = raycaster.intersectObjects(builtWingRef.current.sofaMeshes, true);
              if (sHits.length > 0) {
                const nextIdx = (stateRef.current.sofaSwatchIdx + 1) % SOFA_FABRIC_SWATCHES.length;
                const sw = SOFA_FABRIC_SWATCHES[nextIdx];
                stateRef.current.sofaSwatchIdx = nextIdx;
                stateRef.current.sofaColorHex = sw.hex;
                setSofaSwatchIdx(nextIdx);
                builtWingRef.current.setSofaFabricColor(sw.hex);
                setSofaToast(sw.label);
                if (sofaToastTimerRef.current !== null) window.clearTimeout(sofaToastTimerRef.current);
                sofaToastTimerRef.current = window.setTimeout(() => setSofaToast(""), 2000);
                stateRef.current.needsRender = true;
                scheduleLoop();
                return;
              }
            }
          }
        }
        return;
      }
      const p = pick(e.clientX, e.clientY);
      if (!p) return;
      if (p.kind === "floor") {
        // Pre-warm wing geometry immediately on click and hand off directly to 3D Floorplan without 750ms multi-pass cutaway lag
        ensureWingBuilt(p.node.block);
        stateRef.current.cutawayAnim.active = false;
        stateRef.current.buildPlaying = false;
        stateRef.current.selectedBlock = p.node.block;
        stateRef.current.selectedFloor = p.node.floor;
        stateRef.current.hoveredFloorKey = "";
        callbacksRef.current.onSelectFloorCutaway?.(p.node.block, p.node.floor);
      } else {
        const mapped = mapHouseRoomToUnitSpec(p.rz.room);
        if (mapped) {
          pendingExactHouseRoomRef.current = {
            unitId: p.rz.room.unitId,
            roomId: p.rz.room.id,
          };
          callbacksRef.current.onSelectRoom?.(mapped.unit, mapped.room, true);
        }
      }
    };

    const onKeyDown = (e: KeyboardEvent) => {
      if (stateRef.current.mode !== "walk") return;
      const target = e.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === "INPUT" ||
          target.tagName === "TEXTAREA" ||
          target.tagName === "SELECT" ||
          target.isContentEditable)
      ) {
        return;
      }
      const k = e.key.toLowerCase();
      if (["w", "a", "s", "d", "arrowup", "arrowdown", "arrowleft", "arrowright"].includes(k)) {
        walkInputRef.current.keys.add(k);
        stateRef.current.needsRender = true;
        scheduleLoop();
      }
    };
    const onKeyUp = (e: KeyboardEvent) => {
      walkInputRef.current.keys.delete(e.key.toLowerCase());
    };
    const onWindowBlur = () => {
      walkInputRef.current.keys.clear();
      walkInputRef.current.draggingLook = false;
      walkInputRef.current.lookPointerId = null;
      walkInputRef.current.joyX = 0;
      walkInputRef.current.joyY = 0;
    };

    const onWheel = (e: WheelEvent) => {
      if (stateRef.current.mode !== "walk") return;
      e.preventDefault();
      // Scroll up (deltaY < 0) steps forward along look direction; scroll down steps backward
      const step = THREE.MathUtils.clamp(-e.deltaY * 0.0042, -0.45, 0.45);
      const wi = walkInputRef.current;
      const dx = -Math.sin(wi.yaw) * step;
      const dz = -Math.cos(wi.yaw) * step;
      let hit = false;
      if (!checkBlocked(wi.x + dx, wi.z)) wi.x += dx;
      else hit = true;
      if (!checkBlocked(wi.x, wi.z + dz)) wi.z += dz;
      else hit = true;
      if (hit) triggerWallToast();
      updateWalkRoomIndicator(wi.x, wi.z);
      stateRef.current.needsRender = true;
      scheduleLoop();
    };

    const onPointerLeaveCanvas = () => {
      if (stateRef.current.hoveredFloorKey) {
        stateRef.current.hoveredFloorKey = "";
        callbacksRef.current.onHoverFloor?.(null, null);
        stateRef.current.needsRender = true;
        scheduleLoop();
      }
      if (stateRef.current.hoveredRoomKey) {
        stateRef.current.hoveredRoomKey = "";
        callbacksRef.current.onHoverRoom?.(null);
        stateRef.current.needsRender = true;
        scheduleLoop();
      }
    };

    renderer.domElement.addEventListener("pointerdown", onPointerDown);
    renderer.domElement.addEventListener("pointerleave", onPointerLeaveCanvas);
    window.addEventListener("pointermove", onPointerMove);
    window.addEventListener("pointerup", onPointerUp);
    window.addEventListener("pointercancel", onPointerUp);
    renderer.domElement.addEventListener("wheel", onWheel, { passive: false });
    renderer.domElement.addEventListener("click", onClick);
    window.addEventListener("keydown", onKeyDown);
    window.addEventListener("keyup", onKeyUp);
    window.addEventListener("blur", onWindowBlur);
    let isOrbitActive = false;
    let inTick = false;
    controls.addEventListener("start", () => {
      isOrbitActive = true;
      if (stateRef.current.tourActive) callbacksRef.current.onStopTour?.();
      stateRef.current.needsRender = true;
      scheduleLoop();
    });
    controls.addEventListener("change", () => {
      if (!inTick) {
        stateRef.current.needsRender = true;
        scheduleLoop();
      }
    });
    controls.addEventListener("end", () => {
      isOrbitActive = false;
      stateRef.current.needsRender = true;
      scheduleLoop();
    });

    // =========================================================================
    // 5. UNIFIED RENDER LOOP (EXCLUSIVELY ACTIVE WHEN ANIMATING OR INTERACTING)
    // =========================================================================
    let prevNow = performance.now();
    let minimapTick = 0;
    let lastShadowSig = "";
    const camGoal = new THREE.Vector3();
    const targetGoal = new THREE.Vector3();
    const fogDayCol = new THREE.Color(0xdbe7ef);
    const fogDuskCol = new THREE.Color(0x524654);

    const tick = (nowMs: number) => {
      rafId = 0;
      running = false;
      if (disposed || document.hidden) return;
      inTick = true;
      const dt = Math.min(0.05, Math.max(0.001, (nowMs - prevNow) * 0.001));
      prevNow = nowMs;

      const st = stateRef.current;
      let keepAlive = false;

      // Guided Architectural Tour Timeline (?tour=1 or Tour button)
      if (st.tourActive) {
        keepAlive = true;
        st.needsRender = true;
        const ts = (nowMs - st.tourStartMs) * 0.001;
        let wantPhase = 0;
        if (ts >= 36) wantPhase = 3;
        else if (ts >= 17) wantPhase = 2;
        else if (ts >= 9.5) wantPhase = 1;

        if (wantPhase !== st.tourPhase) {
          st.tourPhase = wantPhase;
          if (wantPhase === 0) {
            setTourStageCaption("01/04 · Twin Towers Exterior Aerial");
            callbacksRef.current.onModeChange?.("exterior");
          } else if (wantPhase === 1) {
            setTourStageCaption("02/04 · Block 3D Floorplan Cutaway");
            callbacksRef.current.onModeChange?.("floorplan");
          } else if (wantPhase === 2) {
            setTourStageCaption("03/04 · Living Hall, Sofa Swatches & Real Sun Study");
            const unitSpec =
              SHREE_TOWER_UNITS.find((u) => u.block === st.selectedBlock && u.id === st.selectedUnitId) ||
              SHREE_TOWER_UNITS.find((u) => u.block === st.selectedBlock) ||
              SHREE_TOWER_UNITS[0];
            const livSpec = unitSpec.rooms.find((r) => r.id === "living") || unitSpec.rooms[0];
            callbacksRef.current.onSelectRoom?.(unitSpec, livSpec, true);
          } else if (wantPhase === 3) {
            setTourStageCaption("04/04 · Elevated Balcony Valley Vista");
            const unitSpec =
              SHREE_TOWER_UNITS.find((u) => u.block === st.selectedBlock && u.id === st.selectedUnitId) ||
              SHREE_TOWER_UNITS.find((u) => u.block === st.selectedBlock) ||
              SHREE_TOWER_UNITS[0];
            const balSpec = unitSpec.rooms.find((r) => r.id === "balcony") || unitSpec.rooms[0];
            callbacksRef.current.onSelectRoom?.(unitSpec, balSpec, true);
            callbacksRef.current.onSunRatioChange?.(0.84);
          }
        }

        if (wantPhase === 2) {
          walkInputRef.current.yaw += dt * 0.16;
          if (ts >= 22.0 && st.tourSofaStep < 1) {
            st.tourSofaStep = 1;
            const sw = SOFA_FABRIC_SWATCHES[1];
            st.sofaSwatchIdx = 1;
            st.sofaColorHex = sw.hex;
            setSofaSwatchIdx(1);
            builtWingRef.current?.setSofaFabricColor(sw.hex);
          } else if (ts >= 29.0 && st.tourSofaStep < 2) {
            st.tourSofaStep = 2;
            const sw = SOFA_FABRIC_SWATCHES[2];
            st.sofaSwatchIdx = 2;
            st.sofaColorHex = sw.hex;
            setSofaSwatchIdx(2);
            builtWingRef.current?.setSofaFabricColor(sw.hex);
          }
          if (nowMs - st.tourLastSunSyncMs > 180) {
            st.tourLastSunSyncMs = nowMs;
            const ratio = THREE.MathUtils.clamp(0.14 + ((ts - 17.0) / 18.0) * 0.76, 0.14, 0.90);
            callbacksRef.current.onSunRatioChange?.(Number(ratio.toFixed(2)));
          }
        }

        if (ts >= 48.0) {
          callbacksRef.current.onStopTour?.();
        }
      }

      // Real Guwahati (26.14° N, 91.74° E) Solar Azimuth, Elevation & Shade Physics
      const clockDiff = st.targetClock - st.smoothedClock;
      if (Math.abs(clockDiff) > 0.002) {
        st.smoothedClock += clockDiff * 0.14;
        keepAlive = true;
        st.needsRender = true;
      } else {
        st.smoothedClock = st.targetClock;
      }
      const sr = st.smoothedClock;
      const solar = computeGuwahatiSolarState(sr);
      skyUniforms.uClock.value = sr;
      skyUniforms.uSunDir.value.set(solar.sunDir.x, solar.sunDir.y, solar.sunDir.z).normalize();
      fountainUniforms.uClock.value = sr;
      fountainUniforms.uTime.value = nowMs * 0.001;

      sunLight.color.setRGB(solar.sunColor.r, solar.sunColor.g, solar.sunColor.b);
      sunLight.intensity = st.mode === "walk" ? solar.sunIntensity * 1.15 : solar.sunIntensity;
      hemiLight.intensity = st.mode === "walk" ? solar.hemiIntensity * 0.58 : solar.hemiIntensity;
      portalFillLight.position.set(-solar.sunDir.x * 24, 6.5, -solar.sunDir.z * 24);
      portalFillLight.intensity = st.mode === "walk" ? 0.24 * (1 - solar.lampGlowFactor * 0.6) : 0;
      scene.environmentIntensity = isMobile
        ? 0
        : 0.48 * THREE.MathUtils.lerp(1.0, st.mode === "walk" ? 0.36 : 0.72, solar.lampGlowFactor);

      // Update Real-Physics Shadow Camera Frustum Strictly per Stage (±7.5m in Walk for sharp 1.5cm mullion/leaf shadows)
      if (st.mode === "walk") {
        sunLight.target.position.set(walkInputRef.current.x, 1.1, walkInputRef.current.z);
        sunLight.position.copy(sunLight.target.position).addScaledVector(skyUniforms.uSunDir.value, 28);
        if (sunLight.shadow.camera.right !== 7.5) {
          sunLight.shadow.camera.left = -7.5;
          sunLight.shadow.camera.right = 7.5;
          sunLight.shadow.camera.top = 7.5;
          sunLight.shadow.camera.bottom = -7.5;
          sunLight.shadow.camera.far = 60;
          sunLight.shadow.camera.updateProjectionMatrix();
        }
      } else if (st.mode === "floorplan") {
        sunLight.target.position.set(0, 0.5, 0);
        sunLight.position.copy(skyUniforms.uSunDir.value).multiplyScalar(42);
        if (sunLight.shadow.camera.right !== 24) {
          sunLight.shadow.camera.left = -24;
          sunLight.shadow.camera.right = 24;
          sunLight.shadow.camera.top = 24;
          sunLight.shadow.camera.bottom = -24;
          sunLight.shadow.camera.far = 96;
          sunLight.shadow.camera.updateProjectionMatrix();
        }
      } else {
        sunLight.target.position.set(0.42, 4.0, 0);
        sunLight.position.copy(sunLight.target.position).addScaledVector(skyUniforms.uSunDir.value, 68);
        if (sunLight.shadow.camera.right !== 42) {
          sunLight.shadow.camera.left = -42;
          sunLight.shadow.camera.right = 42;
          sunLight.shadow.camera.top = 42;
          sunLight.shadow.camera.bottom = -42;
          sunLight.shadow.camera.far = 140;
          sunLight.shadow.camera.updateProjectionMatrix();
        }
      }

      const dayHill = new THREE.Color(0x3f6348);
      const duskHill = new THREE.Color(0x232d3b);
      const duskFoliage = THREE.MathUtils.smoothstep(sr, 0.65, 1.0);
      envBundle.hillMat.color.copy(dayHill).lerp(duskHill, duskFoliage);
      const leafSunGlow = Math.max(0.08, solar.altitudeDeg / 90) * 0.24;
      envBundle.canopyMat.emissive.setRGB(
        solar.sunColor.r * leafSunGlow * 0.65,
        solar.sunColor.g * leafSunGlow,
        solar.sunColor.b * leafSunGlow * 0.42
      );
      envBundle.palmMat.emissive.copy(envBundle.canopyMat.emissive);
      envBundle.streetLampMat.emissiveIntensity = 0.08 + solar.lampGlowFactor * 1.9;
      envBundle.houseWindowMat.emissiveIntensity = 0.04 + solar.lampGlowFactor * 0.85;
      lawnMat.color.setHex(0x334632).lerp(new THREE.Color(0x181c17), duskFoliage);
      skyFog.color.copy(fogDayCol).lerp(fogDuskCol, duskFoliage);
      scene.fog = st.mode === "floorplan" ? null : skyFog;

      exteriorWarmMats.forEach((m) => {
        m.emissiveIntensity = 0.08 + solar.lampGlowFactor * 1.45;
      });
      orbMat.emissiveIntensity = 0.16 + solar.lampGlowFactor * 1.75;
      particleMat.opacity = 0.24 + solar.lampGlowFactor * 0.42;

      // Update fountain mist ONLY during active renders (never poll 60fps when idle!)
      if (!isMobile && particleCount > 0 && st.mode === "exterior" && !reducedMotion && (st.tourActive || st.autoOrbit || isOrbitActive)) {
        const posAttr = particleGeo.getAttribute("position") as THREE.BufferAttribute;
        const arr = posAttr.array as Float32Array;
        const tSec = nowMs * 0.001;
        for (let i = 0; i < particleCount; i++) {
          const isFountain = i < particleCount * 0.55;
          const phase = pPhases[i];
          if (isFountain) {
            arr[i * 3 + 1] = 3.15 + ((tSec * 0.42 + phase) % 1.45);
          } else {
            arr[i * 3 + 1] = 1.6 + ((tSec * 0.18 + phase) % 4.8);
            arr[i * 3] += Math.sin(tSec * 0.6 + phase) * 0.0025;
          }
        }
        posAttr.needsUpdate = true;
      }

      // Mode visibility & smooth architectural staging
      if (st.mode === "exterior") {
        exteriorRoot.visible = true;
        exteriorRoot.position.set(0, 0, 0);
        wingContainer.visible = false;
        scene.background = null;
        skyDome.visible = true;
        walkBounceLight.intensity = 0;
        controls.enabled = true;
        controls.maxPolarAngle = Math.PI * 0.47;

        // Strict demand-driven idle guard: 0% GPU/CPU usage when idle on BOTH Desktop & Mobile!
        if (renderer.shadowMap.enabled !== true) {
          renderer.shadowMap.enabled = true;
          renderer.shadowMap.needsUpdate = true;
        }
        if (st.tourActive || st.autoOrbit || isOrbitActive) {
          keepAlive = true;
          st.needsRender = true;
        }

        // Exterior Build animation + Floor Pop-Out Cutaway Transition + Real Floor Lights Illumination
        const elapsed = nowMs - st.buildStartMs;
        let building = false;
        const baseNightFactor = THREE.MathUtils.smoothstep(sr, 0.2, 0.9);
        const cut = st.cutawayAnim;
        let cutProg = 0;
        let cutEase = 0;
        if (cut.active) {
          cutProg = Math.min(1, Math.max(0, (nowMs - cut.startMs) / cut.durationMs));
          cutEase = 1 - Math.pow(1 - cutProg, 3);
          keepAlive = true;
          st.needsRender = true;
        }

        floorNodes.forEach((fn) => {
          fn.obj.visible = true;
          let sy = 1;
          let sx = 1;
          let sz = 1;
          let posX = fn.baseX;
          let posY = fn.baseY;
          let posZ = fn.baseZ;

          if (cut.active) {
            if (fn.block === cut.block) {
              if (fn.floor > cut.floor) {
                // Smoothly lift upper storeys upward off top of building & fade/retract out
                posY = fn.baseY + cutEase * 9.5;
                const retract = THREE.MathUtils.smoothstep(cutProg, 0.56, 1.0);
                sy = Math.max(0.001, 1 - retract);
                sx = Math.max(0.001, 1 - retract * 0.12);
                sz = Math.max(0.001, 1 - retract * 0.12);
              } else if (fn.floor === cut.floor) {
                // Pop the selected floor outward from inside the building & highlight softly
                posZ = fn.baseZ + cutEase * 7.5;
                posY = fn.baseY + cutEase * 0.65;
                sx = 1 + cutEase * 0.04;
                sy = 1 + cutEase * 0.04;
                sz = 1 + cutEase * 0.04;
              }
            }
          } else if (st.buildPlaying) {
            const delay = (fn.floor - 1) * 95 + (fn.block === "Block B" ? 55 : 0);
            const lt = Math.max(0, Math.min(1, (elapsed - delay) / 300));
            sy = Math.max(0.001, 1 - Math.pow(1 - lt, 3));
            if (lt < 1) building = true;
          }
          fn.obj.position.set(posX, posY, posZ);
          fn.obj.scale.set(sx, sy, sz);

          const hovered = st.hoveredFloorKey === `${fn.block}::${fn.floor}`;
          const isCutTarget = cut.active && fn.block === cut.block && fn.floor === cut.floor;
          // Lights shine ONLY when hovered (zero persistent resting glow on unhovered floors)
          const targetLit = isCutTarget
            ? 1.0
            : hovered
            ? 1.0
            : st.colorMode === "status"
            ? 0.34
            : 0.0;

          if (Math.abs(fn.litFactor - targetLit) > 0.01) {
            fn.litFactor += (targetLit - fn.litFactor) * (isCutTarget ? 0.35 : 0.28);
            keepAlive = true;
            st.needsRender = true;
          } else {
            fn.litFactor = targetLit;
          }

          // Keep ambient facade subtle unless cursor hovers over a floor
          const statusTint =
            st.colorMode === "status"
              ? fn.block === "Block B"
                ? 0x34d399
                : 0xd4be98
              : 0xffcb74;
          const warmStrength =
            (0.03 + baseNightFactor * 0.14) +
            fn.litFactor * (isCutTarget ? 2.95 : hovered ? 2.65 : 0.85);
          const glassStrength =
            (0.01 + baseNightFactor * 0.08) +
            fn.litFactor * (isCutTarget ? 0.85 : hovered ? 0.72 : 0.20);

          fn.warmMats.forEach((wm) => {
            wm.emissive.setHex(statusTint);
            wm.emissiveIntensity = warmStrength;
          });
          fn.glassMats.forEach((gm) => {
            gm.emissive.setHex(statusTint);
            gm.emissiveIntensity = glassStrength;
          });
        });
        (["Block A", "Block B"] as BlockId[]).forEach((blk) => {
          const rn = roofNodes[blk];
          if (!rn.obj) return;
          rn.obj.visible = true;
          if (cut.active && blk === cut.block) {
            // Lift roof & terrace pergola upward off the building ahead of upper storeys
            rn.obj.position.set(rn.baseX, rn.baseY + cutEase * 12.5, rn.baseZ);
            const roofRetract = THREE.MathUtils.smoothstep(cutProg, 0.48, 0.96);
            const rScale = Math.max(0.001, 1 - roofRetract);
            rn.obj.scale.set(Math.max(0.001, 1 - roofRetract * 0.14), rScale, Math.max(0.001, 1 - roofRetract * 0.14));
          } else if (st.buildPlaying) {
            const dly = 6 * 95 + (blk === "Block B" ? 55 : 0);
            const lt = Math.max(0, Math.min(1, (elapsed - dly) / 300));
            rn.obj.position.set(rn.baseX, rn.baseY, rn.baseZ);
            rn.obj.scale.set(1, Math.max(0.001, 1 - Math.pow(1 - lt, 3)), 1);
            if (lt < 1) building = true;
          } else {
            rn.obj.position.set(rn.baseX, rn.baseY, rn.baseZ);
            rn.obj.scale.set(1, 1, 1);
          }
        });
        if (cut.active && cutProg >= 1) {
          const finBlock = cut.block;
          const finFloor = cut.floor;
          cut.active = false;
          // Restore exterior rest transforms immediately so returning to tower is instant & crisp
          floorNodes.forEach((fn) => {
            fn.obj.position.set(fn.baseX, fn.baseY, fn.baseZ);
            fn.obj.scale.set(1, 1, 1);
          });
          (["Block A", "Block B"] as BlockId[]).forEach((blk) => {
            const rn = roofNodes[blk];
            if (rn.obj) {
              rn.obj.position.set(rn.baseX, rn.baseY, rn.baseZ);
              rn.obj.scale.set(1, 1, 1);
            }
          });
          callbacksRef.current.onSelectFloorCutaway?.(finBlock, finFloor);
        }
        if (building) {
          keepAlive = true;
          st.needsRender = true;
        } else {
          st.buildPlaying = false;
        }

        // Exterior Camera Goals
        if (cut.active) {
          const wingX = cut.block === "Block A" ? -16.5 : 16.5;
          const targetY = STILT_H + 0.35 + (cut.floor - 0.5) * FLOOR_PITCH + 0.55;
          camGoal.set(wingX * 0.72, targetY + 13.5, 45.0);
          targetGoal.set(wingX, targetY + 2.0, 3.2);
          camera.position.lerp(camGoal, 0.14);
          controls.target.lerp(targetGoal, 0.16);
          keepAlive = true;
          st.needsRender = true;
        } else if (st.tourActive) {
          const t = nowMs * 0.00022;
          camGoal.set(Math.sin(t) * 64, 23.5 + Math.sin(t * 2) * 3.5, Math.cos(t) * 64);
          targetGoal.set(0.42, 9.2, 0);
          camera.position.lerp(camGoal, 0.06);
          controls.target.lerp(targetGoal, 0.08);
        } else if (st.camFlyT > 0.01) {
          if (st.cameraFocus === "arrival") {
            camGoal.set(0.42, 6.4, 24.5);
            targetGoal.set(0.42, 3.2, -1.0);
          } else {
            camGoal.set(0, 23.0, 66);
            targetGoal.set(0.42, 9.5, 0);
          }
          camera.position.lerp(camGoal, 0.14);
          controls.target.lerp(targetGoal, 0.14);
          st.camFlyT *= 0.88;
          if (st.camFlyT <= 0.012) st.camFlyT = 0;
          keepAlive = true;
          st.needsRender = true;
        }
        if (Math.abs(camera.fov - 42) > 0.02) {
          camera.fov = THREE.MathUtils.lerp(camera.fov, 42, 0.15);
          camera.updateProjectionMatrix();
        }
        const prevCamX = camera.position.x;
        const prevCamY = camera.position.y;
        const prevCamZ = camera.position.z;
        controls.update();
        if (
          isOrbitActive ||
          Math.abs(camera.position.x - prevCamX) > 1e-4 ||
          Math.abs(camera.position.y - prevCamY) > 1e-4 ||
          Math.abs(camera.position.z - prevCamZ) > 1e-4
        ) {
          keepAlive = true;
          st.needsRender = true;
        }
      } else {
        // Mobile skips directional shadow pass in interior modes for locked 60 FPS (baked AO + floor sunbeams carry depth cleanly)
        const wantInteriorShadow = !isMobile;
        if (renderer.shadowMap.enabled !== wantInteriorShadow) {
          renderer.shadowMap.enabled = wantInteriorShadow;
          renderer.shadowMap.needsUpdate = true;
        }
        // UNIFIED REAL HOUSE.JSON FLOORPLAN + WALK STAGE
        ensureWingBuilt(st.selectedBlock);
        exteriorRoot.visible = false;
        wingContainer.visible = true;
        const built = builtWingRef.current;

        if (built) {
          built.waterUniforms.uTime.value = nowMs * 0.001;
          built.waterUniforms.uClock.value = sr;
          built.setLightingClock(sr, st.finishPreset);
          const animateBreeze = (st.mode === "walk" || st.liveHomeMode) && !reducedMotion && (!isMobile || st.liveHomeMode);
          built.setCurtainClosure(st.curtainClosure, animateBreeze ? nowMs * 0.001 : 0);
          if (st.fanSpinOn && (st.mode === "walk" || st.liveHomeMode) && !reducedMotion && (!isMobile || st.liveHomeMode)) {
            const spinStep = dt * 5.2;
            for (const fan of built.ceilingFans) {
              fan.rotation.y += spinStep;
            }
            keepAlive = true;
            st.needsRender = true;
          }
          if (st.tapWaterOn && built.faucets.some((f) => f.isOn)) {
            keepAlive = true;
            st.needsRender = true;
          }
        }

        if (st.mode === "floorplan") {
          exteriorRoot.visible = false;
          skyDome.visible = false;
          curStudioBg.copy(dayStudioBg).lerp(nightStudioBg, THREE.MathUtils.smoothstep(sr, 0.45, 0.92));
          scene.background = curStudioBg;
          controls.enabled = true;
          controls.autoRotate = st.autoOrbit || st.liveHomeMode;
          controls.autoRotateSpeed = st.liveHomeMode ? 0.42 : 0.65;
          controls.maxPolarAngle = Math.PI * 0.45;
          walkBounceLight.position.set(0, 3.2, 0);
          walkBounceLight.color.setHex(0xffc988);
          walkBounceLight.intensity = THREE.MathUtils.smoothstep(sr, 0.45, 1.0) * 0.65;

          if (built) {
            built.studioYardGroup.visible = true;
            built.ceilingGroup.visible = st.liveHomeMode;
            // Plan -> 3D Fast Architectural Wall Rise Animation (zero lag handoff)
            if (st.planAnimT < 1.0) {
              st.planAnimT = Math.min(1.0, st.planAnimT + dt * (reducedMotion ? 6 : 3.2));
              const ease = 1 - Math.pow(1 - st.planAnimT, 3);
              built.wallsRiseGroup.scale.y = 0.03 + ease * 0.67; // rises neatly to 1.89m Dollhouse cutaway
              built.furnitureRiseGroup.scale.y = 0.08 + ease * 0.92;
              keepAlive = true;
              st.needsRender = true;
            } else {
              built.wallsRiseGroup.scale.y = st.liveHomeMode ? 0.88 : 0.70;
              built.furnitureRiseGroup.scale.y = 1.0;
            }

            // Highlight Active Unit & Hovered Room cleanly (hidden in distraction-free Live Home View!)
            built.roomZones.forEach((rz) => {
              if (st.liveHomeMode) {
                rz.fillMat.opacity = 0;
                rz.outlineMat.opacity = 0;
                return;
              }
              const rk = `${rz.room.unitId}::${rz.room.id}`;
              const isHover = st.hoveredRoomKey === rk;
              const isSelRoom = rz.room.unitId === st.selectedUnitId && rz.room.id === st.selectedRoomId;
              const isUnit = rz.room.unitId === st.selectedUnitId;
              rz.fillMat.opacity = isHover ? 0.24 : isSelRoom ? 0.16 : isUnit ? 0.06 : 0;
              rz.outlineMat.opacity = isHover ? 0.98 : isSelRoom ? 0.85 : isUnit ? 0.35 : 0;
            });
          }

          if (st.camFlyT > 0.01) {
            const distZ = 28 * st.zoomLevel;
            const elevY = 23 * st.zoomLevel;
            camGoal.set(0, elevY, distZ);
            targetGoal.set(0, 0.5, 0);
            camera.position.lerp(camGoal, 0.14);
            controls.target.lerp(targetGoal, 0.16);
            st.camFlyT *= 0.86;
            if (st.camFlyT <= 0.012) st.camFlyT = 0;
            keepAlive = true;
            st.needsRender = true;
          }
          if (st.autoOrbit) {
            keepAlive = true;
            st.needsRender = true;
          }
          if (Math.abs(camera.fov - 38) > 0.02) {
            camera.fov = THREE.MathUtils.lerp(camera.fov, 38, 0.15);
            camera.updateProjectionMatrix();
          }
          const prevCamX = camera.position.x;
          const prevCamY = camera.position.y;
          const prevCamZ = camera.position.z;
          controls.update();
          if (
            isOrbitActive ||
            Math.abs(camera.position.x - prevCamX) > 1e-4 ||
            Math.abs(camera.position.y - prevCamY) > 1e-4 ||
            Math.abs(camera.position.z - prevCamZ) > 1e-4
          ) {
            keepAlive = true;
            st.needsRender = true;
          }
        } else {
          // MODE === "walk": SMOOTH CAMERA SWOOP + REAL EXTERIOR BALCONY HORIZON (LOWER FLOORS, COURTYARD, MANDIR, ODALBAKRA & HILLS!)
          exteriorRoot.visible = true;
          const activeShiftX = st.selectedBlock === "Block A" ? 16.5 : -16.5;
          const activeFloorY = STILT_H + 0.35 + (st.selectedFloor - 1) * FLOOR_PITCH;
          exteriorRoot.position.set(activeShiftX, -activeFloorY, 0);
          floorNodes.forEach((fn) => {
            fn.obj.visible = fn.block !== st.selectedBlock || fn.floor < st.selectedFloor;
            if (fn.obj.visible) {
              fn.obj.position.set(fn.baseX, fn.baseY, fn.baseZ);
              fn.obj.scale.set(1, 1, 1);
            }
          });
          (["Block A", "Block B"] as BlockId[]).forEach((blk) => {
            const rn = roofNodes[blk];
            if (rn.obj) {
              rn.obj.visible = blk !== st.selectedBlock;
              if (rn.obj.visible) {
                rn.obj.position.set(rn.baseX, rn.baseY, rn.baseZ);
                rn.obj.scale.set(1, 1, 1);
              }
            }
          });

          skyDome.visible = true;
          scene.background = null;
          controls.enabled = false;
          controls.autoRotate = false;

          if (built) {
            built.studioYardGroup.visible = false;
            built.ceilingGroup.visible = true;
            // Extend cutaway walls smoothly up to full 2.70m room height!
            if (Math.abs(built.wallsRiseGroup.scale.y - 1.0) > 0.005) {
              built.wallsRiseGroup.scale.y += (1.0 - built.wallsRiseGroup.scale.y) * 0.22;
              keepAlive = true;
              st.needsRender = true;
            } else {
              built.wallsRiseGroup.scale.y = 1.0;
            }
            built.furnitureRiseGroup.scale.y = 1.0;
            built.roomZones.forEach((rz) => {
              rz.fillMat.opacity = 0;
              rz.outlineMat.opacity = 0;
            });

            // Animate Hinged Interior Doors cleanly open as player approaches!
            const px = walkInputRef.current.x;
            const pz = walkInputRef.current.z;
            for (const d of built.doors) {
              const dist = Math.hypot(px - d.cx, pz - d.cz);
              const wantAngle = dist < 2.25 ? 1.12 : 0.36;
              if (Math.abs(d.currentAngle - wantAngle) > 0.01) {
                d.currentAngle += (wantAngle - d.currentAngle) * 0.16;
                d.pivot.rotation.y = d.closedYaw - 0.38 + d.currentAngle * d.openDir;
                keepAlive = true;
                st.needsRender = true;
              }
            }
          }

          // Process WASD + Joystick walk input with damped human inertia, stride bob & sliding AABB collisions
          const wi = walkInputRef.current;
          const fwd = (wi.keys.has("w") || wi.keys.has("arrowup") ? 1 : 0) - (wi.keys.has("s") || wi.keys.has("arrowdown") ? 1 : 0) - wi.joyY;
          const strafe = (wi.keys.has("d") || wi.keys.has("arrowright") ? 1 : 0) - (wi.keys.has("a") || wi.keys.has("arrowleft") ? 1 : 0) + wi.joyX;

          const mag = Math.hypot(fwd, strafe);
          const sinY = Math.sin(wi.yaw);
          const cosY = Math.cos(wi.yaw);
          let targetVx = 0;
          let targetVz = 0;
          if (mag > 0.05) {
            const clampedMag = Math.min(1, mag);
            const nf = (fwd / mag) * clampedMag;
            const ns = (strafe / mag) * clampedMag;
            const walkSpeed = 3.35;
            targetVx = (-sinY * nf + cosY * ns) * walkSpeed;
            targetVz = (-cosY * nf - sinY * ns) * walkSpeed;
          }

          const blend = mag > 0.05 ? Math.min(1, dt * 11) : Math.min(1, dt * 13);
          wi.vx += (targetVx - wi.vx) * blend;
          wi.vz += (targetVz - wi.vz) * blend;

          const curSpeed = Math.hypot(wi.vx, wi.vz);
          if (curSpeed > 0.04) {
            keepAlive = true;
            st.needsRender = true;
            const dx = wi.vx * dt;
            const dz = wi.vz * dt;
            let hit = false;
            if (!checkBlocked(wi.x + dx, wi.z)) wi.x += dx;
            else {
              wi.vx = 0;
              hit = true;
            }
            if (!checkBlocked(wi.x, wi.z + dz)) wi.z += dz;
            else {
              wi.vz = 0;
              hit = true;
            }
            if (hit) triggerWallToast();
            wi.bobPhase += dt * curSpeed * 3.1;
          } else {
            wi.vx = 0;
            wi.vz = 0;
            wi.bobPhase = 0;
          }

          const bobOffset =
            reducedMotion || curSpeed <= 0.15
              ? 0
              : Math.sin(wi.bobPhase) * 0.022 * Math.min(1, curSpeed / 3.2);

          if (st.camFlyT > 0.01) {
            camGoal.set(wi.x, EYE_HEIGHT + bobOffset, wi.z);
            camera.position.lerp(camGoal, 0.20);
            st.camFlyT *= 0.84;
            if (st.camFlyT <= 0.015) st.camFlyT = 0;
            keepAlive = true;
            st.needsRender = true;
          } else {
            camera.position.set(wi.x, EYE_HEIGHT + bobOffset, wi.z);
          }

          camera.up.set(0, 1, 0);
          camera.rotation.order = "YXZ";
          camera.rotation.y = wi.yaw;
          camera.rotation.x = wi.pitch;
          camera.rotation.z = 0;
          if (Math.abs(camera.fov - 58) > 0.08) {
            camera.fov = THREE.MathUtils.lerp(camera.fov, 58, 0.20);
            camera.updateProjectionMatrix();
            keepAlive = true;
            st.needsRender = true;
          } else if (camera.fov !== 58) {
            camera.fov = 58;
            camera.updateProjectionMatrix();
          }

          walkBounceLight.position.set(wi.x, 2.34, wi.z);
          const duskWarm = THREE.MathUtils.smoothstep(sr, 0.42, 0.96);
          walkBounceLight.color.setRGB(
            1.0,
            THREE.MathUtils.lerp(0.95, 0.66, duskWarm),
            THREE.MathUtils.lerp(0.86, 0.36, duskWarm)
          );
          walkBounceLight.intensity = 0.42 + duskWarm * 1.95;

          minimapTick++;
          if (minimapTick % 6 === 0) {
            setPlayerMini({ x: wi.x, z: wi.z, yaw: wi.yaw });
            if (curSpeed > 0.04) {
              updateWalkRoomIndicator(wi.x, wi.z);
            }
          }
        }
      }

      if (st.needsRender || keepAlive) {
        const curSig = `${st.mode}:${sr.toFixed(3)}:${st.selectedFloor}:${st.selectedBlock}:${st.cutawayAnim.active}:${st.buildPlaying}:${
          st.mode === "walk" ? `${Math.round(walkInputRef.current.x * 4)},${Math.round(walkInputRef.current.z * 4)}` : ""
        }:${st.planAnimT < 1 ? st.planAnimT.toFixed(2) : "1"}`;
        if (curSig !== lastShadowSig) {
          lastShadowSig = curSig;
          renderer.shadowMap.needsUpdate = true;
        }
        renderer.render(scene, camera);
        st.needsRender = false;
      }

      if (keepAlive) {
        scheduleLoop();
      }
      inTick = false;
    };

    const scheduleLoop = () => {
      if (disposed || running || document.hidden) return;
      running = true;
      rafId = requestAnimationFrame(tick);
    };
    const onVisibilityChange = () => {
      if (!document.hidden && !disposed) {
        prevNow = performance.now();
        stateRef.current.needsRender = true;
        scheduleLoop();
      }
    };
    document.addEventListener("visibilitychange", onVisibilityChange);
    wakeRef.current = scheduleLoop;

    const onResize = () => {
      const w = container.clientWidth;
      const h = container.clientHeight;
      if (!w || !h) return;
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h, false);
      renderer.domElement.style.width = "100%";
      renderer.domElement.style.height = "100%";
      stateRef.current.needsRender = true;
      scheduleLoop();
    };
    window.addEventListener("resize", onResize);
    const resizeObserver =
      typeof ResizeObserver !== "undefined"
        ? new ResizeObserver(() => onResize())
        : null;
    resizeObserver?.observe(container);

    // Expose debug hook only outside production builds for automated QA & zero-lag telemetry
    if (process.env.NODE_ENV !== "production") {
      (window as unknown as Record<string, unknown>).__shreeUnifiedDebug = {
        getMode: () => stateRef.current.mode,
        getPos: () => ({ x: walkInputRef.current.x, z: walkInputRef.current.z, yaw: walkInputRef.current.yaw, pitch: walkInputRef.current.pitch }),
        stepWalk: (dx: number, dz: number) => {
          const wi = walkInputRef.current;
          const bx = wi.x, bz = wi.z;
          let hit = false;
          if (!checkBlocked(wi.x + dx, wi.z)) wi.x += dx;
          else hit = true;
          if (!checkBlocked(wi.x, wi.z + dz)) wi.z += dz;
          else hit = true;
          return {
            before: { x: bx, z: bz },
            after: { x: wi.x, z: wi.z },
            stoppedByCollision: hit,
            collidersCount: builtWingRef.current?.colliders.length || 0,
          };
        },
        teleportRoom: (unitId: string, roomId: string) => teleportWalkRef.current(unitId, roomId, false),
        setFinish: (preset: InteriorFinishPreset) => {
          stateRef.current.finishPreset = preset;
          setFinishPreset(preset);
          builtWingRef.current?.applyFinishPreset(preset);
          stateRef.current.needsRender = true;
          scheduleLoop();
        },
        toggleWater: (force?: boolean) => {
          const next = typeof force === "boolean" ? force : !stateRef.current.tapWaterOn;
          stateRef.current.tapWaterOn = next;
          setTapWaterOn(next);
          builtWingRef.current?.setAllFaucets(next);
          stateRef.current.needsRender = true;
          scheduleLoop();
          return next;
        },
        getStats: () => ({
          drawCalls: renderer.info.render.calls,
          triangles: renderer.info.render.triangles,
          wingBuilt: builtWingBlockRef.current,
          collidersCount: builtWingRef.current?.colliders.length || 0,
          faucetsCount: builtWingRef.current?.faucets.length || 0,
          waterOn: stateRef.current.tapWaterOn,
          finishPreset: stateRef.current.finishPreset,
        }),
      };
    }

    scheduleLoop();

    return () => {
      disposed = true;
      if (rafId) cancelAnimationFrame(rafId);
      if (hoverRafId) cancelAnimationFrame(hoverRafId);
      if (veilTimerRef.current !== null) {
        window.clearTimeout(veilTimerRef.current);
        veilTimerRef.current = null;
      }
      if (sofaToastTimerRef.current !== null) {
        window.clearTimeout(sofaToastTimerRef.current);
        sofaToastTimerRef.current = null;
      }
      if (toastTimer) window.clearTimeout(toastTimer);
      resizeObserver?.disconnect();
      document.removeEventListener("visibilitychange", onVisibilityChange);
      renderer.domElement.removeEventListener("webglcontextlost", onContextLost);
      window.removeEventListener("resize", onResize);
      renderer.domElement.removeEventListener("pointerdown", onPointerDown);
      renderer.domElement.removeEventListener("pointerleave", onPointerLeaveCanvas);
      window.removeEventListener("pointermove", onPointerMove);
      window.removeEventListener("pointerup", onPointerUp);
      window.removeEventListener("pointercancel", onPointerUp);
      renderer.domElement.removeEventListener("wheel", onWheel);
      renderer.domElement.removeEventListener("click", onClick);
      window.removeEventListener("keydown", onKeyDown);
      window.removeEventListener("keyup", onKeyUp);
      window.removeEventListener("blur", onWindowBlur);
      if ((window as unknown as Record<string, unknown>).__shreeUnifiedDebug) {
        delete (window as unknown as Record<string, unknown>).__shreeUnifiedDebug;
      }
      controls.dispose();
      signTex.dispose();
      envBundle.dispose();
      instancedOrbs.dispose();
      particleGeo.dispose();
      particleMat.dispose();
      if (builtWingRef.current) {
        builtWingRef.current.dispose();
        builtWingRef.current = null;
        builtWingBlockRef.current = null;
      }
      skyDome.geometry.dispose();
      skyMat.dispose();
      const disposeMatTex = (mat: THREE.Material) => {
        const sm = mat as THREE.MeshStandardMaterial;
        sm.map?.dispose();
        sm.normalMap?.dispose();
        sm.roughnessMap?.dispose();
        sm.emissiveMap?.dispose();
        sm.aoMap?.dispose();
        mat.dispose();
      };
      exteriorRoot.traverse((obj) => {
        if ((obj as THREE.Mesh).geometry) (obj as THREE.Mesh).geometry.dispose();
        const m = (obj as THREE.Mesh).material;
        if (Array.isArray(m)) m.forEach(disposeMatTex);
        else if (m) disposeMatTex(m);
      });
      replacedOrigMats.forEach((m) => m.dispose());
      replacedOrigMats.clear();
      renderer.forceContextLoss?.();
      renderer.dispose();
    };
    }

    return () => {
      initCancelled = true;
      cancelAnimationFrame(initRaf);
      disposeInner?.();
    };
  }, []);

  // =========================================================================
  // VIRTUAL ANALOG JOYSTICK HANDLERS (MOBILE + PC TOUCH WALK)
  // =========================================================================
  const handleJoystickPointer = (type: "down" | "move" | "up", e: React.PointerEvent) => {
    const base = joystickBaseRef.current;
    const knob = joystickKnobRef.current;
    if (!base || !knob) return;

    if (type === "down") {
      joyPointerIdRef.current = e.pointerId;
      try {
        base.setPointerCapture(e.pointerId);
      } catch {}
    } else if (joyPointerIdRef.current !== null && joyPointerIdRef.current !== e.pointerId) {
      return;
    }

    if (type === "up") {
      joyPointerIdRef.current = null;
      try {
        if (base.hasPointerCapture?.(e.pointerId)) {
          base.releasePointerCapture(e.pointerId);
        }
      } catch {}
      walkInputRef.current.joyX = 0;
      walkInputRef.current.joyY = 0;
      knob.style.transform = "translate(0px, 0px)";
      return;
    }
    const rect = base.getBoundingClientRect();
    const cx = rect.left + rect.width / 2;
    const cy = rect.top + rect.height / 2;
    const maxR = rect.width * 0.36;
    let dx = e.clientX - cx;
    let dy = e.clientY - cy;
    const d = Math.hypot(dx, dy);
    if (d > maxR) {
      dx = (dx / d) * maxR;
      dy = (dy / d) * maxR;
    }
    knob.style.transform = `translate(${dx}px, ${dy}px)`;
    walkInputRef.current.joyX = dx / maxR;
    walkInputRef.current.joyY = dy / maxR;
    stateRef.current.needsRender = true;
    wakeRef.current();
  };

  // Current Block Units for Quick Unit Bar in Walk Mode
  const activeBlockUnits = useMemo(
    () => SHREE_TOWER_UNITS.filter((u) => u.block === selectedBlock),
    [selectedBlock]
  );

  const handleSelectFinish = (preset: InteriorFinishPreset) => {
    stateRef.current.finishPreset = preset;
    setFinishPreset(preset);
    builtWingRef.current?.applyFinishPreset(preset);
    stateRef.current.needsRender = true;
    wakeRef.current();
  };

  const handleSelectWallShade = (id: WallShadeId) => {
    stateRef.current.wallShadeId = id;
    setWallShadeId(id);
    builtWingRef.current?.setWallShade(id);
    stateRef.current.needsRender = true;
    wakeRef.current();
  };

  const handleCurtainSlider = (val: number) => {
    const clamped = Math.max(0, Math.min(1, val));
    stateRef.current.curtainClosure = clamped;
    setCurtainClosure(clamped);
    builtWingRef.current?.setCurtainClosure(clamped, 0);
    stateRef.current.needsRender = true;
    wakeRef.current();
  };

  const handleToggleFan = () => {
    const next = !stateRef.current.fanSpinOn;
    stateRef.current.fanSpinOn = next;
    setFanSpinOn(next);
    stateRef.current.needsRender = true;
    wakeRef.current();
  };

  const handleToggleLiveHome = () => {
    const next = !stateRef.current.liveHomeMode;
    stateRef.current.liveHomeMode = next;
    setLiveHomeMode(next);
    if (next) {
      stateRef.current.fanSpinOn = true;
      setFanSpinOn(true);
      setStudioDrawerOpen(false);
    }
    stateRef.current.needsRender = true;
    wakeRef.current();
  };

  const handleSelectSofaSwatch = (idx: number) => {
    const sw = SOFA_FABRIC_SWATCHES[idx] || SOFA_FABRIC_SWATCHES[0];
    stateRef.current.sofaSwatchIdx = idx;
    stateRef.current.sofaColorHex = sw.hex;
    setSofaSwatchIdx(idx);
    builtWingRef.current?.setSofaFabricColor(sw.hex);
    setSofaToast(sw.label);
    if (sofaToastTimerRef.current !== null) window.clearTimeout(sofaToastTimerRef.current);
    sofaToastTimerRef.current = window.setTimeout(() => setSofaToast(""), 2000);
    stateRef.current.needsRender = true;
    wakeRef.current();
  };

  const handleToggleTapWater = () => {
    const next = !stateRef.current.tapWaterOn;
    stateRef.current.tapWaterOn = next;
    setTapWaterOn(next);
    builtWingRef.current?.setAllFaucets(next);
    stateRef.current.needsRender = true;
    wakeRef.current();
  };

  return (
    <div className="relative w-[100%] h-[100%] overflow-hidden bg-[#111214]">
      <div ref={mountRef} className="w-[100%] h-[100%]" />

      {/* Smooth Perceptual Mode-Switch Crossfade Veil (absorbs floor/room transition geometry settle) */}
      <div
        aria-hidden="true"
        className={`pointer-events-none absolute inset-0 z-[25] bg-[#0B0B0D]/60 transition-opacity duration-300 ${
          stageVeil ? "opacity-100" : "opacity-0"
        }`}
      />

      <ArchitecturalSkeleton
        busy={!sceneReady}
        progress={loadProgress}
        anchorImageSrc="/assets/reel/shree-tower-sides-day.webp"
        statusMessage="Loading Unified Shree Tower 3D"
      />

      {sceneError && (
        <div className="absolute inset-0 z-30 flex items-center justify-center bg-[#111214]/90 p-6 text-center">
          <div className="max-w-md space-y-2 rounded-[18px] border-[1px] border-[#D4BE98]/35 bg-[#181A1E] p-6 text-[#F6F3EC]">
            <p className="text-[0.875rem] font-semibold">3D Graphics Context Unavailable</p>
            <p className="text-[0.75rem] text-[#F6F3EC]/70">
              Switch to Editorial Elevation or 2D CAD view in the top bar, or reload the page with WebGL enabled.
            </p>
          </div>
        </div>
      )}

      {/* GUIDED TOUR LIVE CAPTION BANNER */}
      {tourActive && tourStageCaption && (
        <div className="pointer-events-auto absolute top-3 left-1/2 -translate-x-1/2 lg:top-[146px] z-30 flex items-center gap-2.5 px-3.5 py-1.5 rounded-full bg-[#0B0B0D]/90 border-[1px] border-[#D4BE98]/60 shadow-xl max-w-[92%]">
          <Play className="w-3.5 h-3.5 text-[#D4BE98] shrink-0" />
          <span className="text-[0.6875rem] font-mono text-[#F6F3EC] truncate">
            {tourStageCaption}
          </span>
          <button
            type="button"
            onClick={() => onStopTour?.()}
            className="py-[0.2em] px-[0.65em] rounded-full bg-[#D4BE98] text-[#111214] text-[0.625rem] font-bold cursor-pointer shrink-0"
          >
            Stop
          </button>
        </div>
      )}

      {/* LIVE HOME IMAGINATION LENS + FINISH & SHADES CUSTOMIZER STUDIO */}
      {(mode === "floorplan" || mode === "walk") && sceneReady && (
        <>
          <div
            className={`pointer-events-auto flex flex-wrap items-center gap-1.5 sm:gap-2 absolute ${
              mode === "walk"
                ? "top-14 left-3 max-w-[calc(100%-7.25rem)]"
                : "top-3 left-3 max-w-[calc(100%-4.75rem)]"
            } ${
              liveHomeMode
                ? "md:top-[206px]"
                : mode === "floorplan"
                ? "md:top-[244px]"
                : "md:top-[248px]"
            } md:left-8 md:max-w-none z-25`}
          >
            <button
              type="button"
              onClick={handleToggleLiveHome}
              aria-pressed={liveHomeMode}
              title="Toggle clutter-free Live Home Imagination View"
              className={`py-[0.38em] px-[0.8em] sm:py-[0.42em] sm:px-[0.95em] rounded-full border-[1px] text-[0.625rem] sm:text-[0.6875rem] font-mono inline-flex items-center gap-1.5 cursor-pointer shadow-xl transition-colors ${
                liveHomeMode
                  ? "bg-[#D4BE98] border-[#F6F3EC] text-[#111214] font-bold"
                  : "bg-[#0B0B0D]/90 border-white/20 text-[#F6F3EC] hover:border-[#D4BE98]"
              }`}
            >
              <Eye className="w-3.5 h-3.5 shrink-0" />
              <span>{liveHomeMode ? "Exit Live View" : "Live Home View"}</span>
            </button>

            {!liveHomeMode && (
              <button
                type="button"
                onClick={() => setStudioDrawerOpen((o) => !o)}
                aria-expanded={studioDrawerOpen}
                className={`py-[0.38em] px-[0.8em] sm:py-[0.42em] sm:px-[0.9em] rounded-full border-[1px] text-[0.625rem] sm:text-[0.6875rem] font-mono inline-flex items-center gap-1.5 cursor-pointer shadow-xl transition-colors ${
                  studioDrawerOpen
                    ? "bg-white text-[#111214] border-white font-semibold"
                    : "bg-[#0B0B0D]/90 border-white/20 text-[#D4BE98] hover:border-white"
                }`}
              >
                <Sparkles className="w-3.5 h-3.5 shrink-0" />
                <span>Textures &amp; Shades</span>
              </button>
            )}
          </div>

          {studioDrawerOpen && !liveHomeMode && (
            <div
              aria-label="Live Home Imagination Studio"
              className={`pointer-events-auto flex flex-col items-start gap-2 absolute ${
                mode === "walk"
                  ? "bottom-3 left-3 right-3 md:bottom-auto md:right-auto md:top-[290px]"
                  : "top-14 left-3 right-[4.35rem] md:right-auto md:top-[286px]"
              } md:left-8 z-40 p-2.5 sm:p-3 rounded-[16px] bg-[#0B0B0D]/95 border-[1px] border-white/15 shadow-2xl md:max-w-[30rem] max-h-[65%] overflow-y-auto`}
            >
              <div className="flex items-center justify-between gap-2 w-[100%] pb-1 border-b-[1px] border-white/10 md:hidden">
                <span className="text-[0.625rem] font-mono uppercase tracking-[0.14em] text-[#D4BE98]">
                  Live Home Imagination
                </span>
                <button
                  type="button"
                  onClick={() => setStudioDrawerOpen(false)}
                  className="py-[0.2em] px-[0.65em] rounded-full bg-[#D4BE98] text-[#111214] text-[0.625rem] font-mono font-bold cursor-pointer"
                >
                  Done
                </button>
              </div>
              {/* Wood & Marble Finish */}
              <div className="flex flex-wrap items-center gap-1.5 w-[100%]">
                <span className="text-[0.625rem] font-mono uppercase tracking-[0.12em] text-[#A1A1A6] w-[4.2rem] shrink-0">
                  Flooring
                </span>
                {(
                  [
                    { id: "teak", label: "Warm Teak", dot: "#B98F60" },
                    { id: "marble", label: "Carrara Ice", dot: "#F5F5F7" },
                    { id: "evening", label: "Titanium Dusk", dot: "#6B5642" },
                  ] as const
                ).map((sw) => {
                  const active = finishPreset === sw.id;
                  return (
                    <button
                      key={sw.id}
                      type="button"
                      onClick={() => handleSelectFinish(sw.id)}
                      aria-pressed={active}
                      className={`inline-flex items-center gap-1.5 py-[0.3em] px-[0.65em] rounded-full text-[0.625rem] font-mono transition-colors cursor-pointer ${
                        active
                          ? "bg-[#FFFFFF] text-[#1D1D1F] font-semibold shadow-sm"
                          : "text-[#F5F5F7]/80 hover:text-white bg-white/5"
                      }`}
                    >
                      <span
                        aria-hidden="true"
                        className="w-3 h-3 rounded-[3px] border-[1px] border-black/25 shrink-0"
                        style={{ backgroundColor: sw.dot }}
                      />
                      <span>{sw.label}</span>
                    </button>
                  );
                })}
              </div>

              {/* Wall Paint Limewash Shades */}
              <div className="flex flex-wrap items-center gap-1.5 w-[100%]">
                <span className="text-[0.625rem] font-mono uppercase tracking-[0.12em] text-[#A1A1A6] w-[4.2rem] shrink-0">
                  Walls
                </span>
                {WALL_SHADES.map((ws) => {
                  const active = wallShadeId === ws.id;
                  return (
                    <button
                      key={ws.id}
                      type="button"
                      onClick={() => handleSelectWallShade(ws.id)}
                      aria-pressed={active}
                      className={`inline-flex items-center gap-1.5 py-[0.3em] px-[0.65em] rounded-full text-[0.625rem] font-mono transition-colors cursor-pointer ${
                        active
                          ? "bg-[#D4BE98] text-[#111214] font-semibold shadow-sm"
                          : "text-[#F5F5F7]/80 hover:text-white bg-white/5"
                      }`}
                    >
                      <span
                        aria-hidden="true"
                        className="w-3 h-3 rounded-[3px] border-[1px] border-black/25 shrink-0"
                        style={{ backgroundColor: ws.swatch }}
                      />
                      <span>{ws.label.split(" ")[1] || ws.label}</span>
                    </button>
                  );
                })}
              </div>

              {/* Sofa Upholstery */}
              <div className="flex flex-wrap items-center gap-1.5 w-[100%]">
                <span className="text-[0.625rem] font-mono uppercase tracking-[0.12em] text-[#A1A1A6] w-[4.2rem] shrink-0 inline-flex items-center gap-1">
                  <Sofa className="w-3 h-3 text-[#D4BE98]" />
                  <span>Sofa</span>
                </span>
                {SOFA_FABRIC_SWATCHES.map((sw, idx) => {
                  const active = sofaSwatchIdx === idx;
                  return (
                    <button
                      key={sw.id}
                      type="button"
                      onClick={() => handleSelectSofaSwatch(idx)}
                      aria-pressed={active}
                      className={`inline-flex items-center gap-1.5 py-[0.3em] px-[0.65em] rounded-full text-[0.625rem] font-mono transition-colors cursor-pointer ${
                        active
                          ? "bg-[#D4BE98] text-[#111214] font-semibold shadow-sm"
                          : "text-[#F5F5F7]/80 hover:text-white bg-white/5"
                      }`}
                    >
                      <span
                        aria-hidden="true"
                        className="w-3 h-3 rounded-[3px] border-[1px] border-black/25 shrink-0"
                        style={{ backgroundColor: sw.dot }}
                      />
                      <span>{sw.label.split(" ")[0]}</span>
                    </button>
                  );
                })}
              </div>

              {/* Motorized Linen Curtain Shade Slider & Fan Physics */}
              <div className="flex flex-wrap items-center justify-between gap-2 w-[100%] pt-1 border-t-[1px] border-white/10">
                <label className="flex items-center gap-2 text-[0.625rem] font-mono text-[#E8D5B3] flex-1 min-w-[11rem]">
                  <span className="uppercase tracking-[0.1em] text-[#A1A1A6] shrink-0">Curtains</span>
                  <input
                    type="range"
                    min={0}
                    max={100}
                    value={Math.round(curtainClosure * 100)}
                    onChange={(e) => handleCurtainSlider(Number(e.target.value) / 100)}
                    aria-label="Curtain shade closure percentage"
                    className="w-[100%] accent-[#D4BE98] cursor-pointer"
                  />
                  <span className="tabular-nums w-[2.4rem] text-right">{Math.round(curtainClosure * 100)}%</span>
                </label>

                <button
                  type="button"
                  onClick={handleToggleFan}
                  aria-pressed={fanSpinOn}
                  className={`inline-flex items-center gap-1 py-[0.32em] px-[0.75em] rounded-full border-[1px] text-[0.625rem] font-mono cursor-pointer transition-colors ${
                    fanSpinOn
                      ? "bg-[#D4BE98]/20 border-[#D4BE98]/70 text-[#F6F3EC]"
                      : "bg-white/5 border-white/15 text-white/60"
                  }`}
                >
                  <Wind className="w-3 h-3 text-[#D4BE98]" />
                  <span>{fanSpinOn ? "Fans On" : "Fans Off"}</span>
                </button>
              </div>
            </div>
          )}
        </>
      )}

      {/* SOFA FABRIC LIVE TOAST */}
      {sofaToast && mode === "walk" && (
        <div className="pointer-events-none absolute bottom-20 left-1/2 -translate-x-1/2 z-30 px-3.5 py-1.5 rounded-full bg-[#0B0B0D]/90 border-[1px] border-[#D4BE98]/60 text-[0.6875rem] font-mono text-[#E8D5B3] shadow-lg whitespace-nowrap">
          Sofa Fabric · {sofaToast}
        </div>
      )}

      {/* FLOORPLAN FLOATING WALK CALLOUT */}
      {mode === "floorplan" && sceneReady && !liveHomeMode && (
        <div className="pointer-events-none hidden xl:flex items-center gap-2 absolute top-[194px] left-1/2 -translate-x-1/2 z-20 px-3.5 py-1.5 rounded-full bg-[#0B0B0D]/90 border-[1px] border-white/15 shadow-xl whitespace-nowrap">
          <span className="text-[0.6875rem] font-mono text-white/85">
            Hover room to inspect · Click any room to walk inside
          </span>
        </div>
      )}

      {/* WALK MODE IN-ENGINE HUD OVERLAYS (TOP ROOM BADGE + CAD MINIMAP + JOYSTICK) */}
      {mode === "walk" && (
        <>
          {!liveHomeMode && (
            <>
              {/* Live Room + Floor Height Status Pill */}
              <div className="pointer-events-none absolute top-3 left-3 lg:top-[168px] lg:left-1/2 lg:-translate-x-1/2 z-20 flex items-center gap-2 px-3 py-1.5 rounded-full bg-[#0B0B0D]/90 border-[1px] border-white/15 shadow-xl max-w-[58%] lg:max-w-none">
                <Compass className="w-3.5 h-3.5 text-[#D4B483] shrink-0" />
                <span className="text-[0.6875rem] sm:text-xs font-semibold text-white truncate">
                  {walkRoomTitle} · Floor {selectedFloor}
                </span>
                <span className="text-[0.625rem] sm:text-[0.6875rem] font-mono text-[#D4B483] shrink-0">{walkRoomDims}</span>
              </div>

              {/* Wall Collision Toast */}
              {wallToast && (
                <div className="pointer-events-none absolute top-14 lg:top-[210px] left-1/2 -translate-x-1/2 z-30 px-3 py-1 rounded-full bg-[#0B0B0D]/90 border-[1px] border-[#D4B483]/60 text-[0.6875rem] font-mono text-[#E8D5B3] shadow-lg whitespace-nowrap">
                  SOLID PARTITION · USE DOORWAY
                </div>
              )}

              {/* Top-Right Live CAD Minimap (clears desktop Floor L1..L6 rail at lg:right-24) */}
              <div className="pointer-events-none absolute top-3 right-3 lg:top-[168px] lg:right-24 z-20 w-[5.75rem] sm:w-[7.25rem] lg:w-[8.25rem] rounded-[14px] border-[1px] border-white/15 bg-[#0B0B0D]/90 p-1.5 sm:p-2 shadow-2xl">
                <svg viewBox={minimapPaths.viewBox} className="w-[100%] h-auto block">
                  <path
                    d={minimapPaths.d}
                    fill="none"
                    stroke="rgba(246,243,236,0.55)"
                    strokeWidth="0.32"
                  />
                  <g
                    transform={`translate(${playerMini.x.toFixed(2)}, ${playerMini.z.toFixed(2)}) rotate(${(-playerMini.yaw * 180 / Math.PI).toFixed(1)})`}
                  >
                    <path d="M0,0 L-1.8,-3.8 A4.2,4.2 0 0,1 1.8,-3.8 Z" fill="rgba(212,180,131,0.38)" />
                    <circle r="0.65" fill="#D4B483" stroke="#111214" strokeWidth="0.22" />
                  </g>
                </svg>
              </div>
            </>
          )}

          {/* Quick Teleport Bar + Workable Faucet Water Toggle + Return to 3D Floorplan */}
          {!liveHomeMode && (
          <div className="pointer-events-auto hidden md:flex items-center gap-1.5 absolute top-[206px] left-8 z-20">
            <button
              type="button"
              onClick={() => onModeChange?.("floorplan")}
              className="py-[0.42em] px-[0.95em] rounded-full bg-[#0B0B0D]/90 border-[1px] border-white/20 hover:border-[#D4B483] text-[0.6875rem] font-mono text-white inline-flex items-center gap-1.5 cursor-pointer shadow-lg"
            >
              <RotateCcw className="w-3.5 h-3.5 text-[#D4B483]" />
              <span>Lift to 3D Floorplan</span>
            </button>
            <button
              type="button"
              onClick={() => teleportWalkRef.current(activeBlockUnits[0]?.id || "Unit A", "__corridor", true)}
              className="py-[0.42em] px-[0.85em] rounded-full bg-[#0B0B0D]/90 border-[1px] border-white/20 hover:border-[#D4B483] text-[0.6875rem] font-mono text-[#D4BE98] inline-flex items-center gap-1 cursor-pointer shadow-lg"
            >
              <Compass className="w-3.5 h-3.5" />
              <span>Walk Corridor</span>
            </button>
            {(activeWalkRoomKind === "kitchen" || activeWalkRoomKind === "bath" || activeWalkFaucetRoom) && (
              <button
                type="button"
                onClick={handleToggleTapWater}
                aria-pressed={tapWaterOn}
                className={`py-[0.42em] px-[0.9em] rounded-full border-[1px] text-[0.6875rem] font-mono inline-flex items-center gap-1.5 cursor-pointer shadow-lg transition-colors ${
                  tapWaterOn
                    ? "bg-[#38BDF8] border-[#7DD3FC] text-[#082F49] font-bold"
                    : "bg-[#0B0B0D]/90 border-white/20 text-[#BAE6FD] hover:border-[#38BDF8]"
                }`}
              >
                <Droplets className="w-3.5 h-3.5" />
                <span>{tapWaterOn ? "Tap Flowing · Turn Off" : "Check Tap Water"}</span>
              </button>
            )}
          </div>
          )}

          {/* Mobile Quick Actions (hidden cleanly while bottom Style drawer is expanded on phone) */}
          {!studioDrawerOpen && (
          <div className="pointer-events-auto flex md:hidden items-center gap-1.5 absolute bottom-3 right-3 z-20">
            {activeWalkRoomKind === "living" && (
              <button
                type="button"
                onClick={() => handleSelectSofaSwatch((sofaSwatchIdx + 1) % SOFA_FABRIC_SWATCHES.length)}
                className="py-[0.45em] px-[0.75em] rounded-full bg-[#0B0B0D]/90 border-[1px] border-[#D4BE98]/50 text-[0.6875rem] font-mono text-[#E8D5B3] inline-flex items-center gap-1 cursor-pointer shadow-lg"
              >
                <Sofa className="w-3.5 h-3.5 text-[#D4BE98]" />
                <span>{SOFA_FABRIC_SWATCHES[sofaSwatchIdx].label.split(" ")[0]}</span>
              </button>
            )}
            {(activeWalkRoomKind === "kitchen" || activeWalkRoomKind === "bath" || activeWalkFaucetRoom) && (
              <button
                type="button"
                onClick={handleToggleTapWater}
                aria-pressed={tapWaterOn}
                className={`py-[0.45em] px-[0.8em] rounded-full border-[1px] text-[0.6875rem] font-mono inline-flex items-center gap-1 cursor-pointer shadow-lg ${
                  tapWaterOn
                    ? "bg-[#38BDF8] border-[#7DD3FC] text-[#082F49] font-bold"
                    : "bg-[#0B0B0D]/90 border-white/20 text-[#BAE6FD]"
                }`}
              >
                <Droplets className="w-3.5 h-3.5" />
                <span>{tapWaterOn ? "Tap On" : "Tap"}</span>
              </button>
            )}
            <button
              type="button"
              onClick={() => teleportWalkRef.current(activeBlockUnits[0]?.id || "Unit A", "__corridor", true)}
              className="py-[0.45em] px-[0.85em] rounded-full bg-[#0B0B0D]/90 border-[1px] border-white/20 text-[0.6875rem] font-mono text-[#D4BE98] inline-flex items-center gap-1 cursor-pointer shadow-lg"
            >
              <Compass className="w-3.5 h-3.5" />
              <span>Corridor</span>
            </button>
            <button
              type="button"
              onClick={() => onModeChange?.("floorplan")}
              className="py-[0.45em] px-[0.85em] rounded-full bg-[#0B0B0D]/90 border-[1px] border-white/20 text-[0.6875rem] font-mono text-white inline-flex items-center gap-1 cursor-pointer shadow-lg"
            >
              <RotateCcw className="w-3.5 h-3.5 text-[#D4B483]" />
              <span>Plan</span>
            </button>
          </div>
          )}

          {/* Touch & Phone Virtual Analog Joystick (hidden cleanly while Style drawer is open on phone) */}
          {!studioDrawerOpen && (
          <div
            id="unified-walk-joy"
            className={`${isTouchViewport ? "flex" : "flex md:hidden"} absolute left-3 bottom-3 lg:left-8 lg:bottom-8 z-30 flex-col items-center touch-none select-none`}
          >
            <div
              ref={joystickBaseRef}
              onPointerDown={(e) => {
                e.stopPropagation();
                handleJoystickPointer("down", e);
              }}
              onPointerMove={(e) => {
                if (e.buttons > 0) {
                  e.stopPropagation();
                  handleJoystickPointer("move", e);
                }
              }}
              onPointerUp={(e) => {
                e.stopPropagation();
                handleJoystickPointer("up", e);
              }}
              onPointerCancel={(e) => {
                e.stopPropagation();
                handleJoystickPointer("up", e);
              }}
              className="w-[88px] h-[88px] sm:w-[96px] sm:h-[96px] rounded-full border-[1px] border-white/30 bg-[#111214]/85 shadow-[0_8px_24px_rgba(0,0,0,0.45)] flex items-center justify-center relative touch-none"
            >
              <div
                ref={joystickKnobRef}
                className="w-[36px] h-[36px] sm:w-[40px] sm:h-[40px] rounded-full bg-gradient-to-br from-[#E8CFA5] to-[#B59461] border-[1px] border-white/60 shadow-lg pointer-events-none"
              />
            </div>
            <span className="mt-1 text-[0.5625rem] font-mono tracking-wider text-white/85 drop-shadow">
              WALK · {isTouchViewport ? "DRAG" : "WASD"}
            </span>
          </div>
          )}
        </>
      )}
    </div>
  );
}
