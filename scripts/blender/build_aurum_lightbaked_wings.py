"""
AURUM-Style Bright Ivory Lightbaked Block A & Block B Cutaway Builder + Light Shell Exterior
------------------------------------------------------------------------------------------
Combines:
  - CAD wall & doorway cutout subtraction (adapted from 23f2005639/planTo3D & FloorplanToBlender3d)
  - Real CC0 Poly Haven .gltf furniture + bevelled cream bedding + granite kitchens
  - Cycles DIFFUSE (DIRECT + INDIRECT) Lightmap Baking -> lm-block-a.webp & lm-block-b.webp + aurum-meta.json
  - Stripped <2MB shree-tower-shell.glb (zero hidden unopened-floor interiors) for 60 FPS exterior orbit
"""
from __future__ import annotations

import json
import math
import sys
from pathlib import Path
from typing import Dict, List, Tuple

import bmesh
import bpy
import mathutils
from mathutils import Matrix
import numpy as np

BLENDER_DIR = Path(__file__).resolve().parent
PARTS_DIR = BLENDER_DIR / "parts"
ROOT_DIR = BLENDER_DIR.parent.parent
OUT_MODELS_DIR = ROOT_DIR / "public" / "models"
UNITS_JSON = BLENDER_DIR / "shree_units.json"

if str(PARTS_DIR) not in sys.path:
    sys.path.insert(0, str(PARTS_DIR))

from common_kit import (
    FLOOR_PITCH,
    STILT_H,
    add_box,
    add_lathe_profile,
    add_rounded_cushion,
    build_sculpted_courtyard_tree_mesh,
    clear_scene,
    cleanup_kit_templates,
    commit_mesh,
    create_architectural_materials,
    cube_uv,
    instance_kit_asset,
    prepare_polyhaven_kit,
)
from part1_campus import build_campus
from part2_facade_kit import build_floor_facade
from part3_rooftop import build_block_rooftop

INTERIOR_KIT_NAMES = [
    "Sofa_01",
    "modern_arm_chair_01",
    "coffee_table_round_01",
    "dining_table",
    "dining_chair_02",
    "modern_wooden_cabinet",
    "painted_wooden_nightstand",
    "brass_diya_lantern",
    "potted_plant_01",
]

WALL_H = 1.68
WALL_T = 0.11
DOOR_W = 0.92
DOOR_H = 1.56


def _srgb_encode(x: np.ndarray) -> np.ndarray:
    return np.where(x <= 0.0031308, 12.92 * x, 1.055 * np.power(np.maximum(x, 0.0), 1.0 / 2.4) - 0.055)


def _setup_aurum_cycles_world(samples: int = 36):
    scene = bpy.context.scene
    scene.render.engine = "CYCLES"
    scene.cycles.device = "CPU"
    scene.cycles.samples = samples
    scene.cycles.use_adaptive_sampling = True
    scene.cycles.use_denoising = True
    scene.cycles.max_bounces = 4
    scene.cycles.diffuse_bounces = 3
    try:
        scene.cycles.denoiser = "OPENIMAGEDENOISE"
    except Exception:
        pass
    scene.render.threads_mode = "FIXED"
    scene.render.threads = 12
    scene.view_settings.view_transform = "AgX"

    # Bright ivory photographic cyclorama sky (AURUM soft bounce ambience!)
    world = bpy.data.worlds.new("AurumStudioWorld")
    scene.world = world
    world.use_nodes = True
    wt = world.node_tree
    wt.nodes.clear()
    out = wt.nodes.new("ShaderNodeOutputWorld")
    bg = wt.nodes.new("ShaderNodeBackground")
    bg.inputs["Color"].default_value = (0.97, 0.96, 0.93, 1.0)
    bg.inputs["Strength"].default_value = 1.25
    wt.links.new(bg.outputs["Background"], out.inputs["Surface"])

    # Warm crisp directional sunlight angled across 45-degree cutaway
    sun_d = bpy.data.lights.new("AurumSun", type="SUN")
    sun_d.energy = 3.2
    sun_d.angle = math.radians(4.5)
    sun_d.color = (1.0, 0.96, 0.90)
    sun_o = bpy.data.objects.new("AurumSun", sun_d)
    scene.collection.objects.link(sun_o)
    sun_o.rotation_euler = (math.radians(42), math.radians(-18), math.radians(34))


def _create_aurum_materials():
    """Bright ivory architectural cutaway palette tuned for Cycles lightmap + Three.js."""
    mats = create_architectural_materials()
    # Customize indices cleanly:
    # 0 = Bright warm alabaster wall plaster, 2 = Crisp cap/trim off-white, 5 = Honey oak planks, 6 = Warm travertine marble
    def set_base(idx: int, rgba, rough=None):
        m = mats[idx]
        if not m or not m.use_nodes:
            return
        bsdf = m.node_tree.nodes.get("Principled BSDF")
        mix_node = next((n for n in m.node_tree.nodes if n.type == "MIX"), None)
        if mix_node:
            mix_node.inputs["B"].default_value = rgba
        elif bsdf:
            bsdf.inputs["Base Color"].default_value = rgba
        if bsdf and rough is not None:
            bsdf.inputs["Roughness"].default_value = rough

    set_base(0, (0.97, 0.96, 0.93, 1.0), 0.78)   # Bright alabaster plaster walls
    set_base(2, (0.99, 0.98, 0.96, 1.0), 0.42)   # Crisp ivory sill/top coping
    set_base(5, (0.88, 0.74, 0.56, 1.0), 0.45)   # Warm honey oak bedroom floors
    set_base(6, (0.96, 0.94, 0.90, 1.0), 0.24)   # Bright travertine hall/corridor
    set_base(10, (0.90, 0.95, 0.98, 1.0), 0.22)  # Pale ceramic bath tile
    return mats


def _clean_for_lightmap(ob: bpy.types.Object):
    """Weld seams, drop interior back-to-back faces & dissolve coplanar faces (adapted from planTo3D/bake.py)."""
    bm = bmesh.new()
    bm.from_mesh(ob.data)
    bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=0.001)
    bm.faces.ensure_lookup_table()
    seen, dead = {}, set()
    for f in bm.faces:
        c = f.calc_center_median()
        key = (round(c.x, 3), round(c.y, 3), round(c.z, 3), round(f.calc_area(), 4))
        g = seen.get(key)
        if g is not None and g.normal.dot(f.normal) < -0.99:
            dead.update((g, f))
        else:
            seen[key] = f
    if dead:
        bmesh.ops.delete(bm, geom=list(dead), context="FACES")
    bmesh.ops.dissolve_limit(
        bm, angle_limit=math.radians(0.6), verts=bm.verts, edges=bm.edges, delimit={"MATERIAL"}
    )
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    bm.to_mesh(ob.data)
    bm.free()


def _unwrap_lightmap(ob: bpy.types.Object):
    me = ob.data
    if "UVMap" not in me.uv_layers:
        me.uv_layers.new(name="UVMap")
    if "lm" in me.uv_layers:
        me.uv_layers.remove(me.uv_layers["lm"])
    lm = me.uv_layers.new(name="lm")
    me.uv_layers["UVMap"].active_render = True
    me.uv_layers.active = lm

    vl = bpy.context.view_layer
    for o in vl.objects:
        o.select_set(False)
    ob.select_set(True)
    vl.objects.active = ob
    bpy.ops.object.mode_set(mode="EDIT")
    bpy.ops.mesh.select_all(action="SELECT")
    bpy.ops.uv.smart_project(angle_limit=math.radians(66), island_margin=0.004)
    bpy.ops.object.mode_set(mode="OBJECT")
    me.uv_layers.active = me.uv_layers["UVMap"]


def _bake_and_denoise_lightmap(ob: bpy.types.Object, out_webp: Path, size: int = 1024, samples: int = 36) -> float:
    """Bake Cycles Direct+Indirect diffuse lighting -> denoised sRGB WebP lightmap -> return max lum."""
    img = bpy.data.images.new(f"lm_{ob.name}", size, size, alpha=True, float_buffer=True)
    added = []
    for m in ob.data.materials:
        if not m or not m.use_nodes:
            continue
        nt = m.node_tree
        for n in nt.nodes:
            n.select = False
        n = nt.nodes.new("ShaderNodeTexImage")
        n.image = img
        n.select = True
        nt.nodes.active = n
        added.append((nt, n))

    scene = bpy.context.scene
    scene.cycles.samples = samples
    scene.cycles.use_denoising = False

    vl = bpy.context.view_layer
    for o in vl.objects:
        o.select_set(False)
    ob.select_set(True)
    vl.objects.active = ob
    ob.data.uv_layers.active = ob.data.uv_layers["lm"]

    bpy.ops.object.bake(
        type="DIFFUSE",
        pass_filter={"DIRECT", "INDIRECT"},
        margin=6,
        use_clear=True,
        target="IMAGE_TEXTURES",
    )

    for nt, n in added:
        nt.nodes.remove(n)
    ob.data.uv_layers.active = ob.data.uv_layers["UVMap"]

    # Denoise island rims via 5-tap separable filter (planTo3D/blender/bake.py)
    px = np.empty(size * size * 4, np.float32)
    img.pixels.foreach_get(px)
    px = px.reshape(size, size, 4)
    rgb, a = px[..., :3], (px[..., 3] > 0.5).astype(np.float32)

    def blur(arr: np.ndarray) -> np.ndarray:
        k = np.array([1, 4, 6, 4, 1], np.float32) / 16.0
        arr = sum(np.roll(arr, i - 2, axis=0) * k[i] for i in range(5))
        return sum(np.roll(arr, i - 2, axis=1) * k[i] for i in range(5))

    shrink = lambda m: m * np.roll(m, 1, 0) * np.roll(m, -1, 0) * np.roll(m, 1, 1) * np.roll(m, -1, 1)
    core = shrink(shrink(a))
    for _ in range(3):
        cn, cd = blur(rgb * core[..., None]), blur(core)[..., None]
        rim = (a > 0.5) & (core < 0.5) & (cd[..., 0] > 0.02)
        rgb = np.where(rim[..., None], cn / np.maximum(cd, 1e-6), rgb)
        core = np.maximum(core, rim.astype(np.float32))
    num = blur(rgb * a[..., None])
    den = blur(a)[..., None]
    sm = np.where(den > 0.05, num / np.maximum(den, 1e-6), rgb)

    lum = sm[..., 0] * 0.2126 + sm[..., 1] * 0.7152 + sm[..., 2] * 0.0722
    vals = lum[a > 0.5]
    mx = float(np.percentile(vals, 99.5)) if vals.size else 1.0
    mx = max(mx, 1e-3)
    enc = _srgb_encode(np.clip(sm / mx, 0.0, 1.0))
    out_px = np.concatenate([enc, np.ones((size, size, 1), np.float32)], axis=2)

    out_img = bpy.data.images.new(out_webp.name, size, size, alpha=False)
    out_img.colorspace_settings.name = "Non-Color"
    out_img.pixels.foreach_set(out_px.astype(np.float32).ravel())
    out_img.filepath_raw = str(out_webp)
    out_img.file_format = "WEBP"
    out_img.save(filepath=str(out_webp))

    bpy.data.images.remove(img)
    bpy.data.images.remove(out_img)
    return round(mx, 4)


def _add_window_pane_only(
    bm_glass: bmesh.types.BMesh,
    mid_glass: int,
    x0: float,
    x1: float,
    z0: float,
    z1: float,
    y_base: float,
    hole_ratio: float = 0.45,
    hole_w: float = 1.35,
    sill_h: float = 0.62,
    head_h: float = 1.56,
):
    """Add ONLY the recessed glass pane inside the window opening (zero coplanar Z-fighting!)."""
    dx = abs(x1 - x0)
    dz = abs(z1 - z0)
    cx = 0.5 * (x0 + x1)
    cz = 0.5 * (z0 + z1)
    gh = max(0.25, head_h - sill_h)
    gy = y_base + sill_h + gh * 0.5
    if dx >= dz:
        if dx < hole_w + 0.35:
            return
        hx = min(max(x0, x1) - hole_w * 0.5 - 0.16, max(min(x0, x1) + hole_w * 0.5 + 0.16, min(x0, x1) + dx * hole_ratio))
        add_box(bm_glass, mid_glass, hole_w, gh, 0.03, hx, gy, cz)
    else:
        if dz < hole_w + 0.35:
            return
        hz = min(max(z0, z1) - hole_w * 0.5 - 0.16, max(min(z0, z1) + hole_w * 0.5 + 0.16, min(z0, z1) + dz * hole_ratio))
        add_box(bm_glass, mid_glass, 0.03, gh, hole_w, cx, gy, hz)


def _add_wall_with_opening(
    bm: bmesh.types.BMesh,
    mid_wall: int,
    mid_trim: int,
    mid_glass: int | None,
    x0: float,
    x1: float,
    z0: float,
    z1: float,
    y_base: float,
    h: float,
    hole_ratio: float = 0.45,
    hole_w: float = 0.92,
    sill_h: float = 0.0,
    head_h: float = 1.92,
):
    """
    Generate a clean wall segment along X (if dx > dz) or Z (if dz >= dx) with an open doorway or glazed window.
    Ensures every room flows seamlessly without closed dead boxes!
    """
    dx = abs(x1 - x0)
    dz = abs(z1 - z0)
    cx = 0.5 * (x0 + x1)
    cz = 0.5 * (z0 + z1)

    if dx >= dz:
        span = dx
        if span < hole_w + 0.35:
            add_box(bm, mid_wall, span, h, WALL_T, cx, y_base + h * 0.5, cz)
            add_box(bm, mid_trim, span, 0.03, WALL_T + 0.01, cx, y_base + h + 0.015, cz)
            return
        hx = min(max(x0, x1) - hole_w * 0.5 - 0.16, max(min(x0, x1) + hole_w * 0.5 + 0.16, min(x0, x1) + span * hole_ratio))
        hl, hr = hx - hole_w * 0.5, hx + hole_w * 0.5
        if hl > min(x0, x1) + 0.05:
            lw = hl - min(x0, x1)
            add_box(bm, mid_wall, lw, h, WALL_T, min(x0, x1) + lw * 0.5, y_base + h * 0.5, cz)
        if max(x0, x1) > hr + 0.05:
            rw = max(x0, x1) - hr
            add_box(bm, mid_wall, rw, h, WALL_T, hr + rw * 0.5, y_base + h * 0.5, cz)
        if sill_h > 0.05:
            add_box(bm, mid_wall, hole_w, sill_h, WALL_T, hx, y_base + sill_h * 0.5, cz)
        if h > head_h + 0.05:
            add_box(bm, mid_wall, hole_w, h - head_h, WALL_T, hx, y_base + head_h + (h - head_h) * 0.5, cz)
        # Continuous top alabaster cut cap
        add_box(bm, mid_trim, span, 0.03, WALL_T + 0.01, cx, y_base + h + 0.015, cz)
        if mid_glass is not None and sill_h > 0.05:
            add_box(bm, mid_glass, hole_w, head_h - sill_h, 0.03, hx, y_base + (sill_h + head_h) * 0.5, cz)
    else:
        span = dz
        if span < hole_w + 0.35:
            add_box(bm, mid_wall, WALL_T, h, span, cx, y_base + h * 0.5, cz)
            add_box(bm, mid_trim, WALL_T + 0.01, 0.03, span, cx, y_base + h + 0.015, cz)
            return
        hz = min(max(z0, z1) - hole_w * 0.5 - 0.16, max(min(z0, z1) + hole_w * 0.5 + 0.16, min(z0, z1) + span * hole_ratio))
        hl, hr = hz - hole_w * 0.5, hz + hole_w * 0.5
        if hl > min(z0, z1) + 0.05:
            lw = hl - min(z0, z1)
            add_box(bm, mid_wall, WALL_T, h, lw, cx, y_base + h * 0.5, min(z0, z1) + lw * 0.5)
        if max(z0, z1) > hr + 0.05:
            rw = max(z0, z1) - hr
            add_box(bm, mid_wall, WALL_T, h, rw, cx, y_base + h * 0.5, hr + rw * 0.5)
        if sill_h > 0.05:
            add_box(bm, mid_wall, WALL_T, sill_h, hole_w, cx, y_base + sill_h * 0.5, hz)
        if h > head_h + 0.05:
            add_box(bm, mid_wall, WALL_T, h - head_h, hole_w, cx, y_base + head_h + (h - head_h) * 0.5, hz)
        add_box(bm, mid_trim, WALL_T + 0.01, 0.03, span, cx, y_base + h + 0.015, cz)
        if mid_glass is not None and sill_h > 0.05:
            add_box(bm, mid_glass, 0.03, head_h - sill_h, hole_w, cx, y_base + (sill_h + head_h) * 0.5, hz)


def build_aurum_wing(blk: str, data: dict, samples: int = 36):
    clear_scene()
    _setup_aurum_cycles_world(samples=samples)
    mats = _create_aurum_materials()
    kit = prepare_polyhaven_kit(INTERIOR_KIT_NAMES)

    short_b = blk.replace(" ", "")
    root = bpy.data.objects.new(f"{short_b}_AurumRoot", None)
    bpy.context.scene.collection.objects.link(root)

    # Indices from create_architectural_materials:
    # 0=Stucco/Wall, 1=Espresso, 2=WhiteTrim, 4=Turf, 5=Oak, 6=Travertine, 7=Sofa, 8=Pillow, 9=Rug,
    # 10=Bath, 11=Granite, 12=CrimsonThrow, 13=Chrome, 14=Brass, 15=Slate, 16=Lamp, 17=Glass, 19=Ceramic
    M_WALL, M_ESPR, M_TRIM, M_TURF, M_OAK, M_TRAV, M_SOFA, M_PILW, M_RUG, M_BATH, M_GRAN, M_CRIM, M_CHR, M_GOLD, M_SLATE, M_LAMP, M_GLASS, M_CERAMIC = (
        0, 1, 2, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16, 17, 19
    )

    cfg = data["BLOCK_CONFIG"][blk]
    bw, bd = float(cfg["widthM"]), float(cfg["depthM"])
    cw = float(cfg["corridorWidthM"])
    units = [u for u in data["SHREE_TOWER_UNITS"] if u["block"] == blk]

    bm_arch = bmesh.new()
    bm_glass = bmesh.new()
    bm_custom_furn = bmesh.new()

    # Main structural slab & 2.55m / 2.40m Central Corridor + Lift Core
    add_box(bm_arch, M_WALL, bw, 0.28, bd, 0.0, 0.14, 0.0)
    add_box(bm_arch, M_TRAV, bw - 0.8, 0.05, cw, 0.0, 0.305, 0.0)
    # Dual Lifts & Staircase Enclosure matching CAD layout
    add_box(bm_arch, M_ESPR, 3.4, WALL_H * 0.9, 3.0, -3.4, 0.30 + WALL_H * 0.45, 0.0)
    add_box(bm_arch, M_TRIM, 3.5, 0.04, 3.1, -3.4, 0.30 + WALL_H * 0.92, 0.0)

    by = 0.33
    placed_walls = set()

    for u_idx, u in enumerate(units):
        ux, uz = float(u["localX"]), float(u["localZ"])
        u_tag = f"{short_b}_{u.get('shortCode', u_idx)}"

        for r_idx, rm in enumerate(u["rooms"]):
            rx, rz = ux + float(rm["x"]), uz + float(rm["z"])
            rw = max(1.15, float(rm["width"]))
            rd = max(1.15, float(rm["depth"]))
            kind = rm["kind"]

            # Clean wall envelope per room with real 0.92m doorways or 1.45m window openings
            if kind != "balcony":
                xL, xR = rx - rw * 0.5, rx + rw * 0.5
                zT, zB = rz - rd * 0.5, rz + rd * 0.5
                for wx0, wx1, wz0, wz1, ratio, sill in [
                    (xL, xR, zT, zT, 0.52, 0.0 if abs(zT) < 5.0 else 0.72),
                    (xL, xR, zB, zB, 0.48, 0.0 if abs(zB) < 5.0 else 0.72),
                    (xL, xL, zT, zB, 0.50, 0.0),
                ]:
                    sig = (round(wx0, 1), round(wx1, 1), round(wz0, 1), round(wz1, 1))
                    if sig in placed_walls:
                        continue
                    placed_walls.add(sig)
                    is_window = sill > 0.1
                    sill_val = 0.0 if not is_window else 0.62
                    _add_wall_with_opening(
                        bm_arch,
                        M_WALL,
                        M_TRIM,
                        None,
                        wx0,
                        wx1,
                        wz0,
                        wz1,
                        by,
                        WALL_H,
                        hole_ratio=ratio,
                        hole_w=1.35 if is_window else DOOR_W,
                        sill_h=sill_val,
                        head_h=1.56 if is_window else DOOR_H,
                    )
                    if is_window:
                        _add_window_pane_only(
                            bm_glass, M_GLASS, wx0, wx1, wz0, wz1, by,
                            hole_ratio=ratio, hole_w=1.35, sill_h=sill_val, head_h=1.56
                        )

            # Room Floor Finish + Poly Haven Furnishings
            if kind == "living":
                add_box(bm_arch, M_OAK, rw - 0.12, 0.04, rd - 0.12, rx, by, rz)
                add_box(bm_custom_furn, M_RUG, rw * 0.56, 0.025, rd * 0.46, rx, by + 0.032, rz + rd * 0.04)
                add_box(bm_custom_furn, M_SLATE, min(1.22, rw * 0.44), 0.56, 0.045, rx, by + 0.92, rz + rd * 0.39)

                instance_kit_asset(
                    kit, "Sofa_01", f"{u_tag}_Sofa_{r_idx}", rx, by + 0.03, rz - rd * 0.22,
                    scale=(min(0.98, (rw * 0.62) / 1.57), 0.92, 0.92), rot_z_deg=0.0, parent=root
                )
                instance_kit_asset(
                    kit, "coffee_table_round_01", f"{u_tag}_Coffee_{r_idx}", rx + 0.04, by + 0.03, rz + rd * 0.03,
                    scale=0.50, rot_z_deg=18.0, parent=root
                )
                instance_kit_asset(
                    kit, "modern_arm_chair_01", f"{u_tag}_Chair_{r_idx}", rx - rw * 0.25, by + 0.03, rz + rd * 0.06,
                    scale=0.70, rot_z_deg=55.0, parent=root
                )
                instance_kit_asset(
                    kit, "modern_wooden_cabinet", f"{u_tag}_Cred_{r_idx}", rx, by + 0.03, rz + rd * 0.35,
                    scale=(min(0.66, (rw * 0.56) / 2.44), 0.66, 0.72), rot_z_deg=180.0, parent=root
                )
                instance_kit_asset(
                    kit, "potted_plant_01", f"{u_tag}_Plant_{r_idx}", rx + rw * 0.32, by + 0.03, rz - rd * 0.28,
                    scale=0.64, rot_z_deg=30.0, parent=root
                )

            elif kind == "dining":
                add_box(bm_arch, M_TRAV, rw - 0.12, 0.04, rd - 0.12, rx, by, rz)
                sx = min(0.54, (rw * 0.55) / 2.25)
                sy = min(0.54, (rd * 0.40) / 1.39)
                instance_kit_asset(
                    kit, "dining_table", f"{u_tag}_DTbl_{r_idx}", rx, by + 0.03, rz,
                    scale=(sx, sy, 0.84), rot_z_deg=0.0, parent=root
                )
                for c_idx, (cdx, cdz, cang) in enumerate([(-0.32, -0.50, 0.0), (0.32, -0.50, 0.0), (-0.32, 0.50, 180.0), (0.32, 0.50, 180.0)]):
                    instance_kit_asset(
                        kit, "dining_chair_02", f"{u_tag}_DC_{r_idx}_{c_idx}", rx + cdx, by + 0.03, rz + cdz,
                        scale=0.80, rot_z_deg=cang, parent=root
                    )

            elif kind == "bedroom":
                add_box(bm_arch, M_OAK, rw - 0.12, 0.04, rd - 0.12, rx, by, rz)
                bw_u = min(1.56, rw * 0.54)
                bd_u = min(1.86, rd * 0.58)
                add_box(bm_custom_furn, M_ESPR, bw_u + 0.06, 0.22, bd_u + 0.06, rx, by + 0.14, rz + 0.06)
                add_rounded_cushion(bm_custom_furn, M_SOFA, bw_u - 0.04, 0.22, bd_u - 0.06, rx, by + 0.34, rz + 0.06, bevel_r=0.05)
                add_rounded_cushion(bm_custom_furn, M_CRIM, bw_u - 0.02, 0.08, bd_u * 0.42, rx, by + 0.46, rz + 0.34, bevel_r=0.03)
                add_box(bm_custom_furn, M_TRIM, bw_u + 0.14, 0.88, 0.10, rx, by + 0.62, rz - bd_u * 0.45)
                for px in (-0.34, 0.34):
                    add_rounded_cushion(bm_custom_furn, M_PILW, 0.42, 0.13, 0.28, rx + px, by + 0.49, rz - bd_u * 0.28, bevel_r=0.04)
                # Wardrobe flush along side wall
                add_box(bm_custom_furn, M_OAK, 0.36, 1.55, rd * 0.42, rx + rw * 0.29, by + 0.80, rz - rd * 0.10)
                instance_kit_asset(
                    kit, "painted_wooden_nightstand", f"{u_tag}_NSt_{r_idx}", rx - bw_u * 0.63, by + 0.03, rz - bd_u * 0.30,
                    scale=0.80, rot_z_deg=0.0, parent=root
                )
                instance_kit_asset(
                    kit, "brass_diya_lantern", f"{u_tag}_Lamp_{r_idx}", rx - bw_u * 0.63, by + 0.53, rz - bd_u * 0.30,
                    scale=0.92, rot_z_deg=0.0, parent=root
                )

            elif kind == "kitchen":
                add_box(bm_arch, M_TRAV, rw - 0.12, 0.04, rd - 0.12, rx, by, rz)
                add_box(bm_custom_furn, M_ESPR, rw * 0.72, 0.72, 0.50, rx, by + 0.38, rz - rd * 0.28)
                add_box(bm_custom_furn, M_GRAN, rw * 0.76, 0.06, 0.54, rx, by + 0.76, rz - rd * 0.28)
                add_box(bm_custom_furn, M_ESPR, 0.48, 0.72, rd * 0.48, rx - rw * 0.25, by + 0.38, rz + 0.06)
                add_box(bm_custom_furn, M_GRAN, 0.52, 0.06, rd * 0.52, rx - rw * 0.25, by + 0.76, rz + 0.06)
                add_box(bm_custom_furn, M_CHR, 0.42, 0.04, 0.34, rx + 0.16, by + 0.79, rz - rd * 0.28)
                add_box(bm_custom_furn, M_SLATE, 0.36, 0.04, 0.44, rx - rw * 0.25, by + 0.79, rz + 0.06)

            elif kind == "bath":
                add_box(bm_arch, M_BATH, rw - 0.12, 0.04, rd - 0.12, rx, by, rz)
                add_box(bm_custom_furn, M_ESPR, rw * 0.52, 0.52, 0.36, rx, by + 0.28, rz - rd * 0.22)
                add_lathe_profile(bm_custom_furn, M_CERAMIC, [(0.12, 0.0), (0.20, 0.08), (0.22, 0.15), (0.19, 0.15)], rx, by + 0.54, rz - rd * 0.22, segs=16)
                add_lathe_profile(bm_custom_furn, M_CERAMIC, [(0.15, 0.0), (0.18, 0.22), (0.20, 0.38), (0.16, 0.39)], rx - rw * 0.23, by + 0.03, rz + rd * 0.14, segs=14)

            elif kind == "puja":
                add_box(bm_arch, M_TRAV, rw - 0.14, 0.04, rd - 0.14, rx, by, rz)
                add_box(bm_custom_furn, M_OAK, 0.70, 0.76, 0.44, rx, by + 0.40, rz - rd * 0.15)
                instance_kit_asset(kit, "brass_diya_lantern", f"{u_tag}_Diya_{r_idx}", rx, by + 0.78, rz - rd * 0.15, scale=1.15, parent=root)

            elif kind == "balcony":
                add_box(bm_arch, M_TURF, rw - 0.14, 0.04, rd - 0.14, rx, by, rz)
                add_box(bm_glass, M_GLASS, rw - 0.16, 0.96, 0.05, rx, by + 0.50, rz + rd * 0.46)
                add_box(bm_custom_furn, M_CHR, rw - 0.16, 0.05, 0.07, rx, by + 1.00, rz + rd * 0.46)
                instance_kit_asset(kit, "potted_plant_01", f"{u_tag}_BPlt_{r_idx}", rx - rw * 0.22, by + 0.03, rz, scale=0.62, parent=root)

    # 1. Finalize unified lightmap mesh (`bake_<short_b>`) with clean welded UVs
    arch_obj = commit_mesh(f"bake_{short_b}", bm_arch, mats, parent=root, bevel_w=0.0)
    _clean_for_lightmap(arch_obj)
    _unwrap_lightmap(arch_obj)

    furn_obj = commit_mesh(f"{short_b}_CustomFurn", bm_custom_furn, mats, parent=root, bevel_w=0.01)
    glass_obj = commit_mesh(f"{short_b}_GlassPanels", bm_glass, mats, parent=root, bevel_w=0.0)

    # 2. Bake Cycles Global Illumination lightmap onto bake_<short_b> (`UV1` = `'lm'`)
    lm_file = f"lm-block-{'a' if blk == 'Block A' else 'b'}.webp"
    lm_out = OUT_MODELS_DIR / lm_file
    OUT_MODELS_DIR.mkdir(parents=True, exist_ok=True)
    lmax = _bake_and_denoise_lightmap(arch_obj, lm_out, size=1024, samples=samples)
    print(f"[AURUM Bake] {lm_file} baked (lmax={lmax})")

    cleanup_kit_templates()

    # 3. Export compact Draco-compressed wing GLB
    out_glb = OUT_MODELS_DIR / f"block-{'a' if blk == 'Block A' else 'b'}-floor.glb"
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
        export_image_quality=78,
        export_draco_mesh_compression_enable=True,
        export_draco_mesh_compression_level=6,
    )
    print(f"[AURUM GLB] Exported {out_glb.name} ({out_glb.stat().st_size // 1024} KB)")

    if blk == "Block B":
        cam_d = bpy.data.cameras.new("AurumPrevCam")
        cam_d.lens = 36
        cam_o = bpy.data.objects.new("AurumPrevCam", cam_d)
        bpy.context.scene.collection.objects.link(cam_o)
        cam_o.location = (18.0, 20.0, 17.5)
        cam_o.rotation_euler = (mathutils.Vector((0.0, 0.0, 0.6)) - cam_o.location).to_track_quat("-Z", "Y").to_euler()
        sc = bpy.context.scene
        sc.camera = cam_o
        sc.render.resolution_x = 1024
        sc.render.resolution_y = 576
        sc.cycles.samples = 14
        sc.render.filepath = str(PARTS_DIR / "preview_aurum_cutaway.png")
        bpy.ops.render.render(write_still=True)

    return {"lightmap": lm_file, "lmax": lmax, "meshName": arch_obj.name}


def build_lightweight_exterior_shell_glb(data: dict):
    """Export ultra-lightweight <2MB exterior-only shell GLB (zero hidden unopened-floor sofas)."""
    clear_scene()
    _setup_aurum_cycles_world(samples=16)
    mats = create_architectural_materials()
    kit = prepare_polyhaven_kit(["shrub_01", "potted_plant_01", "coffee_table_round_01", "modern_arm_chair_01"])
    tree_mesh = build_sculpted_courtyard_tree_mesh(mats)

    build_campus(data, mats, kit, tree_mesh)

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

        roof_y = STILT_H + 0.35 + 6 * FLOOR_PITCH
        build_block_rooftop(short_b, w, d, wing_x, roof_y, mats, kit)

    cleanup_kit_templates()
    out_shell = OUT_MODELS_DIR / "shree-tower-shell.glb"
    bpy.ops.export_scene.gltf(
        filepath=str(out_shell),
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
    print(f"[Shell GLB] Exported {out_shell.name} ({out_shell.stat().st_size // 1024} KB)")


def main():
    data = json.loads(UNITS_JSON.read_text(encoding="utf-8"))
    meta_a = build_aurum_wing("Block A", data, samples=32)
    meta_b = build_aurum_wing("Block B", data, samples=32)
    meta = {
        "Block A": meta_a,
        "Block B": meta_b,
    }
    (OUT_MODELS_DIR / "aurum-meta.json").write_text(json.dumps(meta, indent=2), encoding="utf-8")
    build_lightweight_exterior_shell_glb(data)


if __name__ == "__main__":
    main()
