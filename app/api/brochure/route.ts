import { NextRequest, NextResponse } from "next/server";
import { siteData } from "@/lib/data";
import { BLOCK_CONFIG, SHREE_TOWER_UNITS } from "@/lib/shreeTower3DData";
import { recordApiLatency, withServerCache } from "@/lib/server/ops";

export async function GET(req: NextRequest) {
  const start = performance.now();
  const route = "/api/brochure";
  const blockParam = req.nextUrl.searchParams.get("block");
  const normalizedBlock = blockParam === "Block A" || blockParam === "Block B" ? blockParam : "all";

  const { value: html } = await withServerCache(`brochure:${normalizedBlock}`, 300_000, () => {
    const units =
      normalizedBlock !== "all"
        ? SHREE_TOWER_UNITS.filter((u) => u.block === normalizedBlock)
        : SHREE_TOWER_UNITS;

    const { brand, projects } = siteData;
    const { shree_tower } = projects;

    const unitRows = units
      .map(
        (u) => `
      <tr>
        <td><strong>${u.id}</strong> (${u.block})</td>
        <td>${u.bhk}</td>
        <td>${u.sbuaSqFt.toLocaleString()} Sq. Ft.</td>
        <td>${u.facing}</td>
        <td>${u.rooms.map((r) => `${r.name} (${r.dimensionsM})`).join(", ")}</td>
      </tr>`
      )
      .join("");

    return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="UTF-8" />
<title>${brand.company_name} — Shree Tower Official Dossier</title>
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
  <div class="meta">${brand.company_name} · ${brand.rera_registration} · ${brand.rera_status}</div>
  <h1>${shree_tower.name} — Official Project Dossier &amp; SBUA Schedule</h1>
  <p>${shree_tower.overview}</p>
  <div class="box">
    <strong>Project Site:</strong> ${shree_tower.location.full_address}<br/>
    <strong>Corporate Office:</strong> ${brand.contact.address.full_address}<br/>
    <strong>Direct Helpline:</strong> +91 ${brand.contact.phone_primary} / +91 ${brand.contact.phone_secondary} | <strong>Email:</strong> ${brand.contact.email}<br/>
    <strong>Block A:</strong> ${BLOCK_CONFIG["Block A"].subtitle} | <strong>Block B:</strong> ${BLOCK_CONFIG["Block B"].subtitle}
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
    },
  });
}
