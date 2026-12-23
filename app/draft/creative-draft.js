/* 创作类起草模板 · 接在「写合同」tab 内，与合同类型共用生成/导出/AI 框架
 * 暴露 window.CreativeDraft = { TYPES, labelMap, BUILD, base, aiSystem, aiFactsText, TODO }
 * TYPES: [{k,n,cls}]  与合同 TYPES 同构，追加在合同按钮之后
 * BUILD[k](get): 返回本地骨架文本行数组；get(id) 读取创作字段（页面注入）
 * aiSystem(k): 该类 AI 扩写的 system 提示词
 * aiFactsText(k,get): 该类交给 AI 的要素摘要
 */
(function (global) {
  'use strict';
  var TODO = '【待定：填写后由 AI 写实】';

  var TYPES = [
    { k: 'gw',  n: '公文',    cls: '公文', grp: 'gw' },
    { k: 'yyw', n: '应用文',  cls: '应用文', grp: 'yyw' },
    { k: 'shi', n: '诗',      cls: '诗', grp: 'lit' },
    { k: 'ci',  n: '词',      cls: '词', grp: 'lit' },
    { k: 'ge',  n: '歌',      cls: '歌', grp: 'lit' },
    { k: 'fu',  n: '赋',      cls: '赋', grp: 'lit' },
    { k: 'wyw', n: '文言文',  cls: '文言文', grp: 'lit' },
    { k: 'zf',  n: '祝福词',  cls: '祝福词', grp: 'lit' },
    { k: 'dw',  n: '短文',    cls: '短文', grp: 'lit' },
    { k: 'sw',  n: '散文',    cls: '散文', grp: 'lit' },
    { k: 'xs',  n: '小说',    cls: '小说', grp: 'lit' },
    { k: 'gg',  n: '广告词',  cls: '广告词', grp: 'lit' },
    { k: 'wa',  n: '文案',    cls: '文案', grp: 'lit' },
    { k: 'duan', n: '短语',   cls: '短语', grp: 'lit' },
    { k: 'dz',  n: '段子',    cls: '段子', grp: 'lit' },
    { k: 'jz',  n: '传记',    cls: '传记', grp: 'lit' },
    { k: 'xz',  n: '小传',    cls: '小传', grp: 'lit' },
    { k: 'xj',  n: '小记',    cls: '小记', grp: 'lit' },
    { k: 'jueyi', n: '决议', cls: '决议', grp: 'gw' },
    { k: 'jueding', n: '决定', cls: '决定', grp: 'gw' },
    { k: 'mingling', n: '命令', cls: '命令（令）', grp: 'gw' },
    { k: 'gongbao', n: '公报', cls: '公报', grp: 'gw' },
    { k: 'gonggao', n: '公告', cls: '公告', grp: 'gw' },
    { k: 'tonggao', n: '通告', cls: '通告', grp: 'gw' },
    { k: 'yijian', n: '意见', cls: '意见', grp: 'gw' },
    { k: 'tongzhi', n: '通知', cls: '通知', grp: 'gw' },
    { k: 'tongbao', n: '通报', cls: '通报', grp: 'gw' },
    { k: 'baogao', n: '报告', cls: '报告', grp: 'gw' },
    { k: 'qingshi', n: '请示', cls: '请示', grp: 'gw' },
    { k: 'pifu', n: '批复', cls: '批复', grp: 'gw' },
    { k: 'yian', n: '议案', cls: '议案', grp: 'gw' },
    { k: 'han', n: '函', cls: '函', grp: 'gw' },
    { k: 'jiyao', n: '纪要', cls: '会议纪要', grp: 'gw' },
    { k: 'jihua', n: '计划', cls: '工作计划', grp: 'gw' },
    { k: 'zongjie', n: '总结', cls: '工作总结', grp: 'gw' },
    { k: 'jianbao', n: '简报', cls: '工作简报', grp: 'gw' },
    { k: 'jianghua', n: '讲话稿', cls: '讲话稿', grp: 'gw' },
    { k: 'fangan', n: '方案', cls: '工作方案', grp: 'gw' },
    { k: 'diaocha', n: '调查报告', cls: '调查报告', grp: 'gw' },
    { k: 'shuzhi', n: '述职报告', cls: '述职报告', grp: 'gw' },
    { k: 'huiyijilu', n: '会议记录', cls: '会议记录', grp: 'gw' },
    { k: 'dashiji', n: '大事记', cls: '大事记', grp: 'gw' },
    { k: 'gongkaixin', n: '公开信', cls: '公开信', grp: 'gw' },
    { k: 'weiwenxin', n: '慰问信', cls: '慰问信', grp: 'gw' },
    { k: 'ganxiexin', n: '感谢信', cls: '感谢信', grp: 'gw' },
    { k: 'hexin', n: '贺信', cls: '贺信', grp: 'gw' },
    { k: 'fugao', n: '讣告', cls: '讣告', grp: 'gw' },
    { k: 'daoci', n: '悼词', cls: '悼词', grp: 'gw' },
    { k: 'yindian', n: '唁电', cls: '唁电', grp: 'gw' },
    { k: 'qishi', n: '启事', cls: '启事', grp: 'gw' },
    { k: 'shengming', n: '声明', cls: '声明', grp: 'gw' },
    { k: 'jieshaoxin', n: '介绍信', cls: '介绍信', grp: 'gw' },
    { k: 'zhengmingxin', n: '证明信', cls: '证明信', grp: 'gw' },
    { k: 'pinshu', n: '聘书', cls: '聘书', grp: 'gw' },
    { k: 'qingjian', n: '请柬', cls: '请柬', grp: 'gw' },
    { k: 'tiaoju', n: '条据', cls: '条据', grp: 'gw' },
    { k: 'shouju', n: '收据', cls: '收据', grp: 'gw' },
    { k: 'qingjia', n: '请假条', cls: '请假条', grp: 'gw' },
    { k: 'haibao', n: '海报', cls: '海报', grp: 'gw' },
    { k: 'biaoyu', n: '标语', cls: '标语', grp: 'gw' },
    { k: 'xuzhi', n: '须知', cls: '须知', grp: 'gw' },
    { k: 'zhangcheng', n: '章程', cls: '章程', grp: 'gw' },
    { k: 'zhidu', n: '制度', cls: '管理制度', grp: 'gw' },
    { k: 'shenqingshu', n: '申请书', cls: '申请书', grp: 'yyw' },
    { k: 'changyishu', n: '倡议书', cls: '倡议书', grp: 'yyw' },
    { k: 'yaoqinghan', n: '邀请函', cls: '邀请函', grp: 'yyw' },
    { k: 'qingjian2', n: '请柬', cls: '请柬', grp: 'yyw' },
    { k: 'qishi2', n: '启事', cls: '启事', grp: 'yyw' },
    { k: 'shengming2', n: '声明', cls: '声明', grp: 'yyw' },
    { k: 'jieshao2', n: '介绍信', cls: '介绍信', grp: 'yyw' },
    { k: 'zhengming2', n: '证明信', cls: '证明信', grp: 'yyw' },
    { k: 'ganxie2', n: '感谢信', cls: '感谢信', grp: 'yyw' },
    { k: 'weiwen2', n: '慰问信', cls: '慰问信', grp: 'yyw' },
    { k: 'biaoyang', n: '表扬信', cls: '表扬信', grp: 'yyw' },
    { k: 'jianyishu', n: '建议书', cls: '建议书', grp: 'yyw' },
    { k: 'qiuzhi', n: '求职信', cls: '求职信', grp: 'yyw' },
    { k: 'cizhi', n: '辞职信', cls: '辞职信', grp: 'yyw' },
    { k: 'qingjia2', n: '请假条', cls: '请假条', grp: 'yyw' },
    { k: 'jietiao', n: '借条', cls: '借条', grp: 'yyw' },
    { k: 'qiantiao', n: '欠条', cls: '欠条', grp: 'yyw' },
    { k: 'shoutiao', n: '收条', cls: '收条', grp: 'yyw' },
    { k: 'liuyantiao', n: '留言条', cls: '留言条', grp: 'yyw' },
    { k: 'yanjiang', n: '演讲稿', cls: '演讲稿', grp: 'yyw' },
    { k: 'zhuchi', n: '主持词', cls: '主持词', grp: 'yyw' },
    { k: 'kaimuci', n: '开幕词', cls: '开幕词', grp: 'yyw' },
    { k: 'bimuci', n: '闭幕词', cls: '闭幕词', grp: 'yyw' },
    { k: 'heci', n: '贺词', cls: '贺词', grp: 'yyw' },
    { k: 'daoci2', n: '悼词', cls: '悼词', grp: 'yyw' },
    { k: 'riji', n: '日记', cls: '日记', grp: 'yyw' },
    { k: 'dushubiji', n: '读书笔记', cls: '读书笔记', grp: 'yyw' },
    { k: 'duilian', n: '对联', cls: '对联', grp: 'yyw' },
    { k: 'jianli', n: '简历', cls: '个人简历', grp: 'yyw' },
    { k: 'zizhuo', n: '自荐信', cls: '自荐信', grp: 'yyw' },
  ];

  /* 段子 12 种风格：每种独立骨架（beats）、写作要点（tips）、AI 提示词（ai） */
  var DZ_STYLES = [
    { k: 'ybzj', n: '一本正经胡说八道',
      desc: '用学术、公文、科普的严肃口吻讲离谱的事，全程不破功',
      beats: [
        ['【一、严肃立论】', '【待定：用仿佛经过严谨研究／正式通报的口吻立论，例：「经有关部门连续三十年跟踪观测，周一上午十点的会议，主要功能是证明上周五的邮件没人看。」】'],
        ['【二、一本正经的论证】', '【待定：套用编号条款、专业术语、伪数据展开论证，表面逻辑自洽、内容逐步离谱】'],
        ['【三、权威佐证（虚构戏仿）】', '【待定：可加一条明显戏仿的「研究表明」「内部文件」「专家指出」，不冒充实证】'],
        ['【四、神转折结论】', '【待定：突然落回极日常的窘境或大实话，一句话收束】']
      ],
      tips: '语气越正经越好；伪数据、伪文献要一眼可辨为玩笑，不冒用真实机构与真实数据；自己绝不笑场，不加「哈哈哈」。',
      ai: [
        '8. 按「一本正经胡说八道」写：全程用严肃的学术论文、公文通报、科普解说或新闻播报腔，讲一件极离谱的事；术语、编号、格式越正规，内容越荒唐，反差越大。',
        '9. 绝不破功：不出现「开玩笑」「哈哈」「离谱」等自我点破词；可造「研究表明／内部通知」等戏仿说法，但不冒用真实机构、真实文献或具体真实数据；结尾突然落回日常窘境，一句话收住。'
      ] },
    { k: 'xh', n: '笑话',
      desc: '经典「铺垫—反转」结构，短、清楚，最后一句抖包袱',
      beats: [
        ['【一、铺垫：建立预期】', '【待定：用一句人人熟悉的场景或常理开头，把人往一个方向带】'],
        ['【二、误导：留一点模糊】', '【待定：顺着预期往前推，埋下可作另一解的细节】'],
        ['【三、反转：抖包袱】', '【待定：最后一句换角度／换身份／换语义，让前文突然变好笑】'],
        ['【四、收尾】', '【待定：笑点后立刻停，不解释、不补充】']
      ],
      tips: '铺垫不超过两句；包袱放最后；删掉赘词；念出声试一遍。',
      ai: [
        '8. 按经典笑话写：先铺垫建立预期，可适度误导，最后用一句反转抖包袱；符合「情理之中、意料之外」，包袱落在最后一句，抖完立即停，不解释笑点。',
        '9. 短而清楚：一个段子只打一个笑点，铺垫不超过两句，删掉无关细节；可用三段式（A、B同类，C异类）或预期违背；念出声顺口。'
      ] },
    { k: 'sn', n: '烧脑',
      desc: '多层反转、逻辑嵌套或脑筋急转弯，要回看前文才拍腿',
      beats: [
        ['【一、设定前提】', '【待定：给出看似简单的条件或规则，埋下关键信息】'],
        ['【二、第一层推理】', '【待定：引导读者按常规逻辑推出一个答案】'],
        ['【三、反转／第二层】', '【待定：推翻第一层，揭示前文被忽略的字眼、时间线或身份】'],
        ['【四、点破／留白】', '【待定：用一句话点破，或留一个可回味的悬念；不长篇解释】']
      ],
      tips: '线索必须在前文真的出现过；一次只埋一个机关；能用一句解释清就够；逻辑不自洽就别硬绕。',
      ai: [
        '8. 按「烧脑」写：设一个看似简单的前提，引导读者按常规逻辑得出结论，再用前文已埋下的细节翻转；可做时间回环、身份错位、逻辑嵌套或文字歧义。',
        '9. 线索必须在前文真实出现，反转后回看能自洽；不靠隐瞒信息耍赖；一次只设一个核心机关，结尾点破或留白，不写长篇解释。'
      ] },
    { k: 'gd', n: '怪诞',
      desc: '离奇设定＋真实细节，世界诡异但内部逻辑自洽',
      beats: [
        ['【一、异常设定】', '【待定：一句话交代一个不合常理的设定，例：「我家猫最近在备考。」】'],
        ['【二、日常细节】', '【待定：用极具体的生活细节把怪事写得像真的一样】'],
        ['【三、设定升级】', '【待定：怪事按自身逻辑推进，露出一丝荒凉或好笑】'],
        ['【四、余味收束】', '【待定：不解释设定，用一句平静的话收住】']
      ],
      tips: '设定越怪，细节越要实；不要突然变回正常；少形容词多动作；人物对怪事习以为常。',
      ai: [
        '8. 按「怪诞」写：给出一个离奇、超现实但内部自洽的设定，用具体真实的日常细节去写它；人物对怪事习以为常，越平静越有味道。',
        '9. 不解释设定来由，不强行圆回正常世界；以动作、对话、物象推进，结尾用一句平静的话收束，留下一点荒凉或好笑的余味。'
      ] },
    { k: 'hd', n: '荒诞',
      desc: '反逻辑、无意义中的真实，冷处理，不抖机灵',
      beats: [
        ['【一、正常开场】', '【待定：从最普通的日常场景开始，一切如常】'],
        ['【二、规则突然失效】', '【待定：一件小事毫无理由地变了形，没人觉得奇怪】'],
        ['【三、一本正经地应对】', '【待定：人物按部就班地处理荒唐事，越认真越荒诞】'],
        ['【四、无解收束】', '【待定：不给出解释和道理，停在一个画面或一句话上】']
      ],
      tips: '不找笑点、不硬转；用平实陈述句；荒诞的是处境本身，不是人物讲笑话；可带一点存在主义凉意。',
      ai: [
        '8. 按「荒诞」写：从最平常的场景出发，让一条规则毫无理由地失效或变形，所有人却一本正经地照常应对；荒诞来自处境本身，不靠人物抖机灵或讲笑话。',
        '9. 用平实、冷静的陈述句，不解释原因、不总结道理，结尾停在一个具体画面或一句日常对白上；可带一点黑色幽默或存在主义的凉意。'
      ] },
    { k: 'leng', n: '冷笑话',
      desc: '面无表情的冷幽默，谐音、双关、脑筋急转弯，说完不笑',
      beats: [
        ['【一、冷面提问／陈述】', '【待定：用极平静、极简的一句发问或陈述起头】'],
        ['【二、停顿】', '【待定：留一个短暂空白，让读者以为要认真回答】'],
        ['【三、冷答】', '【待定：给出字面义、谐音或脑筋急转弯式的答案，越冷越好】'],
        ['【四、收尾】', '【待定：不解释、不追加笑声；可加一句更冷的补刀】']
      ],
      tips: '严肃、短、面无表情；不要用感叹号堆热情；说完不解释；冷场本身也是效果。',
      ai: [
        '8. 按冷笑话／冷幽默写：用平静甚至冷淡的口吻，铺垫一句正经话，答案走字面义、谐音、双关或脑筋急转弯；包袱要冷、要短，说完不解释、不自我捧场。',
        '9. 句式简短，少用感叹号与网络热梗；可给两到三条不同冷度的备选；不要加「哈哈哈」补救冷场。'
      ] },
    { k: 'zc', n: '自嘲',
      desc: '拿自己开涮，把短板夸张成笑点，先认了再翻',
      beats: [
        ['【一、主动认领】', '【待定：先说自己的一个真实短板、窘事或普通处境】'],
        ['【二、自我加码】', '【待定：顺着短板往夸张里说，把自己放在更低的位置】'],
        ['【三、反转自洽】', '【待定：用一句意外的话把短板说成优势／看开／摆烂哲学】'],
        ['【四、收尾】', '【待定：一句轻松的自嘲作结】']
      ],
      tips: '只嘲自己不嘲别人；痛点要真、口吻要轻；不卖惨、不真自卑；可自黑不擦边。',
      ai: [
        '8. 按「自嘲」写：拿自己的短板、窘事或普通处境开涮，先坦然认领，再夸张加码，最后用一句反转把它说成优势、看开或摆烂哲学；只嘲自己，不拉别人垫背。',
        '9. 口吻轻松、有分寸，不卖惨、不自贬到可怜，也不擦边冒犯；用具体生活细节代替抽象标签，结尾一句轻巧收住。'
      ] },
    { k: 'ds', n: '毒舌吐槽',
      desc: '精准吐槽人事物，比喻狠、句子短，对事不对人',
      beats: [
        ['【一、锁定对象】', '【待定：明确吐槽的具体现象／事物，一句话说清】'],
        ['【二、精准观察】', '【待定：抓住一个真实可感的细节，不空骂】'],
        ['【三、毒舌比喻】', '【待定：用一句狠而准的比喻／对比戳破它】'],
        ['【四、补刀收尾】', '【待定：一句短句收住，不拖泥带水】']
      ],
      tips: '吐槽现象不攻击具体个人；不造谣、不辱骂、不歧视群体；狠在准，不在脏字；有对象有细节。',
      ai: [
        '8. 按「毒舌吐槽」写：锁定一个具体现象或事物，先点出真实可感的细节，再用短而准、带比喻的句子戳破它；狠在精准，不在脏字和音量。',
        '9. 对事不对人：不点名攻击具体个人，不造谣、不辱骂、不歧视任何群体，不拿外貌、疾病、性别、地域开刀；可吐槽职场、产品、套路、装腔作势的行为；结尾一句短句补刀。'
      ] },
    { k: 'xy', n: '谐音梗',
      desc: '靠谐音、同音、多义、断句制造误会，一句正经一句歪',
      beats: [
        ['【一、正经铺垫】', '【待定：说一句看似认真、正常的话，埋下读音或字眼】'],
        ['【二、同音误会】', '【待定：借同音／多义／断句，把话拧到另一个意思】'],
        ['【三、梗落点】', '【待定：用一句短句点出谐音，或让对话自己露馅】'],
        ['【四、收尾】', '【待定：可加一句「谐音梗扣钱」式自嘲，干脆结束】']
      ],
      tips: '读音要真的好笑；一个段子只用一个谐音；不硬凑生僻字；让读者会心一笑就停。',
      ai: [
        '8. 按「谐音梗」写：先用一句正经话铺垫，借同音、近音、多义或断句歧义制造误会，最后让另一个意思突然成立；一个段子只打一个谐音，包袱要短。',
        '9. 谐音要自然、念出声成立，不硬凑生僻字或方言；可在结尾加一句「谐音梗扣钱」式自嘲；避免低俗谐音与冒犯性谐音。'
      ] },
    { k: 'wlt', n: '无厘头沙雕',
      desc: '无逻辑跳脱、画面感强、反应夸张，轻松不冒犯',
      beats: [
        ['【一、日常开场】', '【待定：一个普通场景，人物一本正经地出现】'],
        ['【二、突然跑偏】', '【待定：对话或动作毫无征兆地跳到奇怪方向】'],
        ['【三、夸张反应】', '【待定：用具体动作、声音或画面把荒唐感放大】'],
        ['【四、神收尾】', '【待定：一句更跳脱的话或动作收住，不做解释】']
      ],
      tips: '有画面、有声音、有动作；不靠烂梗和重复；逻辑可以断，但要让人脑内有画面；不低俗。',
      ai: [
        '8. 按「无厘头沙雕」写：日常场景开场，对话或动作毫无征兆地跑偏，用夸张而具体的动作、声音、画面推进；逻辑可以跳，但脑内要有画面，结尾一句更跳脱的话收住。',
        '9. 轻松、年轻、有网感，但不堆砌过时热梗、不低俗、不冒犯；用动作和画面制造笑点，不靠解释；每条尽量短，适合手机阅读与转发。'
      ] },
    { k: 'hsm', n: '黑色幽默',
      desc: '用冷静克制的口吻写沉重荒诞的现实，笑里带凉意',
      beats: [
        ['【一、平静陈述】', '【待定：用近乎冷淡的陈述交代一个沉重或无奈的处境】'],
        ['【二、轻描淡写】', '【待定：人物用日常口吻谈论不该如此轻松的事】'],
        ['【三、荒诞对照】', '【待定：把制度／现实／命运的荒谬摆出来，不评论】'],
        ['【四、冷收尾】', '【待定：一句轻描淡写收束，让凉意留在后面】']
      ],
      tips: '不拿弱者、疾病、灾祸本身当笑料；讽刺的是处境、规则、命运；越克制越有力；不用感叹号。',
      ai: [
        '8. 按「黑色幽默」写：用冷静、克制甚至轻描淡写的口吻写沉重、无奈或荒诞的现实；人物把大事当日常说，笑点来自处境与规则的荒谬，而非苦难本身。',
        '9. 不嘲笑弱者、疾病、灾祸或具体受害者，不消费苦难；讽刺指向处境、制度、命运或人性；不用感叹号和煽情词，结尾留一点凉意。'
      ] },
    { k: 'nd', n: '脑洞反转',
      desc: '奇思妙想的假设开头，结尾一句话翻盘',
      beats: [
        ['【一、脑洞设定】', '【待定：用一个「如果……会怎样」的奇想开场，越具体越好】'],
        ['【二、认真推演】', '【待定：按这个设定认真往后推，写出画面和细节】'],
        ['【三、看似收束】', '【待定：把读者引向一个看似顺理成章的结局】'],
        ['【四、一句话翻盘】', '【待定：最后一句突然反转，换角度／换世界／换身份】']
      ],
      tips: '设定要大、落点要小；推演过程要像真的；反转要在前文有伏笔；一句话翻完就停。',
      ai: [
        '8. 按「脑洞反转」写：用一个奇思妙想的假设开场，按该设定认真推演细节和画面，把读者引向一个看似顺理成章的结局，最后一句突然反转。',
        '9. 设定可以大，落点要小而准；反转须与前文伏笔呼应，不凭空变卦；最后一句翻盘后立刻停，不解释；避免低俗、歧视与冒犯真实个人。'
      ] }
  ];

  /* 字段标签：按类型改写，未列到的字段在页面置灰。
   * 字段 id：f-c-title / f-c-sub / f-c-style / f-c-len / f-c-aud / f-c-role / f-c-key / f-c-sign
   * 专用扩展字段：f-c-x1 / f-c-x2 / f-c-x3 / f-c-x4（各文体含义不同，见下） */
  var labelMap = {
    gw:  { title:'公文标题', sub:'文种（通知/请示/报告/函…）', style:'行文风格', len:'篇幅', aud:'主送机关', role:'发文机关', key:'事由与要点', sign:'落款署名' },
    yyw: { title:'文书标题', sub:'文种（申请/倡议/邀请/启事…）', style:'语气风格', len:'篇幅', aud:'称谓／收件方', role:'发文方', key:'核心事项', sign:'落款署名' },
    shi: { title:'诗题', sub:'体裁（现代诗/古体/近体…）', style:'意象基调', len:'行数／篇幅', aud:'（不适用）', role:'（不适用）', key:'主题意象', sign:'署名（可选）',
           x1:'韵脚（押哪个韵）', x2:'格律要求（平仄/对仗）', x3:'（不适用）', x4:'（不适用）' },
    ci:  { title:'词题', sub:'词牌名（浣溪沙/念奴娇…）', style:'风格（婉约/豪放）', len:'字数／段落', aud:'（不适用）', role:'（不适用）', key:'主旨情志', sign:'署名（可选）',
           x1:'韵部（押韵要求）', x2:'上下阕安排', x3:'（不适用）', x4:'（不适用）' },
    fu:  { title:'赋题', sub:'赋体（文赋/骈赋/骚体…）', style:'风格（铺陈/清丽）', len:'篇幅', aud:'（不适用）', role:'（不适用）', key:'铺陈对象与主旨', sign:'署名（可选）',
           x1:'主客问答设定', x2:'用典要求', x3:'（不适用）', x4:'（不适用）' },
    wyw: { title:'文题', sub:'文体（传/记/说/铭/序…）', style:'文风（简练/典雅）', len:'字数', aud:'（不适用）', role:'重点人物', key:'主旨与叙事', sign:'署名（可选）',
           x1:'出处／背景', x2:'句读特点', x3:'（不适用）', x4:'（不适用）' },
    ge:  { title:'歌名', sub:'曲风（民谣/流行/古风…）', style:'情绪基调', len:'段落／时长', aud:'受众（可选）', role:'（不适用）', key:'主题与故事线', sign:'作词署名（可选）',
           x1:'副歌记忆点', x2:'韵脚要求', x3:'（不适用）', x4:'（不适用）' },
    zf:  { title:'标题（如新婚贺词）', sub:'场合（生日/婚礼/开业…）', style:'风格（庄重/温馨/幽默）', len:'篇幅', aud:'祝福对象', role:'祝福人（可选）', key:'祝愿要点', sign:'署名（可选）',
           x1:'特殊要求（押韵/引典故）', x2:'（不适用）', x3:'（不适用）', x4:'（不适用）' },
    dw:  { title:'标题', sub:'文体（评论/随笔/说明…）', style:'行文风格', len:'字数', aud:'目标读者', role:'（不适用）', key:'核心论点／要点', sign:'署名（可选）' },
    sw:  { title:'标题', sub:'（不适用）', style:'情感基调', len:'字数', aud:'（不适用）', role:'（不适用）', key:'线索与立意', sign:'署名（可选）' },
    xs:  { title:'标题', sub:'题材（现实/悬疑/科幻…）', style:'叙事风格', len:'篇幅', aud:'（不适用）', role:'主要人物', key:'情节梗概', sign:'署名（可选）' },
    gg:  { title:'广告主题／产品名', sub:'投放渠道（朋友圈/海报/短视频…）', style:'风格（共鸣/理性/幽默…）', len:'字数／条数', aud:'目标受众（具体到人）', role:'（不适用）', key:'核心卖点与痛点', sign:'品牌署名（可选）',
           x1:'可证明的事实（数据/评价/案例）', x2:'行动号召 CTA（一个动作）', x3:'（不适用）', x4:'（不适用）' },
    wa:  { title:'文案主题', sub:'文案类型（种草/详情/公众号/邮件…）', style:'语气风格', len:'字数', aud:'目标读者', role:'（不适用）', key:'核心信息（卖点/观点）', sign:'署名（可选）',
           x1:'开头钩子（场景/数据/问题）', x2:'结尾行动号召', x3:'（不适用）', x4:'（不适用）' },
    duan: { title:'短语主题', sub:'用途（标语/金句/签名/标题…）', style:'风格（走心/幽默/有力…）', len:'字数（一般20字内）', aud:'（不适用）', role:'（不适用）', key:'核心意思', sign:'署名（可选）',
           x1:'要求（押韵/对仗/口语）', x2:'（不适用）', x3:'（不适用）', x4:'（不适用）' },
    dz:  { title:'段子标题（可选）', sub:'题材场景（职场/家庭/校园/网络/脑洞…）', style:'补充风格（可选）', len:'篇幅／条数', aud:'（不适用）', role:'人物（可选）', key:'梗概与核心笑点', sign:'署名（可选）',
           x1:'铺垫／前情（建立预期）', x2:'反转／包袱点', x3:'可用素材／槽点', x4:'数量（写几条，默认3条）' },
    jueyi: { title:'决议标题', sub:'具体文种／场合', style:'行文风格', len:'篇幅', aud:'称谓／收件方', role:'发文／具名方', key:'核心内容', sign:'署名（可选）', x1:'决议事项与依据', x2:'决议内容', x3:'执行要求', x4:'（不适用）' },
    jueding: { title:'决定标题', sub:'具体文种／场合', style:'行文风格', len:'篇幅', aud:'称谓／收件方', role:'发文／具名方', key:'核心内容', sign:'署名（可选）', x1:'决定的依据与背景', x2:'决定事项', x3:'执行要求', x4:'（不适用）' },
    mingling: { title:'命令标题', sub:'具体文种／场合', style:'行文风格', len:'篇幅', aud:'称谓／收件方', role:'发文／具名方', key:'核心内容', sign:'署名（可选）', x1:'发布缘由', x2:'命令事项', x3:'执行要求', x4:'（不适用）' },
    gongbao: { title:'公报标题', sub:'具体文种／场合', style:'行文风格', len:'篇幅', aud:'称谓／收件方', role:'发文／具名方', key:'核心内容', sign:'署名（可选）', x1:'公报事项概述', x2:'主要内容', x3:'发布说明', x4:'（不适用）' },
    gonggao: { title:'公告标题', sub:'具体文种／场合', style:'行文风格', len:'篇幅', aud:'称谓／收件方', role:'发文／具名方', key:'核心内容', sign:'署名（可选）', x1:'公告事由', x2:'公告事项', x3:'发布说明', x4:'（不适用）' },
    tonggao: { title:'通告标题', sub:'具体文种／场合', style:'行文风格', len:'篇幅', aud:'称谓／收件方', role:'发文／具名方', key:'核心内容', sign:'署名（可选）', x1:'通告事由', x2:'通告事项', x3:'执行要求', x4:'（不适用）' },
    yijian: { title:'意见标题', sub:'具体文种／场合', style:'行文风格', len:'篇幅', aud:'称谓／收件方', role:'发文／具名方', key:'核心内容', sign:'署名（可选）', x1:'制发背景', x2:'总体要求', x3:'具体意见', x4:'保障措施' },
    tongzhi: { title:'通知标题', sub:'具体文种／场合', style:'行文风格', len:'篇幅', aud:'称谓／收件方', role:'发文／具名方', key:'核心内容', sign:'署名（可选）', x1:'通知事由', x2:'通知事项', x3:'执行要求', x4:'（不适用）' },
    tongbao: { title:'通报标题', sub:'具体文种／场合', style:'行文风格', len:'篇幅', aud:'称谓／收件方', role:'发文／具名方', key:'核心内容', sign:'署名（可选）', x1:'通报事由', x2:'通报内容', x3:'表彰／处理决定', x4:'工作要求' },
    baogao: { title:'报告标题', sub:'具体文种／场合', style:'行文风格', len:'篇幅', aud:'称谓／收件方', role:'发文／具名方', key:'核心内容', sign:'署名（可选）', x1:'报告缘由', x2:'工作情况', x3:'存在问题', x4:'下一步安排' },
    qingshi: { title:'请示标题', sub:'具体文种／场合', style:'行文风格', len:'篇幅', aud:'称谓／收件方', role:'发文／具名方', key:'核心内容', sign:'署名（可选）', x1:'请示缘由', x2:'请示事项', x3:'请示要求', x4:'（不适用）' },
    pifu: { title:'批复标题', sub:'具体文种／场合', style:'行文风格', len:'篇幅', aud:'称谓／收件方', role:'发文／具名方', key:'核心内容', sign:'署名（可选）', x1:'批复依据', x2:'批复意见', x3:'执行要求', x4:'（不适用）' },
    yian: { title:'议案标题', sub:'具体文种／场合', style:'行文风格', len:'篇幅', aud:'称谓／收件方', role:'发文／具名方', key:'核心内容', sign:'署名（可选）', x1:'议案事由', x2:'议案内容', x3:'审议建议', x4:'（不适用）' },
    han: { title:'函标题', sub:'具体文种／场合', style:'行文风格', len:'篇幅', aud:'称谓／收件方', role:'发文／具名方', key:'核心内容', sign:'署名（可选）', x1:'发函缘由', x2:'函告事项', x3:'回复要求', x4:'（不适用）' },
    jiyao: { title:'纪要标题', sub:'具体文种／场合', style:'行文风格', len:'篇幅', aud:'称谓／收件方', role:'发文／具名方', key:'核心内容', sign:'署名（可选）', x1:'会议概况', x2:'会议主要内容', x3:'议定事项', x4:'落实要求' },
    jihua: { title:'计划标题', sub:'具体文种／场合', style:'行文风格', len:'篇幅', aud:'称谓／收件方', role:'发文／具名方', key:'核心内容', sign:'署名（可选）', x1:'计划背景与目标', x2:'主要任务', x3:'时间安排', x4:'保障措施' },
    zongjie: { title:'总结标题', sub:'具体文种／场合', style:'行文风格', len:'篇幅', aud:'称谓／收件方', role:'发文／具名方', key:'核心内容', sign:'署名（可选）', x1:'工作概况', x2:'主要成绩与做法', x3:'存在问题', x4:'下一步计划' },
    jianbao: { title:'简报标题', sub:'具体文种／场合', style:'行文风格', len:'篇幅', aud:'称谓／收件方', role:'发文／具名方', key:'核心内容', sign:'署名（可选）', x1:'简报导语', x2:'主要情况', x3:'典型经验／问题', x4:'下一步工作' },
    jianghua: { title:'讲话稿标题', sub:'具体文种／场合', style:'行文风格', len:'篇幅', aud:'称谓／收件方', role:'发文／具名方', key:'核心内容', sign:'署名（可选）', x1:'开场称谓', x2:'讲话背景', x3:'主要内容', x4:'结束号召' },
    fangan: { title:'方案标题', sub:'具体文种／场合', style:'行文风格', len:'篇幅', aud:'称谓／收件方', role:'发文／具名方', key:'核心内容', sign:'署名（可选）', x1:'方案背景与目标', x2:'工作内容与步骤', x3:'责任分工', x4:'保障措施' },
    diaocha: { title:'调查报告标题', sub:'具体文种／场合', style:'行文风格', len:'篇幅', aud:'称谓／收件方', role:'发文／具名方', key:'核心内容', sign:'署名（可选）', x1:'调查概况', x2:'调查发现', x3:'原因分析', x4:'对策建议' },
    shuzhi: { title:'述职报告标题', sub:'具体文种／场合', style:'行文风格', len:'篇幅', aud:'称谓／收件方', role:'发文／具名方', key:'核心内容', sign:'署名（可选）', x1:'述职概况', x2:'履职情况', x3:'存在不足', x4:'改进方向' },
    huiyijilu: { title:'会议记录标题', sub:'具体文种／场合', style:'行文风格', len:'篇幅', aud:'称谓／收件方', role:'发文／具名方', key:'核心内容', sign:'署名（可选）', x1:'会议基本信息', x2:'会议议程', x3:'讨论发言', x4:'会议结论' },
    dashiji: { title:'大事记标题', sub:'具体文种／场合', style:'行文风格', len:'篇幅', aud:'称谓／收件方', role:'发文／具名方', key:'核心内容', sign:'署名（可选）', x1:'时间范围', x2:'大事条目', x3:'说明', x4:'（不适用）' },
    gongkaixin: { title:'公开信标题', sub:'具体文种／场合', style:'行文风格', len:'篇幅', aud:'称谓／收件方', role:'发文／具名方', key:'核心内容', sign:'署名（可选）', x1:'称谓与缘起', x2:'主要内容', x3:'倡议／说明', x4:'结语' },
    weiwenxin: { title:'慰问信标题', sub:'具体文种／场合', style:'行文风格', len:'篇幅', aud:'称谓／收件方', role:'发文／具名方', key:'核心内容', sign:'署名（可选）', x1:'称谓与慰问缘由', x2:'慰问内容', x3:'祝愿结语', x4:'（不适用）' },
    ganxiexin: { title:'感谢信标题', sub:'具体文种／场合', style:'行文风格', len:'篇幅', aud:'称谓／收件方', role:'发文／具名方', key:'核心内容', sign:'署名（可选）', x1:'称谓与事由', x2:'感谢内容', x3:'表态结语', x4:'（不适用）' },
    hexin: { title:'贺信标题', sub:'具体文种／场合', style:'行文风格', len:'篇幅', aud:'称谓／收件方', role:'发文／具名方', key:'核心内容', sign:'署名（可选）', x1:'称谓与祝贺事由', x2:'祝贺内容', x3:'祝愿结语', x4:'（不适用）' },
    fugao: { title:'讣告标题', sub:'具体文种／场合', style:'行文风格', len:'篇幅', aud:'称谓／收件方', role:'发文／具名方', key:'核心内容', sign:'署名（可选）', x1:'讣告事由', x2:'生平简介', x3:'治丧安排', x4:'（不适用）' },
    daoci: { title:'悼词标题', sub:'具体文种／场合', style:'行文风格', len:'篇幅', aud:'称谓／收件方', role:'发文／具名方', key:'核心内容', sign:'署名（可选）', x1:'悼念缘由', x2:'生平回顾', x3:'评价与缅怀', x4:'（不适用）' },
    yindian: { title:'唁电标题', sub:'具体文种／场合', style:'行文风格', len:'篇幅', aud:'称谓／收件方', role:'发文／具名方', key:'核心内容', sign:'署名（可选）', x1:'唁电缘由', x2:'慰问内容', x3:'结语', x4:'（不适用）' },
    qishi: { title:'启事标题', sub:'具体文种／场合', style:'行文风格', len:'篇幅', aud:'称谓／收件方', role:'发文／具名方', key:'核心内容', sign:'署名（可选）', x1:'启事事由', x2:'启事内容', x3:'联系方式', x4:'（不适用）' },
    shengming: { title:'声明标题', sub:'具体文种／场合', style:'行文风格', len:'篇幅', aud:'称谓／收件方', role:'发文／具名方', key:'核心内容', sign:'署名（可选）', x1:'声明缘由', x2:'声明内容', x3:'法律责任', x4:'（不适用）' },
    jieshaoxin: { title:'介绍信标题', sub:'具体文种／场合', style:'行文风格', len:'篇幅', aud:'称谓／收件方', role:'发文／具名方', key:'核心内容', sign:'署名（可选）', x1:'致送单位', x2:'介绍事项', x3:'持信人信息', x4:'有效期限' },
    zhengmingxin: { title:'证明信标题', sub:'具体文种／场合', style:'行文风格', len:'篇幅', aud:'称谓／收件方', role:'发文／具名方', key:'核心内容', sign:'署名（可选）', x1:'证明事由', x2:'证明内容', x3:'证明单位与日期', x4:'（不适用）' },
    pinshu: { title:'聘书标题', sub:'具体文种／场合', style:'行文风格', len:'篇幅', aud:'称谓／收件方', role:'发文／具名方', key:'核心内容', sign:'署名（可选）', x1:'聘请缘由', x2:'聘请事项', x3:'聘请期限', x4:'落款' },
    qingjian: { title:'请柬标题', sub:'具体文种／场合', style:'行文风格', len:'篇幅', aud:'称谓／收件方', role:'发文／具名方', key:'核心内容', sign:'署名（可选）', x1:'邀请事由', x2:'活动信息', x3:'邀请语', x4:'（不适用）' },
    tiaoju: { title:'条据标题', sub:'具体文种／场合', style:'行文风格', len:'篇幅', aud:'称谓／收件方', role:'发文／具名方', key:'核心内容', sign:'署名（可选）', x1:'条据事由', x2:'条据内容', x3:'署名日期', x4:'（不适用）' },
    shouju: { title:'收据标题', sub:'具体文种／场合', style:'行文风格', len:'篇幅', aud:'称谓／收件方', role:'发文／具名方', key:'核心内容', sign:'署名（可选）', x1:'收款事由', x2:'收款金额', x3:'落款', x4:'（不适用）' },
    qingjia: { title:'请假条标题', sub:'具体文种／场合', style:'行文风格', len:'篇幅', aud:'称谓／收件方', role:'发文／具名方', key:'核心内容', sign:'署名（可选）', x1:'请假事由', x2:'请假时间', x3:'审批落款', x4:'（不适用）' },
    haibao: { title:'海报标题', sub:'具体文种／场合', style:'行文风格', len:'篇幅', aud:'称谓／收件方', role:'发文／具名方', key:'核心内容', sign:'署名（可选）', x1:'活动主题', x2:'活动信息', x3:'宣传语', x4:'（不适用）' },
    biaoyu: { title:'标语标题', sub:'具体文种／场合', style:'行文风格', len:'篇幅', aud:'称谓／收件方', role:'发文／具名方', key:'核心内容', sign:'署名（可选）', x1:'标语主题', x2:'备选标语', x3:'说明', x4:'（不适用）' },
    xuzhi: { title:'须知标题', sub:'具体文种／场合', style:'行文风格', len:'篇幅', aud:'称谓／收件方', role:'发文／具名方', key:'核心内容', sign:'署名（可选）', x1:'须知事由', x2:'须知事项', x3:'注意事项', x4:'（不适用）' },
    zhangcheng: { title:'章程标题', sub:'具体文种／场合', style:'行文风格', len:'篇幅', aud:'称谓／收件方', role:'发文／具名方', key:'核心内容', sign:'署名（可选）', x1:'章程总则', x2:'组织机构', x3:'成员权利义务', x4:'附则' },
    zhidu: { title:'制度标题', sub:'具体文种／场合', style:'行文风格', len:'篇幅', aud:'称谓／收件方', role:'发文／具名方', key:'核心内容', sign:'署名（可选）', x1:'制度目的', x2:'适用范围', x3:'具体规定', x4:'附则' },
    shenqingshu: { title:'申请书标题', sub:'具体文种／场合', style:'行文风格', len:'篇幅', aud:'称谓／收件方', role:'发文／具名方', key:'核心内容', sign:'署名（可选）', x1:'称谓与申请事由', x2:'申请事项', x3:'申请理由', x4:'结语落款' },
    changyishu: { title:'倡议书标题', sub:'具体文种／场合', style:'行文风格', len:'篇幅', aud:'称谓／收件方', role:'发文／具名方', key:'核心内容', sign:'署名（可选）', x1:'称谓与倡议背景', x2:'倡议内容', x3:'号召结语', x4:'（不适用）' },
    yaoqinghan: { title:'邀请函标题', sub:'具体文种／场合', style:'行文风格', len:'篇幅', aud:'称谓／收件方', role:'发文／具名方', key:'核心内容', sign:'署名（可选）', x1:'邀请事由', x2:'活动信息', x3:'邀请语与回执', x4:'（不适用）' },
    qingjian2: { title:'请柬标题', sub:'具体文种／场合', style:'行文风格', len:'篇幅', aud:'称谓／收件方', role:'发文／具名方', key:'核心内容', sign:'署名（可选）', x1:'邀请事由', x2:'活动信息', x3:'邀请语', x4:'（不适用）' },
    qishi2: { title:'启事标题', sub:'具体文种／场合', style:'行文风格', len:'篇幅', aud:'称谓／收件方', role:'发文／具名方', key:'核心内容', sign:'署名（可选）', x1:'启事事由', x2:'启事内容', x3:'联系方式', x4:'（不适用）' },
    shengming2: { title:'声明标题', sub:'具体文种／场合', style:'行文风格', len:'篇幅', aud:'称谓／收件方', role:'发文／具名方', key:'核心内容', sign:'署名（可选）', x1:'声明缘由', x2:'声明内容', x3:'法律责任', x4:'（不适用）' },
    jieshao2: { title:'介绍信标题', sub:'具体文种／场合', style:'行文风格', len:'篇幅', aud:'称谓／收件方', role:'发文／具名方', key:'核心内容', sign:'署名（可选）', x1:'致送单位', x2:'介绍事项', x3:'持信人信息', x4:'有效期限' },
    zhengming2: { title:'证明信标题', sub:'具体文种／场合', style:'行文风格', len:'篇幅', aud:'称谓／收件方', role:'发文／具名方', key:'核心内容', sign:'署名（可选）', x1:'证明事由', x2:'证明内容', x3:'证明单位与日期', x4:'（不适用）' },
    ganxie2: { title:'感谢信标题', sub:'具体文种／场合', style:'行文风格', len:'篇幅', aud:'称谓／收件方', role:'发文／具名方', key:'核心内容', sign:'署名（可选）', x1:'称谓与事由', x2:'感谢内容', x3:'表态结语', x4:'（不适用）' },
    weiwen2: { title:'慰问信标题', sub:'具体文种／场合', style:'行文风格', len:'篇幅', aud:'称谓／收件方', role:'发文／具名方', key:'核心内容', sign:'署名（可选）', x1:'称谓与慰问缘由', x2:'慰问内容', x3:'祝愿结语', x4:'（不适用）' },
    biaoyang: { title:'表扬信标题', sub:'具体文种／场合', style:'行文风格', len:'篇幅', aud:'称谓／收件方', role:'发文／具名方', key:'核心内容', sign:'署名（可选）', x1:'称谓与事由', x2:'表扬内容', x3:'学习号召', x4:'（不适用）' },
    jianyishu: { title:'建议书标题', sub:'具体文种／场合', style:'行文风格', len:'篇幅', aud:'称谓／收件方', role:'发文／具名方', key:'核心内容', sign:'署名（可选）', x1:'称谓与建议背景', x2:'建议内容', x3:'结语落款', x4:'（不适用）' },
    qiuzhi: { title:'求职信标题', sub:'具体文种／场合', style:'行文风格', len:'篇幅', aud:'称谓／收件方', role:'发文／具名方', key:'核心内容', sign:'署名（可选）', x1:'称谓与求职意向', x2:'个人情况', x3:'求职优势', x4:'结语落款' },
    cizhi: { title:'辞职信标题', sub:'具体文种／场合', style:'行文风格', len:'篇幅', aud:'称谓／收件方', role:'发文／具名方', key:'核心内容', sign:'署名（可选）', x1:'辞职意向', x2:'辞职原因', x3:'工作交接', x4:'结语落款' },
    qingjia2: { title:'请假条标题', sub:'具体文种／场合', style:'行文风格', len:'篇幅', aud:'称谓／收件方', role:'发文／具名方', key:'核心内容', sign:'署名（可选）', x1:'请假事由', x2:'请假时间', x3:'审批落款', x4:'（不适用）' },
    jietiao: { title:'借条标题', sub:'具体文种／场合', style:'行文风格', len:'篇幅', aud:'称谓／收件方', role:'发文／具名方', key:'核心内容', sign:'署名（可选）', x1:'借款事由', x2:'借条内容', x3:'借期与落款', x4:'（不适用）' },
    qiantiao: { title:'欠条标题', sub:'具体文种／场合', style:'行文风格', len:'篇幅', aud:'称谓／收件方', role:'发文／具名方', key:'核心内容', sign:'署名（可选）', x1:'欠款事由', x2:'欠条内容', x3:'落款', x4:'（不适用）' },
    shoutiao: { title:'收条标题', sub:'具体文种／场合', style:'行文风格', len:'篇幅', aud:'称谓／收件方', role:'发文／具名方', key:'核心内容', sign:'署名（可选）', x1:'收款事由', x2:'收款金额', x3:'落款', x4:'（不适用）' },
    liuyantiao: { title:'留言条标题', sub:'具体文种／场合', style:'行文风格', len:'篇幅', aud:'称谓／收件方', role:'发文／具名方', key:'核心内容', sign:'署名（可选）', x1:'称谓', x2:'留言内容', x3:'署名时间', x4:'（不适用）' },
    yanjiang: { title:'演讲稿标题', sub:'具体文种／场合', style:'行文风格', len:'篇幅', aud:'称谓／收件方', role:'发文／具名方', key:'核心内容', sign:'署名（可选）', x1:'开场称谓', x2:'演讲背景', x3:'主体内容', x4:'结束号召' },
    zhuchi: { title:'主持词标题', sub:'具体文种／场合', style:'行文风格', len:'篇幅', aud:'称谓／收件方', role:'发文／具名方', key:'核心内容', sign:'署名（可选）', x1:'开场白', x2:'议程串词', x3:'结束语', x4:'（不适用）' },
    kaimuci: { title:'开幕词标题', sub:'具体文种／场合', style:'行文风格', len:'篇幅', aud:'称谓／收件方', role:'发文／具名方', key:'核心内容', sign:'署名（可选）', x1:'称谓与开幕事由', x2:'活动意义', x3:'宣布开幕', x4:'（不适用）' },
    bimuci: { title:'闭幕词标题', sub:'具体文种／场合', style:'行文风格', len:'篇幅', aud:'称谓／收件方', role:'发文／具名方', key:'核心内容', sign:'署名（可选）', x1:'称谓与闭幕事由', x2:'活动回顾', x3:'宣布闭幕', x4:'（不适用）' },
    heci: { title:'贺词标题', sub:'具体文种／场合', style:'行文风格', len:'篇幅', aud:'称谓／收件方', role:'发文／具名方', key:'核心内容', sign:'署名（可选）', x1:'称谓与祝贺事由', x2:'祝贺内容', x3:'祝愿结语', x4:'（不适用）' },
    daoci2: { title:'悼词标题', sub:'具体文种／场合', style:'行文风格', len:'篇幅', aud:'称谓／收件方', role:'发文／具名方', key:'核心内容', sign:'署名（可选）', x1:'悼念缘由', x2:'生平回顾', x3:'评价与缅怀', x4:'（不适用）' },
    riji: { title:'日记标题', sub:'具体文种／场合', style:'行文风格', len:'篇幅', aud:'称谓／收件方', role:'发文／具名方', key:'核心内容', sign:'署名（可选）', x1:'日期天气', x2:'记事内容', x3:'感想', x4:'（不适用）' },
    dushubiji: { title:'读书笔记标题', sub:'具体文种／场合', style:'行文风格', len:'篇幅', aud:'称谓／收件方', role:'发文／具名方', key:'核心内容', sign:'署名（可选）', x1:'书目信息', x2:'内容摘要', x3:'心得体会', x4:'（不适用）' },
    duilian: { title:'对联标题', sub:'具体文种／场合', style:'行文风格', len:'篇幅', aud:'称谓／收件方', role:'发文／具名方', key:'核心内容', sign:'署名（可选）', x1:'主题', x2:'上联', x3:'下联', x4:'横批' },
    jianli: { title:'简历标题', sub:'具体文种／场合', style:'行文风格', len:'篇幅', aud:'称谓／收件方', role:'发文／具名方', key:'核心内容', sign:'署名（可选）', x1:'基本信息', x2:'教育背景', x3:'工作经历', x4:'技能与荣誉' },
    zizhuo: { title:'自荐信标题', sub:'具体文种／场合', style:'行文风格', len:'篇幅', aud:'称谓／收件方', role:'发文／具名方', key:'核心内容', sign:'署名（可选）', x1:'称谓与自荐意向', x2:'个人优势', x3:'结语落款', x4:'（不适用）' },
    jz:  { title:'传记标题', sub:'传主身份（作家/科学家/家人/自己…）', style:'叙述风格（平实/生动/评述性）', len:'篇幅（字数）', aud:'（不适用）', role:'传主姓名', key:'核心生平与立意', sign:'署名（可选）',
           x1:'生卒／籍贯／家世', x2:'史料来源（自传/回忆/采访/文献）', x3:'典型事例（2-3件）', x4:'历史评价／影响' },
    xz:  { title:'小传标题', sub:'传主身份', style:'文风（简洁/平实/略带文采）', len:'篇幅（一般千字内）', aud:'（不适用）', role:'传主姓名', key:'主要经历概述', sign:'署名（可选）',
           x1:'生卒／籍贯（简述）', x2:'代表作／主要事迹', x3:'（不适用）', x4:'（不适用）' },
    xj:  { title:'小记标题', sub:'题材（记事/记人/记游/随笔）', style:'笔调（清淡/隽永/幽默）', len:'篇幅（短，数百字）', aud:'（不适用）', role:'涉及人物（可选）', key:'片段事件与观感', sign:'署名（可选）',
           x1:'时间／地点', x2:'细节／场景', x3:'（不适用）', x4:'（不适用）' }
  };

  /* 哪些字段在该类型下不用（页面据此置灰，避免干扰） */
  var unused = {
    gw:  ['f-c-sign'],
    yyw: [],
    shi: ['f-c-aud','f-c-role','f-c-x3','f-c-x4'],
    ci:  ['f-c-aud','f-c-role','f-c-x3','f-c-x4'],
    fu:  ['f-c-aud','f-c-role','f-c-x3','f-c-x4'],
    wyw: ['f-c-aud','f-c-x3','f-c-x4'],
    ge:  ['f-c-role','f-c-x3','f-c-x4'],
    zf:  ['f-c-x2','f-c-x3','f-c-x4'],
    dw:  ['f-c-role'],
    sw:  ['f-c-sub','f-c-aud','f-c-role'],
    xs:  ['f-c-aud'],
    gg:  ['f-c-role','f-c-x3','f-c-x4'],
    wa:  ['f-c-role','f-c-x3','f-c-x4'],
    duan:['f-c-aud','f-c-role','f-c-x2','f-c-x3','f-c-x4'],
    dz:  ['f-c-aud'],
    jueyi: ['f-c-aud','f-c-role'],
    jueding: ['f-c-aud','f-c-role'],
    mingling: ['f-c-aud','f-c-role'],
    gongbao: ['f-c-aud','f-c-role'],
    gonggao: ['f-c-aud','f-c-role'],
    tonggao: ['f-c-aud','f-c-role'],
    yijian: ['f-c-aud','f-c-role'],
    tongzhi: ['f-c-aud','f-c-role'],
    tongbao: ['f-c-aud','f-c-role'],
    baogao: ['f-c-aud','f-c-role'],
    qingshi: ['f-c-aud','f-c-role'],
    pifu: ['f-c-aud','f-c-role'],
    yian: ['f-c-aud','f-c-role'],
    han: ['f-c-aud','f-c-role'],
    jiyao: ['f-c-aud','f-c-role'],
    jihua: ['f-c-aud','f-c-role'],
    zongjie: ['f-c-aud','f-c-role'],
    jianbao: ['f-c-aud','f-c-role'],
    jianghua: ['f-c-aud','f-c-role'],
    fangan: ['f-c-aud','f-c-role'],
    diaocha: ['f-c-aud','f-c-role'],
    shuzhi: ['f-c-aud','f-c-role'],
    huiyijilu: ['f-c-aud','f-c-role'],
    dashiji: ['f-c-aud','f-c-role'],
    gongkaixin: ['f-c-aud','f-c-role'],
    weiwenxin: ['f-c-aud','f-c-role'],
    ganxiexin: ['f-c-aud','f-c-role'],
    hexin: ['f-c-aud','f-c-role'],
    fugao: ['f-c-aud','f-c-role'],
    daoci: ['f-c-aud','f-c-role'],
    yindian: ['f-c-aud','f-c-role'],
    qishi: ['f-c-aud','f-c-role'],
    shengming: ['f-c-aud','f-c-role'],
    jieshaoxin: ['f-c-aud','f-c-role'],
    zhengmingxin: ['f-c-aud','f-c-role'],
    pinshu: ['f-c-aud','f-c-role'],
    qingjian: ['f-c-aud','f-c-role'],
    tiaoju: ['f-c-aud','f-c-role'],
    shouju: ['f-c-aud','f-c-role'],
    qingjia: ['f-c-aud','f-c-role'],
    haibao: ['f-c-aud','f-c-role'],
    biaoyu: ['f-c-aud','f-c-role'],
    xuzhi: ['f-c-aud','f-c-role'],
    zhangcheng: ['f-c-aud','f-c-role'],
    zhidu: ['f-c-aud','f-c-role'],
    shenqingshu: ['f-c-aud','f-c-role'],
    changyishu: ['f-c-aud','f-c-role'],
    yaoqinghan: ['f-c-aud','f-c-role'],
    qingjian2: ['f-c-aud','f-c-role'],
    qishi2: ['f-c-aud','f-c-role'],
    shengming2: ['f-c-aud','f-c-role'],
    jieshao2: ['f-c-aud','f-c-role'],
    zhengming2: ['f-c-aud','f-c-role'],
    ganxie2: ['f-c-aud','f-c-role'],
    weiwen2: ['f-c-aud','f-c-role'],
    biaoyang: ['f-c-aud','f-c-role'],
    jianyishu: ['f-c-aud','f-c-role'],
    qiuzhi: ['f-c-aud','f-c-role'],
    cizhi: ['f-c-aud','f-c-role'],
    qingjia2: ['f-c-aud','f-c-role'],
    jietiao: ['f-c-aud','f-c-role'],
    qiantiao: ['f-c-aud','f-c-role'],
    shoutiao: ['f-c-aud','f-c-role'],
    liuyantiao: ['f-c-aud','f-c-role'],
    yanjiang: ['f-c-aud','f-c-role'],
    zhuchi: ['f-c-aud','f-c-role'],
    kaimuci: ['f-c-aud','f-c-role'],
    bimuci: ['f-c-aud','f-c-role'],
    heci: ['f-c-aud','f-c-role'],
    daoci2: ['f-c-aud','f-c-role'],
    riji: ['f-c-aud','f-c-role'],
    dushubiji: ['f-c-aud','f-c-role'],
    duilian: ['f-c-aud','f-c-role'],
    jianli: ['f-c-aud','f-c-role'],
    zizhuo: ['f-c-aud','f-c-role'],
    jz:  ['f-c-aud'],
    xz:  ['f-c-aud','f-c-x3','f-c-x4'],
    xj:  ['f-c-aud','f-c-x3','f-c-x4']
  };

  function base(k, d) {
    var t = TYPES.filter(function(x){ return x.k === k; })[0] || { cls: '创作' };
    return t.cls + '_草稿_' + d;
  }

  var BUILD = {};

  /* ---------- 公文 ---------- */
  BUILD.gw = function (g) {
    var title = g('f-c-title'), kind = g('f-c-sub'), style = g('f-c-style'), len = g('f-c-len'),
        aud = g('f-c-aud'), org = g('f-c-role'), key = g('f-c-key'), sign = g('f-c-sign');
    var L = [];
    L.push(title ? ((org || '') + '关于' + title + '的' + (kind || '通知')) : ('【待定：发文机关】关于【待定：事由】的' + (kind || '【待定：文种】')));
    L.push('');
    L.push((aud || '【待定：主送机关】') + '：');
    L.push('');
    L.push('一、事由与依据');
    L.push(key ? ('　　' + key) : '　　【待定：写明发文缘由、政策依据与目的】');
    L.push('');
    L.push('二、事项');
    L.push('　　【待定：分条写明具体要求、安排或决定，条理清楚、表述准确】');
    L.push('');
    L.push('三、执行要求');
    L.push('　　【待定：明确时限、责任与反馈方式】', '');
    L.push('特此' + (kind || '通知') + '。', '');
    L.push((org || sign || '【待定：发文机关全称】') + '（盖章）');
    L.push('【待定：年 月 日】');
    if (style || len) L.push('', '（行文风格：' + (style || '规范庄重') + '；篇幅：' + (len || '从简') + '）');
    return L;
  };

  /* ---------- 应用文 ---------- */
  BUILD.yyw = function (g) {
    var title = g('f-c-title'), kind = g('f-c-sub'), style = g('f-c-style'), len = g('f-c-len'),
        aud = g('f-c-aud'), org = g('f-c-role'), key = g('f-c-key'), sign = g('f-c-sign');
    var L = [];
    L.push(title || (kind || '【待定：文书标题】'));
    L.push('');
    L.push((aud || '【待定：称谓／收件方】') + '：');
    L.push('');
    L.push('　　【待定：开头——说明写信／发文的目的与背景】');
    L.push('');
    L.push('　　' + (key ? key : '【待定：正文——写明核心事项、理由或请求，分层表述】'));
    L.push('');
    L.push('　　【待定：结尾——提出希望、请求或致谢】', '');
    L.push('此致', '敬礼！', '');
    L.push((org || sign || '【待定：署名】'));
    L.push('【待定：年 月 日】');
    if (style || len) L.push('', '（语气：' + (style || '得体') + '；篇幅：' + (len || '从简') + '）');
    return L;
  };

  /* ---------- 诗 ---------- */
  BUILD.shi = function (g) {
    var title = g('f-c-title'), kind = g('f-c-sub'), style = g('f-c-style'), len = g('f-c-len'),
        key = g('f-c-key'), sign = g('f-c-sign'), rhyme = g('f-c-x1'), rules = g('f-c-x2');
    var L = [];
    L.push(title || '【待定：诗题】');
    L.push('');
    L.push('【第一节 · 起】');
    L.push('　' + (key ? ('起笔——' + key) : '【待定：起笔，点出核心意象】'));
    L.push('');
    L.push('【第二节 · 承】');
    L.push('　【待定：承接，展开画面与意象】', '');
    L.push('【第三节 · 转】');
    L.push('　【待定：转折，情绪或视角变化】', '');
    L.push('【第四节 · 合】');
    L.push('　【待定：收束，回扣主题、余韵】');
    if (sign) L.push('', '——' + sign);
    var meta = ['体裁：' + (kind || '现代诗'), '基调：' + (style || '抒情')];
    if (rhyme) meta.push('韵脚：' + rhyme);
    if (rules) meta.push('格律：' + rules);
    if (len) meta.push('篇幅：' + len);
    L.push('', '（' + meta.join('；') + '）');
    return L;
  };

  /* ---------- 词 ---------- */
  BUILD.ci = function (g) {
    var title = g('f-c-title'), pai = g('f-c-sub'), style = g('f-c-style'), len = g('f-c-len'),
        key = g('f-c-key'), sign = g('f-c-sign'), rhyme = g('f-c-x1'), jun = g('f-c-x2');
    var L = [];
    L.push(title || '【待定：词题】');
    L.push('　词牌 · ' + (pai || '【待定：词牌名，如浣溪沙/念奴娇/水调歌头】'));
    L.push('');
    L.push('【上阕】');
    L.push('　' + (key ? ('起意——' + key) : '【待定：上阕写景／叙事，点出情志】'));
    L.push('　【待定：按词牌句式填字，注意平仄与押韵】', '');
    L.push('【下阕】');
    L.push('　【待定：下阕抒情／议论，与上阕呼应】');
    L.push('　【待定：结句收束，有余味】');
    if (sign) L.push('', '——' + sign);
    var meta = ['风格：' + (style || '婉约')];
    if (rhyme) meta.push('韵部：' + rhyme);
    if (jun) meta.push('上下阕：' + jun);
    if (len) meta.push('篇幅：' + len);
    L.push('', '（' + meta.join('；') + '）');
    return L;
  };

  /* ---------- 赋 ---------- */
  BUILD.fu = function (g) {
    var title = g('f-c-title'), kind = g('f-c-sub'), style = g('f-c-style'), len = g('f-c-len'),
        key = g('f-c-key'), sign = g('f-c-sign'), qa = g('f-c-x1'), dian = g('f-c-x2');
    var L = [];
    L.push(title || '【待定：赋题】');
    L.push('');
    L.push('【开篇 · 兴】');
    L.push('　' + (key ? ('铺陈——' + key) : '【待定：起兴，交代缘起与铺陈对象】'));
    L.push('');
    L.push('【主体 · 铺陈】');
    L.push('　【待定：多角度铺陈描写，骈散结合、对仗用韵】', '');
    if (qa) { L.push('【主客问答】'); L.push('　【待定：设为「主」与「客」问答——' + qa + '】', ''); }
    L.push('【结尾 · 乱曰】');
    L.push('　【待定：收束全篇，点明主旨；仿赋体可作「乱曰／颂曰」】');
    if (sign) L.push('', '——' + sign);
    var meta = ['赋体：' + (kind || '文赋'), '风格：' + (style || '铺陈')];
    if (dian) meta.push('用典：' + dian);
    if (len) meta.push('篇幅：' + len);
    L.push('', '（' + meta.join('；') + '）');
    return L;
  };

  /* ---------- 文言文 ---------- */
  BUILD.wyw = function (g) {
    var title = g('f-c-title'), kind = g('f-c-sub'), style = g('f-c-style'), len = g('f-c-len'),
        role = g('f-c-role'), key = g('f-c-key'), sign = g('f-c-sign'), src = g('f-c-x1'), ju = g('f-c-x2');
    var L = [];
    L.push(title || '【待定：文题】');
    L.push('');
    if (role) L.push('传主／人物：' + role);
    if (src) L.push('出处／背景：' + src);
    L.push('');
    L.push('【起笔】');
    L.push('　' + (key ? ('事由——' + key) : '【待定：交代人物、时地或缘起】'));
    L.push('');
    L.push('【叙事／说理】');
    L.push('　【待定：以文言叙事或论说，简练有法度】', '');
    L.push('【议论／收束】');
    L.push('　【待定：点明主旨，或仿史传作「赞曰」收尾】');
    if (sign) L.push('', '——' + sign);
    var meta = ['文体：' + (kind || '传记'), '文风：' + (style || '简练')];
    if (ju) meta.push('句读：' + ju);
    if (len) meta.push('字数：' + len);
    L.push('', '（' + meta.join('；') + '）');
    return L;
  };

  /* ---------- 歌 ---------- */
  BUILD.ge = function (g) {
    var title = g('f-c-title'), kind = g('f-c-sub'), style = g('f-c-style'), len = g('f-c-len'),
        aud = g('f-c-aud'), key = g('f-c-key'), sign = g('f-c-sign'), hook = g('f-c-x1'), rhyme = g('f-c-x2');
    var L = [];
    L.push(title || '【待定：歌名】');
    L.push('');
    L.push('【主歌一】');
    L.push('　' + (key ? ('场景——' + key) : '【待定：主歌一，交代场景与故事线】'));
    L.push('');
    L.push('【副歌／Chorus】');
    L.push('　' + (hook ? ('记忆点——' + hook) : '【待定：副歌，写出传唱的记忆点】'));
    L.push('　【待定：副歌重复出现，句式整齐、朗朗上口】', '');
    L.push('【主歌二】');
    L.push('　【待定：推进故事或情绪，与副歌形成起伏】', '');
    L.push('【副歌／Chorus（重复）】');
    L.push('　【待定：重复副歌，可稍作变化】', '');
    L.push('【桥段／结尾】');
    L.push('　【待定：桥段或尾声，收束情绪】');
    if (sign) L.push('', '——作词：' + sign);
    var meta = ['曲风：' + (kind || '流行'), '情绪：' + (style || '抒情')];
    if (rhyme) meta.push('韵脚：' + rhyme);
    if (aud) meta.push('受众：' + aud);
    if (len) meta.push('篇幅：' + len);
    L.push('', '（' + meta.join('；') + '）');
    return L;
  };

  /* ---------- 祝福词 ---------- */
  BUILD.zf = function (g) {
    var title = g('f-c-title'), occasion = g('f-c-sub'), style = g('f-c-style'), len = g('f-c-len'),
        aud = g('f-c-aud'), role = g('f-c-role'), key = g('f-c-key'), sign = g('f-c-sign'), extra = g('f-c-x1');
    var L = [];
    L.push(title || ('【待定：' + (occasion || '祝福') + '贺词】'));
    L.push('');
    L.push('【称谓】');
    L.push('　尊敬的' + (aud || '【待定：祝福对象】') + '：');
    L.push('');
    L.push('【开场 · 致意】');
    L.push('　【待定：点明' + (occasion || '场合') + '，表达祝贺／感谢之意】', '');
    L.push('【主体 · 祝愿】');
    L.push('　' + (key ? ('祝愿——' + key) : '【待定：具体祝愿内容，恰到好处】'));
    L.push('　【待定：可分两三层，兼顾对方身份与场合】', '');
    L.push('【收束 · 祝颂】');
    L.push('　【待定：以祝颂语收尾，如「祝……万事顺遂」】');
    L.push('');
    if (role) L.push('祝福人：' + role);
    if (sign) L.push('　' + sign);
    L.push('【待定：年 月 日】');
    var meta = ['场合：' + (occasion || '通用'), '风格：' + (style || '温馨')];
    if (extra) meta.push('要求：' + extra);
    if (len) meta.push('篇幅：' + len);
    L.push('', '（' + meta.join('；') + '）');
    return L;
  };

  /* ---------- 短文 ---------- */
  BUILD.dw = function (g) {
    var title = g('f-c-title'), kind = g('f-c-sub'), style = g('f-c-style'), len = g('f-c-len'),
        aud = g('f-c-aud'), key = g('f-c-key'), sign = g('f-c-sign');
    var L = [];
    L.push(title || '【待定：标题】');
    L.push('');
    L.push('【开头】');
    L.push('　　【待定：用一个场景、问题或观点切入，简明入题】');
    L.push('');
    L.push('【主体】');
    L.push('　　' + (key ? key : '【待定：围绕核心论点／要点展开，摆事实、讲道理】'));
    L.push('');
    L.push('【结尾】');
    L.push('　　【待定：收束观点，留有余味或行动指向】');
    if (sign) L.push('', '——' + sign);
    L.push('', '（文体：' + (kind || '随笔') + '；风格：' + (style || '平实') + '；字数：' + (len || '600 字左右') + (aud ? '；读者：' + aud : '') + '）');
    return L;
  };

  /* ---------- 散文 ---------- */
  BUILD.sw = function (g) {
    var title = g('f-c-title'), style = g('f-c-style'), len = g('f-c-len'),
        key = g('f-c-key'), sign = g('f-c-sign');
    var L = [];
    L.push(title || '【待定：标题】');
    L.push('');
    L.push('【起】');
    L.push('　　【待定：由景、物或一件小事引入，定下情感基调】');
    L.push('');
    L.push('【承】');
    L.push('　　' + (key ? ('线索：' + key + '。【待定：由此展开联想，形散神聚】') : '【待定：沿着线索展开，虚实结合】'));
    L.push('');
    L.push('【转】');
    L.push('　　【待定：由外在转入内心，深化感悟】', '');
    L.push('【合】');
    L.push('　　【待定：照应开头，收束全文，余韵悠长】');
    if (sign) L.push('', '——' + sign);
    L.push('', '（基调：' + (style || '淡远') + '；字数：' + (len || '800 字左右') + '）');
    return L;
  };

  /* ---------- 小说 ---------- */
  BUILD.xs = function (g) {
    var title = g('f-c-title'), kind = g('f-c-sub'), style = g('f-c-style'), len = g('f-c-len'),
        role = g('f-c-role'), key = g('f-c-key'), sign = g('f-c-sign');
    var L = [];
    L.push(title || '【待定：标题】');
    L.push('');
    L.push('人物：' + (role || '【待定：主要人物及身份】'));
    L.push('题材：' + (kind || '【待定：题材】') + '　叙事风格：' + (style || '平实') + '　篇幅：' + (len || '2000 字左右'));
    L.push('');
    L.push('一、开端');
    L.push('　　【待定：交代时间、地点、人物，埋下矛盾或悬念】');
    L.push('');
    L.push('二、发展');
    L.push('　　' + (key ? ('情节梗概：' + key + '。【待定：按此推进冲突】') : '【待定：矛盾展开，人物行动与对话推动情节】'));
    L.push('');
    L.push('三、高潮');
    L.push('　　【待定：冲突集中爆发，关键抉择或反转】', '');
    L.push('四、结局');
    L.push('　　【待定：收束情节，交代人物命运，可留白】');
    if (sign) L.push('', '——' + sign);
    return L;
  };

  /* ---------- 广告词（PAS / AIDA 结构） ---------- */
  BUILD.gg = function (g) {
    var title = g('f-c-title'), ch = g('f-c-sub'), style = g('f-c-style'), len = g('f-c-len'),
        aud = g('f-c-aud'), key = g('f-c-key'), sign = g('f-c-sign'), proof = g('f-c-x1'), cta = g('f-c-x2');
    var L = [];
    L.push('广告词：' + (title || '【待定：产品／主题】'));
    L.push('受众：' + (aud || '【待定：写给谁，具体到一类人】') + '　渠道：' + (ch || '通用') + '　风格：' + (style || '共鸣') + '　篇幅：' + (len || '若干条'));
    L.push('');
    L.push('【标题候选】');
    L.push('　A（数字型）：【待定：用数字说话，如「3 步搞定…」】');
    L.push('　B（问句型）：【待定：戳中痛点的问题】');
    L.push('　C（利益型）：【待定：直接说好处】');
    L.push('');
    L.push('【正文 · PAS】');
    L.push('　问题：' + (key ? ('【待定：用受众的话说出痛点】——' + key) : '【待定：用受众自己的话描述问题】'));
    L.push('　放大：【待定：诚实说明这个问题带来的代价——时间／金钱／压力】');
    L.push('　解决：【待定：给出方案，并说明它能带来的具体结果】');
    L.push('');
    L.push('【证明】');
    L.push('　' + (proof ? ('【真实可用的证明】' + proof) : '【待定：真实评价／数字／案例；没有就不写，不要编造】'));
    L.push('');
    L.push('【行动号召】');
    L.push('　' + (cta || '【待定：一个明确的动作，如「立即领取」「点击查看」】'));
    if (sign) L.push('', '——' + sign);
    return L;
  };

  /* ---------- 文案（钩子—痛点—方案—证明—CTA） ---------- */
  BUILD.wa = function (g) {
    var title = g('f-c-title'), kind = g('f-c-sub'), style = g('f-c-style'), len = g('f-c-len'),
        aud = g('f-c-aud'), key = g('f-c-key'), sign = g('f-c-sign'), hook = g('f-c-x1'), cta = g('f-c-x2');
    var L = [];
    L.push(title || '【待定：文案标题】');
    L.push('类型：' + (kind || '通用') + '　受众：' + (aud || '【待定：写给谁】') + '　风格：' + (style || '自然') + '　字数：' + (len || '适中'));
    L.push('');
    L.push('【开头钩子】');
    L.push('　' + (hook ? ('【待定：用场景／数据／问题切入】——' + hook) : '【待定：前三句抓住注意力，用一个场景或问题引入】'));
    L.push('');
    L.push('【痛点】');
    L.push('　【待定：说中读者正在经历的麻烦，用他们的原话】');
    L.push('');
    L.push('【方案】');
    L.push('　' + (key ? (key + '。【待定：把规格翻译成好处，给具体画面】') : '【待定：给出解决方案，把功能翻译成好处】'));
    L.push('');
    L.push('【证明】');
    L.push('　【待定：数据／案例／真实反馈；用具体数字替代空泛形容词】');
    L.push('');
    L.push('【结尾】');
    L.push('　' + (cta || '【待定：一个明确的行动号召，收束有力】'));
    if (sign) L.push('', '——' + sign);
    return L;
  };

  /* ---------- 短语（标语／金句／标题） ---------- */
  BUILD.duan = function (g) {
    var title = g('f-c-title'), kind = g('f-c-sub'), style = g('f-c-style'), len = g('f-c-len'),
        key = g('f-c-key'), sign = g('f-c-sign'), req = g('f-c-x1');
    var L = [];
    L.push('主题：' + (title || '【待定：短语主题】'));
    L.push('用途：' + (kind || '标语') + '　风格：' + (style || '有力') + '　字数：' + (len || '20 字内') + (req ? '　要求：' + req : ''));
    L.push('');
    L.push('【核心意思】');
    L.push('　' + (key || '【待定：一句话说清要表达什么】'));
    L.push('');
    L.push('【备选（3 条）】');
    L.push('　1.【待定：短、顺口、有记忆点】');
    L.push('　2.【待定：换一个角度／修辞】');
    L.push('　3.【待定：更口语或更凝练的一版】');
    L.push('');
    L.push('【说明】');
    L.push('　每条控制在一句话内，念出来顺口；避免套话和空泛形容词。');
    if (sign) L.push('', '——' + sign);
    return L;
  };

  /* ---------- 段子（12 种风格，每种独立骨架） ---------- */
  function dzStyleOf(k){
    for (var i = 0; i < DZ_STYLES.length; i++) if (DZ_STYLES[i].k === k) return DZ_STYLES[i];
    return DZ_STYLES[0];
  }
  BUILD.dz = function (g) {
    var title = g('f-c-title'), sub = g('f-c-sub'), style = g('f-c-style'), len = g('f-c-len'),
        role = g('f-c-role'), key = g('f-c-key'), sign = g('f-c-sign'),
        x1 = g('f-c-x1'), x2 = g('f-c-x2'), x3 = g('f-c-x3'), x4 = g('f-c-x4'),
        sk = g('f-c-dzstyle');
    var st = dzStyleOf(sk);
    var L = [];
    L.push(title || ('段子·' + st.n));
    L.push('');
    L.push('【段子风格】' + st.n + '——' + st.desc);
    var info = [];
    if (sub) info.push('题材：' + sub);
    if (role) info.push('人物：' + role);
    if (len) info.push('篇幅：' + len);
    if (style) info.push('补充风格：' + style);
    if (info.length) L.push('（' + info.join('；') + '）');
    L.push('');
    st.beats.forEach(function(b, i){
      L.push(b[0]);
      if (i === 0 && x1) L.push('　' + x1);
      else if (i === st.beats.length - 1 && x2) L.push('　' + x2);
      else L.push('　' + b[1]);
    });
    L.push('');
    L.push('【梗概与核心笑点】');
    L.push('　' + (key || '【待定：一句话写清讲什么事、笑点／回味点在哪里】'));
    if (x3) L.push('　可用素材／槽点：' + x3);
    L.push('');
    var cnt = parseInt(x4, 10);
    if (!(cnt > 0)) cnt = 3;
    if (cnt > 20) cnt = 20;
    L.push('【备选（' + cnt + ' 条）】');
    var opts = ['按本风格再写一条，换一个场景或反转角度', '同题材换一种包袱／收尾方式', '更短、更冷或更狠的一版'];
    for (var j = 0; j < cnt; j++) L.push('　' + (j + 1) + '.【待定：' + (opts[j] || '继续补足一条') + '】');
    L.push('');
    L.push('【写作要点】');
    L.push('　' + st.tips);
    if (sign) L.push('', '——' + sign);
    L.push('', '（风格：' + st.n + (len ? '；篇幅：' + len : '') + '）');
    return L;
  };

  /* ---------- 传记（完整生平，真实＋典型事例＋评价） ---------- */
  BUILD.jz = function (g) {
    var title = g('f-c-title'), kind = g('f-c-sub'), style = g('f-c-style'), len = g('f-c-len'),
        who = g('f-c-role'), key = g('f-c-key'), sign = g('f-c-sign'),
        basic = g('f-c-x1'), src = g('f-c-x2'), deeds = g('f-c-x3'), evalx = g('f-c-x4');
    var L = [];
    L.push(title || ((who || '【待定：传主姓名】') + '传'));
    L.push('');
    L.push('【传主与立传缘起】');
    L.push('　传主：' + (who || '【待定：姓名（字／号、别名）】') + '　身份：' + (kind || '【待定：传主身份／领域】'));
    L.push('　' + (key ? ('立意——' + key) : '【待定：为什么为这个人立传，其精神／贡献何在】'));
    if (src) L.push('　史料来源：' + src);
    L.push('');
    L.push('【一、基本要素】');
    L.push('　' + (basic || '【待定：生卒年月、籍贯、家世、学历与主要经历，简明交代】'));
    L.push('');
    L.push('【二、主要经历】');
    L.push('　【待定：按时间顺序写清人生阶段与职务／事业变迁，线索清晰、详略得当】');
    L.push('');
    L.push('【三、典型事例】');
    L.push('　' + (deeds ? ('围绕——' + deeds) : '【待定：选 2-3 件最能体现性格与成就的事，写具体言行细节】'));
    L.push('　【待定：以事写人，让人物自己说话、行动，避免履历表式罗列】');
    L.push('');
    L.push('【四、评价与影响】');
    L.push('　' + (evalx || '【待定：简要评述其地位、贡献与影响，寓褒贬于叙事，不空泛赞语】'));
    if (sign) L.push('', '——' + sign);
    var meta = ['叙述风格：' + (style || '平实'), '篇幅：' + (len || '完整')];
    L.push('', '（' + meta.join('；') + '）');
    return L;
  };

  /* ---------- 小传（简略生平，短小精悍） ---------- */
  BUILD.xz = function (g) {
    var title = g('f-c-title'), kind = g('f-c-sub'), style = g('f-c-style'), len = g('f-c-len'),
        who = g('f-c-role'), key = g('f-c-key'), sign = g('f-c-sign'),
        basic = g('f-c-x1'), deeds = g('f-c-x2');
    var L = [];
    L.push(title || ((who || '【待定：传主姓名】') + '小传'));
    L.push('');
    L.push('【简介】');
    L.push('　' + (who || '【待定：姓名】') + '，' + (kind || '【待定：身份】') + '。' + (basic || '【待定：生卒、籍贯、家世，一两句话带过】'));
    L.push('');
    L.push('【主要事迹】');
    L.push('　' + (deeds ? ('代表作／事迹——' + deeds) : '【待定：选几件代表性的事，集中写主要经历】'));
    L.push('　【待定：短小精悍，突出性格特点；不作大段评论】');
    L.push('');
    L.push('【简评】');
    L.push('　' + (key ? ('——' + key) : '【待定：一两句点明其地位或影响】'));
    if (sign) L.push('', '——' + sign);
    var meta = ['文风：' + (style || '简洁'), '篇幅：' + (len || '千字内')];
    L.push('', '（' + meta.join('；') + '）');
    return L;
  };

  /* ---------- 小记（片段记事／随笔小品，一事一景） ---------- */
  BUILD.xj = function (g) {
    var title = g('f-c-title'), kind = g('f-c-sub'), style = g('f-c-style'), len = g('f-c-len'),
        role = g('f-c-role'), key = g('f-c-key'), sign = g('f-c-sign'),
        when = g('f-c-x1'), scene = g('f-c-x2');
    var L = [];
    L.push(title || '【待定：小记标题】');
    L.push('');
    L.push('【缘起】');
    L.push('　' + (when ? ('时地——' + when) : '【待定：时间、地点、因何而起】') + (role ? ('；人物：' + role) : ''));
    L.push('');
    L.push('【片段与场景】');
    L.push('　' + (scene ? ('细节——' + scene) : '【待定：写一件事、一个场景，白描细节，不铺陈】'));
    L.push('　【待定：以小见大，淡笔写景叙事，留住画面感】');
    L.push('');
    L.push('【观感】');
    L.push('　' + (key ? ('——' + key) : '【待定：一两句随感，点到即止，留余味】'));
    if (sign) L.push('', '——' + sign);
    var meta = ['题材：' + (kind || '记事'), '笔调：' + (style || '清淡'), '篇幅：' + (len || '数百字')];
    L.push('', '（' + meta.join('；') + '）');
    return L;
  };

  /* ---------- 公文/应用文骨架 ---------- */
  BUILD.jueyi = function (g) {
    var title=g('f-c-title'), kind=g('f-c-sub'), style=g('f-c-style'), len=g('f-c-len'),
        aud=g('f-c-aud'), role=g('f-c-role'), key=g('f-c-key'), sign=g('f-c-sign'),
        x1=g('f-c-x1'), x2=g('f-c-x2'), x3=g('f-c-x3'), x4=g('f-c-x4');
    var L=[];
    L.push(title || '决议'); L.push('');
    if(aud) L.push(aud+'：');
    if(key) L.push('　'+key);
    L.push(''); L.push('【决议事项与依据】'); L.push('　'+(x1 || '【待定：决议事项与依据】'));
    L.push(''); L.push('【决议内容】'); L.push('　'+(x2 || '【待定：决议内容】'));
    L.push(''); L.push('【执行要求】'); L.push('　'+(x3 || '【待定：执行要求】'));
    L.push(''); L.push('　【待定：按上述结构与核心内容写实，条理清楚、语言规范】');
    if(sign) L.push('', '——'+sign+(role?'（'+role+'）':''));
    L.push('', '【待定：年 月 日】');
    var meta=['文种：'+(kind||'决议')]; if(style) meta.push('风格：'+style); if(len) meta.push('篇幅：'+len);
    L.push('', '（'+meta.join('；')+'）');
    return L;
  };

  BUILD.jueding = function (g) {
    var title=g('f-c-title'), kind=g('f-c-sub'), style=g('f-c-style'), len=g('f-c-len'),
        aud=g('f-c-aud'), role=g('f-c-role'), key=g('f-c-key'), sign=g('f-c-sign'),
        x1=g('f-c-x1'), x2=g('f-c-x2'), x3=g('f-c-x3'), x4=g('f-c-x4');
    var L=[];
    L.push(title || '决定'); L.push('');
    if(aud) L.push(aud+'：');
    if(key) L.push('　'+key);
    L.push(''); L.push('【决定的依据与背景】'); L.push('　'+(x1 || '【待定：决定的依据与背景】'));
    L.push(''); L.push('【决定事项】'); L.push('　'+(x2 || '【待定：决定事项】'));
    L.push(''); L.push('【执行要求】'); L.push('　'+(x3 || '【待定：执行要求】'));
    L.push(''); L.push('　【待定：按上述结构与核心内容写实，条理清楚、语言规范】');
    if(sign) L.push('', '——'+sign+(role?'（'+role+'）':''));
    L.push('', '【待定：年 月 日】');
    var meta=['文种：'+(kind||'决定')]; if(style) meta.push('风格：'+style); if(len) meta.push('篇幅：'+len);
    L.push('', '（'+meta.join('；')+'）');
    return L;
  };

  BUILD.mingling = function (g) {
    var title=g('f-c-title'), kind=g('f-c-sub'), style=g('f-c-style'), len=g('f-c-len'),
        aud=g('f-c-aud'), role=g('f-c-role'), key=g('f-c-key'), sign=g('f-c-sign'),
        x1=g('f-c-x1'), x2=g('f-c-x2'), x3=g('f-c-x3'), x4=g('f-c-x4');
    var L=[];
    L.push(title || '命令'); L.push('');
    if(aud) L.push(aud+'：');
    if(key) L.push('　'+key);
    L.push(''); L.push('【发布缘由】'); L.push('　'+(x1 || '【待定：发布缘由】'));
    L.push(''); L.push('【命令事项】'); L.push('　'+(x2 || '【待定：命令事项】'));
    L.push(''); L.push('【执行要求】'); L.push('　'+(x3 || '【待定：执行要求】'));
    L.push(''); L.push('　【待定：按上述结构与核心内容写实，条理清楚、语言规范】');
    if(sign) L.push('', '——'+sign+(role?'（'+role+'）':''));
    var meta=['文种：'+(kind||'命令')]; if(style) meta.push('风格：'+style); if(len) meta.push('篇幅：'+len);
    L.push('', '（'+meta.join('；')+'）');
    return L;
  };

  BUILD.gongbao = function (g) {
    var title=g('f-c-title'), kind=g('f-c-sub'), style=g('f-c-style'), len=g('f-c-len'),
        aud=g('f-c-aud'), role=g('f-c-role'), key=g('f-c-key'), sign=g('f-c-sign'),
        x1=g('f-c-x1'), x2=g('f-c-x2'), x3=g('f-c-x3'), x4=g('f-c-x4');
    var L=[];
    L.push(title || '公报'); L.push('');
    if(aud) L.push(aud+'：');
    if(key) L.push('　'+key);
    L.push(''); L.push('【公报事项概述】'); L.push('　'+(x1 || '【待定：公报事项概述】'));
    L.push(''); L.push('【主要内容】'); L.push('　'+(x2 || '【待定：主要内容】'));
    L.push(''); L.push('【发布说明】'); L.push('　'+(x3 || '【待定：发布说明】'));
    L.push(''); L.push('　【待定：按上述结构与核心内容写实，条理清楚、语言规范】');
    if(sign) L.push('', '——'+sign+(role?'（'+role+'）':''));
    L.push('', '【待定：年 月 日】');
    var meta=['文种：'+(kind||'公报')]; if(style) meta.push('风格：'+style); if(len) meta.push('篇幅：'+len);
    L.push('', '（'+meta.join('；')+'）');
    return L;
  };

  BUILD.gonggao = function (g) {
    var title=g('f-c-title'), kind=g('f-c-sub'), style=g('f-c-style'), len=g('f-c-len'),
        aud=g('f-c-aud'), role=g('f-c-role'), key=g('f-c-key'), sign=g('f-c-sign'),
        x1=g('f-c-x1'), x2=g('f-c-x2'), x3=g('f-c-x3'), x4=g('f-c-x4');
    var L=[];
    L.push(title || '公告'); L.push('');
    if(aud) L.push(aud+'：');
    if(key) L.push('　'+key);
    L.push(''); L.push('【公告事由】'); L.push('　'+(x1 || '【待定：公告事由】'));
    L.push(''); L.push('【公告事项】'); L.push('　'+(x2 || '【待定：公告事项】'));
    L.push(''); L.push('【发布说明】'); L.push('　'+(x3 || '【待定：发布说明】'));
    L.push(''); L.push('　【待定：按上述结构与核心内容写实，条理清楚、语言规范】');
    if(sign) L.push('', '——'+sign+(role?'（'+role+'）':''));
    L.push('', '【待定：年 月 日】');
    var meta=['文种：'+(kind||'公告')]; if(style) meta.push('风格：'+style); if(len) meta.push('篇幅：'+len);
    L.push('', '（'+meta.join('；')+'）');
    return L;
  };

  BUILD.tonggao = function (g) {
    var title=g('f-c-title'), kind=g('f-c-sub'), style=g('f-c-style'), len=g('f-c-len'),
        aud=g('f-c-aud'), role=g('f-c-role'), key=g('f-c-key'), sign=g('f-c-sign'),
        x1=g('f-c-x1'), x2=g('f-c-x2'), x3=g('f-c-x3'), x4=g('f-c-x4');
    var L=[];
    L.push(title || '通告'); L.push('');
    if(aud) L.push(aud+'：');
    if(key) L.push('　'+key);
    L.push(''); L.push('【通告事由】'); L.push('　'+(x1 || '【待定：通告事由】'));
    L.push(''); L.push('【通告事项】'); L.push('　'+(x2 || '【待定：通告事项】'));
    L.push(''); L.push('【执行要求】'); L.push('　'+(x3 || '【待定：执行要求】'));
    L.push(''); L.push('　【待定：按上述结构与核心内容写实，条理清楚、语言规范】');
    if(sign) L.push('', '——'+sign+(role?'（'+role+'）':''));
    L.push('', '【待定：年 月 日】');
    var meta=['文种：'+(kind||'通告')]; if(style) meta.push('风格：'+style); if(len) meta.push('篇幅：'+len);
    L.push('', '（'+meta.join('；')+'）');
    return L;
  };

  BUILD.yijian = function (g) {
    var title=g('f-c-title'), kind=g('f-c-sub'), style=g('f-c-style'), len=g('f-c-len'),
        aud=g('f-c-aud'), role=g('f-c-role'), key=g('f-c-key'), sign=g('f-c-sign'),
        x1=g('f-c-x1'), x2=g('f-c-x2'), x3=g('f-c-x3'), x4=g('f-c-x4');
    var L=[];
    L.push(title || '意见'); L.push('');
    if(aud) L.push(aud+'：');
    if(key) L.push('　'+key);
    L.push(''); L.push('【制发背景】'); L.push('　'+(x1 || '【待定：制发背景】'));
    L.push(''); L.push('【总体要求】'); L.push('　'+(x2 || '【待定：总体要求】'));
    L.push(''); L.push('【具体意见】'); L.push('　'+(x3 || '【待定：具体意见】'));
    L.push(''); L.push('【保障措施】'); L.push('　'+(x4 || '【待定：保障措施】'));
    L.push(''); L.push('　【待定：按上述结构与核心内容写实，条理清楚、语言规范】');
    if(sign) L.push('', '——'+sign+(role?'（'+role+'）':''));
    L.push('', '【待定：年 月 日】');
    var meta=['文种：'+(kind||'意见')]; if(style) meta.push('风格：'+style); if(len) meta.push('篇幅：'+len);
    L.push('', '（'+meta.join('；')+'）');
    return L;
  };

  BUILD.tongzhi = function (g) {
    var title=g('f-c-title'), kind=g('f-c-sub'), style=g('f-c-style'), len=g('f-c-len'),
        aud=g('f-c-aud'), role=g('f-c-role'), key=g('f-c-key'), sign=g('f-c-sign'),
        x1=g('f-c-x1'), x2=g('f-c-x2'), x3=g('f-c-x3'), x4=g('f-c-x4');
    var L=[];
    L.push(title || '通知'); L.push('');
    if(aud) L.push(aud+'：');
    if(key) L.push('　'+key);
    L.push(''); L.push('【通知事由】'); L.push('　'+(x1 || '【待定：通知事由】'));
    L.push(''); L.push('【通知事项】'); L.push('　'+(x2 || '【待定：通知事项】'));
    L.push(''); L.push('【执行要求】'); L.push('　'+(x3 || '【待定：执行要求】'));
    L.push(''); L.push('　【待定：按上述结构与核心内容写实，条理清楚、语言规范】');
    if(sign) L.push('', '——'+sign+(role?'（'+role+'）':''));
    L.push('', '【待定：年 月 日】');
    var meta=['文种：'+(kind||'通知')]; if(style) meta.push('风格：'+style); if(len) meta.push('篇幅：'+len);
    L.push('', '（'+meta.join('；')+'）');
    return L;
  };

  BUILD.tongbao = function (g) {
    var title=g('f-c-title'), kind=g('f-c-sub'), style=g('f-c-style'), len=g('f-c-len'),
        aud=g('f-c-aud'), role=g('f-c-role'), key=g('f-c-key'), sign=g('f-c-sign'),
        x1=g('f-c-x1'), x2=g('f-c-x2'), x3=g('f-c-x3'), x4=g('f-c-x4');
    var L=[];
    L.push(title || '通报'); L.push('');
    if(aud) L.push(aud+'：');
    if(key) L.push('　'+key);
    L.push(''); L.push('【通报事由】'); L.push('　'+(x1 || '【待定：通报事由】'));
    L.push(''); L.push('【通报内容】'); L.push('　'+(x2 || '【待定：通报内容】'));
    L.push(''); L.push('【表彰／处理决定】'); L.push('　'+(x3 || '【待定：表彰／处理决定】'));
    L.push(''); L.push('【工作要求】'); L.push('　'+(x4 || '【待定：工作要求】'));
    L.push(''); L.push('　【待定：按上述结构与核心内容写实，条理清楚、语言规范】');
    if(sign) L.push('', '——'+sign+(role?'（'+role+'）':''));
    L.push('', '【待定：年 月 日】');
    var meta=['文种：'+(kind||'通报')]; if(style) meta.push('风格：'+style); if(len) meta.push('篇幅：'+len);
    L.push('', '（'+meta.join('；')+'）');
    return L;
  };

  BUILD.baogao = function (g) {
    var title=g('f-c-title'), kind=g('f-c-sub'), style=g('f-c-style'), len=g('f-c-len'),
        aud=g('f-c-aud'), role=g('f-c-role'), key=g('f-c-key'), sign=g('f-c-sign'),
        x1=g('f-c-x1'), x2=g('f-c-x2'), x3=g('f-c-x3'), x4=g('f-c-x4');
    var L=[];
    L.push(title || '报告'); L.push('');
    if(aud) L.push(aud+'：');
    if(key) L.push('　'+key);
    L.push(''); L.push('【报告缘由】'); L.push('　'+(x1 || '【待定：报告缘由】'));
    L.push(''); L.push('【工作情况】'); L.push('　'+(x2 || '【待定：工作情况】'));
    L.push(''); L.push('【存在问题】'); L.push('　'+(x3 || '【待定：存在问题】'));
    L.push(''); L.push('【下一步安排】'); L.push('　'+(x4 || '【待定：下一步安排】'));
    L.push(''); L.push('　【待定：按上述结构与核心内容写实，条理清楚、语言规范】');
    if(sign) L.push('', '——'+sign+(role?'（'+role+'）':''));
    L.push('', '【待定：年 月 日】');
    var meta=['文种：'+(kind||'报告')]; if(style) meta.push('风格：'+style); if(len) meta.push('篇幅：'+len);
    L.push('', '（'+meta.join('；')+'）');
    return L;
  };

  BUILD.qingshi = function (g) {
    var title=g('f-c-title'), kind=g('f-c-sub'), style=g('f-c-style'), len=g('f-c-len'),
        aud=g('f-c-aud'), role=g('f-c-role'), key=g('f-c-key'), sign=g('f-c-sign'),
        x1=g('f-c-x1'), x2=g('f-c-x2'), x3=g('f-c-x3'), x4=g('f-c-x4');
    var L=[];
    L.push(title || '请示'); L.push('');
    if(aud) L.push(aud+'：');
    if(key) L.push('　'+key);
    L.push(''); L.push('【请示缘由】'); L.push('　'+(x1 || '【待定：请示缘由】'));
    L.push(''); L.push('【请示事项】'); L.push('　'+(x2 || '【待定：请示事项】'));
    L.push(''); L.push('【请示要求】'); L.push('　'+(x3 || '【待定：请示要求】'));
    L.push(''); L.push('　【待定：按上述结构与核心内容写实，条理清楚、语言规范】');
    if(sign) L.push('', '——'+sign+(role?'（'+role+'）':''));
    L.push('', '【待定：年 月 日】');
    var meta=['文种：'+(kind||'请示')]; if(style) meta.push('风格：'+style); if(len) meta.push('篇幅：'+len);
    L.push('', '（'+meta.join('；')+'）');
    return L;
  };

  BUILD.pifu = function (g) {
    var title=g('f-c-title'), kind=g('f-c-sub'), style=g('f-c-style'), len=g('f-c-len'),
        aud=g('f-c-aud'), role=g('f-c-role'), key=g('f-c-key'), sign=g('f-c-sign'),
        x1=g('f-c-x1'), x2=g('f-c-x2'), x3=g('f-c-x3'), x4=g('f-c-x4');
    var L=[];
    L.push(title || '批复'); L.push('');
    if(aud) L.push(aud+'：');
    if(key) L.push('　'+key);
    L.push(''); L.push('【批复依据】'); L.push('　'+(x1 || '【待定：批复依据】'));
    L.push(''); L.push('【批复意见】'); L.push('　'+(x2 || '【待定：批复意见】'));
    L.push(''); L.push('【执行要求】'); L.push('　'+(x3 || '【待定：执行要求】'));
    L.push(''); L.push('　【待定：按上述结构与核心内容写实，条理清楚、语言规范】');
    if(sign) L.push('', '——'+sign+(role?'（'+role+'）':''));
    L.push('', '【待定：年 月 日】');
    var meta=['文种：'+(kind||'批复')]; if(style) meta.push('风格：'+style); if(len) meta.push('篇幅：'+len);
    L.push('', '（'+meta.join('；')+'）');
    return L;
  };

  BUILD.yian = function (g) {
    var title=g('f-c-title'), kind=g('f-c-sub'), style=g('f-c-style'), len=g('f-c-len'),
        aud=g('f-c-aud'), role=g('f-c-role'), key=g('f-c-key'), sign=g('f-c-sign'),
        x1=g('f-c-x1'), x2=g('f-c-x2'), x3=g('f-c-x3'), x4=g('f-c-x4');
    var L=[];
    L.push(title || '议案'); L.push('');
    if(aud) L.push(aud+'：');
    if(key) L.push('　'+key);
    L.push(''); L.push('【议案事由】'); L.push('　'+(x1 || '【待定：议案事由】'));
    L.push(''); L.push('【议案内容】'); L.push('　'+(x2 || '【待定：议案内容】'));
    L.push(''); L.push('【审议建议】'); L.push('　'+(x3 || '【待定：审议建议】'));
    L.push(''); L.push('　【待定：按上述结构与核心内容写实，条理清楚、语言规范】');
    if(sign) L.push('', '——'+sign+(role?'（'+role+'）':''));
    L.push('', '【待定：年 月 日】');
    var meta=['文种：'+(kind||'议案')]; if(style) meta.push('风格：'+style); if(len) meta.push('篇幅：'+len);
    L.push('', '（'+meta.join('；')+'）');
    return L;
  };

  BUILD.han = function (g) {
    var title=g('f-c-title'), kind=g('f-c-sub'), style=g('f-c-style'), len=g('f-c-len'),
        aud=g('f-c-aud'), role=g('f-c-role'), key=g('f-c-key'), sign=g('f-c-sign'),
        x1=g('f-c-x1'), x2=g('f-c-x2'), x3=g('f-c-x3'), x4=g('f-c-x4');
    var L=[];
    L.push(title || '函'); L.push('');
    if(aud) L.push(aud+'：');
    if(key) L.push('　'+key);
    L.push(''); L.push('【发函缘由】'); L.push('　'+(x1 || '【待定：发函缘由】'));
    L.push(''); L.push('【函告事项】'); L.push('　'+(x2 || '【待定：函告事项】'));
    L.push(''); L.push('【回复要求】'); L.push('　'+(x3 || '【待定：回复要求】'));
    L.push(''); L.push('　【待定：按上述结构与核心内容写实，条理清楚、语言规范】');
    if(sign) L.push('', '——'+sign+(role?'（'+role+'）':''));
    L.push('', '【待定：年 月 日】');
    var meta=['文种：'+(kind||'函')]; if(style) meta.push('风格：'+style); if(len) meta.push('篇幅：'+len);
    L.push('', '（'+meta.join('；')+'）');
    return L;
  };

  BUILD.jiyao = function (g) {
    var title=g('f-c-title'), kind=g('f-c-sub'), style=g('f-c-style'), len=g('f-c-len'),
        aud=g('f-c-aud'), role=g('f-c-role'), key=g('f-c-key'), sign=g('f-c-sign'),
        x1=g('f-c-x1'), x2=g('f-c-x2'), x3=g('f-c-x3'), x4=g('f-c-x4');
    var L=[];
    L.push(title || '纪要'); L.push('');
    if(aud) L.push(aud+'：');
    if(key) L.push('　'+key);
    L.push(''); L.push('【会议概况】'); L.push('　'+(x1 || '【待定：会议概况】'));
    L.push(''); L.push('【会议主要内容】'); L.push('　'+(x2 || '【待定：会议主要内容】'));
    L.push(''); L.push('【议定事项】'); L.push('　'+(x3 || '【待定：议定事项】'));
    L.push(''); L.push('【落实要求】'); L.push('　'+(x4 || '【待定：落实要求】'));
    L.push(''); L.push('　【待定：按上述结构与核心内容写实，条理清楚、语言规范】');
    if(sign) L.push('', '——'+sign+(role?'（'+role+'）':''));
    L.push('', '【待定：年 月 日】');
    var meta=['文种：'+(kind||'纪要')]; if(style) meta.push('风格：'+style); if(len) meta.push('篇幅：'+len);
    L.push('', '（'+meta.join('；')+'）');
    return L;
  };

  BUILD.jihua = function (g) {
    var title=g('f-c-title'), kind=g('f-c-sub'), style=g('f-c-style'), len=g('f-c-len'),
        aud=g('f-c-aud'), role=g('f-c-role'), key=g('f-c-key'), sign=g('f-c-sign'),
        x1=g('f-c-x1'), x2=g('f-c-x2'), x3=g('f-c-x3'), x4=g('f-c-x4');
    var L=[];
    L.push(title || '计划'); L.push('');
    if(aud) L.push(aud+'：');
    if(key) L.push('　'+key);
    L.push(''); L.push('【计划背景与目标】'); L.push('　'+(x1 || '【待定：计划背景与目标】'));
    L.push(''); L.push('【主要任务】'); L.push('　'+(x2 || '【待定：主要任务】'));
    L.push(''); L.push('【时间安排】'); L.push('　'+(x3 || '【待定：时间安排】'));
    L.push(''); L.push('【保障措施】'); L.push('　'+(x4 || '【待定：保障措施】'));
    L.push(''); L.push('　【待定：按上述结构与核心内容写实，条理清楚、语言规范】');
    if(sign) L.push('', '——'+sign+(role?'（'+role+'）':''));
    var meta=['文种：'+(kind||'计划')]; if(style) meta.push('风格：'+style); if(len) meta.push('篇幅：'+len);
    L.push('', '（'+meta.join('；')+'）');
    return L;
  };

  BUILD.zongjie = function (g) {
    var title=g('f-c-title'), kind=g('f-c-sub'), style=g('f-c-style'), len=g('f-c-len'),
        aud=g('f-c-aud'), role=g('f-c-role'), key=g('f-c-key'), sign=g('f-c-sign'),
        x1=g('f-c-x1'), x2=g('f-c-x2'), x3=g('f-c-x3'), x4=g('f-c-x4');
    var L=[];
    L.push(title || '总结'); L.push('');
    if(aud) L.push(aud+'：');
    if(key) L.push('　'+key);
    L.push(''); L.push('【工作概况】'); L.push('　'+(x1 || '【待定：工作概况】'));
    L.push(''); L.push('【主要成绩与做法】'); L.push('　'+(x2 || '【待定：主要成绩与做法】'));
    L.push(''); L.push('【存在问题】'); L.push('　'+(x3 || '【待定：存在问题】'));
    L.push(''); L.push('【下一步计划】'); L.push('　'+(x4 || '【待定：下一步计划】'));
    L.push(''); L.push('　【待定：按上述结构与核心内容写实，条理清楚、语言规范】');
    if(sign) L.push('', '——'+sign+(role?'（'+role+'）':''));
    var meta=['文种：'+(kind||'总结')]; if(style) meta.push('风格：'+style); if(len) meta.push('篇幅：'+len);
    L.push('', '（'+meta.join('；')+'）');
    return L;
  };

  BUILD.jianbao = function (g) {
    var title=g('f-c-title'), kind=g('f-c-sub'), style=g('f-c-style'), len=g('f-c-len'),
        aud=g('f-c-aud'), role=g('f-c-role'), key=g('f-c-key'), sign=g('f-c-sign'),
        x1=g('f-c-x1'), x2=g('f-c-x2'), x3=g('f-c-x3'), x4=g('f-c-x4');
    var L=[];
    L.push(title || '简报'); L.push('');
    if(aud) L.push(aud+'：');
    if(key) L.push('　'+key);
    L.push(''); L.push('【简报导语】'); L.push('　'+(x1 || '【待定：简报导语】'));
    L.push(''); L.push('【主要情况】'); L.push('　'+(x2 || '【待定：主要情况】'));
    L.push(''); L.push('【典型经验／问题】'); L.push('　'+(x3 || '【待定：典型经验／问题】'));
    L.push(''); L.push('【下一步工作】'); L.push('　'+(x4 || '【待定：下一步工作】'));
    L.push(''); L.push('　【待定：按上述结构与核心内容写实，条理清楚、语言规范】');
    if(sign) L.push('', '——'+sign+(role?'（'+role+'）':''));
    var meta=['文种：'+(kind||'简报')]; if(style) meta.push('风格：'+style); if(len) meta.push('篇幅：'+len);
    L.push('', '（'+meta.join('；')+'）');
    return L;
  };

  BUILD.jianghua = function (g) {
    var title=g('f-c-title'), kind=g('f-c-sub'), style=g('f-c-style'), len=g('f-c-len'),
        aud=g('f-c-aud'), role=g('f-c-role'), key=g('f-c-key'), sign=g('f-c-sign'),
        x1=g('f-c-x1'), x2=g('f-c-x2'), x3=g('f-c-x3'), x4=g('f-c-x4');
    var L=[];
    L.push(title || '讲话稿'); L.push('');
    if(aud) L.push(aud+'：');
    if(key) L.push('　'+key);
    L.push(''); L.push('【开场称谓】'); L.push('　'+(x1 || '【待定：开场称谓】'));
    L.push(''); L.push('【讲话背景】'); L.push('　'+(x2 || '【待定：讲话背景】'));
    L.push(''); L.push('【主要内容】'); L.push('　'+(x3 || '【待定：主要内容】'));
    L.push(''); L.push('【结束号召】'); L.push('　'+(x4 || '【待定：结束号召】'));
    L.push(''); L.push('　【待定：按上述结构与核心内容写实，条理清楚、语言规范】');
    if(sign) L.push('', '——'+sign+(role?'（'+role+'）':''));
    var meta=['文种：'+(kind||'讲话稿')]; if(style) meta.push('风格：'+style); if(len) meta.push('篇幅：'+len);
    L.push('', '（'+meta.join('；')+'）');
    return L;
  };

  BUILD.fangan = function (g) {
    var title=g('f-c-title'), kind=g('f-c-sub'), style=g('f-c-style'), len=g('f-c-len'),
        aud=g('f-c-aud'), role=g('f-c-role'), key=g('f-c-key'), sign=g('f-c-sign'),
        x1=g('f-c-x1'), x2=g('f-c-x2'), x3=g('f-c-x3'), x4=g('f-c-x4');
    var L=[];
    L.push(title || '方案'); L.push('');
    if(aud) L.push(aud+'：');
    if(key) L.push('　'+key);
    L.push(''); L.push('【方案背景与目标】'); L.push('　'+(x1 || '【待定：方案背景与目标】'));
    L.push(''); L.push('【工作内容与步骤】'); L.push('　'+(x2 || '【待定：工作内容与步骤】'));
    L.push(''); L.push('【责任分工】'); L.push('　'+(x3 || '【待定：责任分工】'));
    L.push(''); L.push('【保障措施】'); L.push('　'+(x4 || '【待定：保障措施】'));
    L.push(''); L.push('　【待定：按上述结构与核心内容写实，条理清楚、语言规范】');
    if(sign) L.push('', '——'+sign+(role?'（'+role+'）':''));
    var meta=['文种：'+(kind||'方案')]; if(style) meta.push('风格：'+style); if(len) meta.push('篇幅：'+len);
    L.push('', '（'+meta.join('；')+'）');
    return L;
  };

  BUILD.diaocha = function (g) {
    var title=g('f-c-title'), kind=g('f-c-sub'), style=g('f-c-style'), len=g('f-c-len'),
        aud=g('f-c-aud'), role=g('f-c-role'), key=g('f-c-key'), sign=g('f-c-sign'),
        x1=g('f-c-x1'), x2=g('f-c-x2'), x3=g('f-c-x3'), x4=g('f-c-x4');
    var L=[];
    L.push(title || '调查报告'); L.push('');
    if(aud) L.push(aud+'：');
    if(key) L.push('　'+key);
    L.push(''); L.push('【调查概况】'); L.push('　'+(x1 || '【待定：调查概况】'));
    L.push(''); L.push('【调查发现】'); L.push('　'+(x2 || '【待定：调查发现】'));
    L.push(''); L.push('【原因分析】'); L.push('　'+(x3 || '【待定：原因分析】'));
    L.push(''); L.push('【对策建议】'); L.push('　'+(x4 || '【待定：对策建议】'));
    L.push(''); L.push('　【待定：按上述结构与核心内容写实，条理清楚、语言规范】');
    if(sign) L.push('', '——'+sign+(role?'（'+role+'）':''));
    var meta=['文种：'+(kind||'调查报告')]; if(style) meta.push('风格：'+style); if(len) meta.push('篇幅：'+len);
    L.push('', '（'+meta.join('；')+'）');
    return L;
  };

  BUILD.shuzhi = function (g) {
    var title=g('f-c-title'), kind=g('f-c-sub'), style=g('f-c-style'), len=g('f-c-len'),
        aud=g('f-c-aud'), role=g('f-c-role'), key=g('f-c-key'), sign=g('f-c-sign'),
        x1=g('f-c-x1'), x2=g('f-c-x2'), x3=g('f-c-x3'), x4=g('f-c-x4');
    var L=[];
    L.push(title || '述职报告'); L.push('');
    if(aud) L.push(aud+'：');
    if(key) L.push('　'+key);
    L.push(''); L.push('【述职概况】'); L.push('　'+(x1 || '【待定：述职概况】'));
    L.push(''); L.push('【履职情况】'); L.push('　'+(x2 || '【待定：履职情况】'));
    L.push(''); L.push('【存在不足】'); L.push('　'+(x3 || '【待定：存在不足】'));
    L.push(''); L.push('【改进方向】'); L.push('　'+(x4 || '【待定：改进方向】'));
    L.push(''); L.push('　【待定：按上述结构与核心内容写实，条理清楚、语言规范】');
    if(sign) L.push('', '——'+sign+(role?'（'+role+'）':''));
    var meta=['文种：'+(kind||'述职报告')]; if(style) meta.push('风格：'+style); if(len) meta.push('篇幅：'+len);
    L.push('', '（'+meta.join('；')+'）');
    return L;
  };

  BUILD.huiyijilu = function (g) {
    var title=g('f-c-title'), kind=g('f-c-sub'), style=g('f-c-style'), len=g('f-c-len'),
        aud=g('f-c-aud'), role=g('f-c-role'), key=g('f-c-key'), sign=g('f-c-sign'),
        x1=g('f-c-x1'), x2=g('f-c-x2'), x3=g('f-c-x3'), x4=g('f-c-x4');
    var L=[];
    L.push(title || '会议记录'); L.push('');
    if(aud) L.push(aud+'：');
    if(key) L.push('　'+key);
    L.push(''); L.push('【会议基本信息】'); L.push('　'+(x1 || '【待定：会议基本信息】'));
    L.push(''); L.push('【会议议程】'); L.push('　'+(x2 || '【待定：会议议程】'));
    L.push(''); L.push('【讨论发言】'); L.push('　'+(x3 || '【待定：讨论发言】'));
    L.push(''); L.push('【会议结论】'); L.push('　'+(x4 || '【待定：会议结论】'));
    L.push(''); L.push('　【待定：按上述结构与核心内容写实，条理清楚、语言规范】');
    if(sign) L.push('', '——'+sign+(role?'（'+role+'）':''));
    var meta=['文种：'+(kind||'会议记录')]; if(style) meta.push('风格：'+style); if(len) meta.push('篇幅：'+len);
    L.push('', '（'+meta.join('；')+'）');
    return L;
  };

  BUILD.dashiji = function (g) {
    var title=g('f-c-title'), kind=g('f-c-sub'), style=g('f-c-style'), len=g('f-c-len'),
        aud=g('f-c-aud'), role=g('f-c-role'), key=g('f-c-key'), sign=g('f-c-sign'),
        x1=g('f-c-x1'), x2=g('f-c-x2'), x3=g('f-c-x3'), x4=g('f-c-x4');
    var L=[];
    L.push(title || '大事记'); L.push('');
    if(aud) L.push(aud+'：');
    if(key) L.push('　'+key);
    L.push(''); L.push('【时间范围】'); L.push('　'+(x1 || '【待定：时间范围】'));
    L.push(''); L.push('【大事条目】'); L.push('　'+(x2 || '【待定：大事条目】'));
    L.push(''); L.push('【说明】'); L.push('　'+(x3 || '【待定：说明】'));
    L.push(''); L.push('　【待定：按上述结构与核心内容写实，条理清楚、语言规范】');
    if(sign) L.push('', '——'+sign+(role?'（'+role+'）':''));
    var meta=['文种：'+(kind||'大事记')]; if(style) meta.push('风格：'+style); if(len) meta.push('篇幅：'+len);
    L.push('', '（'+meta.join('；')+'）');
    return L;
  };

  BUILD.gongkaixin = function (g) {
    var title=g('f-c-title'), kind=g('f-c-sub'), style=g('f-c-style'), len=g('f-c-len'),
        aud=g('f-c-aud'), role=g('f-c-role'), key=g('f-c-key'), sign=g('f-c-sign'),
        x1=g('f-c-x1'), x2=g('f-c-x2'), x3=g('f-c-x3'), x4=g('f-c-x4');
    var L=[];
    L.push(title || '公开信'); L.push('');
    if(aud) L.push(aud+'：');
    if(key) L.push('　'+key);
    L.push(''); L.push('【称谓与缘起】'); L.push('　'+(x1 || '【待定：称谓与缘起】'));
    L.push(''); L.push('【主要内容】'); L.push('　'+(x2 || '【待定：主要内容】'));
    L.push(''); L.push('【倡议／说明】'); L.push('　'+(x3 || '【待定：倡议／说明】'));
    L.push(''); L.push('【结语】'); L.push('　'+(x4 || '【待定：结语】'));
    L.push(''); L.push('　【待定：按上述结构与核心内容写实，条理清楚、语言规范】');
    if(sign) L.push('', '——'+sign+(role?'（'+role+'）':''));
    var meta=['文种：'+(kind||'公开信')]; if(style) meta.push('风格：'+style); if(len) meta.push('篇幅：'+len);
    L.push('', '（'+meta.join('；')+'）');
    return L;
  };

  BUILD.weiwenxin = function (g) {
    var title=g('f-c-title'), kind=g('f-c-sub'), style=g('f-c-style'), len=g('f-c-len'),
        aud=g('f-c-aud'), role=g('f-c-role'), key=g('f-c-key'), sign=g('f-c-sign'),
        x1=g('f-c-x1'), x2=g('f-c-x2'), x3=g('f-c-x3'), x4=g('f-c-x4');
    var L=[];
    L.push(title || '慰问信'); L.push('');
    if(aud) L.push(aud+'：');
    if(key) L.push('　'+key);
    L.push(''); L.push('【称谓与慰问缘由】'); L.push('　'+(x1 || '【待定：称谓与慰问缘由】'));
    L.push(''); L.push('【慰问内容】'); L.push('　'+(x2 || '【待定：慰问内容】'));
    L.push(''); L.push('【祝愿结语】'); L.push('　'+(x3 || '【待定：祝愿结语】'));
    L.push(''); L.push('　【待定：按上述结构与核心内容写实，条理清楚、语言规范】');
    if(sign) L.push('', '——'+sign+(role?'（'+role+'）':''));
    var meta=['文种：'+(kind||'慰问信')]; if(style) meta.push('风格：'+style); if(len) meta.push('篇幅：'+len);
    L.push('', '（'+meta.join('；')+'）');
    return L;
  };

  BUILD.ganxiexin = function (g) {
    var title=g('f-c-title'), kind=g('f-c-sub'), style=g('f-c-style'), len=g('f-c-len'),
        aud=g('f-c-aud'), role=g('f-c-role'), key=g('f-c-key'), sign=g('f-c-sign'),
        x1=g('f-c-x1'), x2=g('f-c-x2'), x3=g('f-c-x3'), x4=g('f-c-x4');
    var L=[];
    L.push(title || '感谢信'); L.push('');
    if(aud) L.push(aud+'：');
    if(key) L.push('　'+key);
    L.push(''); L.push('【称谓与事由】'); L.push('　'+(x1 || '【待定：称谓与事由】'));
    L.push(''); L.push('【感谢内容】'); L.push('　'+(x2 || '【待定：感谢内容】'));
    L.push(''); L.push('【表态结语】'); L.push('　'+(x3 || '【待定：表态结语】'));
    L.push(''); L.push('　【待定：按上述结构与核心内容写实，条理清楚、语言规范】');
    if(sign) L.push('', '——'+sign+(role?'（'+role+'）':''));
    var meta=['文种：'+(kind||'感谢信')]; if(style) meta.push('风格：'+style); if(len) meta.push('篇幅：'+len);
    L.push('', '（'+meta.join('；')+'）');
    return L;
  };

  BUILD.hexin = function (g) {
    var title=g('f-c-title'), kind=g('f-c-sub'), style=g('f-c-style'), len=g('f-c-len'),
        aud=g('f-c-aud'), role=g('f-c-role'), key=g('f-c-key'), sign=g('f-c-sign'),
        x1=g('f-c-x1'), x2=g('f-c-x2'), x3=g('f-c-x3'), x4=g('f-c-x4');
    var L=[];
    L.push(title || '贺信'); L.push('');
    if(aud) L.push(aud+'：');
    if(key) L.push('　'+key);
    L.push(''); L.push('【称谓与祝贺事由】'); L.push('　'+(x1 || '【待定：称谓与祝贺事由】'));
    L.push(''); L.push('【祝贺内容】'); L.push('　'+(x2 || '【待定：祝贺内容】'));
    L.push(''); L.push('【祝愿结语】'); L.push('　'+(x3 || '【待定：祝愿结语】'));
    L.push(''); L.push('　【待定：按上述结构与核心内容写实，条理清楚、语言规范】');
    if(sign) L.push('', '——'+sign+(role?'（'+role+'）':''));
    var meta=['文种：'+(kind||'贺信')]; if(style) meta.push('风格：'+style); if(len) meta.push('篇幅：'+len);
    L.push('', '（'+meta.join('；')+'）');
    return L;
  };

  BUILD.fugao = function (g) {
    var title=g('f-c-title'), kind=g('f-c-sub'), style=g('f-c-style'), len=g('f-c-len'),
        aud=g('f-c-aud'), role=g('f-c-role'), key=g('f-c-key'), sign=g('f-c-sign'),
        x1=g('f-c-x1'), x2=g('f-c-x2'), x3=g('f-c-x3'), x4=g('f-c-x4');
    var L=[];
    L.push(title || '讣告'); L.push('');
    if(aud) L.push(aud+'：');
    if(key) L.push('　'+key);
    L.push(''); L.push('【讣告事由】'); L.push('　'+(x1 || '【待定：讣告事由】'));
    L.push(''); L.push('【生平简介】'); L.push('　'+(x2 || '【待定：生平简介】'));
    L.push(''); L.push('【治丧安排】'); L.push('　'+(x3 || '【待定：治丧安排】'));
    L.push(''); L.push('　【待定：按上述结构与核心内容写实，条理清楚、语言规范】');
    if(sign) L.push('', '——'+sign+(role?'（'+role+'）':''));
    var meta=['文种：'+(kind||'讣告')]; if(style) meta.push('风格：'+style); if(len) meta.push('篇幅：'+len);
    L.push('', '（'+meta.join('；')+'）');
    return L;
  };

  BUILD.daoci = function (g) {
    var title=g('f-c-title'), kind=g('f-c-sub'), style=g('f-c-style'), len=g('f-c-len'),
        aud=g('f-c-aud'), role=g('f-c-role'), key=g('f-c-key'), sign=g('f-c-sign'),
        x1=g('f-c-x1'), x2=g('f-c-x2'), x3=g('f-c-x3'), x4=g('f-c-x4');
    var L=[];
    L.push(title || '悼词'); L.push('');
    if(aud) L.push(aud+'：');
    if(key) L.push('　'+key);
    L.push(''); L.push('【悼念缘由】'); L.push('　'+(x1 || '【待定：悼念缘由】'));
    L.push(''); L.push('【生平回顾】'); L.push('　'+(x2 || '【待定：生平回顾】'));
    L.push(''); L.push('【评价与缅怀】'); L.push('　'+(x3 || '【待定：评价与缅怀】'));
    L.push(''); L.push('　【待定：按上述结构与核心内容写实，条理清楚、语言规范】');
    if(sign) L.push('', '——'+sign+(role?'（'+role+'）':''));
    var meta=['文种：'+(kind||'悼词')]; if(style) meta.push('风格：'+style); if(len) meta.push('篇幅：'+len);
    L.push('', '（'+meta.join('；')+'）');
    return L;
  };

  BUILD.yindian = function (g) {
    var title=g('f-c-title'), kind=g('f-c-sub'), style=g('f-c-style'), len=g('f-c-len'),
        aud=g('f-c-aud'), role=g('f-c-role'), key=g('f-c-key'), sign=g('f-c-sign'),
        x1=g('f-c-x1'), x2=g('f-c-x2'), x3=g('f-c-x3'), x4=g('f-c-x4');
    var L=[];
    L.push(title || '唁电'); L.push('');
    if(aud) L.push(aud+'：');
    if(key) L.push('　'+key);
    L.push(''); L.push('【唁电缘由】'); L.push('　'+(x1 || '【待定：唁电缘由】'));
    L.push(''); L.push('【慰问内容】'); L.push('　'+(x2 || '【待定：慰问内容】'));
    L.push(''); L.push('【结语】'); L.push('　'+(x3 || '【待定：结语】'));
    L.push(''); L.push('　【待定：按上述结构与核心内容写实，条理清楚、语言规范】');
    if(sign) L.push('', '——'+sign+(role?'（'+role+'）':''));
    var meta=['文种：'+(kind||'唁电')]; if(style) meta.push('风格：'+style); if(len) meta.push('篇幅：'+len);
    L.push('', '（'+meta.join('；')+'）');
    return L;
  };

  BUILD.qishi = function (g) {
    var title=g('f-c-title'), kind=g('f-c-sub'), style=g('f-c-style'), len=g('f-c-len'),
        aud=g('f-c-aud'), role=g('f-c-role'), key=g('f-c-key'), sign=g('f-c-sign'),
        x1=g('f-c-x1'), x2=g('f-c-x2'), x3=g('f-c-x3'), x4=g('f-c-x4');
    var L=[];
    L.push(title || '启事'); L.push('');
    if(aud) L.push(aud+'：');
    if(key) L.push('　'+key);
    L.push(''); L.push('【启事事由】'); L.push('　'+(x1 || '【待定：启事事由】'));
    L.push(''); L.push('【启事内容】'); L.push('　'+(x2 || '【待定：启事内容】'));
    L.push(''); L.push('【联系方式】'); L.push('　'+(x3 || '【待定：联系方式】'));
    L.push(''); L.push('　【待定：按上述结构与核心内容写实，条理清楚、语言规范】');
    if(sign) L.push('', '——'+sign+(role?'（'+role+'）':''));
    var meta=['文种：'+(kind||'启事')]; if(style) meta.push('风格：'+style); if(len) meta.push('篇幅：'+len);
    L.push('', '（'+meta.join('；')+'）');
    return L;
  };

  BUILD.shengming = function (g) {
    var title=g('f-c-title'), kind=g('f-c-sub'), style=g('f-c-style'), len=g('f-c-len'),
        aud=g('f-c-aud'), role=g('f-c-role'), key=g('f-c-key'), sign=g('f-c-sign'),
        x1=g('f-c-x1'), x2=g('f-c-x2'), x3=g('f-c-x3'), x4=g('f-c-x4');
    var L=[];
    L.push(title || '声明'); L.push('');
    if(aud) L.push(aud+'：');
    if(key) L.push('　'+key);
    L.push(''); L.push('【声明缘由】'); L.push('　'+(x1 || '【待定：声明缘由】'));
    L.push(''); L.push('【声明内容】'); L.push('　'+(x2 || '【待定：声明内容】'));
    L.push(''); L.push('【法律责任】'); L.push('　'+(x3 || '【待定：法律责任】'));
    L.push(''); L.push('　【待定：按上述结构与核心内容写实，条理清楚、语言规范】');
    if(sign) L.push('', '——'+sign+(role?'（'+role+'）':''));
    var meta=['文种：'+(kind||'声明')]; if(style) meta.push('风格：'+style); if(len) meta.push('篇幅：'+len);
    L.push('', '（'+meta.join('；')+'）');
    return L;
  };

  BUILD.jieshaoxin = function (g) {
    var title=g('f-c-title'), kind=g('f-c-sub'), style=g('f-c-style'), len=g('f-c-len'),
        aud=g('f-c-aud'), role=g('f-c-role'), key=g('f-c-key'), sign=g('f-c-sign'),
        x1=g('f-c-x1'), x2=g('f-c-x2'), x3=g('f-c-x3'), x4=g('f-c-x4');
    var L=[];
    L.push(title || '介绍信'); L.push('');
    if(aud) L.push(aud+'：');
    if(key) L.push('　'+key);
    L.push(''); L.push('【致送单位】'); L.push('　'+(x1 || '【待定：致送单位】'));
    L.push(''); L.push('【介绍事项】'); L.push('　'+(x2 || '【待定：介绍事项】'));
    L.push(''); L.push('【持信人信息】'); L.push('　'+(x3 || '【待定：持信人信息】'));
    L.push(''); L.push('【有效期限】'); L.push('　'+(x4 || '【待定：有效期限】'));
    L.push(''); L.push('　【待定：按上述结构与核心内容写实，条理清楚、语言规范】');
    if(sign) L.push('', '——'+sign+(role?'（'+role+'）':''));
    var meta=['文种：'+(kind||'介绍信')]; if(style) meta.push('风格：'+style); if(len) meta.push('篇幅：'+len);
    L.push('', '（'+meta.join('；')+'）');
    return L;
  };

  BUILD.zhengmingxin = function (g) {
    var title=g('f-c-title'), kind=g('f-c-sub'), style=g('f-c-style'), len=g('f-c-len'),
        aud=g('f-c-aud'), role=g('f-c-role'), key=g('f-c-key'), sign=g('f-c-sign'),
        x1=g('f-c-x1'), x2=g('f-c-x2'), x3=g('f-c-x3'), x4=g('f-c-x4');
    var L=[];
    L.push(title || '证明信'); L.push('');
    if(aud) L.push(aud+'：');
    if(key) L.push('　'+key);
    L.push(''); L.push('【证明事由】'); L.push('　'+(x1 || '【待定：证明事由】'));
    L.push(''); L.push('【证明内容】'); L.push('　'+(x2 || '【待定：证明内容】'));
    L.push(''); L.push('【证明单位与日期】'); L.push('　'+(x3 || '【待定：证明单位与日期】'));
    L.push(''); L.push('　【待定：按上述结构与核心内容写实，条理清楚、语言规范】');
    if(sign) L.push('', '——'+sign+(role?'（'+role+'）':''));
    var meta=['文种：'+(kind||'证明信')]; if(style) meta.push('风格：'+style); if(len) meta.push('篇幅：'+len);
    L.push('', '（'+meta.join('；')+'）');
    return L;
  };

  BUILD.pinshu = function (g) {
    var title=g('f-c-title'), kind=g('f-c-sub'), style=g('f-c-style'), len=g('f-c-len'),
        aud=g('f-c-aud'), role=g('f-c-role'), key=g('f-c-key'), sign=g('f-c-sign'),
        x1=g('f-c-x1'), x2=g('f-c-x2'), x3=g('f-c-x3'), x4=g('f-c-x4');
    var L=[];
    L.push(title || '聘书'); L.push('');
    if(aud) L.push(aud+'：');
    if(key) L.push('　'+key);
    L.push(''); L.push('【聘请缘由】'); L.push('　'+(x1 || '【待定：聘请缘由】'));
    L.push(''); L.push('【聘请事项】'); L.push('　'+(x2 || '【待定：聘请事项】'));
    L.push(''); L.push('【聘请期限】'); L.push('　'+(x3 || '【待定：聘请期限】'));
    L.push(''); L.push('【落款】'); L.push('　'+(x4 || '【待定：落款】'));
    L.push(''); L.push('　【待定：按上述结构与核心内容写实，条理清楚、语言规范】');
    if(sign) L.push('', '——'+sign+(role?'（'+role+'）':''));
    var meta=['文种：'+(kind||'聘书')]; if(style) meta.push('风格：'+style); if(len) meta.push('篇幅：'+len);
    L.push('', '（'+meta.join('；')+'）');
    return L;
  };

  BUILD.qingjian = function (g) {
    var title=g('f-c-title'), kind=g('f-c-sub'), style=g('f-c-style'), len=g('f-c-len'),
        aud=g('f-c-aud'), role=g('f-c-role'), key=g('f-c-key'), sign=g('f-c-sign'),
        x1=g('f-c-x1'), x2=g('f-c-x2'), x3=g('f-c-x3'), x4=g('f-c-x4');
    var L=[];
    L.push(title || '请柬'); L.push('');
    if(aud) L.push(aud+'：');
    if(key) L.push('　'+key);
    L.push(''); L.push('【邀请事由】'); L.push('　'+(x1 || '【待定：邀请事由】'));
    L.push(''); L.push('【活动信息】'); L.push('　'+(x2 || '【待定：活动信息】'));
    L.push(''); L.push('【邀请语】'); L.push('　'+(x3 || '【待定：邀请语】'));
    L.push(''); L.push('　【待定：按上述结构与核心内容写实，条理清楚、语言规范】');
    if(sign) L.push('', '——'+sign+(role?'（'+role+'）':''));
    var meta=['文种：'+(kind||'请柬')]; if(style) meta.push('风格：'+style); if(len) meta.push('篇幅：'+len);
    L.push('', '（'+meta.join('；')+'）');
    return L;
  };

  BUILD.tiaoju = function (g) {
    var title=g('f-c-title'), kind=g('f-c-sub'), style=g('f-c-style'), len=g('f-c-len'),
        aud=g('f-c-aud'), role=g('f-c-role'), key=g('f-c-key'), sign=g('f-c-sign'),
        x1=g('f-c-x1'), x2=g('f-c-x2'), x3=g('f-c-x3'), x4=g('f-c-x4');
    var L=[];
    L.push(title || '条据'); L.push('');
    if(aud) L.push(aud+'：');
    if(key) L.push('　'+key);
    L.push(''); L.push('【条据事由】'); L.push('　'+(x1 || '【待定：条据事由】'));
    L.push(''); L.push('【条据内容】'); L.push('　'+(x2 || '【待定：条据内容】'));
    L.push(''); L.push('【署名日期】'); L.push('　'+(x3 || '【待定：署名日期】'));
    L.push(''); L.push('　【待定：按上述结构与核心内容写实，条理清楚、语言规范】');
    if(sign) L.push('', '——'+sign+(role?'（'+role+'）':''));
    var meta=['文种：'+(kind||'条据')]; if(style) meta.push('风格：'+style); if(len) meta.push('篇幅：'+len);
    L.push('', '（'+meta.join('；')+'）');
    return L;
  };

  BUILD.shouju = function (g) {
    var title=g('f-c-title'), kind=g('f-c-sub'), style=g('f-c-style'), len=g('f-c-len'),
        aud=g('f-c-aud'), role=g('f-c-role'), key=g('f-c-key'), sign=g('f-c-sign'),
        x1=g('f-c-x1'), x2=g('f-c-x2'), x3=g('f-c-x3'), x4=g('f-c-x4');
    var L=[];
    L.push(title || '收据'); L.push('');
    if(aud) L.push(aud+'：');
    if(key) L.push('　'+key);
    L.push(''); L.push('【收款事由】'); L.push('　'+(x1 || '【待定：收款事由】'));
    L.push(''); L.push('【收款金额】'); L.push('　'+(x2 || '【待定：收款金额】'));
    L.push(''); L.push('【落款】'); L.push('　'+(x3 || '【待定：落款】'));
    L.push(''); L.push('　【待定：按上述结构与核心内容写实，条理清楚、语言规范】');
    if(sign) L.push('', '——'+sign+(role?'（'+role+'）':''));
    var meta=['文种：'+(kind||'收据')]; if(style) meta.push('风格：'+style); if(len) meta.push('篇幅：'+len);
    L.push('', '（'+meta.join('；')+'）');
    return L;
  };

  BUILD.qingjia = function (g) {
    var title=g('f-c-title'), kind=g('f-c-sub'), style=g('f-c-style'), len=g('f-c-len'),
        aud=g('f-c-aud'), role=g('f-c-role'), key=g('f-c-key'), sign=g('f-c-sign'),
        x1=g('f-c-x1'), x2=g('f-c-x2'), x3=g('f-c-x3'), x4=g('f-c-x4');
    var L=[];
    L.push(title || '请假条'); L.push('');
    if(aud) L.push(aud+'：');
    if(key) L.push('　'+key);
    L.push(''); L.push('【请假事由】'); L.push('　'+(x1 || '【待定：请假事由】'));
    L.push(''); L.push('【请假时间】'); L.push('　'+(x2 || '【待定：请假时间】'));
    L.push(''); L.push('【审批落款】'); L.push('　'+(x3 || '【待定：审批落款】'));
    L.push(''); L.push('　【待定：按上述结构与核心内容写实，条理清楚、语言规范】');
    if(sign) L.push('', '——'+sign+(role?'（'+role+'）':''));
    var meta=['文种：'+(kind||'请假条')]; if(style) meta.push('风格：'+style); if(len) meta.push('篇幅：'+len);
    L.push('', '（'+meta.join('；')+'）');
    return L;
  };

  BUILD.haibao = function (g) {
    var title=g('f-c-title'), kind=g('f-c-sub'), style=g('f-c-style'), len=g('f-c-len'),
        aud=g('f-c-aud'), role=g('f-c-role'), key=g('f-c-key'), sign=g('f-c-sign'),
        x1=g('f-c-x1'), x2=g('f-c-x2'), x3=g('f-c-x3'), x4=g('f-c-x4');
    var L=[];
    L.push(title || '海报'); L.push('');
    if(aud) L.push(aud+'：');
    if(key) L.push('　'+key);
    L.push(''); L.push('【活动主题】'); L.push('　'+(x1 || '【待定：活动主题】'));
    L.push(''); L.push('【活动信息】'); L.push('　'+(x2 || '【待定：活动信息】'));
    L.push(''); L.push('【宣传语】'); L.push('　'+(x3 || '【待定：宣传语】'));
    L.push(''); L.push('　【待定：按上述结构与核心内容写实，条理清楚、语言规范】');
    if(sign) L.push('', '——'+sign+(role?'（'+role+'）':''));
    var meta=['文种：'+(kind||'海报')]; if(style) meta.push('风格：'+style); if(len) meta.push('篇幅：'+len);
    L.push('', '（'+meta.join('；')+'）');
    return L;
  };

  BUILD.biaoyu = function (g) {
    var title=g('f-c-title'), kind=g('f-c-sub'), style=g('f-c-style'), len=g('f-c-len'),
        aud=g('f-c-aud'), role=g('f-c-role'), key=g('f-c-key'), sign=g('f-c-sign'),
        x1=g('f-c-x1'), x2=g('f-c-x2'), x3=g('f-c-x3'), x4=g('f-c-x4');
    var L=[];
    L.push(title || '标语'); L.push('');
    if(aud) L.push(aud+'：');
    if(key) L.push('　'+key);
    L.push(''); L.push('【标语主题】'); L.push('　'+(x1 || '【待定：标语主题】'));
    L.push(''); L.push('【备选标语】'); L.push('　'+(x2 || '【待定：备选标语】'));
    L.push(''); L.push('【说明】'); L.push('　'+(x3 || '【待定：说明】'));
    L.push(''); L.push('　【待定：按上述结构与核心内容写实，条理清楚、语言规范】');
    if(sign) L.push('', '——'+sign+(role?'（'+role+'）':''));
    var meta=['文种：'+(kind||'标语')]; if(style) meta.push('风格：'+style); if(len) meta.push('篇幅：'+len);
    L.push('', '（'+meta.join('；')+'）');
    return L;
  };

  BUILD.xuzhi = function (g) {
    var title=g('f-c-title'), kind=g('f-c-sub'), style=g('f-c-style'), len=g('f-c-len'),
        aud=g('f-c-aud'), role=g('f-c-role'), key=g('f-c-key'), sign=g('f-c-sign'),
        x1=g('f-c-x1'), x2=g('f-c-x2'), x3=g('f-c-x3'), x4=g('f-c-x4');
    var L=[];
    L.push(title || '须知'); L.push('');
    if(aud) L.push(aud+'：');
    if(key) L.push('　'+key);
    L.push(''); L.push('【须知事由】'); L.push('　'+(x1 || '【待定：须知事由】'));
    L.push(''); L.push('【须知事项】'); L.push('　'+(x2 || '【待定：须知事项】'));
    L.push(''); L.push('【注意事项】'); L.push('　'+(x3 || '【待定：注意事项】'));
    L.push(''); L.push('　【待定：按上述结构与核心内容写实，条理清楚、语言规范】');
    if(sign) L.push('', '——'+sign+(role?'（'+role+'）':''));
    var meta=['文种：'+(kind||'须知')]; if(style) meta.push('风格：'+style); if(len) meta.push('篇幅：'+len);
    L.push('', '（'+meta.join('；')+'）');
    return L;
  };

  BUILD.zhangcheng = function (g) {
    var title=g('f-c-title'), kind=g('f-c-sub'), style=g('f-c-style'), len=g('f-c-len'),
        aud=g('f-c-aud'), role=g('f-c-role'), key=g('f-c-key'), sign=g('f-c-sign'),
        x1=g('f-c-x1'), x2=g('f-c-x2'), x3=g('f-c-x3'), x4=g('f-c-x4');
    var L=[];
    L.push(title || '章程'); L.push('');
    if(aud) L.push(aud+'：');
    if(key) L.push('　'+key);
    L.push(''); L.push('【章程总则】'); L.push('　'+(x1 || '【待定：章程总则】'));
    L.push(''); L.push('【组织机构】'); L.push('　'+(x2 || '【待定：组织机构】'));
    L.push(''); L.push('【成员权利义务】'); L.push('　'+(x3 || '【待定：成员权利义务】'));
    L.push(''); L.push('【附则】'); L.push('　'+(x4 || '【待定：附则】'));
    L.push(''); L.push('　【待定：按上述结构与核心内容写实，条理清楚、语言规范】');
    if(sign) L.push('', '——'+sign+(role?'（'+role+'）':''));
    var meta=['文种：'+(kind||'章程')]; if(style) meta.push('风格：'+style); if(len) meta.push('篇幅：'+len);
    L.push('', '（'+meta.join('；')+'）');
    return L;
  };

  BUILD.zhidu = function (g) {
    var title=g('f-c-title'), kind=g('f-c-sub'), style=g('f-c-style'), len=g('f-c-len'),
        aud=g('f-c-aud'), role=g('f-c-role'), key=g('f-c-key'), sign=g('f-c-sign'),
        x1=g('f-c-x1'), x2=g('f-c-x2'), x3=g('f-c-x3'), x4=g('f-c-x4');
    var L=[];
    L.push(title || '制度'); L.push('');
    if(aud) L.push(aud+'：');
    if(key) L.push('　'+key);
    L.push(''); L.push('【制度目的】'); L.push('　'+(x1 || '【待定：制度目的】'));
    L.push(''); L.push('【适用范围】'); L.push('　'+(x2 || '【待定：适用范围】'));
    L.push(''); L.push('【具体规定】'); L.push('　'+(x3 || '【待定：具体规定】'));
    L.push(''); L.push('【附则】'); L.push('　'+(x4 || '【待定：附则】'));
    L.push(''); L.push('　【待定：按上述结构与核心内容写实，条理清楚、语言规范】');
    if(sign) L.push('', '——'+sign+(role?'（'+role+'）':''));
    var meta=['文种：'+(kind||'制度')]; if(style) meta.push('风格：'+style); if(len) meta.push('篇幅：'+len);
    L.push('', '（'+meta.join('；')+'）');
    return L;
  };

  BUILD.shenqingshu = function (g) {
    var title=g('f-c-title'), kind=g('f-c-sub'), style=g('f-c-style'), len=g('f-c-len'),
        aud=g('f-c-aud'), role=g('f-c-role'), key=g('f-c-key'), sign=g('f-c-sign'),
        x1=g('f-c-x1'), x2=g('f-c-x2'), x3=g('f-c-x3'), x4=g('f-c-x4');
    var L=[];
    L.push(title || '申请书'); L.push('');
    if(aud) L.push(aud+'：');
    if(key) L.push('　'+key);
    L.push(''); L.push('【称谓与申请事由】'); L.push('　'+(x1 || '【待定：称谓与申请事由】'));
    L.push(''); L.push('【申请事项】'); L.push('　'+(x2 || '【待定：申请事项】'));
    L.push(''); L.push('【申请理由】'); L.push('　'+(x3 || '【待定：申请理由】'));
    L.push(''); L.push('【结语落款】'); L.push('　'+(x4 || '【待定：结语落款】'));
    L.push(''); L.push('　【待定：按上述结构与核心内容写实，条理清楚、语言规范】');
    if(sign) L.push('', '——'+sign+(role?'（'+role+'）':''));
    var meta=['文种：'+(kind||'申请书')]; if(style) meta.push('风格：'+style); if(len) meta.push('篇幅：'+len);
    L.push('', '（'+meta.join('；')+'）');
    return L;
  };

  BUILD.changyishu = function (g) {
    var title=g('f-c-title'), kind=g('f-c-sub'), style=g('f-c-style'), len=g('f-c-len'),
        aud=g('f-c-aud'), role=g('f-c-role'), key=g('f-c-key'), sign=g('f-c-sign'),
        x1=g('f-c-x1'), x2=g('f-c-x2'), x3=g('f-c-x3'), x4=g('f-c-x4');
    var L=[];
    L.push(title || '倡议书'); L.push('');
    if(aud) L.push(aud+'：');
    if(key) L.push('　'+key);
    L.push(''); L.push('【称谓与倡议背景】'); L.push('　'+(x1 || '【待定：称谓与倡议背景】'));
    L.push(''); L.push('【倡议内容】'); L.push('　'+(x2 || '【待定：倡议内容】'));
    L.push(''); L.push('【号召结语】'); L.push('　'+(x3 || '【待定：号召结语】'));
    L.push(''); L.push('　【待定：按上述结构与核心内容写实，条理清楚、语言规范】');
    if(sign) L.push('', '——'+sign+(role?'（'+role+'）':''));
    var meta=['文种：'+(kind||'倡议书')]; if(style) meta.push('风格：'+style); if(len) meta.push('篇幅：'+len);
    L.push('', '（'+meta.join('；')+'）');
    return L;
  };

  BUILD.yaoqinghan = function (g) {
    var title=g('f-c-title'), kind=g('f-c-sub'), style=g('f-c-style'), len=g('f-c-len'),
        aud=g('f-c-aud'), role=g('f-c-role'), key=g('f-c-key'), sign=g('f-c-sign'),
        x1=g('f-c-x1'), x2=g('f-c-x2'), x3=g('f-c-x3'), x4=g('f-c-x4');
    var L=[];
    L.push(title || '邀请函'); L.push('');
    if(aud) L.push(aud+'：');
    if(key) L.push('　'+key);
    L.push(''); L.push('【邀请事由】'); L.push('　'+(x1 || '【待定：邀请事由】'));
    L.push(''); L.push('【活动信息】'); L.push('　'+(x2 || '【待定：活动信息】'));
    L.push(''); L.push('【邀请语与回执】'); L.push('　'+(x3 || '【待定：邀请语与回执】'));
    L.push(''); L.push('　【待定：按上述结构与核心内容写实，条理清楚、语言规范】');
    if(sign) L.push('', '——'+sign+(role?'（'+role+'）':''));
    var meta=['文种：'+(kind||'邀请函')]; if(style) meta.push('风格：'+style); if(len) meta.push('篇幅：'+len);
    L.push('', '（'+meta.join('；')+'）');
    return L;
  };

  BUILD.qingjian2 = function (g) {
    var title=g('f-c-title'), kind=g('f-c-sub'), style=g('f-c-style'), len=g('f-c-len'),
        aud=g('f-c-aud'), role=g('f-c-role'), key=g('f-c-key'), sign=g('f-c-sign'),
        x1=g('f-c-x1'), x2=g('f-c-x2'), x3=g('f-c-x3'), x4=g('f-c-x4');
    var L=[];
    L.push(title || '请柬'); L.push('');
    if(aud) L.push(aud+'：');
    if(key) L.push('　'+key);
    L.push(''); L.push('【邀请事由】'); L.push('　'+(x1 || '【待定：邀请事由】'));
    L.push(''); L.push('【活动信息】'); L.push('　'+(x2 || '【待定：活动信息】'));
    L.push(''); L.push('【邀请语】'); L.push('　'+(x3 || '【待定：邀请语】'));
    L.push(''); L.push('　【待定：按上述结构与核心内容写实，条理清楚、语言规范】');
    if(sign) L.push('', '——'+sign+(role?'（'+role+'）':''));
    var meta=['文种：'+(kind||'请柬')]; if(style) meta.push('风格：'+style); if(len) meta.push('篇幅：'+len);
    L.push('', '（'+meta.join('；')+'）');
    return L;
  };

  BUILD.qishi2 = function (g) {
    var title=g('f-c-title'), kind=g('f-c-sub'), style=g('f-c-style'), len=g('f-c-len'),
        aud=g('f-c-aud'), role=g('f-c-role'), key=g('f-c-key'), sign=g('f-c-sign'),
        x1=g('f-c-x1'), x2=g('f-c-x2'), x3=g('f-c-x3'), x4=g('f-c-x4');
    var L=[];
    L.push(title || '启事'); L.push('');
    if(aud) L.push(aud+'：');
    if(key) L.push('　'+key);
    L.push(''); L.push('【启事事由】'); L.push('　'+(x1 || '【待定：启事事由】'));
    L.push(''); L.push('【启事内容】'); L.push('　'+(x2 || '【待定：启事内容】'));
    L.push(''); L.push('【联系方式】'); L.push('　'+(x3 || '【待定：联系方式】'));
    L.push(''); L.push('　【待定：按上述结构与核心内容写实，条理清楚、语言规范】');
    if(sign) L.push('', '——'+sign+(role?'（'+role+'）':''));
    var meta=['文种：'+(kind||'启事')]; if(style) meta.push('风格：'+style); if(len) meta.push('篇幅：'+len);
    L.push('', '（'+meta.join('；')+'）');
    return L;
  };

  BUILD.shengming2 = function (g) {
    var title=g('f-c-title'), kind=g('f-c-sub'), style=g('f-c-style'), len=g('f-c-len'),
        aud=g('f-c-aud'), role=g('f-c-role'), key=g('f-c-key'), sign=g('f-c-sign'),
        x1=g('f-c-x1'), x2=g('f-c-x2'), x3=g('f-c-x3'), x4=g('f-c-x4');
    var L=[];
    L.push(title || '声明'); L.push('');
    if(aud) L.push(aud+'：');
    if(key) L.push('　'+key);
    L.push(''); L.push('【声明缘由】'); L.push('　'+(x1 || '【待定：声明缘由】'));
    L.push(''); L.push('【声明内容】'); L.push('　'+(x2 || '【待定：声明内容】'));
    L.push(''); L.push('【法律责任】'); L.push('　'+(x3 || '【待定：法律责任】'));
    L.push(''); L.push('　【待定：按上述结构与核心内容写实，条理清楚、语言规范】');
    if(sign) L.push('', '——'+sign+(role?'（'+role+'）':''));
    var meta=['文种：'+(kind||'声明')]; if(style) meta.push('风格：'+style); if(len) meta.push('篇幅：'+len);
    L.push('', '（'+meta.join('；')+'）');
    return L;
  };

  BUILD.jieshao2 = function (g) {
    var title=g('f-c-title'), kind=g('f-c-sub'), style=g('f-c-style'), len=g('f-c-len'),
        aud=g('f-c-aud'), role=g('f-c-role'), key=g('f-c-key'), sign=g('f-c-sign'),
        x1=g('f-c-x1'), x2=g('f-c-x2'), x3=g('f-c-x3'), x4=g('f-c-x4');
    var L=[];
    L.push(title || '介绍信'); L.push('');
    if(aud) L.push(aud+'：');
    if(key) L.push('　'+key);
    L.push(''); L.push('【致送单位】'); L.push('　'+(x1 || '【待定：致送单位】'));
    L.push(''); L.push('【介绍事项】'); L.push('　'+(x2 || '【待定：介绍事项】'));
    L.push(''); L.push('【持信人信息】'); L.push('　'+(x3 || '【待定：持信人信息】'));
    L.push(''); L.push('【有效期限】'); L.push('　'+(x4 || '【待定：有效期限】'));
    L.push(''); L.push('　【待定：按上述结构与核心内容写实，条理清楚、语言规范】');
    if(sign) L.push('', '——'+sign+(role?'（'+role+'）':''));
    var meta=['文种：'+(kind||'介绍信')]; if(style) meta.push('风格：'+style); if(len) meta.push('篇幅：'+len);
    L.push('', '（'+meta.join('；')+'）');
    return L;
  };

  BUILD.zhengming2 = function (g) {
    var title=g('f-c-title'), kind=g('f-c-sub'), style=g('f-c-style'), len=g('f-c-len'),
        aud=g('f-c-aud'), role=g('f-c-role'), key=g('f-c-key'), sign=g('f-c-sign'),
        x1=g('f-c-x1'), x2=g('f-c-x2'), x3=g('f-c-x3'), x4=g('f-c-x4');
    var L=[];
    L.push(title || '证明信'); L.push('');
    if(aud) L.push(aud+'：');
    if(key) L.push('　'+key);
    L.push(''); L.push('【证明事由】'); L.push('　'+(x1 || '【待定：证明事由】'));
    L.push(''); L.push('【证明内容】'); L.push('　'+(x2 || '【待定：证明内容】'));
    L.push(''); L.push('【证明单位与日期】'); L.push('　'+(x3 || '【待定：证明单位与日期】'));
    L.push(''); L.push('　【待定：按上述结构与核心内容写实，条理清楚、语言规范】');
    if(sign) L.push('', '——'+sign+(role?'（'+role+'）':''));
    var meta=['文种：'+(kind||'证明信')]; if(style) meta.push('风格：'+style); if(len) meta.push('篇幅：'+len);
    L.push('', '（'+meta.join('；')+'）');
    return L;
  };

  BUILD.ganxie2 = function (g) {
    var title=g('f-c-title'), kind=g('f-c-sub'), style=g('f-c-style'), len=g('f-c-len'),
        aud=g('f-c-aud'), role=g('f-c-role'), key=g('f-c-key'), sign=g('f-c-sign'),
        x1=g('f-c-x1'), x2=g('f-c-x2'), x3=g('f-c-x3'), x4=g('f-c-x4');
    var L=[];
    L.push(title || '感谢信'); L.push('');
    if(aud) L.push(aud+'：');
    if(key) L.push('　'+key);
    L.push(''); L.push('【称谓与事由】'); L.push('　'+(x1 || '【待定：称谓与事由】'));
    L.push(''); L.push('【感谢内容】'); L.push('　'+(x2 || '【待定：感谢内容】'));
    L.push(''); L.push('【表态结语】'); L.push('　'+(x3 || '【待定：表态结语】'));
    L.push(''); L.push('　【待定：按上述结构与核心内容写实，条理清楚、语言规范】');
    if(sign) L.push('', '——'+sign+(role?'（'+role+'）':''));
    var meta=['文种：'+(kind||'感谢信')]; if(style) meta.push('风格：'+style); if(len) meta.push('篇幅：'+len);
    L.push('', '（'+meta.join('；')+'）');
    return L;
  };

  BUILD.weiwen2 = function (g) {
    var title=g('f-c-title'), kind=g('f-c-sub'), style=g('f-c-style'), len=g('f-c-len'),
        aud=g('f-c-aud'), role=g('f-c-role'), key=g('f-c-key'), sign=g('f-c-sign'),
        x1=g('f-c-x1'), x2=g('f-c-x2'), x3=g('f-c-x3'), x4=g('f-c-x4');
    var L=[];
    L.push(title || '慰问信'); L.push('');
    if(aud) L.push(aud+'：');
    if(key) L.push('　'+key);
    L.push(''); L.push('【称谓与慰问缘由】'); L.push('　'+(x1 || '【待定：称谓与慰问缘由】'));
    L.push(''); L.push('【慰问内容】'); L.push('　'+(x2 || '【待定：慰问内容】'));
    L.push(''); L.push('【祝愿结语】'); L.push('　'+(x3 || '【待定：祝愿结语】'));
    L.push(''); L.push('　【待定：按上述结构与核心内容写实，条理清楚、语言规范】');
    if(sign) L.push('', '——'+sign+(role?'（'+role+'）':''));
    var meta=['文种：'+(kind||'慰问信')]; if(style) meta.push('风格：'+style); if(len) meta.push('篇幅：'+len);
    L.push('', '（'+meta.join('；')+'）');
    return L;
  };

  BUILD.biaoyang = function (g) {
    var title=g('f-c-title'), kind=g('f-c-sub'), style=g('f-c-style'), len=g('f-c-len'),
        aud=g('f-c-aud'), role=g('f-c-role'), key=g('f-c-key'), sign=g('f-c-sign'),
        x1=g('f-c-x1'), x2=g('f-c-x2'), x3=g('f-c-x3'), x4=g('f-c-x4');
    var L=[];
    L.push(title || '表扬信'); L.push('');
    if(aud) L.push(aud+'：');
    if(key) L.push('　'+key);
    L.push(''); L.push('【称谓与事由】'); L.push('　'+(x1 || '【待定：称谓与事由】'));
    L.push(''); L.push('【表扬内容】'); L.push('　'+(x2 || '【待定：表扬内容】'));
    L.push(''); L.push('【学习号召】'); L.push('　'+(x3 || '【待定：学习号召】'));
    L.push(''); L.push('　【待定：按上述结构与核心内容写实，条理清楚、语言规范】');
    if(sign) L.push('', '——'+sign+(role?'（'+role+'）':''));
    var meta=['文种：'+(kind||'表扬信')]; if(style) meta.push('风格：'+style); if(len) meta.push('篇幅：'+len);
    L.push('', '（'+meta.join('；')+'）');
    return L;
  };

  BUILD.jianyishu = function (g) {
    var title=g('f-c-title'), kind=g('f-c-sub'), style=g('f-c-style'), len=g('f-c-len'),
        aud=g('f-c-aud'), role=g('f-c-role'), key=g('f-c-key'), sign=g('f-c-sign'),
        x1=g('f-c-x1'), x2=g('f-c-x2'), x3=g('f-c-x3'), x4=g('f-c-x4');
    var L=[];
    L.push(title || '建议书'); L.push('');
    if(aud) L.push(aud+'：');
    if(key) L.push('　'+key);
    L.push(''); L.push('【称谓与建议背景】'); L.push('　'+(x1 || '【待定：称谓与建议背景】'));
    L.push(''); L.push('【建议内容】'); L.push('　'+(x2 || '【待定：建议内容】'));
    L.push(''); L.push('【结语落款】'); L.push('　'+(x3 || '【待定：结语落款】'));
    L.push(''); L.push('　【待定：按上述结构与核心内容写实，条理清楚、语言规范】');
    if(sign) L.push('', '——'+sign+(role?'（'+role+'）':''));
    var meta=['文种：'+(kind||'建议书')]; if(style) meta.push('风格：'+style); if(len) meta.push('篇幅：'+len);
    L.push('', '（'+meta.join('；')+'）');
    return L;
  };

  BUILD.qiuzhi = function (g) {
    var title=g('f-c-title'), kind=g('f-c-sub'), style=g('f-c-style'), len=g('f-c-len'),
        aud=g('f-c-aud'), role=g('f-c-role'), key=g('f-c-key'), sign=g('f-c-sign'),
        x1=g('f-c-x1'), x2=g('f-c-x2'), x3=g('f-c-x3'), x4=g('f-c-x4');
    var L=[];
    L.push(title || '求职信'); L.push('');
    if(aud) L.push(aud+'：');
    if(key) L.push('　'+key);
    L.push(''); L.push('【称谓与求职意向】'); L.push('　'+(x1 || '【待定：称谓与求职意向】'));
    L.push(''); L.push('【个人情况】'); L.push('　'+(x2 || '【待定：个人情况】'));
    L.push(''); L.push('【求职优势】'); L.push('　'+(x3 || '【待定：求职优势】'));
    L.push(''); L.push('【结语落款】'); L.push('　'+(x4 || '【待定：结语落款】'));
    L.push(''); L.push('　【待定：按上述结构与核心内容写实，条理清楚、语言规范】');
    if(sign) L.push('', '——'+sign+(role?'（'+role+'）':''));
    var meta=['文种：'+(kind||'求职信')]; if(style) meta.push('风格：'+style); if(len) meta.push('篇幅：'+len);
    L.push('', '（'+meta.join('；')+'）');
    return L;
  };

  BUILD.cizhi = function (g) {
    var title=g('f-c-title'), kind=g('f-c-sub'), style=g('f-c-style'), len=g('f-c-len'),
        aud=g('f-c-aud'), role=g('f-c-role'), key=g('f-c-key'), sign=g('f-c-sign'),
        x1=g('f-c-x1'), x2=g('f-c-x2'), x3=g('f-c-x3'), x4=g('f-c-x4');
    var L=[];
    L.push(title || '辞职信'); L.push('');
    if(aud) L.push(aud+'：');
    if(key) L.push('　'+key);
    L.push(''); L.push('【辞职意向】'); L.push('　'+(x1 || '【待定：辞职意向】'));
    L.push(''); L.push('【辞职原因】'); L.push('　'+(x2 || '【待定：辞职原因】'));
    L.push(''); L.push('【工作交接】'); L.push('　'+(x3 || '【待定：工作交接】'));
    L.push(''); L.push('【结语落款】'); L.push('　'+(x4 || '【待定：结语落款】'));
    L.push(''); L.push('　【待定：按上述结构与核心内容写实，条理清楚、语言规范】');
    if(sign) L.push('', '——'+sign+(role?'（'+role+'）':''));
    var meta=['文种：'+(kind||'辞职信')]; if(style) meta.push('风格：'+style); if(len) meta.push('篇幅：'+len);
    L.push('', '（'+meta.join('；')+'）');
    return L;
  };

  BUILD.qingjia2 = function (g) {
    var title=g('f-c-title'), kind=g('f-c-sub'), style=g('f-c-style'), len=g('f-c-len'),
        aud=g('f-c-aud'), role=g('f-c-role'), key=g('f-c-key'), sign=g('f-c-sign'),
        x1=g('f-c-x1'), x2=g('f-c-x2'), x3=g('f-c-x3'), x4=g('f-c-x4');
    var L=[];
    L.push(title || '请假条'); L.push('');
    if(aud) L.push(aud+'：');
    if(key) L.push('　'+key);
    L.push(''); L.push('【请假事由】'); L.push('　'+(x1 || '【待定：请假事由】'));
    L.push(''); L.push('【请假时间】'); L.push('　'+(x2 || '【待定：请假时间】'));
    L.push(''); L.push('【审批落款】'); L.push('　'+(x3 || '【待定：审批落款】'));
    L.push(''); L.push('　【待定：按上述结构与核心内容写实，条理清楚、语言规范】');
    if(sign) L.push('', '——'+sign+(role?'（'+role+'）':''));
    var meta=['文种：'+(kind||'请假条')]; if(style) meta.push('风格：'+style); if(len) meta.push('篇幅：'+len);
    L.push('', '（'+meta.join('；')+'）');
    return L;
  };

  BUILD.jietiao = function (g) {
    var title=g('f-c-title'), kind=g('f-c-sub'), style=g('f-c-style'), len=g('f-c-len'),
        aud=g('f-c-aud'), role=g('f-c-role'), key=g('f-c-key'), sign=g('f-c-sign'),
        x1=g('f-c-x1'), x2=g('f-c-x2'), x3=g('f-c-x3'), x4=g('f-c-x4');
    var L=[];
    L.push(title || '借条'); L.push('');
    if(aud) L.push(aud+'：');
    if(key) L.push('　'+key);
    L.push(''); L.push('【借款事由】'); L.push('　'+(x1 || '【待定：借款事由】'));
    L.push(''); L.push('【借条内容】'); L.push('　'+(x2 || '【待定：借条内容】'));
    L.push(''); L.push('【借期与落款】'); L.push('　'+(x3 || '【待定：借期与落款】'));
    L.push(''); L.push('　【待定：按上述结构与核心内容写实，条理清楚、语言规范】');
    if(sign) L.push('', '——'+sign+(role?'（'+role+'）':''));
    var meta=['文种：'+(kind||'借条')]; if(style) meta.push('风格：'+style); if(len) meta.push('篇幅：'+len);
    L.push('', '（'+meta.join('；')+'）');
    return L;
  };

  BUILD.qiantiao = function (g) {
    var title=g('f-c-title'), kind=g('f-c-sub'), style=g('f-c-style'), len=g('f-c-len'),
        aud=g('f-c-aud'), role=g('f-c-role'), key=g('f-c-key'), sign=g('f-c-sign'),
        x1=g('f-c-x1'), x2=g('f-c-x2'), x3=g('f-c-x3'), x4=g('f-c-x4');
    var L=[];
    L.push(title || '欠条'); L.push('');
    if(aud) L.push(aud+'：');
    if(key) L.push('　'+key);
    L.push(''); L.push('【欠款事由】'); L.push('　'+(x1 || '【待定：欠款事由】'));
    L.push(''); L.push('【欠条内容】'); L.push('　'+(x2 || '【待定：欠条内容】'));
    L.push(''); L.push('【落款】'); L.push('　'+(x3 || '【待定：落款】'));
    L.push(''); L.push('　【待定：按上述结构与核心内容写实，条理清楚、语言规范】');
    if(sign) L.push('', '——'+sign+(role?'（'+role+'）':''));
    var meta=['文种：'+(kind||'欠条')]; if(style) meta.push('风格：'+style); if(len) meta.push('篇幅：'+len);
    L.push('', '（'+meta.join('；')+'）');
    return L;
  };

  BUILD.shoutiao = function (g) {
    var title=g('f-c-title'), kind=g('f-c-sub'), style=g('f-c-style'), len=g('f-c-len'),
        aud=g('f-c-aud'), role=g('f-c-role'), key=g('f-c-key'), sign=g('f-c-sign'),
        x1=g('f-c-x1'), x2=g('f-c-x2'), x3=g('f-c-x3'), x4=g('f-c-x4');
    var L=[];
    L.push(title || '收条'); L.push('');
    if(aud) L.push(aud+'：');
    if(key) L.push('　'+key);
    L.push(''); L.push('【收款事由】'); L.push('　'+(x1 || '【待定：收款事由】'));
    L.push(''); L.push('【收款金额】'); L.push('　'+(x2 || '【待定：收款金额】'));
    L.push(''); L.push('【落款】'); L.push('　'+(x3 || '【待定：落款】'));
    L.push(''); L.push('　【待定：按上述结构与核心内容写实，条理清楚、语言规范】');
    if(sign) L.push('', '——'+sign+(role?'（'+role+'）':''));
    var meta=['文种：'+(kind||'收条')]; if(style) meta.push('风格：'+style); if(len) meta.push('篇幅：'+len);
    L.push('', '（'+meta.join('；')+'）');
    return L;
  };

  BUILD.liuyantiao = function (g) {
    var title=g('f-c-title'), kind=g('f-c-sub'), style=g('f-c-style'), len=g('f-c-len'),
        aud=g('f-c-aud'), role=g('f-c-role'), key=g('f-c-key'), sign=g('f-c-sign'),
        x1=g('f-c-x1'), x2=g('f-c-x2'), x3=g('f-c-x3'), x4=g('f-c-x4');
    var L=[];
    L.push(title || '留言条'); L.push('');
    if(aud) L.push(aud+'：');
    if(key) L.push('　'+key);
    L.push(''); L.push('【称谓】'); L.push('　'+(x1 || '【待定：称谓】'));
    L.push(''); L.push('【留言内容】'); L.push('　'+(x2 || '【待定：留言内容】'));
    L.push(''); L.push('【署名时间】'); L.push('　'+(x3 || '【待定：署名时间】'));
    L.push(''); L.push('　【待定：按上述结构与核心内容写实，条理清楚、语言规范】');
    if(sign) L.push('', '——'+sign+(role?'（'+role+'）':''));
    var meta=['文种：'+(kind||'留言条')]; if(style) meta.push('风格：'+style); if(len) meta.push('篇幅：'+len);
    L.push('', '（'+meta.join('；')+'）');
    return L;
  };

  BUILD.yanjiang = function (g) {
    var title=g('f-c-title'), kind=g('f-c-sub'), style=g('f-c-style'), len=g('f-c-len'),
        aud=g('f-c-aud'), role=g('f-c-role'), key=g('f-c-key'), sign=g('f-c-sign'),
        x1=g('f-c-x1'), x2=g('f-c-x2'), x3=g('f-c-x3'), x4=g('f-c-x4');
    var L=[];
    L.push(title || '演讲稿'); L.push('');
    if(aud) L.push(aud+'：');
    if(key) L.push('　'+key);
    L.push(''); L.push('【开场称谓】'); L.push('　'+(x1 || '【待定：开场称谓】'));
    L.push(''); L.push('【演讲背景】'); L.push('　'+(x2 || '【待定：演讲背景】'));
    L.push(''); L.push('【主体内容】'); L.push('　'+(x3 || '【待定：主体内容】'));
    L.push(''); L.push('【结束号召】'); L.push('　'+(x4 || '【待定：结束号召】'));
    L.push(''); L.push('　【待定：按上述结构与核心内容写实，条理清楚、语言规范】');
    if(sign) L.push('', '——'+sign+(role?'（'+role+'）':''));
    var meta=['文种：'+(kind||'演讲稿')]; if(style) meta.push('风格：'+style); if(len) meta.push('篇幅：'+len);
    L.push('', '（'+meta.join('；')+'）');
    return L;
  };

  BUILD.zhuchi = function (g) {
    var title=g('f-c-title'), kind=g('f-c-sub'), style=g('f-c-style'), len=g('f-c-len'),
        aud=g('f-c-aud'), role=g('f-c-role'), key=g('f-c-key'), sign=g('f-c-sign'),
        x1=g('f-c-x1'), x2=g('f-c-x2'), x3=g('f-c-x3'), x4=g('f-c-x4');
    var L=[];
    L.push(title || '主持词'); L.push('');
    if(aud) L.push(aud+'：');
    if(key) L.push('　'+key);
    L.push(''); L.push('【开场白】'); L.push('　'+(x1 || '【待定：开场白】'));
    L.push(''); L.push('【议程串词】'); L.push('　'+(x2 || '【待定：议程串词】'));
    L.push(''); L.push('【结束语】'); L.push('　'+(x3 || '【待定：结束语】'));
    L.push(''); L.push('　【待定：按上述结构与核心内容写实，条理清楚、语言规范】');
    if(sign) L.push('', '——'+sign+(role?'（'+role+'）':''));
    var meta=['文种：'+(kind||'主持词')]; if(style) meta.push('风格：'+style); if(len) meta.push('篇幅：'+len);
    L.push('', '（'+meta.join('；')+'）');
    return L;
  };

  BUILD.kaimuci = function (g) {
    var title=g('f-c-title'), kind=g('f-c-sub'), style=g('f-c-style'), len=g('f-c-len'),
        aud=g('f-c-aud'), role=g('f-c-role'), key=g('f-c-key'), sign=g('f-c-sign'),
        x1=g('f-c-x1'), x2=g('f-c-x2'), x3=g('f-c-x3'), x4=g('f-c-x4');
    var L=[];
    L.push(title || '开幕词'); L.push('');
    if(aud) L.push(aud+'：');
    if(key) L.push('　'+key);
    L.push(''); L.push('【称谓与开幕事由】'); L.push('　'+(x1 || '【待定：称谓与开幕事由】'));
    L.push(''); L.push('【活动意义】'); L.push('　'+(x2 || '【待定：活动意义】'));
    L.push(''); L.push('【宣布开幕】'); L.push('　'+(x3 || '【待定：宣布开幕】'));
    L.push(''); L.push('　【待定：按上述结构与核心内容写实，条理清楚、语言规范】');
    if(sign) L.push('', '——'+sign+(role?'（'+role+'）':''));
    var meta=['文种：'+(kind||'开幕词')]; if(style) meta.push('风格：'+style); if(len) meta.push('篇幅：'+len);
    L.push('', '（'+meta.join('；')+'）');
    return L;
  };

  BUILD.bimuci = function (g) {
    var title=g('f-c-title'), kind=g('f-c-sub'), style=g('f-c-style'), len=g('f-c-len'),
        aud=g('f-c-aud'), role=g('f-c-role'), key=g('f-c-key'), sign=g('f-c-sign'),
        x1=g('f-c-x1'), x2=g('f-c-x2'), x3=g('f-c-x3'), x4=g('f-c-x4');
    var L=[];
    L.push(title || '闭幕词'); L.push('');
    if(aud) L.push(aud+'：');
    if(key) L.push('　'+key);
    L.push(''); L.push('【称谓与闭幕事由】'); L.push('　'+(x1 || '【待定：称谓与闭幕事由】'));
    L.push(''); L.push('【活动回顾】'); L.push('　'+(x2 || '【待定：活动回顾】'));
    L.push(''); L.push('【宣布闭幕】'); L.push('　'+(x3 || '【待定：宣布闭幕】'));
    L.push(''); L.push('　【待定：按上述结构与核心内容写实，条理清楚、语言规范】');
    if(sign) L.push('', '——'+sign+(role?'（'+role+'）':''));
    var meta=['文种：'+(kind||'闭幕词')]; if(style) meta.push('风格：'+style); if(len) meta.push('篇幅：'+len);
    L.push('', '（'+meta.join('；')+'）');
    return L;
  };

  BUILD.heci = function (g) {
    var title=g('f-c-title'), kind=g('f-c-sub'), style=g('f-c-style'), len=g('f-c-len'),
        aud=g('f-c-aud'), role=g('f-c-role'), key=g('f-c-key'), sign=g('f-c-sign'),
        x1=g('f-c-x1'), x2=g('f-c-x2'), x3=g('f-c-x3'), x4=g('f-c-x4');
    var L=[];
    L.push(title || '贺词'); L.push('');
    if(aud) L.push(aud+'：');
    if(key) L.push('　'+key);
    L.push(''); L.push('【称谓与祝贺事由】'); L.push('　'+(x1 || '【待定：称谓与祝贺事由】'));
    L.push(''); L.push('【祝贺内容】'); L.push('　'+(x2 || '【待定：祝贺内容】'));
    L.push(''); L.push('【祝愿结语】'); L.push('　'+(x3 || '【待定：祝愿结语】'));
    L.push(''); L.push('　【待定：按上述结构与核心内容写实，条理清楚、语言规范】');
    if(sign) L.push('', '——'+sign+(role?'（'+role+'）':''));
    var meta=['文种：'+(kind||'贺词')]; if(style) meta.push('风格：'+style); if(len) meta.push('篇幅：'+len);
    L.push('', '（'+meta.join('；')+'）');
    return L;
  };

  BUILD.daoci2 = function (g) {
    var title=g('f-c-title'), kind=g('f-c-sub'), style=g('f-c-style'), len=g('f-c-len'),
        aud=g('f-c-aud'), role=g('f-c-role'), key=g('f-c-key'), sign=g('f-c-sign'),
        x1=g('f-c-x1'), x2=g('f-c-x2'), x3=g('f-c-x3'), x4=g('f-c-x4');
    var L=[];
    L.push(title || '悼词'); L.push('');
    if(aud) L.push(aud+'：');
    if(key) L.push('　'+key);
    L.push(''); L.push('【悼念缘由】'); L.push('　'+(x1 || '【待定：悼念缘由】'));
    L.push(''); L.push('【生平回顾】'); L.push('　'+(x2 || '【待定：生平回顾】'));
    L.push(''); L.push('【评价与缅怀】'); L.push('　'+(x3 || '【待定：评价与缅怀】'));
    L.push(''); L.push('　【待定：按上述结构与核心内容写实，条理清楚、语言规范】');
    if(sign) L.push('', '——'+sign+(role?'（'+role+'）':''));
    var meta=['文种：'+(kind||'悼词')]; if(style) meta.push('风格：'+style); if(len) meta.push('篇幅：'+len);
    L.push('', '（'+meta.join('；')+'）');
    return L;
  };

  BUILD.riji = function (g) {
    var title=g('f-c-title'), kind=g('f-c-sub'), style=g('f-c-style'), len=g('f-c-len'),
        aud=g('f-c-aud'), role=g('f-c-role'), key=g('f-c-key'), sign=g('f-c-sign'),
        x1=g('f-c-x1'), x2=g('f-c-x2'), x3=g('f-c-x3'), x4=g('f-c-x4');
    var L=[];
    L.push(title || '日记'); L.push('');
    if(aud) L.push(aud+'：');
    if(key) L.push('　'+key);
    L.push(''); L.push('【日期天气】'); L.push('　'+(x1 || '【待定：日期天气】'));
    L.push(''); L.push('【记事内容】'); L.push('　'+(x2 || '【待定：记事内容】'));
    L.push(''); L.push('【感想】'); L.push('　'+(x3 || '【待定：感想】'));
    L.push(''); L.push('　【待定：按上述结构与核心内容写实，条理清楚、语言规范】');
    if(sign) L.push('', '——'+sign+(role?'（'+role+'）':''));
    var meta=['文种：'+(kind||'日记')]; if(style) meta.push('风格：'+style); if(len) meta.push('篇幅：'+len);
    L.push('', '（'+meta.join('；')+'）');
    return L;
  };

  BUILD.dushubiji = function (g) {
    var title=g('f-c-title'), kind=g('f-c-sub'), style=g('f-c-style'), len=g('f-c-len'),
        aud=g('f-c-aud'), role=g('f-c-role'), key=g('f-c-key'), sign=g('f-c-sign'),
        x1=g('f-c-x1'), x2=g('f-c-x2'), x3=g('f-c-x3'), x4=g('f-c-x4');
    var L=[];
    L.push(title || '读书笔记'); L.push('');
    if(aud) L.push(aud+'：');
    if(key) L.push('　'+key);
    L.push(''); L.push('【书目信息】'); L.push('　'+(x1 || '【待定：书目信息】'));
    L.push(''); L.push('【内容摘要】'); L.push('　'+(x2 || '【待定：内容摘要】'));
    L.push(''); L.push('【心得体会】'); L.push('　'+(x3 || '【待定：心得体会】'));
    L.push(''); L.push('　【待定：按上述结构与核心内容写实，条理清楚、语言规范】');
    if(sign) L.push('', '——'+sign+(role?'（'+role+'）':''));
    var meta=['文种：'+(kind||'读书笔记')]; if(style) meta.push('风格：'+style); if(len) meta.push('篇幅：'+len);
    L.push('', '（'+meta.join('；')+'）');
    return L;
  };

  BUILD.duilian = function (g) {
    var title=g('f-c-title'), kind=g('f-c-sub'), style=g('f-c-style'), len=g('f-c-len'),
        aud=g('f-c-aud'), role=g('f-c-role'), key=g('f-c-key'), sign=g('f-c-sign'),
        x1=g('f-c-x1'), x2=g('f-c-x2'), x3=g('f-c-x3'), x4=g('f-c-x4');
    var L=[];
    L.push(title || '对联'); L.push('');
    if(aud) L.push(aud+'：');
    if(key) L.push('　'+key);
    L.push(''); L.push('【主题】'); L.push('　'+(x1 || '【待定：主题】'));
    L.push(''); L.push('【上联】'); L.push('　'+(x2 || '【待定：上联】'));
    L.push(''); L.push('【下联】'); L.push('　'+(x3 || '【待定：下联】'));
    L.push(''); L.push('【横批】'); L.push('　'+(x4 || '【待定：横批】'));
    L.push(''); L.push('　【待定：按上述结构与核心内容写实，条理清楚、语言规范】');
    if(sign) L.push('', '——'+sign+(role?'（'+role+'）':''));
    var meta=['文种：'+(kind||'对联')]; if(style) meta.push('风格：'+style); if(len) meta.push('篇幅：'+len);
    L.push('', '（'+meta.join('；')+'）');
    return L;
  };

  BUILD.jianli = function (g) {
    var title=g('f-c-title'), kind=g('f-c-sub'), style=g('f-c-style'), len=g('f-c-len'),
        aud=g('f-c-aud'), role=g('f-c-role'), key=g('f-c-key'), sign=g('f-c-sign'),
        x1=g('f-c-x1'), x2=g('f-c-x2'), x3=g('f-c-x3'), x4=g('f-c-x4');
    var L=[];
    L.push(title || '简历'); L.push('');
    if(aud) L.push(aud+'：');
    if(key) L.push('　'+key);
    L.push(''); L.push('【基本信息】'); L.push('　'+(x1 || '【待定：基本信息】'));
    L.push(''); L.push('【教育背景】'); L.push('　'+(x2 || '【待定：教育背景】'));
    L.push(''); L.push('【工作经历】'); L.push('　'+(x3 || '【待定：工作经历】'));
    L.push(''); L.push('【技能与荣誉】'); L.push('　'+(x4 || '【待定：技能与荣誉】'));
    L.push(''); L.push('　【待定：按上述结构与核心内容写实，条理清楚、语言规范】');
    if(sign) L.push('', '——'+sign+(role?'（'+role+'）':''));
    var meta=['文种：'+(kind||'简历')]; if(style) meta.push('风格：'+style); if(len) meta.push('篇幅：'+len);
    L.push('', '（'+meta.join('；')+'）');
    return L;
  };

  BUILD.zizhuo = function (g) {
    var title=g('f-c-title'), kind=g('f-c-sub'), style=g('f-c-style'), len=g('f-c-len'),
        aud=g('f-c-aud'), role=g('f-c-role'), key=g('f-c-key'), sign=g('f-c-sign'),
        x1=g('f-c-x1'), x2=g('f-c-x2'), x3=g('f-c-x3'), x4=g('f-c-x4');
    var L=[];
    L.push(title || '自荐信'); L.push('');
    if(aud) L.push(aud+'：');
    if(key) L.push('　'+key);
    L.push(''); L.push('【称谓与自荐意向】'); L.push('　'+(x1 || '【待定：称谓与自荐意向】'));
    L.push(''); L.push('【个人优势】'); L.push('　'+(x2 || '【待定：个人优势】'));
    L.push(''); L.push('【结语落款】'); L.push('　'+(x3 || '【待定：结语落款】'));
    L.push(''); L.push('　【待定：按上述结构与核心内容写实，条理清楚、语言规范】');
    if(sign) L.push('', '——'+sign+(role?'（'+role+'）':''));
    var meta=['文种：'+(kind||'自荐信')]; if(style) meta.push('风格：'+style); if(len) meta.push('篇幅：'+len);
    L.push('', '（'+meta.join('；')+'）');
    return L;
  };

  /* ---------- AI 扩写提示词 ---------- */
  var AI_COMMON = [
    '你是中文写作助手。任务：按用户给的「创作骨架」和「要素」，把骨架扩写成一篇完整、可读的成品。',
    '',
    '硬规则：',
    '1. 保留骨架的体裁、标题与段落结构；骨架里的【待定：…】按要素写实，无法确定的内容合理补全，不要原样留下【待定】标记。',
    '2. 输出纯中文正文，不要 Markdown 标记（#、*、```、表格），不要开场白、不要结尾点评、不要解释说明。',
    '3. 紧扣给定的主题、风格与篇幅；语言自然、有画面感，避免空话套话。',
    '4. 涉及具体人名、机构、地名、日期、数字，若用户未提供，用泛称或合理虚构，不要声称是真实事实。'
  ];

  var AI_EXTRA = {
    gw:  ['5. 按公文规范写：标题三要素（发文机关+事由+文种）、主送机关、正文分层、发文机关署名、成文日期齐全；标题除法规名称外一般不用标点。',
          '6. 正文结构层次序数严格用「一、」「（一）」「1.」「（1）」四级，不混用不跳级；文种区分准确：请示一文一事、不多头主送、不夹带在报告中，报告不要求批复，函用平等礼貌语气。',
          '7. 开门见山、条理清楚、文字精炼；情况准确、数字与引文无误（引公文先标题后发文字号）；用词用字规范，避免口语和网络语，不用「很／非常」堆砌。'],
    yyw: ['5. 按应用文规范写：称谓、正文、此致敬礼（视文种）、落款日期齐全；语气得体、目的明确。',
          '6. 先说清写给谁、对方要做什么；事项具体、条理分明，语言平实准确，不空泛客套。'],
    shi: ['5. 写成分行的现代诗或格律诗：意象鲜明、节奏与韵律感强，分节（起承转合）自然；避免散文化长句。',
          '6. 若给了韵脚或格律要求，严格押韵、遵守平仄／对仗；未给则自行设计统一的韵脚与节奏。'],
    ci:  ['5. 严格按所给词牌的句式、字数、平仄与韵位填写；分上阕下阕，上下阕呼应，结句有余味。',
          '6. 婉约派重含蓄细腻、豪放派重开阔跌宕；依给定的风格基调写，意象统一。'],
    fu:  ['5. 按赋体写：铺陈排比、骈散结合、讲究对仗与用韵；若设主客问答须问答呼应、层层推进。',
          '6. 结尾用「乱曰／颂曰」之类收束并点明主旨；用典须贴切自然，不堆砌。'],
    wyw: ['5. 用规范文言写作：用词简练、句读有法度，符合所给文体（传／记／说／铭／序）的体例。',
          '6. 叙事清楚、议论有据；史传类可在结尾作「赞曰」；不夹杂现代白话词汇。'],
    ge:  ['5. 按歌词格式写：主歌—副歌—主歌—副歌—桥段／结尾；副歌句式整齐、有传唱记忆点。',
          '6. 押韵统一、朗朗上口，情绪与曲风匹配；若给了副歌记忆点须原样融入并围绕展开。'],
    zf:  ['5. 按祝福词写：称谓得体、开场致意、主体祝愿分层、结尾祝颂语收束；署名与日期齐全。',
          '6. 内容紧扣场合与祝福对象，恰如其分、不空泛；风格（庄重／温馨／幽默）与要求（押韵／引典）一并满足。'],
    dw:  ['5. 开头用场景、问题或观点切入，前三句抓住读者；主体分点论述、观点清楚，每段聚焦一个要点；结尾收束并留余味或行动指向。',
          '6. 用具体数字、场景和案例替代空泛形容词；段落控制在三到五行，节奏明快。'],
    sw:  ['5. 形散神聚，情感真挚，细节生动；线索贯穿全文，结尾照应开头。',
          '6. 以具体的人、事、景、物承载情感，避免直白抒情和空洞感叹；语言有画面感和节奏，过渡自然。'],
    xs:  ['5. 有人物、有情节推进（开端—发展—高潮—结局），用对话与细节塑造人物；虚构作品，不指向真实人物事件。',
          '6. 开头三百字内建立情境与悬念；用具体动作和对话代替概述，冲突层层升级；高潮有关键抉择或反转，结局收束并留白。'],
    gg:  ['5. 按 PAS 结构写：用受众自己的话点出痛点→诚实说明代价→给出方案与结果；标题给「数字型／问句型／利益型」三个候选。',
          '6. 只写给一个具体受众；先讲结果、用具体数字和场景替代空泛形容词； proof 只能用给定事实，没有就不写，绝不编造功效或承诺无法保证的结果。',
          '7. 结尾只有一个明确的行动号召（CTA），说明点下去会发生什么；涉及健康、金融等受法规限制的领域，措辞克制、不夸大。'],
    wa:  ['5. 按「钩子—痛点—方案—证明—行动号召」写：开头用场景／数据／问题抓人；痛点用读者原话说中；把功能翻译成具体好处与画面。',
          '6. 证明用真实数据／案例／评价，禁止编造；篇幅与语气匹配投放类型；结尾只有一个明确的下一步动作。',
          '7. 少用四字词堆叠和设问句开头；每句话单独看也成立，适合手机端快速扫读。'],
    duan:['5. 写标语／金句／标题：一句话说完，短、顺口、有记忆点；控制在给定字数内（默认20字内）。',
          '6. 给三条不同角度的备选（换修辞／换视角／更口语或更凝练）；避免套话和空泛形容词，能用具体画面就不用抽象词。',
          '7. 若要求押韵或对仗，严格满足；念出声要顺口，不拗口。'],
    jz:  ['5. 按传记写：以时间为线索、以真实为基础，先交代生卒籍贯家世等基本要素，再按人生阶段写主要经历，选 2-3 件典型事例具体写人物的言行，让人物自己展现思想性格，避免履历表式罗列。',
          '6. 真实性第一：时间、地点、人物、事件须言之有据；用户未提供的事实用泛称或注明「据传／据说」，不编造具体数据、不虚构情节；可在事实空隙处合理想象以补生动，但不歪曲不虚美。',
          '7. 材料典型、详略得当：主要经历与兴趣爱好重点写，姓名籍贯家世一笔带过；结尾作简要评述，寓褒贬于叙事，不写空泛赞语；依据给定的史料来源口吻（自传用第一人称、他传用第三人称）。'],
    xz:  ['5. 按小传写：短小精悍，先用一两句话交代传主姓名、生卒、籍贯、身份，再把笔墨集中在几件最能体现性格特点的典型事例上，集中写主要经历，不面面俱到。',
          '6. 突出「小」字：以客观叙述为主，可作简要评述但不作大段评论，切忌主观色彩过强；语言平实简洁、生动不啰嗦，不写成生平简介或履历表。',
          '7. 内容真实准确，涉及时间地点事件若用户未提供用泛称，不编造；字数控制在给定篇幅内（默认千字内）。'],
    xj:  ['5. 按小记（随笔小品）写：围绕一件事、一个场景、一处景落笔，白描细节、以小见大；结构为缘起—片段—观感，篇幅短小（默认数百字），点到即止、留余味。',
          '6. 笔调清淡自然，重画面感与瞬间感受，不铺陈背景、不发空洞议论；可写人记事记游，人物只用白描勾勒，不展开完整生平。',
          '7. 语言精练有韵味，避免过度抒情和成语堆砌；观感部分一两句收束即可，不总结大道理。'],
    dz:  ['5. 写段子：核心是预期违背——先建立预期，再在最后一句翻掉；短、清楚、有最后一拍；一个段子只打一个笑点，铺垫不超过两句。',
          '6. 严格按所选的「段子风格」写，遵守该风格的语气、结构与禁忌；若给了铺垫或包袱点须融入；给多条备选时每条独立成立。',
          '7. 不低俗、不擦边、不歧视、不造谣、不攻击真实个人；念出声顺口，抖完包袱就停，不解释笑点。'],
    jueyi: ['5. 按决议的规范体例写：决议事项与依据、决议内容、执行要求；标题、称谓、正文分层、署名与日期齐全（视文种而定）。',
          '6. 紧扣给定要素写实，未填项合理补全且不编造具体人名、机构、日期、数字；语言规范、条理清楚、篇幅适中。'],
    jueding: ['5. 按决定的规范体例写：决定的依据与背景、决定事项、执行要求；标题、称谓、正文分层、署名与日期齐全（视文种而定）。',
          '6. 紧扣给定要素写实，未填项合理补全且不编造具体人名、机构、日期、数字；语言规范、条理清楚、篇幅适中。'],
    mingling: ['5. 按命令的规范体例写：发布缘由、命令事项、执行要求；标题、称谓、正文分层、署名与日期齐全（视文种而定）。',
          '6. 紧扣给定要素写实，未填项合理补全且不编造具体人名、机构、日期、数字；语言规范、条理清楚、篇幅适中。'],
    gongbao: ['5. 按公报的规范体例写：公报事项概述、主要内容、发布说明；标题、称谓、正文分层、署名与日期齐全（视文种而定）。',
          '6. 紧扣给定要素写实，未填项合理补全且不编造具体人名、机构、日期、数字；语言规范、条理清楚、篇幅适中。'],
    gonggao: ['5. 按公告的规范体例写：公告事由、公告事项、发布说明；标题、称谓、正文分层、署名与日期齐全（视文种而定）。',
          '6. 紧扣给定要素写实，未填项合理补全且不编造具体人名、机构、日期、数字；语言规范、条理清楚、篇幅适中。'],
    tonggao: ['5. 按通告的规范体例写：通告事由、通告事项、执行要求；标题、称谓、正文分层、署名与日期齐全（视文种而定）。',
          '6. 紧扣给定要素写实，未填项合理补全且不编造具体人名、机构、日期、数字；语言规范、条理清楚、篇幅适中。'],
    yijian: ['5. 按意见的规范体例写：制发背景、总体要求、具体意见、保障措施；标题、称谓、正文分层、署名与日期齐全（视文种而定）。',
          '6. 紧扣给定要素写实，未填项合理补全且不编造具体人名、机构、日期、数字；语言规范、条理清楚、篇幅适中。'],
    tongzhi: ['5. 按通知的规范体例写：通知事由、通知事项、执行要求；标题、称谓、正文分层、署名与日期齐全（视文种而定）。',
          '6. 紧扣给定要素写实，未填项合理补全且不编造具体人名、机构、日期、数字；语言规范、条理清楚、篇幅适中。'],
    tongbao: ['5. 按通报的规范体例写：通报事由、通报内容、表彰／处理决定、工作要求；标题、称谓、正文分层、署名与日期齐全（视文种而定）。',
          '6. 紧扣给定要素写实，未填项合理补全且不编造具体人名、机构、日期、数字；语言规范、条理清楚、篇幅适中。'],
    baogao: ['5. 按报告的规范体例写：报告缘由、工作情况、存在问题、下一步安排；标题、称谓、正文分层、署名与日期齐全（视文种而定）。',
          '6. 紧扣给定要素写实，未填项合理补全且不编造具体人名、机构、日期、数字；语言规范、条理清楚、篇幅适中。'],
    qingshi: ['5. 按请示的规范体例写：请示缘由、请示事项、请示要求；标题、称谓、正文分层、署名与日期齐全（视文种而定）。',
          '6. 紧扣给定要素写实，未填项合理补全且不编造具体人名、机构、日期、数字；语言规范、条理清楚、篇幅适中。'],
    pifu: ['5. 按批复的规范体例写：批复依据、批复意见、执行要求；标题、称谓、正文分层、署名与日期齐全（视文种而定）。',
          '6. 紧扣给定要素写实，未填项合理补全且不编造具体人名、机构、日期、数字；语言规范、条理清楚、篇幅适中。'],
    yian: ['5. 按议案的规范体例写：议案事由、议案内容、审议建议；标题、称谓、正文分层、署名与日期齐全（视文种而定）。',
          '6. 紧扣给定要素写实，未填项合理补全且不编造具体人名、机构、日期、数字；语言规范、条理清楚、篇幅适中。'],
    han: ['5. 按函的规范体例写：发函缘由、函告事项、回复要求；标题、称谓、正文分层、署名与日期齐全（视文种而定）。',
          '6. 紧扣给定要素写实，未填项合理补全且不编造具体人名、机构、日期、数字；语言规范、条理清楚、篇幅适中。'],
    jiyao: ['5. 按纪要的规范体例写：会议概况、会议主要内容、议定事项、落实要求；标题、称谓、正文分层、署名与日期齐全（视文种而定）。',
          '6. 紧扣给定要素写实，未填项合理补全且不编造具体人名、机构、日期、数字；语言规范、条理清楚、篇幅适中。'],
    jihua: ['5. 按计划的规范体例写：计划背景与目标、主要任务、时间安排、保障措施；标题、称谓、正文分层、署名与日期齐全（视文种而定）。',
          '6. 紧扣给定要素写实，未填项合理补全且不编造具体人名、机构、日期、数字；语言规范、条理清楚、篇幅适中。'],
    zongjie: ['5. 按总结的规范体例写：工作概况、主要成绩与做法、存在问题、下一步计划；标题、称谓、正文分层、署名与日期齐全（视文种而定）。',
          '6. 紧扣给定要素写实，未填项合理补全且不编造具体人名、机构、日期、数字；语言规范、条理清楚、篇幅适中。'],
    jianbao: ['5. 按简报的规范体例写：简报导语、主要情况、典型经验／问题、下一步工作；标题、称谓、正文分层、署名与日期齐全（视文种而定）。',
          '6. 紧扣给定要素写实，未填项合理补全且不编造具体人名、机构、日期、数字；语言规范、条理清楚、篇幅适中。'],
    jianghua: ['5. 按讲话稿的规范体例写：开场称谓、讲话背景、主要内容、结束号召；标题、称谓、正文分层、署名与日期齐全（视文种而定）。',
          '6. 紧扣给定要素写实，未填项合理补全且不编造具体人名、机构、日期、数字；语言规范、条理清楚、篇幅适中。'],
    fangan: ['5. 按方案的规范体例写：方案背景与目标、工作内容与步骤、责任分工、保障措施；标题、称谓、正文分层、署名与日期齐全（视文种而定）。',
          '6. 紧扣给定要素写实，未填项合理补全且不编造具体人名、机构、日期、数字；语言规范、条理清楚、篇幅适中。'],
    diaocha: ['5. 按调查报告的规范体例写：调查概况、调查发现、原因分析、对策建议；标题、称谓、正文分层、署名与日期齐全（视文种而定）。',
          '6. 紧扣给定要素写实，未填项合理补全且不编造具体人名、机构、日期、数字；语言规范、条理清楚、篇幅适中。'],
    shuzhi: ['5. 按述职报告的规范体例写：述职概况、履职情况、存在不足、改进方向；标题、称谓、正文分层、署名与日期齐全（视文种而定）。',
          '6. 紧扣给定要素写实，未填项合理补全且不编造具体人名、机构、日期、数字；语言规范、条理清楚、篇幅适中。'],
    huiyijilu: ['5. 按会议记录的规范体例写：会议基本信息、会议议程、讨论发言、会议结论；标题、称谓、正文分层、署名与日期齐全（视文种而定）。',
          '6. 紧扣给定要素写实，未填项合理补全且不编造具体人名、机构、日期、数字；语言规范、条理清楚、篇幅适中。'],
    dashiji: ['5. 按大事记的规范体例写：时间范围、大事条目、说明；标题、称谓、正文分层、署名与日期齐全（视文种而定）。',
          '6. 紧扣给定要素写实，未填项合理补全且不编造具体人名、机构、日期、数字；语言规范、条理清楚、篇幅适中。'],
    gongkaixin: ['5. 按公开信的规范体例写：称谓与缘起、主要内容、倡议／说明、结语；标题、称谓、正文分层、署名与日期齐全（视文种而定）。',
          '6. 紧扣给定要素写实，未填项合理补全且不编造具体人名、机构、日期、数字；语言规范、条理清楚、篇幅适中。'],
    weiwenxin: ['5. 按慰问信的规范体例写：称谓与慰问缘由、慰问内容、祝愿结语；标题、称谓、正文分层、署名与日期齐全（视文种而定）。',
          '6. 紧扣给定要素写实，未填项合理补全且不编造具体人名、机构、日期、数字；语言规范、条理清楚、篇幅适中。'],
    ganxiexin: ['5. 按感谢信的规范体例写：称谓与事由、感谢内容、表态结语；标题、称谓、正文分层、署名与日期齐全（视文种而定）。',
          '6. 紧扣给定要素写实，未填项合理补全且不编造具体人名、机构、日期、数字；语言规范、条理清楚、篇幅适中。'],
    hexin: ['5. 按贺信的规范体例写：称谓与祝贺事由、祝贺内容、祝愿结语；标题、称谓、正文分层、署名与日期齐全（视文种而定）。',
          '6. 紧扣给定要素写实，未填项合理补全且不编造具体人名、机构、日期、数字；语言规范、条理清楚、篇幅适中。'],
    fugao: ['5. 按讣告的规范体例写：讣告事由、生平简介、治丧安排；标题、称谓、正文分层、署名与日期齐全（视文种而定）。',
          '6. 紧扣给定要素写实，未填项合理补全且不编造具体人名、机构、日期、数字；语言规范、条理清楚、篇幅适中。'],
    daoci: ['5. 按悼词的规范体例写：悼念缘由、生平回顾、评价与缅怀；标题、称谓、正文分层、署名与日期齐全（视文种而定）。',
          '6. 紧扣给定要素写实，未填项合理补全且不编造具体人名、机构、日期、数字；语言规范、条理清楚、篇幅适中。'],
    yindian: ['5. 按唁电的规范体例写：唁电缘由、慰问内容、结语；标题、称谓、正文分层、署名与日期齐全（视文种而定）。',
          '6. 紧扣给定要素写实，未填项合理补全且不编造具体人名、机构、日期、数字；语言规范、条理清楚、篇幅适中。'],
    qishi: ['5. 按启事的规范体例写：启事事由、启事内容、联系方式；标题、称谓、正文分层、署名与日期齐全（视文种而定）。',
          '6. 紧扣给定要素写实，未填项合理补全且不编造具体人名、机构、日期、数字；语言规范、条理清楚、篇幅适中。'],
    shengming: ['5. 按声明的规范体例写：声明缘由、声明内容、法律责任；标题、称谓、正文分层、署名与日期齐全（视文种而定）。',
          '6. 紧扣给定要素写实，未填项合理补全且不编造具体人名、机构、日期、数字；语言规范、条理清楚、篇幅适中。'],
    jieshaoxin: ['5. 按介绍信的规范体例写：致送单位、介绍事项、持信人信息、有效期限；标题、称谓、正文分层、署名与日期齐全（视文种而定）。',
          '6. 紧扣给定要素写实，未填项合理补全且不编造具体人名、机构、日期、数字；语言规范、条理清楚、篇幅适中。'],
    zhengmingxin: ['5. 按证明信的规范体例写：证明事由、证明内容、证明单位与日期；标题、称谓、正文分层、署名与日期齐全（视文种而定）。',
          '6. 紧扣给定要素写实，未填项合理补全且不编造具体人名、机构、日期、数字；语言规范、条理清楚、篇幅适中。'],
    pinshu: ['5. 按聘书的规范体例写：聘请缘由、聘请事项、聘请期限、落款；标题、称谓、正文分层、署名与日期齐全（视文种而定）。',
          '6. 紧扣给定要素写实，未填项合理补全且不编造具体人名、机构、日期、数字；语言规范、条理清楚、篇幅适中。'],
    qingjian: ['5. 按请柬的规范体例写：邀请事由、活动信息、邀请语；标题、称谓、正文分层、署名与日期齐全（视文种而定）。',
          '6. 紧扣给定要素写实，未填项合理补全且不编造具体人名、机构、日期、数字；语言规范、条理清楚、篇幅适中。'],
    tiaoju: ['5. 按条据的规范体例写：条据事由、条据内容、署名日期；标题、称谓、正文分层、署名与日期齐全（视文种而定）。',
          '6. 紧扣给定要素写实，未填项合理补全且不编造具体人名、机构、日期、数字；语言规范、条理清楚、篇幅适中。'],
    shouju: ['5. 按收据的规范体例写：收款事由、收款金额、落款；标题、称谓、正文分层、署名与日期齐全（视文种而定）。',
          '6. 紧扣给定要素写实，未填项合理补全且不编造具体人名、机构、日期、数字；语言规范、条理清楚、篇幅适中。'],
    qingjia: ['5. 按请假条的规范体例写：请假事由、请假时间、审批落款；标题、称谓、正文分层、署名与日期齐全（视文种而定）。',
          '6. 紧扣给定要素写实，未填项合理补全且不编造具体人名、机构、日期、数字；语言规范、条理清楚、篇幅适中。'],
    haibao: ['5. 按海报的规范体例写：活动主题、活动信息、宣传语；标题、称谓、正文分层、署名与日期齐全（视文种而定）。',
          '6. 紧扣给定要素写实，未填项合理补全且不编造具体人名、机构、日期、数字；语言规范、条理清楚、篇幅适中。'],
    biaoyu: ['5. 按标语的规范体例写：标语主题、备选标语、说明；标题、称谓、正文分层、署名与日期齐全（视文种而定）。',
          '6. 紧扣给定要素写实，未填项合理补全且不编造具体人名、机构、日期、数字；语言规范、条理清楚、篇幅适中。'],
    xuzhi: ['5. 按须知的规范体例写：须知事由、须知事项、注意事项；标题、称谓、正文分层、署名与日期齐全（视文种而定）。',
          '6. 紧扣给定要素写实，未填项合理补全且不编造具体人名、机构、日期、数字；语言规范、条理清楚、篇幅适中。'],
    zhangcheng: ['5. 按章程的规范体例写：章程总则、组织机构、成员权利义务、附则；标题、称谓、正文分层、署名与日期齐全（视文种而定）。',
          '6. 紧扣给定要素写实，未填项合理补全且不编造具体人名、机构、日期、数字；语言规范、条理清楚、篇幅适中。'],
    zhidu: ['5. 按制度的规范体例写：制度目的、适用范围、具体规定、附则；标题、称谓、正文分层、署名与日期齐全（视文种而定）。',
          '6. 紧扣给定要素写实，未填项合理补全且不编造具体人名、机构、日期、数字；语言规范、条理清楚、篇幅适中。'],
    shenqingshu: ['5. 按申请书的规范体例写：称谓与申请事由、申请事项、申请理由、结语落款；标题、称谓、正文分层、署名与日期齐全（视文种而定）。',
          '6. 紧扣给定要素写实，未填项合理补全且不编造具体人名、机构、日期、数字；语言规范、条理清楚、篇幅适中。'],
    changyishu: ['5. 按倡议书的规范体例写：称谓与倡议背景、倡议内容、号召结语；标题、称谓、正文分层、署名与日期齐全（视文种而定）。',
          '6. 紧扣给定要素写实，未填项合理补全且不编造具体人名、机构、日期、数字；语言规范、条理清楚、篇幅适中。'],
    yaoqinghan: ['5. 按邀请函的规范体例写：邀请事由、活动信息、邀请语与回执；标题、称谓、正文分层、署名与日期齐全（视文种而定）。',
          '6. 紧扣给定要素写实，未填项合理补全且不编造具体人名、机构、日期、数字；语言规范、条理清楚、篇幅适中。'],
    qingjian2: ['5. 按请柬的规范体例写：邀请事由、活动信息、邀请语；标题、称谓、正文分层、署名与日期齐全（视文种而定）。',
          '6. 紧扣给定要素写实，未填项合理补全且不编造具体人名、机构、日期、数字；语言规范、条理清楚、篇幅适中。'],
    qishi2: ['5. 按启事的规范体例写：启事事由、启事内容、联系方式；标题、称谓、正文分层、署名与日期齐全（视文种而定）。',
          '6. 紧扣给定要素写实，未填项合理补全且不编造具体人名、机构、日期、数字；语言规范、条理清楚、篇幅适中。'],
    shengming2: ['5. 按声明的规范体例写：声明缘由、声明内容、法律责任；标题、称谓、正文分层、署名与日期齐全（视文种而定）。',
          '6. 紧扣给定要素写实，未填项合理补全且不编造具体人名、机构、日期、数字；语言规范、条理清楚、篇幅适中。'],
    jieshao2: ['5. 按介绍信的规范体例写：致送单位、介绍事项、持信人信息、有效期限；标题、称谓、正文分层、署名与日期齐全（视文种而定）。',
          '6. 紧扣给定要素写实，未填项合理补全且不编造具体人名、机构、日期、数字；语言规范、条理清楚、篇幅适中。'],
    zhengming2: ['5. 按证明信的规范体例写：证明事由、证明内容、证明单位与日期；标题、称谓、正文分层、署名与日期齐全（视文种而定）。',
          '6. 紧扣给定要素写实，未填项合理补全且不编造具体人名、机构、日期、数字；语言规范、条理清楚、篇幅适中。'],
    ganxie2: ['5. 按感谢信的规范体例写：称谓与事由、感谢内容、表态结语；标题、称谓、正文分层、署名与日期齐全（视文种而定）。',
          '6. 紧扣给定要素写实，未填项合理补全且不编造具体人名、机构、日期、数字；语言规范、条理清楚、篇幅适中。'],
    weiwen2: ['5. 按慰问信的规范体例写：称谓与慰问缘由、慰问内容、祝愿结语；标题、称谓、正文分层、署名与日期齐全（视文种而定）。',
          '6. 紧扣给定要素写实，未填项合理补全且不编造具体人名、机构、日期、数字；语言规范、条理清楚、篇幅适中。'],
    biaoyang: ['5. 按表扬信的规范体例写：称谓与事由、表扬内容、学习号召；标题、称谓、正文分层、署名与日期齐全（视文种而定）。',
          '6. 紧扣给定要素写实，未填项合理补全且不编造具体人名、机构、日期、数字；语言规范、条理清楚、篇幅适中。'],
    jianyishu: ['5. 按建议书的规范体例写：称谓与建议背景、建议内容、结语落款；标题、称谓、正文分层、署名与日期齐全（视文种而定）。',
          '6. 紧扣给定要素写实，未填项合理补全且不编造具体人名、机构、日期、数字；语言规范、条理清楚、篇幅适中。'],
    qiuzhi: ['5. 按求职信的规范体例写：称谓与求职意向、个人情况、求职优势、结语落款；标题、称谓、正文分层、署名与日期齐全（视文种而定）。',
          '6. 紧扣给定要素写实，未填项合理补全且不编造具体人名、机构、日期、数字；语言规范、条理清楚、篇幅适中。'],
    cizhi: ['5. 按辞职信的规范体例写：辞职意向、辞职原因、工作交接、结语落款；标题、称谓、正文分层、署名与日期齐全（视文种而定）。',
          '6. 紧扣给定要素写实，未填项合理补全且不编造具体人名、机构、日期、数字；语言规范、条理清楚、篇幅适中。'],
    qingjia2: ['5. 按请假条的规范体例写：请假事由、请假时间、审批落款；标题、称谓、正文分层、署名与日期齐全（视文种而定）。',
          '6. 紧扣给定要素写实，未填项合理补全且不编造具体人名、机构、日期、数字；语言规范、条理清楚、篇幅适中。'],
    jietiao: ['5. 按借条的规范体例写：借款事由、借条内容、借期与落款；标题、称谓、正文分层、署名与日期齐全（视文种而定）。',
          '6. 紧扣给定要素写实，未填项合理补全且不编造具体人名、机构、日期、数字；语言规范、条理清楚、篇幅适中。'],
    qiantiao: ['5. 按欠条的规范体例写：欠款事由、欠条内容、落款；标题、称谓、正文分层、署名与日期齐全（视文种而定）。',
          '6. 紧扣给定要素写实，未填项合理补全且不编造具体人名、机构、日期、数字；语言规范、条理清楚、篇幅适中。'],
    shoutiao: ['5. 按收条的规范体例写：收款事由、收款金额、落款；标题、称谓、正文分层、署名与日期齐全（视文种而定）。',
          '6. 紧扣给定要素写实，未填项合理补全且不编造具体人名、机构、日期、数字；语言规范、条理清楚、篇幅适中。'],
    liuyantiao: ['5. 按留言条的规范体例写：称谓、留言内容、署名时间；标题、称谓、正文分层、署名与日期齐全（视文种而定）。',
          '6. 紧扣给定要素写实，未填项合理补全且不编造具体人名、机构、日期、数字；语言规范、条理清楚、篇幅适中。'],
    yanjiang: ['5. 按演讲稿的规范体例写：开场称谓、演讲背景、主体内容、结束号召；标题、称谓、正文分层、署名与日期齐全（视文种而定）。',
          '6. 紧扣给定要素写实，未填项合理补全且不编造具体人名、机构、日期、数字；语言规范、条理清楚、篇幅适中。'],
    zhuchi: ['5. 按主持词的规范体例写：开场白、议程串词、结束语；标题、称谓、正文分层、署名与日期齐全（视文种而定）。',
          '6. 紧扣给定要素写实，未填项合理补全且不编造具体人名、机构、日期、数字；语言规范、条理清楚、篇幅适中。'],
    kaimuci: ['5. 按开幕词的规范体例写：称谓与开幕事由、活动意义、宣布开幕；标题、称谓、正文分层、署名与日期齐全（视文种而定）。',
          '6. 紧扣给定要素写实，未填项合理补全且不编造具体人名、机构、日期、数字；语言规范、条理清楚、篇幅适中。'],
    bimuci: ['5. 按闭幕词的规范体例写：称谓与闭幕事由、活动回顾、宣布闭幕；标题、称谓、正文分层、署名与日期齐全（视文种而定）。',
          '6. 紧扣给定要素写实，未填项合理补全且不编造具体人名、机构、日期、数字；语言规范、条理清楚、篇幅适中。'],
    heci: ['5. 按贺词的规范体例写：称谓与祝贺事由、祝贺内容、祝愿结语；标题、称谓、正文分层、署名与日期齐全（视文种而定）。',
          '6. 紧扣给定要素写实，未填项合理补全且不编造具体人名、机构、日期、数字；语言规范、条理清楚、篇幅适中。'],
    daoci2: ['5. 按悼词的规范体例写：悼念缘由、生平回顾、评价与缅怀；标题、称谓、正文分层、署名与日期齐全（视文种而定）。',
          '6. 紧扣给定要素写实，未填项合理补全且不编造具体人名、机构、日期、数字；语言规范、条理清楚、篇幅适中。'],
    riji: ['5. 按日记的规范体例写：日期天气、记事内容、感想；标题、称谓、正文分层、署名与日期齐全（视文种而定）。',
          '6. 紧扣给定要素写实，未填项合理补全且不编造具体人名、机构、日期、数字；语言规范、条理清楚、篇幅适中。'],
    dushubiji: ['5. 按读书笔记的规范体例写：书目信息、内容摘要、心得体会；标题、称谓、正文分层、署名与日期齐全（视文种而定）。',
          '6. 紧扣给定要素写实，未填项合理补全且不编造具体人名、机构、日期、数字；语言规范、条理清楚、篇幅适中。'],
    duilian: ['5. 按对联的规范体例写：主题、上联、下联、横批；标题、称谓、正文分层、署名与日期齐全（视文种而定）。',
          '6. 紧扣给定要素写实，未填项合理补全且不编造具体人名、机构、日期、数字；语言规范、条理清楚、篇幅适中。'],
    jianli: ['5. 按简历的规范体例写：基本信息、教育背景、工作经历、技能与荣誉；标题、称谓、正文分层、署名与日期齐全（视文种而定）。',
          '6. 紧扣给定要素写实，未填项合理补全且不编造具体人名、机构、日期、数字；语言规范、条理清楚、篇幅适中。'],
    zizhuo: ['5. 按自荐信的规范体例写：称谓与自荐意向、个人优势、结语落款；标题、称谓、正文分层、署名与日期齐全（视文种而定）。',
          '6. 紧扣给定要素写实，未填项合理补全且不编造具体人名、机构、日期、数字；语言规范、条理清楚、篇幅适中。']
  };

  function aiSystem(k, sub){
    var ex = (AI_EXTRA[k] || []).slice();
    if (k === 'dz') {
      var st = dzStyleOf(sub);
      ex = ex.concat(st.ai || []);
    }
    return AI_COMMON.concat(ex).join('\n');
  }

  var FIELD_LABEL = {
    'f-c-title':'主题/标题', 'f-c-sub':'文种/体裁', 'f-c-style':'风格基调', 'f-c-len':'篇幅',
    'f-c-aud':'对象/读者', 'f-c-role':'人物/机关', 'f-c-key':'核心内容', 'f-c-sign':'署名'
  };

  /* 专用字段的标签随文体而变，从 labelMap[k] 取，避免把「韵脚」写成「韵部」 */
  function extLabel(k, id){
    var lm = labelMap[k] || {};
    var key = id.replace('f-c-','');
    return lm[key] || FIELD_LABEL[id] || key;
  }

  function aiFactsText(k, g) {
    var order = ['f-c-title','f-c-sub','f-c-style','f-c-len','f-c-aud','f-c-role','f-c-key','f-c-sign','f-c-x1','f-c-x2','f-c-x3','f-c-x4'];
    var unusedIds = unused[k] || [];
    var rows = [];
    if (k === 'dz') {
      var st = dzStyleOf(g('f-c-dzstyle'));
      rows.push('· 段子风格：' + st.n + '（' + st.desc + '）');
    }
    order.forEach(function(id){
      if (unusedIds.indexOf(id) >= 0) return;
      var val = g(id);
      if (val) rows.push('· ' + extLabel(k, id) + '：' + val);
    });
    return rows.join('\n') || '（未填具体要素，请据骨架合理创作）';
  }

  global.CreativeDraft = {
    TYPES: TYPES, DZ_STYLES: DZ_STYLES, labelMap: labelMap, unused: unused, BUILD: BUILD,
    base: base, aiSystem: aiSystem, aiFactsText: aiFactsText, TODO: TODO
  };
})(window);
