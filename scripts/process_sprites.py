from collections import deque
from pathlib import Path
from PIL import Image

RAW_DIR = Path(r"C:\Users\Administrator\.gemini\antigravity\brain\2ed10007-04c9-4604-a7fa-f16e48545b2b")
OUT_DIR = Path(r"N:\AI\Claude\Projects\ales-games\public\sprites")
OUT_DIR.mkdir(parents=True, exist_ok=True)

OBJECTS = [
    "barn",
    "bakery",
    "feed_mill",
    "cowshed",
    "cottage",
    "house",
    "station",
    "helipad",
    "tree",
    "ship",
    "field_empty",
    "field_wheat",
    "field_corn",
    "train",
    "africa_hut",
    "africa_totem",
    "africa_baobab",
    "meso_ziggurat",
    "meso_house",
    "soldier_blue",
    "enemy_red",
    "boss_red",
    "farmer_hero",
    "m3_crate",
    "africa_barn",
    "africa_bakery",
    "africa_mill",
    "africa_courier",
    "africa_caravan_post",
    "africa_caravan",
    "africa_corral",
    "africa_canoe",
    "africa_hunter",
    "africa_beast",
    "ui_build",
    "ui_market",
    "ui_barn",
    "ui_events",
    "ui_match3",
    "ui_battle",
    "ui_farmland",
    "ui_coin",
    "mil_barracks",
    "mil_watchtower",
    "mil_armory",
    "mil_palisade",
    "spec_town_hall",
    "spec_mine",
    "decor_campfire",
    "decor_well",
]

INNER_WHITE_OBJECTS = {
    "tree",
    "africa_baobab",
    "africa_barn",
    "africa_mill",
    "africa_courier",
    "africa_caravan_post",
    "africa_corral",
    "africa_canoe",
    "africa_caravan",
    "mil_watchtower",
    "mil_armory",
    "decor_well",
}


def remove_white_bg_floodfill(img: Image.Image, remove_inner_white: bool = False) -> Image.Image:
    rgba = img.convert("RGBA")
    w, h = rgba.size
    px = rgba.load()

    def is_bg(r: int, g: int, b: int) -> bool:
        return r > 235 and g > 235 and b > 235

    visited = [[False] * w for _ in range(h)]
    q: deque[tuple[int, int]] = deque()

    # Seed all border pixels that are near-white
    for x in range(w):
        for y in (0, h - 1):
            r, g, b, _ = px[x, y]
            if is_bg(r, g, b):
                visited[y][x] = True
                q.append((x, y))
    for y in range(h):
        for x in (0, w - 1):
            if not visited[y][x]:
                r, g, b, _ = px[x, y]
                if is_bg(r, g, b):
                    visited[y][x] = True
                    q.append((x, y))

    # Flood-fill connected near-white background
    while q:
        cx, cy = q.popleft()
        px[cx, cy] = (0, 0, 0, 0)
        for nx, ny in ((cx + 1, cy), (cx - 1, cy), (cx, cy + 1), (cx, cy - 1)):
            if 0 <= nx < w and 0 <= ny < h and not visited[ny][nx]:
                r, g, b, _ = px[nx, ny]
                if is_bg(r, g, b):
                    visited[ny][nx] = True
                    q.append((nx, ny))

    if remove_inner_white:
        for y in range(h):
            for x in range(w):
                r, g, b, a = px[x, y]
                if a > 0 and r > 195 and g > 195 and b > 195 and (max(r, g, b) - min(r, g, b)) < 28:
                    px[x, y] = (0, 0, 0, 0)

    # 2px smooth alpha feathering for anti-aliased edge pixels
    feather_thresh = 180 if remove_inner_white else 215
    for _pass in range(2):
        to_feather: list[tuple[int, int, int, int, int, int]] = []
        for y in range(1, h - 1):
            for x in range(1, w - 1):
                r, g, b, a = px[x, y]
                if a == 0:
                    continue
                if r > feather_thresh and g > feather_thresh and b > feather_thresh:
                    has_trans = any(
                        px[nx, ny][3] == 0
                        for nx, ny in ((x + 1, y), (x - 1, y), (x, y + 1), (x, y - 1))
                    )
                    if has_trans:
                        lum = (r + g + b) // 3
                        new_a = max(0, min(255, int((250 - lum) * 4)))
                        if remove_inner_white:
                            to_feather.append((x, y, int(r * 0.75), int(g * 0.8), int(b * 0.7), new_a))
                        else:
                            to_feather.append((x, y, r, g, b, new_a))
        for x, y, r, g, b, na in to_feather:
            px[x, y] = (r, g, b, na)

    # Trim to tight bounding box with 4px padding
    bbox = rgba.getbbox()
    if bbox:
        x1, y1, x2, y2 = bbox
        x1 = max(0, x1 - 4)
        y1 = max(0, y1 - 4)
        x2 = min(w, x2 + 4)
        y2 = min(h, y2 + 4)
        rgba = rgba.crop((x1, y1, x2, y2))

    # Resize cleanly to max 320x320
    rgba.thumbnail((320, 320), Image.Resampling.LANCZOS)
    return rgba


def find_raw(name: str) -> Path | None:
    matches = sorted(RAW_DIR.glob(f"{name}_*.jpg"))
    if matches:
        return matches[-1]
    png = RAW_DIR / f"{name}.png"
    return png if png.exists() else None


def main() -> None:
    processed = 0
    for name in OBJECTS:
        src = find_raw(name)
        if not src:
            print(f"MISSING: {name}")
            continue
        with Image.open(src) as im:
            out = remove_white_bg_floodfill(im, remove_inner_white=(name in INNER_WHITE_OBJECTS))
            dst = OUT_DIR / f"{name}.png"
            out.save(dst, "PNG", optimize=True)
            corner_alpha = out.getpixel((0, 0))[3]
            print(f"OK {name}.png -> {out.size[0]}x{out.size[1]} corner_alpha={corner_alpha}")
            processed += 1

    for tex_name in ("grass_tile", "water_tile", "savanna_tile", "runner_road"):
        tex_src = find_raw(tex_name)
        if tex_src:
            with Image.open(tex_src) as gim:
                g_out = gim.convert("RGB").resize((512, 512), Image.Resampling.LANCZOS)
                g_dst = OUT_DIR / f"{tex_name}.jpg"
                g_out.save(g_dst, "JPEG", quality=85, optimize=True)
                print(f"OK {tex_name}.jpg -> {g_out.size[0]}x{g_out.size[1]}")
                processed += 1
        else:
            print(f"MISSING: {tex_name}")

    print(f"TOTAL_PROCESSED={processed}")


if __name__ == "__main__":
    main()
