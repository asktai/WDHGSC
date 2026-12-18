"""
文档合规审查助手AI合同 · 结构校验与环境自检（Python 版）
==================================================================
替代原 `check.ps1`：**纯 Python 实现，无需 PowerShell、不绕过任何执行策略**，
跨平台（Windows / macOS / Linux）一致运行，消除「依赖执行策略绕过参数运行脚本」带来的绕过面。

用法：
  python check.py                    结构 + 字段 + 头标 + 去企业化 + 规则ID + 配置 + 安全项 自检
  python check.py --sign             生成/刷新脚本完整性指纹（scripts/.integrity.json）
  python check.py --verify           仅校验脚本指纹是否与记录一致（防篡改）
  python check.py --strict           指纹不一致时视为错误（默认仅告警）
  python check.py --clean            清理 __pycache__ / *.pyc（缓存残留）
  python check.py --quiet            只输出结论行

退出码：0=通过（可能有告警）；1=存在错误。
"""
import sys as _sys
try:
    _sys.stdout.reconfigure(encoding="utf-8", errors="replace")
    _sys.stderr.reconfigure(encoding="utf-8", errors="replace")
except Exception:
    pass
_sys.dont_write_bytecode = True   # 不在技能目录留下 __pycache__（避免缓存残留）
import os
import re
import json
import glob
import subprocess
import sys
import hashlib
import argparse
import inspect
from collections import Counter
HERE = os.path.dirname(os.path.abspath(__file__))   # scripts/（2026-12-15 拆包：chk_* 平铺在 scripts/ 顶层，与 _config.py 同级）
ROOT = os.path.dirname(HERE)
INTEGRITY = os.path.join(HERE, ".integrity.json")
_sys.path.insert(0, HERE)
try:
    import desensitize as _ds
except Exception:
    _ds = None
ERRS = []
WARNS = []
INFOS = []
def err(m):
    ERRS.append(m)
def warn(m):
    WARNS.append(m)
def info(m):
    INFOS.append(m)
REQUIRED_FILES = [
    "SKILL.md",
    "README.md",
    "安装使用教程.md",
    "LICENSE.md",
    "VERSION.md",
    os.path.join("scripts", "TONE.md"),   # 感谢语参考：藏于脚本目录，不入使用者的视线
    "文档合规审查助手AI合同提示词版.md",
    os.path.join("core", "01-general-risk-rules.md"),
    # 按需加载的三份专项口径（SKILL.md 只留索引段指向它们，缺哪一个都是断链）
    "permissions-and-libraries.md", "drafting-guide.md", "template-guide.md",
]
INDUSTRY_KEYS = ["industry", "slug", "display_name", "common_roles", "inherits", "core_version"]
CORE_ID_GROUPS = "PVLGICDHEQWMNKJSTFXBA"
CORE_ID_RE = re.compile(r"\|\s*([%s]\d+)\s*\|" % CORE_ID_GROUPS)
ASSET_REF_RE = re.compile(r"!\[[^\]]*\]\((?:\./)?(assets/[^)\s\"']+)\)")
NET_TIER_RE = re.compile(r"^#[ \t]*net-tier:[ \t]*(E[0-3])\b", re.M)
NET_IMPORT_RE = re.compile(
    r"^[ \t]*(?:import|from)[ \t]+(?:urllib|requests|socket|http\.client|aiohttp|httpx"
    r"|smtplib|ftplib|xmlrpc)\b", re.M)
NET_CALL_RE = re.compile(
    r"urlopen\(|requests\.(?:get|post|put)\(|socket\.(?:socket|create_connection)\("
    r"|(?:PARSE|_PARSE|parse)\.fetch\(", re.M)
TIER_MEANING = {
    "E0": "接触文档内容 → 绝对离线（零网络库）",
    "E1": "在线只读公开信息 → 须可关、离线静默降级",
    "E2": "不联网就用不成 → 须显式调用、离线明示降级",
    "E3": "门禁自检类 → 自身不发起联网",
}
def _net_tiers():
    """读全部脚本的档位自标 → {文件名: 档位}（缺失为 None）。

    **这里必须扫全目录，不能用 `_script_files()`**——后者为算指纹而把 `check.py` 自身排除在外，
    结果守门人自己成了唯一没定档的脚本（v3.23.2 首次跑门禁即被本函数当场抓出）。
    **检查器最容易被自己漏掉**，故凡"全量清点"类检查，一律直接列举目录，不复用带豁免的辅助函数。
    """
    out = {}
    for p in sorted(glob.glob(os.path.join(HERE, "*.py"))):
        if _is_chk_internal(p):
            continue
        m = NET_TIER_RE.search(_read(p))
        out[os.path.basename(p)] = m.group(1) if m else None
    return out
SHELL_TRUE_RE = re.compile(r"subprocess\.[A-Za-z_]+\([^)]*shell\s*=\s*True")
EXEC_BYPASS_RE = re.compile(r"ExecutionPolicy\s+(Bypass|Unrestricted|RemoteSigned|AllSigned)", re.I)
def _sec_doc_no_net():
    """数据层：文档不出网——接触文档的 E0 档零网络库（与 26.5.2 同一判据，不另写一套）"""
    tiers = _net_tiers()
    l0 = [n for n, v in tiers.items() if v == "E0"]
    bad = [n for n in l0 if NET_IMPORT_RE.search(_read(os.path.join(HERE, n)))]
    return (not bad,
            "E0 档 %d 个脚本零网络库" % len(l0) if not bad else "越界 %s" % ", ".join(bad))
def _sec_map_isolated():
    """数据层：映射表落**本机隔离目录**，且不落在技能目录里（否则会被整目录打包带走）"""
    t = _read(os.path.join(HERE, "desensitize.py"))
    m = re.search(r"^MAP_DIR\s*=.*$", t, re.M)
    if not m:
        return (False, "desensitize.py 里找不到 MAP_DIR 常量（隔离目录的实现被删）")
    expr = m.group(0)
    ok = ("expanduser" in expr) and ("HERE" not in expr)
    return (ok, "默认落本机隔离目录 %s" % expr.strip() if ok
            else "MAP_DIR 未走 expanduser 或落在技能目录内：%s" % expr.strip())
def _sec_private_not_packed():
    """数据层：私有库口径默认不打进发布包（样板除外，v3.47.10）"""
    t = _read(os.path.join(HERE, "pack.py"))
    ok = bool(re.search(r"def build\([^)]*include_private\s*=\s*False", t))
    # 反向：只"默认 False"不够。若有人把 private/ 整目录排除回去，样板就不随包，
    # SKILL 与 README 的「模板见 private/_template-…」立刻变成空承诺（且不会报错）。
    ok2 = ("PRIVATE_KEEP_PREFIX" in t) and ("private_templates_only" in t)
    if not ok:
        return (False, "build() 的默认参数变了——私有库可能被默认打包")
    if not ok2:
        return (False, "pack.py 丢了 _template- 白名单（PRIVATE_KEEP_PREFIX／private_templates_only）"
                       "——样板将不随包，而 SKILL 与 README 仍指向它")
    return (True, "pack.py：内控口径默认排除，_template-* 样板随包")
def _sec_online_off():
    """数据层：查更新默认不发请求（可联网 ≠ 会自动联网）"""
    try:
        u = (json.loads(_read(os.path.join(HERE, "config.json"))).get("update") or {})
    except Exception as e:
        return (False, "config.json 读不出来：%r" % (e,))
    ok = u.get("check_online_by_default") is False
    return (ok, "出厂 check_online_by_default=false" if ok
            else "实为 %r——默认会自己发请求" % u.get("check_online_by_default"))
def _sec_original_intact():
    """产物层：原件不改——行为判据落在冒烟（跑完比 sha256），本表只验落点还在位"""
    t = _read(os.path.join(HERE, "smoke-test.py"))
    ok = ("处理前后源文档 sha256 不变" in t) and ("hashlib.sha256" in t)
    return (ok, "冒烟行为判据在位（跑完比一次 sha256）"
            if ok else "冒烟里的原件判据被删或改名——「不改原件」退回成一句无人验的话")
def _sec_output_isolated():
    """产物层：交付物按文档名分目录（多客户不平铺混放）"""
    try:
        o = (json.loads(_read(os.path.join(HERE, "config.json"))).get("output") or {})
    except Exception as e:
        return (False, "config.json 读不出来：%r" % (e,))
    ok = o.get("per_source_subdir") is True
    return (ok, "出厂 per_source_subdir=true" if ok
            else "实为 %r——多客户文档会平铺混放" % o.get("per_source_subdir"))
def _sec_no_shell():
    """代码层：调用本机工具无 shell 拼接（注入面）。

    判据**必须正则到 `subprocess.…(…shell=True` 这一整段**，不能只搜 `shell=True` 子串：
    检查器自己就要写这个字符串来搜别人，子串判据会让 `check.py` 自指命中
    （与 26.5.3 的"行首正则"同一教训：判据要落到**调用形态**，不是关键字）。
    """
    bad = [os.path.basename(p) for p in glob.glob(os.path.join(HERE, "*.py"))
           if not _is_chk_internal(p) and SHELL_TRUE_RE.search(_read(p))]
    return (not bad, "全部脚本零 shell=True 调用" if not bad else "存在注入面 %s" % ", ".join(bad))
def _sec_no_auto_install():
    """代码层：不代装依赖——只给命令，不替使用者执行"""
    t = _read(os.path.join(HERE, "detect-tools.py"))
    ok = ("subprocess" not in t) and ("os.system" not in t)
    return (ok, "detect-tools.py 只打印命令、无执行调用"
            if ok else "detect-tools.py 出现了执行调用——「不代装」被打破")
def _sec_mask_defaults():
    """数据层：脱敏口径默认值——对外出域须 10 类全脱，且纯本地链路必须取这个口径。

    为什么要单列：`ALL_TYPES`（10 类）与 `REVIEW_TYPES`（6 类）是两个常量，
    而"涉密走纯本地链路"这条承诺全靠 `local-only.py` 的默认值取前者撑着。
    有人把它改成后者，**涉密文档就只脱 6 类就出去了，而门禁此前全绿**
    （本条是 v3.23.4 复盘「登记表守不住完备性」时补的，此前漏登记）。
    """
    d = _read(os.path.join(HERE, "desensitize.py"))
    m = re.search(r"^ALL_TYPES\s*=\s*\((.*?)\)\s*(?:#.*)?$", d, re.M | re.S)
    if not m:
        return (False, "desensitize.py 里找不到 ALL_TYPES（对外出域口径的实现被删）")
    n = len([x for x in m.group(1).replace("\n", "").split(",") if x.strip()])
    if n != 10:
        return (False, "ALL_TYPES 实为 %d 类——对外出域口径被改少（应为 10 类全脱）" % n)
    lo = _read(os.path.join(HERE, "local-only.py"))
    if "_d.ALL_TYPES" not in lo:
        return (False, "local-only.py 的默认口径不再取 desensitize.ALL_TYPES——"
                       "纯本地链路可能偷偷降成审查用的 6 类")
    return (True, "对外出域 10 类全脱，纯本地链路默认取该口径")
def _sec_no_exec_bypass():
    """代码层：无执行策略绕过——不得要求使用者以绕过 PowerShell 执行策略的方式运行。

    判据同 27.3.2：只认**策略值跟在 ExecutionPolicy 之后**这一形态，
    不搜裸关键字（检查器自己要写这些词来扫别人，裸搜必自指命中）。
    """
    bad = [os.path.basename(p) for p in glob.glob(os.path.join(HERE, "*.py"))
           if not _is_chk_internal(p) and EXEC_BYPASS_RE.search(_read(p))]
    bad += [os.path.basename(p) for p in glob.glob(os.path.join(ROOT, "*.ps1")) + glob.glob(os.path.join(ROOT, "*.bat"))
            if EXEC_BYPASS_RE.search(_read(p))]
    return (not bad, "无执行策略绕过参数" if not bad else "存在绕过面 %s" % ", ".join(sorted(set(bad))))
def _sec_fingerprint():
    """代码层：脚本防篡改——指纹基线须覆盖全部脚本，缺一个即等于该脚本无人看管"""
    p = os.path.join(HERE, ".integrity.json")
    if not os.path.exists(p):
        return (False, "缺 .integrity.json（指纹基线）")
    try:
        d = json.loads(_read(p))
    except Exception as e:
        return (False, ".integrity.json 解析失败：%r" % (e,))
    signed = set((d.get("sha256") or {}).keys())   # 实测结构：{note, root, count, sha256{文件名: 指纹}}
    have = {os.path.basename(f) for f in glob.glob(os.path.join(HERE, "*.py"))
            if not _is_chk_internal(f)}
    miss = sorted(have - signed - {"check.py"})   # check.py 自己不算自己的指纹
    return (not miss, "指纹基线覆盖 %d 个脚本" % len(signed) if not miss
            else "未纳入指纹 %s" % ", ".join(miss))
SEC_MATRIX = (
    ("M1", "文档不出网（接触文档的脚本零出网路径）", "数据层",
     ("数据出域", "E0"), _sec_doc_no_net, None, "机械"),
    ("M2", "映射表隔离（默认落本机隔离目录）", "数据层",
     ("映射表", "隔离目录"), _sec_map_isolated, None, "机械"),
    ("M3", "私有库默认不打进发布包", "数据层",
     ("private/", "排除"), _sec_private_not_packed, None, "机械"),
    ("M4", "查更新默认不发请求（可联网 ≠ 会自动联网）", "数据层",
     ("查更新", "默认关"), _sec_online_off, None, "机械"),
    ("M5", "原件不改（产物一律新建）", "产物层",
     ("不改动原始文件", "原件只读"), _sec_original_intact, None, "行为"),
    ("M6", "输出隔离（按文档名分目录，多客户不混放）", "产物层",
     ("输出隔离", "限权"), _sec_output_isolated, None, "机械"),
    ("M7", "私有库默认空（不参与审查）", "数据层",
     ("私有库默认空", "空库"), None, ("_private_rule_rows", r"PR-\\d\+\|\[A-Za-z\]"), "弱"),
    ("M8", "不留缓存（脚本禁止生成 __pycache__）", "代码层",
     ("无缓存留痕", "__pycache__"), None, ("_check_no_bytecode", "dont_write_bytecode"), "弱"),
    ("M9", "脚本防篡改（指纹基线覆盖全部脚本）", "代码层",
     ("脚本防篡改", "--verify"), _sec_fingerprint, None, "机械"),
    ("M10", "无 shell 注入面（本机工具按参数列表调用）", "代码层",
     ("参数列表", "shell"), _sec_no_shell, None, "机械"),
    ("M11", "不代装依赖（只给命令，不替人执行）", "代码层",
     ("不代装依赖", "安装命令"), _sec_no_auto_install, None, "机械"),
    ("M12", "企业词表外置（脚本内不含任何企业名）", "代码层",
     ("企业词表外置", "deidentify-words"), None, ("check_deenterprise", "deidentify-words"), "弱"),
    ("M13", "脱敏口径默认值（对外出域 10 类全脱，纯本地链路取该口径）", "数据层",
     ("10 类全脱", "对外出域"), _sec_mask_defaults, None, "机械"),
    ("M14", "无执行策略绕过（纯 Python 校验，不要求绕过 PowerShell）", "代码层",
     ("无执行策略绕过", "PowerShell"), _sec_no_exec_bypass, None, "机械"),
)
# 2026-12-15 拆包：scripts/chk_*.py 是 check.py 的内部实现分卷（同一门禁本体），
# 不是独立"脚本"——凡清点脚本目录（net-tier 定档 / 字节码 / 脚本数 / ROSTER 名分 /
# 扩展名守卫）的地方统一跳过它们，口径与拆包前一致。
def _is_chk_internal(name):
    b = os.path.basename(name)
    return b.startswith("chk_") and b.endswith(".py")


def _script_files():
    out = []
    for p in _walk(HERE, exts=(".py", ".ps1")):
        b = os.path.basename(p)
        if b == "check.py":
            continue
        # 2026-12-15 拆包：chk_*.py 是 check.py 的实现分卷（同一守卫本体），
        # 不是独立脚本——不进指纹、不进字节码清点、不进脚本计数。
        if _is_chk_internal(p):
            continue
        out.append(p)
    return sorted(out)
def _sha(p):
    h = hashlib.sha256()
    with open(p, "rb") as f:
        h.update(f.read())
    return h.hexdigest()
def sign():
    files = {os.path.relpath(p, HERE).replace("\\", "/"): _sha(p) for p in _script_files()}
    payload = {"note": "脚本完整性指纹；校验用 python check.py --verify，刷新用 --sign",
               "root": "scripts", "count": len(files), "sha256": files}
    with open(INTEGRITY, "w", encoding="utf-8") as f:
        json.dump(payload, f, ensure_ascii=False, indent=2)
    info("已写入指纹文件: %s（%d 个脚本）" % (INTEGRITY, len(files)))
def verify(strict=False):
    if not os.path.exists(INTEGRITY):
        warn("未发现指纹文件，跳过校验（可先运行 python check.py --sign 建立基线）")
        return
    try:
        rec = json.loads(_read(INTEGRITY)).get("sha256") or {}
    except Exception as e:
        err("指纹文件解析失败: %s" % e)
        return
    cur = {os.path.relpath(p, HERE).replace("\\", "/"): _sha(p) for p in _script_files()}
    changed = [k for k in rec if k in cur and cur[k] != rec[k]]
    missing = [k for k in rec if k not in cur]
    added = [k for k in cur if k not in rec]
    if changed:
        (err if strict else warn)("脚本已被修改，指纹不一致: %s" % ", ".join(changed))
    if missing:
        warn("指纹记录中的脚本已缺失: %s" % ", ".join(missing))
    if added:
        warn("新增脚本未纳入指纹（建议 --sign 刷新）: %s" % ", ".join(added))
    if not (changed or missing or added):
        info("脚本完整性: %d 个脚本指纹一致" % len(rec))
DISC_VERBATIM = ("本技能为 AI 法律辅助工具，不替代人工、不应依赖；个人限学习、研究、交流、体验等非商业自用，商业使用须作者书面授权"
                 "；输出不构成法律意见、不得作为决策依据，须人工复核；"
                 "条文检索与要件呈现仅为法律信息，不预测结果、不判断个案成立；"
                 "风险自负，使用即视为接受，作者不担责，否则勿用。")
DISC_KEYS = ["不替代人工", "不应依赖", "商业使用须作者书面授权",
             "不构成法律意见", "须人工复核", "作者不担责",
             "不预测结果", "不判断个案成立"]
DISC_FULL_DOCS = ["SKILL.md", "LICENSE.md", "安装使用教程.md", "文档合规审查助手AI合同提示词版.md"]
DISC_KEY_DOCS = ["README.md", "scripts/make-docx.py", "SECURITY.md", "core/01-general-risk-rules.md"]
NOTE_ORDER = ["【评级】", "【风险描述】", "【修改建议】", "【法律依据】"]
BATCH_DOCS = ["SKILL.md", "文档合规审查助手AI合同提示词版.md"]
BATCH_KEYS = ["共 N 批", "按条款分批", "一次性"]
def _doc_lines(rel):
    if rel == "references/full-spec.md":
        # 2026-12-15 架构重构·先B：完整规范已按域拆成七份分卷，
        # 这里统一返回「拼回的全文行」，数字守卫的扫描面与拆分前一致。
        return _read_full_spec().splitlines()
    p = os.path.join(ROOT, rel)
    return _read(p).splitlines() if os.path.exists(p) else []
_DECISION_MOD = None
def _decision_module():
    """加载 `scripts/decision.py`（判定器）。**判据只有那一份**，本文件不再抄第二份。

    为什么不再留一份实现（2026-12-03）：判据一旦在两处各写一遍，改一处忘另一处，
    守卫就会用旧判据去审新报告——「守卫通过」反而变成最危险的假绿。
    """
    global _DECISION_MOD
    if _DECISION_MOD is None:
        import importlib.util
        p = os.path.join(HERE, "decision.py")
        spec = importlib.util.spec_from_file_location("_dcr_decision", p)
        m = importlib.util.module_from_spec(spec)
        spec.loader.exec_module(m)
        _DECISION_MOD = m
    return _DECISION_MOD
DECISION_RULES = os.path.join(ROOT, "core", "04-decision-rules.json")
DECISION_CASES = os.path.join(ROOT, "core", "_decision-cases.json")
DECISION_BASE = os.path.join(ROOT, "core", "_decision-baseline.json")
DECISION_SCRIPTS = os.path.join(HERE, "decision.py")
PROFILE_TPL = os.path.join(ROOT, "private", "_template-decision-profile.md")
PROFILE_LIVE = os.path.join(ROOT, "private", "decision-profile.md")
PROFILE_FORBIDDEN_FIELDS = ("风险档", "风险等级", "评级", "risk")
def _utf8_env():
    """给被 spawn 的子进程一份**强制 UTF-8** 的环境（编码链的第二道保险）。

    v3.26.2 千问办公实测：装好的副本跑 check.py 报两条 [E]——
    「条号对位自检输出无法解析（脚本可能崩了）」与「巡检自检缺少关键判据项，判据被删或改名」。
    两条**都是误诊**：真实原因是子脚本没自钉 stdout 编码，中文 Windows 控制台下按 GBK 写出，
    父侧按 UTF-8 解读出 U+FFFD 乱码 → 三条判据一条都匹配不上 → 被说成「判据被删」。
    **把编码噪声报成了红线失效，比不做检查更坏**：人按提示去查判据，越查越远。

    第一道是子脚本自身 `stdout.reconfigure(encoding="utf-8")`（28 个脚本全覆盖）；
    这里再做第二道，从环境上掐掉「子进程按非 UTF-8 写出」的可能——万一以后新加脚本漏钉。
    """
    env = dict(os.environ)
    env["PYTHONIOENCODING"] = "utf-8"
    env["PYTHONUTF8"] = "1"
    return env
def _read(p):
    if not os.path.exists(p):
        # 文件不在就按空内容处理：调用方一律是「有内容才校验」，空串自然跳过。
        # 分发包按设计不带 VERSION.md（沿革不随包），这里不能因此抛 FileNotFoundError
        # ——否则「装完即红」会从 history 换到这个路径上再来一次。
        return ""
    for enc in ("utf-8-sig", "utf-8", "gbk"):
        try:
            with open(p, encoding=enc) as f:
                return f.read()
        except (UnicodeDecodeError, LookupError):
            continue
    with open(p, encoding="utf-8", errors="ignore") as f:
        return f.read()
def _read_full_spec(ref_dir=None):
    """读完整规范全文：优先拼回 references/spec-01..07 七份分卷（2026-12-15 架构重构·先B）。

    分卷不存在时退回旧单文件 references/full-spec.md，保证对旧形态仍成立。
    """
    if ref_dir is None:
        ref_dir = os.path.join(ROOT, "references")
    parts = []
    try:
        names = sorted(f for f in os.listdir(ref_dir)
                       if f.endswith(".md") and f.startswith("spec-0"))
    except OSError:
        names = []
    if names:
        for f in names:
            t = _read(os.path.join(ref_dir, f))
            k = t.find("\n## ")
            parts.append(t[k + 1:] if k >= 0 else t)
        return "\n".join(parts)
    return _read(os.path.join(ref_dir, "full-spec.md"))
def _read_skill(path):
    """读 SKILL.md，但**按「入口 + 完整规范」合并体**返回。

    为什么（2026-12-04 提速改造立）
    ----------------------------------------------------------------------------
    SKILL.md 已从 269 KB 的单体拆成「精简入口 + references/full-spec.md」。
    技能端只读入口（省 token），完整规范留在 references 里按节取用。

    但**门禁不能因此少守**。全部 190 处 SKILL 断言锁的是完整规范的正文原话
    （如「模式 1 · 逐条询问（默认）」「题号 k ＝ Qn+k」「步骤 0.4 法规库更新提醒」），
    这些原话随正文一起搬进了 full-spec.md。入口里当然不重复它们——
    重复一份就等于没拆（入口又会变胖），且两处失同步反而更糟。

    故这里把两者**合并成一份**再交给断言：
      · 断言看到的内容与拆分前**逐字相同**（full-spec.md 是正文的逐字副本）；
      · 190 处守卫**一条不改、一条不删**，判定结果与拆分前完全一致；
      · 入口自己引入的新增口径（若有）也一并参与断言，不会漏检。

    合并顺序刻意是「入口在前、完整规范在后」：入口是使用者与模型的主路径，
    排在前面时 `src.find(...)` 取到的是入口侧的位置；而正文逐字未改，
    完整规范里的位置与拆分前完全一致，**区间类断言（1.0.3～1.0.4 的 find 切片）
    在两段中都取到等价区间**。

    若 references/full-spec.md 不存在（未拆分的旧形态），退化为只读 SKILL.md，
    保证本函数对两种形态都成立。
    """
    entry = _read(path)
    spec = _read_full_spec(os.path.join(os.path.dirname(path), "references"))
    if not spec:
        return entry
    return entry + "\n\n" + spec
def _read_doc(p, rel=None):
    """读文档；**若该文档是 SKILL.md，则读「入口 + 完整规范」合并体**。

    为什么要单独一层：门禁里大量断言是「扫一批文档找某个口径句」，
    其中 SKILL.md 的正文已搬进 references/full-spec.md。
    若这些断言只读入口，那些口径句会「查无此文」→ 误报删除；
    若只读完整规范，入口新增的口径又漏检。故按文档身份分流：
      · SKILL.md → 合并体（入口在前、完整规范在后）
      · 其它文档 → 原样读
    """
    if rel and os.path.basename(rel) == "SKILL.md":
        return _read_skill(p)
    if not rel and os.path.basename(p) == "SKILL.md":
        return _read_skill(p)
    return _read(p)
def _walk(base, exts):
    for r, d, fs in os.walk(base):
        d[:] = [x for x in d if x != "__pycache__"]
        for x in fs:
            if x.lower().endswith(exts):
                yield os.path.join(r, x)


# 2026-12-15 拆包：checks/ 是 check.py 的实现细节（不是独立脚本），不进脚本清点。
# 下列包装函数让依赖"扫描 scripts 里全部脚本"的判据把 checks/ 排除掉。
def _script_py_files():
    """scripts/ 顶层脚本（不含子目录 checks/）——供脚本数/字节码等判据用。"""
    out = []
    for p in sorted(glob.glob(os.path.join(HERE, "*.py"))):
        out.append(p)
    return out
