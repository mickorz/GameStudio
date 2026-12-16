/**
 * ASMR 音效系统（P3）
 *
 * 声音的重要性不亚于视觉。当前版本用 Web Audio 程序化合成，
 * 无需外部音频素材即可验证音效同步；后续接入真实录音素材时，
 * 只需把各 play 方法换成 buffer 播放，接口不变。
 *
 * 初始化流程：
 *
 * unlock()                   首次用户手势时调用（浏览器自动播放策略）
 *   ├─> new AudioContext
 *   └─> 生成白噪声 buffer 供各音效复用
 * tap / crack / crunch / squish / pop / debris / jingle
 *   └─> 噪声或振荡器 + 滤波器 + 增益包络，随机音量音高避免机械重复
 */
export class ASMRAudioSystem {
  private ctx: AudioContext | null = null;
  private noise: AudioBuffer | null = null;
  private master: GainNode | null = null;
  muted = false;

  /** 首次用户交互时激活音频上下文 */
  unlock(): void {
    if (this.ctx) {
      if (this.ctx.state === 'suspended') this.ctx.resume();
      return;
    }
    this.ctx = new AudioContext();
    this.master = this.ctx.createGain();
    this.master.gain.value = 0.9;
    this.master.connect(this.ctx.destination);
    // 1 秒白噪声，循环复用
    const len = this.ctx.sampleRate;
    this.noise = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
    const data = this.noise.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
  }

  private now(): number {
    return this.ctx!.currentTime;
  }

  /** 播放一段噪声：bandpass 滤波 + 指数衰减包络 */
  private noiseBurst(opts: {
    duration: number;      // 秒
    freq: number;          // 中心频率
    q: number;             // 滤波 Q
    gain: number;          // 音量
    type?: BiquadFilterType;
    attack?: number;       // 起音秒
  }): void {
    if (!this.ctx || !this.noise || this.muted) return;
    const t = this.now();
    const src = this.ctx.createBufferSource();
    src.buffer = this.noise;
    src.loop = true;
    src.playbackRate.value = 0.8 + Math.random() * 0.5;
    const filter = this.ctx.createBiquadFilter();
    filter.type = opts.type ?? 'bandpass';
    filter.frequency.value = opts.freq * (0.85 + Math.random() * 0.3);
    filter.Q.value = opts.q;
    const gain = this.ctx.createGain();
    const attack = opts.attack ?? 0.002;
    gain.gain.setValueAtTime(0.0001, t);
    gain.gain.exponentialRampToValueAtTime(opts.gain * (0.75 + Math.random() * 0.5), t + attack);
    gain.gain.exponentialRampToValueAtTime(0.0001, t + opts.duration);
    src.connect(filter).connect(gain).connect(this.master!);
    src.start(t);
    src.stop(t + opts.duration + 0.05);
  }

  /** 轻敲外壳：低频闷响 */
  tap(strength = 1): void {
    this.noiseBurst({ duration: 0.09, freq: 260, q: 1.2, gain: 0.5 * strength, type: 'lowpass' });
  }

  /** 第一条裂纹：短促高频咔嚓 */
  crack(): void {
    this.noiseBurst({ duration: 0.05, freq: 3200, q: 1.8, gain: 0.65 });
    this.noiseBurst({ duration: 0.03, freq: 5200, q: 2.5, gain: 0.4 });
  }

  /** 外壳连续碎裂：一串随机间隔的咔嚓 */
  crunch(count = 3): void {
    for (let i = 0; i < count; i++) {
      setTimeout(() => this.crack(), i * (35 + Math.random() * 45));
    }
  }

  /** 软芯挤压：低频绵长摩擦 */
  squish(): void {
    this.noiseBurst({ duration: 0.38, freq: 380, q: 0.7, gain: 0.45, type: 'lowpass', attack: 0.04 });
  }

  /** 流心爆浆：扫频水泡声 */
  pop(): void {
    if (!this.ctx || this.muted) return;
    const t = this.now();
    const osc = this.ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(520, t);
    osc.frequency.exponentialRampToValueAtTime(90, t + 0.09);
    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.0001, t);
    gain.gain.exponentialRampToValueAtTime(0.5, t + 0.008);
    gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.1);
    osc.connect(gain).connect(this.master!);
    osc.start(t);
    osc.stop(t + 0.12);
    this.noiseBurst({ duration: 0.06, freq: 1400, q: 1.5, gain: 0.3 });
  }

  /** 碎片落地：高频细碎 tick */
  debris(): void {
    this.noiseBurst({ duration: 0.02, freq: 6800, q: 3, gain: 0.3 });
  }

  /** 捏碎完成的满足感上行三音 */
  jingle(): void {
    if (!this.ctx || this.muted) return;
    const t = this.now();
    [523, 659, 784].forEach((f, i) => {
      const osc = this.ctx!.createOscillator();
      osc.type = 'triangle';
      osc.frequency.value = f;
      const gain = this.ctx!.createGain();
      const start = t + i * 0.09;
      gain.gain.setValueAtTime(0.0001, start);
      gain.gain.exponentialRampToValueAtTime(0.35, start + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.0001, start + 0.25);
      osc.connect(gain).connect(this.master!);
      osc.start(start);
      osc.stop(start + 0.3);
    });
  }

  dispose(): void {
    this.ctx?.close();
    this.ctx = null;
  }
}
