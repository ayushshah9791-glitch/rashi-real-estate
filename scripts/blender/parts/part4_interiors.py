"""Part 4: Partitioned Luxury Apartment Interiors Furnished with Real CC0 Poly Haven 3D Models."""
from __future__ import annotations

import json
import sys
from pathlib import Path
from typing import Dict

import bmesh
import bpy

PARTS_DIR = Path(__file__).resolve().parent
if str(PARTS_DIR) not in sys.path:
    sys.path.insert(0, str(PARTS_DIR))

from common_kit import (
    M_BATH,
    M_CERAMIC,
    M_CHR,
    M_CRIM,
    M_ESPR,
    M_GLASS,
    M_GOLD,
    M_GRAN,
    M_LAMP,
    M_OAK,
    M_PIL,
    M_PILW,
    M_RUG,
    M_SLATE,
    M_SOFA,
    M_STUC,
    M_TURF,
    M_VIT,
    add_box,
    add_cyl,
    add_lathe_profile,
    add_rounded_cushion,
    clear_scene,
    commit_mesh,
    cleanup_kit_templates,
    create_architectural_materials,
    instance_kit_asset,
    prepare_polyhaven_kit,
    setup_cycles_world,
)

UNITS_JSON = PARTS_DIR.parent / "shree_units.json"
INTERIOR_KIT_NAMES = [
    "Sofa_01",
    "modern_arm_chair_01",
    "coffee_table_round_01",
    "GothicBed_01",
    "throw_pillows_01",
    "dining_table",
    "dining_chair_02",
    "modern_wooden_cabinet",
    "painted_wooden_nightstand",
    "brass_diya_lantern",
    "vintage_electric_kettle",
    "brass_pot_01",
    "potted_plant_01",
]


def populate_wing_interior(
    blk: str,
    data: dict,
    mats,
    kit: Dict[str, bpy.types.Object],
    int_parent: bpy.types.Object,
    name_prefix: str,
    wall_h: float = 1.08,
    include_corridor: bool = False,
):
    """Build partitioned walls, custom sculpted beds/kitchens/baths AND instanced Poly Haven furniture."""
    bm_shell = bmesh.new()
    units = [u for u in data["SHREE_TOWER_UNITS"] if u["block"] == blk]
    cfg = data["BLOCK_CONFIG"][blk]

    if include_corridor:
        bw, bd = float(cfg["widthM"]), float(cfg["depthM"])
        cw = float(cfg["corridorWidthM"])
        add_box(bm_shell, M_STUC, bw, 0.30, bd, 0.0, 0.15, 0.0)
        add_box(bm_shell, M_VIT, bw - 0.8, 0.06, cw, 0.0, 0.33, 0.0)
        add_box(bm_shell, M_ESPR, 3.6, wall_h, 3.2, -3.5, 0.3 + wall_h * 0.5, 0.0)

    by = 0.34
    for u_idx, u in enumerate(units):
        ux, uz = float(u["localX"]), float(u["localZ"])
        u_tag = f"{name_prefix}_{u.get('shortCode', u_idx)}"

        for r_idx, rm in enumerate(u["rooms"]):
            rx, rz = ux + float(rm["x"]), uz + float(rm["z"])
            rw = max(1.15, float(rm["width"]) - 0.12)
            rd = max(1.15, float(rm["depth"]) - 0.12)
            kind = rm["kind"]

            # Clean mitered plaster cutaway partition walls (zero corner overlap, open 45-deg visibility)
            if kind != "balcony":
                add_box(bm_shell, M_STUC, rw, wall_h, 0.11, rx, by + wall_h * 0.5, rz - rd * 0.48)
                add_box(bm_shell, M_STUC, 0.11, wall_h, max(0.2, rd - 0.11), rx - rw * 0.48, by + wall_h * 0.5, rz + 0.055)
                add_box(bm_shell, M_PIL, rw, 0.035, 0.12, rx, by + wall_h + 0.015, rz - rd * 0.48)
                add_box(bm_shell, M_PIL, 0.12, 0.035, max(0.2, rd - 0.11), rx - rw * 0.48, by + wall_h + 0.015, rz + 0.055)

            if kind == "living":
                add_box(bm_shell, M_VIT, rw * 0.92, 0.05, rd * 0.92, rx, by, rz)
                add_box(bm_shell, M_RUG, rw * 0.58, 0.025, rd * 0.48, rx, by + 0.035, rz + rd * 0.04)
                # Wall-mounted UHD TV proportioned within cutaway wall height
                add_box(bm_shell, M_SLATE, min(1.25, rw * 0.45), 0.54, 0.045, rx, by + 0.72, rz + rd * 0.40)

                # Real Poly Haven Living Room Ensemble
                instance_kit_asset(
                    kit, "Sofa_01", f"{u_tag}_Sofa_{r_idx}", rx, by + 0.04, rz - rd * 0.24,
                    scale=(min(1.0, (rw * 0.65) / 1.57), 0.95, 0.95), rot_z_deg=0.0, parent=int_parent
                )
                instance_kit_asset(
                    kit, "coffee_table_round_01", f"{u_tag}_CoffeeTbl_{r_idx}", rx + 0.05, by + 0.04, rz + rd * 0.03,
                    scale=0.52, rot_z_deg=15.0, parent=int_parent
                )
                instance_kit_asset(
                    kit, "modern_arm_chair_01", f"{u_tag}_ArmChair_{r_idx}", rx - rw * 0.26, by + 0.04, rz + rd * 0.06,
                    scale=0.72, rot_z_deg=55.0, parent=int_parent
                )
                instance_kit_asset(
                    kit, "modern_wooden_cabinet", f"{u_tag}_MediaCab_{r_idx}", rx, by + 0.04, rz + rd * 0.36,
                    scale=(min(0.68, (rw * 0.58) / 2.44), 0.68, 0.72), rot_z_deg=180.0, parent=int_parent
                )
                if "potted_plant_01" in kit:
                    instance_kit_asset(
                        kit, "potted_plant_01", f"{u_tag}_LivPlant_{r_idx}", rx + rw * 0.34, by + 0.04, rz - rd * 0.28,
                        scale=0.65, rot_z_deg=25.0, parent=int_parent
                    )

            elif kind == "dining":
                add_box(bm_shell, M_VIT, rw * 0.90, 0.05, rd * 0.90, rx, by, rz)
                sx = min(0.56, (rw * 0.58) / 2.25)
                sy = min(0.56, (rd * 0.42) / 1.39)
                instance_kit_asset(
                    kit, "dining_table", f"{u_tag}_DinTbl_{r_idx}", rx, by + 0.04, rz,
                    scale=(sx, sy, 0.84), rot_z_deg=0.0, parent=int_parent
                )
                chair_pts = [(-0.34, -0.52, 0.0), (0.34, -0.52, 0.0), (-0.34, 0.52, 180.0), (0.34, 0.52, 180.0)]
                for c_idx, (cdx, cdz, cang) in enumerate(chair_pts):
                    instance_kit_asset(
                        kit, "dining_chair_02", f"{u_tag}_DChair_{r_idx}_{c_idx}", rx + cdx, by + 0.04, rz + cdz,
                        scale=0.82, rot_z_deg=cang, parent=int_parent
                    )

            elif kind == "bedroom":
                add_box(bm_shell, M_OAK, rw * 0.92, 0.05, rd * 0.92, rx, by, rz)
                has_wardrobe = rw > 2.60
                bw = min(1.42, rw * 0.48)
                bd = min(1.78, rd * 0.54)
                bed_x = rx - (0.16 if has_wardrobe else 0.0)
                add_rounded_cushion(bm_shell, M_RUG, bw + 0.40, 0.025, bd + 0.34, bed_x, by + 0.028, rz + 0.06, bevel_r=0.012)
                if "GothicBed_01" in kit:
                    instance_kit_asset(
                        kit, "GothicBed_01", f"{u_tag}_Bed_{r_idx}", bed_x, by + 0.04, rz + 0.06,
                        scale=(bw / 1.5058, bd / 2.0423, 0.72), rot_z_deg=0.0, parent=int_parent
                    )
                    if "throw_pillows_01" in kit:
                        instance_kit_asset(
                            kit, "throw_pillows_01", f"{u_tag}_Pillows_{r_idx}", bed_x, by + 0.48, rz - bd * 0.24,
                            scale=0.64, rot_z_deg=0.0, parent=int_parent
                        )
                else:
                    add_box(bm_shell, M_ESPR, bw + 0.06, 0.22, bd + 0.06, bed_x, by + 0.14, rz + 0.08)
                    add_rounded_cushion(bm_shell, M_SOFA, bw - 0.04, 0.22, bd - 0.06, bed_x, by + 0.34, rz + 0.08, bevel_r=0.05)

                if has_wardrobe:
                    add_box(bm_shell, M_OAK, 0.32, min(0.95, wall_h - 0.10), rd * 0.36, rx + rw * 0.39, by + 0.50, rz - rd * 0.14)
                    add_box(bm_shell, M_GOLD, 0.035, 0.36, 0.035, rx + rw * 0.39 - 0.17, by + 0.52, rz - rd * 0.14)

                # Real Poly Haven Nightstand + Lamp beside bed
                instance_kit_asset(
                    kit, "painted_wooden_nightstand", f"{u_tag}_NStand_{r_idx}", bed_x - bw * 0.62, by + 0.04, rz - bd * 0.30,
                    scale=0.76, rot_z_deg=0.0, parent=int_parent
                )
                instance_kit_asset(
                    kit, "brass_diya_lantern", f"{u_tag}_BedLamp_{r_idx}", bed_x - bw * 0.62, by + 0.51, rz - bd * 0.30,
                    scale=0.90, rot_z_deg=0.0, parent=int_parent
                )

            elif kind == "kitchen":
                add_box(bm_shell, M_VIT, rw * 0.90, 0.05, rd * 0.90, rx, by, rz)
                # Emerald granite L-counter + chrome undermount basin + lathe gooseneck tap + hob
                add_box(bm_shell, M_ESPR, rw * 0.74, 0.66, 0.50, rx, by + 0.34, rz - rd * 0.28)
                add_box(bm_shell, M_GRAN, rw * 0.78, 0.06, 0.54, rx, by + 0.69, rz - rd * 0.28)
                add_box(bm_shell, M_ESPR, 0.48, 0.66, rd * 0.52, rx - rw * 0.26, by + 0.34, rz + 0.06)
                add_box(bm_shell, M_GRAN, 0.52, 0.06, rd * 0.56, rx - rw * 0.26, by + 0.69, rz + 0.06)
                # Stainless sink + tap + induction burner top + Poly Haven Kettle & Brass Pot
                add_box(bm_shell, M_CHR, 0.44, 0.04, 0.34, rx + 0.16, by + 0.72, rz - rd * 0.28)
                add_cyl(bm_shell, M_CHR, 0.028, 0.018, 0.26, rx + 0.16, by + 0.85, rz - rd * 0.40, segs=8)
                add_box(bm_shell, M_SLATE, 0.36, 0.04, 0.44, rx - rw * 0.26, by + 0.73, rz + 0.06)
                if "vintage_electric_kettle" in kit:
                    instance_kit_asset(
                        kit, "vintage_electric_kettle", f"{u_tag}_Kettle_{r_idx}", rx - 0.18, by + 0.72, rz - rd * 0.28,
                        scale=0.85, rot_z_deg=28.0, parent=int_parent
                    )
                if "brass_pot_01" in kit:
                    instance_kit_asset(
                        kit, "brass_pot_01", f"{u_tag}_Pot_{r_idx}", rx - rw * 0.26, by + 0.75, rz + 0.06,
                        scale=0.78, rot_z_deg=15.0, parent=int_parent
                    )

            elif kind == "bath":
                add_box(bm_shell, M_BATH, rw * 0.90, 0.05, rd * 0.90, rx, by, rz)
                add_box(bm_shell, M_ESPR, rw * 0.52, 0.48, 0.36, rx, by + 0.26, rz - rd * 0.22)
                # Lathe ceramic basin + chrome tap + mirror + porcelain WC
                add_lathe_profile(
                    bm_shell, M_CERAMIC, [(0.12, 0.0), (0.20, 0.08), (0.22, 0.15), (0.19, 0.15)],
                    rx, by + 0.50, rz - rd * 0.22, segs=16
                )
                add_box(bm_shell, M_LAMP, 0.48, 0.42, 0.03, rx, by + 0.80, rz - rd * 0.38)
                add_lathe_profile(
                    bm_shell, M_CERAMIC, [(0.15, 0.0), (0.18, 0.22), (0.20, 0.38), (0.16, 0.39)],
                    rx - rw * 0.24, by + 0.04, rz + rd * 0.14, segs=14
                )
                add_box(bm_shell, M_GLASS, 0.04, min(0.95, wall_h - 0.08), rd * 0.54, rx + rw * 0.26, by + 0.50, rz)

            elif kind == "puja":
                add_box(bm_shell, M_VIT, rw * 0.88, 0.05, rd * 0.88, rx, by, rz)
                add_box(bm_shell, M_OAK, 0.72, 0.74, 0.46, rx, by + 0.39, rz - rd * 0.16)
                instance_kit_asset(
                    kit, "brass_diya_lantern", f"{u_tag}_PujaLamp_{r_idx}", rx, by + 0.76, rz - rd * 0.16,
                    scale=1.18, rot_z_deg=0.0, parent=int_parent
                )

            elif kind == "balcony":
                add_box(bm_shell, M_TURF, rw * 0.86, 0.04, rd * 0.86, rx, by, rz)
                instance_kit_asset(
                    kit, "potted_plant_01", f"{u_tag}_BalcPlant_{r_idx}", rx - rw * 0.22, by + 0.03, rz,
                    scale=0.66, rot_z_deg=(r_idx * 40.0), parent=int_parent
                )

    commit_mesh(f"{name_prefix}_ShellFurn", bm_shell, mats, int_parent, bevel_w=0.012)


def export_standalone_wing_glb(blk: str, out_path: Path, data: dict, mats, kit):
    clear_scene()
    setup_cycles_world(samples=12)
    mats = create_architectural_materials()
    kit = prepare_polyhaven_kit(INTERIOR_KIT_NAMES)

    root = bpy.data.objects.new(blk.replace(" ", "_") + "_Root", None)
    bpy.context.scene.collection.objects.link(root)
    populate_wing_interior(
        blk=blk,
        data=data,
        mats=mats,
        kit=kit,
        int_parent=root,
        name_prefix=blk.replace(" ", ""),
        wall_h=1.08,
        include_corridor=True,
    )
    cleanup_kit_templates()

    # Keep standalone interior GLBs compact (<= 2.5 MB) for mobile caching
    for img in bpy.data.images:
        if img.size[0] > 256 or img.size[1] > 256:
            try:
                img.scale(256, 256)
            except Exception:
                pass

    out_path.parent.mkdir(parents=True, exist_ok=True)
    bpy.ops.export_scene.gltf(
        filepath=str(out_path.resolve()),
        export_format="GLB",
        use_selection=False,
        export_apply=False,
        export_yup=True,
        export_texcoords=True,
        export_normals=True,
        export_materials="EXPORT",
        export_image_format="WEBP",
        export_image_quality=68,
        export_draco_mesh_compression_enable=True,
        export_draco_mesh_compression_level=7,
    )
    print(f"[Part 4 Wing GLB] Exported {out_path} ({out_path.stat().st_size // 1024} KB)")


def render_interior_closeup(data: dict, out_png: Path):
    clear_scene()
    setup_cycles_world(samples=12)
    mats = create_architectural_materials()
    kit = prepare_polyhaven_kit(INTERIOR_KIT_NAMES)

    root = bpy.data.objects.new("PreviewWing", None)
    bpy.context.scene.collection.objects.link(root)
    populate_wing_interior("Block A", data, mats, kit, root, "PrevA", wall_h=1.08, include_corridor=True)

    scene = bpy.context.scene
    scene.render.resolution_x = 1024
    scene.render.resolution_y = 576

    sun_d = bpy.data.lights.new("IntSun", type="SUN")
    sun_d.energy = 3.4
    sun_o = bpy.data.objects.new("IntSun", sun_d)
    scene.collection.objects.link(sun_o)
    sun_o.rotation_euler = (math.radians(34), math.radians(-22), math.radians(28))

    import mathutils
    cam_d = bpy.data.cameras.new("IntCloseupCam")
    cam_d.lens = 32
    cam_o = bpy.data.objects.new("IntCloseupCam", cam_d)
    scene.collection.objects.link(cam_o)
    # Focus closeup directly onto Unit A (corner 8.2, -5.3 in Three.js -> Blender y=+5.3)
    cam_o.location = (13.8, 12.2, 6.2)
    target = mathutils.Vector((7.5, 5.2, 1.0))
    cam_o.rotation_euler = (target - cam_o.location).to_track_quat("-Z", "Y").to_euler()
    scene.camera = cam_o
    scene.render.filepath = str(out_png)
    bpy.ops.render.render(write_still=True)


if __name__ == "__main__":
    import math
    data = json.loads(UNITS_JSON.read_text(encoding="utf-8"))
    out_root = PARTS_DIR.parent.parent.parent / "public" / "models"
    export_standalone_wing_glb("Block A", out_root / "block-a-floor.glb", data, None, None)
    export_standalone_wing_glb("Block B", out_root / "block-b-floor.glb", data, None, None)
    render_interior_closeup(data, PARTS_DIR / "preview_part4_interior.png")
