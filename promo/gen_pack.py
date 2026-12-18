# -*- coding: utf-8 -*-
"""打推广包（维护侧脚本，不进包）。用法：python gen_pack.py"""
import os
import zipfile

HERE = os.path.dirname(os.path.abspath(__file__))
SRC = os.path.join(HERE, '朋友圈-20261211')
DST = os.path.abspath(os.path.join(HERE, '..', '..', 'dist', 'promo',
                                  '朋友圈推广_合同体检_20261211.zip'))
os.makedirs(os.path.dirname(DST), exist_ok=True)

SKIP_DIR = {'_shots'}

n = 0
with zipfile.ZipFile(DST, 'w', zipfile.ZIP_DEFLATED, compresslevel=9) as z:
    for root, dirs, files in os.walk(SRC):
        dirs[:] = sorted(d for d in dirs if d not in SKIP_DIR)
        for f in sorted(files):
            p = os.path.join(root, f)
            rel = os.path.relpath(p, SRC).replace('\\', '/')
            z.write(p, rel)
            n += 1

print('写入 %d 件  %.2f MB  →  %s' % (n, os.path.getsize(DST) / 1024 / 1024, DST))
z = zipfile.ZipFile(DST)
png = [i for i in z.infolist() if i.filename.startswith('九张图/')]
print('九张图：%d 张，时间戳 %s' % (len(png), sorted({i.date_time for i in png})))
