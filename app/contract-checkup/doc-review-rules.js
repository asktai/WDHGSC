/* 法律文书审查规则库 · 纯确定性判定（无模型参与）
 * 与 contract-checkup 的 TijianRules 输出同构：{results:[...], ctx, industries:[]}，
 * 因此可直接复用 index.html 的 render() 渲染层。
 * 维度：① 文书类型与要素齐全 ② 诉求/结论明确 ③ 法条引用规范 ④ 格式与落款
 * 支持：起诉状 / 答辩状 / 律师函 / 法律意见书；未识别类型走通用层。
 * level: high 必备缺失 ★★★ / mid 建议补强 ★★ / low 格式提示 ★ / info 提示
 */
(function (global) {
  'use strict';

  /* ---------- 工具 ---------- */
  function norm(s) { return String(s || '').replace(/\s+/g, ''); }
  function hitAt(text, re) {
    var m = re.exec(text);
    if (!m) return null;
    return { idx: m.index, text: m[0] };
  }
  /* 生成带高亮标记的证据：\u0001…\u0002 由渲染层 esc() 转成 <mark> */
  function ev(text, idx, len, note) {
    var MAX = 120;
    var start = Math.max(0, idx - 40);
    var end = Math.min(text.length, idx + (len || 0) + 60);
    var frag = text.slice(start, end).replace(/\n+/g, ' ');
    var rel = idx - start;
    var marked = frag.slice(0, rel) + '\u0001' + frag.slice(rel, rel + (len || 0)) + '\u0002' + frag.slice(rel + (len || 0));
    return { idx: idx, text: marked, note: note || '' };
  }
  function has(text, re) { return re.test(text); }

  /* ---------- 文书类型识别 ---------- */
  function detectKind(raw) {
    var t = norm(raw).slice(0, 600);
    if (/民事起诉状|行政起诉状|刑事自诉状|起诉状/.test(t)) return 'qsz';
    if (/民事答辩状|答辩状/.test(t)) return 'dbs';
    if (/法律意见书|专项法律意见/.test(t)) return 'yjsh';
    if (/律师函|律[师事]务所.*函|致.*[的]?函/.test(t)) return 'lsh';
    if (/诉讼请求/.test(t) && /事实与理由/.test(t)) return 'qsz';
    if (/答辩请求/.test(t)) return 'dbs';
    return 'general';
  }
  var KIND_NAME = { qsz: '起诉状', dbs: '答辩状', lsh: '律师函', yjsh: '法律意见书', general: '通用文书' };

  function buildCtx(raw) {
    var t = String(raw || '');
    return { raw: t, n: norm(t), kind: detectKind(raw) };
  }

  /* ---------- 规则定义 ----------
   * kinds: 适用文书类型；general 表示所有类型都跑
   * test(ctx): 返回 {hit, evidence:[], advice, note, soft}
   */
  var RULES = [];

  function add(id, group, name, level, kinds, ref, legal, test) {
    RULES.push({ id: id, group: group, name: name, level: level, kinds: kinds,
      ref: ref || '', legal: legal || '', test: test });
  }

  /* ===== 通用层：所有文书 ===== */
  add('G1', '通用 · 要素', '文书标题明确', 'mid', 'general', '格式', '',
    function (c) {
      var first = c.raw.split(/\n/).slice(0, 5).join('\n');
      var m = /(起诉状|答辩状|律师函|法律意见书|意见书|申请(书|状)|函)/.exec(first);
      if (m) return { hit: false, note: '文首已标明文书类型' };
      return { hit: true, evidence: [ev(c.raw, 0, Math.min(12, c.raw.length), '文首未出现文书名称')],
        advice: '在首页首行写明文书名称（如「民事起诉状」「律师函」），便于收件人一眼识别性质。' };
    });

  add('G2', '通用 · 要素', '落款与日期', 'high', 'general', '格式', '',
    function (c) {
      var dateRe = /(20\d{2})\s*年\s*(\d{1,2})\s*月\s*(\d{1,2})\s*日|20\d{2}[-/.]\d{1,2}[-/.]\d{1,2}/;
      var d = hitAt(c.raw, dateRe);
      var sign = /(签名|盖章|签字|具状人|答辩人|申请人|出具人|律师事务所|律师)[：:]?\s*\S{2,}/.test(c.raw);
      if (!d) return { hit: true, evidence: [], advice: '补齐落款日期（含年月日），并署具状人/答辩人/出具人及签章。' };
      if (!sign) return { hit: true, evidence: [ev(c.raw, d.idx, d.text.length, '有日期但未见落款署名')],
        advice: '日期之后须有署名与签章：自然人签名、单位盖章、律师函另署律所与承办律师。' };
      return { hit: false, note: '落款与日期齐全' };
    });

  add('G3', '通用 · 法条引用', '法条引用规范到条号', 'mid', 'general', '法条', '',
    function (c) {
      var good = /《[^》]+》\s*第\s*[0-9一二三四五六七八九十百]+\s*条/.test(c.raw);
      if (good) return { hit: false, note: '已引用具体法条' };
      var vague = /(根据|依据|依照)(相关|有关|法律|规定|法律法规)/.exec(c.raw);
      return { hit: true,
        evidence: vague ? [ev(c.raw, vague.index, vague[0].length, '仅笼统引用法律')] : [],
        advice: '把「依据相关法律规定」改写为「依据《中华人民共和国××法》第×条」，具体到条号；引用前核对现行有效版本。' };
    });

  add('G4', '通用 · 法条引用', '绝对化承诺', 'high', 'general', '表述', '',
    function (c) {
      var re = /(保证胜诉|百分之百胜|100%胜|必然(胜诉|败诉|赢)|一定赢|包赢|绝对(有效|胜|败)|无任何风险)/;
      var m = re.exec(c.raw);
      if (!m) return { hit: false, note: '未见绝对化承诺' };
      return { hit: true, evidence: [ev(c.raw, m.index, m[0].length, '绝对化承诺')],
        advice: '删除绝对化结果承诺。法律文书不得对裁判结果作保证，易构成误导，也可能违反律师执业规范。' };
    });

  add('G5', '通用 · 表述', '诉求/结论具体化', 'mid', 'general', '表述', '',
    function (c) {
      var re = /(依法(判决|裁判|支持|处理)|请求法院依法|请依法处理)/;
      var m = re.exec(c.raw);
      if (!m) return { hit: false, note: '未见空泛诉求套话' };
      var hasConcrete = /(人民币|元|万元|\d+、|第[一二三四五六七八九十]+项行为|返还|赔偿|支付|解除合同|办理过户)/.test(c.raw);
      if (hasConcrete) return { hit: false, note: '另有具体请求内容' };
      return { hit: true, evidence: [ev(c.raw, m.index, m[0].length, '诉求空泛')],
        advice: '把「请求依法判决」写具体：请求判令被告支付人民币××元、返还××物、履行××行为，并列出计算依据。' };
    });

  /* ===== 起诉状 ===== */
  add('Q1', '起诉状 · 要素', '原告身份信息', 'high', ['qsz'], '要素', '',
    function (c) {
      var m = /(原告[：:]?\s*)/.exec(c.raw);
      if (!m) return { hit: true, evidence: [], advice: '补齐原告信息：姓名/名称、性别、出生年月、住址、身份证号或统一社会信用代码、联系方式。' };
      var tail = c.raw.slice(m.index, m.index + 160);
      if (!/(身份证|统一社会信用|住址|住所|联系方式|电话)/.test(tail))
        return { hit: true, evidence: [ev(c.raw, m.index, m[0].length, '原告信息过简')],
          advice: '原告信息补充身份识别项（身份证号/统一社会信用代码）与送达地址、电话。' };
      return { hit: false, note: '原告信息齐全' };
    });

  add('Q2', '起诉状 · 要素', '被告身份信息', 'high', ['qsz'], '要素', '',
    function (c) {
      var m = /(被告[：:]?\s*)/.exec(c.raw);
      if (!m) return { hit: true, evidence: [], advice: '补齐被告信息：姓名/名称、住址、身份识别项、联系方式；被告为单位的写清法定代表人。' };
      var tail = c.raw.slice(m.index, m.index + 160);
      if (!/(身份证|统一社会信用|住址|住所|法定代表人|电话)/.test(tail))
        return { hit: true, evidence: [ev(c.raw, m.index, m[0].length, '被告信息过简')],
          advice: '被告须明确可识别、可送达：自然人写明身份证号与住址，单位写明统一社会信用代码与法定代表人。' };
      return { hit: false, note: '被告信息齐全' };
    });

  add('Q3', '起诉状 · 要素', '诉讼请求段落', 'high', ['qsz'], '要素', '',
    function (c) {
      if (/诉讼请求/.test(c.raw)) return { hit: false, note: '已有诉讼请求段' };
      return { hit: true, evidence: [], advice: '单列「诉讼请求」段，逐项写明请求法院判令的内容（金额、行为、费用承担）。' };
    });

  add('Q4', '起诉状 · 要素', '事实与理由段落', 'high', ['qsz'], '要素', '',
    function (c) {
      if (/事实与理由|事实和理由/.test(c.raw)) return { hit: false, note: '已有事实与理由段' };
      return { hit: true, evidence: [], advice: '单列「事实与理由」段，按时间顺序陈述事实，并对应说明请求的法律依据。' };
    });

  add('Q5', '起诉状 · 要素', '受诉法院明确', 'high', ['qsz'], '管辖', '《中华人民共和国民事诉讼法》第122条',
    function (c) {
      var m = /此致\s*([^\n]{2,40})/.exec(c.raw);
      if (!m) return { hit: true, evidence: [], advice: '文末写明「此致 ××人民法院」，法院名称须写全称。' };
      if (!/(人民法院|法院)/.test(m[1]))
        return { hit: true, evidence: [ev(c.raw, m.index, m[0].length, '法院名称不明')],
          advice: '「此致」后须写具体法院全称，并确认该院有管辖权（级别管辖与地域管辖）。' };
      return { hit: false, note: '受诉法院已写明' };
    });

  add('Q6', '起诉状 · 要素', '具状人署名', 'mid', ['qsz'], '格式', '',
    function (c) {
      if (/具状人|起诉人|签名|盖章/.test(c.raw)) return { hit: false, note: '已有具状人署名' };
      return { hit: true, evidence: [], advice: '文末由原告签名或盖章，自然人签名、单位盖公章并由法定代表人签字。' };
    });

  add('Q7', '起诉状 · 要素', '证据清单', 'mid', ['qsz'], '证据', '',
    function (c) {
      if (/证据(清单|目录|一[：:]|1[：.])|附[：:]/.test(c.raw)) return { hit: false, note: '已列证据' };
      return { hit: true, evidence: [], advice: '另附证据清单：证据名称、来源、页数、证明目的，并按被告人数提交副本。' };
    });

  /* ===== 答辩状 ===== */
  add('D1', '答辩状 · 要素', '答辩人信息', 'high', ['dbs'], '要素', '',
    function (c) {
      var m = /答辩人[：:]?\s*/.exec(c.raw);
      if (!m) return { hit: true, evidence: [], advice: '文首写清答辩人（单位写全称、住所地、法定代表人；自然人写姓名、住址、联系方式）。' };
      return { hit: false, note: '已有答辩人信息' };
    });

  add('D2', '答辩状 · 要素', '被答辩人信息', 'mid', ['dbs'], '要素', '',
    function (c) {
      if (/被答辩人|原告[：:]/.test(c.raw)) return { hit: false, note: '已写明对方当事人' };
      return { hit: true, evidence: [], advice: '写明被答辩人（即原告）信息，与起诉状保持一致。' };
    });

  add('D3', '答辩状 · 要素', '答辩请求', 'high', ['dbs'], '要素', '',
    function (c) {
      if (/答辩请求|请求(依法)?驳回|答辩意见/.test(c.raw)) return { hit: false, note: '已有答辩请求' };
      return { hit: true, evidence: [], advice: '单列答辩请求：请求驳回原告诉讼请求（全部或部分），并说明对应理由。' };
    });

  add('D4', '答辩状 · 要素', '案号/案由', 'mid', ['dbs'], '要素', '',
    function (c) {
      if (/案号|（\d{4}）|\d{4}\s*民初|案由/.test(c.raw)) return { hit: false, note: '已标案号或案由' };
      return { hit: true, evidence: [], advice: '写明案号与案由（如「××民初×号」「买卖合同纠纷」），便于法院归档对应。' };
    });

  add('D5', '答辩状 · 要素', '答辩期限提示', 'info', ['dbs'], '期限', '《中华人民共和国民事诉讼法》第128条',
    function (c) {
      return { hit: false, note: '提示：答辩状应在收到起诉状副本之日起 15 日内提出（涉外 30 日），注意答辩期限。' };
    });

  /* ===== 律师函 ===== */
  add('L1', '律师函 · 要素', '委托人明确', 'high', ['lsh'], '要素', '',
    function (c) {
      if (/(受|接受)[^\n]{0,20}(委托|指派)|委托人|本律师受/.test(c.raw)) return { hit: false, note: '已写明委托关系' };
      return { hit: true, evidence: [], advice: '开篇写明「受××委托，指派本律师就××事宜致函」，明确委托人与授权来源。' };
    });

  add('L2', '律师函 · 要素', '收函对象明确', 'high', ['lsh'], '要素', '',
    function (c) {
      if (/致[：:]?\s*[^\n]{2,}|敬启者|【?收函/.test(c.raw)) return { hit: false, note: '已写明收函对象' };
      return { hit: true, evidence: [], advice: '抬头写明收函单位全称或个人姓名，确保送达对象准确。' };
    });

  add('L3', '律师函 · 要素', '律所与律师署名', 'high', ['lsh'], '格式', '',
    function (c) {
      if (/律师事务所/.test(c.raw) && /(律师|执业证号)/.test(c.raw)) return { hit: false, note: '律所与律师已署名' };
      return { hit: true, evidence: [], advice: '文末署名律师事务所全称、承办律师姓名、执业证号并加盖律所公章。' };
    });

  add('L4', '律师函 · 要素', '明确要求与期限', 'high', ['lsh'], '表述', '',
    function (c) {
      var hasReq = /(请(于|在|立即|务必)|限[您你贵方]*于|要求[您你贵方]?|逾期(将|不)|保留(追究|诉诸))/.test(c.raw);
      if (!hasReq) return { hit: true, evidence: [], advice: '明确对方须做什么（付款/停止侵害/履行）、履行期限与逾期后果，避免只陈述事实不提要求。' };
      if (!/(\d+\s*日内|\d+\s*个工作日|20\d{2}年\d{1,2}月\d{1,2}日前|立即)/.test(c.raw))
        return { hit: true, evidence: [], advice: '给出明确期限（如「收到本函之日起 7 日内」），不要只写「尽快」。' };
      return { hit: false, note: '要求与期限明确' };
    });

  add('L5', '律师函 · 要素', '事实依据', 'mid', ['lsh'], '要素', '',
    function (c) {
      if (/(鉴于|经查|根据[^\n]{0,20}(提供|反映|合同)|事实[：:]|查明)/.test(c.raw)) return { hit: false, note: '已有事实陈述' };
      return { hit: true, evidence: [], advice: '简述事实经过与证据来源（合同、函件、付款记录等），作为主张的基础。' };
    });

  /* ===== 法律意见书 ===== */
  add('O1', '法律意见书 · 要素', '致送对象', 'mid', ['yjsh'], '要素', '',
    function (c) {
      if (/致[：:]|敬[启呈]|[：:]?\s*(公司|董事会|委托人)/.test(c.raw)) return { hit: false, note: '已写明致送对象' };
      return { hit: true, evidence: [], advice: '抬头写明致送对象（如「致：××有限公司董事会」）。' };
    });

  add('O2', '法律意见书 · 要素', '委托事项与范围', 'high', ['yjsh'], '要素', '',
    function (c) {
      if (/(委托事项|受贵[方司]委托|就[^\n]{0,30}(事宜|事项)[^\n]{0,20}(出具|提供)|出具本法律意见书)/.test(c.raw))
        return { hit: false, note: '已写明委托事项' };
      return { hit: true, evidence: [], advice: '开篇写明受托事项、核查范围与出具目的，限定意见的适用边界。' };
    });

  add('O3', '法律意见书 · 要素', '事实基础与假设', 'mid', ['yjsh'], '要素', '',
    function (c) {
      if (/(事实基础|核查|审阅| assumption|假设|本意见基于|资料显示)/.test(c.raw)) return { hit: false, note: '已说明事实基础' };
      return { hit: true, evidence: [], advice: '列明所依据的文件资料、核查方式与关键假设，说明「基于资料真实性」的前提。' };
    });

  add('O4', '法律意见书 · 要素', '分析论证', 'high', ['yjsh'], '法条', '',
    function (c) {
      var laws = (c.raw.match(/《[^》]+》/g) || []).length;
      if (laws >= 1 && /(分析|认为|依据|根据)/.test(c.raw)) return { hit: false, note: '已有分析与法律依据' };
      return { hit: true, evidence: [], advice: '逐项展开法律分析并援引具体法条，把结论与法律依据一一对应。' };
    });

  add('O5', '法律意见书 · 要素', '结论意见明确', 'high', ['yjsh'], '要素', '',
    function (c) {
      if (/(结论意见|综上|法律意见[：:]|基于上述|意见如下)/.test(c.raw)) return { hit: false, note: '已有结论段' };
      return { hit: true, evidence: [], advice: '单列「结论意见」段，用明确的肯定/否定/附条件表述回应委托事项。' };
    });

  add('O6', '法律意见书 · 要素', '声明与用途限制', 'mid', ['yjsh'], '声明', '',
    function (c) {
      if (/(仅供|仅限于|不作(其他|他用)|未经[^\n]{0,20}(不得|同意)|不构成(法律)?意见)/.test(c.raw))
        return { hit: false, note: '已有用途限制声明' };
      return { hit: true, evidence: [], advice: '增加声明：本意见仅供委托事项使用，未经书面同意不得向第三方披露或用于其他目的。' };
    });

  /* ---------- 对外接口 ---------- */
  function run(raw, laws, opts) {
    opts = opts || {};
    var ctx = buildCtx(raw);
    var results = [];
    for (var i = 0; i < RULES.length; i++) {
      var r = RULES[i];
      var applicable = r.kinds === 'general' || (r.kinds || []).indexOf(ctx.kind) >= 0;
      var out, na = false, naWhy = '';
      if (!applicable) { na = true; naWhy = '该文书类型不涉及'; }
      else {
        try { out = r.test(ctx) || {}; }
        catch (e) { out = { hit: false, note: '规则执行异常：' + e.message }; }
      }
      results.push({
        id: r.id, layer: 'general', lib: '', group: r.group, name: r.name, level: r.level,
        ref: r.ref || '', legal: r.legal || '',
        hit: !!(out && out.hit) && !na, na: na, naWhy: naWhy,
        soft: !!(out && out.soft), evidence: (out && out.evidence) || [],
        advice: (out && out.advice) || '', note: (out && out.note) || ''
      });
    }
    return { results: results, ctx: ctx, industries: [], kind: ctx.kind, kindName: KIND_NAME[ctx.kind] };
  }

  global.DocReviewRules = { run: run, RULES: RULES, detectKind: detectKind, KIND_NAME: KIND_NAME };
})(window);
