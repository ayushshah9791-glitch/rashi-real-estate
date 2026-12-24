"""Part 2: Reusable Architectural Facade Kit (Fluted Pilasters, Mullions, Balconies & Balcony Planters)."""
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
    FLOOR_PITCH,
    M_CHR,
    M_ESPR,
    M_GLASS,
    M_PIL,
    M_STUC,
    add_box,
    add_cyl,
    commit_mesh,
    instance_kit_asset,
)


def build_floor_facade(
    short_b: str,
    floor_num: int,
    w: float,
    d: float,
    mats,
    kit: Dict[str, bpy.types.Object],
    flr_parent: bpy.types.Object,
):
    """
    Create `<short_b>_F<n>_Facade` and `<short_b>_F<n>_BalGlass` nodes under `flr_parent`
    with fluted Classical Doric columns, chhajja window sunshades, sliding glass mullions,
    stanchion balcony railings, and instanced Poly Haven potted balcony plants.
    """
    facade_parent = bpy.data.objects.new(f"{short_b}_F{floor_num}_Facade", None)
    bpy.context.scene.collection.objects.link(facade_parent)
    facade_parent.parent = flr_parent

    bm_ext = bmesh.new()
    # Structural slab + proud cornice fascia band
    add_box(bm_ext, M_STUC, w, 0.28, d, 0.0, 0.14, 0.0)
    add_box(bm_ext, M_PIL, w + 0.28, 0.16, d + 0.28, 0.0, 0.24, 0.0)

    # Fluted pilasters & Classical Doric capitals front and rear
    fin_xs = (-w * 0.36, -w * 0.12, w * 0.12, w * 0.36)
    for idx_x, fx in enumerate(fin_xs):
        mat_col = M_ESPR if idx_x % 2 == 0 else M_PIL
        for s_z in (-1.0, 1.0):
            pz = s_z * (d * 0.5 + 0.14)
            add_box(bm_ext, mat_col, 0.90, FLOOR_PITCH - 0.18, 0.44, fx, FLOOR_PITCH * 0.5, pz)
            if idx_x % 2 == 0:
                for sub in (-0.25, 0.0, 0.25):
                    add_box(bm_ext, M_ESPR, 0.11, FLOOR_PITCH - 0.24, 0.52, fx + sub, FLOOR_PITCH * 0.5, pz)
            else:
                add_box(bm_ext, M_PIL, 1.14, 0.22, 0.60, fx, FLOOR_PITCH - 0.12, pz)
                add_box(bm_ext, M_PIL, 1.08, 0.18, 0.56, fx, 0.28, pz)

    # Recessed window bays with projecting chhajja sunshades, sills & espresso mullions
    win_xs = (-w * 0.24, 0.0, w * 0.24)
    for wx in win_xs:
        for s_z in (-1.0, 1.0):
            wz = s_z * (d * 0.5 + 0.08)
            # Projecting top chhajja sunshade + bottom sill
            add_box(bm_ext, M_PIL, 2.75, 0.11, 0.48, wx, FLOOR_PITCH - 0.42, wz + s_z * 0.14)
            add_box(bm_ext, M_PIL, 2.65, 0.09, 0.30, wx, 0.62, wz + s_z * 0.06)
            # Outer jambs & center sliding mullion
            add_box(bm_ext, M_ESPR, 0.08, 1.56, 0.16, wx - 1.24, 1.44, wz)
            add_box(bm_ext, M_ESPR, 0.08, 1.56, 0.16, wx + 1.24, 1.44, wz)
            add_box(bm_ext, M_ESPR, 0.07, 1.52, 0.14, wx, 1.44, wz)
            add_box(bm_ext, M_ESPR, 2.52, 0.07, 0.14, wx, 1.92, wz)

    # Side facade fluted espresso fins + intermediate horizontal string courses
    for fz in (-d * 0.28, 0.0, d * 0.28):
        for s_x in (-1.0, 1.0):
            px = s_x * (w * 0.5 + 0.14)
            add_box(bm_ext, M_ESPR, 0.44, FLOOR_PITCH - 0.18, 0.96, px, FLOOR_PITCH * 0.5, fz)

    # Cantilevered balcony slabs, chrome stanchions, handrails & balcony planter boxes
    for b_idx, bx in enumerate((-w * 0.24, 0.0, w * 0.24)):
        for s_z in (-1.0, 1.0):
            bz = s_z * (d * 0.5 + 0.46)
            add_box(bm_ext, M_PIL, 3.38, 0.16, 0.98, bx, 0.18, bz)
            rail_z = s_z * (d * 0.5 + 0.89)
            add_box(bm_ext, M_CHR, 3.28, 0.06, 0.08, bx, 1.08, rail_z)
            for px_off in (-1.55, -0.52, 0.52, 1.55):
                add_cyl(bm_ext, M_CHR, 0.032, 0.032, 0.92, bx + px_off, 0.62, rail_z, segs=8)

    commit_mesh(f"{short_b}_F{floor_num}_FacadeMesh", bm_ext, mats, facade_parent, bevel_w=0.014)

    # Instance Poly Haven `potted_plant_01` onto alternating front & side courtyard balconies
    if "potted_plant_01" in kit:
        bx = -w * 0.24 if floor_num % 2 == 1 else w * 0.24
        instance_kit_asset(
            kit,
            "potted_plant_01",
            f"{short_b}_F{floor_num}_BalPlant",
            bx + 1.05,
            0.26,
            d * 0.5 + 0.52,
            scale=0.68,
            rot_z_deg=floor_num * 45.0,
            parent=facade_parent,
        )

    # Glass balustrade strips
    bm_bal = bmesh.new()
    for bx in (-w * 0.24, 0.0, w * 0.24):
        for s_z in (-1.0, 1.0):
            add_box(bm_bal, M_GLASS, 3.16, 0.82, 0.05, bx, 0.64, s_z * (d * 0.5 + 0.89))
    commit_mesh(f"{short_b}_F{floor_num}_BalGlass", bm_bal, mats, flr_parent, bevel_w=0.0)
