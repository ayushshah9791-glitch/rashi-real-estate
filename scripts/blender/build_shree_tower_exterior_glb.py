"""
Blender 5.3 Architectural Generator -> Twin-Wing Shree Tower Exterior + Furnished Cutaway .glb
AND Matched Orthographic Block B Top-Down 3D Cutaway Render
-------------------------------------------------------------------------------------------
Exports:
  1. public/models/shree-tower-exterior.glb  (Draco-compressed, segmented per floor + roof + campus)
  2. scratch/block-b-ortho-raw.png           (Matched top-down Cycles/Eevee Block B plate for 3D plan viewer)

Every floor node (BlockA_Floor_1..6, BlockB_Floor_1..6) is grouped into clean Empty parents:
  - Facade architecture (classical Doric pilasters + capitals/plinths, espresso fluted fins,
    chamfered balcony decks, stanchions, glass rails, window mullions & cornices)
  - Furnished Unit Interiors (multi-part tapered-leg sofas, bolstered beds, beveled dining chairs,
    kitchen counters with gooseneck taps & basins, bath vanities, balcony potted plants)
"""

import argparse
import json
import math
import sys
from pathlib import Path

import bpy
import bmesh
from mathutils import Matrix, Vector

SCRIPT_DIR = Path(__file__).resolve().parent
ASSETS_DIR = SCRIPT_DIR / "assets"
UNITS_JSON = SCRIPT_DIR / "shree_units.json"
FLOOR_PITCH = 2.65
STILT_H = 2.55


def parse_args():
    argv = sys.argv[sys.argv.index("--") + 1 :] if "--" in sys.argv else []
    p = argparse.ArgumentParser()
    p.add_argument("--out-glb", default="public/models/shree-tower-exterior.glb")
    p.add_argument("--out-blockb-png", default="")
    p.add_argument("--samples", type=int, default=28)
    return p.parse_args(argv)


def clear_scene():
    bpy.ops.wm.read_factory_settings(use_empty=True)


def setup_world(samples: int):
    scene = bpy.context.scene
    engine_items = bpy.types.RenderSettings.bl_rna.properties["engine"].enum_items.keys()
    scene.render.engine = "CYCLES"
    scene.cycles.device = "CPU"
    scene.cycles.samples = samples
    scene.cycles.use_adaptive_sampling = True
    scene.cycles.use_denoising = True
    try:
        scene.cycles.denoiser = "OPENIMAGEDENOISE"
    except Exception:
        pass
    scene.view_settings.view_transform = "AgX"

    world = bpy.data.worlds.new("ShreeExtWorld")
    scene.world = world
    world.use_nodes = True
    wt = world.node_tree
    wt.nodes.clear()
    out = wt.nodes.new("ShaderNodeOutputWorld")
    bg = wt.nodes.new("ShaderNodeBackground")
    bg.inputs["Strength"].default_value = 0.92
    hdri = ASSETS_DIR / "sky_1k.hdr"
    if hdri.exists():
        env = wt.nodes.new("ShaderNodeTexEnvironment")
        env.image = bpy.data.images.load(str(hdri), check_existing=True)
        wt.links.new(env.outputs["Color"], bg.inputs["Color"])
    else:
        bg.inputs["Color"].default_value = (0.58, 0.72, 0.88, 1.0)
    wt.links.new(bg.outputs["Background"], out.inputs["Surface"])


def load_tex(folder: str, kind: str, cs: str = "sRGB"):
    # Prefer optimized 512px WebP maps in public/textures/pbr so Draco GLB stays compact & fast
    pbr_webp = SCRIPT_DIR.parent.parent / "public" / "textures" / "pbr" / folder / f"{kind}.webp"
    if pbr_webp.exists():
        im = bpy.data.images.load(str(pbr_webp), check_existing=True)
        try:
            im.colorspace_settings.name = cs
        except Exception:
            pass
        return im
    d = ASSETS_DIR / folder
    for ext in ("jpg", "png"):
        p = d / f"{kind}.{ext}"
        if p.exists():
            im = bpy.data.images.load(str(p), check_existing=True)
            try:
                im.colorspace_settings.name = cs
            except Exception:
                pass
            return im
    return None


def make_mat(
    name: str,
    folder: str = "",
    tint=(0.9, 0.9, 0.9, 1.0),
    rough=0.55,
    metal=0.0,
    sheen=0.0,
    coat=0.0,
    alpha=1.0,
    em_col=None,
    em_str=0.0,
):
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    nt = m.node_tree
    nt.nodes.clear()
    out = nt.nodes.new("ShaderNodeOutputMaterial")
    bsdf = nt.nodes.new("ShaderNodeBsdfPrincipled")
    bsdf.inputs["Base Color"].default_value = tint
    bsdf.inputs["Roughness"].default_value = rough
    bsdf.inputs["Metallic"].default_value = metal
    bsdf.inputs["Sheen Weight"].default_value = sheen
    bsdf.inputs["Coat Weight"].default_value = coat
    bsdf.inputs["Alpha"].default_value = alpha
    if em_col and em_str > 0:
        bsdf.inputs["Emission Color"].default_value = (*em_col, 1.0)
        bsdf.inputs["Emission Strength"].default_value = em_str
    nt.links.new(bsdf.outputs["BSDF"], out.inputs["Surface"])

    if folder:
        diff = load_tex(folder, "diff", "sRGB")
        rgh = load_tex(folder, "rough", "Non-Color")
        nor = load_tex(folder, "nor", "Non-Color")
        if diff:
            td = nt.nodes.new("ShaderNodeTexImage")
            td.image = diff
            mix = nt.nodes.new("ShaderNodeMix")
            mix.data_type = "RGBA"
            mix.blend_type = "MULTIPLY"
            mix.inputs["Factor"].default_value = 0.85
            mix.inputs["B"].default_value = tint
            nt.links.new(td.outputs["Color"], mix.inputs["A"])
            nt.links.new(mix.outputs["Result"], bsdf.inputs["Base Color"])
        if rgh:
            tr = nt.nodes.new("ShaderNodeTexImage")
            tr.image = rgh
            nt.links.new(tr.outputs["Color"], bsdf.inputs["Roughness"])
        if nor:
            tn = nt.nodes.new("ShaderNodeTexImage")
            tn.image = nor
            nm = nt.nodes.new("ShaderNodeNormalMap")
            nm.inputs["Strength"].default_value = 0.45
            nt.links.new(tn.outputs["Color"], nm.inputs["Color"])
            nt.links.new(nm.outputs["Normal"], bsdf.inputs["Normal"])

    if alpha < 0.99:
        try:
            m.blend_method = "BLEND"
        except Exception:
            pass
    return m


def add_box(bm, mid: int, w: float, h: float, d: float, tx: float, ty: float, tz: float):
    if w <= 0.002 or h <= 0.002 or d <= 0.002:
        return
    cx, cy, cz = tx, -tz, ty
    ret = bmesh.ops.create_cube(bm, size=1.0, matrix=Matrix.Translation((cx, cy, cz)) @ Matrix.Diagonal((w, d, h, 1.0)))
    vset = set(ret["verts"])
    for f in bm.faces:
        if all(v in vset for v in f.verts):
            f.material_index = mid


def add_cyl(bm, mid: int, r1: float, r2: float, h: float, tx: float, ty: float, tz: float, segs=12):
    cx, cy, cz = tx, -tz, ty
    ret = bmesh.ops.create_cone(
        bm,
        cap_ends=True,
        cap_tris=False,
        segments=segs,
        radius1=r1,
        radius2=r2,
        depth=h,
        matrix=Matrix.Translation((cx, cy, cz)),
    )
    vset = set(ret["verts"])
    for f in bm.faces:
        if all(v in vset for v in f.verts):
            f.material_index = mid
            f.smooth = True


def add_sphere(bm, mid: int, rad: float, tx: float, ty: float, tz: float, u=12, v=8):
    cx, cy, cz = tx, -tz, ty
    ret = bmesh.ops.create_uvsphere(bm, u_segments=u, v_segments=v, radius=rad, matrix=Matrix.Translation((cx, cy, cz)))
    vset = set(ret["verts"])
    for f in bm.faces:
        if all(vtx in vset for vtx in f.verts):
            f.material_index = mid
            f.smooth = True


def add_gable_prism(bm, mid: int, span_x: float, height: float, depth_z: float, tx: float, ty: float, tz: float):
    """Pitched triangular pediment with beveled fascia & overhanging eaves."""
    cx, cy, cz = tx, -tz, ty
    hx, hy = span_x * 0.5, depth_z * 0.5
    v = [
        bm.verts.new((cx - hx, cy - hy, cz)),
        bm.verts.new((cx + hx, cy - hy, cz)),
        bm.verts.new((cx, cy - hy, cz + height)),
        bm.verts.new((cx - hx, cy + hy, cz)),
        bm.verts.new((cx + hx, cy + hy, cz)),
        bm.verts.new((cx, cy + hy, cz + height)),
    ]
    tris_quads = [
        (0, 1, 2),
        (5, 4, 3),
        (0, 3, 4, 1),
        (0, 2, 5, 3),
        (1, 4, 5, 2),
    ]
    for q in tris_quads:
        f = bm.faces.new([v[i] for i in q])
        f.material_index = mid


def cube_uv(bm, scale=0.45):
    uv_layer = bm.loops.layers.uv.verify()
    for f in bm.faces:
        n = f.normal
        ax, ay, az = abs(n.x), abs(n.y), abs(n.z)
        for lp in f.loops:
            c = lp.vert.co
            if az >= ax and az >= ay:
                lp[uv_layer].uv = (c.x * scale, c.y * scale)
            elif ax >= ay and ax >= az:
                lp[uv_layer].uv = (c.y * scale, c.z * scale)
            else:
                lp[uv_layer].uv = (c.x * scale, c.z * scale)


def commit_mesh(name: str, bm: bmesh.types.BMesh, mats, parent, bevel_w: float = 0.014):
    cube_uv(bm, 0.45)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    mesh = bpy.data.meshes.new(name)
    bm.to_mesh(mesh)
    bm.free()
    obj = bpy.data.objects.new(name, mesh)
    bpy.context.scene.collection.objects.link(obj)
    for m in mats:
        obj.data.materials.append(m)
    if parent:
        obj.parent = parent
    if bevel_w > 0:
        mod = obj.modifiers.new("Bevel", "BEVEL")
        mod.width = bevel_w
        mod.segments = 2
        mod.limit_method = "ANGLE"
        mod.angle_limit = math.radians(32)
        bpy.context.view_layer.objects.active = obj
        obj.select_set(True)
        bpy.ops.object.modifier_apply(modifier=mod.name)
        obj.select_set(False)
    return obj


def main():
    args = parse_args()
    data = json.loads(UNITS_JSON.read_text(encoding="utf-8"))
    clear_scene()
    setup_world(args.samples)

    mats = [
        make_mat("M_Stucco_Cream", "stucco_facade", (0.94, 0.90, 0.84, 1.0), 0.72),                  # 0
        make_mat("M_Espresso_Walnut", "wood_walnut", (0.28, 0.19, 0.14, 1.0), 0.56),                 # 1
        make_mat("M_White_Pilaster", "stucco_facade", (0.97, 0.96, 0.94, 1.0), 0.48),                # 2
        make_mat("M_Terracotta_Roof", "shree_crimson", (0.68, 0.20, 0.15, 1.0), 0.52),               # 3
        make_mat("M_Terrace_Turf", "turf_grass", (0.26, 0.46, 0.29, 1.0), 0.88, sheen=0.4),          # 4
        make_mat("M_Oak_Floor", "wood_oak", (0.80, 0.65, 0.47, 1.0), 0.46),                          # 5
        make_mat("M_Vitrified", "shree_vitrified", (0.97, 0.95, 0.91, 1.0), 0.22, coat=0.45),        # 6
        make_mat("M_Sofa_Fabric", "fabric_sofa", (0.93, 0.90, 0.85, 1.0), 0.84, sheen=1.0),          # 7
        make_mat("M_Pillow_Warm", "fabric_rug", (0.76, 0.58, 0.36, 1.0), 0.78, sheen=1.0),           # 8
        make_mat("M_Rug_Weave", "fabric_rug", (0.78, 0.69, 0.54, 1.0), 0.90, sheen=0.9),             # 9
        make_mat("M_Bath_Blue", "shree_bath_tile", (0.90, 0.95, 0.98, 1.0), 0.24, coat=0.4),         # 10
        make_mat("M_Emerald_Granite", "shree_vitrified", (0.16, 0.32, 0.26, 1.0), 0.24, coat=0.6),   # 11
        make_mat("M_Crimson_Throw", "shree_crimson", (0.68, 0.24, 0.19, 1.0), 0.74, sheen=0.8),      # 12
        make_mat("M_Chrome_Metal", "", (0.82, 0.84, 0.86, 1.0), 0.18, metal=0.92),                   # 13
        make_mat("M_Brass_Gold", "", (0.84, 0.70, 0.42, 1.0), 0.26, metal=0.88),                     # 14
        make_mat("M_Charcoal_Slate", "", (0.12, 0.13, 0.15, 1.0), 0.38, metal=0.22),                 # 15
        make_mat("M_Lamp_Glow", "", (1.0, 0.92, 0.76, 1.0), 0.25, em_col=(1.0, 0.74, 0.38), em_str=3.5),# 16
        make_mat("M_SeaGlass", "", (0.34, 0.64, 0.66, 1.0), 0.06, coat=1.0, alpha=0.42),             # 17
    ]
    (M_STUC, M_ESPR, M_PIL, M_TERR, M_TURF, M_OAK, M_VIT, M_SOFA, M_PILW,
     M_RUG, M_BATH, M_GRAN, M_CRIM, M_CHR, M_GOLD, M_SLATE, M_LAMP, M_GLASS) = range(18)

    # 1. Build Detailed Campus Gate, Mandir, Fountain, and Trees under Campus_Courtyard
    campus_parent = bpy.data.objects.new("Campus_Courtyard", None)
    bpy.context.scene.collection.objects.link(campus_parent)

    bm_camp = bmesh.new()
    # Elevated stone compound podium + herringbone driveway
    add_box(bm_camp, M_STUC, 64.0, 0.48, 30.0, 0.0, 0.24, 0.0)
    add_box(bm_camp, M_SLATE, 11.4, 0.10, 26.0, 0.0, 0.51, 6.2)
    # Stone gate piers with classical plinth caps & grand cantilevered charcoal canopy
    for sx in (-4.8, 4.8):
        add_box(bm_camp, M_PIL, 1.65, 4.05, 1.85, sx, 2.02, 14.2)
        add_box(bm_camp, M_ESPR, 1.90, 0.35, 2.10, sx, 4.05, 14.2)
        add_box(bm_camp, M_STUC, 1.95, 0.42, 2.15, sx, 0.25, 14.2)
    add_box(bm_camp, M_SLATE, 13.6, 0.88, 3.45, 0.0, 4.28, 14.2)
    add_box(bm_camp, M_GOLD, 13.8, 0.12, 3.55, 0.0, 4.74, 14.2)
    # Perimeter stone walls + coping + turf beds
    for sx in (-17.4, 17.4):
        add_box(bm_camp, M_STUC, 22.8, 1.75, 0.44, sx, 1.12, 14.2)
        add_box(bm_camp, M_ESPR, 23.0, 0.16, 0.56, sx, 2.04, 14.2)
        add_box(bm_camp, M_TURF, 21.8, 0.55, 1.05, sx, 0.62, 15.05)

    # White Ganesh Mandir with Octagonal Stepped Drum & Kalash Spire
    add_box(bm_camp, M_VIT, 4.4, 0.35, 4.4, 0.0, 0.65, -10.5)
    add_box(bm_camp, M_PIL, 3.6, 2.25, 3.6, 0.0, 1.92, -10.5)
    for cx, cz in [(-1.45, -1.45), (1.45, -1.45), (-1.45, 1.45), (1.45, 1.45)]:
        add_cyl(bm_camp, M_PIL, 0.20, 0.16, 2.25, cx, 1.92, -10.5 + cz, segs=10)
    add_cyl(bm_camp, M_TERR, 2.15, 0.35, 2.45, 0.0, 4.25, -10.5, segs=12)
    add_cyl(bm_camp, M_GOLD, 0.20, 0.04, 1.15, 0.0, 5.95, -10.5, segs=10)

    # Courtyard Multi-Tiered Lotus Fountain Rim
    add_cyl(bm_camp, M_PIL, 3.35, 3.55, 0.52, 0.0, 0.72, 2.2, segs=24)
    add_cyl(bm_camp, M_GOLD, 3.40, 3.40, 0.08, 0.0, 1.0, 2.2, segs=24)
    add_cyl(bm_camp, M_VIT, 1.25, 1.55, 0.95, 0.0, 1.05, 2.2, segs=18)

    # Sculpted Courtyard Palm & Ashoka Trees (Trunk + Multi-Tier Canopy)
    tree_pts = [(-6.6, 11.2), (6.6, 11.2), (-6.6, -11.0), (6.6, -11.0), (-31.5, 10.0), (31.5, 10.0), (-31.5, -10.0), (31.5, -10.0)]
    for tx, tz in tree_pts:
        add_cyl(bm_camp, M_ESPR, 0.22, 0.14, 2.35, tx, 1.42, tz, segs=8)
        add_sphere(bm_camp, M_TURF, 1.45, tx, 3.25, tz, u=10, v=7)
        add_sphere(bm_camp, M_TURF, 1.05, tx + 0.55, 2.85, tz + 0.35, u=8, v=6)

    # Stilt Parking Columns under Block A & Block B with Doric Plinths
    for blk in ("Block A", "Block B"):
        cfg = data["BLOCK_CONFIG"][blk]
        cx = -15.5 if blk == "Block A" else 15.5
        w, d = float(cfg["widthM"]), float(cfg["depthM"])
        for dx in (-w * 0.42, -w * 0.14, w * 0.14, w * 0.42):
            for dz in (-d * 0.42, 0.0, d * 0.42):
                add_box(bm_camp, M_PIL, 0.68, STILT_H, 0.68, cx + dx, STILT_H * 0.5 + 0.35, dz)
                add_box(bm_camp, M_STUC, 0.92, 0.28, 0.92, cx + dx, 0.49, dz)
        add_box(bm_camp, M_ESPR, 3.8, STILT_H, 5.4, cx, STILT_H * 0.5 + 0.35, 0.0)

    commit_mesh("Campus_Geometry", bm_camp, mats, campus_parent, bevel_w=0.025)

    # 2. Build Per-Floor Real Architectural Meshes + Detailed Multi-Part Interiors for Block A & Block B
    for blk in ("Block A", "Block B"):
        cfg = data["BLOCK_CONFIG"][blk]
        wing_x = -15.5 if blk == "Block A" else 15.5
        w, d = float(cfg["widthM"]), float(cfg["depthM"])
        units = [u for u in data["SHREE_TOWER_UNITS"] if u["block"] == blk]
        short_b = "BlockA" if blk == "Block A" else "BlockB"

        for f in range(1, 7):
            flr_parent = bpy.data.objects.new(f"{short_b}_Floor_{f}", None)
            bpy.context.scene.collection.objects.link(flr_parent)
            flr_parent.location = (wing_x, 0.0, STILT_H + 0.35 + (f - 1) * FLOOR_PITCH)

            # A. Architectural Exterior Shell (Pilasters + Capitals + Fluted Fins + Cornices)
            bm_ext = bmesh.new()
            # Main bevel-edged structural floor plate & soffit slab
            add_box(bm_ext, M_STUC, w, 0.28, d, 0.0, 0.14, 0.0)
            add_box(bm_ext, M_PIL, w + 0.24, 0.16, d + 0.24, 0.0, 0.24, 0.0)

            # Classical fluted pilasters + Capitals + Stepped Plinths front & rear
            fin_xs = (-w * 0.36, -w * 0.12, w * 0.12, w * 0.36)
            for idx_x, fx in enumerate(fin_xs):
                mat_col = M_ESPR if idx_x % 2 == 0 else M_PIL
                for s_z in (-1.0, 1.0):
                    pz = s_z * (d * 0.5 + 0.14)
                    # Main pier shaft
                    add_box(bm_ext, mat_col, 0.88, FLOOR_PITCH - 0.18, 0.42, fx, FLOOR_PITCH * 0.5, pz)
                    # Extruded fluted vertical rib on espresso fins
                    if idx_x % 2 == 0:
                        for sub in (-0.24, 0.0, 0.24):
                            add_box(bm_ext, M_ESPR, 0.12, FLOOR_PITCH - 0.26, 0.50, fx + sub, FLOOR_PITCH * 0.5, pz)
                    # Doric capital & base collar on white classical columns
                    else:
                        add_box(bm_ext, M_PIL, 1.12, 0.22, 0.58, fx, FLOOR_PITCH - 0.12, pz)
                        add_box(bm_ext, M_PIL, 1.06, 0.18, 0.54, fx, 0.28, pz)

            # Side wall espresso piers & continuous window sill mullions
            for fz in (-d * 0.28, d * 0.28):
                for s_x in (-1.0, 1.0):
                    px = s_x * (w * 0.5 + 0.14)
                    add_box(bm_ext, M_ESPR, 0.42, FLOOR_PITCH - 0.18, 0.98, px, FLOOR_PITCH * 0.5, fz)

            # Cantilevered balcony slabs + chrome railing posts & top rails (Front & Rear)
            for bx in (-w * 0.24, 0.0, w * 0.24):
                for s_z in (-1.0, 1.0):
                    bz = s_z * (d * 0.5 + 0.46)
                    add_box(bm_ext, M_PIL, 3.35, 0.16, 0.96, bx, 0.18, bz)
                    rail_z = s_z * (d * 0.5 + 0.88)
                    # Metallic handrail bar + 4 vertical stanchions
                    add_box(bm_ext, M_CHR, 3.26, 0.06, 0.08, bx, 1.08, rail_z)
                    for px_off in (-1.55, -0.52, 0.52, 1.55):
                        add_cyl(bm_ext, M_CHR, 0.032, 0.032, 0.92, bx + px_off, 0.62, rail_z, segs=6)

            commit_mesh(f"{short_b}_F{f}_Facade", bm_ext, mats, flr_parent, bevel_w=0.014)

            # Glass balcony balustrade strip (merged per floor cleanly)
            bm_bal = bmesh.new()
            for bx in (-w * 0.24, 0.0, w * 0.24):
                for s_z in (-1.0, 1.0):
                    add_box(bm_bal, M_GLASS, 3.16, 0.82, 0.05, bx, 0.64, s_z * (d * 0.5 + 0.88))
            commit_mesh(f"{short_b}_F{f}_BalGlass", bm_bal, mats, flr_parent, bevel_w=0.0)

            # B. Real Multi-Part Sculpted Interior Furniture per Room (Partitioned + Furnished!)
            bm_int = bmesh.new()
            for u in units:
                ux, uz = float(u["localX"]), float(u["localZ"])
                for rm in u["rooms"]:
                    rx, rz = ux + float(rm["x"]), uz + float(rm["z"])
                    rw = max(1.2, float(rm["width"]) - 0.14)
                    rd = max(1.2, float(rm["depth"]) - 0.14)
                    kind = rm["kind"]

                    # Partition walls with crisp stone wall top cap
                    if kind not in ("balcony",):
                        add_box(bm_int, M_STUC, rw, 1.25, 0.12, rx, 0.84, rz - rd * 0.48)
                        add_box(bm_int, M_STUC, 0.12, 1.25, rd, rx - rw * 0.48, 0.84, rz)

                    by = 0.34
                    if kind == "living":
                        add_box(bm_int, M_VIT, rw * 0.92, 0.05, rd * 0.92, rx, by, rz)
                        add_box(bm_int, M_RUG, rw * 0.58, 0.03, rd * 0.48, rx, by + 0.04, rz + rd * 0.06)
                        # Tapered-leg L-Sofa + cushions + beveled marble coffee table
                        sw = min(2.0, rw * 0.56)
                        add_box(bm_int, M_SOFA, sw, 0.30, 0.72, rx, by + 0.25, rz - rd * 0.22)
                        add_box(bm_int, M_SOFA, sw, 0.44, 0.16, rx, by + 0.48, rz - rd * 0.34)
                        add_box(bm_int, M_SOFA, 0.62, 0.30, rd * 0.36, rx - sw * 0.32, by + 0.25, rz - rd * 0.04)
                        for lx in (-sw * 0.42, sw * 0.42):
                            add_cyl(bm_int, M_OAK, 0.04, 0.025, 0.14, rx + lx, by + 0.08, rz - rd * 0.22, segs=6)
                        for px in (-sw * 0.24, 0.0, sw * 0.24):
                            add_box(bm_int, M_PILW, 0.30, 0.22, 0.12, rx + px, by + 0.48, rz - rd * 0.25)
                        # Marble top coffee table & oak base
                        add_box(bm_int, M_VIT, 0.86, 0.06, 0.52, rx + 0.08, by + 0.32, rz + rd * 0.08)
                        add_box(bm_int, M_ESPR, 0.56, 0.24, 0.34, rx + 0.08, by + 0.17, rz + rd * 0.08)
                        # Media unit + dark screen
                        add_box(bm_int, M_OAK, sw * 0.75, 0.36, 0.28, rx, by + 0.20, rz + rd * 0.38)
                        add_box(bm_int, M_SLATE, sw * 0.56, 0.52, 0.05, rx, by + 0.78, rz + rd * 0.40)

                    elif kind == "bedroom":
                        add_box(bm_int, M_OAK, rw * 0.92, 0.05, rd * 0.92, rx, by, rz)
                        bw = min(1.56, rw * 0.58)
                        bd = min(1.86, rd * 0.62)
                        add_box(bm_int, M_ESPR, bw, 0.22, bd, rx, by + 0.15, rz + 0.08)
                        add_box(bm_int, M_SOFA, bw - 0.10, 0.20, bd - 0.10, rx, by + 0.33, rz + 0.10)
                        add_box(bm_int, M_CRIM, bw - 0.08, 0.06, bd * 0.42, rx, by + 0.44, rz + 0.36)
                        add_box(bm_int, M_LAMP, bw + 0.08, 0.68, 0.12, rx, by + 0.56, rz - bd * 0.44)
                        for px in (-0.36, 0.36):
                            add_box(bm_int, M_PILW, 0.44, 0.12, 0.28, rx + px, by + 0.48, rz - bd * 0.26)
                        # Nightstands & Wardrobe
                        add_box(bm_int, M_ESPR, 0.36, 0.36, 0.36, rx - bw * 0.65, by + 0.20, rz - bd * 0.32)
                        add_sphere(bm_int, M_LAMP, 0.10, rx - bw * 0.65, by + 0.48, rz - bd * 0.32, u=8, v=6)
                        add_box(bm_int, M_OAK, 0.45, 1.15, rd * 0.44, rx + rw * 0.36, by + 0.60, rz - rd * 0.12)

                    elif kind == "dining":
                        add_box(bm_int, M_VIT, rw * 0.90, 0.05, rd * 0.90, rx, by, rz)
                        add_box(bm_int, M_VIT, 1.24, 0.06, 0.80, rx, by + 0.62, rz)
                        add_cyl(bm_int, M_ESPR, 0.26, 0.20, 0.56, rx, by + 0.31, rz, segs=10)
                        for cx_off, cz_off in [(-0.38, -0.46), (0.38, -0.46), (-0.38, 0.46), (0.38, 0.46)]:
                            add_box(bm_int, M_SOFA, 0.34, 0.36, 0.34, rx + cx_off, by + 0.22, rz + cz_off)
                            add_box(bm_int, M_ESPR, 0.34, 0.42, 0.08, rx + cx_off, by + 0.54, rz + cz_off + (0.14 if cz_off > 0 else -0.14))

                    elif kind == "kitchen":
                        add_box(bm_int, M_VIT, rw * 0.90, 0.05, rd * 0.90, rx, by, rz)
                        add_box(bm_int, M_GRAN, rw * 0.72, 0.64, 0.48, rx, by + 0.34, rz - rd * 0.28)
                        add_box(bm_int, M_GRAN, 0.46, 0.64, rd * 0.50, rx - rw * 0.26, by + 0.34, rz + 0.06)
                        add_box(bm_int, M_CHR, 0.42, 0.04, 0.34, rx + 0.16, by + 0.67, rz - rd * 0.28)
                        add_cyl(bm_int, M_CHR, 0.03, 0.02, 0.22, rx + 0.16, by + 0.78, rz - rd * 0.38, segs=6)

                    elif kind == "bath":
                        add_box(bm_int, M_BATH, rw * 0.90, 0.05, rd * 0.90, rx, by, rz)
                        add_box(bm_int, M_ESPR, rw * 0.52, 0.48, 0.38, rx, by + 0.26, rz - rd * 0.24)
                        add_cyl(bm_int, M_VIT, 0.22, 0.18, 0.14, rx, by + 0.56, rz - rd * 0.24, segs=12)

                    elif kind == "puja":
                        add_box(bm_int, M_VIT, rw * 0.88, 0.05, rd * 0.88, rx, by, rz)
                        add_box(bm_int, M_OAK, 0.66, 0.68, 0.44, rx, by + 0.36, rz - rd * 0.16)
                        add_sphere(bm_int, M_LAMP, 0.12, rx, by + 0.82, rz - rd * 0.16, u=8, v=6)

                    elif kind == "balcony":
                        add_box(bm_int, M_TURF, rw * 0.85, 0.04, rd * 0.85, rx, by, rz)
                        add_cyl(bm_int, M_TERR, 0.20, 0.24, 0.32, rx - rw * 0.24, by + 0.20, rz, segs=10)
                        add_sphere(bm_int, M_TURF, 0.26, rx - rw * 0.24, by + 0.46, rz, u=8, v=6)

            commit_mesh(f"{short_b}_F{f}_Interior", bm_int, mats, flr_parent, bevel_w=0.012)

        # 3. Block Roof Group (Terrace Turf, Stone Pavers, Pergola, Pitched Terracotta Gables & Elevator Headroom)
        roof_parent = bpy.data.objects.new(f"{short_b}_Roof", None)
        bpy.context.scene.collection.objects.link(roof_parent)
        roof_parent.location = (wing_x, 0.0, STILT_H + 0.35 + 6 * FLOOR_PITCH)

        bm_roof = bmesh.new()
        add_box(bm_roof, M_STUC, w + 0.72, 0.42, d + 0.72, 0.0, 0.21, 0.0)
        # Molded perimeter parapet wall + brass coping
        for px, pz, pw, pd in [
            (0.0, d * 0.5 + 0.16, w + 0.55, 0.34),
            (0.0, -d * 0.5 - 0.16, w + 0.55, 0.34),
            (w * 0.5 + 0.16, 0.0, 0.34, d + 0.55),
            (-w * 0.5 - 0.16, 0.0, 0.34, d + 0.55),
        ]:
            add_box(bm_roof, M_PIL, pw, 0.96, pd, px, 0.72, pz)
            add_box(bm_roof, M_ESPR, pw + 0.08, 0.10, pd + 0.08, px, 1.24, pz)

        add_box(bm_roof, M_TURF, w - 2.0, 0.16, d - 2.0, 0.0, 0.46, 0.0)
        add_box(bm_roof, M_VIT, w - 2.2, 0.19, 1.65, 0.0, 0.48, 0.0)
        add_box(bm_roof, M_VIT, 1.65, 0.19, d - 2.2, 0.0, 0.48, 0.0)

        # True Pitched Terracotta Gables Front & Rear with Overhanging White Cornice
        for gx in (-w * 0.34, w * 0.34):
            for gz in (-d * 0.5 + 0.12, d * 0.5 - 0.12):
                add_gable_prism(bm_roof, M_TERR, 4.4, 1.95, 1.15, gx, 1.18, gz)
                add_box(bm_roof, M_PIL, 4.75, 0.18, 1.32, gx, 1.12, gz)

        # Elevator Headroom & Terrace Pergola + Warm Bollards
        add_box(bm_roof, M_ESPR, 4.5, 2.35, 3.9, 0.0, 1.48, 0.0)
        add_box(bm_roof, M_STUC, 4.8, 0.22, 4.2, 0.0, 2.72, 0.0)
        for bx in (-w * 0.30, -w * 0.15, w * 0.15, w * 0.30):
            add_cyl(bm_roof, M_LAMP, 0.10, 0.12, 0.68, bx, 0.80, 1.28, segs=8)

        commit_mesh(f"{short_b}_RoofMesh", bm_roof, mats, roof_parent, bevel_w=0.015)

    # Export Draco-compressed complete Twin-Wing GLB
    out_glb = Path(args.out_glb).resolve()
    out_glb.parent.mkdir(parents=True, exist_ok=True)
    bpy.ops.export_scene.gltf(
        filepath=str(out_glb),
        export_format="GLB",
        use_selection=False,
        export_apply=True,
        export_yup=True,
        export_texcoords=True,
        export_normals=True,
        export_materials="EXPORT",
        export_image_format="WEBP",
        export_image_quality=78,
        export_draco_mesh_compression_enable=True,
        export_draco_mesh_compression_level=6,
    )
    print(f"[Exterior GLB] Saved {out_glb} ({out_glb.stat().st_size // 1024} KB)")


if __name__ == "__main__":
    main()
