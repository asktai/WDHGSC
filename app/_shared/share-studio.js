/* 文档合规审查助手 · 分享物料工坊（照竹小苗 V2.28.7 分享模块复刻）
   出图引擎：5 规格 × 6 配色 × 4 套文案，九图第 5 张放码；二维码纯白底黑码。
   二维码用本站 qrcode-generator（离线）；技能包直接下载现成 zip。 */
(function(){
    'use strict';
    var SHARE_URL = 'https://doc-review-web.app.workbuddy.host/?sharecode=FG2OQ3NWPK';
    var SHARE_BACKUP = 'https://asktai.github.io/WDHGSC/';
    var AUTHOR = '胡皓';
    var AI_FREE = 3;
    var ZIP_URL = '../downloads/doc-compliance-review.zip';
    var FONT_STACK = '"PingFang SC","Hiragino Sans GB","Microsoft YaHei","Noto Sans SC","Source Han Sans SC",sans-serif';
    var $ = function(id){ return document.getElementById(id); };
    function ver(){ try{ return (typeof APP_INFO !== 'undefined' && APP_INFO.version) ? APP_INFO.version : 'v2.0.3'; }catch(e){ return 'v2.0.3'; } }
    function fnt(size, weight){ return (weight || 400) + ' ' + Math.round(size) + 'px ' + FONT_STACK; }
    function esc(x){ return String(x == null ? '' : x).replace(/[&<>"]/g, function(c){ return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]; }); }

    /* ================= 色轴 6 套（每套深 dark / 浅 light 两版底；main = 单图用哪版） ================= */
    var SCHEMES = {
        bamboo: { name: '竹青', main: 'light',
            light: { bg1:'#F7FCF8', bg2:'#E4F3E8', fg:'#1B3A25', sub:'#4F6A5A', acc:'#2F9E44', mute:'#7C8F84', line:'#CFE6D3', ring:'#DCEEE0' },
            dark:  { bg1:'#17402A', bg2:'#0C2618', fg:'#F0F8F2', sub:'#B7D6C1', acc:'#8FD9A0', mute:'#87A895', line:'#2C5A40', ring:'#28553C' } },
        navy: { name: '深底金', main: 'dark',
            dark:  { bg1:'#1D2C47', bg2:'#0B1322', fg:'#F2EEE6', sub:'#A9B1C0', acc:'#E3B25E', mute:'#808CA0', line:'#2A3852', ring:'#243350' },
            light: { bg1:'#FFFBF2', bg2:'#F5EAD4', fg:'#2B2519', sub:'#6E6450', acc:'#A9781F', mute:'#A3957C', line:'#E8DCC3', ring:'#EEE2C8' } },
        china: { name: '青花瓷', main: 'light',
            light: { bg1:'#FBFDFF', bg2:'#E4EEF8', fg:'#1B2A3A', sub:'#4F6176', acc:'#2E5E8C', mute:'#8292A4', line:'#D3E0EE', ring:'#D9E5F2' },
            dark:  { bg1:'#1E4468', bg2:'#10263F', fg:'#F3F8FD', sub:'#BFD5EA', acc:'#A9CCF0', mute:'#8FAACC', line:'#2C557C', ring:'#2A5178' } },
        jade: { name: '墨玉', main: 'dark',
            dark:  { bg1:'#152720', bg2:'#09110D', fg:'#E9F1EB', sub:'#9CB2A5', acc:'#7FBF9A', mute:'#76907F', line:'#20362B', ring:'#1E3329' },
            light: { bg1:'#F3F8F4', bg2:'#E1EEE6', fg:'#1B2B22', sub:'#506356', acc:'#3F7A57', mute:'#83978A', line:'#CCE0D3', ring:'#D7E9DE' } },
        sand: { name: '暖砂', main: 'light',
            light: { bg1:'#FCF7EC', bg2:'#F0E4CE', fg:'#2C261E', sub:'#6B604F', acc:'#A9764B', mute:'#9C8E79', line:'#E4D6BE', ring:'#EADFCB' },
            dark:  { bg1:'#3E3124', bg2:'#201811', fg:'#F8F1E5', sub:'#D2C2AB', acc:'#E3B47C', mute:'#A99A85', line:'#54412F', ring:'#4A3A2A' } },
        pine: { name: '松烟', main: 'dark',
            dark:  { bg1:'#261D18', bg2:'#0D0A08', fg:'#F2EAE4', sub:'#B9AAA0', acc:'#E08A4B', mute:'#93837A', line:'#3C2D25', ring:'#36281F' },
            light: { bg1:'#F7F2ED', bg2:'#E9DFD6', fg:'#2A211C', sub:'#655850', acc:'#B5561F', mute:'#9A8B80', line:'#DCCFC4', ring:'#E4D8CE' } }
    };
    var SCHEME_IDS = ['bamboo','navy','china','jade','sand','pine'];

    /* ================= 文轴 4 套：海报文案 + 九格骨架（第 5 格 = 二维码） ================= */
    var STYLES = {
        A: { name: 'A 说明书式',
            kicker: '文档合规审查助手AI合同 · 说明书',
            title: '合同里的坑，逐条摊开给你看',
            sub: '审合同 · 写合同 · 查法规 · 算金额 · 问AI',
            bullets: ['159 条通用规则 + 10 个行业库逐条过', '风险三色分级，每条给依据和改法', '不开 AI 时正文不出本机'],
            slides: [
                ['合同里的坑，逐条摊开给你看', '审合同 · 写合同 · 查法规 · 算金额 · 问AI'],
                ['卡在哪', '看得头大、抓不住重点\n怕漏了关键条款就签了字'],
                ['是什么', '文档合规审查助手AI合同\n一个网页把合同逐条审清楚'],
                ['怎么用', '① 粘贴合同或上传文件\n② 逐条看风险三色与依据\n③ 按改法谈判，或批量校稿'],
                ['扫码打开网页版', '免费 · 不装东西 · 手机电脑都能用\n打开就能审'],
                ['还能做什么', '写合同：六类骨架填要素\n问AI：条款拿不准直接说人话'],
                ['产出', '逐条审查报告 · 风险三色\n改法建议 · 可导 Word/PDF'],
                ['边界', '给的是辅助，不替你判断\n签不签仍在人；产出须律师复核'],
                ['文档合规审查助手AI合同', '网页版打开即用 · 作者：胡皓']
            ] },
        B: { name: 'B 叙述式',
            kicker: '写给每次签合同前来不及细看的人',
            title: '签合同前，先让条款自己说话',
            sub: '粘贴进去，风险一条条摊开，依据和改法都在旁边',
            bullets: ['159 条规则 + 10 个行业库逐条过', '风险三色分级，一眼看清轻重', '不开 AI 时正文不出本机'],
            slides: [
                ['签合同前，先让条款自己说话', '粘贴进去，风险一条条摊开'],
                ['那份合同', '密密麻麻十几页\n从头看到尾，还是怕漏了什么'],
                ['后来换了个办法', '打开文档合规审查助手\n把合同粘进去，逐条过一遍'],
                ['它就一条条告诉你', '这条风险几星、依据是什么\n怎么改都写在旁边'],
                ['扫码打开网页版', '免费 · 不装东西 · 手机电脑都能用'],
                ['不止能审', '写合同：六类骨架填要素\n问AI：拿不准的直接说人话'],
                ['省下来的时间', '不用逐字抠，也少一点踩坑\n校稿还能按蓝色本一键对齐'],
                ['把话说在前头', '给的是辅助，不替你判断\n产出须律师复核；不开AI正文不出本机'],
                ['文档合规审查助手AI合同', '网页版打开即用 · 作者：胡皓']
            ] },
        C: { name: 'C 夸张式',
            kicker: '合同审查 · 免费免安装',
            title: '还在逐字抠合同？停！',
            sub: '一个网页：审合同 · 写合同 · 查法规 · 算金额 · 问AI',
            bullets: ['159 条规则 + 10 个行业库，风险三色', '逐条给依据、给改法', '不开 AI 时正文不出本机'],
            slides: [
                ['还在逐字抠合同？停！', '一个网页，把合同逐条审清楚'],
                ['十几页密密麻麻', '看到眼花，还是怕漏关键条款'],
                ['它一条条帮你过', '159 条规则 + 10 个行业库\n风险分三色，轻重一眼看清'],
                ['不止指出问题', '每条都给依据和改法\n谈判时照着说就行'],
                ['扫码打开网页版', '免费 · 不装东西 · 手机电脑都能用'],
                ['还有 AI 助手坐镇', '写合同、问条款、查法规、算金额\n一个网页全包了'],
                ['隐私也说清楚', '不开 AI 时正文不出本机\n开 AI 只发往你自己填的服务商'],
                ['吹到这里为止', '给的是辅助，不替你判断\n签不签仍在人；产出须律师复核'],
                ['文档合规审查助手AI合同', '免费免安装 · 打开就能审']
            ] },
        D: { name: 'D 短句式',
            kicker: '文档合规审查助手AI合同',
            title: '审｜写｜查｜算｜问',
            sub: '合同与商务文档的合规审查助手',
            bullets: ['159 条规则 + 10 个行业库', '风险三色 · 逐条依据与改法', '不开 AI 正文不出本机'],
            slides: [
                ['文档合规审查助手AI合同', '审 · 写 · 查 · 算 · 问\n免费免安装'],
                ['痛点', '逐字抠 · 怕漏条款 · 抓不住重点'],
                ['是什么', '合同逐条审查网页版\n159 条规则 + 10 个行业库'],
                ['怎么用', '粘贴合同 → 逐条看风险 → 按改法谈判'],
                ['扫码打开网页版', '免费 · 不装东西 · 打开即用'],
                ['亮点', '风险三色 · 逐条依据与改法\n问AI · 批量校稿'],
                ['隐私', '不开 AI 正文不出本机\n开 AI 只发自己填的服务商'],
                ['边界', '辅助不替判断 · 产出须律师复核'],
                ['文档合规审查助手AI合同', '作者：胡皓 · 网页版打开即用']
            ] }
    };

    var COPIES = {
        A: { name: 'A 说明书式', hint: '平铺：是什么 / 能做什么 / 怎么走 / 边界 · 建议第 2 发（3 天后）', text: [
            '【文档合规审查助手AI合同 · 说明书】',
            '合同与商务文档的合规审查助手，一个网页就能用。',
            '',
            '· 能做什么',
            '  逐条审查：159 条通用规则 + 10 个行业库，风险三色分级，每条给依据和改法',
            '  写合同：六类骨架填要素出草案，缺什么标什么，不编造金额和当事人',
            '  查法规：27 部法 1442 条原文本地检索；算金额：45 个计算项',
            '  问AI：条款拿不准直接说人话，可把审查结果逐条解释、提改法、另提疑点',
            '  （免费每天 3 次；用完可填自己的 API 继续问）',
            '',
            '· 怎么用',
            '  打开网页 → 粘贴合同或上传文件 → 逐条看风险 → 按改法谈判 / 批量校稿',
            '',
            '· 边界',
            '  给的是辅助，不替你判断；产出须经执业律师复核，法条自行核验；',
            '  不开 AI 时正文不出本机。个人使用免费，商业使用须书面授权。',
            '',
            '👉 网页版（免费免安装，手机电脑都能用）：' + SHARE_URL,
            '👉 备用入口：' + SHARE_BACKUP,
            '🤖 WorkBuddy 技能：装进 WorkBuddy，说「审查这份合同」就能用。'
        ].join('\n') },
        B: { name: 'B 叙述式', hint: '第二人称讲故事 · 首发主推 · 先发这套', text: [
            '【文档合规审查助手AI合同】签合同前，先让条款自己说话',
            '每次拿到十几页的合同，从头看到尾还是怕漏了关键条款——这种感觉，懂的都懂。',
            '后来我换了个办法：打开「文档合规审查助手」，把合同粘进去，它逐条过一遍——这条风险几星、依据是什么、怎么改，都写在旁边。不用逐字抠，也少一点踩坑。',
            '不止能审：写合同按六类骨架填要素，查法规本地检索 27 部法，算金额有 45 个计算项；条款拿不准就问 AI（免费每天 3 次，用完也能填自己的 API）。',
            '最要紧的一句：不开 AI 时正文不出本机；开了也只发往你自己填的服务商。',
            '👉 网页版：' + SHARE_URL,
            '👉 备用入口：' + SHARE_BACKUP,
            '🤖 WorkBuddy 技能：装进 WorkBuddy，说「审查这份合同」就能用。',
            '（给的是辅助，不替你判断；产出须律师复核；个人使用免费，商业使用须书面授权。）'
        ].join('\n') },
        C: { name: 'C 夸张式', hint: '短句、命令式；末格自我收敛「吹到这里为止」 · 建议第 3 发（1 周后）', text: [
            '【文档合规审查助手AI合同】还在逐字抠合同？停！🛑',
            '一个网页，把「审合同、写合同、查法规、算金额、问AI」全包了：',
            '✅ 159 条通用规则 + 10 个行业库，风险三色分级，轻重一眼看清',
            '✅ 每条都给依据和改法，谈判时照着说',
            '✅ 写合同六类骨架、查法规 27 部法、算金额 45 项',
            '✅ AI 助手：条款拿不准直接说人话（免费每天 3 次，可配自己的 API）',
            '✅ 不开 AI 时正文不出本机；开了只发自己填的服务商',
            '三步：打开网页 → 粘贴合同 → 逐条看风险与改法。免费免安装，手机电脑都能用。',
            '吹到这里为止：给的是辅助，不替你判断；产出须律师复核，法条自行核验；个人使用免费，商业使用须书面授权。',
            '👉 现在就去试：' + SHARE_URL,
            '👉 备用入口：' + SHARE_BACKUP,
            '🤖 WorkBuddy 技能：装进 WorkBuddy，说「审查这份合同」就能用。'
        ].join('\n') },
        D: { name: 'D 短句式', hint: '清单体一行一条 · 随时私聊 / 群发；不占朋友圈版面', text: [
            '【文档合规审查助手AI合同】',
            '合同与商务文档的合规审查助手 · 免费免安装',
            '逐条审查：159 条规则 + 10 个行业库 · 风险三色',
            '每条给依据和改法 · 可批量校稿',
            '写合同 · 查法规 · 算金额 · 问AI（免费每天 3 次）',
            '不开 AI 正文不出本机 · 开了只发自己填的服务商',
            '👉 网页版：' + SHARE_URL,
            '👉 备用入口：' + SHARE_BACKUP,
            '🤖 WorkBuddy 技能：装进 WorkBuddy，说「审查这份合同」',
            '（给的是辅助不替判断 · 产出须律师复核 · 个人免费商用授权）'
        ].join('\n') }
    };

    var COPY_ORDER = ['A','B','C','D'];

    /* ================= 图轴 5 类 ================= */
    var FORMATS = {
        fang:  { cn: '方图',     w: 1080, h: 1080, n: 1 },
        shu:   { cn: '竖图',     w: 1080, h: 1920, n: 1 },
        grid1: { cn: '九格总览', w: 2160, h: 2160, n: 1 },
        nine:  { cn: '九图',     w: 1080, h: 1080, n: 9 },
        ninev: { cn: '竖版九图', w: 1080, h: 1440, n: 9 }
    };
    var FMT_IDS = ['fang','shu','grid1','nine','ninev'];

    /* ================= canvas 绘制工具 ================= */
    function mkCanvas(W, H){ var c = document.createElement('canvas'); c.width = W; c.height = H; return c; }
    function paintBg(c, W, H, pal){
        var g = c.createLinearGradient(0, 0, 0, H);
        g.addColorStop(0, pal.bg1); g.addColorStop(1, pal.bg2);
        c.fillStyle = g; c.fillRect(0, 0, W, H);
    }
    function paintRing(c, W, H, pal, u){
        c.save();
        c.strokeStyle = pal.ring; c.lineWidth = Math.max(1.5, 3 * u);
        c.beginPath();
        c.ellipse(W * 0.86, H * 0.06, W * 0.34, H * 0.24, 0, 0, Math.PI * 2);
        c.stroke();
        c.restore();
    }
    function roundRectPath(c, x, y, w, h, r){
        r = Math.min(r, w / 2, h / 2);
        c.moveTo(x + r, y);
        c.arcTo(x + w, y, x + w, y + h, r);
        c.arcTo(x + w, y + h, x, y + h, r);
        c.arcTo(x, y + h, x, y, r);
        c.arcTo(x, y, x + w, y, r);
        c.closePath();
    }
    function roundRectFill(c, x, y, w, h, r){
        c.beginPath(); roundRectPath(c, x, y, w, h, r); c.fill();
    }
    function wrapLines(c, text, maxW){
        var out = [];
        String(text).split('\n').forEach(function(para){
            var cur = '';
            for(var i = 0; i < para.length; i++){
                var ch = para.charAt(i);
                if(cur && c.measureText(cur + ch).width > maxW){ out.push(cur); cur = ch; }
                else{ cur += ch; }
            }
            out.push(cur);
        });
        return out;
    }
    function posterTitleLines(c, text, baseSize, maxW){
        var size = baseSize;
        c.font = fnt(size, 800);
        if(c.measureText(text).width <= maxW) return { size: size, lines: [text] };
        var i;
        if(text.indexOf('，') >= 0){
            var parts = text.split('，'), cand = [];
            for(i = 0; i < parts.length; i++){ cand.push(i < parts.length - 1 ? parts[i] + '，' : parts[i]); }
            var fits = function(sz){
                c.font = fnt(sz, 800);
                for(var k = 0; k < cand.length; k++){ if(c.measureText(cand[k]).width > maxW) return false; }
                return true;
            };
            while(size > 60 && !fits(size)) size -= 4;
            if(fits(size)) return { size: size, lines: cand };
        }
        var s2 = baseSize;
        while(s2 > 70){
            c.font = fnt(s2, 800);
            if(c.measureText(text).width <= maxW) break;
            s2 -= 4;
        }
        c.font = fnt(s2, 800);
        if(c.measureText(text).width <= maxW) return { size: s2, lines: [text] };
        return { size: s2, lines: wrapLines(c, text, maxW) };
    }

    /* ================= 二维码（永远纯白底、纯黑码） ================= */
    var QR_CACHE = {}, qrLoading = null;
    function ensureQRCode(){
        if(typeof QRCode !== 'undefined') return Promise.resolve();
        if(qrLoading) return qrLoading;
        qrLoading = new Promise(function(resolve, reject){
            try{
                if(typeof loadScriptOnce === 'function' && typeof CDN_SRC !== 'undefined'){
                    loadScriptOnce(CDN_SRC.qrcode[0], 'qrcode', CDN_SRC.qrcode.slice(1)).then(function(){ resolve(); }).catch(function(e){ qrLoading = null; reject(e); });
                }else{ reject(new Error('二维码组件不可用')); }
            }catch(e){ qrLoading = null; reject(e); }
        });
        return qrLoading;
    }
    function qrInnerFor(box){ return box - 2 * Math.round(box * 0.055); }
    function getQR(px){
        px = Math.round(px);
        if(QR_CACHE[px]) return Promise.resolve(QR_CACHE[px]);
        try{
            if(typeof qrcode !== 'function') throw new Error('二维码库未加载');
            var q = qrcode(0, 'M'); q.addData(SHARE_URL); q.make();
            var n = q.getModuleCount(), qz = 4;
            var cell = Math.max(1, Math.floor(px / (n + qz * 2)));
            var side = (n + qz * 2) * cell;
            var cv = document.createElement('canvas'); cv.width = side; cv.height = side;
            var c = cv.getContext('2d'); c.fillStyle = '#FFFFFF'; c.fillRect(0,0,side,side);
            c.fillStyle = '#111111';
            for(var r=0;r<n;r++) for(var col=0;col<n;col++){
                if(q.isDark(r,col)) c.fillRect((col+qz)*cell,(r+qz)*cell,cell,cell);
            }
            QR_CACHE[px] = cv; return Promise.resolve(cv);
        }catch(e){ return Promise.reject(e); }
    }
    function drawQrPlate(c, x, y, box, pal, u, qr){
        c.save();
        c.beginPath(); roundRectPath(c, x, y, box, box, Math.round(box * 0.08));
        c.fillStyle = '#ffffff'; c.fill();
        c.lineWidth = Math.max(1, Math.round(2 * u)); c.strokeStyle = pal.line; c.stroke();
        c.restore();
        if(qr){
            c.drawImage(qr, x + Math.round((box - qr.width) / 2), y + Math.round((box - qr.height) / 2));
        }
    }
    function drawFooter(c, W, H, pad, pal, u, size){
        var fy = H - pad - Math.round(size * 1.1);
        c.save();
        c.strokeStyle = pal.line; c.lineWidth = Math.max(1, Math.round(2 * u));
        c.beginPath(); c.moveTo(pad, fy - Math.round(15 * u)); c.lineTo(W - pad, fy - Math.round(15 * u)); c.stroke();
        c.textBaseline = 'top';
        c.font = fnt(size, 400); c.fillStyle = pal.mute;
        c.textAlign = 'left'; c.fillText('作者：' + AUTHOR, pad, fy);
        c.textAlign = 'right'; c.fillText('网页版 ' + ver(), W - pad, fy);
        c.restore();
    }

    /* ================= 单图（方版 / 竖版） ================= */
    function renderPoster(fmt, styleKey, schemeKey, qr){
        var st = STYLES[styleKey], sch = SCHEMES[schemeKey], pal = sch[sch.main];
        var W = FORMATS[fmt].w, H = FORMATS[fmt].h, u = W / 1080;
        var cv = mkCanvas(W, H), c = cv.getContext('2d');
        c.textBaseline = 'top';
        paintBg(c, W, H, pal); paintRing(c, W, H, pal, u);
        var pad = Math.round(72 * u);
        var hdrY = Math.round((fmt === 'fang' ? 64 : 84) * u);
        c.font = fnt(30 * u, 800); c.fillStyle = pal.acc; c.textAlign = 'left';
        c.fillText(st.kicker, pad, hdrY);
        c.font = fnt(24 * u, 400); c.fillStyle = pal.mute; c.textAlign = 'right';
        c.fillText('合同与商务文档 · 合规审查助手', W - pad, hdrY + Math.round(4 * u));
        c.textAlign = 'left';
        var ftSize = Math.round(23 * u);
        var footerTop = H - pad - Math.round(ftSize * 1.1) - Math.round(15 * u);
        var qrBox = Math.round((fmt === 'fang' ? 252 : 330) * u);
        var qrY = footerTop - Math.round(30 * u) - qrBox;
        var maxw = W - 2 * pad;
        var top = hdrY + Math.round(96 * u);
        var avail = (qrY - Math.round(14 * u)) - top;
        var baseTitle = Math.round((fmt === 'fang' ? 88 : 112) * u);
        var baseSub = Math.round((fmt === 'fang' ? 34 : 42) * u);
        var baseB = Math.round((fmt === 'fang' ? 33 : 40) * u);

        function measure(s, tight){
            var tSize = Math.round(baseTitle * s), subSize = Math.round(baseSub * s), bSize = Math.round(baseB * s);
            var gap1 = Math.round((fmt === 'fang' ? 24 : 34) * u * s * (tight ? 0.6 : 1));
            var gap2 = Math.round((fmt === 'fang' ? 54 : 88) * u * s * (tight ? 0.45 : 1));
            var bGap = Math.round((fmt === 'fang' ? 15 : 26) * u * s * (tight ? 0.55 : 1));
            var bIndent = Math.round(38 * u * s);
            var tInfo = posterTitleLines(c, st.title, tSize, maxw);
            c.font = fnt(subSize, 400);
            var sl = wrapLines(c, st.sub, maxw);
            c.font = fnt(bSize, 400);
            var blList = st.bullets.map(function(b){ return wrapLines(c, b, maxw - bIndent); });
            var tlh = Math.round(tInfo.size * 1.24), slh = Math.round(subSize * 1.52), bLh = Math.round(bSize * 1.5);
            var bulletsH = 0;
            blList.forEach(function(bl){ bulletsH += bl.length * bLh + bGap; });
            bulletsH -= bGap;
            var contentH = tInfo.lines.length * tlh + gap1 + sl.length * slh + gap2 + bulletsH;
            return { tInfo: tInfo, sl: sl, blList: blList, tSize: tInfo.size, subSize: subSize, bSize: bSize,
                     gap1: gap1, gap2: gap2, bGap: bGap, bIndent: bIndent, tlh: tlh, slh: slh, bLh: bLh, contentH: contentH };
        }

        /* 自适应：放不下先收紧间距（不缩字）；仍放不下再整体缩字（0.95 → 0.70），保证不压到二维码牌 */
        var L = measure(1, false);
        if(L.contentH > avail){
            var L2 = measure(1, true);
            if(L2.contentH <= avail){ L = L2; }
            else{
                for(var s = 0.95; s >= 0.699; s -= 0.05){
                    L = measure(s, true);
                    if(L.contentH <= avail) break;
                }
            }
        }

        var y = top + Math.max(0, (avail - L.contentH) / 2);
        c.font = fnt(L.tSize, 800); c.fillStyle = pal.fg;
        L.tInfo.lines.forEach(function(ln){ c.fillText(ln, pad, y); y += L.tlh; });
        y += L.gap1;
        c.font = fnt(L.subSize, 400); c.fillStyle = pal.sub;
        L.sl.forEach(function(ln){ c.fillText(ln, pad, y); y += L.slh; });
        y += L.gap2;
        c.font = fnt(L.bSize, 400);
        var dotR = Math.max(3, Math.round(7 * u * (L.bSize / baseB)));
        L.blList.forEach(function(bl){
            c.fillStyle = pal.acc;
            c.beginPath(); c.arc(pad + Math.round(11 * u), y + Math.round(L.bSize * 0.52), dotR, 0, Math.PI * 2); c.fill();
            c.fillStyle = pal.fg;
            bl.forEach(function(ln){ c.fillText(ln, pad + L.bIndent, y); y += L.bLh; });
            y += L.bGap;
        });
        drawQrPlate(c, pad, qrY, qrBox, pal, u, qr);
        var cx = pad + qrBox + Math.round(34 * u);
        var c1 = Math.round((fmt === 'fang' ? 42 : 52) * u), c2 = Math.round((fmt === 'fang' ? 27 : 33) * u), c3 = Math.round((fmt === 'fang' ? 22 : 26) * u);
        var cy = qrY + Math.round((fmt === 'fang' ? 22 : 36) * u);
        c.textAlign = 'left';
        c.font = fnt(c1, 800); c.fillStyle = pal.acc; c.fillText('扫码打开网页版', cx, cy);
        cy += Math.round(c1 * 1.42);
        c.font = fnt(c2, 400); c.fillStyle = pal.sub; c.fillText('免费 · 免安装 · 手机电脑都能用', cx, cy);
        cy += Math.round(c2 * 1.72);
        c.font = fnt(c3, 400); c.fillStyle = pal.mute; c.fillText('备用站 ' + SHARE_BACKUP, cx, cy);
        drawFooter(c, W, H, pad, pal, u, ftSize);
        return cv;
    }

    /* ================= 九格（方 1080² / 竖版 1080×1440 / 总览 720² 格） ================= */
    function renderSlide(W, H, idx, styleKey, schemeKey, qr){
        var st = STYLES[styleKey], sch = SCHEMES[schemeKey];
        var pal = (idx % 2 === 0) ? sch.dark : sch.light;   /* 1 深 2 浅 3 深… */
        var u = W / 1080, pad = Math.round(72 * u);
        var cv = mkCanvas(W, H), c = cv.getContext('2d');
        c.textBaseline = 'top';
        paintBg(c, W, H, pal); paintRing(c, W, H, pal, u);
        var hy = Math.round(H * 0.056);
        c.textAlign = 'left'; c.font = fnt(26 * u, 800); c.fillStyle = pal.acc;
        c.fillText(('0' + (idx + 1)).slice(-2) + ' / 09', pad, hy);
        c.textAlign = 'right'; c.font = fnt(24 * u, 400); c.fillStyle = pal.mute;
        c.fillText('文档合规审查助手AI合同', W - pad, hy + Math.round(2 * u));
        c.textAlign = 'left';
        var top = hy + Math.round(96 * u);
        var ftSize = Math.round(21 * u);
        var footerTop = H - pad - Math.round(ftSize * 1.1) - Math.round(14 * u);
        var bottom = footerTop - Math.round(26 * u);
        var tText = st.slides[idx][0], sText = st.slides[idx][1];
        var y, i, ln;
        if(idx === 4){
            var tS = Math.round((H === W ? 58 : 64) * u), sS = Math.round(31 * u);
            var ft = fnt(tS, 800), fs = fnt(sS, 400);
            c.font = ft; var tl = wrapLines(c, tText, W - 2 * pad);
            c.font = fs; var sl = wrapLines(c, sText, W - 2 * pad);
            var tlh = Math.round(tS * 1.3), slh = Math.round(sS * 1.66);
            var box = Math.round(400 * u);
            var total = tl.length * tlh + Math.round(34 * u) + box + Math.round(28 * u) + sl.length * slh;
            y = top + Math.max(0, (bottom - top - total) / 2);
            c.font = ft; c.fillStyle = pal.fg; c.textAlign = 'center';
            for(i = 0; i < tl.length; i++){ c.fillText(tl[i], W / 2, y); y += tlh; }
            y += Math.round(34 * u);
            c.textAlign = 'left';
            drawQrPlate(c, Math.round((W - box) / 2), y, box, pal, u, qr);
            y += box + Math.round(28 * u);
            c.font = fs; c.fillStyle = pal.sub; c.textAlign = 'center';
            for(i = 0; i < sl.length; i++){ c.fillText(sl[i], W / 2, y); y += slh; }
            c.textAlign = 'left';
        }else{
            var tSz = Math.round((H === W ? 74 : 80) * u), sSz = Math.round((H === W ? 33 : 36) * u);
            var ft2 = fnt(tSz, 800), fs2 = fnt(sSz, 400);
            var maxw = W - 2 * pad;
            c.font = ft2; var tl2 = wrapLines(c, tText, maxw);
            c.font = fs2; var sl2 = wrapLines(c, sText, maxw);
            var tlh2 = Math.round(tSz * 1.27), slh2 = Math.round(sSz * 1.62);
            var barW = Math.round(64 * u), barH = Math.max(4, Math.round(7 * u));
            var total2 = barH + Math.round(28 * u) + tl2.length * tlh2 + Math.round(38 * u) + sl2.length * slh2;
            y = top + Math.max(0, (bottom - top - total2) / 2);
            c.fillStyle = pal.acc;
            roundRectFill(c, pad, y, barW, barH, barH / 2);
            y += barH + Math.round(28 * u);
            c.font = ft2; c.fillStyle = pal.fg;
            for(i = 0; i < tl2.length; i++){ c.fillText(tl2[i], pad, y); y += tlh2; }
            y += Math.round(38 * u);
            c.font = fs2; c.fillStyle = pal.sub;
            for(i = 0; i < sl2.length; i++){ c.fillText(sl2[i], pad, y); y += slh2; }
        }
        drawFooter(c, W, H, pad, pal, u, ftSize);
        return cv;
    }

    function baseName(fmt, schemeKey, copyKey){
        return '文档合规审查助手-分享图-' + FORMATS[fmt].cn + '-' + SCHEMES[schemeKey].name + '-' + copyKey;
    }
    function renderAll(fmt, schemeKey, copyKey){
        var F = FORMATS[fmt];
        if(!F) return Promise.reject(new Error('未知规格：' + fmt));
        if(!SCHEMES[schemeKey]) return Promise.reject(new Error('未知配色：' + schemeKey));
        if(!STYLES[copyKey]) return Promise.reject(new Error('未知文案：' + copyKey));
        if(fmt === 'grid1'){
            var cell = 720, box0 = Math.round(400 * cell / 1080);
            return getQR(qrInnerFor(box0)).then(function(qr){
                var grid = mkCanvas(2160, 2160), g = grid.getContext('2d');
                g.fillStyle = '#ffffff'; g.fillRect(0, 0, 2160, 2160);
                for(var i = 0; i < 9; i++){
                    var s = renderSlide(cell, cell, i, copyKey, schemeKey, qr);
                    g.drawImage(s, (i % 3) * cell, Math.floor(i / 3) * cell);
                }
                return [{ name: baseName(fmt, schemeKey, copyKey) + '.png', w: 2160, h: 2160, dataUrl: grid.toDataURL('image/png') }];
            });
        }
        if(fmt === 'fang' || fmt === 'shu'){
            var u = F.w / 1080, box = Math.round((fmt === 'fang' ? 252 : 330) * u);
            return getQR(qrInnerFor(box)).then(function(qr){
                var cv = renderPoster(fmt, copyKey, schemeKey, qr);
                return [{ name: baseName(fmt, schemeKey, copyKey) + '.png', w: F.w, h: F.h, dataUrl: cv.toDataURL('image/png') }];
            });
        }
        var box2 = Math.round(400 * (F.w / 1080));
        return getQR(qrInnerFor(box2)).then(function(qr){
            var list = [];
            for(var i = 0; i < 9; i++){
                var cv2 = renderSlide(F.w, F.h, i, copyKey, schemeKey, qr);
                list.push({ name: baseName(fmt, schemeKey, copyKey) + '-' + (i + 1) + '.png', w: F.w, h: F.h, dataUrl: cv2.toDataURL('image/png') });
            }
            return list;
        });
    }

    /* ================= 下载 / 复制 ================= */
    function dataUrlToBlob(dataUrl){
        var parts = dataUrl.split(','), mime = /:(.*?);/.exec(parts[0])[1];
        var bin = atob(parts[1]), len = bin.length, arr = new Uint8Array(len);
        for(var i = 0; i < len; i++){ arr[i] = bin.charCodeAt(i); }
        return new Blob([arr], { type: mime });
    }
    function downloadDataUrl(dataUrl, filename){
        var blob = dataUrlToBlob(dataUrl);
        var url = URL.createObjectURL(blob);
        var a = document.createElement('a');
        a.href = url; a.download = filename; a.style.display = 'none';
        document.body.appendChild(a); a.click();
        setTimeout(function(){ try{ document.body.removeChild(a); }catch(e){} try{ URL.revokeObjectURL(url); }catch(e2){} }, 1800);
    }
    function downloadAll(list){
        var i = 0;
        (function next(){
            if(i >= list.length) return;
            downloadDataUrl(list[i].dataUrl, list[i].name);
            i++;
            setTimeout(next, 420);
        })();
    }
    function copyText(text, okMsg){
        try{
            if(typeof SafeAsync !== 'undefined' && SafeAsync.clipboard){ SafeAsync.clipboard(text, okMsg || '已复制到剪贴板'); return; }
        }catch(e){}
        if(navigator.clipboard && navigator.clipboard.writeText){
            navigator.clipboard.writeText(text).then(function(){
                if(typeof pageToast === 'function') pageToast(okMsg || '已复制到剪贴板');
                else alert(okMsg || '已复制到剪贴板');
            }).catch(function(){ fallbackCopy(text, okMsg); });
            return;
        }
        fallbackCopy(text, okMsg);
    }
    function fallbackCopy(text, okMsg){
        try{
            var ta = document.createElement('textarea'); ta.value = text;
            ta.style.cssText = 'position:fixed;left:-9999px;top:0';
            document.body.appendChild(ta); ta.select();
            var ok = document.execCommand('copy');
            document.body.removeChild(ta);
            if(typeof pageToast === 'function') pageToast(ok ? (okMsg || '已复制') : '复制失败，请手动选择文字');
        }catch(e){ alert(okMsg || '请手动复制'); }
    }

    /* ================= 分享物料工坊：UI 状态 ================= */
    var st = { fmt: 'fang', scheme: 'bamboo', copy: 'B', copyC: 'B', idx: 0 };
    var curList = [], renderSeq = 0, rendering = false;

    function setLoading(on){ var el = $('ksShLoading'); if(el) el.hidden = !on; }
    function paintPager(){
        var isNine = (st.fmt === 'nine' || st.fmt === 'ninev');
        var pg = $('ksShPager'); if(pg) pg.hidden = !isNine;
        var lb = $('ksShPage');
        if(lb) lb.textContent = '第 ' + (st.idx + 1) + ' / 9 张' + (st.idx === 4 ? '（二维码）' : '');
        var dlAll = $('ksShDownloadAll'); if(dlAll) dlAll.hidden = !isNine;
        var dl = $('ksShDownload'); if(dl) dl.hidden = isNine;
    }
    function paintPreview(){
        var im = $('ksShPreview');
        var item = curList[st.idx] || curList[0];
        if(im && item){ im.src = item.dataUrl; im.alt = '分享图预览：' + item.name; }
        paintPager();
    }
    function refreshPreview(){
        var seq = ++renderSeq;
        rendering = true; setLoading(true);
        renderAll(st.fmt, st.scheme, st.copy).then(function(list){
            if(seq !== renderSeq) return;
            curList = list;
            if(st.idx >= list.length) st.idx = 0;
            paintPreview();
            setLoading(false); rendering = false;
        }).catch(function(e){
            if(seq !== renderSeq) return;
            setLoading(false); rendering = false;
            if(typeof showModal === 'function') showModal('❌ 分享图生成失败', (e && e.message) ? e.message : '换一个规格或刷新页面再试');
        });
    }
    function paintCopy(){
        var c = COPIES[st.copyC];
        var box = $('ksShCopyText'); if(box) box.textContent = c.text;
        var hint = $('ksShCopyHint'); if(hint) hint.textContent = c.hint;
        var tabs = $('ksShCopyTabs');
        if(tabs){
            Array.prototype.forEach.call(tabs.querySelectorAll('.kssh-chip'), function(b){
                b.classList.toggle('on', b.getAttribute('data-copyc') === st.copyC);
            });
        }
    }
    function setSheetTab(tab){
        var mask = $('ksShareMask'); if(!mask) return;
        Array.prototype.forEach.call(mask.querySelectorAll('.kssh-tabs button'), function(b){
            b.classList.toggle('on', b.getAttribute('data-shtab') === tab);
        });
        Array.prototype.forEach.call(mask.querySelectorAll('.kssh-pane'), function(p){
            p.hidden = p.getAttribute('data-pane') !== tab;
        });
        if(tab === 'copy') paintCopy();
        if(tab === 'poster') paintPager();
        try{ var sheet = mask.querySelector('.kssh-sheet'); if(sheet) sheet.scrollTop = 0; }catch(e){}
    }
    function openShare(tab){
        var mask = $('ksShareMask'); if(!mask) return;
        mask.hidden = false;
        var t = (tab === 'copy' || tab === 'pack') ? tab : 'poster';
        setSheetTab(t);
        if(t === 'poster' && !curList.length) refreshPreview();
        else if(t === 'poster') paintPreview();
    }
    function closeShare(){ var m = $('ksShareMask'); if(m) m.hidden = true; }
    window.ksShareOpen = openShare;
    window.ksShareClose = closeShare;

    window.ksShareStudio = {
        render: function(fmt, scheme, copy){
            return renderAll(fmt || st.fmt, scheme || st.scheme, copy || st.copy).then(function(list){
                return list.map(function(x){ return { name: x.name, w: x.w, h: x.h, dataUrl: x.dataUrl }; });
            });
        },
        state: function(){ return { fmt: st.fmt, scheme: st.scheme, copy: st.copy, copyC: st.copyC, idx: st.idx }; },
        copies: function(){
            var o = {};
            COPY_ORDER.forEach(function(k){ o[k] = { name: COPIES[k].name, hint: COPIES[k].hint, text: COPIES[k].text }; });
            return o;
        },
        formats: function(){ return FMT_IDS.slice(); },
        schemes: function(){ return SCHEME_IDS.map(function(k){ return { id: k, name: SCHEMES[k].name }; }); }
    };

    /* ================= 关于页卡片二维码（网页版） ================= */
    function qrFallback(box){
        box.innerHTML = '<a href="' + SHARE_URL + '" target="_blank" rel="noopener" style="font-size:10px;line-height:1.4;color:#1a73e8;word-break:break-all;padding:4px;text-align:center">打开网页版</a>';
    }
    function drawShareQR(){
        var box = $('ksShareQR'); if(!box) return;
        try{
            if(typeof qrcode !== 'function') throw new Error('二维码库未加载');
            var q = qrcode(0, 'M'); q.addData(SHARE_URL); q.make();
            var n = q.getModuleCount(), qz = 4, cell = 4;
            var side = (n + qz * 2) * cell;
            var cv = document.createElement('canvas'); cv.width = side; cv.height = side;
            var c = cv.getContext('2d'); c.fillStyle='#fff'; c.fillRect(0,0,side,side);
            c.fillStyle='#111';
            for(var r=0;r<n;r++) for(var col=0;col<n;col++) if(q.isDark(r,col)) c.fillRect((col+qz)*cell,(r+qz)*cell,cell,cell);
            box.innerHTML = '';
            var im = document.createElement('img'); im.src = cv.toDataURL('image/png'); im.alt='网页版二维码';
            box.appendChild(im);
        }catch(e){ box.innerHTML = '<span style="font-size:11px;color:#7C8F84">二维码生成失败</span>'; }
    }
    function crc32(u8){
        if(!crc32._t){
            var t = new Uint32Array(256);
            for(var n = 0; n < 256; n++){ var c = n; for(var k = 0; k < 8; k++){ c = (c & 1) ? (0xEDB88320 ^ (c >>> 1)) : (c >>> 1); } t[n] = c >>> 0; }
            crc32._t = t;
        }
        var tab = crc32._t, crc = 0xFFFFFFFF;
        for(var i = 0; i < u8.length; i++){ crc = tab[(crc ^ u8[i]) & 0xFF] ^ (crc >>> 8); }
        return (crc ^ 0xFFFFFFFF) >>> 0;
    }
    function buildZip(files){
        var enc = new TextEncoder();
        var parts = [], central = [], offset = 0;
        var now = new Date();
        var dosTime = ((now.getHours() & 31) << 11) | ((now.getMinutes() & 63) << 5) | ((Math.floor(now.getSeconds() / 2)) & 31);
        var dosDate = (((Math.max(now.getFullYear(), 1980) - 1980) & 127) << 9) | (((now.getMonth() + 1) & 15) << 5) | (now.getDate() & 31);
        files.forEach(function(f){
            var name = enc.encode(f.name), data = enc.encode(f.content), crc = crc32(data);
            var lh = new Uint8Array(30 + name.length), dv = new DataView(lh.buffer);
            dv.setUint32(0, 0x04034b50, true); dv.setUint16(4, 20, true); dv.setUint16(6, 0x0800, true); dv.setUint16(8, 0, true);
            dv.setUint16(10, dosTime, true); dv.setUint16(12, dosDate, true); dv.setUint32(14, crc, true);
            dv.setUint32(18, data.length, true); dv.setUint32(22, data.length, true);
            dv.setUint16(26, name.length, true); dv.setUint16(28, 0, true);
            lh.set(name, 30);
            var ch = new Uint8Array(46 + name.length), cv = new DataView(ch.buffer);
            cv.setUint32(0, 0x02014b50, true); cv.setUint16(4, 20, true); cv.setUint16(6, 20, true); cv.setUint16(8, 0x0800, true); cv.setUint16(10, 0, true);
            cv.setUint16(12, dosTime, true); cv.setUint16(14, dosDate, true); cv.setUint32(16, crc, true);
            cv.setUint32(20, data.length, true); cv.setUint32(24, data.length, true);
            cv.setUint16(28, name.length, true); cv.setUint16(30, 0, true); cv.setUint16(32, 0, true);
            cv.setUint16(34, 0, true); cv.setUint16(36, 0, true); cv.setUint32(38, 0, true); cv.setUint32(42, offset, true);
            ch.set(name, 46);
            parts.push(lh, data); central.push(ch);
            offset += lh.length + data.length;
        });
        var cdSize = 0; central.forEach(function(c){ cdSize += c.length; });
        var eocd = new Uint8Array(22), ev = new DataView(eocd.buffer);
        ev.setUint32(0, 0x06054b50, true); ev.setUint16(4, 0, true); ev.setUint16(6, 0, true);
        ev.setUint16(8, files.length, true); ev.setUint16(10, files.length, true);
        ev.setUint32(12, cdSize, true); ev.setUint32(16, offset, true); ev.setUint16(20, 0, true);
        var out = new Uint8Array(offset + cdSize + 22), pos = 0;
        parts.concat(central, [eocd]).forEach(function(p){ out.set(p, pos); pos += p.length; });
        return out;
    }
    function downloadBytes(bytes, filename, mime){
        var blob = new Blob([bytes], { type: mime || 'application/octet-stream' });
        var url = URL.createObjectURL(blob);
        var a = document.createElement('a');
        a.href = url; a.download = filename; a.style.display = 'none';
        document.body.appendChild(a); a.click();
        setTimeout(function(){ try{ document.body.removeChild(a); }catch(e){} try{ URL.revokeObjectURL(url); }catch(e2){} }, 900);
    }
    window.ksShareZip = function(){
        /* 我方技能包有现成 zip（与技能源码同版），直接下载；不做浏览器现场打包 */
        var a = document.createElement('a');
        a.href = ZIP_URL; a.download = 'doc-compliance-review.zip';
        a.style.display = 'none';
        document.body.appendChild(a); a.click();
        setTimeout(function(){ try{ document.body.removeChild(a); }catch(e){} }, 900);
        if(typeof pageToast === 'function'){ try{ pageToast('技能包已开始下载'); }catch(e){} }
    };
    window.ksShareStudio = window.ksShareStudio || {};
    window.ksShareStudio.zipUrl = ZIP_URL;
    window.ksDrawShareQR = drawShareQR;

    function bindStudio(){
        var mask = $('ksShareMask'); if(!mask) return;
        mask.addEventListener('click', function(e){ if(e.target === mask) closeShare(); });
        var x = $('ksShareX'); if(x) x.addEventListener('click', closeShare);
        Array.prototype.forEach.call(mask.querySelectorAll('.kssh-tabs button'), function(b){
            b.addEventListener('click', function(){ setSheetTab(b.getAttribute('data-shtab')); });
        });
        function bindChips(id, attr, key, after){
            var box = $(id); if(!box) return;
            box.addEventListener('click', function(e){
                var b = e.target && e.target.closest ? e.target.closest('.kssh-chip') : null;
                if(!b) return;
                var v = b.getAttribute(attr);
                if(!v || st[key] === v) return;
                st[key] = v;
                Array.prototype.forEach.call(box.querySelectorAll('.kssh-chip'), function(el){ el.classList.toggle('on', el === b); });
                if(after) after();
            });
        }
        bindChips('ksShFmts', 'data-fmt', 'fmt', function(){ st.idx = 0; refreshPreview(); });
        bindChips('ksShSchemes', 'data-scheme', 'scheme', function(){ refreshPreview(); });
        bindChips('ksShCopies', 'data-copy', 'copy', function(){ refreshPreview(); });
        bindChips('ksShCopyTabs', 'data-copyc', 'copyC', function(){ paintCopy(); });
        var prev = $('ksShPrev'), next = $('ksShNext');
        if(prev) prev.addEventListener('click', function(){ st.idx = (st.idx + 8) % 9; paintPreview(); });
        if(next) next.addEventListener('click', function(){ st.idx = (st.idx + 1) % 9; paintPreview(); });
        var dl = $('ksShDownload');
        if(dl) dl.addEventListener('click', function(){
            if(rendering || !curList.length) return;
            var item = curList[Math.min(st.idx, curList.length - 1)];
            downloadDataUrl(item.dataUrl, item.name);
            if(typeof pageToast === 'function'){ try{ pageToast('已下载：' + item.name); }catch(e){} }
        });
        var dlAll = $('ksShDownloadAll');
        if(dlAll) dlAll.addEventListener('click', function(){
            if(rendering || !curList.length) return;
            downloadAll(curList);
            if(typeof pageToast === 'function'){ try{ pageToast('已开始下载 9 张分享图（第 5 张是二维码）'); }catch(e){} }
        });
        var cp = $('ksShCopyBtn');
        if(cp) cp.addEventListener('click', function(){
            copyText(COPIES[st.copyC].text, COPIES[st.copyC].name + '已复制，去微信 / 钉钉 / 朋友圈粘贴发送吧');
        });
        var zipBtn = $('ksShZip'); if(zipBtn) zipBtn.addEventListener('click', window.ksShareZip);
        document.addEventListener('keydown', function(e){
            if(e.key === 'Escape'){ var m = $('ksShareMask'); if(m && !m.hidden) closeShare(); }
        });
        paintCopy();
    }
    /* 关于页分享卡的快捷四件套（复制文本 / 复制链接 / 存长图 / 海报+二维码） */
    function themeShort(){
        try{
            var t = (localStorage.getItem('dcr.theme') || 'lvse');
            return { shuilv:'s', chenxuan:'c', yelan:'y' }[t] || '';
        }catch(e){ return ''; }
    }
    function shareLink(){
        var s = themeShort();
        return SHARE_URL + (s ? '&t=' + s : '');
    }
    function saveOne(fmt, label){
        if(typeof pageToast === 'function') pageToast('正在生成' + label + '…');
        renderAll(fmt, st.scheme, st.copy).then(function(list){
            if(list && list[0]) downloadDataUrl(list[0].dataUrl, list[0].name);
            if(typeof pageToast === 'function') pageToast(label + '已生成并下载');
        }).catch(function(e){
            if(typeof pageToast === 'function') pageToast('生成失败：' + (e && e.message || '未知错误'));
        });
    }
    function bindCard(){
        var p = $('ksSharePoster'); if(p) p.addEventListener('click', function(){ openShare('poster'); });
        var c = $('ksShareCopy'); if(c) c.addEventListener('click', function(){ openShare('copy'); });
        var z = $('ksShareZip'); if(z) z.addEventListener('click', window.ksShareZip);
        var ct = $('ksShQuickCopyText'); if(ct) ct.addEventListener('click', function(){
            copyText(COPIES[st.copyC].text, '文案已复制，去微信 / 钉钉 / 朋友圈粘贴发送吧');
        });
        var cl = $('ksShCopyLink'); if(cl) cl.addEventListener('click', function(){
            copyText(shareLink(), '分享链接已复制（带当前主题）');
        });
        var tal = $('ksShSaveTall'); if(tal) tal.addEventListener('click', function(){ saveOne('shu', '长图卡片'); });
        var pos = $('ksShSavePoster'); if(pos) pos.addEventListener('click', function(){ saveOne('fang', '海报+二维码'); });
    }
    function init(){
        try{ bindStudio(); }catch(e){}
        try{ bindCard(); }catch(e){}
        try{ drawShareQR(); }catch(e){}
    }
    if(document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init); else init();
})();