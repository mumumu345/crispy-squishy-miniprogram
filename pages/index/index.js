const { SQUISHY_LIST, THICKNESS_MODES } = require('../../data/squishies');
const AudioManager = require('../../utils/audio');
const SquishyEngine = require('../../utils/squishyEngine');

Page({
  data: {
    statusBarHeight: 24,
    squishyList: SQUISHY_LIST,
    thicknessModes: THICKNESS_MODES,
    currentSquishy: SQUISHY_LIST[0],
    currentThicknessId: 'normal',
    shellPercent: 100,
    soundEnabled: true,
    vibrateEnabled: true,
    showHint: true,
    pickerVisible: false,
    stats: {
      totalCracks: 0,
      totalCompleted: 0,
      todayCracks: 0
    }
  },

  onLoad() {
    this._initStatusBar();
    this._loadStats();
    this.audio = new AudioManager();
  },

  onReady() {
    this._initCanvas();
  },

  onUnload() {
    if (this.engine) {
      this.engine.stop();
      this.engine = null;
    }
    if (this.audio) {
      this.audio.destroy();
      this.audio = null;
    }
  },

  _initStatusBar() {
    try {
      const info = wx.getWindowInfo ? wx.getWindowInfo() : wx.getSystemInfoSync();
      this.setData({ statusBarHeight: info.statusBarHeight || 24 });
    } catch (e) {
      this.setData({ statusBarHeight: 24 });
    }
  },

  _loadStats() {
    const app = getApp();
    const today = app.getTodayStr();
    const saved = wx.getStorageSync('squishy_stats') || {};
    const stats = {
      totalCracks: saved.totalCracks || 0,
      totalCompleted: saved.totalCompleted || 0,
      todayDate: today,
      todayCracks: saved.todayDate === today ? saved.todayCracks || 0 : 0,
      favoriteId: saved.favoriteId || SQUISHY_LIST[0].id
    };

    const fav = SQUISHY_LIST.find((s) => s.id === stats.favoriteId) || SQUISHY_LIST[0];
    this.setData({
      stats,
      currentSquishy: fav
    });
    this._updateNavBarColor(fav.theme.darkMode);
  },

  _saveStats() {
    const app = getApp();
    wx.setStorageSync('squishy_stats', {
      ...this.data.stats,
      todayDate: app.getTodayStr(),
      favoriteId: this.data.currentSquishy.id
    });
  },

  _updateNavBarColor(isDark) {
    try {
      wx.setNavigationBarColor({
        frontColor: isDark ? '#ffffff' : '#000000',
        backgroundColor: isDark ? '#161622' : '#fff5f7'
      });
    } catch (e) {}
  },

  _initCanvas() {
    const query = wx.createSelectorQuery();
    query
      .select('#squishyCanvas')
      .fields({ node: true, size: true, rect: true })
      .exec((res) => {
        if (!res || !res[0] || !res[0].node) return;
        const { node: canvas, width, height, left, top } = res[0];
        const info = wx.getWindowInfo ? wx.getWindowInfo() : wx.getSystemInfoSync();
        const dpr = Math.min(info.pixelRatio || 2, 3);

        canvas.width = width * dpr;
        canvas.height = height * dpr;
        const ctx = canvas.getContext('2d');
        ctx.scale(dpr, dpr);

        this.canvasRect = { left, top };

        this.engine = new SquishyEngine(canvas, ctx, width, height, {
          onCrack: (style) => {
            if (this.audio) this.audio.playCrack(style);
            this._incrementCrackStat(1);
          },
          onShatter: () => {
            if (this.audio) this.audio.playShatter();
            this._incrementCrackStat(1);
          },
          onSquish: () => {
            if (this.audio) this.audio.playSquish();
          },
          onProgressChange: (percent) => {
            if (percent !== this.data.shellPercent) {
              this.setData({ shellPercent: percent });
            }
          },
          onAllBroken: () => {
            const nextCompleted = this.data.stats.totalCompleted + 1;
            this.setData({
              'stats.totalCompleted': nextCompleted
            });
            this._saveStats();
          }
        });

        const hp = this._getThicknessHp(this.data.currentThicknessId);
        this.engine.setSquishy(this.data.currentSquishy, hp);
        this.engine.start();
      });
  },

  _getThicknessHp(id) {
    const found = THICKNESS_MODES.find((m) => m.id === id);
    return found ? found.hp : 2;
  },

  _incrementCrackStat(delta) {
    const nextToday = this.data.stats.todayCracks + delta;
    const nextTotal = this.data.stats.totalCracks + delta;
    this.setData({
      'stats.todayCracks': nextToday,
      'stats.totalCracks': nextTotal
    });
    if (nextToday % 3 === 0) {
      this._saveStats();
    }
  },

  _getTouchPos(e) {
    const touch = (e.touches && e.touches[0]) || (e.changedTouches && e.changedTouches[0]);
    if (!touch) return null;
    if (typeof touch.x === 'number' && typeof touch.y === 'number') {
      return { x: touch.x, y: touch.y };
    }
    const rect = this.canvasRect || { left: 0, top: 0 };
    return {
      x: touch.clientX - rect.left,
      y: touch.clientY - rect.top
    };
  },

  onCanvasTouchStart(e) {
    if (this.data.showHint) {
      this.setData({ showHint: false });
    }
    if (!this.engine) return;
    const pos = this._getTouchPos(e);
    if (pos) this.engine.handleTouchStart(pos.x, pos.y);
  },

  onCanvasTouchMove(e) {
    if (!this.engine) return;
    const pos = this._getTouchPos(e);
    if (pos) this.engine.handleTouchMove(pos.x, pos.y);
  },

  onCanvasTouchEnd() {
    if (!this.engine) return;
    this.engine.handleTouchEnd();
    this._saveStats();
  },

  handleRecoat() {
    if (!this.engine) return;
    if (this.audio) this.audio.playRecoat();
    this.engine.recoat(true);
  },

  selectThickness(e) {
    const id = e.currentTarget.dataset.id;
    if (id === this.data.currentThicknessId) return;
    this.setData({ currentThicknessId: id });
    if (this.engine) {
      if (this.audio) this.audio.playRecoat();
      this.engine.setThickness(this._getThicknessHp(id));
    }
  },

  toggleSound() {
    const next = !this.data.soundEnabled;
    this.setData({ soundEnabled: next });
    if (this.audio) this.audio.setSoundEnabled(next);
  },

  toggleVibrate() {
    const next = !this.data.vibrateEnabled;
    this.setData({ vibrateEnabled: next });
    if (this.audio) {
      this.audio.setVibrateEnabled(next);
      if (next) this.audio.vibrate('light');
    }
  },

  openPicker() {
    this.setData({ pickerVisible: true });
  },

  closePicker() {
    this.setData({ pickerVisible: false });
  },

  selectSquishy(e) {
    const id = e.currentTarget.dataset.id;
    const target = SQUISHY_LIST.find((s) => s.id === id);
    if (!target) return;

    this.setData({
      currentSquishy: target,
      pickerVisible: false
    });
    this._updateNavBarColor(target.theme.darkMode);
    this._saveStats();

    if (this.engine) {
      if (this.audio) this.audio.playRecoat();
      this.engine.setSquishy(target, this._getThicknessHp(this.data.currentThicknessId));
    }
  },

  onShareAppMessage() {
    return {
      title: `超解压！一起来捏「${this.data.currentSquishy.name}」咔嚓咔嚓~`,
      path: '/pages/index/index'
    };
  },

  onShareTimeline() {
    return {
      title: '脆皮捏捏模拟器：随时随地咔嚓解压！'
    };
  }
});
