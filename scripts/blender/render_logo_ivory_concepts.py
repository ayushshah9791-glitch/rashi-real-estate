"""
Render 4 new 3.0s (90 frames @ 30fps) 3D Architectural Logo Reveal Concepts in Blender 5.3.
Strictly locks the website brand palette:
  - Background: Warm Ivory (#F6F3EC) with sunlit morning architectural shadows fading cleanly
  - Primary: Brand Terracotta (#F06024)
  - Accent: Champagne Gold (#B59461)
  - Exact official mark & wordmark (`logo.png`) centered cleanly with zero floor occlusion.

Produces 4 MP4 files in both `public/assets/branding/` and the artifact directory:
  1. `rashi-logo-building-morph.mp4`  (Shree Tower 3D building evolving into Rashi logo)
  2. `rashi-logo-floorplan-rise.mp4`   (Block A & B 2D CAD floorplan -> skyline -> logo)
  3. `rashi-logo-drafting-stroke.mp4`  (Gold architectural stylus calligraphy -> model inlays)
  4. `rashi-logo-crane-flythrough.mp4` (Isometric architectural plaza colonnade fly-through)
"""
from __future__ import annotations

import json
import math
import shutil
from pathlib import Path

import bmesh
import bpy
from mathutils import Vector

ROOT_DIR = Path(__file__).resolve().parent.parent.parent
LOGO_PNG = ROOT_DIR / "public" / "assets" / "branding" / "logo.png"
TOWER_GLB = ROOT_DIR / "public" / "models" / "shree-tower-exterior-v3.glb"
UNITS_JSON = ROOT_DIR / "scripts" / "blender" / "shree_units.json"
OUT_DIR = ROOT_DIR / "public" / "assets" / "branding"
ARTIFACT_DIR = Path(
    r"C:\Users\Ayush Sah\.gemini\antigravity\brain\0915c1ba-32eb-4ea9-860b-d4df5e2e8841"
)
SCRATCH_FRAMES = ARTIFACT_DIR / "scratch" / "ivory_concepts"

# Strictly locked brand palette (linear space matching sRGB #F6F3EC, #F06024, #B59461)
IVORY_BG = (0.922, 0.896, 0.840)          # #F6F3EC
SHADOW_TINT = (0.765, 0.722, 0.652)       # Warm architectural morning cast shadow on ivory paper
ALABASTER_BLDG = (0.875, 0.845, 0.790)    # Warm sunlit limestone alabaster
TERRACOTTA = (0.875, 0.118, 0.017)        # #F06024 brand terracotta
CHAMPAGNE_GOLD = (0.456, 0.296, 0.120)    # #B59461 linear champagne gold
CHARCOAL = (0.040, 0.042, 0.048)          # #111214 subtle structural glass/pen detail


def clear_scene():
    bpy.ops.wm.read_factory_settings(use_empty=True)


def iter_fcurves(action):
    if hasattr(action, "fcurves"):
        return action.fcurves
    out = []
    for layer in getattr(action, "layers", []):
        for strip in getattr(layer, "strips", []):
            for cb in getattr(strip, "channelbags", []):
                out.extend(getattr(cb, "fcurves", []))
    return out


def smooth_all_actions():
    for act in bpy.data.actions:
        for fc in iter_fcurves(act):
            for kp in fc.keyframe_points:
                if kp.interpolation != "CONSTANT":
                    kp.interpolation = "BEZIER"
                    kp.handle_left_type = "AUTO_CLAMPED"
                    kp.handle_right_type = "AUTO_CLAMPED"


def set_key(obj, data_path: str, frame: float, val, idx: int = -1):
    if isinstance(val, (tuple, list)):
        setattr(obj, data_path, val)
        obj.keyframe_insert(data_path=data_path, frame=frame)
    elif idx >= 0:
        arr = list(getattr(obj, data_path))
        arr[idx] = val
        setattr(obj, data_path, arr)
        obj.keyframe_insert(data_path=data_path, index=idx, frame=frame)
    else:
        setattr(obj, data_path, val)
        obj.keyframe_insert(data_path=data_path, frame=frame)


def px_x(px: float) -> float:
    return (px / 346.0 - 0.5) * 4.70


def px_z(py: float) -> float:
    return 0.48 + (0.5 - py / 346.0) * 4.70


def make_pbr_mat(
    name: str,
    color: tuple[float, float, float],
    rough: float = 0.35,
    metal: float = 0.0,
    emit_strength: float = 0.25,
    emit_color: tuple[float, float, float] | None = None,
):
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    bsdf = m.node_tree.nodes.get("Principled BSDF")
    bsdf.inputs["Base Color"].default_value = (*color, 1.0)
    bsdf.inputs["Roughness"].default_value = rough
    bsdf.inputs["Metallic"].default_value = metal
    if "Coat Weight" in bsdf.inputs:
        bsdf.inputs["Coat Weight"].default_value = 0.16
        bsdf.inputs["Coat Roughness"].default_value = 0.20
    if emit_strength > 0 and "Emission Color" in bsdf.inputs:
        ec = emit_color if emit_color else color
        bsdf.inputs["Emission Color"].default_value = (*ec, 1.0)
        bsdf.inputs["Emission Strength"].default_value = emit_strength
    return m


def make_shadow_catcher_ivory_floor(name: str = "SunlitPaperFloor"):
    """
    Create a warm ivory ground sheet displaying crisp diagonal morning sunlight shadows via
    ShaderToRGB during frames 1..58, fading cleanly to Transparent by frame 64 so the upright
    2D `RASHI REAL ESTATE` wordmark below the skyline baseline is never occluded.
    """
    m = bpy.data.materials.new("IvoryPaperShadowMat")
    m.use_nodes = True
    nt = m.node_tree
    nt.nodes.clear()

    out = nt.nodes.new("ShaderNodeOutputMaterial")
    diff = nt.nodes.new("ShaderNodeBsdfDiffuse")
    diff.inputs["Color"].default_value = (1.0, 1.0, 1.0, 1.0)
    diff.inputs["Roughness"].default_value = 0.95

    s2rgb = nt.nodes.new("ShaderNodeShaderToRGB")
    rgb2bw = nt.nodes.new("ShaderNodeRGBToBW")

    mrange = nt.nodes.new("ShaderNodeMapRange")
    mrange.inputs["From Min"].default_value = 0.28
    mrange.inputs["From Max"].default_value = 0.72
    mrange.inputs["To Min"].default_value = 0.0
    mrange.inputs["To Max"].default_value = 1.0

    def mix_rgba(name_tag: str):
        mx = nt.nodes.new("ShaderNodeMix")
        mx.name = name_tag
        mx.data_type = "RGBA"
        in_a = next(s for s in mx.inputs if s.name == "A" and s.type == "RGBA")
        in_b = next(s for s in mx.inputs if s.name == "B" and s.type == "RGBA")
        out_r = next(s for s in mx.outputs if s.name == "Result" and s.type == "RGBA")
        return mx, mx.inputs[0], in_a, in_b, out_r

    mix_shad, ms_fac, ms_a, ms_b, ms_out = mix_rgba("MixShadow")
    ms_a.default_value = (*SHADOW_TINT, 1.0)
    ms_b.default_value = (*IVORY_BG, 1.0)

    shad_strength = nt.nodes.new("ShaderNodeValue")
    shad_strength.name = "ShadowStrength"
    shad_strength.outputs[0].default_value = 1.0

    mix_fade, mf_fac, mf_a, mf_b, mf_out = mix_rgba("FadeShadow")
    mf_a.default_value = (*IVORY_BG, 1.0)

    emit = nt.nodes.new("ShaderNodeEmission")
    emit.inputs["Strength"].default_value = 1.0

    # Mix Emission -> Transparent so floor dissolves seamlessly before lower wordmark reveals
    transp = nt.nodes.new("ShaderNodeBsdfTransparent")
    mix_alpha = nt.nodes.new("ShaderNodeMixShader")

    nt.links.new(diff.outputs["BSDF"], s2rgb.inputs["Shader"])
    nt.links.new(s2rgb.outputs["Color"], rgb2bw.inputs["Color"])
    nt.links.new(rgb2bw.outputs["Val"], mrange.inputs["Value"])
    nt.links.new(mrange.outputs["Result"], ms_fac)
    nt.links.new(shad_strength.outputs[0], mf_fac)
    nt.links.new(ms_out, mf_b)
    nt.links.new(mf_out, emit.inputs["Color"])
    nt.links.new(shad_strength.outputs[0], mix_alpha.inputs["Fac"])
    nt.links.new(transp.outputs["BSDF"], mix_alpha.inputs[1])
    nt.links.new(emit.outputs["Emission"], mix_alpha.inputs[2])
    nt.links.new(mix_alpha.outputs["Shader"], out.inputs["Surface"])

    bm = bmesh.new()
    s = 28.0
    base_z = px_z(207.0) - 0.015
    v = [
        bm.verts.new((-s, -s, base_z)),
        bm.verts.new((s, -s, base_z)),
        bm.verts.new((s, s, base_z)),
        bm.verts.new((-s, s, base_z)),
    ]
    bm.faces.new(v)
    mesh = bpy.data.meshes.new(name)
    bm.to_mesh(mesh)
    bm.free()

    obj = bpy.data.objects.new(name, mesh)
    bpy.context.scene.collection.objects.link(obj)
    obj.data.materials.append(m)
    return obj, shad_strength


def setup_ivory_studio(total_frames: int = 90):
    clear_scene()
    scene = bpy.context.scene
    try:
        scene.render.engine = "BLENDER_EEVEE_NEXT"
    except Exception:
        scene.render.engine = "BLENDER_EEVEE"

    # Fast crisp motion-graphics Eevee settings
    if hasattr(scene.eevee, "taa_render_samples"):
        scene.eevee.taa_render_samples = 16
    if hasattr(scene.eevee, "use_raytracing"):
        scene.eevee.use_raytracing = False
    if hasattr(scene.eevee, "use_shadows"):
        scene.eevee.use_shadows = True

    scene.frame_start = 1
    scene.frame_end = total_frames
    scene.render.fps = 30
    scene.render.resolution_x = 1280
    scene.render.resolution_y = 720
    scene.render.resolution_percentage = 100
    scene.view_settings.view_transform = "Standard"

    world = bpy.data.worlds.new("IvoryWorld")
    scene.world = world
    world.use_nodes = True
    bg = world.node_tree.nodes.get("Background")
    bg.inputs["Color"].default_value = (*IVORY_BG, 1.0)
    bg.inputs["Strength"].default_value = 1.0

    # Warm morning raking Sun casting diagonal architectural shadows
    sun_d = bpy.data.lights.new("MorningSun", "SUN")
    sun_d.energy = 3.0
    sun_d.color = (1.0, 0.96, 0.89)
    sun_d.angle = math.radians(6.5)
    sun_o = bpy.data.objects.new("MorningSun", sun_d)
    scene.collection.objects.link(sun_o)
    sun_o.location = (6.0, -7.0, 8.5)
    sun_o.rotation_euler = (Vector((0, 0, 0.4)) - sun_o.location).to_track_quat("-Z", "Y").to_euler()

    # Soft fill light from camera-left so shadows remain sculpted not black
    fill_d = bpy.data.lights.new("IvoryFill", "AREA")
    fill_d.energy = 90
    fill_d.size = 6.0
    fill_d.color = (1.0, 0.98, 0.94)
    fill_o = bpy.data.objects.new("IvoryFill", fill_d)
    scene.collection.objects.link(fill_o)
    fill_o.location = (-5.5, -5.0, 4.5)
    fill_o.rotation_euler = (Vector((0, 0, 0.5)) - fill_o.location).to_track_quat("-Z", "Y").to_euler()

    floor_obj, shad_val = make_shadow_catcher_ivory_floor()
    shad_val.outputs[0].default_value = 1.0
    shad_val.outputs[0].keyframe_insert("default_value", frame=1)
    shad_val.outputs[0].keyframe_insert("default_value", frame=54)
    shad_val.outputs[0].default_value = 0.0
    shad_val.outputs[0].keyframe_insert("default_value", frame=64)
    shad_val.outputs[0].keyframe_insert("default_value", frame=total_frames)

    # Hard hide floor object after frame 65 so lower `RASHI REAL ESTATE` wordmark is 100% clear
    floor_obj.hide_render = False
    floor_obj.keyframe_insert("hide_render", frame=1)
    floor_obj.hide_render = True
    floor_obj.keyframe_insert("hide_render", frame=65)

    return scene, floor_obj


def make_sloped_prism(
    name: str,
    x0: float,
    x1: float,
    z0: float,
    z1_left: float,
    z1_right: float,
    depth: float,
    mat,
    bevel_w: float = 0.014,
):
    bm = bmesh.new()
    hy = depth * 0.5
    v = [
        bm.verts.new((x0, -hy, 0.0)),
        bm.verts.new((x1, -hy, 0.0)),
        bm.verts.new((x1, hy, 0.0)),
        bm.verts.new((x0, hy, 0.0)),
        bm.verts.new((x0, -hy, z1_left - z0)),
        bm.verts.new((x1, -hy, z1_right - z0)),
        bm.verts.new((x1, hy, z1_right - z0)),
        bm.verts.new((x0, hy, z1_left - z0)),
    ]
    for q in [(0, 3, 2, 1), (4, 5, 6, 7), (0, 1, 5, 4), (1, 2, 6, 5), (2, 3, 7, 6), (3, 0, 4, 7)]:
        bm.faces.new([v[i] for i in q])
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)

    mesh = bpy.data.meshes.new(name)
    bm.to_mesh(mesh)
    bm.free()

    obj = bpy.data.objects.new(name, mesh)
    bpy.context.scene.collection.objects.link(obj)
    obj.location = (0.0, 0.0, z0)
    obj.data.materials.append(mat)
    if bevel_w > 0:
        bev = obj.modifiers.new("Bevel", "BEVEL")
        bev.width = bevel_w
        bev.segments = 2
        bev.limit_method = "ANGLE"
    return obj


def make_box(name: str, cx: float, cy: float, z_bot: float, w: float, d: float, h: float, mat, bevel_w: float = 0.008):
    bm = bmesh.new()
    hw, hd = w * 0.5, d * 0.5
    v = [
        bm.verts.new((-hw, -hd, 0.0)),
        bm.verts.new((hw, -hd, 0.0)),
        bm.verts.new((hw, hd, 0.0)),
        bm.verts.new((-hw, hd, 0.0)),
        bm.verts.new((-hw, -hd, h)),
        bm.verts.new((hw, -hd, h)),
        bm.verts.new((hw, hd, h)),
        bm.verts.new((-hw, hd, h)),
    ]
    for q in [(0, 3, 2, 1), (4, 5, 6, 7), (0, 1, 5, 4), (1, 2, 6, 5), (2, 3, 7, 6), (3, 0, 4, 7)]:
        bm.faces.new([v[i] for i in q])
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    mesh = bpy.data.meshes.new(name)
    bm.to_mesh(mesh)
    bm.free()
    obj = bpy.data.objects.new(name, mesh)
    bpy.context.scene.collection.objects.link(obj)
    obj.location = (cx, cy, z_bot)
    obj.data.materials.append(mat)
    if bevel_w > 0:
        bev = obj.modifiers.new("Bevel", "BEVEL")
        bev.width = bevel_w
        bev.segments = 2
        bev.limit_method = "ANGLE"
    return obj


def make_tube_segment(name: str, p0: Vector, p1: Vector, radius: float, mat):
    vec = p1 - p0
    length = max(vec.length, 0.001)
    bm = bmesh.new()
    bmesh.ops.create_cone(
        bm, cap_ends=True, cap_tris=False, segments=10, radius1=radius, radius2=radius, depth=length
    )
    for vert in bm.verts:
        vert.co.z += length * 0.5
    mesh = bpy.data.meshes.new(name)
    bm.to_mesh(mesh)
    bm.free()
    obj = bpy.data.objects.new(name, mesh)
    bpy.context.scene.collection.objects.link(obj)
    obj.location = p0
    obj.rotation_euler = vec.to_track_quat("Z", "Y").to_euler()
    obj.data.materials.append(mat)
    return obj


def create_skyline_3d_group(m_terra, m_wire):
    """Build the 3D sculptural skyline pieces matching pixel-exact coordinates of `logo.png`."""
    base_z = px_z(207.0)
    elems = []

    base_l = make_tube_segment("Base_L", Vector((0.0, 0.0, base_z)), Vector((px_x(18.0), 0.0, base_z)), 0.018, m_wire)
    base_r = make_tube_segment("Base_R", Vector((0.0, 0.0, base_z)), Vector((px_x(322.0), 0.0, base_z)), 0.018, m_wire)
    elems.extend([("base", base_l), ("base", base_r)])

    towers = [
        ("Tower_LeftSolid", px_x(63.0), px_x(113.0), px_z(170.0), px_z(79.0), px_z(79.0), 0.36),
        ("Tower_MidWedge", px_x(127.0), px_x(160.0), px_z(146.0), px_z(86.0), px_z(69.0), 0.32),
        ("Tower_RightSolid", px_x(231.0), px_x(277.0), px_z(190.0), px_z(109.0), px_z(109.0), 0.36),
    ]
    for name, x0, x1, zb, ztl, ztr, dp in towers:
        elems.append(("tower", make_sloped_prism(name, x0, x1, zb, ztl, ztr, dp, m_terra)))

    wire_pts = [
        (Vector((px_x(76.0), 0.0, base_z)), Vector((px_x(76.0), 0.0, px_z(170.0)))),
        (Vector((px_x(262.0), 0.0, base_z)), Vector((px_x(262.0), 0.0, px_z(190.0)))),
        (Vector((px_x(102.0), -0.14, px_z(79.0))), Vector((px_x(102.0), -0.14, px_z(57.0)))),
        (Vector((px_x(102.0), -0.14, px_z(57.0))), Vector((px_x(169.0), -0.14, px_z(14.0)))),
        (Vector((px_x(169.0), -0.14, px_z(14.0))), Vector((px_x(169.0), -0.14, px_z(160.0)))),
        (Vector((px_x(169.0), -0.10, px_z(91.0))), Vector((px_x(199.0), -0.10, px_z(108.0)))),
        (Vector((px_x(199.0), -0.14, base_z)), Vector((px_x(199.0), -0.14, px_z(53.0)))),
        (Vector((px_x(199.0), -0.14, px_z(53.0))), Vector((px_x(240.0), -0.14, px_z(81.0)))),
        (Vector((px_x(240.0), -0.14, px_z(81.0))), Vector((px_x(240.0), -0.14, px_z(109.0)))),
    ]
    for idx_w, (p0, p1) in enumerate(wire_pts):
        elems.append(("wire", make_tube_segment(f"Wire_{idx_w}", p0, p1, 0.017, m_wire)))

    return elems


def key_hide_skyline_after_lockup(elems: list[tuple[str, bpy.types.Object]], hide_frame: int = 75):
    """Hold full-size 3D skyline cleanly until 2D overlay locks in, then instant-hide (zero double ghost)."""
    for _, obj in elems:
        obj.hide_render = False
        obj.keyframe_insert("hide_render", frame=1)
        obj.hide_render = True
        obj.keyframe_insert("hide_render", frame=hide_frame)


def build_logo_overlay(fade_start: int = 63, fade_end: int = 74, total_frames: int = 90):
    img = bpy.data.images.load(str(LOGO_PNG))
    m = bpy.data.materials.new("OfficialLogoMat")
    m.use_nodes = True
    nt = m.node_tree
    nt.nodes.clear()
    out = nt.nodes.new("ShaderNodeOutputMaterial")
    bsdf = nt.nodes.new("ShaderNodeBsdfPrincipled")
    bsdf.inputs["Roughness"].default_value = 0.9
    if "Specular IOR Level" in bsdf.inputs:
        bsdf.inputs["Specular IOR Level"].default_value = 0.0
    nt.links.new(bsdf.outputs["BSDF"], out.inputs["Surface"])

    tex = nt.nodes.new("ShaderNodeTexImage")
    tex.image = img
    tex.extension = "CLIP"

    val_node = nt.nodes.new("ShaderNodeValue")
    val_node.name = "FadeAlpha"
    val_node.outputs[0].default_value = 0.0

    mult = nt.nodes.new("ShaderNodeMath")
    mult.operation = "MULTIPLY"
    nt.links.new(tex.outputs["Alpha"], mult.inputs[0])
    nt.links.new(val_node.outputs[0], mult.inputs[1])

    nt.links.new(tex.outputs["Color"], bsdf.inputs["Base Color"])
    if "Emission Color" in bsdf.inputs:
        nt.links.new(tex.outputs["Color"], bsdf.inputs["Emission Color"])
        bsdf.inputs["Emission Strength"].default_value = 0.85
    nt.links.new(mult.outputs["Value"], bsdf.inputs["Alpha"])

    # Placed cleanly IN FRONT of 3D front face (-0.18) at Y = -0.22 so zero Z-fighting
    bm = bmesh.new()
    s = 2.35
    zc = 0.48
    verts = [
        bm.verts.new((-s, -0.22, zc - s)),
        bm.verts.new((s, -0.22, zc - s)),
        bm.verts.new((s, -0.22, zc + s)),
        bm.verts.new((-s, -0.22, zc + s)),
    ]
    f = bm.faces.new(verts)
    uv_layer = bm.loops.layers.uv.verify()
    for lp, uv in zip(f.loops, [(0.0, 0.0), (1.0, 0.0), (1.0, 1.0), (0.0, 1.0)]):
        lp[uv_layer].uv = uv
    mesh = bpy.data.meshes.new("LogoOverlayMesh")
    bm.to_mesh(mesh)
    bm.free()

    obj = bpy.data.objects.new("LogoOverlayPlane", mesh)
    bpy.context.scene.collection.objects.link(obj)
    obj.data.materials.append(m)

    val_node.outputs[0].default_value = 0.0
    val_node.outputs[0].keyframe_insert("default_value", frame=1)
    val_node.outputs[0].keyframe_insert("default_value", frame=fade_start)
    val_node.outputs[0].default_value = 1.0
    val_node.outputs[0].keyframe_insert("default_value", frame=fade_end)
    val_node.outputs[0].keyframe_insert("default_value", frame=total_frames)
    return obj


def setup_camera(keyframes: list[tuple[int, Vector]], aim: Vector = Vector((0.0, 0.0, 0.48)), lens: float = 40.0):
    cam_data = bpy.data.cameras.new("LogoCam")
    cam_data.lens = lens
    cam_obj = bpy.data.objects.new("LogoCam", cam_data)
    bpy.context.scene.collection.objects.link(cam_obj)
    bpy.context.scene.camera = cam_obj
    for fnum, pos in keyframes:
        cam_obj.location = pos
        cam_obj.rotation_euler = (aim - pos).to_track_quat("-Z", "Y").to_euler()
        cam_obj.keyframe_insert("location", frame=fnum)
        cam_obj.keyframe_insert("rotation_euler", frame=fnum)
    return cam_obj


def render_mp4(name: str, scene):
    smooth_all_actions()
    SCRATCH_FRAMES.mkdir(parents=True, exist_ok=True)
    OUT_DIR.mkdir(parents=True, exist_ok=True)
    out_mp4 = OUT_DIR / f"{name}.mp4"
    art_mp4 = ARTIFACT_DIR / f"{name}.mp4"

    scene.render.image_settings.media_type = "IMAGE"
    scene.render.image_settings.file_format = "PNG"
    for f_check in (18, 45, 78):
        scene.frame_set(f_check)
        scene.render.filepath = str(SCRATCH_FRAMES / f"{name}_{f_check:03d}.png")
        bpy.ops.render.render(write_still=True)

    scene.render.image_settings.media_type = "VIDEO"
    scene.render.image_settings.file_format = "FFMPEG"
    scene.render.ffmpeg.format = "MPEG4"
    scene.render.ffmpeg.codec = "H264"
    scene.render.ffmpeg.constant_rate_factor = "HIGH"
    scene.render.ffmpeg.ffmpeg_preset = "GOOD"
    scene.render.filepath = str(out_mp4)
    bpy.ops.render.render(animation=True)
    shutil.copy2(out_mp4, art_mp4)
    print(f"RENDERED {name}: {out_mp4.stat().st_size} bytes -> {art_mp4}")


# ==============================================================================
# CONCEPT A: REAL SHREE TOWER 3D BUILDING -> EVOLVING INTO RASHI LOGO
# ==============================================================================
def build_concept_building_morph():
    scene, _ = setup_ivory_studio(90)
    m_alab = make_pbr_mat("StudioAlabaster", ALABASTER_BLDG, rough=0.45, emit_strength=0.14)
    m_terra = make_pbr_mat("StudioTerracotta", TERRACOTTA, rough=0.28, emit_strength=0.35)
    m_gold = make_pbr_mat("StudioGold", CHAMPAGNE_GOLD, rough=0.26, metal=0.55, emit_strength=0.30)
    m_glass = make_pbr_mat("StudioGlass", CHARCOAL, rough=0.12, metal=0.25, emit_strength=0.04)

    pre_objs = set(bpy.data.objects)
    bpy.ops.import_scene.gltf(filepath=str(TOWER_GLB))
    imported = [o for o in bpy.data.objects if o not in pre_objs]

    tower_root = bpy.data.objects.new("ShreeTowerHeroRoot", None)
    scene.collection.objects.link(tower_root)

    keep_meshes = []
    for o in imported:
        if o.type != "MESH":
            continue
        lname = o.name.lower()
        dims = o.dimensions
        is_ground = (
            any(k in lname for k in ("road", "turf", "lawn", "soil", "ground", "curb", "stripe", "compound", "pave", "slab", "site"))
            or (max(dims.x, dims.y) > 18.0 and dims.z < 1.2)
        )
        if is_ground:
            bpy.data.objects.remove(o, do_unlink=True)
            continue
        keep_meshes.append(o)

    bpy.context.view_layer.update()
    min_v = Vector((1e9, 1e9, 1e9))
    max_v = Vector((-1e9, -1e9, -1e9))
    for o in keep_meshes:
        mw = o.matrix_world
        for corner in o.bound_box:
            wc = mw @ Vector(corner)
            min_v.x = min(min_v.x, wc.x)
            min_v.y = min(min_v.y, wc.y)
            min_v.z = min(min_v.z, wc.z)
            max_v.x = max(max_v.x, wc.x)
            max_v.y = max(max_v.y, wc.y)
            max_v.z = max(max_v.z, wc.z)

    center_xy = Vector(((min_v.x + max_v.x) * 0.5, (min_v.y + max_v.y) * 0.5, min_v.z))
    span_x = max(max_v.x - min_v.x, 1.0)
    target_scale = 4.0 / span_x

    for o in keep_meshes:
        mw = o.matrix_world.copy()
        o.parent = tower_root
        o.matrix_world = mw
        for slot in o.material_slots:
            if not slot.material:
                continue
            mn = slot.material.name.lower()
            if any(k in mn for k in ("terr", "roof", "tile", "gable", "shikhara")):
                slot.material = m_terra
            elif any(k in mn for k in ("gold", "brass", "trim", "lamp", "emit")):
                slot.material = m_gold
            elif any(k in mn for k in ("glass", "espr", "dark", "car")):
                slot.material = m_glass
            else:
                slot.material = m_alab

    bpy.context.view_layer.update()
    for o in keep_meshes:
        o.location -= Vector((center_xy.x, center_xy.y, center_xy.z))
    for o in list(imported):
        if o not in keep_meshes and o.type != "MESH" and o.name in bpy.data.objects:
            bpy.data.objects.remove(o, do_unlink=True)

    base_z = px_z(207.0)
    tower_root.location = (0.0, 0.0, base_z)
    set_key(tower_root, "scale", 1, (target_scale * 0.92, target_scale * 0.92, 0.001))
    set_key(tower_root, "scale", 18, (target_scale, target_scale, target_scale * 1.15))
    set_key(tower_root, "scale", 36, (target_scale, target_scale, target_scale * 1.15))
    set_key(tower_root, "scale", 54, (target_scale * 0.72, target_scale * 0.10, target_scale * 0.45))
    set_key(tower_root, "scale", 62, (0.001, 0.001, 0.001))
    tower_root.hide_render = False
    tower_root.keyframe_insert("hide_render", frame=1)
    tower_root.hide_render = True
    tower_root.keyframe_insert("hide_render", frame=63)

    sky_elems = create_skyline_3d_group(m_terra, m_gold)
    for kind, obj in sky_elems:
        fs, fe = (38, 56) if kind == "tower" else (42, 58)
        if kind == "base":
            fs, fe = 48, 60
        set_key(obj, "scale", 1, (0.001, 0.001, 0.001))
        set_key(obj, "scale", fs, (1.0, 1.0, 0.001))
        set_key(obj, "scale", fe, (1.0, 1.0, 1.0))
    key_hide_skyline_after_lockup(sky_elems, hide_frame=75)

    build_logo_overlay(fade_start=63, fade_end=74, total_frames=90)
    setup_camera([
        (1, Vector((4.8, -8.2, 3.2))),
        (26, Vector((2.6, -9.6, 2.2))),
        (54, Vector((0.3, -11.6, 0.65))),
        (68, Vector((0.0, -12.0, 0.48))),
        (90, Vector((0.0, -12.0, 0.48))),
    ])
    render_mp4("rashi-logo-building-morph", scene)


# ==============================================================================
# CONCEPT B: 2D ARCHITECTURAL CAD FLOORPLAN -> SKYLINE EXTRUSION -> LOGO
# ==============================================================================
def build_concept_floorplan_rise():
    scene, _ = setup_ivory_studio(90)
    m_gold = make_pbr_mat("PlanGold", CHAMPAGNE_GOLD, rough=0.30, metal=0.45, emit_strength=0.30)
    m_wall = make_pbr_mat("PlanAlabaster", ALABASTER_BLDG, rough=0.42, emit_strength=0.16)
    m_terra = make_pbr_mat("PlanTerra", TERRACOTTA, rough=0.28, emit_strength=0.35)

    with open(UNITS_JSON, "r", encoding="utf-8") as fh:
        data = json.load(fh)
    units = data.get("SHREE_TOWER_UNITS", [])
    blocks = data.get("BLOCK_CONFIG", {})

    plan_root = bpy.data.objects.new("PlanFootprintRoot", None)
    scene.collection.objects.link(plan_root)
    base_z = px_z(207.0)
    plan_root.location = (0.0, 0.0, base_z)

    scale_fp = 0.078
    for idx_u, u in enumerate(units):
        bx = blocks.get(u["block"], {}).get("offsetX", 0.0)
        ux = (bx + u.get("localX", 0.0)) * scale_fp
        uy = u.get("localZ", 0.0) * scale_fp
        for r_idx, rm in enumerate(u.get("rooms", [])):
            rx = ux + rm.get("x", 0.0) * scale_fp
            ry = uy + rm.get("z", 0.0) * scale_fp
            rw = max(rm.get("width", 2.5) * scale_fp, 0.08)
            rd = max(rm.get("depth", 2.5) * scale_fp, 0.08)
            wbox = make_box(
                f"Room_{idx_u}_{r_idx}",
                rx,
                ry,
                0.0,
                rw * 0.90,
                rd * 0.90,
                0.42 if rm.get("kind") == "living" else 0.28,
                m_gold if r_idx % 2 == 0 else m_wall,
                bevel_w=0.006,
            )
            wbox.parent = plan_root
            st = 4 + ((idx_u + r_idx) % 12)
            set_key(wbox, "scale", 1, (1.0, 1.0, 0.04))
            set_key(wbox, "scale", st + 14, (1.0, 1.0, 0.06))
            set_key(wbox, "scale", st + 28, (1.0, 1.0, 1.0))
            set_key(wbox, "scale", 48, (1.0, 1.0, 1.0))
            set_key(wbox, "scale", 61, (0.001, 0.001, 0.001))

    plan_root.hide_render = False
    plan_root.keyframe_insert("hide_render", frame=1)
    plan_root.hide_render = True
    plan_root.keyframe_insert("hide_render", frame=62)

    sky_elems = create_skyline_3d_group(m_terra, m_gold)
    for kind, obj in sky_elems:
        fs, fe = (34, 54) if kind == "tower" else (40, 58)
        if kind == "base":
            fs, fe = 46, 60
        set_key(obj, "scale", 1, (0.001, 0.001, 0.001))
        set_key(obj, "scale", fs, (1.0, 1.0, 0.001))
        set_key(obj, "scale", fe, (1.0, 1.0, 1.0))
    key_hide_skyline_after_lockup(sky_elems, hide_frame=75)

    build_logo_overlay(fade_start=63, fade_end=74, total_frames=90)
    setup_camera([
        (1, Vector((0.0, -2.4, 9.2))),
        (24, Vector((1.6, -5.8, 7.6))),
        (52, Vector((0.8, -10.5, 2.5))),
        (68, Vector((0.0, -12.0, 0.48))),
        (90, Vector((0.0, -12.0, 0.48))),
    ])
    render_mp4("rashi-logo-floorplan-rise", scene)


# ==============================================================================
# CONCEPT C: ARCHITECTURAL GOLD PEN STYLUS & TERRACOTTA MODEL INLAY
# ==============================================================================
def build_concept_drafting_stroke():
    scene, _ = setup_ivory_studio(90)
    m_gold = make_pbr_mat("StylusGold", CHAMPAGNE_GOLD, rough=0.20, metal=0.65, emit_strength=0.28)
    m_terra = make_pbr_mat("StylusTerra", TERRACOTTA, rough=0.26, emit_strength=0.35)
    m_nib = make_pbr_mat("StylusNib", CHARCOAL, rough=0.22, metal=0.45, emit_strength=0.05)

    base_z = px_z(207.0)

    stylus = bpy.data.objects.new("DraftingStylus", None)
    scene.collection.objects.link(stylus)
    bm = bmesh.new()
    bmesh.ops.create_cone(bm, cap_ends=True, cap_tris=False, segments=20, radius1=0.005, radius2=0.055, depth=0.45)
    for v in bm.verts:
        v.co.z += 0.225
    nib_m = bpy.data.meshes.new("StylusCone")
    bm.to_mesh(nib_m)
    bm.free()
    nib_obj = bpy.data.objects.new("StylusCone", nib_m)
    scene.collection.objects.link(nib_obj)
    nib_obj.parent = stylus
    nib_obj.data.materials.append(m_gold)

    bm2 = bmesh.new()
    bmesh.ops.create_cone(bm2, cap_ends=True, cap_tris=False, segments=20, radius1=0.055, radius2=0.055, depth=1.6)
    for v in bm2.verts:
        v.co.z += 1.25
    body_m = bpy.data.meshes.new("StylusBarrel")
    bm2.to_mesh(body_m)
    bm2.free()
    body_obj = bpy.data.objects.new("StylusBarrel", body_m)
    scene.collection.objects.link(body_obj)
    body_obj.parent = stylus
    body_obj.data.materials.append(m_nib)

    stylus.rotation_euler = (math.radians(24), math.radians(-18), 0.0)
    pen_path = [
        (1, Vector((px_x(18), -0.14, base_z))),
        (10, Vector((px_x(322), -0.14, base_z))),
        (16, Vector((px_x(102), -0.14, px_z(79)))),
        (23, Vector((px_x(102), -0.14, px_z(57)))),
        (30, Vector((px_x(169), -0.14, px_z(14)))),
        (36, Vector((px_x(169), -0.14, px_z(160)))),
        (42, Vector((px_x(199), -0.14, px_z(53)))),
        (48, Vector((px_x(240), -0.14, px_z(109)))),
        (58, Vector((px_x(360), -1.8, px_z(-40)))),
    ]
    for fnum, pt in pen_path:
        set_key(stylus, "location", fnum, tuple(pt))
    set_key(stylus, "scale", 48, (1.0, 1.0, 1.0))
    set_key(stylus, "scale", 58, (0.001, 0.001, 0.001))

    sky_elems = create_skyline_3d_group(m_terra, m_gold)
    wire_idx = 0
    tower_idx = 0
    wire_timings = [(15, 22), (24, 30), (22, 27), (27, 32), (31, 36), (34, 40), (38, 43), (42, 46), (45, 49)]
    for kind, obj in sky_elems:
        if kind == "base":
            set_key(obj, "scale", 1, (1.0, 1.0, 0.001))
            set_key(obj, "scale", 10, (1.0, 1.0, 1.0))
        elif kind == "wire":
            fs, fe = wire_timings[wire_idx % len(wire_timings)]
            wire_idx += 1
            set_key(obj, "scale", 1, (1.0, 1.0, 0.001))
            set_key(obj, "scale", fs, (1.0, 1.0, 0.001))
            set_key(obj, "scale", fe, (1.0, 1.0, 1.0))
        else:
            fs = 34 + tower_idx * 6
            fe = fs + 16
            tower_idx += 1
            orig_loc = Vector(obj.location)
            set_key(obj, "location", 1, (orig_loc.x, 1.4, orig_loc.z))
            set_key(obj, "location", fs, (orig_loc.x, 1.4, orig_loc.z))
            set_key(obj, "location", fe, tuple(orig_loc))
            set_key(obj, "scale", 1, (0.001, 0.001, 0.001))
            set_key(obj, "scale", fs, (0.85, 0.85, 0.001))
            set_key(obj, "scale", fe, (1.0, 1.0, 1.0))
    key_hide_skyline_after_lockup(sky_elems, hide_frame=75)

    build_logo_overlay(fade_start=63, fade_end=74, total_frames=90)
    setup_camera([
        (1, Vector((-3.6, -9.8, 2.8))),
        (32, Vector((-1.4, -10.8, 1.6))),
        (58, Vector((0.0, -11.8, 0.58))),
        (68, Vector((0.0, -12.0, 0.48))),
        (90, Vector((0.0, -12.0, 0.48))),
    ])
    render_mp4("rashi-logo-drafting-stroke", scene)


# ==============================================================================
# CONCEPT D: ISOMETRIC ARCHITECTURAL PLAZA COLONNADE FLY-THROUGH
# ==============================================================================
def build_concept_crane_flythrough():
    scene, _ = setup_ivory_studio(90)
    m_alab = make_pbr_mat("PlazaAlabaster", ALABASTER_BLDG, rough=0.45, emit_strength=0.14)
    m_gold = make_pbr_mat("PlazaGold", CHAMPAGNE_GOLD, rough=0.25, metal=0.55, emit_strength=0.30)
    m_terra = make_pbr_mat("PlazaTerra", TERRACOTTA, rough=0.27, emit_strength=0.36)

    base_z = px_z(207.0)
    for idx_c in range(6):
        cy = -7.2 + idx_c * 1.15
        for side in (-1.0, 1.0):
            fin_x = side * (2.6 - idx_c * 0.14)
            fin = make_box(
                f"Colonnade_{idx_c}_{side}",
                fin_x,
                cy,
                base_z,
                0.22,
                0.55,
                2.4 - idx_c * 0.12,
                m_alab if idx_c % 2 == 0 else m_gold,
                bevel_w=0.012,
            )
            set_key(fin, "scale", 1, (1.0, 1.0, 1.0))
            set_key(fin, "scale", 34 + idx_c * 3, (1.0, 1.0, 1.0))
            set_key(fin, "scale", 48 + idx_c * 3, (1.0, 1.0, 0.001))
            fin.hide_render = False
            fin.keyframe_insert("hide_render", frame=1)
            fin.hide_render = True
            fin.keyframe_insert("hide_render", frame=64)

    plinth = make_box("PlazaPlinth", 0.0, 0.0, base_z - 0.04, 5.0, 3.2, 0.06, m_gold, bevel_w=0.01)
    set_key(plinth, "scale", 1, (1.0, 1.0, 1.0))
    set_key(plinth, "scale", 50, (1.0, 1.0, 1.0))
    set_key(plinth, "scale", 62, (0.001, 0.001, 0.001))
    plinth.hide_render = False
    plinth.keyframe_insert("hide_render", frame=1)
    plinth.hide_render = True
    plinth.keyframe_insert("hide_render", frame=63)

    sky_elems = create_skyline_3d_group(m_terra, m_gold)
    for kind, obj in sky_elems:
        fs, fe = (16, 44) if kind == "tower" else (24, 50)
        if kind == "base":
            fs, fe = 38, 56
        set_key(obj, "scale", 1, (1.0, 1.0, 0.12))
        set_key(obj, "scale", fs, (1.0, 1.0, 0.18))
        set_key(obj, "scale", fe, (1.0, 1.0, 1.0))
    key_hide_skyline_after_lockup(sky_elems, hide_frame=75)

    build_logo_overlay(fade_start=63, fade_end=74, total_frames=90)
    setup_camera([
        (1, Vector((-0.6, -9.8, 0.52))),
        (22, Vector((0.35, -7.2, 1.35))),
        (44, Vector((1.4, -9.5, 2.35))),
        (68, Vector((0.0, -12.0, 0.48))),
        (90, Vector((0.0, -12.0, 0.48))),
    ])
    render_mp4("rashi-logo-crane-flythrough", scene)


if __name__ == "__main__":
    build_concept_building_morph()
    build_concept_floorplan_rise()
    build_concept_drafting_stroke()
    build_concept_crane_flythrough()
    print("ALL_4_IVORY_CONCEPTS_COMPLETE")
