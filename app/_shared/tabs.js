/* WDHGSC 功能页公共注入：底部 5 个 tab（审合同/写合同/查法规/问AI/关于）+ 顶栏返回。
   用 <script src="../_shared/tabs.js" data-tab="review"></script> 引入；
   data-tab 指定当前页对应的 tab 名（review/draft/law/ai/calc）。 */
(function () {
  var me = document.currentScript ? document.currentScript.getAttribute('data-tab') : '';
  var CSS = ''
    + 'body{padding-bottom:calc(58px + env(safe-area-inset-bottom,0px)) !important}'
    + '.wdmoremenu{position:fixed;right:10px;bottom:calc(58px + env(safe-area-inset-bottom,0px) + 8px);z-index:10000;background:#fff;border:1px solid #D6E6DE;border-radius:12px;padding:6px;box-shadow:0 8px 24px rgba(15,23,42,.18);display:flex;flex-direction:column;min-width:150px;font-family:-apple-system,BlinkMacSystemFont,"PingFang SC","Microsoft YaHei",sans-serif}'
    + '.wdmoremenu a{display:flex;align-items:center;gap:8px;padding:9px 12px;border-radius:8px;font-size:13px;color:#4E6B60;text-decoration:none}'
    + '.wdmoremenu a:hover{background:#f1f5f9}'
    + '.wdmoremenu a.on{color:#579572;font-weight:700}'
    + '.wdmoremenu .g{font-size:14px;width:18px;text-align:center}'
    + '@media(min-width:900px){.wdmoremenu{left:12px;right:auto;bottom:auto;top:calc(50vh + 140px);box-shadow:0 4px 16px rgba(15,23,42,.15)}}'
    + '.wdtabs{position:fixed;left:0;right:0;bottom:0;z-index:9999;height:calc(58px + env(safe-area-inset-bottom,0px));padding-bottom:env(safe-area-inset-bottom,0px);display:grid;grid-template-columns:repeat(5,1fr);background:rgba(255,255,255,.97);backdrop-filter:blur(10px);border-top:1px solid #D6E6DE}'
    + '.wdtabs a{display:flex;flex-direction:column;align-items:center;justify-content:center;gap:2px;font-size:11px;text-decoration:none;color:#7C9A8E;font-family:-apple-system,BlinkMacSystemFont,"PingFang SC","Microsoft YaHei",sans-serif;padding:0}'
    + '.wdtabs a .g{font-size:16px;line-height:1}'
    + '.wdtabs a.on{color:#579572;font-weight:700}'
    + '.wdtop{position:sticky;top:0;z-index:9998;display:flex;align-items:center;gap:8px;padding:10px 14px;background:rgba(255,255,255,.96);border-bottom:1px solid #D6E6DE;font-family:-apple-system,BlinkMacSystemFont,"PingFang SC","Microsoft YaHei",sans-serif;font-size:13px}'
    + '.wdtop a{display:inline-flex;align-items:center;gap:6px;text-decoration:none;color:#314A43;font-weight:600}'
    + '.wdtop .seal{width:22px;height:22px;border-radius:6px;display:grid;place-items:center;background:linear-gradient(160deg,#579572,#4A8370);color:#fff;font-size:11px;font-weight:700}'
    + '.wdtop .ver{margin-left:auto;font-size:11px;color:#7C9A8E;border:1px solid #D6E6DE;border-radius:999px;padding:1px 8px}'
    + '@media(min-width:900px){.wdtabs{top:0;right:auto;left:0;width:220px;height:100vh;grid-template-columns:1fr;grid-auto-rows:50px;align-content:start;gap:3px;padding:14px 12px;border-top:0;border-right:1px solid #D6E6DE}'
    + '.wdtabs a{flex-direction:row;justify-content:flex-start;gap:10px;padding:0 12px;border-radius:10px;font-size:13px}'
    + '.wdtabs a.on{background:#E3EEEB}'
    + '.wdmoremenu{position:fixed;right:10px;bottom:calc(58px + env(safe-area-inset-bottom,0px) + 8px);z-index:10000;background:#fff;border:1px solid #D6E6DE;border-radius:12px;padding:6px;box-shadow:0 8px 24px rgba(15,23,42,.18);display:flex;flex-direction:column;min-width:150px;font-family:-apple-system,BlinkMacSystemFont,"PingFang SC","Microsoft YaHei",sans-serif}'
    + '.wdmoremenu a{display:flex;align-items:center;gap:8px;padding:9px 12px;border-radius:8px;font-size:13px;color:#4E6B60;text-decoration:none}'
    + '.wdmoremenu a:hover{background:#f1f5f9}'
    + '.wdmoremenu a.on{color:#579572;font-weight:700}'
    + '.wdmoremenu .g{font-size:14px;width:18px;text-align:center}'
    + '@media(min-width:900px){.wdmoremenu{left:12px;right:auto;bottom:auto;top:calc(50vh + 120px);box-shadow:0 4px 16px rgba(15,23,42,.15)}}'
    + ' body{padding-bottom:0 !important;padding-left:220px !important}}'
    + '';
  var style = document.createElement('style');
  style.textContent = CSS;
  document.head.appendChild(style);

  function topbar() {
    var d = document.createElement('div');
    d.className = 'wdtop';
    d.innerHTML = '<a href="' + (function(){ var sc=''; try{ sc=new URLSearchParams(location.search).get('sharecode')||''; }catch(e){} return '../../index.html' + (sc ? '?sharecode='+encodeURIComponent(sc) : ''); })() + '"><span class="seal">合</span><span>文档合规审查助手</span></a><span class="ver">v3.68.4</span>';
    document.body.insertBefore(d, document.body.firstChild);
  }
  function tabs() {
    /* 底部只放 5 个：审合同 / 写合同 / 问AI / 读文档 / 更多（查法规、比对、关于 收进「更多」） */
    var items = [
      ['review', '审', '审合同', '../contract-checkup/index.html'],
      ['draft', '写', '写合同', '../draft/index.html'],
      ['ai', '问', '问AI', '../ai/index.html'],
      ['read', '读', '读文档', '../read/index.html']
    ];
    var moreItems = [
      ['law', '法', '查法规', '../law-search/index.html'],
      ['compare', '比', '比对', '../compare/index.html'],
      ['calc', '算', '算金额', '../legal-calc/index.html'],
      ['calendar', '历', '老皇历', '../calendar/index.html'],
      ['wizard', '知', '知薇工坊', '../wizard/index.html'],
      ['about', '关', '关于', '../../index.html#/about']
    ];
    /* 线上发布站要求 sharecode：站内链接与顶栏链接都要带上 */
    var SC = '';
    try { SC = new URLSearchParams(location.search).get('sharecode') || ''; } catch (e) {}
    function withSC(u) {
      if (!SC) return u;
      var i = u.indexOf('#');
      var hash = i >= 0 ? u.slice(i) : '';
      var base = i >= 0 ? u.slice(0, i) : u;
      return base + (base.indexOf('?') >= 0 ? '&' : '?') + 'sharecode=' + encodeURIComponent(SC) + hash;
    }
    var nav = document.createElement('nav');
    nav.className = 'wdtabs';
    var html = items.map(function (it) {
      return '<a class="' + (it[0] === me ? 'on' : '') + '" href="' + withSC(it[3]) + '"><span class="g">' + it[1] + '</span><span>' + it[2] + '</span></a>';
    }).join('');
    /* 「更多」格子（第 5 个） */
    var moreOn = moreItems.some(function (it) { return it[0] === me; });
    html += '<a href="#" class="wdmore' + (moreOn ? ' on' : '') + '" id="wdMoreBtn"><span class="g">⋯</span><span>更多</span></a>';
    nav.innerHTML = html;
    document.body.appendChild(nav);

    /* 「更多」弹出菜单 */
    var menu = document.createElement('div');
    menu.className = 'wdmoremenu';
    menu.id = 'wdMoreMenu';
    menu.hidden = true;
    menu.innerHTML = moreItems.map(function (it) {
      return '<a href="' + withSC(it[3]) + '"' + (it[0] === me ? ' class="on"' : '') + '><span class="g">' + it[1] + '</span>' + it[2] + '</a>';
    }).join('');
    document.body.appendChild(menu);
    var mb = nav.querySelector('#wdMoreBtn');
    if (mb) {
      mb.addEventListener('click', function (e) {
        e.preventDefault(); e.stopPropagation();
        menu.hidden = !menu.hidden;
      });
      document.addEventListener('click', function (e) {
        if (e.target && e.target.closest && e.target.closest('#wdMoreMenu')) return;
        menu.hidden = true;
      });
    }
  }
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', function () { topbar(); tabs(); });
  } else {
    topbar(); tabs();
  }
})();