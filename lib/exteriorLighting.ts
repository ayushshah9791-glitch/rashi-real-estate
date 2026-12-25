/**
 * Canonical Single Source of Truth for Shree Tower Photoreal Interior Window Lighting.
 * Every exterior photo stage MUST composite pixel-locked `lightsOverlaySrc` RGBA window/balcony cutouts
 * rather than synthetic SVG glow ellipses or flat canvas polygon color fills.
 */

export type ExteriorViewAngle = "sides" | "front" | "aerial" | "wide";

export interface ExteriorLightingAssetPair {
  readonly angle: ExteriorViewAngle;
  readonly daySrc: string;
  readonly duskUnlitSrc: string;
  /** Transparent RGBA WebP whose alpha is >0 strictly inside lit windows & recessed balcony soffits */
  readonly lightsOverlaySrc: string;
  readonly hasPixelCutout: boolean;
}

export const EXTERIOR_LIGHTING_ASSETS: Readonly<
  Record<ExteriorViewAngle, ExteriorLightingAssetPair>
> = {
  sides: {
    angle: "sides",
    daySrc: "/assets/reel/shree-tower-sides-day.webp",
    duskUnlitSrc: "/assets/reel/shree-tower-sides-dusk-unlit.webp",
    lightsOverlaySrc: "/assets/reel/shree-tower-sides-lights.webp",
    hasPixelCutout: true,
  },
  front: {
    angle: "front",
    daySrc: "/assets/projects/shree-tower.webp",
    duskUnlitSrc: "/assets/reel/shree-tower-front-dusk-unlit.webp",
    lightsOverlaySrc: "/assets/reel/shree-tower-front-lights.webp",
    hasPixelCutout: true,
  },
  aerial: {
    angle: "aerial",
    daySrc: "/assets/projects/aeirial-view.webp",
    duskUnlitSrc: "/assets/reel/shree-tower-aerial-dusk-unlit.webp",
    lightsOverlaySrc: "/assets/reel/shree-tower-aerial-lights.webp",
    hasPixelCutout: true,
  },
  wide: {
    angle: "wide",
    daySrc: "/assets/extracted/shree-tower-view.webp",
    duskUnlitSrc: "/assets/extracted/shree-tower-view.webp",
    lightsOverlaySrc: "/assets/extracted/shree-tower-view.webp",
    hasPixelCutout: false,
  },
};

export function toClipPathPolygon(pts: ReadonlyArray<readonly [number, number]>): string {
  return `polygon(${pts
    .map(([x, y]) => `${x.toFixed(2)}% ${y.toFixed(2)}%`)
    .join(", ")})`;
}
