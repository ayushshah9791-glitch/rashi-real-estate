import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import sharp from "sharp";

const ROOT = process.cwd();

function listTsxFiles(dir) {
  const out = [];
  for (const entry of fs.readdirSync(path.join(ROOT, dir), { withFileTypes: true })) {
    const rel = path.join(dir, entry.name);
    if (entry.isDirectory()) out.push(...listTsxFiles(rel));
    else if (rel.endsWith(".tsx")) out.push(rel);
  }
  return out;
}

export function findSyntheticExteriorGlowViolations(source, filename) {
  const issues = [];
  if (/<ellipse\b|windowTungstenBulb|windowPaneWarm|feGaussianBlur/.test(source)) {
    issues.push(
      `${filename}: synthetic SVG glow ellipse/blur detected. Use lib/exteriorLighting.ts real window-aperture cutout images (shree-tower-*-lights.webp) instead.`
    );
  }
  if (/fillCol|strokeCol|radial-gradient[^"]*rgba\s*\(\s*214|ctx\.fill\(\)|fillStyle\s*=\s*["']rgba\(\s*(214|148)/.test(source)) {
    issues.push(
      `${filename}: flat polygon highlighter slab fill or synthetic wash detected. Composite EXTERIOR_LIGHTING_ASSETS[angle].lightsOverlaySrc clipped to floor polygon instead.`
    );
  }
  return issues;
}

export function findInvalidTailwindOpacityTokens(source, filename) {
  const valid = new Set([
    "0","5","10","15","20","25","30","35","40","45","50",
    "55","60","65","70","75","80","85","90","95","100",
  ]);
  const issues = [];
  const matches = source.matchAll(/(bg-(?:\[[^\]]+\]|white|black))\/(\d+)(?![\d\]])/g);
  for (const m of matches) {
    if (!valid.has(m[2])) {
      issues.push(
        `${filename}: invalid bare Tailwind opacity "${m[0]}" (silently compiles to transparent). Use standard scale or bracket "/[0.${m[2]}]" instead.`
      );
    }
  }
  return issues;
}

test("Exterior lighting components use real cutout overlays with zero synthetic glow blobs", () => {
  const targets = [
    "components/TowerHeroInteractive.tsx",
    "components/BuildingFloorCanvasHover.tsx",
  ];
  for (const rel of targets) {
    const src = fs.readFileSync(path.join(ROOT, rel), "utf8");
    assert.deepEqual(findSyntheticExteriorGlowViolations(src, rel), []);
    assert.ok(
      src.includes("EXTERIOR_LIGHTING_ASSETS"),
      `${rel} must import EXTERIOR_LIGHTING_ASSETS from lib/exteriorLighting.ts`
    );
  }
});

test("Real light cutout WebP assets referenced by EXTERIOR_LIGHTING_ASSETS exist on disk", () => {
  const files = [
    "public/assets/reel/shree-tower-sides-day.webp",
    "public/assets/reel/shree-tower-sides-dusk-unlit.webp",
    "public/assets/reel/shree-tower-sides-lights.webp",
    "public/assets/reel/shree-tower-front-dusk-unlit.webp",
    "public/assets/reel/shree-tower-front-lights.webp",
    "public/assets/reel/shree-tower-aerial-dusk-unlit.webp",
    "public/assets/reel/shree-tower-aerial-lights.webp",
  ];
  for (const rel of files) {
    assert.ok(fs.existsSync(path.join(ROOT, rel)), `Missing lighting cutout asset: ${rel}`);
  }
});

test("Components and routes contain zero invalid Tailwind opacity tokens", () => {
  const files = [...listTsxFiles("app"), ...listTsxFiles("components")];
  const allIssues = [];
  for (const rel of files) {
    const src = fs.readFileSync(path.join(ROOT, rel), "utf8");
    allIssues.push(...findInvalidTailwindOpacityTokens(src, rel));
  }
  assert.deepEqual(allIssues, []);
});

test("/shree-tower retains route error boundary and WebGL context-loss recovery", () => {
  assert.ok(
    fs.existsSync(path.join(ROOT, "app/shree-tower/error.tsx")),
    "Missing app/shree-tower/error.tsx error boundary"
  );
  const unifiedSrc = fs.readFileSync(
    path.join(ROOT, "components/ShreeTowerUnified3D.tsx"),
    "utf8"
  );
  assert.ok(
    unifiedSrc.includes("webglcontextlost"),
    "ShreeTowerUnified3D.tsx must listen for webglcontextlost"
  );
  const stageSrc = fs.readFileSync(
    path.join(ROOT, "components/ShreeTowerReelStage.tsx"),
    "utf8"
  );
  assert.ok(
    stageSrc.includes("WebGL3DErrorBoundary"),
    "ShreeTowerReelStage.tsx must wrap ShreeTowerUnified3D in WebGL3DErrorBoundary"
  );
});

test("Guardrail proof: repo rule checkers fail on real past mistake snippets", () => {
  const oldSvgBlobSnippet = `<radialGradient id="windowTungstenBulb"><ellipse cx={10} /></radialGradient>`;
  assert.ok(
    findSyntheticExteriorGlowViolations(oldSvgBlobSnippet, "PastTowerHero.tsx").length > 0
  );

  const oldCanvasFillSnippet = `ctx.fillStyle = "rgba(214, 183, 122, 0.28)";`;
  assert.ok(
    findSyntheticExteriorGlowViolations(oldCanvasFillSnippet, "PastCanvasHover.tsx").length > 0
  );

  const oldOpacitySnippet = `<div className="bg-[#0B0B0D]/98 bg-[#FBFBFD]/92" />`;
  assert.equal(
    findInvalidTailwindOpacityTokens(oldOpacitySnippet, "PastNavbar.tsx").length,
    2
  );
});

function pointInPoly(px, py, poly) {
  let inside = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const [xi, yi] = poly[i];
    const [xj, yj] = poly[j];
    const intersect =
      yi > py !== yj > py && px < ((xj - xi) * (py - yi)) / (yj - yi) + xi;
    if (intersect) inside = !inside;
  }
  return inside;
}

export function checkFloorUniformityRatios(counts, minRatio = 0.78) {
  const maxVal = Math.max(...counts);
  const weak = [];
  counts.forEach((c, idx) => {
    const r = maxVal > 0 ? c / maxVal : 0;
    if (r < minRatio) {
      weak.push({ floorNum: 6 - idx, count: c, ratio: r });
    }
  });
  return weak;
}

test("All 6 floors of both Block A & Block B illuminate uniformly (>=78% of brightest floor)", async () => {
  const lerp = (a, b, t) => a + (b - a) * t;
  const { data, info } = await sharp(
    path.join(ROOT, "public/assets/reel/shree-tower-sides-lights.webp")
  )
    .ensureAlpha()
    .raw()
    .toBuffer({ resolveWithObject: true });

  const W = info.width;
  const H = info.height;
  const blockACounts = new Array(6).fill(0);
  const blockBCounts = new Array(6).fill(0);

  const polysA = [];
  const polysB = [];
  for (let idx = 0; idx < 6; idx++) {
    const t0 = idx / 6;
    const t1 = (idx + 1) / 6;
    polysA.push([
      [0.176 * W, lerp(0.31, 0.698, t0) * H],
      [0.344 * W, lerp(0.23, 0.776, t0) * H],
      [0.613 * W, lerp(0.292, 0.736, t0) * H],
      [0.613 * W, lerp(0.292, 0.736, t1) * H],
      [0.344 * W, lerp(0.23, 0.776, t1) * H],
      [0.176 * W, lerp(0.31, 0.698, t1) * H],
    ]);
    polysB.push([
      [0.608 * W, lerp(0.292, 0.71, t0) * H],
      [0.859 * W, lerp(0.334, 0.645, t0) * H],
      [0.859 * W, lerp(0.334, 0.645, t1) * H],
      [0.608 * W, lerp(0.292, 0.71, t1) * H],
    ]);
  }

  for (let y = Math.floor(0.22 * H); y < Math.ceil(0.79 * H); y += 2) {
    for (let x = Math.floor(0.17 * W); x < Math.ceil(0.87 * W); x += 2) {
      const alpha = data[(y * W + x) * 4 + 3];
      if (alpha <= 40) continue;
      for (let i = 0; i < 6; i++) {
        if (pointInPoly(x, y, polysA[i])) {
          blockACounts[i]++;
          break;
        }
        if (pointInPoly(x, y, polysB[i])) {
          blockBCounts[i]++;
          break;
        }
      }
    }
  }

  assert.deepEqual(
    checkFloorUniformityRatios(blockACounts),
    [],
    `Block A floor lighting imbalance detected: ${JSON.stringify(blockACounts)}`
  );
  assert.deepEqual(
    checkFloorUniformityRatios(blockBCounts),
    [],
    `Block B floor lighting imbalance detected: ${JSON.stringify(blockBCounts)}`
  );

  // Proof against past missing-window night cutout (where Block A F02 was < 70% of F05)
  assert.ok(checkFloorUniformityRatios([8703, 8662, 6913, 8392, 6020, 8589]).length > 0);
});
