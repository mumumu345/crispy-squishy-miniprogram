/**
 * 合成脆皮捏捏 ASMR 音效 (.wav, 22050Hz, 16-bit Mono)
 */
const fs = require('fs');
const path = require('path');

const SAMPLE_RATE = 22050;
const OUT_DIR = path.join(__dirname, '..', 'assets', 'audio');
fs.mkdirSync(OUT_DIR, { recursive: true });

function writeWav(filename, samples) {
  const numSamples = samples.length;
  const buffer = Buffer.alloc(44 + numSamples * 2);

  buffer.write('RIFF', 0);
  buffer.writeUInt32LE(36 + numSamples * 2, 4);
  buffer.write('WAVE', 8);
  buffer.write('fmt ', 12);
  buffer.writeUInt32LE(16, 16); // PCM chunk size
  buffer.writeUInt16LE(1, 20);  // PCM format
  buffer.writeUInt16LE(1, 22);  // Mono
  buffer.writeUInt32LE(SAMPLE_RATE, 24);
  buffer.writeUInt32LE(SAMPLE_RATE * 2, 28);
  buffer.writeUInt16LE(2, 32);
  buffer.writeUInt16LE(16, 34);
  buffer.write('data', 36);
  buffer.writeUInt32LE(numSamples * 2, 40);

  for (let i = 0; i < numSamples; i++) {
    const s = Math.max(-1, Math.min(1, samples[i]));
    buffer.writeInt16LE(Math.round(s * 32767), 44 + i * 2);
  }

  fs.writeFileSync(path.join(OUT_DIR, filename), buffer);
}

// 简单可复现伪随机，保证音色稳定
function createRng(seed) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return (s / 4294967296) * 2 - 1;
  };
}

// 简单一阶高通滤波，增强脆感
function highPass(samples, cutoffHz) {
  const rc = 1 / (2 * Math.PI * cutoffHz);
  const dt = 1 / SAMPLE_RATE;
  const alpha = rc / (rc + dt);
  const out = new Float32Array(samples.length);
  let prevIn = 0;
  let prevOut = 0;
  for (let i = 0; i < samples.length; i++) {
    out[i] = alpha * (prevOut + samples[i] - prevIn);
    prevIn = samples[i];
    prevOut = out[i];
  }
  return out;
}

// 一阶低通滤波：去掉刺耳玻璃高频，保留温润厚实的蜡壳质感
function lowPass(samples, cutoffHz) {
  const rc = 1 / (2 * Math.PI * cutoffHz);
  const dt = 1 / SAMPLE_RATE;
  const alpha = dt / (rc + dt);
  const out = new Float32Array(samples.length);
  let prev = 0;
  for (let i = 0; i < samples.length; i++) {
    prev = prev + alpha * (samples[i] - prev);
    out[i] = prev;
  }
  return out;
}

// 叠加一个厚实温润的“裹蜡掰断”脉冲（中低频闷脆 + 干爽短促裂纹）
function addWaxSnap(buf, startSec, durationSec, amp, bodyHz, rng) {
  const start = Math.floor(startSec * SAMPLE_RATE);
  const len = Math.floor(durationSec * SAMPLE_RATE);
  for (let i = 0; i < len && start + i < buf.length; i++) {
    const t = i / SAMPLE_RATE;
    const fastEnv = Math.exp(-t / (durationSec * 0.18));
    const bodyEnv = Math.exp(-t / (durationSec * 0.32));
    // 蜡壳折断的闷脆中低频共振（350Hz~1100Hz），避免玻璃高频尖啸
    const thump = Math.sin(2 * Math.PI * bodyHz * t * (1 - 0.25 * (t / durationSec))) * 0.55 * bodyEnv;
    const midSnap = Math.sin(2 * Math.PI * (bodyHz * 2.15) * t) * 0.25 * fastEnv;
    const dryCrackle = rng() * 0.9 * fastEnv;
    buf[start + i] += (dryCrackle + thump + midSnap) * amp;
  }
}

function normalize(buf, peak = 0.88) {
  let max = 0;
  for (let i = 0; i < buf.length; i++) {
    const a = Math.abs(buf[i]);
    if (a > max) max = a;
  }
  if (max > 0) {
    const scale = peak / max;
    for (let i = 0; i < buf.length; i++) buf[i] *= scale;
  }
  return buf;
}

// 1. crack_1.wav: 厚实干脆的裹蜡“咔哒”单折断声
{
  const rng = createRng(101);
  const len = Math.floor(0.11 * SAMPLE_RATE);
  const buf = new Float32Array(len);
  addWaxSnap(buf, 0.0, 0.032, 1.0, 520, rng);
  addWaxSnap(buf, 0.016, 0.038, 0.55, 860, rng);
  const shaped = lowPass(highPass(buf, 180), 2100);
  writeWav('crack_1.wav', normalize(shaped, 0.88));
}

// 2. crack_2.wav: 裹蜡双层连续掰断“咔-啪”闷脆声
{
  const rng = createRng(202);
  const len = Math.floor(0.14 * SAMPLE_RATE);
  const buf = new Float32Array(len);
  addWaxSnap(buf, 0.0, 0.03, 0.9, 440, rng);
  addWaxSnap(buf, 0.022, 0.042, 1.0, 680, rng);
  addWaxSnap(buf, 0.05, 0.035, 0.45, 980, rng);
  const shaped = lowPass(highPass(buf, 160), 1950);
  writeWav('crack_2.wav', normalize(shaped, 0.9));
}

// 3. crack_3.wav: 稍薄脆蜡/糖壳“啪嚓”温润脆响（去除了玻璃铃声）
{
  const rng = createRng(303);
  const len = Math.floor(0.13 * SAMPLE_RATE);
  const buf = new Float32Array(len);
  addWaxSnap(buf, 0.0, 0.03, 0.95, 720, rng);
  addWaxSnap(buf, 0.014, 0.04, 0.72, 1180, rng);
  const shaped = lowPass(highPass(buf, 240), 2550);
  writeWav('crack_3.wav', normalize(shaped, 0.86));
}

// 4. shatter.wav: 大片厚蜡壳连续捏碎“咔哒啪嚓”厚实碎裂声
{
  const rng = createRng(404);
  const len = Math.floor(0.26 * SAMPLE_RATE);
  const buf = new Float32Array(len);
  const hits = [
    [0.0, 0.04, 1.0, 420],
    [0.018, 0.045, 0.95, 640],
    [0.042, 0.042, 0.82, 880],
    [0.072, 0.04, 0.65, 560],
    [0.105, 0.038, 0.5, 960],
    [0.142, 0.035, 0.35, 740]
  ];
  hits.forEach(([s, d, a, f]) => addWaxSnap(buf, s, d, a, f, rng));
  const shaped = lowPass(highPass(buf, 150), 2050);
  writeWav('shatter.wav', normalize(shaped, 0.92));
}

// 5. squish.wav: 软泥 Q 弹揉捏“噗叽”声
{
  const rng = createRng(505);
  const len = Math.floor(0.18 * SAMPLE_RATE);
  const buf = new Float32Array(len);
  let phase = 0;
  for (let i = 0; i < len; i++) {
    const t = i / SAMPLE_RATE;
    const p = i / len;
    // 频率先降后微微回弹，模拟软泥挤压
    const freq = 260 - 110 * Math.sin(Math.PI * p) + 45 * p;
    phase += (2 * Math.PI * freq) / SAMPLE_RATE;
    const env = Math.sin(Math.PI * p) * Math.exp(-t * 9);
    const body = Math.sin(phase) * 0.65 + Math.sin(phase * 2.02) * 0.2;
    const wet = rng() * 0.14 * Math.exp(-Math.pow((p - 0.35) / 0.18, 2));
    buf[i] = (body + wet) * env;
  }
  writeWav('squish.wav', normalize(buf, 0.68));
}

// 6. recoat.wav: 重新裹脆皮（淋酱 + 结壳叮声）
{
  const len = Math.floor(0.42 * SAMPLE_RATE);
  const buf = new Float32Array(len);
  let phase = 0;
  for (let i = 0; i < len; i++) {
    const t = i / SAMPLE_RATE;
    const p = i / len;
    // 前半段柔滑上升扫频
    const freq = 320 + 520 * Math.pow(p, 1.4);
    phase += (2 * Math.PI * freq) / SAMPLE_RATE;
    const sweepEnv = Math.sin(Math.PI * Math.min(1, p * 1.4)) * 0.45 * (p < 0.72 ? 1 : 0);
    buf[i] += Math.sin(phase) * sweepEnv;

    // 后半段清亮结晶“叮~”
    if (t > 0.18) {
      const tt = t - 0.18;
      const chime =
        (Math.sin(2 * Math.PI * 1046.5 * tt) * 0.6 +
          Math.sin(2 * Math.PI * 1567.98 * tt) * 0.4 +
          Math.sin(2 * Math.PI * 2093 * tt) * 0.25) *
        Math.exp(-tt * 11);
      buf[i] += chime * 0.65;
    }
  }
  writeWav('recoat.wav', normalize(buf, 0.78));
}

console.log('Audio assets generated successfully:', fs.readdirSync(OUT_DIR));
