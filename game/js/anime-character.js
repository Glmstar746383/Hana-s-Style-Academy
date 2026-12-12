/* Lightweight HTML5 Canvas Layered Character Renderer (Fashion Princess 2D) */
(function (global) {
  "use strict";

  var imgCache = {};
  var imgLoading = {};
  var modestBodyCanvas = null;
  var modestBodySrc = "";

  function drawTinyBow(ctx, cx, cy) {
    ctx.save();
    ctx.fillStyle = "#f47ca2";
    ctx.strokeStyle = "#d95b84";
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(cx, cy);
    ctx.quadraticCurveTo(cx - 8, cy - 6, cx - 7, cy + 2);
    ctx.quadraticCurveTo(cx - 5, cy + 6, cx, cy);
    ctx.moveTo(cx, cy);
    ctx.quadraticCurveTo(cx + 8, cy - 6, cx + 7, cy + 2);
    ctx.quadraticCurveTo(cx + 5, cy + 6, cx, cy);
    ctx.fill();
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(cx, cy, 2.3, 0, Math.PI * 2);
    ctx.fillStyle = "#ffb8cf";
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }

  function getModestBodyCanvas(bodyImg) {
    if (!bodyImg) return null;
    var srcKey = bodyImg.src || "default";
    if (modestBodyCanvas && modestBodySrc === srcKey) {
      return modestBodyCanvas;
    }

    var w = bodyImg.naturalWidth || bodyImg.width || 344;
    var h = bodyImg.naturalHeight || bodyImg.height || 934;
    var off = document.createElement("canvas");
    off.width = w;
    off.height = h;
    var ctx = off.getContext("2d");
    if (!ctx) return bodyImg;

    ctx.drawImage(bodyImg, 0, 0, w, h);
    ctx.save();
    ctx.globalCompositeOperation = "source-atop";

    // Upper base bandeau (strapless sweetheart cut inside chest torso x: 82..206, y: 206..268)
    var topGrad = ctx.createLinearGradient(0, 202, 0, 272);
    topGrad.addColorStop(0, "#fffafc");
    topGrad.addColorStop(1, "#ffeef5");
    ctx.fillStyle = topGrad;
    ctx.strokeStyle = "#f09bb6";
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.moveTo(84, 214);
    ctx.quadraticCurveTo(112, 202, 142, 218);
    ctx.quadraticCurveTo(174, 202, 202, 214);
    ctx.lineTo(194, 266);
    ctx.quadraticCurveTo(142, 272, 92, 266);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    drawTinyBow(ctx, 142, 224);

    // Lower base modesty shorts (boyshort cut covering hips/pelvis x: 50..222, y: 352..454)
    var botGrad = ctx.createLinearGradient(0, 352, 0, 454);
    botGrad.addColorStop(0, "#fffafc");
    botGrad.addColorStop(1, "#ffeef5");
    ctx.fillStyle = botGrad;
    ctx.strokeStyle = "#f09bb6";
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.moveTo(54, 354);
    ctx.quadraticCurveTo(136, 366, 218, 354);
    ctx.lineTo(222, 415);
    ctx.lineTo(218, 452);
    ctx.quadraticCurveTo(136, 444, 54, 452);
    ctx.lineTo(50, 415);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    drawTinyBow(ctx, 136, 366);

    ctx.restore();
    modestBodyCanvas = off;
    modestBodySrc = srcKey;
    return modestBodyCanvas;
  }

  function loadImage(src) {
    if (!src) return Promise.resolve(null);
    if (imgCache[src]) return Promise.resolve(imgCache[src]);
    if (imgLoading[src]) return imgLoading[src];
    imgLoading[src] = new Promise(function (resolve) {
      var im = new Image();
      im.onload = function () {
        imgCache[src] = im;
        delete imgLoading[src];
        resolve(im);
      };
      im.onerror = function () {
        delete imgLoading[src];
        resolve(null);
      };
      im.src = src;
    });
    return imgLoading[src];
  }

  function AnimeActor(hostEl) {
    this.hostEl = hostEl || null;
    this.canvas = null;
    this.ctx = null;
    this._renderToken = 0;
  }

  AnimeActor.prototype.attach = function (hostEl) {
    this.hostEl = hostEl;
    if (!hostEl) return;
    if (!this.canvas) {
      this.canvas = document.createElement("canvas");
      this.canvas.width = 750;
      this.canvas.height = 1334;
      this.canvas.style.width = "100%";
      this.canvas.style.height = "100%";
      this.canvas.style.objectFit = "contain";
      this.canvas.style.display = "block";
      this.canvas.style.pointerEvents = "none";
      this.ctx = this.canvas.getContext("2d");
    }
    if (this.canvas.parentNode !== hostEl) {
      hostEl.innerHTML = "";
      hostEl.appendChild(this.canvas);
    }
  };

  AnimeActor.prototype.detach = function () {
    if (this.canvas && this.canvas.parentNode) {
      this.canvas.parentNode.removeChild(this.canvas);
    }
  };

  AnimeActor.prototype.render = function (catalog, outfitMap, alignXFactor) {
    var self = this;
    var token = ++this._renderToken;
    if (!this.canvas || !catalog || !catalog.model) return Promise.resolve();

    var cw = catalog.canvasWidth || 750;
    var ch = catalog.canvasHeight || 1334;
    if (this.canvas.width !== cw || this.canvas.height !== ch) {
      this.canvas.width = cw;
      this.canvas.height = ch;
    }

    var itemsById = catalog._itemsById;
    if (!itemsById) {
      itemsById = {};
      for (var i = 0; i < catalog.items.length; i++) {
        itemsById[catalog.items[i].id] = catalog.items[i];
      }
      catalog._itemsById = itemsById;
    }

    var layers = [];
    var cats = Object.keys(outfitMap || {});
    for (var c = 0; c < cats.length; c++) {
      var iid = outfitMap[cats[c]];
      var it = iid ? itemsById[iid] : null;
      if (it && it.file) {
        layers.push(it);
      }
    }
    layers.sort(function (a, b) {
      return (a.zIndex || 0) - (b.zIndex || 0);
    });

    var promises = [loadImage(catalog.model.file)];
    for (var k = 0; k < layers.length; k++) {
      promises.push(loadImage(layers[k].file));
    }

    return Promise.all(promises).then(function (imgs) {
      if (token !== self._renderToken || !self.ctx) return;
      var ctx = self.ctx;
      ctx.clearRect(0, 0, cw, ch);

      var shiftX = (typeof alignXFactor === "number") ? (alignXFactor * cw - cw * 0.5) : 0;

      // Draw wings behind body (zIndex < 10)
      for (var w = 0; w < layers.length; w++) {
        if ((layers[w].zIndex || 0) < 10 && imgs[w + 1]) {
          var wi = layers[w];
          ctx.drawImage(imgs[w + 1], Math.round(wi.posX - wi.w / 2 + shiftX), Math.round(wi.posY - wi.h / 2), wi.w, wi.h);
        }
      }

      // Draw base anime body model with built-in pastel modesty underwear layer
      var bodyImg = imgs[0];
      if (bodyImg) {
        var modestBody = getModestBodyCanvas(bodyImg) || bodyImg;
        var m = catalog.model;
        ctx.drawImage(modestBody, Math.round(m.posX - m.w / 2 + shiftX), Math.round(m.posY - m.h / 2), m.w, m.h);
      }

      // Draw equipped garments, makeup, hair, shoes, accessories
      for (var j = 0; j < layers.length; j++) {
        if ((layers[j].zIndex || 0) >= 10 && imgs[j + 1]) {
          var item = layers[j];
          ctx.drawImage(imgs[j + 1], Math.round(item.posX - item.w / 2 + shiftX), Math.round(item.posY - item.h / 2), item.w, item.h);
        }
      }
    });
  };

  global.AnimeCharacter = {
    AnimeActor: AnimeActor
  };
})(window);
