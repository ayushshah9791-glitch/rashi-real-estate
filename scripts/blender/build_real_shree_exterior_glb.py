"""
Build authentic, sculpted, photoreal PBR + subdivided BVH Crevice-AO Shree Tower Exterior GLB.

Directly modeled after Rashi Real Estate's official renders (`shree-tower.webp` & `aeirial-view.webp`):
- Twin 6-storey residential wings (`Block A` left, `Block B` right) over stilt car parking
- Inner lightwell architectural articulation + 6 perimeter Classical gable pediments per block
- Warm cream-peach limestone stucco (`#EBD9BC`) + horizontal-grooved deep espresso piers (`#4B3424`)
- Recessed 3D 4-pane sliding windows with Classical white trim, chhajja hoods, sheer curtain folds,
  warm interior plaster alcoves, and per-floor cloneable emissive ceiling/lamp materials so Three.js
  lights up individual floors smoothly on hover/selection
- Signature angled trapezoidal concrete entrance gate arch (`\---/`), compound stone-inlay walls,
  stilt parked sedans, adjacent striped street road, Ganesh Mandir Shikhara, Lotus Fountain & Palms
- glTF 2.0 native PBR graph (Base Color * COLOR_0 AO + direct Non-Color Roughness + Non-Color Normal)
  with edge subdivision prior to BVHTree AO + angle-limited 2-segment Bevels + Shade Smooth + WeightedNormal
"""
from __future__ import annotations

import json
import math
import sys
from pathlib import Path

import bmesh
import bpy
from mathutils import Matrix, Vector, noise
from mathutils.bvhtree import BVHTree

BLENDER_DIR = Path(__file__).resolve().parent
PARTS_DIR = BLENDER_DIR / "parts"
ROOT_DIR = BLENDER_DIR.parent.parent
OUT_GLB = ROOT_DIR / "public" / "models" / "shree-tower-exterior-v3.glb"
PREVIEW_PNG = BLENDER_DIR / "preview_exterior_v3.png"
UNITS_JSON = BLENDER_DIR / "shree_units.json"
PUBLIC_PBR_DIR = ROOT_DIR / "public" / "textures" / "pbr"

if str(PARTS_DIR) not in sys.path:
    sys.path.insert(0, str(PARTS_DIR))

from common_kit import (
    M_CHR,
    M_ESPR,
    M_GLASS,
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
    add_gable_prism,
    add_lathe_profile,
    clear_scene,
    cube_uv,
    setup_cycles_world,
)

PITCH = 2.65


def _load_pbr_img(folder: str, kind: str, cs: str):
    p = PUBLIC_PBR_DIR / folder / f"{kind}.webp"
    if not p.exists():
        return None
    img = bpy.data.images.load(str(p), check_existing=True)
    try:
        img.colorspace_settings.name = cs
    except Exception:
        pass
    return img


def make_photoreal_pbr_materials():
    """glTF-native PBR materials: BaseColor tex * COLOR_0 AO + direct Non-Color Roughness & Normal."""

    def pbr_mat(
        name: str,
        folder: str = "",
        tint=(0.9, 0.9, 0.9),
        rough: float = 0.65,
        metal: float = 0.0,
        normal_str: float = 0.16,
        alpha: float = 1.0,
        em=None,
        em_s: float = 0.0,
        sheen: float = 0.0,
        coat: float = 0.0,
        alpha_clip: bool = False,
        double_sided: bool = False,
    ):
        m = bpy.data.materials.new(name)
        m.use_nodes = True
        nt = m.node_tree
        nt.nodes.clear()
        out = nt.nodes.new("ShaderNodeOutputMaterial")
        bsdf = nt.nodes.new("ShaderNodeBsdfPrincipled")
        bsdf.inputs["Base Color"].default_value = (*tint, 1.0)
        bsdf.inputs["Roughness"].default_value = rough
        bsdf.inputs["Metallic"].default_value = metal
        bsdf.inputs["Alpha"].default_value = alpha
        if "Sheen Weight" in bsdf.inputs:
            bsdf.inputs["Sheen Weight"].default_value = sheen
        if "Coat Weight" in bsdf.inputs:
            bsdf.inputs["Coat Weight"].default_value = coat
        if em and em_s > 0:
            bsdf.inputs["Emission Color"].default_value = (*em, 1.0)
            bsdf.inputs["Emission Strength"].default_value = em_s
        nt.links.new(bsdf.outputs["BSDF"], out.inputs["Surface"])

        vcol = nt.nodes.new("ShaderNodeVertexColor")
        vcol.layer_name = "Col"

        diff = _load_pbr_img(folder, "diff", "sRGB") if folder else None
        rgh = _load_pbr_img(folder, "rough", "Non-Color") if folder else None
        nor = _load_pbr_img(folder, "nor", "Non-Color") if folder else None

        # Wire direct glTF-supported nodes so Blender & Three.js render matching roughness & bump
        if diff:
            td = nt.nodes.new("ShaderNodeTexImage")
            td.image = diff
            if alpha_clip:
                try:
                    diff.alpha_mode = "STRAIGHT"
                except Exception:
                    pass
                nt.links.new(td.outputs["Alpha"], bsdf.inputs["Alpha"])
            mix_ao = nt.nodes.new("ShaderNodeMix")
            mix_ao.data_type = "RGBA"
            mix_ao.blend_type = "MULTIPLY"
            mix_ao.inputs["Factor"].default_value = 0.72
            nt.links.new(td.outputs["Color"], mix_ao.inputs["A"])
            nt.links.new(vcol.outputs["Color"], mix_ao.inputs["B"])
            nt.links.new(mix_ao.outputs["Result"], bsdf.inputs["Base Color"])
        else:
            mix_solid = nt.nodes.new("ShaderNodeMix")
            mix_solid.data_type = "RGBA"
            mix_solid.blend_type = "MULTIPLY"
            mix_solid.inputs["Factor"].default_value = 0.65
            mix_solid.inputs["A"].default_value = (*tint, 1.0)
            nt.links.new(vcol.outputs["Color"], mix_solid.inputs["B"])
            nt.links.new(mix_solid.outputs["Result"], bsdf.inputs["Base Color"])

        if rgh:
            tr = nt.nodes.new("ShaderNodeTexImage")
            tr.image = rgh
            nt.links.new(tr.outputs["Color"], bsdf.inputs["Roughness"])

        if nor and normal_str > 0:
            tn = nt.nodes.new("ShaderNodeTexImage")
            tn.image = nor
            nm = nt.nodes.new("ShaderNodeNormalMap")
            nm.inputs["Strength"].default_value = normal_str
            nt.links.new(tn.outputs["Color"], nm.inputs["Color"])
            nt.links.new(nm.outputs["Normal"], bsdf.inputs["Normal"])

        if alpha_clip:
            try:
                m.blend_method = "CLIP"
                m.alpha_threshold = 0.42
            except Exception:
                pass
        elif alpha < 0.99:
            try:
                m.blend_method = "BLEND"
            except Exception:
                pass
        if double_sided:
            try:
                m.use_backface_culling = False
            except Exception:
                pass
        return m

    return [
        # 0 M_STUC: Warm Cream-Peach Limestone Stucco (shree-tower.webp exact tone)
        pbr_mat("StuccoCream", "stucco_facade", (0.92, 0.85, 0.74), 0.72, 0.0, 0.16),
        # 1 M_ESPR: Ribbed Coffee-Espresso Piers
        pbr_mat("EspressoPier", "wood_walnut", (0.29, 0.20, 0.14), 0.56, 0.02, 0.20),
        # 2 M_PIL: Crisp Classical White Columns, Cornices & Window Surrounds
        pbr_mat("ClassicalWhite", "stucco_facade", (0.97, 0.96, 0.93), 0.42, 0.0, 0.10, coat=0.18),
        # 3 M_TERR: Vibrant Clay Terracotta Roof Gables & Ridges
        pbr_mat("TerracottaTile", "shree_crimson", (0.72, 0.20, 0.16), 0.46, 0.02, 0.20, coat=0.12),
        # 4 M_TURF: Lush Courtyard & Rooftop Turf
        pbr_mat("CourtyardTurf", "turf_grass", (0.24, 0.48, 0.22), 0.84, 0.0, 0.22, sheen=0.45),
        # 5 M_OAK: Warm Interior Living Alcove Backing (turns ON per-floor on hover/select)
        pbr_mat("WarmPlasterInt", "stucco_facade", (0.94, 0.84, 0.68), 0.60, 0.0, 0.08, em=(1.0, 0.78, 0.44), em_s=0.32),
        # 6 M_VIT: Honed Travertine Courtyard Walkways
        pbr_mat("StonePaver", "shree_vitrified", (0.90, 0.86, 0.80), 0.30, 0.04, 0.14, coat=0.30),
        # 7 M_SOFA: Tropical Palm Foliage & Shrubs
        pbr_mat("FoliageCanopy", "turf_grass", (0.18, 0.42, 0.18), 0.74, 0.0, 0.18, sheen=0.35),
        # 8 M_PILW: Real Poly Haven CC0 Tree & Palm Bark
        pbr_mat("TrunkBark", "tree_bark", (0.94, 0.90, 0.86), 0.88, 0.0, 0.28),
        # 9 M_RUG: Dark Grooved Pier Shadow Channels
        pbr_mat("DarkRoofTrim", "", (0.20, 0.14, 0.10), 0.62, 0.06, 0.0),
        # 10 M_BATH: Textured Basalt Entry Road & Driveway
        pbr_mat("SlateDriveway", "stucco_facade", (0.17, 0.19, 0.22), 0.54, 0.08, 0.18),
        # 11 M_LAMP interior soffit ceiling light (cloned per floor in Three.js)
        pbr_mat("WarmIntGlow", "", (1.0, 0.86, 0.58), 0.32, 0.0, 0.0, em=(1.0, 0.78, 0.40), em_s=0.90),
        # 12 M_CRIM -> Sheer Pleated Curtains behind glass
        pbr_mat("SheerCurtain", "fabric_rug", (0.95, 0.93, 0.89), 0.80, 0.0, 0.08, sheen=0.80),
        # 13 M_CHR: Brushed Stainless Stanchions & Car Trim
        pbr_mat("BrushedChrome", "", (0.84, 0.86, 0.90), 0.18, 0.92, 0.0),
        # 14 M_GOLD: Brushed Brass Signage & Finials
        pbr_mat("BrushedBrass", "", (0.86, 0.70, 0.38), 0.24, 0.88, 0.0),
        # 15 M_SLATE: Anodized Charcoal Mullions, Gate Soffit & Tires
        pbr_mat("AnodizedMullion", "", (0.11, 0.12, 0.15), 0.34, 0.60, 0.0),
        # 16 M_LAMP: Exterior Downlights & Road Lamp Bowls
        pbr_mat("WarmLamp", "", (1.0, 0.92, 0.74), 0.24, 0.0, 0.0, em=(1.0, 0.78, 0.42), em_s=1.80),
        # 17 M_GLASS: Sky-Reflective Architectural Sea-Green Glass (cloned per floor for glow contrast)
        pbr_mat("ArchGlass", "", (0.46, 0.74, 0.77), 0.06, 0.16, 0.0, alpha=0.42, coat=0.95),
        # 18 M_WATER: Courtyard Fountain Water
        pbr_mat("PoolWater", "", (0.14, 0.46, 0.52), 0.06, 0.15, 0.0, alpha=0.86, coat=0.90),
        # 19 M_CERAMIC: Polished Temple Marble & White Car Coat
        pbr_mat("SignMarble", "shree_vitrified", (0.96, 0.95, 0.92), 0.22, 0.02, 0.08, coat=0.55),
        # 20 M_PALM_FROND: UV-mapped Alpha-Cutout Pinnate Palm Frond Leaflets
        pbr_mat("PalmFrondAlpha", "palm_frond", (0.98, 1.0, 0.95), 0.62, 0.0, 0.18, sheen=0.42, alpha_clip=True, double_sided=True),
        # 21 M_LEAF_CANOPY: UV-mapped Alpha-Cutout Assam Shade Tree Leaf Twigs
        pbr_mat("CanopyLeafAlpha", "foliage_leaf", (0.98, 1.0, 0.95), 0.64, 0.0, 0.18, sheen=0.45, alpha_clip=True, double_sided=True),
    ]


_AO_DIRS: list[Vector] = []
for _k in range(10):
    _phi = math.pi * (3.0 - math.sqrt(5.0)) * _k
    _y = 1.0 - (_k + 0.5) / 10.0
    _r = math.sqrt(max(0.0, 1.0 - _y * _y))
    _AO_DIRS.append(Vector((math.cos(_phi) * _r, _y, math.sin(_phi) * _r)).normalized())


def subdivide_long_edges(bm: bmesh.types.BMesh, max_len: float = 6.5):
    """Split only spans longer than 6.5m once so BVH Crevice AO stays smooth without triangle bloat."""
    long_edges = [e for e in bm.edges if e.calc_length() > max_len]
    if long_edges:
        bmesh.ops.subdivide_edges(bm, edges=long_edges, cuts=1, use_grid_fill=True)


def bake_bvh_ao_and_noise(bm: bmesh.types.BMesh, world_offset: Vector):
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    bm.verts.ensure_lookup_table()
    bm.faces.ensure_lookup_table()

    bvh = BVHTree.FromBMesh(bm, epsilon=0.002)
    color_layer = bm.loops.layers.color.verify()
    ao_dist = 1.35

    foliage_verts = set()
    for f in bm.faces:
        if f.material_index in (20, 21):
            for v in f.verts:
                foliage_verts.add(v.index)

    vert_col: dict[int, tuple[float, float, float, float]] = {}
    for v in bm.verts:
        if v.index in foliage_verts:
            # Bright backlit foliage gradient so alpha leaf cards stay vibrant & botanical
            val = max(0.84, min(1.04, 0.86 + (v.co.z / 9.0) * 0.18))
            vert_col[v.index] = (val * 0.98, val, val * 0.96, 1.0)
            continue
        n = v.normal.normalized() if v.normal.length >= 1e-4 else Vector((0.0, 0.0, 1.0))
        ref = Vector((0.0, 0.0, 1.0)) if abs(n.z) < 0.9 else Vector((1.0, 0.0, 0.0))
        t1 = n.cross(ref).normalized()
        t2 = n.cross(t1).normalized()

        origin = v.co + n * 0.025
        occluded = 0.0
        for d_local in _AO_DIRS:
            ray_dir = (t1 * d_local.x + t2 * d_local.y + n * d_local.z).normalized()
            hit_loc, _, _, hit_dist = bvh.ray_cast(origin, ray_dir, ao_dist)
            if hit_loc is not None:
                occluded += max(0.0, 1.0 - (hit_dist / ao_dist))

        ao = 1.0 - min(0.28, (occluded / len(_AO_DIRS)) * 0.48)
        wco = v.co + world_offset
        macro = noise.noise(wco * 0.28) * 0.032 + noise.noise(wco * 1.15) * 0.014
        val = max(0.68, min(1.02, ao + macro))
        vert_col[v.index] = (val, val * 0.996, val * 0.990, 1.0)

    for f in bm.faces:
        for lp in f.loops:
            lp[color_layer] = vert_col[lp.vert.index]


def finalize_object(name: str, bm: bmesh.types.BMesh, mats, parent=None, world_off=Vector(), bevel_w=0.012):
    subdivide_long_edges(bm, 6.5)
    uv_layer = bm.loops.layers.uv.verify()
    preserved_uvs = []
    for f in bm.faces:
        if f.material_index in (20, 21):
            preserved_uvs.append((f, [(lp[uv_layer].uv.x, lp[uv_layer].uv.y) for lp in f.loops]))
    cube_uv(bm, 0.38)
    uv_layer = bm.loops.layers.uv.verify()
    for f, coords in preserved_uvs:
        if f.is_valid and len(f.loops) == len(coords):
            for lp, uv_xy in zip(f.loops, coords):
                lp[uv_layer].uv = uv_xy
    bake_bvh_ao_and_noise(bm, world_off)

    mesh = bpy.data.meshes.new(name)
    bm.to_mesh(mesh)
    bm.free()

    if mesh.color_attributes:
        mesh.color_attributes[0].name = "Col"
        try:
            mesh.color_attributes.active_color = mesh.color_attributes[0]
        except Exception:
            pass

    obj = bpy.data.objects.new(name, mesh)
    bpy.context.scene.collection.objects.link(obj)
    obj.scale = (1.0, 1.0, 1.0)
    for m in mats:
        obj.data.materials.append(m)
    if parent:
        obj.parent = parent

    if bevel_w > 0:
        bev = obj.modifiers.new("Bevel", "BEVEL")
        bev.width = bevel_w
        bev.segments = 1
        bev.limit_method = "ANGLE"
        bev.angle_limit = math.radians(32)

    try:
        mesh.shade_smooth()
        wn = obj.modifiers.new("WeightedNormal", "WEIGHTED_NORMAL")
        wn.keep_sharp = True
    except Exception:
        pass


def add_trapezoid_pier(bm, mid: int, w_bot: float, w_top: float, h: float, d: float, tx: float, ty: float, tz: float, slant_x: float = 0.0):
    """Create slanted trapezoidal concrete gate pier matching `shree-tower.webp` entrance canopy."""
    cx, cy, cz = tx, -tz, ty
    hb = w_bot * 0.5
    ht = w_top * 0.5
    hd = d * 0.5
    v = [
        bm.verts.new((cx - hb, cy - hd, cz)),
        bm.verts.new((cx + hb, cy - hd, cz)),
        bm.verts.new((cx + hb, cy + hd, cz)),
        bm.verts.new((cx - hb, cy + hd, cz)),
        bm.verts.new((cx - ht + slant_x, cy - hd, cz + h)),
        bm.verts.new((cx + ht + slant_x, cy - hd, cz + h)),
        bm.verts.new((cx + ht + slant_x, cy + hd, cz + h)),
        bm.verts.new((cx - ht + slant_x, cy + hd, cz + h)),
    ]
    for q in [(0, 3, 2, 1), (4, 5, 6, 7), (0, 1, 5, 4), (1, 2, 6, 5), (2, 3, 7, 6), (3, 0, 4, 7)]:
        f = bm.faces.new([v[i] for i in q])
        f.material_index = mid


def add_parked_sedan(bm, tx: float, ty: float, tz: float, body_mid: int = 1, yaw_rad: float = 0.0):
    """Add compact sculpted sedan under stilt parking / arrival drive."""
    c, s = math.cos(yaw_rad), math.sin(yaw_rad)
    def pt(lx, lz):
        return tx + lx * c - lz * s, tz + lx * s + lz * c

    # Lower chassis & wheels
    add_box(bm, body_mid, 1.72 if abs(c) > 0.5 else 3.85, 0.56, 3.85 if abs(c) > 0.5 else 1.72, tx, ty + 0.42, tz)
    add_box(bm, 17, 1.44 if abs(c) > 0.5 else 1.85, 0.46, 1.85 if abs(c) > 0.5 else 1.44, tx, ty + 0.90, tz)
    add_box(bm, body_mid, 1.38 if abs(c) > 0.5 else 1.55, 0.08, 1.55 if abs(c) > 0.5 else 1.38, tx, ty + 1.15, tz)
    for wx in (-0.74, 0.74):
        for wz in (-1.22, 1.22):
            px, pz = pt(wx, wz)
            add_cyl(bm, M_SLATE, 0.28, 0.28, 0.22, px, ty + 0.28, pz, segs=10)
    # Warm subtle headlights facing outward
    for hx in (-0.58, 0.58):
        px, pz = pt(hx, 1.93)
        add_box(bm, M_LAMP, 0.28, 0.14, 0.08, px, ty + 0.48, pz)


def _add_canopy_lobe(bm, mid: int, rx: float, ry: float, rz: float, tx: float, ty: float, tz: float):
    """Create sculpted organic tree crown cluster at Y-up (tx, ty, tz) in Blender bmesh coordinates."""
    bx, by, bz = tx, -tz, ty
    ret = bmesh.ops.create_icosphere(
        bm,
        subdivisions=1,
        radius=1.0,
        matrix=Matrix.Translation((bx, by, bz)) @ Matrix.Diagonal((rx, rz, ry, 1.0)),
    )
    verts = ret.get("verts", [])
    vset = set(verts)
    for f in bm.faces:
        if all(v in vset for v in f.verts):
            f.material_index = mid
            f.smooth = True


def _add_frond_ribbon(bm, mid: int, pts: list[tuple[float, float, float]], widths: list[float]):
    """Extrude an arched UV-mapped feathered palm frond card (material 20 = alpha-cutout pinnate leaflets)."""
    uv_layer = bm.loops.layers.uv.verify()
    pairs = []
    n_pts = max(1, len(pts) - 1)
    for idx, (px, py, pz) in enumerate(pts):
        nx, _, nz = pts[min(idx + 1, len(pts) - 1)]
        px0, _, pz0 = pts[max(idx - 1, 0)]
        dx = nx - px0
        dz = nz - pz0
        hl = math.hypot(dx, dz) or 1.0
        sx = -dz / hl
        sz = dx / hl
        w = widths[idx]
        t_v = idx / float(n_pts)
        bx, by, bz = px, -pz, py
        v_left = bm.verts.new((bx - sx * w, by + sz * w, bz - 0.10 * w))
        v_mid = bm.verts.new((bx, by, bz + 0.04))
        v_right = bm.verts.new((bx + sx * w, by - sz * w, bz - 0.10 * w))
        pairs.append((v_left, v_mid, v_right, t_v))
    for i in range(len(pairs) - 1):
        l0, m0, r0, v0 = pairs[i]
        l1, m1, r1, v1 = pairs[i + 1]
        for quad, uvs in [
            ((l0, m0, m1, l1), [(0.0, v0), (0.5, v0), (0.5, v1), (0.0, v1)]),
            ((m0, r0, r1, m1), [(0.5, v0), (1.0, v0), (1.0, v1), (0.5, v1)]),
        ]:
            try:
                f = bm.faces.new(quad)
                f.material_index = mid
                f.smooth = True
                for lp, uv_xy in zip(f.loops, uvs):
                    lp[uv_layer].uv = uv_xy
            except Exception:
                pass


def _add_branch_seg(bm, mid: int, p0: tuple[float, float, float], p1: tuple[float, float, float], r0: float, r1: float, segs: int = 6):
    """Add an angled tapered bark limb segment directly from Y-up p0 to p1."""
    b0 = Vector((p0[0], -p0[2], p0[1]))
    b1 = Vector((p1[0], -p1[2], p1[1]))
    delta = b1 - b0
    length = delta.length
    if length < 0.05:
        return
    quat = delta.normalized().to_track_quat("Z", "Y")
    mat = Matrix.Translation((b0 + b1) * 0.5) @ quat.to_matrix().to_4x4()
    ret = bmesh.ops.create_cone(
        bm,
        cap_ends=True,
        cap_tris=False,
        segments=segs,
        radius1=r0,
        radius2=r1,
        depth=length + 0.04,
        matrix=mat,
    )
    vset = set(ret["verts"])
    for f in bm.faces:
        if all(v in vset for v in f.verts):
            f.material_index = mid
            f.smooth = True


def _add_leaf_spray_card(bm, mid: int, cx: float, cy: float, cz: float, size: float, yaw: float, pitch: float, roll: float = 0.0):
    """Create a slightly cambered UV-mapped botanical leaf-spray quad so shade trees show real leaves from all angles."""
    uv_layer = bm.loops.layers.uv.verify()
    rot = Matrix.Rotation(yaw, 3, "Z") @ Matrix.Rotation(pitch, 3, "X") @ Matrix.Rotation(roll, 3, "Y")
    ctr = Vector((cx, -cz, cy))
    hs = size * 0.52
    corners = [
        ctr + rot @ Vector((-hs, -hs, -0.05 * size)),
        ctr + rot @ Vector((hs, -hs, 0.04 * size)),
        ctr + rot @ Vector((hs, hs, -0.04 * size)),
        ctr + rot @ Vector((-hs, hs, 0.05 * size)),
    ]
    verts = [bm.verts.new(c) for c in corners]
    try:
        f = bm.faces.new(verts)
        f.material_index = mid
        f.smooth = True
        for lp, uv_xy in zip(f.loops, [(0.0, 0.0), (1.0, 0.0), (1.0, 1.0), (0.0, 1.0)]):
            lp[uv_layer].uv = uv_xy
    except Exception:
        pass


def add_palm_cluster(bm, x: float, z: float, height: float = 6.2, seed: int = 0):
    """Realistic curved Poly Haven bark feather-palm trunk + 14 overarching UV alpha-cutout pinnate fronds."""
    segs = 7
    sh = height / segs
    cur_x, cur_z = x, z
    for s in range(segs):
        sway = 0.085 * math.sin(seed * 1.4 + s * 0.42)
        csway = 0.065 * math.cos(seed * 1.9 + s * 0.38)
        r_bot = 0.21 - s * 0.017
        r_top = r_bot - 0.014
        add_cyl(bm, 8, r_top, r_bot, sh + 0.05, cur_x, 0.50 + (s + 0.5) * sh, cur_z, segs=7)
        add_cyl(bm, 8, r_bot * 1.08, r_top * 1.05, 0.07, cur_x, 0.50 + (s + 0.92) * sh, cur_z, segs=7)
        cur_x += sway
        cur_z += csway
    top_y = 0.50 + height
    add_cyl(bm, 8, 0.14, 0.20, 0.42, cur_x, top_y + 0.14, cur_z, segs=7)

    # 14 arching curved feather fronds in 2 natural staggered tiers using material 20 (alpha-cutout pinnate leaflets)
    for tier_idx, (count, span, rise, droop, w_peak) in enumerate([
        (6, 1.75, 0.95, 0.72, 0.68),
        (8, 2.55, 0.56, 1.55, 0.86),
    ]):
        for i in range(count):
            ang = (i / float(count)) * math.pi * 2.0 + seed * 0.73 + tier_idx * 0.45
            ca, sa = math.cos(ang), math.sin(ang)
            pts = []
            widths = []
            for st_i in range(6):
                t = st_i / 5.0
                r = span * t
                y_off = rise * math.sin(t * math.pi * 0.72) - droop * (t * t)
                pts.append((cur_x + ca * r, top_y + 0.18 + y_off, cur_z + sa * r))
                widths.append(w_peak * math.sin(max(0.10, t * math.pi * 0.90)) + (0.14 if st_i == 0 else 0.06))
            _add_frond_ribbon(bm, 20, pts, widths)


def add_shade_tree(bm, x: float, z: float, height: float = 5.6, seed: int = 0):
    """Multi-branch Assam bark tree with forked limbs + intersecting alpha-cutout botanical leaf cards (zero green balls)."""
    trunk_h = height * 0.42
    lean_x = 0.12 * math.sin(seed * 1.3)
    lean_z = 0.10 * math.cos(seed * 1.7)
    base_pt = (x, 0.50, z)
    fork_pt = (x + lean_x, 0.50 + trunk_h, z + lean_z)
    _add_branch_seg(bm, 8, base_pt, fork_pt, 0.27, 0.16, segs=7)

    # Central upper leader branch + crossed leaf spray clusters at crown apex
    apex_pt = (fork_pt[0] + lean_x * 0.5, fork_pt[1] + height * 0.34, fork_pt[2] - lean_z * 0.4)
    _add_branch_seg(bm, 8, fork_pt, apex_pt, 0.13, 0.06, segs=6)
    for ci in range(4):
        yaw = seed * 0.9 + ci * (math.pi * 0.45)
        pitch = 0.42 if ci % 2 == 0 else -0.52
        _add_leaf_spray_card(bm, 21, apex_pt[0], apex_pt[1] + 0.22, apex_pt[2], 2.05, yaw, pitch, roll=0.35 * ci)

    # 5 primary angled bark boughs -> 2 secondary forked twigs each -> layered angled leaf spray cards
    for bi in range(5):
        ang = (bi / 5.0) * math.pi * 2.0 + seed * 0.85
        ca, sa = math.cos(ang), math.sin(ang)
        reach = 1.35 + (bi % 2) * 0.42
        limb_end = (
            fork_pt[0] + ca * reach,
            fork_pt[1] + 0.95 + ((bi + seed) % 3) * 0.24,
            fork_pt[2] + sa * reach,
        )
        _add_branch_seg(bm, 8, fork_pt, limb_end, 0.11, 0.055, segs=6)
        for sub_s in (-1.0, 1.0):
            s_ang = ang + sub_s * 0.52
            twig_end = (
                limb_end[0] + math.cos(s_ang) * 0.82,
                limb_end[1] + 0.45 + (0.18 if sub_s > 0 else -0.08),
                limb_end[2] + math.sin(s_ang) * 0.82,
            )
            _add_branch_seg(bm, 8, limb_end, twig_end, 0.05, 0.025, segs=5)
            # 3 criss-crossed leaf cards per twig for 360-degree botanical canopy fullness
            for ci in range(3):
                yaw = s_ang + ci * 1.05 + seed * 0.3
                pitch = 0.55 - ci * 0.48
                _add_leaf_spray_card(bm, 21, twig_end[0], twig_end[1], twig_end[2], 1.72, yaw, pitch, roll=0.4 * ci)


def add_recessed_window(bm, cx: float, cy: float, cz: float, span: float, h: float, axis: str, sgn: float):
    if axis == "z":
        add_box(bm, 5, span - 0.14, h - 0.12, 0.06, cx, cy, cz - sgn * 0.14)
        add_box(bm, 11, span - 0.22, 0.14, 0.12, cx, cy + h * 0.38, cz - sgn * 0.08)
        for cur_side in (-1.0, 1.0):
            fx = cx + cur_side * (span * 0.34)
            add_box(bm, 12, 0.16, h - 0.18, 0.05, fx, cy, cz - sgn * 0.08)
        add_box(bm, M_PIL, span + 0.36, 0.12, 0.44, cx, cy + h * 0.5 + 0.05, cz + sgn * 0.15)
        add_box(bm, M_PIL, span + 0.28, 0.09, 0.26, cx, cy - h * 0.5 - 0.04, cz + sgn * 0.08)
        add_box(bm, M_SLATE, span, 0.06, 0.08, cx, cy + h * 0.5 - 0.03, cz)
        add_box(bm, M_SLATE, span, 0.06, 0.08, cx, cy - h * 0.5 + 0.03, cz)
        add_box(bm, M_SLATE, 0.06, h, 0.08, cx - span * 0.5 + 0.06, cy, cz)
        add_box(bm, M_SLATE, 0.06, h, 0.08, cx + span * 0.5 - 0.06, cy, cz)
        add_box(bm, M_SLATE, 0.05, h - 0.08, 0.07, cx, cy, cz)
        add_box(bm, M_GLASS, span - 0.12, h - 0.10, 0.03, cx, cy, cz - sgn * 0.02)
    else:
        add_box(bm, 5, 0.06, h - 0.12, span - 0.14, cx - sgn * 0.14, cy, cz)
        add_box(bm, 11, 0.12, 0.14, span - 0.22, cx - sgn * 0.08, cy + h * 0.38, cz)
        for cur_side in (-1.0, 1.0):
            fz = cz + cur_side * (span * 0.34)
            add_box(bm, 12, 0.05, h - 0.18, 0.16, cx - sgn * 0.08, cy, fz)
        add_box(bm, M_PIL, 0.44, 0.12, span + 0.36, cx + sgn * 0.15, cy + h * 0.5 + 0.05, cz)
        add_box(bm, M_PIL, 0.26, 0.09, span + 0.28, cx + sgn * 0.08, cy - h * 0.5 - 0.04, cz)
        add_box(bm, M_SLATE, 0.08, 0.06, span, cx, cy + h * 0.5 - 0.03, cz)
        add_box(bm, M_SLATE, 0.08, 0.06, span, cx, cy - h * 0.5 + 0.03, cz)
        add_box(bm, M_SLATE, 0.08, h, 0.06, cx, cy, cz - span * 0.5 + 0.06)
        add_box(bm, M_SLATE, 0.08, h, 0.06, cx, cy, cz + span * 0.5 - 0.06)
        add_box(bm, M_SLATE, 0.07, h - 0.08, 0.05, cx, cy, cz)
        add_box(bm, M_GLASS, 0.03, h - 0.10, span - 0.12, cx - sgn * 0.02, cy, cz)


def build_wing_floor(short_b: str, floor_num: int, wing_x: float, y0: float, w: float, d: float, mats):
    flr = bpy.data.objects.new(f"{short_b}_F{floor_num}", None)
    bpy.context.scene.collection.objects.link(flr)
    flr.location = (wing_x, 0.0, y0)

    bm = bmesh.new()
    add_box(bm, M_STUC, w, 0.26, d, 0.0, 0.13, 0.0)
    add_box(bm, M_PIL, w + 0.34, 0.15, d + 0.34, 0.0, 0.22, 0.0)
    core_w = w - 0.58
    core_d = d - 0.58
    add_box(bm, M_STUC, core_w, PITCH - 0.26, core_d, 0.0, PITCH * 0.5 + 0.12, 0.0)

    # Signature horizontal-grooved espresso piers
    pier_xs = (-w * 0.44, -w * 0.15, w * 0.15, w * 0.44)
    for px in pier_xs:
        for sz in (-1.0, 1.0):
            pz = sz * (d * 0.5 - 0.04)
            add_box(bm, M_ESPR, 1.38, PITCH, 0.54, px, PITCH * 0.5, pz)
            for groove in (0.55, 1.15, 1.75, 2.35):
                add_box(bm, 9, 1.44, 0.045, 0.58, px, groove, pz)

    # Classical Doric columns flanking balcony porticos
    col_xs = (-w * 0.375, -w * 0.215, w * 0.215, w * 0.375)
    for cx in col_xs:
        for sz in (-1.0, 1.0):
            cz = sz * (d * 0.5 + 0.52)
            add_cyl(bm, M_PIL, 0.19, 0.22, PITCH - 0.24, cx, PITCH * 0.5 + 0.12, cz, segs=16)
            add_box(bm, M_PIL, 0.54, 0.16, 0.54, cx, PITCH - 0.08, cz)
            add_box(bm, M_PIL, 0.48, 0.14, 0.48, cx, 0.26, cz)

    # Front/back bays with recessed 4-pane windows & teal glass balconies
    bay_xs = (-w * 0.295, 0.0, w * 0.295)
    for bi, bx in enumerate(bay_xs):
        for sz in (-1.0, 1.0):
            wz = sz * (d * 0.5 - 0.14)
            if bi in (0, 2):
                add_recessed_window(bm, bx, 1.42, wz, 2.90, 2.15, "z", sz)
                bz = sz * (d * 0.5 + 0.36)
                add_box(bm, M_PIL, 3.74, 0.18, 1.08, bx, 0.18, bz)
                add_box(bm, M_STUC, 3.78, 0.10, 1.11, bx, 0.08, bz)
                rz = sz * (d * 0.5 + 0.85)
                add_box(bm, M_GLASS, 3.45, 0.84, 0.05, bx, 0.68, rz)
                add_box(bm, M_CHR, 3.55, 0.06, 0.08, bx, 1.12, rz)
                for sx_off in (-1.65, -0.55, 0.55, 1.65):
                    add_cyl(bm, M_CHR, 0.028, 0.028, 0.94, bx + sx_off, 0.66, rz, segs=8)
                if (floor_num + bi) % 2 == 1:
                    pl_x = bx + 1.25
                    add_cyl(bm, M_TERR, 0.18, 0.14, 0.34, pl_x, 0.44, bz + sz * 0.18, segs=10)
                    add_cyl(bm, 7, 0.28, 0.12, 0.38, pl_x, 0.72, bz + sz * 0.18, segs=8)
                add_box(bm, M_LAMP, 1.10, 0.04, 0.25, bx, PITCH - 0.06, bz - sz * 0.15)
            else:
                add_recessed_window(bm, bx, 1.52, wz, 2.68, 1.45, "z", sz)

    # Side elevations
    for sx in (-1.0, 1.0):
        px = sx * (w * 0.5 - 0.04)
        for p_z in (-d * 0.30, d * 0.30):
            add_box(bm, M_ESPR, 0.50, PITCH, 1.32, px, PITCH * 0.5, p_z)
            for groove in (0.55, 1.15, 1.75, 2.35):
                add_box(bm, 9, 0.56, 0.045, 1.38, px, groove, p_z)
        for w_z in (-d * 0.16, 0.0, d * 0.16):
            if abs(w_z) < 0.1:
                add_recessed_window(bm, sx * (w * 0.5 - 0.14), 1.42, 0.0, 2.65, 2.10, "x", sx)
                add_box(bm, M_PIL, 0.96, 0.18, 3.22, sx * (w * 0.5 + 0.36), 0.18, 0.0)
                add_box(bm, M_GLASS, 0.05, 0.82, 3.05, sx * (w * 0.5 + 0.80), 0.66, 0.0)
                add_box(bm, M_CHR, 0.08, 0.06, 3.12, sx * (w * 0.5 + 0.80), 1.09, 0.0)
                add_box(bm, M_LAMP, 0.25, 0.04, 1.10, sx * (w * 0.5 + 0.20), PITCH - 0.06, 0.0)
            else:
                add_recessed_window(bm, sx * (w * 0.5 - 0.14), 1.52, w_z, 2.15, 1.42, "x", sx)

    finalize_object(f"{short_b}_F{floor_num}_Mesh", bm, mats, flr, Vector((wing_x, 0.0, y0)))


def build_wing_rooftop(short_b: str, wing_x: float, roof_y: float, w: float, d: float, mats):
    roof = bpy.data.objects.new(f"{short_b}_Roof", None)
    bpy.context.scene.collection.objects.link(roof)
    roof.location = (wing_x, 0.0, roof_y)

    bm = bmesh.new()
    add_box(bm, M_PIL, w + 0.68, 0.34, d + 0.68, 0.0, 0.17, 0.0)
    add_box(bm, M_STUC, w + 0.46, 0.22, d + 0.46, 0.0, 0.45, 0.0)
    for px, pz, pw, pd in [
        (0.0, d * 0.5 + 0.12, w + 0.46, 0.28),
        (0.0, -d * 0.5 - 0.12, w + 0.46, 0.28),
        (w * 0.5 + 0.12, 0.0, 0.28, d + 0.46),
        (-w * 0.5 - 0.12, 0.0, 0.28, d + 0.46),
    ]:
        add_box(bm, M_PIL, pw, 0.88, pd, px, 0.78, pz)
        add_box(bm, M_ESPR, pw + 0.08, 0.10, pd + 0.08, px, 1.24, pz)

    # Rooftop Turf Lawns + Checker/Crisscross Limestone Walkways (matches `aeirial-view.webp`)
    add_box(bm, M_TURF, w - 1.8, 0.14, d - 1.8, 0.0, 0.60, 0.0)
    add_box(bm, M_VIT, w - 2.0, 0.18, 1.80, 0.0, 0.62, 0.0)
    add_box(bm, M_VIT, 1.80, 0.18, d - 2.0, 0.0, 0.62, 0.0)
    for hx in (-w * 0.38, w * 0.38):
        for hz in (-d * 0.35, d * 0.35):
            add_cyl(bm, 7, 0.62, 0.25, 0.66, hx, 0.94, hz, segs=8)

    # Front & Back + Side Triangular Classical Pediment Gables (matches 6 gables per wing!)
    for gx in (-w * 0.295, w * 0.295):
        for sz in (-1.0, 1.0):
            gz = sz * (d * 0.5 + 0.06)
            add_gable_prism(bm, M_TERR, 4.80, 2.15, 1.55, gx, 1.18, gz)
            add_box(bm, M_PIL, 5.28, 0.24, 1.70, gx, 1.12, gz)
            add_box(bm, M_PIL, 0.38, 0.18, 1.62, gx, 3.30, gz)
            add_cyl(bm, M_GOLD, 0.24, 0.24, 0.08, gx, 2.08, gz + sz * 0.80, segs=12)
    for sx in (-1.0, 1.0):
        gz_side = sx * (w * 0.5 + 0.06)
        add_gable_prism(bm, M_TERR, 1.55, 1.95, 4.40, gz_side, 1.18, 0.0)
        add_box(bm, M_PIL, 1.68, 0.22, 4.85, gz_side, 1.12, 0.0)

    # Central Lift Headrooms & Rooftop Pergola Lounge
    add_box(bm, M_ESPR, 4.6, 2.45, 3.8, 0.0, 1.65, 0.0)
    add_box(bm, M_PIL, 5.00, 0.24, 4.20, 0.0, 2.95, 0.0)

    px_c, pz_c = -w * 0.26, 3.6
    for dx in (-1.9, 1.9):
        for dz in (-1.3, 1.3):
            add_box(bm, M_ESPR, 0.16, 2.15, 0.16, px_c + dx, 1.72, pz_c + dz)
    for b_i in range(-4, 5):
        add_box(bm, M_ESPR, 0.10, 0.12, 3.0, px_c + b_i * 0.45, 2.84, pz_c)

    for bx in (-w * 0.30, -w * 0.15, w * 0.15, w * 0.30):
        add_cyl(bm, M_ESPR, 0.10, 0.12, 0.52, bx, 0.90, 1.25, segs=10)
        add_cyl(bm, M_LAMP, 0.08, 0.08, 0.15, bx, 1.22, 1.25, segs=10)

    finalize_object(f"{short_b}_RoofMesh", bm, mats, roof, Vector((wing_x, 0.0, roof_y)))


def build_campus(data: dict, mats):
    campus = bpy.data.objects.new("Campus_Courtyard", None)
    bpy.context.scene.collection.objects.link(campus)

    bm = bmesh.new()
    # Ground Podium Slab spanning plot borders (Block A x=-29.75..-3.25, Block B x=+4.1..+28.9, right Mandir corner x=+32.2)
    add_box(bm, M_VIT, 72.4, 0.46, 33.4, 0.8, 0.23, 0.4)
    add_box(bm, M_PIL, 72.8, 0.12, 33.8, 0.8, 0.46, 0.4)

    # Front Landscaped Turf Apron & Right Corner Mandir Lawn (matching `aeirial-view.webp` & `shree-tower-8.webp`)
    add_box(bm, M_TURF, 26.8, 0.08, 4.4, -18.8, 0.51, 11.8)
    add_box(bm, M_TURF, 28.4, 0.08, 4.6, 20.6, 0.51, 11.8)
    # Stone walkway connecting arrival & Block B front apron to the Ganesh Mandir corner
    add_box(bm, M_VIT, 7.6, 0.09, 2.2, 26.8, 0.52, 11.4)

    # Central Ground Arrival Walkway & Sandstone Courtyard Paving through Gate toward Level-1 Podium
    gate_cx = 0.42
    add_box(bm, M_VIT, 10.2, 0.11, 29.6, gate_cx, 0.52, 4.8)
    for curb_x in (gate_cx - 5.15, gate_cx + 5.15):
        add_box(bm, M_PIL, 0.32, 0.16, 29.6, curb_x, 0.54, 4.8)

    # Outer Approach Odalbakra Main Road, Curbs, Sidewalks & Opposite Neighbourhood Verge (Front Balcony Horizon!)
    add_box(bm, 10, 118.0, 0.08, 10.6, 0.8, 0.04, 22.2)
    add_box(bm, M_VIT, 118.0, 0.12, 1.3, 0.8, 0.06, 16.4)
    add_box(bm, M_VIT, 118.0, 0.12, 1.4, 0.8, 0.06, 28.0)
    for stripe_x in range(-44, 48, 6):
        add_box(bm, M_PIL, 2.4, 0.03, 0.22, float(stripe_x), 0.10, 22.2)
    # Across-the-street grassy verge & low neighborhood boundary garden (complete horizon from front balconies)
    add_box(bm, M_TURF, 118.0, 0.10, 7.6, 0.8, 0.05, 32.5)
    add_box(bm, M_STUC, 118.0, 1.35, 0.38, 0.8, 0.68, 34.4)
    # Extended Rear Green Buffer outside the rear Property Border Wall (Rear Balcony Horizon!)
    add_box(bm, M_TURF, 118.0, 0.16, 12.5, 0.8, 0.08, -22.0)
    # Flanking Left/Right green compound outer strips so side balconies look over landscaped borders
    add_box(bm, M_TURF, 9.5, 0.14, 56.0, -39.2, 0.07, -1.0)
    add_box(bm, M_TURF, 9.5, 0.14, 56.0, 41.0, 0.07, -1.0)

    # =========================================================================
    # RAISED LEVEL-1 INTER-BLOCK PODIUM COURTYARD (between Block A & Block B, matching `terrace-garden.webp`)
    # Deck spans x = -3.25..+4.10 (center 0.42, width 7.55m), z = -9.3..+9.3 at Y = STILT_H + 0.35 (2.90m)
    # Sequence Front (+Z) -> Back (-Z): Flower Planter Parapet -> Badminton Court -> Circular Fountain -> Garden Gazebo
    # =========================================================================
    pod_y = STILT_H + 0.35
    pod_w = 7.55
    pod_d = 18.60
    # Structural deck + travertine court paving
    add_box(bm, M_PIL, pod_w, 0.24, pod_d, gate_cx, pod_y - 0.10, 0.0)
    add_box(bm, M_VIT, pod_w - 0.4, 0.06, pod_d - 0.4, gate_cx, pod_y + 0.03, 0.0)
    # Front & Rear Brick/White Flower Planter Parapet Walls (`terrace-garden.webp`)
    for p_z in (9.12, -9.12):
        add_box(bm, M_PIL, pod_w - 0.1, 0.72, 0.38, gate_cx, pod_y + 0.38, p_z)
        add_box(bm, M_TERR, pod_w - 0.2, 0.14, 0.44, gate_cx, pod_y + 0.76, p_z)
        add_box(bm, M_TURF, pod_w - 0.6, 0.24, 0.30, gate_cx, pod_y + 0.88, p_z)
        # Pink/white floral blossoms along front planter parapet
        for fx_i in range(-6, 7):
            add_cyl(bm, M_TERR if fx_i % 2 == 0 else M_PIL, 0.14, 0.08, 0.12, gate_cx + fx_i * 0.48, pod_y + 1.04, p_z, segs=6)

    # 1) Green/Blue Badminton Court (Front-Mid Podium z = +4.4)
    bc_z = 4.4
    add_box(bm, M_TURF, 5.6, 0.04, 7.6, gate_cx, pod_y + 0.06, bc_z)
    add_box(bm, M_WATER, 4.4, 0.045, 6.6, gate_cx, pod_y + 0.065, bc_z)
    # Crisp White Court Boundary & Service Lines
    for lx in (-2.2, 2.2):
        add_box(bm, M_PIL, 0.07, 0.05, 6.6, gate_cx + lx, pod_y + 0.07, bc_z)
    for lz in (-3.3, -1.2, 1.2, 3.3):
        add_box(bm, M_PIL, 4.4, 0.05, 0.07, gate_cx, pod_y + 0.07, bc_z + lz)
    add_box(bm, M_PIL, 0.06, 0.05, 6.6, gate_cx, pod_y + 0.07, bc_z)
    # Net Posts & Top Net Tape across court center
    for nx in (-2.35, 2.35):
        add_cyl(bm, M_CHR, 0.04, 0.04, 1.35, gate_cx + nx, pod_y + 0.72, bc_z, segs=8)
    add_box(bm, M_PIL, 4.70, 0.08, 0.04, gate_cx, pod_y + 1.34, bc_z)
    add_box(bm, M_GLASS, 4.70, 0.56, 0.02, gate_cx, pod_y + 1.02, bc_z)
    # Courtyard Corner Palm Planters & Garden Benches flanking court
    for px in (-2.85, 2.85):
        add_box(bm, M_ESPR, 0.52, 0.42, 1.55, gate_cx + px, pod_y + 0.25, bc_z + 1.6)
        add_box(bm, M_PIL, 0.68, 0.42, 0.68, gate_cx + px, pod_y + 0.25, bc_z + 3.4)
        add_cyl(bm, 7, 0.58, 0.18, 1.05, gate_cx + px, pod_y + 0.88, bc_z + 3.4, segs=8)

    # 2) Circular Cascading Lotus Fountain on Podium (Mid-Rear Courtyard z = -1.8, behind Badminton Court)
    ft_z = -1.8
    add_lathe_profile(
        bm, M_PIL,
        [(1.88, 0.0), (1.94, 0.36), (1.72, 0.40), (1.65, 0.12), (0.36, 0.12)],
        gate_cx, pod_y + 0.04, ft_z, segs=22,
    )
    add_lathe_profile(
        bm, M_VIT,
        [(0.34, 0.0), (0.24, 0.32), (0.86, 0.52), (0.90, 0.62), (0.26, 0.66), (0.18, 1.06), (0.48, 1.20), (0.10, 1.38)],
        gate_cx, pod_y + 0.16, ft_z, segs=18,
    )
    add_cyl(bm, M_WATER, 1.64, 1.64, 0.05, gate_cx, pod_y + 0.32, ft_z, segs=22)

    # 3) Open Pitched-Roof Garden Gazebo at Rear of Podium Courtyard (z = -6.6)
    gz_z = -6.6
    add_box(bm, M_VIT, 3.80, 0.18, 3.40, gate_cx, pod_y + 0.11, gz_z)
    for gx_o in (-1.48, 1.48):
        for gz_o in (-1.28, 1.28):
            add_cyl(bm, M_PIL, 0.13, 0.15, 2.25, gate_cx + gx_o, pod_y + 1.30, gz_z + gz_o, segs=10)
    # Gazebo Seating Benches & Central Tea Pedestal
    for gz_b in (-1.05, 1.05):
        add_box(bm, M_ESPR, 2.20, 0.38, 0.48, gate_cx, pod_y + 0.38, gz_z + gz_b)
    add_cyl(bm, M_ESPR, 0.45, 0.38, 0.52, gate_cx, pod_y + 0.42, gz_z, segs=10)
    # Gazebo Pitched Roof & Warm Hanging Lantern
    add_box(bm, M_PIL, 4.10, 0.16, 3.70, gate_cx, pod_y + 2.48, gz_z)
    add_cyl(bm, M_TERR, 2.55, 0.22, 0.95, gate_cx, pod_y + 3.00, gz_z, segs=4)
    add_cyl(bm, M_LAMP, 0.16, 0.12, 0.22, gate_cx, pod_y + 2.28, gz_z, segs=10)

    # =========================================================================
    # FRONT ENTRANCE GATE (`\---/` centered on Arrival Axis x = 0.42, z = 14.4)
    # =========================================================================
    add_trapezoid_pier(bm, M_VIT, 1.95, 1.35, 4.10, 2.10, gate_cx - 5.2, 0.35, 14.4, slant_x=0.35)
    add_trapezoid_pier(bm, M_VIT, 1.95, 1.35, 4.10, 2.10, gate_cx + 5.2, 0.35, 14.4, slant_x=-0.35)
    add_box(bm, M_SLATE, 15.2, 0.92, 3.60, gate_cx, 4.46, 14.4)
    add_box(bm, M_GOLD, 15.4, 0.10, 3.72, gate_cx, 4.94, 14.4)
    add_box(bm, M_PIL, 15.6, 0.14, 3.80, gate_cx, 5.06, 14.4)
    add_box(bm, M_LAMP, 12.6, 0.05, 0.18, gate_cx, 3.96, 15.2)
    # Gate Arch Coffers & Brass Urn Finials
    for gx in (-3.8, -1.9, 0.0, 1.9, 3.8):
        add_box(bm, M_GOLD, 0.24, 0.12, 3.45, gate_cx + gx, 3.98, 14.4)
    for px in (-6.8, 6.8):
        add_lathe_profile(bm, M_GOLD, [(0.26, 0.0), (0.34, 0.24), (0.18, 0.48), (0.24, 0.62)], gate_cx + px, 5.13, 14.4, segs=10)

    # Gate Waterwall Feature right beside East Gate Pier
    add_box(bm, M_ESPR, 3.2, 1.45, 0.38, gate_cx + 2.4, 1.05, 14.1)
    add_box(bm, M_WATER, 2.8, 1.25, 0.16, gate_cx + 2.4, 1.05, 14.28)

    # Avenue Light Bollards along Ground Entrance Drive (`z = 10.6..13.2` leading into Stilt Arcade)
    for z_pos in (10.6, 12.0, 13.2):
        for lx in (gate_cx - 5.15, gate_cx + 5.15):
            add_cyl(bm, M_ESPR, 0.09, 0.11, 0.72, lx, 0.96, z_pos, segs=10)
            add_cyl(bm, M_LAMP, 0.08, 0.08, 0.22, lx, 1.40, z_pos, segs=10)

    # =========================================================================
    # COMPLETE PROPERTY BOUNDARY WALLS WITH INSET STONE PANELS (`shree-tower-8.webp` & `aeirial-view.webp`)
    # Front Left (-34.2 .. -6.2), Front Right (+7.0 .. +36.0), Side Return Walls (x = -34.2 & x = +36.0), Rear Wall (z = -15.6)
    # =========================================================================
    def add_compound_wall_span_x(x_start: float, x_end: float, z_w: float, add_front_turf: bool = False):
        cx_w = (x_start + x_end) * 0.5
        span = abs(x_end - x_start)
        add_box(bm, M_STUC, span, 1.65, 0.42, cx_w, 1.05, z_w)
        add_box(bm, M_ESPR, span + 0.2, 0.15, 0.54, cx_w, 1.92, z_w)
        if add_front_turf:
            add_box(bm, M_TURF, span - 0.8, 0.48, 1.15, cx_w, 0.62, z_w + 1.0)
        p_x = min(x_start, x_end) + 0.6
        end_x = max(x_start, x_end) - 0.4
        while p_x <= end_x:
            add_box(bm, M_PIL, 0.46, 2.08, 0.62, p_x, 1.28, z_w)
            if p_x + 4.0 <= end_x + 0.4:
                add_box(bm, M_VIT, 2.80, 0.92, 0.48, p_x + 2.0, 1.15, z_w)
            p_x += 4.2

    add_compound_wall_span_x(-34.2, -6.2, 14.4, add_front_turf=True)
    add_compound_wall_span_x(7.0, 36.0, 14.4, add_front_turf=True)
    add_compound_wall_span_x(-34.2, 36.0, -15.6, add_front_turf=False)
    for side_x in (-34.2, 36.0):
        add_box(bm, M_STUC, 0.42, 1.65, 30.0, side_x, 1.05, -0.6)
        add_box(bm, M_ESPR, 0.54, 0.15, 30.2, side_x, 1.92, -0.6)
        for p_z in range(-15, 15, 5):
            add_box(bm, M_PIL, 0.62, 2.08, 0.46, side_x, 1.28, float(p_z))

    # =========================================================================
    # SACRED GANESH MANDIR TEMPLE AT FRONT-RIGHT COMPOUND CORNER BESIDE BLOCK B
    # Matches exact real location in `aeirial-view.webp`, `shree-tower-1.webp` & `shree-tower-8.webp`!
    # Center: (mx = 32.2, mz = 11.2) neatly inside boundary wall x = +36.0, z = +14.4
    # =========================================================================
    mx, mz = 32.2, 11.2
    add_box(bm, M_VIT, 4.4, 0.36, 4.4, mx, 0.66, mz)
    add_box(bm, M_PIL, 3.8, 0.24, 3.8, mx, 0.96, mz)
    # Ceremonial entry steps facing west/courtyard (-X / +Z toward Block B apron)
    for st in range(3):
        add_box(bm, M_VIT, 0.38, 0.12, 2.0 - st * 0.2, mx - 2.35 + st * 0.30, 0.54 + st * 0.14, mz)
    for cx, cz in [(-1.28, -1.28), (1.28, -1.28), (-1.28, 1.28), (1.28, 1.28)]:
        add_lathe_profile(
            bm, M_PIL,
            [(0.28, 0.0), (0.28, 0.16), (0.18, 0.26), (0.16, 1.15), (0.19, 1.24), (0.15, 1.90), (0.24, 2.04), (0.26, 2.24)],
            mx + cx, 1.08, mz + cz, segs=14,
        )
        add_cyl(bm, M_GOLD, 0.21, 0.21, 0.06, mx + cx, 3.04, mz + cz, segs=12)
    # Carved scalloped sanctum portal & glowing warm interior Shrine facing courtyard (-X)
    add_box(bm, M_PIL, 2.00, 2.15, 2.00, mx, 2.15, mz)
    add_box(bm, M_GOLD, 0.08, 1.68, 1.26, mx - 1.02, 1.92, mz)
    add_box(bm, M_LAMP, 0.12, 1.52, 0.94, mx - 1.06, 1.88, mz)
    # Triple stepped eaves + Carved Ribbed White/Terracotta Shikhara + Gold Kalash + Flag
    add_box(bm, M_TERR, 3.70, 0.16, 3.70, mx, 3.34, mz)
    add_box(bm, M_PIL, 3.25, 0.16, 3.25, mx, 3.48, mz)
    add_lathe_profile(
        bm, M_PIL,
        [(1.65, 0.0), (1.42, 0.45), (1.10, 1.02), (0.70, 1.62), (0.38, 2.06), (0.18, 2.26)],
        mx, 3.55, mz, segs=16,
    )
    for rib_i in range(8):
        ang = rib_i * (math.pi / 4.0)
        for tier_idx, (rad, ty, bh, bw) in enumerate([(1.38, 4.00, 0.62, 0.26), (1.04, 4.62, 0.54, 0.22), (0.68, 5.14, 0.44, 0.16)]):
            rx = mx + math.cos(ang) * rad
            rz = mz + math.sin(ang) * rad
            add_box(bm, M_PIL if tier_idx == 1 else M_TERR, bw, bh, bw, rx, ty, rz)
    add_lathe_profile(
        bm, M_GOLD,
        [(0.32, 0.0), (0.24, 0.12), (0.34, 0.22), (0.12, 0.38), (0.22, 0.56), (0.04, 1.04)],
        mx, 5.82, mz, segs=12,
    )
    # Traditional Crimson Temple Pennant Flag beside Brass Kalasha
    add_cyl(bm, M_GOLD, 0.025, 0.025, 1.05, mx + 0.12, 6.65, mz, segs=6)
    add_box(bm, M_TERR, 0.55, 0.26, 0.03, mx + 0.40, 7.04, mz)

    # Finished Ground Lobby Colonnade Plinth under both Wings (non-clickable enclosed architectural podium matching real facade)
    for blk in ("Block A", "Block B"):
        cfg = data["BLOCK_CONFIG"][blk]
        cx = -16.5 if blk == "Block A" else 16.5
        w, d = float(cfg["widthM"]), float(cfg["depthM"])
        # Warm enclosed cream lobby podium core inside perimeter colonnade (eliminates hollow dark parking cave look)
        add_box(bm, M_STUC, w - 1.15, STILT_H, d - 1.15, cx, STILT_H * 0.5 + 0.35, 0.0)
        # Ground plinth skirting & Classical white horizontal podium band
        add_box(bm, M_PIL, w + 0.45, 0.32, d + 0.45, cx, STILT_H + 0.22, 0.0)
        add_box(bm, M_VIT, w + 0.55, 0.24, d + 0.55, cx, 0.46, 0.0)
        # Perimeter Classical White Colonnade Piers & Espresso corner framing
        for dx in (-w * 0.46, -w * 0.20, 0.0, w * 0.20, w * 0.46):
            for dz in (-d * 0.46, d * 0.46):
                add_box(bm, M_PIL, 0.62, STILT_H, 0.62, cx + dx, STILT_H * 0.5 + 0.35, dz)
                add_box(bm, M_STUC, 0.82, 0.24, 0.82, cx + dx, 0.52, dz)
        # Espresso Corner Anchors + Grand Warm-Lit Front Vestibule Glazing per wing
        for sx in (-w * 0.46, w * 0.46):
            add_box(bm, M_ESPR, 1.35, STILT_H, 1.35, cx + sx, STILT_H * 0.5 + 0.35, d * 0.455)
        add_box(bm, M_SLATE, 4.4, 2.15, 0.14, cx, 1.48, d * 0.462)
        add_box(bm, M_GLASS, 4.0, 1.95, 0.06, cx, 1.48, d * 0.465)
        add_box(bm, M_LAMP, 3.6, 0.08, 0.16, cx, STILT_H + 0.05, d * 0.48)

    # Natural Feather-Frond Palms inside Arrival Courtyard & Podium Corners
    for idx, (tx, tz, ht) in enumerate([
        (-7.4, 12.6, 6.4), (8.2, 12.6, 6.4),
        (-31.6, 12.2, 6.0), (24.0, 12.4, 5.8),
        (-4.8, -13.4, 6.2), (5.6, -13.4, 6.2),
        (0.4, -14.0, 5.8),
    ]):
        add_palm_cluster(bm, tx, tz, height=ht, seed=idx + 1)

    # Lush Multi-Branch Shade Trees along Side Property Borders, Rear Border Treeline & Opposite Street Edge
    for idx, (tx, tz, ht) in enumerate([
        (-33.4, 4.5, 6.2), (-33.4, -6.5, 6.4),
        (35.0, 3.2, 6.2), (35.0, -7.2, 6.4),
        (-28.5, -18.2, 6.8), (-18.0, -18.8, 7.2), (-8.5, -18.4, 6.6),
        (9.5, -18.4, 6.6), (19.5, -18.8, 7.2), (30.0, -18.2, 6.8),
        (-24.0, 30.2, 6.2), (-9.0, 30.4, 6.0), (11.5, 30.4, 6.0), (26.5, 30.2, 6.2),
    ]):
        add_shade_tree(bm, tx, tz, height=ht, seed=idx + 11)

    finalize_object("Campus_Mesh", bm, mats, campus, Vector(), bevel_w=0.0)


def main():
    clear_scene()
    data = json.loads(UNITS_JSON.read_text(encoding="utf-8"))
    mats = make_photoreal_pbr_materials()

    for blk in ("Block A", "Block B"):
        cfg = data["BLOCK_CONFIG"][blk]
        w, d = float(cfg["widthM"]), float(cfg["depthM"])
        wing_x = -16.5 if blk == "Block A" else 16.5
        short_b = "BlockA" if blk == "Block A" else "BlockB"

        for f in range(1, 7):
            y0 = STILT_H + 0.35 + (f - 1) * PITCH
            build_wing_floor(short_b, f, wing_x, y0, w, d, mats)

        roof_y = STILT_H + 0.35 + 6 * PITCH
        build_wing_rooftop(short_b, wing_x, roof_y, w, d, mats)

    build_campus(data, mats)

    OUT_GLB.parent.mkdir(parents=True, exist_ok=True)
    bpy.ops.export_scene.gltf(
        filepath=str(OUT_GLB),
        export_format="GLB",
        export_yup=True,
        export_apply=True,
        export_normals=True,
        export_materials="EXPORT",
        export_vertex_color="ACTIVE",
        export_image_format="WEBP",
        export_draco_mesh_compression_enable=True,
        export_draco_mesh_compression_level=6,
    )
    print(f"EXPORTED_EXTERIOR_V3_GLB: {OUT_GLB} ({OUT_GLB.stat().st_size} bytes)")

    setup_cycles_world(samples=16)
    scene = bpy.context.scene
    scene.render.resolution_x = 1280
    scene.render.resolution_y = 720
    scene.render.filepath = str(PREVIEW_PNG)

    cam_data = bpy.data.cameras.new("PreviewCam")
    cam_data.lens = 28
    cam_obj = bpy.data.objects.new("PreviewCam", cam_data)
    scene.collection.objects.link(cam_obj)
    cam_obj.location = (0.0, -49.0, 20.5)
    direction = Vector((0.0, 0.0, 9.0)) - cam_obj.location
    cam_obj.rotation_euler = direction.to_track_quat("-Z", "Y").to_euler()
    scene.camera = cam_obj

    bpy.ops.render.render(write_still=True)
    print(f"RENDERED_PREVIEW: {PREVIEW_PNG}")


if __name__ == "__main__":
    main()
