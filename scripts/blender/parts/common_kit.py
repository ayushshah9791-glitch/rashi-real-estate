"""Shared Blender 5.3 materials, lathe/extrude primitives, and CC0 Poly Haven asset loader."""
from __future__ import annotations

import math
from pathlib import Path
from typing import Dict, Iterable, Tuple

import bmesh
import bpy
from mathutils import Matrix, Vector

PARTS_DIR = Path(__file__).resolve().parent
BLENDER_SCRIPTS_DIR = PARTS_DIR.parent
ASSETS_DIR = BLENDER_SCRIPTS_DIR / "assets"
MODELS_DIR = ASSETS_DIR / "models"
PUBLIC_PBR_DIR = BLENDER_SCRIPTS_DIR.parent.parent / "public" / "textures" / "pbr"

FLOOR_PITCH = 2.65
STILT_H = 2.55

# Material palette indices returned by create_architectural_materials()
(
    M_STUC,
    M_ESPR,
    M_PIL,
    M_TERR,
    M_TURF,
    M_OAK,
    M_VIT,
    M_SOFA,
    M_PILW,
    M_RUG,
    M_BATH,
    M_GRAN,
    M_CRIM,
    M_CHR,
    M_GOLD,
    M_SLATE,
    M_LAMP,
    M_GLASS,
    M_WATER,
    M_CERAMIC,
) = range(20)


def clear_scene():
    bpy.ops.wm.read_factory_settings(use_empty=True)


def setup_cycles_world(samples: int = 32):
    scene = bpy.context.scene
    scene.render.engine = "CYCLES"
    scene.cycles.device = "CPU"
    scene.cycles.samples = samples
    scene.cycles.use_adaptive_sampling = True
    scene.cycles.use_denoising = True
    try:
        scene.cycles.denoiser = "OPENIMAGEDENOISE"
    except Exception:
        pass
    scene.render.threads_mode = "FIXED"
    scene.render.threads = 12
    scene.view_settings.view_transform = "AgX"

    world = bpy.data.worlds.new("ShreeModularWorld")
    scene.world = world
    world.use_nodes = True
    wt = world.node_tree
    wt.nodes.clear()
    out = wt.nodes.new("ShaderNodeOutputWorld")
    bg = wt.nodes.new("ShaderNodeBackground")
    bg.inputs["Strength"].default_value = 0.95
    hdri = ASSETS_DIR / "sky_1k.hdr"
    if hdri.exists():
        env = wt.nodes.new("ShaderNodeTexEnvironment")
        env.image = bpy.data.images.load(str(hdri), check_existing=True)
        wt.links.new(env.outputs["Color"], bg.inputs["Color"])
    else:
        bg.inputs["Color"].default_value = (0.58, 0.72, 0.88, 1.0)
    wt.links.new(bg.outputs["Background"], out.inputs["Surface"])


def load_tex(folder: str, kind: str, cs: str = "sRGB"):
    pbr_webp = PUBLIC_PBR_DIR / folder / f"{kind}.webp"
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


def make_pbr_mat(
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
    ao_factor=0.35,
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

    # Ambient Occlusion node multiplied into albedo for soft crevice shades
    ao_node = nt.nodes.new("ShaderNodeAmbientOcclusion")
    ao_node.samples = 8
    ao_node.inputs["Distance"].default_value = 0.65

    if folder:
        diff = load_tex(folder, "diff", "sRGB")
        rgh = load_tex(folder, "rough", "Non-Color")
        nor = load_tex(folder, "nor", "Non-Color")
        if diff:
            td = nt.nodes.new("ShaderNodeTexImage")
            td.image = diff
            mix_tint = nt.nodes.new("ShaderNodeMix")
            mix_tint.data_type = "RGBA"
            mix_tint.blend_type = "MULTIPLY"
            mix_tint.inputs["Factor"].default_value = 0.85
            mix_tint.inputs["B"].default_value = tint
            nt.links.new(td.outputs["Color"], mix_tint.inputs["A"])

            mix_ao = nt.nodes.new("ShaderNodeMix")
            mix_ao.data_type = "RGBA"
            mix_ao.blend_type = "MULTIPLY"
            mix_ao.inputs["Factor"].default_value = ao_factor
            nt.links.new(mix_tint.outputs["Result"], mix_ao.inputs["A"])
            nt.links.new(ao_node.outputs["Color"], mix_ao.inputs["B"])
            nt.links.new(mix_ao.outputs["Result"], bsdf.inputs["Base Color"])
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


def create_architectural_materials():
    return [
        make_pbr_mat("M_Stucco_Cream", "stucco_facade", (0.94, 0.90, 0.84, 1.0), 0.70),                      # 0
        make_pbr_mat("M_Espresso_Walnut", "wood_walnut", (0.28, 0.19, 0.14, 1.0), 0.52),                     # 1
        make_pbr_mat("M_White_Pilaster", "stucco_facade", (0.97, 0.96, 0.94, 1.0), 0.46),                    # 2
        make_pbr_mat("M_Terracotta_Roof", "shree_crimson", (0.68, 0.21, 0.15, 1.0), 0.50),                   # 3
        make_pbr_mat("M_Terrace_Turf", "turf_grass", (0.26, 0.46, 0.29, 1.0), 0.86, sheen=0.45),             # 4
        make_pbr_mat("M_Oak_Floor", "wood_oak", (0.80, 0.65, 0.47, 1.0), 0.44),                              # 5
        make_pbr_mat("M_Vitrified", "shree_vitrified", (0.97, 0.95, 0.91, 1.0), 0.20, coat=0.50),            # 6
        make_pbr_mat("M_Sofa_Fabric", "fabric_sofa", (0.93, 0.90, 0.85, 1.0), 0.84, sheen=1.0),              # 7
        make_pbr_mat("M_Pillow_Warm", "fabric_rug", (0.76, 0.58, 0.36, 1.0), 0.78, sheen=1.0),               # 8
        make_pbr_mat("M_Rug_Weave", "plush_fur_rug", (0.94, 0.90, 0.84, 1.0), 0.92, sheen=1.0),             # 9
        make_pbr_mat("M_Bath_Blue", "shree_bath_tile", (0.90, 0.95, 0.98, 1.0), 0.22, coat=0.45),            # 10
        make_pbr_mat("M_Emerald_Granite", "shree_vitrified", (0.16, 0.32, 0.26, 1.0), 0.22, coat=0.65),      # 11
        make_pbr_mat("M_Crimson_Throw", "shree_crimson", (0.68, 0.24, 0.19, 1.0), 0.74, sheen=0.85),         # 12
        make_pbr_mat("M_Chrome_Metal", "", (0.85, 0.87, 0.89, 1.0), 0.16, metal=0.94),                       # 13
        make_pbr_mat("M_Brass_Gold", "", (0.85, 0.71, 0.42, 1.0), 0.24, metal=0.90),                         # 14
        make_pbr_mat("M_Charcoal_Slate", "", (0.12, 0.13, 0.15, 1.0), 0.36, metal=0.22),                     # 15
        make_pbr_mat("M_Lamp_Glow", "", (1.0, 0.92, 0.76, 1.0), 0.22, em_col=(1.0, 0.76, 0.42), em_str=3.8), # 16
        make_pbr_mat("M_SeaGlass", "", (0.34, 0.64, 0.66, 1.0), 0.05, coat=1.0, alpha=0.40),                 # 17
        make_pbr_mat("M_WaterPool", "", (0.18, 0.50, 0.54, 1.0), 0.04, coat=1.0, alpha=0.72),                # 18
        make_pbr_mat("M_Porcelain_White", "", (0.98, 0.98, 0.97, 1.0), 0.14, coat=0.80),                     # 19
    ]


def add_box(bm, mid: int, w: float, h: float, d: float, tx: float, ty: float, tz: float):
    if w <= 0.002 or h <= 0.002 or d <= 0.002:
        return
    cx, cy, cz = tx, -tz, ty
    ret = bmesh.ops.create_cube(
        bm,
        size=1.0,
        matrix=Matrix.Translation((cx, cy, cz)) @ Matrix.Diagonal((w, d, h, 1.0)),
    )
    vset = set(ret["verts"])
    for f in bm.faces:
        if all(v in vset for v in f.verts):
            f.material_index = mid


def add_cyl(bm, mid: int, r1: float, r2: float, h: float, tx: float, ty: float, tz: float, segs=16):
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


def add_lathe_profile(
    bm,
    mid: int,
    profile_rz: Iterable[Tuple[float, float]],
    tx: float,
    ty: float,
    tz: float,
    segs: int = 24,
):
    """Revolve a 2D (radius, local_height) profile cleanly around vertical Z axis at (tx, ty, tz)."""
    cx, cy, cz = tx, -tz, ty
    verts = []
    pts = list(profile_rz)
    for r, h in pts:
        v = bm.verts.new((cx + max(0.001, r), cy, cz + h))
        verts.append(v)
    edges = [bm.edges.new((verts[i], verts[i + 1])) for i in range(len(verts) - 1)]
    geom = verts + edges
    ret = bmesh.ops.spin(
        bm,
        geom=geom,
        cent=(cx, cy, cz),
        axis=(0.0, 0.0, 1.0),
        angle=math.pi * 2.0,
        steps=segs,
        use_merge=True,
    )
    # Mark newly created faces smooth & assign material
    created_faces = [g for g in ret.get("geom", []) if isinstance(g, bmesh.types.BMFace)]
    if not created_faces:
        bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    for f in bm.faces:
        if any(v in ret.get("geom", []) for v in f.verts) or f in created_faces:
            f.material_index = mid
            f.smooth = True


def add_gable_prism(bm, mid: int, span_x: float, height: float, depth_z: float, tx: float, ty: float, tz: float):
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
    for q in [(0, 1, 2), (5, 4, 3), (0, 3, 4, 1), (0, 2, 5, 3), (1, 4, 5, 2)]:
        f = bm.faces.new([v[i] for i in q])
        f.material_index = mid


def add_rounded_cushion(bm, mid: int, w: float, h: float, d: float, tx: float, ty: float, tz: float, bevel_r: float = 0.045):
    """Create a sculpted rounded cushion / duvet / headboard via bmesh bevel."""
    cx, cy, cz = tx, -tz, ty
    ret = bmesh.ops.create_cube(
        bm,
        size=1.0,
        matrix=Matrix.Translation((cx, cy, cz)) @ Matrix.Diagonal((w, d, h, 1.0)),
    )
    verts = ret["verts"]
    eset = [e for e in bm.edges if e.verts[0] in verts and e.verts[1] in verts]
    bev = bmesh.ops.bevel(
        bm,
        geom=eset,
        offset=min(bevel_r, w * 0.22, h * 0.35, d * 0.22),
        segments=2,
        profile=0.5,
        affect="EDGES",
    )
    bverts = set(verts) | set(bev.get("verts", []))
    for f in bm.faces:
        if all(v in bverts for v in f.verts):
            f.material_index = mid
            f.smooth = True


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


def commit_mesh(name: str, bm: bmesh.types.BMesh, mats, parent=None, bevel_w: float = 0.012):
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


# Decimation targets keep real sculpted Poly Haven assets light for 60 FPS WebGL instancing
POLYHAVEN_PREP_SPECS: Dict[str, int] = {
    "Sofa_01": 2000,
    "sofa_03": 2000,
    "modern_arm_chair_01": 1500,
    "coffee_table_round_01": 1100,
    "GothicBed_01": 2400,
    "throw_pillows_01": 900,
    "dining_table": 900,
    "dining_chair_02": 1100,
    "modern_wooden_cabinet": 1300,
    "painted_wooden_nightstand": 470,
    "modern_ceiling_lamp_01": 900,
    "Chandelier_01": 1400,
    "brass_diya_lantern": 800,
    "vintage_electric_kettle": 750,
    "brass_pot_01": 650,
    "potted_plant_01": 1400,
    "potted_plant_04": 1500,
    "shrub_01": 1500,
    "jacaranda_tree_web": 5000,
}


def prepare_polyhaven_kit(include_names: Iterable[str] | None = None) -> Dict[str, bpy.types.Object]:
    """
    Imports CC0 Poly Haven .gltf models into hidden template objects with:
      - Centered XY origin & grounded minZ = 0.0
      - Joined multi-mesh pieces & applied transforms
      - Decimated high-poly botanical/chair assets for smooth WebGL playback
    """
    wanted = set(include_names) if include_names is not None else set(POLYHAVEN_PREP_SPECS.keys())
    kit_col = bpy.data.collections.get("_AssetKit") or bpy.data.collections.new("_AssetKit")
    if kit_col.name not in bpy.context.scene.collection.children:
        bpy.context.scene.collection.children.link(kit_col)
    kit_col.hide_viewport = True
    kit_col.hide_render = True

    kit: Dict[str, bpy.types.Object] = {}
    for name in sorted(wanted):
        web_glb = MODELS_DIR / f"{name}.glb"
        gltf_path = web_glb if web_glb.exists() else (MODELS_DIR / name / f"{name}.gltf")
        if not gltf_path.exists():
            print(f"[Kit] WARN missing {gltf_path}")
            continue

        before = set(bpy.data.objects)
        bpy.ops.import_scene.gltf(filepath=str(gltf_path))
        new_objs = [o for o in bpy.data.objects if o not in before]
        meshes = [o for o in new_objs if o.type == "MESH"]
        empties = [o for o in new_objs if o.type != "MESH"]

        if not meshes:
            continue

        # Clear hierarchy & apply world transforms so origin shift works cleanly
        for m in meshes:
            mw = m.matrix_world.copy()
            m.parent = None
            m.matrix_world = mw
            bpy.context.view_layer.objects.active = m
            m.select_set(True)
            bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)
            m.select_set(False)

        for e in empties:
            bpy.data.objects.remove(e, do_unlink=True)

        # Join multi-mesh models (e.g. cabinet body + doors, pot + leaves) into one clean mesh
        if len(meshes) > 1:
            bpy.ops.object.select_all(action="DESELECT")
            for m in meshes:
                m.select_set(True)
            bpy.context.view_layer.objects.active = meshes[0]
            bpy.ops.object.join()
            root = bpy.context.view_layer.objects.active
        else:
            root = meshes[0]

        root.name = f"KIT_{name}"
        root.data.name = f"KIT_MESH_{name}"

        # Move to hidden template collection cleanly
        for col in list(root.users_collection):
            col.objects.unlink(root)
        kit_col.objects.link(root)

        # Center XY around (0, 0) and rest base at Z = 0.0
        verts = root.data.vertices
        if len(verts) > 0:
            xs = [v.co.x for v in verts]
            ys = [v.co.y for v in verts]
            zs = [v.co.z for v in verts]
            cx = 0.5 * (min(xs) + max(xs))
            cy = 0.5 * (min(ys) + max(ys))
            minz = min(zs)
            for v in verts:
                v.co.x -= cx
                v.co.y -= cy
                v.co.z -= minz
            root.data.update()

        # Decimate high-poly botanical / decorative meshes for 60 FPS browser rendering
        target_polys = POLYHAVEN_PREP_SPECS.get(name, 2500)
        cur_polys = len(root.data.polygons)
        if cur_polys > target_polys:
            ratio = max(0.015, min(1.0, float(target_polys) / float(cur_polys)))
            # Temporarily link to main scene collection so modifier applies cleanly
            bpy.context.scene.collection.objects.link(root)
            dec = root.modifiers.new("WebDecimate", "DECIMATE")
            dec.ratio = ratio
            bpy.context.view_layer.objects.active = root
            root.select_set(True)
            bpy.ops.object.modifier_apply(modifier=dec.name)
            root.select_set(False)
            bpy.context.scene.collection.objects.unlink(root)

        kit[name] = root
        print(f"[Kit] Prepared {name}: {len(root.data.polygons)} polys (was {cur_polys})")

    return kit


def cleanup_kit_templates():
    """Remove hidden `_AssetKit` template objects after instancing so (0,0,0) ghost meshes are not exported."""
    kit_col = bpy.data.collections.get("_AssetKit")
    if not kit_col:
        return
    for obj in list(kit_col.objects):
        bpy.data.objects.remove(obj, do_unlink=True)
    bpy.data.collections.remove(kit_col)


def instance_kit_asset(
    kit: Dict[str, bpy.types.Object],
    asset_name: str,
    inst_name: str,
    tx: float,
    ty: float,
    tz: float,
    scale: float | Tuple[float, float, float] = 1.0,
    rot_z_deg: float = 0.0,
    parent=None,
):
    """Instantiate a shared-mesh Poly Haven object using Y-up room coords (tx, ty, tz)."""
    tpl = kit.get(asset_name)
    if not tpl:
        return None
    obj = bpy.data.objects.new(inst_name, tpl.data)
    bpy.context.scene.collection.objects.link(obj)
    obj.location = (tx, -tz, ty)
    if isinstance(scale, (int, float)):
        obj.scale = (float(scale), float(scale), float(scale))
    else:
        obj.scale = tuple(float(s) for s in scale)
    obj.rotation_euler = (0.0, 0.0, math.radians(rot_z_deg))
    if parent:
        obj.parent = parent
    return obj


def build_sculpted_courtyard_tree_mesh(mats) -> bpy.types.Mesh:
    """Create a realistic tapered multi-stem palm/Ashoka courtyard tree with natural leaf clusters (~1,150 polys)."""
    bm = bmesh.new()
    # Curved flared bark trunk + 4 secondary limbs
    add_lathe_profile(
        bm,
        M_ESPR,
        [(0.32, 0.0), (0.21, 0.45), (0.17, 1.55), (0.13, 2.65), (0.06, 3.45)],
        0.0, 0.0, 0.0, segs=10,
    )
    limbs = [
        (0.0, 2.45, 0.0, 0.65, 3.45, 0.42),
        (0.0, 2.45, 0.0, -0.68, 3.35, -0.32),
        (0.0, 2.55, 0.0, 0.22, 3.50, -0.72),
        (0.0, 2.55, 0.0, -0.32, 3.45, 0.68),
    ]
    for x0, y0, z0, x1, y1, z1 in limbs:
        mx, my, mz = (x0 + x1) * 0.5, (y0 + y1) * 0.5, (z0 + z1) * 0.5
        length = math.dist((x0, y0, z0), (x1, y1, z1))
        ret = bmesh.ops.create_cone(
            bm, cap_ends=True, segments=6, radius1=0.10, radius2=0.05, depth=length
        )
        vset = set(ret["verts"])
        vec = Vector((x1 - x0, -(z1 - z0), y1 - y0)).normalized()
        rot_q = Vector((0, 0, 1)).rotation_difference(vec).to_matrix().to_4x4()
        bmesh.ops.transform(
            bm, verts=list(vset), matrix=Matrix.Translation((mx, -mz, my)) @ rot_q
        )
        for f in bm.faces:
            if all(v in vset for v in f.verts):
                f.material_index = M_ESPR
                f.smooth = True

    # Sculpted irregular multi-layer botanical foliage tufts (broken silhouettes, not round balls!)
    tufts = [
        (0.0, 4.35, 0.0, 1.55, 1.10, 1.45),
        (0.95, 3.75, 0.55, 1.12, 0.85, 1.05),
        (-0.98, 3.65, -0.45, 1.08, 0.82, 1.05),
        (0.30, 3.80, -0.92, 1.02, 0.78, 0.98),
        (-0.38, 3.85, 0.90, 0.95, 0.76, 0.96),
        (0.45, 4.65, 0.35, 0.82, 0.68, 0.82),
        (-0.48, 4.55, -0.35, 0.78, 0.64, 0.78),
    ]
    for idx, (cx, cy, cz, sx, sy, sz) in enumerate(tufts):
        ret = bmesh.ops.create_icosphere(bm, subdivisions=2, radius=1.0)
        vset = set(ret["verts"])
        for v in vset:
            # High-frequency botanical ripple breaks up spherical contours naturally
            ripple = (
                1.0
                + 0.20 * math.sin(v.co.x * 5.2 + idx * 1.3) * math.cos(v.co.y * 4.7 - idx)
                + 0.10 * math.cos(v.co.z * 6.4 + v.co.x * 3.1)
            )
            v.co.x = cx + v.co.x * sx * ripple
            v.co.y = -cz + v.co.y * sz * ripple
            v.co.z = cy + v.co.z * sy * ripple
        for f in bm.faces:
            if all(v in vset for v in f.verts):
                f.material_index = M_TURF
                f.smooth = True

    cube_uv(bm, 0.75)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    mesh = bpy.data.meshes.new("KIT_MESH_SculptedTree")
    bm.to_mesh(mesh)
    bm.free()
    for m in mats:
        mesh.materials.append(m)
    return mesh
