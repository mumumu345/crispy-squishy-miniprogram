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

// 叠加一个清脆的微裂纹脉冲
function addCrispPop(buf, startSec, durationSec, amp, resonanceHz, rng) {
  const start = Math.floor(startSec * SAMPLE_RATE);
  const len = Math.floor(durationSec * SAMPLE_RATE);
  for (let i = 0; i < len && start + i < buf.length; i++) {
    const t = i / SAMPLE_RATE;
    const env = Math.exp(-t * (1 / (durationSec * 0.22)));
    const snap = Math.sin(2 * Math.PI * resonanceHz * t) * 0.45;
    const snap2 = Math.sin(2 * Math.PI * (resonanceHz * 1.73) * t) * 0.25;
    const noise = rng() * 0.85;
    buf[start + i] += (noise + snap + snap2) * env * amp;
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

// 1. crack_1.wav: 干脆清脆的薄壳“咔”
{
  const rng = createRng(101);
  const len = Math.floor(0.14 * SAMPLE_RATE);
  const buf = new Float32Array(len);
  addCrispPop(buf, 0.002, 0.035, 1.0, 2900, rng);
  addCrispPop(buf, 0.022, 0.045, 0.55, 4100, rng);
  const hp = highPass(buf, 900);
  writeWav('crack_1.wav', normalize(hp, 0.85));
}

// 2. crack_2.wav: 层次丰富的“咔嚓”双脆声
{
  const rng = createRng(202);
  const len = Math.floor(0.18 * SAMPLE_RATE);
  const buf = new Float32Array(len);
  addCrispPop(buf, 0.002, 0.032, 0.85, 2400, rng);
  addCrispPop(buf, 0.028, 0.05, 1.0, 3400, rng);
  addCrispPop(buf, 0.062, 0.04, 0.45, 4800, rng);
  const hp = highPass(buf, 750);
  writeWav('crack_2.wav', normalize(hp, 0.88));
}

// 3. crack_3.wav: 冰壳/糖壳“叮咔”高亮脆声
{
  const rng = createRng(303);
  const len = Math.floor(0.19 * SAMPLE_RATE);
  const buf = new Float32Array(len);
  addCrispPop(buf, 0.002, 0.04, 0.9, 3800, rng);
  addCrispPop(buf, 0.018, 0.055, 0.75, 5600, rng);
  for (let i = 0; i < len; i++) {
    const t = i / SAMPLE_RATE;
    const bell = (Math.sin(2 * Math.PI * 3650 * t) + 0.5 * Math.sin(2 * Math.PI * 5920 * t)) * Math.exp(-t * 32) * 0.28;
    buf[i] += bell;
  }
  const hp = highPass(buf, 1100);
  writeWav('crack_3.wav', normalize(hp, 0.85));
}

// 4. shatter.wav: 大片脆壳崩裂飞溅“咔嚓哗啦”
{
  const rng = createRng(404);
  const len = Math.floor(0.34 * SAMPLE_RATE);
  const buf = new Float32Array(len);
  const hits = [
    [0.002, 0.045, 1.0, 2100],
    [0.024, 0.055, 0.95, 3100],
    [0.052, 0.05, 0.8, 4200],
    [0.085, 0.05, 0.65, 3600],
    [0.125, 0.045, 0.5, 5100],
    [0.175, 0.04, 0.35, 4600]
  ];
  hits.forEach(([s, d, a, f]) => addCrispPop(buf, s, d, a, f, rng));
  const hp = highPass(buf, 680);
  writeWav('shatter.wav', normalize(hp, 0.92));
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
