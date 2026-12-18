# -*- coding: utf-8 -*-
# 2026-12-15 架构重构·C：check.py 按域拆包 — config 域判据
# 函数体原样搬自 scripts/check.py（拆分前），仅改变存放位置。
import chk_shared as _S
for _k, _v in list(vars(_S).items()):
    if not _k.startswith('__') and _k not in globals():
        globals()[_k] = _v
del _k, _v

def check_config():
    """config.json 合法性与可移植性。"""
    cfg = os.path.join(HERE, "config.json")
    if not os.path.exists(cfg):
        info("config.json 不存在（将全用内置默认值）")
        return
    try:
        data = json.loads(_read(cfg))
    except Exception as e:
        err("config.json 解析失败: %s" % e)
        return
    try:
        import _config as _cm
    except Exception:
        _cm = None
    # 工具路径：留空＝按 PATH 探测（不是问题）；填了不在本机但 PATH 能兜住＝只提示；
    # 两者都没有＝才算缺失。这里反映 config.json ＋ config.local.json 叠加后的结果。
    tools = ((_cm.load() if _cm else {}) or {}).get("tools") or {}
    custom, via_path, absent = [], [], []
    for k, v in tools.items():
        v = (v or "").strip()
        if not v:
            continue
        if os.path.exists(v):
            custom.append(k)
        elif _cm and _cm.tool_available(_cm.load(), k):
            via_path.append(k)
        else:
            absent.append("%s=%s" % (k, v))
    if custom:
        info("工具路径: %d 项按自定义路径生效（%s）" % (len(custom), "、".join(sorted(custom))))
    if via_path:
        info("工具路径: %d 项配置路径在本机不存在，已按 PATH 自动探测（%s）——功能不受影响"
             % (len(via_path), "、".join(sorted(via_path))))
    if absent:
        warn("以下工具既无有效路径、PATH 中也找不到（相应文档类型将无法解析）: %s —— 跑"
             " detect-tools.py --install-guide 查看安装命令" % "; ".join(sorted(absent)))
    if not (custom or via_path or absent):
        info("工具路径: 全部留空，按 PATH 自动探测（自定义可选，不作强制）")
    base = ((data.get("workdir") or {}).get("base_dir") or "").strip()
    if base and base.lower() not in ("auto", "autodetect", "自动"):
        parent = os.path.dirname(base)
        if parent and not os.path.exists(parent):
            warn("base_dir 的上级目录/盘符不存在（运行时自动顺延到下一候选）: %s" % base)
    else:
        info("base_dir=auto：工作根目录按候选链自动探测，无 D 盘也能落地")
    try:
        import _config as _cm
        _b, _src = _cm.resolve_base(_cm.load(), create=False)
        info("工作根目录解析结果：%s [来源：%s]" % (_b, _src))
    except Exception as e:
        warn("工作根目录解析失败：%s" % e)
    _check_online_gate(data)


def _doc_net_tiers():
    """读 SECURITY.md 里**可见的**档位名单 → {档位: [文件名]}；缺行返回 None。

    为什么用"可见代码块"而不藏进 HTML 注释：给客户看的名单必须看得见，
    而藏起来的机读块一旦与可见文字分家就无人发现（§13 的典型形态）。
    故**一处写、两边用**——代码块既给人看，也给本函数解析。
    """
    p = os.path.join(os.path.dirname(HERE), "SECURITY.md")
    if not os.path.exists(p):
        return None
    out = {}
    for line in _read(p).splitlines():
        mm = re.match(r"[ \t]*(E[0-3])[ \t]*:[ \t]*([A-Za-z0-9_.\- ]+)$", line)
        if mm and all(x.endswith(".py") for x in mm.group(2).split()):
            out[mm.group(1)] = mm.group(2).split()
    return out or None


def check_net_tiers():
    """安全引擎门禁：联网按档，档位在代码里、机读、与文档咬合。

    为什么不再写「脚本全部不联网」（这是 v3.23.2 修正的一刀切）：
    那句话把**手段当成了目的**。红线是「使用者的文档不出域」，不是「有没有 urllib」——
    一刀切禁联网会连「法规库失效巡检」一起废掉，而它不联网根本做不成，
    恰是产品最值钱的部分。故分四档，并且：
      · **E0 仍然一刀切**，但切在「**接触文档**」上，不切在「联网」上——这是唯一该切的地方；
      · **E2 承认「不联网就用不成」**，代价换到别处补：须显式调用、离线须明示降级；
      · 分档若只写在文档里就成了漂亮话，故**档位写在代码里**，且文档名单与代码**双向比对**——
        任一侧偷改当场报错（25.2 的事故形态：文档写一套、代码做一套，无人比对）。
    """
    tiers = _net_tiers()
    if not tiers:
        err("未读到任何脚本——安全引擎无从定档")
        return
    no_tag = sorted(n for n, t in tiers.items() if t is None)
    if no_tag:
        err("以下脚本缺 `# net-tier:` 档位自标：%s；新增脚本须**先定档再入库**（§27）"
            % "、".join(no_tag))
        tiers = {n: t for n, t in tiers.items() if t}
    bad = sorted("%s=%s" % (n, t) for n, t in tiers.items() if t not in TIER_MEANING)
    if bad:
        err("档位取值非法（只许 E0—E3）：%s" % "、".join(bad))
        return

    imp_hit, call_hit = set(), set()
    for n in tiers:
        txt = _read(os.path.join(HERE, n))
        if NET_IMPORT_RE.search(txt):
            imp_hit.add(n)
        if NET_CALL_RE.search(txt):
            call_hit.add(n)
    by = lambda t: sorted(n for n, v in tiers.items() if v == t)  # noqa: E731

    # ① E0（接触文档）：**唯一保留的一刀切**——零网络库
    bad_l0 = [n for n in by("E0") if n in imp_hit]
    if bad_l0:
        err("E0 档（接触文档内容）脚本含网络库 import：%s。文档一经手就不得有任何出网路径——"
            "要么删掉，要么先改档并在 SECURITY.md 写明理由（§27）" % "、".join(bad_l0))
        return
    # ② E1/E2：标了"会联网"就得真有联网路径——**档位不许是空头标签**
    online = by("E1") + by("E2")
    dead = [n for n in online if n not in (imp_hit | call_hit)]
    if dead:
        err("标为在线档却找不到任何联网路径：%s——档位不能是空头标签，要么接上实现，要么改回 E0"
            % "、".join(dead))
        return
    # ③ E3：门禁自检类只许持有"网络关键字清单"，不许真 import
    bad_l3 = [n for n in by("E3") if n in imp_hit]
    if bad_l3:
        err("E3 档（门禁自检类）不该真 import 网络库：%s；它只应持有用于检查别人的关键字清单"
            % "、".join(bad_l3))
        return
    # ④ E0 档不得注册「在线类」开关——假开关的温床（2026-11-06 新补，此前是盲区）
    #
    # 抓到的事：`legal-search.py` 自标 E0、全文无网络库，却注册着 `--online`；
    # 该参数**只在未命中分支打印一段说明**，命中路径上被完全忽略。使用者打了它以为在联网，
    # 实际什么也没发生——25.3「承诺大于实际」。而原作的三条判据都在查 E1/E2 的**空头标签**
    # （标了在线却没有联网路径），反方向（标了离线却挂着在线开关）**一条都没看**。
    # 判据只认 argparse 注册这一形态：要保留兼容写法，就该自己拦 sys.argv 并拒绝，不注册。
    # 判据须容得下 argparse 的**惯用写法** `add_argument("-o", "--online")`——
    # 第一版只认「紧跟在左括号后的长旗」，独立复核当场指出现实中最常见的
    # 「短旗＋长旗」形态反而漏掉（那不算刻意规避，是标准写法）。
    # 刻意混淆（`"--" + "online"`、`*["--online"]`）仍可绕过，**如实记在这里**：
    # 但 E0 的结构性底座是「禁网络库」（NET_IMPORT_RE），伪造一个开关骗到的是提示语，
    # 不是数据——真要出网还得 import，那一关绕不过去。
    ONLINE_FLAG_RE = re.compile(
        r"""add_argument\([^)\n]{0,120}?["']--(?:online|net|remote|fetch|download)\b""")
    fake = [n for n in by("E0") if ONLINE_FLAG_RE.search(_read(os.path.join(HERE, n)))]
    if fake:
        err("E0 档脚本注册了在线类开关：%s——E0 承诺零出网路径，注册这类开关只会让使用者"
            "以为本脚本会联网（legal-search.py 的 `--online` 就是这么假的：只打印说明，"
            "命中路径上被完全忽略）。要保留兼容写法，请在 main() 开头自己拦 sys.argv 并"
            "**明确拒绝＋指路**，不要注册进 argparse（§27）。"
            "注意：这条判据看不见手动读 sys.argv 的通道——故那种写法**只许用于拒绝，"
            "不得据 argv 分支执行任何动作**，否则就成了绕过本判据的后门" % "、".join(fake))
        return
    # ⑤ 与 SECURITY.md 双向咬合（文档一套代码一套，正是 25.2 的事故形态）
    doc = _doc_net_tiers()
    if doc is None:
        err("SECURITY.md 缺机读档位块（NET-TIERS）——名单无法与代码比对，改一处就分家（25.2）")
        return
    for t in ("E0", "E1", "E2", "E3"):
        a, b = by(t), sorted(doc.get(t) or [])
        if a != b:
            err("SECURITY.md 的 %s 档名单与脚本自标不一致：文档 %s／代码 %s；两处须同步"
                % (t, b, a))
            return
    info("安全引擎：联网分四档——E0 %d 个（接触文档，零网络库）／E1 %d 个（在线只读公开信息，可关）"
         "／E2 %d 个（不联网就用不成，须显式调用）／E3 %d 个（门禁自检，自身不联网）；"
         "名单与 SECURITY.md 双向一致" % (len(by("E0")), len(by("E1")), len(by("E2")), len(by("E3"))))


def _sec_claims(sec):
    """完备性反查：对外文档里**每一条承诺**都必须认领一个机制编号（或明示「人工」）。

    为什么需要这一段：登记表能保证"登记了的都有判据"，**保证不了有没有漏登记**——
    12 条最初是人工读文档归纳的，而"无执行策略绕过""脱敏口径默认值"两条就漏了
    （v3.23.4 复盘实测）。故改为**从文档反查**：先数出文档到底承诺了哪些
    （七条 C／八不 B／九项措施 T，编号由文档自己给出），再看认领表是否逐条认领。
    **多一条承诺没人认领即报错，多一条机制没人认领也报错**。

    "人工"是合法归属：有些承诺守的是使用者的动作，机器判不了；
    **写明"人工"不算漏，闷着不写才算漏**。
    """
    if not sec:
        return (False, "读不到 SECURITY.md")
    # ① 文档实际承诺了哪些（编号由文档给出，门禁不推算，避免"数行数"式隐式编号漂移）
    cs = re.findall(r"^\|\s*\*\*(C\d+)\*\*", sec, re.M)
    ts = re.findall(r"^\|\s*\*\*(T\d+)\*\*", sec, re.M)
    b_sec = re.search(r"## 四、操作红线.*?(?=\n## )", sec, re.S)
    bs = ["B%d" % i for i in range(1, len(re.findall(r"^\d+\.\s", b_sec.group(0), re.M)) + 1)] if b_sec else []
    promised = set(cs) | set(bs) | set(ts)
    if not promised:
        return (False, "SECURITY.md 里解析不出承诺编号（C／B／T 三族都没了）")
    # ② 认领表：| C1 文档不出域 | M1 | 机械 |
    rows = re.findall(r"^\|\s*((?:C|B|T)\d+)\b[^\|]*\|\s*([^\|]+?)\s*\|", sec, re.M)
    claimed = {}
    for cid, val in rows:
        claimed.setdefault(cid, []).extend(
            [v.strip() for v in re.split(r"[、,]", val) if v.strip()])
    bad = []
    miss = sorted(promised - set(claimed))
    if miss:
        bad.append("无人认领的承诺 %s（新增承诺必须来认领表登记）" % ", ".join(miss))
    ghost = sorted(set(claimed) - promised)
    if ghost:
        bad.append("认领表里有不存在的承诺 %s（承诺已删，认领未清）" % ", ".join(ghost))
    mids = {m[0] for m in SEC_MATRIX}
    illegal = sorted({v for vs in claimed.values() for v in vs if v not in mids and v != "人工"})
    if illegal:
        bad.append("认领了不存在的机制 %s" % ", ".join(illegal))
    orphan = sorted(mids - {v for vs in claimed.values() for v in vs})
    if orphan:
        bad.append("无人认领的机制 %s（没有对外承诺认领它——要么补承诺，要么删机制）" % ", ".join(orphan))
    return (not bad, "；".join(bad)) if bad else (
        True, "承诺 %d 条全部认领（C%d／B%d／T%d），无孤儿机制" % (len(promised), len(cs), len(bs), len(ts)))


def check_security_matrix():
    """安全机制逐条自检：登记在册的每条机制，逐条跑判据并**如实公布强度**。

    与 `check_net_tiers()` 的分工：那条管"**谁可以联网**"，本条管"**承诺过的安全机制是不是真装上了**"。
    两条都不复制实现，只钉落点——**登记表与实现分家是 25.2 的事故形态，安全承诺尤其经不起**。

    强度必须公布：把"弱（锚点）"混在"机械"里报"逐条落实"，
    **这句汇总自己就成了新的空头承诺**（§26 形态，v3.23.4 复盘实测）。
    """
    sec_p = os.path.join(os.path.dirname(HERE), "SECURITY.md")
    sec = _read(sec_p) if os.path.exists(sec_p) else ""
    lines = sec.splitlines()
    bad_all, layers, strengths = [], {}, {}
    for mid, name, layer, doc_words, probe, anchor, strength in SEC_MATRIX:
        layers.setdefault(layer, []).append(mid)
        strengths.setdefault(strength, []).append(mid)
        if probe is not None:
            try:
                ok, detail = probe()
            except Exception as e:      # 判据跑不起来＝落点被删，与"判据失败"同罪
                ok, detail = False, "判据跑不起来：%r（落点可能被删）" % (e,)
        else:
            # 锚点型（27.3.3）：不仅验函数还在，**还要验判据行还在**——
            # 只验名字在的话，把函数里的检查内容删光也照样绿（v3.23.4 复盘实测）。
            fn_name, needle = anchor
            fn = globals().get(fn_name)
            if not callable(fn):
                # 2026-12-15 拆包：判据（如 check_deenterprise）已搬到别的 chk_* 域模块，
                # globals() 只剩本模块；跨模块兜底到其余 chk_* 模块查。
                import sys as _sy
                for _mn in ("chk_rules", "chk_review", "chk_law", "chk_draft",
                            "chk_docs", "chk_engine", "chk_config", "chk_shared"):
                    _mm = _sy.modules.get(_mn)
                    if _mm is not None and callable(getattr(_mm, fn_name, None)):
                        fn = getattr(_mm, fn_name)
                        break
            if not callable(fn):
                ok, detail = False, "锚点 %s 不存在或不可调用" % fn_name
            else:
                body = inspect.getsource(fn)
                ok = re.search(needle, body) is not None
                detail = ("由 %s() 负责，判据行在位（%s）" % (fn_name, needle) if ok
                          else "%s() 里找不到判据行 %s——那段检查可能被删了" % (fn_name, needle))
        if not ok:
            bad_all.append("%s %s：%s" % (mid, name, detail))
        # 咬合：词组须在**同一行**全部出现（单个关键词 `in` 全文会被"词在别处"骗过）
        if doc_words and not any(all(w in ln for w in doc_words) for ln in lines):
            bad_all.append("%s %s：SECURITY.md 里找不到同时含 %s 的承诺句——"
                           "代码有、文档没说，或文档把承诺改弱了"
                           % (mid, name, "、".join("「%s」" % w for w in doc_words)))
    ok_claim, claim_detail = _sec_claims(sec)
    if not ok_claim:
        bad_all.append("完备性反查未过 —— %s" % claim_detail)
    if bad_all:
        for b in bad_all:
            err("安全机制未落实 —— %s" % b)
        return
    weak = strengths.get("弱", [])
    info("安全机制：%d 条在册逐条落实（数据层 %d／产物层 %d／代码层 %d）"
         % (len(SEC_MATRIX), len(layers.get("数据层", [])), len(layers.get("产物层", [])),
            len(layers.get("代码层", []))))
    info("安全机制强度：机械 %d／行为 %d／弱（锚点）%d＝%s；%s"
         % (len(strengths.get("机械", [])), len(strengths.get("行为", [])), len(weak),
            ", ".join(weak) if weak else "无", claim_detail))


def _check_online_gate(data=None):
    """只守一件事：出厂配置**不得默认联网**。

    分档由 `check_net_tiers()` 管（谁可以联网、谁绝不能），这里只管"默认行为"——
    **可联网 ≠ 会自动联网**。E1 的 `version.py` 允许联网查更新，但出厂必须关着，
    要人显式开口（`--check-online`）才发请求（19.4.5 与 25.4.3）。
    """
    if data is None:
        try:
            data = json.loads(_read(os.path.join(HERE, "config.json")))
        except Exception:
            data = {}
    u = (data.get("update") or {}) if isinstance(data, dict) else {}
    if u.get("check_online_by_default") is True:
        warn("config.json 把 update.check_online_by_default 设为 true：查更新会自动联网。"
             "对外分发前请确认这是有意为之（SECURITY.md 声称默认不发请求）")


def _private_rule_rows(txt):
    """数私有库里**真正生效的规则行**——只认表格第一列是 `PR-\\d+` 或 `<ID>@private` 的行。

    v3.47.12 前的写法是 `startswith("|") and re.search(r"PR-\\d+", l)`：
    只要行里任何位置出现 PR-01 就算一条。于是「三份落点表」「变更记录」这类
    提及 PR-01 的表格行一并被计入——1 条规则报成 4 条（2026-12-01 使用者
    体检报告 §4.4 实证）。提示行的数字对外引用会误导，故按**首列 ID** 认。

    与 `rules-mine.py` 的 RULES_HEADER 咬合：`| ID | 触发条件 | 评级 | …`，
    ID 列不是规则 ID 的行（表头、分隔线、变更记录）一律不算。
    """
    return [l for l in (txt or "").splitlines()
            if re.match(r"^\|\s*(?:PR-\d+|[A-Za-z]\w*@private)\s*\|", l.strip())]


def check_security():
    """安全项：私有库空态、映射表隔离目录、缓存残留。"""
    rules = []
    for fn in ("rules.md", "meta.md"):
        p = os.path.join(ROOT, "private", fn)
        if not os.path.exists(p):
            continue
        txt = re.sub(r"<!--.*?-->", "", _read(p), flags=re.S)   # 注释内示例不计入生效规则
        rules += _private_rule_rows(txt)
    if rules:
        info("私有库: 含 %d 条内控规则（打包分发请用 --include-private 显式确认）" % len(rules))
    else:
        info("私有库: 空库（默认，不参与审查）")
    # 私有库样板（v3.47.10）：SKILL 与 README 都写着「模板见 private/_template-…」，
    # 源侧缺一件，pack.py 的出包自检就直接不放行；此处提前拦，省得打包时才发现。
    # 样板与内控口径的界线是**文件名前缀**，故这里连"有没有被误改名"一并核。
    _tpl = ("_template-rules.md", "_template-meta.md")
    _miss = [t for t in _tpl if not os.path.exists(os.path.join(ROOT, "private", t))]
    if _miss:
        err("私有库样板缺失：private/%s（SKILL／README／permissions 三处都指向它，"
            "pack.py 亦要求随包）" % "、".join(_miss))
    else:
        info("私有库样板: private/_template-rules.md ＋ _template-meta.md（随包；口径不入包）")
    mapdir = os.environ.get("DCR_MAP_DIR") or os.path.join(os.path.expanduser("~"), ".dcr-maps")
    info("脱敏映射表隔离目录: %s（%s）" % (mapdir, "存在" if os.path.isdir(mapdir) else "尚未创建"))
    caches = _pycache_dirs()
    if caches:
        warn("发现 %d 个 __pycache__ 缓存目录（可用 python check.py --clean 清理）: %s"
             % (len(caches), ", ".join(os.path.relpath(c, ROOT) for c in caches)))
    else:
        info("缓存残留: 无 __pycache__")
    _check_no_bytecode()


def bytecode_leaks():
    """返回「未在首个业务 import 之前关闭字节码写入」的脚本名（空表＝合规）。

    **判据只有这一份**：门禁与冒烟都调它。此前冒烟里另抄了一份同样的 `src[:4000]` 查法，
    两处各写一遍必然分家——本文件 docstring 一加长就出现过「门禁误报漏写、冒烟也误报」，
    而它们本来就是同一条判据的两个副本。

    为什么按「首个业务 import 之前」定位而不按固定字数：开关只有写在**任何 import 之前**
    才管用，与文件头多长无关；取固定字数只是一种近似，文档一长就把开关挤出窗口，
    报出来是「明明写了却判漏写」——量的位置不对，结论就与事实相反。
    """
    bad = []
    for p in _script_files():
        if not p.endswith(".py") or os.path.basename(p) == "_config.py":
            continue   # _config.py 自身就是这个开关的实现方，也是被 import 的第一站
        lines = _read(p).splitlines()
        stop = len(lines)
        for i, ln in enumerate(lines):
            _s = ln.strip()
            if _s.startswith(("import ", "from ")) and _s not in ("import sys", "import sys as _sys"):
                stop = i
                break
        head = "\n".join(lines[:stop])
        if "_sys.dont_write_bytecode" not in head and "sys.dont_write_bytecode" not in head:
            bad.append(os.path.basename(p))
    return bad


def _check_no_bytecode():
    """每个脚本都必须在 import 之前关掉字节码写入——文档承诺「脚本禁止生成 __pycache__」。

    为什么要逐个查：`sys.dont_write_bytecode = True` 只有写在**模块被 import 之前**才管用，
    写在文件中间或漏写，被别的脚本 import 一次就会在技能目录里留下 .pyc。
    实测漏写是静默的——CLI 直跑不报错，只有被 import 时才留痕，肉眼看不出来。
    这既是「无缓存留痕」的技术措施，也影响 `pack.py` 出包的确定性（包里会混进 .pyc）。
    """
    bad = bytecode_leaks()
    if bad:
        err("以下脚本未在文件头关闭字节码写入（被 import 时会在技能目录留下 __pycache__）："
            "%s；应在首个 import 前加 `import sys as _sys` ＋ `_sys.dont_write_bytecode = True`"
            % ", ".join(bad))
        return
    info("缓存防护: %d 个脚本均在 import 前关闭字节码写入（被 import 也不留 .pyc；"
         "计数不含门禁自身 check.py）"
         % len([p for p in _script_files() if p.endswith(".py")]))


def check_smoke_count():
    """冒烟项数：文档所写的「N 项」须等于实测总数。

    实测值来自 `core/_smoke-baseline.json`（`smoke-test.py` 跑完自动记账，运行侧生成物）。
    背景：冒烟项数会随链路扩充而增加，手写在文档里的数字极易漂（本次即发现文档写 66、
    实为 89）。跑过一次冒烟后此项即生效，未跑过时只提示不报错。
    两档项数守恒（全量拆分 OCR 两步、快档合并，总数一致），故只比 total。
    """
    led = os.path.join(ROOT, "core", "_smoke-baseline.json")
    if not os.path.exists(led):
        info("冒烟项数：未跑过 smoke-test，跳过校验（跑一次后此项自动生效）")
        return
    try:
        d = json.load(open(led, encoding="utf-8"))
    except Exception as e:
        warn("冒烟台账解析失败：%s" % e)
        return
    # 只有在冒烟全通过时，total 才是「完整项数」：依赖不全的机器上会有若干项根本跑不到
    # （实测：OCR 不可用时总数由 89 掉到 87），此时拿它当基准会误判文档，故跳过校验。
    if d.get("failed"):
        info("冒烟项数：上次冒烟有 %d 项失败，项数不作基准（请先排除失败再校验文档口径）"
             % d["failed"])
        return
    # v3.36.1（H-21 收口，第二段）：文档比对与守恒断言**都锚定源码指纹**。
    # 台账 sig_<mode> 记的是「total 那次跑的是哪个 smoke-test.py」。指纹 ≠ 当前脚本
    # ⇒ 台账是旧源码跑的：文档刚改过、冒烟还没重跑——此时拿旧 total 校验新文档、
    # 拿两档旧项数判守恒，都只会误伤（[3.57]／[3.58] 三轮假红的另一半根源就在这）。
    # 只提示「跑一遍冒烟即恢复」，不判错。旧格式台账（缺指纹）无法锚定，同样放行。
    # 指纹对齐才进严格校验区：守恒断言＋文档比对，一条不少。
    _mode = d.get("mode") or "fast"
    try:
        import hashlib as _hl_sc
        _sig_cur = _hl_sc.sha256(
            open(os.path.join(HERE, "smoke-test.py"), "rb").read()).hexdigest()
    except Exception:
        _sig_cur = ""
    _sig_tot = str(d.get("sig_" + str(_mode)) or "")
    if not _sig_tot or (not _sig_cur) or _sig_tot != _sig_cur:
        info("冒烟项数：台账是旧源码（或旧格式）跑的，本轮校验暂不生效"
             "（重跑一遍 smoke-test 即恢复严格校验）")
        return
    # H-26 收口：文档比对的基准**不取 d["total"]**。
    # total 是「最近跑过那一档」的单值，半刷新态下会落后于刚改过的文档：
    # 全量档中段的 [3.57]／[3.58] 跑 check.py 时台账还是上一轮的值，末尾才刷新
    # ⇒ 首跑各报 1 错「冒烟项数失准」、重跑即绿，连续四版复现（续二十七／三十／四十／此处）。
    # 改取**锚定当前源码指纹**的那一档分键值：哪档的 sig 等于当前 smoke-test.py，就信哪档。
    # 这样半刷新态用新值比文档（不误伤），文档真写错时照样拦（守卫力不减）。
    _tf_h26, _tk_h26 = d.get("total_full"), d.get("total_fast")
    real = None
    if str(d.get("sig_fast") or "") == _sig_cur and isinstance(_tk_h26, int):
        real = _tk_h26
    elif str(d.get("sig_full") or "") == _sig_cur and isinstance(_tf_h26, int):
        real = _tf_h26
    if real is None:
        real = d.get("total")          # 两档都未锚定：退回旧行为，只提示不判错
    if not isinstance(real, int) or not real:
        return
    # 两档守恒断言（v3.30.0）：快速档与全量档的项数必须相等——快档是把耗时项记 SKIP 保留占位，
    # 不是删掉条目。曾经 fast 用一条 skip 顶掉四条 check，fast=265／full=270，
    # 于是 check_smoke_count 拿 fast 的 total 去比文档就报错，表现为「装完即红」。
    # 两个键都在时才判（只跑过一档时不误报）。判据三支（H-21 收口）：
    #   另一档指纹也是当前源码 ⇒ 同一份 smoke-test.py 跑出两个项数＝真不守恒，报错（守卫力不减）；
    #   另一档指纹不同或缺 ⇒ 旧源码的记录，属正常中间态，只提示不误伤。
    _tf, _tk = d.get("total_full"), d.get("total_fast")
    if isinstance(_tf, int) and isinstance(_tk, int) and _tf != _tk:
        _sig_oth = str(d.get("sig_" + ("fast" if str(_mode) == "full" else "full")) or "")
        if _sig_oth and _sig_oth == _sig_cur:
            err("冒烟两档项数不守恒（全量 %d 项 ／ 快速 %d 项）——同一份 smoke-test.py"
                "（指纹 %s…）跑出两个项数，快速档须用 skip 保留占位，不得删减条目；"
                "请对齐 fast 分支的 skip 与 else 分支的 check 后再跑两档"
                % (_tf, _tk, _sig_cur[:12]))
        else:
            info("冒烟两档项数暂时不同（全量 %d ／ 快速 %d）——另一档是旧源码的记录："
                 "跑一遍另一档即自愈，不算不守恒" % (_tf, _tk))    # 只扫与冒烟/自检同一行的数字。须排除两类干扰，否则会把别的脚本的项数当成冒烟项数：
    # (1) 其他脚本所在行（check.py 的 12 项、pack.py 的 5 项都不是冒烟项数）
    # (2) 列表式表述「N 项：结构／字段／…」——那是分项的枚举，不是总数
    kw = ("smoke-test", "冒烟", "自检")
    other_scripts = ("check.py", "pack.py", "sample-baseline", "guard.py", "rule-baseline")
    bad, seen = [], 0
    for rel in ("README.md", "安装使用教程.md", "SKILL.md",
                "文档合规审查助手AI合同提示词版.md"):
        p = os.path.join(ROOT, rel)
        if not os.path.exists(p):
            continue
        for ln, line in enumerate(_read_doc(p, rel).splitlines(), 1):
            if not any(k in line for k in kw):
                continue
            if any(k in line for k in other_scripts):
                continue
            for m in re.finditer(r"(\d{2,3})\s*\**\s*项(?!\s*[:：])", line):
                seg = line[max(0, m.start() - 8):m.end() + 14]
                if "SKIP" in seg or "跳过" in seg or "预期" in seg:
                    continue
                n = int(m.group(1))
                seen += 1
                if n != real:
                    bad.append("%s:%d 写 %d 项" % (rel, ln, n))
    if bad:
        err("冒烟项数失准（文档所写 ≠ 实测总数 %d 项）：%s" % (real, "；".join(bad)))
    elif seen:
        info("冒烟项数：文档 %d 处口径与实测一致（%d 项）" % (seen, real))


def check_upload_conflict_guide():
    """安装向故障排查表须有 17416（同版本不可重传），且 §7.4 须把两条出路写全。

    为什么立这条（2026-11-30，开发者上传技能包被拦：
    `17416: skill "文档合规审查助手AI合同" is already at version X`）：
    §7.4 早就写清了处置，但它在「七、升级与卸载」章下——**上传失败的人不会去升级章找**，
    第一反应该是「六、故障排查（安装向）」，而那张表里偏没有这一行。
    文档写对了、位置放错了，效果等于没写；且 §7.4 原来的报错示例写死了某个具体版本号，
    每升一版就变成"过期示例"，正是它自己要防的那种滞后。故在此一并咬住：
    表行被删／§7.4 被删／两条出路缺一／示例又写死版本号，都当场报。
    """
    p = os.path.join(ROOT, "安装使用教程.md")
    if not os.path.exists(p):
        return
    t = _read(p)
    ok = True

    m = re.search(r"(?m)^##\s*六、故障排查（安装向）\s*$", t)
    if not m:
        err("安装使用教程.md 找不到「六、故障排查（安装向）」章——上传失败的首要入口没了")
        return
    nxt = re.search(r"(?m)^##\s", t[m.end():])
    seg = t[m.end(): m.end() + (nxt.start() if nxt else 4000)]
    if "17416" not in seg:
        err("故障排查表里没有 17416（同版本不可重传）这一行——"
            "上传失败的人只会查这张表，§7.4 在升级章里等不到他")
        ok = False

    m74 = re.search(r"(?m)^###\s*7\.4[^\n]*17416[^\n]*$", t)
    if not m74:
        err("安装使用教程.md 缺 §7.4「覆盖安装传不上去（报错 17416）」——"
            "本技能自己踩过两次，删了这节下次还得现猜")
        ok = False
    else:
        nxt2 = re.search(r"(?m)^###?\s", t[m74.end():])
        seg74 = t[m74.end(): m74.end() + (nxt2.start() if nxt2 else 3000)]
        if "删除" not in seg74 or "递增" not in seg74:
            err("§7.4 没把两条出路写全（删旧重传／升版本再传），只说一条等于让人卡住")
            ok = False
        if re.search(r"already at version\s+\d", seg74):
            err("§7.4 的报错示例又写死了具体版本号——升一次版就成过期示例，"
                "应写 <库里那一份的版本>")
            ok = False

    if ok:
        info("安装向故障排查：17416 已入表（上传失败不必翻到升级章）、§7.4 两条出路齐备")


def check_version_consistency():
    """版本号一致性：SKILL.md frontmatter 为准，正文标题与各文档里的版本串都要跟上。

    升版要改 10 处，最容易漏的就是"frontmatter 改了、正文没改"、"README 还是旧版"
    与"头图里又烧回版本串（头图已与版本解耦，见 check_header_no_version）"。
    这里让脚本守着，漏一处即报错（error，不是警告）。
    """
    skill = os.path.join(ROOT, "SKILL.md")
    if not os.path.exists(skill):
        return
    t = _read_skill(skill)
    m = re.search(r"(?m)^version:\s*([\d.]+)\s*$", t)
    if not m:
        err("SKILL.md frontmatter 缺 version 字段")
        return
    ver = m.group(1)
    v = "v" + ver
    bad = []
    # SKILL 正文标题里的版本串
    if not re.search(r"\*\*%s\*\*" % re.escape(v), t):
        bad.append("SKILL.md 正文标题")
    # 各文档里应出现该版本串
    for rel in ("README.md", "SECURITY.md", "文档合规审查助手AI合同提示词版.md", "安装使用教程.md"):
        p = os.path.join(ROOT, rel)
        if os.path.exists(p) and v not in _read_doc(p, rel):
            bad.append(rel)
    # 随包说明书 docs/（流程说明三件）：版本标注必须跟上 SKILL。
    # 为什么单列：这三份长期在包外维护，实测落后过十余版（v3.47.25 那轮修的时候还停在
    # v3.47.9／v3.47.10，菜单写着 23 项 A–W）。入包后若不再守，使用者拿到的图与正文对不上，
    # 而图比正文更容易被信——错在图上的代价比错在正文里更高。png 是渲染产物，无版本串，跳过。
    ddir = os.path.join(ROOT, "docs")
    if os.path.isdir(ddir):
        for fn in sorted(os.listdir(ddir)):
            if fn.endswith((".md", ".html")) and v not in _read(os.path.join(ddir, fn)):
                bad.append("docs/%s" % fn)
        # 正向：三件齐（说明／流程图／导图），缺一件使用者就少一条路。
        for need in ("文档合规审查助手_工作流程说明.md", "文档合规审查助手_工作流程图.html",
                     "文档合规审查助手_工作流程思维导图.html"):
            if not os.path.exists(os.path.join(ddir, need)):
                bad.append("docs/ 缺 %s" % need)
    # 脚本数口径（新增脚本时常漏改文档）
    n_py = len([f for f in os.listdir(os.path.join(ROOT, "scripts"))
                if f.endswith(".py") and not _is_chk_internal(f)])
    for rel in ("SKILL.md", "README.md", "SECURITY.md"):
        p = os.path.join(ROOT, rel)
        if not os.path.exists(p):
            continue
        hits = set(re.findall(r"(\d+)\s*个脚本", _read_doc(p, rel)))
        # 允许文档同时写「21 个脚本」与「处理文档的 20 个脚本」——后者是上一句的细分，
        # 不是口径冲突；只要「21」这个全量数在，就不算漂。
        if hits and str(n_py) not in hits:
            bad.append("%s(脚本数=%d，文档写%s)" % (rel, n_py, "/".join(sorted(hits))))
    if bad:
        err("版本号 %s 未同步：%s" % (v, "、".join(bad)))
    else:
        info("版本一致性: %s（frontmatter / 正文 / README / SECURITY / 提示词版）一致；脚本数 %d 口径同步" % (v, n_py))

    # 预写未来版本号（H-20）：脚本里出现**同 major、严格大于当前**的版本串。
    # 这类漂移的形状是「把下一版提前写进注释/常量」，等真升版时它就悄悄对上了，
    # 于是没有任何一处报错——H-18 就是这么埋了整整两个版本才被发现。
    # 为什么锚定同 major：预写的真实形态必然是「当前 major 内 +1」；跨 major 的数字
    # （测试固件里自造的占位版本、早期述史）不属此类。锚定 major 即可覆盖真实场景，
    # 且**不需要任何白名单**——白名单一旦存在，就是一个合法的绕过口。
    # 匹配要求带 v 前缀、前后不粘连数字与点，避免把更长的版本串切出片段来误判。
    cur = tuple(int(x) for x in ver.split("."))
    pre = []
    sdir = os.path.join(ROOT, "scripts")
    if os.path.isdir(sdir):
        for fn in sorted(os.listdir(sdir)):
            if not fn.endswith(".py"):
                continue
            for ln, line in enumerate(_read(os.path.join(sdir, fn)).splitlines(), 1):
                for mm in re.finditer(r"(?<![\d.])v(\d+)\.(\d+)\.(\d+)(?![\d.])", line):
                    g = tuple(int(x) for x in mm.groups())
                    if g[0] == cur[0] and g > cur:
                        pre.append("%s:%d(%s)" % (fn, ln, mm.group(0)))
    if pre:
        err("脚本内出现未来版本号（预写漂移）：%s —— 当前为 %s。注释/常量不得提前写死下一版，"
            "请改为运行时读取 version.json，或等真正升版后再写；共 %d 处"
            % ("、".join(pre[:6]) + ("…" if len(pre) > 6 else ""), v, len(pre)))


def check_net_tier_consistency():
    """联网档位一致性（安全声明同型病灶第三次复发）。

    背景（v3.23.4 质检）：README 的「处理文档脚本全离线、仅检查更新会联网」两档旧口径，
    在 v3.23.2 做四档后就没跟上，到 v3.23.4 才被质检发现——README 仍写「20 个脚本全部
    纯本地不联网」「仅检查更新会联网」、联网边界表缺「法规时效巡检」一行。同一事实散在四份
    文档各写一遍，改一处漏三处。**故强制**：SECURITY.md 为唯一真源，其余文档不得再出现
    两档旧口径，且「N 个脚本」必须与真实脚本数一致（check_version_consistency 也看，这里
    顺带覆盖 SKILL/提示词版）。
    """
    sec_p = os.path.join(ROOT, "SECURITY.md")
    if not os.path.exists(sec_p):
        return
    sec = _read(sec_p)
    n_py = len([f for f in os.listdir(os.path.join(ROOT, "scripts"))
                if f.endswith(".py") and not _is_chk_internal(f)])
    # 真源档位计数（从 T1 结构化行抽：E0 ... 18 个脚本 ... E1 ... 1 个 ... E2 ... 2 个 ... E3 ... 2 个）
    tier = {}
    mt = re.search(r"E0[^\n]*?(\d+)\s*个脚本[^\n]*?E1[^\n]*?(\d+)\s*个[^\n]*?"
                   r"E2[^\n]*?(\d+)\s*个[^\n]*?E3[^\n]*?(\d+)\s*个", sec, re.S)
    if mt:
        tier = {"E0": int(mt.group(1)), "E1": int(mt.group(2)),
                "E2": int(mt.group(3)), "E3": int(mt.group(4))}
    stale, wrong = [], []
    for rel in ("README.md", "SKILL.md", "安装使用教程.md",
                "文档合规审查助手AI合同提示词版.md"):
        p = os.path.join(ROOT, rel)
        if not os.path.exists(p):
            continue
        t = _read_doc(p, rel)
        # 旧两档口径：只说「仅检查更新会联网」且整篇未提 E2（四档）→ 必然漏了失效巡检
        if re.search(r"仅[「\"']?检查更新[」\"']?(这一个动作)?会联网", t) and "E2" not in t:
            stale.append("%s 仍是两档旧口径（只提检查更新会联网，未提 E2 失效巡检）" % rel)
        # 出现「N 个脚本」但不等于真实数
        for m in re.finditer(r"(\d+)\s*个脚本", t):
            if int(m.group(1)) != n_py:
                wrong.append("%s 写 %s 个脚本（真实 %d）" % (rel, m.group(1), n_py))
        # 若文档声称四档（含 E2），则四档计数须与真源一致（防止手填数字漂）
        if tier and "E2" in t:
            for code, val in tier.items():
                for mm in re.finditer(r"%s[^\n]{0,20}?(\d+)\s*个" % code, t):
                    if int(mm.group(1)) != val:
                        wrong.append("%s 的 %s 档计数 %s ≠ 真源 %d"
                                     % (rel, code, mm.group(1), val))
    msgs = stale + wrong
    if msgs:
        err("联网档位与 SECURITY.md 不一致：%s" % "；".join(msgs))
    else:
        info("联网档位：README/SKILL/教程/提示词版 均与 SECURITY.md 四档一致（共 %d 脚本）" % n_py)


def _pycache_dirs():
    out = []
    for r, d, _f in os.walk(ROOT):
        if "__pycache__" in d:
            out.append(os.path.join(r, "__pycache__"))
    return out


def check_rules_mine_gate():
    """口径归纳入库闸门守卫（v3.47.3 加）：「未确认不写」必须是机械的，不是漂亮话。

    背景：v3.47.3 新增 rules-mine.py——AI 归纳口径、脚本守门，私密库写库
    必须经使用者逐条确认。这类「 consent gate 」最容易被后续改动悄悄拆掉：
    删一道判断、把默认改成自动入库、或让 preview 直接写库，都不会报错，
    但红线已经破了。守卫从两侧咬合：SKILL 侧的口径 + 脚本侧的实现判据。
    """
    sk = _read_skill(os.path.join(ROOT, "SKILL.md"))
    py = _read(os.path.join(ROOT, "scripts", "rules-mine.py"))
    if not sk or not py:
        err("口径入库守卫：SKILL.md 或 rules-mine.py 缺失——归纳建议入库链路不完整")
        return

    # ① SKILL 侧：第二十五节须存在且写明「未确认不写」铁律 + W 项入口
    if "## 二十五、口径归纳入库" not in sk:
        err("口径入库守卫：SKILL.md 缺第二十五节「口径归纳入库」——W 项无口径可依")
        return
    if "未确认不写" not in sk or "归纳 ≠ 入库" not in sk:
        err("口径入库守卫：第二十五节未写「未确认不写／归纳 ≠ 入库」铁律——"
            "使用者会被误导以为归纳即入库")
        return
    if not re.search(r"^W\. 口径归纳入库", sk, re.M):
        err("口径入库守卫：功能总菜单缺 W 项「口径归纳入库」入口")
        return

    # ② 脚本侧：六道闸门的关键判据必须还在（锚定代码，不只锚定文案）
    #   拆掉任一道——哪怕只删一个 if——这里当场报红。
    gates = [
        ("令牌必需", r"无令牌.*必须先跑 preview"),
        ("会话码校验", r"未含会话码"),
        ("同意词校验", r"无同意词"),
        ("空选校验", r"未选任何确认码"),
        ("确认码校验", r"未含所选确认码"),
        ("TOCTOU 防护", r"lib_sha|在预览后.*变更"),
        ("预览不写库", r"绝不写 private|不写 private"),
    ]
    for name, rx in gates:
        if not re.search(rx, py):
            err("口径入库守卫：rules-mine.py 的「%s」判据已消失——"
                "未确认不写的机械闸门被拆" % name)
            return

    # ③ preview 的令牌只落隔离目录，不得写进 private/（否则会被当规则加载或随包分发）
    if not re.search(r"DCR_MINED_DIR|~/.dcr-mined|\.dcr-mined", py):
        err("口径入库守卫：rules-mine.py 令牌目录未指向隔离目录——可能写进私有库或随包分发")
        return

    info("口径入库守卫：第二十五节＋W 入口齐备，rules-mine.py 六道闸门与隔离令牌目录均咬合")


def check_roster():
    """脚本名分对照表守卫：45 个脚本全覆盖、名分合法、能力脚本有引擎落点。

    为什么补这条（引擎复盘轮）：scripts/ 下长期存在「有能力、有脚本、没名分」的
    游离脚本——brief/rev-humanize/rules-mine 用户看得见效果，却不在对外引擎表里；
    盘点时又容易被误判成「漏挂的引擎」。故立 ROSTER.md 给 45 个脚本逐一正名：
    引擎实现（有引擎号）／内部设施（刻意不进橱窗）。守卫确保它不漂移：
      ① ROSTER.md 在、脚本目录的 45 个 .py 全覆盖（既不漏记、也不记不存在的）；
      ② 第一区标了引擎号的脚本，其号须在引擎表 1..20 内（不许写出 21 号幽灵引擎）；
      ③ SECURITY.md 的 E2 档位计数与脚本 net-tier 自标一致（修「E2 2 个」笔误后机械守住）。
    """
    roster = os.path.join(HERE, "ROSTER.md")
    if not os.path.exists(roster):
        err("名分守卫：scripts/ROSTER.md 缺失——45 个脚本的名分无从查证")
        return
    txt = _read(roster)

    # ① 覆盖率：scripts/ 下每个 .py 都要在 ROSTER 里出现（正名），ROSTER 提到的 .py 也要真实存在
    actual = set()
    for fn in os.listdir(HERE):
        if _is_chk_internal(fn):          # 2026-12-15 拆包：chk_* 是 check.py 内部实现，不入名分册
            continue
        if fn.endswith(".py") and not fn.startswith("_"):
            actual.add(fn)
        elif fn.endswith(".py") and fn.startswith("_"):   # _config.py 也要在册
            actual.add(fn)
    mentioned = set(re.findall(r"`([\w-]+\.py)`", txt))
    missing = sorted(actual - mentioned)
    ghost = sorted(mentioned - actual)
    if missing:
        err("名分守卫：ROSTER.md 漏记脚本 %s——新脚本必须明确名分（引擎号或内部设施）"
            % "、".join(missing))
    if ghost:
        err("名分守卫：ROSTER.md 记了不存在的脚本 %s——名分表与目录漂移" % "、".join(ghost))
    if missing or ghost:
        return

    # ② 引擎号合法性：第一区表格里标的引擎号须落在 1..20（按引擎表行数取真值）
    eng_n = 0
    sk = _read_skill(os.path.join(ROOT, "SKILL.md"))
    in_tbl = False
    for ln in sk.splitlines():
        if ln.lstrip().startswith("|") and re.search(r"\|\s*#\s*\|.*引擎.*\|", ln):
            in_tbl = True
            continue
        if in_tbl and not ln.lstrip().startswith("|"):
            in_tbl = False
        if in_tbl and re.match(r"^\|\s*\d+\s*\|", ln):
            eng_n += 1
    bad_no = []
    for ln in txt.splitlines():
        if not re.match(r"^\|\s*`[\w-]+\.py`", ln):
            continue
        cells = [c.strip() for c in ln.strip().strip("|").split("|")]
        if len(cells) < 2:
            continue
        col = cells[1]
        for num in re.findall(r"\d+", col):
            if not (1 <= int(num) <= eng_n):
                bad_no.append("%s→%s" % (cells[0], num))
    if bad_no:
        err("名分守卫：ROSTER.md 的引擎号超出 1..%d：%s——幽灵引擎号会误导维护"
            % (eng_n, "、".join(bad_no)))
        return

    # ③ E2 档位计数：SECURITY.md 的「E2 … N 个」须与脚本自标 E2 的实际个数一致
    e2_actual = 0
    for fn in actual:
        head = _read(os.path.join(HERE, fn))[:600]
        if re.search(r"net-tier:\s*E2", head):
            e2_actual += 1
    sec = _read(os.path.join(ROOT, "SECURITY.md"))
    declared = re.findall(r"E2[^。\n]{0,12}?(\d+)\s*个", sec)
    if declared and any(int(x) != e2_actual for x in declared):
        err("名分守卫：SECURITY.md 的 E2 档位声明 %s 与脚本自标实际 %d 个不一致"
            % (declared, e2_actual))
        return

    info("名分守卫：ROSTER.md 覆盖 %d 脚本、引擎号合法、E2 档位计数一致（%d 个）"
         % (len(actual), e2_actual))

