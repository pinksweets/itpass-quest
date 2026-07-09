/**
 * stats.js
 * 傾向ダッシュボード用の集計処理（出題数・正答率・カバレッジ・弱点分野の抽出）。
 */
window.App = window.App || {};

App.Stats = (function () {
  "use strict";
  var Data = App.Data, Game = App.Game;

  /**
   * 中分類ごとの集計を返す。
   * @returns {Array<{cat,sub,count,answered,accuracy:number|null}>}
   */
  function subStats() {
    var history = Game.getHistory();
    var qs = Data.allQuestions();
    var map = {};
    qs.forEach(function (q) {
      var key = q.cat + "|" + q.sub;
      if (!map[key]) map[key] = { cat: q.cat, sub: q.sub, count: 0, answered: 0, sumC: 0, sumAttempts: 0 };
      var s = map[key];
      s.count++;
      var h = history[q.id];
      if (h && (h.c + h.w) > 0) {
        s.answered++;
        s.sumC += h.c;
        s.sumAttempts += h.c + h.w;
      }
    });
    return Object.keys(map).map(function (key) {
      var s = map[key];
      return {
        cat: s.cat, sub: s.sub, count: s.count, answered: s.answered,
        accuracy: s.sumAttempts > 0 ? s.sumC / s.sumAttempts : null
      };
    });
  }

  /** 大分類(ST/MG/TE)ごとの集計を返す。 */
  function categoryStats() {
    var history = Game.getHistory();
    var qs = Data.allQuestions();
    var map = { ST: { cat: "ST", count: 0, answered: 0, sumC: 0, sumAttempts: 0 },
                MG: { cat: "MG", count: 0, answered: 0, sumC: 0, sumAttempts: 0 },
                TE: { cat: "TE", count: 0, answered: 0, sumC: 0, sumAttempts: 0 } };
    qs.forEach(function (q) {
      var m = map[q.cat];
      if (!m) return;
      m.count++;
      var h = history[q.id];
      if (h && (h.c + h.w) > 0) {
        m.answered++;
        m.sumC += h.c;
        m.sumAttempts += h.c + h.w;
      }
    });
    return Data.CAT_ORDER.map(function (cat) {
      var m = map[cat];
      return {
        cat: cat, count: m.count, answered: m.answered,
        accuracy: m.sumAttempts > 0 ? m.sumC / m.sumAttempts : null
      };
    });
  }

  /**
   * 弱点上位3分野を返す（出題数が多く正答率が低いほど優先度が高い）。
   * 一度も回答していない分野は対象外（正答率が未定のため）。
   */
  function weakTop3() {
    // 正答率が十分低い（80%未満）分野のみを弱点候補とする。データが少なく
    // 高正答率の分野しかない場合は、無理に3件埋めずに少数件・0件を返す。
    var subs = subStats().filter(function (s) { return s.accuracy !== null && s.accuracy < 0.8; });
    subs.forEach(function (s) { s.score = s.count * (1 - s.accuracy); });
    subs.sort(function (a, b) { return b.score - a.score; });
    return subs.slice(0, 3);
  }

  /** 全体の正答率（0-1、未回答ならnull）。 */
  function overallAccuracy() {
    var history = Game.getHistory();
    var c = 0, w = 0;
    Object.keys(history).forEach(function (id) {
      c += history[id].c; w += history[id].w;
    });
    return (c + w) > 0 ? c / (c + w) : null;
  }

  /** 全体の回答数（延べ数ではなく回答したユニーク問題数）。 */
  function answeredCount() {
    var history = Game.getHistory();
    return Object.keys(history).filter(function (id) {
      var h = history[id];
      return (h.c + h.w) > 0;
    }).length;
  }

  return {
    subStats: subStats,
    categoryStats: categoryStats,
    weakTop3: weakTop3,
    overallAccuracy: overallAccuracy,
    answeredCount: answeredCount
  };
})();
