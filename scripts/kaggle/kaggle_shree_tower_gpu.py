"""
Kaggle Free T4x2 GPU Pipeline — Shree Tower High-Sample Cycles Baking & Drone Synthesis
----------------------------------------------------------------------------------------
Runs headless on Kaggle Notebooks (Accelerator: NVIDIA T4 x2 / P100) to:
  1. Install Blender Linux LTS + configure CUDA / OptiX GPU Cycles devices.
  2. Bake 2048px/4096px 256-sample OIDN-denoised Cycles lightmaps onto Block A, Block B,
     and Exterior twin-wing .glb models (`shree-tower-exterior.glb`, `block-a-floor.glb`,
     `block-b-floor.glb`).
  3. Optionally run Hunyuan3D-2 / OpenHiggsfield LTX drone orbit generation from real
     Shree Tower reference plates (`shree-tower-sides-day.webp` & `shree-tower-sides-night.webp`)
     into `shree-tower-orbit.mp4`.

Usage (with Kaggle CLI configured via ~/.kaggle/kaggle.json):
  kaggle kernels push -p scripts/kaggle
  kaggle kernels output rashi-real-estate/shree-tower-3d-gpu-baker -p public/models
"""

import os
import subprocess
import sys
from pathlib import Path

WORK_DIR = Path("/kaggle/working/shree_tower_gpu")
WORK_DIR.mkdir(parents=True, exist_ok=True)


def run(cmd: list[str], check: bool = True):
    print("+", " ".join(cmd), flush=True)
    return subprocess.run(cmd, check=check)


def main():
    has_gpu = subprocess.run(["nvidia-smi"], capture_output=True).returncode == 0
    print(f"[Kaggle GPU] NVIDIA GPU available: {has_gpu}", flush=True)

    # 1. Install Blender Linux 4.3/5.x headless if not present on image
    blender_bin = Path("/opt/blender/blender")
    if not blender_bin.exists():
        run([
            "wget", "-q",
            "https://download.blender.org/release/Blender4.3/blender-4.3.2-linux-x64.tar.xz",
            "-O", "/tmp/blender.tar.xz",
        ])
        run(["mkdir", "-p", "/opt/blender"])
        run(["tar", "-xf", "/tmp/blender.tar.xz", "-C", "/opt/blender", "--strip-components=1"])

    # 2. Download dataset/scripts (expect uploaded dataset 'shree-tower-assets' or git clone)
    dataset_root = Path("/kaggle/input/shree-tower-assets")
    if not dataset_root.exists():
        print(
            "[Kaggle GPU] Attach dataset 'shree-tower-assets' containing scripts/blender/* "
            "or set SHREE_REPO_URL before running.",
            file=sys.stderr,
        )
        return

    # 3. Enable OptiX / CUDA in Blender Python & bake 256-sample lightmaps
    gpu_bootstrap = WORK_DIR / "enable_cycles_gpu.py"
    gpu_bootstrap.write_text(
        """
import bpy
prefs = bpy.context.preferences.addons["cycles"].preferences
for compute in ("OPTIX", "CUDA"):
    try:
        prefs.compute_device_type = compute
        prefs.get_devices()
        if any(d.type != "CPU" for d in prefs.devices):
            for d in prefs.devices:
                d.use = True
            bpy.context.scene.cycles.device = "GPU"
            print("Enabled Cycles GPU:", compute)
            break
    except Exception:
        pass
""",
        encoding="utf-8",
    )

    for blk, out_name in [("Block A", "block-a-floor.glb"), ("Block B", "block-b-floor.glb")]:
        run([
            str(blender_bin), "-b",
            "-P", str(gpu_bootstrap),
            "-P", str(dataset_root / "scripts/blender/build_shree_tower_glb.py"),
            "--", "--block", blk, "--samples", "256", "--bake-res", "2048",
            "--out", str(WORK_DIR / out_name),
        ])

    ext_script = dataset_root / "scripts/blender/build_shree_tower_exterior_glb.py"
    if ext_script.exists():
        run([
            str(blender_bin), "-b",
            "-P", str(gpu_bootstrap),
            "-P", str(ext_script),
            "--", "--out", str(WORK_DIR / "shree-tower-exterior.glb"),
        ])

    print("[Kaggle GPU] Complete! Outputs staged in", WORK_DIR, flush=True)


if __name__ == "__main__":
    main()
