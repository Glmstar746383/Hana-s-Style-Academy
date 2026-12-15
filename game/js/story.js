/* Offline Visual-Novel Story & Character Dialogue Engine */
(function (global) {
  "use strict";

  var STYLE_VI = {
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

  var CHAPTER_STORIES = {
    1: [
      { speaker: "Momo", mood: "happy", text: "Chào mừng Hana đến với Phố Kẹo Ngọt! Hôm nay là ngày đầu tiên chúng ta bước vào Đấu Trường Thời Trang!" },
      { speaker: "Hana", avatar: "👧", text: "Mình hơi hồi hộp, nhưng mình nhất định sẽ phối những bộ đồ thật lung linh để chinh phục mọi người!" },
      { speaker: "Momo", mood: "curious", text: "Đừng quên xem kỹ chủ đề từng vòng nhé. Nào, lên sân khấu thôi!" }
    ],
    2: [
      { speaker: "Momo", mood: "happy", text: "Chúng ta đã đặt chân tới Vườn Trà Hoàng Gia — nơi quy tụ các tiểu thư thanh lịch nhất!" },
      { speaker: "Hana", avatar: "👧", text: "Không khí ở đây thật trang nhã. Mình cần chọn trang phục nhẹ nhàng, tinh tế mới hợp buổi tiệc trà." }
    ],
    3: [
      { speaker: "Hana", avatar: "👧", text: "Oa! Đại Lộ Ánh Sao rực rỡ quá! Ánh đèn sân khấu ở đây làm mình choáng ngợp luôn." },
      { speaker: "Momo", mood: "excited", text: "Ở đây mọi người chuộng phong cách Cá Tính và Sang Trọng. Hãy bứt phá giới hạn của cậu đi Hana!" }
    ],
    4: [
      { speaker: "Hana", avatar: "👧", text: "Cung Điện Pha Lê... Nghe đồn chỉ những nhà tạo mẫu xuất sắc mới được mời tới đây." },
      { speaker: "Momo", mood: "amazed", text: "Đừng ngại! Tủ đồ và gu thẩm mỹ của Hana đã tiến bộ rất nhiều rồi." }
    ],
    5: [
      { speaker: "Hana", avatar: "👧", text: "Khu Vườn Cổ Tích mang nét đẹp hoài cổ dịu dàng quá đi mất!" },
      { speaker: "Momo", mood: "teacher", text: "Chú ý những chi tiết Cổ Điển và Ngọt Ngào để ghi điểm tuyệt đối nhé!" }
    ],
    6: [
      { speaker: "Hana", avatar: "👧", text: "Gió biển từ Bến Cảng Mùa Hè thổi mát rượi! Thật hợp cho những bộ cánh năng động." },
      { speaker: "Momo", mood: "curious", text: "Các đối thủ ở bến cảng rất sành điệu, đừng chủ quan đấy!" }
    ],
    7: [
      { speaker: "Hana", avatar: "👧", text: "Cuối cùng cũng tới Tuần Lễ Thời Trang! Máy ảnh và phóng viên ở khắp mọi nơi!" },
      { speaker: "Momo", mood: "excited", text: "Tỏa sáng theo cách riêng của cậu nhé, Hana!" }
    ],
    8: [
      { speaker: "Hana", avatar: "👧", text: "Lâu Đài Ánh Trăng huyền bí quá... Cảm giác như bước vào một buổi dạ tiệc hoàng gia." },
      { speaker: "Momo", mood: "teacher", text: "Hãy phối hợp trang sức, đầm dạ hội và trang điểm thật hài hòa!" }
    ],
    9: [
      { speaker: "Hana", avatar: "👧", text: "Học Viện Danh Giá là chặng áp chót trước chung kết. Ai ở đây cũng là cao thủ!" },
      { speaker: "Momo", mood: "teacher", text: "Bình tĩnh đọc kỹ gợi ý phong cách, Hana chắc chắn làm được!" }
    ],
    10: [
      { speaker: "Hana", avatar: "👧", text: "Đỉnh Cao Sàn Diễn! Vương miện Nữ Hoàng Thời Trang đang ở ngay trước mắt rồi!" },
      { speaker: "Momo", mood: "excited", text: "Đây là chương cuối cùng (Ải 181 - 200). Hãy dốc toàn lực để trở thành huyền thoại!" }
    ]
  };

  function getLevelLines(lv) {
    var opp = lv.opponent.name;
    var pStyle = STYLE_VI[lv.primaryStyle] || lv.primaryStyle;
    var sStyle = STYLE_VI[lv.secondaryStyle] || lv.secondaryStyle;
    var lines = [];

    // Include chapter intro on first level of each chapter
    if ((lv.id - 1) % 20 === 0 && CHAPTER_STORIES[lv.chapter]) {
      lines = lines.concat(CHAPTER_STORIES[lv.chapter]);
    }

    if (lv.isBoss) {
      lines.push({
        speaker: opp,
        avatar: "👑",
        text: "Ta là " + opp + ", thủ lĩnh của chặng " + lv.id + "! Muốn đi tiếp, ngươi phải vượt qua chủ đề \"" + lv.title.replace("Boss: ", "") + "\" với phong cách " + pStyle + "!"
      });
      lines.push({
        speaker: "Hana",
        avatar: "👧",
        text: "Mình đã chuẩn bị rất kỹ cho thử thách này. Hãy cùng so tài công bằng trên sàn diễn!"
      });
    } else {
      lines.push({
        speaker: opp,
        avatar: "💃",
        text: "Chào Hana! Chủ đề vòng " + lv.id + " là \"" + lv.title + "\". Mình tự tin phong cách " + pStyle + " & " + sStyle + " của mình sẽ thắng!"
      });
      lines.push({
        speaker: "Momo",
        mood: "teacher",
        text: "Hana nhớ chọn đồ hợp " + pStyle + " và " + sStyle + " rồi bấm Hoàn Thành để chấm điểm nhé!"
      });
    }
    return lines;
  }

  var storyHanaActor = null;
  var storyOppActor = null;

  function playDialogue(sceneTag, bgUrl, lines, onDone, opts) {
    var overlay = document.getElementById("story-overlay");
    var tagEl = document.getElementById("story-scene-tag");
    var leftSlot = document.getElementById("story-left-slot");
    var rightSlot = document.getElementById("story-right-slot");
    var hanaHost = document.getElementById("story-hana-host");
    var oppHost = document.getElementById("story-opp-host");
    var momoBadge = document.getElementById("story-momo-badge");
    var speakerEl = document.getElementById("story-speaker");
    var textEl = document.getElementById("story-text");
    var progEl = document.getElementById("story-progress");
    var nextBtn = document.getElementById("btn-story-next");
    var skipBtn = document.getElementById("btn-story-skip");

    if (!overlay || !lines || lines.length === 0) {
      if (onDone) onDone();
      return;
    }

    if (bgUrl) {
      overlay.style.backgroundImage = "url('" + bgUrl + "')";
    }
    tagEl.textContent = sceneTag;

    var cfg = opts || {};
    if (global.AnimeCharacter && cfg.catalog) {
      if (!storyHanaActor) storyHanaActor = new global.AnimeCharacter.AnimeActor();
      if (!storyOppActor) storyOppActor = new global.AnimeCharacter.AnimeActor();
      if (hanaHost && cfg.hanaOutfit) {
        storyHanaActor.attach(hanaHost);
        storyHanaActor.render(cfg.catalog, cfg.hanaOutfit, 0.5);
      }
      if (oppHost && cfg.oppOutfit) {
        storyOppActor.attach(oppHost);
        storyOppActor.render(cfg.catalog, cfg.oppOutfit, 0.5);
      }
    }

    var idx = 0;
    function renderLine() {
      var line = lines[idx];
      var speaker = line.speaker || "Hana";
      speakerEl.textContent = speaker;
      textEl.textContent = line.text || "";
      progEl.textContent = (idx + 1) + " / " + lines.length;
      nextBtn.textContent = (idx === lines.length - 1) ? "Bắt đầu ▶" : "Tiếp ▶";

      if (leftSlot && rightSlot) {
        var isHana = speaker === "Hana";
        var isMomo = speaker === "Momo";
        leftSlot.classList.toggle("speaking", isHana);
        leftSlot.classList.toggle("dimmed", !isHana);
        rightSlot.classList.toggle("speaking", !isHana);
        rightSlot.classList.toggle("dimmed", isHana);

        if (momoBadge && oppHost) {
          if (isMomo || !cfg.oppOutfit) {
            var momoImg = document.getElementById("story-momo-img");
            if (momoImg) momoImg.src = "assets/ui/momo_" + (line.mood || "happy") + ".png";
            momoBadge.classList.remove("hidden");
            oppHost.classList.add("hidden");
          } else {
            momoBadge.classList.add("hidden");
            oppHost.classList.remove("hidden");
          }
        }
      }
    }

    function close() {
      overlay.classList.add("hidden");
      nextBtn.onclick = null;
      skipBtn.onclick = null;
      if (storyHanaActor) storyHanaActor.detach();
      if (storyOppActor) storyOppActor.detach();
      if (onDone) onDone();
    }

    nextBtn.onclick = function () {
      if (global.GameAudio) global.GameAudio.playSfx("sfx_tab", "btn");
      idx++;
      if (idx >= lines.length) {
        close();
      } else {
        renderLine();
      }
    };
    skipBtn.onclick = function () { if (global.GameAudio) global.GameAudio.playSfx("sfx_cancel", "btn"); close(); };

    renderLine();
    overlay.classList.remove("hidden");
  }

  global.StoryEngine = {
    playLevelIntro: function (lv, onDone, opts) {
      var tag = "Ải " + lv.id + " • " + (lv.isBoss ? "Đối Đầu Boss" : lv.title);
      playDialogue(tag, lv.bg, getLevelLines(lv), onDone, opts);
    },
    playChapterIntro: function (ch, onDone, opts) {
      var lines = CHAPTER_STORIES[ch.id] || [
        { speaker: "Momo", avatar: "🐱", text: "Chào mừng đến với " + ch.name + "!" }
      ];
      playDialogue("Chương " + ch.id + " • " + ch.name, ch.bg, lines, onDone, opts);
    },
    getPostBattleQuote: function (lv, won) {
      var opp = lv.opponent.name;
      if (won) {
        return opp + ": \"Gu thẩm mỹ của bạn thật sự ấn tượng! Hẹn gặp lại ở những sàn diễn lớn hơn nhé!\"";
      }
      return "Momo: \"Đừng nản Hana ơi! Ghé Cửa Hàng sắm thêm đồ hợp phong cách " + (STYLE_VI[lv.primaryStyle] || "") + " rồi thử lại nhé!\"";
    }
  };
})(window);
