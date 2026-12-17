/* WDHGSC 分享与导出助手（window.WDShare）
   - 零密钥可用：复制为富文本 / 复制 Markdown / 复制纯文本 / 生成分享链接（内容压进 URL，别人打开即看）
   - 预留各家开放平台接入位（腾讯文档、微信/企业微信、飞书、钉钉、WPS、百度网盘、豆包）
     无 AppKey 时隐藏，配好后才显示（见 WDShare.platforms） */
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
    if (navigator.clipboard && navigator.clipboard.writeText) return navigator.clipboard.writeText(t).then(function(){ return true; });
    var ta = document.createElement('textarea'); ta.value = t; ta.style.cssText='position:fixed;opacity:0';
    document.body.appendChild(ta); ta.select();
    try { document.execCommand('copy'); } catch(e){}
    document.body.removeChild(ta); return Promise.resolve(true);
  }

  /* 分享链接：把 {title,text,kind} 压进 URL 的 #sh=… 参数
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

  window.WDShare = {
    esc: esc,
    textToHtml: textToHtml,
    copyHtml: copyHtml,
    copyText: copyText,
    makeShareUrl: makeShareUrl,
    readShared: readShared,
    loadLZ: loadLZ,
    /* 各家开放平台接入位（无密钥为空，配好后逐家启用） */
    platforms: []
  };
})();
