/* WDHGSC 分享与导出助手（window.WDShare）
   - 内容级分享（原有）：复制为富文本 / 复制 Markdown / 复制纯文本 / 生成分享链接（内容压进 URL 的 #sh=，别人打开即看）
   - 「享 · 分享」页（2026-12-20 照知薇分享模块强化）：
       站／页链接（带 sharecode，非默认主题带 &t=s|c|y）
       四规格分享图（方图 1:1 / 竖图 3:4 / 长图 9:16 / A4 单，按当前主题现画）
       独立二维码卡（内联 qrcode-generator，MIT，不联网；纯白底黑码、静区 4 模块）
       A4 单页 PDF（自写，内嵌 JPEG）与打印
       分享历史（本机 localStorage，最多 12 条）
   - 预留各家开放平台接入位（见 WDShare.platforms，无密钥为空） */
(function () {
  if (window.WDShare) return;

  var CDN_LZ = 'https://cdn.jsdelivr.net/npm/lz-string@1.5.0/libs/lz-string.min.js';
  function esc(s){ return String(s==null?'':s).replace(/[&<>"]/g,function(c){return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c];}); }
  function loadLZ(){
    return new Promise(function(res, rej){
      if (window.LZString) { res(window.LZString); return; }
      var s=document.createElement('script'); s.src=CDN_LZ;
      s.onload=function(){ res(window.LZString); }; s.onerror=function(){ rej(new Error('lz-string 加载失败')); };
      document.head.appendChild(s);
    });
  }

  /* 纯文本 → HTML（按行：条款/标题加粗，空行分段） */
  function textToHtml(text, opts){
    opts = opts || {};
    var lines = String(text||'').split('\n');
    var body = lines.map(function(l){
      var s = l.replace(/\s+$/,'');
      if (!s.trim()) return '';
      var cls = (/^第[一二三四五六七八九十]+条|^[一二三四五六七八九十]+、/.test(s.trim())) ? ' class="wdsh-clause"' : '';
      return '<p'+cls+'>'+esc(s)+'</p>';
    }).join('');
    return '<div>'+(opts.title ? '<h1 style="font-size:20px;text-align:center">'+esc(opts.title)+'</h1>' : '')+body+'</div>';
  }

  function copyHtml(html, plain){
    if (navigator.clipboard && window.ClipboardItem) {
      try {
        var item = new ClipboardItem({
          'text/html': new Blob([html], {type:'text/html'}),
          'text/plain': new Blob([plain||''], {type:'text/plain'})
        });
        return navigator.clipboard.write([item]).then(function(){ return true; });
      } catch (e) {}
    }
    /* 兜底：选中临时节点 execCommand copy */
    var d = document.createElement('div');
    d.contentEditable = 'true'; d.innerHTML = html;
    d.style.cssText = 'position:fixed;left:-9999px;top:0;white-space:pre-wrap';
    document.body.appendChild(d);
    var r = document.createRange(); r.selectNodeContents(d);
    var sel = window.getSelection(); sel.removeAllRanges(); sel.addRange(r);
    try { document.execCommand('copy'); } catch(e){}
    sel.removeAllRanges(); document.body.removeChild(d);
    return Promise.resolve(true);
  }
  function copyText(t){
    if (navigator.clipboard && navigator.clipboard.writeText) {
      return navigator.clipboard.writeText(t).then(function(){ return true; }, function(){
        return fallbackCopy(t);
      });
    }
    return Promise.resolve(fallbackCopy(t));
  }
  function fallbackCopy(t){
    var ta = document.createElement('textarea'); ta.value = t; ta.style.cssText='position:fixed;left:-9999px;top:0;opacity:0';
    document.body.appendChild(ta); ta.select();
    try { document.execCommand('copy'); } catch(e){}
    document.body.removeChild(ta); return true;
  }

  /* 分享链接（内容级）：把 {title,text,kind} 压进 URL 的 #sh=… 参数
     接收端：WDShare.readShared() → {title,text,kind} | null */
  function makeShareUrl(payload){
    return loadLZ().then(function(LZ){
      var json = JSON.stringify(payload || {});
      var packed = LZ.compressToEncodedURIComponent(json);
      var base = location.href.split('#')[0];
      /* 本地 file:// 没有可分享的意义，仍返回（提示用户） */
      return base + '#sh=' + packed;
    });
  }
  function readShared(){
    try {
      var h = location.hash.replace(/^#/,'');
      var m = h.match(/(?:^|&)sh=([^&]+)/);
      if (!m) return null;
      var packed = m[1];
      if (!window.LZString) return { _needLZ: packed };
      var json = window.LZString.decompressFromEncodedURIComponent(packed);
      return json ? JSON.parse(json) : null;
    } catch(e){ return null; }
  }

  /* ===================== 享 · 分享（站/页一级） ===================== */
  var SHARE_BASE = 'https://doc-review-web.app.workbuddy.host/';
  var SHARE_CODE = 'FG2OQ3NWPK';
  /* 链接里的主题短码：默认 lvse 不带；s=水绿 c=陈宣 y=暗夜蓝（旧 &theme=全名也认） */
  var THEME_TC = { shuilv: 's', chenxuan: 'c', yelan: 'y' };
  var THEME_TN = { lvse: '青出于蓝', shuilv: '水绿', chenxuan: '陈宣', yelan: '暗夜蓝' };
  var PAL = {
    lvse:    { bg:'#F7F4ED', ink:'#2B333E', sub:'#4A5563', card:'#FFFFFF', accent:'#1661AB', on:'#FFFFFF', line:'#DED9CB' },
    shuilv:  { bg:'#EEF7F2', ink:'#314A43', sub:'#45635A', card:'#FFFFFF', accent:'#44765C', on:'#FFFFFF', line:'#CFE3D9' },
    chenxuan:{ bg:'#EDE0C4', ink:'#3B2E1F', sub:'#5A4832', card:'#FBF6E9', accent:'#5F6B4A', on:'#FFFFFF', line:'#D8CAA8' },
    yelan:   { bg:'#0B2745', ink:'#E6EDF6', sub:'#B7C6D8', card:'#10304F', accent:'#5C9CF5', on:'#0B2745', line:'#1E4B6B' }
  };
  var SPECS = [
    { id:'sq',   name:'方图 1:1',  file:'方图',  w:1080, h:1080 },
    { id:'card', name:'竖图 3:4',  file:'竖图',  w:1080, h:1440 },
    { id:'tall', name:'长图 9:16', file:'长图',  w:1080, h:1920 },
    { id:'a4',   name:'A4 单',     file:'A4单', w:1080, h:1528 }
  ];
  /* 分享图/二维码卡的固定文案（审合同主题；页面可经 opts 覆盖） */
  var POSTER = {
    seal: '合',
    brand: '文档合规审查助手',
    sub: 'AI合同 · 逐条审查 · 本地运行',
    head1: '合同里的坑，',
    head2: '逐条摊开给你看',
    sub1: '159 条通用规则 · 10 个行业库 · 风险三色分级',
    sub2: '审合同 → 看依据 → 拿改法 → 自己判断',
    qrCap: '扫码打开网页版',
    domain1: 'doc-review-web',
    domain2: '.app.workbuddy.host',
    footL: '逐条摊开，判断在人',
    footR: '作者：胡皓 ｜ AI生成',
    steps: [
      ['1', '审合同', '逐条过规则，风险分三色'],
      ['2', '看依据', '每条给原句、依据、改法'],
      ['3', '写合同', '六类骨架，缺什么标什么'],
      ['4', '算金额', '诉讼费、利息等 45 项']
    ]
  };
  var SH_FONT = '"PingFang SC","Microsoft YaHei","Noto Sans SC",sans-serif';

  function themePal(t){ return PAL[t] || PAL.lvse; }
  function specOf(id){
    for (var i = 0; i < SPECS.length; i++) if (SPECS[i].id === id) return SPECS[i];
    return SPECS[1];
  }
  function pageShareUrl(path, theme){
    var q = '?sharecode=' + SHARE_CODE + (THEME_TC[theme] ? '&t=' + THEME_TC[theme] : '');
    return SHARE_BASE + (path || '') + q;
  }
  /* 读链接上的主题：&t=s|c|y 或 &theme=全名 → 返回主题名；没有返回 '' */
  function themeFromQuery(search){
    try {
      var q = new URLSearchParams(search || location.search);
      var t = q.get('t') || '';
      var full = { s:'shuilv', c:'chenxuan', y:'yelan', j:'lvse' };
      if (full[t]) return full[t];
      var w = q.get('theme') || '';
      if (PAL[w]) return w;
    } catch (e) {}
    return '';
  }

  /* ---------- 画布：四规格分享图 ---------- */
  function shTxt(ctx, text, x, y, font, color, align) {
    ctx.font = font + ' ' + SH_FONT;
    ctx.fillStyle = color;
    ctx.textAlign = align || 'left';
    ctx.textBaseline = 'alphabetic';
    ctx.fillText(text, x, y);
  }
  function rrect(ctx, x, y, w, h, r) {
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r);
    ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r);
    ctx.arcTo(x, y, x + w, y, r);
    ctx.closePath();
  }
  function drawQR(ctx, url, x, y, size) {
    if (typeof qrcode !== 'function') throw new Error('二维码库未加载（qrcode.js）');
    var qr = qrcode(0, 'M');
    qr.addData(url);
    qr.make();
    var n = qr.getModuleCount();
    var qz = 4; /* 静区 4 模块；码永远纯白底纯黑码 */
    var cell = size / (n + qz * 2);
    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(x, y, size, size);
    ctx.fillStyle = '#111111';
    for (var r = 0; r < n; r++) {
      for (var c = 0; c < n; c++) {
        if (qr.isDark(r, c)) {
          ctx.fillRect(x + (c + qz) * cell, y + (r + qz) * cell, Math.ceil(cell), Math.ceil(cell));
        }
      }
    }
  }
  function cardBg(ctx, P, x, y, w, h, r) {
    ctx.fillStyle = P.card; rrect(ctx, x, y, w, h, r); ctx.fill();
    ctx.strokeStyle = P.line; ctx.lineWidth = 2; rrect(ctx, x, y, w, h, r); ctx.stroke();
  }
  function brandRow(ctx, P, x, y, seal, nf, sf, D) {
    ctx.fillStyle = P.accent; rrect(ctx, x, y, seal, seal, Math.round(seal * 0.25)); ctx.fill();
    shTxt(ctx, D.seal, x + seal / 2, y + seal * 0.69, '700 ' + Math.round(seal * 0.56) + 'px', P.on, 'center');
    shTxt(ctx, D.brand, x + seal + 28, y + seal * 0.44, '700 ' + nf + 'px', P.ink);
    shTxt(ctx, D.sub, x + seal + 28, y + seal * 0.9, '400 ' + sf + 'px', P.sub);
  }
  function footRow(ctx, P, y, lx, rx, size, D) {
    shTxt(ctx, D.footL, lx, y, '400 ' + size + 'px', P.sub);
    shTxt(ctx, D.footR, rx, y, '400 ' + size + 'px', P.sub, 'right');
  }
  function domainLines(ctx, P, x, y, size, D, align) {
    var a = align || 'left';
    shTxt(ctx, D.domain1, x, y, '600 ' + size + 'px', P.accent, a);
    shTxt(ctx, D.domain2, x, y + Math.round(size * 1.35), '600 ' + size + 'px', P.accent, a);
  }

  /* o = { url, theme, ver, D(可覆盖 POSTER) } */
  function drawSpec(canvas, id, o) {
    o = o || {};
    var D = {};
    var k; for (k in POSTER) D[k] = POSTER[k];
    if (o.D) for (k in o.D) D[k] = o.D[k];
    var sp = specOf(id), W = sp.w, H = sp.h;
    canvas.width = W; canvas.height = H;
    var ctx = canvas.getContext('2d');
    var P = themePal(o.theme || 'lvse');
    var url = o.url || '';
    var ver = o.ver || '';
    ctx.fillStyle = P.bg; ctx.fillRect(0, 0, W, H);
    ctx.fillStyle = P.accent; ctx.fillRect(0, 0, W, 14);

    if (id === 'sq') {                               /* 方图 1:1 · 1080×1080 */
      brandRow(ctx, P, 64, 62, 88, 46, 24, D);
      shTxt(ctx, D.head1, 64, 286, '700 68px', P.ink);
      shTxt(ctx, D.head2, 64, 372, '700 68px', P.ink);
      shTxt(ctx, D.sub1, 64, 438, '400 28px', P.sub);
      shTxt(ctx, D.sub2, 64, 486, '400 27px', P.sub);
      cardBg(ctx, P, 64, 534, 952, 404, 30);
      drawQR(ctx, url, 98, 586, 300);
      shTxt(ctx, D.qrCap, 436, 660, '700 44px', P.ink);
      shTxt(ctx, '长按识别二维码，或访问：', 436, 712, '400 25px', P.sub);
      domainLines(ctx, P, 436, 760, 26, D);
      shTxt(ctx, ver, 436, 878, '400 23px', P.sub);
      footRow(ctx, P, 1012, 64, 1016, 24, D);
      return;
    }
    if (id === 'tall') {                             /* 长图 9:16 · 1080×1920 */
      ctx.fillStyle = P.accent; rrect(ctx, 488, 140, 104, 104, 26); ctx.fill();
      shTxt(ctx, D.seal, 540, 211, '700 58px', P.on, 'center');
      shTxt(ctx, D.brand, 540, 322, '700 62px', P.ink, 'center');
      shTxt(ctx, D.sub, 540, 376, '400 30px', P.sub, 'center');
      shTxt(ctx, D.head1, 540, 560, '700 94px', P.ink, 'center');
      shTxt(ctx, D.head2, 540, 684, '700 94px', P.ink, 'center');
      ctx.fillStyle = P.accent; rrect(ctx, 500, 754, 80, 6, 3); ctx.fill();
      shTxt(ctx, D.sub1, 540, 840, '400 36px', P.sub, 'center');
      shTxt(ctx, D.sub2, 540, 902, '400 30px', P.sub, 'center');
      cardBg(ctx, P, 120, 980, 840, 570, 40);
      drawQR(ctx, url, 370, 1014, 340);
      shTxt(ctx, D.qrCap, 540, 1442, '700 46px', P.ink, 'center');
      shTxt(ctx, D.domain1 + D.domain2, 540, 1494, '400 26px', P.sub, 'center');
      shTxt(ctx, ver, 540, 1614, '400 26px', P.sub, 'center');
      footRow(ctx, P, 1820, 64, 1016, 26, D);
      return;
    }
    if (id === 'a4') {                               /* A4 单 · 1080×1528（210:297） */
      brandRow(ctx, P, 72, 70, 96, 50, 25, D);
      shTxt(ctx, D.head1, 72, 292, '700 72px', P.ink);
      shTxt(ctx, D.head2, 72, 388, '700 72px', P.ink);
      shTxt(ctx, D.sub1, 72, 452, '400 30px', P.sub);
      shTxt(ctx, D.sub2, 72, 502, '400 27px', P.sub);
      D.steps.forEach(function (it, i) {
        var sx = 72 + (i % 2) * 476, sy = 552 + Math.floor(i / 2) * 136;
        cardBg(ctx, P, sx, sy, 460, 120, 22);
        ctx.fillStyle = P.accent; rrect(ctx, sx + 22, sy + 30, 60, 60, 16); ctx.fill();
        shTxt(ctx, it[0], sx + 52, sy + 72, '700 34px', P.on, 'center');
        shTxt(ctx, it[1], sx + 102, sy + 56, '700 32px', P.ink);
        shTxt(ctx, it[2], sx + 102, sy + 94, '400 22px', P.sub);
      });
      cardBg(ctx, P, 72, 868, 936, 500, 36);
      drawQR(ctx, url, 104, 942, 348);
      shTxt(ctx, D.qrCap, 486, 1012, '700 44px', P.ink);
      shTxt(ctx, '长按识别二维码，或访问：', 486, 1070, '400 26px', P.sub);
      domainLines(ctx, P, 486, 1124, 25, D);
      shTxt(ctx, ver, 486, 1238, '400 25px', P.sub);
      footRow(ctx, P, 1446, 72, 1008, 27, D);
      return;
    }
    /* 竖图 3:4 · 1080×1440（默认规格） */
    brandRow(ctx, P, 80, 90, 104, 52, 27, D);
    shTxt(ctx, D.head1, 80, 352, '700 82px', P.ink);
    shTxt(ctx, D.head2, 80, 456, '700 82px', P.ink);
    shTxt(ctx, D.sub1, 80, 578, '400 34px', P.sub);
    shTxt(ctx, D.sub2, 80, 636, '400 32px', P.sub);
    cardBg(ctx, P, 80, 760, 920, 520, 36);
    drawQR(ctx, url, 116, 830, 360);
    shTxt(ctx, D.qrCap, 512, 924, '700 46px', P.ink);
    shTxt(ctx, '长按识别二维码，或访问：', 512, 982, '400 26px', P.sub);
    domainLines(ctx, P, 512, 1032, 26, D);
    shTxt(ctx, ver, 512, 1184, '400 26px', P.sub);
    footRow(ctx, P, 1378, 80, 1000, 26, D);
  }

  /* 独立二维码卡：一码一卡，标题／域名／署名都在卡上；码纯白底黑码，静区 4 模块 */
  function drawQRCard(canvas, o) {
    o = o || {};
    var D = {};
    var k; for (k in POSTER) D[k] = POSTER[k];
    if (o.D) for (k in o.D) D[k] = o.D[k];
    var W = 1080, H = 1350;
    canvas.width = W; canvas.height = H;
    var ctx = canvas.getContext('2d');
    var P = themePal(o.theme || 'lvse');
    var url = o.url || '';
    ctx.fillStyle = P.bg; ctx.fillRect(0, 0, W, H);
    ctx.fillStyle = P.accent; ctx.fillRect(0, 0, W, 14);
    ctx.fillStyle = P.accent; rrect(ctx, 488, 82, 104, 104, 26); ctx.fill();
    shTxt(ctx, D.seal, 540, 153, '700 58px', P.on, 'center');
    shTxt(ctx, D.brand, 540, 266, '700 54px', P.ink, 'center');
    shTxt(ctx, D.sub, 540, 316, '400 27px', P.sub, 'center');
    cardBg(ctx, P, 170, 376, 740, 786, 40);
    drawQR(ctx, url, 260, 416, 560);
    shTxt(ctx, D.qrCap, 540, 1054, '700 44px', P.ink, 'center');
    shTxt(ctx, D.domain1 + D.domain2, 540, 1102, '400 25px', P.sub, 'center');
    footRow(ctx, P, 1284, 64, 1016, 26, D);
  }

  /* ---------- PDF：自写单页 A4（595.28×841.89pt），内嵌 JPEG（DCTDecode） ---------- */
  function b64Bytes(b64) {
    var bin = atob(b64), out = new Uint8Array(bin.length);
    for (var i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
    return out;
  }
  function buildA4Pdf(jpegBytes) {
    var parts = [], offs = [];
    var len = 0;
    var enc = new TextEncoder();
    var put = function (x) { var b = typeof x === 'string' ? enc.encode(x) : x; parts.push(b); len += b.length; };
    var obj = function (i, head, stream) {
      offs[i] = len;
      put(i + ' 0 obj\n' + head + '\n');
      if (stream) { put('stream\n'); put(stream); put('\nendstream\n'); }
      put('endobj\n');
    };
    put('%PDF-1.4\n');
    obj(1, '<< /Type /Catalog /Pages 2 0 R >>');
    obj(2, '<< /Type /Pages /Kids [3 0 R] /Count 1 >>');
    obj(3, '<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595.28 841.89] /Resources << /XObject << /Im0 4 0 R >> >> /Contents 5 0 R >>');
    obj(4, '<< /Type /XObject /Subtype /Image /Width 1080 /Height 1528 /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ' + jpegBytes.length + ' >>', jpegBytes);
    var cs = 'q 595.28 0 0 841.89 0 0 cm /Im0 Do Q';
    obj(5, '<< /Length ' + cs.length + ' >>', cs);
    var xref = len;
    put('xref\n0 6\n0000000000 65535 f \n');
    for (var i = 1; i <= 5; i++) put(String(offs[i]).padStart(10, '0') + ' 00000 n \n');
    put('trailer\n<< /Size 6 /Root 1 0 R >>\nstartxref\n' + xref + '\n%%EOF\n');
    return new Blob(parts, { type: 'application/pdf' });
  }
  function saveBlob(blob, filename) {
    var a = document.createElement('a');
    var u = URL.createObjectURL(blob);
    a.href = u; a.download = filename;
    document.body.appendChild(a); a.click();
    setTimeout(function () { URL.revokeObjectURL(u); a.remove(); }, 800);
  }
  function printA4(src) {
    var f = document.createElement('iframe');
    f.setAttribute('aria-hidden', 'true');
    f.style.cssText = 'position:fixed;right:0;bottom:0;width:0;height:0;border:0;visibility:hidden';
    document.body.appendChild(f);
    var d = f.contentDocument;
    d.open();
    d.write('<!doctype html><html><head><style>@page{size:A4;margin:0}html,body{margin:0;padding:0}img{display:block;width:210mm;height:297mm}</style></head><body><img src="' + src + '" alt=""></body></html>');
    d.close();
    var go = function () {
      try { f.contentWindow.focus(); f.contentWindow.print(); } catch (e) {}
      setTimeout(function () { f.remove(); }, 60000);
    };
    var im = d.images && d.images[0];
    if (im && !im.complete) im.onload = function () { setTimeout(go, 50); }; else setTimeout(go, 80);
  }

  /* ---------- 分享历史（本机 localStorage，最多 12 条） ---------- */
  var HIST_KEY = 'dcr_share_hist', HIST_MAX = 12;
  function histLoad() {
    try {
      var a = JSON.parse(localStorage.getItem(HIST_KEY) || '[]');
      return Array.isArray(a) ? a.slice(0, HIST_MAX) : [];
    } catch (e) { return []; }
  }
  function histSave(a) { try { localStorage.setItem(HIST_KEY, JSON.stringify((a || []).slice(0, HIST_MAX))); } catch (e) {} }

  window.WDShare = {
    esc: esc,
    textToHtml: textToHtml,
    copyHtml: copyHtml,
    copyText: copyText,
    makeShareUrl: makeShareUrl,
    readShared: readShared,
    loadLZ: loadLZ,
    /* 享 · 分享 */
    SHARE_BASE: SHARE_BASE,
    SHARE_CODE: SHARE_CODE,
    THEME_TC: THEME_TC,
    THEME_TN: THEME_TN,
    SPECS: SPECS,
    POSTER: POSTER,
    themePal: themePal,
    specOf: specOf,
    pageShareUrl: pageShareUrl,
    themeFromQuery: themeFromQuery,
    drawSpec: drawSpec,
    drawQRCard: drawQRCard,
    b64Bytes: b64Bytes,
    buildA4Pdf: buildA4Pdf,
    saveBlob: saveBlob,
    printA4: printA4,
    histLoad: histLoad,
    histSave: histSave,
    HIST_KEY: HIST_KEY,
    HIST_MAX: HIST_MAX,
    /* 各家开放平台接入位（无密钥为空，配好后逐家启用） */
    platforms: []
  };
})();
