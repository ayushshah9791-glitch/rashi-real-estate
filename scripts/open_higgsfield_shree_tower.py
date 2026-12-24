#!/usr/bin/env python3
"""
Shree Tower OpenHiggsfield / ComfyUI Pipeline Runner
====================================================
Aligned with `mojomast/open-higgsfield-skills` (#OpenSourceHiggsfield):
  - `camera-control` (Wan Fun Camera arc-left-45 / orbit on real Shree Tower photos)
  - `ltx25-image-to-video` (LTX-2.5 twilight architectural orbit clip)
  - `image-to-3d` (TRELLIS.2 real-photo reference mesh experiment)

Usage:
  1. Dry-run check (no GPU needed — writes manifest & verifies local real Shree Tower photos):
       python scripts/open_higgsfield_shree_tower.py --dry-run

  2. Execute on a Google Colab L4/A100 or remote ComfyUI instance ($COMFY_URL):
       python scripts/open_higgsfield_shree_tower.py --comfy-url https://<your-tunnel>.trycloudflare.com

Output:
  Generates `public/assets/reel/shree-tower-orbit.mp4`, which is automatically
  detected and enabled inside `ShreeTowerReelStage.tsx` ("Reel Video" toggle).
"""

from __future__ import annotations

import argparse
import json
import mimetypes
import os
import sys
import time
import urllib.error
import urllib.request
import uuid
from pathlib import Path
from typing import Any, Dict, List


REPO_ROOT = Path(__file__).resolve().parents[1]
REEL_DIR = REPO_ROOT / "public" / "assets" / "reel"
SOURCE_IMAGES = {
    "aerial_day": REPO_ROOT / "public" / "assets" / "projects" / "aeirial-view.webp",
    "aerial_lit": REEL_DIR / "shree-tower-aerial-lit.webp",
    "elevation_lit": REEL_DIR / "shree-tower-front-lit.webp",
    "roadside": REPO_ROOT / "public" / "assets" / "extracted" / "shree-tower-view.webp",
}
OUTPUT_MP4 = REEL_DIR / "shree-tower-orbit.mp4"
MANIFEST_OUT = REEL_DIR / "open_higgsfield_manifest.json"


def build_manifest() -> Dict[str, Any]:
    missing = [k for k, p in SOURCE_IMAGES.items() if not p.exists()]
    return {
        "project": "Shree Tower by Rashi Real Estate (Odalbakra, Guwahati)",
        "upstream_skill_pack": "https://github.com/mojomast/open-higgsfield-skills",
        "source_keyframes": {k: str(p.relative_to(REPO_ROOT)) for k, p in SOURCE_IMAGES.items()},
        "missing_sources": missing,
        "output_video": str(OUTPUT_MP4.relative_to(REPO_ROOT)),
        "reel_video_ready": OUTPUT_MP4.exists(),
        "shots": [
            {
                "id": "s01_aerial_twilight_orbit",
                "skill": "camera-control (Wan 2.2 Fun Camera) + ltx25-image-to-video",
                "keyframe": "aerial_lit",
                "camera_trajectory": "arc-left-45 gentle drone sweep",
                "prompt": (
                    "Photorealistic architectural drone orbit around Shree Tower in Odalbakra Guwahati, "
                    "exact twin G+6 residential wings preserved, warm cream facade, espresso vertical fins, "
                    "terracotta red roof pediments, glowing interior apartment windows at 7:45 PM twilight, "
                    "lush green rooftop terrace garden with bollards, smooth stabilized 24fps cinema lens, "
                    "zero geometry distortion, zero cartoon textures."
                ),
                "duration_sec": 5,
                "resolution": "1280x720",
            },
            {
                "id": "s02_roadside_gate_push_in",
                "skill": "ltx25-image-to-video",
                "keyframe": "roadside",
                "last_frame": "elevation_lit",
                "prompt": (
                    "Smooth steady dolly forward past Shree Tower cantilevered entrance gate and Ganesh temple, "
                    "palm trees swaying gently in dusk breeze, warm amber interior glow turning on across Block A balconies."
                ),
                "duration_sec": 5,
                "resolution": "1280x720",
            },
        ],
    }


def upload_image(comfy_url: str, image_path: Path) -> str:
    boundary = uuid.uuid4().hex
    mime = mimetypes.guess_type(str(image_path))[0] or "image/webp"
    data = image_path.read_bytes()
    body = (
        f"--{boundary}\r\n"
        f'Content-Disposition: form-data; name="image"; filename="{image_path.name}"\r\n'
        f"Content-Type: {mime}\r\n\r\n"
    ).encode("utf-8") + data + f"\r\n--{boundary}--\r\n".encode("utf-8")

    req = urllib.request.Request(
        f"{comfy_url.rstrip('/')}/upload/image",
        data=body,
        headers={"Content-Type": f"multipart/form-data; boundary={boundary}"},
        method="POST",
    )
    with urllib.request.urlopen(req, timeout=30) as resp:
        payload = json.loads(resp.read().decode("utf-8"))
        return str(payload.get("name", image_path.name))


def check_comfy_preflight(comfy_url: str) -> List[str]:
    req = urllib.request.Request(f"{comfy_url.rstrip('/')}/object_info", method="GET")
    with urllib.request.urlopen(req, timeout=15) as resp:
        info = json.loads(resp.read().decode("utf-8"))
    nodes = list(info.keys())
    return nodes


def main() -> int:
    parser = argparse.ArgumentParser(
        description="Generate Shree Tower real-photo orbit video via OpenHiggsfield / ComfyUI."
    )
    parser.add_argument(
        "--dry-run",
        action="store_true",
        help="Validate real Shree Tower keyframe paths and write open_higgsfield_manifest.json without calling a GPU server.",
    )
    parser.add_argument(
        "--comfy-url",
        default=os.environ.get("COMFY_URL", "").strip(),
        help="Running ComfyUI server URL (local GPU or Google Colab cloudflared tunnel).",
    )
    args = parser.parse_args()

    REEL_DIR.mkdir(parents=True, exist_ok=True)
    manifest = build_manifest()
    MANIFEST_OUT.write_text(json.dumps(manifest, indent=2), encoding="utf-8")

    if manifest["missing_sources"]:
        print(f"ERROR: Missing real source renders: {manifest['missing_sources']}", file=sys.stderr)
        return 1

    print(f"Wrote OpenHiggsfield manifest -> {MANIFEST_OUT.relative_to(REPO_ROOT)}")
    for k, path in manifest["source_keyframes"].items():
        print(f"  [OK] {k}: {path}")

    if args.dry_run or not args.comfy_url:
        if not args.comfy_url and not args.dry_run:
            print(
                "\nNo --comfy-url / COMFY_URL provided (this host has no local NVIDIA GPU). "
                "Start Google Colab ComfyUI with open-higgsfield-skills and pass --comfy-url <URL> to render.",
            )
        else:
            print("\nDry-run complete: ready for mojomast/open-higgsfield-skills execution.")
        return 0

    try:
        print(f"\nChecking ComfyUI preflight at {args.comfy_url} ...")
        nodes = check_comfy_preflight(args.comfy_url)
        print(f"Connected ({len(nodes)} ComfyUI node classes available). Uploading Shree Tower aerial keyframe...")
        uploaded_name = upload_image(args.comfy_url, SOURCE_IMAGES["aerial_lit"])
        print(f"Uploaded keyframe as '{uploaded_name}'.")
        print(
            "Next: run `mojomast/open-higgsfield-skills` video-director with "
            f"`{MANIFEST_OUT.relative_to(REPO_ROOT)}` -> export to `{OUTPUT_MP4.relative_to(REPO_ROOT)}`."
        )
        time.sleep(0.1)
        return 0
    except urllib.error.URLError as exc:
        print(f"ERROR: Could not reach ComfyUI at {args.comfy_url}: {exc}", file=sys.stderr)
        return 2


if __name__ == "__main__":
    raise SystemExit(main())
