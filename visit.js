/* ============================================================
 * Liko 体験ガイド：来店記録の追加部品（visit.js）新アプリ対応版 2026-12-01
 *   本体（index.html＝新デザイン版）には手を入れず、この1ファイルを読み込むだけで動く
 *   読み込み位置：<head> の中。LIFF SDK より前（URLの ?store= を書き換えられる前に控えるため）
 *   設定：window.LIKO_VISIT = { api: '記録先のURL' }  ※ api が空なら記録は送らない（QRでの店舗確定だけ動く）
 *
 * やること
 *   1. 店頭QR（?store=旧店舗コード）から開いたら、新アプリの店舗指定（#store-新ID）に変換する
 *      → 店舗の確定・体験選択画面からの開始は本体の標準機能（readHash）がやる。印刷済みQRはそのまま使える
 *   2. 入店・体験の選択・退店を記録先へ送る。店舗コード・体験IDは旧アプリと同じ値に変換して送る
 *      （記録先のGAS・スプシ・店舗管理アプリは無改修で済む）
 *      送りっぱなし。応答は見ない。失敗しても画面には何も出さない
 *
 * 本体との対応（新アプリの内部に依存している箇所＝本体を作り替えたら見直すこと）
 *   S.store（新店舗ID）／S.exp（新体験ID）／S.plan／S.screen／go(screen)／STORES／EXP
 *   画面：exp=店舗確定（入店）／plan・guide=体験決定／end=退店
 * ============================================================ */
(function () {
  'use strict';
  var CFG = window.LIKO_VISIT || {};
  var API = CFG.api || '';
  var QR_VALID_MS = 4 * 60 * 60 * 1000;   // QRで確定した店舗を覚えておく時間（自動退店の上限240分に合わせる）
  var K_CID = 'liko_visit_cid_v1';
  var K_QR = 'liko_visit_qr_v1';
  var K_SENT = 'liko_visit_sent_v1';

  /* 旧店舗コード（店頭QR・記録先と同じ）→ 新アプリの店舗ID（本体 STORES.id） */
  var CODE2NEWID = {
    'nakazakicho': 'nakazakicho', 'osaka-tenma': 'tenma', 'tsuruhashi': 'tsuruhashi',
    'shinsaibashi': 'shinsaibashi', 'amemura': 'amemura', 'minamihorie': 'minamihorie', 'nara': 'nara',
    'kobe-motomachi': 'kobe', 'kyoto': 'kyoto', 'gion': 'gion',
    'shibuya-honten': 'shibuya-main', 'shibuya': 'shibuya', 'shibuya2': 'shibuya2',
    'nagoya-sakae': 'sakae', 'nagoya-ekimae': 'nagoya-station', 'ikebukuro': 'ikebukuro',
    'asakusa': 'asakusa', 'asakusa2': 'asakusa2', 'omotesando': 'omotesando',
    'yokohama-1': 'yokohama1', 'yokohama-2': 'yokohama2', 'fukuoka-tenjin': 'tenjin',
    'hiroshima-hondori': 'hiroshima'
  };   // 2026-12-01 新アプリ移行時に作成（23店舗）。店舗の追加・改名時はこの表・店舗マスタ・QRも合わせる
  var NEWID2CODE = {};
  Object.keys(CODE2NEWID).forEach(function (c) { NEWID2CODE[CODE2NEWID[c]] = c; });

  /* 新アプリの体験ID → 旧アプリの体験ID（記録先はこの値で受けている） */
  var ACT = {
    flower: 'flower', snake: 'snake', keyboard: 'keyboard', chain: 'chain', glasses: 'glasses', spray: 'spray',
    canvas: 'art', scent: 'perfume', iron: 'beads', coin: 'ring', goods: 'pen'
  };

  /* ---------- 保存（使えない端末でも止まらない） ---------- */
  var mem = {};
  function lsGet(k) { try { var v = localStorage.getItem(k); return v == null ? (mem[k] || null) : v; } catch (e) { return mem[k] || null; } }
  function lsSet(k, v) { mem[k] = v; try { localStorage.setItem(k, v); } catch (e) {} }
  function uid() {
    try { if (window.crypto && crypto.randomUUID) return crypto.randomUUID(); } catch (e) {}
    return 'x' + Date.now().toString(36) + Math.random().toString(36).slice(2, 12);
  }
  function clientId() {
    var c = lsGet(K_CID);
    if (!c) { c = 'c-' + uid(); lsSet(K_CID, c); }
    return c;
  }

  /* ---------- 1. URLの ?store=旧コード を #store-新ID に変換（読み込んだ瞬間に実行） ---------- */
  function storeFromUrl() {
    try {
      var q = new URLSearchParams(location.search);
      var s = q.get('store');
      if (!s && q.get('liff.state')) {
        var st = q.get('liff.state');
        var m = /[?&]store=([^&#]+)/.exec(st.charAt(0) === '?' || st.charAt(0) === '/' ? st : '?' + st);
        if (m) s = decodeURIComponent(m[1]);
      }
      s = s ? String(s).trim().toLowerCase() : '';
      return CODE2NEWID[s] ? s : '';
    } catch (e) { return ''; }
  }
  var urlStore = storeFromUrl();
  if (urlStore) {
    lsSet(K_QR, JSON.stringify({ code: urlStore, at: Date.now() }));
    // 本体の標準機能（#store-新ID）に変換して渡す。履歴は増やさない
    try { history.replaceState(null, '', location.pathname + location.search + '#store-' + CODE2NEWID[urlStore]); }
    catch (e) { try { location.hash = '#store-' + CODE2NEWID[urlStore]; } catch (e2) {} }
  }

  function qrStore() {   // QRで確定済みの店舗コード（有効時間内）
    try {
      var o = JSON.parse(lsGet(K_QR) || 'null');
      if (o && o.code && CODE2NEWID[o.code] && Date.now() - o.at < QR_VALID_MS) return o.code;
    } catch (e) {}
    return '';
  }

  /* ---------- 2. 送信（送りっぱなし） ---------- */
  var profile = { userId: '', displayName: '' };
  // 名前を受け取れなかったときの切り分け用（受信ログに残るだけ。2026-11-29：店頭QRで名前が届かない端末が14台中5台あった）
  //   init＝LINEへの接続（wait：まだ／ok／nosdk）　login＝LINEにログイン済みか　prof＝名前の取得（ok／err:理由）　ctx＝開いた場所の種類
  var diag = { init: 'wait', login: '', prof: '', ctx: '' };
  var sentEnter = null;   // 最後に送った入店（どの店舗に、IDと名前を付けて送れたか）
  function errCode(e) { try { return String((e && (e.code || e.message)) || 'err').replace(/[^\w.-]/g, '_').slice(0, 24); } catch (x) { return 'err'; } }
  function osName() { try { var ua = navigator.userAgent || ''; return /iPhone|iPad|iPod/.test(ua) ? 'ios' : (/Android/.test(ua) ? 'android' : 'other'); } catch (e) { return ''; } }
  function diagText() { return [osName(), inLine() ? 'in' : 'ex', 'i:' + diag.init, 'l:' + diag.login, 'p:' + diag.prof, 'c:' + diag.ctx].join('|'); }
  function upgrade() {   // 入店を送ったあとでIDや名前が届いたら、同じ入店をもう一度送る（記録先が同じ来店の行に書き足す）
    try {
      if (!sentEnter || currentCode() !== sentEnter.code) return;
      if ((profile.userId && !sentEnter.id) || (profile.displayName && !sentEnter.name)) send('enter', sentEnter.code);
    } catch (e) {}
  }
  function useContextId() {   // 名前の取得に失敗しても、LINEのIDだけは受け取る
    try {
      var c = liff.getContext && liff.getContext();
      if (!profile.userId && c && c.userId) { profile.userId = c.userId; upgrade(); }
    } catch (e) {}
  }
  function fetchProfile(retry) {
    liff.getProfile().then(function (p) {
      diag.prof = 'ok';
      profile.userId = (p && p.userId) || profile.userId; profile.displayName = (p && p.displayName) || '';
      upgrade();
    }).catch(function (e) {
      diag.prof = 'err:' + errCode(e);
      if (retry > 0) setTimeout(function () { fetchProfile(retry - 1); }, 1500);   // 1回だけやり直す
      else useContextId();
    });
  }
  function loadProfile() {
    try {
      if (!window.liff || !liff.ready) { diag.init = 'nosdk'; return; }
      liff.ready.then(function () {
        diag.init = 'ok';
        var logged = false;
        try { logged = !!(liff.isLoggedIn && liff.isLoggedIn()); } catch (e) {}
        diag.login = logged ? '1' : '0';
        try { var c = liff.getContext && liff.getContext(); diag.ctx = (c && c.type) || ''; } catch (e) {}
        if (logged) { fetchProfile(1); setTimeout(useContextId, 4000); }   // 4秒たっても名前が来なければ、IDだけ先に使う
      }).catch(function (e) { diag.init = 'err:' + errCode(e); });
    } catch (e) { diag.init = 'ex'; }
  }
  function send(type, code, extra) {
    if (!API || !code) return;
    var body = { action: type, store: code, clientId: clientId(), userId: profile.userId, displayName: profile.displayName, eventId: uid(), source: (qrStore() === code ? 'qr' : 'select'), d: diagText() };
    if (extra) for (var k in extra) body[k] = extra[k];
    if (type === 'enter') { sentEnter = { code: code, id: !!profile.userId, name: !!profile.displayName }; }
    try {
      fetch(API, { method: 'POST', mode: 'no-cors', keepalive: true, headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body: JSON.stringify(body) }).catch(function () {});
    } catch (e) {}
    try { (window.__likoVisitLog = window.__likoVisitLog || []).push(body); } catch (e) {}   // 動作確認用の控え
  }
  function sentKey(kind, code, extra) { return [kind, code, extra || '', new Date().toDateString()].join('|'); }
  function once(kind, code, extra, fn) {   // 同じ内容を同じ日に何度も送らない（再読み込み対策。最終的な重複排除は記録先でも行う）
    var key = sentKey(kind, code, extra), list = [];
    try { list = JSON.parse(lsGet(K_SENT) || '[]'); } catch (e) {}
    if (list.indexOf(key) >= 0 && kind !== 'enter') return;
    fn();
    if (list.indexOf(key) < 0) { list.push(key); lsSet(K_SENT, JSON.stringify(list.slice(-30))); }
  }

  /* ---------- 3. 本体に組み込む（本体の読み込みが終わってから） ---------- */
  function currentCode() {
    try { return (typeof S !== 'undefined' && S.store && NEWID2CODE[S.store]) || ''; } catch (e) { return ''; }
  }
  function expectedMin() {   // 滞在時間の目安（分）。プランに分数があればそれ、無ければ体験の目安時間
    try {
      var e = EXP[S.exp]; if (!e) return '';
      var p = e.plans && e.plans[S.plan == null ? 0 : S.plan];
      var m = p && /^p_(\d+)$/.exec(p.k || ''); if (m) return Number(m[1]);
      var t = e.t; return (t && typeof t[1] === 'number') ? t[1] : '';
    } catch (err) { return ''; }
  }
  function inLine() { try { return !!(window.liff && liff.isInClient && liff.isInClient()); } catch (e) { return false; } }
  function enterWhenReady(code) {   // LINEの中ではLINEの名前が取れるのを少し待つ（最大2.4秒）。LINEの外ではすぐ送る
    // 入店のたびに「送信済み」の控えを消す。同じ日の2回目の来店でも、体験の記録を送り直すため
    // （実機 2026-11-18：2回目の来店に体験が付かなかった。重複は記録先が同じ来店への上書きとして処理する）
    lsSet(K_SENT, '[]');
    if (!inLine()) { send('enter', code); return; }
    var waited = 0;
    (function tick() {
      if (profile.userId || waited >= 2400) { send('enter', code); return; }
      waited += 300; setTimeout(tick, 300);
    })();
  }

  function hooks(screen) {   // 画面遷移に合わせて記録を送る
    var code = currentCode(); if (!code) return;
    if (screen === 'exp') enterWhenReady(code);   // 店舗が決まった（一覧から選択・完了後のやり直しを含む。二重の記録は記録先で防ぐ）
    if ((screen === 'plan' || screen === 'guide') && S.exp) {
      var act = ACT[S.exp] || S.exp, min = expectedMin();
      once('activity', code, act + ':' + min, function () { send('activity', code, { activity: act, expectedMin: min }); });
    }
    if (screen === 'end') send('exit', code);
  }

  function boot() {
    if (typeof S === 'undefined' || typeof STORES === 'undefined' || typeof go !== 'function') return;   // 本体が無ければ何もしない
    loadProfile();

    var _go = go;
    window.go = go = function (screen) {
      _go(screen);
      try { hooks(screen); } catch (e) {}
    };

    // 店頭QRから開いた（今まさに／少し前に）：店舗確定は本体のreadHashが済ませているので、入店だけ送る
    try {
      var qc = qrStore();
      if (qc && qc === currentCode()) enterWhenReady(qc);
    } catch (e) {}

    // あとから #store-新ID が変わったとき（本体のhashchange対応に合わせる）
    window.addEventListener('hashchange', function () {
      try { var c = currentCode(); if (c && S.screen === 'exp') enterWhenReady(c); } catch (e) {}
    });
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
  else boot();
})();
