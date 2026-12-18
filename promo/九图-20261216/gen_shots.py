# -*- coding: utf-8 -*-
"""九图出图：Playwright 逐张截 1080x1080 → 九张图/p1..p9.png，再拼一张 3x3 总览。

与旧一期（朋友圈-20261211/gen_shots.py）流程一致，只是把 Edge headless 换成 Playwright。
"""
import os
from playwright.sync_api import sync_playwright

HERE = os.path.dirname(os.path.abspath(__file__))
SRC = os.path.join(HERE, "九宫格.html")
OUT = os.path.join(HERE, "九张图")
os.makedirs(OUT, exist_ok=True)

with sync_playwright() as p:
    b = p.chromium.launch()
    pg = b.new_page(viewport={"width": 1080, "height": 1440})
    pg.goto("file:///" + SRC.replace("\\", "/"))
    pg.wait_for_timeout(800)
    for i in range(1, 10):
        el = pg.query_selector("#p%d" % i)
        el.screenshot(path=os.path.join(OUT, "p%d.png" % i))
        print("截", "p%d.png" % i)
    b.close()

# 第 10 页：九页总览（3x3 拼图，1080x1440）
try:
    from PIL import Image
    tile_w, tile_h = 360, 480
    canvas = Image.new("RGB", (tile_w * 3, tile_h * 3), "#222")
    # 十字棋盘：深浅交错（D L D / L D L / D L D）——按题序重排为 p1 p2 p3 / p4 p5 p7 / p6 p9 p8
    order = [1, 2, 3, 4, 5, 7, 6, 9, 8]
    for i, n in enumerate(order):
        im = Image.open(os.path.join(OUT, "p%d.png" % n)).convert("RGB").resize((tile_w, tile_h), Image.LANCZOS)
        canvas.paste(im, ((i % 3) * tile_w, (i // 3) * tile_h))
    canvas.save(os.path.join(OUT, "p10.png"))
    print("总览: 九张图/p10.png")
except Exception as e:
    print("总览拼图跳过:", e)
