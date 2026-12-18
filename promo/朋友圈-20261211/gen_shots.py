# -*- coding: utf-8 -*-
"""朋友圈九宫格出图：一次性从同一版 九宫格.html 导出 p1—p9，尺寸锁 1080x1080。

不再分批、不再手改单张——九张同一时刻、同一份 HTML 出来，版本必然一致。
依赖：Windows 自带 Edge headless（无需 playwright）。总览图落在上一级，不进 九张图/。
"""
import os
import re
import shutil
import subprocess
import sys
from PIL import Image

HERE = os.path.dirname(os.path.abspath(__file__))
SRC = os.path.join(HERE, '九宫格.html')
OUT = os.path.join(HERE, '九张图')
TMP = os.path.join(HERE, '_shots')
EDGE = r'C:\Program Files (x86)\Microsoft\Edge\Application\msedge.exe'
SIZE = 1080

os.makedirs(OUT, exist_ok=True)
if os.path.isdir(TMP):
    shutil.rmtree(TMP)
os.makedirs(TMP)

html = open(SRC, encoding='utf-8').read()

# 取 <style> 与九张 card
m_style = re.search(r'<style>(.*?)</style>', html, re.S)
style = m_style.group(1)
cards = re.findall(r'<section class="card[^"]*" id="(p\d)">.*?</section>', html, re.S)
blocks = re.findall(r'(<section class="card[^"]*" id="p\d">.*?</section>)', html, re.S)
if len(blocks) != 9:
    sys.exit('期望 9 张卡，实际 %d 张，停' % len(blocks))

print('HTML :', SRC)
print('卡片 :', ' '.join(cards), '共 %d 张' % len(blocks))


def abs_src(block):
    """临时 HTML 挪到 _shots/ 后，qr/ 相对路径会断——统一改绝对 file:// 地址。"""
    def rep(m):
        p = os.path.join(HERE, m.group(1)).replace('\\', '/')
        return 'src="file:///%s"' % p
    return re.sub(r'src="(qr/[^"]+)"', rep, block)


def shoot(idx, block):
    block = abs_src(block)
    page = ('<!DOCTYPE html><html><head><meta charset="utf-8">'
            '<style>%s\nhtml,body{width:%dpx;height:%dpx;overflow:hidden;background:#fff}</style>'
            '</head><body>%s</body></html>' % (style, SIZE, SIZE, block))
    name = 'p%d' % idx
    tmp = os.path.join(TMP, '_%s.html' % name)
    open(tmp, 'w', encoding='utf-8').write(page)
    dst = os.path.join(OUT, '%s.png' % name)
    if os.path.exists(dst):
        os.remove(dst)
    cmd = [EDGE, '--headless=new', '--disable-gpu', '--hide-scrollbars',
           '--force-device-scale-factor=1', '--no-first-run',
           '--window-size=%d,%d' % (SIZE, SIZE),
           '--screenshot=%s' % dst, 'file:///' + tmp.replace('\\', '/')]
    r = subprocess.run(cmd, capture_output=True, text=True)
    if not os.path.exists(dst):
        sys.exit('%s 截图失败\n%s\n%s' % (name, r.stdout[-800:], r.stderr[-800:]))
    im = Image.open(dst)
    if im.size != (SIZE, SIZE):
        sys.exit('%s 尺寸异常 %s（应为 %dx%d）' % (name, im.size, SIZE, SIZE))
    print('  %s  %dx%d  %.0f KB' % (name, im.size[0], im.size[1], os.path.getsize(dst) / 1024))
    return dst


files = [shoot(i + 1, b) for i, b in enumerate(blocks)]

# 硬校验：不只数数量，还要比对「码里到底是什么」——验数量 ≠ 验正确
try:
    import json
    import numpy as np
    import cv2
    _exp_path = os.path.join(os.path.dirname(os.path.abspath(__file__)), 'qr', 'expected.json')
    EXPECT = json.load(open(_exp_path, encoding='utf-8')) if os.path.exists(_exp_path) else {}
    det = cv2.QRCodeDetector()
    bad = []
    for i, (b, f) in enumerate(zip(blocks, files), 1):
        refs = re.findall(r'src="qr/([^"]+)"', b)
        if not refs:
            continue
        img = cv2.imdecode(np.fromfile(f, dtype=np.uint8), cv2.IMREAD_COLOR)
        decoded = set()
        try:
            ok, dec, _, _ = det.detectAndDecodeMulti(img)
            decoded = {d for d in (dec if ok else []) if d}
        except Exception:
            decoded = set()
        wanted = {EXPECT.get(r) for r in refs if EXPECT.get(r)}
        missing = wanted - decoded
        flag = 'OK ' if (len(decoded) == len(refs) and not missing) else 'BAD'
        print('  %s p%d：引用 %d 码 / 解出 %d 码%s'
              % (flag, i, len(refs), len(decoded),
                 ('｜内容不符：%s' % '、'.join(sorted(missing))) if missing else '｜内容一致'))
        if len(decoded) != len(refs) or missing:
            bad.append('p%d(引%d解%d%s)' % (i, len(refs), len(decoded),
                                            '，' + '、'.join(sorted(missing)) if missing else ''))
    if bad:
        sys.exit('二维码校验不通过：%s —— 出图已中止，不交付' % ' '.join(bad))
except ImportError:
    print('  [跳过] 未装 opencv，二维码可读性未校验')

# 3x3 总览（落在上一级，不进 九张图/）
gap, pad = 12, 24
side = SIZE * 3 + gap * 2 + pad * 2
# 十字缝色：取金色 #C9A227（深蓝底的对比色），使九格边界清晰可辨
GUTTER = '#C9A227'
sheet = Image.new('RGB', (side, side), GUTTER)
for i, f in enumerate(files):
    x = pad + (i % 3) * (SIZE + gap)
    y = pad + (i // 3) * (SIZE + gap)
    sheet.paste(Image.open(f).convert('RGB'), (x, y))
sheet.thumbnail((1600, 1600), Image.LANCZOS)
sheet_path = os.path.join(HERE, '九宫格总览.jpg')
sheet.save(sheet_path, quality=88, optimize=True)
print('\n总览 : %s  %dx%d  %.0f KB' % (sheet_path, sheet.size[0], sheet.size[1],
                                      os.path.getsize(sheet_path) / 1024))

shutil.rmtree(TMP)
print('九张图目录：', os.listdir(OUT))
