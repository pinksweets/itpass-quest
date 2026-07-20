/**
 * sound.js
 * 解答結果に応じた短い効果音を Web Audio API で生成する。
 * 音声ファイルを使わず、未対応ブラウザでは何もせずに処理を続ける。
 */
window.App = window.App || {};

App.Sound = (function () {
  "use strict";

  var context = null;

  function getContext() {
    var AudioContext = window.AudioContext || window.webkitAudioContext;
    if (!AudioContext) return null;
    if (context && context.state === "closed") context = null;
    if (!context) {
      try {
        context = new AudioContext();
      } catch (e) {
        return null;
      }
    }
    return context;
  }

  function playTone(ctx, frequency, startOffset, duration, type, volume, endFrequency) {
    var start = ctx.currentTime + startOffset;
    var end = start + duration;
    var oscillator = ctx.createOscillator();
    var gain = ctx.createGain();

    oscillator.type = type;
    oscillator.frequency.setValueAtTime(frequency, start);
    if (endFrequency) oscillator.frequency.exponentialRampToValueAtTime(endFrequency, end);

    gain.gain.setValueAtTime(0.0001, start);
    gain.gain.exponentialRampToValueAtTime(volume, start + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.0001, end);

    oscillator.connect(gain);
    gain.connect(ctx.destination);
    oscillator.onended = function () {
      oscillator.disconnect();
      gain.disconnect();
    };
    oscillator.start(start);
    oscillator.stop(end + 0.02);
  }

  function playCorrect(ctx) {
    playTone(ctx, 523.25, 0, 0.18, "sine", 0.055);
    playTone(ctx, 659.25, 0.08, 0.18, "sine", 0.055);
    playTone(ctx, 783.99, 0.16, 0.24, "sine", 0.06);
  }

  function playWrong(ctx) {
    playTone(ctx, 196, 0, 0.32, "triangle", 0.06, 130.81);
  }

  function playAnswer(isCorrect) {
    var ctx = getContext();
    if (!ctx) return;

    function play() {
      try {
        if (isCorrect) playCorrect(ctx);
        else playWrong(ctx);
      } catch (e) {
        // 効果音の失敗でクイズ進行を止めない
      }
    }

    if (ctx.state === "suspended" && typeof ctx.resume === "function") {
      try {
        var resumed = ctx.resume();
        if (resumed && typeof resumed.then === "function") {
          resumed.then(play).catch(function () { /* noop */ });
          return;
        }
      } catch (e) {
        return;
      }
    }
    play();
  }

  return { playAnswer: playAnswer };
})();
