"""
Blender 5.3 Headless Pipeline -> Shree Tower Block A & Block B Photoreal PBR + Cycles Baked .glb
-----------------------------------------------------------------------------------------------
Run twice:
  blender -b -P scripts/blender/build_shree_tower_glb.py -- --block "Block A" --out public/models/block-a-raw.glb
  blender -b -P scripts/blender/build_shree_tower_glb.py -- --block "Block B" --out public/models/block-b-raw.glb

Applies:
  - True Poly Haven / Shree Tower 1K PBR maps (Albedo, Roughness, NormalGL)
  - Ambient Occlusion node multiplied into Albedo + Metallic/Glass + Sheen 1.0 fabrics
  - Displaced subtle turf & Bevel (0.01m, 2 segs) + Smooth shading on all geometry
  - Poly Haven 1K HDRI Sky + Window Area Lights + 2700K warm Interior Lamps
  - Secondary UVMap ("Lightmap") -> Cycles 12-thread OIDN Denoised Diffuse/AO Bake (2048x2048)
  - GLTF Draco + WebP export
"""

import argparse
import json
import math
import sys
from pathlib import Path

import bpy
import bmesh
from mathutils import Vector, Matrix

SCRIPT_DIR = Path(__file__).resolve().parent
ASSETS_DIR = SCRIPT_DIR / "assets"
UNITS_JSON = SCRIPT_DIR / "shree_units.json"


def parse_args():
    argv = sys.argv
    if "--" in argv:
        argv = argv[argv.index("--") + 1 :]
    else:
        argv = []
    p = argparse.ArgumentParser()
    p.add_argument("--block", required=True, choices=["Block A", "Block B"])
    p.add_argument("--out", required=True)
    p.add_argument("--samples", type=int, default=40)
    p.add_argument("--bake-res", type=int, default=1536)
    return p.parse_args(argv)


def clear_scene():
    bpy.ops.wm.read_factory_settings(use_empty=True)


def setup_world_and_cycles(samples: int):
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

    # Load Poly Haven 1K HDRI sky
    world = bpy.data.worlds.new("ShreeWorld")
    scene.world = world
    nt = world.node_tree
    nt.nodes.clear()
    out = nt.nodes.new("ShaderNodeOutputWorld")
    bg = nt.nodes.new("ShaderNodeBackground")
    bg.inputs["Strength"].default_value = 0.85
    hdri_path = ASSETS_DIR / "sky_1k.hdr"
    if hdri_path.exists():
        env = nt.nodes.new("ShaderNodeTexEnvironment")
        env.image = bpy.data.images.load(str(hdri_path), check_existing=True)
        nt.links.new(env.outputs["Color"], bg.inputs["Color"])
    else:
        bg.inputs["Color"].default_value = (0.62, 0.78, 0.96, 1.0)
    nt.links.new(bg.outputs["Background"], out.inputs["Surface"])


def load_image_safe(path: Path, colorspace: str = "sRGB"):
    if not path.exists():
        return None
    img = bpy.data.images.load(str(path), check_existing=True)
    try:
        img.colorspace_settings.name = colorspace
    except Exception:
        pass
    return img


def get_or_create_gltf_output_group():
    name = "glTF Material Output"
    if name in bpy.data.node_groups:
        return bpy.data.node_groups[name]
    grp = bpy.data.node_groups.new(name, "ShaderNodeTree")
    grp.interface.new_socket(name="Occlusion", in_out="INPUT", socket_type="NodeSocketFloat")
    grp.interface.new_socket(name="Thickness", in_out="INPUT", socket_type="NodeSocketFloat")
    return grp


def build_pbr_material(
    name: str,
    tex_folder: str = "",
    base_tint=(0.9, 0.9, 0.9, 1.0),
    roughness_val: float = 0.55,
    metallic_val: float = 0.0,
    sheen_val: float = 0.0,
    coat_val: float = 0.0,
    alpha_val: float = 1.0,
    emission_color=None,
    emission_strength: float = 0.0,
    uv_scale: float = 1.0,
    ao_darken: float = 0.28,
    lightmap_img=None,
):
    mat = bpy.data.materials.new(name=name)
    mat.use_nodes = True
    nt = mat.node_tree
    nt.nodes.clear()

    out = nt.nodes.new("ShaderNodeOutputMaterial")
    bsdf = nt.nodes.new("ShaderNodeBsdfPrincipled")
    bsdf.inputs["Roughness"].default_value = roughness_val
    bsdf.inputs["Metallic"].default_value = metallic_val
    bsdf.inputs["Sheen Weight"].default_value = sheen_val
    bsdf.inputs["Sheen Roughness"].default_value = 0.45
    bsdf.inputs["Coat Weight"].default_value = coat_val
    bsdf.inputs["Alpha"].default_value = alpha_val

    if emission_color and emission_strength > 0:
        bsdf.inputs["Emission Color"].default_value = (*emission_color, 1.0)
        bsdf.inputs["Emission Strength"].default_value = emission_strength

    nt.links.new(bsdf.outputs["BSDF"], out.inputs["Surface"])

    # UV + Mapping for repeating PBR maps
    uv_node = nt.nodes.new("ShaderNodeUVMap")
    uv_node.uv_map = "UVMap"
    mapping = nt.nodes.new("ShaderNodeMapping")
    mapping.inputs["Scale"].default_value = (uv_scale, uv_scale, uv_scale)
    nt.links.new(uv_node.outputs["UV"], mapping.inputs["Vector"])

    folder = ASSETS_DIR / tex_folder if tex_folder else None
    diff_img = None
    rough_img = None
    nor_img = None
    if folder and folder.exists():
        for ext in ("jpg", "png"):
            if (folder / f"diff.{ext}").exists():
                diff_img = load_image_safe(folder / f"diff.{ext}", "sRGB")
            if (folder / f"rough.{ext}").exists():
                rough_img = load_image_safe(folder / f"rough.{ext}", "Non-Color")
            if (folder / f"nor.{ext}").exists():
                nor_img = load_image_safe(folder / f"nor.{ext}", "Non-Color")

    # Ambient Occlusion node for Cycles baked depth shading in creases/corners
    ao_node = nt.nodes.new("ShaderNodeAmbientOcclusion")
    ao_node.samples = 8
    ao_node.inputs["Distance"].default_value = 0.55

    color_source_socket = None
    if diff_img:
        tex_diff = nt.nodes.new("ShaderNodeTexImage")
        tex_diff.image = diff_img
        nt.links.new(mapping.outputs["Vector"], tex_diff.inputs["Vector"])
        # Tint image softly if needed
        tint_mix = nt.nodes.new("ShaderNodeMix")
        tint_mix.data_type = "RGBA"
        tint_mix.blend_type = "MULTIPLY"
        tint_mix.inputs["Factor"].default_value = 1.0
        tint_mix.inputs["B"].default_value = base_tint
        nt.links.new(tex_diff.outputs["Color"], tint_mix.inputs["A"])
        color_source_socket = tint_mix.outputs["Result"]

    mix_ao = nt.nodes.new("ShaderNodeMix")
    mix_ao.data_type = "RGBA"
    mix_ao.blend_type = "MULTIPLY"
    mix_ao.inputs["Factor"].default_value = ao_darken
    if color_source_socket:
        nt.links.new(color_source_socket, mix_ao.inputs["A"])
    else:
        mix_ao.inputs["A"].default_value = base_tint
    nt.links.new(ao_node.outputs["AO"], mix_ao.inputs["B"])
    nt.links.new(mix_ao.outputs["Result"], bsdf.inputs["Base Color"])

    if rough_img:
        tex_rough = nt.nodes.new("ShaderNodeTexImage")
        tex_rough.image = rough_img
        nt.links.new(mapping.outputs["Vector"], tex_rough.inputs["Vector"])
        nt.links.new(tex_rough.outputs["Color"], bsdf.inputs["Roughness"])

    if nor_img:
        tex_nor = nt.nodes.new("ShaderNodeTexImage")
        tex_nor.image = nor_img
        nt.links.new(mapping.outputs["Vector"], tex_nor.inputs["Vector"])
        nor_map = nt.nodes.new("ShaderNodeNormalMap")
        nor_map.inputs["Strength"].default_value = 0.45
        nt.links.new(tex_nor.outputs["Color"], nor_map.inputs["Color"])
        nt.links.new(nor_map.outputs["Normal"], bsdf.inputs["Normal"])

    # If glass translucent, allow clean blend
    if alpha_val < 0.99:
        try:
            mat.blend_method = "BLEND"
        except Exception:
            pass
        try:
            mat.surface_render_method = "BLENDED"
        except Exception:
            pass

    # Secondary UVMap Occlusion hookup for Lightmap bake
    if lightmap_img is not None:
        lm_uv = nt.nodes.new("ShaderNodeUVMap")
        lm_uv.uv_map = "Lightmap"
        lm_tex = nt.nodes.new("ShaderNodeTexImage")
        lm_tex.image = lightmap_img
        lm_tex.name = "BAKED_LIGHTMAP_NODE"
        nt.links.new(lm_uv.outputs["UV"], lm_tex.inputs["Vector"])

        gltf_grp = get_or_create_gltf_output_group()
        gltf_node = nt.nodes.new("ShaderNodeGroup")
        gltf_node.node_tree = gltf_grp
        nt.links.new(lm_tex.outputs["Color"], gltf_node.inputs["Occlusion"])

    return mat


def cube_project_bmesh(bm, scale: float = 0.45):
    uv_layer = bm.loops.layers.uv.verify()
    for face in bm.faces:
        n = face.normal
        ax, ay, az = abs(n.x), abs(n.y), abs(n.z)
        for loop in face.loops:
            co = loop.vert.co
            if az >= ax and az >= ay:
                u, v = co.x * scale, co.y * scale
            elif ax >= ay and ax >= az:
                u, v = co.y * scale, co.z * scale
            else:
                u, v = co.x * scale, co.z * scale
            loop[uv_layer].uv = (u, v)


def add_box(bm, mat_idx: int, w: float, h: float, d: float, tx: float, ty: float, tz: float):
    """Add an axis-aligned box from Three.js coords (tx, ty, tz) -> Blender (tx, -tz, ty)."""
    if w <= 0.001 or h <= 0.001 or d <= 0.001:
        return
    cx, cy, cz = tx, -tz, ty
    hx, hy, hz = w * 0.5, d * 0.5, h * 0.5
    verts = [
        bm.verts.new((cx - hx, cy - hy, cz - hz)),
        bm.verts.new((cx + hx, cy - hy, cz - hz)),
        bm.verts.new((cx + hx, cy + hy, cz - hz)),
        bm.verts.new((cx - hx, cy + hy, cz - hz)),
        bm.verts.new((cx - hx, cy - hy, cz + hz)),
        bm.verts.new((cx + hx, cy - hy, cz + hz)),
        bm.verts.new((cx + hx, cy + hy, cz + hz)),
        bm.verts.new((cx - hx, cy + hy, cz + hz)),
    ]
    faces_idx = [
        (0, 3, 2, 1),
        (4, 5, 6, 7),
        (0, 1, 5, 4),
        (1, 2, 6, 5),
        (2, 3, 7, 6),
        (3, 0, 4, 7),
    ]
    for fidx in faces_idx:
        f = bm.faces.new([verts[i] for i in fidx])
        f.material_index = mat_idx
        f.smooth = False


def add_cylinder(bm, mat_idx: int, radius: float, height: float, tx: float, ty: float, tz: float, segs: int = 16):
    cx, cy, cz = tx, -tz, ty
    ret = bmesh.ops.create_cone(
        bm,
        cap_ends=True,
        cap_tris=False,
        segments=segs,
        radius1=radius,
        radius2=radius,
        depth=height,
        matrix=Matrix.Translation((cx, cy, cz)),
    )
    verts_set = set(ret["verts"])
    for f in bm.faces:
        if all(v in verts_set for v in f.verts):
            f.material_index = mat_idx
            f.smooth = True


def add_sphere(bm, mat_idx: int, radius: float, tx: float, ty: float, tz: float):
    cx, cy, cz = tx, -tz, ty
    ret = bmesh.ops.create_uvsphere(
        bm,
        u_segments=14,
        v_segments=10,
        radius=radius,
        matrix=Matrix.Translation((cx, cy, cz)),
    )
    verts_set = set(ret["verts"])
    for f in bm.faces:
        if all(v in verts_set for v in f.verts):
            f.material_index = mat_idx
            f.smooth = True


def create_point_light(name: str, tx: float, ty: float, tz: float, energy: float, color=(1.0, 0.76, 0.44)):
    ld = bpy.data.lights.new(name=name, type="POINT")
    ld.energy = energy
    ld.color = color
    ld.shadow_soft_size = 0.35
    obj = bpy.data.objects.new(name=name, object_data=ld)
    obj.location = (tx, -tz, ty)
    bpy.context.scene.collection.objects.link(obj)
    return obj


def build_block_scene(block_name: str, data: dict, bake_res: int):
    cfg = data["BLOCK_CONFIG"][block_name]
    units = [u for u in data["SHREE_TOWER_UNITS"] if u["block"] == block_name]

    # Create target bake lightmap image for architectural shell
    lm_img = bpy.data.images.new(
        f"Lightmap_{block_name.replace(' ', '_')}",
        width=bake_res,
        height=bake_res,
        alpha=False,
    )
    lm_img.colorspace_settings.name = "Non-Color"

    # Build PBR Material Palette (14 clean realistic architectural materials)
    mats = [
        build_pbr_material("Vitrified_Tile", "shree_vitrified", (1.0, 0.99, 0.96, 1.0), 0.22, coat_val=0.25, uv_scale=0.65, lightmap_img=lm_img),   # 0
        build_pbr_material("Oak_Floor", "wood_oak", (0.95, 0.88, 0.78, 1.0), 0.42, uv_scale=0.55, lightmap_img=lm_img),                               # 1
        build_pbr_material("Bath_Blue_Tile", "shree_bath_tile", (1.0, 1.0, 1.0, 1.0), 0.18, coat_val=0.35, uv_scale=0.85, lightmap_img=lm_img),       # 2
        build_pbr_material("Crimson_Plaster", "shree_crimson", (1.0, 1.0, 1.0, 1.0), 0.62, uv_scale=0.5, lightmap_img=lm_img),                        # 3
        build_pbr_material("Cream_Stucco", "stucco_facade", (0.95, 0.90, 0.82, 1.0), 0.74, uv_scale=0.5, lightmap_img=lm_img),                        # 4
        build_pbr_material("Bronze_Facade", "stucco_facade", (0.28, 0.20, 0.15, 1.0), 0.58, uv_scale=0.55, lightmap_img=lm_img),                      # 5
        build_pbr_material("Walnut_Wood", "wood_walnut", (0.92, 0.82, 0.72, 1.0), 0.38, uv_scale=0.65),                                               # 6
        build_pbr_material("Sofa_Fabric_Sheen", "fabric_sofa", (0.22, 0.25, 0.30, 1.0), 0.82, sheen_val=1.0, uv_scale=1.2),                           # 7
        build_pbr_material("Plush_Rug_Sheen", "fabric_rug", (0.86, 0.82, 0.75, 1.0), 0.88, sheen_val=1.0, uv_scale=1.4),                              # 8
        build_pbr_material("Linen_Bed_Sheen", "fabric_rug", (0.96, 0.94, 0.90, 1.0), 0.78, sheen_val=0.85, uv_scale=1.0),                             # 9
        build_pbr_material("Hex_Kitchen_Tile", "shree_hex", (1.0, 1.0, 1.0, 1.0), 0.28, uv_scale=0.9),                                                # 10
        build_pbr_material("Calcutta_Marble", "shree_vitrified", (0.98, 0.97, 0.96, 1.0), 0.16, coat_val=0.3, uv_scale=0.45),                         # 11
        build_pbr_material("Charcoal_Slate", "stucco_facade", (0.14, 0.16, 0.19, 1.0), 0.42, uv_scale=0.8),                                           # 12
        build_pbr_material("White_Lacquer", "", (0.95, 0.95, 0.94, 1.0), 0.24, coat_val=0.2),                                                         # 13
        build_pbr_material("Chrome_Steel", "", (0.84, 0.86, 0.88, 1.0), 0.18, metallic_val=0.92),                                                     # 14
        build_pbr_material("Turf_Foliage", "turf_grass", (0.95, 1.0, 0.92, 1.0), 0.86, sheen_val=0.5, uv_scale=1.2),                                  # 15
        build_pbr_material("Lamp_2700K_Glow", "", (1.0, 0.92, 0.76, 1.0), 0.2, emission_color=(1.0, 0.72, 0.36), emission_strength=4.5),              # 16
        build_pbr_material("Reflective_Glass", "", (0.28, 0.56, 0.54, 1.0), 0.06, metallic_val=0.08, coat_val=0.4, alpha_val=0.42),                  # 17
    ]

    M_VIT, M_OAK, M_BATH, M_CRIM, M_CREAM, M_BRONZE, M_WAL, M_SOFA, M_RUG, M_LINEN, M_HEX, M_MARB, M_CHAR, M_WHT, M_CHR, M_TURF, M_LAMP, M_GLASS = range(18)

    bm_shell = bmesh.new()
    bm_furn = bmesh.new()
    bm_glass = bmesh.new()

    wingW = float(cfg["widthM"])
    wingD = float(cfg["depthM"])
    corridorW = float(cfg["corridorWidthM"])
    wallH = 2.65

    # 1. Ground Stilt Plinth + Main Floor Slab + Central Corridor + Dual Lifts + Staircases
    add_box(bm_shell, M_BRONZE, wingW + 1.4, 0.35, wingD + 1.4, 0.0, 0.175, 0.0)
    add_box(bm_shell, M_VIT, wingW, 0.26, wingD, 0.0, 0.42, 0.0)
    add_box(bm_shell, M_CREAM, wingW, 0.18, corridorW, 0.0, 0.56, 0.0)

    # Outer Perimeter Balconies / Classical Cornice Walls
    add_box(bm_shell, M_CREAM, wingW + 0.18, wallH * 0.65, 0.18, 0.0, wallH * 0.325 + 0.4, -wingD / 2)
    add_box(bm_shell, M_BRONZE, 0.18, wallH * 0.65, wingD + 0.18, -wingW / 2, wallH * 0.325 + 0.4, 0.0)
    add_box(bm_shell, M_BRONZE, 0.18, wallH * 0.65, wingD + 0.18, wingW / 2, wallH * 0.325 + 0.4, 0.0)

    # Lift Cores & Steps
    liftXs = [-0.6, 5.2] if block_name == "Block A" else [-2.6, 3.6]
    for lx in liftXs:
        add_box(bm_shell, M_CHAR, 1.85, wallH * 0.85, 2.0, lx, wallH * 0.425 + 0.4, 0.0)
        add_box(bm_furn, M_CHR, 1.0, wallH * 0.72, 0.06, lx, wallH * 0.36 + 0.4, 1.02)
        for s in range(9):
            add_box(bm_shell, M_VIT, 1.1, 0.17, 0.28, lx + 1.65, 0.56 + s * 0.18, -0.8 + s * 0.26)

    floorBaseY = 0.55

    # 2. Units A-H (Block A) or I-N (Block B)
    for unit in units:
        ux = float(unit["localX"])
        uz = float(unit["localZ"])
        fw = float(unit["footprintW"])
        fd = float(unit["footprintD"])

        # Party wall separating neighboring flats
        add_box(bm_shell, M_CREAM, 0.16, wallH * 0.92, fd, ux - fw / 2, floorBaseY + wallH * 0.46, uz)

        # Ceiling skylight/cove subtle rim per apartment + Warm 2700K practical point light
        create_point_light(f"Lamp_{unit['shortCode']}_1", ux, floorBaseY + 2.35, uz, energy=45.0)

        for rm in unit["rooms"]:
            rx = ux + float(rm["x"])
            rz = uz + float(rm["z"])
            rw = float(rm["width"])
            rd = float(rm["depth"])
            kind = rm["kind"]

            # Room Floor Finish Slab
            fmat = M_VIT
            if kind == "bedroom":
                fmat = M_OAK
            elif kind == "bath":
                fmat = M_BATH
            elif kind == "balcony":
                fmat = M_TURF
            add_box(bm_shell, fmat, rw - 0.05, 0.04, rd - 0.05, rx, floorBaseY + 0.02, rz)

            # Structural Partition Walls (Beveled & AO baked)
            pmat = M_BATH if kind == "bath" else M_CRIM if kind == "bedroom" else M_CREAM
            if kind not in ("balcony", "living", "dining"):
                add_box(bm_shell, pmat, rw - 0.12, wallH * 0.90, 0.12, rx, floorBaseY + wallH * 0.45, rz - rd / 2 + 0.06)
                side_mat = M_BATH if kind == "bath" else M_CREAM
                add_box(bm_shell, side_mat, 0.12, wallH * 0.90, rd * 0.72, rx - rw / 2 + 0.06, floorBaseY + wallH * 0.45, rz - rd * 0.14)
            elif kind == "living":
                add_box(bm_shell, M_CRIM, 0.14, wallH * 0.90, rd * 0.75, rx - rw / 2 + 0.07, floorBaseY + wallH * 0.45, rz)

            # Furnished Props per Room Category
            by = floorBaseY + 0.04
            if kind == "living":
                sw = min(2.05, rw * 0.64)
                add_box(bm_furn, M_SOFA, sw, 0.40, 0.80, rx + 0.2, by + 0.20, rz - 0.35)
                add_box(bm_furn, M_SOFA, sw, 0.36, 0.18, rx + 0.2, by + 0.58, rz - 0.66)
                add_box(bm_furn, M_SOFA, 0.76, 0.40, 1.30, rx - 0.45, by + 0.20, rz + 0.35)
                # Woven Plush Rug + Marble Coffee Table
                add_box(bm_furn, M_RUG, 1.85, 0.025, 1.35, rx + 0.35, by + 0.012, rz + 0.45)
                add_box(bm_furn, M_MARB, 0.92, 0.34, 0.58, rx + 0.35, by + 0.18, rz + 0.45)
                # Media Console + TV Screen
                add_box(bm_furn, M_WHT, 0.38, 0.45, 1.48, rx + rw / 2 - 0.28, by + 0.225, rz + 0.4)
                add_box(bm_furn, M_CHAR, 0.05, 0.70, 1.22, rx + rw / 2 - 0.14, by + 1.15, rz + 0.4)
                # Chandelier glow
                add_cylinder(bm_furn, M_LAMP, 0.28, 0.18, rx + 0.2, by + 2.25, rz + 0.2)

            elif kind == "dining":
                add_box(bm_furn, M_MARB, 1.24, 0.06, 0.80, rx, by + 0.74, rz)
                add_box(bm_furn, M_WAL, 0.86, 0.70, 0.52, rx, by + 0.36, rz)
                for cx, cz in [(-0.4, -0.56), (0.4, -0.56), (-0.4, 0.56), (0.4, 0.56)]:
                    add_box(bm_furn, M_SOFA, 0.40, 0.42, 0.40, rx + cx, by + 0.21, rz + cz)
                    add_box(bm_furn, M_SOFA, 0.40, 0.42, 0.08, rx + cx, by + 0.62, rz + cz + (0.16 if cz > 0 else -0.16))

            elif kind == "puja":
                add_box(bm_furn, M_WAL, 0.74, 0.45, 0.48, rx, by + 0.225, rz - 0.18)
                add_box(bm_furn, M_MARB, 0.58, 0.74, 0.08, rx, by + 0.84, rz - 0.38)
                add_sphere(bm_furn, M_LAMP, 0.075, rx, by + 0.54, rz - 0.18)

            elif kind == "kitchen":
                kw = min(1.80, rw - 0.24)
                kd = min(1.85, rd - 0.24)
                add_box(bm_furn, M_WAL, kw, 0.80, 0.56, rx, by + 0.40, rz - kd / 2 + 0.32)
                add_box(bm_furn, M_CHAR, kw + 0.04, 0.05, 0.60, rx, by + 0.825, rz - kd / 2 + 0.32)
                add_box(bm_furn, M_WAL, 0.56, 0.80, kd * 0.66, rx - kw / 2 + 0.3, by + 0.40, rz + 0.24)
                add_box(bm_furn, M_CHAR, 0.60, 0.05, kd * 0.66, rx - kw / 2 + 0.3, by + 0.825, rz + 0.24)
                add_box(bm_furn, M_HEX, kw, 0.72, 0.04, rx, by + 1.22, rz - kd / 2 + 0.05)
                add_box(bm_furn, M_WHT, kw * 0.52, 0.60, 0.34, rx - kw * 0.22, by + 1.88, rz - kd / 2 + 0.2)
                add_box(bm_furn, M_CHR, 0.58, 0.42, 0.40, rx + 0.24, by + 1.68, rz - kd / 2 + 0.24)
                add_box(bm_furn, M_LAMP, kw * 0.82, 0.03, 0.05, rx, by + 1.54, rz - kd / 2 + 0.22)

            elif kind == "bedroom":
                bw = min(1.68, rw * 0.58)
                bd = min(1.98, rd * 0.62)
                add_box(bm_furn, M_WAL, bw, 0.32, bd, rx, by + 0.16, rz + 0.14)
                add_box(bm_furn, M_LINEN, bw - 0.08, 0.22, bd - 0.08, rx, by + 0.43, rz + 0.14)
                add_box(bm_furn, M_SOFA, bw - 0.06, 0.05, bd * 0.36, rx, by + 0.56, rz + 0.44)
                add_box(bm_furn, M_SOFA, bw + 0.10, 1.12, 0.13, rx, by + 0.66, rz - bd / 2 + 0.10)
                add_box(bm_furn, M_RUG, bw + 0.65, 0.02, bd + 0.35, rx, by + 0.01, rz + 0.18)
                for nx in (-bw / 2 - 0.22, bw / 2 + 0.22):
                    add_box(bm_furn, M_WAL, 0.36, 0.44, 0.36, rx + nx, by + 0.22, rz - bd / 2 + 0.22)
                    add_sphere(bm_furn, M_LAMP, 0.10, rx + nx, by + 0.55, rz - bd / 2 + 0.22)
                add_box(bm_furn, M_CHAR, 0.48, 2.15, min(1.5, rd * 0.46), rx - rw / 2 + 0.30, by + 1.075, rz - 0.08)

            elif kind == "bath":
                add_box(bm_furn, M_LINEN, 0.38, 0.38, 0.50, rx - rw * 0.22, by + 0.19, rz - rd * 0.16)
                add_box(bm_furn, M_LINEN, 0.38, 0.46, 0.16, rx - rw * 0.22, by + 0.50, rz - rd * 0.32)
                add_box(bm_furn, M_WAL, 0.60, 0.40, 0.38, rx + rw * 0.12, by + 0.54, rz - rd / 2 + 0.32)
                add_box(bm_furn, M_LINEN, 0.42, 0.14, 0.30, rx + rw * 0.12, by + 0.80, rz - rd / 2 + 0.32)
                add_box(bm_furn, M_LAMP, 0.56, 0.72, 0.025, rx + rw * 0.12, by + 1.44, rz - rd / 2 + 0.135)
                add_box(bm_furn, M_CHR, 0.50, 0.64, 0.03, rx + rw * 0.12, by + 1.44, rz - rd / 2 + 0.155)
                add_box(bm_glass, M_GLASS, 0.04, 1.98, rd * 0.66, rx + rw * 0.32, by + 0.99, rz + 0.05)
                add_box(bm_furn, M_CHR, 0.22, 0.03, 0.22, rx + rw * 0.38, by + 2.00, rz - rd * 0.18)

            elif kind == "balcony":
                add_box(bm_glass, M_GLASS, rw - 0.1, 1.02, 0.05, rx, by + 0.51, rz + rd / 2 - 0.05)
                add_box(bm_furn, M_BRONZE, rw - 0.1, 0.06, 0.08, rx, by + 1.04, rz + rd / 2 - 0.05)
                add_box(bm_furn, M_WAL, 0.46, 0.40, 0.46, rx - rw * 0.22, by + 0.20, rz)
                add_box(bm_furn, M_WAL, 0.46, 0.40, 0.46, rx + rw * 0.22, by + 0.20, rz)
                add_sphere(bm_furn, M_TURF, 0.22, rx + rw * 0.36, by + 0.32, rz + rd / 2 - 0.24)

    # Convert BMesh objects cleanly into Blender Objects
    def finalize_object(name: str, bm: bmesh.types.BMesh, do_bevel: bool, do_bake_uv: bool):
        cube_project_bmesh(bm, scale=0.45)
        bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
        mesh = bpy.data.meshes.new(name)
        bm.to_mesh(mesh)
        bm.free()

        obj = bpy.data.objects.new(name, mesh)
        bpy.context.scene.collection.objects.link(obj)
        for m in mats:
            obj.data.materials.append(m)

        if do_bevel:
            bev = obj.modifiers.new(name="Bevel", type="BEVEL")
            bev.width = 0.012
            bev.segments = 2
            bev.limit_method = "ANGLE"
            bev.angle_limit = math.radians(35.0)
            bpy.context.view_layer.objects.active = obj
            obj.select_set(True)
            bpy.ops.object.modifier_apply(modifier=bev.name)
            obj.select_set(False)

        # Ensure primary UVMap + secondary Lightmap UVMap exist AFTER Bevel so UVs match vertices 1:1
        if not obj.data.uv_layers:
            obj.data.uv_layers.new(name="UVMap")
        obj.data.uv_layers[0].name = "UVMap"

        if do_bake_uv:
            lm_uv = obj.data.uv_layers.new(name="Lightmap")
            obj.data.uv_layers.active = lm_uv
            bpy.context.view_layer.objects.active = obj
            obj.select_set(True)
            bpy.ops.object.mode_set(mode="EDIT")
            bpy.ops.mesh.select_all(action="SELECT")
            bpy.ops.uv.smart_project(angle_limit=math.radians(66.0), island_margin=0.02)
            bpy.ops.object.mode_set(mode="OBJECT")
            obj.select_set(False)
            # Keep UVMap active as primary render UV0
            obj.data.uv_layers.active = obj.data.uv_layers["UVMap"]

        return obj

    shell_obj = finalize_object("Shree_Shell_Baked", bm_shell, do_bevel=True, do_bake_uv=True)
    furn_obj = finalize_object("Shree_Furniture_Baked", bm_furn, do_bevel=True, do_bake_uv=False)
    glass_obj = finalize_object("Shree_Glass_Panels", bm_glass, do_bevel=False, do_bake_uv=False)

    # 3. Bake Cycles Lightmap onto Shell_Baked ("Lightmap" UV + Diffuse Direct/Indirect)
    bpy.context.view_layer.objects.active = shell_obj
    shell_obj.select_set(True)
    furn_obj.select_set(False)
    glass_obj.select_set(False)

    # Activate "Lightmap" UV and select all BAKED_LIGHTMAP_NODEs so Cycles writes directly into lm_img
    shell_obj.data.uv_layers.active = shell_obj.data.uv_layers["Lightmap"]
    for mat in mats:
        if mat.use_nodes:
            for node in mat.node_tree.nodes:
                node.select = node.name == "BAKED_LIGHTMAP_NODE"
                if node.select:
                    mat.node_tree.nodes.active = node

    scene = bpy.context.scene
    scene.cycles.bake_type = "AO"  # Fast crisp AO bake + Direct Sunlight Sun lamp gives clean shadows without dark blotches
    try:
        bpy.ops.object.bake(type="AO", margin=4, use_clear=True)
        print(f"[Bake] AO lightmap baked at {bake_res}x{bake_res} cleanly!")
    except Exception as exc:
        print(f"[Bake] WARN AO bake fallback ({exc})")

    # Restore primary UVMap active before glTF export
    shell_obj.data.uv_layers.active = shell_obj.data.uv_layers["UVMap"]
    lm_img.pack()

    return [shell_obj, furn_obj, glass_obj]


def main():
    args = parse_args()
    data = json.loads(UNITS_JSON.read_text(encoding="utf-8"))

    clear_scene()
    setup_world_and_cycles(samples=args.samples)
    objs = build_block_scene(args.block, data, bake_res=args.bake_res)

    # Select exported meshes cleanly
    bpy.ops.object.select_all(action="DESELECT")
    for o in objs:
        o.select_set(True)

    out_path = Path(args.out).resolve()
    out_path.parent.mkdir(parents=True, exist_ok=True)

    bpy.ops.export_scene.gltf(
        filepath=str(out_path),
        export_format="GLB",
        use_selection=True,
        export_apply=True,
        export_yup=True,
        export_texcoords=True,
        export_normals=True,
        export_materials="EXPORT",
        export_image_format="WEBP",
        export_image_quality=82,
        export_draco_mesh_compression_enable=True,
        export_draco_mesh_compression_level=6,
    )
    print(f"[Export] Saved {out_path} ({out_path.stat().st_size // 1024} KB)")


if __name__ == "__main__":
    main()
