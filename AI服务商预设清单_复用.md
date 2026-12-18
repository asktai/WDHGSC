# AI 服务商预设清单（OpenAI 兼容 · 可复用）

> 用途：任何需要「BYOK（用户自带 key）接入大模型」的技能／网页，直接抄本表的地址与默认模型，不必逐家重新联网核实。  
> 核验时间：2026-12（三次核验，13 家 → 22 家 → 34 家）。地址均为各家官方 OpenAI 兼容端点；默认模型只作省事用，商用／免费型号会轮换，连不上时按各家控制台实际型号改输入框。  
> 来源：`dev/AI服务商预设清单_复用.md`（本文件，34 家）。**已同步**：`dev/contract-checkup/ai.js` 的 `PRESETS` 已并入全部 34 家（2026-12-14），审查页与「写合同」页共用这一份数组；单测 `test-ai.js` / `test-ai-ui.js` 已按 34 家重跑通过（208 + 82 项）。  
> 免费额度为公开信息（2026-12），随时调整，仅作选型参考。

## 一、预设数据表（34 家）

| id            | 名称               | base（OpenAI 兼容端点）                                          | 默认模型                         | 免费额度（参考）                      | 备注                                                                                                                                                         |
| ------------- | ---------------- | ---------------------------------------------------------- | ---------------------------- | ----------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `custom`      | 自定义接口            | （空，用户手填）                                                   | （空）                          | —                             | 排在最前；选它时清空地址与模型                                                                                                                                            |
| `qwen`        | 通义千问             | `https://dashscope.aliyuncs.com/compatible-mode/v1`        | `qwen3.7-plus`               | 每模型 100 万 token／90 天          | 阿里云兼容模式，千问系列最全                                                                                                                                             |
| `deepseek`    | DeepSeek         | `https://api.deepseek.com/v1`                              | `deepseek-flash`             | 注册送 500 万 token，免绑卡           | 官方亦写 `https://api.deepseek.com`，两种均可用；老型号 `deepseek-chat` 已排期下线                                                                                            |
| `groq`        | Groq             | `https://api.groq.com/openai/v1`                           | `openai/gpt-oss-120b`        | 有免费额度，型号轮换                    | 老牌 `llama-3.3-70b-versatile` 已转 Contact Sales，不作默认                                                                                                         |
| `minimax`     | MiniMax          | `https://api.minimax.cn/v1`                                | `MiniMax-M3`                 | Token Plan 可选                 | 国内站；国际站 `https://api.minimax.io/v1` 的 key 不通用（旧写的 `minimaxi.com` 有误）；M2.7 已下线                                                                              |
| `kimi`        | Moonshot Kimi    | `https://api.moonshot.cn/v1`                               | `kimi-k3`                    | 少量试用                          | 长文本强项；`moonshot-v1-8k` 已过时                                                                                                                                 |
| `ollama`      | Ollama（本机）       | `http://127.0.0.1:11434/v1`                                | `qwen2.5:7b`                 | 本机免费                          | 本机地址，免 key                                                                                                                                                 |
| `openai`      | OpenAI（ChatGPT）  | `https://api.openai.com/v1`                                | `gpt-5-nano`                 | 无                             | 官方，地址稳定；ChatGPT 是产品名，API 走 OpenAI 平台；网页/App 会员与 API 分别计费，需 `sk-` 开头的 API key                                                                               |
| `openrouter`  | OpenRouter       | `https://openrouter.ai/api/v1`                             | `openai/gpt-5-nano`          | 有免费档                          | 聚合，型号名带厂商前缀                                                                                                                                                |
| `siliconflow` | SiliconFlow      | `https://api.siliconflow.cn/v1`                            | `Qwen/Qwen3-8B`              | 多个开源模型免费                      | 免费型号轮换，不把当天在榜的写死为默认；官方承诺未授权不持久化交互数据                                                                                                                        |
| `ark`         | 火山方舟             | `https://ark.cn-beijing.volces.com/api/v3`                 | `doubao-seed-2-1-pro-260915` | 因模型而异                         | 生产应改用自己控制台开的接入点 `ep-xxx`                                                                                                                                   |
| `zhipu`       | 智谱 GLM           | `https://open.bigmodel.cn/api/paas/v4`                     | `glm-5.3-flash`              | GLM-Flash 系列部分平台免费            | `glm-4-flash` 已过时                                                                                                                                          |
| `lmstudio`    | LM Studio（本机）    | `http://127.0.0.1:1234/v1`                                 | （空）                          | 本机免费                          | 本机地址，免 key                                                                                                                                                 |
| `qianfan`     | 百度千帆             | `https://qianfan.baidubce.com/v2`                          | `ERNIE-5.0`                  | 有免费额度                         | 新版 key 以 `bce-v3/ALTAK-` 开头，迁移易踩鉴权坑                                                                                                                        |
| `tokenhub`    | 腾讯云 TokenHub     | `https://tokenhub.tencentmaas.com/v1`                      | `hy4-flash`                  | 有免费额度                         | 混元系列＋托管第三方                                                                                                                                                 |
| `stepfun`     | 阶跃星辰             | `https://api.stepfun.com/v1`                               | `step-5`                     | 有免费额度                         | `step-5-preview` 亦可用；多模态（扫描件识别）                                                                                                                            |
| `baichuan`    | 百川智能             | `https://api.baichuan-ai.com/v1`                           | `Baichuan4-Turbo`            | 少量试用                          | 医疗／金融垂直积累                                                                                                                                                  |
| `spark`       | 讯飞星火             | `https://spark-api-open.xf-yun.com/v1`                     | `spark-x2`                   | 有免费额度                         | **三个端点**：`/v1`、`/x2`、`/agent/v1` 能力与计费不同，别只换路径                                                                                                             |
| `mimo`        | 小米 MiMo          | `https://api.xiaomimimo.com/v1`                            | `mimo-v2.6-flash`            | 新入局，额度待核                      | 1M 上下文；型号变动快，以控制台为准                                                                                                                                        |
| `q360`        | 360 智脑           | `https://api.360.cn/v1`                                    | `360zhinao-turbo`            | 待核                            | 端点与型号以 360 官方平台文档为准（本表为通用写法，接入前需核）                                                                                                                         |
| `gemini`      | Google Gemini    | `https://generativelanguage.googleapis.com/v1beta/openai/` | `gemini-3.8-flash`           | 有免费档                          | 1M 上下文＋PDF 视觉；**开 JSON schema 时 temperature 必须为 1**                                                                                                        |
| `xai`         | xAI Grok         | `https://api.x.ai/v1`                                      | `grok-4.7`                   | 无                             | 一般作备用                                                                                                                                                      |
| `claude`      | Anthropic Claude | `https://api.anthropic.com/v1`                             | `claude-sonnet-5-5`          | 无                             | 官方 OpenAI 兼容层：system/developer 消息会被合并到顶层、不支持音频／文件输入、function calling 的 `strict` 被忽略；个人／服务 key 若限定组织需带 `anthropic-workspace-id` 头。Opus 旗舰 `claude-opus-5-5` |
| `mistral`     | Mistral AI       | `https://api.mistral.ai/v1`                                | `mistral-small-latest`       | 免费实验档约 10 亿 token／月，需手机验证、免绑卡 | 法国厂商，欧盟数据驻留；旗舰 `mistral-large-latest`；免费档数据默认可能用于改进，需在后台关掉                                                                                                 |
| `cohere`     | Cohere                | `https://api.cohere.ai/compatibility/v1`                           | `command-a-plus`                                  | 试用 key 1000 次／月（非商用）            | **OpenAI 兼容端点是 `/compatibility/v1`**，不是 `/v2` 也不是 `/v1`；型号以控制台为准                                                                            |
| `perplexity` | Perplexity            | `https://api.perplexity.ai`                                        | `sonar`                                           | 无免费档                            | 地址**不带** `/v1`，别手贱补；联网搜索强项；`sonar-reasoning-pro` 亦可用                                                                                        |
| `together`   | Together AI           | `https://api.together.ai/v1`                                       | `MiniMaxAI/MiniMax-M3.1-Flash`                    | 无免费试用，需最低充值 $5                  | **官方文档现用 `.ai`**（`api.together.ai/v1`）；第三方站仍常见旧写法 `api.together.xyz/v1`，可能仍通，但要按官方来。型号两段式 `厂商/型号`；另有美国区端点 `us-api.together.ai/v1`（1.25× 计费） |
| `fireworks`  | Fireworks AI          | `https://api.fireworks.ai/inference/v1`                            | `accounts/fireworks/models/llama-v4-70b-instruct` | 小额试用额度                          | 地址比别家多一段 `inference`，抄漏就 404（不是鉴权错误）；型号三段式 `accounts/fireworks/models/xxx`                                                                  |
| `deepinfra`  | DeepInfra             | `https://api.deepinfra.com/v1/openai`                              | `deepseek-ai/DeepSeek-V3`                         | 部分模型免费                          | 型号两段式 `厂商/型号`                                                                                                                               |
| `cerebras`   | Cerebras              | `https://api.cerebras.ai/v1`                                       | `gpt-oss-120b`                                    | 有免费层（限速）                        | 极速推理；型号用扁平名，不带厂商前缀                                                                                                                          |
| `nvidia`     | NVIDIA NIM            | `https://integrate.api.nvidia.com/v1`                              | `meta/llama-3.3-70b-instruct`                     | 100+ 开源模型免费 prototyping         | 型号带厂商前缀且**大小写敏感**，漏前缀会 404；免费层限速按 key 计                                                                                                     |
| `sambanova`  | SambaNova             | `https://api.sambanova.ai/v1`                                      | `gpt-oss-120b`                                    | 未绑卡：每模型 20 次／天、20 万 token／天     | 目录小（个位数），全部标 Preview、可能随时下线；`/v1/models` 免鉴权，可拿来做配置核对                                                                                       |
| `hf`         | Hugging Face Router   | `https://router.huggingface.co/v1`                                 | `meta-llama/Llama-3.3-70B-Instruct`               | 少量免费额度，以控制台为准             | key 以 `hf_` 开头（需 Read 权限）；旧节点 `api-inference.huggingface.co` 已废弃，别再用；型号为 HF 仓库 id `组织/模型`                                                   |
| `cloudflare` | Cloudflare Workers AI | `https://api.cloudflare.com/client/v4/accounts/{account_id}/ai/v1` | `@cf/meta/llama-3.3-70b-instruct-fp8-fast`        | 免费计划 10,000 Neurons／天，UTC 0 点重置 | **地址带 `{account_id}`，不能当固定预设**，只能做模板让用户替换；型号带 `@cf/` 前缀                                                                                     |

可直接复制的 JS 数组（已与 `ai.js` 同步，34 家）：

```js
var PRESETS = [
  { id:'custom',      name:'自定义接口',        base:'',                                                  model:'' },
  { id:'qwen',        name:'通义千问',          base:'https://dashscope.aliyuncs.com/compatible-mode/v1',  model:'qwen3.7-plus' },
  { id:'deepseek',    name:'DeepSeek',          base:'https://api.deepseek.com/v1',                        model:'deepseek-flash' },
  { id:'groq',        name:'Groq',              base:'https://api.groq.com/openai/v1',                     model:'openai/gpt-oss-120b' },
  { id:'minimax',     name:'MiniMax',           base:'https://api.minimax.cn/v1',                          model:'MiniMax-M3' },
  { id:'kimi',        name:'Moonshot Kimi',     base:'https://api.moonshot.cn/v1',                         model:'kimi-k3' },
  { id:'ollama',      name:'Ollama（本机）',    base:'http://127.0.0.1:11434/v1',                          model:'qwen2.5:7b' },
  { id:'openai',      name:'OpenAI（ChatGPT）', base:'https://api.openai.com/v1',                          model:'gpt-5-nano' },
  { id:'openrouter',  name:'OpenRouter',        base:'https://openrouter.ai/api/v1',                       model:'openai/gpt-5-nano' },
  { id:'siliconflow', name:'SiliconFlow',       base:'https://api.siliconflow.cn/v1',                      model:'Qwen/Qwen3-8B' },
  { id:'ark',         name:'火山方舟',          base:'https://ark.cn-beijing.volces.com/api/v3',           model:'doubao-seed-2-1-pro-260915' },
  { id:'zhipu',       name:'智谱 GLM',          base:'https://open.bigmodel.cn/api/paas/v4',               model:'glm-5.3-flash' },
  { id:'lmstudio',    name:'LM Studio（本机）', base:'http://127.0.0.1:1234/v1',                           model:'' },
  { id:'qianfan',     name:'百度千帆',          base:'https://qianfan.baidubce.com/v2',                    model:'ERNIE-5.0' },
  { id:'tokenhub',    name:'腾讯云 TokenHub',   base:'https://tokenhub.tencentmaas.com/v1',                model:'hy4-flash' },
  { id:'stepfun',     name:'阶跃星辰',          base:'https://api.stepfun.com/v1',                         model:'step-5' },
  { id:'baichuan',    name:'百川智能',          base:'https://api.baichuan-ai.com/v1',                     model:'Baichuan4-Turbo' },
  { id:'spark',       name:'讯飞星火',          base:'https://spark-api-open.xf-yun.com/v1',               model:'spark-x2' },
  { id:'mimo',        name:'小米 MiMo',         base:'https://api.xiaomimimo.com/v1',                      model:'mimo-v2.6-flash' },
  { id:'q360',        name:'360 智脑',          base:'https://api.360.cn/v1',                              model:'360zhinao-turbo' },
  { id:'gemini',      name:'Google Gemini',     base:'https://generativelanguage.googleapis.com/v1beta/openai/', model:'gemini-3.8-flash' },
  { id:'xai',         name:'xAI Grok',          base:'https://api.x.ai/v1',                               model:'grok-4.7' },
  { id:'claude',      name:'Anthropic Claude',  base:'https://api.anthropic.com/v1',                       model:'claude-sonnet-5-5' },
  { id:'mistral',     name:'Mistral AI',        base:'https://api.mistral.ai/v1',                          model:'mistral-small-latest' },
  { id:'cohere',      name:'Cohere',            base:'https://api.cohere.ai/compatibility/v1',             model:'command-a-plus' },
  { id:'perplexity', name:'Perplexity',         base:'https://api.perplexity.ai',                          model:'sonar' },
  { id:'together',    name:'Together AI',       base:'https://api.together.ai/v1',                         model:'MiniMaxAI/MiniMax-M3.1-Flash' },
  { id:'fireworks',   name:'Fireworks AI',      base:'https://api.fireworks.ai/inference/v1',              model:'accounts/fireworks/models/llama-v4-70b-instruct' },
  { id:'deepinfra',   name:'DeepInfra',         base:'https://api.deepinfra.com/v1/openai',                model:'deepseek-ai/DeepSeek-V3' },
  { id:'cerebras',    name:'Cerebras',          base:'https://api.cerebras.ai/v1',                         model:'gpt-oss-120b' },
  { id:'nvidia',      name:'NVIDIA NIM',        base:'https://integrate.api.nvidia.com/v1',                model:'meta/llama-3.3-70b-instruct' },
  { id:'sambanova',   name:'SambaNova',         base:'https://api.sambanova.ai/v1',                        model:'gpt-oss-120b' },
  { id:'hf',          name:'Hugging Face',      base:'https://router.huggingface.co/v1',                   model:'meta-llama/Llama-3.3-70B-Instruct' },
  { id:'cloudflare',  name:'Cloudflare Workers AI', base:'https://api.cloudflare.com/client/v4/accounts/{account_id}/ai/v1', model:'@cf/meta/llama-3.3-70b-instruct-fp8-fast' }
];
```

## 二、关键坑（复用前必读）

1. **key 不通用**：MiniMax 国内站（`api.minimax.cn`）与国际站（`api.minimax.io`）的 key 不能混用；百度千帆新版 key 以 `bce-v3/ALTAK-` 开头。别把不兼容的 key 混着填。

2. **默认模型会轮换**：Groq、SiliconFlow 的免费型号一直在换；DeepSeek 老型号 `deepseek-chat`、MiniMax `M2.7`、Kimi `moonshot-v1-8k`、智谱 `glm-4-flash` 均已过时或下线。某家选了连不上，多半是模型名过期，去控制台确认后改输入框，**地址不用动**。SambaNova 全部模型标 Preview，目录随时缩水。

3. **CORS（浏览器直连）**：多数国内厂商挡浏览器跨域直连。加了预设不等于浏览器能直连，需保留页面里的「本机转发」（默认 `http://127.0.0.1:8787`）机制；预设只是省去手填地址。国外几家（Anthropic、Cohere 等）同样要按各自 CORS 策略实测，别默认能直连。

4. **本机免 key**：`127.0.0.1`／`localhost` 的地址（Ollama、LM Studio）判断靠**地址正则**、不靠名字，所以新增本机项不用改门禁逻辑。远端地址无 key 一律拦。

5. **门禁口径（有 key ＋ 有模型名）**：`canUseFor(cfg, keyIn)` 一条规则——无 key 且非本机地址 → 拦；无模型名 → 拦。调用方若显式传了 key（单测、内部链式调用）走 `keyIn` 参数，避免「门禁用的 key」和「发请求用的 key」分成两个源导致绕过门禁。

6. **数据边界：零训练 ≠ 零留存（合同／敏感文档场景要害）**：国内头部云 API 普遍承诺「不用于训练」，但因法定留存义务，普遍**不承诺零数据留存**。落地目标是三条——① 输入输出正文不保留／到期删除；② 日志最小化（不含可识别正文）；③ 专属实例／VPC 隔离。谈判时把「不留存正文」和「日志最小化」拆成两条，比笼统要求「零数据」更容易达成。BYOK 场景（正文只发往用户自填地址、不经平台中转）天然占优，要在产品说明里讲清。国外免费档尤其注意：Mistral 免费档数据默认可能用于改进，Hugging Face 免费额度走的公共路由，敏感合同别往免费档塞。

7. **各家特殊端点／参数**：
   - 讯飞星火三个端点（`/v1`、`/x2`、`/agent/v1`）能力与计费不同。
   - Gemini 开 JSON schema 时 temperature 必须为 1。
   - 火山方舟生产用自己开的 `ep-xxx` 接入点。
   - OpenRouter 型号名带厂商前缀。
   - **Anthropic**：官方兼容层是 `/v1`，但 system 消息会被合并、音频／文件输入不支持、`strict` 函数被忽略；个人／服务 key 限定组织时要加 `anthropic-workspace-id` 头。
   - **Cohere**：OpenAI 兼容端点是 `/compatibility/v1`，不是 `/v2`。
   - **Perplexity**：地址是 `https://api.perplexity.ai`，不带 `/v1`。
   - **Together**：官方现用 `api.together.ai/v1`，旧 `api.together.xyz/v1` 仍常见于第三方资料；型号两段式。
   - **Fireworks**：地址多一段 `inference`，漏了报 404。
   - **NVIDIA NIM / Hugging Face**：型号带厂商／组织前缀且大小写敏感。
   - **Cloudflare**：地址带 `{account_id}`，只能做模板，不能当固定预设；型号带 `@cf/` 前缀。
   - **SambaNova**：`/v1/models` 免鉴权，可直接拉取做配置核对。

8. **改顺序要查按位置兜底的函数**：原实现 `presetOf()` 用 `PRESETS[length-1]` 兜底，把「自定义接口」从末位挪到首位后，未知 id 会错填成本机地址。正确写法是按 id 找 `custom`：

```js
function presetOf(id) {
  for (var i = 0; i < PRESETS.length; i++) if (PRESETS[i].id === id) return PRESETS[i];
  for (var j = 0; j < PRESETS.length; j++) if (PRESETS[j].id === 'custom') return PRESETS[j];
  return { id:'custom', name:'自定义接口', base:'', model:'' };
}
```

## 三、复用要点

- 页面下拉从 `presets` 数组运行时渲染，新增／改预设只动这一处数组即可，界面、门禁、转发逻辑都不用改。
- 原有 id 一律保留（旧用户 `localStorage` 里存的 id 若被删会静默回退），新增项只加不删。
- 下拉是原生 `select`，条目变多（34 项）会自然展开，无高度截断问题。
- 「选了连不上」十有八九是默认模型名过期：去对应厂商控制台确认当前型号，只改模型输入框，地址不用动。
- 接 key 时注意各家前缀与获取入口不同；国际站与国内站（MiniMax）key 不通用。
- 单测里把全部 `base` 和关键默认型号写成断言，改预设时会被测试兜住，防手滑。
- **带占位符的地址（Cloudflare `{account_id}`）不能直接当固定预设**：`ai.js` 的 `targetUrl()` 会拦下未替换的 `{...}` 并提示「先换成你自己的账户 ID」，避免它冒充「服务商 404」。

## 四、复用清单（复制到新技能时逐项核对）

- [ ] 抄 `PRESETS` 数组（34 家，id 唯一）
- [ ] `presetOf()` 兜底按 id 找 `custom`，不依赖数组位置
- [ ] `canUseFor()` 门禁：有 key（本机地址免 key）＋ 有模型名
- [ ] 切换预设自动填地址／模型名；选 `custom` 清空两者
- [ ] 请求只发往用户自填地址，不经平台中转、不记日志（BYOK 口径）
- [ ] 界面提示默认模型名会轮换，连不上时去控制台核对
- [ ] 敏感文档场景说明数据边界（正文不留存／日志最小化／专属实例）
- [ ] 单测覆盖全部 base ＋ 已更新型号，防回退到下线型号
- [ ] 占位符地址（Cloudflare）不做固定预设，走 custom 或二次拼接
