/* WDHGSC 公共云服务模块（CDN 形态：WorkBuddyCloud 全局）
   用法：
     <script src="../_shared/cloud.js"></script>
   暴露 window.WDCloud：
     - init()            → Promise<cloud|null>  懒加载 SDK + createWorkBuddyCloud（只建一次）
     - config             {endpoint, publishableKey, oauthRelayBaseUrl}
     - session()          → Promise<session|null>
     - signIn()           → Promise<void>  （WorkBuddy 账号登录；跳转当前标签页）
     - handleCallback()   → Promise<session|null>  （登录回调；需在入口处先调用）
     - signOut()
     - onAuth(cb)         → 订阅登录态变化
   数据规则：只写数字，不写正文；任何调用失败都只在 console 提示，不阻塞页面功能。 */
(function () {
  if (window.WDCloud) return;

  var CONFIG = {
    endpoint: 'https://doc-review-web.app.workbuddy.host',
    oauthRelayBaseUrl: 'https://www.workbuddy.cn/v2/as/genie-baas/oauth',
    publishableKey: 'wbpk_nv9uTxMRv67k41jGrwKN2b_QdztHbfIiLwuNOEr6VfiF1yQfo10q2EB'
  };

  var cloud = null;
  var initPromise = null;
  var authCbs = [];

  function loadSdk() {
    return new Promise(function (resolve, reject) {
      if (typeof window.WorkBuddyCloud !== 'undefined' && window.WorkBuddyCloud.createWorkBuddyCloud) {
        resolve(window.WorkBuddyCloud); return;
      }
      var s = document.createElement('script');
      s.src = 'https://cdn.jsdelivr.net/npm/@tencent-ai/workbuddy-cloud-sdk@dev/lib/index.global.js';
      s.onload = function () { resolve(window.WorkBuddyCloud); };
      s.onerror = function () { reject(new Error('云 SDK 加载失败（网络/浏览器拦截）')); };
      document.head.appendChild(s);
    });
  }

  function init() {
    if (cloud) return Promise.resolve(cloud);
    if (initPromise) return initPromise;
    initPromise = loadSdk().then(function (WB) {
      if (!WB || !WB.createWorkBuddyCloud) throw new Error('云 SDK 未就绪');
      cloud = WB.createWorkBuddyCloud({
        endpoint: CONFIG.endpoint,
        oauthRelayBaseUrl: CONFIG.oauthRelayBaseUrl,
        publishableKey: CONFIG.publishableKey
      });
      return cloud;
    }).catch(function (e) {
      console.warn('[WDCloud] init 失败：' + e.message);
      initPromise = null;
      return null;
    });
    return initPromise;
  }

  function session() {
    return init().then(function (c) {
      if (!c) return null;
      return c.auth.getSession().then(function (r) {
        if (r && r.error) { console.warn('[WDCloud] getSession：' + r.error.message); return null; }
        return r ? r.data : null;
      }).catch(function (e) { console.warn('[WDCloud] getSession 异常：' + e.message); return null; });
    });
  }

  function onAuth(cb) {
    if (typeof cb === 'function') authCbs.push(cb);
    return function () { authCbs = authCbs.filter(function (f) { return f !== cb; }); };
  }
  function emit(s) { authCbs.forEach(function (f) { try { f(s); } catch (e) {} }); }

  function signIn() {
    return init().then(function (c) {
      if (!c) return null;
      var back = new URL(location.href);
      back.pathname = '/';
      for (var i = back.searchParams.length - 1; i >= 0; i--) {
        var k = back.searchParams[i];
        if (k === 'code' || k === 'state' || k === 'provider' || k === 'error' || k === 'error_description') back.searchParams.delete(k);
      }
      return c.auth.signInWithOAuth({ provider: 'workbuddy', redirectTo: back.toString() });
    }).then(function (r) {
      if (r && r.error) { console.warn('[WDCloud] 登录发起失败：' + r.error.message); return; }
      if (r && r.data && r.data.url) { location.assign(r.data.url); }
    });
  }

  function handleCallback() {
    return init().then(function (c) {
      if (!c) return null;
      var url = new URL(location.href);
      if (!url.searchParams.has('code') && !url.searchParams.has('error')) return null;
      var provider = url.searchParams.get('provider');
      if (provider !== 'workbuddy' && provider !== 'wechat') {
        return c.auth.getSession().then(function (r) { return r ? r.data : null; });
      }
      if (provider === 'workbuddy' && typeof c.auth.handleWorkBuddyCallback !== 'function') {
        console.warn('[WDCloud] 当前 SDK 无 handleWorkBuddyCallback'); return null;
      }
      if (provider === 'wechat' && typeof c.auth.handleWechatWebCallback !== 'function') {
        console.warn('[WDCloud] 当前 SDK 无 handleWechatWebCallback'); return null;
      }
      var fn = provider === 'workbuddy' ? c.auth.handleWorkBuddyCallback : c.auth.handleWechatWebCallback;
      return fn.call(c.auth).then(function (r) {
        if (r && r.error) { console.warn('[WDCloud] 回调失败：' + r.error.message); return null; }
        var s = r ? r.data : null;
        if (s) {
          var u = new URL(location.href);
          ['code', 'state', 'provider', 'error', 'error_description'].forEach(function (k) { u.searchParams.delete(k); });
          history.replaceState(null, '', u.pathname + u.search + u.hash);
          emit(s);
        }
        return s;
      }).catch(function (e) { console.warn('[WDCloud] 回调异常：' + e.message); return null; });
    });
  }

  function signOut() {
    return init().then(function (c) {
      if (!c) return null;
      return c.auth.signOut().then(function () { emit(null); }).catch(function (e) { console.warn('[WDCloud] 登出异常：' + e.message); });
    });
  }

  /* 从入口调用：先处理回调，再拉会话；返回 session 或 null */
  function bootstrap() {
    return handleCallback().then(function (s) {
      if (s) { emit(s); return s; }
      return session().then(function (s2) { emit(s2); return s2; });
    });
  }

  window.WDCloud = {
    config: CONFIG,
    init: init,
    session: session,
    signIn: signIn,
    signOut: signOut,
    handleCallback: handleCallback,
    bootstrap: bootstrap,
    onAuth: onAuth
  };
})();
