#!/usr/bin/env python3
# -*- coding: utf-8 -*-
import sys as _sys
_sys.dont_write_bytecode = True
# net-tier: E0  接触文档内容 → 绝对离线，本脚本不发起任何网络请求。
"""
PDF 原稿批注版（交付物类型 6 / F）。

在**原版 PDF 上分级标注 + 加批注，不改原文字**：
  · 定位：page.search_for() 在 PDF 原文里找 spec.clauses[].original（找不到退而找 heading）；
  · 分级标注（使用者指定「分级标注+批注」）：
      - 删除为主（revised 明显短于 original）→ 红色删除线（strikeout）标在风险文字上；
      - 替换/补充为主（revised 不少于 original）→ 红色高亮（highlight）标在风险文字上；
  · 每处标注另挂一条批注，四字段统一口径：评级／风险描述／修改建议／法律依据
    （与 make-docx.py::_note_fields 同一份口径，避免同一意见在两类交付物里长得不一样）；
  · 原文一个字不改——MuPDF 只叠加 annotation 层，save 后正文文本流与原件逐字一致。

输入非 PDF（扩展名不是 .pdf 或文件头非 %PDF）→ 退出码 3，由上层降级为类型 5 红线标记修订版。

用法：
  python pdf-annotate.py <pdf原稿> <spec.json> --out <目录> [--reviewer 名] [--round 1] [--ts 20261127-1400]
  python pdf-annotate.py --self-test        # 自检（生成一张带批注的测试 PDF 并校验原文未变）

依赖：PyMuPDF >= 1.23（import pymupdf；旧版 import fitz 亦可）。
"""
import os
import sys
import json
import argparse
import datetime

# stdout 编码兜底（windows 控制台）
try:
    sys.stdout.reconfigure(encoding="utf-8")
    sys.stderr.reconfigure(encoding="utf-8")
except Exception:
    pass

# ---- PyMuPDF 导入（新名 pymupdf 优先，旧名 fitz 兜底）----
try:
    import pymupdf as fitz
    _FITZ_NEW = True
except ImportError:
    try:
        import fitz
        _FITZ_NEW = False
    except ImportError:
        print("[pdf-annotate] 错误：未安装 PyMuPDF（pip install pymupdf）。", file=sys.stderr)
        sys.exit(4)

EXIT_NOT_PDF = 3       # 非 PDF 输入：上层据此降级为红线标记修订版
EXIT_NO_DEP = 4

# 红色（0-1 浮点，MuPDF 口径）——与星级红同色系
RED = (1.0, 0.0, 0.0)
# 分级阈值：revised 字数 < original 字数的 80% 视为「删除为主」
DEL_RATIO = 0.8

NOTE_FIELDS = ("评级", "风险描述", "修改建议", "法律依据")


def _clause_note(c):
    """四字段批注正文（与 make-docx.py::_note_fields 同一口径）。缺字段填「—」。"""
    if not (c.get("rating") or c.get("comment") or c.get("basis") or c.get("revised")):
        return ""
    return "\n".join([
        "【评级】%s" % (c.get("rating") or "—"),
        "【风险描述】%s" % (c.get("comment") or "—"),
        "【修改建议】%s" % (c.get("revised") or "—"),
        "【法律依据】%s" % (c.get("basis") or "—"),
    ])


def is_pdf(path):
    """扩展名 + 文件头双重判定，避免 .pdf 实为 Word / 反之。"""
    if not path or not os.path.isfile(path):
        return False
    if os.path.splitext(path)[1].lower() != ".pdf":
        return False
    try:
        with open(path, "rb") as f:
            return f.read(5) == b"%PDF-"
    except OSError:
        return False


def _locate(page, clause):
    """在页面里定位风险文字。返回 (rects, matched_text, kind)：
    优先 original 全文，找不到退而找 heading，再找不到按 original 前 24 字前缀。
    kind ∈ {'original','heading','prefix',None}。"""
    orig = (clause.get("original") or "").strip()
    head = (clause.get("heading") or "").strip()
    for key, kind in ((orig, "original"), (head, "heading")):
        if key:
            rects = page.search_for(key)
            if rects:
                return rects, key, kind
    if orig:
        prefix = orig[:24].strip()
        if prefix and prefix != orig:
            rects = page.search_for(prefix)
            if rects:
                return rects, prefix, "prefix"
    return [], "", None


def _grade(clause):
    """分级：删除为主→strikeout；替换/补充为主→highlight。"""
    orig = (clause.get("original") or "").strip()
    rev = (clause.get("revised") or "").strip()
    if orig and len(rev) < len(orig) * DEL_RATIO:
        return "strikeout", "建议删除"
    return "highlight", "建议替换/补充"


def annotate(pdf_path, spec, out_path, reviewer="LAWYER", round_no="1"):
    """在 PDF 原稿上分级标注 + 挂批注。返回统计 dict。"""
    doc = fitz.open(pdf_path)
    clauses = spec.get("clauses") or []
    stat = {"clauses": len(clauses), "hit": 0, "miss": 0,
            "strikeout": 0, "highlight": 0, "comments": 0,
            "headings": [], "miss_headings": []}
    author = reviewer or "LAWYER"
    initials = (reviewer or "AI")[:3]

    for c in clauses:
        note = _clause_note(c)
        head = c.get("heading") or "(无标题)"
        for pno in range(doc.page_count):
            page = doc[pno]
            rects, matched, kind = _locate(page, c)
            if not rects:
                continue
            mark, grade_label = _grade(c)
            for r in rects:
                if mark == "strikeout":
                    annot = page.add_strikeout_annot(r)
                else:
                    annot = page.add_highlight_annot(r)
                annot.set_colors(stroke=RED)
                # 作者写入 title（MuPDF 的 set_info 无独立 author 参数）
                annot.set_info(title="%s · 文档合规审查 · %s" % (author, grade_label),
                               content=note or "（无审查意见）")
                annot.update()
                stat["comments"] += 1
            stat[mark] += 1
            stat["hit"] += 1
            stat["headings"].append("p%d %s [%s/%s]" % (pno + 1, head, grade_label, kind))
            break
        else:
            stat["miss"] += 1
            stat["miss_headings"].append(head)

    # 只存 annotation 层：原文字节流不变（garbage=3/4 仅压缩对象，不改文本）
    doc.save(out_path, garbage=3, deflate=True)
    doc.close()
    return stat


def verify_text_unchanged(pdf_a, pdf_b):
    """校验两份 PDF 的正文逐字一致（annotations 不算正文）。返回 (ok, detail)。"""
    da, db = fitz.open(pdf_a), fitz.open(pdf_b)
    try:
        if da.page_count != db.page_count:
            return False, "页数不同 %d vs %d" % (da.page_count, db.page_count)
        for i in range(da.page_count):
            ta = da[i].get_text("text")
            tb = db[i].get_text("text")
            if ta != tb:
                return False, "第 %d 页正文被改动" % (i + 1)
    finally:
        da.close(); db.close()
    return True, "逐字一致"


def _self_test():
    """自检：内存生成一张带两行文字的 PDF → 标注 → 校验原文未变。"""
    import tempfile
    d = tempfile.mkdtemp(prefix="pdfannot-")
    src = os.path.join(d, "src.pdf")
    out = os.path.join(d, "out.pdf")
    doc = fitz.open()
    page = doc.new_page()
    page.insert_text((72, 100), "甲方应尽快交货，乙方及时付款。", fontsize=12, fontname="china-s")
    page.insert_text((72, 140), "协商不成的，向原告方所在地法院起诉。", fontsize=12, fontname="china-s")
    doc.save(src); doc.close()
    spec = {"clauses": [
        {"heading": "交付条款", "original": "甲方应尽快交货，乙方及时付款。",
         "revised": "甲方应于10日内交货。", "rating": "★★",
         "comment": "交货期不明确", "basis": "《民法典》第510条"},
        {"heading": "管辖条款", "original": "协商不成的，向原告方所在地法院起诉。",
         "revised": "协商不成的，向被告所在地有管辖权的人民法院起诉。", "rating": "★★★",
         "comment": "管辖约定不确定", "basis": "《民事诉讼法》第35条"},
    ]}
    stat = annotate(src, spec, out, reviewer="SELFTEST")
    ok, detail = verify_text_unchanged(src, out)
    d2 = fitz.open(out)
    nannot = sum(len(list(d2[i].annots() or [])) for i in range(d2.page_count))
    d2.close()
    print("[pdf-annotate] 自检：定位 %d/%d，删除线 %d、高亮 %d，批注 %d 条，正文%s"
          % (stat["hit"], stat["clauses"], stat["strikeout"], stat["highlight"], nannot, detail))
    assert ok, "自检失败：正文被改动"
    assert stat["hit"] == stat["clauses"] == 2, "自检失败：定位数不对"
    assert nannot >= 2, "自检失败：批注未挂上"
    print("[pdf-annotate] 自检通过")
    return 0


def main():
    ap = argparse.ArgumentParser(description="PDF 原稿批注版：在原版 PDF 上分级标注+批注，不改原文字")
    ap.add_argument("pdf", nargs="?", help="PDF 原稿路径")
    ap.add_argument("spec", nargs="?", help="spec.json（含 clauses[]）")
    ap.add_argument("--out", help="输出 PDF 路径或目录")
    ap.add_argument("--reviewer", default="LAWYER")
    ap.add_argument("--round", default="1")
    ap.add_argument("--ts", default=None)
    ap.add_argument("--self-test", action="store_true")
    a = ap.parse_args()

    if a.self_test:
        return _self_test()
    if not a.pdf or not a.spec:
        ap.error("需给 <pdf原稿> <spec.json>，或用 --self-test")

    if not is_pdf(a.pdf):
        print("[pdf-annotate] 输入非 PDF：%s —— 上层应降级为类型 5 红线标记修订版。"
              % a.pdf, file=sys.stderr)
        return EXIT_NOT_PDF
    try:
        spec = json.load(open(a.spec, encoding="utf-8"))
    except Exception as e:
        print("[pdf-annotate] 无法读取 spec.json：%s" % e, file=sys.stderr)
        return 2

    out = a.out
    if out and os.path.isdir(out):
        ts = a.ts or datetime.datetime.now().strftime("%Y%m%d-%H%M")
        base = os.path.splitext(os.path.basename(a.pdf))[0]
        out = os.path.join(out, "%s_PDF原稿批注版_%s_r%s_%s.pdf"
                           % (base, a.reviewer, a.round, ts))
    if not out:
        out = os.path.splitext(a.pdf)[0] + "_PDF原稿批注版.pdf"

    stat = annotate(a.pdf, spec, out, reviewer=a.reviewer, round_no=a.round)
    ok, detail = verify_text_unchanged(a.pdf, out)
    print("[pdf-annotate] 出件：%s" % out)
    print("[pdf-annotate] 定位 %d/%d（未命中 %d）：删除线 %d、高亮 %d、批注 %d 条；正文%s"
          % (stat["hit"], stat["clauses"], stat["miss"],
             stat["strikeout"], stat["highlight"], stat["comments"], detail))
    if stat["miss_headings"]:
        print("[pdf-annotate] 未命中条款：%s" % "、".join(stat["miss_headings"][:8]))
    if not ok:
        print("[pdf-annotate] 警告：正文一致性校验未通过（%s）" % detail, file=sys.stderr)
        return 5
    return 0


if __name__ == "__main__":
    sys.exit(main())
