"use client";

import React, { useEffect, useRef, useState } from "react";
import {
  EXTERIOR_FLOOR_BANDS,
  isPointInPolygon,
  type BlockId,
  type ExteriorFloorBand,
  type ExteriorLevelId,
} from "@/lib/shreeTower3DData";

export type ExteriorCameraAngle = "wide" | "front" | "aerial";

interface BuildingFloorCanvasHoverProps {
  cameraAngle: ExteriorCameraAngle;
  selectedBlock: BlockId;
  activeLevel: ExteriorLevelId;
  hoveredLevel: ExteriorLevelId | null;
  /** 0 = Full Assam Daylight, 1 = Blue-Hour Dusk with Warm Apartment Lights ON */
  sunRatio: number;
  onHoverTarget: (block: BlockId | null, level: ExteriorLevelId | null) => void;
  onSelectTarget: (block: BlockId, band: ExteriorFloorBand) => void;
}

export default function BuildingFloorCanvasHover({
  cameraAngle,
  selectedBlock,
  activeLevel,
  hoveredLevel,
  sunRatio,
  onHoverTarget,
  onSelectTarget,
}: BuildingFloorCanvasHoverProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const bgCanvasRef = useRef<HTMLCanvasElement>(null);
  const hlCanvasRef = useRef<HTMLCanvasElement>(null);

  const baseImgRef = useRef<HTMLImageElement | null>(null);
  const litImgRef = useRef<HTMLImageElement | null>(null);
  const lastHoverRef = useRef<string>("null");
  const [imagesReadyTick, setImagesReadyTick] = useState(0);

  const baseSrc =
    cameraAngle === "wide"
      ? "/assets/extracted/shree-tower-view.webp"
      : cameraAngle === "front"
      ? "/assets/projects/shree-tower.webp"
      : "/assets/projects/aeirial-view.webp";

  const litSrc =
    cameraAngle === "front"
      ? "/assets/reel/shree-tower-front-lit.webp"
      : cameraAngle === "aerial"
      ? "/assets/reel/shree-tower-aerial-lit.webp"
      : "/assets/extracted/shree-tower-view.webp";

  useEffect(() => {
    let cancelled = false;
    const base = new window.Image();
    const lit = new window.Image();
    base.decoding = "async";
    lit.decoding = "async";

    base.onload = () => {
      if (cancelled) return;
      baseImgRef.current = base;
      setImagesReadyTick((t) => t + 1);
    };

    lit.onload = () => {
      if (cancelled) return;
      litImgRef.current = lit;
      setImagesReadyTick((t) => t + 1);
    };

    lit.onerror = () => {
      if (cancelled) return;
      litImgRef.current = base;
    };

    base.src = baseSrc;
    lit.src = litSrc;

    if (base.complete && base.naturalWidth > 0) {
      baseImgRef.current = base;
      setImagesReadyTick((t) => t + 1);
    }

    return () => {
      cancelled = true;
    };
  }, [baseSrc, litSrc]);

  const getContainRect = (cw: number, ch: number, iw: number, ih: number) => {
    const padLeft = cw >= 1024 ? 28 : 8;
    const padRight = cw >= 1024 ? 378 : 8;
    const padTop = cw >= 1024 ? 112 : 6;
    const padBottom = cw >= 1024 ? 78 : 6;

    const availW = Math.max(220, cw - padLeft - padRight);
    const availH = Math.max(160, ch - padTop - padBottom);

    const scale = Math.min(availW / iw, availH / ih);
    const drawW = iw * scale;
    const drawH = ih * scale;
    const offsetX = padLeft + (availW - drawW) / 2;
    const offsetY = padTop + (availH - drawH) / 2;
    return { drawW, drawH, offsetX, offsetY };
  };

  const [tickCoords, setTickCoords] = useState<{
    x: number;
    y: number;
    block: BlockId;
    band: ExteriorFloorBand;
  } | null>(null);

  // PASS 1: Composite Static Base + Day/Night Layer ONLY when angle, sunRatio, images, or size change (ZERO hover redraw overhead!)
  useEffect(() => {
    const bgCanvas = bgCanvasRef.current;
    const container = containerRef.current;
    const baseImg = baseImgRef.current;
    const litImg = litImgRef.current;
    if (!bgCanvas || !container || !baseImg) return;

    const renderBackground = () => {
      const cw = container.clientWidth || 1280;
      const ch = container.clientHeight || 800;
      const dpr = Math.min(window.devicePixelRatio || 1, 1.75);

      bgCanvas.width = cw * dpr;
      bgCanvas.height = ch * dpr;
      bgCanvas.style.width = `${cw}px`;
      bgCanvas.style.height = `${ch}px`;

      const ctx = bgCanvas.getContext("2d");
      if (!ctx) return;

      ctx.save();
      ctx.scale(dpr, dpr);
      ctx.clearRect(0, 0, cw, ch);

      const { drawW, drawH, offsetX, offsetY } = getContainRect(
        cw,
        ch,
        baseImg.naturalWidth || 1280,
        baseImg.naturalHeight || 900
      );

      ctx.save();
      ctx.beginPath();
      ctx.roundRect(offsetX, offsetY, drawW, drawH, 14);
      ctx.clip();

      ctx.drawImage(baseImg, offsetX, offsetY, drawW, drawH);

      if (sunRatio > 0.01 && litImg) {
        if (cameraAngle !== "wide") {
          ctx.save();
          ctx.globalAlpha = Math.min(0.95, sunRatio);
          ctx.drawImage(litImg, offsetX, offsetY, drawW, drawH);
          ctx.restore();
        } else {
          ctx.save();
          ctx.globalCompositeOperation = "multiply";
          ctx.fillStyle = `rgba(38, 62, 108, ${0.72 * sunRatio})`;
          ctx.fillRect(offsetX, offsetY, drawW, drawH);
          ctx.restore();
        }
      }
      ctx.restore();

      ctx.strokeStyle = "rgba(255, 255, 255, 0.14)";
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.roundRect(offsetX, offsetY, drawW, drawH, 14);
      ctx.stroke();

      ctx.restore();
    };

    renderBackground();
    const ro = new ResizeObserver(renderBackground);
    ro.observe(container);
    return () => ro.disconnect();
  }, [cameraAngle, sunRatio, imagesReadyTick]);

  // PASS 2: Lightweight Vector Highlight Overlay (strictly ONE isolated wing: Block A Gold OR Block B Sapphire)
  useEffect(() => {
    const hlCanvas = hlCanvasRef.current;
    const container = containerRef.current;
    const baseImg = baseImgRef.current;
    if (!hlCanvas || !container || !baseImg) return;

    const renderHighlight = () => {
      const cw = container.clientWidth || 1280;
      const ch = container.clientHeight || 800;
      const dpr = Math.min(window.devicePixelRatio || 1, 1.75);

      hlCanvas.width = cw * dpr;
      hlCanvas.height = ch * dpr;
      hlCanvas.style.width = `${cw}px`;
      hlCanvas.style.height = `${ch}px`;

      const ctx = hlCanvas.getContext("2d");
      if (!ctx) return;

      ctx.save();
      ctx.scale(dpr, dpr);
      ctx.clearRect(0, 0, cw, ch);

      const { drawW, drawH, offsetX, offsetY } = getContainRect(
        cw,
        ch,
        baseImg.naturalWidth || 1280,
        baseImg.naturalHeight || 900
      );

      const focusId = hoveredLevel ?? activeLevel;
      const focusBand = EXTERIOR_FLOOR_BANDS.find((b) => b.levelId === focusId);

      if (focusBand) {
        const poly =
          selectedBlock === "Block A"
            ? focusBand.blockAPoly[cameraAngle]
            : focusBand.blockBPoly[cameraAngle];
        const anchor =
          selectedBlock === "Block A"
            ? focusBand.blockATick[cameraAngle]
            : focusBand.blockBTick[cameraAngle];

        const isBlockA = selectedBlock === "Block A";
        const fillCol = isBlockA
          ? hoveredLevel
            ? "rgba(214, 183, 122, 0.28)"
            : "rgba(214, 183, 122, 0.16)"
          : hoveredLevel
          ? "rgba(148, 184, 216, 0.28)"
          : "rgba(148, 184, 216, 0.16)";
        const strokeCol = isBlockA
          ? hoveredLevel
            ? "rgba(214, 183, 122, 0.96)"
            : "rgba(214, 183, 122, 0.65)"
          : hoveredLevel
          ? "rgba(148, 184, 216, 0.96)"
          : "rgba(148, 184, 216, 0.65)";

        if (poly && poly.length >= 3) {
          ctx.beginPath();
          poly.forEach(([nx, ny], idx) => {
            const px = offsetX + nx * drawW;
            const py = offsetY + ny * drawH;
            if (idx === 0) ctx.moveTo(px, py);
            else ctx.lineTo(px, py);
          });
          ctx.closePath();

          ctx.fillStyle = fillCol;
          ctx.fill();

          ctx.strokeStyle = strokeCol;
          ctx.lineWidth = hoveredLevel ? 2.2 : 1.4;
          ctx.stroke();
        }

        setTickCoords({
          x: offsetX + anchor[0] * drawW,
          y: offsetY + anchor[1] * drawH,
          block: selectedBlock,
          band: focusBand,
        });
      } else {
        setTickCoords(null);
      }

      ctx.restore();
    };

    renderHighlight();
    const ro = new ResizeObserver(renderHighlight);
    ro.observe(container);
    return () => ro.disconnect();
  }, [cameraAngle, selectedBlock, activeLevel, hoveredLevel, imagesReadyTick]);

  const findTargetAtPointer = (
    clientX: number,
    clientY: number
  ): { block: BlockId; band: ExteriorFloorBand } | null => {
    const container = containerRef.current;
    const baseImg = baseImgRef.current;
    if (!container || !baseImg) return null;

    const rect = container.getBoundingClientRect();
    const { drawW, drawH, offsetX, offsetY } = getContainRect(
      rect.width,
      rect.height,
      baseImg.naturalWidth || 1280,
      baseImg.naturalHeight || 900
    );

    const nx = (clientX - rect.left - offsetX) / drawW;
    const ny = (clientY - rect.top - offsetY) / drawH;
    if (nx < 0 || nx > 1 || ny < 0 || ny > 1) return null;

    // Test both wings independently so right building NEVER selects left building!
    for (const band of EXTERIOR_FLOOR_BANDS) {
      if (isPointInPolygon(nx, ny, band.blockBPoly[cameraAngle])) {
        return { block: "Block B", band };
      }
      if (isPointInPolygon(nx, ny, band.blockAPoly[cameraAngle])) {
        return { block: "Block A", band };
      }
    }
    return null;
  };

  const bgStyle: React.CSSProperties = {
    background:
      sunRatio < 0.45
        ? `linear-gradient(180deg, #1b1a17 0%, #12110f 65%, #0c0b0a 100%)`
        : `linear-gradient(180deg, #111216 0%, #0d0e11 65%, #080809 100%)`,
    cursor: hoveredLevel ? "pointer" : "default",
  };

  const isBlockA = (tickCoords?.block ?? selectedBlock) === "Block A";

  return (
    <div
      ref={containerRef}
      className="relative w-[100%] h-[100%] overflow-hidden transition-colors duration-300"
      style={bgStyle}
      onPointerMove={(e) => {
        const hit = findTargetAtPointer(e.clientX, e.clientY);
        const sig = hit ? `${hit.block}::${hit.band.levelId}` : "null";
        if (sig !== lastHoverRef.current) {
          lastHoverRef.current = sig;
          onHoverTarget(hit ? hit.block : null, hit ? hit.band.levelId : null);
        }
      }}
      onPointerLeave={() => {
        if (lastHoverRef.current !== "null") {
          lastHoverRef.current = "null";
          onHoverTarget(null, null);
        }
      }}
      onClick={(e) => {
        const hit = findTargetAtPointer(e.clientX, e.clientY);
        if (hit) onSelectTarget(hit.block, hit.band);
      }}
    >
      {imagesReadyTick === 0 && (
        <div
          aria-hidden="true"
          className="absolute inset-0 z-[0] bg-[#141310] animate-pulse"
        />
      )}
      <div className="hero-ken-burns-frame relative w-[100%] h-[100%]">
        <canvas
          ref={bgCanvasRef}
          id="bg-exterior"
          aria-hidden="true"
          className="absolute inset-0 z-[1] w-[100%] h-[100%]"
        />
        <canvas
          ref={hlCanvasRef}
          id="hl"
          role="img"
          aria-label="Shree Tower interactive exterior with separate Left Wing Block A and Right Wing Block B floor hover selectors."
          className="pointer-events-none absolute inset-0 z-[2] w-[100%] h-[100%]"
        />
      </div>

      {/* Subtle warm-amber atmospheric twilight bloom linked to sunRatio */}
      {sunRatio > 0.35 && (
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 z-[3] transition-opacity duration-500"
          style={{
            opacity: Math.min(0.35, (sunRatio - 0.35) * 0.45),
            background:
              "radial-gradient(circle at 46% 52%, rgba(214, 183, 122, 0.16) 0%, transparent 62%)",
          }}
        />
      )}

      {tickCoords && (
        <div
          className="pointer-events-none absolute z-[8] flex items-center gap-2 transition-[transform,opacity] duration-150 ease-out"
          style={{
            left: `${tickCoords.x}px`,
            top: `${tickCoords.y}px`,
            transform: "translateY(-50%)",
          }}
        >
          <span
            className={`w-7 h-[1px] ${
              isBlockA
                ? "bg-[#D4B483] shadow-[0_0_10px_rgba(214,183,122,0.9)]"
                : "bg-[#94B8D8] shadow-[0_0_10px_rgba(148,184,216,0.9)]"
            }`}
          />
          <span
            className={`font-jost font-light text-base sm:text-lg text-[#FFFFFF] tracking-wide px-2.5 py-0.5 rounded-full bg-[#111214]/90 backdrop-blur-md border-[1px] shadow-lg whitespace-nowrap ${
              isBlockA ? "border-[#D4BE98]/60" : "border-[#94B8D8]/60"
            }`}
          >
            {tickCoords.band.shortNum} ·{" "}
            <strong className={isBlockA ? "text-[#D4B483]" : "text-[#94B8D8]"}>
              {tickCoords.block}
            </strong>
          </span>
        </div>
      )}
    </div>
  );
}
