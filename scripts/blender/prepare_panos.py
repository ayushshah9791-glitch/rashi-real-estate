from pathlib import Path
import numpy as np
from PIL import Image

ARTIFACT_DIR = Path(r"C:\Users\Ayush Sah\.gemini\antigravity\brain\0915c1ba-32eb-4ea9-860b-d4df5e2e8841")
OUT_DIR = Path(r"c:\Users\Ayush Sah\OneDrive\Documents\Websites\Rashi Real State\public\assets\pano")
OUT_DIR.mkdir(parents=True, exist_ok=True)

MAPPING = {
    "pano-living.jpg": "pano_living_1797090380263.jpg",
    "pano-dining.jpg": "pano_dining_equirect_1797090403778.jpg",
    "pano-puja.jpg": "pano_puja_1797090380247.jpg",
    "pano-kitchen.jpg": "pano_kitchen_1797090356836.jpg",
    "pano-master.jpg": "pano_master_1797090421356.jpg",
    "pano-bedroom2.jpg": "pano_bedroom2_1797090416292.jpg",
    "pano-bath.jpg": "pano_bath_equirect_1797090402999.jpg",
    "pano-toilet.jpg": "pano_toilet_1797090399886.jpg",
    "pano-balcony.jpg": "pano_balcony_1797090397778.jpg",
    "pano-courtyard.jpg": "pano_courtyard_1797090408816.jpg",
    "pano-rooftop.jpg": "pano_rooftop_1797090413454.jpg",
}

TARGET_W = 2816
TARGET_H = 1408  # Strict 2:1 equirectangular aspect ratio for zero pole pinch


def process_equirectangular(src: Path, dst: Path):
    with Image.open(src) as im:
        im = im.convert("RGB")
        # Resize smoothly to exact 2:1 (minimal horizontal/vertical scale from 16:9 -> 2:1, ~12% stretch imperceptible in wide spherical view)
        im = im.resize((TARGET_W, TARGET_H), Image.Resampling.LANCZOS)
        arr = np.array(im, dtype=np.float32)

        # True circular wrap blend between left edge and right edge (same scanline direction, zero mirroring!)
        seam = 36
        left = arr[:, :seam, :].copy()
        right = arr[:, -seam:, :].copy()
        alpha = np.linspace(0.5, 0.0, seam, dtype=np.float32)[None, :, None]
        arr[:, :seam, :] = left * (1.0 - alpha) + right * alpha
        arr[:, -seam:, :] = right * (1.0 - alpha[:, ::-1, :]) + left * alpha[:, ::-1, :]

        out_im = Image.fromarray(np.clip(arr, 0, 255).astype(np.uint8), mode="RGB")
        out_im.save(dst, format="JPEG", quality=92, optimize=True)
        print(f"Saved {dst.name} ({dst.stat().st_size // 1024} KB)")


if __name__ == "__main__":
    for out_name, art_name in MAPPING.items():
        src = ARTIFACT_DIR / art_name
        if not src.exists():
            raise FileNotFoundError(f"Missing generated artifact: {src}")
        process_equirectangular(src, OUT_DIR / out_name)
