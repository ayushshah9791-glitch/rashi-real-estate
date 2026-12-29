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
  ];
  for (const rel of targets) {
    const src = fs.readFileSync(path.join(ROOT, rel), "utf8");
    assert.deepEqual(findSyntheticExteriorGlowViolations(src, rel), []);
    assert.ok(
      src.includes("EXTERIOR_LIGHTING_ASSETS"),
      `${rel} must import EXTERIOR_LIGHTING_ASSETS from lib/exteriorLighting.ts`
    );
  }
  assert.ok(
    !fs.existsSync(path.join(ROOT, "components/BuildingFloorCanvasHover.tsx")),
    "Picture-based floor selector BuildingFloorCanvasHover.tsx must remain removed"
  );
  const stageSrc = fs.readFileSync(path.join(ROOT, "components/ShreeTowerReelStage.tsx"), "utf8");
  assert.ok(
    !stageSrc.includes("BuildingFloorCanvasHover"),
    "ShreeTowerReelStage.tsx must keep only the 3D Tower floor selector"
  );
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
  const aLY = [0.313, 0.382, 0.448, 0.513, 0.575, 0.635, 0.691];
  const aCY = [0.248, 0.342, 0.433, 0.521, 0.608, 0.693, 0.775];
  const aRY = [0.305, 0.381, 0.456, 0.529, 0.600, 0.670, 0.734];
  const bLY = [0.308, 0.376, 0.445, 0.514, 0.582, 0.648, 0.698];
  const bCY = [0.298, 0.373, 0.446, 0.518, 0.589, 0.658, 0.718];
  const bRY = [0.340, 0.397, 0.455, 0.512, 0.566, 0.619, 0.667];

  for (let idx = 0; idx < 6; idx++) {
    polysA.push([
      [0.176 * W, aLY[idx] * H],
      [0.348 * W, aCY[idx] * H],
      [0.611 * W, aRY[idx] * H],
      [0.611 * W, aRY[idx + 1] * H],
      [0.348 * W, aCY[idx + 1] * H],
      [0.176 * W, aLY[idx + 1] * H],
    ]);
    polysB.push([
      [0.612 * W, bLY[idx] * H],
      [0.693 * W, bCY[idx] * H],
      [0.858 * W, bRY[idx] * H],
      [0.858 * W, bRY[idx + 1] * H],
      [0.693 * W, bCY[idx + 1] * H],
      [0.612 * W, bLY[idx + 1] * H],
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

test("3D Walkthrough preserves upright horizon (camera.rotation.z = 0, fov <= 60) and botanical leaf PBR maps exist", () => {
  const src = fs.readFileSync(path.join(ROOT, "components/ShreeTowerUnified3D.tsx"), "utf8");
  assert.ok(
    src.includes("camera.rotation.z = 0"),
    "ShreeTowerUnified3D walk loop must explicitly lock camera.rotation.z = 0 to avoid viewpoint tilt"
  );
  assert.ok(
    src.includes("camera.fov = 58"),
    "ShreeTowerUnified3D walk loop must use calibrated architectural interior fov = 58"
  );
  assert.ok(
    src.includes("alphaTest = 0.42") && src.includes("PalmFrondAlpha"),
    "ShreeTowerUnified3D must configure alphaTest=0.42 and DoubleSide for foliage alpha-cutouts"
  );

  for (const rel of [
    "public/textures/pbr/tree_bark/diff.webp",
    "public/textures/pbr/palm_frond/diff.webp",
    "public/textures/pbr/foliage_leaf/diff.webp",
  ]) {
    assert.ok(fs.existsSync(path.join(ROOT, rel)), `Missing real tree PBR asset: ${rel}`);
  }
});

test("Superadmin portal, admin subdomain middleware, SEO/AEO routes, and DPDP compliance files exist", () => {
  for (const rel of [
    "middleware.ts",
    "lib/superadmin-url.ts",
    "lib/edge-session.ts",
    "lib/cms.ts",
    "app/superadmin/page.tsx",
    "app/superadmin/portal/page.tsx",
    "app/api/auth/captcha/route.ts",
    "app/api/superadmin/auth/login/route.ts",
    "app/api/superadmin/cms/route.ts",
    "app/api/privacy-rights/route.ts",
    "app/api/health/live/route.ts",
    "app/privacy-rights/page.tsx",
    "app/cookies/page.tsx",
    "app/llms.txt/route.ts",
    "app/llms-full.txt/route.ts",
    "app/agent-permissions.json/route.ts",
    "app/manifest.ts",
  ]) {
    assert.ok(fs.existsSync(path.join(ROOT, rel)), `Missing required route/module: ${rel}`);
  }
});

test("Image alt compliance: zero empty alt=\"\" strings in app/ and components/", () => {
  const files = [...listTsxFiles("app"), ...listTsxFiles("components")];
  const bad = [];
  for (const rel of files) {
    const src = fs.readFileSync(path.join(ROOT, rel), "utf8");
    if (/alt\s*=\s*""/.test(src)) {
      bad.push(`${rel}: empty alt="" found`);
    }
  }
  assert.deepEqual(bad, []);
});

export function findCmsPropagationViolations({ layoutSrc, cmsSrc, cmsRouteSrc, portalSrc }) {
  const issues = [];
  if (!/export\s+const\s+dynamic\s*=\s*["']force-dynamic["']/.test(layoutSrc)) {
    issues.push("app/layout.tsx must export dynamic = 'force-dynamic' so published CMS edits never freeze at build time.");
  }
  if (!/export\s+const\s+revalidate\s*=\s*0\b/.test(layoutSrc)) {
    issues.push("app/layout.tsx must export revalidate = 0.");
  }
  if (!/revalidatePath\s*\(\s*["']\/["']\s*,\s*["']layout["']\s*\)/.test(cmsRouteSrc)) {
    issues.push("app/api/superadmin/cms/route.ts must call revalidatePath('/', 'layout') on save, rollback, and reset.");
  }
  if (/withServerCache\s*\(\s*["']cms:/.test(cmsSrc) || !/getLocalCacheEntry/.test(cmsSrc)) {
    issues.push("lib/cms.ts must use synchronous L1 cache (getLocalCacheEntry/setLocalCacheEntry), never 30s withServerCache Redis double-caching.");
  }
  if (!/didInitRef/.test(portalSrc) || /\},\s*\[\s*loadStudioData\s*,\s*siteCtx\s*\]/.test(portalSrc)) {
    issues.push("app/superadmin/portal/page.tsx must guard initial hydration with didInitRef and never depend on siteCtx in loadStudioData.");
  }
  if (/setInterval\s*\([^)]*\/api\/superadmin\/cms/.test(portalSrc)) {
    issues.push("app/superadmin/portal/page.tsx must never poll /api/superadmin/cms inside setInterval.");
  }
  return issues;
}

test("CMS live propagation, single-mount Studio hydration, and zero continuous polling invariants hold", () => {
  const layoutSrc = fs.readFileSync(path.join(ROOT, "app/layout.tsx"), "utf8");
  const cmsSrc = fs.readFileSync(path.join(ROOT, "lib/cms.ts"), "utf8");
  const cmsRouteSrc = fs.readFileSync(path.join(ROOT, "app/api/superadmin/cms/route.ts"), "utf8");
  const portalSrc = fs.readFileSync(path.join(ROOT, "app/superadmin/portal/page.tsx"), "utf8");

  assert.deepEqual(
    findCmsPropagationViolations({ layoutSrc, cmsSrc, cmsRouteSrc, portalSrc }),
    []
  );

  // Guardrail failure proofs on exact past regression bugs
  const frozenStaticLayout = `export default async function RootLayout() { return null; }`;
  const doubleCachedCms = `return withServerCache("cms:state:v1", 30_000, async () => readRedisKey(REDIS_CMS_KEY));`;
  const unguardedRevalidatingPortal = `useEffect(() => { setInterval(() => fetch('/api/superadmin/cms'), 2000); }, [loadStudioData, siteCtx]);`;
  const staleRoute = `export async function PATCH() { return NextResponse.json({ ok: true }); }`;

  const pastFailures = findCmsPropagationViolations({
    layoutSrc: frozenStaticLayout,
    cmsSrc: doubleCachedCms,
    cmsRouteSrc: staleRoute,
    portalSrc: unguardedRevalidatingPortal,
  });
  assert.ok(
    pastFailures.length >= 5,
    `Expected >=5 violations on historical CMS regression snippet, got ${pastFailures.length}`
  );
});

test("Public interactive UI components consume useSiteData CMS overrides", () => {
  const requiredCmsConsumers = [
    "components/TowerHeroInteractive.tsx",
    "components/FloorUnitChoiceExplorer.tsx",
    "components/FloatingWidgets.tsx",
    "components/Navbar.tsx",
    "components/ScheduleVisitModal.tsx",
    "components/ConnectivitySection.tsx",
    "components/AboutSection.tsx",
  ];
  for (const rel of requiredCmsConsumers) {
    const src = fs.readFileSync(path.join(ROOT, rel), "utf8");
    assert.ok(
      src.includes("useSiteData"),
      `${rel} must consume useSiteData() so published Admin Studio edits take effect immediately`
    );
  }
});

export function findDecorativeDotSlop(source, filename) {
  const issues = [];
  if (/(?:w-(?:1|1\.5|2|2\.5)\s+h-(?:1|1\.5|2|2\.5)(?=[^">]*rounded-full)|rounded-full[^"]*animate-ping|animate-ping[^"]*rounded-full)/.test(source)) {
    issues.push(
      `${filename}: decorative status dot or pulsing dot detected. Use an explanatory lucide-react icon (CheckCircle2, Compass, Sofa, etc.) instead.`
    );
  }
  return issues;
}

test("Public pages and components contain zero decorative colored dots or pulsing bullet dots", () => {
  const files = [...listTsxFiles("app"), ...listTsxFiles("components")].filter(
    (rel) => !rel.includes("admin") && !rel.includes("ArchitecturalSkeleton")
  );
  const violations = [];
  for (const rel of files) {
    const src = fs.readFileSync(path.join(ROOT, rel), "utf8");
    violations.push(...findDecorativeDotSlop(src, rel));
  }
  assert.deepEqual(violations, []);

  // Guardrail proof on past AI-slop dot snippets
  const pastRoomDot = `<span className="w-2 h-2 rounded-full shrink-0" style={{ backgroundColor: rm.color }} />`;
  const pastPingDot = `<span className="w-2 h-2 rounded-full bg-[#D4B483] animate-ping" />`;
  assert.equal(findDecorativeDotSlop(pastRoomDot, "PastFloorExplorer.tsx").length, 1);
  assert.equal(findDecorativeDotSlop(pastPingDot, "PastReelStage.tsx").length, 1);
});

test("CRM automations APIs, EMI/RERA CMS bindings, hover Navbar More menu, bot-only sitemaps, and HD board photos hold", () => {
  for (const rel of [
    "components/admin/StudioPagesAndConfigPanel.tsx",
    "components/admin/StudioCrmAutomationsPanel.tsx",
    "lib/server/automations.ts",
    "app/api/superadmin/automations/route.ts",
    "app/api/webhooks/n8n/route.ts",
    "docs/n8n/PROD-WA-LeadIntake-QualifyAndLog-v1.0.json",
    "docs/RASHI_AUTOMATION_SETUP_GUIDE.md",
  ]) {
    assert.ok(fs.existsSync(path.join(ROOT, rel)), `Missing module: ${rel}`);
  }

  const preloaderSrc = fs.readFileSync(path.join(ROOT, "components/ui/ArchitecturalPreloader.tsx"), "utf8");
  assert.ok(
    preloaderSrc.includes("scale: 1.16") && preloaderSrc.includes("0.77, 0, 0.175, 1"),
    "ArchitecturalPreloader must implement fast zoom-out curtain reveal curve [0.77, 0, 0.175, 1]"
  );

  const floorDataSrc = fs.readFileSync(path.join(ROOT, "lib/shreeTower3DData.ts"), "utf8");
  assert.ok(
    !floorDataSrc.includes('"arrival"'),
    "Ground level must not be exposed as a clickable parking/arrival floor band"
  );

  assert.ok(
    !fs.existsSync(path.join(ROOT, "components/ProceduralImg2ThreeStudio.tsx")),
    "ProceduralImg2ThreeStudio.tsx must remain removed from public & Admin UI"
  );
  assert.ok(
    !fs.existsSync(path.join(ROOT, "app/sitemap/page.tsx")),
    "Human public app/sitemap/page.tsx must be removed (sitemaps remain bot-only via sitemap.xml & sitemap.txt)"
  );

  const navSrc = fs.readFileSync(path.join(ROOT, "components/Navbar.tsx"), "utf8");
  for (const href of ["/emi-calculator", "/rera-disclaimer", "/privacy-rights", "/cookies"]) {
    assert.ok(navSrc.includes(href), `Navbar.tsx must expose ${href} to visitors`);
  }
  assert.ok(navSrc.includes("onMouseEnter={() => setMoreOpen(true)}"), "Navbar More dropdown must open on hover");
  assert.ok(!navSrc.includes('"/sitemap"'), "Navbar must not expose /sitemap in public UI");

  const footerSrc = fs.readFileSync(path.join(ROOT, "components/Footer.tsx"), "utf8");
  assert.ok(
    !footerSrc.includes("/sitemap"),
    "Footer must not expose Sitemap, sitemap.xml, or sitemap.txt links to public users"
  );

  const emiSrc = fs.readFileSync(path.join(ROOT, "app/emi-calculator/page.tsx"), "utf8");
  assert.ok(emiSrc.includes("emiConfig") && emiSrc.includes("stampDuty"), "EMI calculator must consume CMS emiConfig");

  const reraSrc = fs.readFileSync(path.join(ROOT, "app/rera-disclaimer/page.tsx"), "utf8");
  assert.ok(reraSrc.includes("reraConfig"), "RERA page must consume CMS reraConfig");

  for (const portrait of [
    "public/assets/team/hajari-shah-hd.webp",
    "public/assets/team/subhash-shah-hd.webp",
    "public/assets/team/rajesh-saha-hd.webp",
  ]) {
    assert.ok(fs.existsSync(path.join(ROOT, portrait)), `Missing non-AI HD executive portrait: ${portrait}`);
  }
});

test("DPDP explicit opt-in, asset Cache-Control headers, Studio analytics, and modal z-index layering hold", () => {
  for (const rel of [
    "components/ScheduleVisitModal.tsx",
    "app/contact/page.tsx",
    "app/schedule-site-visit/page.tsx",
  ]) {
    const src = fs.readFileSync(path.join(ROOT, rel), "utf8");
    assert.ok(
      /consentAccepted:\s*false|consentAccepted,\s*setConsentAccepted\]\s*=\s*useState(?:<boolean>)?\(false\)/.test(src),
      `${rel} must default DPDP consentAccepted to false (explicit opt-in)`
    );
  }

  const nextCfg = fs.readFileSync(path.join(ROOT, "next.config.mjs"), "utf8");
  for (const p of ["/assets/(.*)", "/walkthrough/(.*)", "/draco/(.*)"]) {
    assert.ok(nextCfg.includes(p), `next.config.mjs must set Cache-Control for ${p}`);
  }

  assert.ok(
    fs.existsSync(path.join(ROOT, "components/admin/StudioAnalyticsOverview.tsx")),
    "Missing StudioAnalyticsOverview.tsx"
  );
  assert.ok(
    fs.existsSync(path.join(ROOT, "components/admin/StudioSecurityPanel.tsx")),
    "Missing StudioSecurityPanel.tsx"
  );
  assert.ok(
    fs.existsSync(path.join(ROOT, "lib/server/admin-credentials.ts")),
    "Missing lib/server/admin-credentials.ts"
  );
  assert.ok(
    fs.existsSync(path.join(ROOT, "app/api/superadmin/auth/reset-password/route.ts")),
    "Missing reset-password route"
  );
  assert.ok(
    fs.existsSync(path.join(ROOT, "app/api/superadmin/auth/security/route.ts")),
    "Missing admin security route"
  );
  assert.ok(
    fs.existsSync(path.join(ROOT, "lib/site-origin.ts")),
    "Missing canonical production site origin helper"
  );
  assert.ok(
    fs.existsSync(path.join(ROOT, "lib/server/ai-lead-agent.ts")),
    "Missing lib/server/ai-lead-agent.ts"
  );
  assert.ok(
    fs.existsSync(path.join(ROOT, "components/MiniTowerCrest3D.tsx")),
    "Missing components/MiniTowerCrest3D.tsx"
  );
  const agentSrc = fs.readFileSync(path.join(ROOT, "lib/server/ai-lead-agent.ts"), "utf8");
  assert.ok(
    agentSrc.includes("detectPromptInjection") && agentSrc.includes("runAiGroundingEvals"),
    "lib/server/ai-lead-agent.ts must include prompt-injection guardrails & evals"
  );
  assert.ok(
    fs.existsSync(path.join(ROOT, "app/api/ai/concierge/route.ts")),
    "Missing app/api/ai/concierge/route.ts"
  );
  assert.ok(
    fs.existsSync(path.join(ROOT, "app/api/webhooks/whatsapp/route.ts")),
    "Missing app/api/webhooks/whatsapp/route.ts"
  );

  // Security invariants: zero hardcoded production fallback passwords, plaintext env auth fallbacks, or unsigned admin cookies
  const edgeSrc = fs.readFileSync(path.join(ROOT, "lib/edge-session.ts"), "utf8");
  const loginSrc = fs.readFileSync(path.join(ROOT, "app/api/superadmin/auth/login/route.ts"), "utf8");
  const credsSrc = fs.readFileSync(path.join(ROOT, "lib/server/admin-credentials.ts"), "utf8");
  const sessionSrc = fs.readFileSync(path.join(ROOT, "app/api/admin/session/route.ts"), "utf8");
  const autoSrc = fs.readFileSync(path.join(ROOT, "lib/server/automations.ts"), "utf8");
  const authGuardSrc = fs.readFileSync(path.join(ROOT, "lib/server/auth-guards.ts"), "utf8");
  const cmsRouteSrc = fs.readFileSync(path.join(ROOT, "app/api/superadmin/cms/route.ts"), "utf8");
  assert.ok(!edgeSrc.includes("rashi-real-estate-local-superadmin-dev-secret"), "Hardcoded signing secret detected");
  assert.ok(!loginSrc.includes("Rashi@Admin2026"), "Hardcoded fallback password detected");
  assert.ok(!/process\.env\.SUPERADMIN_PASSWORD\b/.test(credsSrc), "Plaintext SUPERADMIN_PASSWORD fallback must not exist");
  assert.ok(!/process\.env\.SUPERADMIN_RECOVERY_KEY\b/.test(credsSrc), "Plaintext SUPERADMIN_RECOVERY_KEY fallback must not exist");
  assert.ok(!/process\.env\.INQUIRY_ADMIN_TOKEN\b/.test(credsSrc), "INQUIRY_ADMIN_TOKEN password bypass must not exist");
  assert.ok(credsSrc.includes("SCRYPT_N = 32768"), "Password hashing must use hardened scrypt N=32768");
  assert.ok(sessionSrc.includes("createSuperadminSessionToken"), "Legacy admin session route must mint signed HMAC cookies");
  assert.ok(autoSrc.includes("encryptAtRest") && autoSrc.includes("decryptAtRest"), "Webhook secrets must be encrypted at rest");
  assert.ok(nextCfg.includes("Content-Security-Policy") && nextCfg.includes("poweredByHeader: false"), "next.config.mjs must enforce CSP and disable X-Powered-By");
  assert.ok(!authGuardSrc.includes('endsWith(".vercel.app")'), "auth-guards.ts must not allow wildcard *.vercel.app CSRF origins");
  assert.ok(cmsRouteSrc.includes("isTrustedOutboundUrl"), "CMS save route must enforce domain-allowlisted external links");
  assert.ok(fs.existsSync(path.join(ROOT, "lib/url-safety.ts")), "Missing lib/url-safety.ts");

  // Production domain, SSR prompt redaction, and clean repository data checks
  const layoutSrc = fs.readFileSync(path.join(ROOT, "app/layout.tsx"), "utf8");
  assert.ok(layoutSrc.includes("getCanonicalSiteOrigin"), "app/layout.tsx must use getCanonicalSiteOrigin()");
  assert.ok(!layoutSrc.includes("vercel.app"), "app/layout.tsx must not fall back to vercel.app");
  assert.ok(
    layoutSrc.includes("_omitAutomationTemplates") && layoutSrc.includes("_omitCookiesAdminNote"),
    "app/layout.tsx must strip automationTemplates and cookiesAdminNote from public SSR HTML"
  );

  const cmsSrc = fs.readFileSync(path.join(ROOT, "lib/cms.ts"), "utf8");
  assert.ok(cmsSrc.includes("bypassL1Cache: true"), "lib/cms.ts write paths must bypass L1 cache inside lock");
  assert.ok(loginSrc.includes("ensureSessionVersionInRedis"), "login route must seed session version in Redis when enabled");
  const mediaReadSrc = fs.readFileSync(path.join(ROOT, "app/api/media/[id]/route.ts"), "utf8");
  assert.ok(mediaReadSrc.includes("getDataDir()"), "media/[id] route must share getDataDir() with upload route");

  // Verify every referenced asset path in lib/shreeTower3DData.ts exists under public/
  const data3dSrc = fs.readFileSync(path.join(ROOT, "lib/shreeTower3DData.ts"), "utf8");
  const assetRefs = [...data3dSrc.matchAll(/["'](\/assets\/[^"']+)["']/g)].map((m) => m[1]);
  assert.ok(assetRefs.length > 0, "Expected asset paths in lib/shreeTower3DData.ts");
  for (const relAsset of assetRefs) {
    assert.ok(
      fs.existsSync(path.join(ROOT, "public", relAsset)),
      `Missing asset referenced in lib/shreeTower3DData.ts: public${relAsset}`
    );
  }

  for (const dataRel of [
    "data/inquiries.json",
    "data/privacy-rights.json",
    "data/automations-logs.json",
  ]) {
    const raw = fs.readFileSync(path.join(ROOT, dataRel), "utf8");
    const parsed = JSON.parse(raw);
    assert.deepEqual(
      parsed,
      [],
      `${dataRel} must remain clean ([]) before commit — zero synthetic test records`
    );
  }

  for (const rel of [
    "app/page.tsx",
    "app/gallery/page.tsx",
    "components/FloatingWidgets.tsx",
    "components/ScheduleVisitModal.tsx",
    "components/FloorUnitChoiceExplorer.tsx",
    "components/PhotoSphere360Modal.tsx",
    "components/ShreeTowerReelStage.tsx",
  ]) {
    const src = fs.readFileSync(path.join(ROOT, rel), "utf8");
    assert.ok(src.includes("z-[150]"), `${rel} must render modal/lightbox at z-[150] above Navbar`);
  }
});

test("HTTPS enforcement, HSTS preload, prototype-safe JSON parsing, and bounded API bodies hold", () => {
  const mwSrc = fs.readFileSync(path.join(ROOT, "middleware.ts"), "utf8");
  const nextCfg = fs.readFileSync(path.join(ROOT, "next.config.mjs"), "utf8");
  const opsSrc = fs.readFileSync(path.join(ROOT, "lib/server/ops.ts"), "utf8");
  const cmsSharedSrc = fs.readFileSync(path.join(ROOT, "lib/cms-shared.ts"), "utf8");

  assert.ok(
    mwSrc.includes("max-age=63072000; includeSubDomains; preload") &&
      mwSrc.includes("resolveSafeRedirectBase") &&
      mwSrc.includes("NextResponse.redirect(redirectTarget, 301)") &&
      mwSrc.includes("status: 426"),
    "middleware.ts must enforce 2-year HSTS preload, safe 301 HTTP->HTTPS redirect, and 426 on plaintext prod API calls"
  );
  assert.ok(
    nextCfg.includes("max-age=63072000; includeSubDomains; preload") &&
      nextCfg.includes("upgrade-insecure-requests"),
    "next.config.mjs must include 2-year HSTS preload and conditional upgrade-insecure-requests"
  );
  assert.ok(
    opsSrc.includes("readSafeJsonBody") &&
      opsSrc.includes("UNSAFE_OBJECT_KEYS") &&
      opsSrc.includes("stripControlChars"),
    "lib/server/ops.ts must provide byte-bounded prototype-safe JSON parsing and CRLF stripping"
  );
  assert.ok(
    cmsSharedSrc.includes("sanitizeJsonStructure") && cmsSharedSrc.includes("UNSAFE_JSON_KEYS"),
    "lib/cms-shared.ts mergeCmsState must recursively strip prototype-pollution keys"
  );

  // Verify no mutating API handler calls raw unbounded req.json()
  const apiRoutesDir = path.join(ROOT, "app/api");
  const stack = [apiRoutesDir];
  const unboundedJsonCallers = [];
  while (stack.length > 0) {
    const dir = stack.pop();
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
      const full = path.join(dir, entry.name);
      if (entry.isDirectory()) stack.push(full);
      else if (entry.name.endsWith(".ts")) {
        const src = fs.readFileSync(full, "utf8");
        if (/\breq\.json\s*\(/.test(src)) {
          unboundedJsonCallers.push(path.relative(ROOT, full));
        }
      }
    }
  }
  assert.deepEqual(
    unboundedJsonCallers,
    [],
    `Found API routes using unbounded req.json(): ${unboundedJsonCallers.join(", ")}`
  );
});

test("Vector RAG, public-only AI tools, DPDP AI logging, and Blinkit offline PWA contracts hold", () => {
  const ragSrc = fs.readFileSync(path.join(ROOT, "lib/server/ai-rag.ts"), "utf8");
  const kbSrc = fs.readFileSync(path.join(ROOT, "lib/ai-offline-kb.ts"), "utf8");
  const swSrc = fs.readFileSync(path.join(ROOT, "public/sw.js"), "utf8");
  const aiAgentSrc = fs.readFileSync(path.join(ROOT, "lib/server/ai-lead-agent.ts"), "utf8");

  assert.ok(
    ragSrc.includes("retrieveVectorContext") && ragSrc.includes("cosineSimilarity"),
    "lib/server/ai-rag.ts must provide vector cosine similarity retrieval"
  );
  assert.ok(
    kbSrc.includes("BLOCKED_ADMIN_PREFIXES") &&
      kbSrc.includes('"/superadmin"') &&
      kbSrc.includes("answerFromOfflineKb"),
    "lib/ai-offline-kb.ts must provide offline Q&A fallback and block /superadmin tool routing"
  );
  assert.ok(
    swSrc.includes('"/superadmin"') && swSrc.includes('"/admin"') && swSrc.includes('"/api/"'),
    "public/sw.js must bypass caching for /superadmin, /admin, and /api/ routes"
  );
  assert.ok(
    aiAgentSrc.includes("DPDP_AI_NOTICE") &&
      aiAgentSrc.includes("appendAiAuditLog") &&
      aiAgentSrc.includes("redactPiiForAuditLog"),
    "lib/server/ai-lead-agent.ts must enforce DPDP notice and PII-redacted AI audit logging"
  );
  assert.ok(
    fs.existsSync(path.join(ROOT, "components/OfflinePwaController.tsx")) &&
      fs.existsSync(path.join(ROOT, "components/ShortlistCompareDrawer.tsx")) &&
      fs.existsSync(path.join(ROOT, "lib/offline-outbox.ts")) &&
      fs.existsSync(path.join(ROOT, "lib/shortlist-store.ts")),
    "Missing offline PWA / shortlist conversion components"
  );

  // Offline completeness & /about -> /team/<person> checks
  const aboutSrc = fs.readFileSync(path.join(ROOT, "app/about/page.tsx"), "utf8");
  assert.ok(
    aboutSrc.includes("toUrlSlug(member.name)") && aboutSrc.includes("href={`/team/"),
    "app/about/page.tsx Executive Board cards must link to /team/<person>"
  );
  for (const requiredOfflineRoute of [
    '"/"',
    '"/about"',
    '"/team"',
    '"/team/hajari-shah"',
    '"/team/subash-shah"',
    '"/team/rajesh-saha"',
    '"/shree-tower"',
    '"/projects"',
    '"/amenities"',
    '"/gallery"',
    '"/emi-calculator"',
    '"/blog"',
    '"/faqs"',
    '"/contact"',
    '"/schedule-site-visit"',
    '"/privacy-policy"',
    '"/privacy-rights"',
    '"/terms-and-conditions"',
    '"/cookies"',
    '"/rera-disclaimer"',
  ]) {
    assert.ok(
      swSrc.includes(requiredOfflineRoute),
      `public/sw.js must precache public route ${requiredOfflineRoute}`
    );
  }
  assert.ok(
    swSrc.includes("extractNextStaticAssets") && swSrc.includes("rashi-rsc-v2"),
    "public/sw.js must precache per-route _next/static JS/CSS chunks and normalize RSC payloads"
  );
});

test("DPDP Act 2023 & DPDP Rules 2025 SSR Consent Manager (CMP), 22 languages, Age Gate, DPO, Cookie Table, and granular form disclosures hold", () => {
  const cmpSrc = fs.readFileSync(
    path.join(ROOT, "components/ui/PrivacyConsentBanner.tsx"),
    "utf8"
  );
  const dpdpLibSrc = fs.readFileSync(path.join(ROOT, "lib/dpdp-consent.ts"), "utf8");
  const policySrc = fs.readFileSync(
    path.join(ROOT, "app/privacy-policy/page.tsx"),
    "utf8"
  );
  const rightsSrc = fs.readFileSync(
    path.join(ROOT, "app/privacy-rights/page.tsx"),
    "utf8"
  );
  const cookiesSrc = fs.readFileSync(path.join(ROOT, "app/cookies/page.tsx"), "utf8");
  const footerSrc = fs.readFileSync(path.join(ROOT, "components/Footer.tsx"), "utf8");
  const contactSrc = fs.readFileSync(path.join(ROOT, "app/contact/page.tsx"), "utf8");
  const scheduleSrc = fs.readFileSync(
    path.join(ROOT, "app/schedule-site-visit/page.tsx"),
    "utf8"
  );
  const modalSrc = fs.readFileSync(
    path.join(ROOT, "components/ScheduleVisitModal.tsx"),
    "utf8"
  );

  const langCodes = [...dpdpLibSrc.matchAll(/code:\s*"([a-z]+)"/g)].map((m) => m[1]);
  assert.ok(
    langCodes.length >= 23,
    `lib/dpdp-consent.ts must include English + all 22 Eighth Schedule Indian languages (found ${langCodes.length})`
  );

  assert.ok(
    cmpSrc.includes('id="cookie-consent"') &&
      cmpSrc.includes("dpdp-consent-manager") &&
      cmpSrc.includes("INDIAN_SCHEDULED_LANGUAGES") &&
      cmpSrc.includes("Age Gate (DPDP S.9)") &&
      cmpSrc.includes("under-18") &&
      cmpSrc.includes("18+ Adult") &&
      dpdpLibSrc.includes("We use cookies") &&
      dpdpLibSrc.includes("Accept Cookies") &&
      dpdpLibSrc.includes("Reject Cookies") &&
      dpdpLibSrc.includes("Manage Cookies") &&
      dpdpLibSrc.includes("Withdraw Consent") &&
      dpdpLibSrc.includes("DPDP Rules 2025"),
    "PrivacyConsentBanner.tsx + lib/dpdp-consent.ts must render SSR-visible DPDP 2023/2025 CMP with 22 languages, Age Gate, Accept Cookies, Reject Cookies, Manage Cookies, and Withdraw Consent"
  );
  const vercelCfg = JSON.parse(fs.readFileSync(path.join(ROOT, "vercel.json"), "utf8"));
  assert.ok(
    Array.isArray(vercelCfg.regions) && vercelCfg.regions.includes("bom1"),
    "vercel.json must pin bom1 (Mumbai) region for low-latency India TTFB"
  );
  const mwSrc = fs.readFileSync(path.join(ROOT, "middleware.ts"), "utf8");
  assert.ok(
    mwSrc.includes("Vercel-CDN-Cache-Control"),
    "middleware.ts must attach Vercel-CDN-Cache-Control on public GET HTML routes"
  );
  assert.ok(
    policySrc.includes("Data Protection Officer (DPO)") &&
      policySrc.includes("Lawful Basis") &&
      policySrc.includes("Data Retention Period") &&
      policySrc.includes("Cross-Border Data Transfer") &&
      policySrc.includes("72 hours") &&
      policySrc.includes("Data Protection Board of India") &&
      policySrc.includes("Rule 8") &&
      policySrc.includes("Rule 10") &&
      rightsSrc.includes("Data Protection Officer (DPO)"),
    "app/privacy-policy/page.tsx and privacy-rights must document DPO, Lawful Basis, Retention, Cross-Border S.16, 72-hour breach reporting, minor Rule 10, and DPBI appeal right"
  );
  assert.ok(
    cookiesSrc.includes("DPDP Rules 2025") &&
      cookiesSrc.includes("<table") &&
      cookiesSrc.includes("Cookie Purposes Explained") &&
      cookiesSrc.includes("Cookie Name") &&
      cookiesSrc.includes("rashi_dpdp_consent_v2") &&
      cookiesSrc.includes("Duration / Expiry") &&
      footerSrc.includes("openDpdpConsentManager") &&
      footerSrc.includes("Data Protection Officer (DPO)"),
    "Cookies table inventory and Footer DPO / DPDP controls must be present"
  );
  for (const [label, src] of [
    ["contact", contactSrc],
    ["schedule-site-visit", scheduleSrc],
    ["ScheduleVisitModal", modalSrc],
  ]) {
    assert.ok(
      src.includes("marketingConsent") &&
        src.includes("12 months") &&
        src.includes("/privacy-policy"),
      `${label} must expose granular consent (marketingConsent), 12-month retention notice, and /privacy-policy link`
    );
  }
});

test("Stealth Edge Admin Gate, Honey Trap, public HTML CMS redaction, and robots.txt privacy hold", () => {
  const stealthSrc = fs.readFileSync(path.join(ROOT, "lib/edge-stealth.ts"), "utf8");
  const mwSrc = fs.readFileSync(path.join(ROOT, "middleware.ts"), "utf8");
  const layoutSrc = fs.readFileSync(path.join(ROOT, "app/layout.tsx"), "utf8");
  const robotsSrc = fs.readFileSync(path.join(ROOT, "app/robots.ts"), "utf8");

  assert.ok(
    !stealthSrc.includes("05b8bd4a7f21941f") &&
      !stealthSrc.includes('from "fs"') &&
      !stealthSrc.includes("lib/server/redis"),
    "lib/edge-stealth.ts must be pure Web Crypto Edge-safe with zero hardcoded fallback seeds"
  );
  assert.ok(
    !fs.existsSync(path.join(ROOT, "lib/admin-router.ts")) &&
      !fs.existsSync(path.join(ROOT, "lib/admin-security.ts")),
    "Legacy Node-only admin-router.ts and admin-security.ts must remain removed"
  );
  assert.ok(
    mwSrc.includes("verifyStealthSlug") &&
      mwSrc.includes("/honeypot-trap") &&
      mwSrc.includes("detectEdgeWafAttack"),
    "middleware.ts must enforce Edge stealth hash verification, Honey Trap rewrites, and WAF checks"
  );
  assert.ok(
    layoutSrc.includes("_omitAutomationTemplates") &&
      layoutSrc.includes("_omitCookiesAdminNote"),
    "app/layout.tsx must strip automationTemplates and cookiesAdminNote from public initialCms"
  );
  assert.ok(
    !robotsSrc.includes('"/admin"') && !robotsSrc.includes('"/superadmin"'),
    "app/robots.ts must not advertise /admin or /superadmin routes"
  );
  assert.ok(
    fs.existsSync(path.join(ROOT, "scripts/admin-hash-calculator.mjs")),
    "Standalone scripts/admin-hash-calculator.mjs must exist"
  );
});
