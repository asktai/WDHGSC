# -*- coding: utf-8 -*-
# 2026-12-15 架构重构·C：check.py 按域拆包 — engine 域判据
# 函数体原样搬自 scripts/check.py（拆分前），仅改变存放位置。
import chk_shared as _S
for _k, _v in list(vars(_S).items()):
    if not _k.startswith('__') and _k not in globals():
        globals()[_k] = _v
del _k, _v

def check_hardcoded_paths():
    """回归检查：脚本内是否残留盘符字面量。

    V3.9.0 起不再豁免 `_config.py`——其 DEFAULTS 的 tools 已全部留空（改为按 PATH 探测），
    本机路径只允许出现在 `config.local.json`（不进 git、不随包），故任何 .py 里都不该有盘符字面量。
    `check.py` 自身仍豁免：本函数的检测正则自指，无法自检。
    """
    bad = []
    for p in _walk(HERE, exts=(".py",)):
        if os.path.basename(p) == "check.py":
            continue
        txt = _read(p)
        # 统计盘符字面量；排除系统字体目录（跨平台字体候选，属正常硬编码）
        lits = re.findall(r'r?"[A-Z]:\\[^"]*"', txt)
        lits = [s for s in lits if "Windows\\Fonts" not in s and "Windows/Fonts" not in s]
        n = len(lits)
        if n:
            bad.append("%s(%d处)" % (os.path.basename(p), n))
    if bad:
        warn("脚本内仍有盘符字面量（宜改为读 config.json）: " + ", ".join(bad))
    else:
        info("路径外置: 无残留盘符硬编码")


def check_output_format_default():
    """默认交付格式：只出 WORD，不主动加 PDF。

    代码侧本就不产 PDF（`FORMAT_FALLBACK = "docx"`，全库仅 `make-docx.py` 一处导出点且须显式含 `pdf`）。
    真出过事的是**口径没写死**：文档只说"默认 WORD"，模型便因"更正式／方便转发"顺手加了
    `--formats docx,pdf`，同名两份并存，使用者事后分不清哪份是定稿。

    本项查两件事：① 口径句还在（被删＝回潮）；② 全库没有把「双出」写成默认或示例的教法。
    """
    base = ROOT
    skill = os.path.join(base, "SKILL.md")
    if not os.path.exists(skill):
        return
    src = _read_skill(skill)
    marker = "默认只出 WORD"
    if marker not in src:
        err("SKILL.md 缺「%s，不主动加 PDF」口径——删了口径，模型下次仍会顺手把 docx 与 pdf 一起出，"
            "同名两份并存，事后分不清定稿" % marker)
    # 反例：把双出写成默认/示例的教法。口径句里的"不得…顺手"不算（它不含该字面量）
    _bad = []
    for fn in ("SKILL.md", "README.md"):
        p = os.path.join(base, fn)
        if not os.path.exists(p):
            continue
        for i, ln in enumerate(_read_doc(p, fn).splitlines(), 1):
            if "--formats docx,pdf" in ln:
                _bad.append("%s:%d" % (fn, i))
    if _bad:
        err("%s 把 `--formats docx,pdf` 当成示例写进去了——默认只出 WORD，"
            "PDF 须用户明确要求或需盖章外发才加，且一次只交一份定稿" % "、".join(_bad))
    else:
        info("默认交付格式＝WORD 单出（PDF 仅按需追加）")


def check_naming_fields():
    """命名三字段守卫（铁律 §22）：`name` 显示名（可中文）／`slug` kebab-case／`display_name` 同值兼容位。

    **为什么非有这条不可**：2026-10-30 起字段分工重排——
      · `name` ← **显示名**（平台面板读它）。**可写中文**，允许但不强制——写成纯英文不违规，
        只是面板上显示英文；
      · `slug` ← **kebab-case 标识**（官方规范要求；进技能目录名、包名第四段、脚本内引用）；
      · `display_name` ← `name` 的同值**兼容位**（可选；保留则须逐字相同）。
    原来这两个角色都压在 `name` 一个字段上，拆开之后三种病都会悄悄发生，故逐条断言：

      a. **`name` 含文件名非法字符或控制字符** —— `pack.py` 的 `_safe_name` 会**静默剔除**，
         于是文件名与 `name` 不一致而无人知晓（12.5 禁止静默降级）。这是三条里最阴的一条：
         `name` 以前不进文件名（进的是 `display_name`），分工一换它**就进文件名了**；
      b. **`slug` 不是 kebab-case** —— 含大写／下划线／点／空格／全角符号即报。目录名、
         包名第四段、命令行引用三处一起坏，且坏在装机时才暴露；
      c. **`name` 与 `display_name` 不同值** —— 两处各存必漂（12.2），改一处忘另一处。

    **不查的一条**：`name` 是否含汉字。中文只是**允许**、不是**要求**——
    强制中文化会把纯英文命名的既有技能一律判红，那不是守卫该干的事。
    真源仍是 `SKILL.md` frontmatter；本函数只断言，不改写。
    """
    skill = os.path.join(ROOT, "SKILL.md")
    if not os.path.exists(skill):
        return
    m = re.search(r"^---\n(.*?)\n---", _read_skill(skill), re.S)
    if not m:
        err("SKILL.md 找不到 frontmatter 段，命名守卫无法执行")
        return
    fmtext = m.group(1)

    def _v(key):
        mm = re.search(r"(?m)^%s:[ \t]*(.*)$" % re.escape(key), fmtext)
        return (mm.group(1) if mm else "").strip().strip('"').strip("'").strip()

    name, slug, disp = _v("name"), _v("slug"), _v("display_name")
    bad = []
    if not name:
        bad.append("缺 `name`——平台面板显示读的就是它（可写中文，也可纯英文）")
    elif re.search(r'[\\/:*?"<>|\x00-\x1f]', name):
        bad.append("`name` 含文件名非法字符或控制字符（`%s`）——`pack.py` 的 `_safe_name` "
                   "会**静默剔除**它们，文件名将与 `name` 不一致" % name)
    elif name != name.strip():
        bad.append("`name` 首尾有空白（`%r`）" % name)
    if not slug:
        bad.append("缺 `slug`——应为 **kebab-case** 标识，进技能目录名与包名第四段")
    elif not re.match(r"^[a-z0-9]+(?:-[a-z0-9]+)*$", slug):
        bad.append("`slug` 不合 kebab-case（`%s`）——只许小写字母与数字、单词间用**单个连字符**；"
                   "禁大写、下划线、点、空格与全角符号" % slug)
    if name and disp and name != disp:
        bad.append("`name`（`%s`）与 `display_name`（`%s`）不同值——"
                   "两者是同一真源的两个落点，须逐字一致；不保留 `display_name` 时须整体删去" % (name, disp))
    if bad:
        for b in bad:
            err("命名：" + b)
    else:
        info("命名三字段：name=%s｜slug=%s（kebab-case）%s" % (
            name, slug, "｜display_name 同值" if disp else "｜未设 display_name"))


def check_package_fields():
    """出包必填字段守卫：`pack.py` 组装文件名所依赖的 frontmatter 字段，必须齐且非空。

    真源不写死在 check.py——从 `pack.py` 里实际调用的 `_fm_field(base, "X")` 抽出来，
    以后 pack.py 新增依赖字段，本守卫自动跟上，不需要人回来改两张表。

    **为什么非有这条不可**：`package_stem` 对每个字段都写了 `or` 兜底，字段丢了**不报错**，
    只会静默降级——四段式看着仍合规，`verify_filename` 也照样放行。V3.11.2 把它列为遗留，
    本条即其落地：**不再允许静默**。
    （V3.11.6 起文件名第四段改用 slug；2026-10-30 起该角色由独立字段 `slug` 承担，
    `name` 改承担中文技能名、丢失会让产品名段退化成技能目录名；`display_name_en`
    仍读取、仍属必填，只是不进文件名——本守卫照旧看 `pack.py` 的真实调用，自动跟上。）

    **第二道**：直接调用 pack.py 自己的 `package_stem` 实算文件名、再交给 `verify_filename`
    校验，这样"字段齐全但拼出来仍不合规"（例如产品名被非法字符洗空）也能当场抓住——
    生产与校验分离，任一边改坏都会被另一边查出。

    **第三道**：文档里凡以本技能产品名开头的四段式文件名（教程第一节放的就是实际产名），
    其**版本段必须等于当前版本**。示例串写死一次很容易在升版后被忘在旧号上——那正好是
    文件名规范刚埋下的新漂移点，此处一并堵上。
    """
    skill = os.path.join(ROOT, "SKILL.md")
    pack = os.path.join(HERE, "pack.py")
    if not os.path.exists(skill) or not os.path.exists(pack):
        return
    keys = []
    for k in re.findall(r'_fm_field\s*\(\s*base\s*,\s*"([^"]+)"', _read(pack)):
        if k not in keys:
            keys.append(k)
    if not keys:
        warn("pack.py 里未定位到 _fm_field 调用，出包字段校验未执行（改过 pack.py 请复核本守卫）")
        return
    fm = re.search(r"^---\n(.*?)\n---", _read_skill(skill), re.S)
    fmtext = fm.group(1) if fm else ""
    missing = []
    for k in keys:
        m = re.search(r"(?m)^%s:[ \t]*(.*)$" % re.escape(k), fmtext)
        val = (m.group(1) if m else "").strip().strip('"').strip("'").strip()
        if not val:
            missing.append(k)
    if missing:
        err("SKILL.md frontmatter 缺出包必填字段（缺了该字段会**静默降级**，"
            "文件名看着仍合规）：%s" % "、".join(missing))
    else:
        info("出包必填字段：%s 齐全（真源＝pack.py 的 _fm_field 调用）" % "、".join(keys))

    # 第二道：加载 pack.py 实算文件名（这里是真跑它的代码，不是照抄一份正则来比对）
    try:
        import importlib.util
        spec = importlib.util.spec_from_file_location("_pack_probe", pack)
        mod = importlib.util.module_from_spec(spec)
        spec.loader.exec_module(mod)   # pack.py 的 main 在 __main__ 保护下，导入无副作用
        tag = mod.read_skill_version(ROOT)
        stem, product, _sid, _d, _en = mod.package_stem(ROOT, tag)
        bad = mod.verify_filename(stem)
        if bad:
            err("实算出的出包文件名不合四段式：%s" % "；".join(bad))
        else:
            info("出包文件名实算合规：%s.%s" % (stem, mod.FMT_EXT["skill"]))
    except Exception as e:
        warn("出包文件名实算未执行：%s" % e)
        return

    # 第三道：文档里本技能的四段式示例，版本段必须与当前版本一致、形态必须符合新规范
    # 括号段这里**故意放宽**成 `[^()]+`：若写成只认 slug，旧形态示例会直接匹配不到而漏检，
    # 反倒失去"抓住滞后示例"的作用——形态问题另由下面的校验单列报错。
    pat = re.escape(product) + r"_([Vv]?\d+(?:\.\d+)+)_\d{8}_(\([^()]+\))"
    stale = []
    for rel in ("安装使用教程.md", "README.md"):
        p = os.path.join(ROOT, rel)
        if not os.path.exists(p):
            continue
        for ver, seg in re.findall(pat, _read(p)):
            if ver.lstrip("Vv") != tag.lstrip("Vv"):
                stale.append("%s 里的示例仍是 %s（当前 %s）" % (rel, ver, tag))
            if not ver.startswith("v"):
                stale.append("%s 里的示例版本号未带小写 v：%s" % (rel, ver))
            if " " in seg or "（" in seg or "）" in seg:
                stale.append("%s 里的示例技能ID 段仍是旧形态（应为 slug + 半角括号）：%s"
                             % (rel, seg))
    if stale:
        err("文档里的出包文件名示例不合新四段式：%s" % "；".join(stale))
    else:
        info("出包文件名示例：文档中的版本段与当前版本一致、形态合规（%s）" % tag)


def check_engine_implementations():
    """引擎表「对应实现」反查（骨架表滞后，登记化）。

    背景（v3.23.4 质检）：README/SKILL 的引擎表曾只列 11 个，漏了安全引擎、法规库失效巡检、
    法规库交叉验证、失衡画像 4 个实际在跑的引擎；且「对应实现」列写的文件名，没人保证它真存在。
    故：扫两张引擎表，凡「对应实现」里点名的 .py/.md/.json 文件，必须能在技能目录里找着——
    文档声称的实现落点不存在，等于又一句「写了没验」（§26 形态）。规划中（—）不查。
    """
    missing = []
    for rel in ("README.md", "SKILL.md"):
        p = os.path.join(ROOT, rel)
        if not os.path.exists(p):
            continue
        in_engine_tbl = False          # 只盯「对应实现」表头之下的引擎表行——
                                       # README 还有守卫工具表等「| N |」编号表，
                                       # 其说明列也会提到 `private/` 等目录，非实现落点，不可误扫
        for ln in _read_doc(p, rel).splitlines():
            if "对应实现" in ln and ln.lstrip().startswith("|"):
                in_engine_tbl = True
                continue
            if in_engine_tbl and not ln.lstrip().startswith("|"):
                in_engine_tbl = False   # 表结束（空行/新章节）
            if not (in_engine_tbl and re.match(r"^\|\s*\d+\s*\|", ln)):
                continue
            for tok in re.findall(r"`([^`]+)`", ln):
                tok = tok.strip()
                # 跳过命令型（`python scripts/check.py`，带空格）与非落点标记（`net-tier`）。
                if " " in tok:
                    continue
                # 纯文件名型落点：`make-docx.py`／`core/x.md`；
                is_file = re.match(r"^[\w./+-]+\.(py|md|json)$", tok)
                # 目录型落点：`industries/`（引擎表「对应实现」列也会写目录而非单文件）。
                is_dir = re.match(r"^[\w./+-]+/$", tok)
                if not (is_file or is_dir):
                    continue
                if is_dir:
                    base = tok.rstrip("/")
                    cand = [os.path.join(ROOT, base),
                            os.path.join(ROOT, "scripts", base),
                            os.path.join(ROOT, "core", base)]
                else:
                    cand = [os.path.join(ROOT, tok),
                            os.path.join(ROOT, "scripts", tok),
                            os.path.join(ROOT, "core", tok)]
                if not any(os.path.exists(c) for c in cand):
                    missing.append("%s 引擎表声称的实现 `%s` 在技能目录里找不到" % (rel, tok))
    if missing:
        err("引擎实现落点失联：%s" % "；".join(missing))
    else:
        info("引擎表：README/SKILL 两张表点名的实现文件全部存在（落点可核验）")
    _check_engine_count()


def check_no_replacement_char():
    """交付文档里不得有 U+FFFD 替换符（2026-11-19 加）。

    来历：本版写 `VERSION.md` 沿革时，heredoc 把一个汉字写坏成三个替换符，
    渲染出来是一串豆腐块。**这种损坏人眼极难发现**——它嵌在长段落中间，
    且只在某些字体下才显形，而我扫一眼「文字通顺」就过去了。
    已有的 U+FFFD 判据只管**子进程输出**的解码异常，管不到**文件内容**，
    故单立一条：把「写进交付物的字被写坏了」变成机械可查。
    只扫 .md／.json——.py 里写 `"\\ufffd"` 是转义字面量，不含真字符，扫它没意义。
    """
    bad = []
    for root, dirs, files in os.walk(ROOT):
        dirs[:] = [x for x in dirs
                   if x not in ("dist", "__pycache__", ".git", "node_modules")]
        for f in files:
            if not f.endswith((".md", ".json")):
                continue
            p = os.path.join(root, f)
            try:
                with open(p, encoding="utf-8-sig") as fh:
                    s = fh.read()
            except (OSError, UnicodeDecodeError):
                continue
            n = s.count("\ufffd")
            if n:
                i = s.index("\ufffd")
                bad.append("%s（%d 处，首处在第 %d 字符附近：%r）"
                           % (os.path.relpath(p, ROOT), n, i,
                              s[max(0, i - 12):i + 8].replace("\n", " ")))
    if bad:
        err("交付文档含 U+FFFD 替换符（字符已被写坏，不是显示问题）：%s"
            % "；".join(bad[:3]))
    else:
        info("交付文档字符完整：.md／.json 中无 U+FFFD 替换符")


def _check_engine_count():
    """引擎数量与编号自洽：表里有多少行编号、正文就该写多少个引擎。

    为什么要单查一条：v3.24/v3.25 两次加引擎（16→17）时，**表格加了行、正文的
    「十五引擎」却一直没改**，门禁全绿放过——这正是「写了没验」的老病灶：
    落点检查只管「点名的文件在不在」，不管「说的数量对不对」。数字错了比文件
    缺失更隐蔽，因为文档读起来毫无异样。
    查三件事：① 编号连续（1..N 不缺不重）；② 正文「N 个引擎／N 引擎」＝N；
    ③ 两张表 N 一致。
    """
    counts = {}
    for rel in ("README.md", "SKILL.md"):
        p = os.path.join(ROOT, rel)
        if not os.path.exists(p):
            continue
        # 引擎表是「有多少行＝多少个引擎」的**计数型**判据，
        # 合并体（入口＋完整规范）里入口与完整规范各有一份同样的表 → 计数翻倍、
        # 编号出现 1..20 两遍 → 假红。计数型判据的正确读法是「唯一权威的那份表」。
        # 权威份是 **references/full-spec.md**（2026-12-04 提速改造：入口已瘦身，
        # 引擎表只在完整规范里存一份；README.md 那份另算，两者数量须一致）。
        if rel == "SKILL.md":
            # 2026-12-15 架构重构·先B：完整规范拆成七份分卷，权威份改读拼回的全文。
            src = _read_full_spec()
            if not src:
                continue
        else:
            src = _read(p)
        nums, in_tbl = [], False
        for ln in src.splitlines():
            # 表头识别要兼容两种写法：README 写「对应实现」，SKILL 写「实现」。
            # 只认「对应实现」会漏掉 SKILL 表——那张表的编号就没人查了。
            if ln.lstrip().startswith("|") and re.search(
                    r"\|\s*#\s*\|.*引擎.*\|", ln):
                in_tbl = True
                continue
            if in_tbl and not ln.lstrip().startswith("|"):
                in_tbl = False
            if in_tbl:
                m = re.match(r"^\|\s*(\d+)\s*\|", ln)
                if m:
                    nums.append(int(m.group(1)))
        if not nums:
            continue
        n = len(nums)
        counts[rel] = n
        # ① 编号连续、不重复
        if sorted(nums) != list(range(1, n + 1)):
            err("%s 引擎表编号不连续或有重复：%s（应为 1..%d）"
                % (rel, nums, n))
        # ② 正文里的引擎数量表述必须等于实数（含「十七引擎」这类中文数字写法）
        #    中文数字必须真解析，不能只查一张对照表——表里漏了某个数字，
        #    那个数字就趁机溜过去（本轮实测：「十五」不在表内，注入后门禁照样全绿）。
        def _cn2int(t):
            if t.isdigit():
                return int(t)
            D = "零一二三四五六七八九"
            unit = {"十": 10, "百": 100}
            total, cur = 0, 0
            for ch in t:
                if ch in D:
                    cur = D.index(ch)
                elif ch in unit:
                    total += (cur or 1) * unit[ch]
                    cur = 0
                else:
                    return None
            return total + cur
        wrong = []
        for mm in re.finditer(r"([一二三四五六七八九十百]+|\d+)\s*(?:个)?引擎", src):
            raw = mm.group(1)
            # 「第 N 引擎」是**序号**（点名某一个引擎），不是总数，须排除，
            # 否则重排一次编号就会误报一次。
            if src[max(0, mm.start() - 2):mm.start()].strip().endswith("第"):
                continue
            val = _cn2int(raw)
            if val is not None and val != n:
                seg = src[max(0, mm.start() - 12):mm.end() + 6].replace("\n", " ")
                wrong.append("「%s」=%d（应为 %d）…%s" % (raw, val, n, seg))
        if wrong:
            err("%s 里引擎数量表述与表格行数（%d）不符：%s"
                % (rel, n, "；".join(wrong[:4])))
    if len(set(counts.values())) > 1:
        err("README 与 SKILL 的引擎表行数不一致：%s" % counts)
    elif counts:
        info("引擎表：%d 个引擎，两张表一致、编号连续，正文数量表述相符"
             % list(counts.values())[0])
    _check_engine_ordinal_in_scripts()
    _check_capability_count()
    _check_trigger_words()
    _check_description_feature_front()
    _check_subprocess_encoding()
    _check_format_default()


def _check_format_default():
    """「--formats 的默认值」必须与 SKILL 登记的默认值一致，且缺省必须被询问。

    为什么立这条（v3.25.6，千问办公用户反馈「产出物为何只有一个格式」）：
    `make-docx.py` 的 `--formats` 默认只有 `docx`，而文档对外承诺「11 类 × 5 格式」。
    默认值窄是有意的（不给用户塞一堆文件），但它是个**静默开关**——AI 跳过开场清单
    直接执行时，用户拿到「承诺 5 格式、实际 1 格式」，全程没有任何提示。
    **文档与代码在字面上一致**（文档确实写了「不选→仅 WORD」），所以此前门禁从不报错：
    字面一致不等于用户知情。

    判据刻意**不守措辞**（措辞一改守卫就废），而守两件事实：
      ① 代码里的 default 值，必须能在 SKILL 的文件格式节找到对应登记（文档别说谎）；
      ② 该节必须写明缺省时「必须问一次」（不许默默按默认值出件）。
    """
    mp = os.path.join(ROOT, "scripts", "make-docx.py")
    sp = os.path.join(ROOT, "SKILL.md")
    if not (os.path.exists(mp) and os.path.exists(sp)):
        return
    src_m = _read(mp)
    # v3.25.7：default 改为哨兵 None，真值落在 FORMAT_FALLBACK 常量。
    # 哨兵不是装饰——只有它能区分「用户没指定」与「用户显式写了 docx」，
    # 而这两者的唯一区别就是前者必须留一句提示。哨兵一丢，缺省提示永不触发。
    # 正则须同时吃下 default="docx" 与 default=None 两种写法（裸 None 不带引号）
    m = re.search(r'add_argument\(\s*"--formats"\s*,\s*default\s*=\s*"?([^",)\s]+)"?', src_m)
    raw = m.group(1) if m else None
    if raw == "None":
        # v3.31.0：FORMAT_FALLBACK 随格式引擎搬到 format-engine.py（格式家族真源），
        # 先查本文件、再查引擎——两处只许有一处定义，都在则取到的值必然相同。
        fb = (re.search(r'^FORMAT_FALLBACK\s*=\s*"([^"]+)"', src_m, re.M)
              or re.search(r'^FORMAT_FALLBACK\s*=\s*"([^"]+)"',
                           _read(os.path.join(ROOT, "scripts", "format-engine.py")), re.M))
        if not fb:
            err("--formats 用了哨兵 default=None，但找不到 FORMAT_FALLBACK 常量——"
                "缺省值无处可查，文档登记也就无从核对")
            return
        default = fb.group(1)
    else:
        default = raw
        if raw is not None:
            err("--formats 的 default 写成了固定值 %r 而非哨兵 None——"
                "这样无法区分「用户没指定」与「用户显式指定 %s」，缺省提示永不触发"
                % (raw, raw))
    if raw is None:
        err("--formats 未找到 default 声明，无法核对缺省格式")
        return
    src = _read(sp)
    # v3.28.0：锚点从「5 种」改「不定数字」——格式数一变（5→7）锚点就失明、守卫静默 return
    m = re.search(r"\*\*文件格式（(\d+)\s*种", src)
    if not m:
        return
    i = m.start()
    sec = src[i:i + 1200]
    # ① 文档登记的默认值须与代码一致（映射 WORD→docx 等）
    name_map = {"docx": "WORD", "md": "MD", "excel": "Excel", "html": "HTML", "pdf": "PDF",
                "pptx": "PPT", "mindmap": "思维导图"}
    codenames = [c.strip() for c in default.split(",") if c.strip()]
    for c in codenames:
        label = name_map.get(c, c)
        if label not in sec:
            err("SKILL.md 的文件格式节未登记代码默认值 %s（%s）——文档与代码分家，"
                "用户看到的承诺与实得的格式对不上" % (c, label))
    # 双向判：守卫首版只判了「默认窄、文档没写」，漏了反向「默认宽、文档还写仅 WORD」
    # （注入实测：把 default 改成 5 种，文档仍写「仅 WORD」，门禁全绿——漏报）。
    says_only_word = ("仅 WORD" in sec or "仅WORD" in sec)
    if len(codenames) == 1 and not says_only_word:
        err("代码默认只出 %s，而 SKILL 文件格式节未写「仅 WORD」——缺省行为必须写在明处"
            % default)
    if len(codenames) > 1 and says_only_word:
        err("代码默认已出 %d 种（%s），而 SKILL 文件格式节仍写「仅 WORD」——文档说的比给的少"
            % (len(codenames), default))
    # ② 缺省必须被询问，不许默默按默认值出件
    if "必须问" not in sec:
        err("SKILL.md 文件格式节未写明「产出前必须问一次」——缺省值窄可以，"
            "但不许不声不响只用默认格式出件")


def _check_subprocess_encoding():
    """subprocess.run 的 text=True 必须伴随 encoding="utf-8"。

    为什么立这条（v3.25.5，千问办公装机实测抓出）：Windows 下 text=True 默认按
    locale（简中即 GBK）解码子进程输出，而本技能所有脚本输出都是 UTF-8——
    中文报告一进管道就乱码，门禁自检报「门禁无输出」、装机冒烟 8 项全灭。
    **开发侧（Linux 全 UTF-8）一个错都不会报**，问题只在用户机器上炸——
    这正是「在我机器上是好的」的教科书形态。

    判据实现要点：不能按行 grep「subprocess.run 那行有没有 encoding」——
    多行调用的 encoding 写在续行，会误报。按括号配平抓出**完整参数区**再判。
    errors 一并建议（replace 优于 ignore：ignore 静默吞字节，replace 至少留痕）。
    """
    bad, noenv = [], []
    scripts_dir = os.path.join(ROOT, "scripts")
    if not os.path.isdir(scripts_dir):
        return
    for fn in sorted(os.listdir(scripts_dir)):
        if not fn.endswith(".py"):
            continue
        src = _read(os.path.join(scripts_dir, fn))
        for m in re.finditer(r"subprocess\.run\(", src):
            i = m.end()
            depth = 1
            while i < len(src) and depth:
                if src[i] == "(":
                    depth += 1
                elif src[i] == ")":
                    depth -= 1
                i += 1
            args = src[m.end():i - 1]
            enc = args.count("encoding=")
            ln = src[:m.start()].count("\n") + 1
            # 判据是「恰好一次」而不是「至少一次」：v3.25.5 修复时自己踩过——
            # 多行调用续行里已有 encoding，按行 grep 误判为缺、又塞一个，
            # keyword argument repeated 直接把 make-docx 整条链路炸成 33 项失败。
            if enc > 1:
                bad.append("%s:%d（encoding 重复 %d 次）" % (fn, ln, enc))
            elif enc == 0 and "text=True" in args:
                bad.append("%s:%d" % (fn, ln))
            # 第二道保险：**本文件（check.py）**捕获子进程输出的调用必须显式给
            # env=_utf8_env()。为什么只盯 check.py：它拿子进程输出**做判据匹配**，
            # 一旦解码错位就会把乱码误诊成「判据被删／脚本崩了」——代价最高；
            # 其余脚本的 spawn 只把输出转给人看（且 errors 已设 replace/ignore），
            # 乱码是显示问题而非误判，且它们调的子进程都是本技能脚本（已全部自钉
            # stdout，见第三道）。make-docx 调的是 soffice（外部程序），env 无意义，
            # 一并豁免。这是有意的取舍，不是漏检。
            if fn == "check.py" and ("capture_output" in args or "stdout=subprocess.PIPE" in args):
                if "_utf8_env()" not in args:
                    noenv.append("%s:%d" % (fn, ln))

    # 第三道保险（v3.26.2 千问办公实测抓出）：**每个脚本自己**都要钉 stdout 编码。
    # 只查父侧 encoding 是不够的——父侧写对了、子脚本没钉，照样乱码：
    # 中文 Windows 控制台下子进程按 GBK 写 → 父侧 UTF-8 解出 U+FFFD → 判据全不匹配
    # → 门禁把「编码噪声」误报成「判据被删／脚本崩了」。这是**误诊**，比不检更坏。
    nopin = []
    for fn in sorted(os.listdir(scripts_dir)):
        if not fn.endswith(".py"):
            continue
        if _is_chk_internal(fn):      # 2026-12-15 拆包：chk_* 是 check.py 内部实现，随 check.py 统一自钉
            continue
        if "stdout.reconfigure" not in _read(os.path.join(scripts_dir, fn)):
            nopin.append(fn)

    if bad:
        err("subprocess.run 用了 text=True 却未指定 encoding（Windows 下按 GBK "
            "解码 UTF-8 输出会乱码，装机冒烟会全灭）：%s" % "、".join(bad))
    if noenv:
        err("subprocess.run 捕获子进程输出却未传 env=_utf8_env()（子进程会按 locale 写出，"
            "中文 Windows 下父侧解出乱码，判据全不匹配）：%s" % "、".join(noenv))
    if nopin:
        err("以下脚本未自钉 stdout 编码（`_sys.stdout.reconfigure(encoding=\"utf-8\")`）——"
            "被 spawn 时在非 UTF-8 环境会写出乱码，父侧据此误报判据失效：%s" % "、".join(nopin))
    if not (bad or noenv or nopin):
        n_py = sum(1 for x in os.listdir(scripts_dir) if x.endswith(".py") and not _is_chk_internal(x))
        info("subprocess 编码：text=True 均锁 UTF-8、捕获输出均传 _utf8_env()、"
             "%d 个脚本全部自钉 stdout（三处编码链闭环）" % n_py)


def _check_trigger_words():
    """description 的触发词不得在改写/精简中丢失。

    为什么单立一条（v3.25.4 精简时当场抓到）：「触发词」是 description 的唯一
    职能——用户在对话里说「帮我看看这份合同有没有坑」，模型靠它认出该触发。
    **丢一个词，那一类需求就再也不触发，而且没有任何报错**——技能安静地不工作。
    本轮把 description 从 833 精简到 687 字符时，就漏掉了「强势方／弱势方」
    （写成「与强弱两轴」只留了型、丢了值），说明靠人眼核不可靠。

    判据：给一份必含词清单（文种 / 动作 / 风险维度 / 用户口语 / 立场），
    逐个断言出现在 description 里。清单只增不减——新增能力就补词，
    精简文案时由它兜底，不许为了省字数把词删掉。
    """
    p = os.path.join(ROOT, "SKILL.md")
    if not os.path.exists(p):
        return
    m = re.search(r"(?m)^description:\s*(.+)$", _read(p))
    if not m:
        return
    d = m.group(1)
    MUST = [
        # 文种（用户会直接说这些）
        "合同", "协议", "授权书", "承诺函", "告知书", "声明", "委托书", "制度", "通知",
        "NDA", "SLA", "DPA",
        # 动作（用户会直接说这些）
        "审查", "起草", "修订", "比对", "脱敏", "模板", "法条", "汇编", "体检",
        "精要总结", "思维导图",
        # 风险维度（用户会拿这些词问）
        "违约金", "交付验收", "知识产权", "保密", "竞业", "管辖", "仲裁", "争议解决",
        "诉讼时效", "合同效力", "格式条款", "个人信息", "主体适格", "签章",
        # 立场与口语（立场决定审查口径；口语决定能否被日常说话触发）
        "强势", "弱势", "红线", "风险", "有坑", "回稿",
        # 六个新能力触发词（归纳/沉淀/口径/拟真/去AI味/预读）。
        # 上一轮只把它们写进 description 正文，没进这份必含清单——等于无守卫，
        # 下次精简 description 时会像当年「强势方/弱势方」一样被静默删掉且零报错。
        # 六个能力都在用、正文都有写法（ROSTER 名分表已挂引擎），故纳入机械守卫。
        "归纳", "沉淀", "口径", "拟真", "去AI味", "预读",
    ]
    # 判据用「词不被更长同类词吞掉」而不是裸子串包含：
    # 实测教训（连续踩两次）——「强弱势」这个词本身含「强势」「弱势」四字。
    # 裸子串判据下删掉「（强势方/均衡/弱势方）」后，「弱势」仍被判定为在（**漏报**）；
    # 补了「后接势不算」之后仍报不出「弱势」，因为还剩**前一字符是强**这一侧。
    # 故改为双向判断：前后任一方向构成「强弱势」合写，即视为该词未独立出现。
    def _has(word):
        for mm in re.finditer(re.escape(word), d):
            before = d[mm.start() - 1] if mm.start() > 0 else " "
            after = d[mm.end()] if mm.end() < len(d) else " "
            if word in ("强势", "弱势") and (before == "强" or after == "势"):
                # 组成「强弱势」合写：只说强弱、没说立场，不算该词命中
                continue
            return True
        return False

    lost = [w for w in MUST if not _has(w)]
    if lost:
        err("SKILL.md 的 description 丢了触发词：%s"
            "（丢一个词，该类需求就不再触发且无任何报错）" % "、".join(lost))
    else:
        info("description：%d 字符，%d 个必含触发词齐备"
             % (len(d), len(MUST)))


def _check_description_feature_front():
    """description 开头须是「六组功能清单」，不许退回技术卖点开头。

    背景：平台详情页「概述」栏原样倒出 description 且折叠后只露开头一句
    （续四十一、续四十七实测）。旧开头「作者…法条逐条比对…不出本机」让读者
    一头雾水看不到能干什么；改成【审前】【审查】【起草】【提炼】【检索】【处置】
    六组功能前置后，第一眼就是能力清单。这条守卫锁住这个成果——
    防止下次精简 description 时又按「技术卖点更重要」把它挪回后面。
    """
    p = os.path.join(ROOT, "SKILL.md")
    if not os.path.exists(p):
        return
    m = re.search(r"(?m)^description:\s*(.+)$", _read(p))
    if not m:
        return
    d = m.group(1)
    # 旧的技术卖点开头——一旦出现即视为回退
    for legacy in ("（作者：胡皓）——给每天要看合同的人", "法条逐条比对本地原文、不靠模型记忆；云端双源巡检"):
        if legacy in d:
            err("description 的开头退回旧技术卖点表述「%s」——"
                "平台概述栏只露开头一句，必须让功能清单前置" % legacy[:20])
            return
    # 六组锚点须齐备，且都排在定位句「给每天要看合同的人」之前
    groups = ["【审前】", "【审查】", "【起草】", "【提炼】", "【检索】", "【处置】"]
    lost = [g for g in groups if g not in d]
    if lost:
        err("description 开头的功能分组缺 %s——六组须齐备才算功能清单前置"
            % "、".join(lost))
        return
    pivot = d.find("给每天要看合同的人")
    tail = [g for g in groups if d.find(g) > pivot]
    if pivot < 0 or tail:
        err("description 的功能分组没有全部排在定位句之前（越组的：%s）——"
            "平台概述栏折叠后只露开头，功能清单必须在最前" % "、".join(tail) if tail else "缺定位句")
        return
    info("description 开头：六组功能清单前置（审前/审查/起草/提炼/检索/处置）")


def _check_capability_count():
    """能力项数须与能力表实际行数相符。

    为什么补这条（v3.25.1 质检当场抓出）：v3.25.0 加了第 20 项能力「能汇编」，
    **表里加了行、正文却写「十九项」**——同样的病灶在引擎数上刚犯过一次，
    这次犯在能力数上。两次都是「加了东西但忘了改数字」，说明光靠人记不行。

    口径：以 README「#### N 项能力」小节的表格数据行数为准（那是给用户看的
    权威清单），比对 README 与 SKILL 两处的「N 项能力／N 个能力」表述。
    """
    readme = os.path.join(ROOT, "README.md")
    if not os.path.exists(readme):
        return
    src = _read(readme)
    # 抓能力表：从「| 能力 | 一句话 |」表头起，到非表格行为止
    rows = 0
    in_tbl = False
    for ln in src.splitlines():
        if ln.lstrip().startswith("|") and re.search(r"\|\s*能力\s*\|.*\|", ln):
            in_tbl = True
            continue
        if in_tbl and not ln.lstrip().startswith("|"):
            break
        if in_tbl and ln.lstrip().startswith("| **能"):
            rows += 1
    if not rows:
        return

    def _cn2int(t):
        if t.isdigit():
            return int(t)
        D = "零一二三四五六七八九"
        unit = {"十": 10, "百": 100}
        total, cur = 0, 0
        for ch in t:
            if ch in D:
                cur = D.index(ch)
            elif ch in unit:
                total += (cur or 1) * unit[ch]
                cur = 0
            else:
                return None
        return total + cur

    bad = []
    for rel in ("README.md", "SKILL.md"):
        p = os.path.join(ROOT, rel)
        if not os.path.exists(p):
            continue
        s = _read_doc(p, rel)
        for mm in re.finditer(r"([一二三四五六七八九十百]+|\d+)\s*(?:项|个)\s*能力", s):
            val = _cn2int(mm.group(1))
            if val is not None and val != rows:
                seg = s[max(0, mm.start() - 10):mm.end() + 4].replace("\n", " ")
                bad.append("%s：「%s」=%d（表内实为 %d 项）…%s"
                           % (rel, mm.group(1), val, rows, seg))
    if bad:
        err("能力项数表述与能力表行数（%d）不符：%s" % (rows, "；".join(bad[:4])))
    else:
        info("能力表：%d 项，正文数量表述相符" % rows)


def _check_engine_ordinal_in_scripts():
    """脚本 docstring 里的「第 N 个引擎」须与引擎表真实编号相符。

    为什么补这一条（v3.25.1 质检当场抓出）：重排把核验引擎从 #11 挪到 #15，
    SKILL 的序号改了、`verify.py` 开头那行「第 11 个引擎」却留着——**代码里的
    序号没有任何人查**。前一条守卫只扫 README/SKILL 正文，脚本自述完全在射程外，
    而脚本 docstring 正是维护者读代码时第一眼看到的东西。

    判据怎么定：**不硬编码映射表**（那又会变成「改一处漏一处」）。改为按引擎表
    里的「实现」列反查——某个脚本名出现在哪一行的实现落点里，那一行的 # 就是它的
    编号；脚本 docstring 若自称「第 N 个引擎」，N 必须与之相等。一个脚本被多行
    点名时（如 make-docx.py 同时是 11/12/13）不判，因为「它是第几个」本身无唯一答案。
    """
    readme = os.path.join(ROOT, "README.md")
    if not os.path.exists(readme):
        return
    # 从引擎表抓 (编号 -> 该行实现列文本)
    owners = {}
    in_tbl = False
    for ln in _read(readme).splitlines():
        if ln.lstrip().startswith("|") and re.search(r"\|\s*#\s*\|.*引擎.*\|", ln):
            in_tbl = True
            continue
        if in_tbl and not ln.lstrip().startswith("|"):
            break
        if not in_tbl:
            continue
        m = re.match(r"^\|\s*(\d+)\s*\|", ln)
        if not m:
            continue
        cols = [c.strip() for c in ln.strip().strip("|").split("|")]
        impl = cols[-2] if len(cols) >= 2 else ""
        owners[int(m.group(1))] = impl
    if not owners:
        return
    # 脚本 -> 被哪些编号点名
    named = {}
    for num, impl in owners.items():
        for fn in re.findall(r"([A-Za-z0-9_\-]+\.py)", impl):
            named.setdefault(fn, set()).add(num)
    bad = []
    for fn, nums in sorted(named.items()):
        if len(nums) > 1:
            continue          # 一线多职，序号无唯一答案
        path = os.path.join(ROOT, "scripts", fn)
        if not os.path.exists(path):
            continue
        m = re.search(r"第\s*(\d+)\s*个引擎", _read(path)[:2000])
        if not m:
            continue
        claim = int(m.group(1))
        real = list(nums)[0]
        if claim != real:
            bad.append("%s 自称「第 %d 个引擎」，引擎表中实为 #%d"
                       % (fn, claim, real))
    if bad:
        err("脚本 docstring 的引擎序号与引擎表不符：%s" % "；".join(bad))


def check_platform_limit():
    """平台上限口径：文档里写的 zip 体积上限，必须等于 `pack.py` 的 `PLATFORM_MAX_MB`。

    真源是**常量**，不写死在 check.py——平台口径一变，改常量的那次就会被这里要求同步文档。

    为什么挑这一条做守卫：包体积**每次出包都不同**，写进文档的具体数字必然漂（V3.11.5 校准
    「不足 1 MB」时实测已是 1.5 MB）。所以对体积本身**不写死、写明"以实测为准"**；
    真正该守住的是**上限**——它是常量、不会漂，且超限会直接导致上传失败。
    超限由 `pack.py` 出包自检兜住，本条只管"文档与代码说的是不是同一个上限"。
    """
    pack = os.path.join(HERE, "pack.py")
    if not os.path.exists(pack):
        return
    m = re.search(r"(?m)^PLATFORM_MAX_MB\s*=\s*(\d+)", _read(pack))
    if not m:
        warn("pack.py 里未定位到 PLATFORM_MAX_MB，平台上限校验未执行")
        return
    lim = m.group(1)
    # 两处：教程的开放平台口径、README 的出包自检项
    pats = [("安装使用教程.md", r"open\.workbuddy\.cn[^\n]{0,80}?≤\s*(\d+)\s*MB"),
            ("README.md", r"体积\s*≤\s*(\d+)\s*MB")]
    bad = []
    for rel, pat in pats:
        p = os.path.join(ROOT, rel)
        if not os.path.exists(p):
            continue
        hits = re.findall(pat, _read(p))
        if not hits:
            bad.append("%s 未找到平台上限表述" % rel)
        for h in dict.fromkeys(hits):   # 去重：同一文件里同样的错只报一次
            if h != lim:
                bad.append("%s 写 %s MB ≠ 代码常量 %s MB" % (rel, h, lim))
    if bad:
        err("平台上限口径不一致：%s" % "；".join(bad))
    else:
        info("平台上限口径：文档与 pack.py 常量一致（≤%s MB）" % lim)


def check_reproducible_build():
    """可复现构建守卫：出包链不得引入随"生成时刻"变化的字节。

    为什么守这条：分发包随包带两份**生成型台账**（`core/_rules-baseline.json`、
    `scripts/.integrity.json`）。若其中写入生成时刻、或 zip 条目时间戳取自源文件 mtime，
    则同一版本每次重跑发布链——包内容一字未改、**字节却全变**，包哈希不可复现，
    无法用于校验、缓存与分发对账。

    （`sync()` 是 rmtree＋copytree 全量重建，重建后全部文件 mtime 都变成同步时刻，
    故"zip 条目用 mtime"这条尤其隐蔽：单看打包脚本没问题，跑完整发布链才暴露。）

    本守卫逐条断言：
      (1) rule-baseline.py 的 `generated` 由内容派生（`content-` 前缀），非当前时刻
      (2) rule-baseline.py 不写入 `generated_at`（含时刻字段即破坏复现）
      (3) rule-baseline.py 不含 `datetime.now()` 写入基线的路径
      (4) pack.py 定义并统一使用固定 zip 条目时间戳（ZIP_EPOCH），不裸用 `zf.write(`
    """
    problems = []

    rb = os.path.join(HERE, "rule-baseline.py")
    if os.path.exists(rb):
        src = _read(rb)
        if "baseline_stamp(" not in src:
            problems.append("rule-baseline.py 未见 baseline_stamp()：基线标识须由内容派生")
        if '"content-"' not in src:
            problems.append("rule-baseline.py 基线标识未用 content- 前缀（非内容派生）")
        if "generated_at" in src:
            problems.append("rule-baseline.py 写入了 generated_at：含生成时刻即破坏可复现")
        if re.search(r'"generated":\s*datetime', src):
            problems.append("rule-baseline.py 的 generated 仍取自 datetime（应为内容标识）")
    else:
        info("可复现构建：rule-baseline.py 不存在，跳过 (1)-(3)")

    pk = os.path.join(HERE, "pack.py")
    if os.path.exists(pk):
        src = _read(pk)
        # 不能用 "ZIP_EPOCH" in src —— 改名成 ZIP_EPOCH_UNUSED 仍会命中子串。
        # 须精确断言：定义是一条赋值语句，且值为合法的 zip 时间戳元组（6 个整数）。
        if not re.search(r"(?m)^ZIP_EPOCH\s*=\s*\(\s*\d+\s*,\s*\d+\s*,\s*\d+\s*,"
                         r"\s*\d+\s*,\s*\d+\s*,\s*\d+\s*\)\s*$", src):
            problems.append("pack.py 未定义 ZIP_EPOCH（须为模块级 6 元组常量，"
                            "形如 ZIP_EPOCH = (1980, 1, 1, 0, 0, 0)）")
        # 裸 zf.write( 会把源文件 mtime 写进条目 —— 发布链重建 mtime 后包字节即变
        # 判定范围须排除"非可执行文本"：注释行与 docstring 里都会以 zf.write() 举例
        # （本守卫的说明文字自身即含此串）。用 AST 只取**真实调用**，最稳。
        try:
            import ast as _ast
            tree = _ast.parse(src)
            calls = []
            for node in _ast.walk(tree):
                if isinstance(node, _ast.Call):
                    fn = node.func
                    if (isinstance(fn, _ast.Attribute) and fn.attr == "write"
                            and isinstance(fn.value, _ast.Name) and fn.value.id == "zf"):
                        calls.append(getattr(node, "lineno", 0))
            if calls:
                problems.append("pack.py 第 %s 行仍有裸 zf.write()：会写入源文件 mtime，破坏可复现"
                                % "、".join(str(n) for n in calls))
        except SyntaxError as e:
            problems.append("pack.py 语法错误，无法做可复现性静态检查：%s" % e)
    else:
        info("可复现构建：pack.py 不存在，跳过 (4)")

    if problems:
        err("可复现构建契约被破坏 %d 处：%s" % (len(problems), "；".join(problems)))
    else:
        info("可复现构建：基线标识内容派生、zip 条目时间戳固定（同版本重跑出包字节一致）")


def check_tier_requirement():
    """保真档位体系守卫（设计文档 §4.3 门禁四条）。

    `make-docx.py` 的 `TIER_REQUIREMENT` 是要求类型真源，四条断言：
      1. 键集合必须与 TYPE_ORDER 相同（少/多/拼错即报错）；
      2. 键序必须与 TYPE_ORDER 一致（顺序漂移同样报错）；
      3. 值必须是六种要求类型之一（含 PDF_INPLACE）；
      4. TIER_ALLOWED 中每种要求类型的允许落点必须覆盖 CONTENT_ONLY/NEWDOC 合法档，
         且 ORIGINAL_* 不得把 NEWDOC 列为允许落点（落点与要求相容的静态部分）。
    第 1 步（立体系）行为不变：本函数只做静态校验，不运行生成流程。
    """
    mp = os.path.join(HERE, "make-docx.py")
    try:
        import ast as _ast
        tree = _ast.parse(_read(mp))
    except Exception as e:  # noqa: BLE001
        err("档位体系：无法解析 make-docx.py（%s）" % e)
        return

    defs = {}
    for node in tree.body:
        if isinstance(node, _ast.Assign) and len(node.targets) == 1 \
                and isinstance(node.targets[0], _ast.Name):
            name = node.targets[0].id
            if name in ("TYPE_ORDER", "TIER_REQUIREMENT", "TIER_LEVELS", "TIER_ALLOWED"):
                try:
                    defs[name] = _ast.literal_eval(node.value)
                except Exception:  # noqa: BLE001
                    err("档位体系：%s 不是可字面求值的常量" % name)
    if "TIER_REQUIREMENT" not in defs:
        err("档位体系：make-docx.py 未定义 TIER_REQUIREMENT（保真档位真源缺失）")
        return
    tier = defs["TIER_REQUIREMENT"]

    to = defs.get("TYPE_ORDER")
    if to is None:
        err("档位体系：make-docx.py 未定义 TYPE_ORDER")
        return
    # 第 1 条：键集合
    if set(tier.keys()) != set(to):
        miss = sorted(set(to) - set(tier.keys()))
        extra = sorted(set(tier.keys()) - set(to))
        err("档位体系：TIER_REQUIREMENT 键集合与 TYPE_ORDER 不一致"
            "（缺 %s / 多 %s）" % (miss or "无", extra or "无"))
    # 第 2 条：键序
    elif list(tier.keys()) != list(to):
        err("档位体系：TIER_REQUIREMENT 键序与 TYPE_ORDER 不一致——"
            "TYPE_ORDER=%s，TIER_REQUIREMENT=%s（顺序漂移同样算错）"
            % (list(to), list(tier.keys())))
    # 第 3 条：值合法
    levels = defs.get("TIER_LEVELS")
    if levels is None:
        err("档位体系：make-docx.py 未定义 TIER_LEVELS（六种要求类型清单缺失）")
    else:
        bad = {k: v for k, v in tier.items() if v not in levels}
        if bad:
            err("档位体系：TIER_REQUIREMENT 含未知要求类型（须为 %s 之一）：%s"
                % (list(levels), bad))
    # 第 4 条：相容矩阵静态自检
    allowed = defs.get("TIER_ALLOWED")
    if allowed is None:
        err("档位体系：make-docx.py 未定义 TIER_ALLOWED（要求→落点相容矩阵缺失）")
    elif levels is not None:
        if set(allowed.keys()) != set(levels):
            err("档位体系：TIER_ALLOWED 键集合与 TIER_LEVELS 不一致"
                "（缺 %s / 多 %s）"
                % (sorted(set(levels) - set(allowed)) or "无",
                   sorted(set(allowed) - set(levels)) or "无"))
        for lv, pts in allowed.items():
            if lv in ("ORIGINAL_STRICT", "ORIGINAL_IF_AVAILABLE") and "NEWDOC" in pts:
                err("档位体系：%s 的允许落点不得含 NEWDOC（与 §4.3 相容矩阵冲突）" % lv)
            if lv == "NEWDOC_ONLY" and set(pts) != {"NEWDOC"}:
                err("档位体系：NEWDOC_ONLY 的允许落点必须恰为 NEWDOC，现为 %s" % (pts,))
    else:
        info("档位体系：TIER_ALLOWED 静态自检跳过（TIER_LEVELS 缺失已另行报错）")
    if not ERRS or not any("档位体系" in m for m in ERRS):
        info("档位体系：TIER_REQUIREMENT 与 TYPE_ORDER 键集合/键序一致，"
             "六种要求类型与相容矩阵自检通过")


def check_format_matrix():
    """格式矩阵守卫（v3.28.0，风格同 check_tier_requirement）。

    格式维度新增 pptx/mindmap 后，「哪类交付物支持哪些格式」不能再靠三个生成器
    字典的隐式键对齐——PPT_GEN/MINDMAP_GEN 漏写一类是**静默缺口**，现有守卫发现不了。
    本守卫六判据（全部 AST 字面求值，静态校验、不跑生成流程）：
      1. FORMAT_ALL 键集合 == FORMAT_LABEL 键集合（少/多即报）；
      2. FORMAT_FALLBACK ∈ FORMAT_ALL；
      3. --formats 帮助串列出的键与 FORMAT_ALL 双向咬合（防帮助串漏登某键）；
      4. PPT_TYPES/MINDMAP_TYPES ⊆ TYPE_ORDER，且 PPT_TYPES ⊆ MINDMAP_TYPES
         （能出 PPT 的必能出导图——PPT 页面可用导图插图）；
      5. PPT_TYPES 各类的 TIER_REQUIREMENT ∈ {NEWDOC_ONLY, CITE_FIDELITY}
         （防把原稿操作件塞进 PPT——幻灯片冒充原稿是保真体系的破口）；
      6. PPT_GEN/MINDMAP_GEN 键集合 ⊆ 对应覆盖集，且 PPT_TYPES 每类都有导图。
    """
    # v3.31.0 引擎拆分：格式家族常量与生成器字典搬到 format-engine.py，
    # 而 TYPE_ORDER／TIER_REQUIREMENT 属交付物类型真源，仍在 make-docx.py。
    # 故两张 AST 分别解析、合并查表——**两边都读**才是拆分后不瞎的写法；
    # 只改路径不改判据，会让第 4/5 条悄悄降级成「未定义即报」的假红。
    mp = os.path.join(HERE, "format-engine.py")
    mp2 = os.path.join(HERE, "make-docx.py")
    try:
        import ast as _ast
        tree = _ast.parse(_read(mp))
        tree2 = _ast.parse(_read(mp2))
    except Exception as e:  # noqa: BLE001
        err("格式矩阵：无法解析 format-engine.py / make-docx.py（%s）" % e)
        return
    want = ("FORMAT_ALL", "FORMAT_FALLBACK", "FORMAT_LABEL",
            "PPT_TYPES", "MINDMAP_TYPES", "TYPE_ORDER", "TIER_REQUIREMENT")
    defs = {}
    for node in list(tree.body) + list(tree2.body):
        if isinstance(node, _ast.Assign) and len(node.targets) == 1 \
                and isinstance(node.targets[0], _ast.Name):
            name = node.targets[0].id
            if name in want:
                try:
                    defs[name] = _ast.literal_eval(node.value)
                except Exception:  # noqa: BLE001
                    err("格式矩阵：%s 不是可字面求值的常量" % name)
    # PPT_GEN/MINDMAP_GEN 是函数字典（值不可字面求值），只取键名
    gens = {}
    for node in list(tree.body) + list(tree2.body):
        if isinstance(node, _ast.Assign) and len(node.targets) == 1 \
                and isinstance(node.targets[0], _ast.Name) \
                and node.targets[0].id in ("PPT_GEN", "MINDMAP_GEN"):
            try:
                gens[node.targets[0].id] = sorted(
                    k.value for k in node.value.keys)
            except Exception:  # noqa: BLE001
                err("格式矩阵：%s 不是以字符串字面量为键的字典" % node.targets[0].id)
    for name in want:
        if name not in defs:
            err("格式矩阵：未定义 %s（格式真源缺失，应在 format-engine.py 或 make-docx.py）" % name)
            return
    fa, fb, fl = defs["FORMAT_ALL"], defs["FORMAT_FALLBACK"], defs["FORMAT_LABEL"]
    if not isinstance(fa, list) or not fa:
        err("格式矩阵：FORMAT_ALL 须为非空列表")
        return
    # 第 1 条：FORMAT_ALL == FORMAT_LABEL 键集
    if set(fa) != set(fl):
        err("格式矩阵：FORMAT_ALL 与 FORMAT_LABEL 键集合不一致"
            "（缺 %s / 多 %s）" % (sorted(set(fa) - set(fl)) or "无",
                                  sorted(set(fl) - set(fa)) or "无"))
    # 第 2 条：兜底 ∈ 全集
    if fb not in fa:
        err("格式矩阵：FORMAT_FALLBACK=%r 不在 FORMAT_ALL 内" % fb)
    # 第 3 条：帮助串双向咬合
    m = re.search(r'"--formats".*?help="逗号分隔：([a-z,]+)', _read(mp2), re.S)
    if not m:
        err("格式矩阵：--formats 帮助串未匹配到「逗号分隔：<清单>」——格式数守卫与帮助串双向咬合失明")
    else:
        help_keys = [x for x in m.group(1).split(",") if x]
        miss = sorted(set(fa) - set(help_keys))
        extra = sorted(set(help_keys) - set(fa))
        if miss or extra:
            err("格式矩阵：--formats 帮助串与 FORMAT_ALL 不一致"
                "（帮助串缺 %s / 多 %s）——帮助串是格式数真源，漏登即静默少数" % (miss or "无", extra or "无"))
    to = defs["TYPE_ORDER"]
    pt, mt = defs["PPT_TYPES"], defs["MINDMAP_TYPES"]
    # 第 4 条：覆盖集 ⊆ TYPE_ORDER，且 PPT ⊆ 导图
    for label, s in (("PPT_TYPES", pt), ("MINDMAP_TYPES", mt)):
        if not isinstance(s, tuple) or not s:
            err("格式矩阵：%s 须为非空元组" % label)
        elif set(s) - set(to):
            err("格式矩阵：%s 含 TYPE_ORDER 之外的类型：%s" % (label, sorted(set(s) - set(to))))
    if isinstance(pt, tuple) and isinstance(mt, tuple) and set(pt) - set(mt):
        err("格式矩阵：PPT_TYPES 不是 MINDMAP_TYPES 的子集（多出 %s）——"
            "能出 PPT 的必能出导图（PPT 页可插导图 PNG）" % sorted(set(pt) - set(mt)))
    # 第 5 条：PPT 类必须是新建/引文类（防幻灯片冒充原稿）
    tier = defs["TIER_REQUIREMENT"]
    for t in pt:
        if tier.get(t) not in ("NEWDOC_ONLY", "CITE_FIDELITY"):
            err("格式矩阵：PPT_TYPES 含原稿级/内容级交付物 %s（要求=%s）——"
                "PPT 仅覆盖 NEWDOC_ONLY/CITE_FIDELITY 类，原稿操作件不得做成幻灯片"
                % (t, tier.get(t)))
    # 第 6 条：GEN 字典键集 ⊆ 覆盖集，且 PPT 类都有导图
    if "PPT_GEN" not in gens:
        err("格式矩阵：format-engine.py 未定义 PPT_GEN（PPT 生成器字典缺失）")
    elif set(gens["PPT_GEN"]) != set(pt):
        err("格式矩阵：PPT_GEN 键集合与 PPT_TYPES 不一致"
            "（缺 %s / 多 %s）" % (sorted(set(pt) - set(gens["PPT_GEN"])) or "无",
                                  sorted(set(gens["PPT_GEN"]) - set(pt)) or "无"))
    if "MINDMAP_GEN" not in gens:
        err("格式矩阵：format-engine.py 未定义 MINDMAP_GEN（导图生成器字典缺失）")
    elif isinstance(mt, tuple):
        if set(gens["MINDMAP_GEN"]) - set(mt):
            err("格式矩阵：MINDMAP_GEN 含 MINDMAP_TYPES 之外的类型：%s"
                % sorted(set(gens["MINDMAP_GEN"]) - set(mt)))
        elif isinstance(pt, tuple) and set(pt) - set(gens["MINDMAP_GEN"]):
            err("格式矩阵：PPT_TYPES 中 %s 无导图生成器（PPT 类必有导图）"
                % sorted(set(pt) - set(gens["MINDMAP_GEN"])))
    # 第 7 条（v3.32.0）：image 家族咬合——
    #   a. "image" ∈ FORMAT_ALL 时，IMAGE_TYPES/IMG_TYPES 必须在 format-engine.py 定义；
    #   b. IMAGE_TYPES 六子格式 ⊆ {png,jpg,webp,gif,svg,ico}（防写错扩展名）；
    #   c. --image-formats 帮助串列出的子格式与 IMAGE_TYPES 双向咬合；
    #   d. --image-formats 参数必须排在 --formats 之后（数字口径守卫的惰性正则依赖此顺序）。
    if "image" in fa:
        want_img = ("IMAGE_TYPES", "IMG_TYPES")
        idefs = {}
        for node in tree.body:
            if isinstance(node, _ast.Assign) and len(node.targets) == 1 \
                    and isinstance(node.targets[0], _ast.Name) \
                    and node.targets[0].id in want_img:
                try:
                    idefs[node.targets[0].id] = _ast.literal_eval(node.value)
                except Exception:  # noqa: BLE001
                    err("格式矩阵：%s 不是可字面求值的常量" % node.targets[0].id)
        for name in want_img:
            if name not in idefs:
                err("格式矩阵：format-engine.py 未定义 %s（image 家族真源缺失）" % name)
        it = idefs.get("IMAGE_TYPES")
        if isinstance(it, tuple):
            bad_sub = [x for x in it if x not in ("png", "jpg", "webp", "gif", "svg", "ico")]
            if bad_sub:
                err("格式矩阵：IMAGE_TYPES 含不认识的子格式 %s" % bad_sub)
        m2 = re.search(r'"--image-formats".*?help="逗号分隔：([a-z,]+)', _read(mp2), re.S)
        if not m2:
            err("格式矩阵：--image-formats 帮助串未匹配到「逗号分隔：<清单>」——"
                "image 家族的子格式咬合失明")
        elif isinstance(it, tuple):
            h2 = [x for x in m2.group(1).split(",") if x]
            if set(h2) != set(it):
                err("格式矩阵：--image-formats 帮助串与 IMAGE_TYPES 不一致"
                    "（帮助串缺 %s / 多 %s）" % (sorted(set(it) - set(h2)) or "无",
                                                sorted(set(h2) - set(it)) or "无"))
        src_mk = _read(mp2)
        pos_f = src_mk.find('"--formats"')
        pos_i = src_mk.find('"--image-formats"')
        if pos_f < 0 or pos_i < 0 or pos_i < pos_f:
            err("格式矩阵：--image-formats 必须声明在 --formats 之后——"
                "数字口径守卫的惰性正则按「--formats 之后第一处逗号清单」取格式数，"
                "顺序颠倒会把 image 子格式当成格式清单（格式数 8 被读成 6）")
    if not ERRS or not any("格式矩阵" in m for m in ERRS):
        info("格式矩阵：FORMAT_ALL %d 种（image 家族 %d 子格式），覆盖集与生成器字典、"
             "要求类型、帮助串判据自检通过"
             % (len(fa), len(idefs.get("IMAGE_TYPES") or ())))


def check_html_online_guard():
    """HTML 在线增强版守卫（v3.28.0）。

    在线版把白名单 CDN 外链写进产物 HTML——「离线零外部资源」的承诺就此有了例外，
    例外若无守卫必然回潮（要么默认变在线、要么白名单外偷偷加域）。五条断言：
      ① HTML_CDN_ALLOW 存在且非空；
      ② 每项都是纯主机名（无 scheme/路径/端口，防写成 "https://x/y" 绕过比对）；
      ③ 与 SECURITY.md 白名单名单双向一致（同 check_net_tiers 的咬合手法）；
      ④ format-engine.py 全文除常量定义外不得出现白名单以外的 http(s):// 主机字样；
      ⑤ html_page 的 online 参数默认值必须为 False（防「默认在线」回潮）。

    v3.31.0：本守卫原本读 make-docx.py，引擎拆分后白名单与 html_page 都搬进
    format-engine.py——只改代码不改守卫，守卫就会对着空文件「零命中通过」，是假绿。
    E0 口径：脚本自身不出网（红线是「脚本不出网」），产物含外链不改档位——
    本守卫只盯字符串层面的白名单，不涉及任何 import/网络调用。
    """
    # v3.31.0：白名单真源随格式引擎搬到 format-engine.py；hereafter 只读那一个文件。
    mp = os.path.join(HERE, "format-engine.py")
    src = _read(mp)
    m = re.search(r"^HTML_CDN_ALLOW\s*=\s*\(([^)]*)\)", src, re.M | re.S)
    if not m:
        err("HTML 在线守卫：format-engine.py 未定义 HTML_CDN_ALLOW（白名单真源缺失）")
        return
    allow = [x.strip().strip("'\"") for x in m.group(1).split(",") if x.strip().strip("'\"")]
    if not allow:
        err("HTML 在线守卫：HTML_CDN_ALLOW 为空——在线版将无任何合法外链域")
        return
    for h in allow:
        if re.match(r"^[a-zA-Z][a-zA-Z0-9+.-]*://", h) or "/" in h or ":" in h:
            err("HTML 在线守卫：白名单项 %r 不是纯主机名（不得含 scheme/路径/端口）" % h)
        elif not re.match(r"^[a-z0-9][a-z0-9.-]*\.[a-z]{2,}$", h):
            err("HTML 在线守卫：白名单项 %r 不像合法域名" % h)
    # ③ 与 SECURITY.md 双向一致
    sec_path = os.path.join(ROOT, "SECURITY.md")
    if not os.path.exists(sec_path):
        err("HTML 在线守卫：找不到 SECURITY.md——白名单名单无从比对")
    else:
        sec = _read(os.path.join(ROOT, "SECURITY.md"))
        i = sec.find("白名单 CDN")
        if i < 0:
            err("SECURITY.md 未写「白名单 CDN」段——在线版外链名单须在文档登记，"
                "否则承诺与实现分家（25.2 形态）")
        else:
            sec_hosts = set(re.findall(r"[a-z0-9][a-z0-9.-]*\.[a-z]{2,}",
                                       sec[i:i + 600]))
            sec_hosts = {h for h in sec_hosts if h in allow} | {
                h for h in allow if h in sec[i:i + 600]}
            miss = [h for h in allow if h not in sec[i:i + 600]]
            extra = [h for h in re.findall(r"(?:cdn|fonts)[a-z0-9.-]*\.[a-z]{2,}", sec[i:i + 600])
                     if h not in allow]
            if miss or extra:
                err("HTML 在线守卫：SECURITY.md 白名单名单与 HTML_CDN_ALLOW 不一致"
                    "（文档缺 %s / 文档多 %s）；两处须同步" % (miss or "无", extra or "无"))
    # ④ 白名单外 http(s):// 主机字样（xmlns 命名空间是标记语法不是外链，先剥除——
    #   v3.29.0 起 mindmap 产物为 SVG，模板含 xmlns="http://www.w3.org/2000/svg" 属正常）
    body = re.sub(r'xmlns="https?://[^"]+"', "", src[m.end():])
    for hm in re.finditer(r"https?://([a-zA-Z0-9.-]+)", body):
        host = hm.group(1).lower()
        if host not in [h.lower() for h in allow]:
            err("HTML 在线守卫：format-engine.py 出现白名单以外的主机字样 %s——"
                "在线版外链域只许 %s，如需扩展请先改白名单真源并同步 SECURITY.md"
                % (host, allow))
            break
    # ⑤ online 默认必须 False
    if not re.search(r"def html_page\([^)]*online\s*=\s*False", src):
        err("HTML 在线守卫：html_page 的 online 参数默认值不是 False——"
            "「默认离线」的承诺不许回潮（在线必须显式 --html-online）")
    if not ERRS or not any("HTML 在线守卫" in m for m in ERRS):
        info("HTML 在线守卫：白名单 %s 与 SECURITY.md 双向一致，默认离线，自检通过" % allow)


def check_mindmap_single_source():
    """导图单一真源守卫（v3.30.0）。

    为什么立这条：思维导图有两条入口——交付物 `--formats mindmap`（数据＝审查规格）
    与精要总结第二十一节（数据＝文档正文大纲）。数据来源不同是设计，**但渲染器必须同一套**；
    若两处各写一套，改了一处另一处不跟，就会静默分家（铁律 §13）。此前"同源"只写在
    SKILL 文档里，没有任何代码在盯——正是「文档写一套、代码做一套」的 25.2 形态。

    四条断言（AST 静态）：
      ① mindmap_svg / mindmap_html / mindmap_png 三个渲染函数存在且可解析；
      ② export_summary_mindmap（精要入口）的函数体必须**直接调用**上述三个函数名；
      ③ export_mindmap（交付物入口）同样必须调用三者（默认 SVG，HTML/PNG 按开关）；
      ④ 精要产物必须落隔离目录——函数体须出现 summary_dir 调用（防"总结件混进审查件"）。
    """
    # v3.31.0：三个渲染器搬进 format-engine.py，两个入口 wrapper 留在 make-docx.py
    # （export_summary_mindmap 要写 _精要总结/ 隔离目录、export_mindmap 要用 CLI 侧 outname）。
    # 故两个文件都解析：渲染函数找 format-engine，入口 wrapper 找 make-docx。
    # 只改一处路径就会让下面四条断言全部落空、守卫静默变瞎。
    mp = os.path.join(HERE, "make-docx.py")
    mp2 = os.path.join(HERE, "format-engine.py")
    try:
        import ast as _ast
        tree = _ast.parse(_read(mp))
        tree2 = _ast.parse(_read(mp2))
    except Exception as e:  # noqa: BLE001
        err("导图单一真源：无法解析 make-docx.py / format-engine.py（%s）" % e)
        return
    funcs = {}
    for node in list(tree.body) + list(tree2.body):
        if isinstance(node, _ast.FunctionDef):
            funcs[node.name] = node
    render = ("mindmap_svg", "mindmap_html", "mindmap_png")
    lack = [f for f in render if f not in funcs]
    if lack:
        err("导图单一真源：缺少渲染函数 %s——两种入口须共用同一套渲染器" % "、".join(lack))
        return
    for entry, need_dir in (("export_summary_mindmap", True), ("export_mindmap", False)):
        fn = funcs.get(entry)
        if fn is None:
            err("导图单一真源：缺少入口函数 %s" % entry)
            continue
        calls = {n.func.id for n in _ast.walk(fn)
                 if isinstance(n, _ast.Call) and isinstance(n.func, _ast.Name)}
        miss = [r for r in render if r not in calls]
        if miss:
            err("导图单一真源：%s 未调用 %s——另起了一套渲染实现，两入口就此分家（第 12 条）"
                % (entry, "、".join(miss)))
        if need_dir and "summary_dir" not in calls:
            err("导图单一真源：export_summary_mindmap 未调用 summary_dir——"
                "精要产物必须落 _精要总结/ 隔离目录，不得与审查件混放")
    if not ERRS or not any("导图单一真源" in m for m in ERRS):
        info("导图单一真源：交付物与精要总结两入口共用 svg/html/png 三渲染器，精要产物隔离输出，自检通过")


def check_gitignore():
    """`.gitignore` 有效性守卫：防"行尾注释"写法让规则**静默失效**。

    gitignore **不支持行尾注释**——`#` 只有位于**行首**才是注释；写在路径后面会被
    当作路径的一部分（如 `core/x.json    # 说明` 匹配的是名为
    `core/x.json    # 说明` 的文件）。规则于是形同虚设，**且不报任何错**。
    V3.11.8 实测踩到：三条生成物规则（`.integrity.json` / `_rules-baseline.json` /
    `_smoke-baseline.json`）因此长期失效，直到有人 `git add -A` 才发现。

    本守卫断言：.gitignore 中每条**非注释、非空**行都不得含 `#`。
    """
    p = os.path.join(os.path.dirname(ROOT), ".gitignore")
    if not os.path.exists(p):
        info("gitignore：仓库根无 .gitignore，跳过")
        return
    bad = []
    for i, line in enumerate(_read(p).splitlines(), 1):
        s = line.strip()
        if not s or s.startswith("#"):
            continue
        if "#" in s:
            bad.append("第 %d 行含行尾注释（# 后被当路径一部分，规则会静默失效）：%s"
                       % (i, s[:56]))
    if bad:
        err("gitignore 写法有误 %d 处：%s" % (len(bad), "；".join(bad[:3])))
    else:
        info("gitignore：无行尾注释写法（规则不会静默失效）")


def check_skill_ext_lowercase():
    """封装扩展名小写守卫：`.skill` 必须全小写，防止回流成 `.Skill`。

    V3.11.9 起，分发包主格式扩展名由 `.Skill` 统一改为全小写 `.skill`——部分系统
    做扩展名匹配时**大小写敏感**，统一小写更稳妥。为防日后有人照旧例写回大写，
    本守卫断言两件事：

    1. `pack.py` 的 `FMT_EXT["skill"]` 值全小写（真源本身不能是大写）；
    2. 入口文档与脚本中不出现作为**格式引用**的大写 `.Skill`（解释性提及除外，
       由 `ALLOW` 白名单显式放行，如变更说明里"此前为大写 `.Skill`"这类记载）。
    """
    # 1) 真源：FMT_EXT 的 skill 值须全小写
    pack = os.path.join(HERE, "pack.py")
    if not os.path.exists(pack):
        info("封装扩展名：未找到 pack.py，跳过")
        return
    src = _read(pack)
    m = re.search(r'FMT_EXT\s*=\s*\{[^}]*"skill"\s*:\s*"([^"]*)"', src)
    if not m:
        warn("封装扩展名：未能解析 pack.py 的 FMT_EXT，跳过")
        return
    if m.group(1) != m.group(1).lower():
        err("pack.py 的 FMT_EXT[\"skill\"] 应为全小写：当前 %r" % m.group(1))
        return

    # 2) 文档与脚本中不得出现作为格式引用的大写 .Skill
    # 放行清单：变更说明里需保留"此前为大写 `.Skill`"的历史记载。
    allow_docs = {"VERSION.md"}        # 版本沿革，须保留历史版本当时的写法
    allow_scripts = {"pack.py", "check.py"}   # 变更说明与守卫本身需引用"错误形态"
    bad = []
    for rel in ("SKILL.md", "README.md", "VERSION.md", "SECURITY.md",
                "安装使用教程.md", "文档合规审查助手AI合同提示词版.md"):
        if rel in allow_docs:
            continue
        for ln, line in enumerate(_doc_lines(rel), 1):
            if ".Skill" in line:
                bad.append("%s:%d" % (rel, ln))
    for p in _walk(HERE, exts=(".py", ".ps1")):
        if os.path.basename(p) in allow_scripts:
            continue
        # 2026-12-15 拆包：chk_*.py 是 check.py 的实现细节（同一守卫本体），按 check.py 同等放行
        if _is_chk_internal(p):
            continue
        for ln, line in enumerate(_read_doc(p, rel).splitlines(), 1):
            if ".Skill" in line:
                bad.append("%s:%d" % (os.path.relpath(p, ROOT), ln))
    if bad:
        err("发现大写 .Skill 格式引用 %d 处（应为小写 .skill）：%s"
            % (len(bad), "、".join(bad[:5])))
    else:
        info("封装扩展名：FMT_EXT 全小写，文档/脚本无大写 .Skill 回流")

