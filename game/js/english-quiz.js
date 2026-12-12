/* Grade 2 English Learning & Adaptive Quiz Engine for Hana */
(function (global) {
  "use strict";

  var PROGRESS_KEY = "hana_english_progress_v1";

  var CAT_EN = {
    hair: ["Pink hair", "Blonde hair", "Brown hair", "Blue hair", "Black hair"],
    dress: ["Pink dress", "Blue dress", "White dress", "Red dress", "Yellow dress"],
    top: ["Pink shirt", "White shirt", "Blue shirt", "Yellow shirt"],
    bottom: ["Pink skirt", "Blue skirt", "Black skirt", "White skirt"],
    socks: ["White socks", "Pink socks", "Black socks"],
    shoes: ["White shoes", "Pink shoes", "Black shoes", "Red shoes"],
    eyes: ["Bright eyes", "Blue eyes", "Brown eyes"],
    lips: ["Pink lips", "Red lips", "Coral lips"],
    blush: ["Pink blush", "Peach blush"],
    brows: ["Neat brows", "Soft brows"],
    wings: ["Fairy wings", "White wings"],
    headwear: ["Blue hat", "Pink bow", "Gold crown", "Red hat"],
    earrings: ["Pearl earrings", "Gold earrings", "Star earrings"],
    necklace: ["Pearl necklace", "Gold necklace", "Heart necklace"],
    glasses: ["Black glasses", "Cute glasses"],
    bag: ["Blue bag", "Pink bag", "White bag", "Yellow bag"]
  };

  var progress = {
    totalCorrect: 0,
    consecutiveCorrect: 0,
    consecutiveWrong: 0
  };

  var bubbleTimer = null;
  var hintTimer = null;
  var lockTimer = null;
  var session = null;

  function loadProgress() {
    try {
      var raw = localStorage.getItem(PROGRESS_KEY);
      if (raw) {
        var parsed = JSON.parse(raw);
        if (parsed && typeof parsed.totalCorrect === "number") {
          progress = parsed;
        }
      }
    } catch (e) {}
  }

  function saveProgress() {
    try {
      localStorage.setItem(PROGRESS_KEY, JSON.stringify(progress));
    } catch (e) {}
  }

  function speak(text, rate) {
    if (!text) return;
    try {
      if (!global.speechSynthesis || typeof global.SpeechSynthesisUtterance !== "function") return;
      global.speechSynthesis.cancel();
      var u = new global.SpeechSynthesisUtterance(text);
      u.lang = "en-US";
      u.rate = rate || 0.85;
      u.pitch = 1.05;
      global.speechSynthesis.speak(u);
    } catch (e) {}
  }

  function getBaseStage() {
    var c = progress.totalCorrect || 0;
    if (c >= 90) return 6;
    if (c >= 65) return 5;
    if (c >= 45) return 4;
    if (c >= 30) return 3;
    if (c >= 15) return 2;
    return 1;
  }

  function pickQuestion() {
    var data = global.CURRICULUM_GRADE2;
    if (!data || !data.questions || !data.questions.length) return null;

    var stage = getBaseStage();
    // Adaptive difficulty:
    // 5 consecutive correct -> 30% chance to mix next stage
    if (progress.consecutiveCorrect >= 5 && stage < 6 && Math.random() < 0.3) {
      stage += 1;
    }
    // 2 consecutive wrong -> drop 1 stage
    if (progress.consecutiveWrong >= 2 && stage > 1) {
      stage -= 1;
    }

    var pool = [];
    for (var i = 0; i < data.questions.length; i++) {
      if (data.questions[i].stage === stage) pool.push(data.questions[i]);
    }
    if (pool.length === 0) pool = data.questions;
    return pool[Math.floor(Math.random() * pool.length)];
  }

  function clearTimers() {
    if (hintTimer) { clearTimeout(hintTimer); hintTimer = null; }
    if (lockTimer) { clearTimeout(lockTimer); lockTimer = null; }
  }

  function dimOneWrongOption() {
    if (!session || session.hintUsed || session.finished) return;
    session.hintUsed = true;
    var btns = document.querySelectorAll("#eq-options .eq-opt-btn");
    for (var i = 0; i < btns.length; i++) {
      var val = btns[i].getAttribute("data-val");
      if (val !== session.currentQ.answer && !btns[i].classList.contains("hint-dimmed")) {
        btns[i].classList.add("hint-dimmed");
        break;
      }
    }
  }

  function renderQuestion() {
    clearTimers();
    var q = pickQuestion();
    if (!q) return;

    session.currentQ = q;
    session.hintUsed = false;
    session.hadWrongOnCurrent = false;
    session.locked = false;

    document.getElementById("eq-stage-badge").textContent = "Chặng " + q.stage + "/6";
    document.getElementById("eq-progress-badge").textContent = "Câu " + (session.index + 1) + "/3";
    document.getElementById("eq-assistant-msg").textContent =
      "Hana ơi! Nghe thật kỹ và chọn đáp án đúng nhé (cần 3 câu để hồi +2 ❤️)";
    document.getElementById("eq-prompt-vi").textContent = q.promptVi;
    document.getElementById("eq-lock-banner").classList.add("hidden");
    document.getElementById("eq-reward-banner").classList.add("hidden");
    document.getElementById("btn-eq-done").classList.add("hidden");

    // Visual card
    var vis = document.getElementById("eq-visual-area");
    vis.innerHTML = "";
    var v = q.visual || {};
    if (v.colorHex) {
      var sw = document.createElement("div");
      sw.className = "eq-color-swatch";
      sw.style.backgroundColor = v.colorHex;
      vis.appendChild(sw);
    }
    var count = v.repeatCount || 1;
    for (var c = 0; c < count; c++) {
      if (v.emoji) {
        var sp = document.createElement("span");
        sp.className = "eq-big-emoji";
        sp.textContent = v.emoji;
        vis.appendChild(sp);
      }
    }
    if (v.hintWord) {
      var hw = document.createElement("div");
      hw.className = "eq-hint-word";
      hw.textContent = v.hintWord;
      vis.appendChild(hw);
    }

    // Options
    var optWrap = document.getElementById("eq-options");
    optWrap.innerHTML = "";
    for (var i = 0; i < q.options.length; i++) {
      (function (optVal) {
        var btn = document.createElement("button");
        btn.className = "eq-opt-btn";
        btn.setAttribute("data-val", optVal);
        btn.textContent = optVal;
        btn.onclick = function () {
          handleOptionClick(btn, optVal);
        };
        optWrap.appendChild(btn);
      })(q.options[i]);
    }

    document.getElementById("btn-eq-speak").onclick = function () {
      speak(q.speakText, 0.85);
    };
    speak(q.speakText, 0.85);

    // Smart hint after 8 seconds
    hintTimer = setTimeout(function () {
      dimOneWrongOption();
    }, 8000);
  }

  function handleOptionClick(btn, optVal) {
    if (!session || session.locked || session.finished) return;
    var q = session.currentQ;

    if (optVal === q.answer) {
      clearTimers();
      btn.classList.add("correct");
      progress.totalCorrect += 1;
      progress.consecutiveCorrect += 1;
      progress.consecutiveWrong = 0;
      if (!session.hadWrongOnCurrent) session.perfectCount += 1;
      saveProgress();

      speak("Great job!", 0.9);
      session.index += 1;

      if (session.index >= 3) {
        finishSession();
      } else {
        session.locked = true;
        setTimeout(renderQuestion, 650);
      }
      return;
    }

    // Wrong answer: gentle shake, no score deduction
    session.hadWrongOnCurrent = true;
    progress.consecutiveCorrect = 0;
    progress.consecutiveWrong += 1;
    saveProgress();

    btn.classList.remove("shake");
    void btn.offsetWidth;
    btn.classList.add("shake");
    document.getElementById("eq-assistant-msg").textContent = "Oops, try again! Bé nghe lại nhé!";
    speak("Oops, try again!", 0.88);

    // Smart hint on 1st wrong answer
    dimOneWrongOption();

    // Anti-spam: 3 wrong clicks within 4 seconds -> lock 3s & replay slowly
    var now = Date.now();
    session.wrongTimestamps.push(now);
    session.wrongTimestamps = session.wrongTimestamps.filter(function (ts) {
      return now - ts <= 4000;
    });
    if (session.wrongTimestamps.length >= 3) {
      session.wrongTimestamps = [];
      session.locked = true;
      document.getElementById("eq-lock-banner").classList.remove("hidden");
      speak(q.speakText, 0.68);
      lockTimer = setTimeout(function () {
        if (!session) return;
        session.locked = false;
        document.getElementById("eq-lock-banner").classList.add("hidden");
      }, 3000);
    }
  }

  function finishSession() {
    clearTimers();
    session.finished = true;
    session.locked = true;

    var perfect = (session.perfectCount === 3);
    var msg = "Tuyệt vời Hana! Bé được thưởng +2 ❤️!";
    var bonusName = null;
    if (perfect && session.onReward) {
      bonusName = session.onReward(2, true);
    } else if (session.onReward) {
      session.onReward(2, false);
    }
    if (bonusName) {
      msg += " Đúng cả 3 câu liên tiếp: Tặng thêm phụ kiện \"" + bonusName + "\" 🎁!";
    }

    var rewardEl = document.getElementById("eq-reward-banner");
    rewardEl.textContent = msg;
    rewardEl.classList.remove("hidden");
    document.getElementById("btn-eq-done").classList.remove("hidden");
    document.getElementById("eq-assistant-msg").textContent = "Hoàn thành xuất sắc! Bấm Nhận Tim để tiếp tục nhé!";
  }

  function closeModal() {
    clearTimers();
    session = null;
    document.getElementById("english-quiz-modal").classList.add("hidden");
  }

  function openQuiz(onReward) {
    loadProgress();
    session = {
      index: 0,
      perfectCount: 0,
      hadWrongOnCurrent: false,
      hintUsed: false,
      locked: false,
      finished: false,
      wrongTimestamps: [],
      currentQ: null,
      onReward: onReward
    };

    document.getElementById("btn-eq-close").onclick = closeModal;
    document.getElementById("btn-eq-done").onclick = closeModal;
    document.getElementById("english-quiz-modal").classList.remove("hidden");
    renderQuestion();
  }

  function speakWardrobeItem(item) {
    if (!item) return;
    var list = CAT_EN[item.category] || ["Pretty item"];
    var idx = 0;
    for (var i = 0; i < item.id.length; i++) {
      idx += item.id.charCodeAt(i);
    }
    var phrase = list[idx % list.length];
    var bubble = document.getElementById("studio-en-bubble");
    var txt = document.getElementById("studio-en-text");
    if (bubble && txt) {
      txt.textContent = phrase;
      bubble.classList.remove("hidden");
      if (bubbleTimer) clearTimeout(bubbleTimer);
      bubbleTimer = setTimeout(function () {
        bubble.classList.add("hidden");
      }, 3200);
    }
    speak(phrase, 0.85);
  }

  loadProgress();
  global.EnglishQuiz = {
    open: openQuiz,
    speakWardrobeItem: speakWardrobeItem,
    getProgress: function () {
      loadProgress();
      return {
        totalCorrect: progress.totalCorrect || 0,
        stage: getBaseStage()
      };
    }
  };
})(window);
