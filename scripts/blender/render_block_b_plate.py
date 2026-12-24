"""
Renders an orthographic top-down 3D architectural floorplate for Block B (`block-b-floor.glb`)
in the exact visual style of Block A (`floorplan-typical-3d.webp`), so both blocks share
an identical top-down connected 2.40m-corridor 3D floorplan format.
"""

import json
import math
import sys
from pathlib import Path
import bpy

SCRIPT_DIR = Path(__file__).resolve().parent
ROOT_DIR = SCRIPT_DIR.parent.parent
GLB_IN = ROOT_DIR / "public" / "models" / "block-b-floor.glb"
RAW_OUT = ROOT_DIR / ".gemini_scratch_blockb_raw.png"
if len(sys.argv) > 1 and "--" in sys.argv:
    args = sys.argv[sys.argv.index("--") + 1 :]
    if args:
        RAW_OUT = Path(args[0])

bpy.ops.wm.read_factory_settings(use_empty=True)
scene = bpy.context.scene
engine_items = bpy.types.RenderSettings.bl_rna.properties["engine"].enum_items.keys()
scene.render.engine = "BLENDER_EEVEE_NEXT" if "BLENDER_EEVEE_NEXT" in engine_items else "BLENDER_EEVEE"
scene.view_settings.view_transform = "AgX"

bpy.ops.import_scene.gltf(filepath=str(GLB_IN))

# Transparent world so Sharp can composite cleanly over aerial backdrop matching Block A
scene.render.film_transparent = True
scene.render.resolution_x = 1600
scene.render.resolution_y = 1040

# Clean directional architectural sun + soft fill for top-down floorplan depth
sun_d = bpy.data.lights.new("PlanSun", type="SUN")
sun_d.energy = 3.8
sun_o = bpy.data.objects.new("PlanSun", sun_d)
scene.collection.objects.link(sun_o)
sun_o.rotation_euler = (math.radians(28), math.radians(-16), math.radians(22))

area_d = bpy.data.lights.new("PlanFill", type="AREA")
area_d.energy = 1650
area_d.size = 30
area_o = bpy.data.objects.new("PlanFill", area_d)
scene.collection.objects.link(area_o)
area_o.location = (0.0, -2.2, 26.0)

cam_d = bpy.data.cameras.new("OrthoPlanCam")
cam_d.type = "ORTHO"
cam_d.ortho_scale = 34.5
cam_o = bpy.data.objects.new("OrthoPlanCam", cam_d)
scene.collection.objects.link(cam_o)
# Slight architectural 5.5-degree tilt gives subtle 3D wall extrusion depth identical to Block A plate!
cam_o.location = (0.0, -2.6, 28.0)
cam_o.rotation_euler = (math.radians(5.2), 0.0, 0.0)
scene.camera = cam_o

scene.render.filepath = str(RAW_OUT)
bpy.ops.render.render(write_still=True)
print("[Block B Ortho] Rendered cleanly to", RAW_OUT)
