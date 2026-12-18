# 发布目录同步：从 dev/ 抽取网页所需文件到 dev/_web（部署前跑一次）
import os, shutil, sys

SRC = os.path.abspath("dev")
DST = os.path.join(SRC, "_web")

# 要发布的条目（相对 dev/）
ITEMS = [
    ("index.html", "index.html", "file"),
    ("contract-checkup/index.html", "contract-checkup/index.html", "file"),
    ("contract-checkup/ai.js", "contract-checkup/ai.js", "file"),
    ("contract-checkup/rules.js", "contract-checkup/rules.js", "file"),
    ("contract-checkup/data", "contract-checkup/data", "dir"),
    ("contract-checkup/ai-proxy", "contract-checkup/ai-proxy", "dir"),
    ("site/draft/index.html", "site/draft/index.html", "file"),
    ("site/law-search/index.html", "site/law-search/index.html", "file"),
    ("site/legal-calc/index.html", "site/legal-calc/index.html", "file"),
    ("site/ai/index.html", "site/ai/index.html", "file"),
    ("site/about/index.html", "site/about/index.html", "file"),
    ("site/about/prompt.md", "site/about/prompt.md", "file"),
    ("download.html", "download.html", "file"),
    ("assets", "assets", "dir"),
]

if os.path.isdir(DST):
    shutil.rmtree(DST)
os.makedirs(DST)

missing = []
for rel_src, rel_dst, kind in ITEMS:
    s = os.path.join(SRC, rel_src)
    d = os.path.join(DST, rel_dst)
    if not os.path.exists(s):
        missing.append(rel_src)
        continue
    os.makedirs(os.path.dirname(d), exist_ok=True)
    if kind == "dir":
        shutil.copytree(s, d, ignore=shutil.ignore_patterns("__pycache__", "*.pyc", "*.bak*"))
    else:
        shutil.copy2(s, d)

total = 0
files = 0
for root, _, fs in os.walk(DST):
    for f in fs:
        total += os.path.getsize(os.path.join(root, f))
        files += 1

# ---------------------------------------------------------------- 版本串注入
# 关于页与下载页里的版本号是**页面内写死**的，复制文件不会让它们跟着升版。
# 2026-12-14 实测踩到：v3.63.0 已上线，关于页仍显示 v3.62.0——同步脚本只管搬文件，
# 管不了页面里的字。凡「网页上要显示当前版本」的地方都登记在这里，一处升版全处跟上。
import re as _re
import json as _json
_ver = _json.load(open(os.path.join(SRC, "doc-compliance-review", "version.json"), encoding="utf-8"))["latest"]
_ver = dict(_ver)
_ver["version"] = str(_ver.get("version", "")).lstrip("v")   # 源里带小写 v，页面模板自己加 v，别拼成 vv
_patched = []
for rel, pats in [
    ("site/about/index.html", [(r"v\d+\.\d+\.\d+ · \d{4}-\d{2}-\d{2}", "v%s · %s" % (_ver["version"], _ver["date"]))]),
    ("download.html", [(r"v\d+\.\d+\.\d+ · \d{4}-\d{2}-\d{2} 更新", "v%s · %s 更新" % (_ver["version"], _ver["date"]))]),
]:
    p = os.path.join(DST, rel)
    if not os.path.exists(p):
        continue
    t = open(p, encoding="utf-8").read()
    t2 = t
    for pat, rep in pats:
        t2 = _re.sub(pat, rep, t2)
    if t2 != t:
        open(p, "w", encoding="utf-8", newline="").write(t2)
        _patched.append(rel)
if _patched:
    print("  版本串注入: v%s → %s" % (_ver["version"], "、".join(_patched)))

print("发布目录:", DST)
print("  文件数: %d | 总体积: %.2f MB" % (files, total / 1048576))
print("  缺失源文件:", missing or "无")
print("\n  结构:")
for root, dirs, fs in os.walk(DST):
    rel = os.path.relpath(root, DST).replace("\\", "/")
    depth = 0 if rel == "." else rel.count("/") + 1
    print("   " + "  " * depth + (rel if rel != "." else "(root)/"))
    for f in sorted(fs)[:6]:
        sz = os.path.getsize(os.path.join(root, f))
        print("   " + "  " * (depth + 1) + "%-38s %8.1f KB" % (f[:38], sz / 1024))

# 相对路径自检
idx = open(os.path.join(DST, "index.html"), encoding="utf-8").read()
need = ["contract-checkup/index.html", "site/draft/index.html", "site/law-search/index.html", "site/legal-calc/index.html"]
print("\n  外壳引用的三个视图:")
for n in need:
    ok = os.path.exists(os.path.join(DST, n.replace("/", os.sep)))
    print("    %-34s %s" % (n, "在" if ok else "【缺】"))

# ---------- 技能包下载（固定文件名，链接长期有效）----------
# 源：dist/_最新版/ 的最新两件；目标：_web/files/<固定英文名>
# 每次发版只需替换 dist/ 里的包后重跑本脚本 → 文件名与链接都不变
import json, glob

DIST = os.path.abspath("dist/_最新版")
FILES = os.path.join(DST, "files")
os.makedirs(FILES, exist_ok=True)

def pick(patterns):
    hits = []
    for pat in patterns:
        hits += glob.glob(os.path.join(DIST, pat))
    hits = [h for h in hits if os.path.isfile(h)]
    return sorted(hits, key=os.path.getmtime, reverse=True)

skill_src = pick(["*.skill"])
uni_src = pick(["*通用版*.zip"])
main_zip_src = pick(["*).zip"])

pairs = []
if skill_src:
    pairs.append((skill_src[0], "doc-compliance-review.skill"))
if uni_src:
    pairs.append((uni_src[0], "doc-compliance-review-universal.zip"))
elif main_zip_src:
    pairs.append((main_zip_src[0], "doc-compliance-review-universal.zip"))

sizes = {}
for src, name in pairs:
    shutil.copy2(src, os.path.join(FILES, name))
    sz = os.path.getsize(src)
    sizes["skill" if name.endswith(".skill") else "zip"] = "%.2f MB" % (sz / 1048576)
    print("  下载件: %-42s %8.2f MB  ← %s" % (name, sz / 1048576, os.path.basename(src)))

with open(os.path.join(FILES, "sizes.json"), "w", encoding="utf-8", newline="") as f:
    json.dump(sizes, f, ensure_ascii=False)

print("  下载页: download.html %s | files/ %d 件"
      % ("在" if os.path.exists(os.path.join(DST, "download.html")) else "【缺】", len(pairs)))
