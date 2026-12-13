/**
 * 脆皮捏捏 Canvas 2D 物理形变 + 脆壳裂纹 + 碎屑粒子引擎
 * 纯标准 Canvas 2D API，适配微信小程序真机与开发者工具
 */

const POP_WORDS = ['咔嚓!', '脆!', '酥脆!', '咔!', '好爽!', '解压!'];

class SquishyEngine {
  constructor(canvas, ctx, width, height, options = {}) {
    this.canvas = canvas;
    this.ctx = ctx;
    this.width = width;
    this.height = height;
    this.cx = width / 2;
    this.cy = height / 2;
    this.baseRadius = Math.min(width, height) * 0.34;

    this.onCrack = options.onCrack || (() => {});
    this.onShatter = options.onShatter || (() => {});
    this.onSquish = options.onSquish || (() => {});
    this.onProgressChange = options.onProgressChange || (() => {});
    this.onAllBroken = options.onAllBroken || (() => {});
    this.onCombo = options.onCombo || (() => {});
    this.onWorryShattered = options.onWorryShattered || (() => {});

    this.squishy = null;
    this.thicknessHp = 2;
    this.worryText = '';
    this.bagEnabled = false;

    this.points = [];
    this.tiles = [];
    this.shards = [];
    this.bagShards = [];
    this.bagItems = [];
    this.bagLiquid = null;
    this.bagSand = [];
    this.ripples = [];
    this.popTexts = [];
    this.sprinkles = [];

    // 连击 Combo 与屏幕微震动状态
    this.comboCount = 0;
    this.lastComboTime = 0;
    this.shakePower = 0;

    // 套袋模式：重力感应 + 袋身晃动/鼓包/动态褶皱状态
    this.bagGravity = { x: 0, y: 1 };
    this.lastAccel = null;
    this.lastShakeSoundTime = 0;
    this.bagSwayX = 0;
    this.bagSwayY = 0;
    this.bagSwayVx = 0;
    this.bagSwayVy = 0;
    this.bagTilt = 0;
    this.bagCrinkle = 0.25;
    this.bagWaveAmp = 5;
    this.bagBulge = { left: 0, right: 0, bottom: 0 };

    // 支持多指触控的指针表（key 为 touch.identifier / pointerId）
    this.pointers = new Map();

    // 整体果冻弹性缩放状态
    this.scaleX = 1;
    this.scaleY = 1;
    this.scaleVx = 0;
    this.scaleVy = 0;

    // 重新裹脆皮动画状态
    this.recoatProgress = 1; // 1 = 完成
    this.shineProgress = -1; // -1 = 未播放高光扫过
    this.allBrokenTriggered = false;

    this.rafId = null;
    this.lastTime = Date.now();
    this.elapsed = 0;
  }

  setSquishy(squishy, thicknessHp = 2) {
    this.squishy = squishy;
    this.thicknessHp = thicknessHp;
    this.allBrokenTriggered = false;
    this.shards = [];
    this.bagShards = [];
    this.popTexts = [];
    this.ripples = [];
    this.scaleX = 1;
    this.scaleY = 1;
    this.scaleVx = 0;
    this.scaleVy = 0;
    this._buildShapePoints(squishy.shape);
    this._buildShellTiles(squishy.shape, thicknessHp);
    this._buildSprinkles(squishy);
    this.recoatProgress = 1;
    this.shineProgress = 0;
    this._emitProgress();
  }

  setThickness(thicknessHp) {
    this.thicknessHp = thicknessHp;
    if (this.squishy) {
      this.recoat(false);
    }
  }

  setWorryText(text) {
    this.worryText = (text || '').trim();
  }

  setBagEnabled(enabled) {
    this.bagEnabled = !!enabled;
    if (this.bagEnabled) {
      if (this.bagItems.length === 0 && this.squishy) {
        for (let i = 0; i < 3; i++) {
          this.addBagSquishy(this.squishy);
        }
      }
      this._emitProgress();
    } else {
      this._emitProgress();
    }
  }

  addBagSquishy(squishy) {
    if (!squishy || this.bagItems.length >= 9) return this.bagItems.length;
    const R = this.baseRadius;
    const itemR = R * 0.36;
    const col = this.bagItems.length % 3;
    const row = Math.floor(this.bagItems.length / 3);
    const x = this.cx + (col - 1) * itemR * 1.45 + (Math.random() - 0.5) * 14;
    const y = this.cy - R * 0.35 + row * itemR * 1.45 + (Math.random() - 0.5) * 14;
    const cracks = [];
    for (let c = 0; c < 4; c++) {
      const a = (c / 4) * Math.PI * 2 + Math.random() * 0.5;
      cracks.push({ a, len: itemR * (0.55 + Math.random() * 0.3) });
    }
    this.bagItems.push({
      id: Date.now() + Math.random(),
      squishy,
      x,
      y,
      vx: (Math.random() - 0.5) * 80,
      vy: -40 - Math.random() * 40,
      r: itemR,
      hp: this.thicknessHp + 1,
      maxHp: this.thicknessHp + 1,
      broken: false,
      hitFlash: 0,
      sx: 1,
      sy: 1,
      cracks
    });
    this._emitProgress();
    return this.bagItems.length;
  }

  clearBagSquishies() {
    this.bagItems = [];
    this.bagShards = [];
    if (this.squishy) {
      this.addBagSquishy(this.squishy);
    }
    this._emitProgress();
  }

  pourBagLiquid(color) {
    if (!color) {
      this.bagLiquid = null;
      return;
    }
    const R = this.baseRadius;
    const prevLevel = this.bagLiquid ? this.bagLiquid.level : 0.32;
    const bubbles = this.bagLiquid ? this.bagLiquid.bubbles : [];
    for (let i = 0; i < 10; i++) {
      bubbles.push({
        x: this.cx + (Math.random() - 0.5) * R * 1.6,
        y: this.cy + (Math.random() - 0.3) * R * 1.4,
        r: 2.5 + Math.random() * 5.5,
        vx: (Math.random() - 0.5) * 20,
        vy: -12 - Math.random() * 18
      });
    }
    this.bagLiquid = {
      color,
      level: Math.min(0.92, prevLevel + 0.25),
      bubbles: bubbles.slice(-28)
    };
  }

  pourBagSand(color) {
    if (!color) {
      this.bagSand = [];
      return;
    }
    const R = this.baseRadius;
    for (let i = 0; i < 45; i++) {
      this.bagSand.push({
        x: this.cx + (Math.random() - 0.5) * R * 1.4,
        y: this.cy - R * 0.75 + Math.random() * R * 0.4,
        vx: (Math.random() - 0.5) * 90,
        vy: 30 + Math.random() * 90,
        r: 1.8 + Math.random() * 2.4,
        color
      });
    }
    if (this.bagSand.length > 260) {
      this.bagSand.splice(0, this.bagSand.length - 260);
    }
  }

  // 接收手机重力传感器数据（微信 wx.onAccelerometerChange：x 右正，y 上正）
  applyAccelerometer(ax, ay, az = 0) {
    if (!this.bagEnabled) return;
    // 映射到画布坐标系：右为 +x，下为 +y
    const gx = Math.max(-1.6, Math.min(1.6, ax * 1.35));
    const gy = Math.max(-1.4, Math.min(1.6, -ay * 1.35));

    // 检测摇晃加速度突变
    if (this.lastAccel) {
      const dx = ax - this.lastAccel.x;
      const dy = ay - this.lastAccel.y;
      const dz = az - this.lastAccel.z;
      const delta = Math.hypot(dx, dy, dz);
      if (delta > 0.42) {
        const power = Math.min(2.2, (delta - 0.3) * 1.35);
        this._applyBagShakeImpulse(dx * 220, -dy * 220, power);
      }
    }
    this.lastAccel = { x: ax, y: ay, z: az };

    // 平滑更新重力方向（兜底默认向下，防止平放手机时失重）
    const mag = Math.hypot(gx, gy);
    const targetGx = mag < 0.15 ? 0 : gx;
    const targetGy = mag < 0.15 ? 0.95 : gy;
    this.bagGravity.x += (targetGx - this.bagGravity.x) * 0.22;
    this.bagGravity.y += (targetGy - this.bagGravity.y) * 0.22;
  }

  // 手动触发一次袋子摇晃（供预览页测试按钮或强晃动调用）
  triggerBagShake(strength = 1.2) {
    if (!this.bagEnabled) return;
    const angle = (Math.random() - 0.5) * Math.PI * 1.2;
    const ix = Math.cos(angle) * 280 * strength;
    const iy = (-180 + (Math.random() - 0.5) * 180) * strength;
    this._applyBagShakeImpulse(ix, iy, strength);
  }

  _applyBagShakeImpulse(ix, iy, power = 1) {
    this.bagSwayVx += ix * 0.26;
    this.bagSwayVy += iy * 0.18;
    this.bagCrinkle = Math.min(1, this.bagCrinkle + 0.45 * power);
    this.bagWaveAmp = Math.min(16, this.bagWaveAmp + 5.5 * power);

    const kick = (list, mult) => {
      for (let i = 0; i < list.length; i++) {
        const s = list[i];
        s.vx += (ix + (Math.random() - 0.5) * 140) * mult;
        s.vy += (iy + (Math.random() - 0.5) * 140) * mult;
        if (s.sx !== undefined) {
          s.sx = 1.14;
          s.sy = 0.88;
        }
      }
    };
    kick(this.bagItems, 0.95);
    kick(this.bagShards, 1.15);
    kick(this.bagSand, 1.35);

    const now = Date.now();
    if (now - this.lastShakeSoundTime > 260) {
      this.lastShakeSoundTime = now;
      this.onSquish();
    }
  }

  // 实时更新 DIY 配色/撒料，保留当前脆壳完整度
  updateStyle(squishy) {
    this.squishy = squishy;
    this._buildSprinkles(squishy);
    this.shineProgress = 0;
  }

  recoat(withAnimation = true) {
    if (!this.squishy) return;
    this.allBrokenTriggered = false;
    this.bagShards = [];
    if (this.bagEnabled && this.bagItems.length > 0) {
      this.bagItems.forEach((item) => {
        item.hp = this.thicknessHp + 1;
        item.maxHp = this.thicknessHp + 1;
        item.broken = false;
        item.hitFlash = 0;
      });
    }
    this._buildShellTiles(this.squishy.shape, this.thicknessHp);
    this.recoatProgress = withAnimation ? 0 : 1;
    this.shineProgress = 0;
    // 给一个 Q 弹回弹感
    this.scaleVx += 0.04;
    this.scaleVy -= 0.04;
    this._emitProgress();
  }

  start() {
    if (this.rafId) return;
    this.lastTime = Date.now();
    const loop = () => {
      const now = Date.now();
      const dt = Math.min(0.05, (now - this.lastTime) / 1000);
      this.lastTime = now;
      this.elapsed += dt;

      this._update(dt);
      this._render();

      this.rafId = this.canvas.requestAnimationFrame(loop);
    };
    this.rafId = this.canvas.requestAnimationFrame(loop);
  }

  stop() {
    if (this.rafId) {
      this.canvas.cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }
  }

  handleTouchStart(x, y, id = 0) {
    this.pointers.set(id, {
      id,
      x,
      y,
      prevX: x,
      prevY: y,
      pressTime: Date.now()
    });

    if (!this._isPointInside(x, y, 1.08)) return;

    this.ripples.push({ x, y, r: 8, maxR: 54, alpha: 0.7 });
    this.scaleVx += 0.055;
    this.scaleVy -= 0.055;

    this._applyDeformImpulse(x, y, 18);
    this._hitShellAt(x, y, 42, true);
  }

  handleTouchMove(x, y, id = 0) {
    const ptr = this.pointers.get(id);
    if (!ptr) return;
    const dx = x - ptr.prevX;
    const dy = y - ptr.prevY;
    const dist = Math.hypot(dx, dy);

    ptr.x = x;
    ptr.y = y;

    if (dist > 6 && this._isPointInside(x, y, 1.06)) {
      this._applyDragForce(x, y, dx, dy);
      if (dist > 14) {
        this._hitShellAt(x, y, 34, false);
        ptr.prevX = x;
        ptr.prevY = y;
      }
    }
  }

  handleTouchEnd(id) {
    if (id === undefined) {
      if (this.pointers.size > 0) {
        this.scaleVx -= 0.03;
        this.scaleVy += 0.03;
      }
      this.pointers.clear();
      return;
    }
    if (this.pointers.delete(id)) {
      this.scaleVx -= 0.03;
      this.scaleVy += 0.03;
    }
  }

  // 根据造型生成 48 个闭合轮廓控制点
  _buildShapePoints(shape) {
    const count = 48;
    const R = this.baseRadius;
    this.points = [];

    for (let i = 0; i < count; i++) {
      const a = (i / count) * Math.PI * 2;
      let r = R;
      let ox = 0;
      let oy = 0;

      if (shape === 'paw') {
        // 猫爪：下方圆润掌心，上方三个圆弧脚趾凸起
        const topBump =
          Math.exp(-Math.pow(this._angleDiff(a, -Math.PI * 0.5) / 0.28, 2)) * 0.2 +
          Math.exp(-Math.pow(this._angleDiff(a, -Math.PI * 0.76) / 0.26, 2)) * 0.19 +
          Math.exp(-Math.pow(this._angleDiff(a, -Math.PI * 0.24) / 0.26, 2)) * 0.19;
        r = R * (0.86 + topBump + 0.04 * Math.sin(a));
        oy = R * 0.05;
      } else if (shape === 'donut') {
        r = R * 0.98;
      } else if (shape === 'pudding') {
        // 布丁：上窄下宽圆润杯状
        const sinA = Math.sin(a);
        const widen = sinA > 0 ? 1 + 0.16 * sinA : 1 - 0.1 * (-sinA);
        r = R * 0.92 * widen;
        oy = R * 0.04;
      } else if (shape === 'mochi') {
        // 糯米糍：略微扁胖的圆团
        const rx = R * 1.06;
        const ry = R * 0.88;
        const x = this.cx + Math.cos(a) * rx;
        const y = this.cy + Math.sin(a) * ry + R * 0.03;
        this.points.push({ angle: a, restX: x, restY: y, x, y, vx: 0, vy: 0 });
        continue;
      } else if (shape === 'crystal') {
        // 极光冰晶：圆润六边形
        const hex = 1 + 0.075 * Math.cos(6 * a);
        r = R * 0.96 * hex;
      } else if (shape === 'toast') {
        // 厚吐司：圆角方身 + 顶部双拱圆隆
        const cosA = Math.cos(a);
        const sinA = Math.sin(a);
        // 超椭圆圆角方
        const n = 4.2;
        const denom = Math.pow(Math.pow(Math.abs(cosA), n) + Math.pow(Math.abs(sinA), n), 1 / n);
        r = (R * 0.94) / denom;
        // 顶部微微隆起
        if (sinA < -0.3) {
          r *= 1 + 0.08 * Math.exp(-Math.pow((cosA - 0.45) / 0.35, 2)) + 0.08 * Math.exp(-Math.pow((cosA + 0.45) / 0.35, 2));
        }
      } else if (shape === 'peach') {
        // 蜜桃：顶部微凹，底部微尖
        const sinA = Math.sin(a);
        const topDip = Math.exp(-Math.pow(this._angleDiff(a, -Math.PI * 0.5) / 0.32, 2)) * 0.14;
        const bottomTip = Math.exp(-Math.pow(this._angleDiff(a, Math.PI * 0.5) / 0.38, 2)) * 0.1;
        r = R * (0.98 - topDip + bottomTip + 0.04 * Math.cos(2 * a));
      } else if (shape === 'obsidian') {
        // 暗黑八角圆润宝石
        const oct = 1 + 0.06 * Math.cos(8 * a + Math.PI / 8);
        r = R * 0.97 * oct;
      } else if (shape === 'bear') {
        // 小熊饼干：圆润熊脸 + 顶部左右两只圆耳朵
        const leftEar = Math.exp(-Math.pow(this._angleDiff(a, -Math.PI * 0.74) / 0.24, 2)) * 0.25;
        const rightEar = Math.exp(-Math.pow(this._angleDiff(a, -Math.PI * 0.26) / 0.24, 2)) * 0.25;
        const cheeks = Math.exp(-Math.pow(this._angleDiff(a, Math.PI * 0.14) / 0.35, 2)) * 0.06 +
          Math.exp(-Math.pow(this._angleDiff(a, Math.PI * 0.86) / 0.35, 2)) * 0.06;
        r = R * (0.88 + leftEar + rightEar + cheeks);
        oy = R * 0.05;
      } else if (shape === 'tanghulu') {
        // 冰糖葫芦：上下双果葫芦轮廓（腰部微收）
        const waist = 1 - 0.2 * Math.exp(-Math.pow(Math.sin(a) / 0.35, 2));
        const rx = R * 0.86 * waist;
        const ry = R * 1.12;
        const x = this.cx + Math.cos(a) * rx;
        const y = this.cy + Math.sin(a) * ry;
        this.points.push({ angle: a, restX: x, restY: y, x, y, vx: 0, vy: 0 });
        continue;
      } else if (shape === 'lava_mochi') {
        // 爆浆流心麻薯：圆鼓鼓的胖麻薯
        const rx = R * 1.04;
        const ry = R * 0.92;
        const x = this.cx + Math.cos(a) * rx;
        const y = this.cy + Math.sin(a) * ry + R * 0.02;
        this.points.push({ angle: a, restX: x, restY: y, x, y, vx: 0, vy: 0 });
        continue;
      }

      const x = this.cx + Math.cos(a) * r + ox;
      const y = this.cy + Math.sin(a) * r + oy;
      this.points.push({ angle: a, restX: x, restY: y, x, y, vx: 0, vy: 0 });
    }
  }

  // 构建覆盖表面的不规则脆壳区块
  _buildShellTiles(shape, maxHp) {
    this.tiles = [];
    const R = this.baseRadius;
    const isDonut = shape === 'donut';

    // 同心环划分脆壳块：中心 + 内环 + 外环
    const rings = isDonut
      ? [
          { rMin: 0.36, rMax: 0.66, count: 10 },
          { rMin: 0.64, rMax: 0.99, count: 14 }
        ]
      : [
          { rMin: 0, rMax: 0.32, count: 4 },
          { rMin: 0.3, rMax: 0.65, count: 9 },
          { rMin: 0.63, rMax: 1.0, count: 13 }
        ];

    let id = 0;
    rings.forEach((ring, ringIdx) => {
      const step = (Math.PI * 2) / ring.count;
      const angleOffset = ringIdx * 0.37;

      for (let i = 0; i < ring.count; i++) {
        const a0 = i * step + angleOffset;
        const a1 = (i + 1) * step + angleOffset;
        const aMid = (a0 + a1) / 2;
        const rMid = ((ring.rMin + ring.rMax) / 2) * R;

        // 构造带轻微不规则感的多边形（相对中心坐标）
        const poly = [];
        const jitter = (seed) => (Math.sin(seed * 12.9898) * 0.5) * 0.08;
        const rIn0 = ring.rMin * R * (1 + jitter(id + 1));
        const rIn1 = ring.rMin * R * (1 + jitter(id + 2));
        const rOut0 = ring.rMax * R * (1 + jitter(id + 3));
        const rOut1 = ring.rMax * R * (1 + jitter(id + 4));

        if (ring.rMin === 0) {
          poly.push({ x: 0, y: 0 });
          poly.push({ x: Math.cos(a0) * rOut0, y: Math.sin(a0) * rOut0 });
          poly.push({ x: Math.cos(aMid) * (rOut0 * 1.03), y: Math.sin(aMid) * (rOut0 * 1.03) });
          poly.push({ x: Math.cos(a1) * rOut1, y: Math.sin(a1) * rOut1 });
        } else {
          poly.push({ x: Math.cos(a0) * rIn0, y: Math.sin(a0) * rIn0 });
          poly.push({ x: Math.cos(a0) * rOut0, y: Math.sin(a0) * rOut0 });
          poly.push({ x: Math.cos(aMid) * ((rOut0 + rOut1) * 0.52), y: Math.sin(aMid) * ((rOut0 + rOut1) * 0.52) });
          poly.push({ x: Math.cos(a1) * rOut1, y: Math.sin(a1) * rOut1 });
          poly.push({ x: Math.cos(a1) * rIn1, y: Math.sin(a1) * rIn1 });
        }

        const cx = Math.cos(aMid) * rMid;
        const cy = Math.sin(aMid) * rMid;

        // 为每块预生成 3 条分叉裂纹折线（相对区块中心）
        const cracks = [];
        for (let c = 0; c < 3; c++) {
          const ca = (c / 3) * Math.PI * 2 + (id % 5) * 0.4;
          const len1 = R * 0.12;
          const len2 = R * 0.24;
          const midA = ca + (c % 2 === 0 ? 0.35 : -0.35);
          cracks.push([
            { x: cx, y: cy },
            { x: cx + Math.cos(ca) * len1, y: cy + Math.sin(ca) * len1 },
            { x: cx + Math.cos(midA) * len2, y: cy + Math.sin(midA) * len2 }
          ]);
        }

        this.tiles.push({
          id: id++,
          cx,
          cy,
          poly,
          cracks,
          hp: maxHp,
          maxHp,
          broken: false,
          hitFlash: 0,
          shade: ((id * 17) % 10 - 5) * 0.008 // 每块极细微光泽差异
        });
      }
    });
  }

  // 表面装饰物（糖针、草莓碎、金箔、抹茶粉等）
  _buildSprinkles(squishy) {
    this.sprinkles = [];
    const R = this.baseRadius * 0.78;
    const isDonut = squishy.shape === 'donut';
    const count = 26;
    const colors = squishy.shell.shardColors;

    for (let i = 0; i < count; i++) {
      const a = (i / count) * Math.PI * 2 + (i % 3) * 0.21;
      const distRatio = isDonut ? 0.46 + ((i * 37) % 45) / 100 : 0.14 + ((i * 29) % 75) / 100;
      const r = R * distRatio;
      this.sprinkles.push({
        rx: Math.cos(a) * r,
        ry: Math.sin(a) * r,
        rot: ((i * 53) % 314) / 100,
        size: 3 + (i % 4),
        color: colors[i % colors.length]
      });
    }
  }

  _hitShellAt(x, y, hitRadius, isTap) {
    if (!this.squishy || this.recoatProgress < 0.85) return;

    if (this.bagEnabled && this.bagItems.length > 0) {
      this._hitBagItemsAt(x, y, hitRadius * 1.15);
      return;
    }

    const lx = (x - this.cx) / this.scaleX;
    const ly = (y - this.cy) / this.scaleY;

    let crackedAny = false;
    let shatteredAny = false;
    let brokenThisHit = 0;

    for (let i = 0; i < this.tiles.length; i++) {
      const tile = this.tiles[i];
      if (tile.broken) continue;

      const d = Math.hypot(tile.cx - lx, tile.cy - ly);
      if (d <= hitRadius) {
        tile.hp -= 1;
        tile.hitFlash = 1;

        if (tile.hp <= 0) {
          tile.broken = true;
          shatteredAny = true;
          brokenThisHit++;
          this._spawnShards(this.cx + tile.cx * this.scaleX, this.cy + tile.cy * this.scaleY, 6);
        } else {
          crackedAny = true;
          this._spawnShards(x, y, 2);
        }

        // 单次触发最多伤及 2 块，保持节奏感与连捏爽感
        if (brokenThisHit >= 2 || (!isTap && (crackedAny || shatteredAny))) {
          break;
        }
      }
    }

    if (shatteredAny || crackedAny) {
      const now = Date.now();
      if (now - this.lastComboTime <= 1150) {
        this.comboCount += 1;
      } else {
        this.comboCount = 1;
      }
      this.lastComboTime = now;
      this.onCombo(this.comboCount);

      // 屏幕微震动：随连击适度增强，封顶 5.5px 保持舒适
      const baseShake = shatteredAny ? 3.2 : 1.8;
      this.shakePower = Math.min(5.5, Math.max(this.shakePower, baseShake + Math.min(2.2, this.comboCount * 0.28)));
    }

    if (shatteredAny) {
      this.onShatter(this.squishy.soundStyle, this.comboCount);
      const label = this.comboCount >= 3
        ? `x${this.comboCount} ${this.comboCount >= 6 ? '超爽!' : '连击!'}`
        : POP_WORDS[Math.floor(Math.random() * POP_WORDS.length)];
      this._spawnPopText(x, y - 16, label, this.comboCount >= 3);
      if (this.comboCount >= 4) {
        this._spawnShards(x, y, 3);
      }
      this._emitProgress();
      this._checkAllBroken();
    } else if (crackedAny) {
      this.onCrack(this.squishy.soundStyle, this.comboCount);
      const label = this.comboCount >= 4 ? `x${this.comboCount} 咔嚓!` : '咔嚓';
      this._spawnPopText(x, y - 12, label, this.comboCount >= 4);
      this._emitProgress();
    } else {
      // 已经捏到软芯，触发软泥揉捏反馈
      this.onSquish();
    }
  }

  _checkAllBroken() {
    if (this.allBrokenTriggered) return;
    const remain = this.tiles.filter((t) => !t.broken).length;
    if (remain === 0) {
      this.allBrokenTriggered = true;
      this.shakePower = 5.5;
      // 庆祝彩片爆发
      for (let i = 0; i < 20; i++) {
        const a = (i / 20) * Math.PI * 2;
        this._spawnShards(this.cx + Math.cos(a) * 30, this.cy + Math.sin(a) * 30, 1);
      }
      if (this.worryText) {
        const crushed = this.worryText;
        this.worryText = '';
        this._spawnPopText(this.cx, this.cy - 20, '烦恼已捏碎!', true);
        this.onWorryShattered(crushed);
      } else {
        this._spawnPopText(this.cx, this.cy - 20, '完美捏碎!', true);
      }
      this.onAllBroken();
    }
  }

  _hitBagItemsAt(x, y, hitRadius) {
    let crackedAny = false;
    let shatteredAny = false;
    let hitSoundStyle = this.squishy.soundStyle;

    for (let i = 0; i < this.bagItems.length; i++) {
      const item = this.bagItems[i];
      const d = Math.hypot(item.x - x, item.y - y);
      if (d <= item.r + hitRadius * 0.55) {
        item.sx = 1.18;
        item.sy = 0.84;
        if (!item.broken) {
          item.hp -= 1;
          item.hitFlash = 1;
          hitSoundStyle = item.squishy.soundStyle;
          if (item.hp <= 0) {
            item.broken = true;
            shatteredAny = true;
            this._spawnShards(item.x, item.y, 7, item.squishy.shell.shardColors);
          } else {
            crackedAny = true;
            this._spawnShards(x, y, 2, item.squishy.shell.shardColors);
          }
          break;
        }
      }
    }

    if (shatteredAny || crackedAny) {
      const now = Date.now();
      this.comboCount = now - this.lastComboTime <= 1150 ? this.comboCount + 1 : 1;
      this.lastComboTime = now;
      this.onCombo(this.comboCount);
      this.shakePower = Math.min(5.0, Math.max(this.shakePower, (shatteredAny ? 3.0 : 1.6) + Math.min(2, this.comboCount * 0.25)));
    }

    if (shatteredAny) {
      this.onShatter(hitSoundStyle, this.comboCount);
      const label = this.comboCount >= 3 ? `x${this.comboCount} 连击!` : POP_WORDS[Math.floor(Math.random() * POP_WORDS.length)];
      this._spawnPopText(x, y - 16, label, this.comboCount >= 3);
      this._emitProgress();
      const remain = this.bagItems.filter((it) => !it.broken).length;
      if (remain === 0 && !this.allBrokenTriggered) {
        this.allBrokenTriggered = true;
        if (this.worryText) {
          const crushed = this.worryText;
          this.worryText = '';
          this._spawnPopText(this.cx, this.cy - 20, '烦恼已捏碎!', true);
          this.onWorryShattered(crushed);
        } else {
          this._spawnPopText(this.cx, this.cy - 20, '整袋捏碎!', true);
        }
        this.onAllBroken();
      }
    } else if (crackedAny) {
      this.onCrack(hitSoundStyle, this.comboCount);
      this._spawnPopText(x, y - 12, '咔嚓', false);
      this._emitProgress();
    } else {
      this.onSquish();
    }
  }

  _emitProgress() {
    if (this.bagEnabled && this.bagItems.length > 0) {
      const total = this.bagItems.length;
      const intact = this.bagItems.filter((it) => !it.broken).length;
      this.onProgressChange(Math.round((intact / total) * 100), total - intact, total);
      return;
    }
    const total = this.tiles.length || 1;
    const intact = this.tiles.filter((t) => !t.broken).length;
    const percent = Math.round((intact / total) * 100);
    this.onProgressChange(percent, total - intact, total);
  }

  _spawnShards(x, y, count, customColors) {
    if (!this.squishy) return;
    const colors = customColors || this.squishy.shell.shardColors;
    for (let i = 0; i < count; i++) {
      const angle = Math.random() * Math.PI * 2;
      const speed = 75 + Math.random() * 190;
      const size = 5 + Math.random() * 11;
      // 生成随机 4 边形碎片
      const verts = [];
      for (let v = 0; v < 4; v++) {
        const va = (v / 4) * Math.PI * 2 + (Math.random() - 0.5) * 0.4;
        const vr = size * (0.65 + Math.random() * 0.5);
        verts.push({ x: Math.cos(va) * vr, y: Math.sin(va) * vr });
      }

      if (this.bagEnabled) {
        // 套袋模式：碎屑留在袋子内部，不会消失，可被揉捏混合
        this.bagShards.push({
          x,
          y,
          vx: Math.cos(angle) * speed * 0.55,
          vy: Math.sin(angle) * speed * 0.55,
          rot: Math.random() * Math.PI * 2,
          vrot: (Math.random() - 0.5) * 8,
          alpha: 0.95,
          color: colors[Math.floor(Math.random() * colors.length)],
          verts
        });
      } else {
        this.shards.push({
          x,
          y,
          vx: Math.cos(angle) * speed,
          vy: Math.sin(angle) * speed - 90,
          rot: Math.random() * Math.PI * 2,
          vrot: (Math.random() - 0.5) * 12,
          alpha: 1,
          color: colors[Math.floor(Math.random() * colors.length)],
          verts
        });
      }
    }
    if (this.shards.length > 90) {
      this.shards.splice(0, this.shards.length - 90);
    }
    if (this.bagShards.length > 140) {
      this.bagShards.splice(0, this.bagShards.length - 140);
    }
  }

  _spawnPopText(x, y, text, isCombo = false) {
    this.popTexts.push({
      x: x + (Math.random() - 0.5) * 24,
      y,
      text,
      vy: isCombo ? -68 : -55,
      alpha: 1,
      scale: isCombo ? 0.85 : 0.7,
      isCombo
    });
    if (this.popTexts.length > 10) {
      this.popTexts.shift();
    }
  }

  _applyDeformImpulse(px, py, strength) {
    const influence = this.baseRadius * 1.15;
    for (let i = 0; i < this.points.length; i++) {
      const p = this.points[i];
      const dx = p.x - px;
      const dy = p.y - py;
      const dist = Math.hypot(dx, dy) || 1;
      if (dist < influence) {
        const factor = Math.pow(1 - dist / influence, 1.5);
        const toCenterX = this.cx - p.x;
        const toCenterY = this.cy - p.y;
        const cLen = Math.hypot(toCenterX, toCenterY) || 1;
        p.vx += ((dx / dist) * 0.85 - (toCenterX / cLen) * 0.35) * strength * 14 * factor;
        p.vy += ((dy / dist) * 0.85 - (toCenterY / cLen) * 0.35) * strength * 14 * factor;
      }
    }
    if (this.bagEnabled) {
      this.bagCrinkle = Math.min(1, this.bagCrinkle + 0.25);
      this.bagWaveAmp = Math.min(14, this.bagWaveAmp + 2.4);
      this.bagSwayVx += (px - this.cx) * 0.35;
      this.bagSwayVy += (py - this.cy) * 0.25;
      const bagInf = this.baseRadius * 0.85;
      const pushList = (list, mult) => {
        for (let i = 0; i < list.length; i++) {
          const s = list[i];
          const dx = s.x - px;
          const dy = s.y - py;
          const dist = Math.hypot(dx, dy) || 1;
          if (dist < bagInf) {
            const f = (1 - dist / bagInf) * strength * mult;
            s.vx += (dx / dist) * f;
            s.vy += (dy / dist) * f;
          }
        }
      };
      pushList(this.bagShards, 10);
      pushList(this.bagSand, 14);
      pushList(this.bagItems, 12);
    }
  }

  _applyDragForce(px, py, mvx, mvy) {
    const influence = this.baseRadius * 1.25;
    for (let i = 0; i < this.points.length; i++) {
      const p = this.points[i];
      const dist = Math.hypot(p.x - px, p.y - py);
      if (dist < influence) {
        const factor = Math.pow(1 - dist / influence, 1.5);
        p.vx += mvx * 7.5 * factor;
        p.vy += mvy * 7.5 * factor;
      }
    }
    if (this.bagEnabled) {
      this.bagCrinkle = Math.min(1, this.bagCrinkle + Math.min(0.22, Math.hypot(mvx, mvy) * 0.012));
      this.bagWaveAmp = Math.min(15, this.bagWaveAmp + Math.hypot(mvx, mvy) * 0.08);
      this.bagSwayVx += mvx * 1.4;
      this.bagSwayVy += mvy * 0.9;
      const bagInf = this.baseRadius * 0.9;
      const dragList = (list, mult) => {
        for (let i = 0; i < list.length; i++) {
          const s = list[i];
          const dist = Math.hypot(s.x - px, s.y - py);
          if (dist < bagInf) {
            const factor = Math.pow(1 - dist / bagInf, 1.2);
            s.vx += mvx * mult * factor;
            s.vy += mvy * mult * factor;
          }
        }
      };
      dragList(this.bagShards, 11);
      dragList(this.bagSand, 15);
      dragList(this.bagItems, 10);
    }
  }

  _isPointInside(x, y, scalePad = 1.0) {
    const dx = x - this.cx;
    const dy = y - this.cy;
    return Math.hypot(dx, dy) <= this.baseRadius * 1.12 * scalePad;
  }

  _angleDiff(a, b) {
    let d = a - b;
    while (d > Math.PI) d -= Math.PI * 2;
    while (d < -Math.PI) d += Math.PI * 2;
    return d;
  }

  _update(dt) {
    // 1. 稳定边界弹簧回弹物理（帧率无关阻尼 + 位移限幅，杜绝过冲/尖角）
    const step = Math.min(dt, 0.02);
    const stiffness = 190;
    const neighborStiffness = 45;
    const damping = Math.pow(0.06, step);
    const maxOffset = this.baseRadius * 0.24;
    const n = this.points.length;

    for (let i = 0; i < n; i++) {
      const p = this.points[i];
      const breath = Math.sin(this.elapsed * 2.2 + i * 0.25) * 1.1;
      const targetX = p.restX + Math.cos(p.angle) * breath;
      const targetY = p.restY + Math.sin(p.angle) * breath;

      let fx = (targetX - p.x) * stiffness;
      let fy = (targetY - p.y) * stiffness;

      if (this.pointers.size > 0) {
        const rad = this.baseRadius * 0.9;
        this.pointers.forEach((ptr) => {
          const dx = p.x - ptr.x;
          const dy = p.y - ptr.y;
          const dist = Math.hypot(dx, dy) || 1;
          if (dist < rad) {
            const push = (1 - dist / rad) * 1600;
            fx += (dx / dist) * push;
            fy += (dy / dist) * push;
          }
        });
      }

      const prev = this.points[(i - 1 + n) % n];
      const next = this.points[(i + 1) % n];
      fx += ((prev.x + next.x) * 0.5 - p.x) * neighborStiffness;
      fy += ((prev.y + next.y) * 0.5 - p.y) * neighborStiffness;

      p.vx = (p.vx + fx * step) * damping;
      p.vy = (p.vy + fy * step) * damping;
      p.x += p.vx * step;
      p.y += p.vy * step;

      // 平滑限幅，防止任意异常拖动拉爆轮廓
      const ox = p.x - p.restX;
      const oy = p.y - p.restY;
      const od = Math.hypot(ox, oy);
      if (od > maxOffset) {
        const ratio = maxOffset / od;
        p.x = p.restX + ox * ratio;
        p.y = p.restY + oy * ratio;
        p.vx *= 0.4;
        p.vy *= 0.4;
      }
    }

    // 2. 整体 Q 弹缩放（稳定阻尼 + 限幅，多指按压时形变更饱满）
    const activeCount = Math.min(3, this.pointers.size);
    const targetSX = activeCount > 0 ? 1 + 0.035 * activeCount : 1.0;
    const targetSY = activeCount > 0 ? 1 - 0.035 * activeCount : 1.0;
    const scaleDamp = Math.pow(0.03, step);
    this.scaleVx = (this.scaleVx + (targetSX - this.scaleX) * 260 * step) * scaleDamp;
    this.scaleVy = (this.scaleVy + (targetSY - this.scaleY) * 260 * step) * scaleDamp;
    this.scaleX = Math.max(0.86, Math.min(1.14, this.scaleX + this.scaleVx * step));
    this.scaleY = Math.max(0.86, Math.min(1.14, this.scaleY + this.scaleVy * step));

    // 3. 重新裹脆皮 & 高光动画
    if (this.recoatProgress < 1) {
      this.recoatProgress = Math.min(1, this.recoatProgress + dt * 2.4);
    }
    if (this.shineProgress >= 0) {
      this.shineProgress += dt * 1.9;
      if (this.shineProgress > 1.4) this.shineProgress = -1;
    }

    // 4. 区块受击闪光衰减
    for (let i = 0; i < this.tiles.length; i++) {
      if (this.tiles[i].hitFlash > 0) {
        this.tiles[i].hitFlash = Math.max(0, this.tiles[i].hitFlash - dt * 5);
      }
    }

    // 5. 脆壳碎片粒子物理
    for (let i = this.shards.length - 1; i >= 0; i--) {
      const s = this.shards[i];
      s.vy += 560 * dt; // 重力
      s.vx *= 0.985;
      s.x += s.vx * dt;
      s.y += s.vy * dt;
      s.rot += s.vrot * dt;
      s.alpha -= dt * 1.15;
      if (s.alpha <= 0) {
        this.shards.splice(i, 1);
      }
    }

    // 5.2 套袋模式：重力感应 + 袋身晃动/鼓包/褶皱 + 袋内多捏捏/沙砾/碎屑/液体物理
    if (this.bagEnabled) {
      const halfW = this.baseRadius * 1.02;
      const topLim = this.cy - this.baseRadius * 0.65;
      const botLim = this.cy + this.baseRadius * 1.15;
      const damp = Math.pow(0.06, dt);
      const gx = this.bagGravity.x;
      const gy = this.bagGravity.y;

      // 袋身整体弹性晃动与倾角
      const swayDamp = Math.pow(0.025, step);
      const targetSwayX = gx * 12;
      const targetSwayY = (gy - 1) * 8;
      this.bagSwayVx = (this.bagSwayVx + (targetSwayX - this.bagSwayX) * 140 * step) * swayDamp;
      this.bagSwayVy = (this.bagSwayVy + (targetSwayY - this.bagSwayY) * 140 * step) * swayDamp;
      this.bagSwayX = Math.max(-22, Math.min(22, this.bagSwayX + this.bagSwayVx * step));
      this.bagSwayY = Math.max(-16, Math.min(16, this.bagSwayY + this.bagSwayVy * step));
      const targetTilt = Math.max(-0.14, Math.min(0.14, this.bagSwayX * 0.0055 + gx * 0.06));
      this.bagTilt += (targetTilt - this.bagTilt) * Math.min(1, dt * 10);

      // 鼓包、褶皱与液面波浪自然回弹衰减
      const decay = Math.pow(0.08, dt);
      this.bagBulge.left *= decay;
      this.bagBulge.right *= decay;
      this.bagBulge.bottom *= decay;
      this.bagCrinkle = Math.max(0.22, this.bagCrinkle - dt * 0.55);
      this.bagWaveAmp = Math.max(4.5, this.bagWaveAmp - dt * 5.2);

      // 袋内多捏捏受重力感应 + 互相挤压碰撞 + 顶撞袋壁产生鼓包与褶皱
      for (let i = 0; i < this.bagItems.length; i++) {
        const a = this.bagItems[i];
        a.vx += gx * 260 * dt;
        a.vy += gy * 240 * dt;
        a.vx *= damp;
        a.vy *= damp;
        a.x += a.vx * dt;
        a.y += a.vy * dt;
        a.sx += (1 - a.sx) * Math.min(1, dt * 10);
        a.sy += (1 - a.sy) * Math.min(1, dt * 10);
        if (a.hitFlash > 0) a.hitFlash = Math.max(0, a.hitFlash - dt * 5);

        if (a.x - a.r < this.cx - halfW) {
          const hit = Math.abs(a.vx);
          a.x = this.cx - halfW + a.r;
          a.vx = hit * 0.45;
          if (hit > 25) {
            this.bagBulge.left = Math.min(16, this.bagBulge.left + hit * 0.045);
            this.bagCrinkle = Math.min(1, this.bagCrinkle + hit * 0.0018);
            a.sx = 0.88; a.sy = 1.12;
          }
        }
        if (a.x + a.r > this.cx + halfW) {
          const hit = Math.abs(a.vx);
          a.x = this.cx + halfW - a.r;
          a.vx = -hit * 0.45;
          if (hit > 25) {
            this.bagBulge.right = Math.min(16, this.bagBulge.right + hit * 0.045);
            this.bagCrinkle = Math.min(1, this.bagCrinkle + hit * 0.0018);
            a.sx = 0.88; a.sy = 1.12;
          }
        }
        if (a.y - a.r < topLim) {
          a.y = topLim + a.r;
          a.vy = Math.abs(a.vy) * 0.4;
        }
        if (a.y + a.r > botLim) {
          const hit = Math.abs(a.vy);
          a.y = botLim - a.r;
          a.vy = -hit * 0.35;
          if (hit > 30) {
            this.bagBulge.bottom = Math.min(14, this.bagBulge.bottom + hit * 0.035);
            a.sx = 1.12; a.sy = 0.88;
          }
        }
      }
      for (let i = 0; i < this.bagItems.length; i++) {
        for (let j = i + 1; j < this.bagItems.length; j++) {
          const a = this.bagItems[i];
          const b = this.bagItems[j];
          const dx = b.x - a.x;
          const dy = b.y - a.y;
          const dist = Math.hypot(dx, dy) || 1;
          const minD = (a.r + b.r) * 0.94;
          if (dist < minD) {
            const overlap = (minD - dist) * 0.5;
            const nx = dx / dist;
            const ny = dy / dist;
            a.x -= nx * overlap;
            a.y -= ny * overlap;
            b.x += nx * overlap;
            b.y += ny * overlap;
            // 互相挤压的软体形变反馈
            if (overlap > 1.2) {
              a.sx = Math.min(1.16, a.sx + 0.03);
              a.sy = Math.max(0.86, a.sy - 0.03);
              b.sx = Math.min(1.16, b.sx + 0.03);
              b.sy = Math.max(0.86, b.sy - 0.03);
            }
          }
        }
      }

      // 袋内碎屑 & 彩色沙砾（同样响应重力倾斜与摇晃）
      const updateParticles = (list, grav) => {
        for (let i = 0; i < list.length; i++) {
          const s = list[i];
          s.vx += gx * grav * 1.45 * dt;
          s.vy += gy * grav * 1.35 * dt;
          s.vx *= damp;
          s.vy *= damp;
          s.x += s.vx * dt;
          s.y += s.vy * dt;
          if (s.rot !== undefined) { s.vrot *= damp; s.rot += s.vrot * dt; }
          if (s.x < this.cx - halfW) { s.x = this.cx - halfW; s.vx = Math.abs(s.vx) * 0.45; }
          else if (s.x > this.cx + halfW) { s.x = this.cx + halfW; s.vx = -Math.abs(s.vx) * 0.45; }
          if (s.y < topLim) { s.y = topLim; s.vy = Math.abs(s.vy) * 0.45; }
          else if (s.y > botLim) { s.y = botLim; s.vy = -Math.abs(s.vy) * 0.35; }
        }
      };
      updateParticles(this.bagShards, 95);
      updateParticles(this.bagSand, 155);

      // 果冻液体气泡随重力方向漂浮
      if (this.bagLiquid && this.bagLiquid.bubbles) {
        this.bagLiquid.bubbles.forEach((b) => {
          b.x += (b.vx - gx * 16 + Math.sin(this.elapsed * 2 + b.r) * 6) * dt;
          b.y += (b.vy - (gy - 1) * 14) * dt;
          if (b.y < topLim + 20) {
            b.y = botLim - 10;
            b.x = this.cx + (Math.random() - 0.5) * halfW * 1.6;
          }
        });
      }
    }

    // 6. 涟漪动画
    for (let i = this.ripples.length - 1; i >= 0; i--) {
      const rp = this.ripples[i];
      rp.r += (rp.maxR - rp.r) * dt * 9;
      rp.alpha -= dt * 2.1;
      if (rp.alpha <= 0) this.ripples.splice(i, 1);
    }

    // 7. 漂浮解压文字
    for (let i = this.popTexts.length - 1; i >= 0; i--) {
      const pt = this.popTexts[i];
      pt.y += pt.vy * dt;
      pt.vy *= 0.94;
      pt.scale += ((pt.isCombo ? 1.2 : 1.08) - pt.scale) * dt * 10;
      pt.alpha -= dt * 1.4;
      if (pt.alpha <= 0) this.popTexts.splice(i, 1);
    }

    // 8. 屏幕微震动衰减 & 连击超时重置
    if (this.shakePower > 0.05) {
      this.shakePower *= Math.pow(0.001, dt);
    } else {
      this.shakePower = 0;
    }
    if (this.comboCount > 0 && Date.now() - this.lastComboTime > 1400) {
      this.comboCount = 0;
      this.onCombo(0);
    }
  }

  _traceBodyPath(ctx) {
    const pts = this.points;
    if (pts.length < 3) return;
    ctx.beginPath();
    const len = pts.length;
    const firstMidX = (pts[len - 1].x + pts[0].x) / 2;
    const firstMidY = (pts[len - 1].y + pts[0].y) / 2;
    ctx.moveTo(firstMidX, firstMidY);
    for (let i = 0; i < len; i++) {
      const curr = pts[i];
      const next = pts[(i + 1) % len];
      const midX = (curr.x + next.x) / 2;
      const midY = (curr.y + next.y) / 2;
      ctx.quadraticCurveTo(curr.x, curr.y, midX, midY);
    }
    ctx.closePath();
  }

  _render() {
    const ctx = this.ctx;
    ctx.clearRect(0, 0, this.width, this.height);
    if (!this.squishy || this.points.length === 0) return;

    const { core, shell, shape, theme } = this.squishy;
    const R = this.baseRadius;

    // 屏幕微震动偏移
    ctx.save();
    if (this.shakePower > 0.1) {
      const sx = (Math.random() - 0.5) * 2 * this.shakePower;
      const sy = (Math.random() - 0.5) * 2 * this.shakePower;
      ctx.translate(sx, sy);
    }

    // 1. 底部柔和投影
    ctx.save();
    ctx.beginPath();
    ctx.ellipse(
      this.cx,
      this.cy + R * (this.bagEnabled ? 1.24 : 0.96),
      R * (this.bagEnabled ? 1.02 : 0.82) * this.scaleX,
      R * 0.2,
      0,
      0,
      Math.PI * 2
    );
    ctx.fillStyle = theme.darkMode ? 'rgba(0, 0, 0, 0.48)' : 'rgba(60, 35, 45, 0.12)';
    ctx.fill();
    ctx.restore();

    if (this.bagEnabled) {
      this._renderBagMode(ctx, R, theme);
    } else {
    // 2. 捏捏主体（包含软芯 + 脆壳层，应用整体弹性缩放）
    ctx.save();
    ctx.translate(this.cx, this.cy);
    ctx.scale(this.scaleX, this.scaleY);
    ctx.translate(-this.cx, -this.cy);

    // 2.1 绘制水润软芯
    ctx.save();
    this._traceBodyPath(ctx);
    const coreGrad = ctx.createRadialGradient(
      this.cx - R * 0.25,
      this.cy - R * 0.28,
      R * 0.1,
      this.cx,
      this.cy,
      R * 1.15
    );
    coreGrad.addColorStop(0, core.innerColor);
    coreGrad.addColorStop(1, core.outerColor);
    ctx.fillStyle = coreGrad;
    ctx.fill();

    // 裁剪内部区域绘制软芯细节 + 脆壳区块
    ctx.clip();

    // 专属软芯装饰（猫爪肉垫 / 小熊五官 / 爆浆流心）
    if (shape === 'paw') {
      this._drawPawPads(ctx, core.padColor);
    } else if (shape === 'bear') {
      this._drawBearFace(ctx, core.padColor);
    } else if (shape === 'lava_mochi') {
      this._drawLavaCenter(ctx, core.lavaColor || '#FF9F1C');
    }

    // 软芯水润高光
    ctx.beginPath();
    ctx.ellipse(this.cx - R * 0.3, this.cy - R * 0.34, R * 0.36, R * 0.17, -0.5, 0, Math.PI * 2);
    ctx.fillStyle = core.glossColor;
    ctx.fill();

    // 按压指尖凹陷柔和阴影（支持多指同时显示）
    if (this.pointers.size > 0) {
      this.pointers.forEach((ptr) => {
        const indentGrad = ctx.createRadialGradient(
          ptr.x,
          ptr.y,
          4,
          ptr.x,
          ptr.y,
          52
        );
        indentGrad.addColorStop(0, 'rgba(0, 0, 0, 0.18)');
        indentGrad.addColorStop(1, 'rgba(0, 0, 0, 0)');
        ctx.fillStyle = indentGrad;
        ctx.beginPath();
        ctx.arc(ptr.x, ptr.y, 52, 0, Math.PI * 2);
        ctx.fill();
      });
    }

    // 2.2 绘制未碎裂的脆壳层（带重新裹脆皮从上而下的流幕裁剪）
    ctx.save();
    if (this.recoatProgress < 1) {
      const topY = this.cy - R * 1.3;
      const curH = R * 2.6 * this.recoatProgress;
      ctx.beginPath();
      ctx.rect(this.cx - R * 1.4, topY, R * 2.8, curH);
      ctx.clip();
    }

    const shellGrad = ctx.createRadialGradient(
      this.cx - R * 0.25,
      this.cy - R * 0.32,
      R * 0.08,
      this.cx,
      this.cy,
      R * 1.15
    );
    shellGrad.addColorStop(0, shell.baseColor);
    shellGrad.addColorStop(1, shell.edgeColor);

    ctx.globalAlpha = shell.opacity;
    for (let i = 0; i < this.tiles.length; i++) {
      const tile = this.tiles[i];
      if (tile.broken) continue;

      ctx.beginPath();
      tile.poly.forEach((pt, idx) => {
        const vx = this.cx + pt.x;
        const vy = this.cy + pt.y;
        if (idx === 0) ctx.moveTo(vx, vy);
        else ctx.lineTo(vx, vy);
      });
      ctx.closePath();

      ctx.fillStyle = shellGrad;
      ctx.fill();

      // 区块边缘微弱接缝，营造真实糖壳/巧壳厚度感
      ctx.strokeStyle = tile.hitFlash > 0 ? shell.crackLight : 'rgba(255,255,255,0.12)';
      ctx.lineWidth = tile.hitFlash > 0 ? 1.8 : 0.6;
      ctx.stroke();

      // 如果血量受损，绘制立体裂纹（暗纹 + 亮边）
      const damage = tile.maxHp - tile.hp;
      if (damage > 0) {
        const crackCount = Math.min(tile.cracks.length, damage + 1);
        for (let c = 0; c < crackCount; c++) {
          const line = tile.cracks[c];
          // 暗裂痕
          ctx.beginPath();
          ctx.moveTo(this.cx + line[0].x, this.cy + line[0].y);
          ctx.lineTo(this.cx + line[1].x, this.cy + line[1].y);
          ctx.lineTo(this.cx + line[2].x, this.cy + line[2].y);
          ctx.strokeStyle = shell.crackDark;
          ctx.lineWidth = 2.1;
          ctx.lineCap = 'round';
          ctx.stroke();

          // 旁边一条细高光，立体感拉满
          ctx.beginPath();
          ctx.moveTo(this.cx + line[0].x + 1.1, this.cy + line[0].y + 1.1);
          ctx.lineTo(this.cx + line[1].x + 1.1, this.cy + line[1].y + 1.1);
          ctx.lineTo(this.cx + line[2].x + 1.1, this.cy + line[2].y + 1.1);
          ctx.strokeStyle = shell.crackLight;
          ctx.lineWidth = 0.9;
          ctx.stroke();
        }
      }
    }

    // 脆壳表面装饰点（仅绘制在尚未碎裂的区块上）
    this._drawSprinkles(ctx);

    // 烦恼便签贴纸（贴在脆壳表层，随脆壳完整度渐隐并被捏碎）
    if (this.worryText) {
      this._drawWorryNote(ctx, R);
    }

    // 脆壳表层通透玻璃高光
    ctx.globalAlpha = 0.52;
    ctx.beginPath();
    ctx.ellipse(this.cx - R * 0.34, this.cy - R * 0.36, R * 0.28, R * 0.11, -0.58, 0, Math.PI * 2);
    ctx.fillStyle = '#FFFFFF';
    ctx.fill();
    ctx.beginPath();
    ctx.arc(this.cx - R * 0.56, this.cy - R * 0.14, R * 0.055, 0, Math.PI * 2);
    ctx.fill();

    // 重新裹脆皮时的斜向流光扫过
    if (this.shineProgress >= 0 && this.shineProgress <= 1.2) {
      const sx = this.cx - R * 1.5 + R * 3.0 * this.shineProgress;
      ctx.globalAlpha = 0.38;
      ctx.fillStyle = '#FFFFFF';
      ctx.beginPath();
      ctx.moveTo(sx - 24, this.cy - R * 1.3);
      ctx.lineTo(sx + 18, this.cy - R * 1.3);
      ctx.lineTo(sx - 30, this.cy + R * 1.3);
      ctx.lineTo(sx - 72, this.cy + R * 1.3);
      ctx.closePath();
      ctx.fill();
    }

    ctx.restore(); // 结束脆壳层
    ctx.restore(); // 结束主体 clip

    // 2.3 甜甜圈中心真实镂空洞
    if (shape === 'donut') {
      ctx.save();
      ctx.beginPath();
      ctx.arc(this.cx, this.cy, R * 0.31, 0, Math.PI * 2);
      ctx.fillStyle = theme.bgBottom;
      ctx.fill();
      ctx.strokeStyle = 'rgba(75, 40, 26, 0.22)';
      ctx.lineWidth = 4;
      ctx.stroke();
      ctx.restore();
    }

    // 外轮廓柔和描边
    ctx.save();
    this._traceBodyPath(ctx);
    ctx.strokeStyle = theme.darkMode ? 'rgba(245, 196, 81, 0.35)' : 'rgba(255, 255, 255, 0.65)';
    ctx.lineWidth = 3;
    ctx.stroke();
    ctx.restore();

    ctx.restore(); // 结束整体缩放
    } // 结束普通模式渲染

    // 3. 按压涟漪
    for (let i = 0; i < this.ripples.length; i++) {
      const rp = this.ripples[i];
      ctx.save();
      ctx.beginPath();
      ctx.arc(rp.x, rp.y, rp.r, 0, Math.PI * 2);
      ctx.strokeStyle = theme.accent;
      ctx.globalAlpha = Math.max(0, rp.alpha * 0.55);
      ctx.lineWidth = 2.5;
      ctx.stroke();
      ctx.restore();
    }

    // 4. 飞溅的脆皮碎片粒子（普通模式）
    if (!this.bagEnabled) {
      for (let i = 0; i < this.shards.length; i++) {
        const s = this.shards[i];
        ctx.save();
        ctx.translate(s.x, s.y);
        ctx.rotate(s.rot);
        ctx.globalAlpha = Math.max(0, s.alpha);
        ctx.beginPath();
        s.verts.forEach((v, idx) => {
          if (idx === 0) ctx.moveTo(v.x, v.y);
          else ctx.lineTo(v.x, v.y);
        });
        ctx.closePath();
        ctx.fillStyle = s.color;
        ctx.fill();
        ctx.strokeStyle = 'rgba(255,255,255,0.55)';
        ctx.lineWidth = 0.8;
        ctx.stroke();
        ctx.restore();
      }
    }

    // 5. 解压弹跳文字
    for (let i = 0; i < this.popTexts.length; i++) {
      const pt = this.popTexts[i];
      ctx.save();
      ctx.translate(pt.x, pt.y);
      ctx.scale(pt.scale, pt.scale);
      ctx.globalAlpha = Math.max(0, pt.alpha);
      ctx.font = pt.isCombo ? 'bold 23px sans-serif' : 'bold 20px sans-serif';
      ctx.textAlign = 'center';
      ctx.lineWidth = 4;
      ctx.strokeStyle = theme.darkMode ? 'rgba(0,0,0,0.7)' : 'rgba(255,255,255,0.92)';
      ctx.strokeText(pt.text, 0, 0);
      ctx.fillStyle = theme.accent;
      ctx.fillText(pt.text, 0, 0);
      ctx.restore();
    }

    ctx.restore(); // 结束微震动
  }

  _drawBearFace(ctx, muzzleColor) {
    const R = this.baseRadius;
    ctx.save();
    // 浅色小嘴周
    ctx.fillStyle = muzzleColor || '#FFE5C4';
    ctx.beginPath();
    ctx.ellipse(this.cx, this.cy + R * 0.14, R * 0.28, R * 0.2, 0, 0, Math.PI * 2);
    ctx.fill();
    // 圆眼睛
    ctx.fillStyle = '#4A2B1B';
    ctx.beginPath();
    ctx.arc(this.cx - R * 0.22, this.cy - R * 0.06, R * 0.065, 0, Math.PI * 2);
    ctx.arc(this.cx + R * 0.22, this.cy - R * 0.06, R * 0.065, 0, Math.PI * 2);
    ctx.fill();
    // 鼻子
    ctx.beginPath();
    ctx.ellipse(this.cx, this.cy + R * 0.08, R * 0.08, R * 0.055, 0, 0, Math.PI * 2);
    ctx.fill();
    // 腮红
    ctx.fillStyle = 'rgba(255, 120, 140, 0.35)';
    ctx.beginPath();
    ctx.ellipse(this.cx - R * 0.36, this.cy + R * 0.08, R * 0.11, R * 0.065, 0, 0, Math.PI * 2);
    ctx.ellipse(this.cx + R * 0.36, this.cy + R * 0.08, R * 0.11, R * 0.065, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  _drawLavaCenter(ctx, lavaColor) {
    const R = this.baseRadius;
    ctx.save();
    const grad = ctx.createRadialGradient(this.cx, this.cy, R * 0.04, this.cx, this.cy, R * 0.45);
    grad.addColorStop(0, '#FFD166');
    grad.addColorStop(0.6, lavaColor);
    grad.addColorStop(1, 'rgba(255, 159, 28, 0)');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(this.cx, this.cy, R * 0.45, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  _drawWorryNote(ctx, R) {
    const total = this.tiles.length || 1;
    const intact = this.tiles.filter((t) => !t.broken).length;
    const ratio = intact / total;
    if (ratio <= 0) return;

    ctx.save();
    ctx.globalAlpha = Math.max(0.28, ratio * 0.92);
    const label = this.worryText.length > 12 ? this.worryText.slice(0, 12) + '…' : this.worryText;
    ctx.font = 'bold 15px sans-serif';
    const textW = Math.min(R * 1.45, ctx.measureText(label).width + 26);
    const boxH = 34;
    const bx = this.cx - textW / 2;
    const by = this.cy - boxH / 2;

    // 淡黄便签贴纸底
    ctx.fillStyle = 'rgba(255, 250, 224, 0.9)';
    ctx.strokeStyle = 'rgba(180, 130, 60, 0.45)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    const r = 10;
    ctx.moveTo(bx + r, by);
    ctx.lineTo(bx + textW - r, by);
    ctx.quadraticCurveTo(bx + textW, by, bx + textW, by + r);
    ctx.lineTo(bx + textW, by + boxH - r);
    ctx.quadraticCurveTo(bx + textW, by + boxH, bx + textW - r, by + boxH);
    ctx.lineTo(bx + r, by + boxH);
    ctx.quadraticCurveTo(bx, by + boxH, bx, by + boxH - r);
    ctx.lineTo(bx, by + r);
    ctx.quadraticCurveTo(bx, by, bx + r, by);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // 烦恼文字
    ctx.fillStyle = '#5C3A14';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(label, this.cx, this.cy + 1);
    ctx.restore();
  }

  _tracePouchPath(ctx, R) {
    const cx = this.cx;
    const cy = this.cy;
    const topY = cy - R * 0.82;
    const botY = cy + R * 1.22 + this.bagBulge.bottom * 0.55;
    const neckW = R * 0.56;
    const botW = R * 1.24;
    const bulgeL = this.bagBulge.left;
    const bulgeR = this.bagBulge.right;

    ctx.beginPath();
    ctx.moveTo(cx - neckW, topY);
    ctx.quadraticCurveTo(cx - botW * 0.96 - bulgeL, cy - R * 0.12, cx - botW - bulgeL * 0.45, botY - 26);
    ctx.quadraticCurveTo(cx - botW - bulgeL * 0.3, botY, cx - botW + 28, botY);
    ctx.lineTo(cx + botW - 28, botY);
    ctx.quadraticCurveTo(cx + botW + bulgeR * 0.3, botY, cx + botW + bulgeR * 0.45, botY - 26);
    ctx.quadraticCurveTo(cx + botW * 0.96 + bulgeR, cy - R * 0.12, cx + neckW, topY);
    ctx.closePath();
  }

  _renderBagMode(ctx, R, theme) {
    const cx = this.cx;
    const cy = this.cy;
    const neckY = cy - R * 0.82;

    ctx.save();
    // 袋子以顶部束口结为支点轻微摆动 + 整体弹性缩放
    ctx.translate(cx + this.bagSwayX * 0.35, neckY + this.bagSwayY * 0.3);
    ctx.rotate(this.bagTilt);
    ctx.scale(1 + (this.scaleX - 1) * 0.5, 1 + (this.scaleY - 1) * 0.5);
    ctx.translate(-cx, -neckY);

    // 1. 袋子背层磨砂半透明底
    this._tracePouchPath(ctx, R);
    ctx.fillStyle = theme.darkMode ? 'rgba(255, 255, 255, 0.14)' : 'rgba(255, 255, 255, 0.42)';
    ctx.fill();

    // 2. 裁剪袋内区域绘制：果冻液体 + 多捏捏 + 碎壳 + 彩色沙砾
    ctx.save();
    this._tracePouchPath(ctx, R);
    ctx.clip();

    // 2.1 果冻液体（随重力倾斜 + 晃动波浪液面 + 气泡）
    if (this.bagLiquid) {
      const botY = cy + R * 1.26;
      const topY = cy - R * 0.82;
      const liqY = botY - (botY - topY) * this.bagLiquid.level;
      const tiltSlope = this.bagGravity.x * R * 0.32;
      ctx.save();
      ctx.beginPath();
      ctx.moveTo(cx - R * 1.5, botY + 14);
      ctx.lineTo(cx - R * 1.5, liqY - tiltSlope);
      for (let x = -1.4; x <= 1.45; x += 0.18) {
        const wx = cx + x * R;
        const wy = liqY + x * tiltSlope * 0.72 + Math.sin(this.elapsed * 3.4 + x * 4.2) * this.bagWaveAmp;
        ctx.lineTo(wx, wy);
      }
      ctx.lineTo(cx + R * 1.5, botY + 14);
      ctx.closePath();
      ctx.fillStyle = this.bagLiquid.color;
      ctx.globalAlpha = 0.42;
      ctx.fill();

      // 液体气泡
      ctx.globalAlpha = 0.65;
      ctx.fillStyle = '#FFFFFF';
      (this.bagLiquid.bubbles || []).forEach((b) => {
        ctx.beginPath();
        ctx.arc(b.x, b.y, b.r, 0, Math.PI * 2);
        ctx.fill();
      });
      ctx.restore();
    }

    // 2.2 袋内多个多种捏捏
    for (let i = 0; i < this.bagItems.length; i++) {
      const it = this.bagItems[i];
      const { core, shell } = it.squishy;
      ctx.save();
      ctx.translate(it.x, it.y);
      ctx.scale(it.sx, it.sy);

      // 软芯
      const cg = ctx.createRadialGradient(-it.r * 0.25, -it.r * 0.25, it.r * 0.1, 0, 0, it.r);
      cg.addColorStop(0, core.innerColor);
      cg.addColorStop(1, core.outerColor);
      ctx.beginPath();
      ctx.arc(0, 0, it.r, 0, Math.PI * 2);
      ctx.fillStyle = cg;
      ctx.fill();

      // 未碎的脆壳层
      if (!it.broken) {
        const sg = ctx.createRadialGradient(-it.r * 0.25, -it.r * 0.28, it.r * 0.08, 0, 0, it.r);
        sg.addColorStop(0, shell.baseColor);
        sg.addColorStop(1, shell.edgeColor);
        ctx.globalAlpha = shell.opacity * 0.92;
        ctx.fillStyle = sg;
        ctx.fill();

        // 裂纹
        const dmg = it.maxHp - it.hp;
        if (dmg > 0) {
          ctx.globalAlpha = 1;
          const cnt = Math.min(it.cracks.length, dmg + 1);
          for (let c = 0; c < cnt; c++) {
            const cr = it.cracks[c];
            ctx.beginPath();
            ctx.moveTo(0, 0);
            ctx.lineTo(Math.cos(cr.a) * cr.len, Math.sin(cr.a) * cr.len);
            ctx.strokeStyle = shell.crackDark;
            ctx.lineWidth = 1.8;
            ctx.stroke();
          }
        }
      }

      // 软润高光
      ctx.globalAlpha = 0.55;
      ctx.fillStyle = '#FFFFFF';
      ctx.beginPath();
      ctx.ellipse(-it.r * 0.3, -it.r * 0.32, it.r * 0.28, it.r * 0.14, -0.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    // 2.3 袋内碎壳
    for (let i = 0; i < this.bagShards.length; i++) {
      const s = this.bagShards[i];
      ctx.save();
      ctx.translate(s.x, s.y);
      ctx.rotate(s.rot);
      ctx.globalAlpha = 0.92;
      ctx.beginPath();
      s.verts.forEach((v, idx) => {
        if (idx === 0) ctx.moveTo(v.x, v.y);
        else ctx.lineTo(v.x, v.y);
      });
      ctx.closePath();
      ctx.fillStyle = s.color;
      ctx.fill();
      ctx.restore();
    }

    // 2.4 袋内彩色沙砾
    for (let i = 0; i < this.bagSand.length; i++) {
      const g = this.bagSand[i];
      ctx.beginPath();
      ctx.arc(g.x, g.y, g.r, 0, Math.PI * 2);
      ctx.fillStyle = g.color;
      ctx.fill();
    }

    // 2.5 烦恼便签
    if (this.worryText) {
      this._drawWorryNote(ctx, R);
    }

    // 2.6 指尖按压凹陷
    if (this.pointers.size > 0) {
      this.pointers.forEach((ptr) => {
        const ig = ctx.createRadialGradient(ptr.x, ptr.y, 4, ptr.x, ptr.y, 48);
        ig.addColorStop(0, 'rgba(0,0,0,0.16)');
        ig.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.fillStyle = ig;
        ctx.beginPath();
        ctx.arc(ptr.x, ptr.y, 48, 0, Math.PI * 2);
        ctx.fill();
      });
    }

    ctx.restore(); // 结束袋内裁剪

    // 3. 袋子表层磨砂塑料膜 + 束口顶边
    this._tracePouchPath(ctx, R);
    const frontGrad = ctx.createLinearGradient(cx - R * 1.2, cy - R, cx + R * 1.2, cy + R * 1.2);
    frontGrad.addColorStop(0, 'rgba(255,255,255,0.34)');
    frontGrad.addColorStop(0.45, 'rgba(255,255,255,0.08)');
    frontGrad.addColorStop(0.75, 'rgba(255,255,255,0.22)');
    frontGrad.addColorStop(1, 'rgba(255,255,255,0.38)');
    ctx.fillStyle = frontGrad;
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.88)';
    ctx.lineWidth = 2.4;
    ctx.stroke();

    // 顶部束口褶皱荷叶边
    ctx.beginPath();
    ctx.moveTo(cx - R * 0.52, neckY);
    ctx.lineTo(cx - R * 0.72, neckY - R * 0.28);
    ctx.quadraticCurveTo(cx, neckY - R * 0.36, cx + R * 0.72, neckY - R * 0.28);
    ctx.lineTo(cx + R * 0.52, neckY);
    ctx.closePath();
    ctx.fillStyle = 'rgba(255,255,255,0.45)';
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.8)';
    ctx.lineWidth = 1.6;
    ctx.stroke();

    // 4. 珠光半透明纱带蝴蝶结（还原参考图束口袋质感）
    this._drawRibbonBow(ctx, cx, neckY, R * 0.42);

    ctx.restore();
  }

  _drawRibbonBow(ctx, x, y, s) {
    ctx.save();
    ctx.translate(x, y);
    ctx.fillStyle = 'rgba(255, 255, 255, 0.72)';
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.95)';
    ctx.lineWidth = 1.8;

    // 左蝴蝶结耳
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.bezierCurveTo(-s * 0.9, -s * 0.95, -s * 1.45, -s * 0.25, -s * 1.15, s * 0.35);
    ctx.bezierCurveTo(-s * 0.85, s * 0.7, -s * 0.25, s * 0.25, 0, 0);
    ctx.fill();
    ctx.stroke();

    // 右蝴蝶结耳
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.bezierCurveTo(s * 0.9, -s * 0.95, s * 1.45, -s * 0.25, s * 1.15, s * 0.35);
    ctx.bezierCurveTo(s * 0.85, s * 0.7, s * 0.25, s * 0.25, 0, 0);
    ctx.fill();
    ctx.stroke();

    // 左右飘带
    ctx.beginPath();
    ctx.moveTo(-4, 4);
    ctx.quadraticCurveTo(-s * 0.65, s * 0.55, -s * 0.95, s * 1.15);
    ctx.lineTo(-s * 0.6, s * 1.05);
    ctx.quadraticCurveTo(-s * 0.35, s * 0.55, 0, 6);
    ctx.fill();

    ctx.beginPath();
    ctx.moveTo(4, 4);
    ctx.quadraticCurveTo(s * 0.65, s * 0.55, s * 0.95, s * 1.15);
    ctx.lineTo(s * 0.6, s * 1.05);
    ctx.quadraticCurveTo(s * 0.35, s * 0.55, 0, 6);
    ctx.fill();

    // 中心结
    ctx.beginPath();
    ctx.ellipse(0, 0, s * 0.22, s * 0.18, 0, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(255, 255, 255, 0.92)';
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }

  _drawPawPads(ctx, padColor) {
    const R = this.baseRadius;
    ctx.save();
    ctx.fillStyle = padColor;
    // 大掌心肉垫
    ctx.beginPath();
    ctx.ellipse(this.cx, this.cy + R * 0.22, R * 0.34, R * 0.26, 0, 0, Math.PI * 2);
    ctx.fill();
    // 三个小脚趾肉垫
    const toes = [
      { x: -0.34, y: -0.26, r: 0.14 },
      { x: 0, y: -0.38, r: 0.15 },
      { x: 0.34, y: -0.26, r: 0.14 }
    ];
    toes.forEach((t) => {
      ctx.beginPath();
      ctx.arc(this.cx + R * t.x, this.cy + R * t.y, R * t.r, 0, Math.PI * 2);
      ctx.fill();
    });
    ctx.restore();
  }

  _drawSprinkles(ctx) {
    const type = this.squishy.shell.sprinkleType;
    if (type === 'none') return;
    ctx.save();
    for (let i = 0; i < this.sprinkles.length; i++) {
      const sp = this.sprinkles[i];
      // 找到离它最近的区块，如果已碎则不绘制该装饰
      let nearestBroken = false;
      let minD = 9999;
      for (let t = 0; t < this.tiles.length; t++) {
        const d = Math.hypot(this.tiles[t].cx - sp.rx, this.tiles[t].cy - sp.ry);
        if (d < minD) {
          minD = d;
          nearestBroken = this.tiles[t].broken;
        }
      }
      if (nearestBroken) continue;

      ctx.save();
      ctx.translate(this.cx + sp.rx, this.cy + sp.ry);
      ctx.rotate(sp.rot);
      ctx.fillStyle = sp.color;
      if (type === 'rainbow') {
        // 细长彩糖针
        ctx.fillRect(-sp.size * 1.4, -1.6, sp.size * 2.8, 3.2);
      } else if (type === 'gold' || type === 'ice') {
        // 菱形星芒/冰晶闪片
        ctx.beginPath();
        ctx.moveTo(0, -sp.size);
        ctx.lineTo(sp.size * 0.7, 0);
        ctx.lineTo(0, sp.size);
        ctx.lineTo(-sp.size * 0.7, 0);
        ctx.closePath();
        ctx.fill();
      } else {
        // 冻干碎粒/抹茶粉/珠光糖珠
        ctx.beginPath();
        ctx.arc(0, 0, sp.size * 0.65, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }
    ctx.restore();
  }
}

module.exports = SquishyEngine;
