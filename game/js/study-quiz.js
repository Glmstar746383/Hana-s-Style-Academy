/* 3-Subject Grade 2 Study Quiz (Math, Vietnamese, English) + Mystery Subject Spinner */
(function (global) {
  "use strict";

  var PROGRESS_KEY = "hana_study_progress_v2";
  var SUBJECTS = ["math", "vietnamese", "english"];
  var SUBJECT_INFO = {
    math: { label: "Toán Lớp 2", icon: "🧮", cls: "subj-math" },
    vietnamese: { label: "Tiếng Việt", icon: "📖", cls: "subj-vi" },
    english: { label: "Tiếng Anh", icon: "🔤", cls: "subj-en" }
  };

  var CAT_BILINGUAL = {
    hair: ["Tóc hồng - Pink hair", "Tóc vàng - Blonde hair", "Tóc nâu - Brown hair", "Tóc xanh - Blue hair"],
    dress: ["Váy hồng - Pink dress", "Váy xanh - Blue dress", "Váy trắng - White dress", "Váy đỏ - Red dress"],
    top: ["Áo hồng - Pink shirt", "Áo trắng - White shirt", "Áo xanh - Blue shirt", "Áo vàng - Yellow shirt"],
    bottom: ["Chân váy hồng - Pink skirt", "Chân váy xanh - Blue skirt", "Váy đen - Black skirt"],
    socks: ["Tất trắng - White socks", "Tất hồng - Pink socks", "Tất đen - Black socks"],
    shoes: ["Giày trắng - White shoes", "Giày hồng - Pink shoes", "Giày đen - Black shoes"],
    eyes: ["Mắt long lanh - Bright eyes", "Mắt xanh - Blue eyes", "Mắt nâu - Brown eyes"],
    lips: ["Môi hồng - Pink lips", "Môi đỏ - Red lips"],
    blush: ["Má hồng - Pink blush", "Má đào - Peach blush"],
    brows: ["Chân mày đẹp - Soft brows", "Chân mày gọn - Neat brows"],
    wings: ["Cánh tiên - Fairy wings", "Cánh trắng - White wings"],
    headwear: ["Mũ xanh - Blue hat", "Nơ hồng - Pink bow", "Vương miện - Gold crown"],
    earrings: ["Hoa tai ngọc - Pearl earrings", "Hoa tai vàng - Gold earrings"],
    necklace: ["Vòng ngọc - Pearl necklace", "Dây chuyền vàng - Gold necklace"],
    glasses: ["Kính đen - Black glasses", "Kính xinh - Cute glasses"],
    bag: ["Túi xanh - Blue bag", "Túi hồng - Pink bag", "Túi trắng - White bag"]
  };

  var progress = {
    math: { correct: 0, streak: 0, wrongStreak: 0 },
    vietnamese: { correct: 0, streak: 0, wrongStreak: 0 },
    english: { correct: 0, streak: 0, wrongStreak: 0 }
  };

  var bubbleTimer = null;
  var hintTimer = null;
  var lockTimer = null;
  var spinTimer = null;
  var session = null;

  function loadProgress() {
    try {
      var raw = localStorage.getItem(PROGRESS_KEY);
      if (raw) {
        var parsed = JSON.parse(raw);
        if (parsed && parsed.math && parsed.vietnamese && parsed.english) {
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

  function speak(text, lang, rate) {
    if (!text) return;
    var useLang = lang || "vi-VN";
    var useRate = rate || (useLang === "en-US" ? 0.85 : 0.95);
    var vol = (global.GameAudio && typeof global.GameAudio.getVolume === "function") ? global.GameAudio.getVolume("voice") : 1;
    if (vol <= 0) return;
    try {
      if (global.AndroidTTS && typeof global.AndroidTTS.speakWithVolume === "function") {
        global.AndroidTTS.speakWithVolume(String(text), String(useLang), Number(useRate), Number(vol)); return;
      }
      if (global.AndroidTTS && typeof global.AndroidTTS.speak === "function") { global.AndroidTTS.speak(String(text), String(useLang), Number(useRate)); return; }
      if (!global.speechSynthesis || typeof global.SpeechSynthesisUtterance !== "function") return;
      global.speechSynthesis.cancel();
      var u = new global.SpeechSynthesisUtterance(text);
      u.lang = useLang; u.rate = useRate; u.pitch = 1.05; u.volume = Math.max(0, Math.min(1, vol));
      global.speechSynthesis.speak(u);
    } catch (e) {}
  }

  function getSubjectTier(subj) {
    var c = (progress[subj] && progress[subj].correct) || 0;
    if (c >= 45) return 4;
    if (c >= 30) return 3;
    if (c >= 15) return 2;
    return 1;
  }

  function pickWeightedSubject() {
    // Slightly favor weaker subjects (lower correct count)
    var weights = [];
    var total = 0;
    for (var i = 0; i < SUBJECTS.length; i++) {
      var s = SUBJECTS[i];
      var c = (progress[s] && progress[s].correct) || 0;
      var w = Math.max(10, 60 - Math.min(50, c));
      weights.push({ s: s, w: w });
      total += w;
    }
    var r = Math.random() * total;
    for (var j = 0; j < weights.length; j++) {
      r -= weights[j].w;
      if (r <= 0) return weights[j].s;
    }
    return SUBJECTS[0];
  }

  function pickQuestionForSubject(subj) {
    var data = global.CURRICULUM_ALL;
    if (!data || !data.questions || !data.questions.length) return null;

    var st = progress[subj] || { correct: 0, streak: 0, wrongStreak: 0 };
    var tier = getSubjectTier(subj);
    if (st.streak >= 5 && tier < 4 && Math.random() < 0.3) tier += 1;
    if (st.wrongStreak >= 2 && tier > 1) tier -= 1;

    var pool = [];
    for (var i = 0; i < data.questions.length; i++) {
      var q = data.questions[i];
      if (q.subject === subj && q.tier === tier) pool.push(q);
    }
    if (pool.length === 0) {
      for (var j = 0; j < data.questions.length; j++) {
        if (data.questions[j].subject === subj) pool.push(data.questions[j]);
      }
    }
    return pool[Math.floor(Math.random() * pool.length)];
  }

  function clearTimers() {
    if (hintTimer) { clearTimeout(hintTimer); hintTimer = null; }
    if (lockTimer) { clearTimeout(lockTimer); lockTimer = null; }
    if (spinTimer) { clearInterval(spinTimer); spinTimer = null; }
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

  function updateSubjectBadge(subj, tier) {
    var badge = document.getElementById("eq-stage-badge");
    var info = SUBJECT_INFO[subj] || SUBJECT_INFO.english;
    badge.className = "eq-stage-badge " + info.cls;
    badge.textContent = info.icon + " " + info.label + " • Tier " + tier;
  }

  function setMomoMood(mood) {
    var img = document.querySelector(".eq-avatar-img");
    if (img) img.src = "assets/ui/momo_" + (mood || "teacher") + ".png";
  }

  function renderQuestion() {
    clearTimers();
    setMomoMood("curious");
    var subj = session.subjectMode === "mixed" ? pickWeightedSubject() : session.chosenSubject;
    var q = pickQuestionForSubject(subj);
    if (!q) return;

    session.currentQ = q;
    session.hintUsed = false;
    session.hadWrongOnCurrent = false;
    session.locked = false;

    updateSubjectBadge(q.subject, q.tier);
    document.getElementById("eq-progress-badge").textContent = "Câu " + (session.index + 1) + "/3";
    document.getElementById("eq-assistant-msg").textContent =
      "Hana ơi! Trả lời 3 câu để hồi +2 ❤️ (tối đa 25 ❤️, 10 lần/ngày)";
    document.getElementById("eq-prompt-vi").textContent = q.promptVi;
    document.getElementById("eq-lock-banner").classList.add("hidden");
    document.getElementById("eq-reward-banner").classList.add("hidden");
    document.getElementById("btn-eq-done").classList.add("hidden");
    document.getElementById("eq-spinner-box").classList.add("hidden");
    document.getElementById("eq-question-body").classList.remove("hidden");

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
        sp.className = "eq-big-emoji" + (count > 8 ? " compact" : "");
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
      speak(q.speakText, q.lang || "vi-VN");
    };
    speak(q.speakText, q.lang || "vi-VN");

    hintTimer = setTimeout(function () {
      dimOneWrongOption();
    }, 8000);
  }

  function handleOptionClick(btn, optVal) {
    if (!session || session.locked || session.finished) return;
    var q = session.currentQ;
    var st = progress[q.subject];

    if (optVal === q.answer) {
      clearTimers();
      if (global.GameAudio) global.GameAudio.playSfx("sfx_star", "sfx");
      setMomoMood("happy");
      btn.classList.add("correct");
      st.correct += 1;
      st.streak += 1;
      st.wrongStreak = 0;
      if (!session.hadWrongOnCurrent) session.perfectCount += 1;
      saveProgress();

      speak(q.subject === "english" ? "Great job!" : "Giỏi lắm Hana!", q.lang || "vi-VN");
      session.index += 1;

      if (session.index >= 3) {
        finishSession();
      } else {
        session.locked = true;
        setTimeout(renderQuestion, 650);
      }
      return;
    }

    if (global.GameAudio) global.GameAudio.playSfx("sfx_wrong", "sfx");
    session.hadWrongOnCurrent = true;
    st.streak = 0;
    st.wrongStreak += 1;
    saveProgress();

    btn.classList.remove("shake");
    void btn.offsetWidth;
    btn.classList.add("shake");
    setMomoMood("sleepy");
    document.getElementById("eq-assistant-msg").textContent = "Chưa đúng rồi! Bé thử chọn lại nhé!";
    speak(q.subject === "english" ? "Oops, try again!" : "Chưa đúng rồi, thử lại nhé!", q.lang || "vi-VN");

    dimOneWrongOption();

    var now = Date.now();
    session.wrongTimestamps.push(now);
    session.wrongTimestamps = session.wrongTimestamps.filter(function (ts) {
      return now - ts <= 4000;
    });
    if (session.wrongTimestamps.length >= 3) {
      session.wrongTimestamps = [];
      session.locked = true;
      document.getElementById("eq-lock-banner").classList.remove("hidden");
      speak(q.speakText, q.lang || "vi-VN", 0.68);
      lockTimer = setTimeout(function () {
        if (!session) return;
        session.locked = false;
        document.getElementById("eq-lock-banner").classList.add("hidden");
      }, 3000);
    }
  }

  function finishSession() {
    clearTimers();
    if (global.GameAudio) global.GameAudio.playSfx("sfx_reward", "sfx");
    setMomoMood("excited");
    session.finished = true;
    session.locked = true;

    var perfect = (session.perfectCount === 3);
    var res = session.onReward ? session.onReward(2, perfect) : { gained: 2, bonusName: null, refillsLeft: 9 };
    var msg = "Tuyệt vời Hana! Hồi +" + (res.gained || 0) + " ❤️ (Còn " + res.refillsLeft + "/10 lượt học hôm nay)!";
    if (res.bonusName) {
      msg += " Đúng cả 3 câu: Tặng thêm phụ kiện \"" + res.bonusName + "\" 🎁!";
    }

    var rewardEl = document.getElementById("eq-reward-banner");
    rewardEl.textContent = msg;
    rewardEl.classList.remove("hidden");
    document.getElementById("btn-eq-done").classList.remove("hidden");
    document.getElementById("eq-assistant-msg").textContent = "Hoàn thành xuất sắc! Bấm Nhận Tim để tiếp tục nhé!";
  }

  function runMysterySpinner() {
    if (global.GameAudio) global.GameAudio.playSfx("sfx_spin", "sfx", 0.75);
    setMomoMood("amazed");
    var spinBox = document.getElementById("eq-spinner-box");
    var qBody = document.getElementById("eq-question-body");
    var spinText = document.getElementById("eq-spinner-text");
    var badge = document.getElementById("eq-stage-badge");

    badge.className = "eq-stage-badge subj-en";
    badge.textContent = "🎁 Hộp Quà Bí Ẩn";
    document.getElementById("eq-progress-badge").textContent = "Đang quay...";
    document.getElementById("eq-assistant-msg").textContent = "Đang quay chọn ngẫu nhiên 1 trong 3 môn: Toán • Tiếng Việt • Tiếng Anh!";
    document.getElementById("eq-reward-banner").classList.add("hidden");
    document.getElementById("btn-eq-done").classList.add("hidden");

    qBody.classList.add("hidden");
    spinBox.classList.remove("hidden");

    var chosen = pickWeightedSubject();
    var ticks = 0;
    spinTimer = setInterval(function () {
      var s = SUBJECTS[ticks % SUBJECTS.length];
      var info = SUBJECT_INFO[s];
      spinText.textContent = info.icon + " " + info.label;
      ticks++;
      if (ticks >= 7) {
        clearInterval(spinTimer);
        spinTimer = null;
        session.chosenSubject = chosen;
        var cInfo = SUBJECT_INFO[chosen];
        spinText.textContent = "✨ Trúng môn: " + cInfo.icon + " " + cInfo.label + "!";
        setTimeout(function () {
          if (session) renderQuestion();
        }, 420);
      }
    }, 110);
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
      subjectMode: "single",
      chosenSubject: "math",
      currentQ: null,
      onReward: onReward
    };

    document.getElementById("btn-eq-close").onclick = function () { if (global.GameAudio) global.GameAudio.playSfx("sfx_cancel", "btn"); closeModal(); };
    document.getElementById("btn-eq-done").onclick = function () { if (global.GameAudio) global.GameAudio.playSfx("sfx_coin", "sfx"); closeModal(); };
    document.getElementById("english-quiz-modal").classList.remove("hidden");
    runMysterySpinner();
  }

  function speakWardrobeItem(item) {
    if (!item) return;
    var list = CAT_BILINGUAL[item.category] || ["Đồ xinh - Pretty item"];
    var idx = 0;
    for (var i = 0; i < item.id.length; i++) idx += item.id.charCodeAt(i);
    var bilingual = list[idx % list.length];
    var parts = bilingual.split(" - ");
    var enPhrase = parts[1] || bilingual;

    var bubble = document.getElementById("studio-en-bubble");
    var txt = document.getElementById("studio-en-text");
    if (bubble && txt) {
      txt.textContent = bilingual;
      bubble.classList.remove("hidden");
      if (bubbleTimer) clearTimeout(bubbleTimer);
      bubbleTimer = setTimeout(function () {
        bubble.classList.add("hidden");
      }, 3400);
    }
    speak(enPhrase, "en-US", 0.85);
  }

  loadProgress();
  global.StudyQuiz = {
    open: openQuiz,
    speakWardrobeItem: speakWardrobeItem,
    getProgress: function () {
      loadProgress();
      return {
        math: { correct: progress.math.correct || 0, tier: getSubjectTier("math") },
        vietnamese: { correct: progress.vietnamese.correct || 0, tier: getSubjectTier("vietnamese") },
        english: { correct: progress.english.correct || 0, tier: getSubjectTier("english") }
      };
    }
  };
})(window);
