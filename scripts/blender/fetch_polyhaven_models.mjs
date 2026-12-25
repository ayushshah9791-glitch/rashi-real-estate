import fs from "fs";
import path from "path";

const MODELS = [
  "Sofa_01",
  "sofa_03",
  "modern_arm_chair_01",
  "coffee_table_round_01",
  "GothicBed_01",
  "throw_pillows_01",
  "dining_table",
  "dining_chair_02",
  "modern_wooden_cabinet",
  "painted_wooden_nightstand",
  "modern_ceiling_lamp_01",
  "Chandelier_01",
  "brass_diya_lantern",
  "vintage_electric_kettle",
  "brass_pot_01",
  "ceramic_pot",
  "pachira_aquatica_01",
  "potted_plant_01",
  "potted_plant_04",
  "jacaranda_tree",
  "shrub_01",
];

const OUT_ROOT = path.resolve("scripts/blender/assets/models");
fs.mkdirSync(OUT_ROOT, { recursive: true });

async function downloadFile(url, dest) {
  fs.mkdirSync(path.dirname(dest), { recursive: true });
  if (fs.existsSync(dest) && fs.statSync(dest).size > 0) return;
  const res = await fetch(url, { headers: { "User-Agent": "RashiRealEstate3D/1.0" } });
  if (!res.ok) throw new Error(`HTTP ${res.status} for ${url}`);
  const buf = Buffer.from(await res.arrayBuffer());
  fs.writeFileSync(dest, buf);
}

async function fetchModel(id) {
  const manifestUrl = `https://api.polyhaven.com/files/${id}`;
  const res = await fetch(manifestUrl, { headers: { "User-Agent": "RashiRealEstate3D/1.0" } });
  if (!res.ok) throw new Error(`Failed manifest ${id}: ${res.status}`);
  const json = await res.json();

  const gltfSection = json.gltf;
  if (!gltfSection) {
    console.warn(`[Skip] ${id} has no gltf section`);
    return;
  }
  const resKey = gltfSection["1k"] ? "1k" : Object.keys(gltfSection)[0];
  const entry = gltfSection[resKey]?.gltf;
  if (!entry || !entry.url) {
    console.warn(`[Skip] ${id} missing gltf.url`);
    return;
  }

  const destDir = path.join(OUT_ROOT, id);
  const gltfDest = path.join(destDir, `${id}.gltf`);
  await downloadFile(entry.url, gltfDest);

  if (entry.include) {
    for (const [relPath, fileObj] of Object.entries(entry.include)) {
      if (!fileObj?.url) continue;
      // Normalize relative paths safely inside destDir
      const target = path.join(destDir, relPath);
      await downloadFile(fileObj.url, target);
    }
  }
  console.log(`[OK] Downloaded Poly Haven CC0 ${id} (${resKey})`);
}

async function main() {
  for (const id of MODELS) {
    try {
      await fetchModel(id);
    } catch (err) {
      console.error(`[ERR] ${id}:`, err.message);
    }
  }
  console.log("Done fetching Poly Haven CC0 3D models into scripts/blender/assets/models/");
}

main();
