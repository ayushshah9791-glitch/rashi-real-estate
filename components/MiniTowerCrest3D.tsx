"use client";

import React, { useEffect, useRef, useState } from "react";
import * as THREE from "three";
import { Building2 } from "lucide-react";

interface MiniTowerCrest3DProps {
  reducedMotion?: boolean;
}

export default function MiniTowerCrest3D({ reducedMotion = false }: MiniTowerCrest3DProps) {
  const hostRef = useRef<HTMLDivElement>(null);
  const [fallback, setFallback] = useState(false);

  useEffect(() => {
    if (reducedMotion || !hostRef.current || (typeof window !== "undefined" && window.innerWidth < 1024)) {
      setFallback(true);
      return;
    }

    const container = hostRef.current;
    let renderer: THREE.WebGLRenderer | null = null;
    let rafId = 0;
    let disposed = false;

    try {
      renderer = new THREE.WebGLRenderer({
        antialias: true,
        alpha: true,
        powerPreference: "low-power",
      });
    } catch {
      setFallback(true);
      return;
    }

    const onContextLost = (ev: Event) => {
      ev.preventDefault();
      cancelAnimationFrame(rafId);
      setFallback(true);
    };
    renderer.domElement.addEventListener("webglcontextlost", onContextLost, false);

    const width = 52;
    const height = 52;
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.setSize(width, height);
    container.innerHTML = "";
    container.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(32, 1, 0.1, 30);
    camera.position.set(3.4, 2.35, 3.8);
    camera.lookAt(0, 0.65, 0);

    const ambient = new THREE.AmbientLight(0xfff4e0, 0.9);
    const keyLight = new THREE.DirectionalLight(0xd4be98, 2.1);
    keyLight.position.set(4, 6, 4);
    const rimLight = new THREE.DirectionalLight(0xffffff, 0.7);
    rimLight.position.set(-4, 2, -3);
    scene.add(ambient, keyLight, rimLight);

    const group = new THREE.Group();
    scene.add(group);

    const plinthMat = new THREE.MeshStandardMaterial({
      color: 0x1e2024,
      metalness: 0.35,
      roughness: 0.55,
    });
    const wingMat = new THREE.MeshStandardMaterial({
      color: 0xd4be98,
      metalness: 0.65,
      roughness: 0.32,
    });
    const glassMat = new THREE.MeshStandardMaterial({
      color: 0xffd78a,
      emissive: 0xd4a44a,
      emissiveIntensity: 0.55,
      metalness: 0.2,
      roughness: 0.25,
    });

    const plinth = new THREE.Mesh(new THREE.BoxGeometry(2.1, 0.14, 1.45), plinthMat);
    plinth.position.y = 0.07;
    group.add(plinth);

    const blockA = new THREE.Mesh(new THREE.BoxGeometry(0.74, 1.28, 0.84), wingMat);
    blockA.position.set(-0.52, 0.78, -0.05);
    group.add(blockA);

    const blockB = new THREE.Mesh(new THREE.BoxGeometry(0.68, 1.28, 0.78), wingMat);
    blockB.position.set(0.5, 0.78, 0.08);
    group.add(blockB);

    const mandirBase = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.26, 0.26), wingMat);
    mandirBase.position.set(0.02, 0.27, 0.38);
    group.add(mandirBase);

    const floorBands: THREE.Mesh[] = [];
    for (let i = 0; i < 4; i++) {
      const bandA = new THREE.Mesh(new THREE.BoxGeometry(0.77, 0.07, 0.87), glassMat);
      bandA.position.set(-0.52, 0.34 + i * 0.28, -0.05);
      const bandB = new THREE.Mesh(new THREE.BoxGeometry(0.71, 0.07, 0.81), glassMat);
      bandB.position.set(0.5, 0.34 + i * 0.28, 0.08);
      group.add(bandA, bandB);
      floorBands.push(bandA, bandB);
    }

    let pointerX = 0;
    const onMove = (e: PointerEvent) => {
      const norm = (e.clientX / Math.max(1, window.innerWidth)) * 2 - 1;
      pointerX = norm * 0.35;
    };
    window.addEventListener("pointermove", onMove, { passive: true });

    let t = 0;
    const tick = () => {
      if (disposed) return;
      t += 0.014;
      group.rotation.y = Math.sin(t) * 0.45 + pointerX + 0.4;
      renderer?.render(scene, camera);
      rafId = requestAnimationFrame(tick);
    };
    tick();

    return () => {
      disposed = true;
      cancelAnimationFrame(rafId);
      window.removeEventListener("pointermove", onMove);
      renderer?.domElement.removeEventListener("webglcontextlost", onContextLost, false);
      [plinth, blockA, blockB, mandirBase, ...floorBands].forEach((m) => m.geometry.dispose());
      plinthMat.dispose();
      wingMat.dispose();
      glassMat.dispose();
      renderer?.forceContextLoss?.();
      renderer?.dispose();
      container.innerHTML = "";
    };
  }, [reducedMotion]);

  if (fallback) {
    return (
      <div className="w-11 h-11 rounded-[14px] bg-[#D4BE98]/15 border-[1px] border-[#D4BE98]/40 flex items-center justify-center shrink-0">
        <Building2 className="w-5 h-5 text-[#D4BE98]" />
      </div>
    );
  }

  return (
    <div
      ref={hostRef}
      aria-hidden="true"
      className="w-[52px] h-[52px] rounded-[14px] bg-[#0B0C0E] border-[1px] border-[#D4BE98]/40 overflow-hidden shrink-0 flex items-center justify-center shadow-[0_6px_18px_rgba(0,0,0,0.4)]"
    />
  );
}
