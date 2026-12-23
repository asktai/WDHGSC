/* 交付成果出图（window.DeliverablePoster）
   - 竖版海报 / 横版海报：把当前页的交付成果画成图，顶栏抬头 + 正文节选 + 底栏收尾
     + 主页二维码（画在海报底栏卡片内，指向主页固定链接）
   - 画布高度随内容伸缩，不留大片空白；每行字数按画布宽度算，不溢出
   - 二维码库按需加载本地 _shared/qrcode.js（不联网）
   - 用法：DeliverablePoster.saveVertical({title,kind,body,subline})
           DeliverablePoster.saveHorizontal({...}) */
(function () {
  if (window.DeliverablePoster) return;

  var FONT = '"PingFang SC","Microsoft YaHei","Noto Sans SC",sans-serif';
  var QR_SRC = '../_shared/qrcode.js?v=20270140';

  var COPY = {
    brand: '合同审查精灵',
    brandSub: '本地起草',
    head: '交付成果',
    foot1: '本图由本机生成，仅供起草辅助，不构成法律意见；',
    foot2: '正式签署前须经执业律师复核。',
    qrCap: '扫码打开主页',
    domain: 'doc-review-web.app.workbuddy.host',
    qrSub: '正文不出本机 · 不经过作者服务器',
    seal: '合同审查精灵 · 让每一份文书都经得起推敲'
  };

  function pal(){
    var t = 'lvse';
    try {
      if (window.WDShare && WDShare.themeFromQuery) t = WDShare.themeFromQuery(location.search) || t;
      if (!t || t === 's' || t === 'c' || t === 'y') {
        var m = { s:'shuilv', c:'chenxuan', y:'yelan' }; t = m[t] || t;
      }
      if (!t || t === 'lvse') {
        var st = localStorage.getItem('dcr-theme') || localStorage.getItem('theme') || '';
        if (st === 'shuilv' || st === 'chenxuan' || st === 'yelan' || st === 'lvse') t = st;
      }
    } catch(e){}
    return (window.WDShare && WDShare.themePal) ? WDShare.themePal(t)
      : { bg:'#F7F4ED', ink:'#2B333E', sub:'#4A5563', card:'#FFFFFF', accent:'#1661AB', on:'#FFFFFF', line:'#DED9CB' };
  }

  function siteUrl(){
    try {
      if (window.WDShare && WDShare.pageShareUrl) {
        var u = WDShare.pageShareUrl('', '');
        if (u) return u;
      }
    } catch(e){}
    return 'https://' + COPY.domain + '/?sharecode=FG2OQ3NWPK';
  }

  function loadQR(){
    return new Promise(function(res, rej){
      if (typeof window.qrcode === 'function') return res();
      var s = document.createElement('script');
      s.src = QR_SRC;
      s.onload = function(){ (typeof window.qrcode === 'function') ? res() : rej(new Error('二维码库未就绪')); };
      s.onerror = function(){ rej(new Error('二维码库加载失败')); };
      document.head.appendChild(s);
    });
  }

  function drawQR(ctx, url, x, y, size){
    if (typeof window.qrcode !== 'function') throw new Error('二维码库未加载');
    var q = window.qrcode(0, 'M');
    q.addData(url); q.make();
    var n = q.getModuleCount(), cell = size / n;
    ctx.fillStyle = '#FFFFFF'; ctx.fillRect(x - size*0.055, y - size*0.055, size*1.11, size*1.11);
    ctx.fillStyle = '#000000';
    for (var r = 0; r < n; r++) for (var c = 0; c < n; c++) {
      if (q.isDark(r, c)) ctx.fillRect(x + c*cell, y + r*cell, Math.ceil(cell), Math.ceil(cell));
    }
  }

  function txt(ctx, s, x, y, font, color, align){
    ctx.font = font; ctx.fillStyle = color; ctx.textAlign = align || 'left';
    ctx.fillText(String(s == null ? '' : s), x, y);
  }

  function rrect(ctx, x, y, w, h, r){
    ctx.beginPath();
    ctx.moveTo(x+r, y); ctx.lineTo(x+w-r, y); ctx.quadraticCurveTo(x+w, y, x+w, y+r);
    ctx.lineTo(x+w, y+h-r); ctx.quadraticCurveTo(x+w, y+h, x+w-r, y+h);
    ctx.lineTo(x+r, y+h); ctx.quadraticCurveTo(x, y+h, x, y+h-r);
    ctx.lineTo(x, y+r); ctx.quadraticCurveTo(x, y, x+r, y); ctx.closePath();
  }

  function wrap(ctx, s, maxW){
    var out = [], line = '';
    String(s||'').split('').forEach(function(ch){
      if (ch === '\n') { out.push(line); line = ''; return; }
      var t = line + ch;
      if (ctx.measureText(t).width > maxW && line) { out.push(line); line = ch; }
      else line = t;
    });
    if (line) out.push(line);
    return out;
  }

  /* 正文节选：去空行、取前若干条、按像素宽度截断 */
  function excerpt(ctx, body, maxLines, maxW, font){
    ctx.font = font;
    var lines = String(body||'').split('\n').map(function(s){ return s.replace(/\s+$/,''); }).filter(function(s){ return s.trim(); });
    if (!lines.length) return ['（当前页暂无可出图的成果正文）'];
    function cut(s){
      if (ctx.measureText(s).width <= maxW) return s;
      var out = '';
      for (var i=0;i<s.length;i++){
        if (ctx.measureText(out+s[i]).width > maxW) break;
        out += s[i];
      }
      return out + '…';
    }
    var out = lines.slice(0, maxLines).map(function(s){ return cut(s.trim()); });
    if (lines.length > maxLines) out.push('……（节选，完整内容见下载文件）');
    return out;
  }

  function dateStr(){
    var d = new Date();
    return d.getFullYear() + '-' + ('0'+(d.getMonth()+1)).slice(-2) + '-' + ('0'+d.getDate()).slice(-2);
  }

  function render(vertical, o){
    o = o || {};
    var W = vertical ? 1080 : 1920;
    var pad = vertical ? 92 : 110;
    var bodyW = W - pad*2;
    var top = vertical ? 104 : 96;
    var headSize = vertical ? 70 : 66;
    var bodyFont = vertical ? '400 30px '+FONT : '400 32px '+FONT;
    var clauseFont = vertical ? '600 30px '+FONT : '600 32px '+FONT;
    var lineH = vertical ? 60 : 56;
    var titleFont = vertical ? '600 44px '+FONT : '600 46px '+FONT;

    /* 先用临时画布量文字，定高 */
    var c = document.createElement('canvas'); c.width = W; c.height = 100;
    var ctx = c.getContext('2d');
    var titleLines = wrap(ctx, o.title || '交付成果', bodyW).slice(0, 2);
    var ex = excerpt(ctx, o.body, vertical ? 14 : 9, bodyW, bodyFont);

    var headerH = top + 150;
    var titleH = titleLines.length * (vertical ? 60 : 62) + 36;
    var subH = o.subline ? 46 : 0;
    var bodyH = ex.length * lineH + 26;
    var qrBox = vertical ? 168 : 148;
    var footTopPad = vertical ? 54 : 46;
    var qrGap = vertical ? 62 : 54;
    var footBotPad = 34;
    var footCardH = footTopPad + qrGap + qrBox + footBotPad;
    var footH = footCardH + 40;
    var gap = 48;
    var sealH = 66;
    var H = headerH + titleH + subH + bodyH + gap + footH + sealH;
    H = Math.max(H, vertical ? 1180 : 820);
    c.height = H;
    ctx = c.getContext('2d');

    var P = pal();
    ctx.fillStyle = P.bg; ctx.fillRect(0, 0, W, H);
    ctx.fillStyle = P.accent; ctx.fillRect(0, 0, W, vertical ? 14 : 12);

    /* 顶栏抬头 */
    ctx.fillStyle = P.accent; rrect(ctx, pad, top-30, 8, 34, 4); ctx.fill();
    txt(ctx, COPY.brand, pad+26, top, '600 38px '+FONT, P.ink);
    txt(ctx, COPY.brandSub, W-pad, top, '400 26px '+FONT, P.sub, 'right');
    txt(ctx, COPY.head, pad, top+80, '700 '+headSize+'px '+FONT, P.ink);
    if (o.kind) {
      ctx.font = '600 28px '+FONT;
      var kw = ctx.measureText(o.kind).width + 46;
      ctx.fillStyle = P.accent; ctx.globalAlpha = 0.14; rrect(ctx, W-pad-kw, top+36, kw, 52, 14); ctx.fill(); ctx.globalAlpha = 1;
      txt(ctx, o.kind, W-pad-kw/2, top+72, '600 28px '+FONT, P.accent, 'center');
    }
    var sub = (o.kind || '成果') + ' · ' + dateStr() + ' · 本地生成，正文未上传';
    txt(ctx, sub, pad, top+128, '400 26px '+FONT, P.sub);
    ctx.strokeStyle = P.line; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(pad, top+150); ctx.lineTo(W-pad, top+150); ctx.stroke();

    /* 正文标题 */
    var curY = headerH + 50;
    titleLines.forEach(function(l){ txt(ctx, l, W/2, curY, titleFont, P.ink, 'center'); curY += vertical ? 60 : 62; });
    curY += 10;
    if (o.subline) { txt(ctx, o.subline, pad, curY, '400 26px '+FONT, P.sub); curY += subH; }

    /* 正文节选 */
    ex.forEach(function(l){
      var isClause = /^第[一二三四五六七八九十百]+条/.test(l);
      var isEnd = /^…/.test(l);
      txt(ctx, l, pad, curY, isClause ? clauseFont : bodyFont, isEnd ? P.sub : P.ink);
      curY += lineH;
    });

    /* 底栏收尾 */
    var footTop = curY + gap - 26;
    ctx.fillStyle = P.card; rrect(ctx, pad, footTop, bodyW, footCardH, 24); ctx.fill();
    ctx.strokeStyle = P.line; ctx.lineWidth = 1.5; ctx.stroke();
    var fy = footTop + footTopPad;
    txt(ctx, COPY.foot1, pad+36, fy, '400 26px '+FONT, P.sub);
    txt(ctx, COPY.foot2, pad+36, fy+38, '400 26px '+FONT, P.sub);
    var qrY = fy + qrGap;
    drawQR(ctx, o.url || siteUrl(), pad+36, qrY, qrBox);
    var tx = pad+36+qrBox+36;
    txt(ctx, COPY.qrCap, tx, qrY+34, '600 34px '+FONT, P.ink);
    txt(ctx, COPY.domain, tx, qrY+76, '400 24px '+FONT, P.sub);
    txt(ctx, COPY.qrSub, tx, qrY+112, '400 24px '+FONT, P.sub);

    /* 底部署名 */
    txt(ctx, COPY.seal, W/2, H-34, '400 24px '+FONT, P.sub, 'center');
    return c;
  }

  function save(canvas, name){
    if (!canvas.toBlob) {
      var url = canvas.toDataURL('image/png');
      var a = document.createElement('a'); a.href = url; a.download = name; a.click();
      return Promise.resolve();
    }
    return new Promise(function(res){
      canvas.toBlob(function(b){
        if (window.WDShare && WDShare.saveBlob) WDShare.saveBlob(b, name);
        else { var u = URL.createObjectURL(b); var a = document.createElement('a'); a.href=u; a.download=name; a.click(); setTimeout(function(){ URL.revokeObjectURL(u); }, 800); }
        res();
      }, 'image/png');
    });
  }

  function fileBase(o){
    var t = String((o && o.title) || '交付成果').replace(/[\\/:*?"<>|]/g, '').slice(0, 20) || '交付成果';
    return '合同审查精灵-交付成果-' + t;
  }

  function withQR(fn, o){
    return loadQR().then(function(){ return fn(o); }).catch(function(e){
      if (window.pageToast) pageToast('出图失败：' + (e && e.message || e));
      else alert('出图失败：' + (e && e.message || e));
    });
  }

  window.DeliverablePoster = {
    saveVertical: function(o){ return withQR(function(x){ return save(render(true, x), fileBase(x)+'-竖版海报+主页二维码.png'); }, o); },
    saveHorizontal: function(o){ return withQR(function(x){ return save(render(false, x), fileBase(x)+'-横版海报+主页二维码.png'); }, o); }
  };
})();
