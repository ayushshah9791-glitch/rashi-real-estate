"""Measure bounding boxes & mesh counts of all downloaded CC0 Poly Haven glTF models."""
import json
from pathlib import Path
import bpy
from mathutils import Vector

MODELS_DIR = Path(__file__).resolve().parent / "assets" / "models"
OUT_JSON = MODELS_DIR / "bounds_cache.json"

results = {}
for folder in sorted(MODELS_DIR.iterdir()):
    if not folder.is_dir():
        continue
    gltf_file = folder / f"{folder.name}.gltf"
    if not gltf_file.exists():
        continue
    bpy.ops.wm.read_factory_settings(use_empty=True)
    bpy.ops.import_scene.gltf(filepath=str(gltf_file))
    bpy.context.view_layer.update()

    meshes = [o for o in bpy.data.objects if o.type == "MESH"]
    if not meshes:
        continue

    mins = Vector((1e9, 1e9, 1e9))
    maxs = Vector((-1e9, -1e9, -1e9))
    poly_count = 0
    for o in meshes:
        poly_count += len(o.data.polygons)
        mw = o.matrix_world
        for corner in o.bound_box:
            wc = mw @ Vector(corner)
            mins.x = min(mins.x, wc.x)
            mins.y = min(mins.y, wc.y)
            mins.z = min(mins.z, wc.z)
            maxs.x = max(maxs.x, wc.x)
            maxs.y = max(maxs.y, wc.y)
            maxs.z = max(maxs.z, wc.z)

    size = maxs - mins
    results[folder.name] = {
        "gltf": str(gltf_file),
        "mesh_count": len(meshes),
        "poly_count": poly_count,
        "min": [round(mins.x, 4), round(mins.y, 4), round(mins.z, 4)],
        "max": [round(maxs.x, 4), round(maxs.y, 4), round(maxs.z, 4)],
        "size": [round(size.x, 4), round(size.y, 4), round(size.z, 4)],
    }
    print(f"{folder.name}: size={results[folder.name]['size']} minZ={mins.z:.3f} polys={poly_count}")

OUT_JSON.write_text(json.dumps(results, indent=2), encoding="utf-8")
print("Wrote", OUT_JSON)
