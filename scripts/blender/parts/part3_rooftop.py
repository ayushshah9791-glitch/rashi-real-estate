"""Part 3: Shree Tower Rooftop Terrace Garden, Terracotta Gables, Pergola & Rooftop Furniture."""
from __future__ import annotations

import sys
from pathlib import Path
from typing import Dict

import bmesh
import bpy

PARTS_DIR = Path(__file__).resolve().parent
if str(PARTS_DIR) not in sys.path:
    sys.path.insert(0, str(PARTS_DIR))

from common_kit import (
    M_ESPR,
    M_LAMP,
    M_PIL,
    M_STUC,
    M_TERR,
    M_TURF,
    M_VIT,
    add_box,
    add_cyl,
    add_gable_prism,
    commit_mesh,
    instance_kit_asset,
)


def build_block_rooftop(
    short_b: str,
    w: float,
    d: float,
    wing_x: float,
    roof_y: float,
    mats,
    kit: Dict[str, bpy.types.Object],
):
    """Build `<short_b>_Roof/<short_b>_RoofMesh` with terracotta gables, pergola & Poly Haven flora."""
    roof_parent = bpy.data.objects.new(f"{short_b}_Roof", None)
    bpy.context.scene.collection.objects.link(roof_parent)
    roof_parent.location = (wing_x, 0.0, roof_y)

    roof_bundle = bpy.data.objects.new(f"{short_b}_RoofMesh", None)
    bpy.context.scene.collection.objects.link(roof_bundle)
    roof_bundle.parent = roof_parent

    bm = bmesh.new()
    # Structural roof slab + molded stone parapet coping
    add_box(bm, M_STUC, w + 0.72, 0.42, d + 0.72, 0.0, 0.21, 0.0)
    for px, pz, pw, pd in [
        (0.0, d * 0.5 + 0.16, w + 0.56, 0.34),
        (0.0, -d * 0.5 - 0.16, w + 0.56, 0.34),
        (w * 0.5 + 0.16, 0.0, 0.34, d + 0.56),
        (-w * 0.5 - 0.16, 0.0, 0.34, d + 0.56),
    ]:
        add_box(bm, M_PIL, pw, 0.96, pd, px, 0.72, pz)
        add_box(bm, M_ESPR, pw + 0.08, 0.10, pd + 0.08, px, 1.24, pz)

    # Turf terrace garden + crisscross limestone paver walkways
    add_box(bm, M_TURF, w - 2.0, 0.16, d - 2.0, 0.0, 0.46, 0.0)
    add_box(bm, M_VIT, w - 2.2, 0.19, 1.65, 0.0, 0.48, 0.0)
    add_box(bm, M_VIT, 1.65, 0.19, d - 2.2, 0.0, 0.48, 0.0)

    # True Pitched Terracotta Pediment Gables + Ridge Caps (Matches Real Shree Tower Photo!)
    for gx in (-w * 0.34, w * 0.34):
        for gz in (-d * 0.5 + 0.12, d * 0.5 - 0.12):
            add_gable_prism(bm, M_TERR, 4.4, 1.98, 1.18, gx, 1.18, gz)
            add_box(bm, M_PIL, 4.78, 0.18, 1.34, gx, 1.12, gz)
            add_box(bm, M_TERR, 0.24, 0.16, 1.26, gx, 3.16, gz)

    # Central Elevator Machine Headroom + Louvered Pergola Terrace Lounge
    add_box(bm, M_ESPR, 4.5, 2.35, 3.9, 0.0, 1.48, 0.0)
    add_box(bm, M_STUC, 4.85, 0.22, 4.25, 0.0, 2.72, 0.0)

    # Timber Pergola Louver Pavilion on West Lawn
    px_c, pz_c = -w * 0.25, 3.8
    for p_dx in (-2.0, 2.0):
        for p_dz in (-1.4, 1.4):
            add_box(bm, M_ESPR, 0.18, 2.25, 0.18, px_c + p_dx, 1.68, pz_c + p_dz)
    for b_idx in range(-4, 5):
        add_box(bm, M_ESPR, 0.10, 0.14, 3.15, px_c + b_idx * 0.46, 2.82, pz_c)

    # Warm Rooftop Bollard Lights
    for bx in (-w * 0.30, -w * 0.15, w * 0.15, w * 0.30):
        add_cyl(bm, M_ESPR, 0.11, 0.13, 0.55, bx, 0.80, 1.28, segs=10)
        add_cyl(bm, M_LAMP, 0.09, 0.09, 0.16, bx, 1.14, 1.28, segs=10)

    commit_mesh(f"{short_b}_RoofStructure", bm, mats, roof_bundle, bevel_w=0.014)

    # Terrace Lounge Sculpted Poly Haven Chairs + Coffee Table + Potted Greenery
    instance_kit_asset(kit, "coffee_table_round_01", f"{short_b}_RoofTable", px_c, 0.57, pz_c, scale=0.58, parent=roof_bundle)
    instance_kit_asset(kit, "modern_arm_chair_01", f"{short_b}_RoofChairL", px_c - 1.05, 0.57, pz_c, scale=0.76, rot_z_deg=85.0, parent=roof_bundle)
    instance_kit_asset(kit, "modern_arm_chair_01", f"{short_b}_RoofChairR", px_c + 1.05, 0.57, pz_c, scale=0.76, rot_z_deg=-85.0, parent=roof_bundle)
    instance_kit_asset(kit, "potted_plant_01", f"{short_b}_RoofPlant1", w * 0.28, 0.57, 3.6, scale=0.82, rot_z_deg=35.0, parent=roof_bundle)
    instance_kit_asset(kit, "potted_plant_01", f"{short_b}_RoofPlant2", -w * 0.28, 0.57, -3.6, scale=0.82, rot_z_deg=140.0, parent=roof_bundle)

    return roof_parent
