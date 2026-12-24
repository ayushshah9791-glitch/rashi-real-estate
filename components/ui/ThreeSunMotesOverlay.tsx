"use client";

import React, { useEffect, useRef } from "react";
import * as THREE from "three";

/**
 * Lightweight desktop-only Three.js ambient champagne-gold sun motes overlay.
 * Auto-disables on <1024px viewports and honors prefers-reduced-motion + offscreen pause.
 */
export default function ThreeSunMotesOverlay() {
  const hostRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const container = hostRef.current;
    if (!container) return;
    if (window.innerWidth < 1024) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;

    const width = container.clientWidth || 1280;
    const height = container.clientHeight || 720;

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({
        alpha: true,
        antialias: false,
        powerPreference: "low-power",
      });
    } catch {
      return;
    }

    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.25));
    renderer.setSize(width, height);
    renderer.setClearColor(0x000000, 0);
    renderer.domElement.style.pointerEvents = "none";
    container.innerHTML = "";
    container.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(48, width / height, 1, 200);
    camera.position.z = 55;

    // 320 motes — well under ui-ux-pro-max mobile/desktop particle ceiling
    const COUNT = 320;
    const positions = new Float32Array(COUNT * 3);
    const velocities = new Float32Array(COUNT * 2);

    for (let i = 0; i < COUNT; i++) {
      positions[i * 3] = (Math.random() - 0.5) * 90;
      positions[i * 3 + 1] = (Math.random() - 0.5) * 52;
      positions[i * 3 + 2] = (Math.random() - 0.5) * 32;
      velocities[i * 2] = (Math.random() - 0.5) * 0.015;
      velocities[i * 2 + 1] = 0.012 + Math.random() * 0.022;
    }

    const geo = new THREE.BufferGeometry();
    geo.setAttribute("position", new THREE.BufferAttribute(positions, 3));

    // Soft circular gold particle sprite (cached 32px canvas)
    const spriteCanvas = document.createElement("canvas");
    spriteCanvas.width = 32;
    spriteCanvas.height = 32;
    const sctx = spriteCanvas.getContext("2d");
    if (sctx) {
      const grad = sctx.createRadialGradient(16, 16, 1, 16, 16, 15);
      grad.addColorStop(0, "rgba(232, 205, 146, 0.95)");
      grad.addColorStop(0.45, "rgba(214, 183, 122, 0.45)");
      grad.addColorStop(1, "rgba(214, 183, 122, 0)");
      sctx.fillStyle = grad;
      sctx.fillRect(0, 0, 32, 32);
    }
    const spriteTex = new THREE.CanvasTexture(spriteCanvas);

    const mat = new THREE.PointsMaterial({
      size: 1.45,
      map: spriteTex,
      transparent: true,
      opacity: 0.65,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });

    const points = new THREE.Points(geo, mat);
    scene.add(points);

    let pointerX = 0;
    let pointerY = 0;
    const onPointerMove = (e: PointerEvent) => {
      pointerX = (e.clientX / window.innerWidth - 0.5) * 2;
      pointerY = (e.clientY / window.innerHeight - 0.5) * 2;
    };
    window.addEventListener("pointermove", onPointerMove, { passive: true });

    let isVisible = true;
    const io = new IntersectionObserver(
      (entries) => {
        isVisible = entries[0]?.isIntersecting ?? true;
      },
      { threshold: 0.05 }
    );
    io.observe(container);

    const onResize = () => {
      if (!container) return;
      const w = container.clientWidth || 1280;
      const h = container.clientHeight || 720;
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    };
    const ro = new ResizeObserver(onResize);
    ro.observe(container);

    let rafId = 0;
    let lastTick = 0;

    const animate = (now: number) => {
      rafId = requestAnimationFrame(animate);
      if (!isVisible || document.hidden) return;
      // Gentle 30fps cap for ambient dust saves CPU/GPU cleanly
      if (now - lastTick < 32) return;
      lastTick = now;

      const attr = geo.getAttribute("position") as THREE.BufferAttribute;
      const arr = attr.array as Float32Array;
      for (let i = 0; i < COUNT; i++) {
        arr[i * 3] += velocities[i * 2];
        arr[i * 3 + 1] += velocities[i * 2 + 1];
        if (arr[i * 3 + 1] > 28) arr[i * 3 + 1] = -28;
        if (arr[i * 3] > 46) arr[i * 3] = -46;
        if (arr[i * 3] < -46) arr[i * 3] = 46;
      }
      attr.needsUpdate = true;

      camera.position.x += (pointerX * 2.2 - camera.position.x) * 0.04;
      camera.position.y += (-pointerY * 1.4 - camera.position.y) * 0.04;
      camera.lookAt(0, 0, 0);

      renderer.render(scene, camera);
    };
    rafId = requestAnimationFrame(animate);

    return () => {
      cancelAnimationFrame(rafId);
      io.disconnect();
      ro.disconnect();
      window.removeEventListener("pointermove", onPointerMove);
      geo.dispose();
      mat.dispose();
      spriteTex.dispose();
      renderer.dispose();
    };
  }, []);

  return (
    <div
      ref={hostRef}
      aria-hidden="true"
      className="pointer-events-none hidden lg:block absolute inset-0 z-[5] opacity-80"
    />
  );
}
