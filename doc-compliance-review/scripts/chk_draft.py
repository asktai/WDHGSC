# -*- coding: utf-8 -*-
# 2026-12-15 架构重构·C：check.py 按域拆包 — draft 域判据
# 函数体原样搬自 scripts/check.py（拆分前），仅改变存放位置。
import chk_shared as _S
for _k, _v in list(vars(_S).items()):
    if not _k.startswith('__') and _k not in globals():
        globals()[_k] = _v
del _k, _v

def check_template_library():
    """模板库三真源咬合（v3.34.0）：目录／清单／指纹基线，缺一即报。

    为什么单设一条：此前 `tpl-engine.py` 的 manifest_md() 注释写着「check.py 会比对
    两者是否一致」，实际 check.py 里**根本没有**这条判据；template-guide.md 又承诺
    「改了模板没换版本号，脚本会拦下」，而 parse_meta_line 只校验 X.Y.Z 格式。
    两句都是「注释／文档说了、代码没做」。本守卫把两句兑现成机械判据：
      · 清单与实扫不一致 → 报出双方读数；
      · 正文改了但版本号没换（或版本换了正文没动）→ 报错；
      · 库目录不存在／没有 .tpl.md／基线缺失 → 一律 err，不静默跳过（12.5.4.2）。
    「有守卫」本身也要验：smoke-test.py 配反向注入，改坏清单或正文须当场报红。
    """
    td = os.path.join(ROOT, "templates")
    if not os.path.isdir(td):
        err("模板库目录缺失：templates/（随包内置示范模板＋清单＋指纹基线）")
        return
    tpls = [f for f in sorted(os.listdir(td)) if f.endswith(".tpl.md")]
    if not tpls:
        err("模板库 templates/ 内没有任何 .tpl.md 模板——库为空，清单与基线无从生效")
        return
    # 打包白名单：库不在 FULL_DIRS 里，则包里根本没有库，门禁却在开发源上判绿＝假绿
    pack = os.path.join(HERE, "pack.py")
    if os.path.exists(pack):
        pk = _read(pack)
        if not re.search(r"(?m)^TPL_DIR\s*=\s*[\"']templates[\"']", pk) or \
           "TPL_DIR" not in re.search(r"(?m)^FULL_DIRS\s*=.*$", pk).group(0):
            err("模板库 templates/ 未登记进 pack.py 的 FULL_DIRS——包内会缺库，"
                "本地门禁判绿属假绿")
    try:
        import importlib.util as _ilu
        spec = _ilu.spec_from_file_location("_ck_tpl_lib", os.path.join(HERE, "tpl-engine.py"))
        m = _ilu.module_from_spec(spec)
        spec.loader.exec_module(m)
    except Exception as e:
        err("模板库守卫无法加载 tpl-engine.py：%s" % e)
        return
    problems = m.verify_manifest(td) + m.verify_baseline(td)
    if problems:
        err("模板库三真源不一致（%d 项）：%s" % (len(problems), "；".join(problems[:4])))
    else:
        info("模板库：%d 份模板，清单与指纹基线均与实扫一致" % len(tpls))


def check_tpl_engine():
    """模板引擎自洽：引擎在、能加载、正例过、负例拦得住。

    为什么要在 check 里跑一遍：模板引擎是「出件前的硬闸」，闸门坏了不会报错、
    只会**静默放行**——带病模板照出，使用者拿去签合同。所以每次改动都实跑一次
    正负例，确认闸门仍然通电。
    """
    p = os.path.join(ROOT, "scripts", "tpl-engine.py")
    if not os.path.exists(p):
        err("模板引擎缺失：scripts/tpl-engine.py")
        return
    try:
        import importlib.util as _ilu
        s = _ilu.spec_from_file_location("_ck_tpl", p)
        m = _ilu.module_from_spec(s)
        s.loader.exec_module(m)
    except Exception as e:
        err("模板引擎无法加载（语法错误或依赖越界）：%s" % e)
        return

    base = {
        "name": "T",
        "template": {
            "name": "T（模板）",
            "body": ("<!-- tpl: T | ver: 1.0.0 | date: 2026-01-01 | 变更: 初版 -->\n"
                     "甲方：{{甲方全称}}\n{{#有担保}}\n担保条款。\n{{/有担保}}\n"
                     "{{^有担保}}\n无担保。\n{{/有担保}}"),
            "placeholders": [{"name": "{{甲方全称}}", "meaning": "x", "required": True}],
            "values": {"甲方全称": "某公司"},
            "switches": {"有担保": True},
        },
    }
    # 正例：应零错误
    r = m.check(base, {"有担保": True}, filling=True)
    if r["errors"]:
        err("模板引擎正例被判错（不该拦的拦了）：%s" % "；".join(r["errors"]))
    # 负例四条：载不载得住
    import copy as _copy
    cases = [
        ("必填未填", lambda d: d["template"].update(values={}), "必填占位符未填实"),
        ("说明表漏登记", lambda d: d["template"].update(
            body="<!-- tpl: T | ver: 1.0.0 | date: 2026-01-01 | 变更: x -->\n{{未登记项}}"), "没登记"),
        ("条件段未闭合", lambda d: d["template"].update(
            body="<!-- tpl: T | ver: 1.0.0 | date: 2026-01-01 | 变更: x -->\n{{#有担保}}\n正文"), "未闭合"),
        ("无版本留痕", lambda d: d["template"].update(
            body="甲方：{{甲方全称}}", meta={}), "版本留痕"),
    ]
    for label, mut, kw in cases:
        d = _copy.deepcopy(base)
        mut(d)
        rr = m.check(d, {}, filling=True)
        if not any(kw in e for e in rr["errors"]):
            err("模板引擎对「%s」没拦住（负例未命中「%s」）：%s"
                % (label, kw, "；".join(rr["errors"]) or "无错误"))
    info("模板引擎：正例通过、4 类负例全部拦下（占位符必填／漏登记／条件段未闭合／无版本留痕）")

