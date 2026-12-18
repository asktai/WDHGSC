#!/usr/bin/env python3
# -*- coding: utf-8 -*-
# net-tier: E3  门禁自检类：文件内出现网络关键字，但自身不发起联网
"""文档合规审查助手AI合同 · 结构校验与环境自检（Python 版，替代 check.ps1）

2026-12-15 架构重构·C：本文件已由 6.5k 行单体拆为**薄入口**。
  · 判据实现：scripts/chk_*.py 平铺（chk_shared.py + rules/review/law/draft/docs/engine/config 七域；平台规则「目录层级 ≤2」，不能建 checks/ 子目录）
  · 本文件：入口调度 main() + 报告 _report()，并把 chk_* 模块全部公共名字 re-export 到本模块
    命名空间——保持外部调用方（smoke-test.py 的 importlib 探针 m.check_xxx、m.ERRS）完全兼容。

用法：
  python check.py                 结构 + 字段 + 头标 + 去企业化 + 规则ID + 配置 + 安全项 全自检
  python check.py --sign          生成/刷新脚本完整性指纹
  python check.py --verify        仅校验脚本指纹
  python check.py --strict        指纹不一致时视为错误
  python check.py --clean         清理 __pycache__ / *.pyc 缓存残留后继续自检
  python check.py --quiet         只输出结论行

退出码：0=通过（可能有警告）；1=存在错误。
"""
import sys as _sys

# 输出编码保护：非 UTF-8 终端（Windows GBK 控制台、重定向到文件时）print 中文会抛
# UnicodeEncodeError 直接崩；统一按 UTF-8 输出，无法编码的字符替换而非崩溃。
try:
    _sys.stdout.reconfigure(encoding="utf-8", errors="replace")
    _sys.stderr.reconfigure(encoding="utf-8", errors="replace")
except Exception:
    pass
_sys.dont_write_bytecode = True   # 不在技能目录留 __pycache__
import os
import sys as _S

_HERE = os.path.dirname(os.path.abspath(__file__))
if _HERE not in _S.path:
    _S.path.insert(0, _HERE)

# ── 加载 8 个平铺模块（chk_shared + 7 域），把全部公共名字 re-export 到本模块命名空间 ──
# 2026-12-15 拆包：不能用 scripts/checks/ 子目录——平台规则「目录层级 ≤2」，三级直接拒收。
# 故按 scripts/chk_*.py 平铺（与 _config.py 同为内部设施），check.py 仍为唯一入口。
import chk_shared as _S_mod                            # noqa: E402
import chk_rules, chk_review, chk_law, chk_draft, chk_docs, chk_engine, chk_config  # noqa: E402,F401

for _m in (_S_mod, chk_rules, chk_review, chk_law, chk_draft, chk_docs, chk_engine, chk_config):
    for _n in vars(_m):
        if _n.startswith("__") or _n == "_S":
            continue
        globals().setdefault(_n, getattr(_m, _n))

# 让本模块的 ERRS/WARNS/INFOS 与 _shared 里的**同一个对象**（smoke 探针直接读 m.ERRS）
ERRS = _S_mod.ERRS
WARNS = _S_mod.WARNS
INFOS = _S_mod.INFOS


def main():
    ap = argparse.ArgumentParser(description="文档合规审查助手AI合同 · 结构与环境自检（Python 版，替代 check.ps1）")
    ap.add_argument("--sign", action="store_true", help="生成/刷新脚本完整性指纹")
    ap.add_argument("--verify", action="store_true", help="仅校验脚本指纹")
    ap.add_argument("--strict", action="store_true", help="指纹不一致时视为错误")
    ap.add_argument("--clean", action="store_true", help="清理 __pycache__ / *.pyc 后继续自检")
    ap.add_argument("--quiet", action="store_true", help="只输出结论行")
    a = ap.parse_args()

    if a.clean:
        clean()

    if a.sign:
        sign()
        _report(a.quiet)
        return 0

    if not a.verify:
        check_required_files()
        check_assets()
        check_industries()
        check_deenterprise()
        check_rule_ids()
        check_id_group_whitelist()
        check_rule_baseline()
        check_disclaimer()
        check_note_order()
        check_batch_guidance()
        check_md_fences()
        check_header_no_version()
        check_rule_metadata()
        check_smoke_count()
        check_doc_number_caliber()
        _check_doc_consistency()
        check_type_numbering()
        check_rules_mine_gate()
        check_roster()
        _check_pseudo_controls()
        _check_menu_entries()
        check_compliance_scope()
        check_gb9704_report()
        check_no_replacement_char()
        check_brief_card()
        check_interaction_mode()
        check_revision_baseline()
        check_notice_red()
        check_placeholder_blue()
        check_revision_engine()
        check_fidelity_gate_count()
        check_fidelity_gate_negatives()
        check_quick_review()
        check_quick_read()
        check_brief_summary_gate()
        check_output_format_default()
        check_clean_full()
        check_reviewer_three_asks()
        check_package_fields()
        check_naming_fields()
        check_platform_limit()
        check_sample_baseline()
        check_legal_db()
        check_legal_db_names_reachable()
        check_legal_catalog()
        check_update_notice()
        check_menu_triggers()
        check_legal_crosscheck()
        check_cite_alignment()
        check_freshness_engine()
        check_net_tiers()
        check_net_tier_consistency()
        check_security_matrix()
        check_tpl_engine()
        check_template_library()
        check_verify_engine()
        check_tier_requirement()
        check_format_matrix()
        check_html_online_guard()
        check_mindmap_single_source()
        check_ai_tells_rules()
        check_imbalance_engine()
        check_engine_implementations()
        check_reproducible_build()
        check_gitignore()
        check_skill_ext_lowercase()
        check_dual_axis()
        check_decision_rules()
        check_version_consistency()
        check_upload_conflict_guide()
        _check_questionnaire_libraries()
        check_manifest_version()
        check_update_source()
        check_config()
        check_hardcoded_paths()
        check_security()
    verify(strict=a.strict)
    return _report(a.quiet)

def _report(quiet):
    if not quiet:
        if INFOS:
            for m in INFOS:
                print("[i] " + m)
        if WARNS:
            for m in WARNS:
                print("[W] " + m)
    print("==== 校验结果 ====")
    if ERRS:
        for m in ERRS:
            print("[E] " + m)
        print("错误 %d 项，警告 %d 项 —— 未通过。" % (len(ERRS), len(WARNS)))
        return 1
    print("通过：结构 / 字段 / 头标 / 去企业化 / 规则ID / 免责声明 / 长文档分批 / 规则元数据 / 样例基线 / 版本一致性 / 出包字段 / 平台上限 / 配置 / 安全项 无错误（警告 %d 项，提示 %d 项）。"
          % (len(WARNS), len(INFOS)))
    return 0


if __name__ == "__main__":
    _S.exit(main())
