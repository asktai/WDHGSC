#!/usr/bin/env python3
# -*- coding: utf-8 -*-
# net-tier: E3  门禁自检类：文件内出现网络关键字，但自身不发起联网
"""文档合规审查助手AI合同 · 冒烟测试工具库（smoke_lib）

2026-12-15 架构重构·C：把 smoke-test.py 的**纯工具函数**（不依赖冒烟运行状态）抽到这里，
smoke-test.py 由 5889 行降到 ~5750 行，主体只保留「段」与「调度」。

为什么只抽这些而不拆「段」：冒烟 57 段共享同一局部作用域（913 个局部变量、
1355 对 write→read 交叉），按段拆成函数只会把共享状态变成满地 global，
增/删/改反而更难。故 smoke 保持单文件 + 分节注释；工具抽出来共享。
"""
import sys as _sys

_sys.dont_write_bytecode = True   # 被 import 也不在技能目录留 __pycache__

try:
    _sys.stdout.reconfigure(encoding="utf-8", errors="replace")
    _sys.stderr.reconfigure(encoding="utf-8", errors="replace")
except Exception:
    pass

import os
import sys
import subprocess


HERE = os.path.dirname(os.path.abspath(__file__))


CHK_MODS = ("chk_rules", "chk_review", "chk_law", "chk_draft", "chk_docs",
            "chk_engine", "chk_config", "chk_shared")


def _swap_gate_env(new_root=None, new_here=None):
    """2026-12-15 拆包：把 ROOT/HERE 的临时重定向同步到**全部** chk_* 模块。

    拆包后判据活在各自模块里（各持一份 ROOT/HERE）；只改 check.py（薄入口）对象
    不会生效。本函数记下旧值、改全部模块，返回 restore() 供 finally 还原。
    """
    mods = [sys.modules.get(n) for n in CHK_MODS]
    mods = [m for m in mods if m is not None and hasattr(m, "ROOT")]
    saved = [(m, m.ROOT, getattr(m, "HERE", None)) for m in mods]

    def _apply(root, here):
        for m in mods:
            if root is not None:
                m.ROOT = root
            if here is not None:
                m.HERE = here

    _apply(new_root, new_here)

    def restore():
        for m, r, h in saved:
            m.ROOT = r
            if h is not None:
                m.HERE = h
    return restore


def _gate_src(root=None):
    """2026-12-15 拆包：读门禁本体全文 = check.py（入口）+ 全部 chk_*.py（域实现）。
    给「某某守卫已注册 / 门禁已接线」这类读源码文本的断言用。"""
    _base = root or HERE
    _t = ""
    for _f in ["check.py"] + sorted(x for x in os.listdir(_base) if x.startswith("chk_") and x.endswith(".py")):
        _p = os.path.join(_base, _f)
        if os.path.exists(_p):
            _t += "\n" + open(_p, encoding="utf-8").read()
    return _t


def _read_skill_full(skill_path):
    """读「精简入口 SKILL.md ＋ 完整规范 references/full-spec.md」合并体。

    2026-12-04 入口瘦身：原 SKILL.md（262KB）拆成 ~59KB 精简入口 ＋
    逐字保留的 references/full-spec.md。冒烟里有大量断言是「某口径句在某章节」
    （1.6 禁令、二十六节快审、红字口径…），这些句子已搬到完整规范里。
    若只读入口，会「查无此文」→ 30 项假红；正确读法是合并体，与 check.py
    的 _read_skill() 完全对称。完整规范不存在时（老形态副本）退回只读入口。
    """
    parts = []
    try:
        with open(skill_path, encoding="utf-8") as f:
            parts.append(f.read())
    except OSError:
        pass
    ref_dir = os.path.join(os.path.dirname(skill_path), "references")
    spec = _read_full_spec(ref_dir)
    if spec:
        parts.append(spec)
    return "\n".join(parts)


def _read_full_spec(ref_dir):
    """读完整规范全文：2026-12-15 架构重构·先B，拆成 references/spec-0*.md 七份分卷。

    优先拼回七份分卷（去掉每份头部说明，从第一个 "## " 起）；分卷不存在时
    退回旧单文件 references/full-spec.md（老形态副本）。"""
    import os as _os
    try:
        names = sorted(f for f in _os.listdir(ref_dir) if f.endswith(".md") and f.startswith("spec-0"))
    except OSError:
        names = []
    if names:
        buf = []
        for f in names:
            t = open(_os.path.join(ref_dir, f), encoding="utf-8").read()
            k = t.find("\n## ")
            buf.append(t[k + 1:] if k >= 0 else t)
        return "\n".join(buf)
    full = _os.path.join(ref_dir, "full-spec.md")
    if _os.path.exists(full):
        with open(full, encoding="utf-8") as f:
            return f.read()
    return ""


def _spec_files(ref_dir):
    """2026-12-15 架构重构·先B：完整规范拆为七份分卷，返回按序的 (文件名, 路径) 列表。
    分卷不存在时退回旧单文件 full-spec.md（老形态副本）。"""
    try:
        names = sorted(f for f in os.listdir(ref_dir) if f.endswith(".md") and f.startswith("spec-0"))
    except OSError:
        names = []
    if names:
        return [(f, os.path.join(ref_dir, f)) for f in names]
    old = os.path.join(ref_dir, "full-spec.md")
    return [("full-spec.md", old)] if os.path.exists(old) else []


def make_src_docx(path, text):
    """由纯文本（SAMPLE）生成一个 .docx 原稿，每行一段，供 --source-docx 联调原稿级修订。

    选用 SAMPLE 是因为 spec 里各条款的 original 文本本就是 SAMPLE 的子串，
    能稳定落到原稿段落、产出真正的 Word 原生修订（w:ins/w:del），而非降级。
    """
    import docx as _dx
    d = _dx.Document()
    for line in text.splitlines():
        line = line.strip()
        if not line:
            continue
        if line.startswith("#"):
            line = line.lstrip("#").strip()
        d.add_paragraph(line)
    d.save(path)
    return path


def run(cmd, timeout=600):
    # errors="replace"（**不是 ignore**）：被 spawn 的脚本都已自钉 stdout 为 UTF-8，正常不会有
    # 非法字节；万一真有（子脚本崩在写一半、第三方工具吐 GBK），**ignore 会把字符静默吞掉**，
    # 断言表现为"匹配不上"，而输出里连替换符都没有，`_garbled_hint` 之类的编码诊断也就无从触发
    # ——正好落回 §13.5.9 说的"报错指错方向"（会被当成判据被删／脚本崩了）。replace 让字节显形。
    return subprocess.run(cmd, capture_output=True, text=True, encoding="utf-8",
                          errors="replace", timeout=timeout)


def head_lines(text, budget=200, max_lines=3):
    """按「整行」截断子进程输出，用来做检查项详情。

    为什么不直接 text[:90]：冒烟日志是给人看的证据，按字符硬切会把一行从中间
    切断（实例侧路径比开发侧长，同一个检查项在两侧切出来的残句还不一样，看日志
    的人会误以为字段值本身就是残缺的）。这里改为整行取舍：放得下的行完整保留，
    放不下就停下并标省略号——宁可少一行，不出残句。
    """
    out = []
    for line in (text or "").splitlines():
        line = line.rstrip()
        if not line:
            continue
        if len(out) >= max_lines or sum(len(x) for x in out) + len(line) > budget:
            out.append("…")
            break
        out.append(line)
    return " / ".join(out)


def tail_line(text, budget=90):
    """取最后一条非空行做详情（用于「最后一行才是结论」的输出）。整行不动，超长才切头。"""
    lines = [l.rstrip() for l in (text or "").splitlines() if l.strip()]
    if not lines:
        return ""
    last = lines[-1]
    return last if len(last) <= budget else "…" + last[-(budget - 1):]

