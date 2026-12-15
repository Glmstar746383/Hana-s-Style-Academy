(function () {
  "use strict";

  var STORAGE_KEY = "dautruong_thoitrang_v2";
  var MUTE_KEY = "dautruong_thoitrang_mute_v1";
  var AUDIO_PREFS_KEY = "dautruong_thoitrang_audio_v2";
  var DEFAULT_DAILY_HEARTS = 15;
  var MAX_STAMINA = 25;
  var MAX_QUIZ_REFILLS_PER_DAY = 10;

  var SoundManager = {
    muted: false, unlocked: false, pausedBySystem: false, currentBgm: null, bgmAudio: null, sfxCache: {},
    volumes: { bgm: 35, btn: 55, sfx: 65, voice: 100 },
    init: function () {
      try {
        this.muted = localStorage.getItem(MUTE_KEY) === "1";
        var prefs = JSON.parse(localStorage.getItem(AUDIO_PREFS_KEY) || "{}");
        var self = this;
        ["bgm", "btn", "sfx", "voice"].forEach(function (k) {
          if (prefs[k] !== undefined) self.volumes[k] = Math.max(0, Math.min(100, Math.round(Number(prefs[k]) || 0)));
        });
      } catch (e) {}
      this.updateBtn();
      var self = this;
      document.addEventListener("pointerdown", function () {
        if (!self.unlocked) {
          self.unlocked = true;
          if (!self.muted && !self.pausedBySystem && self.currentBgm && self.volumes.bgm > 0) self.playBgm(self.currentBgm);
        }
      }, { passive: true });
      document.addEventListener("visibilitychange", function () { self.setPausedBySystem(document.hidden); });
      window.addEventListener("pagehide", function () { self.setPausedBySystem(true); });
      window.addEventListener("blur", function () { self.setPausedBySystem(true); });
      window.addEventListener("focus", function () { if (!document.hidden) self.setPausedBySystem(false); });
    },
    savePrefs: function () {
      try { localStorage.setItem(AUDIO_PREFS_KEY, JSON.stringify(this.volumes)); localStorage.setItem(MUTE_KEY, this.muted ? "1" : "0"); } catch (e) {}
    },
    setVolume: function (kind, value) {
      if (!Object.prototype.hasOwnProperty.call(this.volumes, kind)) return;
      var v = Math.max(0, Math.min(100, Math.round(Number(value) || 0)));
      this.volumes[kind] = v; this.savePrefs(); this.updateSliders();
      if (kind === "bgm" && this.bgmAudio) {
        this.bgmAudio.volume = v / 100;
        if (v === 0) this.bgmAudio.pause();
        else if (!this.muted && !this.pausedBySystem && this.unlocked && this.bgmAudio.paused) this.bgmAudio.play().catch(function () {});
      }
    },
    getVolume: function (kind) { return this.muted ? 0 : (this.volumes[kind] || 0) / 100; },
    updateSliders: function () {
      var self = this;
      ["bgm", "btn", "sfx", "voice"].forEach(function (k) {
        var el = document.getElementById("vol-" + k), label = document.getElementById("vol-" + k + "-val");
        if (el) { el.value = self.volumes[k]; el.disabled = self.muted; }
        if (label) label.textContent = self.volumes[k] + "%";
      });
    },
    setPausedBySystem: function (paused) {
      this.pausedBySystem = !!paused;
      if (this.pausedBySystem) {
        if (this.bgmAudio) { try { this.bgmAudio.pause(); } catch (e) {} }
        Object.keys(this.sfxCache).forEach(function (k) { try { this.sfxCache[k].pause(); } catch (e) {} }, this);
        try { if (window.speechSynthesis) window.speechSynthesis.cancel(); } catch (e) {}
      } else if (!this.muted && this.unlocked && this.currentBgm && this.bgmAudio && this.volumes.bgm > 0) this.bgmAudio.play().catch(function () {});
    },
    updateBtn: function () {
      var img = document.getElementById("audio-icon-img");
      if (img) img.src = this.muted ? "assets/ui/icon_sound_disable.png" : "assets/ui/icon_sound.png";
      var btn = document.getElementById("btn-settings-audio");
      if (btn) btn.textContent = this.muted ? "🔇 Đang tắt" : "🔊 Đang bật";
      this.updateSliders();
    },
    toggleMute: function () {
      this.muted = !this.muted; this.savePrefs(); this.updateBtn();
      if (this.bgmAudio) {
        if (this.muted || this.volumes.bgm === 0) this.bgmAudio.pause();
        else if (this.currentBgm && !this.pausedBySystem && this.unlocked) this.bgmAudio.play().catch(function () {});
      }
    },
    playBgm: function (track) {
      var src = "assets/sound/" + track + ".mp3";
      if (this.currentBgm === track && this.bgmAudio && !this.bgmAudio.paused) return;
      this.currentBgm = track;
      if (this.bgmAudio) { try { this.bgmAudio.pause(); } catch (e) {} }
      var audio = new Audio(src); audio.loop = true; audio.volume = this.volumes.bgm / 100; this.bgmAudio = audio;
      if (!this.muted && !this.pausedBySystem && this.unlocked && this.volumes.bgm > 0) audio.play().catch(function () {});
    },
    playSfx: function (name, kind, gainScale) {
      kind = kind || "sfx"; gainScale = gainScale === undefined ? 1 : Number(gainScale);
      if (this.muted || this.pausedBySystem) return;
      var vol = (kind === "btn" ? this.volumes.btn : this.volumes.sfx) / 100 * gainScale;
      if (vol <= 0) return;
      try {
        var sfx = this.sfxCache[name] || new Audio("assets/sound/" + name + ".mp3");
        this.sfxCache[name] = sfx; sfx.currentTime = 0; sfx.volume = Math.max(0, Math.min(1, vol));
        sfx.play().catch(function () {});
      } catch (e) {}
    }
  };
  window.GameAudio = SoundManager;
  var STYLE_LABELS = {
    thanh_lich: "Thanh lịch",
    nang_dong: "Năng động",
    nhe_nhang: "Nhẹ nhàng",
    noi_loan: "Nổi loạn",
    long_lay: "Lộng lẫy",
    gian_di: "Giản dị",
    de_thuong: "Dễ thương",
    truong_thanh: "Trưởng thành",
    am_ap: "Ấm áp",
    mat_me: "Mát mẻ",
    co_dien: "Cổ điển",
    hien_dai: "Hiện đại"
  };

  function renderStatChips(stylesObj, showNumbers, maxChips) {
    if (!stylesObj) return "";
    var keys = Object.keys(stylesObj).filter(function (k) {
      return (stylesObj[k] || 0) > 0;
    }).sort(function (a, b) {
      return (stylesObj[b] || 0) - (stylesObj[a] || 0);
    });
    if (maxChips && keys.length > maxChips) keys = keys.slice(0, maxChips);
    var html = "";
    for (var i = 0; i < keys.length; i++) {
      var k = keys[i];
      var lbl = STYLE_LABELS[k] || k;
      var num = showNumbers ? (" " + stylesObj[k]) : "";
      html += '<span class="style-tag-chip tag-' + k + '">' + lbl + num + "</span>";
    }
    return html;
  }

  function renderLevelStyleChips(lv) {
    if (!lv) return "";
    var keys = [lv.primaryStyle, lv.secondaryStyle, lv.extraStyle];
    var html = "";
    var seen = {};
    for (var i = 0; i < keys.length; i++) {
      var k = keys[i];
      if (!k || seen[k]) continue;
      seen[k] = true;
      html += '<span class="style-tag-chip tag-' + k + '">' + (STYLE_LABELS[k] || k) + "</span>";
    }
    return html;
  }

  var state = {
    catalog: null,
    chapters: [],
    levels: [],
    levelsById: {},
    itemsById: {},
    itemsByCat: {},
    save: {
      coins: 300,
      gems: 30,
      stamina: DEFAULT_DAILY_HEARTS,
      staminaDate: "",
      unlockedLevel: 1,
      starsByLevel: {},
      ownedItems: {},
      homeOutfit: {}
    },
    currentScreen: "screen-home",
    mapChapter: 1,
    previewLevel: null,
    currentLevel: null,
    studioMode: "battle", // "battle" | "wardrobe"
    currentCategory: "hair",
    shopCategory: "dress",
    shopOnlyUnowned: false,
    playerOutfit: {},
    homeActor: null,
    studioActor: null,
    battlePlayerActor: null,
    battleOppActor: null
  };

  function $(id) {
    return document.getElementById(id);
  }

  function getLocalDateStr() {
    var d = new Date();
    var y = d.getFullYear();
    var m = String(d.getMonth() + 1);
    if (m.length < 2) m = "0" + m;
    var day = String(d.getDate());
    if (day.length < 2) day = "0" + day;
    return y + "-" + m + "-" + day;
  }

  function getResetCountdownStr() {
    var now = new Date();
    var tomorrow = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1, 0, 0, 0);
    var diff = Math.max(0, Math.floor((tomorrow.getTime() - now.getTime()) / 1000));
    var hh = String(Math.floor(diff / 3600));
    var mm = String(Math.floor((diff % 3600) / 60));
    var ss = String(diff % 60);
    if (hh.length < 2) hh = "0" + hh;
    if (mm.length < 2) mm = "0" + mm;
    if (ss.length < 2) ss = "0" + ss;
    return hh + ":" + mm + ":" + ss;
  }

  function loadJson(url) {
    return new Promise(function (resolve, reject) {
      var xhr = new XMLHttpRequest();
      xhr.open("GET", url, true);
      xhr.onreadystatechange = function () {
        if (xhr.readyState === 4) {
          if (xhr.status === 200 || xhr.status === 0) {
            try {
              resolve(JSON.parse(xhr.responseText));
            } catch (e) {
              reject(e);
            }
          } else {
            reject(new Error("HTTP " + xhr.status + " loading " + url));
          }
        }
      };
      xhr.send();
    });
  }

  function refreshDailyStamina() {
    var today = getLocalDateStr();
    if (state.save.staminaDate !== today) {
      // New day: strictly reset to 15 (no carry-over above 15) and reset daily study refills
      state.save.stamina = DEFAULT_DAILY_HEARTS;
      state.save.staminaDate = today;
      state.save.dailyQuizRefills = 0;
      persistSave();
    }
    if (typeof state.save.dailyQuizRefills !== "number") state.save.dailyQuizRefills = 0;
    if (typeof state.save.stamina !== "number") state.save.stamina = DEFAULT_DAILY_HEARTS;
    if (state.save.stamina > MAX_STAMINA) state.save.stamina = MAX_STAMINA;
  }

  function loadSave() {
    try {
      var raw = localStorage.getItem(STORAGE_KEY);
      if (raw) {
        var parsed = JSON.parse(raw);
        if (parsed && typeof parsed.coins === "number") {
          state.save = parsed;
        }
      }
    } catch (e) {}

    if (typeof state.save.gems !== "number") state.save.gems = 30;
    if (state.save.energySchema !== 3) {
      state.save.stamina = DEFAULT_DAILY_HEARTS;
      state.save.staminaDate = getLocalDateStr();
      state.save.dailyQuizRefills = 0;
      state.save.energySchema = 3;
    }
    if (typeof state.save.stamina !== "number") state.save.stamina = DEFAULT_DAILY_HEARTS;
    if (!state.save.unlockedLevel) state.save.unlockedLevel = 1;
    if (!state.save.ownedItems) state.save.ownedItems = {};
    if (!state.save.starsByLevel) state.save.starsByLevel = {};
    if (!state.save.homeOutfit) state.save.homeOutfit = {};

    var items = state.catalog.items;
    for (var i = 0; i < items.length; i++) {
      if (items[i].price === 0) {
        state.save.ownedItems[items[i].id] = true;
      }
    }
    if (Object.keys(state.save.homeOutfit).length === 0 || !state.save.homeOutfit.eyes) {
      state.save.homeOutfit = buildDefaultOutfit();
    }
    refreshDailyStamina();
    applyAvatarToUi();
    persistSave();
  }

  function applyAvatarToUi() {
    var src = (state.save && state.save.customAvatar) ? state.save.customAvatar : "assets/ui/avatar_1.png";
    var imgs = document.querySelectorAll(".hud-avatar-img");
    for (var i = 0; i < imgs.length; i++) {
      imgs[i].src = src;
    }
  }

  function handleAvatarFile(file) {
    if (!file) return;
    var reader = new FileReader();
    reader.onload = function (ev) {
      var dataUrl = ev.target && ev.target.result;
      if (!dataUrl) return;
      var img = new Image();
      img.onload = function () {
        var size = 256;
        var canvas = document.createElement("canvas");
        canvas.width = size;
        canvas.height = size;
        var ctx = canvas.getContext("2d");
        if (!ctx) return;
        var minSide = Math.min(img.width, img.height);
        var sx = Math.floor((img.width - minSide) / 2);
        var sy = Math.floor((img.height - minSide) / 2);
        ctx.drawImage(img, sx, sy, minSide, minSide, 0, 0, size, size);
        state.save.customAvatar = canvas.toDataURL("image/jpeg", 0.85);
        persistSave();
        applyAvatarToUi();
      };
      img.src = dataUrl;
    };
    reader.readAsDataURL(file);
  }

  function persistSave() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state.save));
    } catch (e) {}
  }

  function buildDefaultOutfit() {
    if (state.catalog && state.catalog.starterOutfit) {
      return cloneOutfit(state.catalog.starterOutfit);
    }
    var out = {};
    var defaults = ["zhuangrong", "faxing", "shangzhuang", "xiazhuang", "xiezi", "toushi", "erhuan", "xianglian"];
    for (var i = 0; i < defaults.length; i++) {
      var cat = defaults[i];
      var arr = state.itemsByCat[cat] || [];
      for (var j = 0; j < arr.length; j++) {
        if (state.save.ownedItems[arr[j].id]) {
          out[cat] = arr[j].id;
          break;
        }
      }
    }
    return out;
  }

  function buildBestOwnedOutfit() {
    var out = {};
    var cats = state.catalog.categories;
    for (var i = 0; i < cats.length; i++) {
      var cat = cats[i].id;
      var arr = state.itemsByCat[cat] || [];
      var best = null;
      for (var j = 0; j < arr.length; j++) {
        if (state.save.ownedItems[arr[j].id]) {
          if (!best || arr[j].quality > best.quality) best = arr[j];
        }
      }
      if (best) out[cat] = best.id;
    }
    return out;
  }

  function cloneOutfit(obj) {
    var copy = {};
    var keys = Object.keys(obj || {});
    for (var i = 0; i < keys.length; i++) {
      copy[keys[i]] = obj[keys[i]];
    }
    return copy;
  }

  function getTotalStars() {
    var total = 0;
    var keys = Object.keys(state.save.starsByLevel);
    for (var i = 0; i < keys.length; i++) {
      total += state.save.starsByLevel[keys[i]] || 0;
    }
    return total;
  }

  function updateHud() {
    refreshDailyStamina();
    $("stamina-count").textContent = state.save.stamina + "/" + DEFAULT_DAILY_HEARTS;
    $("coin-count").textContent = state.save.coins;
    if ($("gem-count")) $("gem-count").textContent = state.save.gems;
    $("home-unlocked-lv").textContent = state.save.unlockedLevel;
    $("home-total-stars").textContent = getTotalStars();
    if ($("home-stamina-text")) {
      $("home-stamina-text").textContent = state.save.stamina + "/" + DEFAULT_DAILY_HEARTS;
    }
    if ($("home-refill-count")) {
      $("home-refill-count").textContent = (state.save.dailyQuizRefills || 0) + "/" + MAX_QUIZ_REFILLS_PER_DAY;
    }
  }

  function detachAllActors() {
    if (state.homeActor) state.homeActor.detach();
    if (state.studioActor) state.studioActor.detach();
    if (state.battlePlayerActor) state.battlePlayerActor.detach();
    if (state.battleOppActor) state.battleOppActor.detach();
  }

  function setScreen(screenId) {
    state.currentScreen = screenId;
    var screens = document.querySelectorAll(".screen");
    for (var i = 0; i < screens.length; i++) {
      screens[i].classList.remove("active");
    }
    $(screenId).classList.add("active");

    var backBtn = $("btn-back");
    if (screenId === "screen-home") {
      backBtn.classList.add("hidden");
      $("header-title").textContent = "Hana";
    } else {
      backBtn.classList.remove("hidden");
      if (screenId === "screen-map") $("header-title").textContent = "Bản Đồ 200 Ải";
      else if (screenId === "screen-shop") $("header-title").textContent = "Cửa Hàng Thời Trang";
      else if (screenId === "screen-studio") {
        $("header-title").textContent = state.studioMode === "wardrobe"
          ? "Tủ Đồ Cá Nhân"
          : ("Ải " + state.currentLevel.id + ": " + state.currentLevel.title);
      } else if (screenId === "screen-battle") {
        $("header-title").textContent = "Sàn Đấu Ải " + state.currentLevel.id;
      }
    }
    if (screenId === "screen-battle") {
      SoundManager.playBgm("bgm03");
    } else {
      SoundManager.playBgm("bgm01");
    }
  }

  /* ---------------- HOME ---------------- */
  function openHome() {
    detachAllActors();
    setScreen("screen-home");
    updateHud();
    $("home-stage-wrap").style.backgroundImage = "url('assets/bg_custom/menu_chinh.jpg')";
    var host = $("home-laya-host");
    state.homeActor.attach(host);
    state.homeActor.render(state.catalog, state.save.homeOutfit, 0.5);
  }

  /* ---------------- SAGA MAP (200 LEVELS CONTINUOUS SCROLL) ---------------- */
  function updateChapterHeader(chIdx) {
    var ch = state.chapters[chIdx];
    if (!ch) return;
    state.mapChapter = ch.id;
    $("map-chapter-name").textContent = "Chương " + ch.id + "/" + state.chapters.length + ": " + ch.name;
    $("map-chapter-range").textContent = "Ải " + ch.startLevel + " - " + ch.endLevel;
  }

  function bindMapScrollListener() {
    var scrollEl = $("map-scroll");
    if (!scrollEl || scrollEl._scrollBound) return;
    scrollEl._scrollBound = true;
    var scrollTicking = false;
    scrollEl.addEventListener("scroll", function () {
      if (scrollTicking) return;
      scrollTicking = true;
      requestAnimationFrame(function () {
        scrollTicking = false;
        var ranges = state.mapChapterRanges;
        if (!ranges || !ranges.length) return;
        var midY = scrollEl.scrollTop + scrollEl.clientHeight * 0.5;
        var bestIdx = 0;
        var bestDist = Infinity;
        for (var i = 0; i < ranges.length; i++) {
          var r = ranges[i];
          if (midY >= r.topY && midY <= r.bottomY) {
            bestIdx = i;
            break;
          }
          var dist = Math.min(Math.abs(midY - r.topY), Math.abs(midY - r.bottomY));
          if (dist < bestDist) {
            bestDist = dist;
            bestIdx = i;
          }
        }
        if (state.mapChapter !== bestIdx + 1) {
          updateChapterHeader(bestIdx);
        }
      });
    }, { passive: true });
  }

  function scrollToLevelNode(lvId, instant) {
    var scrollEl = $("map-scroll");
    var y = state.mapNodeY && state.mapNodeY[lvId];
    if (!scrollEl || typeof y !== "number") return;
    var targetTop = Math.max(0, y - scrollEl.clientHeight * 0.55);
    if (scrollEl.scrollTo) {
      scrollEl.scrollTo({ top: targetTop, behavior: instant ? "auto" : "smooth" });
    } else {
      scrollEl.scrollTop = targetTop;
    }
    var chIdx = Math.min(state.chapters.length - 1, Math.floor((lvId - 1) / 20));
    updateChapterHeader(chIdx);
  }

  function openMap(targetLevel) {
    detachAllActors();
    var focusLv = targetLevel || state.save.unlockedLevel || 1;
    state.mapChapter = Math.floor((focusLv - 1) / 20) + 1;
    setScreen("screen-map");
    renderMapChapter(focusLv);
  }

  function refreshMapNodesState() {
    var nodesEl = $("map-nodes");
    if (!nodesEl) return;
    var btns = nodesEl.querySelectorAll(".map-node");
    for (var i = 0; i < btns.length; i++) {
      var btn = btns[i];
      var lvId = Number(btn.getAttribute("data-level"));
      var lv = state.levelsById[lvId];
      if (!lv) continue;
      var isUnlocked = lvId <= state.save.unlockedLevel;
      var isCurrent = lvId === state.save.unlockedLevel;
      var stars = state.save.starsByLevel[lvId] || 0;

      btn.className = "map-node" +
        (isCurrent ? " current" : (isUnlocked ? " cleared" : " locked")) +
        (lv.isBoss ? " boss" : "");

      var starsEl = btn.querySelector(".node-stars");
      var starsText = "";
      if (isUnlocked && stars > 0) {
        for (var s = 0; s < 3; s++) starsText += s < stars ? "⭐" : "☆";
      } else if (!isUnlocked) {
        starsText = "🔒";
      }
      if (starsText) {
        if (!starsEl) {
          starsEl = document.createElement("span");
          starsEl.className = "node-stars";
          btn.appendChild(starsEl);
        }
        starsEl.textContent = starsText;
      } else if (starsEl) {
        starsEl.parentNode.removeChild(starsEl);
      }
    }
  }

  function renderMapChapter(focusLv) {
    if (state.mapBuilt) {
      refreshMapNodesState();
      setTimeout(function () {
        scrollToLevelNode(focusLv || state.save.unlockedLevel || 1, true);
      }, 20);
      return;
    }

    var totalLevels = state.levels.length;
    var numChapters = state.chapters.length;
    var stepY = 64;
    var chapterGap = 48;
    var totalH = 120 + (totalLevels - 1) * stepY + (numChapters - 1) * chapterGap + 90;

    var canvasEl = $("map-canvas");
    var svg = $("map-svg");
    var nodesEl = $("map-nodes");

    canvasEl.style.height = totalH + "px";
    if (svg) svg.style.display = "none";
    nodesEl.innerHTML = "";

    state.mapNodeY = {};
    state.mapChapterRanges = [];

    // Continuous bottom-to-top S-curve across all 200 levels
    var coords = [];
    for (var i = 0; i < totalLevels; i++) {
      var chIdx = Math.floor(i / 20);
      var y = totalH - 80 - i * stepY - chIdx * chapterGap;
      var wave = Math.sin((i / 2.2) * Math.PI * 0.65);
      var x = 170 + Math.round(wave * 105);
      coords.push({ x: x, y: y });
    }

    // Split road into 10 lightweight per-chapter SVG chunks instead of 1 giant 13,400px SVG
    var svgFrag = document.createDocumentFragment();
    for (var c = 0; c < numChapters; c++) {
      var startIdx = c * 20;
      var endIdx = Math.min(totalLevels - 1, startIdx + 19);
      var hasNext = endIdx + 1 < totalLevels;
      var segLastIdx = hasNext ? endIdx + 1 : endIdx;

      var minY = coords[segLastIdx].y - 30;
      var maxY = coords[startIdx].y + 30;
      var chunkH = Math.max(100, maxY - minY);

      var chunkSvg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
      chunkSvg.setAttribute("class", "map-svg-chunk");
      chunkSvg.setAttribute("viewBox", "0 0 340 " + chunkH);
      chunkSvg.style.top = minY + "px";
      chunkSvg.style.height = chunkH + "px";

      var d = "M " + coords[startIdx].x + " " + (coords[startIdx].y - minY);
      for (var j = startIdx + 1; j <= segLastIdx; j++) {
        var p0 = coords[j - 1];
        var p1 = coords[j];
        var y0 = p0.y - minY;
        var y1 = p1.y - minY;
        var midY = (y0 + y1) / 2;
        d += " C " + p0.x + " " + midY + ", " + p1.x + " " + midY + ", " + p1.x + " " + y1;
      }

      var roadBorder = document.createElementNS("http://www.w3.org/2000/svg", "path");
      roadBorder.setAttribute("d", d);
      roadBorder.setAttribute("fill", "none");
      roadBorder.setAttribute("stroke", "#ffffff");
      roadBorder.setAttribute("stroke-width", "20");
      roadBorder.setAttribute("stroke-linecap", "round");
      chunkSvg.appendChild(roadBorder);

      var roadInner = document.createElementNS("http://www.w3.org/2000/svg", "path");
      roadInner.setAttribute("d", d);
      roadInner.setAttribute("fill", "none");
      roadInner.setAttribute("stroke", "#ff7eb3");
      roadInner.setAttribute("stroke-width", "12");
      roadInner.setAttribute("stroke-dasharray", "14 10");
      roadInner.setAttribute("stroke-linecap", "round");
      chunkSvg.appendChild(roadInner);

      svgFrag.appendChild(chunkSvg);
    }
    canvasEl.insertBefore(svgFrag, nodesEl);

    // Chapter banners + 200 level nodes in one fragment
    var nodeFrag = document.createDocumentFragment();
    for (var chI = 0; chI < numChapters; chI++) {
      var ch = state.chapters[chI];
      var firstIdx = chI * 20;
      var lastIdx = Math.min(totalLevels - 1, firstIdx + 19);
      var firstPos = coords[firstIdx];
      var lastPos = coords[lastIdx];
      state.mapChapterRanges.push({ topY: lastPos.y - 40, bottomY: firstPos.y + 40 });

      var banner = document.createElement("div");
      banner.className = "map-chapter-banner";
      banner.style.top = (firstPos.y + 38) + "px";
      banner.textContent = "Chương " + ch.id + ": " + ch.name + " (Ải " + ch.startLevel + "–" + ch.endLevel + ")";
      nodeFrag.appendChild(banner);
    }

    for (var k = 0; k < totalLevels; k++) {
      (function (idx) {
        var lvId = idx + 1;
        var lv = state.levelsById[lvId];
        var pos = coords[idx];
        var isUnlocked = lvId <= state.save.unlockedLevel;
        var isCurrent = lvId === state.save.unlockedLevel;
        var stars = state.save.starsByLevel[lvId] || 0;

        state.mapNodeY[lvId] = pos.y;

        var btn = document.createElement("button");
        btn.className = "map-node";
        if (isCurrent) btn.className += " current";
        else if (isUnlocked) btn.className += " cleared";
        else btn.className += " locked";
        if (lv.isBoss) btn.className += " boss";

        btn.style.left = pos.x + "px";
        btn.style.top = pos.y + "px";
        btn.setAttribute("data-level", String(lvId));

        var crownHtml = lv.isBoss ? '<span class="node-crown">👑</span>' : "";
        var starsHtml = "";
        if (isUnlocked && stars > 0) {
          var sStr = "";
          for (var s = 0; s < 3; s++) sStr += s < stars ? "⭐" : "☆";
          starsHtml = '<span class="node-stars">' + sStr + "</span>";
        } else if (!isUnlocked) {
          starsHtml = '<span class="node-stars">🔒</span>';
        }

        btn.innerHTML = crownHtml + "<span>" + lvId + "</span>" + starsHtml;
        btn.onclick = function () {
          if (lvId > state.save.unlockedLevel) {
            openNotice("Ải chưa mở khóa", "Em Hana hãy vượt qua ải " + (lvId - 1) + " để mở khóa ải " + lvId + " nhé!");
            return;
          }
          SoundManager.playSfx("btn_normal", "btn");
          openLevelModal(lv);
        };
        nodeFrag.appendChild(btn);
      })(k);
    }
    nodesEl.appendChild(nodeFrag);
    state.mapBuilt = true;

    bindMapScrollListener();
    setTimeout(function () {
      scrollToLevelNode(focusLv || state.save.unlockedLevel || 1, true);
    }, 20);
  }

  var pendingConfirmAction = null;

  function ensureConfirmModal() {
    if ($("confirm-modal")) return;
    var root = $("app") || document.body;
    if (!root) return;
    var wrap = document.createElement("div");
    wrap.id = "confirm-modal";
    wrap.className = "modal hidden";
    wrap.innerHTML =
      '<div class="modal-card confirm-card">' +
        '<h3 id="confirm-title">Xác nhận</h3>' +
        '<p id="confirm-msg"></p>' +
        '<div class="modal-actions">' +
          '<button id="btn-confirm-cancel" class="btn-secondary">Hủy</button>' +
          '<button id="btn-confirm-ok" class="btn-primary">Đồng ý</button>' +
        '</div>' +
      '</div>';
    root.appendChild(wrap);
  }

  function openConfirm(title, message, okText, onConfirm) {
    ensureConfirmModal();
    if ($("confirm-title")) $("confirm-title").textContent = title || "Xác nhận";
    if ($("confirm-msg")) $("confirm-msg").textContent = message || "";
    if ($("btn-confirm-cancel")) $("btn-confirm-cancel").classList.remove("hidden");
    if ($("btn-confirm-ok")) $("btn-confirm-ok").textContent = okText || "Đồng ý";
    pendingConfirmAction = typeof onConfirm === "function" ? onConfirm : null;
    SoundManager.playSfx("sfx_popup", "btn");
    if ($("confirm-modal")) $("confirm-modal").classList.remove("hidden");
  }

  function openNotice(title, message, okText) {
    ensureConfirmModal();
    if ($("confirm-title")) $("confirm-title").textContent = title || "Thông báo";
    if ($("confirm-msg")) $("confirm-msg").textContent = message || "";
    if ($("btn-confirm-cancel")) $("btn-confirm-cancel").classList.add("hidden");
    if ($("btn-confirm-ok")) $("btn-confirm-ok").textContent = okText || "Đã hiểu";
    pendingConfirmAction = null;
    SoundManager.playSfx("sfx_popup", "btn");
    if ($("confirm-modal")) $("confirm-modal").classList.remove("hidden");
  }

  var PRICE_CAT_MULT = {
    dress: 1.35, wings: 1.3, hair: 1.15, top: 1.05, bottom: 1.05,
    shoes: 1.0, headwear: 0.85, bag: 0.85, necklace: 0.85,
    earrings: 0.85, glasses: 0.85, socks: 0.85,
    eyes: 0.75, lips: 0.75, blush: 0.75, brows: 0.75
  };

  function getItemCoinPrice(item) {
    if (!item || !item.price) return 0;
    var statSum = 0;
    if (item.styles) {
      var ks = Object.keys(item.styles);
      for (var i = 0; i < ks.length; i++) statSum += (item.styles[ks[i]] || 0);
    }
    var q = item.quality || 2;
    var mult = PRICE_CAT_MULT[item.category] || 0.9;
    var raw = (statSum * 24 + q * q * 14) * mult;
    return Math.max(80, Math.round(raw / 10) * 10);
  }

  function getStarThresholds(lv) {
    var oppScore = getOpponentFinalScore(lv);
    return {
      oppScore: oppScore,
      score2: Math.round(oppScore * 1.12),
      score3: Math.round(oppScore * 1.25),
      primaryLabel: STYLE_LABELS[lv.primaryStyle] || lv.primaryStyle
    };
  }

  function evaluateBattleStars(lv, playerScore, oppScore, outfit) {
    var won = playerScore >= oppScore;
    var score2 = Math.round(oppScore * 1.12);
    var score3 = Math.round(oppScore * 1.25);
    var accCats = ["wings", "headwear", "earrings", "necklace", "glasses", "bag", "socks"];
    var primaryMatches = 0;
    var accMatches = 0;
    var cats = Object.keys(outfit || {});
    for (var i = 0; i < cats.length; i++) {
      var cat = cats[i];
      var it = outfit[cat] ? state.itemsById[outfit[cat]] : null;
      if (!it) continue;
      if (it.styles && (it.styles[lv.primaryStyle] || 0) > 0) primaryMatches++;
      if (accCats.indexOf(cat) !== -1 && scoreItemForLevel(it, lv) > 0) accMatches++;
    }
    var metScore3 = playerScore >= score3;
    var metPrimary2 = primaryMatches >= 2;
    var metAcc = accMatches >= 1;
    var stars = 0;
    if (won) {
      if (metScore3 && metPrimary2 && metAcc) stars = 3;
      else if (playerScore >= score2 && primaryMatches >= 1) stars = 2;
      else stars = 1;
    }
    return {
      stars: stars,
      won: won,
      metScore3: metScore3,
      metPrimary2: metPrimary2,
      metAcc: metAcc,
      score3: score3
    };
  }

  function getRewardCoinsByStars(stars) {
    if (stars >= 3) return 80;
    if (stars === 2) return 55;
    if (stars === 1) return 35;
    return 10;
  }

  function openLevelModal(lv) {
    state.previewLevel = lv;
    var th = getStarThresholds(lv);
    $("lv-modal-title").textContent = "Ải " + lv.id + ": " + lv.title;
    $("lv-modal-desc").textContent = lv.description;
    $("lv-modal-styles").innerHTML =
      '<div>🎯 Nên phối theo chỉ số:</div><div class="theme-stat-chips">' + renderLevelStyleChips(lv) + "</div>";
    $("lv-modal-opp").textContent =
      "Đối thủ: " + lv.opponent.name + " (~" + th.oppScore + "đ) • 3⭐ cần: ≥" + th.score3 + "đ, ≥2 món " + th.primaryLabel + " & 1 phụ kiện hợp chủ đề";
    $("lv-modal-reward").textContent =
      "Thưởng: ⭐⭐⭐ 80 🪙 • ⭐⭐ 55 🪙 • ⭐ 35 🪙";
    $("level-modal").classList.remove("hidden");
  }

  function grantQuizReward(hearts, perfect) {
    refreshDailyStamina();
    var prev = state.save.stamina || 0;
    state.save.stamina = Math.min(MAX_STAMINA, prev + hearts);
    state.save.dailyQuizRefills = Math.min(MAX_QUIZ_REFILLS_PER_DAY, (state.save.dailyQuizRefills || 0) + 1);
    var gained = state.save.stamina - prev;

    var bonusName = null;
    if (perfect && state.catalog && state.catalog.items) {
      var accCats = ["headwear", "earrings", "necklace", "glasses", "bag", "wings", "socks"];
      var unowned = [];
      for (var i = 0; i < state.catalog.items.length; i++) {
        var it = state.catalog.items[i];
        if (!state.save.ownedItems[it.id] && accCats.indexOf(it.category) !== -1) {
          unowned.push(it);
        }
      }
      if (unowned.length > 0) {
        var gift = unowned[Math.floor(Math.random() * unowned.length)];
        state.save.ownedItems[gift.id] = true;
        bonusName = gift.name;
      }
    }
    persistSave();
    updateHud();
    return {
      gained: gained,
      bonusName: bonusName,
      refillsLeft: Math.max(0, MAX_QUIZ_REFILLS_PER_DAY - state.save.dailyQuizRefills)
    };
  }

  function openEnglishQuizForHearts() {
    refreshDailyStamina();
    if ((state.save.dailyQuizRefills || 0) >= MAX_QUIZ_REFILLS_PER_DAY) {
      openNotice("Hết lượt học hôm nay", "Hôm nay em Hana đã hoàn thành đủ 10/10 lượt học hồi Tim rồi! Ngày mai năng lượng sẽ tự động hồi lại 15 Tim nhé.");
      return;
    }
    if (window.StudyQuiz) {
      window.StudyQuiz.open(grantQuizReward);
    }
  }

  function trySpendStaminaAndEnterLevel(lv) {
    refreshDailyStamina();
    if (state.save.stamina <= 0) {
      openEnglishQuizForHearts();
      return false;
    }
    state.save.stamina -= 1;
    persistSave();
    updateHud();
    if (window.StoryEngine) {
      window.StoryEngine.playLevelIntro(lv, function () {
        openStudioForBattle(lv);
      }, {
        catalog: state.catalog,
        hanaOutfit: state.save.homeOutfit,
        oppOutfit: lv.opponent ? lv.opponent.outfit : null
      });
    } else {
      openStudioForBattle(lv);
    }
    return true;
  }

  /* ---------------- SHOP ---------------- */
  function openShop() {
    detachAllActors();
    setScreen("screen-shop");
    renderShopTabs();
    renderShopGrid();
  }

  var CAT_ICONS = {
    hair: "💇‍♀️",
    dress: "👗",
    top: "👚",
    bottom: "👖",
    socks: "🧦",
    shoes: "👠",
    eyes: "👁️",
    lips: "💄",
    blush: "🌸",
    brows: "✨",
    wings: "🦋",
    headwear: "👑",
    earrings: "💎",
    necklace: "📿",
    glasses: "🕶️",
    bag: "👜"
  };

  function renderShopTabs() {
    var tabsEl = $("shop-category-tabs");
    tabsEl.innerHTML = "";
    var cats = state.catalog.categories;
    for (var i = 0; i < cats.length; i++) {
      (function (cat) {
        var btn = document.createElement("button");
        btn.className = "archive-tab" + (cat.id === state.shopCategory ? " active" : "");
        btn.innerHTML =
          '<img class="archive-tab-icon" src="assets/ui/cat_' + cat.id + '.png" alt="" />' +
          '<span class="archive-tab-label">' + cat.label + "</span>";
        btn.onclick = function () {
          SoundManager.playSfx("sfx_tab", "btn");
          state.shopCategory = cat.id;
          renderShopTabs();
          renderShopGrid();
        };
        tabsEl.appendChild(btn);
      })(cats[i]);
    }
  }

  function renderShopGrid() {
    var grid = $("shop-grid");
    grid.innerHTML = "";
    var items = state.itemsByCat[state.shopCategory] || [];
    var catOwned = 0;
    for (var c = 0; c < items.length; c++) {
      if (state.save.ownedItems[items[c].id]) catOwned++;
    }
    var totalOwned = 0;
    var allItems = state.catalog.items;
    for (var t = 0; t < allItems.length; t++) {
      if (state.save.ownedItems[allItems[t].id]) totalOwned++;
    }

    var catLabel = state.shopCategory;
    for (var k = 0; k < state.catalog.categories.length; k++) {
      if (state.catalog.categories[k].id === state.shopCategory) {
        catLabel = state.catalog.categories[k].label;
        break;
      }
    }
    $("shop-cat-progress").textContent = catLabel + ": " + catOwned + "/" + items.length;
    $("shop-count-label").textContent = "Tổng: " + totalOwned + "/" + allItems.length;
    var pct = allItems.length ? Math.round((totalOwned * 100) / allItems.length) : 0;
    $("shop-progress-fill").style.width = pct + "%";
    $("btn-shop-filter").textContent = state.shopOnlyUnowned ? "Tất cả" : "Chưa mua";

    var sortedItems = items.slice().sort(function (a, b) {
      return getItemCoinPrice(a) - getItemCoinPrice(b);
    });

    for (var i = 0; i < sortedItems.length; i++) {
      (function (item, idx) {
        var owned = !!state.save.ownedItems[item.id];
        if (state.shopOnlyUnowned && owned) return;

        var card = document.createElement("div");
        card.className = "archive-card" + (owned ? " owned" : "");

        var qStars = "";
        for (var q = 0; q < item.quality; q++) qStars += "♥";

        var tagsHtml = '<div class="archive-tags-row">' + renderStatChips(item.styles, true, 3) + "</div>";

        var numStr = String(idx + 1);
        while (numStr.length < 3) numStr = "0" + numStr;

        var coinPrice = getItemCoinPrice(item);
        var btnClass = "archive-buy-btn";
        var btnText = "";
        if (owned) {
          btnClass += " owned";
          btnText = "Đã có ✓";
        } else {
          btnText = coinPrice + " 🪙";
        }

        card.innerHTML =
          '<div class="archive-card-left">' +
            '<img src="' + item.icon + '" alt="" loading="lazy" />' +
            '<div class="archive-hearts">' + qStars + "</div>" +
          "</div>" +
          '<div class="archive-card-right">' +
            '<div class="archive-name-pill">' + numStr + " " + item.name + "</div>" +
            tagsHtml +
            '<div class="archive-card-bottom">' +
              '<button class="' + btnClass + '">' + btnText + "</button>" +
            "</div>" +
          "</div>";

        var buyBtn = card.querySelector(".archive-buy-btn");
        if (!owned) {
          buyBtn.onclick = function () {
            var price = getItemCoinPrice(item);
            if (state.save.coins < price) {
              openNotice("Chưa đủ Xu Vàng", "Em Hana cần " + price + " 🪙 để mua món này nhé! Hãy đấu ải để kiếm thêm xu.");
              return;
            }
            openConfirm(
              "Xác nhận mua đồ",
              "Em Hana có chắc muốn mua \"" + item.name + "\" với giá " + price + " 🪙 không?",
              "Mua ngay",
              function () {
                if (state.save.coins < price) return;
                state.save.coins -= price;
                state.save.ownedItems[item.id] = true;
                SoundManager.playSfx("sfx_coin", "sfx");
                persistSave();
                updateHud();
                renderShopGrid();
              }
            );
          };
        }
        grid.appendChild(card);
      })(sortedItems[i], i);
    }
  }

  /* ---------------- STUDIO / WARDROBE ---------------- */
  function openStudioForBattle(lv) {
    state.studioMode = "battle";
    state.currentLevel = lv;
    state.playerOutfit = cloneOutfit(state.save.homeOutfit);
    setScreen("screen-studio");

    $("btn-battle").classList.remove("hidden");
    $("btn-save-wardrobe").classList.add("hidden");
    $("btn-hint").classList.remove("hidden");

    $("studio-theme-name").textContent = "Ải " + lv.id + ": " + lv.title;
    $("studio-theme-styles").innerHTML =
      '<div class="theme-stat-chips">' + renderLevelStyleChips(lv) + "</div>";
    $("studio-stage-wrap").style.backgroundImage = "url('" + lv.bg + "')";

    renderCategoryTabs();
    renderItemGrid();
    setTimeout(mountStudioCharacter, 30);
  }

  function openWardrobe() {
    state.studioMode = "wardrobe";
    state.currentLevel = null;
    state.playerOutfit = cloneOutfit(state.save.homeOutfit);
    setScreen("screen-studio");

    $("btn-battle").classList.add("hidden");
    $("btn-save-wardrobe").classList.remove("hidden");
    $("btn-hint").classList.add("hidden");

    $("studio-theme-name").textContent = "Tủ Đồ Cá Nhân";
    $("studio-theme-styles").textContent = "Phối đồ cho nhân vật ở màn hình chính";
    $("studio-stage-wrap").style.backgroundImage = "url('assets/bg_custom/dressing_room.jpg')";

    renderCategoryTabs();
    renderItemGrid();
    setTimeout(mountStudioCharacter, 30);
  }

  function mountStudioCharacter() {
    detachAllActors();
    var host = $("laya-stage-host");
    state.studioActor.attach(host);
    return state.studioActor.render(state.catalog, state.playerOutfit, 0.34);
  }

  function renderCategoryTabs() {
    var tabsEl = $("category-tabs");
    tabsEl.innerHTML = "";
    var cats = state.catalog.categories;
    for (var i = 0; i < cats.length; i++) {
      (function (cat) {
        var btn = document.createElement("button");
        btn.className = "archive-tab" + (cat.id === state.currentCategory ? " active" : "");
        btn.innerHTML =
          '<img class="archive-tab-icon" src="assets/ui/cat_' + cat.id + '.png" alt="" />' +
          '<span class="archive-tab-label">' + cat.label + "</span>";
        btn.onclick = function () {
          SoundManager.playSfx("sfx_tab", "btn");
          state.currentCategory = cat.id;
          renderCategoryTabs();
          renderItemGrid();
        };
        tabsEl.appendChild(btn);
      })(cats[i]);
    }
  }

  function renderItemGrid() {
    var grid = $("item-grid");
    grid.innerHTML = "";
    var items = state.itemsByCat[state.currentCategory] || [];
    var equippedId = state.playerOutfit[state.currentCategory];
    var frag = document.createDocumentFragment();

    for (var i = 0; i < items.length; i++) {
      (function (item) {
        var owned = !!state.save.ownedItems[item.id];
        var equipped = equippedId === item.id;
        var card = document.createElement("div");
        card.className = "nikki-item-card" + (equipped ? " equipped" : "") + (owned ? "" : " locked-item");
        card.setAttribute("data-item-id", item.id);

        var priceTag = owned
          ? ""
          : '<div class="nikki-item-price">🪙 ' + getItemCoinPrice(item) + "</div>";
        var checkBadge = equipped ? '<span class="nikki-check-badge">✓</span>' : "";

        var statChipsHtml = '<div class="nikki-stat-chips">' + renderStatChips(item.styles, true, 2) + "</div>";

        card.innerHTML =
          checkBadge +
          '<img src="' + item.icon + '" alt="" loading="lazy" />' +
          '<div class="nikki-item-name">' + item.name + "</div>" +
          statChipsHtml +
          priceTag;

        card.onclick = function () {
          onStudioItemClick(item);
        };
        frag.appendChild(card);
      })(items[i]);
    }
    grid.appendChild(frag);
  }

  function syncItemGridSelection() {
    var grid = $("item-grid");
    if (!grid) return;
    var equippedId = state.playerOutfit[state.currentCategory];
    var cards = grid.querySelectorAll(".nikki-item-card");
    for (var i = 0; i < cards.length; i++) {
      var card = cards[i];
      var iid = card.getAttribute("data-item-id");
      var owned = !!state.save.ownedItems[iid];
      var equipped = equippedId === iid;
      card.classList.toggle("equipped", equipped);
      card.classList.toggle("locked-item", !owned);

      var badge = card.querySelector(".nikki-check-badge");
      if (equipped && !badge) {
        badge = document.createElement("span");
        badge.className = "nikki-check-badge";
        badge.textContent = "✓";
        card.insertBefore(badge, card.firstChild);
      } else if (!equipped && badge) {
        badge.parentNode.removeChild(badge);
      }

      if (owned) {
        var priceEl = card.querySelector(".nikki-item-price");
        if (priceEl) priceEl.parentNode.removeChild(priceEl);
      }
    }
  }

  function equipStudioItem(item) {
    if (state.playerOutfit[item.category] === item.id) {
      if (["wings", "headwear", "earrings", "necklace", "glasses", "bag", "socks", "blush"].indexOf(item.category) !== -1) {
        delete state.playerOutfit[item.category];
      }
    } else {
      state.playerOutfit[item.category] = item.id;
      if (item.category === "dress") {
        delete state.playerOutfit.top;
        delete state.playerOutfit.bottom;
      } else if (item.category === "top" || item.category === "bottom") {
        delete state.playerOutfit.dress;
      }
    }

    SoundManager.playSfx("sfx_equip", "sfx", 0.75);
    syncItemGridSelection();
    if (window.StudyQuiz) window.StudyQuiz.speakWardrobeItem(item);
    state.studioActor.render(state.catalog, state.playerOutfit, 0.34);
  }

  function onStudioItemClick(item) {
    if (!state.save.ownedItems[item.id]) {
      var price = getItemCoinPrice(item);
      if (state.save.coins < price) {
        openNotice("Chưa đủ Xu Vàng", "Em Hana chưa sở hữu món này (cần " + price + " 🪙). Hãy vào Cửa Hàng hoặc đấu ải để kiếm thêm nhé!");
        return;
      }
      openConfirm(
        "Xác nhận mua đồ",
        "Em Hana có chắc muốn mua \"" + item.name + "\" với giá " + price + " 🪙 không?",
        "Mua ngay",
        function () {
          if (state.save.coins < price) return;
          state.save.coins -= price;
          state.save.ownedItems[item.id] = true;
          SoundManager.playSfx("sfx_coin", "sfx");
          persistSave();
          updateHud();
          equipStudioItem(item);
        }
      );
      return;
    }

    equipStudioItem(item);
  }

  /* ---------------- SCORING & BATTLE ---------------- */
  var CAT_SCORE_WEIGHT = {
    dress: 1.6,
    hair: 1.1,
    top: 1.0,
    bottom: 1.0,
    shoes: 0.9,
    wings: 0.7,
    headwear: 0.65,
    bag: 0.65,
    necklace: 0.6,
    earrings: 0.6,
    glasses: 0.6,
    socks: 0.6,
    eyes: 0.25,
    lips: 0.25,
    blush: 0.2,
    brows: 0.2
  };

  function scoreItemForLevel(item, lv) {
    if (!item || !item.styles || !lv) return 0;
    var p = item.styles[lv.primaryStyle] || 0;
    var s = item.styles[lv.secondaryStyle] || 0;
    var e = lv.extraStyle ? (item.styles[lv.extraStyle] || 0) : 0;
    var raw = p * 40 + s * 25 + e * 18;
    var w = CAT_SCORE_WEIGHT[item.category] || 0.6;
    return Math.round(raw * w);
  }

  function getOpponentFinalScore(lv) {
    var oppRes = computeOutfitScore(lv.opponent.outfit, lv);
    // Gentle ramp for early levels (0.62 at Lv 1 -> 0.88 at Lv 19+) so starter wardrobes can win when styled properly
    var earlyMult = Math.min(0.88, 0.62 + (lv.id - 1) * 0.015);
    var oppBase = Math.round(oppRes.total * earlyMult + lv.id * 1.2 + (lv.isBoss ? 45 : 0));
    return Math.max(4200, oppBase * 10);
  }

  function computeOutfitScore(outfit, lv) {
    var breakdown = [];
    var total = 0;
    var cats = state.catalog.categories;
    for (var i = 0; i < cats.length; i++) {
      var cat = cats[i];
      var itemId = outfit[cat.id];
      var item = itemId ? state.itemsById[itemId] : null;
      var pts = item ? scoreItemForLevel(item, lv) : 0;
      total += pts;
      breakdown.push({
        category: cat.label,
        itemName: item ? item.name : "Chưa chọn",
        score: pts
      });
    }
    return { total: total, breakdown: breakdown };
  }

  function startBattle() {
    var lv = state.currentLevel;
    if (!lv) return;
    state.save.homeOutfit = cloneOutfit(state.playerOutfit);
    persistSave();

    detachAllActors();
    setScreen("screen-battle");

    $("battle-theme-title").textContent = "Ải " + lv.id + ": " + lv.title;
    $("battle-status-text").textContent = "Đang chấm điểm phong cách...";
    $("battle-opp-name").textContent = lv.opponent.name;
    $("battle-arena").style.backgroundImage = "url('" + (lv.isBoss ? "assets/bg_custom/red_carpet.jpg" : "assets/bg_custom/runway.jpg") + "')";
    $("battle-player-score").textContent = "0";
    $("battle-opp-score").textContent = "0";
    $("battle-player-top").textContent = "0";
    $("battle-opp-top").textContent = "0";
    $("battle-result-card").classList.add("hidden");

    var styleIcons = {
      thanh_lich: "👑", nang_dong: "⚡", nhe_nhang: "🌸", noi_loan: "🎸",
      long_lay: "💎", gian_di: "🌿", de_thuong: "🎀", truong_thanh: "👠",
      am_ap: "🧣", mat_me: "🌊", co_dien: "🏮", hien_dai: "✨"
    };
    var reqKeys = [lv.primaryStyle, lv.secondaryStyle, lv.extraStyle];
    var styleOrder = [];
    var seenOrb = {};
    for (var r = 0; r < reqKeys.length; r++) {
      var rk = reqKeys[r];
      if (!rk || seenOrb[rk]) continue;
      seenOrb[rk] = true;
      styleOrder.push({ key: rk, label: STYLE_LABELS[rk] || rk, icon: styleIcons[rk] || "✨" });
    }
    var badgesEl = $("battle-style-badges");
    badgesEl.innerHTML = "";
    for (var i = 0; i < styleOrder.length; i++) {
      var st = styleOrder[i];
      var orb = document.createElement("div");
      orb.className = "style-orb";
      orb.id = "orb-" + st.key;
      orb.innerHTML = '<div class="orb-circle">' + st.icon + '</div><div class="orb-label">' + st.label + "</div>";
      badgesEl.appendChild(orb);
    }

    var pHost = $("battle-player-host");
    var oHost = $("battle-opp-host");
    state.battlePlayerActor.attach(pHost);
    state.battleOppActor.attach(oHost);

    Promise.all([
      state.battlePlayerActor.render(state.catalog, state.playerOutfit, 0.5),
      state.battleOppActor.render(state.catalog, lv.opponent.outfit, 0.5)
    ]).then(function () {
      if (state.currentScreen === "screen-battle") {
        runJudging(lv, styleOrder);
      }
    });
  }

  function runJudging(lv, styleOrder) {
    var playerRes = computeOutfitScore(state.playerOutfit, lv);
    var playerFinal = playerRes.total * 10;
    var oppFinal = getOpponentFinalScore(lv);

    var idx = 0;
    function step() {
      if (state.currentScreen !== "screen-battle") return;
      if (idx > 0) {
        var prevOrb = $("orb-" + styleOrder[idx - 1].key);
        if (prevOrb) {
          prevOrb.classList.remove("active");
          prevOrb.classList.add("done");
        }
      }
      if (idx >= styleOrder.length) {
        finishBattle(lv, playerFinal, oppFinal);
        return;
      }

      var cur = styleOrder[idx];
      var curOrb = $("orb-" + cur.key);
      if (curOrb) curOrb.classList.add("active");
      SoundManager.playSfx("sfx_star", "sfx", 0.65);
      $("battle-status-text").textContent = "Đang chấm: " + cur.label + "...";

      var curP = Math.round((playerFinal * (idx + 1)) / styleOrder.length);
      var curO = Math.round((oppFinal * (idx + 1)) / styleOrder.length);
      $("battle-player-score").textContent = curP;
      $("battle-opp-score").textContent = curO;
      $("battle-player-top").textContent = curP;
      $("battle-opp-top").textContent = curO;

      idx++;
      setTimeout(step, 340);
    }
    setTimeout(step, 260);
  }

  function finishBattle(lv, playerScore, oppScore) {
    $("battle-player-score").textContent = playerScore;
    $("battle-opp-score").textContent = oppScore;
    $("battle-player-top").textContent = playerScore;
    $("battle-opp-top").textContent = oppScore;

    var res = evaluateBattleStars(lv, playerScore, oppScore, state.playerOutfit);
    var won = res.won;
    var stars = res.stars;
    SoundManager.playSfx(won ? "rankget_abc" : "lose", "sfx");
    if (won) setTimeout(function () { SoundManager.playSfx("sfx_coin", "sfx", 0.85); }, 350);

    var rewardCoins = getRewardCoinsByStars(stars);
    state.save.coins += rewardCoins;

    if (won) {
      var prevStars = state.save.starsByLevel[lv.id] || 0;
      if (stars > prevStars) state.save.starsByLevel[lv.id] = stars;
      if (lv.id >= state.save.unlockedLevel && lv.id < state.levels.length) {
        state.save.unlockedLevel = lv.id + 1;
      }
    }
    persistSave();
    updateHud();

    $("battle-status-text").textContent = won
      ? "Chúc mừng! Em Hana đã vượt qua " + lv.opponent.name + "!"
      : "Chưa đủ điểm rồi! Em Hana hãy mua thêm đồ ở Shop hoặc phối đồ hợp chủ đề hơn nhé!";

    $("result-banner").innerHTML = '<img class="result-banner-img" src="assets/ui/' + (won ? "txt_win.png" : "txt_lost.png") + '" alt="' + (won ? "CHIẾN THẮNG" : "THUA CUỘC") + '" />';
    var starHtml = "";
    for (var i = 0; i < 3; i++) {
      starHtml += '<img class="result-star-img' + (i < stars ? "" : " dim") + '" src="assets/ui/rate_star.png" alt="★" />';
    }
    $("result-stars").innerHTML = starHtml;
    $("result-scores-summary").textContent = "Hana " + playerScore + "  vs  " + oppScore + " " + lv.opponent.name;
    $("result-dialogue").textContent = window.StoryEngine ? window.StoryEngine.getPostBattleQuote(lv, won) : "";
    var reqNote = stars === 3
      ? "Đạt trọn bộ yêu cầu 3⭐ (Tối đa 80 🪙)!"
      : ((res.metScore3 ? "✓" : "✗") + " ≥" + res.score3 + "đ  •  " + (res.metPrimary2 ? "✓" : "✗") + " ≥2 món chính  •  " + (res.metAcc ? "✓" : "✗") + " 1 phụ kiện");
    $("result-reward").innerHTML = "+" + rewardCoins + ' 🪙<div style="font-size:10.5px;font-weight:700;color:#7c3b55;margin-top:3px">' + reqNote + "</div>";

    var nextBtn = $("btn-next-theme");
    if (won && lv.id < state.levels.length) {
      nextBtn.classList.remove("hidden");
    } else {
      nextBtn.classList.add("hidden");
    }
    $("battle-result-card").classList.remove("hidden");
  }

  /* ---------------- EVENTS ---------------- */
  function bindEvents() {
    if ($("btn-audio-toggle")) {
      $("btn-audio-toggle").onclick = function () {
        SoundManager.toggleMute();
      };
    }
    if ($("btn-settings")) {
      $("btn-settings").onclick = function () {
        SoundManager.playSfx("sfx_popup", "btn");
        SoundManager.updateBtn();
        var ver = 38;
        if (window.AndroidUpdater && typeof window.AndroidUpdater.getLocalVersion === "function") {
          ver = window.AndroidUpdater.getLocalVersion();
        }
        if ($("settings-version")) $("settings-version").textContent = "v" + ver + " • Offline";
        if ($("settings-update-status")) $("settings-update-status").textContent = "";
        if ($("settings-modal")) $("settings-modal").classList.remove("hidden");
      };
    }
    if ($("btn-close-settings")) {
      $("btn-close-settings").onclick = function () {
        SoundManager.playSfx("sfx_cancel", "btn");
        if ($("settings-modal")) $("settings-modal").classList.add("hidden");
      };
    }
    if ($("btn-settings-audio")) {
      $("btn-settings-audio").onclick = function () {
        SoundManager.toggleMute();
        if (!SoundManager.muted) SoundManager.playSfx("sfx_click", "btn");
      };
    }
    ["bgm", "btn", "sfx", "voice"].forEach(function (kind) {
      var slider = $("vol-" + kind);
      if (!slider) return;
      slider.oninput = function () { SoundManager.setVolume(kind, slider.value); };
      slider.onchange = function () {
        if (kind === "btn") SoundManager.playSfx("sfx_click", "btn");
        else if (kind === "sfx") SoundManager.playSfx("sfx_star", "sfx");
        else if (kind === "voice") SoundManager.playSfx("sfx_popup", "sfx");
      };
    });
    window.onAppUpdateStatus = function (status, msg) {
      var stEl = $("settings-update-status");
      var btn = $("btn-check-update");
      if (stEl) stEl.textContent = msg || "";
      if (btn) btn.disabled = (status === "checking" || status === "downloading");
    };
    if ($("btn-check-update")) {
      $("btn-check-update").onclick = function () {
        SoundManager.playSfx("sfx_click", "btn");
        if (window.AndroidUpdater && typeof window.AndroidUpdater.checkAndUpdate === "function") {
          window.AndroidUpdater.checkAndUpdate();
          return;
        }
        var stEl = $("settings-update-status");
        if (stEl) stEl.textContent = "Đang kiểm tra bản cập nhật...";
        fetch("version.json?t=" + Date.now(), { cache: "no-store" })
          .then(function (r) { return r.json(); })
          .then(function (d) {
            if (stEl) stEl.textContent = "Bản mới nhất trên web: v" + (d && d.version ? d.version : 38) + ". Đang làm mới...";
            setTimeout(function () { location.reload(); }, 600);
          })
          .catch(function () {
            if (stEl) stEl.textContent = "Chưa có mạng hoặc đang chạy chế độ offline.";
          });
      };
    }
    $("btn-back").onclick = function () {
      SoundManager.playSfx("sfx_cancel", "btn");
      if (state.currentScreen === "screen-studio" && state.studioMode === "battle") {
        openMap(state.currentLevel ? state.currentLevel.chapter : undefined);
      } else if (state.currentScreen === "screen-battle") {
        openMap(state.currentLevel ? state.currentLevel.chapter : undefined);
      } else {
        openHome();
      }
    };

    $("hud-avatar-wrap").onclick = function () {
      SoundManager.playSfx("sfx_popup", "btn");
      var totalOwned = 0;
      var allItems = state.catalog ? state.catalog.items : [];
      for (var i = 0; i < allItems.length; i++) {
        if (state.save.ownedItems[allItems[i].id]) totalOwned++;
      }
      var lv = state.save.unlockedLevel || 1;
      var rank = lv >= 150 ? "Nữ Hoàng Thời Trang" : (lv >= 80 ? "Nhà Thiết Kế Danh Tiếng" : (lv >= 30 ? "Stylist Tài Năng" : "Thực Tập Sinh Thời Trang"));
      $("profile-rank").textContent = rank;
      $("profile-level").textContent = lv + "/200";
      $("profile-stars").textContent = getTotalStars() + " ⭐";
      if (window.StudyQuiz && $("profile-english")) {
        var sp = window.StudyQuiz.getProgress();
        var totStudy = sp.math.correct + sp.vietnamese.correct + sp.english.correct;
        $("profile-english").textContent = totStudy + " câu";
      }
      $("profile-modal").classList.remove("hidden");
    };
    window.onAppBackgrounded = function (hidden) {
      SoundManager.setPausedBySystem(!!hidden);
    };
    window.onNativeAvatarPicked = function (dataUrl) {
      if (!dataUrl) return;
      state.save.customAvatar = dataUrl;
      persistSave();
      applyAvatarToUi();
      if ($("profile-avatar-actions")) $("profile-avatar-actions").classList.add("hidden");
    };
    if ($("btn-profile-avatar-tap")) {
      $("btn-profile-avatar-tap").onclick = function () {
        SoundManager.playSfx("sfx_tab", "btn");
        if ($("profile-avatar-actions")) $("profile-avatar-actions").classList.toggle("hidden");
      };
    }
    if ($("btn-close-profile")) {
      $("btn-close-profile").onclick = function () {
        SoundManager.playSfx("sfx_cancel", "btn");
        if ($("profile-avatar-actions")) $("profile-avatar-actions").classList.add("hidden");
        $("profile-modal").classList.add("hidden");
      };
    }
    if ($("btn-avatar-upload")) {
      $("btn-avatar-upload").onclick = function () {
        if (window.AndroidAvatar && typeof window.AndroidAvatar.pickFromGallery === "function") {
          window.AndroidAvatar.pickFromGallery();
        } else if (location.hostname === "hana.local") {
          openNotice("Cần cập nhật APK", "Em hãy cài file HanaStyleAcademy.apk bản mới nhất (v38) để dùng tính năng chọn ảnh từ máy nhé!");
        } else if ($("avatar-file-input")) {
          $("avatar-file-input").click();
        }
      };
    }
    if ($("avatar-file-input")) {
      $("avatar-file-input").onchange = function (e) {
        if (e.target.files && e.target.files[0]) handleAvatarFile(e.target.files[0]);
        e.target.value = "";
      };
    }
    if ($("btn-avatar-camera")) {
      $("btn-avatar-camera").onclick = function () {
        if (window.AndroidAvatar && typeof window.AndroidAvatar.captureFromCamera === "function") {
          window.AndroidAvatar.captureFromCamera();
        } else if (location.hostname === "hana.local") {
          openNotice("Cần cập nhật APK", "Em hãy cài file HanaStyleAcademy.apk bản mới nhất (v38) để dùng tính năng chụp ảnh trực tiếp nhé!");
        } else if ($("avatar-camera-input")) {
          $("avatar-camera-input").click();
        }
      };
    }
    if ($("avatar-camera-input")) {
      $("avatar-camera-input").onchange = function (e) {
        if (e.target.files && e.target.files[0]) handleAvatarFile(e.target.files[0]);
        e.target.value = "";
      };
    }
    if ($("btn-avatar-reset")) {
      $("btn-avatar-reset").onclick = function () {
        SoundManager.playSfx("sfx_cancel", "btn");
        delete state.save.customAvatar;
        persistSave();
        applyAvatarToUi();
        if ($("profile-avatar-actions")) $("profile-avatar-actions").classList.add("hidden");
      };
    }
    $("btn-parent-corner").onclick = function () {
      SoundManager.playSfx("sfx_popup", "btn");
      refreshDailyStamina();
      if (window.StudyQuiz) {
        var sp = window.StudyQuiz.getProgress();
        $("p-math-stat").textContent = sp.math.correct + " câu • Tier " + sp.math.tier;
        $("p-vi-stat").textContent = sp.vietnamese.correct + " câu • Tier " + sp.vietnamese.tier;
        $("p-en-stat").textContent = sp.english.correct + " câu • Tier " + sp.english.tier;
      }
      $("p-refill-stat").textContent =
        "Lượt học hôm nay: " + (state.save.dailyQuizRefills || 0) + "/" + MAX_QUIZ_REFILLS_PER_DAY +
        " • Năng lượng: " + state.save.stamina + "/" + DEFAULT_DAILY_HEARTS + " (tối đa " + MAX_STAMINA + ")";
      $("parent-modal").classList.remove("hidden");
    };
    $("btn-close-parent").onclick = function () {
      SoundManager.playSfx("sfx_cancel", "btn");
      $("parent-modal").classList.add("hidden");
    };
    $("hud-stamina-btn").onclick = function () {
      SoundManager.playSfx("sfx_popup", "btn");
      openEnglishQuizForHearts();
    };

    // Home buttons
    $("btn-go-map").onclick = function () { SoundManager.playSfx("sfx_click", "btn"); openMap(); };
    $("btn-go-shop").onclick = function () { SoundManager.playSfx("sfx_click", "btn"); openShop(); };
    $("btn-go-wardrobe").onclick = function () { SoundManager.playSfx("sfx_click", "btn"); openWardrobe(); };

    // Map buttons
    if ($("btn-prev-chapter")) {
      $("btn-prev-chapter").onclick = function () {
        SoundManager.playSfx("sfx_click", "btn");
        if (state.mapChapter > 1) {
          state.mapChapter--;
          scrollToLevelNode((state.mapChapter - 1) * 20 + 1, false);
        }
      };
    }
    if ($("btn-next-chapter")) {
      $("btn-next-chapter").onclick = function () {
        SoundManager.playSfx("sfx_click", "btn");
        if (state.mapChapter < state.chapters.length) {
          state.mapChapter++;
          scrollToLevelNode((state.mapChapter - 1) * 20 + 1, false);
        }
      };
    }
    $("btn-jump-current").onclick = function () {
      SoundManager.playSfx("sfx_click", "btn");
      scrollToLevelNode(state.save.unlockedLevel || 1, false);
    };
    $("btn-chapter-story").onclick = function () {
      SoundManager.playSfx("sfx_popup", "btn");
      var ch = state.chapters[state.mapChapter - 1];
      if (ch && window.StoryEngine) {
        window.StoryEngine.playChapterIntro(ch, null, {
          catalog: state.catalog,
          hanaOutfit: state.save.homeOutfit
        });
      }
    };

    // Level modal
    $("btn-close-lv-modal").onclick = function () {
      SoundManager.playSfx("sfx_cancel", "btn");
      $("level-modal").classList.add("hidden");
    };
    $("btn-enter-level").onclick = function () {
      SoundManager.playSfx("sfx_click", "btn");
      if (!state.previewLevel) return;
      $("level-modal").classList.add("hidden");
      trySpendStaminaAndEnterLevel(state.previewLevel);
    };

    // Shop filter
    $("btn-shop-filter").onclick = function () {
      SoundManager.playSfx("sfx_tab", "btn");
      state.shopOnlyUnowned = !state.shopOnlyUnowned;
      renderShopGrid();
    };

    // Studio buttons
    $("btn-reset-outfit").onclick = function () {
      SoundManager.playSfx("sfx_cancel", "btn");
      state.playerOutfit = buildDefaultOutfit();
      renderItemGrid();
      state.studioActor.render(state.catalog, state.playerOutfit, 0.34);
    };
    $("btn-studio-to-shop").onclick = function () { SoundManager.playSfx("sfx_click", "btn"); openShop(); };
    $("btn-save-wardrobe").onclick = function () {
      SoundManager.playSfx("sfx_reward", "sfx");
      state.save.homeOutfit = cloneOutfit(state.playerOutfit);
      persistSave();
      openNotice("Đã lưu trang phục", "Đã lưu trang phục mới cho em Hana rồi!", "Tuyệt vời");
      openHome();
    };
    $("btn-hint").onclick = function () {
      SoundManager.playSfx("sfx_popup", "btn");
      var lv = state.currentLevel;
      if (!lv) return;
      $("hint-title").textContent = "Ải " + lv.id + ": " + lv.title;
      $("hint-desc").textContent =
        lv.description + " Phong cách chính: " + STYLE_LABELS[lv.primaryStyle] + ", phụ: " + STYLE_LABELS[lv.secondaryStyle] + ".";
      var th = getStarThresholds(lv);
      $("hint-opp-info").textContent = "Đối thủ: " + lv.opponent.name + " (~" + th.oppScore + "đ) • 3⭐ cần: ≥" + th.score3 + "đ, ≥2 món " + th.primaryLabel + " & 1 phụ kiện hợp chủ đề";
      $("hint-modal").classList.remove("hidden");
    };
    $("btn-close-hint").onclick = function () {
      SoundManager.playSfx("sfx_cancel", "btn");
      $("hint-modal").classList.add("hidden");
    };
    ensureConfirmModal();
    if ($("btn-confirm-cancel")) {
      $("btn-confirm-cancel").onclick = function () {
        SoundManager.playSfx("sfx_cancel", "btn");
        pendingConfirmAction = null;
        if ($("confirm-modal")) $("confirm-modal").classList.add("hidden");
      };
    }
    if ($("btn-confirm-ok")) {
      $("btn-confirm-ok").onclick = function () {
        SoundManager.playSfx("sfx_click", "btn");
        var fn = pendingConfirmAction;
        pendingConfirmAction = null;
        if ($("confirm-modal")) $("confirm-modal").classList.add("hidden");
        if (fn) fn();
      };
    }
    $("btn-battle").onclick = function () {
      openConfirm(
        "Xác nhận lên sàn",
        "Em Hana đã phối đồ xong và chắc chắn muốn thi đấu chưa?",
        "Chắc chắn",
        function () {
          SoundManager.playSfx("camera", "sfx");
          startBattle();
        }
      );
    };

    // Battle result buttons
    $("btn-retry-dress").onclick = function () {
      SoundManager.playSfx("sfx_click", "btn");
      if (state.currentLevel) trySpendStaminaAndEnterLevel(state.currentLevel);
    };
    $("btn-battle-map").onclick = function () {
      SoundManager.playSfx("sfx_click", "btn");
      openMap(state.currentLevel ? state.currentLevel.chapter : undefined);
    };
    $("btn-next-theme").onclick = function () {
      SoundManager.playSfx("sfx_click", "btn");
      if (!state.currentLevel) return;
      var nextLv = state.levelsById[state.currentLevel.id + 1];
      if (nextLv) trySpendStaminaAndEnterLevel(nextLv);
    };
  }

  function init() {
    SoundManager.init();
    state.homeActor = new AnimeCharacter.AnimeActor();
    state.studioActor = new AnimeCharacter.AnimeActor();
    state.battlePlayerActor = new AnimeCharacter.AnimeActor();
    state.battleOppActor = new AnimeCharacter.AnimeActor();

    Promise.all([
      window.GAME_CATALOG ? Promise.resolve(window.GAME_CATALOG) : loadJson("data/catalog.json"),
      window.GAME_LEVELS ? Promise.resolve(window.GAME_LEVELS) : loadJson("data/levels.json")
    ]).then(function (results) {
      state.catalog = results[0];
      state.chapters = results[1].chapters || [];
      state.levels = results[1].levels || [];

      for (var i = 0; i < state.levels.length; i++) {
        state.levelsById[state.levels[i].id] = state.levels[i];
      }
      for (var j = 0; j < state.catalog.items.length; j++) {
        var it = state.catalog.items[j];
        state.itemsById[it.id] = it;
        if (!state.itemsByCat[it.category]) state.itemsByCat[it.category] = [];
        state.itemsByCat[it.category].push(it);
      }

      loadSave();
      bindEvents();
      openHome();
      setInterval(updateHud, 1000);
    }).catch(function (err) {
      console.error("Init error:", err);
      alert("Lỗi khởi tạo dữ liệu game: " + err.message);
    });
  }

  document.addEventListener("DOMContentLoaded", init);
})();
