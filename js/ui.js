/**
 * ui.js
 * 画面共通のユーティリティ関数群（DOM生成・エスケープ・シャッフル・トースト通知など）。
 */
window.App = window.App || {};

App.UI = (function () {
  "use strict";

  /** HTML特殊文字をエスケープする（innerHTML利用時のXSS対策）。 */
  function escapeHtml(str) {
    return String(str).replace(/[&<>"']/g, function (c) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c];
    });
  }

  /** 改行\nを<br>に変換しつつエスケープする（問題文表示用）。 */
  function nlToBr(str) {
    return escapeHtml(str == null ? "" : str).replace(/\n/g, "<br>");
  }

  /** HTML文字列から要素を1つ生成して返す。 */
  function el(html) {
    var d = document.createElement("div");
    d.innerHTML = html.trim();
    return d.firstElementChild;
  }

  /** 配列をシャッフルした新しい配列を返す（元の配列は変更しない）。 */
  function shuffle(arr) {
    var a = arr.slice();
    for (var i = a.length - 1; i > 0; i--) {
      var j = Math.floor(Math.random() * (i + 1));
      var tmp = a[i]; a[i] = a[j]; a[j] = tmp;
    }
    return a;
  }

  /** 配列からランダムにn件抜き出す。 */
  function sample(arr, n) {
    return shuffle(arr).slice(0, Math.min(n, arr.length));
  }

  /** 今日の日付を "YYYY-MM-DD" 形式で返す。 */
  function todayStr() {
    var d = new Date();
    return d.getFullYear() + "-" + pad2(d.getMonth() + 1) + "-" + pad2(d.getDate());
  }

  function pad2(n) { return (n < 10 ? "0" : "") + n; }

  var toastTimer = null;
  /** 画面上部に一時的なトースト通知を表示する。 */
  function toast(msg) {
    var t = document.getElementById("toast");
    if (!t) return;
    t.textContent = msg;
    t.classList.add("show");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { t.classList.remove("show"); }, 2200);
  }

  /** 0-1の比率を百分率の整数に変換（安全にnull/undefinedにも対応）。 */
  function pct(ratio) {
    if (ratio === null || ratio === undefined || isNaN(ratio)) return 0;
    return Math.round(ratio * 100);
  }

  return {
    escapeHtml: escapeHtml,
    nlToBr: nlToBr,
    el: el,
    shuffle: shuffle,
    sample: sample,
    todayStr: todayStr,
    toast: toast,
    pct: pct
  };
})();
