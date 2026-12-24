import fs from "fs";
import path from "path";
import sharp from "sharp";

const ROOT = process.cwd();
const RAW_PNG = path.join(ROOT, ".gemini_scratch_blockb_raw.png");
const BG_SRC = path.join(ROOT, "public", "assets", "projects", "aeirial-view.webp");
const OUT_WEBP = path.join(ROOT, "public", "assets", "floorplans", "block-b-floorplan-3d.webp");

async function main() {
  if (!fs.existsSync(RAW_PNG)) {
    throw new Error(`Missing raw plate: ${RAW_PNG}`);
  }
  const W = 1600;
  const H = 1040;

  const backdrop = await sharp(BG_SRC)
    .resize(W, H, { fit: "cover", position: "center" })
    .blur(12)
    .modulate({ brightness: 0.72, saturation: 0.82 })
    .toBuffer();

  const overlay = await sharp(RAW_PNG)
    .resize(W, H, { fit: "contain", background: { r: 0, g: 0, b: 0, alpha: 0 } })
    .toBuffer();

  await sharp(backdrop)
    .composite([{ input: overlay, gravity: "center" }])
    .webp({ quality: 88 })
    .toFile(OUT_WEBP);

  fs.unlinkSync(RAW_PNG);
  console.log(`[Block B Plate] Wrote ${OUT_WEBP} (${Math.round(fs.statSync(OUT_WEBP).size / 1024)} KB)`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
