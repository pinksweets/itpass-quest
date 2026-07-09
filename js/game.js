/**
 * game.js
 * XP・レベル・バッジ・連続学習日数(streak)・回答履歴（正答/誤答カウント）を管理する。
 * 保存形式:
 *   ipq_profile : { xp, totalAnswered, totalCorrect, streakDays, lastStudyDate, badges:[id,...] }
 *   ipq_history : { "r07-1": {c,w,last,lastCorrect,streak}, ... }
 *   ipq_stageResults : { "r07-1": {best, plays, cleared, rank} }  ※年度id-ステージ番号がキー
 */
window.App = window.App || {};

App.Game = (function () {
  "use strict";
  var St = App.Storage, UI = App.UI, Data = App.Data;

  /** バッジ定義。10種類以上、名前と説明を持つ。 */
  var BADGES = {
    first_clear:   { icon: "🎉", name: "初クエストクリア", desc: "はじめての10問クエストをクリアした" },
    answered_100:  { icon: "💯", name: "百問踏破",       desc: "累計100問に回答した" },
    answered_500:  { icon: "🏆", name: "五百問踏破",     desc: "累計500問に回答した" },
    st_50:         { icon: "📈", name: "ストラテジ探究者", desc: "ストラテジ系で50問正解した" },
    mg_50:         { icon: "🧭", name: "マネジメント達人", desc: "マネジメント系で50問正解した" },
    te_50:         { icon: "💻", name: "テクノロジ賢者",  desc: "テクノロジ系で50問正解した" },
    exam_pass:     { icon: "🎓", name: "模試合格",       desc: "模擬試験で合格基準を突破した" },
    rank_s:        { icon: "⭐", name: "Sランク獲得",     desc: "いずれかのクエストでSランクを獲得した" },
    streak_7:      { icon: "🔥", name: "七日間の勇者",   desc: "7日連続で学習した" },
    combo_10:      { icon: "⚡", name: "コンボマスター",  desc: "10連続正解を達成した" },
    level_10:      { icon: "🛡️", name: "レベル10到達",   desc: "キャラクターレベル10に到達した" },
    perfect_stage: { icon: "✨", name: "パーフェクト",    desc: "10問すべて正解でクリアした" }
  };

  var DEFAULT_PROFILE = {
    xp: 0,
    totalAnswered: 0,
    totalCorrect: 0,
    streakDays: 0,
    lastStudyDate: null,
    badges: []
  };

  /** プロフィールを読み込む（不正データ時は初期値をベースにマージ）。 */
  function getProfile() {
    var p = St.get("profile", null);
    if (!p || typeof p !== "object") return clone(DEFAULT_PROFILE);
    var merged = Object.assign({}, DEFAULT_PROFILE, p);
    if (!Array.isArray(merged.badges)) merged.badges = [];
    return merged;
  }
  function saveProfile(p) { St.set("profile", p); }

  function getHistory() {
    var h = St.get("history", null);
    return (h && typeof h === "object") ? h : {};
  }
  function saveHistory(h) { St.set("history", h); }

  function getStageResults() {
    var s = St.get("stageResults", null);
    return (s && typeof s === "object") ? s : {};
  }
  function saveStageResults(s) { St.set("stageResults", s); }

  function clone(o) { return JSON.parse(JSON.stringify(o)); }

  /** XPからレベルを算出する（level = floor(sqrt(xp/50)) + 1）。 */
  function levelForXp(xp) {
    return Math.floor(Math.sqrt(Math.max(0, xp) / 50)) + 1;
  }
  /** 指定レベルに到達するために必要なXPの下限値。 */
  function xpForLevel(level) {
    return Math.pow(Math.max(0, level - 1), 2) * 50;
  }
  /** 次のレベルまでの必要XPと現在の進捗率(0-1)を返す。 */
  function levelProgress(xp) {
    var lv = levelForXp(xp);
    var curFloor = xpForLevel(lv);
    var nextFloor = xpForLevel(lv + 1);
    var span = nextFloor - curFloor;
    var ratio = span > 0 ? (xp - curFloor) / span : 1;
    return { level: lv, xpIntoLevel: xp - curFloor, xpSpan: span, ratio: ratio, nextFloor: nextFloor };
  }

  /** 学習日を記録し、streakDaysを更新する（1日1回だけ加算）。 */
  function touchStreak(profile) {
    var today = UI.todayStr();
    if (profile.lastStudyDate === today) return profile;
    if (profile.lastStudyDate) {
      var diffDays = Math.round((toUTC(today) - toUTC(profile.lastStudyDate)) / 86400000);
      profile.streakDays = (diffDays === 1) ? profile.streakDays + 1 : 1;
    } else {
      profile.streakDays = 1;
    }
    profile.lastStudyDate = today;
    return profile;
  }
  function toUTC(ymd) {
    var parts = ymd.split("-").map(Number);
    return Date.UTC(parts[0], parts[1] - 1, parts[2]);
  }

  /**
   * 1問への回答結果を反映する。履歴更新・XP付与・streak更新・バッジ判定を行う。
   * @param {Object} q 問題オブジェクト（id, catを含む）
   * @param {boolean} isCorrect 正解したか
   * @param {number} sessionCombo この回答を含めた現在の連続正解数（不正解なら0）
   * @returns {{xpGained:number, leveledUp:boolean, level:number, newBadges:string[]}}
   */
  function applyAnswer(q, isCorrect, sessionCombo) {
    var history = getHistory();
    var entry = history[q.id] || { c: 0, w: 0, last: null, lastCorrect: null, streak: 0 };
    var isFirstCorrectEver = isCorrect && entry.c === 0;

    var xpGained = 0;
    if (isCorrect) {
      entry.c++;
      entry.streak++;
      xpGained += 10;
      if (sessionCombo >= 2) xpGained += Math.min(sessionCombo, 10);
      if (isFirstCorrectEver) xpGained += 5;
    } else {
      entry.w++;
      entry.streak = 0;
    }
    entry.last = UI.todayStr();
    entry.lastCorrect = isCorrect;
    history[q.id] = entry;
    saveHistory(history);

    var profile = getProfile();
    var prevLevel = levelForXp(profile.xp);
    profile.totalAnswered++;
    if (isCorrect) profile.totalCorrect++;
    profile.xp += xpGained;
    profile = touchStreak(profile);
    var newLevel = levelForXp(profile.xp);

    var newBadges = checkAnswerBadges(profile, history, sessionCombo);
    saveProfile(profile);

    return { xpGained: xpGained, leveledUp: newLevel > prevLevel, level: newLevel, newBadges: newBadges };
  }

  /** カテゴリ別の累計正解数（同じ問題の再挑戦分も含む）を集計する。 */
  function categoryCorrectCounts(history) {
    var counts = { ST: 0, MG: 0, TE: 0 };
    Data.allQuestions().forEach(function (q) {
      var h = history[q.id];
      if (h && h.c > 0) counts[q.cat] = (counts[q.cat] || 0) + h.c;
    });
    return counts;
  }

  /** profile.badges にidを追加する（既にあれば何もしない）。追加されたら配列で返す。 */
  function addBadge(profile, id) {
    if (BADGES[id] && profile.badges.indexOf(id) === -1) {
      profile.badges.push(id);
      return true;
    }
    return false;
  }

  /** 回答ごとに判定するバッジ（累計系・コンボ系）。 */
  function checkAnswerBadges(profile, history, sessionCombo) {
    var newly = [];
    var tryAdd = function (id) { if (addBadge(profile, id)) newly.push(id); };
    if (profile.totalAnswered >= 100) tryAdd("answered_100");
    if (profile.totalAnswered >= 500) tryAdd("answered_500");
    if (sessionCombo >= 10) tryAdd("combo_10");
    if (levelForXp(profile.xp) >= 10) tryAdd("level_10");
    if (profile.streakDays >= 7) tryAdd("streak_7");
    var cc = categoryCorrectCounts(history);
    if (cc.ST >= 50) tryAdd("st_50");
    if (cc.MG >= 50) tryAdd("mg_50");
    if (cc.TE >= 50) tryAdd("te_50");
    return newly;
  }

  /**
   * クエスト（10問セット等）終了時に判定するバッジ（クリア系・ランク系・模試系）。
   * @param {{perfect:boolean, rank:string, examPass:boolean}} opts
   * @returns {string[]} 新規獲得したバッジID
   */
  function checkResultBadges(opts) {
    var profile = getProfile();
    var newly = [];
    var tryAdd = function (id) { if (addBadge(profile, id)) newly.push(id); };
    tryAdd("first_clear");
    if (opts.perfect) tryAdd("perfect_stage");
    if (opts.rank === "S") tryAdd("rank_s");
    if (opts.examPass) tryAdd("exam_pass");
    if (newly.length) saveProfile(profile);
    return newly;
  }

  /**
   * 弱点復習の対象問題を返す（誤答があり、まだ卒業(2連続正解)していないもの）。
   * 誤答回数が多い順、次に最近誤答した順で並べる。
   */
  function weakQuestions() {
    var history = getHistory();
    var list = [];
    Object.keys(history).forEach(function (id) {
      var h = history[id];
      if (h.w > 0 && h.streak < 2) {
        var q = Data.questionById(id);
        if (q) list.push(Object.assign({}, q, { _w: h.w, _last: h.last || "" }));
      }
    });
    list.sort(function (a, b) {
      if (b._w !== a._w) return b._w - a._w;
      return b._last.localeCompare(a._last);
    });
    return list;
  }

  /** ステージ結果を保存する。stageKey例: "r07-1"（年度id-ステージ番号）。 */
  function saveStageResult(stageKey, pctScore, rank) {
    var results = getStageResults();
    var prev = results[stageKey] || { best: 0, plays: 0, cleared: false, rank: "-" };
    prev.plays += 1;
    prev.cleared = true;
    if (pctScore > prev.best) { prev.best = pctScore; prev.rank = rank; }
    results[stageKey] = prev;
    saveStageResults(results);
    return prev;
  }

  return {
    BADGES: BADGES,
    getProfile: getProfile,
    saveProfile: saveProfile,
    getHistory: getHistory,
    saveHistory: saveHistory,
    getStageResults: getStageResults,
    saveStageResult: saveStageResult,
    levelForXp: levelForXp,
    xpForLevel: xpForLevel,
    levelProgress: levelProgress,
    applyAnswer: applyAnswer,
    checkResultBadges: checkResultBadges,
    weakQuestions: weakQuestions
  };
})();
