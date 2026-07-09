/**
 * app.js
 * アプリケーションの起動処理。DOM読み込み完了後にホーム画面を描画する。
 */
(function () {
  "use strict";

  function boot() {
    // window.IPQ.years が未定義（データファイル未配置）でも落ちないようにガード
    window.IPQ = window.IPQ || { years: [] };
    App.Views.renderHome();
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", boot);
  } else {
    boot();
  }
})();
