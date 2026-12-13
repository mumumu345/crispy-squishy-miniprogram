const {
  SQUISHY_LIST,
  THICKNESS_MODES,
  DIY_SHELL_PRESETS,
  DIY_CORE_PRESETS,
  DIY_SPRINKLE_PRESETS,
  WORRY_QUICK_TAGS,
  BAG_LIQUID_PRESETS,
  BAG_SAND_PRESETS,
  applyDiyToSquishy
} = require('../../data/squishies');
const AudioManager = require('../../utils/audio');
const SquishyEngine = require('../../utils/squishyEngine');

Page({
  data: {
    statusBarHeight: 24,
    squishyList: SQUISHY_LIST,
    thicknessModes: THICKNESS_MODES,
    diyShellPresets: DIY_SHELL_PRESETS,
    diyCorePresets: DIY_CORE_PRESETS,
    diySprinklePresets: DIY_SPRINKLE_PRESETS,
    worryQuickTags: WORRY_QUICK_TAGS,
    bagLiquidPresets: BAG_LIQUID_PRESETS,
    bagSandPresets: BAG_SAND_PRESETS,

    currentSquishy: SQUISHY_LIST[0],
    currentThicknessId: 'normal',
    shellPercent: 100,
    comboCount: 0,
    soundEnabled: true,
    vibrateEnabled: true,
    bagEnabled: false,
    bagItemCount: 3,
    showHint: true,

    pickerVisible: false,
    diyVisible: false,
    worryVisible: false,
    bagDrawerVisible: false,

    diy: {
      shellId: 'default',
      coreId: 'default',
      sprinkleId: 'default'
    },

    activeWorry: '',
    worryInput: '',
    lastCrushedWorry: '',
    worryHistory: [],

    stats: {
      totalCracks: 0,
      totalCompleted: 0,
      todayCracks: 0
    }
  },

  onLoad() {
    this._initStatusBar();
    this._loadStats();
    this._loadWorries();
    this.audio = new AudioManager();
  },

  onReady() {
    this._initCanvas();
  },

  onShow() {
    if (this.data.bagEnabled) {
      this._startAccelerometer();
    }
  },

  onHide() {
    this._stopAccelerometer();
  },

  onUnload() {
    this._stopAccelerometer();
    if (this.engine) {
      this.engine.stop();
      this.engine = null;
    }
    if (this.audio) {
      this.audio.destroy();
      this.audio = null;
    }
  },

  _startAccelerometer() {
    if (this._accelActive || !wx.startAccelerometer) return;
    this._accelActive = true;
    this._accelHandler = (res) => {
      if (this.engine && this.data.bagEnabled) {
        this.engine.applyAccelerometer(res.x, res.y, res.z);
      }
    };
    try {
      wx.onAccelerometerChange(this._accelHandler);
      wx.startAccelerometer({ interval: 'game' });
    } catch (e) {
      this._accelActive = false;
    }
  },

  _stopAccelerometer() {
    if (!this._accelActive) return;
    this._accelActive = false;
    try {
      if (wx.offAccelerometerChange && this._accelHandler) {
        wx.offAccelerometerChange(this._accelHandler);
      }
      if (wx.stopAccelerometer) {
        wx.stopAccelerometer();
      }
    } catch (e) {}
    this._accelHandler = null;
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

  _loadWorries() {
    const saved = wx.getStorageSync('squishy_worries') || [];
    if (Array.isArray(saved)) {
      this.setData({ worryHistory: saved });
    }
  },

  _saveWorries(list) {
    wx.setStorageSync('squishy_worries', list);
  },

  _formatTimeStr() {
    const d = new Date();
    const pad = (n) => (n < 10 ? '0' + n : '' + n);
    return `${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}`;
  },

  _updateNavBarColor(isDark) {
    try {
      wx.setNavigationBarColor({
        frontColor: isDark ? '#ffffff' : '#000000',
        backgroundColor: isDark ? '#161622' : '#fff5f7'
      });
    } catch (e) {}
  },

  _getEffectiveSquishy(base, diy) {
    return applyDiyToSquishy(base || this.data.currentSquishy, diy || this.data.diy);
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
          onCrack: (style, combo) => {
            if (this.audio) this.audio.playCrack(style, combo);
            this._incrementCrackStat(1);
          },
          onShatter: (style, combo) => {
            if (this.audio) this.audio.playShatter(combo);
            this._incrementCrackStat(1);
          },
          onSquish: () => {
            if (this.audio) this.audio.playSquish();
          },
          onCombo: (count) => {
            if (count !== this.data.comboCount) {
              this.setData({ comboCount: count });
            }
          },
          onProgressChange: (percent) => {
            if (percent !== this.data.shellPercent) {
              this.setData({ shellPercent: percent });
            }
          },
          onWorryShattered: (text) => {
            const entry = {
              id: Date.now(),
              text,
              squishyName: this.data.currentSquishy.name,
              time: this._formatTimeStr()
            };
            const nextList = [entry, ...this.data.worryHistory].slice(0, 50);
            this.setData({
              activeWorry: '',
              lastCrushedWorry: text,
              worryHistory: nextList
            });
            this._saveWorries(nextList);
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
        this.engine.setSquishy(this._getEffectiveSquishy(), hp);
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

  _getTouchPosFromTouch(touch) {
    if (!touch) return null;
    if (typeof touch.x === 'number' && typeof touch.y === 'number') {
      return { x: touch.x, y: touch.y, id: touch.identifier != null ? touch.identifier : 0 };
    }
    const rect = this.canvasRect || { left: 0, top: 0 };
    return {
      x: touch.clientX - rect.left,
      y: touch.clientY - rect.top,
      id: touch.identifier != null ? touch.identifier : 0
    };
  },

  onCanvasTouchStart(e) {
    if (this.data.showHint) {
      this.setData({ showHint: false });
    }
    if (!this.engine) return;
    const list = e.changedTouches && e.changedTouches.length ? e.changedTouches : e.touches;
    if (!list) return;
    for (let i = 0; i < list.length; i++) {
      const pos = this._getTouchPosFromTouch(list[i]);
      if (pos) this.engine.handleTouchStart(pos.x, pos.y, pos.id);
    }
  },

  onCanvasTouchMove(e) {
    if (!this.engine) return;
    const list = e.changedTouches && e.changedTouches.length ? e.changedTouches : e.touches;
    if (!list) return;
    for (let i = 0; i < list.length; i++) {
      const pos = this._getTouchPosFromTouch(list[i]);
      if (pos) this.engine.handleTouchMove(pos.x, pos.y, pos.id);
    }
  },

  onCanvasTouchEnd(e) {
    if (!this.engine) return;
    const list = e && e.changedTouches;
    if (list && list.length) {
      for (let i = 0; i < list.length; i++) {
        const id = list[i].identifier != null ? list[i].identifier : 0;
        this.engine.handleTouchEnd(id);
      }
    } else {
      this.engine.handleTouchEnd();
    }
    this._saveStats();
  },

  handleRecoat() {
    if (!this.engine) return;
    if (this.audio) this.audio.playRecoat();
    this.setData({ lastCrushedWorry: '' });
    this.engine.recoat(true);
  },

  selectThickness(e) {
    const id = e.currentTarget.dataset.id;
    if (id === this.data.currentThicknessId) return;
    this.setData({ currentThicknessId: id, lastCrushedWorry: '' });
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

  toggleBag() {
    const next = !this.data.bagEnabled;
    this.setData({ bagEnabled: next, bagDrawerVisible: next });
    if (this.engine) {
      this.engine.setBagEnabled(next);
      this.setData({ bagItemCount: this.engine.bagItems.length });
    }
    if (next) {
      this._startAccelerometer();
    } else {
      this._stopAccelerometer();
    }
    if (this.audio) this.audio.vibrate('light');
  },

  openBagDrawer() {
    this.setData({ bagDrawerVisible: true, pickerVisible: false, diyVisible: false, worryVisible: false });
  },

  addBagSquishy(e) {
    const id = e.currentTarget.dataset.id;
    const target = SQUISHY_LIST.find((s) => s.id === id);
    if (!target || !this.engine) return;
    const count = this.engine.addBagSquishy(target);
    this.setData({ bagItemCount: count });
    if (this.audio) this.audio.playRecoat();
  },

  clearBagSquishies() {
    if (!this.engine) return;
    this.engine.clearBagSquishies();
    this.setData({ bagItemCount: this.engine.bagItems.length });
  },

  pourBagLiquid(e) {
    const color = e.currentTarget.dataset.color || null;
    if (!this.engine) return;
    this.engine.pourBagLiquid(color);
    if (this.audio) this.audio.playSquish();
  },

  pourBagSand(e) {
    const color = e.currentTarget.dataset.color || null;
    if (!this.engine) return;
    this.engine.pourBagSand(color);
    if (this.audio) this.audio.playCrack('ice', 2);
  },

  // 款式抽屉
  openPicker() {
    this.setData({ pickerVisible: true, diyVisible: false, worryVisible: false, bagDrawerVisible: false });
  },

  closeAllDrawers() {
    this.setData({ pickerVisible: false, diyVisible: false, worryVisible: false, bagDrawerVisible: false });
  },

  selectSquishy(e) {
    const id = e.currentTarget.dataset.id;
    const target = SQUISHY_LIST.find((s) => s.id === id);
    if (!target) return;

    const resetDiy = { shellId: 'default', coreId: 'default', sprinkleId: 'default' };
    this.setData({
      currentSquishy: target,
      diy: resetDiy,
      lastCrushedWorry: '',
      pickerVisible: false
    });
    this._updateNavBarColor(target.theme.darkMode);
    this._saveStats();

    if (this.engine) {
      if (this.audio) this.audio.playRecoat();
      this.engine.setSquishy(this._getEffectiveSquishy(target, resetDiy), this._getThicknessHp(this.data.currentThicknessId));
    }
  },

  // DIY 定制抽屉
  openDiy() {
    this.setData({ diyVisible: true, pickerVisible: false, worryVisible: false });
  },

  selectDiyShell(e) {
    const id = e.currentTarget.dataset.id;
    const nextDiy = { ...this.data.diy, shellId: id };
    this.setData({ diy: nextDiy });
    if (this.engine) {
      this.engine.updateStyle(this._getEffectiveSquishy(this.data.currentSquishy, nextDiy));
    }
  },

  selectDiyCore(e) {
    const id = e.currentTarget.dataset.id;
    const nextDiy = { ...this.data.diy, coreId: id };
    this.setData({ diy: nextDiy });
    if (this.engine) {
      this.engine.updateStyle(this._getEffectiveSquishy(this.data.currentSquishy, nextDiy));
    }
  },

  selectDiySprinkle(e) {
    const id = e.currentTarget.dataset.id;
    const nextDiy = { ...this.data.diy, sprinkleId: id };
    this.setData({ diy: nextDiy });
    if (this.engine) {
      this.engine.updateStyle(this._getEffectiveSquishy(this.data.currentSquishy, nextDiy));
    }
  },

  resetDiy() {
    const nextDiy = { shellId: 'default', coreId: 'default', sprinkleId: 'default' };
    this.setData({ diy: nextDiy });
    if (this.engine) {
      this.engine.updateStyle(this._getEffectiveSquishy(this.data.currentSquishy, nextDiy));
    }
  },

  // 烦恼便签抽屉
  openWorry() {
    this.setData({
      worryVisible: true,
      pickerVisible: false,
      diyVisible: false,
      worryInput: this.data.activeWorry
    });
  },

  onWorryInput(e) {
    this.setData({ worryInput: e.detail.value });
  },

  pickWorryTag(e) {
    const tag = e.currentTarget.dataset.tag;
    this.setData({ worryInput: tag });
  },

  confirmWorry() {
    const text = (this.data.worryInput || '').trim();
    if (!text) {
      wx.showToast({ title: '先写下一句烦恼吧', icon: 'none' });
      return;
    }
    this.setData({
      activeWorry: text,
      lastCrushedWorry: '',
      worryVisible: false,
      showHint: false
    });
    if (this.engine) {
      this.engine.setWorryText(text);
      if (this.data.shellPercent === 0) {
        if (this.audio) this.audio.playRecoat();
        this.engine.recoat(true);
      }
    }
  },

  clearActiveWorry() {
    this.setData({ activeWorry: '', worryInput: '' });
    if (this.engine) this.engine.setWorryText('');
  },

  onShareAppMessage() {
    return {
      title: `治愈系脆皮捏捏便签｜把烦恼贴在「${this.data.currentSquishy.name}」上一起捏碎~`,
      path: '/pages/index/index'
    };
  },

  onShareTimeline() {
    return {
      title: '脆皮捏捏便签：写下每日烦恼与心情，随时舒缓归档！'
    };
  }
});
