"""Generate 1024px CC0-style PBR bark & alpha-cutout leaf/palm-frond textures (WebP RGBA + Non-Color Normal & Roughness)."""
from __future__ import annotations

import math
import urllib.request
from pathlib import Path

import bpy
import numpy as np

ROOT_DIR = Path(__file__).resolve().parent.parent.parent
PBR_DIR = ROOT_DIR / "public" / "textures" / "pbr"


def save_np_webp(path: Path, arr: np.ndarray, colorspace: str = "sRGB", has_alpha: bool = False):
    path.parent.mkdir(parents=True, exist_ok=True)
    h, w, c = arr.shape
    img = bpy.data.images.new(path.stem, width=w, height=h, alpha=has_alpha, float_buffer=False)
    try:
        img.colorspace_settings.name = colorspace
    except Exception:
        pass
    # Blender expects flat RGBA float32 [0..1] bottom-to-top
    flipped = np.flipud(arr).astype(np.float32)
    if c == 3:
        rgba = np.ones((h, w, 4), dtype=np.float32)
        rgba[:, :, :3] = flipped
    else:
        rgba = flipped
    img.pixels.foreach_set(rgba.ravel())
    scene = bpy.context.scene
    scene.render.image_settings.file_format = "WEBP"
    scene.render.image_settings.quality = 88
    scene.render.image_settings.color_mode = "RGBA" if has_alpha else "RGB"
    img.filepath_raw = str(path)
    img.file_format = "WEBP"
    img.save_render(str(path)) if False else img.save()
    bpy.data.images.remove(img)


def try_download_polyhaven_bark(out_dir: Path) -> bool:
    """Try fetching 1K CC0 bark_brown_02 maps from Poly Haven cleanly with timeout."""
    urls = {
        "diff": "https://dl.polyhaven.org/file/ph-assets/Textures/jpg/1k/bark_brown_02/bark_brown_02_diff_1k.jpg",
        "nor": "https://dl.polyhaven.org/file/ph-assets/Textures/jpg/1k/bark_brown_02/bark_brown_02_nor_gl_1k.jpg",
        "rough": "https://dl.polyhaven.org/file/ph-assets/Textures/jpg/1k/bark_brown_02/bark_brown_02_rough_1k.jpg",
    }
    out_dir.mkdir(parents=True, exist_ok=True)
    try:
        for k, url in urls.items():
            tmp = out_dir / f"{k}_src.jpg"
            req = urllib.request.Request(url, headers={"User-Agent": "RashiBlenderBuilder/1.0"})
            with urllib.request.urlopen(req, timeout=8) as resp:
                tmp.write_bytes(resp.read())
            im = bpy.data.images.load(str(tmp), check_existing=False)
            im.colorspace_settings.name = "sRGB" if k == "diff" else "Non-Color"
            im.filepath_raw = str(out_dir / f"{k}.webp")
            im.file_format = "WEBP"
            im.save()
            bpy.data.images.remove(im)
            tmp.unlink(missing_ok=True)
        return True
    except Exception:
        return False


def build_procedural_bark(out_dir: Path, size: int = 512):
    y, x = np.mgrid[0:size, 0:size].astype(np.float32) / size
    tau = math.pi * 2.0
    ridge = (
        0.50 * np.sin(x * tau * 14.0 + 1.4 * np.sin(y * tau * 3.0))
        + 0.30 * np.sin(x * tau * 29.0 + 2.2 * np.cos(y * tau * 6.0))
        + 0.20 * np.cos(x * tau * 53.0 + y * tau * 11.0)
    )
    hmap = np.clip(0.52 + 0.38 * ridge + 0.10 * np.sin(y * tau * 19.0), 0.0, 1.0)
    # Warm fibrous bark tones (#473526 -> #6b523d) with lichen flecks
    diff = np.zeros((size, size, 3), dtype=np.float32)
    diff[:, :, 0] = 0.18 + hmap * 0.24
    diff[:, :, 1] = 0.13 + hmap * 0.18
    diff[:, :, 2] = 0.09 + hmap * 0.12
    rough = np.clip(0.92 - hmap * 0.16, 0.72, 0.96)
    rough_rgb = np.stack([rough, rough, rough], axis=-1)

    gx = np.gradient(hmap, axis=1) * 4.5
    gy = np.gradient(hmap, axis=0) * 4.5
    nz = np.ones_like(gx)
    norm = np.sqrt(gx * gx + gy * gy + nz * nz) + 1e-6
    nor = np.stack([(-gx / norm) * 0.5 + 0.5, (-gy / norm) * 0.5 + 0.5, (nz / norm) * 0.5 + 0.5], axis=-1)

    save_np_webp(out_dir / "diff.webp", diff, "sRGB", False)
    save_np_webp(out_dir / "rough.webp", rough_rgb, "Non-Color", False)
    save_np_webp(out_dir / "nor.webp", nor, "Non-Color", False)


def build_palm_frond_rgba(out_dir: Path, size: int = 1024):
    """Build crisp 1024px alpha-cutout pinnate palm frond texture (central rachis stem + individual leaflets)."""
    yy, xx = np.mgrid[0:size, 0:size].astype(np.float32)
    # v goes 0 (stem base) -> 1 (frond tip), u centered at 0 (-0.5 .. +0.5)
    v = 1.0 - (yy / size)
    u = (xx / size) - 0.5

    rgba = np.zeros((size, size, 4), dtype=np.float32)
    hmap = np.zeros((size, size), dtype=np.float32)

    # Central tapered rachis stem
    stem_half_w = 0.014 * (1.0 - v * 0.78) + 0.002
    stem_mask = (np.abs(u) <= stem_half_w) & (v >= 0.02) & (v <= 0.98)

    rgba[stem_mask, 0] = 0.30
    rgba[stem_mask, 1] = 0.42
    rgba[stem_mask, 2] = 0.16
    rgba[stem_mask, 3] = 1.0
    hmap[stem_mask] = 0.75

    # 22 pairs of long narrow sweeping pinnate palm leaflets angled outward & toward tip
    num_pairs = 22
    for i in range(num_pairs):
        t = (i + 0.8) / (num_pairs + 0.6)
        v0 = 0.07 + t * 0.86
        leaflet_len = 0.46 * math.sin(max(0.08, math.pi * (0.10 + t * 0.88)))
        tilt = 0.28 + t * 0.24
        half_thick = 0.014 * (1.0 - t * 0.35)
        for side in (-1.0, 1.0):
            # Local coords along leaflet axis starting at (0, v0)
            au = u * side
            s = au / max(0.05, leaflet_len)
            curve_v = v0 + s * tilt * leaflet_len - 0.045 * (s * s)
            width_prof = half_thick * np.sin(np.clip(s, 0.0, 1.0) * math.pi) * 1.15
            in_l = (au >= 0.004) & (s <= 1.0) & (np.abs(v - curve_v) <= np.maximum(0.001, width_prof))
            shade = 0.86 + 0.22 * math.sin(i * 1.7 + side) - 0.18 * np.clip(s[in_l], 0.0, 1.0)
            rgba[in_l, 0] = np.clip(0.14 * shade + 0.04 * s[in_l], 0.04, 0.40)
            rgba[in_l, 1] = np.clip(0.36 * shade + 0.07 * (1.0 - s[in_l]), 0.12, 0.62)
            rgba[in_l, 2] = np.clip(0.10 * shade, 0.03, 0.25)
            rgba[in_l, 3] = 1.0
            rib = 1.0 - np.clip(np.abs(v - curve_v) / np.maximum(0.0015, width_prof), 0.0, 1.0)
            hmap[in_l] = np.maximum(hmap[in_l], 0.3 + 0.55 * rib[in_l])

    gx = np.gradient(hmap, axis=1) * 3.2
    gy = np.gradient(hmap, axis=0) * 3.2
    nz = np.ones_like(gx)
    norm = np.sqrt(gx * gx + gy * gy + nz * nz) + 1e-6
    nor = np.stack([(-gx / norm) * 0.5 + 0.5, (-gy / norm) * 0.5 + 0.5, (nz / norm) * 0.5 + 0.5], axis=-1)
    rough_v = np.clip(0.58 - hmap * 0.16, 0.34, 0.72)
    rough_rgb = np.stack([rough_v, rough_v, rough_v], axis=-1)

    save_np_webp(out_dir / "diff.webp", rgba, "sRGB", True)
    save_np_webp(out_dir / "nor.webp", nor, "Non-Color", False)
    save_np_webp(out_dir / "rough.webp", rough_rgb, "Non-Color", False)


def build_broadleaf_branch_rgba(out_dir: Path, size: int = 1024):
    """Build crisp 1024px alpha-cutout multi-leaf twig spray texture for Assam courtyard shade trees."""
    yy, xx = np.mgrid[0:size, 0:size].astype(np.float32)
    u = xx / size
    v = 1.0 - (yy / size)
    rgba = np.zeros((size, size, 4), dtype=np.float32)
    hmap = np.zeros((size, size), dtype=np.float32)

    # Central forked woody twigs
    for x0, y0, x1, y1, w0 in [
        (0.50, 0.04, 0.50, 0.88, 0.013),
        (0.50, 0.28, 0.22, 0.62, 0.008),
        (0.50, 0.36, 0.78, 0.68, 0.008),
        (0.50, 0.58, 0.28, 0.84, 0.006),
        (0.50, 0.62, 0.72, 0.86, 0.006),
    ]:
        dx, dy = x1 - x0, y1 - y0
        l2 = dx * dx + dy * dy + 1e-6
        t = np.clip(((u - x0) * dx + (v - y0) * dy) / l2, 0.0, 1.0)
        dist = np.hypot(u - (x0 + t * dx), v - (y0 + t * dy))
        m = dist <= w0 * (1.0 - 0.55 * t)
        rgba[m, 0] = 0.28
        rgba[m, 1] = 0.20
        rgba[m, 2] = 0.13
        rgba[m, 3] = 1.0
        hmap[m] = 0.7

    # Dense natural cluster of overlapping oval/pointed leaves along twigs
    rng = np.random.default_rng(2026)
    centers = [
        (0.50, 0.88, 0.0, 0.11, 0.055),
        (0.42, 0.80, -0.5, 0.10, 0.052), (0.58, 0.80, 0.5, 0.10, 0.052),
        (0.24, 0.64, -0.9, 0.11, 0.055), (0.35, 0.66, -0.6, 0.10, 0.050),
        (0.76, 0.70, 0.9, 0.11, 0.055), (0.65, 0.70, 0.6, 0.10, 0.050),
        (0.20, 0.52, -1.1, 0.10, 0.052), (0.80, 0.56, 1.1, 0.10, 0.052),
        (0.38, 0.48, -0.8, 0.11, 0.056), (0.62, 0.50, 0.8, 0.11, 0.056),
        (0.30, 0.38, -1.0, 0.10, 0.052), (0.70, 0.40, 1.0, 0.10, 0.052),
        (0.46, 0.64, -0.2, 0.11, 0.055), (0.55, 0.56, 0.2, 0.11, 0.055),
        (0.29, 0.84, -0.6, 0.095, 0.048), (0.71, 0.85, 0.6, 0.095, 0.048),
    ]
    for idx in range(28):
        cx, cy = float(rng.uniform(0.18, 0.82)), float(rng.uniform(0.26, 0.90))
        ang = float((cx - 0.5) * 1.9 + rng.uniform(-0.35, 0.35))
        centers.append((cx, cy, ang, float(rng.uniform(0.085, 0.115)), float(rng.uniform(0.044, 0.058))))

    for i, (cx, cy, ang, rx, ry) in enumerate(centers):
        ca, sa = math.cos(ang), math.sin(ang)
        du, dv = u - cx, v - cy
        lu = du * ca + dv * sa
        lv = -du * sa + dv * ca
        # Pointed botanical leaf profile
        taper = np.clip(1.0 - np.abs(lu / rx) * 0.45, 0.35, 1.0)
        d = (lu / rx) ** 2 + (lv / (ry * taper)) ** 2
        m = d <= 1.0
        vein = np.exp(-np.abs(lv) * 75.0) * 0.16
        hue_var = 0.84 + ((i * 37) % 100) / 100.0 * 0.30
        rgba[m, 0] = np.clip((0.12 + 0.05 * ((i % 3) == 0)) * hue_var + vein[m] * 0.2, 0.04, 0.34)
        rgba[m, 1] = np.clip((0.34 + 0.09 * ((i % 2) == 0)) * hue_var + vein[m] * 0.35, 0.12, 0.58)
        rgba[m, 2] = np.clip(0.10 * hue_var, 0.03, 0.22)
        rgba[m, 3] = 1.0
        hmap[m] = np.maximum(hmap[m], (1.0 - d[m]) * 0.75 + vein[m])

    gx = np.gradient(hmap, axis=1) * 3.0
    gy = np.gradient(hmap, axis=0) * 3.0
    nz = np.ones_like(gx)
    norm = np.sqrt(gx * gx + gy * gy + nz * nz) + 1e-6
    nor = np.stack([(-gx / norm) * 0.5 + 0.5, (-gy / norm) * 0.5 + 0.5, (nz / norm) * 0.5 + 0.5], axis=-1)
    rough_v = np.clip(0.62 - hmap * 0.18, 0.38, 0.78)
    rough_rgb = np.stack([rough_v, rough_v, rough_v], axis=-1)

    save_np_webp(out_dir / "diff.webp", rgba, "sRGB", True)
    save_np_webp(out_dir / "nor.webp", nor, "Non-Color", False)
    save_np_webp(out_dir / "rough.webp", rough_rgb, "Non-Color", False)


def main():
    bark_dir = PBR_DIR / "tree_bark"
    if not try_download_polyhaven_bark(bark_dir):
        build_procedural_bark(bark_dir)
        print("BUILT_PROCEDURAL_BARK")
    else:
        print("DOWNLOADED_POLYHAVEN_BARK")
    build_palm_frond_rgba(PBR_DIR / "palm_frond")
    build_broadleaf_branch_rgba(PBR_DIR / "foliage_leaf")
    print("GENERATED_FOLIAGE_PBR_MAPS")


if __name__ == "__main__":
    main()
