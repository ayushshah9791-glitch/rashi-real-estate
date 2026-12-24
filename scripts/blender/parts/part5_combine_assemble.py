"""Part 5: Combine Campus + Facade + Rooftops + Poly Haven Furnished Interiors -> shree-tower-exterior.glb"""
from __future__ import annotations

import argparse
import json
import math
import sys
from pathlib import Path

import bpy
import mathutils

PARTS_DIR = Path(__file__).resolve().parent
if str(PARTS_DIR) not in sys.path:
    sys.path.insert(0, str(PARTS_DIR))

from common_kit import (
    FLOOR_PITCH,
    STILT_H,
    build_sculpted_courtyard_tree_mesh,
    clear_scene,
    cleanup_kit_templates,
    create_architectural_materials,
    prepare_polyhaven_kit,
    setup_cycles_world,
)
from part1_campus import build_campus
from part2_facade_kit import build_floor_facade
from part3_rooftop import build_block_rooftop
from part4_interiors import INTERIOR_KIT_NAMES, populate_wing_interior

UNITS_JSON = PARTS_DIR.parent / "shree_units.json"


def parse_args():
    argv = sys.argv[sys.argv.index("--") + 1 :] if "--" in sys.argv else []
    p = argparse.ArgumentParser()
    p.add_argument("--out-glb", default="public/models/shree-tower-exterior.glb")
    p.add_argument("--samples", type=int, default=24)
    p.add_argument("--preview", action="store_true")
    return p.parse_args(argv)


def main():
    args = parse_args()
    data = json.loads(UNITS_JSON.read_text(encoding="utf-8"))

    clear_scene()
    setup_cycles_world(samples=args.samples)
    mats = create_architectural_materials()

    wanted = list(dict.fromkeys(INTERIOR_KIT_NAMES + ["shrub_01"]))
    kit = prepare_polyhaven_kit(wanted)
    tree_mesh = build_sculpted_courtyard_tree_mesh(mats)

    # 1. Campus courtyard, gate, Ganesh Mandir, Lotus Fountain, stilts & trees
    build_campus(data, mats, kit, tree_mesh)

    # 2. Both wings (Block A & Block B) x 6 floors + Rooftop Terrace Gardens
    for blk in ("Block A", "Block B"):
        cfg = data["BLOCK_CONFIG"][blk]
        wing_x = -15.5 if blk == "Block A" else 15.5
        w, d = float(cfg["widthM"]), float(cfg["depthM"])
        short_b = "BlockA" if blk == "Block A" else "BlockB"

        for f in range(1, 7):
            flr_parent = bpy.data.objects.new(f"{short_b}_Floor_{f}", None)
            bpy.context.scene.collection.objects.link(flr_parent)
            flr_parent.location = (wing_x, 0.0, STILT_H + 0.35 + (f - 1) * FLOOR_PITCH)

            build_floor_facade(short_b, f, w, d, mats, kit, flr_parent)

            int_parent = bpy.data.objects.new(f"{short_b}_F{f}_Interior", None)
            bpy.context.scene.collection.objects.link(int_parent)
            int_parent.parent = flr_parent
            populate_wing_interior(
                blk=blk,
                data=data,
                mats=mats,
                kit=kit,
                int_parent=int_parent,
                name_prefix=f"{short_b}F{f}",
                wall_h=0.98,
                include_corridor=False,
            )

        roof_y = STILT_H + 0.35 + 6 * FLOOR_PITCH
        build_block_rooftop(short_b, w, d, wing_x, roof_y, mats, kit)

    cleanup_kit_templates()

    # 3. Export complete Draco-compressed Twin-Wing + Instanced Poly Haven Exterior GLB
    out_glb = Path(args.out_glb).resolve()
    out_glb.parent.mkdir(parents=True, exist_ok=True)
    bpy.ops.export_scene.gltf(
        filepath=str(out_glb),
        export_format="GLB",
        use_selection=False,
        export_apply=False,
        export_yup=True,
        export_texcoords=True,
        export_normals=True,
        export_materials="EXPORT",
        export_image_format="WEBP",
        export_image_quality=76,
        export_draco_mesh_compression_enable=True,
        export_draco_mesh_compression_level=6,
    )
    print(f"[Part 5 Complete Exterior GLB] Exported {out_glb} ({out_glb.stat().st_size // 1024} KB)")

    if args.preview:
        scene = bpy.context.scene
        scene.render.resolution_x = 1024
        scene.render.resolution_y = 576
        sun_d = bpy.data.lights.new("ExtSun", type="SUN")
        sun_d.energy = 3.2
        sun_o = bpy.data.objects.new("ExtSun", sun_d)
        scene.collection.objects.link(sun_o)
        sun_o.rotation_euler = (math.radians(35), math.radians(-20), math.radians(30))

        cam_d = bpy.data.cameras.new("ExtPreviewCam")
        cam_d.lens = 34
        cam_o = bpy.data.objects.new("ExtPreviewCam", cam_d)
        scene.collection.objects.link(cam_o)
        cam_o.location = (0.0, -56.0, 26.0)
        target = mathutils.Vector((0.0, 0.0, 9.5))
        cam_o.rotation_euler = (target - cam_o.location).to_track_quat("-Z", "Y").to_euler()
        scene.camera = cam_o
        prev_png = PARTS_DIR / "preview_full_exterior.png"
        scene.render.filepath = str(prev_png)
        bpy.ops.render.render(write_still=True)


if __name__ == "__main__":
    main()
