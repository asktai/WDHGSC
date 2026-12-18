# -*- coding: utf-8 -*-
# 2026-12-15 架构重构·C：check.py 按域拆包 — docs 域判据
# 函数体原样搬自 scripts/check.py（拆分前），仅改变存放位置。
import chk_shared as _S
for _k, _v in list(vars(_S).items()):
    if not _k.startswith('__') and _k not in globals():
        globals()[_k] = _v
del _k, _v

def check_menu_triggers():
    """菜单触发词与「乱输入兜底」门禁。

    为什么要有这道关（2026-12-04 立）
    ----------------------------------------------------------------------------
    「打开技能只显示菜单、输入乱码也只显示菜单」这条约定，**全靠 SKILL.md 承载**
    ——它不是代码能做的事（触发与呈现都在模型层）。而纯文档约定最容易失守：
    有人改写第二十章那张触发词表，把 `?` 挪回 README 组、或删掉「menu／交互／interaction」，
    门禁若不查，用户输 `?` 拿到的是一篇手册而不是菜单——**功能还在，但用户找不着了**。

    守三条：
      ① **触发词齐备**：`menu`／`交互`／`interaction` 必须在**第二十章表与步骤 0.5 两处**都在；
         少一处＝两处口径打架（这张表是入口，0.5 是行为，须同源）。
      ② **`?` 归菜单不归 README**：单独 `?` 显示菜单是明确约定；
         若它还留在 README 那一行，两种输入会给出两种东西，**使用者无从预期**。
      ③ **乱输入兜底条款在位**：不许猜意图、不许追问、不许联网、不许调引擎——
         这条若被删，乱输入就会触发模型自由发挥（过度思考），正是要防的病。
    """
    sk = _read_skill(os.path.join(ROOT, "SKILL.md"))

    # ① 触发词双处齐备
    for w in ("menu", "交互", "interaction"):
        if sk.count(w) < 2:
            err("菜单触发词「%s」在 SKILL.md 中只出现 %d 次——须在第二十章表与步骤 0.5 两处都在"
                % (w, sk.count(w)))

    # ② `?` 不得再挂在 README 那一行（行级判定：只看含 README.md 的表行）
    bad_q = []
    for line in sk.splitlines():
        if "README.md" in line and "?" in line and line.strip().startswith("|"):
            bad_q.append(line.strip()[:60])
    if bad_q:
        err("「?」仍挂在 README 组（单独 ? 应显示菜单，不出手册）：%s" % "；".join(bad_q[:2]))

    # ③ 乱输入兜底条款
    for must in ("乱输入时的红线", "不追问", "只出菜单"):
        if must not in sk:
            err("SKILL.md 缺「%s」——乱输入兜底条款被删，模型会开始自由发挥（过度思考）" % must)
    if "什么都不做" not in sk:
        err("SKILL.md 未写明「无指令时除了出菜单什么都不做」——打开技能时的静默约定失守")
    info("菜单触发词：menu/交互/interaction 双处齐备；单独 ? 归菜单；乱输入兜底条款在位")


def _norm(t):
    """去掉 Markdown 强调符与全部空白，便于跨排版比对同一句话。"""
    return re.sub(r"[*_\s]", "", t or "")


def check_disclaimer():
    """《免责声明》口径一致：每次使用先输出的那段，入口文档须逐字一致。

    入口文档（SKILL.md / LICENSE.md / 安装使用教程.md / 文档合规审查助手AI合同提示词版.md）要求**逐字全文**；
    生成端与摘要处（README.md / make-docx.py / SECURITY.md / core 库）只查**关键句**，
    允许节选改写——README 页首与「三、快速上手」各保留一句概要，全文在 `LICENSE.md`。
    """
    bad = []
    for rel in DISC_FULL_DOCS:
        p = os.path.join(ROOT, rel)
        if not os.path.exists(p):
            bad.append(rel + "(缺失)")
        elif _norm(DISC_VERBATIM) not in _norm(_read_doc(p, rel)):
            bad.append(rel)
    if bad:
        err("免责声明未含逐字全文：%s" % "、".join(bad))
    for rel in DISC_KEY_DOCS:
        p = os.path.join(ROOT, rel)
        if not os.path.exists(p):
            warn("免责声明关键句未检查（文件缺失）: %s" % rel)
            continue
        lack = [k for k in DISC_KEYS if k not in _read(p)]
        if lack:
            err("%s 免责声明缺关键句: %s" % (rel, "／".join(lack)))
    if not bad:
        info("免责声明: %d 处入口文档含逐字全文，生成端与摘要处关键句齐全" % len(DISC_FULL_DOCS))
    sk = _read_skill(os.path.join(ROOT, "SKILL.md"))
    if "步骤 0.0 免责声明" not in sk:
        err("SKILL.md 启动流程缺「步骤 0.0 免责声明」（同一对话内首次使用先输出）")
    # v3.47.17：对话输出整段红＋粗（使用者截图：淡成灰字等于没说）
    for tok, why in (("整段红色加粗", "对话免责段的红粗口径没了——会被输出成普通正文"),
                     ("加粗不许省", "不支持内联样式时的保底要求没了——纯文本平台会输出一整段黑字"),
                     ("改成小字、灰色、折叠", "缺「不得淡化」禁令——灰色小字同样看不见")):
        if tok not in sk:
            err("SKILL.md 免责声明缺「%s」（%s）" % (tok, why))
    # v3.47.25：免责声明同一对话内输出两次——首次一次（先于一切）＋收尾结束一次。
    # 正向：新口径必须在；反向：旧口径「同一对话内只输出一次」回潮即报（述史 VERSION.md 不在扫描名单）。
    if "同一对话内首次和收尾结束" not in sk:
        err("SKILL.md 步骤 0.0 缺「同一对话内首次和收尾结束使用」口径——"
            "v3.47.25 起免责声明为首次＋收尾各一次，缺收尾输出等于合规留痕少一半。")
    if "收尾免责声明" not in sk:
        err("SKILL.md 缺第十四节「收尾免责声明」段——收尾那次输出没有落点，"
            "口径写在步骤 0.0 却无执行入口。")
    for fn in ("SKILL.md", "文档合规审查助手AI合同提示词版.md", "README.md",
               "安装使用教程.md", "core/02-legal-verification-checklist.md"):
        p = os.path.join(ROOT, fn)
        if os.path.exists(p) and "同一对话内只输出一次" in _read_doc(p, fn):
            err("%s 留着旧口径「同一对话内只输出一次」——v3.47.25 起为首次＋收尾各一次。" % fn)


def check_batch_guidance():
    """《长文档分批》口径：主档与纯提示词版须同时具备，避免一处改一处漏（超长全文会静默漏条）。"""
    bad = []
    for rel in BATCH_DOCS:
        p = os.path.join(ROOT, rel)
        if not os.path.exists(p):
            bad.append(rel + "(缺失)")
            continue
        t = _read_doc(p, rel)
        lack = [k for k in BATCH_KEYS if k not in t]
        if lack:
            bad.append("%s(缺:%s)" % (rel, "／".join(lack)))
    if bad:
        err("长文档分批口径不一致/缺失：%s" % "、".join(bad))
    else:
        info("长文档分批: %d 处入口文档口径齐全（共 N 批 / 按条款分批 / 禁止一次性）" % len(BATCH_DOCS))


def check_md_fences():
    """代码围栏配对：漏一个闭合会把后续标题整段吞进代码块，阅读器大纲里直接消失。

    只对 `## ` 级标题报警——代码块内的 `# 注释`（如 PowerShell 示例）是合法的，
    若一并当标题会误报。
    """
    base = ROOT
    bad = 0
    for p in _walk(base, (".md",)):
        rel = os.path.relpath(p, base).replace("\\", "/")
        if rel.startswith("samples/") or rel.startswith("private/"):
            continue
        lines = _read(p).split("\n")
        idx = [i for i, ln in enumerate(lines, 1) if ln.strip().startswith("```")]
        if not idx:
            continue
        if len(idx) % 2:
            err("Markdown 代码围栏未闭合：%s（围栏 %d 个，应为偶数）" % (rel, len(idx)))
            bad += 1
            continue
        for k in range(0, len(idx), 2):
            a, b = idx[k], idx[k + 1]
            for j in range(a + 1, b):
                t = lines[j - 1]
                if t.lstrip().startswith("## "):
                    err("Markdown 代码围栏吞掉标题：%s 第 %d 行「%s」落在代码块内（L%d~L%d）"
                        % (rel, j, t.strip()[:40], a, b))
                    bad += 1
    if not bad:
        info("Markdown 代码围栏：全部成对，无章节标题被吞")


def _png_text(path):
    """读取 PNG 的 tEXt 文本块（纯标准库实现，不给 check 引入 Pillow 依赖）。"""
    out = {}
    try:
        with open(path, "rb") as f:
            if f.read(8) != b"\x89PNG\r\n\x1a\n":
                return out
            while True:
                hdr = f.read(8)
                if len(hdr) < 8:
                    break
                ln = int.from_bytes(hdr[:4], "big")
                ctype = hdr[4:8]
                data = f.read(ln)
                f.read(4)
                if ctype == b"tEXt":
                    k, _, v = data.partition(b"\x00")
                    out[k.decode("latin-1", "ignore")] = v.decode("latin-1", "ignore")
                if ctype == b"IEND":
                    break
    except OSError:
        pass
    return out


def check_header_no_version():
    """头标 PNG **不得**内嵌版本串（头图与版本已解耦）。

    旧机制把版本烧进像素、又写进 PNG 的 tEXt 元数据，于是升版忘重绘就"图片显示旧版"，
    而且每次迭代都得重画一张图。现在版本真源只剩 SKILL.md frontmatter 一处，
    头图不带版本。本项**反着查**：图里一旦重新出现版本戳（旧机制回潮），
    或生成器又把版本写回图里，立即报错——否则下一次升版会重新背上"记得重绘图"的负担。
    """
    base = ROOT
    adir = os.path.join(base, "assets")
    if not os.path.isdir(adir):
        return
    seen, relapsed, unmarked = 0, [], []
    for x in sorted(os.listdir(adir)):
        if not x.lower().endswith(".png"):
            continue
        seen += 1
        meta = _png_text(os.path.join(adir, x))
        if meta.get("Skill-Version") is not None:
            relapsed.append("%s（内嵌 %s）" % (x, meta.get("Skill-Version")))
        elif meta.get("Header-Design") != "no-version":
            unmarked.append(x)
    if relapsed:
        err("头标又烧上了版本号：%s —— 头图与版本应已解耦，"
            "请删掉写版本的那段并重跑 `python scripts/make-header.py`" % "、".join(relapsed))
    if unmarked:
        warn("头标非「无版本号」口径（%s）：重跑 `python scripts/make-header.py` 一次即可"
             % "、".join(unmarked))
    # 生成器源码侧同查一遍：判据只看图会被"改了生成器但没重绘"绕过
    gen = os.path.join(base, "scripts", "make-header.py")
    if os.path.exists(gen):
        src = _read(gen)
        if re.search(r"add_text\(\s*[\"']Skill-Version", src):
            err("make-header.py 又把版本串写进图片元数据了：头图不该带版本号")
    if seen and not relapsed and not unmarked:
        info("头标不带版本串：%d 张图均为「无版本号」口径（升版无需重绘）" % seen)


def check_doc_number_caliber():
    """文档数字口径守卫（格式数 / 菜单项数 / 内置库数）。

    背景（V3.11.1）：新增 HTML 格式时，SKILL 与教程的个别位置改了、README 与教程另一处没改，
    文档里同时存在「4 种格式」与「5 种格式」，而既有守卫只查冒烟项数与规则条数，**不查格式数**，
    于是漏改 5 处一路带到出包。同类风险还有两处这次一并堵上：功能菜单项数（曾写 11 项、
    实际 0–11 共 12 项）、初始内置行业库数（曾写 8 库、真源 9 个）。

    做法与冒烟项数守卫同源：**真源一律可实算，不写死数字**——
      · 格式数 ← `make-docx.py` 的 `--formats` 帮助串里列出的合法值；
      · 菜单项数 ← `SKILL.md` 功能菜单代码块里「N. 」开头的实际行数；
      · 内置库数 ← `guard.py` 的 `SEED_INDUSTRIES` 实读。
    只扫明确写「N 种格式 / N 格式 / N 项功能 / N 个行业库」这类总量表述，
    `VERSION.md` 为沿革表（旧数字属历史记录）跳过。
    """
    # 2026-12-04 入口瘦身：原 SKILL.md 里的一部分数字口径（规则条数等）已搬进
    # references/full-spec.md，故数字守卫的扫描面要含它，否则这些数字无人看守、
    # 注入测试也会「锚点丢失」。只在本函数加——其它守卫仍按各自口径扫，不扩大面。
    DOCS = ("SKILL.md", "README.md", "安装使用教程.md",
            "文档合规审查助手AI合同提示词版.md",
            "references/full-spec.md")

    # ---- 真源 1：格式数 ----
    # v3.31.0 引擎拆分后，**格式家族清单的声明仍在 make-docx.py 的 --formats 帮助串**
    # （CLI 入口在那里），而家族的覆盖矩阵/白名单/生成器字典搬到了 format-engine.py。
    # 这里读法不变，只把路径写成「CLI 入口」，并额外与 format-engine 的 FORMAT_ALL 咬合
    # ——两处任一处漏改都会被下面这条断言抓出来。
    real_fmt = None
    mk = os.path.join(HERE, "make-docx.py")
    if os.path.exists(mk):
        m = re.search(r'"--formats".*?help="逗号分隔：([a-z,]+)', _read(mk), re.S)
        if m:
            real_fmt = len([x for x in m.group(1).split(",") if x])
    # ---- 真源 2：菜单项数（步骤 0.5 向导入口后的代码块，数「N. 」行；标题改名也不致失明）----
    real_menu = None
    sk = _read_skill(os.path.join(ROOT, "SKILL.md")) if os.path.exists(os.path.join(ROOT, "SKILL.md")) else ""
    m = re.search(r"步骤 0\.5 向导入口.*?```\n(.*?)```", sk, re.S)
    if m:
        real_menu = len(re.findall(r"^\s*\d+\.\s", m.group(1), re.M))
    # ---- 真源 3：撰写合同要素项数（drafting-guide 要素清单里编号最大的项；标题/排版变动不致失明）----
    real_elems = None
    dg = _read(os.path.join(ROOT, "drafting-guide.md")) if os.path.exists(os.path.join(ROOT, "drafting-guide.md")) else ""
    _en = [int(x) for x in re.findall(r"^\s*Qn(?:\+\d+)?\s+(\d+)\.\s", dg, re.M)]
    if _en:
        real_elems = max(_en)
    # ---- 真源 4：内置库数 ----
    real_seed = None
    gd = os.path.join(HERE, "guard.py")
    if os.path.exists(gd):
        m = re.search(r"SEED_INDUSTRIES\s*=\s*[\[\{](.*?)[\]\}]", _read(gd), re.S)
        if m:
            real_seed = len(re.findall(r"['\"]([a-z][a-z0-9]*)['\"]", m.group(1)))

    src_note = []
    if real_fmt:  src_note.append("格式 %d" % real_fmt)
    if real_menu: src_note.append("菜单 %d 项" % real_menu)
    if real_elems: src_note.append("要素 %d 项" % real_elems)
    if real_seed: src_note.append("内置库 %d 个" % real_seed)
    # 真源解析失败＝守卫失明（v3.26.0 质检发现：菜单块标题改名、--formats 跨行，
    # 曾导致 real_menu/real_fmt 静默为 None、整条数量守卫被跳过却 0 错通过）。
    # 故解析不到一律**告警**，逼人修正则、而非假绿放行。
    blind = [n for n, v in (("格式", real_fmt), ("菜单项数", real_menu),
                            ("要素项数", real_elems), ("内置库数", real_seed)) if v is None]
    if blind:
        warn("数字口径：真源未能解析（%s），对应数量守卫已降级——请检查 make-docx.py / "
             "SKILL.md 向导块 / drafting-guide.md 要素清单 / guard.py 的真源格式是否变动"
             % "、".join(blind))
    if not src_note:
        return

    fmt_bad, menu_bad, seed_bad, elems_bad = [], [], [], []
    for rel in DOCS:
        for ln, line in enumerate(_doc_lines(rel), 1):
            # 格式数：「N 种格式」与「N 格式」（v3.28.0 起后者也拦——OPEN-ISSUES H-15 的
            # 「5 格式」不带种字漏抓缺口就此补上）。两处**精确豁免**（豁免须写清理由，不许宽泛词表）：
            #   a. 行含「☐」＝选项编号＋类别名语境（如「☐6 格式与体例降级」是侧重选项，
            #      不是格式总数——v3.25.x 立守卫时实测误伤形态）；
            #   b. 行含「侧重」＝提示词版侧重清单，同类误伤源。
            # 「N 种封装」不算（那是发布包封装格式）。
            if real_fmt:
                for m in re.finditer(r"(\d+)\s*(?:种)?\s*格式", line):
                    if "封装" in line or ".skill" in line or ".zip" in line:
                        continue
                    if "☐" in line or "侧重" in line:
                        continue
                    n = int(m.group(1))
                    if n != real_fmt:
                        fmt_bad.append("%s:%d 写 %d 种" % (rel, ln, n))
            # 菜单项数：只认「列出 N 项」「N 项功能」「N 项全列」这类总量表述，
            # 且同行须出现菜单/向导语境——否则「第 5／6 项」「13 项要素」都会被误抓。
            if real_menu:
                if not any(k in line for k in ("向导", "菜单", "功能总菜单")):
                    pass
                else:
                    hits = [int(x) for x in re.findall(r"列出\s*\**(\d+)\s*\**\s*项", line)]
                    hits += [int(x) for x in
                             re.findall(r"(\d+)\s*\**\s*项(?:功能|全列)", line)]
                    for n in hits:
                        if n != real_menu:
                            menu_bad.append("%s:%d 写 %d 项" % (rel, ln, n))
            # 内置库数：「N 个行业库」／「初始 N 库」
            if real_seed:
                for m in re.finditer(r"(\d+)\s*个(?:内置)?行业库|初始\s*(\d+)\s*库", line):
                    n = int(m.group(1) or m.group(2))
                    if n != real_seed:
                        seed_bad.append("%s:%d 写 %d 个" % (rel, ln, n))
            # 撰写合同要素项数：「N 项要素」必须＝ real_elems（v3.26.0 质检发现一处写 13、实为 15）
            if real_elems and "要素" in line:
                for ns in re.findall(r"(\d+)\s*项要素", line):
                    n = int(ns)
                    if n != real_elems:
                        elems_bad.append("%s:%d 写 %d 项要素（应为 %d）" % (rel, ln, n, real_elems))
            # drafting-guide 要素清单流水号自述须与真实项数对齐（Qn…Qn+K，K=real_elems-1）
            if real_elems and rel == "drafting-guide.md" and "每项一个全局流水号" in line:
                want = "Qn…Qn+%d" % (real_elems - 1)
                if want not in line:
                    elems_bad.append("%s:%d 流水号自述未写成 %s（实为 %d 项）" % (rel, ln, want, real_elems))

    msg = []
    if fmt_bad:
        err("交付物格式数失准（真源 `--formats` 共 %d 种）：%s"
            % (real_fmt, "；".join(fmt_bad)))
    if menu_bad:
        err("功能菜单项数失准（真源菜单代码块共 %d 项）：%s"
            % (real_menu, "；".join(menu_bad)))
    if seed_bad:
        err("内置行业库数失准（真源 `SEED_INDUSTRIES` 共 %d 个）：%s"
            % (real_seed, "；".join(seed_bad)))
    if elems_bad:
        err("撰写合同要素项数失准（真源 drafting-guide 要素清单共 %d 项）：%s"
            % (real_elems, "；".join(elems_bad)))

    # ---- 真源 4：法规库规模（「17 部法 704 条」这类表述）----
    # 背景（v3.15.0/v3.16.0）：法条库从 85 条扩到 704 条，文档里「N 部法 M 条」出现在
    # SKILL／README 多处，扩一次要同步 5 处以上。凡写死数字迟早失真，故纳入常驻校验。
    real_laws = real_arts = None
    lp = os.path.join(ROOT, "core", "legal-articles.json")
    if os.path.exists(lp):
        try:
            _db = json.loads(_read(lp))
            _laws = _db.get("laws") or {}
            real_laws = len(_laws)
            real_arts = sum(len(v) for v in _laws.values())
        except Exception:
            pass
    law_bad = []
    if real_laws and real_arts:
        for rel in DOCS:
            for ln, line in enumerate(_doc_lines(rel), 1):
                for m in re.finditer(r"(\d+)\s*部法[^0-9]{0,10}?(\d+)\s*条", line):
                    if int(m.group(1)) != real_laws or int(m.group(2)) != real_arts:
                        law_bad.append("%s:%d 写 %s 部 %s 条" % (rel, ln, m.group(1), m.group(2)))
        if law_bad:
            err("法规库规模失准（真源 core/legal-articles.json 实为 %d 部法 %d 条）：%s"
                % (real_laws, real_arts, "；".join(law_bad)))

    # ---- 真源 5：通用规则条数（H-15 最后一条缺口，2026-11-06 补）----
    # 该数字在四份文档里写了 12 处，而原守卫只咬「core/01 头部 规则数 N」与
    # 「README 通用库 N 条」两种措辞——实测 SKILL.md 5 行全漏。而 README 对外写着
    # 「规则条数（159 条）已纳入常驻校验」（见 check_rules_meta 与 README 末节），
    # 承诺大于实际（25.3：承诺有例外必须写进句子）。
    # 难点在**措辞**不在数值：`N 条` 满文档都是（22 部法 849 条、民法典第 585 条、
    # PIPL 73 条、几条规则…），裸正则必假红。故只认下列**明确指涉规则条数**的措辞。
    # **宁漏不假红**：漏了只是覆盖不足（已在 README 写明覆盖到哪些措辞），
    # 假红会让人干脆把守卫关掉（§13.5.9「噪声冒充红线 → 脱敏」）。
    real_rules = None
    _c01 = os.path.join(ROOT, "core", "01-general-risk-rules.md")
    if os.path.exists(_c01):
        real_rules = len(CORE_ID_RE.findall(_read(_c01)))
    # (正则, 是否强措辞)。**强措辞命中即判、不做法条豁免**——「规则库 N 条」这种话
    # 不可能是在说法条，若还允许豁免，等于给真错留后门（2026-11-06 独立复核 I6 实测：
    # 「规则库 158 条法规」因紧跟一个"法"字被放过）。弱措辞（数字清单、表格单元格）
    # 本身不含指涉词，才按**法条句式**豁免。
    RULE_PATS = (
        (r"规则\s*数\s*\**\s*(\d+)", True),                            # 规则数 159
        (r"通用(?:库|层|的)?[（(]?\s*\**\s*(\d+)\s*\**\s*条", True),   # 通用的 159 条／通用库（159 条）
        (r"规则库\s*\**\s*(\d+)\s*\**\s*条", True),                   # 规则库 159 条
        (r"(\d+)\s*\**\s*条\s*\**\s*规则(?!库)", True),                # 159 条规则（「N 条规则库」属去AI味库）
        (r"对标\s*\**\s*(\d+)\s*\**\s*条", True),                     # 对标 159 条
        (r"规则条数[（(]?\s*\**\s*(\d+)\s*\**\s*条", True),            # 规则条数（159 条）
        (r"[：:]\s*(\d{2,4})\s*条(?=[、，])", False),                   # 「数字只报实测值：159 条、…」顿号清单
        (r"\|\s*\**(\d{3})\s*\**\s*＋", False),                        # 表格三库计数「| 159 ＋ 9 ＋ 私有 |」
        (r"\|\s*\**(\d{3})\s*\**\s*条\s*\**\s*\|", False),             # 表格单元格「| **159 条** |」
    )

    # ---- 真源 6：交付物类型数（`--types` 的 slug）与脱敏两层类数 ----
    # 难点是**同形不同义**。实测分布：`11 类交付物`（真源 `--types` 的 11 个 slug）、
    # `10 类全脱`（真源 `desensitize.ALL_TYPES` 的 10 个字段类）、`审查用 6 类`
    # （真源 `REVIEW_TYPES` 的 6 个）。三处数字恰好 11／10／6，**一条 `(\d+) 类`
    # 会把三件事混成一个判据**——哪天脱敏扩到 12 而交付物仍 11，立刻假红。
    # 故按语义词分流：全脱／外发用 → ALL_TYPES；审查用 → REVIEW_TYPES；其余 → --types。
    # 同样宁漏不假红：`其余 9 类`（＝11 减默认两类）、`第 11 类`（序号）、
    # `4 类维护触发词`、`15 项要素` 一概不碰。
    real_types = real_mask = real_review = None
    if os.path.exists(mk):
        m = re.search(r'"--types".*?help="逗号分隔：([a-z,]+)', _read(mk), re.S)
        if m:
            real_types = len([x for x in m.group(1).split(",") if x])
    if _ds is not None:
        real_mask = len([x for x in _ds.ALL_TYPES.split(",") if x])
        real_review = len([x for x in _ds.REVIEW_TYPES.split(",") if x])
    TYPE_PATS = (
        (r"(\d+)\s*类\s*[×xX]\s*(\d+)\s*(?:格式|家族)", "types2"),  # 11 类 × 8 格式
        (r"(\d+)\s*类全脱", "mask"),
        (r"外发用[^0-9\n]{0,12}?(\d+)\s*类", "mask"),
        (r"(\d+)\s*类逐项", "mask"),
        (r"审查用[^0-9\n]{0,12}?(\d+)\s*类", "review"),
        (r"(\d+)\s*类(?:审查)?交付物", "types"),
        (r"交付物\s*\**\s*(\d+)\s*\**\s*类", "types"),
        (r"交付物类型[（(][^）)\n]{0,14}?(\d+)\s*类", "types"),
        (r"类型[（(]\s*(\d+)\s*类", "types"),
        (r"类型清单固定为(?:这)?\s*\**\s*(\d+)\s*类", "types"),
        (r"上述\s*(\d+)\s*类中文名", "types"),
        (r"(\d+)\s*类\s*Word", "types"),
        (r"一次把\s*(\d+)\s*类全部列出", "types"),
        (r"全部\s*(\d+)\s*类", "types"),
        (r"(\d+)\s*类／(\d+)\s*类", "pair"),                      # 「6 类／10 类占位符替换」
    )

    rules_bad, types_bad = set(), set()
    for rel in DOCS:
        for ln, line in enumerate(_doc_lines(rel), 1):
            if real_rules:
                for pat, strong in RULE_PATS:
                    for m in re.finditer(pat, line):
                        v = int(m.group(1))
                        if v == real_rules:
                            continue
                        ctx = line[max(0, m.start() - 20):m.end() + 12]
                        if "AI味" in ctx or "ai-tells" in ctx:
                            continue          # 去AI味规则库另有真源（33 条），不属本条
                        # 法条豁免只认**句式**，不认"附近有法字"（I6）：`部法 849 条`／`第 585 条`。
                        # 强措辞不豁免——那种话不可能是法条。
                        if not strong and re.search(r"(?:部法|第)\s*\**\s*%d\s*\**\s*条" % v, ctx):
                            continue
                        rules_bad.add("%s:%d 写 %d 条（应为 %d）" % (rel, ln, v, real_rules))
            for pat, kind in TYPE_PATS:
                for m in re.finditer(pat, line):
                    if kind == "types2":
                        v, nf = int(m.group(1)), int(m.group(2))
                        if real_types and v != real_types:
                            types_bad.add("%s:%d 「类×格式」写 %d 类（应为 %d）"
                                          % (rel, ln, v, real_types))
                        if real_fmt and nf != real_fmt:
                            types_bad.add("%s:%d 「类×格式」写 %d 格式（应为 %d）"
                                          % (rel, ln, nf, real_fmt))
                        continue
                    if kind == "pair":
                        v, v2 = int(m.group(1)), int(m.group(2))
                        if real_review and v != real_review:
                            types_bad.add("%s:%d 「审查用/外发用」写 %d 类（应为 %d）"
                                          % (rel, ln, v, real_review))
                        if real_mask and v2 != real_mask:
                            types_bad.add("%s:%d 「审查用/外发用」写 %d 类（应为 %d）"
                                          % (rel, ln, v2, real_mask))
                        continue
                    v = int(m.group(1))
                    exp, label = {"types": (real_types, "交付物类型"),
                                  "mask": (real_mask, "对外全脱"),
                                  "review": (real_review, "审查用" )}[kind]
                    if exp and v != exp:
                        types_bad.add("%s:%d %s类数写 %d（应为 %d）" % (rel, ln, label, v, exp))

    # 真源解析不到＝守卫失明。**不许静默**：与本函数前段那组（格式／菜单／要素／内置库）
    # 同一口径——解析失败一律告警，逼人修正则，而不是让这三条守卫无声停用还报「通过」。
    _blind_five = [n for n, v in (("通用规则条数", real_rules), ("交付物类型数", real_types),
                                  ("对外全脱类数", real_mask), ("审查用类数", real_review))
                   if v is None]
    if _blind_five:
        warn("数字口径：真源未能解析（%s），对应数量守卫已降级——请检查 core/01-general-risk-rules.md /"
             " make-docx.py 的 --types 帮助串 / desensitize.py 的 ALL_TYPES 与 REVIEW_TYPES"
             % "、".join(_blind_five))

    if real_rules and not rules_bad:
        src_note.append("规则 %d 条" % real_rules)
    if real_types and not types_bad:
        src_note.append("交付物 %d 类／全脱 %s 类／审查用 %s 类"
                        % (real_types, real_mask if real_mask is not None else "?",
                           real_review if real_review is not None else "?"))
    if rules_bad:
        err("通用规则条数失准（真源 core/01 实扫 %d 条）：%s"
            % (real_rules, "；".join(sorted(rules_bad))))
    if types_bad:
        err("交付物类型／脱敏类数失准（真源 --types／ALL_TYPES／REVIEW_TYPES）：%s"
            % "；".join(sorted(types_bad)))

    if not (fmt_bad or menu_bad or seed_bad or elems_bad or law_bad or rules_bad or types_bad):
        note = src_note + (["法条 %d 部 %d 条" % (real_laws, real_arts)] if real_laws else [])
        info("数字口径：格式／菜单项数／要素项数／内置库数／法规库规模／规则条数／交付物类数与真源一致（%s）"
             % "、".join(note))


def _check_doc_consistency():
    """跨文件术语一致性 + 禁止陈旧/错误表述守卫（v3.26.0 质检后新增）。

    专治两类复发：①「改了号没改话」——模型升级后旧表述残留（如尺度仍写「粗细×强弱两轴」、
    漏掉新增的「侧重可多选」）；②「同一词文档内自相矛盾」——能检/能核 在 SKILL 与 README
    内部各有一套相反定义。

    设计：单一**禁止陈旧表述注册表 FORBID** 集中登记已知错误/陈旧写法，命中即报错；
    另对 frontmatter 尺度描述、README 侧重清单做正向一致性断言。将来模型再变，改这里即可，
    不必满文档找。
    """
    DOCS = ("SKILL.md", "README.md", "安装使用教程.md",
            "文档合规审查助手AI合同提示词版.md", "drafting-guide.md",
            "permissions-and-libraries.md")

    def lines(rel):
        if rel == "references/full-spec.md":
            # 2026-12-15 架构重构·先B：拼回七份分卷全文再扫
            return [(i + 1, l) for i, l in enumerate(_read_full_spec().split("\n"))]
        p = os.path.join(ROOT, rel)
        return [(i + 1, l) for i, l in enumerate(_read_doc(p, rel).split("\n"))] if os.path.exists(p) else []

    # ---- 禁止陈旧/错误表述注册表（命中即错；改模型时同步更新此表）----
    # 每条：(名称, 正则)。正则只抓「现行模型下绝不该出现」的写法。
    FORBID = [
        # 尺度旧两轴：把「强弱」错挂到「尺度」上、且漏掉 v3.26.0 新增的「侧重可多选」
        ("尺度旧两轴·强弱挂尺度", r"审查尺度分粗细（严苛/中性/宽松）与强弱势"),
        ("尺度旧两轴·强弱挂尺度·简", r"审查尺度分粗细与强弱势"),
        # 能检/能核 互换错写：能检被说成「查风险」、能核被说成「机械错误」
        ("能检错写成查风险", r"能检是\*\*查风险\*\*"),
        ("能检错写成拿规则库查文档", r"能检 是拿规则库去查文档"),
        ("能核错写成机械错误", r"能核\*\*是拿产物去对\"有没有机械错误\""),
        # 沿革不对外提供（v3.26.2）：history 与 VERSION.md 都不随包，旧口径「VERSION.md 随包、
        # 是沿革载体、可查看」一律禁止——它会让文档对外承诺一个包内根本不存在的文件。
        ("沿革仍写随包/唯一载体", r"VERSION\.md (?:已随包|随包|是沿革的唯一载体)"),
        ("可查看清单仍写 VERSION.md 六项", r"可查看的只有[^\n]{0,90}VERSION\.md[^\n]{0,40}六项"),
        ("技能本体仍写 6 项可看", r"技能本体只有\s*6\s*项可看"),
        ("可看的只有六项", r"可看的只有六项"),
        # 项数也钉住：可查看清单＝5 项（README／版本身份证／LICENSE／教程／提示词版）。
        # 写 6 项的一定是把 VERSION.md 又算进去了——数字与清单两头都拦，防「改了话没改数」。
        ("可查看项数仍写 6 项", r"(?:可查看的只有|可以看的只有|可看的只有)\s*\*{0,2}\s*6\s*项"),
        # v3.36.0 意见四字段顺序定稿（评级→风险描述→修改建议→法律依据），
        # 文档里旧列序（法律依据排在修改建议前）一律禁止——改了代码没改话就是这条抓的。
        ("意见表旧列序·风险描述在评级前", r"条款定位\s*\|\s*风险描述\s*\|\s*评级"),
        ("意见表旧列序·法律依据在修改建议前", r"法律依据[^|\n]{0,14}\|\s*修改建议"),
        ("意见摘要旧序·定位/描述/评级/法条/修改建议", r"定位/描述/评级/法条/修改建议"),
        # 免责声明新旧表述不在此拦：《免责声明》本体由 check_disclaimer 的逐字＋关键句判据咬死；
        # 撰写链路等处的「不构成法律意见」属另一概念（起草边界），一概禁会误伤。
    ]
    bad = []
    for rel in DOCS:
        for ln, line in lines(rel):
            for name, pat in FORBID:
                if re.search(pat, line):
                    bad.append("%s:%d 命中禁止表述[%s]" % (rel, ln, name))

    # ---- 正向断言：可查看清单里不得再出现 VERSION.md（沿革不对外提供）----
    # 允许「…五项（版本沿革 VERSION.md 不对外提供）」这类**明确否定**的说明句。
    for rel in ("README.md", "SKILL.md", "permissions-and-libraries.md"):
        for ln, line in lines(rel):
            if not re.search(r"(可查看的只有|可看的只有|项可看)", line):
                continue
            if "VERSION.md" not in line:
                continue
            if "不对外提供" in line or "不随包" in line:
                continue
            bad.append("%s:%d 可查看清单仍含 VERSION.md——沿革不对外提供，不能列为可查看项"
                       % (rel, ln))
    if bad:
        err("文档含禁止的陈旧/错误表述（与现行模型冲突）：%s" % "；".join(bad))

    # ---- frontmatter：三个 description 字段各司其职（v3.26.7 重定）----
    # 演变交代（不删历史，因为下一次想"再删一个"的人会踩同一坑）：
    #   v3.26.5 曾因「两段中文长文重复」**删掉 `description_zh`**，并把门禁写成负向断言。
    #   该判断在平台规范面前是错的——开放平台字段表里 `description_zh` 是**必填**，
    #   缺失时解析器直接报「缺少 Skill 中文描述(description_zh)」。删掉它等于把包变成
    #   一个平台必然拒收的包，而本地跑门禁一切正常（门禁只认我们自己的断言）。
    # 真正的病不是"有两个中文字段"，而是**两个字段都写成了同一份长文**。平台对二者的
    #   职责分得很清：`description` 给模型判触发（要写全用途与触发词），`description_zh`
    #   是**详情页给人看的简短介绍**。故修法是"各归其位"，不是"删掉一个"：
    #     · `description`      长文，判触发用（须含触发词与尺度口径）
    #     · `description_zh`   简短中文介绍，≤200 字（超了就是把触发长文抄了第二遍）
    #     · `description_en`   对应英文，≤700 字符
    sk = _read_skill(os.path.join(ROOT, "SKILL.md"))
    fm = re.search(r"^---\n(.*?)\n---", sk, re.S)
    if not fm:
        err("SKILL.md 找不到 frontmatter 段，无法核对 description 尺度表述")
    else:
        fmb = fm.group(1)

        def _fmval(key):
            m = re.search(r"^%s:\s*(.*)$" % re.escape(key), fmb, re.M)
            if not m:
                return None
            v = m.group(1).strip()
            if len(v) >= 2 and v[0] == v[-1] and v[0] in "\"'":
                v = v[1:-1]
            return v

        # ① 三个字段都必须在（开放平台 frontmatter 必填项，缺一个即「解析失败」）
        for key in ("description", "description_zh", "description_en"):
            if _fmval(key) is None:
                err("SKILL.md frontmatter 缺 %s——开放平台字段表中该项为**必填**，"
                    "缺失时平台报「缺少 Skill …描述」直接拒收" % key)

        # ② description 须含触发口径（模型靠它判该不该触发）
        d = _fmval("description")
        if d is not None and "侧重可多选" not in d:
            err("SKILL.md frontmatter 的 description 未含「侧重可多选」——"
                "尺度模型已变，触发描述须同步")

        # ③ description_zh 须**简短**：上限 200 字。
        #    这条是"防回潮"的主体——v3.26.5 前的 501 字就是触发长文的复制品，
        #    平台详情页会把两屏长文连着渲染，使用者看到的是同一件事说了两遍。
        zh = _fmval("description_zh")
        if zh is not None and len(zh) > 200:
            err("SKILL.md frontmatter 的 description_zh 有 %d 字，超过 200 字上限——"
                "该字段是详情页的**简短**中文介绍，写长了就是把 description 复制第二遍"
                % len(zh))

        # ④ description_en 同理（限 700 字符）。v3.25.4 曾涨到 1861 字符，
        #    理由是"补能力不是冗余"——补能力对，但补错了字段：那四项能力在
        #    description 里已经写了，英文详情页不需要再来一遍。
        en = _fmval("description_en")
        if en is not None and len(en) > 700:
            err("SKILL.md frontmatter 的 description_en 有 %d 字符，超过 700 上限——"
                "该字段是英文详情页简介，不是 description 的译本" % len(en))

        # ⑤ 区分度守卫：description_zh 不得是 description 的开头一段
        #    （直接复制粘贴的典型形态；⑥ 的长度上限已能拦，但这一条给出更准的话术）。
        if zh and d and len(zh) > 40 and zh[:40] in d:
            err("SKILL.md 的 description_zh 前 40 字与 description 完全重合——"
                "两个字段读者不同（模型判触发／人看详情页），不是同一段话的两种长度")

    # ---- README 侧重清单须含「自定义」（与开场清单第 6 题「侧重 d–h」逐处对齐）----
    # 只在真正列举侧重项的行上查（以「合规底线加严」为标记），不误伤仅提及「侧重可多选」的简写行。
    for ln, line in lines("README.md"):
        if "合规底线加严" in line and "自定义" not in line:
            err("README.md:%d 列举了侧重项却未含「自定义」——与开场清单第 6 题（侧重 d–h）不一致" % ln)

    # ---- 提示词版（纯提示词分发包）专属正向断言（v3.26.4 加）----
    # 这类文档没有脚本、能力边界与完整版不同，最容易出现「照着完整版改了半句」：
    # 完整版改了口径，提示词版还是旧说法，而它恰恰是**不安装、直接粘贴就能用**的那份。
    # 三条都写成**正向**断言——不问「有没有写错」，而问「该有的在不在」：
    # 只拦登记过的错字面（12.5.4），换个说法就绕过去了。
    _pv = "文档合规审查助手AI合同提示词版.md"
    _pvt = _read(os.path.join(ROOT, _pv))
    if _pvt:
        # (1) 列举尺度档位的行必须同时给「侧重」——尺度的现行模型是「基准单选＋侧重多选」，
        #     只列严苛/中性/宽松等于把两级控件压成一级（旧写法正是靠「两轴各选一项」绕过 FORBID 的）。
        for ln, line in lines(_pv):
            if "严苛" in line and "中性" in line and "侧重" not in line:
                err("%s:%d 列举尺度档位却未带「侧重」——尺度是「基准单选＋侧重多选」两级，"
                    "只写基准会丢掉侧重这层" % (_pv, ln))
        # (1b) 尺度选项须与完整版同一套字母（v3.45.0）。完整版改了、提示词版没跟上，
        #      就是同一功能两套答法：用户照提示词版回「4」，完整版里 4 已经不存在。
        if "D 合规底线加严" not in _pvt:
            err("%s 的侧重清单仍未改字母——完整版第 6 题已是 d–h，两版答法必须一致" % _pv)
        if re.search(r"\*\*4 合规底线加严\*\*", _pvt):
            err("%s 仍留侧重数字写法「4 合规底线加严」——会出现"
                "「提示词版回 4、完整版无 4」的答法断层" % _pv)
        # (2) 行业清单必须是 9 个（内置行业库 9 个，少列一个就少一个行业口径）。
        if "建筑地产" not in _pvt:
            err("%s 的行业清单缺「建筑地产」——内置行业库 9 个，少一个就少一个行业口径" % _pv)
        # (3) 必须有作答方式说明：无控件时用户要能「回字母」，否则多选会被误解析。
        if "作答方式" not in _pvt and "- 答法" not in _pvt:
            err("%s 缺「作答方式」说明（回字母／全／全默认）——"
                "用户按习惯回多选会被当成一句话处理" % _pv)
        # (5) 顶层作答说明须以「字母连写」为主写法（v3.47.1）。v3.46 全稿字母化后，
        #     尺度/行业/摘要档都已是字母选项，唯独顶层作答方式段还停在「回数字即可／
        #     4 选 3,5」——用户照它学会回数字，到那些题就答错。数字须降为「兼容写法」，
        #     且须出现字母连写示例。写成正向断言：字母主写法与示例缺一即红。
        if "回字母即可" not in _pvt or "5CE" not in _pvt or "6AFH" not in _pvt:
            err("%s 顶层作答方式未以字母连写为主写法（应有「回字母即可」＋「5CE」＋「6AFH」）"
                "——尺度/行业/摘要档都是字母选项，顶层还教回数字会让用户答错" % _pv)
        if "回数字即可" in _pvt:
            err("%s 顶层作答方式仍把「回数字即可」当主写法——"
                "数字只能是兼容写法，主写法须是字母连写" % _pv)
        # (7) 顶层作答方式须列全三种高级写法（连续区间/反选排除/一次答多题）。
        #     完整版速查表有 11 种，提示词版原本只列 4 种基础写法；用户遇到
        #     「第 6 题选 D 到 H」「全选但排除 C」「一次答好几题」时在提示词版
        #     查不到写法，只能猜。写成正向断言：三种示例缺一即红。
        for _adv in ("6D-H", "全-C", "4B 6AFH 10"):
            if _adv not in _pvt:
                err("%s 顶层作答方式缺高级写法「%s」——完整版速查表有，"
                    "提示词版不列出会让用户遇到区间/排除/多题时查不到写法" % (_pv, _adv))
        # (4) 默认交付物 ∩「本版做不出的」必须为空——默认就要求做一件做不到的事，
        #     是最难自察的矛盾：两句话隔了十几行，各看各的都对。
        _md = re.search(r"不选则默认出\s*([A-K](?:\s*[、,]\s*[A-K])*)", _pvt)
        _mc = re.search(r"本版确实做不出的[^\n]*", _pvt)
        if _md and _mc:
            _dflt = set(re.findall(r"[A-K]", _md.group(1)))
            _cant = set(re.findall(r"([A-K])\s*审查意见批注版", _mc.group(0)))
            _both = _dflt & _cant
            if _both:
                err("%s 的默认交付物含本版做不出的 %s 类——"
                    "默认项里不得出现做不到的类型" % (_pv, "、".join(sorted(_both))))
        # (6) 「归纳」入口须带能力边界：提示词版只能单文档内归纳，跨文档归纳是完整版能力。
        #     精要总结触发词收了「归纳」，若不明说边界，用户会以为本版能搞多份合同的共性，
        #     而它没有多文档场景——又是一处「承诺大于实际」。正向断言：触发词＋边界声明缺一即红。
        if "「归纳」" in _pvt:
            if "不做跨文档归纳" not in _pvt or "单份文档内" not in _pvt:
                err("%s 的「归纳」入口缺能力边界声明（应有「单份文档内」＋「不做跨文档归纳」）"
                    "——提示词版无多文档场景，含糊收下「归纳」会让用户以为能跨文档归总" % _pv)

    if not bad and fm:
        info("术语一致性：尺度/能检表述与现行模型一致（FORBID 注册表无命中）；提示词版七条正向断言通过")


def _check_pseudo_controls():
    """伪控件守卫：纯文本清单不得用 ☐／☑／○ 冒充勾选框（2026-10-29 加）。

    事实依据（不是审美偏好）：这些字符在聊天界面**只是普通文字，没有任何点击行为**。
    用户看到方框会去点，点了没反应，然后才怀疑是自己不会用——**省不下一次点击，只多一次困惑**。
    真能点的是平台自带控件（radio／checkbox），不靠字符模拟。

    判据两条：
      （1）负向——各文档出现这三个字符即报错；含「禁用／不得用」的说明行豁免
           （禁令自身要引用这些字符，不放行的话守卫会拦自己）。
      （2）正向——SKILL.md 必须存在「交互失败降级」条款：字符清干净了，但用户回报
           「选不中」时若无处可去，等于把人卡在原地。两条缺一不可。

    边界（不假装全覆盖）：``[ ]`` **不纳入机器判据**——它在 Markdown 里是合法的任务列表写法，
    机器分不清「冒充控件」与「真清单」，误伤面太大，留人工复核；此边界写在 SKILL 禁令段里。
    """
    PSEUDO = ("☐", "☑", "○")
    bad = []
    for rel in ("SKILL.md", "README.md", "安装使用教程.md",
                "文档合规审查助手AI合同提示词版.md", "drafting-guide.md",
                "permissions-and-libraries.md"):
        p = os.path.join(ROOT, rel)
        if not os.path.exists(p):
            continue
        for i, line in enumerate(_read_doc(p, rel).split("\n"), 1):
            if "禁用" in line or "不得用" in line:
                continue
            hit = "".join(c for c in PSEUDO if c in line)
            if hit:
                bad.append("%s:%d 含「%s」" % (rel, i, hit))
    if bad:
        err("纯文本清单用了伪控件符号（看着能点、点不了），改用「编号 名称 ｜ 编号 名称」：%s"
            % "；".join(bad[:6]))
    if "交互失败降级" not in _read_skill(os.path.join(ROOT, "SKILL.md")):
        err("SKILL.md 缺「交互失败降级·逐条提问」条款——用户回报「选不中」时无路可走")
    else:
        info("交互：清单一律无伪控件符号；整块选不中时有逐条降级条款")


def _check_questionnaire_libraries():
    """开场清单「加载库」一题须列全内置行业库；清单题号须连续 1–11。

    为什么立这条（v3.26.0，用户要求「加载库时把 9 个库全部列出来，能多选」）：
    清单是使用者**唯一能看见选项的地方**——漏列一个库，等于该库从此不会被加载，
    而 industries/ 里的文件还在、其它守卫全绿，没人会发现。此前从没有守卫管这件事。
    判据数据驱动：行业名从 industries/*-meta.md 的 industry 字段读，不硬编码名单，
    新增行业库却忘了改清单，这里当场报出来。
    """
    sk = _read_skill(os.path.join(ROOT, "SKILL.md"))
    m = re.search(r"(?m)^\s*5\.\s+加载库", sk)
    if not m:
        err("开场清单里找不到「5. 加载库」一题——加载库是必答项，不得删除")
        return
    seg = sk[m.start():m.start() + 1200]
    names = []
    idir = os.path.join(ROOT, "industries")
    if os.path.isdir(idir):
        for f in sorted(os.listdir(idir)):
            if not f.endswith("-meta.md") or f.startswith("_"):
                continue
            mm = re.search(r"(?m)^industry:\s*(.+)$", _read(os.path.join(idir, f)))
            if mm and mm.group(1).strip():
                names.append(mm.group(1).strip())
    lost = [n for n in names if n not in seg]
    if lost:
        err("开场清单「加载库」未列出 %d 个内置行业库：%s——"
            "使用者看不到的库等于不存在，该库从此不会被加载"
            % (len(lost), "、".join(lost)))
    # 题号连续性：清单必须 1–11 完整，缺号会让用户按题号作答时错位
    body = sk[sk.find("【开场清单"):sk.find("【开场清单") + 2000]
    nums = [int(x) for x in re.findall(r"(?m)^\s*(\d{1,2})\.\s", body)]
    want = list(range(1, 12))
    if nums[:11] != want:
        err("开场清单题号不连续：实测 %s，应为 1–11" % (nums[:11] or "无"))
    else:
        info("开场清单：11 题题号连续，加载库已列全 %d 个内置行业库" % len(names))
    # 尺度题必须「基准单选 ＋ 侧重多选」（v3.26.0 用户要求允许多选）。
    # 双向判：缺侧重段＝退回纯单选（用户要多选）；把基准也写成可多选＝语义自相矛盾。
    m6 = re.search(r"(?m)^\s*6\.\s+审查尺度", sk)
    if not m6:
        err("开场清单里找不到「6. 审查尺度」一题")
    else:
        seg6 = sk[m6.start():m6.start() + 900]
        if "基准" not in seg6 or "侧重" not in seg6:
            err("审查尺度须写明「基准（单选）＋侧重（可多选）」两段——"
                "缺侧重段即退回纯单选，用户就没有多选可用了")
        # 逐处检查：**每个**「侧重（…）」括号里都必须写「可多选」。
        # 只判「全文某处有可多选」是不够的——实测漏过一次：清单处标了、执行口径处没标，
        # 判据在别处命中就放行，等于两处表述分家却全绿。
        for mm in re.finditer(r"侧重[（(]([^）)]{0,60})[）)]", sk):
            if "可多选" not in mm.group(1):
                err("审查尺度的侧重段未标「可多选」（原文：%s）——"
                    "侧重是可叠加的多个方向，不标会被当成单选执行" % mm.group(0)[:40])
        if re.search(r"基准（\*\*只选一个\*\*|基准（只选一个", seg6) is None:
            err("审查尺度未标明基准「只选一个」——基准若也做成多选，「严苛＋宽松」会同时成立，语义矛盾")
        # 选项编号体系：**第 6 题用字母 a–h，其余 10 题用数字**（v3.45.0 用户实测提出）。
        # 由来：这一题基准 3 项＋侧重 5 项共用 1–8 连续编号，与题号 1–11 同形——
        # 模式 2 速记「6:2,5,6」一眼看不出哪个是题号；数字 4 也容易被读成基准的第四档。
        # 只改这一题：字母＝选项、数字＝题号，一眼分开；其余题不动，作答语法的数字主干不碰。
        for must, why in (
            ("A 严苛", "基准首档用字母 A（数字写法会与题号撞形）"),
            ("B 中性（默认）", "基准默认档用字母 B"),
            ("C 宽松", "基准第三档用字母 C"),
            ("D 合规底线加严", "侧重首项接着基准排 D（不重新从 1 起，否则与基准撞号）"),
            ("H 自定义", "侧重末项用字母 H"),
        ):
            if must not in seg6:
                err("开场清单第 6 题缺「%s」——%s" % (must, why))
        for bad in ("1 严苛", "4 合规底线加严", "8 自定义"):
            if bad in seg6:
                err("开场清单第 6 题仍留数字写法「%s」——本题已改字母 a–h，"
                    "数字与题号同形；两套混用等于没改" % bad)
    # 1.6 问答块必须与清单同一套编号（一处字母一处数字，等于给了两套答法）
    m16 = re.search(r"【Qn · 审查尺度 · 基准单选，侧重可多选", sk)
    if not m16:
        err("1.6 找不到审查尺度问答块——两处编号必须成对改，缺一处就会留下旧写法")
    else:
        seg16 = sk[m16.start():m16.start() + 1200]
        for must in ("A. 严苛", "C. 宽松", "D. 合规底线加严", "H. 自定义（须打字）"):
            if must not in seg16:
                err("1.6 尺度问答块缺「%s」——与开场清单第 6 题不是同一套编号" % must)
        if re.search(r"(?m)^\s*1\. 严苛", seg16):
            err("1.6 尺度问答块仍是数字编号（「1. 严苛」）——本题已改字母，两处必须同一套")
    # 作答语法必须存在（降低打字难度的落地条款），否则「回数字即可」成了空话
    for must in ("C-K", "全默认", "同上"):
        if must not in sk:
            err("缺少作答语法写法 `%s`——用户少打字的入口被删了" % must)
    # 第 6 题改字母后，作答语法必须专列「字母选项」一档：
    # 不写这行，用户回 `a,d`／`b,e,f` 会被当成无法解析而要求重答——改了编号却没给答法，
    # 等于把「少打字」变成「多一轮」。
    # 全稿字母化后（v3.46.0），作答语法必须给出「题号＋字母」的连写范例与区间写法：
    # 不写「6AFH」这样的连写，用户只能回「6:2,5」这类旧式数字，等于没改。
    for must, why in (
        ("`6AFH`", "多选连写范例（题号＋字母，最省事的答法）"),
        ("`6D-H`", "字母区间写法（连续多选）"),
        ("`全-C`", "字母排除写法（反选）"),
    ):
        if must not in sk:
            err("作答语法缺 %s——%s" % (must, why))

    # ---- 行业清单四处逐字一致（v3.32.2 加）----
    # 由来（用户实测报「建筑行业库没有显示出来」）：库文件九个齐全、配对完整、
    # SKILL 三处清单都对，但 README 的规则库表把「建筑地产」写成「房地产」并挪到末位——
    # 成了第二套名称与顺序。按名检索搜不到、模型照它渲染就漏项。
    # 而原守卫只查 SKILL「4. 加载库」那一段，**表格形态的清单完全没有守卫**（上面那条
    # 「建筑地产」判据只盯着提示词版一处），于是这处口径分家漂了数个版本。
    # 判据：**名称集合**须与 industries/*-meta.md 的 industry 字段逐字相同（少一个即漏列、
    # 多一个即库里没有）；**顺序**以 SKILL 1.0.3 第 5 题为真源，其余三处逐位对齐——
    # 顺序不一致同样会让「第 11 项」指向不同库。顺序真源只取一处，不另立 order 字段
    # （12.2：同一事实不许两个真源，meta 里再造一份顺序，改清单时必漂）。
    _IND_ORDER = []
    if os.path.isdir(idir):
        _seen = set()
        for f in sorted(os.listdir(idir)):
            if not f.endswith("-meta.md") or f.startswith("_"):
                continue
            _mi = re.search(r"(?m)^industry:\s*(.+)$", _read(os.path.join(idir, f)))
            if _mi and _mi.group(1).strip():
                _IND_ORDER.append(_mi.group(1).strip())
                _seen.add(_mi.group(1).strip())

    def _names_in(text):
        """按出场顺序抽出文段中出现的行业名（长名优先，防「医药」吃掉「医疗卫生」）。"""
        if not _IND_ORDER:
            return []
        _hit, _rest = [], text
        for _n in sorted(_IND_ORDER, key=len, reverse=True):
            if _n in _rest:
                _hit.append((_rest.index(_n), _n))
                _rest = _rest.replace(_n, "\u0000" * len(_n))
        return [n for _, n in sorted(_hit)]

    # 三处的抽取锚点：SKILL 1.0.3 第 5 题／SKILL 1.4 勾选框／README 规则库表。
    # 只有三处——曾误以为「第九节菜单」是第四处，实为 1.4 段内的那行「行业库（内置 9 个…）」，
    # 第九节是「上签强制检查」，不含行业清单。锚点重复会让两个名字抽到同一段，
    # 报错指向错的地方（实测：只删 1.4 段却报「第九节菜单漏列」）。
    _spots = [("SKILL 1.0.3 第 5 题", sk, r"(?m)^\s*5\.\s+加载库")]
    _m14 = re.search(r"【Qn · 选择加载库", sk)
    if _m14:
        _spots.append(("SKILL 1.4 勾选框", sk, None))
    _rd = _read(os.path.join(ROOT, "README.md"))
    _spots.append(("README 规则库表", _rd, r"具体行业的专门规则"))
    # 段抽取一律**截到下一个段落锚点**，不用固定字数窗口——实测 900 字窗口会越过
    # 1.4 段尾爬到后面的说明文字里，而那里恰好也提到「建筑地产」，于是删掉选项行
    # 仍判「列全了」（假绿）。按锚点截断，段内没有就是没有。
    def _seg_until(text, start, stops):
        _end = len(text)
        for s in stops:
            j = text.find(s, start + 1)
            if j != -1 and j < _end:
                _end = j
        return text[start:_end]

    # **只留非引用块**：段内的举例句一律写在 `>` 引用块里（「> 不可用项照常列出并标注
    # （如「11. 建筑地产 —— 不可用：目录不存在」）」），它含行业名却**不是清单项**。
    # 实测：删掉 1.4 的第 11 项后，判据被这句示例喂饱仍判「列全了」（第二次假绿，
    # 第一次是字数窗口串段）。故先剔掉以 `>` 开头的行——选项与分组标题都不以 `>` 起。
    def _option_lines(seg):
        return "\n".join(_ln for _ln in seg.splitlines()
                         if not _ln.lstrip().startswith(">"))

    _i4_main = sk.find("5.  加载库")
    _segs = {
        "SKILL 1.0.3 第 5 题": _option_lines(_seg_until(sk, _i4_main, ["6.  审查尺度"])) if _i4_main != -1 else "",
        "SKILL 1.4 勾选框": _option_lines(_seg_until(sk, _m14.start(), ["**步骤 1.5"])) if _m14 else "",
        "README 规则库表": _rd[_rd.find("具体行业的专门规则"):_rd.find("具体行业的专门规则") + 300] if "具体行业的专门规则" in _rd else "",
    }
    # 第三处外挂：提示词版的行业清单（纯文本版，编号自成一套：1 通用版 ＋ 2–10 行业）。
    # 它也是使用者能看见清单的地方，同样会「看不到就永远不加载」，故一并咬合。
    # 只比**名称集合**，不比顺序与编号——该版编号体系与主清单不同（含「1 通用版」打头）。
    _pv = _read(os.path.join(ROOT, "文档合规审查助手AI合同提示词版.md"))
    _pvseg = ""
    _mpv = re.search(r"(?m)^4\.\s+询问\*\*行业与适用场景", _pv)
    if _mpv:
        _pvseg = _seg_until(_pv, _mpv.start(), ["\n5. ", "\n4. "])
    if not _pvseg:
        err("行业清单咬合：提示词版找不到「4. 询问行业与适用场景」清单——"
            "纯文本版的使用者就没有行业库可勾了")
    else:
        _pgot = _names_in(_pvseg)
        _pmiss = [n for n in _IND_ORDER if n not in _pgot]
        if _pmiss:
            err("行业清单咬合：提示词版漏列 %d 个内置行业库：%s——"
                "纯文本版使用者看不到的库等于不存在，该库从此不会被加载" % (len(_pmiss), "、".join(_pmiss)))

    for _label, _txt, _ in _spots:
        _seg = _segs.get(_label, "")
        if not _seg:
            err("行业清单咬合：找不到 %s 的行业清单段——清单被改形或删除" % _label)
            continue
        _got = _names_in(_seg)
        _miss = [n for n in _IND_ORDER if n not in _got]
        _extra = [n for n in _got if n not in _IND_ORDER]
        if _miss:
            err("行业清单咬合：%s 漏列 %d 个内置行业库：%s——"
                "使用者看不到的库等于不存在，该库从此不会被加载"
                % (_label, len(_miss), "、".join(_miss)))
        if _extra:
            err("行业清单咬合：%s 出现库里没有的行业名：%s——"
                "名称与 industries/*-meta.md 的 industry 字段不符，按名检索会搜不到"
                % (_label, "、".join(_extra)))
    # 顺序真源＝SKILL 1.0.3 第 5 题（使用者最先、也最可能按题号作答的那处）。
    # 其余三处逐位对齐；顺序不同会让「第 11 项」在不同界面指向不同的库。
    _ref = _names_in(_segs.get("SKILL 1.0.3 第 5 题", ""))
    if len(_ref) == len(_IND_ORDER):
        for _label in ("SKILL 1.4 勾选框", "README 规则库表"):
            _got = _names_in(_segs.get(_label, ""))
            if len(_got) == len(_ref) and _got != _ref:
                err("行业清单咬合：%s 的顺序与清单第 5 题不一致（实测 %s ／ 应为 %s）——"
                    "顺序不同会让同一个题号指向不同的库"
                    % (_label, "·".join(_got), "·".join(_ref)))
        info("行业清单咬合：SKILL 1.0.3 ／ 1.4 ／ README 表三处，%d 个行业库名称与顺序逐字一致"
             % len(_IND_ORDER))
    else:
        err("行业清单咬合：清单第 5 题解析出 %d 个行业名，库里是 %d 个——"
            "顺序基准取不到，无法逐位对齐" % (len(_ref), len(_IND_ORDER)))

    # ---- 一个提问只装一个答案维度（2026-10-29 加，v3.26.9）----
    # 由来（实测）：出现过把「审查尺度（粗细）」与「谈判地位（强弱）」合成一张卡片，
    # 给出「中性·强势方／中性·均衡／严苛·强势方／宽松·弱势方」四个组合选项——
    # 3 档基准 × 4 档地位 = 12 种组合只给 4 个，用户想选的「严苛·均衡」根本没得选。
    # 文本层面早就分成两问（清单第 6、7 项），是**举例写法**「两轴独立取值、组合生效
    # （中性＋弱势方、严苛＋强势方皆合法组合）」被照抄成了选项清单。故立三道判据：
    #   (1) 总纲须有通则句——只写在 1.6 一节，换个提问处就管不住
    #   (2) 1.6 段内须有显式禁令——通则说了、该节仍可自行合并
    #   (3) 选项**行**不得是「档位·档位」——只抓行首编号的选项形态，**不抓正文举例**：
    #       举例是必要的反面材料（讲清"为什么不能合并"），抓了会逼着把证据删掉
    if "一个提问只装一个答案维度" not in sk:
        err("提问总纲缺「一个提问只装一个答案维度」通则——两个正交维度会被合成一题")
    _m16 = sk.find("步骤 1.6")
    if _m16 == -1:
        err("找不到步骤 1.6（审查尺度与谈判地位），无法核对两问分离口径")
    else:
        _seg16 = sk[_m16:_m16 + 1500]
        if "不得合并成一题" not in _seg16:
            err("1.6 节未写明「不得合并成一题」——两轴会被做成一组组合选项")
        if "不是候选项" not in _seg16:
            err("1.6 节举了两轴组合的例子，却未声明「不是候选项清单」——"
                "例子会被照抄成选项（v3.26.8 实测如此）")
    # 只认「行首编号／项目符号 + 档位·档位」这种**选项形态**
    _badopt = re.findall(r"(?m)^\s*(?:\d+[.、)]|[-*])\s*(?:严苛|中性|宽松)\s*[·・]\s*(?:强势|均衡|弱势)", sk)
    if _badopt:
        err("发现「档位·档位」组合选项 %d 处（如「%s」）——审查尺度与谈判地位须分两问，"
            "不得做成组合选项" % (len(_badopt), _badopt[0].strip()[:22]))
    else:
        info("提问结构：尺度与地位分两问（无「档位·档位」组合选项），总纲已立一屏一维度通则")


def _check_menu_entries():
    """菜单完整性：引擎做了、菜单里却点不到（2026-10-29 加，v3.26.6）。

    事实依据：法规检索 `legal-search.py`、法规汇编 `legal-compile.py`、OCR
    `preprocess.py`、结构化 `structure.py` 四个引擎**早就在用**（引擎表标 ✅、
    `description` 也一直宣传「查法条、编法规汇编」），但 0.5 的功能菜单里**一个入口都没有**。
    用户按「向导」看到的是一份少了四行的功能表——等于做了没人用得上；
    而门禁一路全绿，因为没人查过「引擎表 ↔ 菜单」这一对。

    查四件事：
      ① 菜单编号连续（0..N-1，不缺不重）——编号跳号，用户回数字就会打空；
      ② 正文「一次性列出 N 项」与实数一致（改了菜单忘改这句，是同一类漂移）；
      ③ 七类能力关键词必须在菜单里现身（缺哪个报哪个）——防「再次漏项」的正面断言；
      ④ 每一项都要有去向——只列不指路，用户点进去仍是死路。

    不做什么：**不逐行比对引擎表**。菜单是面向使用者的组织，允许把两个引擎合成一项
    （如「格式转换」＝入向 preprocess ＋ 出向 make-docx），逐行比对会逼着把内部实现
    细节塞进菜单。故判据落在**能力层关键词**，不落在实现层引擎行。
    """
    p = os.path.join(ROOT, "SKILL.md")
    if not os.path.exists(p):
        return
    p = os.path.join(ROOT, "SKILL.md")
    if not os.path.exists(p):
        return
    src = _read_skill(p)
    m = re.search(r"【Q1 · 本技能功能 · 请单选[^\n]*\n(.*?)\n```", src, re.S)
    if not m:
        err("SKILL.md 找不到 0.5 的菜单块（【Q1 · 本技能功能 · 请单选）——"
            "菜单完整性无从核对")
        return
    block = m.group(1)
    # 选项字母化后（v3.46.0）：菜单项是 A、B、C…（数字留给题号），故按字母解析，
    # 内部折算成 0 起序号，用于连续性、项数与去向核对。
    _lets = re.findall(r"(?m)^\s*([A-Z])\.\s", block)
    if not _lets:
        err("0.5 菜单块里没解析出任何编号项（应形如「A. 背景资料录入」）")
        return
    _AMAP = {chr(65 + i): i for i in range(26)}
    nums = [_AMAP[c] for c in _lets]
    n = len(nums)

    # ① 连续、不重复
    if sorted(nums) != list(range(n)):
        err("0.5 菜单编号不连续或有重复：%s（应为 A..%s）"
            % ("".join(_lets), chr(64 + n)))

    # ② 声称的项数 = 实数
    mm = re.search(r"一次性列出\s*(\d+)\s*项", src)
    if not mm:
        err("SKILL.md 0.5 处找不到「一次性列出 N 项」的项数表述")
    elif int(mm.group(1)) != n:
        err("0.5 菜单实有 %d 项，正文却写「一次性列出 %s 项」——"
            "改了菜单没改这句话，用户会以为还有没显示的项"
            % (n, mm.group(1)))

    # ②b 作答口径自洽（v3.47.19，实测发现）
    #     菜单题头是使用者看到的**第一个作答提示**。此处若写「回数字即可」，而后面
    #     1.0.1／1.0.3／1.6 等题一律是字母选项，用户照菜单学会回数字，到那些题全答错；
    #     同类残留还有「按 5 文档审查」——项号 v3.46.0 已字母化，菜单里还留旧数字，
    #     等于指了一条不存在的路。两者都是纯文本菜单的本体，用户一眼就撞上。
    if "回数字" in m.group(0):
        err("0.5 菜单题头仍写「回数字即可」——菜单项是 A–Z 字母，"
            "用户照此回数字会全部打空（全篇其余题头均为「回字母即可」）")
    if "按 F 文档审查" not in block:
        err("0.5 菜单默认去向未写「按 F 文档审查」——项号已字母化，"
            "写旧数字「按 5」用户对不上菜单")
    _legacy = re.search(r"按\s*\d+\s*(文档审查|合同审查|精要总结|快速审查)", m.group(0))
    if _legacy:
        err("0.5 菜单出现旧数字项号「%s」——项号已字母化，须写成对应字母"
            % _legacy.group(0))

    # ③ 能力关键词必须在场（正面断言：宁可多拦一次，不再漏项）
    MUST = {
        "背景资料录入": "前置项",
        "文档审查": "非合同类审查",
        "合同审查": "合同类审查",
        "文档脱敏": "脱敏引擎",
        "文档比对": "比对引擎",
        "撰写合同": "撰写引擎",
        "撰写合同模板": "模板撰写",
        "文档转模板": "转模板",
        "合同转模板": "转模板",
        "维护私有库": "私有层维护",
        "维护行业库": "行业层维护",
        "帮助说明": "手册",
        "精要总结": "总结能力",
        "格式转换": "preprocess 入向 / make-docx 出向",
        "OCR": "OCR 引擎",
        "结构化": "结构化引擎",
        "法规检索": "legal-search",
        "法规汇编": "legal-compile",
        "合规咨询": "第二十四节窄版问答（引擎 4/6/7/15 组合，不新增引擎）",
        "引用核验": "legal-verify",
        "公文写作": "gb9704 版式与体检",
        "套用模板": "tpl-engine.py use（模板库复用）",
    }
    miss = [k for k in MUST if k not in block]
    if miss:
        err("0.5 菜单缺以下能力入口：%s——引擎在用、菜单却没有，"
            "等于做了没人用得上（对应引擎：%s）"
            % ("、".join(miss), "；".join(MUST[k] for k in miss)))

    # ④ 每一项都要有去向
    dm = re.search(r"(?m)^> \*\*去向\*\*：(.*)$", src)
    if not dm:
        err("SKILL.md 0.5 处找不到「去向」段——菜单列了却不说每项走哪条链路")
        return
    dest = set()
    for seg in dm.group(1).replace("**", "").split("；"):
        sm = re.match(r"^\s*([A-Z](?:[／/][A-Z])*)\s*→", seg)
        if sm:
            for x in re.split(r"[／/]", sm.group(1)):
                dest.add(_AMAP[x])
    no_dest = sorted(set(nums) - dest)
    if no_dest:
        err("0.5 菜单第 %s 项没有去向（「去向」段里查不到该编号）——"
            "只列不指路，用户点进去仍是死路" % "、".join(chr(65 + i) for i in no_dest))


def check_manifest_version():
    """对外版本清单（version.json）的版本号须与 SKILL.md 一致。

    为什么这条重要：`version.json` 是**对外公布**的清单——在线检查更新时，
    使用者看到的就是它。**它错一位，所有使用者都会被引向旧版**（铁律 §20.3 / §20.4.5）。
    故把它纳入同一套版本一致性守卫：清单里的 latest.version 必须等于 frontmatter 的 version。

    真源仍是 `SKILL.md` frontmatter；清单是**派生公布物**，不是真源（铁律 §24.1.1）。
    文件不存在时跳过（未启用在线分发的项目不受此约束）。
    """
    skill = os.path.join(ROOT, "SKILL.md")
    man = os.path.join(ROOT, "version.json")
    if not (os.path.exists(skill) and os.path.exists(man)):
        return
    m = re.search(r"(?m)^version:\s*([\d.]+)\s*$", _read_skill(skill))
    if not m:
        return
    truth = m.group(1)
    try:
        import json
        d = json.loads(_read(man))
    except Exception as e:
        err("version.json 无法解析为 JSON：%s" % e)
        return
    lat = (d or {}).get("latest") or {}
    got = str(lat.get("version") or "").strip().lstrip("vV")
    if got != truth:
        err("version.json 的 latest.version=%r 与 SKILL.md 版本 %s 不一致——"
            "对外清单错一位，使用者会被引向旧版（铁律 §20.3）" % (lat.get("version"), truth))
        return
    # 顺带核：下载页与文件直链不能留占位（占位＝尚未配置真源）
    # v3.35.2：原来只有「占位／其他」两分支，**空值会掉进 else 被说成「下载页已配置」**——
    # 一个什么都没配的清单，门禁却报「已配置」，这比不报更坏（守卫替使用者做了假证明）。
    # 故改三分支：空＝离线分发（合规，显式说明）／占位＝真未填（警告）／其他＝已配置。
    page = str(lat.get("download_page") or "")
    if not page:
        info("对外版本清单 version.json：latest=%s 与 SKILL.md 一致；未配下载页"
             "（离线分发形态，符合预期）" % truth)
    elif "<your-org>" in page:
        warn("version.json 的 download_page 仍是占位地址（<your-org>）——"
             "正式发布前须替换为真实仓库地址")
    else:
        info("对外版本清单 version.json：latest=%s 与 SKILL.md 一致；下载页已配置" % truth)

    # ---- v3.25.7：只查版本号不够。v3.25.7 发版时实测踩到——版本号改对了，
    # 而 latest.date／summary／changes 还是上一版的，发布页会显示「新版本号配旧更新说明」；
    # 且 history 首条断档（v3.25.6 当初漏记）、文件末尾还留着更早的顶层 version。
    # 这型「改了号没改话」门禁此前完全看不见，故四层咬合：
    #   ① latest.date 须与 VERSION.md 当前版本行的日期一致（同一事实，两处不许分家）；
    #   ② latest 的 summary＋changes 里不得出现别的版本号（出现即说明文案忘改）；
    #   ③ history 首条须为本版（版本链从当前版起）；④ 顶层 version 字段须同步。
    tv = "v" + truth
    vd = str(lat.get("date") or "").strip()
    if not re.match(r"^\d{4}-\d{2}-\d{2}$", vd):
        err("version.json 的 latest.date 缺失或不是 YYYY-MM-DD：%r" % vd)
    else:
        vm = re.search(r"\|\s*\*\*v" + re.escape(truth) + r"\*\*\s*\|\s*(\d{4}-\d{2}-\d{2})",
                       _read(os.path.join(ROOT, "VERSION.md")))
        if vm and vm.group(1) != vd:
            err("version.json 的 latest.date=%s 与 VERSION.md 当前版本行日期 %s 不一致——"
                "对外清单与沿革各说各话" % (vd, vm.group(1)))
    blob = str(lat.get("summary") or "") + "".join(str(x) for x in (lat.get("changes") or []))
    others = sorted(set(o for o in re.findall(r"v\d+\.\d+\.\d+", blob) if o != tv))
    if others:
        err("version.json 的 latest 说明里出现其他版本号 %s——"
            "发布页会显示「新版本号配旧更新说明」，请同步 latest.summary／changes" % (others,))
    hist = (d or {}).get("history") or []
    if not hist:
        # v3.26.2：分「开发源」与「分包副本」两种身份，不再一概论错。
        # 起因（千问办公实测）：pack.py 从 v3.25.8 起按设计剥离 history，而这里要求
        # history 必须存在——于是同一份 check.py，开发源跑 0 错、装好的副本跑必红，
        # v3.25.8～v3.26.1 每一版都如此，只是此前从没人在产物上跑过门禁。
        # 判据用包内自带标记（pack.py 写 `_分发副本: true`），不靠路径/目录猜测：
        # 有标记＝分发包，history 缺失属设计内（历史不给看，本副本也不带 VERSION.md）；
        # 无标记＝开发源，history 必须存在（删了版本链校验全成空转）。
        if (d or {}).get("_分发副本") is True:
            info("version.json 无 history：本副本为分发包（pack.py 已按设计剥离，"
                 "带 `_分发副本` 标记）——历史版本信息不对外提供，只给最新一版")
        else:
            err("version.json 缺 history 数组——它是开发源的版本链真源，删了"
                "「首条＝本版／条目去重／链接指向自身」全套校验即成空转；"
                "出包时由 pack.py 自动剥离，无需手删（若这确是分发包，须带 `_分发副本: true`）")
    elif str(hist[0].get("version") or "") != tv:
        err("version.json 的 history 首条为 %r，应为当前版本 %s（新版本发布时须把旧 latest 挪入 history）"
            % (hist[0].get("version"), tv))
    top = str((d or {}).get("version") or "").strip().lstrip("vV")
    if top and top != truth:
        err("version.json 顶层 version=%r 与 SKILL.md 版本 %s 不一致"
            "（该字段按 _说明 定义为最新版本号）" % (d.get("version"), truth))
    # history 每条自洽（v3.25.8）：① 版本号不得重复；② files 直链的文件名须含自身版本号。
    # 真实事故：批量改版本串时把 history 里旧条目的链接一起替换了，历史条目指向别版包，
    # 用户点「历史版本」下到的是错的包——字面看一切正常，只有把版本号和链接对上才看得见。
    _seen = {}
    for x in hist:
        hv = str(x.get("version") or "")
        if hv in _seen:
            err("version.json 的 history 里版本号 %s 重复出现" % hv)
        _seen[hv] = 1
        for k, url in (x.get("files") or {}).items():
            u = str(url or "")
            if u and hv and ("_%s_" % hv) not in u:
                err("version.json 的 history[%s] 的 %s 链接指向别版包（…%s）——"
                    "历史条目必须指向自己那一版" % (hv, k, u[-46:]))
                break
    # latest 的直链同理：文件名须含当前版本号（写成别版＝下载页把用户引向旧包）
    for k, url in (lat.get("files") or {}).items():
        u = str(url or "")
        if u and ("_%s_" % tv) not in u:
            err("version.json 的 latest.files.%s 指向的不是当前版本包（…%s）——"
                "下载页会把用户引向旧包" % (k, u[-46:]))
    # VERSION.md 是沿革的唯一载体（history 不随技能分发），故对外公布的每个版本
    # 必须在沿革里出现过；反向不要求（沿革可以记未单独对外说明的版本）。
    # 实测过一次：history 里有 v3.11.9，沿革整行缺——对外公布了沿革里没有的版本。
    _vmd = _read(os.path.join(ROOT, "VERSION.md"))
    _vset = set("v" + x.lower() for x in re.findall(r"(?m)^\| \*\*[vV]([\d.]+)\*\* \|", _vmd))
    if _vset:
        _lost = [x for x in _seen if x.lower() not in _vset]
        if _lost:
            err("version.json 的 history 里有 VERSION.md 沿革未记载的版本：%s——"
                "history 是对外清单，不得公布沿革里没有的版本" % ("、".join(sorted(_lost))))


def check_update_source():
    """在线源：配置状态与文档表述必须双向咬合。

    这是 §16.1 元规则的落实。v3.35.2 把两处地址置空、五份文档同步改成「未配在线源」，
    但**两者之间没有任何机械判据**——文档说未配而配置填了地址（或反之），门禁一条都不报，
    只有使用者点「检查更新」时才发现对不上。同类漂移在 v3.35.2 已出过一次
    （清单空值掉进 else 被报成「已配置」），那次修的是清单侧，文档侧仍无守卫。

    判据双向：
      · **配了源**（manifest_url 非空）⇒ ① download_page 必须同时非空，缺一即「查得到、下不了」；
        ② 文档不得再说「未配在线源／零在线源／不配在线源」；
        ③ version.json 的 latest.download_page 必须与 config 的 download_page 一致
           （两处对不上＝提示里给的下载页与清单页不是一个地方）。
      · **没配源**（manifest_url 为空）⇒ 文档必须仍写着「未配在线源」类表述——
        否则读文档的人以为能查，实际一查就撞空。
    """
    try:
        cfg = json.loads(_read(os.path.join(HERE, "config.json")))
    except Exception:
        return
    u = cfg.get("update") or {}
    murl = str(u.get("manifest_url") or "").strip()
    page = str(u.get("download_page") or "").strip()
    docs = ["README.md", "SKILL.md", "安装使用教程.md"]
    # 这几种写法都等于「对外宣称没有在线源」
    off_pat = re.compile(r"未配在线源|未配置在线源|未配源|零在线源|不配在线源|manifest_url`?\s*故意留空")
    hits = []
    for d in docs:
        p = os.path.join(ROOT, d)
        if not os.path.exists(p):
            continue
        for m in off_pat.finditer(_read_doc(p, d)):
            line_no = _read_doc(p, d)[:m.start()].count("\n") + 1
            hits.append("%s:%d" % (d, line_no))
    if murl:
        # ① 两址缺一不成
        if not page:
            err("config.json 配了 update.manifest_url 却把 download_page 留空——"
                "查得到版本、下不了包，等于把人引到半路")
        # ② 文档说未配源＝与事实相反
        if hits:
            err("config.json 已配在线源（manifest_url 非空），但文档仍宣称「未配在线源」：%s——"
                "使用者读到的是「查不了」，实际能查，口径与事实相反" % "、".join(hits[:5]))
        # ③ 清单里的下载页与配置里的必须是同一个地方
        try:
            lat = (json.loads(_read(os.path.join(ROOT, "version.json"))).get("latest") or {})
            lp = str(lat.get("download_page") or "").strip()
            if lp and page and lp.rstrip("/") != page.rstrip("/"):
                warn("version.json 的 latest.download_page 与 config.json 的 update.download_page 不一致"
                     "（清单指向 %s，配置指向 %s）——提示里给的下载页会与清单页对不上"
                     % (lp[-40:], page[-40:]))
        except Exception:
            pass
    else:
        # 反向：没配源却在文档里说能查，同样是把人引到空处
        if not hits:
            err("config.json 的 manifest_url 为空（未配在线源），但三份文档里找不到任何"
                "「未配在线源」类表述——文档会让人以为能查更新，实际一查即空")

