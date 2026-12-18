# -*- coding: utf-8 -*-
# 2026-12-15 架构重构·C：check.py 按域拆包 — rules 域判据
# 函数体原样搬自 scripts/check.py（拆分前），仅改变存放位置。
import chk_shared as _S
for _k, _v in list(vars(_S).items()):
    if not _k.startswith('__') and _k not in globals():
        globals()[_k] = _v
del _k, _v

def _load_forbidden():
    """从外部文件加载"企业专属词"表。

    设计要点：**词表不进脚本源码、不进发布包**——避免检查器自身泄露企业名
    （检查器若把企业名写死，"去企业化"检查本身就制造了泄露）。
    路径：`private/deidentify-words.txt`（每行一个词，`#` 开头为注释）；
    该目录默认被 `pack.py` 排除，故不会随发布包外流。文件不存在时返回空表（跳过该项检查）。
    """
    p = os.path.join(ROOT, "private", "deidentify-words.txt")
    if not os.path.exists(p):
        return []
    words = []
    for line in _read(p).splitlines():
        s = line.strip()
        if s and not s.startswith("#"):
            words.append(s)
    return words


def _is_distribution():
    """本副本是否**分发包**（`pack.py` 出包时在 version.json 写入 `_分发副本: true`）。

    分发包与开发源在「沿革」这件事上判据正好相反：分发包里**没有** history、**没有**
    VERSION.md（历史不给看）；开发源里**必须有**这两样（否则版本链校验全成空转）。
    只看包内自带标记，不靠 `.git`／`_发布包` 之类的路径特征——那些在别人机器上不成立。
    """
    try:
        with open(os.path.join(ROOT, "version.json"), encoding="utf-8") as f:
            d = json.load(f)
    except Exception:
        return False
    return isinstance(d, dict) and d.get("_分发副本") is True


def check_required_files():
    dist = _is_distribution()
    for f in REQUIRED_FILES:
        if f == "VERSION.md" and dist:
            continue          # 分发包按设计不带版本沿革（v3.26.2）
        if not os.path.exists(os.path.join(ROOT, f)):
            err("缺少文件: %s" % f)
    # 反向：分发包里**不得**出现 VERSION.md——130 行历史版本表，正是「历史不给看」
    # 要挡的那一份。只裁 JSON 的 history 不够，文档侧也得挡（两处同一口径）。
    if dist and os.path.exists(os.path.join(ROOT, "VERSION.md")):
        err("分发包内出现 VERSION.md（版本沿革）——沿革不随技能分发，对外只提供最新一版信息；"
            "出包漏排或手工塞入")


def _industry_slugs():
    """行业库 slug 列表。

    **扁平化结构（V3.3.0 起）**：行业库为 `industries/<slug>-rules.md` 与
    `industries/<slug>-meta.md` 两个平铺文件，不再有 `industries/<slug>/` 子目录
    ——平台解析技能包时只接受「根目录/二级目录/文件」两级，三级目录直接拒绝。
    """
    ind = os.path.join(ROOT, "industries")
    if not os.path.isdir(ind):
        return []
    out = []
    for f in sorted(os.listdir(ind)):
        m = re.match(r"^([A-Za-z0-9_]+)-rules\.md$", f)
        if m and m.group(1) != "_template":
            out.append(m.group(1))
    return out


def check_industries():
    ind = os.path.join(ROOT, "industries")
    if not os.path.isdir(ind):
        warn("未发现 industries/ 行业库目录")
        return
    # 平台硬约束：包内至多两级目录，三级（如 industries/<slug>/rules.md）会被拒收
    stray = [d for d in sorted(os.listdir(ind)) if os.path.isdir(os.path.join(ind, d))]
    if stray:
        err("industries/ 下仍有子目录（包内须「根/二级目录/文件」，三级会致平台解析失败）：%s"
            % ", ".join(stray))
    pkgs = _industry_slugs()
    for slug in pkgs:
        for rf in ("%s-meta.md" % slug, "%s-rules.md" % slug):
            if not os.path.exists(os.path.join(ind, rf)):
                err("[%s] 缺少 %s" % (slug, rf))
        meta = os.path.join(ind, "%s-meta.md" % slug)
        if os.path.exists(meta):
            txt = _read(meta)
            for k in INDUSTRY_KEYS:
                if not re.search(r"(?m)^\s*%s\s*:" % k, txt):
                    err("[%s] meta 缺少字段: %s" % (slug, k))
    info("行业包数: %d（%s）" % (len(pkgs), ", ".join(pkgs) if pkgs else "无"))


def check_assets():
    """头标资源：文档中引用的 assets/ 文件必须真实存在。

    动机：`assets/` 是「发布用头标」，README/SKILL 顶部直接引用它；
    一旦资源缺失（漏打包、改名、删图），发布包里就是一张裂图——
    而 .md 渲染不会报错，肉眼也未必在打包环节发现，故在此机器校验。
    """
    adir = os.path.join(ROOT, "assets")
    refs = {}
    for fn in ("SKILL.md", "README.md", "安装使用教程.md", "LICENSE.md", "VERSION.md",
               os.path.join("scripts", "TONE.md"), "文档合规审查助手AI合同提示词版.md", "SECURITY.md"):
        p = os.path.join(ROOT, fn)
        if not os.path.exists(p):
            continue
        for m in ASSET_REF_RE.finditer(_read_doc(p, fn)):
            refs.setdefault(m.group(1), []).append(fn)
    missing = [a for a in refs if not os.path.exists(os.path.join(ROOT, a.replace("/", os.sep)))]
    for a in missing:
        err("文档引用了不存在的资源 %s（引用自 %s）" % (a, ", ".join(refs[a])))
    if refs and not missing:
        info("头标: 文档引用 %d 个 assets 资源，均存在" % len(refs))
    elif not refs:
        info("头标: 文档未引用 assets/ 资源")
    if os.path.isdir(adir):
        n = len([f for f in os.listdir(adir) if os.path.isfile(os.path.join(adir, f))])
        info("assets/: %d 个文件" % n)
    else:
        warn("未发现 assets/ 目录（发布用头标缺失）")


def check_deenterprise():
    """去企业化：.md 文件中不得残留企业专属词（样例/归档/发布包除外）。

    词表来自 `private/deidentify-words.txt`（外部文件，默认不随包分发）。
    未配置词表时跳过本项检查——这是正常状态，不视为缺陷。
    """
    words = _load_forbidden()
    if not words:
        info("去企业化: 未配置专属词表（private/deidentify-words.txt 缺失或为空），已跳过")
        return
    hits = 0
    for p in _walk(ROOT, exts=(".md",)):
        rel = os.path.relpath(p, ROOT)
        if re.search(r"[\\/](samples|_归档|_分发包|测试合同)[\\/]", rel) or rel.startswith("_归档"):
            continue
        txt = _read(p)
        for w in words:
            if w in txt:
                err("发现企业专属词 %r 于 %s（词表：private/deidentify-words.txt）" % (w, rel))
                hits += 1
    if not hits:
        info("去企业化: 未发现企业专属词（词表 %d 条）" % len(words))


def check_rule_ids():
    core = os.path.join(ROOT, "core", "01-general-risk-rules.md")
    if not os.path.exists(core):
        return
    ids = CORE_ID_RE.findall(_read(core))
    dup = sorted({i for i in ids if ids.count(i) > 1})
    if dup:
        warn("core 规则ID重复: %s" % ",".join(dup))
    info("core 规则数: %d" % len(ids))
    ind = os.path.join(ROOT, "industries")
    if os.path.isdir(ind):
        total = 0
        for slug in _industry_slugs():
            rf = os.path.join(ind, "%s-rules.md" % slug)
            if os.path.exists(rf):
                n = len(re.findall(r"[A-Z]{2}-\d+", _read(rf)))
                total += n
        if total:
            info("行业规则条目: %d" % total)


def check_id_group_whitelist():
    """规则ID组字母白名单：(1)三脚本彼此一致 (2)覆盖 core/01 实际用到的全部组。
    背景：新增规则组（如 V3.8.0 的 K 组、既有但漏管的 A/B/X 组）若某脚本漏改，
    会导致规则计数与基线条账静默缺项。此处常驻校验，堵住该漂移面。"""
    scripts = ["check.py", "rule-baseline.py", "sample-baseline.py"]
    found = {}
    for s in scripts:
        p = os.path.join(ROOT, "scripts", s)
        if s == "check.py":
            # 2026-12-15 拆包：CORE_ID_GROUPS 常量已搬进 chk_shared.py，
            # 判据读「check.py 的文本」，现改为读 chk_shared.py 的文本（同一份真源）。
            _sh = os.path.join(ROOT, "scripts", "chk_shared.py")
            if os.path.exists(_sh):
                p = _sh
        if not os.path.exists(p):
            continue
        m = re.search(r'^CORE_ID_GROUPS\s*=\s*"([A-Z]+)"', _read(p), re.M)
        if not m:
            err("%s 未定义 CORE_ID_GROUPS（三脚本须统一同一口径）" % s)
            continue
        found[s] = "".join(sorted(m.group(1)))
    if not found:
        return
    if len(set(found.values())) > 1:
        for s in sorted(found):
            err("规则ID组字母白名单不一致：%s = %s" % (s, found[s]))
        return
    wl = set(next(iter(found.values())))
    core = os.path.join(ROOT, "core", "01-general-risk-rules.md")
    if not os.path.exists(core):
        return
    real = set(re.findall(r"\|\s*([A-Z])\d+\s*\|", _read(core)))
    if real - wl:
        err("core/01 使用了白名单外的组字母：%s（须补进 CORE_ID_GROUPS）"
            % ",".join(sorted(real - wl)))
    elif wl - real:
        info("规则ID组字母白名单：三脚本一致（%d 组），预留未用组 %s"
             % (len(wl), ",".join(sorted(wl - real))))
    else:
        info("规则ID组字母白名单：三脚本一致，%d 组覆盖完整" % len(wl))


def check_ai_tells_rules():
    """去AI味规则库咬合（v3.32.0）：core/ai-tells.json（机器真源）↔ core/03-ai-tells.md（人读版）。

    两份文件各写一遍必然分家（铁律 §13同型风险），故四条断言：
      ① json 可解析、规则组 ID ⊆ {A,B,C,D,E,X}、severity ∈ {high,mid,low}、正则全部可编译；
      ② md 的「规则组数／条数」与 json 实算一致（md 写死数字须与真源同步）;
      ③ md 六个组标题（### A · …）与 json 组 ID/名称咬合；
      ④ json 里的规则条数与「条数：N 条」声明一致。
    另与 scripts/ai-tells.py 的白名单常量咬合（引擎端 load_rules 的 ID 集须一致）。
    """
    jp = os.path.join(ROOT, "core", "ai-tells.json")
    mp = os.path.join(ROOT, "core", "03-ai-tells.md")
    if not (os.path.exists(jp) and os.path.exists(mp)):
        err("去AI味规则库：core/ai-tells.json 与 core/03-ai-tells.md 须同时存在（机器真源＋人读版）")
        return
    try:
        d = json.loads(_read(jp))
        groups = d.get("groups") or []
        n_rules = sum(len(g.get("patterns", [])) for g in groups)
        for g in groups:
            if g.get("id") not in ("A", "B", "C", "D", "E", "X"):
                err("去AI味规则库：组 ID %r 越界（白名单 A/B/C/D/E/X）" % g.get("id"))
            if g.get("severity") not in ("high", "mid", "low"):
                err("去AI味规则库：组 %s severity 非法" % g.get("id"))
            for pat in g.get("patterns", []):
                try:
                    re.compile(pat["pattern"])
                except re.error as e:
                    err("去AI味规则库：组 %s 正则编译失败 %r（%s）" % (g.get("id"), pat["pattern"], e))
    except Exception as e:  # noqa: BLE001
        err("去AI味规则库：ai-tells.json 解析失败（%s）" % e)
        return
    mdsrc = _read(mp)
    m = re.search(r"规则组数[：:]\s*(\d+)\s*组\s*[／/]\s*\*\*?规则条数\*?\*?[：:]\s*(\d+)\s*条", mdsrc)
    if not m:
        err("去AI味规则库：03-ai-tells.md 缺「规则组数：N 组／规则条数：N 条」声明（守卫无从咬合）")
    else:
        if int(m.group(1)) != len(groups):
            err("去AI味规则库：md 写 %s 组，json 实算 %d 组" % (m.group(1), len(groups)))
        if int(m.group(2)) != n_rules:
            err("去AI味规则库：md 写 %s 条，json 实算 %d 条" % (m.group(2), n_rules))
    # 组标题咬合：md 的 "### A · 空洞套话" 与 json 的 (id, name)
    md_heads = dict(re.findall(r"^###\s*([A-Z])\s*·\s*(\S+)", mdsrc, re.M))
    for g in groups:
        if md_heads.get(g["id"]) not in (None, g.get("name")):
            err("去AI味规则库：md 组标题 %s·%s 与 json 组名 %s 不一致"
                % (g["id"], md_heads.get(g["id"]), g.get("name")))
    # 引擎端咬合：ai-tells.py 的 load_rules 白名单
    ep = os.path.join(HERE, "ai-tells.py")
    if os.path.exists(ep):
        esrc = _read(ep)
        m3 = re.search(r'not in \("A", "B", "C", "D", "E", "X"\)', esrc)
        if not m3:
            err("去AI味规则库：ai-tells.py 的组 ID 白名单与守卫口径不一致（须同为 A/B/C/D/E/X）")
    if not ERRS or not any("去AI味规则库" in x for x in ERRS):
        info("去AI味规则库：%d 组 %d 条，json↔md↔引擎三方咬合通过" % (len(groups), n_rules))


def check_rule_baseline():
    """规则库回归基线：与 core/_rules-baseline.json 比对（检出规则增删改与评级变化）。"""
    p = os.path.join(ROOT, "core", "_rules-baseline.json")
    if not os.path.exists(p):
        info("规则基线：未生成（python scripts/rule-baseline.py --update 建立）")
        return
    try:
        import importlib.util
        spec = importlib.util.spec_from_file_location("_rule_baseline",
                                                      os.path.join(HERE, "rule-baseline.py"))
        m = importlib.util.module_from_spec(spec)
        spec.loader.exec_module(m)
        meta = json.loads(_read(p))
        # 三层都要传：规则条目 / 行业库文件 / 生效日与最近修订元数据
        d = m.diff((meta.get("rules") or {}, meta.get("files") or {}, meta.get("meta") or {}),
                   m.collect())
        n = sum(len(v) for v in d.values())
        if n:
            warn("规则基线与当前规则库有 %d 处差异（须人工确认是否预期内）："
                 "python scripts/rule-baseline.py" % n)
        else:
            info("规则基线一致（通用库 %d 条）" % meta.get("total", 0))
    except Exception as e:
        warn("规则基线比对失败：%s" % e)


def check_clean_full():
    """清洁版完整性（本次修缺）：清洁版是「完整合同」，不是「改动条款清单」。

    真出过事：spec 只登记改动条款时，清洁版只输出这几条、未改条款整段消失——
    交付件表面像完整合同，对方一比对就发现条款编号断了。
    本项查四处：①内容层有唯一补全真源；②docx 与 md 两端都走它；③出件前有硬阻断；
    ④旧「逐条渲染 clauses」写法不得回潮。
    """
    base = ROOT
    scripts = os.path.join(base, "scripts")

    def _read(n):
        p = os.path.join(scripts, n)
        return open(p, encoding="utf-8").read() if os.path.exists(p) else ""

    ir, mk, fe = _read("doc-ir.py"), _read("make-docx.py"), _read("format-engine.py")
    bad = 0

    if "def clean_full_text(" not in ir:
        err("doc-ir.py 缺 clean_full_text()——补全真源不在，两端会各自退回「只列 clauses」"); bad += 1
    else:
        _cf = ir.split("def clean_full_text(", 1)[1].split("\ndef ", 1)[0]
        if 'spec.get("original_text")' not in _cf:
            err("clean_full_text() 未校验 original_text 全文——只有 clauses 时仍会拼出残缺件"); bad += 1
        if "clean_full" not in _cf:
            err("clean_full_text() 缺起草场景声明口（clean_full）——新写合同会一并被阻断"); bad += 1

    _dc = mk.split("def doc_clean(", 1)[1].split("\ndef ", 1)[0] if "def doc_clean(" in mk else ""
    if "clean_full_text(spec)" not in _dc:
        err("make-docx.py 的 doc_clean() 未走 clean_full_text()——清洁版会退回只列改动条款"); bad += 1
    if "add_clause_title(doc, c.get(" in _dc:
        err("doc_clean() 回潮为逐条渲染 clauses——未改条款会再次丢失"); bad += 1

    if "def md_clean(" in fe:
        _mc = fe.split("def md_clean(", 1)[1].split("\ndef ", 1)[0]
        if "clean_full_text(spec)" not in _mc:
            err("format-engine.py 的 md_clean() 未走 clean_full_text()——md/html 清洁版缺未改条款"); bad += 1
    else:
        err("format-engine.py 缺 md_clean()"); bad += 1

    # Excel 端（本次补）：清洁版 xlsx 旧实现指 xl_clause_table——只列改动条款，
    # 且把「原文」与「评级」一并交给对方，与零痕迹定位相反，两重错。
    if "def xl_clean(" in fe:
        _xc = fe.split("def xl_clean(", 1)[1].split("\ndef ", 1)[0]
        if "clean_full_text(spec)" not in _xc:
            err("format-engine.py 的 xl_clean() 未走 clean_full_text()——Excel 清洁版会退回只列改动条款"); bad += 1
    else:
        err("format-engine.py 缺 xl_clean()——Excel 清洁版没有完整合同出口"); bad += 1
    _eg = fe.split("EXCEL_GEN = {", 1)[1].split("\n}", 1)[0] if "EXCEL_GEN = {" in fe else ""
    if re.search(r'"clean"\s*:\s*xl_clause_table', _eg):
        err("EXCEL_GEN 的 clean 回潮为 xl_clause_table（改动条款清单）——"
            "Excel 清洁版会丢失未改条款，并把原文与评级交给对方"); bad += 1
    if 'if t == "clean":' not in mk or "_xerr" not in mk:
        err("make-docx.py 的 Excel 分支未对清洁版解包 (wb, err)——"
            "拒绝出件的原因会被误报成「未装 openpyxl」而静默跳过"); bad += 1

    if "清洁版完整性闸" not in mk or 'if "clean" in types:' not in mk:
        err("make-docx.py 缺出件前「清洁版完整性闸」——只登记改动条款的 spec 会静默出残缺件"); bad += 1

    if not bad:
        info("清洁版完整性：补全真源唯一、docx/md/excel 三端同源、残缺 spec 硬阻断")


def check_rule_metadata():
    """《生效日／最近修订》元数据：核心库与每个行业包都要有，且不得缺项、不得晚于今天。

    只查"有没有、对不对格式"，**内容变了没更新「最近修订」**由 `rule-baseline.py` 的 stale 判据
    负责（已挂 `check_rule_baseline()`），此处不重复比对。
    """
    import datetime
    today = datetime.date.today().isoformat()
    bad, ok = [], 0
    # 核心库：头部须有 版本 / 生效日 / 最近修订（沿革表已移除，修订史随项目维护、不随包）
    for name in ("01-general-risk-rules.md", "02-legal-verification-checklist.md"):
        p = os.path.join(ROOT, "core", name)
        if not os.path.exists(p):
            continue
        head = "\n".join(_read(p).splitlines()[:40])
        lack = []
        if not re.search(r"生效日\s*\**\s*\d{4}-\d{2}-\d{2}", head):
            lack.append("生效日")
        if not re.search(r"最近修订\s*\**\s*\d{4}-\d{2}-\d{2}", head):
            lack.append("最近修订")
        # 01 声明的「规则数」须与实际扫描一致（历史教训：写 140 而实为 159，
        # 因 A/B/X 组长期漏出正则白名单且无人校验，对外口径一路失真）
        if name == "01-general-risk-rules.md":
            _src = _read(p)
            real = len(CORE_ID_RE.findall(_src))
            mn = re.search(r"规则数\s*\**\s*(\d+)\s*\**", head)
            if not mn:
                lack.append("规则数")
            elif int(mn.group(1)) != real:
                lack.append("规则数写%s实为%d" % (mn.group(1), real))
            # 紧邻下一行的「计数口径：159 条 ＝ 21 个组全覆盖（A3·B11·…）」是同一事实的
            # **第二处声明**。只查头部那一处不够：改总数忘改明细、或改明细忘改总数，
            # 都会让「明细加总 ≠ 总数」静默漂——而两处各自的数看着都对（12.2 两处写必漂）。
            # 判据四层，任一层不等即报：明细加总＝声明总数、声明总数＝实扫条数、
            # 声明组数＝明细项数、每组数＝实扫该组条数。四层都查才抓得住「总数对、分组错」。
            _grp = re.search(r"计数口径[^\n]*?(\d+)\s*条[^\n]*?[（(]([A-Z]\d+[^）)]*)[）)]", _src)
            if not _grp:
                lack.append("计数口径")
            else:
                _total = int(_grp.group(1))
                _pairs = re.findall(r"([A-Z])(\d+)", _grp.group(2))
                _sum = sum(int(n) for _, n in _pairs)
                _ng = re.search(r"计数口径[^\n]*?(\d+)\s*个组", _src)
                if not _pairs:
                    lack.append("计数口径明细")
                else:
                    if _sum != _total:
                        lack.append("计数口径明细加总%d≠总数%d" % (_sum, _total))
                    if _total != real:
                        lack.append("计数口径%d≠实扫%d" % (_total, real))
                    if _ng and int(_ng.group(1)) != len(_pairs):
                        lack.append("计数口径称%d组实列%d组" % (int(_ng.group(1)), len(_pairs)))
                    for _g, _n in _pairs:
                        _real_g = len(re.findall(r"\|\s*%s\d+\s*\|" % _g, _src))
                        if int(_n) != _real_g:
                            lack.append("组%s写%s实为%d" % (_g, _n, _real_g))
        for m in re.finditer(r"(?:生效日|最近修订)\s*\**\s*(\d{4}-\d{2}-\d{2})", head):
            if m.group(1) > today:
                lack.append("日期晚于今天(%s)" % m.group(1))
        if lack:
            bad.append("core/%s(缺:%s)" % (name, "／".join(lack)))
        else:
            ok += 1
    # 行业包 <slug>-meta.md：生效日 / 最近修订 / revision
    ind = os.path.join(ROOT, "industries")
    if os.path.isdir(ind):
        for slug in _industry_slugs():
            p = os.path.join(ind, "%s-meta.md" % slug)
            if not os.path.exists(p):
                continue
            t = _read(p)
            lack = []
            if not re.search(r"^effective_date:\s*\d{4}-\d{2}-\d{2}\s*$", t, re.M):
                lack.append("effective_date")
            if not re.search(r"^last_revised:\s*\d{4}-\d{2}-\d{2}\s*$", t, re.M):
                lack.append("last_revised")
            if not re.search(r"^\s*-\s*version:", t, re.M):
                lack.append("revision")
            for m in re.finditer(r"^(?:effective_date|last_revised):\s*(\d{4}-\d{2}-\d{2})\s*$",
                                 t, re.M):
                if m.group(1) > today:
                    lack.append("日期晚于今天(%s)" % m.group(1))
            if lack:
                bad.append("industries/%s-meta.md(缺:%s)" % (slug, "／".join(lack)))
            else:
                ok += 1
    if bad:
        err("规则元数据（生效日/最近修订/规则数）缺失或失准：%s" % "、".join(bad))
    else:
        info("规则元数据: %d 处齐全（生效日 / 最近修订 / 规则数）" % ok)
    # README 对外宣称的通用库条数，须与 core/01 同一口径
    rp = os.path.join(ROOT, "README.md")
    core01 = os.path.join(ROOT, "core", "01-general-risk-rules.md")
    if os.path.exists(rp) and os.path.exists(core01):
        real = len(CORE_ID_RE.findall(_read(core01)))
        hits = set(re.findall(r"通用库[^0-9]{0,24}?(\d{2,4})\s*\**\s*条", _read(rp)))
        if hits and str(real) not in hits:
            err("README 宣称通用库 %s 条，实际 %d 条（两处口径须一致）"
                % ("/".join(sorted(hits)), real))


def combo_check(risk, basis, concession, boundary="", user_quote=""):
    """SKILL.md 4.4「九格组合一致性校验」的可执行判据——**转调 `decision.grid_check`**。

    risk      : "高" / "中" / "低"（法务轴）
    basis     : "A1".."A5" / "内控明示" / "其他"（法律依据来源）
    concession: "红线" / "不可让·商业" / "有条件让" / "可让"（业务轴）
    boundary  : 三段式让步边界文本
    user_quote: 使用者原话（内控红线须原文引用）
    返回 None 表示组合合法；返回字符串说明违规原因。
    """
    try:
        return _decision_module().grid_check(risk, basis, concession, boundary, user_quote)
    except Exception as e:                       # 转调失败不许静默：判据失灵＝九格守卫形同虚设
        err("九格组合校验无法转调 decision.py：%s（判据库或判定器损坏）" % e)
        return None


def check_dual_axis():
    """双维度分级口径守卫：三色原样、让步独立、红线⊂不可让、签否只看红线。"""
    sk = _read_skill(os.path.join(ROOT, "SKILL.md"))
    # ① 正向：第四节标题与 4.1–4.7 齐备
    if "## 四、双维度分级" not in sk:
        err("SKILL.md 第四节不是双维度分级——三色风险轴与让步轴须分开")
    for sec in ("4.1 风险程度三档", "4.2 让步程度三档", "4.3 红线 ⊂ 不可让",
                "4.4 九格组合一致性校验", "4.5 签否只看红线项",
                "4.6 让步底线表", "4.7 与既有档位的接口"):
        if "### " + sec not in sk:
            err("第四节缺小节「%s」——双维度口径不完整" % sec)
    # ② 正向：关键判据齐备（只认真源 SKILL.md）
    for tok, why in (
        ("默认值是「有条件让」，不是「不可让」", "让步轴默认值写死，防止 AI 替业务拍板"),
        ("让步档为建议值，须业务确认", "判档权分离的固定声明（不新增开场清单提问项）"),
        ("退让路径优先", "红线三层判定链的第一层"),
        ("红线 = 不可让 ∩", "红线⊂不可让的判据式"),
        ("谁更可能先起诉", "「原告方所在地」假让步坑"),
        ("不许编法条", "「禁止仲裁」内控红线不许编法条坑"),
        ("原「高风险未解决不签署」同步作废", "签否规则改由红线项触发，旧规则须显式作废"),
        ("禁止出现「综合评定为中风险」", "两轴冲突并列不折中"),
        ("脚本侧零改动", "风险三色零改动、让步信息不塞意见表列"),
    ):
        if tok not in sk:
            err("第四节缺「%s」（%s）" % (tok, why))
    # ③ 反向：四档口径回潮即红
    for tok in ("## 四、风险分级：四档", "风险四档分级", "评级(⛔红线"):
        if tok in sk:
            err("发现四档口径回潮「%s」——红线不占星级、风险仍是三色三档" % tok)
    # ④ 组合校验函数自测（正反例，证明 9 格约束真的可执行）
    cases = [
        # (risk, basis, concession, boundary, user_quote, 期望合法?, 说明)
        ("高", "A1", "红线", "能退到哪→底线→破线后果：不签", "", True, "法定强制锁红线"),
        ("高", "A1", "不可让·商业", "升级决策", "", False, "法定强制不得降为商业不可让"),
        ("高", "A1", "有条件让", "可让至→底线→破线后果", "", False, "法定强制不得谈替代"),
        ("低", "内控明示", "红线", "破线：不签", "公司硬性禁止仲裁", True, "低风险内控红线须原话"),
        ("低", "其他", "红线", "破线：不签", "", False, "低风险无原话不得臆测红线"),
        ("高", "其他", "可让", "让 X 换 Y", "", True, "高风险可让但须有对价"),
        ("高", "其他", "可让", "适当让步", "", False, "高风险可让无对价"),
        ("中", "其他", "有条件让", "可让至 20%→底线→破线后果", "", True, "中风险有条件让（自由格）"),
        ("高", "A5", "红线", "破线：退出交易", "", True, "A5 格式条款锁红线"),
    ]
    bad = []
    for risk, basis, conc, bnd, quote, ok, why in cases:
        got = combo_check(risk, basis, conc, bnd, quote)
        if (got is None) != ok:
            bad.append("%s：期望%s，实得%s" % (why, "合法" if ok else "违规", got or "合法"))
    if bad:
        err("九格组合校验函数自测失败：%s" % "；".join(bad))
    else:
        info("双维度守卫：第四节七小节齐备、关键判据 9 条齐备、四档回潮 0 处；"
             "九格组合校验 %d 组正反例全部符合预期" % len(cases))

    # ⑤ 跨文件同步：提示词版／教程／README／docs 三件／输出样例不得落后于正文口径
    _sync = (
        ("文档合规审查助手AI合同提示词版.md",
         ("## 让步程度三档", "让步档 | 让步边界", "红线 ⊂ 不可让"),
         ("必争 → 应争 → 可让", "| 优先级 | 退让方案")),
        ("安装使用教程.md",
         ("双维度分级", "让步档(不可让/有条件让/可让)", "签否只看红线项"),
         ("优先级(必争/应争/可让)", "七要素")),
        ("README.md",
         ("风险三色分级（法务轴）× 让步三档（业务轴）",),
         ()),
        ("docs/文档合规审查助手_工作流程说明.md",
         ("双维度分级", "让步边界"),
         ("优先级（必争/应争/可让）", "七要素")),
        ("docs/文档合规审查助手_工作流程图.html",
         ("双维度分级", "让步边界三段式"),
         ("三色分级<small>", "七要素")),
        ("docs/文档合规审查助手_工作流程思维导图.html",
         ("双维度：风险三色", "意见八要素"),
         ("⑦ 三色分级", "意见七要素")),
        ("samples/输出成品样例-审查意见报告（格式演示）.md",
         ("让步档 | 让步边界", "签否建议", "红线 0 项"),
         ("| 优先级 | 退让方案", "必争 1 项、应争 2 项")),
    )
    for rel, need, forbid in _sync:
        fp = os.path.join(ROOT, rel)
        if not os.path.exists(fp):
            err("双维度同步：缺文件 %s" % rel)
            continue
        t = _read(fp)
        for tok in need:
            if tok not in t:
                err("双维度同步：%s 缺「%s」——与 SKILL.md 第四节口径不一致" % (rel, tok))
        for tok in forbid:
            if tok in t:
                err("双维度同步：%s 残留旧口径「%s」——退回必争/应争/可让或单一三色了" % (rel, tok))


def _collect_anchors(obj, path="", out=None):
    """递归取判据库里所有 `anchor` 字段（每条判据都要在 SKILL.md 里有出处）。"""
    if out is None:
        out = []
    if isinstance(obj, dict):
        _a = obj.get("anchor")
        if isinstance(_a, str) and _a.strip():        # 空串会 `"" in sk` 恒真 → 假绿
            out.append((path, _a))
        for k, v in obj.items():
            _collect_anchors(v, path + "/" + k, out)
    elif isinstance(obj, list):
        for i, v in enumerate(obj):
            _collect_anchors(v, "%s[%d]" % (path, i), out)
    return out


def check_decision_rules():
    """判据库守卫：JSON 合法、每条判据都能在 SKILL.md 找到出处、企业口径不越界、判定器自测过。

    为什么锚点比指纹管用：指纹只能报「变了」，锚点能报「哪一条判据在正文里找不到了」。
    判据库是机器真源，SKILL 第四节是人读表述——两者一旦漂移，模型读到的是旧话、
    脚本判的是新规，同一份合同在两个出口给出两个结论。故每个 anchor 必须逐字命中正文。
    """
    if not os.path.exists(DECISION_RULES):
        err("判据库缺失 core/04-decision-rules.json——判定真源不在，decision.py 无从加载")
        return
    try:
        rules = json.loads(_read(DECISION_RULES))
    except Exception as e:
        err("判据库不是合法 JSON：%s" % e)
        return
    for k in ("meta", "risk_levels", "concession_levels", "redline", "grid_constraints",
              "signoff", "baseline_tables", "report_trace"):
        if k not in rules:
            err("判据库缺字段 `%s`——结构不完整，判定会漏轴" % k)
    sk = _read_skill(os.path.join(ROOT, "SKILL.md"))

    # ① 锚点：每条判据都要在正文有出处（含报告留痕节）
    anchors = _collect_anchors(rules)
    miss = [(p, a) for p, a in anchors if a not in sk]
    for p, a in miss[:6]:
        err("判据库锚点在 SKILL.md 找不到出处：%s → 「%s」——判据库与正文已漂移" % (p, a[:50]))
    if len(miss) > 6:
        err("判据库另有 %d 条锚点失配（共 %d 条）" % (len(miss) - 6, len(miss)))

    # 计数：只校验「锚点在」挡不住「整条判据被删」——删掉 A1 后其余锚点仍全部命中，
    # 门禁照样绿。故每类判据的条数单列硬断言，删一条就红。
    _bt = rules.get("baseline_tables") or {}
    _expect = [
        ("风险档", len(rules["risk_levels"]), 3),
        ("让步档", len(rules["concession_levels"]), 3),
        ("A 类法定强制", len(rules["redline"]["a_list"]), 5),
        ("三层判定链", len(rules["redline"]["chain"]), 3),
        ("九格硬约束", len(rules["grid_constraints"]), 3),
        ("红线情形", len(_bt.get("redline_cases") or []), 7),
        ("商业不可让情形", len(_bt.get("commercial_cases") or []), 5),
        ("有条件让底线项", len(_bt.get("conditional_cases") or []), 10),
        ("可让筹码类", len(_bt.get("free_cases") or []), 6),
        ("陷阱", len(rules["pitfalls"]), 2),
        ("谈判地位接口", len(rules["stance_interfaces"]), 3),
    ]
    for _n, _got, _want in _expect:
        if _got != _want:
            err("判据库「%s」%d 条 ≠ 应有 %d 条——判据被删或被合并，报告口径会少一块"
                % (_n, _got, _want))

    # 档名字面：把「高风险」改成「重大风险」不会让整句 anchor 失配（锚的是释义句），
    # 但会让报告口径与判据库两张皮，故名称单独守。
    for _lv in rules["risk_levels"]:
        if _lv["name"] not in sk:
            err("判据库风险档名「%s」在 SKILL.md 里找不到——三色三档名称是全技能硬口径" % _lv["name"])
    for _lv in rules["concession_levels"]:
        if _lv["name"] not in sk:
            err("判据库让步档名「%s」在 SKILL.md 里找不到" % _lv["name"])
    for _a in rules["redline"]["a_list"]:
        if _a["id"] not in sk:
            err("判据库 A 码「%s」在 SKILL.md 里找不到——A1–A5 是红线的法定入口" % _a["id"])

    # 默认可让至：锚点锚的是整行原文，改 JSON 里的 floor_default 而正文不动时锚点仍命中，
    # 故把「默认可让至」本身也拿去正文比一遍。
    for _c in (_bt.get("conditional_cases") or []):
        _fd = _c.get("floor_default") or ""
        if _fd and _fd not in sk:
            err("判据库「%s」的默认可让至「%s」在 SKILL.md 4.6.3 表里找不到——"
                "默认值改了正文没改，两处会各说各话" % (_c.get("item", "?"), _fd))

    # ② 企业口径：样板必须在，且不得给企业开「改风险档」的口子
    if not os.path.exists(PROFILE_TPL):
        err("缺企业口径样板 private/_template-decision-profile.md——"
            "README 与 SKILL 都指向它，缺了使用者无从照着配")
    for p in (PROFILE_TPL, PROFILE_LIVE):
        if not os.path.exists(p):
            continue
        t = _read_doc(p, k)
        head = t.split("\n---", 1)[0]
        for f in PROFILE_FORBIDDEN_FIELDS:
            if re.search(r"(?m)^\s*%s\s*:" % re.escape(f), head):
                err("企业口径 %s 出现 `%s` 字段——风险档按法条与文本事实客观判，"
                    "**企业口径不得改写**（可改的只有让步轴底线与红线增补）"
                    % (os.path.basename(p), f))

    # ③ 判定器自测与回归（真跑，不看声明）
    if not os.path.exists(DECISION_SCRIPTS):
        err("缺判定器 scripts/decision.py")
    else:
        for args, what in ((["--self-test", "--quiet"], "判定器自测"),
                           (["--regress", "--quiet"], "判定一致性回归")):
            r = subprocess.run([sys.executable, DECISION_SCRIPTS] + args,
                               capture_output=True, text=True, encoding="utf-8",
                               errors="replace", env=_utf8_env(), cwd=ROOT)
            if r.returncode != 0:
                tail = (r.stdout or r.stderr or "").strip().splitlines()
                err("%s未通过：%s" % (what, tail[0] if tail else "退出码 %d" % r.returncode))

    # ③' 锚点下限：空锚点／被删锚点会被上面过滤掉而不计入 miss——那等于「判据没出处」却不报。
    # 用基线里的锚点数兜底：少于基线＝有判据丢了出处；多于基线＝新增判据须确认都带了锚点。
    _na = len(anchors)
    if os.path.exists(DECISION_BASE):
        _b = json.loads(_read(DECISION_BASE))
        _bn = _b.get("anchor_count")
        if isinstance(_bn, int):
            if _na < _bn:
                err("判据库锚点数 %d < 基线 %d——有判据被删掉或锚点被清空（空锚点不计入）" % (_na, _bn))
            elif _na > _bn:
                warn("判据库锚点数 %d > 基线 %d——新增判据须刷新 core/_decision-baseline.json，"
                     "并确认新判据都写了 anchor" % (_na, _bn))

    # ④ 判据库改了、回归案例没改 → 提醒复核（不硬拦：改判据本就该动 golden，但要说一声）
    if os.path.exists(DECISION_CASES):
        cur = {
            "rules_sha256": hashlib.sha256(_read(DECISION_RULES).encode("utf-8")).hexdigest()[:16],
            "cases_sha256": hashlib.sha256(_read(DECISION_CASES).encode("utf-8")).hexdigest()[:16],
            "cases_count": len(json.loads(_read(DECISION_CASES)).get("cases", [])),
        }
        if os.path.exists(DECISION_BASE):
            base = json.loads(_read(DECISION_BASE))
            if cur["rules_sha256"] != base.get("rules_sha256") \
                    and cur["cases_sha256"] == base.get("cases_sha256"):
                warn("判据库已改动、但 core/_decision-cases.json 未随之复核——"
                     "确认每例判定变化都有理由后再更新基线（见 decision.py --regress）")
        else:
            warn("缺判据基线 core/_decision-baseline.json（跨合同一致性回归的锚点）")
        if not miss:
            info("判据库：%d 条锚点全部对得上正文；九格 %d 条硬约束；企业口径样板%s"
                 % (len(anchors), len(rules["grid_constraints"]),
                    "在位" if os.path.exists(PROFILE_TPL) else "缺失"))
    else:
        err("缺回归案例 core/_decision-cases.json——改判据时哪条判定被带偏了将无从发现")


def check_imbalance_engine():
    """失衡画像判定逻辑自洽：脚本在、能加载、内置用例全过。

    为什么要在 check 里跑：失衡画像会写出「**系统性偏移**」这样的强结论，
    一旦阈值被悄悄调松（比如把「同向 3 条」改成 2 条、把 60% 改成 40%），
    两份只沾一点边的条款就会被说成「整份合同系统性偏向对方」——
    **这种结论错了比不写更糟**，律师拿去谈判会被对方一句话问穿。
    所以阈值是常量、自检是硬闸。
    """
    p = os.path.join(ROOT, "scripts", "imbalance.py")
    if not os.path.exists(p):
        err("失衡画像脚本缺失：scripts/imbalance.py")
        return
    try:
        import importlib.util as _ilu
        s = _ilu.spec_from_file_location("_ck_imb", p)
        m = _ilu.module_from_spec(s)
        s.loader.exec_module(m)
    except Exception as e:
        err("失衡画像脚本无法加载：%s" % e)
        return

    fails = m.self_test()
    for f in fails:
        err("失衡画像判定错误：%s" % f)

    # 阈值必须是常量且在合理区间——松到随便就判「系统性」，结论就没有意义
    if not (2 <= m.MIN_ROWS <= 5):
        err("失衡画像计入门槛异常：MIN_ROWS=%s（应在 2–5）" % m.MIN_ROWS)
    if not (0.5 <= m.MAJORITY <= 0.8):
        err("失衡画像占比阈值异常：MAJORITY=%s（应在 0.5–0.8）" % m.MAJORITY)
    if "★" in m.WEIGHT:
        err("失衡画像把 ★ 提示项计入了统计（会把结论稀释成没结论）")

    info("失衡画像：%d 组判定用例全过，阈值常量在合理区间（计入≥%d 条、同向≥%d 条且占≥%d%%），"
         "★ 提示项不参与统计，无立场时不输出偏向结论"
         % (len(m.CASES), m.MIN_ROWS, m.MIN_SAME, int(m.MAJORITY * 100)))


def check_verify_engine():
    """核验引擎（第 11 引擎）自洽：在、能加载、正例放行、负例拦得住、出口分级正确。

    为什么要在 check 里实跑：核验引擎是**产物出不出得去的裁判**。裁判死了不比错判好——
    它只会静默放行，带病文件照出。所以每次改动都实跑正负例，确认三档出口还通着电。

    特别要守住的一条：**「需人工复核」必须带定位**。没有行号/条号的复核项等于没说，
    使用者根本不知道去哪儿改。
    """
    p = os.path.join(ROOT, "scripts", "verify.py")
    if not os.path.exists(p):
        err("核验引擎缺失：scripts/verify.py")
        return
    try:
        import importlib.util as _ilu
        s = _ilu.spec_from_file_location("_ck_verify", p)
        m = _ilu.module_from_spec(s)
        s.loader.exec_module(m)
    except Exception as e:
        err("核验引擎无法加载（语法错误或依赖越界）：%s" % e)
        return

    # ① 正例：干净文本必须判「通过」，不许误伤
    clean = ("甲方：某公司。乙方：某公司。\n"
             "第一条 甲方应于2025年3月1日前交货。\n"
             "第二条 货款人民币12,000元（大写：壹万贰仟元整）。\n"
             "第三条 未尽事宜依照第一条办理。\n")
    r = m.run(clean, only=["caliber"])
    if r["level"] != m.PASS:
        err("核验引擎误伤干净文本（正例被判 %s）：%s"
            % (r["level"], "；".join(f.title for f in m.run(clean, only=["caliber"])["findings"])))
    # 补一条：条款总数与条号对得上，也不能报断号
    ok_cnt = "本协议共三条。\n第一条 甲。\n第二条 乙。\n第三条 丙。\n"
    if m.run(ok_cnt, only=["caliber"])["level"] != m.PASS:
        err("核验引擎把「共三条／一至三条」误判为口径错误")

    # ② 负例：每一类都必须拦得住，且必须给定位
    cases = [
        ("占位符残留", "第一条 甲方：{{甲方全称}}。\n第二条 乙方：某公司。\n",
         "占位符", m.BLOCK),
        ("日期区间倒置", "第一条 自2025年3月1日至2025年1月1日止。\n",
         "日期区间倒置", m.BLOCK),
        ("金额大小写不一致", "第一条 货款人民币12,000元（大写：壹拾贰万元整）。\n",
         "金额大小写", m.BLOCK),
        ("交叉引用悬空", "第一条 甲。\n第二条 乙。\n第三条 依照第九条办理。\n",
         "交叉引用", m.MANUAL),
        ("条款总数不符", "本协议共五条。\n第一条 甲。\n第二条 乙。\n第三条 丙。\n",
         "共 5 条", m.MANUAL),
    ]
    for label, text, kw, want in cases:
        rr = m.run(text, only=["caliber"])
        hits = [f for f in rr["findings"] if kw in f.title]
        if not hits:
            err("核验引擎对「%s」没拦住（负例未命中「%s」）：%s"
                % (label, kw, "；".join(f.title for f in rr["findings"]) or "无发现"))
            continue
        if hits[0].level != want:
            err("核验引擎对「%s」分级不对：应为「%s」，实为「%s」" % (label, want, hits[0].level))
        if not hits[0].loc:
            err("核验引擎对「%s」只报问题不给定位（无行号/条号），使用者无从下手" % label)

    # ③ 出口分级：BLOCK 必须压过 MANUAL，PASS 不得抬高整体结论
    t = "第一条 自2025年3月1日至2025年1月1日止。\n第二条 依照第九条办理。\n"
    rr = m.run(t, only=["caliber"])
    if rr["level"] != m.BLOCK:
        err("核验引擎出口分级错误：同类内同时有拦下与复核项时应判「拦下」，实判「%s」" % rr["level"])

    # ④ 金额解析：合法写法不得误报（这是最容易出错的地方，写死几组已知答案）
    same = [("12000", "壹万贰仟元整"), ("12000", "壹万贰仟圆整"), ("100000", "拾万元整"),
            ("12000.50", "壹万贰仟元伍角"), ("12000.05", "壹万贰仟元零伍分"),
            ("10001", "壹万零壹元整"), ("100000000", "壹亿元整")]
    for small, big in same:
        if abs(m._parse_small(small) - (m._parse_big(big) or -1)) >= 0.005:
            err("核验引擎大写金额解析错误：%s 元 与「%s」本应一致，解析为 %s"
                % (small, big, m._parse_big(big)))
    for junk in ("见附件", "壹万贰仟元整及利息", ""):
        if m._parse_big(junk) is not None:
            err("核验引擎把认不出的金额「%s」硬解析出了数（应当返回 None 不猜）" % junk)

    info("核验引擎：正例通过、5 类负例全部拦下且均带定位（占位符／日期倒置／金额大小写／"
         "交叉引用悬空／条款总数不符），出口分级与金额解析正确")


def check_sample_baseline():
    """样例级人工基线台账：结构、样例路径、规则 ID 是否真实存在（防台账写错而不自知）。"""
    p = os.path.join(ROOT, "core", "_sample-baseline.json")
    if not os.path.exists(p):
        info("样例基线：未建立（python scripts/sample-baseline.py --record 登记）")
        return
    try:
        import importlib.util
        spec = importlib.util.spec_from_file_location(
            "_sample_baseline", os.path.join(HERE, "sample-baseline.py"))
        m = importlib.util.module_from_spec(spec)
        spec.loader.exec_module(m)
        problems = m.verify()
    except Exception as e:
        warn("样例基线校验失败：%s" % e)
        return
    if problems:
        err("样例基线台账有问题 %d 处：%s" % (len(problems), "；".join(problems[:4])))
        return
    try:
        data = json.loads(_read(p))
        cases = data.get("cases") or []
        n_c = sum(1 for c in cases if c.get("status") == "confirmed")
        n_d = len(cases) - n_c
        info("样例基线: %d 个用例（已确认 %d / 初拟 %d）" % (len(cases), n_c, n_d))
        if n_c == 0 and cases:
            info("样例基线：尚无 confirmed 用例，比对只提示不计失败——人工确认后改 status 为 confirmed")
    except Exception:
        pass


def clean():
    import shutil
    n_dir = n_pyc = 0
    for c in _pycache_dirs():
        shutil.rmtree(c, ignore_errors=True)
        n_dir += 1
    for p in glob.glob(os.path.join(ROOT, "**", "*.pyc"), recursive=True):
        try:
            os.remove(p)
            n_pyc += 1
        except OSError:
            pass
    info("已清理 __pycache__ 目录 %d 个、.pyc 文件 %d 个" % (n_dir, n_pyc))


def check_type_numbering():
    """交付物类型编号咬合守卫（v3.32.1 加）：三处 11 类清单必须同号同名。

    背景（事故留痕）：v3.27.0 重排编号（默认两类 1、2 置前）后，SKILL 第三节清单
    的 2/5 没跟上（2 写成批注版、5 写成报告），与 1.0.3 清单、make-docx.py 文件头、
    安装使用教程、提示词版全部相反；另有多处「4 批注版」「1、3 走原稿级修订」等
    旧编号残留。两处同题不同号，用户按哪处作答都有一半概率拿错件。
    守卫对三处清单各抽「编号 → 类型名」映射，互相比对——
    任何一处漂移（改名单没改号、互换两行只改一行）即红。
    """
    md = _read(os.path.join(ROOT, "scripts", "make-docx.py"))
    sk = _read_skill(os.path.join(ROOT, "SKILL.md"))
    if not md or not sk:
        return

    _A2N = {chr(65 + i): i + 1 for i in range(26)}

    def pairs(text, rx):
        """抽「编号 → 类型名」。脚本文件头用数字、文档用字母 A–K（v3.46.0 字母化后），
        两边都折成 1–11 再比对——比对的是**顺位是否同名**，不是字面是否同符。"""
        out = {}
        for n, name in re.findall(rx, text):
            n = _A2N[n.upper()] if n.upper() in _A2N else (int(n) if n.isdigit() else 0)
            if 1 <= n <= 11 and n not in out:
                out[n] = name
        return out

    _TYPE_RE = (r"(修订版|审查意见报告|清洁版|红线标记修订版|PDF\s*原稿批注版|"
                r"审查意见批注版|原文脱敏版|原文照录版|文件比对报告|新旧比对|模板版)")
    # 真源①：make-docx.py 文件头清单（`1) 修订版（首选）  2) 审查意见报告 …`）
    src_engine = pairs(md, r"(\d{1,2})\)\s*" + _TYPE_RE)
    # 真源②：SKILL 1.0.3 开场清单第 8 题（`1 修订版（默认） ｜ 2 审查意见报告 …`）
    src_list = pairs(sk, r"([A-K])\s+" + _TYPE_RE)
    # 真源③：SKILL 第三节交付物清单（`2.  审查意见报告 —— …`）
    _m3 = re.search(r"```\s*\n(\s*【Qn · 交付物类型.*?)```", sk, re.S)
    src_sec = pairs(_m3.group(1), r"([A-K])\.\s+" + _TYPE_RE) if _m3 else {}

    if len(src_engine) != 11:
        err("类型编号咬合：make-docx.py 文件头清单只解析出 %d 类（应为 11 类）——清单被改形" % len(src_engine))
        return
    if len(src_list) != 11:
        err("类型编号咬合：SKILL 1.0.3 清单第 8 题只解析出 %d 类（应为 11 类）——清单被改形" % len(src_list))
        return
    if len(src_sec) != 11:
        err("类型编号咬合：SKILL 第三节交付物清单只解析出 %d 类（应为 11 类）——清单被改形" % len(src_sec))
        return
    for label, got in (("SKILL 1.0.3 清单", src_list), ("SKILL 第三节清单", src_sec)):
        diff = {n: (src_engine[n], got[n]) for n in sorted(src_engine) if got.get(n) != src_engine[n]}
        if diff:
            bad = "；".join("第%d类 真源=%s/该处=%s" % (n, a, b) for n, (a, b) in diff.items())
            err("类型编号咬合：%s 与 make-docx.py 文件头不一致（%s）——"
                "两处同题不同号，用户按号作答会拿错件" % (label, bad))
            return
    info("类型编号咬合：make-docx 文件头 ↔ SKILL 1.0.3 清单 ↔ SKILL 第三节清单，11 类同号同名")

