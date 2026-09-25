"""Slice Higgsfield pose/item sheets (art/sheets/*.png) into transparent sprites.

Sheets are generated on a flat grey-blue background, so we key that color out
locally (no paid background removal): pixels close to the background color that
connect to the sheet border become transparent, edges get soft alpha and are
color-decontaminated. Then the sheet is split into its grid cells.

    python3 scripts/process_sheets.py
"""

import json
from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw, ImageEnhance

ROOT = Path(__file__).resolve().parent.parent
SHEETS = ROOT / "art" / "sheets"
OUT = ROOT / "mockup" / "public" / "assets"
MANIFEST = ROOT / "mockup" / "src" / "sprites.json"
ANCHORS = ROOT / "mockup" / "src" / "anchors.json"

DOGS = ["samoyed", "shiba", "corgi", "pomeranian", "dachshund", "pug"]
POSES = ["idle", "walk1", "walk2", "lookBack", "lookUp", "happy", "scratch1", "scratch2", "sleep"]
# Poses the generator drew facing the wrong way (everything should face right).
MIRROR = {"dachshund": ["idle"]}
ITEMS = ["sunglasses", "partyhat", "beanie", "flowercrown", "bowtie", "scarf", "crown", "wizardhat"]

KEY_NEAR, KEY_FAR = 3, 12  # RGB distance: <= near is background, >= far is subject (bg is very flat)
FRAME_MAX = 560
ITEM_MAX = 300


def key_out(im):
    """Flat-background key with border flood fill and edge decontamination."""
    rgb = np.asarray(im.convert("RGB")).astype(np.float32)
    h, w, _ = rgb.shape
    corners = np.concatenate([rgb[:8, :8].reshape(-1, 3), rgb[:8, -8:].reshape(-1, 3), rgb[-8:, :8].reshape(-1, 3)])
    bg = np.median(corners, axis=0)
    dist = np.sqrt(((rgb - bg) ** 2).sum(axis=2))

    # Only background-like pixels connected to the border are removed, so light
    # shading inside a white dog stays opaque.
    near = Image.fromarray(((dist < KEY_FAR) * 255).astype(np.uint8))
    pad = Image.new("L", (w + 2, h + 2), 255)
    pad.paste(near, (1, 1))
    ImageDraw.floodfill(pad, (0, 0), 128, thresh=0)
    outside = np.asarray(pad)[1:-1, 1:-1] == 128

    alpha = np.ones((h, w), np.float32)
    ramp = np.clip((dist - KEY_NEAR) / (KEY_FAR - KEY_NEAR), 0, 1)
    alpha[outside] = ramp[outside]

    a = np.maximum(alpha, 1e-3)[..., None]
    clean = np.clip((rgb - (1 - a) * bg) / a, 0, 255)
    out = np.dstack([clean, alpha * 255]).astype(np.uint8)
    return Image.fromarray(out, "RGBA")


def cuts(coverage, n):
    """Cut positions for n cells: the emptiest line near each ideal grid boundary.

    Robust to poses that sit close together (a pure gap search can merge them).
    """
    size = len(coverage)
    bounds = [0]
    for k in range(1, n):
        ideal = round(size * k / n)
        lo, hi = ideal - size // (n * 4), ideal + size // (n * 4)
        window = coverage[lo:hi]
        # among the emptiest lines, take the one closest to the ideal boundary
        best = np.flatnonzero(window == window.min()) + lo
        bounds.append(int(best[np.argmin(np.abs(best - ideal))]))
    bounds.append(size)
    return list(zip(bounds[:-1], bounds[1:]))


def grid_cells(sheet, rows, cols):
    """Split a keyed sheet into rows x cols sprites."""
    a = np.asarray(sheet.getchannel("A")) > 40
    cells = []
    for y0, y1 in cuts(a.sum(axis=1), rows):
        for x0, x1 in cuts(a[y0:y1].sum(axis=0), cols):
            cell = sheet.crop((x0, y0, x1, y1))
            box = cell.getchannel("A").point(lambda v: 255 if v > 24 else 0).getbbox()
            cells.append(cell.crop(box))
    return cells


def punch(im, sat=1.12, con=1.06):
    alpha = im.getchannel("A")
    rgb = ImageEnhance.Contrast(ImageEnhance.Color(im.convert("RGB")).enhance(sat)).enhance(con)
    rgb.putalpha(alpha)
    return rgb


def save(im, path):
    path.parent.mkdir(parents=True, exist_ok=True)
    im.save(path, "WEBP", quality=88)


def process_dog(dog):
    src = SHEETS / f"{dog}_3d.png"
    if not src.exists():
        return None
    frames = grid_cells(key_out(Image.open(src)), 3, 3)
    # Shared canvas, feet on one baseline, so swapping poses never jumps.
    cw = max(f.width for f in frames)
    ch = max(f.height for f in frames)
    scale = FRAME_MAX / max(cw, ch)
    size = (round(cw * scale), round(ch * scale))
    frames = [f.transpose(Image.FLIP_LEFT_RIGHT) if pose in MIRROR.get(dog, []) else f for pose, f in zip(POSES, frames)]
    rendered = {}
    for pose, f in zip(POSES, frames):
        canvas = Image.new("RGBA", (cw, ch), (0, 0, 0, 0))
        canvas.paste(f, ((cw - f.width) // 2, ch - f.height), f)
        rendered[pose] = punch(canvas.resize(size, Image.LANCZOS))
        save(rendered[pose], OUT / "dogs3d" / dog / f"{pose}.webp")
    idle = frames[0]
    print(f"  {dog}: {len(frames)} poses, canvas {size}")
    anchor = json.loads(ANCHORS.read_text())["3d"][dog]
    return {
        # How much of the canvas the idle pose fills, so the app can size 3D pups like doodle ones.
        "aspect": round(cw / ch, 4),
        "idleWidth": round(idle.width / cw, 4),
        # Where the head moved to in each pose, so outfits follow it.
        "headOffset": {pose: head_offset(rendered["idle"], im, anchor) for pose, im in rendered.items()},
    }


def head_offset(idle, frame, anchor):
    """Find where the idle pose's head sits in another pose (template match on a small grid)."""
    k = 4  # work at quarter resolution
    small = lambda im: np.asarray(im.convert("LA").resize((im.width // k, im.height // k))).astype(np.float32)
    a, b = small(idle), small(frame)
    h, w = a.shape[:2]
    hx, hy = anchor["head"][0] * w, (anchor["head"][1] + 0.1) * h  # a bit below the crown = face
    half = max(6, int(anchor["headW"] * w * 0.45))
    x0, x1 = int(max(0, hx - half)), int(min(w, hx + half))
    y0, y1 = int(max(0, hy - half)), int(min(h, hy + half))
    tpl = a[y0:y1, x0:x1]
    best, bdx, bdy = None, 0, 0
    reach = int(0.35 * w)
    for dy in range(-reach, reach + 1):
        for dx in range(-reach, reach + 1):
            if y0 + dy < 0 or x0 + dx < 0 or y1 + dy > h or x1 + dx > w:
                continue
            patch = b[y0 + dy : y1 + dy, x0 + dx : x1 + dx]
            # small penalty for distance keeps ties near the original spot
            score = ((patch - tpl) ** 2).mean() + 0.8 * (dx * dx + dy * dy)
            if best is None or score < best:
                best, bdx, bdy = score, dx, dy
    return [round(bdx / w, 4), round(bdy / h, 4)]


def process_items(style):
    src = SHEETS / f"items_{style}.png"
    if not src.exists():
        return
    for name, item in zip(ITEMS, grid_cells(key_out(Image.open(src)), 2, 4)):
        item.thumbnail((ITEM_MAX, ITEM_MAX), Image.LANCZOS)
        save(punch(item), OUT / "items" / style / f"{name}.webp")
    print(f"  items/{style}: done")


def main():
    print("3D pups")
    manifest = {"poses": POSES, "dogs": {}}
    for dog in DOGS:
        meta = process_dog(dog)
        if meta:
            manifest["dogs"][dog] = meta
    print("items")
    for style in ("3d", "doodle"):
        process_items(style)
    MANIFEST.write_text(json.dumps(manifest, indent=2) + "\n")
    print(f"wrote {MANIFEST.relative_to(ROOT)}")


if __name__ == "__main__":
    main()
