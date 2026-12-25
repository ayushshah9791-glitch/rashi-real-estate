import test from "node:test";
import assert from "node:assert/strict";

const BASE_URL = process.env.TEST_BASE_URL || "http://127.0.0.1:3005";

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

  const idemKey = `test-idem-${Date.now()}`;
  const payload = {
    source: "modal",
    name: "Test Buyer",
    phone: "9876543210",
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
});
