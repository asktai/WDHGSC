# -*- coding: utf-8 -*-
"""生成朋友圈推广用的两枚二维码（本机生成，不经过任何第三方）。"""
import os
import qrcode
from qrcode.constants import ERROR_CORRECT_Q

HERE = os.path.dirname(os.path.abspath(__file__))
OUT = os.path.join(HERE, 'qr')
os.makedirs(OUT, exist_ok=True)

# 左：网页入口（免登录直接用）
#   同目录重发时链接不变，故网页码可长期复用；换发布目录/删应用才会失效。
WEB = 'https://doc-review-web.app.workbuddy.host/?sharecode=FG2OQ3NWPK'
# 中／右：技能包两枚独立码 —— 直接指向文件，扫码即下，不用在目录里挑
#   .skill   → WorkBuddy 一键装（技能名中文）
#   通用版 zip → 按 name 校验 ASCII 的平台装（技能名 doc-compliance-review）
#   两版只差 SKILL.md 的 name/display_name 两行，其余 116 个文件全同。
#   码指向应用内的 download.html（链接长期不变），包更新只换 files/ 里的文件。
#   ⚠ 必须带 sharecode：网关只认带 sharecode 的 HTML 入口，静态文件（files/*）不需要。
# 两枚技能码 → 指向自己应用里的下载页（微信内会出「复制链接」引导）
#   不在微信内时，页面按 ?p= 参数自动开始下载，用户不用再点。
SKILL = 'https://doc-review-web.app.workbuddy.host/download.html?sharecode=FG2OQ3NWPK&p=skill'
COMMON = 'https://doc-review-web.app.workbuddy.host/download.html?sharecode=FG2OQ3NWPK&p=zip'


def make(url, path, box=12, border=4):
    qr = qrcode.QRCode(version=None, error_correction=ERROR_CORRECT_Q,
                       box_size=box, border=border)
    qr.add_data(url)
    qr.make(fit=True)
    img = qr.make_image(fill_color='#0E1726', back_color='#FFFFFF')
    img = img.convert('RGB')
    img.save(path)
    print('%-28s %sx%s  ver=%s  %s' % (os.path.basename(path), img.size[0], img.size[1],
                                       qr.version, path))


make(WEB, os.path.join(OUT, 'qr-web.png'))
make(SKILL, os.path.join(OUT, 'qr-skill.png'))
make(COMMON, os.path.join(OUT, 'qr-common.png'))
print('\nWEB   :', WEB)
print('SKILL :', SKILL)
print('COMMON:', COMMON)


# 把「码里应该是什么」写成真源，供出图脚本逐字比对（验数量 ≠ 验正确）
import json
with open(os.path.join(OUT, 'expected.json'), 'w', encoding='utf-8') as _f:
    json.dump({'qr-web.png': WEB, 'qr-skill.png': SKILL, 'qr-common.png': COMMON},
              _f, ensure_ascii=False, indent=1)
print('expected.json 已写')
