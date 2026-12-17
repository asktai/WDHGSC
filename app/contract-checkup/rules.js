/* 合同审查规则库 · 三层结构 · 纯确定性判定（无模型参与）
 *   通用层 general  —— 63 项（A 结构 15／B 数值 10／C 高危表述 19／D 法条 3／E 一致性 7／F 法定红线 5）
 *   行业层 industry —— 9 库 62 项（食品 7／医药 6／医疗卫生 6／人力资源 7／制造业 6／新能源 6／新零售 7／建筑地产 10／新媒体 7）
 *   私有层 private  —— 使用者自建（localStorage 本地存，不上传）
 * 冲突消解：私有 > 行业 > 通用。每项返回 { hit, evidence:[], advice, level, ref, legal }
 * level: high 高风险 ★★★ / mid 中 ★★ / low 低 ★ / info 提示
 * 报告按 04-decision-rules 的三色定级；让步档默认「有条件让」，仅 A1–A5 法定强制落「不可让」
 * when(ctx) 返回 false 表示该项不适用；行业库未勾选时整库不加载
 * soft: true 表示「措辞含糊、需人工判断」，命中后归入「建议核对」折叠区，不混进确证结论
 */
(function (global) {
  'use strict';

  /* ---- threshold table: defaults below, overridable from cloud rule_config ---- */
  const TH = {
    version: 'local',
    lprMultipleWarn: 1.5,
    lprMultipleMax: 4,
    lprAnnualCap: 0.124,
    objectionDaysMin: 3,
    nonCompeteYearsMax: 2,
    trialMonthsMax: 6,
    trialSalaryRatioMin: 0.8,
    depositRatioMax: 0.2,
    leaseYearsMax: 20
  };
  const TH_KEYS = ['lprMultipleWarn', 'lprMultipleMax', 'objectionDaysMin', 'nonCompeteYearsMax',
    'trialMonthsMax', 'trialSalaryRatioMin', 'depositRatioMax', 'leaseYearsMax'];
  /* merge cloud payload into TH; invalid or missing fields keep local defaults */
  function setThresholds(obj) {
    if (!obj || typeof obj !== 'object') return TH;
    for (const k of TH_KEYS) {
      const v = obj[k];
      if (typeof v === 'number' && isFinite(v) && v >= 0) TH[k] = v;
    }
    if (typeof obj.version === 'string' && obj.version) TH.version = obj.version;
    TH.lprAnnualCap = TH.lprMultipleMax * 0.031;
    return TH;
  }

  /* ---------- 文本预处理工具 ---------- */
  const FULL = '０１２３４５６７８９ＡＢＣＤＥＦＧＨＩＪＫＬＭＮＯＰＱＲＳＴＵＶＷＸＹＺａｂｃｄｅｆｇｈｉｊｋｌｍｎｏｐｑｒｓｔｕｖｗｘｙｚ（）％．，：；';
  const HALF = '0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz()%.,:;';

  function toHalf(s) {
    let out = '';
    for (const ch of s) {
      const i = FULL.indexOf(ch);
      out += i >= 0 ? HALF[i] : ch;
    }
    return out;
  }

  const CN_NUM = { 零: 0, 一: 1, 二: 2, 两: 2, 三: 3, 四: 4, 五: 5, 六: 6, 七: 7, 八: 8, 九: 9, 十: 10, 百: 100, 千: 1000 };

  function cnToNum(str) {
    if (!str) return NaN;
    if (/^\d+(\.\d+)?$/.test(str)) return parseFloat(str);
    let total = 0, section = 0, number = 0;
    for (const ch of str) {
      if (ch in CN_NUM) {
        const v = CN_NUM[ch];
        if (v === 10 || v === 100 || v === 1000) {
          section += (number || 1) * v;
          number = 0;
        } else {
          number = v;
        }
      } else if (ch === '万') {
        total += (section + number) * 10000; section = 0; number = 0;
      } else if (ch === '亿') {
        total = (total + section + number) * 100000000; section = 0; number = 0;
      }
    }
    return total + section + number;
  }

  /* 大写金额 → 数值：先统一大写数字，再剔除非数字字符 */
  const CN_UPPER = { 壹: '一', 贰: '二', 叁: '三', 肆: '四', 伍: '五', 陆: '六', 柒: '七', 捌: '八', 玖: '九', 拾: '十', 佰: '百', 仟: '千', 两: '二' };
  function cnMoneyToNum(s) {
    let t = String(s).replace(/[壹贰叁肆伍陆柒捌玖拾佰仟两]/g, ch => CN_UPPER[ch] || ch);
    t = t.replace(/[^\d一二三四五六七八九十百千万亿.]/g, '');
    return cnToNum(t);
  }

  /* 句子级证据：截取命中所在行，并在命中片段两侧插入私有标记（\u0001…\u0002），
     渲染时转为 <mark>，这样用户能一眼看到「命中的是哪几个字」，而不是整段黑字。 */
  function evidenceOf(text, idx, len) {
    const MAX = 150;
    const lineStart = text.lastIndexOf('\n', idx) + 1;
    let lineEnd = text.indexOf('\n', idx + len);
    if (lineEnd < 0) lineEnd = text.length;
    let s = lineStart, e = lineEnd;
    if (e - s > MAX) {
      s = Math.max(lineStart, idx - 40);
      e = Math.min(lineEnd, s + MAX);
      if (e - s > MAX) s = e - MAX;
    }
    let seg = text.slice(s, e);
    const rs = idx - s, re = idx + Math.max(1, len) - s;
    if (rs >= 0 && re <= seg.length && re > rs) {
      seg = seg.slice(0, rs) + '\u0001' + seg.slice(rs, re) + '\u0002' + seg.slice(re);
    }
    seg = seg.trim();
    return (s > lineStart ? '…' : '') + seg + (e < lineEnd ? '…' : '');
  }

  /* 全文匹配，返回前 n 个证据 */
  function scan(text, re, n) {
    const out = [];
    const r = new RegExp(re.source, re.flags.includes('g') ? re.flags : re.flags + 'g');
    let m;
    while ((m = r.exec(text)) !== null) {
      out.push({ idx: m.index, text: m[0] });
      if (out.length >= (n || 3)) break;
      if (m.index === r.lastIndex) r.lastIndex++;
    }
    return out;
  }

  /* 千分位金额显示 */
  function fmtMoney(v) {
    var s = String(Math.round(v * 100) / 100);
    var p = s.split('.');
    return p[0].replace(/\B(?=(\d{3})+(?!\d))/g, ',') + (p[1] ? '.' + p[1] : '') + ' 元';
  }

  /* 关键词之后最近的一个金额（阿拉伯数字或中文大写），用于「定金 / 总价」「试用期工资」这类配对比较。
     注意：关键词可能出现在条款标题里（如「第二条 价格与定金」），其后紧跟换行——
     这种出现一律跳过，否则会抓到下一句的开头金额（曾把 30 万定金抓成 100 万总价）。 */
  function moneyAfter(text, kw, span) {
    var from = 0, idx, m, p;
    while ((idx = text.indexOf(kw, from)) >= 0) {
      p = idx + kw.length;
      from = p;
      var seg = text.slice(p, p + (span || 120));
      if (/^\s*\n/.test(seg)) continue;          /* 标题式出现，跳过 */
      seg = seg.split(/[。；]/)[0];               /* 只在本句内找 */
      var re = /([0-9][0-9,，]*(?:\.\d+)?)\s*(万)?\s*元/g;
      while ((m = re.exec(seg)) !== null) {
        var v = parseFloat(m[1].replace(/[,，]/g, '')) * (m[2] ? 10000 : 1);
        if (isFinite(v) && v > 0) return { v: v, idx: p + m.index, raw: m[0].trim() };
      }
      var re2 = /([壹贰叁肆伍陆柒捌玖拾佰仟万]{2,}|[一二三四五六七八九十百千万]{2,})\s*元/g;
      while ((m = re2.exec(seg)) !== null) {
        var v2 = cnMoneyToNum(m[1]);
        if (isFinite(v2) && v2 > 0) return { v: v2, idx: p + m.index, raw: m[0].trim() };
      }
    }
    return null;
  }

  /* ---------- 上下文构建 ---------- */
  function buildCtx(raw) {
    const text = raw.replace(/\r\n?/g, '\n');
    const half = toHalf(text);

    /* 条款切分：第X条 / 一、 / 1. / （一） */
    const clauses = [];
    const re = /(?:^|\n)\s*(第[一二三四五六七八九十百零〇\d]+条|（[一二三四五六七八九十]+）|[一二三四五六七八九十]+、|\d+[.、])/g;
    let m, marks = [];
    while ((m = re.exec(text)) !== null) marks.push({ idx: m.index, head: m[1] });
    for (let i = 0; i < marks.length; i++) {
      const start = marks[i].idx;
      const end = i + 1 < marks.length ? marks[i + 1].idx : text.length;
      clauses.push({ head: marks[i].head, body: text.slice(start, end).trim() });
    }

    /* 日期 */
    const dates = [];
    const dre = /(\d{4})\s*[年\-\/.]\s*(\d{1,2})\s*[月\-\/.]\s*(\d{1,2})\s*日?/g;
    while ((m = dre.exec(text)) !== null) {
      dates.push({ idx: m.index, y: +m[1], mo: +m[2], d: +m[3], raw: m[0] });
    }

    /* 「第X条」序号（用于跳号检查） */
    const artNos = [];
    const are = /第([一二三四五六七八九十百零〇\d]+)条/g;
    while ((m = are.exec(text)) !== null) artNos.push({ idx: m.index, raw: m[1], n: cnToNum(m[1]) });

    return { raw: text, half, clauses, dates, artNos };
  }

  /* ---------- 规则注册 ---------- */
  const RULES = [];
  function def(o) { RULES.push(o); }

  /* ===== A 结构完整性（8 项）===== */
  def({
    id: 'A1', group: 'A 结构完整性', name: '当事人信息是否完整', level: 'high',
    test(c) {
      const hasParty = /甲\s*方|乙\s*方|委托人|受托人|买受人|出卖人/.test(c.raw);
      const hasId = /统一社会信用代码|身份证(?:号|号码)|营业执照(?:号|注册号)|纳税人识别号/.test(c.raw);
      const hasAddr = /住\s*所|地\s*址|注册地址|经营地址/.test(c.raw);
      if (!hasParty) return { hit: true, evidence: [], advice: '全文未识别到甲乙方/委托人等当事人称谓，主体可能缺失' };
      const miss = [];
      if (!hasId) miss.push('证件号（统一社会信用代码/身份证号）');
      if (!hasAddr) miss.push('住所或地址');
      if (miss.length) return { hit: true, evidence: [evidenceOf(c.raw, c.raw.search(/甲\s*方|乙\s*方/), 20)], advice: '缺：' + miss.join('、') + '——主体不特定，送达与执行都会卡' };
      return { hit: false };
    }
  });
  def({
    id: 'A2', group: 'A 结构完整性', name: '标的是否明确', level: 'high',
    test(c) {
      const has = /标\s*的|服务内容|货物名称|产品名称|工作内容|项目内容|委托事项|服务范围|标的物|岗\s*位|职\s*位|工作职责|房\s*屋|房\s*号|坐\s*落|建筑面积|规格型号|服务项目/.test(c.raw);
      if (has) return { hit: false };
      return { hit: true, evidence: [], advice: '未找到标的/服务内容/工作内容等表述——标的不明，合同可能因主要条款缺失而难以履行' };
    }
  });
  def({
    id: 'A3', group: 'A 结构完整性', name: '价款与支付方式', level: 'high',
    test(c) {
      const hasMoney = /(?:人民币|价款|合同总价|总金额|报酬|服务费|货款|佣金|租金)[^。\n]{0,40}?[\d,，.]+/.test(c.raw) || /[\d,，.]+\s*元/.test(c.raw);
      const hasPay = /支\s*付|付\s*款|结\s*算|转\s*账|汇\s*款|开具发票/.test(c.raw);
      if (hasMoney && hasPay) return { hit: false };
      const miss = [];
      if (!hasMoney) miss.push('金额');
      if (!hasPay) miss.push('支付方式/时间');
      return { hit: true, evidence: [], advice: '缺：' + miss.join('、') + '——价款条款不全，催款时无据可依' };
    }
  });
  def({
    id: 'A4', group: 'A 结构完整性', name: '履行期限与交付', level: 'mid',
    test(c) {
      const has = /履行期限|交付(?:时间|日期|期限)|服务(?:期|期限)|工期|完成(?:时间|日期)|交货(?:时间|期)|租\s*赁\s*期\s*限|合同(?:期限|有效期)|合作期限/.test(c.raw)
        || /\d{4}\s*年\s*\d{1,2}\s*月\s*\d{1,2}\s*日\s*(?:前|之前)/.test(c.raw);
      if (has) return { hit: false };
      return { hit: true, evidence: [], advice: '未见明确的履行期限/交付时间——何时算违约无从判断' };
    }
  });
  def({
    id: 'A5', group: 'A 结构完整性', name: '违约责任条款', level: 'high',
    test(c) {
      if (/违\s*约(?:责任|金|条款)?/.test(c.raw)) return { hit: false };
      return { hit: true, evidence: [], advice: '全文无「违约」表述——无违约责任条款，对方违约时只能主张法定损失，举证难' };
    }
  });
  def({
    id: 'A6', group: 'A 结构完整性', name: '争议解决条款', level: 'high',
    test(c) {
      const has = /有管辖权的(?:人民)?法院|管辖法院|仲裁委员会|提交[^。\n]{0,15}仲裁|提请[^。\n]{0,15}仲裁|向[^。\n]{0,20}法院(?:提起)?(?:诉讼|起诉)|争议(?:解决)?(?:由|提交|适用)/.test(c.raw);
      if (has) return { hit: false };
      return { hit: true, evidence: [], advice: '无管辖/仲裁约定（仅在费用清单里提到「诉讼费」不算约定）——争议时按法定管辖，可能被迫去对方所在地应诉' };
    }
  });
  def({
    id: 'A7', group: 'A 结构完整性', name: '保密条款', level: 'info',
    test(c) {
      if (/保\s*密|商业秘密|不得(?:向|对外)(?:披露|泄露)/.test(c.raw)) return { hit: false };
      return { hit: true, evidence: [], advice: '未见保密条款——若涉及客户信息、报价、技术资料，建议补（涉密类合同必备）' };
    }
  });
  def({
    id: 'A8', group: 'A 结构完整性', name: '签署要件', level: 'mid',
    test(c) {
      const hasSign = /签\s*字|盖\s*章|签\s*章|签\s*署/.test(c.raw);
      const hasDate = /签(?:订|署)\s*(?:日期|时间)|年\s*月\s*日/.test(c.raw);
      const hasCopy = /一式\s*[一二三四五六七八九十\d]+\s*份|本(?:合同|协议)\s*(?:共)?\s*[一二三四五六七八九十\d]+\s*份/.test(c.raw);
      const miss = [];
      if (!hasSign) miss.push('签字/盖章位');
      if (!hasDate) miss.push('签署日期');
      if (!hasCopy) miss.push('份数');
      if (!miss.length) return { hit: false };
      return { hit: true, evidence: [], advice: '缺：' + miss.join('、') };
    }
  });
  def({
    id: 'A9', group: 'A 结构完整性', name: '通知与送达条款', level: 'mid', soft: true,
    test(c) {
      const hasNotice = /送\s*达|通\s*知|告\s*知/.test(c.raw);
      if (!hasNotice) return { hit: true, evidence: [], advice: '未见通知与送达条款——解除、催告、索赔通知无法证明已送达；诉讼中可能被迫公告送达，耗时数月' };
      const miss = [];
      if (!/(?:送达|通讯|联系|通知)\s*地址|地\s*址\s*[:：]/.test(c.raw)) miss.push('送达地址');
      if (!/(?:邮寄|快递|电子邮件|邮箱|传\s*真|短\s*信|微信|公\s*告)\s*(?:方式)?/.test(c.raw)) miss.push('送达方式');
      if (!/(?:视为|即)\s*(?:送达|收到)/.test(c.raw)) miss.push('视为送达的规则');
      if (!miss.length) return { hit: false, note: '已约定送达地址、方式与生效规则' };
      return { hit: true, evidence: [], advice: '送达条款不全，缺：' + miss.join('、') + '——通知不到对方即无法起算期限，解除通知也易被质疑' };
    }
  });
  def({
    id: 'A10', group: 'A 结构完整性', name: '附件效力约定', level: 'low', soft: true,
    when(c) { return /附\s*件|附\s*表|清\s*单|图\s*纸|技术协议/.test(c.raw); },
    test(c) {
      const hasEff = /附\s*件[^。\n]{0,30}?(?:为(?:本)?(?:合同|协议)[^。\n]{0,10}(?:组成部分|不可分割)|具有(?:同等)?(?:法律)?效力)|(?:本)?(?:合同|协议)的?附件/.test(c.raw);
      if (hasEff) return { hit: false, note: '附件效力已约定' };
      const idx = c.raw.search(/附\s*件|附\s*表|图\s*纸/);
      return { hit: true, evidence: [{ idx: idx < 0 ? 0 : idx, text: idx < 0 ? '' : evidenceOf(c.raw, idx, 8) }], advice: '出现了附件/附表/图纸，但未约定其为合同组成部分——附件内容争议时不当然具有合同效力，建议加「附件为本合同组成部分，与本合同具有同等效力」' };
    }
  });
  def({
    id: 'A11', group: 'A 结构完整性', name: '生效条件', level: 'mid',
    test(c) {
      const has = /(?:本(?:合同|协议))[^。\n]{0,30}?(?:自|经)[^。\n]{0,25}?(?:生效|起生效)|生\s*效(?:条件|日期|时间)|签(?:字|章|署)[^。\n]{0,15}(?:之日|后|起)[^。\n]{0,10}生效/.test(c.raw);
      if (has) return { hit: false };
      return { hit: true, evidence: [], advice: '未约定生效条件——是「签字即生效」「盖章即生效」还是附条件生效不明；只盖章未签字、或只签字未盖章时易生争议' };
    }
  });

  /* ===== B 数值红线（6 项）===== */
  def({
    id: 'B1', group: 'B 数值红线', name: '违约金倍数超司法上限', level: 'high',
    test(c) {
      const ev = [];
      /* LPR 倍数写法 */
      for (const m of scan(c.half, /LPR[^。\n]{0,20}?(\d+(?:\.\d+)?)\s*倍/, 5)) {
        const k = parseFloat(m.text.match(/(\d+(?:\.\d+)?)\s*倍/)[1]);
        if (k > TH.lprMultipleMax) ev.push({ idx: m.idx, text: evidenceOf(c.raw, m.idx, m.text.length), note: '约定 ' + k + ' 倍 LPR' });
      }
      /* 日利率写法：日 0.05% / 日万分之五 → 年化 */
      for (const m of scan(c.half, /日\s*(?:万分之|千分之|百分之|0?\.\d+\s*%)\s*([\d.]+)?/, 8)) {
        const seg = m.text;
        let dailyRate = null;
        let mm;
        if ((mm = seg.match(/万分之\s*([\d.]+)/))) dailyRate = parseFloat(mm[1]) / 10000;
        else if ((mm = seg.match(/千分之\s*([\d.]+)/))) dailyRate = parseFloat(mm[1]) / 1000;
        else if ((mm = seg.match(/百分之\s*([\d.]+)/))) dailyRate = parseFloat(mm[1]) / 100;
        else if ((mm = seg.match(/(0?\.\d+)\s*%/))) dailyRate = parseFloat(mm[1]) / 100;
        if (dailyRate === null || isNaN(dailyRate)) continue;
        const annual = dailyRate * 365;
        if (annual > TH.lprAnnualCap) { /* 4×LPR 现约 12.4%，超即提示复核 */
          ev.push({ idx: m.idx, text: evidenceOf(c.raw, m.idx, m.text.length), note: '按日 ' + (dailyRate * 100).toFixed(3) + '% 折算年化约 ' + (annual * 100).toFixed(1) + '%，可能超 4 倍一年期 LPR' });
        }
      }
      if (!ev.length) return { hit: false };
      return { hit: true, evidence: ev.slice(0, 3), advice: '司法保护上限为一年期 LPR 的 4 倍（《民间借贷规定》参照），超出部分可能不被支持；建议改为「以未付金额为基数，按一年期 LPR×1.5 按日计付」，上限不超过 4 倍' };
    }
  });
  def({
    id: 'B2', group: 'B 数值红线', name: '违约金口径混用', level: 'high',
    test(c) {
      const kinds = [];
      if (/万分之|千分之/.test(c.half)) kinds.push('万分/千分之');
      if (/日\s*0?\.\d+\s*%|日利率/.test(c.half)) kinds.push('日利率百分比');
      if (/LPR[^。\n]{0,8}?\d+\s*倍|\d+\s*倍\s*(?:的)?\s*LPR|LPR\s*[×xX*]\s*\d|一年期贷款市场报价利率/.test(c.half)) kinds.push('LPR 倍数');
      if (/\d+\s*%\s*(?:的)?\s*违约金|违约金[^。\n]{0,15}\d+\s*%/.test(c.half)) kinds.push('比例违约金');
      if (kinds.length < 2) return { hit: false, note: '违约金口径 ' + (kinds.length ? '仅 1 种（' + kinds[0] + '）' : '未识别到明确口径') };
      const evs = [];
      for (const m of scan(c.half, /日\s*(?:万分之|千分之|百分之|0?\.\d+\s*%)[\d.一二三四五六七八九十]*/, 2)) {
        evs.push({ idx: m.idx, text: evidenceOf(c.raw, m.idx, m.text.length), note: '口径一：' + m.text.trim() });
      }
      for (const m of scan(c.half, /LPR[^。\n]{0,8}?\d+(?:\.\d+)?\s*倍|\d+(?:\.\d+)?\s*倍\s*(?:的)?\s*LPR/, 2)) {
        evs.push({ idx: m.idx, text: evidenceOf(c.raw, m.idx, m.text.length), note: '口径二：' + m.text.trim() });
      }
      return { hit: true, evidence: evs.slice(0, 4), advice: '同一合同内出现 ' + kinds.length + ' 种违约金口径（' + kinds.join('、') + '）——并存会引发计算争议，应只保留一种' };
    }
  });
  def({
    id: 'B3', group: 'B 数值红线', name: '违约金比例偏高', level: 'mid',
    test(c) {
      const ev = [];
      for (const m of scan(c.half, /违约金[^。\n]{0,25}?(\d+(?:\.\d+)?)\s*%/, 5)) {
        const p = parseFloat(m.text.match(/(\d+(?:\.\d+)?)\s*%/)[1]);
        if (p > 30) ev.push({ idx: m.idx, text: evidenceOf(c.raw, m.idx, m.text.length), note: '约定 ' + p + '%' });
      }
      if (!ev.length) return { hit: false };
      return { hit: true, evidence: ev, advice: '违约金超过合同总额 30%，法院可依《民法典》第 585 条酌减；过高约定反而削弱可执行性' };
    }
  });
  def({
    id: 'B4', group: 'B 数值红线', name: '异议期缺失或过短', level: 'mid',
    test(c) {
      const hasAccept = /验\s*收|异\s*议|质量保证期|质保期/.test(c.raw);
      if (!hasAccept) return { hit: true, evidence: [], advice: '全文未见验收/异议条款——收货后发现问题再主张，容易被认定「已认可」' };
      const ev = [];
      for (const m of scan(c.half, /(?:异议|验收)[^。\n]{0,20}?(?:(\d+)\s*(?:个)?\s*(?:日|天|工作日))/, 5)) {
        const days = parseFloat(m.text.match(/(\d+)\s*(?:个)?\s*(?:日|天|工作日)/)[1]);
        if (days <= TH.objectionDaysMin) ev.push({ idx: m.idx, text: evidenceOf(c.raw, m.idx, m.text.length), note: '仅 ' + days + ' 日' });
      }
      if (!ev.length) return { hit: false };
      return { hit: true, evidence: ev, advice: '异议期过短（≤3 日），隐蔽瑕疵来不及发现；可按类型参考：食品 7 日、药品 15–30 日、软件 15 个工作日、工程 28 日' };
    }
  });
  def({
    id: 'B5', group: 'B 数值红线', name: '竞业限制超期或缺补偿', level: 'mid',
    test(c) {
      const m = /竞业限制/.test(c.raw);
      if (!m) return { hit: false };
      const ev = [];
      for (const mm of scan(c.half, /竞业限制[^。\n]{0,40}?(\d+)\s*年/, 3)) {
        const y = parseFloat(mm.text.match(/(\d+)\s*年/)[1]);
        if (y > TH.nonCompeteYearsMax) ev.push({ idx: mm.idx, text: evidenceOf(c.raw, mm.idx, mm.text.length), note: '约定 ' + y + ' 年' });
      }
      const hasComp = /竞业限制[^。\n]{0,80}?(?:补偿|经济补偿)|补偿[^。\n]{0,60}?竞业/.test(c.raw);
      if (!hasComp) ev.push({ idx: c.raw.search(/竞业限制/), text: evidenceOf(c.raw, c.raw.search(/竞业限制/), 30), note: '未见补偿约定' });
      if (!ev.length) return { hit: false };
      return { hit: true, evidence: ev.slice(0, 3), advice: '竞业限制最长 2 年（《劳动合同法》第 24 条），且须按月支付补偿（第 23 条）；超期部分无效，无补偿则难以执行' };
    }
  });
  def({
    id: 'B6', group: 'B 数值红线', name: '试用期超法定上限', level: 'mid',
    test(c) {
      const mm = scan(c.half, /试用期[^。\n]{0,20}?(\d+)\s*(?:个)?\s*月/, 3);
      if (!mm.length) return { hit: false };
      const ev = [];
      for (const m of mm) {
        const mo = parseFloat(m.text.match(/(\d+)\s*(?:个)?\s*月/)[1]);
        if (mo > TH.trialMonthsMax) ev.push({ idx: m.idx, text: evidenceOf(c.raw, m.idx, m.text.length), note: '约定 ' + mo + ' 个月' });
      }
      if (!ev.length) return { hit: false };
      return { hit: true, evidence: ev, advice: '试用期最长 6 个月（《劳动合同法》第 19 条，且需合同期三年以上）；超期部分违法' };
    }
  });

  /* ===== C 高危表述（6 项）===== */
  def({
    id: 'C1', group: 'C 高危表述', name: '最终解释权', level: 'high',
    test(c) {
      const ev = scan(c.raw, /.{0,30}最终解释权.{0,20}/, 3);
      if (!ev.length) return { hit: false };
      return { hit: true, evidence: ev.map(m => ({ idx: m.idx, text: m.text.trim() })), advice: '「最终解释权归本方」属典型不公平格式条款，依《民法典》第 497 条可被认定无效，且易引发投诉/处罚' };
    }
  });
  def({
    id: 'C2', group: 'C 高危表述', name: '单方变更或解除权', level: 'high',
    test(c) {
      const ev = scan(c.raw, /(?:有权|可)(?:随时|随时单方|单方|自行)[^。\n]{0,15}?(?:变更|解除|终止|调整)/, 5);
      if (!ev.length) return { hit: false };
      return { hit: true, evidence: ev.map(m => ({ idx: m.idx, text: evidenceOf(c.raw, m.idx, m.text.length) })), advice: '单方随时变更/解除权使对方履约预期落空；若确需保留，应限定触发条件、提前通知期与补偿' };
    }
  });
  def({
    id: 'C3', group: 'C 高危表述', name: '无限责任兜底', level: 'high',
    test(c) {
      const ev = scan(c.raw, /(?:赔偿|承担|补偿|支付)[^。\n]{0,12}?(?:一切|全部|所有)(?:损失|责任|后果|费用)|(?:一切|全部|所有)(?:损失|责任|后果|费用)[^。\n]{0,12}?(?:由[^。\n]{0,6}?承担|赔偿)/, 5);
      if (!ev.length) return { hit: false };
      return { hit: true, evidence: ev.map(m => ({ idx: m.idx, text: evidenceOf(c.raw, m.idx, m.text.length) })), advice: '「一切损失」无范围界定，等于放弃责任上限；建议限定为「直接损失」并设封顶' };
    }
  });
  def({
    id: 'C4', group: 'C 高危表述', name: '绝对化免责', level: 'high',
    test(c) {
      const ev = scan(c.raw, /(?:不承担任何|概不|免除一切|不負任何|不负任何)[^。\n]{0,12}?(?:责任|赔偿)/, 5);
      if (!ev.length) return { hit: false };
      return { hit: true, evidence: ev.map(m => ({ idx: m.idx, text: evidenceOf(c.raw, m.idx, m.text.length) })), advice: '绝对化免责对故意与重大过失无效（《民法典》第 506 条），写进去也不管用，反而显得条款不专业' };
    }
  });
  def({
    id: 'C5', group: 'C 高危表述', name: '自动续期无退出机制', level: 'mid',
    test(c) {
      const ev = scan(c.raw, /(?:自动续期|自动展期|自动延长|期满自动续)/, 3);
      if (!ev.length) return { hit: false };
      const hasExit = /(?:不续|终止|提前\s*\d+\s*(?:日|天)\s*(?:书面)?通知)[^。\n]{0,20}(?:续期|展期)/.test(c.raw);
      if (hasExit) return { hit: false };
      return { hit: true, evidence: ev.map(m => ({ idx: m.idx, text: evidenceOf(c.raw, m.idx, m.text.length) })), advice: '自动续期但未约定退出方式——期满后会「被动续约」；应加「任一方提前 N 日书面通知可不续」' };
    }
  });
  def({
    id: 'C6', group: 'C 高危表述', name: '损失范围失衡', level: 'mid',
    test(c) {
      const excl = /不(?:承担|赔偿)[^。\n]{0,20}?(?:间接损失|可得利益|利润损失)/.test(c.raw);
      const wide = /(?:一切|全部)(?:损失|费用)/.test(c.raw);
      if (excl && wide) {
        const idx = c.raw.search(/不(?:承担|赔偿)[^。\n]{0,20}?(?:间接损失|可得利益|利润损失)/);
        return { hit: true, evidence: [{ idx, text: evidenceOf(c.raw, idx, 30) }], advice: '一边排除间接损失、一边又要「一切损失」——范围自相矛盾，争议时按不利于起草方解释' };
      }
      return { hit: false };
    }
  });
  def({
    id: 'C7', group: 'C 高危表述', name: '单方认定权（以一方认定为准）', level: 'high',
    test(c) {
      const ev = scan(c.raw, /(?:以|由)[^。\n]{0,12}?(?:认定|确\s*认|核\s*定|计\s*量|判\s*定)[^。\n]{0,6}?为准/, 4);
      if (!ev.length) return { hit: false };
      return { hit: true, evidence: ev.map(m => ({ idx: m.idx, text: evidenceOf(c.raw, m.idx, m.text.length) })), advice: '把「认定权」单方交给一方（如「以甲方核定为准」）——争议时对方无异议机会；应改为「双方共同确认，不能确认时委托第三方检测/审计」' };
    }
  });
  def({
    id: 'C8', group: 'C 高危表述', name: '沉默即同意', level: 'mid', soft: true,
    test(c) {
      const ev = scan(c.raw, /(?:未|逾期(?:未)?|没有)[^。\n]{0,25}?(?:(?:提出|答复|回复|异议|申请)[^。\n]{0,12}?)?(?:视为|视同)[^。\n]{0,10}?(?:认可|同意|接受|无异议|放弃)/, 4);
      if (!ev.length) return { hit: false };
      return { hit: true, evidence: ev.map(m => ({ idx: m.idx, text: evidenceOf(c.raw, m.idx, m.text.length) })), advice: '「逾期未提异议即视为认可」把不作为当同意——须同时给足异议期与明确的通知方式，否则该条款易被认定不公平；建议补「书面通知 + 不少于 X 日异议期」' };
    }
  });
  def({
    id: 'C9', group: 'C 高危表述', name: '放弃主张权利', level: 'mid', soft: true,
    test(c) {
      const ev = scan(c.raw, /(?:放弃|不得再|不再)(?:向[^。\n]{0,12})?(?:主张|追\s*究|提\s*起|要\s*求)[^。\n]{0,10}?(?:权利|责任|诉讼|仲裁|赔偿|请求)?|一次性了结|不得以任何理由(?:拒付|抗辩|拒绝|主张)/, 4);
      if (!ev.length) return { hit: false };
      return { hit: true, evidence: ev.map(m => ({ idx: m.idx, text: evidenceOf(c.raw, m.idx, m.text.length) })), advice: '「放弃主张权利」「不得以任何理由抗辩」类表述——若在和解/结清语境下可能有效，但写进普通履行条款会剥夺法定救济；需看是否有对价与明确让步范围' };
    }
  });
  def({
    id: 'C10', group: 'C 高危表述', name: '税费全部转嫁一方', level: 'mid', soft: true,
    test(c) {
      if (/(?:各自|分别)[^。\n]{0,10}(?:税费|税金|承担)|税费[^。\n]{0,10}(?:各自|依法)/.test(c.raw)) return { hit: false, note: '税费已按「各自承担」约定' };
      const ev = scan(c.raw, /(?:所有|全部|一切)?(?:税\s*费|税\s*金|相关税费|各项税费)[^。\n]{0,12}?由[^。\n]{0,6}?承担/, 4);
      if (!ev.length) return { hit: false };
      return { hit: true, evidence: ev.map(m => ({ idx: m.idx, text: evidenceOf(c.raw, m.idx, m.text.length) })), advice: '「所有税费由一方承担」——若含增值税，等于在价款外再让一方承担本应由法定纳税人负担的税负；且未约定税率变化时的调整，政策一变即生争议' };
    }
  });
  def({
    id: 'C11', group: 'C 高危表述', name: '不可抗力范围过宽', level: 'mid',
    test(c) {
      const ev = scan(c.raw, /不可抗力[^。]{0,100}?(?:政策(?:变化|调整|变动)|市场(?:变化|行情|波动|价格)|上级(?:指示|要求|决定)|第三方原因|汇率(?:变化|波动))/, 4);
      if (!ev.length) return { hit: false };
      return { hit: true, evidence: ev.map(m => ({ idx: m.idx, text: evidenceOf(c.raw, m.idx, m.text.length) })), advice: '把「政策变化／市场行情／上级指示／第三方原因」算作不可抗力——等于给商业风险开了免责口子；不可抗力限于「不能预见、不能避免且不能克服」（《民法典》第 180 条）' };
    }
  });
  def({
    id: 'C12', group: 'C 高危表述', name: '背靠背付款（以收到上家款项为付款前提）', level: 'high',
    test(c) {
      const ev = scan(c.raw, /(?:收\s*到|取\s*得|获\s*得)[^。\n]{0,25}?(?:业\s*主|发包人|建设单位|甲\s*方|第三方|上\s*家|总\s*包)[^。\n]{0,20}?(?:支\s*付|付\s*款|款\s*项|货\s*款|回\s*款|工程款|到\s*账)[^。\n]{0,15}?(?:后|再|之日)|(?:待|在)[^。\n]{0,20}?款项[^。\n]{0,10}?到账后/, 4);
      if (!ev.length) return { hit: false };
      return { hit: true, evidence: ev.map(m => ({ idx: m.idx, text: evidenceOf(c.raw, m.idx, m.text.length) })), advice: '「收到上家款项后再付」属背靠背条款——大型企业与中小企业之间，此类约定已被《最高人民法院关于大型企业与中小企业约定以第三方支付款项为付款前提条款效力问题的批复》（2024）认定无效；即便非该情形，也应设付款最长期限' };
    }
  });

  /* ===== D 法条核验（3 项，需 laws 数据）===== */
  def({
    id: 'D1', group: 'D 法条核验', name: '引用的法条是否在库', level: 'high',
    needLaws: true,
    test(c, laws) {
      const cites = [];
      const re = /《([^》]{2,30})》\s*第\s*([一二三四五六七八九十百零〇\d]+)\s*条/g;
      let m;
      while ((m = re.exec(c.raw)) !== null) cites.push({ idx: m.index, law: m[1], no: String(cnToNum(m[2])) });
      if (!cites.length) return { hit: false, note: '全文未引用具体法条' };
      const miss = [];
      for (const k of cites) {
        const arts = laws.laws[k.law];
        if (!arts) { miss.push({ idx: k.idx, text: evidenceOf(c.raw, k.idx, k.text.length), note: '库内无《' + k.law + '》' }); continue; }
        if (!arts[k.no]) miss.push({ idx: k.idx, text: evidenceOf(c.raw, k.idx, k.text.length), note: '《' + k.law + '》无第 ' + k.no + ' 条（库内 906 条中未见）' });
      }
      if (!miss.length) return { hit: false, note: '引用 ' + cites.length + ' 处法条，全部在库' };
      return { hit: true, evidence: miss.slice(0, 5), advice: '引用了库内没有的条号——可能是条号写错、或该法未收录；不得凭记忆引用，须核对现行文本' };
    }
  });
  def({
    id: 'D2', group: 'D 法条核验', name: '引用原文是否与库一致', level: 'mid',
    needLaws: true,
    test(c, laws) {
      const ev = [];
      const re = /《([^》]{2,30})》\s*第\s*([一二三四五六七八九十百零〇\d]+)\s*条规定?[「“"]([^」”"]{10,})[」”"]/g;
      let m;
      while ((m = re.exec(c.raw)) !== null) {
        const arts = laws.laws[m[1]];
        const no = String(cnToNum(m[2]));
        if (!arts || !arts[no]) continue;
        const lib = (arts[no].t || '').replace(/[，。；：、\s]/g, '');
        const quoted = m[3].replace(/[，。；：、\s]/g, '');
        if (!quoted.length) continue;
        const short = Math.min(lib.length, quoted.length);
        let same = 0;
        for (let i = 0; i < short; i++) if (lib[i] === quoted[i]) same++;
        const ratio = same / quoted.length;
        if (ratio < 0.9) ev.push({ idx: m.index, text: evidenceOf(c.raw, m.index, 60), note: '与库内原文差异较大（相似度 ' + (ratio * 100).toFixed(0) + '%）' });
      }
      if (!ev.length) return { hit: false, note: '未发现「引号直引」与库内原文不符' };
      return { hit: true, evidence: ev.slice(0, 3), advice: '直引条文与库内原文不一致——可能引了旧版、删改或拼接；引用法条应逐字照录现行文本' };
    }
  });
  def({
    id: 'D3', group: 'D 法条核验', name: '法条版本时效', level: 'info',
    needLaws: true,
    test(c, laws) {
      const metas = laws.meta || {};
      const rows = Object.keys(metas).map(k => k + '（' + (metas[k].version || '') + '，' + (metas[k].effective || '') + ' 施行）');
      const cited = new Set();
      const re = /《([^》]{2,30})》/g;
      let m;
      while ((m = re.exec(c.raw)) !== null) if (metas[m[1]]) cited.add(m[1]);
      if (!cited.size) return { hit: false, note: '未点名库内法律，无版本可核' };
      return { hit: false, note: '涉及 ' + [...cited].join('、') + '；库内版本：' + rows.filter(r => [...cited].some(x => r.startsWith(x))).join('｜') + '。落锤前仍应以现行有效版本复核' };
    }
  });

  /* ===== E 一致性（4 项）===== */
  def({
    id: 'E1', group: 'E 一致性', name: '金额大小写是否一致', level: 'mid',
    test(c) {
      const ev = [];
      const re = /(?:人民币)?\s*([0-9][0-9,，]*(?:\.\d+)?)\s*元[^。\n]{0,6}?[（(]\s*(?:大写|人民币大写)\s*[:：]?\s*([^)）]{2,40})[)）]/g;
      let m;
      while ((m = re.exec(c.raw)) !== null) {
        const num = parseFloat(m[1].replace(/[,，]/g, ''));
        const cn = cnMoneyToNum(m[2]);
        if (!isNaN(cn) && Math.abs(cn - num) > 0.01) {
          ev.push({ idx: m.index, text: m[0].slice(0, 80), note: '小写 ' + num + ' vs 大写约 ' + cn });
        }
      }
      if (!ev.length) return { hit: false, note: '未发现大小写不一致（或未采用「大写」写法）' };
      return { hit: true, evidence: ev.slice(0, 3), advice: '金额大小写不一致——司法实践中通常以大写为准，但争议本身即可被利用；应逐处校正' };
    }
  });
  def({
    id: 'E2', group: 'E 一致性', name: '日期逻辑', level: 'mid',
    test(c) {
      const ds = c.dates;
      if (ds.length < 2) return { hit: false, note: '日期不足两处，无法比对' };
      const ev = [];
      const signIdx = c.raw.search(/签(?:订|署)\s*(?:日期|时间|于)/);
      if (signIdx > -1) {
        const near = ds.filter(d => Math.abs(d.idx - signIdx) < 120);
        const sign = near[0];
        if (sign) {
          for (const d of ds) {
            if (d === sign) continue;
            const a = sign.y * 10000 + sign.mo * 100 + sign.d;
            const b = d.y * 10000 + d.mo * 100 + d.d;
            if (b > a && /生\s*效/.test(c.raw.slice(Math.max(0, c.raw.lastIndexOf('生效', d.idx)), d.idx + 10))) {
              ev.push({ idx: d.idx, text: evidenceOf(c.raw, d.idx, 30), note: '生效日 ' + d.raw + ' 晚于签署日 ' + sign.raw });
            }
          }
        }
      }
      const bad = ds.filter(d => d.mo < 1 || d.mo > 12 || d.d < 1 || d.d > 31);
      for (const d of bad) ev.push({ idx: d.idx, text: d.raw, note: '非法日期' });
      if (!ev.length) return { hit: false };
      return { hit: true, evidence: ev.slice(0, 3), advice: '日期存在逻辑矛盾——生效日晚于签署日属常见（可约定），但若履行期早于签署日则明显有误，须逐处核' };
    }
  });
  def({
    id: 'E3', group: 'E 一致性', name: '当事人称谓混用', level: 'low',
    test(c) {
      const sets = [
        ['甲方', '买方', '采购方', '委托方', '发包方'],
        ['乙方', '卖方', '供货方', '受托方', '承包方']
      ];
      const ev = [];
      for (const set of sets) {
        const used = set.filter(x => c.raw.includes(x));
        if (used.length >= 3) ev.push({ idx: c.raw.search(new RegExp(used[1])), text: '同时出现：' + used.join('、'), note: '' });
      }
      if (!ev.length) return { hit: false };
      return { hit: true, evidence: ev, advice: '同一当事方用了多种称谓——易被解释为不同主体或多方关系；应全文统一并在首部定义简称' };
    }
  });
  def({
    id: 'E4', group: 'E 一致性', name: '条款编号是否连续', level: 'low',
    test(c) {
      const ns = c.artNos.filter(a => a.n > 0).map(a => a.n);
      if (ns.length < 4) return { hit: false, note: '条号不足 4 处，不做连续性检查' };
      const uniq = [...new Set(ns)];
      const gaps = [];
      for (let i = 1; i < uniq.length; i++) {
        if (uniq[i] - uniq[i - 1] > 1) gaps.push(uniq[i - 1] + '→' + uniq[i]);
      }
      if (!gaps.length) return { hit: false, note: '条号 ' + uniq[0] + '–' + uniq[uniq.length - 1] + ' 连续' };
      return { hit: true, evidence: [{ idx: 0, text: '断号：' + gaps.join('、') }], advice: '条号不连续——可能漏页、漏条，或被删改过；核对原件完整性' };
    }
  });

  /* ===== F 法定红线（5 项：条文直接给了数值上限/下限）===== */
  def({
    id: 'F1', group: 'F 法定红线', name: '定金超过标的额 20%', level: 'high',
    when(c) { return /定\s*金/.test(c.raw); },
    test(c) {
      const dep = moneyAfter(c.raw, '定金', 220);
      if (!dep) return { hit: false, note: '提及定金但未写具体金额，无法核算比例' };
      let total = null;
      for (const k of ['合同总价', '合同总金额', '总价款', '合同价款', '标的额', '总金额', '租金总额', '租赁总额', '合同总额']) {
        const t = moneyAfter(c.raw, k, 120);
        if (t && t.v > 0) { total = t; break; }
      }
      if (!total) {
        return { hit: true, evidence: [{ idx: dep.idx, text: evidenceOf(c.raw, dep.idx, dep.raw.length), note: '定金 ' + fmtMoney(dep.v) + '，未找到合同总价' }], soft: true, advice: '约定了定金但文中没有合同总价，无法核 20% 上限——请人工核对：定金不得超过主合同标的额的 20%（《民法典》第 586 条）' };
      }
      const r = dep.v / total.v;
      if (r <= TH.depositRatioMax + 0.001) return { hit: false, note: '定金 ' + fmtMoney(dep.v) + ' / 总价 ' + fmtMoney(total.v) + ' ≈ ' + (r * 100).toFixed(1) + '%，未超 20%' };
      return { hit: true, evidence: [{ idx: dep.idx, text: evidenceOf(c.raw, dep.idx, dep.raw.length), note: '定金 ' + fmtMoney(dep.v) + ' / 总价 ' + fmtMoney(total.v) + ' ≈ ' + (r * 100).toFixed(1) + '%，超 20%' }], advice: '定金超过标的额 20% 的部分不产生定金效力（《民法典》第 586 条）——不能按定金罚则双倍返还/没收，只能按预付款处理；建议拆为「20% 定金 + 余款预付款」并分别写明后果' };
    }
  });
  def({
    id: 'F2', group: 'F 法定红线', name: '租赁期限超过 20 年', level: 'high',
    when(c) { return /租\s*赁|出\s*租|承\s*租/.test(c.raw); },
    test(c) {
      const ev = [];
      for (const m of scan(c.half, /租(?:赁)?(?:期限|期)[^。\n]{0,10}?(?:共|合计|总计|为)\s*(\d{1,2})\s*年/, 3)) {
        const y = parseFloat(m.text.match(/(\d+)\s*年/)[1]);
        if (y > TH.leaseYearsMax) ev.push({ idx: m.idx, text: evidenceOf(c.raw, m.idx, m.text.length), note: '约定 ' + y + ' 年' });
      }
      const ds = c.dates;
      for (let i = 0; i + 1 < ds.length; i++) {
        const a = ds[i], b = ds[i + 1];
        const ya = a.y + (a.mo - 1) / 12 + (a.d - 1) / 365;
        const yb = b.y + (b.mo - 1) / 12 + (b.d - 1) / 365;
        if (yb - ya > TH.leaseYearsMax + 0.1 && /租/.test(c.raw.slice(Math.max(0, a.idx - 80), a.idx))) {
          ev.push({ idx: a.idx, text: a.raw + ' 至 ' + b.raw + '（约 ' + (yb - ya).toFixed(1) + ' 年）', note: '起止日期跨度超 20 年' });
        }
      }
      if (!ev.length) return { hit: false, note: '未见超 20 年的租赁期限' };
      return { hit: true, evidence: ev.slice(0, 3), advice: '租赁期限超过 20 年（《民法典》第 705 条），超过部分无效；需长期使用时改为「20 年 + 到期优先续租/续期选择权」，或分期签' };
    }
  });
  def({
    id: 'F3', group: 'F 法定红线', name: '服务期违约金超过培训费', level: 'mid',
    when(c) { return /服\s*务\s*期/.test(c.raw); },
    test(c) {
      const pen = moneyAfter(c.raw, '违约金', 120);
      const fee = moneyAfter(c.raw, '培训费', 120) || moneyAfter(c.raw, '培训费用', 120);
      if (!pen) return { hit: false, note: '服务期条款未见违约金数额' };
      if (!fee) return { hit: true, soft: true, evidence: [{ idx: pen.idx, text: evidenceOf(c.raw, pen.idx, pen.raw.length), note: '违约金 ' + fmtMoney(pen.v) + '，未找到培训费金额' }], advice: '约定服务期违约金但未写培训费金额——法定上限是「不得超过用人单位提供的培训费用」（《劳动合同法》第 22 条），无培训费数额则上限无从计算，需人工核对' };
      if (pen.v <= fee.v * 1.001) return { hit: false, note: '违约金 ' + fmtMoney(pen.v) + ' ≤ 培训费 ' + fmtMoney(fee.v) };
      return { hit: true, evidence: [{ idx: pen.idx, text: evidenceOf(c.raw, pen.idx, pen.raw.length), note: '违约金 ' + fmtMoney(pen.v) + ' > 培训费 ' + fmtMoney(fee.v) }], advice: '服务期违约金超过培训费用（《劳动合同法》第 22 条）——超出部分无效；且须按未履行服务期比例分摊，不能一口价' };
    }
  });
  def({
    id: 'F4', group: 'F 法定红线', name: '试用期工资低于转正工资 80%', level: 'mid',
    when(c) { return /试\s*用\s*期/.test(c.raw); },
    test(c) {
      const p = moneyAfter(c.raw, '试用期工资', 120) || moneyAfter(c.raw, '试用期', 120);
      const f = moneyAfter(c.raw, '转正后工资', 120) || moneyAfter(c.raw, '转正工资', 120) || moneyAfter(c.raw, '正式工资', 120) || moneyAfter(c.raw, '转正', 120);
      if (!p) return { hit: false, note: '试用期条款未写工资数额' };
      if (!f) return { hit: true, evidence: [{ idx: p.idx, text: evidenceOf(c.raw, p.idx, p.raw.length), note: '试用期 ' + fmtMoney(p.v) + '，未找到转正后工资' }], soft: true, advice: '只写了试用期工资、没写转正后工资——无法核「不低于本单位相同岗位最低档工资或劳动合同约定工资的 80%」（《劳动合同法》第 20 条），需人工核对' };
      const r = p.v / f.v;
      if (r >= TH.trialSalaryRatioMin) return { hit: false, note: '试用期 ' + fmtMoney(p.v) + ' / 转正 ' + fmtMoney(f.v) + ' ≈ ' + (r * 100).toFixed(0) + '%，不低于 80%' };
      return { hit: true, evidence: [{ idx: p.idx, text: evidenceOf(c.raw, p.idx, p.raw.length), note: '试用期 ' + fmtMoney(p.v) + ' / 转正 ' + fmtMoney(f.v) + ' ≈ ' + (r * 100).toFixed(0) + '%，低于 80%' }], advice: '试用期工资低于转正工资的 80%（《劳动合同法》第 20 条），且不得低于当地最低工资标准；差额部分员工可主张补足' };
    }
  });
  def({
    id: 'F5', group: 'F 法定红线', name: '保修期低于法定下限', level: 'mid',
    when(c) { return /保\s*修|商品(?:房|住宅)|竣工验收/.test(c.raw); },
    test(c) {
      const ev = [];
      for (const m of scan(c.half, /(?:防水|渗\s*漏|屋\s*面|卫生间|外墙面)[^。\n]{0,20}?(\d+)\s*年/, 3)) {
        const y = parseFloat(m.text.match(/(\d+)\s*年/)[1]);
        if (y < 5) ev.push({ idx: m.idx, text: evidenceOf(c.raw, m.idx, m.text.length), note: '防水约定 ' + y + ' 年（法定 ≥5 年）' });
      }
      for (const m of scan(c.half, /(?:给排水|管\s*道|电气管线|设备安装|装修工程)[^。\n]{0,20}?(\d+)\s*年/, 3)) {
        const y = parseFloat(m.text.match(/(\d+)\s*年/)[1]);
        if (y < 2) ev.push({ idx: m.idx, text: evidenceOf(c.raw, m.idx, m.text.length), note: '管道/电气约定 ' + y + ' 年（法定 ≥2 年）' });
      }
      for (const m of scan(c.half, /(?:供热|供冷|采暖)[^。\n]{0,20}?(\d+)\s*个?\s*(?:采暖期|供冷期)/, 2)) {
        const n = parseFloat(m.text.match(/(\d+)\s*个/)[1]);
        if (n < 2) ev.push({ idx: m.idx, text: evidenceOf(c.raw, m.idx, m.text.length), note: '供热/供冷约定 ' + n + ' 个期（法定 ≥2 个）' });
      }
      if (!ev.length) return { hit: false, note: '未见低于法定下限的保修期' };
      return { hit: true, evidence: ev.slice(0, 3), advice: '保修期低于法定最低标准（《建设工程质量管理条例》第 40 条：防水 5 年、供热供冷 2 个采暖期/供冷期、管道与电气 2 年、主体结构为设计使用年限）——低于部分无效，且不能以「已过保修期」抗辩' };
    }
  });
  /* ==================================================================
   * 三层规则库结构
   *   通用层 general  —— 跨文档跨行业，永远加载（对应 core/01 的 A–X 组）
   *   行业层 industry —— 9 个行业包，勾选/自动识别后加载（对应 industries/）
   *   私有层 private  —— 使用者自建内控口径，优先级最高（对应 private/）
   * 冲突消解：私有 > 行业 > 通用；私有项以 override 压制被覆盖的库内规则
   * 判定仍全部为确定性判定（无模型参与）
   * ================================================================== */

  const LAYERS = { general: '通用层', industry: '行业层', private: '私有层' };

  /* 现有 41 项通用项 → 库内定位与法律依据（[规则ID, 法条条号]）
   * 只放 ID 与条号，不放通用库的标准立场与标准话术原文 */
  const REF = {
    A1: ['E2', '《民法典》第 470 条'],
    A2: ['A1', '《民法典》第 596 条'],
    A3: ['M1', '《民法典》第 470 条'],
    A4: ['T2', '《民法典》第 470、511 条'],
    A5: ['P2', '《民法典》第 577、585 条'],
    A6: ['J5', '《民事诉讼法》第 35 条'],
    A7: ['C1', '《民法典》第 501 条'],
    A8: ['S2', '《民法典》第 490、502 条'],
    A9: ['N1', '《民法典》第 137 条'],
    A10: ['B11', '《民法典》第 470 条'],
    A11: ['B11', '《民法典》第 502 条'],
    B1: ['P1', '《民法典》第 585 条；一年期 LPR 的 4 倍司法上限'],
    B2: ['M5', '《民法典》第 585 条'],
    B3: ['P2', '《民法典》第 585 条第 2 款'],
    B4: ['V2', '《民法典》第 620–622 条'],
    B5: ['hr-3', '《劳动合同法》第 23、24 条'],
    B6: ['hr-7', '《劳动合同法》第 19 条'],
    C1: ['X1', '《民法典》第 498 条'],
    C2: ['T3', '《民法典》第 563、565 条'],
    C3: ['L3', '《民法典》第 584 条'],
    C4: ['L2', '《民法典》第 506 条'],
    C5: ['T1', '《民法典》第 734 条'],
    C6: ['L2', '《民法典》第 584 条'],
    C7: ['X1', '《民法典》第 496、497 条'],
    C8: ['V2', '《民法典》第 621 条'],
    C9: ['L2', '《民法典》第 506 条'],
    C10: ['K2', '《民法典》第 470 条'],
    C11: ['L4', '《民法典》第 590 条'],
    C12: ['P3', '《保障中小企业款项支付条例》第 9 条'],
    D1: ['法定', '引用法条须与现行有效文本一致'],
    D2: ['法定', '引用法条须与现行有效文本一致'],
    D3: ['法定', '引用法条须现行有效'],
    E1: ['W4', '《民法典》第 470 条'],
    E2: ['X3', '—'],
    E3: ['W5', '—'],
    E4: ['W6', '—'],
    F1: ['M2', '《民法典》第 586 条'],
    F2: ['T2', '《民法典》第 705 条'],
    F3: ['法定', '《劳动合同法》第 22 条'],
    F4: ['hr-7', '《劳动合同法》第 20 条'],
    F5: ['re-11', '《建设工程质量管理条例》第 40 条']
  };

  /* 文本小工具 */
  function hasAny(s, words) { return words.some(w => s.indexOf(w) >= 0); }

  /* 统一社会信用代码校验（GB 32100-2015）：18 位、字符集、校验位 */
  const USCC_CS = '0123456789ABCDEFGHJKLMNPQRTUWXY';
  const USCC_W = [1, 3, 9, 27, 19, 26, 16, 17, 20, 29, 25, 13, 8, 24, 10, 30, 28];
  function usccCheck(code) {
    if (!/^[0-9A-HJ-NPQRTUWXY]{18}$/.test(code)) return false;
    let sum = 0;
    for (let i = 0; i < 17; i++) {
      const v = USCC_CS.indexOf(code[i]);
      if (v < 0) return false;
      sum += v * USCC_W[i];
    }
    let c = 31 - (sum % 31);
    if (c === 31) c = 0;
    return USCC_CS[c] === code[17];
  }

  /* ===== 通用层·补强（22 项，按通用库 ID 溯源）===== */

  def({
    id: 'A12', group: 'A 结构完整性', name: '统一社会信用代码格式或校验位不通过', level: 'mid', ref: 'E2', legal: 'GB 32100-2015',
    when(c) { return /统一社会信用代码/.test(c.raw); },
    test(c) {
      const ev = [];
      const re = /统一社会信用代码[：:\s]*([0-9A-Z]{15,20})/g;
      let m;
      while ((m = re.exec(c.raw)) !== null) {
        if (!usccCheck(m[1])) ev.push({ idx: m.index, text: evidenceOf(c.raw, m.index, m[0].length), note: '校验位不通过：' + m[1] });
      }
      if (!ev.length) return { hit: false, note: '信用代码格式核验通过' };
      return { hit: true, soft: true, evidence: ev, advice: '统一社会信用代码不符合 GB 32100 的 18 位编码或校验位规则——主体识别会失败；抄录错误常见于营业执照转写，务必与原件逐位核对（《民法典》第 470 条要求主体明确）' };
    }
  });

  def({
    id: 'A13', group: 'A 结构完整性', name: '未约定发票类型与税率', level: 'mid', ref: 'K1', legal: '《发票管理办法》第 19、21 条',
    when(c) { return /（?:价款|金额|总价|服务费|货款）/.test(c.raw); },
    test(c) {
      const hasInvoice = /发\s*票/.test(c.raw);
      if (!hasInvoice) return { hit: true, evidence: [], advice: '全文未约定发票义务——无票不能付款、不能抵扣；应写明「乙方开具增值税【专用/普通】发票，税率 __%」并挂接付款节点' };
      if (/税率|税\s*点|专\s*用\s*发\s*票|增\s*值\s*税/.test(c.raw)) return { hit: false, note: '已约定发票类型或税率' };
      return { hit: true, soft: true, evidence: [], advice: '有发票条款但未写类型与税率——专票与普票、几个点，直接影响进项抵扣与结算；应写明「增值税专用发票，适用税率 __%」' };
    }
  });

  def({
    id: 'A14', group: 'A 结构完整性', name: '约定向个人账户付款', level: 'high', ref: 'K3', legal: '《发票管理办法》第 21 条',
    test(c) {
      const ev = scan(c.raw, /(?:私[户账卡]|个人(?:账户|银行卡|卡)|法定代表人个人|打入个人|付至个人)/, 3);
      if (!ev.length) return { hit: false };
      return { hit: true, evidence: ev.map(m => ({ idx: m.idx, text: evidenceOf(c.raw, m.idx, m.text.length) })), advice: '约定向个人账户收付款——三流不一致，进项抵扣与款项性质都会被质疑，还可能牵出虚开与税务风险；应改为对公账户，确需第三方代收代付须有盖章书面指令' };
    }
  });

  def({
    id: 'A15', group: 'A 结构完整性', name: '担保未写明保证方式', level: 'high', ref: 'G1', legal: '《民法典》第 686 条',
    when(c) { return /担\s*保|保\s*证\s*人|保\s*证\s*函|连\s*带/.test(c.raw); },
    test(c) {
      if (/连带(?:责任)?保证|连带责任|连带清偿/.test(c.raw)) return { hit: false, note: '已约定连带责任' };
      return { hit: true, evidence: [], advice: '有担保/保证约定但未写明「连带责任保证」——《民法典》第 686 条规定未约定或约定不明时按一般保证处理，保证人享有先诉抗辩权，你必须先诉主债务人才能追保证人' };
    }
  });

  def({
    id: 'A16', group: 'A 结构完整性', name: '未约定维权费用承担', level: 'mid', ref: 'J6', legal: '《民法典》第 584 条',
    when(c) { return /违\s*约|争\s*议|诉\s*讼|仲\s*裁/.test(c.raw); },
    test(c) {
      if (/律师费|诉讼费|保全费|维权费用|实现债权的费用/.test(c.raw)) return { hit: false, note: '已约定维权费用承担' };
      return { hit: true, soft: true, evidence: [], advice: '未约定律师费、诉讼费、保全费等维权费用由违约方承担——按一般规则这些费用需自行负担；应加一句「因一方违约致对方维权产生的诉讼费、律师费、保全费、保全保险费、公证费、鉴定费、差旅费、执行费等由违约方承担」' };
    }
  });

  def({
    id: 'A17', group: 'A 结构完整性', name: '管辖写「原告方所在地」', level: 'mid', ref: 'J1', legal: '《民事诉讼法》第 35 条',
    test(c) {
      const ev = scan(c.raw, /原告(?:方)?(?:所在地|住所地)/, 3);
      if (!ev.length) return { hit: false };
      const hasFix = /以起诉时(?:原告)?住所地为准|起诉时原告/.test(c.raw);
      if (hasFix) return { hit: false, note: '已加「以起诉时原告住所地为准」，不确定性问题已锁定' };
      return { hit: true, evidence: ev.map(m => ({ idx: m.idx, text: evidenceOf(c.raw, m.idx, m.text.length) })), advice: '约定「原告方所在地」管辖——起诉前谁是原告并不确定，属约定不明，有被认定无效、回归法定管辖的风险；若确需退让，须缀「以起诉时原告住所地为准」' };
    }
  });

  def({
    id: 'A18', group: 'A 结构完整性', name: '成果权属「共有」或限制「非商业性」', level: 'high', ref: 'I1', legal: '《著作权法》第 14、19 条',
    when(c) { return /著作权|知识产权|成\s*果|设\s*计|文\s*案|素\s*材|源\s*文\s*件/.test(c.raw); },
    test(c) {
      const ev = scan(c.raw, /(?:共同共有|双方共有|共同所有|共有)[^。\n]{0,20}(?:著作权|知识产权|成果|版权)|非商业性|不得用于商业|仅限非商业/, 4);
      if (!ev.length) return { hit: false };
      return { hit: true, evidence: ev.map(m => ({ idx: m.idx, text: evidenceOf(c.raw, m.idx, m.text.length) })), advice: '成果「共有」＋「非商业性」限制是最贵的两个坑：共有意味着处分需对方同意，非商业性把你自己的商业使用锁死。应改为「归我方单独所有，或我方享有独占、可转授权、永久、全平台的商业使用权」' };
    }
  });

  def({
    id: 'A19', group: 'A 结构完整性', name: '未约定诉讼/仲裁送达地址', level: 'low', ref: 'N6', legal: '《民事诉讼法》第 87–92 条',
    when(c) { return /送\s*达|通\s*知/.test(c.raw); },
    test(c) {
      if (/诉讼[^。\n]{0,10}(?:送达|文书)|仲裁[^。\n]{0,10}送达|执行[^。\n]{0,10}送达/.test(c.raw)) return { hit: false, note: '已约定诉讼/仲裁送达地址' };
      return { hit: true, soft: true, evidence: [], advice: '有送达条款但未写明该地址同时适用于诉讼、仲裁与执行程序——加了这一句能大幅降低「公告送达」「找不到人」的风险，成本几乎为零' };
    }
  });

  def({
    id: 'A20', group: 'A 结构完整性', name: '签署日期缺失', level: 'mid', ref: 'S2', legal: '《民法典》第 490 条',
    test(c) {
      if (/签(?:订|署)日期|签订时间|签署时间|\d{4}\s*年\s*\d{1,2}\s*月\s*\d{1,2}\s*日/.test(c.raw)) return { hit: false, note: '有签署日期' };
      return { hit: true, evidence: [], advice: '未见签署日期——生效时点、期限起算、诉讼时效都会因此争议；应加「双方签署日期」栏，并以最后签署日为生效日' };
    }
  });

  def({
    id: 'B7', group: 'B 数值红线', name: '定金与违约金并用', level: 'high', ref: 'M3', legal: '《民法典》第 588 条',
    when(c) { return /定\s*金/.test(c.raw) && /违\s*约\s*金/.test(c.raw); },
    test(c) {
      const ev = scan(c.raw, /定\s*金/, 2).concat(scan(c.raw, /违\s*约\s*金/, 2));
      if (/择一|二者?选一|不得并用|仅(?:可|得)(?:主张|适用)其一/.test(c.raw)) return { hit: false, note: '已约定择一适用' };
      return { hit: true, evidence: ev.map(m => ({ idx: m.idx, text: evidenceOf(c.raw, m.idx, m.text.length) })), advice: '同一合同同时约定定金罚则与违约金而未写「择一适用」——按《民法典》第 588 条守约方只能选择其一，写了并存容易让对方在争议时主张重复计算；建议明示「定金与违约金并存时择一适用」' };
    }
  });

  def({
    id: 'B8', group: 'B 数值红线', name: '利息/违约金/资金占用费重复计收', level: 'high', ref: 'M5', legal: '《民法典》第 585 条',
    test(c) {
      const kinds = [];
      if (/资金占用费/.test(c.raw)) kinds.push('资金占用费');
      if (/逾\s*期[^。\n]{0,8}利\s*息|利\s*息/.test(c.raw)) kinds.push('利息');
      if (/违\s*约\s*金/.test(c.raw)) kinds.push('违约金');
      if (kinds.length < 3) return { hit: false, note: '重复计收口径未同时出现（' + (kinds.join('＋') || '无') + '）' };
      if (/只(?:保留|计|收取)一种|不得同时|择一/.test(c.raw)) return { hit: false, note: '已明示只保留一种口径' };
      const ev = scan(c.raw, /资金占用费/, 2);
      return { hit: true, evidence: ev.map(m => ({ idx: m.idx, text: evidenceOf(c.raw, m.idx, m.text.length) })), advice: '同一逾期责任同时出现「利息＋违约金＋资金占用费」三种计收口径——叠加后年化常远超司法上限，超出部分不被支持；应只保留一种（如按一年期 LPR×1.5 计）' };
    }
  });

  def({
    id: 'B9', group: 'B 数值红线', name: '全额预付或发货前付清', level: 'high', ref: 'P3', legal: '《民法典》第 525、526 条',
    test(c) {
      const ev = scan(c.raw, /预付(?:款)?[^。\n]{0,8}100%|一次性(?:全额)?(?:付清|支付)|发货前[^。\n]{0,8}付清|先款后货|付款后(?:再)?(?:发货|交付|服务)/, 4);
      if (!ev.length) return { hit: false };
      return { hit: true, evidence: ev.map(m => ({ idx: m.idx, text: evidenceOf(c.raw, m.idx, m.text.length) })), advice: '约定全额预付或先款后货——一旦对方不履行，你只剩追款一条路，先履行抗辩权与质保金全部丧失；应改为「预付不超过 30%–50%，余款验收合格后凭票支付，预留 5%–10% 质保金」' };
    }
  });

  def({
    id: 'B10', group: 'B 数值红线', name: '付款节点未挂验收', level: 'mid', ref: 'P4', legal: '《民法典》第 626 条',
    when(c) { return /付\s*款|价\s*款|结\s*算/.test(c.raw) && /验\s*收|交\s*付/.test(c.raw); },
    test(c) {
      if (/验收(?:合格)?[^。\n]{0,12}(?:后|之日起)[^。\n]{0,12}(?:付款|支付)|(?:付款|支付)[^。\n]{0,12}验收(?:合格)?后/.test(c.raw)) return { hit: false, note: '付款已挂验收' };
      return { hit: true, soft: true, evidence: [], advice: '付款节点未与验收挂钩——钱付完了才发现不合格，是最难追的处境；应把尾款或质保金挂在「验收合格」之后' };
    }
  });

  def({
    id: 'C13', group: 'C 高危表述', name: '涉个人信息但无合规条款', level: 'mid', ref: 'D1', legal: '《个人信息保护法》第 13、21 条',
    when(c) { return /个人信息|身份证号|消费者信息|用户信息|员工信息|客户名单|会员数据|手\s*机\s*号/.test(c.raw); },
    test(c) {
      if (/个人信息保护法|告知同意|单独同意|最小必要|受托处理/.test(c.raw)) return { hit: false, note: '已有个人信息合规约定' };
      return { hit: true, evidence: [], advice: '合同涉个人信息流转但无合规条款——《个人信息保护法》第 21 条要求委托处理须约定处理目的、期限、方式与保护措施；应补「仅为履行本合同处理、不得留存或超范围使用、不得对外提供」' };
    }
  });

  def({
    id: 'C14', group: 'C 高危表述', name: '赔偿上限把数据与保密责任也封顶', level: 'mid', ref: 'L1', legal: '《民法典》第 584 条',
    when(c) { return /上\s*限|不超过|封\s*顶/.test(c.raw); },
    test(c) {
      const ev = scan(c.raw, /(?:赔偿|责任)[^。\n]{0,15}(?:不超过|上限|封顶)[^。\n]{0,15}(?:合同(?:总)?(?:金额|价款|价)|\d+\s*%)/, 3);
      if (!ev.length) return { hit: false };
      if (!/保密|数据|个人信息|商业秘密/.test(c.raw)) return { hit: false, note: '有赔偿上限，但不涉数据/保密责任' };
      if (/不受(?:上述|本)上限限制|不适用[^。\n]{0,10}上限/.test(c.raw)) return { hit: false, note: '已排除数据/保密责任于上限之外' };
      return { hit: true, evidence: ev.map(m => ({ idx: m.idx, text: evidenceOf(c.raw, m.idx, m.text.length) })), advice: '赔偿设了总价比例上限，但未把数据泄露、保密违约、故意或重大过失排除在外——一次数据事故可能就是全部合同额的数倍，封顶等于自留敞口；应写明「涉数据、保密及故意/重大过失的赔偿不受本上限限制」' };
    }
  });

  def({
    id: 'C15', group: 'C 高危表述', name: '质量标准/技术要求悬空', level: 'mid', ref: 'V1', legal: '《民法典》第 511、620–622 条',
    when(c) { return /质量标准|技术要求|技术规格|检验标准|产品标准/.test(c.raw); },
    test(c) {
      if (/(?:GB|GB\/T|ISO|行业标准|国家标准)\s*[\d.\-]+|质量协议|质量标准[^。\n]{0,10}附件|附件[^。\n]{0,6}(?:标准|规范)/.test(c.raw)) return { hit: false, note: '标准可定位（标准号/附件）' };
      return { hit: true, soft: true, evidence: [], advice: '提到质量标准但没有标准号、也没指明附件——验收与追责都会变成「各说各话」；应写明标准编号（GB/GB-T/ISO）或将质量标准作为签章附件' };
    }
  });

  def({
    id: 'C16', group: 'C 高危表述', name: '终止后交接义务缺失', level: 'low', ref: 'T4', legal: '《民法典》第 558 条',
    when(c) { return /解\s*除|终\s*止|期\s*满/.test(c.raw); },
    test(c) {
      if (/交\s*接|移\s*交|移\s*转|返\s*还|销\s*毁|下\s*架/.test(c.raw)) return { hit: false, note: '已约定终止后交接' };
      return { hit: true, soft: true, evidence: [], advice: '有解除/终止条款但未写终止后怎么收尾——数据、账号、物料、在库品归属不清，最容易在合作结束时撕破脸；应约定「终止后 15 日内停止使用、下架销毁或返还、交付数据并出具书面确认」' };
    }
  });

  def({
    id: 'C17', group: 'C 高危表述', name: '廉洁条款缺失或单向', level: 'low', ref: 'H1', legal: '《反不正当竞争法》第 7 条',
    when(c) { return /采购|供\s*应|佣\s*金|回\s*扣|招\s*标|服务费/.test(c.raw); },
    test(c) {
      const hasLian = /廉\s*洁|反商业贿赂|商业贿\s*赂/.test(c.raw);
      if (!hasLian) return { hit: true, soft: true, evidence: [], advice: '有采购/佣金安排但无廉洁条款——回扣风险无法在合同层面追责；建议加双向廉洁条款：任一方及其人员不得行贿，违反的对方可解除并主张违约金' };
      if (/双\s*方[^。\n]{0,20}(?:不得|禁止)|互不[^。\n]{0,10}行贿/.test(c.raw)) return { hit: false, note: '廉洁条款为双向' };
      return { hit: true, soft: true, evidence: [], advice: '廉洁条款只约束一方——单向条款在内部追责时形同虚设；应改为双向对等' };
    }
  });

  def({
    id: 'E5', group: 'E 一致性', name: '占位符或空白未填', level: 'mid', ref: 'W7', legal: '—',
    test(c) {
      const ev = scan(c.raw, /_{2,}|＿{2,}|××+|Ｘ{2,}|\bXX+\b|待\s*填|【\s*】|\[\s*\]|（\s*）/i, 5);
      if (!ev.length) return { hit: false };
      return { hit: true, evidence: ev.map(m => ({ idx: m.idx, text: evidenceOf(c.raw, m.idx, m.text.length) })), advice: '存在未填占位符或空白栏——签署前必须清空，空白处事后被填写的争议极难举证；份数、金额、期限、签署栏尤其要逐个补' };
    }
  });

  def({
    id: 'E6', group: 'E 一致性', name: '模糊时间或程度表述', level: 'low', ref: 'W8', legal: '—',
    test(c) {
      const ev = scan(c.raw, /及\s*时|尽\s*快|尽\s*量|酌\s*情|适\s*当|合\s*理\s*(?:期限|时间|期间|范围)|必要时/, 6);
      if (!ev.length) return { hit: false };
      return { hit: true, soft: true, evidence: ev.slice(0, 4).map(m => ({ idx: m.idx, text: evidenceOf(c.raw, m.idx, m.text.length) })), advice: '出现「及时／尽快／合理／酌情」等不可量化表述（共 ' + ev.length + ' 处）——履行时点无法确定，违约也无从认定；建议逐处改为具体期限（如「3 个工作日内」）或明确标准' };
    }
  });

  def({
    id: 'E7', group: 'E 一致性', name: '中英文标点混用', level: 'low', ref: 'W2', legal: '—',
    test(c) {
      const ev = [];
      const re = /[\u4e00-\u9fa5][,;:?!](?=[\u4e00-\u9fa5])/g;
      let m;
      while ((m = re.exec(c.raw)) !== null && ev.length < 4) {
        ev.push({ idx: m.index, text: evidenceOf(c.raw, m.index + 1, 1), note: '半角标点' });
      }
      if (!ev.length) return { hit: false, note: '未发现中英标点混用' };
      return { hit: true, soft: true, evidence: ev, advice: '汉字之间夹了半角标点（半角逗号/分号/冒号/问号），正式文本应统一为中文全角标点；不影响效力，但对外文件观感与专业性受影响' };
    }
  });

  def({
    id: 'C18', group: 'C 高危表述', name: '关键术语未定义', level: 'low', ref: 'A2', legal: '《民法典》第 466 条',
    when(c) { return /交\s*付|验\s*收|不可抗力|知识产权|服务水平|SLA/.test(c.raw); },
    test(c) {
      if (/定\s*义|释义|下列词语|所称[^。\n]{0,10}是指/.test(c.raw)) return { hit: false, note: '有定义条款' };
      return { hit: true, soft: true, evidence: [], advice: '全文使用了「交付／验收／不可抗力」这类会被反复援引的术语，但没有定义条款——同一概念在争议时可能各解各的；建议在首部对关键术语作一次定义' };
    }
  });

  /* ===== v3.69.0 条款类别覆盖表：8 条缺失型规则（吸收通用合同审查清单的长处） ===== */

  def({
    id: 'A21', group: 'A 结构完整性', name: '未约定责任上限（缺赔偿封顶/间接损失排除）', level: 'mid', ref: 'L6', legal: '《民法典》第 506、584 条',
    when(c) { return /赔偿|违约金|违约责任|损失/.test(c.raw); },
    test(c) {
      if (/责任(?:总额)?[^。\n]{0,12}(?:上限|封顶|限额|以[^。\n]{0,10}为限)/.test(c.raw) || /(?:赔偿|损失)[^。\n]{0,12}(?:不超过|以|上限)/.test(c.raw)) return { hit: false, note: '已有责任上限/封顶约定' };
      if (/排除|不承担[^。\n]{0,8}间接损失|间接损失/.test(c.raw)) return { hit: false, note: '已有间接损失排除' };
      if (/(?:赔偿全部损失|赔偿一切损失|承担全部损失|全部直接损失)/.test(c.raw)) {
        const ev = scan(c.raw, /(?:赔偿全部损失|赔偿一切损失|承担全部损失|全部直接损失)/, 3);
        return { hit: true, evidence: ev.map(m => ({ idx: m.idx, text: evidenceOf(c.raw, m.idx, m.text.length) })),
          advice: '违约责任只写「赔偿全部损失」，既无赔偿总额封顶、也无间接损失排除——我方为供货/服务方时可能敞口无限。'
                + '建议加：赔偿责任总额以违约所涉批次（订单）价款为限，不包括利润损失、商誉损失等间接损失；'
                + '人身损害、故意或重大过失造成的财产损失不得限制（《民法典》第 506、584 条）。' };
      }
      if (!/违约责任|违约金|赔偿/.test(c.raw)) return { hit: false, note: '未见违约责任条款（另见违约相关规则）' };
      return { hit: true, soft: true, evidence: [], advice: '有违约责任约定但**未见责任上限**（无赔偿总额封顶、无间接损失排除）——建议补封顶条款与间接损失排除'
        + '（《民法典》第 506、584 条）。' };
    }
  });

  def({
    id: 'A22', group: 'A 结构完整性', name: '缺第三方索赔分担（侵权/产品缺陷/行政处罚）', level: 'mid', ref: 'L7', legal: '《民法典》第 1203 条',
    when(c) { return /侵权|产品|缺陷|行政处罚|第三方/.test(c.raw); },
    test(c) {
      if (/(?:第三方|第三人)[^。\n]{0,10}(?:索赔|赔偿|追偿|处罚)[^。\n]{0,10}(?:承担|分担|通知|应诉|和解)/.test(c.raw)) return { hit: false, note: '已有第三方索赔分担约定' };
      if (!/侵权|产品缺陷|产品责任|行政处罚|第三方索赔/.test(c.raw)) return { hit: false, note: '未见第三方索赔场景' };
      return { hit: true, soft: true, evidence: [], advice: '合同涉侵权/产品/第三方索赔场景，但**未约定第三方索赔由谁承担、如何通知、谁主导应诉和解**——'
        + '建议约定：知道后【7】日内书面通知，责任方有权参与或主导应诉、承担赔偿罚款，未经同意不得自行和解（《民法典》第 1203 条）。' };
    }
  });

  def({
    id: 'A23', group: 'A 结构完整性', name: '未约定所有权转移时点/所有权保留', level: 'mid', ref: 'P10', legal: '《民法典》第 224、641、642 条',
    when(c) { return /买卖|采购|供货|出卖|买方|卖方/.test(c.raw); },
    test(c) {
      if (/所有权[^。\n]{0,10}(?:转移|归|保留|转移至|自[^。\n]{0,8}起)/.test(c.raw)) return { hit: false, note: '已约定所有权转移/保留' };
      if (!/买卖|采购|供货|出卖/.test(c.raw)) return { hit: false, note: '非买卖合同' };
      return { hit: true, soft: true, evidence: [], advice: '买卖合同未约定**所有权转移时点**；若存在先交货后付款（赊销/分期/尾款）还应约定所有权保留。'
        + '建议：所有权自买方付清全部价款之日起转移，付清前卖方保留所有权，逾期未付经催告【15】日仍不付可取回（《民法典》第 224、641、642 条）。' };
    }
  });

  def({
    id: 'A24', group: 'A 结构完整性', name: '终止条款缺补救期与存续条款', level: 'low', ref: 'T6', legal: '《民法典》第 563、566、567 条',
    when(c) { return /解除|终止/.test(c.raw); },
    test(c) {
      if (/存续|继续有效|不影响[^。\n]{0,10}条款(?:的)?效力/.test(c.raw)) return { hit: false, note: '已有存续条款' };
      if (/补正|补救期|书面通知[^。\n]{0,10}内补正|催告/.test(c.raw)) return { hit: false, note: '已有补救期约定' };
      if (!/解除|终止/.test(c.raw)) return { hit: false };
      return { hit: true, soft: true, evidence: [], advice: '有解除/终止条款，但**缺补救期**（一有违约即可解除、无书面催告）或**缺存续条款**（终止后结算/保密/责任限制/争议解决是否继续有效未约定）。'
        + '建议：违约先书面催告【15】日补正，逾期方可解除；解除不影响结算、保密、责任限制、违约责任及争议解决条款的效力（《民法典》第 563、566、567 条）。' };
    }
  });

  def({
    id: 'A25', group: 'A 结构完整性', name: '涉外合同准据法/公约/仲裁要素不全', level: 'mid', ref: 'J7', legal: '《涉外民事关系法律适用法》第 41 条；《仲裁法》第 27 条',
    when(c) { return /涉外|境外|外国|CISG|准据法|仲裁/.test(c.raw); },
    test(c) {
      const hasForeign = /涉外|境外|外国|境外主体|CISG|联合国国际货物销售合同公约/.test(c.raw);
      if (!hasForeign) return { hit: false, note: '非涉外合同' };
      if (!/\u51c6\u636e\u6cd5|\u9002\u7528[^。\n]{0,10}\u6cd5/.test(c.raw) && !/适用中华人民共和国法律/.test(c.raw)) {
        return { hit: true, evidence: [], advice: '涉外合同**未选准据法**——建议明示适用法律，并就《联合国国际货物销售合同公约》明示适用或排除（《涉外民事关系法律适用法》第 41 条）。' };
      }
      if (/仲裁/.test(c.raw) && !/仲裁地|仲裁语言/.test(c.raw)) {
        return { hit: true, evidence: [], advice: '约定仲裁但**未写仲裁地与仲裁语言**——建议写明机构、仲裁地、语言（《仲裁法》第 27 条）。' };
      }
      return { hit: false, note: '准据法/仲裁要素已较完整' };
    }
  });

  def({
    id: 'A26', group: 'A 结构完整性', name: '缺控制权变更与主体变动处理', level: 'low', ref: 'B12', legal: '《民法典》第 67、528 条',
    when(c) { return /合并|分立|实际控制人|股权|主体/.test(c.raw); },
    test(c) {
      if (/控制权(?:变更)?|实际控制人[^。\n]{0,6}(?:变更|变动)|合并、分立/.test(c.raw)) return { hit: false, note: '已有控制权变更/主体变动条款' };
      return { hit: true, soft: true, evidence: [], advice: '未约定**控制权变更与主体变动处理**（合并、分立、实际控制人变更、主要经营资产转让时对方是否有知情权、要求担保或解除权）。'
        + '建议：发生上述情形【10】日内书面通知；对方有合理理由认为影响履行的可要求提供担保，未提供【15】日内可书面解除（《民法典》第 67、528 条）。' };
    }
  });

  def({
    id: 'A27', group: 'A 结构完整性', name: '高风险履约缺保险安排', level: 'low', ref: 'B13', legal: '—（交易安排）',
    when(c) { return /运输|施工|人身安全|产品责任|财产保管|仓储|工程/.test(c.raw); },
    test(c) {
      if (/投\s*保|保险(?:费|公司|安排|责任险|一切险)/.test(c.raw)) return { hit: false, note: '已有保险安排' };
      if (!/运输|施工|人身安全|产品责任|财产保管|仓储|工程/.test(c.raw)) return { hit: false, note: '非高风险履约场景' };
      return { hit: true, soft: true, evidence: [], advice: '运输/施工/人身安全/产品责任/财产保管等**高风险履约未约定保险安排**（谁投保、险种、保额、保单提供时间）。'
        + '建议约定【货物运输险／产品责任险／工程一切险】由承担该项风险的一方投保，保险金额不低于【 】，履约开始前提供保单复印件。' };
    }
  });

  def({
    id: 'A28', group: 'A 结构完整性', name: '不可抗力条款缺持续期解除权与结算规则', level: 'low', ref: 'B14', legal: '《民法典》第 180、563、590 条',
    when(c) { return /不可抗力/.test(c.raw); },
    test(c) {
      if (/持续[^。\n]{0,10}(?:超过|届满)[^。\n]{0,10}解除|不可抗力[^。\n]{0,16}解除/.test(c.raw)) return { hit: false, note: '已有持续期解除权' };
      if (/不可抗力/.test(c.raw)) return { hit: true, soft: true, evidence: [], advice: '有不可抗力条款，但**缺持续期解除权**（持续多久可解除）与**结算规则**（已收款项/已发生费用如何处理）。'
        + '建议：持续超过【60】日致合同目的不能实现的，任何一方可书面通知解除；已收未履行部分款项于解除后【10】个工作日内退还，各自承担已发生费用（《民法典》第 180、563、590 条）。' };
      return { hit: false, note: '未见不可抗力条款（另见相关规则）' };
    }
  });

  /* ==================================================================
   * 行业层：9 个行业包（对应 industries/ 下 9 个 *-rules.md）
   * 每库带 detect 正则用于自动识别；每一项另带 when() 细化适用条件
   * 未勾选/未识别的库整库不加载，项不进报告、也不计入「已检」
   * ================================================================== */
  const INDUSTRY_LIBS = [
    {
      slug: 'food', name: '食品',
      detect: /预包装食品|食品(?:采购|供货|供应|生产|委托加工|销售|原料)|SC\s*(?:许可|证|\d{5})|GB\s*7718|冷\s*链|生\s*鲜|保\s*质\s*期|配\s*料\s*表|保健食品|餐\s*饮/,
      rules: [
        {
          id: 'food-1', ref: 'Q2@food', legal: '《食品安全法》第 35 条', src: '必备条款焦点 1', name: '未约定食品生产/经营许可', level: 'high', soft: true,
          test(c) {
            if (/SC\s*\d{14}|食品生产许可|食品经营许可|生产许可(?:证)?(?:编号|号)|许可证编号/.test(c.raw)) return { hit: false, note: '已约定许可与编号' };
            return { hit: true, evidence: [], advice: '未约定 SC 生产许可或食品经营许可——食品行业属许可经营，无证供货可直接导致合同无法履行并被行政处罚；应写明许可证类别、编号、有效期并要求随货提供' };
          }
        },
        {
          id: 'food-2', ref: 'Q1@food', legal: '《广告法》第 17 条；《食品安全法》第 73 条', src: '推广与渠道合规·功效/疗效', name: '食品宣称疾病预防/治疗功能', level: 'high',
          test(c) {
            const ev = scan(c.raw, /(?<![\u4e00-\u9fa5])(?:治疗|疗效|根治|防癌|抗癌|降三高|降血糖|降血压|降血脂|改善睡眠|辅助治疗|提高免疫|增强免疫)/, 4);
            if (!ev.length) return { hit: false };
            return { hit: true, evidence: ev.map(m => ({ idx: m.idx, text: evidenceOf(c.raw, m.idx, m.text.length) })), advice: '食品合同中出现疾病预防、治疗功能或保健功能宣称——违反《广告法》第 17 条与《食品安全法》第 73 条，除保健食品外不得宣称保健功能；此类条款既不能履行，还会带来行政处罚与索赔' };
          }
        },
        {
          id: 'food-3', ref: 'V2@food', legal: '《食品安全法》第 54 条', src: '必备条款焦点 3', name: '未约定保质期与临期处理', level: 'mid', soft: true,
          test(c) {
            if (!/保质期|效期|有效期/.test(c.raw)) return { hit: true, evidence: [], advice: '未约定保质期与到货剩余效期下限——食品最核心的交付标准缺失；应写明「到货剩余保质期不低于总保质期的 2/3」并约定临期处理方式' };
            if (!/临期|近效期|剩余保质期|剩余效期/.test(c.raw)) return { hit: true, evidence: [], advice: '写了保质期但未约定「到货剩余效期下限」与临期处理——这是食品采购纠纷第一高发点；应写明剩余效期比例与临期退货/折价规则' };
            return { hit: false, note: '已约定保质期与临期处理' };
          }
        },
        {
          id: 'food-4', ref: 'V1@food', legal: '《食品安全法》第 26 条；GB 7718', src: '业务细分·预包装食品', name: '未约定产品标准号或标签合规', level: 'low', soft: true,
          test(c) {
            const miss = [];
            if (!/GB\s*\d{3,5}|GB\/T\s*\d+|产品标准|执行标准|企业标准/.test(c.raw)) miss.push('产品标准号');
            if (!/GB\s*7718|标签|标识|配料表|营养成分表/.test(c.raw)) miss.push('标签合规（GB 7718）');
            if (!miss.length) return { hit: false, note: '标准号与标签均已约定' };
            return { hit: true, evidence: [], advice: '缺：' + miss.join('、') + '——预包装食品的标准号与标签是抽检必查项，标签不合规下架的都是货主；应把标准号写进合同并把标签样张作为附件' };
          }
        },
        {
          id: 'food-5', ref: 'Q6@food', legal: '《进出口食品安全管理办法》', src: '业务细分·进口食品', name: '进口食品未约定检验检疫证明', level: 'mid',
          when(c) { return /进口/.test(c.raw); },
          test(c) {
            if (/检验检疫|入境货物|卫生证书|报关单/.test(c.raw)) return { hit: false, note: '已约定检验检疫证明' };
            return { hit: true, evidence: [], advice: '涉进口食品但未约定入境货物检验检疫证明——无证明不得上市销售；应要求随货提供检验检疫证明、中文标签与报关单' };
          }
        },
        {
          id: 'food-6', ref: 'V3@food', legal: '《食品安全法》第 33 条', src: '必备条款焦点 4', name: '冷链未约定温控记录与断链责任', level: 'mid',
          when(c) { return /冷链|冷藏|冷冻|冷库|生鲜/.test(c.raw); },
          test(c) {
            if (/温控|温度(?:记录|控制|监测)|断链|验收温度|冷链记录/.test(c.raw)) return { hit: false, note: '已约定温控与断链责任' };
            return { hit: true, evidence: [], advice: '涉冷链运输/储存但未约定温控记录、验收温度与断链责任——断链后食品是否安全无法举证，责任会全部落到收货方；应要求全程温度记录随货，并写明断链即视为不合格' };
          }
        },
        {
          id: 'food-7', ref: 'Q2@food', legal: '《广告法》第 46 条；《食品安全法》第 79 条', src: '业务细分·保健食品', name: '保健食品/特医未约定注册或广审', level: 'mid', soft: true,
          when(c) { return /保健食品|特殊医学用途|特医|婴幼儿配方|保健功能/.test(c.raw); },
          test(c) {
            const miss = [];
            if (!/注册证|注册号|备案|批准文号/.test(c.raw)) miss.push('注册/备案凭证');
            if (!/广告审查|广审|广告批准/.test(c.raw) && /广告|推广|宣传/.test(c.raw)) miss.push('广告审查批准文号');
            if (!miss.length) return { hit: false, note: '已约定注册与广审' };
            return { hit: true, evidence: [], advice: '保健食品/特医食品缺：' + miss.join('、') + '——这类产品广告须经审查取得批准文号方可发布（《广告法》第 46 条），未审即发属违法' };
          }
        }
      ]
    },
    {
      slug: 'pharma', name: '医药',
      detect: /药品生产|药品经营|原料药|中药饮片|中成药|GMP|GSP|临床试验|CRO|申办者|批准文号|国药准字|处方药|医药/,
      rules: [
        {
          id: 'pharma-1', ref: 'E@pharma', legal: '《药品管理法》第 41、51 条', src: '必备条款焦点 1', name: '未约定批准文号/许可证随货', level: 'high', soft: true,
          test(c) {
            const miss = [];
            if (!/批准文号|国药准字|注册证|进口注册/.test(c.raw)) miss.push('批准文号/注册证');
            if (!/GMP|GSP|药品生产许可|药品经营许可/.test(c.raw)) miss.push('生产/经营许可证');
            if (!/检验报告|批签发|首营资料/.test(c.raw)) miss.push('检验报告/批签发');
            if (!miss.length) return { hit: false, note: '批件与检验资料已约定' };
            return { hit: true, evidence: [], advice: '药品合同缺：' + miss.join('、') + '——批件与检验报告是入库与追责的依据，缺一项就无法证明货源合法；应写明「批件、质量标准与检验报告随货随件，未附不得入库」' };
          }
        },
        {
          id: 'pharma-2', ref: 'Q1@pharma', legal: '《广告法》第 15 条；《药品管理法》第 89 条', src: '推广与渠道合规·广审/广告', name: '处方药约定向公众推广', level: 'high',
          when(c) { return /处方药/.test(c.raw); },
          test(c) {
            if (!/广告|推广|宣传|投放|面向公众|大众媒体/.test(c.raw)) return { hit: false, note: '未涉公众推广' };
            const ev = scan(c.raw, /广告|推广|宣传|投放/, 3);
            return { hit: true, evidence: ev.map(m => ({ idx: m.idx, text: evidenceOf(c.raw, m.idx, m.text.length) })), advice: '处方药约定广告/公众推广——处方药不得向公众做广告（《广告法》第 15 条），该条款本身违法且不可能合规履行；应删除或限定为「面向医疗卫生专业人士的学术推广」' };
          }
        },
        {
          id: 'pharma-3', ref: 'Q1@pharma', legal: '《广告法》第 46 条；《药品管理法》第 90 条', src: '推广与渠道合规·广审', name: '涉药械广告未约定广审文号', level: 'high', soft: true,
          when(c) { return /广告|推广|投放|宣传/.test(c.raw) && /药品|器械|保健食品/.test(c.raw); },
          test(c) {
            if (/广审|广告审查|广告批准文号|审查证明/.test(c.raw)) return { hit: false, note: '已约定广告审查批准文号' };
            return { hit: true, evidence: [], advice: '涉药械广告但未约定广告审查批准文号——未经审查发布即违法，且改稿即失效须重新报审；应写明「发布前取得批准文件并出示，样稿与批准内容一致」' };
          }
        },
        {
          id: 'pharma-4', ref: 'L3@pharma', legal: 'GCP 2020 第 39 条', src: '必备条款焦点 2', name: '受试者损害责任过宽且无追偿/保险', level: 'mid', soft: true,
          when(c) { return /受试者|临床试验|GCP|申办者|研究者/.test(c.raw); },
          test(c) {
            const broad = /全部责任|一切责任|全部赔偿|无条件赔偿/.test(c.raw);
            if (!broad) return { hit: false, note: '未见无限定的损害责任' };
            const miss = [];
            if (!/追偿/.test(c.raw)) miss.push('对过错方追偿');
            if (!/保险|临床试验责任险/.test(c.raw)) miss.push('临床试验责任险');
            if (!miss.length) return { hit: false, note: '有责任兜底但已设追偿与保险' };
            const idx = c.raw.search(/全部责任|一切责任|全部赔偿/);
            return { hit: true, evidence: [{ idx, text: evidenceOf(c.raw, idx, 4) }], advice: '受试者损害约定「全部责任」但缺：' + miss.join('、') + '——GCP 要求申办者先行赔付并可向过错方追偿，保险是必须的成本对冲；只写兜底不写追偿，等于把机构/研究者的过错也背下来' };
          }
        },
        {
          id: 'pharma-5', ref: 'Q4@pharma', legal: '《药品经营质量管理规范》', src: '行业资质·执业药师', name: '药品经营未约定执业药师审核', level: 'mid',
          when(c) { return /药品经营|零售|药店|处方调配|执业药师|连锁药房/.test(c.raw); },
          test(c) {
            if (/执业药师/.test(c.raw)) return { hit: false, note: '已约定执业药师在岗' };
            return { hit: true, evidence: [], advice: '药品经营/零售环节未约定执业药师配备与在岗——处方须经执业药师审核后方可调配销售，不得由其他人员代行，也不得证书挂靠；缺这条约定，合规责任会落到经营主体' };
          }
        },
        {
          id: 'pharma-6', ref: 'I4@pharma', legal: '《药品管理法》第 32 条', src: '业务细分·代加工/委托生产', name: '委托生产未约定 MAH 质量责任', level: 'mid', soft: true,
          when(c) { return /委托生产|受托生产|MAH|上市许可持有人|委托加工药品/.test(c.raw); },
          test(c) {
            if (/质量责任|质量协议|质量保证协议/.test(c.raw)) return { hit: false, note: '已约定质量责任/质量协议' };
            return { hit: true, evidence: [], advice: '委托生产但未约定质量责任归属与质量协议——MAH 的责任不因委托而转移，出了质量事故仍是持有人对外担责；应以质量协议写明放行、召回、偏差处理与责任划分' };
          }
        }
      ]
    },
    {
      slug: 'medical', name: '医疗卫生',
      detect: /医疗器械|耗材|医\s*院|医疗机构|诊疗|医美|医疗美容|UDI|两票制|检验检测|植入/,
      rules: [
        {
          id: 'medical-1', ref: 'E@medical', legal: '《医疗器械监督管理条例》第 40 条', src: '必备条款焦点 1', name: '未约定器械注册证/备案凭证', level: 'high', soft: true,
          test(c) {
            if (/注册证|备案凭证|注册编号|械注准|械备|注册号/.test(c.raw)) return { hit: false, note: '已约定注册/备案凭证' };
            return { hit: true, evidence: [], advice: '未约定医疗器械注册证或备案凭证——无证器械不得采购使用，医院验收也过不了；应写明注册证编号、规格型号须与注册内容一致，并随货提供' };
          }
        },
        {
          id: 'medical-2', ref: 'Q1@medical', legal: '《医疗器械监督管理条例》第 42 条', src: '业务细分·经营许可', name: '未核验经营许可与经营范围', level: 'high', soft: true,
          test(c) {
            if (/经营许可|经营备案|经营范围/.test(c.raw)) return { hit: false, note: '已约定经营许可/经营范围' };
            return { hit: true, evidence: [], advice: '未约定经营许可与经营范围匹配——器械按类别分许可与备案，超出范围经营属违法；应核验许可证类别覆盖本合同标的并要求提供复印件' };
          }
        },
        {
          id: 'medical-3', ref: 'Q1@medical', legal: '《广告法》第 16 条', src: '推广与渠道合规·广审', name: '疗效或安全性断言', level: 'high',
          test(c) {
            const ev = scan(c.raw, /治愈率|有效率|无副作用|绝对安全|无任何风险|百分百(?:有效|安全)|保证治愈/, 4);
            if (!ev.length) return { hit: false };
            return { hit: true, evidence: ev.map(m => ({ idx: m.idx, text: evidenceOf(c.raw, m.idx, m.text.length) })), advice: '出现治愈率、有效率、无副作用等断言——《广告法》第 16 条禁止药品/器械广告含功效、安全性断言，这类表述既不能用于宣传，写进合同也会成为对方的把柄' };
          }
        },
        {
          id: 'medical-4', ref: 'Q4@medical', legal: '《医师法》第 13 条', src: '行业资质·执业医师与主诊', name: '诊疗/医美未约定执业医师与主诊备案', level: 'high', soft: true,
          when(c) { return /诊疗|医美|医疗美容|手术|医疗服务|门诊/.test(c.raw); },
          test(c) {
            if (/执业医师|主诊|执业资格|执业注册/.test(c.raw)) return { hit: false, note: '已约定执业资质' };
            return { hit: true, evidence: [], advice: '诊疗/医美服务未约定执业医师资格与主诊医师备案——不得由非卫生技术人员实施诊疗，医美项目还须完成主诊医师备案；缺这条约定，机构要担全部责任' };
          }
        },
        {
          id: 'medical-5', ref: 'Q1@medical', legal: '《关于在公立医疗机构药品采购中推行两票制的实施意见》', src: '必备条款焦点 2', name: '未约定两票制与票据链', level: 'mid', soft: true,
          when(c) { return /医\s*院|医疗机构|卫生院|公立/.test(c.raw); },
          test(c) {
            if (/两票制|随货同行|票据链|发票与货物一致/.test(c.raw)) return { hit: false, note: '已约定两票制/票据链' };
            return { hit: true, evidence: [], advice: '对医疗机构的药品/耗材购销未约定两票制与票据链——票货不一致会被认定为不合规采购，回款也会卡住；应要求票据流与货物流一致并随货同行单' };
          }
        },
        {
          id: 'medical-6', ref: 'V1@medical', legal: '《医疗器械唯一标识系统规则》', src: '推广与渠道合规·效期/追溯', name: '未约定 UDI 追溯或不良事件报告', level: 'low', soft: true,
          when(c) { return /器械|耗材/.test(c.raw); },
          test(c) {
            const miss = [];
            if (!/UDI|唯一标识|追溯码|追溯/.test(c.raw)) miss.push('UDI/追溯');
            if (!/不良事件|召回/.test(c.raw)) miss.push('不良事件报告与召回');
            if (!miss.length) return { hit: false, note: '追溯与召回均已约定' };
            return { hit: true, evidence: [], advice: '缺：' + miss.join('、') + '——器械追溯与不良事件报告是法定义务，合同不写，出事时无法界定谁报、谁召回、费用谁担' };
          }
        }
      ]
    },
    {
      slug: 'hr', name: '人力资源',
      detect: /劳\s*动|用\s*工|派\s*遣|竞\s*业|社\s*保|工\s*资|员\s*工|人力资源|试\s*用\s*期|外包/,
      rules: [
        {
          id: 'hr-1', ref: 'Q2@hr', legal: '《劳动合同法》第 66 条', src: '必备条款焦点 1', name: '派遣未约定「三性」', level: 'high',
          when(c) { return /派\s*遣/.test(c.raw); },
          test(c) {
            if (/临时性|辅助性|替代性|三\s*性/.test(c.raw)) return { hit: false, note: '已约定三性' };
            return { hit: true, evidence: [], advice: '劳务派遣未约定「临时性、辅助性、替代性」——超出三性岗位的派遣会被认定为违法用工；应写明岗位性质与依据' };
          }
        },
        {
          id: 'hr-2', ref: 'Q2@hr', legal: '《劳务派遣暂行规定》第 4 条', src: '必备条款焦点 1', name: '派遣比例超 10% 或未约定', level: 'high',
          when(c) { return /派\s*遣/.test(c.raw); },
          test(c) {
            const m = /派遣[^。\n]{0,25}?(\d+(?:\.\d+)?)\s*%/.exec(c.raw) || /(\d+(?:\.\d+)?)\s*%[^。\n]{0,10}派遣/.exec(c.raw);
            if (m) {
              const v = parseFloat(m[1]);
              if (v > 10) return { hit: true, evidence: [{ idx: m.index, text: evidenceOf(c.raw, m.index, m[0].length), note: '约定 ' + v + '%' }], advice: '约定派遣比例 ' + v + '%，超过法定 10% 上限——超出部分属违法用工，可能被要求转为直接雇佣并补缴社保' };
              return { hit: false, note: '约定比例 ' + v + '%，未超 10%' };
            }
            return { hit: true, soft: true, evidence: [], advice: '未约定派遣用工比例——法定上限为用工总量的 10%，不写就没有控制手段；建议写明「派遣人数不超过用工总量的 10%」' };
          }
        },
        {
          id: 'hr-3', ref: 'C@hr', legal: '《劳动合同法》第 23、24 条', src: '业务细分·竞业限制', name: '竞业补偿低于 30% 或未约定', level: 'high',
          when(c) { return /竞\s*业/.test(c.raw); },
          test(c) {
            if (!/补\s*偿/.test(c.raw)) return { hit: true, evidence: [], advice: '约定竞业限制但未约定经济补偿——未支付补偿的竞业条款难以约束劳动者，且单位可能被要求补付；应写明「不低于离职前十二个月平均工资的 30%，且不低于当地最低工资」' };
            const m = /(?:补\s*偿)[^。\n]{0,25}?(\d+(?:\.\d+)?)\s*%/.exec(c.raw);
            if (m) {
              const v = parseFloat(m[1]);
              if (v < 30) return { hit: true, evidence: [{ idx: m.index, text: evidenceOf(c.raw, m.index, m[0].length), note: '约定 ' + v + '%' }], advice: '竞业补偿约定 ' + v + '%，低于通常认定的月均工资 30% 下限——补偿过低时条款效力存疑；建议提高至 30% 或不低于当地最低工资' };
              return { hit: false, note: '补偿 ' + v + '%' };
            }
            return { hit: true, soft: true, evidence: [], advice: '约定了竞业补偿但未写比例或金额——补偿标准不明，履行时容易争议；建议明确为月均工资的 30%' };
          }
        },
        {
          id: 'hr-4', ref: 'Q@hr', legal: '《社会保险法》第 58、60 条', src: '必备条款焦点 2', name: '约定放弃或自理社保', level: 'high',
          test(c) {
            const ev = scan(c.raw, /放弃[^。\n]{0,8}社保|社保[^。\n]{0,8}(?:自理|自负|自行承担|由[^。\n]{0,4}自行)|不(?:予|为|缴纳)[^。\n]{0,3}社保|自行缴纳社会保险/, 3);
            if (!ev.length) return { hit: false };
            return { hit: true, evidence: ev.map(m => ({ idx: m.idx, text: evidenceOf(c.raw, m.idx, m.text.length) })), advice: '约定员工放弃社保或自行承担——社保是法定义务，此类约定无效，单位仍须补缴并可能被处罚；员工还可据此主张解除并索经济补偿' };
          }
        },
        {
          id: 'hr-5', ref: 'M@hr', legal: '《劳动法》第 44 条', src: '必备条款焦点 2', name: '包干价未拆分加班费', level: 'mid', soft: true,
          when(c) { return /包\s*干|综合计算工时|加\s*班/.test(c.raw); },
          test(c) {
            if (!/包\s*干/.test(c.raw)) return { hit: false, note: '未使用包干价' };
            if (/加班费[^。\n]{0,12}(?:另|单列|按|据实|另行)/.test(c.raw)) return { hit: false, note: '加班费已拆分单列' };
            return { hit: true, evidence: [], advice: '以综合包干价结算但未拆分加班费——一旦被认定未足额支付加班费，用工单位可能承担连带责任；应把基本工资、加班费、绩效分项列明' };
          }
        },
        {
          id: 'hr-6', ref: 'L3@hr', legal: '《劳动合同法》第 92 条', src: '必备条款焦点 3', name: '未约定工伤责任与保险', level: 'mid',
          when(c) { return /用\s*工|派\s*遣|外\s*包|劳\s*动/.test(c.raw); },
          test(c) {
            if (/工伤|雇主责任险|用工保险|工伤保险/.test(c.raw)) return { hit: false, note: '已约定工伤与保险' };
            return { hit: true, evidence: [], advice: '用工类合同未约定工伤责任与保险——工伤发生时用工单位与派遣单位承担连带赔偿责任；应约定工伤保险与雇主责任险的投保义务及先行赔付后追偿' };
          }
        },
        {
          id: 'hr-7', ref: 'L3@hr', legal: '《劳动合同法》第 92 条', src: '用工与外包合规·外包', name: '外包约定直接指挥管理（假外包风险）', level: 'mid', soft: true,
          when(c) { return /外\s*包/.test(c.raw); },
          test(c) {
            const ev = scan(c.raw, /(?:接受|服从)[^。\n]{0,10}(?:指挥|管理|安排)|考勤|遵守[^。\n]{0,10}(?:规章制度|员工手册)|纳入[^。\n]{0,8}考核/, 4);
            if (!ev.length) return { hit: false };
            return { hit: true, evidence: ev.map(m => ({ idx: m.idx, text: evidenceOf(c.raw, m.idx, m.text.length) })), advice: '外包合同里出现「服从指挥管理／考勤／遵守本方规章制度」——这是「假外包真派遣」的典型证据，一旦被认定，用工责任与社保补缴都会落到你头上；管理边界应改为「按服务成果验收」' };
          }
        }
      ]
    },
    {
      slug: 'manufacturing', name: '制造业',
      detect: /模\s*具|工\s*装|图\s*纸|来\s*料|委托加工|OEM|ODM|BOM|生产线|设备采购|承\s*揽|加\s*工/,
      rules: [
        {
          id: 'mfg-1', ref: 'V1@manufacturing', legal: '《民法典》第 770、771 条', src: '必备条款焦点 1', name: '技术规格/图纸未附件化', level: 'high', soft: true,
          when(c) { return /图\s*纸|技术规格|BOM|工\s*艺|技术协议|样\s*品|技术文件/.test(c.raw); },
          test(c) {
            if (/附\s*件|随附|签\s*章|作为合同组成部分/.test(c.raw)) return { hit: false, note: '技术文件已附件化' };
            return { hit: true, evidence: [], advice: '提到图纸/技术规格/工艺但未约定作为附件签章——验收与追责全靠这份文件，没签章就等于没有标准；应写明「技术规格书、图纸、样品作为附件并签章，变更经书面确认」' };
          }
        },
        {
          id: 'mfg-2', ref: 'I4@manufacturing', legal: '《民法典》第 772 条', src: '必备条款焦点 3', name: '模具/工装权属未约定', level: 'mid',
          when(c) { return /模\s*具|工\s*装/.test(c.raw); },
          test(c) {
            if (/权\s*属|所有权|归[^。\n]{0,8}所有|归[^。\n]{0,8}所有/.test(c.raw)) return { hit: false, note: '已约定模具权属' };
            return { hit: true, evidence: [], advice: '涉模具/工装但未约定权属、保管与返还——模具费通常由委托方出，却常被受托方主张所有权；应写明「模具归委托方所有，受托方妥善保管，合同终止或应要求时返还」' };
          }
        },
        {
          id: 'mfg-3', ref: 'V3@manufacturing', legal: '《民法典》第 781 条', src: '必备条款焦点 2', name: '验收标准或不合格处理缺失', level: 'mid',
          when(c) { return /加\s*工|供\s*货|设\s*备|来\s*料|承\s*揽|制\s*造/.test(c.raw); },
          test(c) {
            const miss = [];
            if (!/验收标准|检验标准|抽样|AQL|检验方法/.test(c.raw)) miss.push('验收标准/抽样方法');
            if (!/不合格|返工|退\s*货|换\s*货/.test(c.raw)) miss.push('不合格处理');
            if (!miss.length) return { hit: false, note: '验收与不合格处理均已约定' };
            return { hit: true, evidence: [], advice: '缺：' + miss.join('、') + '——没有抽样标准与不合格处理，到货争议只能凭印象；应写明验收标准、抽样比例、返工费用承担与复验规则' };
          }
        },
        {
          id: 'mfg-4', ref: 'P3@manufacturing', legal: '《民法典》第 626 条', src: '对 core 的覆盖·P3', name: '未留质保金', level: 'mid', soft: true,
          when(c) { return /采\s*购|供\s*货|设\s*备|加\s*工/.test(c.raw); },
          test(c) {
            if (/质保金|质量保证金|尾款/.test(c.raw)) return { hit: false, note: '已留质保金/尾款' };
            return { hit: true, evidence: [], advice: '未约定质保金或尾款留存——设备/加工件的隐蔽瑕疵常在验收后数月才暴露，钱付清了就没有谈判筹码；建议预留 5%–10%，质保期满无息返还' };
          }
        },
        {
          id: 'mfg-5', ref: 'V2@manufacturing', legal: '《民法典》第 621、622 条', src: '必备条款焦点 5', name: '质保期或备件供应未约定', level: 'mid',
          when(c) { return /设\s*备|质\s*保|加\s*工|生\s*产\s*线/.test(c.raw); },
          test(c) {
            const miss = [];
            if (!/质保期|保修期|质量保证期/.test(c.raw)) miss.push('质保期');
            if (!/备件|备品|配件供应|售后/.test(c.raw)) miss.push('备件供应年限');
            if (!miss.length) return { hit: false, note: '质保与备件均已约定' };
            return { hit: true, evidence: [], advice: '缺：' + miss.join('、') + '——设备停产后的备件断供是制造业最常见的隐性成本；应约定质保期与响应时限、备件供应年限（不少于 5 年）' };
          }
        },
        {
          id: 'mfg-6', ref: 'P6@manufacturing', legal: '《民法典》第 770 条', src: '必备条款焦点 6', name: '损耗承担方向相反', level: 'mid', soft: true,
          when(c) { return /损\s*耗|来\s*料|边角料|加\s*工/.test(c.raw); },
          test(c) {
            const ev = scan(c.raw, /损耗[^。\n]{0,12}由(?:甲方|委托方|需方|定作方)[^。\n]{0,4}(?:承担|负担)/, 3);
            if (!ev.length) return { hit: false };
            return { hit: true, evidence: ev.map(m => ({ idx: m.idx, text: evidenceOf(c.raw, m.idx, m.text.length) })), advice: '把加工损耗约定由委托方（我方）承担——合理损耗通常应由受托方在报价内消化；方向写反等于给对方留了免费损耗空间，应改为「定额内损耗由受托方承担，超定额部分按责任划分」' };
          }
        }
      ]
    },
    {
      slug: 'newenergy', name: '新能源',
      detect: /光\s*伏|风\s*电|储\s*能|充电桩|电\s*站|并\s*网|组\s*件|逆变器|绿\s*电|碳资产|发电量/,
      rules: [
        {
          id: 'ne-1', ref: 'Q3@newenergy', legal: '《承装（修、试）电力设施许可证管理办法》', src: '必备条款焦点 1', name: '未约定电力设施许可与安全生产许可', level: 'high', soft: true,
          test(c) {
            const miss = [];
            if (!/承装|电力设施许可/.test(c.raw)) miss.push('承装（修、试）电力设施许可');
            if (!/安全生产许可/.test(c.raw)) miss.push('安全生产许可证');
            if (!miss.length) return { hit: false, note: '两项许可已约定' };
            return { hit: true, evidence: [], advice: '缺：' + miss.join('、') + '——电力施工/安装属许可作业，无证施工会导致合同无法履行并被处罚；应约定资质等级覆盖本工程并要求提供复印件备案' };
          }
        },
        {
          id: 'ne-2', ref: 'L4@newenergy', legal: '《民法典》第 585 条', src: '必备条款焦点 3', name: '发电量/可用率保证无考核与补偿', level: 'mid',
          when(c) { return /发电量|可用率|利用率|效率保证/.test(c.raw); },
          test(c) {
            if (!/保\s*证|承\s*诺|不低于/.test(c.raw)) return { hit: false, note: '未作发电量/可用率保证' };
            if (/补\s*偿|扣\s*减|赔\s*付|考\s*核/.test(c.raw)) return { hit: false, note: '已有考核与补偿机制' };
            return { hit: true, evidence: [], advice: '约定了发电量/可用率保证却没有考核方法与补偿机制——这种保证是无法执行的空话；应写明考核周期、计算方法（按差额电量折算）与扣减/赔付比例' };
          }
        },
        {
          id: 'ne-3', ref: 'V1@newenergy', legal: '《民法典》第 615 条', src: '业务细分·光伏', name: '未约定功率衰减率', level: 'mid',
          when(c) { return /光\s*伏|组\s*件|逆变器|储\s*能/.test(c.raw); },
          test(c) {
            if (/衰减|循环寿命|容量保持|首年衰减/.test(c.raw)) return { hit: false, note: '已约定衰减/寿命' };
            return { hit: true, evidence: [], advice: '光伏/储能设备未约定功率衰减率或循环寿命——组件最常见的争议就是「三年后发电量掉了 20% 算不算坏」；应写明首年衰减与逐年衰减上限、容量保持率及未达标的赔付' };
          }
        },
        {
          id: 'ne-4', ref: 'Q7@newenergy', legal: '《建筑法》第 28、29 条', src: '必备条款焦点 8', name: '未约定禁止转包与分包审批', level: 'high',
          when(c) { return /分\s*包|EPC|总承包|总\s*包/.test(c.raw); },
          test(c) {
            if (/禁止转包|不得转包|违法分包|书面同意|书面批准/.test(c.raw)) return { hit: false, note: '已约定转包禁止/分包审批' };
            return { hit: true, evidence: [], advice: '未约定禁止转包与分包审批——转包、违法分包会导致合同无效且责任主体混乱；应写明「未经我方书面同意不得分包，禁止转包，分包方行为由总包方承担连带责任」' };
          }
        },
        {
          id: 'ne-5', ref: 'V3@newenergy', legal: '《民法典》第 799 条', src: '必备条款焦点 2', name: '并网验收标准或节点不清', level: 'mid', soft: true,
          when(c) { return /并\s*网/.test(c.raw); },
          test(c) {
            if (/验收标准|并网节点|验收节点|并网条件|并网时间/.test(c.raw)) return { hit: false, note: '并网验收已明确' };
            return { hit: true, evidence: [], advice: '提到并网但未约定验收标准与并网节点——并网是电价起算与违约认定的分水岭；应写明并网条件、节点日期与延期违约责任' };
          }
        },
        {
          id: 'ne-6', ref: 'L3@newenergy', legal: '《安全生产法》第 49 条', src: '必备条款焦点 5', name: '未约定安全责任与保险', level: 'mid',
          when(c) { return /施\s*工|安\s*装|电\s*站|运\s*维/.test(c.raw); },
          test(c) {
            if (/保\s*险|工程险|责任险|财产险/.test(c.raw)) return { hit: false, note: '已约定保险' };
            return { hit: true, evidence: [], advice: '施工/安装/运维未约定保险与安全责任——人身与第三者责任事故的赔付额可能远超合同额；应约定工程一切险、第三者责任险，以及对外先行赔付后按过错追偿' };
          }
        }
      ]
    },
    {
      slug: 'newretail', name: '新零售',
      detect: /带\s*货|直\s*播|达\s*人|GMV|坑位费|佣\s*金|店\s*铺|代\s*播|社区团购|加\s*盟|新零售|分\s*销/,
      rules: [
        {
          id: 'nr-1', ref: 'V1@newretail', legal: '《民法典》第 510 条', src: '必备条款焦点 9', name: '未约定 GMV 计算口径', level: 'mid', soft: true,
          when(c) { return /GMV|带\s*货|佣\s*金|直\s*播/.test(c.raw); },
          test(c) {
            if (/(?:下单|支付|核销|确认收货)[^。\n]{0,12}(?:口径|为准|计算)|退货[^。\n]{0,8}(?:剔除|扣除)/.test(c.raw)) return { hit: false, note: 'GMV 口径已约定' };
            return { hit: true, evidence: [], advice: '带货/佣金结算未约定 GMV 算到哪一步（下单、支付、核销还是确认收货），也没写退货是否剔除——这是带货合同最集中的争议点；应把口径写进一张表并与佣金、退款扣回对齐' };
          }
        },
        {
          id: 'nr-2', ref: 'P4@newretail', legal: '《民法典》第 566 条', src: '必备条款焦点 8', name: '佣金未约定退货扣回', level: 'mid',
          when(c) { return /坑位费|佣\s*金|抽\s*成|服务费/.test(c.raw); },
          test(c) {
            if (/扣回|退回[^。\n]{0,8}佣金|退货[^。\n]{0,12}佣金/.test(c.raw)) return { hit: false, note: '已约定退货佣金扣回' };
            return { hit: true, evidence: [], advice: '约定佣金但未写退货后的佣金扣回——高退货率类目（服饰、美妆）退货后仍付佣金，等于为无效销售付费；应写明「退货订单对应佣金于次期结算时扣回」' };
          }
        },
        {
          id: 'nr-3', ref: 'I2@newretail', legal: '《民法典》第 127 条', src: '必备条款焦点 10', name: '账号/店铺权属与后台权限未约定', level: 'mid',
          when(c) { return /账\s*号|店\s*铺|后\s*台|代\s*播|代\s*运营/.test(c.raw); },
          test(c) {
            const miss = [];
            if (!/权属|归属|所有权|归[^。\n]{0,8}所有/.test(c.raw)) miss.push('权属');
            if (!/后台|权限|密码|绑定/.test(c.raw)) miss.push('后台权限');
            if (!miss.length) return { hit: false, note: '权属与权限均已约定' };
            return { hit: true, evidence: [], advice: '缺：' + miss.join('、') + '——代运营做起来的店铺归谁，是所有代运营纠纷的起点；应写明账号/店铺归品牌方所有，服务方仅受托运营，终止后限期移交密码与后台权限' };
          }
        },
        {
          id: 'nr-4', ref: 'T@newretail', legal: '《反垄断法》第 18 条', src: '必备条款焦点 3', name: '排他/独家无业绩前提与退出', level: 'mid', soft: true,
          when(c) { return /排\s*他|独\s*家|仅\s*限/.test(c.raw); },
          test(c) {
            if (!/排\s*他|独\s*家/.test(c.raw)) return { hit: false, note: '未约定排他' };
            if (/业\s*绩|销售目标|退出|解\s*除|回\s*收/.test(c.raw)) return { hit: false, note: '排他已附业绩前提/退出机制' };
            return { hit: true, evidence: [], advice: '约定排他/独家但未附业绩前提与退出机制——对方不投入你也换不了人；应改为「排他以年度销售目标达成为前提，连续两个季度未达标可解除并回收授权」' };
          }
        },
        {
          id: 'nr-5', ref: 'P6@newretail', legal: '《民法典》第 582 条', src: '必备条款焦点 6', name: '退换货条件未约定', level: 'low', soft: true,
          when(c) { return /退换货|退\s*货/.test(c.raw); },
          test(c) {
            if (/滞\s*销|临\s*期|不影响二次销售|比\s*例|条\s*件/.test(c.raw)) return { hit: false, note: '退换货条件已约定' };
            return { hit: true, evidence: [], advice: '有退换货约定但没有条件边界——「随时可退」会把库存风险全转给你；应写明可退情形、比例上限、时限与费用承担' };
          }
        },
        {
          id: 'nr-6', ref: 'D2@newretail', legal: '《个人信息保护法》第 21 条', src: '必备条款焦点 7', name: '消费者个人信息受托处理未约定', level: 'mid',
          when(c) { return /消费者|用户信息|个人信息|会\s*员|订单数据/.test(c.raw); },
          test(c) {
            if (/受托处理|个人信息保护|告知同意|最小必要/.test(c.raw)) return { hit: false, note: '已约定个人信息处理' };
            return { hit: true, evidence: [], advice: '涉消费者/会员数据但未约定受托处理规则——品牌方是处理者，服务方是受托处理者，须约定处理目的、期限、安全措施与不得留存；缺这条，数据泄露时责任无法切割' };
          }
        },
        {
          id: 'nr-7', ref: 'Q1@newretail', legal: '《广告法》第 38 条', src: '业务细分·达人带货', name: '达人未承诺实际使用', level: 'mid', soft: true,
          when(c) { return /达\s*人|主\s*播|KOL|KOC|代\s*言/.test(c.raw); },
          test(c) {
            if (/实际使用|使用过|体验过|试用/.test(c.raw)) return { hit: false, note: '已约定实际使用承诺' };
            return { hit: true, evidence: [], advice: '达人/主播合作未约定「已实际使用商品或接受服务」——《广告法》第 38 条禁止为未使用过的商品作推荐，违反会被处罚并可向达人追偿；应写入使用承诺与违约金' };
          }
        }
      ]
    },
    {
      slug: 'realestate', name: '建筑地产',
      detect: /工\s*程|施\s*工|承\s*包|分\s*包|商品房|物\s*业|租\s*赁|出\s*让|竣\s*工|质保金|监\s*理|装\s*修|商\s*铺|写字楼|房\s*屋/,
      rules: [
        {
          id: 're-1', ref: 'P3@realestate', legal: '《建设工程质量保证金管理办法》第 7 条', src: '必备条款焦点 3', name: '质保金比例超 3%', level: 'mid',
          when(c) { return /质保金|质量保证金/.test(c.raw); },
          test(c) {
            const m = /(?:质保金|质量保证金)[^。\n]{0,30}?(\d+(?:\.\d+)?)\s*%/.exec(c.raw) || /(\d+(?:\.\d+)?)\s*%[^。\n]{0,12}(?:质保金|质量保证金)/.exec(c.raw);
            if (!m) return { hit: true, soft: true, evidence: [], advice: '约定质保金但未写比例——比例不明扣款就没有依据；法定上限为工程价款结算总额的 3%，建议写明「按结算总额 3% 预留」' };
            const v = parseFloat(m[1]);
            if (v > 3) return { hit: true, evidence: [{ idx: m.index, text: evidenceOf(c.raw, m.index, m[0].length), note: '约定 ' + v + '%' }], advice: '质保金约定 ' + v + '%，超过 3% 上限——超出部分不受支持，且容易被对方作为拖欠工程款的反诉点' };
            return { hit: false, note: '质保金 ' + v + '%，未超 3%' };
          }
        },
        {
          id: 're-2', ref: 'V2@realestate', legal: '《建设工程质量保证金管理办法》第 2 条', src: '必备条款焦点 3', name: '缺陷责任期超 2 年', level: 'mid',
          when(c) { return /缺陷责任期/.test(c.raw); },
          test(c) {
            const m = /缺陷责任期[^。\n]{0,20}?(\d+)\s*(个\s*月|月|年)/.exec(c.raw);
            if (!m) return { hit: true, soft: true, evidence: [], advice: '有缺陷责任期但未写具体期限——一般 1 年、最长不超过 2 年；期限不明会导致质保金返还时点无法确定' };
            const n = parseInt(m[1], 10) * (/年/.test(m[2]) ? 12 : 1);
            if (n > 24) return { hit: true, evidence: [{ idx: m.index, text: evidenceOf(c.raw, m.index, m[0].length), note: '约定 ' + n + ' 个月' }], advice: '缺陷责任期约定 ' + n + ' 个月，超过 2 年上限——超出部分无效，但会把质保金返还拖成争议' };
            return { hit: false, note: '缺陷责任期 ' + n + ' 个月' };
          }
        },
        {
          id: 're-3', ref: 'V1@realestate', legal: '《城市房地产开发经营管理条例》第 17 条', src: '必备条款焦点 5', name: '交付条件未写竣工验收备案', level: 'high',
          when(c) { return /商品房|交\s*房|交付条件/.test(c.raw); },
          test(c) {
            if (/竣工验收备案|备案证明|消防验收/.test(c.raw)) return { hit: false, note: '交付条件含竣工验收备案' };
            return { hit: true, evidence: [], advice: '交付条件只写「竣工」未写「竣工验收备案」——未备案不得交付使用，购房人可拒收并主张逾期交房违约金；应写明交付条件为取得竣工验收备案证明并交付「两书一表」' };
          }
        },
        {
          id: 're-4', ref: 'M@realestate', legal: '《商品房销售管理办法》第 20 条', src: '必备条款焦点 5', name: '面积差异 3% 规则缺失', level: 'mid',
          when(c) { return /商品房|预\s*售|面积差异|套\s*内/.test(c.raw); },
          test(c) {
            if (/3\s*%|百分之三/.test(c.raw)) return { hit: false, note: '已约定 3% 规则' };
            return { hit: true, evidence: [], advice: '未约定面积差异处理规则——误差比绝对值 3% 以内据实结算，超出 3% 买受人有权退房；不写就按法定，但约定不明常引发补差价争议' };
          }
        },
        {
          id: 're-5', ref: 'Q7@realestate', legal: '《建筑法》第 28、29 条', src: '高频风险 TOP 8', name: '转包/违法分包/挂靠未禁止', level: 'high',
          when(c) { return /施\s*工|分\s*包|承\s*包/.test(c.raw); },
          test(c) {
            if (!/转\s*包|违法分包|挂\s*靠/.test(c.raw)) {
              if (/禁止|不得/.test(c.raw)) return { hit: false, note: '未见转包表述，且有禁止性条款' };
              return { hit: true, soft: true, evidence: [], advice: '施工/承包合同未写禁止转包、违法分包与挂靠——转包会导致合同无效、责任主体混乱，农民工工资还要总包兜底；应明确禁止并约定违约责任与解除权' };
            }
            if (/禁止|不得|严\s*禁/.test(c.raw)) return { hit: false, note: '已约定禁止转包/违法分包' };
            return { hit: true, evidence: [], advice: '提到转包/违法分包/挂靠却没有禁止性表述——等于默认允许；应立即补入禁止条款与违约金' };
          }
        },
        {
          id: 're-6', ref: 'Q@realestate', legal: '《保障农民工工资支付条例》第 24、30 条', src: '必备条款焦点·劳务分包', name: '未约定农民工工资专户与总包代发', level: 'mid',
          when(c) { return /农民工|劳务分包|施\s*工|总\s*包/.test(c.raw); },
          test(c) {
            if (/专用账户|工资专户|代\s*发|实名制/.test(c.raw)) return { hit: false, note: '已约定工资专户/代发' };
            return { hit: true, evidence: [], advice: '未约定农民工工资专用账户与总包代发——分包欠薪时总包要先行清偿，这是法定兜底；应写明专户、实名制考勤与代发流程，并把工资支付作为付款前提' };
          }
        },
        {
          id: 're-7', ref: 'T3@realestate', legal: '《民法典》第 944 条', src: '高频风险 TOP 22', name: '约定断水断电等自力救济', level: 'high',
          test(c) {
            const ev = scan(c.raw, /断\s*水|断\s*电|断\s*气|停\s*水|停\s*电|锁\s*门|更\s*换\s*门\s*禁|门禁密码|停\s*业/, 4);
            if (!ev.length) return { hit: false };
            return { hit: true, evidence: ev.map(m => ({ idx: m.idx, text: evidenceOf(c.raw, m.idx, m.text.length) })), advice: '约定以断水、断电、锁门、改门禁密码等方式催费——这类自力救济条款易被认定无效，造成损失还要赔偿；催收只能走违约金、保证金抵扣与司法途径' };
          }
        },
        {
          id: 're-8', ref: 'T2@realestate', legal: '《民法典》第 725 条', src: '业务细分·房屋租赁', name: '未交待买卖不破租赁', level: 'mid', soft: true,
          when(c) { return /租\s*赁/.test(c.raw) && /所有权变动|转\s*让|抵\s*押|出\s*售|出\s*卖/.test(c.raw); },
          test(c) {
            if (/不影响[^。\n]{0,12}租赁|买卖不破|受让人[^。\n]{0,10}承继/.test(c.raw)) return { hit: false, note: '已交待买卖不破租赁' };
            return { hit: true, evidence: [], advice: '租赁期内可能发生所有权变动，但未交待「买卖不破租赁」与受让人承继——写反了（把被处分当作解除事由）更糟：承租人可以主张继续履行；应写明所有权变动不影响合同，受让人承继权利义务' };
          }
        },
        {
          id: 're-9', ref: 'T@realestate', legal: '《建筑法》第 7、64 条', src: '业务细分·施工总承包', name: '报建报批责任未划分', level: 'mid',
          when(c) { return /施\s*工|开\s*工|工\s*程/.test(c.raw); },
          test(c) {
            if (/施工许可|报\s*建|报\s*批|规划许可/.test(c.raw)) return { hit: false, note: '已划分报建报批责任' };
            return { hit: true, evidence: [], advice: '未划分报建报批（规划许可、施工许可）的办理责任与费用——未取得施工许可不得开工，因一方迟延办理导致停工窝工的损失无人归口；应写明由谁办、期限与费用' };
          }
        },
        {
          id: 're-10', ref: 'T@realestate', legal: '《闲置土地处置办法》第 2 条', src: '异议期与期限默认·土地出让', name: '出让合同未约定动工期限', level: 'mid', soft: true,
          when(c) { return /出\s*让|招拍挂|竞\s*得|宗\s*地/.test(c.raw); },
          test(c) {
            if (/动\s*工|开工期限|开发建设/.test(c.raw)) return { hit: false, note: '已约定动工期限' };
            return { hit: true, evidence: [], advice: '土地出让/转让未约定动工期限与顺延事由——闲置认定与闲置费、无偿收回都从这里起算；应写明动工期限、政府原因顺延且不计征闲置费' };
          }
        }
      ]
    },
    {
      slug: 'newmedia', name: '新媒体',
      detect: /新媒体|小红书|抖\s*音|微\s*博|视\s*频\s*号|公众号|KOL|KOC|MCN|代\s*运营|广告(?:投放|发布|代理)|信息流|内\s*容\s*制\s*作|达\s*人|直\s*播/,
      rules: [
        {
          id: 'nm-1', ref: 'P2@newmedia', legal: '《民法典》第 585 条', src: '必备条款焦点 7', name: '效果承诺无兜底', level: 'mid',
          test(c) {
            const ev = scan(c.raw, /保(?:证|障)[^。\n]{0,12}?(?:销量|销售额|GMV|曝\s*光|粉丝|涨\s*粉|播放量|转\s*化|ROI|排\s*名)|(?:销量|GMV|ROI|曝光量|涨粉)[^。\n]{0,8}?(?:保证|不低于|达到)/, 4);
            if (!ev.length) return { hit: false };
            if (/(?:赔\s*偿|扣\s*减|减\s*免|退\s*还|上\s*限|封\s*顶)|以[^。\n]{0,10}?为限|兜\s*底/.test(c.raw)) return { hit: false, note: '有效果承诺，且已设赔付/扣减规则' };
            return { hit: true, evidence: ev.map(m => ({ idx: m.idx, text: evidenceOf(c.raw, m.idx, m.text.length) })), advice: '约定销量/涨粉/ROI 等效果承诺却无兜底——未达标时责任无法界定；平台流量不受控，建议改为「服务量承诺（条数/时长/达人量级）＋达标奖励」或写明扣减比例上限' };
          }
        },
        {
          id: 'nm-2', ref: 'I2@newmedia', legal: '《民法典》第 127 条', src: '必备条款焦点 3', name: '账号权属与交接未约定', level: 'mid', soft: true,
          when(c) { return /账\s*号|粉\s*丝/.test(c.raw); },
          test(c) {
            const miss = [];
            if (!/账号[^。\n]{0,20}?(?:权属|归属|所有权|归[^。\n]{0,6}?所有)|(?:权属|归属)[^。\n]{0,10}?账号/.test(c.raw)) miss.push('权属归属');
            if (!/交\s*接|移\s*交|迁\s*移|过\s*户|转\s*移/.test(c.raw)) miss.push('终止后交接');
            if (!miss.length) return { hit: false, note: '已约定账号权属与交接' };
            return { hit: true, evidence: [], advice: '账号条款缺：' + miss.join('、') + '——代运营最常见的纠纷就是「做起来的号算谁的」；应写明账号归委托方所有，服务方仅受托运营，终止后限期移交密码、绑定手机与后台权限' };
          }
        },
        {
          id: 'nm-3', ref: 'Q1@newmedia', legal: '《人工智能生成合成内容标识办法》', src: '业务细分·AI 生成内容', name: '未约定 AI 生成内容标识', level: 'mid', soft: true,
          when(c) { return /AI|人工智能|AIGC|生成式|大模型/i.test(c.raw); },
          test(c) {
            if (/(?:标\s*识|标\s*注|水\s*印)[^。\n]{0,15}?(?:AI|人工智能|生成)|(?:AI|人工智能|生成式)[^。\n]{0,15}?(?:标\s*识|标\s*注|水\s*印)/i.test(c.raw)) return { hit: false, note: '已约定 AI 生成内容标识' };
            return { hit: true, evidence: [], advice: '涉及 AI 生成内容但未约定标识义务——《人工智能生成合成内容标识办法》要求显式/隐式标识；应写明由谁添加、由谁担责' };
          }
        },
        {
          id: 'nm-4', ref: 'Q1@newmedia', legal: '《广告法》第 9 条', src: '推广与渠道合规·广告审查', name: '未约定禁用词与审核责任', level: 'mid', soft: true,
          when(c) { return /广\s*告|投\s*放|推\s*广|内\s*容/.test(c.raw); },
          test(c) {
            if (/禁用词|极限词|违禁词|广告法|审\s*核(?:责任|义务)|合规(?:审查|审核)/.test(c.raw)) return { hit: false, note: '已约定禁用词/合规审核' };
            return { hit: true, evidence: [], advice: '约定广告/内容义务但未写禁用词审核与责任归属——「最」「第一」「国家级」等极限词违法（《广告法》第 9 条），罚款由广告主承担但常向服务方追偿；应写明谁初筛、谁终审' };
          }
        },
        {
          id: 'nm-5', ref: 'Q1@newmedia', legal: '《广告法》第 14、44 条', src: '广告发布全链路合规 4', name: '互联网广告未约定标识与一键关闭', level: 'mid',
          when(c) { return /互联网广告|信息流|弹\s*出|朋\s*友\s*圈|小\s*程\s*序|详情页|开屏/.test(c.raw); },
          test(c) {
            const miss = [];
            if (!/标明[^。\n]{0,6}广告|广告标识|显著标明/.test(c.raw)) miss.push('标明「广告」');
            if (!/一键关闭|关闭标志|可关闭/.test(c.raw)) miss.push('一键关闭');
            if (!miss.length) return { hit: false, note: '标识与关闭均已约定' };
            return { hit: true, evidence: [], advice: '互联网广告缺：' + miss.join('、') + '——可识别性与一键关闭是硬性要求（《广告法》第 14、44 条），不合规会被处罚且常由发布方承担；应写入验收标准' };
          }
        },
        {
          id: 'nm-6', ref: 'I2@newmedia', legal: '《著作权法》第 10 条', src: '必备条款焦点 3', name: '素材版权链未约定', level: 'mid',
          when(c) { return /素\s*材|音\s*乐|字\s*体|图\s*库|肖\s*像|剧\s*照|配\s*乐/.test(c.raw); },
          test(c) {
            if (/授权|版权|著作权|许可/.test(c.raw)) return { hit: false, note: '已约定素材授权' };
            return { hit: true, evidence: [], advice: '使用音乐/字体/图库/肖像素材但未约定授权由谁取得——版权方索赔通常找发布方；应写明「素材授权链由服务方保证取得并提供证明，侵权由其赔偿」' };
          }
        },
        {
          id: 'nm-7', ref: 'P2@newmedia', legal: '《民法典》第 585 条', src: '必备条款焦点 7', name: '违约金无封顶', level: 'low', soft: true,
          when(c) { return /违\s*约\s*金/.test(c.raw); },
          test(c) {
            if (/上\s*限|封\s*顶|不超过|以[^。\n]{0,10}为限/.test(c.raw)) return { hit: false, note: '违约金已设上限' };
            return { hit: true, evidence: [], advice: '违约金未设上限——内容行业单次事故的传播损失可能远超合同额，无封顶会让赔偿不可预期；建议改为「单次上限＋年度累计封顶」' };
          }
        }
      ]
    }
  ];

  /* ==================================================================
   * 2026-12-14 增补：行业层硬指标 5 条
   *
   * 为什么是 5 条不是几十条：先把现有 62 条的选点逐条过了一遍，覆盖已经相当扎实
   * （质保金 3%、缺陷责任期 2 年、面积差异 3%、派遣三性、竞业补偿 30% 都在）。
   * 真正缺的、且**能靠法定数值或明确禁止性规定直接判定**的只有这 5 条。
   * 硬凑条数只会推高误报——软判断规则在没有测试样例的情况下基本等于噪声。
   *
   * 收条标准（写新规则前先过一遍）：能说出具体条号或具体数字，且判据不依赖语境。
   * 用追加而不改原数组：原 62 条一动，冒烟基线全得重算，回滚也麻烦。
   * ================================================================== */
  (function(){
    var ADD = {
      /* 人力资源：试用期工资不得低于约定工资的 80%（劳动合同法第 20 条） */
      hr: [{
        id: 'hr-8', ref: 'Q3@hr', legal: '《劳动合同法》第 20 条', src: '试用期工资',
        name: '试用期工资低于约定工资 80%', level: 'high',
        test: function(c){
          if (!/试\s*用\s*期/.test(c.raw)) return { hit: false };
          var tri = c.raw.match(/试\s*用\s*期[^。\n]{0,40}?(\d[\d,]*(?:\.\d+)?)\s*元/);
          var reg = c.raw.match(/(?:转\s*正|正\s*式|期\s*满\s*后)[^。\n]{0,40}?(\d[\d,]*(?:\.\d+)?)\s*元/);
          if (!tri || !reg) return { hit: false, note: '未见可比较的试用期与转正工资金额' };
          var a = parseFloat(String(tri[1]).replace(/,/g, ''));
          var b = parseFloat(String(reg[1]).replace(/,/g, ''));
          if (!(a > 0 && b > 0) || a >= b * 0.8) return { hit: false };
          return {
            hit: true,
            evidence: [{ idx: tri.index, text: evidenceOf(c.raw, tri.index, 36),
                         note: '试用期 ' + a + ' 元 / 转正 ' + b + ' 元（约 ' + Math.round(a / b * 100) + '%）' }],
            advice: '试用期工资不得低于本单位相同岗位最低档工资或劳动合同约定工资的 80%，且不得低于当地最低工资'
                  + '（《劳动合同法》第 20 条）；差额要补，还可能被加付赔偿'
          };
        }
      }, {
        id: 'hr-9', ref: 'Q3@hr', legal: '《劳动合同法》第 19 条', src: '试用期次数',
        name: '再次约定或延长试用期', level: 'mid',
        test: function(c){
          var re = /再次\s*(?:约定|设置|进入)|重新\s*试\s*用|延长\s*试\s*用\s*期|试\s*用\s*期\s*(?:延\s*长|顺\s*延)/;
          var m = c.raw.match(re);
          if (!m) return { hit: false };
          return {
            hit: true,
            evidence: [{ idx: m.index, text: evidenceOf(c.raw, m.index, 30), note: '出现再次／延长试用期的约定' }],
            advice: '同一用人单位与同一劳动者只能约定一次试用期（《劳动合同法》第 19 条）；再次约定或延长部分无效，'
                  + '还可能被认定为已转正、按转正工资补差'
          };
        }
      }],

      /* 新零售：排除七日无理由退货（消费者权益保护法第 25 条） */
      newretail: [{
        id: 'nr-8', ref: 'Q1@newretail', legal: '《消费者权益保护法》第 25 条', src: '无理由退货',
        name: '排除七日无理由退货', level: 'high',
        test: function(c){
          var ev = scan(c.raw, /(?:不支持|不适用|不享受|概不|不予)[^。\n]{0,10}(?:七日|7\s*日|七天|无理由)[^。\n]{0,6}退|一经售出[^。\n]{0,8}不退|不退不换/, 3);
          if (!ev.length) return { hit: false };
          /* 法定除外：定作、鲜活易腐、已拆封音像/软件、报刊、在线下载——写了就不判 */
          if (/定\s*作|鲜\s*活\s*易\s*腐|拆\s*封[^。\n]{0,6}(?:音像|软件|计算机)|报\s*纸|期\s*刊|在\s*线\s*下\s*载/.test(c.raw)) {
            return { hit: false, note: '存在法定除外情形' };
          }
          return {
            hit: true,
            evidence: ev.map(function(m){ return { idx: m.idx, text: evidenceOf(c.raw, m.idx, m.text.length) }; }),
            advice: '网络等方式销售商品，消费者有权自收货之日起七日内无理由退货（《消费者权益保护法》第 25 条）；'
                  + '除定作、鲜活易腐、已拆封音像制品、报刊等法定情形外，约定「不退不换」无效'
          };
        }
      }, {
        id: 'nr-9', ref: 'Q1@newretail', legal: '《电子商务法》第 38 条', src: '平台责任',
        name: '平台未约定侵权通知与必要措施', level: 'mid', soft: true,
        test: function(c){
          if (!/平\s*台|商\s*城|店\s*铺|入\s*驻/.test(c.raw)) return { hit: false };
          if (/通知[^。\n]{0,20}(?:删除|下架|屏蔽)|(?:删除|下架|屏蔽)[^。\n]{0,20}通知|必要措施|侵权(?:处置|处理)/.test(c.raw)) {
            return { hit: false, note: '已约定侵权处置流程' };
          }
          return {
            hit: true, evidence: [],
            advice: '平台知道或应当知道平台内经营者侵害消费者权益未采取必要措施的，依法与该经营者承担连带责任'
                  + '（《电子商务法》第 38 条）；协议应写明「通知—删除—复查」流程与响应时限'
          };
        }
      }],

      /* 食品：惩罚性赔偿以货抵充（食品安全法第 148 条） */
      food: [{
        id: 'food-8', ref: 'Q4@food', legal: '《食品安全法》第 148 条', src: '惩罚性赔偿',
        name: '惩罚性赔偿以货品或优惠抵充', level: 'high',
        test: function(c){
          if (!/(?:十\s*倍|惩罚性赔偿|价款\s*十倍)/.test(c.raw)) return { hit: false };
          var ev = scan(c.raw, /(?:以|用)[^。\n]{0,12}(?:货|产品|实物|等价|优惠券|代金券|购物券)[^。\n]{0,12}(?:抵|折|充|替代)|赔\s*偿[^。\n]{0,10}(?:以货|以产品|折算)/, 3);
          if (!ev.length) return { hit: false };
          return {
            hit: true,
            evidence: ev.map(function(m){ return { idx: m.idx, text: evidenceOf(c.raw, m.idx, m.text.length) }; }),
            advice: '食品惩罚性赔偿是法定金钱赔偿（《食品安全法》第 148 条），约定以货抵充、以券替代不能免除赔付义务，'
                  + '还可能被认定为减轻自身责任的无效条款'
          };
        }
      }]
    };

    /* 金融借贷库（2026-12-14 新建）
     * 依据全部取自库内《民法典》借款合同（667／670／674–677／679／680）与保证合同（681／686／691–694）各条。
     * **为什么不引《民间借贷司法解释》条号**：该解释原文抓不到——最高法系统站点（公报站、国际商事法庭）
     * 对脚本请求一律 302，能抓到的都是案例文里的零散引用，凑不出可交叉验证的全文。
     * 宁可只用库内实有条文，也不凭记忆写条号。LPR 四倍的司法口径写在 advice 里，明说是「司法实践口径」而非条文。 */
    INDUSTRY_LIBS.push({
      slug: 'finance', name: '金融借贷',
      detect: /(?:借\s*款|贷\s*款)\s*(?:合\s*同|协\s*议|人|方|金\s*额)|出\s*借\s*人|借\s*款\s*人|融\s*资\s*租\s*赁\s*合\s*同|授\s*信\s*(?:额\s*度|协\s*议)|还\s*本\s*付\s*息|借\s*据/,
      rules: [{
        id: 'fin-1', ref: 'Q1@finance', legal: '《民法典》第 670 条', src: '砍头息',
        name: '利息预先从本金中扣除', level: 'high',
        test: function(c){
          var ev = scan(c.raw, /预\s*先\s*(?:扣\s*除|扣\s*收|从[^。\n]{0,8}扣)|(?:从|在)\s*本\s*金\s*(?:中|里)\s*(?:扣|预扣|直接扣)|(?:服\s*务\s*费|咨\s*询\s*费|手\s*续\s*费|管\s*理\s*费)[^。\n]{0,16}(?:从|在)\s*本\s*金[^。\n]{0,8}扣|实\s*付\s*金\s*额\s*[=＝]\s*本\s*金\s*[-－]\s*利\s*息/, 3);
          if (!ev.length) return { hit: false };
          return {
            hit: true,
            evidence: ev.map(function(m){ return { idx: m.idx, text: evidenceOf(c.raw, m.idx, m.text.length) }; }),
            advice: '利息不得预先在本金中扣除（《民法典》第 670 条）；预扣的，按实际借款数额返还本金并计息。'
                  + '以服务费、咨询费、管理费名义先扣的，司法实践同样按实际到账金额认定本金'
          };
        }
      }, {
        id: 'fin-2', ref: 'Q2@finance', legal: '《民法典》第 686 条', src: '保证方式',
        name: '保证方式约定不明（按一般保证担责）', level: 'mid', soft: true,
        test: function(c){
          if (!/(?:保\s*证\s*人|担\s*保\s*人|保\s*证\s*担\s*保)/.test(c.raw)) return { hit: false };
          if (/连\s*带\s*责\s*任\s*保\s*证|连\s*带\s*保\s*证|连\s*带\s*责\s*任/.test(c.raw)) return { hit: false, note: '已明确连带责任保证' };
          if (/一\s*般\s*保\s*证/.test(c.raw)) return { hit: false, note: '已明确一般保证' };
          return {
            hit: true, evidence: [],
            advice: '未写明保证方式。依《民法典》第 686 条，约定不明的按**一般保证**承担责任——'
                  + '债权人须先就主债务人财产强制执行无效果，才能向保证人主张，与多数出借人的预期相反。'
                  + '要连带责任，必须逐字写「连带责任保证」'
          };
        }
      }, {
        id: 'fin-3', ref: 'Q2@finance', legal: '《民法典》第 692 条', src: '保证期间',
        name: '未约定保证期间', level: 'mid', soft: true,
        test: function(c){
          if (!/(?:保\s*证\s*人|担\s*保\s*人)/.test(c.raw)) return { hit: false };
          if (/保\s*证\s*期\s*间/.test(c.raw)) return { hit: false, note: '已约定保证期间' };
          return {
            hit: true, evidence: [],
            advice: '未约定保证期间。依《民法典》第 692 条，为主债务履行期限届满之日起六个月，'
                  + '且不发生中止、中断和延长；逾期未依法主张，保证人免责。建议明确约定（如「主债务履行期届满之日起三年」）'
          };
        }
      }, {
        id: 'fin-4', ref: 'Q1@finance', legal: '《民法典》第 680 条', src: '利息约定',
        name: '利息约定不明或口头计息', level: 'mid',
        test: function(c){
          var ev = scan(c.raw, /利\s*息\s*(?:另\s*议|另\s*行\s*协\s*商|按\s*行\s*规|按\s*惯\s*例|口\s*头\s*约\s*定|面\s*议)|(?:利\s*率|利\s*息)[^。\n]{0,6}(?:待\s*定|另\s*定|不\s*详)/, 3);
          if (!ev.length) return { hit: false };
          return {
            hit: true,
            evidence: ev.map(function(m){ return { idx: m.idx, text: evidenceOf(c.raw, m.idx, m.text.length) }; }),
            advice: '利息约定不明：自然人之间借贷视为没有利息（《民法典》第 680 条），出借人将无法主张利息；'
                  + '非自然人之间可结合交易习惯、市场报价利率确定。利率、计息方式、付息周期都应写清'
          };
        }
      }, {
        id: 'fin-5', ref: 'Q1@finance', legal: '《民法典》第 680 条', src: '利率上限',
        name: '约定利率可能超过司法保护上限', level: 'mid',
        test: function(c){
          var ev = [], m;
          /* 中文数字：合同里「日万分之五」「百分之二十」几乎都写汉字，只认阿拉伯数字会漏 */
          function cnNum(s){
            if (/^\d+(?:\.\d+)?$/.test(s)) return parseFloat(s);
            var d = { '零':0,'一':1,'二':2,'两':2,'三':3,'四':4,'五':5,'六':6,'七':7,'八':8,'九':9 };
            if (s === '十') return 10;
            if (s.length === 1) return d[s] === undefined ? null : d[s];
            if (s.charAt(0) === '十') return 10 + (d[s.charAt(1)] || 0);
            if (s.charAt(1) === '十') return (d[s.charAt(0)] || 0) * 10 + (s.charAt(2) ? (d[s.charAt(2)] || 0) : 0);
            return null;
          }
          /* 违约金也常写「日万分之五」，那是违约金不是利息——同句出现「违约」就不按利率上限判 */
          function isPenalty(idx, len){
            var seg = c.raw.slice(Math.max(0, idx - 20), Math.min(c.raw.length, idx + len + 20));
            return /违\s*约/.test(seg);
          }
          var reYear = /年\s*(?:化\s*)?利\s*率?\s*(?:为|按|[:：])?\s*(\d+(?:\.\d+)?|百分之[一二三四五六七八九十]+)\s*%?/g;
          while ((m = reYear.exec(c.raw))) {
            var v = String(m[1]).indexOf('百分之') === 0 ? cnNum(String(m[1]).replace('百分之','')) : parseFloat(m[1]);
            if (v !== null && v > 15 && !isPenalty(m.index, m[0].length)) {
              ev.push({ idx: m.index, text: evidenceOf(c.raw, m.index, 24), note: '年化 ' + v + '%' });
            }
          }
          var reMon = /月\s*利\s*率?\s*(?:为|按|[:：])?\s*(\d+(?:\.\d+)?|百分之[一二三四五六七八九十]+)\s*%?/g;
          while ((m = reMon.exec(c.raw))) {
            var vm = String(m[1]).indexOf('百分之') === 0 ? cnNum(String(m[1]).replace('百分之','')) : parseFloat(m[1]);
            if (vm !== null && vm * 12 > 15 && !isPenalty(m.index, m[0].length)) {
              ev.push({ idx: m.index, text: evidenceOf(c.raw, m.index, 24),
                        note: '月 ' + vm + '%（年化约 ' + (vm * 12).toFixed(0) + '%）' });
            }
          }
          var reDay = /日\s*(?:利\s*率?\s*)?万\s*分\s*之\s*([\d一二三四五六七八九十]+)/g;
          while ((m = reDay.exec(c.raw))) {
            var raw = cnNum(String(m[1]));
            if (raw === null) continue;
            var vd = raw * 365 / 10000 * 100;
            if (vd > 15 && !isPenalty(m.index, m[0].length)) {
              ev.push({ idx: m.index, text: evidenceOf(c.raw, m.index, 24),
                        note: '日万分之' + m[1] + '（年化约 ' + vd.toFixed(1) + '%）' });
            }
          }
          if (!ev.length) return { hit: false };
          return {
            hit: true, evidence: ev.slice(0, 3),
            advice: '利率偏高，需核算。《民法典》第 680 条禁止高利放贷；民间借贷的司法保护上限为'
                  + '**合同成立时一年期 LPR 的四倍**（按近年 LPR 约 12%–15%，随每月 LPR 浮动），超过部分法院不予支持。'
                  + '这不是条文里的数字，是司法实践口径——签约前按当时的 LPR 核一遍'
          };
        }
      }]
    });

    INDUSTRY_LIBS.forEach(function(lib){
      if (ADD[lib.slug]) lib.rules = lib.rules.concat(ADD[lib.slug]);
    });
  })();

  /* 打上库标记与分组名 */
  INDUSTRY_LIBS.forEach(lib => {
    lib.rules.forEach((r, i) => {
      r.lib = lib.slug;
      r.layer = 'industry';
      r.group = '行业·' + lib.name;
      if (!r.id) r.id = lib.slug + '-' + (i + 1);
    });
  });

  const IND_BY_SLUG = {};
  INDUSTRY_LIBS.forEach(l => { IND_BY_SLUG[l.slug] = l; });

  /* ==================================================================
   * 私有层：使用者自建内控规则
   * 只在浏览器本地（localStorage）保存，不上传；导入导出走 md 六列表
   * 触发条件用可执行的两个词表：any（任一命中即命中）、none（任一命中即排除）
   * override 填写被覆盖的库内规则 ref（如 M3 / food-1），填了则原规则整项让位
   * ================================================================== */
  function privateRuleFrom(p, i) {
    const any = (p.any || []).filter(Boolean);
    const none = (p.none || []).filter(Boolean);
    return {
      id: p.id || ('PR-' + String(i + 1).padStart(2, '0')),
      layer: 'private',
      group: '私有层',
      name: p.name || '私库内控规则',
      level: p.level === 'high' || p.level === 'low' || p.level === 'mid' ? p.level : 'mid',
      ref: p.id || '',
      legal: p.legal || '',
      override: p.override || '',
      stance: p.stance || '',
      test(c) {
        if (none.length && none.some(w => c.raw.indexOf(w) >= 0)) {
          return { hit: false, note: '命中排除词，按私库口径不适用' };
        }
        if (!any.length) return { hit: false, note: '未设置触发词，规则不生效' };
        const w = any.find(x => c.raw.indexOf(x) >= 0);
        if (!w) return { hit: false };
        const idx = c.raw.indexOf(w);
        return {
          hit: true,
          evidence: [{ idx, text: evidenceOf(c.raw, idx, w.length) }],
          advice: p.stance || '命中私有库内控口径，按我方标准立场处理'
        };
      }
    };
  }

  /* ---------- 对外接口 ---------- */
  function run(raw, laws, opts) {
    opts = opts || {};
    const ctx = buildCtx(raw);
    const activeInd = opts.industries || INDUSTRY_LIBS.filter(l => l.detect.test(raw)).map(l => l.slug);
    const indSet = {};
    activeInd.forEach(s => { indSet[s] = true; });
    const privList = (opts.private || []).map(privateRuleFrom);
    const overridden = {};
    privList.forEach(r => { if (r.override) overridden[r.override] = true; });

    const pool = RULES.slice();
    INDUSTRY_LIBS.forEach(l => { l.rules.forEach(r => pool.push(r)); });
    privList.forEach(r => pool.push(r));

    const results = [];
    for (const r of pool) {
      const layer = r.layer || 'general';
      let out = {}, na = false, naWhy = '';
      if (layer === 'industry' && !indSet[r.lib]) {
        na = true; naWhy = '该行业库未启用';
      } else if (overridden[r.ref] || overridden[r.id]) {
        na = true; naWhy = '已被私有层规则覆盖';
      } else {
        try {
          if (r.when && !r.when(ctx)) { na = true; naWhy = '合同类型不匹配'; }
          else out = r.test(ctx, laws || { laws: {}, meta: {} });
        } catch (e) {
          out = { hit: false, note: '规则执行异常：' + e.message };
        }
      }
      const meta = REF[r.id] || [];
      results.push({
        id: r.id, layer, lib: r.lib || '', group: r.group, name: r.name, level: r.level,
        ref: r.ref || meta[0] || '', legal: r.legal || meta[1] || '',
        hit: !!out.hit && !na, na, naWhy,
        soft: !!(out.soft || r.soft),
        evidence: out.evidence || [], advice: out.advice || '', note: out.note || ''
      });
    }
    /* ------------------------------------------------------------------
     * 同一处被多条规则命中时合并（2026-12-14 加）
     *
     * 为什么会有重复：通用层与行业层各写各的，同一句话常撞车——
     * 例：通用层「违约金倍数超司法上限」与行业层「违约金无封顶」指着同一句；
     *     通用层「竞业限制超期或缺补偿」与行业层 hr-3「竞业补偿低于 30%」也常同指一处。
     * 报告里同一句话报两三遍，读者会以为发现了三个问题，其实是一个。
     *
     * 合并口径（刻意保守）：
     *   · 只合并**证据位置相差 ≤5 字**的命中——同一句才算同处，不同段落不合并；
     *   · 缺失型规则没有 evidence（如「未约定保证期间」），一律不参与合并，
     *     因为它们描述的是「全文缺失」，不是某个位置；
     *   · 保留哪条：先比等级（high>mid>low），同级再比层（行业层优先于通用层，行业规则更具体）；
     *   · **不删除**被合并项，只标 mergedAway 与 keptBy，渲染层据此跳过并显示「另有 N 条同指此处」——
     *     万一合并错了，数据还在，不会静默丢结论。
     * ------------------------------------------------------------------ */
    function dedupeHits(results){
      var LVW = { high: 0, mid: 1, low: 2 };
      var cand = results.filter(function(r){ return r.hit && r.evidence && r.evidence.length; });
      cand.sort(function(a, b){
        var la = LVW[a.level] === undefined ? 9 : LVW[a.level];
        var lb = LVW[b.level] === undefined ? 9 : LVW[b.level];
        if (la !== lb) return la - lb;
        var wa = a.layer === 'industry' ? 0 : 1;
        var wb = b.layer === 'industry' ? 0 : 1;
        if (wa !== wb) return wa - wb;
        return 0;
      });
      var kept = [];
      cand.forEach(function(r){
        var idx = r.evidence[0].idx;
        for (var i = 0; i < kept.length; i++) {
          var k = kept[i];
          if (Math.abs(k.evidence[0].idx - idx) <= 5) {
            k.merged = k.merged || [];
            k.merged.push({ id: r.id, name: r.name, level: r.level, layer: r.layer });
            r.mergedAway = true;
            r.keptBy = k.id;
            return;
          }
        }
        kept.push(r);
      });
      return results;
    }

    return { results: dedupeHits(results), ctx, industries: activeInd };
  }

  global.TijianRules = {
    run, buildCtx, RULES, TH, setThresholds,
    INDUSTRY_LIBS, IND_BY_SLUG, LAYERS, REF,
    privateRuleFrom, usccCheck
  };
})(window);
