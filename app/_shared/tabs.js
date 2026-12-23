/* WDHGSC 功能页公共注入：底部 5 个 tab（审合同/写合同/查法规/问AI/关于）+ 顶栏返回。
   用 <script src="../_shared/tabs.js" data-tab="review"></script> 引入；
   data-tab 指定当前页对应的 tab 名（review/draft/law/ai/calc）。 */
(function () {
  /* 分享链接带主题（&t=s|c|y 或 &theme=全名）：进页先套用并记本机，再注入外壳 */
  try {
    var _q = new URLSearchParams(location.search);
    var _tc = _q.get('t') || '';
    var _tm = { s:'shuilv', c:'chenxuan', y:'yelan', j:'lvse' }[_tc] || _q.get('theme') || '';
    if (/^(lvse|shuilv|chenxuan|yelan)$/.test(_tm)) {
      localStorage.setItem('dcr.theme', _tm);
      document.documentElement.setAttribute('data-theme', _tm);
    }
  } catch (e) {}
  var me = document.currentScript ? document.currentScript.getAttribute('data-tab') : '';
  /* 全站 tab 配置唯一来源：首页以 data-tab="__config__" 引入本文件，只取配置、不注入子页 DOM。
     格式 [key, 角标字, 名称, 子页相对路径]；首页只需前三项，路径由自身 ROUTES 解析。 */
  var items = [
    ['review', '审', '审合同', '../contract-checkup/index.html'],
    ['draft', '写', '写合同', '../draft/index.html'],
    ['ai', '问', '问AI', '../ai/index.html'],
    ['compare', '比', '比对', '../compare/index.html']
  ];
  var moreItems = [
    ['about', '关', '关于', '../../index.html#/about'],
    ['read', '读', '读文档', '../read/index.html'],
    ['desens', '脱', '脱敏', '../desensitize/index.html'],
    ['law', '法', '查法规', '../law-search/index.html'],
    ['calc', '算', '算金额', '../legal-calc/index.html'],
    ['calendar', '历', '老皇历', '../calendar/index.html'],
    ['wizard', '知', '知薇工坊', '../wizard/index.html'],
    ['nav', '导', '法律网址导航', '../law-nav/index.html'],
    ['share', '享', '分享', '../share/index.html']
  ];
  window.DCR_TABS = { items: items, moreItems: moreItems };
  if (me === '__config__') return;
  var CSS = ''
    + 'body{padding-bottom:calc(58px + env(safe-area-inset-bottom,0px)) !important}'
    + '.wdmoremenu[hidden]{display:none !important}'
    + '.wdmoremenu{position:fixed;right:10px;bottom:calc(58px + env(safe-area-inset-bottom,0px) + 8px);z-index:10000;background:#fff;border:1px solid #D6E6DE;border-radius:12px;padding:6px;box-shadow:0 8px 24px rgba(15,23,42,.18);display:flex;flex-direction:column;min-width:150px;font-family:-apple-system,BlinkMacSystemFont,"PingFang SC","Microsoft YaHei",sans-serif}'
    + '.wdmoremenu a{display:flex;align-items:center;gap:8px;padding:9px 12px;border-radius:8px;font-size:13px;color:#4E6B60;text-decoration:none}'
    + '.wdmoremenu a:hover{background:#f1f5f9}'
    + '.wdmoremenu a.on{color:#579572;font-weight:700}'
    + '.wdmoremenu .g{font-size:14px;width:18px;text-align:center}'
    + '@media(min-width:900px){.wdmoremenu{left:12px;right:auto;bottom:auto;top:auto;box-shadow:0 4px 16px rgba(15,23,42,.15)}}'
    + '.wdtabs{position:fixed;left:0;right:0;bottom:0;z-index:9999;height:calc(58px + env(safe-area-inset-bottom,0px));padding-bottom:env(safe-area-inset-bottom,0px);display:grid;grid-template-columns:repeat(5,1fr);background:rgba(255,255,255,.97);backdrop-filter:blur(10px);border-top:1px solid #D6E6DE}'
    + '.wdtabs a{display:flex;flex-direction:column;align-items:center;justify-content:center;gap:3px;font-size:11px;text-decoration:none;color:#7C9A8E;font-family:-apple-system,BlinkMacSystemFont,"PingFang SC","Microsoft YaHei",sans-serif;padding:0}'
    + '.wdtabs a .g{width:26px;height:26px;border-radius:7px;display:grid;place-items:center;font-size:15px;line-height:1;font-weight:600;background:var(--primary-soft,#E3EEEB);color:var(--text-2,#4E6B60);transition:background .15s,color .15s}'
    + '.wdtabs a.on{color:var(--primary,#579572);font-weight:700}'
    + '.wdtabs a.on .g{background:var(--primary,#579572);color:#fff;font-weight:700}'
    + 'html[data-theme="yelan"] .wdtabs a.on .g{color:#0B2745}'
    + '.wdtop{position:sticky;top:0;z-index:9998;display:flex;align-items:center;gap:8px;padding:10px 14px;background:rgba(255,255,255,.96);border-bottom:1px solid #D6E6DE;font-family:-apple-system,BlinkMacSystemFont,"PingFang SC","Microsoft YaHei",sans-serif;font-size:13px}'
    + '.wdtop a{display:inline-flex;align-items:center;gap:6px;text-decoration:none;color:#314A43;font-weight:600}'
    + '.wdtop .seal{width:22px;height:22px;border-radius:6px;display:grid;place-items:center;background:linear-gradient(160deg,#579572,#4A8370);color:#fff;font-size:11px;font-weight:700}'
    + '.wdtop .ver{margin-left:auto;font-size:11px;color:#7C9A8E;border:1px solid #D6E6DE;border-radius:999px;padding:1px 8px}'
    + '.wdtop .wdbtn{appearance:none;background:#fff;border:1px solid #D6E6DE;border-radius:999px;padding:1px 9px;font:inherit;font-size:11px;color:#4E6B60;cursor:pointer}'
    + '.wdtop .wdbtn:hover{border-color:#579572;color:#579572}'
    + '.wdtop .wdbtn.on{background:#E3EEEB;border-color:#579572;color:#579572;font-weight:700}'
    + '.wdthemepop{position:fixed;right:10px;top:44px;z-index:10001;background:#fff;border:1px solid #D6E6DE;border-radius:12px;padding:6px;box-shadow:0 8px 24px rgba(15,23,42,.18);display:flex;flex-direction:column;min-width:120px;font-family:-apple-system,BlinkMacSystemFont,"PingFang SC","Microsoft YaHei",sans-serif}'
    + '.wdthemepop[hidden]{display:none !important}'
    + '.wdthemepop button{appearance:none;border:0;background:transparent;font:inherit;font-size:13px;color:#4E6B60;padding:8px 12px;border-radius:8px;text-align:left;cursor:pointer}'
    + '.wdthemepop button:hover{background:#f1f5f9}'
    + '.wdthemepop button.on{font-weight:700}'
    + '@media(min-width:900px){.wdtabs{top:0;right:auto;left:0;width:220px;height:100vh;grid-template-columns:1fr;grid-auto-rows:50px;align-content:start;gap:3px;padding:14px 12px;border-top:0;border-right:1px solid #D6E6DE}'
    + '.wdtabs a{flex-direction:row;justify-content:flex-start;gap:10px;padding:0 12px;border-radius:10px;font-size:13px}'
    + '.wdtabs a.on{background:#E3EEEB}'
    + ' body{padding-bottom:0 !important;padding-left:220px !important}}'
    + '';
  var style = document.createElement('style');
  style.textContent = CSS;
  document.head.appendChild(style);

  /* 站内链接带 data-keep-sc：自动补上当前 sharecode（发布站要求，缺了 403） */
  function keepSC() {
    var sc = '';
    try { sc = new URLSearchParams(location.search).get('sharecode') || ''; } catch (e) {}
    if (!sc) return;
    document.querySelectorAll('a[data-keep-sc]').forEach(function (a) {
      if (a.getAttribute('data-sc-done')) return;
      var h = a.getAttribute('href');
      if (!h || h.charAt(0) === '#') return;
      a.setAttribute('href', h + (h.indexOf('?') >= 0 ? '&' : '?') + 'sharecode=' + encodeURIComponent(sc));
      a.setAttribute('data-sc-done', '1');
    });
  }
  function topbar() {
    var d = document.createElement('div');
    d.className = 'wdtop';
    d.innerHTML = '<a href="' + (function(){ var sc=''; try{ sc=new URLSearchParams(location.search).get('sharecode')||''; }catch(e){} return '../../index.html' + (sc ? '?sharecode='+encodeURIComponent(sc) : ''); })() + '"><span class="seal">合</span><span>合同审查精灵</span></a><span class="ver">v2.1.37</span>'
      + '<a class="wdbtn" id="wdShareBtn" title="分享给朋友" href="' + (function(){ var sc=''; try{ sc=new URLSearchParams(location.search).get('sharecode')||''; }catch(e){} return '../share/index.html' + (sc ? '?sharecode='+encodeURIComponent(sc) : ''); })() + '">享</a>'
      + '<button type="button" class="wdbtn" id="wdThemeBtn" title="切主题">主题</button>'
      + '<button type="button" class="wdbtn" id="wdLoginBtn" title="用 WorkBuddy 账号登录">登录</button>';
    document.body.insertBefore(d, document.body.firstChild);

    /* ---- 主题按钮：四主题面板 ---- */
    var themes = [['lvse','青出于蓝'],['shuilv','水绿'],['chenxuan','陈宣'],['yelan','暗夜蓝']];
    var pop = document.createElement('div');
    pop.className = 'wdthemepop'; pop.id = 'wdThemePop'; pop.hidden = true;
    pop.innerHTML = themes.map(function (x) {
      return '<button type="button" data-theme="' + x[0] + '">' + x[1] + '</button>';
    }).join('');
    document.body.appendChild(pop);
    function curTheme(){ try { return localStorage.getItem('dcr.theme') || 'lvse'; } catch(e){ return 'lvse'; } }
    function markTheme(){
      var c = curTheme();
      pop.querySelectorAll('button').forEach(function(b){ b.classList.toggle('on', b.getAttribute('data-theme') === c); });
      document.documentElement.setAttribute('data-theme', c);
    }
    var tb = d.querySelector('#wdThemeBtn');
    if (tb) {
      tb.addEventListener('click', function(e){ e.stopPropagation(); pop.hidden = !pop.hidden; markTheme(); });
      pop.querySelectorAll('button').forEach(function(b){
        b.addEventListener('click', function(){
          var th = this.getAttribute('data-theme');
          try { localStorage.setItem('dcr.theme', th); } catch(e){}
          document.documentElement.setAttribute('data-theme', th);
          /* 通知所有 iframe / 子页（同一 origin 与跨 origin 都发）——子页监听了 dcr:theme */
          try {
            var fr = document.querySelectorAll('iframe');
            for (var i = 0; i < fr.length; i++) {
              try { fr[i].contentWindow && fr[i].contentWindow.postMessage({type:'dcr:theme', theme:th}, '*'); } catch(e2){}
            }
          } catch(e){}
          pop.hidden = true;
        });
      });
      document.addEventListener('click', function(e){
        if (e.target && e.target.closest && e.target.closest('#wdThemePop')) return;
        pop.hidden = true;
      });
    }
    markTheme();

    /* ---- 登录按钮：WDCloud.signIn / 已登录点一下退出 ---- */
    var lb = d.querySelector('#wdLoginBtn');
    if (lb) {
      var sess = null;
      function paintLogin(){
        if (sess && sess.user) { lb.textContent = '退出'; lb.classList.add('on'); lb.title = '已登录（点一下退出）'; }
        else { lb.textContent = '登录'; lb.classList.remove('on'); lb.title = '用 WorkBuddy 账号登录'; }
      }
      lb.addEventListener('click', function(){
        if (!window.WDCloud) { lb.title = '云服务未加载'; return; }
        if (sess && sess.user) window.WDCloud.signOut(); else window.WDCloud.signIn();
      });
      if (window.WDCloud) {
        window.WDCloud.bootstrap().then(function(s){ sess = s || null; paintLogin(); });
        window.WDCloud.onAuth(function(s){ sess = s || null; paintLogin(); });
      }
    }
  }
  function tabs() {
    /* 底部 5 个：审 / 写 / 问 / 比 / 更多，配置取自顶部 items / moreItems（与首页共用同一份） */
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
      /* 宽屏侧栏：「更多」菜单贴着按钮下方弹出（原来写死 top:50vh+140px，离按钮太远） */
      function placeMenu() {
        var desk = window.matchMedia && window.matchMedia('(min-width:900px)').matches;
        if (!desk) { menu.style.top = ''; menu.style.maxHeight = ''; menu.style.overflowY = ''; return; }
        var r = mb.getBoundingClientRect();
        var top = Math.round(r.bottom + 6);
        var avail = Math.max(120, Math.floor(window.innerHeight - top - 12));
        menu.style.top = top + 'px';
        menu.style.maxHeight = avail + 'px';
        menu.style.overflowY = 'auto';
      }
      mb.addEventListener('click', function (e) {
        e.preventDefault(); e.stopPropagation();
        if (menu.hidden) placeMenu();
        menu.hidden = !menu.hidden;
      });
      window.addEventListener('resize', function () { if (!menu.hidden) placeMenu(); });
      /* 点菜单项：先收起菜单再跳（原来菜单项在 #wdMoreMenu 里被放过 → 跳转后不收起） */
      menu.querySelectorAll('a').forEach(function (a) {
        a.addEventListener('click', function () { menu.hidden = true; });
      });
      document.addEventListener('click', function (e) {
        if (e.target && e.target.closest && e.target.closest('#wdMoreMenu')) return;
        menu.hidden = true;
      });
    }
  }
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', function () { topbar(); tabs(); keepSC(); });
  } else {
    topbar(); tabs(); keepSC();
  }
  setTimeout(keepSC, 400);
})();