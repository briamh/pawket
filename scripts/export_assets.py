"""Export Pawket art masters (art/) into web assets for the mockup.

Masters stay untouched; every export gets the same color treatment so the
pastel pencil art reads a little punchier on a phone screen.

    python3 scripts/export_assets.py
"""

from pathlib import Path

import numpy as np
from PIL import Image, ImageChops, ImageDraw, ImageEnhance, ImageFilter

ROOT = Path(__file__).resolve().parent.parent
ART = ROOT / "art"
OUT = ROOT / "mockup" / "public" / "assets"

# Color treatment (1.0 = unchanged)
STICKER_SATURATION, STICKER_CONTRAST = 1.55, 1.2
SCENE_SATURATION, SCENE_CONTRAST = 1.3, 1.1
SKY_SATURATION, SKY_CONTRAST = 1.2, 1.06

SCENE_HEIGHT = 1704  # 2x the 852pt phone height


def punch(im, saturation, contrast):
    """Boost saturation/contrast on RGB while preserving alpha."""
    alpha = im.getchannel("A") if im.mode == "RGBA" else None
    rgb = im.convert("RGB")
    rgb = ImageEnhance.Color(rgb).enhance(saturation)
    rgb = ImageEnhance.Contrast(rgb).enhance(contrast)
    if alpha is None:
        return rgb
    rgb.putalpha(alpha)
    return rgb


def trim(im, threshold=20):
    return im.crop(im.getchannel("A").point(lambda v: 255 if v > threshold else 0).getbbox())


def split_by_columns(im, min_gap=30, min_width=60):
    """Split a transparent sprite sheet laid out in one row into sprites."""
    mask = im.getchannel("A").point(lambda v: 255 if v > 24 else 0)
    w, h = mask.size
    filled = [mask.crop((x, 0, x + 1, h)).getbbox() is not None for x in range(w)]
    spans, start, gap = [], None, 0
    for x, on in enumerate(filled + [False] * min_gap):
        if on:
            start = x if start is None else start
            gap = 0
        elif start is not None:
            gap += 1
            if gap >= min_gap:
                if x - gap - start >= min_width:
                    spans.append((start, x - gap + 1))
                start, gap = None, 0
    return [trim(im.crop((a, 0, b, h))) for a, b in spans]


def key_soft_clouds(raw):
    """Pull the soft (outline-free) clouds out of the top band of the raw sheet."""
    band = raw.convert("RGB").crop((0, 0, raw.width, int(raw.height * 0.33)))
    bg_r = band.getpixel((4, 4))[0]
    alpha = band.getchannel("R").point(lambda v: max(0, min(255, int((v - bg_r - 6) * 255 / (255 - bg_r)))))
    white = Image.new("RGB", band.size, (255, 255, 255))
    white.putalpha(alpha)
    return split_by_columns(white, min_gap=40)


def cut_out_sky(scene, tolerance=34):
    """Make the painted sky transparent so animated sky layers can sit behind the scenery.

    The sky is a vertical gradient, so track its color row by row (only following
    pixels close to the row above, so the sea or snow can't hijack the estimate),
    mark pixels near that row color, and flood from the top edge so only the
    connected sky is removed.
    """
    rgb = scene.convert("RGB")
    w, h = rgb.size
    arr = np.asarray(rgb.filter(ImageFilter.BoxBlur(2))).astype(np.float32)
    limit = int(h * 0.62)
    sky_color = np.median(arr[0], axis=0)
    mask = np.zeros((h, w), np.uint8)
    for y in range(limit):
        dist = np.sqrt(((arr[y] - sky_color) ** 2).sum(axis=1))
        row_sky = dist < tolerance
        if row_sky.sum() > w * 0.02:
            sky_color = 0.7 * sky_color + 0.3 * np.median(arr[y][dist < 12] if (dist < 12).any() else arr[y][row_sky], axis=0)
        mask[y] = row_sky * 255
    is_sky = Image.fromarray(mask)
    # A band of "sky" above the image connects every sky pixel touching the top edge.
    padded = Image.new("L", (w, h + 2), 255)
    padded.paste(is_sky, (0, 2))
    ImageDraw.floodfill(padded, (0, 0), 128, thresh=0)
    sky = padded.crop((0, 2, w, h + 2)).point(lambda v: 255 if v == 128 else 0)
    sky = sky.filter(ImageFilter.MaxFilter(3)).filter(ImageFilter.GaussianBlur(1.2))
    out = rgb.copy()
    out.putalpha(ImageChops.invert(sky))
    return out


def cut_background(im, tolerance=30, holes=()):
    """Flat background (the corner colour) -> transparent. Only background
    connected to the border goes, so white fur inside a drawing stays solid;
    edges fade over a few pixels. `holes` are (x, y) fractions inside enclosed
    background gaps (like a basket handle) that should go too."""
    rgb = im.convert("RGB")
    bg = np.array(rgb.getpixel((2, 2)), dtype=np.int16)
    near = (np.abs(np.asarray(rgb, dtype=np.int16) - bg).max(axis=2) < tolerance).astype(np.uint8) * 255
    mask = Image.fromarray(near, "L").copy()  # fromarray is read-only; floodfill needs to write
    ImageDraw.floodfill(mask, (0, 0), 128)  # mark the outside
    for fx, fy in holes:
        ImageDraw.floodfill(mask, (round(fx * im.width), round(fy * im.height)), 128)
    outside = mask.point(lambda v: 255 if v == 128 else 0)
    alpha = ImageChops.invert(outside).filter(ImageFilter.GaussianBlur(1.2))
    out = rgb.convert("RGBA")
    out.putalpha(alpha)
    return trim(out)


# Icons drawn after the first icon sheets: (sheet, [(quadrant, name)]), quadrants in a 2x2 grid.
ICON_SHEETS = [
    ("sheet_streak_treats.png", [((1, 0), "streak"), ((0, 1), "treat"), ((0, 0), "treat_jar")]),
    # Shop packs
    ("sheet_shop.png", [((0, 0), "treat_bag"), ((1, 0), "treat_basket", [(0.49, 0.36)]), ((0, 1), "biscuit_sack"), ((1, 1), "biscuit_chest")]),
]


def save(im, path, max_size=None, quality=88):
    path.parent.mkdir(parents=True, exist_ok=True)
    if max_size:
        im.thumbnail(max_size, Image.LANCZOS)
    im.save(path, "WEBP", quality=quality)
    print(f"  {path.relative_to(ROOT)}  {im.size[0]}x{im.size[1]}")


def main():
    # Animated pups come from their sprite sheets: see scripts/process_sheets.py.
    # Sticker pups are the single static drawings in art/dogs.
    # New pups are generated on a flat background (art/dogs/raw); cut them out once.
    for src in sorted((ART / "dogs" / "raw").glob("*.png")):
        dest = ART / "dogs" / src.name
        if not dest.exists():
            cut_background(Image.open(src)).save(dest)
            print(f"  cut out {dest.relative_to(ROOT)}")

    print("stickers")
    for src in sorted((ART / "dogs").glob("*.png")):
        dog = trim(punch(Image.open(src).convert("RGBA"), STICKER_SATURATION, STICKER_CONTRAST))
        save(dog, OUT / "stickers" / f"{src.stem}.webp", (560, 560))

    print("icons")
    for sheet, picks in ICON_SHEETS:
        im = Image.open(ART / "icons" / sheet)
        half = im.width // 2
        for (col, row), name, *holes in picks:
            quad = im.crop((col * half, row * half, (col + 1) * half, (row + 1) * half))
            save(cut_background(quad, holes=holes[0] if holes else ()), OUT / "icons" / f"{name}.webp", (256, 256))

    print("backdrops")
    for src in sorted((ART / "backdrops").glob("*.png")):
        scene = punch(Image.open(src), SCENE_SATURATION, SCENE_CONTRAST)
        scene = scene.resize((round(SCENE_HEIGHT * scene.width / scene.height), SCENE_HEIGHT), Image.LANCZOS)
        save(scene, OUT / "backdrops" / f"{src.stem}.webp", quality=84)
        # Foreground-only version: sky removed so clouds/sun can drift behind trees.
        save(cut_out_sky(scene), OUT / "backdrops" / f"{src.stem}_fg.webp", quality=86)

    print("sky")
    sun = trim(punch(Image.open(ART / "sky" / "sun.png").convert("RGBA"), SKY_SATURATION, SKY_CONTRAST))
    save(sun, OUT / "sky" / "sun.webp", (360, 360))
    clouds = split_by_columns(Image.open(ART / "sky" / "clouds.png").convert("RGBA"))
    for i, cloud in enumerate(clouds, 1):
        save(punch(cloud, SKY_SATURATION, SKY_CONTRAST), OUT / "sky" / f"cloud{i}.webp", (520, 520))
    for i, cloud in enumerate(key_soft_clouds(Image.open(ART / "sky" / "clouds_raw.png")), 1):
        save(cloud, OUT / "sky" / f"soft{i}.webp", (420, 420))


if __name__ == "__main__":
    main()
