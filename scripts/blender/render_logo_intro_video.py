"""
Render 2.4s (72 frames @ 30fps) 3D Architectural Skyline Logo Reveal Video in Blender 5.3.
Matches exact silhouette & #F06024 terracotta tone of `public/assets/branding/logo.png`
on a warm ivory (#F6F3EC) architectural drafting stage, settling cleanly into the official mark.
"""
from __future__ import annotations

import math
from pathlib import Path

import bmesh
import bpy
from mathutils import Vector

ROOT_DIR = Path(__file__).resolve().parent.parent.parent
LOGO_PNG = ROOT_DIR / "public" / "assets" / "branding" / "logo.png"
OUT_MP4 = ROOT_DIR / "public" / "assets" / "branding" / "rashi-logo-intro.mp4"
ARTIFACT_DIR = Path(
    r"C:\Users\Ayush Sah\.gemini\antigravity\brain\0915c1ba-32eb-4ea9-860b-d4df5e2e8841"
)
SCRATCH_FRAMES = ARTIFACT_DIR / "scratch" / "logo_frames"

# Brand tokens (sRGB converted cleanly for Linear shading)
TERRACOTTA_HEX = (0.875, 0.118, 0.017)  # ~ #F06024 in linear space
GOLD_WIRE_HEX = (0.640, 0.480, 0.280)   # ~ #D4BE98 champagne rim
IVORY_BG = (0.922, 0.896, 0.840)        # ~ #F6F3EC linear approx


def clear_scene():
    bpy.ops.wm.read_factory_settings(use_empty=True)


def set_key(obj, data_path: str, frame: float, val, idx: int = -1, interp: str = "BEZIER"):
    if isinstance(val, (tuple, list)):
        setattr(obj, data_path, val)
        obj.keyframe_insert(data_path=data_path, frame=frame)
    else:
        if idx >= 0:
            arr = list(getattr(obj, data_path))
            arr[idx] = val
            setattr(obj, data_path, arr)
            obj.keyframe_insert(data_path=data_path, index=idx, frame=frame)
        else:
            setattr(obj, data_path, val)
            obj.keyframe_insert(data_path=data_path, frame=frame)


def make_terracotta_mat(name: str, rough: float = 0.28):
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    nt = m.node_tree
    bsdf = nt.nodes.get("Principled BSDF")
    bsdf.inputs["Base Color"].default_value = (*TERRACOTTA_HEX, 1.0)
    bsdf.inputs["Roughness"].default_value = rough
    if "Specular IOR Level" in bsdf.inputs:
        bsdf.inputs["Specular IOR Level"].default_value = 0.55
    if "Coat Weight" in bsdf.inputs:
        bsdf.inputs["Coat Weight"].default_value = 0.22
        bsdf.inputs["Coat Roughness"].default_value = 0.18
    # Subtle warm emission so it never turns dark in side angles
    if "Emission Color" in bsdf.inputs:
        bsdf.inputs["Emission Color"].default_value = (*TERRACOTTA_HEX, 1.0)
        bsdf.inputs["Emission Strength"].default_value = 0.42
    return m


def make_grid_mat():
    m = bpy.data.materials.new("BlueprintGridMat")
    m.use_nodes = True
    nt = m.node_tree
    bsdf = nt.nodes.get("Principled BSDF")
    bsdf.inputs["Base Color"].default_value = (*GOLD_WIRE_HEX, 1.0)
    bsdf.inputs["Roughness"].default_value = 0.5
    if "Emission Color" in bsdf.inputs:
        bsdf.inputs["Emission Color"].default_value = (*GOLD_WIRE_HEX, 1.0)
        bsdf.inputs["Emission Strength"].default_value = 0.35
    return m


def make_sloped_prism(
    name: str,
    x0: float,
    x1: float,
    z0: float,
    z1_left: float,
    z1_right: float,
    depth: float,
    mat,
    bevel_w: float = 0.015,
):
    """Create 3D building block grounded at z=z0 so scaling Z extrudes smoothly upward."""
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


def make_tube_segment(name: str, p0: Vector, p1: Vector, radius: float, mat):
    """Create clean 3D wireframe beam from p0 to p1, origin at p0 so scaling Z/length draws it."""
    vec = p1 - p0
    length = vec.length
    bm = bmesh.new()
    bmesh.ops.create_cone(
        bm,
        cap_ends=True,
        cap_tris=False,
        segments=10,
        radius1=radius,
        radius2=radius,
        depth=length,
    )
    # Shift vertices so origin is at p0 along local +Z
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


def build_logo_overlay_plane(mat_name: str):
    """Crisp upright 2D logo overlay that fades in softly during camera lockup so wordmark is exact."""
    img = bpy.data.images.load(str(LOGO_PNG))
    m = bpy.data.materials.new(mat_name)
    m.use_nodes = True
    m.blend_method = "BLEND" if hasattr(m, "blend_method") else "OPAQUE"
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

    # Multiply alpha by animated Value node so we can smoothly crossfade crisp final mark
    val_node = nt.nodes.new("ShaderNodeValue")
    val_node.name = "FadeAlpha"
    val_node.outputs[0].default_value = 0.0

    mult = nt.nodes.new("ShaderNodeMath")
    mult.operation = "MULTIPLY"
    nt.links.new(tex.outputs["Alpha"], mult.inputs[0])
    nt.links.new(val_node.outputs[0], mult.inputs[1])

    # Unlit clean color (emit image RGB directly on warm ivory)
    nt.links.new(tex.outputs["Color"], bsdf.inputs["Base Color"])
    if "Emission Color" in bsdf.inputs:
        nt.links.new(tex.outputs["Color"], bsdf.inputs["Emission Color"])
        bsdf.inputs["Emission Strength"].default_value = 0.85
    nt.links.new(mult.outputs["Value"], bsdf.inputs["Alpha"])

    # Square plane sized cleanly inside 16:9 viewport with generous top & bottom margin
    bm = bmesh.new()
    s = 2.35
    zc = 0.48
    verts = [
        bm.verts.new((-s, -0.02, zc - s)),
        bm.verts.new((s, -0.02, zc - s)),
        bm.verts.new((s, -0.02, zc + s)),
        bm.verts.new((-s, -0.02, zc + s)),
    ]
    f = bm.faces.new(verts)
    uv_layer = bm.loops.layers.uv.verify()
    uvs = [(0.0, 0.0), (1.0, 0.0), (1.0, 1.0), (0.0, 1.0)]
    for lp, uv in zip(f.loops, uvs):
        lp[uv_layer].uv = uv
    mesh = bpy.data.meshes.new("LogoOverlayMesh")
    bm.to_mesh(mesh)
    bm.free()

    obj = bpy.data.objects.new("LogoOverlayPlane", mesh)
    bpy.context.scene.collection.objects.link(obj)
    obj.data.materials.append(m)
    return val_node


def main():
    clear_scene()
    scene = bpy.context.scene

    # Pick fastest real-time render engine available in Blender 5.3
    try:
        scene.render.engine = "BLENDER_EEVEE_NEXT"
    except Exception:
        scene.render.engine = "BLENDER_EEVEE"

    scene.frame_start = 1
    scene.frame_end = 72
    scene.render.fps = 30
    scene.render.resolution_x = 1280
    scene.render.resolution_y = 720
    scene.render.resolution_percentage = 100

    # Pure warm ivory background matching #F6F3EC
    world = bpy.data.worlds.new("IvoryStudio")
    scene.world = world
    world.use_nodes = True
    bg = world.node_tree.nodes.get("Background")
    bg.inputs["Color"].default_value = (*IVORY_BG, 1.0)
    bg.inputs["Strength"].default_value = 1.15
    scene.view_settings.view_transform = "Standard"

    # Soft Three-Point Studio Lighting
    key_d = bpy.data.lights.new("KeySun", "AREA")
    key_d.energy = 140
    key_d.size = 4.0
    key_o = bpy.data.objects.new("KeySun", key_d)
    scene.collection.objects.link(key_o)
    key_o.location = (3.8, -5.2, 4.4)
    key_o.rotation_euler = (Vector((0, 0, 0.7)) - key_o.location).to_track_quat("-Z", "Y").to_euler()

    rim_d = bpy.data.lights.new("RimLight", "AREA")
    rim_d.energy = 90
    rim_d.color = (1.0, 0.88, 0.74)
    rim_o = bpy.data.objects.new("RimLight", rim_d)
    scene.collection.objects.link(rim_o)
    rim_o.location = (-3.6, 2.5, 3.2)
    rim_o.rotation_euler = (Vector((0, 0, 0.7)) - rim_o.location).to_track_quat("-Z", "Y").to_euler()

    # Materials
    m_terra = make_terracotta_mat("BrandTerracotta", rough=0.28)
    m_wire = make_terracotta_mat("BrandWireframe", rough=0.22)
    m_grid = make_grid_mat()

    # Drafting Ground Grid (fades cleanly by scaling down or fading out at lockup)
    grid_parent = bpy.data.objects.new("DraftGridRoot", None)
    scene.collection.objects.link(grid_parent)
    for gx in range(-6, 7):
        x = gx * 0.55
        ln = make_tube_segment(f"GridX_{gx}", Vector((x, -2.5, 0.0)), Vector((x, 2.5, 0.0)), 0.005, m_grid)
        ln.parent = grid_parent
    for gy in range(-4, 5):
        y = gy * 0.55
        ln = make_tube_segment(f"GridY_{gy}", Vector((-3.3, y, 0.0)), Vector((3.3, y, 0.0)), 0.005, m_grid)
        ln.parent = grid_parent
    set_key(grid_parent, "scale", 1, (0.2, 0.2, 1.0))
    set_key(grid_parent, "scale", 14, (1.0, 1.0, 1.0))
    set_key(grid_parent, "scale", 44, (1.0, 1.0, 1.0))
    set_key(grid_parent, "scale", 58, (0.001, 0.001, 0.001))

    # =========================================================================
    # ARCHITECTURAL 3D SKYLINE MATCHING `logo.png` SILHOUETTE (`s=2.35, zc=0.48`)
    # Normalized `logo.png` pixel math: px_to_world = (px / 346 - 0.5) * 4.70
    # Wait: z_world = zc + (0.5 - py / 346) * 4.70
    # Baseline py=207 -> z = 0.48 + (0.5 - 207/346)*4.70 = 0.018
    # Peak py=14 -> z = 0.48 + (0.5 - 14/346)*4.70 = 2.640
    # =========================================================================
    def px_x(px: float) -> float:
        return (px / 346.0 - 0.5) * 4.70

    def px_z(py: float) -> float:
        return 0.48 + (0.5 - py / 346.0) * 4.70

    base_z = px_z(207.0)
    # Baseline horizontal bars drawing outward from center (frames 2..15)
    base_l = make_tube_segment("Base_L", Vector((0.0, 0.0, base_z)), Vector((px_x(18.0), 0.0, base_z)), 0.018, m_wire)
    base_r = make_tube_segment("Base_R", Vector((0.0, 0.0, base_z)), Vector((px_x(322.0), 0.0, base_z)), 0.018, m_wire)
    for b in (base_l, base_r):
        set_key(b, "scale", 1, (0.001, 0.001, 0.001))
        set_key(b, "scale", 3, (1.0, 1.0, 0.001))
        set_key(b, "scale", 16, (1.0, 1.0, 1.0))
        set_key(b, "scale", 50, (1.0, 1.0, 1.0))
        set_key(b, "scale", 58, (0.001, 0.001, 0.001))

    # 3 Solid Sculpted Terracotta Building Blocks mapped pixel-exact to `logo.png`
    towers = [
        ("Tower_LeftSolid", px_x(63.0), px_x(113.0), px_z(170.0), px_z(79.0), px_z(79.0), 0.36, 9, 30),
        ("Tower_MidWedge", px_x(127.0), px_x(160.0), px_z(146.0), px_z(86.0), px_z(69.0), 0.32, 15, 36),
        ("Tower_RightSolid", px_x(231.0), px_x(277.0), px_z(190.0), px_z(109.0), px_z(109.0), 0.36, 20, 40),
    ]
    for name, x0, x1, zb, ztl, ztr, dp, fs, fe in towers:
        t = make_sloped_prism(name, x0, x1, zb, ztl, ztr, dp, m_terra, bevel_w=0.014)
        set_key(t, "scale", 1, (0.001, 0.001, 0.001))
        set_key(t, "scale", fs, (1.0, 1.0, 0.001))
        set_key(t, "scale", fe, (1.0, 1.0, 1.0))
        set_key(t, "scale", 50, (1.0, 1.0, 1.0))
        set_key(t, "scale", 58, (0.001, 0.001, 0.001))

    # 2 Slanted Blueprint Wireframe Silhouette Towers tracing upward from bottom-to-top
    wire_pts = [
        # Pier stems upward from baseline
        (Vector((px_x(76.0), 0.0, base_z)), Vector((px_x(76.0), 0.0, px_z(170.0))), 8, 18),
        (Vector((px_x(262.0), 0.0, base_z)), Vector((px_x(262.0), 0.0, px_z(190.0))), 10, 20),
        # Left tall slanted gable wireframe
        (Vector((px_x(102.0), -0.14, px_z(79.0))), Vector((px_x(102.0), -0.14, px_z(57.0))), 12, 22),
        (Vector((px_x(102.0), -0.14, px_z(57.0))), Vector((px_x(169.0), -0.14, px_z(14.0))), 18, 28),
        (Vector((px_x(169.0), -0.14, px_z(14.0))), Vector((px_x(169.0), -0.14, px_z(160.0))), 24, 34),
        # Center bridge & right slanted wireframe
        (Vector((px_x(169.0), -0.10, px_z(91.0))), Vector((px_x(199.0), -0.10, px_z(108.0))), 20, 30),
        (Vector((px_x(199.0), -0.14, base_z)), Vector((px_x(199.0), -0.14, px_z(53.0))), 12, 26),
        (Vector((px_x(199.0), -0.14, px_z(53.0))), Vector((px_x(240.0), -0.14, px_z(81.0))), 22, 32),
        (Vector((px_x(240.0), -0.14, px_z(81.0))), Vector((px_x(240.0), -0.14, px_z(109.0))), 28, 36),
    ]
    for idx_w, (p0, p1, fs, fe) in enumerate(wire_pts):
        seg = make_tube_segment(f"Wire_{idx_w}", p0, p1, 0.017, m_wire)
        set_key(seg, "scale", 1, (0.001, 0.001, 0.001))
        set_key(seg, "scale", fs, (1.0, 1.0, 0.001))
        set_key(seg, "scale", fe, (1.0, 1.0, 1.0))
        set_key(seg, "scale", 50, (1.0, 1.0, 1.0))
        set_key(seg, "scale", 58, (0.001, 0.001, 0.001))

    # Exact `RASHI REAL ESTATE` crisp overlay crossfading in smoothly (frames 44..56)
    fade_val = build_logo_overlay_plane("OfficialLogoMat")
    fade_val.outputs[0].default_value = 0.0
    fade_val.outputs[0].keyframe_insert("default_value", frame=1)
    fade_val.outputs[0].keyframe_insert("default_value", frame=42)
    fade_val.outputs[0].default_value = 1.0
    fade_val.outputs[0].keyframe_insert("default_value", frame=54)
    fade_val.outputs[0].keyframe_insert("default_value", frame=72)

    # Smooth Camera Arc: 3/4 Isometric Elevation -> Clean Full-Frame Front Lockup
    cam_data = bpy.data.cameras.new("LogoCam")
    cam_data.lens = 40
    cam_obj = bpy.data.objects.new("LogoCam", cam_data)
    scene.collection.objects.link(cam_obj)
    scene.camera = cam_obj

    aim_pt = Vector((0.0, 0.0, 0.48))
    cam_keys = [
        (1, Vector((5.8, -10.8, 3.6))),
        (24, Vector((3.0, -11.6, 2.0))),
        (46, Vector((0.35, -12.0, 0.65))),
        (56, Vector((0.0, -12.0, 0.48))),
        (72, Vector((0.0, -12.0, 0.48))),
    ]
    for fnum, pos in cam_keys:
        cam_obj.location = pos
        cam_obj.rotation_euler = (aim_pt - pos).to_track_quat("-Z", "Y").to_euler()
        cam_obj.keyframe_insert("location", frame=fnum)
        cam_obj.keyframe_insert("rotation_euler", frame=fnum)

    # Smooth ease keyframes globally (supports Blender 4.x & Blender 5.x slotted actions)
    def iter_fcurves(action):
        if hasattr(action, "fcurves"):
            return action.fcurves
        out = []
        for layer in getattr(action, "layers", []):
            for strip in getattr(layer, "strips", []):
                for cb in getattr(strip, "channelbags", []):
                    out.extend(getattr(cb, "fcurves", []))
        return out

    for act in bpy.data.actions:
        for fc in iter_fcurves(act):
            for kp in fc.keyframe_points:
                kp.interpolation = "BEZIER"
                kp.handle_left_type = "AUTO_CLAMPED"
                kp.handle_right_type = "AUTO_CLAMPED"

    # 1) Export 4 Verification Keyframes (12, 28, 48, 66) so we visually verify every beat
    SCRATCH_FRAMES.mkdir(parents=True, exist_ok=True)
    scene.render.image_settings.file_format = "PNG"
    for kf in (12, 28, 48, 66):
        scene.frame_set(kf)
        scene.render.filepath = str(SCRATCH_FRAMES / f"frame_{kf:03d}.png")
        bpy.ops.render.render(write_still=True)

    # 2) Render Full 72-Frame H.264 MP4 Video for User Approval
    OUT_MP4.parent.mkdir(parents=True, exist_ok=True)
    if hasattr(scene.render.image_settings, "media_type"):
        scene.render.image_settings.media_type = "VIDEO"
    scene.render.image_settings.file_format = "FFMPEG"
    scene.render.ffmpeg.format = "MPEG4"
    scene.render.ffmpeg.codec = "H264"
    scene.render.ffmpeg.constant_rate_factor = "HIGH"
    scene.render.ffmpeg.ffmpeg_preset = "GOOD"
    scene.render.filepath = str(OUT_MP4)
    bpy.ops.render.render(animation=True)

    # Copy MP4 to artifact folder so user can easily inspect/open directly too
    art_mp4 = ARTIFACT_DIR / "rashi-logo-intro.mp4"
    art_mp4.write_bytes(OUT_MP4.read_bytes())
    print(f"RENDERED_LOGO_MP4: {OUT_MP4} ({OUT_MP4.stat().st_size} bytes)")
    print(f"ARTIFACT_LOGO_MP4: {art_mp4}")


if __name__ == "__main__":
    main()
