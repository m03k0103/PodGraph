"""PodGraph の静的 OGP 画像 (public/ogp.png, 1200x630px) を生成する。"""

from __future__ import annotations

import json
import math
from pathlib import Path
from PIL import Image, ImageDraw, ImageFont

ROOT = Path(__file__).resolve().parent.parent
DATA_DIR = ROOT / "src" / "data"
OUTPUT_PATH = ROOT / "public" / "ogp.png"

# 2x スーパーサンプリングで描画して LANCZOS で 1200x630 に縮小する
SCALE = 2
WIDTH = 1200 * SCALE
HEIGHT = 630 * SCALE


def load_font(size: int, bold: bool = False) -> ImageFont.FreeTypeFont | ImageFont.ImageFont:
    candidates = (
        [
            Path("C:/Windows/Fonts/YuGothB.ttc"),
            Path("C:/Windows/Fonts/meiryob.ttc"),
            Path("C:/Windows/Fonts/NotoSansJP-Bold.ttf"),
            Path("C:/Windows/Fonts/msgothic.ttc"),
        ]
        if bold
        else [
            Path("C:/Windows/Fonts/YuGothM.ttc"),
            Path("C:/Windows/Fonts/meiryo.ttc"),
            Path("C:/Windows/Fonts/NotoSansJP-Regular.ttf"),
            Path("C:/Windows/Fonts/msgothic.ttc"),
        ]
    )
    for path in candidates:
        if path.exists():
            try:
                return ImageFont.truetype(str(path), size=size * SCALE)
            except OSError:
                continue
    return ImageFont.load_default()


def load_stats() -> tuple[int, int, int]:
    podcasts = json.loads((DATA_DIR / "podcasts.json").read_text(encoding="utf-8"))
    podcasters = json.loads((DATA_DIR / "podcasters.json").read_text(encoding="utf-8"))
    episodes = json.loads((DATA_DIR / "episodes.json").read_text(encoding="utf-8"))
    return len(podcasts), len(podcasters), len(episodes)


def draw_dashed_line(
    draw: ImageDraw.ImageDraw,
    p1: tuple[int, int],
    p2: tuple[int, int],
    color: tuple[int, int, int, int],
    width: int,
    dash: int = 18,
    gap: int = 14,
) -> None:
    dx = p2[0] - p1[0]
    dy = p2[1] - p1[1]
    dist = math.hypot(dx, dy)
    if dist == 0:
        return
    ux, uy = dx / dist, dy / dist
    pos = 0.0
    while pos < dist:
        end = min(pos + dash, dist)
        x1, y1 = int(p1[0] + ux * pos), int(p1[1] + uy * pos)
        x2, y2 = int(p1[0] + ux * end), int(p1[1] + uy * end)
        draw.line([(x1, y1), (x2, y2)], fill=color, width=width)
        pos += dash + gap


def draw_soft_glow(
    canvas: Image.Image,
    center: tuple[int, int],
    radius: int,
    rgb: tuple[int, int, int],
    max_alpha: int,
) -> None:
    overlay = Image.new("RGBA", canvas.size, (0, 0, 0, 0))
    odraw = ImageDraw.Draw(overlay)
    steps = 20
    for i in range(steps, 0, -1):
        r = int(radius * (i / steps))
        alpha = int(max_alpha * ((1 - i / steps) ** 1.7))
        if alpha <= 0:
            continue
        odraw.ellipse(
            [center[0] - r, center[1] - r, center[0] + r, center[1] + r],
            fill=(*rgb, alpha),
        )
    canvas.alpha_composite(overlay)


def main() -> None:
    show_count, person_count, episode_count = load_stats()

    canvas = Image.new("RGBA", (WIDTH, HEIGHT), (248, 250, 252, 255))

    # 背景の柔らかいグラデーション（エメラルド & インディゴ）
    draw_soft_glow(canvas, (980 * SCALE, 150 * SCALE), 420 * SCALE, (16, 185, 129), 34)
    draw_soft_glow(canvas, (1050 * SCALE, 490 * SCALE), 440 * SCALE, (99, 102, 241), 36)
    draw_soft_glow(canvas, (180 * SCALE, 560 * SCALE), 320 * SCALE, (245, 158, 11), 18)

    # 微細なグリッド線（チャート背景の質感）
    overlay = Image.new("RGBA", (WIDTH, HEIGHT), (0, 0, 0, 0))
    draw = ImageDraw.Draw(overlay)
    grid_color = (226, 232, 240, 120)
    step = 60 * SCALE
    for x in range(0, WIDTH, step):
        draw.line([(x, 0), (x, HEIGHT)], fill=grid_color, width=1)
    for y in range(0, HEIGHT, step):
        draw.line([(0, y), (WIDTH, y)], fill=grid_color, width=1)

    # 左側コンテンツ
    left_x = 84 * SCALE

    font_badge = load_font(17, bold=True)
    font_title = load_font(78, bold=True)
    font_subtitle = load_font(30, bold=True)
    font_desc = load_font(20, bold=False)
    font_stat = load_font(20, bold=True)
    font_legend = load_font(17, bold=True)

    # アイコンバッジ＋ラベル（テキスト幅に合わせて余白確保）
    badge_label = "PODCAST NETWORK GRAPH"
    badge_bbox = draw.textbbox((0, 0), badge_label, font=font_badge)
    badge_w = (badge_bbox[2] - badge_bbox[0]) + 56 * SCALE
    badge_h = 40 * SCALE
    badge_y = 84 * SCALE
    draw.rounded_rectangle(
        [left_x, badge_y, left_x + badge_w, badge_y + badge_h],
        radius=20 * SCALE,
        fill=(16, 185, 129, 28),
        outline=(16, 185, 129, 110),
        width=2,
    )
    draw.ellipse(
        [left_x + 16 * SCALE, badge_y + 13 * SCALE, left_x + 30 * SCALE, badge_y + 27 * SCALE],
        fill=(16, 185, 129, 255),
    )
    draw.text(
        (left_x + 40 * SCALE, badge_y + 9 * SCALE),
        badge_label,
        font=font_badge,
        fill=(5, 150, 105, 255),
    )

    # タイトル
    draw.text(
        (left_x, 150 * SCALE),
        "PodGraph",
        font=font_title,
        fill=(15, 23, 42, 255),
    )

    # サブタイトル
    draw.text(
        (left_x, 256 * SCALE),
        "ポッドキャスター＆番組 共演相関図",
        font=font_subtitle,
        fill=(51, 65, 85, 255),
    )

    # 説明文
    draw.text(
        (left_x, 316 * SCALE),
        "番組のメインMC・ゲスト出演のつながりを",
        font=font_desc,
        fill=(100, 116, 139, 255),
    )
    draw.text(
        (left_x, 348 * SCALE),
        "インタラクティブな相関図で探索できます。",
        font=font_desc,
        fill=(100, 116, 139, 255),
    )

    # 統計ピル
    stats_y = 414 * SCALE
    stat_items = [
        (f"{show_count} 番組", (99, 102, 241)),
        (f"{person_count} 人物", (16, 185, 129)),
        (f"{episode_count:,} エピソード", (245, 158, 11)),
    ]
    cur_x = left_x
    for label, rgb in stat_items:
        bbox = draw.textbbox((0, 0), label, font=font_stat)
        tw = bbox[2] - bbox[0]
        pill_w = tw + 40 * SCALE
        pill_h = 46 * SCALE
        draw.rounded_rectangle(
            [cur_x, stats_y, cur_x + pill_w, stats_y + pill_h],
            radius=14 * SCALE,
            fill=(255, 255, 255, 235),
            outline=(203, 213, 225, 220),
            width=2,
        )
        draw.ellipse(
            [cur_x + 14 * SCALE, stats_y + 17 * SCALE, cur_x + 26 * SCALE, stats_y + 29 * SCALE],
            fill=(*rgb, 255),
        )
        draw.text(
            (cur_x + 33 * SCALE, stats_y + 11 * SCALE),
            label,
            font=font_stat,
            fill=(15, 23, 42, 255),
        )
        cur_x += pill_w + 14 * SCALE

    # 凡例
    legend_y = 505 * SCALE
    legend_items = [
        ("メインMC・人物", (16, 185, 129)),
        ("番組", (99, 102, 241)),
        ("ゲスト共演", (245, 158, 11)),
    ]
    lx = left_x
    for text, rgb in legend_items:
        draw.ellipse(
            [lx, legend_y + 5 * SCALE, lx + 12 * SCALE, legend_y + 17 * SCALE],
            fill=(*rgb, 255),
        )
        draw.text((lx + 18 * SCALE, legend_y), text, font=font_legend, fill=(71, 85, 105, 255))
        bbox = draw.textbbox((0, 0), text, font=font_legend)
        lx += (bbox[2] - bbox[0]) + 42 * SCALE

    # 右側：相関図カードイラスト
    card_box = [690 * SCALE, 84 * SCALE, 1126 * SCALE, 546 * SCALE]
    draw.rounded_rectangle(
        card_box,
        radius=28 * SCALE,
        fill=(255, 255, 255, 215),
        outline=(203, 213, 225, 200),
        width=3,
    )

    nodes = [
        (908 * SCALE, 315 * SCALE, 40 * SCALE, (99, 102, 241)),   # 中央：番組ノード
        (785 * SCALE, 195 * SCALE, 28 * SCALE, (16, 185, 129)),   # 人物
        (1035 * SCALE, 185 * SCALE, 30 * SCALE, (99, 102, 241)),  # 番組
        (1045 * SCALE, 405 * SCALE, 26 * SCALE, (16, 185, 129)),  # 人物
        (775 * SCALE, 435 * SCALE, 24 * SCALE, (245, 158, 11)),   # ゲスト
        (915 * SCALE, 150 * SCALE, 20 * SCALE, (245, 158, 11)),   # ゲスト
        (910 * SCALE, 475 * SCALE, 22 * SCALE, (99, 102, 241)),   # 番組
        (742 * SCALE, 315 * SCALE, 18 * SCALE, (16, 185, 129)),   # 人物
    ]

    solid_edges = [(0, 1), (0, 3), (1, 7), (2, 3), (0, 6)]
    dashed_edges = [(0, 2), (0, 4), (0, 5), (1, 5), (4, 6), (2, 5)]

    for a, b in solid_edges:
        draw.line(
            [(nodes[a][0], nodes[a][1]), (nodes[b][0], nodes[b][1])],
            fill=(16, 185, 129, 195),
            width=5 * SCALE,
        )

    for a, b in dashed_edges:
        draw_dashed_line(
            draw,
            (nodes[a][0], nodes[a][1]),
            (nodes[b][0], nodes[b][1]),
            color=(99, 102, 241, 165),
            width=3 * SCALE,
            dash=14 * SCALE,
            gap=10 * SCALE,
        )

    for cx, cy, r, rgb in nodes:
        draw.ellipse(
            [cx - r - 6 * SCALE, cy - r - 6 * SCALE, cx + r + 6 * SCALE, cy + r + 6 * SCALE],
            fill=(*rgb, 36),
        )
        draw.ellipse(
            [cx - r, cy - r, cx + r, cy + r],
            fill=(*rgb, 255),
            outline=(255, 255, 255, 255),
            width=4 * SCALE,
        )

    canvas.alpha_composite(overlay)
    final_img = canvas.resize((1200, 630), resample=Image.Resampling.LANCZOS).convert("RGB")
    OUTPUT_PATH.parent.mkdir(parents=True, exist_ok=True)
    final_img.save(OUTPUT_PATH, format="PNG", optimize=True)
    print(f"Generated {OUTPUT_PATH} ({final_img.size[0]}x{final_img.size[1]})")


if __name__ == "__main__":
    main()
