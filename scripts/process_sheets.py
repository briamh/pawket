"""Slice Higgsfield sprite sheets (art/sheets/*.png) into transparent pup frames and items.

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

DOGS = ["samoyed", "shiba", "corgi", "pomeranian", "dachshund", "pug", "husky"]
# 4x3 doodle sheet: a 4-frame walk cycle, then idle/look/happy, then scratch/sleep/sit.
POSES = ["walk1", "walk2", "walk3", "walk4", "idle", "lookBack", "lookUp", "happy", "scratch1", "scratch2", "sleep", "sit"]
# Poses the generator drew facing the wrong way (everything should face right).
MIRROR = {}
ITEMS = ["sunglasses", "partyhat", "beanie", "flowercrown", "bowtie", "scarf", "crown", "wizardhat"]

KEY_NEAR, KEY_FAR = 3, 12  # RGB distance: <= near is background, >= far is subject (bg is very flat)
FRAME_MAX = 560
ITEM_MAX = 300


def key_out(im, near_d=KEY_NEAR, far_d=KEY_FAR):
    """Flat-background key with border flood fill and edge decontamination."""
    rgb = np.asarray(im.convert("RGB")).astype(np.float32)
    h, w, _ = rgb.shape
    corners = np.concatenate([rgb[:8, :8].reshape(-1, 3), rgb[:8, -8:].reshape(-1, 3), rgb[-8:, :8].reshape(-1, 3)])
    bg = np.median(corners, axis=0)
    dist = np.sqrt(((rgb - bg) ** 2).sum(axis=2))

    # Only background-like pixels connected to the border are removed, so light
    # shading inside a white dog stays opaque.
    near = Image.fromarray(((dist < far_d) * 255).astype(np.uint8))
    pad = Image.new("L", (w + 2, h + 2), 255)
    pad.paste(near, (1, 1))
    ImageDraw.floodfill(pad, (0, 0), 128, thresh=0)
    outside = np.asarray(pad)[1:-1, 1:-1] == 128

    alpha = np.ones((h, w), np.float32)
    ramp = np.clip((dist - near_d) / (far_d - near_d), 0, 1)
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


def drop_floor_marks(frame, search=0.35, max_strip=0.1):
    """Remove a stray pencil ground line/shadow: a thin strip below the pup, split off by empty rows."""
    rows = (np.asarray(frame.getchannel("A")) > 60).sum(axis=1) > 3  # ignore stray specks
    h = len(rows)
    filled = np.flatnonzero(rows)
    if not len(filled):
        return frame
    bottom = filled[-1]  # lowest real content (ignores specks)
    gap = None
    for y in range(bottom, int(h * (1 - search)) - 1, -1):
        if not rows[y]:
            gap = y
            break
    # only drop it if what's below the gap is a thin strip, never a paw or tail
    if gap is None or not rows[:gap].any() or (bottom - gap) > h * max_strip:
        return frame
    top_part = frame.crop((0, 0, frame.width, gap))
    return top_part.crop(top_part.getchannel("A").point(lambda v: 255 if v > 24 else 0).getbbox())


def punch(im, sat=1.35, con=1.12):
    alpha = im.getchannel("A")
    rgb = ImageEnhance.Contrast(ImageEnhance.Color(im.convert("RGB")).enhance(sat)).enhance(con)
    rgb.putalpha(alpha)
    return rgb


def save(im, path):
    path.parent.mkdir(parents=True, exist_ok=True)
    im.save(path, "WEBP", quality=88)


def process_dog(dog):
    src = SHEETS / f"{dog}.png"
    if not src.exists():
        return None
    frames = [drop_floor_marks(f) for f in grid_cells(key_out(Image.open(src)), 3, 4)]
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
        save(rendered[pose], OUT / "pups" / dog / f"{pose}.webp")
    idle = frames[POSES.index("idle")]
    print(f"  {dog}: {len(frames)} poses, canvas {size}")
    anchor = json.loads(ANCHORS.read_text())["dogs"].get(dog)
    return {
        # How much of the canvas the idle pose fills, so the app can size each pup consistently.
        "aspect": round(cw / ch, 4),
        "idleWidth": round(idle.width / cw, 4),
        # Final outfit attachment points for every pose (see anchors.json).
        "anchors": resolve_anchors(anchor, rendered) if anchor else {},
    }


def resolve_anchors(anchor, rendered):
    """Per-pose outfit anchors: hand-marked poses as-is; walk2-4 follow walk1 by template match."""
    marked = anchor.get("poses", {})
    out = {}
    for pose, im in rendered.items():
        if pose in marked and "head" in marked[pose]:
            src, off = marked[pose], (0, 0)
        elif pose.startswith("walk") and "walk1" in marked:
            src = marked["walk1"]
            off = head_offset(rendered["walk1"], im, {"head": src["head"], "headW": anchor["headW"]})
        else:
            src, off = anchor, head_offset(rendered["idle"], im, anchor)
        s = src.get("s", 1)
        out[pose] = {
            **{slot: [round(src[slot][0] + off[0], 4), round(src[slot][1] + off[1], 4)] for slot in ("head", "eyes", "neck")},
            **{f"{slot}W": round(anchor[f"{slot}W"] * s, 4) for slot in ("head", "eyes", "neck")},
            "rot": src.get("rot", anchor["rot"]),
            "hide": marked.get(pose, {}).get("hide", []),
        }
    return out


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
    # the item sheet has paper grain, so it needs a looser key than the flat pup sheets
    keyed = key_out(Image.open(src), 14, 46)
    keyed.putalpha(keyed.getchannel("A").point(lambda v: 0 if v < 40 else v))
    for name, item in zip(ITEMS, grid_cells(keyed, 2, 4)):
        item.thumbnail((ITEM_MAX, ITEM_MAX), Image.LANCZOS)
        save(punch(item), OUT / "items" / f"{name}.webp")
    print("  items: done")


def main():
    print("pups")
    manifest = {"poses": POSES, "dogs": {}}
    for dog in DOGS:
        meta = process_dog(dog)
        if meta:
            manifest["dogs"][dog] = meta
    print("items")
    process_items("doodle")
    MANIFEST.write_text(json.dumps(manifest, indent=2) + "\n")
    print(f"wrote {MANIFEST.relative_to(ROOT)}")


if __name__ == "__main__":
    main()
