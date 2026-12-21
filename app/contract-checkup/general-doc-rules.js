/* 通用文档审查规则库 · 纯确定性判定（无模型参与，正文不出本机）
 * 面向「除合同、法律文书之外」的文档：内部文书 / 对外传播 / 研究材料 / 其他常见。
 * 维度 6 组：政治安全 / 合规 / 事实数据 / 逻辑结构 / 文字格式 / 管理信息，
 * 另加「分类专项」按识别到的文档类型跑。
 *
 * 输出与 TijianRules / DocReviewRules 同构：{results:[...], ctx, industries:[]}，
 * 直接复用 index.html 的 render() 渲染层。字段：
 *   {id, layer, lib, group, name, level, ref, legal, hit, na, naWhy, soft, evidence, advice, note}
 *   hit=true 发现问题；soft=true 表示「需人工/AI 判断」，渲染层折进「建议核对」。
 *
 * 本地能确定性判定的（错别字、标点、极限词、涉密、隐私、单位、序号、元信息…）走 hit；
 * 政治性、逻辑、事实真伪、舆情、合规深度判断这类本地判不了的，列 soft 提示项，
 * 明确引导「AI 深度审」——正文只发往使用者自己配置的服务商。
 */
(function (global) {
  'use strict';

  /* ---------- 工具 ---------- */
  function norm(s) { return String(s || ''); }
  function compact(s) { return norm(s).replace(/\s+/g, ''); }
  function hitAt(text, re) {
    var m = re.exec(text);
    if (!m) return null;
    return { idx: m.index, text: m[0] };
  }
  /* 生成带高亮标记的证据：\u0001…\u0002 由渲染层 esc() 转成 <mark> */
  function ev(text, idx, len, note) {
    var MAX = 130;
    var start = Math.max(0, idx - 40);
    var end = Math.min(text.length, idx + (len || 0) + 60);
    var frag = text.slice(start, end).replace(/\n+/g, ' ');
    var rel = idx - start;
    if (rel < 0) rel = 0;
    if (rel > frag.length) rel = frag.length;
    var marked = frag.slice(0, rel) + '\u0001' + frag.slice(rel, rel + (len || 0)) + '\u0002' + frag.slice(rel + (len || 0));
    return { idx: idx, text: marked, note: note || '' };
  }
  function softItem(note, advice) { return { hit: true, soft: true, note: note || '', advice: advice || '' }; }

  /* ---------- 文档类型识别 ---------- */
  function detectKind(raw) {
    var head = compact(raw).slice(0, 400);
    if (/新闻稿|新闻通稿|宣传稿|宣传通稿|发布稿|公众号|推文|软文|对外发布|媒体稿|品牌稿/.test(head)) return 'comm';
    if (/研究报告|白皮书|调研报告|分析报告|论文|研究简报|行业报告/.test(head)) return 'research';
    if (/说明书|操作规程|操作手册|应急预案|会议纪要|作业指导|管理办法|实施细则/.test(head)) return 'misc';
    if (/通知|请示|工作方案|工作总结|周报|月报|制度报告|情况报告/.test(head)) return 'internal';
    return 'general';
  }
  var KIND_NAME = { internal: '内部文书', comm: '对外传播', research: '研究材料', misc: '其他常见', general: '通用文档' };

  function buildCtx(raw) {
    var t = String(raw || '');
    return { raw: t, n: compact(t), lines: t.split(/\n/), kind: detectKind(raw) };
  }

  /* ---------- 规则定义 ---------- */
  var RULES = [];
  function add(id, group, name, level, kinds, ref, legal, test) {
    RULES.push({ id: id, group: group, name: name, level: level, kinds: kinds,
      ref: ref || '', legal: legal || '', test: test });
  }
  function applicable(r, kind) { return r.kinds === 'general' || (r.kinds || []).indexOf(kind) >= 0; }

  /* ===== 政治安全 ===== */
  add('P1', '政治安全', '涉密敏感信息', 'high', 'general', '保密', '',
    function (c) {
      var re = /(绝密|机密|秘密★|涉密|内部资料|不得外传|严禁外传|保密等级|密级)/;
      var m = re.exec(c.raw);
      if (!m) return { hit: false, note: '未见涉密标注' };
      return { hit: true, evidence: [ev(c.raw, m.index, m[0].length, '涉密/敏感标注')],
        advice: '文档含涉密或敏感标注。对外发布前须走定密与解密审核：涉密内容不得公开，公开前履行解密程序并确认发布范围。' };
    });
  add('P2', '政治安全', '个人隐私信息', 'high', 'general', '个人信息', '《中华人民共和国个人信息保护法》',
    function (c) {
      var re = /(\d{17}[\dXx])|(1[3-9]\d{9})|(\d{16,19}(?:\d{4})?)/;
      var m = re.exec(c.raw);
      if (!m) return { hit: false, note: '未见身份证号/手机号/卡号' };
      return { hit: true, evidence: [ev(c.raw, m.index, m[0].length, '疑似个人敏感信息')],
        advice: '文档含身份证号、手机号或银行卡号等个人信息。对外/公开使用前须脱敏（如只留前 3 后 4 位）并取得授权，否则可能违反《个人信息保护法》。' };
    });
  add('P3', '政治安全', '政治性表述核对', 'mid', 'general', '需 AI 深审', '',
    function (c) {
      return softItem('本地无法判定政治方向与政策口径是否准确。',
        '建议用「AI 深度审」核对：观点是否符合现行方针政策与法规、引用领导讲话 or 政策表述是否准确、有无意识形态或导向风险。此项需把正文发往你自己配置的服务商，作者不中转。');
    });
  add('P4', '政治安全', '舆情与价值观风险', 'mid', 'general', '需 AI 深审', '',
    function (c) {
      return softItem('本地无法判定舆情与价值观风险。',
        '建议用「AI 深度审」核对：有无歧视性、攻击性、煽动性表述，有无负面舆情隐患或不当价值导向。');
    });

  /* ===== 合规 ===== */
  add('C1', '合规', '广告法极限词', 'high', 'general', '广告法', '《中华人民共和国广告法》第九条',
    function (c) {
      var re = /(国家级|最高级|最佳|最好|最强|第一品牌|唯一|顶级|极品|绝无仅有|史无前例|全网最低|史上最)/;
      var m = re.exec(c.raw);
      if (!m) return { hit: false, note: '未见极限词' };
      return { hit: true, evidence: [ev(c.raw, m.index, m[0].length, '疑似极限词')],
        advice: '「' + m[0] + '」属广告法禁用的绝对化用语。对外宣传材料须删除或改为可举证的客观表述，否则面临行政处罚。' };
    });
  add('C2', '合规', '绝对化承诺', 'mid', 'general', '表述', '',
    function (c) {
      var re = /(保证(成功|通过|获奖|收益)|100%|百分之百|必然(成功|赢|赚)|永久有效|无条件|零风险|绝对(安全|有效|合规))/;
      var m = re.exec(c.raw);
      if (!m) return { hit: false, note: '未见绝对化承诺' };
      return { hit: true, evidence: [ev(c.raw, m.index, m[0].length, '绝对化承诺')],
        advice: '删除绝对化结果承诺，改为条件化、可验证的表述，避免误导与履约风险。' };
    });
  add('C3', '合规', '行业特许宣称', 'mid', 'general', '表述', '',
    function (c) {
      var re = /(包过|保本|稳赚|包治愈|根治|特效|包治|保证录取|包就业|无副作用)/;
      var m = re.exec(c.raw);
      if (!m) return { hit: false, note: '未见特许宣称' };
      return { hit: true, evidence: [ev(c.raw, m.index, m[0].length, '行业特许宣称')],
        advice: '「' + m[0] + '」在医疗、金融、教育等行业属高风险宣称，须有资质与证据支撑，否则涉嫌虚假宣传或违规。' };
    });
  add('C4', '合规', '法规引用笼统', 'low', 'general', '法条', '',
    function (c) {
      var m = /(根据|依据|依照)(相关|有关|国家|上级)?(规定|法律法规|政策)/.exec(c.raw);
      if (!m) return { hit: false, note: '未见笼统引用' };
      return { hit: true, evidence: [ev(c.raw, m.index, m[0].length, '笼统引用')],
        advice: '「' + m[0] + '」过于笼统。写明具体法律/文件全称与条号，并核对现行有效版本；引用前查官方原文。' };
    });
  add('C5', '合规', '合规深度判断', 'mid', 'general', '需 AI 深审', '',
    function (c) {
      return softItem('本地无法判定内容是否符合行业法规、审批流程与公开范围。',
        '建议用「AI 深度审」核对：是否需专项审批/会签、是否符合公开范围、政策口径是否与现行规定一致。此项需把正文发往你自己配置的服务商。');
    });

  /* ===== 事实数据 ===== */
  add('D1', '事实数据', '计量单位统一', 'mid', 'general', '格式', '',
    function (c) {
      var t = c.raw;
      var pairs = [[/万吨/g, /万t\b/g, '万吨/万t'], [/公斤/g, /kg\b/gi, '公斤/kg'], [/公里/g, /km\b/gi, '公里/km'], [/人民币/g, /RMB\b/gi, '人民币/RMB']];
      for (var i = 0; i < pairs.length; i++) {
        var a = pairs[i][0].exec(t), b = pairs[i][1].exec(t);
        if (a && b) {
          return { hit: true, evidence: [ev(t, a.index, a[0].length, a[0]), ev(t, b.index, b[0].length, b[0])],
            advice: '同一文档「' + pairs[i][2] + '」两种写法混用（' + a[0] + ' 与 ' + b[0] + '）。全文统一一种计量/币种表述。' };
        }
      }
      return { hit: false, note: '计量单位表述一致' };
    });
  add('D2', '事实数据', '相对时间无绝对日期', 'low', 'general', '格式', '',
    function (c) {
      var m = /(去年|前年|明年|后年|今年年初|去年底|近期|日前|近日|不久前)/.exec(c.raw);
      if (!m) return { hit: false, note: '未见模糊相对时间' };
      var hasYear = /20\d{2}\s*年/.test(c.raw);
      if (hasYear) return { hit: false, note: '文中有绝对年份可对照' };
      return { hit: true, evidence: [ev(c.raw, m.index, m[0].length, '相对时间')],
        advice: '用了「' + m[0] + '」等相对时间但全文无绝对年份。跨年度阅读会失效，改为具体年月日。' };
    });
  add('D3', '事实数据', '数据来源标注', 'low', ['research', 'comm', 'general'], '引用', '',
    function (c) {
      var m = /(据统计|数据显示|调查显示|研究表明|数据显示|据不完全统计|业内公认)/.exec(c.raw);
      if (!m) return { hit: false, note: '未见无源数据表述' };
      var tail = c.raw.slice(m.index, m.index + 90);
      if (/(来源|出自|根据[^，。]{0,20}(报告|统计|数据|机构|部门))/.test(tail)) return { hit: false, note: '已标注来源' };
      return { hit: true, evidence: [ev(c.raw, m.index, m[0].length, '数据未标来源')],
        advice: '「' + m[0] + '」未注明出处。补上数据来源机构、时间与统计口径，便于核验，避免被质疑数据可靠性。' };
    });
  add('D4', '事实数据', '数字金额一致性', 'mid', 'general', '需 AI 深审', '',
    function (c) {
      var nums = (c.raw.match(/\d+(?:\.\d+)?\s*(?:万元|亿元|元|%|个百分点)/g) || []);
      if (nums.length < 3) return { hit: false, note: '关键数字较少，跳过' };
      return softItem('同一数据在多处出现，本地无法判断是否前后矛盾或计算错误。',
        '建议用「AI 深度审」核对：同一金额/比例前后是否一致、合计与分项是否对得上、百分比与基数是否匹配。');
    });
  add('D5', '事实数据', '事实准确性', 'mid', 'general', '需 AI 深审', '',
    function (c) {
      return softItem('本地无法核实事实、数据、引文是否真实准确。',
        '建议用「AI 深度审」核对：人名地名时间引文是否准确、事实陈述是否有依据、有无常识性错误。关键事实仍须查权威源头。');
    });

  /* ===== 逻辑结构 ===== */
  add('L1', '逻辑结构', '标题明确', 'mid', 'general', '格式', '',
    function (c) {
      var first = c.lines.filter(function(x){ return x.trim(); })[0] || '';
      if (first.trim().length >= 4 && first.trim().length <= 60) return { hit: false, note: '文首有标题' };
      return { hit: true, evidence: first ? [ev(c.raw, 0, Math.min(first.length, 40), '文首标题异常')] : [],
        advice: '文首缺明确标题，或标题过长/过短。加一行准确概括文档性质与主题的标题。' };
    });
  add('L2', '逻辑结构', '序号层级规范', 'mid', 'general', '格式', '',
    function (c) {
      var t = c.raw;
      var styles = {
        '一、': /^[一二三四五六七八九十]+、/m,
        '（一）': /^[（(][一二三四五六七八九十]+[）)]/m,
        '1.': /^\d+[.．、]/m,
        '1.1': /^\d+[.．]\d+/m
      };
      var used = [];
      Object.keys(styles).forEach(function(k){ if (styles[k].test(t)) used.push(k); });
      if (used.length <= 1) return { hit: false, note: '序号体系统一' };
      return { hit: true, evidence: [],
        advice: '序号体系混用（' + used.join(' / ') + '）。公文/正式文档应统一层级：一、→（一）→ 1. →（1），不跳级、不混用。' };
    });
  add('L3', '逻辑结构', '附件引用完整', 'low', 'general', '格式', '',
    function (c) {
      var m = /(见附件|详见附件|附件[：:]|如下表|见下表|如下图所示)/.exec(c.raw);
      if (!m) return { hit: false, note: '未见附件/图表引用' };
      if (/(附件\s*\d|附件[：:]\s*\S|表\s*\d|图\s*\d|附表)/.test(c.raw)) return { hit: false, note: '已有附件/图表编号' };
      return { hit: true, evidence: [ev(c.raw, m.index, m[0].length, '引用但无编号')],
        advice: '正文引用了附件/图表但未见编号或清单。补「附件：1.××」或「如表 1 所示」，并保证编号与实物一致。' };
    });
  add('L4', '逻辑结构', '逻辑一致性', 'mid', 'general', '需 AI 深审', '',
    function (c) {
      return softItem('本地无法判断段落间逻辑是否自洽。',
        '建议用「AI 深度审」核对：前后是否矛盾、结论与论据是否对应、有无语句歧义或表述不完整。');
    });
  add('L5', '逻辑结构', '需求契合度', 'low', 'general', '需 AI 深审', '',
    function (c) {
      return softItem('本地无法判断文档是否覆盖目标受众与核心需求。',
        '建议用「AI 深度审」核对：语言风格是否匹配受众（内部/外部/专业）、核心事项是否写全、案例场景是否贴切。');
    });

  /* ===== 文字格式 ===== */
  add('W1', '文字格式', '常见易错字词', 'mid', 'general', '校对', '',
    function (c) {
      var pairs = [
        [/截止(20\d{2}|今年|明年|去年|\d{1,2}月|日期|时间|到|前)/g, '截止→截至（表时间终点用「截至」）'],
        [/即日起|即日/g, '「即日」确认是否应为「即日起」或具体日期'],
        [/[帐账]户/g, '「账户」而非「帐户」'],
        [/其它/g, '「其他」为规范写法，避免「其它」'],
        [/按装/g, '「安装」而非「按装」'],
        [/渡过(难关|危机|困难)/g, '「度过」用于时间，「渡过」用于水域']
      ];
      for (var i = 0; i < pairs.length; i++) {
        var m = pairs[i][0].exec(c.raw);
        if (m) return { hit: true, evidence: [ev(c.raw, m.index, m[0].length, '疑似易错词')],
          advice: pairs[i][1] + '。这类字词错误易被忽略，建议全文检索同类词统一改正。' };
      }
      return { hit: false, note: '未见常见易错词' };
    });
  add('W2', '文字格式', '中英文标点混用', 'low', 'general', '格式', '',
    function (c) {
      var t = c.raw;
      var m = /[\u4e00-\u9fa5][,;:!?][\u4e00-\u9fa5]/.exec(t);
      if (!m) return { hit: false, note: '中文标点使用规范' };
      return { hit: true, evidence: [ev(t, m.index, m[0].length, '半角标点夹在中文中')],
        advice: '中文正文夹了半角标点（, ; : ! ?）。按《标点符号用法》统一用全角（，；：！？）。' };
    });
  add('W3', '文字格式', '繁简混用', 'low', 'general', '格式', '',
    function (c) {
      var hit = /(臺|灣|國|後|裡|準|亂|於|爲|與|專|業務)/.exec(c.raw);
      if (!hit) return { hit: false, note: '未见繁体字' };
      return { hit: true, evidence: [ev(c.raw, hit.index, hit[0].length, '繁体字')],
        advice: '文档中夹有繁体字（' + hit[0] + '）。大陆正式文档统一用简体；如为港澳台/涉外对象则按对象习惯，但须全文一致。' };
    });
  add('W4', '文字格式', '单位名称简称统一', 'low', 'general', '格式', '',
    function (c) {
      var m = /(有限公司|有限责任公司|股份公司|集团)/.exec(c.raw);
      if (!m) return { hit: false, note: '未见需统一的单位名称' };
      return softItem('本地无法判定同一单位全称与简称是否前后一致。',
        '建议人工或用「AI 深度审」核对：单位名称要么全文全称、要么全文规范简称，不混用；首次出现写全称并括注简称。');
    });

  /* ===== 管理信息 ===== */
  add('M1', '管理信息', '版本与编制信息', 'low', 'general', '格式', '',
    function (c) {
      var t = c.raw.slice(0, 500);
      var hasTitle = /(报告|通知|方案|说明|纪要|稿|制度|手册|白皮书|论文)/.test(t.split('\n')[0] || '');
      var hasDate = /20\d{2}\s*[年\-/.]\s*\d{1,2}/.test(t);
      if (hasTitle && hasDate) return { hit: false, note: '文首有标题与日期' };
      var miss = [];
      if (!hasTitle) miss.push('标题');
      if (!hasDate) miss.push('编制/成文日期');
      return { hit: true, evidence: [],
        advice: '文首信息不完整：缺' + miss.join('、') + '。正式文档宜标明标题、版本（如 V1.0）、编制人/部门与日期，便于归档追溯。' };
    });
  add('M2', '管理信息', '落款署名', 'mid', ['internal', 'comm', 'general'], '格式', '',
    function (c) {
      var m = /20\d{2}\s*年\s*\d{1,2}\s*月\s*\d{1,2}\s*日|20\d{2}[-/.]\d{1,2}[-/.]\d{1,2}/.exec(c.raw);
      var sign = /(署名|落款|签发|编制|起草|发布单位|XX部门|[（(]盖章[）)])/.test(c.raw.slice(-300));
      if (!m) return { hit: true, evidence: [], advice: '文末缺成文日期，补署日期与发布/编制主体。' };
      if (!sign) return { hit: true, evidence: [ev(c.raw, m.index, m[0].length, '有日期无署名')],
        advice: '文末有日期但未见署名/发布主体。补上发文单位全称或编制人，正式公文还需签发与盖章。' };
      return { hit: false, note: '落款署名齐全' };
    });

  /* ===== 分类专项 ===== */
  add('T1', '分类专项 · 内部文书', '文种使用规范', 'mid', ['internal'], '公文', '《党政机关公文处理工作条例》',
    function (c) {
      var m = /(请示报告|报告的请示|申请报告)/.exec(c.raw);
      if (m) return { hit: true, evidence: [ev(c.raw, m.index, m[0].length, '文种混用')],
        advice: '「' + m[0] + '」混用文种。「请示」与「报告」不得混用，也不得在报告中夹带请示事项。' };
      return { hit: false, note: '未发现明显文种混用' };
    });
  add('T2', '分类专项 · 内部文书', '请示一文一事', 'mid', ['internal'], '公文', '',
    function (c) {
      if (!/请示/.test(c.raw.split('\n')[0] || '')) return { hit: false, note: '非请示类' };
      var n = (c.raw.match(/(请求|恳请|拟请|请予)/g) || []).length;
      if (n > 3) return { hit: true, evidence: [],
        advice: '请示中出现 ' + n + ' 处请求事项。请示应一文一事，多个事项应分文上报。' };
      return { hit: false, note: '请示事项集中' };
    });
  add('T3', '分类专项 · 对外传播', '发布主体与联系方式', 'mid', ['comm'], '格式', '',
    function (c) {
      if (/(联系|咨询|电话|邮箱|地址|主办|发布)/.test(c.raw)) return { hit: false, note: '已有发布主体/联系方式' };
      return { hit: true, evidence: [],
        advice: '对外传播材料未署发布主体或联系方式。补上主办单位、发布日期与咨询渠道，便于受众核实与联系。' };
    });
  add('T4', '分类专项 · 研究材料', '摘要与参考文献', 'low', ['research'], '格式', '',
    function (c) {
      var miss = [];
      if (!/(摘要|概要|导读)/.test(c.raw)) miss.push('摘要');
      if (!/(参考文献|参考资料|引注|出处)/.test(c.raw)) miss.push('参考文献/引注');
      if (!miss.length) return { hit: false, note: '摘要与引注齐全' };
      return { hit: true, evidence: [],
        advice: '研究材料缺' + miss.join('、') + '。补齐可提升可信度与可追溯性；引用数据与观点须标注来源。' };
    });
  add('T5', '分类专项 · 其他常见', '适用范围与责任主体', 'mid', ['misc'], '格式', '',
    function (c) {
      var miss = [];
      if (!/(适用|范围|对象|适用于)/.test(c.raw)) miss.push('适用范围');
      if (!/(责任|职责|负责|主体|部门)/.test(c.raw)) miss.push('责任主体');
      if (!miss.length) return { hit: false, note: '要素齐全' };
      return { hit: true, evidence: [],
        advice: '制度/规程类文档缺' + miss.join('、') + '说明。补上适用对象与责任部门，避免执行时职责不清。' };
    });

  /* ---------- 对外接口 ---------- */
  function run(raw, laws, opts) {
    opts = opts || {};
    var ctx = buildCtx(raw);
    var results = [];
    for (var i = 0; i < RULES.length; i++) {
      var r = RULES[i];
      var app = applicable(r, ctx.kind);
      var out, na = false, naWhy = '';
      if (!app) { na = true; naWhy = '该文档类型不涉及'; }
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

  global.GeneralDocRules = { run: run, RULES: RULES, detectKind: detectKind, KIND_NAME: KIND_NAME };
})(window);
