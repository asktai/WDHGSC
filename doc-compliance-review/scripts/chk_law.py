# -*- coding: utf-8 -*-
# 2026-12-15 架构重构·C：check.py 按域拆包 — law 域判据
# 函数体原样搬自 scripts/check.py（拆分前），仅改变存放位置。
import chk_shared as _S
for _k, _v in list(vars(_S).items()):
    if not _k.startswith('__') and _k not in globals():
        globals()[_k] = _v
del _k, _v

def check_freshness_engine():
    """法规库失效巡检门禁：判据必须真的能分辨「一致／换版」，且库内源可定位。

    为什么要门禁：v3.22.2 的教训是「库里存着失效条文，隔 4 个月才发现」。
    巡检脚本建起来之后，真正需要防的是它**悄悄变成摆设**——判据一松，
    换版就漏；库内 sources 缺 grp/enc，巡检就找不到源。故跑一次**离线自检**
    （不联网：出包不能依赖源站活着，且要验的是判据不是源站），非 0 即拦下。
    """
    p = os.path.join(HERE, "freshness-patrol.py")
    if not os.path.exists(p):
        err("缺少 scripts/freshness-patrol.py（法规库失效巡检）——库的时效无从核验")
        return
    try:
        r = subprocess.run([sys.executable, p, "--self-test"],
                           capture_output=True, text=True, encoding="utf-8", errors="replace",
                           env=_utf8_env(), timeout=120)
    except Exception as e:
        err("巡检自检跑不起来：%s" % e)
        return
    out = (r.stdout or "") + (r.stderr or "")
    if r.returncode != 0:
        err("法规库失效巡检自检未通过（退出 %d）：%s"
            % (r.returncode, out.strip().splitlines()[-1] if out.strip() else "无输出"))
        return
    for must in ("同一条文必判一致", "混入条目标题须判不一致", "库内 sources 均带 grp/enc"):
        if must not in out:
            # 顺序很重要：先说清「是不是输出本身不可信」，再谈判据。
            # v3.26.2 之前这里直接报「判据被删或改名」，把 GBK 乱码误诊成红线失效。
            hint = _garbled_hint(out)
            if hint:
                err(hint + "\n原始输出（乱码）：" + out.strip()[:160])
                return
            err("巡检自检缺少关键判据项「%s」——判据被删或改名，门禁等于失效" % must)
            return
    n_ok = len(re.findall(r"\[OK\]", out))
    info("法规库失效巡检：离线自检 %d 项全过（判据可分辨一致/换版，库内源可定位）" % n_ok)


def check_update_notice():
    """法规库更新提醒门禁：**30 天一轮、每天最多 3 次、只提醒不自动更新**。

    为什么要有这道关（2026-12-04 立）
    ----------------------------------------------------------------------------
    提醒机制最容易被「悄悄失效」的三种方式：
      ① 上限被人放宽成「每天 5 次」——提醒变成骚扰，用户就会把整个技能静音；
      ② 周期被人改短／改长——30 天的承诺就不再是 30 天；
      ③ 「不自动更新」的口径被删掉——机制从「提醒」变成「自动改库」，
         而自动改库意味着**未经人同意就动库**，这是本技能的红线。

    所以这三件事都**实扫比对**（代码常量 ↔ 文档口径），不是「文档里有没有那句话」：
    文档写「每天最多 3 次」而代码是 5，门禁必须红——否则文档是在骗人。

    另守一条**行为底线**：提醒脚本必须 **E0 离线**——
    「判定要不要提醒」只需要本机日期与本机状态，**一旦它能联网，
    打开技能这个动作就可能悄悄发出请求**，那与本技能的联网纪律直接冲突。
    """
    sp = os.path.join(HERE, "update-notice.py")
    if not os.path.exists(sp):
        err("缺少 scripts/update-notice.py（法规库 30 天更新提醒）——到期无人吱一声")
        return
    src = _read(sp)
    sk = _read_skill(os.path.join(ROOT, "SKILL.md"))

    # ① 脚本必须 E0 离线：提醒动作不得携带任何出网路径
    if not re.search(r"^#[ \t]*net-tier:[ \t]*E0\b", src, re.M):
        err("update-notice.py 未标 E0 档——提醒脚本必须离线：判定只需本机日期与状态")
    for bad in ("import requests", "import urllib", "import socket", "import http",
                "urlopen(", "requests.get("):
        if bad in src:
            err("update-notice.py 出现联网路径「%s」——提醒判定不许出网" % bad)

    # ② 两个常量必须在脚本里写死（不靠配置项漂移）
    m_cycle = re.search(r"^CYCLE_DAYS\s*=\s*(\d+)", src, re.M)
    m_cap = re.search(r"^MAX_DAILY_NOTICES\s*=\s*(\d+)", src, re.M)
    if not m_cycle:
        err("update-notice.py 缺 CYCLE_DAYS 常量——更新周期不得漂移")
    elif int(m_cycle.group(1)) != 30:
        err("update-notice.py 的更新周期是 %s 天，与约定的 30 天不一致" % m_cycle.group(1))
    if not m_cap:
        err("update-notice.py 缺 MAX_DAILY_NOTICES 常量——每日提醒上限不得漂移")
    elif int(m_cap.group(1)) != 3:
        err("update-notice.py 的每日提醒上限是 %s 次，与约定的 3 次不一致" % m_cap.group(1))

    # ③ 文档口径须与代码实数一致（文档写几，就真是几）
    if m_cap and ("每天最多提醒 %s 次" % m_cap.group(1)) not in sk:
        err("SKILL.md 未写明「每天最多提醒 %s 次」（与代码上限一致）" % m_cap.group(1))
    if m_cycle and ("每 %s 天一次" % m_cycle.group(1)) not in sk:
        err("SKILL.md 未写明「每 %s 天一次」（与代码周期一致）" % m_cycle.group(1))

    # ④ 三个选项文案与「不自动更新」口径必须写在文档里
    for must in ("好的，马上更新", "暂停，稍后更新", "知道了，但不更新"):
        if must not in sk:
            err("SKILL.md 缺更新提醒选项「%s」——三选一必须齐整，不能少一项" % must)
    if "不自动更新" not in sk:
        err("SKILL.md 未写明「不自动更新」——提醒机制不得变成自动改库（红线）")
    if "步骤 0.4" not in sk:
        err("SKILL.md 缺「步骤 0.4 法规库更新提醒」——首轮提醒无落点")

    # ⑤ 脚本离线自检必须过（判据本身能跑，不是摆设）
    try:
        r = subprocess.run([sys.executable, sp, "--self-test"],
                           capture_output=True, text=True, encoding="utf-8", errors="replace",
                           env=_utf8_env(), timeout=120)
    except Exception as e:
        err("更新提醒脚本自检跑不起来：%s" % e)
        return
    out = (r.stdout or "") + (r.stderr or "")
    if r.returncode != 0:
        err("更新提醒脚本自检未通过（退出 %d）：%s"
            % (r.returncode, out.strip().splitlines()[-1] if out.strip() else "无输出"))
        return
    if "自检通过" not in out:
        err("更新提醒脚本自检未报「自检通过」——判据被删或改名，门禁等于失效")
        return
    n = len(re.findall(r"组断言全过", out))
    info("法规库更新提醒：30 天一轮、每天上限 3 次、只提醒不自动更新；离线自检 %s 组断言全过" % n)


def check_gb9704_report():
    """公文体检报告：可归档件必须自证「检的是哪一份」且自陈边界（2026-11-19 加）。

    守它的理由：报告一旦离开生成环境，就只剩纸面或 PDF。此时能证明它检过什么
    的只有两样——受检文件的摘要，和报告自己写明的效力边界。少任何一样，
    这份报告在争议里都是废纸：
      · 没有 SHA-256 → 无法证明「当时检的是这一稿」，改过的稿也能配这份报告；
      · 没有边界声明 → 会被当成「合规证明」用，而它只比版式。
    故判据落在「三件必须在场」上，不落措辞（措辞会改，判据不能跟着改）。
    """
    bad = 0
    p = os.path.join(ROOT, "SKILL.md")
    p = os.path.join(ROOT, "SKILL.md")
    src = _read_skill(p)
    if "--report" not in src:
        err("SKILL.md 未写公文体检报告的出件用法（--report）——做了没写，等于没做")
        bad += 1
    if "版式已合标" not in src:
        err("SKILL.md 未写明「可机测项全符合 ≠ 版式已合标」——"
            "需人工项未核之前说合标，就是拿机器结论顶人工判断")
        bad += 1

    sp = os.path.join(ROOT, "scripts", "gb9704.py")
    if not os.path.exists(sp):
        err("缺 scripts/gb9704.py")
        bad += 1
    else:
        code = _read(sp)
        for flag, msg in (
            ("render_report_md", "Markdown 报告未实现（文档写了、代码没有）"),
            ("write_report_docx", "Word 报告未实现（文档写了、代码没有）"),
            ("_sha256", "报告未计算受检文件摘要——归档件无法自证检的是哪一份"),
            ('"--report"', "--report 出件参数未实现"),
        ):
            if flag not in code:
                err(msg)
                bad += 1
        # 报告里出现「格式合规」这类词，就是把版式体检说成了合规结论。
        # 只查生成侧，不查 SKILL.md——说明书写「不许改写成『格式合规』」是正当的。
        if "格式合规" in code:
            err("gb9704.py 出现「格式合规」表述：体检只判版式，"
                "把 0 项不符合说成合规，与免责声明里的边界相冲突")
            bad += 1
        # 未知扩展名必须拒绝：猜错格式的代价是使用者以为拿到了 Word，
        # 实际是一份改了后缀的文本。
        if '(".md", ".docx")' not in code and "('.md', '.docx')" not in code:
            err("gb9704.py 未对 --report 的扩展名做白名单校验（只认 .md 与 .docx）")
            bad += 1
        # 光在说明书里写「不等于合标」不够——报告本身必须带这句。
        # 报告是唯一会离开生成环境的东西，边界写在说明书里等于没写。
        if "不能视为版式已合标" not in code:
            err("gb9704.py 未在报告结论里写「需人工项未核前不能视为版式已合标」——"
                "说明书里的边界带不进归档件，那份边界就等于不存在")
            bad += 1

    if not bad:
        info("公文体检报告：SHA-256 锚定原件、Word／MD 双出件、"
             "扩展名白名单与「不等于版式合标」边界均在场")


def check_legal_crosscheck():
    """法规库交叉验证（出包硬闸）：比对算法可用、库内置信字段齐全、一致率不低于下限且不回退。

    为什么必须拦而不是只报：单源抓取的条文一旦网页本身有错字、漏字、串行，
    核验会把错的判成对的——比没有库更危险。交叉验证是唯一能自动发现这类错误的手段，
    它一旦静默失效（字段丢了、比对恒真、源集体失效），整个法条库就退化成「看起来有校验」。

    三道关：
      ① 算法关：给 legal-crosscheck.py 灌三组已知答案（全等/标点差异/漏一句），
         结果不对说明比对失效——比「率低了」更严重，直接报错。
      ② 字段关：每条必须带 verified(bool) 与 status(枚举)，且 verified 与 status 自洽；
         带 verified=true 的必须同时在 sources 里给出 ≥2 个来源标识。
      ③ 水位关：多源一致率不得低于 FLOOR（历史最低水位）——防回退。
         回退通常意味着「某个源失效了却没人发现」，这正是要拦的。
    """
    dbp = os.path.join(ROOT, "core", "legal-articles.json")
    modp = os.path.join(HERE, "legal-crosscheck.py")
    if not os.path.exists(modp):
        err("交叉验证模块缺失：scripts/legal-crosscheck.py（法规库失去多源比对能力）")
        return
    try:
        import importlib.util as _ilu
        s = _ilu.spec_from_file_location("_ck_cross", modp)
        m = _ilu.module_from_spec(s)
        s.loader.exec_module(m)
    except Exception as e:
        err("交叉验证模块无法加载：%s" % e)
        return

    # ① 算法关：三组已知答案
    a = "用人单位应当建立职工名册备查"
    cases = [
        ("全等", a, a, 1.0),
        ("标点差异", a + "。", a + "，", 1.0),
        ("漏一句", a + "用人单位自用工之日起即与劳动者建立劳动关系", a, None),
    ]
    for label, x, y, want in cases:
        c = m.compare(x, y)
        if want is not None:
            if abs(c["ratio"] - want) > 1e-6:
                err("交叉验证算法失灵（%s 场景应得 %.2f，实得 %s）——比对已不可信"
                    % (label, want, c["ratio"]))
        else:
            if c["ratio"] >= 0.985:
                err("交叉验证算法失灵（漏一句仍判一致，ratio=%s）——阈值形同虚设"
                    % c["ratio"])
    v = m.verdict([("A", a), ("B", a)])
    if not v.get("verified"):
        err("交叉验证判决失灵（两源全等却判未核）")
    v = m.verdict([("A", a)])
    if v.get("verified"):
        err("交叉验证判决失灵（单源却判已核）——这是最危险的错误，会把未核伪装成已核")

    # ② 字段关 + ③ 水位关
    if not os.path.exists(dbp):
        return          # 缺失由 check_legal_db 报，不重复
    try:
        db = json.loads(_read(dbp))
    except Exception:
        return
    laws = db.get("laws") or {}
    total = verified = 0
    bad = []
    for law, ents in laws.items():
        for no, e in ents.items():
            total += 1
            st = e.get("status")
            vf = e.get("verified")
            if not isinstance(vf, bool):
                bad.append("%s第%s条 缺 verified 字段" % (law, no))
                continue
            if st not in ("multi-ok", "single", "conflict"):
                bad.append("%s第%s条 status 非法（%r）" % (law, no, st))
                continue
            if vf != (st == "multi-ok"):
                bad.append("%s第%s条 verified 与 status 不自洽（%s/%s）" % (law, no, vf, st))
            if vf:
                verified += 1
                srcs = e.get("sources") or []
                if len(srcs) < 2:
                    bad.append("%s第%s条 标了已核却不足 2 个来源" % (law, no))
    if bad:
        err("法规库交叉验证字段有问题 %d 处：%s" % (len(bad), "；".join(bad[:5])))
        return
    if not total:
        return

    rate = verified / float(total)
    mc = db.get("_交叉验证") or {}
    claimed = (mc.get("统计") or {}).get("多源一致")
    if claimed is not None and claimed != verified:
        err("法规库口径失准：_交叉验证 记「多源一致 %d」，实测 %d" % (claimed, verified))

    # 水位线：写在本文件里，改它需要过 code review，避免「悄悄调低标准」
    # 2026-10-22 由 0.36 上调至 0.95：当日补完最后一批独立源后实测 712/712＝100%，
    # 原 0.36 是「450 条单源」时期留下的低位线，继续用它等于对回退睁一眼闭一眼。
    # 留 5 个百分点余量，容许新增某法时短暂未配第二源，但不容许大面积退化。
    FLOOR = 0.95
    if rate < FLOOR:
        err("法规库交叉验证覆盖率回退：多源一致 %d/%d＝%.1f%%，低于水位线 %.0f%%。"
            "通常是某个独立来源失效了——补源或查明原因后再出包，别调低水位线。"
            % (verified, total, rate * 100, FLOOR * 100))
    n_conf = sum(1 for ents in laws.values() for e in ents.values()
                 if e.get("status") == "conflict")
    if n_conf:
        err("法规库存在 %d 条多源冲突未裁决：引用前必须人工比对官方文本"
            "（明细见 report/legal-crosscheck.json）" % n_conf)
    info("法规库交叉验证：%d/%d 条多源一致（%.1f%%），单源 %d 条，冲突 %d 条"
         % (verified, total, rate * 100, total - verified - n_conf, n_conf))


def check_cite_alignment():
    """规则库条号引用与法条库对位（出包硬闸）。

    **为什么单列一道关**：交叉验证管的是「库里条文本身可不可信」，管**不**了
    「规则里引的条号是不是那一条」。2026-10-22 实测就栽在这上面——《反不正当竞争法》
    2025-06-27 第二次修订、2025-10-15 施行后条号整体后移，而规则库仍在引「第 7 条商业贿赂」
    （新法第 7 条已是混淆行为）。此时交叉验证可以 100% 全绿：库是对的，规则是错的，
    没有任何一道关在看两者的**对位关系**。

    判据见 legal-verify.py --audit-rules：按「文件＋法名」归组比条号集合与条文 sha256，
    条号位移或条文变动即判错。此处只做调用与结果转述，不重复实现。
    """
    modp = os.path.join(HERE, "legal-verify.py")
    if not os.path.exists(modp):
        err("法条核验模块缺失：scripts/legal-verify.py（规则库条号对位无从校验）")
        return
    basep = os.path.join(ROOT, "core", "_cite-baseline.json")
    if not os.path.exists(basep):
        err("条号引用基线缺失：core/_cite-baseline.json（跑 "
            "python scripts/legal-verify.py --audit-rules --update 生成）")
        return
    try:
        r = subprocess.run([sys.executable, modp, "--audit-rules"],
                           capture_output=True, text=True, encoding="utf-8", errors="replace",
                           env=_utf8_env(), timeout=120)
    except Exception as e:
        err("条号对位自检跑不起来：%s" % e)
        return
    out = (r.stdout or "") + (r.stderr or "")
    m = re.search(r"引用 (\d+) 条｜基线 (\d+) 条｜条号位移 (\d+) 处｜条文变动 (\d+) 条",
                  out)
    if not m:
        hint = _garbled_hint(out)
        if hint:
            err(hint + "\n原始输出（乱码）：" + out.strip()[:160])
            return
        if r.returncode != 0:
            err("条号对位自检跑挂了（退出 %d）：%s"
                % (r.returncode, out.strip()[:200]))
            return
        err("条号对位自检输出无法解析（退出 0 但格式变了）：%s" % out.strip()[:200])
        return
    n_cur, n_base, n_shift, n_chg = (int(x) for x in m.groups())
    if r.returncode != 0 or n_shift or n_chg:
        # 把脚本给的明细原样带出来，别让读的人再去翻日志
        detail = "\n".join(l for l in out.splitlines()
                           if l.startswith("- `") or l.startswith("    "))
        err("规则库条号引用与法条库对不上：条号位移 %d 处、条文变动 %d 条。"
            "改了条号须确认对应的是同一规范内容；库换了版本须复核规则里对该条的描述。"
            "确认无误后跑 --audit-rules --update 刷基线。\n%s"
            % (n_shift, n_chg, detail[:1200]))
        return
    info("规则库条号对位：%d 条引用与基线逐条一致（对照 %d 条基线）" % (n_cur, n_base))


def check_legal_db():
    """法条核验库自洽：结构完整、条文非空、sha256 与正文对得上、文档口径与实收条数一致。
    背景：库是「核验真值源」，一旦混入残缺/错位条文，核验会把错的判成对的——
    比没有库更危险。故此处常驻校验，随每次改动必跑。"""
    p = os.path.join(ROOT, "core", "legal-articles.json")
    if not os.path.exists(p):
        err("法条核验库缺失：core/legal-articles.json（python maint/tools/build-legal-db.py 生成）")
        return
    try:
        db = json.loads(_read(p))
    except Exception as e:
        err("法条核验库解析失败：%s" % e)
        return
    laws = db.get("laws") or {}
    if not laws:
        err("法条核验库为空：laws 段无内容")
        return
    import hashlib
    bad = []
    total = 0
    for law, ents in laws.items():
        for no, e in ents.items():
            total += 1
            txt = (e or {}).get("text") or ""
            if len(txt) < 6:
                bad.append("%s第%s条正文过短" % (law, no))
                continue
            want = hashlib.sha256(txt.encode("utf-8")).hexdigest()[:16]
            if e.get("sha256") != want:
                bad.append("%s第%s条 sha256 不符" % (law, no))
            if not e.get("anchor"):
                bad.append("%s第%s条缺特征句" % (law, no))
            # 条文里混进页眉页脚/导航，说明抓取解析出错位
            if re.search(r"(版权所有|ICP备|责任编辑|上一篇|相关链接|扫一扫)", txt):
                bad.append("%s第%s条含页面噪声" % (law, no))
    if bad:
        err("法条核验库有问题 %d 处：%s" % (len(bad), "；".join(bad[:5])))
        return
    # 文档口径
    sm = re.search(r"现收录\s*(\d+)\s*部法、(\d+)\s*条", _read_skill(os.path.join(ROOT, "SKILL.md")))
    if sm:
        dl, dn = int(sm.group(1)), int(sm.group(2))
        if dl != len(laws) or dn != total:
            err("SKILL.md 法条库口径失准：写「%d 部法、%d 条」，实测 %d 部、%d 条"
                % (dl, dn, len(laws), total))
            return
    miss = db.get("missing") or {}
    info("法条核验库: %d 部法 / %d 条（未收录待人工核：%s）"
         % (len(laws), total,
            "、".join("%s%s" % (k, v) for k, v in miss.items()) or "无"))


def check_legal_db_names_reachable():
    """库中每部法都必须能被核验链路识别——**收了就得读得到**。

    **为什么单列一道关**（这是真实踩过的坑）：
    2026-12-04 扩充离线库收了《企业所得税法》《行政处罚法》，但
    `legal-verify.py` 的 `LAW_NAMES` 是**手写的法名表**，忘了登记这两部。
    于是链路是这样的：CITE_RE 匹配到了「《企业所得税法》第28条」→ 交给
    `pick_law()` 归一化 → 该法不在表里，返回 None → **整条引用被静默丢弃** →
    核验表回一句「本次未检出可核验的用户引用」。

    后果比「库里缺条」更坏，且是双向的：
    · 使用者看到「未检出」，会以为这条没核过，或者库里没这条；
    · 使用者看到「未检出」也可能以为引用没问题——**实际上它根本没进核验**；
    · 更隐蔽的是**静默**：不报错、不退出码非零，报告照样出得来，
      一份漏核的核验表就这么混进了卷宗。

    所以此处的判据是：**库里的每一部法，取其库内名去 `pick_law()`，
    必须能归一化回它自己**。识别不了就是「收了等于没收」，直接报错。

    为什么不在 `check_legal_db()` 里做：那函数只管库自身（结构、sha256、噪声），
    不碰脚本；这里是**库与脚本的接缝**，正是漏过的地方，须单列。
    """
    modp = os.path.join(HERE, "legal-verify.py")
    p = os.path.join(ROOT, "core", "legal-articles.json")
    if not os.path.exists(modp) or not os.path.exists(p):
        return
    try:
        laws = json.loads(_read(p)).get("laws") or {}
    except Exception:
        return
    if not laws:
        return
    import importlib.util
    try:
        spec = importlib.util.spec_from_file_location("_lv_check", modp)
        lv = importlib.util.module_from_spec(spec)
        spec.loader.exec_module(lv)
    except Exception as e:
        err("法条核验模块加载失败：scripts/legal-verify.py（%s）" % e)
        return
    if not hasattr(lv, "pick_law"):
        err("法条核验模块缺 pick_law()（法名归一化入口没了，库内法名无法识别）")
        return
    bad = []
    for law in sorted(laws.keys()):
        got = lv.pick_law(law)
        if got is None:
            bad.append("%s（识别不了）" % law)
        elif got != law:
            bad.append("%s（被归一成 %s）" % (law, got))
    if bad:
        err("法条库与核验链路脱节 %d 处：%s。"
            "这些法已入离线库，但 legal-verify.py 的 LAW_NAMES 没登记（或登记了错名），"
            "引用核验会**静默跳过**它们的全部引用——收了等于没收。"
            "修法：在 scripts/legal-verify.py 的 LAW_NAMES 里补登记（full/short/aliases 齐全），"
            "再跑本门禁。"
            % (len(bad), "；".join(bad[:6])))
        return
    info("法条库与核验链路咬合：%d 部法全部可被 pick_law() 识别（引用核验不会静默跳过）"
         % len(laws))


def check_legal_catalog(db_path=None):
    """《现行有效法律目录》清单元数据自洽性——**目录与条文库是两件事，不得混同**。

    **为什么要有这道关**（2026-12-04 收录该目录时立）：
    库顶层新增 `_现行有效法律目录`，记全国人大网《现行有效法律目录（306 件）》
    的全国层面全景清单（统计时间 2026-11-06）。它与 `laws` 段是**两件事**：
      · `laws` ＝ **已收录的条文原文**，逐条可核 sha256；
      · 目录   ＝ **全国现行有效法律的全景清单**，只回答「这部法是否现行有效」。

    两者若被混同，后果是双向的：
      · 使用者看到目录里有 306 部法、库里只有 22 部，
        会以为「其余 284 部法都不现行有效」或「库里缺就是没有」——
        这是**把「未收录」误读成「不存在」**，会致误删引用；
      · 反过来也可能把目录当条文库，直接拿目录里的名字去当已核条文。

    所以此处守三件事：
      ①分部门件数合计 ＝ 总件数 ＝ 306（目录自身不自洽＝数据被改坏）；
      ②每个部门实收**条目数** ＝ 该部门声明的条目数（缺一条就是漏解析）；
      ③每条须有名称，且**名称不得为空或只有标点**（OCR/解析事故的直接症状）。

    另守一条**反向防混同**：目录里的法名若与 `laws` 段某部法同名，
    必须能在 `laws` 里找到（同名不同法的情况不存在，出现即说明目录被改坏）。

    **「件数」与「条目数」为什么分开**（2026-12-04 立这道关时踩到）：
    人大网目录首页把**宪法本体与其 5 个修正案同列**，法律件数计 1，
    但文本条目是 6 个。原先只有一个「件数」字段，两种含义被同一个数字承担，
    必然对不上——本门禁一挂就报「宪法 声明 1 件、实收 6 条」。
    现改为两字段各司其职：**件数**＝法律件数（合计 306），
    **条目数**＝该部门列出的文本条目数。二者一般相等，宪法部例外。

    **重名怎么判**：5 个「宪法修正案」本来就同名（年份不同），
    所以**同名不算重复**——判据是「同名 **且** 版本说明相同」才算重复计件。

    **参数 `db_path`**：留空则查默认库；**供冒烟做反向注入用**——
    传入一份改坏的库副本即可验证「这道闸真在拦」，不必碰真库文件，
    也不必去 monkeypatch 全局 ROOT（那招在本门禁上无效：路径是函数内算的）。
    """
    dbp = db_path or os.path.join(ROOT, "core", "legal-articles.json")
    if not os.path.exists(dbp):
        return
    try:
        db = json.loads(_read(dbp))
    except Exception:
        return
    cat = db.get("_现行有效法律目录")
    if not cat:
        # 目录是可选元数据：没放就不查，不算错（但要提示，免得以为漏放）
        info("库顶层无《现行有效法律目录》清单元数据（可选，不影响条文核验）")
        return

    bad = []
    total = cat.get("总件数")
    if not isinstance(total, int) or total <= 0:
        err("《现行有效法律目录》缺总件数或类型不对：%r" % (total,))
        return
    if not cat.get("统计时间"):
        bad.append("缺「统计时间」——清单不标统计时间＝不知道它反映到哪一天，等于没时效")
    depts = cat.get("部门") or []
    if not depts:
        bad.append("「部门」段为空")
    s = 0
    names = []
    keys = []
    for d in depts:
        dn = d.get("部门") or "?"
        dc = d.get("件数")
        items = d.get("条目") or []
        if not isinstance(dc, int) or dc <= 0:
            bad.append("%s 件数无效：%r" % (dn, dc))
            continue
        s += dc
        # 条目数：优先取显式字段；缺则按条目实收数推（老格式兼容）
        dec = d.get("条目数")
        if not isinstance(dec, int):
            dec = len(items)
        if len(items) != dec:
            bad.append("%s 声明条目数 %d、实收 %d 条（差 %d）"
                       % (dn, dec, len(items), len(items) - dec))
        for it in items:
            nm = (it.get("名称") or "").strip()
            if not nm or not re.search(r"[一-鿿]", nm):
                bad.append("%s 第 %s 条名称为空或无汉字：%r"
                           % (dn, it.get("序号"), it.get("名称")))
                continue
            names.append(nm)
            # 去重键：同名 **且** 版本说明相同 才算重复计件
            keys.append(nm + "|" + (it.get("版本说明") or "").strip())
    if s != total:
        bad.append("分部门件数合计 %d ≠ 总件数 %d" % (s, total))
    # 目录内不得有同名同版本的重复条目（同名不同版本不算重复，如 5 个宪法修正案）
    dup = [k for k, c in Counter(keys).items() if c > 1]
    if dup:
        bad.append("目录内有同名同版本的重复条目 %d 个：%s"
                   % (len(dup), "；".join(dup[:4])))

    if bad:
        err("《现行有效法律目录》清单有问题 %d 处：%s"
            % (len(bad), "；".join(bad[:6])))
        return
    info("现行有效法律目录：%d 件（统计时间 %s，%d 个部门）——"
         "全国层面全景清单，与库内已收录条文（%d 部法）是两件事"
         % (total, cat.get("统计时间"), len(depts), len(db.get("laws") or {})))


def _garbled_hint(out, n_scripts=None):
    """输出里出现 U+FFFD 替换符 ⇒ 编码链断了，不是脚本崩了、也不是判据被删。

    返回非空串＝确诊编码问题（调用方用它的文案报错）；返回空串＝输出可正常解读。
    单独成函数的原因：两处 spawn（legal-verify、freshness-patrol）都要这个判断，
    文案写两遍必分家——这正是本项目反复踩的「多处重写」型病灶。
    """
    n = (out or "").count("\ufffd")
    if not n:
        return ""
    exp = "28" if n_scripts is None else str(n_scripts)
    return ("子进程输出解码异常（含 %d 个替换符 U+FFFD）——**这是编码链断裂，不是脚本崩了，"
            "也不是判据被删或改名**。成因：子脚本未自钉 stdout 编码，或运行环境强制了非 UTF-8"
            "（中文 Windows 控制台即 GBK）。自检：`grep -l 'stdout.reconfigure' scripts/*.py "
            "| wc -l` 应为 %s；父侧已强制 PYTHONIOENCODING=utf-8，若仍复发说明该脚本被绕过"
            "（如被别的解释器启动）。**本项按「输出不可信」处理，不放行。**" % (n, exp))

