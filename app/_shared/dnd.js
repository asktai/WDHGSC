/* ============================================================
   DnD · 拖拽上传公共小模块（文档合规审查助手）
   用法：DnDUpload.attach({ zone: 元素或元素数组, accept: '.docx,.txt,.md', onFile: function(file, info){}, onBad?: function(msg){} })
   行为：
     - 拖到 zone（或 dragenter 在 zone 上）→ 加 .dnd-hot 高亮
     - 放下文件 → 检查扩展名；.docx / .txt / .md 调 onFile(file)；
     - 页面空白处放下（没落在 zone）→ 若页面只有一个 zone 且指定 singlePage 才收，否则提示
     - 阻止浏览器默认的“打开文件”行为（dragover/drop preventDefault）
   只做事件与判定，不做解析（解析交给各页原有函数）。
   ============================================================ */
(function(){
  var EXT = { '.docx': 1, '.txt': 1, '.md': 1 };
  function extOf(name){
    var m = /\.[a-z0-9]+$/i.exec(String(name || ''));
    return m ? m[0].toLowerCase() : '';
  }
  function okFile(f, accept){
    var acc = (accept || '.docx,.txt,.md').toLowerCase().split(',').map(function(s){ return s.trim(); });
    return acc.indexOf(extOf(f.name)) >= 0;
  }
  function hasFiles(e){
    var dt = e.dataTransfer;
    if (!dt) return false;
    if (dt.types && Array.prototype.indexOf.call(dt.types, 'Files') >= 0) return true;
    return !!(dt.files && dt.files.length);
  }
  /* 页面级：阻止浏览器打开文件（否则拖到空白处会跳走） */
  var pageGuard = false;
  function guardPage(){
    if (pageGuard) return; pageGuard = true;
    window.addEventListener('dragover', function(e){ if (hasFiles(e)) e.preventDefault(); });
    window.addEventListener('drop', function(e){ if (hasFiles(e)) e.preventDefault(); });
  }

  function attach(opt){
    guardPage();
    var zones = Array.isArray(opt.zone) ? opt.zone : [opt.zone];
    zones = zones.filter(Boolean);
    var accept = opt.accept || '.docx,.txt,.md';
    var depth = 0;

    function addHot(el){ zones.forEach(function(z){ z.classList.add('dnd-hot'); }); }
    function rmHot(){ zones.forEach(function(z){ z.classList.remove('dnd-hot'); }); }

    zones.forEach(function(zone){
      zone.addEventListener('dragenter', function(e){
        if (!hasFiles(e)) return;
        e.preventDefault(); e.stopPropagation();
        depth++; addHot(zone);
      });
      zone.addEventListener('dragover', function(e){
        if (!hasFiles(e)) return;
        e.preventDefault(); e.stopPropagation();
        try { e.dataTransfer.dropEffect = 'copy'; } catch(e2){}
      });
      zone.addEventListener('dragleave', function(e){
        if (!hasFiles(e)) return;
        depth = Math.max(0, depth - 1);
        if (depth === 0) rmHot();
      });
      zone.addEventListener('drop', function(e){
        if (!hasFiles(e)) return;
        e.preventDefault(); e.stopPropagation();
        depth = 0; rmHot();
        handle(e, zone);
      });
    });

    /* 页面空白处放下：不打开文件；若 pageWide 给了统一处理（如比对页的分左右）就交给它 */
    window.addEventListener('drop', function(e){
      if (!hasFiles(e)) return;
      e.preventDefault();
      /* 已被 zone 处理过的会 stopPropagation，这里只剩落在 zone 外的 */
      if (opt.onPageDrop) { try { opt.onPageDrop(e); } catch(err){} return; }
      if (zones.length === 1 && opt.singlePage) { handle(e, zones[0]); }
    });

    function handle(e, zone){
      var files = Array.prototype.slice.call(e.dataTransfer.files || []);
      if (!files.length) return;
      files.forEach(function(f){
        if (!okFile(f, accept)){
          if (opt.onBad) opt.onBad('不支持的文件类型：' + f.name + '（支持 ' + accept + '）');
          return;
        }
        var info = { zone: zone, ext: extOf(f.name), name: f.name, size: f.size };
        try { opt.onFile(f, info); } catch(err){ if (opt.onBad) opt.onBad('处理失败：' + err.message); }
      });
    }
  }

  window.DnDUpload = { attach: attach, extOf: extOf, okFile: okFile };
})();
