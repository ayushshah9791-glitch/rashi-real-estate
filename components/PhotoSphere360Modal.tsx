"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import * as THREE from "three";
import {
  ArrowLeft,
  Camera,
  Compass,
  Maximize2,
  Minimize2,
  Moon,
  Sun,
  X,
} from "lucide-react";
import type { RoomKind, RoomSpec3D, UnitSpec3D } from "@/lib/shreeTower3DData";
import ArchitecturalSkeleton from "@/components/ui/ArchitecturalSkeleton";

export type SphereSpecialSpace = "room" | "courtyard" | "rooftop";

interface PhotoSphere360ModalProps {
  isOpen: boolean;
  activeUnit: UnitSpec3D;
  activeRoom: RoomSpec3D;
  activeFloor: number;
  spaceMode?: SphereSpecialSpace;
  initialEveningTone?: boolean;
  onClose: () => void;
  onSelectRoom: (roomId: string) => void;
  onSwitchSpace?: (space: SphereSpecialSpace) => void;
  onEnquire: (label: string) => void;
}

const KIND_TO_PANO: Record<RoomKind, string> = {
  living: "/assets/pano/pano-living.webp",
  dining: "/assets/pano/pano-dining.webp",
  puja: "/assets/pano/pano-puja.webp",
  kitchen: "/assets/pano/pano-kitchen.webp",
  bedroom: "/assets/pano/pano-master.webp",
  bath: "/assets/pano/pano-bath.webp",
  balcony: "/assets/pano/pano-balcony.webp",
};

export function resolveRoomPanoSrc(room: RoomSpec3D, spaceMode: SphereSpecialSpace = "room"): string {
  if (spaceMode === "courtyard") return "/assets/pano/pano-courtyard.webp";
  if (spaceMode === "rooftop") return "/assets/pano/pano-rooftop.webp";
  if (room.id === "bed2" || room.id === "bed3") return "/assets/pano/pano-bedroom2.webp";
  if (room.id === "bath-common") return "/assets/pano/pano-toilet.webp";
  return KIND_TO_PANO[room.kind] || "/assets/pano/pano-living.webp";
}

interface HotspotItem {
  id: string;
  label: string;
  sub: string;
  lonDeg: number;
  latDeg: number;
  action: () => void;
}

export default function PhotoSphere360Modal({
  isOpen,
  activeUnit,
  activeRoom,
  activeFloor,
  spaceMode = "room",
  initialEveningTone = true,
  onClose,
  onSelectRoom,
  onSwitchSpace,
  onEnquire,
}: PhotoSphere360ModalProps) {
  const mountRef = useRef<HTMLDivElement>(null);
  const yawSpanRef = useRef<HTMLSpanElement>(null);
  const compassNeedleRef = useRef<SVGLineElement>(null);
  const hotspotBtnRefs = useRef<Record<string, HTMLButtonElement | null>>({});

  const [mounted, setMounted] = useState(false);
  const [fovDeg, setFovDeg] = useState(68);
  const [eveningTone, setEveningTone] = useState(initialEveningTone);
  const [showOriginalRef, setShowOriginalRef] = useState(false);
  const [texLoading, setTexLoading] = useState(true);

  const engineRefs = useRef<{
    renderer: THREE.WebGLRenderer;
    mat: THREE.ShaderMaterial;
    texLoader: THREE.TextureLoader;
    texCache: Map<string, THREE.Texture>;
  } | null>(null);

  const panoSrc = useMemo(() => resolveRoomPanoSrc(activeRoom, spaceMode), [activeRoom, spaceMode]);

  const titleLabel =
    spaceMode === "courtyard"
      ? "Level-1 Podium Courtyard & Gazebo"
      : spaceMode === "rooftop"
      ? "Floor 6+ Rooftop Terrace Garden"
      : `${activeUnit.block} · Floor ${activeFloor} · ${activeUnit.id} · ${activeRoom.name}`;

  const hotspots = useMemo<HotspotItem[]>(() => {
    if (spaceMode !== "room") {
      return [
        {
          id: "hs-unit",
          label: `Inspect ${activeUnit.id} Living Hall`,
          sub: activeUnit.rooms[0]?.dimensionsM || "360° Walkthrough",
          lonDeg: 28,
          latDeg: -6,
          action: () => {
            onSwitchSpace?.("room");
            onSelectRoom(activeUnit.rooms[0]?.id || "living");
          },
        },
        {
          id: "hs-toggle-ext",
          label: spaceMode === "courtyard" ? "Ascend to Rooftop Turf" : "Visit Podium Courtyard",
          sub: spaceMode === "courtyard" ? "Floor 6+ Walkways" : "Gazebo & Badminton Court",
          lonDeg: -46,
          latDeg: spaceMode === "courtyard" ? 10 : -14,
          action: () =>
            onSwitchSpace?.(spaceMode === "courtyard" ? "rooftop" : "courtyard"),
        },
      ];
    }

    const neighbors = activeUnit.rooms
      .filter((r) => r.id !== activeRoom.id)
      .slice(0, 3);
    const angles = [-42, 46, 138];
    return neighbors.map((rm, idx) => ({
      id: `hs-${rm.id}`,
      label: rm.shortLabel,
      sub: rm.dimensionsM,
      lonDeg: angles[idx % angles.length],
      latDeg: rm.kind === "balcony" ? 4 : -8,
      action: () => onSelectRoom(rm.id),
    }));
  }, [activeRoom.id, activeUnit, onSelectRoom, onSwitchSpace, spaceMode]);

  const hotspotsRef = useRef(hotspots);
  hotspotsRef.current = hotspots;

  useEffect(() => {
    setMounted(true);
  }, []);

  useEffect(() => {
    if (isOpen) {
      setEveningTone(initialEveningTone);
    }
  }, [isOpen, initialEveningTone]);

  // Lock background scroll cleanly while 360° modal is open (prevents page scroll stealing touch pan)
  useEffect(() => {
    if (!isOpen) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener("keydown", onKey);
    };
  }, [isOpen, onClose]);

  const stateRef = useRef({
    lon: 0,
    lat: -3,
    targetLon: 0,
    targetLat: -3,
    velLon: 0,
    velLat: 0,
    fov: 68,
    targetFov: 68,
    lastInteractMs: 0,
    walkMix: 1,
    walking: false,
    walkTargetLon: 0,
    evening: initialEveningTone,
    dirty: true,
  });

  useEffect(() => {
    stateRef.current.evening = eveningTone;
    stateRef.current.dirty = true;
  }, [eveningTone]);

  // 1. Persistent Three.js Panorama Engine (NO WebGL context destroy when switching rooms!)
  useEffect(() => {
    if (!isOpen || !mounted || showOriginalRef) return;
    const container = mountRef.current;
    if (!container) return;

    const width = container.clientWidth || window.innerWidth;
    const height = container.clientHeight || window.innerHeight;
    const isPhone = window.innerWidth < 768;

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({
        antialias: !isPhone,
        powerPreference: "high-performance",
        preserveDrawingBuffer: true,
      });
    } catch {
      return;
    }

    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, isPhone ? 1.2 : 1.5));
    renderer.setSize(width, height);
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.02;

    const domEl = renderer.domElement;
    // CRITICAL for mobile: disable native browser pan/scroll on the 360° canvas so touches rotate 360° freely!
    domEl.style.touchAction = "none";
    domEl.style.display = "block";
    domEl.style.width = "100%";
    domEl.style.height = "100%";

    container.innerHTML = "";
    container.appendChild(domEl);

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(68, width / height, 0.1, 1100);

    const geo = new THREE.SphereGeometry(500, isPhone ? 36 : 48, isPhone ? 24 : 32);
    geo.scale(-1, 1, 1);

    const mat = new THREE.ShaderMaterial({
      uniforms: {
        uTexA: { value: null },
        uTexB: { value: null },
        uMix: { value: 1 },
        uWalkZoom: { value: 0 },
        uTint: { value: new THREE.Color(0xffffff) },
      },
      vertexShader: `
        varying vec2 vUv;
        void main() {
          vUv = uv;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }
      `,
      fragmentShader: `
        uniform sampler2D uTexA;
        uniform sampler2D uTexB;
        uniform float uMix;
        uniform float uWalkZoom;
        uniform vec3 uTint;
        varying vec2 vUv;
        void main() {
          vec2 center = vec2(0.5, 0.5);
          vec2 uvA = mix(vUv, center, uWalkZoom * 0.14);
          vec2 uvB = mix(vUv, center, (1.0 - uMix) * -0.06);
          vec4 cA = texture2D(uTexA, uvA);
          vec4 cB = texture2D(uTexB, uvB);
          vec3 col = mix(cA.rgb, cB.rgb, smoothstep(0.15, 0.85, uMix)) * uTint;
          gl_FragColor = vec4(col, 1.0);
        }
      `,
    });
    const sphereMesh = new THREE.Mesh(geo, mat);
    scene.add(sphereMesh);

    const texLoader = new THREE.TextureLoader();
    const texCache = new Map<string, THREE.Texture>();
    engineRefs.current = { renderer, mat, texLoader, texCache };

    // Unified Single-Finger Touch + Mouse Drag + Weighted Flick Inertia + Pinch-Zoom (Pseudocode 12)
    let activePointerId: number | null = null;
    let isDragging = false;
    let startX = 0;
    let startY = 0;
    let prevMoveX = 0;
    let prevMoveY = 0;
    let prevMoveT = 0;
    let startLon = 0;
    let startLat = 0;
    let dragSens = 0.24;

    let pinchStartDist = 0;
    let pinchStartFov = 68;

    const onPointerDown = (e: PointerEvent) => {
      if (activePointerId !== null && e.pointerType === "touch") return;
      activePointerId = e.pointerId;
      isDragging = true;
      startX = e.clientX;
      startY = e.clientY;
      prevMoveX = e.clientX;
      prevMoveY = e.clientY;
      prevMoveT = performance.now();
      startLon = stateRef.current.targetLon;
      startLat = stateRef.current.targetLat;
      stateRef.current.velLon = 0;
      stateRef.current.velLat = 0;
      stateRef.current.lastInteractMs = performance.now();
      dragSens = e.pointerType === "touch" ? 0.36 : 0.24;
      try {
        domEl.setPointerCapture?.(e.pointerId);
      } catch {
        // Ignore if unsupported
      }
    };

    const onPointerMove = (e: PointerEvent) => {
      if (!isDragging || (activePointerId !== null && e.pointerId !== activePointerId)) return;
      const now = performance.now();
      const dtMove = Math.max(8, now - prevMoveT);
      stateRef.current.targetLon = (startX - e.clientX) * dragSens + startLon;
      stateRef.current.targetLat = Math.max(
        -52,
        Math.min(52, (e.clientY - startY) * (dragSens * 0.85) + startLat)
      );
      stateRef.current.velLon = ((prevMoveX - e.clientX) * dragSens) / (dtMove / 16.6);
      stateRef.current.velLat = ((e.clientY - prevMoveY) * dragSens * 0.7) / (dtMove / 16.6);
      prevMoveX = e.clientX;
      prevMoveY = e.clientY;
      prevMoveT = now;
      stateRef.current.lastInteractMs = now;
      stateRef.current.dirty = true;
    };

    const endDrag = (e: PointerEvent) => {
      if (activePointerId !== null && e.pointerId !== activePointerId) return;
      isDragging = false;
      activePointerId = null;
      // Pause > 80ms before release cancels glide cleanly (Pseudocode 12)
      if (performance.now() - prevMoveT > 80) {
        stateRef.current.velLon = 0;
        stateRef.current.velLat = 0;
      }
      stateRef.current.dirty = true;
      try {
        domEl.releasePointerCapture?.(e.pointerId);
      } catch {
        // Safe ignore
      }
    };

    const onTouchStart = (e: TouchEvent) => {
      if (e.touches.length === 2) {
        isDragging = false;
        const dx = e.touches[0].clientX - e.touches[1].clientX;
        const dy = e.touches[0].clientY - e.touches[1].clientY;
        pinchStartDist = Math.hypot(dx, dy);
        pinchStartFov = stateRef.current.targetFov;
      }
    };

    const onTouchMove = (e: TouchEvent) => {
      if (e.touches.length === 2 && pinchStartDist > 10) {
        e.preventDefault();
        const dx = e.touches[0].clientX - e.touches[1].clientX;
        const dy = e.touches[0].clientY - e.touches[1].clientY;
        const dist = Math.hypot(dx, dy);
        const delta = (pinchStartDist - dist) * 0.12;
        stateRef.current.targetFov = Math.max(42, Math.min(86, pinchStartFov + delta));
        setFovDeg(Math.round(stateRef.current.targetFov));
        stateRef.current.dirty = true;
      }
    };

    const onWheel = (e: WheelEvent) => {
      e.preventDefault();
      stateRef.current.targetFov = Math.max(
        42,
        Math.min(86, stateRef.current.targetFov + e.deltaY * 0.04)
      );
      setFovDeg(Math.round(stateRef.current.targetFov));
      stateRef.current.dirty = true;
    };

    domEl.addEventListener("pointerdown", onPointerDown);
    domEl.addEventListener("pointermove", onPointerMove);
    domEl.addEventListener("pointerup", endDrag);
    domEl.addEventListener("pointercancel", endDrag);
    domEl.addEventListener("touchstart", onTouchStart, { passive: true });
    domEl.addEventListener("touchmove", onTouchMove, { passive: false });
    domEl.addEventListener("wheel", onWheel, { passive: false });

    const onResize = () => {
      if (!container) return;
      const w = container.clientWidth || window.innerWidth;
      const h = container.clientHeight || window.innerHeight;
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
      stateRef.current.dirty = true;
    };
    const ro = new ResizeObserver(onResize);
    ro.observe(container);

    let rafId = 0;
    const lookTarget = new THREE.Vector3();
    const projVec = new THREE.Vector3();
    const camDir = new THREE.Vector3();
    const ptDir = new THREE.Vector3();
    let lastYawText = -999;

    const renderLoop = () => {
      rafId = requestAnimationFrame(renderLoop);
      if (document.hidden) return;
      const st = stateRef.current;
      const now = performance.now();

      // Apply weighted flick inertia when released (Pseudocode 12)
      if (!isDragging && (Math.abs(st.velLon) > 0.01 || Math.abs(st.velLat) > 0.01)) {
        st.targetLon += st.velLon;
        st.targetLat = Math.max(-52, Math.min(52, st.targetLat + st.velLat));
        st.velLon *= 0.91;
        st.velLat *= 0.91;
        st.dirty = true;
      } else if (!isDragging && !st.walking && st.lastInteractMs > 0 && now - st.lastInteractMs > 3200) {
        // Gentle idle showroom drift after pause (canceled immediately on pointer/touch grab)
        st.targetLon += 0.032;
        st.dirty = true;
      }

      // Spatial Walk Crossfade Animation between Rooms (Pseudocode 13)
      if (st.walking) {
        st.walkMix = Math.min(1, st.walkMix + 0.045);
        mat.uniforms.uMix.value = st.walkMix;
        mat.uniforms.uWalkZoom.value = Math.sin(st.walkMix * Math.PI);
        // Turn gently toward new room's entry heading via shortest angle
        const diffYaw = ((st.walkTargetLon - st.targetLon + 540) % 360) - 180;
        st.targetLon += diffYaw * 0.14;
        st.dirty = true;
        if (st.walkMix >= 1) {
          st.walking = false;
          mat.uniforms.uWalkZoom.value = 0;
          mat.uniforms.uTexA.value = mat.uniforms.uTexB.value;
        }
      }

      const dLon = st.targetLon - st.lon;
      const dLat = st.targetLat - st.lat;
      const dFov = st.targetFov - st.fov;

      if (
        Math.abs(dLon) > 0.025 ||
        Math.abs(dLat) > 0.025 ||
        Math.abs(dFov) > 0.025 ||
        st.dirty
      ) {
        st.lon += dLon * 0.16;
        st.lat += dLat * 0.16;
        st.fov += dFov * 0.16;
        st.dirty = false;

        if (Math.abs(camera.fov - st.fov) > 0.05) {
          camera.fov = st.fov;
          camera.updateProjectionMatrix();
        }

        const phi = THREE.MathUtils.degToRad(90 - st.lat);
        const theta = THREE.MathUtils.degToRad(st.lon);
        lookTarget.set(
          500 * Math.sin(phi) * Math.cos(theta),
          500 * Math.cos(phi),
          500 * Math.sin(phi) * Math.sin(theta)
        );
        camera.lookAt(lookTarget);

        renderer.toneMappingExposure = st.evening ? 0.8 : 1.04;
        (mat.uniforms.uTint.value as THREE.Color).setHex(st.evening ? 0xe8d9c5 : 0xffffff);

        renderer.render(scene, camera);

        // Zero-React-Re-render DOM updates for Yaw Compass & Needle & Hotspot Pills
        const normYaw = ((Math.round(st.lon) % 360) + 360) % 360;
        if (yawSpanRef.current && normYaw !== lastYawText) {
          lastYawText = normYaw;
          yawSpanRef.current.textContent = `${normYaw}°`;
          compassNeedleRef.current?.setAttribute("transform", `rotate(${normYaw} 14 14)`);
        }

        const cw = container.clientWidth || window.innerWidth;
        const ch = container.clientHeight || window.innerHeight;
        camDir.copy(lookTarget).normalize();
        const padX = cw < 640 ? 64 : 120;
        const padRight = cw < 640 ? cw - 64 : cw - 140;

        hotspotsRef.current.forEach((hs) => {
          const btn = hotspotBtnRefs.current[hs.id];
          if (!btn) return;
          const hPhi = THREE.MathUtils.degToRad(90 - hs.latDeg);
          const hTheta = THREE.MathUtils.degToRad(hs.lonDeg);
          projVec.set(
            420 * Math.sin(hPhi) * Math.cos(hTheta),
            420 * Math.cos(hPhi),
            420 * Math.sin(hPhi) * Math.sin(hTheta)
          );
          ptDir.copy(projVec).normalize();
          const inFront = camDir.dot(ptDir) > 0.15;
          projVec.project(camera);
          const visible = inFront && projVec.z < 1;

          if (!visible) {
            btn.style.opacity = "0";
            btn.style.pointerEvents = "none";
          } else {
            const px = Math.max(padX, Math.min(padRight, (projVec.x * 0.5 + 0.5) * cw));
            const py = Math.max(82, Math.min(ch - 120, (-projVec.y * 0.5 + 0.5) * ch));
            btn.style.transform = `translate3d(${px.toFixed(1)}px, ${py.toFixed(1)}px, 0) translate(-50%, -50%)`;
            btn.style.opacity = "1";
            btn.style.pointerEvents = "auto";
          }
        });
      }
    };
    renderLoop();

    return () => {
      cancelAnimationFrame(rafId);
      ro.disconnect();
      domEl.removeEventListener("pointerdown", onPointerDown);
      domEl.removeEventListener("pointermove", onPointerMove);
      domEl.removeEventListener("pointerup", endDrag);
      domEl.removeEventListener("pointercancel", endDrag);
      domEl.removeEventListener("touchstart", onTouchStart);
      domEl.removeEventListener("touchmove", onTouchMove);
      domEl.removeEventListener("wheel", onWheel);
      geo.dispose();
      mat.dispose();
      texCache.forEach((t) => t.dispose());
      texCache.clear();
      renderer.dispose();
      engineRefs.current = null;
    };
  }, [isOpen, mounted, showOriginalRef]);

  // 2. Smooth GPU Walk-Crossfade Swap on Room Change (Pseudocode 13)
  useEffect(() => {
    if (!isOpen || !mounted || showOriginalRef) return;
    const eng = engineRefs.current;
    if (!eng) return;

    const entryLon = ((activeRoom.entryYawRad || 0) * 180) / Math.PI;
    const applyTexture = (tex: THREE.Texture) => {
      const currentB = eng.mat.uniforms.uTexB.value as THREE.Texture | null;
      if (!currentB) {
        eng.mat.uniforms.uTexA.value = tex;
        eng.mat.uniforms.uTexB.value = tex;
        eng.mat.uniforms.uMix.value = 1;
        stateRef.current.lon = entryLon;
        stateRef.current.targetLon = entryLon;
        stateRef.current.lat = -3;
        stateRef.current.targetLat = -3;
      } else {
        eng.mat.uniforms.uTexA.value = currentB;
        eng.mat.uniforms.uTexB.value = tex;
        eng.mat.uniforms.uMix.value = 0;
        stateRef.current.walkMix = 0;
        stateRef.current.walkTargetLon = entryLon;
        stateRef.current.walking = true;
      }
      stateRef.current.lastInteractMs = performance.now();
      stateRef.current.dirty = true;
      setTexLoading(false);
    };

    const cached = eng.texCache.get(panoSrc);
    if (cached) {
      applyTexture(cached);
      return;
    }

    let cancelled = false;
    setTexLoading(true);
    eng.texLoader.load(
      panoSrc,
      (tex) => {
        if (cancelled) {
          tex.dispose();
          return;
        }
        tex.colorSpace = THREE.SRGBColorSpace;
        tex.anisotropy = Math.min(4, eng.renderer.capabilities.getMaxAnisotropy());
        tex.minFilter = THREE.LinearMipmapLinearFilter;
        tex.generateMipmaps = true;
        eng.texCache.set(panoSrc, tex);
        applyTexture(tex);
      },
      undefined,
      () => {
        if (!cancelled) setTexLoading(false);
      }
    );

    return () => {
      cancelled = true;
    };
  }, [isOpen, mounted, showOriginalRef, panoSrc, activeRoom.entryYawRad]);

  if (!isOpen || !mounted) return null;

  return createPortal(
    <div
      role="dialog"
      aria-modal="true"
      aria-label={`360° Photorealistic View — ${titleLabel}`}
      className="fixed inset-0 z-[150] w-[100vw] h-[100dvh] bg-[#0E231D] text-[#FFFFFF] select-none overflow-hidden"
    >
      {/* Panorama Sphere Mount OR Original Project Photo */}
      {showOriginalRef && activeRoom.referencePhotoSrc ? (
        <div className="relative w-[100%] h-[100%] flex items-center justify-center bg-[#0E231D] p-4 sm:p-12">
          <img
            src={activeRoom.referencePhotoSrc}
            alt={`${activeRoom.name} Official Brochure Render`}
            loading="lazy"
            decoding="async"
            className="max-w-[92%] max-h-[82%] object-contain rounded-2xl border-[1px] border-white/20 shadow-2xl"
          />
        </div>
      ) : (
        <div
          ref={mountRef}
          className="w-[100%] h-[100%] cursor-grab active:cursor-grabbing"
          style={{ touchAction: "none" }}
        />
      )}

      {/* Zero-React-Re-render GPU-Positioned Hotspot Pills */}
      {!showOriginalRef &&
        hotspots.map((hs) => (
          <button
            key={hs.id}
            ref={(el) => {
              hotspotBtnRefs.current[hs.id] = el;
            }}
            onClick={hs.action}
            style={{
              left: 0,
              top: 0,
              opacity: 0,
              pointerEvents: "none",
              willChange: "transform, opacity",
            }}
            className="fixed z-20 flex items-center gap-2 whitespace-nowrap py-[0.45em] px-[0.9em] rounded-full bg-[#111214]/90 backdrop-blur-md hover:bg-[#D4B483] text-white hover:text-[#1F190E] border-[1px] border-[#D4B483]/65 shadow-xl transition-colors cursor-pointer"
          >
            <Compass className="w-3.5 h-3.5 text-[#D4B483] shrink-0" />
            <span className="text-xs font-medium whitespace-nowrap">{hs.label}</span>
            <span className="text-[0.6875rem] font-mono opacity-80 hidden sm:inline whitespace-nowrap">
              {hs.sub}
            </span>
          </button>
        ))}

      <ArchitecturalSkeleton
        busy={texLoading && !showOriginalRef}
        statusMessage={`Loading ${titleLabel} 360 degree photograph.`}
        variant="panorama"
      />

      {/* Top Navigation HUD (Zero Backdrop Blur for Locked 60 FPS Touch Swipe) */}
      <div className="pointer-events-none fixed top-3 sm:top-4 left-3 sm:left-4 right-3 sm:right-4 z-30 flex flex-wrap items-center justify-between gap-2 sm:gap-3">
        <div className="pointer-events-auto flex items-center gap-2">
          <button
            onClick={onClose}
            className="py-[0.5em] px-[1em] sm:px-[1.15em] rounded-full bg-[#D4B483] text-[#1F190E] font-semibold text-xs flex items-center gap-1.5 shadow-xl cursor-pointer hover:brightness-105"
          >
            <ArrowLeft className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
            <span className="sm:hidden">Back 3D</span>
            <span className="hidden sm:inline">Back to {activeUnit.block} 3D Plan</span>
          </button>

          <div className="hidden md:flex items-center gap-2.5 px-3.5 py-1.5 rounded-full bg-[#111214]/90 border-[1px] border-white/20 shadow-lg backdrop-blur-xl">
            <svg viewBox="0 0 28 28" className="w-6 h-6 shrink-0" aria-hidden="true">
              <circle cx="14" cy="14" r="12" fill="none" stroke="rgba(255,255,255,0.22)" strokeWidth="1" />
              <line
                ref={compassNeedleRef}
                x1="14"
                y1="14"
                x2="14"
                y2="4"
                stroke="#D4B483"
                strokeWidth="2"
                strokeLinecap="round"
              />
              <circle cx="14" cy="14" r="2" fill="#D4B483" />
            </svg>
            <div className="leading-none">
              <div className="flex items-baseline gap-1">
                <span ref={yawSpanRef} className="font-mono text-xs font-bold text-[#D4B483]">
                  0°
                </span>
                <span className="font-mono text-[9px] text-white/55">OF 360°</span>
              </div>
              <span className="text-[11px] text-white/90 font-medium block mt-0.5">{titleLabel}</span>
            </div>
            {spaceMode === "room" && (
              <span className="text-[0.6875rem] font-mono text-white/60 pl-1">
                {activeRoom.dimensionsM}
              </span>
            )}
          </div>
        </div>

        <div className="pointer-events-auto flex items-center gap-1.5 sm:gap-2">
          {activeRoom.referencePhotoSrc && spaceMode === "room" && (
            <button
              onClick={() => setShowOriginalRef((v) => !v)}
              className={`py-[0.45em] px-[0.85em] rounded-full border-[1px] text-[0.6875rem] sm:text-xs font-mono flex items-center gap-1.5 cursor-pointer transition-colors ${
                showOriginalRef
                  ? "bg-white text-[#111214] border-white font-bold"
                  : "bg-[#111214]/90 text-white border-white/25 hover:border-[#D4BE98]"
              }`}
            >
              <Camera className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">
                {showOriginalRef ? "360° Photo" : "Official Brochure Render"}
              </span>
              <span className="sm:hidden">{showOriginalRef ? "360°" : "Photo"}</span>
            </button>
          )}

          {!showOriginalRef && (
            <button
              onClick={() => setEveningTone((v) => !v)}
              className="py-[0.45em] px-[0.85em] rounded-full border-[1px] border-white/25 bg-[#111214]/90 text-[0.6875rem] sm:text-xs font-mono text-white hover:border-[#D4BE98] flex items-center gap-1.5 cursor-pointer"
            >
              {eveningTone ? (
                <Moon className="w-3.5 h-3.5 text-[#D4B483]" />
              ) : (
                <Sun className="w-3.5 h-3.5 text-[#D4B483]" />
              )}
              <span className="hidden sm:inline">
                {eveningTone ? "Evening Warmth" : "Bright Day"}
              </span>
            </button>
          )}

          {!showOriginalRef && (
            <div className="hidden sm:flex items-center gap-1 bg-[#111214]/90 border-[1px] border-white/25 rounded-full p-1">
              <button
                aria-label="Zoom In"
                onClick={() => {
                  stateRef.current.targetFov = Math.max(42, stateRef.current.targetFov - 8);
                  setFovDeg(Math.round(stateRef.current.targetFov));
                  stateRef.current.dirty = true;
                }}
                className="p-1.5 rounded-full hover:bg-white/10 text-white cursor-pointer"
              >
                <Maximize2 className="w-3.5 h-3.5" />
              </button>
              <span className="text-[0.6875rem] font-mono px-1 text-[#D4B483]">{fovDeg}°</span>
              <button
                aria-label="Zoom Out"
                onClick={() => {
                  stateRef.current.targetFov = Math.min(86, stateRef.current.targetFov + 8);
                  setFovDeg(Math.round(stateRef.current.targetFov));
                  stateRef.current.dirty = true;
                }}
                className="p-1.5 rounded-full hover:bg-white/10 text-white cursor-pointer"
              >
                <Minimize2 className="w-3.5 h-3.5" />
              </button>
            </div>
          )}

          <button
            onClick={onClose}
            aria-label="Close 360 viewer"
            className="p-2 rounded-full bg-[#111214]/90 border-[1px] border-white/25 text-white hover:bg-white/15 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* AURUM Editorial Room Brief Floating Card */}
      {!showOriginalRef && (
        <div className="hidden sm:block pointer-events-none fixed bottom-20 left-4 z-20 max-w-xs rounded-2xl bg-[#111214]/90 backdrop-blur-xl border-[1px] border-white/15 p-4 text-[#F6F3EC] shadow-2xl space-y-1">
          <span className="text-[0.625rem] font-mono uppercase tracking-[0.2em] text-[#E5D2AA] block">
            {spaceMode === "room" ? `${activeUnit.id} · ${activeRoom.dimensionsM}` : activeUnit.block}
          </span>
          <h3 className="font-serif text-[1.35rem] leading-tight text-[#FFFFFF]">
            {spaceMode === "courtyard"
              ? "Arrival & Podium Courtyard"
              : spaceMode === "rooftop"
              ? "Terrace Turf Sanctuary"
              : activeRoom.name}
          </h3>
          <p className="text-[0.75rem] text-[#F6F3EC]/75 leading-relaxed">
            {spaceMode === "room"
              ? "Warm oak flooring, natural Guwahati cross-ventilation & sculpted soft interiors. Drag anywhere to look 360°."
              : "Drag across the horizon or tap hotspots to move seamlessly between levels."}
          </p>
        </div>
      )}

      {/* Mobile Touch Hint Pill */}
      {!showOriginalRef && (
        <div className="sm:hidden pointer-events-none fixed top-14 left-1/2 -translate-x-1/2 z-20 px-3 py-1 rounded-full bg-[#111214]/90 border-[1px] border-white/15 text-[0.6875rem] font-mono text-[#E5D2AA] whitespace-nowrap">
          {activeRoom.shortLabel} · Swipe to look 360°
        </div>
      )}

      {/* Bottom Horizontal-Swipeable Room Switcher Strip */}
      <div className="pointer-events-none fixed bottom-3 sm:bottom-4 left-3 sm:left-4 right-3 sm:right-4 z-30 flex flex-col sm:flex-row items-center justify-between gap-2.5 sm:gap-3">
        <div
          style={{ touchAction: "pan-x", WebkitOverflowScrolling: "touch" }}
          className="pointer-events-auto w-[100%] sm:w-auto sm:max-w-[78%] overflow-x-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden flex items-center gap-1.5 p-1.5 rounded-2xl bg-[#111214]/95 border-[1px] border-white/20 shadow-2xl"
        >
          {activeUnit.rooms.map((rm) => {
            const active = spaceMode === "room" && rm.id === activeRoom.id;
            return (
              <button
                key={rm.id}
                onClick={() => {
                  onSwitchSpace?.("room");
                  onSelectRoom(rm.id);
                }}
                className={`py-[0.45em] px-[0.85em] rounded-xl text-[0.6875rem] font-mono whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                  active
                    ? "bg-[#D4B483] text-[#1F190E] font-bold"
                    : "text-white/80 hover:bg-white/10 hover:text-white"
                }`}
              >
                {rm.shortLabel}
              </button>
            );
          })}
          <span className="h-4 w-[1px] bg-white/15 mx-1 shrink-0" />
          <button
            onClick={() => onSwitchSpace?.("courtyard")}
            className={`py-[0.45em] px-[0.85em] rounded-xl text-[0.6875rem] font-mono whitespace-nowrap shrink-0 cursor-pointer ${
              spaceMode === "courtyard"
                ? "bg-[#D4B483] text-[#1F190E] font-bold"
                : "text-white/75 hover:bg-white/10"
            }`}
          >
            Courtyard
          </button>
          <button
            onClick={() => onSwitchSpace?.("rooftop")}
            className={`py-[0.45em] px-[0.85em] rounded-xl text-[0.6875rem] font-mono whitespace-nowrap shrink-0 cursor-pointer ${
              spaceMode === "rooftop"
                ? "bg-[#D4B483] text-[#1F190E] font-bold"
                : "text-white/75 hover:bg-white/10"
            }`}
          >
            Rooftop
          </button>
        </div>

        <button
          onClick={() => onEnquire(`${activeUnit.block} · Floor ${activeFloor} · ${titleLabel}`)}
          className="pointer-events-auto w-[100%] sm:w-auto py-[0.55em] px-[1.25em] rounded-xl bg-[#FFFFFF] text-[#111214] font-semibold text-xs shadow-xl hover:bg-[#D9C7A3] transition-colors cursor-pointer shrink-0"
        >
          Book Site Visit
        </button>
      </div>
    </div>,
    document.body
  );
}
