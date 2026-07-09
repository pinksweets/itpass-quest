/**
 * data.js
 * data/r03.js〜r07.js が window.IPQ.years に自己登録した問題データへのアクセス層。
 * 未配置の年度ファイルがあっても（登録された年度だけで）安全に動作する。
 */
window.App = window.App || {};
// data/*.js が読み込まれていない場合でも壊れないようにガード
window.IPQ = window.IPQ || { years: [] };

App.Data = (function () {
  "use strict";

  var CAT_LABELS = { ST: "ストラテジ系", MG: "マネジメント系", TE: "テクノロジ系" };
  var CAT_ORDER = ["ST", "MG", "TE"];

  var _cache = null;

  /** 登録済み年度一覧（年の昇順）を返す。 */
  function years() {
    var src = (window.IPQ && window.IPQ.years) || [];
    return src.slice().sort(function (a, b) { return (a.year || 0) - (b.year || 0); });
  }

  function yearById(id) {
    var found = null;
    years().forEach(function (y) { if (y.id === id) found = y; });
    return found;
  }

  /**
   * 全年度・全問題を skip:true を除外してフラット化する。
   * id は "年度id-問題番号" 形式（例 "r07-26"）。
   * 呼び出しが多いためキャッシュするが、年度データは実行中に変わらない前提。
   */
  function allQuestions() {
    if (_cache) return _cache;
    var out = [];
    years().forEach(function (y) {
      (y.questions || []).forEach(function (q) {
        if (q.skip) return;
        var copy = Object.assign({}, q, {
          id: y.id + "-" + q.no,
          yearId: y.id,
          yearLabel: y.label
        });
        out.push(copy);
      });
    });
    _cache = out;
    return out;
  }

  function yearQuestions(yearId) {
    return allQuestions().filter(function (q) { return q.yearId === yearId; });
  }

  function byCategory(cat) {
    return allQuestions().filter(function (q) { return q.cat === cat; });
  }

  function bySub(cat, sub) {
    return allQuestions().filter(function (q) { return q.cat === cat && q.sub === sub; });
  }

  function questionById(id) {
    var found = null;
    allQuestions().forEach(function (q) { if (q.id === id) found = q; });
    return found;
  }

  /** cat -> { sub -> count } のマップを返す（分野別ドリルの一覧用）。 */
  function subcategories() {
    var map = {};
    allQuestions().forEach(function (q) {
      map[q.cat] = map[q.cat] || {};
      map[q.cat][q.sub] = (map[q.cat][q.sub] || 0) + 1;
    });
    return map;
  }

  return {
    CAT_LABELS: CAT_LABELS,
    CAT_ORDER: CAT_ORDER,
    years: years,
    yearById: yearById,
    allQuestions: allQuestions,
    yearQuestions: yearQuestions,
    byCategory: byCategory,
    bySub: bySub,
    questionById: questionById,
    subcategories: subcategories
  };
})();
