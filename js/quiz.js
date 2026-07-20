/**
 * quiz.js
 * クイズ実施中の状態管理と画面描画（出題・採点・解説・結果画面）を担う。
 * 呼び出し側（views.js / app.js）は App.Quiz.start(questions, meta) を呼ぶだけでよい。
 */
window.App = window.App || {};

App.Quiz = (function () {
  "use strict";
  var UI = App.UI, Game = App.Game, Sound = App.Sound;
  var LABELS = ["A", "B", "C", "D"];

  /** @type {Object|null} 現在進行中のクイズセッション */
  var session = null;

  /**
   * クイズを開始する。
   * @param {Array} questions 出題する問題オブジェクトの配列（Data.allQuestions()由来）
   * @param {Object} meta { mode, title, subtitle, stageKey, examTargets }
   */
  function start(questions, meta) {
    var list = questions.map(prepareQuestion);
    session = {
      mode: meta.mode,
      title: meta.title || "クエスト",
      subtitle: meta.subtitle || "",
      stageKey: meta.stageKey || null,
      list: list,
      index: 0,
      answered: false,
      chosenPos: null,
      deepOpen: false,
      correctCount: 0,
      combo: 0,
      maxCombo: 0,
      xpTotal: 0,
      leveledUp: false,
      wrongList: [],
      answers: []
    };
    renderQuestion();
  }

  /** 問題を複製し、選択肢の表示順（シャッフル）を事前計算して持たせる。 */
  function prepareQuestion(q) {
    var order = UI.shuffle([0, 1, 2, 3]);
    var correctPos = order.indexOf(q.a);
    return Object.assign({}, q, { _order: order, _correctPos: correctPos });
  }

  function currentQuestion() { return session.list ? session.list[session.index] : null; }

  function el(html) { return UI.el(html); }
  function app() { return document.getElementById("app"); }

  /** 現在の問題を描画する（未回答/回答済みの両状態に対応）。 */
  function renderQuestion() {
    var s = session;
    var qList = getList();
    var q = qList[s.index];
    var total = qList.length;
    var num = s.index + 1;
    var progressPct = Math.round((s.index) / total * 100);

    var hud =
      '<div class="hud">' +
        '<span class="chip">Q<span class="em">' + num + '</span>/' + total + '</span>' +
        '<span class="chip">正解 <span class="em">' + s.correctCount + '</span></span>' +
        '<span class="chip combo' + (s.combo >= 2 ? ' combo-hot' : '') + '">🔥 ' + s.combo + '</span>' +
      '</div>' +
      '<div class="progress-track"><div class="progress-bar" style="width:' + progressPct + '%"></div></div>';

    var imgNote = q.img ? '<div class="img-note">※ 図は文章で説明しています</div>' : "";
    var catTag = '<span class="tag">' + UI.escapeHtml(App.Data.CAT_LABELS[q.cat] || q.cat) + (q.sub ? ' / ' + UI.escapeHtml(q.sub) : '') + '</span>';

    var optsHtml = q._order.map(function (origIdx, pos) {
      var cls = "opt-btn";
      if (s.answered) {
        cls += " disabled";
        if (pos === q._correctPos) cls += " correct";
        else if (pos === s.chosenPos) cls += " wrong";
      }
      return '<button type="button" class="' + cls + '" data-pos="' + pos + '">' +
        '<span class="opt-label">' + LABELS[pos] + '</span>' +
        '<span class="opt-text">' + UI.nlToBr(q.choices[origIdx]) + '</span>' +
        '</button>';
    }).join("");

    var feedbackHtml = "";
    if (s.answered) {
      var isCorrect = s.chosenPos === q._correctPos;
      var deepBtn = q.deep ?
        '<button type="button" class="btn btn-ghost btn-small" id="deepToggle">🔍 深堀り解説を' + (s.deepOpen ? '閉じる' : '見る') + '</button>' : "";
      var deepBody = (q.deep && s.deepOpen) ? '<div class="deep-content">' + UI.nlToBr(q.deep) + '</div>' : "";
      feedbackHtml =
        '<div class="fb ' + (isCorrect ? 'fb-good' : 'fb-bad') + ' show">' +
          '<div class="fb-head">' + (isCorrect ? '⭕ 正解！' : '❌ 残念、正解は ' + LABELS[q._correctPos]) + '</div>' +
          '<div class="fb-exp">' + UI.nlToBr(q.exp || "") + '</div>' +
          deepBtn + deepBody +
        '</div>';
    }

    var nextLabel = (num >= total) ? "結果を見る 🏁" : "次の問題へ →";
    var nextBtn = s.answered ? '<button type="button" class="btn btn-primary btn-block" id="nextBtn">' + nextLabel + '</button>' : "";

    app().innerHTML = "";
    app().appendChild(el(
      '<div class="view view-quiz">' +
        '<button type="button" class="quiz-quit" id="quitBtn">← ホームにもどる</button>' +
        '<div class="card">' +
          hud +
          '<div class="qtypebar">' + catTag + '</div>' +
          imgNote +
          '<div class="qtext">' + UI.nlToBr(q.q) + '</div>' +
          '<div class="options">' + optsHtml + '</div>' +
          feedbackHtml +
        '</div>' +
        '<div class="quiz-footer">' + nextBtn + '</div>' +
      '</div>'
    ));

    document.getElementById("quitBtn").addEventListener("click", quitQuiz);
    if (!s.answered) {
      document.querySelectorAll(".opt-btn").forEach(function (btn) {
        btn.addEventListener("click", function () { selectChoice(parseInt(btn.dataset.pos, 10)); });
      });
    } else {
      var nb = document.getElementById("nextBtn");
      if (nb) nb.addEventListener("click", goNext);
      var dt = document.getElementById("deepToggle");
      if (dt) dt.addEventListener("click", function () { s.deepOpen = !s.deepOpen; renderQuestion(); });
    }
  }

  function getList() { return session.list; }

  /** ユーザーが選択肢をクリックしたときの採点処理。 */
  function selectChoice(pos) {
    var s = session;
    if (s.answered) return;
    var q = getList()[s.index];
    var isCorrect = pos === q._correctPos;
    Sound.playAnswer(isCorrect);
    s.answered = true;
    s.chosenPos = pos;
    s.answers.push({ id: q.id, cat: q.cat, isCorrect: isCorrect });

    if (isCorrect) {
      s.correctCount++;
      s.combo++;
      if (s.combo > s.maxCombo) s.maxCombo = s.combo;
    } else {
      s.combo = 0;
      s.wrongList.push(q);
    }

    var res = Game.applyAnswer(q, isCorrect, s.combo);
    s.xpTotal += res.xpGained;
    if (res.leveledUp) s.leveledUp = true;
    if (res.newBadges && res.newBadges.length) {
      res.newBadges.forEach(function (id) {
        var b = Game.BADGES[id];
        if (b) UI.toast(b.icon + " バッジ獲得: " + b.name);
      });
    }
    if (s.combo === 3) UI.toast("🔥 3連続正解！コンボボーナス！");
    if (s.combo === 5) UI.toast("🔥🔥 5連続！絶好調！");
    if (s.combo === 10) UI.toast("⚡ 10連続！伝説の一撃！");

    renderQuestion();
  }

  function goNext() {
    var s = session;
    s.index++;
    s.answered = false;
    s.chosenPos = null;
    s.deepOpen = false;
    if (s.index >= getList().length) finish();
    else renderQuestion();
  }

  var quitArmed = null;
  function quitQuiz() {
    // ネイティブconfirmは使わず、3秒以内の二度押しで中断する方式
    if (quitArmed && Date.now() - quitArmed < 3000) {
      quitArmed = null;
      session = null;
      App.Views.renderHome();
      return;
    }
    quitArmed = Date.now();
    UI.toast("進行はリセットされます。中断するならもう一度押してね");
  }

  /** ランク判定: S90+/A80+/B70+/C60+/D未満 */
  function rankForPct(pct) {
    if (pct >= 90) return "S";
    if (pct >= 80) return "A";
    if (pct >= 70) return "B";
    if (pct >= 60) return "C";
    return "D";
  }

  /** 模擬試験のIPA方式疑似スコアを計算する。 */
  function computeExamResult(s) {
    var cats = { ST: { correct: 0, total: 0 }, MG: { correct: 0, total: 0 }, TE: { correct: 0, total: 0 } };
    s.answers.forEach(function (a) {
      if (!cats[a.cat]) cats[a.cat] = { correct: 0, total: 0 };
      cats[a.cat].total++;
      if (a.isCorrect) cats[a.cat].correct++;
    });
    var catScores = {};
    Object.keys(cats).forEach(function (cat) {
      var c = cats[cat];
      catScores[cat] = c.total > 0 ? Math.round((c.correct / c.total) * 1000) : 0;
    });
    var totalCount = s.answers.length;
    var overallScore = totalCount > 0 ? Math.round((s.correctCount / totalCount) * 1000) : 0;
    var pass = overallScore >= 600 && Object.keys(catScores).every(function (cat) {
      return cats[cat].total === 0 || catScores[cat] >= 300;
    });
    return { catScores: catScores, catCounts: cats, overallScore: overallScore, pass: pass };
  }

  /** クイズ終了処理。ランク・XP・バッジを確定し、結果画面を描画する。 */
  function finish() {
    var s = session;
    var total = getList().length;
    var pct = total > 0 ? Math.round((s.correctCount / total) * 100) : 0;
    var rank = rankForPct(pct);
    var perfect = s.correctCount === total && total > 0;

    var examResult = (s.mode === "exam") ? computeExamResult(s) : null;

    var newBadges = Game.checkResultBadges({ perfect: perfect, rank: rank, examPass: examResult ? examResult.pass : false });
    newBadges.forEach(function (id) {
      var b = Game.BADGES[id];
      if (b) UI.toast(b.icon + " バッジ獲得: " + b.name);
    });

    if (s.mode === "year-stage" && s.stageKey) {
      Game.saveStageResult(s.stageKey, pct, rank);
    }

    s.result = { pct: pct, rank: rank, perfect: perfect, newBadges: newBadges, examResult: examResult, total: total };
    renderResult();
  }

  /** 結果画面を描画する。 */
  function renderResult() {
    var s = session;
    var r = s.result;
    var msgMap = {
      S: "かんぺき！絶対合格、まちがいなし！",
      A: "よくできました！この調子で突き進もう！",
      B: "いい感じ！あと少しで安心圏、復習でつめよう。",
      C: "ここからが伸びどころ。まちがえた問題を復習しよう！",
      D: "大丈夫、解説を読み直せば必ず伸びる。もう一回いこう！"
    };

    var examHtml = "";
    if (r.examResult) {
      var ex = r.examResult;
      var rows = App.Data.CAT_ORDER.map(function (cat) {
        var c = ex.catCounts[cat];
        var score = ex.catScores[cat];
        var ok = c.total === 0 || score >= 300;
        return '<div class="exam-row ' + (ok ? "" : "exam-ng") + '">' +
          '<span class="exam-cat">' + App.Data.CAT_LABELS[cat] + '</span>' +
          '<span class="exam-detail">' + c.correct + '/' + c.total + '問</span>' +
          '<span class="exam-score">' + score + '点</span>' +
        '</div>';
      }).join("");
      examHtml =
        '<div class="exam-summary">' +
          '<div class="exam-overall">総合スコア <b>' + ex.overallScore + '</b> / 1000点</div>' +
          rows +
          '<div class="exam-judge ' + (ex.pass ? "pass" : "fail") + '">' +
            (ex.pass ? "🎓 合格ライン突破！絶対合格まであと一歩！" : "📖 まだ合格ラインには届かなかったけど、大丈夫！復習で伸ばそう。") +
          '</div>' +
        '</div>';
    }

    var badgeHtml = r.newBadges.length ?
      '<div class="badge-row">' + r.newBadges.map(function (id) {
        var b = Game.BADGES[id];
        return '<div class="badge-pill">' + b.icon + ' ' + UI.escapeHtml(b.name) + ' GET!</div>';
      }).join("") + '</div>' : "";

    var wrongHtml = "";
    if (s.wrongList.length) {
      wrongHtml = '<div class="wrong-list"><div class="wrong-list-title">まちがえた問題（タップで解説）</div>' +
        s.wrongList.map(function (q, i) {
          return '<div class="wrong-item" data-idx="' + i + '">' +
            '<div class="wrong-item-head"><span class="wrong-q">' + UI.nlToBr(q.q.split("\n")[0]) + '</span><span class="wrong-toggle">▼</span></div>' +
            '<div class="wrong-item-body hidden">' +
              '<div class="fb-exp">' + UI.nlToBr(q.exp || "") + '</div>' +
              (q.deep ? '<div class="deep-content">' + UI.nlToBr(q.deep) + '</div>' : "") +
            '</div>' +
          '</div>';
        }).join("") +
      '</div>';
    } else {
      wrongHtml = '<div class="muted center">まちがい0問！すばらしい成績！</div>';
    }

    app().innerHTML = "";
    app().appendChild(el(
      '<div class="view view-result">' +
        '<div class="card center">' +
          '<div class="muted">' + UI.escapeHtml(s.title) + ' の結果</div>' +
          '<div class="rank-big rank-' + r.rank + '">' + r.rank + '</div>' +
          '<div class="result-pct">正答率 ' + r.pct + '%</div>' +
          '<div class="muted">' + s.correctCount + ' / ' + r.total + '問正解　｜　最大コンボ ' + s.maxCombo + '　｜　獲得XP +' + s.xpTotal + '</div>' +
          '<div class="result-msg">' + msgMap[r.rank] + '</div>' +
          examHtml +
          badgeHtml +
          wrongHtml +
          '<div class="row" style="margin-top:16px">' +
            '<button type="button" class="btn btn-secondary" id="retryBtn">もう一度</button>' +
            '<button type="button" class="btn btn-primary" id="homeBtn">ホームへ →</button>' +
          '</div>' +
        '</div>' +
      '</div>'
    ));

    document.getElementById("homeBtn").addEventListener("click", function () { session = null; App.Views.renderHome(); });
    document.getElementById("retryBtn").addEventListener("click", function () {
      var raw = getList().map(function (q) {
        var plain = Object.assign({}, q);
        delete plain._order; delete plain._correctPos;
        return plain;
      });
      start(raw, { mode: s.mode, title: s.title, subtitle: s.subtitle, stageKey: s.stageKey });
    });
    document.querySelectorAll(".wrong-item").forEach(function (item) {
      item.querySelector(".wrong-item-head").addEventListener("click", function () {
        var body = item.querySelector(".wrong-item-body");
        body.classList.toggle("hidden");
        item.querySelector(".wrong-toggle").textContent = body.classList.contains("hidden") ? "▼" : "▲";
      });
    });

    if (s.leveledUp) setTimeout(function () { UI.toast("🆙 レベルアップ！"); }, 350);
  }

  return { start: start, rankForPct: rankForPct };
})();
