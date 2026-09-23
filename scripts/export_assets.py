"""Export Pawket art masters (art/) into web assets for the mockup.

Masters stay untouched; every export gets the same color treatment so the
pastel pencil art reads a little punchier on a phone screen.

    python3 scripts/export_assets.py
"""

from pathlib import Path

from PIL import Image, ImageChops, ImageDraw, ImageEnhance, ImageFilter

ROOT = Path(__file__).resolve().parent.parent
ART = ROOT / "art"
OUT = ROOT / "mockup" / "public" / "assets"

# Color treatment (1.0 = unchanged)
DOG_SATURATION, DOG_CONTRAST = 1.55, 1.2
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


def cut_out_sky(scene):
    """Make the painted sky transparent so animated sky layers can sit behind the scenery.

    Sky pixels are bright and blue-leaning; flood from the top edge through them so
    only the connected sky is removed (dark outlines and cream fences stop the fill).
    """
    rgb = scene.convert("RGB")
    w, h = rgb.size
    px = rgb.load()
    is_sky = Image.new("L", (w, h), 0)
    sp = is_sky.load()
    for y in range(int(h * 0.62)):
        for x in range(w):
            r, g, b = px[x, y]
            if min(r, g, b) > 150 and b >= r + 8 and b >= g - 4:
                sp[x, y] = 255
    # A band of "sky" above the image connects every sky pixel touching the top edge.
    padded = Image.new("L", (w, h + 2), 255)
    padded.paste(is_sky, (0, 2))
    ImageDraw.floodfill(padded, (0, 0), 128, thresh=0)
    sky =padded.crop((0, 2, w, h + 2)).point(lambda v: 255 if v == 128 else 0)
    sky = sky.filter(ImageFilter.MaxFilter(3)).filter(ImageFilter.GaussianBlur(1.2))
    out = rgb.copy()
    out.putalpha(ImageChops.invert(sky))
    return out


def save(im, path, max_size=None, quality=88):
    path.parent.mkdir(parents=True, exist_ok=True)
    if max_size:
        im.thumbnail(max_size, Image.LANCZOS)
    im.save(path, "WEBP", quality=quality)
    print(f"  {path.relative_to(ROOT)}  {im.size[0]}x{im.size[1]}")


def main():
    print("dogs")
    for src in sorted((ART / "dogs").glob("*.png")):
        dog = trim(punch(Image.open(src).convert("RGBA"), DOG_SATURATION, DOG_CONTRAST))
        save(dog, OUT / "dogs" / f"{src.stem}.webp", (560, 560))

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
