/* LayaAir 2D Character Skeleton Renderer (extracted from Queen's Diary skin.sk) */
(function (global) {
  "use strict";

  var INIT_SLOTS = [
    "tf1_n", "zr1_n", "sz1_r", "sb2_r",
    "sz1_l", "sb2_l",
    "st1_n", "sb1_l", "sb1_r", "xt1_r",
    "xt2_r", "xt1_l", "jz1_r", "xt2_l", "tf11_n", "jz1_l"
  ];

  // Exact BoneSlot.draw override from Queen's Diary bundle.js for _diyTexture UV support
  function diyDraw(graphics, boneMatrixArray, noUseSave, alpha) {
    if (noUseSave === void 0) noUseSave = false;
    if (alpha === void 0) alpha = 1;
    if ((this._diyTexture == null && this.currTexture == null) || this.currDisplayData == null) {
      if (!(this.currDisplayData && this.currDisplayData.type == 3)) {
        return;
      }
    }
    var tTexture = this.currTexture;
    if (this._diyTexture) tTexture = this._diyTexture;
    var tSkinSprite;
    switch (this.currDisplayData.type) {
      case 0:
        if (graphics) {
          var tCurrentMatrix = this.getDisplayMatrix();
          if (this._parentMatrix && tCurrentMatrix) {
            var tRotateKey = false;
            Laya.Matrix.mul(tCurrentMatrix, this._parentMatrix, Laya.Matrix.TEMP);
            var tResultMatrix;
            if (noUseSave) {
              if (this._resultMatrix == null) this._resultMatrix = new Laya.Matrix();
              tResultMatrix = this._resultMatrix;
            } else {
              tResultMatrix = Laya.BoneSlot._tempResultMatrix;
            }
            if (this._diyTexture && this.currDisplayData.uvs) {
              var tTestMatrix = Laya.BoneSlot._tempMatrix;
              tTestMatrix.identity();
              if (this.currDisplayData.uvs[1] > this.currDisplayData.uvs[5]) {
                tTestMatrix.d = -1;
              }
              if (this.currDisplayData.uvs[0] > this.currDisplayData.uvs[4] &&
                  this.currDisplayData.uvs[1] > this.currDisplayData.uvs[5]) {
                tRotateKey = true;
                tTestMatrix.rotate(-Math.PI / 2);
              }
              Laya.Matrix.mul(tTestMatrix, Laya.Matrix.TEMP, tResultMatrix);
            } else {
              Laya.Matrix.TEMP.copyTo(tResultMatrix);
            }
            if (!noUseSave) {
              tResultMatrix = this.getSaveMatrix(tResultMatrix);
            }
            tResultMatrix._checkTransform();
            var width = this.currDisplayData.width;
            var height = this.currDisplayData.height;
            if (this._diyTexture) {
              width = this._diyTexture.width;
              height = this._diyTexture.height;
            }
            if (tRotateKey) {
              graphics.drawTexture(tTexture, -height / 2, -width / 2, height, width, tResultMatrix, alpha);
            } else {
              graphics.drawTexture(tTexture, -width / 2, -height / 2, width, height, tResultMatrix, alpha);
            }
          }
        }
        break;
      case 1:
        tSkinSprite = noUseSave ? (this._skinSprite || (this._skinSprite = Laya.BoneSlot.createSkinMesh())) : Laya.BoneSlot.createSkinMesh();
        if (tSkinSprite == null) return;
        if (this.currDisplayData.bones == null) {
          var tVertices = this.deformData ? this.deformData : this.currDisplayData.weights;
          var tUVs;
          if (this._diyTexture) {
            if (!this._curDiyUV) this._curDiyUV = [];
            if (this._curDiyUV.length == 0) {
              this._curDiyUV = Laya.UVTools.getRelativeUV(this.currTexture.uv, this.currDisplayData.uvs, this._curDiyUV);
              this._curDiyUV = Laya.UVTools.getAbsoluteUV(this._diyTexture.uv, this._curDiyUV, this._curDiyUV);
            }
            tUVs = this._curDiyUV;
          } else {
            tUVs = this.currDisplayData.uvs;
          }
          this._mVerticleArr = tVertices;
          if (this.deformData && !noUseSave) {
            this._mVerticleArr = this.getSaveVerticle(this._mVerticleArr);
          }
          tSkinSprite.init2(tTexture, this.currDisplayData.triangles, this._mVerticleArr, tUVs);
          var tCurrentMatrix2 = this.getDisplayMatrix();
          if (this._parentMatrix && tCurrentMatrix2) {
            Laya.Matrix.mul(tCurrentMatrix2, this._parentMatrix, Laya.Matrix.TEMP);
            var tResultMatrix2 = noUseSave ? (this._resultMatrix || (this._resultMatrix = new Laya.Matrix())) : Laya.BoneSlot._tempResultMatrix;
            Laya.Matrix.TEMP.copyTo(tResultMatrix2);
            if (!noUseSave) tResultMatrix2 = this.getSaveMatrix(tResultMatrix2);
            tSkinSprite.transform = tResultMatrix2;
          }
        } else {
          this.skinMesh(boneMatrixArray, tSkinSprite);
        }
        graphics.drawSkin(tSkinSprite, alpha);
        break;
      case 2:
        tSkinSprite = noUseSave ? (this._skinSprite || (this._skinSprite = Laya.BoneSlot.createSkinMesh())) : Laya.BoneSlot.createSkinMesh();
        if (tSkinSprite == null) return;
        this.skinMesh(boneMatrixArray, tSkinSprite);
        graphics.drawSkin(tSkinSprite, alpha);
        break;
    }
  }

  var StageManager = {
    initialized: false,
    templet: null,
    templetPromise: null,
    rootNode: null,
    stageWidth: 480,
    stageHeight: 640,

    ensureInit: function () {
      if (this.initialized) return;
      this.initialized = true;
      var w = Math.min(window.innerWidth || 360, 480);
      var h = window.innerHeight || 640;
      this.stageWidth = w;
      this.stageHeight = h;

      // Enable transparent WebGL canvas so themed backgrounds show behind the character
      Laya.Config.isAlpha = true;
      Laya.init(w, h, Laya.WebGL);
      Laya.stage.bgColor = null;
      Laya.stage.scaleMode = Laya.Stage.SCALE_NOSCALE;
      Laya.stage.screenMode = Laya.Stage.SCREEN_NONE;
      Laya.stage.alignH = Laya.Stage.ALIGN_LEFT;
      Laya.stage.alignV = Laya.Stage.ALIGN_TOP;

      // Move Laya's canvas so we can reparent it cleanly into active stage containers
      var canvas = Laya.Render.canvas;
      if (canvas) {
        canvas.style.pointerEvents = "none";
        canvas.style.background = "transparent";
      }
      this.rootNode = new Laya.Sprite();
      Laya.stage.addChild(this.rootNode);
    },

    loadTemplet: function () {
      this.ensureInit();
      if (this.templet) return Promise.resolve(this.templet);
      if (this.templetPromise) return this.templetPromise;

      var self = this;
      this.templetPromise = new Promise(function (resolve, reject) {
        var tmp = new Laya.Templet();
        tmp.on(Laya.Event.COMPLETE, null, function () {
          self.templet = tmp;
          resolve(tmp);
        });
        tmp.on(Laya.Event.ERROR, null, function (err) {
          reject(err || new Error("Failed to load skin.sk"));
        });
        tmp.loadAni("assets/bone/skin.sk");
      });
      return this.templetPromise;
    },

    mountCanvasTo: function (hostEl) {
      this.ensureInit();
      var canvas = Laya.Render.canvas;
      if (!canvas || !hostEl) return;
      var rect = hostEl.getBoundingClientRect();
      var w = Math.max(160, Math.round(rect.width || 360));
      var h = Math.max(180, Math.round(rect.height || 360));
      if (Laya.stage.width !== w || Laya.stage.height !== h) {
        Laya.stage.size(w, h);
      }
      canvas.style.width = "100%";
      canvas.style.height = "100%";
      canvas.style.position = "absolute";
      canvas.style.left = "0";
      canvas.style.top = "0";
      if (canvas.parentNode !== hostEl) {
        hostEl.appendChild(canvas);
      }
    }
  };

  function CharacterActor() {
    this.sk = null;
    this.dressMap = {};
    this.hideSlotRef = {};
    this.showSlotRef = {};
    this._applyToken = 0;
  }

  CharacterActor.prototype.build = function () {
    var self = this;
    return StageManager.loadTemplet().then(function (tmp) {
      if (self.sk) return self;
      var sk = tmp.buildArmature(1);
      var slots = sk._boneSlotArray || [];
      for (var i = 0; i < slots.length; i++) {
        slots[i].draw = diyDraw;
      }
      sk.play(0, true);
      for (var j = 0; j < slots.length; j++) {
        if (INIT_SLOTS.indexOf(slots[j].name) === -1) {
          self._hideSlotRaw(sk, slots[j].name);
        }
      }
      self.sk = sk;
      return self;
    });
  };

  CharacterActor.prototype.attachToStage = function (x, y, scale) {
    if (!this.sk) return;
    StageManager.rootNode.addChild(this.sk);
    this.sk.scale(scale, scale, true);
    this.sk.pos(x, y);
  };

  CharacterActor.prototype.detach = function () {
    if (this.sk && this.sk.parent) {
      this.sk.parent.removeChild(this.sk);
    }
  };

  CharacterActor.prototype._hideSlotRaw = function (sk, slotName) {
    var slot = sk.getSlotByName(slotName);
    if (!slot) return;
    if (INIT_SLOTS.indexOf(slotName) !== -1 && slot._diyTexture != null) {
      slot._diyTexture = null;
      if (slot.currDisplayData != null && slot.currTexture) {
        slot.currDisplayData.width = slot.currTexture.sourceWidth;
        slot.currDisplayData.height = slot.currTexture.sourceHeight;
      }
    } else {
      slot.hide_currDisplayData = slot.currDisplayData || slot.hide_currDisplayData;
      slot.currDisplayData = null;
    }
  };

  CharacterActor.prototype._showSlotRaw = function (sk, slotName) {
    var slot = sk.getSlotByName(slotName);
    if (!slot) return;
    slot.currDisplayData = slot.currDisplayData || slot.hide_currDisplayData;
  };

  CharacterActor.prototype._setSlotTexture = function (sk, slotName, texPath) {
    var t = Laya.loader.getRes(texPath);
    var slot = sk.getSlotByName(slotName);
    if (!slot || !t) return;
    slot._diyTexture = t;
    if (slot._curDiyUV) slot._curDiyUV.length = 0;
    slot.currDisplayData = slot.currDisplayData || slot.hide_currDisplayData;
    if (!slot.currDisplayData) return;
    slot.currDisplayData.width = t.width;
    slot.currDisplayData.height = t.height;
    if (slot.currDisplayData.uvs != null && INIT_SLOTS.indexOf(slotName) === -1) {
      var uvs = slot._curDiyUV = new Array(slot.currDisplayData.uvs.length);
      var minX = 1, maxX = 0, minY = 1, maxY = 0;
      for (var i = 0; i < slot.currDisplayData.uvs.length; i += 2) {
        var x = slot.currDisplayData.uvs[i];
        var y = slot.currDisplayData.uvs[i + 1];
        if (x < minX) minX = x;
        if (x > maxX) maxX = x;
        if (y < minY) minY = y;
        if (y > maxY) maxY = y;
      }
      var scaleX = 1 / (maxX - minX || 1);
      var scaleY = 1 / (maxY - minY || 1);
      for (var j = 0; j < slot.currDisplayData.uvs.length; j += 2) {
        var ux = (slot.currDisplayData.uvs[j] - minX) * scaleX;
        var uy = (slot.currDisplayData.uvs[j + 1] - minY) * scaleY;
        slot.currDisplayData.uvs[j] = uvs[j] = ux;
        slot.currDisplayData.uvs[j + 1] = uvs[j + 1] = uy;
      }
    }
  };

  CharacterActor.prototype.applyOutfit = function (outfitMap, itemsById) {
    var self = this;
    var token = ++this._applyToken;
    if (!this.sk) return Promise.resolve();

    var urls = [];
    var itemsToWear = [];
    var cats = Object.keys(outfitMap || {});
    for (var i = 0; i < cats.length; i++) {
      var itemId = outfitMap[cats[i]];
      var item = itemId ? itemsById[itemId] : null;
      if (item && item.slots) {
        itemsToWear.push(item);
        for (var j = 0; j < item.slots.length; j++) {
          var f = item.slots[j].file;
          if (urls.indexOf(f) === -1) urls.push(f);
        }
      }
    }

    var loadPromise;
    if (urls.length === 0) {
      loadPromise = Promise.resolve();
    } else {
      loadPromise = new Promise(function (resolve) {
        Laya.loader.load(urls, Laya.Handler.create(null, function () {
          resolve();
        }), null, Laya.Loader.IMAGE, 0, true);
      });
    }

    return loadPromise.then(function () {
      if (token !== self._applyToken || !self.sk) return;
      var sk = self.sk;
      var slots = sk._boneSlotArray || [];

      // Reset all non-init slots & clear diyTexture on init slots
      for (var i = 0; i < slots.length; i++) {
        self._hideSlotRaw(sk, slots[i].name);
      }
      for (var k = 0; k < INIT_SLOTS.length; k++) {
        self._showSlotRaw(sk, INIT_SLOTS[k]);
      }

      // Apply all equipped items
      var hiddenMap = {};
      for (var a = 0; a < itemsToWear.length; a++) {
        var it = itemsToWear[a];
        for (var b = 0; b < it.slots.length; b++) {
          var s = it.slots[b];
          self._showSlotRaw(sk, s.slot);
          self._setSlotTexture(sk, s.slot, s.file);
        }
        if (it.hideSlots) {
          for (var h = 0; h < it.hideSlots.length; h++) {
            hiddenMap[it.hideSlots[h]] = true;
          }
        }
      }

      // Apply hideSlots last (e.g., bangs/long hair hiding ear or back hair)
      var hKeys = Object.keys(hiddenMap);
      for (var m = 0; m < hKeys.length; m++) {
        self._hideSlotRaw(sk, hKeys[m]);
      }

      if (sk._templet && sk.player) {
        sk.play(0, true, false, 0, 0);
      }
    });
  };

  global.LayaCharacter = {
    StageManager: StageManager,
    CharacterActor: CharacterActor
  };
})(window);
