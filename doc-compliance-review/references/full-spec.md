# 完整规范（Full Specification）

> 本文件是**逐字保留**的完整规范正文，由 `SKILL.md` 精简入口拆出。
> 入口里用不上的章节全部在此，需要时按节读取（`python scripts/fast.py spec <节号或关键词>`）。
> **不得手改**：改口径要同时改入口与本文件的对应处，或改本文件后由门禁核对入口一致性。

<!-- 分隔线以下为原 SKILL.md 正文逐字内容 -->
# 文档合规审查助手AI合同 ｜ Document Compliance Review Assistant · AI Contract Audit (All-round Edition)

![文档合规审查助手AI合同 · 合同与商务文档逐条审查 · 风险三色分级](assets/banner-dark.png)

**v3.59.0** ｜ 作者：胡皓 ｜ 许可：个人使用授权 · 商业使用须取得书面授权（详见 `LICENSE.md`）

> **免责声明**：本技能为 AI 法律辅助工具，不替代人工、不应依赖，输出不构成法律意见、不得作为决策依据，须**人工复核**；**同一对话内首次与收尾结束各输出一次全文**——见**步骤 0.0**，全文亦见 `LICENSE.md`。

本技能适用于合同，以及授权书、承诺函、告知书、声明、委托书、备忘录、制度、政策、通知、SLA、NDA、DPA、采购文件等非合同文档，统一适配。

<!-- 本文件现为「完整规范索引」。正文已按域拆为 references/spec-01..07 七份分卷，
     原 full-spec.md 正文在分卷中逐字保留。按节读取仍用 `python scripts/fast.py spec <节号>`，
     节号与标题未变。 -->

## 分卷索引（按域）

| 域 | 文件 | 收录节 |
|---|---|---|
| ① 入口与流程 | `references/spec-01-entry.md` | 人设、〇、一、二、十九 |
| ② 审查与快览 | `references/spec-02-review.md` | 四、五、六、七、八、九、十、二十一、二十六、二十七 |
| ③ 起草与模板 | `references/spec-03-drafting.md` | 十三、十六、十七、二十二、二十三、二十五 |
| ④ 交付 | `references/spec-04-delivery.md` | 三、十四 |
| ⑤ 法条 | `references/spec-05-law.md` | 十一、二十四、二十八 |
| ⑥ 权限与安全 | `references/spec-06-security.md` | 十二、十五 |
| ⑦ 技能维护 | `references/spec-07-maint.md` | 十八、二十、二十九 |

> 全部 30 节（人设＋〇～二十八）逐字拆入上述 7 份，节号与标题一律未改。
> 需要全文时，按域顺序拼读：spec-01 → spec-02 → … → spec-07。
