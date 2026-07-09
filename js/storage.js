/**
 * storage.js
 * localStorage への読み書きをまとめたラッパー。
 * すべてのキーに接頭辞 "ipq_" を付け、JSON破損時は自動的に初期化する。
 */
window.App = window.App || {};

App.Storage = (function () {
  "use strict";
  var PREFIX = "ipq_";

  /**
   * JSON値を読み込む。キーが無い/JSONが壊れている場合はfallbackを返し、
   * 壊れていた場合は該当キーを削除して次回以降のエラーを防ぐ。
   * @param {string} key 接頭辞なしのキー名
   * @param {*} fallback 既定値
   * @returns {*}
   */
  function get(key, fallback) {
    var fullKey = PREFIX + key;
    var raw;
    try {
      raw = localStorage.getItem(fullKey);
    } catch (e) {
      return fallback;
    }
    if (raw === null || raw === undefined) return fallback;
    try {
      return JSON.parse(raw);
    } catch (e) {
      console.warn("[IPQ] localStorageの値が壊れていたため初期化しました: " + fullKey);
      try { localStorage.removeItem(fullKey); } catch (e2) { /* noop */ }
      return fallback;
    }
  }

  /**
   * JSON値を保存する。
   * @param {string} key 接頭辞なしのキー名
   * @param {*} value 保存する値
   */
  function set(key, value) {
    try {
      localStorage.setItem(PREFIX + key, JSON.stringify(value));
    } catch (e) {
      console.warn("[IPQ] 保存に失敗しました: " + key, e);
    }
  }

  /** 指定キーを削除する。 */
  function remove(key) {
    try { localStorage.removeItem(PREFIX + key); } catch (e) { /* noop */ }
  }

  return { get: get, set: set, remove: remove, PREFIX: PREFIX };
})();
