# -*- coding: utf-8 -*-
# 2026-12-15 架构重构·C：check.py 按域拆包 — review 域判据
# 函数体原样搬自 scripts/check.py（拆分前），仅改变存放位置。
import chk_shared as _S
for _k, _v in list(vars(_S).items()):
    if not _k.startswith('__') and _k not in globals():
        globals()[_k] = _v
del _k, _v

def check_note_order():
    """审查意见四字段呈现顺序咬合（v3.36.0 定稿）：**评级→风险描述→修改建议→法律依据**。

    三处同序才算「一概念一处」：make-docx.py 的 _note_fields（Word 批注四处共用同一份）、
    doc_report 正文段落、format-engine.py 的 xl_report 表头。
    顺序漂移＝同一条意见在不同交付物里长得不一样，改一处忘其余就靠这里拦；
    文档侧旧列序由 _check_doc_consistency 的 FORBID 注册表拦。
    """
    mk = _read(os.path.join(ROOT, "scripts", "make-docx.py"))
    pos = [mk.find(k) for k in NOTE_ORDER]
    if -1 in pos:
        err("意见顺序：make-docx.py 缺四字段标记（%s）" % "、".join(
            k for k, p in zip(NOTE_ORDER, pos) if p < 0))
    elif pos != sorted(pos):
        err("意见顺序：make-docx.py 四字段不是「评级→风险描述→修改建议→法律依据」——"
            "批注与报告共用的顺序真源被改序")
    else:
        info("意见顺序：make-docx.py 批注四字段按定稿顺序")
    # doc_report 正文段落：风险描述 → 修改建议 → 法律依据
    trio = ["风险描述：", "修改建议（可直接采用的条款文本）：", "法律依据："]
    tpos = [mk.find(k) for k in trio]
    if -1 in tpos:
        warn("意见顺序：make-docx.py doc_report 缺段落标签（%s）" % "、".join(
            k for k, p in zip(trio, tpos) if p < 0))
    elif tpos != sorted(tpos):
        err("意见顺序：doc_report 正文段落不是「风险描述→修改建议→法律依据」")
    # Excel 审查意见表表头：评级 → 风险描述 → 修改建议 → 法律依据
    fe = _read(os.path.join(ROOT, "scripts", "format-engine.py"))
    m = re.search(r"def xl_report\(spec\):\s*\n.*?_new_sheet\([^,]+,\s*\[(.*?)\]", fe, re.S)
    if not m:
        warn("意见顺序：format-engine.py 未解析到 xl_report 表头（函数被改形？）")
    else:
        hdr = m.group(1)
        hpos = [hdr.find('"%s"' % k) for k in ("评级", "风险描述", "修改建议", "法律依据")]
        if -1 in hpos:
            err("意见顺序：xl_report 表头缺列（%s）" % "、".join(
                k for k, p in zip(("评级", "风险描述", "修改建议", "法律依据"), hpos) if p < 0))
        elif hpos != sorted(hpos):
            err("意见顺序：xl_report 表头不是「评级→风险描述→修改建议→法律依据」")
        else:
            info("意见顺序：xl_report 表头按定稿顺序")


def check_reviewer_three_asks():
    """审查人署名：使用者自己填 → 问满三次 → 兜底署名。

    真出过事：文档示例里写着 `--reviewer 胡皓`，模型照着抄，于是一份本该由使用者
    自己署名的意见书上印了别人的名字。这不是格式问题——**文书上写谁，谁就是责任主体**，
    Word 修订痕迹里的 w:author 也是它，对方逐条接受／拒绝时看到的就是这个名字。

    所以三处必须对齐：脚本常量（最后防线）、SKILL.md 口径段（AI 侧行为）、
    文档里的命令行示例（别把名字写死，模型会把它当默认值抄走）。
    **兜底名的真源只在脚本里**，本函数不另写一份，只比对。
    """
    base = ROOT
    p_mk = os.path.join(base, "scripts", "make-docx.py")
    mk = _read(p_mk) if os.path.exists(p_mk) else ""
    m = re.search(r'REVIEWER_FALLBACK\s*=\s*"([^"]+)"', mk)
    if not m:
        err("scripts/make-docx.py 缺 REVIEWER_FALLBACK 常量——兜底署名无处定义，"
            "三次问不到名字时脚本只能报错退出（旧行为）。")
        return
    fb = m.group(1)

    sk = _read_skill(os.path.join(base, "SKILL.md"))
    if "三次追问与兜底" not in sk:
        err("SKILL.md 缺「三次追问与兜底」口径段——审查人会退回「问一次、不填就报错」。")
    if fb not in sk:
        err("SKILL.md 未写明兜底署名「%s」（脚本里的值）——两处名字不一致，"
            "使用者看到的署名会与文档承诺不同。" % fb)

    # v3.47.25：兜底署名由「文档合规审查助手AI」改为 LAWYER（与快审固定署名统一）。
    # 旧兜底名带书名号/反引号的写法是旧口径的指纹，回潮即报——
    # 产品名「文档合规审查助手AI合同」不含这些定界符，不会误伤。
    _old_fb_pats = ("按「文档合规审查助手AI」", "落兜底署名 **`文档合规审查助手AI`**",
                    "署「文档合规审查助手AI」")
    for fn in ("SKILL.md", "README.md", "安装使用教程.md"):
        p = os.path.join(base, fn)
        if not os.path.exists(p):
            continue
        t = _read_doc(p, fn)
        for pat in _old_fb_pats:
            if pat in t:
                err("%s 留着旧兜底署名「文档合规审查助手AI」——v3.47.25 起兜底署名为 LAWYER（与快审固定署名统一）。" % fn)

    # 旧口径回潮：改了行为却留着旧话，模型会照着旧话办事
    for fn in ("SKILL.md", "README.md", "安装使用教程.md", "drafting-guide.md", "提示词版.md"):
        p = os.path.join(base, fn)
        if not os.path.exists(p):
            continue
        for i, ln in enumerate(_read_doc(p, fn).splitlines(), 1):
            if "不填不产出" in ln and "已废止" not in ln:
                err("%s:%d 留着「不填不产出」旧口径——现为三次追问后兜底署名，不阻断出件。" % (fn, i))
            if "审查人必填" in ln:
                err("%s:%d 写着「审查人必填」——审查人由使用者自己填，三次不填落兜底名。" % (fn, i))

    # 命令行示例里写死具体人名：模型会把示例当默认值照抄，这正是上次出事的路径
    pat = re.compile(r"--reviewer\s+([\u4e00-\u9fa5]{2,5})")
    for fn in ("SKILL.md", "README.md", "安装使用教程.md", "提示词版.md", "scripts/make-docx.py"):
        p = os.path.join(base, fn)
        if not os.path.exists(p):
            continue
        for i, ln in enumerate(_read_doc(p, fn).splitlines(), 1):
            for mm in pat.finditer(ln):
                who = mm.group(1)
                if who in (fb, "冒烟测试"):
                    continue
                err("%s:%d 命令示例里写死了审查人「%s」——模型会把它当默认值照抄，"
                    "改用 `--reviewer \"<审查人姓名>\"` 占位。" % (fn, i, who))

    # 兜底不可静默：落到兜底名时必须说出来，否则使用者不知道文书没署名
    if "按兜底署名" not in sk:
        err("SKILL.md 未要求「落兜底时在终端汇总明说」——静默兜底等于让使用者以为署了名。")
    else:
        info("审查人署名：使用者自填 → 问满三次 → 兜底「%s」（脚本/口径/示例三处一致）" % fb)


def check_brief_card():
    """预读卡（步骤 1.0.2）：脚本在、位置对、口径不漂。

    为什么值得单独守：预读卡是"先看清楚再决定动作"的唯一落点，三处最容易坏——
      ① **位置被挪**：跑到 1.0.1 涉密门之前，等于「先读完全文再问能不能给 AI 看」；
      ② **判断混进来**：摘要写「风险较高」「建议补充」，使用者会以为已经审过，
         真正的审查意见反被当成重复；
      ③ **超长装通读**：五万字只看了前三章，却按全文下结论。
    这三条都不是笔误，是省事的方向，所以必须由机器盯。
    """
    base = ROOT
    bp = os.path.join(base, "scripts", "brief.py")
    if not os.path.exists(bp):
        err("缺 scripts/brief.py——预读卡的字数／章节／表格必须由脚本算；没有脚本就只能目测，"
            "五万字的长文必然数错，错数会把「要不要分批」的判断一起带偏")
        return
    sk = os.path.join(base, "SKILL.md")
    if not os.path.exists(sk):
        return
    src = _read_skill(sk)

    # ① 节标题必须在（带冒号＋首句，与导航行「**1.0.1 涉密门**」区分开——
    #    导航行也含这三串前缀，按前缀找会永远"顺序正确"，那这条守卫就白设了）
    marks = {"1.0.1 涉密门：这份文件能不能给 AI 看": "涉密门",
             "1.0.2 预读卡：先把这份文件看清楚": "预读卡",
             "1.0.3 开场清单（先问交互模式": "开场清单"}
    pos = {}
    for m, name in marks.items():
        i = src.find("**" + m)
        if i < 0:
            err("SKILL.md 缺步骤节「**%s**」——%s 那一节被删或改名，流程链断了" % (m, name))
            continue
        pos[name] = i
    if len(pos) == 3:
        if not (pos["涉密门"] < pos["预读卡"] < pos["开场清单"]):
            err("预读卡的顺序错了：现为 涉密门(%d) / 预读卡(%d) / 开场清单(%d)。"
                "预读要读正文，必须排在涉密门之后；要先看见东西再决定动作，必须排在清单之前"
                % (pos["涉密门"], pos["预读卡"], pos["开场清单"]))
        else:
            info("预读卡位置正确：涉密门 → 预读卡 → 开场清单（读完前先问、看清后再问）")

    # ② 零判断口径句
    for must, why in (
        ("只复述、零判断", "摘要零判断的总口径句"),
        ("预读不是审查", "为什么不许在预读里下判断的理由句"),
        ("未通读全文", "超长抽样必须如实声明的口径"),
        ("3 万字", "抽样阈值口径"),
        ("预读已判，可改", "清单预填标记——同一件事不问两遍"),
        ("二、主题与主体", "卡面第二节：文档标题与当事人必须进卡，律师第一问是「什么合同、谁跟谁」"),
        ("一、文件与痕迹", "卡面第一节：修订／批注／密级必须进卡——决定「读的是不是定稿」与涉密门"),
        ("三、关键要素", "卡面第三节：金额／期限／空白待填／编号断裂必须进卡，审前就知道有什么没填"),
        ("只报数量，不列原文", "敏感信息口径：卡面会被转交，列原文等于二次泄露"),
        ("**页数**", "v3.47.17 体量节必须带页数——使用者看篇幅第一眼是页数，不是字符数"),
        ("不许按字数估算页数", "页数取值口径：取不到就说未标注，估一个数等于在会被转交的卡上说假话"),
    ):
        if must not in src:
            err("SKILL.md 缺预读卡口径「%s」（%s）——口径句被删，下一版就会按「顺口」的写法走样"
                % (must, why))
    bsrc = _read(bp)
    for tok, why in (("| 页数 |", "预读卡脚本未输出页数行——口径写了、卡上没有"),
                     ("不按字数估算", "页数缺失时的兜底写法没了"),
                     ('info.get("pages")', "页数字段没接进体量节")):
        if tok not in bsrc:
            err("brief.py 体量节缺「%s」：%s" % (tok, why))

    # ③ 反例：把「先抛菜单」写成默认做法
    i_menu = src.find("步骤 0.5 向导入口")
    if i_menu > 0:
        seg = src[i_menu:i_menu + 2600]
        if "先别抛这道菜单" not in seg and "有文件先预读" not in seg:
            err("步骤 0.5 菜单缺「有文件先预读」分叉——不给这句，模型会先抛菜单再预读，"
                "顺序反了：使用者还没看见文件就被问要做什么")

    # ③之二 首轮主动出菜单：无文件时首轮要在免责声明后主动列一次菜单，
    #    否则用户进来只见一段免责声明、不知从何下手（概述栏又是给机器看的），
    #    那张做得很不错的分组菜单就永远没人撞见。须两半都在：主动出 + 有文件例外。
    if "首轮主动出菜单" not in src:
        err("SKILL.md 缺「首轮主动出菜单」规则——无文件首轮只甩免责声明，"
            "用户看不到那张分组菜单就先被劝退")
    if "不必等对方先说「向导」" not in src:
        err("首轮主动出菜单的规则没写「不必等对方先说『向导』」——"
            "不点破这层，模型仍会等口令，等于没改")
    if "有文件时不适用本条" not in src:
        err("首轮主动出菜单缺「有文件时不适用」边界——"
            "不写例外，模型会对已给文件的用户也先抛菜单，把 1.0.1→1.0.2 顺序倒过来")

    # ④ 提示词版也要有预读卡，且必须按「无脚本」的能力边界写（v3.44.0）。
    #    这是最隐蔽的一处：完整版 v3.41～v3.43 改了三轮，提示词版一个字没动，
    #    而所有守卫都只读 SKILL.md——它落后三版也没人知道。提示词版恰恰是
    #    「不安装、直接粘贴就能用」的那份，用户拿到的最可能是它。
    pv = os.path.join(base, "文档合规审查助手AI合同提示词版.md")
    if os.path.exists(pv):
        pvt = _read(pv)
        if "0.5 **预读卡" not in pvt:
            err("提示词版缺 0.5 预读卡——它是直接粘贴就能用的那份，"
                "没有这一节，用户第一份输出里就没有「什么文件、谁跟谁、什么没填」")
        for must, why in (
            ("本版不可判", "无脚本的能力边界：字数／页数／修订痕迹／属性必须明写「不可判」并说原因，"
                           "不能拍脑袋报数，也不能把「看不到」说成「没有」"),
            ("未统计（本版无脚本）", "字数一栏的固定写法"),
            ("二、主题与主体", "与完整版同步：文档标题与当事人逐方进卡"),
            ("三、关键要素", "与完整版同步：金额期限照录／空白待填／编号缺重号／附件引用／敏感信息"),
            ("只报数量、不列原文", "敏感信息口径：提示词版的卡面同样会被当审查意见附页转交"),
            ("整体概要", "摘要与完整版同步：整体概要，一眼看懂，不是逐章精读"),
            ("不逐章", "摘要按整体概写、不按章逐段展开——精读是精要总结的活儿"),
            ("照抄原词", "关键数据照录，不换算、不同义替换"),
        ):
            if must not in pvt:
                err("提示词版预读卡缺「%s」（%s）——完整版改了这处而提示词版没跟上，"
                    "同一功能两个版本两套口径" % (must, why))
        # 首轮主动出菜单也要同步到提示词版——它恰恰是直接粘贴就能用的那份，
        # 用户拿到的最可能是它，完整版改了而它没跟上，等于多数人仍看不到菜单。
        if "首轮主动出菜单" not in pvt:
            err("提示词版缺「首轮主动出菜单」规则——完整版首轮会主动列菜单，"
                "提示词版仍等口令，同一体验两个版本两套口径")
        if "给了文件时不适用" not in pvt:
            err("提示词版首轮主动出菜单缺「给了文件时不适用」边界——"
                "不写例外会对已给文件者也先抛菜单，倒了预读顺序")


def check_brief_summary_gate():
    """预读卡第八节「摘要」：先问能不能提交模型，拒绝时框架仍在、明写未生成。

    为什么单守这一处：摘要要读懂正文才写得出来，这一步是把正文交给模型。三处最容易坏——

      ① **问句被省掉**：出卡前不确认，等于默认把全文送去写摘要；
      ② **拒绝后留白**：摘要整段消失，看着像漏印，使用者分不清是「按我的选择没做」还是技能坏了；
      ③ **措辞写成「因不联网」**：审查模式下全文早已提交模型，摘要与审查读的是同一份正文，
         区别只在写不写那一段。写「不联网」字面意思是「文件没出去」，事实是已出去——
         **这是虚假的安全陈述，比不出摘要更坏**：使用者的卡会当审查意见附页交给客户，
         客户据此以为文件从未上传。

    前两条是省事的方向，第三条是"听起来更安全"的方向，三条都必须由机器盯。
    """
    base = ROOT
    sk = os.path.join(base, "SKILL.md")
    if not os.path.exists(sk):
        return
    src = _read_skill(sk)

    # ① 卡面第八节必须真在表格里——不在表里，摘要就只是条写作要求，拒绝时无处可落
    if "| 八、摘要 |" not in src:
        err("预读卡缺卡面第八节「| 八、摘要 |」——摘要不在卡面表里，就只是条写作要求；"
            "使用者选「不出摘要」时整段消失，看着像漏印，分不清是「按我的选择没做」还是技能坏了")

    # ①-b 脚本自己吐的卡面也要留第八节占位。否则模型图省事直接转 brief.py 的 stdout，
    #     卡就停在第七节，摘要整段消失——正是上面那条要防的「看着像漏印」。
    bp = os.path.join(base, "scripts", "brief.py")
    if os.path.exists(bp) and "**八、摘要**" not in _read(bp):
        err("brief.py 的卡面没有第八节占位——模型直接转脚本输出时，卡会停在第七节，"
            "摘要整段消失；留一行占位，「漏了」才能一眼看见")

    # ② 三档问句与三条落位文案
    for must, why in (
        ("不出摘要", "三档里的第 2 档：不出摘要但审查照做"),
        ("连正文也不提交", "三档里的第 3 档：与涉密门「是」同一条纯本地链路"),
        ("未生成：你选择不出摘要", "档 2 的落位文案（拒绝后不留白）"),
        ("未生成：涉密件未提交模型", "档 3 的落位文案"),
        ("一律说「提交模型」", "正确措辞口径：说提交模型，不说联网"),
        ("brief_text", "摘要素材须取脚本抽样结果，不许自己另截一段"),
        ("整体概要", "摘要的组织形态：整体概要、一眼看懂，不是逐章精读"),
        ("不逐章", "摘要按整体概写、不按章逐段展开——逐章精读已回退（v3.47.24）"),
        ("关键数据照抄原词", "概要的数据口径：照录不换算"),
        ("不据以编造", "截断章不许编没读到的中段——按章分块只是取材，概要据实写"),
        ("个人敏感信息不进摘要", "摘要同样会被转交，照抄手机号／身份证号就是二次泄露"),
    ):
        if must not in src:
            err("SKILL.md 缺摘要口径「%s」（%s）——口径句被删，下一版就会按「顺口」的写法走样"
                % (must, why))

    # ②-b 反向断言（v3.47.24）：摘要形态已回退为整体概要，卡面第八节那一行不得再写「逐章精读／一章一段」。
    #     只扫该表格行本身——正文里「不逐章」「逐章精读是精要总结的活儿」是否定式边界，属允许表述。
    for ln in src.splitlines():
        if ln.startswith("| 八、摘要 |"):
            if "逐章精读" in ln or "一章一段" in ln:
                err("卡面第八节摘要又写回「逐章精读／一章一段」——v3.47.24 已回退为整体概要；"
                    "逐章是精要总结的活儿，预读摘要要一眼看懂")
            if "整体概要" not in ln or "不逐章" not in ln:
                err("卡面第八节摘要缺「整体概要／不逐章」口径——一眼看懂的宗旨没写进卡面")

    # ③ 反例：把「不联网」写成摘要未生成的原因（虚假的安全陈述）。
    #    禁的是**成品文案**串，不是解释里对这个坏例子的引用——所以 SKILL.md 里可以
    #    写「因不联网……」当反例，但不能把整句写成可直接照抄的成品。
    i0 = src.find("**1.0.2 预读卡：")
    i1 = src.find("**1.0.3 开场清单")
    seg = src[i0:i1] if (i0 >= 0 and i1 > i0) else src
    for bad in ("因不联网隐匿", "因不联网，", "因不联网所以", "未生成：因不联网"):
        if bad in seg:
            err("预读卡里出现成品文案「%s」——审查模式下全文早已提交模型，摘要与审查读的是同一份正文；"
                "写成「不联网」字面意思是「文件没出去」，事实是已出去，"
                "属虚假的安全陈述（使用者会把卡交给客户）" % bad)


def check_interaction_mode():
    """交互双模式（步骤 1.0.3）：模式问、默认、三次兜底、切换、提示行、冒号速记，一样都不能少。

    为什么值得单独守：交互模式是用户「怎么答题」的开关，五处最容易坏——
      ① **模式问被省**：不问就整块清单砸出去，喜欢逐条的用户被逼着一次答完；
      ② **默认写反**：把「模式 2 一次答完」写成默认，与「三次不答→模式 1」自相矛盾；
      ③ **三次兜底被删**：不答就永远等下去，违背「收口后不再发问」；
      ④ **提示行被省**：用户不知道身在哪种模式、能切到哪种；
      ⑤ **旧流水号映射残留**：模式问占了 Qn，清单还写「Qn…Qn+10」，下一版就会重号。
    这些都不是笔误，是省事的方向，所以必须由机器盯。
    """
    base = ROOT
    sk = os.path.join(base, "SKILL.md")
    if not os.path.exists(sk):
        err("缺 SKILL.md——交互模式口径失去载体")
        return
    src = _read_skill(sk)
    i0 = src.find("**1.0.3 开场清单")
    i1 = src.find("**1.0.4 提问总纲")
    seg = src[i0:i1] if (i0 >= 0 and i1 > i0) else ""
    if not seg:
        err("SKILL.md 找不到「1.0.3 开场清单」一节——交互模式口径失去落点")
        return
    must = [
        ("模式 1 · 逐条询问（默认）", "模式 1 未定义为默认——「模式 1 为默认」是写死的口径"),
        ("模式 2 · 一次答完", "两种模式的名称没了，用户无从挑选"),
        ("问满三次不答 → 按模式 1", "三次不答兜底被删——不答就永远等下去，违背收口口径"),
        ("随时可切换（写死）", "「随时切换」口径没了——用户被锁死在开场选定的模式里"),
        ("〔当前：模式1 逐条｜发「模式2」改为一次答完〕", "模式 1 提示行模板没了——省略提示行的提问会变成执行走样"),
        ("〔当前：模式2 一次答完｜发「模式1」改为逐条问〕", "模式 2 提示行模板没了"),
        ("题号:答案", "冒号速记格式没了——模式 2 失去「没歧义、答完即走」的答法"),
        ("题号 k ＝ Qn+k", "流水号映射式没了——题号与 Qn 的对应关系漂了没人知道"),
        ("Qn+1…Qn+11", "清单占号区间没更新——模式问占了 Qn，清单应从 Qn+1 起"),
        ("Qn+12", "续号位置没更新——下一版会从旧位置续号造成重号"),
        ("回显是展示不是提问", "「先回显解析结果」的规则没了——模式 2 少一道防解析错的展示"),
    ]
    for token, why in must:
        if token not in seg:
            err("1.0.3 开场清单缺交互模式口径「%s」（%s）" % (token, why))
    # 反例：把模式 2 写成默认
    if re.search(r"我一次答完（默认", seg) or "模式 2（默认）" in seg or "模式 2 · 一次答完（默认）" in seg:
        err("交互模式默认写反——模式 1（逐条）才是默认，模式 2 只是备选；「三次不答→模式 1」也建立在它之上")
    # 反例：旧流水号映射残留（模式问占 Qn 之前的写法）
    for stale in ("Qn…Qn+10", "题号 4 ＝ Qn+3", "第 1 题＝Qn、第 11 题＝Qn+10", "从 Qn+11 续起"):
        if stale in seg:
            err("1.0.3 里残留旧流水号映射「%s」——交互模式问已占 Qn，清单应占 Qn+1…Qn+11（题号 k ＝ Qn+k）" % stale)
    # 全文级：旧映射散落在别处（第 216 行去向、1.3 各项「清单第 N 项 Qn+k」）
    for stale in ("清单第 3 项即 Qn+2", "第 3 项 Qn+2 收过", "第 4 项 Qn+3 收过",
                  "Qn+5 尺度", "清单 Qn+5 收", "（Qn+9）**收集", "Qn+9，无默认"):
        if stale in src:
            err("SKILL.md 全文残留旧流水号映射「%s」——清单题号已整体后移一位（题号 k ＝ Qn+k）" % stale)


def check_revision_baseline():
    """修订基线必问＋选项一律字母序号（步骤 1.0.3 第 11 题子项）。

    为什么值得单独守：预读卡报「未接受修订」后，脚本读到的是「含插入、不含删除」
    的文本，与任何一方的定稿都不同——审之前必须由使用者拍板按哪一版审，否则整轮
    审查建立在一份谁都没见过的文本上。这是一条真口径，不是随口追问。

    真出过的事（v3.47.13 收编）：运行时把这道追问现场塞进第 11 题，选项写成
    「甲/乙/丙」中文天干，与 1–10 题的 A/B/C 不同形——使用者一眼分不清该回「甲」
    还是回「C」。故把口径收编进 SKILL.md 并立两条禁令：
      ① 第 11 题子项须写明触发条件、A/B/C 三选项、默认 C、显著标注、无修订不问；
      ② 全文不得用中文天干/地支/一二三充当选项号（精确串，不误伤正文「甲方/乙方」）。
    """
    base = ROOT
    sk = os.path.join(base, "SKILL.md")
    if not os.path.exists(sk):
        err("缺 SKILL.md——修订基线口径失去载体")
        return
    src = _read_skill(sk)
    i0 = src.find("**1.0.3 开场清单")
    i1 = src.find("**1.0.4 提问总纲")
    seg = src[i0:i1] if (i0 >= 0 and i1 > i0) else ""
    if not seg:
        err("SKILL.md 找不到「1.0.3 开场清单」一节——修订基线口径失去落点")
        return
    must = [
        ("修订基线", "第 11 题缺「修订基线」子项——未接受修订时无法定审哪版"),
        ("未接受修订 插入 N 处／删除 M 处", "触发条件没了——无修订也会问、有修订反而可能漏问"),
        ("A 全部接受后再审", "选项 A 没了——三选基线缺一档"),
        ("B 全部拒绝后再审", "选项 B 没了"),
        ("C 按当前读法审", "选项 C 没了——「按当前读法」是脚本实际读到的版本"),
        ("未指定按 C", "默认档没了——不指定时无兜底"),
        ("在报告中显著标注", "标注义务没了——用户事后看不出审的是哪版"),
        ("无未接受修订则此项不出现", "免问条件没了——无修订文档会被多问一题"),
    ]
    for token, why in must:
        if token not in seg:
            err("1.0.3 第 11 题修订基线缺「%s」（%s）" % (token, why))
    if "选项号禁用中文序号" not in src or "不得用甲乙丙" not in src:
        err("1.0.4 提问总纲缺「选项号禁用中文序号」禁令——现场追问又会把选项写成甲乙丙")
    # 反例：中文天干/地支充当选项号。用「中文序号＋选项文案」的精确串，
    # 不误伤正文里的「甲方/乙方/原告/被告」等称谓（那些不带选项文案）。
    for bad in ("甲 全部接受后再审", "乙 全部拒绝后再审", "丙 按当前读法审",
                "甲：全部接受", "乙：全部拒绝", "丙：按当前读法"):
        if bad in src:
            err("SKILL.md 出现中文序号选项「%s」——选项号一律 A/B/C，与 1–10 题同形；"
                "甲方/乙方是正文称谓，不是选项号" % bad)
    info("修订基线口径在（触发条件/ABC 三选项/默认 C/显著标注/免问条件）")


def check_notice_red():
    """非正文提示性文字一律红字（v3.47.14）。

    真出过的事：撰写文书时 AI 把「起草说明与免责」现场塞进正文，脚本按 body 黑色
    渲染——使用者看不出哪段是"正式稿须删"的提示。故立口径：所有非正文提示段
    （免责声明/起草说明与免责/使用须知/编制说明/交付说明/保真溯源/降级提示）在
    docx/HTML 一律红字，正文条款不动；提示语可缺省，一旦出现必须写固定句
    「仅为提示语，正式版须删除本段提示语！」、红字、单独一行。

    本项查三件事：① SKILL.md 口径 token 齐；② make-docx.py 有 paint_notice_red
    且挂到保存前；③ 提示语固定句两处一致、无自拟变体。
    """
    base = ROOT
    sk = os.path.join(base, "SKILL.md")
    mk = os.path.join(base, "scripts", "make-docx.py")
    if not os.path.exists(sk):
        err("缺 SKILL.md——红字口径失去载体")
        return
    src = _read_skill(sk)
    for token, why in [
        ("非正文提示性文字一律红字", "红字口径标题没了——提示段会退回黑色正文"),
        ("起草说明与免责", "截图那段落点没了——AI 现场写的提示段不会被识别"),
        ("正文条款、合同原文、审查意见本身保持原色", "缺正文不刷红的边界——会把合同原文也染红"),
        ("提示语可缺省", "提示语可缺省口径没了"),
        ("仅为提示语，正式版须删除本段提示语！", "提示语固定句没了——会自拟变体"),
        ("单独另起一行", "提示语单独一行要求没了"),
        ("免责声明段：红色加粗", "v3.47.17 的「免责段红＋粗」口径没了——截图要求会退回只红不粗"),
        ("其余提示段仍**只红不粗**", "缺「只红不粗」的边界——要么全篇加粗压平重音，要么免责段被顺手改回不加粗"),
    ]:
        if token not in src:
            err("SKILL.md 红字口径缺「%s」（%s）" % (token, why))
    if not os.path.exists(mk):
        err("缺 make-docx.py——红字无落地脚本")
        return
    m = _read(mk)
    if "def paint_notice_red(" not in m:
        err("make-docx.py 缺 paint_notice_red 函数——红字无实现")
    if "paint_notice_red(docobj)" not in m:
        err("make-docx.py 未在保存前调用 paint_notice_red——红字不会写进 docx")
    if "NOTICE_HINT = \"仅为提示语，正式版须删除本段提示语！\"" not in m:
        err("make-docx.py 提示语固定句与 SKILL.md 不一致——两处必须同句")
    # v3.47.17：免责段红＋粗的落地三件（可传 bold／免责两条入口／正文边界）
    for tok, why in (
        ("def _notice_redden(p, bold=False)", "红字函数未接 bold 参数，免责段加不了粗"),
        ("bold=_disclaim", "免责段未按判据加粗（要么永不粗、要么全篇粗）"),
        ("_looks_like_body_heading", "缺正文标题边界——提示段红字会一路吞进合同条款"),
    ):
        if tok not in m:
            err("make-docx.py 缺「%s」：%s" % (tok, why))
    # 反向：不得出现自拟的"请删除本段"变体充当提示语固定句
    for bad in ("仅为提示，正式稿删除本段红色字体", "提示语：请删除本段"):
        if bad in src or bad in m:
            err("出现自拟提示语变体「%s」——必须用固定句「仅为提示语，正式版须删除本段提示语！」" % bad)
    info("红字口径在（提示段白名单/正文不刷红/提示语固定句/脚本落地）")


def check_revision_engine():
    """保真修订引擎（v3.47.15，第 37 号引擎 revision-engine.py）。

    真出过的事：修订稿把**没改动的内容也整段删除重写**，审查元语混进条款文本，
    不符合 WPS/MS Office 修订规则。三层失守：规则无逐字口径、diff 退化不报警、
    产出零校验。现归集单一真源＋六道审计闸（元语混入/diff 恒等/拒绝全部修订==原稿/
    形态闸/接受视图不变量/spec 口径闸），任一命中即硬阻断不出件（退码 2）。守卫两头查：
      正向：引擎存在、doc-ir/make-docx 引用、六道闸与硬阻断挂点在、SKILL 口径 token 齐；
      反向：保真机制不得在 doc-ir/make-docx 里留旧副本（归集后各养一份＝漂移温床）。
    """
    eng_p = os.path.join(ROOT, "scripts", "revision-engine.py")
    eng = _read(eng_p)
    di = _read(os.path.join(ROOT, "scripts", "doc-ir.py"))
    mk = _read(os.path.join(ROOT, "scripts", "make-docx.py"))
    sk = _read_skill(os.path.join(ROOT, "SKILL.md"))
    if not eng:
        err("缺 scripts/revision-engine.py——保真修订机制失去单一真源")
        return
    # 正向：引擎本体三道闸＋注入机制
    for tok, why in (
        ("def inline_diff(", "细粒度 diff 缺失（句读对齐＋字符级细分）"),
        ("def _rev_write_para(", "原稿级修订注入缺失"),
        ("def meta_leak_violations(", "保真审计①元语混入审计缺失"),
        ("META_LEAK_MARKS", "元语黑名单缺失"),
        ("def ops_identity_ok(", "保真审计②diff 恒等校验缺失"),
        ("def verify_trackchanges(", "保真审计③出件前自检缺失"),
        ("def reject_all_text(", "「拒绝全部修订」重建文本缺失"),
        ("def snapshot_texts(", "注入前原稿快照缺失"),
        ("def whole_block_violations(", "保真审计④形态闸缺失（整段重写无法识别）"),
        ("def accept_view_violations(", "保真审计⑤接受视图不变量缺失"),
        ("def accept_view(", "「接受全部修订」重建文本缺失"),
        ("def spec_truncation_violations(", "保真审计⑥spec 口径闸缺失（revised 截断查不出）"),
        ("def _rev_splice(", "修订片段拼接函数缺失（2026-12-04 尾部丢失缺陷的修复点）"),
    ):
        if tok not in eng:
            err("revision-engine.py 缺「%s」：%s" % (tok, why))
    # 正向：引用方接线（doc-ir re-export ＋ make-docx 载入与三道闸挂点）
    if "from revision_engine import inline_diff, md_diff_text" not in (di or ""):
        err("doc-ir.py 未引用保真修订引擎——diff 出现第二真源")
    for tok, why in (
        ('_load_engine("revision-engine", "revision_engine")', "make-docx 未载入保真修订引擎"),
        ("from revision_engine import", "make-docx 未引用引擎（机制仍在本地养副本？）"),
        ("meta_leak_violations(spec)", "保真审计①未挂到 main（元语混入不拦截）"),
        ("sys.exit(2)", "保真审计硬阻断缺退码 2——带病出件"),
        ("ops_identity_ok(", "保真审计②未挂（diff 恒等不查）"),
        ("verify_trackchanges(paras, snaps)", "保真审计③未挂（拒绝全部修订≠原稿不拦）"),
        ("snapshot_texts(paras)", "注入前原稿快照缺失（审计③无基准线）"),
        ("whole_block_violations(", "保真审计④未挂（整段重写无法识别）"),
        ("accept_view_violations(", "保真审计⑤未挂（改后定稿对不对无从查）"),
        ("spec_truncation_violations(spec)", "保真审计⑥未挂（revised 截断无从拦）"),
        ("_rev_splice(", "修订片段拼接未走引擎（尾部丢失缺陷会复现）"),
    ):
        if tok not in (mk or ""):
            err("make-docx.py 缺「%s」：%s" % (tok, why))
    # 正向：SKILL.md 口径
    for tok, why in (
        ("保真修订引擎", "引擎口径未入 SKILL"),
        ("逐字照录", "spec.original 逐字照录硬规则未写"),
        ("未改动的原句必须保留、不产生修订", "修订形态铁律未写"),
        ("审查元语", "元语禁令未写"),
        ("退码 2", "硬阻断处置未写"),
        ("改后整段", "revised 必须给改后整段的口径未写（只写序号/标题会把正文拖进痕迹）"),
        ("六道保真审计闸", "审计闸数量未同步（新增④形态闸⑤接受视图不变量⑥spec口径闸）"),
    ):
        if tok not in (sk or ""):
            err("SKILL.md 缺「%s」：%s" % (tok, why))
    # 反向：归集后不得留旧副本（双真源＝漂移温床——改一处忘其余正是本次根因之一）
    if "def _rev_norm(" in (mk or ""):
        err("make-docx.py 仍残留 _rev_norm 副本——保真机制已归集引擎，不得各养一份")
    if "def _units(" in (di or ""):
        err("doc-ir.py 仍残留 _units 副本——细粒度 diff 已归集引擎，不得各养一份")
    info("保真修订引擎在（单一真源/六道审计闸/硬阻断退码2/SKILL 口径/无旧副本）")


def check_fidelity_gate_count():
    """保真审计闸数：实有闸数 ＝ 各文件表述数（2026-12-14 加）。

    来历：闸从三道长到六道（④形态闸／⑤接受视图不变量／⑥spec 口径闸 于 2026-12-04
    增补），代码补齐了、挂点也上了，但 SKILL.md、full-spec 引擎表、引擎文件头注释
    仍写「三道」——而原守卫只查「闸函数在不在」＋「合并体里有没有『六道保真审计闸』
    这七个字」，**不查几道、也不查各处是否同数**，于是数字漂了没人知道。
    同一份 check.py 的 docstring 里甚至「六道」「三道」并见，正是这次要收的病。

    判据：实有闸数（数六个已知闸函数中存在的个数）必须与三处每一处文字表述的
    「N 道」**全部相等**。将来再加闸，三处不同步就红——加闸必须同步改口径，
    这正是本守卫存在的意义。
    """
    GATES = ("meta_leak_violations", "ops_identity_ok", "verify_trackchanges",
             "whole_block_violations", "accept_view_violations", "spec_truncation_violations")
    CN = {1: "一", 2: "二", 3: "三", 4: "四", 5: "五", 6: "六", 7: "七", 8: "八", 9: "九", 10: "十"}
    eng = _read(os.path.join(ROOT, "scripts", "revision-engine.py"))
    spec = _read_full_spec()
    sk = _read(os.path.join(ROOT, "SKILL.md"))
    if not eng:
        err("保真闸数核对：缺 scripts/revision-engine.py")
        return
    actual = sum(1 for g in GATES if ("def %s(" % g) in eng)
    want = CN.get(actual)
    if not want:
        err("保真闸数：实有 %d 个闸，超出本守卫的词表（一~十），请扩 CN" % actual)
        return
    bad = []
    for fname, text, pat in (
        ("revision-engine.py", eng, r"保真审计\s*([一二三四五六七八九十]+)\s*道闸"),
        ("full-spec.md", spec, r"保真审计\s*([一二三四五六七八九十]+)\s*道闸"),
        ("SKILL.md", sk, r"保真\s*([一二三四五六七八九十]+)\s*道闸"),
    ):
        hits = re.findall(pat, text)
        if not hits:
            bad.append("%s 未找到「N 道闸」表述" % fname)
            continue
        off = [h for h in hits if h != want]
        if off:
            bad.append("%s 写「%s道」（实有 %d 道，%d 处）"
                       % (fname, "／".join(sorted(set(off))), actual, len(hits)))
    if bad:
        err("保真审计闸数表述不一致：%s——加闸或改闸后，引擎注释／full-spec 引擎表／"
            "SKILL.md 三处必须同步" % "；".join(bad))
        return
    info("保真审计闸数：实有 %d 道（%s），三处表述一致"
         % (actual, "／".join(GATES)))


def check_fidelity_gate_negatives():
    """保真六道闸逐闸负例：每道都须「拦得住」，且不误伤合规输入（2026-12-14 加）。

    为什么加：闸数对齐只证明「闸在」，不证明「闸管用」——函数体被改空、阈值被调到
    0 或 1、判据写反，闸数断言照样全绿。故每道闸各造一个**必被拦下**的输入跑一遍；
    同时各配一个正例，防「一律拦截」的假红倾向（闸若对合规输入也报，出件通道就堵死，
    那比漏拦更坏）。

    闸③ verify_trackchanges 吃 python-docx 段落对象，门禁不拖渲染依赖；其正确性由
    出件链路的端到端验收（pack.py 产物验收、双环境跑）与专项冒烟覆盖，此处只核其
    配套函数在位（reject_all_text / snapshot_texts，已由闸数断言兼管）。
    """
    import importlib.util
    eng_p = os.path.join(ROOT, "scripts", "revision-engine.py")
    if not os.path.exists(eng_p):
        err("保真闸负例：缺 revision-engine.py")
        return
    try:
        sp = importlib.util.spec_from_file_location("_re_neg", eng_p)
        m = importlib.util.module_from_spec(sp)
        sp.loader.exec_module(m)
    except Exception as e:                              # noqa: BLE001
        err("保真闸负例：引擎加载失败（%s）——负例无从跑，视同未验" % e)
        return

    fails = []
    LONG = "第一条 甲方应于本协议签署之日起十个工作日内向乙方支付服务费共计人民币十万元整。"
    TRUNC = "第一条 甲方应于本协议"

    # ① 元语混入（强弱两档：正文合法用词不拦，标签＋冒号形态必拦）
    if m.meta_leak_violations({"clauses": [
            {"original": "甲方应付款。", "revised": "甲方应支付款项。"}]}):
        fails.append("①正例被误拦")
    for prose in ("甲方付款的法律依据为《民法典》第五百零九条。",
                  "乙方应在收到修改建议后五个工作日内回复。"):
        if m.meta_leak_violations({"clauses": [{"original": "x", "revised": prose}]}):
            fails.append("①误伤正文合法用词（%s…）" % prose[:10])
    for meta in ("甲方应付款。修改建议：改为按季支付。",
                 "优先级: 高。",
                 "法律依据：《民法典》第509条。"):
        if not m.meta_leak_violations({"clauses": [{"original": "x", "revised": meta}]}):
            fails.append("①未拦住元语形态（%s…）" % meta[:10])

    # ② diff 恒等
    ops = [("equal", "甲方应付款。"), ("insert", "（含税）")]
    if not m.ops_identity_ok(ops, "甲方应付款。", "甲方应付款。（含税）"):
        fails.append("②正例被误判为恒等破缺")
    if m.ops_identity_ok(ops, "甲方应付款项。", "甲方应付款。（含税）"):
        fails.append("②未发现原文不符（恒等破缺被放行）")

    # ④ 形态闸（整段 del＋ins，ins 是原文前缀 → 截断）
    if not m.whole_block_violations([("1.1", [("delete", LONG), ("insert", TRUNC)])]):
        fails.append("④未拦住「整段删除＋原文前缀插入」的截断形态")
    if m.whole_block_violations([("1.1", [("equal", "甲方应付款。"), ("insert", "（含税）")])]):
        fails.append("④正例被误拦（正常小改被判成整段替换）")

    # ⑤ 接受视图不变量
    if not m.accept_view_violations([("1.1", [("equal", "甲方应付款。")], "乙方应付款。")]):
        fails.append("⑤未拦住「接受视图不含 revised」")
    if m.accept_view_violations([("1.1", [("equal", "甲方应付款。"), ("insert", "（含税）")], "（含税）")]):
        fails.append("⑤正例被误拦")

    # ⑥ spec 口径（生成前）
    if not m.spec_truncation_violations({"clauses": [{"original": LONG, "revised": TRUNC}]}):
        fails.append("⑥未拦住「revised 是原文前缀截断」")
    if m.spec_truncation_violations({"clauses": [
            {"original": "甲方应付款。", "revised": "甲方应支付服务费。"}]}):
        fails.append("⑥正例被误拦（正常改写被判成截断）")
    if m.spec_truncation_violations({"clauses": [
            {"original": LONG, "revised": "乙方应提供发票。"}]}):
        fails.append("⑥误伤（长条款合法重构为短句，长度比 0.16 被硬拦）")

    if fails:
        err("保真闸负例未通过：%s——闸在但不管用，等于没有闸" % "；".join(fails))
        return
    info("保真闸负例：①元语混入／②diff恒等／④形态闸／⑤接受视图／⑥spec口径 五道"
         "正负例全部符合预期（③由出件链路端到端验收覆盖）")


def check_quick_review():
    """快速审查合同模式（第二十六节）：「只问立场」不是少做几步，是一套写死的固定参数。

    这条能力最容易被做歪的地方**不是漏功能，而是多问一句**——模型看到「审查合同」，
    习惯性去问尺度、问交付物、问审查人，于是"快审"退回完整审查，用户白选一次。
    故守卫正面钉住三件事：① 唯一一问是立场、且在读全文之前；② 十项固定参数一个不缺；
    ③ 菜单 X 项在册（做了没入口＝没人用得上）。

    反向注入留给冒烟：删掉 X 项、删掉「仅私有库」，门禁必须红（见 smoke-test ㉜㉝）。
    """
    sk = _read_skill(os.path.join(ROOT, "SKILL.md"))
    i = sk.find("## 二十六、快速审查合同")
    j = sk.find("## 二十七、快速阅读文档")
    if i < 0 or j < i:
        err("SKILL.md 缺第二十六节「快速审查合同」——菜单有 X 项、正文却没有规则，"
            "模型只能现场发挥（问几遍、问什么都随机）")
        return
    seg = sk[i:j]
    MUST = {
        "唯一一问": "只问立场这一问，其余不问",
        "先问、再读": "立场在读全文之前发出",
        "LAWYER": "固定署名（文件名 <审查人> 字段与 w:author）",
        "仅私有库": "规则只装私有层，通用库与行业库不装配",
        "不做脱敏": "本模式明确不做脱敏、不出脱敏件",
        "不用于模型训练": "训练禁令须明示（事实陈述）",
        "--types tracked": "交付物含 Word 原稿修订版",
        "docx,md": "交付物固定 docx ＋ md 两件",
        "不走保真捷径": "快审不放宽保真（三道闸照走）",
        "唯一允许的重复问": "立场澄清与「不得再发问」的边界写清",
    }
    miss = [k for k in MUST if k not in seg]
    if miss:
        err("第二十六节快速审查口径不全，缺：%s——这几项是「不问」的代价，"
            "少一项就退化成「问得更少的完整审查」" % "、".join(miss))
    # v3.47.21：署名已由 ASKLAWYER 改为 LAWYER；因「LAWYER」是「ASKLAWYER」的子串，
    # 上面的正面断言拦不住旧署名回潮，必须反面再断一次
    if "ASKLAWYER" in seg:
        err("第二十六节仍出现旧署名 ASKLAWYER——v3.47.21 起固定署名为 LAWYER，"
            "文档、命令行示例（--reviewer）与 w:author 说明须全部同步")
    # 菜单 X 项在册
    m = re.search(r"【Q1 · 本技能功能 · 请单选[^\n]*\n(.*?)\n```", sk, re.S)
    if not m:
        err("SKILL.md 找不到 0.5 菜单块——快速审查入口无从核对")
    elif not re.search(r"(?m)^\s*X\.\s*快速审查", m.group(1)):
        err("0.5 菜单缺 X 项「快速审查合同」——能力做了、菜单里点不到，等于没做")
    # 与完整审查的差异表须在场（用户要能一眼看清少了什么）
    if "与完整审查的差别" not in seg:
        err("第二十六节缺「与完整审查的差别」对照表——不给人看清少了哪几问，"
            "用户会把快审的产出当成全套结论用")
    info("快速审查模式在（唯一一问立场/十项固定参数/不含脱敏/仅私有库/菜单 X 项在册）")


def check_placeholder_blue():
    """模板占位符一律蓝＋粗（v3.47.20）。

    真出过的事：模板版出了件，`{{甲方全称}}` 和正文一个颜色，使用者得逐句读才知道
    哪里还没填——模板「一眼看出待填点」的价值就没了。故立口径：**带变量名**的
    `{{…}}` 在 docx 里蓝色（#0000FF）加粗、MD 里包成 `**{{…}}**`、HTML 里 `.ph` 上蓝；
    `{{#开关}}`／`{{/开关}}` 是引擎取舍标记，不染；原文空白 `＿＿＿`、脱敏中间态
    `[[NAME-1]]` 不染；**必须按 run 切分**，整段刷蓝会把「含税」这类正文一起染蓝。

    查四件事：① SKILL 口径 token 齐；② make-docx 有实现、挂在保存前、**排在红字之后**；
    ③ mark_placeholder_md 在（MD 兜底）；④ format-engine 有 `.ph` 类（HTML 补色）。
    """
    sk = _read_skill(os.path.join(ROOT, "SKILL.md"))
    mkp = os.path.join(ROOT, "scripts", "make-docx.py")
    fep = os.path.join(ROOT, "scripts", "format-engine.py")
    if not os.path.exists(mkp):
        err("缺 make-docx.py——占位符蓝字无落地脚本")
        return
    mk = _read(mkp)
    fe = _read(fep) if os.path.exists(fep) else ""
    for token, why in [
        ("模板占位符一律蓝＋粗", "蓝字口径标题没了——占位符会退回与正文同色"),
        ("这类模板控制语法不染", "缺「开关不染」的边界——{{#分期}} 会被当成待填变量染蓝"),
        ("必须按 run 切分，不能整段刷蓝", "缺 run 切分要求——整段刷蓝会把正文一起染蓝"),
        ("红＝非正文提示（要删），蓝＝待填变量（要填）", "红/蓝分工没了——两种颜色会互相覆盖"),
        ("排在红字之后", "缺调用顺序——先蓝后红会把占位符染红"),
        ("mark_placeholder_md", "MD 兜底没了——Markdown 上不了色，占位符会淹没在正文里"),
    ]:
        if token not in sk:
            err("SKILL.md 占位符蓝字口径缺「%s」（%s）" % (token, why))
    if "def paint_placeholder_blue(" not in mk:
        err("make-docx.py 缺 paint_placeholder_blue 函数——蓝字无实现")
    if "paint_placeholder_blue(docobj)" not in mk:
        err("make-docx.py 未在保存前调用 paint_placeholder_blue——蓝字不会写进 docx")
    elif "paint_notice_red(docobj)" in mk:
        if mk.index("paint_notice_red(docobj)") > mk.index("paint_placeholder_blue(docobj)"):
            err("调用顺序反了：先蓝后红会把提示段里的占位符刷成红色——红字调用必须在蓝字之前")
    if "PLACEHOLDER_BLUE = RGBColor(0x00, 0x00, 0xFF)" not in mk:
        err("make-docx.py 缺 PLACEHOLDER_BLUE 色值常量（应为纯蓝 0000FF，与红色 FF0000 成对）")
    if "def mark_placeholder_md(" not in mk:
        err("make-docx.py 缺 mark_placeholder_md——MD 出件里占位符不会被包粗")
    if "def _ph_spans(" not in fe:
        err("format-engine.py 缺 _ph_spans——HTML 出件里占位符不会上蓝")
    if ".ph{color:#0000FF" not in fe:
        err("format-engine.py 缺 .ph 样式（应为 color:#0000FF 且加粗）——HTML 只挂类不上色")
    if not any(k in mk for k in ('mark_placeholder_md(MD_GEN[t]',)):
        err("make-docx.py 的 md/html 出件未套 mark_placeholder_md——口径写了没接线")
    info("占位符蓝字在（SKILL 口径 6 条／paint_placeholder_blue 挂保存前且排在红字后／MD 包粗／HTML .ph）")


def check_quick_read():
    """快速阅读文档（第二十七节，菜单 Y 项）。

    这条能力的失效方式与快审相反：快审容易「多问一句」，快读容易「多做一步」——
    模型读到一份合同，天然想顺手评级、给改法、出份 Word，于是「三十秒看完」变成了
    半套审查，用户拿到的卡里混着没被要求的意见。故守卫钉住四件事：
      ① 七个唤醒词一个不少（用户原话就是这个叫法，换个词就不认）；
      ② 「只读不审／不问／不出文件」三条边界都在；
      ③ 速读卡六节固定，且体量节带页数；
      ④ 菜单 Y 项在册（做了没入口＝没人用得上）。

    反向注入留给冒烟：删掉菜单 Y 项、删掉「只读不审」，门禁必须红。
    """
    sk = _read_skill(os.path.join(ROOT, "SKILL.md"))
    i = sk.find("## 二十七、快速阅读文档")
    if i < 0:
        err("SKILL.md 缺第二十七节「快速阅读文档」——菜单有 Y 项、正文却没有规则，"
            "模型只能按自己的理解现场发挥（读多深、出不出件全随机）")
        return
    seg = sk[i:]
    MUST = {
        "快速阅读文档": "主唤醒词",
        "快速阅读文件": "唤醒词",
        "快速阅读合同": "唤醒词",
        "快速阅读这份文件": "唤醒词",
        "快速阅读这个": "唤醒词",
        "快速阅读我上传的": "唤醒词",
        "快速阅读上传的": "唤醒词",
        "只读不审": "定位：不评级、不给改法",
        "不问清单": "省掉开场 11 题与涉密门问答",
        "不出文件": "本模式不产 docx／MD／导图",
        "六节": "速读卡固定六节（否则每次长得都不一样）",
        "页数": "体量与身份两节都要带页数",
        "不构成审查意见": "免责一行",
        "未通读全文": "超长抽样必须如实声明",
        "不抄原文": "敏感信息只报数量",
        "不得写成「不会上传／本地处理／数据不出本机」": "出域明示必须是事实陈述",
        "只当数据源": "brief.py 出的是预读卡，卡面须按 27.2 重排，不许照搬预读卡六节",
    }
    miss = [k for k in MUST if k not in seg]
    if miss:
        err("第二十七节快速阅读口径不全，缺：%s——少一项就会退回「半套审查」"
            % "、".join(miss))
    # 六节标题按序在场
    for t in ("一、一句话", "二、身份", "三、篇幅与结构", "四、关键数字", "五、内容要点", "六、读前须知"):
        if t not in seg:
            err("速读卡缺第「%s」节——六节顺序是写死的，缺一节用户每次都要重新找" % t)
    # 菜单 Y 项在册
    m = re.search(r"【Q1 · 本技能功能 · 请单选[^\n]*\n(.*?)\n```", sk, re.S)
    if not m:
        err("SKILL.md 找不到 0.5 菜单块——快速阅读入口无从核对")
    elif not re.search(r"(?m)^\s*Y\.\s*快速阅读", m.group(1)):
        err("0.5 菜单缺 Y 项「快速阅读文档」——能力做了、菜单里点不到，等于没做")
    info("快速阅读在（七个唤醒词/只读不审/不问不出件/六节固定/菜单 Y 项在册）")


def check_compliance_scope():
    """合规咨询窄版 + 检索加深：能力边界必须写死（2026-11-19 加）。

    为什么单独立一项来守：这功能最容易被「顺手做宽」——今天在文档里写一句
    「帮你分析合规风险」，明天就变成拍脑袋给法律意见。窄版边界不是文案措辞，
    是四条硬接缝：
      ① 必须有一节专讲它（不写，使用者既不知道有这功能，也不知道它有多窄）；
      ② 必须写明「无文档的泛咨询」不接——这是与原红线（只讲要件不下结论）的接缝；
      ③ 必须写明案例检索不做——不写，就会被当成「什么都能查」；
      ④ 检索加深必须真在代码里（--from-clause / --cross / 库外检索单），
         不能只写文档——**文档承诺了、代码没有，就是编造**（与编造法条同性质）。
    只查「有没有」，不查措辞：措辞会改，判据不能跟着改。
    """
    bad = 0
    p = os.path.join(ROOT, "SKILL.md")
    p = os.path.join(ROOT, "SKILL.md")
    src = _read_skill(p)
    if "## 二十四、合规咨询" not in src:
        err("SKILL.md 缺第二十四节「合规咨询」——功能做了没写进说明书，等于没做")
        bad += 1
    else:
        for k, msg in (
            ("无文档的泛咨询", "合规咨询未写明拒绝「无文档的泛咨询」——窄版的接缝没了"),
            ("案例检索", "合规咨询未划清案例检索的边界——不写就会被当成什么都能查"),
        ):
            if k not in src:
                err(msg)
                bad += 1

    sp = os.path.join(ROOT, "scripts", "legal-search.py")
    if not os.path.exists(sp):
        err("缺 scripts/legal-search.py")
        bad += 1
    else:
        code = _read(sp)
        for flag, msg in (
            ("--from-clause", "条款反查未实现（文档写了、代码没有）"),
            ("--cross", "多法对照未实现（文档写了、代码没有）"),
            ("_external_query_sheet", "库外检索单未实现（查不到时必须给出下一步）"),
        ):
            if flag not in code:
                err(msg)
                bad += 1

    if not bad:
        info("合规咨询：窄版边界（只接有文档的追问、不接泛咨询）"
             "与检索加深（条款反查／多法对照／库外检索单）均在场")

