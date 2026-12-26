import test, { after } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";

const BASE_URL = process.env.TEST_BASE_URL || "http://127.0.0.1:3005";
const createdInquiryIds = new Set();
const createdDsrIds = new Set();

function pruneLocalTestRecords(rel, ids) {
  if (!/^https?:\/\/(127\.0\.0\.1|localhost)/i.test(BASE_URL) || ids.size === 0) return;
  const fp = path.join(process.cwd(), rel);
  if (!fs.existsSync(fp)) return;
  try {
    const parsed = JSON.parse(fs.readFileSync(fp, "utf8"));
    if (!Array.isArray(parsed)) return;
    const filtered = parsed.filter((item) => !ids.has(item?.id) && !ids.has(item?.referenceId));
    fs.writeFileSync(fp, JSON.stringify(filtered, null, 2) + "\n", "utf8");
  } catch {}
}

after(() => {
  pruneLocalTestRecords("data/inquiries.json", createdInquiryIds);
  pruneLocalTestRecords("data/automations-logs.json", createdInquiryIds);
  pruneLocalTestRecords("data/privacy-rights.json", createdDsrIds);
});

test("GET /api/units returns paginated results with metadata", async () => {
  const res = await fetch(`${BASE_URL}/api/units?page=1&limit=4`);
  assert.equal(res.status, 200);
  const body = await res.json();
  assert.equal(body.ok, true);
  assert.equal(body.page, 1);
  assert.equal(body.limit, 4);
  assert.equal(body.items.length, 4);
  assert.equal(body.total, 14);
  assert.equal(body.hasNext, true);
  assert.equal(body.hasPrev, false);

  const filtered = await fetch(`${BASE_URL}/api/units?block=Block+B&bhk=3+BHK&page=1&limit=10`);
  assert.equal(filtered.status, 200);
  const filteredBody = await filtered.json();
  assert.ok(filteredBody.items.length > 0);
  for (const item of filteredBody.items) {
    assert.equal(item.block, "Block B");
    assert.equal(item.bhk, "3 BHK");
  }
});

test("POST /api/inquiries enforces validation and Idempotency-Key deduplication", async () => {
  const badRes = await fetch(`${BASE_URL}/api/inquiries`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ name: "A", phone: "123" }),
  });
  assert.equal(badRes.status, 400);

  const noConsentRes = await fetch(`${BASE_URL}/api/inquiries`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      name: "Test Buyer",
      phone: "9876543210",
      unitPreference: "Block A · Unit A - 2 BHK",
    }),
  });
  assert.equal(noConsentRes.status, 400);

  const idemKey = `test-idem-${Date.now()}`;
  const payload = {
    source: "modal",
    name: "Test Buyer",
    phone: "9876543210",
    consentAccepted: true,
    unitPreference: "Block A · Unit A - 2 BHK",
  };

  const first = await fetch(`${BASE_URL}/api/inquiries`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "Idempotency-Key": idemKey,
    },
    body: JSON.stringify(payload),
  });
  assert.equal(first.status, 200);
  const firstJson = await first.json();
  assert.equal(firstJson.ok, true);
  assert.match(firstJson.referenceId, /^RSH-\d{8}-\d{4}$/);
  createdInquiryIds.add(firstJson.referenceId);

  const second = await fetch(`${BASE_URL}/api/inquiries`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "Idempotency-Key": idemKey,
    },
    body: JSON.stringify(payload),
  });
  assert.equal(second.status, 200);
  assert.equal(second.headers.get("x-idempotent-replay"), "true");
  const secondJson = await second.json();
  assert.equal(secondJson.referenceId, firstJson.referenceId);
  pruneLocalTestRecords("data/inquiries.json", createdInquiryIds);
  pruneLocalTestRecords("data/automations-logs.json", createdInquiryIds);
});

test("GET /api/inquiries enforces RBAC public summary vs unauthenticated", async () => {
  const res = await fetch(`${BASE_URL}/api/inquiries`);
  assert.equal(res.status, 200);
  const json = await res.json();
  assert.equal(json.role, "public");
  assert.equal(json.items, undefined);
  assert.equal(typeof json.count, "number");
});

test("GET /api/brochure and /api/health expose dossier HTML & p95 latency telemetry", async () => {
  const brRes = await fetch(`${BASE_URL}/api/brochure?block=Block+A`);
  assert.equal(brRes.status, 200);
  const html = await brRes.text();
  assert.match(html, /Block A/);

  const healthRes = await fetch(`${BASE_URL}/api/health`);
  assert.equal(healthRes.status, 200);
  const health = await healthRes.json();
  assert.equal(health.ok, true);
  assert.ok(health.routes["/api/units"]?.p95Ms >= 0);
  assert.ok(health.routes["/api/inquiries"]?.p95Ms >= 0);

  const liveRes = await fetch(`${BASE_URL}/api/health/live`);
  assert.equal(liveRes.status, 200);
  const live = await liveRes.json();
  assert.equal(live.ok, true);
  assert.equal(live.status, "live");
  assert.ok(live.traceparent?.startsWith("00-"));
});

test("GET SEO/AEO/GEO endpoints return 200 (/llms.txt, /llms-full.txt, /agent-permissions.json, /robots.txt, /sitemap.xml)", async () => {
  for (const ep of ["/llms.txt", "/llms-full.txt", "/agent-permissions.json", "/robots.txt", "/sitemap.xml", "/sitemap.txt"]) {
    const res = await fetch(`${BASE_URL}${ep}`);
    assert.equal(res.status, 200, `${ep} should return 200`);
    const txt = await res.text();
    assert.ok(txt.length > 80, `${ep} content too short`);
  }
});

test("Superadmin CMS RBAC, /api/auth/captcha, and /api/privacy-rights round-trip cleanly", async () => {
  const unauthCms = await fetch(`${BASE_URL}/api/superadmin/cms`, {
    method: "PATCH",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ cms: { brand: { tagline: "Unauthorized Test" } } }),
  });
  assert.equal(unauthCms.status, 401);

  const captchaRes = await fetch(`${BASE_URL}/api/auth/captcha`);
  assert.equal(captchaRes.status, 200);
  const captchaJson = await captchaRes.json();
  assert.equal(captchaJson.ok, true);
  assert.ok(captchaJson.captchaToken);
  assert.ok(captchaJson.svgDataUrl?.startsWith("data:image/svg+xml;base64,"));

  const badLogin = await fetch(`${BASE_URL}/api/superadmin/auth/login`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      email: "admin@rashirealestate.com",
      password: "wrong",
      captchaToken: captchaJson.captchaToken,
      captchaAnswer: "ZZZZZ",
    }),
  });
  assert.equal(badLogin.status, 400);

  const passiveAuth = await fetch(`${BASE_URL}/api/superadmin/auth/me?passive=1`);
  assert.equal(passiveAuth.status, 200);
  const passiveJson = await passiveAuth.json();
  assert.equal(passiveJson.authenticated, false);

  const strictAuth = await fetch(`${BASE_URL}/api/superadmin/auth/me`);
  assert.equal(strictAuth.status, 401);

  const cmsGet = await fetch(`${BASE_URL}/api/superadmin/cms`);
  assert.equal(cmsGet.status, 200);
  const cmsJson = await cmsGet.json();
  assert.equal(cmsJson.ok, true);
  assert.equal(cmsJson.cms.automationTemplates, undefined);
  assert.equal(cmsJson.hasRollback, undefined);
  assert.equal(cmsJson.cms.units.length, 14);
  assert.ok(Object.keys(cmsJson.cms.imageAlts).length >= 8);
  assert.ok(cmsJson.cms.floorAvailability?.["Block A"]?.["1"]);
  assert.ok(Array.isArray(cmsJson.cms.projectsList) && cmsJson.cms.projectsList.length >= 1);
  assert.ok(Array.isArray(cmsJson.cms.bookingConfig?.timeSlots) && cmsJson.cms.bookingConfig.timeSlots.length >= 1);
  assert.ok(
    (cmsJson.cms.galleryItems || []).every((g) => !g.src.includes("block-a-2d") && !g.src.includes("block-b-2d")),
    "CMS galleryItems must resolve valid block-*-floor-plan.webp paths without 404 stubs"
  );

  const unauthUpload = await fetch(`${BASE_URL}/api/superadmin/upload`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ filename: "test.png", dataUrl: "data:image/png;base64,iVBORw0KGgo=" }),
  });
  assert.equal(unauthUpload.status, 401);

  assert.equal(
    (await fetch(`${BASE_URL}/api/superadmin/cms`)).headers.get("cache-control"),
    "no-store, must-revalidate"
  );
  const rollbackUnauth = await fetch(`${BASE_URL}/api/superadmin/cms`, {
    method: "PATCH",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ action: "rollback" }),
  });
  assert.equal(rollbackUnauth.status, 401);

  const dsrRes = await fetch(`${BASE_URL}/api/privacy-rights`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      requestType: "access",
      name: "Verification Audit User",
      email: "audit@example.com",
      phone: "9876543210",
      details: "Integration verification check under DPDP Act 2023",
    }),
  });
  assert.equal(dsrRes.status, 200);
  const dsrJson = await dsrRes.json();
  assert.equal(dsrJson.ok, true);
  assert.match(dsrJson.referenceId, /^RSH-DSR-\d{8}-\d{4}$/);
  createdDsrIds.add(dsrJson.referenceId);
  pruneLocalTestRecords("data/privacy-rights.json", createdDsrIds);

  const n8nBadSecret = await fetch(`${BASE_URL}/api/webhooks/n8n`, {
    method: "POST",
    headers: { "Content-Type": "application/json", "x-rashi-webhook-secret": "invalid-secret" },
    body: JSON.stringify({ channel: "whatsapp", phone: "9876543210", name: "Test" }),
  });
  assert.equal(n8nBadSecret.status, 401);

  const userSitemapRes = await fetch(`${BASE_URL}/sitemap`);
  assert.equal(userSitemapRes.status, 404);

  for (const img of [
    "/assets/team/hajari-shah-hd.webp",
    "/assets/team/subhash-shah-hd.webp",
    "/assets/team/rajesh-saha-hd.webp",
  ]) {
    const imgRes = await fetch(`${BASE_URL}${img}`);
    assert.equal(imgRes.status, 200, `${img} must load HTTP 200`);
  }
});

test("Dynamic SSR routes and hybrid ?studioPreview=1 studio mode respond 200 with zero static freeze", async () => {
  const publicRoutes = [
    "/",
    "/shree-tower",
    "/shree-tower?studioPreview=1",
    "/projects",
    "/amenities",
    "/team",
    "/faqs",
    "/contact",
    "/schedule-site-visit",
    "/emi-calculator",
    "/privacy-policy",
    "/terms-and-conditions",
    "/rera-disclaimer",
    "/privacy-rights",
    "/cookies",
  ];
  for (const route of publicRoutes) {
    const res = await fetch(`${BASE_URL}${route}`);
    assert.equal(res.status, 200, `${route} should return HTTP 200`);
    const html = await res.text();
    assert.ok(html.includes("Shree Tower") || html.includes("Rashi Real Estate"), `${route} missing expected brand HTML`);
  }

  const autoUnauth = await fetch(`${BASE_URL}/api/superadmin/automations`);
  assert.equal(autoUnauth.status, 401);

  const n8nUnauth = await fetch(`${BASE_URL}/api/webhooks/n8n`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ channel: "instagram", phone: "9999999999", name: "Unauthorized" }),
  });
  assert.equal(n8nUnauth.status, 401);

  const secUnauth = await fetch(`${BASE_URL}/api/superadmin/auth/security`);
  assert.equal(secUnauth.status, 401);

  const forgotBadCaptcha = await fetch(`${BASE_URL}/api/superadmin/auth/forgot-password`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      email: "admin@rashirealestate.com",
      captchaToken: "tampered.token",
      captchaAnswer: "ZZZZZ",
    }),
  });
  assert.equal(forgotBadCaptcha.status, 400);

  const resetBadCaptcha = await fetch(`${BASE_URL}/api/superadmin/auth/reset-password`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      mode: "backup-code",
      email: "admin@rashirealestate.com",
      backupCode: "RSH-0000-0000",
      newPassword: "StrongPassword123",
      captchaToken: "tampered.token",
      captchaAnswer: "ZZZZZ",
    }),
  });
  assert.equal(resetBadCaptcha.status, 400);

  // OWASP checks: cross-origin CSRF rejection, unsigned cookie rejection, and security headers
  const crossSiteLogin = await fetch(`${BASE_URL}/api/superadmin/auth/login`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Origin: "https://evil-attacker.example",
    },
    body: JSON.stringify({ email: "admin@rashirealestate.com", password: "x" }),
  });
  assert.equal(crossSiteLogin.status, 403);

  const unsignedCookieInq = await fetch(`${BASE_URL}/api/inquiries`, {
    headers: { Cookie: "rashi_admin_session=forged-raw-token" },
  });
  const unsignedBody = await unsignedCookieInq.json();
  assert.equal(unsignedBody.role, "public");

  const homeHeaders = (await fetch(`${BASE_URL}/`)).headers;
  assert.ok(homeHeaders.get("content-security-policy"), "Missing Content-Security-Policy header");
  assert.ok(homeHeaders.get("strict-transport-security"), "Missing Strict-Transport-Security header");
});
