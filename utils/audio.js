/**
 * 微信小程序多实例音频池 + 分级触觉震动引擎
 * 避免快速连续揉捏时音效互相打断，确保 ASMR 听感清脆连贯
 */
class AudioManager {
  constructor() {
    this.soundEnabled = true;
    this.vibrateEnabled = true;
    this.pools = {};
    this.poolIndices = {};
    this.lastSquishTime = 0;
    this.lastCrackTime = 0;

    this._initPool('crack1', '/assets/audio/crack_1.wav', 3, 0.85);
    this._initPool('crack2', '/assets/audio/crack_2.wav', 3, 0.9);
    this._initPool('crack3', '/assets/audio/crack_3.wav', 3, 0.85);
    this._initPool('shatter', '/assets/audio/shatter.wav', 2, 0.95);
    this._initPool('squish', '/assets/audio/squish.wav', 2, 0.55);
    this._initPool('recoat', '/assets/audio/recoat.wav', 1, 0.8);
  }

  _initPool(key, src, count, volume) {
    this.pools[key] = [];
    this.poolIndices[key] = 0;
    for (let i = 0; i < count; i++) {
      const ctx = wx.createInnerAudioContext();
      ctx.src = src;
      ctx.volume = volume;
      ctx.obeyMuteSwitch = false;
      this.pools[key].push(ctx);
    }
  }

  _playFromPool(key, playbackRate = 1) {
    if (!this.soundEnabled) return;
    const pool = this.pools[key];
    if (!pool || pool.length === 0) return;

    const idx = this.poolIndices[key];
    this.poolIndices[key] = (idx + 1) % pool.length;
    const ctx = pool[idx];

    try {
      ctx.stop();
      ctx.seek(0);
      if (typeof ctx.playbackRate === 'number') {
        ctx.playbackRate = Math.max(0.75, Math.min(1.4, playbackRate));
      }
      ctx.play();
    } catch (e) {
      // 忽略偶发播放状态异常
    }
  }

  playCrack(style = 'crisp', combo = 1) {
    const now = Date.now();
    if (now - this.lastCrackTime < 45) return;
    this.lastCrackTime = now;

    const rate = Math.min(1.32, 1 + Math.max(0, combo - 1) * 0.035);
    if (style === 'ice') {
      const pick = Math.random() < 0.65 ? 'crack3' : 'crack1';
      this._playFromPool(pick, rate);
    } else {
      const r = Math.random();
      const pick = r < 0.45 ? 'crack1' : r < 0.85 ? 'crack2' : 'crack3';
      this._playFromPool(pick, rate);
    }
    this.vibrate(combo >= 5 ? 'heavy' : 'medium');
  }

  playShatter(combo = 1) {
    const rate = Math.min(1.28, 1 + Math.max(0, combo - 1) * 0.03);
    this._playFromPool('shatter', rate);
    this.vibrate('heavy');
  }

  playSquish() {
    const now = Date.now();
    if (now - this.lastSquishTime < 140) return;
    this.lastSquishTime = now;

    this._playFromPool('squish');
    this.vibrate('light');
  }

  playRecoat() {
    this._playFromPool('recoat');
    this.vibrate('light');
  }

  vibrate(type = 'light') {
    if (!this.vibrateEnabled) return;
    try {
      wx.vibrateShort({ type });
    } catch (e) {
      // 某些模拟器不支持 vibrateShort，静默忽略
    }
  }

  setSoundEnabled(val) {
    this.soundEnabled = !!val;
  }

  setVibrateEnabled(val) {
    this.vibrateEnabled = !!val;
  }

  destroy() {
    Object.keys(this.pools).forEach((key) => {
      this.pools[key].forEach((ctx) => {
        try {
          ctx.destroy();
        } catch (e) {}
      });
    });
    this.pools = {};
  }
}

module.exports = AudioManager;
