/**
 * 微信小程序零延迟 WebAudio 音效引擎（自动降级 InnerAudioContext 池）+ 分级触觉震动
 * 预解码音频到内存 AudioBuffer，实现 <5ms 即时触发、无延迟、多音轨叠加
 */
class AudioManager {
  constructor() {
    this.soundEnabled = true;
    this.vibrateEnabled = true;
    this.lastSquishTime = 0;
    this.lastCrackTime = 0;

    this.webCtx = null;
    this.buffers = {};
    this.volumes = {
      crack1: 0.9,
      crack2: 0.92,
      crack3: 0.88,
      shatter: 0.96,
      squish: 0.58,
      recoat: 0.8
    };

    this.pools = {};
    this.poolIndices = {};

    this._initWebAudio();
  }

  _initWebAudio() {
    const files = {
      crack1: 'assets/audio/crack_1.wav',
      crack2: 'assets/audio/crack_2.wav',
      crack3: 'assets/audio/crack_3.wav',
      shatter: 'assets/audio/shatter.wav',
      squish: 'assets/audio/squish.wav',
      recoat: 'assets/audio/recoat.wav'
    };

    if (typeof wx !== 'undefined' && wx.createWebAudioContext && wx.getFileSystemManager) {
      try {
        this.webCtx = wx.createWebAudioContext();
        const fs = wx.getFileSystemManager();
        Object.keys(files).forEach((key) => {
          fs.readFile({
            filePath: files[key],
            success: (res) => {
              if (!this.webCtx) return;
              this.webCtx.decodeAudioData(
                res.data,
                (audioBuffer) => {
                  this.buffers[key] = audioBuffer;
                },
                () => {}
              );
            },
            fail: () => {}
          });
        });
      } catch (e) {
        this.webCtx = null;
      }
    }

    // 兜底：若 WebAudio 尚未解码完或旧版基础库不支持，使用 InnerAudioContext 池
    Object.keys(files).forEach((key) => {
      this._initPool(key, '/' + files[key], 3, this.volumes[key]);
    });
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

  _playKey(key, playbackRate = 1) {
    if (!this.soundEnabled) return;
    const rate = Math.max(0.8, Math.min(1.28, playbackRate));

    // 优先走 WebAudio 内存零延迟播放
    if (this.webCtx && this.buffers[key]) {
      try {
        if (this.webCtx.state === 'suspended' && this.webCtx.resume) {
          this.webCtx.resume();
        }
        const source = this.webCtx.createBufferSource();
        source.buffer = this.buffers[key];
        source.playbackRate.value = rate;
        const gain = this.webCtx.createGain();
        gain.gain.value = this.volumes[key] || 0.9;
        source.connect(gain);
        gain.connect(this.webCtx.destination);
        source.start(0);
        return;
      } catch (e) {
        // 异常时降级到 InnerAudioContext
      }
    }

    const pool = this.pools[key];
    if (!pool || pool.length === 0) return;
    const idx = this.poolIndices[key];
    this.poolIndices[key] = (idx + 1) % pool.length;
    const ctx = pool[idx];
    try {
      ctx.play();
    } catch (e) {}
  }

  playCrack(style = 'crisp', combo = 1) {
    const now = Date.now();
    if (now - this.lastCrackTime < 40) return;
    this.lastCrackTime = now;

    // 轻微随机音高变化，模拟真实每块蜡壳厚度差异
    const jitter = (Math.random() - 0.5) * 0.08;
    const rate = Math.min(1.25, 1 + Math.max(0, combo - 1) * 0.028 + jitter);

    if (style === 'ice') {
      const pick = Math.random() < 0.65 ? 'crack3' : 'crack1';
      this._playKey(pick, rate);
    } else {
      const r = Math.random();
      const pick = r < 0.45 ? 'crack1' : r < 0.85 ? 'crack2' : 'crack3';
      this._playKey(pick, rate);
    }
    this.vibrate(combo >= 5 ? 'heavy' : 'medium');
  }

  playShatter(combo = 1) {
    const rate = Math.min(1.22, 1 + Math.max(0, combo - 1) * 0.025);
    this._playKey('shatter', rate);
    this.vibrate('heavy');
  }

  playSquish() {
    const now = Date.now();
    if (now - this.lastSquishTime < 140) return;
    this.lastSquishTime = now;

    this._playKey('squish', 0.96 + Math.random() * 0.08);
    this.vibrate('light');
  }

  playRecoat() {
    this._playKey('recoat', 1);
    this.vibrate('light');
  }

  vibrate(type = 'light') {
    if (!this.vibrateEnabled) return;
    try {
      wx.vibrateShort({ type });
    } catch (e) {}
  }

  setSoundEnabled(val) {
    this.soundEnabled = !!val;
  }

  setVibrateEnabled(val) {
    this.vibrateEnabled = !!val;
  }

  destroy() {
    if (this.webCtx && this.webCtx.close) {
      try { this.webCtx.close(); } catch (e) {}
    }
    this.webCtx = null;
    this.buffers = {};
    Object.keys(this.pools).forEach((key) => {
      this.pools[key].forEach((ctx) => {
        try { ctx.destroy(); } catch (e) {}
      });
    });
    this.pools = {};
  }
}

module.exports = AudioManager;
