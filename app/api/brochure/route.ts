import { NextRequest, NextResponse } from "next/server";
import { getCmsData } from "@/lib/cms";
import { siteData } from "@/lib/data";
import { BLOCK_CONFIG, SHREE_TOWER_UNITS, unitsByBlockMap } from "@/lib/shreeTower3DData";
import { getOrCreateTraceparent, recordApiLatency, withServerCache } from "@/lib/server/ops";

function escapeHtml(val: string): string {
  return String(val)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

export async function GET(req: NextRequest) {
  const start = performance.now();
  const route = "/api/brochure";
  const traceparent = getOrCreateTraceparent(req);
  const blockParam = req.nextUrl.searchParams.get("block");
  const normalizedBlock = blockParam === "Block A" || blockParam === "Block B" ? blockParam : "all";

  const cms = await getCmsData();
  const { value: html } = await withServerCache(`brochure:${normalizedBlock}:${cms.updatedAt}`, 300_000, async () => {
    const units =
      normalizedBlock !== "all"
        ? unitsByBlockMap.get(normalizedBlock) ?? []
        : SHREE_TOWER_UNITS;

    const { brand, projects } = siteData;
    const { shree_tower } = projects;
    const companyName = cms.brand.company_name || brand.company_name;
    const reraNo = cms.brand.rera_registration || brand.rera_registration;
    const reraStatus = cms.brand.rera_status || brand.rera_status;
    const overview = cms.shree_tower.overview || shree_tower.overview;
    const siteAddr = cms.brand.site_address || shree_tower.location.full_address;
    const officeAddr = cms.brand.office_address || brand.contact.address.full_address;
    const phone1 = cms.brand.phone_primary || brand.contact.phone_primary;
    const phone2 = cms.brand.phone_secondary || brand.contact.phone_secondary;
    const email = cms.brand.email || brand.contact.email;

    const unitRows = units
      .map(
        (u) => `
      <tr>
        <td><strong>${escapeHtml(u.id)}</strong> (${escapeHtml(u.block)})</td>
        <td>${escapeHtml(u.bhk)}</td>
        <td>${u.sbuaSqFt.toLocaleString()} Sq. Ft.</td>
        <td>${escapeHtml(u.facing)}</td>
        <td>${u.rooms.map((r) => `${escapeHtml(r.name)} (${escapeHtml(r.dimensionsM)})`).join(", ")}</td>
      </tr>`
      )
      .join("");

    return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="UTF-8" />
<title>${escapeHtml(companyName)} — Shree Tower Official Dossier</title>
<style>
  body { font-family: Georgia, serif; color: #111214; background: #F6F3EC; margin: 40px; line-height: 1.55; }
  h1, h2 { margin: 0 0 8px; }
  .meta { font-family: monospace; font-size: 12px; color: #6E542B; margin-bottom: 24px; }
  .box { background: #FFFFFF; border: 1px solid #d4be98; padding: 18px; border-radius: 8px; margin-bottom: 24px; }
  table { width: 100%; border-collapse: collapse; background: #FFFFFF; font-family: Arial, sans-serif; font-size: 13px; }
  th, td { border: 1px solid #e2ddd3; padding: 10px; text-align: left; }
  th { background: #111214; color: #F6F3EC; }
</style>
</head>
<body>
  <div class="meta">${escapeHtml(companyName)} · ${escapeHtml(reraNo)} · ${escapeHtml(reraStatus)}</div>
  <h1>${escapeHtml(shree_tower.name)} — Official Project Dossier &amp; SBUA Schedule</h1>
  <p>${escapeHtml(overview)}</p>
  <div class="box">
    <strong>Project Site:</strong> ${escapeHtml(siteAddr)}<br/>
    <strong>Corporate Office:</strong> ${escapeHtml(officeAddr)}<br/>
    <strong>Direct Helpline:</strong> +91 ${escapeHtml(phone1)} / +91 ${escapeHtml(phone2)} | <strong>Email:</strong> ${escapeHtml(email)}<br/>
    <strong>Block A:</strong> ${escapeHtml(BLOCK_CONFIG["Block A"].subtitle)} | <strong>Block B:</strong> ${escapeHtml(BLOCK_CONFIG["Block B"].subtitle)}
  </div>
  <h2>Apartment Floor &amp; Room Schedule</h2>
  <table>
    <thead><tr><th>Unit</th><th>Config</th><th>SBUA</th><th>Facing</th><th>Room Dimensions</th></tr></thead>
    <tbody>${unitRows}</tbody>
  </table>
</body>
</html>`;
  });

  recordApiLatency(route, performance.now() - start, 200);
  return new NextResponse(html, {
    status: 200,
    headers: {
      "Content-Type": "text/html; charset=utf-8",
      "Content-Disposition": 'attachment; filename="Shree-Tower-Official-Dossier.html"',
      "Cache-Control": "public, max-age=300",
      "X-Robots-Tag": "noindex, nofollow, noarchive",
      "X-Content-Type-Options": "nosniff",
      traceparent,
    },
  });
}
