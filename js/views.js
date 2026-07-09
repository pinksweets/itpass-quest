/**
 * views.js
 * ホーム・年度選択・ステージ選択・分野別ドリル・模擬試験確認・ダッシュボード・
 * バッジ一覧など、クイズ実施画面以外のすべての画面描画を担当する。
 */
window.App = window.App || {};

App.Views = (function () {
  "use strict";
  var UI = App.UI, Data = App.Data, Game = App.Game, Stats = App.Stats, Modes = App.Modes, Quiz = App.Quiz;

  function app() { return document.getElementById("app"); }
  function el(html) { return UI.el(html); }

  // ---------------------------------------------------------------
  // ホーム画面
  // ---------------------------------------------------------------
  function renderHome() {
    var profile = Game.getProfile();
    var lp = Game.levelProgress(profile.xp);
    var acc = Stats.overallAccuracy();
    var accPct = acc === null ? "―" : UI.pct(acc) + "%";
    var totalQuestions = Data.allQuestions().length;

    var html =
      '<div class="view view-home">' +
        '<div class="home-title">' +
          '<div class="app-logo">🗡️🛡️</div>' +
          '<h1>ITパスポートクエスト</h1>' +
          '<div class="app-sub">〜絶対合格への道〜</div>' +
        '</div>' +
        '<div class="card status-card">' +
          '<div class="status-top">' +
            '<div class="level-badge">Lv.' + lp.level + '</div>' +
            '<div class="level-bar-wrap">' +
              '<div class="level-bar-track"><div class="level-bar-fill" style="width:' + Math.round(lp.ratio * 100) + '%"></div></div>' +
              '<div class="level-bar-label">XP ' + profile.xp + ' (次のレベルまで ' + Math.max(0, lp.nextFloor - profile.xp) + ')</div>' +
            '</div>' +
          '</div>' +
          '<div class="stat-grid">' +
            statBox("🔥", profile.streakDays, "日連続学習") +
            statBox("📝", profile.totalAnswered, "総回答数") +
            statBox("🎯", accPct, "総合正答率") +
            statBox("🏅", profile.badges.length, "バッジ") +
          '</div>' +
          (totalQuestions === 0 ? '<div class="warn-note">問題データがまだ配置されていません。data/r03.js〜r07.js を配置すると出題されます。</div>' : "") +
        '</div>' +

        '<button type="button" class="btn btn-quest" id="todayBtn">⚔️ 今日のクエストへ出発！</button>' +

        '<div class="menu-grid">' +
          menuCard("year", "🗺️", "年度別クエスト", "年度ごとに100問を10ステージで攻略") +
          menuCard("drill", "📚", "分野別ドリル", "ST/MG/TEから狙って鍛える") +
          menuCard("weak", "🩹", "弱点復習", "まちがえた問題を集中対策") +
          menuCard("exam", "🏆", "模擬試験", "本番形式の100問にチャレンジ") +
          menuCard("dash", "📊", "傾向ダッシュボード", "出題傾向と自分の弱点を分析") +
          menuCard("badges", "🎖️", "バッジ一覧", "獲得したバッジを見る") +
        '</div>' +
        '<div class="foot">絶対合格！ ITパスポートクエスト</div>' +
      '</div>';

    app().innerHTML = "";
    app().appendChild(el(html));

    document.getElementById("todayBtn").addEventListener("click", startTodaysQuest);
    document.querySelectorAll(".menu-card").forEach(function (node) {
      node.addEventListener("click", function () { onMenuSelect(node.dataset.menu); });
    });
  }

  function statBox(icon, value, label) {
    return '<div class="stat-box"><div class="stat-icon">' + icon + '</div><div class="stat-value">' + value + '</div><div class="stat-label">' + label + '</div></div>';
  }
  function menuCard(key, icon, title, desc) {
    return '<div class="menu-card" data-menu="' + key + '">' +
      '<div class="menu-icon">' + icon + '</div>' +
      '<div class="menu-body"><div class="menu-title">' + title + '</div><div class="menu-desc">' + desc + '</div></div>' +
      '<div class="menu-arrow">›</div>' +
    '</div>';
  }

  function onMenuSelect(key) {
    if (key === "year") return renderYearSelect();
    if (key === "drill") return renderDrillCategorySelect();
    if (key === "weak") return startWeakReview();
    if (key === "exam") return renderExamConfirm();
    if (key === "dash") return renderDashboard();
    if (key === "badges") return renderBadges();
  }

  function startTodaysQuest() {
    var list = Modes.todaysQuest(10);
    if (!list.length) { UI.toast("問題データがありません。data/r0X.js を配置してください。"); return; }
    Quiz.start(list, { mode: "today", title: "今日のクエスト", subtitle: "今日の10問" });
  }

  function startWeakReview() {
    var list = Modes.weakReview(10);
    if (!list.length) { UI.toast("まちがえた問題がありません。素晴らしい！"); return; }
    Quiz.start(list, { mode: "weak", title: "弱点復習", subtitle: list.length + "問" });
  }

  // ---------------------------------------------------------------
  // 年度別クエスト
  // ---------------------------------------------------------------
  function renderYearSelect() {
    var years = Data.years();
    var cardsHtml = years.length ? years.map(function (y) {
      var qCount = Data.yearQuestions(y.id).length;
      return '<div class="year-card" data-year="' + y.id + '">' +
        '<div class="year-name">' + UI.escapeHtml(y.label) + '</div>' +
        '<div class="year-count">全' + qCount + '問</div>' +
        '<div class="menu-arrow">›</div>' +
      '</div>';
    }).join("") : '<div class="warn-note">年度データがまだありません。</div>';

    renderSubScreen("年度別クエスト", "年度を選んでステージに挑もう", cardsHtml, renderHome);

    document.querySelectorAll(".year-card").forEach(function (node) {
      node.addEventListener("click", function () { renderStageSelect(node.dataset.year); });
    });
  }

  function renderStageSelect(yearId) {
    var year = Data.yearById(yearId);
    var qs = Data.yearQuestions(yearId);
    var stageCount = Math.max(1, Math.ceil(Math.max.apply(null, qs.map(function (q) { return q.no; }).concat([0])) / 10));
    var results = Game.getStageResults();

    var stagesHtml = "";
    for (var i = 1; i <= stageCount; i++) {
      var key = yearId + "-" + i;
      var r = results[key];
      var startNo = (i - 1) * 10 + 1, endNo = i * 10;
      var status = r && r.cleared ? ('クリア済み ★' + r.rank + '（正答率' + r.best + '%）') : "未挑戦";
      stagesHtml += '<div class="stage-card" data-stage="' + i + '">' +
        '<div class="stage-no">' + i + '</div>' +
        '<div class="stage-body">' +
          '<div class="stage-title">問' + startNo + '〜' + endNo + '</div>' +
          '<div class="stage-status">' + status + '</div>' +
        '</div>' +
        '<div class="menu-arrow">›</div>' +
      '</div>';
    }

    renderSubScreen(
      (year ? year.label : yearId) + " のステージ",
      "自由に挑戦できます。何度でも挑戦OK！",
      stagesHtml,
      renderYearSelect
    );

    document.querySelectorAll(".stage-card").forEach(function (node) {
      node.addEventListener("click", function () {
        var idx = parseInt(node.dataset.stage, 10);
        var list = Modes.yearStage(yearId, idx);
        if (!list.length) { UI.toast("この範囲には出題可能な問題がありません。"); return; }
        Quiz.start(list, {
          mode: "year-stage",
          title: (year ? year.label : yearId) + " ステージ" + idx,
          subtitle: "問" + ((idx - 1) * 10 + 1) + "〜" + (idx * 10),
          stageKey: yearId + "-" + idx
        });
      });
    });
  }

  // ---------------------------------------------------------------
  // 分野別ドリル
  // ---------------------------------------------------------------
  function renderDrillCategorySelect() {
    var subMap = Data.subcategories();
    var cardsHtml = Data.CAT_ORDER.map(function (cat) {
      var count = Data.byCategory(cat).length;
      return '<div class="cat-card" data-cat="' + cat + '">' +
        '<div class="cat-name">' + Data.CAT_LABELS[cat] + '</div>' +
        '<div class="cat-count">全' + count + '問</div>' +
        '<div class="menu-arrow">›</div>' +
      '</div>';
    }).join("");

    renderSubScreen("分野別ドリル", "大分類を選んでね", cardsHtml, renderHome);

    document.querySelectorAll(".cat-card").forEach(function (node) {
      node.addEventListener("click", function () { renderDrillSubSelect(node.dataset.cat); });
    });
  }

  function renderDrillSubSelect(cat) {
    var subMap = Data.subcategories()[cat] || {};
    var subNames = Object.keys(subMap).sort(function (a, b) { return subMap[b] - subMap[a]; });
    var history = Game.getHistory();
    var subStatsByKey = {};
    Stats.subStats().forEach(function (s) { subStatsByKey[s.cat + "|" + s.sub] = s; });

    var allCard = '<div class="sub-card" data-sub="">' +
      '<div class="sub-card-body"><div class="sub-name">🎲 ' + Data.CAT_LABELS[cat] + ' 全体からランダム10問</div></div>' +
      '<div class="menu-arrow">›</div>' +
    '</div>';

    var cardsHtml = allCard + subNames.map(function (sub) {
      var s = subStatsByKey[cat + "|" + sub];
      var accTxt = (s && s.accuracy !== null) ? ("正答率" + UI.pct(s.accuracy) + "%") : "未回答";
      return '<div class="sub-card" data-sub="' + UI.escapeHtml(sub) + '">' +
        '<div class="sub-card-body">' +
          '<div class="sub-name">' + UI.escapeHtml(sub) + '</div>' +
          '<div class="sub-meta">全' + subMap[sub] + '問　' + accTxt + '</div>' +
        '</div>' +
        '<div class="menu-arrow">›</div>' +
      '</div>';
    }).join("");

    renderSubScreen(Data.CAT_LABELS[cat] + " ドリル", "中分類を選ぶとランダム10問が出題されます", cardsHtml, renderDrillCategorySelect);

    document.querySelectorAll(".sub-card").forEach(function (node) {
      node.addEventListener("click", function () {
        var sub = node.dataset.sub || null;
        var list = Modes.drillRandom(cat, sub, 10);
        if (!list.length) { UI.toast("この分野の問題がありません。"); return; }
        Quiz.start(list, {
          mode: "drill",
          title: Data.CAT_LABELS[cat] + (sub ? " / " + sub : "") + " ドリル",
          subtitle: list.length + "問"
        });
      });
    });
  }

  // ---------------------------------------------------------------
  // 模擬試験
  // ---------------------------------------------------------------
  function renderExamConfirm() {
    var counts = Data.CAT_ORDER.map(function (cat) { return { cat: cat, n: Data.byCategory(cat).length }; });
    var enough = counts.every(function (c) { return c.n > 0; });
    var bodyHtml =
      '<div class="exam-desc">' +
        '<p>全年度から <b>ST35問・MG20問・TE45問</b> の合計100問をランダム抽出した本番形式の模擬試験です。</p>' +
        '<p>終了後にIPA方式の疑似スコア（総合1000点満点・分野別1000点満点）を判定します。</p>' +
        '<p class="muted">合格基準: 総合600点以上 かつ 各分野別評価点300点以上</p>' +
        '<p class="muted">中断する場合は「ホームにもどる」から確認ダイアログが出ます。進行状態は保存されません。</p>' +
      '</div>' +
      '<div class="stat-grid" style="margin-top:10px">' +
        counts.map(function (c) { return statBox("📄", c.n + "問", Data.CAT_LABELS[c.cat]); }).join("") +
      '</div>' +
      '<button type="button" class="btn btn-quest" id="examStartBtn"' + (enough ? "" : " disabled") + '>🏆 模擬試験を開始する</button>';

    renderSubScreen("模擬試験", "本番形式100問チャレンジ", bodyHtml, renderHome, true);

    var startBtn = document.getElementById("examStartBtn");
    if (startBtn) startBtn.addEventListener("click", function () {
      if (!enough) { UI.toast("問題データが不足しています。"); return; }
      var list = Modes.examBuild();
      Quiz.start(list, { mode: "exam", title: "模擬試験", subtitle: list.length + "問" });
    });
  }

  // ---------------------------------------------------------------
  // 傾向ダッシュボード
  // ---------------------------------------------------------------
  function renderDashboard() {
    var catStats = Stats.categoryStats();
    var maxCount = Math.max(1, Math.max.apply(null, catStats.map(function (c) { return c.count; })));

    var catBars = catStats.map(function (c) {
      var widthPct = Math.round((c.count / maxCount) * 100);
      var accPct = c.accuracy === null ? 0 : UI.pct(c.accuracy);
      var accLabel = c.accuracy === null ? "未回答" : accPct + "%";
      return '<div class="bar-row">' +
        '<div class="bar-label">' + Data.CAT_LABELS[c.cat] + '</div>' +
        '<div class="bar-track">' +
          '<div class="bar-fill-count" style="width:' + widthPct + '%"></div>' +
          '<div class="bar-fill-acc" style="width:' + accPct + '%"></div>' +
        '</div>' +
        '<div class="bar-nums">出題' + c.count + '問／正答率' + accLabel + '／カバレッジ' + (c.count ? UI.pct(c.answered / c.count) : 0) + '%</div>' +
      '</div>';
    }).join("");

    var subStats = Stats.subStats().sort(function (a, b) { return b.count - a.count; });
    var maxSubCount = Math.max(1, Math.max.apply(null, subStats.map(function (s) { return s.count; })));
    var subBars = subStats.map(function (s) {
      var widthPct = Math.round((s.count / maxSubCount) * 100);
      var accPct = s.accuracy === null ? 0 : UI.pct(s.accuracy);
      var accLabel = s.accuracy === null ? "未回答" : accPct + "%";
      return '<div class="bar-row bar-row-sub">' +
        '<div class="bar-label">' + Data.CAT_LABELS[s.cat] + '/' + UI.escapeHtml(s.sub) + '</div>' +
        '<div class="bar-track">' +
          '<div class="bar-fill-count" style="width:' + widthPct + '%"></div>' +
          '<div class="bar-fill-acc" style="width:' + accPct + '%"></div>' +
        '</div>' +
        '<div class="bar-nums">出題' + s.count + '問／正答率' + accLabel + '</div>' +
      '</div>';
    }).join("");

    var weak3 = Stats.weakTop3();
    var weakHtml = weak3.length ?
      '<div class="weak-list">' + weak3.map(function (s, i) {
        return '<div class="weak-item">' +
          '<div class="weak-rank">弱点' + (i + 1) + '</div>' +
          '<div class="weak-name">' + Data.CAT_LABELS[s.cat] + ' / ' + UI.escapeHtml(s.sub) + '</div>' +
          '<div class="weak-detail">出題' + s.count + '問・正答率' + UI.pct(s.accuracy) + '%</div>' +
          '<div class="weak-tip">この分野を今日のクエストで強化しよう！</div>' +
        '</div>';
      }).join("") + '</div>' :
      '<div class="muted">まだ十分な回答データがありません。問題に挑戦して弱点を見つけよう！</div>';

    var bodyHtml =
      '<div class="dash-section-title">大分類別 出題数・正答率</div>' +
      '<div class="bar-legend"><span class="legend-count">■出題数比率</span><span class="legend-acc">■あなたの正答率</span></div>' +
      catBars +
      '<div class="dash-section-title">あなたの弱点TOP3</div>' +
      weakHtml +
      '<div class="dash-section-title">中分類別 出題数・正答率</div>' +
      subBars;

    renderSubScreen("傾向ダッシュボード", "出題傾向とあなたの弱点を分析", bodyHtml, renderHome);
  }

  // ---------------------------------------------------------------
  // バッジ一覧
  // ---------------------------------------------------------------
  function renderBadges() {
    var profile = Game.getProfile();
    var ids = Object.keys(Game.BADGES);
    var html = '<div class="badge-grid">' + ids.map(function (id) {
      var b = Game.BADGES[id];
      var got = profile.badges.indexOf(id) !== -1;
      return '<div class="badge-card ' + (got ? "got" : "locked") + '">' +
        '<div class="badge-card-icon">' + (got ? b.icon : "🔒") + '</div>' +
        '<div class="badge-card-name">' + UI.escapeHtml(b.name) + '</div>' +
        '<div class="badge-card-desc">' + UI.escapeHtml(b.desc) + '</div>' +
      '</div>';
    }).join("") + '</div>';

    renderSubScreen("バッジ一覧", "獲得数 " + profile.badges.length + " / " + ids.length, html, renderHome);
  }

  // ---------------------------------------------------------------
  // 共通: サブ画面の枠（ヘッダー＋戻るボタン）
  // ---------------------------------------------------------------
  function renderSubScreen(title, subtitle, bodyHtml, backFn, noCardWrap) {
    var inner = noCardWrap ? bodyHtml : ('<div class="card">' + bodyHtml + '</div>');
    app().innerHTML = "";
    app().appendChild(el(
      '<div class="view view-sub">' +
        '<button type="button" class="back-btn" id="backBtn">← 戻る</button>' +
        '<h2 class="sub-title">' + UI.escapeHtml(title) + '</h2>' +
        '<div class="sub-subtitle">' + UI.escapeHtml(subtitle) + '</div>' +
        inner +
      '</div>'
    ));
    document.getElementById("backBtn").addEventListener("click", backFn);
  }

  return {
    renderHome: renderHome,
    renderYearSelect: renderYearSelect,
    renderStageSelect: renderStageSelect,
    renderDrillCategorySelect: renderDrillCategorySelect,
    renderDrillSubSelect: renderDrillSubSelect,
    renderExamConfirm: renderExamConfirm,
    renderDashboard: renderDashboard,
    renderBadges: renderBadges
  };
})();
