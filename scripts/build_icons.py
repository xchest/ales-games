from pathlib import Path
from PIL import Image, ImageDraw

ROOT = Path(r"N:\AI\Claude\Projects\ales-games")
SPRITE = ROOT / "public" / "sprites" / "africa_hut.png"
OUT_DIR = ROOT / "public"


def make_icon(size: int, out_name: str) -> None:
    canvas = Image.new("RGBA", (size, size), (15, 23, 42, 255))
    draw = ImageDraw.Draw(canvas)

    # Warm emerald-to-slate vertical gradient background
    for y in range(size):
        t = y / max(1, size - 1)
        r = int(16 * (1 - t) + 15 * t)
        g = int(85 * (1 - t) + 23 * t)
        b = int(60 * (1 - t) + 42 * t)
        draw.line([(0, y), (size, y)], fill=(r, g, b, 255))

    # Subtle gold inner border
    pad = max(4, size // 28)
    bw = max(2, size // 64)
    draw.rounded_rectangle(
        [pad, pad, size - pad - 1, size - pad - 1],
        radius=max(12, size // 5),
        outline=(234, 179, 8, 210),
        width=bw,
    )

    if SPRITE.exists():
        with Image.open(SPRITE) as hut:
            hut_rgba = hut.convert("RGBA")
            target = int(size * 0.72)
            hut_rgba.thumbnail((target, target), Image.Resampling.LANCZOS)
            ox = (size - hut_rgba.width) // 2
            oy = (size - hut_rgba.height) // 2
            canvas.alpha_composite(hut_rgba, (ox, oy))

    out_path = OUT_DIR / out_name
    canvas.convert("RGB").save(out_path, "PNG", optimize=True)
    print(f"OK {out_name} -> {size}x{size}")


def main() -> None:
    make_icon(180, "apple-touch-icon.png")
    make_icon(192, "icon-192.png")
    make_icon(512, "icon-512.png")


if __name__ == "__main__":
    main()
