/**
 * modes.js
 * 各出題モード（今日のクエスト／年度別／分野別ドリル／弱点復習／模擬試験）の
 * 出題リストを組み立てるロジック。画面描画は行わない。
 */
window.App = window.App || {};

App.Modes = (function () {
  "use strict";
  var Data = App.Data, Game = App.Game, Stats = App.Stats, UI = App.UI;

  function pushUnique(list, seen, q) {
    if (!seen[q.id]) { seen[q.id] = true; list.push(q); }
  }

  /**
   * 今日のクエスト（10問）: 未回答問題と弱点分野を優先したバランス出題。
   * 優先順位: ①誤答してまだ卒業していない問題 ②弱点中分類の未回答問題 ③その他未回答問題 ④ランダム
   */
  function todaysQuest(n) {
    n = n || 10;
    var seen = {}, out = [];
    var allQ = Data.allQuestions();
    var history = Game.getHistory();

    Game.weakQuestions().forEach(function (q) { if (out.length < n) pushUnique(out, seen, q); });

    var weakSubs = Stats.subStats()
      .filter(function (s) { return s.accuracy !== null && s.accuracy < 0.7; })
      .sort(function (a, b) { return (b.count * (1 - b.accuracy)) - (a.count * (1 - a.accuracy)); });
    weakSubs.forEach(function (sub) {
      if (out.length >= n) return;
      var pool = allQ.filter(function (q) { return q.cat === sub.cat && q.sub === sub.sub && !history[q.id]; });
      UI.shuffle(pool).forEach(function (q) { if (out.length < n) pushUnique(out, seen, q); });
    });

    if (out.length < n) {
      var unanswered = allQ.filter(function (q) { return !history[q.id]; });
      UI.shuffle(unanswered).forEach(function (q) { if (out.length < n) pushUnique(out, seen, q); });
    }

    if (out.length < n) {
      UI.shuffle(allQ).forEach(function (q) { if (out.length < n) pushUnique(out, seen, q); });
    }

    return UI.shuffle(out.slice(0, n));
  }

  /** 弱点復習: 誤答が多い・最近誤答した問題を優先して最大n問。 */
  function weakReview(n) {
    n = n || 10;
    return Game.weakQuestions().slice(0, n);
  }

  /** 分野別ドリル: 指定カテゴリ（中分類指定時はさらに絞り込み）からランダムn問。 */
  function drillRandom(cat, sub, n) {
    n = n || 10;
    var pool = sub ? Data.bySub(cat, sub) : Data.byCategory(cat);
    return UI.sample(pool, Math.min(n, pool.length));
  }

  /** 模擬試験: 全年度からST35/MG20/TE45（不足時は取得可能数まで）をランダム抽出。 */
  function examBuild() {
    var targets = { ST: 35, MG: 20, TE: 45 };
    var out = [];
    Object.keys(targets).forEach(function (cat) {
      var pool = Data.byCategory(cat);
      out = out.concat(UI.sample(pool, Math.min(targets[cat], pool.length)));
    });
    return UI.shuffle(out);
  }

  /** 年度別クエストの1ステージ分（問(idx-1)*10+1 〜 idx*10）を返す。 */
  function yearStage(yearId, stageIndex) {
    var startNo = (stageIndex - 1) * 10 + 1, endNo = stageIndex * 10;
    return Data.yearQuestions(yearId)
      .filter(function (q) { return q.no >= startNo && q.no <= endNo; })
      .sort(function (a, b) { return a.no - b.no; });
  }

  return {
    todaysQuest: todaysQuest,
    weakReview: weakReview,
    drillRandom: drillRandom,
    examBuild: examBuild,
    yearStage: yearStage
  };
})();
