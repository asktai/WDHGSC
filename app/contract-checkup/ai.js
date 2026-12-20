/* 合同审查 · AI 层（云模型 + 自带 Key 双通道）
 * 云模型：走平台 WorkBuddy 云服务大模型，免 Key、免登录（匿名），每日限 3 次；
 * 自带 Key：全部请求只发往「用户自己填的地址」，不经本平台中转、不存日志。
 * 两条通道二选一，由 cfg.provider 决定（cloud / byok）。
 *
 * 对外：TijianAI.presets / loadCfg / saveCfg / getKey / setKey / clearKey
 *       TijianAI.canUseFor / testConnect / chat / explain /
 *       TijianAI.cloudChat / cloudQuota / cloudUsedToday / CLOUD_DAILY
 */
(function (global) {
  'use strict';

  var K_SESSION = 'tijian.ai.key';
  var K_LOCAL   = 'tijian.ai.key.local';
  var K_CFG     = 'tijian.ai.cfg';
  var PROXY_URL = 'http://127.0.0.1:8787';

  /* 服务商预设。地址均为官方 OpenAI 兼容端点，2026-12 三次核验（34 家）。
   * 默认模型只作省事用：商用/免费型号会轮换，连不上时按各家控制台实际型号改输入框。
   * 火山方舟 / MiniMax / SiliconFlow / 百度千帆 的 model 尤其要以自己账号下可用型号为准。
   * 注意：OpenRouter 的模型名带厂商前缀；Gemini 开 JSON schema 时 temperature 必须为 1；
   *      Cohere 是 /compatibility/v1、Perplexity 不带 /v1、Fireworks 多一段 /inference；
   *      Cloudflare 的 {account_id} 必须由用户替换，targetUrl() 会拦住未替换的占位符。 */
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
    /* 2026-12 二次核验新增 9 家 */
    { id:'qianfan',     name:'百度千帆',          base:'https://qianfan.baidubce.com/v2',                    model:'ERNIE-5.0' },
    { id:'tokenhub',    name:'腾讯云 TokenHub',   base:'https://tokenhub.tencentmaas.com/v1',                model:'hy4-flash' },
    { id:'stepfun',     name:'阶跃星辰',          base:'https://api.stepfun.com/v1',                         model:'step-5' },
    { id:'baichuan',    name:'百川智能',          base:'https://api.baichuan-ai.com/v1',                     model:'Baichuan4-Turbo' },
    { id:'spark',       name:'讯飞星火',          base:'https://spark-api-open.xf-yun.com/v1',               model:'spark-x2' },
    { id:'mimo',        name:'小米 MiMo',         base:'https://api.xiaomimimo.com/v1',                      model:'mimo-v2.6-flash' },
    { id:'q360',        name:'360 智脑',          base:'https://api.360.cn/v1',                              model:'360zhinao-turbo' },
    { id:'gemini',      name:'Google Gemini',     base:'https://generativelanguage.googleapis.com/v1beta/openai/', model:'gemini-3.8-flash' },
    { id:'xai',         name:'xAI Grok',          base:'https://api.x.ai/v1',                                model:'grok-4.7' },
    /* 2026-12 三次核验新增 12 家（国外为主，CORS 大多要本机转发，别默认能直连） */
    { id:'claude',      name:'Anthropic Claude',  base:'https://api.anthropic.com/v1',                       model:'claude-sonnet-5-5' },
    { id:'mistral',     name:'Mistral AI',        base:'https://api.mistral.ai/v1',                          model:'mistral-small-latest' },
    { id:'cohere',      name:'Cohere',            base:'https://api.cohere.ai/compatibility/v1',             model:'command-a-plus' },
    { id:'perplexity',  name:'Perplexity',        base:'https://api.perplexity.ai',                          model:'sonar' },
    { id:'together',    name:'Together AI',       base:'https://api.together.ai/v1',                         model:'MiniMaxAI/MiniMax-M3.1-Flash' },
    { id:'fireworks',   name:'Fireworks AI',      base:'https://api.fireworks.ai/inference/v1',              model:'accounts/fireworks/models/llama-v4-70b-instruct' },
    { id:'deepinfra',   name:'DeepInfra',         base:'https://api.deepinfra.com/v1/openai',                model:'deepseek-ai/DeepSeek-V3' },
    { id:'cerebras',    name:'Cerebras',          base:'https://api.cerebras.ai/v1',                         model:'gpt-oss-120b' },
    { id:'nvidia',      name:'NVIDIA NIM',        base:'https://integrate.api.nvidia.com/v1',                model:'meta/llama-3.3-70b-instruct' },
    { id:'sambanova',   name:'SambaNova',         base:'https://api.sambanova.ai/v1',                        model:'gpt-oss-120b' },
    { id:'hf',          name:'Hugging Face',      base:'https://router.huggingface.co/v1',                   model:'meta-llama/Llama-3.3-70B-Instruct' },
    { id:'cloudflare',  name:'Cloudflare Workers AI', base:'https://api.cloudflare.com/client/v4/accounts/{account_id}/ai/v1', model:'@cf/meta/llama-3.3-70b-instruct-fp8-fast' }
  ];

  function presetOf(id) {
    for (var i = 0; i < PRESETS.length; i++) if (PRESETS[i].id === id) return PRESETS[i];
    /* 兜底固定指向自定义空配置，不依赖数组位置——调序时不会错填成本机地址 */
    for (var j = 0; j < PRESETS.length; j++) if (PRESETS[j].id === 'custom') return PRESETS[j];
    return { id:'custom', name:'自定义接口', base:'', model:'' };
  }

  function store(kind) {
    try {
      var s = kind === 'local' ? global.localStorage : global.sessionStorage;
      return s || null;
    } catch (e) { return null; }
  }

  function read(kind, key) {
    var s = store(kind);
    if (!s) return '';
    try { return s.getItem(key) || ''; } catch (e) { return ''; }
  }

  function write(kind, key, val) {
    var s = store(kind);
    if (!s) return false;
    try { s.setItem(key, val); return true; } catch (e) { return false; }
  }

  function drop(kind, key) {
    var s = store(kind);
    if (!s) return;
    try { s.removeItem(key); } catch (e) {}
  }

  /* ---------- 配置 ---------- */
  var CLOUD_DAILY = 3;                       /* 云模型匿名每日次数（平台侧同时限次） */
  var CLOUD_MODEL_PREF = 'deepseek-v4.1-flash'; /* 默认云端模型：不在可用列表里就退回第一个可用 */
  var DEFAULT_CFG = { provider:'cloud', preset:'deepseek', base:'', model:'', cloudModel:'', viaProxy:false, remember:false };

  function loadCfg() {
    var raw = read('local', K_CFG);
    var cfg = {};
    var k;
    for (k in DEFAULT_CFG) cfg[k] = DEFAULT_CFG[k];
    if (raw) {
      try {
        var j = JSON.parse(raw) || {};
        for (k in DEFAULT_CFG) if (j[k] !== undefined && j[k] !== null) cfg[k] = j[k];
      } catch (e) {}
    }
    cfg.provider = (cfg.provider === 'byok') ? 'byok' : 'cloud';
    cfg.preset = (cfg.preset && presetOf(cfg.preset).id === cfg.preset) ? cfg.preset : DEFAULT_CFG.preset;
    if (!cfg.base) cfg.base = presetOf(cfg.preset).base;
    if (!cfg.model && cfg.preset !== 'custom') cfg.model = presetOf(cfg.preset).model;
    cfg.cloudModel = String(cfg.cloudModel || '').trim();
    return cfg;
  }

  function saveCfg(cfg) {
    var out = {
      provider: cfg.provider === 'byok' ? 'byok' : 'cloud',
      preset: cfg.preset || DEFAULT_CFG.preset,
      base: String(cfg.base || '').trim(),
      model: String(cfg.model || '').trim(),
      cloudModel: String(cfg.cloudModel || '').trim(),
      viaProxy: !!cfg.viaProxy,
      remember: !!cfg.remember
    };
    write('local', K_CFG, JSON.stringify(out));
    return out;
  }

  /* ---------- 云模型今日已用次数（本机记账，仅用于显示与拦截；服务端为准） ---------- */
  var K_CLOUD_USE = 'tijian.ai.cloud.use';
  function todayKey(){
    var d = new Date();
    return d.getFullYear() + '-' + (d.getMonth() + 1) + '-' + d.getDate();
  }
  function cloudUsedToday(){
    try {
      var o = JSON.parse(read('local', K_CLOUD_USE) || '{}') || {};
      if (o.d !== todayKey()) return 0;
      return Math.max(0, parseInt(o.n, 10) || 0);
    } catch (e) { return 0; }
  }
  function noteCloudUse(n){
    var used = cloudUsedToday() + (n == null ? 1 : n);
    write('local', K_CLOUD_USE, JSON.stringify({ d: todayKey(), n: used }));
    try { if (typeof document !== 'undefined' && document.dispatchEvent) document.dispatchEvent(new CustomEvent('tijian:cloudused')); } catch (e) {}
    return used;
  }
  function cloudQuota(){
    var used = cloudUsedToday();
    return { used: used, limit: CLOUD_DAILY, left: Math.max(0, CLOUD_DAILY - used) };
  }

  /* ---------- key：默认会话级，勾「记住」才落本地 ---------- */
  function getKey(remember) {
    return read('session', K_SESSION) || read('local', K_LOCAL);
  }

  function setKey(key, remember) {
    key = String(key || '').trim();
    if (remember) {
      write('local', K_LOCAL, key);
      drop('session', K_SESSION);
    } else {
      write('session', K_SESSION, key);
      drop('local', K_LOCAL);
    }
  }

  function clearKey() {
    drop('session', K_SESSION);
    drop('local', K_LOCAL);
  }

  function keyWhere() {
    if (read('local', K_LOCAL)) return 'local';
    if (read('session', K_SESSION)) return 'session';
    return '';
  }

  /* ---------- 错误 ---------- */
  function aiErr(code, msg, detail) {
    return { code: code, message: msg || code, detail: detail || '' };
  }

  var MSG = {
    nokey:      '还没填 API Key',
    nomodel:    '还没填模型名',
    cors:       '该服务商不允许浏览器直连（跨域被挡），请改用本机转发',
    auth:       'Key 无效或额度已用尽（401/403）',
    rate:       '请求太频繁或触发限流（429），稍后再试',
    server:     '服务商返回错误（5xx），稍后再试',
    timeout:    '请求超时（可能网络不稳或模型太慢）',
    empty:      '服务商返回了空结果',
    badurl:     '服务地址不像是一个 URL（要 http(s):// 开头）'
  };

  function msgOf(code) { return MSG[code] || code; }

  /* ---------- 地址 ---------- */
  function trimSlash(s) { return String(s || '').replace(/\/+$/, ''); }

  /* 本机模型（Ollama / LM Studio）不需要 key；只有远端才强制 */
  function isLocalBase(base) {
    return /^https?:\/\/(127\.0\.0\.1|localhost|\[::1\])(:\d+)?(\/|$)/i.test(String(base || '').trim());
  }

  function targetUrl(cfg) {
    var base = trimSlash(cfg && cfg.base);
    if (!/^https?:\/\/\S+/i.test(base)) throw aiErr('badurl', MSG.badurl + '：' + (base || '（空）'));
    /* Cloudflare Workers AI 这类地址带 {account_id} 占位符：不替换就发出去只会 404，
     * 在这层拦住并说清楚，别让它冒充「服务商 404」。 */
    var ph = base.match(/\{[a-z0-9_]+\}/i);
    if (ph) throw aiErr('badurl', '服务地址里还有占位符 ' + ph[0] + '，先换成你自己的账户 ID 再试');
    return base + '/chat/completions';
  }

  /* ---------- 门禁 ---------- */
  /* 云模型：无需 key / 模型名，只看本机今日次数是否用完；
   * 自带 Key：有 key（本机模型免 key）＋ 有模型名。
   * keyIn 用于「调用方显式传了 key」的场景（单测、内部链式调用）。 */
  function canUseFor(cfg, keyIn) {
    var c = cfg || loadCfg();
    if (c.provider === 'cloud') {
      var q = cloudQuota();
      if (q.left <= 0) return { ok: false, cloud: true, code: 'cloud_daily', message: '今日云模型 ' + CLOUD_DAILY + ' 次免费次数已用完：明天 0 点自动恢复；想现在继续用，请切到「自带 Key」填自己的 API（填一次，以后一直用你自己的）' };
      return { ok: true, cloud: true };
    }
    var key = keyIn != null ? keyIn : getKey(c.remember);
    if (!key && !isLocalBase(c.base)) return { ok: false, code: 'nokey', message: MSG.nokey };
    if (!String(c.model || '').trim()) return { ok: false, code: 'nomodel', message: MSG.nomodel };
    return { ok: true };
  }

  /* ---------- 主调用 ---------- */
  function byokChat(cfg, key, messages, opts) {
    opts = opts || {};
    var url;
    try { url = targetUrl(cfg); } catch (e) { return Promise.reject(e); }
    if (!/^https?:/i.test(url)) return Promise.reject(aiErr('badurl', MSG.badurl));

    var headers = { 'Content-Type': 'application/json' };
    if (key) headers['Authorization'] = 'Bearer ' + key;
    var send = url;
    if (cfg.viaProxy) {
      send = PROXY_URL + '/v1/chat/completions';
      headers['X-AI-Target'] = url;
    }

    /* 流式读取（SSE）：逐段回调 opts.onDelta(piece, all)；不传 onDelta 时行为与原来完全一致 */
    var wantStream = typeof opts.onDelta === 'function';
    var body = { model: cfg.model, messages: messages, stream: wantStream };
    if (opts.maxTokens) body.max_tokens = opts.maxTokens;
    if (opts.temperature != null) body.temperature = opts.temperature;

    var ctl = null, timer = null;
    if (typeof AbortController !== 'undefined') {
      ctl = new AbortController();
      timer = setTimeout(function () { ctl.abort(); }, opts.timeout || 60000);
    }

    function failByStatus(st, txt) {
      if (st === 401 || st === 403) throw aiErr('auth', MSG.auth, txt.slice(0, 200));
      if (st === 429) throw aiErr('rate', MSG.rate, txt.slice(0, 200));
      if (st >= 500) throw aiErr('server', MSG.server, txt.slice(0, 200));
      throw aiErr('http', '服务商返回 ' + st, txt.slice(0, 200));
    }
    function parseWhole(txt, allowDelta) {
      var j = null;
      try { j = JSON.parse(txt); } catch (e) { throw aiErr('badjson', '返回不是 JSON', txt.slice(0, 200)); }
      if (j && j.error) throw aiErr('http', (j.error && j.error.message) || '服务商返回错误');
      var c = j && j.choices && j.choices[0];
      var out = c && ((c.message && c.message.content) || (c.delta && c.delta.content));
      if (!out) throw aiErr('empty', MSG.empty);
      out = String(out);
      if (allowDelta) { try { opts.onDelta(out, out); } catch (eD0) {} }
      return out;
    }
    function readOwnStream(resp) {
      var reader = resp.body.getReader();
      var dec = new TextDecoder('utf-8');
      var buf = '', out = '', done = false;
      function emit(piece) { if (!piece) return; out += piece; try { opts.onDelta(piece, out); } catch (eD1) {} }
      function finish() {
        if (!out && buf.trim()) {
          var tail = buf.trim();
          if (tail.indexOf('data:') === 0) {
            var d = tail.slice(5).trim();
            if (d && d !== '[DONE]') {
              try {
                var o = JSON.parse(d), c = o && o.choices && o.choices[0];
                var p = c && ((c.delta && c.delta.content) || (c.message && c.message.content) || '');
                if (p) emit(String(p));
              } catch (eT1) {}
            }
          } else if (tail.charAt(0) === '{') {
            try {
              var o2 = JSON.parse(tail), c2 = o2 && o2.choices && o2.choices[0];
              var p2 = c2 && ((c2.message && c2.message.content) || (c2.delta && c2.delta.content) || '');
              if (p2) emit(String(p2));
            } catch (eT2) {}
          }
        }
        try { if (reader.releaseLock) reader.releaseLock(); } catch (eT3) {}
        if (!out) throw aiErr('empty', MSG.empty);
        return out;
      }
      return (function step() {
        return reader.read().then(function (rd) {
          if (rd.done) return finish();
          buf += dec.decode(rd.value, { stream: true });
          var lines = buf.split(/\r?\n/);
          buf = lines.pop();
          for (var i = 0; i < lines.length; i++) {
            var line = lines[i].trim();
            if (!line || line.charAt(0) === ':' || line.indexOf('data:') !== 0) continue;
            var data = line.slice(5).trim();
            if (data === '[DONE]') { done = true; break; }
            var obj = null;
            try { obj = JSON.parse(data); } catch (eL) { continue; }
            if (obj && obj.error) throw aiErr('http', (obj.error && obj.error.message) || '服务商返回错误');
            var ch = obj && obj.choices && obj.choices[0];
            var piece = ch && ((ch.delta && ch.delta.content) || (ch.message && ch.message.content) || '');
            if (piece) emit(String(piece));
          }
          if (done) return finish();
          return step();
        });
      })();
    }

    return fetch(send, {
      method: 'POST',
      headers: headers,
      body: JSON.stringify(body),
      signal: ctl ? ctl.signal : undefined
    }).then(function (r) {
      if (!r.ok) {
        return r.text().then(function (txt) { failByStatus(r.status, txt || ''); });
      }
      var ct = '';
      try { ct = (r.headers && r.headers.get ? (r.headers.get('content-type') || '') : '').toLowerCase(); } catch (eH) {}
      if (wantStream && ct.indexOf('text/event-stream') >= 0 && r.body && typeof r.body.getReader === 'function') {
        return readOwnStream(r);
      }
      return r.text().then(function (txt) { return parseWhole(txt, wantStream); });
    }).catch(function (e) {
      if (e && e.code) throw e;
      if (e && e.name === 'AbortError') throw aiErr('timeout', MSG.timeout);
      /* fetch 因跨域/网络失败只给 TypeError: Failed to fetch */
      throw aiErr('cors', MSG.cors, (e && e.message) || '');
    }).then(function (v) {
      if (timer) clearTimeout(timer);
      return v;
    }, function (e) {
      if (timer) clearTimeout(timer);
      throw e;
    });
  }

  /* ---------- 云模型（WorkBuddy Cloud LLM，免 Key、免登录匿名可用，每日 3 次） ---------- */
  function cloudChat(messages, opts) {
    opts = opts || {};
    if (!window.WDCloud) return Promise.reject(aiErr('cloud', '云模块未加载'));
    if (cloudQuota().left <= 0) {
      return Promise.reject(aiErr('cloud_daily', '今日云模型 ' + CLOUD_DAILY + ' 次免费次数已用完：明天 0 点自动恢复；想现在继续用，请切到「自带 Key」填自己的 API（填一次，以后一直用你自己的）'));
    }
    return window.WDCloud.init().then(function (c) {
      if (!c) throw aiErr('cloud', '云服务未连接（SDK 加载失败）');
      return c.llm.models.list().then(function (list) {
        var arr = Array.isArray(list) ? list : (list && list.data) || [];
        var okList = arr.filter(function (x) { return x && x.disabled !== true && x.enabled !== false; });
        if (!okList.length) throw aiErr('cloud', '当前没有可用的云端模型');
        var want = (opts.cloudModel || cfgCloudModel() || CLOUD_MODEL_PREF).trim();
        var m = okList.filter(function (x) { return x.id === want; })[0] || okList[0];
        if (typeof opts.onModel === 'function') { try { opts.onModel(m.id, m.name || m.id); } catch (eM) {} }
        var msgs = messages.slice();
        if (!msgs.length || msgs[0].role !== 'system') {
          msgs.unshift({ role: 'system', content: 'You are a helpful assistant. Be concise and helpful.' });
        }
        var out = '';
        return (function run() {
          var p = c.llm.chat.completions.create({
            model: m.id,
            messages: msgs,
            stream: true,
            stream_options: { include_usage: true },
            signal: opts.signal
          });
          var it = p[Symbol.asyncIterator] ? p[Symbol.asyncIterator]() : null;
          if (!it) {
            /* 某些打包形态 create 返回 Promise<Iterable> */
            return Promise.resolve(p).then(function (stream) { return drain(stream[Symbol.asyncIterator]()); });
          }
          return drain(it);
          function drain(iterator) {
            return (function step() {
              return iterator.next().then(function (r) {
                if (r.done) {
                  if (out) { try { noteCloudUse(1); } catch (e) {} }
                  return out;
                }
                var chunk = r.value;
                var delta = chunk && chunk.choices && chunk.choices[0] && chunk.choices[0].delta;
                if (delta && delta.content) {
                  out += delta.content;
                  if (typeof opts.onDelta === 'function') { try { opts.onDelta(delta.content, out); } catch (eD) {} }
                }
                return step();
              });
            })();
          }
        })();
      });
    }).catch(function (e) {
      if (e && e.code) throw e;
      var code = (e && e.error && e.error.code) || '';
      var st = e && e.status;
      if (code === 'quota_rate_limited' || st === 429) {
        throw aiErr('cloud_daily', '今日云模型 ' + CLOUD_DAILY + ' 次免费次数已用完，或请求太频繁被限流：明天 0 点自动恢复；想现在继续用，请在「AI 设置」切到「自带 Key」填自己的 API');
      }
      if (code === 'login_required') throw aiErr('cloud_login', '云模型这次要求登录（平台侧访问方式有变）：请登录后重试，或切到「自带 Key」');
      if (code === 'capability_disabled') throw aiErr('cloud', '云模型未开启（平台侧关闭了本应用的 AI 能力）');
      if (code === 'model_not_granted') throw aiErr('cloud', '该云端模型未开放，请换一个模型或切「自带 Key」');
      if (String(code).indexOf('quota_') === 0) throw aiErr('cloud_daily', '云端额度已用完：明天 0 点自动恢复；想现在继续用，请在「AI 设置」切到「自带 Key」填自己的 API');
      throw aiErr('cloud', '云端模型调用失败：' + ((e && e.message) || String(e)));
    });
  }
  function cfgCloudModel() { try { return (loadCfg() || {}).cloudModel || ''; } catch (e) { return ''; } }

  /* 云模型连通性探测：只拿模型列表，不调模型、不扣每日次数 */
  function cloudProbe() {
    if (!window.WDCloud) return Promise.reject(aiErr('cloud', '云模块未加载'));
    return window.WDCloud.init().then(function (c) {
      if (!c) throw aiErr('cloud', '云服务未连接（SDK 加载失败）');
      return c.llm.models.list().then(function (list) {
        var arr = Array.isArray(list) ? list : (list && list.data) || [];
        var ok = arr.filter(function (x) { return x && x.disabled !== true && x.enabled !== false; });
        if (!ok.length) throw aiErr('cloud', '当前没有可用的云端模型');
        var want = (cfgCloudModel() || CLOUD_MODEL_PREF).trim();
        var m = ok.filter(function (x) { return x.id === want; })[0] || ok[0];
        return { ok: true, model: m.id, name: m.name || m.id, count: ok.length };
      });
    }).catch(function (e) {
      if (e && e.code) throw e;
      throw aiErr('cloud', '云端模型服务连不上：' + ((e && e.message) || String(e)));
    });
  }

  function chat(cfg, messages, opts) {
    opts = opts || {};
    if (cfg && cfg.provider === 'cloud') return cloudChat(messages, opts);
    var key = opts.key != null ? opts.key : getKey(cfg.remember);
    if (!key && !isLocalBase(cfg.base)) return Promise.reject(aiErr('nokey', MSG.nokey));
    if (!String(cfg.model || '').trim()) return Promise.reject(aiErr('nomodel', MSG.nomodel));
    return byokChat(cfg, key, messages, opts);
  }

  /* 连通性测试：不发任何合同文本 */
  function testConnect(cfg, opts) {
    opts = opts || {};
    var msgs = [
      { role: 'system', content: '你是连通性测试助手，只回答四个字：连接正常。' },
      { role: 'user', content: 'ping' }
    ];
    return chat(cfg, msgs, {
      key: opts.key,
      maxTokens: 24,
      timeout: opts.timeout || 20000
    }).then(function (txt) {
      return { ok: true, text: txt };
    }, function (e) {
      return { ok: false, code: (e && e.code) || 'unknown', message: (e && e.message) || String(e) };
    });
  }

  /* ---------- 合同摘要（A1） ---------- */
  var SUM_CHARS = 6000;   /* 每块字符上限，约 4–6k token；多数合同一次装得下 */
  var SUM_MAX_PARTS = 8;  /* 再多就不是摘要，是分段审了 */
  var SUM_SYS = '你是一名合同文本摘要助手。你只做客观描述：不作评价、不给风险等级、不提修改意见、'
    + '不推断原文没有的事。金额与日期必须逐字照抄原文，禁止换算单位（例如不得把「30 万元」写成 '
    + '「300000 元」或「三十万」）。原文没有的信息，写「未见」，不要猜测。';

  /* 按句切（不依赖 lookbehind，老浏览器也能跑） */
  function splitSentences(p) {
    var out = [], buf = '', i, ch;
    for (i = 0; i < p.length; i++) {
      ch = p.charAt(i);
      buf += ch;
      if ('。；！？'.indexOf(ch) >= 0) { out.push(buf); buf = ''; }
    }
    if (buf) out.push(buf);
    return out;
  }

  function hardCut(s, n) {
    var out = [];
    for (var i = 0; i < s.length; i += n) out.push(s.slice(i, i + n));
    return out;
  }

  /* 分块：段 → 句 → 硬切，再贪心合并，尽量少切 */
  function splitForSummary(text, maxChars) {
    maxChars = Math.max(500, maxChars || SUM_CHARS);
    var t = String(text || '').replace(/\r\n?/g, '\n').trim();
    if (!t) return [];
    if (t.length <= maxChars) return [t];

    var paras = t.split(/\n+/), units = [], i, j, sents;
    for (i = 0; i < paras.length; i++) {
      if (!paras[i]) continue;
      if (paras[i].length <= maxChars) { units.push(paras[i]); continue; }
      sents = splitSentences(paras[i]);
      for (j = 0; j < sents.length; j++) {
        if (sents[j].length <= maxChars) units.push(sents[j]);
        else units = units.concat(hardCut(sents[j], maxChars));
      }
    }

    var parts = [], cur = '';
    for (i = 0; i < units.length; i++) {
      if (!cur) { cur = units[i]; continue; }
      if (cur.length + 1 + units[i].length <= maxChars) cur += '\n' + units[i];
      else { parts.push(cur); cur = units[i]; }
    }
    if (cur) parts.push(cur);
    return parts;
  }

  /* 原文里的金额与日期清单，作为「逐字照抄」的锚点喂给模型 */
  function extractAnchors(text, cap) {
    cap = cap || 16;
    var t = String(text || ''), out = { money: [], dates: [] }, m;
    function push(arr, v) {
      v = String(v).replace(/\s+/g, ' ').trim();
      if (v && arr.indexOf(v) < 0 && arr.length < cap) arr.push(v);
    }
    var reM = /(?:人民币|RMB|￥|¥)?\s*\d[\d,，.]*\s*(?:万元|亿元|万|亿|元)/g;
    while ((m = reM.exec(t))) push(out.money, m[0]);
    var reD = /\d{4}\s*(?:年|[-/.])\s*\d{1,2}\s*(?:(?:月|[-/.])\s*\d{1,2}\s*日?|月)?/g;
    while ((m = reD.exec(t))) push(out.dates, m[0]);
    return out;
  }

  function buildSummaryMessages(text, part, anchors) {
    var head = '';
    if (part && part.total > 1) {
      head = '（这是全文的第 ' + part.index + ' 块／共 ' + part.total + ' 块，只描述本块内容）\n';
    }
    var hint = '';
    if (anchors && (anchors.money.length || anchors.dates.length)) {
      hint = '\n原文出现的金额与日期（供核对，引用时逐字照抄，不许换算）：\n'
        + (anchors.money.length ? '金额：' + anchors.money.join('、') + '\n' : '')
        + (anchors.dates.length ? '日期：' + anchors.dates.join('、') + '\n' : '');
    }
    var user = head
      + '请严格按下面四段输出，段名照抄，不要增删段落、不要加编号、不要写开场白或结语：\n'
      + '【交易结构】\n【双方主要义务】\n【关键期限与金额】\n【明显缺口】\n'
      + hint
      + '\n合同正文：\n"""\n' + text + '\n"""';
    return [
      { role: 'system', content: SUM_SYS },
      { role: 'user', content: user }
    ];
  }

  var SUM_HEAD = ['交易结构', '双方主要义务', '关键期限与金额', '明显缺口'];

  /* 解析模型输出：先认【段名】，认不到再按行首标题兜底，都不行就整段原文 */
  function parseSummary(raw) {
    var t = String(raw || '').replace(/\r\n?/g, '\n').trim();
    var marks = [], m, re = /【\s*([^】]{1,12})\s*】/g;
    while ((m = re.exec(t))) marks.push({ at: m.index, end: re.lastIndex, title: m[1].trim() });

    if (!marks.length) {
      var lines = t.split('\n'), idx = [], i, mm;
      for (i = 0; i < lines.length; i++) {
        mm = /^\s*(?:\*\*|##)?\s*(?:[一二三四1234][、.．)]\s*)?(交易结构|双方主要义务|关键期限与金额|明显缺口)\s*(?:\*\*|：|:)?\s*$/.exec(lines[i]);
        if (mm) idx.push({ line: i, title: mm[1] });
      }
      if (idx.length) {
        var secs = [];
        for (i = 0; i < idx.length; i++) {
          var to = (i + 1 < idx.length) ? idx[i + 1].line : lines.length;
          secs.push({ title: idx[i].title, body: lines.slice(idx[i].line + 1, to).join('\n').trim() });
        }
        return { sections: secs, raw: t };
      }
      return { sections: [], raw: t };
    }

    var out = [];
    for (var j = 0; j < marks.length; j++) {
      var b = t.slice(marks[j].end, (j + 1 < marks.length) ? marks[j + 1].at : t.length).trim();
      out.push({ title: marks[j].title, body: b });
    }
    return { sections: out, raw: t };
  }

  /* 多块时同名段并列，标出块号；缺段不补空 */
  function mergeSections(list, total) {
    var out = [], byTitle = {};
    list.forEach(function (p, pi) {
      (p.sections || []).forEach(function (s) {
        if (!byTitle[s.title]) { byTitle[s.title] = { title: s.title, body: '' }; out.push(byTitle[s.title]); }
        var piece = s.body;
        if (total > 1 && piece) piece = '（第 ' + (pi + 1) + ' 块）' + piece;
        byTitle[s.title].body = byTitle[s.title].body ? (byTitle[s.title].body + '\n' + piece) : piece;
      });
    });
    if (!out.length) {
      var rawAll = list.map(function (o) { return o.raw; }).filter(Boolean).join('\n\n');
      out = [{ title: '摘要', body: rawAll }];
    }
    return out;
  }

  /* 摘要主入口：门禁 → 分块 → 串行调用 → 合并
   * opts: { cfg, key, maxChars, maxTokens, timeout, onProgress } */
  function summarize(text, opts) {
    opts = opts || {};
    var cfg = opts.cfg || loadCfg();
    var gate = canUseFor(cfg, opts.key);
    if (!gate.ok) return Promise.reject(aiErr(gate.code, gate.message));

    var parts = splitForSummary(text, opts.maxChars);
    if (!parts.length) return Promise.reject(aiErr('empty', '正文为空，先把合同放进来'));
    if (parts.length > (opts.maxParts || SUM_MAX_PARTS)) {
      return Promise.reject(aiErr('toolong', '合同太长（超过 ' + (opts.maxParts || SUM_MAX_PARTS)
        + ' 块），摘要会失真也很贵；建议分段审查。'));
    }

    var anchors = extractAnchors(text, 16);
    var t0 = Date.now();
    var outs = [];

    function step(i) {
      if (i >= parts.length) return Promise.resolve();
      if (opts.onProgress) { try { opts.onProgress(i + 1, parts.length); } catch (e) {} }
      return chat(cfg, buildSummaryMessages(parts[i], { index: i + 1, total: parts.length }, anchors), {
          key: opts.key,
        maxTokens: opts.maxTokens || 1200,
        timeout: opts.timeout || 90000,
        temperature: 0.1
      }).then(function (txt) {
        outs.push(parseSummary(txt));
        return step(i + 1);
      });
    }

    return step(0).then(function () {
      return {
        ok: true,
        sections: mergeSections(outs, parts.length),
        parts: parts.length,
        chars: String(text || '').length,
        model: cfg.provider === 'cloud' ? (cfg.cloudModel || CLOUD_MODEL_PREF) : cfg.model,
        preset: cfg.preset,
        anchors: anchors,
        ms: Date.now() - t0,
        raw: outs.map(function (o) { return o.raw; }).join('\n\n')
      };
    });
  }

  /* ---------- 风险说明（A2）：解释「为什么这条算问题」 ---------- */
  var EXP_BATCH = 6;   /* 一批最多 6 条：省 token，也避免模型偷懒只答前几条 */

  var EXP_SYS = '你是合同审查助手，读者是不懂法的人。你只解释「为什么这条审查命中算问题」：'
    + '说人话、一句话、不超过 60 字、不用法言法语、不分点、不评价条款对谁有利、不给修改方案、不新增规则、'
    + '不改等级。背景不足时，只说不确定的部分，不许编造事实。';

  /* 给模型看的编号用库内真实 ID（A1、food-2），不用内部键，免得解释里回显 general::A1 */
  function labelOf(it) { return String(it.id || it.key || ''); }

  function buildExplainMessages(items) {
    var lines = items.map(function (it, i) {
      var s = (i + 1) + '. 编号：' + labelOf(it) + '｜问题：' + it.name;
      if (it.levelText) s += '｜等级：' + it.levelText;
      if (it.legal) s += '｜依据：' + it.legal;
      if (it.quote) s += '｜命中原文：' + it.quote;
      return s;
    }).join('\n');
    var user = '下面每条都是审查已命中的问题。请逐条说明「为什么这算问题」，让不懂法的人一听就明白。\n'
      + '输出格式：每条以「## 编号」开头，下一行只写一句解释（不超过 60 字，不要分点、不要加粗、不要英文、不要建议）。\n'
      + '不要重复规则名，不要说「建议」，不要判断对谁有利。\n\n' + lines;
    return [
      { role: 'system', content: EXP_SYS },
      { role: 'user', content: user }
    ];
  }

  function cleanWhy(s) {
    var t = String(s == null ? '' : s).replace(/\s+/g, ' ').trim();
    t = t.replace(/^[#>*\-—–\s]+/, '').replace(/^(建议|解释|说明)[：:]\s*/, '');
    if (t.length > 160) t = t.slice(0, 160) + '…';
    return t;
  }

  function parseExplain(raw) {
    var t = String(raw || '').trim(), out = {}, k;
    /* 1) JSON（模型常用，最省事）：整体 → 数组切片 → 对象切片，依次退 */
    var obj = null;
    try { obj = JSON.parse(t); } catch (e) {}
    if (obj === null) {
      var a1 = t.indexOf('['), a2 = t.lastIndexOf(']');
      var b1 = t.indexOf('{'), b2 = t.lastIndexOf('}');
      if (a1 >= 0 && a2 > a1 && (b1 < 0 || a1 < b1)) {
        try { obj = JSON.parse(t.slice(a1, a2 + 1)); } catch (e) {}
      } else if (b1 >= 0 && b2 > b1) {
        try { obj = JSON.parse(t.slice(b1, b2 + 1)); } catch (e) {}
      }
    }
    if (obj) {
      if (Array.isArray(obj)) {
        obj.forEach(function (o) {
          if (o && (o.id || o.key)) out[String(o.id || o.key)] = cleanWhy(o.why || o.reason || o.text);
        });
      } else if (typeof obj === 'object') {
        for (k in obj) {
          if (typeof obj[k] === 'string') out[k] = cleanWhy(obj[k]);
          else if (obj[k] && obj[k].why) out[k] = cleanWhy(obj[k].why);
        }
      }
    }
    if (Object.keys(out).length) return out;

    /* 2) 「## 编号」分段 */
    var marks = [], m, re = /^[ \t]*#{1,4}[ \t]*([^\n#]{1,48}?)[ \t]*$/gm;
    while ((m = re.exec(t))) marks.push({ at: m.index, end: re.lastIndex, title: m[1].trim() });
    for (var i = 0; i < marks.length; i++) {
      var body = t.slice(marks[i].end, (i + 1 < marks.length) ? marks[i + 1].at : t.length);
      var key = marks[i].title.replace(/^(编号|规则|ID)[：:\s]*/i, '').trim();
      var txt = cleanWhy(body);
      if (key && txt) out[key] = txt;
    }
    return out;
  }

  /* 分批解释；某批失败不牵连其他批
   * items: [{ key, name, levelText, legal, quote }]
   * opts:  { cfg, key, batch, onProgress } */
  function explainHits(items, opts) {
    opts = opts || {};
    var cfg = opts.cfg || loadCfg();
    var gate = canUseFor(cfg, opts.key);
    if (!gate.ok) return Promise.reject(aiErr(gate.code, gate.message));

    items = (items || []).filter(function (it) { return it && it.key && it.name; });
    if (!items.length) return Promise.resolve({ ok: true, byKey: {}, fails: [], requests: 0, ms: 0 });

    var batch = Math.max(1, opts.batch || EXP_BATCH);
    var batches = [], i;
    for (i = 0; i < items.length; i += batch) batches.push(items.slice(i, i + batch));

    var byKey = {}, fails = [], requests = 0, t0 = Date.now();

    function step(n) {
      if (n >= batches.length) return Promise.resolve();
      requests++;
      if (opts.onProgress) { try { opts.onProgress(n + 1, batches.length); } catch (e) {} }
      return chat(cfg, buildExplainMessages(batches[n]), {
          key: opts.key,
        maxTokens: opts.maxTokens || 900,
        timeout: opts.timeout || 60000,
        temperature: 0.2
      }).then(function (txt) {
        var got = parseExplain(txt), hitN = 0;
        batches[n].forEach(function (it) {
          var v = got[labelOf(it)] || got[it.key];
          if (v) { byKey[it.key] = v; hitN++; }
        });
        if (!hitN) fails.push('第 ' + (n + 1) + ' 批格式没认出来');
        return step(n + 1);
      }, function (e) {
        fails.push('第 ' + (n + 1) + ' 批：' + ((e && e.message) || e));
        return step(n + 1);
      });
    }

    return step(0).then(function () {
      return {
        ok: true,
        byKey: byKey,
        fails: fails,
        requests: requests,
        got: Object.keys(byKey).length,
        want: items.length,
        ms: Date.now() - t0
      };
    });
  }

  /* ---------- 修改建议（A3）：只改命中的那一句，必须带原文可比对 ---------- */
  var SUG_MAX_QUOTE = 160;   /* 命中原文超长就截断：宁可少改，不可顺手改整条 */

  var SUG_SYS = '你是合同条款改写助手。你只做一件事：把给定的一句（或一小段）条款，改写成更稳妥、可谈的表述。'
    + '硬规则：'
    + '1) 只输出被改写的那一句或那一小段，不要输出整条条款，不要带标题、编号、前后文；'
    + '2) 原文里的金额、比例、期限、日期、当事人名称、数量，必须原样保留，不得换算、不得补全、不得推测；'
    + '原文没有的数字一律不得新增，需要留空时用【】占位；'
    + '3) 不添加原文没有的承诺，不改变条款的适用对象与范围；'
    + '4) orig 字段必须逐字照抄我给你的命中原文，不得润色、不得截断后再改写；'
    + '5) note 用一句人话讲「改了什么」，不超过 40 字，不评价对谁有利、不吹效果。';

  function squeeze(s) {
    var t = String(s == null ? '' : s).replace(/\s+/g, ' ').trim();
    t = t.replace(/^[#>*\-—–\s"'“”‘’]+/, '').replace(/^[（(]?\s*(原文|改法|说明)[）)]?\s*[：:]\s*/, '');
    return t.length > 600 ? t.slice(0, 600) + '…' : t;
  }

  function suQuote(s, cap) {
    var t = String(s == null ? '' : s).replace(/[\u0001\u0002]/g, '').replace(/\s+/g, ' ').trim();
    cap = cap || SUG_MAX_QUOTE;
    return t.length > cap ? t.slice(0, cap) : t;
  }

  function buildSuggestionMessages(item) {
    var q = suQuote(item.quote || '');
    var head = '编号：' + labelOf(item) + '｜问题：' + item.name;
    if (item.levelText) head += '｜等级：' + item.levelText;
    if (item.legal) head += '｜依据：' + item.legal;
    var user = head + '\n'
      + '命中原文：' + q + '\n'
      + (item.context ? '上下文（只供理解，不要改写它）：' + suQuote(item.context, 400) + '\n' : '')
      + '只输出一个 JSON 对象，不要代码块标记、不要任何解释：\n'
      + '{"id":"' + labelOf(item) + '","orig":"逐字照抄上面的命中原文","new":"只写改写后的那一句","note":"改了什么，不超过40字"}';
    return [
      { role: 'system', content: SUG_SYS },
      { role: 'user', content: user }
    ];
  }

  /* 按「原文／改法／说明」这类行首标签取值，用于 JSON 失败时的兜底 */
  function grabLine(t, keys) {
    var lines = String(t || '').split(/\n+/), i, j, m;
    for (i = 0; i < lines.length; i++) {
      var l = lines[i].replace(/^[\s#>*\-—–]+/, '');
      for (j = 0; j < keys.length; j++) {
        m = l.match(new RegExp('^' + keys[j] + '\\s*[：:]\\s*(.+)$'));
        if (m && m[1].trim()) return m[1].trim();
      }
    }
    return '';
  }

  function parseSuggestion(raw) {
    var t = String(raw || '').trim();
    t = t.replace(/^```[a-zA-Z]*\s*/, '').replace(/```\s*$/, '').trim();

    var o = null;
    try { o = JSON.parse(t); } catch (e) {}
    if (!o) {
      var a1 = t.indexOf('{'), a2 = t.lastIndexOf('}');
      if (a1 >= 0 && a2 > a1) { try { o = JSON.parse(t.slice(a1, a2 + 1)); } catch (e) {} }
    }
    if (o && !Array.isArray(o) && typeof o === 'object') {
      var out = {
        id: String(o.id || o.key || '').trim(),
        orig: squeeze(o.orig || o.original || o.src || o['原文'] || ''),
        fix: squeeze(o.new || o.fix || o.rewrite || o.fixed || o['改法'] || ''),
        note: squeeze(o.note || o.why || o.explain || o['说明'] || '')
      };
      if (out.fix) return out;
    }

    var f = grabLine(t, ['改法', '改写', '改写后', '修改后', '建议表述', 'new', 'fix']);
    if (f) {
      return {
        id: '',
        orig: squeeze(grabLine(t, ['原文', '原句', '改写前', 'orig'])),
        fix: squeeze(f),
        note: squeeze(grabLine(t, ['说明', '改了什么', '理由', 'note']))
      };
    }
    return null;
  }

  /* 逐字比对用：去空白、去标点、统一大小写 */
  function normCmp(s) {
    return String(s || '')
      .replace(/[\s\u3000]/g, '')
      .replace(/[，。；：、！？"'“”‘’（）()《》〈〉【】\[\]—－–\-·…,.;:!?]/g, '')
      .toLowerCase();
  }

  function diceSim(a, b) {
    a = normCmp(a); b = normCmp(b);
    if (!a || !b) return 0;
    if (a === b) return 1;
    var A = {}, B = {}, i, g, la = 0, lb = 0, hit = 0, k;
    for (i = 0; i < a.length - 1; i++) { g = a.slice(i, i + 2); A[g] = (A[g] || 0) + 1; la++; }
    for (i = 0; i < b.length - 1; i++) { g = b.slice(i, i + 2); B[g] = (B[g] || 0) + 1; lb++; }
    if (!la || !lb) return 0;
    for (k in A) if (B[k]) hit += Math.min(A[k], B[k]);
    return (2 * hit) / (la + lb);
  }

  function digitsIn(s) {
    var m = String(s || '').match(/\d+(?:[.,]\d+)?/g) || [], out = {}, i;
    for (i = 0; i < m.length; i++) out[m[i].replace(/,/g, '')] = 1;
    return Object.keys(out);
  }

  /* 三条校验：原文是否对得上 / 数字有没有凭空冒出 / 篇幅有没有越界 */
  function checkSuggestion(res, quote) {
    if (!res || !res.fix) {
      return { ok: false, fail: '模型没有给出改法', warns: [], origSim: 0 };
    }
    var warns = [], fail = '';
    var sim = diceSim(res.orig || '', quote || '');

    if (!res.orig) warns.push('模型没回原文，无法逐字比对');
    else if (sim < 0.5) fail = '模型回的原文与命中原文对不上，这条改法不能直接用';
    else if (sim < 0.85) warns.push('模型回的原文与命中原文有出入，请自行逐字比对');

    var dOrig = digitsIn(quote), dNew = digitsIn(res.fix);
    var extra = [];
    for (var i = 0; i < dNew.length; i++) if (dOrig.indexOf(dNew[i]) < 0) extra.push(dNew[i]);
    if (extra.length) warns.push('改法里的数字与原句不同（' + extra.join('、') + '），粘贴前逐个核对');

    var lq = normCmp(quote).length, lf = normCmp(res.fix).length;
    if (lf > 400 || (lq && lf > lq * 2.5)) warns.push('改法比原文长很多，可能改到了命中句之外');

    if (/【[^】]*】/.test(res.fix)) warns.push('改法里有【】占位，粘贴前须填实');

    return { ok: !fail, fail: fail, warns: warns, origSim: Math.round(sim * 100) / 100 };
  }

  /* item: { key, id, name, levelText, legal, quote, context }
   * opts: { cfg, key, maxTokens, timeout } */
  function suggestFix(item, opts) {
    opts = opts || {};
    var cfg = opts.cfg || loadCfg();
    var gate = canUseFor(cfg, opts.key);
    if (!gate.ok) return Promise.reject(aiErr(gate.code, gate.message));
    if (!item || !item.name) return Promise.reject(aiErr('baditem', '没有可改的命中项'));

    var t0 = Date.now(), quote = suQuote(item.quote || '');
    return chat(cfg, buildSuggestionMessages(item), {
      key: opts.key,
      maxTokens: opts.maxTokens || 700,
      timeout: opts.timeout || 60000,
      temperature: 0.3
    }).then(function (txt) {
      var res = parseSuggestion(txt) || {};
      var chk = checkSuggestion(res, quote);
      return {
        ok: chk.ok,
        id: labelOf(item),
        orig: res.orig || '',
        fix: res.fix || '',
        note: res.note || '',
        fail: chk.fail,
        warns: chk.warns,
        origSim: chk.origSim,
        quote: quote,
        model: cfg.provider === 'cloud' ? (cfg.cloudModel || CLOUD_MODEL_PREF) : (cfg.model || ''),
        ms: Date.now() - t0
      };
    });
  }

  /* ---------- 语义审查（A4）：另提疑点，不给等级，默认关闭 ---------- */
  var SEM_MAX_PARTS = 10;      /* 超过 10 块就不是"审"了，建议分段 */
  var SEM_CLAUSE_CHARS = 1200; /* 单块上限，按条切完之后再收一次 */
  var SEM_PER_CLAUSE = 4;      /* 每块最多 4 条，防凑数 */

  var SEM_ASKS = [
    '是否对一方明显不利（权利义务明显失衡、单方决定权过大）',
    '是否缺少对价或救济（违约无责任、解除无路径、索赔无期限）',
    '是否与法律强制性规定冲突（免责范围、定金上限、管辖约定、格式条款）'
  ];

  var SEM_SYS = '你是合同疑点提示助手。你只提「值得人工核对」的疑点，不判等级、不下结论、不给修改方案。'
    + '硬规则：'
    + '1) 每条必须逐字引用原文片段（8–60 字，必须能在给定文本里原样找到），不得改写、不得拼接、不得翻译；'
    + '2) 只提给定文本里真实存在的问题，不许引入文本之外的假设与事实；'
    + '3) 没把握就不提，不许为凑数编疑点，没有疑点就输出空数组；'
    + '4) 不重复「条款是否缺失」这类结构性判断——那部分已由规则库覆盖。';

  /* 超长就按句切再拼，保证每块不超上限 */
  function foldToMax(s, max) {
    if (s.length <= max) return [s];
    var parts = [], buf = '', i, j, segs;
    var sents = splitSentences(s);
    for (i = 0; i < sents.length; i++) {
      segs = sents[i].length > max ? hardCut(sents[i], max) : [sents[i]];
      for (j = 0; j < segs.length; j++) {
        if (buf && (buf.length + segs[j].length) > max) { parts.push(buf); buf = ''; }
        buf += segs[j];
      }
    }
    if (buf.trim()) parts.push(buf);
    return parts;
  }

  /* 按条款标记切分：第X条 / （一） / 一、 / 1.  ；无标记就按段落顺切 */
  function splitClauses(text, maxChars) {
    maxChars = maxChars || SEM_CLAUSE_CHARS;
    var t = String(text || '').replace(/\r\n?/g, '\n').trim();
    if (!t) return [];

    var re = /(?:^|\n)\s*(第[一二三四五六七八九十百零〇\d]+条|（[一二三四五六七八九十]+）|[一二三四五六七八九十]+、|\d+[.、])/g;
    var marks = [], m;
    while ((m = re.exec(t)) !== null) marks.push(m.index);

    var out = [], i, seg;
    if (!marks.length) {
      var paras = t.split(/\n+/);
      var buf = '';
      for (i = 0; i < paras.length; i++) {
        if (!paras[i]) continue;
        var units = paras[i].length > maxChars ? foldToMax(paras[i], maxChars) : [paras[i]];
        for (var j = 0; j < units.length; j++) {
          if (buf && (buf.length + units[j].length) > maxChars) { out.push(buf); buf = ''; }
          buf += (buf ? '\n' : '') + units[j];
        }
      }
      if (buf.trim()) out.push(buf);
    } else {
      if (marks[0] > 0) {
        var pre = t.slice(0, marks[0]).trim();
        if (pre) out = out.concat(foldToMax(pre, maxChars));
      }
      for (i = 0; i < marks.length; i++) {
        seg = t.slice(marks[i], i + 1 < marks.length ? marks[i + 1] : t.length).trim();
        if (!seg) continue;
        out = out.concat(foldToMax(seg, maxChars));
      }
    }
    return out.filter(function (x) { return x.length >= 8; });
  }

  function buildSemanticMessages(part, idx, total) {
    var asks = SEM_ASKS.map(function (a, i) { return (i + 1) + '. ' + a + '？'; }).join('\n');
    var user = '下面是一份合同的第 ' + (idx + 1) + ' / ' + total + ' 块文本。请只就这一块，逐条问这三个问题：\n'
      + asks + '\n\n'
      + '文本：\n"""\n' + part + '\n"""\n\n'
      + '只输出 JSON 数组，最多 ' + SEM_PER_CLAUSE + ' 条，没有疑点就输出 []：\n'
      + '[{"quote":"逐字引用的原文片段","doubt":"疑点，一句话，不超过50字","basis":"依据，如《民法典》第 585 条；没把握就留空"}]';
    return [
      { role: 'system', content: SEM_SYS },
      { role: 'user', content: user }
    ];
  }

  function parseSemantic(raw) {
    var t = String(raw || '').trim();
    t = t.replace(/^```[a-zA-Z]*\s*/, '').replace(/```\s*$/, '').trim();

    var arr = null;
    try { arr = JSON.parse(t); } catch (e) {}
    if (!arr) {
      var a1 = t.indexOf('['), a2 = t.lastIndexOf(']');
      if (a1 >= 0 && a2 > a1) { try { arr = JSON.parse(t.slice(a1, a2 + 1)); } catch (e) {} }
    }
    if (arr && !Array.isArray(arr) && Array.isArray(arr.items)) arr = arr.items;
    if (!Array.isArray(arr)) return [];

    var out = [], i, o;
    for (i = 0; i < arr.length; i++) {
      o = arr[i];
      if (!o || typeof o !== 'object') continue;
      var q = String(o.quote || o.src || o.text || '').replace(/\s+/g, ' ').trim();
      var d = String(o.doubt || o.why || o.issue || '').replace(/\s+/g, ' ').trim();
      if (!q || !d) continue;
      out.push({
        quote: q.length > 120 ? q.slice(0, 120) : q,
        doubt: d.length > 200 ? d.slice(0, 200) + '…' : d,
        basis: String(o.basis || o.legal || o.ref || '').replace(/\s+/g, ' ').trim().slice(0, 120)
      });
    }
    return out;
  }

  /* 只留能在原文里逐字找到的疑点；找不到的一律丢弃并计数 */
  function verifySemantic(items, text) {
    var norm = normCmp(text), out = [], dropped = 0, seen = {};
    (items || []).forEach(function (it) {
      var q = String(it.quote || '').replace(/\s+/g, ' ').trim();
      var nq = normCmp(q);
      if (nq.length < 8) { dropped++; return; }
      if (norm.indexOf(nq) < 0) { dropped++; return; }
      if (seen[nq]) { dropped++; return; }
      seen[nq] = 1;
      out.push({ quote: q, doubt: it.doubt, basis: it.basis, part: it.part });
    });
    return { items: out, dropped: dropped };
  }

  /* text: 全文；opts: { cfg, key, maxParts, onProgress, maxTokens } */
  function reviewSemantics(text, opts) {
    opts = opts || {};
    var cfg = opts.cfg || loadCfg();
    var gate = canUseFor(cfg, opts.key);
    if (!gate.ok) return Promise.reject(aiErr(gate.code, gate.message));

    var parts = splitClauses(text, opts.clauseChars || SEM_CLAUSE_CHARS);
    if (!parts.length) return Promise.resolve({ ok: true, items: [], parts: 0, requests: 0, dropped: 0, fails: [], ms: 0 });
    var maxParts = Math.max(1, opts.maxParts || SEM_MAX_PARTS);
    if (parts.length > maxParts) {
      return Promise.reject(aiErr('toolong', '全文按条款切成 ' + parts.length + ' 块，超过一次审查上限 ' + maxParts
        + ' 块。疑点审查逐块收费，请分段审查，或先用规则审查筛出重点条款。'));
    }

    var items = [], fails = [], dropped = 0, requests = 0, t0 = Date.now();

    function step(n) {
      if (n >= parts.length) return Promise.resolve();
      requests++;
      if (opts.onProgress) { try { opts.onProgress(n + 1, parts.length); } catch (e) {} }
      return chat(cfg, buildSemanticMessages(parts[n], n, parts.length), {
          key: opts.key,
        maxTokens: opts.maxTokens || 900,
        timeout: opts.timeout || 60000,
        temperature: 0.2
      }).then(function (txt) {
        var got = parseSemantic(txt).map(function (x) { x.part = n + 1; return x; });
        var v = verifySemantic(got, parts[n]);
        dropped += v.dropped;
        items = items.concat(v.items);
        return step(n + 1);
      }, function (e) {
        fails.push('第 ' + (n + 1) + ' 块：' + ((e && e.message) || e));
        return step(n + 1);
      });
    }

    return step(0).then(function () {
      return {
        ok: true,
        items: items,
        parts: parts.length,
        requests: requests,
        dropped: dropped,
        fails: fails,
        ms: Date.now() - t0,
        model: cfg.provider === 'cloud' ? (cfg.cloudModel || CLOUD_MODEL_PREF) : (cfg.model || '')
      };
    });
  }

  var API = {
    presets: PRESETS,
    presetOf: presetOf,
    PROXY_URL: PROXY_URL,
    MSG: MSG,
    msgOf: msgOf,
    CLOUD_DAILY: CLOUD_DAILY,
    CLOUD_MODEL_PREF: CLOUD_MODEL_PREF,
    cloudUsedToday: cloudUsedToday,
    cloudQuota: cloudQuota,
    cloudProbe: cloudProbe,
    loadCfg: loadCfg,
    saveCfg: saveCfg,
    getKey: getKey,
    setKey: setKey,
    clearKey: clearKey,
    keyWhere: keyWhere,
    targetUrl: targetUrl,
    isLocalBase: isLocalBase,
    canUseFor: canUseFor,
    chat: chat,
    cloudChat: cloudChat,
    testConnect: testConnect,
    summarize: summarize,
    splitForSummary: splitForSummary,
    extractAnchors: extractAnchors,
    buildSummaryMessages: buildSummaryMessages,
    parseSummary: parseSummary,
    SUM_HEAD: SUM_HEAD,
    SUM_CHARS: SUM_CHARS,
    explainHits: explainHits,
    buildExplainMessages: buildExplainMessages,
    parseExplain: parseExplain,
    EXP_BATCH: EXP_BATCH,
    labelOf: labelOf,
    suggestFix: suggestFix,
    buildSuggestionMessages: buildSuggestionMessages,
    parseSuggestion: parseSuggestion,
    checkSuggestion: checkSuggestion,
    diceSim: diceSim,
    SUG_MAX_QUOTE: SUG_MAX_QUOTE,
    reviewSemantics: reviewSemantics,
    splitClauses: splitClauses,
    buildSemanticMessages: buildSemanticMessages,
    parseSemantic: parseSemantic,
    verifySemantic: verifySemantic,
    SEM_ASKS: SEM_ASKS,
    SEM_MAX_PARTS: SEM_MAX_PARTS,
    SEM_PER_CLAUSE: SEM_PER_CLAUSE
  };

  global.TijianAI = API;
  if (typeof module !== 'undefined' && module.exports) module.exports = API;
})(typeof window !== 'undefined' ? window : globalThis);
