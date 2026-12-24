"""Part 1: Shree Tower Arrival Campus, Grand Gate Arch, Lathe Fountain, Shikhara Mandir & Botanicals."""
from __future__ import annotations

import json
import math
import sys
from pathlib import Path
from typing import Dict

import bmesh
import bpy

PARTS_DIR = Path(__file__).resolve().parent
if str(PARTS_DIR) not in sys.path:
    sys.path.insert(0, str(PARTS_DIR))

from common_kit import (
    M_CHR,
    M_ESPR,
    M_GOLD,
    M_LAMP,
    M_PIL,
    M_SLATE,
    M_STUC,
    M_TERR,
    M_TURF,
    M_VIT,
    M_WATER,
    STILT_H,
    add_box,
    add_cyl,
    add_lathe_profile,
    build_sculpted_courtyard_tree_mesh,
    clear_scene,
    commit_mesh,
    create_architectural_materials,
    cleanup_kit_templates,
    instance_kit_asset,
    prepare_polyhaven_kit,
    setup_cycles_world,
)

UNITS_JSON = PARTS_DIR.parent / "shree_units.json"


def build_campus(data: dict, mats, kit: Dict[str, bpy.types.Object], tree_mesh: bpy.types.Mesh):
    """Build `Campus_Courtyard` Empty containing detailed gate, mandir, fountain, stilts & flora."""
    campus_parent = bpy.data.objects.new("Campus_Courtyard", None)
    bpy.context.scene.collection.objects.link(campus_parent)

    bm = bmesh.new()

    # 1. Stepped Compound Podium & Herringbone Charcoal Arrival Drive
    add_box(bm, M_STUC, 66.0, 0.48, 32.0, 0.0, 0.24, 0.0)
    add_box(bm, M_PIL, 66.4, 0.12, 32.4, 0.0, 0.48, 0.0)
    add_box(bm, M_SLATE, 11.4, 0.10, 26.8, 0.0, 0.54, 6.2)
    # Granite kerb strips flanking driveway
    for kx in (-5.85, 5.85):
        add_box(bm, M_PIL, 0.34, 0.16, 26.2, kx, 0.56, 6.2)

    # 2. Grand Architectural Arrival Gate (Matches Real Shree Tower Front)
    for sx in (-4.8, 4.8):
        add_box(bm, M_PIL, 1.72, 4.10, 1.92, sx, 2.05, 14.2)
        add_box(bm, M_ESPR, 1.94, 0.34, 2.14, sx, 4.08, 14.2)
        add_box(bm, M_STUC, 1.98, 0.42, 2.18, sx, 0.26, 14.2)
        # Brass vertical trim inlay on gate piers
        add_box(bm, M_GOLD, 0.10, 3.25, 1.98, sx, 2.25, 14.2)

    # Cantilevered Dark Fascia (z_front = 14.2 + 3.44/2 = 15.92 -> fits scene signMesh cleanly)
    add_box(bm, M_SLATE, 13.6, 0.90, 3.44, 0.0, 4.28, 14.2)
    add_box(bm, M_GOLD, 13.8, 0.10, 3.56, 0.0, 4.74, 14.2)
    add_box(bm, M_LAMP, 11.8, 0.06, 0.18, 0.0, 3.81, 14.9)

    # Security cabin + red/white automated boom barrier inside gate
    add_box(bm, M_STUC, 2.1, 2.45, 2.1, -3.1, 1.72, 13.8)
    add_box(bm, M_ESPR, 2.35, 0.18, 2.35, -3.1, 2.98, 13.8)
    add_box(bm, M_GOLD, 3.6, 0.07, 0.07, -0.35, 1.48, 14.3)

    # 3. Perimeter Ashlar Compound Wall with Coping + Metallic Grille Bays + Turf Borders
    for sx in (-17.8, 17.8):
        add_box(bm, M_STUC, 23.4, 1.65, 0.44, sx, 1.08, 14.2)
        add_box(bm, M_ESPR, 23.6, 0.16, 0.56, sx, 1.94, 14.2)
        add_box(bm, M_TURF, 22.2, 0.52, 1.15, sx, 0.62, 15.15)
        # Rhythmic wall pilasters & wrought grille fins
        for p_off in range(-9, 10, 3):
            add_box(bm, M_PIL, 0.42, 2.10, 0.62, sx + p_off, 1.30, 14.2)

    # 4. Lathe-Revolved Ganesh Mandir Temple (Sacred Courtyard Focal Monument)
    add_box(bm, M_VIT, 4.6, 0.36, 4.6, 0.0, 0.66, -10.5)
    add_box(bm, M_PIL, 4.0, 0.24, 4.0, 0.0, 0.96, -10.5)
    # 4 Fluted Classical Temple Pillars
    for cx, cz in [(-1.42, -1.42), (1.42, -1.42), (-1.42, 1.42), (1.42, 1.42)]:
        add_lathe_profile(
            bm,
            M_PIL,
            [(0.28, 0.0), (0.28, 0.18), (0.19, 0.28), (0.17, 1.88), (0.24, 2.02), (0.27, 2.22)],
            cx,
            1.08,
            -10.5 + cz,
            segs=14,
        )
    # Mandir inner sanctum + glowing warm doorway
    add_box(bm, M_PIL, 2.15, 2.18, 2.15, 0.0, 2.17, -10.5)
    add_box(bm, M_LAMP, 0.95, 1.55, 0.12, 0.0, 1.88, -9.40)
    # Eaves chhajja + Lathe-Revolved Curved Parabolic Shikhara Dome & Kalash Spire
    add_box(bm, M_TERR, 3.85, 0.18, 3.85, 0.0, 3.36, -10.5)
    add_lathe_profile(
        bm,
        M_TERR,
        [(1.82, 0.0), (1.58, 0.45), (1.22, 1.05), (0.78, 1.68), (0.42, 2.12), (0.20, 2.32)],
        0.0,
        3.45,
        -10.5,
        segs=20,
    )
    # Golden Brass Amalaka + Kalash Finial
    add_lathe_profile(
        bm,
        M_GOLD,
        [(0.24, 0.0), (0.32, 0.16), (0.14, 0.34), (0.22, 0.56), (0.04, 1.05)],
        0.0,
        5.77,
        -10.5,
        segs=16,
    )

    # 5. Lathe-Turned 3-Tier Lotus Courtyard Fountain
    add_lathe_profile(
        bm,
        M_PIL,
        [(3.45, 0.0), (3.55, 0.52), (3.22, 0.56), (3.12, 0.18), (0.65, 0.18)],
        0.0,
        0.52,
        2.2,
        segs=32,
    )
    add_lathe_profile(
        bm,
        M_VIT,
        [(0.55, 0.0), (0.38, 0.45), (1.42, 0.72), (1.48, 0.86), (0.45, 0.88), (0.28, 1.48), (0.85, 1.66), (0.16, 1.88)],
        0.0,
        0.70,
        2.2,
        segs=28,
    )
    add_cyl(bm, M_WATER, 3.10, 3.10, 0.06, 0.0, 0.92, 2.2, segs=32)
    add_cyl(bm, M_GOLD, 3.48, 3.48, 0.08, 0.0, 1.04, 2.2, segs=32)

    # 6. Stilt Parking Columns with Chamfered Plinth Collars under Block A & Block B
    for blk in ("Block A", "Block B"):
        cfg = data["BLOCK_CONFIG"][blk]
        cx = -15.5 if blk == "Block A" else 15.5
        w, d = float(cfg["widthM"]), float(cfg["depthM"])
        for dx in (-w * 0.42, -w * 0.14, w * 0.14, w * 0.42):
            for dz in (-d * 0.42, 0.0, d * 0.42):
                add_box(bm, M_PIL, 0.68, STILT_H, 0.68, cx + dx, STILT_H * 0.5 + 0.35, dz)
                add_box(bm, M_STUC, 0.94, 0.30, 0.94, cx + dx, 0.50, dz)
                add_box(bm, M_PIL, 0.88, 0.18, 0.88, cx + dx, STILT_H + 0.24, dz)
        # Central Stilt Elevator + Stair Core Lobby
        add_box(bm, M_ESPR, 3.9, STILT_H, 5.5, cx, STILT_H * 0.5 + 0.35, 0.0)
        add_box(bm, M_LAMP, 1.65, 2.10, 0.10, cx, 1.55, 2.78)

    commit_mesh("Campus_Geometry", bm, mats, campus_parent, bevel_w=0.022)

    # 7. Instanced Sculpted Courtyard Trees & Poly Haven Shrubs / Planters
    tree_pts = [
        (-9.8, 11.2, 0.98, 15.0),
        (9.8, 11.2, 0.95, 125.0),
        (-7.4, -10.8, 1.08, 210.0),
        (7.4, -10.8, 1.00, 65.0),
        (-31.6, 9.8, 1.12, 42.0),
        (31.6, 9.8, 1.06, 190.0),
        (-31.6, -9.8, 1.04, 305.0),
        (31.6, -9.8, 1.08, 88.0),
    ]
    for idx, (tx, tz, sc, ang) in enumerate(tree_pts):
        if "jacaranda_tree_web" in kit:
            instance_kit_asset(
                kit, "jacaranda_tree_web", f"Campus_Tree_{idx}", tx, 0.48, tz,
                scale=sc, rot_z_deg=ang, parent=campus_parent
            )
        else:
            t_obj = bpy.data.objects.new(f"Campus_Tree_{idx}", tree_mesh)
            bpy.context.scene.collection.objects.link(t_obj)
            t_obj.location = (tx, -tz, 0.50)
            t_obj.scale = (sc, sc, sc)
            t_obj.rotation_euler = (0.0, 0.0, math.radians(ang))
            t_obj.parent = campus_parent

    # Instanced CC0 Poly Haven `shrub_01` hedgerows along compound borders & courtyard edges
    shrub_pts = [
        (-13.2, 15.25, 0.0),
        (-17.8, 15.25, 2.0),
        (-22.4, 15.25, -2.0),
        (13.2, 15.25, 0.0),
        (17.8, 15.25, -1.5),
        (22.4, 15.25, 2.0),
        (-5.0, 2.2, 90.0),
        (5.0, 2.2, 90.0),
    ]
    for idx, (sx, sz, ang) in enumerate(shrub_pts):
        instance_kit_asset(
            kit,
            "shrub_01",
            f"Campus_Shrub_{idx}",
            sx,
            0.52,
            sz,
            scale=(1.45, 1.65, 1.75),
            rot_z_deg=ang,
            parent=campus_parent,
        )

    return campus_parent


def render_preview(out_png: Path):
    scene = bpy.context.scene
    scene.render.resolution_x = 1024
    scene.render.resolution_y = 576
    sun_d = bpy.data.lights.new("CampSun", type="SUN")
    sun_d.energy = 3.2
    sun_o = bpy.data.objects.new("CampSun", sun_d)
    scene.collection.objects.link(sun_o)
    sun_o.rotation_euler = (math.radians(38), math.radians(-18), math.radians(32))

    cam_d = bpy.data.cameras.new("CampPreviewCam")
    cam_d.lens = 36
    cam_o = bpy.data.objects.new("CampPreviewCam", cam_d)
    scene.collection.objects.link(cam_o)
    cam_o.location = (9.5, -29.0, 8.2)
    direction = (0.0 - 9.5, -4.0 - (-29.0), 2.4 - 8.2)
    import mathutils
    cam_o.rotation_euler = mathutils.Vector(direction).to_track_quat("-Z", "Y").to_euler()
    scene.camera = cam_o
    scene.render.filepath = str(out_png)
    bpy.ops.render.render(write_still=True)


def main():
    data = json.loads(UNITS_JSON.read_text(encoding="utf-8"))
    clear_scene()
    setup_cycles_world(samples=12)
    mats = create_architectural_materials()
    kit = prepare_polyhaven_kit(["shrub_01", "potted_plant_01"])
    tree_mesh = build_sculpted_courtyard_tree_mesh(mats)
    build_campus(data, mats, kit, tree_mesh)
    cleanup_kit_templates()

    out_glb = PARTS_DIR / "part1_campus.glb"
    bpy.ops.export_scene.gltf(
        filepath=str(out_glb),
        export_format="GLB",
        export_apply=False,
        export_yup=True,
        export_image_format="WEBP",
        export_image_quality=76,
        export_draco_mesh_compression_enable=True,
        export_draco_mesh_compression_level=6,
    )
    print(f"[Part 1 Campus] Exported {out_glb} ({out_glb.stat().st_size // 1024} KB)")
    render_preview(PARTS_DIR / "preview_part1_campus.png")


if __name__ == "__main__":
    main()
